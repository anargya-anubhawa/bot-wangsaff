/**
 * VEA — `.call` / `.media` / `.savemedia`
 *
 * Baileys (MD) cannot place a native WhatsApp voice/video call — there is no
 * call-offer transport. What it can do is `createCallLink()`, so `.call`
 * sends the target a joinable WhatsApp call link, optionally followed by a
 * library media file (audio note / video) from `assets/audio|video`.
 *
 *   .call media                      → list library media
 *   .call <nomor|jid|grup|alias>     → kirim call link (audio)
 *   .call <target> video             → call link video
 *   .call <target> 1                 → call link + media id 1
 *   .call <target> video <nama>      → call link video + media by name
 *   .media list | .media <id|nama>   → list / putar media di chat ini
 *   .savemedia <nama> (balas audio/video) → simpan ke assets/
 */
import fs from "fs";
import {
  findMedia,
  listMedia,
  saveMediaBuffer,
  sendCallDelivery,
  MAX_SAVED_MEDIA_BYTES,
} from "../../lib/call-media.js";
import { resolveGroup } from "../../lib/group-registry.js";
import { getDatabase } from "../../lib/database.js";
import { getConfiguredTimezone } from "../../lib/settings.js";
import {
  loadCallSchedules,
  saveCallSchedules,
  isValidHHMM,
  isValidOnceDate,
  WEEKDAYS,
} from "../../lib/call-scheduler.js";

const pluginConfig = {
  name: "call",
  alias: ["media", "savemedia"],
  category: "tools",
  description: "Kirim call link WhatsApp + media library (assets/audio|video)",
  usage: ".call <nomor|grup|alias> [audio|video] [mediaId]  /  .call media  /  .media [list|<id>]  /  .savemedia <nama>",
  permission: "all",
  cooldown: 3,
  isEnabled: true,
};

