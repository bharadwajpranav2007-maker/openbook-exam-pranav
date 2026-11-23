import { useEffect, useState } from 'react'
import { Portal } from './Portal'
import { checkBackend, type ConnectionStatus } from './health'
import { Banner } from '../components/feedback'
import { Button } from '../components/ui/primitives'

const statusText: Record<ConnectionStatus, string> = {
  checking: 'Checking backend connection…',
  connected: 'API and database connected',
  degraded: 'API connected. Database unavailable.',
  unreachable: 'API health check unavailable',
}

export function App() {
  return <Portal />
}

export function Diagnostics() {
  const [status, setStatus] = useState<ConnectionStatus>('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void checkBackend(AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])).then((result) => {
      if (!controller.signal.aborted) setStatus(result)
    })
    return () => controller.abort()
  }, [attempt])

  const tone = status === 'connected' ? 'success' : status === 'checking' ? 'info' : status === 'degraded' ? 'warning' : 'danger'
  return <details className="diagnostics">
    <summary>Connection diagnostics</summary>
    <div className="diagnostics-body">
      <Banner tone={tone} role="status">{statusText[status]}</Banner>
      <div><Button variant="secondary" size="sm" disabled={status === 'checking'} onClick={() => { setStatus('checking'); setAttempt((p) => p + 1) }}>Check again</Button></div>
    </div>
  </details>
}
