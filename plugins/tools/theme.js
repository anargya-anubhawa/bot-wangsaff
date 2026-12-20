/**
 * VEA — /theme  (alias: /tema, /chattheme, /wallpapergc)
 *
 * Mengubah tema & wallpaper chat WhatsApp (grup maupun chat pribadi) yang
 * berlaku untuk semua orang di chat tersebut (fitur preview WhatsApp).
 *
 * Subcommand:
 *   .theme                        — Helper / panduan penggunaan
 *   .theme list [kategori]        — Daftar tema bawaan & tema custom tersimpan
 *   .theme switch [tema|#hex]     — Ganti tema chat (atau buka menu pilih tema)
 *   .theme wallpaper [dim]        — Pakai foto custom sebagai wallpaper chat
 *   .theme schedule [durasi|off]  — Rotasi tema otomatis berkala
 *   .theme create                 — Buat & simpan tema custom (foto/warna) interaktif
 *   .theme delete <tema>          — Hapus tema custom tersimpan
 *   .theme reset                  — Kembalikan tema chat ke default
 */
import { canUseCommand } from "../../lib/access.js";
import { sendNativeFlow, createSingleSelect, buildMessageParams, paginate } from "../../lib/flow.js";
import { registerFlowRoute } from "../../lib/flow-router.js";
import { registerPendingConsumer } from "../../lib/pending-consumers.js";
import {
  BUILTIN_PRESETS,
  BUILTIN_SOLID_COLORS,
  MIN_SCHEDULE_INTERVAL_MS,
  MAX_SCHEDULE_INTERVAL_MS,
  applyChatTheme,
  darkenHex,
  deleteCustomTheme,
  findTheme,
  formatDurationMs,
  getAllThemes,
  getChatThemeState,
  getThemeSchedule,
  listCustomThemes,
  normalizeHex,
  parseDurationMs,
  removeThemeSchedule,
  resolveScheduleThemes,
  saveCustomTheme,
  setChatThemeState,
  setThemeSchedule,
} from "../../lib/chat-theme.js";

const pluginConfig = {
  name: "theme",
  alias: ["tema", "chattheme", "wallpapergc"],
  category: "tools",
  description: "Ganti tema, wallpaper, jadwal rotasi, & buat tema custom untuk chat/grup",
  usage: ".theme [list|switch|wallpaper|schedule|create|delete|reset]",
  examples: [
    ".theme",
    ".theme list",
    ".theme switch emerald",
    ".theme switch #FF69B4",
    ".theme wallpaper",
    ".theme schedule 15m preset",
    ".theme create",
  ],
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  isEnabled: true,
};

const PENDING = new Map();
const PENDING_TTL_MS = 5 * 60 * 1000;

function pendingKey(m) {
  const sender = m.senderNumber || String(m.sender || "").split("@")[0];
  return `${m.chat}|${sender}`;
}

function setPending(m, data) {
  PENDING.set(pendingKey(m), { ...data, ts: Date.now() });
}

function getPending(m) {
  const k = pendingKey(m);
  const entry = PENDING.get(k);
  if (!entry) return null;
  if (Date.now() - entry.ts > PENDING_TTL_MS) {
    PENDING.delete(k);
    return null;
  }
  return entry;
}

function clearPending(m) {
  PENDING.delete(pendingKey(m));
}

function canModifyTheme(m) {
  if (!m) return false;
  if (!m.isGroup) return true;
  return canUseCommand(m, "admin");
}

async function requireModifyPermission(m) {
  if (canModifyTheme(m)) return true;
  await m.reply("🛡️ *Khusus Admin Grup / Owner.* Hanya admin grup yang bisa mengubah tema atau jadwal tema grup ini.");
  return false;
}

function themeLabel(theme) {
  if (!theme) return "-";
  const tag = theme.custom ? "⭐ Custom" : theme.kind === "color" ? "🖌️ Warna" : "🎨 Preset";
  return `${theme.name} (${tag})`;
}

/* ─────────────────────────── helper & list ─────────────────────────── */

async function sendHelper(m, prefix) {
  const active = getChatThemeState(m.chat);
  const sched = getThemeSchedule(m.chat);
  const customCount = listCustomThemes().length;

  const lines = [
    `🎨 *WHATSAPP CHAT THEME* _(Preview)_`,
    `> Mengubah tema & wallpaper chat untuk *semua orang* di chat/grup ini.`,
    ``,
    `*Status Chat Ini:*`,
    `• Tema tercatat: ${active ? `*${active.name}*` : "_Belum diubah via bot_"}`,
    `• Jadwal rotasi: ${sched?.active ? `*Aktif* (tiap ${formatDurationMs(sched.intervalMs)}, pool: \`${sched.pool}\`)` : "_Nonaktif_"}`,
    `• Tema custom tersimpan: *${customCount}*`,
    ``,
    `*Daftar Perintah:*`,
    `• \`${prefix}theme list\` — Lihat semua tema (${BUILTIN_PRESETS.length} preset, ${BUILTIN_SOLID_COLORS.length} warna, ${customCount} custom)`,
    `• \`${prefix}theme switch [nama|nomor|#hex]\` — Ganti tema (tanpa argumen = menu pilih)`,
    `• \`${prefix}theme wallpaper [dim 0..1]\` — Kirim/reply foto untuk wallpaper chat`,
    `• \`${prefix}theme schedule [durasi|off]\` — Ganti tema otomatis berkala`,
    `• \`${prefix}theme create\` — Buat & simpan tema custom (foto/warna) interaktif`,
    `• \`${prefix}theme delete <nama|nomor>\` — Hapus tema custom`,
    `• \`${prefix}theme reset\` — Kembalikan tema chat ke default`,
    ``,
    `*Contoh:*`,
    `> \`${prefix}theme switch emerald\``,
    `> \`${prefix}theme switch #00A884\``,
    `> \`${prefix}theme schedule 10m preset\``,
    `> \`${prefix}theme create\``,
  ];

  return m.reply(lines.join("\n"));
}

