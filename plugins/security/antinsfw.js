/**
 * VEA — /antinsfw (admin target / owner / whitelist)
 *
 * Toggles NSFW media moderation (images + video + static/animated stickers).
 *
 * Classifier backends (chosen at runtime, in priority order):
 *   1. Google Cloud Vision Safe Search — set `GOOGLE_VISION_API_KEY`
 *      (https://docs.cloud.google.com/vision/docs/detecting-safe-search)
 *   2. External API — set `NSFW_API_URL`
 *   3. On-device model (`nsfwjs` + TensorFlow.js, offline) — the default
 *
 * When NO backend is available the command still records the preference but
 * moderation stays a no-op — it never pretends to classify.
 *
 * Action policy: flagged media is DELETED when the bot is a group admin. When
 * the bot is not an admin it cannot delete, so it posts a WARNING instead —
 * the group is still told, nothing is silently ignored.
 *
 * ── Scope: registration vs public ──
 *
 *   `.antinsfw on`  enables it in THIS group, but it only RUNS when the group is
 *                   registered (`daftar`). In an unregistered group the command
 *                   tells the admin to register first (or go public).
 *   `.antinsfw public` enables it in THIS group AND makes it run even when the
 *                   group is NOT registered — a per-feature escape hatch.
 *   `.antinsfw scope registered|public` is the GLOBAL switch that applies to
 *                   every group at once (kept for compatibility).
 *
 * Remote control: `.antinsfw kelas-a on` (permission checked against the target).
 */
import { isNsfwDetectorConfigured, nsfwBackendLabel, describeNsfwConfig } from "../../lib/nsfw.js";
import { resolveManagedTarget, isGroupRegistered } from "../../lib/group-registry.js";
import { parseToggle, toggleLabel } from "../../lib/plugin-utils.js";
import { getModerationScope, setModerationScope } from "../../lib/settings.js";

const pluginConfig = {
  name: "antinsfw",
  alias: ["nonsfw", "larangnsfw"],
  category: "security",
  description: "Hapus/peringatkan media tidak pantas (gambar/video/stiker)",
  usage: ".antinsfw [grup] <on|off|public|debug>",
  examples: [
    ".antinsfw on",
    ".antinsfw public",
    ".antinsfw off",
    ".antinsfw debug",
    ".antinsfw scope public",
    ".antinsfw kelas-a on",
  ],
  parameters: [
    { name: "on|off", description: "Aktifkan/nonaktifkan pemeriksaan media di grup ini (grup harus terdaftar)" },
    { name: "public", description: "Aktifkan di grup ini TANPA perlu daftar (per-feature public)" },
    { name: "debug", description: "Tampilkan status backend, threshold, dan apakah media akan diperiksa di grup ini" },
    { name: "scope <registered|public>", description: "Cakupan scan GLOBAL: hanya grup terdaftar (default) atau semua grup" },
    { name: "grup", description: "Alias/nomor grup lain untuk diatur dari jauh (opsional, default grup ini)" },
  ],
  notes:
    "Cakupan: foto, video, dan stiker (statis maupun animasi). Aksi: hapus pesan bila bot admin, atau peringatan bila bot bukan admin. Backend: Google Vision Safe Search (GOOGLE_VISION_API_KEY), API eksternal (NSFW_API_URL), atau model lokal offline (nsfwjs). `.antinsfw on` butuh grup terdaftar; gunakan `.antinsfw public` agar tetap jalan tanpa daftar.",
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
          : `> Hanya grup yang sudah \`${prefix}registergroup\` yang diperiksa.`),
    );
  }

  if (arg) return m.reply(`❌ Nilai tidak valid. Gunakan \`registered\` atau \`public\`.`);

  return m.reply(
    `🔍 *Scan Scope Antinsfw*\n\n` +
      `> Mode saat ini: *${SCOPE_LABELS[getModerationScope()]}*\n\n` +
      `> \`${prefix}antinsfw scope registered\` — hanya grup terdaftar (default)\n` +
      `> \`${prefix}antinsfw scope public\` — semua grup tempat bot berada\n\n` +
      `> Berlaku untuk antinsfw & antiaudio. Toggle per grup tetap wajib aktif.\n` +
      `> Ingin public hanya untuk satu fitur di grup ini? Pakai \`${prefix}antinsfw public\`.`,
  );
}

