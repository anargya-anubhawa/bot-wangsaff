/**
 * VEA — `.env` synchronisation
 *
 * Keeps a live `.env` in step with `.env.example` when the example gains new
 * keys, WITHOUT ever touching a value the user already set.
 *
 * The rules, in order of importance:
 *
 *   1. An existing key in `.env` is NEVER modified, reordered or removed —
 *      not even when `.env.example` suggests a different default. The user's
 *      value always wins.
 *   2. A key present in `.env.example` but missing from `.env` is appended,
 *      together with the comment block that introduces it in the example, so
 *      the new setting is documented where the user will read it.
 *   3. A key that exists only in `.env` is left alone (it may be a custom or
 *      legacy setting the example has since dropped).
 *
 * Everything is line-based so comments, blank lines and ordering survive
 * untouched; the file is only rewritten when something actually changed.
 */
import fs from "fs";
import path from "path";

const KEY_RE = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;
const COMMENT_RE = /^\s*#/;

/**
 * Split a `.env` file into its lines, indexed by key.
 *
 * @param {string} file
 * @returns {{ lines: string[], entries: Map<string, { key: string, value: string, line: number }> }}
 */
export function readEnv(file) {
  if (!fs.existsSync(file)) return { lines: [], entries: new Map() };
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  const entries = new Map();
  lines.forEach((raw, index) => {
    const match = KEY_RE.exec(raw);
    if (!match) return;
    // First occurrence wins; duplicates are left untouched (never our job).
    if (!entries.has(match[1])) {
      entries.set(match[1], { key: match[1], value: match[2], line: index });
    }
  });
  return { lines, entries };
}

/**
 * The paragraph of comments + the assignment that introduces `key` in the
 * example. Used so an appended setting carries its own documentation.
 *
 * @param {string[]} exampleLines
 * @param {number} keyLine index of the `KEY=` line
 * @returns {string[]}
 */
function blockFor(exampleLines, keyLine) {
  let start = keyLine;
  while (start > 0) {
    const previous = exampleLines[start - 1];
    if (COMMENT_RE.test(previous)) {
      start -= 1;
      continue;
    }
    // A single blank line is kept when it separates this block from another
    // block above it; two or more blank lines end the block.
    if (previous.trim() === "" && start - 2 >= 0 && exampleLines[start - 2].trim() !== "") {
      start -= 1;
    }
    break;
  }
  return exampleLines.slice(start, keyLine + 1);
}

/**
 * Work out what a sync would change, without writing anything.
 *
 * @param {string} envPath
 * @param {string} examplePath
 * @returns {{
 *   available: boolean,
 *   added: Array<{ key: string, value: string, block: string[] }>,
 *   kept: number,
 *   own: string[],
 *   missingEnv: boolean,
 *   missingExample: boolean,
 * }}
 */
export function planEnvSync(envPath, examplePath) {
  const missingEnv = !fs.existsSync(envPath);
  const missingExample = !fs.existsSync(examplePath);
  const result = {
    available: !missingExample,
    added: [],
    kept: 0,
    own: [],
    missingEnv,
    missingExample,
  };
  if (missingExample) return result;

  const example = readEnv(examplePath);
  const env = readEnv(envPath);

  /* Preserve the example's own order when appending. */
  const exampleOrder = [];
  for (const key of example.entries.keys()) exampleOrder.push(key);

  for (const key of exampleOrder) {
    const entry = example.entries.get(key);
    if (env.entries.has(key)) {
      result.kept += 1;
      continue;
    }
    result.added.push({
      key,
      value: entry.value,
      block: blockFor(example.lines, entry.line),
    });
  }

  for (const key of env.entries.keys()) {
    if (!example.entries.has(key)) result.own.push(key);
  }
  return result;
}

/**
 * Apply a sync plan to disk.
 *
 * The original file is backed up next to it (`.env.bak`) before the first
 * write, so a bad outcome is always recoverable. Values already present are
 * never touched — only new keys are appended at the end.
 *
 * @param {string} envPath
 * @param {string} examplePath
 * @param {{ dryRun?: boolean }} [options]
 * @returns {{ changed: boolean, added: string[], kept: number, own: string[], backup: string|null }}
 */
export function syncEnv(envPath, examplePath, options = {}) {
  const plan = planEnvSync(envPath, examplePath);
  const summary = {
    changed: false,
    added: [],
    kept: plan.kept,
    own: plan.own,
    backup: null,
  };
  if (!plan.available || !plan.added.length) return summary;

  const existing = plan.missingEnv ? "" : fs.readFileSync(envPath, "utf8");
  const body = existing.replace(/\s+$/, "");
  const chunks = [];

  for (const item of plan.added) {
    chunks.push("", ...item.block);
    summary.added.push(item.key);
  }
  const next = `${body}${chunks.join("\n")}\n`;

  if (options.dryRun) {
    summary.changed = true;
    return summary;
  }

  if (!plan.missingEnv) {
    const backup = `${envPath}.bak`;
    try {
      fs.writeFileSync(backup, existing);
      summary.backup = backup;
    } catch {
      /* backup is best-effort; never block the sync on it */
    }
  }

  fs.writeFileSync(envPath, next);
  summary.changed = true;
  return summary;
}

/**
 * Parse a `.env` file into `{ KEY: value }` (unknown syntax ignored).
 * Values keep their raw text (quotes included), like the rest of the bot.
 *
 * @param {string} file
 * @returns {Record<string, string>}
 */
export function readEnvValues(file) {
  const { entries } = readEnv(file);
  const out = {};
  for (const [key, entry] of entries) out[key] = entry.value;
  return out;
}

/** Absolute default paths, resolved against the project root. */
export function defaultEnvPaths(root = process.cwd()) {
  return {
    envPath: path.join(root, ".env"),
    examplePath: path.join(root, ".env.example"),
  };
}

export default { readEnv, planEnvSync, syncEnv, readEnvValues, defaultEnvPaths };
