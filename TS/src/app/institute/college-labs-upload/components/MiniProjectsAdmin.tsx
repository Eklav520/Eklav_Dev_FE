import { useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import ReactQuill from 'react-quill-new'
import 'quill/dist/quill.snow.css'
import {
  FaPlus, FaEdit, FaTrash, FaTimes, FaSpinner, FaFolderOpen, FaDownload, FaCheckCircle, FaPaperPlane,
  FaFileAlt, FaUsers, FaCalendarAlt, FaCommentDots, FaArrowLeft, FaArrowRight, FaCheck,
  FaInfoCircle, FaLayerGroup, FaBullseye, FaListUl, FaExclamationCircle, FaGraduationCap, FaUpload, FaFileWord, FaExternalLinkAlt,
  FaFilePdf, FaBalanceScale, FaClipboardCheck, FaProjectDiagram, FaChartPie, FaUserGraduate,
} from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import { AdminPage, PageHeader, Tabs, SearchInput, AdminSelect, EmptyState, ProgressBar, toOptions, initialsOf } from '@/components/admin-ui'
import { builtInTemplate, downloadTemplateDocx } from '@/app/student/college-labs/components/miniProjectTemplates'
import { openMiniProjectReport } from '@/app/student/college-labs/components/miniProjectReport'
import MiniProjectReview from './MiniProjectReview'
import { MiniProjectDashboard, MiniProjectPerformance } from './MiniProjectInsights'
import {
  type AllRow, type Api, type Deliverable, type Performance, type Project,
  STATUS_BADGE, fmtDate, fmtSize, isOverdue,
} from './miniProjectAdminShared'

/* Mini Projects (institute / faculty): create projects for a batch, review what students
   submitted, grade them and answer their questions. */

const splitEqually = (deliverables: Deliverable[], total: number): Deliverable[] => {
  const base = Math.floor(total / Math.max(1, deliverables.length)), extra = total - base * deliverables.length
  return deliverables.map((d, i) => ({ ...d, maxMarks: base + (i < extra ? 1 : 0) }))
}

const ALL_BRANCHES = 'All Branches'
const BRANCHES = ['CSE', 'ECE', 'EEE', 'IT', 'Mechanical', 'Civil', 'Chemical', 'Aerospace', 'Biomedical']
const FALLBACK_DELIVERABLES: Deliverable[] = [
  { key: 'document', label: 'Project Work Document', hint: 'Complete project report (Problem, Design, Implementation, Output, Conclusion)', required: true },
  { key: 'source', label: 'Source Code', hint: 'Upload all source code files (ZIP)', required: true },
  { key: 'blueprint', label: 'Project Blueprint', hint: 'System design, architecture, flowchart, ER diagram, etc.', required: true },
  { key: 'output', label: 'Output', hint: 'Screenshots or demo video of the working project', required: true },
  { key: 'conclusion', label: 'Conclusion', hint: 'Final conclusion and learnings', required: true },
]

const escapeHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const isHtml = (t: string) => /<\/?(p|ul|ol|li|br|h\d|strong|em|div)\b/i.test(t || '')
const textToHtml = (t: string) => (t || '').split(/\n{2,}/).filter(x => x.trim()).map(x => `<p>${escapeHtml(x).replace(/\n/g, '<br>')}</p>`).join('')
const htmlText = (h: string) => (h || '').replace(/<[^>]*>|&nbsp;/g, '').trim()

const STEPS = [
  { title: 'Basic Details', hint: 'Title, batch and deadline' },
  { title: 'Project Details', hint: 'Problem statement and requirements' },
  { title: 'Deliverables', hint: 'Files students upload' },
]
const QUILL_MODULES = {
  toolbar: [
    [{ header: [2, 3, false] }],
    ['bold', 'italic', 'underline'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link', 'code-block'],
    ['clean'],
  ],
}

type Form = {
  title: string; technology: string; summary: string; problemStatement: string; requirementsHtml: string
  branch: string; year: string; dueDate: string; maxMarks: string; deliverables: Deliverable[]
}
const emptyForm = (deliverables: Deliverable[]): Form => ({
  title: '', technology: '', summary: '', problemStatement: '', requirementsHtml: '',
  branch: '', year: String(new Date().getFullYear()), dueDate: '', maxMarks: '100', deliverables: deliverables.map(d => ({ ...d })),
})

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
  const [defaults, setDefaults] = useState<Deliverable[]>(FALLBACK_DELIVERABLES)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [branchF, setBranchF] = useState('')
  const [yearF, setYearF] = useState('')

  // create / edit
  const [editing, setEditing] = useState<Project | 'new' | null>(null)
  const [form, setForm] = useState<Form>(emptyForm(FALLBACK_DELIVERABLES))
  const [formErr, setFormErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [step, setStep] = useState(0)
  const [tplBusy, setTplBusy] = useState<number | null>(null)  // deliverable whose template is uploading
  const tplInputs = useRef<Record<number, HTMLInputElement | null>>({})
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

  const openForm = (p: Project | 'new') => {
    setFormErr('')
    setStep(0)
    setEditing(p)
    setForm(p === 'new' ? emptyForm(defaults) : {
      title: p.title, technology: p.technology, summary: p.summary,
      problemStatement: isHtml(p.problemStatement) ? p.problemStatement : textToHtml(p.problemStatement),
      requirementsHtml: p.requirementsHtml || (p.requirements.length ? `<ul>${p.requirements.map(r => `<li>${escapeHtml(r)}</li>`).join('')}</ul>` : ''),
      branch: p.branch, year: p.year,
      dueDate: p.dueDate ? new Date(p.dueDate).toISOString().slice(0, 10) : '', maxMarks: String(p.maxMarks),
      deliverables: p.deliverables.map(d => ({ ...d })),
    })
  }
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setFormErr(''); setForm(f => ({ ...f, [k]: v })) }
  const setDel = (i: number, patch: Partial<Deliverable>) => {
    setFormErr('')
    setForm(f => ({ ...f, deliverables: f.deliverables.map((d, j) => (j === i ? { ...d, ...patch } : d)) }))
  }

  /** Faculty template for one deliverable: straight to S3, saved with the project. */
  const uploadTemplate = async (i: number, file: File) => {
    setFormErr(''); setTplBusy(i)
    try {
      const type = file.type || 'application/octet-stream'
      const { uploadUrl, key } = await api('/template-upload-url', { method: 'POST', body: JSON.stringify({ fileName: file.name, fileType: type, size: file.size }) })
      const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': type }, body: file })
      if (!put.ok) throw new Error('Upload failed. Please try again.')
      setDel(i, { templateKey: key, templateName: file.name, templateSize: file.size, templateUrl: '' })
    } catch (e: any) { setFormErr(e.message) } finally { setTplBusy(null) }
  }
  const builtInDownload = (d: Deliverable) => {
    const ctx = { project: form.title.trim() || 'Mini Project', technology: form.technology.trim() }
    const tpl = builtInTemplate(d, ctx)
    if (tpl) downloadTemplateDocx(tpl, ctx).catch(() => setFormErr('Could not create the Word file'))
  }

  /** What is missing on a step ('' = fine). */
  const stepError = (i: number): string => {
    if (i === 0) {
      if (!form.title.trim()) return 'Give the project a title'
      if (!form.branch.trim() || !/^(19|20)\d{2}$/.test(form.year.trim())) return 'Choose the branch and a joining year like 2024'
      const m = Number(form.maxMarks)
      if (!Number.isFinite(m) || m < 1 || m > 1000) return 'Max marks must be between 1 and 1000'
    }
    if (i === 1 && !htmlText(form.problemStatement)) return 'Write the problem statement'
    if (i === 2) {
      const dels = form.deliverables.filter(d => d.label.trim())
      if (!dels.length) return 'Add at least one deliverable'
      const marks = dels.map(d => Number(d.maxMarks) || 0)
      if (marks.some(m => m > 0)) {
        if (marks.some(m => m <= 0)) return 'Give every deliverable some marks (or use “Split equally”)'
        const sum = marks.reduce((a, m) => a + m, 0), total = Number(form.maxMarks) || 100
        if (Math.abs(sum - total) > 0.001) return `Section marks add up to ${sum}, but the project is out of ${total}`
      }
    }
    return ''
  }
  const goStep = (to: number) => {
    // moving forward checks every step on the way
    for (let i = step; i < to; i++) { const e = stepError(i); if (e) { setStep(i); setFormErr(e); return } }
    // first visit to Deliverables: share the total equally so every section has marks
    if (to === 2 && !form.deliverables.some(d => Number(d.maxMarks) > 0)) {
      setForm(f => ({ ...f, deliverables: splitEqually(f.deliverables, Number(f.maxMarks) || 100) }))
    }
    setFormErr(''); setStep(to)
  }

  const save = async () => {
    for (let i = 0; i < STEPS.length; i++) { const e = stepError(i); if (e) { setStep(i); setFormErr(e); return } }
    setSaving(true); setFormErr('')
    try {
      const body = JSON.stringify({
        ...form,
        // the editor writes every space as &nbsp;, which stops long lines from wrapping
        problemStatement: form.problemStatement.replace(/&nbsp;/g, ' '),
        requirementsHtml: form.requirementsHtml.replace(/&nbsp;/g, ' '),
        maxMarks: Number(form.maxMarks) || 100,
        dueDate: form.dueDate || null,
        deliverables: form.deliverables.filter(d => d.label.trim()).map((d, i) => ({ ...d, key: d.key || `item${i + 1}`, maxMarks: Number(d.maxMarks) || 0 })),
      })
      if (editing === 'new') await api('', { method: 'POST', body })
      else if (editing) await api(`/${editing._id}`, { method: 'PUT', body })
      setNotice(editing === 'new' ? `“${form.title}” assigned to ${form.branch} ${form.year}` : 'Project updated')
      setEditing(null)
      load(); loadPerf()
    } catch (e: any) { setFormErr(e.message) } finally { setSaving(false) }
  }

  const remove = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      const j = await api(`/${toDelete._id}`, { method: 'DELETE' })
      setNotice(`Deleted “${toDelete.title}”${j.deletedSubmissions ? ` and ${j.deletedSubmissions} student submission(s)` : ''}`)
      setToDelete(null); load(); loadPerf(); loadAllSubs()
    } catch (e: any) { setError(e.message) } finally { setDeleting(false) }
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
                        <strong>{p.title}</strong>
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
                        <button type="button" className="aui-icon-btn" title="Edit" onClick={() => openForm(p)}><FaEdit size={12} /></button>
                        <button type="button" className="aui-icon-btn" title="Delete" onClick={() => setToDelete(p)}><FaTrash size={12} /></button>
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

      {/* create / edit: three steps */}
      <Modal show={!!editing} onHide={() => !saving && setEditing(null)} fullscreen scrollable dialogClassName="mpa-dialog" contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-head">
          <div><h3>{editing === 'new' ? 'New Mini Project' : 'Edit Mini Project'}</h3><p>Students of the chosen batch see it under College Labs → Mini Projects</p></div>
          <button type="button" className="aui-icon-btn" onClick={() => !saving && setEditing(null)} aria-label="Close"><FaTimes size={12} /></button>
        </div>

        <div className="mpa-steps">
          {STEPS.map((st, i) => (
            <button key={st.title} type="button" className={`mpa-step${i === step ? ' is-on' : ''}${i < step ? ' is-done' : ''}`}
              onClick={() => (i <= step ? (setFormErr(''), setStep(i)) : goStep(i))}>
              <span className="mpa-step-n">{i < step ? <FaCheck size={11} /> : i + 1}</span>
              <span className="mpa-step-t"><strong>{st.title}</strong><small>{st.hint}</small></span>
              {i < STEPS.length - 1 && <span className="mpa-step-line" />}
            </button>
          ))}
        </div>

        <div className="aui-modal-body mpa-form">
          <div className="mpa-pane">
            {step === 0 && (
              <div className="mpa-row">
                <div className="mpa-card">
                  <div className="mpa-card-h">
                    <span className="mpa-card-ico"><FaInfoCircle /></span>
                    <div><h4>Project</h4><p>The name and summary students see on the project card</p></div>
                  </div>
                  <div className="aui-field">
                    <label className="aui-label">Project title</label>
                    <input className="aui-input" value={form.title} maxLength={160} placeholder="e.g. Online Book Store Management" onChange={e => set('title', e.target.value)} autoFocus />
                  </div>
                  <div className="mpa-grid-2">
                    <div className="aui-field">
                      <label className="aui-label">Technology <span className="aui-optional">optional</span></label>
                      <input className="aui-input" value={form.technology} maxLength={60} placeholder="e.g. Java, Python, MERN" onChange={e => set('technology', e.target.value)} />
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Maximum marks</label>
                      <input className="aui-input" type="number" min={1} max={1000} value={form.maxMarks} onChange={e => set('maxMarks', e.target.value)} />
                    </div>
                  </div>
                  <div className="aui-field" style={{ marginBottom: 0 }}>
                    <label className="aui-label">Short description <span className="aui-optional">optional</span></label>
                    <textarea className="aui-input mpa-textarea" rows={4} value={form.summary} maxLength={400}
                      placeholder="Two or three lines about what students will build, e.g. Develop a console/GUI application to manage books, users and orders."
                      onChange={e => set('summary', e.target.value)} />
                    <span className="mpa-count">{form.summary.length}/400</span>
                  </div>
                </div>

                <div className="mpa-card">
                  <div className="mpa-card-h">
                    <span className="mpa-card-ico"><FaGraduationCap /></span>
                    <div><h4>Batch & deadline</h4><p>Only students of the chosen branch (or every branch) and joining year get the project</p></div>
                  </div>
                  <div className="aui-field">
                    <label className="aui-label">Branch</label>
                    <div className="mpa-chips">
                      <button type="button" className={`mpa-chip mpa-chip-all${form.branch === ALL_BRANCHES ? ' is-on' : ''}`} onClick={() => set('branch', ALL_BRANCHES)}>All Branches</button>
                      {BRANCHES.map(b => (
                        <button key={b} type="button" className={`mpa-chip${form.branch.toLowerCase() === b.toLowerCase() ? ' is-on' : ''}`} onClick={() => set('branch', b)}>{b}</button>
                      ))}
                      <input className="aui-input mpa-chip-input" value={form.branch === ALL_BRANCHES || BRANCHES.some(b => b.toLowerCase() === form.branch.toLowerCase()) ? '' : form.branch}
                        placeholder="Other…" onChange={e => set('branch', e.target.value)} />
                    </div>
                  </div>
                  <div className="mpa-grid-2" style={{ marginBottom: 0 }}>
                    <div className="aui-field" style={{ marginBottom: 0 }}>
                      <label className="aui-label">Joining year (batch)</label>
                      <input className="aui-input" value={form.year} maxLength={4} inputMode="numeric" placeholder="2024" onChange={e => set('year', e.target.value.replace(/\D/g, ''))} />
                    </div>
                    <div className="aui-field" style={{ marginBottom: 0 }}>
                      <label className="aui-label">Due date <span className="aui-optional">optional</span></label>
                      <input className="aui-input" type="date" value={form.dueDate} onChange={e => set('dueDate', e.target.value)} style={{ colorScheme: 'dark' }} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="mpa-row">
                <div className="mpa-card">
                  <div className="mpa-card-h">
                    <span className="mpa-card-ico"><FaBullseye /></span>
                    <div><h4>Problem statement</h4><p>Explain what the project is and what it should achieve</p></div>
                  </div>
                  <div className="mpa-quill">
                    <ReactQuill theme="snow" value={form.problemStatement} modules={QUILL_MODULES}
                      placeholder="Develop an Online Book Store Management System to manage books, users and orders efficiently."
                      onChange={v => set('problemStatement', v)} />
                  </div>
                </div>
                <div className="mpa-card">
                  <div className="mpa-card-h">
                    <span className="mpa-card-ico"><FaListUl /></span>
                    <div><h4>Requirements <span className="aui-optional">optional</span></h4><p>Use a bulleted list; each point is shown to students as a checklist item</p></div>
                  </div>
                  <div className="mpa-quill">
                    <ReactQuill theme="snow" value={form.requirementsHtml} modules={QUILL_MODULES}
                      placeholder="Maintain book details (add, update, delete, view)…"
                      onChange={v => set('requirementsHtml', v)} />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="mpa-card">
                <div className="mpa-card-h">
                  <span className="mpa-card-ico"><FaLayerGroup /></span>
                  <div><h4>Deliverables</h4><p>Each item becomes an upload slot on the student's Submission tab</p></div>
                </div>
                <div className="mpa-dels">
                  <div className="mpa-del mpa-del-head"><span>#</span><span>Item</span><span>What to upload</span><span>Marks</span><span>Required</span><span /></div>
                  {form.deliverables.map((d, i) => {
                    const builtIn = builtInTemplate(d, { project: form.title })
                    return (
                    <div key={i} className="mpa-del-wrap">
                    <div className="mpa-del">
                      <span className="mpa-del-n">{i + 1}</span>
                      <input className="aui-input" value={d.label} placeholder="e.g. Source Code" onChange={e => setDel(i, { label: e.target.value })} />
                      <input className="aui-input" value={d.hint} placeholder="e.g. Upload all source files as a ZIP" onChange={e => setDel(i, { hint: e.target.value })} />
                      <input className="aui-input mpa-del-marks" type="number" min={0} step="0.5" value={d.maxMarks || ''} placeholder="—"
                        title="Marks for this section" onChange={e => setDel(i, { maxMarks: Number(e.target.value) || 0 })} />
                      <label className="mpa-switch" title={d.required ? 'Required' : 'Optional'}>
                        <input type="checkbox" checked={d.required} onChange={e => setDel(i, { required: e.target.checked })} />
                        <span />
                      </label>
                      <button type="button" className="aui-icon-btn" title="Remove" onClick={() => setForm(f => ({ ...f, deliverables: f.deliverables.filter((_, j) => j !== i) }))}><FaTrash size={10} /></button>
                    </div>
                    <div className="mpa-tpl">
                      {tplBusy === i ? (
                        <span className="mpa-tpl-what"><FaSpinner className="spin" /> Uploading template…</span>
                      ) : d.templateKey ? (
                        <>
                          <span className="mpa-tpl-what is-own" title={d.templateName}><FaFileAlt /> Your template: <b>{d.templateName}</b>{d.templateSize ? ` · ${fmtSize(d.templateSize)}` : ''}</span>
                          {d.templateUrl && <a className="mpa-tpl-btn" href={d.templateUrl} target="_blank" rel="noopener noreferrer"><FaExternalLinkAlt size={9} /> View</a>}
                          <button type="button" className="mpa-tpl-btn" onClick={() => tplInputs.current[i]?.click()}><FaUpload size={9} /> Replace</button>
                          <button type="button" className="mpa-tpl-btn is-danger" onClick={() => setDel(i, { templateKey: '', templateName: '', templateSize: 0, templateUrl: '' })}>
                            <FaTimes size={9} /> {builtIn ? 'Use built-in' : 'Remove'}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="mpa-tpl-what">{builtIn ? <><FaFileWord /> Eklav template: <b>{builtIn.title}</b></> : <><FaFileAlt /> No template</>}</span>
                          {builtIn && <button type="button" className="mpa-tpl-btn" onClick={() => builtInDownload(d)}><FaDownload size={9} /> Download</button>}
                          <button type="button" className="mpa-tpl-btn" onClick={() => tplInputs.current[i]?.click()}><FaUpload size={9} /> {builtIn ? 'Upload your own' : 'Upload template'}</button>
                        </>
                      )}
                      <input ref={el => { tplInputs.current[i] = el }} type="file" hidden
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.zip,.png,.jpg,.jpeg"
                        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) uploadTemplate(i, f) }} />
                    </div>
                    </div>
                    )
                  })}
                </div>
                {(() => {
                  const total = Number(form.maxMarks) || 100
                  const sum = form.deliverables.filter(d => d.label.trim()).reduce((a, d) => a + (Number(d.maxMarks) || 0), 0)
                  const ok = Math.abs(sum - total) < 0.001
                  return (
                    <div className={`mpa-marks-sum${ok ? ' is-ok' : ''}`}>
                      <FaBalanceScale />
                      <span>Section marks: <b>{sum}</b> of <b>{total}</b>{ok ? ' — matches the project total' : ` — ${sum < total ? `${total - sum} left to assign` : `${sum - total} too many`}`}</span>
                      <button type="button" className="mpa-tpl-btn" onClick={() => setForm(f => ({ ...f, deliverables: splitEqually(f.deliverables, total) }))}>Split equally</button>
                    </div>
                  )
                })()}
                {form.deliverables.length < 10 && (
                  <button type="button" className="mpa-add"
                    onClick={() => setForm(f => ({ ...f, deliverables: [...f.deliverables, { key: '', label: '', hint: '', required: true }] }))}>
                    <FaPlus size={10} /> Add deliverable
                  </button>
                )}
              </div>
            )}

            {formErr && <div className="mpa-err"><FaExclamationCircle /> {formErr}</div>}
          </div>
        </div>

        <div className="aui-modal-foot mpa-foot">
          <div className="mpa-progress">
            <span>Step {step + 1} of {STEPS.length} · <b>{STEPS[step].title}</b></span>
            <div><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
          </div>
          {step === 0
            ? <button type="button" className="aui-btn" disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
            : <button type="button" className="aui-btn" disabled={saving} onClick={() => { setFormErr(''); setStep(step - 1) }}><FaArrowLeft size={10} /> Back</button>}
          {step < STEPS.length - 1
            ? <button type="button" className="aui-btn aui-btn-primary mpa-next" onClick={() => goStep(step + 1)}>Continue <FaArrowRight size={10} /></button>
            : <button type="button" className="aui-btn aui-btn-primary mpa-next" disabled={saving} onClick={save}>
                {saving ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} {editing === 'new' ? 'Create Project' : 'Save Changes'}
              </button>}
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

      <style>{`
        .mpa-dialog .aui-modal { border-radius: 0; border: none; height: 100dvh; }
        .mpa-dialog .aui-modal-body { padding: 1.5rem 1.75rem; }
        .mpa-pane { max-width: 1440px; margin: 0 auto; }
        .mpa-steps { display: flex; gap: 0; padding: 1rem 1.75rem; border-bottom: 1px solid #25282b; background: #111315; justify-content: center; }
        .mpa-step { position: relative; flex: 1; max-width: 320px; display: flex; align-items: center; gap: 12px; border: none; background: none; color: inherit; text-align: left; padding: 6px 10px; cursor: pointer; }
        .mpa-step-n { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-size: .82rem; font-weight: 800; flex-shrink: 0;
          border: 2px solid #34383d; color: #9aa0a6; background: #17191c; z-index: 1; }
        .mpa-step-t { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; }
        .mpa-step-t strong { font-size: .86rem; color: #9aa0a6; }
        .mpa-step-t small { font-size: .7rem; color: #5b616a; }
        .mpa-step-line { flex: 1; height: 2px; background: #2a2d31; margin-left: 6px; min-width: 20px; }
        .mpa-step.is-on .mpa-step-n { border-color: #ff7a00; background: #ff7a00; color: #fff; box-shadow: 0 0 0 4px rgba(255,122,0,.15); }
        .mpa-step.is-on .mpa-step-t strong { color: #fff; }
        .mpa-step.is-done .mpa-step-n { border-color: #22c55e; background: rgba(34,197,94,.15); color: #4ade80; }
        .mpa-step.is-done .mpa-step-t strong { color: #e5e7eb; }
        .mpa-step.is-done .mpa-step-line { background: #22c55e; }
        @media (max-width: 767.98px) { .mpa-step-t small { display: none; } .mpa-step-line { display: none; } }
        .mpa-quill { overflow: hidden; border: 1px solid #34383d; border-radius: 8px; background: #17191c; }
        .mpa-quill:focus-within { border-color: rgba(255,122,0,0.75); box-shadow: 0 0 0 3px rgba(255,122,0,0.12); }
        .mpa-quill .ql-toolbar { border: 0; border-bottom: 1px solid #2a2e33; background: #111315; }
        .mpa-quill .ql-container { border: 0; font-family: inherit; font-size: 0.88rem; }
        .mpa-quill .ql-editor { min-height: 190px; max-height: 42vh; overflow-y: auto; color: #f1f5f9; line-height: 1.6; }
        .mpa-quill .ql-editor.ql-blank::before { color: #5b616a; font-style: normal; }
        .mpa-quill .ql-stroke { stroke: #cbd5e1; }
        .mpa-quill .ql-fill { fill: #cbd5e1; }
        .mpa-quill .ql-picker { color: #cbd5e1; }
        .mpa-quill .ql-picker-options { background: #17191c; border-color: #34383d !important; }
        .mpa-quill button:hover .ql-stroke, .mpa-quill .ql-active .ql-stroke { stroke: #ff9a3c; }
        .mpa-quill button:hover .ql-fill, .mpa-quill .ql-active .ql-fill { fill: #ff9a3c; }
        .mpa-quill .ql-editor a { color: #ff9a3c; }
        .mpa-quill .ql-editor pre.ql-syntax, .mpa-quill .ql-editor .ql-code-block-container { background: #0b0c0d; color: #e5e7eb; border-radius: 6px; }
        .mpa-del-head { font-size: .66rem; color: #6b7280; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; padding-bottom: 2px; }
        .mpa-del-head span:nth-child(5) { text-align: center; }
        .mpa-del-marks { text-align: center; padding-left: 6px !important; padding-right: 6px !important; }
        .mpa-marks-sum { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 12px; padding: 10px 14px; border-radius: 10px; font-size: .8rem; color: #fbbf24; background: rgba(251,191,36,.07); border: 1px solid rgba(251,191,36,.25); }
        .mpa-marks-sum.is-ok { color: #4ade80; background: rgba(74,222,128,.06); border-color: rgba(74,222,128,.25); }
        .mpa-marks-sum span { flex: 1; } .mpa-marks-sum b { color: #fff; }
        .mpa-del-n { width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center; font-size: .74rem; font-weight: 800; color: #ff9a3c; background: rgba(255,122,0,.1); }
        .mpa-switch { position: relative; width: 38px; height: 22px; margin: 0 auto; cursor: pointer; }
        .mpa-switch input { opacity: 0; width: 0; height: 0; position: absolute; }
        .mpa-switch span { position: absolute; inset: 0; border-radius: 999px; background: #2a2d31; transition: background .15s; }
        .mpa-switch span::after { content: ''; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #9aa0a6; transition: transform .15s, background .15s; }
        .mpa-switch input:checked + span { background: rgba(255,122,0,.35); }
        .mpa-switch input:checked + span::after { transform: translateX(16px); background: #ff7a00; }
        .mpa-add { margin-top: 12px; width: 100%; border: 1px dashed #34383d; background: transparent; color: #cbd5e1; border-radius: 10px; padding: 10px; font-size: .82rem; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; }
        .mpa-add:hover { border-color: rgba(255,122,0,.6); color: #ff9a3c; background: rgba(255,122,0,.05); }
        .mpa-dialog .aui-modal-body { background: #0b0c0d; }
        .mpa-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; align-items: stretch; margin-bottom: 1rem; }
        .mpa-row > .mpa-card { margin-bottom: 0; display: flex; flex-direction: column; }
        .mpa-row .mpa-quill .ql-editor { height: 46vh; min-height: 280px; max-height: none; }
        @media (max-width: 1099.98px) { .mpa-row { grid-template-columns: 1fr; } }
        .mpa-card { background: #111315; border: 1px solid #25282b; border-radius: 14px; padding: 1.25rem 1.4rem 1.4rem; margin-bottom: 1rem; }
        .mpa-card-h { background: transparent !important; position: static; box-shadow: none; display: flex; align-items: flex-start; gap: 12px; margin-bottom: 1.1rem; padding-bottom: .9rem; border-bottom: 1px solid #202326; }
        .mpa-card-h h4 { margin: 0; font-size: .98rem; font-weight: 700; color: #f3f4f6; display: flex; align-items: center; gap: 8px; }
        .mpa-card-h p { margin: 2px 0 0; font-size: .76rem; color: #858a90; }
        .mpa-card-ico { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; flex-shrink: 0; color: #ff9a3c; background: rgba(255,122,0,.1); border: 1px solid rgba(255,122,0,.2); font-size: .9rem; }
        .mpa-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 1rem; }
        @media (max-width: 767.98px) { .mpa-grid-2 { grid-template-columns: 1fr; } .mpa-del { grid-template-columns: 26px 1fr 64px 56px 34px; } .mpa-del > input:nth-of-type(2) { grid-column: 2 / -1; grid-row: 2; } }
        .mpa-textarea { height: auto !important; min-height: 104px; resize: vertical; line-height: 1.55; padding-top: 10px !important; padding-bottom: 10px !important; }
        .mpa-count { align-self: flex-end; font-size: .68rem; color: #5b616a; margin-top: -2px; }
        .mpa-chips { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
        .mpa-chip { border: 1px solid #34383d; background: #17191c; color: #cbd5e1; border-radius: 999px; padding: 6px 14px; font-size: .8rem; font-weight: 600; cursor: pointer; transition: all .12s; }
        .mpa-chip:hover { border-color: #4b5058; color: #fff; }
        .mpa-chip.is-on { border-color: #ff7a00; background: rgba(255,122,0,.14); color: #ff9a3c; }
        .mpa-chip-input { width: 130px !important; height: 34px !important; border-radius: 999px !important; font-size: .8rem !important; }
        .mpa-err { display: flex; align-items: center; gap: 8px; color: #fca5a5; background: rgba(239,68,68,.08); border: 1px solid rgba(239,68,68,.3); border-radius: 10px; padding: 10px 14px; font-size: .82rem; font-weight: 600; }
        .mpa-foot { gap: 10px; }
        .mpa-progress { margin-right: auto; display: flex; flex-direction: column; gap: 6px; min-width: 200px; }
        .mpa-progress span { font-size: .76rem; color: #858a90; }
        .mpa-progress b { color: #e5e7eb; font-weight: 700; }
        .mpa-progress div { height: 4px; width: 200px; border-radius: 4px; background: #25282b; overflow: hidden; }
        .mpa-progress i { display: block; height: 100%; background: #ff7a00; border-radius: 4px; transition: width .2s; }
        .mpa-next { min-width: 140px; justify-content: center; }
        .mpa-dels { display: flex; flex-direction: column; gap: 8px; }
        .mpa-del-wrap { display: flex; flex-direction: column; gap: 6px; padding-bottom: 8px; border-bottom: 1px dashed rgba(255,255,255,.06); }
        .mpa-del-wrap:last-child { border-bottom: none; }
        .mpa-tpl { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-left: 38px; font-size: .74rem; }
        .mpa-tpl-what { display: inline-flex; align-items: center; gap: 6px; color: #9ca3af; min-width: 0; max-width: 100%; }
        .mpa-tpl-what b { color: #e5e7eb; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 320px; }
        .mpa-tpl-what svg { color: #ff9a3c; flex-shrink: 0; }
        .mpa-tpl-what.is-own svg { color: #34d399; }
        .mpa-tpl-btn { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 999px; border: 1px solid rgba(255,255,255,.12); background: transparent; color: #d1d5db; font-size: .72rem; font-weight: 600; cursor: pointer; text-decoration: none; }
        .mpa-tpl-btn:hover { border-color: rgba(255,122,0,.55); color: #ff9a3c; }
        .mpa-tpl-btn.is-danger:hover { border-color: rgba(248,113,113,.55); color: #f87171; }
        @keyframes mpaSpin { to { transform: rotate(360deg) } }
        .mpa-tpl .spin { animation: mpaSpin 1s linear infinite; }
        .mpa-del { display: grid; grid-template-columns: 28px minmax(0, 1fr) minmax(0, 1.6fr) 76px 72px 34px; gap: 10px; align-items: center; }
      `}</style>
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
    .mpa-all-stats { display: flex; gap: 18px; padding: 0 20px 12px; font-size: .78rem; color: #9ca3af; }
    .mpa-all-stats b { color: #fff; font-size: .95rem; margin-right: 3px; }
    .mpa-all-student { display: flex; align-items: center; gap: 10px; min-width: 0; max-width: 260px; }
    .mpa-files-chip { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: .74rem; font-weight: 700; background: rgba(251,191,36,.12); color: #fbbf24; }
    .mpa-files-chip.is-full { background: rgba(74,222,128,.12); color: #4ade80; }
  `}</style>
)

export default MiniProjectsAdmin