async function sendThemeList(m, prefix, filter = "") {
  const all = getAllThemes();
  const f = String(filter || "").toLowerCase().trim();
  const indexMap = new Map(all.map((t, i) => [t.id, i + 1]));

  const presets = BUILTIN_PRESETS;
  const solids = BUILTIN_SOLID_COLORS;
  const custom = listCustomThemes();

  const lines = [`🎨 *DAFTAR TEMA CHAT*`, ``];

  if (!f || f === "preset" || f === "presets") {
    lines.push(`*1. Preset Resmi WhatsApp (${presets.length}):*`);
    for (const t of presets) {
      lines.push(`  \`${indexMap.get(t.id)}.\` *${t.name}* (\`${t.id}\`)`);
    }
    lines.push(``);
  }

  if (!f || f === "color" || f === "warna" || f === "solid") {
    lines.push(`*2. Warna Solid (${solids.length}):*`);
    for (const t of solids) {
      lines.push(`  \`${indexMap.get(t.id)}.\` *${t.name}* (\`${t.id}\`) — \`${t.color}\``);
    }
    lines.push(``);
  }

  if (!f || f === "custom") {
    lines.push(`*3. Tema Custom Tersimpan (${custom.length}):*`);
    if (!custom.length) {
      lines.push(`  _Belum ada tema custom. Buat dengan \`${prefix}theme create\`._`);
    } else {
      for (const t of custom) {
        const icon = t.kind === "image" ? "🖼️" : "🖌️";
        lines.push(`  \`${indexMap.get(t.id)}.\` ${icon} *${t.name}* (\`${t.id}\`) — ${t.description}`);
      }
    }
    lines.push(``);
  }

  lines.push(`> Pakai: \`${prefix}theme switch <nomor|id|nama>\``);
  lines.push(`> Atau warna bebas: \`${prefix}theme switch #FF69B4\``);
  return m.reply(lines.join("\n"));
}

/* ─────────────────────────── apply helpers ─────────────────────────── */

async function applyResolvedTheme(m, sock, theme) {
  await m.react("🕕");
  try {
    await applyChatTheme(sock, m.chat, theme);
    setChatThemeState(m.chat, {
      themeId: theme.id,
      name: theme.name,
      kind: theme.kind,
    });
    await m.react("✅");
    return m.reply(
      `✅ *Tema chat berhasil diubah!*\n\n` +
        `• Tema: *${themeLabel(theme)}*\n` +
        `• Berlaku untuk: *Semua orang di chat ini*\n` +
        `> _(Catatan: fitur preview WA — beberapa versi WA lama mungkin belum merender penuh)_`,
    );
  } catch (err) {
    await m.react("☢");
    return m.reply(`❌ *Gagal mengubah tema.*\n\n> ${err.message}`);
  }
}

/* ─────────────────────────── switch interactive menu ─────────────────────────── */

async function sendSwitchMenu(m, sock, prefix) {
  const custom = listCustomThemes();
  const buttons = [
    createSingleSelect({
      title: "🎨 Preset WhatsApp",
      sectionTitle: "Preset Resmi",
      rows: BUILTIN_PRESETS.map((t) => ({
        id: `theme:switch:${t.id}`,
        title: t.name,
        description: t.themeId,
      })),
    }),
    createSingleSelect({
      title: "🖌️ Warna Solid",
      sectionTitle: "Warna Solid",
      rows: BUILTIN_SOLID_COLORS.map((t) => ({
        id: `theme:switch:${t.id}`,
        title: t.name,
        description: t.color,
      })),
    }),
  ];

  if (custom.length > 0) {
    const page = paginate(custom, 0, 28);
    buttons.push(
      createSingleSelect({
        title: `⭐ Tema Custom (${custom.length})`,
        sectionTitle: "Tema Custom Tersimpan",
        rows: page.items.map((t) => ({
          id: `theme:switch:${t.id}`,
          title: t.name,
          description: t.description || t.kind,
        })),
      }),
    );
  }

  buttons.push(
    createSingleSelect({
      title: "⚙️ Aksi Lain",
      sectionTitle: "Pengaturan Tema",
      rows: [
        { id: "theme:reset", title: "🔄 Reset Default", description: "Hapus tema & kembali ke default" },
        { id: "theme:create:menu", title: "➕ Buat Tema Custom", description: "Buat tema foto atau warna baru" },
      ],
    }),
  );

  const ok = await sendNativeFlow(sock, m.chat, {
    body:
      `🎨 *PILIH TEMA CHAT*\n\n` +
      `Pilih tema di bawah ini untuk mengubah tampilan chat bagi *semua orang*.\n` +
      `> Atau langsung ketik \`${prefix}theme switch <nama|#hex>\``,
    footer: "Chat Theme Preview",
    buttons,
    messageParamsJson: buildMessageParams({
      listTitle: "Pilih Tema Chat",
      buttonTitle: "Pilih Tema",
    }),
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "theme-switch",
  });

  if (!ok) {
    return sendThemeList(m, prefix);
  }
  return true;
}

/* ─────────────────────────── schedule interactive & CLI ─────────────────────────── */

