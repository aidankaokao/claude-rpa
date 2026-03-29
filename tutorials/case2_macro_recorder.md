# Case 2: 巨集錄製器

## 學習目標

在 Case 1 我們學會「監聽」輸入事件。Case 2 進一步把事件**儲存下來**，然後用 `pyautogui` **重播**，完成 RPA 最基本的能力：錄製 + 回放。

## 你會學到

| 概念 | 說明 |
|------|------|
| 錄製狀態機 | idle → recording → saved，三個狀態的切換邏輯 |
| 事件序列化 | 把事件 + 時間戳存成 JSON，設計可回放的資料格式 |
| pyautogui 回放 | 用 `moveTo`、`click`、`keyDown`/`keyUp` 重現操作 |
| 回放速度控制 | 把 timestamp delta 除以 speed factor |
| 跨平台按鍵映射 | pynput key 名稱 → pyautogui key 名稱的對應表 |
| SQLite 持久化 | 儲存巨集 metadata，JSON 存事件序列 |
| 非同步 + 執行緒 | pyautogui 是阻塞式，需在 thread 中執行避免卡住 FastAPI |

## 核心概念解析

### 1. 錄製狀態機

```
idle ──[start_record]──▶ recording ──[stop_record]──▶ idle
                              │                          ▲
                              └──[save(name)]────────────┘
                                  寫入 SQLite
```

錄製中：pynput 監聽事件 → 附加到 `_events` 清單 + 推送到 WebSocket（即時顯示）
停止後：events 保留在記憶體，等前端送來名稱後存入 SQLite

### 2. 事件 JSON 格式（可回放設計）

每個事件帶 `timestamp`（相對於錄製開始的秒數），回放時計算相鄰事件的時間差來 `sleep`：

```json
{
  "id": "uuid",
  "name": "登入流程",
  "duration": 8.3,
  "event_count": 42,
  "platform": "darwin",
  "events": [
    {"type": "mouse_move",  "x": 500, "y": 300, "timestamp": 0.0},
    {"type": "mouse_click", "x": 500, "y": 300, "button": "left", "pressed": true,  "timestamp": 0.5},
    {"type": "mouse_click", "x": 500, "y": 300, "button": "left", "pressed": false, "timestamp": 0.6},
    {"type": "key_press",   "key": "h", "timestamp": 1.2},
    {"type": "key_release", "key": "h", "timestamp": 1.3}
  ]
}
```

### 3. 回放速度控制

```python
delta = (event.timestamp - prev_timestamp) / speed
time.sleep(max(0, delta))
```

speed = 1.0 → 原速；speed = 2.0 → 快兩倍（等待時間減半）；speed = 0.5 → 慢半倍

### 4. pyautogui 與 pynput 的按鍵名稱差異

pynput 回報的是系統原生名稱（`ctrl_l`、`shift`），pyautogui 用不同的名稱（`ctrl`、`shift`）。需要一個對應表：

```python
KEY_MAP = {
    'ctrl_l': 'ctrl', 'ctrl_r': 'ctrl',
    'shift':  'shift', 'shift_l': 'shift', 'shift_r': 'shift',
    'alt_l':  'alt',   'alt_r':  'alt',
    'cmd':    'command', 'cmd_r': 'command',   # macOS
    'super_l':'winleft', 'super_r': 'winright', # Windows
    'enter':  'enter', 'space': 'space',
    'backspace': 'backspace', 'delete': 'delete',
    'tab':    'tab',   'esc':   'escape',
    'up': 'up', 'down': 'down', 'left': 'left', 'right': 'right',
    # f1–f12 同名，不需映射
}
```

單一字元（`a`、`b`、`1`）直接傳給 pyautogui，不需映射。

### 5. pyautogui FAILSAFE

pyautogui 預設開啟 **FAILSAFE**：把滑鼠移到螢幕左上角 (0, 0) 會拋出 `FailSafeException`，強制中止回放。這是安全機制，建議保留。

### 6. 非同步 + 執行緒架構

```
FastAPI (async event loop)
  │
  ├── WebSocket handler (async)
  │     └── 從 status_queue 讀取 → 推送給前端
  │
  └── MacroPlayer.play() ──── 啟動背景 Thread
                                    │
                              pyautogui 阻塞操作
                              (sleep + moveTo + click + keyDown...)
                                    │
                              asyncio.run_coroutine_threadsafe()
                              → 推送進度到 status_queue
```

