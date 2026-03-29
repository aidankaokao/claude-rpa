"""Case 5: 螢幕辨識引擎 — FastAPI 後端
Port: 8005

端點：
  WS   /ws/preview             每秒推送一次螢幕截圖（壓縮預覽）
  GET  /screenshot             單次高品質截圖
  POST /match                  模板匹配（回傳標注截圖 + 座標列表）
  POST /ocr                    OCR 辨識（回傳標注截圖 + 文字列表）
  POST /templates/upload       上傳模板圖片（multipart/form-data）
  GET  /templates              列出所有模板
  DELETE /templates/{name}     刪除模板
"""

import asyncio
import json
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from capture     import ScreenCapture
from matcher     import TemplateMatcher
from ocr_engine  import OCREngine
from preprocessor import draw_matches, draw_ocr
from models      import MatchRequest, OCRRequest, TemplateInfo

TEMPLATES_DIR = Path(__file__).parent / "templates"
TEMPLATES_DIR.mkdir(exist_ok=True)

capture    = ScreenCapture()
ws_clients: list[WebSocket] = []


# ── 即時預覽推送 ──

async def _preview_loop():
    while True:
        await asyncio.sleep(1.0)
        if not ws_clients:
            continue
        try:
            loop = asyncio.get_event_loop()
            img = await loop.run_in_executor(None, capture.capture)
            b64 = ScreenCapture.to_base64_jpeg(img, scale=0.5, quality=60)
            msg = json.dumps({
                "type": "frame",
                "data": b64,
                "w":    img.shape[1],
                "h":    img.shape[0],
            })
            dead = []
            for ws in list(ws_clients):
                try:
                    await ws.send_text(msg)
                except Exception:
                    dead.append(ws)
            for ws in dead:
                if ws in ws_clients:
                    ws_clients.remove(ws)
        except Exception:
            pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(_preview_loop())
    yield
    task.cancel()


app = FastAPI(title="Case 5 - Screen Recognition", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"],
)


@app.websocket("/ws/preview")
async def ws_preview(websocket: WebSocket):
    await websocket.accept()
    ws_clients.append(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        if websocket in ws_clients:
            ws_clients.remove(websocket)


# ── 截圖 ──

@app.get("/screenshot")
async def take_screenshot():
    loop = asyncio.get_event_loop()
    img = await loop.run_in_executor(None, capture.capture)
    return {
        "screenshot": ScreenCapture.to_base64_jpeg(img, scale=0.6, quality=80),
        "width":  img.shape[1],
        "height": img.shape[0],
    }


# ── 模板匹配 ──

@app.post("/match")
async def match_template(req: MatchRequest):
    tpl_path = TEMPLATES_DIR / f"{req.template_name}.png"
    if not tpl_path.exists():
        return JSONResponse({"error": f"模板 '{req.template_name}' 不存在"}, status_code=404)

    loop = asyncio.get_event_loop()

    def _run():
        screen   = capture.capture()
        template = cv2.imread(str(tpl_path))
        matches  = TemplateMatcher.match(screen, template, req.threshold)
        annotated = draw_matches(screen, matches)
        b64 = ScreenCapture.to_base64_jpeg(annotated, scale=0.6, quality=80)
        return b64, [m.model_dump() for m in matches]

    b64, matches = await loop.run_in_executor(None, _run)
    return {"screenshot": b64, "matches": matches, "count": len(matches)}


# ── OCR ──

@app.post("/ocr")
async def run_ocr(req: OCRRequest):
    loop = asyncio.get_event_loop()

    def _run():
        img     = capture.capture(req.x, req.y, req.width, req.height)
        results = OCREngine.recognize(img, req.lang)
        annotated = draw_ocr(img, results)
        b64 = ScreenCapture.to_base64_jpeg(annotated, scale=0.6, quality=80)
        text = " ".join(r.text for r in results)
        return b64, [r.model_dump() for r in results], text

    b64, results, text = await loop.run_in_executor(None, _run)
    return {"screenshot": b64, "results": results, "text": text}


# ── 模板管理 ──

@app.post("/templates/upload")
async def upload_template(file: UploadFile = File(...)):
    data = await file.read()
    arr  = np.frombuffer(data, dtype=np.uint8)
    img  = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return JSONResponse({"error": "無法解析圖片，請上傳 PNG / JPG"}, status_code=400)

    # 以上傳檔名（去副檔名）作為模板名稱
    name = Path(file.filename).stem if file.filename else "template"
    out_path = TEMPLATES_DIR / f"{name}.png"
    cv2.imwrite(str(out_path), img)

    return TemplateInfo(
        name=name,
        width=img.shape[1],
        height=img.shape[0],
        preview=ScreenCapture.to_base64_jpeg(img, scale=0.3, quality=70),
    )


@app.get("/templates")
async def list_templates():
    result = []
    for p in sorted(TEMPLATES_DIR.glob("*.png")):
        img = cv2.imread(str(p))
        if img is None:
            continue
        result.append(TemplateInfo(
            name=p.stem,
            width=img.shape[1],
            height=img.shape[0],
            preview=ScreenCapture.to_base64_jpeg(img, scale=0.3, quality=65),
        ))
    return result


@app.delete("/templates/{name}")
async def delete_template(name: str):
    p = TEMPLATES_DIR / f"{name}.png"
    if p.exists():
        p.unlink()
    return {"deleted": name}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8005, reload=False)
