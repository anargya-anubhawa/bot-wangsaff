/**
 * VEA — terminal updater
 *
 * Runs the SAME update mechanism the `.update` command uses (`lib/updater.js`),
 * but straight from the VPS shell — no WhatsApp, no bot process required:
 *
 *   node update.js              → check, then apply if there is something new
 *   node update.js check        → report new commits only (no writes)
 *   node update.js dry          → show what WOULD be written, write nothing
 *   node update.js apply        → apply without asking for confirmation
 *   node update.js <ref>        → apply from a specific branch/tag/commit
 *   node update.js check <ref>  → report against a specific ref
 *   node update.js help         → usage card
 *
 * Options:
 *   --yes, -y      never prompt (for cron / CI)
 *   --restart      ask the RUNNING bot to restart after a successful apply
 *   --no-restart   never restart, even with UPDATE_AUTO_RESTART=true
 *   --json         machine-readable output (implies --yes)
 *
 * Everything the bot's `.update` does is reused verbatim:
 *   • the repository comes from `GITHUB_REPO` / `GITHUB_BRANCH` / `GITHUB_TOKEN`
 *     in `.env` (loaded exactly like `index.js` does),
 *   • the applied baseline is stored in the same database key (`updateCommit`),
 *   • the tarball is overlaid with the same protections (`PROTECTED_ROOTS`,
 *     `.env`), and every overwritten file is backed up under
 *     `storage/backups/update-<timestamp>/`,
 *   • `UPDATE_AUTO_RESTART=true` is honoured.
 *
 * The restart itself is delegated to the running bot over its local control
 * socket (`lib/control-utils.js` → `controlPath()`), so a supervised bot is
 * relaunched in place instead of being killed. When no bot is running the
 * script simply reports that a manual start is needed.
 */
import "./lib/env.js";
import fs from "fs";
import path from "path";
import net from "net";
import config from "./config.js";
import { logger } from "./lib/logger.js";
import {
  isConfigured,
  checkForUpdates,
  applyUpdate,
  getBaseline,
  getRepoLabel,
  NOT_CONFIGURED_MESSAGE,
  UpdateError,
  MAX_COMMIT_DETAIL,
} from "./lib/updater.js";
import { controlPath } from "./lib/control-utils.js";
import { initDatabase } from "./lib/database.js";

/* ───────────────────────────── argument parsing ───────────────────────────── */

const HELP = `VEA — terminal updater (mekanisme sama dengan .update di bot)

Penggunaan:
  node update.js                Periksa lalu terapkan update (default)
  node update.js check          Laporkan commit baru, tanpa menulis apa pun
  node update.js dry            Tampilkan file yang AKAN ditulis (dry run)
  node update.js apply          Terapkan tanpa konfirmasi
  node update.js <ref>          Terapkan dari branch/tag/commit tertentu
  node update.js check <ref>    Periksa terhadap ref tertentu
  node update.js help           Tampilkan bantuan ini

Opsi:
  -y, --yes        Jangan bertanya (cocok untuk cron/CI)
  --restart        Minta bot yang sedang berjalan untuk restart setelah update
  --no-restart     Jangan pernah restart (abaikan UPDATE_AUTO_RESTART)
  --json           Output JSON (otomatis --yes)

Konfigurasi (dari .env, sama seperti bot):
  GITHUB_REPO      owner/repo | owner/repo#branch | https://github.com/owner/repo
  GITHUB_BRANCH    branch/tag/sha (opsional)
  GITHUB_TOKEN     token untuk repo privat / rate limit
  UPDATE_AUTO_RESTART=true  → restart otomatis setelah update
`;

function parseArgs(argv) {
  const options = {
    action: "update", // update | check | dry | apply | help
    ref: "",
    yes: false,
    json: false,
    restart: null, // null = ikuti UPDATE_AUTO_RESTART
  };

  const positional = [];
  for (const arg of argv) {
    if (arg === "-y" || arg === "--yes") options.yes = true;
    else if (arg === "--json") {
      options.json = true;
      options.yes = true;
    } else if (arg === "--restart") options.restart = true;
    else if (arg === "--no-restart") options.restart = false;
    else if (arg === "-h" || arg === "--help") options.action = "help";
    else if (arg.startsWith("-")) {
      throw new Error(`opsi tidak dikenal: ${arg}`);
    } else positional.push(arg);
  }

  const first = (positional[0] || "").toLowerCase();
  if (first === "help" || first === "bantuan" || first === "usage") {
    options.action = "help";
  } else if (first === "check" || first === "cek" || first === "status") {
    options.action = "check";
    options.ref = positional[1] || "";
  } else if (first === "dry" || first === "dryrun" || first === "dry-run") {
    options.action = "dry";
    options.ref = positional[1] || "";
  } else if (first === "apply" || first === "now" || first === "run") {
    options.action = "apply";
    options.ref = positional[1] || "";
  } else if (positional.length) {
    options.ref = positional[0];
  }

  return options;
}

