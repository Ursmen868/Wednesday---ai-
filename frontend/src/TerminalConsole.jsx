import { useEffect, useRef, useState } from 'react'
import { Lock, Send, Terminal as TerminalIcon } from 'lucide-react'

export default function TerminalConsole() {
  const [command, setCommand] = useState('')
  const [busy, setBusy] = useState(false)
  const [entries, setEntries] = useState([
    {
      kind: 'system',
      text: 'WEDNESDAY AI CONTROL TERMINAL',
    },
    {
      kind: 'system',
      text: 'Authenticated command service. Type help to begin.',
    },
    {
      kind: 'system',
      text: 'Operating-system shell access is disabled.',
    },
  ])
  const outputRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    outputRef.current?.scrollTo({
      top: outputRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [entries])

  async function submit(event) {
    event.preventDefault()
    const value = command.trim()
    if (!value || busy) return

    setCommand('')
    setBusy(true)
    setEntries(old => [...old, { kind: 'input', text: `$ ${value}` }])

    try {
      const response = await fetch('/api/terminal/execute', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: value }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || `Request failed (${response.status})`)
      }

      setEntries(old => [...old, {
        kind: 'output',
        text: data.output || '(No output)',
      }])
    } catch (error) {
      setEntries(old => [...old, {
        kind: 'error',
        text: error.message || 'Terminal request failed',
      }])
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  return (
    <div className="hb-terminal">
      <div className="hb-terminal-heading">
        <div>
          <TerminalIcon size={17} />
          <span>WEDNESDAY AI CONTROL TERMINAL</span>
        </div>
        <span className="hb-terminal-auth"><Lock size={12} /> SESSION AUTHENTICATED</span>
      </div>

      <div className="hb-terminal-output" ref={outputRef} aria-live="polite">
        {entries.map((entry, index) => (
          <pre className={`hb-terminal-line ${entry.kind}`} key={index}>
            {entry.text}
          </pre>
        ))}
        {busy && <div className="hb-terminal-working">Processing request...</div>}
      </div>

      <form className="hb-terminal-form" onSubmit={submit}>
        <span className="hb-terminal-prompt">&gt;</span>
        <input
          ref={inputRef}
          value={command}
          onChange={event => setCommand(event.target.value)}
          placeholder="Type help..."
          aria-label="Terminal command"
          maxLength={32}
          disabled={busy}
          autoComplete="off"
          spellCheck="false"
        />
        <button type="submit" disabled={busy || !command.trim()} aria-label="Run command">
          <Send size={17} />
        </button>
      </form>

      <div className="hb-terminal-footer">
        FIXED COMMAND REGISTRY · NO SHELL EXECUTION · LINUX RUNTIME NOT CONNECTED
      </div>
    </div>
  )
}
