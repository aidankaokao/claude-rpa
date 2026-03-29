import './ScreenPreview.css'

interface Props {
  screenshot: string | null
  mode: 'live' | 'match' | 'ocr'
  loading: boolean
}

const modeLabel: Record<string, string> = {
  live:  '即時預覽',
  match: '模板匹配結果',
  ocr:   'OCR 辨識結果',
}

export default function ScreenPreview({ screenshot, mode, loading }: Props) {
  return (
    <div className="sp-wrap">
      {loading && (
        <div className="sp-loading">
          <div className="sp-spinner" />
          <span>處理中…</span>
        </div>
      )}

      {screenshot
        ? <img className="sp-img" src={`data:image/jpeg;base64,${screenshot}`} alt="screen" />
        : (
          <div className="sp-empty">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.25 }}>
              <rect x="2" y="3" width="20" height="14" rx="2"/>
              <line x1="8" y1="21" x2="16" y2="21"/>
              <line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
            <span>等待螢幕串流…</span>
          </div>
        )
      }

      <div className={`sp-badge sp-badge--${mode}`}>{modeLabel[mode]}</div>
    </div>
  )
}
