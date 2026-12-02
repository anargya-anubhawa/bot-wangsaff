/**
 * VEA — moderation service
 *
 * One entry point the message pipeline calls for every live group message.
 * Ties together the individual detectors (link / virtex / blacklist / NSFW),
 * the group's per-feature toggles, the admin exemption and the deletion.
 *
 * Policy: the owner, the global whitelist AND group admins are exempt from all
 * checks (consistent with the reference project) so admins can still post
 * links/warnings. `antilink`/`antivirtex`/`antinsfw` are per-group toggles;
 * the blacklist is active whenever the group has at least one entry.
 *
 * Returns `true` when the message was actioned (deleted) so the pipeline can
 * stop processing it.
 */
import { getDatabase } from "./database.js";
import { isOwnerOrWhitelistedIn, isGroupAdmin } from "./access.js";
import { containsLink, isVirtexLike, findBlacklistMatch } from "./content-detectors.js";
import { getModerationScope } from "./settings.js";
import { detectMediaType, downloadMedia, isAnimatedMedia, getMimetype } from "./media.js";
import { classifyImageBuffer, classifyAnimatedBuffer, isNsfwDetectorConfigured } from "./nsfw.js";
import {
  isStickerAudioModerationOn,
  readAudioSettings,
  stickerAudioMessage,
  downloadSubMessage,
  extractEmbeddedAudio,
  analyseStickerAudio,
  describeVerdict,
} from "./sticker-audio.js";
import { isBotAdminCached } from "./group-cache.js";
import { logModerationEvent, isLogPanelMessage, getExternalLogPanel } from "./moderation-log.js";
import { listEffectiveBlacklist } from "./group-scope.js";
import { logger } from "./logger.js";

const ACTIONS = {
  antilink: { label: "Antilink", reason: "link terdeteksi" },
  antivirtex: { label: "Antivirtex", reason: "konten virtex terdeteksi" },
  antinsfw: { label: "Antinsfw", reason: "konten tidak pantas terdeteksi" },
  antiaudio: { label: "Antiaudio", reason: "audio stiker tidak pantas terdeteksi" },
  blacklist: { label: "Blacklist", reason: "kata terlarang terdeteksi" },
};

