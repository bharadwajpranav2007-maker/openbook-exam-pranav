import { useState } from 'react'
import { api, useAction, useResource } from '../../app/api'
import { Banner, EmptyState, ErrorState, Dialog } from '../../components/feedback'
import { Button, Card, CardBody } from '../../components/ui/primitives'

type Question = { position: number; stem: string; options: string[]; correct: number; selected: number | null; outcome: string; explanation?: string }
type Feedback = { score: number; maximum: number; percentage: number; correct: number; incorrect: number; unanswered: number; questions: Question[] }
type Result = { status: string; released: boolean; feedback?: Feedback }
type Group = { name: string; correct: number; total: number }
type Overview = {
  title: string; version: number; release: { released_at: string } | null; release_block: string | null;
  totals: { assigned: number; started: number; finalized: number; graded: number; submitted: number; expired: number; average: number | null; highest: number | null; lowest: number | null };
  students: { username: string; attempt_id: number | null; final_reason: string | null; score: number | null; maximum: number | null }[];
  distribution: { score: number; students: number }[];
  questions: { position: number; stem: string; correct: number; incorrect: number; unanswered: number; total: number }[];
  topics: Group[]; objectives: Group[];
}

function accuracy(n: number, total: number) { return total ? Math.round((100 * n) / total) + '%' : '—' }

function FeedbackDetails({ data }: { data: Feedback }) {
  return <div className="stack">
    <div className="meta-grid">
      <div><span className="muted">Score</span><strong>{data.score}/{data.maximum}</strong></div>
      <div><span className="muted">Percentage</span><strong>{data.percentage}%</strong></div>
      <div><span className="muted">Correct</span><strong>{data.correct}</strong></div>
      <div><span className="muted">Incorrect</span><strong>{data.incorrect}</strong></div>
      <div><span className="muted">Unanswered</span><strong>{data.unanswered}</strong></div>
    </div>
    <ol className="feedback-list">{data.questions.map((q) => <li key={q.position} className="feedback-item">
      <h4>{q.position + 1}. {q.stem}</h4>
      <p><strong>Your answer:</strong> {q.selected === null ? 'Unanswered' : q.options[q.selected]}</p>
      <p><strong>Correct option:</strong> {q.options[q.correct]}</p>
      <p><strong>Outcome:</strong> {q.outcome}</p>
      {q.explanation && <p className="muted">{q.explanation}</p>}
    </li>)}</ol>
  </div>
}

export function StudentResult({ eid }: { eid: number }) {
  const [refresh, reload] = useState(0)
  const result = useResource<Result>('/student/exams/' + eid + '/result', refresh)
  return <div className="stack">
    <div><Button variant="secondary" size="sm" onClick={() => reload((n) => n + 1)}>Refresh results</Button></div>
    {result.error && <Banner tone="danger">{result.error}</Banner>}
    {!result.data && !result.error && <p role="status" className="muted">Loading results…</p>}
    {result.data && (result.data.feedback ? <FeedbackDetails data={result.data.feedback} /> : <Banner tone="info">{result.data.status === 'not_started' ? 'No attempt started.' : result.data.status === 'in_progress' ? 'Attempt in progress.' : `Attempt ${result.data.status}. Results await release.`}</Banner>)}
  </div>
}

function AttemptDetail({ root, id }: { root: string; id: number }) {
  const detail = useResource<Feedback>(root + '/attempts/' + id)
  if (detail.error) return <Banner tone="danger">{detail.error}</Banner>
  return detail.data ? <FeedbackDetails data={detail.data} /> : <p role="status" className="muted">Loading grades…</p>
}

function Breakdown({ title, groups }: { title: string; groups: Group[] }) {
  if (!groups.length) return null
  return <div className="ui-table-wrap"><table className="ui-table"><caption className="table-caption">{title}</caption><thead><tr><th scope="col">Name</th><th scope="col">Correct</th><th scope="col">Responses</th><th scope="col">Accuracy</th></tr></thead><tbody>{groups.map((g) => <tr key={g.name}><th scope="row">{g.name}</th><td>{g.correct}</td><td>{g.total}</td><td>{accuracy(g.correct, g.total)}</td></tr>)}</tbody></table></div>
}

