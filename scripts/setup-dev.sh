#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Vydexio — development environment check (Sprint 0 gate)
#
#   ./scripts/setup-dev.sh            human-readable table
#   ./scripts/setup-dev.sh --json     machine-readable
#
# Exit codes: 0 = ready to build, 1 = at least one FAIL.
#
# Deliberately check-only: it never installs anything. Missing tools print the
# exact command that fixes them, so the runbook and the check cannot drift.
#
# Note (ADR-011): full Xcode is NOT required. Command Line Tools ship the macOS
# SDK, codesign, notarytool, stapler and hdiutil.
# ---------------------------------------------------------------------------
set -uo pipefail

# Make the script independent of interactive-shell init (fnm, rustup).
export PATH="$HOME/.cargo/bin:$HOME/.local/share/fnm:/opt/homebrew/bin:/opt/homebrew/sbin:$PATH"
if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env --shell bash 2>/dev/null)" || true
fi

JSON=0
[ "${1:-}" = "--json" ] && JSON=1

PASS=0
WARN=0
FAIL=0
ROWS=()

add() { # status|name|detail
  ROWS+=("$1|$2|$3")
  case "$1" in
    OK)      PASS=$((PASS + 1)) ;;
    WARN)    WARN=$((WARN + 1)) ;;
    FAIL)    FAIL=$((FAIL + 1)) ;;
  esac
}

first_line() { "$@" 2>&1 | head -1 | cut -c1-64; }

# ver_ge NEEDED ACTUAL  -> true when ACTUAL >= NEEDED (semver-ish, sort -V)
ver_ge() { [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | head -1)" = "$1" ]; }

have() { command -v "$1" >/dev/null 2>&1; }

# --- Versioned tools -------------------------------------------------------
check_tool() { # name binary minver hint
  local name=$1 bin=$2 min=$3 hint=$4
  if ! have "$bin"; then
    add FAIL "$name" "missing — $hint"
    return
  fi
  local raw ver
  raw=$(first_line "$bin" --version)
  ver=$(printf '%s' "$raw" | grep -oE '[0-9]+(\.[0-9]+)+' | head -1)
  if [ -n "$min" ] && [ -n "$ver" ] && ! ver_ge "$min" "$ver"; then
    add WARN "$name" "$raw (needs >= $min)"
  else
    add OK "$name" "$raw"
  fi
}

check_tool "Rust"        rustc      1.77.2 "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y"
check_tool "Cargo"       cargo      1.77.2 "installed with rustup above"
check_tool "rustup"      rustup     ""     "installed with rustup above"
check_tool "pnpm"        pnpm       9.0.0  "corepack enable && corepack prepare pnpm@latest --activate"
check_tool "python3.12"  python3.12 3.12.0 "brew install python@3.12"
check_tool "FFmpeg"      ffmpeg     ""     "brew install ffmpeg"
check_tool "ffprobe"     ffprobe    ""     "brew install ffmpeg"
check_tool "git"         git        2.30.0 "xcode-select --install"

# --- Node: must be the LTS line, not whatever is on PATH -------------------
if ! have node; then
  add FAIL "Node" "missing — brew install fnm && fnm install 24"
else
  node_raw=$(node --version 2>&1 | head -1)
  node_major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
  if [ "$node_major" = "24" ]; then
    add OK "Node" "$node_raw (LTS)"
  else
    add FAIL "Node" "$node_raw — expected 24.x. Run: fnm use (reads .node-version)"
  fi
fi

# --- Native toolchain (macOS only) -----------------------------------------
if [ "$(uname -s)" = "Darwin" ]; then
  if xcrun --show-sdk-path >/dev/null 2>&1; then
    sdk=$(xcrun --show-sdk-path 2>/dev/null)
    sdkver=$(xcrun --show-sdk-version 2>/dev/null || echo "?")
    add OK "macOS SDK" "$sdkver"
  else
    add FAIL "macOS SDK" "missing — xcode-select --install"
  fi

  for t in codesign hdiutil; do
    if have "$t"; then add OK "$t" "$(command -v "$t")"; else add FAIL "$t" "missing"; fi
  done

  if xcrun -f notarytool >/dev/null 2>&1; then
    add OK "notarytool" "available (unused — ADR-011)"
  else
    add WARN "notarytool" "absent — only needed if signing is ever enabled"
  fi

  # `xcodebuild` exists as a Command Line Tools shim that errors out, so test the
  # command itself rather than presence on PATH.
  if xcodebuild -version >/dev/null 2>&1; then
    add OK "Xcode" "$(first_line xcodebuild -version)"
  else
    add SKIP "Xcode" "not installed — not required (ADR-011)"
  fi
fi

# --- Output ----------------------------------------------------------------
if [ "$JSON" = "1" ]; then
  printf '{"pass":%d,"warn":%d,"fail":%d,"checks":[' "$PASS" "$WARN" "$FAIL"
  sep=""
  for r in "${ROWS[@]}"; do
    IFS='|' read -r status name detail <<<"$r"
    printf '%s{"status":"%s","name":"%s","detail":"%s"}' \
      "$sep" "$status" "$name" "${detail//\"/\\\"}"
    sep=","
  done
  printf ']}\n'
else
  printf '\n  %-6s %-12s %s\n' "STATUS" "TOOL" "DETAIL"
  printf '  %-6s %-12s %s\n' "------" "------------" "----------------------------------------"
  for r in "${ROWS[@]}"; do
    IFS='|' read -r status name detail <<<"$r"
    printf '  %-6s %-12s %s\n' "$status" "$name" "$detail"
  done
  printf '\n  %d ok · %d warn · %d fail\n\n' "$PASS" "$WARN" "$FAIL"
fi

[ "$FAIL" -eq 0 ] || exit 1
exit 0
