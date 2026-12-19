/**
 * VEA — /bugmenu  (alias: /umbrella, /umenu)
 *
 * Menu interaktif (native flow) untuk semua fitur umbrella:
 *   - Sendbug (bug0..bug11)
 *   - Group action (banned / kudeta1-3)
 *   - Spam OTP (otp / sms / call)
 *   - Spam NGL
 *   - Spam Telegram
 *   - Spam Gmail
 *   - Send pairing
 *
 * Alur: tap kategori → tap mode → bot minta input di chat → user ketik input.
 * State pilihan disimpan di memory per-chat (Map) selama 5 menit.
 */
import { registerFlowRoute } from "../../lib/flow-router.js";
import { sendNativeFlow, createSingleSelect } from "../../lib/flow.js";
import { registerPendingConsumer } from "../../lib/pending-consumers.js";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "bugmenu",
  alias: ["umbrella", "umenu"],
  category: "umbrella",
  description: "Menu interaktif semua fitur umbrella",
  usage: ".bugmenu",
  examples: [".bugmenu"],
  permission: "owner",
  cooldown: 5,
  isEnabled: true,
};

/* ───────────── pending input state (per chat) ───────────── */

/** chatJid → { action, mode, ts, expect: 'args' } */
const PENDING = new Map();
const PENDING_TTL = 5 * 60 * 1000;

function setPending(chat, data) {
  PENDING.set(chat, { ...data, ts: Date.now() });
}

function getPending(chat) {
  const p = PENDING.get(chat);
  if (!p) return null;
  if (Date.now() - p.ts > PENDING_TTL) {
    PENDING.delete(chat);
    return null;
  }
  return p;
}

function clearPending(chat) {
  PENDING.delete(chat);
}

/* ───────────── menu builders ───────────── */

const CATEGORIES = [
  { key: "sendbug", title: "🐞 Sendbug", desc: "Kirim payload bug (bug0-bug11)" },
  { key: "unsend", title: "🧹 Unsend", desc: "Hapus pesan bug berdasarkan ID" },
  { key: "cooler", title: "🧊 Cooler", desc: "5 pesan panjang untuk menutupi virtex" },
  { key: "group", title: "👥 Group Action", desc: "Banned / kudeta1-3" },
  { key: "otp", title: "📱 Spam OTP", desc: "otp / sms / call" },
  { key: "ngl", title: "💬 Spam NGL", desc: "Kirim pertanyaan NGL" },
  { key: "telegram", title: "📡 Spam Telegram", desc: "Via Bot API" },
  { key: "gmail", title: "📧 Spam Gmail", desc: "Pakai akun gmail.json" },
  { key: "pair", title: "🔑 Send Pairing", desc: "Spam pairing code" },
];

function rowsForCategory(key) {
  if (key === "sendbug") {
    return Object.keys(engine.BUG_MODES).map((k) => ({
      id: `umbrella:pick:sendbug:${k}`,
      title: k,
      description: engine.BUG_MODES[k].label,
    }));
  }
  if (key === "group") {
    return Object.keys(engine.GROUP_MODES).map((k) => ({
      id: `umbrella:pick:group:${k}`,
      title: k,
      description: engine.GROUP_MODES[k],
    }));
  }
  if (key === "otp") {
    return Object.keys(engine.OTP_MODES).map((k) => ({
      id: `umbrella:pick:otp:${k}`,
      title: k,
      description: engine.OTP_MODES[k],
    }));
  }
  return [];
}

async function sendMainMenu(m, ctx) {
  const buttons = [
    createSingleSelect({
      title: "Pilih kategori",
      sectionTitle: "Umbrella",
      rows: CATEGORIES.map((c) => ({
        id: `umbrella:cat:${c.key}`,
        title: c.title,
        description: c.desc,
      })),
    }),
  ];

  const ok = await sendNativeFlow(ctx.sock, m.chat, {
    body:
      `🧭 *UMBRELLA MENU*\n\n` +
      `Pilih kategori untuk membuka mode:\n` +
      `• Sendbug: bug0 - bug11\n` +
      `• Group: banned / kudeta1-3\n` +
      `• Spam: OTP / NGL / Telegram / Gmail\n` +
      `• Pairing: spam pairing code\n\n` +
      `> Ketuk salah satu untuk lanjut.`,
    footer: "Umbrella — fitur bot",
    buttons,
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "bugmenu",
  });

  if (!ok) {
    return m.reply(
      `🧭 *UMBRELLA MENU*\n\n` +
        CATEGORIES.map((c) => `• ${c.title} — ${c.desc}`).join("\n") +
        `\n\n> Ketik \`${m.prefix}bugmenu\` untuk membuka menu.`,
    );
  }
  return true;
}

