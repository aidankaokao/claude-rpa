import { useState, useEffect, useRef } from 'react'
import RuleDesigner from './RuleDesigner'
import ProgressPanel from './ProgressPanel'
import DataPreview from './DataPreview'
import './App.css'

export interface ScrapeStatus {
  running:      boolean
  current_page: number
  total_rows:   number
  errors:       number
  current_url:  string
  done:         boolean
}

export interface ScrapeConfig {
  start_url:     string
  rules:         { field: string; selector: string; attribute?: string }[]
  next_selector: string
  max_pages:     number
  delay_ms:      number
}

const DEFAULT_STATUS: ScrapeStatus = {
  running: false, current_page: 0, total_rows: 0,
  errors: 0, current_url: '', done: false,
}

export default function App() {
  const [status, setStatus]       = useState<ScrapeStatus>(DEFAULT_STATUS)
  const [rows, setRows]           = useState<Record<string, string>[]>([])
  const [connected, setConnected] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)
  const wsRef = useRef<WebSocket | null>(null)

  // ── WebSocket ──
  useEffect(() => {
    let ws: WebSocket
    const connect = () => {
      ws = new WebSocket('ws://localhost:8004/ws')
      ws.onopen    = () => setConnected(true)
      ws.onclose   = () => { setConnected(false); setTimeout(connect, 2000) }
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data)
        if (msg.type === 'status') {
          setStatus(s => ({ ...s, ...msg }))
        } else if (msg.type === 'progress') {
          setStatus(s => ({
            ...s,
            running:      true,
            current_page: msg.page,
            total_rows:   msg.total_rows,
            current_url:  msg.current_url,
            errors:       msg.errors,
          }))
        } else if (msg.type === 'new_rows') {
          setRows(prev => [...prev, ...msg.rows])
        } else if (msg.type === 'done') {
          setStatus(s => ({ ...s, running: false, done: true, total_rows: msg.total_rows }))
        } else if (msg.type === 'error') {
          setLastError(msg.message)
          setStatus(s => ({ ...s, running: false }))
        }
      }
      wsRef.current = ws
    }
    connect()
    return () => ws?.close()
  }, [])

  // ── 控制 ──
  const handleStart = async (config: ScrapeConfig) => {
    setRows([])
    setLastError(null)
    setStatus(DEFAULT_STATUS)
    await fetch('http://localhost:8004/scrape/start', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(config),
    })
    setStatus(s => ({ ...s, running: true, done: false }))
  }

  const handleStop = async () => {
    await fetch('http://localhost:8004/scrape/stop', { method: 'POST' })
  }

  const handleExport = (format: 'csv' | 'json') => {
    window.open(`http://localhost:8004/scrape/export/${format}`, '_blank')
  }

  return (
    <div className="sc-root">
      <div className="sc-topbar">
        <div className="sc-topbar-left">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          <span>Web 資料擷取引擎</span>
        </div>
        <div className="sc-topbar-right">
          <span className={`sc-ws-dot ${connected ? 'ok' : 'err'}`} title={connected ? '已連線' : '未連線'} />
        </div>
      </div>

      <div className="sc-body">
        <div className="sc-sidebar">
          <RuleDesigner
            running={status.running}
            onStart={handleStart}
          />
          <ProgressPanel
            status={status}
            lastError={lastError}
            hasData={rows.length > 0}
            onStop={handleStop}
            onExport={handleExport}
          />
        </div>
        <div className="sc-main">
          <DataPreview rows={rows} />
        </div>
      </div>
    </div>
  )
}
