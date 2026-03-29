import { useEffect, useState } from 'react'
import './WorkflowList.css'

interface WorkflowMeta {
  id: string
  name: string
  updated_at: string
}

interface Props {
  onLoad: (wfId: string) => void
  refreshTrigger: number
}

const API = 'http://localhost:8008'

export default function WorkflowList({ onLoad, refreshTrigger }: Props) {
  const [workflows, setWorkflows] = useState<WorkflowMeta[]>([])
  const [loading, setLoading]     = useState(false)

  async function fetchWorkflows() {
    setLoading(true)
    try {
      const res = await fetch(`${API}/workflows`)
      const data = await res.json()
      setWorkflows(data.workflows ?? [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchWorkflows()
  }, [refreshTrigger])

  async function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    try {
      await fetch(`${API}/workflows/${id}`, { method: 'DELETE' })
      setWorkflows(wfs => wfs.filter(w => w.id !== id))
    } catch {
      // ignore
    }
  }

  return (
    <div className="wl-root">
      <div className="wl-header">
        <span className="wl-title">已儲存工作流</span>
        <button className="wl-refresh-btn" onClick={fetchWorkflows} title="重新整理" disabled={loading}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
          </svg>
        </button>
      </div>

      {loading && <div className="wl-loading">載入中…</div>}

      {!loading && workflows.length === 0 && (
        <div className="wl-empty">尚無已儲存的工作流</div>
      )}

      <div className="wl-list">
        {workflows.map(wf => (
          <div
            key={wf.id}
            className="wl-item"
            onClick={() => onLoad(wf.id)}
            title={`載入：${wf.name}`}
          >
            <div className="wl-item-name">{wf.name}</div>
            <div className="wl-item-meta">{wf.id}</div>
            <button
              className="wl-delete-btn"
              onClick={e => handleDelete(wf.id, e)}
              title="刪除"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
