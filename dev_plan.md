# RPA 自動化工具 — 從零開始建構：開發計畫書

## 專案願景

從零開始打造一套桌面級 RPA（Robotic Process Automation）自動化工具，最終能在不同平台上模擬人類操作（滑鼠點擊、鍵盤輸入、螢幕辨識），並提供視覺化工作流編輯器與 AI 智慧輔助。

---

## 技術棧選型

### 核心技術

| 類別 | 技術 | 授權 | 選型理由 |
|------|------|------|---------|
| 主要語言 | Python 3.11+ | PSF | 自動化生態最豐富，pyautogui / pynput / OpenCV 均為 Python 生態 |
| 輸入控制 | pynput（監聽）+ pyautogui（操作） | MIT / BSD | pynput 捕獲全域事件（錄製用），pyautogui 模擬操作（回放用），職責互補 |
| Web 自動化 | Playwright | Apache 2.0 | 比 Selenium 更現代，原生 async、auto-wait、多瀏覽器支援 |
| 螢幕擷取 | mss + Pillow | MIT / PIL | mss 截圖速度遠快於 pyautogui.screenshot()，Pillow 做影像處理 |
| 電腦視覺 | OpenCV (cv2) | Apache 2.0 | 模板匹配（template matching）、輪廓偵測，RPA 核心能力 |
| OCR | Tesseract (pytesseract) | Apache 2.0 | 成熟穩定、支援多語言；進階可搭配 EasyOCR |
| LLM | OpenAI API 相容介面 | — | 可替換為 Gemini / Ollama，三服務商設計 |
| 後端 API | FastAPI + uvicorn | MIT | async 原生、SSE 串流、WebSocket 支援 |
| 前端 | React + TypeScript + Vite | MIT | 現代前端標準，可復用深藍金色設計系統 |
| 流程編輯器 | React Flow (reactflow) | MIT | 成熟的拖拉式流程圖套件，社群活躍 |
| 桌面打包 | Tauri 2.0 | MIT / Apache 2.0 | 比 Electron 輕量 10 倍以上，可打包為原生桌面應用 |
| 資料庫 | SQLite (SQLAlchemy Core) | Public Domain | 單機部署簡單，設計時考慮 Postgres 相容性 |

### 關鍵取捨

**Tauri vs Electron vs PySide6**

- **Tauri 2.0**（選用）：打包約 2–5MB，記憶體佔用低。前端沿用 React，後端透過 sidecar 呼叫 Python process
- **Electron**：太重（150MB+），RPA 工具本身需低資源佔用，才不影響被自動化的應用
- **PySide6 (Qt)**：純 Python 但 UI 開發效率低於 Web 技術，設計系統難以復用

**pynput + pyautogui 雙套件策略**

- pynput 專責「監聽」（錄製），能捕獲全域鍵盤/滑鼠事件且不阻塞
- pyautogui 專責「操作」（回放），API 直覺（`click(x,y)`, `typewrite('text')`）

**OpenCV template matching vs 深度學習物件偵測**

- 前期以 template matching 為主（簡單、快速、無需訓練資料）
- Phase 5 引入多模態 LLM 做元素辨識，作為智慧升級

---

## 系統架構（最終形態）

