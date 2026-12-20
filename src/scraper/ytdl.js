/**
 * VEA — YouTube downloader
 *
 * A small, provider-agnostic downloader used by `plugins/download/*`
 * (`.ytmp3`, `.ytmp4`, `.play`, `.playlagu`, `.ytdl`).
 *
 * Resolution order: (1) a local yt-dlp engine (binary in `tools/`, auto-
 * downloaded on first use, run with `--js-runtimes node`) — fresh googlevideo
 * URLs issued for this host's own IP; (2) a chain of public resolver APIs,
 * centralised in `PROVIDERS`, each normalised by its own parser. The public
 * chain is only a fallback: those services rename fields and break often
 * (e.g. the AIO backend now returns `result.formats[]` with `downloadUrl`,
 * and its media URLs are IP-locked to the provider's backend).
 *
 * Exports:
 *   default ytdl(url, type)          → { status, dl, title } | { status:false, mess }
 *   resolveAudio(url)                → { url, title, thumbnail, duration } | null
 *   resolveVideo(url, quality)       → { url, audioUrl, title, quality, … } | null
 *   resolveVideoQualities(url)       → { title, thumbnail, duration, qualities:[…] }
 *   searchYouTube(query, limit)      → [{ title, url, timestamp, thumbnail, author, views }]
 *   fallbackToMp3Buffer(source)      → Buffer (mp3)  — downloads + transcode when needed
 *   downloadBuffer(url)              → Buffer
 *   toPlayableVideoBuffer(video, audio) → Buffer (H.264/AAC faststart MP4)
 *   finalizeVideoBuffer(videoBuffer, audioBuffer) → Buffer (WhatsApp-ready MP4)
 *
 * Note: YouTube serves adaptive (DASH) streams where the video track has no
 * audio and may be VP9/AV1. `toPlayableVideoBuffer` muxes the audio back in,
 * transcodes to H.264 when needed and writes `+faststart` — otherwise WhatsApp
 * rejects the file as "something is wrong with the video file".
 */
import axios from "axios";
import fs from "fs";
import http from "http";
import https from "https";
import os from "os";
import path from "path";
import crypto from "crypto";
import { execFile } from "child_process";
import { fileURLToPath } from "url";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import ffmpeg from "fluent-ffmpeg";

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/** Default resolution ladder offered by `.ytdl`. */
export const VIDEO_QUALITIES = ["144", "240", "360", "480", "720", "1080"];

/**
 * Resolver endpoints. Each entry maps a URL + kind ("audio"|"video") to a
 * normalised `{ url, title, quality }` result through its own `parse` fn.
 * Order matters: the first provider that yields a playable URL wins.
 *
 * Providers may optionally expose `parseVideoQualities(data)` so a single
 * response can advertise every resolution it carries (used by `.ytdl`).
 */
