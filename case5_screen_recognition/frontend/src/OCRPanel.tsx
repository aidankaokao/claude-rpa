import { useState } from 'react'
import type { OCRResult } from './App'
import './OCRPanel.css'

interface Props {
  onOCR: (lang: string) => void
  results: OCRResult[]
  text: string
  loading: boolean
}

const LANGS = [
  { value: 'chi_tra', label: '繁體中文' },
  { value: 'chi_sim', label: '簡體中文' },
  { value: 'eng',     label: 'English' },
  { value: 'chi_tra+eng', label: '中文 + 英文' },
]

export default function OCRPanel({ onOCR, results, text, loading }: Props) {
  const [lang, setLang] = useState('chi_tra+eng')
  const [view, setView] = useState<'blocks' | 'text'>('text')

  return (
    <div className="op-panel">
      <div className="op-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7V4h16v3"/>
          <path d="M9 20h6"/>
          <path d="M12 4v16"/>
        </svg>
        OCR 文字辨識
      </div>

      <div className="op-controls">
        <div className="op-row">
          <label className="op-label">語言</label>
          <select className="op-select" value={lang} onChange={e => setLang(e.target.value)}>
            {LANGS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        </div>
        <button className="op-run-btn" disabled={loading} onClick={() => onOCR(lang)}>
          {loading ? '辨識中…' : '執行 OCR'}
        </button>
      </div>

      {(results.length > 0 || text) && (
        <>
          <div className="op-tabs">
            <button className={`op-tab ${view === 'text' ? 'active' : ''}`} onClick={() => setView('text')}>全文</button>
            <button className={`op-tab ${view === 'blocks' ? 'active' : ''}`} onClick={() => setView('blocks')}>區塊 ({results.length})</button>
          </div>

          <div className="op-results">
            {view === 'text'
              ? <pre className="op-fulltext">{text || '（無辨識文字）'}</pre>
              : (
                <div className="op-blocks">
                  {results.map((r, i) => (
                    <div key={i} className="op-block">
                      <div className="op-block-top">
                        <span className="op-block-idx">#{i + 1}</span>
                        <span className="op-block-conf" style={{ color: confColor(r.confidence) }}>
                          {(r.confidence * 100).toFixed(0)}%
                        </span>
                        <span className="op-block-pos">({r.x}, {r.y})</span>
                      </div>
                      <div className="op-block-text">{r.text}</div>
                    </div>
                  ))}
                </div>
              )
            }
          </div>
        </>
      )}

      {results.length === 0 && !text && (
        <div className="op-empty">執行 OCR 後顯示辨識結果</div>
      )}
    </div>
  )
}

function confColor(c: number) {
  if (c >= 0.8) return '#4caf7d'
  if (c >= 0.5) return '#c8a96e'
  return '#e05c5c'
}
