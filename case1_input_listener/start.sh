#!/bin/bash
# Case 1: 鍵盤滑鼠監聽器 — 啟動腳本（macOS / Linux）

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# 啟動後端
echo "▶ 啟動後端 (port 8001)..."
cd "$SCRIPT_DIR/backend"
python main.py &
BACKEND_PID=$!

# 等後端就緒
sleep 2

# 啟動前端
echo "▶ 啟動前端 (port 5173)..."
cd "$SCRIPT_DIR/frontend"

# 若 node_modules 不存在則先安裝
if [ ! -d "node_modules" ]; then
  echo "  安裝前端依賴..."
  npm install
fi

npm run dev &
FRONTEND_PID=$!

echo ""
echo "✓ 後端：http://localhost:8001"
echo "✓ 前端：http://localhost:5173"
echo ""
echo "按 Ctrl+C 停止所有服務"

# 等待 Ctrl+C，然後清理
trap "echo ''; echo '停止服務...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT
wait
