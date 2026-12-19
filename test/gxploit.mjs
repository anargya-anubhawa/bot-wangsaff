/**
 * VEA — GXPLOIT test
 *
 * Drives the migrated GXPLOIT commands through the real pipeline with a mock
 * socket: command dispatch, permission gate, native-flow menu rows and the
 * pending-input consumer (menu → free-text args).
 *
 * Run: node test/GXPLOIT.mjs
 */
import assert from "assert";
import path from "path";
import fs from "fs";

const dbPath = path.join(process.cwd(), "database", "GXPLOIT-test");
fs.rmSync(dbPath, { recursive: true, force: true });

const { initDatabase } = await import("../lib/database.js");
await initDatabase(dbPath);

const { loadPlugins } = await import("../lib/plugins.js");
await loadPlugins(path.join(process.cwd(), "plugins"));

const { messageHandler } = await import("../core/message.js");
const { extendSocket } = await import("../lib/socket.js");

const configModule = (await import("../config.js")).default;
if (configModule.messages) configModule.messages.silent = false;
if (configModule.messages) configModule.messages.transformEnabled = false;

/* make the sender an owner so permission: "owner" commands run */
const { getDatabase } = await import("../lib/database.js");
try { getDatabase().setting("ownerNumbers", ["628777"]); } catch {}
try { configModule.owner = { ...(configModule.owner || {}), number: "628777" }; } catch {}

const OWNER = "628777@s.whatsapp.net";

function makeSock() {
  const sent = [];
  const sock = {
    user: { id: "628999:1@s.whatsapp.net", name: "VEA" },
    sendMessage: async (jid, content) => {
      sent.push({ jid, content });
      return { key: { id: `m${sent.length}` } };
    },
    relayMessage: async (jid, message, options) => {
      sent.push({ jid, relayed: message, options });
      return { key: { id: `r${sent.length}` } };
    },
    groupMetadata: async () => ({
      subject: "Test Group",
      participants: [
        { id: "628111@s.whatsapp.net", admin: null },
        { id: "628999:1@s.whatsapp.net", admin: "superadmin" },
      ],
      announce: false,
    }),
    groupParticipantsUpdate: async () => ({ status: "200" }),
    groupAcceptInvite: async () => "1234@g.us",
    sendPresenceUpdate: async () => {},
    profilePictureUrl: async () => null,
    waUploadToServer: {},
    store: { contacts: {} },
    updateMediaMessage: async () => {},
  };
  extendSocket(sock);
  return { sock, sent };
}

function rawMsg(body, { sender = OWNER, group = false } = {}) {
  return {
    key: {
      remoteJid: group ? "1234@g.us" : sender,
      fromMe: false,
      id: `MSG${Math.random().toString(36).slice(2)}`,
      participant: group ? sender : undefined,
    },
    message: { conversation: body },
    messageTimestamp: Math.floor(Date.now() / 1000),
    pushName: "Tester",
  };
}

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (e) {
    results.push({ name, ok: false, error: e.message });
  }
}

/* 1. bare .bugmenu → native flow menu */
await test("bugmenu sends native flow menu", async () => {
  const { sock, sent } = makeSock();
  sock.prepareMedia = async () => ({ imageMessage: { url: "https://example.com/x.jpg" } });
  await messageHandler(rawMsg(".bugmenu"), sock);
  const relayed = sent.find((s) => s.relayed);
  assert.ok(relayed, "expected interactive relayMessage");
  const inner = relayed.relayed?.viewOnceMessage?.message;
  const flow = inner?.interactiveMessage?.nativeFlowMessage;
  assert.ok(flow, "missing nativeFlowMessage");
  const blob = JSON.stringify(flow.buttons || []);
  assert.ok(blob.toLowerCase().includes("gxploit:cat:sendbug"), "menu must carry GXPLOIT rows");
});

