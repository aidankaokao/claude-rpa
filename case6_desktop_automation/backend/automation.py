"""DesktopAutomation：截圖 + 模板匹配 + pyautogui 操作的整合層"""
import base64
import time
from pathlib import Path

import cv2
import mss
import numpy as np
import pyautogui

pyautogui.FAILSAFE = True   # 移到左上角可緊急停止
pyautogui.PAUSE = 0.05


TEMPLATES_DIR = Path(__file__).parent / "templates"
TEMPLATES_DIR.mkdir(exist_ok=True)


# ── 截圖 ──────────────────────────────────────────────────────────────────

def capture_screen() -> np.ndarray:
    with mss.mss() as sct:
        raw = sct.grab(sct.monitors[1])
        img = np.array(raw)
    return cv2.cvtColor(img, cv2.COLOR_BGRA2BGR)


def to_jpeg_b64(img: np.ndarray, scale: float = 0.5, quality: int = 75) -> str:
    if scale != 1.0:
        h, w = img.shape[:2]
        img = cv2.resize(img, (int(w * scale), int(h * scale)))
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:
        return ""
    return base64.b64encode(buf.tobytes()).decode()


# ── 模板匹配 ──────────────────────────────────────────────────────────────

def find_template(
    screen: np.ndarray,
    template_name: str,
    threshold: float = 0.8,
) -> tuple[int, int, int, int, float] | None:
    """
    在 screen 中搜尋模板，回傳 (cx, cy, w, h, confidence) 或 None。
    cx/cy 為匹配框中心點（原始螢幕座標）。
    """
    tpl_path = TEMPLATES_DIR / f"{template_name}.png"
    if not tpl_path.exists():
        raise FileNotFoundError(f"模板 '{template_name}' 不存在")

    template = cv2.imread(str(tpl_path))
    gray_s = cv2.cvtColor(screen,   cv2.COLOR_BGR2GRAY)
    gray_t = cv2.cvtColor(template, cv2.COLOR_BGR2GRAY)

    result = cv2.matchTemplate(gray_s, gray_t, cv2.TM_CCOEFF_NORMED)
    _, max_val, _, max_loc = cv2.minMaxLoc(result)

    if max_val < threshold:
        return None

    th, tw = gray_t.shape[:2]
    x, y = max_loc
    cx, cy = x + tw // 2, y + th // 2
    return cx, cy, tw, th, float(max_val)


def draw_result(screen: np.ndarray, match: tuple) -> np.ndarray:
    cx, cy, tw, th, conf = match
    annotated = screen.copy()
    x1, y1 = cx - tw // 2, cy - th // 2
    x2, y2 = x1 + tw, y1 + th
    cv2.rectangle(annotated, (x1, y1), (x2, y2), (0, 220, 130), 2)
    label = f"{conf:.2f}"
    cv2.putText(annotated, label, (x1, y1 - 6),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 220, 130), 1, cv2.LINE_AA)
    return annotated


# ── pyautogui 操作 ────────────────────────────────────────────────────────

def click_at(x: int, y: int, button: str = "left", clicks: int = 1):
    pyautogui.click(x, y, button=button, clicks=clicks, interval=0.1)


def type_text(text: str, interval: float = 0.05):
    pyautogui.write(text, interval=interval)


def press_key(key: str):
    """支援單鍵（'enter'）與組合鍵（'ctrl+c'、'command+v'）"""
    if "+" in key:
        parts = [k.strip() for k in key.split("+")]
        pyautogui.hotkey(*parts)
    else:
        pyautogui.press(key)
