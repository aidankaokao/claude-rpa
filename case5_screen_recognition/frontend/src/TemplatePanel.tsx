import { useState, useEffect, useRef } from 'react'
import type { TemplateInfo } from './App'
import './TemplatePanel.css'

interface Props {
  onMatch: (templateName: string, threshold: number) => void
  loading: boolean
}

export default function TemplatePanel({ onMatch, loading }: Props) {
  const [templates,  setTemplates]  = useState<TemplateInfo[]>([])
  const [selected,   setSelected]   = useState<string>('')
  const [threshold,  setThreshold]  = useState(0.8)
  const [uploading,  setUploading]  = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const fetchList = async () => {
    const res  = await fetch('http://localhost:8005/templates')
    const data = await res.json()
    setTemplates(data.templates ?? [])
  }

  useEffect(() => { fetchList() }, [])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const fd = new FormData()
    fd.append('file', file)
    await fetch('http://localhost:8005/templates/upload', { method: 'POST', body: fd })
    await fetchList()
    setUploading(false)
    e.target.value = ''
  }

  const handleDelete = async (name: string) => {
    await fetch(`http://localhost:8005/templates/${name}`, { method: 'DELETE' })
    if (selected === name) setSelected('')
    await fetchList()
  }

  const canMatch = !!selected && !loading

  return (
    <div className="tp-panel">
      <div className="tp-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <polyline points="21 15 16 10 5 21"/>
        </svg>
        模板匹配
      </div>

      {/* upload */}
      <div className="tp-upload-row">
        <button className="tp-upload-btn" onClick={() => fileRef.current?.click()} disabled={uploading}>
          {uploading
            ? <><span className="tp-mini-spin" /> 上傳中…</>
            : <>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                上傳模板圖片
              </>
          }
        </button>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleUpload} />
      </div>

      {/* template list */}
      <div className="tp-list">
        {templates.length === 0
          ? <div className="tp-empty">尚無模板，請上傳圖片</div>
          : templates.map(t => (
            <div
              key={t.name}
              className={`tp-item ${selected === t.name ? 'selected' : ''}`}
              onClick={() => setSelected(t.name)}
            >
              <img className="tp-thumb" src={`data:image/png;base64,${t.preview}`} alt={t.name} />
              <div className="tp-meta">
                <div className="tp-name">{t.name}</div>
                <div className="tp-size">{t.width} × {t.height}</div>
              </div>
              <button
                className="tp-del"
                onClick={e => { e.stopPropagation(); handleDelete(t.name) }}
                title="刪除"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          ))
        }
      </div>

      {/* threshold + match */}
      <div className="tp-controls">
        <div className="tp-thresh-row">
          <label className="tp-label">相似度門檻</label>
          <span className="tp-thresh-val">{threshold.toFixed(2)}</span>
        </div>
        <input
          type="range" min={0.5} max={1} step={0.01}
          value={threshold}
          onChange={e => setThreshold(parseFloat(e.target.value))}
          className="tp-slider"
        />
        <button
          className="tp-match-btn"
          disabled={!canMatch}
          onClick={() => onMatch(selected, threshold)}
        >
          {loading ? '比對中…' : '開始比對'}
        </button>
      </div>
    </div>
  )
}
