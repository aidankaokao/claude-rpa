# Case 3: 瀏覽器自動化 — Q&A

> 在學習過程中的問題與解答紀錄

---

## Q1：操作 Google 時出現「確認你不是機器人」驗證

### 原因

Playwright 控制的瀏覽器預設會在 JavaScript 環境中暴露 `navigator.webdriver = true`，Google 等大型網站會偵測這個旗標，判斷為自動化工具後跳出 CAPTCHA。

即使 `headless: false`（有視窗模式）也會被偵測，因為旗標是寫在 JS 環境裡，與畫面無關。

### 已套用的緩解措施

在 `browser_manager.py` 中加入兩項設定：

1. **`--disable-blink-features=AutomationControlled`**：隱藏 Chromium 的自動化控制旗標
2. **`add_init_script`**：每個頁面載入前執行，把 `navigator.webdriver` 覆蓋成 `undefined`

這能應付大多數一般網站，但對 Google、Cloudflare 等有進階偵測機制的網站效果有限。

### 推薦的學習測試網站

| 網站 | 說明 |
|------|------|
| `quotes.toscrape.com` | 名言爬取練習，無反爬機制 |
| `books.toscrape.com` | 書籍列表練習，支援分頁 |
| `httpbin.org` | HTTP 測試工具（表單、headers） |
| `example.com` | 最簡單的 HTML 頁面 |

這些網站專為自動化學習設計，不會觸發機器人驗證。

### 若一定要操作 Google

手動在瀏覽器視窗完成驗證後，後續操作仍可繼續自動化。長期解法是使用付費的瀏覽器指紋模擬服務，但超出本課程範圍。

---
