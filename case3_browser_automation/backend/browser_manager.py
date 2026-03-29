"""Playwright 瀏覽器生命週期管理

Browser → BrowserContext → Page 三層架構：
  Browser  : Chromium 程序（一個）
  Context  : 隔離的瀏覽器會話（cookie / storage 互不干擾）
  Page     : 單一分頁（本 Case 只用一個）
"""

import asyncio
import base64
from playwright.async_api import (
    async_playwright, Browser, BrowserContext, Page, Playwright, Frame
)
from models import BrowserStatus


class BrowserManager:
    def __init__(self):
        self._playwright: Playwright | None    = None
        self._browser:    Browser | None       = None
        self._context:    BrowserContext | None = None
        self._page:       Page | None          = None
        self._running = False
        self._event_queue: asyncio.Queue | None = None

    # ── 公開 ──

    def set_event_queue(self, queue: asyncio.Queue):
        self._event_queue = queue

    @property
    def running(self) -> bool:
        return self._running

    @property
    def page(self) -> Page | None:
        return self._page

    async def start(self, headless: bool = False):
        if self._running:
            return
        self._playwright = await async_playwright().start()
        self._browser = await self._playwright.chromium.launch(
            headless=headless,
            args=[
                "--disable-blink-features=AutomationControlled",  # 隱藏自動化旗標
            ],
        )
        self._context = await self._browser.new_context(
            viewport={"width": 1280, "height": 800},
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
        )
        self._page = await self._context.new_page()
        # 覆蓋 navigator.webdriver，減少被網站偵測為自動化工具的機率
        await self._page.add_init_script(
            "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
        )
        # 監聽主框架導航事件，用於即時更新 URL/title
        self._page.on("framenavigated", self._on_navigate)
        self._running = True

    async def stop(self):
        if not self._running:
            return
        if self._browser:
            await self._browser.close()
        if self._playwright:
            await self._playwright.stop()
        self._page    = None
        self._context = None
        self._browser = None
        self._playwright = None
        self._running = False

    async def get_status(self) -> BrowserStatus:
        if not self._running or not self._page:
            return BrowserStatus(running=False)
        try:
            title = await self._page.title()
            return BrowserStatus(running=True, current_url=self._page.url, title=title)
        except Exception:
            return BrowserStatus(running=True)

    async def screenshot_b64(self) -> str | None:
        """截取當前頁面，回傳 base64 PNG 字串"""
        if not self._running or not self._page:
            return None
        try:
            data = await self._page.screenshot(type="png", full_page=False)
            return base64.b64encode(data).decode()
        except Exception:
            return None

    # ── 內部 ──

    def _on_navigate(self, frame: Frame):
        """頁面主框架發生導航時，推送 nav_change 事件"""
        if self._page and frame == self._page.main_frame:
            asyncio.ensure_future(self._push_nav())

    async def _push_nav(self):
        if not self._event_queue or not self._page:
            return
        try:
            title = await self._page.title()
            await self._event_queue.put({
                "type":  "nav_change",
                "url":   self._page.url,
                "title": title,
            })
        except Exception:
            pass
