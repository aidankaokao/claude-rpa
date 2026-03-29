# CLAUDE.md

此檔案提供 Claude Code（claude.ai/code）在此專案中操作時的參考指引。

## 重要前提

**所有工具、套件、模型的選擇，必須以開源免費為原則。** 避免引入需要付費授權、或商業使用有爭議的工具（包含 npm 套件、Python 套件、二進位工具、AI 模型等）。如果有多個選項，優先選擇 Apache 2.0、MIT、GPL 等明確開源授權的方案。

**每次修改完成後，必須列出所有異動的檔案**，格式如下（依新增／修改／刪除分類）：

```
新增：src/Foo.tsx、src/Foo.css
修改：src/App.tsx、server.js
刪除：（無）
```

**不可以執行程式**，只能新增、修改、刪除程式碼。執行由使用者自行操作。

**不可以訪問或修改專案路徑以外的檔案。**

## 技術棧

| 類別 | 技術 | 授權 |
|------|------|------|
| 主要語言 | Python 3.11+ | PSF |
| 輸入控制 | pynput（監聽）+ pyautogui（操作） | MIT / BSD |
| Web 自動化 | Playwright | Apache 2.0 |
| 螢幕擷取 | mss + Pillow | MIT / PIL |
| 電腦視覺 | OpenCV (cv2) | Apache 2.0 |
| OCR | Tesseract (pytesseract) | Apache 2.0 |
| LLM | OpenAI API 相容介面（可替換 Gemini / Ollama） | — |
| 後端 API | FastAPI + uvicorn | MIT |
| 前端 | React + TypeScript + Vite | MIT |
| 流程編輯器 | React Flow (reactflow) | MIT |
| 桌面打包 | Tauri 2.0 | MIT / Apache 2.0 |
| 資料庫 | SQLite（SQLAlchemy Core） | Public Domain |

## 桌面打包（Case 10）

- **入口：** `backend/launcher.py`（pywebview + uvicorn 執行緒）
- **打包工具：** PyInstaller（`--onedir --windowed`）
- **前端整合：** `npm run build` → 複製到 `backend/static/` → FastAPI 靜態服務
- **打包指令：** `bash build.sh`（macOS/Linux）或 `build.bat`（Windows）
- **跨平台：** PyInstaller **不支援跨平台**，需在目標 OS 各自打包；多平台可用 GitHub Actions
- **虛擬環境：** 推薦使用 `backend/.venv`，打包時加 `--venv` 參數：`bash build.sh --venv`
- **詳細教學：** 見 `case10_desktop_app/tutorial.md`

## Case 獨立原則

每個 Case 必須完全獨立運作。後續 Case 如需前面 Case 的程式碼，應**複製**進該 Case 資料夾，而非跨 Case 引用。每個 Case 資料夾內包含 `qa.md` 供記錄學習問答。

## macOS 注意事項

pynput 監聽需要 **輸入監控（Input Monitoring）** 權限；pyautogui 與 pynput Controller 模擬操作需要 **輔助使用（Accessibility）** 權限。

路徑：**系統設定 → 隱私權與安全性 → 輔助使用** → 加入 Terminal.app → 確認開關為藍色。

> 注意：是「輔助使用」，**不是**「完全取用磁碟」。開錯地方會靜默失敗（無錯誤訊息但無動作）。

## 後端規範

- Python 3.11+、FastAPI + uvicorn
- SQLAlchemy Core（不使用 ORM）
- Pydantic v2 模型驗證
- async 優先
- WebSocket 用於即時事件推送（錄製監聽、執行進度）
- SSE 用於 LLM 串流回應

## 前端規範

- React 18+ / TypeScript / Vite
- 深色預設，亮色模式以 `.light` class 覆寫
- CSS 變數驅動主題切換
- 各頁面元件以 CSS 前綴區隔（如 `.em-` = EventMonitor、`.rm-` = RecorderPanel、`.wf-` = Workflow）
- inline SVG 圖示，不使用外部圖示庫

## 資料庫

- SQLite 單檔 + SQLAlchemy Core
- 設計時考慮 PostgreSQL 相容性
- 主要資料表：`workflows`、`executions`、`actions`、`schedules`

---

## 介面風格基準

新增頁面時請遵循以下設計規範，確保視覺一致性。

### 配色方案：深藍金色

