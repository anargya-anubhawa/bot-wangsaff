import assert from "node:assert/strict";

const { handler, config } = await import("../plugins/tools/whatsapp-native.js");
assert.equal(config.name, "poll");
assert.ok(config.alias.includes("waalbum"));
assert.ok(config.alias.includes("wabiz"));

function setup(extra = {}) {
  const sent = [];
  const sock = {
    sendMessage: async (...args) => {
      sent.push(args);
      return args[1]?.album ? { key: { id: "album-1", remoteJid: args[0] } } : { key: { id: "m1" } };
    },
    newsletterMetadata: async (type, key) => ({ type, key }),
    newsletterFollow: async (jid) => sent.push(["follow", jid]),
    getBusinessProfile: async () => ({ category: "Toko", description: "Jual pulsa" }),
    ...extra,
  };
  const m = {
    chat: "120@g.us",
    sender: "6281200000000@s.whatsapp.net",
    raw: { key: { id: "src" } },
    reply: async (text) => sent.push(["reply", text]),
    ...extra.m,
  };
  return { sent, sock, m };
}

// Poll single + multi
{
  const { sent, sock, m } = setup();
  await handler({ ...m, command: "poll", args: [], text: "Setuju? | Ya | Tidak" }, { sock });
  assert.deepEqual(sent[0][1].poll, { name: "Setuju?", values: ["Ya", "Tidak"], selectableCount: 1 });

  sent.length = 0;
  await handler({ ...m, command: "poll", args: [], text: "multi:2 Pilih? | A | B | C" }, { sock });
  assert.deepEqual(sent[0][1].poll, { name: "Pilih?", values: ["A", "B", "C"], selectableCount: 2 });
}

// Event with location name
{
  const { sent, sock, m } = setup();
  await handler({ ...m, command: "waevent", args: [], text: "Rapat | 2026-12-22 19:00 | Kantor" }, { sock });
  assert.equal(sent[0][1].event.name, "Rapat");
  assert.equal(sent[0][1].event.location.name, "Kantor");
}

// Native scheduled text
{
  const { sent, sock, m } = setup();
  await handler({ ...m, command: "waschedule", args: ["10m", "Halo"], text: "10m Halo" }, { sock });
  assert.equal(sent[0][1].text, "Halo");
  assert.ok(sent[0][2].scheduledTimestamp instanceof Date);
  assert.ok(sent[0][2].scheduledTimestamp.getTime() > Date.now());
}

// Album association
{
  const { sent, sock, m } = setup();
  await handler(
    { ...m, command: "waalbum", args: ["https://e/1.jpg", "https://e/2.jpg"], text: "https://e/1.jpg https://e/2.jpg" },
    { sock },
  );
  assert.equal(sent[0][1].album.expectedImageCount, 2);
  assert.equal(sent[1][1].association.type, "MEDIA_ALBUM");
  assert.equal(sent[1][1].association.parent.key.id, "album-1");
}

// Business profile + product (admin)
{
  const { sent, sock, m } = setup({ m: { isAdmin: true } });
  await handler({ ...m, command: "wabiz", args: ["6281200000000"], text: "6281200000000" }, { sock });
  assert.match(sent[0][1], /Profil Bisnis/);

  sent.length = 0;
  await handler(
    { ...m, command: "waproduct", args: [], text: "Pulsa | 10000 | https://e/p.jpg | Cepat" },
    { sock },
  );
  assert.equal(sent[0][1].product.priceAmount1000, 10_000 * 1000);
}

// Newsletter admin (owner-only)
{
  const calls = [];
  const ownerSock = {
    sendMessage: async (...a) => calls.push(a),
    newsletterCreate: async (name, description) => (calls.push(["create", name, description]), { id: "123@newsletter" }),
    newsletterSubscribers: async (jid) => (calls.push(["subs", jid]), { subscribers: 42 }),
  };
  const base = { chat: "62812000@s.whatsapp.net", sender: "6281200000000@s.whatsapp.net", raw: {}, reply: async (t) => calls.push(["reply", t]) };
  await handler({ ...base, isOwner: true, command: "channel", args: ["create", "Nama"], text: "create Nama | Desk" }, { sock: ownerSock });
  assert.deepEqual(calls[0], ["create", "Nama", "Desk"]);
  await handler({ ...base, isOwner: false, command: "channel", args: ["subs", "123@newsletter"], text: "subs 123@newsletter" }, { sock: ownerSock });
  assert.match(calls.at(-1)[1], /Khusus owner/);
  await handler({ ...base, isOwner: true, command: "channel", args: ["subs", "123@newsletter"], text: "subs 123@newsletter" }, { sock: ownerSock });
  assert.match(calls.at(-1)[1], /42/);
}

