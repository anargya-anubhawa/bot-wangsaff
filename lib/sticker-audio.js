/**
 * VEA — sticker-audio moderation
 *
 * Detects two flavours of abusive sound sticker and decides what the bot does
 * about it:
 *
 *   EAR RAPE   loudness abuse — clipping, full-scale blast, scream bomb, DC
 *              offset, painful pure tone (see lib/audio-analysis.js).
 *
 *   NSFW       breathing / moaning. There is no audio model in the project, so
 *              this is an acoustic heuristic — and a heuristic alone must not
 *              delete a member's sticker. Hence the two-key rule:
 *
 *                audio says "moan"  AND  visual model says "sexy/porn"
 *                  → flagged
 *                audio says "moan"  AND  visual is safe
 *                  → flagged ONLY when the group runs in strict mode
 *
 *              The audio heuristic is conservative (it does not fire on music
 *              or speech, verified in test/sticker-audio.mjs), and the visual
 *              model is the existing on-device `nsfwjs` classifier, so this
 *              stays completely offline.
 *
 * HOW THE AUDIO IS READ
 *   A WhatsApp sound sticker carries its audio in `stickerMessage.audioMessage`
 *   — a sibling upload, NOT inside the webp RIFF container (ffmpeg only sees
 *   the webp frames; verified: `-f webp` exposes no audio stream). So we
 *   download that sub-message directly with `downloadContentFromMessage` and
 *   only fall back to probing the webp for an embedded audio chunk (some
 *   third-party exporters do produce `VP8X-with-audio` files).
 *
 * POLICY / SETTINGS (per group, on the group record)
 *   antiaudio        "off" | "warn" | "del"   (default off)
 *   antiaudioStrict  bool — allow NSFW-audio flags with a safe-looking visual
 *   antiaudioTarget  "all" | "earrape" | "nsfw"
 */
import {
  downloadContentFromMessage,
  normalizeMessageContent,
  getContentType,
  proto,
} from "@whiskeysockets/baileys";
import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import ffmpeg from "fluent-ffmpeg";
import { stickerAudioFromRaw } from "./patchStickerAudio.js";
import { cariStikerSuara } from "./stickerAudioCache.js";
import { analyseAudioBuffer } from "./audio-analysis.js";

ffmpeg.setFfmpegPath(ffmpegInstaller.path);
import { classifyImageBuffer, classifyAnimatedBuffer, isNsfwDetectorConfigured } from "./nsfw.js";
import { logger } from "./logger.js";

/** Which abusive classes are checked; a group can narrow this. */
export const AUDIO_TARGETS = ["all", "earrape", "nsfw"];

/** Action modes, in increasing severity. */
export const AUDIO_MODES = ["off", "warn", "del"];

/** Human labels used in notices and logs. */
export const REASON_LABELS = {
  earrape: "earrape / suara terlalu keras",
  nsfw: "suara tidak pantas (desah)",
  clipping: "audio pecah (clipping)",
  over_level: "level melewati batas (over)",
  loudness: "volume ekstrem",
  scream_bomb: "lonjakan suara mendadak",
  dc_offset: "sinyal DC berlebih",
  tone: "nada tunggal menusuk",
};

/** Hard ceiling on the sub-message size we are willing to download. */
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

/** `Message.stickerMessage` — field 4, wire type 2 (tag 34). */
const MESSAGE_STICKER_FIELD = 4;

/**
 * Return the payload of the FIRST length-delimited field `fieldNumber` inside a
 * protobuf buffer, or null. A minimal linear scan — enough to unwrap one layer
 * (`Message` → `stickerMessage`) without depending on protobufjs internals.
 *
 * @param {Buffer} buf
 * @param {number} fieldNumber
 * @returns {Buffer|null}
 */
function extractField(buf, fieldNumber) {
  let i = 0;
  const readVarint = (pos) => {
    let result = 0;
    let shift = 0;
    let at = pos;
    while (at < buf.length) {
      const byte = buf[at++];
      result += (byte & 0x7f) * 2 ** shift;
      if ((byte & 0x80) === 0) return [result, at];
      shift += 7;
      if (shift > 49) return [null, pos];
    }
    return [null, pos];
  };

  while (i < buf.length) {
    const [tag, afterTag] = readVarint(i);
    if (tag === null) return null;
    i = afterTag;
    const field = Math.floor(tag / 8);
    const wire = tag & 0x7;

    if (wire === 2) {
      const [len, afterLen] = readVarint(i);
      if (len === null) return null;
      const end = afterLen + len;
      if (end > buf.length) return null;
      if (field === fieldNumber) return buf.subarray(afterLen, end);
      i = end;
    } else if (wire === 0) {
      const [, after] = readVarint(i);
      if (after === null) return null;
      i = after;
    } else if (wire === 5) {
      i += 4;
    } else if (wire === 1) {
      i += 8;
    } else {
      return null;
    }
  }
  return null;
}

