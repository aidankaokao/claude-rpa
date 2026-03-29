# Case 5：螢幕辨識引擎

## 情境

在桌面自動化中，程式必須「看懂」螢幕才能知道要對哪裡點擊。Case 5 建構一個螢幕辨識引擎，結合兩大技術：

1. **模板匹配（Template Matching）**：在截圖中尋找指定圖片的位置（按鈕、圖示、視窗元素）
2. **OCR 文字辨識（Optical Character Recognition）**：將截圖中的文字轉換為可程式處理的字串

---

## 核心概念

### 模板匹配流程

```
截圖 → 灰階化 → matchTemplate → 掃描分數矩陣 → 超過門檻的點 → NMS 去重 → 匹配結果
```

- **cv2.matchTemplate**：滑動模板圖片，計算每個位置的相似度
- **TM_CCOEFF_NORMED**：正規化相關係數，結果在 [-1, 1]，越接近 1 越相似
- **NMS（Non-Maximum Suppression）**：移除 IoU 重疊超過閾值的多餘框

### OCR 辨識流程

```
截圖 → 灰階 → 降噪 → Otsu 二值化 → 放大 2× → Tesseract → 文字 + 坐標 → 還原坐標
```

- **Tesseract**：Google 開源 OCR 引擎，支援 100+ 語言
- **pytesseract**：Python 封裝層，回傳 TSV 格式（含每個字的位置與信心分數）
- **坐標還原**：前處理放大了 2 倍，需除以 scale_x/scale_y 換算回原始坐標

### 即時預覽

後端以 WebSocket（`/ws/preview`）推送 1fps 的 JPEG 串流，前端直接用 `<img>` 標籤顯示 base64 資料。

---

## 學到什麼

| 技術 | 說明 |
|------|------|
| `mss` 截圖 | 高速跨平台螢幕截圖，支援多螢幕、區域截取 |
| OpenCV 模板匹配 | `cv2.matchTemplate` + `cv2.TM_CCOEFF_NORMED` |
| NMS 演算法 | 貪心策略去除重疊匹配框 |
| Tesseract OCR | 系統層安裝 + pytesseract Python 封裝 |
| 影像前處理 | 灰階、高斯模糊、Otsu 二值化、放大 |
| FastAPI 結合 OpenCV | 截圖→運算→base64 回傳，阻塞操作用 `run_in_executor` |
| WebSocket 視訊串流 | asyncio 迴圈定時推送 JPEG 幀 |

---

## 前端特色

- **`.sr-` CSS 前綴**：與其他 Case 不衝突
- **三種模式**：`live`（即時預覽）/ `match`（模板比對結果）/ `ocr`（OCR 標記結果）
- **模板管理面板**：上傳 / 預覽縮圖 / 選取 / 刪除
- **相似度滑桿**：即時調整門檻（0.50 ~ 1.00）
- **OCR 結果雙視圖**：全文（pre 格式）/ 區塊清單（含信心分數 + 坐標）
- **標注截圖**：後端用 OpenCV 畫上綠框（匹配）/ 藍框（OCR），前端直接展示

---

## 資料夾結構

```
case5_screen_recognition/
├── backend/
│   ├── main.py             # FastAPI，WS /ws/preview, /match, /ocr, /templates/*
│   ├── capture.py          # ScreenCapture（mss + JPEG base64）
│   ├── preprocessor.py     # 灰階、二值化、draw_matches、draw_ocr
│   ├── matcher.py          # TemplateMatcher（matchTemplate + NMS）
│   ├── ocr_engine.py       # OCREngine（pytesseract + 坐標還原）
│   ├── models.py           # Pydantic 模型
│   ├── requirements.txt
│   └── templates/          # 儲存上傳的模板圖片
├── frontend/
│   ├── src/
│   │   ├── App.tsx         # 主元件，WebSocket + 狀態管理
│   │   ├── App.css         # 全域 .sr- 樣式與 CSS 變數
│   │   ├── ScreenPreview.tsx/css  # 截圖顯示區 + 模式標籤 + Loading
│   │   ├── MatchOverlay.tsx/css   # 匹配結果清單（信心分數 + 坐標）
│   │   ├── TemplatePanel.tsx/css  # 模板上傳 / 縮圖 / 門檻 / 比對按鈕
│   │   └── OCRPanel.tsx/css       # 語言選擇 / 執行 / 全文 + 區塊雙視圖
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
├── start.sh
├── start.bat
└── qa.md
```

---

## 使用步驟

### 1. 安裝 Tesseract（系統層）

```bash
# macOS
brew install tesseract tesseract-lang

# Ubuntu
sudo apt install tesseract-ocr tesseract-ocr-chi-tra tesseract-ocr-chi-sim

# Windows：下載 installer 並勾選中文語言包
# https://github.com/UB-Mannheim/tesseract/wiki
```

### 2. macOS 螢幕錄影權限

系統設定 → 隱私權與安全性 → **螢幕錄影** → 新增終端機

### 3. 啟動服務

```bash
chmod +x start.sh
./start.sh
```

開啟 http://localhost:5173

### 4. 使用模板匹配

1. 截圖想比對的元素（按鈕、圖示）存成 PNG
2. 在右側「模板匹配」區塊上傳圖片
3. 點選模板 → 調整相似度門檻 → 點「開始比對」
4. 主畫面顯示標注了綠色框的截圖，下方列出匹配位置與信心分數

### 5. 使用 OCR

1. 選擇語言（繁體中文 / 簡體中文 / 英文 / 中英混合）
2. 點「執行 OCR」
3. 主畫面顯示標注了藍色框的截圖
4. 右側切換「全文」或「區塊」檢視辨識結果

---

## 延伸思考

- 如何結合 Case 2 的巨集回放，根據模板匹配結果自動點擊？
- OCR 辨識到特定文字後，如何觸發對應的鍵盤/滑鼠動作？
- 如何縮小截圖範圍（region）來加速比對速度？
- 遇到高 DPI（Retina）螢幕時，坐標需要除以 `devicePixelRatio` 嗎？
