import { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaBook, FaPlus, FaEdit, FaTrash, FaTimes, FaSpinner, FaCheckCircle, FaUniversity, FaShareAlt, FaLayerGroup,
  FaExclamationTriangle, FaUsers, FaCheck, FaSearch, FaCalendarAlt, FaFolderOpen,
} from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import { AdminPage, PageHeader, Tabs, SearchInput, AdminSelect, EmptyState, StatCards, TableFooter, ProgressBar, toOptions, initialsOf } from '@/components/admin-ui'
import MiniProjectEditor, { DEFAULT_DELIVERABLES } from '@/app/institute/college-labs-upload/components/MiniProjectEditor'
import { type Deliverable, type LibraryGrant, type LibraryProject, fmtDate } from '@/app/institute/college-labs-upload/components/miniProjectAdminShared'

/* Eklav admin: the shared Mini Project Library.
   Write a project once, then give colleges (a branch and joining year at a time) access to it.
   Each college gets a linked copy: its students do the project and its faculty review it as usual,
   and editing the project here updates every college. */

type Institute = { _id: string; name: string; domain: string }
type AccessRow = LibraryGrant & { missing?: boolean; started: number; submitted: number; evaluated: number }
type Section = 'projects' | 'colleges'

const ALL_BRANCHES = 'All Branches'
const BRANCHES = ['CSE', 'ECE', 'EEE', 'IT', 'Mechanical', 'Civil', 'Chemical', 'Aerospace', 'Biomedical']
const THIS_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: 6 }, (_, i) => String(THIS_YEAR - 4 + i))
const NOT_SHARED = '__none'
const ALL_YEARS = 'All Years'

const collegesOf = (p: LibraryProject) => [...new Map(p.grants.map(g => [g.instituteId, g.instituteName])).entries()]