**識別**：深邃海軍藍底 + 金麥色強調，沉穩典雅。

**CSS 變數（深色預設 / `.light` 覆寫）：**

| 變數 | 深色 | 亮色 | 用途 |
|------|------|------|------|
| `--bg` | `#050d1a` | `#eef3fb` | 頁面背景 |
| `--surface` | `rgba(255,255,255,0.13)` | `#ffffff` | 卡片／面板底色 |
| `--border` | `rgba(255,255,255,0.18)` | `#c8d8f0` | 邊框 |
| `--text` | `#e8e4dc` | `#0e1f3d` | 主要文字 |
| `--muted` | `#6b7a90` | `#6e82a4` | 次要文字／placeholder |
| `--gold` | `#c8a96e` | `#9a6f30` | 強調色（accent） |
| `--gold-dim` | `#8a7249` | `#b8924a` | 淡化強調色 |
| `--input-bg` | `rgba(255,255,255,0.07)` | `#f4f7fd` | 輸入框底色 |
| `--input-border` | `rgba(255,255,255,0.14)` | `#c0d0ec` | 輸入框邊框 |
| `--input-focus` | `rgba(200,169,110,0.5)` | `#9a6f30` | 輸入框 focus 邊框 |
| `--btn-primary` | `#c8a96e` | `#0e1f3d` | 主要按鈕底色 |
| `--btn-primary-text` | `#0a0a0a` | `#ffffff` | 主要按鈕文字 |
| `--danger` | `#e05c5c` | `#c94040` | 錯誤／危險 |
| `--danger-hover` | `rgba(224,92,92,0.12)` | `rgba(201,64,64,0.08)` | 錯誤背景 |

**新頁面 CSS 範本：**

```css
/* ── Dark theme (default) ── */
.{page}-root {
  --bg: #050d1a; --surface: rgba(255,255,255,0.13); --border: rgba(255,255,255,0.18);
  --text: #e8e4dc; --muted: #6b7a90; --gold: #c8a96e; --gold-dim: #8a7249;
  --input-bg: rgba(255,255,255,0.07); --input-border: rgba(255,255,255,0.14);
  --input-focus: rgba(200,169,110,0.5); --btn-primary: #c8a96e; --btn-primary-text: #0a0a0a;
  --danger: #e05c5c; --danger-hover: rgba(224,92,92,0.12);
}
/* ── Light theme ── */
.{page}-root.light {
  --bg: #eef3fb; --surface: #ffffff; --border: #c8d8f0;
  --text: #0e1f3d; --muted: #6e82a4; --gold: #9a6f30; --gold-dim: #b8924a;
  --input-bg: #f4f7fd; --input-border: #c0d0ec; --input-focus: #9a6f30;
  --btn-primary: #0e1f3d; --btn-primary-text: #ffffff;
  --danger: #c94040; --danger-hover: rgba(201,64,64,0.08);
}
```

### 背景漸層

```css
/* 深色 */
background:
  radial-gradient(
    ellipse 70% 50% at 15% 10%,
    rgba(40, 100, 200, 0.18) 0%,
    transparent 60%
  ),
  radial-gradient(
    ellipse 55% 45% at 85% 88%,
    rgba(20, 60, 150, 0.15) 0%,
    transparent 55%
  ),
  linear-gradient(160deg, #0b1f40 0%, #050d1c 50%, #091528 100%);

/* 亮色 */
background:
  radial-gradient(
    ellipse 70% 50% at 15% 10%,
    rgba(100, 160, 255, 0.18) 0%,
    transparent 60%
  ),
  radial-gradient(
    ellipse 55% 45% at 85% 88%,
    rgba(60, 120, 220, 0.1) 0%,
    transparent 55%
  ),
  linear-gradient(160deg, #ddeaff 0%, #eef3fb 50%, #d8e8ff 100%);
```

### 字型

| 字型 | 用途 |
|------|------|
| `Noto Sans TC`, `Microsoft JhengHei` | 主要內文、中文、標題 |
| `DM Mono` | 標籤、索引數字、代碼、說明文字 |
| `Cormorant Garamond` | 裝飾性大標（首頁，選用） |

### 版面結構

**有 sidebar 的頁面：**

```css
.{page}-root {
  display: flex;
  height: 100vh;
  overflow: hidden;
}
```

- 左側 sidebar：寬 260px，收折後 52px，`backdrop-filter: blur(12px)`
- 右側 main：`flex: 1`，垂直排列 topbar + 內容區

