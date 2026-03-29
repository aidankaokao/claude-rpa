# Case 3: 瀏覽器自動化控制

## 學習目標

Case 1–2 控制的是桌面層（pynput + pyautogui）。Case 3 進入 **Web 層**：用 Playwright 直接操控瀏覽器，精準執行每個操作，不依賴螢幕座標。

## 你會學到

| 概念 | 說明 |
|------|------|
| Browser → Context → Page | Playwright 三層架構與生命週期 |
| CSS / XPath Selector | 精準定位 DOM 元素的選擇器策略 |
| 智慧等待 | `wait_for_selector`、`domcontentloaded`，不用固定 sleep |
| 表單互動 | `fill`、`click`、`select_option`、`press` |
| 截圖 | 每個動作後自動截圖，即時回傳到前端 |
| async/await | Playwright 完全非同步 API，與 FastAPI 深度整合 |
| 動作插件架構 | 依 ActionType 分發到對應 handler，方便後續擴充 |

## 核心概念解析

### 1. Playwright 三層架構

```
async_playwright()
  └── Browser          ← Chromium 程序（一個）
        └── BrowserContext  ← 隔離會話（cookie/storage 各自獨立）
              └── Page        ← 單一分頁（本 Case 用一個）
```

為什麼要有 Context？可以開多個 Context 模擬不同用戶（不同登入狀態），互不干擾。

### 2. 選擇器策略（優先順序建議）

| 優先順序 | 選擇器 | 範例 | 適用時機 |
|----------|--------|------|---------|
| 1 | data-testid | `[data-testid="submit"]` | 有 test 屬性時最穩定 |
| 2 | role | `button[role="button"]` | 語意化 HTML |
| 3 | text | `text=登入` | 按文字內容找 |
| 4 | CSS class | `button.submit-btn` | class 穩定時 |
| 5 | CSS id | `#username` | 有唯一 id 時 |
| 6 | XPath | `//button[text()='Submit']` | 複雜結構最後手段 |

### 3. 智慧等待 vs 固定 sleep

```python
# ✗ 不好：固定等待，慢且不可靠
time.sleep(3)

# ✓ 好：等元素出現才繼續（最多等 10 秒）
await page.wait_for_selector('.result-list', timeout=10000)

# ✓ 好：等頁面載入完成
await page.goto(url, wait_until='domcontentloaded')
```

### 4. 動作執行流程

```
POST /actions/execute
  ↓
main.py → execute_action(page, action)
  ↓
actions/__init__.py → 依 ActionType 分發
  ↓
navigate.py / interact.py / extract.py / wait.py
  ↓
ActionResult（success, error, current_url, title）
  ↓
main.py 補上截圖（screenshot_b64）
  ↓
回傳給前端 + 廣播給 WebSocket 客戶端
```

### 5. WebSocket 事件

| 事件 | 觸發時機 | 用途 |
|------|---------|------|
| `status` | 連線時、啟動/停止瀏覽器時 | 同步瀏覽器狀態 |
| `nav_change` | 頁面導航（頁面跳轉、前進後退）| 即時更新 URL/title |
| `action_result` | 每個動作執行完 | 廣播動作結果（不含截圖） |

## 系統架構

```
┌─────────────────────────────────────────────┐
│               React 前端                     │
│  BrowserControl │ ActionBuilder │ ScreenPreview│
│       ↕ REST    │    ↕ REST     │   ← WS/REST │
└───────────────────────────────────────────────┘
                        ↕
┌─────────────────────────────────────────────┐
│           FastAPI 後端（port 8003）           │
│  POST /browser/start  POST /browser/stop     │
│  POST /actions/execute  WS /ws               │
│                   ↕                          │
│           BrowserManager                     │
│       (Playwright 生命週期管理)              │
│                   ↕                          │
│    actions/ (navigate/interact/extract/wait) │
└─────────────────────────────────────────────┘
                        ↕
              Chromium（有頭模式）
```

## 啟動方式

### 前置安裝

```bash
# 1. 安裝 Python 依賴
cd case3_browser_automation/backend
pip install -r requirements.txt

# 2. 安裝 Chromium 瀏覽器（只需執行一次）
playwright install chromium

# 3. 安裝前端依賴
cd ../frontend
npm install
```

### 啟動

```bash
# macOS / Linux
bash case3_browser_automation/start.sh

# Windows
case3_browser_automation\start.bat
```

後端：`http://localhost:8003`
前端：`http://localhost:5173`

## 實作練習

1. **導航到 Google**：動作類型選「導航」，URL 填 `google.com`
2. **填寫搜尋框**：類型「填寫」，selector `textarea[name="q"]`，value `Playwright`
3. **按下搜尋**：類型「按鍵」，selector `textarea[name="q"]`，key `Enter`
4. **等待結果**：類型「等待元素」，selector `#search`
5. **取得第一個結果標題**：類型「取得文字」，selector `h3`

## 資料夾結構

```
case3_browser_automation/
  backend/
    main.py               # FastAPI + WebSocket + REST endpoints
    browser_manager.py    # BrowserManager（Playwright 生命週期）
    actions/
      __init__.py         # 動作分發器
      navigate.py         # 導航動作（goto）
      interact.py         # 互動動作（click/fill/select/hover/press_key/scroll）
      extract.py          # 提取動作（get_text/screenshot）
      wait.py             # 等待動作（wait_selector/wait_timeout）
    models.py             # ActionType / BrowserAction / ActionResult
    requirements.txt
  frontend/
    src/
      App.tsx             # 根元件 + WebSocket + 狀態管理
      App.css             # 佈局 + CSS 變數
      BrowserControl.tsx  # 瀏覽器狀態顯示 + 啟動/停止
      BrowserControl.css
      ActionBuilder.tsx   # 動作構建表單 + 執行紀錄
      ActionBuilder.css
      ScreenPreview.tsx   # 截圖預覽 + 狀態列
      ScreenPreview.css
      main.tsx
    package.json
    vite.config.ts
    tsconfig.json
  start.sh
  start.bat
  qa.md
```
