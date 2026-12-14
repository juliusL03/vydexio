# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller one-folder spec for the Vydexio media engine.

One-folder is deliberate: Tauri's `bundle.resources` can copy a directory into
the `.app`/install folder, while `externalBin` only accepts a single file. The
engine also re-executes itself for yt-dlp, so `sys.executable` must remain the
bundled executable — true for both one-folder and one-file, but one-folder
avoids per-launch extraction cost and temp-directory cleanup.
"""

import os

# `SPECPATH` is injected by PyInstaller.
ENGINE_ROOT = os.path.abspath(os.path.join(SPECPATH, ".."))  # noqa: F821
ENTRY_POINT = os.path.join(SPECPATH, "entrypoint.py")  # noqa: F821

# yt-dlp loads extractors dynamically, so PyInstaller cannot see them.
from PyInstaller.utils.hooks import collect_submodules  # noqa: E402

hidden_imports = collect_submodules("yt_dlp")

analysis = Analysis(  # noqa: F821
    [ENTRY_POINT],
    pathex=[ENGINE_ROOT],
    binaries=[],
    datas=[],
    hiddenimports=hidden_imports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=["tkinter", "pytest", "_pytest"],
    noarchive=False,
)

pyz = PYZ(analysis.pure)  # noqa: F821

executable = EXE(  # noqa: F821
    pyz,
    analysis.scripts,
    [],
    exclude_binaries=True,
    name="vydexio-engine",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)

collection = COLLECT(  # noqa: F821
    executable,
    analysis.binaries,
    analysis.datas,
    strip=False,
    upx=False,
    upx_exclude=[],
    name="vydexio-engine",
)
