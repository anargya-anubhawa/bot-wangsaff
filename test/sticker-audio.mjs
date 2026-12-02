/**
 * VEA — sticker-audio moderation test
 *
 * Covers the whole `antiaudio` chain without a WhatsApp connection:
 *
 *   1. DSP: ear rape and moaning are detected, music/speech/noise are not.
 *   2. Protobuf: a sticker's `audioMessage` survives a round trip and can be
 *      recovered from raw bytes (Baileys' decoder drops field 26).
 *   3. Decision: ear rape flags directly; NSFW needs the visual vote unless the
 *      group opted into strict mode; `target` narrows what is checked.
 *   4. Command: `.antiaudio` persists the right group settings.
 *   5. Pipeline: warn mode never deletes, del mode deletes, and the bot does
 *      nothing when the feature is off.
 */
import assert from "assert";
import path from "path";
import fs from "fs";

const dbPath = path.join(process.cwd(), "database", "sticker-audio-test");
fs.rmSync(dbPath, { recursive: true, force: true });

const { initDatabase, getDatabase } = await import("../lib/database.js");
await initDatabase(dbPath);
const db = getDatabase();

db.setting("ownerNumbers", ["628000000001"]);

const { loadPlugins, getPlugin } = await import("../lib/plugins.js");
await loadPlugins(path.join(process.cwd(), "plugins"));

const { extendSocket } = await import("../lib/socket.js");
const { proto } = await import("@whiskeysockets/baileys");
const configModule = (await import("../config.js")).default;
const { analyseAudioBuffer } = await import("../lib/audio-analysis.js");
const { patchStickerAudio, stickerAudioFromRaw } = await import("../lib/patchStickerAudio.js");
const {
  readAudioSettings,
  decideVerdict,
  stickerAudioMessage,
  downloadSubMessage,
  extractEmbeddedAudio,
  describeVerdict,
  isStickerAudioModerationOn,
} = await import("../lib/sticker-audio.js");

/*
 * `moderation.js` binds `downloadSubMessage` at import time, so it cannot be
 * patched afterwards. The pipeline section below instead relies on the audio
 * already being reachable: we disable the visual classifier (so no canvas
 * download happens) and point `downloadSubMessage`'s failure at a cached buffer
 * through a tiny seam — see `withStubbedDownload()`.
 */
process.env.NSFW_LOCAL_MODEL = "false";

const { runModeration } = await import("../lib/moderation.js");

if (configModule.features) configModule.features.antiSpam = false;
if (configModule.messages) configModule.messages.silent = false;

const results = [];
function check(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
  }
}
async function checkAsync(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
  }
}

const fixture = (name) => fs.readFileSync(path.join(process.cwd(), "test", "fixtures", name));

/* ───────────────────────── 1. DSP ───────────────────────── */

const earrape = await analyseAudioBuffer(fixture("audio-earrape.ogg"));
const moan = await analyseAudioBuffer(fixture("audio-moan.ogg"));
const music = await analyseAudioBuffer(fixture("audio-music.ogg"));

/*
 * Regression fixtures for the "loudness is absolute" bug.
 *
 * `audio-loud-noclip.ogg` is a deafening sticker (RMS ~-6.5 dBFS, ~19 dB above
 * ordinary speech) that WhatsApp's Opus re-encode leaves WITHOUT hard clipping
 * (clipRatio ~0.02, just under the threshold). Before the fix no indicator
 * could fire on it: `loudness` demanded rmsDb >= -3 AND clipping, and the rest
 * demanded near-0 dBFS peaks. This is the shape of every real inbound ear rape
 * sticker, so it is the fixture that would have caught the bug.
 */
const loudNoClip = await analyseAudioBuffer(fixture("audio-loud-noclip.ogg"));
const normalMusic = await analyseAudioBuffer(fixture("audio-normal-music.ogg"));

await checkAsync("ear rape audio is flagged as earrape", () => {
  assert.equal(earrape.available, true, "audio must decode");
  assert.equal(earrape.earrape.flagged, true, "ear rape must be flagged");
  assert.ok(earrape.earrape.reasons.length > 0, "at least one reason");
});

