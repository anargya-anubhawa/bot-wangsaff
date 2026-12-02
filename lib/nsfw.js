/**
 * VEA — NSFW classification
 *
 * Three interchangeable backends, picked at runtime (in priority order):
 *
 *   0. GOOGLE VISION (default when `GOOGLE_VISION_API_KEY` is set) — Google
 *      Cloud Vision `SAFE_SEARCH_DETECTION`
 *      (https://docs.cloud.google.com/vision/docs/detecting-safe-search).
 *      The image is POSTed to `vision.googleapis.com/v1/images:annotate` as
 *      base64 and the five `safeSearchAnnotation` likelihoods are read
 *      (`adult`, `violence`, `racy`, `spoof`, `medical`). The API key is sent as
 *      the `?key=` query parameter. See `classifyGoogleVision`.
 *
 *   1. REMOTE (default when `NSFW_API_URL` is set) — the image is POSTed there
 *      and the JSON reply is read as `{ nsfw: boolean }` (also accepts
 *      `{ safe }` / `{ label }`). No key is hardcoded; an optional
 *      `NSFW_API_KEY` is forwarded as a bearer token.
 *
 *   2. LOCAL (fallback) — an on-device `nsfwjs` + `@tensorflow/tfjs` model
 *      (MobileNetV2). Nothing leaves the server. The model ships inside the
 *      `nsfwjs` package, so it loads OFFLINE — no CDN fetch, no API needed.
 *
 * All backends expose the same contract — `{ available, isNsfw, score }` — so
 * the moderation pipeline never needs to know which one ran. Any failure
 * degrades to `available: false` (the message is left alone) rather than
 * blocking traffic or pretending to have classified something.
 *
 * Animated media (video / GIF / animated sticker) is not a single frame, so it
 * is sampled with the bundled ffmpeg: a handful of frames spread across the
 * clip are classified independently and the clip is flagged if ANY sampled
 * frame crosses the threshold. This is a sampling heuristic, not a full scan.
 */
import path from "path";
import os from "os";
import fs from "fs";
import { createRequire } from "module";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import ffmpeg from "fluent-ffmpeg";
import { logger } from "./logger.js";

/**
 * `nsfwjs`'s ESM build has a broken `buffer` directory import on Node, and its
 * CJS build must share the EXACT same `@tensorflow/tfjs` instance as our tensor
 * creation (two instances would reject each other's tensors). Loading both
 * through one CommonJS `require` guarantees a single, shared tf registry.
 */
const require = createRequire(import.meta.url);
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

/** NSFWJS output classes that count as "not safe" for this bot. */
const NSFW_CLASSES = new Set(["Porn", "Hentai", "Sexy"]);

/* Read per call (not at import) so the threshold/frame count can be tuned at
   runtime and exercised by tests without re-importing the module. */
function threshold() {
  const n = Number(process.env.NSFW_THRESHOLD ?? 0.75);
  return Number.isFinite(n) ? n : 0.75;
}

function videoFrameSamples() {
  const n = Number(process.env.NSFW_VIDEO_FRAME_SAMPLES ?? 4);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 4;
}

/** Lazily-loaded { tf, model } shared across every classification. */
let localPromise = null;

function localModelEnabled() {
  return String(process.env.NSFW_LOCAL_MODEL ?? "true").toLowerCase() !== "false";
}

/**
 * True when *some* backend can classify — a Google Vision key, an API URL, or
 * the local model is enabled. `.antinsfw` is a no-op only when this is false.
 */
export function isNsfwDetectorConfigured() {
  return (
    !!process.env.GOOGLE_VISION_API_KEY ||
    !!process.env.NSFW_API_URL ||
    localModelEnabled()
  );
}

/** The active backend's human label, for logs/status cards. */
export function nsfwBackendLabel() {
  if (process.env.GOOGLE_VISION_API_KEY) return "Google Vision Safe Search";
  if (process.env.NSFW_API_URL) return "API eksternal";
  if (localModelEnabled()) return "model lokal (on-device)";
  return "tidak aktif";
}

