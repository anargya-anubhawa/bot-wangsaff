/**
 * VEA — WhatsApp Chat Theme & Wallpaper engine
 *
 * Implements group & 1-on-1 chat themes (preview/experimental WhatsApp feature
 * that applies to everyone in the conversation) using `protocolMessage` type 34
 * (`CHAT_THEME_SETTING`) + encrypted `/mms/chat-wallpaper-image/` uploads,
 * modeled after `lib/GXPLOIT/bug.cjs` (`wpGc`) and WhatsApp's `ChatThemeSetting`
 * protobuf schema.
 *
 * The runtime helper keeps the encrypted-node media marker compatible across
 * Baileys releases, so a fresh install does not require uploading modified
 * `node_modules` files.
 */
import { ensureBaileysChatThemePatch, hasBaileysChatThemePatch } from "./baileys-chat-theme-patch.js";
import fs from "fs";
import path from "path";
import { createCipheriv, createHash, createHmac, hkdfSync, randomBytes } from "crypto";
import { proto } from "@whiskeysockets/baileys";
import { getDatabase } from "./database.js";
import { logger } from "./logger.js";

const PATCHED_SYM = Symbol.for("vea.chatThemeProtoPatched");
const MAX_WALLPAPER_BYTES = 10 * 1024 * 1024;
export const MIN_SCHEDULE_INTERVAL_MS = 30_000;
export const MAX_SCHEDULE_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000;

/* ─────────────────────────── colors & presets ─────────────────────────── */

export const NAMED_COLORS = {
  red: "#E74C3C",
  merah: "#E74C3C",
  pink: "#FF69B4",
  blue: "#1E90FF",
  biru: "#1E90FF",
  purple: "#9B59B6",
  ungu: "#9B59B6",
  green: "#2ECC71",
  hijau: "#2ECC71",
  wagreen: "#00A884",
  emerald: "#00A884",
  teal: "#008080",
  cyan: "#00BCD4",
  yellow: "#F1C40F",
  kuning: "#F1C40F",
  orange: "#E67E22",
  jingga: "#E67E22",
  oren: "#E67E22",
  black: "#121212",
  hitam: "#121212",
  white: "#F5F6FA",
  putih: "#F5F6FA",
  gray: "#7F8C8D",
  grey: "#7F8C8D",
  abu: "#7F8C8D",
  gold: "#D4AF37",
  emas: "#D4AF37",
  navy: "#1B365D",
  brown: "#8B4513",
  coklat: "#8B4513",
  magenta: "#E91E63",
};

export const BUILTIN_PRESETS = [
  {
    id: "emerald-classic",
    name: "Emerald Classic",
    kind: "preset",
    themeId: "Emerald",
    description: "Tema Emerald kompatibilitas luas",
  },
  {
    id: "wa-green",
    name: "WhatsApp Green",
    kind: "preset",
    themeId: "WhatsApp-Green@Minimal",
    description: "Tema klasik hijau WhatsApp",
  },
  {
    id: "emerald",
    name: "Emerald",
    kind: "preset",
    themeId: "Emerald@Minimal",
    description: "Hijau zamrud minimalis",
  },
  {
    id: "emerald-tonal",
    name: "Emerald Tonal",
    kind: "preset",
    themeId: "Emerald@Tonal@Minimal",
    description: "Hijau zamrud dengan nuansa tonal",
  },
  {
    id: "default-blue",
    name: "Default Blue",
    kind: "preset",
    themeId: "Default-Blue@Minimal",
    description: "Biru standar minimalis",
  },
  {
    id: "blue-tonal",
    name: "Default Blue Tonal",
    kind: "preset",
    themeId: "Default-Blue@Tonal@Minimal",
    description: "Biru dengan nuansa tonal",
  },
  {
    id: "royal-blue",
    name: "Royal Blue",
    kind: "preset",
    themeId: "Royal-Blue@Minimal",
    description: "Biru royal elegan",
  },
  {
    id: "pink",
    name: "Pink",
    kind: "preset",
    themeId: "Pink@Minimal",
    description: "Merah muda minimalis",
  },
  {
    id: "red",
    name: "Red",
    kind: "preset",
    themeId: "Red@Minimal",
    description: "Merah cerah minimalis",
  },
  {
    id: "purple",
    name: "Tyrian Purple",
    kind: "preset",
    themeId: "Tyrian-Purple@Minimal",
    description: "Ungu mewah minimalis",
  },
];

