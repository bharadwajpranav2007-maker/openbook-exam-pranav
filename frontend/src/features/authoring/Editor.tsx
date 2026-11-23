import { useMemo, useState } from 'react'
import { navigate } from '../../app/route'
import { api, useAction, useResource } from '../../app/api'
import { localTime, moveQuestion, type Draft, type Exam, type Question, type Roster } from './model'
import { libraryPath, type Reference } from '../references/Resources'
import { Assistance } from './Assistance'
import { Banner, Dialog } from '../../components/feedback'
import { Badge, Button, Card, CardBody } from '../../components/ui/primitives'
import { TextArea, TextInput } from '../../components/ui/forms'

function Preview({ draft }: { draft: Draft }) {
  return <div className="stack">
    <div><h3>{draft.title}</h3><p className="muted preserve">{draft.instructions}</p></div>
    <div><strong>Rules</strong><p className="muted preserve">{draft.rules}</p></div>
    <p className="muted">{draft.opens_at ? new Date(draft.opens_at).toLocaleString() : 'No open time'} — {draft.closes_at ? new Date(draft.closes_at).toLocaleString() : 'No close time'} — {draft.duration ?? '—'} minutes</p>
    <p className="muted">Calculator {draft.calculator ? 'permitted' : 'not permitted'} — {draft.students.length} assigned students</p>
    {draft.questions.map((q, i) => <Card key={i}><CardBody className="stack"><strong>{i + 1}. {q.stem}</strong><ol className="preview-options">{q.options.map((o, j) => <li key={j}>{o}{j === q.correct ? ' (correct)' : ''}</li>)}</ol></CardBody></Card>)}
  </div>
}

