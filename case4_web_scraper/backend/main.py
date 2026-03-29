"""Case 4: Web 資料擷取引擎 — FastAPI 後端
Port: 8004

端點：
  POST /scrape/start          開始爬取（body: ScrapeConfig）
  POST /scrape/stop           停止爬取
  GET  /scrape/status         查詢狀態
  GET  /scrape/data           取得所有已爬取資料
  GET  /scrape/export/csv     下載 CSV
  GET  /scrape/export/json    下載 JSON
  GET  /tasks                 歷史任務清單
  WS   /ws                    即時推送 progress / new_rows / done / error
"""

import asyncio
import json
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from scraper  import WebScraper
from exporter import export_csv, export_json
from database import init_db, save_task, list_tasks
from models   import ScrapeConfig

# ── 全域狀態 ──
event_queue: asyncio.Queue  = asyncio.Queue()
ws_clients:  list[WebSocket] = []
scraper:     WebScraper | None = None


async def _broadcast_loop():
    while True:
        msg = await event_queue.get()
        # 爬取完成時存入 SQLite
        if msg.get("type") == "done" and scraper:
            save_task(
                scraper.status.current_url or "",
                {},
                msg.get("total_rows", 0),
                msg.get("pages", 0),
            )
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
    global scraper
    init_db()
    scraper = WebScraper(event_queue)
    asyncio.create_task(_broadcast_loop())
    yield


app = FastAPI(title="Case 4 - Web Scraper", lifespan=lifespan)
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
    await websocket.send_text(
        json.dumps({"type": "status", **scraper.status.model_dump()}, ensure_ascii=False)
    )
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        if websocket in ws_clients:
            ws_clients.remove(websocket)


# ── 爬取控制 ──

@app.post("/scrape/start")
async def start_scrape(config: ScrapeConfig):
    scraper.start(config)
    return scraper.status


@app.post("/scrape/stop")
async def stop_scrape():
    scraper.stop()
    return scraper.status


@app.get("/scrape/status")
async def get_status():
    return scraper.status


@app.get("/scrape/data")
async def get_data():
    return scraper.rows


# ── 匯出 ──

@app.get("/scrape/export/csv")
async def download_csv():
    data = export_csv(scraper.rows)
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=scraped_data.csv"},
    )


@app.get("/scrape/export/json")
async def download_json():
    data = export_json(scraper.rows)
    return Response(
        content=data,
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=scraped_data.json"},
    )


# ── 歷史 ──

@app.get("/tasks")
async def get_tasks():
    return list_tasks()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8004, reload=False)
