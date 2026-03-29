# RPA Studio — 打包指南

## 架構說明

打包後的應用將 React 前端、FastAPI 後端、所有 Python 套件合併成一個資料夾，
使用 **pywebview** 開啟原生桌面視窗，不需要安裝 Python 或 Node.js。

```
RPA_Studio/（或 RPA_Studio.app）
├── RPA_Studio（執行檔 / .exe）
├── _internal/               ← Python runtime + 所有套件
│   └── static/              ← React build（HTML/CSS/JS）
└── rpa.db                   ← 第一次啟動後自動建立
```

---

## 跨平台限制

> **PyInstaller 不支援跨平台打包。**
> 必須在目標作業系統上執行打包指令。

| 目標平台 | 需要在哪裡打包 |
|----------|---------------|
| macOS    | macOS 機器 |
| Linux    | Linux 機器（或 Linux Docker） |
| Windows  | Windows 機器（或 Windows VM） |

**想同時打三個平台版本的推薦方式：使用 GitHub Actions**（見最下方）

---

## 環境需求

### 所有平台共同需求

| 工具 | 版本 | 說明 |
|------|------|------|
| Python | 3.11+ | 加入 PATH |
| Node.js | 18+ | 含 npm |
| 後端 pip 套件 | — | 見下方 |

**安裝後端依賴：**
```bash
pip install fastapi uvicorn httpx pynput pyautogui \
            playwright mss Pillow opencv-python pytesseract openai
```

### Linux 額外需求（pywebview GTK 後端）

```bash
# Ubuntu / Debian
sudo apt install python3-gi python3-gi-cairo \
                 gir1.2-gtk-3.0 gir1.2-webkit2-4.1 libgtk-3-dev

# Fedora / RHEL
sudo dnf install python3-gobject webkit2gtk4.1-devel
```

### macOS 注意事項

打包後的 `.app` 需要在「系統設定 → 隱私權與安全性 → 輔助使用」
加入應用程式，pynput / pyautogui 動作才能正常操作鍵盤滑鼠。

### Playwright 瀏覽器 binary

Playwright 的 Chromium binary **無法打包進應用**。
目標機器需要自行安裝：

```bash
playwright install chromium
```

---

## 打包步驟

### macOS / Linux

```bash
cd case10_desktop_app
bash build.sh
```

**輸出位置：**
- macOS：`backend/dist/RPA_Studio.app`
- Linux：`backend/dist/RPA_Studio/RPA_Studio`

**執行方式：**
```bash
# macOS
open backend/dist/RPA_Studio.app
# 或
double-click RPA_Studio.app in Finder

# Linux
./backend/dist/RPA_Studio/RPA_Studio
```

---

### Windows

雙擊 `build.bat`，或在命令提示字元（cmd）中執行：

```bat
cd case10_desktop_app
build.bat
```

**輸出位置：** `backend\dist\RPA_Studio\RPA_Studio.exe`

**執行方式：**
```bat
backend\dist\RPA_Studio\RPA_Studio.exe
# 或直接雙擊 .exe
```

---

## 手動打包指令（逐步說明）

如果腳本執行失敗，可以手動依序執行以下步驟：

### Step 1：Build React 前端

```bash
cd frontend
npm install
npm run build
# 產生 frontend/dist/
```

### Step 2：複製前端 build 到 backend/static

```bash
# macOS / Linux
rm -rf backend/static
cp -r frontend/dist backend/static

# Windows
rmdir /s /q backend\static
xcopy /e /i frontend\dist backend\static
```

### Step 3：安裝打包工具

```bash
pip install "pywebview>=4.4" "pyinstaller>=6.0"
```

### Step 4：執行 PyInstaller

```bash
cd backend

# macOS / Linux
pyinstaller \
  --name "RPA_Studio" \
  --windowed --onedir --clean --noconfirm \
  --add-data "static:static" \
  --collect-submodules uvicorn \
  --collect-submodules fastapi \
  --collect-submodules starlette \
  --collect-all webview \
  --collect-all cv2 \
  --hidden-import anyio.backends.asyncio \
  --hidden-import h11._connection \
  --hidden-import h11._events \
  --hidden-import h11._state \
  launcher.py

# Windows（分隔符號用分號）
pyinstaller ^
  --name "RPA_Studio" ^
  --windowed --onedir --clean --noconfirm ^
  --add-data "static;static" ^
  --collect-submodules uvicorn ^
  --collect-submodules fastapi ^
  --collect-submodules starlette ^
  --collect-all webview ^
  --collect-all cv2 ^
  --hidden-import anyio.backends.asyncio ^
  --hidden-import h11._connection ^
  launcher.py
```

