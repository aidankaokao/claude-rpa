from enum import Enum
from typing import Any
from pydantic import BaseModel


class StepType(str, Enum):
    LAUNCH_APP    = "launch_app"       # 開啟應用程式
    ACTIVATE_WIN  = "activate_window"  # 將視窗帶到最前
    WAIT_TEMPLATE = "wait_template"    # 等待模板出現
    CLICK_TEMPLATE= "click_template"   # 找到模板並點擊
    CLICK_XY      = "click_xy"         # 點擊絕對座標
    TYPE_TEXT     = "type_text"        # 輸入文字
    PRESS_KEY     = "press_key"        # 按下按鍵
    WAIT_SECONDS  = "wait_seconds"     # 等待 N 秒
    SCREENSHOT    = "screenshot"       # 截圖存證（不執行操作）


class AutomationStep(BaseModel):
    id:     str
    type:   StepType
    label:  str = ""
    params: dict[str, Any] = {}


class StepStatus(str, Enum):
    PENDING  = "pending"
    RUNNING  = "running"
    SUCCESS  = "success"
    FAILED   = "failed"
    SKIPPED  = "skipped"


class StepResult(BaseModel):
    step_id:    str
    status:     StepStatus
    message:    str = ""
    screenshot: str | None = None   # base64 JPEG
    elapsed_ms: int = 0


class RunRequest(BaseModel):
    steps: list[AutomationStep]


class AppInfo(BaseModel):
    name: str
