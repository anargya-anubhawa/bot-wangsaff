#!/usr/bin/env bash
#
# VEA — terminal updater (bash wrapper)
#
# Runs the SAME update mechanism as the bot's `.update` command, straight from
# a Linux shell. All the logic lives in `update.js` (which reuses
# `lib/updater.js`): same repository config from `.env`, same baseline key in
# the database, same protected paths, same backups, same restart request to the
# running bot.
#
# Usage:
#   ./update.sh                check, then apply (asks for confirmation)
#   ./update.sh check          report new commits only (no writes)
#   ./update.sh dry            dry-run: show what WOULD be written
#   ./update.sh apply          apply without asking
#   ./update.sh <ref>          apply from a specific branch/tag/commit
#   ./update.sh check <ref>    report against a specific ref
#   ./update.sh status         show repo + baseline + connection info
#   ./update.sh logs           tail the update log
#   ./update.sh help           this help
#
# Flags are forwarded to update.js:
#   -y | --yes      never prompt (cron / CI friendly)
#   --restart       ask the RUNNING bot to restart after a successful apply
#   --no-restart    never restart (ignores UPDATE_AUTO_RESTART)
#   --json          machine-readable output (implies --yes)
#
# The script always runs from the bot directory (the folder this file lives
# in), so it works no matter where you call it from.
#
set -euo pipefail

