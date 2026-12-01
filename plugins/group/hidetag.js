/**
 * VEA — /hidetag
 *
 * Sends a message that mentions everyone but shows no visible mention text.
 *
 * Remote-capable: an optional leading token may name another group — an alias
 * (`.setgroupalias`), a bare internal id (`120363001`), a full JID
 * (`120363001@g.us`) or an invite link (`https://chat.whatsapp.com/XXXX`):
 *
 *   .hidetag <message>                  → this group
 *   .hidetag <grup> <message>           → another group, mentions its members
 *   .hidetag <grup>                     → mentions only, no text at all
 *
 * The forwarded message deliberately carries NO text when no message is given
 * (that is what "hidetag" means), so the remote form needs `helpOnEmpty: false`
 * to survive the automatic usage card in `.hidetag`/`.ht` invocations.
 */
import { generateWAMessageFromContent } from "@whiskeysockets/baileys";
import { getParticipantJids } from "../../lib/lid.js";
import {
  resolveGroup,
  resolveManagedTarget,
  looksLikeGroupRef,
  ALIAS_NOT_FOUND_MESSAGE,
  BOT_NOT_IN_GROUP_MESSAGE,
} from "../../lib/group-registry.js";
import { getGroupMetadataCached } from "../../lib/group-cache.js";

