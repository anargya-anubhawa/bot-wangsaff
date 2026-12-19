/**
 * VEA — /groupact  (alias: /grupact, /groupmode)
 *
 * Aksi grup memakai bot sebagai sender:
 *
 *   banned   → tambah nomor WA official (Meta) ke grup
 *   kudeta1  → kick semua member
 *   kudeta2  → kick semua admin
 *   kudeta3  → kick semua non-admin
 *
 *   .groupact <target> <mode>
 *   .groupact https://chat.whatsapp.com/XXXX kudeta1
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const engine = require("../../lib/umbrella/engine.cjs");

const pluginConfig = {
  name: "groupact",
  alias: ["grupact", "groupmode", "grup"],
  category: "umbrella",
  description: "Aksi grup: banned / kudeta1-3",
  usage: ".groupact <target> <mode>",
  examples: [".groupact https://chat.whatsapp.com/XXXX kudeta1"],
  permission: "owner",
  cooldown: 15,
  isEnabled: true,
};

const MODE_LIST = Object.keys(engine.GROUP_MODES)
  .map((k) => `${k}: ${engine.GROUP_MODES[k]}`)
  .join("\n");

async function handler(m, ctx) {
  const [target, mode] = m.args || [];

  if (!target || !mode) {
    return m.reply(
      `👥 *GROUP ACTION*\n\n` +
        `> Format: \`${m.prefix}${m.command} <target> <mode>\`\n\n` +
        `*Mode:*\n${MODE_LIST}\n\n` +
        `> Contoh: \`${m.prefix}${m.command} https://chat.whatsapp.com/XXXX kudeta1\``,
    );
  }

  const modeKey = String(mode).toLowerCase();
  if (!engine.GROUP_MODES[modeKey]) {
    return m.reply(`❌ Mode tidak dikenal: \`${mode}\`\n\nGunakan: ${Object.keys(engine.GROUP_MODES).join(", ")}`);
  }

  await m.reply(`⏳ *Menjalankan ${modeKey}*\n> Target: ${target}`);

  const res = await engine.groupMode(ctx.sock, target, modeKey);

  if (res.error) return m.reply(`❌ Gagal: ${res.error}`);

  return m.reply(
    `✅ *Selesai*\n\n` +
      `• Mode: ${modeKey}\n` +
      `• Berhasil: ${res.ok}/${res.total}\n` +
      `• Gagal: ${res.fail}`,
  );
}

export { pluginConfig as config, handler };
