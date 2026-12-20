/**
 * VEA — minimal ZIP reader (dependency-free)
 *
 * Office documents (docx/pptx/xlsx) are ZIP archives of XML parts. This reads
 * them with nothing but Node's built-in `zlib.inflateRawSync`: it walks the
 * central directory, inflates each entry, and hands the caller a name → Buffer
 * map. Enough for the local office→PDF fallback in `lib/office-pdf.js` — not a
 * general-purpose zip library.
 */
import zlib from "zlib";

const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;
const LOC_SIG = 0x04034b50;

/** The End Of Central Directory record (searched backwards, comment may follow). */
function findEocd(buf) {
  const min = Math.max(0, buf.length - 22 - 65535);
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i;
  }
  return -1;
}

/**
 * Extract every entry of a ZIP buffer.
 * @param {Buffer} buffer
 * @returns {Map<string, Buffer>} path → bytes (empty on any structural error)
 */
export function readZip(buffer) {
  const files = new Map();
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) return files;

  const eocd = findEocd(buffer);
  if (eocd < 0) return files;
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);

  for (let i = 0; i < count; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== CEN_SIG) break;
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLen).toString("utf8");
    offset += 46 + nameLen + extraLen + commentLen;

    // locate the local header to get the true data start
    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== LOC_SIG) continue;
    const lNameLen = buffer.readUInt16LE(localOffset + 26);
    const lExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const raw = buffer.subarray(dataStart, dataStart + compressedSize);

    try {
      if (method === 0) {
        files.set(name, Buffer.from(raw));
      } else if (method === 8) {
        files.set(name, zlib.inflateRawSync(raw));
      }
    } catch {
      /* a broken entry must not kill the whole read */
    }
  }
  return files;
}

/** UTF-8 text of a ZIP entry, or "" when missing. */
export function zipText(files, name) {
  const buf = files.get(name);
  return buf ? buf.toString("utf8") : "";
}

/** Every entry name matching a prefix, sorted naturally. */
export function zipNames(files, prefix) {
  return [...files.keys()].filter((n) => n.startsWith(prefix)).sort((a, b) => {
    const na = Number(a.match(/(\d+)\.xml$/)?.[1] || 0);
    const nb = Number(b.match(/(\d+)\.xml$/)?.[1] || 0);
    return na - nb || a.localeCompare(b);
  });
}
