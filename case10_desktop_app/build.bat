@echo off
:: ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
::  RPA Studio — Build Script (Windows)
::
::  Usage:
::    build.bat           system Python
::    build.bat --venv    create & use .venv (recommended)
::
::  See tutorial.md for full setup instructions.
:: ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

setlocal enabledelayedexpansion
title RPA Studio Build

set ROOT=%~dp0
if "%ROOT:~-1%"=="\" set ROOT=%ROOT:~0,-1%

set USE_VENV=0
if "%1"=="--venv" set USE_VENV=1

echo.
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
echo   RPA Studio  ·  Build (Windows)
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

:: ── Optional: Virtual environment ────────────────────────────────────────────
if %USE_VENV%==1 (
  echo.
  echo [0] Virtual environment...
  if not exist "%ROOT%\backend\.venv" (
    python -m venv "%ROOT%\backend\.venv"
    echo   Created backend\.venv
  )
  call "%ROOT%\backend\.venv\Scripts\activate.bat"
  echo   Activated
)

:: ── Step 1: Build React frontend ─────────────────────────────────────────────
echo.
echo [1/4] Building React frontend...
cd /d "%ROOT%\frontend"
call npm install
if errorlevel 1 ( echo ERROR: npm install failed & pause & exit /b 1 )
call npm run build
if errorlevel 1 ( echo ERROR: npm build failed & pause & exit /b 1 )
echo   Done: frontend\dist\

:: ── Step 2: Copy dist → backend\static ───────────────────────────────────────
echo.
echo [2/4] Copying frontend build to backend\static...
if exist "%ROOT%\backend\static" rmdir /s /q "%ROOT%\backend\static"
xcopy /e /i /q "%ROOT%\frontend\dist" "%ROOT%\backend\static"
if errorlevel 1 ( echo ERROR: xcopy failed & pause & exit /b 1 )
echo   Done: backend\static\

:: ── Step 3: Install Python dependencies ──────────────────────────────────────
echo.
echo [3/4] Installing Python dependencies...
cd /d "%ROOT%\backend"
pip install -q -r requirements.txt
if errorlevel 1 ( echo ERROR: pip install requirements failed & pause & exit /b 1 )
pip install -q "pyinstaller>=6.0"
if errorlevel 1 ( echo ERROR: pip install pyinstaller failed & pause & exit /b 1 )
echo   Done.

:: ── Step 4: PyInstaller bundle ───────────────────────────────────────────────
echo.
echo [4/4] Bundling with PyInstaller...

pyinstaller ^
  --name "RPA_Studio" ^
  --windowed ^
  --onedir ^
  --clean ^
  --noconfirm ^
  --add-data "static;static" ^
  --collect-submodules "uvicorn" ^
  --collect-submodules "fastapi" ^
  --collect-submodules "starlette" ^
  --collect-all "webview" ^
  --collect-all "cv2" ^
  --hidden-import "anyio.backends.asyncio" ^
  --hidden-import "h11._connection" ^
  --hidden-import "h11._events" ^
  --hidden-import "h11._state" ^
  --hidden-import "multipart" ^
  launcher.py
if errorlevel 1 ( echo ERROR: PyInstaller failed & pause & exit /b 1 )

:: ── Done ─────────────────────────────────────────────────────────────────────
echo.
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
echo   Done!  Output: backend\dist\RPA_Studio\
echo.
echo   Run: backend\dist\RPA_Studio\RPA_Studio.exe
echo.
echo   Database (rpa.db) is created next to the .exe on first launch.
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
pause