```
┌─────────────────────────────────────────────────────────────────┐
│                    Tauri Desktop Shell                          │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │              React Frontend (Web View)                    │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌────────────────┐  │  │
│  │  │ 流程編輯器     │  │ 錄製控制面板  │  │ 執行監控儀表板 │  │  │
│  │  │ (React Flow)  │  │              │  │                │  │  │
│  │  └──────────────┘  └──────────────┘  └────────────────┘  │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌────────────────┐  │  │
│  │  │ 動作庫面板    │  │ 變數管理面板  │  │ 日誌檢視器     │  │  │
│  │  └──────────────┘  └──────────────┘  └────────────────┘  │  │
│  └───────────────────────────────────────────────────────────┘  │
│                          │ HTTP / WebSocket                     │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │              Python Backend (Sidecar Process)             │  │
│  │  ┌──────────┐  ┌───────────┐  ┌──────────┐  ┌─────────┐ │  │
│  │  │ FastAPI   │  │ Workflow  │  │ Action   │  │ Recorder│ │  │
│  │  │ Server    │  │ Engine    │  │ Registry │  │ Module  │ │  │
│  │  └──────────┘  └───────────┘  └──────────┘  └─────────┘ │  │
│  │  ┌──────────┐  ┌───────────┐  ┌──────────┐  ┌─────────┐ │  │
│  │  │ Screen   │  │ OCR       │  │ CV       │  │ AI      │ │  │
│  │  │ Capture  │  │ Engine    │  │ Matcher  │  │ Module  │ │  │
│  │  └──────────┘  └───────────┘  └──────────┘  └─────────┘ │  │
│  │  ┌──────────────────────────────────────────────────────┐│  │
│  │  │        Platform Adapters (Win / macOS / Linux)       ││  │
│  │  │  pyautogui │ pynput │ Playwright │ platform APIs     ││  │
│  │  └──────────────────────────────────────────────────────┘│  │
│  └───────────────────────────────────────────────────────────┘  │
│                          │ SQLite                               │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  workflows.db  │  execution_logs.db  │  templates.db      │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### 模組職責

| 模組 | 職責 |
|------|------|
| Workflow Engine | 基於有向圖的執行引擎：解析工作流定義 → 按拓撲順序執行節點 → 條件分支 → 迴圈 → 錯誤處理 |
| Action Registry | 動作插件系統：每個動作是一個 Python class，實現 `execute()` 方法，透過 decorator 註冊 |
| Recorder Module | 監聽鍵盤/滑鼠事件 → 轉換為動作序列 → 產生工作流定義 JSON |
| Screen Capture | mss 截圖 + 區域擷取 + 即時預覽 |
| OCR Engine | 螢幕文字辨識：截圖 → 前處理 → Tesseract → 結構化文字 |
| CV Matcher | 模板匹配：目標圖片 → OpenCV matchTemplate → 座標定位 |
| AI Module | LLM 決策（動態判斷下一步）+ 多模態視覺（元素辨識）+ 自然語言轉工作流 |
| Platform Adapters | 抽象層，處理 Win / macOS / Linux 的 API 差異（權限、座標系、螢幕縮放） |

---

## 分階段開發路線圖

### Phase 1：基礎篇 — 動作錄製與回放

**目標**：建立 RPA 最基本的能力 — 錄下使用者操作，然後回放。

**核心功能**：
- 鍵盤事件監聽與回放（按鍵、組合鍵、文字輸入）
- 滑鼠事件監聽與回放（移動、點擊、拖曳、滾輪）
- 事件序列的 JSON 序列化與反序列化
- 基礎計時控制（延遲、等待）
- FastAPI 後端提供錄製/回放 API
- React 前端提供錄製控制面板

**技術重點**：
- pynput `Listener` 的 threading 模型（監聽執行緒不能阻塞主執行緒）
- pyautogui 的 `FAILSAFE`（螢幕角落中斷）與 `PAUSE` 設定
- 跨平台座標系差異（macOS Retina 2x 縮放問題）
- 事件時間戳記與回放時的 sleep 精度

**資料結構**：
```json
{
  "events": [
    {"type": "mouse_move", "x": 500, "y": 300, "timestamp": 0.0},
    {"type": "mouse_click", "x": 500, "y": 300, "button": "left", "timestamp": 0.5},
    {"type": "key_press", "key": "h", "timestamp": 1.2},
    {"type": "key_press", "key": "i", "timestamp": 1.4}
  ],
  "metadata": {"recorded_at": "...", "duration": 5.2, "platform": "darwin"}
}
```

**對應 Case**：Case 1（鍵盤滑鼠監聽器）、Case 2（巨集錄製器）

---

### Phase 2：Web 自動化

**目標**：用 Playwright 控制瀏覽器，實現 Web 頁面自動化。

**核心功能**：
- Playwright 瀏覽器啟動/關閉/頁面導航
- CSS Selector / XPath 元素定位
- 表單填寫、按鈕點擊、下拉選單
- 頁面等待策略（元素出現、網路閒置、自訂條件）
- 截圖與頁面內容提取
- 多頁爬取、分頁處理、資料匯出

**技術重點**：
- Playwright async API 與 FastAPI 的 async 整合
- 動態頁面的等待策略（`wait_for_selector`、`wait_for_load_state`）
- iframe 處理、瀏覽器上下文隔離
- 反偵測基礎（隨機延遲、User-Agent）

**對應 Case**：Case 3（瀏覽器自動化控制）、Case 4（Web 資料擷取引擎）

---

### Phase 3：桌面 GUI 自動化

**目標**：超越瀏覽器，能夠自動化任意桌面應用程式。

**核心功能**：
- 螢幕截圖與區域擷取（mss 高速截圖）
- OpenCV 模板匹配（找到畫面上的按鈕/圖示位置）
- OCR 文字辨識（讀取螢幕上的文字）
- 基於影像的元素定位（截取目標元素圖片 → 在螢幕上搜尋）
- 視窗管理（列舉視窗、切換前景、調整大小）
- 條件等待（等到畫面出現特定圖案/文字才繼續）

**技術重點**：
- OpenCV `matchTemplate` 的相似度閾值調校
- OCR 前處理（灰階、二值化、降噪）對辨識率的影響
- 多螢幕/高 DPI 的座標轉換
- macOS 螢幕錄製權限（Accessibility / Screen Recording permission）

**對應 Case**：Case 5（螢幕辨識引擎）、Case 6（桌面應用自動化）

---

### Phase 4：視覺化工作流編輯器

**目標**：用拖拉式介面設計自動化流程，取代手寫 JSON。

**核心功能**：
- 基於有向圖的工作流執行引擎（順序、分支、迴圈、子流程）
- React Flow 拖拉式流程圖（節點 = 動作，邊 = 流程順序）
- 動作節點類型：基礎動作、條件分支、迴圈、等待、子流程
- 節點屬性面板（選取節點後編輯參數）
- 變數系統（全域變數、節點輸出傳遞）
- 工作流的 JSON 匯入/匯出
- 動作插件架構（`@register_action` decorator）

**技術重點**：
- React Flow 的 custom node 設計（每種動作一個 node component）
- 工作流引擎的拓撲排序與條件分支實現
- 變數的作用域管理（全域 vs 節點局部）
- 工作流執行狀態的即時回報（WebSocket 推送）

**對應 Case**：Case 7（工作流執行引擎）、Case 8（視覺化工作流編輯器）

---

### Phase 5：AI 驅動的智慧自動化

**目標**：整合 CV 與 LLM，讓 RPA 能「看懂」螢幕並「思考」下一步。

**核心功能**：
- 自然語言 → 工作流（描述任務，AI 生成自動化步驟）
- 螢幕截圖 + 多模態 LLM 分析（辨識螢幕元素）
- 智慧元素定位（結合 OCR + CV + LLM 的 fallback 策略）
- 執行錯誤時 LLM 輔助修復（截圖 + 錯誤訊息 → 建議修正方案）
- 動態決策節點（工作流中嵌入 LLM 判斷，依螢幕內容決定路徑）

**技術重點**：
- 多模態 LLM 的 prompt engineering（螢幕截圖 + 任務描述 → 結構化動作指令）
- Token 成本控制（截圖壓縮、區域裁切、只在需要時呼叫 LLM）
- LLM 輸出的結構化解析（JSON mode / function calling）
- fallback 策略：CV 匹配 → OCR 搜尋 → LLM 視覺分析（逐步升級）

**對應 Case**：Case 9（AI 智慧自動化）

---

### Phase 6：跨平台部署與生產級功能

**目標**：打包為可安裝的桌面應用程式，加入生產環境功能。

**核心功能**：
- Tauri 2.0 整合（Web frontend + Python sidecar）
- 跨平台打包（Windows .msi、macOS .dmg、Linux .AppImage）
- 排程執行（cron-like 定時觸發工作流）
- 執行日誌與統計（SQLite 儲存、成功/失敗率、截圖歷史）
- 工作流匯入匯出（分享與匯入社群流程）
- 錯誤回復策略（重試、截圖回報、自動回滾）
- 系統匣整合、全域快捷鍵

**技術重點**：
- Tauri sidecar：Rust 啟動 Python process，透過 HTTP 通訊
- Python 環境打包（PyInstaller 將後端打包為單一執行檔）
- macOS 權限請求的 UX 引導
- 持久化設定管理

**Tauri + Python 整合方案**：
```
Tauri App 啟動
  ├── 啟動 Web frontend (React)
  └── 啟動 Python sidecar (PyInstaller frozen binary)
       └── FastAPI server on localhost:random_port
            └── Frontend 透過 HTTP/WebSocket 通訊