/* ───────────────────────────── small console helpers ───────────────────────────── */

const out = (line = "") => process.stdout.write(`${line}\n`);
const rule = () => out("─".repeat(64));

function shortSha(sha) {
  return String(sha || "").slice(0, 7);
}

function firstLine(message) {
  return String(message || "").split("\n")[0].trim();
}

function ask(question) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) return resolve(false);
    process.stdout.write(`${question} [y/N] `);
    process.stdin.setEncoding("utf8");
    const onData = (chunk) => {
      process.stdin.removeListener("data", onData);
      process.stdin.pause();
      const answer = String(chunk || "").trim().toLowerCase();
      resolve(answer === "y" || answer === "ya" || answer === "yes");
    };
    process.stdin.resume();
    process.stdin.once("data", onData);
  });
}

/* ───────────────────────────── reporting ───────────────────────────── */

const STATUS_LETTER = { added: "A", removed: "D", modified: "M", renamed: "R", copied: "C", changed: "M" };

function statusLetter(status) {
  return STATUS_LETTER[String(status || "").toLowerCase()] || "?";
}

function printHeader(report) {
  out("");
  out(`📦  REPO      : ${report.repo}`);
  out(`    REMOTE    : ${shortSha(report.head?.sha)} — ${firstLine(report.head?.commit?.message) || "-"}`);
  out(`    LOKAL     : ${report.baseline ? shortSha(report.baseline) : "(belum tercatat)"}`);
  out("");
}

function printCommit(commit, index) {
  out(`╭─〔 ${index}. ${shortSha(commit.sha)} 〕`);
  const who = [commit.author, commit.date ? new Date(commit.date).toISOString().slice(0, 10) : null]
    .filter(Boolean)
    .join(" · ");
  if (who) out(`┃ ✍️  ${who}`);
  if (commit.message) out(`┃ 💬  ${commit.message}`);
  const body = String(commit.comment || "")
    .split("\n")
    .slice(1)
    .map((l) => l.trim())
    .filter(Boolean);
  if (body.length) out(`┃ 📝  ${body.join(" ")}`);
  const files = commit.files || [];
  if (files.length) {
    out(`┃ 📂  Files (${files.length}):`);
    for (const f of files.slice(0, 10)) {
      out(`┃   › ${statusLetter(f.status)} ${f.filename} (+${f.additions} -${f.deletions})`);
    }
    if (files.length > 10) out(`┃   › … +${files.length - 10} file lainnya`);
  }
  out("╰─⬣");
}

function printCheck(report) {
  printHeader(report);

  if (report.status === "up-to-date") {
    out("✅  Sudah versi terbaru — tidak ada yang perlu diterapkan.");
    return;
  }

  if (report.status === "no-baseline") {
    out("ℹ️   Belum ada baseline lokal.");
    out(`    Commit terbaru: ${shortSha(report.head?.sha)} — ${firstLine(report.head?.commit?.message) || "-"}`);
    out("    Jalankan `node update.js` untuk menyamakan & mencatat baseline.");
    return;
  }

  out(`🆕  ${report.totalCommits} commit baru · ${report.totalFiles} file berubah`);
  if (report.totalCommits > MAX_COMMIT_DETAIL) {
    out(`    (menampilkan ${MAX_COMMIT_DETAIL} terbaru)`);
  }
  out("");
  (report.commits || []).forEach((c, i) => {
    printCommit(c, i + 1);
    out("");
  });
}

function printApply(report, options) {
  out("");
  out("✅  UPDATE SELESAI");
  rule();
  out(`    Repo      : ${report.repo}`);
  out(`    Commit    : ${shortSha(report.head?.sha)} — ${firstLine(report.head?.commit?.message) || "-"}`);
  out(`    Ditulis   : ${report.applied} file`);
  if (report.skipped?.length) out(`    Dilewati  : ${report.skipped.length} file (dilindungi)`);
  if (report.backupDir) out(`    Backup    : ${report.backupDir.replace(/\\/g, "/")}`);
  rule();

  if (options.dry) {
    out("");
    out("🔍  DRY RUN — tidak ada file yang ditulis.");
    if (report.files?.length) {
      out("");
      out("File yang AKAN ditulis:");
      for (const f of report.files.slice(0, 40)) out(`    › ${f}`);
      if (report.files.length > 40) out(`    › … +${report.files.length - 40} file lainnya`);
    }
  }
}

