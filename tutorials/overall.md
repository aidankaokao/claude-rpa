# RPA 自動化工具學習大綱

## 課程簡介

本課程透過 10 個獨立的實作案例（Case），從零開始建構一套桌面級 RPA（Robotic Process Automation）自動化工具。每個 Case 都是一個完整的專案，包含 Python 後端（FastAPI）、React 前端、以及逐步演進的自動化能力。最終整合為 Tauri 跨平台桌面應用程式。

## 技術棧

| 類別 | 技術 |
|------|------|
| 輸入控制 | pynput（監聽）、pyautogui（操作） |
| Web 自動化 | Playwright |
| 螢幕擷取 | mss、Pillow |
| 電腦視覺 | OpenCV (cv2) |
| OCR | Tesseract (pytesseract) |
| LLM | OpenAI API（相容介面，可替換 Gemini / Ollama） |
| 後端 API | FastAPI、uvicorn |
| 前端 | React、TypeScript、Vite |
| 流程編輯器 | React Flow (reactflow) |
| 桌面打包 | Tauri 2.0 |
| 資料庫 | SQLite（SQLAlchemy Core） |
| 語言 | Python 3.11+、TypeScript |

## 前置準備

1. 安裝 [Conda](https://docs.conda.io/) 並建立 Python 3.11+ 虛擬環境
2. 安裝 [Node.js](https://nodejs.org/) 18+（前端開發）
3. 安裝 [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) 引擎
   - macOS：`brew install tesseract`
   - Ubuntu：`apt install tesseract-ocr`
   - Windows：從 GitHub releases 下載安裝
4. 準備 OpenAI API Key（或相容的 LLM API）
5. macOS 使用者：System Settings → Privacy & Security → 開啟 Accessibility 與 Screen Recording 權限

---

## 學習路線圖

```
Phase 1: 基礎篇
┌─────────────────┐    ┌─────────────────┐
│  Case 1          │    │  Case 2          │
│  鍵盤滑鼠監聽    │ ──▶│  巨集錄製器      │
│  pynput 基礎     │    │  錄製 + 回放     │
└─────────────────┘    └─────────────────┘
                              │
Phase 2: Web 自動化篇          ▼
┌─────────────────┐    ┌─────────────────┐
│  Case 4          │    │  Case 3          │
│  Web 資料擷取    │◀── │  瀏覽器自動化    │
│  多頁爬取 + 匯出 │    │  Playwright 基礎 │
└─────────────────┘    └─────────────────┘
         │
Phase 3: 桌面自動化篇   ▼
┌─────────────────┐    ┌─────────────────┐
│  Case 5          │    │  Case 6          │
│  螢幕辨識        │ ──▶│  桌面自動化      │
│  CV + OCR        │    │  完整桌面控制    │
└─────────────────┘    └─────────────────┘
                              │
Phase 4: 工作流引擎篇          ▼
┌─────────────────┐    ┌─────────────────┐
│  Case 7          │    │  Case 8          │
│  工作流引擎      │ ──▶│  視覺化編輯器    │
│  Graph 執行引擎  │    │  React Flow 拖拉 │
└─────────────────┘    └─────────────────┘
                              │
Phase 5: AI 驅動篇             ▼
                       ┌─────────────────┐
                       │  Case 9          │
                       │  AI 智慧自動化   │
                       │  LLM + CV 整合   │
                       └─────────────────┘
                              │
Phase 6: 整合篇               ▼
                       ┌─────────────────┐
                       │  Case 10         │
                       │  桌面應用打包    │
                       │  Tauri 全端整合  │
                       └─────────────────┘
```

> Case 3-4 可互換順序，Case 5-6 建議按順序，其餘按順序推進。

---

## 各 Case 總覽

### Phase 1: 基礎篇

#### Case 1: 鍵盤滑鼠監聽器 (`case1_input_listener`)
- **情境**：建構一個即時輸入事件監聽器，在前端即時顯示所有鍵盤/滑鼠事件
- **核心概念**：pynput `Listener`（keyboard + mouse）、事件模型設計、WebSocket 即時推送、threading 與 async 整合
- **學到什麼**：
  - pynput 的事件監聽機制（`on_press`、`on_release`、`on_move`、`on_click`、`on_scroll`）
  - 跨平台輸入事件的抽象（Key enum vs KeyCode vs char）
  - WebSocket 將 Python 事件即時推送到 React 前端
  - macOS Accessibility 權限的處理
- **前端特色**：即時事件流面板（類似 Chrome DevTools 的 Event Listener），每個事件以卡片顯示類型、座標/按鍵、時間戳
- **教學文件**：[case1_input_listener.md](./case1_input_listener.md)

**資料夾結構**：
```
case1_input_listener/
  backend/
    main.py              # FastAPI + WebSocket endpoint
    listener.py          # pynput 監聽封裝（InputListener class）
    models.py            # InputEvent Pydantic 模型
    requirements.txt
  frontend/
    src/
      App.tsx
      EventMonitor.tsx   # 即時事件流面板
      EventMonitor.css
      main.tsx
    package.json
    vite.config.ts
    tsconfig.json
```

---

#### Case 2: 巨集錄製器 (`case2_macro_recorder`)
- **情境**：錄製使用者的鍵盤/滑鼠操作序列，儲存為 JSON，並能回放重現
- **核心概念**：事件錄製 → JSON 序列化 → 時間差回放、pyautogui 模擬操作、錄製檔管理
- **學到什麼**：
  - 從監聽事件到可回放動作的轉換邏輯（事件去噪、合併連續輸入）
  - pyautogui 的操作 API（`moveTo`、`click`、`typewrite`、`hotkey`）
  - 時間戳差值控制回放速度（1x / 2x / 0.5x）
  - JSON 格式的巨集定義標準（自訂 schema）
  - 巨集檔案的 CRUD 管理（SQLite 儲存 metadata + JSON 檔案儲存事件）
- **前端特色**：
  - 錄製控制列（Record / Stop / Play 按鈕 + 即時計時器）
  - 事件時間軸（可視化顯示錄製的事件序列，可單獨刪除/編輯事件）
  - 巨集管理清單（名稱、錄製時間、持續時間、事件數量）
- **教學文件**：[case2_macro_recorder.md](./case2_macro_recorder.md)

**資料夾結構**：
```
case2_macro_recorder/
  backend/
    main.py
    recorder.py          # MacroRecorder class（錄製狀態管理）
    player.py            # MacroPlayer class（回放引擎）
    models.py            # Macro / MacroEvent 模型
    database.py          # SQLite 巨集 metadata
    requirements.txt
  frontend/
    src/
      App.tsx
      RecorderPanel.tsx  # 錄製控制面板
      RecorderPanel.css
      Timeline.tsx       # 事件時間軸
      Timeline.css
      MacroList.tsx      # 巨集管理清單
      MacroList.css
      main.tsx
    package.json
    vite.config.ts
```

---

### Phase 2: Web 自動化篇

#### Case 3: 瀏覽器自動化控制 (`case3_browser_automation`)
- **情境**：透過 Playwright 控制瀏覽器，實現網頁表單自動填寫、按鈕點擊、頁面導航
- **核心概念**：Playwright async API、CSS/XPath 選擇器、等待策略、瀏覽器上下文管理
- **學到什麼**：
  - Playwright 核心概念（Browser → Context → Page 層次）
  - 元素定位策略（CSS selector、XPath、text、role、test-id 的優先順序）
  - 智慧等待（`wait_for_selector`、`wait_for_load_state`、`wait_for_url`）
  - 表單互動（填寫、選擇、checkbox、file upload）
  - 頁面截圖（全頁、元素、區域）
  - 動作的參數化設計（把硬編碼變成可配置）
- **前端特色**：
  - 瀏覽器控制面板（URL 列、前進/後退/重新整理、截圖按鈕）
  - 動作構建器（選擇動作類型 → 填寫參數 → 加入佇列 → 執行）
  - 即時截圖預覽（執行每個動作後截圖回傳顯示）
- **教學文件**：[case3_browser_automation.md](./case3_browser_automation.md)

**資料夾結構**：
```
case3_browser_automation/
  backend/
    main.py
    browser_manager.py   # Playwright 瀏覽器生命週期管理
    actions/
      __init__.py
      navigate.py        # 導航動作（goto、back、forward）
      interact.py        # 互動動作（click、fill、select）
      extract.py         # 提取動作（text、attribute、screenshot）
      wait.py            # 等待動作（selector、url、timeout）
    models.py
    requirements.txt
  frontend/
    src/
      App.tsx
      BrowserControl.tsx # 瀏覽器控制面板
      BrowserControl.css
      ActionBuilder.tsx  # 動作構建器
      ActionBuilder.css
      ScreenPreview.tsx  # 截圖預覽
      ScreenPreview.css
      main.tsx
    package.json
    vite.config.ts
```

---

#### Case 4: Web 資料擷取引擎 (`case4_web_scraper`)
- **情境**：自動化瀏覽多個頁面、擷取結構化資料、處理分頁/無限捲動、匯出 CSV/JSON
- **核心概念**：多頁面爬取策略、資料提取模式定義、分頁處理、結構化匯出
- **學到什麼**：
  - 分頁爬取（偵測「下一頁」按鈕 / URL pattern / 無限捲動）
  - 資料提取模式（定義欄位 → CSS selector → 批量提取 → 結構化）
  - 反偵測基礎（隨機延遲、User-Agent 設定、headless vs headed）
  - 錯誤處理（元素找不到、頁面 timeout、網路錯誤的 retry）
  - 匯出為 CSV / JSON / SQLite
  - 擷取任務的排程與進度追蹤
- **前端特色**：
  - 擷取規則設計器（視覺化定義資料欄位與對應 selector）
  - 擷取進度儀表板（已處理頁數、已擷取資料量、錯誤數）
  - 資料預覽表格（即時顯示已擷取的資料，支援排序/篩選）
  - 匯出按鈕（CSV / JSON）
- **教學文件**：[case4_web_scraper.md](./case4_web_scraper.md)

**資料夾結構**：
```
case4_web_scraper/
  backend/
    main.py
    scraper.py           # WebScraper class（爬取引擎）
    extractor.py         # DataExtractor（資料提取）
    exporter.py          # CSV / JSON / SQLite 匯出
    models.py            # ScrapeTask / ExtractRule / DataRow
    database.py          # 擷取任務與資料儲存
    requirements.txt
  frontend/
    src/
      App.tsx
      RuleDesigner.tsx   # 擷取規則設計器
      RuleDesigner.css
      ProgressPanel.tsx  # 擷取進度儀表板
      ProgressPanel.css
      DataPreview.tsx    # 資料預覽表格
      DataPreview.css
      main.tsx
    package.json
    vite.config.ts
```

---

### Phase 3: 桌面自動化篇

#### Case 5: 螢幕辨識引擎 (`case5_screen_recognition`)
- **情境**：截取螢幕畫面，用 OpenCV 模板匹配找到目標元素位置，用 OCR 讀取螢幕文字
- **核心概念**：mss 高速截圖、OpenCV `matchTemplate`、Tesseract OCR、影像前處理
- **學到什麼**：
  - mss 截圖（全螢幕、指定區域、指定螢幕）與效能比較
  - OpenCV 模板匹配：準備模板圖片 → `matchTemplate` → 閾值過濾 → 取得座標
  - 多尺度模板匹配（處理解析度差異）
  - OCR 前處理流程：灰階 → 二值化 → 降噪 → Tesseract
  - OCR 結果的結構化（bounding box + 文字 + 信心度）
  - 組合策略：先 OCR 找文字區域，再用 CV 精確定位圖示
- **前端特色**：
  - 螢幕即時預覽（WebSocket 推送低解析度截圖）
  - 模板管理面板（上傳/截取模板圖片、設定名稱與匹配閾值）
  - 匹配結果視覺化（在截圖上畫出匹配位置的紅框 + 信心度標籤）
  - OCR 結果面板（辨識出的文字 + bounding box 高亮）
- **教學文件**：[case5_screen_recognition.md](./case5_screen_recognition.md)

**資料夾結構**：
```
case5_screen_recognition/
  backend/
    main.py
    capture.py           # ScreenCapture class（mss 截圖封裝）
    matcher.py           # TemplateMatcher class（OpenCV 匹配）
    ocr_engine.py        # OCREngine class（Tesseract 封裝）
    preprocessor.py      # 影像前處理（灰階、二值化、降噪）
    models.py            # MatchResult / OCRResult 模型
    templates/           # 模板圖片儲存目錄
    requirements.txt
  frontend/
    src/
      App.tsx
      ScreenPreview.tsx  # 螢幕即時預覽
      ScreenPreview.css
      TemplatePanel.tsx  # 模板管理面板
      TemplatePanel.css
      MatchOverlay.tsx   # 匹配結果視覺化
      MatchOverlay.css
      OCRPanel.tsx       # OCR 結果面板
      OCRPanel.css
      main.tsx
    package.json
    vite.config.ts
```

---

#### Case 6: 桌面應用自動化 (`case6_desktop_automation`)
- **情境**：整合 Case 1–5 的能力，自動化一個完整的桌面應用操作流程（如：開啟記事本 → 輸入文字 → 儲存檔案）
- **核心概念**：視窗管理、影像定位 + 滑鼠操作組合、條件等待（等到特定畫面出現）、錯誤回復
- **學到什麼**：
  - 視窗管理 API（列舉視窗、啟動應用程式、切換前景、最大化/最小化）
  - 影像定位驅動的操作流程：截圖 → 找到按鈕 → 點擊 → 等待結果 → 驗證
  - 條件等待迴圈：`while not found: screenshot → match → sleep`
  - 超時處理與錯誤回復策略（重試 N 次、截圖存證、跳過/中止）
  - 完整桌面自動化流程的腳本化
- **前端特色**：
  - 自動化腳本編輯器（程式碼編輯器嵌入，Python 語法高亮）
  - 步驟執行追蹤器（每步執行的截圖 + 結果 + 耗時）
  - 錯誤日誌面板（失敗步驟的截圖 + 錯誤訊息 + 建議修正）
- **教學文件**：[case6_desktop_automation.md](./case6_desktop_automation.md)

**資料夾結構**：
```
case6_desktop_automation/
  backend/
    main.py
    window_manager.py    # 視窗管理（列舉、切換、調整）
    automation.py        # DesktopAutomation class（整合 capture + match + input）
    script_runner.py     # 腳本解析與執行
    models.py            # AutomationStep / ExecutionResult
    requirements.txt
  frontend/
    src/
      App.tsx
      ScriptEditor.tsx   # 自動化腳本編輯器
      ScriptEditor.css
      StepTracker.tsx    # 步驟執行追蹤器
      StepTracker.css
      ErrorLog.tsx       # 錯誤日誌面板
      ErrorLog.css
      main.tsx
    package.json
    vite.config.ts
```

---

### Phase 4: 工作流引擎篇

#### Case 7: 工作流執行引擎 (`case7_workflow_engine`) ✅
- **情境**：設計並實作一個基於有向圖（DAG）的工作流執行引擎，支援順序、條件分支、變數系統與 HTTP 動作
- **核心概念**：DAG + BFS 執行模型、`{{variable}}` 佔位符系統、安全條件求值、`@register_action` 插件架構
- **學到什麼**：
  - 工作流定義的 JSON Schema（nodes、edges、variables 三層結構）
  - BFS 執行引擎：從入度為 0 的節點出發 → 執行 → 依邊條件決定下一批節點
  - 為什麼用 BFS 而不是拓撲排序（條件分支需要在執行時才能決定走哪條路）
  - 動作插件架構：`@register_action("name")` 裝飾器 + `ACTION_REGISTRY` 查表
  - `{{var}}` 佔位符：regex 替換、整個字串是佔位符時保留原始型別
  - 安全條件求值器（不用 `eval()`，用 regex 解析 `>=`、`!=` 等運算符）
  - `loop.run_in_executor()` 把同步動作函數跑到執行緒池，避免阻塞 async 事件迴圈
  - WebSocket 不穩定的因應策略：`_live_results` + HTTP polling 作為保險
- **前端特色**：
  - JSON 工作流編輯器（原始 JSON 直接編輯，語法高亮）
  - 執行監控面板（節點卡片顯示即時狀態：金=執行中、綠=成功、紅=失敗、灰=等待）
  - 變數檢查器（即時顯示所有變數、可點擊編輯值、可新增/刪除）
  - 執行歷史清單（每次執行的結果摘要，可逐筆刪除）
- **教學文件**：[case7_workflow_engine.md](./case7_workflow_engine.md)

**資料夾結構**：
```
case7_workflow_engine/
  backend/
    main.py              # FastAPI port 8007，含 _live_results 即時快照
    engine/
      __init__.py
      graph.py           # WorkflowGraph（入度計算、start_nodes、successors）
      executor.py        # execute_workflow（BFS 執行迴圈）
      context.py         # ExecutionContext（{{var}} 解析、變數快照）
      conditions.py      # 安全條件求值（不用 eval）
    actions/
      __init__.py
      base.py            # @register_action decorator + ACTION_REGISTRY
      flow_actions.py    # wait、log、set_variable、noop
      data_actions.py    # calculate、string_format、counter
      http_actions.py    # http_get（用 urllib，不用 requests）
    models.py            # WorkflowDef / NodeDef / EdgeDef / NodeResult / NodeStatus
    database.py          # SQLite workflows + executions
    requirements.txt
  frontend/
    src/
      App.tsx            # WebSocket + HTTP polling 雙保險
      App.css
      JsonEditor.tsx     # JSON 工作流編輯器
      JsonEditor.css
      ExecutionMonitor.tsx # 節點執行狀態面板
      ExecutionMonitor.css
      VarInspector.tsx   # 變數檢查器（可編輯）
      VarInspector.css
      HistoryList.tsx    # 執行歷史清單
      HistoryList.css
      main.tsx
    package.json
    vite.config.ts
  qa.md
```

---

#### Case 8: 視覺化工作流編輯器 (`case8_visual_editor`) ✅
- **情境**：用 React Flow 建構拖拉式工作流設計介面，取代 Case 7 的手寫 JSON
- **核心概念**：React Flow 自訂節點、HTML5 Drag & Drop、Canvas ↔ WorkflowDef 雙向轉換、執行狀態視覺化
- **學到什麼**：
  - React Flow 核心：`useNodesState`/`useEdgesState`、`Handle`、自訂 `nodeTypes`
  - `nodeTypes` 必須用 `useMemo` 穩定引用，否則觸發無限重繪
  - HTML5 `dataTransfer.setData` 傳遞動作定義，`screenToFlowPosition` 轉換座標
  - Canvas（有位置/樣式）↔ WorkflowDef（純業務邏輯）無損往返轉換
  - 執行狀態從後端 `_live_results` → polling → `node.data.status` → 節點顏色的資料流
  - `ReactFlowProvider` 包裹使用 `useReactFlow()` hook 的元件
- **前端特色**：
  - React Flow 畫布（拖拉、縮放、連線、MiniMap）
  - 動作庫側邊欄（流程控制/變數操作/HTTP 三分類，可拖曳到畫布）
  - ActionNode：單一自訂節點型別，依分類顯示顏色邊框，執行時節點上狀態點即時變色
  - 節點屬性面板（右側，選取節點後出現：label、params key-value 編輯、出邊條件）
  - 工具列（執行、停止、儲存、工作流命名）
- **教學文件**：[case8_visual_editor.md](./case8_visual_editor.md)

**資料夾結構**：
```
case8_visual_editor/
  backend/
    main.py              # FastAPI port 8008（複製自 Case 7）
    engine/              # 完整複製 Case 7 執行引擎
    actions/             # 完整複製 Case 7 動作系統
    models.py
    database.py
    requirements.txt
  frontend/
    src/
      App.tsx            # 主應用：WS + polling、雙向轉換
      App.css
      ActionNode.tsx     # 單一自訂節點型別（分類顏色 + 狀態點）
      ActionNode.css
      FlowCanvas.tsx     # React Flow 畫布 + HTML5 drop zone
      FlowCanvas.css
      ActionLibrary.tsx  # 左側動作庫（可拖曳）
      ActionLibrary.css
      PropertyPanel.tsx  # 右側節點屬性編輯器
      PropertyPanel.css
      WorkflowList.tsx   # 已儲存工作流列表
      WorkflowList.css
      main.tsx
    package.json
    vite.config.ts
  qa.md
```

---

### Phase 5: AI 驅動篇

#### Case 9: AI 智慧自動化 (`case9_ai_automation`) ✅
- **情境**：整合 LLM 與截圖分析，實現「自然語言描述 → AI 生成工作流 → 執行」以及「截圖 → 視覺 LLM 識別 UI 元素」兩個獨立功能
- **核心概念**：多模態 LLM 截圖分析、SSE 串流、langchain-openai、OpenAI 相容介面、前端動態 LLM 設定
- **學到什麼**：
  - 多模態 LLM：截圖 base64 編碼 → `image_url` content block → LLM 識別 UI 元素
  - 自然語言 → WorkflowDef JSON：系統 prompt 內嵌格式範例、`temperature=0.3`、regex 防禦性解析
  - SSE（Server-Sent Events）：`StreamingResponse` 推送 LLM token，前端 `ReadableStream` 逐行解析
  - SSE vs WebSocket 選擇：LLM 串流用 SSE（單向夠用）、執行進度用 WS（需雙向）
  - langchain-openai `ChatOpenAI`：`invoke` / `stream`、`HumanMessage` / `SystemMessage`
  - OpenAI 相容介面：只改 `base_url` + `model` 即可切換 Ollama / OpenAI / Gemini
  - LLM 連線設定從前端輸入（不硬編碼後端），每次請求帶 `llm` 欄位動態建立客戶端
- **前端特色**：
  - 左側 AIPanel：LLM 設定折疊區（base_url、api_key、視覺/文字模型）、截圖分析、任務輸入、SSE 串流輸出
  - 中間 WorkflowViewer：截圖預覽 / JSON 編輯器切換
  - 右側 ExecutionPanel：節點狀態、變數、執行歷史
- **教學文件**：[case9_ai_automation.md](./case9_ai_automation.md)

**資料夾結構**：
```
case9_ai_automation/
  backend/
    main.py              # FastAPI port 8009，含 SSE /generate-workflow
    llm_client.py        # langchain-openai，接受動態 config 參數
    capture.py           # mss + Pillow 截圖 → base64 JPEG
    models.py            # 含 LLMConfig、AnalyzeRequest、GenerateRequest
    engine/              # 完整複製 Case 7 執行引擎
    actions/             # 完整複製 Case 7 動作系統
    database.py
    requirements.txt     # langchain-openai、langchain-core、mss、Pillow
  frontend/
    src/
      App.tsx            # llmConfig state，SSE 消費函數
      App.css
      AIPanel.tsx        # LLM 設定折疊區 + 截圖分析 + 任務輸入
      AIPanel.css
      WorkflowViewer.tsx # 截圖預覽 / JSON 編輯器
      WorkflowViewer.css
      ExecutionPanel.tsx # 節點狀態 + 變數 + 歷史
      ExecutionPanel.css
      main.tsx
    package.json
    vite.config.ts
  qa.md
```

---

### Phase 6: 整合篇

#### Case 10: 整合儀表板 (`case10_desktop_app`) ✅
- **情境**：建立統一儀表板，聚合前 9 個 Case 的服務狀態、管理排程、提供統一入口
- **核心概念**：多服務聚合模式、健康檢查、asyncio 排程器、SPA 頁面切換
- **學到什麼**：
  - 聚合模式（Aggregation Pattern）：中央服務統整多個微服務狀態
  - 健康檢查：fetch `/docs` + `AbortSignal.timeout()` 並行判斷各後端是否在線
  - 優雅降級（Graceful Degradation）：其他 Case 後端未啟動時仍可運作
  - 純 `useState` SPA 導覽（不使用 React Router）
  - asyncio 背景 Task 實作定時排程（不需要額外套件）
  - 前端聚合 vs 後端聚合的混合設計
- **前端特色**：
  - 左側收折式導覽列（Dashboard / Workflows / AI Assistant / Schedules / About）
  - Dashboard 頁：即時健康點（各 Case port 狀態）、統計卡片（工作流數、執行次數）、活動記錄
  - Workflows 頁：連結 Case 7（port 8007）與 Case 8（port 8008）的快速入口卡片
  - AI Assistant 頁：連結 Case 9（port 8009）的快速入口卡片
  - Schedules 頁：排程 CRUD（新增、啟用/停用、刪除）
  - About 頁：10 Case 學習旅程總覽
- **教學文件**：`case10_desktop_app/qa.md`

**資料夾結構**：
```
case10_desktop_app/
  backend/
    main.py              # FastAPI port 8010，活動記錄、排程、健康彙總
    database.py          # SQLite：schedules + activity_log
    scheduler.py         # asyncio 背景排程器
    models.py            # Pydantic 模型
    requirements.txt
  frontend/
    src/
      App.tsx            # 主應用 + 左側導覽 + 頁面切換
      App.css
      pages/
        Dashboard.tsx    # 健康檢查 + 統計 + 活動記錄
        Dashboard.css
        Workflows.tsx    # Case 7/8 入口卡片
        Workflows.css
        AIAssistant.tsx  # Case 9 入口卡片
        AIAssistant.css
        Schedules.tsx    # 排程 CRUD
        Schedules.css
        About.tsx        # 10 Case 學習旅程
        About.css
      main.tsx
    package.json
    vite.config.ts
  qa.md
```

---

## 專案結構

```
claude-rpa/
├── CLAUDE.md                      # 專案規範與指引
├── dev_plan.md                    # 開發計畫書（本文件）
├── refenrece/                     # 參考資料（UI 設計、程式碼模板）
│   ├── Chat.tsx                   # 前端聊天介面參考
│   ├── Chat.css                   # 設計系統參考
│   ├── CLAUDE.md                  # 原專案規範參考
│   └── tutorials/
│       └── overall.md             # AI Agent 課程大綱參考
├── tutorials/                     # 教學文件
│   ├── overall.md                 # 本文件（學習大綱）
│   ├── case1_input_listener.md
│   ├── case2_macro_recorder.md
│   └── ...
├── case1_input_listener/          # Case 1 完整專案
│   ├── backend/
│   ├── frontend/
│   └── ...
├── case2_macro_recorder/          # Case 2 完整專案
└── ...
```

## 啟動方式規範

每個 Case 包含啟動腳本，一個指令同時啟動後端 + 前端：

| 檔案 | 平台 | 用法 |
|------|------|------|
| `start.sh` | macOS / Linux | `bash start.sh` |
| `start.bat` | Windows | 雙擊或 `start.bat` |

後端在 `localhost:800X`（各 Case port 不同），前端在 `localhost:5173`。

**Case 10** 後端在 `localhost:8010`，前端同樣為 Vite dev server（`localhost:5173`）。

---

## 共用規範

### 設計系統
- 深藍金色主題（`--bg: #050d1a`、`--gold: #c8a96e`），深色預設 + `.light` 覆寫
- 字型：`Noto Sans TC`、`DM Mono`
- inline SVG 圖示（`viewBox="0 0 24 24"`、`stroke="currentColor"`）
- 動畫：`fadeUp`、`fadeIn`，easing `cubic-bezier(0.16, 1, 0.3, 1)`

### 後端
- Python 3.11+、FastAPI + uvicorn
- SQLAlchemy Core（不使用 ORM）
- Pydantic v2 模型驗證
- async 優先

### 資料庫
- SQLite + SQLAlchemy Core
- 設計時考慮 Postgres 相容性

---

## 開發進度

| Case | 狀態 | 備註 |
|------|------|------|
| Case 1 | ✅ 完成 | 鍵盤滑鼠監聽器（pynput + WebSocket） |
| Case 2 | ✅ 完成 | 巨集錄製器（錄製 + 回放 + 管理） |
| Case 3 | ✅ 完成 | 瀏覽器自動化控制（Playwright 基礎） |
| Case 4 | ✅ 完成 | Web 資料擷取引擎（多頁爬取 + 匯出） |
| Case 5 | ✅ 完成 | 螢幕辨識引擎（OpenCV + OCR） |
| Case 6 | ✅ 完成 | 桌面應用自動化（視覺步驟建構器 + 截圖追蹤） |
| Case 7 | ✅ 完成 | 工作流執行引擎（DAG + 條件分支 + 變數系統） |
| Case 8 | ✅ 完成 | 視覺化工作流編輯器（React Flow + 拖拉節點 + 即時執行狀態） |
| Case 9 | ✅ 完成 | AI 智慧自動化（langchain-openai + SSE 串流 + 前端動態 LLM 設定） |
| Case 10 | ✅ 完成 | 整合儀表板（多服務聚合 + 健康檢查 + asyncio 排程 + SPA 導覽） |
