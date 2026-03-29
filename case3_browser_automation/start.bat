@echo off
REM Case 3: 瀏覽器自動化 — 啟動腳本（Windows）

SET SCRIPT_DIR=%~dp0

echo ^> 啟動後端 (port 8003)...
start "RPA Backend" cmd /k "cd /d %SCRIPT_DIR%backend && python main.py"

timeout /t 2 /nobreak >nul

echo ^> 啟動前端 (port 5173)...
IF NOT EXIST "%SCRIPT_DIR%frontend\node_modules" (
    echo   安裝前端依賴...
    cd /d "%SCRIPT_DIR%frontend"
    npm install
)
start "RPA Frontend" cmd /k "cd /d %SCRIPT_DIR%frontend && npm run dev"

echo.
echo 後端：http://localhost:8003
echo 前端：http://localhost:5173
echo.
echo 關閉對應的終端機視窗即可停止服務
pause
