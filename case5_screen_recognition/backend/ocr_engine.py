"""OCR 引擎：Tesseract 封裝

前處理流程：灰階 → 放大 → 降噪 → Otsu 二值化 → pytesseract
輸出結構：文字內容 + 信心度 + bounding box 座標
"""

import numpy as np
import pytesseract
from models import OCRResult
from preprocessor import prepare_for_ocr


class OCREngine:
    @staticmethod
    def recognize(img: np.ndarray, lang: str = "eng") -> list[OCRResult]:
        """
        img  : BGR numpy array（直接從 ScreenCapture 取得）
        lang : Tesseract 語言代碼，例如 "eng"、"chi_tra"、"chi_tra+eng"
        """
        processed = prepare_for_ocr(img)

        # 計算縮放比（prepare_for_ocr 可能放大圖片，需換算回原始座標）
        orig_h, orig_w = img.shape[:2]
        proc_h, proc_w = processed.shape[:2]
        scale_x = orig_w / proc_w
        scale_y = orig_h / proc_h

        data = pytesseract.image_to_data(
            processed,
            lang=lang,
            output_type=pytesseract.Output.DICT,
            config="--psm 11",   # 把整個影像當成稀疏文字
        )

        results: list[OCRResult] = []
        for i in range(len(data["text"])):
            text = data["text"][i].strip()
            try:
                conf = int(data["conf"][i])
            except (ValueError, TypeError):
                conf = 0
            if not text or conf < 30:
                continue

            results.append(OCRResult(
                text=text,
                confidence=conf / 100.0,
                x=int(data["left"][i]   * scale_x),
                y=int(data["top"][i]    * scale_y),
                width=int(data["width"][i]  * scale_x),
                height=int(data["height"][i] * scale_y),
            ))

        return results