export function Editor({ initial, roster, back }: { initial: Exam; roster: Roster; back: () => void }) {
  const [exam, setExam] = useState(initial)
  const [draft, setDraft] = useState(initial.draft)
  const [notice, setNotice] = useState('')
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [previewMode, setPreviewMode] = useState<'draft' | 'published'>('draft')
  const { busy, error, run } = useAction()
  const refs = useResource<Reference[]>(libraryPath(roster.id))
  const selected = draft.reference_versions ?? []
  const dirty = JSON.stringify(draft) !== JSON.stringify(exam.draft)
  const frozen = Boolean(exam.frozen)
  const sections = useMemo(() => ([
    { id: 'settings', label: 'Settings' },
    { id: 'schedule', label: 'Schedule' },
    { id: 'references', label: 'References' },
    { id: 'rules', label: 'Rules' },
    { id: 'students', label: 'Students' },
    { id: 'questions', label: 'Questions' },
  ]), [])

  function change(patch: Partial<Draft>) { setDraft({ ...draft, ...patch }); setNotice('') }
  function question(index: number, patch: Partial<Question>) { change({ questions: draft.questions.map((q, i) => i === index ? { ...q, ...patch } : q) }) }

  const path = '/lecturer/exams/' + exam.id
  async function persist(publish: boolean) {
    const updated = publish
      ? await api<Exam>(path + '/publish', 'POST', { edit_number: exam.edit_number })
      : await api<Exam>(path, 'PUT', { edit_number: exam.edit_number, draft })
    setExam({ ...updated, published: publish ? updated.draft : exam.published })
    setDraft(updated.draft)
    setNotice(publish ? 'Published revision ' + updated.published_number : 'Draft saved')
    setPublishOpen(false)
  }

  const publishBlocked: string[] = []
  if (dirty) publishBlocked.push('Save draft changes before publishing.')
  if (!draft.title.trim()) publishBlocked.push('Title is required.')
  if (!draft.instructions.trim()) publishBlocked.push('Instructions are required.')
  if (!draft.rules.trim()) publishBlocked.push('Rules are required.')
  if (!draft.opens_at || !draft.closes_at || !draft.duration) publishBlocked.push('Schedule and duration are required.')
  if (!draft.students.length) publishBlocked.push('At least one student must be assigned.')
  if (!draft.questions.length) publishBlocked.push('At least one question is required.')
  draft.questions.forEach((q, i) => {
    if (!q.stem.trim()) publishBlocked.push(`Question ${i + 1} needs a stem.`)
    if (q.correct < 0 || q.correct >= q.options.length) publishBlocked.push(`Question ${i + 1} needs a correct option.`)
    if (q.options.some(o => !o.trim())) publishBlocked.push(`Question ${i + 1} has an empty option.`)
    if (!q.topics.map(t => t.trim()).filter(Boolean).length) publishBlocked.push(`Question ${i + 1} needs at least one topic.`)
  })

  return <div className="stack-page editor-page">
    <div className="editor-sticky-bar">
      <div className="row gap wrap">
        <Button variant="ghost" onClick={() => dirty ? setLeaveOpen(true) : back()}>Back to course</Button>
        <div><p className="eyebrow">Exam editor</p><h1 data-page-heading tabIndex={-1}>{draft.title || 'Untitled exam'}</h1></div>
        <Badge tone={frozen ? 'danger' : dirty ? 'warning' : 'success'}>{frozen ? 'Frozen' : dirty ? 'Unsaved changes' : 'Saved'}</Badge>
        {exam.published_number ? <Badge tone="info">Published v{exam.published_number}</Badge> : <Badge tone="neutral">Draft</Badge>}
      </div>
      <div className="row gap wrap">
        {exam.published_number && <Button variant="secondary" onClick={() => dirty ? setLeaveOpen(true) : navigate(window.location.pathname + '/results')}>Results</Button>}
        <Button variant="secondary" disabled={!dirty || busy || frozen} onClick={() => void run(() => persist(false))}>Save draft</Button>
        <Button variant="primary" disabled={busy || frozen || publishBlocked.length > 0} onClick={() => setPublishOpen(true)}>Publish</Button>
      </div>
    </div>

    {publishBlocked.length > 0 && !frozen && <Banner tone="info" title="Publish checks"><ul className="compact-list">{publishBlocked.slice(0,5).map((b, i) => <li key={i}>{b}</li>)}{publishBlocked.length > 5 && <li>{publishBlocked.length - 5} more checks…</li>}</ul></Banner>}
    {notice && <Banner tone="success">{notice}</Banner>}
    {error && <Banner tone="danger">{error}</Banner>}

    <div className="editor-layout">
      <nav className="editor-nav" aria-label="Exam sections">
        {sections.map(s => <a key={s.id} href={`#${s.id}`} className="editor-nav-link">{s.label}</a>)}
        {exam.published && <button className="editor-nav-link" onClick={() => setPreviewMode(previewMode === 'published' ? 'draft' : 'published')}>{previewMode === 'published' ? 'Show draft preview' : 'Show published preview'}</button>}
      </nav>

      <div className="stack">
        {!frozen && import.meta.env.VITE_OPENBOOK_ASSISTANCE !== '0' && <Assistance eid={exam.id} questions={draft.questions} edit={exam.edit_number} dirty={dirty || busy} apply={(i, stem) => question(i, { stem })} />}

        <Card id="settings"><CardBody className="stack">
          <h2>Settings</h2>
          <TextInput label="Exam title" value={draft.title} disabled={busy || frozen} onChange={(e) => change({ title: e.target.value })} />
          <label className="ui-check"><input type="checkbox" checked={draft.calculator} disabled={busy || frozen} onChange={(e) => change({ calculator: e.target.checked })} /> <span>Permit calculator</span></label>
        </CardBody></Card>

        <Card id="schedule"><CardBody className="stack">
          <h2>Schedule</h2>
          <div className="grid-2">
            <label className="ui-field"><span className="ui-label">Opens (local time)</span><input className="ui-input" type="datetime-local" disabled={busy || frozen} value={localTime(draft.opens_at)} onChange={(e) => change({ opens_at: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label>
            <label className="ui-field"><span className="ui-label">Closes (local time)</span><input className="ui-input" type="datetime-local" disabled={busy || frozen} value={localTime(draft.closes_at)} onChange={(e) => change({ closes_at: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label>
          </div>
          <TextInput label="Duration in minutes" type="number" min={1} disabled={busy || frozen} value={draft.duration ?? ''} onChange={(e) => change({ duration: Number(e.target.value) || null })} />
        </CardBody></Card>

        <Card id="references"><CardBody className="stack">
          <h2>Reference materials</h2>
          {refs.error && <Banner tone="danger">{refs.error}</Banner>}
          {!refs.data && !refs.error && <p role="status" className="muted">Loading references…</p>}
          {refs.data?.length === 0 && <p className="muted">No PDFs in this course library.</p>}
          <div className="check-list">{refs.data?.map((d) => <label key={d.id} className="ui-check"><input type="checkbox" disabled={busy || frozen} checked={selected.includes(d.id)} onChange={(e) => change({ reference_versions: e.target.checked ? [...selected, d.id] : selected.filter(v => v !== d.id) })} /> <span>{d.title} — v{d.number} — {d.status}</span></label>)}</div>
          <label className="ui-check"><input type="checkbox" disabled={busy || frozen} checked={draft.pre_release ?? false} onChange={(e) => change({ pre_release: e.target.checked })} /> <span>Release references to assigned students before opening</span></label>
          <label className="ui-check"><input type="checkbox" disabled={busy || frozen} checked={draft.allow_reference_export ?? false} onChange={(e) => change({ allow_reference_export: e.target.checked })} /> <span>Show PDF print and download controls</span></label>
          <p className="muted">During the examination, students need an active attempt.</p>
        </CardBody></Card>

        <Card id="rules"><CardBody className="stack">
          <h2>Instructions & rules</h2>
          <TextArea label="Instructions" disabled={busy || frozen} value={draft.instructions} onChange={(e) => change({ instructions: e.target.value })} />
          <TextArea label="Permitted resources and rules" disabled={busy || frozen} value={draft.rules} onChange={(e) => change({ rules: e.target.value })} />
        </CardBody></Card>

        <Card id="students"><CardBody className="stack">
          <h2>Assigned students</h2>
          {!roster.students.length ? <p className="muted">Enroll a student in the course first.</p> : <div className="check-list">{roster.students.map((s) => <label key={s.id} className="ui-check"><input type="checkbox" disabled={busy || frozen} checked={draft.students.includes(s.id)} onChange={(e) => change({ students: e.target.checked ? [...draft.students, s.id] : draft.students.filter(id => id !== s.id) })} /> <span>{s.username}</span></label>)}</div>}
        </CardBody></Card>

        <Card id="questions"><CardBody className="stack">
          <div className="row between wrap"><h2>Questions</h2><Button variant="secondary" disabled={busy || frozen} onClick={() => change({ questions: [...draft.questions, { stem: '', options: ['', ''], correct: -1, topics: [], objectives: [] }] })}>Add question</Button></div>
          {draft.questions.map((q, i) => <Card key={i} className="question-editor"><CardBody className="stack">
            <div className="row between wrap gap"><strong>Question {i + 1}</strong><div className="row gap"><Button variant="ghost" size="sm" disabled={busy || frozen || !i} onClick={() => change({ questions: moveQuestion(draft.questions, i, -1) })}>Up</Button><Button variant="ghost" size="sm" disabled={busy || frozen || i === draft.questions.length - 1} onClick={() => change({ questions: moveQuestion(draft.questions, i, 1) })}>Down</Button><Button variant="danger" size="sm" disabled={busy || frozen} onClick={() => change({ questions: draft.questions.filter((_, j) => j !== i) })}>Remove</Button></div></div>
            <TextArea label="Question stem" disabled={busy || frozen} value={q.stem} onChange={(e) => question(i, { stem: e.target.value })} />
            <TextArea label="Feedback explanation" hint="Optional. Shown to students after release." disabled={busy || frozen} value={q.explanation ?? ''} maxLength={4000} onChange={(e) => question(i, { explanation: e.target.value })} />
            <div className="stack-sm">{q.options.map((option, j) => <div key={j} className="option-edit-row"><TextInput label={`Option ${j + 1}`} disabled={busy || frozen} value={option} onChange={(e) => question(i, { options: q.options.map((v, k) => k === j ? e.target.value : v) })} /><label className="ui-check option-correct"><input type="radio" name={'key' + i} disabled={busy || frozen} checked={q.correct === j} onChange={() => question(i, { correct: j })} /> <span>Correct</span></label><Button variant="ghost" size="sm" disabled={busy || frozen || q.options.length <= 2} onClick={() => question(i, { options: q.options.filter((_, k) => k !== j), correct: q.correct === j ? -1 : q.correct - Number(q.correct > j) })}>Remove</Button></div>)}</div>
            <div><Button variant="secondary" size="sm" disabled={busy || frozen} onClick={() => question(i, { options: [...q.options, ''] })}>Add option</Button></div>
            <div className="grid-2">
              <label className="ui-field"><span className="ui-label">Topics (comma-separated)</span><input className="ui-input" list="topics" disabled={busy || frozen} value={q.topics.join(',')} onChange={(e) => question(i, { topics: e.target.value ? e.target.value.split(',') : [] })} /></label>
              <label className="ui-field"><span className="ui-label">Learning objectives (comma-separated)</span><input className="ui-input" list="objectives" disabled={busy || frozen} value={q.objectives.join(',')} onChange={(e) => question(i, { objectives: e.target.value ? e.target.value.split(',') : [] })} /></label>
            </div>
          </CardBody></Card>)}
        </CardBody></Card>

        <Card><CardBody className="stack"><div className="row between wrap"><h2>Preview</h2><div className="row gap">{exam.published && <Button variant={previewMode==='published'?'primary':'secondary'} size="sm" onClick={() => setPreviewMode('published')}>Published</Button>}<Button variant={previewMode==='draft'?'primary':'secondary'} size="sm" onClick={() => setPreviewMode('draft')}>Draft</Button></div></div>
          {previewMode === 'published' && exam.published ? <Preview draft={exam.published} /> : <Preview draft={draft} />}
        </CardBody></Card>
      </div>
    </div>

    {(['topics', 'objectives'] as const).map((key) => <datalist id={key} key={key}>{roster.labels.filter(l => l.kind === (key === 'topics' ? 'topic' : 'objective')).map(l => <option key={l.name} value={l.name} />)}</datalist>)}

    <Dialog open={leaveOpen} title="Discard unsaved changes?" onClose={() => setLeaveOpen(false)} actions={<><Button variant="ghost" onClick={() => setLeaveOpen(false)}>Stay</Button><Button variant="danger" onClick={() => { setLeaveOpen(false); back() }}>Discard</Button></>}>
      <p className="muted">You have unsaved draft edits. Leaving now will discard them.</p>
    </Dialog>
    <Dialog open={publishOpen} title="Publish exam?" onClose={() => !busy && setPublishOpen(false)} actions={<><Button variant="ghost" disabled={busy} onClick={() => setPublishOpen(false)}>Cancel</Button><Button variant="primary" disabled={busy || publishBlocked.length > 0} onClick={() => void run(() => persist(true))}>{busy ? 'Publishing…' : 'Confirm publish'}</Button></>}>
      <div className="stack"><p className="muted">This will validate and publish the current draft as a new revision.</p><div className="meta-grid"><div><span className="muted">Questions</span><strong>{draft.questions.length}</strong></div><div><span className="muted">Students</span><strong>{draft.students.length}</strong></div><div><span className="muted">Duration</span><strong>{draft.duration ?? '—'} min</strong></div></div></div>
    </Dialog>
  </div>
}
