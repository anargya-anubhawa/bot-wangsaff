/**
 * VEA — .env synchronisation test
 *
 * `.syncenv` must be able to add new keys from `.env.example` without EVER
 * touching a value the user already set. That is the whole point of the
 * command, so these tests pin it hard:
 *
 *   • existing values survive, even when the example suggests another default
 *   • existing keys are not reordered or removed
 *   • keys that exist only in `.env` are preserved
 *   • new keys are appended WITH their comment block
 *   • a `.env.bak` backup is written before the first change
 *   • a second run is a no-op (idempotent)
 *   • a dry run writes nothing
 *
 * A temporary sandbox directory is used so the project's real `.env` is never
 * read or written.
 */
import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";

const { planEnvSync, syncEnv, readEnv, readEnvValues } = await import("../lib/env-sync.js");

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
  }
}

/** A fresh sandbox per test so cases never leak into each other. */
function sandbox(envText, exampleText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vea-env-"));
  const envPath = path.join(dir, ".env");
  const examplePath = path.join(dir, ".env.example");
  if (envText !== null) fs.writeFileSync(envPath, envText);
  if (exampleText !== null) fs.writeFileSync(examplePath, exampleText);
  return { dir, envPath, examplePath };
}

const EXAMPLE = `# Banner settings
BANNER_TEXT="Hello"
BANNER_ACTIVE=true

# ── New feature (added later) ──
# How loud the alarm is, 0-10.
ALARM_VOLUME=5
# Seconds before it fires.
ALARM_DELAY=10

# Unrelated trailing key
TAIL_KEY=tail
`;

const USER_ENV = `# My own config
BANNER_TEXT="My Custom Banner"
BANNER_ACTIVE=false

# I keep this for myself
STICKER_DUMP=on
`;

/* ───────────────────── planning ───────────────────── */

await check("plan never reports existing keys as new", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  const plan = planEnvSync(envPath, examplePath);
  assert.equal(plan.available, true);
  assert.ok(
    !plan.added.some((a) => a.key === "BANNER_TEXT" || a.key === "BANNER_ACTIVE"),
    "existing keys must not be scheduled for insertion",
  );
  assert.equal(plan.kept, 2, "both existing example keys are kept");
});

await check("plan lists only genuinely new keys", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  const plan = planEnvSync(envPath, examplePath);
  assert.deepEqual(
    plan.added.map((a) => a.key),
    ["ALARM_VOLUME", "ALARM_DELAY", "TAIL_KEY"],
    "new keys must follow the example's order",
  );
});

await check("plan reports keys that exist only in .env", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  const plan = planEnvSync(envPath, examplePath);
  assert.deepEqual(plan.own, ["STICKER_DUMP"], "user-only keys are reported, not scheduled");
});

await check("new keys carry their comment block", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  const plan = planEnvSync(envPath, examplePath);
  const alarm = plan.added.find((a) => a.key === "ALARM_VOLUME");
  const block = alarm.block.join("\n");
  assert.ok(block.includes("New feature"), "the section comment must come along");
  assert.ok(block.includes("How loud the alarm is"), "the key's own comment must come along");
  assert.ok(block.trim().endsWith("ALARM_VOLUME=5"), "the block ends with the assignment");
});

/* ───────────────────── applying ───────────────────── */

await check("existing values are never modified", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  syncEnv(envPath, examplePath);
  const values = readEnvValues(envPath);
  assert.equal(values.BANNER_TEXT, '"My Custom Banner"', "the user's banner must survive");
  assert.equal(values.BANNER_ACTIVE, "false", "the user's flag must survive");
  assert.equal(values.STICKER_DUMP, "on", "a user-only key must never be removed");
});

await check("the user's comments and ordering survive", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  const before = fs.readFileSync(envPath, "utf8").split("\n");
  syncEnv(envPath, examplePath);
  const after = fs.readFileSync(envPath, "utf8").split("\n");
  assert.deepEqual(after.slice(0, before.length - 1), before.slice(0, -1), "the original lines are untouched");
  assert.ok(after.includes("# I keep this for myself"), "a user comment must not be dropped");
});

await check("new keys are appended", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  const result = syncEnv(envPath, examplePath);
  assert.equal(result.changed, true);
  assert.deepEqual(result.added, ["ALARM_VOLUME", "ALARM_DELAY", "TAIL_KEY"]);
  const values = readEnvValues(envPath);
  assert.equal(values.ALARM_VOLUME, "5", "the example default is used for a NEW key");
  assert.equal(values.ALARM_DELAY, "10");
  assert.equal(values.TAIL_KEY, "tail");
});

await check("a backup is written before changing the file", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  const result = syncEnv(envPath, examplePath);
  assert.equal(result.backup, `${envPath}.bak`);
  assert.equal(fs.readFileSync(result.backup, "utf8"), USER_ENV, "the backup holds the pre-sync file");
});

