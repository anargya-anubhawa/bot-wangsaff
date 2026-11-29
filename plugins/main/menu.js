/**
 * VEA — /menu  (alias: /help, /m)
 *
 * Main menu, sent as ONE interactive message: the banner image (or a
 * link-preview card) in the header, the menu body beneath it and a single
 * `single_select` category list plus a "Show All Menu" quick reply. Upstream
 * Baileys v7 has no interactive `sendMessage` support, so it is relayed with
 * `relayMessage`. Tapping a category row dispatches `.allmenu <category>`.
 *
 * `MENU_BANNER_STYLE` (`.env`) chooses the banner look — `photo` (default)
 * renders the image as the header, `preview` renders a link-preview card. Both
 * stay inside the same message as the buttons.
 */
import { getCaseCount, getCasesByCategory } from "../../case/index.js";
import { getCategories, getCommandsByCategory } from "../../lib/plugins.js";
import { getImageBuffer } from "../../lib/asset-manager.js";
import { formatUptime, toSmallCaps } from "../../lib/formatter.js";
import { getTimeGreeting } from "../../lib/time.js";
import { saluranCtx, interactiveContextInfo, sendLinkPreview } from "../../lib/context.js";
import { interactiveRelayNodes } from "../../lib/socket.js";
import { logger } from "../../lib/logger.js";
import { categoryEmoji, categoryLabel, visibleCategories } from "./category.js";

const pluginConfig = {
  name: "menu",
  alias: ["bantuan", "commands", "m"],
  category: "main",
  description: "Show the main menu",
  usage: ".menu",
  example: ".menu",
  isOwner: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  isEnabled: true,
};

async function handler(m, { sock, config, db, uptime }) {
  const prefix = m.prefix || config.command?.prefix || ".";
  const commandsByCategory = getCommandsByCategory();
  const casesByCategory = getCasesByCategory();
  const totalCases = getCaseCount();

  const categories = visibleCategories(
    [...new Set([...getCategories(), ...Object.keys(casesByCategory)])],
    { isOwner: m.isOwner },
  );
  const rows = [];
  let totalCommands = 0;

  for (const cat of categories) {
    const pluginCmds = commandsByCategory[cat] || [];
    const caseCmds = casesByCategory[cat] || [];
    const count = pluginCmds.length + caseCmds.length;
    totalCommands += count;
    if (!count) continue;
    const emoji = config.ui?.menuCategoryIcons === true ? categoryEmoji(cat) : "";
    rows.push({
      title: `${emoji ? `${emoji} ` : ""}${categoryLabel(cat).toUpperCase()}`,
      description: `${count} command${count > 1 ? "s" : ""}`,
      id: `${prefix}allmenu ${cat}`,
    });
  }

  const totalFeatures = totalCommands + totalCases;
  const greeting = getTimeGreeting();
  const user = db.getUser(m.sender) || {};
  const role = m.isOwner ? "Owner" : user.isPremium ? "Premium" : "User";

  const bodyLines = [
    `${greeting}`,
    ``,
    `╭─〔 *${toSmallCaps("Menu")}* 〕`,
    `┃ ${toSmallCaps("Name")}    : ${m.pushName || "User"}`,
    `┃ ${toSmallCaps("Role")}    : ${role}`,
    `┃ ${toSmallCaps("Bot")}     : ${config.bot?.name || "VEA"}`,
    `┃ ${toSmallCaps("Version")} : ${config.bot?.version || "2.0.0"}`,
    `┃ ${toSmallCaps("Mode")}    : ${(config.mode || "public").toUpperCase()}`,
    `┃ ${toSmallCaps("Uptime")}  : ${formatUptime(uptime)}`,
    `┃ ${toSmallCaps("Features")}: ${totalFeatures}`,
    `╰─⬣`,
    ``,
    `*Select a category below to view available commands.*`,
    ``,
    `*To display the full menu, you can select the _"Show All Menu"_ button or type the command _.allmenu_*`,
  ];
  const body = bodyLines.join("\n");

  /* banner photo: prefer the image the user replied with, else the dedicated
     banner asset, else the menu asset. */
  let bannerImage = await getImageBuffer("banner", config.bot?.name || "VEA").catch(() => null);
  if (!bannerImage || !config.assets?.banner) {
    bannerImage = await getImageBuffer("menu", config.bot?.name || "VEA").catch(() => null);
  }
  if (m.quoted?.isImage) {
    const replied = await m.quoted.download().catch(() => null);
    if (replied) bannerImage = replied;
  }

  /* ONE message: banner + menu body + category buttons, never two bubbles.
     MENU_BANNER_STYLE picks how the banner looks:
       photo   → the image is the interactive header (a normal photo bubble)
       preview → the link leads the body so WhatsApp paints a link-preview card */
  const style = config.ui?.menuBannerStyle === "preview" ? "preview" : "photo";
  await sendMenu(m, { sock, config, bannerImage, style, body, rows, prefix });
}

