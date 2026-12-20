import { professorStatus } from "../../lib/professor.js";
const pluginConfig = { name: "professor", alias: ["auditmode", "debugmode"], category: "owner", description: "Mode audit diagnostik detail bot", usage: ".professor <on|off|status>", isOwner: true, cooldown: 3, isEnabled: true };
async function handler(m, { db }) {
  const arg = String(m.args?.[0] || "status").toLowerCase();
  if (!["on", "off", "status"].includes(arg)) return m.reply("Usage: `.professor <on|off|status>`");
  if (arg === "status") { const s = professorStatus(); return m.reply(`Professor: *${s.enabled ? "ON" : "OFF"}*\nLog: \`${s.file}\`\nSize: ${s.bytes}/${s.maxBytes} bytes`); }
  db.setting("professorMode", arg === "on");
  return m.reply(`✅ Professor mode *${arg.toUpperCase()}*. Secret, key, token, dan binary otomatis disensor.`);
}
export { pluginConfig as config, handler };
