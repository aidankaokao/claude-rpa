import './ScreenPreview.css'

interface Props {
  screenshot: string | null
  url:        string
  title:      string
  lastError:  string | null
  lastText:   string | null
  running:    boolean
}

export default function ScreenPreview({ screenshot, url, title, lastError, lastText, running }: Props) {
  return (
    <div className="sp-root">
      {/* 截圖區 */}
      <div className="sp-viewport">
        {screenshot ? (
          <img
            className="sp-img"
            src={`data:image/png;base64,${screenshot}`}
            alt="瀏覽器截圖"
          />
        ) : (
          <div className="sp-placeholder">
            {!running ? (
              <>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                </svg>
                <span>請先啟動瀏覽器</span>
              </>
            ) : (
              <>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2"/>
                  <circle cx="8.5" cy="8.5" r="1.5"/>
                  <polyline points="21 15 16 10 5 21"/>
                </svg>
                <span>執行動作後截圖會出現在這裡</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* 狀態列 */}
      {(url || lastError || lastText) && (
        <div className="sp-statusbar">
          {url && (
            <div className="sp-status-url">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
              </svg>
              <span>{url}</span>
              {title && <span className="sp-status-title"> — {title}</span>}
            </div>
          )}
          {lastError && (
            <div className="sp-status-error">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {lastError}
            </div>
          )}
          {lastText && !lastError && (
            <div className="sp-status-text">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/>
              </svg>
              {lastText.slice(0, 120)}{lastText.length > 120 ? '…' : ''}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