const PROVIDERS = [
  {
    /* Primary: All-In-One downloader. Returns the full format ladder with
       proxied, directly-downloadable URLs — reliable across most videos. */
    name: "izuka-aio",
    audio: (u) => `https://my.izuka-api.xyz/api/downloader/aio-v2?url=${encodeURIComponent(u)}`,
    video: (u) => `https://my.izuka-api.xyz/api/downloader/aio-v2?url=${encodeURIComponent(u)}`,
    ok: (d) => d?.status === true && !!d?.result,
    parseAudio: (d) => {
      const a = pickAudioFormat(d?.result);
      if (!a) return null;
      return {
        url: a.url,
        title: d?.result?.title,
        thumbnail: d?.result?.thumbnail || d?.result?.thumbnailUrl,
        duration: d?.result?.duration || d?.result?.durationLabel,
      };
    },
    parseVideo: (d, wanted) => {
      const v = pickVideoFormat(d?.result, wanted);
      if (!v) return null;
      return {
        url: v.url,
        audioUrl: pickAudioFormat(d?.result)?.url || null,
        title: d?.result?.title,
        thumbnail: d?.result?.thumbnail || d?.result?.thumbnailUrl,
        duration: d?.result?.duration || d?.result?.durationLabel,
        quality: resolutionLabel(v.quality),
      };
    },
    parseVideoQualities: (d) => {
      const vids = videoEntries(d?.result).filter(
        (v) => v?.url && !v.is_hls && resolutionLabel(v?.quality),
      );
      /* Only advertise MP4/H.264 resolutions — WebM/VP9 tracks are rejected by
         WhatsApp and are only used as a transcoded fallback, never offered. */
      const mp4 = vids.filter((v) => /mp4/i.test(String(v.format || "")));
      const pool = mp4.length ? mp4 : vids;
      return [...new Set(pool.map((v) => resolutionLabel(v.quality)).filter(Boolean))];
    },
  },
  {
    /* Secondary video: direct mp4 endpoint (older backend, often unavailable). */
    name: "izuka",
    audio: (u) => `https://my.izuka-api.xyz/api/downloader/ytmp3?url=${encodeURIComponent(u)}`,
    video: (u, q) =>
      `https://my.izuka-api.xyz/api/downloader/ytmp4?url=${encodeURIComponent(u)}` + (q ? `&quality=${q}` : ""),
    parseAudio: (d) => ({
      url: d?.result?.download_url || d?.result?.download,
      title: d?.result?.title,
    }),
    parseVideo: (d, wanted) => {
      /* Newer shape: result.data.medias[] ({url, quality:"720p", format, locked}).
         Entries with url=null are locked placeholders and are skipped. */
      const medias = d?.result?.data?.medias;
      if (Array.isArray(medias)) {
        const usable = medias
          .filter((m) => m?.url)
          .map((m) => ({ url: m.url, quality: resolutionLabel(m.quality), format: m.format || "" }))
          .filter((m) => m.quality)
          .sort((a, b) => Number(a.quality) - Number(b.quality));
        const want = Number(String(wanted || "").replace(/\D/g, ""));
        const v = want ? usable.find((x) => Number(x.quality) >= want) || usable[usable.length - 1] : usable[usable.length - 1];
        if (!v) return null;
        return {
          url: v.url,
          title: d?.result?.data?.title,
          thumbnail: d?.result?.data?.imageUrl,
          duration: d?.result?.data?.duration,
          quality: v.quality,
        };
      }
      return {
        url: d?.result?.video_normal || d?.result?.video,
        title: d?.result?.title,
        thumbnail: d?.result?.thumb,
        duration: d?.result?.duration,
      };
    },
    ok: (d) => d?.status === true,
  },
  {
    /* Audio-only: `type=audio` variant of the yt-dl endpoint. */
    name: "izuka-ytdl",
    audio: (u) => `https://my.izuka-api.xyz/api/downloader/yt-dl?type=audio&url=${encodeURIComponent(u)}`,
    video: null,
    parseAudio: (d) => ({
      url: d?.result?.downloadUrl || d?.result?.url,
      title: d?.result?.title,
      thumbnail: d?.result?.thumbnail,
      duration: d?.result?.duration,
    }),
    ok: (d) => d?.status === true,
  },
  {
    name: "faa",
    audio: (u) => `https://api-faa.my.id/faa/ytmp3?url=${encodeURIComponent(u)}`,
    video: null,
    parseAudio: (d) => ({
      url: d?.result?.mp3,
      title: d?.result?.title,
      thumbnail: d?.result?.thumbnail,
      duration: d?.result?.duration,
    }),
    ok: (d) => d?.status === true,
  },
];

/* ─────────────────────── format selection helpers ─────────────────────── */

/**
 * "1280x720" → "720", "720p" → "720", "720" → "720";
 * returns null for non-dimension labels (e.g. "130kbps", "High Quality 320kbps").
 */
export function resolutionLabel(quality) {
  const text = String(quality || "").trim();
  const dim = /^(\d{2,4})x(\d{2,4})$/.exec(text);
  if (dim) return dim[2];
  const p = /^(\d{3,4})p$/i.exec(text);
  if (p) return p[1];
  return /^\d{3,4}$/.test(text) ? text : null;
}

function resolutionHeight(quality) {
  const label = resolutionLabel(quality);
  return label ? Number(label) : 0;
}

/**
 * Pick the best progressive video format from an AIO result.
 *
 * WhatsApp only plays H.264 (AVC) inside an MP4 container, so MP4 entries are
 * strongly preferred and WebM/VP9 entries are used only as a last resort (the
 * caller then transcodes them). Without `wanted`, the highest resolution wins;
 * with it, the smallest format that still meets the request (falling back to
 * the highest available). HLS-only entries are skipped.
 */
/**
 * Normalise the AIO provider's format list. The current API returns
 * `result.formats[]` ({kind, quality:"720p", ext, downloadUrl}); older
 * responses used `result.videos[]`/`result.audios[]` ({url, quality:"1280x720",
 * format}). Both are mapped to `{url, quality, format, kind, is_hls}` here —
 * the legacy arrays are passed through by videoEntries/audioEntries below.
 */
export function normalizedFormats(result) {
  if (!Array.isArray(result?.formats)) return [];
  return result.formats
    .map((f) => ({
      url: f?.downloadUrl || f?.dl || f?.url || null,
      quality: f?.quality,
      format: f?.ext || f?.format || f?.label || "",
      kind: f?.kind || null,
      is_hls: !!f?.is_hls,
    }))
    .filter((f) => f.url);
}

function videoEntries(result) {
  const fromFormats = normalizedFormats(result).filter((f) => f.kind === "video");
  if (fromFormats.length) return fromFormats;
  return (result?.videos || []).filter((v) => v?.url);
}

function audioEntries(result) {
  const fromFormats = normalizedFormats(result).filter((f) => f.kind === "audio");
  if (fromFormats.length) return fromFormats;
  return (result?.audios || []).filter((a) => a?.url);
}

