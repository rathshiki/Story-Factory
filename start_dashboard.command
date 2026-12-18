#!/bin/bash
set -e
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
WEB_DIR="$ROOT_DIR/web-ui"
STUDIO_DIR="$ROOT_DIR/studio"

case "$ROOT_DIR" in
  *"/CloudStorage/GoogleDrive"*|*"/My Drive/"*|*"/Volumes/GoogleDrive/"*)
    echo "[ERROR] Detected Google Drive cloud folder: $ROOT_DIR"
    echo "Google Drive does not support extracting node_modules or fast Remotion renders."
    echo "Please copy Story-video-factory to your Mac SSD first (e.g. ~/Story-video-factory),"
    echo "then run start_dashboard.command from there (and use sync_gdrive.command to sync data)."
    read -r -p "Press Enter to close..."
    exit 1
    ;;
esac

echo "=================================================="
echo " Story Video Factory - MacBook Launcher"
echo "=================================================="

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js not found. Please install Node.js LTS (brew install node or nodejs.org)."
  read -r -p "Press Enter to close..."
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "[WARNING] ffmpeg not found. Install via Homebrew: brew install ffmpeg"
fi

if [ -x "$ROOT_DIR/.venv/bin/python" ]; then
  PY_BIN="$ROOT_DIR/.venv/bin/python"
elif python3 -c "import edge_tts, pydub" >/dev/null 2>&1; then
  PY_BIN="python3"
else
  echo "[INFO] Setting up Python .venv with edge-tts & pydub..."
  python3 -m venv "$ROOT_DIR/.venv"
  "$ROOT_DIR/.venv/bin/pip" install -r "$ROOT_DIR/scripts/requirements.txt"
  PY_BIN="$ROOT_DIR/.venv/bin/python"
fi
export PYTHON_BIN="$PY_BIN"

if [ ! -d "$WEB_DIR/node_modules" ]; then
  echo "[INFO] Installing web-ui dependencies for macOS..."
  (cd "$WEB_DIR" && npm install)
fi

if [ ! -d "$STUDIO_DIR/node_modules" ]; then
  echo "[INFO] Installing studio (Remotion) dependencies for macOS..."
  (cd "$STUDIO_DIR" && npm install)
fi

if [ ! -f "$ROOT_DIR/.env" ] && [ -f "$ROOT_DIR/.env.example" ]; then
  cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
  echo "[INFO] Created .env from .env.example (enter your API keys in the Web UI)."
fi

if lsof -iTCP:5173 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Dashboard server is already running at http://localhost:5173/"
  open "http://localhost:5173/"
  exit 0
fi

echo "Starting Story Video Factory Web Dashboard..."
(cd "$WEB_DIR" && npm run dev) &
SERVER_PID=$!

for _ in $(seq 1 30); do
  if lsof -iTCP:5173 -sTCP:LISTEN >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

echo "Opening browser at http://localhost:5173/ ..."
open "http://localhost:5173/"

wait "$SERVER_PID"
