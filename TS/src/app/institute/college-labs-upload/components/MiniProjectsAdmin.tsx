import { useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaPlus, FaEdit, FaTrash, FaTimes, FaSpinner, FaFolderOpen, FaDownload, FaCheckCircle, FaPaperPlane,
  FaFileAlt, FaUsers, FaCalendarAlt, FaCommentDots, FaArrowLeft, FaArrowRight, FaCheck,
  FaInfoCircle, FaLayerGroup, FaBullseye, FaListUl, FaExclamationCircle, FaGraduationCap, FaUpload, FaFileWord, FaExternalLinkAlt,
  FaFilePdf, FaBalanceScale, FaClipboardCheck, FaProjectDiagram, FaChartPie, FaUserGraduate,
} from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import { AdminPage, PageHeader, Tabs, SearchInput, AdminSelect, EmptyState, ProgressBar, toOptions, initialsOf } from '@/components/admin-ui'
import { openMiniProjectReport } from '@/app/student/college-labs/components/miniProjectReport'
import MiniProjectReview from './MiniProjectReview'
import MiniProjectEditor, { DEFAULT_DELIVERABLES } from './MiniProjectEditor'
import { MiniProjectDashboard, MiniProjectPerformance } from './MiniProjectInsights'
import {
  type AllRow, type Api, type Deliverable, type Performance, type Project,
  STATUS_BADGE, fmtDate, fmtSize, isOverdue,
} from './miniProjectAdminShared'

/* Mini Projects (institute / faculty): create projects for a batch, review what students
   submitted, grade them and answer their questions. */

type Section = 'dashboard' | 'submissions' | 'performance'

