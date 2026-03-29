"""巨集錄製器 — 封裝 pynput 監聽，附加時間戳並儲存事件序列

（InputListener 邏輯複製自 Case 1，Case 2 完全獨立）
"""

import asyncio
import platform
import time
from pynput import keyboard, mouse
from models import InputEvent, EventType


class MacroRecorder:
    """錄製鍵盤/滑鼠事件，存為可回放的事件序列。

    用法：
        recorder = MacroRecorder(loop, event_queue)
        recorder.start()
        # ...等待使用者操作...
        events = recorder.stop()   # 回傳事件清單
    """

    MOVE_THROTTLE = 0.05  # 移動事件最小間隔（秒）

    def __init__(self, loop: asyncio.AbstractEventLoop, event_queue: asyncio.Queue):
        self._loop = loop
        self._event_queue = event_queue   # 推送給 WebSocket 即時顯示
        self._keyboard_listener = None
        self._mouse_listener    = None
        self._events: list[InputEvent] = []
        self._start_time   = 0.0
        self._last_move_at = 0.0
        self._recording    = False

    @property
    def recording(self) -> bool:
        return self._recording

    def start(self):
        if self._recording:
            return
        self._events = []
        self._start_time = time.time()
        self._recording = True

        self._keyboard_listener = keyboard.Listener(
            on_press=self._on_key_press,
            on_release=self._on_key_release,
        )
        self._mouse_listener = mouse.Listener(
            on_move=self._on_mouse_move,
            on_click=self._on_mouse_click,
            on_scroll=self._on_mouse_scroll,
        )
        self._keyboard_listener.start()
        self._mouse_listener.start()

    def stop(self) -> list[InputEvent]:
        """停止錄製，回傳完整事件清單"""
        if not self._recording:
            return self._events
        self._recording = False
        if self._keyboard_listener:
            self._keyboard_listener.stop()
            self._keyboard_listener = None
        if self._mouse_listener:
            self._mouse_listener.stop()
            self._mouse_listener = None
        return self._events

    @property
    def duration(self) -> float:
        return round(time.time() - self._start_time, 3) if self._start_time else 0.0

    @property
    def platform_name(self) -> str:
        return platform.system().lower()  # "darwin", "windows", "linux"

    # ── 內部 ──

    def _elapsed(self) -> float:
        return round(time.time() - self._start_time, 4)

    def _record(self, event: InputEvent):
        """記錄事件並推送給前端"""
        self._events.append(event)
        asyncio.run_coroutine_threadsafe(
            self._event_queue.put({"type": "record_event", "event": event.model_dump()}),
            self._loop,
        )

    @staticmethod
    def _key_to_str(key) -> str:
        if isinstance(key, keyboard.Key):
            return key.name
        elif isinstance(key, keyboard.KeyCode):
            if key.char:
                return key.char
            return f"vk_{key.vk}" if key.vk else "unknown"
        return str(key)

    def _on_key_press(self, key):
        if not self._recording:
            return
        self._record(InputEvent(type=EventType.KEY_PRESS,
                                timestamp=self._elapsed(),
                                key=self._key_to_str(key)))

    def _on_key_release(self, key):
        if not self._recording:
            return
        self._record(InputEvent(type=EventType.KEY_RELEASE,
                                timestamp=self._elapsed(),
                                key=self._key_to_str(key)))

    def _on_mouse_move(self, x: int, y: int):
        if not self._recording:
            return
        now = time.time()
        if now - self._last_move_at < self.MOVE_THROTTLE:
            return
        self._last_move_at = now
        self._record(InputEvent(type=EventType.MOUSE_MOVE,
                                timestamp=self._elapsed(),
                                x=int(x), y=int(y)))

    def _on_mouse_click(self, x: int, y: int, btn, pressed: bool):
        if not self._recording:
            return
        self._record(InputEvent(type=EventType.MOUSE_CLICK,
                                timestamp=self._elapsed(),
                                x=int(x), y=int(y),
                                button=btn.name, pressed=pressed))

    def _on_mouse_scroll(self, x: int, y: int, dx: int, dy: int):
        if not self._recording:
            return
        self._record(InputEvent(type=EventType.MOUSE_SCROLL,
                                timestamp=self._elapsed(),
                                x=int(x), y=int(y),
                                dx=int(dx), dy=int(dy)))
