/**
 * VEA — local office → PDF (no LibreOffice, no API, no data leaves the host)
 *
 * Fallback engine for `lib/pdf-convert.js` when LibreOffice is not installed
 * (e.g. a plain Node.js container). Office documents are ZIP archives of XML;
 * the text is extracted here and laid out with `lib/pdf-writer.js`.
 *
 * Fidelity is BASIC on purpose:
 *   • docx → headings, paragraphs, bullet/numbered lists, table rows. Images
 *     and decorative formatting are skipped.
 *   • pptx → one PDF page per slide carrying the slide's text.
 *   • xlsx → one page block per sheet, rows as tab-separated text.
 *   • rtf  → control words stripped, plain text remains.
 * When LibreOffice IS available it stays the first choice (full fidelity);
 * this engine only runs when it is missing.
 */
import { readZip, zipText, zipNames } from "./zip-read.js";
import { createTextPdf, createPaginatedTextPdf, wrapText as wrapToWidth } from "./pdf-writer.js";
import { logger } from "./logger.js";

/* ─────────────────────────── shared XML helpers ─────────────────────────── */

/** Decode the XML entities Office writes. */
function xmlDecode(text) {
  return String(text)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)));
}

/** Concatenate the text of every `<tag>` occurrence inside `xml`. */
function collectTags(xml, tag) {
  const out = [];
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "g");
  let m;
  while ((m = re.exec(xml))) out.push(xmlDecode(m[1]));
  return out;
}

/** Block types the writer understands. */
// kind: "heading" | "para" | "bullet" | "table"

/* ─────────────────────────────── docx ─────────────────────────────── */

/** docx paragraphs → blocks (heading levels via pStyle, lists via numPr). */
function docxBlocks(xml) {
  const blocks = [];
  const paraRe = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>|<w:p(?:\s[^>]*)?\/>/g;
  let m;
  while ((m = paraRe.exec(xml))) {
    const inner = m[1] || "";
    const texts = collectTags(inner, "w:t");
    const text = texts.join("").trim();
    if (!text) continue;

    const style = inner.match(/<w:pStyle[^>]*w:val="([^"]+)"/)?.[1] || "";
    const isList = /<w:numPr\b/.test(inner);
    if (/^Heading\d/i.test(style) || /^Title$/i.test(style)) {
      blocks.push({ kind: "heading", text, level: Number(style.slice(-1)) || 1 });
    } else if (isList) {
      blocks.push({ kind: "bullet", text });
    } else {
      blocks.push({ kind: "para", text });
    }
  }

  // tables: render row-per-line with cell separation
  const tableRe = /<w:tbl>([\s\S]*?)<\/w:tbl>/g;
  while ((m = tableRe.exec(xml))) {
    const rowRe = /<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g;
    let row;
    while ((row = rowRe.exec(m[1]))) {
      const cells = collectTags(row[1], "w:t");
      // cell text arrives flattened; rebuild by splitting per w:tc instead
      const cellXml = row[1].match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g) || [];
      const joined = cellXml
        .map((c) => collectTags(c, "w:t").join("").trim())
        .filter((t) => t.length)
        .join("  |  ");
      if (joined) blocks.push({ kind: "table", text: joined });
    }
  }
  return blocks;
}

/* ─────────────────────────────── pptx ─────────────────────────────── */

/** One block list per slide, in slide order. */
function pptxSlides(files) {
  const names = zipNames(files, "ppt/slides/slide");
  const slides = [];
  for (const name of names) {
    const xml = zipText(files, name);
    // a:p = paragraph; keep shapes in document order
    const paras = [];
    const paraRe = /<a:p(?:\s[^>]*)?>([\s\S]*?)<\/a:p>/g;
    let m;
    while ((m = paraRe.exec(xml))) {
      const text = collectTags(m[1], "a:t").join("").trim();
      if (text) paras.push(text);
    }
    if (paras.length) slides.push(paras);
  }
  return slides;
}

/* ─────────────────────────────── xlsx ─────────────────────────────── */

