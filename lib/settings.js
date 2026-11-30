/**
 * VEA — runtime settings service
 *
 * A thin, typed façade over the `settings` collection for the global,
 * non-per-group knobs configured by the bot-config commands (bulk delay,
 * presence simulation, quote/revoke limits, timezone, animsticker options).
 * Everything is persisted through the database, so a restart keeps the values.
 */
import { getDatabase } from "./database.js";

function db() {
  return getDatabase();
}

function get(key, fallback) {
  try {
    const value = db().setting(key);
    return value === undefined || value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function set(key, value) {
  try {
    db().setting(key, value);
  } catch {
    /* database not ready */
  }
}

/* ─────────────────────────── bulk action delay ─────────────────────────── */

export const DEFAULT_BULK_MIN_MS = 500;
export const DEFAULT_BULK_MAX_MS = 1500;

export function getBulkActionDelayRange() {
  const min = Number(get("bulkDelayMin", DEFAULT_BULK_MIN_MS));
  const max = Number(get("bulkDelayMax", DEFAULT_BULK_MAX_MS));
  return [Number.isFinite(min) ? min : DEFAULT_BULK_MIN_MS, Number.isFinite(max) ? max : DEFAULT_BULK_MAX_MS];
}

export function setBulkActionDelayRange(min, max) {
  set("bulkDelayMin", String(min));
  set("bulkDelayMax", String(max));
}

/* ─────────────────────────── presence simulation ─────────────────────────── */

export const DEFAULT_PRESENCE_MIN_MS = 600;
export const DEFAULT_PRESENCE_MAX_MS = 1800;

export function isPresenceSimEnabled() {
  return get("presenceSim", true) !== false;
}

export function setPresenceSimEnabled(enabled) {
  set("presenceSim", !!enabled);
}

export function getPresenceDelayRange() {
  const min = Number(get("presenceDelayMin", DEFAULT_PRESENCE_MIN_MS));
  const max = Number(get("presenceDelayMax", DEFAULT_PRESENCE_MAX_MS));
  return [Number.isFinite(min) ? min : DEFAULT_PRESENCE_MIN_MS, Number.isFinite(max) ? max : DEFAULT_PRESENCE_MAX_MS];
}

export function setPresenceDelayRange(min, max) {
  set("presenceDelayMin", String(min));
  set("presenceDelayMax", String(max));
}

/* ─────────────────────────── quote limit ─────────────────────────── */

export const DEFAULT_QUOTE_MAX_CHARS = 100;
export const QUOTE_MAX_CHARS_CEILING = 200;

export function getQuoteMaxChars() {
  const value = Number(get("quoteMaxChars", DEFAULT_QUOTE_MAX_CHARS));
  return Number.isFinite(value) ? value : DEFAULT_QUOTE_MAX_CHARS;
}

export function setQuoteMaxChars(chars) {
  set("quoteMaxChars", String(chars));
}

/* ─────────────────────────── revoke limit ─────────────────────────── */

const MB = 1024 * 1024;
export const DEFAULT_REVOKE_MAX_BYTES = 5 * MB;
export const REVOKE_MAX_BYTES_CEILING = 50 * MB;

export function getRevokeMaxBytes() {
  const value = Number(get("revokeMaxBytes", DEFAULT_REVOKE_MAX_BYTES));
  return Number.isFinite(value) ? value : DEFAULT_REVOKE_MAX_BYTES;
}

export function setRevokeMaxBytes(bytes) {
  set("revokeMaxBytes", String(bytes));
}

/* ─────────────────────────── timezone ─────────────────────────── */

export const DEFAULT_TIMEZONE = "Asia/Jakarta";

export function getConfiguredTimezone() {
  return get("timezone", DEFAULT_TIMEZONE) || DEFAULT_TIMEZONE;
}

export function setConfiguredTimezone(timezone) {
  set("timezone", timezone);
}

/** True if `timezone` is an IANA name `Intl` actually recognises. */
export function isValidTimezone(timezone) {
  try {
    // eslint-disable-next-line no-new
    new Intl.DateTimeFormat("en-GB", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/** Current time parts in the configured timezone: { hhmm, weekdayName, ddmmyyyy }. */
export function getCurrentTimeParts(timezone = getConfiguredTimezone(), date = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    hhmm: `${parts.hour}:${parts.minute}`,
    weekdayName: (parts.weekday || "").toLowerCase(),
    ddmmyyyy: `${parts.day}.${parts.month}.${parts.year}`,
  };
}

/** Seconds until the next local midnight in the given timezone. */
export function secondsUntilNextMidnight(timezone = getConfiguredTimezone()) {
  const { hhmm } = getCurrentTimeParts(timezone);
  const [h, m] = hhmm.split(":").map(Number);
  return (24 * 60 - (h * 60 + m)) * 60;
}

/* ─────────────────────────── animsticker defaults ─────────────────────────── */

export function getAnimStickerOptions() {
  return get("animstickerOptions", "");
}

export function setAnimStickerOptions(options) {
  set("animstickerOptions", String(options || ""));
}

/* ─────────────────────────── feature scopes (registered | public) ─────────────────────────── */

export const SCOPE_REGISTERED = "registered";
export const SCOPE_PUBLIC = "public";

/** Normalise any input to one of the two supported scopes. */
export function normalizeScope(value) {
  return String(value || "").trim().toLowerCase() === SCOPE_PUBLIC ? SCOPE_PUBLIC : SCOPE_REGISTERED;
}

/**
 * Scope of the deleted-message log (`.del`, antilink, antivirtex, antinsfw,
 * blacklist, revoke):
 *   "registered" (default) — only registered groups produce log events
 *   "public"               — every group produces log events (non-registered
 *                            groups forward to the global default panel)
 */
export function getLogScope() {
  return normalizeScope(get("logScope", SCOPE_REGISTERED));
}

export function setLogScope(scope) {
  set("logScope", normalizeScope(scope));
}

/**
 * Scope of the view-once reader (`.rvo`):
 *   "registered" (default) — `.rvo` only works inside registered groups and its
 *                            activity is recorded in the log
 *   "public"               — `.rvo` works in every group
 */
export function getRvoScope() {
  return normalizeScope(get("rvoScope", SCOPE_REGISTERED));
}

export function setRvoScope(scope) {
  set("rvoScope", normalizeScope(scope));
}

/**
 * Cakupan moderasi MEDIA (antinsfw + antiaudio) — grup mana yang boleh
 * diperiksa otomatis:
 *
 *   "registered" (default) — hanya grup yang terdaftar (`daftar`)
 *   "public"               — semua grup tempat bot berada
 *
 * Per-group toggles (`antinsfw`, `antiaudio`) tetap wajib aktif; scope ini
 * hanya membatasi grup mana yang BOLEH diperiksa sama sekali.
 */
export function getModerationScope() {
  return normalizeScope(get("moderationScope", SCOPE_REGISTERED));
}

export function setModerationScope(scope) {
  set("moderationScope", normalizeScope(scope));
}

/* ─────────────────────────── .rvo access & delivery ─────────────────────────── */

export const RVO_ACCESS = { OWNER: "owner", ADMIN: "admin", PUBLIC: "public" };
export const RVO_DELIVERY = { DEFAULT: "default", PRIVATE: "private" };

/**
 * Who may RUN `.rvo` (a global setting, `.rvo owner|admin|public`):
 *
 *   "public" (default) — anyone
 *   "admin"            — owner, whitelist (in PC) or a group admin
 *   "owner"            — owner (or whitelist, in PC) only
 *
 * This is separate from `rvoScope`, which governs whether the feature is
 * enabled at all inside registered vs every group.
 */
export function getRvoAccess() {
  const value = String(get("rvoAccess", RVO_ACCESS.PUBLIC) || "").toLowerCase();
  return Object.values(RVO_ACCESS).includes(value) ? value : RVO_ACCESS.PUBLIC;
}

export function setRvoAccess(level) {
  const value = String(level || "").toLowerCase();
  if (!Object.values(RVO_ACCESS).includes(value)) return false;
  set("rvoAccess", value);
  return true;
}

/**
 * WHERE the revealed media is delivered (`.rvo default|private`):
 *
 *   "default" (default) — in the same chat, under the `.rvo` command
 *   "private"           — in a private chat with whoever ran `.rvo`
 */
export function getRvoDelivery() {
  const value = String(get("rvoDelivery", RVO_DELIVERY.DEFAULT) || "").toLowerCase();
  return Object.values(RVO_DELIVERY).includes(value) ? value : RVO_DELIVERY.DEFAULT;
}

export function setRvoDelivery(mode) {
  const value = String(mode || "").toLowerCase();
  if (!Object.values(RVO_DELIVERY).includes(value)) return false;
  set("rvoDelivery", value);
  return true;
}

/* ─────────────────────────── .backup defaults ─────────────────────────── */

export const BACKUP_DELIVERY = { WHATSAPP: "whatsapp", HOSTING: "hosting" };
export const BACKUP_SCOPE = { FULL: "full", SOURCE: "source" };

/** How `.backup start` delivers the archive: WhatsApp document or hosting link. */
export function getBackupDelivery() {
  const value = String(get("backupDelivery", BACKUP_DELIVERY.WHATSAPP) || "").toLowerCase();
  return Object.values(BACKUP_DELIVERY).includes(value) ? value : BACKUP_DELIVERY.WHATSAPP;
}

export function setBackupDelivery(mode) {
  const value = String(mode || "").toLowerCase();
  if (!Object.values(BACKUP_DELIVERY).includes(value)) return false;
  set("backupDelivery", value);
  return true;
}

/** What `.backup start` archives: everything (-node_modules) or source only. */
export function getBackupScope() {
  const value = String(get("backupScope", BACKUP_SCOPE.FULL) || "").toLowerCase();
  return Object.values(BACKUP_SCOPE).includes(value) ? value : BACKUP_SCOPE.FULL;
}

export function setBackupScope(scope) {
  const value = String(scope || "").toLowerCase();
  if (!Object.values(BACKUP_SCOPE).includes(value)) return false;
  set("backupScope", value);
  return true;
}

/** Global panel that receives public-mode logs from NON-registered groups. */
export function getDefaultLogPanel() {
  const value = get("defaultLogPanel", null);
  return value ? String(value) : null;
}

export function setDefaultLogPanel(jid) {
  set("defaultLogPanel", jid || null);
}
