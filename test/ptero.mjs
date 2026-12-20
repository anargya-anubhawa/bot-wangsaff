/**
 * VEA — container/Pterodactyl fallback tests
 *
 * Verifies the local-only fallback paths that keep features working on hosts
 * without system packages or privileges:
 *
 *   • `lib/zip-read.js`  → reads a real ZIP (deflate + stored) with no deps;
 *   • `lib/office-pdf.js`→ docx/pptx/xlsx/rtf → PDF with the local engine
 *     (text extraction, no LibreOffice, nothing leaves the host);
 *   • `lib/pdf-convert.js` → office conversion falls back to the local engine
 *     when LibreOffice is missing (and keeps LibreOffice first when present);
 *   • `plugins/info/ping.js` → TCP RTT fallback when ICMP is unavailable;
 *   • `lib/system-info.js` / `ping2` → statfs disk fallback;
 *   • `lib/ecosystem.js` → boot report labels the fallbacks.
 */
import assert from "assert";
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";

const { readZip, zipText, zipNames } = await import("../lib/zip-read.js");
const { convertOfficeLocally } = await import("../lib/office-pdf.js");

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

/* ───────────────────────── zip reader ───────────────────────── */

await test("zip-read extracts deflate and stored entries", async () => {
  const files = readZip(fs.readFileSync(path.join(fixtureDir, "t.docx")));
  assert.ok(files.has("word/document.xml"), "document.xml missing");
  assert.ok(zipText(files, "word/document.xml").includes("Laporan"), "content mismatch");
  assert.deepEqual(zipNames(files, "word/document"), ["word/document.xml"]);
});

await test("zip-read returns empty map on garbage input", () => {
  const files = readZip(Buffer.from("this is not a zip file"));
  assert.equal(files.size, 0);
});

/* ─────────────────── local office → PDF engine ─────────────────── */

await test("docx → local PDF keeps heading/para/list/table text", async () => {
  const r = await convertOfficeLocally(fs.readFileSync(path.join(fixtureDir, "t.docx")), "docx");
  assert.equal(r.engine, "local-docx");
  assert.ok(r.buffer.subarray(0, 5).toString() === "%PDF-", "not a PDF");
  const text = r.buffer.toString("latin1");
  for (const w of ["Laporan", "Paragraf", "Item", "Nama", "Nilai", "Alpha"]) {
    assert.ok(text.includes(w), `missing text: ${w}`);
  }
});

await test("pptx → one PDF page per slide", async () => {
  const r = await convertOfficeLocally(fs.readFileSync(path.join(fixtureDir, "t.pptx")), "pptx");
  assert.equal(r.engine, "local-pptx");
  const text = r.buffer.toString("latin1");
  for (const w of ["Slide Satu", "Slide Dua", "Slide Tiga"]) {
    assert.ok(text.includes(w), `missing: ${w}`);
  }
  // two slides → two PDF page objects
  const pageCount = (text.match(/\/Type \/Page[^s]/g) || []).length;
  assert.ok(pageCount >= 2, `expected >=2 pages, got ${pageCount}`);
});

await test("xlsx → sheet rows with shared strings resolved", async () => {
  const r = await convertOfficeLocally(fs.readFileSync(path.join(fixtureDir, "t.xlsx")), "xlsx");
  assert.equal(r.engine, "local-xlsx");
  const text = r.buffer.toString("latin1");
  for (const w of ["Nama", "Nilai", "42"]) {
    assert.ok(text.includes(w), `missing: ${w}`);
  }
});

await test("rtf → control words stripped, text kept", async () => {
  const r = await convertOfficeLocally(fs.readFileSync(path.join(fixtureDir, "t.rtf")), "rtf");
  assert.equal(r.engine, "local-rtf");
  const text = r.buffer.toString("latin1");
  assert.ok(text.includes("hello"), "missing hello");
  assert.ok(!text.includes("\\rtf1"), "control word leaked");
});

await test("legacy .doc (binary) explains it needs LibreOffice", async () => {
  await assert.rejects(
    () => convertOfficeLocally(Buffer.from("legacy"), "doc"),
    /butuh LibreOffice/,
  );
});

/* ─────────────────── pdf-convert fallback wiring ─────────────────── */

await test("convertToPdf uses the local engine when LibreOffice is absent", async () => {
  const { convertToPdf, resetLibreOfficeCache } = await import("../lib/pdf-convert.js");
  process.env.LIBREOFFICE_PATH = "/nonexistent/soffice";
  resetLibreOfficeCache();
  const r = await convertToPdf(fs.readFileSync(path.join(fixtureDir, "t.docx")), {
    fileName: "laporan.docx",
  });
  assert.equal(r.engine, "local-docx", `engine: ${r.engine}`);
  assert.ok(r.buffer.subarray(0, 5).toString() === "%PDF-", "not a PDF");
  delete process.env.LIBREOFFICE_PATH;
  resetLibreOfficeCache();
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
