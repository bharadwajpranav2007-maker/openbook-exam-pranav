import { useEffect, useState } from 'react'
import { Lecturer } from '../features/authoring/Lecturer'
import { Student } from '../features/exam/Student'
import { Diagnostics } from './App'
import { navigate } from './route'
import { ApiError, api, useAction } from './api'
import { Banner, ErrorState } from '../components/feedback'
import { Button, Card, CardBody } from '../components/ui/primitives'
import { TextInput } from '../components/ui/forms'
import { AppShell, StudentShell } from '../components/layout'

type User = { id: number; role: 'lecturer' | 'student'; username: string }
export function Portal() {
  const [user, setUser] = useState<User | null>()
  const [sessionUnavailable, setSessionUnavailable] = useState(false)
  const [sessionCheck, setSessionCheck] = useState(0)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const { run, busy, error } = useAction()
  useEffect(() => {
    let live = true
    const expire = () => setUser(null)
    window.addEventListener('openbook-session-expired', expire)
    api<User>('/me')
      .then((u) => live && setUser(u))
      .catch((failure: unknown) => {
        if (!live) return
        if (failure instanceof ApiError && failure.status === 401) setUser(null)
        else setSessionUnavailable(true)
      })
    return () => {
      live = false
      window.removeEventListener('openbook-session-expired', expire)
    }
  }, [sessionCheck])

  const signOut = () => void run(async () => { await api('/logout', 'POST'); setUser(null); navigate('/') })

  if (sessionUnavailable) {
    return <div className="auth-shell"><Card className="auth-card"><CardBody>
      <h1 data-page-heading tabIndex={-1}>OpenBook</h1>
      <p className="muted">Computer-based open-book examinations</p>
      <ErrorState message="The examination service is temporarily unavailable." retry={() => { setSessionUnavailable(false); setSessionCheck((p) => p + 1) }} />
    </CardBody></Card></div>
  }
  if (user === undefined) return <div className="auth-shell"><Card className="auth-card"><CardBody><p role="status">Checking session…</p></CardBody></Card></div>

  if (user) {
    const shell = user.role === 'lecturer'
      ? <AppShell user={user} onSignOut={signOut} nav={[
          { to: '/', label: 'Dashboard', match: (p) => p === '/' || p.startsWith('/courses') },
        ]}>
        <Lecturer />
      </AppShell>
      : <StudentShell user={user} onSignOut={signOut}><Student /></StudentShell>
    return <>{shell}{error && <div className="floating-alert"><Banner tone="danger">{error}</Banner></div>}</>
  }

  return <div className="auth-shell">
    <Card className="auth-card"><CardBody className="auth-body">
      <div>
        <p className="eyebrow">OpenBook</p>
        <h1 data-page-heading tabIndex={-1}>Sign in</h1>
        <p className="muted">Computer-based open-book examinations</p>
      </div>
      <form className="stack" onSubmit={(e) => {
        e.preventDefault()
        void run(async () => {
          const u = await api<User>('/login', 'POST', { username, password })
          setPassword('')
          setUser(u)
        })
      }}>
        <TextInput label="Username" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <TextInput label="Password" required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <Banner tone="danger">{error}</Banner>}
        <Button variant="primary" disabled={busy} block>{busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
      <Diagnostics />
    </CardBody></Card>
  </div>
}
