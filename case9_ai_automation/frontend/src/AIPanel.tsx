import React, { useState } from 'react'
import type { LLMConfig } from './App'
import './AIPanel.css'

interface UIElement {
  type: string
  text: string
  description: string
}

interface Analysis {
  elements: UIElement[]
  page_description: string
}

interface AIPanelProps {
  screenshot: string
  analysis: Analysis | null
  task: string
  generating: boolean
  generatedChunks: string
  llmError: string
  llmConfig: LLMConfig
  onTaskChange: (v: string) => void
  onLlmConfigChange: (c: LLMConfig) => void
  onCapture: () => void
  onAnalyze: () => void
  onGenerate: () => void
}

const TYPE_COLORS: Record<string, string> = {
  button: '#c8a96e',
  input:  '#7ab8f5',
  text:   '#8ecf9a',
  image:  '#d4a0e0',
  menu:   '#f5b87a',
  other:  '#6b7a90',
}

export default function AIPanel({
  screenshot,
  analysis,
  task,
  generating,
  generatedChunks,
  llmError,
  llmConfig,
  onTaskChange,
  onLlmConfigChange,
  onCapture,
  onAnalyze,
  onGenerate,
}: AIPanelProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)

  const updateConfig = (key: keyof LLMConfig, value: string) =>
    onLlmConfigChange({ ...llmConfig, [key]: value })

  return (
    <div className="aip-root">
      {/* LLM Settings */}
      <div className="aip-section">
        <button className="aip-settings-toggle" onClick={() => setSettingsOpen(o => !o)}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
          LLM 連線設定
          <span className="aip-settings-arrow">{settingsOpen ? '▲' : '▼'}</span>
        </button>

        {settingsOpen && (
          <div className="aip-settings-body">
            <label className="aip-field">
              <span className="aip-field-label">Base URL</span>
              <input
                className="aip-field-input"
                value={llmConfig.base_url}
                onChange={e => updateConfig('base_url', e.target.value)}
                placeholder="http://localhost:11434/v1"
              />
            </label>
            <label className="aip-field">
              <span className="aip-field-label">API Key</span>
              <input
                className="aip-field-input"
                type="password"
                value={llmConfig.api_key}
                onChange={e => updateConfig('api_key', e.target.value)}
                placeholder="ollama / sk-..."
              />
            </label>
            <label className="aip-field">
              <span className="aip-field-label">視覺模型</span>
              <input
                className="aip-field-input"
                value={llmConfig.vision_model}
                onChange={e => updateConfig('vision_model', e.target.value)}
                placeholder="llava / gpt-4o"
              />
            </label>
            <label className="aip-field">
              <span className="aip-field-label">文字模型</span>
              <input
                className="aip-field-input"
                value={llmConfig.text_model}
                onChange={e => updateConfig('text_model', e.target.value)}
                placeholder="llama3 / gpt-4o-mini"
              />
            </label>
          </div>
        )}
      </div>

      {/* Screenshot section */}
      <div className="aip-section">
        <div className="aip-section-title">螢幕截圖</div>
        <div className="aip-screenshot-wrap" onClick={onCapture} title="點擊重新截圖">
          {screenshot ? (
            <img
              className="aip-screenshot"
              src={`data:image/jpeg;base64,${screenshot}`}
              alt="screenshot"
            />
          ) : (
            <div className="aip-screenshot-empty">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <polyline points="21 15 16 10 5 21"/>
              </svg>
              <span>點擊截取螢幕</span>
            </div>
          )}
        </div>
        <div className="aip-btn-row">
          <button className="aip-btn aip-btn-secondary" onClick={onCapture}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <path d="M6.6 6.6A8 8 0 1 0 17.4 6.6"/>
            </svg>
            截圖
          </button>
          <button className="aip-btn aip-btn-primary" onClick={onAnalyze}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            截圖分析
          </button>
        </div>
      </div>

      {/* Analysis results */}
      {analysis && (
        <div className="aip-section">
          <div className="aip-section-title">分析結果</div>
          <div className="aip-page-desc">{analysis.page_description}</div>
          <div className="aip-elements">
            {analysis.elements.map((el, i) => (
              <div key={i} className="aip-element">
                <span
                  className="aip-element-type"
                  style={{ background: TYPE_COLORS[el.type] || TYPE_COLORS.other }}
                >
                  {el.type}
                </span>
                <span className="aip-element-text">{el.text || el.description}</span>
              </div>
            ))}
            {analysis.elements.length === 0 && (
              <div className="aip-no-elements">未偵測到 UI 元素</div>
            )}
          </div>
        </div>
      )}

      {/* LLM error */}
      {llmError && (
        <div className="aip-error">{llmError}</div>
      )}

      {/* Task input */}
      <div className="aip-section aip-section-flex">
        <div className="aip-section-title">任務描述</div>
        <textarea
          className="aip-task-input"
          value={task}
          onChange={e => onTaskChange(e.target.value)}
          placeholder="描述你想自動化的任務，例如：發送 HTTP 請求取得天氣資訊，並把結果記錄下來"
          rows={4}
        />
        <button
          className={`aip-btn aip-btn-primary aip-btn-generate ${generating ? 'aip-btn-loading' : ''}`}
          onClick={onGenerate}
          disabled={generating || !task.trim()}
        >
          {generating ? (
            <>
              <span className="aip-spinner" />
              AI 生成中...
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
              </svg>
              AI 生成工作流
            </>
          )}
        </button>
      </div>

      {/* Streaming output */}
      {generatedChunks && (
        <div className="aip-section">
          <div className="aip-section-title">LLM 輸出</div>
          <pre className="aip-stream-output">{generatedChunks}</pre>
        </div>
      )}
    </div>
  )
}
