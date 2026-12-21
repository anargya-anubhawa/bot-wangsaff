/** Native Baileys 7.2 message helpers: poll, event, channel metadata. */
import { createHash } from "crypto";
import { getAggregateResponsesInEventMessage, getAggregateVotesInPollMessage } from "@whiskeysockets/baileys";
import { listRecentRawMessages } from "../../lib/recent-messages.js";
const pluginConfig = {
  name: "poll",
  alias: [
    "waevent", "channel", "waschedule", "waalbum", "wabiz", "waproduct", "wapollimg",
    "wacatalog", "wacollections", "waprodcreate", "waprodupdate", "waproddelete",
    "wahdimage", "wahdvideo", "waunschedule", "waghistory", "wapollresult",
    "waeventresult", "wacalllink",
  ],
  category: "tools",
  description: "Poll, event, dan metadata channel native WhatsApp",
  usage: ".poll Nama | Opsi 1 | Opsi 2  / .waevent Nama | YYYY-MM-DD HH:mm",
  permission: "all",
  cooldown: 3,
  isEnabled: true,
};

function usage(m) {
  return m.reply(
    `📊 *Native WhatsApp*\n\n` +
      `• \.poll Pertanyaan | Opsi 1 | Opsi 2\n` +
      `• \.poll multi[:n] Pertanyaan | Opsi 1 | Opsi 2\n` +
      `• \.waevent Nama | YYYY-MM-DD HH:mm [| lokasi]\n` +
      `• \.wapollimg Pertanyaan | Label=URLgambar | Label=URLgambar\n` +
      `• \.waschedule <30s|10m|2h|1d> Pesan teks\n` +
      `• \.waalbum <url gambar...> (2-20 URL)\n` +
      `• \.channel <jid|invite>\n` +
      `• \.channel follow|unfollow <jid>\n` +
      `• \.wabiz [nomor|jid]\n` +
      `• \.waproduct Judul | Harga | URLgambar | Deskripsi | IDR | URLproduk\n` +
      `• \.channel create Nama | Deskripsi (owner)\n` +
      `• \.channel rename|desc|subs|admins|delete <jid> ... (owner)\n` +
      `• \.channel demote|owner <jid> <userJid> (owner)\n` +
      `• \.wacatalog [nomor] / \.wacollections [nomor]\n` +
      `• \.waprodcreate Judul | Harga | IDR | Deskripsi | URLgambar\n` +
      `• \.waprodupdate <id> | Judul | Harga | IDR | Deskripsi | URLgambar\n` +
      `• \.waproddelete <id...>\n` +
      `• \.wahdimage <url|balas gambar> [caption] / \.wahdvideo <url|balas video> [caption]\n` +
      `• \.waunschedule (balas pesan terjadwal bot)\n` +
      `• \.waghistory (admin grup: bagikan riwayat grup)\n` +
      `• \.wapollresult / \.waeventresult (balas poll/event)\n` +
      `• \.wacalllink audio|video`,
  );
}

function normalizeUserJid(v) {
  const s = String(v || "").trim();
  return /^\d+$/.test(s) ? `${s}@s.whatsapp.net` : s;
}

function numberList(jids, cap = 20) {
  const nums = (jids || []).map((j) => String(j || "").split("@")[0]).filter(Boolean);
  const shown = nums.slice(0, cap).join(", ");
  return nums.length > cap ? `${shown}, +${nums.length - cap} lainnya` : shown;
}

async function storedQuoted(m, sock) {
  const id = m.quoted?.id || m.quoted?.key?.id;
  if (!id || typeof sock?.store?.loadMessage !== "function") return null;
  for (const jid of [m.chat, m.quoted?.key?.remoteJid]) {
    if (!jid) continue;
    const stored = await sock.store.loadMessage(jid, id).catch(() => null);
    if (stored) return stored;
  }
  return null;
}

