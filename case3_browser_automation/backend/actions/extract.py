"""提取動作：get_text / screenshot"""

import time
from playwright.async_api import Page
from models import BrowserAction, ActionResult, ActionType


async def execute_extract(page: Page, action: BrowserAction) -> ActionResult:
    start = time.time()
    t = action.type
    try:
        text = None
        if t == ActionType.GET_TEXT:
            sel = action.selector or ""
            text = await page.text_content(sel, timeout=action.timeout)
            text = (text or "").strip()

        # ActionType.SCREENSHOT：只截圖，無需額外操作（截圖由 main.py 統一處理）

        title = await page.title()
        return ActionResult(
            success=True, action_type=t,
            text=text, current_url=page.url, title=title,
            duration_ms=int((time.time() - start) * 1000),
        )
    except Exception as e:
        return ActionResult(
            success=False, action_type=t,
            error=str(e), current_url=page.url,
            duration_ms=int((time.time() - start) * 1000),
        )