function pickVideoFormat(result, wanted) {
  const usable = videoEntries(result).filter((v) => v?.url && resolutionLabel(v.quality) && !v.is_hls);
  if (!usable.length) return null;

  const isMp4 = (v) => /mp4/i.test(String(v.format || ""));
  const mp4 = usable.filter(isMp4);
  const pool = mp4.length ? mp4 : usable;

  const sorted = [...pool].sort((a, b) => {
    const byHeight = resolutionHeight(a.quality) - resolutionHeight(b.quality);
    if (byHeight !== 0) return byHeight;
    return (isMp4(a) ? 1 : 0) - (isMp4(b) ? 1 : 0);
  });
  const want = Number(String(wanted || "").replace(/\D/g, ""));
  if (!want) return sorted[sorted.length - 1];
  return sorted.find((v) => resolutionHeight(v.quality) >= want) || sorted[sorted.length - 1];
}

/** Pick an audio format, preferring an ffmpeg-friendly container. */
function pickAudioFormat(result) {
  const list = audioEntries(result);
  if (!list.length) return null;
  return list.find((a) => /mp4|m4a|aac|mp3/i.test(String(a.format || ""))) || list[0];
}

/* ─────────────────────────── url helpers ─────────────────────────── */

const YT_URL_RE =
  /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)[\w-]{6,}/i;

/** True for any YouTube watch/short/live URL. */
export function isYouTubeUrl(value) {
  return typeof value === "string" && YT_URL_RE.test(value.trim());
}

/** Extract the 11-char video id from a YouTube URL, or `null`. */
export function extractVideoId(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const patterns = [
    /(?:v=)([\w-]{11})/,
    /youtu\.be\/([\w-]{11})/,
    /youtube\.com\/shorts\/([\w-]{11})/,
    /youtube\.com\/embed\/([\w-]{11})/,
    /youtube\.com\/live\/([\w-]{11})/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[1];
  }
  return null;
}

/** Normalise any YouTube URL to `https://www.youtube.com/watch?v=<id>`. */
export function normalizeYouTubeUrl(value) {
  const id = extractVideoId(value);
  if (!id) return typeof value === "string" ? value.trim() : "";
  return `https://www.youtube.com/watch?v=${id}`;
}

/* ─────────────────────────── networking ─────────────────────────── */

/**
 * googlevideo URLs are bound to the IP they were issued for (the `ip` query
 * param). On dual-stack hosts Node may pick the other address family for the
 * download and get a 403 — force the family the URL was issued for.
 */
export function googleVideoAddressFamily(url) {
  try {
    const ip = new URL(String(url)).searchParams.get("ip");
    if (!ip) return undefined;
    return ip.includes(":") ? 6 : 4;
  } catch {
    return undefined;
  }
}

const ipv4HttpAgent = new http.Agent({ family: 4 });
const ipv4HttpsAgent = new https.Agent({ family: 4 });
const ipv6HttpAgent = new http.Agent({ family: 6 });
const ipv6HttpsAgent = new https.Agent({ family: 6 });

/** Download any URL to a Buffer (bounded by `maxBytes`). */
export async function downloadBuffer(
  url,
  { timeout = 120000, maxBytes = 300 * 1024 * 1024, attempts = 3 } = {},
) {
  const ytTrack = ytDlpTrackMap.get(url);
  if (ytTrack) {
    return ytDlpDownloadFormat(ytTrack.info, ytTrack.formatId, { timeout, maxBytes });
  }
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const family = googleVideoAddressFamily(url);
      const agents =
        family === 6
          ? { httpAgent: ipv6HttpAgent, httpsAgent: ipv6HttpsAgent }
          : family === 4
            ? { httpAgent: ipv4HttpAgent, httpsAgent: ipv4HttpsAgent }
            : {};
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout,
        maxContentLength: maxBytes,
        maxBodyLength: maxBytes,
        ...agents,
        headers: { "User-Agent": UA, Accept: "*/*" },
      });
      const type = String(res.headers["content-type"] || "").toLowerCase();
      if (type.includes("text/html") || type.includes("application/json")) {
        throw new Error("URL download tidak mengembalikan media");
      }
      return Buffer.from(res.data);
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(750 * attempt);
    }
  }
  throw lastError;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * GET a JSON endpoint with a couple of retries. Resolver APIs are flaky
 * (they time out or return 5xx in bursts), and a single transient failure must
 * not make `.ytdl` report "unduhan gagal".
 */
async function fetchJson(url, { timeout = 60000, attempts = 3 } = {}) {
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const res = await axios.get(url, {
        timeout,
        headers: { "User-Agent": UA, Accept: "application/json, text/plain, */*" },
        validateStatus: () => true,
      });
      if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (typeof res.data === "string") {
        try {
          return JSON.parse(res.data);
        } catch {
          return null;
        }
      }
      return res.data;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(750 * attempt);
    }
  }
  throw lastError;
}

