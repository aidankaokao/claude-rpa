import { useState } from 'react'
import './ActionLibrary.css'

interface ActionDef {
  action: string
  label: string
  defaultParams: Record<string, unknown>
}

interface Category {
  name: string
  color: string
  actions: ActionDef[]
}

const CATEGORIES: Category[] = [
  {
    name: '流程控制',
    color: '#c8a96e',
    actions: [
      { action: 'log',  label: '記錄訊息', defaultParams: { message: 'Hello' } },
      { action: 'wait', label: '等待',     defaultParams: { seconds: 1 } },
      { action: 'noop', label: '空動作',   defaultParams: {} },
    ],
  },
  {
    name: '變數操作',
    color: '#4caf7d',
    actions: [
      { action: 'set_variable',  label: '設定變數',   defaultParams: { var_name: 'value' } },
      { action: 'string_format', label: '字串格式化', defaultParams: { template: '{{var}}', output: 'result' } },
      { action: 'calculate',     label: '計算',       defaultParams: { expression: '1 + 1', output: 'result' } },
      { action: 'counter',       label: '計數器',     defaultParams: { var: 'count', step: 1 } },
    ],
  },
  {
    name: 'HTTP',
    color: '#5b9bd5',
    actions: [
      { action: 'http_get', label: 'HTTP GET', defaultParams: { url: 'https://example.com', output: 'response' } },
    ],
  },
]

export default function ActionLibrary() {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  function toggleCategory(name: string) {
    setCollapsed(prev => {
      const next = new Set(prev)
      if (next.has(name)) {
        next.delete(name)
      } else {
        next.add(name)
      }
      return next
    })
  }

  function onDragStart(event: React.DragEvent, def: ActionDef) {
    event.dataTransfer.setData('application/reactflow', JSON.stringify(def))
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <div className="al-root">
      <div className="al-section-title">動作庫</div>

      {CATEGORIES.map(cat => (
        <div key={cat.name} className="al-category">
          <button
            className="al-cat-header"
            onClick={() => toggleCategory(cat.name)}
          >
            <span className="al-cat-arrow" style={{ transform: collapsed.has(cat.name) ? 'rotate(-90deg)' : 'none' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </span>
            <span className="al-cat-dot" style={{ background: cat.color }} />
            <span className="al-cat-name">{cat.name}</span>
          </button>

          {!collapsed.has(cat.name) && (
            <div className="al-items">
              {cat.actions.map(def => (
                <div
                  key={def.action}
                  className="al-item"
                  draggable
                  onDragStart={e => onDragStart(e, def)}
                  title={`拖曳至畫布：${def.label}`}
                >
                  <span className="al-item-badge" style={{ borderColor: cat.color, color: cat.color }}>
                    {def.action}
                  </span>
                  <span className="al-item-label">{def.label}</span>
                  <span className="al-item-drag-icon">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="9" cy="5" r="1" fill="currentColor" />
                      <circle cx="9" cy="12" r="1" fill="currentColor" />
                      <circle cx="9" cy="19" r="1" fill="currentColor" />
                      <circle cx="15" cy="5" r="1" fill="currentColor" />
                      <circle cx="15" cy="12" r="1" fill="currentColor" />
                      <circle cx="15" cy="19" r="1" fill="currentColor" />
                    </svg>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
