"""Case 1: 鍵盤滑鼠監聽器 — FastAPI 後端

WebSocket endpoint 接收前端連線，
將 pynput 捕獲的輸入事件即時廣播到所有連線。
"""

import asyncio
import uvicorn
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from listener import InputListener


# ── 全域狀態 ──

event_queue: asyncio.Queue = None
listener: InputListener = None
connected_clients: list[WebSocket] = []


@asynccontextmanager
async def lifespan(app: FastAPI):
    """應用生命週期：初始化監聽器"""
    global event_queue, listener
    loop = asyncio.get_running_loop()
    event_queue = asyncio.Queue()
    listener = InputListener(loop, event_queue)
    # 啟動廣播任務
    broadcast_task = asyncio.create_task(broadcast_events())
    yield
    # 關閉
    listener.stop()
    broadcast_task.cancel()
    try:
        await broadcast_task
    except asyncio.CancelledError:
        pass


app = FastAPI(title="RPA Input Listener", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


async def broadcast_events():
    """從 queue 讀取事件，廣播到所有 WebSocket 連線"""
    while True:
        event = await event_queue.get()
        json_data = event.model_dump_json()
        # 複製清單避免迭代時修改
        for ws in connected_clients[:]:
            try:
                await ws.send_text(json_data)
            except Exception:
                # 連線已斷開，移除
                if ws in connected_clients:
                    connected_clients.remove(ws)


@app.websocket("/ws/events")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint — 前端連線後接收即時事件流"""
    await websocket.accept()
    connected_clients.append(websocket)
    try:
        while True:
            # 接收前端的控制指令
            data = await websocket.receive_json()
            command = data.get("command")

            if command == "start":
                if not listener.running:
                    listener.start()
                await websocket.send_json({
                    "type": "status", "listening": True
                })

            elif command == "stop":
                if listener.running:
                    listener.stop()
                await websocket.send_json({
                    "type": "status", "listening": False
                })

            elif command == "ping":
                await websocket.send_json({
                    "type": "pong",
                    "listening": listener.running,
                })

    except WebSocketDisconnect:
        pass
    finally:
        if websocket in connected_clients:
            connected_clients.remove(websocket)


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "listening": listener.running if listener else False,
        "clients": len(connected_clients),
    }


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
