import { useState, useEffect, useRef } from 'react'
import type { InputEvent, MacroMeta } from './App'
import './RecorderPanel.css'

interface Props {
  connected:     boolean
  recording:     boolean
  playing:       boolean
  pendingCount:  number
  liveEvents:    InputEvent[]
  playProgress:  { index: number; total: number } | null
  error:         string
  selectedMacro: MacroMeta | null
  onStartRecord: () => void
  onStopRecord:  () => void
  onSaveRecord:  (name: string) => void
  onStopPlay:    () => void
}

function eventColor(type: string) {
  if (type.startsWith('key'))    return 'var(--green)'
  if (type === 'mouse_click')    return 'var(--blue)'
  if (type === 'mouse_move')     return 'var(--purple)'
  if (type === 'mouse_scroll')   return 'var(--orange)'
  return 'var(--text-dim)'
}

function eventLabel(type: string) {
  switch (type) {
    case 'key_press':    return 'KEY ↓'
    case 'key_release':  return 'KEY ↑'
    case 'mouse_click':  return 'CLICK'
    case 'mouse_move':   return 'MOVE'
    case 'mouse_scroll': return 'SCROLL'
    default:             return type.toUpperCase()
  }
}

function eventDetail(e: InputEvent) {
  switch (e.type) {
    case 'key_press':
    case 'key_release':   return e.key ?? ''
    case 'mouse_click':   return `(${e.x}, ${e.y}) ${e.button} ${e.pressed ? '↓' : '↑'}`
    case 'mouse_move':    return `(${e.x}, ${e.y})`
    case 'mouse_scroll':  return `(${e.x}, ${e.y}) Δ(${e.dx}, ${e.dy})`
    default:              return ''
  }
}

function useTimer(active: boolean) {
  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef(0)
  useEffect(() => {
    if (active) {
      startRef.current = Date.now()
      setElapsed(0)
      const id = setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 500)
      return () => clearInterval(id)
    }
  }, [active])
  const m = Math.floor(elapsed / 60).toString().padStart(2, '0')
  const s = (elapsed % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

export default function RecorderPanel({
  connected, recording, playing, pendingCount, liveEvents, playProgress,
  error, selectedMacro, onStartRecord, onStopRecord, onSaveRecord, onStopPlay,
}: Props) {
  const [saveName,    setSaveName]    = useState('')
  const [showSaveBox, setShowSaveBox] = useState(false)
  const listRef   = useRef<HTMLDivElement>(null)
  const autoScroll = useRef(true)
  const timer     = useTimer(recording)

  // 停止錄製後顯示儲存框
  useEffect(() => {
    if (!recording && pendingCount > 0) setShowSaveBox(true)
    if (recording) setShowSaveBox(false)
  }, [recording, pendingCount])

  // 自動捲動
  useEffect(() => {
    if (autoScroll.current && listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight
  }, [liveEvents])

  const handleSave = () => {
    const name = saveName.trim() || `巨集 ${new Date().toLocaleTimeString('zh-TW', { hour:'2-digit', minute:'2-digit', second:'2-digit' })}`
    onSaveRecord(name)
    setSaveName('')
    setShowSaveBox(false)
  }

  const handleDiscard = () => { setSaveName(''); setShowSaveBox(false) }

  return (
    <main className="rp-main">
      {/* ── 控制列 ── */}
      <div className="rp-controls">
        <div className="rp-controls-left">
          {/* 錄製狀態指示 */}
          {recording && (
            <span className="rp-rec-indicator">
              <span className="rp-rec-dot" />
              REC {timer}
            </span>
          )}

          {/* 按鈕群組 */}
          {!recording && !playing && (
            <button className="rp-btn rp-btn-record"
              disabled={!connected}
              onClick={onStartRecord}>
              <span className="rp-rec-dot-sm" /> 開始錄製
            </button>
          )}
          {recording && (
            <button className="rp-btn rp-btn-stop" onClick={onStopRecord}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <rect x="4" y="4" width="16" height="16" rx="2"/>
              </svg>
              停止錄製
            </button>
          )}
          {playing && (
            <button className="rp-btn rp-btn-stop" onClick={onStopPlay}>
              停止回放
            </button>
          )}
        </div>

        <div className="rp-controls-right">
          {recording && (
            <span className="rp-event-count">{liveEvents.length} 個事件</span>
          )}
          {playing && playProgress && (
            <span className="rp-event-count">
              {playProgress.index} / {playProgress.total}
            </span>
          )}
          {selectedMacro && !recording && !playing && (
            <span className="rp-selected-badge">
              選取：{selectedMacro.name}
            </span>
          )}
        </div>
      </div>

      {/* ── 回放進度條 ── */}
      {playing && playProgress && (
        <div className="rp-progress-bar-wrap">
          <div
            className="rp-progress-bar"
            style={{ width: `${(playProgress.index / playProgress.total) * 100}%` }}
          />
        </div>
      )}

      {/* ── 儲存框 ── */}
      {showSaveBox && (
        <div className="rp-save-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/>
          </svg>
          <span className="rp-save-info">錄製完成，共 {pendingCount} 個事件</span>
          <input
            className="rp-save-input"
            placeholder="輸入巨集名稱（留空自動命名）"
            value={saveName}
            onChange={e => setSaveName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSave()}
            autoFocus
          />
          <div className="rp-save-actions">
            <button className="rp-btn rp-btn-save" onClick={handleSave}>儲存</button>
            <button className="rp-btn" onClick={handleDiscard}>捨棄</button>
          </div>
        </div>
      )}

      {/* ── 錯誤提示 ── */}
      {error && (
        <div className="rp-error">{error}</div>
      )}

      {/* ── 事件流 ── */}
      <div
        className="rp-event-list"
        ref={listRef}
        onScroll={() => {
          if (!listRef.current) return
          const { scrollTop, scrollHeight, clientHeight } = listRef.current
          autoScroll.current = scrollHeight - scrollTop - clientHeight < 60
        }}
      >
        {liveEvents.length === 0 && !playing ? (
          <div className="rp-empty">
            {connected
              ? recording
                ? '等待操作中...'
                : '點擊「開始錄製」錄下你的操作'
              : '正在連線到後端...'}
          </div>
        ) : (
          liveEvents.map((evt, i) => (
            <div key={i} className="rp-event-row">
              <span className="rp-event-label" style={{ color: eventColor(evt.type) }}>
                {eventLabel(evt.type)}
              </span>
              <span className="rp-event-detail">{eventDetail(evt)}</span>
              <span className="rp-event-time">{evt.timestamp.toFixed(3)}s</span>
            </div>
          ))
        )}
      </div>
    </main>
  )
}