async function sendScheduleMenu(m, sock, prefix) {
  const current = getThemeSchedule(m.chat);
  const customCount = listCustomThemes().length;

  const intervalRows = [
    { id: "theme:sched:set:1m:preset", title: "⏱️ Tiap 1 Menit (Preset)", description: "Rotasi cepat preset WA setiap 1 menit" },
    { id: "theme:sched:set:5m:preset", title: "⏱️ Tiap 5 Menit (Preset)", description: "Rotasi preset WA setiap 5 menit" },
    { id: "theme:sched:set:15m:preset", title: "⏱️ Tiap 15 Menit (Preset)", description: "Rotasi preset WA setiap 15 menit" },
    { id: "theme:sched:set:30m:preset", title: "⏱️ Tiap 30 Menit (Preset)", description: "Rotasi preset WA setiap 30 menit" },
    { id: "theme:sched:set:1h:preset", title: "🕐 Tiap 1 Jam (Preset)", description: "Rotasi preset WA setiap 1 jam" },
    { id: "theme:sched:set:6h:all", title: "🕕 Tiap 6 Jam (Semua)", description: "Rotasi semua tema setiap 6 jam" },
    { id: "theme:sched:set:12h:all", title: "🕛 Tiap 12 Jam (Semua)", description: "Rotasi semua tema setiap 12 jam" },
    { id: "theme:sched:set:24h:all", title: "📅 Tiap 24 Jam (Semua)", description: "Rotasi semua tema setiap hari" },
    { id: "theme:sched:set:5m:color", title: "🖌️ Tiap 5 Menit (Warna)", description: "Rotasi warna solid setiap 5 menit" },
  ];

  if (customCount > 0) {
    intervalRows.push({
      id: "theme:sched:set:5m:custom",
      title: `⭐ Tiap 5 Menit (Custom: ${customCount})`,
      description: "Rotasi tema custom tersimpan tiap 5 menit",
    });
  }
  if (current?.active) {
    intervalRows.push({
      id: "theme:sched:off",
      title: "🛑 Matikan Jadwal",
      description: "Hentikan rotasi tema otomatis di chat ini",
    });
  }

  const statusText = current?.active
    ? `• Status: *Aktif*\n• Interval: *${formatDurationMs(current.intervalMs)}*\n• Pool: \`${current.pool}\`\n• Terakhir: *${current.lastThemeName || "-"}*`
    : `• Status: _Nonaktif_`;

  const ok = await sendNativeFlow(sock, m.chat, {
    body:
      `⏰ *JADWAL ROTASI TEMA*\n\n` +
      `${statusText}\n\n` +
      `Pilih interval rotasi di menu bawah, atau ketik manual:\n` +
      `> \`${prefix}theme schedule <durasi> [preset|color|custom|all|tema1,tema2]\`\n` +
      `> Contoh: \`${prefix}theme schedule 10m preset\`\n` +
      `> Matikan: \`${prefix}theme schedule off\``,
    footer: "Theme Scheduler",
    buttons: [
      createSingleSelect({
        title: "⏰ Pilih Jadwal Rotasi",
        sectionTitle: "Opsi Jadwal Tema",
        rows: intervalRows,
      }),
    ],
    messageParamsJson: buildMessageParams({
      listTitle: "Jadwal Tema Otomatis",
      buttonTitle: "Atur Jadwal",
    }),
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "theme-schedule",
  });

  if (!ok) {
    return m.reply(
      `⏰ *JADWAL ROTASI TEMA*\n\n${statusText}\n\n` +
        `*Cara pakai:*\n` +
        `• \`${prefix}theme schedule <durasi> [preset|color|custom|all|tema1,tema2]\`\n` +
        `• \`${prefix}theme schedule off\`\n\n` +
        `*Contoh:*\n` +
        `> \`${prefix}theme schedule 5m preset\`\n` +
        `> \`${prefix}theme schedule 1h emerald,pink,royal-blue\`\n` +
        `> \`${prefix}theme schedule 30m custom\``,
    );
  }
  return true;
}

async function activateSchedule(m, sock, intervalMs, pool = "preset", themeIds = null) {
  if (intervalMs < MIN_SCHEDULE_INTERVAL_MS || intervalMs > MAX_SCHEDULE_INTERVAL_MS) {
    return m.reply(
      `❌ Interval harus antara *30 detik* (` +
        `\`30s\`) hingga *30 hari* (\`30d\`).`,
    );
  }

  const themes = resolveScheduleThemes(pool, themeIds);
  if (!themes.length) {
    return m.reply(
      pool === "custom"
        ? `❌ Belum ada tema custom tersimpan. Buat dulu lewat \`.theme create\`.`
        : `❌ Tidak ada tema yang cocok untuk jadwal tersebut.`,
    );
  }

  // Apply the first theme immediately so user gets instant confirmation
  const first = themes[0];
  let firstError = null;
  try {
    await applyChatTheme(sock, m.chat, first);
    setChatThemeState(m.chat, {
      themeId: first.id,
      name: first.name,
      kind: first.kind,
    });
  } catch (err) {
    firstError = err.message;
  }

  const sched = setThemeSchedule(m.chat, {
    intervalMs,
    pool: themeIds?.length ? "custom-list" : pool,
    themeIds,
    index: themes.length > 1 ? 1 : 0,
    lastRunAt: Date.now(),
    lastThemeName: first.name,
    createdBy: m.sender,
  });

  const listPreview = themes.slice(0, 6).map((t) => t.name).join(", ") + (themes.length > 6 ? `, +${themes.length - 6} lainnya` : "");

  return m.reply(
    `✅ *Jadwal rotasi tema diaktifkan!*\n\n` +
      `• Interval: *${formatDurationMs(sched.intervalMs)}*\n` +
      `• Pool: \`${sched.pool}\` (${themes.length} tema)\n` +
      `• Daftar: ${listPreview}\n` +
      (firstError
        ? `• Tema awal gagal diterapkan (${firstError}), akan dicoba ulang pada tick berikutnya.`
        : `• Tema awal diterapkan: *${first.name}*`) +
      `\n\n> Gunakan \`.theme schedule off\` untuk menghentikan.`,
  );
}

