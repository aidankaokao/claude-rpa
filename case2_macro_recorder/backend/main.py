"""Case 2: 巨集錄製器 — FastAPI 後端

WebSocket /ws/recorder  — 即時錄製事件 + 回放進度
REST /macros            — 巨集 CRUD
"""

import asyncio
import uuid
from contextlib import asynccontextmanager
from datetime import datetime

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from recorder import MacroRecorder
from player import MacroPlayer
from database import init_db, save_macro, list_macros, get_macro, delete_macro
from models import Macro, SaveMacroRequest


# ── 全域狀態 ──

status_queue: asyncio.Queue = None
recorder:     MacroRecorder = None
player:       MacroPlayer   = None
clients:      list[WebSocket] = []

# 暫存最後一次錄製的原始事件（等待命名後存入 DB）
_pending_events = []
_pending_duration = 0.0
_pending_platform = ""


@asynccontextmanager
async def lifespan(app: FastAPI):
    global status_queue, recorder, player
    init_db()
    loop = asyncio.get_running_loop()
    status_queue = asyncio.Queue()
    recorder = MacroRecorder(loop, status_queue)
    player   = MacroPlayer(loop, status_queue)
    broadcast_task = asyncio.create_task(_broadcast_loop())
    yield
    recorder.stop()
    player.stop()
    broadcast_task.cancel()
    try:
        await broadcast_task
    except asyncio.CancelledError:
        pass


app = FastAPI(title="RPA Macro Recorder", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])


async def _broadcast_loop():
    """從 queue 讀取狀態/事件，廣播到所有 WebSocket 連線"""
    while True:
        data = await status_queue.get()
        import json
        text = json.dumps(data)
        for ws in clients[:]:
            try:
                await ws.send_text(text)
            except Exception:
                if ws in clients:
                    clients.remove(ws)


async def _push_status(ws: WebSocket):
    """推送目前狀態給剛連線的前端"""
    await ws.send_json({
        "type": "status",
        "recording": recorder.recording,
        "playing":   player.playing,
    })


@app.websocket("/ws/recorder")
async def ws_recorder(websocket: WebSocket):
    global _pending_events, _pending_duration, _pending_platform

    await websocket.accept()
    clients.append(websocket)
    await _push_status(websocket)

    try:
        while True:
            data = await websocket.receive_json()
            cmd = data.get("command")

            if cmd == "ping":
                await websocket.send_json({
                    "type": "status",
                    "recording": recorder.recording,
                    "playing":   player.playing,
                })

            elif cmd == "start_record":
                if not recorder.recording:
                    recorder.start()
                    _pending_events = []
                await websocket.send_json({"type": "status", "recording": True, "playing": False})

            elif cmd == "stop_record":
                if recorder.recording:
                    _pending_events   = recorder.stop()
                    _pending_duration = recorder.duration
                    _pending_platform = recorder.platform_name
                await websocket.send_json({
                    "type": "status", "recording": False, "playing": False,
                    "pending_count": len(_pending_events),
                })

            elif cmd == "save_record":
                name = (data.get("name") or "").strip() or f"巨集 {datetime.now().strftime('%H:%M:%S')}"
                if _pending_events:
                    macro = Macro(
                        id=str(uuid.uuid4()),
                        name=name,
                        duration=_pending_duration,
                        event_count=len(_pending_events),
                        platform=_pending_platform,
                        created_at=datetime.now().isoformat(),
                        events=_pending_events,
                    )
                    save_macro(macro)
                    _pending_events = []
                    await websocket.send_json({"type": "saved", "id": macro.id, "name": macro.name})

            elif cmd == "play":
                macro_id = data.get("macro_id", "")
                speed    = float(data.get("speed", 1.0))
                macro    = get_macro(macro_id)
                if macro and not player.playing:
                    player.play(macro.events, speed)
                    await websocket.send_json({"type": "status", "recording": False, "playing": True})
                elif not macro:
                    await websocket.send_json({"type": "error", "message": "找不到巨集"})

            elif cmd == "stop_play":
                player.stop()
                await websocket.send_json({"type": "status", "recording": False, "playing": False})

    except WebSocketDisconnect:
        pass
    finally:
        if websocket in clients:
            clients.remove(websocket)


# ── REST API ──

@app.get("/macros")
def api_list_macros():
    return list_macros()


@app.get("/macros/{macro_id}")
def api_get_macro(macro_id: str):
    macro = get_macro(macro_id)
    if not macro:
        raise HTTPException(status_code=404, detail="找不到巨集")
    return macro


@app.delete("/macros/{macro_id}")
def api_delete_macro(macro_id: str):
    if not delete_macro(macro_id):
        raise HTTPException(status_code=404, detail="找不到巨集")
    return {"ok": True}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "recording": recorder.recording if recorder else False,
        "playing":   player.playing if player else False,
    }


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