function fmtSize(n) {
  if (!n) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function listText(override) {
  const entries = listMedia(override);
  if (!entries.length) {
    return `🎵 *Media Library*\n\n_Kosong. Tambahkan file ke \`assets/audio\`/\`assets/video\` atau pakai \`.savemedia\`._`;
  }
  const lines = entries.map(
    (e) => `${e.id}. [${e.kind}] ${e.title} (${fmtSize(e.size)})`,
  );
  return `🎵 *Media Library*\n\n${lines.join("\n")}\n\n> Pakai: \`.call <target> <id>\`, \`.media <id>\``;
}

function usage(m) {
  return m.reply(
    `📞 *Call / Media*\n\n` +
      `• \.call media — daftar media\n` +
      `• \.call <nomor|grup|alias> [audio|video] [id media]\n` +
      `• \.call schedule <target> <HH:MM> <daily|weekly <hari>|once <dd.mm.yyyy>> [audio|video] [id media]\n` +
      `• \.call schedule list / \.call schedule del <id>\n` +
      `• \.media list / \.media <id|nama> — putar di chat ini\n` +
      `• \.savemedia <nama> — balas audio/video untuk disimpan ke assets/`,
  );
}

function privileged(m) {
  return Boolean(m.isOwner || m.isAdmin);
}

function resolveCallTarget(raw) {
  const token = String(raw || "").trim();
  if (!token) return null;
  if (/@g\.us$/i.test(token)) return token;
  if (/@(?:s\.whatsapp\.net|lid|newsletter)$/i.test(token)) return token;
  try {
    const g = resolveGroup(token);
    if (g?.groupId) return g.groupId;
  } catch {
    /* database not ready (unit tests) — fall through to number handling */
  }
  let digits = token.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  if (digits.length >= 9 && digits.length <= 15) return `${digits}@s.whatsapp.net`;
  return null;
}

async function sendEntry(sock, jid, entry, quoted) {
  const buffer = fs.readFileSync(entry.path);
  if (entry.kind === "video") {
    return sock.sendMessage(jid, { video: buffer, mimetype: entry.mimetype, caption: entry.title }, quoted ? { quoted } : undefined);
  }
  return sock.sendMessage(jid, { audio: buffer, mimetype: entry.mimetype }, quoted ? { quoted } : undefined);
}

function scheduleUsage(m) {
  const prefix = m.prefix || ".";
  return m.reply(
    `⏰ *Call Schedule*\n\n` +
      `> \`${prefix}call schedule <target> <HH:MM> daily [audio|video] [id media]\`\n` +
      `> \`${prefix}call schedule 085123456789 08:00 daily audio 1\`\n` +
      `> \`${prefix}call schedule grupalias 19:30 weekly monday video creep\`\n` +
      `> \`${prefix}call schedule 085123456789 21:00 once 25.12.2026 video 2\`\n\n` +
      `> \`${prefix}call schedule list\` / \`${prefix}call schedule del <id>\`\n` +
      `> Zona waktu: ${getConfiguredTimezone()}`,
  );
}

async function handler(m, { sock, db: ctxDb, mediaDirs }) {
  const command = String(m.command || "call").toLowerCase();
  const override = mediaDirs || {};
  const args = m.args || [];

  /* ── .media ── */
  if (command === "media") {
    const sub = String(args[0] || "").toLowerCase();
    if (!args.length || sub === "list" || sub === "ls") return m.reply(listText(override));
    const query = sub === "info" ? args.slice(1).join(" ") : args.join(" ");
    const entry = findMedia(query, override);
    if (!entry) return m.reply(`❌ Media tidak ditemukan: "${query}".\n\n${listText(override)}`);
    if (sub === "info") {
      return m.reply(`🎵 *#${entry.id} [${entry.kind}]* ${entry.title}\nFile: ${entry.name}\nUkuran: ${fmtSize(entry.size)}\nMime: ${entry.mimetype}`);
    }
    await sendEntry(sock, m.chat, entry, m.raw);
    return;
  }

  /* ── .savemedia ── */
  if (command === "savemedia") {
    if (!privileged(m)) return m.reply("❌ Khusus owner/admin grup.");
    let buffer = null;
    let kind = "audio";
    let sourceName = "";
    try {
      if (m.quoted?.isVideo) {
        kind = "video";
        buffer = await m.quoted.download();
        sourceName = m.quoted.fileName || "";
      } else if (m.quoted?.isAudio) {
        kind = "audio";
        buffer = await m.quoted.download();
        sourceName = m.quoted.fileName || "";
      } else if (m.isVideo && typeof m.download === "function") {
        kind = "video";
        buffer = await m.download();
      } else if (m.isAudio && typeof m.download === "function") {
        kind = "audio";
        buffer = await m.download();
      }
    } catch (err) {
      return m.reply(`❌ Gagal mengunduh media: ${err.message}`);
    }
    if (!buffer?.length) {
      return m.reply("❌ Balas pesan audio/video yang ingin disimpan, lalu kirim `.savemedia <nama>`.");
    }
    if (buffer.length > MAX_SAVED_MEDIA_BYTES) return m.reply("❌ Media melebihi 50 MB.");
    const name = args.join(" ").trim() || sourceName || `media-${Date.now()}`;
    const extMatch = String(sourceName || name).match(/\.[a-z0-9]+$/i);
    try {
      const entry = saveMediaBuffer(buffer, { name, kind, ext: extMatch?.[0] }, override);
      return m.reply(`✅ Tersimpan: #${entry.id} [${entry.kind}] ${entry.title} (${fmtSize(entry.size)})`);
    } catch (err) {
      return m.reply(`❌ Gagal menyimpan media: ${err.message}`);
    }
  }

  /* ── .call ── */
  const first = String(args[0] || "").toLowerCase();
  if (!args.length || first === "media" || first === "list" || first === "ls") {
    return args.length ? m.reply(listText(override)) : usage(m);
  }

  /* ── .call schedule ── */
  if (first === "schedule" || first === "jadwal") {
    let db = ctxDb;
    if (!db) {
      try {
        db = getDatabase();
      } catch {
        db = null;
      }
    }
    if (!db) return m.reply("❌ Database belum siap.");
    const schedules = loadCallSchedules(db);
    const sub = String(args[1] || "").toLowerCase();

    if (!sub || sub === "list" || sub === "ls") {
      const mine = Object.values(schedules).filter((s) => m.isOwner || s.createdBy === m.sender);
      if (!mine.length) {
        return m.reply(`⏰ Belum ada call schedule.\n\n> Buat: \`.call schedule 085123456789 08:00 daily audio 1\``);
      }
      const lines = mine.map(
        (s) =>
          `• \`${s.id}\` → ${s.targetJid} jam ${s.sendTime} (${s.recurrence}${s.recurrenceValue ? ` ${s.recurrenceValue}` : ""}) [${s.mode}] media: ${s.mediaName || s.mediaQuery || "-"}${s.active ? "" : " (nonaktif)"}`,
      );
      return m.reply(`⏰ *Call Schedule Kamu*\n\n${lines.join("\n")}`);
    }

    if (sub === "del" || sub === "delete" || sub === "hapus") {
      const id = args[2];
      const found = schedules[id];
      if (!found) return m.reply(`❌ Call schedule tidak ditemukan: "${id || ""}".`);
      if (!m.isOwner && found.createdBy !== m.sender) return m.reply("❌ Ini call schedule milik orang lain.");
      delete schedules[id];
      saveCallSchedules(db, schedules);
      return m.reply(`✅ Call schedule \`${id}\` dihapus.`);
    }

    if (!privileged(m)) return m.reply("❌ Khusus owner/admin grup untuk membuat call schedule.");
    const [targetToken, sendTime, recurrenceRaw, ...restAll] = args.slice(1);
    if (!targetToken || !sendTime || !recurrenceRaw) return scheduleUsage(m);
    if (!isValidHHMM(sendTime)) return m.reply("❌ Format waktu harus HH:MM (24 jam), mis. `08:00`.");

    const recurrence = String(recurrenceRaw).toLowerCase();
    let recurrenceValue = null;
    let rest = restAll;
    if (recurrence === "weekly") {
      recurrenceValue = String(restAll[0] || "").toLowerCase();
      if (!WEEKDAYS.includes(recurrenceValue)) {
        return m.reply(`❌ Sebutkan hari: ${WEEKDAYS.join(", ")}.`);
      }
      rest = restAll.slice(1);
    } else if (recurrence === "once") {
      recurrenceValue = restAll[0] || null;
      if (!isValidOnceDate(recurrenceValue)) return m.reply("❌ Format tanggal harus `dd.mm.yyyy`, mis. `25.12.2026`.");
      rest = restAll.slice(1);
    } else if (recurrence !== "daily") {
      return m.reply("❌ Recurrence tidak valid: pilih `daily`, `weekly <hari>`, atau `once <dd.mm.yyyy>`.");
    }

    let mode = "audio";
    const mediaTokens = [];
    for (const t of rest) {
      const low = String(t).toLowerCase();
      if (low === "video" || low === "vc" || low === "videocall") mode = "video";
      else if (low === "audio" || low === "voice" || low === "voicecall") mode = "audio";
      else mediaTokens.push(t);
    }
    const mediaQuery = mediaTokens.join(" ").trim();
    const entry = mediaQuery ? findMedia(mediaQuery, override) : null;
    if (mediaQuery && !entry) {
      return m.reply(`❌ Media tidak ditemukan: "${mediaQuery}".\n\n${listText(override)}`);
    }

    const targetJid = resolveCallTarget(targetToken);
    if (!targetJid) {
      return m.reply(`❌ Target tidak dikenali: "${targetToken}". Gunakan nomor, JID grup, atau alias grup terdaftar.`);
    }

    const id = `call_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    schedules[id] = {
      id,
      targetToken,
      targetJid,
      mode,
      mediaQuery: mediaQuery || null,
      mediaName: entry?.name || null,
      sendTime,
      recurrence,
      recurrenceValue,
      active: true,
      createdBy: m.sender || null,
      createdAt: new Date().toISOString(),
      lastFiredAt: null,
    };
    saveCallSchedules(db, schedules);
    return m.reply(
      `✅ *Call schedule dibuat.*\n\n` +
        `> ID: \`${id}\`\n> Target: ${targetJid}\n> Waktu: ${sendTime} (${recurrence}${recurrenceValue ? ` ${recurrenceValue}` : ""}, ${getConfiguredTimezone()})\n` +
        `> Mode: ${mode}\n> Media: ${entry ? `#${entry.id} ${entry.title}` : "-"}\n\n` +
        `> Hapus: \`.call schedule del ${id}\``,
    );
  }

  if (!privileged(m)) return m.reply("❌ Khusus owner/admin grup untuk memanggil target lain.");

  const targetToken = args[0];
  const rest = args.slice(1);
  let mode = "audio";
  const mediaTokens = [];
  for (const t of rest) {
    const low = String(t).toLowerCase();
    if (low === "video" || low === "vc" || low === "videocall") mode = "video";
    else if (low === "audio" || low === "voice" || low === "voicecall") mode = "audio";
    else mediaTokens.push(t);
  }
  const mediaQuery = mediaTokens.join(" ").trim();
  const entry = mediaQuery ? findMedia(mediaQuery, override) : null;
  if (mediaQuery && !entry) {
    return m.reply(`❌ Media tidak ditemukan: "${mediaQuery}".\n\n${listText(override)}`);
  }

  const target = resolveCallTarget(targetToken);
  if (!target) {
    return m.reply(
      `❌ Target tidak dikenali: "${targetToken}".\n\n> Gunakan nomor (08…/628…), JID grup, atau alias grup terdaftar.`,
    );
  }

  const { link } = await sendCallDelivery(sock, { targetJid: target, mode, entry });

  return m.reply(
    `✅ Panggilan ${mode} ke ${target} terkirim` +
      (link ? `.\nLink: ${link}` : " (link tidak tersedia dari server).") +
      (entry ? `\nMedia #${entry.id}: ${entry.title}` : ""),
  );
}

export { pluginConfig as config, handler };
