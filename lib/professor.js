import fs from "fs";
import path from "path";
import { getDatabase } from "./database.js";

const MAX_BYTES = 20 * 1024 * 1024;
const SECRET = /(auth|session|token|secret|password|privatekey|mediaKey|signal|identity|noise|signedPreKey|appState)/i;
function isOn() { try { return getDatabase().setting("professorMode") === true; } catch { return false; } }
function file() { const db = getDatabase(); return path.join(db.dbPath || path.join(process.cwd(), "database"), "professor.jsonl"); }
function clean(v, key = "", depth = 0) {
  if (SECRET.test(key)) return "[redacted]";
  if (depth > 5) return "[depth-limit]";
  if (v == null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") return typeof v === "string" ? v.slice(0, 4000) : v;
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return `[binary ${v.length} bytes]`;
  if (Array.isArray(v)) return v.slice(0, 100).map((x) => clean(x, key, depth + 1));
  if (typeof v === "object") return Object.fromEntries(Object.entries(v).slice(0, 200).map(([k, x]) => [k, clean(x, k, depth + 1)]));
  return String(v);
}
export function professorEnabled() { return isOn(); }
export function professorRecord(event, data = {}) {
  if (!isOn()) return false;
  try {
    const p = file(); fs.mkdirSync(path.dirname(p), { recursive: true });
    const line = JSON.stringify({ ts: new Date().toISOString(), event, data: clean(data) }) + "\n";
    if (fs.existsSync(p) && fs.statSync(p).size + Buffer.byteLength(line) > MAX_BYTES) fs.renameSync(p, `${p}.1`);
    fs.appendFileSync(p, line); return true;
  } catch { return false; }
}
export function professorStatus() { const p = file(); let bytes = 0; try { bytes = fs.statSync(p).size; } catch {} return { enabled: isOn(), file: p, bytes, maxBytes: MAX_BYTES }; }

export function professorRecordError(event, error) {
  return professorRecord(event, {
    name: error?.name,
    message: error?.message,
    code: error?.code,
    statusCode: error?.output?.statusCode,
    stack: error?.stack,
  });
}

export function professorLogPath() { return file(); }
