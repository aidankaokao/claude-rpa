"""爬取引擎：管理 Playwright 瀏覽器並執行多頁爬取流程

設計說明：
  - start() 是非阻塞的，用 asyncio.create_task 在背景執行
  - 每爬完一頁就透過 event_queue 廣播進度與新資料列
  - 支援隨時呼叫 stop() 中止
"""

import asyncio
from urllib.parse import urlparse
from playwright.async_api import async_playwright
from models import ScrapeConfig, ScrapeStatus
from extractor import DataExtractor


class WebScraper:
    def __init__(self, event_queue: asyncio.Queue):
        self._queue   = event_queue
        self._running = False
        self._rows:   list[dict]  = []
        self._status  = ScrapeStatus(running=False)

    @property
    def running(self) -> bool:
        return self._running

    @property
    def rows(self) -> list[dict]:
        return self._rows

    @property
    def status(self) -> ScrapeStatus:
        return self._status

    def start(self, config: ScrapeConfig):
        if self._running:
            return
        self._running = True
        self._rows    = []
        self._status  = ScrapeStatus(running=True)
        asyncio.create_task(self._run(config))

    def stop(self):
        self._running = False

    # ── 內部 ──

    async def _notify(self, msg: dict):
        await self._queue.put(msg)

    async def _run(self, config: ScrapeConfig):
        playwright = None
        browser    = None
        try:
            playwright = await async_playwright().start()
            browser    = await playwright.chromium.launch(
                headless=True,
                args=["--disable-blink-features=AutomationControlled"],
            )
            context = await browser.new_context(
                viewport={"width": 1280, "height": 800},
                user_agent=(
                    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) "
                    "Chrome/124.0.0.0 Safari/537.36"
                ),
            )
            page = await context.new_page()
            await page.add_init_script(
                "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
            )

            url = config.start_url
            if not url.startswith(("http://", "https://")):
                url = "https://" + url

            page_num = 0
            while self._running and page_num < config.max_pages:
                page_num += 1
                self._status.current_page = page_num
                self._status.current_url  = url

                try:
                    await page.goto(url, wait_until="domcontentloaded", timeout=15000)
                except Exception as e:
                    self._status.errors += 1
                    await self._notify({"type": "error", "message": f"第 {page_num} 頁載入失敗：{e}"})
                    break

                # 提取本頁資料
                rows = await DataExtractor.extract_rows(page, config.rules)
                for row in rows:
                    row["_page"] = page_num
                self._rows.extend(rows)
                self._status.total_rows = len(self._rows)

                await self._notify({
                    "type":        "progress",
                    "page":        page_num,
                    "total_rows":  len(self._rows),
                    "current_url": url,
                    "errors":      self._status.errors,
                })
                if rows:
                    await self._notify({"type": "new_rows", "rows": rows})

                # 找下一頁
                if not config.next_selector:
                    break
                next_el = await page.query_selector(config.next_selector)
                if not next_el:
                    break  # 找不到下一頁按鈕，結束
                next_href = await next_el.get_attribute("href")
                if not next_href:
                    break
                # 處理相對路徑
                if next_href.startswith("/"):
                    parsed = urlparse(url)
                    next_href = f"{parsed.scheme}://{parsed.netloc}{next_href}"
                url = next_href

                if config.delay_ms > 0 and self._running:
                    await asyncio.sleep(config.delay_ms / 1000)

            self._status.done = True
            await self._notify({"type": "done", "total_rows": len(self._rows), "pages": page_num})

        except Exception as e:
            self._status.errors += 1
            await self._notify({"type": "error", "message": str(e)})

        finally:
            if browser:
                await browser.close()
            if playwright:
                await playwright.stop()
            self._running         = False
            self._status.running  = False
