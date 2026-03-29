from __future__ import annotations
from typing import Any, Optional
from pydantic import BaseModel, Field


class EdgeDef(BaseModel):
    from_: str = Field(alias="from")
    to: str
    condition: str = ""

    model_config = {"populate_by_name": True}


class NodeDef(BaseModel):
    id: str
    action: str
    params: dict[str, Any] = {}
    label: str = ""


class WorkflowDef(BaseModel):
    name: str = "Untitled Workflow"
    nodes: list[NodeDef] = []
    edges: list[EdgeDef] = []


class LLMConfig(BaseModel):
    base_url: str = "https://api.openai.com/v1"
    api_key: str = ""
    vision_model: str = "gpt-4o"
    text_model: str = "gpt-4o"


class ExecuteRequest(BaseModel):
    workflow: WorkflowDef


class AnalyzeScreenRequest(BaseModel):
    llm: LLMConfig


class GenerateWorkflowRequest(BaseModel):
    task: str
    llm: LLMConfig


class ScheduleCreate(BaseModel):
    name: str
    workflow_id: str
    schedule_type: str = 'interval'   # 'interval' | 'daily'
    interval_seconds: int = 60
    scheduled_time: Optional[str] = None  # HH:MM for daily type


class ScheduleUpdate(BaseModel):
    name: Optional[str] = None
    enabled: Optional[bool] = None
    interval_seconds: Optional[int] = None


class NodeResult(BaseModel):
    node_id: str
    action: str
    status: str = "pending"   # pending | running | success | failed
    output: Any = None
    error: Optional[str] = None
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
