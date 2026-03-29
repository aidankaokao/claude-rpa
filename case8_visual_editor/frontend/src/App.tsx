import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { ReactFlowProvider, addEdge, useNodesState, useEdgesState, type Node, type Edge, type Connection, type NodeTypes } from 'reactflow'
import ActionNode, { type ActionNodeData } from './ActionNode'
import FlowCanvas from './FlowCanvas'
import ActionLibrary from './ActionLibrary'
import WorkflowList from './WorkflowList'
import PropertyPanel from './PropertyPanel'
import './App.css'

const API = 'http://localhost:8008'
const WS_URL = 'ws://localhost:8008/ws/execution'

// ── Types ──────────────────────────────────────────────────────────────────

interface WorkflowDef {
  id: string
  name: string
  nodes: { id: string; action: string; label: string; params: Record<string, unknown> }[]
  edges: { from_node: string; to_node: string; condition?: string | null }[]
  variables: Record<string, unknown>
}

interface NodeResult {
  node_id: string
  status: string
  output: Record<string, unknown>
  message: string
  elapsed_ms: number
}

// ── Conversion helpers ─────────────────────────────────────────────────────

function canvasToWorkflow(nodes: Node<ActionNodeData>[], edges: Edge[], name: string, id: string): WorkflowDef {
  return {
    id,
    name,
    variables: {},
    nodes: nodes.map(n => ({
      id:     n.id,
      action: n.data.action,
      label:  n.data.label,
      params: n.data.params,
    })),
    edges: edges.map(e => ({
      from_node: e.source,
      to_node:   e.target,
      condition: e.data?.condition || null,
    })),
  }
}

function workflowToCanvas(wf: WorkflowDef): { nodes: Node<ActionNodeData>[]; edges: Edge[] } {
  const nodes: Node<ActionNodeData>[] = wf.nodes.map((n, i) => ({
    id:       n.id,
    type:     'actionNode',
    position: { x: 300, y: i * 160 },
    data: {
      action: n.action,
      label:  n.label,
      params: n.params ?? {},
    },
  }))
  const edges: Edge[] = wf.edges.map(e => ({
    id:     `${e.from_node}-${e.to_node}`,
    source: e.from_node,
    target: e.to_node,
    type:   'smoothstep',
    data:   { condition: e.condition ?? null },
    label:  e.condition || undefined,
    style:  { stroke: 'rgba(200,169,110,0.5)' },
    labelStyle:    { fill: '#c8a96e', fontSize: 10 },
    labelBgStyle:  { fill: 'rgba(5,13,26,0.85)' },
    labelBgPadding: [4, 2] as [number, number],
    labelBgBorderRadius: 3,
  }))
  return { nodes, edges }
}

// ── App ────────────────────────────────────────────────────────────────────

