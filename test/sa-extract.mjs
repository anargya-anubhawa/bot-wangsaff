/**
 * VEA — `.sa extract` test (audio extraction from a sound sticker)
 *
 * Covers the feature offline:
 *   • lib: audioMessage langsung dari proto, fallback cache stiker yang pernah
 *     lewat, fallback chunk audio embedded di webp, dan kasus tanpa suara;
 *   • lib: konversi MP3 hasil extract (dan fallback ke audio asli bila gagal);
 *   • plugin: `.sa extract` tanpa balasan stiker -> panduan; membalas stiker
 *     biasa (tanpa suara) -> pesan "tidak punya suara", tidak mengirim audio.
 *
 * Download dari CDN WhatsApp tidak disentuh: jalur unduh diinjeksikan.
 */
import assert from "assert";
import path from "path";
import fs from "fs";

const dbPath = path.join(process.cwd(), "database", "sa-extract-test");
fs.rmSync(dbPath, { recursive: true, force: true });

const { initDatabase, getDatabase } = await import("../lib/database.js");
await initDatabase(dbPath);
const db = getDatabase();
db.setting("ownerNumbers", ["628000000001"]);

const {
  extractStickerAudio,
  extractStickerAudioMp3,
  resolveStickerAudioMessage,
} = await import("../lib/sticker-audio.js");
const { ingatStikerSuara } = await import("../lib/stickerAudioCache.js");

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
  }
}

const CHAT = "19500@g.us";
const ogg = fs.readFileSync(path.join(process.cwd(), "test", "fixtures", "audio-music.ogg"));
const fakeAudioMessage = {
  mediaKey: Buffer.alloc(32, 7),
  directPath: "/fake/audio.opus",
  mimetype: "audio/ogg; codecs=opus",
  fileSha256: Buffer.alloc(32, 3),
  fileLength: 1234,
  seconds: 2,
};
const stickerMsg = (withAudio) => ({
  message: {
    stickerMessage: {
      mimetype: "image/webp",
      mediaKey: Buffer.alloc(32, 1),
      directPath: "/fake/sticker.webp",
      fileSha256: Buffer.alloc(32, 2),
      fileLength: 999,
      ...(withAudio ? { audioMessage: fakeAudioMessage } : {}),
    },
  },
});

/** Bangun buffer webp minimal dari daftar chunk [id, payload]. */
function buildWebp(chunks) {
  const parts = [];
  for (const [id, payload] of chunks) {
    const head = Buffer.alloc(8);
    head.write(id, 0, "ascii");
    head.writeUInt32LE(payload.length, 4);
    parts.push(head, payload);
    if (payload.length % 2) parts.push(Buffer.from([0]));
  }
  const body = Buffer.concat([Buffer.from("WEBP"), ...parts]);
  const riff = Buffer.alloc(8);
  riff.write("RIFF", 0, "ascii");
  riff.writeUInt32LE(body.length, 4);
  return Buffer.concat([riff, body]);
}
const plainWebp = buildWebp([["VP8 ", Buffer.alloc(20, 1)]]);
const embeddedWebp = buildWebp([
  ["VP8 ", Buffer.alloc(20, 1)],
  ["AUDA", ogg],
]);

/* ─────────────────────────────── lib: extraction ─────────────────────────────── */

await check("direct: audioMessage di proto stiker diunduh lewat downloader", async () => {
  const seen = [];
  const out = await extractStickerAudio(stickerMsg(true), {
    downloader: async (audio) => {
      seen.push(audio);
      return ogg;
    },
  });
  assert.ok(out, "extract harus berhasil");
  assert.equal(out.source, "message");
  assert.equal(out.buffer, ogg);
  assert.equal(seen[0], fakeAudioMessage);
});

await check("cache: audioMessage hilang dari proto -> ingatan stiker dipakai", async () => {
  ingatStikerSuara(CHAT, "ST99", fakeAudioMessage);
  const out = await extractStickerAudio(stickerMsg(false), {
    remoteJid: CHAT,
    stanzaId: "ST99",
    downloader: async () => ogg,
  });
  assert.ok(out, "extract dari cache harus berhasil");
  assert.equal(out.source, "cache");
  assert.equal(resolveStickerAudioMessage(stickerMsg(false), { remoteJid: CHAT, stanzaId: "ST99" }), fakeAudioMessage);
});

