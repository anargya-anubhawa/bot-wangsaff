/**
 * VEA — /help
 *
 * Metadata-driven help. There is no hardcoded command list: everything is read
 * from the live plugin registry (`lib/help.js`).
 *
 *   .help            → category drill-down (Native Flow)
 *   .help <command>  → detail card for one command
 *
 * The flow drill-down uses one namespace, `help`:
 *   help:cat:<category>   → list that category's commands
 *   help:cmd:<command>    → show a command's detail card
 *   help:page:<n>         → paginate a category
 */
import { registerFlowRoute } from "../../lib/flow-router.js";
import { sendNativeFlow, createSingleSelect, paginate, MAX_FLOW_ROWS } from "../../lib/flow.js";
import {
  listCategories,
  commandsInCategory,
  buildCommandHelp,
  buildOverviewBody,
  categoryEmoji,
  categoryTitle,
} from "../../lib/help.js";
import { getPluginCount } from "../../lib/plugins.js";
import { getBannerImage } from "../../lib/asset-manager.js";

/**
 * The banner shown on the help overview, resolved once per call. Help is often
 * the first thing a user asks for, so it gets the same card art as `.menu`.
 */
async function helpBanner() {
  return getBannerImage().then((r) => r.buffer).catch(() => null);
}

const pluginConfig = {
  name: "help",
  alias: ["panduan", "bantu"],
  category: "utility",
  description: "Tampilkan daftar perintah & detailnya",
  usage: ".help [command]",
  examples: [".help", ".help sticker"],
  permission: "all",
  cooldown: 3,
  isEnabled: true,
};

function fallbackOverview(prefix, icons = false) {
  const cats = listCategories();
  const lines = cats
    .map((c) => `┃ ${icons && c.emoji ? `${c.emoji} ` : ""}${categoryTitle(c.category)} — ${c.count}`)
    .join("\n");
  return (
    `*BANTUAN*\n\n╭─〔 kategori 〕\n${lines}\n╰─⬣\n\n` +
    `> Detail: \`${prefix}help <command>\`\n> ${cats.length} kategori · ${getPluginCount()} perintah`
  );
}

async function sendCategoryFlow(namespace, m, ctx, category, page = 0, icons = false) {
  const cmds = commandsInCategory(category);
  const pageData = paginate(cmds, page, MAX_FLOW_ROWS);

  const buttons = [];
  const mainSelect = createSingleSelect({
    title: categoryTitle(category).slice(0, 64),
    sectionTitle: categoryTitle(category).slice(0, 64),
    rows: pageData.items.map((c) => ({
      id: `help:cmd:${c.name}`,
      title: `.${c.name}`,
      description: (c.description || "").slice(0, 60),
    })),
  });
  buttons.push(mainSelect);

  if (pageData.totalPages > 1) {
    const navRows = [];
    if (pageData.hasPrev) navRows.push({ id: `help:cat:${category}:${pageData.page - 1}`, title: "« Sebelumnya" });
    if (pageData.hasNext) navRows.push({ id: `help:cat:${category}:${pageData.page + 1}`, title: "Berikutnya »" });
    navRows.push({ id: "help:cat:__all__", title: "« Semua kategori" });
    buttons.push(createSingleSelect({ title: "Navigasi", rows: navRows }));
  } else {
    buttons.push(
      createSingleSelect({
        title: "Navigasi",
        rows: [{ id: "help:cat:__all__", title: "« Semua kategori" }],
      }),
    );
  }

  const icon = icons ? categoryEmoji(category) : "";
  const header =
    `${icon ? `${icon} ` : ""}*${categoryTitle(category)}* (${cmds.length})` +
    (pageData.totalPages > 1 ? `\n\n> Halaman ${pageData.page + 1}/${pageData.totalPages}` : "");

  return sendNativeFlow(ctx.sock, m.chat, {
    body: header,
    footer: "Ketuk untuk melihat detail",
    buttons,
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "help",
  });
}