function AppInner() {
  // Flow state
  const [nodes, setNodes, onNodesChange] = useNodesState<ActionNodeData>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])

  // UI state
  const [selectedNode, setSelectedNode] = useState<Node<ActionNodeData> | null>(null)
  const [wfName, setWfName]             = useState('未命名工作流')
  const [wfId, setWfId]                 = useState(() => `wf_${Date.now()}`)
  const [lightMode, setLightMode]       = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Execution state
  const [running, setRunning]             = useState(false)
  const [nodeStatuses, setNodeStatuses]   = useState<Record<string, NodeResult>>({})
  const [wsStatus, setWsStatus]           = useState<'connected' | 'disconnected' | 'connecting'>('connecting')
  const [execMsg, setExecMsg]             = useState('')
  const [workflowListRefresh, setWorkflowListRefresh] = useState(0)

  // Refs
  const wsRef       = useRef<WebSocket | null>(null)
  const pollRef     = useRef<ReturnType<typeof setInterval> | null>(null)

  // ── Node types (memoized — must not change reference) ──
  const nodeTypes: NodeTypes = useMemo(() => ({ actionNode: ActionNode }), [])

  // ── Embed status into node.data ──
  useEffect(() => {
    setNodes(nds => nds.map(n => ({
      ...n,
      data: { ...n.data, status: nodeStatuses[n.id]?.status ?? null },
    })))
  }, [nodeStatuses, setNodes])

  // ── WebSocket connection ──
  useEffect(() => {
    let retryTimer: ReturnType<typeof setTimeout>

    function connect() {
      setWsStatus('connecting')
      const ws = new WebSocket(WS_URL)
      wsRef.current = ws

      ws.onopen = () => setWsStatus('connected')

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data)
          if (msg.type === 'node_result') {
            setNodeStatuses(prev => ({ ...prev, [msg.node_id]: msg }))
          } else if (msg.type === 'execution_done') {
            setRunning(false)
            stopPoll()
            const statusText = msg.status === 'success' ? '執行完成' : '執行失敗'
            setExecMsg(`${statusText} (${msg.execution_id})`)
            setTimeout(() => setExecMsg(''), 5000)
          }
        } catch { /* ignore */ }
      }

      ws.onclose = () => {
        setWsStatus('disconnected')
        retryTimer = setTimeout(connect, 3000)
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connect()

    return () => {
      clearTimeout(retryTimer)
      wsRef.current?.close()
    }
  }, [])

  // ── Polling during execution ──
  function startPoll() {
    if (pollRef.current) return
    pollRef.current = setInterval(async () => {
      try {
        const res  = await fetch(`${API}/execution/current`)
        const data = await res.json()
        if (data.results) {
          setNodeStatuses(data.results)
        }
        if (!data.running) {
          stopPoll()
          setRunning(false)
        }
      } catch { /* ignore */ }
    }, 300)
  }

  function stopPoll() {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }

  // ── Edge connection ──
  const onConnect = useCallback((connection: Connection) => {
    setEdges(eds => addEdge({
      ...connection,
      type:  'smoothstep',
      data:  { condition: null },
      style: { stroke: 'rgba(200,169,110,0.5)' },
      labelStyle:          { fill: '#c8a96e', fontSize: 10 },
      labelBgStyle:        { fill: 'rgba(5,13,26,0.85)' },
      labelBgPadding:      [4, 2],
      labelBgBorderRadius: 3,
    }, eds))
  }, [setEdges])

  // ── Node click ──
  const onNodeClick = useCallback((_evt: React.MouseEvent, node: Node<ActionNodeData>) => {
    setSelectedNode(node)
  }, [])

  // ── Drop from action library ──
  const onDropNode = useCallback((
    actionData: { action: string; label: string; defaultParams: Record<string, unknown> },
    position: { x: number; y: number },
  ) => {
    const newNode: Node<ActionNodeData> = {
      id:       `node_${Date.now()}`,
      type:     'actionNode',
      position,
      data: {
        action: actionData.action,
        label:  actionData.label,
        params: actionData.defaultParams,
      },
    }
    setNodes(nds => [...nds, newNode])
  }, [setNodes])

  // ── Add node via toolbar button ──
  function addDefaultNode() {
    const newNode: Node<ActionNodeData> = {
      id:       `node_${Date.now()}`,
      type:     'actionNode',
      position: { x: 300 + Math.random() * 60 - 30, y: 200 + Math.random() * 60 - 30 },
      data:     { action: 'log', label: '記錄訊息', params: { message: 'Hello' } },
    }
    setNodes(nds => [...nds, newNode])
  }

  // ── Update node data from PropertyPanel ──
  const onUpdateNode = useCallback((nodeId: string, data: Partial<ActionNodeData>) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, ...data } } : n))
    setSelectedNode(prev => prev && prev.id === nodeId ? { ...prev, data: { ...prev.data, ...data } } : prev)
  }, [setNodes])

  // ── Update edge condition ──
  const onUpdateEdgeCondition = useCallback((edgeId: string, condition: string) => {
    setEdges(eds => eds.map(e => {
      if (e.id !== edgeId) return e
      return {
        ...e,
        data:  { condition: condition || null },
        label: condition || undefined,
      }
    }))
  }, [setEdges])

  // ── Load workflow from list ──
  async function loadWorkflow(wfId: string) {
    try {
      const res  = await fetch(`${API}/workflows/${wfId}`)
      const data = await res.json()
      if (data.error) return
      const { nodes: n, edges: e } = workflowToCanvas(data)
      setNodes(n)
      setEdges(e)
      setWfName(data.name)
      setWfId(data.id)
      setSelectedNode(null)
      setNodeStatuses({})
    } catch { /* ignore */ }
  }

  // ── Save workflow ──
  async function saveWorkflow() {
    const wf = canvasToWorkflow(nodes, edges, wfName, wfId)
    try {
      await fetch(`${API}/workflows`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(wf),
      })
      setWorkflowListRefresh(n => n + 1)
      setExecMsg('已儲存')
      setTimeout(() => setExecMsg(''), 2000)
    } catch {
      setExecMsg('儲存失敗')
    }
  }

  // ── Execute workflow ──
  async function executeWorkflow() {
    if (running) {
      await fetch(`${API}/stop`, { method: 'POST' })
      return
    }
    if (nodes.length === 0) {
      setExecMsg('畫布上沒有節點')
      setTimeout(() => setExecMsg(''), 3000)
      return
    }
    setNodeStatuses({})
    const wf = canvasToWorkflow(nodes, edges, wfName, wfId)
    try {
      const res  = await fetch(`${API}/execute`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(wf),
      })
      const data = await res.json()
      if (data.error) {
        setExecMsg(`錯誤：${data.error}`)
        return
      }
      setRunning(true)
      setExecMsg('執行中…')
      startPoll()
    } catch {
      setExecMsg('連線失敗')
    }
  }

  // ── Clear canvas ──
  function clearCanvas() {
    setNodes([])
    setEdges([])
    setSelectedNode(null)
    setNodeStatuses({})
    setWfId(`wf_${Date.now()}`)
    setWfName('未命名工作流')
    setExecMsg('')
  }

  return (
    <div className={`app-root${lightMode ? ' light' : ''}`}>
      {/* ── Top toolbar ── */}
      <div className="app-topbar">
        {/* Left: icon + title */}
        <div className="app-topbar-left">
          <span className="app-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="3" width="6" height="6" rx="1" />
              <rect x="16" y="3" width="6" height="6" rx="1" />
              <rect x="9" y="15" width="6" height="6" rx="1" />
              <path d="M5 9v3a1 1 0 001 1h12a1 1 0 001-1V9" />
              <line x1="12" y1="13" x2="12" y2="15" />
            </svg>
          </span>
          <input
            className="app-wf-name-input"
            value={wfName}
            onChange={e => setWfName(e.target.value)}
            placeholder="工作流名稱"
          />
        </div>

        {/* Center: exec message */}
        {execMsg && <div className="app-exec-msg">{execMsg}</div>}

        {/* Right: controls */}
        <div className="app-topbar-right">
          {/* Add node */}
          <button className="app-ctrl-btn" onClick={addDefaultNode} title="新增節點">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>

          {/* Save */}
          <button className="app-ctrl-btn" onClick={saveWorkflow} title="儲存工作流">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" />
              <polyline points="17 21 17 13 7 13 7 21" />
              <polyline points="7 3 7 8 15 8" />
            </svg>
          </button>

          {/* Clear */}
          <button className="app-ctrl-btn" onClick={clearCanvas} title="清空畫布">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2" />
            </svg>
          </button>

          {/* Execute / Stop */}
          <button
            className={`app-exec-btn${running ? ' app-exec-btn--stop' : ''}`}
            onClick={executeWorkflow}
          >
            {running ? (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                  <rect x="6" y="6" width="4" height="12" rx="1" />
                  <rect x="14" y="6" width="4" height="12" rx="1" />
                </svg>
                停止
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                執行
              </>
            )}
          </button>

          {/* WS status dot */}
          <div
            className={`app-ws-dot app-ws-dot--${wsStatus}`}
            title={`WebSocket: ${wsStatus}`}
          />

          {/* Light/dark toggle */}
          <button className="app-ctrl-btn" onClick={() => setLightMode(m => !m)} title="切換主題">
            {lightMode ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* ── Main layout ── */}
      <div className="app-main">
        {/* Left sidebar */}
        <div className={`app-sidebar${sidebarCollapsed ? ' app-sidebar--collapsed' : ''}`}>
          <button
            className="app-sidebar-toggle"
            onClick={() => setSidebarCollapsed(c => !c)}
            title={sidebarCollapsed ? '展開側欄' : '收折側欄'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {sidebarCollapsed ? (
                <polyline points="9 18 15 12 9 6" />
              ) : (
                <polyline points="15 18 9 12 15 6" />
              )}
            </svg>
          </button>

          {!sidebarCollapsed && (
            <div className="app-sidebar-content">
              <ActionLibrary />
              <WorkflowList onLoad={loadWorkflow} refreshTrigger={workflowListRefresh} />
            </div>
          )}
        </div>

        {/* Canvas */}
        <FlowCanvas
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          nodeTypes={nodeTypes}
          onDropNode={onDropNode}
        />

        {/* Right property panel */}
        {selectedNode && (
          <PropertyPanel
            node={selectedNode}
            edges={edges}
            onUpdateNode={onUpdateNode}
            onUpdateEdgeCondition={onUpdateEdgeCondition}
            onClose={() => setSelectedNode(null)}
          />
        )}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <ReactFlowProvider>
      <AppInner />
    </ReactFlowProvider>
  )
}