/**
 * Snapshot of the classifier configuration, for `.antinsfw debug` and logs.
 * Pure reads of the env — never touches the network.
 */
export function describeNsfwConfig() {
  const key = String(process.env.GOOGLE_VISION_API_KEY || "");
  const local = localModelEnabled();
  // The fallback only helps when a cloud/remote backend is primary AND the
  // local model is enabled to catch its failures.
  const primaryCloud = !!key || !!process.env.NSFW_API_URL;
  return {
    backend: nsfwBackendLabel(),
    configured: isNsfwDetectorConfigured(),
    fallbackToLocal: primaryCloud && local,
    googleVision: {
      keySet: !!key,
      // Never print the key; only a masked hint (last 4 chars) for support.
      keyHint: key ? `…${key.slice(-4)}` : "",
      minLikelihood: String(process.env.GOOGLE_VISION_MIN_LIKELIHOOD ?? "POSSIBLE"),
      flagCategories: String(process.env.GOOGLE_VISION_FLAG_CATEGORIES || "") || "(hanya adult)",
    },
    remote: { urlSet: !!process.env.NSFW_API_URL },
    local: {
      enabled: local,
      model: String(process.env.NSFW_MODEL ?? "mobilenet_v2"),
      threshold: threshold(),
      classThreshold: classThreshold(),
      videoFrameSamples: videoFrameSamples(),
    },
  };
}

/** Load the local model once; a failure is not cached, so it can retry later. */
async function getLocal() {
  if (localPromise) return localPromise;
  localPromise = (async () => {
    const tf = require("@tensorflow/tfjs");
    const model = await loadBundledModel();
    logger.info("[NSFW] local model ready (offline, bundled MobileNetV2)");
    return { tf, model };
  })().catch((error) => {
    localPromise = null;
    throw error;
  });
  return localPromise;
}

/**
 * Load the NSFW model from the files bundled inside the `nsfwjs` package.
 *
 * `nsfwjs.load()` (called without arguments) fetches the model weights over
 * HTTP from the TensorFlow Hub CDN. On a server with no outbound internet —
 * which is the normal case for a VPS — that request fails, `getLocal()` throws,
 * and every classification silently degrades to `available: false`, so
 * `.antinsfw` / `.antiaudio` act on nothing.
 *
 * The package already ships the weights (`dist/models/<name>/`), as a Keras
 * bundle: `model.min.js` holds the topology + weight specs and each
 * `group1-shardNofM.min.js` holds base64 weight data. Serving those through an
 * in-memory IOHandler lets `tf.loadLayersModel` build the model with **zero
 * network access** (measured ~55 ms).
 *
 * @returns {Promise<object>} a loaded, ready-to-classify NSFWJS instance
 */
async function loadBundledModel() {
  const configured = String(process.env.NSFW_MODEL ?? "mobilenet_v2").trim() || "mobilenet_v2";
  /*
   * `nsfwjs` restricts its `exports` map, so `<pkg>/package.json` cannot be
   * resolved. The CJS entry point CAN be, and it lives directly in `dist/`,
   * which is where the bundled models sit.
   */
  const nsfwjsEntry = require.resolve("nsfwjs");
  const root = path.join(path.dirname(nsfwjsEntry), "models", configured);

  if (!fs.existsSync(root)) {
    throw new Error(`bundled NSFW model not found: ${configured}`);
  }

  /* The advertised model name is capitalised in nsfwjs; the folder is not. */
  const bundle = require(path.join(root, "model.min.js"));
  const manifest = Array.isArray(bundle.weightsManifest) ? bundle.weightsManifest : [];
  if (!manifest.length) throw new Error(`bundled NSFW model ${configured} has no weight manifest`);

  const specs = [];
  for (const group of manifest) {
    for (const spec of group.weights || []) specs.push(spec);
  }

  /* Concatenate every shard: the manifest lists one path per file, and the
     weight data is the base64 payload inside each shard module. */
  const shards = [];
  for (const group of manifest) {
    for (const relPath of group.paths || []) {
      const shardPath = path.join(root, `${relPath}.min.js`);
      if (!fs.existsSync(shardPath)) {
        throw new Error(`bundled NSFW weight shard missing: ${relPath}`);
      }
      shards.push(Buffer.from(require(shardPath), "base64"));
    }
  }
  const weightData = Buffer.concat(shards);

  const handler = {
    load: async () => ({
      modelTopology: bundle.modelTopology,
      weightSpecs: specs,
      weightData,
    }),
  };

  /*
   * `NSFWJS` accepts an IOHandler directly (not just a URL), so we get the
   * package's own preprocessing, resizing and label mapping — only the weight
   * source is swapped for the bundled files. `size` must match the model's
   * input: 224 for MobileNetV2/MobileNetV2Mid, 299 for InceptionV3.
   */
  const nsfwjs = require("nsfwjs");
  const size = configured.toLowerCase().includes("inception") ? 299 : 224;
  const classifier = new nsfwjs.NSFWJS(handler, { size });
  await classifier.load();
  return classifier;
}

