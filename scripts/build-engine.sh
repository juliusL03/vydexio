#!/usr/bin/env bash
# Builds the Python engine and stages it at src-tauri/engine-dist/vydexio-engine.
#
# Requires PyInstaller and yt-dlp in the engine virtualenv:
#   uv venv --python 3.12 engine/.venv
#   uv pip install --python engine/.venv/bin/python -r engine/requirements.lock
#
# Windows CI calls `python engine/build/build.py` directly (see .github/workflows/ci.yml).
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

python="${PYTHON:-engine/.venv/bin/python}"

if [[ ! -x "$python" ]]; then
  echo "build-engine: $python is missing; create the virtualenv first (see header)." >&2
  exit 1
fi

if ! "$python" -c 'import PyInstaller' >/dev/null 2>&1; then
  echo "build-engine: PyInstaller is not installed in $python." >&2
  echo "  $python -m pip install -r engine/requirements.lock" >&2
  exit 1
fi

exec "$python" engine/build/build.py "$@"
