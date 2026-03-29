import React, {
  useState, useEffect, useCallback, useRef, useMemo,
} from 'react'
import ReactFlow, {
  Node, Edge, Connection, addEdge, useNodesState, useEdgesState,
  Controls, MiniMap, Background, BackgroundVariant,
  ReactFlowInstance, MarkerType,
} from 'reactflow'
import './Editor.css'
import ActionNode, { ActionNodeData } from '../components/ActionNode'
import PropertyPanel from '../components/PropertyPanel'

const API = 'http://localhost:8010'

// ── Types ──────────────────────────────────────────────────────────────────

interface WorkflowDef {
  name: string
  nodes: { id: string; action: string; params: Record<string, unknown>; label?: string }[]
  edges: { from: string; to: string; condition?: string }[]
}

interface NodeResultMsg {
  type: 'node_result'
  node_id: string
  action: string
  status: string
  output?: unknown
  error?: string | null
}

interface ExecDoneMsg {
  type: 'execution_done'
  execution_id: string
  status: string
  variables?: Record<string, unknown>
  error?: string
}

type WSMessage = NodeResultMsg | ExecDoneMsg

// ── Action Library config ──────────────────────────────────────────────────

const ACTION_LIBRARY = [
  {
    category: 'Control',
    color: '#c8a96e',
    actions: [
      { action: 'log', defaultParams: { message: 'Hello' } },
      { action: 'wait', defaultParams: { seconds: '1' } },
    ],
  },
  {
    category: 'Network',
    color: '#7ab8f5',
    actions: [
      { action: 'http_get', defaultParams: { url: 'https://httpbin.org/get', save_as: 'response' } },
    ],
  },
  {
    category: 'Desktop',
    color: '#8ecf9a',
    actions: [
      { action: 'keyboard_type', defaultParams: { text: 'hello world' } },
      { action: 'mouse_click', defaultParams: { x: '100', y: '200', button: 'left' } },
      { action: 'screenshot', defaultParams: { save_as: 'screen_b64' } },
    ],
  },
  {
    category: 'Browser',
    color: '#d4a0e0',
    actions: [
      { action: 'browser_open', defaultParams: { url: 'https://example.com', headless: 'false' } },
      { action: 'browser_click', defaultParams: { selector: '#btn' } },
      { action: 'browser_type', defaultParams: { selector: '#input', text: 'value' } },
      { action: 'browser_get_text', defaultParams: { selector: 'h1', save_as: 'text' } },
      { action: 'browser_close', defaultParams: {} },
    ],
  },
]

// ── Helper: workflowToCanvas ───────────────────────────────────────────────

function workflowToCanvas(wf: WorkflowDef): { nodes: Node<ActionNodeData>[]; edges: Edge[] } {
  // Simple left-to-right layout by index
  const rfNodes: Node<ActionNodeData>[] = wf.nodes.map((n, idx) => ({
    id: n.id,
    type: 'actionNode',
    position: { x: idx * 230 + 50, y: 100 + (idx % 2) * 60 },
    data: {
      label: n.label || n.action,
      action: n.action,
      params: n.params || {},
      status: 'pending',
    },
  }))

  const rfEdges: Edge[] = wf.edges.map((e, idx) => ({
    id: `e-${e.from}-${e.to}-${idx}`,
    source: e.from,
    target: e.to,
    data: { condition: e.condition || '' },
    label: e.condition || '',
    markerEnd: { type: MarkerType.ArrowClosed },
    style: { stroke: 'rgba(200,169,110,0.6)', strokeWidth: 1.5 },
  }))

  return { nodes: rfNodes, edges: rfEdges }
}

// ── Helper: canvasToWorkflow ───────────────────────────────────────────────

function canvasToWorkflow(
  name: string,
  nodes: Node<ActionNodeData>[],
  edges: Edge[],
): WorkflowDef {
  return {
    name,
    nodes: nodes.map(n => ({
      id: n.id,
      action: n.data.action,
      params: n.data.params || {},
      label: n.data.label || '',
    })),
    edges: edges.map(e => ({
      from: e.source,
      to: e.target,
      condition: (e.data?.condition as string) || '',
    })),
  }
}