/** Show the full media-moderation state: backend, thresholds, group gate. */
async function handleDebug(m, ctx) {
  const cfg = describeNsfwConfig();
  const registered = isGroupRegistered(m.chat);
  const group = ctx.db.getGroup(m.chat) || {};
  const isPublic = !!group[`antinsfwPublic`] || !!group[`antiaudioPublic`];
  const scope = getModerationScope();

  const willRun =
    (group.antinsfw || (group.antiaudio && group.antiaudio !== "off")) &&
    (scope === "public" || isPublic || registered) &&
    cfg.configured;

  const gv = cfg.googleVision;
  const local = cfg.local;
  const lines = [
    "🩺 *Antinsfw Debug*",
    "",
    `> Backend aktif: *${cfg.backend}*`,
    `> Detektor terkonfigurasi: *${cfg.configured ? "ya" : "TIDAK"}*`,
    `> Fallback ke model lokal: *${cfg.fallbackToLocal ? "ya (anti-gagal)" : "tidak"}*`,
    "",
    "*Google Vision*",
    `> API key: *${gv.keySet ? `diisi (${gv.keyHint})` : "KOSONG"}*`,
    `> Min likelihood: *${gv.minLikelihood}*`,
    `> Flag categories: *${gv.flagCategories}*`,
    "",
    "*Model lokal*",
    `> Aktif: *${local.enabled ? "ya" : "tidak"}* (${local.model})`,
    `> NSFW_THRESHOLD: *${local.threshold}*`,
    `> NSFW_CLASS_THRESHOLD: *${local.classThreshold}*`,
    `> Frame samples: *${local.videoFrameSamples}*`,
    "",
    "*Grup ini*",
    `> Terdaftar: *${registered ? "ya" : "belum"}*`,
    `> Scope: *${scope}*`,
    `> antinsfw: *${toggleLabel(!!group.antinsfw)}*  ·  public: *${isPublic ? "ya" : "tidak"}*`,
    `> antiaudio: *${group.antiaudio || "off"}*`,
    "",
    `*Hasil:* media ${willRun ? "AKAN diperiksa di grup ini" : "TIDAK akan diperiksa di grup ini"}.`,
  ];

  if (!cfg.configured) {
    lines.push("", "⚠️ Tidak ada backend aktif. Isi `GOOGLE_VISION_API_KEY` atau aktifkan model lokal.");
  } else if (!willRun) {
    if (!group.antinsfw && (!group.antiaudio || group.antiaudio === "off")) {
      lines.push("", `➡️ Aktifkan dulu: \`${m.prefix || "."}antinsfw on\` (atau \`public\`).`);
    } else if (scope !== "public" && !isPublic && !registered) {
      lines.push("", `➡️ Grup belum terdaftar. Jalankan \`${m.prefix || "."}antinsfw public\` atau \`registergroup\`.`);
    }
  }
  if (gv.keySet && cfg.backend === "Google Vision Safe Search") {
    lines.push("", "ℹ️ Backend Google Vision memakai likelihood, BUKAN NSFW_THRESHOLD.");
  }

  return m.reply(lines.join("\n"));
}

