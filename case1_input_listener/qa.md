# Case 1: 鍵盤滑鼠監聽器 — Q&A

> 在學習過程中的問題與解答紀錄

---

## Q1：RPA 工具可以用 Docker 部署嗎？Windows 上怎麼辦？

### 為什麼 Docker 不適合 RPA

Docker 容器是**隔離環境**，與宿主機的輸入設備（鍵盤、滑鼠）和螢幕顯示是分開的。RPA 的核心工作 —— 監聽輸入事件、模擬滑鼠點擊、截取螢幕 —— 這些都需要直接存取宿主機的硬體資源，而 Docker 的隔離特性正好擋住了這件事。

| 能力 | Docker 容器 | 宿主機直接執行 |
|------|-------------|----------------|
| 監聽鍵盤/滑鼠（pynput） | ❌ 無法存取宿主機輸入 | ✅ |
| 模擬點擊/輸入（pyautogui） | ❌ | ✅ |
| 截取螢幕（mss） | ❌ 沒有顯示器 | ✅ |
| 瀏覽器自動化（Playwright） | ⚠️ 需要虛擬顯示器 (Xvfb)，很複雜 | ✅ |
| FastAPI 後端 API | ✅ 可以容器化 | ✅ |

**結論：RPA 的自動化核心必須在宿主機上執行，Docker 只適合部署純 API 服務，不適合 RPA。**

---

### 各平台的建議部署方式

#### macOS / Linux（開發階段）

直接用 Python 虛擬環境執行，最簡單：

```bash
conda create -n rpa python=3.11
conda activate rpa
pip install -r requirements.txt
python main.py
```

#### Windows（開發階段）

與 macOS/Linux 完全相同，直接用虛擬環境：

```bash
conda create -n rpa python=3.11
conda activate rpa
pip install -r requirements.txt
python main.py
```

Windows 不需要任何額外授權（不像 macOS 的 Accessibility 權限），直接執行即可。

---

### 那 RPA 工具最終要怎麼「部署」給別人用？

這個專案到 **Case 10** 會用 **Tauri 2.0** 解決這個問題。

Tauri 會把整個 RPA 工具打包成原生桌面應用程式：

```
使用者安裝一個 .exe / .dmg / .AppImage
  ├── Tauri 殼層（原生視窗）
  ├── React 前端（UI）
  └── Python 後端（FastAPI + pynput + pyautogui 等）
       └── 以 PyInstaller 打包成單一執行檔，隨 App 一起啟動
```

| 平台 | 打包格式 | 備註 |
|------|----------|------|
| Windows | `.msi` 安裝檔 | 直接安裝，不需 Python 環境 |
| macOS | `.dmg` 磁碟映像 | 需要引導使用者授權 Accessibility |
| Linux | `.AppImage` | 單一檔案，跨發行版執行 |

這樣使用者拿到的就是一個普通的桌面 App，完全不需要知道裡面有 Python，也不需要 Docker。

---

### 補充：如果一定要用容器怎麼辦？

如果場景是**無人值守的伺服器端自動化**（例如每天定時爬網頁、自動填表），可以這樣拆分：

```
┌──────────────────────────┐     ┌─────────────────────────────┐
│  Docker 容器             │     │  宿主機                      │
│  FastAPI 排程引擎         │────▶│  自動化 Agent（pynput 等）   │
│  工作流管理、API          │     │  實際執行滑鼠/鍵盤/截圖      │
└──────────────────────────┘     └─────────────────────────────┘
```

但這個架構複雜很多，而且 Playwright（Web 自動化）在 Linux 容器加上 Xvfb 虛擬顯示器可以運行，是目前容器化 RPA 最常見的做法。

**對我們的學習路線來說，開發階段用虛擬環境，最終用 Tauri 打包，不需要 Docker。**
