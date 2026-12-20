/**
 * VEA — prayer-time reminders (pengingat waktu sholat)
 *
 * Fetches the day's prayer schedule for the configured city from the public
 * myquran.com API, caches it for the rest of the local day, and sends a notice
 * to every group that has the per-group `notifSholat` flag enabled.
 *
 * Settings (database `settings`):
 *   autoSholatKota    { nama, id } — city chosen by the owner (`id` = myquran city id)
 *
 * There is deliberately NO global/master switch: enablement is manual and
 * per-group only. Per-group flag: `group.notifSholat === true` with the
 * group registered (`status === "active"`). A group without the flag does
 * NOT receive notices. (A stale legacy `autoSholat` key in old databases is
 * simply ignored.)
 *
 * Delivery is de-duplicated per (city, date, prayer) via the in-memory
 * `lastFired` map — a restart inside the same minute may re-send once, which is
 * acceptable and keeps the code free of extra database writes.
 */
import { getDatabase } from "./database.js";
import { getConfiguredTimezone, getCurrentTimeParts } from "./settings.js";
import { logger } from "./logger.js";
import { getSocket } from "../core/connection.js";

const API_BASE = "https://api.myquran.com/v2/sholat";

/** Prayer keys as they appear in the myquran `jadwal` object (lower-case). */
export const PRAYERS = [
  { key: "imsak", label: "Imsak" },
  { key: "subuh", label: "Subuh" },
  { key: "dzuhur", label: "Dzuhur" },
  { key: "ashar", label: "Ashar" },
  { key: "maghrib", label: "Maghrib" },
  { key: "isya", label: "Isya" },
];

const DEFAULT_CITY = { nama: "KOTA JAKARTA", id: "1301" };

/** in-memory cache of the fetched schedule: `{ cityId, dateKey, jadwal, lokasi }` */
let scheduleCache = null;
/** de-dup set: `${dateKey}|${cityId}|${prayerKey}` → true */
const lastFired = new Set();

const TTL_FAIL_MS = 5 * 60 * 1000;
let lastFailAt = 0;
let lastFailKey = "";

/**
 * How late a reminder may still fire. The scheduler ticks every 30s, so a
 * normal tick lands on the prayer's own minute; this window covers a stalled
 * event loop or a restart that happens a couple of minutes after prayer time.
 * It is deliberately short so a late notice never arrives confusingly late.
 */
export const CATCH_UP_MINUTES = 5;

const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

/* ─────────────────────────────── settings ─────────────────────────────── */

export function getPrayerCity() {
  try {
    const db = getDatabase();
    const kota = db.setting("autoSholatKota");
    if (kota && (kota.id || kota.nama)) {
      return { nama: String(kota.nama || "").trim() || DEFAULT_CITY.nama, id: String(kota.id || "").trim() || DEFAULT_CITY.id };
    }
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_CITY };
}

export function setPrayerCity(kota) {
  const db = getDatabase();
  const value = {
    nama: String(kota?.nama || "").trim() || DEFAULT_CITY.nama,
    id: String(kota?.id || "").trim() || DEFAULT_CITY.id,
  };
  db.setting("autoSholatKota", value);
  scheduleCache = null;
  return value;
}

/* No global/master switch by design: reminders are enabled manually per
   group (`group.notifSholat`). The old `autoSholat` setting is gone; any
   stale value left in existing databases is ignored. */

/* ──────────────────────────────── fetching ─────────────────────────────── */

