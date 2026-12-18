/**
 * Loading plugins must not drag the native @napi-rs/canvas addon into the
 * process.
 *
 * `loadPlugins()` imports every plugin file during boot. A handful of plugins
 * (and two lib helpers) used to do `import { createCanvas } from "@napi-rs/canvas"`
 * at the TOP LEVEL, so the addon — about 140 MB of RSS, ~100 ms — was loaded on
 * every boot even though most sessions never render a canvas. Alongside
 * `brat-canvas/video` (which pulls a second copy of the addon, ~400 MB) that
 * was a plausible trigger for the VPS SIGBUS and the "stuck at loading
 * plugins…" report on a small 3.8 GB / overcommit=0 machine.
 *
 * The plugins now reach canvas through `getCanvas()` (src/lib/VEA-canvas.js),
 * which is only called inside command handlers. This test locks that in: after
 * a full `loadPlugins()`, no canvas `.node` mapping may be in /proc/self/maps.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");

/** True when the native canvas/addon mapping is in this process. */
function canvasMapped() {
  try {
    return /napi-rs|canvas\.node|skia/i.test(fs.readFileSync("/proc/self/maps", "utf8"));
  } catch {
    return null; // not Linux — caller skips
  }
}

test("loadPlugins does not load the native canvas addon", async (t) => {
  const mapped = canvasMapped();
  if (mapped === null) {
    t.skip("/proc/self/maps not available on this platform");
    return;
  }
  assert.equal(mapped, false, "canvas must not be mapped before plugin loading");

  const { loadPlugins } = await import("../lib/plugins.js");
  await loadPlugins(path.join(root, "plugins"));

  assert.equal(
    canvasMapped(),
    false,
    "loadPlugins pulled in @napi-rs/canvas at top level — make that import lazy via getCanvas()",
  );

  // Plugin modules keep timers/sockets alive after import (they were written
  // for a long-running process). Nothing left to do here — end the test file.
  process.exit(0);
});
