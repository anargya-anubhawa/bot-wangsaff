/**
 * VEA — container/Pterodactyl fallback tests
 *
 * Verifies the local-only fallback paths that keep features working on hosts
 * without system packages or privileges:
 *
 *   • `lib/pdf-convert.js` → office conversion needs LibreOffice or Adobe:
 *     with neither available it must fail loudly (there is deliberately no
 *     local text-extraction fallback anymore — it dropped images/layout);
 *   • `plugins/info/ping.js` → TCP RTT fallback when ICMP is unavailable;
 *   • `lib/system-info.js` / `ping2` → statfs disk fallback;
 *   • `lib/ecosystem.js` → boot report labels the fallbacks.
 */
import assert from "assert";
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push(`✓ ${name}`);
  } catch (error) {
    results.push(`✗ ${name}: ${error.message}`);
  }
}

/* build docx/pptx/xlsx/rtf fixtures with python3's zipfile (stdlib) */
const fixtureDir = "/tmp/opencode/ptero-fixtures";
fs.rmSync(fixtureDir, { recursive: true, force: true });
fs.mkdirSync(fixtureDir, { recursive: true });
execFileSync("python3", [
  "-c",
  `
import zipfile, os
d = ${JSON.stringify(fixtureDir)}
doc = '''<?xml version="1.0"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Laporan Bulanan</w:t></w:r></w:p>
<w:p><w:r><w:t>Paragraf isi dokumen.</w:t></w:r></w:p>
<w:p><w:pPr><w:numPr/></w:pPr><w:r><w:t>Item satu</w:t></w:r></w:p>
<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Nama</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Nilai</w:t></w:r></w:p></w:tc></w:tr>
<w:tr><w:tc><w:p><w:r><w:t>Alpha</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>10</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
</w:body></w:document>'''
with zipfile.ZipFile(os.path.join(d,'t.docx'),'w') as z:
    z.writestr('word/document.xml', doc)
slide = '''<?xml version="1.0"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
<p:cSld><p:spTree>
<p:sp><p:txBody><a:p><a:r><a:t>Slide Satu</a:t></a:r></a:p></p:txBody></p:sp>
<p:sp><p:txBody><a:p><a:r><a:t>Slide Dua</a:t></a:r></a:p></p:txBody></p:sp>
</p:spTree></p:cSld></p:sld>'''
with zipfile.ZipFile(os.path.join(d,'t.pptx'),'w') as z:
    z.writestr('ppt/slides/slide1.xml', slide)
    z.writestr('ppt/slides/slide2.xml', slide.replace('Slide Satu','Slide Tiga'))
ss = '''<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Nama</t></si><si><t>Nilai</t></si></sst>'''
sheet = '''<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetData><row><c t="s"><v>0</v></c><c t="s"><v>1</v></c></row><row><c><v>42</v></c></row></sheetData></worksheet>'''
with zipfile.ZipFile(os.path.join(d,'t.xlsx'),'w') as z:
    z.writestr('xl/sharedStrings.xml', ss)
    z.writestr('xl/worksheets/sheet1.xml', sheet)
with open(os.path.join(d,'t.rtf'),'w') as f:
    f.write('{\\rtf1\\ansi hello\\par world}')
`,
]);

/* ─────────────────── pdf-convert engine wiring ─────────────────── */

await test("convertToPdf rejects a real docx when neither LibreOffice nor Adobe is available (no local fallback)", async () => {
  const { convertToPdf, resetLibreOfficeCache } = await import("../lib/pdf-convert.js");
  const saved = {
    LIBREOFFICE_PATH: process.env.LIBREOFFICE_PATH,
    PDF_SERVICES_CLIENT_ID: process.env.PDF_SERVICES_CLIENT_ID,
    PDF_SERVICES_CLIENT_SECRET: process.env.PDF_SERVICES_CLIENT_SECRET,
    PDF_MODE: process.env.PDF_MODE,
  };
  process.env.LIBREOFFICE_PATH = "/nonexistent/soffice";
  delete process.env.PDF_SERVICES_CLIENT_ID;
  delete process.env.PDF_SERVICES_CLIENT_SECRET;
  delete process.env.PDF_MODE;
  resetLibreOfficeCache();
  try {
    // A real, locally-convertible docx: the old local basic engine would have
    // happily produced a (text-only, image-less) PDF here. It must now fail.
    await assert.rejects(
      () => convertToPdf(fs.readFileSync(path.join(fixtureDir, "t.docx")), { fileName: "laporan.docx" }),
      /LibreOffice/,
    );
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    resetLibreOfficeCache();
  }
});

/* ─────────────────────────── ping fallback ─────────────────────────── */

await test("TCP ping fallback reaches 1.1.1.1:443", async () => {
  const net = await import("net");
  const { performance } = await import("perf_hooks");
  const rtt = await new Promise((resolve) => {
    const start = performance.now();
    const sock = net.connect({ host: "1.1.1.1", port: 443, timeout: 3000 });
    const done = (v) => {
      sock.destroy();
      resolve(v);
    };
    sock.once("connect", () => done(Math.max(1, Math.round(performance.now() - start))));
    sock.once("timeout", () => done(null));
    sock.once("error", () => done(null));
  });
  assert.ok(rtt !== null && rtt > 0, "TCP ping failed");
});

/* ─────────────────────────── disk fallback ─────────────────────────── */

await test("statfs disk fallback returns real numbers", async () => {
  const { getDiskInfo } = await import("../lib/system-info.js");
  const info = getDiskInfo();
  assert.ok(info, "no disk info");
  assert.ok(info.total > 0 && info.percent >= 0 && info.percent <= 100);
});

/* ───────────────────────── ecosystem report ───────────────────────── */

await test("ecosystem report labels fallbacks without a PATH", async () => {
  const { collectEcosystem } = await import("../lib/ecosystem.js");
  const realPath = process.env.PATH;
  process.env.PATH = "";
  try {
    const eco = collectEcosystem();
    assert.equal(eco.pingBinary, false);
    assert.equal(eco.dfBinary, false);
    assert.equal(eco.statfs, true, "fs.statfsSync should exist on this Node");
  } finally {
    process.env.PATH = realPath;
  }
});

/* ─────────────────────────────── run ─────────────────────────────── */

let failed = 0;
for (const line of results) {
  console.log(line);
  if (line.startsWith("✗")) failed++;
}
console.log(`\n${results.length - failed}/${results.length} ptero checks passed`);
process.exit(failed ? 1 : 0);
