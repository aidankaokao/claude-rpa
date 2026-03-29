import React, { useState, useEffect } from 'react'
import { Node, Edge } from 'reactflow'
import './PropertyPanel.css'
import { ActionNodeData } from './ActionNode'

interface PropertyPanelProps {
  selectedNode: Node<ActionNodeData> | null
  selectedEdge: Edge | null
  onNodeChange: (id: string, data: Partial<ActionNodeData>) => void
  onEdgeChange: (id: string, condition: string) => void
}

const ALL_ACTIONS = [
  'log', 'wait', 'http_get',
  'keyboard_type', 'mouse_click', 'screenshot',
  'browser_open', 'browser_click', 'browser_type', 'browser_get_text', 'browser_close',
]

const DEFAULT_PARAMS: Record<string, Record<string, string>> = {
  log: { message: 'Hello' },
  wait: { seconds: '1' },
  http_get: { url: 'https://httpbin.org/get', save_as: 'response' },
  keyboard_type: { text: 'hello world' },
  mouse_click: { x: '100', y: '200', button: 'left' },
  screenshot: { save_as: 'screen_b64' },
  browser_open: { url: 'https://example.com', headless: 'false' },
  browser_click: { selector: '#btn' },
  browser_type: { selector: '#input', text: 'value' },
  browser_get_text: { selector: 'h1', save_as: 'text' },
  browser_close: {},
}

type ParamEntry = { key: string; value: string }

export default function PropertyPanel({
  selectedNode,
  selectedEdge,
  onNodeChange,
  onEdgeChange,
}: PropertyPanelProps) {
  const [label, setLabel] = useState('')
  const [action, setAction] = useState('log')
  const [params, setParams] = useState<ParamEntry[]>([])
  const [condition, setCondition] = useState('')

  // Sync with selected node
  useEffect(() => {
    if (!selectedNode) return
    setLabel(selectedNode.data.label || '')
    setAction(selectedNode.data.action || 'log')
    const p = selectedNode.data.params || {}
    setParams(Object.entries(p).map(([k, v]) => ({ key: k, value: String(v) })))
  }, [selectedNode?.id])

  // Sync with selected edge
  useEffect(() => {
    if (!selectedEdge) return
    setCondition((selectedEdge.data?.condition as string) || '')
  }, [selectedEdge?.id])

  const commitNode = () => {
    if (!selectedNode) return
    const paramsObj: Record<string, string> = {}
    params.forEach(({ key, value }) => { if (key.trim()) paramsObj[key.trim()] = value })
    onNodeChange(selectedNode.id, { label, action, params: paramsObj })
  }

  const handleActionChange = (newAction: string) => {
    setAction(newAction)
    const defaults = DEFAULT_PARAMS[newAction] || {}
    setParams(Object.entries(defaults).map(([k, v]) => ({ key: k, value: v })))
    if (!selectedNode) return
    const paramsObj: Record<string, string> = {}
    Object.entries(defaults).forEach(([k, v]) => { paramsObj[k] = v })
    onNodeChange(selectedNode.id, { action: newAction, params: paramsObj })
  }

  const handleLabelBlur = () => { commitNode() }

  const addParam = () => {
    setParams(prev => [...prev, { key: '', value: '' }])
  }

  const removeParam = (idx: number) => {
    setParams(prev => {
      const next = prev.filter((_, i) => i !== idx)
      return next
    })
  }

  const updateParam = (idx: number, field: 'key' | 'value', val: string) => {
    setParams(prev => prev.map((p, i) => i === idx ? { ...p, [field]: val } : p))
  }

  const handleParamBlur = () => { commitNode() }

  const handleEdgeConditionBlur = () => {
    if (!selectedEdge) return
    onEdgeChange(selectedEdge.id, condition)
  }

  if (!selectedNode && !selectedEdge) {
    return (
      <div className="pp-root">
        <div className="pp-empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
            strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>點選節點或邊線<br />以編輯屬性</span>
        </div>
      </div>
    )
  }

  if (selectedEdge) {
    return (
      <div className="pp-root">
        <div className="pp-title">邊線屬性</div>
        <div className="pp-field">
          <label className="pp-label">條件表達式</label>
          <input
            className="pp-input"
            placeholder="例：status == 'success'"
            value={condition}
            onChange={e => setCondition(e.target.value)}
            onBlur={handleEdgeConditionBlur}
          />
          <div className="pp-hint">空白 = 無條件執行。可使用 variables 中的變數。</div>
        </div>
      </div>
    )
  }

  return (
    <div className="pp-root">
      <div className="pp-title">節點屬性</div>

      <div className="pp-field">
        <label className="pp-label">標籤</label>
        <input
          className="pp-input"
          placeholder="節點標籤（選填）"
          value={label}
          onChange={e => setLabel(e.target.value)}
          onBlur={handleLabelBlur}
        />
      </div>

      <div className="pp-field">
        <label className="pp-label">動作類型</label>
        <select
          className="pp-select"
          value={action}
          onChange={e => handleActionChange(e.target.value)}
        >
          <optgroup label="Control">
            <option value="log">log</option>
            <option value="wait">wait</option>
          </optgroup>
          <optgroup label="Network">
            <option value="http_get">http_get</option>
          </optgroup>
          <optgroup label="Desktop">
            <option value="keyboard_type">keyboard_type</option>
            <option value="mouse_click">mouse_click</option>
            <option value="screenshot">screenshot</option>
          </optgroup>
          <optgroup label="Browser">
            <option value="browser_open">browser_open</option>
            <option value="browser_click">browser_click</option>
            <option value="browser_type">browser_type</option>
            <option value="browser_get_text">browser_get_text</option>
            <option value="browser_close">browser_close</option>
          </optgroup>
        </select>
      </div>

      <div className="pp-field">
        <div className="pp-params-header">
          <label className="pp-label">參數</label>
          <button className="pp-add-btn" onClick={addParam}>+ 新增</button>
        </div>
        <div className="pp-params">
          {params.map((p, idx) => (
            <div key={idx} className="pp-param-row">
              <input
                className="pp-input pp-param-key"
                placeholder="key"
                value={p.key}
                onChange={e => updateParam(idx, 'key', e.target.value)}
                onBlur={handleParamBlur}
              />
              <input
                className="pp-input pp-param-value"
                placeholder="value"
                value={p.value}
                onChange={e => updateParam(idx, 'value', e.target.value)}
                onBlur={handleParamBlur}
              />
              <button className="pp-remove-btn" onClick={() => removeParam(idx)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          ))}
          {params.length === 0 && (
            <div className="pp-params-empty">無參數</div>
          )}
        </div>
      </div>

      <div className="pp-hint pp-hint-bottom">
        提示：在值中使用 &#123;&#123;變數名&#125;&#125; 引用先前步驟的輸出
      </div>
    </div>
  )
}

export { ALL_ACTIONS }
