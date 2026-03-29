"""Case 10: Action implementations for WorkflowEngine.

Each action returns {"output": any, "error": str|None}.
Variable substitution: {{var_name}} in string params is replaced with variables[var_name].
"""

from __future__ import annotations
import asyncio
import base64
import io
import re
from typing import Any

# Module-level browser state for Playwright
_browsers: dict[str, Any] = {}


def _substitute(value: Any, variables: dict) -> Any:
    """Replace {{var_name}} placeholders in string values."""
    if not isinstance(value, str):
        return value
    def replacer(m: re.Match) -> str:
        key = m.group(1).strip()
        return str(variables.get(key, m.group(0)))
    return re.sub(r"\{\{(\w+)\}\}", replacer, value)


def _resolve_params(params: dict, variables: dict) -> dict:
    return {k: _substitute(v, variables) for k, v in params.items()}


async def run_action(action: str, params: dict, variables: dict) -> dict:
    """Dispatch action and return {output, error}."""
    p = _resolve_params(params, variables)
    try:
        handler = _ACTIONS.get(action)
        if handler is None:
            return {"output": None, "error": f"Unknown action: {action}"}
        return await handler(p, variables)
    except Exception as exc:
        return {"output": None, "error": str(exc)}


# ── Individual action handlers ────────────────────────────────────────────────

async def _log(params: dict, variables: dict) -> dict:
    message = params.get("message", "")
    print(f"[LOG] {message}")
    return {"output": message, "error": None}


async def _wait(params: dict, variables: dict) -> dict:
    seconds = float(params.get("seconds", 1))
    await asyncio.sleep(seconds)
    return {"output": f"Waited {seconds}s", "error": None}


async def _http_get(params: dict, variables: dict) -> dict:
    try:
        import httpx
    except ImportError:
        return {"output": None, "error": "Package httpx not installed. Run: pip install httpx"}
    url = params.get("url", "")
    save_as = params.get("save_as", "")
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url)
        text = resp.text
    if save_as:
        variables[save_as] = text
    return {"output": text[:500], "error": None}


async def _keyboard_type(params: dict, variables: dict) -> dict:
    try:
        import pyautogui
    except ImportError:
        return {"output": None, "error": "Package pyautogui not installed. Run: pip install pyautogui"}
    text = params.get("text", "")
    interval = float(params.get("interval", 0.05))
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, lambda: pyautogui.typewrite(text, interval=interval))
    return {"output": f"Typed: {text}", "error": None}


async def _mouse_click(params: dict, variables: dict) -> dict:
    try:
        import pyautogui
    except ImportError:
        return {"output": None, "error": "Package pyautogui not installed. Run: pip install pyautogui"}
    x = int(params.get("x", 0))
    y = int(params.get("y", 0))
    button = params.get("button", "left")
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, lambda: pyautogui.click(x, y, button=button))
    return {"output": f"Clicked ({x},{y}) {button}", "error": None}


async def _screenshot(params: dict, variables: dict) -> dict:
    try:
        import mss
        from PIL import Image
    except ImportError:
        return {"output": None, "error": "Packages mss/Pillow not installed. Run: pip install mss Pillow"}
    save_as = params.get("save_as", "screenshot")
    loop = asyncio.get_event_loop()

    def capture():
        with mss.mss() as sct:
            shot = sct.grab(sct.monitors[1])
            img = Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=60)
            return base64.b64encode(buf.getvalue()).decode()

    b64 = await loop.run_in_executor(None, capture)
    if save_as:
        variables[save_as] = b64
    return {"output": b64[:100] + "...", "error": None}


async def _browser_open(params: dict, variables: dict) -> dict:
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        return {"output": None, "error": "Package playwright not installed. Run: pip install playwright && playwright install"}
    url = params.get("url", "about:blank")
    headless = bool(params.get("headless", False))
    key = params.get("key", "default")

    if key in _browsers:
        try:
            await _browsers[key]["browser"].close()
        except Exception:
            pass
        del _browsers[key]

    pw = await async_playwright().__aenter__()
    browser = await pw.chromium.launch(headless=headless)
    page = await browser.new_page()
    await page.goto(url)
    _browsers[key] = {"pw": pw, "browser": browser, "page": page}
    return {"output": f"Opened browser: {url}", "error": None}


async def _browser_click(params: dict, variables: dict) -> dict:
    try:
        from playwright.async_api import async_playwright  # noqa: F401
    except ImportError:
        return {"output": None, "error": "Package playwright not installed. Run: pip install playwright && playwright install"}
    key = params.get("key", "default")
    selector = params.get("selector", "")
    if key not in _browsers:
        return {"output": None, "error": f"Browser '{key}' not open. Use browser_open first."}
    page = _browsers[key]["page"]
    await page.click(selector)
    return {"output": f"Clicked: {selector}", "error": None}


async def _browser_type(params: dict, variables: dict) -> dict:
    try:
        from playwright.async_api import async_playwright  # noqa: F401
    except ImportError:
        return {"output": None, "error": "Package playwright not installed. Run: pip install playwright && playwright install"}
    key = params.get("key", "default")
    selector = params.get("selector", "")
    text = params.get("text", "")
    if key not in _browsers:
        return {"output": None, "error": f"Browser '{key}' not open. Use browser_open first."}
    page = _browsers[key]["page"]
    await page.fill(selector, text)
    return {"output": f"Typed into {selector}: {text}", "error": None}


async def _browser_get_text(params: dict, variables: dict) -> dict:
    try:
        from playwright.async_api import async_playwright  # noqa: F401
    except ImportError:
        return {"output": None, "error": "Package playwright not installed. Run: pip install playwright && playwright install"}
    key = params.get("key", "default")
    selector = params.get("selector", "")
    save_as = params.get("save_as", "")
    if key not in _browsers:
        return {"output": None, "error": f"Browser '{key}' not open. Use browser_open first."}
    page = _browsers[key]["page"]
    text = await page.inner_text(selector)
    if save_as:
        variables[save_as] = text
    return {"output": text, "error": None}


async def _browser_close(params: dict, variables: dict) -> dict:
    key = params.get("key", "default")
    if key not in _browsers:
        return {"output": f"Browser '{key}' was not open", "error": None}
    try:
        await _browsers[key]["browser"].close()
        pw = _browsers[key].get("pw")
        if pw:
            try:
                await pw.__aexit__(None, None, None)
            except Exception:
                pass
    except Exception as exc:
        return {"output": None, "error": str(exc)}
    del _browsers[key]
    return {"output": f"Closed browser '{key}'", "error": None}


# ── Dispatch table ────────────────────────────────────────────────────────────

_ACTIONS: dict[str, Any] = {
    "log": _log,
    "wait": _wait,
    "http_get": _http_get,
    "keyboard_type": _keyboard_type,
    "mouse_click": _mouse_click,
    "screenshot": _screenshot,
    "browser_open": _browser_open,
    "browser_click": _browser_click,
    "browser_type": _browser_type,
    "browser_get_text": _browser_get_text,
    "browser_close": _browser_close,
}

AVAILABLE_ACTIONS = list(_ACTIONS.keys())
