import { useState } from 'react'
import { api, useResource, useAction } from '../../app/api'
import { Viewer } from './Viewer'
import { Banner, EmptyState } from '../../components/feedback'
import { Badge, Button, Card, CardBody } from '../../components/ui/primitives'
import { TextInput } from '../../components/ui/forms'

export type Reference = { id: number; document_id: number; number: number; title: string; filename: string; pages: number; size: number; status: string; folder: string; topics: string[] }
export const libraryPath = (cid: number) => '/lecturer/courses/' + cid + '/references'
type Mark = { version_id: number; page: number; name: string; pinned: boolean }

export function Resources({ path }: { path: string }) {
  const { data, error } = useResource<Reference[]>(path)
  const [query, setQuery] = useState('')
  const [search, submit] = useState<string>()
  const [selected, open] = useState<{ id: number; page: number; sequence: number }>()
  const [offset, paginate] = useState(0)
  const [activePage, setActivePage] = useState(1)
  const [markRefresh, reloadMarks] = useState(0)
  const exportPolicy = useResource<{ allowed: boolean }>(data?.length ? path + '/export-policy' : '')
  const marks = useResource<Mark[]>(data?.length ? path + '/marks' : '', markRefresh)
  const { run: markAction, busy: markBusy, error: markError } = useAction()
  const selectedDoc = data?.find((d) => d.id === selected?.id)
  function jump(id: number, page: number) { setActivePage(page); open((s) => ({ id, page, sequence: (s?.sequence ?? 0) + 1 })) }
  if (error) return <Banner tone="danger">{error}</Banner>
  if (!data) return <p role="status" className="muted">Loading references…</p>
  if (!data.length) return <EmptyState title="No references selected" detail="No reference materials are available for this exam." />

  return <div className="stack">
    <div className="row between wrap"><h3>Reference materials</h3><Badge tone="neutral">{data.length} document{data.length === 1 ? '' : 's'}</Badge></div>
    <div className="row gap wrap">{data.map((d) => <Button key={d.id} variant={selected?.id === d.id ? 'primary' : 'secondary'} size="sm" onClick={() => jump(d.id, 1)}>{d.title} — v{d.number}</Button>)}</div>
    <form className="row gap wrap align-end" onSubmit={(e) => { e.preventDefault(); submit(query.trim()); paginate(0) }}>
      <div style={{ flex: '1 1 260px' }}><TextInput label="Search permitted PDFs" type="search" maxLength={160} value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      <Button variant="primary">Search</Button>
    </form>
    {search === '' && <Banner tone="warning">Enter a keyword to search.</Banner>}
    {search && <Hits path={path + '/search?' + new URLSearchParams({ q: search, offset: String(offset) })} jump={jump} offset={offset} paginate={paginate} />}

    <details className="plain-details"><summary>Bookmarks and pinned pages</summary>
      <div className="stack" style={{ marginTop: 12 }}>
        {!marks.data?.length && <p className="muted">No saved pages.</p>}
        {data.map((d) => {
          const saved = marks.data?.filter((m) => m.version_id === d.id) ?? []
          if (!saved.length) return null
          return <div key={d.id} className="stack-sm"><strong>{d.title}</strong>{saved.map((m) => <div key={m.page} className="row between gap wrap"><Button variant="ghost" size="sm" onClick={() => jump(d.id, m.page)}>{m.name || `Page ${m.page}`}{m.pinned ? ' — pinned' : ''}</Button><div className="row gap"><Button variant="secondary" size="sm" disabled={markBusy} onClick={() => void markAction(async () => { await api(path + '/marks/' + d.id + '/' + m.page, 'PUT', { name: m.name, pinned: !m.pinned }); reloadMarks((n) => n + 1) })}>{m.pinned ? 'Unpin' : 'Pin'}</Button><Button variant="ghost" size="sm" disabled={markBusy} onClick={() => void markAction(async () => { await api(path + '/marks/' + d.id + '/' + m.page, 'DELETE'); reloadMarks((n) => n + 1) })}>Remove</Button></div></div>)}</div>
        })}
      </div>
    </details>
    {(marks.error || markError) && <Banner tone="danger">{marks.error || markError}</Banner>}
    {selectedDoc && <form className="row gap wrap align-end" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const fields = new FormData(form); void markAction(async () => { await api(path + '/marks/' + selectedDoc.id + '/' + activePage, 'PUT', { name: String(fields.get('name') ?? ''), pinned: fields.has('pin') }); form.reset(); reloadMarks((n) => n + 1) }) }}>
      <div style={{ flex: '1 1 220px' }}><TextInput label="Bookmark name" name="name" maxLength={100} /></div>
      <label className="ui-check" style={{ marginBottom: 10 }}><input type="checkbox" name="pin" /> <span>Pin page</span></label>
      <Button variant="secondary" disabled={markBusy}>Bookmark page {activePage}</Button>
    </form>}
    {selected && selectedDoc && <Viewer key={selected.sequence} title={selectedDoc.title} initialPage={selected.page} focusOnOpen onPage={setActivePage} allowExport={exportPolicy.data?.allowed === true} url={'/api' + path + '/' + selected.id + '/file'} />}
  </div>
}

