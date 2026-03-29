"""Case 8: 視覺化工作流編輯器 — FastAPI 後端
Port: 8008

端點：
  GET    /workflows              列出所有工作流
  POST   /workflows              儲存工作流
  GET    /workflows/{id}         載入工作流
  DELETE /workflows/{id}         刪除工作流
  POST   /execute                執行工作流（WS 即時回傳節點結果）
  POST   /stop                   中止執行
  GET    /executions             執行歷史
  GET    /execution/current      執行中節點狀態快照（供前端 poll）
  GET    /actions                列出所有可用動作
  WS     /ws/execution           即時執行進度推送
"""

import asyncio
import json
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from models import WorkflowDef, NodeResult
from engine import execute_workflow, is_running
from actions import ACTION_REGISTRY
import database as db


ws_clients: list[WebSocket] = []
_stop_event: asyncio.Event | None = None
_current_exec: dict = {}
_last_done: dict | None = None        # 最後一次 execution_done 事件，WS 重連後補發
_live_results: dict[str, dict] = {}   # 執行中節點狀態快照，供前端 poll


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    _seed_examples()
    yield


app = FastAPI(title="Case 8 - Visual Workflow Editor", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"],
)


# ── WebSocket ──────────────────────────────────────────────────────────────

@app.websocket("/ws/execution")
async def ws_execution(websocket: WebSocket):
    await websocket.accept()
    ws_clients.append(websocket)
    print(f"[DEBUG] WS connected, clients={len(ws_clients)}")
    # 如果有未收到的 execution_done（WS 斷線期間完成），立即補發
    if _last_done:
        try:
            await websocket.send_text(json.dumps(_last_done))
        except Exception:
            pass
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        if websocket in ws_clients:
            ws_clients.remove(websocket)
        print(f"[DEBUG] WS disconnected, clients={len(ws_clients)}")
    except Exception as e:
        if websocket in ws_clients:
            ws_clients.remove(websocket)
        print(f"[DEBUG] WS error: {e}, clients={len(ws_clients)}")


async def _broadcast(result: NodeResult):
    msg = json.dumps({"type": "node_result", **result.model_dump()})
    dead = []
    for ws in list(ws_clients):
        try:
            await ws.send_text(msg)
        except Exception:
            dead.append(ws)
    for ws in dead:
        if ws in ws_clients:
            ws_clients.remove(ws)


# ── 工作流 CRUD ────────────────────────────────────────────────────────────

@app.get("/workflows")
async def list_workflows():
    return {"workflows": db.list_workflows()}


@app.post("/workflows")
async def save_workflow(wf: WorkflowDef):
    db.save_workflow(wf.id, wf.name, wf.model_dump())
    return {"saved": wf.id}


@app.get("/workflows/{wf_id}")
async def load_workflow(wf_id: str):
    data = db.load_workflow(wf_id)
    if data is None:
        return JSONResponse({"error": "找不到工作流"}, status_code=404)
    return data


@app.delete("/workflows/{wf_id}")
async def delete_workflow(wf_id: str):
    db.delete_workflow(wf_id)
    return {"deleted": wf_id}


# ── 執行 ───────────────────────────────────────────────────────────────────

@app.get("/execution/current")
async def execution_current():
    """執行中節點狀態快照，供前端即時 poll"""
    return {"running": is_running(), "results": _live_results}


@app.post("/execute")
async def execute(wf: WorkflowDef):
    global _stop_event, _current_exec, _last_done, _live_results
    if is_running():
        return JSONResponse({"error": "已有執行中的工作流"}, status_code=409)
    _last_done = None   # 清掉上次的完成事件
    _live_results = {}  # 清掉上次的節點快照

    exec_id    = str(uuid.uuid4())[:8]
    started_at = datetime.now(timezone.utc).isoformat()
    _stop_event   = asyncio.Event()
    _current_exec = {
        "execution_id": exec_id,
        "workflow_id":   wf.id,
        "workflow_name": wf.name,
        "status":        "running",
        "started_at":    started_at,
        "node_results":  [],
        "variables":     {},
    }
    db.save_execution(_current_exec)

    async def _run():
        collected: list[NodeResult] = []
        status = "failed"
        final_vars: dict = {}

        async def on_result(r: NodeResult):
            _live_results[r.node_id] = r.model_dump(mode="json")  # 即時快照
            await _broadcast(r)
            collected.append(r)

        try:
            print(f"[DEBUG] execute_workflow starting...")
            final_vars = await execute_workflow(wf, on_result, _stop_event)
            print(f"[DEBUG] execute_workflow finished, vars={list(final_vars.keys())}")
            status = "success"
            if any(r.status == "failed" for r in collected):
                status = "failed"
        except Exception as e:
            print(f"[ERROR] execute_workflow raised: {e}")
            import traceback; traceback.print_exc()
            status = "failed"

        # 用 finally 確保不論 save 是否成功，done 訊息一定送出
        try:
            finished_at = datetime.now(timezone.utc).isoformat()
            rec = {**_current_exec,
                   "status":       status,
                   "finished_at":  finished_at,
                   "node_results": [r.model_dump(mode="json") for r in collected],
                   "variables":    final_vars}
            db.save_execution(rec)
        except Exception as save_err:
            print(f"[WARN] save_execution failed: {save_err}")
        finally:
            await _broadcast_execution_done(exec_id, status, final_vars)

    asyncio.create_task(_run())
    return {"execution_id": exec_id, "status": "started"}