async function fetchJson(url) {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (VEA WhatsApp Bot)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Search the myquran city list by name → `{ id, lokasi }` or null. */
export async function findCity(query) {
  const q = String(query || "").trim();
  if (!q) return null;
  const data = await fetchJson(`${API_BASE}/kota/cari/${encodeURIComponent(q)}`);
  const list = Array.isArray(data?.data) ? data.data : [];
  if (!list.length) return null;
  const first = list[0];
  return { id: String(first.id), nama: String(first.lokasi || first.nama || q).trim() };
}

function todayKey() {
  const tz = getConfiguredTimezone();
  return getCurrentTimeParts(tz).ddmmyyyy;
}

/**
 * The day's schedule for the configured city, cached for the local day.
 * Returns `{ lokasi, jadwal: { subuh: "04:12", ... } }` or null on failure.
 */
export async function getTodaySchedule({ force = false } = {}) {
  const city = getPrayerCity();
  const dateKey = todayKey();

  if (!force && scheduleCache?.cityId === city.id && scheduleCache?.dateKey === dateKey) {
    return scheduleCache;
  }

  /* avoid hammering the API when it is down or the network is offline */
  const failKey = `${city.id}|${dateKey}`;
  if (!force && lastFailKey === failKey && Date.now() - lastFailAt < TTL_FAIL_MS) return null;

  const [y, m, d] = dateKey.split(".").reverse(); // ddmmyyyy → yyyy, mm, dd
  const data = await fetchJson(`${API_BASE}/jadwal/${city.id}/${y}/${m}/${d}`);
  const jadwal = data?.data?.jadwal;
  if (!jadwal || typeof jadwal !== "object") {
    lastFailKey = failKey;
    lastFailAt = Date.now();
    // Logged once per failure window (the early return above throttles the
    // rest): a silently-dead myquran fetch must be diagnosable from logs.
    logger.warn(
      `[prayer] jadwal untuk ${city.nama} (${dateKey}) gagal diambil dari myquran.com — ` +
        `pengingat ditunda, dicoba lagi dalam ${TTL_FAIL_MS / 60000} menit.`,
    );
    return null;
  }

  scheduleCache = {
    cityId: city.id,
    dateKey,
    lokasi: String(data.data.lokasi || city.nama),
    daerah: String(data.data.daerah || ""),
    tanggal: String(jadwal.tanggal || ""),
    jadwal,
  };
  return scheduleCache;
}

/** HH:MM of a prayer for today, or null when unknown. */
export function prayerTime(schedule, key) {
  const v = schedule?.jadwal?.[key];
  if (typeof v !== "string") return null;
  const match = v.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

/* ─────────────────────────────── rendering ─────────────────────────────── */

function renderNotice(prayerLabel, schedule) {
  const lines = [];
  lines.push(`🕌 *WAKTU ${prayerLabel.toUpperCase()}*`);
  lines.push("");
  lines.push(`> ${schedule.lokasi}${schedule.daerah ? `, ${schedule.daerah}` : ""}`);
  lines.push(`> ${schedule.tanggal || todayKey()}`);
  lines.push("");
  for (const p of PRAYERS) {
    const t = prayerTime(schedule, p.key);
    if (!t) continue;
    const mark = p.key === prayerLabel.toLowerCase() ? "👉" : "•";
    lines.push(`${mark} ${p.label}: \`${t}\``);
  }
  lines.push("");
  lines.push("_Semoga ibadah kita diterima. • Pengingat otomatis VEA_");
  return lines.join("\n");
}

/* ────────────────────────────────── tick ────────────────────────────────── */

/** Groups that should receive the reminder: registered + `notifSholat` true. */
export function reminderGroups(db) {
  const out = [];
  for (const reg of db.listRegistrations()) {
    if (reg.status !== "active") continue;
    const group = db.getGroup(reg.jid) || {};
    if (group.notifSholat !== true) continue;
    out.push(reg.jid);
  }
  return out;
}

/**
 * Send reminders whose time equals the current local HH:MM.
 *
 * Called from the scheduler loop. Never throws — a network/API failure is
 * logged once per failure window and the tick continues.
 */
let lastNoTargetWarnAt = 0;
const NO_TARGET_WARN_MS = 60 * 60 * 1000;

export async function checkPrayerReminders(sockOverride = null) {
  let db;
  try {
    db = getDatabase();
  } catch {
    return 0;
  }

  const sock = sockOverride || getSocket();
  if (!sock) return 0;

  const targets = reminderGroups(db);

  if (!targets.length) {
    if (Date.now() - lastNoTargetWarnAt > NO_TARGET_WARN_MS) {
      lastNoTargetWarnAt = Date.now();
      logger.warn(
        "[prayer] tidak ada grup dengan .notifsholat on — " +
          "jalankan .notifsholat on di grup tujuan agar pengingat terkirim.",
      );
    }
    return 0;
  }

  const schedule = await getTodaySchedule();
  if (!schedule) return 0;

  const timezone = getConfiguredTimezone();
  const { hhmm } = getCurrentTimeParts(timezone);
  const nowMinutes = toMinutes(hhmm);
  const dateKey = schedule.dateKey;
  const city = getPrayerCity();

  let sent = 0;
  for (const p of PRAYERS) {
    const prayerMinutes = toMinutes(prayerTime(schedule, p.key));
    if (prayerMinutes === null || nowMinutes === null) continue;
    const late = nowMinutes - prayerMinutes;
    if (late < 0 || late > CATCH_UP_MINUTES) continue;
    const firedKey = `${dateKey}|${city.id}|${p.key}`;
    if (lastFired.has(firedKey)) continue;
    lastFired.add(firedKey);

    const text = renderNotice(p.label, schedule);
    for (const jid of targets) {
      try {
        await sock.sendMessage(jid, { text });
        sent++;
      } catch (error) {
        logger.warn(`[prayer] gagal kirim ${p.key} ke ${jid}: ${error.message}`);
      }
    }
    logger.info(`[prayer] ${p.label} ${hhmm} → ${targets.length} grup`);
  }

  /* bound memory: the key includes the date, so prune old days cheaply */
  if (lastFired.size > 500) {
    const keep = new Set([...lastFired].filter((k) => k.startsWith(dateKey)));
    lastFired.clear();
    for (const k of keep) lastFired.add(k);
  }

  return sent;
}

/** Test helper: forget cached schedule and fired state. */
export function resetPrayerState() {
  scheduleCache = null;
  lastFired.clear();
  lastFailAt = 0;
  lastFailKey = "";
  lastNoTargetWarnAt = 0;
}
