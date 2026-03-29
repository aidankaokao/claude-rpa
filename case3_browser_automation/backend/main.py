"""Case 3: 瀏覽器自動化 — FastAPI 後端
Port: 8003

端點：
  POST /browser/start          啟動瀏覽器
  POST /browser/stop           關閉瀏覽器
  GET  /browser/status         查詢當前狀態
  POST /actions/execute        執行單一動作，回傳結果 + 截圖
  WS   /ws                     即時推送 nav_change / status 事件
"""

import asyncio
import json
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from browser_manager import BrowserManager
from actions import execute_action
from models import BrowserAction, BrowserStatus

# ── 全域狀態 ──
browser     = BrowserManager()
event_queue: asyncio.Queue = asyncio.Queue()
ws_clients:  list[WebSocket] = []


async def _broadcast_loop():
    """把 event_queue 的訊息廣播給所有 WS 客戶端"""
    while True:
        msg = await event_queue.get()
        dead = []
        for ws in list(ws_clients):
            try:
                await ws.send_text(json.dumps(msg, ensure_ascii=False))
            except Exception:
                dead.append(ws)
        for ws in dead:
            if ws in ws_clients:
                ws_clients.remove(ws)


@asynccontextmanager
async def lifespan(app: FastAPI):
    browser.set_event_queue(event_queue)
    asyncio.create_task(_broadcast_loop())
    yield
    await browser.stop()


app = FastAPI(title="Case 3 - Browser Automation", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── WebSocket ──

@app.websocket("/ws")
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    ws_clients.append(websocket)
    # 連線後立即推送當前狀態
    status = await browser.get_status()
    await websocket.send_text(json.dumps({"type": "status", **status.model_dump()}, ensure_ascii=False))
    try:
        while True:
            await websocket.receive_text()   # keep-alive（客戶端不需要發送任何訊息）
    except WebSocketDisconnect:
        if websocket in ws_clients:
            ws_clients.remove(websocket)


# ── 瀏覽器控制 ──

@app.post("/browser/start")
async def start_browser():
    await browser.start(headless=False)
    status = await browser.get_status()
    await event_queue.put({"type": "status", **status.model_dump()})
    return status


@app.post("/browser/stop")
async def stop_browser():
    await browser.stop()
    status = BrowserStatus(running=False)
    await event_queue.put({"type": "status", **status.model_dump()})
    return status


@app.get("/browser/status")
async def get_status():
    return await browser.get_status()


# ── 動作執行 ──

@app.post("/actions/execute")
async def execute(action: BrowserAction):
    if not browser.running:
        return {"success": False, "error": "瀏覽器未啟動，請先按「啟動瀏覽器」", "action_type": action.type}

    result = await execute_action(browser.page, action)

    # 截圖（每個動作執行後都截）
    result.screenshot = await browser.screenshot_b64()

    # 廣播動作結果（不含截圖，避免 WS 訊息過大）
    await event_queue.put({
        "type":        "action_result",
        "success":     result.success,
        "action_type": result.action_type,
        "current_url": result.current_url,
        "title":       result.title,
        "error":       result.error,
        "duration_ms": result.duration_ms,
    })

    return result


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8003, reload=False)
