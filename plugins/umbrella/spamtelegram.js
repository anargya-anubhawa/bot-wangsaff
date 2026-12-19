/**
 * VEA — /spamtelegram  (alias: /tgspam)
 *
 * Spam pesan ke chat Telegram lewat Bot API.
 *   .spamtelegram <bot_token> <chat_id> <message> [jumlah]
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "spamtelegram",
  alias: ["tgspam", "spamtg"],
  category: "umbrella",
  description: "Spam pesan ke chat Telegram via Bot API",
  usage: ".spamtelegram <bot_token> <chat_id> <message> [jumlah]",
  examples: [".spamtelegram 123:ABC -1001234 halo 5"],
  permission: "owner",
  cooldown: 20,
  isEnabled: true,
};

async function handler(m, ctx) {
  const args = m.args || [];
  const [token, chatId] = args;

  if (!token || !chatId || args.length < 4) {
    return m.reply(
      `📡 *SPAM TELEGRAM*\n\n` +
        `> Format: \`${m.prefix}${m.command} <bot_token> <chat_id> <message> [jumlah]\`\n\n` +
        `> Contoh: \`${m.prefix}${m.command} 123:ABC -1001234 halo 5\``,
    );
  }

  const message = args.slice(2, -1).join(" ") || args[2];
  const amountRaw = args.length >= 4 ? args[args.length - 1] : 1;
  const amount = Math.min(Math.max(parseInt(amountRaw, 10) || 1, 1), 100);

  await m.reply(`⏳ *Mengirim ${amount}x Telegram* ke ${chatId}...`);

  const res = await engine.sp4mTelegram(token, chatId, message, amount);

  if (res.error) return m.reply(`❌ Gagal: ${res.error}`);

  return m.reply(
    `✅ *Telegram selesai*\n\n` +
      `• Chat: ${chatId}\n` +
      `• Terkirim: ${res.ok}/${res.total}\n` +
      `• Gagal: ${res.fail}`,
  );
}

export { pluginConfig as config, handler };
