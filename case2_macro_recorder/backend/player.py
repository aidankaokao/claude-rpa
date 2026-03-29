"""巨集回放引擎 — 用 pyautogui 重現錄製的操作序列

在獨立執行緒中運行（pyautogui 為阻塞式 API），
透過 asyncio.Queue 回報進度給 WebSocket。
"""

import asyncio
import threading
import time
import pyautogui
from models import InputEvent, EventType

# pyautogui 安全設定
pyautogui.FAILSAFE = True    # 滑鼠移到左上角 (0,0) 可強制中止
pyautogui.PAUSE = 0          # 不自動加額外延遲（我們自己控制時序）

# pynput key 名稱 → pyautogui key 名稱
KEY_MAP: dict[str, str | None] = {
    "ctrl_l": "ctrl",     "ctrl_r": "ctrl",
    "shift":  "shift",    "shift_l": "shift",   "shift_r": "shift",
    "alt_l":  "alt",      "alt_r":  "alt",       "alt_gr": "altright",
    "cmd":    "command",  "cmd_r":  "command",   # macOS
    "super_l":"winleft",  "super_r":"winright",  # Windows
    "enter":  "enter",    "return": "enter",
    "space":  "space",    "tab":    "tab",
    "backspace": "backspace", "delete": "delete",
    "esc":    "escape",
    "up":     "up",       "down":   "down",
    "left":   "left",     "right":  "right",
    "home":   "home",     "end":    "end",
    "page_up":"pageup",   "page_down":"pagedown",
    "caps_lock": "capslock",
    "f1": "f1",  "f2": "f2",  "f3": "f3",  "f4": "f4",
    "f5": "f5",  "f6": "f6",  "f7": "f7",  "f8": "f8",
    "f9": "f9",  "f10":"f10", "f11":"f11", "f12":"f12",
    "insert": "insert", "print_screen": "printscreen",
    "scroll_lock": "scrolllock", "pause": "pause",
    "num_lock": "numlock",
    # 媒體鍵等不支援的按鍵映射到 None（跳過）
    "media_play_pause": None, "media_next": None,
    "media_previous": None, "media_volume_up": None,
    "media_volume_down": None, "media_volume_mute": None,
}


class MacroPlayer:
    """在背景執行緒中回放巨集事件序列"""

    def __init__(self, loop: asyncio.AbstractEventLoop, status_queue: asyncio.Queue):
        self._loop   = loop
        self._queue  = status_queue
        self._playing = False
        self._thread: threading.Thread | None = None

    @property
    def playing(self) -> bool:
        return self._playing

    def play(self, events: list[InputEvent], speed: float = 1.0):
        """啟動回放（非阻塞）"""
        if self._playing:
            return
        self._playing = True
        self._thread = threading.Thread(
            target=self._play_thread, args=(events, speed), daemon=True
        )
        self._thread.start()

    def stop(self):
        """請求停止回放"""
        self._playing = False

    # ── 內部 ──

    def _notify(self, data: dict):
        asyncio.run_coroutine_threadsafe(self._queue.put(data), self._loop)

    def _play_thread(self, events: list[InputEvent], speed: float):
        try:
            sorted_events = sorted(events, key=lambda e: e.timestamp)
            total = len(sorted_events)
            prev_ts = 0.0

            for i, event in enumerate(sorted_events):
                if not self._playing:
                    break

                # 等待時間
                delta = (event.timestamp - prev_ts) / max(speed, 0.1)
                if delta > 0:
                    time.sleep(delta)
                prev_ts = event.timestamp

                # 執行動作
                self._execute(event)

                # 回報進度
                self._notify({"type": "play_progress", "index": i + 1, "total": total})

            self._notify({"type": "play_done"})

        except pyautogui.FailSafeException:
            self._notify({"type": "error", "message": "FAILSAFE 觸發：滑鼠移到左上角，回放已中止"})
        except Exception as e:
            self._notify({"type": "error", "message": str(e)})
        finally:
            self._playing = False

    def _execute(self, event: InputEvent):
        """執行單一事件"""
        t = event.type

        if t == EventType.MOUSE_MOVE:
            pyautogui.moveTo(event.x, event.y)

        elif t == EventType.MOUSE_CLICK:
            btn = event.button or "left"
            if event.pressed:
                pyautogui.mouseDown(event.x, event.y, button=btn)
            else:
                pyautogui.mouseUp(event.x, event.y, button=btn)

        elif t == EventType.MOUSE_SCROLL:
            # pyautogui.scroll 以「格數」計，dy > 0 = 往上
            pyautogui.scroll(event.dy or 0, x=event.x, y=event.y)

        elif t in (EventType.KEY_PRESS, EventType.KEY_RELEASE):
            key_name = self._map_key(event.key or "")
            if key_name is None:
                return  # 不支援的按鍵，跳過
            if t == EventType.KEY_PRESS:
                pyautogui.keyDown(key_name)
            else:
                pyautogui.keyUp(key_name)

    @staticmethod
    def _map_key(pynput_key: str) -> str | None:
        """將 pynput 按鍵名稱對應到 pyautogui 名稱"""
        if pynput_key in KEY_MAP:
            return KEY_MAP[pynput_key]
        # vk_ 開頭的虛擬鍵跳過
        if pynput_key.startswith("vk_") or pynput_key == "unknown":
            return None
        # 單一字元直接使用
        if len(pynput_key) == 1:
            return pynput_key
        return None
