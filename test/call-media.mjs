import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "vea-call-media-"));
const dirs = { audio: path.join(root, "audio"), video: path.join(root, "video") };
fs.mkdirSync(dirs.audio, { recursive: true });
fs.mkdirSync(dirs.video, { recursive: true });
fs.writeFileSync(path.join(dirs.audio, "high and dry.mp3"), Buffer.from("ID3FAKE"));
fs.writeFileSync(path.join(dirs.audio, "zzz tone.ogg"), Buffer.from("OGGFAKE"));
fs.writeFileSync(path.join(dirs.video, "intro.mp4"), Buffer.from("MP4FAKE"));

const { listMedia, findMedia, saveMediaBuffer, sanitizeMediaName } = await import("../lib/call-media.js");
const { handler, config } = await import("../plugins/tools/call.js");
const { parseCommand } = await import("../lib/serialize.js");

assert.deepEqual(parseCommand(".call 085123456789"), {
  isCommand: true,
  command: "call",
  prefix: ".",
  args: ["085123456789"],
  text: "085123456789",
  fullArgs: "085123456789",
});

assert.equal(config.name, "call");
assert.ok(config.alias.includes("media") && config.alias.includes("savemedia"));
assert.equal(config.helpOnEmpty, true);
assert.ok(config.parameters.some((p) => p.name === "hangup"));
assert.ok(config.parameters.some((p) => p.name === "schedule"));
assert.ok(config.examples.some((e) => e.includes("schedule")));
assert.ok(config.examples.some((e) => e.includes("hangup")));

// Library: audio first (alphabetical), then video; ids are positions.
const entries = listMedia(dirs);
assert.equal(entries.length, 3);
assert.equal(entries[0].title, "high and dry");
assert.equal(entries[0].id, 1);
assert.equal(entries[2].kind, "video");
assert.equal(findMedia("1", dirs).name, "high and dry.mp3");
assert.equal(findMedia("intro", dirs).kind, "video");
assert.equal(findMedia("and dry", dirs).title, "high and dry");
assert.equal(findMedia("tidak-ada", dirs), null);

// Save: sanitises the name, keeps ext by kind, never overwrites.
assert.equal(sanitizeMediaName("My Song!! (live).mp3"), "My-Song-live");
const saved = saveMediaBuffer(Buffer.from("NEW"), { name: "lagu baru.mp3", kind: "audio", ext: ".mp3" }, dirs);
assert.equal(saved.title, "lagu-baru");
const dupe = saveMediaBuffer(Buffer.from("NEW2"), { name: "lagu baru.mp3", kind: "audio", ext: ".mp3" }, dirs);
assert.notEqual(dupe.name, saved.name);
assert.ok(fs.existsSync(path.join(dirs.audio, dupe.name)));

// Plugin: .media list + .call media show the library
function setup(extra = {}) {
  const sent = [];
  const replies = [];
  const sock = {
    sendMessage: async (...a) => (sent.push(a), { key: { id: "x" } }),
    createCallLink: async (type) => `https://call.example/${type}`,
    ...extra.sock,
  };
  const m = {
    chat: "62812000@s.whatsapp.net",
    sender: "6281200000000@s.whatsapp.net",
    raw: { key: { id: "src" } },
    reply: async (t) => replies.push(t),
    ...extra.m,
  };
  return { sent, replies, sock, m };
}

{
  const { replies, sock, m } = setup();
  await handler({ ...m, command: "media", args: ["list"], text: "list" }, { sock, mediaDirs: dirs });
  assert.match(replies[0], /high and dry/);
  await handler({ ...m, command: "call", args: ["media"], text: "media" }, { sock, mediaDirs: dirs });
  assert.match(replies[1], /Media Library/);
}

// .media <id> plays into the current chat
{
  const { sent, sock, m } = setup();
  await handler({ ...m, command: "media", args: ["1"], text: "1" }, { sock, mediaDirs: dirs });
  assert.equal(sent[0][1].audio.toString(), "ID3FAKE");
  assert.equal(sent[0][1].mimetype, "audio/mpeg");
}

const voipOff = async () => {
  throw new Error("voip stub: unavailable");
};

