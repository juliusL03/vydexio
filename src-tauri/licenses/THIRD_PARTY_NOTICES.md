# Third-party notices

This file ships inside the Vydexio bundle at `licenses/THIRD_PARTY_NOTICES.md`.

## FFmpeg

| Item | Value |
|---|---|
| Version verified | 9.1 |
| Provenance | Homebrew build on macOS (`/opt/homebrew/bin/ffmpeg`) |
| License | GPL-3.0-or-later build |
| Build flags observed | `--enable-gpl --enable-libopus --enable-libmp3lame --enable-libx264 --enable-libx265` |
| Encoders used by Vydexio | Native AAC (M4A), `libmp3lame` (MP3), `libopus` (Opus), native FLAC |
| Encoders deliberately unused | `libx264`, `libx265`, and other GPL-only video encoders |
| Binary bundled | No. The engine resolves `VYDEXIO_FFMPEG` first, then `ffmpeg` on `PATH`. |

Vydexio is currently built and used as a private, unsigned build. ADR-009 allows this GPL build for local
development and private builds because no distribution obligation attaches. **Before any public distribution,
ADR-009 must be superseded:** pin and bundle an LGPL FFmpeg build per target, ship its full license text, and
record build provenance. The conversion matrix above is already LGPL-compatible, so that change is a build
change rather than a rewrite.

FFmpeg is copyright the FFmpeg developers. License details: <https://ffmpeg.org/legal.html>.

## yt-dlp

Version `2026.12.12`, Unlicense / public domain. Used only for URLs the user is authorized to download.
Project: <https://github.com/yt-dlp/yt-dlp>.

## Python runtime

Python 3.12 powers the sidecar. Python is licensed under the PSF License Agreement.
Project: <https://www.python.org/psf/license/>.
