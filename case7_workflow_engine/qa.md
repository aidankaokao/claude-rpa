# Case 7 工作流執行引擎 — 問答筆記

## Q1：什麼是 DAG？為什麼工作流要用 DAG？

**DAG（Directed Acyclic Graph，有向無環圖）**：
- **有向**：邊有方向（A → B，B → A 是不同的邊）
- **無環**：從任何節點出發沿邊走，不會回到起點

工作流用 DAG 的原因：
- 每個步驟只執行一次（無環保證）
- 執行順序可以用**拓撲排序**自動計算
- 支援分支（一個節點可以連到多個後繼）
- 支援合流（多個節點可以連到同一個後繼）

---

## Q2：拓撲排序是什麼？Kahn's Algorithm 怎麼運作？

拓撲排序：把 DAG 中所有節點排成一個線性序列，保證「每個節點都在它的所有前驅節點之後」。

**Kahn's Algorithm 步驟：**

1. 計算每個節點的**入度**（有幾條邊指向它）
2. 把所有入度為 0 的節點加入佇列（起點）
3. 從佇列取出一個節點，加入結果序列
4. 把這個節點的所有後繼的入度 -1
5. 若後繼入度變成 0，加入佇列
6. 重複直到佇列為空

如果最後結果序列長度不等於節點數，代表圖中有環。

```
節點: A, B, C, D
邊: A→B, A→C, B→D, C→D

入度: A=0, B=1, C=1, D=2
初始佇列: [A]

取 A → 結果:[A], B入度0, C入度0 → 佇列:[B,C]
取 B → 結果:[A,B], D入度1 → 佇列:[C]
取 C → 結果:[A,B,C], D入度0 → 佇列:[D]
取 D → 結果:[A,B,C,D]
```

---

## Q3：條件分支怎麼運作？

每條邊（Edge）可以帶一個 `condition` 字串：

```json
{ "from_node": "start", "to_node": "pass", "condition": "{{score}} >= 60" }
```

執行邏輯：
1. 執行完 `start` 節點後，檢查它的所有出邊
2. 對每條邊的 `condition` 求值（`engine/conditions.py`）
3. 條件為 `true` 的邊，其目標節點加入待執行佇列
4. 條件為 `false` 的邊，目標節點被跳過

`condition` 為 `null` 時，邊無條件通過（永遠執行目標節點）。

---

## Q4：{{variable}} 佔位符是怎麼解析的？

在 `engine/context.py` 的 `resolve()` 方法中：

```python
# 輸入（params 中的字串）
"Hello, {{name}}!"

# resolve 後（name = "Alice"）
"Hello, Alice!"
```

流程：
1. 節點的 `params` 在執行前先通過 `ctx.resolve(params)`
2. 用 regex `\{\{(\w+)\}\}` 找到所有佔位符
3. 用上下文中對應變數的值替換
4. 如果整個字串就是一個佔位符（如 `"{{count}}"`），回傳原始型別（數字而非字串）

---

## Q5：`@register_action` 裝飾器怎麼運作？

這是**插件架構**的核心，讓動作可以任意擴充而不需修改引擎：

```python
# actions/base.py
ACTION_REGISTRY: dict[str, Callable] = {}

def register_action(name: str):
    def decorator(fn):
        ACTION_REGISTRY[name] = fn
        return fn
    return decorator

# actions/flow_actions.py
@register_action("wait")
def action_wait(params, ctx):
    time.sleep(params.get("seconds", 1))
    return {"waited_seconds": 1}
```

執行時：
```python
action_fn = ACTION_REGISTRY.get(node.action)  # 查表
output    = action_fn(resolved_params, ctx)     # 呼叫
```

新增動作只需要新建一個函數並加上 `@register_action("名稱")`，引擎不需要改動。

---

## Q6：工作流 JSON 的結構是什麼？

```json
{
  "id":        "my_wf",
  "name":      "我的工作流",
  "variables": { "x": 10 },
  "nodes": [
    { "id": "n1", "action": "log", "label": "開始",
      "params": { "message": "x = {{x}}" } }
  ],
  "edges": [
    { "from_node": "n1", "to_node": "n2", "condition": "{{x}} > 5" }
  ]
}
```

| 欄位 | 說明 |
|------|------|
| `id` | 工作流唯一識別碼（存入 SQLite 用） |
| `variables` | 初始變數（可被節點讀取與修改） |
| `nodes[].action` | 對應 `ACTION_REGISTRY` 中的動作名稱 |
| `nodes[].params` | 傳給動作函數的參數，支援 `{{var}}` |
| `edges[].condition` | 條件表達式，null = 無條件 |

---

## Q7：可用的動作有哪些？

| 動作名稱 | 說明 | 重要參數 |
|---------|------|---------|
| `log` | 記錄訊息 | `message` |
| `wait` | 等待秒數 | `seconds` |
| `set_variable` | 設定變數 | 任意 key-value |
| `noop` | 空操作 | — |
| `calculate` | 四則運算 | `expression`, `output` |
| `string_format` | 組合字串 | `template`, `output` |
| `counter` | 計數器 +N | `var`, `step` |
| `http_get` | HTTP GET 請求 | `url`, `output` |

---

## Q8：這個 Case 的主要目的與核心學習是什麼？

**Case 7 的核心主題：工作流執行引擎 ＝ 從「步驟清單」升級為「圖形化流程」**

### 在 RPA 工具的位置

前幾個 Case 的自動化步驟都是線性執行（一步接一步）。Case 7 把這個概念升級：

- Case 1–6：`[步驟1, 步驟2, 步驟3, ...]` — 只能按順序跑
- Case 7：DAG 工作流 — 可以**分支**（根據條件走不同路徑）、**合流**（多個路徑匯聚）、**跳過**失敗的下游節點

這是 RPA 工具從「巨集錄製」走向「可程式化流程」的關鍵架構升級。

### 五個核心概念

| 概念 | 技術 | 說明 |
|------|------|------|
| **圖形執行模型** | DAG + BFS | 用有向圖表示流程，BFS 決定執行順序 |
| **變數系統** | ExecutionContext + `{{var}}` | 節點輸出可被後續節點讀取，`{{greeting}}` 自動替換 |
| **條件分支** | 安全求值器 | 邊帶條件 `{{score}} >= 60`，引擎在執行時評估後決定走哪條路 |
| **動作插件架構** | `@register_action` | 新增動作不需改引擎，只要加一個函數 + 裝飾器 |
| **執行歷史** | SQLite | 每次執行記錄節點結果、變數快照、耗時 |

### 為什麼用 BFS 而不是拓撲排序？

拓撲排序在執行前就決定全部順序，但它不知道「某條邊的條件是 true 還是 false」。BFS 是在執行完當前節點後，才即時評估邊的條件，決定哪些節點進入下一批。這讓**條件分支**成為可能——不符合條件的分支根本不會排入執行佇列。

### 設計決策：為什麼用 `run_in_executor`？

動作函數（`action_wait`、`action_log` 等）是同步函數（`time.sleep`、`print`）。直接在 async 事件迴圈裡呼叫會**阻塞整個伺服器**，讓 WebSocket 推送和其他 HTTP 請求都卡住。`loop.run_in_executor(None, fn, ...)` 把同步函數丟到執行緒池，事件迴圈可以繼續處理其他請求。

### 實際應用場景

這套引擎未來可以直接驅動：
- **Case 8**：把 JSON 工作流換成視覺化拖拉編輯
- **Case 9**：加入 AI 動作節點（`llm_decide`、`ai_locate`）
- **Case 10**：排程定時執行、Tauri 打包整合