export const BUILTIN_SOLID_COLORS = [
  { id: "solid-wagreen", name: "Solid WA Green", kind: "color", color: "#00A884", darkColor: "#005C4B", doodle: true, description: "Warna solid #00A884" },
  { id: "solid-blue", name: "Solid Blue", kind: "color", color: "#1E90FF", darkColor: "#0D47A1", doodle: true, description: "Warna solid #1E90FF" },
  { id: "solid-pink", name: "Solid Pink", kind: "color", color: "#FF69B4", darkColor: "#880E4F", doodle: true, description: "Warna solid #FF69B4" },
  { id: "solid-purple", name: "Solid Purple", kind: "color", color: "#9B59B6", darkColor: "#4A235A", doodle: true, description: "Warna solid #9B59B6" },
  { id: "solid-red", name: "Solid Red", kind: "color", color: "#E74C3C", darkColor: "#78281F", doodle: true, description: "Warna solid #E74C3C" },
  { id: "solid-green", name: "Solid Green", kind: "color", color: "#2ECC71", darkColor: "#145A32", doodle: true, description: "Warna solid #2ECC71" },
  { id: "solid-yellow", name: "Solid Yellow", kind: "color", color: "#F1C40F", darkColor: "#7D6608", doodle: true, description: "Warna solid #F1C40F" },
  { id: "solid-orange", name: "Solid Orange", kind: "color", color: "#E67E22", darkColor: "#784212", doodle: true, description: "Warna solid #E67E22" },
  { id: "solid-black", name: "Solid Black", kind: "color", color: "#121212", darkColor: "#0A0A0A", doodle: true, description: "Warna solid #121212" },
  { id: "solid-white", name: "Solid White", kind: "color", color: "#F5F6FA", darkColor: "#1E2229", doodle: true, description: "Warna solid #F5F6FA" },
];

export const BUILTIN_THEMES = [...BUILTIN_PRESETS, ...BUILTIN_SOLID_COLORS];
const VALID_PRESET_IDS = new Set(BUILTIN_PRESETS.map((theme) => theme.themeId.toLowerCase()));

export function isValidPresetThemeId(themeId) {
  return VALID_PRESET_IDS.has(String(themeId || "").trim().toLowerCase());
}

/**
 * Normalize a hex color or named color into `#RRGGBB` (or `#AARRGGBB`).
 * Returns `null` when invalid.
 */
export function normalizeHex(input) {
  const raw = String(input || "").trim();
  if (!raw) return null;
  const named = NAMED_COLORS[raw.toLowerCase()];
  if (named) return named;

  const clean = raw.replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const expanded = clean
      .split("")
      .map((c) => c + c)
      .join("")
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean) || /^[0-9a-fA-F]{8}$/.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  return null;
}

/**
 * Convert `#RRGGBB`, `#AARRGGBB`, named color, or number into unsigned 32-bit ARGB.
 */
export function toArgb(color) {
  if (typeof color === "number" && Number.isFinite(color)) {
    return color >>> 0;
  }
  const normalized = normalizeHex(color);
  if (!normalized) {
    throw new Error(`Format warna tidak valid: "${color}". Gunakan #RRGGBB, #AARRGGBB, atau nama warna.`);
  }
  const hex = normalized.slice(1);
  if (hex.length === 6) {
    return (0xff000000 | parseInt(hex, 16)) >>> 0;
  }
  return parseInt(hex, 16) >>> 0;
}