await check("embedded: chunk audio di dalam webp dipakai, downloader tidak dipanggil", async () => {
  let calls = 0;
  const out = await extractStickerAudio(stickerMsg(false), {
    webpBuffer: embeddedWebp,
    downloader: async () => {
      calls++;
      return ogg;
    },
  });
  assert.ok(out, "extract embedded harus berhasil");
  assert.equal(out.source, "embedded");
  assert.equal(out.buffer.toString("latin1", 0, 4), "OggS");
  assert.equal(calls, 0);
});

await check("tanpa suara: stiker biasa menghasilkan null (bukan error)", async () => {
  const out = await extractStickerAudio(stickerMsg(false), {
    webpBuffer: plainWebp,
    downloader: async () => ogg,
  });
  assert.equal(out, null);
  const mp3 = await extractStickerAudioMp3(stickerMsg(false), { downloader: async () => ogg });
  assert.equal(mp3, null);
});

await check("mp3: hasil extract dikonversi ke MP3", async () => {
  const out = await extractStickerAudioMp3(stickerMsg(true), { downloader: async () => ogg });
  assert.ok(out, "extract mp3 harus berhasil");
  assert.equal(out.converted, true);
  assert.equal(out.mimetype, "audio/mpeg");
  const head = out.buffer.subarray(0, 3).toString("latin1");
  const frameSync = out.buffer[0] === 0xff && (out.buffer[1] & 0xe0) === 0xe0;
  assert.ok(head === "ID3" || frameSync, `buffer bukan MP3 (head=${JSON.stringify(head)})`);
});

await check("mp3 gagal konversi -> audio asli tetap dikirim (converted=false)", async () => {
  const out = await extractStickerAudioMp3(stickerMsg(true), {
    downloader: async () => ogg,
    converter: async () => {
      throw new Error("ffmpeg boom");
    },
  });
  assert.ok(out);
  assert.equal(out.converted, false);
  assert.equal(out.buffer, ogg);
  assert.equal(out.mimetype, "audio/ogg; codecs=opus");
});

/* ─────────────────────────────── plugin: routing ─────────────────────────────── */

const plugin = await import("../plugins/sticker/stickeraudio.js");
const handler = plugin.handler;
const OWNER = "628000000001@s.whatsapp.net";

function makeSock() {
  const sent = [];
  return {
    sent,
    sendMessage: async (jid, content, opts) => {
      sent.push({ jid, content, opts });
      return { key: { id: `m${sent.length}` } };
    },
  };
}
const audioSent = (sent) => sent.filter((s) => s.content?.audio);
const textSent = (sent) => sent.map((s) => s.content?.text || "").join("\n");

await check(".sa extract tanpa balasan stiker -> panduan, tidak mengirim audio", async () => {
  const sock = makeSock();
  const m = {
    isImage: false, isVideo: false, isSticker: false, isAudio: false, isDocument: false,
    chat: CHAT, sender: OWNER, prefix: ".", command: "sa", text: "extract",
    raw: { key: { id: "M1", remoteJid: CHAT }, message: { conversation: ".sa extract" } },
  };
  await handler(m, { sock });
  assert.equal(audioSent(sock.sent).length, 0);
  assert.ok(textSent(sock.sent).includes("Balas stiker bersuara"), textSent(sock.sent));
});

await check(".sa extract membalas stiker biasa -> 'tidak punya suara', tidak mengirim audio", async () => {
  const sock = makeSock();
  const m = {
    isImage: false, isVideo: false, isSticker: false, isAudio: false, isDocument: false,
    chat: CHAT, sender: OWNER, prefix: ".", command: "sa", text: "extract",
    quoted: { isSticker: true, download: async () => plainWebp },
    raw: {
      key: { id: "M2", remoteJid: CHAT },
      message: {
        extendedTextMessage: {
          text: ".sa extract",
          contextInfo: {
            stanzaId: "ST-BASA",
            participant: OWNER,
            quotedMessage: {
              stickerMessage: {
                mimetype: "image/webp",
                mediaKey: Buffer.alloc(32, 1),
                directPath: "/fake/sticker.webp",
                fileSha256: Buffer.alloc(32, 2),
                fileLength: 999,
              },
            },
          },
        },
      },
    },
  };
  await handler(m, { sock });
  assert.equal(audioSent(sock.sent).length, 0, "stiker tanpa suara tidak boleh menghasilkan audio");
  assert.ok(textSent(sock.sent).includes("tidak punya suara"), textSent(sock.sent));
});

/* ─────────────────────────────── report ─────────────────────────────── */

let failed = 0;
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : ` — ${r.error}`}`);
  if (!r.ok) failed++;
}
console.log(`\n${results.length - failed}/${results.length} .sa extract checks passed`);
fs.rmSync(dbPath, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
