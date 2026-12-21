/**
 * VEA — call media library (`assets/audio`, `assets/video`).
 *
 * Files on disk are the catalogue: ids are 1-based positions in a stable
 * sort (audio first, then video, each alphabetical by filename). Adding a
 * file can therefore renumber later entries — `.media list` / `.call media`
 * always shows the current numbering, and names also resolve directly.
 */
import fs from "fs";
import path from "path";

export const AUDIO_EXTS = {
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".opus": "audio/opus",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
};

export const VIDEO_EXTS = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".3gp": "video/3gpp",
};

export const MAX_SAVED_MEDIA_BYTES = 50 * 1024 * 1024;

export function mediaDirs(override = {}) {
  return {
    audio: override.audio || path.join(process.cwd(), "assets", "audio"),
    video: override.video || path.join(process.cwd(), "assets", "video"),
  };
}

function scanDir(dir, kind, exts) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isFile() && exts[path.extname(d.name).toLowerCase()])
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => {
      const ext = path.extname(name).toLowerCase();
      const full = path.join(dir, name);
      let size = 0;
      try {
        size = fs.statSync(full).size;
      } catch {
        /* ignore */
      }
      return { kind, name, title: path.basename(name, ext), ext, path: full, size, mimetype: exts[ext] };
    });
}

/** All library entries with 1-based ids (audio first, then video). */
export function listMedia(override = {}) {
  const dirs = mediaDirs(override);
  const entries = [
    ...scanDir(dirs.audio, "audio", AUDIO_EXTS),
    ...scanDir(dirs.video, "video", VIDEO_EXTS),
  ];
  return entries.map((e, i) => ({ ...e, id: i + 1 }));
}

function normalizeName(v) {
  return String(v || "")
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Resolve by numeric id, exact filename/title, or partial name. */
export function findMedia(query, override = {}) {
  const q = String(query || "").trim();
  if (!q) return null;
  const entries = listMedia(override);
  if (/^\d+$/.test(q)) return entries[Number(q) - 1] || null;
  const exact = entries.find(
    (e) => e.name.toLowerCase() === q.toLowerCase() || normalizeName(e.title) === normalizeName(q),
  );
  if (exact) return exact;
  const needle = normalizeName(q);
  return entries.find((e) => normalizeName(e.title).includes(needle)) || null;
}

/**
 * Deliver a call to a target: a joinable WhatsApp call-link card, followed
 * by the library media file when one is given. Shared by `.call` (immediate)
 * and the call scheduler (deferred). Returns `{ link, sentMedia }`.
 */
export async function sendCallDelivery(sock, { targetJid, mode = "audio", entry = null } = {}) {
  let link = null;
  if (sock && typeof sock.createCallLink === "function") {
    try {
      const token = await sock.createCallLink(mode);
      link = token
        ? /^https?:\/\//i.test(String(token))
          ? String(token)
          : `https://call.whatsapp.com/${mode === "video" ? "video" : "voice"}/${token}`
        : null;
    } catch {
      link = null;
    }
  }
  if (link) {
    const card =
      `📞 *Panggilan WhatsApp ${mode === "video" ? "Video" : "Audio"}*\n\n` +
      `Ketuk untuk bergabung:\n${link}` +
      (entry ? `\n\n🎵 Media: ${entry.title}` : "");
    await sock.sendMessage(targetJid, { text: card });
  }
  let sentMedia = false;
  if (entry) {
    const buffer = fs.readFileSync(entry.path);
    if (entry.kind === "video") {
      await sock.sendMessage(targetJid, { video: buffer, mimetype: entry.mimetype, caption: entry.title });
    } else {
      await sock.sendMessage(targetJid, { audio: buffer, mimetype: entry.mimetype });
    }
    sentMedia = true;
  }
  return { link, sentMedia };
}

export function sanitizeMediaName(name) {
  const base = path.basename(String(name || "media")).replace(/\.[a-z0-9]+$/i, "");
  const clean = base
    .replace(/[^\w\- ]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return clean || "media";
}

/**
 * Save a buffer into the library. `kind` is "audio" | "video"; `ext` should
 * match the kind (falls back to the kind's default). Returns the new entry.
 */
export function saveMediaBuffer(buffer, { name, kind = "audio", ext } = {}, override = {}) {
  if (!buffer?.length) throw new Error("Buffer media kosong.");
  if (buffer.length > MAX_SAVED_MEDIA_BYTES) throw new Error("Media melebihi 50 MB.");
  const isVideo = kind === "video";
  const exts = isVideo ? VIDEO_EXTS : AUDIO_EXTS;
  const wanted = ext && exts[ext.toLowerCase()] ? ext.toLowerCase() : isVideo ? ".mp4" : ".mp3";
  const dirs = mediaDirs(override);
  const dir = isVideo ? dirs.video : dirs.audio;
  fs.mkdirSync(dir, { recursive: true });

  const stem = sanitizeMediaName(name || `media-${Date.now()}`);
  let fileName = `${stem}${wanted}`;
  let n = 2;
  while (fs.existsSync(path.join(dir, fileName))) fileName = `${stem}-${n++}${wanted}`;

  const full = path.join(dir, fileName);
  const tmp = `${full}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, buffer);
  fs.renameSync(tmp, full);
  return findMedia(fileName, override);
}
