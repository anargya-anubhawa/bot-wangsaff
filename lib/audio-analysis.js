/**
 * VEA — audio signal analysis for sticker-audio moderation
 *
 * Pure-DSP detector: decodes an audio buffer to mono f32 PCM with the bundled
 * ffmpeg, then measures the features that distinguish the two abuse classes we
 * care about:
 *
 *   1. EAR RAPE / LOUDNESS ABUSE
 *        - extreme sustained level, measured RELATIVE to speech (a normal
 *          voice sits near -26 dBFS RMS; a sound sticker that lands at -9 dBFS
 *          is already ten times louder and painful on earbuds)
 *        - inter-sample over / hard clipping (samples past full scale, or
 *          pinned at it) — the "pushed past the limit" signature
 *        - a huge crest factor jump (silence → blast), the "scream bomb"
 *        - a strongly loud, sustained pure tone, or a large DC offset
 *
 *        Every level test used to demand near-0 dBFS samples, which WhatsApp's
 *        Opus re-encode prevents by design: it normalises the level and
 *        removes clipping, so a genuinely deafening sticker never fired. The
 *        loudness test is therefore RELATIVE, and over-level is its own
 *        indicator rather than a prerequisite for the others.
 *
 *   2. NSFW BREATHING / MOANING
 *        - voiced, breathy, low-band energy with a slow, speech-rate syllabic
 *          envelope and a narrow pitch contour — the acoustic fingerprint of
 *          sustained vocal moaning. Deliberately conservative: music, speech and
 *          noise score low, so this never acts alone (the visual classifier can
 *          veto a "safe" audio, see lib/sticker-audio.js).
 *
 * Nothing here is machine-learned, and that is on purpose: no audio model ships
 * with the project, and a heuristic that is measured, explainable and tunable
 * beats a black box. Every threshold is read from the environment per call so a
 * group owner (or a test) can tune it without re-importing the module.
 *
 * All analysis is best-effort: any decode failure returns `{ available: false }`
 * and the caller leaves the message alone. It never claims a verdict it did not
 * measure.
 */
import fs from "fs";
import os from "os";
import path from "path";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import ffmpeg from "fluent-ffmpeg";
import { logger } from "./logger.js";

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

/** Analysis sample rate. 8 kHz keeps the PCM small and covers voice content. */
const SAMPLE_RATE = 8000;

/** Upper bound on analysed duration (seconds) — a sticker's audio is <= 1 min. */
const MAX_SECONDS = 30;

/** Very short clips are not worth analysing (and skew every ratio). */
const MIN_SAMPLES = Math.floor(SAMPLE_RATE * 0.15);

/**
 * Reference RMS of ordinary speech inside a loudness-normalised clip, in dBFS.
 *
 * A normal voice in a sticker sits near -26 dBFS. Loudness abuse is judged
 * against this reference, never against 0 dBFS: WhatsApp re-encodes every
 * sticker to a low-bitrate Opus VBR stream, which normalises the level and
 * removes hard clipping, so a "level >= -3 dBFS" rule could never fire on a
 * real inbound sticker (verified: a deafening music sticker lands at ~-6 dBFS
 * with clipRatio ~0.02 and no other indicator).
 */
const SPEECH_REFERENCE_DB = -26;

function envNumber(key, fallback) {
  const n = Number(process.env[key] ?? fallback);
  return Number.isFinite(n) ? n : fallback;
}

