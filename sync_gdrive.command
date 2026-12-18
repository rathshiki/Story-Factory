#!/bin/bash
set -e
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

echo "=================================================="
echo " Story Video Factory - Sync with Google Drive"
echo "=================================================="

PY_BIN="python3"
if [ -x "$ROOT_DIR/.venv/bin/python" ]; then
  PY_BIN="$ROOT_DIR/.venv/bin/python"
fi

"$PY_BIN" scripts/sync_gdrive.py --direction both --scope all

echo ""
echo "Done! Press Enter to close..."
read -r