// .call <number> <mediaId>: real-call unavailable -> link card + media fallback
{
  const { sent, replies, sock, m } = setup({ m: { isOwner: true } });
  await handler({ ...m, command: "call", args: ["085123456789", "1"], text: "085123456789 1" }, { sock, mediaDirs: dirs, placeRealCall: voipOff });
  assert.equal(sent[0][0], "6285123456789@s.whatsapp.net");
  assert.match(sent[0][1].text, /call\.example\/audio/);
  assert.equal(sent.length, 1, "a failed direct call must not send music alone");
  assert.match(replies[0], /Media #1|high and dry/);
}

// .call <groupJid> video: video link, no media
{
  const { sent, sock, m } = setup({ m: { isAdmin: true } });
  await handler({ ...m, command: "call", args: ["120363000001@g.us", "video"], text: "120363000001@g.us video" }, { sock, mediaDirs: dirs, placeRealCall: voipOff });
  assert.equal(sent[0][0], "120363000001@g.us");
  assert.match(sent[0][1].text, /call\.example\/video/);
  assert.equal(sent.length, 1);
}

// Non-privileged users cannot call out
{
  const { sent, replies, sock, m } = setup();
  await handler({ ...m, command: "call", args: ["085123456789"], text: "085123456789" }, { sock, mediaDirs: dirs });
  assert.equal(sent.length, 0);
  assert.match(replies[0], /owner\/admin/);
}

// .savemedia from a quoted audio
{
  const { replies, sock, m } = setup({
    m: {
      isOwner: true,
      quoted: { isAudio: true, fileName: "quoted voice.opus", download: async () => Buffer.from("OPUSBYTES") },
    },
  });
  await handler({ ...m, command: "savemedia", args: ["my", "voice"], text: "my voice" }, { sock, mediaDirs: dirs });
  assert.match(replies[0], /Tersimpan/);
  assert.ok(fs.existsSync(path.join(dirs.audio, "my-voice.opus")));
}

// .call schedule: create / list / delete + scheduler firing
{
  const { checkCallSchedules } = await import("../lib/call-scheduler.js");
  const { getCurrentTimeParts } = await import("../lib/settings.js");

  const data = {};
  const fakeDb = {
    setting(k, v) {
      if (v === undefined) return data[k];
      data[k] = v;
      return v;
    },
  };
  const sent = [];
  const sockS = {
    sendMessage: async (...a) => (sent.push(a), { key: { id: "x" } }),
    createCallLink: async (type) => `https://call.example/${type}`,
  };
  const owner = { chat: "62812000@s.whatsapp.net", sender: "6281200000000@s.whatsapp.net", raw: {}, isOwner: true };
  let reply = "";
  const mS = { ...owner, command: "call", reply: async (t) => (reply = t) };

  await handler(
    { ...mS, args: ["schedule", "085123456789", "08:00", "daily", "audio", "1"], text: "schedule 085123456789 08:00 daily audio 1" },
    { sock: sockS, db: fakeDb, mediaDirs: dirs },
  );
  assert.match(reply, /Call schedule dibuat/);
  const createdId = reply.match(/call_[a-z0-9_]+/)[0];
  const stored = data.callSchedules[createdId];
  assert.equal(stored.targetJid, "6285123456789@s.whatsapp.net");
  assert.equal(stored.mode, "audio");
  assert.equal(stored.mediaName, "high and dry.mp3");
  assert.equal(stored.sendTime, "08:00");
  assert.equal(stored.recurrence, "daily");

  await handler({ ...mS, args: ["schedule", "list"], text: "schedule list" }, { sock: sockS, db: fakeDb, mediaDirs: dirs });
  assert.match(reply, new RegExp(createdId));

  // Fire it now by moving its time to the current minute.
  const { hhmm } = getCurrentTimeParts();
  stored.sendTime = hhmm;
  const fired = await checkCallSchedules(sockS, { db: fakeDb, mediaDirs: dirs });
  assert.deepEqual(fired, [createdId]);
  assert.equal(sent[0][0], "6285123456789@s.whatsapp.net");
  assert.match(sent[0][1].text, /call\.example\/audio/);
  assert.equal(sent[1][1].audio.toString(), "ID3FAKE");
  // Same-day re-run must not fire twice.
  assert.deepEqual(await checkCallSchedules(sockS, { db: fakeDb, mediaDirs: dirs }), []);

  await handler({ ...mS, args: ["schedule", "del", createdId], text: `schedule del ${createdId}` }, { sock: sockS, db: fakeDb, mediaDirs: dirs });
  assert.match(reply, /dihapus/);
  assert.equal(data.callSchedules[createdId], undefined);

  // Bad time / recurrence are rejected before saving anything.
  await handler(
    { ...mS, args: ["schedule", "085123456789", "25:99", "daily"], text: "schedule 085123456789 25:99 daily" },
    { sock: sockS, db: fakeDb, mediaDirs: dirs },
  );
  assert.match(reply, /HH:MM/);
  assert.deepEqual(Object.keys(data.callSchedules), []);
}

// `.call now <number>` is still direct-call syntax and never creates a schedule.
{
  const { sent, replies, sock, m } = setup({ m: { isOwner: true } });
  const data = {};
  const fakeDb = { setting(k, v) { if (v === undefined) return data[k]; data[k] = v; return v; } };
  const placed = [];
  const fakePlace = async (_sock, opts) => {
    placed.push(opts);
    return { call: { id: "call-now", status: "offering" }, record: {} };
  };
  await handler(
    { ...m, command: "call", args: ["now", "085123456789"], text: "now 085123456789" },
    { sock, db: fakeDb, mediaDirs: dirs, placeRealCall: fakePlace },
  );
  assert.equal(placed[0].targetJid, "6285123456789@s.whatsapp.net");
  assert.equal(data.callSchedules, undefined);
  assert.equal(sent.length, 0);
  assert.match(replies[0], /Memanggil/);
}

// Real call placed via (stubbed) baileys-voip: no link/media message is sent
{
  const { sent, replies, sock, m } = setup({ m: { isOwner: true } });
  const placed = [];
  const fakePlace = async (s, opts) => (placed.push(opts), { call: { id: "call-stub-1", status: "offering" }, record: {} });
  await handler(
    { ...m, command: "call", args: ["085123456789", "audio", "1"], text: "085123456789 audio 1" },
    { sock, mediaDirs: dirs, placeRealCall: fakePlace },
  );
  assert.equal(placed[0].targetJid, "6285123456789@s.whatsapp.net");
  assert.equal(placed[0].mode, "audio");
  assert.equal(placed[0].entry.title, "high and dry");
  assert.equal(sent.length, 0, "a real call sends no chat media");
  assert.match(replies[0], /Memanggil/);
  assert.match(replies[0], /hangup/);

  await handler({ ...m, command: "call", args: ["active"], text: "active" }, { sock, mediaDirs: dirs, placeRealCall: fakePlace });
  assert.match(replies.at(-1), /Tidak ada panggilan aktif|Panggilan Aktif/);
}

console.log("call media: passed");
