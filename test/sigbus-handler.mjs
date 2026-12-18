/**
 * The worker installs a SIGBUS handler so a native fault prints diagnostics
 * (memory situation + the files it has mmap'ed) before dying.
 *
 * SIGBUS is NOT a JS exception: `uncaughtException` never sees it, and the
 * built-in supervisor only logs `bot stopped (signal SIGBUS)`. Without this
 * handler the process just dies and we have no clue whether it was a truncated
 * mmap or memory exhaustion.
 *
 * This test spawns a child that installs the same handler shape used by
 * index.js, then sends itself SIGBUS, and checks the diagnostics were printed
 * and the exit code is the crash code (135), not the supervisor's "restart
 * requested" code (75).
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

const CHILD = `
const fs = require("fs");
function reportSigbus(signal) {
  return () => {
    try {
      const maps = fs.readFileSync("/proc/self/maps", "utf8");
      const mapped = new Set();
      for (const line of maps.split("\\n")) {
        const file = line.trim().split(/\\s+/).slice(5).join(" ");
        if (!file) continue;
        mapped.add(file + (line.includes("(deleted)") ? " (deleted)" : ""));
      }
      const meminfo = fs.readFileSync("/proc/meminfo", "utf8")
        .split("\\n")
        .filter((l) => /^(MemTotal|MemAvailable|SwapTotal|SwapFree|Committed_AS)/.test(l))
        .join(" · ");
      process.stderr.write("SIGBUS-DIAG memory: " + meminfo + "\\n");
      process.stderr.write("SIGBUS-DIAG mmap: " + mapped.size + "\\\\n");
    } catch {}
    process.exit(135);
  };
}
process.on("SIGBUS", reportSigbus("SIGBUS"));
// Keep the loop alive until the signal fires (a bare setTimeout with nothing
// else pending lets the process exit 0 before the timer runs).
const keepAlive = setInterval(() => {}, 1000);
setTimeout(() => process.kill(process.pid, "SIGBUS"), 100);
`;

test("SIGBUS handler prints diagnostics and exits with the crash code", () => {
  const result = spawnSync(process.execPath, ["-e", CHILD], {
    encoding: "utf8",
    timeout: 20000,
  });

  assert.equal(result.status, 135, `expected exit code 135, got ${result.status} (signal ${result.signal})`);
  assert.match(result.stderr, /SIGBUS-DIAG memory: .*MemTotal/);
  assert.match(result.stderr, /SIGBUS-DIAG mmap: \d+/);
});