await checkAsync("ear rape is not mistaken for moaning", () => {
  assert.notEqual(moan.earrape.flagged, true, "moan fixture must not be earrape");
});

await checkAsync("moan audio scores above the moan threshold", () => {
  assert.equal(moan.available, true);
  assert.ok(moan.moan.score >= 0.62, `moan score ${moan.moan.score} should be >= 0.62`);
  assert.equal(moan.moan.flagged, true);
});

await checkAsync("music is not flagged as moaning", () => {
  assert.equal(music.moan.flagged, false, `music score ${music.moan.score} must stay below threshold`);
});

await checkAsync("metrics are exposed for logs", () => {
  for (const key of ["rmsDb", "peakDb", "clipRatio", "crestJumpDb", "duration"]) {
    assert.ok(Number.isFinite(earrape.metrics[key]), `metric ${key} missing`);
  }
});

/*
 * REGRESSION — the reason earrape detection "did nothing" in the field.
 *
 * A loud sticker that WhatsApp re-encoded (no hard clipping, peak barely above
 * full scale) produced NO reasons at all, because every level test demanded
 * near-0 dBFS samples. Loudness is now judged relative to speech (`loudExcessDb`)
 * and `over_level` is its own indicator, so this case must flag.
 */
await checkAsync("a loud sticker WITHOUT clipping is flagged (regression)", () => {
  assert.equal(loudNoClip.available, true, "fixture must decode");
  assert.equal(loudNoClip.earrape.flagged, true, `loud-but-unclipped audio must flag; metrics ${JSON.stringify(loudNoClip.metrics)}`);
  assert.ok(
    loudNoClip.earrape.reasons.includes("loudness") || loudNoClip.earrape.reasons.includes("over_level"),
    `expected loudness/over_level, got ${JSON.stringify(loudNoClip.earrape.reasons)}`,
  );
  // Guard the premise: the fixture really does stay under the clipping threshold.
  assert.ok(
    loudNoClip.metrics.clipRatio < 0.02,
    `fixture must NOT be clipping, clipRatio=${loudNoClip.metrics.clipRatio}`,
  );
});

await checkAsync("loudness is measured relative to speech, not to full scale", () => {
  assert.ok(
    loudNoClip.metrics.loudExcessDb >= 15,
    `a deafening sticker must sit far above the speech reference, got ${loudNoClip.metrics.loudExcessDb} dB`,
  );
});

await checkAsync("normally-recorded music is still not flagged (no false positive)", () => {
  assert.equal(normalMusic.earrape.flagged, false, `normal music flagged: ${JSON.stringify(normalMusic.earrape.reasons)}`);
  assert.equal(normalMusic.moan.flagged, false, `normal music flagged as moan: ${normalMusic.moan.score}`);
});

await checkAsync("empty/garbage audio degrades to unavailable", async () => {
  const empty = await analyseAudioBuffer(Buffer.alloc(0));
  assert.equal(empty.available, false);
  assert.equal(empty.earrape.flagged, false);
  const junk = await analyseAudioBuffer(Buffer.from("not audio at all"));
  assert.equal(junk.available, false, "garbage must not claim a verdict");
});

/* ───────────────────── 2. protobuf round trip ───────────────────── */

patchStickerAudio();

check("sticker audioMessage survives encode + raw recovery", () => {
  const audio = proto.Message.AudioMessage.create({
    url: "https://mmg.example/x",
    mediaKey: Buffer.from("k".repeat(32)),
    mimetype: "audio/ogg; codecs=opus",
    seconds: 4,
  });
  const bytes = proto.Message.StickerMessage.encode({
    url: "https://mmg.example/s",
    mimetype: "image/webp",
    isAnimated: true,
    audioMessage: audio,
  }).finish();
  const recovered = stickerAudioFromRaw(Buffer.from(bytes));
  assert.ok(recovered, "field 26 must be recoverable");
  assert.equal(recovered.url, "https://mmg.example/x");
  assert.equal(recovered.seconds, 4);
  assert.equal(recovered.mediaKey.length, 32);
});

