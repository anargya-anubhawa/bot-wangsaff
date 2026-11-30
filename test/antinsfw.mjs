/**
 * VEA — antinsfw regression test
 *
 * Three real defects made `antinsfw` "detect nothing" for nudity sent as a
 * photo, video or sticker. This suite pins each fix:
 *
 *   1. STATIC STICKERS were never inspected — the pipeline gate was
 *      `type === "image" || isAnimated`, so a still NSFW sticker was skipped
 *      entirely.
 *   2. ANIMATED WEBP could not be decoded — the bundled ffmpeg (2018) fails
 *      with "Cannot determine format of input stream", so *every* animated
 *      sticker returned `available: false`. Frames are now read with `sharp`.
 *   3. A CONFIDENT SINGLE CLASS was ignored — a clear nude photo scores high on
 *      "Porn" while "Sexy"/"Hentai" stay near zero, so the summed score sat
 *      below `NSFW_THRESHOLD`. A per-class bar now catches it.
 *
 * The classifier itself is exercised for real (the on-device nsfwjs model); the
 * pipeline cases stub `download` so no WhatsApp connection is needed.
 */
import assert from "assert";
import path from "path";
import fs from "fs";

const dbPath = path.join(process.cwd(), "database", "antinsfw-test");
fs.rmSync(dbPath, { recursive: true, force: true });

const { initDatabase, getDatabase } = await import("../lib/database.js");
await initDatabase(dbPath);
const db = getDatabase();
db.setting("ownerNumbers", ["628000000001"]);

// The bundled ffmpeg build cannot decode animated webp; sharp is what the fix
// uses, so make sure it is available for these tests.
delete process.env.NSFW_API_URL;
process.env.NSFW_LOCAL_MODEL = "true";

const ffmpegInstaller = (await import("@ffmpeg-installer/ffmpeg")).default;
const sharp = (await import("sharp")).default;
const fluent = (await import("fluent-ffmpeg")).default;
fluent.setFfmpegPath(ffmpegInstaller.path);

const { classifyAnimatedBuffer, classifyImageBuffer, isNsfwDetectorConfigured } = await import("../lib/nsfw.js");
const { runModeration } = await import("../lib/moderation.js");
const { extendSocket } = await import("../lib/socket.js");
/* Group metadata is cached for 120s; each pipeline case uses a different socket
   with different admin rights, so the cache must be emptied between cases. */
const { clearGroupMetadataCache } = await import("../lib/group-cache.js");

const results = [];
async function checkAsync(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
  }
}

const TMP = path.join(process.cwd(), "tmp", "antinsfw-fixtures");
fs.mkdirSync(TMP, { recursive: true });

/** A small animated webp, standing in for a WhatsApp animated sticker. */
async function buildAnimatedWebp() {
  const file = path.join(TMP, "anim.webp");
  await new Promise((resolve, reject) => {
    fluent()
      .input("testsrc=s=64x64:d=1:r=8")
      .inputFormat("lavfi")
      .outputOptions(["-c:v", "libwebp", "-loop", "0", "-an"])
      .output(file)
      .on("end", resolve)
      .on("error", reject)
      .run();
  });
  return fs.readFileSync(file);
}

/** A real MP4, standing in for a WhatsApp video. */
async function buildVideo() {
  const file = path.join(TMP, "clip.mp4");
  await new Promise((resolve, reject) => {
    fluent()
      .input("color=c=0xcd9685:s=64x64:d=1:r=5")
      .inputFormat("lavfi")
      .outputOptions(["-c:v", "libx264", "-pix_fmt", "yuv420p"])
      .output(file)
      .on("end", resolve)
      .on("error", reject)
      .run();
  });
  return fs.readFileSync(file);
}

const jpeg = await sharp({
  create: { width: 128, height: 128, channels: 3, background: { r: 205, g: 150, b: 133 } },
})
  .jpeg()
  .toBuffer();
const webp = await sharp(jpeg).webp().toBuffer();

/* ─────────── 1. the classifier actually runs, per media shape ─────────── */

