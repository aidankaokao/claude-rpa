import { useState } from 'react'
import type { MacroMeta } from './App'
import './MacroList.css'

interface Props {
  macros:     MacroMeta[]
  selectedId: string | null
  playing:    boolean
  onSelect:   (id: string) => void
  onPlay:     (id: string, speed: number) => void
  onDelete:   (id: string) => void
}

const SPEEDS = [0.5, 1, 1.5, 2]

export default function MacroList({ macros, selectedId, playing, onSelect, onPlay, onDelete }: Props) {
  const [speed, setSpeed] = useState(1)

  const fmt = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return m > 0 ? `${m}m ${s}s` : `${s.toFixed(1)}s`
  }

  return (
    <aside className="ml-sidebar">
      <div className="ml-header">
        <span className="ml-title">已儲存巨集</span>
        <span className="ml-count">{macros.length}</span>
      </div>

      {/* 速度選擇器 */}
      <div className="ml-speed-row">
        <span className="ml-speed-label">回放速度</span>
        <div className="ml-speed-group">
          {SPEEDS.map(s => (
            <button
              key={s}
              className={`ml-speed-btn ${speed === s ? 'ml-speed-active' : ''}`}
              onClick={() => setSpeed(s)}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {/* 巨集清單 */}
      <div className="ml-list">
        {macros.length === 0 ? (
          <div className="ml-empty">尚無錄製的巨集</div>
        ) : (
          macros.map(m => (
            <div
              key={m.id}
              className={`ml-item ${selectedId === m.id ? 'ml-item-selected' : ''}`}
              onClick={() => onSelect(m.id)}
            >
              <div className="ml-item-top">
                <span className="ml-item-name">{m.name}</span>
                <button
                  className="ml-delete-btn"
                  title="刪除"
                  onClick={e => { e.stopPropagation(); onDelete(m.id) }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>
                  </svg>
                </button>
              </div>
              <div className="ml-item-meta">
                <span>{fmt(m.duration)}</span>
                <span>·</span>
                <span>{m.event_count} 個事件</span>
                <span>·</span>
                <span className="ml-platform">{m.platform}</span>
              </div>

              {/* 選中時顯示播放按鈕 */}
              {selectedId === m.id && (
                <button
                  className="ml-play-btn"
                  disabled={playing}
                  onClick={e => { e.stopPropagation(); onPlay(m.id, speed) }}
                >
                  {playing ? (
                    <><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{animation:'spin 1s linear infinite'}}><path d="M21 12a9 9 0 11-9-9"/></svg> 回放中...</>
                  ) : (
                    <><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5,3 19,12 5,21"/></svg> 以 {speed}x 回放</>
                  )}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  )
}