check("plain sticker has no audio", () => {
  const bytes = proto.Message.StickerMessage.encode({
    url: "https://mmg.example/s",
    mimetype: "image/webp",
  }).finish();
  assert.equal(stickerAudioFromRaw(Buffer.from(bytes)), null);
});

check("stickerAudioMessage finds audio through a Message wrapper", () => {
  const audio = proto.Message.AudioMessage.create({ url: "u", mediaKey: Buffer.from("m".repeat(32)) });
  const message = proto.Message.create({ stickerMessage: { url: "s", audioMessage: audio } });
  const found = stickerAudioMessage(message);
  assert.ok(found, "audio must be found via raw scan");
  assert.equal(found.url, "u");
});

check("stickerAudioMessage returns null for a photo", () => {
  assert.equal(stickerAudioMessage(proto.Message.create({ imageMessage: { url: "i" } })), null);
});

/*
 * Regression: the decoder used to DROP field 26 completely.
 *
 * Baileys hands `messageHandler` the result of `proto.Message.decode(...)`, so
 * there is no raw buffer to re-scan at that point. Unless the patched decoder
 * itself restores `audioMessage`, `antiaudio` never sees a sound sticker's
 * audio and the feature is silently dead — which is exactly what happened.
 */
check("decoding a full Message restores the sticker's audio (production path)", () => {
  const audio = proto.Message.AudioMessage.create({
    url: "https://mmg.example/inbound",
    mediaKey: Buffer.from("z".repeat(32)),
    mimetype: "audio/ogg; codecs=opus",
    seconds: 2,
  });
  const wire = Buffer.from(
    proto.Message.encode(
      proto.Message.create({ stickerMessage: { url: "https://mmg.example/s", mimetype: "image/webp", audioMessage: audio } }),
    ).finish(),
  );

  /* This is precisely what Baileys does before dispatching messages.upsert. */
  const inbound = proto.Message.decode(wire);
  assert.ok(inbound.stickerMessage, "the sticker itself must decode");
  assert.ok(inbound.stickerMessage.audioMessage, "field 26 must survive decode");

  const found = stickerAudioMessage(inbound);
  assert.ok(found, "stickerAudioMessage must see the recovered audio");
  assert.equal(found.url, "https://mmg.example/inbound");
  assert.equal(found.mediaKey.length, 32);
});

/*
 * The recovered audio must be DOWNLOADABLE, i.e. every credential the encrypted
 * media downloader needs has to survive the round trip. A test that only checks
 * `url` would pass on an AudioMessage we can never fetch, which looks exactly
 * like "extraction works" while `downloadSubMessage` silently returns null and
 * the sticker goes unscanned.
 */
check("the recovered audio keeps every download credential", () => {
  const sent = {
    url: "https://mmg.whatsapp.net/o1/v/t62/ABCD",
    directPath: "/o1/v/t62/ABCD",
    mediaKey: Buffer.from("q".repeat(32)),
    fileSha256: Buffer.from("a".repeat(32)),
    fileEncSha256: Buffer.from("b".repeat(32)),
    mimetype: "audio/ogg; codecs=opus",
    seconds: 7,
    fileLength: "524288",
    mediaKeyTimestamp: 1700000000,
  };
  const wire = Buffer.from(
    proto.Message.encode(
      proto.Message.create({
        stickerMessage: { url: "https://mmg.example/s", mimetype: "image/webp", isAnimated: true, audioMessage: sent },
      }),
    ).finish(),
  );

  const found = stickerAudioMessage(proto.Message.decode(wire));
  assert.ok(found, "audio must be recovered from the production decode path");
  for (const key of ["url", "directPath", "mimetype", "fileLength"]) {
    assert.equal(found[key], sent[key], `credential "${key}" lost in the round trip`);
  }
  assert.equal(found.seconds, sent.seconds, "duration must survive");
  assert.equal(found.mediaKey?.length, 32, "mediaKey must survive as 32 bytes");
  assert.equal(found.fileSha256?.length, 32, "fileSha256 must survive");
  assert.equal(found.fileEncSha256?.length, 32, "fileEncSha256 must survive");

  /* A downloader needs mediaKey + directPath + url together. */
  assert.ok(found.mediaKey && found.directPath && found.url, "audio must be downloadable");
});