---

## 使用 GitHub Actions 自動打包三個平台

在專案根目錄建立 `.github/workflows/build.yml`：

```yaml
name: Build Desktop App

on:
  push:
    tags:
      - 'v*'   # 推 tag 時自動觸發，例如 git tag v1.0.0

jobs:
  build:
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]

    runs-on: ${{ matrix.os }}

    steps:
      - uses: actions/checkout@v4

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'

      - name: Install Linux system deps (pywebview)
        if: runner.os == 'Linux'
        run: |
          sudo apt-get update
          sudo apt-get install -y python3-gi python3-gi-cairo \
            gir1.2-gtk-3.0 gir1.2-webkit2-4.1 libgtk-3-dev

      - name: Install Python dependencies
        run: |
          pip install fastapi uvicorn httpx pynput pyautogui \
                      playwright mss Pillow opencv-python openai \
                      pywebview pyinstaller

      - name: Build frontend
        working-directory: case10_desktop_app/frontend
        run: |
          npm install
          npm run build

      - name: Copy frontend to backend/static (Linux/macOS)
        if: runner.os != 'Windows'
        run: |
          rm -rf case10_desktop_app/backend/static
          cp -r case10_desktop_app/frontend/dist case10_desktop_app/backend/static

      - name: Copy frontend to backend/static (Windows)
        if: runner.os == 'Windows'
        run: |
          if (Test-Path case10_desktop_app\backend\static) {
            Remove-Item -Recurse -Force case10_desktop_app\backend\static
          }
          Copy-Item -Recurse case10_desktop_app\frontend\dist `
                              case10_desktop_app\backend\static

      - name: PyInstaller (Linux/macOS)
        if: runner.os != 'Windows'
        working-directory: case10_desktop_app/backend
        run: |
          pyinstaller \
            --name "RPA_Studio" --windowed --onedir --clean --noconfirm \
            --add-data "static:static" \
            --collect-submodules uvicorn --collect-submodules fastapi \
            --collect-submodules starlette --collect-all webview \
            --collect-all cv2 \
            --hidden-import anyio.backends.asyncio \
            launcher.py

      - name: PyInstaller (Windows)
        if: runner.os == 'Windows'
        working-directory: case10_desktop_app/backend
        run: |
          pyinstaller `
            --name "RPA_Studio" --windowed --onedir --clean --noconfirm `
            --add-data "static;static" `
            --collect-submodules uvicorn --collect-submodules fastapi `
            --collect-submodules starlette --collect-all webview `
            --collect-all cv2 `
            --hidden-import anyio.backends.asyncio `
            launcher.py

      - name: Upload artifact
        uses: actions/upload-artifact@v4
        with:
          name: RPA_Studio-${{ matrix.os }}
          path: case10_desktop_app/backend/dist/
```

**使用方式：**
1. 將專案推到 GitHub
2. `git tag v1.0.0 && git push origin v1.0.0`
3. Actions 自動在三個平台打包，完成後在 Actions 頁面下載 artifact

---

## 常見問題

### `ModuleNotFoundError` 在打包後出現
某個套件的動態 import 沒被 PyInstaller 偵測到。解法：
```bash
# 在打包指令加入
--hidden-import 套件名稱
```

### macOS：「無法開啟，因為無法驗證開發者」
```bash
xattr -cr backend/dist/RPA_Studio.app
```
或到「系統設定 → 隱私權與安全性」點「仍要開啟」。

### Windows：防毒軟體誤報
PyInstaller 打包的 exe 有時被誤判。可對該 exe 加入防毒白名單，
或使用 Windows 原生程式碼簽署（需要憑證）。

### Linux：視窗開啟但空白
確認 `gir1.2-webkit2-4.1` 已安裝，或嘗試安裝 `gir1.2-webkit2-4.0`。
