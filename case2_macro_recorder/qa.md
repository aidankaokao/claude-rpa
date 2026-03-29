# Case 2: 巨集錄製器 — Q&A

> 在學習過程中的問題與解答紀錄

---

## Q1：回放時看不到任何動作，macOS Privacy & Security 也找不到 Accessibility

### 原因

pyautogui 在 macOS 上需要 **Accessibility 權限**才能模擬滑鼠點擊與鍵盤輸入。與 pynput 的監聽權限不同，這是另一個獨立的授權。

macOS 的設計是「先嘗試操作一次，才會把 App 加進 Accessibility 清單」，所以如果從來沒有試過，清單裡不會有任何東西。

### 診斷步驟

**Step 1：測試 pyautogui 是否真的受阻**

```bash
cd case2_macro_recorder/backend
python -c "import pyautogui; pyautogui.click(500, 500)"
```

- 如果滑鼠有移動或點擊 → 權限正常，問題在別處
- 如果完全沒反應 → 確認是 Accessibility 問題

**Step 2：讓 macOS 跳出授權請求**

```bash
python -c "import pyautogui; pyautogui.moveTo(600, 600)"
```

執行後觀察是否彈出「"Terminal" 想要控制此電腦」的對話框。

### 解法：手動加入 Accessibility

1. 打開 **System Settings**
2. 點左側 **Privacy & Security**
3. **往下捲動**找到 **Accessibility**（不在最上面，需要捲動）
4. 點進去後按右下角 **「+」**
5. 加入你使用的終端機（`Terminal.app` 或 `iTerm.app`）
6. 切換旁邊的**開關打開**
7. 重新執行 `python main.py`

### 如果加了 Terminal 仍然無效

部分情況下需要直接授權 Python 執行檔：

```bash
# 找到目前使用的 python 路徑
which python
# 例如：/opt/homebrew/anaconda3/envs/rpa/bin/python
```

把這個路徑對應的執行檔也加入 Accessibility 清單。

### 注意

Accessibility 清單的開關**必須是打開（藍色）狀態**，加進去但沒打開是沒有效果的。

---

## Q3：pyautogui 和 pynput Controller 完全沒有反應（macOS）

### 症狀

所有模擬操作（滑鼠移動、點擊、鍵盤輸入）靜默失敗：無錯誤訊息，但完全沒有動作。

### 根本原因

**Accessibility 權限開錯地方。**

macOS 的 Privacy & Security 裡有兩個容易混淆的項目：

| 項目 | 用途 |
|------|------|
| **輔助使用（Accessibility）** | 允許 App **控制**電腦（模擬輸入事件） ← 這個 |
| **完全取用磁碟（Full Disk Access）** | 允許 App 讀取系統保護的檔案 |

pyautogui 和 pynput Controller 需要的是**輔助使用**，不是完全取用磁碟。如果開錯，會完全靜默失敗。

### 解法

1. 打開 **系統設定（System Settings）**
2. 點左側 **隱私權與安全性（Privacy & Security）**
3. 往下捲動找到 **輔助使用（Accessibility）**
4. 按右下角 **「+」** 加入終端機（Terminal.app 或 iTerm.app）
5. 確認旁邊的**開關是打開（藍色）**狀態

---

## Q2：Terminal 和 Python 都加入 Accessibility 了，pyautogui 還是沒有動作

### 原因

`requirements.txt` 漏掉了 macOS 必要的依賴 `pyobjc-framework-Quartz`。

pyautogui 在 macOS 上靠 **Quartz 框架**（macOS 原生圖形/事件 API）來模擬滑鼠和鍵盤，這個框架透過 `pyobjc-framework-Quartz` 這個 Python 套件提供。沒有安裝時，pyautogui 的 `moveTo()`、`click()` 等函式會靜默失敗（不報錯，但也沒有任何動作）。

### 解法

```bash
pip install pyobjc-framework-Quartz
```

安裝後**不需要重啟**，直接重新執行測試：

```python
import pyautogui, time
time.sleep(3)
pyautogui.moveTo(200, 200, duration=0.5)
```

### Windows / Linux 不需要這個套件

`pyobjc-framework-Quartz` 只在 macOS 上需要。`requirements.txt` 已用條件式寫法處理：

```
pyobjc-framework-Quartz; sys_platform == "darwin"
```

Windows 和 Linux 安裝時會自動略過這一行。

---
