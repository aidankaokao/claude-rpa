import { useState, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react'
import './HistoryList.css'

interface ExecRecord {
  id:            string
  workflow_id:   string
  workflow_name: string
  status:        string
  started_at:    string
  finished_at:   string
}

interface Props { onLoad: (wfId: string) => void }

export interface HistoryListRef { refresh: () => void }

const HistoryList = forwardRef<HistoryListRef, Props>(({ onLoad }, ref) => {
  const [list, setList] = useState<ExecRecord[]>([])

  const fetch_ = useCallback(async () => {
    const res  = await fetch('http://localhost:8007/executions')
    const data = await res.json()
    setList(data.executions ?? [])
  }, [])

  useImperativeHandle(ref, () => ({ refresh: fetch_ }), [fetch_])

  useEffect(() => {
    fetch_()
    const id = setInterval(fetch_, 8000)
    return () => clearInterval(id)
  }, [fetch_])

  const deleteOne = async (e: React.MouseEvent, execId: string) => {
    e.stopPropagation()
    await fetch(`http://localhost:8007/executions/${execId}`, { method: 'DELETE' })
    setList(prev => prev.filter(r => r.id !== execId))
  }

  const clearAll = async () => {
    if (!confirm('確定清除所有執行歷史？')) return
    await fetch('http://localhost:8007/executions', { method: 'DELETE' })
    setList([])
  }

  return (
    <div className="hl-wrap">
      <div className="hl-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
        </svg>
        執行歷史
        {list.length > 0 && (
          <button className="hl-clear-btn" onClick={clearAll} title="清除全部">全部刪除</button>
        )}
      </div>

      <div className="hl-list">
        {list.length === 0
          ? <div className="hl-empty">尚無執行紀錄</div>
          : list.map(r => (
            <div key={r.id} className="hl-item" onClick={() => onLoad(r.workflow_id)}>
              <span className={`hl-dot ${r.status}`} />
              <div className="hl-info">
                <div className="hl-name">{r.workflow_name}</div>
                <div className="hl-time">{r.started_at.slice(0, 19).replace('T', ' ')}</div>
              </div>
              <span className={`hl-status ${r.status}`}>{r.status}</span>
              <button
                className="hl-del-btn"
                onClick={e => deleteOne(e, r.id)}
                title="刪除此筆"
              >✕</button>
            </div>
          ))
        }
      </div>
    </div>
  )
})

HistoryList.displayName = 'HistoryList'
export default HistoryList