/* ─────────────────────────── create interactive & CLI ─────────────────────────── */

async function sendCreateMenu(m, sock, prefix) {
  const ok = await sendNativeFlow(sock, m.chat, {
    body:
      `✨ *BUAT TEMA CUSTOM*\n\n` +
      `Pilih jenis tema yang ingin dibuat & disimpan ke \`.theme list\`:\n\n` +
      `1. *🖼️ Foto Custom* — Upload foto bebas + atur tingkat gelap (dim)\n` +
      `2. *🎨 Warna Custom* — Pilih warna hex/nama warna + opsi doodle\n\n` +
      `> Atau mode cepat:\n` +
      `> \`${prefix}theme create color <nama> <#hex> [#dark] [doodle]\`\n` +
      `> \`${prefix}theme create photo <nama> [dim]\` _(dengan foto)_`,
    footer: "Interactive Theme Creator",
    buttons: [
      createSingleSelect({
        title: "✨ Pilih Tipe Tema",
        sectionTitle: "Buat Tema Baru",
        rows: [
          {
            id: "theme:create:photo",
            title: "🖼️ Tema Foto Custom",
            description: "Upload foto sebagai wallpaper & simpan ke theme list",
          },
          {
            id: "theme:create:color",
            title: "🎨 Tema Warna Custom",
            description: "Pilih warna solid (light/dark) + doodle & simpan",
          },
        ],
      }),
    ],
    messageParamsJson: buildMessageParams({
      listTitle: "Theme Creator",
      buttonTitle: "Pilih Tipe Tema",
    }),
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "theme-create",
  });

  if (!ok) {
    setPending(m, { step: "awaiting_mode" });
    return m.reply(
      `✨ *BUAT TEMA CUSTOM*\n\n` +
        `Balas dengan angka atau kata berikut:\n` +
        `• \`foto\` — Buat tema dari foto custom\n` +
        `• \`warna\` — Buat tema dari warna custom\n` +
        `• \`batal\` — Batalkan\n\n` +
        `> Waktu tunggu 5 menit.`,
    );
  }
  return true;
}

async function startPhotoCreateFlow(m) {
  setPending(m, { step: "awaiting_photo", kind: "image" });
  return m.reply(
    `🖼️ *Buat Tema Foto Custom (Langkah 1/4)*\n\n` +
      `Kirim *foto* yang ingin dijadikan wallpaper theme (atau reply sebuah foto).\n` +
      `> Ketik \`batal\` untuk membatalkan.`,
  );
}

async function startColorCreateFlow(m) {
  setPending(m, { step: "awaiting_light_color", kind: "color" });
  return m.reply(
    `🎨 *Buat Tema Warna Custom (Langkah 1/4)*\n\n` +
      `Ketik kode warna *Hex* atau *nama warna* untuk mode terang:\n` +
      `• Contoh hex: \`#FF69B4\`, \`#00A884\`, \`#1E90FF\`\n` +
      `• Contoh nama: \`merah\`, \`biru\`, \`ungu\`, \`hijau\`, \`pink\`, \`emas\`, \`hitam\`\n\n` +
      `> Ketik \`batal\` untuk membatalkan.`,
  );
}

async function finishAndAskApply(m, sock, draft) {
  const saved = await saveCustomTheme(draft, draft.imageBuffer || null);
  setPending(m, { step: "awaiting_apply_choice", savedId: saved.id });

  const ok = await sendNativeFlow(sock, m.chat, {
    body:
      `✅ *Tema custom berhasil disimpan!*\n\n` +
      `• Nama: *${saved.name}*\n` +
      `• ID: \`${saved.id}\`\n` +
      `• Detail: ${saved.description}\n\n` +
      `Tema sudah masuk ke \`.theme list\`. Terapkan tema ini sekarang ke chat ini?`,
    footer: "Theme Saved",
    buttons: [
      createSingleSelect({
        title: "Terapkan Sekarang?",
        sectionTitle: "Pilihan Penerapan",
        rows: [
          { id: `theme:applysaved:${saved.id}`, title: "✅ Terapkan Sekarang", description: `Pasang tema ${saved.name} di chat ini` },
          { id: "theme:create:done", title: "💾 Simpan Saja", description: "Simpan ke daftar tanpa mengubah chat sekarang" },
        ],
      }),
    ],
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "theme-saved",
  });

  if (!ok) {
    return m.reply(
      `✅ *Tema "${saved.name}" (\`${saved.id}\`) tersimpan ke \`.theme list\`!*\n\n` +
        `Ingin langsung terapkan sekarang? Balas \`ya\` atau \`tidak\`.`,
    );
  }
  return true;
}

/* ─────────────────────────── flow route ─────────────────────────── */

