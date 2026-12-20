/**
 * VEA — prayer-time reminder (pengingat waktu sholat) test
 *
 * Verifies the whole path without touching the network:
 *
 *   • the city search / schedule fetch parse the myquran payload;
 *   • the schedule is cached for the local day, and `prayerTime()` reads HH:MM;
 *   • `checkPrayerReminders()` sends to groups with `notifSholat` — there is
 *     no global switch anymore, per-group opt-in is the only gate (a stale
 *     legacy `autoSholat` setting is ignored);
 *   • a reminder fires once per prayer per day (no double send on re-tick);
 *   • `.notifsholat` toggles the group flag and owner can set the city /
 *     global switch.
 *
 * `globalThis.fetch` is stubbed, so the suite runs offline and deterministically.
 */
import assert from "assert";
import path from "path";
import fs from "fs";

const dbPath = path.join(process.cwd(), "database", "prayer-test");
fs.rmSync(dbPath, { recursive: true, force: true });

const { initDatabase, getDatabase } = await import("../lib/database.js");
await initDatabase(dbPath);
const db = getDatabase();
db.setting("ownerNumbers", ["628000000001"]);

const prayer = await import("../lib/prayer.js");
const { getConfiguredTimezone, getCurrentTimeParts } = await import("../lib/settings.js");
const { runSchedulerTick } = await import("../lib/scheduler.js");

const OWNER = "628000000001@s.whatsapp.net";
const USER = "628000000004@s.whatsapp.net";
const BOT = "628000000099@s.whatsapp.net";
const GROUP = "19500@g.us";

const nowHHMM = () => getCurrentTimeParts(getConfiguredTimezone()).hhmm;
/** HH:MM `n` minutes from now — guarantees the other prayers are not due. */
const offsetHHMM = (n) => {
  const [h, m] = nowHHMM().split(":").map(Number);
  const t = (h * 60 + m + n + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/* A deterministic myquran payload whose `subuh` is the current local minute. */
const PRAYER_AT_NOW = "subuh";
const FAR_TIMES = {
  imsak: offsetHHMM(60),
  dzuhur: offsetHHMM(120),
  ashar: offsetHHMM(180),
  maghrib: offsetHHMM(240),
  isya: offsetHHMM(300),
};
function stubFetch(overrides = {}) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("/sholat/kota/cari/")) {
      return {
        ok: true,
        json: async () => ({ status: true, data: [{ id: "1201", lokasi: "KAB. BANDUNG" }] }),
      };
    }
    if (u.includes("/sholat/jadwal/")) {
      return {
        ok: true,
        json: async () => ({
          status: true,
          data: {
            id: 1201,
            lokasi: "KAB. BANDUNG",
            daerah: "JAWA BARAT",
            jadwal: {
              tanggal: "Sabtu, 19/12/2026",
              imsak: FAR_TIMES.imsak,
              subuh: nowHHMM(),
              dzuhur: FAR_TIMES.dzuhur,
              ashar: FAR_TIMES.ashar,
              maghrib: FAR_TIMES.maghrib,
              isya: FAR_TIMES.isya,
              ...overrides,
            },
          },
        }),
      };
    }
    return original(url);
  };
  return () => {
    globalThis.fetch = original;
  };
}

/* ─────────────────────────── 1. API parsing ─────────────────────────── */

let results = [];
function test(name, fn) {
  results.push([name, fn]);
}

test("city search returns { id, nama }", async () => {
  const restore = stubFetch();
  try {
    const c = await prayer.findCity("bandung");
    assert.deepEqual(c, { id: "1201", nama: "KAB. BANDUNG" });
  } finally {
    restore();
  }
});

test("schedule fetch + prayerTime reads HH:MM", async () => {
  const restore = stubFetch();
  try {
    db.setting("autoSholatKota", { nama: "KAB. BANDUNG", id: "1201" });
    prayer.resetPrayerState();
    const sch = await prayer.getTodaySchedule({ force: true });
    assert.equal(sch.lokasi, "KAB. BANDUNG");
    assert.equal(prayer.prayerTime(sch, "subuh"), nowHHMM());
    assert.equal(prayer.prayerTime(sch, "maghrib"), FAR_TIMES.maghrib);
    assert.equal(prayer.prayerTime(sch, "nope"), null);
  } finally {
    restore();
  }
});

