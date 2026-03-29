"""導航動作：goto（含 URL 補全）"""

import time
from playwright.async_api import Page
from models import BrowserAction, ActionResult, ActionType


async def execute_navigate(page: Page, action: BrowserAction) -> ActionResult:
    start = time.time()
    url = action.url or ""
    # 自動補全 scheme
    if url and not url.startswith(("http://", "https://")):
        url = "https://" + url
    try:
        await page.goto(url, timeout=action.timeout, wait_until="domcontentloaded")
        title = await page.title()
        return ActionResult(
            success=True,
            action_type=ActionType.NAVIGATE,
            current_url=page.url,
            title=title,
            duration_ms=int((time.time() - start) * 1000),
        )
    except Exception as e:
        return ActionResult(
            success=False,
            action_type=ActionType.NAVIGATE,
            error=str(e),
            current_url=page.url,
            duration_ms=int((time.time() - start) * 1000),
        )