async function sendCategoryMenu(m, ctx, key) {
  const cat = CATEGORIES.find((c) => c.key === key);
  if (!cat) return m.reply("❌ Kategori tidak dikenal.");

  const rows = rowsForCategory(key);

  if (!rows.length) {
    // Kategori yang tidak punya sub-mode: langsung minta input
    await askInput(m, ctx, key, "");
    return true;
  }

  const buttons = [
    createSingleSelect({
      title: cat.title,
      sectionTitle: cat.title,
      rows: rows.map((r) => ({ id: r.id, title: r.title, description: r.description })),
    }),
  ];

  const ok = await sendNativeFlow(ctx.sock, m.chat, {
    body: `${cat.title}\n\n${cat.desc}\n\n> Ketuk mode yang diinginkan.`,
    footer: "Umbrella — pilih mode",
    buttons,
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "bugmenu",
  });

  if (!ok) {
    return m.reply(`${cat.title}\n\n${rows.map((r) => `• ${r.title} — ${r.description}`).join("\n")}`);
  }
  return true;
}

/** Minta input (argument) dari user di chat. */
async function askInput(m, ctx, action, mode) {
  let text = "";
  let example = "";

  switch (action) {
    case "sendbug":
      text = `🐞 *Sendbug — ${mode}* (${engine.BUG_MODES[mode]?.label || mode})\n\nKirim: \`<target> <jumlah>\``;
      example = `628123456789 5`;
      break;
    case "group":
      text = `👥 *Group — ${mode}*\n\nKirim: \`<link/nomor grup>\``;
      example = `https://chat.whatsapp.com/XXXX`;
      break;
    case "otp":
      text = `📱 *OTP — ${mode}*\n\nKirim: \`<nomor>\``;
      example = `628123456789`;
      break;
    case "ngl":
      text = `💬 *NGL*\n\nKirim: \`<username> <pertanyaan> [jumlah]\``;
      example = `target halo 10`;
      break;
    case "telegram":
      text = `📡 *Telegram*\n\nKirim: \`<bot_token> <chat_id> <pesan> [jumlah]\``;
      example = `123:ABC -1001234 halo 5`;
      break;
    case "gmail":
      text = `📧 *Gmail*\n\nKirim: \`<email> <subject> <pesan>\``;
      example = `target@mail.com Halo Pesan tes`;
      break;
    case "pair":
      text = `🔑 *Send Pairing*\n\nKirim: \`<nomor> [jumlah]\``;
      example = `628123456789 3`;
      break;
    case "unsend":
      text = `🧹 *Unsend*\n\nKirim: \`<id>\` atau \`list\` atau \`all\``;
      example = `3EB0ABC123`;
      break;
    case "cooler":
      text = `🧊 *Cooler*\n\nKirim: \`<target>\` atau \`-\` untuk chat ini`;
      example = `-`;
      break;
    default:
      return m.reply("❌ Aksi tidak dikenal.");
  }

  setPending(m.chat, { action, mode });

  return m.reply(
    `${text}\n\n` +
      `> Contoh: \`${example}\`\n` +
      `> Ketik \`cancel\` untuk batal.\n` +
      `> Waktu tunggu 5 menit.`,
  );
}

/* ───────────── flow route ───────────── */

registerFlowRoute("umbrella", async (m, ctx, { action, args }) => {
  const [kind, ...rest] = [action, ...args];

  if (kind === "cat") {
    return sendCategoryMenu(m, ctx, rest[0]);
  }

  if (kind === "pick") {
    const [cat, mode] = rest;
    return askInput(m, ctx, cat, mode);
  }

  return false;
});

/* ───────────── command handler ───────────── */

async function handler(m, ctx) {
  const arg = (m.args || [])[0];

  if (!arg) {
    return sendMainMenu(m, ctx);
  }

  // .bugmenu <kategori> → langsung ke submenu
  if (CATEGORIES.some((c) => c.key === arg)) {
    return sendCategoryMenu(m, ctx, arg);
  }

  return sendMainMenu(m, ctx);
}

/* ───────────── pending input consumer ───────────── */

/**
 * Dipanggil dari core pipeline untuk menangkap input setelah menu.
 * Diekspor agar bisa dipakai plugin lain atau hook pesan.
 */