/**
 * NSFWJS threshold for a SINGLE class (e.g. "Porn" alone at 0.80).
 *
 * The combined threshold alone misses the most common real case: a clear photo
 * of nudity scores high on "Porn" but low on "Sexy"/"Hentai", so the sum can sit
 * under `NSFW_THRESHOLD` even though one class is overwhelmingly confident.
 * Flagging when EITHER the sum OR a single class crosses its own bar is what
 * makes detection reliable without lowering the bar for ambiguous content.
 */
function classThreshold() {
  const n = Number(process.env.NSFW_CLASS_THRESHOLD ?? 0.65);
  return Number.isFinite(n) ? n : 0.65;
}

/**
 * Combine predictions into a single verdict.
 *
 * Flagged when EITHER:
 *   - the sum of Porn+Hentai+Sexy ≥ NSFW_THRESHOLD (default 0.75), or
 *   - a single NSFW class ≥ NSFW_CLASS_THRESHOLD (default 0.65).
 */
function summarize(predictions) {
  if (!Array.isArray(predictions) || !predictions.length) {
    return { available: false, isNsfw: false };
  }

  let topClass = predictions[0].className;
  let topProbability = -1;
  let score = 0;
  let strongestClass = null;
  let strongestProbability = 0;

  for (const p of predictions) {
    if (p.probability > topProbability) {
      topProbability = p.probability;
      topClass = p.className;
    }
    if (!NSFW_CLASSES.has(p.className)) continue;
    score += p.probability;
    if (p.probability > strongestProbability) {
      strongestProbability = p.probability;
      strongestClass = p.className;
    }
  }

  const bySum = score >= threshold();
  const byClass = strongestProbability >= classThreshold();
  return {
    available: true,
    isNsfw: bySum || byClass,
    score,
    topClass,
    strongestClass,
    strongestProbability,
    predictions,
  };
}

/** Decode an image buffer into the int32 [h, w, 3] tensor NSFWJS expects. */
async function bufferToTensor(tf, buffer) {
  const sharp = require("sharp");
  const { data, info } = await sharp(buffer)
    .removeAlpha()
    .toColorspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 3) {
    throw new Error(`unexpected channel count ${info.channels}`);
  }
  return tf.tensor3d(new Int32Array(data), [info.height, info.width, 3], "int32");
}

/** Classify one static frame with the local model. */
async function classifyLocal(buffer) {
  const { tf, model } = await getLocal();
  const tensor = await bufferToTensor(tf, buffer);
  try {
    const predictions = await model.classify(tensor);
    return summarize(predictions);
  } finally {
    tensor.dispose();
  }
}

/**
 * Map a Google Vision `Likelihood` enum name to a probability-ish score.
 * The five levels are UNKNOWN / VERY_UNLIKELY / UNLIKELY / POSSIBLE / LIKELY /
 * VERY_LIKELY. Conservative mid-points keep the existing numeric thresholds
 * meaningful without inventing precision the enum does not carry.
 */
