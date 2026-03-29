import React from 'react'
import './About.css'

interface Phase {
  num: string
  label: string
  cases: string
}

const PHASES: Phase[] = [
  { num: 'Ph.1', label: '輸入控制',    cases: 'Case 1–2' },
  { num: 'Ph.2', label: 'Web 自動化',  cases: 'Case 3–4' },
  { num: 'Ph.3', label: '螢幕辨識',    cases: 'Case 5–6' },
  { num: 'Ph.4', label: '工作流引擎',  cases: 'Case 7–8' },
  { num: 'Ph.5', label: 'AI 自動化',   cases: 'Case 9'   },
  { num: 'Ph.6', label: '整合儀表板',  cases: 'Case 10'  },
]

interface CaseInfo {
  num: number
  title: string
  phase: string
  desc: string
  tags: string[]
}

const CASES: CaseInfo[] = [
  {
    num: 1,
    title: '鍵盤滑鼠監聽器',
    phase: 'Phase 1',
    desc: '使用 pynput 監聽鍵盤與滑鼠事件，透過 WebSocket 即時推送至前端顯示。學習輸入事件捕獲的基礎原理。',
    tags: ['pynput', 'WebSocket', 'FastAPI'],
  },
  {
    num: 2,
    title: '巨集錄製器',
    phase: 'Phase 1',
    desc: '錄製滑鼠與鍵盤操作序列並儲存為腳本，支援精確時間間隔重播。體驗自動化的核心概念：「記錄 → 重播」。',
    tags: ['pyautogui', 'pynput', 'SQLite'],
  },
  {
    num: 3,
    title: '瀏覽器自動化',
    phase: 'Phase 2',
    desc: '以 Playwright 控制 Chromium 瀏覽器，執行導覽、點擊、填表、截圖等操作。學習 async 自動化腳本設計。',
    tags: ['Playwright', 'Chromium', 'async'],
  },
  {
    num: 4,
    title: 'Web 資料擷取',
    phase: 'Phase 2',
    desc: '結合 Playwright 與 BeautifulSoup，從網頁擷取結構化資料並儲存至 SQLite，實現完整的爬蟲管線。',
    tags: ['BeautifulSoup', 'Playwright', 'SQLite'],
  },
  {
    num: 5,
    title: '螢幕辨識引擎',
    phase: 'Phase 3',
    desc: '使用 mss 截圖、OpenCV 進行圖像比對與模板匹配、Tesseract OCR 擷取文字，建立螢幕識別能力。',
    tags: ['OpenCV', 'mss', 'Tesseract', 'OCR'],
  },
  {
    num: 6,
    title: '桌面應用自動化',
    phase: 'Phase 3',
    desc: '整合螢幕辨識與 pyautogui 操作，自動定位 UI 元素並執行點擊、輸入等動作，實現桌面應用的端對端自動化。',
    tags: ['pyautogui', 'OpenCV', 'PIL'],
  },
  {
    num: 7,
    title: '工作流執行引擎',
    phase: 'Phase 4',
    desc: '設計以 DAG 表示的工作流資料結構，實作拓撲排序執行引擎，支援 click、type、condition、screenshot 等節點類型。',
    tags: ['DAG', 'SQLite', 'WebSocket'],
  },
  {
    num: 8,
    title: '視覺化工作流編輯器',
    phase: 'Phase 4',
    desc: '以 React Flow 建構拖拉式工作流設計介面，與 Case 7 引擎整合，實現「視覺設計 → 即時執行」的完整閉環。',
    tags: ['React Flow', 'TypeScript', 'Vite'],
  },
  {
    num: 9,
    title: 'AI 智慧自動化',
    phase: 'Phase 5',
    desc: '整合視覺語言模型（LLaVA）分析螢幕截圖、識別 UI 元素，並以 LLM 將自然語言任務轉換為可執行工作流。',
    tags: ['Ollama', 'LLaVA', 'LLM', 'SSE'],
  },
  {
    num: 10,
    title: '整合儀表板',
    phase: 'Phase 6',
    desc: '將前 9 個 Case 的服務整合至單一儀表板，提供服務健康監控、排程管理、活動記錄，展示完整 RPA 工具的全貌。',
    tags: ['React', 'FastAPI', 'SQLite', 'asyncio'],
  },
]

export default function About() {
  return (
    <div className="ab-root">
      {/* ── Hero ── */}
      <div className="ab-hero">
        <div className="ab-hero-kicker">學習歷程 · 10 Cases · RPA Tool</div>
        <h1 className="ab-hero-title">
          從零打造<span>自動化工具</span>
        </h1>
        <p className="ab-hero-subtitle">
          這是一段跨越 6 個階段、10 個 Case 的漸進式學習旅程。
          從監聽鍵盤滑鼠的第一行程式碼，到能感知螢幕、理解語言、自主執行任務的 AI 自動化代理。
        </p>
        <div className="ab-hero-divider" />
      </div>

      {/* ── Phases ── */}
      <div className="ab-phases-title">學習歷程</div>
      <div className="ab-phases">
        {PHASES.map((p, i) => (
          <div className="ab-phase-chip" key={p.num} style={{ animationDelay: `${i * 0.06}s` }}>
            <div className="ab-phase-num">{i + 1}</div>
            <span>{p.label}</span>
            <span style={{ opacity: 0.5, fontSize: 12, fontFamily: 'DM Mono, monospace' }}>
              {p.cases}
            </span>
          </div>
        ))}
      </div>

      {/* ── Cases ── */}
      <div className="ab-cases-title">全部 Case 總覽</div>
      <div className="ab-cases-grid">
        {CASES.map((c, i) => (
          <div
            className="ab-case-card"
            key={c.num}
            style={{ animationDelay: `${i * 0.05}s` }}
          >
            <div className="ab-case-num-bg">{String(c.num).padStart(2, '0')}</div>
            <div className="ab-case-header">
              <div className="ab-case-num">{String(c.num).padStart(2, '0')}</div>
              <span className="ab-case-phase-badge">{c.phase}</span>
            </div>
            <div className="ab-case-title">{c.title}</div>
            <div className="ab-case-desc">{c.desc}</div>
            <div className="ab-case-tags">
              {c.tags.map(t => (
                <span className="ab-case-tag" key={t}>{t}</span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* ── Footer ── */}
      <div className="ab-footer">
        <div className="ab-footer-quote">
          「每一行程式碼，都是<span>理解世界</span>的一小步。」
        </div>
        <div className="ab-footer-sub">
          RPA Learning Series · Case 1 → 10 · Python · React · AI
        </div>
      </div>
    </div>
  )
}
