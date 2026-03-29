"""動作分發器：根據 ActionType 呼叫對應處理器"""

from playwright.async_api import Page
from models import BrowserAction, ActionResult, ActionType
from .navigate import execute_navigate
from .interact import execute_interact
from .extract  import execute_extract
from .wait     import execute_wait

_NAVIGATE_TYPES  = {ActionType.NAVIGATE}
_INTERACT_TYPES  = {ActionType.CLICK, ActionType.FILL, ActionType.SELECT,
                    ActionType.HOVER, ActionType.PRESS_KEY, ActionType.SCROLL}
_EXTRACT_TYPES   = {ActionType.GET_TEXT, ActionType.SCREENSHOT}
_WAIT_TYPES      = {ActionType.WAIT_SELECTOR, ActionType.WAIT_TIMEOUT}


async def execute_action(page: Page, action: BrowserAction) -> ActionResult:
    t = action.type
    if t in _NAVIGATE_TYPES:
        return await execute_navigate(page, action)
    if t in _INTERACT_TYPES:
        return await execute_interact(page, action)
    if t in _EXTRACT_TYPES:
        return await execute_extract(page, action)
    if t in _WAIT_TYPES:
        return await execute_wait(page, action)
    return ActionResult(success=False, action_type=t, error=f"未知動作類型：{t}")