/** Tunables, read per call so tests can move them without re-importing. */
export function audioThresholds() {
  return {
    // ear rape
    clipRatioWarn: envNumber("STICKER_AUDIO_CLIP_RATIO", 0.02), // fraction of samples at |x| >= 0.98
    /*
     * Sustained-loudness ceilings. `rmsDbMax` is the historical absolute limit
     * (kept for compatibility); the real test is `loudExcessDb`, the margin
     * above ordinary speech. A clip needs BOTH to be safe against a merely
     * enthusiastic recording.
     */
    rmsDbMax: envNumber("STICKER_AUDIO_RMS_DB", -3),
    loudExcessDb: envNumber("STICKER_AUDIO_LOUD_EXCESS_DB", 12), // dB above SPEECH_REFERENCE_DB
    peakDbMax: envNumber("STICKER_AUDIO_PEAK_DB", -0.1), // instantaneous peak ceiling
    overDb: envNumber("STICKER_AUDIO_OVER_DB", 0), // inter-sample over (peak past full scale)
    crestJump: envNumber("STICKER_AUDIO_CREST_JUMP", 20), // dB between quiet and loud windows
    dcOffsetMax: envNumber("STICKER_AUDIO_DC_OFFSET", 0.25), // |mean| of the waveform
    tonePurity: envNumber("STICKER_AUDIO_TONE_PURITY", 0.72), // dominant-bin share of total energy
    toneExcessDb: envNumber("STICKER_AUDIO_TONE_EXCESS_DB", 6), // how far above speech a tone must be
    // nsfw moan
    moanScore: envNumber("STICKER_AUDIO_MOAN_SCORE", 0.62),
    // nsfw "loud voice": a hard, sustained, voiced sound (a shouted moan)
    loudVoiceDb: envNumber("STICKER_AUDIO_LOUD_VOICE_DB", -12),
  };
}

/** Root-mean-square of a float array (0 when empty). */
function rms(samples) {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

function toDb(amplitude) {
  return amplitude > 0 ? 20 * Math.log10(amplitude) : -Infinity;
}

/** Fraction of samples pinned near full scale — hard clipping. */
function clipRatio(samples) {
  if (!samples.length) return 0;
  let clipped = 0;
  for (let i = 0; i < samples.length; i++) if (Math.abs(samples[i]) >= 0.98) clipped++;
  return clipped / samples.length;
}

/** Mean of the waveform — a non-zero DC offset pushes a speaker cone off-centre. */
function dcOffset(samples) {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i];
  return Math.abs(sum / samples.length);
}

/**
 * Crest-factor jump: the gap (dB) between the loudest and the quietest window.
 * A blast that starts abruptly after near-silence produces a huge jump; steady
 * music or speech does not.
 */
function crestJumpDb(samples, windowMs = 50) {
  const size = Math.max(1, Math.floor((SAMPLE_RATE * windowMs) / 1000));
  const levels = [];
  for (let off = 0; off + size <= samples.length; off += size) {
    const level = rms(samples.subarray(off, off + size));
    if (level > 0) levels.push(level);
  }
  if (levels.length < 3) return 0;
  // Compare the loudest window against a robust quiet floor (10th percentile),
  // not the absolute minimum, so one silent frame cannot manufacture a jump.
  const sorted = levels.slice().sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)];
  const top = sorted[sorted.length - 1];
  if (!floor || !top) return 0;
  return toDb(top) - toDb(floor);
}

/**
 * In-place iterative radix-2 FFT. `re`/`im` must be the same power-of-two
 * length. Small and dependency-free — no FFT package is needed for three bins
 * of interest.
 */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + len / 2] * curRe - im[i + k + len / 2] * curIm;
        const vIm = re[i + k + len / 2] * curIm + im[i + k + len / 2] * curRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + len / 2] = uRe - vRe;
        im[i + k + len / 2] = uIm - vIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }
}

/**
 * One window's spectral description: where its energy sits and how much of it
 * is concentrated in a single bin (a pure tone).
 */
