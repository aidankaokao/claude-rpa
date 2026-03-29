import { useState, useEffect } from 'react'
import type { AutomationStep } from './App'
import { newId } from './App'
import './ScriptEditor.css'

interface Props {
  steps:    AutomationStep[]
  onChange: (steps: AutomationStep[]) => void
  running:  boolean
}

interface StepDef {
  type:   string
  label:  string
  icon:   string
  color:  string
  fields: FieldDef[]
}

interface FieldDef {
  key:         string
  label:       string
  type:        'text' | 'number' | 'select'
  default:     string | number
  options?:    { value: string; label: string }[]
  placeholder?: string
}

const STEP_DEFS: StepDef[] = [
  {
    type: 'launch_app', label: '開啟應用程式', icon: '⊕', color: '#c8a96e',
    fields: [
      { key: 'app_name',   label: '應用程式名稱', type: 'text', default: '',   placeholder: 'TextEdit / Calculator' },
      { key: 'wait_after', label: '等待秒數',     type: 'number', default: 1.5 },
    ],
  },
  {
    type: 'activate_window', label: '切換視窗', icon: '⊞', color: '#9b8cd4',
    fields: [
      { key: 'app_name', label: '應用程式名稱', type: 'text', default: '', placeholder: 'Finder / Safari' },
    ],
  },
  {
    type: 'wait_template', label: '等待圖片出現', icon: '◎', color: '#5b9cf6',
    fields: [
      { key: 'template_name', label: '模板名稱',  type: 'text',   default: '',  placeholder: '已上傳的模板名稱' },
      { key: 'threshold',     label: '相似度門檻', type: 'number', default: 0.8 },
      { key: 'timeout',       label: '逾時(秒)',   type: 'number', default: 10  },
    ],
  },
  {
    type: 'click_template', label: '點擊圖片', icon: '⊙', color: '#00dc82',
    fields: [
      { key: 'template_name', label: '模板名稱',  type: 'text',   default: '', placeholder: '已上傳的模板名稱' },
      { key: 'threshold',     label: '相似度門檻', type: 'number', default: 0.8 },
      { key: 'clicks',        label: '點擊次數',   type: 'number', default: 1   },
      { key: 'button',        label: '按鈕',       type: 'select', default: 'left',
        options: [{ value: 'left', label: '左鍵' }, { value: 'right', label: '右鍵' }, { value: 'middle', label: '中鍵' }] },
    ],
  },
  {
    type: 'click_xy', label: '點擊座標', icon: '✛', color: '#00dc82',
    fields: [
      { key: 'x',      label: 'X',    type: 'number', default: 0    },
      { key: 'y',      label: 'Y',    type: 'number', default: 0    },
      { key: 'clicks', label: '次數',  type: 'number', default: 1    },
      { key: 'button', label: '按鈕',  type: 'select', default: 'left',
        options: [{ value: 'left', label: '左鍵' }, { value: 'right', label: '右鍵' }] },
    ],
  },
  {
    type: 'type_text', label: '輸入文字', icon: '✎', color: '#e8c97a',
    fields: [
      { key: 'text',     label: '文字',    type: 'text',   default: '', placeholder: '要輸入的文字' },
      { key: 'interval', label: '間隔(s)', type: 'number', default: 0.05 },
    ],
  },
  {
    type: 'press_key', label: '按下按鍵', icon: '⌨', color: '#e8c97a',
    fields: [
      { key: 'key', label: '按鍵', type: 'text', default: '', placeholder: 'enter / ctrl+c / command+v' },
    ],
  },
  {
    type: 'wait_seconds', label: '等待', icon: '◷', color: '#6b7a90',
    fields: [
      { key: 'seconds', label: '等待秒數', type: 'number', default: 1 },
    ],
  },
  {
    type: 'screenshot', label: '截圖存證', icon: '⊡', color: '#6b7a90',
    fields: [],
  },
]

const DEF_MAP = Object.fromEntries(STEP_DEFS.map(d => [d.type, d]))

