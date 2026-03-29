import React from 'react'
import './Workflows.css'

interface WorkflowService {
  caseNum: string
  port: number
  title: string
  desc: string
  tags: string[]
}

const WORKFLOW_SERVICES: WorkflowService[] = [
  {
    caseNum: 'Case 7',
    port: 8007,
    title: '工作流執行引擎',
    desc: '以 DAG（有向無環圖）為基礎的工作流執行引擎。支援 click、type、screenshot、condition 等節點，並提供 WebSocket 即時推送執行進度。',
    tags: ['FastAPI', 'DAG', 'WebSocket', 'SQLite'],
  },
  {
    caseNum: 'Case 8',
    port: 8008,
    title: '視覺化工作流編輯器',
    desc: '以 React Flow 建構的拖拉式工作流編輯器，可視覺化設計並直接執行工作流。整合 Case 7 執行引擎，提供即時節點狀態顯示。',
    tags: ['React Flow', 'TypeScript', 'Vite', 'WebSocket'],
  },
]

export default function Workflows() {
  return (
    <div className="wf-root">
      <p className="wf-intro">
        工作流模組整合了 Case 7（執行引擎）與 Case 8（視覺化編輯器）。
        請確保對應後端已啟動，再點擊「開啟」進入完整介面。
      </p>

      <div className="wf-cards">
        {WORKFLOW_SERVICES.map(svc => (
          <div className="wf-card" key={svc.port}>
            <div className="wf-card-badge">{svc.caseNum}</div>
            <div className="wf-card-title">{svc.title}</div>
            <div className="wf-card-port">localhost:{svc.port}</div>
            <div className="wf-card-desc">{svc.desc}</div>
            <div className="wf-card-tags">
              {svc.tags.map(t => (
                <span className="wf-tag" key={t}>{t}</span>
              ))}
            </div>
            <div className="wf-card-actions">
              <button
                className="wf-btn-primary"
                onClick={() => window.open(`http://localhost:${svc.port}`, '_blank')}
              >
                開啟介面
              </button>
              <button
                className="wf-btn-docs"
                onClick={() => window.open(`http://localhost:${svc.port}/docs`, '_blank')}
              >
                API 文件
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