/* ─────────────────────────── local yt-dlp engine ───────────────────────────
 * Primary resolver: run yt-dlp on the bot host itself. The public resolver
 * APIs keep breaking (the AIO backend changed its response shape, and its new
 * media URLs are IP-locked to the provider's own backend), while yt-dlp with
 * the Node JS runtime extracts fresh googlevideo URLs from this host's IP —
 * the same IP/profile the download then happens from. The binary is looked
 * up via `YTDLP_PATH` (authoritative when set), `tools/`, then PATH, and is
 * auto-downloaded once into `tools/` when missing. Current yt-dlp needs a JS
 * runtime for YouTube's challenges, hence `--js-runtimes node` (the bot host
 * always has Node).
 */

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const YTDLP_TOOLS_DIR = path.join(REPO_ROOT, "tools");
const YTDLP_ASSETS = { linux: "yt-dlp_linux", darwin: "yt-dlp_macos", win32: "yt-dlp.exe" };
const YTDLP_INFO_TTL_MS = 120000;
let ytDlpResolved; // string | null | undefined
let ytDlpEnsurePromise = null;
const ytDlpInfoCache = new Map(); // url -> { at, info }
/** Maps extracted yt-dlp format URLs to `{ info, formatId }` so downloads go
 *  through yt-dlp itself (respecting YouTube's per-client sleep & Range rules). */
const ytDlpTrackMap = new Map();

function registerYtDlpTrack(url, info, formatId) {
  if (!url || !info || !formatId) return;
  ytDlpTrackMap.set(url, { info, formatId: String(formatId) });
  if (ytDlpTrackMap.size > 200) {
    const oldest = ytDlpTrackMap.keys().next().value;
    if (oldest) ytDlpTrackMap.delete(oldest);
  }
}

