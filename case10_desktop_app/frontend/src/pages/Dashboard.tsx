import React, { useEffect, useState, useCallback } from 'react'
import './Dashboard.css'

const API = 'http://localhost:8010'

interface Stats {
  total_workflows: number
  total_executions: number
  success_rate: number
  recent_executions: RecentExec[]
}

interface RecentExec {
  id: string
  workflow_name: string
  status: string
  started_at: string
  finished_at: string | null
}

interface Workflow {
  id: string
  name: string
  updated_at: string
}

interface DashboardProps {
  onRunWorkflow?: () => void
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
      hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return dt
  }
}

export default function Dashboard({ onRunWorkflow }: DashboardProps) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [loading, setLoading] = useState(true)
  const [runningId, setRunningId] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    try {
      const [statsRes, wfRes] = await Promise.all([
        fetch(`${API}/stats`),
        fetch(`${API}/workflows`),
      ])
      if (statsRes.ok) setStats(await statsRes.json())
      if (wfRes.ok) setWorkflows(await wfRes.json())
    } catch {
      // server not running yet
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
    const t = setInterval(loadData, 10000)
    return () => clearInterval(t)
  }, [loadData])

  const handleRun = async (wf: Workflow) => {
    setRunningId(wf.id)
    try {
      const detailRes = await fetch(`${API}/workflows/${wf.id}`)
      if (!detailRes.ok) return
      const detail = await detailRes.json()
      await fetch(`${API}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow: detail.definition }),
      })
      if (onRunWorkflow) onRunWorkflow()
    } catch {
      // ignore
    } finally {
      setTimeout(() => setRunningId(null), 1500)
    }
  }

  if (loading) {
    return (
      <div className="db-root">
        <div className="db-loading">
          <div className="db-spinner" />
          <span>連線中...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="db-root">
      <div className="db-inner">
        {/* Stats row */}
        <div className="db-stats-row">
          <div className="db-stat-card" style={{ animationDelay: '0ms' }}>
            <div className="db-stat-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
                <circle cx="6" cy="12" r="2" /><circle cx="18" cy="6" r="2" />
                <circle cx="18" cy="18" r="2" />
                <line x1="8" y1="11.5" x2="16" y2="7" />
                <line x1="8" y1="12.5" x2="16" y2="17" />
              </svg>
            </div>
            <div className="db-stat-value">{stats?.total_workflows ?? 0}</div>
            <div className="db-stat-label">工作流</div>
          </div>

          <div className="db-stat-card" style={{ animationDelay: '80ms' }}>
            <div className="db-stat-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            </div>
            <div className="db-stat-value">{stats?.total_executions ?? 0}</div>
            <div className="db-stat-label">總執行次數</div>
          </div>

          <div className="db-stat-card" style={{ animationDelay: '160ms' }}>
            <div className="db-stat-icon" style={{ color: 'var(--status-ok)' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="db-stat-value" style={{ color: 'var(--status-ok)' }}>
              {stats?.success_rate ?? 0}%
            </div>
            <div className="db-stat-label">成功率</div>
          </div>
        </div>

        <div className="db-columns">
          {/* Recent executions */}
          <div className="db-section">
            <div className="db-section-title">近期執行紀錄</div>
            {(!stats?.recent_executions || stats.recent_executions.length === 0) ? (
              <div className="db-empty">尚無執行紀錄</div>
            ) : (
              <div className="db-exec-list">
                {stats.recent_executions.map(ex => (
                  <div key={ex.id} className="db-exec-item">
                    <span
                      className="db-exec-dot"
                      style={{ background: statusColor(ex.status) }}
                    />
                    <div className="db-exec-info">
                      <div className="db-exec-name">{ex.workflow_name || '(未命名)'}</div>
                      <div className="db-exec-meta">{formatDate(ex.started_at)}</div>
                    </div>
                    <span className="db-exec-status" style={{ color: statusColor(ex.status) }}>
                      {statusLabel(ex.status)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved workflows */}
          <div className="db-section">
            <div className="db-section-title">已儲存的工作流</div>
            {workflows.length === 0 ? (
              <div className="db-empty">尚無工作流，請至編輯器建立</div>
            ) : (
              <div className="db-workflow-list">
                {workflows.map(wf => (
                  <div key={wf.id} className="db-workflow-card">
                    <div className="db-workflow-info">
                      <div className="db-workflow-name">{wf.name}</div>
                      <div className="db-workflow-meta">更新：{formatDate(wf.updated_at)}</div>
                    </div>
                    <button
                      className="db-run-btn"
                      onClick={() => handleRun(wf)}
                      disabled={!!runningId}
                    >
                      {runningId === wf.id ? '執行中...' : '執行'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
