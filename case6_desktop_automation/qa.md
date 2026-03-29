# Case 6 桌面應用自動化 — 問答筆記

## Q1：macOS 的視窗管理為什麼用 osascript？有沒有 Python 原生方法？

**osascript** 是 macOS 內建的 AppleScript / JavaScript for Automation 執行器，透過 `subprocess.run` 呼叫不需要安裝任何套件。

Python 原生替代方案比較：

| 方法 | 套件 | macOS 支援 | 備註 |
|------|------|------------|------|
| `osascript` | 無（系統內建） | ✅ 完整 | 最可靠，可控制任何 App |
| `pyobjc` + `AppKit` | `pyobjc-framework-Cocoa` | ✅ 完整 | 功能最多，但需額外安裝 |
| `pygetwindow` | `pygetwindow` | ⚠️ 有限 | macOS 支援不完整 |
| `Quartz` | `pyobjc-framework-Quartz` | ✅ 完整 | 偏底層，截圖/視窗資訊 |

本 Case 選 osascript 因為：**零依賴、最穩定**。

---

## Q2：pyautogui 和 Case 2 的差別是什麼？

Case 2 用 pyautogui 做**回放錄製動作**（固定座標序列）。

Case 6 用 pyautogui 做**條件驅動的操作**（先截圖找位置，再點擊）：

```
截圖 → 模板匹配 → 找到座標 → pyautogui.click(cx, cy)
```

差別在於座標是**動態決定**的，不是事先錄製好的。這讓自動化流程更穩健 — 即使 UI 位置每次不同，也能找到目標。

---

## Q3：條件等待迴圈是怎麼運作的？

`wait_template` 步驟實作：

```python
deadline = time.time() + timeout
while time.time() < deadline:
    screen = capture_screen()
    match  = find_template(screen, template_name, threshold)
    if match:
        return success_result
    time.sleep(interval)   # 0.5 秒後再試
return failed_result       # 逾時
```

這個模式在 RPA 中很常見，稱為 **Polling Loop**（輪詢迴圈）。比固定等待（`sleep 5`）更好，因為：
- 找到就立刻繼續，不會浪費時間
- 有逾時保護，不會無限等待

---

## Q4：run_in_executor 在這裡的作用是什麼？

FastAPI 的路由函數是 async，但 `script_runner` 的步驟執行（截圖、匹配、pyautogui）都是**阻塞式操作**。

直接在 async 函數中呼叫阻塞操作會**卡住整個 event loop**，導致其他請求（如 WebSocket）無法即時回應。

解法：
```python
result = await loop.run_in_executor(None, _execute_step, step)
```

`run_in_executor` 把阻塞函數丟到**執行緒池**執行，讓 event loop 繼續處理其他事件。`None` 表示使用預設的 ThreadPoolExecutor。

---

## Q5：步驟執行失敗後為什麼要停止後續步驟？

RPA 自動化流程通常是**線性依賴**的：

```
開啟記事本 → 點擊「新增文件」→ 輸入文字 → 儲存
```

如果「點擊新增文件」失敗（按鈕找不到），後面「輸入文字」也必然失敗（因為輸入框不存在）。繼續執行只會製造更多錯誤，且難以診斷根本原因。

停止策略：
- **失敗即停止**（本 Case）：適合強依賴流程
- **失敗繼續**：適合獨立步驟組合（如批次操作）

可以用 `step.params.get("continue_on_error", False)` 讓每個步驟自行決定。

---

## Q6：FAILSAFE 是什麼？為什麼要設定？

```python
pyautogui.FAILSAFE = True
```

pyautogui 的安全機制：當滑鼠**移到螢幕左上角**（0, 0）時，立即拋出 `FailSafeException` 並中止程式。

這是緊急停止按鈕。如果自動化流程失控（如滑鼠不停亂點），快速把滑鼠移到左上角就能停止。

預設就是 `True`，**不建議關閉**。

---

## Q7：這個案例的實際應用場景有哪些？

延伸 Case 5 的回答，Case 6 增加了「步驟序列化」能力：

- **ERP / SAP 批量操作**：登入 → 查詢訂單 → 逐筆處理 → 匯出報表
- **舊系統資料遷移**：開啟舊系統 → 複製資料 → 貼到新系統
- **定期報表自動化**：開啟 Excel → 更新數字 → 存檔 → 發送
- **軟體測試 UI 回歸**：按照腳本操作 UI，截圖比對結果是否符合預期
- **客服系統自動回填**：等待工單出現 → 自動填入固定回覆 → 送出
