"""PyInstaller entry point.

The protocol module lives in a package, so a tiny launcher avoids relative-import
problems when PyInstaller analyses a standalone script.
"""

from __future__ import annotations

from vydexio_engine.__main__ import main

if __name__ == "__main__":
    raise SystemExit(main())
