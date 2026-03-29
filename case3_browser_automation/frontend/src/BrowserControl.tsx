import './BrowserControl.css'

interface Props {
  running: boolean
  url:     string
  title:   string
  loading: boolean
  onStart: () => void
  onStop:  () => void
}

export default function BrowserControl({ running, url, title, loading, onStart, onStop }: Props) {
  return (
    <div className="bc-root">
      <div className="bc-header">
        <span className="bc-section-label">瀏覽器狀態</span>
        <div className={`bc-status-badge ${running ? 'running' : 'stopped'}`}>
          <span className="bc-status-dot" />
          {running ? '執行中' : '已停止'}
        </div>
      </div>

      {running && url && (
        <div className="bc-page-info">
          <div className="bc-url" title={url}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
            </svg>
            <span>{url}</span>
          </div>
          {title && <div className="bc-title">{title}</div>}
        </div>
      )}

      <div className="bc-btn-row">
        {!running ? (
          <button
            className="bc-btn primary"
            onClick={onStart}
            disabled={loading}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="5 3 19 12 5 21 5 3"/>
            </svg>
            啟動瀏覽器
          </button>
        ) : (
          <button
            className="bc-btn danger"
            onClick={onStop}
            disabled={loading}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2"/>
            </svg>
            關閉瀏覽器
          </button>
        )}
      </div>
    </div>
  )
}
