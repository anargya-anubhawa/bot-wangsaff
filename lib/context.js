/**
 * VEA — message context helpers
 *
 * `saluranCtx()` builds the "forwarded from channel" context used across the
 * bot. `interactiveContextInfo()` builds the `messageContextInfo` that
 * interactive (native-flow) messages require.
 */
import { randomBytes } from "crypto";
import config from "../config.js";

/**
 * Build the `messageContextInfo` required by interactive / native-flow
 * messages. WhatsApp silently drops interactive messages whose context is
 * missing a 32-byte `messageSecret`, so it MUST be injected inside the
 * `viewOnceMessage.message` wrapper (mirrors the reference architecture).
 */
export function interactiveContextInfo(extra = {}) {
  return {
    deviceListMetadata: {},
    deviceListMetadataVersion: 2,
    messageSecret: randomBytes(32),
    ...extra,
  };
}

export function saluranCtx() {
  const ctx = {
    forwardingScore: 9,
    isForwarded: false,
  };
  if (config.channel?.id) {
    ctx.forwardedNewsletterMessageInfo = {
      newsletterJid: config.channel.id,
      newsletterName: config.channel.name || config.bot?.name,
      serverMessageId: 127,
    };
  }
  return ctx;
}

/**
 * Send `text` as a banner photo message: the bot banner is the image and `text`
 * is its caption.
 *
 * This used to build a link-preview card, but the bot must never look like a
 * link share — every card-ish reply (`.allmenu`, `.botinfo`, `.owner`, menu
 * fallbacks) is a plain photo carrying the banner instead.
 *
 * @returns {Promise<boolean>} true when the photo was sent, false when it
 *   degraded to a plain text reply.
 */
export async function sendBanner(sock, m, { text, thumbnail, quoted, title, description } = {}) {
  void title;
  void description;
  let image = thumbnail;
  if (image === undefined) {
    try {
      const { getBannerImage } = await import("./asset-manager.js");
      image = await getBannerImage().then((r) => r.buffer);
    } catch {
      image = null;
    }
  }

  const quote = quoted === undefined ? m.raw : quoted;
  if (image && typeof sock?.sendMessage === "function") {
    try {
      await sock.sendMessage(m.chat, { image, caption: text, mentions: [m.sender] }, { quoted: quote });
      return true;
    } catch {
      /* fall through to plain text */
    }
  }

  /* Last resort: the raw banner through the media pipeline, then plain text. */
  if (image && typeof sock?.relayMessage === "function") {
    try {
      const media = await sock.prepareMedia({ image });
      await sock.relayMessage(
        m.chat,
        {
          imageMessage: {
            ...media.imageMessage,
            caption: text,
            contextInfo: { ...saluranCtx(), mentionedJid: [m.sender] },
          },
        },
        { quoted: quote },
      );
      return true;
    } catch {
      /* fall through to plain text */
    }
  }

  await m.reply(text, { keep: true });
  return false;
}

/**
 * @deprecated Use {@link sendBanner}. Kept as an alias so older call sites keep
 * working; it no longer renders a link-preview card.
 */
export const sendLinkPreview = sendBanner;