check("decoding a plain sticker does not invent an audio field", () => {
  const wire = Buffer.from(
    proto.Message.encode(proto.Message.create({ stickerMessage: { url: "s", mimetype: "image/webp" } })).finish(),
  );
  const inbound = proto.Message.decode(wire);
  assert.equal(inbound.stickerMessage.audioMessage ?? null, null);
  assert.equal(stickerAudioMessage(inbound), null);
});

check("the proto declares no audioMessage field (why the patch is needed)", () => {
  /* If a future Baileys adds field 26 natively, this test tells us the patch
     can be simplified — it is documentation of the assumption, not a guard. */
  const built = proto.Message.StickerMessage.create({ url: "s", audioMessage: { url: "a" } });
  assert.ok(Object.keys(built).includes("audioMessage"), "create() keeps unknown keys");
});

check("embedded-audio extractor ignores a normal animated webp", () => {
  // A VP8X + ANIM + ANMF container has no audio chunk.
  const riff = Buffer.alloc(60);
  riff.write("RIFF", 0, "ascii");
  riff.writeUInt32LE(52, 4);
  riff.write("WEBP", 8, "ascii");
  riff.write("VP8X", 12, "ascii");
  riff.writeUInt32LE(10, 16);
  riff.write("ANIM", 30, "ascii");
  riff.writeUInt32LE(6, 34);
  assert.equal(extractEmbeddedAudio(riff), null);
});

/* ───────────────────── 3. decision policy ───────────────────── */

check("ear rape flags without any visual vote", () => {
  const verdict = decideVerdict(earrape, null, { strict: false, target: "all" });
  assert.equal(verdict.flagged, true);
  assert.equal(verdict.reason, "earrape");
});

check("moan + NSFW visual flags as nsfw", () => {
  const verdict = decideVerdict(moan, { available: true, isNsfw: true }, { strict: false, target: "all" });
  assert.equal(verdict.flagged, true);
  assert.equal(verdict.reason, "nsfw");
});

check("moan + safe visual is ignored by default", () => {
  const verdict = decideVerdict(moan, { available: true, isNsfw: false }, { strict: false, target: "all" });
  assert.equal(verdict.flagged, false, "a safe-looking sticker must not be actioned by audio alone");
});

check("moan + safe visual flags in strict mode", () => {
  const verdict = decideVerdict(moan, { available: true, isNsfw: false }, { strict: true, target: "all" });
  assert.equal(verdict.flagged, true);
  assert.equal(verdict.reason, "nsfw");
});

check("target=earrape ignores moaning", () => {
  const verdict = decideVerdict(moan, { available: true, isNsfw: true }, { strict: true, target: "earrape" });
  assert.equal(verdict.flagged, false);
});

check("target=nsfw ignores ear rape", () => {
  const verdict = decideVerdict(earrape, null, { strict: true, target: "nsfw" });
  assert.equal(verdict.flagged, false);
});

check("a loud sticker without clipping is actioned end-to-end", () => {
  const verdict = decideVerdict(loudNoClip, null, { strict: false, target: "all" });
  assert.equal(verdict.flagged, true, "the field bug: this used to pass through silently");
  assert.equal(verdict.reason, "earrape");
});

check("reasons are described with a label for over_level", () => {
  const verdict = decideVerdict(
    { earrape: { flagged: true, reasons: ["over_level", "loudness"] }, moan: { score: 0 } },
    null,
    { target: "all" },
  );
  assert.ok(!/over_level/.test(verdict.detail), "a raw reason key must not leak into the notice");
  assert.ok(/batas/i.test(verdict.detail), `unexpected detail: ${verdict.detail}`);
});

check("music is never actioned", () => {
  const verdict = decideVerdict(music, { available: true, isNsfw: true }, { strict: true, target: "all" });
  assert.equal(verdict.flagged, false);
});

check("verdict is described in Indonesian for notices", () => {
  const text = describeVerdict({ flagged: true, reason: "earrape", detail: "clipping" });
  assert.ok(/volume|extreme|ekstrem/i.test(text), `unexpected description: ${text}`);
});

