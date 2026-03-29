import { useState } from 'react'
import type { HistoryItem } from './App'
import './ActionBuilder.css'

// 每種動作的欄位定義
const ACTION_FIELDS: Record<string, { label: string; fields: FieldDef[] }> = {
  navigate:      { label: '導航', fields: [{ key: 'url', label: 'URL', placeholder: 'https://example.com' }] },
  click:         { label: '點擊', fields: [{ key: 'selector', label: 'CSS Selector', placeholder: 'button.submit' }] },
  fill:          { label: '填寫', fields: [{ key: 'selector', label: 'CSS Selector', placeholder: 'input[name="q"]' }, { key: 'value', label: '填入內容', placeholder: '文字內容' }] },
  select:        { label: '下拉選擇', fields: [{ key: 'selector', label: 'CSS Selector', placeholder: 'select#lang' }, { key: 'value', label: '選項值', placeholder: 'zh-TW' }] },
  hover:         { label: '懸停', fields: [{ key: 'selector', label: 'CSS Selector', placeholder: 'nav .menu-item' }] },
  press_key:     { label: '按鍵', fields: [{ key: 'selector', label: 'CSS Selector（可空）', placeholder: 'input.search' }, { key: 'key', label: '按鍵名稱', placeholder: 'Enter / Tab / Control+a' }] },
  scroll:        { label: '捲動', fields: [{ key: 'selector', label: 'CSS Selector（空=頁面）', placeholder: '' }, { key: 'scroll_y', label: '往下 px', placeholder: '300', isNumber: true }] },
  wait_selector: { label: '等待元素', fields: [{ key: 'selector', label: 'CSS Selector', placeholder: '.result-list' }, { key: 'timeout', label: 'Timeout (ms)', placeholder: '10000', isNumber: true }] },
  wait_timeout:  { label: '等待時間', fields: [{ key: 'timeout', label: '等待毫秒', placeholder: '1000', isNumber: true }] },
  get_text:      { label: '取得文字', fields: [{ key: 'selector', label: 'CSS Selector', placeholder: 'h1' }] },
  screenshot:    { label: '截圖', fields: [] },
}

interface FieldDef {
  key:         string
  label:       string
  placeholder: string
  isNumber?:   boolean
}

interface Props {
  running:   boolean
  loading:   boolean
  history:   HistoryItem[]
  onExecute: (action: object, paramsLabel: string) => void
}

const ACTION_TYPE_COLORS: Record<string, string> = {
  navigate:      '#5b8dee',
  click:         '#c8a96e',
  fill:          '#7ec8a0',
  select:        '#7ec8a0',
  hover:         '#9b7fd4',
  press_key:     '#9b7fd4',
  scroll:        '#5b8dee',
  wait_selector: '#e0a86e',
  wait_timeout:  '#e0a86e',
  get_text:      '#7ec8a0',
  screenshot:    '#6b7a90',
}

export default function ActionBuilder({ running, loading, history, onExecute }: Props) {
  const [type, setType]   = useState('navigate')
  const [fields, setFields] = useState<Record<string, string>>({})

  const def = ACTION_FIELDS[type]

  const handleField = (key: string, val: string) => {
    setFields(prev => ({ ...prev, [key]: val }))
  }

  const handleExecute = () => {
    if (!running || loading) return
    const action: Record<string, unknown> = { type }
    let partsForLabel: string[] = []

    for (const f of def.fields) {
      const raw = fields[f.key] ?? ''
      if (raw === '') continue
      action[f.key] = f.isNumber ? Number(raw) : raw
      partsForLabel.push(raw)
    }

    const paramsLabel = partsForLabel.join(' → ') || '—'
    onExecute(action, paramsLabel)
  }

  const handleTypeChange = (t: string) => {
    setType(t)
    setFields({})
  }

  return (
    <div className="ab-root">
      {/* 動作選擇 */}
      <div className="ab-section-label">動作構建</div>

      <div className="ab-type-grid">
        {Object.entries(ACTION_FIELDS).map(([key, cfg]) => (
          <button
            key={key}
            className={`ab-type-btn ${type === key ? 'active' : ''}`}
            style={{ '--accent': ACTION_TYPE_COLORS[key] } as React.CSSProperties}
            onClick={() => handleTypeChange(key)}
          >
            {cfg.label}
          </button>
        ))}
      </div>

      {/* 動態欄位 */}
      {def.fields.length > 0 && (
        <div className="ab-fields">
          {def.fields.map(f => (
            <div key={f.key} className="ab-field">
              <label>{f.label}</label>
              <input
                type={f.isNumber ? 'number' : 'text'}
                placeholder={f.placeholder}
                value={fields[f.key] ?? ''}
                onChange={e => handleField(f.key, e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleExecute()}
              />
            </div>
          ))}
        </div>
      )}

      <button
        className="ab-execute-btn"
        disabled={!running || loading}
        onClick={handleExecute}
      >
        {loading ? '執行中…' : `執行 ${def.label}`}
      </button>

      {/* 歷史記錄 */}
      {history.length > 0 && (
        <div className="ab-history">
          <div className="ab-section-label">執行紀錄</div>
          <div className="ab-history-list">
            {history.map(item => (
              <div key={item.id} className={`ab-hist-item ${item.success ? 'ok' : 'err'}`}>
                <div className="ab-hist-top">
                  <span
                    className="ab-hist-type"
                    style={{ color: ACTION_TYPE_COLORS[item.type] ?? 'var(--muted)' }}
                  >
                    {ACTION_FIELDS[item.type]?.label ?? item.type}
                  </span>
                  <span className="ab-hist-dur">{item.duration_ms}ms</span>
                  <span className="ab-hist-status">{item.success ? '✓' : '✗'}</span>
                </div>
                <div className="ab-hist-params">{item.params}</div>
                {item.error   && <div className="ab-hist-error">{item.error}</div>}
                {item.text    && <div className="ab-hist-text">「{item.text.slice(0, 80)}{item.text.length > 80 ? '…' : ''}」</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
