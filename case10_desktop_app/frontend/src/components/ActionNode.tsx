import React, { memo } from 'react'
import { Handle, Position, NodeProps } from 'reactflow'
import './ActionNode.css'

export interface ActionNodeData {
  label: string
  action: string
  params: Record<string, unknown>
  status?: 'pending' | 'running' | 'success' | 'failed'
  output?: unknown
  error?: string | null
}

const CATEGORY_COLORS: Record<string, string> = {
  log: '#c8a96e',
  wait: '#c8a96e',
  http_get: '#7ab8f5',
  keyboard_type: '#8ecf9a',
  mouse_click: '#8ecf9a',
  screenshot: '#8ecf9a',
  browser_open: '#d4a0e0',
  browser_click: '#d4a0e0',
  browser_type: '#d4a0e0',
  browser_get_text: '#d4a0e0',
  browser_close: '#d4a0e0',
}

const STATUS_COLORS = {
  pending: '#6b7a90',
  running: '#c8a96e',
  success: '#4caf7d',
  failed: '#e05c5c',
}

function ActionNode({ data, selected }: NodeProps<ActionNodeData>) {
  const accentColor = CATEGORY_COLORS[data.action] || '#c8a96e'
  const statusColor = data.status ? STATUS_COLORS[data.status] : STATUS_COLORS.pending
  const paramKeys = Object.keys(data.params || {})

  return (
    <div className={`an-node${selected ? ' selected' : ''}`} style={{ '--accent': accentColor } as React.CSSProperties}>
      <Handle type="target" position={Position.Left} className="an-handle an-handle-target" />

      <div className="an-header" style={{ borderColor: accentColor }}>
        <span className="an-action" style={{ color: accentColor }}>{data.action}</span>
        <span
          className="an-status-dot"
          style={{
            background: statusColor,
            boxShadow: data.status === 'running'
              ? `0 0 6px ${statusColor}`
              : data.status === 'success'
              ? `0 0 4px rgba(76,175,125,0.4)`
              : 'none',
          }}
        />
      </div>

      <div className="an-body">
        {data.label && data.label !== data.action && (
          <div className="an-label">{data.label}</div>
        )}
        {paramKeys.slice(0, 2).map(k => (
          <div key={k} className="an-param">
            <span className="an-param-key">{k}:</span>
            <span className="an-param-val">
              {String(data.params[k]).slice(0, 30)}
            </span>
          </div>
        ))}
        {data.status === 'failed' && data.error && (
          <div className="an-error">{String(data.error).slice(0, 50)}</div>
        )}
      </div>

      <Handle type="source" position={Position.Right} className="an-handle an-handle-source" />
    </div>
  )
}

export default memo(ActionNode)
