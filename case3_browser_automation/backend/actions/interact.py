"""互動動作：click / fill / select / hover / press_key / scroll"""

import asyncio
import time
from playwright.async_api import Page
from models import BrowserAction, ActionResult, ActionType


async def _stable_title_url(page: Page) -> tuple[str, str]:
    """等頁面穩定後回傳 (title, url)。
    動作（click / press_key）可能觸發導航，舊執行環境會被銷毀，
    需先等 domcontentloaded 再取 title/url。
    """
    # 給瀏覽器一點時間開始導航（若有的話）
    await asyncio.sleep(0.1)
    try:
        await page.wait_for_load_state("domcontentloaded", timeout=8000)
    except Exception:
        pass  # 若沒有導航或已載入完成，忽略 timeout
    try:
        return await page.title(), page.url
    except Exception:
        return "", page.url


async def execute_interact(page: Page, action: BrowserAction) -> ActionResult:
    start = time.time()
    t   = action.type
    sel = action.selector or ""
    try:
        if t == ActionType.CLICK:
            await page.click(sel, timeout=action.timeout)

        elif t == ActionType.FILL:
            await page.fill(sel, action.value or "", timeout=action.timeout)

        elif t == ActionType.SELECT:
            await page.select_option(sel, action.value or "", timeout=action.timeout)

        elif t == ActionType.HOVER:
            await page.hover(sel, timeout=action.timeout)

        elif t == ActionType.PRESS_KEY:
            # key 範例："Enter"、"Tab"、"Control+a"、"ArrowDown"
            if sel:
                await page.focus(sel, timeout=action.timeout)
            await page.keyboard.press(action.key or "Enter")

        elif t == ActionType.SCROLL:
            if sel:
                await page.locator(sel).scroll_into_view_if_needed(timeout=action.timeout)
            else:
                await page.evaluate(f"window.scrollBy(0, {action.scroll_y})")

        title, url = await _stable_title_url(page)
        return ActionResult(
            success=True, action_type=t,
            current_url=url, title=title,
            duration_ms=int((time.time() - start) * 1000),
        )
    except Exception as e:
        return ActionResult(
            success=False, action_type=t,
            error=str(e), current_url=page.url,
            duration_ms=int((time.time() - start) * 1000),
        )