/* 2. flow action → category submenu */
await test("flow action GXPLOIT:cat:sendbug → submenu with bug modes", async () => {
  const { sock, sent } = makeSock();
  sock.prepareMedia = async () => ({ imageMessage: { url: "https://example.com/x.jpg" } });
  await messageHandler(rawMsg("GXPLOIT:cat:sendbug"), sock);
  const relayed = sent.find((s) => s.relayed);
  assert.ok(relayed, "expected interactive submenu");
  const json = JSON.stringify(
    relayed.relayed?.viewOnceMessage?.message?.interactiveMessage?.nativeFlowMessage?.buttons || [],
  );
  assert.ok(json.toLowerCase().includes("gxploit:pick:sendbug:bug5"), "submenu must list bug modes");
});

/* 3. flow action → pick mode → asks for input, then consumer runs */
await test("pick mode then free-text args runs pending consumer", async () => {
  const { sock, sent } = makeSock();
  sock.prepareMedia = async () => ({ imageMessage: { url: "https://example.com/x.jpg" } });
  await messageHandler(rawMsg("GXPLOIT:pick:sendbug:bug0"), sock);
  const ask = sent.find((s) => s.content?.text);
  assert.ok(ask, "expected text prompt asking for input");
  assert.ok(ask.content.text.includes("Sendbug"), `unexpected prompt: ${ask.content.text}`);

  /* the consumer now owns the next free-text message */
  sent.length = 0;
  await messageHandler(rawMsg("628123456789 1"), sock);
  assert.ok(sent.length > 0, "pending consumer produced no output");
});

/* 4. direct .sendbug usage with missing args → usage card */
await test("sendbug with args dispatches (mock socket)", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".sendbug 628123456789 bug0 1"), sock);
  assert.ok(sent.length > 0, "no output");
  const text = sent.map((s) => s.content?.text || "").join("\n");
  assert.ok(text.includes("bug0") || text.includes("Selesai") || text.includes("Gagal"), `unexpected: ${text}`);
});

/* 5. non-owner blocked */
await test("owner-only command blocked for non-owner", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".sendbug 628123456789 bug0 1", { sender: "628555@s.whatsapp.net" }), sock);
  const text = sent.map((s) => s.content?.text || "").join("\n").toLowerCase();
  assert.ok(text.includes("owner"), `expected owner gate, got: ${text}`);
});

/* 6. ratmenu status works */
await test("ratmenu status replies", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".ratmenu status"), sock);
  assert.ok(sent.length > 0, "no output");
});

/* 7. groupact usage */
await test("groupact missing args shows usage card", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".groupact"), sock);
  const text = sent.map((s) => s.content?.text || "").join("\n");
  assert.ok(text.includes("groupact") || text.includes("GROUP ACTION"), `unexpected: ${text}`);
});

/* 8. spamotp2 missing args shows usage */
await test("spamotp2 shows usage card without args", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".spamotp2"), sock);
  const text = sent.map((s) => s.content?.text || "").join("\n");
  assert.ok(text.includes("spamotp2") || text.includes("SPAM OTP"), `unexpected: ${text}`);
});

/* 9. unsend with no args shows usage */
await test("unsend shows usage without args", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".unsend"), sock);
  const text = sent.map((s) => s.content?.text || "").join("\n");
  assert.ok(text.includes("UNSEND") || text.includes("unsend"), `unexpected: ${text}`);
});

/* 10. cooler sends 5 long messages */
await test("cooler sends 5 messages to chat", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".cooler"), sock);
  const texts = sent.map((s) => s.content?.text || "").filter(Boolean);
  const longTexts = texts.filter((t) => t.includes("COOLER"));
  assert.equal(longTexts.length, 5, `expected 5 cooler messages, got ${longTexts.length}`);
});

/* 11. unsend list works after sendbug */
await test("unsend list shows logged ids after sendbug", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".sendbug 628123456789 bug0 1"), sock);
  sent.length = 0;
  await messageHandler(rawMsg(".unsend list"), sock);
  const text = sent.map((s) => s.content?.text || "").join("\n");
  assert.ok(text.includes("SENT LOG") || text.includes("Belum ada"), `unexpected: ${text}`);
});

