import type { WorkflowDef, NodeResult } from './App'
import './ExecutionMonitor.css'

interface Props {
  wf:      WorkflowDef | null
  results: Record<string, NodeResult>
}

type Status = NodeResult['status']

const STATUS_COLOR: Record<Status, string> = {
  pending: '#3a4a5a', running: '#c8a96e', success: '#4caf7d',
  failed:  '#e05c5c', skipped: '#4a5568',
}
const STATUS_LABEL: Record<Status, string> = {
  pending: '等待', running: '執行中', success: '成功', failed: '失敗', skipped: '跳過',
}

export default function ExecutionMonitor({ wf, results }: Props) {
  if (!wf) {
    return (
      <div className="em-wrap">
        <div className="em-header">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/>
            <line x1="12" y1="7" x2="5" y2="17"/><line x1="12" y1="7" x2="19" y2="17"/>
          </svg>
          節點執行狀態
        </div>
        <div className="em-empty">從左側載入或編寫工作流後，執行結果會顯示在這裡</div>
      </div>
    )
  }

  // 找出連線關係以決定繪製順序（簡單地用 topological 顯示）
  const nodeMap = Object.fromEntries(wf.nodes.map(n => [n.id, n]))

  return (
    <div className="em-wrap">
      <div className="em-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/>
          <line x1="12" y1="7" x2="5" y2="17"/><line x1="12" y1="7" x2="19" y2="17"/>
        </svg>
        節點執行狀態
        <span className="em-wf-name">{wf.name}</span>
      </div>

      <div className="em-graph">
        {wf.nodes.map((node, idx) => {
          const r      = results[node.id]
          const status: Status = r?.status ?? 'pending'
          const color  = STATUS_COLOR[status]
          const isRunning = status === 'running'

          // 找出這個節點的入邊（來自哪些節點）
          const parents = wf.edges.filter(e => e.to_node === node.id)
          // 找出出邊
          const children = wf.edges.filter(e => e.from_node === node.id)

          return (
            <div key={node.id} className="em-node-row">
              {/* 連線箭頭（如果有父節點） */}
              {parents.length > 0 && (
                <div className="em-arrow">↓</div>
              )}

              <div className={`em-node ${isRunning ? 'running' : ''}`}
                style={{ '--node-color': color } as React.CSSProperties}>
                <div className="em-node-head">
                  <span className="em-node-dot" style={{ background: color, boxShadow: isRunning ? `0 0 8px ${color}` : 'none' }} />
                  <span className="em-node-label">{node.label || node.id}</span>
                  <span className="em-node-action">{node.action}</span>
                  <span className="em-node-status" style={{ color }}>{STATUS_LABEL[status]}</span>
                  {r?.elapsed_ms ? <span className="em-node-ms">{r.elapsed_ms}ms</span> : null}
                </div>

                {/* 條件邊標籤 */}
                {children.some(e => e.condition) && (
                  <div className="em-conditions">
                    {children.filter(e => e.condition).map((e, i) => (
                      <span key={i} className="em-cond-tag">
                        → {nodeMap[e.to_node]?.label || e.to_node}
                        <code> if {e.condition}</code>
                      </span>
                    ))}
                  </div>
                )}

                {/* 輸出變數 */}
                {r?.output && Object.keys(r.output).length > 0 && (
                  <div className="em-outputs">
                    {Object.entries(r.output).map(([k, v]) => (
                      <span key={k} className="em-var">
                        <span className="em-var-k">{k}</span>
                        <span className="em-var-v">{JSON.stringify(v)}</span>
                      </span>
                    ))}
                  </div>
                )}

                {r?.message && status === 'failed' && (
                  <div className="em-error">{r.message}</div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
