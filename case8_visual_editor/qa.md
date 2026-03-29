# Case 8: 視覺化工作流編輯器 — 學習問答

## 本 Case 主要目的

用 React Flow 建立拖曳式工作流編輯器，讓使用者不需手寫 JSON 就能視覺化設計、執行工作流。後端沿用 Case 7 的 DAG 執行引擎（改為 port 8008），核心學習點在前端的 React Flow 整合。

---

## Q1：React Flow 是什麼？它的核心概念是什麼？

**A：**
React Flow 是開源的 React 流程圖元件庫（MIT 授權）。它把流程圖抽象為兩個核心資料結構：

- **Node**：每個方塊，有 `id`、`position: {x, y}`、`type`（對應 nodeTypes）、`data`（自訂資料）
- **Edge**：每條連線，有 `id`、`source`（from node id）、`target`（to node id）、`type`（smoothstep 等）

React Flow 提供：
- `useNodesState` / `useEdgesState`：管理節點與邊的狀態（包含位置拖曳、選取等）
- `onConnect`：當使用者拖拉 handle 建立新連線時的 callback
- `ReactFlowProvider`：必須包裹需要使用 `useReactFlow()` hook 的元件

---

## Q2：如何建立自訂節點類型（Custom Node Types）？

**A：**
步驟：
1. 建立一個 React 元件，接收 `data` prop（型別自訂）：
   ```tsx
   function ActionNode({ data }: { data: ActionNodeData }) { ... }
   ```
2. 在元件內使用 `<Handle type="target" position={Position.Top} />` 和 `<Handle type="source" position={Position.Bottom} />` 來定義連接點
3. 用 `useMemo` 建立 `nodeTypes` 物件（**必須穩定**，不能每次 render 重新建立，否則 React Flow 會無限重繪）：
   ```tsx
   const nodeTypes: NodeTypes = useMemo(() => ({ actionNode: ActionNode }), [])
   ```
4. 傳給 `<ReactFlow nodeTypes={nodeTypes} />`

---

## Q3：HTML5 拖曳 API 與 React Flow 的 drop zone 怎麼串接？

**A：**
採用兩步驟協議：

**拖曳來源（ActionLibrary 動作卡）：**
```tsx
<div
  draggable
  onDragStart={e => {
    e.dataTransfer.setData('application/reactflow', JSON.stringify(actionDef))
    e.dataTransfer.effectAllowed = 'move'
  }}
/>
```

**放置目標（FlowCanvas）：**
```tsx
onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }}
onDrop={e => {
  e.preventDefault()
  const data = JSON.parse(e.dataTransfer.getData('application/reactflow'))
  // 關鍵：把螢幕座標轉換為 React Flow 的畫布座標
  const position = screenToFlowPosition({ x: e.clientX, y: e.clientY })
  addNode(data, position)
}}
```

`screenToFlowPosition` 來自 `useReactFlow()` hook，能正確處理縮放與平移。

---

## Q4：Canvas ↔ WorkflowDef 雙向轉換的邏輯是什麼？

**A：**
兩者資料結構不同：
- **Canvas（React Flow）**：Node 有 `position`、`type`；Edge 有 `style`、`labelStyle` 等視覺屬性
- **WorkflowDef（後端）**：只有邏輯資料（action、params、condition），沒有視覺屬性

**Canvas → WorkflowDef（執行/儲存時）：**
去掉視覺屬性，只留業務邏輯：
```ts
nodes.map(n => ({ id: n.id, action: n.data.action, label: n.data.label, params: n.data.params }))
edges.map(e => ({ from_node: e.source, to_node: e.target, condition: e.data?.condition || null }))
```

**WorkflowDef → Canvas（載入時）：**
補上預設視覺屬性，自動排版（垂直堆疊，y 間距 160px）：
```ts
wf.nodes.map((n, i) => ({ id: n.id, type: 'actionNode', position: { x: 300, y: i * 160 }, data: {...} }))
```

---

## Q5：Case 8 相比 Case 7 手寫 JSON 有哪些改進？

**A：**
| 面向 | Case 7（JSON 編輯） | Case 8（視覺編輯） |
|------|--------------------|--------------------|
| 建立節點 | 手寫 `{"id":"n1","action":"log",...}` | 從動作庫拖入，自動填預設參數 |
| 連接節點 | 手寫 `{"from_node":"n1","to_node":"n2"}` | 拖拉 handle 自動產生邊 |
| 設定條件 | 直接在 JSON 中寫 `"condition":"{{score}} >= 60"` | 在 PropertyPanel 輸入框填寫 |
| 執行狀態 | 文字顯示節點結果 | 節點上的狀態點即時變色（金=執行中、綠=成功、紅=失敗） |
| 除錯 | 需閱讀整份 JSON | 視覺上一眼看出流程走向與哪個節點失敗 |

視覺編輯器降低了建立複雜分支流程的認知負擔，是 RPA 工具 UX 的重要躍進。

---

## Q6：這個 Case 的主要目的與核心學習是什麼？

**Case 8 的核心主題：把「資料結構」變成「可互動的視覺介面」**

### 在 RPA 工具的位置

Case 7 建立了執行引擎，但操作界面是手寫 JSON。這對開發者來說可以接受，但對一般使用者而言門檻很高。Case 8 解決這個問題：同樣的引擎，換上視覺化的操作介面。

核心概念是：**引擎（後端邏輯）與編輯器（前端 UX）是可以分離的**。Case 7 的 WorkflowDef JSON schema 同時服務了兩者——它是後端的執行格式，也是前後端資料傳輸的協議。

### 三個核心技術點

| 技術 | 學到什麼 |
|------|---------|
| **React Flow 自訂節點** | `nodeTypes` + `useMemo` 穩定引用、Handle 連接點設計、`data` 物件傳遞動態狀態 |
| **HTML5 Drag & Drop** | `dataTransfer.setData` 傳遞結構化資料、`screenToFlowPosition` 把螢幕座標轉換為畫布座標 |
| **雙向資料轉換** | Canvas（有位置/樣式）→ WorkflowDef（純業務邏輯）→ Canvas（自動排版）的無損往返 |

### 關鍵設計決策：`nodeTypes` 為什麼必須用 `useMemo`？

React Flow 對 `nodeTypes` prop 做 reference 比較（`===`）。若每次 render 都產生新物件（`{ actionNode: ActionNode }`），React Flow 會認為節點類型改變，觸發全部節點重新掛載，導致效能崩潰甚至無限重繪。`useMemo(() => ..., [])` 確保整個生命週期只建立一次。

### 執行狀態如何從引擎傳到節點視覺？

```
後端 _live_results
   ↓ HTTP polling (300ms)
nodeStatuses state (App.tsx)
   ↓ useEffect
node.data.status 更新
   ↓ React Flow re-render
ActionNode 讀取 data.status → 顯示對應顏色的狀態點
```

這個從「後端狀態 → 前端 state → 元件 data → 視覺呈現」的資料流，是理解 React 狀態管理的好範例。
