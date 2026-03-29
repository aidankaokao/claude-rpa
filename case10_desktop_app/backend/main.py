"""Case 10: Full RPA App — FastAPI backend
Port: 8010
"""

from __future__ import annotations
import asyncio
import json
import uuid
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

import database as db
from models import (
    WorkflowDef, ExecuteRequest, AnalyzeScreenRequest,
    GenerateWorkflowRequest, ScheduleCreate, ScheduleUpdate, NodeResult,
)
from engine import WorkflowEngine
from scheduler import scheduler
import llm_client


# ── Global state ──────────────────────────────────────────────────────────────

_ws_clients: list[WebSocket] = []
_current_engine: WorkflowEngine | None = None
_current_running: bool = False
_live_results: dict[str, dict] = {}
_last_done: dict | None = None
_current_exec_id: str | None = None


# ── Broadcast helpers ─────────────────────────────────────────────────────────

async def _broadcast(msg: dict) -> None:
    dead = []
    for ws in _ws_clients:
        try:
            await ws.send_text(json.dumps(msg))
        except Exception:
            dead.append(ws)
    for ws in dead:
        if ws in _ws_clients:
            _ws_clients.remove(ws)


# ── Scheduler execute function ────────────────────────────────────────────────

async def _schedule_execute(workflow_dict: dict) -> None:
    """Called by scheduler to run a workflow."""
    import httpx
    async with httpx.AsyncClient(timeout=120) as client:
        await client.post(
            "http://localhost:8010/execute",
            json={"workflow": workflow_dict},
        )


# ── Lifespan ──────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    db.log_activity("RPA App started", "info")
    # Restore enabled schedules
    for sched in db.list_schedules():
        if sched.get("enabled"):
            wf = db.get_workflow(sched["workflow_id"])
            if wf:
                wf_def = json.loads(wf["definition"])
                scheduler.start(
                    sched["id"],
                    sched.get("schedule_type", "interval"),
                    sched.get("interval_seconds", 60),
                    sched.get("scheduled_time"),
                    wf_def,
                    _schedule_execute,
                )
    yield
    scheduler.stop_all()


# ── App ───────────────────────────────────────────────────────────────────────

