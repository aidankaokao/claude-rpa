import './JsonEditor.css'

interface Props { value: string; onChange: (v: string) => void }

export default function JsonEditor({ value, onChange }: Props) {
  let parseError = ''
  if (value) {
    try { JSON.parse(value) } catch (e: unknown) {
      parseError = e instanceof Error ? e.message : String(e)
    }
  }

  return (
    <div className="je-wrap">
      <div className="je-header">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
        </svg>
        工作流 JSON
        {parseError
          ? <span className="je-err-badge">格式錯誤</span>
          : value && <span className="je-ok-badge">✓</span>
        }
      </div>

      <textarea
        className={`je-textarea ${parseError ? 'error' : ''}`}
        value={value}
        onChange={e => onChange(e.target.value)}
        spellCheck={false}
        placeholder={PLACEHOLDER}
      />

      {parseError && (
        <div className="je-err-msg">{parseError}</div>
      )}
    </div>
  )
}

const PLACEHOLDER = `{
  "id": "my_workflow",
  "name": "我的工作流",
  "variables": { "name": "World" },
  "nodes": [
    { "id": "n1", "action": "log", "label": "打招呼",
      "params": { "message": "Hello, {{name}}!" } }
  ],
  "edges": []
}`