/* ───────────────────────────── restart via control socket ───────────────────────────── */

/**
 * Ask the RUNNING bot to restart over its local control socket.
 *
 * The bot owns the lifecycle (built-in supervisor, pm2, systemd, node --watch),
 * so asking it to restart is the only way to relaunch it in place. Returns
 * `true` when the request was acknowledged, `false` when no bot is listening.
 */
function requestBotRestart(timeoutMs = 5000) {
  return new Promise((resolve) => {
    const socketPath = controlPath();
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      try {
        socket.destroy();
      } catch {
        /* ignore */
      }
      resolve(value);
    };

    const socket = net.createConnection(socketPath);
    const timer = setTimeout(() => done(false), timeoutMs);

    socket.on("connect", () => {
      try {
        socket.write(`${JSON.stringify({ id: 1, type: "restart" })}\n`);
      } catch {
        /* ignore */
      }
    });
    socket.setEncoding("utf8");
    socket.on("data", (chunk) => {
      if (String(chunk).includes('"ok":true')) {
        clearTimeout(timer);
        done(true);
      }
    });
    socket.on("error", () => {
      clearTimeout(timer);
      done(false);
    });
    socket.on("close", () => {
      clearTimeout(timer);
      done(false);
    });
  });
}

/* ───────────────────────────── main ───────────────────────────── */

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.action === "help") {
    out(HELP);
    return 0;
  }

  if (!isConfigured()) {
    out(NOT_CONFIGURED_MESSAGE.replace(/\*/g, ""));
    return 1;
  }

  /* The baseline lives in the same database the bot uses. */
  await initDatabase(config.database?.path || "./database/main");

  out("");
  out("VEA — terminal updater");
  out(`Repo   : ${getRepoLabel(options.ref)}`);
  out(`Baseline: ${getBaseline() ? shortSha(getBaseline()) : "(belum tercatat)"}`);
  rule();

  /* ── check ── */
  if (options.action === "check") {
    const report = await checkForUpdates({ ref: options.ref });
    if (options.json) {
      out(JSON.stringify(report, null, 2));
      return 0;
    }
    printCheck(report);
    return 0;
  }

  /* ── dry run ── */
  if (options.action === "dry") {
    const report = await applyUpdate({ ref: options.ref, dryRun: true });
    if (options.json) {
      out(JSON.stringify(report, null, 2));
      return 0;
    }
    if (report.status === "up-to-date") {
      out("✅  Sudah versi terbaru — tidak ada yang perlu diterapkan.");
      return 0;
    }
    printApply(report, { dry: true });
    return 0;
  }

  /* ── apply (default) ── */
  const check = await checkForUpdates({ ref: options.ref });
  if (check.status === "up-to-date") {
    if (options.json) {
      out(JSON.stringify({ status: "up-to-date", repo: check.repo, head: check.head }, null, 2));
      return 0;
    }
    printCheck(check);
    return 0;
  }

  if (!options.json) {
    printCheck(check);
    rule();
  }

  if (!options.yes && !options.json) {
    const ok = await ask("Terapkan update sekarang?");
    if (!ok) {
      out("Dibatalkan — tidak ada yang diubah.");
      return 0;
    }
  }

  const report = await applyUpdate({ ref: options.ref });

  if (options.json) {
    out(JSON.stringify(report, null, 2));
  } else {
    printApply(report, { dry: false });
  }

  if (report.status !== "updated") return 0;

  /* ── restart ── */
  const wantRestart = options.restart ?? config.update?.autoRestart === true;
  if (!wantRestart) {
    out("");
    out("ℹ️   Restart manual: hentikan lalu jalankan ulang bot (`npm start`).");
    return 0;
  }

  out("");
  out("♻️   Meminta bot yang berjalan untuk restart…");
  const restarted = await requestBotRestart();
  if (restarted) {
    out("✅  Permintaan restart terkirim — bot akan relaunch dengan kode terbaru.");
  } else {
    out("⚠️   Tidak ada bot yang berjalan (control socket tidak menjawab).");
    out("    Jalankan `npm start` untuk memakai kode terbaru.");
  }
  return 0;
}

main()
  .then((code) => process.exit(code ?? 0))
  .catch((error) => {
    if (error instanceof UpdateError) {
      out("");
      out(error.message);
      process.exit(1);
    }
    logger.error(`update gagal: ${error?.message || error}`);
    if (process.env.NODE_ENV === "development" && error?.stack) console.error(error.stack);
    process.exit(1);
  });