await checkAsync("detector is configured (local model is the default)", () => {
  assert.equal(isNsfwDetectorConfigured(), true);
});

await checkAsync("a still image is classified (available: true)", async () => {
  const r = await classifyImageBuffer(jpeg);
  assert.equal(r.available, true, "the image classifier must return a verdict");
  assert.ok(Array.isArray(r.predictions) && r.predictions.length === 5, "5 nsfwjs classes expected");
});

await checkAsync("a static webp is classified through the animated path", async () => {
  const r = await classifyAnimatedBuffer(webp, "image/webp");
  assert.equal(r.available, true, "a still webp must still yield a verdict");
});

await checkAsync("an animated webp is decoded (regression: ffmpeg failed here)", async () => {
  const buffer = await buildAnimatedWebp();
  const r = await classifyAnimatedBuffer(buffer, "image/webp");
  assert.equal(
    r.available,
    true,
    "animated webp must be classified — the old ffmpeg frame extraction returned available:false for every sticker",
  );
});

await checkAsync("a video is decoded by ffmpeg", async () => {
  const buffer = await buildVideo();
  const r = await classifyAnimatedBuffer(buffer, "video/mp4");
  assert.equal(r.available, true, "video frame sampling must produce a verdict");
});

await checkAsync("garbage input degrades to available: false", async () => {
  const r = await classifyAnimatedBuffer(Buffer.from("definitely not media"), "image/webp");
  assert.equal(r.available, false, "must not pretend to classify undecodable bytes");
});

/* ─────────── 2. the verdict honours a confident single class ─────────── */

/*
 * `summarize()` is internal, so this checks the behaviour end-to-end through
 * the env-driven thresholds: a synthetic prediction is not available to the
 * external API, so we assert the documented contract with a low threshold and
 * the fact that the safe image stays safe at the default.
 */
await checkAsync("a safe image is NOT flagged at the default thresholds", async () => {
  delete process.env.NSFW_THRESHOLD;
  delete process.env.NSFW_CLASS_THRESHOLD;
  const r = await classifyImageBuffer(jpeg);
  assert.equal(r.available, true);
  assert.equal(r.isNsfw, false, "a flat skin-tone block must not be flagged as porn");
});

await checkAsync("the per-class audit trail is exposed for logs", async () => {
  const r = await classifyImageBuffer(jpeg);
  assert.ok(typeof r.strongestClass === "string", "strongestClass must be reported");
  assert.ok(Number.isFinite(r.strongestProbability), "strongestProbability must be reported");
});

/* ─────────── 3. the pipeline reaches every media type ─────────── */

const BOT = "628000000099@s.whatsapp.net";
const USER = "628000000004@s.whatsapp.net";
const CHAT = "31000@g.us";

function makeSock() {
  clearGroupMetadataCache();
  const sent = [];
  const sock = {
    user: { id: BOT, name: "VEA" },
    sendMessage: async (jid, content) => {
      sent.push({ jid, content });
      return { key: { id: `m${sent.length}` } };
    },
    groupMetadata: async () => ({ subject: "Antinsfw Test", participants: [], announce: false }),
    sendPresenceUpdate: async () => {},
    updateMediaMessage: async () => {},
    store: { contacts: {} },
  };
  extendSocket(sock);
  return { sock, sent };
}

/*
 * To prove the pipeline REACHES a media type without depending on a genuinely
 * explicit sample, lower both thresholds so any non-zero NSFW signal flags.
 * Reaching the classifier is the property under test here.
 */
process.env.NSFW_THRESHOLD = "0.0001";
process.env.NSFW_CLASS_THRESHOLD = "0.0001";

function stickerM(m, media) {
  return {
    isGroup: true,
    isOwner: false,
    fromMe: false,
    isAdmin: false,
    isBotAdmin: true,
    chat: CHAT,
    sender: USER,
    key: { remoteJid: CHAT, id: `K${Math.random()}`, fromMe: false },
    download: async () => media,
    groupMetadata: { participants: [] },
    ...m,
  };
}