const INVITE_RE = /^(?:https?:\/\/)?chat\.whatsapp\.com\/([^\s?/#]+)/i;

const pluginConfig = {
  name: "hidetag",
  alias: ["ht", "h"],
  category: "group",
  description: "Mention everyone without showing the mentions (supports a remote group target)",
  usage: ".hidetag [grup] [message]",
  examples: [
    ".hidetag (Good morning)",
    ".hidetag kelas-a (Good morning)",
    ".hidetag kelas-a",
    ".hidetag https://chat.whatsapp.com/XXXX",
  ],
  parameters: [
    { name: "grup", description: "Opsional: target grup lain (alias/id/link). Tanpa ini = grup ini." },
    { name: "message", description: "Teks yang dikirim. Kosongkan untuk tag saja tanpa teks." },
  ],
  /* `.ht <grup>` with no message is a valid call: tag only, no text. */
  helpOnEmpty: false,
  isGroup: true,
  isAdmin: true,
  cooldown: 15,
  isEnabled: true,
};

/** True when `token` plausibly names a group (resolvable alias/id or an invite link). */
function isTargetToken(token) {
  const t = String(token || "").trim();
  if (!t) return false;
  if (INVITE_RE.test(t) || looksLikeGroupRef(t)) return true;
  return !!resolveGroup(t);
}

/** Turn a token (alias / id / JID / invite link) into a group JID, or null. */
async function tokenToGroupJid(token, sock) {
  const t = String(token || "").trim();
  const invite = INVITE_RE.exec(t);
  if (invite) {
    if (typeof sock.groupGetInviteInfo !== "function") return null;
    try {
      const info = await sock.groupGetInviteInfo(invite[1]);
      return info?.id || null;
    } catch {
      return null;
    }
  }
  const resolved = resolveGroup(t);
  if (resolved) return resolved.groupId;
  if (/@g\.us$/i.test(t)) return t;
  if (/^\d{5,}$/.test(t)) return `${t}@g.us`;
  return null;
}

/**
 * Split the arguments into `{ targetArg, text }`.
 *
 * A leading token is only treated as a target when there is *something after
 * it*, when it clearly looks like a group reference (JID / numeric id / invite
 * link), or when it resolves to a registered group that is not the current
 * chat. That keeps `.ht (hello kelas-a)` and `.ht Halo semua` as plain text —
 * a short message must never be swallowed as a group alias.
 */
function parseTarget(m) {
  const args = m.args || [];
  const current = m.isGroup ? m.chat : null;

  if (args.length === 0) return { targetArg: null, text: "" };

  const first = args[0];
  const rest = args.slice(1);

  if (rest.length > 0) {
    if (INVITE_RE.test(first) || looksLikeGroupRef(first)) return { targetArg: first, text: rest.join(" ") };
    const resolved = resolveGroup(first);
    if (resolved && resolved.groupId !== current) return { targetArg: first, text: rest.join(" ") };
    return { targetArg: null, text: args.join(" ") };
  }

  /* single token — only a hard group reference (or a remote alias) is a target */
  if (INVITE_RE.test(first) || looksLikeGroupRef(first)) return { targetArg: first, text: "" };
  const resolved = resolveGroup(first);
  if (resolved && resolved.groupId !== current) return { targetArg: first, text: "" };

  return { targetArg: null, text: (m.text || "").trim() };
}

async function handler(m, ctx) {
  const { sock, config } = ctx;
  const prefix = m.prefix || config.command?.prefix || ".";
  const hasQuoted = !!m.quoted;
  const { targetArg, text } = parseTarget(m);
  const cleanText = String(text || "")
    .trim()
    .replace(/^\(([\s\S]*)\)$/, "$1")
    .trim();

  /* ── resolve the destination group ── */
  let jid;
  let label = null;
  if (targetArg) {
    /* remote target: registration + management rights are enforced for us */
    const target = await resolveManagedTarget(m, ctx, { args: [targetArg] });
    if (target.error) return m.reply(target.error);
    jid = await tokenToGroupJid(targetArg, sock);
    if (!jid) return m.reply(ALIAS_NOT_FOUND_MESSAGE);
    label = target.alias || jid.split("@")[0];
  } else {
    jid = m.chat;
  }

  /* ── members of the destination group (this group reuses the live metadata) ── */
  const metadata = jid === m.chat ? m.groupMetadata : await getGroupMetadataCached(sock, jid);
  const participants = metadata?.participants || [];
  if (!participants.length) {
    return m.reply(
      jid === m.chat
        ? "❌ Anggota grup tidak ditemukan."
        : `${BOT_NOT_IN_GROUP_MESSAGE}`,
    );
  }
  const mentions = getParticipantJids(participants);

  /* ── build the hidden-mention payload ── */
  if (!hasQuoted && !cleanText && !targetArg) {
    return m.reply(
      `Kirim teks, balas sebuah pesan, atau sebutkan grup tujuan.\n\n` +
        `> Contoh: \`${prefix}hidetag (Selamat pagi)\`\n` +
        `> Remote: \`${prefix}hidetag <grup> (Selamat pagi)\`\n` +
        `> Tag saja: \`${prefix}hidetag <grup>\``,
    );
  }

  let messageContent;
  if (hasQuoted) {
    const quotedMsg = m.quoted.message || { conversation: m.quoted.body || "" };
    messageContent = JSON.parse(JSON.stringify(quotedMsg));
    /* A plain-text quote serialises to `{ conversation: "..." }`, which has no
       `contextInfo` slot — the mentions would be dropped (or throw). Promote it
       to an extended text message so it can carry them. */
    if (!messageContent.extendedTextMessage && typeof messageContent.conversation === "string") {
      messageContent = { extendedTextMessage: { text: messageContent.conversation } };
    }
  } else if (cleanText) {
    messageContent = { extendedTextMessage: { text: cleanText } };
  } else {
    /* no message at all — an empty text bubble whose contextInfo carries the
       mentions, so the group is tagged with nothing visible. */
    messageContent = { extendedTextMessage: { text: "" } };
  }

  const msg = generateWAMessageFromContent(jid, messageContent, {
    userJid: sock.user?.id,
    messageId: undefined,
  });

  const type = Object.keys(msg.message)[0];
  if (msg.message[type]) {
    msg.message[type].contextInfo = {
      ...(msg.message[type].contextInfo || {}),
      mentionedJid: mentions,
    };
  }

  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id });

  /* `.ht <grup>` — confirm to the sender that the tag actually landed there,
     since the forwarded bubble itself carries no text. */
  if (targetArg && !hasQuoted && !cleanText) {
    try {
      await m.reply(`✅ Tag terkirim ke *${label}* (${mentions.length} anggota).`);
    } catch {
      /* the tag is what matters; a missing confirmation must not fail the turn */
    }
  }
}

export { pluginConfig as config, handler };
