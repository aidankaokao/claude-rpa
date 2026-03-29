import { useState, useEffect, useRef, useCallback } from 'react'
import MacroList from './MacroList'
import RecorderPanel from './RecorderPanel'
import './App.css'

/* ── 型別 ── */

export interface MacroMeta {
  id: string; name: string; duration: number
  event_count: number; platform: string; created_at: string
}

export interface InputEvent {
  type: string; timestamp: number
  key?: string; x?: number; y?: number
  button?: string; pressed?: boolean; dx?: number; dy?: number
}

export type WsMsg =
  | { type: 'status';       recording: boolean; playing: boolean; pending_count?: number }
  | { type: 'record_event'; event: InputEvent }
  | { type: 'play_progress';index: number; total: number }
  | { type: 'play_done' }
  | { type: 'saved';        id: string; name: string }
  | { type: 'error';        message: string }

const WS_URL = 'ws://localhost:8002/ws/recorder'
const API    = 'http://localhost:8002'

export default function App() {
  /* ── 狀態 ── */
  const [connected,    setConnected]    = useState(false)
  const [recording,    setRecording]    = useState(false)
  const [playing,      setPlaying]      = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [liveEvents,   setLiveEvents]   = useState<InputEvent[]>([])
  const [playProgress, setPlayProgress] = useState<{index:number;total:number}|null>(null)
  const [macros,       setMacros]       = useState<MacroMeta[]>([])
  const [selectedId,   setSelectedId]   = useState<string|null>(null)
  const [error,        setError]        = useState('')

  const wsRef      = useRef<WebSocket|null>(null)
  const reconnTimer = useRef<ReturnType<typeof setTimeout>>()

  /* ── 巨集清單載入 ── */
  const loadMacros = useCallback(async () => {
    try {
      const res = await fetch(`${API}/macros`)
      setMacros(await res.json())
    } catch { /* 後端尚未就緒 */ }
  }, [])

  /* ── WebSocket ── */
  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return
    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => { setConnected(true); loadMacros() }

    ws.onmessage = (e) => {
      const msg: WsMsg = JSON.parse(e.data)
      if (msg.type === 'status') {
        setRecording(msg.recording)
        setPlaying(msg.playing)
        if (!msg.recording) {
          setPendingCount(msg.pending_count ?? 0)
          if (!msg.playing) setPlayProgress(null)
        }
        if (msg.recording) { setLiveEvents([]); setPendingCount(0) }
      } else if (msg.type === 'record_event') {
        setLiveEvents(prev => [...prev.slice(-299), msg.event])
      } else if (msg.type === 'play_progress') {
        setPlayProgress({ index: msg.index, total: msg.total })
      } else if (msg.type === 'play_done') {
        setPlayProgress(null); setPlaying(false); loadMacros()
      } else if (msg.type === 'saved') {
        setPendingCount(0); loadMacros()
      } else if (msg.type === 'error') {
        setError(msg.message); setPlaying(false)
      }
    }

    ws.onclose = () => {
      setConnected(false); setRecording(false); setPlaying(false)
      reconnTimer.current = setTimeout(connect, 3000)
    }
    ws.onerror = () => ws.close()
  }, [loadMacros])

  useEffect(() => {
    connect()
    return () => { clearTimeout(reconnTimer.current); wsRef.current?.close() }
  }, [connect])

  /* ── 指令 ── */
  const send = (data: object) => wsRef.current?.readyState === WebSocket.OPEN &&
    wsRef.current.send(JSON.stringify(data))

  const startRecord  = () => { setLiveEvents([]); setError(''); send({ command: 'start_record' }) }
  const stopRecord   = () => send({ command: 'stop_record' })
  const saveRecord   = (name: string) => send({ command: 'save_record', name })
  const playMacro    = (id: string, speed: number) => {
    setError(''); setSelectedId(id); send({ command: 'play', macro_id: id, speed })
  }
  const stopPlay     = () => send({ command: 'stop_play' })
  const deleteMacro  = async (id: string) => {
    await fetch(`${API}/macros/${id}`, { method: 'DELETE' })
    if (selectedId === id) setSelectedId(null)
    loadMacros()
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh' }}>
      {/* Topbar */}
      <header style={{
        height:56, display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'0 24px', background:'var(--bg-surface)',
        borderBottom:'1px solid var(--gold-border)', flexShrink:0,
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>
          </svg>
          <span style={{ fontSize:16, fontWeight:600 }}>RPA 巨集錄製器</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <span style={{
            width:8, height:8, borderRadius:'50%',
            background: connected ? 'var(--green)' : 'var(--red)',
            boxShadow: connected ? '0 0 6px var(--green)' : 'none',
            display:'inline-block',
          }}/>
          <span style={{ fontSize:12, color:'var(--text-dim)' }}>
            {connected ? '已連線' : '未連線'}
          </span>
          <span style={{
            fontFamily:'DM Mono,monospace', fontSize:12, padding:'3px 10px',
            borderRadius:20, background:'var(--gold-dim)',
            color:'var(--gold)', border:'1px solid var(--gold-border)',
          }}>Case 2</span>
        </div>
      </header>

      {/* Body */}
      <div style={{ display:'flex', flex:1, overflow:'hidden' }}>
        <MacroList
          macros={macros}
          selectedId={selectedId}
          playing={playing}
          onSelect={setSelectedId}
          onPlay={playMacro}
          onDelete={deleteMacro}
        />
        <RecorderPanel
          connected={connected}
          recording={recording}
          playing={playing}
          pendingCount={pendingCount}
          liveEvents={liveEvents}
          playProgress={playProgress}
          error={error}
          selectedMacro={macros.find(m => m.id === selectedId) ?? null}
          onStartRecord={startRecord}
          onStopRecord={stopRecord}
          onSaveRecord={saveRecord}
          onStopPlay={stopPlay}
        />
      </div>
    </div>
  )
}
