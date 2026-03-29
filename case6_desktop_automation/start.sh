#!/bin/bash
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "=== Case 6: 桌面應用自動化 ==="
echo ""

echo "[1/3] 安裝 Python 相依套件..."
cd "$ROOT/backend"
pip install -r requirements.txt -q

echo "[2/3] 啟動 FastAPI 後端 (port 8006)..."
uvicorn main:app --host 0.0.0.0 --port 8006 --reload &
BACKEND_PID=$!

echo "[3/3] 安裝並啟動前端 (port 5174)..."
cd "$ROOT/frontend"
npm install --silent
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✓ 後端: http://localhost:8006"
echo "✓ 前端: http://localhost:5174"
echo ""
echo "macOS 注意：需要輔助使用（Accessibility）+ 螢幕錄影（Screen Recording）權限"
echo "按 Ctrl+C 停止所有服務"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo ''; echo '已停止'" INT TERM
wait