registerFlowRoute("theme", async (m, ctx, { action, args }) => {
  if (!(await requireModifyPermission(m))) return true;
  const sock = ctx.sock;
  const prefix = m.prefix || ".";

  if (action === "switch") {
    const id = args.join(":");
    const theme = findTheme(id);
    if (!theme) {
      await m.reply(`❌ Tema \`${id}\` tidak ditemukan.`);
      return true;
    }
    await applyResolvedTheme(m, sock, theme);
    return true;
  }

  if (action === "applysaved") {
    clearPending(m);
    const id = args.join(":");
    const theme = findTheme(id);
    if (!theme) {
      await m.reply(`❌ Tema \`${id}\` tidak ditemukan.`);
      return true;
    }
    await applyResolvedTheme(m, sock, theme);
    return true;
  }

  if (action === "reset") {
    clearPending(m);
    await m.react("🕕");
    try {
      await applyChatTheme(sock, m.chat, { clear: true });
      setChatThemeState(m.chat, { themeId: "default", name: "Default", kind: "reset" });
      await m.react("✅");
      await m.reply("✅ *Tema chat dikembalikan ke default!*");
    } catch (err) {
      await m.react("☢");
      await m.reply(`❌ *Gagal mereset tema.*\n\n> ${err.message}`);
    }
    return true;
  }

  if (action === "sched") {
    const sub = args[0];
    if (sub === "off") {
      const removed = removeThemeSchedule(m.chat);
      await m.reply(removed ? "🛑 *Jadwal rotasi tema dihentikan.*" : "ℹ️ Memang tidak ada jadwal aktif di chat ini.");
      return true;
    }
    if (sub === "set") {
      const durRaw = args[1];
      const pool = args[2] || "preset";
      const ms = parseDurationMs(durRaw);
      if (!ms) {
        await m.reply("❌ Durasi tidak valid.");
        return true;
      }
      await activateSchedule(m, sock, ms, pool);
      return true;
    }
  }

  if (action === "create") {
    const sub = args[0];
    if (sub === "menu") {
      await sendCreateMenu(m, sock, prefix);
      return true;
    }
    if (sub === "photo") {
      await startPhotoCreateFlow(m);
      return true;
    }
    if (sub === "color") {
      await startColorCreateFlow(m);
      return true;
    }
    if (sub === "doodle") {
      const p = getPending(m);
      if (!p || p.step !== "awaiting_doodle") {
        await m.reply("ℹ️ Sesi pembuatan tema sudah berakhir. Ketik `.theme create` untuk mulai ulang.");
        return true;
      }
      const enabled = args[1] === "yes";
      setPending(m, { ...p, step: "awaiting_name", doodle: enabled });
      await m.reply(
        `📝 *Langkah Terakhir — Nama Tema*\n\n` +
          `Ketik *nama* untuk tema custom ini (contoh: \`Pink Neon\`, \`Ocean Dark\`):\n` +
          `> Ketik \`batal\` untuk membatalkan.`,
      );
      return true;
    }
    if (sub === "done") {
      clearPending(m);
      await m.reply("💾 *Tema tersimpan.* Gunakan `.theme list` untuk melihatnya kapan saja.");
      return true;
    }
  }

  return false;
});

/* ─────────────────────────── pending input consumer ─────────────────────────── */

