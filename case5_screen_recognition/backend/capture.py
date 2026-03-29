"""螢幕擷取：使用 mss 高速截圖，輸出 OpenCV BGR 格式"""

import base64
import io

import cv2
import mss
import numpy as np


class ScreenCapture:
    def capture(self, x: int = 0, y: int = 0, w: int = 0, h: int = 0) -> np.ndarray:
        """截取螢幕，回傳 BGR numpy array。
        w=0, h=0 → 主螢幕全畫面。
        """
        with mss.mss() as sct:
            if w and h:
                region = {"left": x, "top": y, "width": w, "height": h}
            else:
                region = sct.monitors[1]   # 主螢幕
            raw = sct.grab(region)
            img = np.array(raw)            # BGRA
        return cv2.cvtColor(img, cv2.COLOR_BGRA2BGR)

    @staticmethod
    def to_base64_jpeg(img: np.ndarray, scale: float = 1.0, quality: int = 80) -> str:
        """把 BGR ndarray 轉成 base64 JPEG 字串"""
        if scale < 1.0:
            h, w = img.shape[:2]
            img = cv2.resize(
                img,
                (int(w * scale), int(h * scale)),
                interpolation=cv2.INTER_AREA,
            )
        _, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, quality])
        return base64.b64encode(buf.tobytes()).decode()