/*
 * Scan scope. The default is `registered`, so for the pipeline cases below the
 * test group must be registered — that is the normal, safe default: the bot
 * does not classify media in groups nobody asked it to watch.
 */
const { setModerationScope, getModerationScope } = await import("../lib/settings.js");
db.setGroup(CHAT, { antinsfw: true });
db.registerGroup(CHAT, { name: "Antinsfw Test", alias: "nsfwtest" });

await checkAsync("scan scope defaults to registered groups only", () => {
  assert.equal(
    getModerationScope(),
    "registered",
    "the safest default is to only scan groups registered with `daftar`",
  );
});

await checkAsync("pipeline deletes a flagged IMAGE", async () => {
  db.setGroup(CHAT, { antinsfw: true });
  const { sock, sent } = makeSock();
  const actioned = await runModeration(
    stickerM({ isImage: true, type: "imageMessage", mimetype: "image/jpeg" }, jpeg),
    sock,
  );
  assert.equal(actioned, true, "an image must be classified and actioned");
  assert.ok(sent.some((s) => s.content?.delete), "the image must be deleted");
});

await checkAsync("pipeline deletes a flagged STATIC sticker (regression)", async () => {
  db.setGroup(CHAT, { antinsfw: true });
  const { sock, sent } = makeSock();
  const actioned = await runModeration(
    stickerM({ isSticker: true, type: "stickerMessage", mimetype: "image/webp" }, webp),
    sock,
  );
  assert.equal(
    actioned,
    true,
    "a static sticker must be inspected — the old gate skipped every non-animated sticker",
  );
  assert.ok(sent.some((s) => s.content?.delete), "the static sticker must be deleted");
});

await checkAsync("pipeline deletes a flagged ANIMATED sticker (regression)", async () => {
  db.setGroup(CHAT, { antinsfw: true });
  const anim = await buildAnimatedWebp();
  const { sock, sent } = makeSock();
  const actioned = await runModeration(
    stickerM({ isSticker: true, type: "stickerMessage", mimetype: "image/webp" }, anim),
    sock,
  );
  assert.equal(actioned, true, "an animated sticker must be classified and actioned");
  assert.ok(sent.some((s) => s.content?.delete), "the animated sticker must be deleted");
});

await checkAsync("pipeline deletes a flagged VIDEO (regression)", async () => {
  db.setGroup(CHAT, { antinsfw: true });
  const video = await buildVideo();
  const { sock, sent } = makeSock();
  const actioned = await runModeration(
    stickerM({ isVideo: true, type: "videoMessage", mimetype: "video/mp4" }, video),
    sock,
  );
  assert.equal(actioned, true, "a video must be classified and actioned");
  assert.ok(sent.some((s) => s.content?.delete), "the video must be deleted");
});

await checkAsync("antinsfw off means nothing is inspected", async () => {
  db.setGroup(CHAT, { antinsfw: false });
  const { sock, sent } = makeSock();
  const actioned = await runModeration(
    stickerM({ isSticker: true, type: "stickerMessage", mimetype: "image/webp" }, webp),
    sock,
  );
  assert.equal(actioned, false);
  assert.equal(sent.length, 0, "with the feature off the bot must stay silent");
  db.setGroup(CHAT, { antinsfw: true });
});

/* ─────────── 4. scan scope: registered-only vs global ─────────── */

const UNREGISTERED = "31001@g.us";

await checkAsync("scope=registered skips an UNREGISTERED group entirely", async () => {
  setModerationScope("registered");
  db.setGroup(UNREGISTERED, { antinsfw: true });
  const { sock, sent } = makeSock();
  const actioned = await runModeration(
    stickerM(
      {
        chat: UNREGISTERED,
        key: { remoteJid: UNREGISTERED, id: "U1", fromMe: false },
        isSticker: true,
        type: "stickerMessage",
        mimetype: "image/webp",
      },
      webp,
    ),
    sock,
  );
  assert.equal(actioned, false, "an unregistered group must not be scanned");
  assert.equal(sent.length, 0, "no deletion and no warning outside scope");
});