function Hits({ path, jump, offset, paginate }: { path: string; jump: (id: number, page: number) => void; offset: number; paginate: (n: number) => void }) {
  const result = useResource<(Reference & { page: number; snippet: string })[]>(path)
  if (result.error) return <Banner tone="danger">{result.error}</Banner>
  if (!result.data) return <p role="status" className="muted">Searching…</p>
  return <div className="stack-sm">
    {!result.data.length && <EmptyState title="No matching pages" detail="Try a different keyword or phrase." />}
    {result.data.map((h) => <Card key={h.id + '-' + h.page}><CardBody className="stack-sm"><div className="row between gap"><strong>{h.title}</strong><Badge tone="neutral">Page {h.page}</Badge></div><p className="muted">{h.snippet}</p><div><Button variant="secondary" size="sm" onClick={() => jump(h.id, h.page)}>Open page</Button></div></CardBody></Card>)}
    <div className="row gap">{offset > 0 && <Button variant="ghost" size="sm" onClick={() => paginate(offset - 30)}>Previous results</Button>}{result.data.length === 30 && <Button variant="ghost" size="sm" onClick={() => paginate(offset + 30)}>More results</Button>}</div>
  </div>
}

export function Library({ cid }: { cid: number }) {
  const path = libraryPath(cid)
  const [refresh, reload] = useState(0)
  const { data, error } = useResource<Reference[]>(path, refresh)
  const { run, busy, error: actionError } = useAction()
  const [filter, setFilter] = useState('')
  const [preview, setPreview] = useState<Reference>()
  const [target, setTarget] = useState('')
  const [file, setFile] = useState<File>()
  const [title, setTitle] = useState('')
  const [folder, setFolder] = useState('General')
  const [inputKey, resetInput] = useState(0)
  const docs = data?.filter((d) => [d.title, d.filename, d.folder, ...d.topics].join(' ').toLowerCase().includes(filter.toLowerCase()))
  return <div className="stack-page">
    <Card><CardBody className="stack">
      <h2>Upload reference PDF</h2>
      <form className="stack" onSubmit={(e) => {
        e.preventDefault()
        void run(async () => {
          if (!file) return
          const params = new URLSearchParams({ title, filename: file.name, folder })
          if (target) params.set('document_id', target)
          const response = await fetch('/api' + path + '?' + params, { method: 'POST', headers: { 'X-OpenBook-Request': '1' }, body: file })
          if (!response.ok) throw Error((await response.json()).detail)
          reload((n) => n + 1); setFile(undefined); setTitle(''); resetInput((n) => n + 1)
        })
      }}>
        <div className="grid-2">
          <label className="ui-field"><span className="ui-label">Upload destination</span><select className="ui-select" value={target} onChange={(e) => setTarget(e.target.value)}><option value="">New document</option>{data?.filter((d, i, a) => a.findIndex((x) => x.document_id === d.document_id) === i).map((d) => <option value={d.document_id} key={d.id}>New version of {d.title}</option>)}</select></label>
          <label className="ui-field"><span className="ui-label">PDF file</span><input key={inputKey} className="ui-input" required type="file" accept="application/pdf" onChange={(e) => { const f = e.target.files?.[0]; setFile(f); setTitle(f?.name.replace(/\.pdf$/i, '') ?? '') }} /></label>
          <TextInput label="Display title" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
          {!target && <TextInput label="Library folder" required maxLength={160} value={folder} onChange={(e) => setFolder(e.target.value)} />}
        </div>
        <div><Button variant="primary" disabled={busy}>Upload PDF</Button></div>
      </form>
    </CardBody></Card>
    <div className="row gap wrap align-end"><div style={{ flex: '1 1 260px' }}><TextInput label="Filter library" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} /></div><Button variant="secondary" onClick={() => reload((n) => n + 1)}>Refresh</Button></div>
    {(error || actionError) && <Banner tone="danger">{error || actionError}</Banner>}
    {!data && !error && <p role="status" className="muted">Loading library…</p>}
    {docs?.length === 0 && <EmptyState title="No matching documents" detail="Adjust your filter or upload a new reference." />}
    <div className="grid-cards">{docs?.map((d) => <Card key={d.id}><CardBody className="stack">
      <div className="row between gap"><div><h3>{d.title}</h3><p className="muted">v{d.number} — {d.filename}</p></div><Badge tone={d.status === 'searchable' ? 'success' : d.status === 'failed' ? 'danger' : 'warning'}>{d.status}</Badge></div>
      <p className="muted">{Math.ceil(d.size / 1024)} KiB — {d.pages} pages — {d.folder}{d.topics.length ? ` — ${d.topics.join(', ')}` : ''}</p>
      <div className="row gap wrap"><Button variant="secondary" size="sm" onClick={() => setPreview(d)}>Preview</Button>{d.status === 'failed' && <Button variant="danger" size="sm" disabled={busy} onClick={() => void run(async () => { await api(path + '/' + d.id + '/retry', 'POST'); reload((n) => n + 1) })}>Retry indexing</Button>}</div>
      <details className="plain-details"><summary>Organize</summary><form className="stack" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(async () => { await api(path + '/documents/' + d.document_id, 'PUT', { folder: f.get('folder'), topics: String(f.get('topics')).split(',').map((x) => x.trim()).filter(Boolean) }); reload((n) => n + 1) }) }}>
        <TextInput label="Folder" name="folder" required defaultValue={d.folder} />
        <TextInput label="Topics, comma-separated" name="topics" defaultValue={d.topics.join(', ')} />
        <div><Button variant="secondary" size="sm" disabled={busy}>Save organization</Button></div>
      </form></details>
    </CardBody></Card>)}</div>
    {preview && <Viewer key={preview.id} url={'/api' + path + '/' + preview.id + '/file'} title={preview.title} focusOnOpen />}
  </div>
}
