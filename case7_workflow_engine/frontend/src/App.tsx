import { useState, useEffect, useRef, useCallback } from 'react'
import JsonEditor       from './JsonEditor'
import ExecutionMonitor from './ExecutionMonitor'
import VarInspector     from './VarInspector'
import HistoryList      from './HistoryList'
import './App.css'

export interface NodeResult {
  node_id:    string
  status:     'pending' | 'running' | 'success' | 'failed' | 'skipped'
  output:     Record<string, unknown>
  message:    string
  elapsed_ms: number
}

export interface WorkflowDef {
  id:        string
  name:      string
  nodes:     NodeDef[]
  edges:     EdgeDef[]
  variables: Record<string, unknown>
}

export interface NodeDef  { id: string; action: string; params: Record<string, unknown>; label: string }
export interface EdgeDef  { from_node: string; to_node: string; condition?: string }

export default function App() {
  const [wfJson,      setWfJson]      = useState('')
  const [nodeResults, setNodeResults] = useState<Record<string, NodeResult>>({})
  const [variables,   setVariables]   = useState<Record<string, unknown>>({})
  const [running,     setRunning]     = useState(false)
  const [connected,   setConnected]   = useState(false)
  const [execDone,    setExecDone]    = useState<string | null>(null)
  const [savedList,   setSavedList]   = useState<{ id: string; name: string }[]>([])
  const historyRef = useRef<{ refresh: () => void } | null>(null)

  // ── WebSocket（加入 alive flag 防止 StrictMode 雙重連線互相干擾）──
  useEffect(() => {
    let ws: WebSocket
    let alive = true   // cleanup 時設為 false，阻止 onclose 觸發新連線

    const connect = () => {
      ws = new WebSocket('ws://localhost:8007/ws/execution')
      ws.onopen  = () => { if (alive) setConnected(true) }
      ws.onclose = () => {
        if (!alive) return
        setConnected(false)
        setTimeout(connect, 2000)
      }
      ws.onmessage = (e) => {
        if (!alive) return
        const msg = JSON.parse(e.data)
        if (msg.type === 'node_result') {
          setNodeResults(prev => ({ ...prev, [msg.node_id]: msg as NodeResult }))
        }
        if (msg.type === 'execution_done') {
          setRunning(false)
          setVariables(msg.variables ?? {})
          setExecDone(msg.status)
          historyRef.current?.refresh()
        }
      }
    }
    connect()
    return () => { alive = false; ws?.close() }
  }, [])

  // ── 工作流清單 ──
  const fetchList = useCallback(async () => {
    const res  = await fetch('http://localhost:8007/workflows')
    const data = await res.json()
    setSavedList(data.workflows ?? [])
  }, [])

  useEffect(() => { fetchList() }, [fetchList])

  // ── 載入工作流 ──
  const loadWorkflow = async (id: string) => {
    const res  = await fetch(`http://localhost:8007/workflows/${id}`)
    const data = await res.json()
    setWfJson(JSON.stringify(data, null, 2))
    setNodeResults({})
    setVariables(data.variables ?? {})
    setExecDone(null)
  }

  // ── 執行 ──
  const handleRun = useCallback(async () => {
    let wf: WorkflowDef
    try { wf = JSON.parse(wfJson) } catch { alert('JSON 格式錯誤'); return }
    setNodeResults({})
    setVariables(wf.variables ?? {})
    setExecDone(null)
    setRunning(true)
    const res = await fetch('http://localhost:8007/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: wfJson,
    })
    // 如果後端回傳錯誤（例如已在執行），立即還原 running 狀態
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      alert(err.error ?? '執行失敗')
      setRunning(false)
    }
  }, [wfJson])

  // ── 執行中 polling：即時節點狀態 + 完成偵測 ──
  useEffect(() => {
    if (!running) return
    const id = setInterval(async () => {
      try {
        // 即時節點狀態（每 300ms）
        const res  = await fetch('http://localhost:8007/execution/current')
        const data = await res.json()
        if (data.results && Object.keys(data.results).length > 0) {
          setNodeResults(data.results)
        }
        // 如果後端已完成但前端還沒收到 WS done，補抓最終結果
        if (!data.running) {
          const res2  = await fetch('http://localhost:8007/executions')
          const data2 = await res2.json()
          const latest = (data2.executions ?? [])[0]
          if (latest && latest.status !== 'running') {
            const finalMap: Record<string, NodeResult> = {}
            for (const r of latest.node_results ?? []) finalMap[r.node_id] = r as NodeResult
            setNodeResults(finalMap)
            setVariables(latest.variables ?? {})
            setExecDone(latest.status)
            setRunning(false)
            historyRef.current?.refresh()
          }
        }
      } catch { /* ignore */ }
    }, 300)
    return () => clearInterval(id)
  }, [running])

  const handleStop = async () => {
    await fetch('http://localhost:8007/stop', { method: 'POST' })
    setRunning(false)
  }

  const handleSave = async () => {
    let wf: WorkflowDef
    try { wf = JSON.parse(wfJson) } catch { alert('JSON 格式錯誤'); return }
    await fetch('http://localhost:8007/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: wfJson,
    })
    await fetchList()
    alert(`已儲存：${wf.name}`)
  }

  // ── 變數手動修改：同步回 wfJson 的 variables 欄位 ──
  const handleVarChange = useCallback((newVars: Record<string, unknown>) => {
    setVariables(newVars)
    try {
      const wf = JSON.parse(wfJson)
      wf.variables = newVars
      setWfJson(JSON.stringify(wf, null, 2))
    } catch { /* JSON 尚未完整，只更新 state */ }
  }, [wfJson])

  let parsedWf: WorkflowDef | null = null
  try { parsedWf = JSON.parse(wfJson) } catch { /* ignore */ }

  return (
    <div className="we-root">
      <div className="we-topbar">
        <div className="we-topbar-left">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/>
            <line x1="12" y1="7" x2="5" y2="17"/><line x1="12" y1="7" x2="19" y2="17"/>
          </svg>
          <span>工作流執行引擎</span>
        </div>
        <div className="we-topbar-center">
          {savedList.map(w => (
            <button key={w.id} className="we-wf-btn" onClick={() => loadWorkflow(w.id)}>
              {w.name}
            </button>
          ))}
        </div>
        <div className="we-topbar-right">
          <button className="we-save-btn" onClick={handleSave} disabled={!parsedWf || running}>儲存</button>
          {running
            ? <button className="we-stop-btn" onClick={handleStop}>停止</button>
            : <button className="we-run-btn" onClick={handleRun} disabled={!parsedWf}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg>
                執行
              </button>
          }
          {execDone && (
            <span className={`we-exec-badge ${execDone}`}>
              {execDone === 'success' ? '✓ 成功' : '✕ 失敗'}
            </span>
          )}
          <span className={`we-ws-dot ${connected ? 'ok' : 'err'}`} title={connected ? 'WS 已連線' : 'WS 未連線'} />
        </div>
      </div>

      <div className="we-body">
        <div className="we-left">
          <JsonEditor value={wfJson} onChange={setWfJson} />
        </div>
        <div className="we-center">
          <ExecutionMonitor wf={parsedWf} results={nodeResults} />
        </div>
        <div className="we-right">
          <VarInspector variables={variables} running={running} onChange={handleVarChange} />
          <HistoryList ref={historyRef} onLoad={loadWorkflow} />
        </div>
      </div>
    </div>
  )
}
