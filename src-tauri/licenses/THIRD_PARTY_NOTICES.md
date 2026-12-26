# Third-party notices

This file ships inside the Vydexio bundle at `licenses/THIRD_PARTY_NOTICES.md`.

## FFmpeg

| Item | Value |
|---|---|
| Versions (release builds) | Windows: BtbN FFmpeg-Builds `ffmpeg-master-latest-win64-gpl` (GPL). macOS: evermeet.cx FFmpeg release build (arm64). |
| Provenance | Downloaded during CI release packaging and staged as `engine/ffmpeg(.exe)` inside the app bundle. |
| License | GPL-3.0-or-later (private builds; see ADR-009/ADR-011). |
| Encoders required by Vydexio | Native AAC (M4A), `libmp3lame` (MP3), `libopus` (Opus), native FLAC |
| Encoders deliberately unused | GPL-only video encoders are not used by the conversion matrix |
| Binary bundled | Yes, in packaged release builds. The engine resolves `VYDEXIO_FFMPEG` first, then bundled `engine/ffmpeg(.exe)`, then `ffmpeg` on `PATH`. |

Vydexio is currently built and used as a private, unsigned build. ADR-009 allows a GPL FFmpeg build for local
development and private builds because no distribution obligation attaches. **Before any public distribution,
ADR-009 must be superseded:** pin and bundle an LGPL-compatible FFmpeg build per target, ship its full license
text, and record exact build provenance. The conversion matrix above is already LGPL-compatible, so that change
is a build change rather than a rewrite.

FFmpeg is copyright the FFmpeg developers. License details: <https://ffmpeg.org/legal.html>.

## yt-dlp

Version `2026.12.12`, Unlicense / public domain. Used only for URLs the user is authorized to download.
Project: <https://github.com/yt-dlp/yt-dlp>.

## Python runtime

Python 3.12 powers the sidecar. Python is licensed under the PSF License Agreement.
Project: <https://www.python.org/psf/license/>.
