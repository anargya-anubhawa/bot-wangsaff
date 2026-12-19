/**
 * VEA — /unsend  (alias: /hapusbug, /unsent)
 *
 * Hapus (revoke untuk semua) pesan bug/virtex yang dikirim lewat `.sendbug`,
 * berdasarkan ID yang dicatat di sentlog.
 *
 *   .unsend <id>          → hapus 1 pesan
 *   .unsend <id> <id> ... → hapus beberapa
 *   .unsend list          → lihat 20 ID terakhir
 *   .unsend all           → hapus semua pesan tercatat di chat ini
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "unsend",
  alias: ["hapusbug", "unsent"],
  category: "umbrella",
  description: "Hapus pesan bug/virtex berdasarkan ID",
  usage: ".unsend <id|list|all>",
  examples: [".unsend 3EB0ABC", ".unsend list", ".unsend all"],
  permission: "owner",
  cooldown: 5,
  isEnabled: true,
};

function fmtTime(ts) {
  try { return new Date(ts).toLocaleString(); } catch { return "-"; }
}

async function handler(m, ctx) {
  const args = m.args || [];
  const first = String(args[0] || "").toLowerCase();

  if (!args.length) {
    return m.reply(
      `🧹 *UNSEND*\n\n` +
        `> Format: \`${m.prefix}${m.command} <id>\`\n` +
        `> \`${m.prefix}${m.command} list\` — 20 ID terakhir\n` +
        `> \`${m.prefix}${m.command} all\` — hapus semua di chat ini\n\n` +
        `> ID muncul di balasan \`.sendbug\` / \`.bugmenu\`.`,
    );
  }

  /* ── list ── */
  if (first === "list") {
    const items = engine.sentlog.list(m.chat, 20);
    if (!items.length) return m.reply("📭 Belum ada pesan tercatat di chat ini.");
    const lines = items
      .map((e, i) => `${i + 1}. \`${e.id}\` — ${e.mode || "?"} (${e.label || "-"}) · ${fmtTime(e.ts)}`)
      .join("\n");
    return m.reply(`🗂️ *SENT LOG* (20 terakhir)\n\n${lines}\n\n> Hapus: \`${m.prefix}${m.command} <id>\``);
  }

  /* ── all ── */
  if (first === "all") {
    const items = engine.sentlog.list(m.chat, 200);
    if (!items.length) return m.reply("📭 Tidak ada pesan tercatat di chat ini.");
    await m.reply(`⏳ Menghapus ${items.length} pesan...`);
    let ok = 0;
    let fail = 0;
    for (const e of items) {
      const res = await engine.unsend(ctx.sock, e.id, m.chat);
      if (res.ok) ok++;
      else fail++;
      await engine.sleep(500);
    }
    return m.reply(`✅ *Unsend all*\n\n• Berhasil: ${ok}/${items.length}\n• Gagal: ${fail}`);
  }

  /* ── unsend by id(s) ── */
  let ok = 0;
  let fail = 0;
  const errors = [];
  for (const id of args) {
    const res = await engine.unsend(ctx.sock, id, m.chat);
    if (res.ok) ok++;
    else {
      fail++;
      errors.push(`${id}: ${res.error}`);
    }
  }

  return m.reply(
    `🧹 *UNSEND*\n\n` +
      `• Berhasil: ${ok}/${args.length}\n` +
      `• Gagal: ${fail}` +
      (errors.length ? `\n\n${errors.slice(0, 5).join("\n")}` : ""),
  );
}

export { pluginConfig as config, handler };
