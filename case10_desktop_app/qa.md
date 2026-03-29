# Case 10: 完整 RPA 工具 — 學習問答

## Q1：Case 10 是什麼？包含哪些功能？

**A：**

Case 10 是一個**完全獨立、全功能的 RPA（機器人流程自動化）桌面工具**，整合了前 9 個 Case 的所有技術成果於單一應用。

### 五大功能模組：

| 頁面 | 功能 |
|------|------|
| **Dashboard（首頁）** | 統計概覽（工作流數、執行次數、成功率）、近期執行紀錄、快速執行按鈕 |
| **Editor（工作流編輯器）** | 視覺化 React Flow 畫布、拖曳動作庫、屬性面板、即時執行狀態、WebSocket 推送 |
| **AI Assistant（AI 助手）** | LLM 設定、截圖分析（視覺模型）、自然語言 → 工作流生成（SSE 串流）、自動載入至編輯器 |
| **Schedules（排程管理）** | 建立/啟用/停用/刪除排程，自動定時執行工作流 |
| **History（執行歷史）** | 最近 50 筆執行記錄，可展開查看每個節點的狀態、輸出、錯誤及最終 Variables |

### 支援的動作類型：
- **Control**：`log`、`wait`
- **Network**：`http_get`
- **Desktop**：`keyboard_type`、`mouse_click`、`screenshot`
- **Browser**：`browser_open`、`browser_click`、`browser_type`、`browser_get_text`、`browser_close`

---

## Q2：如何啟動 Case 10？

**A：**

### 後端（port 8010）
```bash
cd case10_desktop_app/backend
pip install -r requirements.txt
python main.py
```

### 前端（port 5173）
```bash
cd case10_desktop_app/frontend
npm install
npm run dev
```

瀏覽器開啟 `http://localhost:5173`。

---

## Q3：WorkflowDef JSON 格式是什麼？

**A：**

```json
{
  "name": "My Workflow",
  "nodes": [
    {"id": "n1", "action": "log", "params": {"message": "Hello"}, "label": "Start"},
    {"id": "n2", "action": "http_get", "params": {"url": "https://httpbin.org/get", "save_as": "resp"}}
  ],
  "edges": [
    {"from": "n1", "to": "n2", "condition": ""}
  ]
}
```

**重點：**
- `nodes[].id`：唯一字串，如 `"n1"`, `"n2"`
- `nodes[].action`：動作名稱（見上方動作清單）
- `nodes[].params`：key-value 物件，支援 `{{變數名}}` 替換語法
- `edges[].condition`：Python 表達式（空字串 = 無條件執行），例：`"status == 'success'"`

---

## Q4：WorkflowEngine 如何執行工作流？什麼是 BFS 拓撲執行？

**A：**

`WorkflowEngine` 使用**廣度優先搜索（BFS）+ 拓撲排序**執行工作流：

1. **建立 WorkflowGraph**：從邊（edges）建立 in-degree（入度）字典與鄰接表（adjacency list）
2. **找到根節點（roots）**：入度為 0 的節點是起始點，全部加入執行佇列（`asyncio.Queue`）
3. **執行循環**：
   - 從佇列取出節點，標記為 `running`
   - 呼叫 `run_action()` 執行
   - 標記為 `success` 或 `failed`，更新 `variables`
   - 評估後繼邊的條件（`condition`），滿足條件的後繼節點入度減 1，入度歸 0 者進入佇列
4. **on_result callback**：每個節點執行後立即廣播給所有 WebSocket 客戶端

**邊條件評估：**
```python
eval(condition, {"__builtins__": {}}, dict(variables))
```
在 variables 上下文中執行，失敗時預設為 True（寬鬆模式）。

---

## Q5：Variable 替換語法如何工作？

**A：**

在任意動作的字串參數中，使用 `{{變數名}}` 語法引用前面節點儲存的變數：

```json
{"id": "n1", "action": "http_get", "params": {"url": "https://wttr.in/{{city}}?format=3", "save_as": "weather"}},
{"id": "n2", "action": "log", "params": {"message": "天氣：{{weather}}"}}
```

如果變數 `city = "Taipei"`，則 n1 實際請求 `https://wttr.in/Taipei?format=3`，結果存入 `variables["weather"]`，n2 日誌輸出 `天氣：...`。

**實作細節（`actions.py`）：**
```python
re.sub(r"\{\{(\w+)\}\}", lambda m: str(variables.get(m.group(1), m.group(0))), value)
```

---

## Q6：WebSocket 即時推送如何實作？前端如何防止 React StrictMode 重複連線？

**A：**

