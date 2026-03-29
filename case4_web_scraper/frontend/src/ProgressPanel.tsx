import type { ScrapeStatus } from './App'
import './ProgressPanel.css'

interface Props {
  status:    ScrapeStatus
  lastError: string | null
  hasData:   boolean
  onStop:    () => void
  onExport:  (format: 'csv' | 'json') => void
}

export default function ProgressPanel({ status, lastError, hasData, onStop, onExport }: Props) {
  const stateLabel = status.running ? '爬取中'
    : status.done    ? '完成'
    : lastError      ? '錯誤'
    : '待機'

  const stateClass = status.running ? 'running'
    : status.done    ? 'done'
    : lastError      ? 'error'
    : 'idle'

  return (
    <div className="pp-root">
      <div className="pp-header">
        <span className="pp-section-label">執行狀態</span>
        <div className={`pp-badge ${stateClass}`}>
          <span className="pp-dot" />
          {stateLabel}
        </div>
      </div>

      <div className="pp-stats">
        <div className="pp-stat">
          <span className="pp-stat-label">頁面</span>
          <span className="pp-stat-value">
            {status.current_page}
            {status.running && <span className="pp-muted"> 頁</span>}
          </span>
        </div>
        <div className="pp-stat">
          <span className="pp-stat-label">資料列</span>
          <span className="pp-stat-value">{status.total_rows}</span>
        </div>
        <div className="pp-stat">
          <span className="pp-stat-label">錯誤</span>
          <span className={`pp-stat-value ${status.errors > 0 ? 'danger' : ''}`}>
            {status.errors}
          </span>
        </div>
      </div>

      {status.current_url && (
        <div className="pp-url" title={status.current_url}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
          </svg>
          <span>{status.current_url}</span>
        </div>
      )}

      {lastError && (
        <div className="pp-error">{lastError}</div>
      )}

      <div className="pp-actions">
        {status.running && (
          <button className="pp-btn stop" onClick={onStop}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <rect x="3" y="3" width="18" height="18" rx="2"/>
            </svg>
            停止
          </button>
        )}
        <button
          className="pp-btn export"
          disabled={!hasData}
          onClick={() => onExport('csv')}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          CSV
        </button>
        <button
          className="pp-btn export"
          disabled={!hasData}
          onClick={() => onExport('json')}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          JSON
        </button>
      </div>
    </div>
  )
}
