import { useState } from 'react'
import './VarInspector.css'

interface Props {
  variables: Record<string, unknown>
  running:   boolean
  onChange:  (vars: Record<string, unknown>) => void
}

export default function VarInspector({ variables, running, onChange }: Props) {
  const [editKey, setEditKey]   = useState<string | null>(null)
  const [editVal, setEditVal]   = useState('')
  const [newKey,  setNewKey]    = useState('')
  const [newVal,  setNewVal]    = useState('')
  const [adding,  setAdding]    = useState(false)

  const entries = Object.entries(variables)

  const startEdit = (k: string, v: unknown) => {
    setEditKey(k)
    setEditVal(typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''))
  }

  const commitEdit = (k: string) => {
    const parsed = tryParse(editVal)
    onChange({ ...variables, [k]: parsed })
    setEditKey(null)
  }

  const deleteVar = (k: string) => {
    const next = { ...variables }
    delete next[k]
    onChange(next)
  }

  const commitAdd = () => {
    if (!newKey.trim()) return
    onChange({ ...variables, [newKey.trim()]: tryParse(newVal) })
    setNewKey('')
    setNewVal('')
    setAdding(false)
  }

  return (
    <div className="vi-wrap">
      <div className="vi-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h16M4 12h16M4 17h7"/>
        </svg>
        變數檢查器
        {running && <span className="vi-live">LIVE</span>}
        {!running && (
          <button className="vi-add-btn" onClick={() => setAdding(v => !v)} title="新增變數">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
          </button>
        )}
      </div>

      <div className="vi-list">
        {entries.length === 0 && !adding && (
          <div className="vi-empty">執行後顯示變數，或點 + 手動新增</div>
        )}

        {entries.map(([k, v]) => (
          <div key={k} className={`vi-row ${editKey === k ? 'editing' : ''}`}>
            <span className="vi-key">{k}</span>
            {editKey === k
              ? <input
                  className="vi-edit-input"
                  value={editVal}
                  autoFocus
                  onChange={e => setEditVal(e.target.value)}
                  onBlur={() => commitEdit(k)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') commitEdit(k)
                    if (e.key === 'Escape') setEditKey(null)
                  }}
                />
              : <span
                  className="vi-val"
                  onClick={() => !running && startEdit(k, v)}
                  title={running ? '' : '點擊編輯'}
                >
                  {formatVal(v)}
                </span>
            }
            {!running && editKey !== k && (
              <button className="vi-del-btn" onClick={() => deleteVar(k)} title="刪除">✕</button>
            )}
          </div>
        ))}

        {adding && (
          <div className="vi-add-row">
            <input
              className="vi-edit-input vi-new-key"
              placeholder="變數名稱"
              value={newKey}
              autoFocus
              onChange={e => setNewKey(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') commitAdd(); if (e.key === 'Escape') setAdding(false) }}
            />
            <input
              className="vi-edit-input"
              placeholder="值（數字/文字/true/false）"
              value={newVal}
              onChange={e => setNewVal(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') commitAdd(); if (e.key === 'Escape') setAdding(false) }}
            />
            <button className="vi-confirm-btn" onClick={commitAdd}>✓</button>
          </div>
        )}
      </div>
    </div>
  )
}

function formatVal(v: unknown): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

function tryParse(s: string): unknown {
  const t = s.trim()
  if (t === 'true')  return true
  if (t === 'false') return false
  if (t === 'null')  return null
  const n = Number(t)
  if (t !== '' && !isNaN(n)) return n
  try { return JSON.parse(t) } catch { return t }
}
