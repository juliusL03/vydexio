"""yt-dlp child-process entry point.

The engine never imports yt-dlp into its protocol process for downloading.
Instead it re-executes itself with ``--yt-dlp``, which runs yt-dlp's CLI in a
child process. That keeps stdout clean, makes cancellation a process kill, and
works identically in a PyInstaller build.
"""

from __future__ import annotations

import sys


def child_command(arguments: list[str]) -> list[str]:
    """Command that runs yt-dlp's CLI through the engine executable."""

    if getattr(sys, "frozen", False):
        return [sys.executable, "--yt-dlp", *arguments]
    return [sys.executable, "-m", "vydexio_engine", "--yt-dlp", *arguments]


def run_ytdlp_cli(arguments: list[str]) -> int:
    from yt_dlp import main as yt_dlp_main

    return int(yt_dlp_main(arguments))
