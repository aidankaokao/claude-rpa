"""Case 9: AI 智慧自動化 — FastAPI 後端
Port: 8009

端點：
  POST   /analyze-screen        截圖 → 呼叫視覺 LLM → 回傳 UI 元素分析（JSON）
  POST   /generate-workflow      自然語言描述 → 呼叫 LLM → 回傳 WorkflowDef JSON（SSE 串流）
  POST   /execute                執行工作流
  POST   /stop                   中止執行
  GET    /execution/current      即時節點狀態快照
  GET    /executions             執行歷史
  GET    /workflows              列出工作流
  POST   /workflows              儲存工作流
  GET    /workflows/{id}         載入工作流
  DELETE /workflows/{id}         刪除工作流
  GET    /screenshot             截取目前螢幕（base64 JPEG）
  GET    /actions                列出所有可用動作
  WS     /ws/execution           即時節點結果推送
"""

import asyncio
import json
import re
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

from models import WorkflowDef, NodeResult
from engine import execute_workflow, is_running
from actions import ACTION_REGISTRY
import database as db
from capture import capture_screen_b64
from llm_client import analyze_screenshot, generate_workflow_stream


ws_clients: list[WebSocket] = []
_stop_event: asyncio.Event | None = None
_current_exec: dict = {}
_last_done: dict | None = None        # 最後一次 execution_done 事件，WS 重連後補發
_live_results: dict[str, dict] = {}   # 執行中節點狀態快照，供前端 poll


# ── Pydantic 請求模型 ──────────────────────────────────────────────────────

class LLMConfig(BaseModel):
    base_url:     str = "http://localhost:11434/v1"
    api_key:      str = "ollama"
    vision_model: str = "llava"
    text_model:   str = "llama3"

class AnalyzeRequest(BaseModel):
    llm: LLMConfig = LLMConfig()

class GenerateRequest(BaseModel):
    task: str
    llm:  LLMConfig = LLMConfig()


# ── 應用程式生命週期 ───────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    _seed_examples()
    yield


app = FastAPI(title="Case 9 - AI Automation", lifespan=lifespan)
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


# ── 截圖 ───────────────────────────────────────────────────────────────────

@app.get("/screenshot")
async def screenshot():
    """截取目前螢幕，回傳 base64 JPEG"""
    loop = asyncio.get_running_loop()
    try:
        b64 = await loop.run_in_executor(None, capture_screen_b64)
        return {"image": b64}
    except Exception as e:
        return JSONResponse({"error": f"截圖失敗：{e}"}, status_code=500)


# ── AI 分析 ────────────────────────────────────────────────────────────────

@app.post("/analyze-screen")
async def analyze_screen(req: AnalyzeRequest = AnalyzeRequest()):
    """截圖 → 呼叫視覺 LLM → 回傳 UI 元素分析"""
    loop = asyncio.get_running_loop()
    try:
        b64 = await loop.run_in_executor(None, capture_screen_b64)
    except Exception as e:
        return JSONResponse({"error": f"截圖失敗：{e}"}, status_code=500)

    try:
        result = await loop.run_in_executor(
            None, analyze_screenshot, b64,
            req.llm.base_url, req.llm.api_key, req.llm.vision_model
        )
        return {"screenshot": b64, "analysis": result}
    except Exception as e:
        return JSONResponse(
            {"error": f"LLM 分析失敗：{e}", "screenshot": b64},
            status_code=503
        )


@app.post("/generate-workflow")
async def generate_workflow(req: GenerateRequest):
    """SSE 串流回傳 LLM 生成的工作流 JSON"""
    async def event_stream():
        loop = asyncio.get_running_loop()
        full_text = ""

        try:
            def run_gen():
                return list(generate_workflow_stream(
                    req.task,
                    req.llm.base_url, req.llm.api_key, req.llm.text_model
                ))

            chunks = await loop.run_in_executor(None, run_gen)
            for chunk in chunks:
                full_text += chunk
                data = json.dumps({"type": "chunk", "content": chunk}, ensure_ascii=False)
                yield f"data: {data}\n\n"

            # 嘗試從回應中解析 JSON
            match = re.search(r'\{[\s\S]*\}', full_text)
            wf = None
            if match:
                try:
                    wf = json.loads(match.group())
                except Exception:
                    pass

            done_data = json.dumps(
                {"type": "done", "workflow": wf, "raw": full_text},
                ensure_ascii=False
            )
            yield f"data: {done_data}\n\n"

        except Exception as e:
            error_data = json.dumps(
                {"type": "error", "message": f"LLM 生成失敗（請確認 Ollama 已啟動）：{e}"},
                ensure_ascii=False
            )
            yield f"data: {error_data}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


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
    _last_done = None
    _live_results = {}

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
            _live_results[r.node_id] = r.model_dump(mode="json")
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
    print(f"[DEBUG] _broadcast_execution_done: exec_id={exec_id} status={status} clients={len(ws_clients)}")
    msg_data = {"type": "execution_done", "execution_id": exec_id,
                "status": status, "variables": variables}
    _last_done = msg_data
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
    """首次啟動時插入範例工作流"""

    # 範例 1：AI 分析範本
    ai_example = {
        "id": "example_ai_generated", "name": "AI 生成範例：HTTP + 記錄",
        "variables": {"url": "https://jsonplaceholder.typicode.com/todos/1"},
        "nodes": [
            {"id": "n1", "action": "log",      "label": "開始任務",
             "params": {"message": "開始執行 AI 生成的工作流"}},
            {"id": "n2", "action": "http_get", "label": "取得資料",
             "params": {"url": "{{url}}", "output": "todo"}},
            {"id": "n3", "action": "log",      "label": "印出結果",
             "params": {"message": "HTTP 狀態：{{http_status}}"}},
            {"id": "n4", "action": "set_variable", "label": "標記完成",
             "params": {"done": True, "source": "AI generated"}},
        ],
        "edges": [
            {"from_node": "n1", "to_node": "n2"},
            {"from_node": "n2", "to_node": "n3"},
            {"from_node": "n3", "to_node": "n4"},
        ],
    }

    # 範例 2：計算流程
    calc_example = {
        "id": "example_calculation", "name": "計算流程範例",
        "variables": {"a": 10, "b": 5},
        "nodes": [
            {"id": "n1", "action": "log",       "label": "開始計算",
             "params": {"message": "計算 {{a}} + {{b}}"}},
            {"id": "n2", "action": "calculate", "label": "加法",
             "params": {"expression": "{{a}} + {{b}}", "output": "sum"}},
            {"id": "n3", "action": "string_format", "label": "格式化結果",
             "params": {"template": "計算結果：{{sum}}", "output": "result_msg"}},
            {"id": "n4", "action": "log",       "label": "輸出結果",
             "params": {"message": "{{result_msg}}"}},
        ],
        "edges": [
            {"from_node": "n1", "to_node": "n2"},
            {"from_node": "n2", "to_node": "n3"},
            {"from_node": "n3", "to_node": "n4"},
        ],
    }

    for wf in [ai_example, calc_example]:
        if db.load_workflow(wf["id"]) is None:
            db.save_workflow(wf["id"], wf["name"], wf)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8009, reload=False)