/**
 * Normalise the stored setting into `{ mode, strict, target }`.
 * Accepts the legacy boolean (true → warn) so an accidental `true` never
 * silently starts deleting.
 */
export function readAudioSettings(group = {}) {
  let mode = group.antiaudio;
  if (mode === true) mode = "warn";
  if (mode === false || mode == null) mode = "off";
  if (!AUDIO_MODES.includes(mode)) mode = "off";
  const target = AUDIO_TARGETS.includes(group.antiaudioTarget) ? group.antiaudioTarget : "all";
  return { mode, strict: !!group.antiaudioStrict, target };
}

/** True when the group wants anything at all from this module. */
export function isStickerAudioModerationOn(group = {}) {
  return readAudioSettings(group).mode !== "off";
}

/**
 * Pull the `audioMessage` proto out of a sticker message.
 *
 * `StickerMessage.decode` from Baileys drops field 26 (it is not in the
 * bundled schema), so a decoded `m.message.stickerMessage.audioMessage` is
 * normally absent. `stickerAudioFromRaw()` recovers it by scanning the raw
 * bytes. Tolerates the usual wrappers (ephemeral / viewOnce / edited).
 *
 * @param {object} message a raw proto IMessage or a WAMessage ({ message })
 * @returns {object|null} the AudioMessage proto, or null
 */
/**
 * Find the audio of a sound sticker, as an `AudioMessage`-shaped object.
 *
 * Order matters: try the decoded field first (cheap, and it is populated when
 * the caller built the message itself), then fall back to scanning the raw
 * bytes for field 26 — the only path that works for a real inbound message.
 *
 * @param {object|Buffer} message a WAMessage, `{ key, message }`, or raw bytes
 * @returns {object|null}
 */
export function stickerAudioMessage(message) {
  const content = normalizeMessageContent(message?.message || message) || message?.message || message;
  const sticker = content?.stickerMessage;

  // Fast path: a decoded field (the message was built by ./stickerSuara.js, or
  // a future proto keeps the field).
  const direct = sticker?.audioMessage;
  if (direct && (direct.mediaKey || direct.directPath || direct.url)) return direct;

  /*
   * Slow path: the audio never survived decode, so scan the ORIGINAL bytes.
   * One protobuf layer down, `Message.stickerMessage` is field 4 (tag 34).
   */
  const candidates = [];
  if (Buffer.isBuffer(message)) candidates.push(message);
  if (Buffer.isBuffer(message?.message)) candidates.push(message.message);
  if (Buffer.isBuffer(message?.raw?.message)) candidates.push(message.raw.message);

  for (const buffer of candidates) {
    const stickerBytes = extractField(buffer, MESSAGE_STICKER_FIELD);
    if (!stickerBytes) continue;
    const recovered = stickerAudioFromRaw(stickerBytes);
    if (recovered && (recovered.mediaKey || recovered.directPath || recovered.url)) {
      return recovered;
    }
  }

  return null;
}

/** True when this message is a sticker carrying an audio track. */
export function hasStickerAudio(message) {
  return !!stickerAudioMessage(message);
}

/** Download a nested (non-top-level) media sub-message to a Buffer. */
export async function downloadSubMessage(subMessage, type = "audio") {
  try {
    const stream = await downloadContentFromMessage(subMessage, type);
    const chunks = [];
    let size = 0;
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > MAX_AUDIO_BYTES) throw new Error("audio exceeds size limit");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  } catch (error) {
    logger.warn(`[sticker-audio] audio download failed: ${error.message}`);
    return null;
  }
}

/**
 * Fallback for stickers whose audio lives inside the webp container. Extracts
 * the RIFF chunks and returns the raw payload of the first chunk that is not a
 * known image/animation chunk, or null when the file has no audio at all.
 *
 * Almost every WhatsApp sticker returns null here — the audio is a sibling
 * message. This exists so a third-party exporter is not silently unmoderated.
 */