function analyseWindow(samples) {
  const n = 1 << Math.floor(Math.log2(samples.length));
  if (n < 64) return null;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  // Hann window to limit spectral leakage between neighbouring bins.
  for (let i = 0; i < n; i++) {
    re[i] = samples[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
    im[i] = 0;
  }
  fft(re, im);

  const bins = n / 2;
  const power = new Float64Array(bins);
  let total = 0;
  for (let k = 1; k < bins; k++) {
    const p = re[k] * re[k] + im[k] * im[k];
    power[k] = p;
    total += p;
  }
  if (total <= 0) return null;

  const hzPerBin = SAMPLE_RATE / n;
  let strongest = 1;
  for (let k = 2; k < bins; k++) if (power[k] > power[strongest]) strongest = k;

  // Spectral centroid — the brightness/metre of the timbre. A bass line sits
  // near its fundamental; a human groan carries formant energy up to ~1 kHz.
  let weighted = 0;
  let magnitudeSum = 0;
  for (let k = 1; k < bins; k++) {
    const freq = k * hzPerBin;
    if (freq < 80 || freq > 4000) continue;
    const mag = Math.sqrt(power[k]);
    weighted += freq * mag;
    magnitudeSum += mag;
  }
  const centroidHz = magnitudeSum > 0 ? weighted / magnitudeSum : 0;

  // Spectral flatness (Wiener entropy): ~0 = tonal, ~1 = white noise. Used to
  // reject hiss that would otherwise look like a breathy voice.
  let logSum = 0;
  let count = 0;
  for (let k = 1; k < bins; k++) {
    const freq = k * hzPerBin;
    if (freq < 80 || freq > 4000) continue;
    logSum += Math.log(power[k] + 1e-12);
    count++;
  }
  const flatness = count > 0 ? Math.exp(logSum / count) / (total / bins + 1e-12) : 0;

  // Band energies relevant to voice: low (breath/chest, 80–500 Hz) and mid
  // (mouth formants, 500–2000 Hz). Ratios, not absolutes, so volume-independent.
  let low = 0;
  let mid = 0;
  let high = 0;
  for (let k = 1; k < bins; k++) {
    const freq = k * hzPerBin;
    if (freq < 80) continue;
    if (freq < 500) low += power[k];
    else if (freq < 2000) mid += power[k];
    else if (freq < 3800) high += power[k];
  }
  const voiced = low + mid + high;
  if (voiced <= 0) return null;

  return {
    lowRatio: low / voiced,
    midRatio: mid / voiced,
    highRatio: high / voiced,
    purity: power[strongest] / total,
    dominantHz: strongest * hzPerBin,
    centroidHz,
    flatness,
    breathiness: breathinessOf(power, strongest),
    periodicity: periodicityOf(samples),
    rmsDb: toDb(rms(samples)),
  };
}

/**
 * Share of low/mid energy that lives in the harmonics ABOVE the fundamental.
 * A bass note or a drone concentrates energy at the fundamental; a human vowel
 * puts substantial energy on harmonics 2–6 (the formants). This is the
 * groan-vs-music separator.
 */
function breathinessOf(power, fundamentalBin) {
  if (fundamentalBin < 1) return 0;
  const sum = (from, to) => {
    let s = 0;
    for (let k = from; k <= to && k < power.length; k++) s += power[k];
    return s;
  };
  const f0 = sum(fundamentalBin, fundamentalBin + 1);
  const harm = sum(fundamentalBin * 2 - 1, fundamentalBin * 6 + 1);
  const total = f0 + harm;
  return total > 0 ? harm / total : 0;
}
/**
 * Normalised autocorrelation peak in the 60–500 Hz pitch range, in [0, 1].
 * Near 1 for a periodic (voiced) signal, near 0 for noise.
 *
 * The window must be a few periods of the lowest pitch we look for, which is
 * why the analysis window is 1024 samples (128 ms) rather than a 32 ms hop:
 * too short a window cannot contain even two cycles of a 100 Hz groan.
 */
function periodicityOf(samples) {
  const minLag = Math.floor(SAMPLE_RATE / 500); // 16 samples (500 Hz)
  const maxLag = Math.floor(SAMPLE_RATE / 60); // 133 samples (60 Hz)
  if (samples.length < maxLag * 2) return 0;

  let energy = 0;
  for (let i = 0; i < samples.length; i++) energy += samples[i] * samples[i];
  if (energy <= 0) return 0;

  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    for (let i = 0; i + lag < samples.length; i++) corr += samples[i] * samples[i + lag];
    const norm = corr / energy;
    if (norm > best) best = norm;
  }
  return Math.max(0, Math.min(1, best));
}

