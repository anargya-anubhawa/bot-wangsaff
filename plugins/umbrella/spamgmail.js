/**
 * VEA — /spamgmail  (alias: /mailspam)
 *
 * Spam email ke alamat target memakai daftar akun dari gmail.json (47 akun).
 *   .spamgmail <email> <subject> <message>
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "spamgmail",
  alias: ["mailspam"],
  category: "umbrella",
  description: "Spam email via daftar akun gmail.json",
  usage: ".spamgmail <email> <subject> <message>",
  examples: [".spamgmail target@mail.com Halo Pesan tes"],
  permission: "owner",
  cooldown: 60,
  isEnabled: true,
};

async function handler(m, ctx) {
  const args = m.args || [];
  const [email] = args;

  if (!email || args.length < 3) {
    return m.reply(
      `📧 *SPAM GMAIL*\n\n` +
        `> Format: \`${m.prefix}${m.command} <email> <subject> <message>\`\n\n` +
        `> Contoh: \`${m.prefix}${m.command} target@mail.com Halo Pesan tes\``,
    );
  }

  const subject = args[1];
  const message = args.slice(2).join(" ");

  await m.reply(`⏳ *Mengirim email* ke ${email}...\n\n> Bisa memakan waktu beberapa menit.`);

  const res = await engine.sp4mGmail(email, subject, message);

  if (res.error) return m.reply(`❌ Gagal: ${res.error}`);

  return m.reply(
    `✅ *Gmail selesai*\n\n` +
      `• Target: ${email}\n` +
      `• Terkirim: ${res.ok}/${res.total}\n` +
      `• Gagal: ${res.fail}`,
  );
}

export { pluginConfig as config, handler };
