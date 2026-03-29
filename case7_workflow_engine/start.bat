@echo off
chcp 65001 >nul
echo === Case 7: 工作流執行引擎 ===
echo.

echo [1/3] 安裝 Python 相依套件...
cd /d "%~dp0backend"
pip install -r requirements.txt -q

echo [2/3] 啟動 FastAPI 後端 (port 8007)...
start "Backend" cmd /k "uvicorn main:app --host 0.0.0.0 --port 8007 --reload"

echo [3/3] 安裝並啟動前端 (port 5175)...
cd /d "%~dp0frontend"
call npm install --silent
start "Frontend" cmd /k "npm run dev"

echo.
echo 後端: http://localhost:8007
echo 前端: http://localhost:5175
echo.
pause
