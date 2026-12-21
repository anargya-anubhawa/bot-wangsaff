/**
 * Persistent Baileys `CacheStore` for native scheduled messages.
 *
 * Baileys keeps pending scheduled messages / reveal-key mappings in
 * `scheduledMessageCache`. Its default is in-memory, so a restart can orphan
 * a scheduled message sent from the phone before its reveal key arrives.
 * Values stored there are JSON-serializable (keys, base64 strings, numbers),
 * so a small atomic JSON file is enough. Volume is tiny (scheduled messages
 * only), so rewriting the whole file per mutation is acceptable here.
 */
import fs from "fs";
import path from "path";

const MAX_ENTRIES = 1000;

export function scheduledCachePath() {
  return path.join(process.cwd(), "storage", "cache", "scheduled-messages.json");
}

export function createScheduledMessageCache(filePath = scheduledCachePath()) {
  let data = new Map();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) data = new Map(Object.entries(parsed));
    }
  } catch {
    data = new Map();
  }

  function save() {
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      const tmp = `${filePath}.tmp-${process.pid}`;
      fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(data)), "utf8");
      fs.renameSync(tmp, filePath);
    } catch {
      /* cache persistence is best-effort; in-memory behavior still works */
    }
  }

  function prune() {
    while (data.size > MAX_ENTRIES) data.delete(data.keys().next().value);
  }

  return {
    get(key) {
      return data.get(key);
    },
    set(key, value) {
      data.set(key, value);
      prune();
      save();
      return true;
    },
    del(key) {
      const existed = data.delete(key);
      if (existed) save();
      return existed;
    },
    flushAll() {
      data.clear();
      save();
    },
    close() {
      save();
    },
  };
}