/** Compute a darker `#RRGGBB` variant for dark mode. */
export function darkenHex(color, factor = 0.35) {
  const hex = normalizeHex(color);
  if (!hex) return "#121212";
  const body = hex.length === 9 ? hex.slice(3) : hex.slice(1);
  const r = Math.max(0, Math.min(255, Math.round(parseInt(body.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(body.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(body.slice(4, 6), 16) * factor)));
  return (
    "#" +
    [r, g, b]
      .map((n) => n.toString(16).padStart(2, "0").toUpperCase())
      .join("")
  );
}

/* ─────────────────────────── protobuf runtime patch ─────────────────────────── */

function encodeDefaultWallpaper(d, w) {
  if (d.isDoodleEnabled != null) w.uint32(8).bool(Boolean(d.isDoodleEnabled));
  return w;
}

function encodeSolidColor(s, w) {
  // Fallback for Baileys builds without native ChatThemeSetting. Current
  // Baileys uses ARGB fixed32 fields; this encoder keeps the older string
  // representation available only for the runtime protobuf fallback.
  const light = s.colorLight ?? s.backgroundLight ?? s.backgroundLightArgb;
  const dark = s.colorDark ?? s.backgroundDark ?? s.backgroundDarkArgb ?? light;
  if (light != null) w.uint32(10).string(normalizeHex(light) || String(light));
  if (dark != null) w.uint32(18).string(normalizeHex(dark) || String(dark));
  if (s.isDoodleEnabled != null) w.uint32(24).bool(Boolean(s.isDoodleEnabled));
  if (s.doodleLightArgb != null) w.uint32(37).fixed32(toArgb(s.doodleLightArgb));
  if (s.doodleDarkArgb != null) w.uint32(45).fixed32(toArgb(s.doodleDarkArgb));
  return w;
}

function nativeSolidColorSchema() {
  const SolidColor = proto?.Message?.ChatSolidColorWallpaper;
  return Boolean(SolidColor?.prototype && Object.hasOwn(SolidColor.prototype, "backgroundLightArgb"));
}

function encodeStockImage(s, w) {
  if (s.stockImageID != null || s.stockImageId != null) {
    w.uint32(10).string(String(s.stockImageID ?? s.stockImageId));
  }
  if (s.dimLevel != null) w.uint32(21).float(Number(s.dimLevel));
  return w;
}

function encodeCustomImage(c, w) {
  if (c.directPath != null) w.uint32(10).string(String(c.directPath));
  if (c.mediaKey != null) w.uint32(18).bytes(c.mediaKey);
  const encSha = c.fileEncSHA256 ?? c.fileEncSha256;
  if (encSha != null) w.uint32(26).bytes(encSha);
  const sha = c.fileSHA256 ?? c.fileSha256;
  if (sha != null) w.uint32(34).bytes(sha);
  if (c.dimLevel != null) w.uint32(45).float(Number(c.dimLevel));
  return w;
}

function encodeAnimatedWallpaper(a, w) {
  if (a.animatedWallpaperID != null || a.animatedWallpaperId != null) {
    w.uint32(10).string(String(a.animatedWallpaperID ?? a.animatedWallpaperId));
  }
  if (a.dimLevel != null) w.uint32(21).float(Number(a.dimLevel));
  return w;
}

/**
 * Encode a `ChatThemeSetting` submessage onto an existing protobufjs `Writer`.
 * Field numbers match WhatsApp's `WAWebProtobufsE2E.ChatThemeSetting`.
 */
export function encodeChatThemeSetting(c, w) {
  const ts = c.settingTimestampMS ?? c.settingTimestampMs;
  if (ts != null) w.uint32(8).int64(ts);
  if (c.clearTheme != null) w.uint32(16).bool(Boolean(c.clearTheme));
  const schemeId = c.colorSchemeID ?? c.colorSchemeId;
  if (schemeId != null) w.uint32(26).string(String(schemeId));
  if (c.defaultWallpaper != null) {
    encodeDefaultWallpaper(c.defaultWallpaper, w.uint32(82).fork()).ldelim();
  }
  if (c.solidColor != null) {
    encodeSolidColor(c.solidColor, w.uint32(90).fork()).ldelim();
  }
  if (c.stockImage != null) {
    encodeStockImage(c.stockImage, w.uint32(98).fork()).ldelim();
  }
  if (c.customImage != null) {
    encodeCustomImage(c.customImage, w.uint32(106).fork()).ldelim();
  }
  if (c.animatedWallpaper != null) {
    encodeAnimatedWallpaper(c.animatedWallpaper, w.uint32(114).fork()).ldelim();
  }
  return w;
}

/**
 * Patch Baileys `proto.Message.ProtocolMessage` once so `type: 34` and
 * `chatThemeSetting` (field 30) survive `encodeWAMessage` / `relayMessage`.
 */
export function ensureChatThemeProtoPatched() {
  const ProtocolMessage = proto?.Message?.ProtocolMessage;
  if (!ProtocolMessage || ProtocolMessage[PATCHED_SYM]) return false;

  if (ProtocolMessage.Type) {
    ProtocolMessage.Type.CHAT_THEME_SETTING = 34;
    ProtocolMessage.Type[34] = "CHAT_THEME_SETTING";
  }

  // Some Baileys builds already contain the complete ChatThemeSetting schema.
  // Do not wrap those encoders: wrapping an encoder that already emits field
  // 30 duplicates the field and WhatsApp rejects the protocol message.
  const nativeEncoder = ProtocolMessage.encode.toString().includes("chatThemeSetting");

  if (!nativeEncoder) {
    const origEncode = ProtocolMessage.encode;
    ProtocolMessage.encode = function encodeWithChatTheme(m, w) {
      const writer = origEncode(m, w);
      if (m?.chatThemeSetting != null) encodeChatThemeSetting(m.chatThemeSetting, writer.uint32(242).fork()).ldelim();
      return writer;
    };
  }

  const origFromObject = ProtocolMessage.fromObject;
  if (typeof origFromObject === "function") {
    ProtocolMessage.fromObject = function fromObjectWithChatTheme(d) {
      const msg = origFromObject(d);
      if (d && d.chatThemeSetting != null) {
        msg.chatThemeSetting = d.chatThemeSetting;
      }
      return msg;
    };
  }

  // Native encoder is present in the installed WAProto file; this wrapper only
  // preserves the field while Baileys converts plain relay objects.
  ProtocolMessage[PATCHED_SYM] = true;
  return true;
}

ensureChatThemeProtoPatched();

/* ─────────────────────────── image prep & upload ─────────────────────────── */

function isJpeg(buf) {
  return Buffer.isBuffer(buf) && buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

/**
 * Normalize an image buffer to a JPEG <= 10 MB suitable for WhatsApp wallpaper.
 */
export async function normalizeWallpaperImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("Buffer gambar kosong.");
  }
  if (isJpeg(buffer) && buffer.length <= MAX_WALLPAPER_BYTES) {
    return buffer;
  }

  let sharpFn = null;
  try {
    sharpFn = (await import("sharp")).default;
  } catch {
    sharpFn = null;
  }

  if (!sharpFn) {
    if (buffer.length > MAX_WALLPAPER_BYTES) {
      throw new Error("Ukuran gambar melebihi 10 MB dan konverter gambar tidak tersedia.");
    }
    return buffer;
  }

  for (const quality of [88, 75, 60]) {
    const out = await sharpFn(buffer)
      .rotate()
      .resize(1920, 1920, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
    if (out.length <= MAX_WALLPAPER_BYTES) return out;
  }
  throw new Error("Ukuran gambar tetap melebihi 10 MB setelah kompresi.");
}

/**
 * Encrypt & upload a wallpaper image to WhatsApp's `/mms/chat-wallpaper-image/` endpoint.
 */
export async function uploadThemeWallpaper(sock, imageBuffer) {
  if (!sock || typeof sock.refreshMediaConn !== "function") {
    throw new Error("Socket belum siap (refreshMediaConn tidak tersedia).");
  }
  const normalized = await normalizeWallpaperImage(imageBuffer);
  const mediaKey = randomBytes(32);
  const keys = Buffer.from(
    hkdfSync("sha256", mediaKey, Buffer.alloc(32), "WhatsApp Chat Wallpaper Keys", 112),
  );
  const iv = keys.subarray(0, 16);
  const cipher = createCipheriv("aes-256-cbc", keys.subarray(16, 48), iv);
  const encrypted = Buffer.concat([cipher.update(normalized), cipher.final()]);
  const mac = createHmac("sha256", keys.subarray(48, 80))
    .update(iv)
    .update(encrypted)
    .digest()
    .subarray(0, 10);
  const body = Buffer.concat([encrypted, mac]);
  const fileSha256 = createHash("sha256").update(normalized).digest();
  const fileEncSha256 = createHash("sha256").update(body).digest();
  const token = fileEncSha256.toString("base64url");

  const conn = await sock.refreshMediaConn(true);
  const hosts = Array.isArray(conn?.hosts) ? conn.hosts : [];
  if (!hosts.length || !conn?.auth) {
    throw new Error("Gagal mendapatkan media connection dari WhatsApp.");
  }

  const ordered = [
    ...hosts.filter((h) => !h.isFallback),
    ...hosts.filter((h) => h.isFallback),
  ];

  let lastErr = null;
  for (const h of ordered) {
    const url = `https://${h.hostname}/mms/chat-wallpaper-image/${token}?auth=${encodeURIComponent(conn.auth)}&token=${token}`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body,
      });
      if (!res.ok) {
        lastErr = new Error(`Upload wallpaper gagal: HTTP ${res.status}`);
        continue;
      }
      const json = await res.json();
      const directPath = json.direct_path || json.directPath;
      if (!directPath) {
        lastErr = new Error("Respon upload tidak memuat direct_path");
        continue;
      }
      return { directPath, mediaKey, fileSha256, fileEncSha256 };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Upload wallpaper gagal.");
}

/* ─────────────────────────── apply chat theme ─────────────────────────── */

/**
 * Apply a theme / wallpaper / color / reset to a group or private chat.
 *
 * @param {object} sock
 * @param {string} targetJid
 * @param {object} opts
 *   - `clear`: boolean
 *   - `image` / `imagePath`: Buffer | string, plus optional `dim` (0..1) and `themeId`
 *   - `themeId`: string (`colorSchemeID`, e.g. `'Emerald@Minimal'`)
 *   - `color` / `darkColor` / `doodle`: solid color background (+ optional `themeId`)
 */
export async function applyChatTheme(sock, targetJid, opts = {}) {
  if (!sock || typeof sock.relayMessage !== "function") {
    throw new Error("Socket WhatsApp tidak tersedia.");
  }
  if (!targetJid) throw new Error("Target chat JID kosong.");

  ensureChatThemeProtoPatched();
  ensureBaileysChatThemePatch();
  if (!hasBaileysChatThemePatch()) {
    throw new Error("Dukungan chat theme Baileys belum aktif; restart bot lalu coba lagi.");
  }

  const {
    themeId,
    color,
    darkColor,
    doodle = false,
    image,
    imagePath,
    dim,
    clear = false,
  } = opts;

  if (themeId && !isValidPresetThemeId(themeId)) {
    throw new Error(`Preset tema tidak valid: "${themeId}". Gunakan .theme list.`);
  }

  const now = Date.now();
  let chatThemeSetting;

  if (clear) {
    chatThemeSetting = {
      settingTimestampMs: now,
      clearTheme: true,
    };
  } else if (image || imagePath) {
    const buf = image || fs.readFileSync(imagePath);
    const up = await uploadThemeWallpaper(sock, buf);
    const dimLevel = dim != null && Number.isFinite(Number(dim))
      ? Math.max(0, Math.min(1, Number(dim)))
      : undefined;
    chatThemeSetting = {
      settingTimestampMs: now,
      ...(themeId ? { colorSchemeId: themeId } : {}),
      customImage: {
        directPath: up.directPath,
        mediaKey: up.mediaKey,
        fileEncSha256: up.fileEncSha256,
        fileSha256: up.fileSha256,
        ...(dimLevel != null ? { dimLevel } : {}),
      },
    };
  } else if (color) {
    const lightColor = normalizeHex(color);
    const darkColorHex = normalizeHex(darkColor ?? color);
    if (!lightColor || !darkColorHex) throw new Error("Format warna tidak valid.");
    const solidColor = nativeSolidColorSchema()
      ? {
          backgroundLightArgb: toArgb(lightColor),
          backgroundDarkArgb: toArgb(darkColorHex),
          ...(doodle ? { isDoodleEnabled: true } : {}),
        }
      : {
          colorLight: lightColor,
          colorDark: darkColorHex,
          ...(doodle ? { isDoodleEnabled: true } : {}),
        };
    chatThemeSetting = {
      settingTimestampMs: now,
      ...(themeId ? { colorSchemeId: themeId } : {}),
      solidColor,
    };
  } else if (themeId) {
    chatThemeSetting = {
      settingTimestampMs: now,
      colorSchemeId: themeId,
    };
  } else {
    throw new Error("Opsi tema tidak lengkap (butuh themeId, color, image, atau clear).");
  }

  return sock.relayMessage(
    targetJid,
    { protocolMessage: { type: 34, chatThemeSetting } },
    { additionalAttributes: { type: "media" } },
  );
}

/* ─────────────────────────── custom theme storage ─────────────────────────── */

function getDbSafe() {
  try {
    return getDatabase();
  } catch {
    return null;
  }
}

export function getThemeAssetsDir() {
  const db = getDbSafe();
  const base = db?.dbPath || path.join(process.cwd(), "database");
  const dir = path.join(base, "theme-assets");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function slugifyThemeId(name) {
  const base = String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return base || `custom-${Date.now().toString(36)}`;
}

export function listCustomThemes() {
  const db = getDbSafe();
  if (!db) return [];
  const raw = db.setting("customThemes");
  if (!raw || typeof raw !== "object") return [];
  return Object.values(raw).sort((a, b) =>
    String(a.createdAt || "").localeCompare(String(b.createdAt || "")),
  );
}

export function getAllThemes() {
  return [...BUILTIN_THEMES, ...listCustomThemes()];
}

export function findTheme(query) {
  const q = String(query || "").trim();
  if (!q) return null;
  const all = getAllThemes();

  // 1-based numeric index (from `.theme list`)
  if (/^\d+$/.test(q)) {
    const idx = Number(q) - 1;
    if (idx >= 0 && idx < all.length) return all[idx];
  }

  const lower = q.toLowerCase();
  // Exact id / themeId / name
  const exact = all.find(
    (t) =>
      String(t.id).toLowerCase() === lower ||
      String(t.themeId || "").toLowerCase() === lower ||
      String(t.name).toLowerCase() === lower,
  );
  if (exact) return exact;

  // Prefix / substring match
  const partial = all.find(
    (t) =>
      String(t.id).toLowerCase().includes(lower) ||
      String(t.name).toLowerCase().includes(lower) ||
      String(t.themeId || "").toLowerCase().includes(lower),
  );
  return partial || null;
}

/**
 * Save a new custom theme (`kind: "color" | "image"`) to database and return it.
 */
export async function saveCustomTheme(data, imageBuffer = null) {
  const db = getDatabase();
  const existingMap = { ...(db.setting("customThemes") || {}) };
  const allIds = new Set([
    ...BUILTIN_THEMES.map((t) => t.id.toLowerCase()),
    ...Object.keys(existingMap).map((k) => k.toLowerCase()),
  ]);

  let id = slugifyThemeId(data.name);
  if (allIds.has(id)) {
    let n = 2;
    while (allIds.has(`${id}-${n}`)) n++;
    id = `${id}-${n}`;
  }

  const record = {
    id,
    name: String(data.name || id).trim().slice(0, 48),
    kind: data.kind === "image" ? "image" : "color",
    custom: true,
    createdBy: data.createdBy || "",
    createdAt: new Date().toISOString(),
  };

  if (data.themeId) {
    record.themeId = String(data.themeId);
  }

  if (record.kind === "image") {
    if (!Buffer.isBuffer(imageBuffer) || !imageBuffer.length) {
      throw new Error("Foto untuk tema custom tidak ditemukan.");
    }
    const normalized = await normalizeWallpaperImage(imageBuffer);
    const assetPath = path.join(getThemeAssetsDir(), `${id}.jpg`);
    fs.writeFileSync(assetPath, normalized);
    record.imagePath = assetPath;
    record.dim = data.dim != null ? Math.max(0, Math.min(1, Number(data.dim))) : 0.3;
    record.description = `Foto custom (dim ${record.dim})`;
  } else {
    const light = normalizeHex(data.color);
    if (!light) throw new Error("Warna light tidak valid.");
    const dark = data.darkColor ? normalizeHex(data.darkColor) || light : light;
    record.color = light;
    record.darkColor = dark;
    record.doodle = Boolean(data.doodle);
    record.description = `Warna ${light}${dark !== light ? ` / ${dark}` : ""}${record.doodle ? " • doodle" : ""}`;
  }

  existingMap[id] = record;
  db.setting("customThemes", existingMap);
  return record;
}

export function deleteCustomTheme(query) {
  const db = getDatabase();
  const map = { ...(db.setting("customThemes") || {}) };
  const list = Object.values(map);
  const q = String(query || "").trim().toLowerCase();
  if (!q) return null;

  // Support deleting by numeric index from `.theme list`
  const all = getAllThemes();
  let target = null;
  if (/^\d+$/.test(q)) {
    const idx = Number(q) - 1;
    if (idx >= 0 && idx < all.length && all[idx].custom) {
      target = all[idx];
    }
  }
  if (!target) {
    target =
      list.find((t) => t.id.toLowerCase() === q || t.name.toLowerCase() === q) ||
      list.find((t) => t.id.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
  }
  if (!target) return null;

  delete map[target.id];
  db.setting("customThemes", map);
  if (target.imagePath && fs.existsSync(target.imagePath)) {
    try {
      fs.unlinkSync(target.imagePath);
    } catch {
      /* ignore */
    }
  }
  return target;
}

/* ─────────────────────────── chat state & schedules ─────────────────────────── */

export function getChatThemeState(jid) {
  const db = getDbSafe();
  if (!db || !jid) return null;
  const map = db.setting("themeChatState") || {};
  return map[jid] || null;
}

export function setChatThemeState(jid, state) {
  const db = getDbSafe();
  if (!db || !jid) return;
  const map = { ...(db.setting("themeChatState") || {}) };
  map[jid] = { ...state, updatedAt: Date.now() };
  db.setting("themeChatState", map);
}

/** Parse duration strings like `30s`, `5m`, `1h`, `2d`, `10` (minutes). */
export function parseDurationMs(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return null;
  const m = /^(\d+(?:[.,]\d+)?)\s*(s|sec|detik|d|m|min|menit|h|hr|jam|j|hari|day)?$/.exec(s);
  if (!m) return null;
  const value = Number(m[1].replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = m[2] || "m"; // bare number defaults to minutes
  switch (unit) {
    case "s":
    case "sec":
    case "detik":
      return Math.round(value * 1000);
    case "m":
    case "min":
    case "menit":
      return Math.round(value * 60_000);
    case "h":
    case "hr":
    case "jam":
    case "j":
      return Math.round(value * 3_600_000);
    case "d":
    case "hari":
    case "day":
      return Math.round(value * 86_400_000);
    default:
      return null;
  }
}

export function formatDurationMs(ms) {
  const totalSec = Math.round(Number(ms || 0) / 1000);
  if (totalSec < 60) return `${totalSec} detik`;
  if (totalSec < 3600) {
    const mins = Math.round(totalSec / 60);
    return `${mins} menit`;
  }
  if (totalSec < 86400) {
    const hrs = +(totalSec / 3600).toFixed(1);
    return `${hrs} jam`;
  }
  const days = +(totalSec / 86400).toFixed(1);
  return `${days} hari`;
}

export function resolveScheduleThemes(pool = "preset", themeIds = null) {
  if (Array.isArray(themeIds) && themeIds.length > 0) {
    const resolved = themeIds.map((q) => findTheme(q)).filter(Boolean);
    if (resolved.length > 0) return resolved;
  }
  const custom = listCustomThemes();
  switch (String(pool || "preset").toLowerCase()) {
    case "color":
    case "warna":
    case "solid":
      return [...BUILTIN_SOLID_COLORS];
    case "custom":
      return custom;
    case "all":
    case "semua":
      return [...BUILTIN_THEMES, ...custom];
    case "preset":
    default:
      return [...BUILTIN_PRESETS];
  }
}

export function getThemeSchedule(jid) {
  const db = getDbSafe();
  if (!db || !jid) return null;
  const map = db.setting("themeSchedules") || {};
  return map[jid] || null;
}

export function setThemeSchedule(jid, cfg) {
  const db = getDatabase();
  const map = { ...(db.setting("themeSchedules") || {}) };
  map[jid] = {
    jid,
    active: true,
    intervalMs: cfg.intervalMs,
    pool: cfg.pool || "preset",
    themeIds: Array.isArray(cfg.themeIds) ? cfg.themeIds : null,
    index: Number(cfg.index) || 0,
    lastRunAt: cfg.lastRunAt ?? Date.now(),
    lastThemeName: cfg.lastThemeName || null,
    createdBy: cfg.createdBy || "",
    createdAt: cfg.createdAt || new Date().toISOString(),
  };
  db.setting("themeSchedules", map);
  return map[jid];
}

export function removeThemeSchedule(jid) {
  const db = getDatabase();
  const map = { ...(db.setting("themeSchedules") || {}) };
  if (!map[jid]) return false;
  delete map[jid];
  db.setting("themeSchedules", map);
  return true;
}

export function listThemeSchedules() {
  const db = getDbSafe();
  if (!db) return [];
  const map = db.setting("themeSchedules") || {};
  return Object.values(map).filter((s) => s && s.active);
}

/**
 * Called by `lib/scheduler.js` every 30s tick to rotate scheduled chat themes.
 */
export async function checkThemeSchedules(sock, now = Date.now()) {
  if (!sock || typeof sock.relayMessage !== "function") return 0;
  const db = getDbSafe();
  if (!db) return 0;

  const map = { ...(db.setting("themeSchedules") || {}) };
  let switched = 0;

  for (const [jid, sched] of Object.entries(map)) {
    if (!sched || !sched.active) continue;
    if (!sched.intervalMs || sched.intervalMs < MIN_SCHEDULE_INTERVAL_MS) continue;
    if (now - (sched.lastRunAt || 0) < sched.intervalMs) continue;

    const themes = resolveScheduleThemes(sched.pool, sched.themeIds);
    if (!themes.length) {
      map[jid] = { ...sched, lastRunAt: now };
      continue;
    }

    const idx = ((Number(sched.index) || 0) % themes.length + themes.length) % themes.length;
    const picked = themes[idx];
    const nextIdx = (idx + 1) % themes.length;

    // Advance timestamp before awaiting network so a transient error cannot hot-loop.
    map[jid] = {
      ...sched,
      lastRunAt: now,
      index: nextIdx,
      lastThemeName: picked.name,
    };
    db.setting("themeSchedules", map);

    try {
      await applyChatTheme(sock, jid, picked);
      setChatThemeState(jid, {
        themeId: picked.id,
        name: picked.name,
        kind: picked.kind,
      });
      switched++;
      logger.info(`[theme-scheduler] switched ${jid} → ${picked.name}`);
    } catch (error) {
      logger.warn(`[theme-scheduler] failed for ${jid} (${picked.name}): ${error.message}`);
    }
  }

  return switched;
}
