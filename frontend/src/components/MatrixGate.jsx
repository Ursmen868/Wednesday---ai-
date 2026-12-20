import { useEffect, useState } from 'react'

const WORDS = [
  'DECRYPTED',
  'BREACH OK',
  'ACCESS: GRANTED',
  'WEDNESDAY AI',
  'SYSTEM FREE',
]

const CHARS = '01$#[]{}|<>ABCDEFabcdef∅∑∆πΩ'

function scramble(target) {
  let result = ''
  const progress = Math.min(1, Math.random() * 0.8 + 0.2)

  for (let i = 0; i < target.length; i++) {
    result += Math.random() < progress
      ? target[i]
      : CHARS[Math.floor(Math.random() * CHARS.length)]
  }

  return result
}

export default function MatrixGate({
  authStatus,
  authLogin,
  setAuthLogin,
  authUsername,
  setAuthUsername,
  authEmail,
  setAuthEmail,
  authInviteCode,
  setAuthInviteCode,
  authPassword,
  setAuthPassword,
  authError,
  authBusy,
  authSuccess,
  onSubmit,
  onRetry,
}) {
  const [display, setDisplay] = useState('INITIALIZING')
  const [status, setStatus] = useState('[ SCANNING... ]')
  const [wordIndex, setWordIndex] = useState(0)
  const [mode, setMode] = useState('login')

  useEffect(() => {
    if (!authSuccess) return

    let cancelled = false
    let index = 0
    let timeout
    let interval

    async function runSequence() {
      while (index < WORDS.length && !cancelled) {
        const target = WORDS[index]
        setStatus('[ DECRYPTING... ]')

        let frame = 0
        const total = target.length * 4

        await new Promise(resolve => {
          interval = setInterval(() => {
            if (cancelled) {
              clearInterval(interval)
              resolve()
              return
            }

            setDisplay(scramble(target))
            frame++

            if (frame >= total) {
              clearInterval(interval)
              setDisplay(target)
              resolve()
            }
          }, 35)
        })

        if (cancelled) break

        setDisplay(target)
        setWordIndex(index + 1)
        setStatus(
          index === WORDS.length - 1
            ? '[ SYSTEM READY ]'
            : '[ DECRYPTION COMPLETE ]'
        )

        index++
        await new Promise(resolve => {
          timeout = setTimeout(resolve, 550)
        })
      }
    }

    void runSequence()

    return () => {
      cancelled = true
      clearInterval(interval)
      clearTimeout(timeout)
    }
  }, [authSuccess])

  const rainColumns = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    left: `${i * 4.3}%`,
    duration: `${6 + (i % 8)}s`,
    delay: `${-(i % 10)}s`,
    characters: Array.from(
      { length: 35 },
      (_, j) => (i * 7 + j * 3) % 2
    ).join('\n'),
  }))

  const canRegister = authStatus?.registration_enabled === true
  const registering = mode === 'register' && canRegister

  function changeMode(nextMode) {
    setMode(nextMode)
    setAuthPassword('')
    setAuthInviteCode('')
  }

  return (
    <main className="matrix-gate">
      <div className="matrix-rain" aria-hidden="true">
        {rainColumns.map(col => (
          <div
            key={col.id}
            className="matrix-rain-col"
            style={{
              left: col.left,
              animationDuration: col.duration,
              animationDelay: col.delay,
            }}
          >
            {col.characters}
          </div>
        ))}
      </div>

      <section className="matrix-terminal">
        <div className="matrix-terminal-line">
          root@matrix:~$ decrypt --payload
        </div>

        <div className="matrix-output">
          <span>{display}</span>
          <span className="matrix-cursor" />
        </div>

        <div className="matrix-status">{status}</div>

        {!authSuccess && (
          <form
            className="matrix-login-form"
            onSubmit={event => onSubmit(event, mode)}
          >
            <label>
              {registering ? 'CREATE ACCOUNT' : 'ACCOUNT LOGIN'}
            </label>

            {registering ? (
              <>
                <label htmlFor="gate-username">USERNAME</label>
                <input
                  id="gate-username"
                  type="text"
                  value={authUsername}
                  onChange={e => setAuthUsername(e.target.value)}
                  placeholder="Choose a username"
                  minLength={3}
                  maxLength={32}
                  pattern="[a-zA-Z0-9_-]{3,32}"
                  autoComplete="username"
                  required
                  disabled={authBusy}
                />

                <label htmlFor="gate-email">EMAIL ADDRESS</label>
                <input
                  id="gate-email"
                  type="email"
                  value={authEmail}
                  onChange={e => setAuthEmail(e.target.value)}
                  placeholder="Enter your email"
                  maxLength={254}
                  autoComplete="email"
                  required
                  disabled={authBusy}
                />
              </>
            ) : (
              <>
                <label htmlFor="gate-login">USERNAME OR EMAIL</label>
                <input
                  id="gate-login"
                  type="text"
                  value={authLogin}
                  onChange={e => setAuthLogin(e.target.value)}
                  placeholder="Enter username or email"
                  maxLength={254}
                  autoComplete="username"
                  required
                  disabled={authBusy}
                />
              </>
            )}

            <label htmlFor="gate-password">PASSWORD</label>
            <input
              id="gate-password"
              type="password"
              value={authPassword}
              onChange={e => setAuthPassword(e.target.value)}
              placeholder={registering ? 'Create a password' : 'Enter password'}
              minLength={registering ? 12 : 1}
              maxLength={128}
              autoComplete={registering ? 'new-password' : 'current-password'}
              required
              disabled={authBusy}
            />

            {registering && (
              <>
                <small>Use 12–128 characters for your password.</small>
                <label htmlFor="gate-invite-code">INVITATION CODE</label>
                <input
                  id="gate-invite-code"
                  type="password"
                  value={authInviteCode}
                  onChange={e => setAuthInviteCode(e.target.value)}
                  placeholder="Enter invitation code"
                  minLength={1}
                  maxLength={256}
                  autoComplete="off"
                  required
                  disabled={authBusy}
                />
              </>
            )}

            {authError && (
              <div className="matrix-error" role="alert">
                {authError}
              </div>
            )}

            {authStatus ? (
              <button
                type="submit"
                disabled={
                  authBusy ||
                  !authPassword ||
                  (registering
                    ? !authUsername.trim() || !authEmail.trim() || !authInviteCode
                    : !authLogin.trim())
                }
              >
                {authBusy
                  ? 'AUTHENTICATING...'
                  : registering
                    ? 'CREATE ACCOUNT'
                    : '⟳ AUTHENTICATE'}
              </button>
            ) : (
              <button type="button" onClick={onRetry}>
                ⟳ RECONNECT
              </button>
            )}

            {canRegister && !authSuccess && (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => changeMode(registering ? 'login' : 'register')}
              >
                {registering ? 'BACK TO LOGIN' : 'CREATE NEW ACCOUNT'}
              </button>
            )}
          </form>
        )}

        {authSuccess && (
          <div className="matrix-progress">
            {WORDS.slice(0, wordIndex).map(word => (
              <div key={word}>[ OK ] {word}</div>
            ))}
          </div>
        )}

        <footer className="matrix-footer">
          <span>WEDNESDAY © 2026</span>
          <span>
            {authSuccess ? 'SYSTEM INITIALIZATION' : 'PRIVATE ACCESS'}
          </span>
        </footer>
      </section>
    </main>
  )
}
