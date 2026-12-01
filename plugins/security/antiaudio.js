/**
 * VEA — /antiaudio (admin target / owner / whitelist)
 *
 * Moderasi audio STIKER SUARA (sound sticker WhatsApp):
 *
 *   - EAR RAPE  : volume ekstrem (relatif ke suara bicara), level melewati batas,
 *                 clipping, ledakan suara mendadak, nada menusuk
 *   - NSFW      : suara desah / moaning (heuristik akustik + veto visual nsfwjs)
 *
 * Mode aksi bisa dipilih per grup:
 *
 *   .antiaudio on        → aktif dengan mode peringatan (default)
 *   .antiaudio warn      → beri peringatan, jangan hapus
 *   .antiaudio del       → hapus pesan stiker + beri tahu
 *   .antiaudio off       → matikan
 *
 * Opsi lain:
 *   .antiaudio strict on|off   → izinkan vonis NSFW walau visual tampak aman
 *   .antiaudio target <all|earrape|nsfw>
 *
 * Remote control: `.antiaudio kelas-a del` (permission dicek terhadap target).
 */
import { resolveManagedTarget } from "../../lib/group-registry.js";
import { parseToggle, toggleLabel } from "../../lib/plugin-utils.js";
import { getModerationScope } from "../../lib/settings.js";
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
  usage: ".antiaudio [grup] <on|off|warn|del>",
  examples: [
    ".antiaudio on",
    ".antiaudio del",
    ".antiaudio off",
    ".antiaudio strict on",
    ".antiaudio target earrape",
    ".antiaudio kelas-a del",
  ],
  parameters: [
    { name: "on|off|warn|del", description: "Mode aksi: aktif+warn (on), matikan (off), hanya peringatan (warn), hapus + beri tahu (del)" },
    { name: "strict on|off", description: "Mode ketat: vonis NSFW tetap berlaku walau visual stiker tampak aman (risiko salah tuduh lebih tinggi)" },
    { name: "target <all|earrape|nsfw>", description: "Jenis yang ditindak: keduanya (all), hanya earrape, atau hanya desah NSFW" },
    { name: "grup", description: "Alias/nomor grup lain untuk diatur dari jauh (opsional, default grup ini)" },
  ],
  notes:
    "Memeriksa audio di dalam stiker suara saja. Ear rape dinilai dari audio dengan dua keluarga bukti: absolut (clipping, level melewati batas) dan relatif (volume jauh di atas suara bicara normal, diukur sebagai kelebihan dB terhadap ~-26 dBFS), ditambah ledakan suara dan nada menusuk. Karena WhatsApp meng-encode ulang stiker ke Opus, clipping sering hilang — deteksi tidak bergantung pada clipping. NSFW memakai dua kunci: audio terdeteksi desah DAN visual nsfwjs NSFW; audio saja hanya ditindak bila `strict on`. Bila bot bukan admin, pesan tidak dihapus — hanya peringatan. Scan hanya berlaku di grup yang terdaftar, kecuali `.antinsfw scope public`.",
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
function statusText(prefix, label, settings) {
  return (
    `🔊 *Antiaudio* (${label})\n\n` +
    `> Mode: *${MODE_LABELS[settings.mode]}*\n` +
    `> Target: *${TARGET_LABELS[settings.target]}*\n` +
    `> Mode ketat: *${toggleLabel(settings.strict)}*\n` +
    `> Scan scope: *${getModerationScope() === "public" ? "semua grup (global)" : "hanya grup terdaftar"}*\n\n` +
    `*Pengaturan:*\n` +
    `• \`${prefix}antiaudio on|off|warn|del\`\n` +
    `• \`${prefix}antiaudio strict on|off\`\n` +
    `• \`${prefix}antiaudio target <all|earrape|nsfw>\`\n` +
    `• \`${prefix}antiaudio [grup] <opsi>\` untuk grup lain`
  );
}

async function handler(m, ctx) {
  const prefix = m.prefix || ctx.config?.command?.prefix || ".";
  const args = m.args || [];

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
  const current = readAudioSettings(ctx.db.getGroup(target.jid) || {});

  if (state === null) return m.reply(statusText(prefix, label, current));

  if (!AUDIO_MODES.includes(state)) {
    return m.reply(`Mode tidak dikenal. Pilihan: \`on\`, \`off\`, \`warn\`, \`del\`.`);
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