/* ───────────────────────── 2. reminder delivery ───────────────────────── */

test("reminder sends to opted-in groups (per-group only, no global switch)", async () => {
  const restore = stubFetch();
  try {
    db.registerGroup(GROUP, { name: "Grup Sholat", status: "active", activated: true });
    db.setGroup(GROUP, { notifSholat: true });
    db.setting("autoSholatKota", { nama: "KAB. BANDUNG", id: "1201" });
    delete db.getSettings().autoSholat;
    prayer.resetPrayerState();

    const sent = [];
    const sock = { sendMessage: async (jid, content) => sent.push({ jid, content }) };

    /* group opted in → the subuh reminder fires once (no global setting needed) */
    await prayer.checkPrayerReminders(sock);
    assert.equal(sent.length, 1, `expected 1 reminder, got ${sent.length}`);
    assert.equal(sent[0].jid, GROUP);
    assert.ok(sent[0].content.text.includes("SUB"), `unexpected text: ${sent[0].content.text}`);
    assert.ok(sent[0].content.text.includes("KAB. BANDUNG"));

    /* a second tick in the same minute must NOT resend */
    await prayer.checkPrayerReminders(sock);
    assert.equal(sent.length, 1, "must not resend the same prayer twice");

    /* a group that did not opt in receives nothing */
    db.setGroup(GROUP, { notifSholat: false });
    prayer.resetPrayerState();
    const sent2 = [];
    await prayer.checkPrayerReminders({ sendMessage: async (jid, c) => sent2.push({ jid, c }) });
    assert.equal(sent2.length, 0, "a group with notifSholat=false must not receive");
    db.setGroup(GROUP, { notifSholat: true });
  } finally {
    restore();
  }
});

test("a late tick within the catch-up window fires once; older ones do not", async () => {
  const restore = stubFetch({ subuh: offsetHHMM(-2), imsak: offsetHHMM(-10) });
  try {
    db.setting("autoSholatKota", { nama: "KAB. BANDUNG", id: "1201" });
    db.setGroup(GROUP, { notifSholat: true });
    prayer.resetPrayerState();

    const sent = [];
    const sock = { sendMessage: async (jid, content) => sent.push({ jid, content }) };
    await prayer.checkPrayerReminders(sock);

    assert.equal(sent.length, 1, `expected only the 2-minute-late prayer, got ${sent.length}`);
    assert.ok(sent[0].content.text.includes("SUBUH"), `unexpected text: ${sent[0].content.text}`);

    /* second tick must not resend */
    await prayer.checkPrayerReminders(sock);
    assert.equal(sent.length, 1, "must not resend a caught-up prayer");
  } finally {
    restore();
  }
});

test("stale legacy autoSholat=false is ignored: group opt-in alone decides, setting untouched", async () => {
  const restore = stubFetch();
  try {
    db.setting("autoSholatKota", { nama: "KAB. BANDUNG", id: "1201" });
    db.setGroup(GROUP, { notifSholat: true });
    /* A pre-removal database may still carry the old global switch. */
    db.setting("autoSholat", false);
    prayer.resetPrayerState();

    const sent = [];
    const sock = { sendMessage: async (jid, content) => sent.push({ jid, content }) };
    await prayer.checkPrayerReminders(sock);
    assert.equal(sent.length, 1, `group opt-in alone must deliver, got ${sent.length}`);
    assert.equal(db.setting("autoSholat"), false, "legacy setting must be left untouched (ignored)");
    delete db.getSettings().autoSholat;
  } finally {
    restore();
  }
});

test("scheduler tick calls the reminder (no schedule rows needed)", async () => {
  const restore = stubFetch();
  try {
    db.setting("autoSholatKota", { nama: "KAB. BANDUNG", id: "1201" });
    db.setGroup(GROUP, { notifSholat: true });
    prayer.resetPrayerState();

    const sent = [];
    await runSchedulerTick({ sendMessage: async (jid, content) => sent.push({ jid, content }) });
    assert.ok(
      sent.some((s) => s.jid === GROUP),
      `scheduler tick did not deliver the prayer reminder: ${JSON.stringify(sent.map((s) => s.jid))}`,
    );
  } finally {
    restore();
  }
});