export function LecturerResults({ eid, back }: { eid: number; back: () => void }) {
  const root = '/lecturer/exams/' + eid + '/results'
  const [refresh, reload] = useState(0)
  const [offset, paginate] = useState(0)
  const [attempt, select] = useState<{ id: number; name: string }>()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { run, error, busy } = useAction()
  const { data, error: failed } = useResource<Overview>(root + '?offset=' + offset, refresh)
  return <div className="stack-page">
    <div><Button variant="secondary" onClick={back}>Back to exam</Button></div>
    <h1 data-page-heading tabIndex={-1}>{data?.title ?? 'Exam results'}</h1>
    {failed && <ErrorState message={failed} retry={() => reload((n) => n + 1)} />}
    {!data && !failed && <p role="status" className="muted">Loading exam results…</p>}
    {data && <>
      <div className="row between wrap"><p className="muted">Published version {data.version}</p><div className="row gap"><Button variant="secondary" onClick={() => reload((n) => n + 1)}>Refresh</Button>{!data.release && <Button variant="primary" disabled={!!data.release_block} onClick={() => setConfirmOpen(true)}>Release results</Button>}</div></div>
      {data.release ? <Banner tone="success">Released {new Date(data.release.released_at).toLocaleString()}</Banner> : data.release_block ? <Banner tone="warning">{data.release_block}</Banner> : <Banner tone="info">Results are not released to students yet.</Banner>}
      <div className="stat-grid">{Object.entries(data.totals).map(([k, v]) => <div key={k} className="ui-stat"><div className="ui-stat-label">{k.replaceAll('_', ' ')}</div><div className="ui-stat-value">{v === null ? '—' : Number(v.toFixed(2))}</div></div>)}<div className="ui-stat"><div className="ui-stat-label">Participation</div><div className="ui-stat-value">{accuracy(data.totals.started, data.totals.assigned)}</div></div><div className="ui-stat"><div className="ui-stat-label">Completion</div><div className="ui-stat-value">{accuracy(data.totals.finalized, data.totals.assigned)}</div></div></div>
      {error && <Banner tone="danger">{error}</Banner>}
      <div className="ui-table-wrap"><table className="ui-table"><caption className="table-caption">Assigned students</caption><thead><tr><th scope="col">Student</th><th scope="col">Attempt</th><th scope="col">Score</th></tr></thead><tbody>{data.students.map((s) => <tr key={s.username}><th scope="row">{s.score === null ? s.username : <button className="link-btn" onClick={() => select({ id: s.attempt_id!, name: s.username })}>{s.username}</button>}</th><td>{s.final_reason ?? (s.attempt_id ? 'In progress' : 'Never started')}</td><td>{s.score === null ? s.final_reason ? 'Grade unavailable' : '—' : `${s.score}/${s.maximum}`}</td></tr>)}</tbody></table></div>
      <div className="row gap">{offset > 0 && <Button variant="secondary" size="sm" onClick={() => paginate(offset - 30)}>Previous students</Button>}{offset + 30 < data.totals.assigned && <Button variant="secondary" size="sm" onClick={() => paginate(offset + 30)}>Next students</Button>}</div>
      {attempt && <Card><CardBody className="stack"><div className="row between"><h3>{attempt.name}</h3><Button variant="ghost" size="sm" onClick={() => select(undefined)}>Close</Button></div><AttemptDetail root={root} id={attempt.id} /></CardBody></Card>}
      <Card><CardBody className="stack"><h3>Score distribution</h3><p className="muted">Scores and accuracy use the {data.totals.graded} graded finalized attempts.</p>{data.distribution.length ? <div className="dist-list">{data.distribution.map((d) => <div key={d.score} className="dist-row"><span className="mono-num">{d.score} pts</span><div className="dist-bar"><div style={{ width: `${data.totals.graded ? (d.students / data.totals.graded) * 100 : 0}%` }} /></div><span className="muted mono-num">{d.students}</span></div>)}</div> : <EmptyState title="No finalized grades" detail="Distribution appears after attempts are graded." />}</CardBody></Card>
      <div className="ui-table-wrap"><table className="ui-table"><caption className="table-caption">Question accuracy</caption><thead><tr><th scope="col">Question</th><th scope="col">Correct</th><th scope="col">Incorrect</th><th scope="col">Unanswered</th><th scope="col">Accuracy</th></tr></thead><tbody>{data.questions.map((q) => <tr key={q.position}><th scope="row">{q.position + 1}. {q.stem}</th><td>{q.correct}</td><td>{q.incorrect}</td><td>{q.unanswered}</td><td>{accuracy(q.correct, q.total)}</td></tr>)}</tbody></table></div>
      <Breakdown title="Topic accuracy" groups={data.topics} />
      <Breakdown title="Learning-objective accuracy" groups={data.objectives} />
      <Dialog open={confirmOpen} title="Release results?" onClose={() => { if (!busy) setConfirmOpen(false) }} actions={<><Button variant="ghost" disabled={busy} onClick={() => setConfirmOpen(false)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => void run(async () => { await api(root + '/release', 'POST'); setConfirmOpen(false); reload((n) => n + 1) })}>{busy ? 'Releasing…' : 'Confirm release'}</Button></>}>
        <p className="muted">Students with finalized attempts will see their own marks, answers, correct options, and any authored explanations. This cannot be undone through the application.</p>
      </Dialog>
    </>}
  </div>
}
