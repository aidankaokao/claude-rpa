import { useState } from 'react'
import type { AutomationStep, StepResult, StepStatus } from './App'
import './StepTracker.css'

interface Props {
  steps:   AutomationStep[]
  results: Record<string, StepResult>
}

const STATUS_ICON: Record<StepStatus, string> = {
  pending: '○', running: '◌', success: '✓', failed: '✕', skipped: '—',
}

export default function StepTracker({ steps, results }: Props) {
  const [selected, setSelected] = useState<string | null>(null)

  const sel = selected ? results[selected] : null

  return (
    <div className="st-wrap">
      <div className="st-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
        </svg>
        步驟執行追蹤
      </div>

      {steps.length === 0
        ? <div className="st-empty">尚未設定步驟</div>
        : (
          <div className="st-body">
            {/* step list */}
            <div className="st-list">
              {steps.map((step, idx) => {
                const r      = results[step.id]
                const status: StepStatus = r?.status ?? 'pending'
                return (
                  <div
                    key={step.id}
                    className={`st-item st-item--${status} ${selected === step.id ? 'active' : ''}`}
                    onClick={() => setSelected(selected === step.id ? null : step.id)}
                  >
                    <span className="st-icon">{STATUS_ICON[status]}</span>
                    <span className="st-idx">{idx + 1}</span>
                    <span className="st-label">{step.label}</span>
                    {r?.elapsed_ms ? (
                      <span className="st-ms">{r.elapsed_ms}ms</span>
                    ) : null}
                  </div>
                )
              })}
            </div>

            {/* screenshot preview */}
            <div className="st-preview">
              {sel?.screenshot
                ? (
                  <>
                    <img
                      className="st-shot"
                      src={`data:image/jpeg;base64,${sel.screenshot}`}
                      alt="step screenshot"
                    />
                    {sel.message && <div className="st-msg">{sel.message}</div>}
                  </>
                )
                : (
                  <div className="st-no-preview">
                    {steps.length > 0
                      ? '點擊左側步驟查看截圖'
                      : '等待執行…'
                    }
                  </div>
                )
              }
            </div>
          </div>
        )
      }
    </div>
  )
}