export default function ScriptEditor({ steps, onChange, running }: Props) {
  const [showPicker, setShowPicker] = useState(false)
  const [templates,  setTemplates]  = useState<string[]>([])

  useEffect(() => {
    fetch('http://localhost:8006/templates/list')
      .then(r => r.json())
      .then(d => setTemplates((d.templates ?? []).map((t: { name: string }) => t.name)))
      .catch(() => {})
  }, [showPicker])

  const addStep = (type: string) => {
    const def = DEF_MAP[type]
    const params: Record<string, string | number> = {}
    def.fields.forEach(f => { params[f.key] = f.default })
    onChange([...steps, {
      id:     newId(),
      type,
      label:  def.label,
      params,
    }])
    setShowPicker(false)
  }

  const updateParam = (id: string, key: string, value: string | number) => {
    onChange(steps.map(s => s.id === id ? { ...s, params: { ...s.params, [key]: value } } : s))
  }

  const removeStep = (id: string) => {
    onChange(steps.filter(s => s.id !== id))
  }

  const moveStep = (id: string, dir: -1 | 1) => {
    const idx = steps.findIndex(s => s.id === id)
    if (idx + dir < 0 || idx + dir >= steps.length) return
    const next = [...steps]
    ;[next[idx], next[idx + dir]] = [next[idx + dir], next[idx]]
    onChange(next)
  }

  return (
    <div className="se-wrap">
      <div className="se-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
        </svg>
        步驟編輯器
        <span className="se-count">{steps.length} 步</span>
      </div>

      <div className="se-list">
        {steps.length === 0 && (
          <div className="se-empty">點擊下方「新增步驟」開始建構自動化流程</div>
        )}
        {steps.map((step, idx) => {
          const def = DEF_MAP[step.type]
          return (
            <div key={step.id} className="se-step" style={{ '--accent': def?.color } as React.CSSProperties}>
              <div className="se-step-head">
                <span className="se-step-icon">{def?.icon}</span>
                <span className="se-step-num">{idx + 1}</span>
                <span className="se-step-type">{def?.label}</span>
                <div className="se-step-actions">
                  <button onClick={() => moveStep(step.id, -1)} disabled={idx === 0 || running} title="上移">↑</button>
                  <button onClick={() => moveStep(step.id,  1)} disabled={idx === steps.length - 1 || running} title="下移">↓</button>
                  <button onClick={() => removeStep(step.id)}   disabled={running} className="se-del" title="刪除">✕</button>
                </div>
              </div>
              {def?.fields.map(f => (
                <div key={f.key} className="se-field">
                  <label className="se-field-label">{f.label}</label>
                  {f.type === 'select'
                    ? (
                      <select
                        className="se-input"
                        value={String(step.params[f.key] ?? f.default)}
                        onChange={e => updateParam(step.id, f.key, e.target.value)}
                        disabled={running}
                      >
                        {f.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    )
                    : f.key === 'template_name' && templates.length > 0
                    ? (
                      <select
                        className="se-input"
                        value={String(step.params[f.key] ?? '')}
                        onChange={e => updateParam(step.id, f.key, e.target.value)}
                        disabled={running}
                      >
                        <option value="">— 選擇模板 —</option>
                        {templates.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    )
                    : (
                      <input
                        className="se-input"
                        type={f.type === 'number' ? 'number' : 'text'}
                        step={f.type === 'number' ? 'any' : undefined}
                        value={String(step.params[f.key] ?? f.default)}
                        placeholder={f.placeholder}
                        onChange={e => updateParam(step.id, f.key,
                          f.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value
                        )}
                        disabled={running}
                      />
                    )
                  }
                </div>
              ))}
            </div>
          )
        })}
      </div>

      {/* 新增步驟按鈕 */}
      <div className="se-add-row">
        <button className="se-add-btn" onClick={() => setShowPicker(!showPicker)} disabled={running}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          新增步驟
        </button>
      </div>

      {showPicker && (
        <div className="se-picker">
          {STEP_DEFS.map(d => (
            <button key={d.type} className="se-pick-item" onClick={() => addStep(d.type)}
              style={{ '--accent': d.color } as React.CSSProperties}>
              <span className="se-pick-icon">{d.icon}</span>
              <span>{d.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
