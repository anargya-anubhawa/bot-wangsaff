/**
 * Regression test: `applyUpdate` must write overlaid files ATOMICALLY.
 *
 * The previous implementation used `fs.writeFileSync(dest, data)`, which
 * truncates the destination inode in place. On Linux a live bot worker that has
 * that very file `mmap`ed (Node's loader reading a plugin .js, or a native
 * addon .node) then faults on pages that no longer exist and dies with SIGBUS —
 * which is exactly what the supervisor reported as
 * `bot stopped (signal SIGBUS) — restarting`.
 *
 * An atomic write (temp file + `rename`) swaps the directory entry to a new
 * inode, so any reader holding the old inode keeps a valid mapping.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import zlib from "node:zlib";

/** Build a minimal tar.gz buffer with the given `{ path, data }` entries. */
function makeTarGz(entries) {
  const chunks = [];
  for (const { path: entryPath, data } of entries) {
    const header = Buffer.alloc(512);
    header.write(entryPath.slice(0, 99), 0, "utf8");
    header.write("0000644\0", 100, "ascii");
    header.write("0000000\0", 108, "ascii");
    header.write("0000000\0", 116, "ascii");
    header.write(`${data.length.toString(8).padStart(11, "0")}\0`, 124, "ascii");
    header.write("00000000000\0", 136, "ascii");
    header.write("        ", 148, "ascii");
    header.write("0", 156, "ascii");
    header.write("ustar\0", 257, "ascii");
    header.write("00", 263, "ascii");
    chunks.push(header);
    chunks.push(Buffer.from(data));
    const pad = (512 - (data.length % 512)) % 512;
    if (pad) chunks.push(Buffer.alloc(pad));
  }
  chunks.push(Buffer.alloc(1024));
  return zlib.gzipSync(Buffer.concat(chunks));
}

test("applyUpdate overwrites files atomically (rename, not in-place truncate)", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vea-update-"));
  const previousCwd = process.cwd();
  const previousToken = process.env.GITHUB_TOKEN;
  const previousBaseline = process.env.UPDATE_BASELINE;

  try {
    // A file the "running bot" supposedly has open.
    const pluginPath = path.join(root, "plugins", "demo.js");
    fs.mkdirSync(path.dirname(pluginPath), { recursive: true });
    fs.writeFileSync(pluginPath, "export const old = true;\n");
    const inodeBefore = fs.statSync(pluginPath).ino;

    const tarball = makeTarGz([
      { path: "repo-head/package.json", data: Buffer.from('{"name":"vea"}') },
      { path: "repo-head/index.js", data: Buffer.from("// index\n") },
      { path: "repo-head/plugins/demo.js", data: Buffer.from("export const old = false;\n") },
    ]);

    process.chdir(root);
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("/tarball/")) {
        return new Response(tarball, { status: 200 });
      }
      if (u.includes("/git/ref/")) {
        return new Response(JSON.stringify({ object: { sha: "head-sha" } }), { status: 200 });
      }
      if (u.includes("/commits/")) {
        return new Response(JSON.stringify({ sha: "head-sha", commit: { message: "update" } }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    };
    process.env.GITHUB_REPO = "owner/repo";
    process.env.GITHUB_TOKEN = "test";
    process.env.UPDATE_BASELINE = "old-sha";

    const { initDatabase } = await import("../lib/database.js");
    await initDatabase(path.join(root, "db"));
    const { applyUpdate, checkForUpdates } = await import("../lib/updater.js");
    const report = await applyUpdate({ ref: "" });

    assert.equal(report.status, "updated", `unexpected status: ${report.status}`);
    assert.equal(fs.readFileSync(pluginPath, "utf8"), "export const old = false;\n");

    // The key assertion: the path now points at a DIFFERENT inode, so a reader
    // mapping the old inode would still see valid pages.
    const inodeAfter = fs.statSync(pluginPath).ino;
    assert.notEqual(inodeAfter, inodeBefore, "file must be replaced via rename, not truncated in place");

    // No stray temp files left behind.
    const leftovers = fs.readdirSync(path.dirname(pluginPath)).filter((f) => f.includes("vea-tmp"));
    assert.deepEqual(leftovers, []);

    // A stale/incorrect local edit must not be hidden by the already-applied
    // commit baseline; the next apply repairs it too.
    fs.writeFileSync(pluginPath, "export const old = true;\n");
    const drift = await checkForUpdates({ ref: "" });
    assert.equal(drift.status, "drifted");
    assert.deepEqual(drift.localDrift, ["plugins/demo.js"]);
    const repaired = await applyUpdate({ ref: "" });
    assert.equal(repaired.status, "updated");
    assert.equal(fs.readFileSync(pluginPath, "utf8"), "export const old = false;\n");
  } finally {
    globalThis.fetch = undefined;
    process.chdir(previousCwd);
    if (previousToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = previousToken;
    if (previousBaseline === undefined) delete process.env.UPDATE_BASELINE;
    else process.env.UPDATE_BASELINE = previousBaseline;
    delete process.env.GITHUB_REPO;
    fs.rmSync(root, { recursive: true, force: true });
  }
});