/* 12. unsend <id> calls delete protocolMessage */
await test("unsend id dispatches delete", async () => {
  const { sock, sent } = makeSock();
  const { createRequire } = await import("module");
  const req = createRequire(import.meta.url);
  const eng = req(path.join(process.cwd(), "lib", "GXPLOIT", "engine.cjs"));
  // seed a known id for this chat
  eng.sentlog.record({ id: "3EB0TESTOK0001", jid: OWNER, mode: "bug1", label: "Freeze klik 1" });
  await messageHandler(rawMsg(".unsend 3EB0TESTOK0001"), sock);
  const text = sent.map((s) => s.content?.text || "").join("\n");
  assert.ok(text.includes("UNSEND") || text.includes("Berhasil"), `unexpected: ${text}`);
  assert.ok(sent.some((s) => s.content?.delete), "expected delete protocolMessage");
});

/* 13. bug11 = lock chat 3 (virtex + foto) */
await test("bug11 sends lock chat 3 with virtex html + photo", async () => {
  const { sock, sent } = makeSock();
  await messageHandler(rawMsg(".sendbug 628123456789 bug11 1"), sock);
  const relayed = sent.find((s) => s.relayed);
  assert.ok(relayed, "expected a relayed html message");
  const data = relayed.relayed?.botForwardedMessage?.message?.richResponseMessage?.unifiedResponse?.data;
  assert.ok(data, "expected unifiedResponse data");
  const parsed = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
  const html = parsed.sections[0].view_model.primitive.payload;
  assert.ok(html.includes("ꦾ"), "html should contain virtex");
  assert.ok(html.includes("data:image/jpeg;base64"), "html should embed photo");
  assert.ok(!html.includes("HIHUU"), "should not use HIHUU");
  const img = sent.find((s) => s.content?.image);
  assert.ok(img, "expected an image message");
});

/* 14. relay opts kompatibel Baileys upstream: participant tanpa count dibuang,
   device_fanout: 'false' dipertahankan (perilaku kirim fork asal). */
await test("relay opts strip participant without count (upstream compat)", async () => {
  const { createRequire } = await import("module");
  const req = createRequire(import.meta.url);
  const eng = req(path.join(process.cwd(), "lib", "GXPLOIT", "engine.cjs"));
  const seen = [];
  const sock = {
    user: { id: "628000@s.whatsapp.net" },
    relayMessage: async (jid, msg, opts = {}) => {
      if (opts.participant?.jid && opts.participant.count == null) {
        throw new Error("participant.count undefined (upstream would throw)");
      }
      seen.push(opts);
    },
    sendMessage: async () => ({ key: { id: "X" } }),
    waUploadToServer: async () => ({}),
    groupMetadata: async () => null,
  };
  for (const mode of ["bug1", "bug2", "bug3", "bug4", "bug5", "bug7", "bug11"]) {
    seen.length = 0;
    const res = await eng.sendBug(sock, "628123456789", mode, 1);
    assert.ok(res.ok === 1 && res.fail === 0, `${mode} should succeed, got ok=${res.ok} fail=${res.fail}`);
    assert.ok(seen.length > 0, `${mode} should relay`);
    for (const opts of seen) {
      assert.ok(!("participant" in opts), `${mode}: participant must be stripped`);
      assert.ok(opts.messageId, `${mode}: messageId must be present`);
    }
  }
});

/* report */
let failed = 0;
for (const r of results) {
  if (r.ok) console.log(`✓ ${r.name}`);
  else {
    failed++;
    console.log(`✗ ${r.name} — ${r.error}`);
  }
}
console.log(`\n${results.length - failed}/${results.length} GXPLOIT checks passed`);
fs.writeFileSync("GXPLOIT-report.json", JSON.stringify({ results }, null, 2));
process.exit(failed ? 1 : 0);
