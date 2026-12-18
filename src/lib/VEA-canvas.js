/**
 * VEA — lazy loader for `@napi-rs/canvas`.
 *
 * Why this exists
 * ---------------
 * `@napi-rs/canvas` is a native addon. Importing it loads a large shared
 * object (and its Skia/Cairo deps) into the process: ~140 MB of RSS per
 * process, and it takes ~100 ms even on a fast laptop.
 *
 * A handful of plugins (`bratgura`, `bratlocal`, `bratspongebob`, `bratextra`,
 * `smemevid`, `wa-canvas`) and two lib helpers (`VEA-brat`, `VEA-game-ulartangga`)
 * used to do `import { createCanvas } from "@napi-rs/canvas"` at the TOP LEVEL.
 * Because `loadPlugins()` imports every plugin file during boot, that meant the
 * addon was loaded unconditionally at boot on every run — even when the bot
 * would never render a single canvas.
 *
 * On a small VPS (3.8 GB RAM, `vm.overcommit_memory=0`, no swap) that also
 * lines up with the SIGBUS crash and the "stuck at loading plugins…" report:
 * the process is faulting in way more mappings than it needs while the event
 * loop is blocked importing plugin files.
 *
 * `getCanvas()` returns the module the first time it is needed (on the first
 * command that actually renders), and caches it afterwards. Import sites use
 *
 *     const { createCanvas, loadImage } = await getCanvas();
 *
 * instead of a top-level import.
 *
 * Callers that need the module only when a command runs can keep `getCanvas`
 * out of their module graph's hot path entirely: `import { getCanvas } from
 * "../../src/lib/VEA-canvas.js"` is a tiny pure-JS module with no native deps.
 */

let _canvasPromise = null;

/**
 * Load (once) and return the `@napi-rs/canvas` namespace.
 *
 * The promise is cached so concurrent callers share one load. A failed load is
 * NOT cached — a transient failure (e.g. the addon could not be faulted in)
 * should not poison the process forever.
 *
 * @returns {Promise<typeof import("@napi-rs/canvas")>}
 */
export function getCanvas() {
  if (!_canvasPromise) {
    _canvasPromise = import("@napi-rs/canvas").catch((error) => {
      _canvasPromise = null;
      throw error;
    });
  }
  return _canvasPromise;
}

/** True once the addon has been loaded into this process. */
export function isCanvasLoaded() {
  return _canvasPromise !== null;
}
