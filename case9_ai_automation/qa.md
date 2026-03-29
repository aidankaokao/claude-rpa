# Case 9 — AI 智慧自動化 學習問答

## Q1：Case 9 的主要目標是什麼？

Case 9 整合了 LLM（大型語言模型）到 RPA 自動化流程中，實現三個核心能力：

1. **視覺感知**：截取目前螢幕，將圖片以 base64 編碼傳給多模態 LLM（如 llava），讓 AI 識別畫面上的 UI 元素。
2. **自然語言轉工作流**：使用者用中文或英文描述想自動化的任務，LLM 自動生成符合 Case 7/8 格式的 WorkflowDef JSON。
3. **即時執行**：生成的工作流 JSON 直接交給 Case 7 的 DAG 執行引擎執行，並透過 WebSocket 即時顯示結果。

這個 case 的核心學習點是：**讓 AI 成為 RPA 的「大腦」**，用戶不需要手動設計工作流，只需描述目標即可。

---

## Q2：什麼是 SSE（Server-Sent Events）？為何 LLM 串流要用 SSE 而不是 WebSocket？

**SSE（Server-Sent Events）** 是一種單向的 HTTP 推送技術：服務端持續推送資料給客戶端，客戶端不能主動傳資料。

格式：
```
data: {"type": "chunk", "content": "Hello"}\n\n
data: {"type": "done", "workflow": {...}}\n\n
```

**為何 LLM 串流選 SSE 而非 WebSocket？**

| 特性 | SSE | WebSocket |
|------|-----|-----------|
| 協定 | HTTP/1.1（基於現有 HTTP） | 獨立的 WS 協定 |
| 方向 | 單向（伺服器 → 客戶端） | 雙向 |
| 實作 | FastAPI `StreamingResponse` 即可 | 需要 WebSocket endpoint |
| 適用場景 | LLM token 串流、進度通知 | 即時雙向互動（如聊天、遊戲） |
| 重連 | 瀏覽器自動重連 | 需手動處理 |

LLM 生成是「請求一次，伺服器持續吐資料」的模式，天然適合 SSE。WebSocket 的雙向能力在此是多餘的，且 SSE 實作更簡單。

在 Case 9 中，工作流執行進度用 **WebSocket**（需要即時雙向同步），而 LLM 生成用 **SSE**（只需伺服器推送 token）。

---

## Q3：如何把截圖傳給多模態 LLM？（base64 編碼）

**流程：**
1. 用 `mss` 截取螢幕 → 得到像素陣列
2. 用 `Pillow` 轉成 JPEG 格式並壓縮（quality=60，降低資料量）
3. 用 `base64.b64encode` 編碼成字串

```python
# capture.py
with mss.mss() as sct:
    screenshot = sct.grab(sct.monitors[1])
    img = Image.frombytes("RGB", screenshot.size, screenshot.bgra, "raw", "BGRX")
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=60)
    b64 = base64.b64encode(buf.getvalue()).decode()
```

4. 呼叫 LLM 時，在 messages 的 content 中加入 image_url 類型：

```python
messages=[{
    "role": "user",
    "content": [
        {"type": "text", "text": prompt},
        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}}
    ]
}]
```

`data:image/jpeg;base64,{b64}` 是 Data URL 格式，讓模型直接從記憶體讀取圖片，不需要上傳到外部服務器。

---

## Q4：如何讓 LLM 穩定輸出 JSON？（Prompt Engineering）

**問題**：LLM 預設會「解釋」它在做什麼，而不是只輸出 JSON，導致解析失敗。

**技巧 1：在系統 prompt 明確限制輸出格式**
```
Return ONLY the JSON, no explanation
```

**技巧 2：提供完整的 JSON 結構範例**

將 WorkflowDef 的格式（包含 nodes、edges 的完整範例）放在 prompt 中，讓 LLM 有「模板」可遵循。

**技巧 3：降低 temperature**

```python
temperature=0.3  # 越低 → 輸出越確定、越少創意發散
```

**技巧 4：用 regex 提取 JSON（防禦性解析）**

即使 LLM 在 JSON 前後加了解說文字，仍可提取：
```python
import re, json
match = re.search(r'\{[\s\S]*\}', full_text)
if match:
    wf = json.loads(match.group())
```

**技巧 5：列出所有可用 action 及其參數格式**

避免 LLM 「發明」不存在的 action 名稱，明確列出 `log`, `wait`, `http_get` 等。

---

## Q5：OpenAI 相容介面是什麼？如何切換不同模型？

**OpenAI 相容介面**是一種 API 規範：許多 LLM 服務（Ollama、Gemini、Together.ai 等）都實作了與 OpenAI API 相同的請求/回應格式，因此只需更換 `base_url` 和 `model` 名稱，程式碼本身不需要修改。

**在 Case 9 中，設定從前端 UI 輸入**（AIPanel 左側「LLM 連線設定」折疊區）：

