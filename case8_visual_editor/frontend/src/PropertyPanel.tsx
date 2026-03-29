import { useState, useEffect } from 'react'
import type { Node, Edge } from 'reactflow'
import type { ActionNodeData } from './ActionNode'
import './PropertyPanel.css'

interface Props {
  node: Node<ActionNodeData> | null
  edges: Edge[]
  onUpdateNode: (nodeId: string, data: Partial<ActionNodeData>) => void
  onUpdateEdgeCondition: (edgeId: string, condition: string) => void
  onClose: () => void
}

const ACTION_COLOR: Record<string, string> = {
  log: '#c8a96e', wait: '#c8a96e', noop: '#c8a96e',
  set_variable: '#4caf7d', string_format: '#4caf7d', calculate: '#4caf7d', counter: '#4caf7d',
  http_get: '#5b9bd5',
}

export default function PropertyPanel({ node, edges, onUpdateNode, onUpdateEdgeCondition, onClose }: Props) {
  const [label, setLabel]   = useState('')
  const [params, setParams] = useState<[string, string][]>([])

  useEffect(() => {
    if (!node) return
    setLabel(node.data.label ?? '')
    setParams(Object.entries(node.data.params ?? {}).map(([k, v]) => [k, String(v)]))
  }, [node?.id, node?.data.label, node?.data.params])

  if (!node) return null

  const outgoingEdges = edges.filter(e => e.source === node.id)
  const color = ACTION_COLOR[node.data.action] ?? '#6b7a90'

  function handleLabelChange(val: string) {
    setLabel(val)
    onUpdateNode(node.id, { label: val })
  }

  function handleParamKeyChange(index: number, newKey: string) {
    const next = params.map((p, i) => i === index ? [newKey, p[1]] as [string, string] : p)
    setParams(next)
    onUpdateNode(node.id, { params: Object.fromEntries(next) })
  }

  function handleParamValChange(index: number, newVal: string) {
    const next = params.map((p, i) => i === index ? [p[0], newVal] as [string, string] : p)
    setParams(next)
    onUpdateNode(node.id, { params: Object.fromEntries(next) })
  }

  function handleAddParam() {
    const next: [string, string][] = [...params, [`param${params.length + 1}`, '']]
    setParams(next)
    onUpdateNode(node.id, { params: Object.fromEntries(next) })
  }

  function handleDeleteParam(index: number) {
    const next = params.filter((_, i) => i !== index)
    setParams(next)
    onUpdateNode(node.id, { params: Object.fromEntries(next) })
  }

  return (
    <div className="pp-root">
      {/* Header */}
      <div className="pp-header">
        <div className="pp-title">節點屬性</div>
        <button className="pp-close-btn" onClick={onClose} title="關閉">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div className="pp-body">
        {/* Node ID */}
        <div className="pp-field">
          <label className="pp-label">節點 ID</label>
          <div className="pp-readonly">{node.id}</div>
        </div>

        {/* Action type */}
        <div className="pp-field">
          <label className="pp-label">動作類型</label>
          <span className="pp-action-badge" style={{ borderColor: color, color }}>
            {node.data.action}
          </span>
        </div>

        {/* Label */}
        <div className="pp-field">
          <label className="pp-label">標籤</label>
          <input
            className="pp-input"
            value={label}
            onChange={e => handleLabelChange(e.target.value)}
            placeholder="節點標籤"
          />
        </div>

        {/* Params */}
        <div className="pp-field">
          <div className="pp-params-header">
            <label className="pp-label">參數</label>
            <button className="pp-add-btn" onClick={handleAddParam}>+ 新增</button>
          </div>

          <div className="pp-params-list">
            {params.length === 0 && (
              <div className="pp-no-params">（無參數）</div>
            )}
            {params.map(([k, v], i) => (
              <div key={i} className="pp-param-row">
                <input
                  className="pp-input pp-param-key"
                  value={k}
                  onChange={e => handleParamKeyChange(i, e.target.value)}
                  placeholder="key"
                />
                <input
                  className="pp-input pp-param-val"
                  value={v}
                  onChange={e => handleParamValChange(i, e.target.value)}
                  placeholder="value"
                />
                <button
                  className="pp-delete-param-btn"
                  onClick={() => handleDeleteParam(i)}
                  title="刪除參數"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Outgoing edge conditions */}
        {outgoingEdges.length > 0 && (
          <div className="pp-field">
            <label className="pp-label">出邊條件</label>
            <div className="pp-edges-list">
              {outgoingEdges.map(edge => (
                <div key={edge.id} className="pp-edge-row">
                  <div className="pp-edge-target">→ {edge.target}</div>
                  <input
                    className="pp-input"
                    defaultValue={edge.data?.condition ?? ''}
                    placeholder="條件（空白 = 無條件）"
                    onBlur={e => onUpdateEdgeCondition(edge.id, e.target.value)}
                    onChange={e => onUpdateEdgeCondition(edge.id, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
