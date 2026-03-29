import React, { useState } from 'react'
import './WorkflowViewer.css'

interface UIElement {
  type: string
  text: string
  description: string
}

interface Analysis {
  elements: UIElement[]
  page_description: string
}

interface WorkflowViewerProps {
  screenshot: string
  analysis: Analysis | null
  wfJson: string
  onWfJsonChange: (v: string) => void
}

type Tab = 'screenshot' | 'json'

export default function WorkflowViewer({
  screenshot,
  analysis,
  wfJson,
  onWfJsonChange,
}: WorkflowViewerProps) {
  const [tab, setTab] = useState<Tab>('json')

  // Validate JSON for visual feedback
  let jsonError = ''
  if (wfJson.trim()) {
    try {
      JSON.parse(wfJson)
    } catch (e) {
      jsonError = (e as Error).message
    }
  }

  return (
    <div className="wv-root">
      {/* Tab switcher */}
      <div className="wv-tabs">
        <button
          className={`wv-tab ${tab === 'screenshot' ? 'wv-tab-active' : ''}`}
          onClick={() => setTab('screenshot')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
          截圖預覽
        </button>
        <button
          className={`wv-tab ${tab === 'json' ? 'wv-tab-active' : ''}`}
          onClick={() => setTab('json')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="16 18 22 12 16 6"/>
            <polyline points="8 6 2 12 8 18"/>
          </svg>
          工作流 JSON
        </button>
      </div>

      {/* Screenshot preview */}
      {tab === 'screenshot' && (
        <div className="wv-screenshot-area">
          {screenshot ? (
            <div className="wv-screenshot-container">
              <img
                className="wv-screenshot"
                src={`data:image/jpeg;base64,${screenshot}`}
                alt="screen preview"
              />
              {/* Overlay element labels */}
              {analysis && analysis.elements.length > 0 && (
                <div className="wv-element-overlay">
                  {analysis.elements.slice(0, 8).map((el, i) => (
                    <div key={i} className="wv-overlay-badge">
                      <span className="wv-overlay-index">{i + 1}</span>
                      <span className="wv-overlay-text">{el.type}: {el.text || el.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="wv-no-screenshot">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <polyline points="21 15 16 10 5 21"/>
              </svg>
              <p>尚未截圖</p>
              <p className="wv-hint">點擊左側「截圖」按鈕擷取目前螢幕</p>
            </div>
          )}
        </div>
      )}

      {/* JSON editor */}
      {tab === 'json' && (
        <div className="wv-json-area">
          {jsonError && (
            <div className="wv-json-error">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              JSON 格式錯誤：{jsonError}
            </div>
          )}
          <textarea
            className="wv-json-editor"
            value={wfJson}
            onChange={e => onWfJsonChange(e.target.value)}
            placeholder={`{\n  "id": "wf_generated",\n  "name": "AI 生成的工作流",\n  "variables": {},\n  "nodes": [],\n  "edges": []\n}`}
            spellCheck={false}
          />
          {!wfJson.trim() && (
            <div className="wv-json-hint">
              在左側輸入任務描述，點擊「AI 生成工作流」按鈕，LLM 將自動生成此 JSON。
              你也可以直接在此處手動編輯。
            </div>
          )}
        </div>
      )}
    </div>
  )
}
