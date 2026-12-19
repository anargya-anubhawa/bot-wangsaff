/**
 * VEA — /search
 *
 * Search the web. DuckDuckGo's instant-answer API is tried first (no key
 * required); some networks block it or Brave's HTML page answers with 429,
 * so Wikipedia's search API is the last resort — it needs no key either.
 */
import axios from "axios";
import * as cheerio from "cheerio";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const pluginConfig = {
  name: "search",
  alias: ["google", "duckduckgo", "ddg"],
  category: "search",
  description: "Search the web",
  usage: ".search <query>",
  example: ".search whatsapp baileys",
  isOwner: false,
  isGroup: false,
  cooldown: 5,
  isEnabled: true,
};

/** DuckDuckGo instant answers → array of `{ title, url, snippet }`. */
async function duckDuckGo(query) {
  const res = await axios.get("https://api.duckduckgo.com/", {
    params: { q: query, format: "json", no_html: 1, skip_disambig: 1 },
    timeout: 15000,
  });
  const data = res.data || {};
  const results = [];
  if (data.AbstractText) {
    results.push({
      title: data.Heading || query,
      url: data.AbstractURL || "",
      snippet: data.AbstractText,
    });
  }
  for (const topic of data.RelatedTopics || []) {
    if (!topic.Text) continue;
    results.push({
      title: (topic.Text.split(" - ")[0] || topic.Text).trim(),
      url: topic.FirstURL || "",
      snippet: topic.Text,
    });
  }
  return results;
}

/** Brave HTML SERP → array of `{ title, url, snippet }`. */
async function braveSearch(query) {
  const res = await axios.get("https://search.brave.com/search", {
    params: { q: query },
    timeout: 15000,
    headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" },
    responseType: "text",
  });
  const $ = cheerio.load(String(res.data || ""));
  const results = [];
  for (const el of $('[data-type="web"]').toArray()) {
    const $el = $(el);
    const title = $el.find(".search-snippet-title").first().text().trim();
    if (!title) continue;
    // Brave renders a "breadcrumb" url (plus a /go/v1/… redirect href that
    // resolves to a JS page), so build the link from the cite text itself.
    const cite = $el.find("cite.snippet-url").first().text().trim();
    const url = cite.split("›")[0].trim();
    const snippet = $el
      .find(".content.desktop-default-regular")
      .first()
      .text()
      .trim();
    results.push({ title, url, snippet });
  }
  return results;
}

/** Wikipedia full-text search → array of `{ title, url, snippet }`. */
async function wikipediaSearch(query) {
  const res = await axios.get("https://en.wikipedia.org/w/api.php", {
    params: {
      action: "query",
      list: "search",
      srsearch: query,
      srlimit: 5,
      format: "json",
      origin: "*",
    },
    timeout: 15000,
    // Wikipedia rejects requests without a descriptive User-Agent (403).
    headers: { "User-Agent": "VEA-WhatsApp-Bot/1.0 (search command)" },
  });
  const hits = res.data?.query?.search || [];
  return hits.map((hit) => ({
    title: hit.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`,
    snippet: String(hit.snippet || "")
      .replace(/<[^>]+>/g, "")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&")
      .trim(),
  }));
}

async function handler(m, { config }) {
  const prefix = m.prefix || config.command?.prefix || ".";
  const query = m.text?.trim();
  if (!query) return m.reply(`🔍 *Search*\n\n> Usage: \`${prefix}search <query>\``);

  await m.react("🕕");
  const engines = [duckDuckGo, braveSearch, wikipediaSearch];
  let results = [];

  for (const engine of engines) {
    try {
      results = await engine(query);
    } catch {
      results = [];
    }
    if (results.length) break;
  }

  if (!results.length) {
    await m.react("☢");
    await m.reply(`🔍 *Search:* ${query}\n\n> No results found.`);
    return;
  }

  let text = `🔍 *Search:* ${query}\n\n`;
  text += results
    .slice(0, 5)
    .map((r, i) => {
      const head = `${i + 1}. *${r.title}*`;
      const body = r.snippet ? `\n   ${r.snippet}` : "";
      const link = r.url ? `\n   🔗 ${r.url}` : "";
      return head + body + link;
    })
    .join("\n\n");

  await m.reply(text);
  await m.react("✅");
}

export { pluginConfig as config, handler };
