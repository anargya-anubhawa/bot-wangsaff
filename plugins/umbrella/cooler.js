/**
 * VEA — /cooler
 *
 * Kirim 5 pesan panjang ke chat supaya virtex yang terkirim sebelumnya
 * "terdesak" ke atas layar — chat bisa dibuka tanpa langsung crash.
 *
 *   .cooler          → kirim 5 pesan panjang ke chat ini
 *   .cooler <jid>    → kirim ke target lain
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "cooler",
  alias: ["coolerchat", "dingin"],
  category: "umbrella",
  description: "Kirim 5 pesan panjang untuk menutupi virtex",
  usage: ".cooler [target]",
  examples: [".cooler", ".cooler 628123456789"],
  permission: "owner",
  cooldown: 10,
  isEnabled: true,
};

async function handler(m, ctx) {
  const target = m.args?.[0] || m.chat;
  const jid = target.includes("@") ? target : engine.jidFor(target) || m.chat;

  await m.reply(`🧊 Mengirim 5 pesan panjang ke ${jid.includes("@g.us") ? "grup" : "chat"}...`);

  const res = await engine.cooler(ctx.sock, jid);

  if (res.error) return m.reply(`❌ Gagal: ${res.error}`);

  return m.reply(`✅ *Cooler selesai* — ${res.ok}/${res.total} pesan terkirim.`);
}

export { pluginConfig as config, handler };
