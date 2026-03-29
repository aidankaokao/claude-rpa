import React, { useState, useEffect, useCallback } from 'react'
import './History.css'

const API = 'http://localhost:8010'

interface NodeResult {
  node_id: string
  action: string
  status: string
  output?: unknown
  error?: string | null
  started_at?: string | null
  finished_at?: string | null
}

interface Execution {
  id: string
  workflow_id: string
  workflow_name: string
  status: string
  started_at: string
  finished_at: string | null
  node_results: Record<string, NodeResult>
  variables: Record<string, unknown>
}

const statusColor = (s: string) => {
  if (s === 'success') return '#4caf7d'
  if (s === 'failed') return '#e05c5c'
  if (s === 'running') return '#c8a96e'
  return '#6b7a90'
}

const statusLabel = (s: string) => {
  if (s === 'success') return '成功'
  if (s === 'failed') return '失敗'
  if (s === 'running') return '執行中'
  return s
}

const formatDate = (dt: string | null) => {
  if (!dt) return '—'
  try {
    return new Date(dt).toLocaleString('zh-TW', {
      month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    })
  } catch { return dt }
}

const calcDuration = (started: string, finished: string | null) => {
  if (!finished) return '進行中'
  try {
    const ms = new Date(finished).getTime() - new Date(started).getTime()
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(1)}s`
  } catch { return '—' }
}

export default function History() {
  const [executions, setExecutions] = useState<Execution[]>([])
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(`${API}/executions`)
      if (res.ok) setExecutions(await res.json())
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    loadData()
    const t = setInterval(loadData, 8000)
    return () => clearInterval(t)
  }, [loadData])

  const toggleExpand = (id: string) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }))
  }

  if (loading) {
    return (
      <div className="hs-root">
        <div className="hs-loading">
          <div className="hs-spinner" />
          載入中...
        </div>
      </div>
    )
  }

  return (
    <div className="hs-root">
      <div className="hs-inner">
        <div className="hs-page-title">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
            <polyline points="1 4 1 10 7 10" />
            <path d="M3.51 15a9 9 0 1 0 .49-4.95" />
            <polyline points="12 7 12 12 15 15" />
          </svg>
          執行歷史（最近 50 筆）
        </div>

        {executions.length === 0 ? (
          <div className="hs-empty">尚無執行紀錄</div>
        ) : (
          <div className="hs-list">
            {executions.map(ex => (
              <div key={ex.id} className="hs-row-wrapper">
                {/* Header row */}
                <div className="hs-row" onClick={() => toggleExpand(ex.id)}>
                  <div className="hs-row-status">
                    <span
                      className="hs-status-dot"
                      style={{ background: statusColor(ex.status) }}
                    />
                    <span className="hs-status-label" style={{ color: statusColor(ex.status) }}>
                      {statusLabel(ex.status)}
                    </span>
                  </div>
                  <div className="hs-row-info">
                    <div className="hs-wf-name">{ex.workflow_name || '(未命名)'}</div>
                    <div className="hs-exec-id">{ex.id.slice(0, 8)}</div>
                  </div>
                  <div className="hs-row-dates">
                    <div className="hs-date">{formatDate(ex.started_at)}</div>
                    <div className="hs-duration">
                      {calcDuration(ex.started_at, ex.finished_at)}
                    </div>
                  </div>
                  <div className="hs-chevron">
                    {expanded[ex.id] ? '▲' : '▼'}
                  </div>
                </div>

                {/* Expanded detail */}
                {expanded[ex.id] && (
                  <div className="hs-detail">
                    {/* Node results table */}
                    {Object.keys(ex.node_results || {}).length > 0 ? (
                      <div className="hs-detail-section">
                        <div className="hs-detail-title">節點結果</div>
                        <table className="hs-table">
                          <thead>
                            <tr>
                              <th>節點</th>
                              <th>動作</th>
                              <th>狀態</th>
                              <th>輸出</th>
                              <th>錯誤</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Object.values(ex.node_results).map(nr => (
                              <tr key={nr.node_id}>
                                <td className="hs-cell-mono">{nr.node_id}</td>
                                <td className="hs-cell-mono">{nr.action}</td>
                                <td>
                                  <span
                                    className="hs-node-status"
                                    style={{ color: statusColor(nr.status) }}
                                  >
                                    {statusLabel(nr.status)}
                                  </span>
                                </td>
                                <td className="hs-cell-output">
                                  {nr.output !== undefined && nr.output !== null
                                    ? String(nr.output).slice(0, 80)
                                    : '—'}
                                </td>
                                <td className="hs-cell-error">
                                  {nr.error ? String(nr.error).slice(0, 80) : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="hs-detail-empty">無節點結果</div>
                    )}

                    {/* Variables */}
                    {Object.keys(ex.variables || {}).length > 0 && (
                      <div className="hs-detail-section">
                        <div className="hs-detail-title">Variables</div>
                        <div className="hs-vars">
                          {Object.entries(ex.variables).map(([k, v]) => (
                            <div key={k} className="hs-var-row">
                              <span className="hs-var-key">{k}:</span>
                              <span className="hs-var-val">{String(v).slice(0, 120)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