## 架構圖

```
┌────────────────────────────────────────────────┐
│                React Frontend                  │
│  ┌──────────────┐  ┌────────────────────────┐  │
│  │  MacroList   │  │    RecorderPanel        │  │
│  │              │  │  ┌─────────────────┐   │  │
│  │ [登入流程]   │  │  │ REC ● STOP ▶    │   │  │
│  │ [表單填寫]   │──│▶ │ 00:05  speed 1x │   │  │
│  │ [資料匯出]   │  │  └─────────────────┘   │  │
│  │              │  │  ┌─────────────────┐   │  │
│  │  [+ 新錄製]  │  │  │  Event Timeline  │   │  │
│  └──────────────┘  │  │  CLICK (500,300) │   │  │
│                     │  │  KEY ↓ h        │   │  │
│                     │  │  KEY ↑ h        │   │  │
│                     │  └─────────────────┘   │  │
│                     └────────────────────────┘  │
│                    WebSocket /ws/recorder        │
└────────────────────────────────────────────────┘
                           │
┌──────────────────────────┼─────────────────────┐
│  Python Backend          │                     │
│  ┌───────────────────────▼──────────────────┐  │
│  │         WebSocket Manager                │  │
│  │   command → recorder/player              │  │
│  │   status_queue → 廣播給前端              │  │
│  └──────────┬─────────────────┬─────────────┘  │
│             │                 │                 │
│  ┌──────────▼──────┐  ┌───────▼─────────────┐  │
│  │  MacroRecorder  │  │   MacroPlayer        │  │
│  │  (pynput)       │  │   (pyautogui thread) │  │
│  └─────────────────┘  └─────────────────────┘  │
│  ┌─────────────────────────────────────────┐    │
│  │        SQLite (macros.db)               │    │
│  │  macros: id, name, duration, events...  │    │
│  └─────────────────────────────────────────┘    │
└─────────────────────────────────────────────────┘
```

## 檔案結構

```
case2_macro_recorder/
├── backend/
│   ├── main.py          # FastAPI + WebSocket + REST /macros
│   ├── recorder.py      # MacroRecorder（含 InputListener，複製自 Case 1）
│   ├── player.py        # MacroPlayer（pyautogui 回放引擎）
│   ├── database.py      # SQLite CRUD（巨集儲存）
│   ├── models.py        # Pydantic 模型
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── RecorderPanel.tsx  # 錄製控制 + 即時事件流
│   │   ├── RecorderPanel.css
│   │   ├── MacroList.tsx      # 已儲存巨集清單
│   │   ├── MacroList.css
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── start.sh             # macOS/Linux 一鍵啟動
├── start.bat            # Windows 一鍵啟動
└── qa.md
```

## 啟動方式

```bash
# macOS / Linux
bash start.sh

# Windows
start.bat
```

後端 `http://localhost:8002`，前端 `http://localhost:5173`。

> 首次執行需先安裝依賴：
> ```bash
> cd backend && pip install -r requirements.txt
> ```

## WebSocket 通訊協定

### 前端 → 後端（指令）

```json
{ "command": "start_record" }
{ "command": "stop_record" }
{ "command": "save_record", "name": "我的巨集" }
{ "command": "play", "macro_id": "uuid", "speed": 1.0 }
{ "command": "stop_play" }
{ "command": "ping" }
```

### 後端 → 前端（事件/狀態）

```json
{ "type": "status",       "recording": false, "playing": false }
{ "type": "record_event", "event": { ...InputEvent } }
{ "type": "play_progress","index": 5, "total": 42 }
{ "type": "play_done" }
{ "type": "error",        "message": "..." }
```

## 延伸思考

1. **錄製時如何過濾雜訊？** 快速移動滑鼠會產生大量 `mouse_move` 事件，回放時不一定全部需要。如何做智慧壓縮（例如只保留每 100ms 一個移動點）？
2. **回放失敗怎麼辦？** 如果螢幕解析度不同，座標可能對不上。如何加入「找不到目標時暫停等待使用者確認」的機制？
3. **如何讓巨集更穩健？** 純座標回放很脆弱（畫面版面改了就失效）。Case 5 的螢幕辨識 + Case 8 的工作流引擎會解決這個問題。
