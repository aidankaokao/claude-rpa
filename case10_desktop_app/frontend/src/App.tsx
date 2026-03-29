import React, { useState } from 'react'
import './App.css'
import Dashboard from './pages/Dashboard'
import Editor from './pages/Editor'
import AIAssistant from './pages/AIAssistant'
import Schedules from './pages/Schedules'
import History from './pages/History'

type Page = 'dashboard' | 'editor' | 'ai' | 'schedules' | 'history'

interface NavItem {
  id: Page
  label: string
  icon: React.ReactNode
}

const IconDashboard = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
)

const IconEditor = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <circle cx="6" cy="12" r="2" />
    <circle cx="18" cy="6" r="2" />
    <circle cx="18" cy="18" r="2" />
    <line x1="8" y1="11.5" x2="16" y2="7" />
    <line x1="8" y1="12.5" x2="16" y2="17" />
  </svg>
)

const IconAI = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <path d="M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" />
    <path d="M4 20a8 8 0 0 1 16 0" />
  </svg>
)

const IconSchedule = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
    <circle cx="12" cy="16" r="2" />
  </svg>
)

const IconHistory = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <polyline points="1 4 1 10 7 10" />
    <path d="M3.51 15a9 9 0 1 0 .49-4.95" />
    <polyline points="12 7 12 12 15 15" />
  </svg>
)

const IconLogo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
    <path d="M12 2L2 7l10 5 10-5-10-5z" />
    <path d="M2 17l10 5 10-5" />
    <path d="M2 12l10 5 10-5" />
  </svg>
)

const IconChevronLeft = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
    <path d="M15 18l-6-6 6-6" />
  </svg>
)

const IconChevronRight = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
    <path d="M9 18l6-6-6-6" />
  </svg>
)

const IconSun = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
  </svg>
)

const IconMoon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
)

const PAGE_LABELS: Record<Page, string> = {
  dashboard: '首頁',
  editor: '工作流編輯器',
  ai: 'AI 助手',
  schedules: '排程管理',
  history: '執行歷史',
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: '首頁',       icon: <IconDashboard /> },
  { id: 'editor',    label: '編輯器',     icon: <IconEditor /> },
  { id: 'ai',        label: 'AI 助手',    icon: <IconAI /> },
  { id: 'schedules', label: '排程',       icon: <IconSchedule /> },
  { id: 'history',   label: '歷史',       icon: <IconHistory /> },
]

export default function App() {
  const [page, setPage] = useState<Page>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [light, setLight] = useState(true)
  // Workflow passed from AI Assistant → Editor
  const [pendingWorkflow, setPendingWorkflow] = useState<object | null>(null)

  const handleGenerateSuccess = (wf: object) => {
    setPendingWorkflow(wf)
    setPage('editor')
  }

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <Dashboard onRunWorkflow={() => setPage('editor')} />
      case 'editor':
        return (
          <Editor
            initialWorkflow={pendingWorkflow}
            onWorkflowLoaded={() => setPendingWorkflow(null)}
          />
        )
      case 'ai':
        return <AIAssistant onGenerateSuccess={handleGenerateSuccess} />
      case 'schedules':
        return <Schedules />
      case 'history':
        return <History />
    }
  }

  return (
    <div className={`app-root${light ? ' light' : ''}`}>
      {/* Sidebar */}
      <aside className={`app-sidebar${sidebarCollapsed ? ' collapsed' : ''}`}>
        <div className="app-sidebar-header">
          <div className="app-sidebar-logo">
            <span className="app-sidebar-logo-icon"><IconLogo /></span>
            <span className="app-sidebar-logo-text">RPA 工具</span>
          </div>
          <button
            className="app-sidebar-collapse-btn"
            onClick={() => setSidebarCollapsed(c => !c)}
            title={sidebarCollapsed ? '展開' : '收折'}
          >
            {sidebarCollapsed ? <IconChevronRight /> : <IconChevronLeft />}
          </button>
        </div>

        <nav className="app-sidebar-nav">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              className={`app-nav-item${page === item.id ? ' active' : ''}`}
              onClick={() => setPage(item.id)}
              title={sidebarCollapsed ? item.label : undefined}
            >
              <span className="app-nav-icon">{item.icon}</span>
              <span className="app-nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="app-sidebar-footer">
          {!sidebarCollapsed && <span className="app-sidebar-footer-text">Case 10 · v1.0.0</span>}
        </div>
      </aside>

      {/* Main */}
      <div className="app-main">
        <header className="app-topbar">
          <div className="app-topbar-left">
            <span className="app-topbar-icon">
              {NAV_ITEMS.find(n => n.id === page)?.icon}
            </span>
            <span className="app-topbar-title">{PAGE_LABELS[page]}</span>
          </div>
          <div className="app-topbar-right">
            <button
              className="app-topbar-btn"
              onClick={() => setLight(l => !l)}
              title={light ? '深色模式' : '亮色模式'}
            >
              {light ? <IconMoon /> : <IconSun />}
            </button>
          </div>
        </header>

        <main className={`app-content${page === 'editor' ? ' page-editor' : ''}`}>
          {renderPage()}
        </main>
      </div>
    </div>
  )
}
