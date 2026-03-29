import React, { useState, useEffect, useRef, useCallback } from 'react'
import './App.css'
import AIPanel from './AIPanel'
import WorkflowViewer from './WorkflowViewer'
import ExecutionPanel, { NodeResult } from './ExecutionPanel'

const API = 'http://localhost:8009'

interface UIElement {
  type: string
  text: string
  description: string
}

interface Analysis {
  elements: UIElement[]
  page_description: string
}

interface ExecutionRecord {
  execution_id: string
  workflow_name: string
  status: string
  started_at: string
  finished_at: string
}

export interface LLMConfig {
  base_url:     string
  api_key:      string
  vision_model: string
  text_model:   string
}

const DEFAULT_LLM_CONFIG: LLMConfig = {
  base_url:     'http://localhost:11434/v1',
  api_key:      'ollama',
  vision_model: 'llava',
  text_model:   'llama3',
}

export default function App() {
  // Theme
  const [light, setLight] = useState(false)

  // LLM connection settings
  const [llmConfig, setLlmConfig] = useState<LLMConfig>(DEFAULT_LLM_CONFIG)

  // AI panel state
  const [task, setTask] = useState('')
  const [screenshot, setScreenshot] = useState('')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [wfJson, setWfJson] = useState('')
  const [generating, setGenerating] = useState(false)
  const [generatedChunks, setGeneratedChunks] = useState('')
  const [llmError, setLlmError] = useState('')

  // Execution state
  const [nodeResults, setNodeResults] = useState<Record<string, NodeResult>>({})
  const [variables, setVariables] = useState<Record<string, unknown>>({})
  const [running, setRunning] = useState(false)
  const [execDone, setExecDone] = useState<string | null>(null)
  const [executions, setExecutions] = useState<ExecutionRecord[]>([])
  const [connected, setConnected] = useState(false)

  // Refs
  const wsRef = useRef<WebSocket | null>(null)
  const pollRef = useRef<number | null>(null)

  // ── WebSocket ──────────────────────────────────────────────────────────
  const connectWS = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return
    const ws = new WebSocket(`ws://localhost:8009/ws/execution`)
    wsRef.current = ws

    ws.onopen = () => setConnected(true)
    ws.onclose = () => {
      setConnected(false)
      setTimeout(connectWS, 3000)
    }
    ws.onerror = () => ws.close()

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data)
        if (msg.type === 'node_result') {
          const r = msg as NodeResult & { type: string }
          setNodeResults(prev => ({ ...prev, [r.node_id]: r }))
          if (r.status === 'running') setRunning(true)
        } else if (msg.type === 'execution_done') {
          setRunning(false)
          setExecDone(msg.status)
          if (msg.variables) setVariables(msg.variables)
          loadExecutions()
        }
      } catch { /* ignore */ }
    }
  }, [])

  useEffect(() => {
    connectWS()
    loadExecutions()
    return () => {
      wsRef.current?.close()
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [connectWS])

  // Poll execution/current when running
  useEffect(() => {
    if (running) {
      pollRef.current = window.setInterval(async () => {
        try {
          const res = await fetch(`${API}/execution/current`)
          const data = await res.json()
          if (data.results) {
            setNodeResults(data.results)
          }
          if (!data.running && running) {
            setRunning(false)
          }
        } catch { /* ignore */ }
      }, 800)
    } else {
      if (pollRef.current) {
        clearInterval(pollRef.current)
        pollRef.current = null
      }
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [running])

  const loadExecutions = async () => {
    try {
      const res = await fetch(`${API}/executions`)
      const data = await res.json()
      if (data.executions) setExecutions(data.executions)
    } catch { /* ignore */ }
  }

  // ── Screenshot ────────────────────────────────────────────────────────
  const handleCapture = async () => {
    setLlmError('')
    try {
      const res = await fetch(`${API}/screenshot`)
      const data = await res.json()
      if (data.error) {
        setLlmError(data.error)
      } else {
        setScreenshot(data.image)
      }
    } catch (e) {
      setLlmError(`截圖失敗：${e}`)
    }
  }

  // ── Analyze screen ────────────────────────────────────────────────────
  const handleAnalyze = async () => {
    setLlmError('')
    setAnalysis(null)
    try {
      const res = await fetch(`${API}/analyze-screen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ llm: llmConfig }),
      })
      const data = await res.json()
      if (data.error) {
        setLlmError(data.error)
        if (data.screenshot) setScreenshot(data.screenshot)
      } else {
        setScreenshot(data.screenshot)
        setAnalysis(data.analysis)
      }
    } catch (e) {
      setLlmError(`分析失敗：${e}`)
    }
  }

  // ── Generate workflow (SSE) ───────────────────────────────────────────
  const handleGenerate = async () => {
    if (!task.trim()) return
    setGenerating(true)
    setGeneratedChunks('')
    setWfJson('')
    setLlmError('')

    try {
      const res = await fetch(`${API}/generate-workflow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task, llm: llmConfig }),
      })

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
              setGeneratedChunks(prev => prev + msg.content)
            } else if (msg.type === 'done' && msg.workflow) {
              setWfJson(JSON.stringify(msg.workflow, null, 2))
            } else if (msg.type === 'error') {
              setLlmError(msg.message)
            }
          } catch { /* ignore malformed lines */ }
        }
      }
    } catch (e) {
      setLlmError(`生成失敗：請確認 Ollama 已啟動，或設定正確的 OPENAI_BASE_URL。錯誤：${e}`)
    } finally {
      setGenerating(false)
    }
  }

  // ── Execute workflow ──────────────────────────────────────────────────
  const handleRun = async () => {
    if (!wfJson.trim()) return
    let wf: unknown
    try {
      wf = JSON.parse(wfJson)
    } catch (e) {
      setLlmError(`JSON 格式錯誤：${e}`)
      return
    }

    setNodeResults({})
    setVariables({})
    setExecDone(null)
    setRunning(true)
    setLlmError('')

    try {
      const res = await fetch(`${API}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wf),
      })
      const data = await res.json()
      if (data.error) {
        setLlmError(data.error)
        setRunning(false)
      }
    } catch (e) {
      setLlmError(`執行失敗：${e}`)
      setRunning(false)
    }
  }

  // ── Stop ──────────────────────────────────────────────────────────────
  const handleStop = async () => {
    try {
      await fetch(`${API}/stop`, { method: 'POST' })
    } catch { /* ignore */ }
  }

  // ── Save workflow ─────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!wfJson.trim()) return
    let wf: unknown
    try {
      wf = JSON.parse(wfJson)
    } catch (e) {
      setLlmError(`JSON 格式錯誤：${e}`)
      return
    }
    try {
      await fetch(`${API}/workflows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wf),
      })
    } catch (e) {
      setLlmError(`儲存失敗：${e}`)
    }
  }

  const canRun = !!wfJson.trim() && !running
  const canStop = running

  return (
    <div className={`app-root ${light ? 'light' : ''}`}>
      {/* Topbar */}
      <div className="app-topbar">
        <div className="app-topbar-left">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="app-topbar-icon">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
          </svg>
          <span className="app-topbar-title">AI 智慧自動化</span>
          <span className="app-topbar-sub">Case 9</span>
        </div>
        <div className="app-topbar-right">
          {/* WS indicator */}
          <div className="app-ws-dot-wrap" title={connected ? 'WebSocket 已連線' : '未連線'}>
            <span className={`app-ws-dot ${connected ? 'app-ws-connected' : 'app-ws-disconnected'}`} />
          </div>
          {/* Run */}
          <button
            className="app-topbar-btn app-btn-run"
            onClick={handleRun}
            disabled={!canRun}
            title="執行工作流"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="5 3 19 12 5 21 5 3"/>
            </svg>
            執行
          </button>
          {/* Stop */}
          <button
            className="app-topbar-btn app-btn-stop"
            onClick={handleStop}
            disabled={!canStop}
            title="中止執行"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="6" y="6" width="12" height="12"/>
            </svg>
            中止
          </button>
          {/* Save */}
          <button
            className="app-topbar-btn"
            onClick={handleSave}
            disabled={!wfJson.trim()}
            title="儲存工作流"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
              <polyline points="17 21 17 13 7 13 7 21"/>
              <polyline points="7 3 7 8 15 8"/>
            </svg>
            儲存
          </button>
          {/* Theme toggle */}
          <button
            className="app-topbar-btn"
            onClick={() => setLight(l => !l)}
            title="切換主題"
          >
            {light ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5"/>
                <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Main 3-panel layout */}
      <div className="app-panels">
        <AIPanel
          screenshot={screenshot}
          analysis={analysis}
          task={task}
          generating={generating}
          generatedChunks={generatedChunks}
          llmError={llmError}
          llmConfig={llmConfig}
          onTaskChange={setTask}
          onLlmConfigChange={setLlmConfig}
          onCapture={handleCapture}
          onAnalyze={handleAnalyze}
          onGenerate={handleGenerate}
        />
        <WorkflowViewer
          screenshot={screenshot}
          analysis={analysis}
          wfJson={wfJson}
          onWfJsonChange={setWfJson}
        />
        <ExecutionPanel
          nodeResults={nodeResults}
          variables={variables}
          running={running}
          execDone={execDone}
          executions={executions}
        />
      </div>
    </div>
  )
}
