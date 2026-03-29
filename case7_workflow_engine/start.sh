#!/bin/bash
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "=== Case 7: 工作流執行引擎 ==="
echo ""

echo "[1/3] 安裝 Python 相依套件..."
cd "$ROOT/backend"
pip install -r requirements.txt -q

echo "[2/3] 啟動 FastAPI 後端 (port 8007)..."
uvicorn main:app --host 0.0.0.0 --port 8007 --reload &
BACKEND_PID=$!

echo "[3/3] 安裝並啟動前端 (port 5175)..."
cd "$ROOT/frontend"
npm install --silent
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✓ 後端: http://localhost:8007"
echo "✓ 前端: http://localhost:5175"
echo ""
echo "按 Ctrl+C 停止所有服務"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo ''; echo '已停止'" INT TERM
wait
