@echo off
chcp 65001 >nul
echo === Case 5: 螢幕辨識引擎 ===
echo.

echo [1/3] 安裝 Python 相依套件...
cd /d "%~dp0backend"
pip install -r requirements.txt -q

echo [2/3] 啟動 FastAPI 後端 (port 8005)...
start "Backend" cmd /k "uvicorn main:app --host 0.0.0.0 --port 8005 --reload"

echo [3/3] 安裝並啟動前端 (port 5173)...
cd /d "%~dp0frontend"
call npm install --silent
start "Frontend" cmd /k "npm run dev"

echo.
echo 後端: http://localhost:8005
echo 前端: http://localhost:5173
echo.
pause