| 服務 | Base URL | API Key | 視覺模型 | 文字模型 |
|------|----------|---------|---------|---------|
| Ollama 本地 | `http://localhost:11434/v1` | `ollama` | `llava` | `llama3` |
| OpenAI | `https://api.openai.com/v1` | `sk-...` | `gpt-4o` | `gpt-4o-mini` |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/openai/` | Gemini Key | `gemini-1.5-flash` | `gemini-1.5-flash` |

每次呼叫 `/analyze-screen` 或 `/generate-workflow` 時，前端都把這組設定附在 request body 的 `llm` 欄位送到後端，後端動態建立 `ChatOpenAI` 客戶端，不讀取任何環境變數。這樣同一套後端程式碼不需要重啟就能切換 LLM 供應商。

---

## Q6：Case 9 的完整資料流是什麼？

```
使用者操作
    │
    ▼
[1] 截圖（mss）
    → JPEG → base64 編碼
    → POST /analyze-screen
    │
    ▼
[2] 視覺 LLM（llava）
    → 識別 UI 元素：buttons, inputs, text...
    → 回傳 {elements: [...], page_description: "..."}
    → 前端 AIPanel 顯示分析結果
    │
    ▼
[3] 使用者輸入任務描述（自然語言）
    → POST /generate-workflow（SSE）
    │
    ▼
[4] 文字 LLM（llama3）
    → 系統 prompt 包含 WorkflowDef 格式說明
    → LLM 生成 WorkflowDef JSON（串流 token）
    → SSE 推送每個 chunk 到前端（WorkflowViewer 即時顯示）
    → SSE done 事件：解析完整 JSON
    │
    ▼
[5] 使用者確認（可在 JSON 編輯器手動修改）
    → 點擊「執行」
    → POST /execute（傳送 WorkflowDef JSON）
    │
    ▼
[6] DAG 執行引擎（同 Case 7）
    → WorkflowGraph 建圖 + 拓撲排序
    → BFS 執行節點（log, wait, http_get...）
    → NodeResult 透過 WebSocket 即時推送
    │
    ▼
[7] 前端 ExecutionPanel
    → 節點狀態（pending/running/success/failed）
    → 最終變數值
    → 執行歷史（SQLite）
```

**關鍵設計決策**：
- 截圖在後端進行（避免瀏覽器安全限制）
- LLM 呼叫在 `run_in_executor` 中執行（避免阻塞 asyncio 事件迴圈）
- SSE 用於 LLM 串流，WebSocket 用於執行進度
- 前端可直接編輯 JSON（LLM 輸出只是起點，使用者有最終控制權）
- LLM 連線設定由前端傳入，不硬編碼在後端，方便隨時切換模型

---

## Q7：這個 Case 的主要目的是什麼？一般用於什麼情境？

**主要目的：讓 AI 成為 RPA 的「大腦」，降低建立自動化流程的門檻**

傳統 RPA（Case 1–8）的瓶頸是：使用者必須知道每個步驟要做什麼、怎麼填參數、如何設計流程。Case 9 把這個負擔轉移給 AI：使用者只需要用自然語言說「我想做什麼」，AI 負責規劃步驟、產出可執行的工作流。

### 三個核心能力與適用情境

**1. 截圖 + 視覺 LLM 分析（`/analyze-screen`）**

| 情境 | 說明 |
|------|------|
| 舊系統操作輔助 | 面對沒有 API 的系統（如 SAP、ERP、VB 遺留系統），讓 AI 先「看懂」畫面，識別按鈕、輸入框的位置與功能 |
| 自動化腳本驗證 | 執行自動化後截圖給 LLM，讓 AI 確認「畫面上是否出現預期結果」 |
| 無障礙輔助 | 解析複雜介面，轉換為結構化描述 |

**2. 自然語言 → 工作流生成（`/generate-workflow`）**

| 情境 | 說明 |
|------|------|
| 快速 prototyping | IT 人員用一句話快速生成流程草稿，再手動微調 |
| 非技術使用者操作 | 業務人員描述「每天早上取得今日匯率並記錄」，系統自動生成含 `http_get` + `log` 的工作流 |
| 重複性任務模板化 | 描述常見流程（填表、查詢、整合），AI 生成可反覆使用的工作流模板 |

**3. AI 生成 + 人工確認 + 引擎執行（完整閉環）**

Case 9 的最大價值不是「全自動」，而是「**AI 起草，人工確認，引擎執行**」的分工模式：
- AI 負責繁瑣的流程設計（容易出錯的部分）
- 人負責確認邏輯是否正確（高價值的判斷）
- 引擎負責可靠執行（不疲勞、不出錯）

### 與前幾個 Case 的差異

| | Case 6（桌面自動化） | Case 7/8（工作流引擎） | Case 9（AI 智慧自動化） |
|---|---|---|---|
| 流程設計者 | 人（手動設定座標/步驟） | 人（手寫 JSON 或拖拉節點） | AI（自然語言生成） |
| 適合對象 | 開發者 | 進階使用者 | 所有人 |
| 靈活性 | 高（完全自訂） | 中（受限於可用動作） | 中（受限於 prompt 品質） |
| 門檻 | 高 | 中 | 低 |

### 限制與注意事項

- LLM 生成的工作流**不保證正確**，必須在執行前確認 JSON 內容
- 複雜分支邏輯（多層條件）LLM 容易生成錯誤，需要手動調整
- 視覺分析的準確度依賴模型能力（`gpt-4o` > `llava`）
- 含敏感資訊的截圖（密碼、個資）不應傳送給外部 LLM 服務
