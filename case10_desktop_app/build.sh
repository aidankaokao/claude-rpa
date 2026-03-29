#!/usr/bin/env bash
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  RPA Studio — Build Script (macOS / Linux)
#
#  Usage:
#    bash build.sh                     # system Python
#    bash build.sh --venv              # create & use .venv (recommended)
#
#  See tutorial.md for full setup instructions.
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

USE_VENV=false
[[ "${1:-}" == "--venv" ]] && USE_VENV=true

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  RPA Studio  ·  Build (macOS / Linux)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ── Optional: Virtual environment ────────────────────────────────────────────
if $USE_VENV; then
  echo ""
  echo "▶ [0] Virtual environment..."
  if [ ! -d "$ROOT/backend/.venv" ]; then
    python3 -m venv "$ROOT/backend/.venv"
    echo "  ✓ Created backend/.venv"
  fi
  source "$ROOT/backend/.venv/bin/activate"
  echo "  ✓ Activated"
fi

PIP="${VIRTUAL_ENV:+$VIRTUAL_ENV/bin/}pip"

# ── Step 1: Build React frontend ─────────────────────────────────────────────
echo ""
echo "▶ [1/4] Building React frontend..."
cd "$ROOT/frontend"
npm install
npm run build
echo "  ✓ frontend/dist/ ready"

# ── Step 2: Copy dist → backend/static ───────────────────────────────────────
echo ""
echo "▶ [2/4] Copying frontend build → backend/static/..."
rm -rf "$ROOT/backend/static"
cp -r "$ROOT/frontend/dist" "$ROOT/backend/static"
echo "  ✓ backend/static/ ready"

# ── Step 3: Install Python dependencies ──────────────────────────────────────
echo ""
echo "▶ [3/4] Installing Python dependencies..."
cd "$ROOT/backend"
$PIP install -q -r requirements.txt
$PIP install -q "pyinstaller>=6.0"
echo "  ✓ Dependencies installed"

# ── Step 4: PyInstaller bundle ───────────────────────────────────────────────
echo ""
echo "▶ [4/4] Bundling with PyInstaller..."

pyinstaller \
  --name "RPA_Studio" \
  --windowed \
  --onedir \
  --clean \
  --noconfirm \
  --add-data "static:static" \
  --collect-submodules "uvicorn" \
  --collect-submodules "fastapi" \
  --collect-submodules "starlette" \
  --collect-all "webview" \
  --collect-all "cv2" \
  --hidden-import "anyio.backends.asyncio" \
  --hidden-import "h11._connection" \
  --hidden-import "h11._events" \
  --hidden-import "h11._state" \
  --hidden-import "multipart" \
  launcher.py

# ── Done ─────────────────────────────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [ "$(uname)" = "Darwin" ]; then
  echo "  ✅  Output:  backend/dist/RPA_Studio.app"
  echo ""
  echo "  Run:    open backend/dist/RPA_Studio.app"
else
  echo "  ✅  Output:  backend/dist/RPA_Studio/"
  echo ""
  echo "  Run:    ./backend/dist/RPA_Studio/RPA_Studio"
fi
echo ""
echo "  Database (rpa.db) is created next to the app on first launch."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
