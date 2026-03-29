"""模板匹配：OpenCV matchTemplate + NMS 去除重疊框

流程：
  1. 螢幕與模板分別轉灰階
  2. cv2.TM_CCOEFF_NORMED 計算相似度矩陣
  3. 取門檻以上的位置
  4. NMS（非極大值抑制）去除高度重疊的框，保留信心度最高的
"""

import cv2
import numpy as np
from models import MatchResult
from preprocessor import to_gray


class TemplateMatcher:
    @staticmethod
    def match(
        screen: np.ndarray,
        template: np.ndarray,
        threshold: float = 0.8,
    ) -> list[MatchResult]:
        sg = to_gray(screen)
        tg = to_gray(template)
        th, tw = tg.shape[:2]
        sh, sw = sg.shape[:2]

        if th > sh or tw > sw:
            return []   # 模板大於螢幕，無法匹配

        result = cv2.matchTemplate(sg, tg, cv2.TM_CCOEFF_NORMED)
        ys, xs = np.where(result >= threshold)

        raw = [
            MatchResult(
                x=int(x), y=int(y),
                width=tw, height=th,
                confidence=float(result[y, x]),
            )
            for x, y in zip(xs, ys)
        ]
        return _nms(raw)


def _nms(matches: list[MatchResult], iou_threshold: float = 0.3) -> list[MatchResult]:
    """Greedy NMS：按信心度由高到低，去除 IoU 超過門檻的候選框"""
    kept: list[MatchResult] = []
    for m in sorted(matches, key=lambda m: -m.confidence):
        if not any(_iou(m, k) > iou_threshold for k in kept):
            kept.append(m)
    return kept


def _iou(a: MatchResult, b: MatchResult) -> float:
    ax2, ay2 = a.x + a.width,  a.y + a.height
    bx2, by2 = b.x + b.width,  b.y + b.height
    ix1, iy1 = max(a.x, b.x),  max(a.y, b.y)
    ix2, iy2 = min(ax2, bx2),   min(ay2, by2)
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    union = a.width * a.height + b.width * b.height - inter
    return inter / union if union > 0 else 0.0
