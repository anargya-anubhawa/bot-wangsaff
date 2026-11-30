/**
 * VEA — /antinsfw (admin target / owner / whitelist)
 *
 * Toggles NSFW media moderation (images + video + static/animated stickers).
 * The classifier is on-device by default (`nsfwjs` + TensorFlow.js, offline);
 * set `NSFW_API_URL` to use an external classifier instead. When NO backend is
 * available the command still records the preference but moderation stays a
 * no-op — it never pretends to classify.
 *
 * Action policy: flagged media is DELETED when the bot is a group admin. When
 * the bot is not an admin it cannot delete, so it posts a WARNING instead —
 * the group is still told, nothing is silently ignored.
 *
 * Scan scope (`.antinsfw scope <registered|public>`) decides WHICH groups are
 * checked at all:
 *   registered (default) — only groups registered with `daftar`
 *   public               — every group the bot is in
 *
 * Remote control: `.antinsfw kelas-a on` (permission checked against the target).
 */
import { isNsfwDetectorConfigured } from "../../lib/nsfw.js";
import { resolveManagedTarget } from "../../lib/group-registry.js";
import { parseToggle, toggleLabel } from "../../lib/plugin-utils.js";
import { getModerationScope, setModerationScope } from "../../lib/settings.js";

const pluginConfig = {
  name: "antinsfw",
  alias: ["nonsfw", "larangnsfw"],
  category: "security",
  description: "Hapus/peringatkan media tidak pantas (gambar/video/stiker)",
  usage: ".antinsfw [grup] <on|off>",
  examples: [".antinsfw on", ".antinsfw scope public", ".antinsfw kelas-a on"],
  parameters: [
    { name: "on|off", description: "Aktifkan/nonaktifkan pemeriksaan media di grup ini" },
    { name: "scope <registered|public>", description: "Cakupan scan (GLOBAL): hanya grup terdaftar (default) atau semua grup" },
    { name: "grup", description: "Alias/nomor grup lain untuk diatur dari jauh (opsional, default grup ini)" },
  ],
  notes:
    "Cakupan: foto, video, dan stiker (statis maupun animasi). Aksi: hapus pesan bila bot admin, atau peringatan bila bot bukan admin. Detektor on-device (nsfwjs, offline); set NSFW_API_URL untuk backend eksternal.",
  permission: "all",
  cooldown: 5,
  isEnabled: true,
};

const SCOPE_LABELS = {
  registered: "hanya grup terdaftar",
  public: "semua grup (global)",
};

/** `.antinsfw scope [registered|public]` — a GLOBAL setting, not per group. */
async function handleScope(m, value, prefix) {
  const arg = String(value || "").toLowerCase();

  if (arg === "registered" || arg === "public") {
    setModerationScope(arg);
    return m.reply(
      `✅ *Scan scope antinsfw* diset ke *${SCOPE_LABELS[arg]}*.\n\n` +
        (arg === "public"
          ? `> Media di *semua* grup tempat bot berada akan diperiksa (antinsfw/antiaudio tetap harus \`on\` per grup).`
          : `> Hanya grup yang sudah \`${prefix}daftar\` yang diperiksa.`),
    );
  }

  if (arg) return m.reply(`❌ Nilai tidak valid. Gunakan \`registered\` atau \`public\`.`);

  return m.reply(
    `🔍 *Scan Scope Antinsfw*\n\n` +
      `> Mode saat ini: *${SCOPE_LABELS[getModerationScope()]}*\n\n` +
      `> \`${prefix}antinsfw scope registered\` — hanya grup terdaftar (default)\n` +
      `> \`${prefix}antinsfw scope public\` — semua grup tempat bot berada\n\n` +
      `> Berlaku untuk antinsfw & antiaudio. Toggle per grup tetap wajib aktif.`,
  );
}

async function handler(m, ctx) {
  const prefix = m.prefix || ctx.config?.command?.prefix || ".";
  const args = m.args || [];

  /* `.antinsfw scope …` is global and does not take a group target. */
  if (String(args[0] || "").toLowerCase() === "scope") {
    return handleScope(m, args[1], prefix);
  }

  let state = null;
  let targetArg = null;
  for (let i = args.length - 1; i >= 0; i--) {
    const parsed = parseToggle(args[i]);
    if (parsed !== null) {
      state = parsed;
      targetArg = args[i - 1] || null;
      break;
    }
  }
  if (state === null && args.length) targetArg = args[args.length - 1];

  const target = await resolveManagedTarget(m, ctx, { args: targetArg ? [targetArg] : [] });
  if (target.error) return m.reply(target.error);

  const label = target.alias || target.jid.split("@")[0];

  if (state === null) {
    const current = !!(ctx.db.getGroup(target.jid) || {}).antinsfw;
    return m.reply(
      `🔞 *Antinsfw* (${label}): ${toggleLabel(current)}\n\n` +
        `> Scan scope: *${SCOPE_LABELS[getModerationScope()]}*\n` +
        `> Aksi: *hapus* jika bot admin, *peringatan* jika bukan admin.\n\n` +
        `> Usage: \`${prefix}antinsfw [grup] <on|off>\`\n` +
        `> Scope: \`${prefix}antinsfw scope <registered|public>\``,
    );
  }

  ctx.db.setGroup(target.jid, { antinsfw: state });

  let text = `✅ Antinsfw ${state ? "diaktifkan" : "dinonaktifkan"} untuk *${label}*.`;
  if (state && !isNsfwDetectorConfigured()) {
    text +=
      `\n\n⚠️ *Detektor NSFW tidak aktif.*\n` +
      `> Aktifkan model lokal (default) atau set \`NSFW_API_URL\`. ` +
      `Selama tidak ada backend, antinsfw tidak akan menghapus apa pun.`;
  } else if (state) {
    const backend = process.env.NSFW_API_URL ? "API eksternal" : "model lokal (on-device)";
    text += `\n\n> Detektor: *${backend}*.`;
    const scope = getModerationScope();
    text += `\n> Scan: *${SCOPE_LABELS[scope]}*.`;
    if (scope === "registered" && !(ctx.db.getRegistration(target.jid)?.status === "active")) {
      text +=
        `\n\n⚠️ Grup ini belum terdaftar, jadi tidak akan diperiksa ` +
        `selama scope \`registered\`. Daftarkan grup atau ubah scope ke \`public\`.`;
    }
  }
  await m.reply(text);
}

export { pluginConfig as config, handler };
