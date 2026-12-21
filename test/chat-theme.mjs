import assert from "node:assert/strict";
import fs from "node:fs";
import { WebSocketServer } from "ws";
import pino from "pino";
import { hasBaileysChatThemePatch } from "../lib/baileys-chat-theme-patch.js";

const { applyChatTheme, ensureChatThemeProtoPatched, isValidPresetThemeId } = await import("../lib/chat-theme.js");
const { decodeBinaryNode, initAuthCreds, makeWASocket, proto } = await import("@whiskeysockets/baileys");
ensureChatThemeProtoPatched();
assert.equal(hasBaileysChatThemePatch(), true);
assert.equal(isValidPresetThemeId("Emerald"), true);
assert.equal(isValidPresetThemeId("Emerald@Minimal"), true);
assert.equal(isValidPresetThemeId("not-a-whatsapp-theme"), false);
const bootstrap = fs.readFileSync("index.js", "utf8");
assert.match(bootstrap, /import ["']\.\/lib\/baileys-chat-theme-patch\.js["'];/);
assert.match(bootstrap, /await import\(["']\.\/index-runtime\.js["']\)/);
assert.match(bootstrap, /export const boot = runtime\.boot/);

const sendSource = fs.readFileSync(
  "node_modules/@whiskeysockets/baileys/lib/Socket/messages-send.js",
  "utf8",
);
assert.match(sendSource, /const isChatTheme = message\.protocolMessage\?\.type === (?:proto\.Message\.ProtocolMessage\.Type\.CHAT_THEME_SETTING|34)/);
assert.match(sendSource, /(?:isChatTheme \? 'chat_theme' : getMediaType\(message\)|if \(isChatTheme\) return 'chat_theme';)/);
assert.match(sendSource, /extraAttrs\['mediatype'\] = mediaType/);
assert.match(sendSource, /attrs: \{ v: '2', type, \.\.\.\(extraAttrs \|\| \{\}\) \}/);
assert.match(sendSource, /attrs: \{ v: '2', type: 'skmsg', \.\.\.extraAttrs \}/);

const preset = proto.Message.encode({
  protocolMessage: {
    type: 34,
    chatThemeSetting: {
      settingTimestampMs: 1700000000000,
      colorSchemeId: "Default-Blue@Tonal@Minimal",
    },
  },
}).finish();
assert.equal(
  Buffer.from(preset).toString("hex"),
  "62281022f201230880d095ffbc311a1a44656661756c742d426c756540546f6e616c404d696e696d616c",
);

const solid = proto.Message.encode({
  protocolMessage: {
    type: 34,
    chatThemeSetting: {
      settingTimestampMs: 1700000000000,
      solidColor: { backgroundLightArgb: 0xff00a884, backgroundDarkArgb: 0xff005c4b, isDoodleEnabled: true },
    },
  },
}).finish();
assert.equal(
  Buffer.from(solid).toString("hex"),
  "621a1022f201150880d095ffbc315a0c0d84a800ff154b5c00ff1801",
);

const calls = [];
const sock = { relayMessage: async (...args) => (calls.push(args), { key: { id: "mock" } }) };
await applyChatTheme(sock, "120@g.us", { themeId: "Emerald@Minimal" });
assert.equal(calls.length, 1);
assert.equal(calls[0][1].protocolMessage.type, 34);
assert.equal(calls[0][1].protocolMessage.chatThemeSetting.colorSchemeId, "Emerald@Minimal");
assert.deepEqual(calls[0][2], { additionalAttributes: { type: "media" } });
await applyChatTheme(sock, "120@g.us", { color: "#00A884", darkColor: "#005C4B", doodle: true });
assert.deepEqual(calls[1][1].protocolMessage.chatThemeSetting.solidColor, {
  backgroundLightArgb: 0xff00a884,
  backgroundDarkArgb: 0xff005c4b,
  isDoodleEnabled: true,
});
await assert.rejects(
  () => applyChatTheme(sock, "120@g.us", { themeId: "Unknown@Minimal" }),
  /Preset tema tidak valid/,
);

/* Exercise Baileys' real relay path and inspect the emitted encrypted node. */
const wss = new WebSocketServer({ port: 0 });
const emitted = new Promise((resolve, reject) => {
  const inspect = async (data) => {
    const raw = Buffer.from(data);
    for (const start of [0, 4]) {
      if (raw.length < start + 3) continue;
      const size = (raw[start] << 16) | (raw[start + 1] << 8) | raw[start + 2];
      if (size !== raw.length - start - 3) continue;
      try {
        const node = await decodeBinaryNode(raw.subarray(start + 3));
        if (node?.tag === "message") return resolve(node);
      } catch {
        /* WebSocket may carry Baileys' non-node handshake frames first. */
      }
    }
  };
  wss.on("connection", (ws) => ws.on("message", (data) => void inspect(data)));
  setTimeout(() => reject(new Error("timed out waiting for relay node")), 5000).unref();
});
await new Promise((resolve) => wss.once("listening", resolve));
const port = wss.address().port;
const creds = initAuthCreds();
creds.me = { id: "999999:0@s.whatsapp.net", name: "test" };
const keys = { get: async () => ({}), set: async () => {} };
const signalRepository = {
  lidMapping: { getLIDForPN: async () => null, getPNForLID: async () => null },
  validateSession: async () => ({ exists: true }),
  encryptMessage: async () => ({ type: "msg", ciphertext: Buffer.from([1, 2, 3]) }),
  close: () => {},
};
const userDevicesCache = {
  mget: async (users) => Object.fromEntries(users.map((user) => [user, []])),
  mset: async () => {},
  close: () => {},
};
const relaySock = makeWASocket({
  auth: { creds, keys },
  logger: pino({ level: "silent" }),
  waWebSocketUrl: `ws://127.0.0.1:${port}`,
  userDevicesCache,
  makeSignalRepository: () => signalRepository,
  enableRecentMessageCache: false,
});
try {
  await relaySock.waitForSocketOpen();
  await relaySock.relayMessage(
    "123456:0@s.whatsapp.net",
    { protocolMessage: { type: 34, chatThemeSetting: { colorSchemeId: "Emerald@Minimal" } } },
    { additionalAttributes: { type: "media" } },
  );
  const node = await emitted;
  const find = (value, tag) => {
    if (!value || typeof value !== "object") return null;
    if (value.tag === tag) return value;
    for (const child of value.content || []) {
      const found = find(child, tag);
      if (found) return found;
    }
    return null;
  };
  assert.equal(node.attrs.type, "media");
  assert.equal(find(node, "enc")?.attrs?.mediatype, "chat_theme");
} finally {
  await relaySock.end().catch(() => {});
  await new Promise((resolve) => wss.close(resolve));
}

console.log("chat theme: passed");
