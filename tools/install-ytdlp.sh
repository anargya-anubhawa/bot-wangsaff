#!/bin/sh
# Download (or refresh) the yt-dlp binary used by .ytdl / .viddl into tools/.
# The bot also does this automatically on first use when the binary is
# missing (ensureYtDlp in src/scraper/ytdl.js) — this script is for explicit
# installs/upgrades on a fresh server.
set -eu
cd "$(dirname "$0")/.."

case "$(uname -s)" in
  Linux*)  ASSET=yt-dlp_linux ;;
  Darwin*) ASSET=yt-dlp_macos ;;
  *) echo "Unsupported OS for auto-install; download yt-dlp manually and set YTDLP_PATH." >&2; exit 1 ;;
esac

mkdir -p tools
echo "Downloading $ASSET ..."
curl -fL -o "tools/$ASSET" "https://github.com/yt-dlp/yt-dlp/releases/latest/download/$ASSET"
chmod +x "tools/$ASSET"
"./tools/$ASSET" --version
echo "yt-dlp ready at tools/$ASSET (or set YTDLP_PATH to pin another binary)."