export async function consumePendingInput(m, ctx) {
  const p = getPending(m.chat);
  if (!p) return false;

  const text = String(m.body || m.text || "").trim();
  if (!text) return false;

  if (text.toLowerCase() === "cancel") {
    clearPending(m.chat);
    await m.reply("❌ Dibatalkan.");
    return true;
  }

  clearPending(m.chat);
  const args = text.split(/\s+/);

  // Delegasikan ke engine sesuai aksi
  try {
    if (p.action === "sendbug") {
      const [target, amountRaw] = args;
      const amount = Math.min(Math.max(parseInt(amountRaw, 10) || 1, 1), 100);
      const res = await engine.sendBug(ctx.sock, target, p.mode, amount);
      if (res.error) return m.reply(`❌ Gagal: ${res.error}`), true;
      const ids = Array.isArray(res.ids) ? res.ids : [];
      const idLines = ids.length ? `\n\n🆔 ID: ${ids.map((id) => `\`${id}\``).join(", ")}` : "";
      await m.reply(
        `✅ *Selesai* — ${p.mode}\n• Berhasil: ${res.ok}/${res.total}\n• Gagal: ${res.fail}${idLines}`,
      );
      return true;
    }
    if (p.action === "group") {
      const res = await engine.groupMode(ctx.sock, args[0], p.mode);
      if (res.error) return m.reply(`❌ Gagal: ${res.error}`), true;
      await m.reply(`✅ *Selesai* — ${p.mode}\n• Berhasil: ${res.ok}/${res.total}`);
      return true;
    }
    if (p.action === "otp") {
      const res = await engine.sendOtp(m.pushName || m.sender || "user", args[0], p.mode);
      if (!res.ok) return m.reply(`❌ Gagal: ${res.error}`), true;
      await m.reply(`✅ *OTP selesai* — ${p.mode}\n• Terkirim: ${res.sentCount}\n• Gagal: ${res.failCount}`);
      return true;
    }
    if (p.action === "ngl") {
      const [username, ...rest] = args;
      const amountRaw = rest.length > 1 ? rest[rest.length - 1] : "1";
      const question = rest.length > 1 ? rest.slice(0, -1).join(" ") : rest.join(" ");
      const res = await engine.sp4mNgl(username, question, parseInt(amountRaw, 10) || 1);
      if (res.error) return m.reply(`❌ Gagal: ${res.error}`), true;
      await m.reply(`✅ *NGL selesai*\n• Terkirim: ${res.ok}/${res.total}`);
      return true;
    }
    if (p.action === "telegram") {
      const [token, chatId, ...rest] = args;
      const amountRaw = rest.length > 1 ? rest[rest.length - 1] : "1";
      const message = rest.length > 1 ? rest.slice(0, -1).join(" ") : rest.join(" ");
      const res = await engine.sp4mTelegram(token, chatId, message, parseInt(amountRaw, 10) || 1);
      if (res.error) return m.reply(`❌ Gagal: ${res.error}`), true;
      await m.reply(`✅ *Telegram selesai*\n• Terkirim: ${res.ok}/${res.total}`);
      return true;
    }
    if (p.action === "gmail") {
      const [email, subject, ...rest] = args;
      const res = await engine.sp4mGmail(email, subject, rest.join(" "));
      if (res.error) return m.reply(`❌ Gagal: ${res.error}`), true;
      await m.reply(`✅ *Gmail selesai*\n• Terkirim: ${res.ok}/${res.total}`);
      return true;
    }
    if (p.action === "pair") {
      const [target, amountRaw] = args;
      const res = await engine.sendPair(target, parseInt(amountRaw, 10) || 1);
      if (res.error) return m.reply(`❌ Gagal: ${res.error}`), true;
      await m.reply(`✅ *Pairing selesai*\n• Berhasil: ${res.ok}/${res.total}`);
      return true;
    }
    if (p.action === "unsend") {
      const a = args[0] || "";
      if (a.toLowerCase() === "list") {
        const items = engine.sentlog.list(m.chat, 20);
        if (!items.length) { await m.reply("📭 Belum ada pesan tercatat."); return true; }
        await m.reply("🗂️ *SENT LOG*\n\n" + items.map((e, i) => `${i + 1}. \`${e.id}\` — ${e.mode} · ${new Date(e.ts).toLocaleString()}`).join("\n"));
        return true;
      }
      if (a.toLowerCase() === "all") {
        const items = engine.sentlog.list(m.chat, 200);
        if (!items.length) { await m.reply("📭 Tidak ada pesan tercatat."); return true; }
        let ok = 0;
        for (const e of items) { const r = await engine.unsend(ctx.sock, e.id, m.chat); if (r.ok) ok++; await engine.sleep(400); }
        await m.reply(`✅ *Unsend all* — ${ok}/${items.length}`);
        return true;
      }
      let ok = 0;
      const errs = [];
      for (const id of args) {
        const r = await engine.unsend(ctx.sock, id, m.chat);
        if (r.ok) ok++; else errs.push(`${id}: ${r.error}`);
      }
      await m.reply(`🧹 *Unsend* — ${ok}/${args.length}` + (errs.length ? `\n${errs.slice(0, 3).join("\n")}` : ""));
      return true;
    }
    if (p.action === "cooler") {
      const t = args[0] && args[0] !== "-" ? (args[0].includes("@") ? args[0] : engine.jidFor(args[0])) : m.chat;
      const res = await engine.cooler(ctx.sock, t);
      if (res.error) return m.reply(`❌ Gagal: ${res.error}`), true;
      await m.reply(`🧊 *Cooler selesai* — ${res.ok}/${res.total}`);
      return true;
    }
  } catch (err) {
    await m.reply(`❌ Error: ${err.message}`);
    return true;
  }

  return false;
}

/* daftarkan consumer input untuk menu (dipanggil core messageHandler) */
registerPendingConsumer(consumePendingInput);

export { pluginConfig as config, handler };