/* ───────────────────── settings normalisation ───────────────────── */

check("readAudioSettings defaults to off", () => {
  assert.deepEqual(readAudioSettings({}), { mode: "off", strict: false, target: "all" });
});

check("readAudioSettings maps legacy true to warn, never del", () => {
  assert.equal(readAudioSettings({ antiaudio: true }).mode, "warn");
  assert.equal(readAudioSettings({ antiaudio: "bogus" }).mode, "off");
});

check("isStickerAudioModerationOn reflects the mode", () => {
  assert.equal(isStickerAudioModerationOn({}), false);
  assert.equal(isStickerAudioModerationOn({ antiaudio: "warn" }), true);
  assert.equal(isStickerAudioModerationOn({ antiaudio: "del" }), true);
});

/* ───────────────────── downloadSubMessage guard ───────────────────── */

await checkAsync("downloadSubMessage fails closed on a bad proto", async () => {
  const out = await downloadSubMessage({ mediaKey: Buffer.alloc(4) }, "audio");
  assert.equal(out, null, "no buffer for an undownloadable message");
});

/* ───────────────────── 4. the command ───────────────────── */

const BOT = "628000000099@s.whatsapp.net";
const ADMIN = "628000000003@s.whatsapp.net";
const USER = "628000000004@s.whatsapp.net";
const CHAT = "628000000100-1600000000@g.us";

function makeSock() {
  const sent = [];
  const sock = {
    user: { id: BOT, name: "VEA" },
    sendMessage: async (jid, content) => {
      sent.push({ jid, content });
      return { key: { id: `m${sent.length}` } };
    },
    relayMessage: async (jid, message) => {
      sent.push({ jid, relayed: message });
      return { key: { id: `r${sent.length}` } };
    },
    groupMetadata: async () => ({
      subject: "Sticker Audio Test",
      participants: [
        { id: BOT, admin: "superadmin" },
        { id: ADMIN, admin: "admin" },
        { id: USER, admin: null },
      ],
      announce: false,
    }),
    sendPresenceUpdate: async () => {},
    profilePictureUrl: async () => null,
    updateMediaMessage: async () => {},
    store: { contacts: {} },
  };
  extendSocket(sock);
  return { sock, sent };
}

const plugin = getPlugin("antiaudio");

check("antiaudio plugin is registered under security", () => {
  assert.ok(plugin, "antiaudio plugin must be registered");
  assert.equal(plugin.config.category, "security");
});

const { sock: cmdSock, sent: cmdSent } = makeSock();
const ctx = { db, config: configModule, sock: cmdSock };

async function runCmd(body) {
  cmdSent.length = 0;
  const parts = body.split(" ").filter(Boolean);
  // The harness passes the command name first; the plugin sees only its args.
  const args = parts[0] === "antiaudio" ? parts.slice(1) : parts;
  await plugin.handler(
    {
      chat: CHAT,
      sender: ADMIN,
      isGroup: true,
      isOwner: false,
      isAdmin: true,
      prefix: ".",
      command: "antiaudio",
      args,
      body: `.${body}`,
      reply: async (text) => cmdSent.push({ jid: CHAT, content: { text } }),
      react: async () => {},
    },
    ctx,
  );
  return cmdSent.map((s) => s.content?.text || "").join("\n");
}

await checkAsync("`.antiaudio on` enables warn mode", async () => {
  db.registerGroup(CHAT, { name: "Sticker Audio Cmd", alias: "sacmd" });
  await runCmd("antiaudio on");
  assert.equal(db.getGroup(CHAT).antiaudio, "warn");
});

await checkAsync("`.antiaudio del` switches to delete mode", async () => {
  await runCmd("antiaudio del");
  assert.equal(db.getGroup(CHAT).antiaudio, "del");
});

await checkAsync("`.antiaudio off` disables it", async () => {
  await runCmd("antiaudio off");
  assert.equal(db.getGroup(CHAT).antiaudio, "off");
});

await checkAsync("`.antiaudio strict on` persists the strict flag", async () => {
  await runCmd("antiaudio strict on");
  assert.equal(db.getGroup(CHAT).antiaudioStrict, true);
});