/* ───────────────────────── 3. the `.notifsholat` command ───────────────── */

const { loadPlugins, getPlugin } = await import("../lib/plugins.js");
await loadPlugins(path.join(process.cwd(), "plugins"));
const { messageHandler } = await import("../core/message.js");
const { extendSocket } = await import("../lib/socket.js");
const configModule = (await import("../config.js")).default;
if (configModule.features) configModule.features.antiSpam = false;
if (configModule.messages) {
  configModule.messages.silent = false;
  configModule.messages.transformEnabled = false;
}

function makeSock() {
  const sent = [];
  const sock = {
    user: { id: BOT, name: "VEA" },
    sendMessage: async (jid, content) => {
      sent.push({ jid, content });
      return { key: { id: `m${sent.length}` } };
    },
    sendPresenceUpdate: async () => {},
    groupMetadata: async () => ({ participants: [] }),
    sendMessageAck: async () => {},
    readMessages: async () => {},
    relayMessage: async () => {},
    ev: { on: () => {} },
  };
  if (typeof extendSocket === "function") extendSocket(sock);
  return { sock, sent };
}

function groupMsg(text, { sender = OWNER, isAdmin = true } = {}) {
  return {
    key: { remoteJid: GROUP, fromMe: false, id: "M" + Math.random(), participant: sender },
    message: { conversation: text },
    pushName: "Tester",
    sender,
    isGroup: true,
    isAdmin,
  };
}

const textOf = (sent) => sent.map((s) => JSON.stringify(s.content)).join("\n");

test(".notifsholat is registered in the group category", async () => {
  const p = getPlugin("notifsholat");
  assert.ok(p, "notifsholat not registered");
  assert.equal(p.config.category, "group");
});

test(".notifsholat on toggles the group flag", async () => {
  db.setGroup(GROUP, { notifSholat: false });
  const { sock, sent } = makeSock();
  await messageHandler(groupMsg(".notifsholat on"), sock);
  assert.ok(sent.length > 0, "no reply for .notifsholat on");
  assert.equal(db.getGroup(GROUP).notifSholat, true);
});

test(".notifsholat on only sets the group flag (no global setting is created)", async () => {
  db.setGroup(GROUP, { notifSholat: false });
  delete db.getSettings().autoSholat;
  const { sock, sent } = makeSock();
  await messageHandler(groupMsg(".notifsholat on"), sock);
  assert.equal(db.getGroup(GROUP).notifSholat, true);
  assert.equal(db.setting("autoSholat"), undefined, "no global switch may be created anymore");
  assert.ok(textOf(sent).includes("ᴅɪᴀᴋᴛɪꜰᴋᴀɴ"), `reply should confirm activation: ${textOf(sent)}`);
});

test(".notifsholat global is removed: replies with per-group guidance and writes no setting", async () => {
  delete db.getSettings().autoSholat;
  const { sock, sent } = makeSock();
  await messageHandler(groupMsg(".notifsholat global on"), sock);
  const txt = textOf(sent);
  assert.ok(txt.includes("sudah dihapus"), `reply should say the global switch is gone: ${txt}`);
  assert.ok(txt.includes("notifsholat on"), `reply should point at the per-group toggle: ${txt}`);
  assert.equal(db.setting("autoSholat"), undefined, "removed feature must not write any setting");
});

test(".notifsholat kota sets the city via the API", async () => {
  const restore = stubFetch();
  try {
    const { sock, sent } = makeSock();
    await messageHandler(groupMsg(".notifsholat kota bandung"), sock);
    const txt = textOf(sent);
    assert.ok(txt.includes("KAB. BANDUNG"), `got: ${txt}`);
    assert.equal(db.setting("autoSholatKota").id, "1201");
  } finally {
    restore();
  }
});

/* ─────────────────────────────── run ─────────────────────────────── */

let failed = 0;
for (const [name, fn] of results) {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${name} — ${error.message}`);
  }
}
console.log(`\n${results.length - failed}/${results.length} prayer checks passed`);
process.exit(failed ? 1 : 0);
