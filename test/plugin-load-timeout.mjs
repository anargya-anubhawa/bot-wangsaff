/**
 * Plugin loading must never stall the boot.
 *
 * A plugin whose module body never settles (a blocking syscall at top level, a
 * promise that never resolves) used to make `loadPlugins()` hang forever: the
 * boot log stopped at "loading plugins…" and the process looked frozen — even
 * Ctrl-C appeared dead because the event loop never got control back.
 *
 * `loadPlugins()` now bounds each import with PLUGIN_IMPORT_TIMEOUT_MS and
 * skips the offending plugin, so the rest of the bot still loads.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vea-plugin-timeout-"));
const dir = path.join(tmp, "plugins");
fs.mkdirSync(path.join(dir, "demo"), { recursive: true });

// A plugin whose top-level never finishes.
fs.writeFileSync(
  path.join(dir, "demo", "hangs.js"),
  `const pluginConfig = { name: "hangs", category: "demo" };
   const handler = async () => {};
   export { pluginConfig as config, handler };
   await new Promise(() => {});   // never resolves — top-level await
`,
);

// A perfectly good plugin that must still register.
fs.writeFileSync(
  path.join(dir, "demo", "good.js"),
  `const pluginConfig = { name: "good", category: "demo" };
   const handler = async () => {};
   export { pluginConfig as config, handler };
`,
);

test("a hanging plugin import does not block loadPlugins", async () => {
  // Shrink the timeout via env so the test finishes fast.
  process.env.VEA_PLUGIN_TIMEOUT_MS = "500";
  const { loadPlugins, getPlugin, getLoadErrors } = await import("../lib/plugins.js");

  const started = Date.now();
  const count = await loadPlugins(dir);
  const ms = Date.now() - started;

  assert.equal(count, 1, "the good plugin must still be registered");
  assert.ok(getPlugin("good"), "good plugin present");
  assert.equal(getPlugin("hangs"), null, "hanging plugin must not register");

  const errors = getLoadErrors();
  assert.ok(
    errors.some((e) => e.file === "hangs.js" && /timed out/i.test(e.error || "")),
    `expected a timeout record, got ${JSON.stringify(errors)}`,
  );

  // It should return promptly (well under the full 15s) rather than hang.
  assert.ok(ms < 5000, `loadPlugins took ${ms}ms — it should be bounded`);
});
