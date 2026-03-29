from enum import Enum
from typing import Any
from pydantic import BaseModel


# ── 工作流定義 ──────────────────────────────────────────────────────────────

class NodeDef(BaseModel):
    """單一節點定義"""
    id:      str
    action:  str                    # 對應 actions 中的動作名稱
    params:  dict[str, Any] = {}    # 動作參數（可含 {{variable}} 佔位符）
    label:   str = ""


class EdgeDef(BaseModel):
    """有向邊（節點連線）"""
    from_node: str
    to_node:   str
    condition: str | None = None    # None = 無條件；字串 = 條件表達式


class WorkflowDef(BaseModel):
    """完整工作流定義"""
    id:        str = "wf_default"
    name:      str = "未命名工作流"
    nodes:     list[NodeDef] = []
    edges:     list[EdgeDef] = []
    variables: dict[str, Any] = {}  # 初始變數


# ── 執行狀態 ───────────────────────────────────────────────────────────────

class NodeStatus(str, Enum):
    PENDING  = "pending"
    RUNNING  = "running"
    SUCCESS  = "success"
    FAILED   = "failed"
    SKIPPED  = "skipped"


class NodeResult(BaseModel):
    node_id:    str
    status:     NodeStatus
    output:     dict[str, Any] = {}   # 輸出變數（可被下游節點使用）
    message:    str = ""
    elapsed_ms: int = 0


class ExecutionRecord(BaseModel):
    execution_id: str
    workflow_id:  str
    workflow_name: str
    status:       str        # running / success / failed
    started_at:   str
    finished_at:  str = ""
    node_results: list[NodeResult] = []
    variables:    dict[str, Any] = {}