async function sendOverviewFlow(m, ctx, prefix, icons = false) {
  const cats = listCategories();
  const pageData = paginate(cats, 0, MAX_FLOW_ROWS);
  const mainSelect = createSingleSelect({
    title: "Kategori",
    sectionTitle: "Kategori",
    rows: pageData.items.map((c) => ({
      id: `help:cat:${c.category}`,
      title: `${icons && c.emoji ? `${c.emoji} ` : ""}${categoryTitle(c.category)}`,
      description: `${c.count} perintah`,
    })),
  });
  const buttons = [mainSelect];
  if (pageData.totalPages > 1) {
    const navRows = [];
    if (pageData.hasNext) navRows.push({ id: "help:page:1", title: "Berikutnya »" });
    buttons.push(createSingleSelect({ title: "Navigasi", rows: navRows }));
  }
  return sendNativeFlow(ctx.sock, m.chat, {
    image: await helpBanner(),
    body: buildOverviewBody(prefix, getPluginCount(), cats.length),
    footer: "Ketuk untuk membuka kategori",
    buttons,
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "help",
  });
}

async function sendOverviewPage(m, ctx, prefix, page, icons = false) {
  const cats = listCategories();
  const pageData = paginate(cats, page, MAX_FLOW_ROWS);
  const buttons = [
    createSingleSelect({
      title: "Kategori",
      sectionTitle: "Kategori",
      rows: pageData.items.map((c) => ({
        id: `help:cat:${c.category}`,
        title: `${icons && c.emoji ? `${c.emoji} ` : ""}${categoryTitle(c.category)}`,
        description: `${c.count} perintah`,
      })),
    }),
  ];
  const navRows = [];
  if (pageData.hasPrev) navRows.push({ id: `help:page:${pageData.page - 1}`, title: "« Sebelumnya" });
  if (pageData.hasNext) navRows.push({ id: `help:page:${pageData.page + 1}`, title: "Berikutnya »" });
  if (navRows.length) buttons.push(createSingleSelect({ title: "Navigasi", rows: navRows }));

  return sendNativeFlow(ctx.sock, m.chat, {
    image: await helpBanner(),
    body: buildOverviewBody(prefix, getPluginCount(), cats.length) + `\n\n> Halaman ${pageData.page + 1}/${pageData.totalPages}`,
    footer: "Ketuk untuk membuka kategori",
    buttons,
    quoted: m.raw,
    prompt: m,
    fallbackLabel: "help",
  });
}

/* ─────────────────────────── flow route ─────────────────────────── */

registerFlowRoute("help", async (m, ctx, action) => {
  const prefix = m.prefix || ctx.config?.command?.prefix || ".";
  const icons = ctx.config?.help?.categoryIcons === true;
  const [kind, ...rest] = [action.action, ...action.args];

  if (kind === "cmd") {
    const name = rest[0];
    const detail = buildCommandHelp(name, prefix, { icons });
    if (!detail) {
      await m.reply(`Perintah \`${name}\` tidak ditemukan.`);
      return true;
    }
    // documentation is information, not command output — always shown in full
    await m.reply(detail, { keep: true });
    return true;
  }

  if (kind === "cat") {
    const category = rest[0];
    const page = Number(rest[1]) || 0;
    if (!category || category === "__all__") {
      await sendOverviewPage(m, ctx, prefix, page, icons);
      return true;
    }

    const sent = await sendCategoryFlow("help", m, ctx, category, page, icons);
    if (!sent) {
      const icon = icons ? categoryEmoji(category) : "";
      const cmds = commandsInCategory(category);
      await m.reply(
        `${icon ? `${icon} ` : ""}*${categoryTitle(category)}*\n\n${cmds.map((c) => `┃ \`.${c.name}\` — ${c.description}`).join("\n")}`,
        { keep: true },
      );
    }
    return true;
  }

  if (kind === "page") {
    await sendOverviewPage(m, ctx, prefix, Number(rest[0]) || 0, icons);
    return true;
  }

  return false;
});

/* ─────────────────────────── handler ─────────────────────────── */

async function handler(m, ctx) {
  const prefix = m.prefix || ctx.config?.command?.prefix || ".";
  const icons = ctx.config?.help?.categoryIcons === true;
  const target = (m.args?.[0] || "").toLowerCase().replace(/^[./]/, "");

  if (target) {
    const detail = buildCommandHelp(target, prefix, { icons });
    if (!detail) {
      await m.reply(`Perintah \`${target}\` tidak ditemukan.\n\n> Lihat semua: \`${prefix}help\``);
      return;
    }
    // documentation is information, not command output — always shown in full
    await m.reply(detail, { keep: true });
    return;
  }

  const sent = await sendOverviewFlow(m, ctx, prefix, icons);
  if (!sent) await m.reply(fallbackOverview(prefix, icons), { keep: true });
}

export { pluginConfig as config, handler };