async def _broadcast_execution_done(exec_id: str, status: str, variables: dict):
    global _last_done
    print(f"[DEBUG] _broadcast_execution_done called: exec_id={exec_id} status={status} clients={len(ws_clients)}")
    msg_data = {"type": "execution_done", "execution_id": exec_id,
                "status": status, "variables": variables}
    _last_done = msg_data          # 保存，供稍後重連的 WS 補收
    msg = json.dumps(msg_data)
    for ws in list(ws_clients):
        try:
            await ws.send_text(msg)
            print(f"[DEBUG] sent execution_done to ws client")
        except Exception as e:
            print(f"[DEBUG] send failed: {e}")


@app.post("/stop")
async def stop():
    if _stop_event:
        _stop_event.set()
    return {"status": "stopping"}


# ── 執行歷史 ───────────────────────────────────────────────────────────────

@app.get("/executions")
async def list_executions():
    return {"executions": db.list_executions()}


@app.delete("/executions/{exec_id}")
async def delete_execution(exec_id: str):
    db.delete_execution(exec_id)
    return {"deleted": exec_id}


@app.delete("/executions")
async def clear_executions():
    db.clear_executions()
    return {"cleared": True}


# ── 可用動作清單 ───────────────────────────────────────────────────────────

@app.get("/actions")
async def list_actions():
    return {"actions": sorted(ACTION_REGISTRY.keys())}


# ── 內建範例工作流 ─────────────────────────────────────────────────────────

def _seed_examples():
    """首次啟動時插入兩個範例工作流"""

    # 範例 1：線性流程（等待 → log → 設定變數）
    linear = {
        "id": "example_linear", "name": "範例 1：線性流程",
        "variables": {"greeting": "Hello"},
        "nodes": [
            {"id": "n1", "action": "log",          "label": "開始", "params": {"message": "工作流啟動"}},
            {"id": "n2", "action": "set_variable",  "label": "設定變數", "params": {"user": "RPA", "count": 0}},
            {"id": "n3", "action": "string_format", "label": "組合訊息",
             "params": {"template": "{{greeting}}, {{user}}!", "output": "msg"}},
            {"id": "n4", "action": "log",           "label": "印出結果", "params": {"message": "{{msg}}"}},
            {"id": "n5", "action": "wait",          "label": "等待 1 秒", "params": {"seconds": 1}},
        ],
        "edges": [
            {"from_node": "n1", "to_node": "n2"},
            {"from_node": "n2", "to_node": "n3"},
            {"from_node": "n3", "to_node": "n4"},
            {"from_node": "n4", "to_node": "n5"},
        ],
    }

    # 範例 2：條件分支（根據變數走不同路徑）
    branch = {
        "id": "example_branch", "name": "範例 2：條件分支",
        "variables": {"score": 85},
        "nodes": [
            {"id": "start",  "action": "log",          "label": "開始評分", "params": {"message": "分數：{{score}}"}},
            {"id": "pass",   "action": "log",           "label": "及格",    "params": {"message": "通過！分數 {{score}} >= 60"}},
            {"id": "fail",   "action": "log",           "label": "不及格",  "params": {"message": "未通過，分數 {{score}} < 60"}},
            {"id": "end",    "action": "set_variable",  "label": "結束",    "params": {"done": True}},
        ],
        "edges": [
            {"from_node": "start", "to_node": "pass", "condition": "{{score}} >= 60"},
            {"from_node": "start", "to_node": "fail", "condition": "{{score}} < 60"},
            {"from_node": "pass",  "to_node": "end"},
            {"from_node": "fail",  "to_node": "end"},
        ],
    }

    # 範例 3：HTTP 請求
    http_wf = {
        "id": "example_http", "name": "範例 3：HTTP 請求",
        "variables": {},
        "nodes": [
            {"id": "req",  "action": "http_get",     "label": "取得假資料",
             "params": {"url": "https://jsonplaceholder.typicode.com/todos/1", "output": "todo"}},
            {"id": "log1", "action": "log",           "label": "印出狀態",
             "params": {"message": "HTTP 狀態：{{http_status}}"}},
        ],
        "edges": [
            {"from_node": "req", "to_node": "log1"},
        ],
    }

    for wf in [linear, branch, http_wf]:
        if db.load_workflow(wf["id"]) is None:
            db.save_workflow(wf["id"], wf["name"], wf)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8008, reload=False)