// Image poll: hashes + MEDIA_POLL association
{
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => Buffer.from("img").buffer });
  try {
    const { sent, sock, m } = setup();
    await handler(
      { ...m, command: "wapollimg", args: [], text: "Pilih gambar | Kucing=https://e/cat.jpg | Anjing=https://e/dog.jpg" },
      { sock },
    );
    assert.equal(sent[0][1].poll.contentType, "IMAGE");
    assert.equal(sent[0][1].poll.optionImageHashes.length, 2);
    assert.equal(sent[1][1].association.type, "MEDIA_POLL");
    assert.equal(sent[1][1].caption, "Kucing");
  } finally {
    globalThis.fetch = originalFetch;
  }
}

// Final-phase helpers: catalog, HD dual upload, unschedule, call link
{
  const calls = [];
  const sock2 = {
    sendMessage: async (...a) => (calls.push(a), { key: { id: `id${calls.length}` } }),
    getCatalog: async ({ limit }) => (calls.push(["catalog", limit]), { products: [{ id: "p1", name: "Pulsa", price: 10000, currency: "IDR" }] }),
    getCollections: async () => ({ collections: [{ id: "c1", name: "Promo", products: [{}] }] }),
    unscheduleMessage: async (jid, key) => calls.push(["unschedule", jid, key]),
    createCallLink: async (type) => (calls.push(["calllink", type]), "https://call.example/x"),
  };
  const base = { chat: "120@g.us", sender: "6281200000000@s.whatsapp.net", raw: {}, reply: async (t) => calls.push(["reply", t]) };

  await handler({ ...base, command: "wacatalog", args: [], text: "" }, { sock: sock2 });
  assert.match(calls.at(-1)[1], /Pulsa/);

  await handler({ ...base, command: "wahdimage", args: ["https://e/hd.jpg", "caption"], text: "https://e/hd.jpg caption" }, { sock: sock2 });
  const hdSend = calls.find((c) => c[1]?.association);
  assert.equal(hdSend[1].association.type, "HD");
  const regularIdx = calls.findIndex((c) => c[1]?.image && !c[1]?.association);
  assert.equal(hdSend[1].association.parent.key.id, `id${regularIdx + 1}`);

  await handler(
    { ...base, isAdmin: true, command: "waunschedule", args: [], text: "", quoted: { key: { id: "sched1", remoteJid: "120@g.us" } } },
    { sock: sock2 },
  );
  assert.equal(calls.find((c) => c[0] === "unschedule")[2].fromMe, true);

  await handler({ ...base, isOwner: true, command: "wacalllink", args: ["audio"], text: "audio" }, { sock: sock2 });
  assert.match(calls.at(-1)[1], /call\.example/);
}

// Poll / event result aggregation from the stored message
{
  const { createHash: ch } = await import("crypto");
  const hash = ch("sha256").update("Ya").digest("hex");
  const storedPoll = {
    message: { pollCreationMessage: { name: "Setuju?", options: [{ optionName: "Ya" }, { optionName: "Tidak" }] } },
    pollUpdates: [
      { vote: { selectedOptions: [Buffer.from(hash, "hex")] }, pollUpdateMessageKey: { remoteJid: "120@g.us", participant: "628111@s.whatsapp.net", fromMe: false } },
    ],
  };
  const sock3 = {
    user: { id: "628999@s.whatsapp.net" },
    store: { loadMessage: async () => storedPoll },
    sendMessage: async () => ({}),
  };
  let replyText = "";
  const m3 = {
    chat: "120@g.us",
    command: "wapollresult",
    args: [],
    text: "",
    quoted: { id: "poll1", key: { id: "poll1", remoteJid: "120@g.us" } },
    reply: async (t) => (replyText = t),
  };
  await handler(m3, { sock: sock3 });
  assert.match(replyText, /Ya: 1/);
  assert.match(replyText, /628111/);
}

// Group history from the recent-message cache
{
  const { rememberMessage } = await import("../lib/recent-messages.js");
  const chat = "120363000001@g.us";
  await rememberMessage(
    {
      chat,
      id: "hist1",
      body: "halo",
      sender: "628111@s.whatsapp.net",
      type: "conversation",
      raw: { key: { remoteJid: chat, id: "hist1", participant: "628111@s.whatsapp.net" }, message: { conversation: "halo" }, messageTimestamp: 1700000000 },
    },
    {},
  );
  const calls = [];
  const sock4 = {
    groupMetadata: async () => ({ participants: [{ id: "628111@s.whatsapp.net" }] }),
    sendGroupHistory: async (jid, receivers, messages) => (calls.push([jid, receivers, messages]), { sharedMessageKeys: [{ id: "hist1" }] }),
    sendMessage: async () => ({}),
  };
  let replyText = "";
  await handler(
    { chat, isGroup: true, isAdmin: true, command: "waghistory", args: [], text: "", reply: async (t) => (replyText = t) },
    { sock: sock4 },
  );
  assert.equal(calls[0][2].length, 1);
  assert.match(replyText, /Riwayat dibagikan: 1/);
}

console.log("whatsapp native: passed");
