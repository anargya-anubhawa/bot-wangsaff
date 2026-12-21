/**
 * VEA — real WhatsApp calls via `baileys-voip` (Baileys 7.2+).
 *
 * Baileys itself cannot place calls; the separate `baileys-voip` package
 * (whatsapp-rust calling stack in WASM) adds 1:1 + group voice/video calls
 * on top of an existing socket: `createCallManager(sock)`, `calls.place()`,
 * `createAudioPlayer()` / `createVideoPlayer()` with media resources.
 *
 * The import is LAZY and fault-tolerant: if `baileys-voip` (or its
 * `node-datachannel` relay dialer) is not installed yet, `placeRealCall`
 * throws a clear error and callers fall back to sending a joinable
 * call-link message instead. One manager per socket, created on first use.
 */
import { spawnSync } from "child_process";
import { getDatabase } from "./database.js";
import { logger } from "./logger.js";
import config from "../config.js";

let voipModule = null;
let voipLoadError = null;
let ffmpegChecked = false;

/** Point baileys-voip's FFmpeg lookup at the bundled binary when needed. */
async function ensureFfmpegPath() {
  if (ffmpegChecked) return;
  ffmpegChecked = true;
  if (process.env.FFMPEG_PATH) return;
  try {
    const probe = spawnSync("ffmpeg", ["-version"], { timeout: 3000 });
    if (probe.status === 0) return; // system ffmpeg on PATH is fine
  } catch {
    /* fall through to the bundled binary */
  }
  try {
    const installer = (await import("@ffmpeg-installer/ffmpeg")).default;
    if (installer?.path) process.env.FFMPEG_PATH = installer.path;
  } catch {
    /* no ffmpeg anywhere — audio/video resources will surface their own error */
  }
}

async function loadVoip() {
  if (voipModule) return voipModule;
  if (voipLoadError) throw voipLoadError;
  try {
    voipModule = await import("baileys-voip");
    return voipModule;
  } catch (error) {
    voipLoadError = new Error(
      `baileys-voip tidak tersedia (${error.message}). Jalankan: npm install baileys-voip node-datachannel`,
    );
    throw voipLoadError;
  }
}

/** Is the anti-call setting currently on? (same source as core/connection) */
function antiCallEnabled() {
  try {
    const stored = getDatabase().setting("antiCall");
    if (stored != null) return stored === true;
  } catch {
    /* database not ready */
  }
  return config.features?.antiCall === true;
}

const managers = new WeakMap(); // sock -> CallManager
const active = new Map(); // callId -> { call, targetJid, mode, title, startedAt, players }

/** Get (or lazily create) the call manager for a socket. */
export async function getCallManager(sock) {
  if (!sock) throw new Error("Socket WhatsApp belum siap.");
  if (managers.has(sock)) return managers.get(sock);
  const voip = await loadVoip();
  await ensureFfmpegPath();
  const manager = voip.createCallManager(sock);
  manager.on("error", (error) => logger.warn(`[voip] call manager: ${error?.message || error}`));
  /* Preserve the anti-call behaviour: decline incoming offers when anti-call
     is on; otherwise leave them ringing on the owner's phone untouched. */
  manager.on("incoming", async (offer) => {
    try {
      if (antiCallEnabled()) await offer.reject();
    } catch (error) {
      logger.warn(`[voip] incoming call handling: ${error?.message || error}`);
    }
  });
  managers.set(sock, manager);
  return manager;
}

/** True when a call manager already owns this socket's call stanzas. */
export function hasCallManager(sock) {
  return Boolean(sock && managers.has(sock));
}

/** Calls currently placed by this process. */
export function listActiveCalls() {
  return [...active.values()].map(({ call, targetJid, mode, title, startedAt }) => ({
    id: call.id,
    targetJid,
    mode,
    title,
    startedAt,
    status: call.status,
  }));
}

/**
 * Place a REAL WhatsApp call (1:1, or a group call when the target is a
 * group jid) and play library media into it once media flows.
 *
 * Resolves as soon as the offer is out (`Offering`); answering/ringing is
 * tracked on the call itself — use the returned `call` or `.call hangup`.
 */
export async function placeRealCall(sock, { targetJid, mode = "audio", entry = null } = {}) {
  if (!targetJid) throw new Error("Target panggilan kosong.");
  const voip = await loadVoip();
  const manager = await getCallManager(sock);
  const video = mode === "video";
  const isGroup = String(targetJid).endsWith("@g.us");

  const call = isGroup
    ? await manager.placeGroupCall(targetJid, { video })
    : await manager.place(targetJid, { video });

  const players = [];
  try {
    if (entry && entry.kind === "video" && video) {
      const videoPlayer = voip.createVideoPlayer();
      call.subscribe(videoPlayer);
      videoPlayer.play(voip.createVideoResource(entry.path, { width: 640, height: 360, fps: 15 }));
      players.push(videoPlayer);
      const audioPlayer = voip.createAudioPlayer(); // the clip's own sound
      call.subscribe(audioPlayer);
      audioPlayer.play(voip.createAudioResource(entry.path));
      players.push(audioPlayer);
    } else if (entry) {
      const audioPlayer = voip.createAudioPlayer();
      call.subscribe(audioPlayer);
      audioPlayer.play(voip.createAudioResource(entry.path));
      players.push(audioPlayer);
    }
  } catch (error) {
    logger.warn(`[voip] media setup for ${call.id}: ${error.message}`);
  }

  const record = {
    call,
    targetJid,
    mode: video ? "video" : "audio",
    title: entry?.title || null,
    startedAt: new Date().toISOString(),
    players,
  };
  active.set(call.id, record);
  call.on("error", (error) => logger.warn(`[voip] call ${call.id}: ${error?.message || error}`));
  call.on(voip.CallStatus.Ended, (_from, state) => {
    for (const p of players) {
      try {
        p.stop();
      } catch {
        /* already idle */
      }
    }
    active.delete(call.id);
    logger.info(`[voip] call ${call.id} ended ${JSON.stringify(state?.endReason || {})}`);
  });
  logger.info(`[voip] placing ${record.mode} call ${call.id} → ${targetJid}${entry ? ` media=${entry.title}` : ""}`);
  return { call, record };
}

/** Hang up a placed call by id or target jid. Returns true when found. */
export async function hangupCall(idOrTarget) {
  const key = String(idOrTarget || "");
  const record = active.get(key) || [...active.values()].find((r) => r.targetJid === key);
  if (!record) return false;
  try {
    await record.call.hangup();
  } catch {
    /* already ended */
  }
  active.delete(record.call.id);
  return true;
}