```

**對應 Case**：Case 10（全端整合桌面應用）

---

## 關鍵設計決策

### 1. 前端通訊方式

| 場景 | 選擇 | 理由 |
|------|------|------|
| 即時事件監聽（錄製） | WebSocket | 雙向通訊，前端可送控制指令，後端持續推送事件 |
| 工作流執行進度 | WebSocket | 需要即時推送每個節點的執行狀態更新 |
| AI 對話串流 | SSE | 單向串流，與 LLM 串流一致 |

### 2. 螢幕截圖推送策略

- 推送低解析度縮圖（320×200）用於預覽，每 500ms 一張
- 使用者放大時才推送特定區域的全解析度截圖
- JPEG 壓縮（quality=50）傳輸

### 3. 工作流定義格式

採用 JSON：
- JSON 可直接被前端解析/產生（React Flow ↔ JSON ↔ 引擎）
- 與 LLM 的 JSON mode 輸出無縫對接
- SQLite 可直接儲存 JSON 字串

### 4. macOS 權限問題

- 首次啟動時引導使用者到 System Settings 授權
- 偵測權限狀態並在 UI 顯示提示
- 提供「測試權限」按鈕確認設定正確

---

## 開發進度追蹤

| Phase | Case | 狀態 | 說明 |
|-------|------|------|------|
| 1 | Case 1 | ✅ 完成 | 鍵盤滑鼠監聽器 |
| 1 | Case 2 | ✅ 完成 | 巨集錄製器 |
| 2 | Case 3 | ✅ 完成 | 瀏覽器自動化控制 |
| 2 | Case 4 | ✅ 完成 | Web 資料擷取引擎 |
| 3 | Case 5 | ✅ 完成 | 螢幕辨識引擎 |
| 3 | Case 6 | ✅ 完成 | 桌面應用自動化 |
| 4 | Case 7 | ✅ 完成 | 工作流執行引擎 |
| 4 | Case 8 | ⏳ 待開始 | 視覺化工作流編輯器 |
| 5 | Case 9 | ⏳ 待開始 | AI 智慧自動化 |
| 6 | Case 10 | ⏳ 待開始 | 全端整合桌面應用 |