async function handler(m, ctx) {
  const prefix = m.prefix || ctx.config?.command?.prefix || ".";
  const args = m.args || [];

  /* `.antinsfw debug` — show the whole media-moderation state, no command needed. */
  if (String(args[0] || "").toLowerCase() === "debug") {
    return handleDebug(m, ctx, prefix);
  }

  /* `.antinsfw scope …` is global and does not take a group target. */
  if (String(args[0] || "").toLowerCase() === "scope") {
    return handleScope(m, args[1], prefix);
  }

  /* A trailing `public` (optionally with a group target) sets per-feature public. */
  const wantsPublic = args.some((a) => String(a || "").toLowerCase() === "public");
  const publicArgIndex = args.findIndex((a) => String(a || "").toLowerCase() === "public");
  const targetForPublic =
    publicArgIndex > 0 ? args[publicArgIndex - 1] : args[publicArgIndex + 1] || null;

  if (wantsPublic) {
    const target = await resolveManagedTarget(m, ctx, {
      args: targetForPublic ? [targetForPublic] : [],
    });
    if (target.error) return m.reply(target.error);
    const label = target.alias || target.jid.split("@")[0];

    ctx.db.setGroup(target.jid, { antinsfw: true, antinsfwPublic: true });
    let text =
      `✅ Antinsfw *public* diaktifkan untuk *${label}*.\n\n` +
      `> Pemeriksaan media berjalan di grup ini *tanpa perlu daftar*.\n` +
      `> Aksi: *hapus* jika bot admin, *peringatan* jika bukan admin.`;
    if (!isNsfwDetectorConfigured()) {
      text += `\n\n⚠️ *Detektor NSFW tidak aktif.* Set \`GOOGLE_VISION_API_KEY\`, \`NSFW_API_URL\`, atau aktifkan model lokal.`;
    } else {
      text += `\n> Detektor: *${nsfwBackendLabel()}*.`;
    }
    return m.reply(text);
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
  const group = ctx.db.getGroup(target.jid) || {};

  if (state === null) {
    const current = !!group.antinsfw;
    const isPublic = !!group[`antinsfwPublic`];
    return m.reply(
      `🔞 *Antinsfw* (${label}): ${toggleLabel(current)}${isPublic ? " · 🌐 *public*" : ""}\n\n` +
        `> Terdaftar: *${isGroupRegistered(target.jid) ? "ya" : "belum"}*\n` +
        `> Scan scope: *${SCOPE_LABELS[getModerationScope()]}*\n` +
        `> Aksi: *hapus* jika bot admin, *peringatan* jika bukan admin.\n\n` +
        `> Usage: \`${prefix}antinsfw [grup] <on|off|public>\`\n` +
        `> Scope: \`${prefix}antinsfw scope <registered|public>\``,
    );
  }

  /*
   * Turning it ON in an unregistered group is only allowed when the feature is
   * already public. Otherwise the admin is told to register first — that is the
   * whole point of the registration requirement.
   */
  if (state && !isGroupRegistered(target.jid) && !group[`antinsfwPublic`]) {
    return m.reply(
      `📝 *Grup belum terdaftar.*\n\n` +
        `> Antinsfw \`on\` hanya berjalan di grup terdaftar.\n` +
        `> Daftarkan grup dengan \`${prefix}registergroup\`, atau jalankan ` +
        `\`${prefix}antinsfw public\` untuk mengaktifkannya tanpa daftar.`,
    );
  }

  ctx.db.setGroup(target.jid, { antinsfw: state });

  let text = `✅ Antinsfw ${state ? "diaktifkan" : "dinonaktifkan"} untuk *${label}*.`;
  if (state && !isNsfwDetectorConfigured()) {
    text +=
      `\n\n⚠️ *Detektor NSFW tidak aktif.*\n` +
      `> Set \`GOOGLE_VISION_API_KEY\` (Google Vision Safe Search), \`NSFW_API_URL\`, ` +
      `atau aktifkan model lokal. Selama tidak ada backend, antinsfw tidak akan menghapus apa pun.`;
  } else if (state) {
    text += `\n\n> Detektor: *${nsfwBackendLabel()}*.`;
    const scope = getModerationScope();
    text += `\n> Scan: *${SCOPE_LABELS[scope]}*.`;
    if (scope === "registered" && !isGroupRegistered(target.jid) && !group[`antinsfwPublic`]) {
      text +=
        `\n\n⚠️ Grup ini belum terdaftar, jadi tidak akan diperiksa ` +
        `selama scope \`registered\`. Daftarkan grup atau jalankan \`${prefix}antinsfw public\`.`;
    }
  }
  await m.reply(text);
}

export { pluginConfig as config, handler };