# ── resolve the bot directory (the folder holding this script) ──────────────
SOURCE="${BASH_SOURCE[0]}"
while [ -L "$SOURCE" ]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ "$SOURCE" != /* ]] && SOURCE="$DIR/$SOURCE"
done
BOT_DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
cd "$BOT_DIR"

LOG_DIR="$BOT_DIR/storage/logs"
LOG_FILE="$LOG_DIR/update.log"

# ── colours (disabled when not a TTY or NO_COLOR is set) ────────────────────
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  C_RESET=$'\033[0m'; C_DIM=$'\033[2m'; C_BOLD=$'\033[1m'
  C_RED=$'\033[31m'; C_GREEN=$'\033[32m'; C_YELLOW=$'\033[33m'
  C_CYAN=$'\033[36m'; C_GRAY=$'\033[90m'
else
  C_RESET=""; C_DIM=""; C_BOLD=""
  C_RED=""; C_GREEN=""; C_YELLOW=""; C_CYAN=""; C_GRAY=""
fi

say()   { printf '%s\n' "$*"; }
info()  { printf '%s→%s %s\n' "$C_CYAN" "$C_RESET" "$*"; }
ok()    { printf '%s✔%s %s\n' "$C_GREEN" "$C_RESET" "$*"; }
warn()  { printf '%s!%s %s\n' "$C_YELLOW" "$C_RESET" "$*"; }
fail()  { printf '%s✘%s %s\n' "$C_RED" "$C_RESET" "$*" >&2; }

die() { fail "$*"; exit 1; }

# ── help ────────────────────────────────────────────────────────────────────
usage() {
  cat <<'EOF'
VEA — terminal updater

  ./update.sh                Periksa lalu terapkan update (minta konfirmasi)
  ./update.sh check          Laporkan commit baru saja, tanpa menulis apa pun
  ./update.sh dry            Dry run: tampilkan file yang AKAN ditulis
  ./update.sh apply          Terapkan tanpa konfirmasi
  ./update.sh <ref>          Terapkan dari branch/tag/commit tertentu
  ./update.sh check <ref>    Periksa terhadap ref tertentu
  ./update.sh status         Tampilkan repo, baseline, dan status bot
  ./update.sh logs           Lihat ekor log update terakhir
  ./update.sh help           Bantuan ini

Opsi (diteruskan ke update.js):
  -y, --yes      Jangan bertanya (cron/CI)
  --restart      Minta bot yang sedang berjalan untuk restart setelah update
  --no-restart   Jangan pernah restart (abaikan UPDATE_AUTO_RESTART)
  --json         Output JSON (otomatis --yes)

Konfigurasi ada di .env (sama seperti bot):
  GITHUB_REPO            owner/repo | owner/repo#branch | https://github.com/owner/repo
  GITHUB_BRANCH          branch/tag/sha (opsional)
  GITHUB_TOKEN           token untuk repo privat / rate limit
  UPDATE_AUTO_RESTART    true → restart otomatis setelah update

Contoh:
  ./update.sh check
  ./update.sh --yes
  ./update.sh apply --restart
  ./update.sh main
  ./update.sh check v1.2.0
EOF
}

# ── node check ───────────────────────────────────────────────────────────────
require_node() {
  if ! command -v node >/dev/null 2>&1; then
    if [ -s "$HOME/.nvm/nvm.sh" ]; then
      # shellcheck disable=SC1091
      . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
    fi
  fi
  command -v node >/dev/null 2>&1 || die "node tidak ditemukan di PATH. Install Node.js dulu."
  NODE_BIN="$(command -v node)"
  NODE_VER="$("$NODE_BIN" -v 2>/dev/null || echo '?')"
}

require_files() {
  [ -f "$BOT_DIR/update.js" ] || die "update.js tidak ditemukan di $BOT_DIR"
  [ -d "$BOT_DIR/node_modules" ] || warn "node_modules tidak ada — jalankan 'npm install' dulu bila error."
}

# ── update log ───────────────────────────────────────────────────────────────
run_logged() {
  mkdir -p "$LOG_DIR" 2>/dev/null || true
  local stamp
  stamp="$(date '+%Y-%m-%d %H:%M:%S')"
  {
    printf '\n===== %s | update.sh %s =====\n' "$stamp" "$*"
  } >>"$LOG_FILE" 2>/dev/null || true

  # Run update.js, tee the output to the log while keeping the real exit code.
  set +e
  "$NODE_BIN" "$BOT_DIR/update.js" "$@" 2>&1 | tee -a "$LOG_FILE"
  local code="${PIPESTATUS[0]}"
  set -e
  return "$code"
}

# ── status ───────────────────────────────────────────────────────────────────
cmd_status() {
  require_node
  info "Bot dir   : $BOT_DIR"
  info "Node      : $NODE_VER ($NODE_BIN)"
  info "update.js : $([ -f "$BOT_DIR/update.js" ] && echo ada || echo TIDAK ADA)"
  say ""

  # repository config from .env (never printed in full when it is a token)
  local repo branch auto
  repo="$(grep -E '^GITHUB_REPO=' .env 2>/dev/null | tail -1 | cut -d= -f2- || true)"
  branch="$(grep -E '^GITHUB_BRANCH=' .env 2>/dev/null | tail -1 | cut -d= -f2- || true)"
  auto="$(grep -E '^UPDATE_AUTO_RESTART=' .env 2>/dev/null | tail -1 | cut -d= -f2- || true)"
  info "GITHUB_REPO         : ${repo:-(kosong)}"
  info "GITHUB_BRANCH       : ${branch:-(default repo)}"
  info "UPDATE_AUTO_RESTART : ${auto:-false}"
  if grep -qE '^GITHUB_TOKEN=.+' .env 2>/dev/null; then
    info "GITHUB_TOKEN        : terisi (disembunyikan)"
  else
    warn "GITHUB_TOKEN        : kosong (rate limit lebih ketat)"
  fi
  say ""

  # baseline + last applied commit, read from the database the bot uses
  if [ -f "$BOT_DIR/database/main/settings.json" ]; then
    local base
    base="$("$NODE_BIN" -e '
      try {
        const s = require(process.argv[1]);
        process.stdout.write(s && s.updateCommit ? String(s.updateCommit) : "");
      } catch {}
    ' "$BOT_DIR/database/main/settings.json" 2>/dev/null || true)"
    info "Baseline (updateCommit): ${base:-belum tercatat}"
  else
    info "Baseline (updateCommit): (database belum ada)"
  fi
  say ""

  # is a bot running? (instance lock + control socket)
  if [ -f "$BOT_DIR/storage/vea.lock" ]; then
    local pid
    pid="$("$NODE_BIN" -e '
      try {
        const l = require(process.argv[1]);
        process.stdout.write(String(l.pid || l.ownerPid || ""));
      } catch {}
    ' "$BOT_DIR/storage/vea.lock" 2>/dev/null || true)"
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      ok "Bot berjalan (pid $pid) — restart bisa diminta lewat control socket."
    else
      warn "Lock ada tapi prosesnya sudah mati (pid ${pid:-?})."
    fi
  else
    info "Bot tidak terdeteksi berjalan (tidak ada storage/vea.lock)."
  fi

  if [ -f "$LOG_FILE" ]; then
    say ""
    info "Log terakhir: $LOG_FILE"
    tail -n 5 "$LOG_FILE" | sed "s/^/    ${C_GRAY}/;s/\$/${C_RESET}/"
  fi
}

# ── main ─────────────────────────────────────────────────────────────────────
main() {
  local action="${1:-}"
  case "$action" in
    help|-h|--help)
      usage
      exit 0
      ;;
    status)
      shift
      cmd_status "$@"
      exit 0
      ;;
    logs)
      [ -f "$LOG_FILE" ] || die "Belum ada log di $LOG_FILE"
      tail -n "${2:-60}" "$LOG_FILE"
      exit 0
      ;;
  esac

  require_node
  require_files

  say "${C_DIM}VEA — terminal updater${C_RESET}"
  say "${C_GRAY}dir : $BOT_DIR${C_RESET}"
  say "${C_GRAY}node: $NODE_VER${C_RESET}"
  say ""

  set +e
  run_logged "$@"
  local code=$?
  set -e

  if [ "$code" -eq 0 ]; then
    ok "Selesai."
  else
    fail "Update gagal (exit $code). Lihat $LOG_FILE"
  fi
  exit "$code"
}

main "$@"
