/**
 * VEA — /pdf
 *
 * Convert a document or image into a tidy PDF, entirely on the bot host, and
 * send the result back to the chat.
 *
 *   • Office formats (docx, pptx, xlsx, odt, rtf …) → LibreOffice headless,
 *     falling back to Adobe PDF Services (cloud) when LibreOffice is absent.
 *     There is no local text-extraction engine anymore (it dropped images).
 *   • Mode, freely chosen per call: `.pdf mode libre` (LibreOffice only),
 *     `.pdf mode cloud` (Adobe only) or `.pdf mode auto` (LibreOffice →
 *     Adobe, the default; `.pdf cloud` / `.pdf libre` also work). An
 *     explicit mode never silently falls back to the other engine.
 *   • Images (jpg, png, webp …)                     → built-in PDF writer.
 *   • Text files (txt, md, csv, json …)             → built-in PDF writer.
 *
 * The target is the replied message when it carries a file, otherwise the
 * current message when it is itself a document/image. Conversion and limits
 * live in `lib/pdf-convert.js`.
 */
import {
  convertToPdf,
  resolveExtension,
  classifyExtension,
  isLibreOfficeAvailable,
  isAdobeConfigured,
  normalizePdfMode,
  getPdfModeDefault,
} from "../../lib/pdf-convert.js";

const ENGINE_LABEL = {
  libreoffice: "LibreOffice",
  adobe: "Adobe PDF Services",
  "builtin-image": "Gambar → PDF",
  "builtin-text": "Teks → PDF",
  passthrough: "PDF",
};

/**
 * Parse the requested engine mode from command args.
 * Accepted: `.pdf mode libre|cloud|auto`, `.pdf libre`, `.pdf cloud`.
 * @returns {{mode: string|null, invalid: string|null}}
 *          mode=null → no explicit mode (env/default); invalid=raw value on error.
 */
function parseModeArg(args) {
  const list = (Array.isArray(args) ? args : []).map((a) => String(a).trim().toLowerCase()).filter(Boolean);
  if (!list.length) return { mode: null, invalid: null };
  if (list[0] === "mode") {
    const raw = list[1] || "";
    const mode = normalizePdfMode(raw);
    return mode ? { mode, invalid: null } : { mode: null, invalid: raw || "(kosong)" };
  }
  const mode = normalizePdfMode(list[0]);
  return mode ? { mode, invalid: null } : { mode: null, invalid: list[0] };
}

const pluginConfig = {
  name: "pdf",
  alias: ["topdf", "convertpdf", "jadipdf"],
  category: "utility",
  description: "Convert a document/image to PDF",
  usage: ".pdf (reply to a document/image)",
  example: ".pdf",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 15,
  isEnabled: true,
};

/** Pick the media-bearing message: the reply, else the message itself. */
function resolveTarget(m) {
  const quoted = m.quoted;
  if (quoted && (quoted.isDocument || quoted.isImage || quoted.isMedia)) return quoted;
  if (m.isDocument || m.isImage) return m;
  return null;
}

/** Strip any extension and sanitise the base name for the output file. */
function outputFileName(original = "") {
  const base = String(original).split(/[\\/]/).pop() || "";
  const stem = base.replace(/\.[^.]*$/, "").replace(/[^\w\-. ]+/g, "_").trim();
  return `${stem || "converted"}.pdf`;
}

/** Human-readable byte size. */
function humanSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function handler(m, { sock, config }) {
  const prefix = m.prefix || config.command?.prefix || ".";

  const { mode, invalid } = parseModeArg(m.args);
  if (invalid) {
    return m.reply(
      `📄 *PDF Converter*\n\n` +
        `> ❌ Mode "${invalid}" tidak dikenal.\n\n` +
        `*Pilih mode:* \`${prefix}pdf mode libre\` (LibreOffice saja), ` +
        `\`${prefix}pdf mode cloud\` (Adobe saja), atau \`${prefix}pdf mode auto\` (otomatis).`,
    );
  }

  const target = resolveTarget(m);
  if (!target) {
    return m.reply(
      `📄 *PDF Converter*\n\n` +
        `> Reply to a document or image with \`${prefix}pdf\`.\n\n` +
        `*Didukung:* Office (docx, pptx, xlsx, odt, rtf), gambar (jpg, png, webp), teks (txt, md, csv, json).\n` +
        `*LibreOffice:* ${isLibreOfficeAvailable() ? "terpasang ✅ (utama)" : "tidak terpasang"}\n` +
        `*Adobe PDF Services:* ${isAdobeConfigured() ? "terkonfigurasi ✅ (fallback cloud bila LibreOffice tidak ada)" : "belum diatur (`PDF_SERVICES_CLIENT_ID`/`PDF_SERVICES_CLIENT_SECRET` di `.env`)"}\n` +
        `*Mode:* auto (LibreOffice → Adobe) · \`${prefix}pdf mode libre\` · \`${prefix}pdf mode cloud\` · default server: ${getPdfModeDefault()}`,
    );
  }

  const fileName = target.fileName || "";
  const mimetype = target.mimetype || "";
  const ext = resolveExtension(fileName, mimetype);

  if (classifyExtension(ext) === "pdf") {
    return m.reply("📄 File ini sudah berupa PDF.");
  }

  await m.react("🕕");
  try {
    const input = await target.download();
    if (!input) throw new Error("Gagal mengunduh file");

    const { buffer, engine, extension } = await convertToPdf(input, { fileName, mimetype, mode: mode || undefined });

    await sock.sendMessage(
      m.chat,
      {
        document: buffer,
        mimetype: "application/pdf",
        fileName: outputFileName(fileName || `converted.${extension}`),
        caption:
          `📄 *PDF Converter*\n\n` +
          `> ${fileName || `file.${extension}`}\n` +
          `> ${humanSize(input.length)} → ${humanSize(buffer.length)} · ${ENGINE_LABEL[engine] || engine}${mode ? ` · mode ${mode}` : ""}`,
      },
      { quoted: m.raw },
    );
    await m.react("✅");
  } catch (error) {
    await m.react("☢");
    return m.reply(`📄 *PDF Converter*\n\n> ❌ ${error.message}`);
  }
}

export { pluginConfig as config, handler };