const MiniProjectLibrary = () => {
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = (path: string, init: RequestInit = {}) =>
    fetch(`${baseURL}/api/institute/mini-project-library${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    }).then(async r => {
      const j = await r.json().catch(() => ({}))
      if (!r.ok || j.success === false) throw Object.assign(new Error(j.message || 'Something went wrong'), { data: j })
      return j
    })

  const [rows, setRows] = useState<LibraryProject[] | null>(null)
  const [institutes, setInstitutes] = useState<Institute[]>([])
  const [defaults, setDefaults] = useState<Deliverable[]>(DEFAULT_DELIVERABLES)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [section, setSection] = useState<Section>('projects')

  const load = () =>
    api('')
      .then(j => {
        setRows(j.data || []); setInstitutes(j.institutes || [])
        if (j.defaults?.deliverables?.length) setDefaults(j.defaults.deliverables)
      })
      .catch(e => { setError(e.message); setRows([]) })
  useEffect(() => { if (token) load() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  // filters, selection, paging
  const [search, setSearch] = useState('')
  const [techF, setTechF] = useState('')
  const [collegeF, setCollegeF] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  useEffect(() => setPage(1), [search, techF, collegeF, pageSize])

  const techs = useMemo(() => [...new Set((rows ?? []).map(p => p.technology).filter(Boolean))].sort(), [rows])
  const shown = useMemo(() => (rows ?? []).filter(p =>
    (!search || `${p.title} ${p.technology} ${p.summary}`.toLowerCase().includes(search.toLowerCase())) &&
    (!techF || p.technology === techF) &&
    (!collegeF || (collegeF === NOT_SHARED ? p.grants.length === 0 : p.grants.some(g => g.instituteId === collegeF)))), [rows, search, techF, collegeF])
  const pageRows = shown.slice((page - 1) * pageSize, page * pageSize)
  const allShownOn = shown.length > 0 && shown.every(p => selected.has(p._id))
  const toggle = (id: string) => setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const toggleAllShown = () => setSelected(s => {
    const n = new Set(s)
    if (allShownOn) shown.forEach(p => n.delete(p._id)); else shown.forEach(p => n.add(p._id))
    return n
  })

  const stats = useMemo(() => {
    const r = rows ?? []
    return {
      projects: r.length,
      shared: r.filter(p => p.grants.length).length,
      colleges: new Set(r.flatMap(p => p.grants.map(g => g.instituteId))).size,
      batches: r.reduce((a, p) => a + p.grants.length, 0),
    }
  }, [rows])

  // ---- editor
  const [editing, setEditing] = useState<LibraryProject | 'new' | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const openEdit = (p: LibraryProject) => {
    setOpening(p._id)
    api(`/${p._id}`).then(j => setEditing(j.data)).catch(e => setError(e.message)).finally(() => setOpening(null))
  }

  // ---- delete
  const [toDelete, setToDelete] = useState<LibraryProject | null>(null)
  const [deleting, setDeleting] = useState(false)
  const remove = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await api(`/${toDelete._id}`, { method: 'DELETE' })
      setNotice(`Deleted “${toDelete.title}” from the library`)
      setSelected(s => { const n = new Set(s); n.delete(toDelete._id); return n })
      setToDelete(null); load()
    } catch (e: any) { setError(e.message); setToDelete(null) } finally { setDeleting(false) }
  }

  // ---- give access
  const [granting, setGranting] = useState<string[] | null>(null)   // library ids
  // ---- who has a project
  const [accessFor, setAccessFor] = useState<LibraryProject | null>(null)

  const collegeOptions = [{ value: '', label: 'All' }, { value: NOT_SHARED, label: 'Not shared yet' }, ...institutes.map(i => ({ value: i._id, label: i.name }))]

  return (
    <AdminPage className="mpl-page">
      <PageHeader
        icon={FaBook}
        title="Mini Project Library"
        subtitle="Every project here is open to students on eklav.in. Give colleges access and their students do it too, reviewed by their faculty."
        actions={
          <Tabs<Section> value={section} onChange={setSection} items={[
            { value: 'projects', label: 'Projects', icon: FaLayerGroup, count: rows?.length ?? '—' },
            { value: 'colleges', label: 'Colleges', icon: FaUniversity, count: stats.colleges },
          ]} />
        }
      />
      <MplStyles />
      {error && <div className="aui-alert"><span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}
      {notice && <div className="aui-alert aui-alert-success"><FaCheckCircle /> <span>{notice}</span><button type="button" className="aui-alert-close" onClick={() => setNotice('')}><FaTimes size={11} /></button></div>}

      <StatCards loading={rows === null} items={[
        { label: 'Library projects', value: stats.projects, icon: FaBook, tone: 'orange' },
        { label: 'Shared with colleges', value: stats.shared, icon: FaShareAlt, tone: 'green', hint: stats.projects ? `${stats.projects - stats.shared} not shared yet` : undefined },
        { label: 'Colleges with access', value: stats.colleges, icon: FaUniversity, tone: 'blue', hint: `of ${institutes.length} colleges` },
        { label: 'Batches assigned', value: stats.batches, icon: FaUsers, tone: 'purple', hint: 'a college branch + joining year' },
      ]} />

      {section === 'colleges' ? (
        <CollegesView rows={rows} institutes={institutes}
          onOpen={id => { setCollegeF(id); setSection('projects') }} />
      ) : (
      <div className="aui-card">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Projects</h3>
            <p>Tick projects and use “Give access” to share many at once with one or more colleges</p>
          </div>
          <div className="aui-toolbar-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Search projects…" />
            <AdminSelect label="Technology" prefix="Tech" value={techF} options={toOptions('All', techs)} onChange={setTechF} />
            <AdminSelect label="College" prefix="College" value={collegeF} options={collegeOptions} onChange={setCollegeF} />
            <button type="button" className="aui-btn aui-btn-primary" onClick={() => setEditing('new')}><FaPlus size={11} /> New Project</button>
          </div>
        </div>

        {selected.size > 0 && (
          <div className="mpl-bulk">
            <span className="mpl-bulk-n">{selected.size}</span>
            <span>project{selected.size === 1 ? '' : 's'} selected</span>
            {!allShownOn && shown.length > 0 && <button type="button" className="mpl-link" onClick={toggleAllShown}>Select all {shown.length} shown</button>}
            <button type="button" className="mpl-link" onClick={() => setSelected(new Set())}>Clear</button>
            <button type="button" className="aui-btn aui-btn-primary mpl-bulk-go" onClick={() => setGranting([...selected])}><FaShareAlt size={11} /> Give access…</button>
          </div>
        )}

        {rows === null ? (
          <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div>
        ) : shown.length === 0 ? (
          <EmptyState icon={FaFolderOpen}
            title={rows.length ? 'No projects match these filters' : 'The library is empty'}
            text={rows.length ? undefined : 'Add a project once, then give any number of colleges access to it.'}
            action={rows.length ? undefined : <button type="button" className="aui-btn aui-btn-primary" onClick={() => setEditing('new')}><FaPlus size={11} /> New Project</button>} />
        ) : (
          <>
          <div className="aui-table-scroll">
            <table className="aui-table mpl-table">
              <thead>
                <tr>
                  <th className="mpl-chk-col"><Check on={allShownOn} partial={!allShownOn && shown.some(p => selected.has(p._id))} onClick={toggleAllShown} title="Select every project shown" /></th>
                  <th>#</th><th>Project</th><th>Colleges with access</th><th>Updated</th><th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((p, i) => {
                  const colleges = collegesOf(p)
                  return (
                    <tr key={p._id} className={selected.has(p._id) ? 'is-selected' : ''}>
                      <td className="mpl-chk-col"><Check on={selected.has(p._id)} onClick={() => toggle(p._id)} title="Select" /></td>
                      <td className="aui-num">{(page - 1) * pageSize + i + 1}</td>
                      <td>
                        <div className="aui-stack mpl-title">
                          <strong>{p.title}</strong>
                          <small>{p.technology || 'Mini Project'} · {p.deliverables.length} deliverables · {p.maxMarks} marks</small>
                        </div>
                      </td>
                      <td>
                        {colleges.length === 0 ? <span className="aui-badge aui-badge-muted">Not shared</span> : (
                          <button type="button" className="mpl-colleges" onClick={() => setAccessFor(p)} title="See who has it">
                            {colleges.slice(0, 2).map(([id, name]) => <span key={id} className="mpl-college-chip">{name}</span>)}
                            {colleges.length > 2 && <span className="mpl-college-more">+{colleges.length - 2}</span>}
                            <small>{p.grants.length} batch{p.grants.length === 1 ? '' : 'es'}</small>
                          </button>
                        )}
                      </td>
                      <td><span className="aui-hint">{p.updatedAt ? fmtDate(p.updatedAt) : '—'}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => setGranting([p._id])}><FaShareAlt size={10} /> Give access</button>
                          <button type="button" className="aui-icon-btn" title="Colleges with access" onClick={() => setAccessFor(p)}><FaUniversity size={12} /></button>
                          <button type="button" className="aui-icon-btn" title="Edit" disabled={opening === p._id} onClick={() => openEdit(p)}>{opening === p._id ? <FaSpinner className="aui-spin" size={12} /> : <FaEdit size={12} />}</button>
                          <button type="button" className="aui-icon-btn" title={p.grants.length ? 'Remove every college’s access first' : 'Delete'} disabled={p.grants.length > 0} onClick={() => setToDelete(p)}><FaTrash size={12} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <TableFooter page={page} pageSize={pageSize} total={shown.length} onPageChange={setPage}
            pageSizeOptions={[25, 50, 100]} onPageSizeChange={setPageSize} noun="projects" />
          </>
        )}
      </div>
      )}

      <MiniProjectEditor target={editing} defaults={defaults} api={api} mode="library"
        onClose={() => setEditing(null)}
        onSaved={msg => { setNotice(msg); setEditing(null); load() }} />

      {granting && (
        <GrantModal ids={granting} rows={rows ?? []} institutes={institutes} api={api}
          onClose={() => setGranting(null)}
          onDone={msg => { setNotice(msg); setGranting(null); setSelected(new Set()); load() }} />
      )}

      {accessFor && (
        <AccessDrawer project={accessFor} api={api}
          onClose={() => setAccessFor(null)}
          onGive={() => { setGranting([accessFor._id]); setAccessFor(null) }}
          onChanged={msg => { setNotice(msg); load() }} />
      )}

      <Modal show={!!toDelete} onHide={() => !deleting && setToDelete(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-body">
          <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Delete “{toDelete?.title}”?</h3>
          <p className="aui-hint" style={{ fontSize: '0.82rem' }}>It is removed from the library permanently. No college has it. If students on eklav.in have already worked on it, it can’t be deleted.</p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" disabled={deleting} onClick={() => setToDelete(null)}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" disabled={deleting} onClick={remove}>{deleting ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Delete</button>
        </div>
      </Modal>
    </AdminPage>
  )
}

/* ─────────── checkbox ─────────── */

const Check = ({ on, partial, onClick, title }: { on: boolean; partial?: boolean; onClick: () => void; title?: string }) => (
  <button type="button" role="checkbox" aria-checked={partial ? 'mixed' : on} title={title}
    className={`mpl-chk${on ? ' is-on' : ''}${partial ? ' is-partial' : ''}`} onClick={onClick}>
    {on ? <FaCheck size={9} /> : partial ? <i /> : null}
  </button>
)

/* ─────────── give access ─────────── */

const GrantModal = ({ ids, rows, institutes, api, onClose, onDone }: {
  ids: string[]; rows: LibraryProject[]; institutes: Institute[]; api: (p: string, i?: RequestInit) => Promise<any>
  onClose: () => void; onDone: (msg: string) => void
}) => {
  const picked = rows.filter(r => ids.includes(r._id))
  const allGrants = picked.flatMap(p => p.grants)

  // Access that already exists: per college, the batches it has and how many of the picked projects it has.
  const existing = useMemo(() => {
    const m = new Map<string, { batches: string[]; projects: number }>()
    for (const p of picked) {
      const seen = new Set<string>()
      for (const g of p.grants) {
        const e = m.get(g.instituteId) ?? { batches: [], projects: 0 }
        const label = `${g.branch} · ${g.year}`
        if (!e.batches.includes(label)) e.batches.push(label)
        if (!seen.has(g.instituteId)) { e.projects++; seen.add(g.instituteId) }
        m.set(g.instituteId, e)
      }
    }
    return m
  }, [picked])
  // A college is "locked" only when every picked project already reaches it (removal lives in Manage access).
  const hasAll = (id: string) => (existing.get(id)?.projects ?? 0) === picked.length

  // Open with what is already saved, so the admin sees the current access instead of blank defaults.
  const initial = useMemo(() => {
    const branches = [...new Set(allGrants.map(g => g.branch))]
    const ys = [...new Set(allGrants.map(g => g.year))]
    const dues = [...new Set(allGrants.map(g => (g.dueDate ? String(g.dueDate).slice(0, 10) : '')))]
    return {
      colleges: new Set(institutes.filter(i => hasAll(i._id)).map(i => i._id)),
      branch: branches.length === 1 ? branches[0] : ALL_BRANCHES,
      years: ys.includes(ALL_YEARS) ? new Set([ALL_YEARS]) : ys.length ? new Set(ys) : new Set([String(THIS_YEAR - 1)]),
      dueDate: dues.length === 1 ? dues[0] : '',
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [colleges, setColleges] = useState<Set<string>>(initial.colleges)
  const [q, setQ] = useState('')
  const [branch, setBranch] = useState(initial.branch)
  const [years, setYears] = useState<Set<string>>(initial.years)
  const [dueDate, setDueDate] = useState(initial.dueDate)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [view, setView] = useState<'all' | 'access' | 'new' | 'selected'>('all')
  const sharedCount = institutes.filter(i => existing.has(i._id)).length
  const newPicks = [...colleges].filter(id => !hasAll(id)).length
  // Colleges with access first, then A–Z, so a long list stays predictable.
  const list = institutes
    .filter(i => !q || `${i.name} ${i.domain}`.toLowerCase().includes(q.toLowerCase()))
    .filter(i => view === 'all' || (view === 'access' ? existing.has(i._id) : view === 'new' ? !existing.has(i._id) : colleges.has(i._id)))
    .sort((a, b) => Number(existing.has(b._id)) - Number(existing.has(a._id)) || a.name.localeCompare(b.name))
  const pickable = list.filter(i => !hasAll(i._id))
  const allShownOn = pickable.length > 0 && pickable.every(i => colleges.has(i._id))
  const toggleShown = () => setColleges(c => {
    const n = new Set(c)
    pickable.forEach(i => (allShownOn ? n.delete(i._id) : n.add(i._id)))
    return n
  })
  const flip = <T,>(set: Set<T>, v: T) => { const n = new Set(set); n.has(v) ? n.delete(v) : n.add(v); return n }
  const total = ids.length * colleges.size * years.size

  // how many of those batches already have the project (skipped by the server)
  const already = useMemo(() => {
    let n = 0
    for (const p of picked) for (const g of p.grants)
      if (colleges.has(g.instituteId) && years.has(g.year) && g.branch.toLowerCase() === branch.trim().toLowerCase()) n++
    return n
  }, [picked, colleges, years, branch])
  const nothingNew = total > 0 && already >= total

  const submit = async () => {
    if (!colleges.size) return setErr('Choose at least one college')
    if (!branch.trim()) return setErr('Choose a branch')
    if (!years.size) return setErr('Choose at least one joining year')
    setBusy(true); setErr('')
    try {
      const j = await api('/grant', { method: 'POST', body: JSON.stringify({ libraryIds: ids, instituteIds: [...colleges], branch, years: [...years], dueDate: dueDate || null }) })
      const parts = [`Access given: ${j.created} new batch assignment${j.created === 1 ? '' : 's'}`]
      if (j.skipped) parts.push(`${j.skipped} already had it`)
      if (j.failed?.length) parts.push(`could not reach ${j.failed.join(', ')}`)
      onDone(parts.join(' · '))
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} centered size="xl" contentClassName="aui-modal" backdropClassName="aui-backdrop" dialogClassName="mpl-grant-dialog">
      <div className="aui-modal-head">
        <div>
          <h3>Give access to {ids.length === 1 ? `“${picked[0]?.title ?? 'project'}”` : `${ids.length} projects`}</h3>
          <p>{sharedCount
            ? <>Already shared with <b>{sharedCount}</b> college{sharedCount === 1 ? '' : 's'} (ticked below). Add colleges or batches; to remove access use <b>Manage access</b>.</>
            : 'Students of the chosen colleges, branch and joining year get the project under Mini Projects'}</p>
        </div>
        <button type="button" className="aui-icon-btn" onClick={() => !busy && onClose()} aria-label="Close"><FaTimes size={12} /></button>
      </div>
      <div className="aui-modal-body mpl-grant">
        <section>
          <div className="mpl-grant-h">
            <span className="mpl-step">1</span><h4>Colleges</h4>
            <small>{institutes.length} total{newPicks ? <> · <b className="mpl-new-n">{newPicks} new</b></> : null}</small>
            {pickable.length > 0 && <button type="button" className="mpl-link" onClick={toggleShown}>
              {allShownOn ? 'Clear shown' : q || view !== 'all' ? `Select ${pickable.length} shown` : 'Select all'}</button>}
          </div>
          <label className="mpl-search"><FaSearch size={11} /><input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${institutes.length} colleges by name or domain…`} />
            {q && <button type="button" className="mpl-search-x" onClick={() => setQ('')} aria-label="Clear search"><FaTimes size={10} /></button>}</label>
          <div className="mpl-seg">
            {([['all', 'All', institutes.length], ['access', 'Has access', sharedCount], ['new', 'Not shared', institutes.length - sharedCount], ['selected', 'Selected', colleges.size]] as const).map(([k, l, n]) => (
              <button type="button" key={k} className={view === k ? 'is-on' : ''} onClick={() => setView(k)}>{l} <span>{n}</span></button>
            ))}
          </div>
          <div className="mpl-colleges-list">
            {list.length === 0 ? <p className="aui-hint" style={{ padding: 12, margin: 0 }}>{q ? `No colleges match “${q}”` : 'No colleges here'}</p> : list.map(i => (
              (() => {
                const ex = existing.get(i._id)
                const locked = hasAll(i._id)
                return (
                  <button type="button" key={i._id} className={`mpl-college${colleges.has(i._id) ? ' is-on' : ''}${locked ? ' is-locked' : ''}`}
                    title={locked ? 'Already has access. To remove it, use Manage access.' : undefined}
                    onClick={() => { if (locked) return; setErr(''); setColleges(c => flip(c, i._id)) }}>
                    <span className="mpl-chk-mini">{colleges.has(i._id) && <FaCheck size={8} />}</span>
                    <span className="aui-avatar">{initialsOf(i.name)}</span>
                    <span className="mpl-college-t">
                      <strong>{i.name}</strong>
                      <small title={ex ? ex.batches.join(', ') : undefined}>{ex ? ex.batches.slice(0, 2).join(', ') + (ex.batches.length > 2 ? ` +${ex.batches.length - 2}` : '') : (i.domain || '—').replace(/^https?:\/\//, '')}</small>
                    </span>
                    {ex && <span className="mpl-has-tag"><FaCheckCircle size={9} /> {picked.length > 1 ? `${ex.projects}/${picked.length}` : 'Has access'}</span>}
                  </button>
                )
              })()
            ))}
          </div>
        </section>

        <section>
          <div className="mpl-grant-h"><span className="mpl-step">2</span><h4>Batch</h4><small>who in those colleges gets it</small></div>
          <label className="aui-label">Branch</label>
          <div className="mpl-chips">
            <button type="button" className={`mpl-chip${branch === ALL_BRANCHES ? ' is-on' : ''}`} onClick={() => setBranch(ALL_BRANCHES)}>All Branches</button>
            {BRANCHES.map(b => <button type="button" key={b} className={`mpl-chip${branch === b ? ' is-on' : ''}`} onClick={() => setBranch(b)}>{b}</button>)}
          </div>
          <label className="aui-label" style={{ marginTop: 14 }}>Joining year <span className="aui-optional">All Years, or pick one or more</span></label>
          <div className="mpl-chips">
            <button type="button" className={`mpl-chip${years.has(ALL_YEARS) ? ' is-on' : ''}`} onClick={() => { setErr(''); setYears(new Set([ALL_YEARS])) }}>All Years</button>
            {YEARS.map(y => <button type="button" key={y} className={`mpl-chip${years.has(y) ? ' is-on' : ''}`}
              onClick={() => { setErr(''); setYears(s => { const n = flip(s, y); n.delete(ALL_YEARS); return n }) }}>{y}</button>)}
          </div>
          <label className="aui-label" style={{ marginTop: 14 }}>Due date <span className="aui-optional">optional · each college can change it</span></label>
          <div className="mpl-date"><FaCalendarAlt size={12} /><input type="date" className="aui-input" value={dueDate} onChange={e => setDueDate(e.target.value)} style={{ colorScheme: 'dark' }} /></div>
        </section>

        {err && <div className="mpl-err"><FaExclamationTriangle /> {err}</div>}
      </div>
      <div className="aui-modal-foot mpl-grant-foot">
        <div className="mpl-grant-sum">
          <FaShareAlt />
          <span>
            {!colleges.size || !years.size ? 'Choose colleges and at least one joining year.'
              : nothingNew ? <>Everything selected is <b>already shared</b>. Tick another college or pick another branch / year.</>
              : <><b>{total - already}</b> new batch assignment{total - already === 1 ? '' : 's'} across <b>{colleges.size}</b> college{colleges.size === 1 ? '' : 's'}{already ? <> ({already} already in place)</> : ''}</>}
          </span>
        </div>
        <button type="button" className="aui-btn" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="aui-btn aui-btn-primary" disabled={busy || !total || nothingNew} onClick={submit}
          title={nothingNew ? 'These colleges already have this batch. Pick another college, branch or year to add.' : undefined}>
          {busy ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} {nothingNew ? 'Already up to date' : sharedCount ? 'Save access' : 'Give access'}
        </button>
      </div>
    </Modal>
  )
}

/* ─────────── who has a project ─────────── */

const AccessDrawer = ({ project, api, onClose, onGive, onChanged }: {
  project: LibraryProject; api: (p: string, i?: RequestInit) => Promise<any>
  onClose: () => void; onGive: () => void; onChanged: (msg: string) => void
}) => {
  const [rows, setRows] = useState<AccessRow[] | null>(null)
  const [err, setErr] = useState('')
  const [confirm, setConfirm] = useState<{ row: AccessRow; students?: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () => api(`/${project._id}/access`).then(j => setRows(j.data || [])).catch(e => { setErr(e.message); setRows([]) })
  useEffect(() => { load() }, [project._id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) (confirm ? setConfirm(null) : onClose()) }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [confirm, busy, onClose])

  const revoke = async (row: AccessRow, force = false) => {
    setBusy(true); setErr('')
    try {
      const j = await api('/revoke', { method: 'POST', body: JSON.stringify({ libraryId: project._id, projectId: row.projectId, force }) })
      setConfirm(null)
      onChanged(`Removed ${row.instituteName} (${row.branch} ${row.year}) from “${project.title}”${j.deletedSubmissions ? ` · ${j.deletedSubmissions} student submission(s) deleted` : ''}`)
      load()
    } catch (e: any) {
      if (e.data?.needsForce) setConfirm({ row, students: e.data.students })
      else { setErr(e.message); setConfirm(null) }
    } finally { setBusy(false) }
  }

  const byCollege = useMemo(() => {
    const m = new Map<string, AccessRow[]>()
    for (const r of rows ?? []) m.set(r.instituteId, [...(m.get(r.instituteId) || []), r])
    return [...m.values()]
  }, [rows])

  return (
    <>
      <div className="mpl-scrim" onClick={() => !busy && onClose()} />
      <aside className="mpl-drawer" role="dialog" aria-label="Colleges with access">
        <header className="mpl-drawer-h">
          <span className="mpl-drawer-ico"><FaUniversity /></span>
          <div><h3>{project.title}</h3><p>Colleges and batches that have this project</p></div>
          <button type="button" className="aui-icon-btn" onClick={onClose} aria-label="Close"><FaTimes size={12} /></button>
        </header>
        <div className="mpl-drawer-b">
          {err && <div className="mpl-err"><FaExclamationTriangle /> {err}</div>}
          {rows === null ? (
            <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div>
          ) : rows.length === 0 ? (
            <EmptyState icon={FaShareAlt} title="No college has this project yet" text="Give access to share it with one or more colleges."
              action={<button type="button" className="aui-btn aui-btn-primary" onClick={onGive}><FaShareAlt size={11} /> Give access</button>} />
          ) : byCollege.map(list => (
            <div key={list[0].instituteId} className="mpl-acc">
              <div className="mpl-acc-h">
                <span className="aui-avatar">{initialsOf(list[0].instituteName)}</span>
                <div><strong>{list[0].instituteName}</strong><small>{list[0].domain || ''}</small></div>
              </div>
              {list.map(r => (
                <div key={r.projectId} className="mpl-acc-r">
                  <div className="mpl-acc-batch">
                    <span className="aui-badge aui-badge-blue">{r.branch} {r.year}</span>
                    <small>{r.dueDate ? `Due ${fmtDate(r.dueDate)}` : 'No deadline'}</small>
                  </div>
                  {r.missing ? <span className="aui-badge aui-badge-red">Removed at the college</span> : (
                    <div className="mpl-acc-stats">
                      <span><b>{r.started}</b> started</span>
                      <span><b>{r.submitted}</b> submitted</span>
                      <div style={{ width: 90 }}><ProgressBar value={r.submitted ? (r.evaluated / r.submitted) * 100 : 0} label={`${r.evaluated} graded`} tone="green" /></div>
                    </div>
                  )}
                  <button type="button" className="aui-icon-btn" title="Remove access" disabled={busy} onClick={() => setConfirm({ row: r })}><FaTrash size={11} /></button>
                </div>
              ))}
            </div>
          ))}
        </div>
        {rows && rows.length > 0 && (
          <footer className="mpl-drawer-f">
            <span className="aui-hint">{byCollege.length} college{byCollege.length === 1 ? '' : 's'} · {rows.length} batch{rows.length === 1 ? '' : 'es'}</span>
            <button type="button" className="aui-btn aui-btn-primary" onClick={onGive}><FaShareAlt size={11} /> Give access</button>
          </footer>
        )}
      </aside>

      <Modal show={!!confirm} onHide={() => !busy && setConfirm(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop" style={{ zIndex: 2100 }}>
        {confirm && (
          <>
            <div className="aui-modal-body">
              <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Remove {confirm.row.instituteName} ({confirm.row.branch} {confirm.row.year})?</h3>
              {confirm.students ? (
                <p className="mpl-warn"><FaExclamationTriangle /> <span><b>{confirm.students} student{confirm.students === 1 ? ' has' : 's have'}</b> started this project there. Removing access deletes their files, marks and feedback permanently.</span></p>
              ) : (
                <p className="aui-hint" style={{ fontSize: '0.82rem' }}>Students of that batch will no longer see “{project.title}”. You can give access again at any time.</p>
              )}
            </div>
            <div className="aui-modal-foot">
              <button type="button" className="aui-btn" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-danger" disabled={busy} onClick={() => revoke(confirm.row, !!confirm.students)}>
                {busy ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} {confirm.students ? 'Remove and delete work' : 'Remove access'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}

/* ─────────── colleges overview ─────────── */

const CollegesView = ({ rows, institutes, onOpen }: { rows: LibraryProject[] | null; institutes: Institute[]; onOpen: (id: string) => void }) => {
  const [q, setQ] = useState('')
  const data = useMemo(() => institutes.map(i => {
    const mine = (rows ?? []).filter(p => p.grants.some(g => g.instituteId === i._id))
    const grants = mine.flatMap(p => p.grants.filter(g => g.instituteId === i._id).map(g => ({ ...g, technology: p.technology })))
    return {
      ...i,
      projects: mine.length,
      batches: [...new Set(grants.map(g => `${g.branch} ${g.year}`))],
      techs: [...new Set(grants.map(g => g.technology).filter(Boolean))],
    }
  }).filter(i => !q || `${i.name} ${i.domain}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.projects - a.projects || a.name.localeCompare(b.name)), [rows, institutes, q])

  return (
    <div className="aui-card">
      <div className="aui-toolbar">
        <div className="aui-toolbar-title"><h3>Colleges</h3><p>How much of the library each college has. Open one to see and manage its projects.</p></div>
        <div className="aui-toolbar-filters"><SearchInput value={q} onChange={setQ} placeholder="Search colleges…" /></div>
      </div>
      {rows === null ? <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div> : data.length === 0 ? (
        <EmptyState icon={FaUniversity} title="No colleges found" />
      ) : (
        <div className="aui-table-scroll">
          <table className="aui-table">
            <thead><tr><th>#</th><th>College</th><th>Projects</th><th>Batches</th><th>Technologies</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {data.map((c, i) => (
                <tr key={c._id}>
                  <td className="aui-num">{i + 1}</td>
                  <td>
                    <div className="mpl-college-cell">
                      <span className="aui-avatar">{initialsOf(c.name)}</span>
                      <div className="aui-stack"><strong>{c.name}</strong><small>{c.domain || '—'}</small></div>
                    </div>
                  </td>
                  <td>{c.projects ? <b className="mpl-big">{c.projects}</b> : <span className="aui-badge aui-badge-muted">None yet</span>}</td>
                  <td><div className="mpl-tags">{c.batches.slice(0, 4).map(b => <span key={b} className="aui-badge aui-badge-blue">{b}</span>)}{c.batches.length > 4 && <span className="aui-hint">+{c.batches.length - 4}</span>}</div></td>
                  <td><div className="mpl-tags">{c.techs.slice(0, 3).map(t => <span key={t} className="aui-badge aui-badge-muted">{t}</span>)}{c.techs.length > 3 && <span className="aui-hint">+{c.techs.length - 3}</span>}</div></td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => onOpen(c._id)}><FaLayerGroup size={10} /> {c.projects ? 'View projects' : 'Give projects'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

const MplStyles = () => (
  <style>{`
    .mpl-chk-col { width: 44px; }
    .mpl-chk { width: 18px; height: 18px; border-radius: 5px; border: 1.5px solid #4b5058; background: #17191c; display: grid; place-items: center; color: #fff; cursor: pointer; padding: 0; transition: all .12s; }
    .mpl-chk:hover { border-color: #ff9a3c; }
    .mpl-chk.is-on { background: #ff7a00; border-color: #ff7a00; }
    .mpl-chk.is-partial { border-color: #ff7a00; }
    .mpl-chk.is-partial i { width: 8px; height: 2px; border-radius: 2px; background: #ff9a3c; }
    .mpl-table tr.is-selected td { background: rgba(255,122,0,.05); }
    .mpl-title { max-width: 460px; }
    .mpl-title strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mpl-bulk { display: flex; align-items: center; gap: 12px; margin: 0 20px 12px; padding: 10px 12px 10px 14px; border-radius: 12px;
      background: rgba(255,122,0,.08); border: 1px solid rgba(255,122,0,.28); font-size: .84rem; color: #e5e7eb; }
    .mpl-bulk-n { min-width: 26px; height: 26px; padding: 0 8px; border-radius: 999px; display: grid; place-items: center; background: #ff7a00; color: #fff; font-weight: 800; font-size: .8rem; }
    .mpl-bulk-go { margin-left: auto; }
    .mpl-link { border: none; background: none; padding: 0; color: #ff9a3c; font-size: .8rem; font-weight: 600; cursor: pointer; }
    .mpl-link:hover { text-decoration: underline; }
    .mpl-colleges { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; border: none; background: none; padding: 0; cursor: pointer; text-align: left; max-width: 340px; }
    .mpl-colleges small { color: #858a90; font-size: .72rem; margin-left: 2px; }
    .mpl-colleges:hover .mpl-college-chip { border-color: rgba(255,122,0,.5); }
        .mpl-has-tag { margin-left: auto; flex-shrink: 0; white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border-radius: 999px; font-size: .66rem; font-weight: 700; color: #4ade80; background: rgba(34,197,94,.12); border: 1px solid rgba(34,197,94,.3); }
        .mpl-college.is-locked { cursor: default; }
    .mpl-college.is-locked .mpl-chk-mini { opacity: .75; }
    .mpl-college-chip { padding: 3px 10px; border-radius: 999px; font-size: .74rem; font-weight: 600; color: #e5e7eb; background: #1b1e21; border: 1px solid #2f3337; white-space: nowrap; max-width: 150px; overflow: hidden; text-overflow: ellipsis; }
    .mpl-college-more { padding: 3px 8px; border-radius: 999px; font-size: .72rem; font-weight: 700; color: #ff9a3c; background: rgba(255,122,0,.1); }
    .mpl-college-cell { display: flex; align-items: center; gap: 10px; }
    .mpl-big { font-size: 1.05rem; color: #ff9a3c; }
    .mpl-tags { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }

    .mpl-grant-dialog { max-width: 980px; }
    .mpl-grant > section:first-child { display: flex; flex-direction: column; height: min(480px, calc(100vh - 290px)); min-height: 300px; }
    .mpl-grant > section:first-child .mpl-colleges-list { flex: 1; max-height: none; min-height: 0; }
    .mpl-seg { display: flex; gap: 4px; padding: 3px; border-radius: 9px; background: #17191c; border: 1px solid #25282b; margin-bottom: 8px; }
    .mpl-seg button { flex: 1; border: none; background: transparent; color: #9ca3af; font-size: .74rem; font-weight: 600; padding: 5px 6px; border-radius: 7px; cursor: pointer; white-space: nowrap; }
    .mpl-seg button span { margin-left: 3px; font-size: .68rem; color: #6b7280; }
    .mpl-seg button.is-on { background: #2a2d31; color: #fff; }
    .mpl-seg button.is-on span { color: #ff9a3c; }
    .mpl-search-x { border: none; background: #2a2d31; color: #9ca3af; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; }
    .mpl-new-n { color: #ff9a3c; }
    .mpl-grant-foot { display: flex; align-items: center; gap: 10px; }
    .mpl-grant-foot .mpl-grant-sum { flex: 1; margin-right: auto; padding: 8px 12px; }
    .mpl-grant { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.25rem; background: #0b0c0d; }
    .mpl-grant > section { background: #111315; border: 1px solid #25282b; border-radius: 14px; padding: 1rem 1.1rem; min-width: 0; }
    .mpl-grant-h { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
    .mpl-grant-h h4 { margin: 0; font-size: .95rem; font-weight: 700; color: #f3f4f6; }
    .mpl-grant-h small { color: #858a90; font-size: .74rem; flex: 1; }
    .mpl-step { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; font-size: .74rem; font-weight: 800; color: #fff; background: #ff7a00; flex-shrink: 0; }
    .mpl-search { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border-radius: 9px; border: 1px solid #34383d; background: #17191c; color: #6b7280; margin-bottom: 8px; }
    .mpl-search input { flex: 1; border: none; background: transparent; color: #f1f5f9; font-size: .84rem; outline: none; min-width: 0; }
    .mpl-colleges-list { display: flex; flex-direction: column; gap: 2px; max-height: 300px; overflow-y: auto; padding-right: 2px; }
    .mpl-college { display: flex; align-items: center; gap: 10px; padding: 6px 10px; flex-shrink: 0; border-radius: 10px; border: 1px solid transparent; background: transparent; color: inherit; text-align: left; cursor: pointer; }
    .mpl-college:hover { background: #17191c; }
    .mpl-college.is-on { background: rgba(255,122,0,.08); border-color: rgba(255,122,0,.35); }
    .mpl-college-t { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
    .mpl-college-t strong { font-size: .84rem; color: #f3f4f6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mpl-college-t small { font-size: .72rem; color: #858a90; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mpl-chk-mini { width: 16px; height: 16px; border-radius: 4px; border: 1.5px solid #4b5058; display: grid; place-items: center; color: #fff; flex-shrink: 0; }
    .mpl-college.is-on .mpl-chk-mini { background: #ff7a00; border-color: #ff7a00; }
    .mpl-chips { display: flex; flex-wrap: wrap; gap: 7px; }
    .mpl-chip { border: 1px solid #34383d; background: #17191c; color: #cbd5e1; border-radius: 999px; padding: 5px 13px; font-size: .78rem; font-weight: 600; cursor: pointer; }
    .mpl-chip:hover { border-color: #4b5058; color: #fff; }
    .mpl-chip.is-on { border-color: #ff7a00; background: rgba(255,122,0,.14); color: #ff9a3c; }
    .mpl-date { display: flex; align-items: center; gap: 10px; color: #858a90; max-width: 240px; }
    .mpl-grant-sum { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 12px; font-size: .82rem; color: #cbd5e1; background: rgba(96,165,250,.06); border: 1px solid rgba(96,165,250,.22); line-height: 1.5; }
    .mpl-grant-sum svg { color: #60a5fa; margin-top: 3px; flex-shrink: 0; }
    .mpl-grant-sum b { color: #fff; }
    .mpl-err { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; color: #fca5a5; background: rgba(239,68,68,.08); border: 1px solid rgba(239,68,68,.3); border-radius: 10px; padding: 9px 12px; font-size: .82rem; margin-bottom: 10px; }
    @media (max-width: 767.98px) { .mpl-grant { grid-template-columns: 1fr; } .mpl-grant-foot { flex-wrap: wrap; } .mpl-grant-foot .mpl-grant-sum { flex-basis: 100%; } }

    .mpl-scrim { position: fixed; inset: 0; z-index: 1990; background: rgba(0,0,0,.55); }
    .mpl-drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 2000; width: min(560px, 100vw); display: flex; flex-direction: column;
      background: #0f1113; border-left: 1px solid #25282b; box-shadow: -20px 0 50px rgba(0,0,0,.45); animation: mplIn .18s ease-out; }
    @keyframes mplIn { from { transform: translateX(24px); opacity: 0 } to { transform: none; opacity: 1 } }
    .mpl-drawer-h { display: flex; align-items: center; gap: 12px; padding: 16px 18px; border-bottom: 1px solid #25282b; background: #111315; }
    .mpl-drawer-h > div { flex: 1; min-width: 0; }
    .mpl-drawer-h h3 { margin: 0; font-size: 1rem; font-weight: 750; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mpl-drawer-h p { margin: 2px 0 0; font-size: .76rem; color: #858a90; }
    .mpl-drawer-ico { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; color: #60a5fa; background: rgba(96,165,250,.1); border: 1px solid rgba(96,165,250,.25); flex-shrink: 0; }
    .mpl-drawer-b { flex: 1; overflow-y: auto; padding: 14px 18px; display: flex; flex-direction: column; gap: 12px; }
    .mpl-drawer-f { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 18px; border-top: 1px solid #25282b; background: #111315; }
    .mpl-acc { border: 1px solid #25282b; border-radius: 12px; background: #111315; overflow: hidden; }
    .mpl-acc-h { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-bottom: 1px solid #1f2225; }
    .mpl-acc-h > div { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; }
    .mpl-acc-h strong { font-size: .88rem; color: #f3f4f6; }
    .mpl-acc-h small { font-size: .72rem; color: #858a90; }
    .mpl-acc-r { display: flex; align-items: center; gap: 12px; padding: 10px 12px; }
    .mpl-acc-r + .mpl-acc-r { border-top: 1px dashed #23262a; }
    .mpl-acc-batch { display: flex; flex-direction: column; gap: 3px; min-width: 120px; }
    .mpl-acc-batch small { font-size: .7rem; color: #858a90; }
    .mpl-acc-stats { flex: 1; display: flex; align-items: center; gap: 12px; font-size: .76rem; color: #9ca3af; flex-wrap: wrap; }
    .mpl-acc-stats b { color: #fff; }
    .mpl-acc-r .aui-badge-red { flex: 1; justify-self: start; width: fit-content; }
    .mpl-warn { display: flex; gap: 10px; align-items: flex-start; margin: 8px 0 0; padding: 10px 12px; border-radius: 10px; font-size: .82rem; color: #fcd34d; background: rgba(251,191,36,.08); border: 1px solid rgba(251,191,36,.3); }
    .mpl-warn svg { margin-top: 3px; flex-shrink: 0; }
  `}</style>
)

export default MiniProjectLibrary
