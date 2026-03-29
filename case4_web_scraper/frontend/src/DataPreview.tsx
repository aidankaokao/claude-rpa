import './DataPreview.css'

interface Props {
  rows: Record<string, string>[]
}

const INTERNAL = new Set(['_page'])

export default function DataPreview({ rows }: Props) {
  // 動態欄位：從第一筆資料取，保留 _page 顯示為「頁面」
  const fields = rows.length > 0
    ? Object.keys(rows[0]).filter(k => !INTERNAL.has(k))
    : []

  if (rows.length === 0) {
    return (
      <div className="dp-root">
        <div className="dp-empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
          <span>設定規則後開始爬取，資料會即時顯示在這裡</span>
        </div>
      </div>
    )
  }

  return (
    <div className="dp-root">
      <div className="dp-header">
        <span className="dp-count">{rows.length} 筆資料</span>
        <span className="dp-fields">{fields.join(' · ')}</span>
      </div>
      <div className="dp-table-wrap">
        <table className="dp-table">
          <thead>
            <tr>
              <th className="dp-th dp-page-col">頁</th>
              {fields.map(f => (
                <th key={f} className="dp-th">{f}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="dp-tr">
                <td className="dp-td dp-page-col dp-muted">{row._page ?? '—'}</td>
                {fields.map(f => (
                  <td key={f} className="dp-td">{row[f] ?? ''}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