const MiniProjectsAdmin = () => {
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = (path: string, init: RequestInit = {}) =>
    fetch(`${baseURL}/api/institute/mini-projects${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    }).then(async r => {
      const j = await r.json().catch(() => ({}))
      if (!r.ok || j.success === false) throw new Error(j.message || 'Something went wrong')
      return j
    })

  const [projects, setProjects] = useState<Project[] | null>(null)
  const [defaults, setDefaults] = useState<Deliverable[]>(DEFAULT_DELIVERABLES)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [branchF, setBranchF] = useState('')
  const [yearF, setYearF] = useState('')

  // create / edit (MiniProjectEditor)
  const [editing, setEditing] = useState<Project | 'new' | null>(null)
  // delete
  const [toDelete, setToDelete] = useState<Project | null>(null)
  const [deleting, setDeleting] = useState(false)
  // submissions
  const [reviewing, setReviewing] = useState<{ project: Project; subId?: string } | null>(null)
  const [section, setSection] = useState<Section>(() => {
    const s = new URLSearchParams(window.location.search).get('view')
    return s === 'submissions' || s === 'performance' ? s : 'dashboard'
  })
  const [allSubs, setAllSubs] = useState<AllRow[] | null>(null)
  const loadAllSubs = () => api('/submissions').then(j => setAllSubs(j.data || [])).catch(e => { setError(e.message); setAllSubs([]) })
  useEffect(() => { if (token) loadAllSubs() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps
  const [perf, setPerf] = useState<Performance | null>(null)
  const loadPerf = () => api('/performance').then(j => setPerf({ projects: j.projects || [], students: j.students || [] })).catch(e => { setError(e.message); setPerf({ projects: [], students: [] }) })
  useEffect(() => { if (token) loadPerf() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps
  const refreshAll = () => { load(); loadAllSubs(); loadPerf() }
  const goSection = (s: Section) => {
    setReviewing(null); setSection(s)
    const url = new URL(window.location.href); url.searchParams.set('view', s); window.history.replaceState(null, '', url)
  }
  /** Open the review screen for a project, optionally at one student's submission. */
  const openReview = (projectId: string, subId?: string) => {
    const pr = (projects ?? []).find(x => x._id === projectId)
    if (pr) setReviewing({ project: pr, subId })
  }
  const assignedOf = (id: string) => perf?.projects.find(p => p._id === id)?.assigned ?? null

  const load = () =>
    api('')
      .then(j => {
        setProjects(j.data || [])
        if (j.defaults?.deliverables?.length) setDefaults(j.defaults.deliverables)
      })
      .catch(e => { setError(e.message); setProjects([]) })
  useEffect(() => { if (token) load() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  const branches = useMemo(() => [...new Set((projects ?? []).map(p => p.branch))].sort(), [projects])
  const years = useMemo(() => [...new Set((projects ?? []).map(p => p.year))].sort().reverse(), [projects])
  const shown = (projects ?? []).filter(p =>
    (!search || `${p.title} ${p.technology}`.toLowerCase().includes(search.toLowerCase())) &&
    (!branchF || p.branch === branchF) && (!yearF || p.year === yearF))

  const openForm = (p: Project | 'new') => setEditing(p)

  const remove = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      const j = await api(`/${toDelete._id}`, { method: 'DELETE' })
      setNotice(`Deleted “${toDelete.title}”${j.deletedSubmissions ? ` and ${j.deletedSubmissions} student submission(s)` : ''}`)
      setToDelete(null); load(); loadPerf(); loadAllSubs()
    } catch (e: any) { setError(e.message) } finally { setDeleting(false) }
  }

  // Eklav library projects: the college only sets the due date
  const [dueFor, setDueFor] = useState<Project | null>(null)
  const [dueVal, setDueVal] = useState('')
  const [dueBusy, setDueBusy] = useState(false)
  const saveDue = async () => {
    if (!dueFor) return
    setDueBusy(true)
    try {
      await api(`/${dueFor._id}`, { method: 'PUT', body: JSON.stringify({ dueDate: dueVal || null }) })
      setNotice(dueVal ? `Due date for “${dueFor.title}” set to ${fmtDate(dueVal)}` : `“${dueFor.title}” now has no deadline`)
      setDueFor(null); load(); loadPerf()
    } catch (e: any) { setError(e.message) } finally { setDueBusy(false) }
  }

  const toGradeCount = (allSubs ?? []).filter(r => r.status === 'submitted').length

  return (
    <AdminPage className="mpa-page">
      <PageHeader
        icon={FaProjectDiagram}
        title="Mini Projects"
        subtitle="Assign projects to a batch, review student work and track performance"
        actions={
          <Tabs<Section>
            value={section}
            onChange={goSection}
            items={[
              { value: 'dashboard', label: 'Dashboard', icon: FaChartPie, count: projects?.length ?? '—' },
              { value: 'submissions', label: 'Submissions', icon: FaClipboardCheck, count: toGradeCount ? `${toGradeCount} to grade` : (allSubs?.length ?? '—') },
              { value: 'performance', label: 'Student Performance', icon: FaUserGraduate },
            ]}
          />
        }
      />
      <MpaStyles />
      {error && <div className="aui-alert"><span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}
      {notice && <div className="aui-alert aui-alert-success"><FaCheckCircle /> <span>{notice}</span><button type="button" className="aui-alert-close" onClick={() => setNotice('')}><FaTimes size={11} /></button></div>}

      {reviewing ? (
        <MiniProjectReview project={reviewing.project} initialSubId={reviewing.subId} api={api}
          backLabel={section === 'dashboard' ? 'Dashboard' : section === 'submissions' ? 'Submissions' : 'Student Performance'}
          onBack={() => { setReviewing(null); refreshAll() }} />
      ) : section === 'performance' ? (
        <MiniProjectPerformance data={perf} onOpen={openReview} />
      ) : section === 'submissions' ? (
        <AllSubmissions rows={allSubs} projects={projects ?? []} api={api} onOpen={r => openReview(r.projectId, r._id)} />
      ) : (
      <>
      <MiniProjectDashboard data={perf} />
      <div className="aui-card">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Projects</h3>
            <p>Assign a project to a batch; students upload the deliverables and you grade them</p>
          </div>
          <div className="aui-toolbar-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Search projects…" />
            <AdminSelect label="Branch" prefix="Branch" value={branchF} options={toOptions('All', branches)} onChange={setBranchF} />
            <AdminSelect label="Year" prefix="Year" value={yearF} options={toOptions('All', years)} onChange={setYearF} />
            <button type="button" className="aui-btn aui-btn-primary" onClick={() => openForm('new')}><FaPlus size={11} /> New Project</button>
          </div>
        </div>

        {projects === null ? (
          <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div>
        ) : shown.length === 0 ? (
          <EmptyState icon={FaFolderOpen}
            title={projects.length ? 'No projects match these filters' : 'No mini projects yet'}
            text={projects.length ? undefined : 'Create a project and assign it to a branch and joining year.'}
            action={projects.length ? undefined : <button type="button" className="aui-btn aui-btn-primary" onClick={() => openForm('new')}><FaPlus size={11} /> New Project</button>} />
        ) : (
          <div className="aui-table-scroll">
            <table className="aui-table">
              <thead>
                <tr><th>#</th><th>Project</th><th>Batch</th><th>Due date</th><th>Students</th><th>Submitted</th><th>Evaluated</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {shown.map((p, i) => (
                  <tr key={p._id}>
                    <td className="aui-num">{i + 1}</td>
                    <td>
                      <div className="aui-stack">
                        <strong>{p.title}{p.source?.libraryId && <span className="mpa-eklav" title="Shared by Eklav. Eklav keeps the content up to date; you set the due date.">Eklav Library</span>}</strong>
                        <small>{p.technology || 'Mini Project'} · {p.deliverables.length} deliverables · {p.maxMarks} marks</small>
                      </div>
                    </td>
                    <td><span className="aui-badge aui-badge-blue">{p.branch} {p.year}</span></td>
                    <td><span className={isOverdue(p.dueDate) ? 'aui-badge aui-badge-red' : 'aui-badge aui-badge-muted'}>{p.dueDate ? fmtDate(p.dueDate) : 'No deadline'}</span></td>
                    <td className="aui-num">{assignedOf(p._id) ?? '—'}</td>
                    <td style={{ minWidth: 150 }}>{(() => { const n = assignedOf(p._id); return n ? <ProgressBar value={((p.submitted ?? 0) / n) * 100} label={`${p.submitted ?? 0}/${n}`} /> : <span className="aui-num">{p.submitted ?? 0}</span> })()}</td>
                    <td className="aui-num">{p.evaluated ?? 0}{(p.submitted ?? 0) > (p.evaluated ?? 0) && <span className="aui-badge aui-badge-amber" style={{ marginLeft: 6 }}>{(p.submitted ?? 0) - (p.evaluated ?? 0)} to grade</span>}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => openReview(p._id)}><FaUsers size={11} /> Review</button>
                        {p.source?.libraryId ? (
                          <button type="button" className="aui-icon-btn" title="Change due date" onClick={() => { setDueFor(p); setDueVal(p.dueDate ? new Date(p.dueDate).toISOString().slice(0, 10) : '') }}><FaCalendarAlt size={12} /></button>
                        ) : (
                          <>
                            <button type="button" className="aui-icon-btn" title="Edit" onClick={() => openForm(p)}><FaEdit size={12} /></button>
                            <button type="button" className="aui-icon-btn" title="Delete" onClick={() => setToDelete(p)}><FaTrash size={12} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}

      <MiniProjectEditor target={editing} defaults={defaults} api={api}
        onClose={() => setEditing(null)}
        onSaved={msg => { setNotice(msg); setEditing(null); load(); loadPerf() }} />

      {/* due date of an Eklav library project */}
      <Modal show={!!dueFor} onHide={() => !dueBusy && setDueFor(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-body">
          <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Due date for “{dueFor?.title}”</h3>
          <p className="aui-hint" style={{ fontSize: '0.8rem' }}>This project comes from the Eklav Library, so Eklav keeps its content up to date. You decide when your students must submit it.</p>
          <input className="aui-input" type="date" value={dueVal} onChange={e => setDueVal(e.target.value)} style={{ colorScheme: 'dark', maxWidth: 220 }} />
        </div>
        <div className="aui-modal-foot">
          {dueVal && <button type="button" className="aui-btn" style={{ marginRight: 'auto' }} disabled={dueBusy} onClick={() => setDueVal('')}>No deadline</button>}
          <button type="button" className="aui-btn" disabled={dueBusy} onClick={() => setDueFor(null)}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-primary" disabled={dueBusy} onClick={saveDue}>{dueBusy ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} Save</button>
        </div>
      </Modal>

      {/* delete */}
      <Modal show={!!toDelete} onHide={() => !deleting && setToDelete(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-body">
          <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Delete “{toDelete?.title}”?</h3>
          <p className="aui-hint" style={{ fontSize: '0.82rem' }}>
            The project and every student's submission for it{toDelete?.submitted ? ` (${toDelete.submitted} submitted)` : ''}, including the uploaded files, are deleted permanently.
          </p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" disabled={deleting} onClick={() => setToDelete(null)}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" disabled={deleting} onClick={remove}>{deleting ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Delete</button>
        </div>
      </Modal>

    </AdminPage>
  )
}

/* ─────────────── every student's work across projects ─────────────── */

const ALL_STATUS: Record<string, string> = { '': 'All', submitted: 'To grade', evaluated: 'Evaluated', draft: 'In progress' }

const AllSubmissions = ({ rows, projects, api, onOpen }: { rows: AllRow[] | null; projects: Project[]; api: Api; onOpen: (r: AllRow) => void }) => {
  const [search, setSearch] = useState('')
  const [projectF, setProjectF] = useState('')
  const [statusF, setStatusF] = useState('')
  const projectNames = useMemo(() => [...new Set((rows ?? []).map(r => r.projectTitle))].sort(), [rows])
  const shown = (rows ?? []).filter(r =>
    (!search || `${r.studentName} ${r.studentEmail} ${r.projectTitle}`.toLowerCase().includes(search.toLowerCase())) &&
    (!projectF || r.projectTitle === projectF) && (!statusF || r.status === statusF))
  const counts = { submitted: 0, evaluated: 0, draft: 0, ...Object.fromEntries(['submitted', 'evaluated', 'draft'].map(k => [k, (rows ?? []).filter(r => r.status === k).length])) }

  // the report needs the full submission; open the tab first so it isn't blocked as a pop-up
  const report = (r: AllRow) => {
    const project = projects.find(p => p._id === r.projectId)
    if (!project) return
    const win = window.open('', '_blank')
    if (!win) { alert('Please allow pop-ups for this site to open the report.'); return }
    win.document.write('<p style="font-family:sans-serif;color:#555;text-align:center;margin-top:30vh">Preparing the report…</p>')
    api(`/submissions/${r._id}`)
      .then(j => openMiniProjectReport({ project, submission: j.submission }, win))
      .catch(e => { win.document.body.innerHTML = `<p style="font-family:sans-serif;color:#b91c1c;text-align:center;margin-top:30vh">${String(e.message).replace(/</g, '&lt;')}</p>` })
  }

  return (
    <div className="aui-card">
      <div className="aui-toolbar">
        <div className="aui-toolbar-title">
          <h3>Student Submissions</h3>
          <p>Every student's mini project work in one place. Open one to grade it section by section, or download its report.</p>
        </div>
        <div className="aui-toolbar-filters">
          <SearchInput value={search} onChange={setSearch} placeholder="Search student or project…" />
          <AdminSelect label="Project" prefix="Project" value={projectF} options={toOptions('All', projectNames)} onChange={setProjectF} />
          <AdminSelect label="Status" prefix="Status" value={statusF} options={Object.entries(ALL_STATUS).map(([value, label]) => ({ value, label }))} onChange={setStatusF} />
        </div>
      </div>
      <div className="mpa-all-stats">
        <span><b>{counts.submitted}</b> to grade</span>
        <span><b>{counts.evaluated}</b> evaluated</span>
        <span><b>{counts.draft}</b> in progress</span>
      </div>

      {rows === null ? (
        <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div>
      ) : shown.length === 0 ? (
        <EmptyState icon={FaClipboardCheck} title={rows.length ? 'No submissions match these filters' : 'No submissions yet'}
          text={rows.length ? undefined : 'When students upload or submit their mini projects, they appear here.'} />
      ) : (
        <div className="aui-table-scroll">
          <table className="aui-table">
            <thead>
              <tr><th>#</th><th>Student</th><th>Project</th><th>Files</th><th>Submitted</th><th>Status</th><th>Marks</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={r._id}>
                  <td className="aui-num">{i + 1}</td>
                  <td>
                    <div className="mpa-all-student">
                      <span className="aui-avatar">{initialsOf(r.studentName || r.studentEmail || '?')}</span>
                      <div className="aui-stack" style={{ minWidth: 0 }}>
                        <strong className="mpa-ellipsis">{r.studentName || r.studentEmail}</strong>
                        <small className="mpa-ellipsis">{r.studentEmail}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="aui-stack">
                      <strong>{r.projectTitle}</strong>
                      <small>{r.branch} {r.year}{r.technology ? ` · ${r.technology}` : ''}</small>
                    </div>
                  </td>
                  <td><span className={`mpa-files-chip${r.fileCount >= r.deliverableCount ? ' is-full' : ''}`}>{r.fileCount}/{r.deliverableCount}</span></td>
                  <td>
                    {r.submittedAt ? (
                      <div className="aui-stack">
                        <span>{fmtDate(r.submittedAt)}</span>
                        <small style={{ color: r.late ? '#f87171' : '#4ade80' }}>{r.late ? 'Late' : 'On time'}</small>
                      </div>
                    ) : <span className="aui-hint">—</span>}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {r.status === 'draft' ? <span className="aui-badge aui-badge-muted">In progress</span> : <span className={STATUS_BADGE[r.status][0]}>{STATUS_BADGE[r.status][1]}</span>}
                      {r.awaitingReply && <span className="aui-badge aui-badge-purple" title="The student is waiting for a reply"><FaCommentDots size={9} /> New</span>}
                    </div>
                  </td>
                  <td>{r.marks != null && r.status === 'evaluated' ? <b>{r.marks}<span className="aui-hint"> / {r.maxMarks}</span></b> : <span className="aui-hint">—</span>}</td>
                  <td>
                    <div className="aui-row-actions" style={{ justifyContent: 'flex-end', display: 'flex', gap: 6 }}>
                      <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => onOpen(r)}>
                        {r.status === 'submitted' ? <><FaCheckCircle size={11} /> Evaluate</> : <><FaFileAlt size={11} /> Open</>}
                      </button>
                      <button type="button" className="aui-icon-btn" title="Report (print / PDF)" onClick={() => report(r)}><FaFilePdf size={12} /></button>
                    </div>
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

const MpaStyles = () => (
  <style>{`
    .mpa-subtabs { display: inline-flex; gap: 4px; padding: 4px; margin-bottom: 14px; border-radius: 12px; background: #141618; border: 1px solid #25282b; }
    .mpa-subtabs button { display: inline-flex; align-items: center; gap: 8px; border: none; background: transparent; color: #9ca3af; font-weight: 600; font-size: .85rem; padding: 8px 14px; border-radius: 9px; cursor: pointer; }
    .mpa-subtabs button:hover { color: #e5e7eb; }
    .mpa-subtabs button.is-on { background: rgba(255,122,0,.14); color: #ff9a3c; }
    .mpa-subtabs button span { min-width: 22px; padding: 1px 7px; border-radius: 999px; background: rgba(255,255,255,.08); color: #d1d5db; font-size: .72rem; }
    .mpa-subtabs button em { font-style: normal; font-size: .68rem; font-weight: 700; padding: 1px 8px; border-radius: 999px; background: rgba(251,191,36,.15); color: #fbbf24; }
    .mpa-eklav { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: 999px; font-size: .64rem; font-weight: 700; letter-spacing: .02em; vertical-align: 2px;
      color: #60a5fa; background: rgba(96,165,250,.12); border: 1px solid rgba(96,165,250,.3); }
    .mpa-all-stats { display: flex; gap: 18px; padding: 0 20px 12px; font-size: .78rem; color: #9ca3af; }
    .mpa-all-stats b { color: #fff; font-size: .95rem; margin-right: 3px; }
    .mpa-all-student { display: flex; align-items: center; gap: 10px; min-width: 0; max-width: 260px; }
    .mpa-files-chip { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: .74rem; font-weight: 700; background: rgba(251,191,36,.12); color: #fbbf24; }
    .mpa-files-chip.is-full { background: rgba(74,222,128,.12); color: #4ade80; }
  `}</style>
)

export default MiniProjectsAdmin
