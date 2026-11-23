import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { api, useAction, useResource } from '../../app/api'
import { Calculator } from './Calculator'
import { Resources } from '../references/Resources'
import { Banner, ConfirmDialog } from '../../components/feedback'
import { Button, Card, CardBody } from '../../components/ui/primitives'

type Response = { answer: number | null; flagged: boolean }
type Attempt = {
  id: number; deadline: string; server_time: string; revision: number;
  responses: Record<string, Response>; scratchpad: string;
  final_reason: 'submitted' | 'expired' | null; finalized_at: string | null;
  questions: { stem: string; options: string[] }[]
}
type Edit = { path: string; data: Response | { scratchpad: string } }

export function AttemptWorkspace({ path, title, references, calculator }: { path: string; title: string; references: boolean; calculator: boolean }) {
  const [generation, reload] = useState(0)
  const attempt = useResource<Attempt>(path + '/attempt', generation)
  if (attempt.error) return <Banner tone="danger">{attempt.error}</Banner>
  if (!attempt.data) return <p role="status" className="muted">Loading saved attempt…</p>
  return <Workspace key={generation} initial={attempt.data} path={path} title={title} references={references} calculator={calculator} reload={() => reload((n) => n + 1)} />
}

function Workspace({ initial, path, title, references, calculator, reload }: { initial: Attempt; path: string; title: string; references: boolean; calculator: boolean; reload: () => void }) {
  const endpoint = path + '/attempt'
  const [responses, setResponses] = useState(initial.responses)
  const [scratchpad, setScratchpad] = useState(initial.scratchpad)
  const [index, setIndex] = useState(0)
  const [mobileTab, setMobileTab] = useState<'question' | 'references' | 'notes' | 'calculator' | 'navigator'>('question')
  const [referenceWidth, resize] = useState(48)
  const [status, setStatus] = useState<'saved' | 'saving' | 'failed'>('saved')
  const [statusDetail, setStatusDetail] = useState('Saved')
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  const [receipt, setReceipt] = useState(initial.final_reason ? initial : null)
  const [review, setReview] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [expiredPending, setExpiredPending] = useState(false)
  const [reloadOpen, setReloadOpen] = useState(false)
  const { run, error } = useAction()
  const revision = useRef(initial.revision)
  const edits = useRef(new Map<string, Edit>())
  const saving = useRef<Promise<boolean> | null>(null)
  const debounce = useRef<number | undefined>(undefined)
  const localStart = useRef(performance.now())
  const budget = Date.parse(initial.deadline) - Date.parse(initial.server_time)
  const [remaining, setRemaining] = useState(Math.max(0, Math.ceil(budget / 1000)))

  useEffect(() => {
    if (receipt) return
    const interval = window.setInterval(() => {
      setRemaining(Math.max(0, Math.ceil((budget - (performance.now() - localStart.current)) / 1000)))
    }, 250)
    return () => window.clearInterval(interval)
  }, [budget, receipt])

  useEffect(() => {
    if (remaining || receipt) return
    setExpiredPending(true)
    let cancelled = false
    const refresh = () => void api<Attempt>(endpoint).then((state) => {
      if (!cancelled && state.final_reason) setReceipt(state)
    }).catch(() => { if (!cancelled) setStatusDetail('Awaiting server confirmation…') })
    refresh()
    const timer = window.setInterval(refresh, 3000)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [remaining, receipt, endpoint])

  useEffect(() => () => window.clearTimeout(debounce.current), [])

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (edits.current.size > 0 || saving.current || status === 'saving' || status === 'failed') {
        e.preventDefault(); e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [status])

  function flush(): Promise<boolean> {
    if (saving.current) return saving.current
    const save = async () => {
      while (edits.current.size) {
        const [key, edit] = edits.current.entries().next().value!
        setStatus('saving'); setStatusDetail('Saving…')
        try {
          const result = await api<Attempt>(endpoint + edit.path, 'PUT', { ...edit.data, revision: revision.current })
          revision.current = result.revision
          if (edits.current.get(key) === edit) edits.current.delete(key)
        } catch (failure) {
          const msg = failure instanceof Error ? failure.message : 'Save failed'
          setStatus('failed'); setStatusDetail(`Not saved — ${msg}`)
          return false
        }
      }
      const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      setLastSavedAt(t); setStatus('saved'); setStatusDetail(`Saved — ${t}`)
      return true
    }
    saving.current = save().finally(() => { saving.current = null })
    return saving.current
  }

  function enqueue(key: string, edit: Edit) {
    edits.current.set(key, edit)
    setStatus('saving'); setStatusDetail('Saving…')
    window.clearTimeout(debounce.current)
    debounce.current = window.setTimeout(() => void flush(), 250)
  }

  const question = initial.questions[index]
  const response = responses[index] ?? { answer: null, flagged: false }
  const disabled = !remaining || submitting || expiredPending
  const answeredCount = Object.values(responses).filter((r) => r.answer !== null).length
  const flaggedCount = Object.values(responses).filter((r) => r.flagged).length
  function change(patch: Partial<Response>) {
    const data = { ...response, ...patch }
    setResponses({ ...responses, [index]: data })
    enqueue(String(index), { path: '/questions/' + index, data })
  }

  if (receipt) return <Card><CardBody className="receipt">
    <p className="eyebrow">{receipt.final_reason === 'expired' ? 'Time expired' : 'Exam submitted'}</p>
    <h2>{receipt.final_reason === 'expired' ? 'Your attempt was submitted' : 'Submission received'}</h2>
    <div className="meta-grid">
      <div><span className="muted">Attempt</span><strong>{receipt.id}</strong></div>
      <div><span className="muted">Recorded</span><strong>{receipt.finalized_at ? new Date(receipt.finalized_at).toLocaleString() : '—'}</strong></div>
      <div><span className="muted">Answers recorded</span><strong>{Object.values(receipt.responses).filter((r) => r.answer !== null).length}</strong></div>
    </div>
    <p className="muted">You can return to your assigned exams. Results will be visible after release.</p>
  </CardBody></Card>

  if (expiredPending) return <Card><CardBody className="receipt">
    <p className="eyebrow">Time’s up</p>
    <h2>Confirming your submission with the server—</h2>
    <p className="muted" role="status">{statusDetail}</p>
    <Banner tone="info">Inputs are locked while we confirm the final submission state.</Banner>
  </CardBody></Card>

  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60
  const timerTone = remaining <= 60 ? 'danger' : remaining <= 300 ? 'warning' : 'neutral'
  const canSubmit = !disabled

  return <div className="exam-shell">
    <header className="exam-topbar">
      <div><p className="eyebrow">Exam workspace</p><strong>{title}</strong></div>
      <div className={`timer timer-${timerTone}`} role="timer" aria-live="polite"><span className="muted">Time remaining</span><strong className="mono-num">{minutes}:{String(seconds).padStart(2, '0')}</strong></div>
      <div className={`save-pill save-${status}`} role="status" aria-live="polite" title={lastSavedAt ? `Last saved at ${lastSavedAt}` : undefined}>{statusDetail}</div>
      <Button variant="primary" size="sm" disabled={disabled} onClick={() => setReview(true)}>Review & submit</Button>
    </header>

    {status === 'failed' && <Banner tone="danger" title="Answers not saved.">Keep working — we’ll retry when possible. <Button variant="secondary" size="sm" onClick={() => void flush()}>Retry now</Button> <Button variant="ghost" size="sm" onClick={() => setReloadOpen(true)}>Reload saved work</Button></Banner>}
    {remaining <= 300 && remaining > 0 && <Banner tone={remaining <= 60 ? 'danger' : 'warning'}>{remaining <= 60 ? 'Less than 1 minute remaining.' : 'Less than 5 minutes remaining.'}</Banner>}

    <div className="mobile-tabs" role="tablist" aria-label="Workspace panels">
      {(['question','references','notes','calculator','navigator'] as const).filter(t => t !== 'references' || references).filter(t => t !== 'calculator' || calculator).map(t => <button key={t} role="tab" aria-selected={mobileTab===t} className={mobileTab===t ? 'tab active' : 'tab'} onClick={() => setMobileTab(t)}>{t[0].toUpperCase()+t.slice(1)}</button>)}
    </div>

    <div className={references ? 'workspace-grid has-references' : 'workspace-grid'} style={{ '--reference-width': referenceWidth + '%' } as CSSProperties}>
      <aside className={`workspace-nav ${mobileTab === 'navigator' ? 'mobile-show' : ''}`} aria-label="Question navigator">
        <div className="panel-head"><h3>Questions</h3><span className="muted">{answeredCount}/{initial.questions.length} answered</span></div>
        <div className="legend"><span><i className="dot current" />Current</span><span><i className="dot answered" />Answered</span><span><i className="dot flagged" />Flagged</span></div>
        <div className="question-map">{initial.questions.map((_, i) => {
          const r = responses[i]; const ans = r?.answer != null; const flag = Boolean(r?.flagged)
          return <button key={i} className={`q-tile ${i===index?'current':''} ${ans?'answered':''} ${flag?'flagged':''}`} aria-current={i===index?'step':undefined} aria-label={`Question ${i+1}, ${ans?'answered':'unanswered'}${flag?', flagged':''}`} onClick={() => { setIndex(i); setMobileTab('question') }}>{i+1}{flag ? ' ⚑' : ''}</button>
        })}</div>
      </aside>

      <section className={`workspace-question ${mobileTab === 'question' || mobileTab === 'notes' || mobileTab === 'calculator' ? 'mobile-show' : ''}`}>
        <div className="question-head"><div><p className="eyebrow">Question {index + 1} of {initial.questions.length}</p><h2 className="question-stem">{question.stem}</h2></div><div className="row gap"><Button variant={response.flagged ? 'secondary' : 'ghost'} size="sm" aria-pressed={response.flagged} onClick={() => change({ flagged: !response.flagged })}>{response.flagged ? 'Flagged' : 'Flag'}</Button><Button variant="ghost" size="sm" disabled={response.answer === null || disabled} onClick={() => change({ answer: null })}>Clear</Button></div></div>
        <fieldset className="options" disabled={disabled}><legend className="sr-only">Options for question {index + 1}</legend>
          {question.options.map((option, i) => <label key={i} className={`option-card ${response.answer===i?'selected':''}`}><input type="radio" name={`q-${index}`} checked={response.answer===i} onChange={() => change({ answer: i })} /><span>{option}</span></label>)}
        </fieldset>
        <div className="row between wrap gap"><div className="row gap"><Button variant="secondary" disabled={!index} onClick={() => setIndex(index - 1)}>Previous</Button><Button variant="secondary" disabled={index + 1 >= initial.questions.length} onClick={() => setIndex(index + 1)}>Next</Button></div><div className="muted">{flaggedCount} flagged</div></div>

        <div className={mobileTab === 'notes' ? 'mobile-show-block' : 'desktop-show-block'}>
          <Card><CardBody className="stack"><h3>Scratchpad</h3><label className="ui-field"><span className="ui-label">Exam notes</span><textarea className="ui-textarea" maxLength={12000} value={scratchpad} disabled={disabled} onChange={(e) => { setScratchpad(e.target.value); enqueue('scratchpad', { path: '/scratchpad', data: { scratchpad: e.target.value } }) }} /><span className="ui-hint">{scratchpad.length}/12000 characters</span></label></CardBody></Card>
        </div>
        {calculator && <div className={mobileTab === 'calculator' ? 'mobile-show-block' : 'desktop-show-block'}><Calculator /></div>}
      </section>

      {references && <aside className={`workspace-references ${mobileTab === 'references' ? 'mobile-show' : ''}`}>
        <div className="ref-resize"><label className="ui-field"><span className="ui-label">Reference width</span><input type="range" min={35} max={60} value={referenceWidth} onChange={(e) => resize(Number(e.target.value))} /></label></div>
        <Resources path={path + '/references'} />
      </aside>}
    </div>

    {review && <div className="review-overlay" role="dialog" aria-modal="true" aria-label="Review before submission">
      <Card className="review-card"><CardBody className="stack">
        <h2>Review before submitting</h2>
        <p className="muted">Confirm your attempt before final submission. Unanswered and flagged questions are listed below.</p>
        <div className="meta-grid"><div><span className="muted">Answered</span><strong>{answeredCount}</strong></div><div><span className="muted">Unanswered</span><strong>{initial.questions.length - answeredCount}</strong></div><div><span className="muted">Flagged</span><strong>{flaggedCount}</strong></div></div>
        <div className="review-list">{initial.questions.map((q, i) => { const r = responses[i]; const ans = r?.answer != null; const flag = Boolean(r?.flagged); if (ans && !flag) return null; return <button key={i} className="review-item" onClick={() => { setIndex(i); setReview(false); setMobileTab('question') }}><strong>Q{i+1}</strong><span>{!ans ? 'Unanswered' : 'Flagged'}</span><span className="muted">{q.stem.slice(0, 80)}</span></button> })}</div>
        {error && <Banner tone="danger">{error}</Banner>}
        <div className="row gap end"><Button variant="ghost" disabled={submitting} onClick={() => setReview(false)}>Back</Button><Button variant="primary" disabled={!canSubmit || submitting} onClick={() => void run(async () => {
          setSubmitting(true)
          try {
            if (!(await flush())) throw Error('Pending changes could not be confirmed. Retry saves before submitting.')
            setReceipt(await api<Attempt>(endpoint + '/submit', 'POST', { revision: revision.current }))
          } finally { setSubmitting(false) }
        })}>{submitting ? 'Submitting…' : initial.questions.length - answeredCount > 0 ? `Submit with ${initial.questions.length - answeredCount} unanswered` : 'Confirm submission'}</Button></div>
      </CardBody></Card>
    </div>}

    <ConfirmDialog open={reloadOpen} title="Reload saved work?" description="This discards your current unsaved edits and reloads the last server-saved answers and notes." confirmLabel="Reload saved work" danger onClose={() => setReloadOpen(false)} onConfirm={() => { setReloadOpen(false); reload() }} />
  </div>
}