app = FastAPI(title="Case 10 RPA App", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Workflows ─────────────────────────────────────────────────────────────────

@app.get("/workflows")
async def list_workflows():
    rows = db.list_workflows()
    result = []
    for r in rows:
        r2 = dict(r)
        try:
            r2["definition"] = json.loads(r2["definition"])
        except Exception:
            pass
        result.append(r2)
    return result


@app.get("/workflows/{wf_id}")
async def get_workflow(wf_id: str):
    row = db.get_workflow(wf_id)
    if not row:
        raise HTTPException(status_code=404, detail="Workflow not found")
    row2 = dict(row)
    try:
        row2["definition"] = json.loads(row2["definition"])
    except Exception:
        pass
    return row2


@app.post("/workflows", status_code=201)
async def save_workflow(body: WorkflowDef):
    # Upsert by name: find existing by name or create new
    existing = db.list_workflows()
    wf_id = None
    for wf in existing:
        if wf["name"] == body.name:
            wf_id = wf["id"]
            break
    if not wf_id:
        wf_id = str(uuid.uuid4())

    # Convert WorkflowDef to dict using alias (from -> from_)
    wf_dict = body.model_dump(by_alias=False)
    # Re-map edges: from_ -> from
    edges_fixed = []
    for e in body.edges:
        edges_fixed.append({"from": e.from_, "to": e.to, "condition": e.condition})
    wf_dict["edges"] = edges_fixed

    record = db.upsert_workflow(wf_id, body.name, wf_dict)
    db.log_activity(f"Saved workflow: {body.name}", "info")
    r2 = dict(record)
    try:
        r2["definition"] = json.loads(r2["definition"])
    except Exception:
        pass
    return r2


@app.delete("/workflows/{wf_id}", status_code=204)
async def delete_workflow(wf_id: str):
    # Block deletion if workflow is referenced by any schedule
    for sched in db.list_schedules():
        if sched["workflow_id"] == wf_id:
            raise HTTPException(
                status_code=409,
                detail=f"工作流正在被排程「{sched['name']}」使用，請先刪除該排程"
            )
    deleted = db.delete_workflow(wf_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Workflow not found")
    db.log_activity(f"Deleted workflow: {wf_id}", "info")


# ── Execution ─────────────────────────────────────────────────────────────────

@app.post("/execute")
async def execute_workflow(body: ExecuteRequest):
    global _current_engine, _current_running, _live_results, _last_done, _current_exec_id

    if _current_running:
        raise HTTPException(status_code=409, detail="Another workflow is already running")

    workflow = body.workflow
    exec_id = str(uuid.uuid4())
    _current_exec_id = exec_id
    _live_results = {}
    _last_done = None
    _current_running = True

    # Find or create workflow_id
    existing = db.list_workflows()
    wf_id = ""
    for wf in existing:
        if wf["name"] == workflow.name:
            wf_id = wf["id"]
            break

    db.create_execution(exec_id, wf_id, workflow.name)

    engine = WorkflowEngine(workflow)
    _current_engine = engine

    async def on_result(result: NodeResult) -> None:
        msg = result.model_dump()
        _live_results[result.node_id] = msg
        await _broadcast({"type": "node_result", "execution_id": exec_id, **msg})

    engine.on_result = on_result

    async def run_engine():
        global _current_running, _last_done
        try:
            results = await engine.run()
            # Determine overall status
            all_ok = all(r.status == "success" for r in results.values())
            status = "success" if all_ok else "failed"
            db.finish_execution(
                exec_id,
                status,
                {k: v.model_dump() for k, v in results.items()},
                engine.variables,
            )
            done_msg = {
                "type": "execution_done",
                "execution_id": exec_id,
                "status": status,
                "variables": engine.variables,
            }
            _last_done = done_msg
            await _broadcast(done_msg)
            db.log_activity(f"Execution {exec_id[:8]} finished: {status}", "info")
        except Exception as exc:
            db.finish_execution(exec_id, "failed", {}, {})
            err_msg = {
                "type": "execution_done",
                "execution_id": exec_id,
                "status": "failed",
                "error": str(exc),
                "variables": {},
            }
            _last_done = err_msg
            await _broadcast(err_msg)
        finally:
            _current_running = False

    asyncio.create_task(run_engine())
    return {"execution_id": exec_id}


@app.post("/stop")
async def stop_execution():
    global _current_engine
    if _current_engine:
        _current_engine.stop()
        return {"stopped": True}
    return {"stopped": False}


@app.get("/execution/current")
async def get_current_execution():
    return {
        "running": _current_running,
        "execution_id": _current_exec_id,
        "results": _live_results,
    }


@app.get("/executions")
async def list_executions():
    rows = db.list_executions(50)
    result = []
    for r in rows:
        r2 = dict(r)
        for field in ("node_results", "variables"):
            try:
                r2[field] = json.loads(r2[field])
            except Exception:
                pass
        result.append(r2)
    return result


@app.get("/executions/{exec_id}")
async def get_execution(exec_id: str):
    row = db.get_execution(exec_id)
    if not row:
        raise HTTPException(status_code=404, detail="Execution not found")
    r2 = dict(row)
    for field in ("node_results", "variables"):
        try:
            r2[field] = json.loads(r2[field])
        except Exception:
            pass
    return r2


# ── WebSocket ─────────────────────────────────────────────────────────────────

@app.websocket("/ws/execution")
async def ws_execution(websocket: WebSocket):
    await websocket.accept()
    _ws_clients.append(websocket)
    # If there is a recent done message, send it immediately
    if _last_done:
        try:
            await websocket.send_text(json.dumps(_last_done))
        except Exception:
            pass
    try:
        while True:
            await websocket.receive_text()  # keep alive
    except WebSocketDisconnect:
        pass
    finally:
        if websocket in _ws_clients:
            _ws_clients.remove(websocket)


# ── Screenshot & AI ───────────────────────────────────────────────────────────

@app.get("/screenshot")
async def take_screenshot():
    try:
        b64 = llm_client.capture_screenshot()
        return {"image": b64}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/analyze-screen")
async def analyze_screen(body: AnalyzeScreenRequest):
    try:
        b64 = llm_client.capture_screenshot()
        analysis = llm_client.analyze_screenshot(
            b64,
            body.llm.base_url,
            body.llm.api_key,
            body.llm.vision_model,
        )
        return {"screenshot": b64, "analysis": analysis}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/generate-workflow")
async def generate_workflow(body: GenerateWorkflowRequest):
    def event_generator():
        for chunk in llm_client.generate_workflow_stream(
            body.task,
            body.llm.base_url,
            body.llm.api_key,
            body.llm.text_model,
        ):
            yield chunk

    return StreamingResponse(event_generator(), media_type="text/event-stream")


# ── Schedules ─────────────────────────────────────────────────────────────────

@app.get("/schedules")
async def list_schedules():
    rows = db.list_schedules()
    result = []
    for r in rows:
        r2 = dict(r)
        r2["enabled"] = bool(r2["enabled"])
        r2["running"] = scheduler.is_running(r2["id"])
        result.append(r2)
    return result


@app.post("/schedules", status_code=201)
async def create_schedule(body: ScheduleCreate):
    wf_row = db.get_workflow(body.workflow_id)
    if not wf_row:
        raise HTTPException(status_code=404, detail="Workflow not found")

    sched_id = str(uuid.uuid4())
    record = db.create_schedule(
        sched_id,
        body.name,
        body.workflow_id,
        wf_row["name"],
        body.schedule_type,
        body.interval_seconds,
        body.scheduled_time,
    )
    # Auto-start
    wf_def = json.loads(wf_row["definition"])
    scheduler.start(
        sched_id,
        body.schedule_type,
        body.interval_seconds,
        body.scheduled_time,
        wf_def,
        _schedule_execute,
    )
    db.log_activity(f"Created schedule: {body.name}", "info")
    r2 = dict(record)
    r2["enabled"] = bool(r2["enabled"])
    r2["running"] = scheduler.is_running(sched_id)
    return r2


@app.put("/schedules/{sched_id}")
async def update_schedule(sched_id: str, body: ScheduleUpdate):
    record = db.update_schedule(sched_id, body.model_dump(exclude_none=True))
    if not record:
        raise HTTPException(status_code=404, detail="Schedule not found")
    # Restart or stop based on enabled flag
    if body.enabled is not None:
        if body.enabled:
            wf_row = db.get_workflow(record["workflow_id"])
            if wf_row:
                wf_def = json.loads(wf_row["definition"])
                scheduler.start(
                    sched_id,
                    record.get("schedule_type", "interval"),
                    record.get("interval_seconds", 60),
                    record.get("scheduled_time"),
                    wf_def,
                    _schedule_execute,
                )
        else:
            scheduler.stop(sched_id)
    r2 = dict(record)
    r2["enabled"] = bool(r2["enabled"])
    r2["running"] = scheduler.is_running(sched_id)
    return r2


@app.delete("/schedules/{sched_id}", status_code=204)
async def delete_schedule(sched_id: str):
    scheduler.stop(sched_id)
    deleted = db.delete_schedule(sched_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Schedule not found")
    db.log_activity(f"Deleted schedule: {sched_id}", "info")


# ── Stats ─────────────────────────────────────────────────────────────────────

@app.get("/stats")
async def get_stats():
    return db.get_stats()


# ── Health ────────────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "service": "case10-rpa-app"}


# ── Frontend static files (served when built frontend exists) ─────────────────
import os as _os
from pathlib import Path as _Path
from fastapi.staticfiles import StaticFiles as _StaticFiles

_static_dir = _Path(_os.environ.get('STATIC_DIR', str(_Path(__file__).parent / 'static')))
if _static_dir.exists():
    app.mount('/', _StaticFiles(directory=str(_static_dir), html=True), name='frontend')


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8010, reload=True)
