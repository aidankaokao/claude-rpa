from pydantic import BaseModel
from enum import Enum
from typing import Optional


class ActionType(str, Enum):
    NAVIGATE      = "navigate"
    CLICK         = "click"
    FILL          = "fill"
    SELECT        = "select"
    HOVER         = "hover"
    PRESS_KEY     = "press_key"
    SCROLL        = "scroll"
    WAIT_SELECTOR = "wait_selector"
    WAIT_TIMEOUT  = "wait_timeout"
    GET_TEXT      = "get_text"
    SCREENSHOT    = "screenshot"


class BrowserAction(BaseModel):
    type: ActionType
    url: Optional[str]      = None  # navigate
    selector: Optional[str] = None  # click / fill / select / hover / wait_selector / get_text
    value: Optional[str]    = None  # fill / select
    key: Optional[str]      = None  # press_key（如 "Enter"、"Tab"、"Control+a"）
    timeout: int            = 10000 # ms，適用多數動作
    scroll_y: int           = 300   # scroll 時往下幾 px


class ActionResult(BaseModel):
    success: bool
    action_type: ActionType
    screenshot: Optional[str] = None   # base64 PNG，由 main.py 填入
    text: Optional[str]       = None   # get_text 結果
    current_url: Optional[str] = None
    title: Optional[str]      = None
    error: Optional[str]      = None
    duration_ms: int           = 0


class BrowserStatus(BaseModel):
    running: bool
    current_url: Optional[str] = None
    title: Optional[str]       = None
