"""事件模型定義 — 統一的輸入事件結構"""

from pydantic import BaseModel
from enum import Enum
from typing import Optional


class EventType(str, Enum):
    """輸入事件類型"""
    KEY_PRESS = "key_press"
    KEY_RELEASE = "key_release"
    MOUSE_MOVE = "mouse_move"
    MOUSE_CLICK = "mouse_click"
    MOUSE_SCROLL = "mouse_scroll"


class InputEvent(BaseModel):
    """統一的輸入事件模型

    所有鍵盤/滑鼠事件都轉換為這個結構，
    透過 WebSocket 以 JSON 推送到前端。
    """
    type: EventType
    timestamp: float          # 事件發生的時間（秒，相對於監聽開始）
    # 鍵盤欄位
    key: Optional[str] = None          # 按鍵名稱（"a", "ctrl_l", "enter"）
    # 滑鼠欄位
    x: Optional[int] = None           # 滑鼠 X 座標
    y: Optional[int] = None           # 滑鼠 Y 座標
    button: Optional[str] = None      # 滑鼠按鈕（"left", "right", "middle"）
    pressed: Optional[bool] = None    # 是否按下（click 事件用）
    dx: Optional[int] = None          # 滾輪水平差值
    dy: Optional[int] = None          # 滾輪垂直差值
