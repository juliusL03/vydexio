"""Builds the engine with PyInstaller and stages it for Tauri bundling.

Runs on macOS and Windows. The output is a one-folder app at
``src-tauri/engine-dist/vydexio-engine`` which `tauri.conf.json` copies into the
bundle as ``engine/``. A smoke handshake runs against the built executable so a
broken artifact fails the build instead of the first user download.
"""

from __future__ import annotations

import json
import os
import queue
import shutil
import subprocess
import sys
import threading
from pathlib import Path

BUILD_DIR = Path(__file__).resolve().parent
ENGINE_DIR = BUILD_DIR.parent
PROJECT_ROOT = ENGINE_DIR.parent
SPEC = BUILD_DIR / "pyinstaller.spec"
DIST_DIR = BUILD_DIR / "dist"
WORK_DIR = BUILD_DIR / "work"
STAGED = PROJECT_ROOT / "src-tauri" / "engine-dist" / "vydexio-engine"
EXECUTABLE = "vydexio-engine.exe" if os.name == "nt" else "vydexio-engine"


def main() -> int:
    _remove(STAGED)
    _remove(DIST_DIR)
    _remove(WORK_DIR)

    subprocess.run(
        [
            sys.executable,
            "-m",
            "PyInstaller",
            "--noconfirm",
            "--clean",
            "--log-level",
            "WARN",
            "--distpath",
            str(DIST_DIR),
            "--workpath",
            str(WORK_DIR),
            str(SPEC),
        ],
        check=True,
        cwd=str(ENGINE_DIR),
    )

    produced = DIST_DIR / "vydexio-engine"
    executable = produced / EXECUTABLE
    if not executable.is_file():
        print(f"build: missing executable at {executable}", file=sys.stderr)
        return 1

    STAGED.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(produced, STAGED)

    staged_executable = STAGED / EXECUTABLE
    size = sum(item.stat().st_size for item in STAGED.rglob("*") if item.is_file())
    print(f"build: staged {STAGED} ({size / (1024 * 1024):.1f} MiB)")

    if not smoke_test(staged_executable):
        return 1
    print("build: handshake smoke test passed")
    return 0


def smoke_test(executable: Path) -> bool:
    token = os.urandom(32).hex()
    environment = {
        **os.environ,
        "VYDEXIO_ENGINE_TOKEN": token,
        "VYDEXIO_PROTOCOL": "1",
    }
    process = subprocess.Popen(
        [str(executable)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
        env=environment,
        cwd=str(executable.parent),
    )

    lines: queue.Queue[str | None] = queue.Queue()

    def pump() -> None:
        assert process.stdout is not None
        for line in process.stdout:
            lines.put(line)
        lines.put(None)

    threading.Thread(target=pump, daemon=True).start()

    try:
        raw = lines.get(timeout=15)
    except queue.Empty:
        print("build: engine did not answer the handshake in 15 s", file=sys.stderr)
        process.kill()
        return False

    if raw is None:
        print("build: engine exited before the handshake", file=sys.stderr)
        return False

    try:
        frame = json.loads(raw)
    except json.JSONDecodeError:
        print(f"build: unreadable handshake frame: {raw!r}", file=sys.stderr)
        process.kill()
        return False

    params = frame.get("params") or {}
    if frame.get("method") != "ready" or params.get("token") != token:
        print(f"build: bad handshake frame: {raw!r}", file=sys.stderr)
        process.kill()
        return False
    if params.get("protocol") != 1:
        print(f"build: wrong protocol in handshake: {raw!r}", file=sys.stderr)
        process.kill()
        return False

    assert process.stdin is not None
    process.stdin.write(
        json.dumps({"jsonrpc": "2.0", "id": "smoke", "method": "shutdown", "params": {}})
        + "\n"
    )
    process.stdin.flush()
    process.stdin.close()

    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        print("build: engine ignored shutdown", file=sys.stderr)
        process.kill()
        return False

    if process.returncode != 0:
        print(
            f"build: engine exited with {process.returncode} after shutdown",
            file=sys.stderr,
        )
        return False
    return True


def _remove(path: Path) -> None:
    if path.is_dir():
        shutil.rmtree(path)
    elif path.exists():
        path.unlink()


if __name__ == "__main__":
    raise SystemExit(main())
