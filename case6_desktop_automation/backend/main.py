"""Case 6: 桌面應用自動化 — FastAPI 後端
Port: 8006

端點：
  GET  /apps                   列出目前執行中的應用程式
  GET  /templates/list         列出可用模板
  POST /templates/upload       上傳模板圖片
  DELETE /templates/{name}     刪除模板
  POST /run                    執行步驟清單（WS 回傳進度）
  POST /stop                   中止執行
  WS   /ws/execution           即時步驟執行進度
"""

import asyncio
import json
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import window_manager as wm
import automation as auto
from models import RunRequest, StepResult, AppInfo
from script_runner import run_steps, is_running

TEMPLATES_DIR = Path(__file__).parent / "templates"
TEMPLATES_DIR.mkdir(exist_ok=True)

ws_clients: list[WebSocket] = []
_stop_event: asyncio.Event | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(title="Case 6 - Desktop Automation", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"],
)


# ── WebSocket ──────────────────────────────────────────────────────────────

@app.websocket("/ws/execution")
async def ws_execution(websocket: WebSocket):
    await websocket.accept()
    ws_clients.append(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        if websocket in ws_clients:
            ws_clients.remove(websocket)


async def _broadcast(result: StepResult):
    msg = json.dumps({"type": "step_result", **result.model_dump()})
    dead = []
    for ws in list(ws_clients):
        try:
            await ws.send_text(msg)
        except Exception:
            dead.append(ws)
    for ws in dead:
        if ws in ws_clients:
            ws_clients.remove(ws)


# ── 應用程式清單 ───────────────────────────────────────────────────────────

@app.get("/apps")
async def list_apps():
    loop = asyncio.get_event_loop()
    apps = await loop.run_in_executor(None, wm.list_apps)
    return {"apps": apps}


# ── 模板管理 ───────────────────────────────────────────────────────────────

@app.post("/templates/upload")
async def upload_template(file: UploadFile = File(...)):
    data = await file.read()
    arr  = np.frombuffer(data, dtype=np.uint8)
    img  = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return JSONResponse({"error": "無法解析圖片"}, status_code=400)
    name = Path(file.filename).stem if file.filename else "template"
    cv2.imwrite(str(TEMPLATES_DIR / f"{name}.png"), img)
    return {"name": name, "width": img.shape[1], "height": img.shape[0]}


@app.get("/templates/list")
async def list_templates():
    result = []
    for p in sorted(TEMPLATES_DIR.glob("*.png")):
        img = cv2.imread(str(p))
        if img is None:
            continue
        result.append({
            "name": p.stem,
            "width": img.shape[1],
            "height": img.shape[0],
            "preview": auto.to_jpeg_b64(img, scale=0.3, quality=65),
        })
    return {"templates": result}


@app.delete("/templates/{name}")
async def delete_template(name: str):
    p = TEMPLATES_DIR / f"{name}.png"
    if p.exists():
        p.unlink()
    return {"deleted": name}


# ── 執行 ───────────────────────────────────────────────────────────────────

@app.post("/run")
async def run_automation(req: RunRequest):
    global _stop_event
    if is_running():
        return JSONResponse({"error": "已有執行中的任務"}, status_code=409)
    _stop_event = asyncio.Event()
    asyncio.create_task(run_steps(req.steps, _broadcast, _stop_event))
    return {"status": "started", "total": len(req.steps)}


@app.post("/stop")
async def stop_automation():
    global _stop_event
    if _stop_event:
        _stop_event.set()
    return {"status": "stopping"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8006, reload=False)
