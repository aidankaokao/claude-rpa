import { useState, useEffect, useRef, useCallback } from 'react'
import ScriptEditor from './ScriptEditor'
import StepTracker  from './StepTracker'
import ErrorLog     from './ErrorLog'
import './App.css'

export type StepStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped'

export interface AutomationStep {
  id:     string
  type:   string
  label:  string
  params: Record<string, string | number>
}

export interface StepResult {
  step_id:    string
  status:     StepStatus
  message:    string
  screenshot: string | null
  elapsed_ms: number
}

let _idCounter = 1
export const newId = () => `step_${_idCounter++}`

export default function App() {
  const [steps,     setSteps]     = useState<AutomationStep[]>([])
  const [results,   setResults]   = useState<Record<string, StepResult>>({})
  const [running,   setRunning]   = useState(false)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)

  // ── WebSocket ──
  useEffect(() => {
    let ws: WebSocket
    const connect = () => {
      ws = new WebSocket('ws://localhost:8006/ws/execution')
      ws.onopen    = () => setConnected(true)
      ws.onclose   = () => { setConnected(false); setTimeout(connect, 2000) }
      ws.onmessage = (e) => {
        const msg: { type: string } & StepResult = JSON.parse(e.data)
        if (msg.type === 'step_result') {
          setResults(prev => ({ ...prev, [msg.step_id]: msg }))
          // 所有步驟都有結果時，停止 running 狀態
          if (msg.status === 'success' || msg.status === 'failed' || msg.status === 'skipped') {
            setRunning(prev => {
              // 判斷是否還有步驟在 running/pending
              return false
            })
          }
        }
      }
      wsRef.current = ws
    }
    connect()
    return () => ws?.close()
  }, [])

  // 當結果更新時，判斷是否執行完畢
  useEffect(() => {
    if (!running || steps.length === 0) return
    const allDone = steps.every(s => {
      const r = results[s.id]
      return r && r.status !== 'pending' && r.status !== 'running'
    })
    if (allDone) setRunning(false)
  }, [results, running, steps])

  // ── 執行 ──
  const handleRun = useCallback(async () => {
    if (steps.length === 0) return
    // 清空上次結果
    setResults({})
    setRunning(true)
    await fetch('http://localhost:8006/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ steps }),
    })
  }, [steps])

  const handleStop = useCallback(async () => {
    await fetch('http://localhost:8006/stop', { method: 'POST' })
    setRunning(false)
  }, [])

  const errors = steps.filter(s => results[s.id]?.status === 'failed')

  return (
    <div className="da-root">
      <div className="da-topbar">
        <div className="da-topbar-left">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2"/>
            <path d="M8 21h8M12 17v4"/>
            <path d="M9 8l3 3-3 3" fill="none"/>
          </svg>
          <span>桌面應用自動化</span>
        </div>
        <div className="da-topbar-right">
          {running
            ? <button className="da-stop-btn" onClick={handleStop}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>
                停止
              </button>
            : <button className="da-run-btn" onClick={handleRun} disabled={steps.length === 0}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg>
                執行
              </button>
          }
          <span className={`da-ws-dot ${connected ? 'ok' : 'err'}`} title={connected ? '已連線' : '未連線'} />
        </div>
      </div>

      <div className="da-body">
        <div className="da-left">
          <ScriptEditor steps={steps} onChange={setSteps} running={running} />
        </div>
        <div className="da-right">
          <div className="da-right-top">
            <StepTracker steps={steps} results={results} />
          </div>
          <div className="da-right-bot">
            <ErrorLog errors={errors} results={results} />
          </div>
        </div>
      </div>
    </div>
  )
}