**後端（main.py）：**
```python
_ws_clients: list[WebSocket] = []

async def _broadcast(msg: dict) -> None:
    for ws in _ws_clients:
        await ws.send_text(json.dumps(msg))
```
每個節點執行後呼叫 `_broadcast()`，所有已連線的 WebSocket 客戶端都收到節點結果。

**前端（Editor.tsx）：**
```typescript
const connectWS = useCallback(() => {
  let alive = true   // StrictMode 防重複旗標
  const ws = new WebSocket('ws://localhost:8010/ws/execution')
  ws.onopen = () => { if (alive) setWsConnected(true) }
  ws.onclose = () => {
    if (alive) { setWsConnected(false); setTimeout(connectWS, 3000) }
  }
  ws.onmessage = (ev) => {
    if (!alive) return  // StrictMode 舊 effect 的 WS 忽略訊息
    // 處理訊息...
  }
  return () => { alive = false; ws.close() }  // cleanup
}, [])
```

`alive` 旗標確保 React StrictMode 在開發模式下雙重執行 effect 時，舊的 WebSocket 回調不會更新 state。

---

## Q7：AI 助手的 SSE 串流（Server-Sent Events）如何實作？

**A：**

**後端（llm_client.py）** 使用 langchain-openai 的 `streaming=True` 模式，yield SSE 格式字串：
```python
for chunk in llm.stream(messages):
    yield f'data: {json.dumps({"type": "chunk", "content": token})}\n\n'
yield f'data: {json.dumps({"type": "done", "workflow": workflow_dict})}\n\n'
```

FastAPI 用 `StreamingResponse` 回傳：
```python
return StreamingResponse(event_generator(), media_type="text/event-stream")
```

**前端（AIAssistant.tsx）** 用 ReadableStream 讀取：
```typescript
const reader = res.body!.getReader()
const decoder = new TextDecoder()
let buffer = ''
while (true) {
  const { done, value } = await reader.read()
  if (done) break
  buffer += decoder.decode(value, { stream: true })
  const lines = buffer.split('\n')
  buffer = lines.pop() ?? ''
  for (const line of lines) {
    if (!line.startsWith('data: ')) continue
    const msg = JSON.parse(line.slice(6))
    if (msg.type === 'chunk') setStreamText(prev => prev + msg.content)
    else if (msg.type === 'done') setGeneratedWorkflow(msg.workflow)
  }
}
```

---

## Q8：SchedulerManager 如何實作？為何用 asyncio 而非外部排程套件？

**A：**

```python
class SchedulerManager:
    _tasks: dict[str, asyncio.Task] = {}

    def start(self, schedule_id, interval_seconds, workflow_dict, execute_fn):
        self.stop(schedule_id)  # 先停止舊的
        task = asyncio.create_task(self._run_loop(...))
        self._tasks[schedule_id] = task

    async def _run_loop(self, ...):
        await asyncio.sleep(interval_seconds)  # 等待第一個週期
        while True:
            await execute_fn(workflow_dict)
            await asyncio.sleep(interval_seconds)
```

**為何用 asyncio 而非 Celery/APScheduler？**
1. **零依賴**：asyncio 是 Python 標準函式庫，不需要額外安裝 Redis 或 RabbitMQ 作為訊息佇列
2. **整合簡單**：與 FastAPI 的 async 架構天然整合，不需要跨行程通訊
3. **足夠輕量**：RPA 工具的排程任務不需要分散式、持久化佇列的能力

---

## Q9：完整的 10 Case 學習旅程是什麼？

**A：**

| Phase | Case | 主題 | 核心技術 |
|-------|------|------|---------|
| Phase 1：輸入控制 | Case 1 | 鍵盤滑鼠監聽 | pynput, WebSocket |
| | Case 2 | 巨集錄製與重播 | pyautogui, SQLite |
| Phase 2：Web 自動化 | Case 3 | 瀏覽器自動化 | Playwright |
| | Case 4 | Web 資料擷取 | BeautifulSoup |
| Phase 3：螢幕辨識 | Case 5 | 螢幕辨識引擎 | mss, OpenCV, Tesseract |
| | Case 6 | 桌面應用自動化 | 模板匹配 + pyautogui |
| Phase 4：工作流引擎 | Case 7 | 工作流執行引擎 | DAG, 拓撲排序 |
| | Case 8 | 視覺化流程編輯器 | React Flow |
| Phase 5：AI 自動化 | Case 9 | AI 智慧自動化 | VLM, LLM, Ollama |
| **Phase 6：整合** | **Case 10** | **完整 RPA 工具** | **全技術棧整合** |

Case 10 是整個旅程的終點與成果展示——將所有 Phase 的技術整合進一個可直接使用的完整應用。