// ── Editor component ───────────────────────────────────────────────────────

interface EditorProps {
  initialWorkflow?: object | null
  onWorkflowLoaded?: () => void
}

let nodeCounter = 1

export default function Editor({ initialWorkflow, onWorkflowLoaded }: EditorProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<ActionNodeData>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [workflowName, setWorkflowName] = useState('My Workflow')
  const [selectedNode, setSelectedNode] = useState<Node<ActionNodeData> | null>(null)
  const [selectedEdge, setSelectedEdge] = useState<Edge | null>(null)
  const [execPanelOpen, setExecPanelOpen] = useState(true)
  const [execResults, setExecResults] = useState<Record<string, NodeResultMsg>>({})
  const [execDone, setExecDone] = useState<ExecDoneMsg | null>(null)
  const [execVars, setExecVars] = useState<Record<string, unknown>>({})
  const [wsConnected, setWsConnected] = useState(false)
  const [savedWorkflows, setSavedWorkflows] = useState<{ id: string; name: string; definition: WorkflowDef }[]>([])
  const [showLoadMenu, setShowLoadMenu] = useState(false)
  const [status, setStatus] = useState('')
  const [running, setRunning] = useState(false)
  const [showJsonPanel, setShowJsonPanel] = useState(false)
  const [jsonText, setJsonText] = useState('')
  const [jsonError, setJsonError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const rfInstance = useRef<ReactFlowInstance | null>(null)
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const nodeTypes = useMemo(() => ({ actionNode: ActionNode }), [])

  // WebSocket connection
  const connectWS = useCallback(() => {
    let alive = true
    const ws = new WebSocket(`ws://localhost:8010/ws/execution`)
    ws.onopen = () => { if (alive) setWsConnected(true) }
    ws.onclose = () => {
      if (alive) {
        setWsConnected(false)
        setTimeout(connectWS, 3000)
      }
    }
    ws.onmessage = (ev) => {
      if (!alive) return
      try {
        const msg = JSON.parse(ev.data) as WSMessage
        if (msg.type === 'node_result') {
          const nr = msg as NodeResultMsg
          setExecResults(prev => ({ ...prev, [nr.node_id]: nr }))
          setNodes(prev => prev.map(n =>
            n.id === nr.node_id
              ? { ...n, data: { ...n.data, status: nr.status as ActionNodeData['status'], output: nr.output, error: nr.error } }
              : n
          ))
        } else if (msg.type === 'execution_done') {
          const done = msg as ExecDoneMsg
          setExecDone(done)
          setRunning(false)
          setExecVars(done.variables || {})
          setStatus(done.status === 'success' ? '執行完成' : `執行失敗${done.error ? ': ' + done.error : ''}`)
        }
      } catch { /* ignore */ }
    }
    wsRef.current = ws
    return () => { alive = false; ws.close() }
  }, [setNodes])

  useEffect(() => {
    const cleanup = connectWS()
    return cleanup
  }, [connectWS])

  // Load initial workflow from AI Assistant
  useEffect(() => {
    if (!initialWorkflow) return
    const wf = initialWorkflow as WorkflowDef
    const { nodes: rfNodes, edges: rfEdges } = workflowToCanvas(wf)
    setNodes(rfNodes)
    setEdges(rfEdges)
    setWorkflowName(wf.name || 'My Workflow')
    if (onWorkflowLoaded) onWorkflowLoaded()
  }, [initialWorkflow])

  // Load saved workflows list
  const loadSavedWorkflows = useCallback(async () => {
    try {
      const res = await fetch(`${API}/workflows`)
      if (res.ok) setSavedWorkflows(await res.json())
    } catch { /* ignore */ }
  }, [])

  useEffect(() => { loadSavedWorkflows() }, [loadSavedWorkflows])

  const onConnect = useCallback((params: Connection) => {
    setEdges(prev => addEdge({
      ...params,
      data: { condition: '' },
      markerEnd: { type: MarkerType.ArrowClosed },
      style: { stroke: 'rgba(200,169,110,0.6)', strokeWidth: 1.5 },
    }, prev))
  }, [setEdges])

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node<ActionNodeData>) => {
    setSelectedNode(node)
    setSelectedEdge(null)
  }, [])

  const onEdgeClick = useCallback((_: React.MouseEvent, edge: Edge) => {
    setSelectedEdge(edge)
    setSelectedNode(null)
  }, [])

  const onPaneClick = useCallback(() => {
    setSelectedNode(null)
    setSelectedEdge(null)
  }, [])

  const handleNodeChange = useCallback((id: string, data: Partial<ActionNodeData>) => {
    setNodes(prev => prev.map(n =>
      n.id === id ? { ...n, data: { ...n.data, ...data } } : n
    ))
  }, [setNodes])

  const handleEdgeChange = useCallback((id: string, condition: string) => {
    setEdges(prev => prev.map(e =>
      e.id === id
        ? { ...e, data: { condition }, label: condition || '' }
        : e
    ))
  }, [setEdges])

  // Drag from library
  const onDragStart = useCallback((e: React.DragEvent, action: string, defaultParams: Record<string, unknown>) => {
    e.dataTransfer.setData('application/action', action)
    e.dataTransfer.setData('application/params', JSON.stringify(defaultParams))
    e.dataTransfer.effectAllowed = 'move'
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const action = e.dataTransfer.getData('application/action')
    const paramsRaw = e.dataTransfer.getData('application/params')
    if (!action || !rfInstance.current) return
    const params = paramsRaw ? JSON.parse(paramsRaw) : {}
    const bounds = canvasWrapperRef.current?.getBoundingClientRect()
    const x = bounds ? e.clientX - bounds.left : e.clientX - 480
    const y = bounds ? e.clientY - bounds.top : e.clientY - 56
    const position = rfInstance.current.project({ x, y })
    const id = `n${nodeCounter++}`
    const newNode: Node<ActionNodeData> = {
      id,
      type: 'actionNode',
      position,
      data: { label: action, action, params, status: 'pending' },
    }
    setNodes(prev => [...prev, newNode])
  }, [setNodes])

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  const handleNew = () => {
    setNodes([])
    setEdges([])
    setWorkflowName('My Workflow')
    setExecResults({})
    setExecDone(null)
    setExecVars({})
    setStatus('')
    nodeCounter = 1
  }

  const handleSave = async () => {
    const wf = canvasToWorkflow(workflowName, nodes, edges)
    try {
      const res = await fetch(`${API}/workflows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wf),
      })
      if (res.ok) {
        setStatus('已儲存')
        loadSavedWorkflows()
      } else {
        setStatus('儲存失敗')
      }
    } catch {
      setStatus('伺服器未連線')
    }
  }

  const handleLoad = (wfId: string) => {
    setShowLoadMenu(false)
    const wfRow = savedWorkflows.find(w => w.id === wfId)
    if (!wfRow) { setStatus('找不到工作流'); return }
    try {
      const wf = wfRow.definition as WorkflowDef
      if (!wf?.nodes) throw new Error('definition 格式錯誤')
      const { nodes: rfNodes, edges: rfEdges } = workflowToCanvas(wf)
      setNodes(rfNodes)
      setEdges(rfEdges)
      setWorkflowName(wf.name || 'My Workflow')
      setExecResults({})
      setExecDone(null)
      setExecVars({})
      setStatus(`已載入：${wf.name}`)
    } catch (e) {
      setStatus(`載入失敗：${(e as Error).message}`)
    }
  }

  const handleRun = async () => {
    const wf = canvasToWorkflow(workflowName, nodes, edges)
    // Reset statuses
    setNodes(prev => prev.map(n => ({ ...n, data: { ...n.data, status: 'pending' as const, output: undefined, error: null } })))
    setExecResults({})
    setExecDone(null)
    setExecVars({})
    setRunning(true)
    setStatus('執行中...')
    try {
      const res = await fetch(`${API}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow: wf }),
      })
      if (!res.ok) {
        const err = await res.json()
        setStatus(`錯誤：${err.detail || '未知'}`)
        setRunning(false)
      }
    } catch {
      setStatus('伺服器未連線')
      setRunning(false)
    }
  }

  const handleStop = async () => {
    try {
      await fetch(`${API}/stop`, { method: 'POST' })
      setRunning(false)
      setStatus('已停止')
    } catch { /* ignore */ }
  }

  const handleToggleJson = () => {
    if (!showJsonPanel) {
      const wf = canvasToWorkflow(workflowName, nodes, edges)
      setJsonText(JSON.stringify(wf, null, 2))
      setJsonError('')
    }
    setShowJsonPanel(v => !v)
  }

  const handleApplyJson = () => {
    setJsonError('')
    try {
      const wf = JSON.parse(jsonText) as WorkflowDef
      if (!wf.nodes || !Array.isArray(wf.nodes)) throw new Error('缺少 nodes 欄位')
      const { nodes: rfNodes, edges: rfEdges } = workflowToCanvas(wf)
      setNodes(rfNodes)
      setEdges(rfEdges)
      setWorkflowName(wf.name || 'My Workflow')
      setExecResults({})
      setExecDone(null)
      setExecVars({})
      setStatus('JSON 已套用')
    } catch (e) {
      setJsonError(`JSON 格式錯誤：${(e as Error).message}`)
    }
  }

  const handleLoadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const wf = JSON.parse(ev.target?.result as string) as WorkflowDef
        if (!wf.nodes || !Array.isArray(wf.nodes)) throw new Error('缺少 nodes 欄位')
        const { nodes: rfNodes, edges: rfEdges } = workflowToCanvas(wf)
        setNodes(rfNodes)
        setEdges(rfEdges)
        setWorkflowName(wf.name || file.name.replace('.json', ''))
        setExecResults({})
        setExecDone(null)
        setExecVars({})
        setStatus(`已載入：${file.name}`)
        if (showJsonPanel) setJsonText(JSON.stringify(wf, null, 2))
      } catch (err) {
        setStatus(`載入失敗：${(err as Error).message}`)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleDeleteWorkflow = async () => {
    if (!deleteTarget || deleteConfirmText !== 'DELETE') return
    setDeleting(true)
    setDeleteError('')
    try {
      const res = await fetch(`${API}/workflows/${deleteTarget.id}`, { method: 'DELETE' })
      if (res.status === 409) {
        const err = await res.json()
        setDeleteError(err.detail || '無法刪除')
        setDeleting(false)
        return
      }
      if (!res.ok) {
        setDeleteError('刪除失敗')
        setDeleting(false)
        return
      }
      setSavedWorkflows(prev => prev.filter(w => w.id !== deleteTarget.id))
      setDeleteTarget(null)
      setDeleteConfirmText('')
      setStatus(`已刪除：${deleteTarget.name}`)
    } catch {
      setDeleteError('伺服器未連線')
    } finally {
      setDeleting(false)
    }
  }

  const statusItems = Object.values(execResults)

  return (
    <div className="ed-root">
      {/* Left: Action Library */}
      <div className="ed-library">
        <div className="ed-library-title">動作庫</div>
        {ACTION_LIBRARY.map(cat => (
          <div key={cat.category} className="ed-lib-category">
            <div className="ed-lib-cat-label" style={{ color: cat.color }}>{cat.category}</div>
            <div className="ed-lib-actions">
              {cat.actions.map(a => (
                <div
                  key={a.action}
                  className="ed-lib-action"
                  draggable
                  onDragStart={e => onDragStart(e, a.action, a.defaultParams)}
                  style={{ borderColor: cat.color + '99', color: cat.color, backgroundColor: cat.color + '18' }}
                >
                  {a.action}
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="ed-lib-hint">拖曳至畫布新增節點</div>
      </div>

      {/* Center: Canvas */}
      <div className="ed-canvas-area">
        {/* Toolbar */}
        <div className="ed-toolbar">
          <input
            className="ed-wf-name"
            value={workflowName}
            onChange={e => setWorkflowName(e.target.value)}
            placeholder="工作流名稱"
          />
          <div className="ed-toolbar-btns">
            <button className="ed-btn ed-btn-secondary" onClick={handleNew}>新增</button>
            <div className="ed-load-wrapper">
              <button
                className="ed-btn ed-btn-secondary"
                onClick={() => { setShowLoadMenu(v => !v); loadSavedWorkflows() }}
              >
                載入 ▾
              </button>
              {showLoadMenu && (
                <div className="ed-load-menu">
                  {savedWorkflows.length === 0
                    ? <div className="ed-load-empty">無已儲存工作流</div>
                    : savedWorkflows.map(wf => (
                      <div key={wf.id} className="ed-load-row">
                        <button className="ed-load-item" onClick={() => handleLoad(wf.id)}>
                          {wf.name}
                        </button>
                        <button
                          className="ed-load-del"
                          title="刪除工作流"
                          onClick={e => {
                            e.stopPropagation()
                            setShowLoadMenu(false)
                            setDeleteTarget({ id: wf.id, name: wf.name })
                            setDeleteConfirmText('')
                            setDeleteError('')
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                            strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6l-1 14H6L5 6"/>
                            <path d="M10 11v6M14 11v6"/>
                            <path d="M9 6V4h6v2"/>
                          </svg>
                        </button>
                      </div>
                    ))
                  }
                </div>
              )}
            </div>
            <button className="ed-btn ed-btn-secondary" onClick={handleSave}>儲存</button>
            <button
              className={`ed-btn ed-btn-secondary${showJsonPanel ? ' ed-btn-active' : ''}`}
              onClick={handleToggleJson}
              title="切換 JSON 編輯器"
            >JSON</button>
            <button
              className="ed-btn ed-btn-secondary"
              onClick={() => fileInputRef.current?.click()}
              title="從本機載入 JSON 檔案"
            >載入 JSON 檔</button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={handleLoadFile}
            />
            <button
              className="ed-btn ed-btn-primary"
              onClick={handleRun}
              disabled={running || nodes.length === 0}
            >
              {running ? '執行中' : '執行'}
            </button>
            <button
              className="ed-btn ed-btn-danger"
              onClick={handleStop}
              disabled={!running}
            >
              停止
            </button>
          </div>
          <div className="ed-toolbar-right">
            <span className={`ed-ws-dot${wsConnected ? ' connected' : ''}`} title={wsConnected ? 'WebSocket 已連線' : '未連線'} />
            {status && <span className="ed-status-text">{status}</span>}
          </div>
        </div>

        {/* React Flow */}
        <div className="ed-flow-wrapper" ref={canvasWrapperRef} onDrop={onDrop} onDragOver={onDragOver}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onEdgeClick={onEdgeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            onInit={inst => { rfInstance.current = inst }}
            fitView
            deleteKeyCode="Delete"
          >
            <Controls />
            <MiniMap
              nodeColor={n => {
                const status = (n.data as ActionNodeData).status
                if (status === 'success') return '#4caf7d'
                if (status === 'failed') return '#e05c5c'
                if (status === 'running') return '#c8a96e'
                return '#2a3a5c'
              }}
              style={{ background: 'rgba(5,13,26,0.8)' }}
            />
            <Background variant={BackgroundVariant.Dots} color="rgba(255,255,255,0.06)" gap={20} />
          </ReactFlow>
        </div>

        {/* Execution panel */}
        <div className={`ed-exec-panel${execPanelOpen ? ' open' : ''}`}>
          <button className="ed-exec-toggle" onClick={() => setExecPanelOpen(v => !v)}>
            執行結果 {execDone && (
              <span className={`ed-exec-badge${execDone.status === 'success' ? ' success' : ' failed'}`}>
                {execDone.status === 'success' ? '成功' : '失敗'}
              </span>
            )}
            <span style={{ marginLeft: 'auto' }}>{execPanelOpen ? '▼' : '▲'}</span>
          </button>

          {execPanelOpen && (
            <div className="ed-exec-content">
              {statusItems.length === 0 ? (
                <div className="ed-exec-empty">尚無執行結果</div>
              ) : (
                <table className="ed-exec-table">
                  <thead>
                    <tr>
                      <th>節點 ID</th>
                      <th>動作</th>
                      <th>狀態</th>
                      <th>輸出</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statusItems.map(r => (
                      <tr key={r.node_id}>
                        <td className="ed-exec-cell-mono">{r.node_id}</td>
                        <td className="ed-exec-cell-mono">{r.action}</td>
                        <td>
                          <span className={`ed-exec-status-badge ${r.status}`}>
                            {r.status === 'success' ? '✓' : r.status === 'failed' ? '✗' : r.status === 'running' ? '⟳' : '·'}
                            &nbsp;{r.status}
                          </span>
                        </td>
                        <td className="ed-exec-cell-output">
                          {r.error ? (
                            <span style={{ color: '#e05c5c' }}>{String(r.error).slice(0, 80)}</span>
                          ) : (
                            r.output !== undefined && r.output !== null
                              ? String(r.output).slice(0, 80)
                              : '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {Object.keys(execVars).length > 0 && (
                <div className="ed-vars-section">
                  <div className="ed-vars-title">Variables</div>
                  {Object.entries(execVars).map(([k, v]) => (
                    <div key={k} className="ed-var-row">
                      <span className="ed-var-key">{k}:</span>
                      <span className="ed-var-val">{String(v).slice(0, 100)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div className="ed-modal-overlay" onClick={() => { setDeleteTarget(null); setDeleteConfirmText('') }}>
          <div className="ed-modal" onClick={e => e.stopPropagation()}>
            <div className="ed-modal-title">刪除工作流</div>
            <div className="ed-modal-body">
              <p>確定要永久刪除工作流 <strong>「{deleteTarget.name}」</strong>？</p>
              <p className="ed-modal-warn">此操作無法復原。若該工作流已設定於排程中，刪除將被拒絕。</p>
              <p className="ed-modal-hint">請輸入 <code>DELETE</code> 確認：</p>
              <input
                className="ed-modal-input"
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                autoFocus
                onKeyDown={e => { if (e.key === 'Enter' && deleteConfirmText === 'DELETE') handleDeleteWorkflow() }}
              />
              {deleteError && <div className="ed-modal-error">{deleteError}</div>}
            </div>
            <div className="ed-modal-actions">
              <button
                className="ed-btn ed-btn-secondary"
                onClick={() => { setDeleteTarget(null); setDeleteConfirmText('') }}
              >取消</button>
              <button
                className="ed-btn ed-btn-danger"
                onClick={handleDeleteWorkflow}
                disabled={deleteConfirmText !== 'DELETE' || deleting}
              >{deleting ? '刪除中...' : '確認刪除'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Right: Property Panel or JSON Editor */}
      <div className="ed-property">
        {showJsonPanel ? (
          <div className="ed-json-panel">
            <div className="ed-json-title">JSON 編輯器</div>
            {jsonError && <div className="ed-json-error">{jsonError}</div>}
            <textarea
              className="ed-json-textarea"
              value={jsonText}
              onChange={e => setJsonText(e.target.value)}
              spellCheck={false}
            />
            <button className="ed-btn ed-btn-primary ed-json-apply" onClick={handleApplyJson}>
              套用至畫布
            </button>
          </div>
        ) : (
          <PropertyPanel
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            onNodeChange={handleNodeChange}
            onEdgeChange={handleEdgeChange}
          />
        )}
      </div>
    </div>
  )
}