const LIKELIHOOD_SCORE = {
  UNKNOWN: 0,
  VERY_UNLIKELY: 0.05,
  UNLIKELY: 0.25,
  POSSIBLE: 0.5,
  LIKELY: 0.8,
  VERY_LIKELY: 0.95,
};

/**
 * Likelihood rank, used to compare categories the way Vision documents them.
 * UNKNOWN (0) < VERY_UNLIKELY (1) < … < VERY_LIKELY (5).
 */
const LIKELIHOOD_RANK = {
  UNKNOWN: 0,
  VERY_UNLIKELY: 1,
  UNLIKELY: 2,
  POSSIBLE: 3,
  LIKELY: 4,
  VERY_LIKELY: 5,
};

/**
 * True when a category's likelihood is at/over the configured bar.
 * `GOOGLE_VISION_MIN_LIKELIHOOD` names the lowest level that flags an image
 * (default `POSSIBLE`) — i.e. POSSIBLE, LIKELY and VERY_LIKELY all count.
 */
function likelihoodFlags(value) {
  const bar = String(process.env.GOOGLE_VISION_MIN_LIKELIHOOD ?? "POSSIBLE")
    .trim()
    .toUpperCase();
  const barRank = LIKELIHOOD_RANK[bar] ?? LIKELIHOOD_RANK.POSSIBLE;
  const rank = LIKELIHOOD_RANK[String(value || "UNKNOWN").toUpperCase()] ?? 0;
  return rank >= barRank;
}

/**
 * Classify one image with Google Cloud Vision Safe Search.
 *
 * Follows https://docs.cloud.google.com/vision/docs/detecting-safe-search:
 *   POST https://vision.googleapis.com/v1/images:annotate?key=API_KEY
 *   { requests: [{ image: { content: <base64> },
 *                  features: [{ type: "SAFE_SEARCH_DETECTION" }] }] }
 *
 * An image is flagged when `adult` (and optionally `racy`/`violence`, per
 * `GOOGLE_VISION_FLAG_CATEGORIES`) reaches the configured likelihood bar.
 *
 * @param {Buffer} buffer
 * @returns {Promise<{available:boolean, isNsfw:boolean, score?:number, topClass?:string}>}
 */