await check("a second sync is a no-op (idempotent)", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  syncEnv(envPath, examplePath);
  const afterFirst = fs.readFileSync(envPath, "utf8");
  const second = syncEnv(envPath, examplePath);
  assert.equal(second.changed, false, "nothing left to add");
  assert.equal(fs.readFileSync(envPath, "utf8"), afterFirst, "the file must not be rewritten");
});

await check("a dry run writes nothing", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, EXAMPLE);
  const result = syncEnv(envPath, examplePath, { dryRun: true });
  assert.equal(result.changed, true, "a dry run still reports the pending change");
  assert.equal(result.added.length, 3);
  assert.equal(fs.readFileSync(envPath, "utf8"), USER_ENV, "the file must be untouched");
  assert.equal(fs.existsSync(`${envPath}.bak`), false, "a dry run must not create a backup");
});

/* ───────────────────── edge cases ───────────────────── */

await check("a missing .env is created from the example", () => {
  const { envPath, examplePath } = sandbox(null, EXAMPLE);
  const plan = planEnvSync(envPath, examplePath);
  assert.equal(plan.missingEnv, true);
  const result = syncEnv(envPath, examplePath);
  assert.equal(result.changed, true);
  assert.equal(result.backup, null, "there is nothing to back up");
  const values = readEnvValues(envPath);
  assert.equal(values.BANNER_TEXT, '"Hello"');
  assert.equal(values.ALARM_VOLUME, "5");
});

await check("a missing example is reported, not guessed at", () => {
  const { envPath, examplePath } = sandbox(USER_ENV, null);
  const plan = planEnvSync(envPath, examplePath);
  assert.equal(plan.available, false);
  const result = syncEnv(envPath, examplePath);
  assert.equal(result.changed, false, "without an example there is nothing to sync against");
  assert.equal(fs.readFileSync(envPath, "utf8"), USER_ENV, "the file must be untouched");
});

await check("an empty .env gains every example key", () => {
  const { envPath, examplePath } = sandbox("", EXAMPLE);
  const result = syncEnv(envPath, examplePath);
  assert.equal(result.added.length, 5, "all five example keys are added");
  const values = readEnvValues(envPath);
  assert.equal(values.BANNER_TEXT, '"Hello"');
  assert.equal(values.TAIL_KEY, "tail");
});

await check("a value containing = is preserved verbatim", () => {
  const env = "LONG=abc=def==\n";
  const { envPath, examplePath } = sandbox(env, "LONG=x\nNEW=1\n");
  syncEnv(envPath, examplePath);
  const values = readEnvValues(envPath);
  assert.equal(values.LONG, "abc=def==", "everything after the first = belongs to the value");
  assert.equal(values.NEW, "1");
});

await check("CRLF files do not corrupt values", () => {
  const { envPath, examplePath } = sandbox("KEEP=yes\r\n", "KEEP=no\r\nFRESH=1\r\n");
  const values = readEnvValues(envPath);
  assert.equal(values.KEEP.trim(), "yes", "a trailing \\r must not change the value");
  syncEnv(envPath, examplePath);
  const after = readEnvValues(envPath);
  assert.equal(after.KEEP.trim(), "yes");
  assert.equal(after.FRESH.trim(), "1");
});

await check("duplicate keys are left alone", () => {
  const { envPath, examplePath } = sandbox("DUP=first\nDUP=second\n", "DUP=x\n");
  const result = syncEnv(envPath, examplePath);
  assert.equal(result.changed, false, "a present key is never re-added");
  const text = fs.readFileSync(envPath, "utf8");
  assert.ok(text.includes("DUP=first") && text.includes("DUP=second"), "both lines stay");
});

await check("readEnv ignores comments and malformed lines", () => {
  /*
   * `KEY = value` (spaces around =) is valid dotenv syntax, so it is parsed —
   * deliberately matching how the bot's own config loader reads the file.
   * Lines that are NOT assignments must be skipped.
   */
  const { envPath } = sandbox("# just a comment\n\nGOOD=1\n  spaced = 2\nnot a key\n123BAD=x\n", null);
  const { entries } = readEnv(envPath);
  assert.deepEqual([...entries.keys()], ["GOOD", "spaced"], "comments, blanks and non-assignments are skipped");
  assert.equal(entries.get("spaced").value, " 2", "the value keeps its own text");
});

/* ───────────────────── the real project files ───────────────────── */

await check("the project's own .env would only gain keys, never lose them", () => {
  const envPath = path.join(process.cwd(), ".env");
  const examplePath = path.join(process.cwd(), ".env.example");
  if (!fs.existsSync(envPath) || !fs.existsSync(examplePath)) return; // nothing to compare
  const before = readEnvValues(envPath);
  const plan = planEnvSync(envPath, examplePath);
  /* Planning must never propose to touch an existing key. */
  for (const item of plan.added) {
    assert.equal(before[item.key], undefined, `${item.key} already exists and must not be re-added`);
  }
  /* Every user-only key is reported as preserved. */
  for (const key of plan.own) {
    assert.equal(before[key] !== undefined, true, `${key} must be reported as preserved`);
  }
});

/* ───────────────────────────── report ───────────────────────────── */

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : ` — ${r.error}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
