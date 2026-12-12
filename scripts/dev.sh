#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Vydexio — run the app for manual testing
#
#   ./scripts/dev.sh                desktop app (Tauri 2 window + Vite HMR)
#   ./scripts/dev.sh --web          browser only at http://localhost:1420
#   ./scripts/dev.sh --web --open   ...and open the default browser
#   ./scripts/dev.sh -- --no-watch  extra flags go to `tauri dev` (or `vite`)
#   ./scripts/dev.sh --help         this text
#
# Installs missing JS dependencies, then hands the terminal to the dev server.
# It never installs Rust, Homebrew packages or signing material; run
# ./scripts/setup-dev.sh first if a tool is missing. Ctrl-C stops everything.
# ---------------------------------------------------------------------------
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$ROOT"

MODE=desktop
OPEN=0
PASSTHRU=()

while [ $# -gt 0 ]; do
  case "$1" in
    --web) MODE=web ;;
    --desktop) MODE=desktop ;;
    --open) OPEN=1 ;;
    -h | --help)
      sed -n '3,13p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    --)
      shift
      PASSTHRU=("$@")
      break
      ;;
    *) PASSTHRU+=("$1") ;;
  esac
  shift
done

fail() {
  printf '\n  FAIL  %s\n\n' "$1" >&2
  exit 1
}

# --- Preflight -------------------------------------------------------------
command -v pnpm >/dev/null 2>&1 ||
  fail "pnpm not found — run ./scripts/setup-dev.sh"

if [ ! -d node_modules ]; then
  printf '  ..    installing JS dependencies (first run)\n'
  pnpm install
fi

if [ "$MODE" = desktop ]; then
  command -v cargo >/dev/null 2>&1 ||
    fail "cargo not found — run ./scripts/setup-dev.sh"
fi

# Vite runs with strictPort, so a stale 1420 either blocks startup or serves a
# previous build. Name the process instead of letting Vite fail cryptically.
BUSY=$(lsof -ti tcp:1420 2>/dev/null | head -1 || true)
if [ -n "${BUSY:-}" ]; then
  fail "port 1420 is busy (pid $BUSY) — stop it, then rerun"
fi

# --- Banner ----------------------------------------------------------------
printf '\n  Vydexio — manual test run\n'
printf '  %-8s %s\n' "mode" \
  "$([ "$MODE" = desktop ] && echo "desktop window (Tauri 2, native chrome)" || echo "browser only (vite, http://localhost:1420)")"
printf '  %-8s %s\n' "routes" \
  "#/  #/new-download  #/queue  #/history  #/library  #/settings  #/account"
printf '  %-8s %s\n' "gallery" "#/dev/components (development only)"
printf '  %-8s %s\n' "try" "Tab + Arrow keys in the sidebar, Space opens a row"
printf '  %-8s %s\n' "next" "overlays/menus/toasts are in #/dev/components; page bodies stay placeholders"
printf '  %-8s %s\n\n' "stop" "Ctrl-C"

# --- Run -------------------------------------------------------------------
if [ "$MODE" = web ]; then
  [ "$OPEN" = 1 ] && { open "http://localhost:1420/" 2>/dev/null || true; }
  exec pnpm dev ${PASSTHRU[@]+"${PASSTHRU[@]}"}
fi

exec pnpm tauri dev ${PASSTHRU[@]+"${PASSTHRU[@]}"}