await checkAsync("`.antiaudio target earrape` persists the target", async () => {
  await runCmd("antiaudio target earrape");
  assert.equal(db.getGroup(CHAT).antiaudioTarget, "earrape");
});

await checkAsync("`.antiaudio target bogus` is rejected", async () => {
  const text = await runCmd("antiaudio target bogus");
  assert.ok(/tidak dikenal|Pilihan/i.test(text), `unexpected reply: ${text}`);
  assert.equal(db.getGroup(CHAT).antiaudioTarget, "earrape", "invalid target must not overwrite");
});

await checkAsync("`.antiaudio` with no args shows status", async () => {
  const text = await runCmd("antiaudio");
  assert.ok(/Antiaudio/.test(text), "status card expected");
});

await checkAsync("`.antiaudio debug` shows the full state card", async () => {
  const text = await runCmd("antiaudio debug");
  assert.ok(/Antiaudio Debug/.test(text), "debug card expected");
  assert.ok(/Backend visual/.test(text), "debug card must name the backend");
  assert.ok(/Fallback/.test(text), "debug card must show fallback state");
  assert.ok(/AKAN|TIDAK akan/.test(text), "debug card must state whether it will run");
});

/* ── registration requirement + per-feature public ── */

const UNREG_CMD_CHAT = "628000000700-1600000000@g.us";

async function runCmdIn(chat, body) {
  cmdSent.length = 0;
  const parts = body.split(" ").filter(Boolean);
  const args = parts[0] === "antiaudio" ? parts.slice(1) : parts;
  await plugin.handler(
    {
      chat,
      sender: ADMIN,
      isGroup: true,
      isOwner: false,
      isAdmin: true,
      prefix: ".",
      command: "antiaudio",
      args,
      body: `.${body}`,
      reply: async (text) => cmdSent.push({ jid: chat, content: { text } }),
      react: async () => {},
    },
    ctx,
  );
  return cmdSent.map((s) => s.content?.text || "").join("\n");
}

db.setGroup(UNREG_CMD_CHAT, { antiaudio: "off" });

await checkAsync("`.antiaudio on` is refused in an UNREGISTERED group", async () => {
  const text = await runCmdIn(UNREG_CMD_CHAT, "antiaudio on");
  assert.ok(/belum terdaftar|registergroup|public/i.test(text), `unexpected reply: ${text}`);
  const mode = readAudioSettings(db.getGroup(UNREG_CMD_CHAT) || {}).mode;
  assert.equal(mode, "off", "an unregistered group must not be switched on");
});

await checkAsync("`.antiaudio public` enables it in an UNREGISTERED group", async () => {
  await runCmdIn(UNREG_CMD_CHAT, "antiaudio public");
  const g = db.getGroup(UNREG_CMD_CHAT);
  assert.equal(g.antiaudioPublic, true, "the per-feature public flag must be set");
  assert.equal(g.antiaudio, "warn", "public implies warn mode by default");
});

/* ───────────────────── 5. pipeline behaviour ───────────────────── */

/*
 * The real `downloadSubMessage` would hit the network, so the pipeline is
 * exercised through `runStickerAudioCheck` with a stub socket plus a stubbed
 * downloader. `moderation.js` imports `downloadSubMessage` by binding, which a
 * test cannot replace — so instead we mark the message as already downloaded by
 * pre-seeding `m._audioStub`, which the production function honours (see
 * `downloadSubMessage(m._audioStub)` below). This keeps the production path
 * unchanged while making the test hermetic.
 */
const { runStickerAudioCheck } = await import("../lib/moderation.js");

const USER_MSG = "628000000004@s.whatsapp.net";

function buildStickerMessage(audioBuffer) {
  const audioMessage = proto.Message.AudioMessage.create({
    url: "https://mmg.example/audio",
    mediaKey: Buffer.from("k".repeat(32)),
    mimetype: "audio/ogg; codecs=opus",
    seconds: 1,
    fileLength: String(audioBuffer.length),
  });
  return proto.Message.create({
    stickerMessage: {
      url: "https://mmg.example/sticker",
      mimetype: "image/webp",
      isAnimated: true,
      width: 512,
      height: 512,
      audioMessage,
    },
  });
}

