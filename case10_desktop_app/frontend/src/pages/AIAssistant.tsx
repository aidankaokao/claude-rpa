import React, { useState } from 'react'
import './AIAssistant.css'

const API = 'http://localhost:8010'

interface LLMConfig {
  base_url: string
  api_key: string
  vision_model: string
  text_model: string
}

interface AnalysisElement {
  type: string
  text: string
  description: string
}

interface Analysis {
  elements: AnalysisElement[]
  page_description: string
}

interface AIAssistantProps {
  onGenerateSuccess: (workflow: object) => void
}

export default function AIAssistant({ onGenerateSuccess }: AIAssistantProps) {
  const [llmConfig, setLlmConfig] = useState<LLMConfig>({
    base_url: 'https://api.openai.com/v1',
    api_key: '',
    vision_model: 'gpt-4o',
    text_model: 'gpt-4o',
  })
  const [llmOpen, setLlmOpen] = useState(true)
  const [screenshot, setScreenshot] = useState<string | null>(null)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [capturing, setCapturing] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [task, setTask] = useState('')
  const [generating, setGenerating] = useState(false)
  const [streamText, setStreamText] = useState('')
  const [generatedWorkflow, setGeneratedWorkflow] = useState<object | null>(null)
  const [error, setError] = useState('')

  const handleCapture = async () => {
    setCapturing(true)
    setError('')
    try {
      const res = await fetch(`${API}/screenshot`)
      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      setScreenshot(data.image)
    } catch (e) {
      setError(`截圖失敗：${e}`)
    } finally {
      setCapturing(false)
    }
  }

  const handleAnalyze = async () => {
    if (!screenshot) return
    setAnalyzing(true)
    setError('')
    setAnalysis(null)
    try {
      const res = await fetch(`${API}/analyze-screen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ llm: llmConfig }),
      })
      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      setScreenshot(data.screenshot)
      setAnalysis(data.analysis)
    } catch (e) {
      setError(`分析失敗：${e}`)
    } finally {
      setAnalyzing(false)
    }
  }

  const handleGenerate = async () => {
    if (!task.trim()) return
    setGenerating(true)
    setError('')
    setStreamText('')
    setGeneratedWorkflow(null)

    try {
      const res = await fetch(`${API}/generate-workflow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task, llm: llmConfig }),
      })
      if (!res.ok) throw new Error(await res.text())

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const msg = JSON.parse(line.slice(6))
            if (msg.type === 'chunk') {
              setStreamText(prev => prev + msg.content)
            } else if (msg.type === 'done' && msg.workflow) {
              setGeneratedWorkflow(msg.workflow)
            } else if (msg.type === 'error') {
              setError(msg.message)
            }
          } catch { /* ignore parse errors */ }
        }
      }
    } catch (e) {
      setError(`生成失敗：${e}`)
    } finally {
      setGenerating(false)
    }
  }

  const handleLoadIntoEditor = () => {
    if (generatedWorkflow) onGenerateSuccess(generatedWorkflow)
  }

  return (
    <div className="ai-root">
      <div className="ai-inner">
        {/* LLM Settings */}
        <div className="ai-section">
          <button className="ai-section-toggle" onClick={() => setLlmOpen(v => !v)}>
            <span className="ai-section-title">LLM 設定</span>
            <span className="ai-section-chevron">{llmOpen ? '▲' : '▼'}</span>
          </button>
          {llmOpen && (
            <div className="ai-section-body">
              <div className="ai-field-grid">
                <div className="ai-field">
                  <label className="ai-label">API Base URL</label>
                  <input
                    className="ai-input"
                    value={llmConfig.base_url}
                    onChange={e => setLlmConfig(p => ({ ...p, base_url: e.target.value }))}
                    placeholder="https://api.openai.com/v1"
                  />
                </div>
                <div className="ai-field">
                  <label className="ai-label">API Key</label>
                  <input
                    className="ai-input"
                    type="password"
                    value={llmConfig.api_key}
                    onChange={e => setLlmConfig(p => ({ ...p, api_key: e.target.value }))}
                    placeholder="sk-..."
                  />
                </div>
                <div className="ai-field">
                  <label className="ai-label">視覺模型</label>
                  <input
                    className="ai-input"
                    value={llmConfig.vision_model}
                    onChange={e => setLlmConfig(p => ({ ...p, vision_model: e.target.value }))}
                    placeholder="gpt-4o"
                  />
                </div>
                <div className="ai-field">
                  <label className="ai-label">文字模型</label>
                  <input
                    className="ai-input"
                    value={llmConfig.text_model}
                    onChange={e => setLlmConfig(p => ({ ...p, text_model: e.target.value }))}
                    placeholder="gpt-4o"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Screenshot */}
        <div className="ai-section">
          <div className="ai-section-header">
            <span className="ai-section-title-static">截圖分析</span>
          </div>
          <div className="ai-section-body">
            <div className="ai-screenshot-row">
              <button
                className="ai-btn ai-btn-secondary"
                onClick={handleCapture}
                disabled={capturing}
              >
                {capturing ? '截圖中...' : '截取螢幕'}
              </button>
              {screenshot && (
                <button
                  className="ai-btn ai-btn-secondary"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                >
                  {analyzing ? '分析中...' : '分析截圖'}
                </button>
              )}
            </div>

            {screenshot && (
              <div className="ai-screenshot-preview">
                <img
                  src={`data:image/jpeg;base64,${screenshot}`}
                  alt="Screenshot"
                  className="ai-screenshot-img"
                />
              </div>
            )}

            {analysis && (
              <div className="ai-analysis">
                <div className="ai-analysis-desc">{analysis.page_description}</div>
                {analysis.elements.length > 0 && (
                  <div className="ai-elements">
                    {analysis.elements.map((el, i) => (
                      <span key={i} className="ai-element-tag">
                        <span className="ai-element-type">{el.type}</span>
                        {el.text && <span className="ai-element-text"> "{el.text}"</span>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Generate Workflow */}
        <div className="ai-section">
          <div className="ai-section-header">
            <span className="ai-section-title-static">生成工作流</span>
          </div>
          <div className="ai-section-body">
            <div className="ai-field">
              <label className="ai-label">任務描述</label>
              <textarea
                className="ai-textarea"
                placeholder="描述你想自動化的任務，例如：打開 Google，搜尋 Python，截圖並記錄標題"
                value={task}
                onChange={e => setTask(e.target.value)}
                rows={3}
              />
            </div>

            <button
              className="ai-btn ai-btn-primary"
              onClick={handleGenerate}
              disabled={generating || !task.trim()}
            >
              {generating ? (
                <><span className="ai-spinner" />生成中...</>
              ) : '生成工作流'}
            </button>

            {streamText && (
              <div className="ai-stream">
                <div className="ai-stream-label">JSON 輸出</div>
                <pre className="ai-stream-text">{streamText}</pre>
              </div>
            )}

            {generatedWorkflow && (
              <button
                className="ai-btn ai-btn-gold"
                onClick={handleLoadIntoEditor}
              >
                在編輯器中開啟
              </button>
            )}
          </div>
        </div>

        {error && <div className="ai-error">{error}</div>}
      </div>
    </div>
  )
}