**無 sidebar 的頁面：**

```css
.{page}-root {
  min-height: 100vh;
}
```

### 元件規格

**Topbar**

- 高度：56px，`backdrop-filter: blur(12px)`
- 左側：圖示（gold 色）+ 頁面標題，`font-size: 15px; font-weight: 700; letter-spacing: 0.06em`
- 右側：控制按鈕群組（`gap: 6px`）
- 底部邊框：`1px solid var(--border)`

**Topbar 控制按鈕**

```css
width: 34px;
height: 34px;
border-radius: 8px;
border: 1px solid var(--border);
background: var(--input-bg);
color: var(--muted);
/* hover */
color: var(--gold);
border-color: var(--gold-dim);
transform: scale(1.08);
```

**Sidebar 收折按鈕**

```css
width: 28px;
height: 28px;
border-radius: 6px;
border: 1px solid var(--sidebar-border);
/* hover */
color: var(--gold);
border-color: var(--gold-dim);
background: rgba(200, 169, 110, 0.08);
```

**主要按鈕（Primary）**

```css
background: var(--btn-primary);
color: var(--btn-primary-text);
border-radius: 8–10px;
/* hover */
opacity: 0.85;
transform: translateY(-1px) 或 scale(1.06);
/* disabled */
opacity: 0.3;
cursor: not-allowed;
```

**輸入框**

```css
background: var(--input-bg);
border: 1px solid var(--input-border);
border-radius: 8px;
padding: 9px 12px;
font-size: 14px;
/* focus */
border-color: var(--input-focus);
```

**錯誤提示**

```css
color: var(--danger);
background: var(--danger-hover);
border: 1px solid var(--danger);
border-radius: 8px;
padding: 8px 14px;
font-size: 13px;
letter-spacing: 0.04em;
```

**狀態指示點**

```css
width: 6px;
height: 6px;
border-radius: 50%;
/* ok */
background: var(--status-ok);
box-shadow: 0 0 6px rgba(76, 175, 125, 0.5);
/* loading */
background: var(--gold);
/* error */
background: var(--danger);
```

**Sidebar 區塊標題**

```css
font-size: 12px;
font-weight: 700;
letter-spacing: 0.18em;
text-transform: uppercase;
color: var(--muted);
```

### 動畫

```css
/* 元素進場 */
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(24px); }
  to   { opacity: 1; transform: translateY(0); }
}
animation: fadeUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) both;

/* 漸入 */
@keyframes fadeIn {
  from { opacity: 0; }
  to   { opacity: 1; }
}

/* 通用 transition easing（有彈性感） */
transition: ... 0.3s cubic-bezier(0.16, 1, 0.3, 1);
```

### SVG 圖示

所有圖示使用 inline SVG（`viewBox="0 0 24 24"`），`fill="none"`、`stroke="currentColor"`、`strokeWidth="1.8"`、`strokeLinecap="round"`、`strokeLinejoin="round"`，尺寸透過父元素的 `width/height` 控制。不引入外部 icon library。

---

## 專案結構

```
claude-rpa/
├── CLAUDE.md                      # 專案規範與指引
├── dev_plan.md                    # 開發計畫書
├── refenrece/                     # 參考資料
│   ├── Chat.tsx                   # 前端聊天介面參考
│   ├── Chat.css                   # 設計系統參考
│   ├── CLAUDE.md                  # 原專案規範參考
│   └── tutorials/
│       └── overall.md             # AI Agent 課程大綱參考
├── tutorials/                     # 教學文件
│   ├── overall.md                 # 學習大綱
│   ├── case1_input_listener.md
│   ├── case2_macro_recorder.md
│   └── ...
├── case1_input_listener/          # Case 1 完整專案
│   ├── backend/
│   ├── frontend/
│   ├── qa.md
│   └── ...
├── case2_macro_recorder/          # Case 2 完整專案
└── case10_desktop_app/            # Case 10 完整桌面應用
    ├── backend/                   # FastAPI + PyInstaller
    ├── frontend/                  # React + TypeScript + Vite
    ├── tutorial.md                # Case 10 完整教學手冊
    ├── BUILD.md                   # 打包快速參考
    ├── build.sh                   # macOS/Linux 打包腳本
    └── build.bat                  # Windows 打包腳本
```
