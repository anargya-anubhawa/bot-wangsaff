/**
 * VEA — /antiaudio (admin target / owner / whitelist)
 *
 * Moderasi audio STIKER SUARA (sound sticker WhatsApp):
 *
 *   - EAR RAPE  : volume ekstrem (relatif ke suara bicara), level melewati batas,
 *                 clipping, ledakan suara mendadak, nada menusuk
 *   - NSFW      : suara desah / moaning (heuristik akustik + veto visual)
 *
 * The visual veto uses the same classifier backends as antinsfw:
 * Google Vision Safe Search (`GOOGLE_VISION_API_KEY`), an external API
 * (`NSFW_API_URL`), or the on-device `nsfwjs` model (default).
 *
 * Mode aksi bisa dipilih per grup:
 *
 *   .antiaudio on        → aktif dengan mode peringatan (default)
 *   .antiaudio warn      → beri peringatan, jangan hapus
 *   .antiaudio del       → hapus pesan stiker + beri tahu
 *   .antiaudio off       → matikan
 *   .antiaudio public    → aktif + jalan TANPA perlu daftar (per-feature public)
 *
 * Opsi lain:
 *   .antiaudio strict on|off   → izinkan vonis NSFW walau visual tampak aman
 *   .antiaudio target <all|earrape|nsfw>
 *
 * ── Scope: registration vs public ──
 * `.antiaudio on` hanya BERJALAN di grup terdaftar. `.antiaudio public`
 * mengaktifkan fitur ini di grup tersebut walau belum terdaftar.
 *
 * Remote control: `.antiaudio kelas-a del` (permission dicek terhadap target).
 */
import { resolveManagedTarget, isGroupRegistered } from "../../lib/group-registry.js";
import { parseToggle, toggleLabel } from "../../lib/plugin-utils.js";
import { getModerationScope } from "../../lib/settings.js";
import { nsfwBackendLabel, describeNsfwConfig } from "../../lib/nsfw.js";
import {
  readAudioSettings,
  AUDIO_MODES,
  AUDIO_TARGETS,
} from "../../lib/sticker-audio.js";

const pluginConfig = {
  name: "antiaudio",
  alias: ["antistikeraudio", "larangstikeraudio", "nonaudio"],
  category: "security",
  description: "Peringatkan/hapus stiker suara earrape atau berisi desah NSFW",
  usage: ".antiaudio [grup] <on|off|warn|del|public|debug>",
  examples: [
    ".antiaudio on",
    ".antiaudio public",
    ".antiaudio del",
    ".antiaudio off",
    ".antiaudio debug",
    ".antiaudio strict on",
    ".antiaudio target earrape",
    ".antiaudio kelas-a del",
  ],
  parameters: [
    { name: "on|off|warn|del", description: "Mode aksi: aktif+warn (on), matikan (off), hanya peringatan (warn), hapus + beri tahu (del). `on` butuh grup terdaftar" },
    { name: "public", description: "Aktifkan di grup ini TANPA perlu daftar (per-feature public)" },
    { name: "debug", description: "Tampilkan status mode, backend visual, threshold, dan apakah audio akan diperiksa di grup ini" },
    { name: "strict on|off", description: "Mode ketat: vonis NSFW tetap berlaku walau visual stiker tampak aman (risiko salah tuduh lebih tinggi)" },
    { name: "target <all|earrape|nsfw>", description: "Jenis yang ditindak: keduanya (all), hanya earrape, atau hanya desah NSFW" },
    { name: "grup", description: "Alias/nomor grup lain untuk diatur dari jauh (opsional, default grup ini)" },
  ],
  notes:
    "Memeriksa audio di dalam stiker suara saja. Ear rape dinilai dari audio dengan dua keluarga bukti: absolut (clipping, level melewati batas) dan relatif (volume jauh di atas suara bicara normal). NSFW memakai dua kunci: audio terdeteksi desah DAN visual NSFW; audio saja hanya ditindak bila `strict on`. Backend visual: Google Vision Safe Search (GOOGLE_VISION_API_KEY), API eksternal, atau model lokal offline. Bila bot bukan admin, pesan tidak dihapus — hanya peringatan. `.antiaudio on` butuh grup terdaftar; gunakan `.antiaudio public` agar tetap jalan tanpa daftar.",
  permission: "all",
  cooldown: 5,
  isEnabled: true,
};

const MODE_LABELS = {
  off: "nonaktif",
  warn: "peringatan (warn)",
  del: "hapus otomatis (del)",
};

const TARGET_LABELS = {
  all: "earrape + NSFW",
  earrape: "earrape saja",
  nsfw: "NSFW saja",
};

