# Case 10 — RPA Studio 桌面應用 完整教學手冊

> 本手冊涵蓋：開發環境建立、本機開發、多平台打包、架構說明、功能擴展。

---

## 目錄

1. [專案結構](#1-專案結構)
2. [技術架構說明](#2-技術架構說明)
3. [開發環境建立](#3-開發環境建立)
4. [本機開發模式](#4-本機開發模式)
5. [打包成桌面應用](#5-打包成桌面應用)
6. [跨平台打包（GitHub Actions）](#6-跨平台打包github-actions)
7. [功能說明](#7-功能說明)
8. [擴展與客製化](#8-擴展與客製化)
9. [常見問題](#9-常見問題)

---

## 1. 專案結構

```
case10_desktop_app/
│
├── tutorial.md             ← 本手冊
├── BUILD.md                ← 打包快速參考
├── build.sh                ← macOS / Linux 打包腳本
├── build.bat               ← Windows 打包腳本
├── .gitignore
│
├── backend/                ── Python FastAPI 後端 ──────────────────────────
│   ├── launcher.py         ← 桌面應用入口（pywebview + uvicorn）
│   ├── main.py             ← FastAPI 應用本體、所有 API 路由
│   ├── engine.py           ← 工作流執行引擎
│   ├── graph.py            ← 有向圖 / 拓撲排序
│   ├── actions.py          ← 所有 RPA 動作實作
│   ├── scheduler.py        ← 排程管理器（interval + daily）
│   ├── database.py         ← SQLite CRUD（SQLAlchemy Core）
│   ├── models.py           ← Pydantic 資料模型
│   ├── llm_client.py       ← LLM 整合（截圖分析、工作流生成）
│   └── requirements.txt    ← Python 依賴清單
│
└── frontend/               ── React TypeScript 前端 ────────────────────────
    ├── src/
    │   ├── App.tsx / App.css       ← 應用根元件、主題、側邊欄
    │   ├── main.tsx                ← React 入口
    │   ├── components/
    │   │   ├── ActionNode.tsx/css  ← React Flow 節點元件
    │   │   └── PropertyPanel.tsx/css ← 節點屬性面板
    │   └── pages/
    │       ├── Dashboard.tsx/css   ← 首頁統計
    │       ├── Editor.tsx/css      ← 視覺化工作流編輯器（核心）
    │       ├── AIAssistant.tsx/css ← AI 工作流生成
    │       ├── Schedules.tsx/css   ← 排程管理
    │       ├── History.tsx/css     ← 執行歷史
    │       └── About.tsx/css       ← 關於頁面
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    └── tsconfig.json
```

### 開發時不會出現、打包時才產生的資料夾

| 資料夾 | 說明 | 打包後位置 |
|--------|------|-----------|
| `backend/static/` | React build 複製到這裡 | 由 build script 產生 |
| `backend/dist/` | PyInstaller 輸出 | 最終可執行檔 |
| `backend/build/` | PyInstaller 中間產物 | 可刪除 |
| `frontend/dist/` | Vite build 輸出 | 複製到 backend/static 後可刪 |
| `frontend/node_modules/` | npm 依賴 | 需在目標機器 `npm install` |
| `backend/.venv/` | Python 虛擬環境 | 每台機器各自建立 |
| `backend/rpa.db` | 執行期資料庫 | 首次啟動自動建立 |

---

## 2. 技術架構說明

### 整體運作流程

```
開發模式：
  Browser (localhost:5173) ←── Vite Dev Server ←── React src/
         ↕ API calls
  FastAPI (localhost:8010) ←── uvicorn ←── backend/*.py

打包後（桌面應用）：
  pywebview native window
         ↕ HTTP to localhost
  FastAPI (localhost:8010) ←── Python bundle
         ↕ serves static files
  React Build (backend/static/)
```

### 技術選型

| 層次 | 技術 | 原因 |
|------|------|------|
| Python 後端 | FastAPI + uvicorn | async、型別安全、自動文件 |
| 資料庫 | SQLite + SQLAlchemy Core | 零配置、單檔部署 |
| 即時通訊 | WebSocket（執行進度）+ SSE（LLM 串流） | 輕量無需額外套件 |
| 前端 | React 18 + TypeScript + Vite | 開發體驗佳、型別安全 |
| 流程編輯器 | React Flow (reactflow) | 成熟的 DAG 視覺化 |
| 桌面視窗 | pywebview | 輕量、跨平台、無需 Rust |
| 打包 | PyInstaller | Python 生態最成熟的打包方案 |

### API 端點一覽

| 方法 | 路由 | 功能 |
|------|------|------|
| GET | `/workflows` | 列出所有工作流 |
| POST | `/workflows` | 建立/更新工作流（upsert by name）|
| DELETE | `/workflows/{id}` | 刪除工作流 |
| POST | `/execute` | 執行工作流 |
| POST | `/stop` | 中止執行 |
| GET | `/execution/current` | 取得當前執行狀態 |
| GET | `/executions` | 執行歷史 |
| WS | `/ws/execution` | 即時執行進度推送 |
| GET | `/screenshot` | 截圖（base64） |
| POST | `/analyze-screen` | AI 分析截圖 |
| POST | `/generate-workflow` | AI 生成工作流（SSE 串流）|
| GET/POST/PUT/DELETE | `/schedules` | 排程 CRUD |
| GET | `/stats` | 統計資訊 |
| GET | `/health` | 健康檢查 |

---

## 3. 開發環境建立

### 前置需求

| 工具 | 最低版本 | 檢查指令 |
|------|---------|---------|
| Python | 3.11 | `python3 --version` |
| Node.js | 18 | `node --version` |
| npm | 9 | `npm --version` |

#### macOS — 安裝 Python 3.11+
```bash
brew install python@3.11
# 或使用官方安裝包：https://python.org/downloads
```

#### Windows — 安裝 Python
從 [python.org](https://python.org/downloads) 下載安裝，
**安裝時勾選「Add Python to PATH」**。

#### Linux — 安裝 Python
```bash
sudo apt install python3.11 python3.11-venv python3-pip  # Ubuntu/Debian
```

---

### Python 環境：虛擬環境 vs 系統 Python

**推薦使用虛擬環境（.venv）**，原因：
1. 避免套件版本衝突
2. PyInstaller 打包時只打包 venv 的套件，bundle 更小更乾淨
3. 複製到新機器後可重現相同環境

**不使用 venv 也可以**，如果你的系統 Python 只裝這個專案的套件，
或者你用 conda 管理環境也完全沒問題。

---

### 建立 Python 虛擬環境（推薦）

```bash
cd case10_desktop_app/backend

# 建立虛擬環境
python3 -m venv .venv

# 啟動（macOS / Linux）
source .venv/bin/activate

# 啟動（Windows cmd）
.venv\Scripts\activate.bat

# 啟動（Windows PowerShell）
.venv\Scripts\Activate.ps1
```

啟動後命令提示字元前面會出現 `(.venv)` 字樣，代表已啟動。

```bash
# 安裝所有依賴
pip install -r requirements.txt

# Playwright 瀏覽器 binary（需額外安裝，不含在 requirements.txt 中）
playwright install chromium
```

---

### 安裝 Node 依賴

```bash
cd case10_desktop_app/frontend
npm install
```

---

### macOS — 輔助使用權限

pynput 監聽和 pyautogui 操作滑鼠鍵盤需要系統權限。

1. 開啟「系統設定」→「隱私權與安全性」→「輔助使用」
2. 點擊「+」加入 Terminal.app（或 iTerm2）
3. 確認開關為**藍色**（已啟用）

> ⚠️ 注意：是「輔助使用」，**不是**「完全取用磁碟」。

---

### Linux — pywebview 系統套件

```bash
# Ubuntu / Debian
sudo apt install python3-gi python3-gi-cairo \
                 gir1.2-gtk-3.0 gir1.2-webkit2-4.1 libgtk-3-dev

# Fedora / RHEL
sudo dnf install python3-gobject webkit2gtk4.1-devel
```

---

## 4. 本機開發模式

開發時**前後端分開啟動**，享有 Vite HMR（熱更新）。

### 啟動後端

```bash
cd case10_desktop_app/backend

# 有 venv 的情況
source .venv/bin/activate  # macOS/Linux
# .venv\Scripts\activate.bat  # Windows

python main.py
# 後端啟動在 http://localhost:8010
```

### 啟動前端

```bash
# 另開一個終端
cd case10_desktop_app/frontend
npm run dev
# 前端啟動在 http://localhost:5173
```

瀏覽器開啟 `http://localhost:5173` 即可使用。

> 開發模式前端直接呼叫 `http://localhost:8010` 的 API，
> 後端的 `CORS` 設定允許所有來源，所以可以跨 port 溝通。

### 使用桌面視窗開發（可選）

如果想要測試 pywebview 視窗效果：

```bash
cd backend
python launcher.py
# 會開啟原生桌面視窗，指向 localhost:8010（需先確保後端已在 8010 運行）
```

---

## 5. 打包成桌面應用

### macOS / Linux

```bash
cd case10_desktop_app

# 方式 A：使用系統 Python（快速）
bash build.sh

# 方式 B：使用虛擬環境（推薦，bundle 更乾淨）
bash build.sh --venv
```

**輸出：**
- macOS：`backend/dist/RPA_Studio.app`
- Linux：`backend/dist/RPA_Studio/RPA_Studio`

**執行：**
```bash
# macOS
open backend/dist/RPA_Studio.app
# 或 double-click 在 Finder

# Linux
./backend/dist/RPA_Studio/RPA_Studio
```

### Windows

```bat
cd case10_desktop_app

:: 系統 Python
build.bat

:: 使用虛擬環境（推薦）
build.bat --venv
```

**輸出：** `backend\dist\RPA_Studio\RPA_Studio.exe`

---

### 打包流程說明

```
build.sh 執行順序：

[1] npm install + npm run build
      → 產生 frontend/dist/（HTML + CSS + JS）

[2] cp frontend/dist → backend/static/
      → FastAPI 在 runtime 從這裡提供前端頁面

[3] pip install requirements.txt + pyinstaller

[4] pyinstaller launcher.py
      → 分析所有 import
      → 複製 Python runtime + 所有套件
      → 打包 backend/static/ 成 --add-data
      → 產生 backend/dist/RPA_Studio（或 .app）
```

### 打包後的資料夾結構

```
RPA_Studio.app/              ← macOS .app bundle
└── Contents/
    └── MacOS/
        ├── RPA_Studio       ← 主執行檔
        └── _internal/       ← PyInstaller 打包內容
            ├── static/      ← React build（HTML/CSS/JS）
            ├── *.so / *.dylib ← 原生 binary
            └── *.py / *.pyc   ← Python 套件

# 首次啟動後，在 .app 同層目錄產生：
rpa.db                       ← SQLite 資料庫（可刪除重置）
```

### 不同 Python 環境對打包大小的影響

| 環境 | 預估 bundle 大小 |
|------|----------------|
| 全局 Python（安裝很多套件） | 300 MB+ |
| 乾淨 venv（只裝 requirements.txt）| ~150–200 MB |

---

### 複製到新機器的步驟

1. 只複製這些檔案：
   ```
   backend/*.py
   backend/requirements.txt
   frontend/src/
   frontend/package.json
   frontend/package-lock.json
   frontend/tsconfig*.json
   frontend/vite.config.ts
   frontend/index.html
   build.sh（or build.bat）
   ```
   （`frontend/node_modules/`、`backend/.venv/`、`backend/dist/` **不需要複製**）

2. 在新機器上執行：
   ```bash
   bash build.sh --venv
   ```

---

## 6. 跨平台打包（GitHub Actions）

**PyInstaller 不支援跨平台打包**（macOS 只能打 macOS，Windows 只能打 Windows）。
想同時產出三個平台版本，使用 GitHub Actions：

在專案根目錄建立 `.github/workflows/build.yml`：

```yaml
name: Build Desktop App

on:
  push:
    tags:
      - 'v*'

jobs:
  build:
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
    runs-on: ${{ matrix.os }}

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - uses: actions/setup-python@v5
        with:
          python-version: '3.11'

      - name: Linux system deps
        if: runner.os == 'Linux'
        run: |
          sudo apt-get update -qq
          sudo apt-get install -y python3-gi python3-gi-cairo \
            gir1.2-gtk-3.0 gir1.2-webkit2-4.1 libgtk-3-dev

      - name: Build
        run: bash case10_desktop_app/build.sh
        shell: bash

      - uses: actions/upload-artifact@v4
        with:
          name: RPA_Studio-${{ matrix.os }}
          path: case10_desktop_app/backend/dist/
```

**使用方式：**
```bash
git tag v1.0.0
git push origin v1.0.0
# → GitHub 自動在三個平台打包，完成後到 Actions 頁面下載
```

---

## 7. 功能說明

### 儀表板

- 工作流總數、執行次數、成功率統計
- 最近執行記錄

### 工作流編輯器

- 左側動作庫：拖拉動作節點到畫布
- 中央 React Flow 畫布：連接節點、建立執行流程
- 右側屬性面板：編輯節點參數（或切換為 JSON 編輯模式）
- 工具列：儲存、載入、載入 JSON 檔、執行、中止、WebSocket 狀態

#### 支援的動作類型

| 類別 | 動作 | 主要參數 |
|------|------|---------|
| 基礎 | `log` | message |
| 基礎 | `wait` | seconds |
| 基礎 | `http_get` | url, save_as |
| 鍵盤 | `keyboard_type` | text, interval |
| 鍵盤 | `key_press` | key |
| 滑鼠 | `mouse_click` | x, y, button |
| 滑鼠 | `mouse_move` | x, y |
| 螢幕 | `screenshot` | save_as |
| 螢幕 | `find_image` | template_path, save_as |
| OCR | `ocr_region` | x, y, w, h, save_as |
| 瀏覽器 | `browser_open` | url, headless |
| 瀏覽器 | `browser_click` | selector |
| 瀏覽器 | `browser_type` | selector, text |
| 瀏覽器 | `browser_get_text` | selector, save_as |
| 瀏覽器 | `browser_close` | — |

#### 工作流 JSON 格式

```json
{
  "name": "我的工作流",
  "nodes": [
    { "id": "n1", "action": "log", "params": { "message": "開始" }, "label": "開始" },
    { "id": "n2", "action": "wait", "params": { "seconds": "2" }, "label": "等待" }
  ],
  "edges": [
    { "from": "n1", "to": "n2", "condition": "" }
  ]
}
```

> 💡 params 中可以用 `{{變數名稱}}` 引用之前 `save_as` 儲存的執行結果。

### AI 助理

- 輸入自然語言描述任務
- LLM 自動生成工作流 JSON（SSE 串流輸出）
- 生成完成後可點「送到編輯器」直接載入
- 需要設定 LLM API（OpenAI 相容介面）

### 排程管理

- **固定間隔**：每 N 秒執行一次
- **每天定時**：每天 HH:MM 執行一次
- 啟用/停用排程（不需刪除）
- 刪除排程（需輸入 DELETE 確認）

### 執行歷史

- 列出所有執行記錄（最多 50 筆）
- 查看每個節點的輸出和執行時間
- 查看執行期間的變數值

---

## 8. 擴展與客製化

### 新增 RPA 動作

**後端：** 在 `backend/actions.py` 的 `AVAILABLE_ACTIONS` dict 中新增：

```python
async def my_action(params: dict, variables: dict) -> Any:
    value = params.get('param1', '')
    # 你的邏輯
    return result

AVAILABLE_ACTIONS = {
    # ... 現有動作 ...
    'my_action': my_action,
}
```

**前端：** 在 `frontend/src/pages/Editor.tsx` 的 `ACTION_CATEGORIES` 中新增動作定義：

```typescript
{
  label: 'my_action',
  action: 'my_action',
  defaultParams: { param1: 'value' },
}
```

### 修改主題配色

CSS 變數定義在 `frontend/src/App.css`，修改 `--gold`、`--bg` 等變數即可全域生效。

### 修改 AI Prompt

工作流生成的 system prompt 在 `backend/llm_client.py` 的 `_WORKFLOW_SYSTEM_PROMPT`。

### 修改 API 位址

開發模式下前端 API 位址定義在各頁面頂部：
```typescript
const API = 'http://localhost:8010'
```
打包後由 FastAPI 直接 serve，API 呼叫使用同一個 port，不需修改。

---

## 9. 常見問題

### 打包後啟動空白或 404

**原因：** `backend/static/` 不存在（build script 沒執行成功）。

**解法：** 確認 `build.sh` 的 Step 2 有成功執行，
`backend/static/index.html` 應該存在。

---

### macOS：「無法開啟，因為無法驗證開發者」

```bash
xattr -cr backend/dist/RPA_Studio.app
```
或：系統設定 → 隱私權與安全性 → 點「仍要開啟」。

---

### 打包後 `ModuleNotFoundError`

PyInstaller 沒有偵測到某個動態 import。

```bash
# 在 build.sh 加入
--hidden-import 套件名稱
```

---

### Playwright 動作執行失敗

Playwright 瀏覽器 binary 無法打包進應用。目標機器需要：

```bash
pip install playwright
playwright install chromium
```

---

### pywebview 在 Linux 無法開啟

安裝 GTK / WebKit 系統套件（見「開發環境建立」→ Linux 章節）。

如果仍然失敗，`launcher.py` 有 fallback：會自動改為開啟系統瀏覽器。

---

### 排程執行後資料庫沒有更新

確認 `rpa.db` 的位置：
- 開發模式：`backend/rpa.db`
- 打包後（macOS）：`.app` 同層目錄的 `rpa.db`
- 打包後（Windows/Linux）：`RPA_Studio/` 資料夾旁的 `rpa.db`

---

### 虛擬環境指令速查

```bash
# 建立
python3 -m venv backend/.venv

# 啟動 (macOS/Linux)
source backend/.venv/bin/activate

# 啟動 (Windows)
backend\.venv\Scripts\activate.bat

# 關閉
deactivate

# 重裝所有套件
pip install -r backend/requirements.txt
```

---

*RPA Studio — Case 10  |  claude-rpa 學習專案*
