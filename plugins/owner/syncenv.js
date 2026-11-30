/**
 * VEA — /syncenv (owner only)
 *
 * Brings the live `.env` up to date with `.env.example` when the example has
 * gained new keys (e.g. after `.update`). It is deliberately one-way and
 * conservative:
 *
 *   • existing values are NEVER changed or removed — the user's `.env` wins
 *   • only keys MISSING from `.env` are appended, with their comment block
 *   • keys that live only in `.env` are left alone
 *
 * Usage:
 *   .syncenv            → show what would change, and apply it
 *   .syncenv check      → dry run: list new keys without writing anything
 *   .syncenv list       → list keys that exist only in `.env`
 *
 * A `.env.bak` backup is written before the first change.
 */
import {
  planEnvSync,
  syncEnv,
  defaultEnvPaths,
} from "../../lib/env-sync.js";

const pluginConfig = {
  name: "syncenv",
  alias: ["envsync", "syncconfig", "updateenv"],
  category: "owner",
  description: "Tambahkan key baru dari .env.example ke .env tanpa mengubah nilai lama",
  usage: ".syncenv [check|list]",
  examples: [".syncenv", ".syncenv check", ".syncenv list"],
  parameters: [
    { name: "check", description: "Dry run: tampilkan key baru tanpa mengubah .env" },
    { name: "list", description: "Tampilkan key yang hanya ada di .env (tidak akan dihapus)" },
  ],
  notes:
    "Nilainya TIDAK PERNAH diubah: key yang sudah ada di .env dibiarkan apa adanya, termasuk key yang tidak ada di .env.example. Hanya key BARU yang ditambahkan, beserta komentarnya. Backup .env.bak dibuat sebelum menulis. Perubahan butuh `.restart` untuk dipakai.",
  permission: "owner",
  cooldown: 10,
  isEnabled: true,
};

/** Render a `KEY=value` pair with the value hidden when it looks secret. */
function safePair(entry) {
  const value = String(entry.value ?? "");
  const secret = /(TOKEN|SECRET|PASSWORD|PASS|API_?KEY|PRIVATE_KEY|CREDENTIAL)/i.test(entry.key);
  if (!value) return `\`${entry.key}\` _(kosong)_`;
  if (secret) return `\`${entry.key}\` _(disembunyikan)_`;
  return `\`${entry.key}=${value}\``;
}

async function handler(m) {
  const prefix = m.prefix || ".";
  const sub = String(m.args[0] || "").toLowerCase();
  const { envPath, examplePath } = defaultEnvPaths();

  const plan = planEnvSync(envPath, examplePath);

  if (!plan.available) {
    return m.reply(
      `❌ *Sync .env* — \`.env.example\` tidak ditemukan.\n\n` +
        `> Pastikan bot dijalankan dari folder proyek (file contoh harus ada).`,
    );
  }

  /* ── list: keys that exist only in .env ── */
  if (sub === "list") {
    if (!plan.own.length) {
      return m.reply(`🧾 *Key khusus .env*\n\n> Tidak ada key tambahan di luar \`.env.example\`.`);
    }
    const lines = [`🧾 *Key khusus .env* (${plan.own.length})`, ``, `> Key ini tidak ada di example dan *tidak akan dihapus*:`];
    for (const key of plan.own.slice(0, 40)) lines.push(`> • \`${key}\``);
    if (plan.own.length > 40) lines.push(`> … +${plan.own.length - 40} lainnya`);
    return m.reply(lines.join("\n"));
  }

  /* ── check (dry run) or apply ── */
  const dryRun = sub === "check";
  const result = syncEnv(envPath, examplePath, { dryRun });
  const isNew = plan.missingEnv;

  if (!result.added.length) {
    return m.reply(
      `✅ *Sync .env* — sudah terbaru.\n\n` +
        `> Key terbaca : *${result.kept}*\n` +
        `> Key baru    : *0*\n` +
        (result.own.length ? `> Key khusus  : *${result.own.length}* (dibiarkan)` : ``) +
        `\n\n> Tidak ada yang diubah.`,
    );
  }

  const header = dryRun
    ? `🔍 *Sync .env* (dry run — tidak menulis)`
    : isNew
      ? `🆕 *Sync .env* — \`.env\` dibuat dari example`
      : `🔄 *Sync .env* — ${result.added.length} key baru ditambahkan`;

  const lines = [header, ``];
  lines.push(`> Key dipertahankan : *${result.kept}*`);
  lines.push(`> Key baru          : *${result.added.length}*`);
  if (result.own.length) lines.push(`> Key khusus        : *${result.own.length}* (dibiarkan)`);

  lines.push(``, `*Key baru:*`);
  for (const item of plan.added.slice(0, 25)) {
    lines.push(`> ${safePair({ key: item.key, value: item.value })}`);
  }
  if (plan.added.length > 25) lines.push(`> … +${plan.added.length - 25} lainnya`);

  if (dryRun) {
    lines.push(``, `> Jalankan \`${prefix}syncenv\` untuk menerapkan.`);
  } else {
    if (result.backup) lines.push(``, `> 💾 Backup: \`.env.bak\``);
    lines.push(``, `> Nilai yang sudah ada *tidak diubah*. Restart bot dengan \`${prefix}restart\` agar berlaku.`);
  }

  await m.reply(lines.join("\n"));
}

export { pluginConfig as config, handler };
