import React from 'react'
import './ExecutionPanel.css'

export interface NodeResult {
  node_id: string
  status: 'pending' | 'running' | 'success' | 'failed' | 'skipped'
  output: Record<string, unknown>
  message: string
  elapsed_ms: number
}

interface ExecutionPanelProps {
  nodeResults: Record<string, NodeResult>
  variables: Record<string, unknown>
  running: boolean
  execDone: string | null
  executions: ExecutionRecord[]
}

interface ExecutionRecord {
  execution_id: string
  workflow_name: string
  status: string
  started_at: string
  finished_at: string
}

const STATUS_ICON: Record<string, React.ReactNode> = {
  pending: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
    </svg>
  ),
  running: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ep-spin">
      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
    </svg>
  ),
  success: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <polyline points="9 12 11 14 15 10"/>
    </svg>
  ),
  failed: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <line x1="15" y1="9" x2="9" y2="15"/>
      <line x1="9" y1="9" x2="15" y2="15"/>
    </svg>
  ),
  skipped: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" strokeDasharray="4 2"/>
    </svg>
  ),
}

const STATUS_CLASS: Record<string, string> = {
  pending: 'ep-status-pending',
  running: 'ep-status-running',
  success: 'ep-status-success',
  failed:  'ep-status-failed',
  skipped: 'ep-status-skipped',
}

export default function ExecutionPanel({
  nodeResults,
  variables,
  running,
  execDone,
  executions,
}: ExecutionPanelProps) {
  const nodeList = Object.values(nodeResults)
  const varEntries = Object.entries(variables)

  return (
    <div className="ep-root">
      {/* Execution status */}
      <div className="ep-section">
        <div className="ep-section-title">執行狀態</div>
        {running && (
          <div className="ep-running-badge">
            <span className="ep-running-dot" />
            執行中...
          </div>
        )}
        {execDone && !running && (
          <div className={`ep-done-badge ${execDone === 'success' ? 'ep-done-success' : 'ep-done-failed'}`}>
            {execDone === 'success' ? '執行成功' : '執行失敗'}
          </div>
        )}
        {!running && !execDone && nodeList.length === 0 && (
          <div className="ep-idle">尚未執行</div>
        )}
      </div>

      {/* Node results */}
      {nodeList.length > 0 && (
        <div className="ep-section ep-section-nodes">
          <div className="ep-section-title">節點結果</div>
          <div className="ep-node-list">
            {nodeList.map(r => (
              <div key={r.node_id} className={`ep-node ${STATUS_CLASS[r.status] || ''}`}>
                <span className={`ep-node-icon ${STATUS_CLASS[r.status] || ''}`}>
                  {STATUS_ICON[r.status]}
                </span>
                <div className="ep-node-info">
                  <div className="ep-node-id">{r.node_id}</div>
                  {r.message && (
                    <div className="ep-node-msg">{r.message}</div>
                  )}
                </div>
                {r.elapsed_ms > 0 && (
                  <span className="ep-node-elapsed">{r.elapsed_ms}ms</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Variables */}
      <div className="ep-section">
        <div className="ep-section-title">變數</div>
        {varEntries.length === 0 ? (
          <div className="ep-idle">無變數</div>
        ) : (
          <div className="ep-var-list">
            {varEntries.map(([k, v]) => (
              <div key={k} className="ep-var-row">
                <span className="ep-var-key">{k}</span>
                <span className="ep-var-val">
                  {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Execution history */}
      {executions.length > 0 && (
        <div className="ep-section">
          <div className="ep-section-title">執行歷史</div>
          <div className="ep-history-list">
            {executions.slice(0, 5).map(ex => (
              <div key={ex.execution_id} className="ep-history-item">
                <div className="ep-history-name">{ex.workflow_name}</div>
                <div className="ep-history-meta">
                  <span className={`ep-history-status ${ex.status === 'success' ? 'ep-done-success' : ex.status === 'running' ? 'ep-running-text' : 'ep-done-failed'}`}>
                    {ex.status}
                  </span>
                  <span className="ep-history-id">{ex.execution_id}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