registerPendingConsumer(async (m, ctx) => {
  const p = getPending(m);
  if (!p) return false;
  if (!canModifyTheme(m)) return false;

  const text = String(m.body || "").trim();
  const lower = text.toLowerCase();

  if (lower === "batal" || lower === "cancel") {
    clearPending(m);
    await m.reply("❌ *Pembuatan tema dibatalkan.*");
    return true;
  }

  const sock = ctx.sock;

  switch (p.step) {
    case "awaiting_mode": {
      if (["1", "foto", "photo", "gambar", "image", "wallpaper"].includes(lower)) {
        await startPhotoCreateFlow(m);
        return true;
      }
      if (["2", "warna", "color", "solid", "hex"].includes(lower)) {
        await startColorCreateFlow(m);
        return true;
      }
      await m.reply("❓ Balas `foto` atau `warna` (atau `batal` untuk membatalkan).");
      return true;
    }

    case "awaiting_photo": {
      const target = m.isImage ? m : m.quoted?.isImage ? m.quoted : null;
      if (!target) {
        await m.reply("🖼️ Tolong kirim *foto* (atau reply foto) untuk wallpaper tema ini, atau ketik `batal`.");
        return true;
      }
      let buf;
      try {
        buf = await target.download();
      } catch (err) {
        await m.reply(`❌ Gagal mengunduh foto (${err.message}). Coba kirim ulang fotonya.`);
        return true;
      }
      if (!buf || !buf.length) {
        await m.reply("❌ Foto kosong atau gagal diunduh. Coba kirim ulang.");
        return true;
      }
      setPending(m, { ...p, step: "awaiting_dim", imageBuffer: buf });
      await m.reply(
        `🔆 *Langkah 2/4 — Tingkat Kegelapan (Dim)*\n\n` +
          `Ketik angka \`0\` sampai \`1\` (contoh: \`0\` terang penuh, \`0.3\` standar, \`0.6\` gelap), atau ketik \`skip\` untuk default (\`0.3\`):`,
      );
      return true;
    }

    case "awaiting_dim": {
      let dim = 0.3;
      if (!["skip", "default", "-", "auto"].includes(lower)) {
        const parsed = Number(text.replace(",", "."));
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
          await m.reply("❌ Masukkan angka antara `0` sampai `1` (misal `0.3`), atau ketik `skip`.");
          return true;
        }
        dim = parsed;
      }
      setPending(m, { ...p, step: "awaiting_name", dim });
      await m.reply(
        `📝 *Langkah 3/4 — Nama Tema*\n\n` +
          `Ketik *nama* untuk menyimpan tema foto ini (contoh: \`Sunset Beach\`):\n` +
          `> Ketik \`batal\` untuk membatalkan.`,
      );
      return true;
    }

    case "awaiting_light_color": {
      const hex = normalizeHex(text);
      if (!hex) {
        await m.reply(
          `❌ Warna tidak dikenali.\n` +
            `Gunakan format \`#RRGGBB\` (contoh \`#FF69B4\`) atau nama warna (\`merah\`, \`biru\`, \`ungu\`, \`hijau\`, \`pink\`, \`hitam\`).`,
        );
        return true;
      }
      setPending(m, { ...p, step: "awaiting_dark_color", color: hex });
      await m.reply(
        `🌙 *Langkah 2/4 — Warna Mode Gelap (Dark Mode)*\n\n` +
          `Warna terang dipilih: \`${hex}\`\n` +
          `Ketik warna hex/nama untuk mode gelap, atau:\n` +
          `• \`auto\` — Gelapkan otomatis (\`${darkenHex(hex)}\`)\n` +
          `• \`sama\` — Samakan dengan \`${hex}\``,
      );
      return true;
    }

    case "awaiting_dark_color": {
      let darkHex;
      if (["auto", "otomatis", "gelap"].includes(lower)) {
        darkHex = darkenHex(p.color);
      } else if (["sama", "same", "skip", "-"].includes(lower)) {
        darkHex = p.color;
      } else {
        darkHex = normalizeHex(text);
        if (!darkHex) {
          await m.reply("❌ Warna gelap tidak valid. Ketik hex `#RRGGBB`, nama warna, `auto`, atau `sama`.");
          return true;
        }
      }

      setPending(m, { ...p, step: "awaiting_doodle", darkColor: darkHex });
      const ok = await sendNativeFlow(sock, m.chat, {
        body:
          `✏️ *Langkah 3/4 — Doodle WhatsApp*\n\n` +
          `• Light: \`${p.color}\`\n` +
          `• Dark: \`${darkHex}\`\n\n` +
          `Aktifkan motif doodle klasik WhatsApp di background?`,
        footer: "Theme Creator",
        buttons: [
          createSingleSelect({
            title: "Pilih Doodle",
            sectionTitle: "Opsi Doodle",
            rows: [
              { id: "theme:create:doodle:yes", title: "✅ Ya, pakai doodle", description: "Tampilkan motif doodle WhatsApp" },
              { id: "theme:create:doodle:no", title: "⬜ Tidak, polos saja", description: "Warna solid polos tanpa doodle" },
            ],
          }),
        ],
        quoted: m.raw,
        prompt: m,
        fallbackLabel: "theme-doodle",
      });

      if (!ok) {
        await m.reply(`✏️ *Langkah 3/4 — Aktifkan doodle WhatsApp?*\nBalas \`ya\` atau \`tidak\`.`);
      }
      return true;
    }

    case "awaiting_doodle": {
      let doodle;
      if (["ya", "yes", "y", "true", "on", "1"].includes(lower)) doodle = true;
      else if (["tidak", "no", "n", "false", "off", "0", "skip"].includes(lower)) doodle = false;
      else {
        await m.reply("❓ Balas `ya` atau `tidak` untuk opsi doodle.");
        return true;
      }
      setPending(m, { ...p, step: "awaiting_name", doodle });
      await m.reply(
        `📝 *Langkah 4/4 — Nama Tema*\n\n` +
          `Ketik *nama* untuk menyimpan tema warna ini (contoh: \`Neon Pink\`, \`Midnight Blue\`):`,
      );
      return true;
    }

    case "awaiting_name": {
      if (!text || text.length < 2) {
        await m.reply("❌ Nama tema terlalu pendek (minimal 2 karakter). Coba ketik nama lain.");
        return true;
      }
      const draft = {
        name: text.slice(0, 48),
        kind: p.kind,
        color: p.color,
        darkColor: p.darkColor,
        doodle: p.doodle,
        dim: p.dim,
        imageBuffer: p.imageBuffer,
        createdBy: m.sender,
      };
      try {
        await finishAndAskApply(m, sock, draft);
      } catch (err) {
        clearPending(m);
        await m.reply(`❌ *Gagal menyimpan tema custom.*\n\n> ${err.message}`);
      }
      return true;
    }

    case "awaiting_apply_choice": {
      const savedId = p.savedId;
      clearPending(m);
      if (["ya", "yes", "y", "ok", "terapkan", "apply", "1"].includes(lower)) {
        const theme = findTheme(savedId);
        if (theme) {
          await applyResolvedTheme(m, sock, theme);
        } else {
          await m.reply("❌ Tema tidak ditemukan.");
        }
        return true;
      }
      await m.reply("💾 *Tema tersimpan.* Gunakan `.theme list` untuk melihatnya kapan saja.");
      return true;
    }

    default:
      clearPending(m);
      return false;
  }
});

/* ─────────────────────────── command handler ─────────────────────────── */

