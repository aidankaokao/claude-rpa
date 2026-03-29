from pydantic import BaseModel
from typing import Optional


class MatchRequest(BaseModel):
    template_name: str
    threshold: float = 0.8       # 匹配信心度門檻（0~1）


class OCRRequest(BaseModel):
    lang: str  = "eng"           # eng / chi_tra / chi_sim
    x: int     = 0
    y: int     = 0
    width: int = 0               # 0 = 全螢幕
    height: int = 0


class MatchResult(BaseModel):
    x: int
    y: int
    width: int
    height: int
    confidence: float


class OCRResult(BaseModel):
    text: str
    confidence: float
    x: int
    y: int
    width: int
    height: int


class TemplateInfo(BaseModel):
    name: str
    width: int
    height: int
    preview: str                 # base64 JPEG 縮圖