async function ytDlpDownloadFormat(
  info,
  formatSpec,
  { timeout = 180000, maxBytes = 300 * 1024 * 1024, mergeMp4 = false } = {},
) {
  const bin = await ensureYtDlp();
  if (!bin) throw new Error("yt-dlp tidak tersedia");
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "vea-ytdlp-"));
  const infoPath = path.join(dir, "info.json");
  try {
    await fs.promises.writeFile(infoPath, JSON.stringify(info));
    const args = [
      "--load-info-json",
      infoPath,
      "--no-playlist",
      "-f",
      String(formatSpec),
      "--max-filesize",
      String(maxBytes),
      ...(mergeMp4 ? ["--ffmpeg-location", ffmpegInstaller.path, "--merge-output-format", "mp4"] : []),
      "-o",
      path.join(dir, "media.%(ext)s"),
    ];
    await new Promise((resolve, reject) => {
      execFile(bin, args, { timeout, maxBuffer: 4 * 1024 * 1024 }, (err, so, se) => {
        if (err) reject(new Error(String(se || "").trim() || err.message));
        else resolve(so);
      });
    });
    const entries = await fs.promises.readdir(dir);
    const outFile = entries.find(
      (name) => name.startsWith("media.") && !name.endsWith(".part") && !name.endsWith(".ytdl"),
    );
    if (!outFile) throw new Error("Gagal mengunduh media (melebihi batas ukuran atau format kosong)");
    const full = path.join(dir, outFile);
    const stat = await fs.promises.stat(full);
    if (stat.size > maxBytes) throw new Error(`Ukuran media melebihi batas (${stat.size} bytes)`);
    return await fs.promises.readFile(full);
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

function ytDlpAssetName() {
  return YTDLP_ASSETS[process.platform] || "yt-dlp_linux";
}

function findYtDlpSync() {
  const override = String(process.env.YTDLP_PATH || "").trim();
  if (override) return fs.existsSync(override) ? override : null;
  const names = [...new Set(["yt-dlp", ytDlpAssetName(), ...(process.platform === "win32" ? ["yt-dlp.exe"] : [])])];
  for (const name of names) {
    const p = path.join(YTDLP_TOOLS_DIR, name);
    if (fs.existsSync(p)) return p;
  }
  for (const dir of String(process.env.PATH || "").split(path.delimiter)) {
    if (!dir) continue;
    for (const name of names) {
      const p = path.join(dir, name);
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}

/**
 * Locate yt-dlp, downloading it into `tools/` on first use when missing.
 * A set-but-missing `YTDLP_PATH` disables the local engine (no download) —
 * tests use that to exercise the public-provider chain deterministically.
 * @returns {Promise<string|null>}
 */
export async function ensureYtDlp() {
  if (ytDlpResolved !== undefined) return ytDlpResolved;
  const override = String(process.env.YTDLP_PATH || "").trim();
  const found = findYtDlpSync();
  if (found || override) {
    ytDlpResolved = found;
    return found;
  }
  if (!ytDlpEnsurePromise) {
    ytDlpEnsurePromise = (async () => {
      const asset = ytDlpAssetName();
      const dest = path.join(YTDLP_TOOLS_DIR, asset);
      const tmp = `${dest}.download-${crypto.randomBytes(4).toString("hex")}`;
      try {
        await fs.promises.mkdir(YTDLP_TOOLS_DIR, { recursive: true });
        const res = await axios.get(`https://github.com/yt-dlp/yt-dlp/releases/latest/download/${asset}`, {
          responseType: "arraybuffer",
          timeout: 300000,
          maxRedirects: 5,
        });
        await fs.promises.writeFile(tmp, Buffer.from(res.data));
        if (process.platform !== "win32") await fs.promises.chmod(tmp, 0o755).catch(() => {});
        await fs.promises.rename(tmp, dest);
        console.log(`[ytdl] yt-dlp diunduh ke ${dest}`);
        ytDlpResolved = dest;
        return dest;
      } catch (error) {
        console.warn(`[ytdl] gagal mengunduh yt-dlp: ${error.message}`);
        await fs.promises.unlink(tmp).catch(() => {});
        ytDlpResolved = null;
        return null;
      } finally {
        ytDlpEnsurePromise = null;
      }
    })();
  }
  return ytDlpEnsurePromise;
}

function formatDuration(sec) {
  const s = Math.round(Number(sec));
  if (!Number.isFinite(s) || s < 0) return null;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${m}:${String(ss).padStart(2, "0")}`;
}

async function ytDlpInfo(url) {
  const bin = await ensureYtDlp();
  if (!bin) return null;
  const hit = ytDlpInfoCache.get(url);
  if (hit && Date.now() - hit.at < YTDLP_INFO_TTL_MS) return hit.info;
  const stdout = await new Promise((resolve, reject) => {
    execFile(
      bin,
      ["--js-runtimes", "node", "--no-playlist", "--dump-json", url],
      { timeout: 120000, maxBuffer: 32 * 1024 * 1024 },
      (err, so, se) => (err ? reject(new Error(String(se || "").trim() || err.message)) : resolve(so)),
    );
  });
  const text = String(stdout).trim();
  let info = null;
  try {
    info = JSON.parse(text);
  } catch {
    info = JSON.parse(text.split("\n").filter(Boolean).pop());
  }
  ytDlpInfoCache.set(url, { at: Date.now(), info });
  if (ytDlpInfoCache.size > 50) {
    const oldest = [...ytDlpInfoCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) ytDlpInfoCache.delete(oldest[0]);
  }
  return info;
}

function isHlsYtDlpFormat(f) {
  const proto = String(f?.protocol || "");
  const url = String(f?.url || "");
  return /m3u8/i.test(proto) || /hls_playlist|\.m3u8(?:\?|$)/i.test(url);
}

/** Best audio-only format (prefer direct m4a/mp4, then highest bitrate); else lowest progressive. */
export function ytDlpPickAudioFormat(formats) {
  const list = (Array.isArray(formats) ? formats : []).filter((f) => f?.url && !isHlsYtDlpFormat(f));
  const only = list.filter((f) => f.acodec && f.acodec !== "none" && (!f.vcodec || f.vcodec === "none"));
  if (only.length) {
    const pref = (f) => (/m4a|mp4/i.test(f.ext || "") ? 0 : /webm/i.test(f.ext || "") ? 1 : 2);
    return [...only].sort((a, b) => pref(a) - pref(b) || (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0))[0];
  }
  const prog = list.filter((f) => f.acodec && f.acodec !== "none" && f.vcodec && f.vcodec !== "none");
  return prog.sort((a, b) => (a.height || 0) - (b.height || 0))[0] || null;
}

/**
 * Pick a direct-download video format from yt-dlp's format list.
 *
 * - Ignores HLS (`m3u8_native`) playlists so `downloadBuffer` gets real media bytes.
 * - Strongly prefers H.264/MP4 (`avc` + `mp4`) so `finalizeVideoBuffer` can
 *   stream-copy the video track without slow CPU re-encoding.
 * - When `wanted` is given (e.g. "720", "360", "240"), honours the requested
 *   height (smallest >= `wanted`, else highest), preferring a progressive track
 *   at the same height when one exists, and otherwise pairing an adaptive track
 *   with `ytDlpPickAudioFormat` so `finalizeVideoBuffer` muxes them.
 * - When `wanted` is omitted, prefers progressive MP4 (fast, single fetch), else
 *   best adaptive MP4.
 */
export function ytDlpPickVideoFormat(formats, wanted) {
  const list = (Array.isArray(formats) ? formats : []).filter((f) => f?.url && !isHlsYtDlpFormat(f));
  const vids = list.filter((f) => f.vcodec && f.vcodec !== "none" && f.height);
  if (!vids.length) return null;

  const isProg = (f) => !!(f.acodec && f.acodec !== "none");
  const isAvcMp4 = (f) => /mp4/i.test(f.ext || "") && /^avc/i.test(f.vcodec || "");
  const isMp4 = (f) => /mp4/i.test(f.ext || "");
  const want = Number(String(wanted || "").replace(/\D/g, ""));

  if (!want) {
    const prog = vids.filter(isProg);
    let pool = prog.length ? prog : vids;
    const avc = pool.filter(isAvcMp4);
    const mp4 = pool.filter(isMp4);
    if (avc.length) pool = avc;
    else if (mp4.length) pool = mp4;
    const sorted = [...pool].sort((a, b) => a.height - b.height || (b.tbr || 0) - (a.tbr || 0));
    const video = sorted[sorted.length - 1];
    return { video, audioFormat: isProg(video) ? null : ytDlpPickAudioFormat(list) };
  }

  const avc = vids.filter(isAvcMp4);
  const mp4 = vids.filter(isMp4);
  const pool = avc.length ? avc : mp4.length ? mp4 : vids;

  // Sort by height asc, then progressive first, then highest bitrate.
  const sorted = [...pool].sort(
    (a, b) => a.height - b.height || (isProg(b) ? 1 : 0) - (isProg(a) ? 1 : 0) || (b.tbr || 0) - (a.tbr || 0),
  );
  const video = sorted.find((f) => f.height >= want) || sorted[sorted.length - 1];
  return { video, audioFormat: isProg(video) ? null : ytDlpPickAudioFormat(list) };
}

async function resolveViaYtDlp(url, kind, wanted) {
  const info = await ytDlpInfo(url).catch(() => null);
  if (!info) return null;
  const meta = {
    title: info.title,
    thumbnail: info.thumbnail,
    duration: formatDuration(info.duration) || info.duration_string || null,
  };
  if (kind === "audio") {
    const a = ytDlpPickAudioFormat(info.formats);
    if (!a) return null;
    registerYtDlpTrack(a.url, info, a.format_id);
    return { url: a.url, ...meta };
  }
  const picked = ytDlpPickVideoFormat(info.formats, wanted);
  if (!picked?.video) return null;
  registerYtDlpTrack(picked.video.url, info, picked.video.format_id);
  if (picked.audioFormat) registerYtDlpTrack(picked.audioFormat.url, info, picked.audioFormat.format_id);
  return {
    url: picked.video.url,
    audioUrl: picked.audioFormat?.url || null,
    quality: String(picked.video.height),
    ...meta,
  };
}

async function ytDlpQualities(url) {
  const info = await ytDlpInfo(url).catch(() => null);
  if (!info) return null;
  const all = [
    ...new Set(
      (info.formats || [])
        .filter((f) => f?.url && f.vcodec && f.vcodec !== "none" && f.height && !isHlsYtDlpFormat(f))
        .map((f) => String(f.height))
        .filter((h) => Number(h) <= 1080),
    ),
  ].sort((a, b) => Number(a) - Number(b));
  /* yt-dlp also lists storyboard/image formats (27p, 45p, 90p…) — only offer
     the standard ladder the picker/step-down logic understands. */
  const standard = all.filter((h) => VIDEO_QUALITIES.includes(h));
  const heights = standard.length ? standard : all.filter((h) => Number(h) >= 144);
  if (!heights.length) return null;
  return {
    title: info.title,
    thumbnail: info.thumbnail,
    duration: formatDuration(info.duration) || info.duration_string || null,
    qualities: heights,
  };
}

/* ─────────────────────────── resolvers ─────────────────────────── */

/**
 * Resolve an audio (mp3) download URL for a YouTube video.
 * @returns {Promise<{url:string,title?:string,thumbnail?:string,duration?:string}|null>}
 */
export async function resolveAudio(url) {
  const target = normalizeYouTubeUrl(url);
  try {
    const local = await resolveViaYtDlp(target, "audio");
    if (local?.url) return local;
  } catch {
    /* yt-dlp unavailable/failed — public providers below */
  }
  for (const provider of PROVIDERS) {
    if (!provider.audio) continue;
    try {
      const data = await fetchJson(provider.audio(target));
      if (provider.ok(data)) {
        const parsed = provider.parseAudio(data);
        if (parsed?.url) return parsed;
      }
    } catch {
      /* try next provider */
    }
  }
  return null;
}

/**
 * Resolve a video (mp4) download URL for a YouTube video.
 * @param {string} url
 * @param {string|number|null} quality preferred resolution label ("360", 720…)
 * @returns {Promise<{url:string,title?:string,quality?:string,thumbnail?:string,duration?:string}|null>}
 */
export async function resolveVideo(url, quality = null) {
  const target = normalizeYouTubeUrl(url);
  const wanted = quality ? String(quality).replace(/p$/i, "") : null;
  try {
    const local = await resolveViaYtDlp(target, "video", wanted);
    if (local?.url) return local;
  } catch {
    /* yt-dlp unavailable/failed — public providers below */
  }
  for (const provider of PROVIDERS) {
    if (!provider.video) continue;
    try {
      const data = await fetchJson(provider.video(target, wanted));
      if (provider.ok(data)) {
        const parsed = provider.parseVideo(data, wanted);
        if (parsed?.url) return { ...parsed, quality: parsed.quality || wanted || null };
      }
    } catch {
      /* try next provider */
    }
  }
  return null;
}

/**
 * Best-effort metadata + available resolutions for `.ytdl`.
 * Resolutions are reported from the provider's `itag` when detectable, else the
 * default ladder is advertised (the provider returns the closest match).
 */
export async function resolveVideoQualities(url) {
  const target = normalizeYouTubeUrl(url);
  try {
    const local = await ytDlpQualities(target);
    if (local) return local;
  } catch {
    /* fall through to the public providers */
  }
  let meta = { title: null, thumbnail: null, duration: null };
  const available = new Set();

  for (const provider of PROVIDERS) {
    if (!provider.video) continue;
    try {
      const data = await fetchJson(provider.video(target, null));
      if (!provider.ok(data)) continue;
      const parsed = provider.parseVideo(data, null);
      if (!parsed?.url) continue;
      meta = {
        title: parsed.title || meta.title,
        thumbnail: parsed.thumbnail || meta.thumbnail,
        duration: parsed.duration || meta.duration,
      };
      /* Prefer the provider's own ladder (e.g. AIO lists every resolution). */
      const reported = provider.parseVideoQualities?.(data) || [];
      for (const label of reported) available.add(label);
      if (!available.size) {
        const itag = (parsed.url.match(/[?&]itag=(\d+)/) || [])[1];
        const label = ITAG_LABEL[itag];
        if (label) available.add(label);
      }
      break;
    } catch {
      /* try next */
    }
  }

  const qualities = available.size ? [...available].sort((a, b) => Number(a) - Number(b)) : [...VIDEO_QUALITIES];
  return { ...meta, qualities };
}

/** Common progressive itag → resolution label. */
const ITAG_LABEL = {
  17: "144",
  18: "360",
  22: "720",
  59: "480",
  78: "480",
  133: "240",
  134: "360",
  135: "480",
  136: "720",
  137: "1080",
  160: "144",
  242: "240",
  243: "360",
  244: "480",
  247: "720",
  248: "1080",
};

/* ─────────────────────────── search ─────────────────────────── */

/**
 * Search YouTube via `yt-search`.
 * @returns {Promise<Array<{title:string,url:string,timestamp:string,thumbnail:string,author:string,views:number}>>}
 */
export async function searchYouTube(query, limit = 1) {
  const yts = (await import("yt-search")).default;
  const result = await yts(query);
  const videos = Array.isArray(result?.videos) ? result.videos : [];
  return videos.slice(0, Math.max(1, limit)).map((v) => ({
    title: v.title,
    url: v.url,
    timestamp: v.timestamp,
    thumbnail: v.thumbnail,
    author: v.author?.name || v.author || "",
    views: v.views || 0,
  }));
}

/** Convenience: resolve a search query or URL into a canonical watch URL. */
export async function resolveQueryToUrl(query) {
  const text = String(query || "").trim();
  if (isYouTubeUrl(text)) return normalizeYouTubeUrl(text);
  const [first] = await searchYouTube(text, 1);
  if (!first) return null;
  return normalizeYouTubeUrl(first.url);
}

/* ─────────────────────────── transcode ─────────────────────────── */

function looksLikeMp3(buffer) {
  if (!buffer || buffer.length < 4) return false;
  if (buffer.slice(0, 3).toString("latin1") === "ID3") return true;
  // MPEG audio frame sync (0xFFE0 mask).
  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
}

/**
 * Convert any media buffer/URL into an mp3 Buffer using the bundled ffmpeg.
 * Already-mp3 input is returned untouched.
 * @param {Buffer|string} source
 * @returns {Promise<Buffer>}
 */
export async function fallbackToMp3Buffer(source) {
  const buffer = Buffer.isBuffer(source) ? source : await downloadBuffer(source);
  if (looksLikeMp3(buffer)) return buffer;

  const id = crypto.randomBytes(8).toString("hex");
  const inPath = path.join(os.tmpdir(), `vea-ytdl-${id}.src`);
  const outPath = path.join(os.tmpdir(), `vea-ytdl-${id}.mp3`);

  await fs.promises.writeFile(inPath, buffer);
  try {
    await new Promise((resolve, reject) => {
      ffmpeg(inPath)
        .noVideo()
        .audioCodec("libmp3lame")
        .audioBitrate(192)
        .format("mp3")
        .on("error", reject)
        .on("end", resolve)
        .save(outPath);
    });
    return await fs.promises.readFile(outPath);
  } finally {
    fs.promises.unlink(inPath).catch(() => {});
    fs.promises.unlink(outPath).catch(() => {});
  }
}

/**
 * Probe a media file with ffprobe.
 * @returns {Promise<{videoCodec: string|null, hasAudio: boolean}>}
 */
async function probeStreams(file) {
  try {
    const data = await new Promise((resolve, reject) => {
      ffmpeg.ffprobe(file, (err, meta) => (err ? reject(err) : resolve(meta)));
    });
    const streams = data?.streams || [];
    return {
      videoCodec: streams.find((s) => s.codec_type === "video")?.codec_name || null,
      hasAudio: streams.some((s) => s.codec_type === "audio"),
    };
  } catch {
    return { videoCodec: null, hasAudio: false };
  }
}

/**
 * Normalise a downloaded video into a WhatsApp-playable MP4.
 *
 * YouTube serves adaptive (DASH) streams in which the video track carries no
 * audio and may use a non-H.264 codec (VP9/AV1). WhatsApp rejects such files
 * with "This video is not available because something is wrong with the video
 * file". This function muxes the separate audio track back in, copies the
 * video stream when it is already H.264 (fast) and transcodes it otherwise,
 * and rewrites the container with `+faststart` (moov atom first).
 *
 * @param {Buffer} videoBuffer video track
 * @param {Buffer|null} audioBuffer separate audio track, when the provider gave one
 * @returns {Promise<Buffer>}
 */
export async function finalizeVideoBuffer(videoBuffer, audioBuffer = null) {
  const id = crypto.randomBytes(8).toString("hex");
  const inVideo = path.join(os.tmpdir(), `vea-ytdl-${id}.v.mp4`);
  const inAudio = audioBuffer ? path.join(os.tmpdir(), `vea-ytdl-${id}.a.m4a`) : null;
  const outPath = path.join(os.tmpdir(), `vea-ytdl-${id}.out.mp4`);

  await fs.promises.writeFile(inVideo, videoBuffer);
  if (inAudio) await fs.promises.writeFile(inAudio, audioBuffer);

  try {
    const { videoCodec, hasAudio } = await probeStreams(inVideo);
    const withAudio = !!inAudio || hasAudio;

    await new Promise((resolve, reject) => {
      const cmd = ffmpeg(inVideo);
      if (inAudio) cmd.input(inAudio);

      if (videoCodec === "h264") {
        cmd.videoCodec("copy");
      } else {
        cmd
          .videoCodec("libx264")
          .outputOptions(["-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p"]);
      }

      if (withAudio) cmd.audioCodec("aac").audioBitrate(128);
      else cmd.noAudio();

      const extra = ["-movflags", "+faststart"];
      if (withAudio) extra.push("-shortest");

      cmd
        .outputOptions(extra)
        .format("mp4")
        .on("error", reject)
        .on("end", resolve)
        .save(outPath);
    });
    return await fs.promises.readFile(outPath);
  } finally {
    fs.promises.unlink(inVideo).catch(() => {});
    if (inAudio) fs.promises.unlink(inAudio).catch(() => {});
    fs.promises.unlink(outPath).catch(() => {});
  }
}

/**
 * Backwards-compatible wrapper: mux a video track with a separate audio track.
 * @deprecated prefer {@link finalizeVideoBuffer}
 */
export async function muxToMp4Buffer(video, audio) {
  const videoBuffer = Buffer.isBuffer(video) ? video : await downloadBuffer(video);
  const audioBuffer = Buffer.isBuffer(audio) ? audio : await downloadBuffer(audio);
  return finalizeVideoBuffer(videoBuffer, audioBuffer);
}

/**
 * Produce a WhatsApp-playable MP4 from a resolved video track (and its
 * separate audio track, when the provider gave one).
 *
 * @param {Buffer|string} videoSource video track (buffer or URL)
 * @param {Buffer|string|null} audioSource audio track (buffer or URL), if any
 * @returns {Promise<Buffer>}
 */
export async function toPlayableVideoBuffer(videoSource, audioSource = null) {
  const vTrack = typeof videoSource === "string" ? ytDlpTrackMap.get(videoSource) : null;
  const aTrack = typeof audioSource === "string" ? ytDlpTrackMap.get(audioSource) : null;
  if (vTrack && (!audioSource || (aTrack && aTrack.info === vTrack.info))) {
    const spec = aTrack ? `${vTrack.formatId}+${aTrack.formatId}` : vTrack.formatId;
    const merged = await ytDlpDownloadFormat(vTrack.info, spec, { mergeMp4: !!aTrack });
    return finalizeVideoBuffer(merged, null);
  }
  const videoBuffer = Buffer.isBuffer(videoSource) ? videoSource : await downloadBuffer(videoSource);
  const audioBuffer = audioSource
    ? Buffer.isBuffer(audioSource)
      ? audioSource
      : await downloadBuffer(audioSource)
    : null;
  return finalizeVideoBuffer(videoBuffer, audioBuffer);
}

/* ─────────────────────────── legacy API ─────────────────────────── */

/**
 * VEA style resolver kept for backward compatibility with the download
 * plugins: `ytdl(url, "mp3" | "mp4")`.
 * @returns {Promise<{status:boolean, dl?:string, title?:string, mess?:string}>}
 */
export default async function ytdl(url, type = "mp4") {
  try {
    const kind = String(type || "mp4").toLowerCase();
    if (kind === "mp3" || kind === "audio") {
      const info = await resolveAudio(url);
      if (info?.url) return { status: true, dl: info.url, title: info.title };
      return { status: false, mess: "Gagal mendapatkan audio" };
    }
    const info = await resolveVideo(url, null);
    if (info?.url) return { status: true, dl: info.url, title: info.title };
    return { status: false, mess: "Gagal mendapatkan video" };
  } catch (error) {
    return { status: false, mess: error.message };
  }
}
