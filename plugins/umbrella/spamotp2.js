/**
 * VEA — /spamotp2  (alias: /otp)
 *
 * Spam OTP ke nomor target memakai daftar endpoint dari repo rat? (190 endpoint
 * mode otp, 12 sms, 18 call).
 *
 *   .spamotp2 <nomor> [mode]
 *   .spamotp2 628123456789 otp
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "spamotp2",
  alias: ["otp"],
  category: "umbrella",
  description: "Spam OTP ke nomor target (otp/sms/call)",
  usage: ".spamotp2 <nomor> [mode]",
  examples: [".spamotp2 628123456789 otp"],
  permission: "owner",
  cooldown: 30,
  isEnabled: true,
};

const MODE_LIST = Object.keys(engine.OTP_MODES)
  .map((k) => `${k}: ${engine.OTP_MODES[k]}`)
  .join("\n");

async function handler(m, ctx) {
  const [target, modeRaw] = m.args || [];

  if (!target) {
    return m.reply(
      `📱 *SPAM OTP*\n\n` +
        `> Format: \`${m.prefix}${m.command} <nomor> [mode]\`\n\n` +
        `*Mode:*\n${MODE_LIST}\n\n` +
        `> Contoh: \`${m.prefix}${m.command} 628123456789 otp\``,
    );
  }

  const mode = String(modeRaw || "otp").toLowerCase();
  const modeKey = engine.OTP_MODES[mode] ? mode : "otp";

  await m.reply(`⏳ *Mengirim OTP (${modeKey})* ke ${target}...\n\n> Mohon tunggu, bisa 1-3 menit.`);

  const res = await engine.sendOtp(m.pushName || m.sender || "user", target, modeKey);

  if (!res.ok) return m.reply(`❌ Gagal: ${res.error}`);

  return m.reply(
    `✅ *OTP selesai*\n\n` +
      `• Target: ${target}\n` +
      `• Mode: ${modeKey}\n` +
      `• Terkirim: ${res.sentCount}\n` +
      `• Gagal: ${res.failCount}`,
  );
}

export { pluginConfig as config, handler };
