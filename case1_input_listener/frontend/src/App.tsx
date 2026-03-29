import EventMonitor from './EventMonitor'

export default function App() {
  return (
    <div className="em-app">
      {/* Topbar */}
      <header className="em-topbar">
        <div className="em-topbar-left">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8" />
            <path d="M12 17v4" />
          </svg>
          <h1 className="em-topbar-title">RPA 鍵盤滑鼠監聽器</h1>
        </div>
        <span className="em-topbar-badge">Case 1</span>
      </header>

      {/* Main */}
      <main className="em-main">
        <EventMonitor />
      </main>
    </div>
  )
}