/** Ringkasan status untuk grup tertentu. */
function statusText(prefix, label, settings, registered, isPublic) {
  return (
    `🔊 *Antiaudio* (${label})${isPublic ? " · 🌐 *public*" : ""}\n\n` +
    `> Mode: *${MODE_LABELS[settings.mode]}*\n` +
    `> Target: *${TARGET_LABELS[settings.target]}*\n` +
    `> Mode ketat: *${toggleLabel(settings.strict)}*\n` +
    `> Terdaftar: *${registered ? "ya" : "belum"}*\n` +
    `> Scan scope: *${getModerationScope() === "public" ? "semua grup (global)" : "hanya grup terdaftar"}*\n` +
    `> Backend visual: *${nsfwBackendLabel()}*\n\n` +
    `*Pengaturan:*\n` +
    `• \`${prefix}antiaudio on|off|warn|del\`\n` +
    `• \`${prefix}antiaudio public\` (aktif tanpa daftar)\n` +
    `• \`${prefix}antiaudio strict on|off\`\n` +
    `• \`${prefix}antiaudio target <all|earrape|nsfw>\`\n` +
    `• \`${prefix}antiaudio [grup] <opsi>\` untuk grup lain`
  );
}

/** Show the full sticker-audio moderation state for this group. */
async function handleDebug(m, ctx) {
  const cfg = describeNsfwConfig();
  const registered = isGroupRegistered(m.chat);
  const group = ctx.db.getGroup(m.chat) || {};
  const settings = readAudioSettings(group);
  const isPublic = !!group[`antiaudioPublic`];
  const scope = getModerationScope();
  const enabled = settings.mode !== "off";
  const willRun = enabled && (scope === "public" || isPublic || registered);

  const gv = cfg.googleVision;
  const local = cfg.local;
  const lines = [
    "🩺 *Antiaudio Debug*",
    "",
    `> Mode: *${settings.mode}*  · Target: *${settings.target}*  · Strict: *${settings.strict ? "on" : "off"}*`,
    `> Backend visual: *${cfg.backend}*`,
    `> Fallback ke model lokal: *${cfg.fallbackToLocal ? "ya (anti-gagal)" : "tidak"}*`,
    "",
    "*Google Vision*",
    `> API key: *${gv.keySet ? `diisi (${gv.keyHint})` : "KOSONG"}*`,
    `> Min likelihood: *${gv.minLikelihood}*`,
    `> Flag categories: *${gv.flagCategories}*`,
    "",
    "*Model lokal (veto visual)*",
    `> Aktif: *${local.enabled ? "ya" : "tidak"}* (${local.model})`,
    `> NSFW_THRESHOLD: *${local.threshold}*`,
    `> NSFW_CLASS_THRESHOLD: *${local.classThreshold}*`,
    "",
    "*Grup ini*",
    `> Terdaftar: *${registered ? "ya" : "belum"}*`,
    `> Scope: *${scope}*`,
    `> antiaudio: *${settings.mode}*  ·  public: *${isPublic ? "ya" : "tidak"}*`,
    "",
    `*Hasil:* audio stiker ${willRun ? "AKAN diperiksa di grup ini" : "TIDAK akan diperiksa di grup ini"}.`,
  ];

  if (!enabled) {
    lines.push("", "➡️ Aktifkan dulu: `.antiaudio on` (atau `.antiaudio public`).");
  } else if (!willRun) {
    lines.push("", "➡️ Grup belum terdaftar. Jalankan `.antiaudio public` atau `.registergroup`.");
  }

  return m.reply(lines.join("\n"));
}