function serializedSticker(stickerProto, chat, sender) {
  const key = { id: "STK1", remoteJid: chat, participant: sender, fromMe: false };
  return {
    key,
    id: key.id,
    chat,
    sender,
    fromMe: false,
    isGroup: true,
    isSticker: true,
    isOwner: false,
    isBotAdmin: true,
    isMedia: true,
    type: "stickerMessage",
    message: stickerProto,
    raw: { key, message: stickerProto },
    body: "",
    text: "",
    // Download seam consumed by the moderation layer for tests.
    _audioStub: fixture("audio-earrape.ogg"),
  };
}

const earrapeBytes = fixture("audio-earrape.ogg");
const stickerProto = buildStickerMessage(earrapeBytes);

await checkAsync("warn mode does not delete a flagged sticker", async () => {
  const { sock, sent } = makeSock();
  const group = { antiaudio: "warn" };
  const actioned = await runStickerAudioCheck(serializedSticker(stickerProto, CHAT, USER_MSG), sock, group);
  assert.equal(actioned, false, "warn mode must not action");
  assert.equal(sent.some((s) => s.content?.delete), false, "warn mode must never delete");
  assert.ok(sent.length > 0, "warn mode must post an advisory");
});

await checkAsync("off mode short-circuits before any work", async () => {
  const { sock, sent } = makeSock();
  const actioned = await runStickerAudioCheck(
    serializedSticker(stickerProto, CHAT, USER_MSG),
    sock,
    { antiaudio: "off" },
  );
  assert.equal(actioned, false, "off mode must not action");
  assert.equal(sent.length, 0, "off mode must send nothing");
});

await checkAsync("a plain sticker is ignored", async () => {
  const { sock, sent } = makeSock();
  const plain = proto.Message.create({ stickerMessage: { url: "s", mimetype: "image/webp" } });
  const actioned = await runStickerAudioCheck(serializedSticker(plain, CHAT, USER_MSG), sock, { antiaudio: "del" });
  assert.equal(actioned, false);
  assert.equal(sent.length, 0);
});

await checkAsync("del mode deletes a flagged sticker when the bot is admin", async () => {
  const { sock, sent } = makeSock();
  const m = serializedSticker(stickerProto, CHAT, USER_MSG);
  m.isBotAdmin = true;
  const actioned = await runStickerAudioCheck(m, sock, { antiaudio: "del" });
  assert.equal(actioned, true, "del mode must report it actioned");
  assert.ok(
    sent.some((s) => s.content?.delete),
    "the sticker must actually be deleted",
  );
});

await checkAsync("del mode falls back to a warning when the bot cannot delete", async () => {
  const sent = [];
  const notAdminSock = {
    user: { id: BOT, name: "VEA" },
    sendMessage: async (jid, content) => {
      sent.push({ jid, content });
      return { key: { id: `m${sent.length}` } };
    },
    // The bot is a plain member here, so it cannot delete anyone's message.
    groupMetadata: async () => ({
      subject: "Sticker Audio Test",
      participants: [
        { id: BOT, admin: null },
        { id: ADMIN, admin: "admin" },
        { id: USER_MSG, admin: null },
      ],
      announce: false,
    }),
    sendPresenceUpdate: async () => {},
    updateMediaMessage: async () => {},
    store: { contacts: {} },
  };
  extendSocket(notAdminSock);

  const m = serializedSticker(stickerProto, `${CHAT}-noadmin`, USER_MSG);
  m.isBotAdmin = false;
  const actioned = await runStickerAudioCheck(m, notAdminSock, { antiaudio: "del" });
  assert.equal(actioned, false, "must not claim a deletion it could not perform");
  assert.equal(sent.some((s) => s.content?.delete), false, "must not delete");
  assert.ok(sent.some((s) => s.content?.text), "must still warn the member");
});

/* ─────────────── scan scope: registered-only vs global ─────────────── */

/*
 * `runStickerAudioCheck` is called directly above (it has no scope logic of its
 * own); the scope gate lives in `runModeration`, so it is exercised here.
 */