async function handler(m, { sock, config }) {
  const prefix = m.prefix || config.command?.prefix || ".";
  const args = m.args || [];
  const sub = (args[0] || "").toLowerCase();

  if (!sub || sub === "help" || sub === "menu") {
    return sendHelper(m, prefix);
  }

  /* ── .theme list ── */
  if (sub === "list" || sub === "ls" || sub === "daftar") {
    return sendThemeList(m, prefix, args[1] || "");
  }

  /* All mutating commands below require admin/owner in groups (any user in PC) */
  if (!(await requireModifyPermission(m))) return;

  /* ── .theme switch ── */
  if (sub === "switch" || sub === "set" || sub === "ganti" || sub === "use" || sub === "apply") {
    const query = args.slice(1).join(" ").trim();
    if (!query) {
      return sendSwitchMenu(m, sock, prefix);
    }

    if (["reset", "clear", "default"].includes(query.toLowerCase())) {
      await m.react("🕕");
      try {
        await applyChatTheme(sock, m.chat, { clear: true });
        setChatThemeState(m.chat, { themeId: "default", name: "Default", kind: "reset" });
        await m.react("✅");
        return m.reply("✅ *Tema chat dikembalikan ke default!*");
      } catch (err) {
        await m.react("☢");
        return m.reply(`❌ *Gagal mereset tema.*\n\n> ${err.message}`);
      }
    }

    const found = findTheme(query);
    if (found) {
      return applyResolvedTheme(m, sock, found);
    }

    // Direct color shorthand: `.theme switch #FF69B4 [#121212]`
    const lightHex = normalizeHex(args[1]);
    if (lightHex) {
      const darkHex = args[2] ? normalizeHex(args[2]) || lightHex : darkenHex(lightHex);
      return applyResolvedTheme(m, sock, {
        id: `hex-${lightHex.slice(1).toLowerCase()}`,
        name: `Warna ${lightHex}`,
        kind: "color",
        color: lightHex,
        darkColor: darkHex,
        doodle: true,
      });
    }

    return m.reply(
      `❌ Tema \`${query}\` tidak ditemukan.\n\n` +
        `> Lihat daftar dengan \`${prefix}theme list\` atau pilih lewat \`${prefix}theme switch\`.`,
    );
  }

  /* ── .theme wallpaper ── */
  if (sub === "wallpaper" || sub === "wp") {
    const arg1 = (args[1] || "").toLowerCase();
    if (["reset", "clear", "default"].includes(arg1)) {
      await m.react("🕕");
      try {
        await applyChatTheme(sock, m.chat, { clear: true });
        setChatThemeState(m.chat, { themeId: "default", name: "Default", kind: "reset" });
        await m.react("✅");
        return m.reply("✅ *Wallpaper chat dikembalikan ke default!*");
      } catch (err) {
        await m.react("☢");
        return m.reply(`❌ *Gagal mereset wallpaper.*\n\n> ${err.message}`);
      }
    }

    const target = m.isImage ? m : m.quoted?.isImage ? m.quoted : null;
    if (!target) {
      // Allow `.theme wallpaper <nama_custom_image_theme>`
      const query = args.slice(1).join(" ").trim();
      if (query) {
        const saved = findTheme(query);
        if (saved && saved.kind === "image") {
          return applyResolvedTheme(m, sock, saved);
        }
      }
      return m.reply(
        `🖼️ *Ganti Wallpaper Chat*\n\n` +
          `Kirim foto dengan caption \`${prefix}theme wallpaper\`, atau reply sebuah foto dengan \`${prefix}theme wallpaper\`.\n` +
          `> Opsional tingkat gelap (0..1): \`${prefix}theme wallpaper 0.3\``,
      );
    }

    let dim = 0.3;
    const dimToken = arg1 === "dim" ? args[2] : args[1];
    if (dimToken != null && dimToken !== "") {
      const parsedDim = Number(String(dimToken).replace(",", "."));
      if (Number.isFinite(parsedDim) && parsedDim >= 0 && parsedDim <= 1) {
        dim = parsedDim;
      }
    }

    await m.react("🕕");
    try {
      const buffer = await target.download();
      if (!buffer || !buffer.length) throw new Error("Foto kosong atau gagal diunduh.");
      await applyChatTheme(sock, m.chat, { image: buffer, dim });
      setChatThemeState(m.chat, {
        themeId: "wallpaper-custom",
        name: `Wallpaper Custom (dim ${dim})`,
        kind: "image",
      });
      await m.react("✅");
      return m.reply(
        `✅ *Wallpaper chat berhasil diubah!*\n\n` +
          `• Dim level: \`${dim}\`\n` +
          `• Berlaku untuk: *Semua orang di chat ini*`,
      );
    } catch (err) {
      await m.react("☢");
      return m.reply(`❌ *Gagal memasang wallpaper.*\n\n> ${err.message}`);
    }
  }

  /* ── .theme schedule ── */
  if (sub === "schedule" || sub === "sched" || sub === "jadwal" || sub === "auto") {
    const arg1 = (args[1] || "").toLowerCase();
    if (!arg1) {
      return sendScheduleMenu(m, sock, prefix);
    }

    if (["off", "stop", "hapus", "matikan", "disable"].includes(arg1)) {
      const removed = removeThemeSchedule(m.chat);
      return m.reply(
        removed
          ? "🛑 *Jadwal rotasi tema dihentikan.*"
          : "ℹ️ Tidak ada jadwal tema yang aktif di chat ini.",
      );
    }

    if (["status", "info", "cek"].includes(arg1)) {
      const sched = getThemeSchedule(m.chat);
      if (!sched?.active) {
        return m.reply(`ℹ️ Belum ada jadwal rotasi tema aktif.\n> Aktifkan dengan \`${prefix}theme schedule 10m preset\``);
      }
      return m.reply(
        `⏰ *Status Jadwal Tema*\n\n` +
          `• Interval: *${formatDurationMs(sched.intervalMs)}*\n` +
          `• Pool: \`${sched.pool}\`\n` +
          `• Terakhir diterapkan: *${sched.lastThemeName || "-"}*`,
      );
    }

    const intervalMs = parseDurationMs(args[1]);
    if (!intervalMs) {
      return m.reply(
        `❌ Format durasi tidak valid: \`${args[1]}\`\n\n` +
          `> Gunakan format seperti \`30s\`, \`5m\`, \`1h\`, \`1d\`.\n` +
          `> Contoh: \`${prefix}theme schedule 10m preset\``,
      );
    }

    const poolArg = args.slice(2).join(" ").trim();
    if (!poolArg) {
      return activateSchedule(m, sock, intervalMs, "preset");
    }

    const poolLower = poolArg.toLowerCase();
    if (["preset", "color", "warna", "solid", "custom", "all", "semua"].includes(poolLower)) {
      return activateSchedule(m, sock, intervalMs, poolLower);
    }

    // Specific comma- or space-separated list of themes
    const tokens = poolArg.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
    const resolved = tokens.map((t) => findTheme(t)).filter(Boolean);
    if (!resolved.length) {
      return m.reply(
        `❌ Tidak ada tema yang cocok dari daftar \`${poolArg}\`.\n` +
          `> Pilih pool \`preset\`, \`color\`, \`custom\`, \`all\`, atau sebutkan nama/id tema dari \`${prefix}theme list\`.`,
      );
    }
    return activateSchedule(
      m,
      sock,
      intervalMs,
      "custom-list",
      resolved.map((t) => t.id),
    );
  }

  /* ── .theme create ── */
  if (sub === "create" || sub === "buat" || sub === "add") {
    const mode = (args[1] || "").toLowerCase();

    // Quick CLI: .theme create color <nama> <#hex> [#darkHex] [doodle]
    if (mode === "color" || mode === "warna") {
      const rest = args.slice(2);
      if (rest.length >= 2) {
        const hexIdx = rest.findIndex((tok) => normalizeHex(tok) !== null);
        if (hexIdx > 0) {
          const name = rest.slice(0, hexIdx).join(" ");
          const light = normalizeHex(rest[hexIdx]);
          let dark = darkenHex(light);
          let doodle = false;
          for (const extra of rest.slice(hexIdx + 1)) {
            if (extra.toLowerCase() === "doodle") doodle = true;
            else {
              const maybeDark = normalizeHex(extra);
              if (maybeDark) dark = maybeDark;
            }
          }
          try {
            return await finishAndAskApply(m, sock, {
              name,
              kind: "color",
              color: light,
              darkColor: dark,
              doodle,
              createdBy: m.sender,
            });
          } catch (err) {
            return m.reply(`❌ *Gagal membuat tema warna.*\n\n> ${err.message}`);
          }
        }
      }
      return startColorCreateFlow(m);
    }

    // Quick CLI: .theme create photo <nama> [dim] (when image is attached/quoted)
    if (mode === "photo" || mode === "foto" || mode === "image" || mode === "wp") {
      const target = m.isImage ? m : m.quoted?.isImage ? m.quoted : null;
      if (target && args.length >= 3) {
        const lastTok = args[args.length - 1];
        const maybeDim = Number(String(lastTok).replace(",", "."));
        const hasDim = args.length >= 4 && Number.isFinite(maybeDim) && maybeDim >= 0 && maybeDim <= 1;
        const name = (hasDim ? args.slice(2, -1) : args.slice(2)).join(" ").trim();
        if (name) {
          try {
            const buf = await target.download();
            return await finishAndAskApply(m, sock, {
              name,
              kind: "image",
              dim: hasDim ? maybeDim : 0.3,
              imageBuffer: buf,
              createdBy: m.sender,
            });
          } catch (err) {
            return m.reply(`❌ *Gagal membuat tema foto.*\n\n> ${err.message}`);
          }
        }
      }
      return startPhotoCreateFlow(m);
    }

    return sendCreateMenu(m, sock, prefix);
  }

  /* ── .theme delete ── */
  if (sub === "delete" || sub === "del" || sub === "hapus" || sub === "rm") {
    const query = args.slice(1).join(" ").trim();
    if (!query) {
      return m.reply(`❓ Sebutkan nama, ID, atau nomor tema custom yang ingin dihapus.\n> Contoh: \`${prefix}theme delete my-theme\``);
    }
    const deleted = deleteCustomTheme(query);
    if (!deleted) {
      return m.reply(`❌ Tema custom \`${query}\` tidak ditemukan (tema bawaan tidak dapat dihapus).`);
    }
    return m.reply(`🗑️ Tema custom *${deleted.name}* (\`${deleted.id}\`) berhasil dihapus dari \`.theme list\`.`);
  }

  /* ── .theme reset ── */
  if (sub === "reset" || sub === "clear" || sub === "default") {
    await m.react("🕕");
    try {
      await applyChatTheme(sock, m.chat, { clear: true });
      setChatThemeState(m.chat, { themeId: "default", name: "Default", kind: "reset" });
      await m.react("✅");
      return m.reply("✅ *Tema chat dikembalikan ke default!*");
    } catch (err) {
      await m.react("☢");
      return m.reply(`❌ *Gagal mereset tema.*\n\n> ${err.message}`);
    }
  }

  /* ── fallback: allow `.theme emerald` shorthand if it directly matches a theme ── */
  const direct = findTheme(args.join(" "));
  if (direct) {
    return applyResolvedTheme(m, sock, direct);
  }

  return sendHelper(m, prefix);
}

export { pluginConfig as config, handler };
