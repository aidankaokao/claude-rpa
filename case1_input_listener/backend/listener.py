"""輸入事件監聽器 — 封裝 pynput 的鍵盤/滑鼠監聽"""

import asyncio
import time
from pynput import keyboard, mouse
from models import InputEvent, EventType


class InputListener:
    """全域鍵盤/滑鼠事件監聽器

    使用 pynput 在背景執行緒監聽事件，
    將事件放入 asyncio.Queue 供 WebSocket 廣播。

    用法：
        listener = InputListener(loop, queue)
        listener.start()
        # ... 從 queue 讀取事件 ...
        listener.stop()
    """

    def __init__(self, loop: asyncio.AbstractEventLoop, queue: asyncio.Queue):
        self._loop = loop
        self._queue = queue
        self._keyboard_listener = None
        self._mouse_listener = None
        self._start_time = 0.0
        self._running = False
        # 滑鼠移動節流：最小間隔（秒）
        self._move_throttle = 0.05  # 50ms，約 20fps
        self._last_move_time = 0.0

    @property
    def running(self) -> bool:
        return self._running

    def start(self):
        """啟動鍵盤/滑鼠監聽"""
        if self._running:
            return
        self._start_time = time.time()
        self._running = True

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

    def stop(self):
        """停止監聽"""
        if not self._running:
            return
        self._running = False
        if self._keyboard_listener:
            self._keyboard_listener.stop()
            self._keyboard_listener = None
        if self._mouse_listener:
            self._mouse_listener.stop()
            self._mouse_listener = None

    def _elapsed(self) -> float:
        """取得相對於開始時間的經過秒數"""
        return round(time.time() - self._start_time, 4)

    def _enqueue(self, event: InputEvent):
        """將事件放入 async queue（跨執行緒安全）"""
        asyncio.run_coroutine_threadsafe(
            self._queue.put(event), self._loop
        )

    # ── 鍵盤 callback ──

    def _key_to_str(self, key) -> str:
        """將 pynput Key 轉為字串"""
        if isinstance(key, keyboard.Key):
            return key.name  # "ctrl_l", "shift", "enter", "space"
        elif isinstance(key, keyboard.KeyCode):
            if key.char:
                return key.char  # "a", "b", "1"
            # vk (virtual key) 存在但沒有 char 的情況
            return f"vk_{key.vk}" if key.vk else "unknown"
        return str(key)

    def _on_key_press(self, key):
        if not self._running:
            return
        self._enqueue(InputEvent(
            type=EventType.KEY_PRESS,
            timestamp=self._elapsed(),
            key=self._key_to_str(key),
        ))

    def _on_key_release(self, key):
        if not self._running:
            return
        self._enqueue(InputEvent(
            type=EventType.KEY_RELEASE,
            timestamp=self._elapsed(),
            key=self._key_to_str(key),
        ))

    # ── 滑鼠 callback ──

    def _on_mouse_move(self, x: int, y: int):
        if not self._running:
            return
        # 節流：避免移動事件過於頻繁
        now = time.time()
        if now - self._last_move_time < self._move_throttle:
            return
        self._last_move_time = now
        self._enqueue(InputEvent(
            type=EventType.MOUSE_MOVE,
            timestamp=self._elapsed(),
            x=int(x),
            y=int(y),
        ))

    def _on_mouse_click(self, x: int, y: int, btn, pressed: bool):
        if not self._running:
            return
        self._enqueue(InputEvent(
            type=EventType.MOUSE_CLICK,
            timestamp=self._elapsed(),
            x=int(x),
            y=int(y),
            button=btn.name,  # "left", "right", "middle"
            pressed=pressed,
        ))

    def _on_mouse_scroll(self, x: int, y: int, dx: int, dy: int):
        if not self._running:
            return
        self._enqueue(InputEvent(
            type=EventType.MOUSE_SCROLL,
            timestamp=self._elapsed(),
            x=int(x),
            y=int(y),
            dx=int(dx),
            dy=int(dy),
        ))
