/**
 * Make upstream Baileys v7 mark chat-theme payloads on the encrypted `<enc>`
 * node. WhatsApp's theme relay path requires `mediatype=chat_theme` there;
 * putting it only on the outer stanza is insufficient.
 *
 * The reference Baileys fork already contains this small change. Apply the
 * same source patch at boot so a fresh `npm install` needs no manual
 * node_modules upload. No dependency is added.
 */
import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const MARKER = "const isChatTheme = message.protocolMessage?.type === proto.Message.ProtocolMessage.Type.CHAT_THEME_SETTING;";
const LEGACY_MARKER = "const isChatTheme = message.protocolMessage?.type === 34;";
const MEDIA_MARKER = "isChatTheme ? 'chat_theme' : getMediaType(message)";

function messagesSendPath() {
  try {
    const packageJson = require.resolve("@whiskeysockets/baileys/package.json");
    return path.join(path.dirname(packageJson), "lib", "Socket", "messages-send.js");
  } catch {
    return null;
  }
}

function writeAtomic(file, data) {
  const tmp = `${file}.vea-theme-${process.pid}`;
  fs.writeFileSync(tmp, data, "utf8");
  try {
    fs.renameSync(tmp, file);
  } catch (error) {
    try { fs.unlinkSync(tmp); } catch {}
    throw error;
  }
}

export function ensureBaileysChatThemePatch() {
  const file = messagesSendPath();
  if (!file || !fs.existsSync(file)) return { applied: false, reason: "messages-send.js not found" };

  const source = fs.readFileSync(file, "utf8");
  if (source.includes(MARKER) && source.includes(MEDIA_MARKER)) {
    return { applied: false, reason: "already patched", file };
  }
  if (source.includes(LEGACY_MARKER) && source.includes(MEDIA_MARKER)) {
    writeAtomic(file, source.replace(LEGACY_MARKER, MARKER));
    return { applied: true, reason: "migrated legacy patch", file };
  }

  const signature = "useCachedGroupMetadata, statusJidList }) => {";
  const mediaLine = "            const mediaType = getMediaType(message);";
  if (!source.includes(signature) || !source.includes(mediaLine)) {
    return { applied: false, reason: "unsupported Baileys source" };
  }

  const withOption = source.replace(signature, (match) =>
    match.replace("statusJidList })", "statusJidList, mediaType: originalMediaType })"),
  );
  const withThemeMediaType = withOption.replace(
    mediaLine,
    "            const isChatTheme = message.protocolMessage?.type === proto.Message.ProtocolMessage.Type.CHAT_THEME_SETTING;\n" +
      "            const mediaType = originalMediaType || (isChatTheme ? 'chat_theme' : getMediaType(message));",
  );
  writeAtomic(file, withThemeMediaType);
  return { applied: true, file };
}

/** True only when the installed Baileys relay will mark the encrypted node. */
export function hasBaileysChatThemePatch() {
  const file = messagesSendPath();
  if (!file || !fs.existsSync(file)) return false;
  const source = fs.readFileSync(file, "utf8");
  return source.includes(MARKER) && source.includes(MEDIA_MARKER);
}

/* Must run before any Baileys socket module is evaluated. */
try {
  ensureBaileysChatThemePatch();
} catch (error) {
  // Never prevent the bot from booting because an optional theme patch failed.
  console.warn(`[chat-theme] Baileys patch skipped: ${error.message}`);
}
