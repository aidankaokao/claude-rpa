# Case 4: Web 資料擷取引擎

## 學習目標

Case 3 是「單一動作執行」。Case 4 進一步：**自動跑完多頁**，把結構化資料批量抓下來，並匯出成 CSV / JSON。

## 你會學到

| 概念 | 說明 |
|------|------|
| 分頁爬取迴圈 | 找到「下一頁」按鈕 → 取 href → 繼續爬，直到找不到或達上限 |
| 資料提取模式 | 定義欄位名稱 + CSS selector → 批量提取 → zip 成資料列 |
| 相對路徑處理 | `/page/2` → `https://quotes.toscrape.com/page/2` |
| 反偵測基礎 | 隨機延遲、隱藏 `navigator.webdriver`、User-Agent 設定 |
| 即時推送 | 每爬完一頁透過 WebSocket 推送 `progress` + `new_rows` |
| 匯出 CSV/JSON | utf-8-sig BOM（Excel 中文相容）、`Content-Disposition` 觸發下載 |
| SQLite 任務紀錄 | 爬取完成後儲存任務 metadata（URL、頁數、資料列數） |

## 核心概念解析

### 1. 資料提取模式（zip 策略）

```python
# 每個規則找出所有匹配元素的值
columns = {
    "text":   [".quote .text 的 10 個文字"],
    "author": [".quote .author 的 10 個文字"],
}
# 按索引 zip 成 10 個資料列
rows = [{"text": t, "author": a} for t, a in zip(columns["text"], columns["author"])]
```

適用於頁面上有**重複容器**的列表型資料（商品、文章、名言等）。

### 2. 分頁迴圈

```python
while running and page_num < max_pages:
    await page.goto(url)
    rows = await extract_rows(page, rules)
    # ... 儲存 rows ...

    next_el = await page.query_selector(next_selector)
    if not next_el:
        break  # 找不到下一頁，結束

    href = await next_el.get_attribute("href")
    url = 補全相對路徑(href)
    await asyncio.sleep(delay_ms / 1000)
```

### 3. WebSocket 事件流

| 事件 | 時機 | 內容 |
|------|------|------|
| `progress` | 每頁爬完 | page, total_rows, current_url |
| `new_rows` | 有新資料 | rows（本頁資料列） |
| `done` | 全部完成 | total_rows, pages |
| `error` | 發生錯誤 | message |

### 4. CSV 匯出的 BOM

```python
buf.getvalue().encode("utf-8-sig")   # utf-8 + BOM
```

Windows 的 Excel 預設用 ANSI 開啟 CSV，加入 BOM 旗標後 Excel 才能正確辨識 UTF-8，中文不會亂碼。

## 系統架構

```
前端 React
  RuleDesigner → 定義規則，呼叫 POST /scrape/start
  ProgressPanel ← WS 接收 progress/done/error，顯示狀態
  DataPreview  ← WS 接收 new_rows，即時更新表格
       ↕
FastAPI 後端（port 8004）
  POST /scrape/start  → scraper.start(config)
  POST /scrape/stop   → scraper.stop()
  GET  /scrape/export/csv|json
  WS   /ws            ← event_queue broadcast
       ↕
WebScraper（asyncio.create_task）
  └── Playwright headless Chromium
        └── DataExtractor.extract_rows()
```

## 啟動方式

```bash
# 前置安裝（第一次）
cd case4_web_scraper/backend
pip install -r requirements.txt
playwright install chromium

cd ../frontend && npm install

# 啟動
bash case4_web_scraper/start.sh
```

後端：`http://localhost:8004`
前端：`http://localhost:5173`

## 測試範例（quotes.toscrape.com）

| 欄位 | CSS Selector |
|------|-------------|
| text | `.quote .text` |
| author | `.quote .author` |

- 下一頁 Selector：`.next a`
- 最多頁數：`3`
- 換頁延遲：`500` ms

爬取完成後按「CSV」或「JSON」下載資料。

## 資料夾結構

```
case4_web_scraper/
  backend/
    main.py         # FastAPI + WebSocket + 匯出端點
    scraper.py      # WebScraper（多頁爬取引擎）
    extractor.py    # DataExtractor（CSS selector 批量提取）
    exporter.py     # export_csv / export_json
    database.py     # SQLite 任務紀錄
    models.py       # ExtractRule / ScrapeConfig / ScrapeStatus
    requirements.txt
  frontend/
    src/
      App.tsx           # 根元件 + WebSocket + 狀態
      App.css
      RuleDesigner.tsx  # 規則設計表單
      RuleDesigner.css
      ProgressPanel.tsx # 狀態顯示 + 停止/匯出
      ProgressPanel.css
      DataPreview.tsx   # 動態欄位資料表格
      DataPreview.css
      main.tsx
    package.json / vite.config.ts / tsconfig.json
  start.sh / start.bat
  qa.md
```
