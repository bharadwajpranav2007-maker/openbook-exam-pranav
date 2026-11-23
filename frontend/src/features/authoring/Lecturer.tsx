import { useState } from 'react'
import { Link, navigate, useRoute } from '../../app/route'
import { api, useResource, useAction } from '../../app/api'
import { Library } from '../references/Resources'
import { LecturerResults } from '../results/Results'
import { Editor } from './Editor'
import type { Course, Exam, Roster } from './model'
import { PageHeader } from '../../components/layout'
import { Badge, Button, Card, CardBody } from '../../components/ui/primitives'
import { Banner, Dialog, EmptyState, ErrorState } from '../../components/feedback'
import { TextInput } from '../../components/ui/forms'

export function Lecturer() {
  const route =
    /^\/courses\/(\d+)(?:\/(references)|\/exams\/(\d+)(\/results)?)?$/.exec(
      useRoute(),
    )
  const cid = Number(route?.[1])
  const [name, setName] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [refresh, reload] = useState(0)
  const list = useResource<Course[]>('/courses', refresh)
  const { run, busy, error } = useAction()
  if (cid && route?.[4]) {
    const examPath = '/courses/' + cid + '/exams/' + route[3]
    return (
      <LecturerResults
        key={route[3]}
        eid={Number(route[3])}
        back={() => navigate(examPath)}
      />
    )
  }
  if (cid)
    return (
      <CourseView
        key={cid}
        cid={cid}
        library={Boolean(route?.[2])}
        examId={Number(route?.[3])}
      />
    )
  return (
    <div className="stack-page">
      <PageHeader title="Dashboard" description="Manage courses, exams, reference materials, and results." actions={<Button variant="primary" onClick={() => setCreateOpen(true)}>New course</Button>} />
      {list.error && <ErrorState message={list.error} retry={() => reload((n) => n + 1)} />}
      {!list.error && !list.data && <div className="grid-cards">{[1,2,3].map(i => <div key={i} className="ui-skeleton" style={{height:120}} />)}</div>}
      {!list.error && list.data && !list.data.length && <EmptyState title="No courses yet" detail="Create your first course to start authoring exams and managing references." action={<Button variant="primary" onClick={() => setCreateOpen(true)}>Create course</Button>} />}
      {!!list.data?.length && <div className="grid-cards">{list.data.map((c) => (
        <Card key={c.id} className="course-card"><CardBody className="stack">
          <div><p className="eyebrow">Course</p><h3>{c.name}</h3></div>
          <div className="row gap"><Link to={'/courses/' + c.id} className="ui-btn ui-btn-primary">Open course</Link><Link to={'/courses/' + c.id + '/references'} className="ui-btn ui-btn-secondary">References</Link></div>
        </CardBody></Card>
      ))}</div>}
      <Dialog open={createOpen} title="Create course" onClose={() => !busy && setCreateOpen(false)} actions={<><Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={busy}>Cancel</Button><Button variant="primary" disabled={busy || !name.trim()} onClick={() => void run(async () => {
        const c = await api<Course>('/courses', 'POST', { name })
        setName(''); setCreateOpen(false); reload((n) => n + 1); navigate('/courses/' + c.id)
      })}>{busy ? 'Creating…' : 'Create course'}</Button></>}>
        <div className="stack">
          <TextInput label="Course name" required value={name} onChange={(e) => setName(e.target.value)} />
          {error && <Banner tone="danger">{error}</Banner>}
        </div>
      </Dialog>
      {error && !createOpen && <Banner tone="danger">{error}</Banner>}
    </div>
  )
}

function CourseView({
  cid,
  library,
  examId,
}: {
  cid: number
  library: boolean
  examId: number
}) {
  const base = '/courses/' + cid
  const [refresh, reload] = useState(0)
  const examResource = useResource<Exam>(
    examId ? '/lecturer/exams/' + examId : '',
  )
  const exam = examId ? examResource.data : undefined
  const [username, setUsername] = useState('')
  const [title, setTitle] = useState('')
  const roster = useResource<Roster>('/courses/' + cid, refresh)
  const path = '/lecturer/courses/' + cid + '/exams'
  const exams = useResource<
    { id: number; title: string; published_number: number | null }[]
  >(path, refresh)
  const { run, busy, error } = useAction()
  if (exam && roster.data)
    return (
      <Editor
        key={exam.id}
        initial={exam}
        roster={roster.data}
        back={() => {
          navigate(base)
          reload((n) => n + 1)
        }}
      />
    )
  return (
    <div className="stack-page">
      <PageHeader eyebrow="Course" title={roster.data?.name || 'Loading course…'} description="Manage exams, student enrollment, and course references." actions={<Link to="/" className="ui-btn ui-btn-secondary">All courses</Link>} />
      <div className="tabs" role="tablist" aria-label="Course sections">
        <Link to={base} className={!library ? 'tab active' : 'tab'} aria-current={!library ? 'page' : undefined}>Exams & enrollment</Link>
        <Link to={base + '/references'} className={library ? 'tab active' : 'tab'} aria-current={library ? 'page' : undefined}>Reference library</Link>
      </div>
      {library ? (
        <Library cid={cid} />
      ) : (
        <div className="grid-2 align-start">
          <Card><CardBody className="stack">
            <div className="row between"><h2>Examinations</h2></div>
            {!exams.data ? <p role="status" className="muted">Loading exams…</p> : !exams.data.length ? <EmptyState title="No examinations yet" detail="Create a draft to start building an exam." /> : <div className="list">{exams.data.map((x) => (
              <div key={x.id} className="list-row">
                <div><strong>{x.title}</strong><div className="muted">{x.published_number ? `Published revision ${x.published_number}` : 'Draft'}</div></div>
                <div className="row gap"><Badge tone={x.published_number ? 'success' : 'warning'}>{x.published_number ? 'Published' : 'Draft'}</Badge><Button variant="secondary" size="sm" onClick={() => navigate(base + '/exams/' + x.id)}>Open</Button></div>
              </div>
            ))}</div>}
            <form className="stack" onSubmit={(e) => { e.preventDefault(); void run(async () => { const created = await api<Exam>(path, 'POST', { title }); navigate(base + '/exams/' + created.id); setTitle('') }) }}>
              <TextInput label="New exam title" required value={title} onChange={(e) => setTitle(e.target.value)} />
              <div><Button variant="primary" disabled={busy}>Create draft</Button></div>
            </form>
          </CardBody></Card>
          <Card><CardBody className="stack">
            <h2>Enrollment</h2>
            {!roster.data ? <p role="status" className="muted">Loading roster…</p> : !roster.data.students.length ? <p className="muted">No enrolled students.</p> : <div className="chip-list">{roster.data.students.map((s) => <span key={s.id} className="chip">{s.username}</span>)}</div>}
            <form className="stack" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('/courses/' + cid + '/enroll', 'POST', { username }); setUsername(''); reload((n) => n + 1) }) }}>
              <TextInput label="Student username" required value={username} onChange={(e) => setUsername(e.target.value)} />
              <div><Button variant="secondary" disabled={busy}>Enroll student</Button></div>
            </form>
          </CardBody></Card>
        </div>
      )}
      {examId > 0 && examResource.error && <Banner tone="danger">{examResource.error}</Banner>}
      {(error || roster.error || exams.error) && <Banner tone="danger">{error || roster.error || exams.error}</Banner>}
    </div>
  )
}