async function handler(m, { sock }) {
  const command = String(m.command || "poll").toLowerCase();
  const parts = String(m.text || "").split("|").map((v) => v.trim()).filter(Boolean);

  if (command === "poll") {
    let selectableCount = 1;
    const multi = parts[0]?.match(/^multi(?::(\d+))?\s+(.+)$/i);
    if (multi) {
      selectableCount = multi[1] ? Math.max(1, Number(multi[1])) : null;
      parts[0] = multi[2].trim();
    }
    if (parts.length < 3) return usage(m);
    const [name, ...values] = parts;
    if (values.length > 12) return m.reply("❌ Poll maksimal 12 opsi.");
    if (selectableCount == null) selectableCount = values.length;
    selectableCount = Math.min(selectableCount, values.length);
    return sock.sendMessage(m.chat, { poll: { name, values, selectableCount } }, { quoted: m.raw });
  }

  if (command === "wapollimg") {
    if (parts.length < 3 || parts.length > 13) return usage(m);
    const [name, ...rawOptions] = parts;
    const options = rawOptions.map((part) => {
      const idx = part.indexOf("=");
      if (idx <= 0) return null;
      const label = part.slice(0, idx).trim();
      const url = part.slice(idx + 1).trim();
      return label && /^https?:\/\//i.test(url) ? { label, url } : null;
    });
    if (options.some((o) => !o)) return usage(m);
    const optionImageHashes = [];
    for (const option of options) {
      const res = await fetch(option.url);
      if (!res.ok) return m.reply(`❌ Gagal mengunduh gambar opsi ${option.label}: HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!bytes.length || bytes.length > 5 * 1024 * 1024) return m.reply("❌ Gambar opsi kosong/melebihi 5 MB.");
      optionImageHashes.push(createHash("sha256").update(bytes).digest());
    }
    const pollMessage = await sock.sendMessage(m.chat, {
      poll: {
        name,
        values: options.map((o) => o.label),
        selectableCount: 1,
        contentType: "IMAGE",
        optionImageHashes,
      },
    }, { quoted: m.raw });
    for (const option of options) {
      await sock.sendMessage(m.chat, {
        image: { url: option.url },
        caption: option.label,
        association: { type: "MEDIA_POLL", parent: pollMessage },
      });
    }
    return m.reply("📊 Poll bergambar terkirim.");
  }

  if (command === "waevent") {
    if (parts.length < 2) return usage(m);
    const [name, date, location] = parts;
    const startDate = new Date(date.replace(" ", "T"));
    if (!Number.isFinite(startDate.getTime())) return m.reply("❌ Format tanggal tidak valid.");
    return sock.sendMessage(m.chat, {
      event: { name, startDate, ...(location ? { location: { name: location } } : {}) },
    }, { quoted: m.raw });
  }

  if (command === "waschedule") {
    const [duration = "", ...rest] = m.args || [];
    const match = duration.match(/^(\d+)(s|m|h|d)$/i);
    const text = rest.join(" ").trim();
    if (!match || !text) return usage(m);
    const unit = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2].toLowerCase()];
    const delay = Number(match[1]) * unit;
    if (!Number.isFinite(delay) || delay <= 0 || delay > 30 * 86_400_000) {
      return m.reply("❌ Jeda harus 1 detik sampai 30 hari.");
    }
    if (typeof sock.sendMessage !== "function") return m.reply("❌ API kirim pesan tidak tersedia.");
    const when = new Date(Date.now() + delay);
    await sock.sendMessage(m.chat, { text }, { scheduledTimestamp: when });
    return m.reply(`⏰ Pesan dijadwalkan pada ${when.toISOString().replace("T", " ").slice(0, 19)}.`);
  }

  if (command === "waalbum") {
    const urls = (m.args || []).filter((v) => /^https?:\/\//i.test(v));
    if (urls.length < 2 || urls.length > 20) return usage(m);
    const parent = await sock.sendMessage(
      m.chat,
      { album: { expectedImageCount: urls.length, expectedVideoCount: 0 } },
      { quoted: m.raw },
    );
    let sent = 0;
    for (const url of urls) {
      try {
        await sock.sendMessage(m.chat, {
          image: { url },
          association: { type: "MEDIA_ALBUM", parent },
        });
        sent++;
      } catch {
        /* continue with remaining album items */
      }
    }
    return m.reply(`🖼️ Album terkirim: ${sent}/${urls.length} gambar.`);
  }

  if (command === "wabiz") {
    if (typeof sock.getBusinessProfile !== "function") return m.reply("❌ API profil bisnis tidak tersedia.");
    const rawTarget =
      (m.args || []).find((v) => /@(?:s\.whatsapp\.net|lid)$/.test(v) || /^\d{7,}$/.test(v)) ||
      m.quoted?.sender ||
      m.sender;
    if (!rawTarget || String(rawTarget).endsWith("@g.us")) return m.reply("❌ Sebutkan nomor/JID atau balas pesan pengguna.");
    const jid = /^\d+$/.test(rawTarget) ? `${rawTarget}@s.whatsapp.net` : String(rawTarget);
    const profile = await sock.getBusinessProfile(jid);
    if (!profile) return m.reply("❌ Profil bisnis tidak ditemukan.");
    const lines = [
      `🏢 *Profil Bisnis*`,
      profile.category ? `Kategori: ${profile.category}` : "",
      profile.description ? `Deskripsi: ${profile.description}` : "",
      profile.email ? `Email: ${profile.email}` : "",
      profile.address ? `Alamat: ${profile.address}` : "",
      profile.website?.length ? `Website: ${profile.website.join(", ")}` : "",
    ].filter(Boolean);
    return m.reply(lines.join("\n"));
  }

  if (command === "waproduct") {
    if (!m.isOwner && !m.isAdmin) return m.reply("❌ Hanya owner/admin grup.");
    const [title, price, imageUrl, description = "", currencyCode = "IDR", url] = parts;
    const amount = Number(price);
    if (!title || !Number.isFinite(amount) || amount < 0 || !/^https?:\/\//i.test(imageUrl || "")) return usage(m);
    return sock.sendMessage(m.chat, {
      product: {
        title,
        description,
        currencyCode,
        priceAmount1000: Math.round(amount * 1000),
        productImage: { url: imageUrl },
        productImageCount: 1,
        ...(url ? { url } : {}),
      },
    }, { quoted: m.raw });
  }

  if (command === "wacatalog" || command === "wacollections") {
    const targetArg = (m.args || []).find((v) => /@(?:s\.whatsapp\.net|lid)$/.test(v) || /^\d{7,}$/.test(v));
    const jid = targetArg ? normalizeUserJid(targetArg) : undefined;
    if (command === "wacatalog") {
      if (typeof sock.getCatalog !== "function") return m.reply("❌ API katalog tidak tersedia.");
      const { products = [] } = await sock.getCatalog({ jid, limit: 20 });
      if (!products.length) return m.reply("📦 Katalog kosong.");
      return m.reply(
        `📦 *Katalog*\n\n` +
          products.map((p) => `• ${p.name} — ${p.price} ${p.currency} (#${p.id})`).join("\n"),
      );
    }
    if (typeof sock.getCollections !== "function") return m.reply("❌ API katalog tidak tersedia.");
    const { collections = [] } = await sock.getCollections(jid, 20);
    if (!collections.length) return m.reply("📦 Belum ada koleksi.");
    return m.reply(
      `🗂️ *Koleksi Katalog*\n\n` +
        collections.map((c) => `• ${c.name} (${c.products?.length || 0} produk)`).join("\n"),
    );
  }

  if (command === "waprodcreate" || command === "waprodupdate" || command === "waproddelete") {
    if (!m.isOwner) return m.reply("❌ Khusus owner bot (katalog bisnis bot).");
    if (command === "waproddelete") {
      const ids = (m.args || []).filter(Boolean);
      if (!ids.length || typeof sock.productDelete !== "function") return usage(m);
      const res = await sock.productDelete(ids);
      return m.reply(`✅ Produk dihapus: ${res?.deleted ?? ids.length}`);
    }
    const isCreate = command === "waprodcreate";
    // update form: ".waprodupdate <id> | Judul | Harga | IDR | Deskripsi | URLgambar"
    let productId;
    let fields = parts;
    if (!isCreate) {
      const first = String(parts[0] || "");
      const sp = first.indexOf(" ");
      productId = sp > 0 ? first.slice(0, sp) : "";
      fields = [first.slice(sp + 1).trim(), ...parts.slice(1)];
    }
    const [name, priceText, currency = "IDR", desc = "", img] = fields;
    const price = Number(priceText);
    if (!name || !Number.isFinite(price) || price < 0 || !/^https?:\/\//i.test(img || "")) return usage(m);
    const payload = { name, price, currency: currency || "IDR", description: desc, images: [{ url: img }] };
    if (isCreate) {
      const created = await sock.productCreate({ ...payload, originCountryCode: undefined });
      return m.reply(`✅ Produk dibuat: ${created?.name || name} (#${created?.id || "-"})`);
    }
    if (!productId) return usage(m);
    const updated = await sock.productUpdate(productId, payload);
    return m.reply(`✅ Produk diperbarui: ${updated?.name || name}`);
  }

  if (command === "wahdimage" || command === "wahdvideo") {
    const isImage = command === "wahdimage";
    const url = (m.args || []).find((v) => /^https?:\/\//i.test(v));
    const caption = (m.args || []).filter((v) => v !== url).join(" ").trim();
    let source = url ? { url } : null;
    if (!source) {
      const quotedOk = isImage ? m.quoted?.isImage : m.quoted?.isVideo;
      const selfOk = isImage ? m.isImage : m.isVideo;
      try {
        if (quotedOk && typeof m.quoted?.download === "function") source = await m.quoted.download();
        else if (selfOk && typeof m.download === "function") source = await m.download();
      } catch {
        source = null;
      }
    }
    if (!source) return m.reply(`❌ Berikan URL atau balas ${isImage ? "gambar" : "video"}.`);
    const content = isImage ? { image: source, caption } : { video: source, caption };
    const regular = await sock.sendMessage(m.chat, content, { quoted: m.raw });
    await sock.sendMessage(m.chat, { ...content, association: { type: "HD", parent: regular } });
    return m.reply(`✅ ${isImage ? "Gambar" : "Video"} HD terkirim.`);
  }

  if (command === "waunschedule") {
    if (!m.isOwner && !m.isAdmin) return m.reply("❌ Hanya owner/admin grup.");
    const key = m.quoted?.key;
    if (!key?.id) return m.reply("❌ Balas pesan terjadwal yang dibuat bot.");
    if (typeof sock.unscheduleMessage !== "function") return m.reply("❌ API unschedule tidak tersedia.");
    await sock.unscheduleMessage(m.chat, { ...key, fromMe: true });
    return m.reply("✅ Pesan terjadwal dibatalkan.");
  }

  if (command === "waghistory") {
    if (!m.isGroup) return m.reply("❌ Hanya di grup.");
    if (!m.isOwner && !m.isAdmin) return m.reply("❌ Hanya owner/admin grup.");
    if (typeof sock.sendGroupHistory !== "function" || typeof sock.groupMetadata !== "function") {
      return m.reply("❌ API group history tidak tersedia.");
    }
    const messages = listRecentRawMessages(m.chat, 100);
    if (!messages.length) return m.reply("❌ Belum ada riwayat pesan yang tersimpan di sesi ini.");
    const meta = await sock.groupMetadata(m.chat);
    const receivers = (meta?.participants || []).map((p) => p.id || p.jid).filter(Boolean);
    const result = await sock.sendGroupHistory(m.chat, receivers, messages, { limit: 100 });
    return m.reply(`✅ Riwayat dibagikan: ${result?.sharedMessageKeys?.length ?? messages.length} pesan.`);
  }

  if (command === "wapollresult" || command === "waeventresult") {
    const stored = await storedQuoted(m, sock);
    if (!stored) return m.reply("❌ Pesan asli tidak ditemukan di store bot. Balas poll/event-nya langsung.");
    const meId = sock.user?.id;
    if (command === "wapollresult") {
      const votes = getAggregateVotesInPollMessage({ message: stored.message, pollUpdates: stored.pollUpdates || [] }, meId);
      const pollName =
        stored.message?.pollCreationMessage?.name ||
        stored.message?.pollCreationMessageV2?.name ||
        stored.message?.pollCreationMessageV3?.name ||
        stored.message?.pollCreationMessageV5?.name ||
        stored.message?.pollCreationMessageV6?.name ||
        "Poll";
      const lines = votes.map((v) => `• ${v.name}: ${v.voters.length}${v.voters.length ? ` (${numberList(v.voters)})` : ""}`);
      return m.reply(`📊 *${pollName}*\n\n${lines.join("\n")}`);
    }
    const responses = getAggregateResponsesInEventMessage({ eventResponses: stored.eventResponses || [] }, meId);
    const lines = responses.map(
      (r) => `• ${r.response}: ${r.responders.length}${r.responders.length ? ` (${numberList(r.responders)})` : ""}`,
    );
    return m.reply(`📅 *Respons Event*\n\n${lines.join("\n")}`);
  }

  if (command === "wacalllink") {
    if (!m.isOwner && !m.isAdmin) return m.reply("❌ Hanya owner/admin grup.");
    if (typeof sock.createCallLink !== "function") return m.reply("❌ API call link tidak tersedia.");
    const type = ["audio", "video"].includes(String(m.args?.[0] || "").toLowerCase())
      ? String(m.args[0]).toLowerCase()
      : "video";
    const link = await sock.createCallLink(type);
    return m.reply(link ? `📞 Call link (${type}): ${link}` : "❌ Call link tidak berhasil dibuat.");
  }

  const channelAction = String((m.args || [])[0] || "").toLowerCase();
  if (["create", "rename", "desc", "delete", "subs", "admins", "demote", "owner"].includes(channelAction)) {
    if (!m.isOwner) return m.reply("❌ Khusus owner bot.");
    const normUser = (v) => (/^\d+$/.test(v || "") ? `${v}@s.whatsapp.net` : v);
    const [, jid, ...rest] = m.args;
    if (channelAction === "create") {
      if (typeof sock.newsletterCreate !== "function") return m.reply("❌ API newsletter tidak tersedia.");
      const name = parts[0]?.replace(/^create\s+/i, "").trim();
      const description = parts.slice(1).join(" | ").trim() || undefined;
      if (!name) return usage(m);
      const created = await sock.newsletterCreate(name, description);
      return m.reply(`✅ Channel dibuat: ${created?.id || JSON.stringify(created)}`);
    }
    if (!jid?.endsWith("@newsletter")) return m.reply("❌ Target harus JID channel (@newsletter).");
    if (channelAction === "rename") {
      if (!rest.length || typeof sock.newsletterUpdateName !== "function") return usage(m);
      await sock.newsletterUpdateName(jid, rest.join(" "));
      return m.reply("✅ Nama channel diperbarui.");
    }
    if (channelAction === "desc") {
      if (!rest.length || typeof sock.newsletterUpdateDescription !== "function") return usage(m);
      await sock.newsletterUpdateDescription(jid, rest.join(" "));
      return m.reply("✅ Deskripsi channel diperbarui.");
    }
    if (channelAction === "subs") {
      const res = await sock.newsletterSubscribers(jid);
      return m.reply(`👥 Subscriber: ${res?.subscribers ?? JSON.stringify(res)}`);
    }
    if (channelAction === "admins") {
      const count = await sock.newsletterAdminCount(jid);
      return m.reply(`🛡️ Admin channel: ${count}`);
    }
    if (channelAction === "delete") {
      await sock.newsletterDelete(jid);
      return m.reply("✅ Channel dihapus.");
    }
    if (channelAction === "demote") {
      if (!rest[0]) return usage(m);
      await sock.newsletterDemote(jid, normUser(rest[0]));
      return m.reply("✅ Admin channel diturunkan.");
    }
    if (!rest[0]) return usage(m);
    await sock.newsletterChangeOwner(jid, normUser(rest[0]));
    return m.reply("✅ Owner channel dipindahkan.");
  }

  let [action = "info", target] = m.args || [];
  if (!["info", "follow", "unfollow"].includes(String(action).toLowerCase())) {
    target = action;
    action = "info";
  }
  action = String(action).toLowerCase();
  if (action === "info" && !target && !String(m.chat || "").endsWith("@newsletter")) return usage(m);
  const jid = target || m.chat;
  if (action === "follow" || action === "unfollow") {
    if (!jid.endsWith("@newsletter")) return m.reply("❌ Target harus JID channel (@newsletter).");
    const fn = action === "follow" ? sock.newsletterFollow : sock.newsletterUnfollow;
    if (typeof fn !== "function") return m.reply("❌ API newsletter tidak tersedia.");
    await fn.call(sock, jid);
    return m.reply(`✅ Channel ${action} berhasil.`);
  }
  if (typeof sock.newsletterMetadata !== "function") return m.reply("❌ API newsletter tidak tersedia.");
  const metadata = await sock.newsletterMetadata(/^\d+@newsletter$/.test(jid) ? "jid" : "invite", jid);
  return m.reply(metadata ? JSON.stringify(metadata, null, 2) : "❌ Channel tidak ditemukan.");
}

export { pluginConfig as config, handler };
