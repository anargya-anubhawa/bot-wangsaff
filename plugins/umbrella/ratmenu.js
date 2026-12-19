/**
 * VEA — /ratmenu  (alias: /rat, /umbrella-rat)
 *
 * Kontrol modul RAT (halaman phishing + capture):
 *   .ratmenu status   → status RAT (session, URL tunnel, capture count)
 *   .ratmenu start    → nyalakan RAT server (dipanggil manual)
 *   .ratmenu clear <captureId> → hapus capture
 *
 * Mode tunnel dibaca dari storage/umbrella/.tunnel.json (mode: local/quick/named).
 */
import { registerFlowRoute } from "../../lib/flow-router.js";
import { sendNativeFlow, createSingleSelect } from "../../lib/flow.js";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const rat = require("../../lib/umbrella/rat/rat.cjs");

const pluginConfig = {
  name: "ratmenu",
  alias: ["rat"],
  category: "umbrella",
  description: "Kontrol modul RAT (status / start / clear capture)",
  usage: ".ratmenu [status|start|clear <id>]",
  examples: [".ratmenu status"],
  permission: "owner",
  cooldown: 5,
  isEnabled: true,
};

/** Bentuk ringkas status RAT untuk ditampilkan. */
function fmtStatus(username) {
  try {
    const s = rat.status(username);
    if (!s || s.error) return { ok: false, text: s?.error || "Gagal mengambil status" };
    const lines = [];
    lines.push(`👤 User: ${username}`);
    lines.push(`🔑 Session: ${s.sessionId || "-"}`);
    lines.push(`🌐 URL: ${s.url || s.tunnel?.url || "-"}`);
    if (s.tunnel?.updatedAt) lines.push(`🕒 Tunnel update: ${new Date(s.tunnel.updatedAt).toLocaleString()}`);
    if (s.captures) lines.push(`📦 Capture: ${Array.isArray(s.captures) ? s.captures.length : s.captures}`);
    return { ok: true, text: lines.join("\n"), raw: s };
  } catch (err) {
    return { ok: false, text: err.message || String(err) };
  }
}

async function sendRatMenu(m, ctx) {
  const buttons = [
    createSingleSelect({
      title: "Aksi RAT",
      sectionTitle: "RAT",
      rows: [
        { id: "rat:status", title: "📊 Status", description: "Lihat session & URL" },
        { id: "rat:start", title: "🚀 Start", description: "Nyalakan RAT server" },
        { id: "rat:clear", title: "🧹 Clear", description: "Hapus capture (butuh id)" },
      ],
    }),
  ];

  const ok = await sendNativeFlow(ctx.sock, m.chat, {
    body: `🛰️ *RAT MENU*\n\nPilih aksi di bawah.`,
    footer: "RAT — fitur bot",
    buttons,
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "ratmenu",
  });

  if (!ok) {
    return m.reply(
      `🛰️ *RAT MENU*\n\n` +
        `• \`${m.prefix}ratmenu status\`\n` +
        `• \`${m.prefix}ratmenu start\`\n` +
        `• \`${m.prefix}ratmenu clear <id>\``,
    );
  }
  return true;
}

async function runAction(m, ctx, action, arg) {
  const username = m.pushName || "bot";
  if (action === "status") {
    const st = fmtStatus(username);
    return m.reply(st.ok ? `🛰️ *RAT STATUS*\n\n${st.text}` : `❌ ${st.text}`);
  }
  if (action === "start") {
    await m.reply("⏳ Menyalakan RAT server...");
    try {
      await rat.init("v1");
      return m.reply("✅ RAT server dijalankan (lihat log bot untuk URL tunnel).");
    } catch (e) {
      return m.reply(`❌ Gagal start RAT: ${e.message}`);
    }
  }
  if (action === "clear") {
    if (!arg) return m.reply("❌ Butuh id capture: `.ratmenu clear <id>`");
    try {
      const res = rat.clear(username, [arg]);
      return m.reply(`✅ Clear: ${JSON.stringify(res).slice(0, 200)}`);
    } catch (e) {
      return m.reply(`❌ Gagal clear: ${e.message}`);
    }
  }
  return m.reply("❌ Aksi tidak dikenal.");
}

registerFlowRoute("rat", async (m, ctx, { action, args }) => {
  if (action === "status") return runAction(m, ctx, "status");
  if (action === "start") return runAction(m, ctx, "start");
  if (action === "clear") return runAction(m, ctx, "clear", args[0]);
  return false;
});

async function handler(m, ctx) {
  const [act, arg] = m.args || [];
  if (!act) return sendRatMenu(m, ctx);
  return runAction(m, ctx, String(act).toLowerCase(), arg);
}

export { pluginConfig as config, handler };
