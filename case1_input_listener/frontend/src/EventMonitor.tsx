import { useState, useEffect, useRef, useCallback } from 'react'
import './EventMonitor.css'

/* ── 型別定義 ── */

interface InputEvent {
  type: 'key_press' | 'key_release' | 'mouse_move' | 'mouse_click' | 'mouse_scroll'
  timestamp: number
  key?: string
  x?: number
  y?: number
  button?: string
  pressed?: boolean
  dx?: number
  dy?: number
}

type FilterType = 'all' | 'keyboard' | 'mouse'

/* ── SVG 圖示 ── */

const KeyboardIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M8 16h8" />
  </svg>
)

const MouseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="3" width="12" height="18" rx="6" />
    <path d="M12 3v6" />
  </svg>
)

const MoveIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 9l-3 3 3 3" />
    <path d="M9 5l3-3 3 3" />
    <path d="M15 19l-3 3-3-3" />
    <path d="M19 9l3 3-3 3" />
    <path d="M2 12h20" />
    <path d="M12 2v20" />
  </svg>
)

const ScrollIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14" />
    <path d="M8 9l4-4 4 4" />
    <path d="M8 15l4 4 4-4" />
  </svg>
)

/* ── 工具函式 ── */

function eventIcon(type: InputEvent['type']) {
  switch (type) {
    case 'key_press':
    case 'key_release':
      return <KeyboardIcon />
    case 'mouse_click':
      return <MouseIcon />
    case 'mouse_move':
      return <MoveIcon />
    case 'mouse_scroll':
      return <ScrollIcon />
  }
}

function eventColor(type: InputEvent['type']): string {
  switch (type) {
    case 'key_press':     return 'var(--green)'
    case 'key_release':   return 'var(--text-dim)'
    case 'mouse_click':   return 'var(--blue)'
    case 'mouse_move':    return 'var(--purple)'
    case 'mouse_scroll':  return 'var(--orange)'
  }
}

function eventLabel(type: InputEvent['type']): string {
  switch (type) {
    case 'key_press':     return 'KEY ↓'
    case 'key_release':   return 'KEY ↑'
    case 'mouse_click':   return 'CLICK'
    case 'mouse_move':    return 'MOVE'
    case 'mouse_scroll':  return 'SCROLL'
  }
}

function eventDetail(e: InputEvent): string {
  switch (e.type) {
    case 'key_press':
    case 'key_release':
      return e.key ?? ''
    case 'mouse_click':
      return `(${e.x}, ${e.y}) ${e.button} ${e.pressed ? '按下' : '放開'}`
    case 'mouse_move':
      return `(${e.x}, ${e.y})`
    case 'mouse_scroll':
      return `(${e.x}, ${e.y}) Δ(${e.dx}, ${e.dy})`
  }
}

function isKeyboard(type: string): boolean {
  return type === 'key_press' || type === 'key_release'
}

/* ── 元件 ── */

const WS_URL = 'ws://localhost:8001/ws/events'
const MAX_EVENTS = 500

export default function EventMonitor() {
  const [events, setEvents] = useState<InputEvent[]>([])
  const [listening, setListening] = useState(false)
  const [connected, setConnected] = useState(false)
  const [filter, setFilter] = useState<FilterType>('all')
  const wsRef = useRef<WebSocket | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const autoScrollRef = useRef(true)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>()

  // ── WebSocket 連線 ──

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      // 查詢目前監聽狀態
      ws.send(JSON.stringify({ command: 'ping' }))
    }

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data)
      if (data.type === 'status' || data.type === 'pong') {
        setListening(data.listening)
        return
      }
      // 輸入事件
      setEvents(prev => {
        const next = [...prev, data as InputEvent]
        return next.length > MAX_EVENTS ? next.slice(-MAX_EVENTS) : next
      })
    }

    ws.onclose = () => {
      setConnected(false)
      setListening(false)
      // 自動重連（3 秒後）
      reconnectTimer.current = setTimeout(connect, 3000)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [connect])

  // ── 自動捲動 ──

  useEffect(() => {
    if (autoScrollRef.current && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [events])

  const handleScroll = () => {
    if (!listRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = listRef.current
    autoScrollRef.current = scrollHeight - scrollTop - clientHeight < 60
  }

  // ── 控制指令 ──

  const sendCommand = (command: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ command }))
    }
  }

  // ── 篩選 ──

  const filtered = filter === 'all'
    ? events
    : filter === 'keyboard'
      ? events.filter(e => isKeyboard(e.type))
      : events.filter(e => !isKeyboard(e.type))

  // ── 計數 ──

  const keyCount = events.filter(e => isKeyboard(e.type)).length
  const mouseCount = events.length - keyCount

  return (
    <div className="em-container">
      {/* 控制列 */}
      <div className="em-controls">
        <div className="em-controls-left">
          {/* 連線狀態 */}
          <span className={`em-status-dot ${connected ? 'em-status-on' : 'em-status-off'}`} />
          <span className="em-status-text">
            {connected ? (listening ? '監聽中' : '已連線') : '未連線'}
          </span>

          {/* Start / Stop */}
          <button
            className="em-btn em-btn-start"
            onClick={() => sendCommand('start')}
            disabled={!connected || listening}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none">
              <polygon points="5,3 19,12 5,21" />
            </svg>
            Start
          </button>
          <button
            className="em-btn em-btn-stop"
            onClick={() => sendCommand('stop')}
            disabled={!connected || !listening}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none">
              <rect x="4" y="4" width="16" height="16" rx="2" />
            </svg>
            Stop
          </button>
          <button
            className="em-btn"
            onClick={() => setEvents([])}
          >
            Clear
          </button>
        </div>

        <div className="em-controls-right">
          {/* 計數 */}
          <span className="em-count">
            <KeyboardIcon /> {keyCount}
          </span>
          <span className="em-count">
            <MouseIcon /> {mouseCount}
          </span>

          {/* 篩選 */}
          <div className="em-filter-group">
            {(['all', 'keyboard', 'mouse'] as FilterType[]).map(f => (
              <button
                key={f}
                className={`em-filter-btn ${filter === f ? 'em-filter-active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? '全部' : f === 'keyboard' ? '鍵盤' : '滑鼠'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 事件流 */}
      <div className="em-event-list" ref={listRef} onScroll={handleScroll}>
        {filtered.length === 0 ? (
          <div className="em-empty">
            {connected
              ? (listening ? '等待事件中...' : '點擊 Start 開始監聽')
              : '正在連線到後端...'
            }
          </div>
        ) : (
          filtered.map((evt, i) => (
            <div
              key={i}
              className="em-event-row"
              style={{ animationDelay: `${Math.min(i * 0.02, 0.3)}s` }}
            >
              <span className="em-event-icon" style={{ color: eventColor(evt.type) }}>
                {eventIcon(evt.type)}
              </span>
              <span className="em-event-label" style={{ color: eventColor(evt.type) }}>
                {eventLabel(evt.type)}
              </span>
              <span className="em-event-detail">
                {eventDetail(evt)}
              </span>
              <span className="em-event-time">
                {evt.timestamp.toFixed(3)}s
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
