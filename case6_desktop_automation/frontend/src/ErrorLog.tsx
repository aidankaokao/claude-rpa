import { useState } from 'react'
import type { AutomationStep, StepResult } from './App'
import './ErrorLog.css'

interface Props {
  errors:  AutomationStep[]
  results: Record<string, StepResult>
}

export default function ErrorLog({ errors, results }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const sel = selected ? results[selected] : null

  return (
    <div className="el-wrap">
      <div className="el-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        錯誤日誌
        {errors.length > 0 && (
          <span className="el-count">{errors.length}</span>
        )}
      </div>

      {errors.length === 0
        ? <div className="el-empty">無錯誤</div>
        : (
          <div className="el-body">
            <div className="el-list">
              {errors.map((step, idx) => {
                const r = results[step.id]
                return (
                  <div
                    key={step.id}
                    className={`el-item ${selected === step.id ? 'active' : ''}`}
                    onClick={() => setSelected(selected === step.id ? null : step.id)}
                  >
                    <span className="el-idx">#{idx + 1}</span>
                    <div className="el-info">
                      <div className="el-step-name">{step.label}</div>
                      {r?.message && <div className="el-msg">{r.message}</div>}
                    </div>
                    {r?.elapsed_ms ? <span className="el-ms">{r.elapsed_ms}ms</span> : null}
                  </div>
                )
              })}
            </div>

            {sel?.screenshot && (
              <div className="el-shot-wrap">
                <img
                  className="el-shot"
                  src={`data:image/jpeg;base64,${sel.screenshot}`}
                  alt="error screenshot"
                />
              </div>
            )}
          </div>
        )
      }
    </div>
  )
}