/** Human-readable body used by the warning message. */
function preview(m) {
  const text = String(m.body || m.text || "").replace(/\s+/g, " ").trim();
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

/**
 * True when MEDIA moderation (antinsfw / antiaudio) may run in this chat.
 *
 * Two layers decide this:
 *
 *   1. The GLOBAL scan scope (`moderationScope`, `.antinsfw scope …`):
 *        "registered" (default) — only groups registered with `daftar`
 *        "public"               — every group the bot is in
 *
 *   2. A per-feature PUBLIC flag stored on the group record. Running
 *      `.antinsfw public` / `.antiaudio public` in a group sets that feature's
 *      `*Public` flag, which makes THAT feature run in THAT group even when it
 *      is not registered. This is the granular alternative to flipping the
 *      whole global scope.
 *
 * A registered group is one present in the registry with an ACTIVE status, the
 * same definition the rest of the bot uses for a "managed" group.
 *
 * @param {object} db    database handle
 * @param {string} chat  group JID
 * @param {"antinsfw"|"antiaudio"} [feature] which toggle asked; enables the
 *        per-feature public flag check. Omit to test registration/scope only.
 */
function mediaModerationAllowed(db, chat, feature) {
  if (getModerationScope() === "public") return true;

  const group = db.getGroup(chat) || {};
  if (feature && group[`${feature}Public`]) return true;

  const registration = db.getRegistration(chat);
  const active = !!registration && registration.status === "active";
  /*
   * A silent `false` here is how antinsfw/antiaudio appear "broken": the group
   * has the feature switched on, but is not registered, so nothing ever runs
   * and no log line explains why. Say it once per group instead of failing
   * quietly forever.
   */
  if (!active && !warnedUnregistered.has(chat)) {
    warnedUnregistered.add(chat);
    logger.warn(
      `[moderation] media checks skipped in ${chat}: group is not registered ` +
        `(moderationScope=registered). Register it, run \`.antinsfw public\` / ` +
        `\`.antiaudio public\`, or set \`.antinsfw scope public\`.`,
    );
  }
  return active;
}

/** Groups already warned about, so the advisory is logged once, not per message. */
const warnedUnregistered = new Set();

/**
 * Post an advisory instead of deleting, used whenever the bot may not act.
 * Best-effort: a failure to warn never aborts the pipeline.
 */
async function warnInsteadOfDelete(sock, m, kind, extra = "") {
  try {
    const info = ACTIONS[kind] || { label: kind, reason: "" };
    const who = m.sender ? `@${String(m.sender).split("@")[0]}` : "Anggota";
    const why = extra || info.reason;
    const text =
      `⚠️ *Peringatan ${info.label}*\n\n` +
      `> Pesan dari ${who} terindikasi ${why}.\n` +
      `> Bot bukan admin di grup ini, jadi pesan *tidak dihapus*.`;
    await sock.sendMessage(m.chat, { text, mentions: m.sender ? [m.sender] : [] });
  } catch {
    /* advisory is best-effort */
  }
}

/**
 * Delete `m` (best-effort) and post a short notice. Failures are swallowed.
 */
async function actionMessage(sock, m, kind, extra = "") {
  try {
    await sock.sendMessage(m.chat, { delete: m.key });
  } catch (error) {
    logger.warn(`[moderation] delete failed (${kind}): ${error.message}`);
  }
  try {
    const info = ACTIONS[kind] || { label: kind, reason: "" };
    const who = m.sender ? `@${String(m.sender).split("@")[0]}` : "pesan";
    const text = `🛡️ *${info.label}*\n\n> Pesan dari ${who} dihapus${extra ? ` — ${extra}` : `: ${info.reason}`}.`;
    await sock.sendMessage(m.chat, { text, mentions: m.sender ? [m.sender] : [] });
  } catch {
    /* notice is best-effort */
  }
}

/**
 * Download `m`'s media for forwarding to a log panel — only when the group has
 * an EXTERNAL panel (nothing to forward to otherwise). Best-effort; returns null
 * on any failure or when the media is too large.
 */
const MAX_FORWARD_BYTES = 8 * 1024 * 1024;
async function gatherForwardMedia(m, sock) {
  if (!getExternalLogPanel(m.chat)) return null;
  const mediaType = detectMediaType(m);
  if (!mediaType) return null;
  try {
    const buffer = await downloadMedia(m, sock);
    if (!buffer || buffer.length > MAX_FORWARD_BYTES) return null;
    return { buffer, mediaType, mimetype: getMimetype(m), fileName: m.fileName || "" };
  } catch {
    return null;
  }
}

/**
 * @param {object} m serialized message
 * @param {object} sock socket
 * @returns {Promise<boolean>} true when the message was actioned
 */
export async function runModeration(m, sock) {
  if (!m?.isGroup || !m.key) return false;

  // Never moderate the log panel's own notices — otherwise a log line that
  // itself trips a filter would recurse forever.
  if (isLogPanelMessage(m.chat)) return false;

  // Owner / group-admin are exempt from every check. The whitelist is a
  // private-chat privilege only, so inside a group it grants no exemption.
  if (m.isOwner || m.fromMe) return false;
  if (isOwnerOrWhitelistedIn(m)) return false;
  if (isGroupAdmin(m)) return false;

  let db;
  try {
    db = getDatabase();
  } catch {
    return false;
  }

  const group = db.getGroup(m.chat) || {};
  const body = String(m.body || m.text || "");

  /* antilink */
  if (group.antilink && containsLink(body)) {
    if (await ensureBotCanAct(sock, m)) {
      const media = await gatherForwardMedia(m, sock);
      await actionMessage(sock, m, "antilink");
      await logModerationEvent(
        {
          type: "moderation",
          action: "delete",
          reason: "antilink",
          groupId: m.chat,
          actorId: m.sender,
          messageId: m.id,
          contentPreview: body,
          media,
          metadata: { detail: firstLink(body) },
        },
        sock,
      );
      return true;
    }
  }

  /* antivirtex */
  if (group.antivirtex && isVirtexLike(body)) {
    if (await ensureBotCanAct(sock, m)) {
      const media = await gatherForwardMedia(m, sock);
      await actionMessage(sock, m, "antivirtex");
      await logModerationEvent(
        {
          type: "moderation",
          action: "delete",
          reason: "antivirtex",
          groupId: m.chat,
          actorId: m.sender,
          messageId: m.id,
          media,
          metadata: { detail: `panjang ${body.length} karakter` },
        },
        sock,
      );
      return true;
    }
  }

  /* blacklist (may be shared between linked groups) */
  const entries = listEffectiveBlacklist(db, m.chat).map((e) => e.entry);
  if (entries.length) {
    const hit = findBlacklistMatch(body, entries);
    if (hit) {
      if (await ensureBotCanAct(sock, m)) {
        const media = await gatherForwardMedia(m, sock);
        await actionMessage(sock, m, "blacklist", `kata \`${hit}\``);
        await logModerationEvent(
          {
            type: "moderation",
            action: "delete",
            reason: "blacklist",
            groupId: m.chat,
            actorId: m.sender,
            messageId: m.id,
            contentPreview: body,
            media,
            metadata: { matched: hit },
          },
          sock,
        );
        return true;
      }
    }
  }

  /*
   * antinsfw — covers images, video, AND stickers (static or animated).
   *
   * The previous condition (`type === "image" || isAnimated`) skipped every
   * STATIC sticker, so a still image of nudity sent as a sticker was never
   * classified. Stickers are now always in scope: `classifyAnimatedBuffer`
   * handles a single-page webp by classifying that frame as an image.
   */
  if (group.antinsfw && isNsfwDetectorConfigured() && mediaModerationAllowed(db, m.chat, "antinsfw")) {
    const type = detectMediaType(m);
    const isSticker = type === "sticker";
    const isAnimated = type === "video" || isSticker ? isAnimatedMedia(m) : false;
    const inspect = type === "image" || type === "video" || isSticker;
    if (inspect) {
      try {
        const buffer = await downloadMedia(m, sock);
        if (buffer) {
          const result =
            type === "image"
              ? await classifyImageBuffer(buffer)
              : await classifyAnimatedBuffer(buffer, getMimetype(m));
          if (result.available && result.isNsfw) {
            const mediaType = isSticker ? (isAnimated ? "animated-sticker" : "sticker") : type;

            /*
             * Deleting another member's message needs the bot to be an admin.
             * When it is not, fall back to a warning so the group is still told
             * what was found — never silently ignore a flagged message, and
             * never claim a deletion that did not happen.
             */
            if (await ensureBotCanAct(sock, m)) {
              const media =
                buffer.length <= MAX_FORWARD_BYTES
                  ? { buffer, mediaType: type, mimetype: getMimetype(m), fileName: m.fileName || "" }
                  : null;
              await actionMessage(sock, m, "antinsfw");
              await logModerationEvent(
                {
                  type: "moderation",
                  action: "delete",
                  reason: "antinsfw",
                  groupId: m.chat,
                  actorId: m.sender,
                  messageId: m.id,
                  media,
                  metadata: { mediaType, score: result.score ?? null },
                },
                sock,
              );
              return true;
            }

            await warnInsteadOfDelete(sock, m, "antinsfw", "konten tidak pantas");
            await logModerationEvent(
              {
                type: "moderation",
                action: "warn",
                reason: "antinsfw",
                groupId: m.chat,
                actorId: m.sender,
                messageId: m.id,
                metadata: { mediaType, score: result.score ?? null, botNotAdmin: true },
              },
              sock,
            );
            return false;
          }
        }
      } catch (error) {
        logger.warn(`[moderation] antinsfw failed: ${error.message}`);
      }
    }
  }

  /* antiaudio (sound sticker: ear rape + NSFW moaning). Unlike antinsfw this is
     NOT limited to the antinsfw toggle: it has its own mode (`warn` / `del`). */
  if (isStickerAudioModerationOn(group) && mediaModerationAllowed(db, m.chat, "antiaudio")) {
    try {
      const handled = await runStickerAudioCheck(m, sock, group);
      if (handled) return true;
    } catch (error) {
      logger.warn(`[moderation] antiaudio failed: ${error.message}`);
    }
  }

  return false;
}

/**
 * Inspect a sound sticker and act on it according to the group's antiaudio
 * settings. Returns true when the message was actioned (deleted) so the
 * pipeline stops processing it.
 *
 * In `warn` mode nothing is deleted: the bot posts a single advisory reply and
 * logs the event, so a false positive costs a line of text instead of a
 * member's sticker.
 */
export async function runStickerAudioCheck(m, sock, group) {
  if (!m.isSticker) return false;

  const settings = readAudioSettings(group);
  // Guard here as well as in runModeration: this function is also reachable
  // directly (tests, future call sites) and must never act when switched off.
  if (settings.mode === "off") return false;

  const audio = stickerAudioMessage(m.raw || m.message);
  if (!audio) return false;
  // `_audioStub` is a test seam: it lets a suite supply decoded audio without a
  // network round-trip. Production code never sets it.
  let finalAudio = m._audioStub || (await downloadSubMessage(audio, "audio"));

  /*
   * The visual vote needs the sticker canvas. Only download it when a
   * classifier is actually configured — otherwise this is a wasted (slow)
   * network round-trip, and ear rape is decided by the audio alone anyway.
   */
  let webpBuffer = null;
  if (isNsfwDetectorConfigured()) {
    try {
      webpBuffer = await downloadMedia(m, sock);
    } catch {
      webpBuffer = null;
    }
  }

  // Some third-party exporters store the audio inside the webp itself.
  if (!finalAudio?.length && webpBuffer) finalAudio = extractEmbeddedAudio(webpBuffer);
  if (!finalAudio?.length) return false;

  const result = await analyseStickerAudio(finalAudio, {
    webpBuffer,
    mimetype: getMimetype(m) || "image/webp",
    isAnimated: isAnimatedMedia(m),
    settings,
  });
  if (!result.available || !result.flagged) return false;

  const detail = describeVerdict(result);
  const canAct = settings.mode === "del" && (await ensureBotCanAct(sock, m));

  if (canAct) {
    const media =
      webpBuffer && webpBuffer.length <= MAX_FORWARD_BYTES
        ? { buffer: webpBuffer, mediaType: "sticker", mimetype: "image/webp", fileName: "" }
        : null;
    await actionMessage(sock, m, "antiaudio", detail);
    await logModerationEvent(
      {
        type: "moderation",
        action: "delete",
        reason: "antiaudio",
        groupId: m.chat,
        actorId: m.sender,
        messageId: m.id,
        media,
        metadata: {
          category: result.reason,
          detail,
          audio: result.analysis.metrics,
          moanScore: result.analysis.moan?.score ?? null,
          visualNsfw: result.visual?.isNsfw ?? null,
        },
      },
      sock,
    );
    return true;
  }

  // warn mode (or del mode without permission to delete): advise, never delete.
  try {
    const who = m.sender ? `@${String(m.sender).split("@")[0]}` : "Anggota";
    const why = result.reason === "earrape" ? "Audio stiker terlalu keras/earrape" : "Audio stiker berisi suara tidak pantas";
    const suffix = settings.mode === "del" ? "\n> Bot bukan admin, jadi pesan tidak dihapus." : "";
    await sock.sendMessage(m.chat, {
      text: `⚠️ *Peringatan* (${who})\n\n> ${why}.\n> ${detail}${suffix}`,
      mentions: m.sender ? [m.sender] : [],
    });
  } catch {
    /* advisory is best-effort */
  }
  await logModerationEvent(
    {
      type: "moderation",
      action: "warn",
      reason: "antiaudio",
      groupId: m.chat,
      actorId: m.sender,
      messageId: m.id,
      metadata: {
        category: result.reason,
        detail,
        audio: result.analysis.metrics,
        moanScore: result.analysis.moan?.score ?? null,
        visualNsfw: result.visual?.isNsfw ?? null,
      },
    },
    sock,
  );
  return false;
}

/** Extract the first URL/domain from a message for a redacted antilink log. */
function firstLink(text) {
  const match = String(text || "").match(/(https?:\/\/[^\s]+)|(\b[a-z0-9-]+\.(com|net|org|co|id|io|me|link|xyz|info|biz|ly|gg|to|dev|app)\b\S*)/i);
  if (!match) return "";
  const raw = match[0];
  try {
    return new URL(raw.startsWith("http") ? raw : `http://${raw}`).host;
  } catch {
    return raw.slice(0, 60);
  }
}

/**
 * Deleting another member's message requires the bot to be a group admin.
 * When it is not, we do not pretend to moderate (no phantom "deleted" notice).
 */
async function ensureBotCanAct(sock, m) {
  if (m.isBotAdmin) return true;
  try {
    return await isBotAdminCached(sock, m.chat);
  } catch {
    return false;
  }
}

/**
 * Anti-virtex for direct messages: when the owner enabled `antivirtexdm`, a
 * virtex-like private message is reported to the owner rather than deleted.
 */
export async function runDirectVirtexCheck(m, sock, ownerNumbers) {
  if (m.isGroup) return false;
  let db;
  try {
    db = getDatabase();
  } catch {
    return false;
  }
  if (!db.setting("antivirtexdm")) return false;
  if (m.isOwner || isOwnerOrWhitelistedIn(m)) return false;
  if (!isVirtexLike(String(m.body || ""))) return false;

  const owners = Array.isArray(ownerNumbers) ? ownerNumbers : [];
  const text = `⚠️ *Antivirtex (DM)*\n\n> Dari: @${String(m.sender).split("@")[0]}\n> Preview: ${preview(m)}`;
  for (const owner of owners) {
    try {
      await sock.sendMessage(`${owner}@s.whatsapp.net`, { text, mentions: [m.sender] });
    } catch {
      /* ignore */
    }
  }
  return true;
}
