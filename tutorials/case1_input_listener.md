# Case 1: 鍵盤滑鼠監聽器

## 學習目標

建構一個即時輸入事件監聽器：Python 後端用 pynput 監聽全域鍵盤/滑鼠事件，透過 WebSocket 即時推送到 React 前端顯示。

這是 RPA 的第一步 —— 在模擬操作之前，必須先學會「感知」使用者的操作。

## 你會學到

| 概念 | 說明 |
|------|------|
| pynput Listener | 全域鍵盤/滑鼠事件監聽（`on_press`、`on_release`、`on_move`、`on_click`、`on_scroll`） |
| 事件模型設計 | 用 Pydantic 定義統一的 `InputEvent` 結構 |
| WebSocket | FastAPI WebSocket endpoint，後端持續推送事件到前端 |
| threading + async | pynput 的監聽執行緒與 FastAPI async 事件迴圈的整合 |
| 跨平台差異 | macOS Accessibility 權限、Key enum vs KeyCode 的處理 |

## 核心概念解析

### 1. pynput 的事件監聽機制

pynput 提供兩個 Listener：`keyboard.Listener` 和 `mouse.Listener`。它們各自在獨立的背景執行緒中運行，透過 callback 回報事件。

```python
from pynput import keyboard, mouse

# 鍵盤監聽
def on_press(key):
    print(f"按下: {key}")

def on_release(key):
    print(f"放開: {key}")

# 滑鼠監聯
def on_move(x, y):
    print(f"移動: ({x}, {y})")

def on_click(x, y, button, pressed):
    print(f"點擊: ({x}, {y}) {button} {'按下' if pressed else '放開'}")

def on_scroll(x, y, dx, dy):
    print(f"滾輪: ({x}, {y}) delta=({dx}, {dy})")
```

**重點**：Listener 的 callback 在監聽執行緒中執行，不能直接 `await` async 函式。需要用 `asyncio.run_coroutine_threadsafe()` 將事件送回 FastAPI 的事件迴圈。

### 2. Key 的類型處理

pynput 的按鍵有兩種類型：
- `keyboard.Key`：特殊鍵（Key.ctrl、Key.shift、Key.enter 等）
- `keyboard.KeyCode`：一般字元鍵（有 `.char` 屬性）

```python
def key_to_string(key):
    if isinstance(key, keyboard.Key):
        return key.name          # "ctrl_l", "shift", "enter"
    elif isinstance(key, keyboard.KeyCode):
        return key.char or ""    # "a", "b", "1"
    return str(key)
```

### 3. WebSocket 即時推送

FastAPI 的 WebSocket endpoint 接收前端連線，後端持續推送事件：

```python
@app.websocket("/ws/events")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    # 將此 websocket 加入廣播清單
    # 當 pynput 捕獲事件時，透過此連線推送 JSON
```

### 4. macOS 權限

macOS 需要在 System Settings → Privacy & Security → Accessibility 中授權終端機（Terminal / iTerm2）才能監聽全域事件。未授權時 pynput 無法捕獲事件但不會報錯。

## 架構圖

```
┌──────────────────────────────────┐
│           React Frontend          │
│  ┌────────────────────────────┐  │
│  │     EventMonitor.tsx       │  │
│  │  ┌──────┐ ┌─────────────┐ │  │
│  │  │控制列│ │ 事件流面板   │ │  │
│  │  │Start │ │ ┌─────────┐ │ │  │
│  │  │Stop  │ │ │ event 1 │ │ │  │
│  │  │Clear │ │ │ event 2 │ │ │  │
│  │  │      │ │ │ event 3 │ │ │  │
│  │  └──────┘ │ │  ...    │ │ │  │
│  │           │ └─────────┘ │ │  │
│  │           └─────────────┘ │  │
│  └────────────────────────────┘  │
│              │ WebSocket          │
└──────────────┼───────────────────┘
               │
┌──────────────┼───────────────────┐
│  Python Backend (FastAPI)        │
│              │                    │
│  ┌───────────▼──────────────┐    │
│  │    WebSocket Manager     │    │
│  │  (廣播事件到所有連線)     │    │
│  └───────────▲──────────────┘    │
│              │ asyncio queue      │
│  ┌───────────┴──────────────┐    │
│  │    InputListener         │    │
│  │  ┌─────────┐ ┌────────┐ │    │
│  │  │keyboard │ │ mouse  │ │    │
│  │  │Listener │ │Listener│ │    │
│  │  └─────────┘ └────────┘ │    │
│  └──────────────────────────┘    │
└──────────────────────────────────┘
```

## 檔案結構

```
case1_input_listener/
├── backend/
│   ├── main.py              # FastAPI 應用 + WebSocket endpoint
│   ├── listener.py          # InputListener class（pynput 封裝）
│   ├── models.py            # InputEvent Pydantic 模型
│   └── requirements.txt     # Python 依賴
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # 主應用元件
│   │   ├── App.css          # 主應用樣式
│   │   ├── EventMonitor.tsx # 即時事件流面板
│   │   ├── EventMonitor.css # 事件流面板樣式
│   │   ├── main.tsx         # React 入口
│   │   └── vite-env.d.ts    # Vite 型別宣告
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
└── qa.md                    # 學習問答紀錄
```

## 啟動方式

### 後端

```bash
cd case1_input_listener/backend
conda activate rpa          # 或你的虛擬環境
pip install -r requirements.txt
python main.py
```

後端會在 `http://localhost:8001` 啟動。

> **macOS 使用者**：首次執行時，系統會提示授權 Accessibility 權限。請到 System Settings → Privacy & Security → Accessibility，將你的終端機加入清單。

### 前端

```bash
cd case1_input_listener/frontend
npm install
npm run dev
```

前端會在 `http://localhost:5173` 啟動，自動連接後端 WebSocket。

## 操作流程

1. 啟動後端 → 啟動前端
2. 在前端點擊「Start」按鈕開始監聽
3. 在桌面上任意操作（移動滑鼠、點擊、打字）
4. 觀察前端即時顯示的事件流
5. 點擊「Stop」停止監聽
6. 點擊「Clear」清空事件清單

## 重點程式碼導覽

### `listener.py` — InputListener class

核心類別，封裝 pynput 的鍵盤/滑鼠監聽：
- `start()` / `stop()`：啟動/停止監聽
- callback 中將事件放入 `asyncio.Queue`
- 使用 `asyncio.run_coroutine_threadsafe()` 跨執行緒送事件

### `main.py` — WebSocket 廣播

- `/ws/events` WebSocket endpoint
- 連線管理（加入/移除 client 清單）
- 從 queue 讀取事件 → JSON 序列化 → 廣播到所有連線

### `EventMonitor.tsx` — 前端事件面板

- WebSocket 連線管理（連線/斷線/重連）
- 事件列表渲染（類型圖示 + 詳細資訊 + 時間戳）
- 自動捲動到最新事件
- 事件計數器與篩選器

## 延伸思考

1. **滑鼠移動事件非常頻繁**（每秒數十次），如何做節流（throttle）避免前端卡頓？
2. **pynput 在不同平台的行為差異**：Windows 可以直接監聽，macOS 需要 Accessibility 權限，Linux 需要在 X11 下運行。如何優雅地處理這些差異？
3. **WebSocket 斷線重連**：如果網路中斷，前端如何自動重連？
