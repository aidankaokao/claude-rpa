import { useState, useEffect, useRef, useCallback } from 'react'
import BrowserControl from './BrowserControl'
import ActionBuilder from './ActionBuilder'
import ScreenPreview from './ScreenPreview'
import './App.css'

export interface HistoryItem {
  id: number
  type: string
  params: string
  success: boolean
  error?: string
  duration_ms: number
  text?: string
}

export default function App() {
  const [running, setRunning]         = useState(false)
  const [currentUrl, setCurrentUrl]   = useState('')
  const [pageTitle, setPageTitle]     = useState('')
  const [screenshot, setScreenshot]   = useState<string | null>(null)
  const [history, setHistory]         = useState<HistoryItem[]>([])
  const [loading, setLoading]         = useState(false)
  const [lastError, setLastError]     = useState<string | null>(null)
  const [lastText, setLastText]       = useState<string | null>(null)
  const [connected, setConnected]     = useState(false)
  const wsRef   = useRef<WebSocket | null>(null)
  const idRef   = useRef(0)

  // ── WebSocket ──
  useEffect(() => {
    let ws: WebSocket
    const connect = () => {
      ws = new WebSocket('ws://localhost:8003/ws')
      ws.onopen    = () => setConnected(true)
      ws.onclose   = () => { setConnected(false); setTimeout(connect, 2000) }
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data)
        if (msg.type === 'status') {
          setRunning(!!msg.running)
          if (msg.current_url) setCurrentUrl(msg.current_url)
          if (msg.title)       setPageTitle(msg.title)
        } else if (msg.type === 'nav_change') {
          setCurrentUrl(msg.url)
          setPageTitle(msg.title)
        }
      }
      wsRef.current = ws
    }
    connect()
    return () => ws?.close()
  }, [])

  // ── 瀏覽器控制 ──
  const handleStart = async () => {
    setLoading(true)
    try {
      const res  = await fetch('http://localhost:8003/browser/start', { method: 'POST' })
      const data = await res.json()
      setRunning(!!data.running)
    } finally {
      setLoading(false)
    }
  }

  const handleStop = async () => {
    setLoading(true)
    try {
      await fetch('http://localhost:8003/browser/stop', { method: 'POST' })
      setRunning(false)
      setCurrentUrl('')
      setPageTitle('')
      setScreenshot(null)
    } finally {
      setLoading(false)
    }
  }

  // ── 動作執行 ──
  const handleExecute = useCallback(async (action: object, paramsLabel: string) => {
    setLoading(true)
    setLastError(null)
    setLastText(null)
    try {
      const res    = await fetch('http://localhost:8003/actions/execute', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(action),
      })
      const result = await res.json()

      if (result.screenshot) setScreenshot(result.screenshot)
      if (result.current_url) setCurrentUrl(result.current_url)
      if (result.title)       setPageTitle(result.title)
      if (!result.success)    setLastError(result.error ?? '執行失敗')
      if (result.text)        setLastText(result.text)

      setHistory(prev => [
        {
          id:          ++idRef.current,
          type:        result.action_type,
          params:      paramsLabel,
          success:     result.success,
          error:       result.error,
          duration_ms: result.duration_ms,
          text:        result.text,
        },
        ...prev,
      ].slice(0, 50))
    } catch (err) {
      setLastError(String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <div className="ba-root">
      {/* topbar */}
      <div className="ba-topbar">
        <div className="ba-topbar-left">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="2" y1="12" x2="22" y2="12"/>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
          </svg>
          <span>瀏覽器自動化控制</span>
        </div>
        <div className="ba-topbar-right">
          <span className={`ba-ws-dot ${connected ? 'ok' : 'err'}`} title={connected ? '已連線' : '未連線'} />
        </div>
      </div>

      {/* body */}
      <div className="ba-body">
        <div className="ba-sidebar">
          <BrowserControl
            running={running}
            url={currentUrl}
            title={pageTitle}
            loading={loading}
            onStart={handleStart}
            onStop={handleStop}
          />
          <ActionBuilder
            running={running}
            loading={loading}
            history={history}
            onExecute={handleExecute}
          />
        </div>
        <div className="ba-main">
          <ScreenPreview
            screenshot={screenshot}
            url={currentUrl}
            title={pageTitle}
            lastError={lastError}
            lastText={lastText}
            running={running}
          />
        </div>
      </div>
    </div>
  )
}
