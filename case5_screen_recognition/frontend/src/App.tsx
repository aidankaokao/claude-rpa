import { useState, useEffect, useRef, useCallback } from 'react'
import ScreenPreview from './ScreenPreview'
import MatchOverlay from './MatchOverlay'
import TemplatePanel from './TemplatePanel'
import OCRPanel from './OCRPanel'
import './App.css'

export interface MatchResult {
  x: number; y: number; width: number; height: number; confidence: number
}
export interface OCRResult {
  text: string; confidence: number; x: number; y: number; width: number; height: number
}
export interface TemplateInfo {
  name: string; width: number; height: number; preview: string
}

type Mode = 'live' | 'match' | 'ocr'

export default function App() {
  const [liveFrame,  setLiveFrame]  = useState<string | null>(null)
  const [annotated,  setAnnotated]  = useState<string | null>(null)
  const [mode,       setMode]       = useState<Mode>('live')
  const [matches,    setMatches]    = useState<MatchResult[]>([])
  const [ocrResults, setOcrResults] = useState<OCRResult[]>([])
  const [ocrText,    setOcrText]    = useState('')
  const [loading,    setLoading]    = useState(false)
  const [connected,  setConnected]  = useState(false)
  const wsRef = useRef<WebSocket | null>(null)

  // ── WebSocket 即時預覽 ──
  useEffect(() => {
    let ws: WebSocket
    const connect = () => {
      ws = new WebSocket('ws://localhost:8005/ws/preview')
      ws.onopen    = () => setConnected(true)
      ws.onclose   = () => { setConnected(false); setTimeout(connect, 2000) }
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data)
        if (msg.type === 'frame') setLiveFrame(msg.data)
      }
      wsRef.current = ws
    }
    connect()
    return () => ws?.close()
  }, [])

  const displayFrame = mode === 'live' ? liveFrame : annotated

  // ── 模板匹配 ──
  const handleMatch = useCallback(async (templateName: string, threshold: number) => {
    setLoading(true)
    try {
      const res  = await fetch('http://localhost:8005/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template_name: templateName, threshold }),
      })
      const data = await res.json()
      if (data.error) { alert(data.error); return }
      setAnnotated(data.screenshot)
      setMatches(data.matches)
      setMode('match')
    } finally {
      setLoading(false)
    }
  }, [])

  // ── OCR ──
  const handleOCR = useCallback(async (lang: string) => {
    setLoading(true)
    try {
      const res  = await fetch('http://localhost:8005/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang }),
      })
      const data = await res.json()
      setAnnotated(data.screenshot)
      setOcrResults(data.results)
      setOcrText(data.text)
      setMode('ocr')
    } finally {
      setLoading(false)
    }
  }, [])

  const backToLive = () => { setMode('live'); setMatches([]); setOcrResults([]) }

  return (
    <div className="sr-root">
      <div className="sr-topbar">
        <div className="sr-topbar-left">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
          </svg>
          <span>螢幕辨識引擎</span>
        </div>
        <div className="sr-topbar-right">
          {mode !== 'live' && (
            <button className="sr-live-btn" onClick={backToLive}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>
              </svg>
              即時預覽
            </button>
          )}
          <span className={`sr-ws-dot ${connected ? 'ok' : 'err'}`} title={connected ? '已連線' : '未連線'} />
        </div>
      </div>

      <div className="sr-body">
        {/* 主畫面 */}
        <div className="sr-main">
          <ScreenPreview screenshot={displayFrame} mode={mode} loading={loading} />
          {mode === 'match' && <MatchOverlay matches={matches} />}
        </div>

        {/* 右側工具列 */}
        <div className="sr-sidebar">
          <TemplatePanel onMatch={handleMatch} loading={loading} />
          <OCRPanel onOCR={handleOCR} results={ocrResults} text={ocrText} loading={loading} />
        </div>
      </div>
    </div>
  )
}