export function extractEmbeddedAudio(webpBuffer) {
  if (!Buffer.isBuffer(webpBuffer) || webpBuffer.length < 16) return null;
  if (webpBuffer.toString("ascii", 0, 4) !== "RIFF") return null;
  if (webpBuffer.toString("ascii", 8, 12) !== "WEBP") return null;

  const KNOWN = new Set(["VP8 ", "VP8L", "VP8X", "ANIM", "ANMF", "ALPH", "ICCP", "EXIF", "XMP "]);
  let off = 12;
  while (off + 8 <= webpBuffer.length) {
    const id = webpBuffer.toString("ascii", off, off + 4);
    const size = webpBuffer.readUInt32LE(off + 4);
    const start = off + 8;
    const end = start + size;
    if (end > webpBuffer.length) break;
    if (!KNOWN.has(id) && size > 512) {
      // An unrecognised, substantial chunk: the only realistic candidate is an
      // embedded audio track. Hand the payload to ffmpeg and let it decide.
      return webpBuffer.subarray(start, end);
    }
    off = end + (size & 1);
  }
  return null;
}

/* ───────────────────── extract audio from a sound sticker (.sa extract) ───────────────────── */

/**
 * Resolve a sticker's audioMessage proto and where it came from: the message
 * itself ("message", decoded field or raw-bytes scan) or the short-lived
 * cache of stickers the bot has seen ("cache", keyed by chat + stanza id) —
 * the fallback for quoted stickers whose audioMessage field Baileys dropped.
 */
function resolveStickerAudio(message, { remoteJid = null, stanzaId = null } = {}) {
  const direct = stickerAudioMessage(message);
  if (direct) return { audioMessage: direct, source: "message" };
  const ids = [stanzaId, message?.key?.id].filter(Boolean);
  for (const id of ids) {
    const cached = cariStikerSuara(remoteJid, id);
    if (cached) return { audioMessage: cached, source: "cache" };
  }
  return { audioMessage: null, source: null };
}

/** The audioMessage proto of a sound sticker, or null (see resolveStickerAudio). */
export function resolveStickerAudioMessage(message, opts = {}) {
  return resolveStickerAudio(message, opts).audioMessage;
}

/**
 * Extract the raw audio bytes carried by a sound sticker.
 *
 * Order: the sibling `audioMessage` (downloaded, capped by downloadSubMessage)
 * → an audio chunk embedded in the webp container (`opts.webpBuffer`, the
 * third-party-exporter case). Returns null when the sticker has no audio.
 * `opts.downloader` is injectable for tests (defaults to downloadSubMessage).
 *
 * @returns {Promise<{buffer:Buffer, mimetype:string, source:string}|null>}
 */
export async function extractStickerAudio(message, opts = {}) {
  const { webpBuffer = null, downloader = downloadSubMessage } = opts;
  const { audioMessage, source } = resolveStickerAudio(message, opts);
  if (audioMessage) {
    const buffer = await downloader(audioMessage, "audio");
    if (Buffer.isBuffer(buffer) && buffer.length) {
      return { buffer, mimetype: audioMessage.mimetype || "audio/ogg; codecs=opus", source };
    }
    logger.warn(`[sticker-audio] extract: unduh audioMessage (${source}) gagal, coba audio embedded`);
  }
  if (webpBuffer) {
    const embedded = extractEmbeddedAudio(webpBuffer);
    if (embedded?.length) {
      return { buffer: Buffer.from(embedded), mimetype: "audio/ogg", source: "embedded" };
    }
  }
  return null;
}

