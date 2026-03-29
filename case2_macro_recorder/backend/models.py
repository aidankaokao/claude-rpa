"""Case 2 資料模型"""

from pydantic import BaseModel
from enum import Enum
from typing import Optional
import uuid
from datetime import datetime


class EventType(str, Enum):
    KEY_PRESS    = "key_press"
    KEY_RELEASE  = "key_release"
    MOUSE_MOVE   = "mouse_move"
    MOUSE_CLICK  = "mouse_click"
    MOUSE_SCROLL = "mouse_scroll"


class InputEvent(BaseModel):
    """單一輸入事件（與 Case 1 相同結構）"""
    type: EventType
    timestamp: float
    key:     Optional[str]  = None
    x:       Optional[int]  = None
    y:       Optional[int]  = None
    button:  Optional[str]  = None
    pressed: Optional[bool] = None
    dx:      Optional[int]  = None
    dy:      Optional[int]  = None


class MacroMeta(BaseModel):
    """巨集 metadata（不含 events，用於清單顯示）"""
    id:          str
    name:        str
    duration:    float
    event_count: int
    platform:    str
    created_at:  str


class Macro(MacroMeta):
    """完整巨集（含 events，用於回放）"""
    events: list[InputEvent]


class SaveMacroRequest(BaseModel):
    name: str
