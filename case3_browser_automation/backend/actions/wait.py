"""等待動作：wait_selector / wait_timeout"""

import asyncio
import time
from playwright.async_api import Page
from models import BrowserAction, ActionResult, ActionType


async def execute_wait(page: Page, action: BrowserAction) -> ActionResult:
    start = time.time()
    t = action.type
    try:
        if t == ActionType.WAIT_SELECTOR:
            # 等待元素出現在 DOM（預設 visible 狀態）
            await page.wait_for_selector(action.selector or "", timeout=action.timeout)

        elif t == ActionType.WAIT_TIMEOUT:
            # 固定等待毫秒數（timeout 欄位複用為等待時長）
            await asyncio.sleep(action.timeout / 1000)

        title = await page.title()
        return ActionResult(
            success=True, action_type=t,
            current_url=page.url, title=title,
            duration_ms=int((time.time() - start) * 1000),
        )
    except Exception as e:
        return ActionResult(
            success=False, action_type=t,
            error=str(e), current_url=page.url,
            duration_ms=int((time.time() - start) * 1000),
        )
