"""影像前處理：灰階、降噪、二值化，以及在截圖上繪製辨識結果"""

import cv2
import numpy as np


# ── OCR 前處理 ──

def to_gray(img: np.ndarray) -> np.ndarray:
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img


def prepare_for_ocr(img: np.ndarray) -> np.ndarray:
    """灰階 → 放大（若太小）→ 降噪 → Otsu 二值化"""
    gray = to_gray(img)
    h, w = gray.shape
    # 小圖放大以提升 OCR 準確度
    if w < 600:
        scale = 600 / w
        gray = cv2.resize(
            gray, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC
        )
    gray = cv2.fastNlMeansDenoising(gray, h=10)
    _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    return thresh


# ── 標注繪製 ──

def draw_matches(img: np.ndarray, matches: list) -> np.ndarray:
    """在截圖上用綠框標出模板匹配結果"""
    out = img.copy()
    color = (0, 220, 80)
    for m in matches:
        cv2.rectangle(out, (m.x, m.y), (m.x + m.width, m.y + m.height), color, 2)
        label = f"{m.confidence:.0%}"
        cv2.putText(
            out, label, (m.x + 3, max(m.y - 6, 12)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.55, color, 1, cv2.LINE_AA,
        )
    return out


def draw_ocr(img: np.ndarray, results: list) -> np.ndarray:
    """在截圖上用藍框標出 OCR 辨識區塊"""
    out = img.copy()
    color = (255, 120, 30)
    for r in results:
        cv2.rectangle(out, (r.x, r.y), (r.x + r.width, r.y + r.height), color, 1)
    return out
