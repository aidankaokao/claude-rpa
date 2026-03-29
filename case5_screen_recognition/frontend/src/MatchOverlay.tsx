import type { MatchResult } from './App'
import './MatchOverlay.css'

interface Props { matches: MatchResult[] }

export default function MatchOverlay({ matches }: Props) {
  if (matches.length === 0) return null

  return (
    <div className="mo-bar">
      <div className="mo-title">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        找到 {matches.length} 個結果
      </div>
      <div className="mo-list">
        {matches.map((m, i) => (
          <div key={i} className="mo-item">
            <span className="mo-idx">#{i + 1}</span>
            <span className="mo-conf" style={{ color: confColor(m.confidence) }}>
              {(m.confidence * 100).toFixed(1)}%
            </span>
            <span className="mo-pos">
              ({m.x}, {m.y}) {m.width}×{m.height}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function confColor(c: number) {
  if (c >= 0.9) return '#00dc82'
  if (c >= 0.75) return '#c8a96e'
  return '#e05c5c'
}