/** Sheet rows as text lines (shared strings resolved). */
function xlsxRows(files) {
  const shared = collectTags(zipText(files, "xl/sharedStrings.xml"), "t");
  const sheets = zipNames(files, "xl/worksheets/sheet").map((name) => {
    const xml = zipText(files, name);
    const rows = [];
    const rowRe = /<row[^>]*>([\s\S]*?)<\/row>/g;
    let row;
    while ((row = rowRe.exec(xml))) {
      const cells = [];
      const cellRe = /<c[^>]*?(?:\st="(\w+)")?[^>]*>(?:<v>([\s\S]*?)<\/v>)?/g;
      let cell;
      while ((cell = cellRe.exec(row[1]))) {
        const type = cell[1];
        const raw = xmlDecode(cell[2] || "");
        if (!raw) continue;
        cells.push(type === "s" ? shared[Number(raw)] ?? "" : raw);
      }
      if (cells.length) rows.push(cells.join("  |  "));
    }
    return { name: name.replace(/^xl\/worksheets\//, "").replace(/\.xml$/, ""), rows };
  });
  return sheets.filter((s) => s.rows.length);
}

/* ─────────────────────────────── rtf ─────────────────────────────── */

/** Strip RTF control words/groups, keeping readable text. */
function rtfToText(buffer) {
  let text = buffer.toString("latin1");
  text = text.replace(/\\'([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  text = text.replace(/\\par[d]?/g, "\n");
  text = text.replace(/\\line/g, "\n");
  text = text.replace(/\\tab/g, "    ");
  text = text.replace(/\\[a-zA-Z]+-?\d*\s?/g, "");
  text = text.replace(/[{}]/g, "");
  return text.trim();
}

/* ─────────────────────────── block layout → PDF ─────────────────────────── */

const HEADING_SIZES = { 1: 20, 2: 16, 3: 13 };
const BODY_SIZE = 11;
const SMALL_SIZE = 9;
const MARGIN = 50;

/**
 * Render an ordered block list into a paginated PDF buffer.
 * Page breaks before level-1 headings and between pptx slides.
 */
function blocksToPdf(blocks, { pageBreaks = false } = {}) {
  const pages = [];
  let lines = [];
  let fontSize = BODY_SIZE;
  let leading = fontSize * 1.45;
  let margin = MARGIN;
  let used = 0;

  const pageHeight = 841.89;
  const usable = pageHeight - MARGIN * 2;

  const flush = () => {
    if (!lines.length) return;
    pages.push({ type: "text", lines, fontSize, leading, margin });
    lines = [];
    used = 0;
  };

  const push = (text, size, gapBefore = 0) => {
    const lead = size * 1.45;
    const wrapped = wrapToWidth(text, size);
    for (let i = 0; i < wrapped.length; i++) {
      if (used + lead > usable) {
        flush();
        fontSize = size;
        leading = lead;
        margin = MARGIN;
      }
      if (!lines.length) {
        fontSize = size;
        leading = lead;
        margin = MARGIN;
      }
      lines.push(wrapped[i]);
      used += lead;
    }
    used += gapBefore;
  };

  for (const block of blocks) {
    if (pageBreaks && block.kind === "break") {
      flush();
      continue;
    }
    if (block.kind === "heading") {
      if (block.level === 1 && lines.length) flush();
      const size = HEADING_SIZES[block.level] || 13;
      push(block.text, size, 6);
    } else if (block.kind === "bullet") {
      push(`•  ${block.text}`, BODY_SIZE, 0);
    } else if (block.kind === "table") {
      push(block.text, SMALL_SIZE, 4);
    } else {
      push(block.text, BODY_SIZE, 4);
    }
  }
  flush();
  return assemblePages(pages);
}

/** Wrap with the writer's metrics. */
// (wrapToWidth imported at the top)

/** Assemble pages through the shared writer, preserving the page breaks. */
function assemblePages(pages) {
  if (pages.length <= 1) {
    return createTextPdf(pages[0]?.lines.join("\n") ?? "");
  }
  return createPaginatedTextPdf(pages);
}

/* ─────────────────────────────── entry ─────────────────────────────── */

/**
 * Convert an office document to PDF locally.
 *
 * @param {Buffer} buffer   raw file bytes
 * @param {string} ext      lower-case extension ("docx", "pptx", "xlsx", "rtf")
 * @returns {Promise<{buffer:Buffer, engine:string}>}
 */
export async function convertOfficeLocally(buffer, ext) {
  const e = String(ext || "").toLowerCase();
  if (e === "docx" || e === "docm") {
    const files = readZip(buffer);
    const xml = zipText(files, "word/document.xml");
    if (!xml) throw new Error("docx: word/document.xml missing");
    return { buffer: blocksToPdf(docxBlocks(xml)), engine: "local-docx" };
  }
  if (e === "pptx" || e === "pptm" || e === "ppsx") {
    const files = readZip(buffer);
    const slides = pptxSlides(files);
    if (!slides.length) throw new Error("pptx: no slide text found");
    const blocks = [];
    for (const slide of slides) {
      if (blocks.length) blocks.push({ kind: "break" });
      for (const para of slide) blocks.push({ kind: "para", text: para });
    }
    return { buffer: blocksToPdf(blocks, { pageBreaks: true }), engine: "local-pptx" };
  }
  if (e === "xlsx" || e === "xlsm") {
    const files = readZip(buffer);
    const sheets = xlsxRows(files);
    if (!sheets.length) throw new Error("xlsx: no sheet data found");
    const blocks = [];
    for (const sheet of sheets) {
      if (blocks.length) blocks.push({ kind: "break" });
      blocks.push({ kind: "heading", text: sheet.name, level: 2 });
      for (const row of sheet.rows) blocks.push({ kind: "table", text: row });
    }
    return { buffer: blocksToPdf(blocks, { pageBreaks: true }), engine: "local-xlsx" };
  }
  if (e === "rtf") {
    return { buffer: createTextPdf(rtfToText(buffer)), engine: "local-rtf" };
  }
  // legacy binary .doc/.ppt/.xls have no ZIP structure — nothing we can do
  // without LibreOffice.
  throw new Error(
    `.${e} (format Office lama) butuh LibreOffice. Format baru (.docx/.pptx/.xlsx) didukung lokal.`,
  );
}