/** Convert arbitrary audio bytes to MP3 (bundled ffmpeg, format sniffed). */
export async function convertAudioToMp3(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new Error("buffer audio kosong");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `vea-sa-${crypto.randomBytes(4).toString("hex")}-`));
  const input = path.join(dir, "input.bin");
  const output = path.join(dir, "output.mp3");
  try {
    fs.writeFileSync(input, buffer);
    await new Promise((resolve, reject) => {
      ffmpeg(input, { timeout: 50 })
        .noVideo()
        .audioCodec("libmp3lame")
        .audioBitrate("128k")
        .audioFrequency(44100)
        .format("mp3")
        .on("error", reject)
        .on("end", resolve)
        .save(output);
    });
    const out = fs.readFileSync(output);
    if (!out.length) throw new Error("hasil konversi MP3 kosong");
    return out;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Extract a sound sticker's audio and convert it to MP3. When the conversion
 * fails the original audio bytes are returned instead (`converted: false`), so
 * callers can always send *something* playable. Null when no audio exists.
 */
export async function extractStickerAudioMp3(message, opts = {}) {
  const hasil = await extractStickerAudio(message, opts);
  if (!hasil) return null;
  try {
    const mp3 = await (opts.converter || convertAudioToMp3)(hasil.buffer);
    return { buffer: mp3, mimetype: "audio/mpeg", converted: true, source: hasil.source };
  } catch (error) {
    logger.warn(`[sticker-audio] extract: konversi MP3 gagal, kirim audio asli: ${error.message}`);
    return { buffer: hasil.buffer, mimetype: hasil.mimetype, converted: false, source: hasil.source };
  }
}

/**
 * Decide the verdict for one analysed clip + optional visual classification.
 *
 * @param {object} analysis  result of analyseAudioBuffer()
 * @param {object|null} visual result of classifyImageBuffer()/classifyAnimatedBuffer()
 * @param {{strict:boolean, target:string}} settings
 * @returns {{flagged:boolean, reason:string|null, detail:string}}
 */
export function decideVerdict(analysis, visual, settings) {
  const target = settings.target || "all";
  const reasons = analysis?.earrape?.reasons || [];
  const moanScore = analysis?.moan?.score || 0;

  const earrapeWanted = target === "all" || target === "earrape";
  const nsfwWanted = target === "all" || target === "nsfw";

  if (earrapeWanted && analysis?.earrape?.flagged) {
    return {
      flagged: true,
      reason: "earrape",
      detail: reasons.map((r) => REASON_LABELS[r] || r).join(", "),
    };
  }

  if (nsfwWanted && analysis?.moan?.flagged) {
    const visualNsfw = !!visual?.available && visual.isNsfw;
    if (visualNsfw) {
      return { flagged: true, reason: "nsfw", detail: "visual + audio cocok" };
    }
    if (settings.strict) {
      return { flagged: true, reason: "nsfw", detail: "audio kuat (mode ketat)" };
    }
    // Audio is suggestive but the visual model disagrees — stay silent.
    return { flagged: false, reason: null, detail: "" };
  }

  return { flagged: false, reason: null, detail: "" };
}

/**
 * Analyse a sticker's audio end-to-end, including the optional visual veto.
 * Never throws: any failure degrades to "not flagged" so a broken decoder can
 * never delete anyone's message.
 *
 * @param {Buffer} audioBuffer
 * @param {object} opts
 * @param {Buffer|null} [opts.webpBuffer] sticker canvas, for the visual vote
 * @param {string} [opts.mimetype] hint for the animated sampler
 * @param {boolean} [opts.isAnimated]
 * @param {{strict:boolean,target:string,visual:boolean}} opts.settings
 */
export async function analyseStickerAudio(audioBuffer, opts = {}) {
  const { webpBuffer = null, mimetype = "image/webp", isAnimated = false, settings = {} } = opts;
  const analysis = await analyseAudioBuffer(audioBuffer);
  if (!analysis.available) {
    return { available: false, flagged: false, reason: null, analysis };
  }

  // The visual vote matters only for the NSFW path — skip the (slow) model
  // when ear rape already decided, or when no moan was detected.
  let visual = null;
  const needsVisual =
    settings.visual !== false &&
    (settings.target === "all" || settings.target === "nsfw") &&
    analysis.moan?.flagged &&
    webpBuffer?.length &&
    isNsfwDetectorConfigured();

  if (needsVisual) {
    try {
      visual = isAnimated
        ? await classifyAnimatedBuffer(webpBuffer, mimetype)
        : await classifyImageBuffer(webpBuffer);
    } catch (error) {
      logger.warn(`[sticker-audio] visual vote failed: ${error.message}`);
      visual = null;
    }
  }

  const verdict = decideVerdict(analysis, visual, settings);
  return {
    available: true,
    flagged: verdict.flagged,
    reason: verdict.reason,
    detail: verdict.detail,
    analysis,
    visual,
  };
}

/** Short human summary of why a sticker was actioned. */
export function describeVerdict(result) {
  if (!result?.flagged) return "";
  if (result.reason === "earrape") {
    return `Volume/nada ekstrem${result.detail ? ` (${result.detail})` : ""}`;
  }
  const score = result.analysis?.moan?.score;
  const visual = result.visual?.isNsfw ? ", visual NSFW" : "";
  return `Suara desah tidak pantas${score ? ` (skor ${score.toFixed(2)})` : ""}${visual}`;
}
