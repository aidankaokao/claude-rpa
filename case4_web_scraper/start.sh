#!/bin/bash
# Case 4: Web 資料擷取引擎 — 啟動腳本（macOS / Linux）

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "▶ 啟動後端 (port 8004)..."
cd "$SCRIPT_DIR/backend"
python main.py &
BACKEND_PID=$!

sleep 2

echo "▶ 啟動前端 (port 5173)..."
cd "$SCRIPT_DIR/frontend"

if [ ! -d "node_modules" ]; then
  echo "  安裝前端依賴..."
  npm install
fi

npm run dev &
FRONTEND_PID=$!

echo ""
echo "✓ 後端：http://localhost:8004"
echo "✓ 前端：http://localhost:5173"
echo ""
echo "按 Ctrl+C 停止所有服務"

trap "echo ''; echo '停止服務...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT
wait