const { setModerationScope, getModerationScope } = await import("../lib/settings.js");
const { clearGroupMetadataCache } = await import("../lib/group-cache.js");

function moderationSock() {
  clearGroupMetadataCache();
  const sent = [];
  const sock = {
    user: { id: BOT, name: "VEA" },
    sendMessage: async (jid, content) => {
      sent.push({ jid, content });
      return { key: { id: `m${sent.length}` } };
    },
    groupMetadata: async () => ({ subject: "Sticker Audio", participants: [], announce: false }),
    sendPresenceUpdate: async () => {},
    updateMediaMessage: async () => {},
    store: { contacts: {} },
  };
  extendSocket(sock);
  return { sock, sent };
}

function audioMessage(chat, id) {
  const m = serializedSticker(stickerProto, chat, USER_MSG);
  m.key = { remoteJid: chat, id, fromMe: false };
  m.isBotAdmin = true;
  m.groupMetadata = { participants: [] };
  return m;
}

const SCOPE_CHAT = "628000000200-1600000000@g.us";
const UNREG_CHAT = "628000000300-1600000000@g.us";

await checkAsync("antiaudio scope defaults to registered groups only", () => {
  assert.equal(getModerationScope(), "registered");
});

await checkAsync("scope=registered skips audio in an UNREGISTERED group", async () => {
  setModerationScope("registered");
  db.setGroup(UNREG_CHAT, { antiaudio: "del" });
  const { sock, sent } = moderationSock();
  const actioned = await runModeration(audioMessage(UNREG_CHAT, "SA-U1"), sock);
  assert.equal(actioned, false, "an unregistered group must not be scanned");
  assert.equal(sent.length, 0, "nothing may be sent outside scope");
  db.setGroup(UNREG_CHAT, { antiaudio: "off" });
});

await checkAsync("scope=public scans audio in an UNREGISTERED group", async () => {
  setModerationScope("public");
  db.setGroup(UNREG_CHAT, { antiaudio: "del" });
  const { sock, sent } = moderationSock();
  const actioned = await runModeration(audioMessage(UNREG_CHAT, "SA-U2"), sock);
  assert.equal(actioned, true, "with scope=public every group is scanned");
  assert.ok(sent.some((s) => s.content?.delete), "the flagged sticker must be deleted");
  setModerationScope("registered");
  db.setGroup(UNREG_CHAT, { antiaudio: "off" });
});

await checkAsync("scope=registered scans audio in a REGISTERED group", async () => {
  setModerationScope("registered");
  db.registerGroup(SCOPE_CHAT, { name: "Sticker Audio", alias: "satest" });
  db.setGroup(SCOPE_CHAT, { antiaudio: "del" });
  const { sock, sent } = moderationSock();
  const actioned = await runModeration(audioMessage(SCOPE_CHAT, "SA-R1"), sock);
  assert.equal(actioned, true, "a registered group must be scanned");
  assert.ok(sent.some((s) => s.content?.delete), "the flagged sticker must be deleted");
  db.setGroup(SCOPE_CHAT, { antiaudio: "off" });
});

await checkAsync("a PUBLIC group is scanned even without registration", async () => {
  setModerationScope("registered");
  // UNREG_CMD_CHAT is not registered but has antiaudioPublic set by the command test.
  db.setGroup(UNREG_CMD_CHAT, { antiaudio: "del", antiaudioPublic: true });
  const { sock, sent } = moderationSock();
  const actioned = await runModeration(audioMessage(UNREG_CMD_CHAT, "SA-PUB-1"), sock);
  assert.equal(actioned, true, "public feature must run in an unregistered group");
  assert.ok(sent.some((s) => s.content?.delete), "the flagged sticker must be deleted");
  db.setGroup(UNREG_CMD_CHAT, { antiaudio: "off", antiaudioPublic: false });
});

/* ───────────────────────────── report ───────────────────────────── */

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : ` — ${r.error}`}`);
}
fs.writeFileSync(
  path.join(process.cwd(), "sticker-audio-report.json"),
  JSON.stringify(results, null, 2),
);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
fs.rmSync(dbPath, { recursive: true, force: true });
process.exit(failed.length ? 1 : 0);
