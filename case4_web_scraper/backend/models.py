from pydantic import BaseModel
from typing import Optional


class ExtractRule(BaseModel):
    field: str                     # 欄位名稱，如 "title"、"price"
    selector: str                  # CSS selector，如 ".quote .text"
    attribute: Optional[str] = None  # None = 取 text；"href"、"src" 等 = 取屬性值


class ScrapeConfig(BaseModel):
    start_url: str
    rules: list[ExtractRule]
    next_selector: Optional[str] = None  # 下一頁按鈕的 CSS selector（空 = 只爬一頁）
    max_pages: int = 10
    delay_ms: int = 500                  # 換頁前等待毫秒（避免過快被封）


class ScrapeStatus(BaseModel):
    running: bool    = False
    current_page: int = 0
    total_rows: int  = 0
    errors: int      = 0
    current_url: str = ""
    done: bool       = False
