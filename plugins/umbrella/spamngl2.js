/**
 * VEA — /spamngl2  (alias: /ngl2)
 *
 * Spam pertanyaan ke akun NGL target.
 *
 *   .spamngl2 <username> <question> [jumlah]
 *   .spamngl2 target "halo" 10
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "spamngl2",
  alias: ["ngl2"],
  category: "umbrella",
  description: "Spam NGL ke username target",
  usage: ".spamngl2 <username> <question> [jumlah]",
  examples: ['.spamngl2 target "halo" 10'],
  permission: "owner",
  cooldown: 20,
  isEnabled: true,
};

async function handler(m, ctx) {
  const args = m.args || [];
  const username = args[0];

  if (!username) {
    return m.reply(
      `💬 *SPAM NGL*\n\n` +
        `> Format: \`${m.prefix}${m.command} <username> <question> [jumlah]\`\n\n` +
        `> Contoh: \`${m.prefix}${m.command} target halo 10\``,
    );
  }

  // Sisa argumen: jika 1 argumen → question tanpa jumlah; jika 2+ → question + jumlah
  let question;
  let amountRaw;
  if (args.length === 2) {
    question = args[1];
    amountRaw = 1;
  } else {
    question = args.slice(1, -1).join(" ");
    amountRaw = args[args.length - 1];
  }

  const amount = Math.min(Math.max(parseInt(amountRaw, 10) || 1, 1), 100);
  if (!question) return m.reply("❌ Question kosong.");

  await m.reply(`⏳ *Mengirim ${amount}x NGL* ke @${username}...`);

  const res = await engine.sp4mNgl(username, question, amount);

  if (res.error) return m.reply(`❌ Gagal: ${res.error}`);

  return m.reply(
    `✅ *NGL selesai*\n\n` +
      `• Username: @${username}\n` +
      `• Terkirim: ${res.ok}/${res.total}\n` +
      `• Gagal: ${res.fail}`,
  );
}

export { pluginConfig as config, handler };