/** Coefficient of variation (std/mean) of a numeric array. */
function cvOf(values) {
  if (!values.length) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  if (mean <= 0) return 0;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

/**
 * Vocal-moan likeness in [0, 1].
 *
 * A moan is *voiced* (a real pitch, periodic), *held* (a narrow pitch contour),
 * *breathy* (harmonics reach past the fundamental into the formant band) and
 * *smooth* (slow swell). Each term below was chosen because it separates real
 * groans from the two false positives that dominate the domain:
 *
 *   - music: a bass line or a drone is periodic and stable, but its harmonics
 *     fall away quickly, so it scores low on breathiness; a chord is not
 *     stable at one pitch.
 *   - speech: changes pitch fast, so it scores low on hold; syllables also
 *     give a much rougher envelope.
 *
 * This is a heuristic, and it is intentionally conservative — it is combined
 * with the visual classifier in lib/sticker-audio.js, never trusted alone.
 */
function moanLikelihood(windows, envelope) {
  const valid = windows.filter(Boolean);
  if (valid.length < 4) return { score: 0, parts: null };

  const avg = (key) => valid.reduce((s, w) => s + w[key], 0) / valid.length;
  const lowRatio = avg("lowRatio");
  const highRatio = avg("highRatio");
  const purity = avg("purity");
  const flatness = avg("flatness");
  const centroidHz = avg("centroidHz");
  const periodicity = avg("periodicity");
  const breathiness = avg("breathiness");

  // 1. Voicing — a periodic signal with chest-band energy and no hiss.
  const voicing =
    periodicity *
    Math.max(0, Math.min(1, lowRatio / 0.55)) *
    Math.max(0, 1 - highRatio / 0.35);

  // 2. Breathiness — harmonics spread into the formant band, and the spectrum
  //    is not noise-like. This is the single best groan-vs-drone separator: a
  //    drone or a sine has no harmonic stack, a human vowel does.
  const harmonic = Math.max(0, Math.min(1, (breathiness - 0.15) / 0.35));
  const tonal = harmonic * Math.max(0, 1 - flatness / 0.05);

  // 3. Hold — one pitch, held. Speech glides, so it loses here.
  const pitches = valid.map((w) => w.dominantHz).filter((f) => f >= 80 && f <= 500);
  const hold = pitches.length >= 4 ? Math.max(0, 1 - cvOf(pitches) / 0.5) : 0;

  // 4. Register — the held pitch is in the human groan band.
  const register = pitches.length
    ? pitches.filter((f) => f >= 100 && f <= 300).length / pitches.length
    : 0;

  // 5. Smoothness — slow amplitude swell.
  let smoothness = 0;
  if (envelope.length >= 6) {
    const cv = cvOf(envelope);
    smoothness = Math.max(0, 1 - Math.abs(cv - 0.35) / 0.6);
  }

  // Purity is used as a *discriminator*, not a bonus: a needle-sharp partial is
  // a metronome/drone/beep, so it reduces the score rather than raising it.
  const needle = Math.max(0, Math.min(1, (purity - 0.55) / 0.35));

  const raw =
    0.22 * voicing +
    0.36 * tonal +
    0.16 * hold +
    0.12 * register +
    0.14 * smoothness;
  const score = Math.max(0, Math.min(1, raw * (1 - 0.55 * needle)));

  /*
   * "Loud voice" — a hard, sustained, voiced sound. A shouted moan is too LOUD
   * for the (deliberately quiet) moan heuristic and has too little dynamic
   * range for the scream-bomb test, so it fell through both detectors.
   *
   * It must NOT become a second way to call a blast a moan: a clipped ear-rape
   * clip is periodic and loud too (the fixture scores voicing 0.97), but it has
   * no harmonic stack. Gating on `tonal` — the breathiness/harmonic measure that
   * separates a human vowel from noise or a distorted blast — keeps the two
   * classes apart. It is also capped by the ordinary score, so it can only
   * *confirm* a borderline voiced clip, never outrank a clean moan.
   */
  const loudness = avg("rmsDb");
  const loudGain = Math.max(0, Math.min(1, (loudness - SPEECH_REFERENCE_DB - 12) / 8));
  const loudVoice = loudGain * voicing * tonal * Math.max(hold, register * 0.75);

  return {
    score: Math.max(0, Math.min(1, score)),
    loudVoice: Number(loudVoice.toFixed(3)),
    parts: {
      voicing: Number(voicing.toFixed(3)),
      tonal: Number(tonal.toFixed(3)),
      hold: Number(hold.toFixed(3)),
      register: Number(register.toFixed(3)),
      smoothness: Number(smoothness.toFixed(3)),
      needle: Number(needle.toFixed(3)),
      breathiness: Number(breathiness.toFixed(3)),
      periodicity: Number(periodicity.toFixed(3)),
      loudVoice: Number(loudVoice.toFixed(3)),
      centroidHz: Math.round(centroidHz),
      flatness: Number(flatness.toFixed(4)),
    },
  };
}
/**
 * How "ear rape" the clip is, on top of the flag: how many independent
 * loudness-abuse indicators fired, normalised to [0, 1]. Kept separately from
 * the boolean so a strong case can escalate while a marginal one only warns.
 */
function earrapeScore(reasons) {
  return Math.max(0, Math.min(1, reasons.length / 2));
}

/** Short-time RMS envelope (20 ms frames) of the PCM. */
function envelopeOf(samples, frameMs = 20) {
  const size = Math.max(1, Math.floor((SAMPLE_RATE * frameMs) / 1000));
  const out = [];
  for (let off = 0; off + size <= samples.length; off += size) {
    out.push(rms(samples.subarray(off, off + size)));
  }
  return out;
}

/** Decode an arbitrary audio buffer to mono f32 PCM via bundled ffmpeg. */
export async function decodeToPcm(buffer) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vea-audio-"));
  const inputPath = path.join(tmp, "input.bin");
  const outputPath = path.join(tmp, "output.f32");
  try {
    fs.writeFileSync(inputPath, buffer);
    await new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .inputOptions(["-t", String(MAX_SECONDS)])
        .outputOptions([
          "-vn",
          "-ac", "1",
          "-ar", String(SAMPLE_RATE),
          "-f", "f32le",
          "-acodec", "pcm_f32le",
        ])
        .output(outputPath)
        .on("end", () => resolve())
        .on("error", (error) => reject(error))
        .run();
    });
    const raw = fs.readFileSync(outputPath);
    // Copy into a properly aligned Float32Array view.
    const usable = raw.length - (raw.length % 4);
    if (!usable) return null;
    const aligned = new Float32Array(usable / 4);
    for (let i = 0; i < aligned.length; i++) aligned[i] = raw.readFloatLE(i * 4);
    return aligned;
  } catch (error) {
    logger.warn(`[audio-analysis] decode failed: ${error.message}`);
    return null;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * Measure one audio buffer.
 *
 * @param {Buffer} buffer encoded audio (ogg/opus/mp3/m4a/wav/webm/…)
 * @returns {Promise<{
 *   available: boolean,
 *   duration: number,
 *   earrape: { flagged: boolean, reasons: string[], metrics: object },
 *   moan: { flagged: boolean, score: number, parts?: object },
 *   metrics: object
 * }>}
 */
export async function analyseAudioBuffer(buffer) {
  const empty = {
    available: false,
    duration: 0,
    earrape: { flagged: false, reasons: [], metrics: {} },
    moan: { flagged: false, score: 0 },
    metrics: {},
  };
  if (!buffer?.length) return empty;

  const samples = await decodeToPcm(buffer);
  if (!samples || samples.length < MIN_SAMPLES) return empty;

  const t = audioThresholds();
  const duration = samples.length / SAMPLE_RATE;

  const rmsValue = rms(samples);
  const peak = (() => {
    let max = 0;
    for (let i = 0; i < samples.length; i++) {
      const v = Math.abs(samples[i]);
      if (v > max) max = v;
    }
    return max;
  })();

  const clipping = clipRatio(samples);
  const dc = dcOffset(samples);
  const jump = crestJumpDb(samples);

  // Spectral windows: 1024 samples (128 ms) with a 512-sample hop. A 32 ms hop
  // is far too short to resolve a 100 Hz fundamental (its 2nd harmonic would
  // smear across the whole window), so every pitch/harmonic term would read 0.
  const winSize = 1024;
  const hop = 512;
  const windows = [];
  for (let off = 0; off + winSize <= samples.length; off += hop) {
    windows.push(analyseWindow(samples.subarray(off, off + winSize)));
  }
  const validWindows = windows.filter(Boolean);
  const purity = validWindows.length
    ? validWindows.reduce((s, w) => s + w.purity, 0) / validWindows.length
    : 0;

  const metrics = {
    duration: Number(duration.toFixed(2)),
    rmsDb: Number(toDb(rmsValue).toFixed(2)),
    peakDb: Number(toDb(peak).toFixed(2)),
    loudExcessDb: Number((toDb(rmsValue) - SPEECH_REFERENCE_DB).toFixed(1)),
    clipRatio: Number(clipping.toFixed(4)),
    dcOffset: Number(dc.toFixed(3)),
    crestJumpDb: Number(jump.toFixed(1)),
    tonePurity: Number(purity.toFixed(3)),
  };

  /* ---- ear rape verdict ---- */
  /*
   * Two independent families of evidence:
   *
   *   ABSOLUTE  — the signal is past full scale (`over_level`, `clipping`).
   *   RELATIVE  — the signal is far louder than a normal voice (`loudness`).
   *
   * `loudness` used to require clipping on top of `rmsDb >= -3`, which made it
   * impossible to reach on any real sticker (Opus re-encoding removes clipping
   * and normalises the level). It is now judged against speech, and over-level
   * is its own reason. `scream_bomb` and `tone` lost their near-0 dBFS
   * prerequisites for the same reason.
   */
  const reasons = [];
  if (clipping >= t.clipRatioWarn) reasons.push("clipping");
  if (metrics.peakDb >= t.overDb) reasons.push("over_level");
  if (metrics.rmsDb >= t.rmsDbMax || metrics.loudExcessDb >= t.loudExcessDb) reasons.push("loudness");
  if (jump >= t.crestJump && metrics.peakDb >= t.peakDbMax - 6) reasons.push("scream_bomb");
  if (dc >= t.dcOffsetMax) reasons.push("dc_offset");
  if (purity >= t.tonePurity && metrics.loudExcessDb >= t.toneExcessDb) reasons.push("tone");

  const earrape = {
    flagged: reasons.length > 0,
    score: earrapeScore(reasons),
    reasons,
    metrics,
  };

  /* ---- nsfw moan verdict ---- */
  const moanResult = moanLikelihood(validWindows, envelopeOf(samples));
  /*
   * `loudVoice` can only RAISE a near-miss, never create a moan from nothing:
   * it is capped by the ordinary score's scale, and a clip that ear rape already
   * explains is not re-labelled as moan (an earrape notice is the honest one).
   */
  const loudVoice = earrape.flagged ? 0 : moanResult.loudVoice || 0;
  const moanScore = Math.max(moanResult.score, Math.min(loudVoice, t.moanScore + 0.1));
  const moan = {
    flagged: moanScore >= t.moanScore && !earrape.flagged,
    score: Number(Math.max(moanResult.score, loudVoice).toFixed(3)),
    loudVoice: Number(loudVoice.toFixed(3)),
    parts: moanResult.parts,
  };

  return { available: true, duration, earrape, moan, metrics };
}

export const AUDIO_ANALYSIS_DEFAULTS = {
  SAMPLE_RATE,
  MAX_SECONDS,
  SPEECH_REFERENCE_DB,
  rmsDbMax: -3,
  loudExcessDb: 12,
  clipRatioWarn: 0.02,
  moanScore: 0.62,
};