async function handler(m, ctx) {
  const prefix = m.prefix || ctx.config?.command?.prefix || ".";
  const args = m.args || [];

  /* `.antiaudio debug` — full state card. */
  if (String(args[0] || "").toLowerCase() === "debug") {
    return handleDebug(m, ctx);
  }

  /* ── subcommand khusus: strict / target ── */
  const sub = String(args[0] || "").toLowerCase();
  if (sub === "strict" || sub === "target") {
    // `.antiaudio <grup> strict on` — the group, when given, precedes the
    // subcommand; the value token is the last argument.
    const rest = args.slice(1);
    const explicitTarget = rest.length > 1 ? rest[0] : null;
    const target = await resolveManagedTarget(m, ctx, {
      args: explicitTarget ? [explicitTarget] : [],
    });
    if (target.error) return m.reply(target.error);
    const label = target.alias || target.jid.split("@")[0];

    if (sub === "strict") {
      const state = parseToggle(rest[0]);
      if (state === null) {
        const current = readAudioSettings(ctx.db.getGroup(target.jid) || {});
        return m.reply(
          `🔒 *Strict* (${label}): ${toggleLabel(current.strict)}\n\n` +
            `> Nilai \`on\` membuat vonis NSFW tetap berlaku walau visual stiker ` +
            `tampak aman. Default \`off\` (butuh bukti visual).`,
        );
      }
      ctx.db.setGroup(target.jid, { antiaudioStrict: state });
      return m.reply(
        `✅ Mode ketat antiaudio ${state ? "diaktifkan" : "dinonaktifkan"} untuk *${label}*.` +
          (state
            ? `\n\n> ⚠️ Pada mode ini, audio yang terdeteksi desah akan ditindak ` +
              `meski visual stiker tidak NSFW. Risiko salah tuduh lebih tinggi.`
            : ""),
      );
    }

    const value = String(rest[0] || "").toLowerCase();
    if (!AUDIO_TARGETS.includes(value)) {
      return m.reply(
        `Target antiaudio tidak dikenal: \`${value || "(kosong)"}\`\n\n` +
          `> Pilihan: ${AUDIO_TARGETS.map((t) => `\`${t}\``).join(", ")}`,
      );
    }
    ctx.db.setGroup(target.jid, { antiaudioTarget: value });
    return m.reply(`✅ Target antiaudio *${label}* diatur ke *${TARGET_LABELS[value]}*.`);
  }

  /* ── per-feature public: `.antiaudio [grup] public` ── */
  const publicArgIndex = args.findIndex((a) => String(a || "").toLowerCase() === "public");
  if (publicArgIndex !== -1) {
    const targetForPublic =
      publicArgIndex > 0 ? args[publicArgIndex - 1] : args[publicArgIndex + 1] || null;
    const target = await resolveManagedTarget(m, ctx, {
      args: targetForPublic ? [targetForPublic] : [],
    });
    if (target.error) return m.reply(target.error);
    const label = target.alias || target.jid.split("@")[0];

    const current = readAudioSettings(ctx.db.getGroup(target.jid) || {});
    // public implies enabling; keep an explicit mode, else default to warn.
    const mode = current.mode === "off" ? "warn" : current.mode;
    ctx.db.setGroup(target.jid, { antiaudio: mode, antiaudioPublic: true });

    return m.reply(
      `✅ Antiaudio *public* diaktifkan untuk *${label}*.\n\n` +
        `> Pemeriksaan stiker suara berjalan di grup ini *tanpa perlu daftar*.\n` +
        `> Mode: *${MODE_LABELS[mode]}*.\n` +
        `> Backend visual: *${nsfwBackendLabel()}*.`,
    );
  }

  /* ── mode utama: toggle / warn / del ── */
  let state = null;
  let targetArg = null;
  for (let i = args.length - 1; i >= 0; i--) {
    const raw = String(args[i] || "").toLowerCase();
    const parsed = parseToggle(args[i]);
    if (parsed !== null) {
      // `on` → warn (aman secara default), `off` → off.
      state = parsed ? "warn" : "off";
      targetArg = args[i - 1] || null;
      break;
    }
    if (raw === "warn" || raw === "del") {
      state = raw;
      targetArg = args[i - 1] || null;
      break;
    }
  }
  if (state === null && args.length) targetArg = args[args.length - 1];

  const target = await resolveManagedTarget(m, ctx, { args: targetArg ? [targetArg] : [] });
  if (target.error) return m.reply(target.error);

  const label = target.alias || target.jid.split("@")[0];
  const group = ctx.db.getGroup(target.jid) || {};
  const current = readAudioSettings(group);

  if (state === null) {
    return m.reply(statusText(prefix, label, current, isGroupRegistered(target.jid), !!group.antiaudioPublic));
  }

  if (!AUDIO_MODES.includes(state)) {
    return m.reply(`Mode tidak dikenal. Pilihan: \`on\`, \`off\`, \`warn\`, \`del\`, \`public\`.`);
  }

  /*
   * Turning it ON (warn/del) in an unregistered group is only allowed when the
   * feature is already public. Otherwise tell the admin to register first.
   */
  if (state !== "off" && !isGroupRegistered(target.jid) && !group.antiaudioPublic) {
    return m.reply(
      `📝 *Grup belum terdaftar.*\n\n` +
        `> Antiaudio \`on\`/\`del\` hanya berjalan di grup terdaftar.\n` +
        `> Daftarkan grup dengan \`${prefix}registergroup\`, atau jalankan ` +
        `\`${prefix}antiaudio public\` untuk mengaktifkannya tanpa daftar.`,
    );
  }

  ctx.db.setGroup(target.jid, { antiaudio: state });
  const settings = { ...current, mode: state };

  let text = `✅ Antiaudio *${label}*: *${MODE_LABELS[state]}*.`;
  if (state === "del") {
    text +=
      `\n\n> Pesan stiker suara yang terdeteksi akan *dihapus*. ` +
      `Bot harus admin grup agar bisa menghapus.`;
  } else if (state === "warn") {
    text += `\n\n> Bot hanya akan memberi peringatan; pesan tidak dihapus.`;
  } else if (state === "off") {
    text += `\n\n> Stiker suara tidak lagi diperiksa.`;
  }
  if (settings.target !== "all" && state !== "off") {
    text += `\n\n> Target aktif: *${TARGET_LABELS[settings.target]}*.`;
  }
  await m.reply(text);
}

export { pluginConfig as config, handler };
