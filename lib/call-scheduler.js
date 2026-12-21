/**
 * VEA — scheduled `.call` delivery.
 *
 * Call schedules live in the `callSchedules` setting (object keyed by id),
 * mirroring the message scheduler's HH:MM + recurrence model (daily /
 * weekly <weekday> / once <dd.mm.yyyy>) in the configured timezone:
 *
 *   { id, targetToken, targetJid, mode: "audio"|"video",
 *     mediaQuery, mediaName, sendTime, recurrence, recurrenceValue,
 *     active, createdBy, createdAt, lastFiredAt }
 *
 * `checkCallSchedules()` runs from the main scheduler tick, with the same
 * 5-minute catch-up window, so a restart around the scheduled minute does
 * not drop a call.
 */
import { getDatabase } from "./database.js";
import { getConfiguredTimezone, getCurrentTimeParts } from "./settings.js";
import { logger } from "./logger.js";
import { findMedia, sendCallDelivery } from "./call-media.js";
import { placeRealCall } from "./voip.js";

export const CALL_SCHEDULE_CATCH_UP_MINUTES = 5;
export const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export function isValidHHMM(v) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ""));
}

export function isValidOnceDate(v) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(v || ""));
  if (!m) return false;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return d.getFullYear() === Number(m[3]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[1]);
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}

export function isDueCall(sendTime, hhmm) {
  const target = toMinutes(sendTime);
  const now = toMinutes(hhmm);
  if (target === null || now === null) return false;
  const diff = now - target;
  return diff >= 0 && diff <= CALL_SCHEDULE_CATCH_UP_MINUTES;
}

export function recurrenceMatches(schedule, weekdayName, ddmmyyyy) {
  switch (schedule.recurrence) {
    case "daily":
      return true;
    case "weekly":
      return String(schedule.recurrenceValue || "").toLowerCase() === weekdayName;
    case "once":
      return schedule.recurrenceValue === ddmmyyyy;
    default:
      return false;
  }
}

function alreadyFiredToday(schedule, ddmmyyyy) {
  if (!schedule.lastFiredAt) return false;
  const timezone = getConfiguredTimezone();
  return getCurrentTimeParts(timezone, new Date(schedule.lastFiredAt)).ddmmyyyy === ddmmyyyy;
}

/** Load the call-schedule map from a database handle. */
export function loadCallSchedules(db) {
  try {
    const v = db.setting("callSchedules");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** Persist the call-schedule map. */
export function saveCallSchedules(db, map) {
  db.setting("callSchedules", map);
}

/**
 * Fire every due call schedule once. Returns the ids that fired.
 * `db`/`now` are injectable for tests; production uses the live database.
 */
export async function checkCallSchedules(sock, { db, mediaDirs, now } = {}) {
  const database = db || getDatabase();
  const schedules = loadCallSchedules(database);
  const timezone = getConfiguredTimezone();
  const { hhmm, weekdayName, ddmmyyyy } = getCurrentTimeParts(timezone, now || new Date());
  const fired = [];

  for (const schedule of Object.values(schedules)) {
    if (!schedule.active) continue;
    if (!isDueCall(schedule.sendTime, hhmm)) continue;
    if (!recurrenceMatches(schedule, weekdayName, ddmmyyyy)) continue;
    if (alreadyFiredToday(schedule, ddmmyyyy)) continue;

    try {
      let entry = null;
      if (schedule.mediaName || schedule.mediaQuery) {
        entry = findMedia(schedule.mediaName || schedule.mediaQuery, mediaDirs || {});
        if (!entry) {
          logger.warn(
            `[call-scheduler] media for ${schedule.id} not found (${schedule.mediaName || schedule.mediaQuery}); sending link only`,
          );
        }
      }
      const mode = schedule.mode === "video" ? "video" : "audio";
      try {
        await placeRealCall(sock, { targetJid: schedule.targetJid, mode, entry });
      } catch (error) {
        logger.warn(`[call-scheduler] real call unavailable for ${schedule.id} (${error.message}); fallback ke call-link`);
        await sendCallDelivery(sock, { targetJid: schedule.targetJid, mode, entry });
      }
      schedule.lastFiredAt = new Date().toISOString();
      if (schedule.recurrence === "once") schedule.active = false;
      fired.push(schedule.id);
      logger.info(`[call-scheduler] fired ${schedule.id} → ${schedule.targetJid} (${schedule.mode})`);
    } catch (error) {
      logger.warn(`[call-scheduler] ${schedule.id} failed: ${error.message}`);
    }
  }

  if (fired.length) saveCallSchedules(database, schedules);
  return fired;
}
