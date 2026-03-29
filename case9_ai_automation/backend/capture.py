"""螢幕截圖：使用 mss + Pillow，回傳 base64 JPEG"""
import base64
import io

import mss
from PIL import Image


def capture_screen_b64(quality: int = 60) -> str:
    """截取主螢幕，回傳 base64 JPEG"""
    with mss.mss() as sct:
        monitor = sct.monitors[1]
        screenshot = sct.grab(monitor)
        img = Image.frombytes("RGB", screenshot.size, screenshot.bgra, "raw", "BGRX")
        # resize to max 1280px wide for LLM
        if img.width > 1280:
            ratio = 1280 / img.width
            img = img.resize((1280, int(img.height * ratio)), Image.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=quality)
        return base64.b64encode(buf.getvalue()).decode()
