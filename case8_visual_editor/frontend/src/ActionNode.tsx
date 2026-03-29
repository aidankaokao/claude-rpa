import { memo } from 'react'
import { Handle, Position } from 'reactflow'
import './ActionNode.css'

export interface ActionNodeData {
  action: string
  label: string
  params: Record<string, unknown>
  status?: string | null
}

interface ActionNodeProps {
  data: ActionNodeData
  selected?: boolean
}

// Action category color mapping
const CATEGORY_COLOR: Record<string, string> = {
  log:           '#c8a96e',
  wait:          '#c8a96e',
  noop:          '#c8a96e',
  set_variable:  '#4caf7d',
  string_format: '#4caf7d',
  calculate:     '#4caf7d',
  counter:       '#4caf7d',
  http_get:      '#5b9bd5',
}

const DEFAULT_COLOR = '#6b7a90'

function getStatusClass(status?: string | null): string {
  if (!status) return 'an-status--none'
  switch (status) {
    case 'running': return 'an-status--running'
    case 'success': return 'an-status--success'
    case 'failed':  return 'an-status--failed'
    case 'skipped': return 'an-status--skipped'
    default:        return 'an-status--none'
  }
}

function ActionNode({ data, selected }: ActionNodeProps) {
  const color = CATEGORY_COLOR[data.action] ?? DEFAULT_COLOR
  const paramEntries = Object.entries(data.params ?? {}).slice(0, 2)

  return (
    <div className={`an-node${selected ? ' an-node--selected' : ''}`} style={{ '--node-color': color } as React.CSSProperties}>
      {/* Top connection handle */}
      <Handle type="target" position={Position.Top} className="an-handle an-handle--top" />

      {/* Status dot */}
      <div className={`an-status ${getStatusClass(data.status)}`} title={data.status ?? 'pending'} />

      {/* Color accent bar */}
      <div className="an-accent-bar" style={{ background: color }} />

      {/* Node content */}
      <div className="an-content">
        <div className="an-header">
          <span className="an-action-badge" style={{ borderColor: color, color }}>
            {data.action}
          </span>
        </div>
        <div className="an-label">{data.label || data.action}</div>

        {paramEntries.length > 0 && (
          <div className="an-params">
            {paramEntries.map(([k, v]) => (
              <div key={k} className="an-param-row">
                <span className="an-param-key">{k}</span>
                <span className="an-param-val">{String(v).slice(0, 24)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom connection handle */}
      <Handle type="source" position={Position.Bottom} className="an-handle an-handle--bottom" />
    </div>
  )
}

export default memo(ActionNode)