async function classifyGoogleVision(buffer) {
  const key = process.env.GOOGLE_VISION_API_KEY;
  if (!key) return { available: false, isNsfw: false };

  // `GOOGLE_VISION_ENDPOINT` is a test/local seam; production uses the default.
  const endpoint =
    process.env.GOOGLE_VISION_ENDPOINT || "https://vision.googleapis.com/v1/images:annotate";
  const url = `${endpoint}?key=${encodeURIComponent(key)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [
          {
            image: { content: buffer.toString("base64") },
            features: [{ type: "SAFE_SEARCH_DETECTION" }],
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      logger.warn(`[NSFW] Google Vision HTTP ${res.status}`);
      return { available: false, isNsfw: false };
    }

    const data = await res.json().catch(() => null);
    const annotation = data?.responses?.[0]?.safeSearchAnnotation;
    if (!annotation) {
      const err = data?.responses?.[0]?.error?.message;
      if (err) logger.warn(`[NSFW] Google Vision error: ${err}`);
      return { available: false, isNsfw: false };
    }

    /*
     * Which categories flag an image. `adult` always does. `racy` and
     * `violence` are opt-in through GOOGLE_VISION_FLAG_CATEGORIES because they
     * are noisy for ordinary groups (a swimsuit photoshoot is "racy"; a boxing
     * clip is "violent").
     */
    const extra = String(process.env.GOOGLE_VISION_FLAG_CATEGORIES || "")
      .split(",")
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    const flagCategories = ["adult", ...extra.filter((c) => c !== "adult")];

    let isNsfw = false;
    let score = 0;
    let topClass = "adult";
    let topScore = -1;
    for (const category of flagCategories) {
      const value = annotation[category];
      // Unknown categories (e.g. a typo in the env var) are ignored.
      if (!(category in annotation)) continue;
      const scaled = LIKELIHOOD_SCORE[String(value || "UNKNOWN").toUpperCase()] ?? 0;
      if (scaled > topScore) {
        topScore = scaled;
        topClass = category;
      }
      if (likelihoodFlags(value)) isNsfw = true;
      if (scaled > score) score = scaled;
    }

    return {
      available: true,
      isNsfw,
      score,
      topClass,
      annotation,
    };
  } catch (error) {
    logger.warn(`[NSFW] Google Vision unavailable: ${error.message}`);
    return { available: false, isNsfw: false };
  } finally {
    clearTimeout(timeout);
  }
}

/** Classify one image through the configured HTTP endpoint. */
async function classifyRemote(buffer) {
  const url = process.env.NSFW_API_URL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const headers = { "Content-Type": "application/json" };
    if (process.env.NSFW_API_KEY) headers.Authorization = `Bearer ${process.env.NSFW_API_KEY}`;
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ image: buffer.toString("base64") }),
      signal: controller.signal,
    });
    if (!res.ok) {
      logger.warn(`[NSFW] classifier HTTP ${res.status}`);
      return { available: false, isNsfw: false };
    }
    const data = await res.json().catch(() => null);
    if (!data || typeof data !== "object") return { available: false, isNsfw: false };

    const score = typeof data.score === "number" ? data.score : undefined;
    let isNsfw = false;
    if (typeof data.nsfw === "boolean") isNsfw = data.nsfw;
    else if (typeof data.safe === "boolean") isNsfw = !data.safe;
    else if (typeof data.label === "string") isNsfw = /nsfw|porn|explicit|adult/i.test(data.label);
    return { available: true, isNsfw, score };
  } catch (error) {
    logger.warn(`[NSFW] classifier unavailable: ${error.message}`);
    return { available: false, isNsfw: false };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * A single-frame classifier that tries the primary backend and, when it fails
 * to produce a verdict (`available: false`), falls back to the on-device model.
 * The fallback only runs when the local model is enabled. This makes the bot
 * resilient to a Google Vision / external API outage or a misconfigured key —
 * moderation still works instead of silently passing everything.
 */
function classifyFrameWithFallback(buffer) {
  if (process.env.GOOGLE_VISION_API_KEY) {
    return classifyGoogleVision(buffer).then((r) => {
      if (r.available || !localModelEnabled()) return r;
      logger.warn("[NSFW] Google Vision returned no verdict — falling back to local model");
      return classifyLocal(buffer).catch((error) => {
        logger.warn(`[NSFW] local fallback unavailable: ${error.message}`);
        return { available: false, isNsfw: false };
      });
    });
  }
  if (process.env.NSFW_API_URL) {
    return classifyRemote(buffer).then((r) => {
      if (r.available || !localModelEnabled()) return r;
      logger.warn("[NSFW] remote classifier returned no verdict — falling back to local model");
      return classifyLocal(buffer).catch((error) => {
        logger.warn(`[NSFW] local fallback unavailable: ${error.message}`);
        return { available: false, isNsfw: false };
      });
    });
  }
  if (!localModelEnabled()) return Promise.resolve({ available: false, isNsfw: false });
  return classifyLocal(buffer).catch((error) => {
    logger.warn(`[NSFW] local classifier unavailable: ${error.message}`);
    return { available: false, isNsfw: false };
  });
}

/**
 * Classify a single static image (jpeg/png/webp/etc.) buffer.
 *
 * @param {Buffer} buffer
 * @returns {Promise<{available:boolean, isNsfw:boolean, score?:number, topClass?:string}>}
 */
export async function classifyImageBuffer(buffer) {
  if (!buffer?.length) return { available: false, isNsfw: false };
  return classifyFrameWithFallback(buffer);
}

/**
 * Extract representative frames from an ANIMATED webp sticker using sharp.
 *
 * ffmpeg is deliberately not used here: the bundled build (2018) cannot decode
 * an animated webp at all — `webp_pipe` exposes a single frame and then fails
 * with "Cannot determine format of input stream", which is why animated
 * stickers were silently never classified. `sharp` reads every page of the
 * container reliably and is already a dependency.
 *
 * @param {Buffer} buffer webp bytes
 * @param {number} samples how many frames to return
 * @returns {Promise<Buffer[]>} PNG buffers, evenly spread across the animation
 */
async function extractWebpFrames(buffer, samples) {
  const sharpRequire = require("sharp");
  const meta = await sharpRequire(buffer, { animated: true }).metadata();
  const pages = Number(meta.pages) || 1;

  // A static webp has a single page: classify it as an image.
  const wanted = Math.max(1, Math.min(samples, pages));
  const indices = [];
  for (let i = 0; i < wanted; i++) {
    // Evenly spread, always including the first frame.
    indices.push(Math.floor((i * pages) / wanted));
  }
  const unique = [...new Set(indices)];

  const frames = [];
  for (const page of unique) {
    try {
      frames.push(await sharpRequire(buffer, { page }).png().toBuffer());
    } catch (error) {
      logger.warn(`[NSFW] webp frame ${page} decode failed: ${error.message}`);
    }
  }
  return frames;
}

/**
 * Extract frames from a video/GIF with the bundled ffmpeg (which handles those
 * formats correctly; only animated webp is broken there).
 */
async function extractFfmpegFrames(buffer, samples, ext, tmp) {
  const inputPath = path.join(tmp, `input.${ext}`);
  const framePattern = path.join(tmp, "frame-%02d.png");
  fs.writeFileSync(inputPath, buffer);

  await new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .outputOptions(["-vf", "fps=2", "-frames:v", String(samples)])
      .output(framePattern)
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .run();
  });

  return fs
    .readdirSync(tmp)
    .filter((f) => f.startsWith("frame-"))
    .sort()
    .map((frame) => fs.readFileSync(path.join(tmp, frame)));
}

/**
 * Classify an animated buffer by sampling frames. The clip is flagged when ANY
 * sampled frame is NSFW; the highest-scoring frame wins.
 *
 * Also used for STATIC stickers: if the webp has one page, that single frame is
 * classified as an image (a static NSFW sticker must be caught too).
 *
 * @param {Buffer} buffer
 * @param {string} mimetypeHint
 * @returns {Promise<{available:boolean, isNsfw:boolean, score?:number, topClass?:string}>}
 */
export async function classifyAnimatedBuffer(buffer, mimetypeHint = "") {
  if (!buffer?.length) return { available: false, isNsfw: false };
  // A cloud/remote backend can still be fed individual frames we decode here;
  // only when NOTHING can classify do we give up.
  if (!isNsfwDetectorConfigured()) return { available: false, isNsfw: false };

  let tmpDir = null;
  try {
    const samples = videoFrameSamples();
    const isWebp = /webp/i.test(mimetypeHint);

    let frameBuffers;
    if (isWebp) {
      frameBuffers = await extractWebpFrames(buffer, samples);
    } else {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vea-nsfw-"));
      tmpDir = tmp;
      const ext = /gif/i.test(mimetypeHint) ? "gif" : "mp4";
      frameBuffers = await extractFfmpegFrames(buffer, samples, ext, tmp);
    }

    if (!frameBuffers.length) {
      logger.warn("[NSFW] no frames could be extracted from the animated media");
      return { available: false, isNsfw: false };
    }

    // Each frame uses the primary backend with an automatic local fallback.
    let worst = { available: true, isNsfw: false, score: 0, topClass: "Safe" };
    let classifiedAny = false;
    for (const frameBuffer of frameBuffers) {
      try {
        const result = await classifyFrameWithFallback(frameBuffer);
        if (!result.available) continue;
        classifiedAny = true;
        if ((result.score ?? 0) > (worst.score ?? 0)) worst = result;
      } catch (error) {
        logger.warn(`[NSFW] frame classification failed: ${error.message}`);
      }
    }
    if (!classifiedAny) return { available: false, isNsfw: false };
    return worst;
  } catch (error) {
    logger.warn(`[NSFW] animated classification unavailable: ${error.message}`);
    return { available: false, isNsfw: false };
  } finally {
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
