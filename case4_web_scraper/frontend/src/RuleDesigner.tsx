import { useState } from 'react'
import type { ScrapeConfig } from './App'
import './RuleDesigner.css'

interface Rule {
  id:        number
  field:     string
  selector:  string
  attribute: string
}

let _rid = 0

const DEFAULT_RULES: Rule[] = [
  { id: ++_rid, field: 'text',   selector: '.quote .text',   attribute: '' },
  { id: ++_rid, field: 'author', selector: '.quote .author', attribute: '' },
]

interface Props {
  running:  boolean
  onStart:  (config: ScrapeConfig) => void
}

export default function RuleDesigner({ running, onStart }: Props) {
  const [startUrl,      setStartUrl]      = useState('quotes.toscrape.com')
  const [rules,         setRules]         = useState<Rule[]>(DEFAULT_RULES)
  const [nextSelector,  setNextSelector]  = useState('.next a')
  const [maxPages,      setMaxPages]      = useState(3)
  const [delayMs,       setDelayMs]       = useState(500)

  const addRule = () =>
    setRules(prev => [...prev, { id: ++_rid, field: '', selector: '', attribute: '' }])

  const removeRule = (id: number) =>
    setRules(prev => prev.filter(r => r.id !== id))

  const updateRule = (id: number, key: keyof Rule, val: string) =>
    setRules(prev => prev.map(r => r.id === id ? { ...r, [key]: val } : r))

  const handleStart = () => {
    if (running) return
    const validRules = rules.filter(r => r.field && r.selector)
    if (!startUrl || validRules.length === 0) return
    onStart({
      start_url:     startUrl.startsWith('http') ? startUrl : 'https://' + startUrl,
      rules:         validRules.map(r => ({
        field:     r.field,
        selector:  r.selector,
        attribute: r.attribute || undefined,
      })),
      next_selector: nextSelector,
      max_pages:     maxPages,
      delay_ms:      delayMs,
    })
  }

  return (
    <div className="rd-root">
      <div className="rd-section-label">擷取規則設計</div>

      {/* 起始 URL */}
      <div className="rd-field">
        <label>起始 URL</label>
        <input
          type="text"
          value={startUrl}
          placeholder="quotes.toscrape.com"
          onChange={e => setStartUrl(e.target.value)}
        />
      </div>

      {/* 欄位規則 */}
      <div className="rd-rules-header">
        <span>資料欄位</span>
        <button className="rd-add-btn" onClick={addRule} disabled={running}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          新增欄位
        </button>
      </div>

      <div className="rd-rules-list">
        {rules.map(rule => (
          <div key={rule.id} className="rd-rule-row">
            <input
              className="rd-field-name"
              placeholder="欄位名"
              value={rule.field}
              onChange={e => updateRule(rule.id, 'field', e.target.value)}
            />
            <input
              className="rd-selector"
              placeholder="CSS selector"
              value={rule.selector}
              onChange={e => updateRule(rule.id, 'selector', e.target.value)}
            />
            <input
              className="rd-attr"
              placeholder="屬性（選填）"
              value={rule.attribute}
              onChange={e => updateRule(rule.id, 'attribute', e.target.value)}
            />
            <button
              className="rd-remove-btn"
              onClick={() => removeRule(rule.id)}
              disabled={running}
              title="移除"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        ))}
      </div>

      {/* 分頁設定 */}
      <div className="rd-section-label" style={{ marginTop: 4 }}>分頁設定</div>

      <div className="rd-field">
        <label>下一頁 Selector（空白 = 只爬一頁）</label>
        <input
          type="text"
          value={nextSelector}
          placeholder=".next a"
          onChange={e => setNextSelector(e.target.value)}
        />
      </div>

      <div className="rd-row-2">
        <div className="rd-field">
          <label>最多頁數</label>
          <input
            type="number"
            value={maxPages}
            min={1} max={100}
            onChange={e => setMaxPages(Number(e.target.value))}
          />
        </div>
        <div className="rd-field">
          <label>換頁延遲 (ms)</label>
          <input
            type="number"
            value={delayMs}
            min={0}
            onChange={e => setDelayMs(Number(e.target.value))}
          />
        </div>
      </div>

      <button
        className="rd-start-btn"
        onClick={handleStart}
        disabled={running}
      >
        {running ? '爬取中…' : '開始爬取'}
      </button>
    </div>
  )
}
