/**
 * VEA — /sendpair  (alias: /paircode)
 *
 * Minta pairing code WhatsApp ke nomor target (spam pairing).
 *   .sendpair <nomor> [jumlah]
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "sendpair",
  alias: ["paircode"],
  category: "umbrella",
  description: "Spam request pairing code WhatsApp",
  usage: ".sendpair <nomor> [jumlah]",
  examples: [".sendpair 628123456789 3"],
  permission: "owner",
  cooldown: 30,
  isEnabled: true,
};

async function handler(m, ctx) {
  const [target, amountRaw] = m.args || [];

  if (!target) {
    return m.reply(
      `🔑 *SEND PAIRING*\n\n` +
        `> Format: \`${m.prefix}${m.command} <nomor> [jumlah]\`\n\n` +
        `> Contoh: \`${m.prefix}${m.command} 628123456789 3\``,
    );
  }

  const amount = Math.min(Math.max(parseInt(amountRaw, 10) || 1, 1), 5);

  await m.reply(`⏳ *Meminta ${amount}x pairing code* untuk ${target}...\n\n> Proses ini lambat (beberapa menit).`);

  const res = await engine.sendPair(target, amount);

  if (res.error) return m.reply(`❌ Gagal: ${res.error}`);

  const codes = (res.codes || []).map((c, i) => `${i + 1}. \`${c}\``).join("\n");

  return m.reply(
    `✅ *Pairing selesai*\n\n` +
      `• Target: ${target}\n` +
      `• Berhasil: ${res.ok}/${res.total}\n` +
      `• Gagal: ${res.fail}\n` +
      (codes ? `\n*Code:*\n${codes}` : ""),
  );
}

export { pluginConfig as config, handler };
