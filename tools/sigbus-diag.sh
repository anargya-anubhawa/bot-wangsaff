#!/usr/bin/env bash
#
# VEA — SIGBUS diagnostic
#
# The built-in supervisor reports `bot stopped (signal SIGBUS) — restarting in
# 1s`. SIGBUS is a NATIVE fault: the process touched a memory-mapped page that
# could not be resolved (a file was truncated under an mmap, a mapped region
# was invalid, or the kernel could not fault a page in because there was no
# free memory). A normal JS stack trace never shows it, so this script captures
# the evidence that tells us WHERE it happens:
#
#   • gdb: run the worker under gdb and print the faulting native stack.
#   • no gdb: enable a core dump and tell you how to read it.
#   • in both cases: print the memory situation and the recent kernel log, so
#     we can tell a "file was truncated under the mmap" SIGBUS from an
#     "out of memory / overcommit" SIGBUS (the two most common causes).
#
# Run it from the bot directory on the VPS (the same folder as `npm start`):
#
#     bash tools/sigbus-diag.sh
#
# It boots the bot exactly the way `npm start` does, so the menu may appear.
# Let it run until the crash report is printed, then paste the output back.
#
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

say() { printf '\n\033[1;36m── %s\033[0m\n' "$*"; }

say "environment"
node -v
uname -a
free -h 2>/dev/null || grep -E 'MemTotal|MemAvailable|SwapTotal|SwapFree' /proc/meminfo
echo "core_pattern     : $(cat /proc/sys/kernel/core_pattern 2>/dev/null)"
echo "overcommit_memory: $(cat /proc/sys/vm/overcommit_memory 2>/dev/null) (0=heuristic 1=always 2=never)"
echo "max_map_count    : $(cat /proc/sys/vm/max_map_count 2>/dev/null)"
echo "cwd              : $(pwd)"
echo
echo "session folders:"
ls -ld session storage/session 2>/dev/null | sed 's/^/  /'
echo "  storage/session file count: $(ls storage/session 2>/dev/null | wc -l)"
echo "  creds.json present       : $([ -f storage/session/creds.json ] && echo yes || echo no)"

# The worker must run exactly like the supervisor starts it, or the crash may
# not reproduce. Mirror lib/supervisor.js's workerEnv().
export VEA_SUPERVISED=1
export VEA_RELAUNCHED=1
export NO_CONSOLE=1

# Show the kernel log line for a service crash (segfault/bus-error) if the user
# can read dmesg, so the faulting address is available even without gdb.
show_dmesg_hint() {
  say "kernel log (last SIGBUS/segfault line, if readable)"
  (dmesg -T 2>/dev/null | tail -40 | grep -iE 'bus error|segfault|vea|node' ) || \
    echo "  (dmesg not readable without sudo — run: sudo dmesg | tail -30)"
}

GDB="$(command -v gdb || true)"
if [ -n "$GDB" ]; then
  say "running under gdb (captures the native SIGBUS stack)"
  cat > /tmp/vea-gdb.cmd <<'GDBEOF'
set pagination off
set print thread-events off
handle SIGBUS stop print nopass
handle SIGSEGV stop print
run
echo \n=== SIGBUS / SIGSEGV received ===\n
bt
echo \n=== all threads ===\n
thread apply all bt 12
echo \n=== faulting address / instruction ===\n
info registers rip
x/i $rip
echo \n=== memory maps (note any 'deleted' file or a truncated mapping) ===\n
info proc mappings
quit
GDBEOF
  timeout 900 "$GDB" -q -batch -x /tmp/vea-gdb.cmd --args node index.js 2>&1 | tee /tmp/vea-gdb.out
  say "gdb output saved to /tmp/vea-gdb.out"
else
  say "gdb not found — falling back to a core dump"
  echo "install gdb for the best report (apt install gdb / dnf install gdb)."
  ulimit -c unlimited
  timeout 900 node index.js
  say "core files left behind:"
  ls -la core* 2>/dev/null || echo "  (none — check core_pattern: $(cat /proc/sys/kernel/core_pattern 2>/dev/null))"
  echo "if the core went to systemd-coredump, run:"
  echo "  coredumpctl list node"
  echo "  coredumpctl info <PID>"
  echo "  coredumpctl dump <PID> > /tmp/vea.core"
  echo "  gdb \$(command -v node) /tmp/vea.core -ex 'bt' -ex quit"
fi

show_dmesg_hint

say "done — paste the output above back for analysis"
