import React, { useState, useEffect, useCallback } from 'react'
import './Schedules.css'

const API = 'http://localhost:8010'

interface Schedule {
  id: string
  name: string
  workflow_id: string
  workflow_name: string
  schedule_type: string
  interval_seconds: number
  scheduled_time: string | null
  enabled: boolean
  running: boolean
  last_run: string | null
  created_at: string
}

interface Workflow {
  id: string
  name: string
}

const formatDate = (dt: string | null) => {
  if (!dt) return '從未'
  try {
    return new Date(dt).toLocaleString('zh-TW', {
      month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    })
  } catch { return dt }
}

const formatInterval = (sec: number) => {
  if (sec < 60) return `${sec} 秒`
  if (sec < 3600) return `${Math.round(sec / 60)} 分鐘`
  return `${Math.round(sec / 3600)} 小時`
}

export default function Schedules() {
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [showForm, setShowForm] = useState(false)
  const [formName, setFormName] = useState('')
  const [formWfId, setFormWfId] = useState('')
  const [formType, setFormType] = useState<'interval' | 'daily'>('interval')
  const [formInterval, setFormInterval] = useState('60')
  const [formTime, setFormTime] = useState('09:00')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    try {
      const [schRes, wfRes] = await Promise.all([
        fetch(`${API}/schedules`),
        fetch(`${API}/workflows`),
      ])
      if (schRes.ok) setSchedules(await schRes.json())
      if (wfRes.ok) setWorkflows(await wfRes.json())
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    loadData()
    const t = setInterval(loadData, 8000)
    return () => clearInterval(t)
  }, [loadData])

  const handleCreate = async () => {
    if (!formName.trim() || !formWfId || !formInterval) {
      setError('請填入所有欄位')
      return
    }
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`${API}/schedules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          workflow_id: formWfId,
          schedule_type: formType,
          interval_seconds: formType === 'interval' ? parseInt(formInterval, 10) : 60,
          scheduled_time: formType === 'daily' ? formTime : null,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        setError(err.detail || '建立失敗')
      } else {
        setShowForm(false)
        setFormName('')
        setFormWfId('')
        setFormType('interval')
        setFormInterval('60')
        setFormTime('09:00')
        loadData()
      }
    } catch {
      setError('伺服器未連線')
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (sched: Schedule) => {
    try {
      await fetch(`${API}/schedules/${sched.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !sched.enabled }),
      })
      loadData()
    } catch { /* ignore */ }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('確定刪除此排程？')) return
    try {
      await fetch(`${API}/schedules/${id}`, { method: 'DELETE' })
      loadData()
    } catch { /* ignore */ }
  }

  return (
    <div className="sc-root">
      <div className="sc-inner">
        <div className="sc-header">
          <div className="sc-header-title">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
              strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
              <circle cx="12" cy="16" r="2" />
            </svg>
            排程管理
          </div>
          <button className="sc-add-btn" onClick={() => { setShowForm(v => !v); setError('') }}>
            {showForm ? '取消' : '+ 新增排程'}
          </button>
        </div>

        {/* Create form */}
        {showForm && (
          <div className="sc-form">
            <div className="sc-form-title">新增排程</div>
            <div className="sc-form-fields">
              <div className="sc-field">
                <label className="sc-label">排程名稱</label>
                <input
                  className="sc-input"
                  placeholder="我的排程"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                />
              </div>
              <div className="sc-field">
                <label className="sc-label">工作流</label>
                <select
                  className="sc-select"
                  value={formWfId}
                  onChange={e => setFormWfId(e.target.value)}
                >
                  <option value="">— 選擇工作流 —</option>
                  {workflows.map(wf => (
                    <option key={wf.id} value={wf.id}>{wf.name}</option>
                  ))}
                </select>
              </div>
              <div className="sc-field">
                <label className="sc-label">執行方式</label>
                <div className="sc-type-toggle">
                  <button
                    className={`sc-type-btn${formType === 'interval' ? ' active' : ''}`}
                    onClick={() => setFormType('interval')}
                    type="button"
                  >
                    固定間隔
                  </button>
                  <button
                    className={`sc-type-btn${formType === 'daily' ? ' active' : ''}`}
                    onClick={() => setFormType('daily')}
                    type="button"
                  >
                    每天定時
                  </button>
                </div>
              </div>
            </div>
            <div className="sc-form-fields sc-form-fields-bottom">
              {formType === 'interval' ? (
                <div className="sc-field">
                  <label className="sc-label">間隔（秒）</label>
                  <input
                    className="sc-input"
                    type="number"
                    min="10"
                    placeholder="60"
                    value={formInterval}
                    onChange={e => setFormInterval(e.target.value)}
                  />
                </div>
              ) : (
                <div className="sc-field">
                  <label className="sc-label">執行時間（HH:MM）</label>
                  <input
                    className="sc-input"
                    type="time"
                    value={formTime}
                    onChange={e => setFormTime(e.target.value)}
                  />
                </div>
              )}
            </div>
            {error && <div className="sc-error">{error}</div>}
            <div className="sc-form-actions">
              <button className="sc-btn sc-btn-primary" onClick={handleCreate} disabled={saving}>
                {saving ? '儲存中...' : '建立排程'}
              </button>
            </div>
          </div>
        )}

        {/* Schedule list */}
        {schedules.length === 0 ? (
          <div className="sc-empty">
            尚無排程。點擊「新增排程」開始自動化執行。
          </div>
        ) : (
          <div className="sc-list">
            {schedules.map(sched => (
              <div key={sched.id} className={`sc-card${sched.enabled ? ' enabled' : ''}`}>
                <div className="sc-card-left">
                  <div className="sc-card-name">{sched.name}</div>
                  <div className="sc-card-meta">
                    <span className="sc-meta-item">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                        strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
                        <circle cx="6" cy="12" r="2" /><circle cx="18" cy="6" r="2" />
                        <circle cx="18" cy="18" r="2" />
                        <line x1="8" y1="11.5" x2="16" y2="7" />
                        <line x1="8" y1="12.5" x2="16" y2="17" />
                      </svg>
                      {sched.workflow_name}
                    </span>
                    <span className="sc-meta-item">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                        strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      {sched.schedule_type === 'daily' && sched.scheduled_time
                        ? `每天 ${sched.scheduled_time}`
                        : `每 ${formatInterval(sched.interval_seconds)}`}
                    </span>
                    <span className="sc-meta-item">上次：{formatDate(sched.last_run)}</span>
                  </div>
                </div>
                <div className="sc-card-right">
                  <div
                    className={`sc-running-badge${sched.running ? ' active' : ''}`}
                    title={sched.running ? '運行中' : '已停止'}
                  >
                    <span className="sc-running-dot" />
                    {sched.running ? '運行中' : '已停止'}
                  </div>
                  <button
                    className={`sc-toggle-btn${sched.enabled ? ' on' : ' off'}`}
                    onClick={() => handleToggle(sched)}
                    title={sched.enabled ? '停用' : '啟用'}
                  >
                    {sched.enabled ? '啟用' : '停用'}
                  </button>
                  <button
                    className="sc-delete-btn"
                    onClick={() => handleDelete(sched.id)}
                    title="刪除"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                      strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14H6L5 6" />
                      <path d="M10 11v6M14 11v6" />
                      <path d="M9 6V4h6v2" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
