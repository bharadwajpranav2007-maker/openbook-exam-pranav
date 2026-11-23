import { useState } from 'react'
import { Link, navigate, useRoute } from '../../app/route'
import { api, useAction, useResource } from '../../app/api'
import { StudentResult } from '../results/Results'
import { AttemptWorkspace } from './Workspace'
import { Resources } from '../references/Resources'
import { PageHeader } from '../../components/layout'
import { Badge, Button, Card, CardBody } from '../../components/ui/primitives'
import { Banner, EmptyState, ErrorState } from '../../components/feedback'

type Details = {
  pre_release?: boolean
  id: number
  title: string
  availability: string
  instructions: string
  rules: string
  duration: number
  calculator: boolean
  opens_at: string
  closes_at: string
}

function tone(status: string) {
  if (status === 'open') return 'success' as const
  if (status === 'upcoming') return 'warning' as const
  if (status === 'closed' || status === 'expired') return 'danger' as const
  return 'neutral' as const
}

export function Student() {
  const selected = Number(/^\/exams\/(\d+)$/.exec(useRoute())?.[1])
  const [refresh, reload] = useState(0)
  const exams = useResource<Details[]>('/student/exams', refresh)
  if (selected)
    return <ExamDetails key={selected} id={selected} back={() => { navigate('/'); reload((n) => n + 1) }} />
  return <div className="stack-page">
    <PageHeader title="Assigned examinations" description="View your exam schedule, start available attempts, and review released results." actions={<Button variant="secondary" onClick={() => reload((n) => n + 1)}>Refresh</Button>} />
    {exams.error ? <ErrorState message={exams.error} retry={() => reload((n) => n + 1)} /> : !exams.data ? <div className="grid-cards">{[1,2,3].map(i => <div key={i} className="ui-skeleton" style={{height:140}} />)}</div> : !exams.data.length ? <EmptyState title="No examinations assigned" detail="When an exam is assigned to you, it will appear here." /> : <div className="grid-cards">{exams.data.map((e) => (
      <Card key={e.id}><CardBody className="stack">
        <div className="row between align-start"><div><p className="eyebrow">Exam</p><h3>{e.title}</h3></div><Badge tone={tone(e.availability)}>{e.availability}</Badge></div>
        <div className="meta-grid">
          <div><span className="muted">Duration</span><strong>{e.duration} min</strong></div>
          <div><span className="muted">Opens</span><strong>{new Date(e.opens_at).toLocaleString()}</strong></div>
          <div><span className="muted">Closes</span><strong>{new Date(e.closes_at).toLocaleString()}</strong></div>
        </div>
        <div><Link to={'/exams/' + e.id} className="ui-btn ui-btn-primary">View details</Link></div>
      </CardBody></Card>
    ))}</div>}
  </div>
}

function ExamDetails({ id, back }: { id: number; back: () => void }) {
  const path = '/student/exams/' + id
  const [refresh, reload] = useState(0)
  const { data, error: loadError } = useResource<Details>(path, refresh)
  const [attempt, setAttempt] = useState(false)
  const savedAttempt = useResource<{ id: number }>(path + '/attempt')
  const { run, busy, error } = useAction()
  const hasAttempt = attempt || Boolean(savedAttempt.data)
  return <div className="stack-page">
    <PageHeader eyebrow="Exam" title={data?.title ?? 'Examination'} description={data ? `${new Date(data.opens_at).toLocaleString()} — ${new Date(data.closes_at).toLocaleString()}` : undefined} actions={<Button variant="secondary" onClick={back}>Assigned exams</Button>} />
    {loadError ? <ErrorState message={loadError} retry={() => reload((n) => n + 1)} /> : !data ? <p role="status" className="muted">Loading examination…</p> : <>
      <div className="grid-2 align-start">
        <Card><CardBody className="stack">
          <div className="row between"><h2>Overview</h2><Badge tone={tone(data.availability)}>{data.availability}</Badge></div>
          <div className="meta-grid">
            <div><span className="muted">Duration</span><strong>{data.duration} minutes</strong></div>
            <div><span className="muted">Calculator</span><strong>{data.calculator ? 'Permitted' : 'Not permitted'}</strong></div>
            <div><span className="muted">References</span><strong>{data.pre_release !== undefined ? 'Permitted' : 'As configured'}</strong></div>
          </div>
          <details className="plain-details" open={!hasAttempt}><summary>Instructions</summary><p className="preserve">{data.instructions}</p></details>
          <details className="plain-details" open={!hasAttempt}><summary>Permitted resources & rules</summary><p className="preserve">{data.rules}</p></details>
          {data.pre_release !== undefined && <Banner tone="info">{data.pre_release ? 'Pre-release references are available before opening. ' : ''}During the examination, references require an active attempt.</Banner>}
          {!hasAttempt && <div className="row gap">
            <Button variant="primary" disabled={busy || data.availability !== 'open'} onClick={() => void run(async () => { await api(path + '/start', 'POST'); setAttempt(true) })}>Start or resume attempt</Button>
            <Button variant="secondary" onClick={() => reload((n) => n + 1)}>Refresh availability</Button>
          </div>}
          {data.availability !== 'open' && !hasAttempt && <p className="muted" role="status">This exam is {data.availability}. You can start when it becomes open.</p>}
          {error && <Banner tone="danger">{error}</Banner>}
        </CardBody></Card>
        <Card><CardBody className="stack"><h2>Result</h2><StudentResult eid={id} /></CardBody></Card>
      </div>
      {data.pre_release && data.availability === 'upcoming' && <Card><CardBody><Resources path={path + '/references'} /></CardBody></Card>}
      {hasAttempt && <AttemptWorkspace path={path} title={data.title} references={data.pre_release !== undefined} calculator={data.calculator} />}
    </>}
  </div>
}