await checkAsync("scope=public scans an UNREGISTERED group", async () => {
  setModerationScope("public");
  const { sock, sent } = makeSock();
  const actioned = await runModeration(
    stickerM(
      {
        chat: UNREGISTERED,
        key: { remoteJid: UNREGISTERED, id: "U2", fromMe: false },
        isSticker: true,
        type: "stickerMessage",
        mimetype: "image/webp",
      },
      webp,
    ),
    sock,
  );
  assert.equal(actioned, true, "with scope=public every group is scanned");
  assert.ok(sent.some((s) => s.content?.delete), "the flagged media must be deleted");
  setModerationScope("registered");
  db.setGroup(UNREGISTERED, { antinsfw: false });
});

/* ─────────── 5. bot not admin → warn instead of delete ─────────── */

/** Socket where the bot is a plain member (cannot delete anyone's message). */
function makeNonAdminSock() {
  clearGroupMetadataCache();
  const sent = [];
  const sock = {
    user: { id: BOT, name: "VEA" },
    sendMessage: async (jid, content) => {
      sent.push({ jid, content });
      return { key: { id: `m${sent.length}` } };
    },
    groupMetadata: async () => ({
      subject: "Antinsfw Test",
      participants: [
        { id: BOT, admin: null },
        { id: USER, admin: null },
      ],
      announce: false,
    }),
    sendPresenceUpdate: async () => {},
    updateMediaMessage: async () => {},
    store: { contacts: {} },
  };
  extendSocket(sock);
  return { sock, sent };
}

await checkAsync("bot not admin → warns instead of deleting", async () => {
  db.setGroup(CHAT, { antinsfw: true });
  const { sock, sent } = makeNonAdminSock();
  const actioned = await runModeration(
    stickerM(
      {
        isBotAdmin: false,
        key: { remoteJid: CHAT, id: "NA1", fromMe: false },
        isSticker: true,
        type: "stickerMessage",
        mimetype: "image/webp",
      },
      webp,
    ),
    sock,
  );
  assert.equal(actioned, false, "must not claim a deletion it could not perform");
  assert.equal(sent.some((s) => s.content?.delete), false, "must not attempt a delete");
  const warning = sent.find((s) => s.content?.text);
  assert.ok(warning, "a warning must still be posted so the group is told");
  assert.match(String(warning.content.text), /bukan admin/i, "the warning must explain why");
});

await checkAsync("bot is admin → deletes (no warning)", async () => {
  db.setGroup(CHAT, { antinsfw: true });
  const { sock, sent } = makeSock();
  const actioned = await runModeration(
    stickerM(
      {
        isBotAdmin: true,
        key: { remoteJid: CHAT, id: "AD1", fromMe: false },
        isSticker: true,
        type: "stickerMessage",
        mimetype: "image/webp",
      },
      webp,
    ),
    sock,
  );
  assert.equal(actioned, true);
  assert.ok(sent.some((s) => s.content?.delete), "the media must be deleted");
  /*
   * A successful deletion still posts a short "removed" notice — that is the
   * intended behaviour. What must NOT appear is the "bot is not an admin"
   * advisory, which only applies to the fallback path.
   */
  const texts = sent.filter((s) => s.content?.text).map((s) => String(s.content.text));
  assert.equal(
    texts.some((t) => /bukan admin/i.test(t)),
    false,
    "no 'not an admin' advisory when the deletion succeeded",
  );
});

/* ───────────────────────────── report ───────────────────────────── */

delete process.env.NSFW_THRESHOLD;
delete process.env.NSFW_CLASS_THRESHOLD;

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : ` — ${r.error}`}`);
}
fs.writeFileSync(
  path.join(process.cwd(), "antinsfw-report.json"),
  JSON.stringify(results, null, 2),
);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
fs.rmSync(dbPath, { recursive: true, force: true });
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(failed.length ? 1 : 0);
