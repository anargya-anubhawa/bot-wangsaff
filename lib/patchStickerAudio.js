/*
 * Tambal protobuf StickerMessage Baileys agar mendukung `audioMessage`
 * (fitur "sound sticker" WhatsApp).
 *
 * Kenapa perlu: sebagian Baileys builds tidak punya field `audioMessage`, jadi
 * audio yang disisipkan dibuang saat encode -> stiker terkirim tanpa suara.
 *
 * Nomor field diambil dari schema proto zapo-js 1.12.1 (yang dipakai bot lain
 * dan terbukti membuat sound sticker): `StickerMessage.audioMessage` =
 * field **26**, wire type 2, tipe `Message.AudioMessage`. Tag protobuf =
 * (26 << 3) | 2 = 210.
 *
 * Ada DUA arah yang harus ditambal:
 *
 *   1. KELUAR — `SM.encode` dibungkus agar field 26 ikut ditulis.
 *   2. MASUK  — `SM.decode` dibungkus agar field 26 dipulihkan. Tanpa ini
 *      detektor `antiaudio` tidak pernah melihat audio: protobufjs membuang
 *      field yang tidak dikenal saat decode, dan karena Baileys hanya
 *      menyimpan hasil `proto.Message.decode(...)` (byte mentah tidak
 *      diteruskan ke `messages.upsert`), audio lenyap sebelum kode kita
 *      sempat memeriksanya.
 *
 * `decode` menerima `Reader` yang posisinya sudah bergeser, jadi kita pulihkan
 * byte asli lewat `reader.buf` + `reader.pos` sebelum memanggil decoder asli,
 * lalu memindai salinan byte tersebut untuk tag 210.
 */

import { proto } from "@whiskeysockets/baileys";
import protobufMinimal from "protobufjs/minimal.js";

// `protobufjs/minimal` is CommonJS; under ESM the named `Reader` arrives via the
// default export's interop, so read it from there rather than a named import.
const Reader = protobufMinimal.Reader;

const FIELD_TAG = 210; // StickerMessage.audioMessage: field 26, wire type 2
const FIELD_NUMBER = 26;

let patched = false;

export function patchStickerAudio() {
  if (patched) return;
  const SM = proto?.Message?.StickerMessage;
  const Audio = proto?.Message?.AudioMessage;
  if (!SM?.encode || !SM?.decode || !Audio?.encode) return;

  // Baileys 7.2.x already includes the field in its native schema.
  if (Object.hasOwn(SM.prototype || {}, "audioMessage")) {
    patched = true;
    return;
  }

  /* ── arah KELUAR: tulis field 26 ── */
  const encodeAsli = SM.encode;
  SM.encode = function encode(m, w) {
    // Encode field-field StickerMessage biasa dulu.
    const writer = encodeAsli(m, w);
    // Sisipkan audioMessage (field 26) di akhir, sebelum parent memanggil
    // ldelim(). Audio di-encode sebagai nested Message.AudioMessage.
    if (m && m.audioMessage != null && Object.hasOwnProperty.call(m, "audioMessage")) {
      Audio.encode(m.audioMessage, writer.uint32(FIELD_TAG).fork()).ldelim();
    }
    return writer;
  };

  /* ── arah MASUK: pulihkan field 26 ── */
  const decodeAsli = SM.decode;
  SM.decode = function decode(reader, length) {
    /*
     * Ambil salinan byte yang akan dibaca decoder asli. `reader.buf` adalah
     * buffer utuh dan `reader.pos` posisi saat ini, sehingga rentang yang
     * relevan adalah [pos, pos + length) — atau sampai akhir buffer bila
     * panjang tidak diberikan.
     */
    let snapshot = null;
    try {
      if (reader && reader.buf) {
        const start = reader.pos ?? 0;
        const end = typeof length === "number" ? Math.min(start + length, reader.buf.length) : reader.buf.length;
        if (end > start) snapshot = Buffer.from(reader.buf.subarray(start, end));
      }
    } catch {
      /* snapshot bersifat best-effort; decode tetap harus jalan */
    }

    const msg = decodeAsli.call(this, reader, length);

    if (snapshot && msg && msg.audioMessage == null) {
      try {
        const audio = scanForAudioField(snapshot, Audio);
        if (audio && (audio.mediaKey || audio.directPath || audio.url)) {
          msg.audioMessage = audio;
        }
      } catch {
        /* field rusak -> biarkan tanpa audio, jangan gagalkan decode */
      }
    }
    return msg;
  };

  patched = true;
}

/**
 * Cari `StickerMessage.audioMessage` (field 26, wire type 2) di dalam byte
 * mentah sebuah StickerMessage lalu decode isinya.
 *
 * @param {Buffer|Uint8Array|null} raw byte `stickerMessage` apa adanya
 * @returns {object|null} AudioMessage terdecode, atau null
 */
export function stickerAudioFromRaw(raw) {
  const Audio = proto?.Message?.AudioMessage;
  if (!Audio?.decode || !raw?.length) return null;
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  try {
    return scanForAudioField(buf, Audio);
  } catch {
    return null;
  }
}

/**
 * Pemindaian linear protobuf untuk tag 210. Protobuf menyertakan tag+wiretype
 * pada setiap field, jadi pemindaian aman selama varint dan seluruh wiretype
 * yang mungkin muncul di StickerMessage ditangani.
 */
function scanForAudioField(buf, Audio) {
  let i = 0;
  while (i < buf.length) {
    const [tag, next] = readVarint(buf, i);
    if (tag === null) return null;
    i = next;
    const field = tag >>> 3;
    const wire = tag & 0x7;

    if (wire === 2) {
      const [len, afterLen] = readVarint(buf, i);
      if (len === null) return null;
      const start = afterLen;
      const end = start + len;
      if (end > buf.length) return null;
      if (field === FIELD_NUMBER) {
        return decodeNested(Audio, buf.subarray(start, end));
      }
      i = end;
    } else if (wire === 0) {
      const [, after] = readVarint(buf, i);
      if (after === null) return null;
      i = after;
    } else if (wire === 5) {
      i += 4;
    } else if (wire === 1) {
      i += 8;
    } else {
      return null; // wiretype tidak didukung di StickerMessage
    }
  }
  return null;
}

function readVarint(buf, pos) {
  let result = 0;
  let shift = 0;
  let i = pos;
  while (i < buf.length) {
    const byte = buf[i++];
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return [result >>> 0, i];
    shift += 7;
    if (shift > 49) return [null, pos];
  }
  return [null, pos];
}

/** Decode a nested message from a Buffer using protobufjs' minimal Reader. */
function decodeNested(Type, sub) {
  try {
    return Type.decode(new Reader(sub));
  } catch {
    return null;
  }
}
