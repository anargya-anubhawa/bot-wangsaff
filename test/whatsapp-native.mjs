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

console.log("whatsapp native: passed");