/**
 * Send the menu as a single interactive message.
 *
 * Falls back, in order, to: a photo caption, then a link-preview card, then a
 * plain text reply — always ONE delivery, so the chat never gets a duplicate.
 */
async function sendMenu(m, { sock, config, bannerImage, style, body, rows, prefix }) {
  const botName = config.bot?.name || "VEA";
  const footer = `${botName} by ${config.owner?.name || "Owner"}`;

  /* `preview` style prepends the link and lets WhatsApp render the card.
     Fall back to the website when no channel link is configured, otherwise
     the preview would silently render as a plain bubble. */
  const link = config.channel?.link || config.info?.website || config.bot?.website || "";
  const bodyText = style === "preview" && link ? `${link}\n${body}` : body;

  const buttons = [
    {
      name: "single_select",
      buttonParamsJson: JSON.stringify({
        title: "Select Menu",
        sections: [{ title: "Categories", rows }],
      }),
    },
    {
      name: "quick_reply",
      buttonParamsJson: JSON.stringify({
        display_text: "Show All Menu",
        id: `${prefix}allmenu`,
      }),
    },
  ];

  const header = { title: "", subtitle: "", hasMediaAttachment: false };
  /* `preview` style lets WhatsApp paint the card from the link itself, so the
     image must NOT also sit in the header (that would duplicate it). */
  if (bannerImage && style !== "preview") {
    try {
      const media = await sock.prepareMedia({ image: bannerImage });
      if (media?.imageMessage) {
        header.hasMediaAttachment = true;
        header.imageMessage = media.imageMessage;
      }
    } catch (error) {
      logger.warn(`menu banner upload failed: ${error?.message || error}`);
    }
  }

  try {
    await sock.relayMessage(
      m.chat,
      {
        viewOnceMessage: {
          message: {
            messageContextInfo: interactiveContextInfo(),
            interactiveMessage: {
              header,
              body: { text: bodyText },
              footer: { text: footer },
              contextInfo: { ...saluranCtx(), mentionedJid: [m.sender] },
              nativeFlowMessage: { buttons },
            },
          },
        },
      },
      { quoted: m.raw, additionalNodes: interactiveRelayNodes(m.chat) },
    );
    return true;
  } catch (error) {
    logger.warn(`[FALLBACK] interactive menu failed: ${error?.message || error}`);
  }

  /* Fallback A — a normal photo message carrying the menu as its caption. */
  if (bannerImage && typeof sock.sendMessage === "function") {
    try {
      await sock.sendMessage(
        m.chat,
        { image: bannerImage, caption: body, mentions: [m.sender] },
        { quoted: m.raw },
      );
      return true;
    } catch (error) {
      logger.warn(`[FALLBACK] photo menu failed: ${error?.message || error}`);
    }
  }

  /* Fallback B — the link-preview card, then a plain reply. */
  const sent = await sendLinkPreview(sock, m, {
    text: body,
    title: botName,
    description: config.channel?.name || "",
    thumbnail: bannerImage,
  });
  if (!sent) await m.reply(body, { keep: true });
  return true;
}

export { pluginConfig as config, handler };
