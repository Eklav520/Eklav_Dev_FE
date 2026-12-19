import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Spinner } from 'react-bootstrap'
import {
  ArrowRight, ChevronLeft, ChevronRight, Calendar, CheckCircle2, Check, Eye, FileText, FileCode2, Network, MonitorPlay, Bookmark,
  Trash2, Upload, Send, Target, ListChecks, Layers, Workflow, MessageSquare, Award, Clock, FolderKanban, AlertCircle,
  X, FileDown, Download, BadgeCheck, Loader2, Lightbulb, Code2, Play, ShoppingCart, Landmark, BookOpen, HeartPulse, Hotel, GraduationCap, MessageCircle, Bus, Utensils, Users, Package, Gamepad2, Search, Sparkles, Maximize2, Minimize2, Cpu, Microchip,
} from 'lucide-react'
import DOMPurify from 'dompurify'
import { builtInTemplate, downloadTemplateDocx, type DeliverableTemplate } from './miniProjectTemplates'
import { openMiniProjectReport } from './miniProjectReport'
import { openMiniProjectRecord } from './miniProjectRecord'
import MiniProjectCertificate from './MiniProjectCertificate'
import { useAuthContext } from '@/context/useAuthContext'
import { useProfile } from '@/app/student/dashboard/components/hooks/useProfile'
import MiniProjectWorkspace, { TemplateIcon, type WorkspaceHandle } from './MiniProjectWorkspace'
import { LANGUAGE_TEMPLATES, recommendedLanguage, runtimeLabel, isCircuitRuntime, type WsRuntime, type WsTemplate } from './workspaceTemplates'
import EceProjectWorkspace from '@/app/student/mini-projects-ece/components/EceProjectWorkspace'
import MiniProjectPractice, { AiReviewCard, gateFrom, loadReviewGate, reviewMissing, vivaMissing, type ReviewGate } from './MiniProjectPractice'

/* Mini Projects (student): the projects assigned to the student's batch, the deliverables
   they upload for each one, the discussion with faculty and the grade once evaluated. */

type Status = 'not_started' | 'draft' | 'submitted' | 'evaluated'
type ListItem = {
  _id: string; title: string; technology: string; summary: string; dueDate: string | null; maxMarks: number
  deliverableCount: number; status: Status; uploaded: number; submittedAt: string | null; marks: number | null
  evaluatedAt?: string | null
  completedCount?: number   // students who have submitted this project
  image?: string; imagePending?: boolean   // thumbnail saved in the DB; pending while it is being made
}
type Deliverable = { key: string; label: string; hint: string; required: boolean; maxMarks?: number; templateName?: string; templateSize?: number; templateUrl?: string }
type Project = {
  _id: string; title: string; technology: string; summary: string; problemStatement: string
  requirements: string[]; requirementsHtml?: string; deliverables: Deliverable[]; dueDate: string | null; maxMarks: number
  selfPaced?: boolean   // eklav.in student: no faculty evaluates or replies
}
type SubFile = { deliverable: string; name: string; size: number; type: string; uploadedAt: string; url: string }
type Message = { _id: string; fromRole: 'student' | 'faculty'; authorName: string; text: string; at: string }
type Submission = {
  _id: string; status: Exclude<Status, 'not_started'>; submittedAt: string | null; files: SubFile[]
  marks: number | null; feedback: string; evaluatedByName: string; evaluatedAt: string | null; messages: Message[]
  sectionScores?: { deliverable: string; label: string; marks: number; maxMarks: number; remark: string }[]
  studentName?: string; studentEmail?: string
}

const ORANGE = '#f97316'
const TEXT = '#0f172a'
const GRAY = '#64748b'
const BORDER = '#e2e8f0'

const STATUS: Record<Status, { label: string; color: string; bg: string }> = {
  not_started: { label: 'Not Started', color: '#64748b', bg: '#f1f5f9' },
  draft: { label: 'Draft', color: '#b45309', bg: '#fef3c7' },
  submitted: { label: 'Submitted', color: '#1d4ed8', bg: '#dbeafe' },
  evaluated: { label: 'Evaluated', color: '#15803d', bg: '#dcfce7' },
}

const DELIVERABLE_ICON: Record<string, typeof FileText> = {
  document: FileText, source: FileCode2, blueprint: Network, output: MonitorPlay, conclusion: Bookmark,
}

/** An icon that matches what the project is about ("Online Book Store" → cart, "Bank Account…" → bank). */
const PROJECT_ICONS: [RegExp, typeof FolderKanban, string, string][] = [
  [/store|shop|cart|e-?commerce|order|billing|invent/i, ShoppingCart, '#7c3aed', '#f3e8ff'],
  [/bank|account|atm|finance|loan|payment|wallet/i, Landmark, '#2563eb', '#dbeafe'],
  [/library|book/i, BookOpen, '#0d9488', '#ccfbf1'],
  [/hospital|clinic|health|patient|doctor|pharma/i, HeartPulse, '#dc2626', '#fee2e2'],
  [/hotel|room|booking|reserv/i, Hotel, '#ea580c', '#ffedd5'],
  [/school|student|college|course|exam|attendance/i, GraduationCap, '#4f46e5', '#e0e7ff'],
  [/chat|message|social/i, MessageCircle, '#0891b2', '#cffafe'],
  [/bus|travel|transport|ticket|railway|flight/i, Bus, '#ca8a04', '#fef9c3'],
  [/food|restaurant|canteen|recipe/i, Utensils, '#e11d48', '#ffe4e6'],
  [/employee|payroll|staff|\bhr\b/i, Users, '#16a34a', '#dcfce7'],
  [/stock|warehouse|supply|courier/i, Package, '#9333ea', '#f3e8ff'],
  [/game|quiz/i, Gamepad2, '#db2777', '#fce7f3'],
]
const projectIcon = (title: string) => {
  const hit = PROJECT_ICONS.find(([re]) => re.test(title))
  return hit ? { Icon: hit[1], color: hit[2], bg: hit[3] } : { Icon: FolderKanban, color: '#4f46e5', bg: '#eef2ff' }
}

const STEP_TIPS: Record<string, string[]> = {
  document: ['Use the template: problem, objectives, design, implementation, results and conclusion', 'Add screenshots of your running program', 'Upload it as PDF or Word (.docx)'],
  blueprint: ['System architecture or block diagram', 'Flowchart of the main features', 'Class diagram or ER diagram for your data', 'Upload as one PDF (or images in a ZIP)'],
  output: ['Screenshots of every main feature working', 'Or a short screen recording (MP4) of a demo', 'Show sample input and the output it gives'],
  conclusion: ['What you built and which features work', 'What you learned while building it', 'Limitations and ideas for future improvement'],
}
const WORKFLOW = [
  'Read the problem & requirements',
  'Design the solution (blueprint)',
  'Write, run and test your code in Open Workspace',
  'Prepare documentation',
  'Upload and submit all deliverables',
]

const fmtDate = (d: string | null, withTime = false) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '—'
const fmtSize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
/** Past the end of the due day. */
const isOverdue = (d: string | null) => !!d && new Date(d).setHours(23, 59, 59, 999) < Date.now()

/** Text written in the faculty's rich-text editor; older projects stored plain text. */
const isHtml = (t: string) => /<\/?(p|ul|ol|li|br|h\d|strong|em|div)\b/i.test(t || '')
const Rich = ({ html, className = '' }: { html: string; className?: string }) =>
  isHtml(html)
    ? <div className={`mp-rich ${className}`} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html.replace(/&nbsp;/g, ' '), { ADD_ATTR: ['target'] }) }} />
    : <div className="mp-text">{html}</div>

const StatusPill = ({ status }: { status: Status }) => (
  <span className="mp-pill" style={{ color: STATUS[status].color, background: STATUS[status].bg }}>
    {status === 'evaluated' || status === 'submitted' ? <CheckCircle2 size={12} /> : null}{STATUS[status].label}
  </span>
)

// One grading scale for the score column and the certificate.
const gradeOf = (marks: number, max: number) => {
  const pct = max ? Math.max(0, Math.min(100, Math.round((marks / max) * 100))) : 0
  if (pct >= 85) return { pct, label: 'Excellent', color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0' }
  if (pct >= 70) return { pct, label: 'Good', color: '#0f766e', bg: '#f0fdfa', border: '#99f6e4' }
  if (pct >= 50) return { pct, label: 'Average', color: '#b45309', bg: '#fffbeb', border: '#fde68a' }
  return { pct, label: 'Satisfactory', color: '#b91c1c', bg: '#fef2f2', border: '#fecaca' }
}

/* hero banner: an editor window with a task board and a finished-project badge */
const HeroArt = () => (
  <svg className="mp-hero-art" viewBox="0 0 360 150" aria-hidden>
    <rect x="20" y="14" width="214" height="124" rx="10" fill="#0f1b33" stroke="#33507f" />
    <path d="M20 34h214" stroke="#33507f" />
    <circle cx="33" cy="24" r="3" fill="#f87171" /><circle cx="43" cy="24" r="3" fill="#fbbf24" /><circle cx="53" cy="24" r="3" fill="#4ade80" />
    {([[0, 46, '#c084fc'], [12, 70, '#7dd3fc'], [12, 96, '#fdba74'], [24, 58, '#86efac'], [24, 82, '#7dd3fc'], [12, 40, '#fdba74'], [0, 28, '#c084fc']] as const).map(([x, w, c], i) => (
      <g key={i}>
        <rect x="32" y={45 + i * 12.5} width="7" height="4" rx="2" fill="#33507f" />
        <rect x={48 + x} y={45 + i * 12.5} width={w} height="4" rx="2" fill={c} opacity=".85" />
      </g>
    ))}
    <rect x="196" y="40" width="144" height="86" rx="10" fill="#13233f" stroke="#4a6da3" />
    {[0, 1, 2].map(i => (
      <g key={i} transform={`translate(208 ${52 + i * 23})`}>
        <rect width="14" height="14" rx="4" fill={i < 2 ? '#22c55e' : 'none'} stroke={i < 2 ? '#22c55e' : '#64748b'} strokeWidth="1.5" />
        {i < 2 && <path d="M3.5 7.2l2.5 2.6 4.6-5.2" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}
        <rect x="23" y="2" width={[84, 66, 76][i]} height="4" rx="2" fill="#cbd5e1" opacity={i < 2 ? .85 : .45} />
        <rect x="23" y="10" width={[52, 44, 36][i]} height="3" rx="1.5" fill="#64748b" />
      </g>
    ))}
  </svg>
)

// the project's saved picture, or its icon while there is none
const CardThumb = ({ p, baseURL }: { p: ListItem; baseURL: string }) => {
  const [broken, setBroken] = useState(false)
  const ic = projectIcon(p.title)
  if (p.image && !broken) {
    // crossOrigin: the API picks the college from the Origin header, which plain <img> requests leave out
    return <img className="mp-card-img" src={`${baseURL}${p.image}`} alt="" width={132} height={99} loading="lazy" decoding="async" crossOrigin="anonymous" onError={() => setBroken(true)} />
  }
  return <span className={`mp-card-img is-icon${p.imagePending ? ' is-pending' : ''}`} style={{ color: ic.color, background: ic.bg }}><ic.Icon size={30} /></span>
}

type StatusFilter = 'all' | 'not_started' | 'draft' | 'done'
const isDone = (p: ListItem) => p.status === 'submitted' || p.status === 'evaluated'

const PAGE_SIZE = 30
// page numbers to show: first, last and the current page's neighbours, with 0 marking a gap
const pageNumbers = (page: number, pages: number) => {
  const keep = Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - page) <= 1)
  return keep.flatMap((n, i) => (i > 0 && n - keep[i - 1] > 1 ? [0, n] : [n]))
}

const StudentMiniProjects = () => {
  const { user } = useAuthContext()
  const { profile } = useProfile()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = (path: string, init: RequestInit = {}) =>
    fetch(`${baseURL}/api/institute/mini-projects${path}`, {
      ...init,
      // FormData (a recorded viva answer) sets its own multipart content type
      headers: { ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    }).then(async r => {
      const j = await r.json().catch(() => ({}))
      if (!r.ok || j.success === false) throw new Error(j.message || 'Something went wrong')
      return j
    })

  const [list, setList] = useState<ListItem[] | null>(null)
  const [note, setNote] = useState('')
  const [selfPaced, setSelfPaced] = useState(false)   // eklav.in: library projects, no college or faculty
  const [error, setError] = useState('')
  const [open, setOpen] = useState<{ id: string; tab: Tab } | null>(null)
  // completion certificate (same design as the course certificate)
  const [certInfo, setCertInfo] = useState<{ studentName: string; college: string } | null>(null)
  const [certFor, setCertFor] = useState<ListItem | null>(null)
  const [certMode, setCertMode] = useState<'preview' | 'download'>('preview')

  const [pageNo, setPageNo] = useState(1)
  const listTop = useRef<HTMLDivElement>(null)
  const [studentsCompleted, setStudentsCompleted] = useState(0)
  const [search, setSearch] = useState('')
  const [statusF, setStatusF] = useState<StatusFilter>('all')
  // every word typed must appear in the title, technology or summary
  const shown = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    return (list ?? []).filter(p => {
      if (statusF !== 'all' && (statusF === 'done' ? !isDone(p) : p.status !== statusF)) return false
      const text = `${p.title} ${p.technology} ${p.summary}`.toLowerCase()
      return words.every(w => text.includes(w))
    })
  }, [list, search, statusF])
  const filtering = !!search.trim() || statusF !== 'all'
  const clearFilters = () => { setSearch(''); setStatusF('all'); setPageNo(1) }
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const page = Math.min(pageNo, pages)
  const from = (page - 1) * PAGE_SIZE
  const goToPage = (n: number) => {
    setPageNo(n)
    listTop.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }

  const loadList = () => {
    setError('')
    api('/student/list')
      .then(j => { setList(j.data || []); setNote(j.message || ''); setSelfPaced(!!j.selfPaced); setStudentsCompleted(j.studentsCompleted || 0); setCertInfo(j.certificate || null) })
      .catch(e => { setError(e.message); setList([]) })
  }
  useEffect(() => { if (token) loadList() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  // pictures still being made: look again every 15 s, for at most 10 minutes
  const imagePolls = useRef(0)
  const imagesPending = !!list?.some(p => p.imagePending)
  useEffect(() => {
    if (!imagesPending || open || imagePolls.current >= 40) return
    const t = setTimeout(() => {
      imagePolls.current++
      // a failed look keeps the list as it is and tries again
      api('/student/list').then(j => setList(j.data || [])).catch(() => setList(l => l && [...l]))
    }, 15000)
    return () => clearTimeout(t)
  }, [list, imagesPending, open]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mp">
      <Styles />
      {(() => {
        const total = list?.length ?? 0
        const handedIn = (list ?? []).filter(isDone).length
        const inProgress = (list ?? []).filter(p => p.status === 'draft').length
        return (
          <>
            <div className="mp-hero">
              <div className="mp-hero-txt">
                <h1><em>Intern</em> Projects</h1>
                <div className="mp-hero-tag">{['Plan', 'Build', 'Document', 'Submit'].map((w, i) => <span key={w}>{i > 0 && <i />}{w}</span>)}</div>
                <p>{selfPaced
                  ? 'Pick a real-world project, build it in your browser and keep a record of everything you submit.'
                  : 'Build the projects assigned to your batch in your browser, submit them and get evaluated by your faculty.'}</p>
                {list && total > 0 && (
                  <div className="mp-hero-stats">
                    <span><b>{total}</b> {total === 1 ? 'project' : 'projects'}</span>
                    <span><b>{inProgress}</b> in progress</span>
                    <span><b>{handedIn}</b> completed by you</span>
                    {studentsCompleted > 0 && <span><b>{studentsCompleted}</b> {studentsCompleted === 1 ? 'student has' : 'students have'} completed a project</span>}
                  </div>
                )}
              </div>
              <HeroArt />
            </div>
            {list && total > 0 && (
              <div className="mp-list-head" ref={listTop}>
                <div className="mp-h2">{selfPaced ? 'All Projects' : 'Assigned Projects'} <span className="mp-count">{filtering ? `${shown.length} of ${total}` : total}</span></div>
                <div className="mp-tools">
                <label className="mp-search">
                  <Search size={16} />
                  <input type="text" value={search} placeholder="Search projects or technology" aria-label="Search projects"
                    onChange={e => { setSearch(e.target.value); setPageNo(1) }} />
                  {search && <button type="button" aria-label="Clear search" onClick={() => { setSearch(''); setPageNo(1) }}><X size={14} /></button>}
                </label>
                <select className="mp-status" aria-label="Show projects by status" value={statusF}
                  onChange={e => { setStatusF(e.target.value as StatusFilter); setPageNo(1) }}>
                  <option value="all">All statuses</option>
                  <option value="not_started">Not started</option>
                  <option value="draft">In progress</option>
                  <option value="done">Completed</option>
                </select>
                <button type="button" className="mp-record-btn" disabled={!handedIn || !token}
                  title={handedIn ? selfPaced ? 'Open a printable record of your submitted projects' : 'Open a printable record of your submitted projects to hand in to your faculty' : 'Submit a project first, then download your record'}
                  onClick={() => token && openMiniProjectRecord({ token, baseURL })}>
                  <FileDown size={17} />
                  <span>Download Record</span>
                  {handedIn > 0 && <b>{handedIn}</b>}
                </button>
                </div>
              </div>
            )}
          </>
        )
      })()}

      {list === null ? (
        <div className="mp-empty"><Spinner animation="border" size="sm" style={{ color: ORANGE }} /> Loading projects…</div>
      ) : error ? (
        <div className="mp-empty" style={{ color: '#dc2626' }}><AlertCircle size={16} /> {error}</div>
      ) : list.length === 0 ? (
        <div className="mp-empty">
          <FolderKanban size={34} style={{ color: '#cbd5e1' }} />
          <div style={{ fontWeight: 700, color: TEXT }}>No mini projects yet</div>
          <div>{note || (selfPaced ? 'New projects will appear here soon.' : 'Your institute has not assigned a mini project to your batch yet.')}</div>
        </div>
      ) : shown.length === 0 ? (
        <div className="mp-empty">
          <Search size={30} style={{ color: '#cbd5e1' }} />
          <div style={{ fontWeight: 700, color: TEXT }}>No projects match</div>
          <div>Try another word or status.</div>
          <button type="button" className="mp-record-btn" onClick={clearFilters}>Show all projects</button>
        </div>
      ) : (
        <div className="mp-cards">
          {shown.slice(from, from + PAGE_SIZE).map(p => {
            const overdue = isOverdue(p.dueDate) && (p.status === 'not_started' || p.status === 'draft')
            return (
              <div key={p._id} className="mp-card" onClick={() => {
                // Start Project / Resume open the project in browser full screen (must start inside the click);
                // Resume lands on the first step that is not done yet
                if (p.status === 'not_started' || p.status === 'draft') enterFullscreen()
                setOpen({ id: p._id, tab: p.status === 'draft' ? 'resume' : 'details' })
              }}>
                <CardThumb p={p} baseURL={baseURL} />
                <div className="mp-card-main">
                  <div className="mp-card-title">{p.title}</div>
                  <div className="mp-chips">
                    {p.technology && <span className="mp-chip">{p.technology}</span>}
                    <span className="mp-chip">Mini Project</span>
                    {(p.status === 'submitted' || p.status === 'evaluated') && <StatusPill status={p.status} />}
                  </div>
                  {p.summary && <div className="mp-card-sum">{p.summary}</div>}
                  <div className="mp-card-done"><Users size={13} /> {p.completedCount ? <><b>{p.completedCount}</b> {p.completedCount === 1 ? 'student' : 'students'} completed</> : 'No one has completed this yet'}</div>
                  {p.status === 'draft' && <div className="mp-card-prog">{p.uploaded} of {p.deliverableCount} files uploaded</div>}
                </div>
                <div className="mp-card-due">
                  <Calendar size={16} />
                  <div>
                    <div className="mp-due-l">Due Date</div>
                    <div className="mp-due-v" style={{ color: overdue ? '#dc2626' : '#c2410c' }}>{p.dueDate ? fmtDate(p.dueDate) : 'No deadline'}</div>
                  </div>
                </div>
                <div className="mp-card-score">
                  <Award size={16} />
                  <div>
                    <div className="mp-due-l">Score</div>
                    {p.status === 'evaluated'
                      ? (() => {
                          const g = gradeOf(p.marks ?? 0, p.maxMarks)
                          return (
                            <>
                              <div className="mp-score-row">
                                <span className="mp-due-v mp-score-v">{p.marks ?? 0}<span> / {p.maxMarks}</span></span>
                                <span className="mp-grade" style={{ color: g.color, background: g.bg, borderColor: g.border }}>{g.label}</span>
                              </div>
                              <div className="mp-score-bar"><i style={{ width: `${g.pct}%`, background: g.color }} /></div>
                            </>
                          )
                        })()
                      : <div className="mp-due-v mp-score-none">{p.status === 'submitted' ? (selfPaced ? 'Submitted' : 'Awaiting review') : `— / ${p.maxMarks}`}</div>}
                  </div>
                </div>
                <div className="mp-card-act">
                  <button className={p.status === 'not_started' || p.status === 'draft' ? 'mp-btn' : 'mp-btn mp-btn-ghost'}>
                    {p.status === 'not_started' ? <>Start Project <ArrowRight size={14} /></> : p.status === 'draft' ? <><Play size={13} fill="currentColor" /> Resume</> : <>View Details <ArrowRight size={14} /></>}
                  </button>
                  {p.status === 'evaluated' ? (
                    <div className="mp-cert-acts">
                      <button type="button" className="mp-cert-btn" title="Preview certificate"
                        onClick={e => { e.stopPropagation(); setCertMode('preview'); setCertFor(p) }}><Eye size={13} /> Preview</button>
                      <button type="button" className="mp-cert-btn is-solid" title="Download certificate (PDF)" disabled={!!certFor && certMode === 'download'}
                        onClick={e => { e.stopPropagation(); setCertMode('download'); setCertFor(p) }}>
                        {certFor?._id === p._id && certMode === 'download' ? <Loader2 size={13} className="mp-spin" /> : <Download size={13} />} Certificate
                      </button>
                    </div>
                  ) : selfPaced ? null : (
                    <div className="mp-cert-note" title="Available once your faculty evaluates the project"><BadgeCheck size={12} /> Certificate after evaluation</div>
                  )}
                </div>
              </div>
            )
          })}
          {pages > 1 && (
            <nav className="mp-pager" aria-label="Project pages">
              <span className="mp-pager-info">Showing <b>{from + 1}–{Math.min(from + PAGE_SIZE, shown.length)}</b> of <b>{shown.length}</b> projects</span>
              <div className="mp-pager-btns">
                <button type="button" disabled={page === 1} onClick={() => goToPage(page - 1)}><ChevronLeft size={16} /> Previous</button>
                {pageNumbers(page, pages).map((n, i) => n === 0
                  ? <span key={`gap${i}`} className="mp-pager-gap">…</span>
                  : <button type="button" key={n} className={n === page ? 'is-on' : ''} aria-label={`Page ${n}`} aria-current={n === page ? 'page' : undefined} onClick={() => goToPage(n)}>{n}</button>)}
                <button type="button" disabled={page === pages} onClick={() => goToPage(page + 1)}>Next <ChevronRight size={16} /></button>
              </div>
            </nav>
          )}
        </div>
      )}
      {certFor && (() => {
        const grade = gradeOf(certFor.marks ?? 0, certFor.maxMarks).label
        return (
          <MiniProjectCertificate
            studentName={certInfo?.studentName || profile?.fullName || profile?.name || user?.fullName || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.username || 'Student'}
            projectTitle={certFor.title}
            projectId={certFor._id}
            studentId={String(user?.userId || user?.id || user?.email || '')}
            college={certInfo?.college || undefined}
            technology={certFor.technology || undefined}
            grade={grade}
            completionDate={certFor.evaluatedAt || certFor.submittedAt || undefined}
            autoDownload={certMode === 'download'}
            onClose={() => setCertFor(null)}
          />
        )
      })()}
      {open && <ProjectModal id={open.id} initialTab={open.tab} api={api} onClose={() => { leaveFullscreen(); setOpen(null); loadList() }} />}
    </div>
  )
}

/* ─────────────────────────── project modal ─────────────────────────── */

// Browser full screen for an open project. Only leaves full screen that this page entered, and the whole
// stack (the workspace can be full screen on top), so closing the project always returns to the normal page.
let pageFullscreen = false
const enterFullscreen = () => {
  const el = document.documentElement
  if (document.fullscreenElement || !el.requestFullscreen) return
  el.requestFullscreen().then(() => { pageFullscreen = true }).catch(() => { /* not allowed: stays a full-window overlay */ })
}
/** Header button: the whole page in or out of browser full screen. */
const togglePageFullscreen = () => {
  if (document.fullscreenElement === document.documentElement) {
    pageFullscreen = false
    document.exitFullscreen().catch(() => { /* already left */ })
  } else enterFullscreen()
}
const leaveFullscreen = () => {
  if (!pageFullscreen) return
  pageFullscreen = false
  if (document.fullscreenElement) document.exitFullscreen().then(() => { if (document.fullscreenElement) return document.exitFullscreen() }).catch(() => { /* already left */ })
}

const ProjectModal = ({ id, initialTab, api, onClose }: { id: string; initialTab: Tab; api: Api; onClose: () => void }) => {
  // Esc closes, unless the submit confirmation is open on top
  useEffect(() => {
    // (not while a dialog, the workspace's own modal or full-screen editor is open)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.mp-modal, .ws-modal, .ws.is-full, .mp-chatbox') && !document.fullscreenElement) onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  return createPortal(
    <div className="mp mp-ov">
      <div className="mp-ov-box" role="dialog" aria-modal="true">
        <div className="mp-ov-body">
          <ProjectView id={id} api={api} initialTab={initialTab} onClose={onClose} />
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ─────────────────────────── one project ─────────────────────────── */

type Api = (path: string, init?: RequestInit) => Promise<any>
type Tab = 'details' | 'workspace' | 'practice' | 'submission' | 'discussion' | 'resume'

const ProjectView = ({ id, api, initialTab = 'details', onClose }: { id: string; api: Api; initialTab?: Tab; onClose?: () => void }) => {
  const [project, setProject] = useState<Project | null>(null)
  const [sub, setSub] = useState<Submission | null>(null)
  const [error, setError] = useState('')
  // the open step: 'details' (Overview), 'd:<deliverable>', 'code' (workspace when there is no Source Code deliverable), 'review', 'submission' (Submit)
  const [tab, setTab] = useState<string>(initialTab === 'discussion' || initialTab === 'resume' ? 'details' : initialTab === 'practice' ? 'review' : initialTab)
  const [resume, setResume] = useState(initialTab === 'resume')   // open at the first unfinished step once it is known
  const [chatOpen, setChatOpen] = useState(initialTab === 'discussion')   // Discussion is a chat panel over the page, not a tab
  const [isFull, setIsFull] = useState(() => typeof document !== 'undefined' && document.fullscreenElement === document.documentElement)
  useEffect(() => {
    const sync = () => setIsFull(document.fullscreenElement === document.documentElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const [wsOpened, setWsOpened] = useState(initialTab === 'workspace')   // mounted once visited, then kept (editor state)
  const goStep = (k: string) => { setTab(k); document.querySelector('.mp-stepper')?.scrollIntoView({ block: 'nearest' }) }
  const [preparing, setPreparing] = useState(false)
  const wsRef = useRef<WorkspaceHandle>(null)
  const [gate, setGate] = useState<ReviewGate | null>(null)   // AI code review needed before submit
  // The project's language: chosen once on the Language step (before Source Code), then fixed
  // existing: the language of code already in the workspace before the student chose (kept if they pick the same one)
  const [lang, setLang] = useState<{ loaded: boolean; runtime: WsRuntime | null; existing?: WsRuntime | null }>({ loaded: false, runtime: null })
  const [langPick, setLangPick] = useState<WsTemplate | null>(null)
  const [langSaving, setLangSaving] = useState(false)
  /** Jump to a file / line in the workspace (it may still be loading the first time). */
  const openCode = (file: string, line: number) => {
    setTab('workspace')   // resolved to the Source Code step below
    let tries = 0
    const go = () => { if (!wsRef.current?.reveal(file, line) && ++tries < 40) window.setTimeout(go, 150) }
    window.setTimeout(go, 50)
  }
  const [busy, setBusy] = useState<Record<string, number | 'del'>>({}) // deliverable → upload % or deleting
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [preview, setPreview] = useState<DeliverableTemplate | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [msg, setMsg] = useState('')
  const [sending, setSending] = useState(false)
  const inputs = useRef<Record<string, HTMLInputElement | null>>({})
  const threadRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api(`/student/${id}`)
      .then(j => { setProject(j.project); setSub(j.submission) })
      .catch(e => setError(e.message))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api(`/student/${id}/workspace`)
      .then(j => {
        const ws = j.workspace
        const started = ws?.files?.some((f: { path: string }) => !/\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i.test(f.path))
        setLang({ loaded: true, runtime: ws?.languageChosenAt ? ws.runtime : null, existing: started ? ws.runtime : null })
      })
      .catch(() => setLang({ loaded: true, runtime: null }))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Language step: create the starter files in the chosen language (this fixes the project's language). */
  const chooseLanguage = async (tpl: WsTemplate) => {
    if (!project) return
    const keepFiles = !!lang.existing && lang.existing === tpl.runtime
    if (lang.existing && !keepFiles && !window.confirm(`Your workspace already has ${runtimeLabel(lang.existing)} code. Choosing ${runtimeLabel(tpl.runtime)} replaces those files with the ${tpl.label} starter files. Continue?`)) return
    setLangSaving(true)
    try {
      await api(`/student/${id}/workspace/language`, {
        method: 'POST',
        body: JSON.stringify({ runtime: tpl.runtime, keepFiles, entryFile: tpl.entry, stdin: tpl.stdin, files: tpl.files(project.title) }),
      })
      setLang({ loaded: true, runtime: tpl.runtime, existing: tpl.runtime }); setLangPick(null)
      say(true, keepFiles ? `Language set to ${runtimeLabel(tpl.runtime)}. Your existing code is kept.` : `${runtimeLabel(tpl.runtime)} starter files are ready in your workspace.`)
      goStep(codeStep)
    } catch (e: any) { say(false, e.message) } finally { setLangSaving(false) }
  }

  useEffect(() => {
    if (chatOpen) threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight })
  }, [chatOpen, sub?.messages.length])

  // step ticks need the AI review / viva state; save the editor first so "has code" is current
  useEffect(() => {
    let live = true
    ;(async () => {
      if (wsRef.current?.hasFiles()) await wsRef.current.flush()
      const g = await loadReviewGate(api, id)
      if (live) setGate(g)
    })().catch(() => {})
    return () => { live = false }
  }, [tab, id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Esc closes the chat first (the project page's own Esc handler skips while it is open)
  useEffect(() => {
    if (!chatOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.mp-modal, .ws-modal')) setChatOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [chatOpen])

  const say = (ok: boolean, text: string) => { setFlash({ ok, text }); window.setTimeout(() => setFlash(f => (f?.text === text ? null : f)), 3500) }

  const status: Status = sub?.status ?? 'not_started'
  const editable = status === 'not_started' || status === 'draft'
  const fileOf = (key: string) => sub?.files.find(f => f.deliverable === key)
  const required = useMemo(() => (project?.deliverables ?? []).filter(d => d.required), [project])
  const missing = required.filter(d => !fileOf(d.key))
  const uploadedCount = (project?.deliverables ?? []).filter(d => fileOf(d.key)).length

  const upload = async (d: Deliverable, file: File) => {
    if (file.size > 100 * 1024 * 1024) { say(false, 'Files must be smaller than 100 MB'); return }
    setBusy(b => ({ ...b, [d.key]: 0 }))
    try {
      const type = file.type || 'application/octet-stream'
      const { uploadUrl, key } = await api(`/student/${id}/upload-url`, {
        method: 'POST', body: JSON.stringify({ deliverable: d.key, fileName: file.name, fileType: type, size: file.size }),
      })
      await new Promise<void>((resolve, reject) => {
        const x = new XMLHttpRequest()
        x.open('PUT', uploadUrl)
        x.setRequestHeader('Content-Type', type)
        x.upload.onprogress = e => e.lengthComputable && setBusy(b => ({ ...b, [d.key]: Math.round((e.loaded / e.total) * 100) }))
        x.onload = () => (x.status < 300 ? resolve() : reject(new Error('Upload failed. Please try again.')))
        x.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'))
        x.send(file)
      })
      const j = await api(`/student/${id}/files`, {
        method: 'POST', body: JSON.stringify({ deliverable: d.key, key, name: file.name, size: file.size, type }),
      })
      setSub(j.submission)
      say(true, `${d.label} uploaded`)
    } catch (e: any) {
      say(false, e.message)
    } finally {
      setBusy(b => { const n = { ...b }; delete n[d.key]; return n })
    }
  }

  const remove = async (d: Deliverable) => {
    setBusy(b => ({ ...b, [d.key]: 'del' }))
    try {
      const j = await api(`/student/${id}/files/${d.key}`, { method: 'DELETE' })
      setSub(j.submission)
    } catch (e: any) { say(false, e.message) } finally {
      setBusy(b => { const n = { ...b }; delete n[d.key]; return n })
    }
  }

  const submit = async () => {
    setSubmitting(true)
    try {
      const j = await api(`/student/${id}/submit`, { method: 'POST' })
      setSub(j.submission); setConfirm(false)
      say(true, project?.selfPaced ? 'Project submitted.' : 'Project submitted. Your faculty will evaluate it.')
    } catch (e: any) { say(false, e.message); setConfirm(false) } finally { setSubmitting(false) }
  }

  const sourceKey = project?.deliverables.find(d => d.key === 'source')?.key
    || project?.deliverables.find(d => /source|code/i.test(`${d.key} ${d.label}`))?.key
  const concKey = (project?.deliverables.find(d => /conclusion/i.test(`${d.key} ${d.label}`)) || project?.deliverables[project.deliverables.length - 1])?.key
  const codeStep = sourceKey ? `d:${sourceKey}` : 'code'
  const cur = tab === 'workspace' ? codeStep : tab
  useEffect(() => { if (cur === codeStep) setWsOpened(true) }, [cur, codeStep])
  const missingIn = (s: Submission | null) =>
    (project?.deliverables ?? []).filter(d => d.required && !s?.files.some(f => f.deliverable === d.key))

  /** Zip the workspace into the Source Code deliverable; returns the updated submission (or null). */
  const attachSource = async (quiet = false): Promise<Submission | null> => {
    try {
      const j = await api(`/student/${id}/workspace/attach-source`, { method: 'POST' })
      setSub(j.submission)
      if (!quiet) say(true, 'Your workspace code was zipped and attached as Source Code.')
      return j.submission
    } catch (e: any) {
      if (!quiet) say(false, e.message)
      return null
    }
  }

  /** Header "Submit Project": attach the latest workspace code, then confirm or point at what's missing. */
  const startSubmit = async () => {
    setPreparing(true)
    try {
      let latest = sub
      const hasSource = !!sourceKey && !!sub?.files.some(f => f.deliverable === sourceKey)
      if (wsRef.current?.hasFiles()) {
        if (!(await wsRef.current.flush())) return
        latest = (await attachSource(true)) || latest
      } else if (sourceKey && !hasSource) {
        latest = (await attachSource(true)) || latest     // a workspace saved earlier, if any
      }
      const left = missingIn(latest)
      const g = await loadReviewGate(api, id).catch(() => null)
      if (g) setGate(g)
      if (left.length) {
        goStep(`d:${left[0].key}`)
        say(false, `Upload these before submitting: ${left.map(d => d.label).join(', ')}`)
      } else if (reviewMissing(g)) {
        goStep('review')
        say(false, 'Run the AI Code Review before submitting.')
      } else if (vivaMissing(g)) {
        goStep(concKey ? `d:${concKey}` : 'review')
        say(false, 'Complete one viva practice before submitting.')
      } else {
        setConfirm(true)
      }
    } finally { setPreparing(false) }
  }

  const send = async () => {
    const text = msg.trim()
    if (!text) return
    setSending(true)
    try {
      const j = await api(`/student/${id}/messages`, { method: 'POST', body: JSON.stringify({ text }) })
      setSub(j.submission); setMsg('')
    } catch (e: any) { say(false, e.message) } finally { setSending(false) }
  }

  if (error) {
    return (
      <div className="mp"><Styles />
        <div className="mp-empty" style={{ color: '#dc2626' }}><AlertCircle size={16} /> {error}</div>
      </div>
    )
  }
  if (!project) {
    return <div className="mp"><Styles /><div className="mp-empty"><Spinner animation="border" size="sm" style={{ color: ORANGE }} /> Loading project…</div></div>
  }

  const overdue = isOverdue(project.dueDate) && editable
  /** One deliverable's upload slot (used on its step and on the Submit step). */
  const renderSlot = (d: Deliverable) => {
                  const f = fileOf(d.key)
                  const b = busy[d.key]
                  const Icon = DELIVERABLE_ICON[d.key] || FileText
                  return (
                    <div key={d.key} className="mp-file">
                      <span className="mp-file-ico"><Icon size={20} /></span>
                      <div className="mp-file-main">
                        <div className="mp-file-label">{d.label}{d.required && <span className="mp-req">*</span>}</div>
                        {d.hint && <div className="mp-file-hint">{d.hint}</div>}
                        {(() => {
                          if (d.templateUrl) {
                            return (
                              <a className="mp-tpl-link" href={d.templateUrl} target="_blank" rel="noopener noreferrer" title={d.templateName}>
                                <FileDown size={13} /> {project.selfPaced ? 'Template' : 'Template from your faculty'}
                              </a>
                            )
                          }
                          const tpl = builtInTemplate(d, { project: project.title, technology: project.technology })
                          return tpl && (
                            <button type="button" className="mp-tpl-link" onClick={() => setPreview(tpl)}>
                              <FileDown size={13} /> View template
                            </button>
                          )
                        })()}
                      </div>
                      <div className="mp-file-slot">
                        {typeof b === 'number' ? (
                          <div className="mp-up">
                            <div className="mp-bar" style={{ width: 120 }}><i style={{ width: `${b}%`, background: ORANGE }} /></div>
                            <span>{b}%</span>
                          </div>
                        ) : f ? (
                          <>
                            <CheckCircle2 size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
                            <div className="mp-file-name" title={f.name}>
                              <div>{f.name}</div>
                              <span>{fmtSize(f.size)}</span>
                            </div>
                            <a className="mp-icon-btn" href={f.url} target="_blank" rel="noopener noreferrer" title="View"><Eye size={16} /></a>
                            {editable && (
                              <button className="mp-icon-btn mp-del" title="Remove" disabled={b === 'del'} onClick={() => remove(d)}><Trash2 size={16} /></button>
                            )}
                          </>
                        ) : editable ? (
                          <>
                            {d.key === sourceKey && (
                              <button className="mp-btn mp-btn-violet mp-btn-sm" disabled={preparing} title="Zip your Open Workspace code and attach it here"
                                onClick={async () => { setPreparing(true); try { if (wsRef.current) await wsRef.current.flush(); await attachSource() } finally { setPreparing(false) } }}>
                                <Code2 size={14} /> From Workspace
                              </button>
                            )}
                            <button className="mp-btn mp-btn-ghost mp-btn-sm" onClick={() => inputs.current[d.key]?.click()}>
                              <Upload size={14} /> Upload
                            </button>
                          </>
                        ) : (
                          <span className="mp-muted">Not uploaded</span>
                        )}
                        <input ref={el => { inputs.current[d.key] = el }} type="file" hidden
                          onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) upload(d, file) }} />
                      </div>
                    </div>
                  )
  }

  // ── the project flow: Overview → deliverables in the faculty's order (AI Review right after Source Code,
  //    Viva with the Conclusion) → Submit ──
  type StepDef = { k: string; label: string; short: string; done: boolean; d?: Deliverable }
  const hasCode = !!gate?.hasCode
  const reviewStep: StepDef = {
    k: 'review', label: 'AI Review',
    short: gate?.review ? `Score ${gate.review.score}/100` : hasCode ? 'Required' : 'After coding',
    done: !!gate?.review,
  }
  const steps: StepDef[] = [{ k: 'details', label: 'Overview', short: 'Read the brief', done: status !== 'not_started' }]
  for (const d of project.deliverables) {
    const up = !!fileOf(d.key), viva = d.key === concKey, src = d.key === sourceKey
    const vivaOk = !hasCode || gate?.vivaBest != null
    steps.push({
      k: `d:${d.key}`, d,
      label: viva ? `${d.label} + Viva` : d.label,
      short: src ? (up ? 'Attached' : hasCode ? 'Code in workspace' : 'Write & attach code')
        : viva ? (up && vivaOk ? (gate?.vivaBest != null ? `Viva ${gate.vivaBest}/100` : 'Uploaded') : up ? 'Viva pending' : 'To upload')
        : up ? 'Uploaded' : d.required ? 'To upload' : 'Optional',
      done: up && (!viva || vivaOk),
    })
    if (src) steps.push(reviewStep)
  }
  if (!sourceKey) steps.push({ k: 'code', label: 'Source Code', short: hasCode ? 'Code in workspace' : 'Write your code', done: hasCode }, reviewStep)
  // the Language step comes right before Source Code
  const langStep: StepDef = { k: 'lang', label: 'Language', short: lang.runtime ? runtimeLabel(lang.runtime).replace(/ \(.*\)$/, '') : 'Choose one', done: !!lang.runtime }
  steps.splice(Math.max(1, steps.findIndex(s => s.k === codeStep)), 0, langStep)
  steps.push({ k: 'submission', label: 'Submit', short: editable ? 'Final check' : 'Submitted', done: !editable })
  const work = steps.slice(1, -1)
  const ready = work.every(s => s.done || (s.d && !s.d.required) || (s.k === 'review' && !hasCode))
  const stepIdx = Math.max(0, steps.findIndex(s => s.k === cur))
  const curStep = steps[stepIdx]
  const firstTodo = steps.find(s => !s.done) || steps[steps.length - 1]
  if (resume && gate && lang.loaded) {   // the step ticks need the AI review / viva state, so wait for it
    setResume(false)
    const to = firstTodo.k === 'details' ? steps[1].k : firstTodo.k
    if (to !== tab) setTab(to)
  }
  const practiceProps = {
    projectId: id, api, editable,
    onFlush: async () => (wsRef.current ? wsRef.current.flush() : true),
    onOpenCode: openCode,
    onChange: (pr: Parameters<typeof gateFrom>[0]) => setGate(g => gateFrom(pr, g?.hasCode ?? false, g)),
  }
  return (
    <div className="mp">
      <Styles />

      {/* header: one row — back, the step flow, discussion, actions */}
      <div className="mp-head">
          {/* the project flow, in the header */}
        <button className="mp-step-prev" onClick={() => stepIdx > 0 && goStep(steps[stepIdx - 1].k)} disabled={stepIdx === 0}
          title={stepIdx > 0 ? `Back: ${steps[stepIdx - 1].label}` : undefined} aria-label={stepIdx > 0 ? `Back to ${steps[stepIdx - 1].label}` : 'Back'}>
          <ChevronLeft size={18} />
        </button>
        <nav className="mp-stepper is-head" aria-label="Project steps">
          {steps.map((st, i) => {
            const on = cur === st.k
            const Icon = st.k === 'details' ? FileText : st.k === 'submission' ? Send : st.k === 'review' ? Sparkles : null
            return (
              <button key={st.k} className={`mp-st${on ? ' is-on' : ''}${st.done ? ' is-done' : ''}`} onClick={() => goStep(st.k)} aria-current={on ? 'step' : undefined}>
                <span className="mp-st-n">{st.done && !on ? <Check size={13} strokeWidth={3} /> : Icon ? <Icon size={13} /> : i}</span>
                <span className="mp-st-t"><b>{st.label}</b><small>{st.short}</small></span>
              </button>
            )
          })}
        </nav>
        {stepIdx < steps.length - 1 && (
          <button className="mp-step-next" onClick={() => goStep(steps[stepIdx + 1].k)} title={`Next: ${steps[stepIdx + 1].label}`} aria-label={`Next: ${steps[stepIdx + 1].label}`}>
            Next <ChevronRight size={17} />
          </button>
        )}
        <div className="mp-tabs">
          {!project.selfPaced && <button className={`mp-tab mp-tab-chat${chatOpen ? ' is-chat' : ''}`} onClick={() => setChatOpen(o => !o)} aria-expanded={chatOpen}>
            <MessageSquare size={15} /> Discussion{sub?.messages.length ? ` (${sub.messages.length})` : ''}
          </button>}
          <button className="mp-tab mp-tab-full" onClick={togglePageFullscreen} title={isFull ? 'Exit full screen' : 'Full screen'} aria-label={isFull ? 'Exit full screen' : 'Full screen'} aria-pressed={isFull}>
            {isFull ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>

        <div className="mp-head-btns">
          {status === 'evaluated' && sub && (
            <button className="mp-hbtn" onClick={() => openMiniProjectReport({ project, submission: sub })}><Download size={15} /> Report</button>
          )}
          {editable ? (
            <button className="mp-hbtn mp-hbtn-primary" disabled={preparing || submitting} onClick={startSubmit}>
              {preparing ? <Spinner animation="border" size="sm" /> : <Send size={15} />} Submit Project
            </button>
          ) : (
            <span className="mp-hbtn mp-hbtn-done"><CheckCircle2 size={15} /> {status === 'evaluated' ? `Scored ${sub?.marks ?? '—'}/${project.maxMarks}` : 'Submitted'}</span>
          )}
          {onClose && <button className="mp-icon-btn" onClick={onClose} title="Close" aria-label="Close"><X size={17} /></button>}
        </div>
      </div>

      {flash && (
        <div className="mp-flash" style={{ color: flash.ok ? '#15803d' : '#b91c1c', background: flash.ok ? '#f0fdf4' : '#fef2f2', borderColor: flash.ok ? '#bbf7d0' : '#fecaca' }}>
          {flash.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />} {flash.text}
        </div>
      )}

      {/* ── details ── */}
      {cur === 'details' && (
        <div className="mp-grid">
          <div className="mp-col">
            {status === 'evaluated' && sub && (
              <div className="mp-box mp-result">
                <div className="mp-box-h" style={{ justifyContent: 'space-between' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Award size={20} style={{ color: '#16a34a' }} /> Evaluation</span>
                  <button className="mp-btn mp-btn-ghost mp-btn-sm" onClick={() => openMiniProjectReport({
                    project,
                    submission: sub,
                  })}><Download size={14} /> Download Report</button>
                </div>
                <div className="mp-result-row">
                  <div className="mp-result-marks">{sub.marks}<span>/{project.maxMarks}</span></div>
                  <div style={{ flex: 1 }}>
                    {sub.feedback ? <div className="mp-result-fb">“{sub.feedback}”</div> : <div className="mp-muted">No written feedback.</div>}
                    <div className="mp-muted" style={{ marginTop: 6 }}>by {sub.evaluatedByName || 'Faculty'} · {fmtDate(sub.evaluatedAt)}</div>
                  </div>
                </div>
                {!!sub.sectionScores?.length && (
                  <div className="mp-secs">
                    {sub.sectionScores.map(x => (
                      <div key={x.deliverable} className="mp-sec">
                        <div className="mp-sec-top">
                          <span>{x.label}</span>
                          <b>{x.marks}<small>/{x.maxMarks}</small></b>
                        </div>
                        <div className="mp-bar"><i style={{ width: `${x.maxMarks ? Math.min(100, (x.marks / x.maxMarks) * 100) : 0}%`, background: '#16a34a' }} /></div>
                        {x.remark && <div className="mp-sec-remark">{x.remark}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="mp-box mp-ov-title">
            {(() => { const ic = projectIcon(project.title); return <span className="mp-head-ico" style={{ color: ic.color, background: ic.bg }}><ic.Icon size={22} /></span> })()}
            <div className="mp-ov-title-main">
              <h2 className="mp-ov-title-h" title={project.title}>{project.title}</h2>
              <div className="mp-chips">
                {project.technology && <span className="mp-chip mp-chip-tech">{project.technology}</span>}
                <span className="mp-chip mp-chip-green">{project.maxMarks} marks</span>
                <span className="mp-chip" style={overdue ? { color: '#dc2626', background: '#fef2f2' } : undefined}>
                  <Calendar size={11} style={{ marginRight: 4, verticalAlign: -1 }} />{project.dueDate ? fmtDate(project.dueDate) : 'No deadline'}
                </span>
              </div>
            </div>
            </div>
            <div className="mp-box">
              <div className="mp-box-h"><Target size={20} style={{ color: ORANGE }} /> Problem Statement</div>
              <Rich html={project.problemStatement || project.summary || 'No description provided.'} />
            </div>
            {(project.requirementsHtml || project.requirements.length > 0) && (
              <div className="mp-box">
                <div className="mp-box-h"><ListChecks size={20} style={{ color: ORANGE }} /> Requirements</div>
                {project.requirementsHtml ? <Rich html={project.requirementsHtml} className="mp-rich-req" /> : (
                  <ul className="mp-checks">
                    {project.requirements.map((r, i) => <li key={i}><Check size={15} /> {r}</li>)}
                  </ul>
                )}
              </div>
            )}
            <div className="mp-box">
              <div className="mp-box-h"><Layers size={20} style={{ color: ORANGE }} /> Deliverables</div>
              <ul className="mp-bullets">
                {project.deliverables.map(d => <li key={d.key}><b>{d.label}</b>{d.hint ? <span> — {d.hint}</span> : null}{!d.required && <em> (optional)</em>}</li>)}
              </ul>
            </div>
          </div>
          <div className="mp-col">
            <div className="mp-box">
              <div className="mp-box-h"><Workflow size={20} style={{ color: ORANGE }} /> Your Steps</div>
              <ol className="mp-flow mp-flow-steps">
                {steps.slice(1).map((st, i) => (
                  <li key={st.k} className={st.done ? 'is-done' : ''} onClick={() => goStep(st.k)}>
                    <span>{st.done ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
                    <div><b>{st.label}</b><small>{st.short}</small></div>
                    <ArrowRight size={14} className="mp-flow-go" />
                  </li>
                ))}
              </ol>
              {editable && (
                <button className="mp-btn" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={() => goStep(firstTodo.k === 'details' ? steps[1].k : firstTodo.k)}>
                  {status === 'not_started' ? 'Start Project' : `Resume: ${firstTodo.label}`} <ArrowRight size={14} />
                </button>
              )}
            </div>
            <MiniProjectPractice only={['milestones']} {...practiceProps} />
            <div className="mp-box mp-ws-cta">
              <div className="mp-box-h"><Code2 size={20} style={{ color: '#7c3aed' }} /> Online Workspace</div>
              <p className="mp-muted" style={{ margin: '0 0 12px', lineHeight: 1.55 }}>
                Write your project in the browser: create folders and files, compile and run them, see errors and output, and
                attach the code to your submission with one click. Your work is saved automatically.
              </p>
              <button className="mp-btn mp-btn-violet" style={{ width: '100%', justifyContent: 'center' }} onClick={() => goStep(codeStep)}>
                <Play size={14} fill="currentColor" /> {editable ? (status === 'not_started' ? 'Start Coding' : 'Continue Coding') : 'View Code'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── workspace (kept mounted after the first visit so open files and undo history survive tab switches) ── */}
      {wsOpened && lang.runtime && (
        <div style={{ display: cur === codeStep ? 'block' : 'none' }}>
          {isCircuitRuntime(lang.runtime) ? (
            <EceProjectWorkspace
              key={lang.runtime}
              ref={wsRef}
              projectId={id}
              title={project.title}
              runtime={lang.runtime as 'circuit' | 'logic'}
              editable={editable}
              api={api}
              onAttachSource={async () => { await attachSource() }}
            />
          ) : (
            <MiniProjectWorkspace
              key={lang.runtime}
              ref={wsRef}
              projectId={id}
              title={project.title}
              technology={project.technology}
              editable={editable}
              api={api}
              onAttachSource={async () => { await attachSource() }}
            />
          )}
        </div>
      )}

      {/* ── Language step: the student picks the project's language once ── */}
      {cur === 'lang' && (() => {
        const rec = recommendedLanguage(project.technology)
        const chosen = lang.runtime
        const pick = langPick
        // the ECE simulators are offered only for electronics projects, or when this student already works in one
        const showEce = [rec?.runtime, chosen, lang.existing].some(isCircuitRuntime)
        const choices = LANGUAGE_TEMPLATES.filter(t => showEce || !isCircuitRuntime(t.runtime))
        return (
          <div className="mp-box mp-lang">
            <div className="mp-lang-h">
              <div>
                <h3>{chosen ? 'Your project language' : 'Choose your project language'}</h3>
                <p className="mp-muted">
                  {chosen
                    ? <>This project is being built in <b>{runtimeLabel(chosen)}</b>. The language can't be changed once a project is started.</>
                    : <>Pick the language you will build <b>{project.title}</b> in. Your workspace gets its starter files. {rec && <>Recommended for <b>{project.technology}</b>: <b>{rec.label}</b>.</>}</>}
                </p>
                {!chosen && lang.existing && (
                  <div className="mp-lang-note"><AlertCircle size={15} /><span>Your workspace already has <b>{runtimeLabel(lang.existing)}</b> code. Choose <b>{runtimeLabel(lang.existing)}</b> to keep it; another language replaces it with new starter files.</span></div>
                )}
              </div>
              {chosen && <span className="mp-lang-locked"><CheckCircle2 size={15} /> {runtimeLabel(chosen)}</span>}
            </div>
            <div className="mp-lang-grid">
              {choices.map(t => {
                const isChosen = chosen === t.runtime
                const off = !!chosen && !isChosen
                return (
                  <button key={t.id} type="button"
                    className={`mp-lang-card${isChosen || pick?.id === t.id ? ' is-on' : ''}${off ? ' is-off' : ''}`}
                    disabled={off || !!chosen || !editable} aria-pressed={isChosen || pick?.id === t.id}
                    onClick={() => setLangPick(t)}>
                    {!chosen && (lang.existing ? lang.existing === t.runtime && <span className="mp-lang-rec is-yours">Your code</span> : rec?.id === t.id && <span className="mp-lang-rec">Recommended</span>)}
                    <span className="mp-lang-ico">{isCircuitRuntime(t.runtime) ? (t.runtime === 'logic' ? <Microchip size={22} style={{ color: '#db2777' }} /> : <Cpu size={22} style={{ color: '#ea580c' }} />) : <TemplateIcon id={t.id} size={22} />}</span>
                    <b>{t.label}</b>
                    <small>{t.blurb}</small>
                    {(isChosen || pick?.id === t.id) && <span className="mp-lang-tick"><Check size={12} strokeWidth={3} /></span>}
                  </button>
                )
              })}
            </div>
            {!chosen && editable && (
              <div className="mp-lang-foot">
                <span>{pick ? <><b>{pick.label}</b> selected{lang.existing ? (lang.existing === pick.runtime ? ': your existing code is kept' : ': your existing code will be replaced') : ''}. You can't change the language after you continue.</> : 'Select a language to continue.'}</span>
                <button className="mp-btn mp-btn-violet" disabled={!pick || langSaving} onClick={() => pick && chooseLanguage(pick)}>
                  {langSaving ? <Spinner animation="border" size="sm" /> : null} Confirm & open workspace <ArrowRight size={14} />
                </button>
              </div>
            )}
            {chosen && (
              <div className="mp-lang-foot">
                <span>Your code is in the workspace on the Source Code step.</span>
                <button className="mp-btn mp-btn-violet" onClick={() => goStep(codeStep)}><Code2 size={14} /> Open Workspace</button>
              </div>
            )}
          </div>
        )
      })()}

      {/* ── AI Review step: score + issues (and the faculty's feature tests) ── */}
      {cur === 'review' && (gate && !gate.hasCode && !gate.review ? (
        <div className="mp-box mp-step-empty">
          <Sparkles size={30} style={{ color: '#7c3aed' }} />
          <b>Write your code first</b>
          <span className="mp-muted">Eklav AI reviews the code in your Open Workspace and scores it out of 100.</span>
          <button className="mp-btn mp-btn-violet" onClick={() => goStep(codeStep)}><Code2 size={14} /> Open Workspace</button>
        </div>
      ) : (
        <MiniProjectPractice only={gate?.testCount ? ['review', 'tests'] : ['review']} {...practiceProps} />
      ))}

      {/* ── a deliverable step: its upload slot; Source Code also shows the workspace (below), Conclusion the viva ── */}
      {curStep.d && (() => {
        const d = curStep.d
        const src = d.key === sourceKey, conc = d.key === concKey
        const tips = STEP_TIPS[d.key] || (d.hint ? [d.hint] : ['Upload the file for this step.'])
        const slotBox = (
          <div className="mp-box">
            <div className="mp-box-h" style={{ marginBottom: 12 }}>{d.label}{d.required ? <span className="mp-req">*</span> : <em className="mp-opt">optional</em>}</div>
            {src && <p className="mp-muted" style={{ margin: '0 0 12px' }}>Write, run and test your code in the workspace below. When it works, press “From Workspace” to attach it, or upload a ZIP.</p>}
            <div className="mp-files">{renderSlot(d)}</div>
          </div>
        )
        if (src && lang.loaded && !lang.runtime && editable) return (
          <div className="mp-box mp-step-empty">
            <Code2 size={30} style={{ color: '#7c3aed' }} />
            <b>Choose your language first</b>
            <span className="mp-muted">Pick the language you will build this project in. Your workspace is set up with its starter files.</span>
            <button className="mp-btn mp-btn-violet" onClick={() => goStep('lang')}>Choose Language <ArrowRight size={14} /></button>
          </div>
        )
        if (src) return slotBox
        return (
          <div className="mp-grid mp-grid-sub">
            <div className="mp-col">
              {slotBox}
              <div className="mp-box">
                <div className="mp-box-h" style={{ fontSize: '.92rem' }}><Lightbulb size={18} style={{ color: ORANGE }} /> What to include</div>
                <ul className="mp-checks">{tips.map(t => <li key={t}><Check size={15} /> {t}</li>)}</ul>
              </div>
            </div>
            <div className="mp-col">
              {conc ? <MiniProjectPractice only={['viva']} {...practiceProps} />
                : (
                  <div className="mp-box mp-ready">
                    <div className="mp-ready-h">Your progress</div>
                    <ul className="mp-ready-list">
                      {work.map(st => <li key={st.k} className={st.done ? 'is-done' : ''}>{st.done ? <CheckCircle2 size={15} /> : <span className="mp-dot" />} {st.label}</li>)}
                    </ul>
                  </div>
                )}
            </div>
          </div>
        )
      })()}

      {/* ── submission ── */}
      {cur === 'submission' && (
        <div className="mp-grid mp-grid-sub">
          <div className="mp-col">
            {(editable || gate?.review) && (
              <AiReviewCard
                projectId={id}
                api={api}
                gate={gate}
                editable={editable}
                selfPaced={project.selfPaced}
                onFlush={async () => (wsRef.current ? wsRef.current.flush() : true)}
                onGate={setGate}
                onOpenCode={openCode}
              />
            )}
            <div className="mp-box">
              <div className="mp-box-h" style={{ marginBottom: 14 }}>Submit Mini Project</div>
              {!editable && sub && (
                <div className="mp-flash" style={{ color: '#1d4ed8', background: '#eff6ff', borderColor: '#bfdbfe', margin: '0 0 12px' }}>
                  <Clock size={15} /> Submitted on {fmtDate(sub.submittedAt, true)}.{' '}
                  {status === 'evaluated' ? 'Your faculty has evaluated it; see Project Details.' : project.selfPaced ? 'Your files are locked.' : 'Files are locked while your faculty evaluates it.'}
                </div>
              )}
              <div className="mp-files">
                {project.deliverables.map(d => renderSlot(d))}
              </div>
              {editable && (
                <div className="mp-actions">
                  <button className="mp-btn mp-btn-ghost" onClick={() => say(true, 'Draft saved. Your uploaded files are kept; submit when everything is ready.')}>Save as Draft</button>
                  <button className="mp-btn" disabled={preparing || Object.keys(busy).length > 0} onClick={startSubmit}
                    title={missing.length ? `Still missing: ${missing.map(d => d.label).join(', ')}` : ''}>
                    {preparing ? <Spinner animation="border" size="sm" /> : <Send size={14} />} Submit Project
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="mp-col">
            <div className="mp-box mp-ready">
              <span className="mp-ready-ico" style={{ background: !ready ? '#fff7ed' : '#dcfce7', color: !ready ? ORANGE : '#16a34a' }}>
                {!ready ? <Upload size={30} /> : <CheckCircle2 size={30} />}
              </span>
              <div className="mp-ready-h">
                {status === 'submitted' || status === 'evaluated' ? 'Project Submitted' : !ready ? `${work.filter(st => st.done).length} of ${work.length} steps done` : 'All Set to Submit!'}
              </div>
              <div className="mp-muted" style={{ textAlign: 'center' }}>
                {status === 'submitted' || status === 'evaluated' ? (project.selfPaced ? 'Download your Mini Project Record from the project list.' : 'Your faculty can now see your files.')
                  : !ready ? 'Finish every step to submit.' : 'Every step is done. Submit when you are ready.'}
              </div>
              <ul className="mp-ready-list">
                {work.map(st => (
                  <li key={st.k} className={st.done ? 'is-done' : ''} onClick={() => goStep(st.k)} style={{ cursor: 'pointer' }}>
                    {st.done ? <CheckCircle2 size={15} /> : <span className="mp-dot" />} {st.label}<small style={{ marginLeft: 'auto', color: '#94a3b8' }}>{st.short}</small>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}


      {/* ── discussion: chat panel in the corner, over whatever tab is open ── */}
      {chatOpen && (
        <div className="mp-chatbox" role="dialog" aria-label="Discussion with faculty">
          <div className="mp-chatbox-h">
            <span className="mp-chatbox-ico"><MessageSquare size={16} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="mp-chatbox-title">Discussion with Faculty</div>
              <div className="mp-chatbox-sub" title={project.title}>{project.title}</div>
            </div>
            <button className="mp-chatbox-x" onClick={() => setChatOpen(false)} aria-label="Close discussion"><X size={16} /></button>
          </div>
          <div className="mp-thread" ref={threadRef}>
            {!sub?.messages.length ? (
              <div className="mp-chat-empty">
                <MessageSquare size={26} style={{ color: '#c4b5fd' }} />
                <div>Ask your faculty a question about this project.</div>
              </div>
            ) : sub.messages.map(m => (
              <div key={m._id} className={`mp-msg${m.fromRole === 'student' ? ' is-me' : ''}`}>
                <div className="mp-msg-meta">{m.fromRole === 'student' ? 'You' : m.authorName || 'Faculty'} · {fmtDate(m.at, true)}</div>
                <div className="mp-msg-text">{m.text}</div>
              </div>
            ))}
          </div>
          <div className="mp-compose">
            <textarea value={msg} placeholder="Write a message…" rows={1} maxLength={2000} autoFocus
              onChange={e => setMsg(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
            <button className="mp-send" disabled={!msg.trim() || sending} onClick={send} aria-label="Send message">
              {sending ? <Spinner animation="border" size="sm" /> : <Send size={15} />}
            </button>
          </div>
        </div>
      )}

      {preview && (
        <div className="mp-modal" onClick={() => setPreview(null)}>
          <div className="mp-modal-box mp-tpl" onClick={e => e.stopPropagation()}>
            <div className="mp-tpl-head">
              <div>
                <div className="mp-tpl-kicker">Template</div>
                <div className="mp-tpl-title">{preview.title}</div>
                <div className="mp-tpl-purpose">{preview.purpose}</div>
              </div>
              <button className="mp-ov-x" onClick={() => setPreview(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="mp-tpl-body">
              {preview.cover && (
                <table className="mp-tpl-table mp-tpl-cover">
                  <tbody>{preview.cover.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v || <span className="mp-tpl-blank">…</span>}</td></tr>)}</tbody>
                </table>
              )}
              {preview.sections.map(sec => (
                <div key={sec.heading} className="mp-tpl-sec">
                  <h4>{sec.heading}</h4>
                  {sec.blocks.map((b, i) =>
                    b.kind === 'note' ? <p key={i} className="mp-tpl-note">{b.text}</p>
                    : b.kind === 'list' ? <ul key={i}>{b.items.map(t => <li key={t}>{t}</li>)}</ul>
                    : b.kind === 'code' ? <pre key={i}>{b.text}</pre>
                    : (
                      <table key={i} className="mp-tpl-table">
                        <thead><tr>{b.head.map(h => <th key={h}>{h}</th>)}</tr></thead>
                        <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
                      </table>
                    ))}
                </div>
              ))}
            </div>
            <div className="mp-tpl-foot">
              <div className="mp-tpl-tip"><Lightbulb size={15} /> {preview.fileTip}</div>
              <button className="mp-btn" disabled={downloading} onClick={async () => {
                setDownloading(true)
                try { await downloadTemplateDocx(preview, { project: project.title, technology: project.technology }) }
                catch { say(false, 'Could not create the Word file. Please try again.') }
                finally { setDownloading(false) }
              }}>
                {downloading ? <Spinner animation="border" size="sm" /> : <Download size={14} />} Download Word (.docx)
              </button>
            </div>
          </div>
        </div>
      )}

      {confirm && (
        <div className="mp-modal" onClick={() => !submitting && setConfirm(false)}>
          <div className="mp-modal-box" onClick={e => e.stopPropagation()}>
            <div className="mp-box-h">Submit “{project.title}”?</div>
            <p className="mp-muted" style={{ margin: '8px 0 14px' }}>After submitting you can’t change the files.{project.selfPaced ? '' : ' Your faculty will evaluate the project.'}</p>
            {gate?.review && (
              <div className="mp-confirm-ai">
                <span>AI Code Review</span>
                <b style={{ color: gate.review.score >= 65 ? '#16a34a' : gate.review.score >= 45 ? '#d97706' : '#dc2626' }}>{gate.review.score}/100</b>
                <small>{project.selfPaced ? '' : 'Your faculty sees this score. '}You can still improve your code and review again before submitting.</small>
              </div>
            )}
            <div className="mp-actions" style={{ border: 'none', padding: 0 }}>
              <button className="mp-btn mp-btn-ghost" disabled={submitting} onClick={() => setConfirm(false)}>Cancel</button>
              <button className="mp-btn" disabled={submitting} onClick={submit}>
                {submitting ? <Spinner animation="border" size="sm" /> : <Send size={14} />} Submit Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const Styles = () => (
  <style>{`
    .mp { font-family: -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; color: ${TEXT}; }
    .mp-stepper { display: flex; align-items: flex-start; margin: 0 0 16px; padding: 18px 10px 14px; background: #fff; border: 1px solid ${BORDER}; border-radius: 16px; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; }
    .mp-st { position: relative; flex: 1 1 0; min-width: 104px; height: auto; display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 0; padding: 0 6px;
      border: 0; background: none; box-shadow: none; text-align: center; cursor: pointer; line-height: 1.2; }
    .mp-st:not(:last-child)::after { content: ''; position: absolute; top: 16px; left: calc(50% + 24px); right: calc(-50% + 24px); height: 3px; border-radius: 3px; background: #e2e8f0; transition: background .2s; }
    .mp-st.is-done:not(:last-child)::after { background: #22c55e; }
    .mp-st-n { position: relative; z-index: 1; width: 34px; height: 34px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; font-size: .82rem; font-weight: 800;
      color: #64748b; background: #fff; border: 2px solid #cbd5e1; transition: all .15s; }
    .mp-st:hover .mp-st-n { border-color: #a78bfa; color: #6d28d9; }
    .mp-st-t { display: flex; flex-direction: column; align-items: center; gap: 2px; max-width: 150px; }
    .mp-st-t b { font-size: .79rem; font-weight: 700; color: #334155; white-space: normal; line-height: 1.25; }
    .mp-st-t small { font-size: .68rem; font-weight: 600; color: #94a3b8; white-space: nowrap; }
    .mp-st.is-done .mp-st-n { background: #22c55e; border-color: #22c55e; color: #fff; }
    .mp-st.is-done .mp-st-t small { color: #16a34a; }
    .mp-st.is-on .mp-st-n { background: #7c3aed; border-color: #7c3aed; color: #fff; box-shadow: 0 0 0 5px rgba(124,58,237,.16); }
    .mp-st.is-on .mp-st-t b { color: #6d28d9; }
    .mp-st.is-on .mp-st-t small { color: #8b5cf6; }
    @media (max-width: 900px) { .mp-st { min-width: 92px; } .mp-st-t small { display: none; } }
    .mp-stepper.is-head { flex: 1 1 0; min-width: 0; margin: 0; padding: 2px 4px 0; border: 0; border-radius: 0; background: none; padding: 6px 6px 4px 4px; }
    .mp-stepper.is-head .mp-st { min-width: 92px; gap: 5px; padding: 0 2px; }
    .mp-stepper.is-head .mp-st-n { width: 28px; height: 28px; font-size: .74rem; }
    .mp-stepper.is-head .mp-st:not(:last-child)::after { top: 13px; left: calc(50% + 20px); right: calc(-50% + 20px); height: 2px; }
    .mp-stepper.is-head .mp-st.is-on .mp-st-n { box-shadow: 0 0 0 4px rgba(124,58,237,.16); }
    .mp-stepper.is-head .mp-st-t b { font-size: .72rem; }
    .mp-stepper.is-head .mp-st-t small { font-size: .62rem; }
    .mp-ov-title { display: flex; align-items: center; gap: 14px; }
    .mp-ov-title-main { flex: 1; min-width: 0; }
    .mp-ov-title-h { font-size: 1.15rem; font-weight: 800; margin: 0 0 6px; color: ${TEXT}; line-height: 1.3; }
    .mp-tab-full { padding-left: 11px !important; padding-right: 11px !important; }
    .mp-lang { padding: 22px 24px; }
    .mp-lang-h { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
    .mp .mp-lang-h h3 { margin: 0 0 4px; font-size: 1.08rem; font-weight: 800; color: #0f172a !important; }
    .mp-lang-h p { margin: 0; font-size: .86rem; }
    .mp-lang-locked { flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: #f0fdf4; border: 1px solid #bbf7d0; color: #15803d; font-size: .8rem; font-weight: 700; }
    .mp-lang-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(178px, 1fr)); gap: 12px; }
    .mp-lang-card { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 16px 14px 14px; text-align: left; border: 1px solid ${BORDER}; border-radius: 14px; background: #fff; cursor: pointer; transition: border-color .15s, box-shadow .15s, transform .15s; }
    .mp-lang-card:hover:not(:disabled) { border-color: #c4b5fd; box-shadow: 0 6px 18px rgba(124,58,237,.10); transform: translateY(-1px); }
    .mp-lang-card b { font-size: .92rem; color: #0f172a; }
    .mp-lang-card small { font-size: .75rem; color: #64748b; line-height: 1.4; }
    .mp-lang-ico { width: 40px; height: 40px; margin-bottom: 6px; border-radius: 11px; display: grid; place-items: center; background: #f8fafc; border: 1px solid #eef0f3; }
    .mp-lang-card.is-on { border-color: #7c3aed; background: #faf5ff; box-shadow: 0 0 0 1px #7c3aed inset, 0 6px 18px rgba(124,58,237,.12); }
    .mp-lang-card.is-off { opacity: .4; filter: grayscale(.7); cursor: not-allowed; }
    .mp-lang-card:disabled:not(.is-off) { cursor: default; }
    .mp-lang-tick { position: absolute; top: 12px; right: 12px; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: #7c3aed; color: #fff; }
    .mp-lang-rec { position: absolute; top: 12px; right: 12px; padding: 2px 8px; border-radius: 999px; background: #fff7ed; border: 1px solid #fed7aa; color: #c2410c; font-size: .64rem; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; }
    .mp-lang-card.is-on .mp-lang-rec { display: none; }
    .mp-lang-rec.is-yours { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
    .mp-lang-note { display: flex; gap: 8px; align-items: flex-start; margin-top: 10px; padding: 9px 12px; border-radius: 10px; background: #fffbeb; border: 1px solid #fde68a; color: #92400e; font-size: .82rem; line-height: 1.5; }
    .mp-lang-note svg { flex-shrink: 0; margin-top: 2px; }
    .mp-lang-foot { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-top: 18px; padding-top: 16px; border-top: 1px solid ${BORDER}; font-size: .85rem; color: #475569; }
    .mp-step-prev, .mp-step-next { flex-shrink: 0; align-self: center; box-sizing: border-box; height: 36px; margin: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: all .15s; }
    .mp-step-prev { width: 36px; padding: 0; border-radius: 50%; border: 1px solid ${BORDER}; background: #fff; color: #475569; }
    .mp-step-prev:hover:not(:disabled) { border-color: #c4b5fd; color: #6d28d9; background: #f5f3ff; }
    .mp-step-prev:disabled { opacity: .35; cursor: default; }
    .mp-step-next { margin-right: 6px; gap: 4px; padding: 0 12px 0 16px; border: 0; border-radius: 999px; background: linear-gradient(90deg, #f97316, #ea580c); color: #fff; font-size: .84rem; font-weight: 700; box-shadow: 0 3px 10px rgba(234,88,12,.25); }
    .mp-step-next:hover { box-shadow: 0 5px 14px rgba(234,88,12,.35); transform: translateX(1px); }
    .mp-ov-body > .mp { min-height: 100%; display: flex; flex-direction: column; }
    .mp-stepnav { position: sticky; bottom: 0; z-index: 15; box-sizing: border-box; width: 100%; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 16px;
      margin-top: auto; padding: 12px 16px; background: rgba(255,255,255,.96); backdrop-filter: blur(6px); border: 1px solid ${BORDER}; border-radius: 16px; box-shadow: 0 10px 28px rgba(15,23,42,.08); }
    .mp-stepnav-side { display: flex; min-width: 0; }
    .mp-stepnav-side.is-right { justify-content: flex-end; }
    .mp-stepnav-mid { display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: .74rem; font-weight: 700; color: #64748b; }
    .mp-stepnav-dots { display: flex; gap: 5px; }
    .mp-stepnav-dots i { width: 8px; height: 8px; border-radius: 99px; background: #e2e8f0; transition: all .2s; }
    .mp-stepnav-dots i.is-done { background: #22c55e; }
    .mp-stepnav-dots i.is-on { width: 22px; background: #7c3aed; }
    .mp-stepnav-space { height: 18px; flex-shrink: 0; }
    .mp-nav-btn { box-sizing: border-box; margin: 0; height: 46px; max-width: 100%; display: inline-grid; grid-template-columns: auto auto; grid-template-rows: auto auto; align-items: center; column-gap: 10px;
      padding: 0 18px; border-radius: 12px; cursor: pointer; text-align: left; line-height: 1.15; transition: background .15s, border-color .15s, box-shadow .15s; }
    .mp-nav-btn span { font-size: .7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; opacity: .75; }
    .mp-nav-btn small { font-size: .86rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px; }
    .mp-nav-btn svg { grid-row: 1 / 3; }
    .mp-nav-back { border: 1px solid ${BORDER}; background: #fff; color: #334155; }
    .mp-nav-back svg { grid-column: 1; } .mp-nav-back span, .mp-nav-back small { grid-column: 2; }
    .mp-nav-back:hover { border-color: #cbd5e1; background: #f8fafc; }
    .mp-nav-next { border: 0; background: linear-gradient(90deg, #f97316, #ea580c); color: #fff; box-shadow: 0 3px 10px rgba(234,88,12,.22); text-align: right; }
    .mp-nav-next span, .mp-nav-next small { grid-column: 1; justify-self: end; }
    .mp-nav-back span, .mp-nav-back small { justify-self: start; } .mp-nav-next svg { grid-column: 2; }
    .mp-nav-next:hover { box-shadow: 0 5px 14px rgba(234,88,12,.32); }
    @media (max-width: 640px) { .mp-nav-btn small { display: none; } .mp-nav-btn { height: 40px; } }
    .mp-step-empty { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; padding: 42px 20px; }
    .mp-opt { font-style: normal; margin-left: 8px; font-size: .7rem; font-weight: 600; color: #94a3b8; }
    .mp-flow-steps li { cursor: pointer; align-items: center; border-radius: 10px; padding: 4px 6px; }
    .mp-flow-steps li:hover { background: #f8fafc; }
    .mp-flow-steps li > div { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
    .mp-flow-steps li > div small { font-size: .72rem; color: #94a3b8; }
    .mp-flow-steps li.is-done > span { background: #16a34a !important; border-color: #16a34a !important; color: #fff !important; }
    .mp-flow-steps li.is-done > div small { color: #16a34a; }
    .mp-flow-go { color: #cbd5e1; flex-shrink: 0; }
    .mp-confirm-ai { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: center; padding: 10px 14px; margin-bottom: 18px; border-radius: 10px; background: #f5f3ff; border: 1px solid #e9d5ff; }
    .mp-confirm-ai span { font-size: .82rem; font-weight: 700; color: #5b21b6; } .mp-confirm-ai b { font-size: 1.1rem; }
    .mp-confirm-ai small { grid-column: 1 / -1; font-size: .72rem; color: #6b7280; }
    .mp-bar { height: 6px; background: #f1f5f9; border-radius: 4px; overflow: hidden; }
    .mp-bar i { display: block; height: 100%; border-radius: 4px; transition: width .2s; }
    .mp-h2 { font-size: 1.02rem; font-weight: 800; margin-bottom: 12px; }
    .mp-list-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    .mp-list-head .mp-h2 { margin-bottom: 0; }
    .mp-count { display: inline-block; margin-left: 4px; padding: 2px 10px; border-radius: 999px; background: #e2e8f0; color: #475569; font-size: .78rem; font-weight: 700; vertical-align: 1px; }
    .mp-record-btn { display: inline-flex; align-items: center; gap: 8px; height: 40px; margin: 0; padding: 0 16px; border: 1px solid #fdba74; border-radius: 10px; background: #fff; color: #c2410c;
      font-size: .86rem; font-weight: 600; line-height: 1; cursor: pointer; box-shadow: 0 1px 2px rgba(15,23,42,.05); transition: background .15s, border-color .15s; }
    .mp-record-btn b { min-width: 20px; padding: 4px 6px; border-radius: 999px; background: #ffedd5; font-size: .72rem; font-weight: 700; text-align: center; }
    .mp-record-btn:hover:not(:disabled) { background: #fff7ed; border-color: #f97316; }
    .mp-record-btn:focus-visible { outline: 2px solid #f97316; outline-offset: 2px; }
    .mp-record-btn:disabled { border-color: ${BORDER}; color: #64748b; background: #f8fafc; cursor: not-allowed; box-shadow: none; }
    .mp-list-head { scroll-margin-top: 96px; }
    .mp-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
    .mp-search { display: flex; align-items: center; gap: 8px; width: 280px; height: 40px; margin: 0; padding: 0 12px; border: 1px solid #cbd5e1; border-radius: 10px; background: #fff; color: #64748b; }
    .mp-search:focus-within, .mp-status:focus { border-color: #f97316; box-shadow: 0 0 0 3px rgba(249,115,22,.15); outline: none; }
    .mp-search svg { flex-shrink: 0; }
    .mp-search input { flex: 1; min-width: 0; height: 100%; margin: 0; padding: 0; border: 0; background: none; box-shadow: none; outline: none; color: ${TEXT}; font-size: .86rem; }
    .mp-search input::placeholder { color: #64748b; }
    .mp-search button { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: none; color: #64748b; cursor: pointer; }
    .mp-search button:hover { background: #f1f5f9; }
    .mp-status { height: 40px; margin: 0; padding: 0 10px; border: 1px solid #cbd5e1; border-radius: 10px; background: #fff; color: #334155; font-size: .86rem; font-weight: 600; cursor: pointer; }
    .mp-card-done { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: .76rem; color: #64748b; }
    .mp-card-done b { color: #15803d; font-weight: 700; }
    @media (max-width: 700px) { .mp-tools, .mp-search { width: 100%; } }
    .mp-pager { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-top: 8px; }
    .mp-pager-info { font-size: .86rem; color: #64748b; }
    .mp-pager-info b { color: #334155; font-weight: 700; }
    .mp-pager-btns { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
    .mp-pager-btns button { display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-width: 38px; height: 38px; margin: 0; padding: 0 12px; border: 1px solid ${BORDER}; border-radius: 10px;
      background: #fff; color: #334155; font-size: .86rem; font-weight: 600; line-height: 1; cursor: pointer; transition: background .15s, border-color .15s; }
    .mp-pager-btns button:hover:not(:disabled):not(.is-on) { border-color: #fdba74; background: #fff7ed; color: #c2410c; }
    .mp-pager-btns button.is-on { border-color: #f97316; background: #fff7ed; color: #c2410c; font-weight: 700; cursor: default; }
    .mp-pager-btns button:focus-visible { outline: 2px solid #f97316; outline-offset: 2px; }
    .mp-pager-btns button:disabled { color: #94a3b8; background: #f8fafc; cursor: not-allowed; }
    .mp-pager-gap { padding: 0 4px; color: #94a3b8; }
    .mp-card-img { flex-shrink: 0; width: 132px; height: 99px; border-radius: 12px; object-fit: cover; background: #e2e8f0; }
    .mp-card-img.is-icon { display: grid; place-items: center; }
    .mp-card-img.is-pending { animation: mp-pulse 1.6s ease-in-out infinite; }
    @keyframes mp-pulse { 50% { opacity: .55; } }
    @media (prefers-reduced-motion: reduce) { .mp-card-img.is-pending { animation: none; } }
    @media (max-width: 600px) { .mp-card-img { width: 100%; height: auto; aspect-ratio: 16 / 9; } }
    .mp-hero { position: relative; overflow: hidden; display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-bottom: 22px; padding: 24px 28px; border-radius: 16px; border: 1px solid rgba(56,189,248,.2);
      background: radial-gradient(520px 220px at 88% 60%, rgba(37,99,235,.35), transparent 70%), linear-gradient(110deg, #0a1122 0%, #0c1a3a 55%, #0b2552 100%); box-shadow: 0 18px 40px -22px rgba(37,99,235,.7); }
    .mp-hero-txt { min-width: 0; }
    .mp .mp-hero h1 { margin: 0 0 8px; font-size: 34px; font-weight: 800; line-height: 1.1; letter-spacing: -.5px; color: #fff !important; }
    .mp-hero h1 em { font-style: normal; color: #fb923c; }
    .mp-hero-tag { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 0; margin-bottom: 8px; font-size: 14px; font-weight: 600; color: #7dd3fc; }
    .mp-hero-tag span { display: inline-flex; align-items: center; }
    .mp-hero-tag i { width: 5px; height: 5px; margin: 0 10px; border-radius: 50%; background: #fb923c; }
    .mp .mp-hero p { margin: 0; font-size: 14px; color: #a9b6c9; }
    .mp-hero-stats { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    .mp-hero-stats span { padding: 4px 11px; border-radius: 999px; border: 1px solid rgba(148,163,184,.2); background: rgba(15,23,42,.6); font-size: 12px; color: #cbd5e1; }
    .mp-hero-stats b { margin-right: 3px; color: #fff; }
    .mp-hero-art { display: block; flex-shrink: 0; width: 360px; height: 150px; }
    @media (max-width: 1000px) { .mp-hero-art { display: none; } }
    @media (max-width: 600px) { .mp-hero { padding: 18px; } .mp .mp-hero h1 { font-size: 24px; } }
    .mp-empty { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; padding: 48px 20px; color: ${GRAY}; font-size: .85rem; background: #fff; border: 1px dashed ${BORDER}; border-radius: 14px; }
    .mp-cards { display: flex; flex-direction: column; gap: 12px; }
    .mp-card { display: flex; align-items: center; gap: 18px; background: #fff; border: 1px solid ${BORDER}; border-radius: 14px; padding: 16px 20px; cursor: pointer; box-shadow: 0 1px 3px rgba(15,23,42,.04); transition: box-shadow .15s, border-color .15s; }
    .mp-card:hover { border-color: #fed7aa; box-shadow: 0 6px 18px rgba(249,115,22,.08); }
    .mp-card-ico { width: 56px; height: 56px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; }
    .mp-card-main { flex: 1 1 0; min-width: 0; }
    .mp-card-title { font-weight: 700; font-size: .98rem; margin-bottom: 6px; color: ${TEXT}; }
    .mp-card-sum { font-size: .8rem; color: ${GRAY}; margin-top: 7px; line-height: 1.5; max-width: 560px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-line; }
    .mp-card-prog { font-size: .72rem; color: #b45309; margin-top: 5px; font-weight: 600; }
    .mp-card-due, .mp-card-score { box-sizing: border-box; flex: 0 0 180px; min-width: 0; align-self: stretch; display: flex; justify-content: flex-start; align-items: center; gap: 10px; color: ${GRAY}; padding: 0 20px; border-left: 1px solid ${BORDER}; }
    .mp-card-score > div { flex: 1; min-width: 0; }
    .mp-score-v { color: #0f172a; font-size: 1rem; font-weight: 800; }
    .mp-score-row { display: flex; align-items: center; gap: 8px; margin-top: 1px; }
    .mp-grade { font-size: .66rem; font-weight: 700; padding: 1px 8px; border-radius: 999px; border: 1px solid; white-space: nowrap; }
    .mp-score-bar { height: 4px; border-radius: 99px; background: #eef2f7; margin-top: 6px; overflow: hidden; max-width: 120px; }
    .mp-score-bar i { display: block; height: 100%; border-radius: 99px; }
    .mp-score-v span { color: ${GRAY}; font-size: .74rem; font-weight: 600; }
    .mp-score-none { color: #94a3b8; font-weight: 600; }
    .mp-due-l { font-size: .7rem; color: ${GRAY}; }
    .mp-due-v { font-size: .84rem; font-weight: 700; }
    .mp-cert-btn { margin-top: 2px; white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; border: 1px solid #fed7aa; background: #fff7ed; color: #c2410c; font-size: .8rem; font-weight: 700;
      border-radius: 8px; padding: 4px 11px; cursor: pointer; transition: background .12s, border-color .12s; }
    .mp-cert-btn:hover { background: #ffedd5; border-color: #fb923c; }
    .mp-cert-acts { display: flex; gap: 6px; }
    .mp-cert-acts .mp-cert-btn { flex: 1; justify-content: center; margin-top: 0; padding: 6px 8px; }
    .mp-cert-note { display: flex; align-items: center; justify-content: center; gap: 5px; font-size: .72rem; font-weight: 600; color: #94a3b8; }
    .mp-cert-btn.is-solid { background: #f26b00; border-color: #f26b00; color: #fff; }
    .mp-cert-btn.is-solid:hover { background: #dc5f00; border-color: #dc5f00; }
    .mp-cert-btn:disabled { opacity: .7; cursor: wait; }
    @keyframes mpSpin { to { transform: rotate(360deg); } }
    .mp-spin { animation: mpSpin .8s linear infinite; }
    .mp-card-act { box-sizing: border-box; flex: 0 0 240px; align-self: stretch; display: flex; flex-direction: column; align-items: stretch; justify-content: center; gap: 8px; padding-left: 20px; border-left: 1px solid ${BORDER}; }
    .mp-card-act .mp-btn { width: 100%; justify-content: center; }
    .mp-marks { font-size: 1.15rem; font-weight: 800; color: #15803d; }
    .mp-marks span { font-size: .75rem; color: ${GRAY}; font-weight: 600; }
    .mp-chips { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .mp-chip { font-size: .7rem; font-weight: 700; padding: 3px 10px; border-radius: 6px; background: #fff7ed; color: #c2410c; }
    .mp-chip-tech { background: #eff6ff; color: #1d4ed8; }
    .mp-chip-solid { background: ${ORANGE}; color: #fff; }
    .mp-pill { display: inline-flex; align-items: center; gap: 4px; font-size: .7rem; font-weight: 700; padding: 3px 10px; border-radius: 999px; }
    .mp-pill-lg { font-size: .78rem; padding: 6px 14px; border-radius: 8px; justify-content: center; }
    .mp-btn { display: inline-flex; align-items: center; gap: 6px; border: 1px solid ${ORANGE}; background: ${ORANGE}; color: #fff; font-weight: 700; font-size: .82rem; padding: 9px 16px; border-radius: 9px; cursor: pointer; white-space: nowrap; transition: background .12s; }
    .mp-btn:hover:not(:disabled) { background: #ea580c; border-color: #ea580c; }
    .mp-btn:disabled { opacity: .5; cursor: not-allowed; }
    .mp-btn-ghost { background: #fff; color: #c2410c; border-color: #fdba74; }
    .mp-btn-ghost:hover:not(:disabled) { background: #fff7ed; border-color: ${ORANGE}; }
    .mp-btn-sm { padding: 6px 12px; font-size: .76rem; }
    .mp-head { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 14px; flex-wrap: wrap; background: #fff; border-bottom: 1px solid ${BORDER}; padding: 10px 16px; margin: -12px -8px 24px; box-shadow: 0 2px 8px rgba(15,23,42,.06); }
    .mp-head-main { flex: 1 1 220px; min-width: 0; align-self: stretch; display: flex; flex-direction: column; justify-content: center; padding-right: 18px; border-right: 1px solid ${BORDER}; }
    .mp-head-main .mp-chips { flex-wrap: nowrap; overflow: hidden; }
    .mp-head-main .mp-chip { font-size: .66rem; padding: 2px 8px; white-space: nowrap; }
    .mp-head .mp-tabs { flex: 0 1 auto; margin: 0; }
    .mp-head-progress { flex: 0 0 190px; display: flex; flex-direction: column; gap: 5px; }
    .mp-prog-row { display: flex; justify-content: space-between; align-items: center; width: 100%; font-size: .78rem; color: #334155; }
    .mp-prog-row .mp-pill { font-size: .66rem; padding: 2px 8px; }
    .mp-head-btns { display: flex; gap: 8px; align-items: center; flex-shrink: 0; }
    .mp-hbtn { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 14px; border: 1px solid ${BORDER}; border-radius: 9px; background: #fff; color: #334155; font-size: .8rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
    .mp-hbtn:hover:not(:disabled) { border-color: #c4b5fd; color: #5b21b6; }
    .mp-hbtn:disabled { opacity: .6; cursor: not-allowed; }
    .mp-hbtn-primary { background: #6d28d9; border-color: #6d28d9; color: #fff; box-shadow: 0 4px 12px rgba(109,40,217,.25); }
    .mp-hbtn-primary:hover:not(:disabled) { background: #5b21b6; color: #fff; }
    .mp-hbtn-done { color: #15803d; background: #f0fdf4; border-color: #bbf7d0; cursor: default; }
    .mp-chip-violet { background: #f5f3ff; color: #6d28d9; }
    .mp-chip-green { background: #f0fdf4; color: #15803d; }
    .mp-btn-violet { background: #6d28d9; border-color: #6d28d9; }
    .mp-btn-violet:hover:not(:disabled) { background: #5b21b6 !important; border-color: #5b21b6 !important; }
    .mp-ws-cta { border-color: #ddd6fe; background: linear-gradient(180deg, #faf5ff, #fff); }
    .mp-head-ico { width: 42px; height: 42px; border-radius: 11px; background: linear-gradient(135deg,#eef2ff,#e0e7ff); color: #4f46e5; display: grid; place-items: center; flex-shrink: 0; }
    .mp-head-title { font-size: 1.02rem; font-weight: 800; margin: 0 0 4px; color: ${TEXT}; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mp-head-side { display: flex; flex-direction: column; gap: 8px; align-items: stretch; }
    .mp-due-box { display: flex; align-items: center; gap: 10px; border: 1px solid #fed7aa; background: #fff7ed; border-radius: 10px; padding: 8px 14px; color: #c2410c; }
    .mp-tabs { display: flex; gap: 2px; padding: 4px; background: #f8fafc; border: 1px solid ${BORDER}; border-radius: 11px; max-width: 100%; overflow-x: auto; }
    .mp-tab { display: inline-flex; align-items: center; gap: 7px; border: none; background: none; padding: 7px 14px; font-size: .82rem; font-weight: 600; color: ${GRAY}; border-radius: 9px; cursor: pointer; white-space: nowrap; }
    .mp-tab:hover { color: ${TEXT}; background: #fff; }
    .mp-tab.is-on { background: #6d28d9; color: #fff; }
    .mp-flash { display: flex; align-items: center; gap: 8px; font-size: .82rem; font-weight: 600; border: 1px solid; border-radius: 10px; padding: 9px 14px; margin-bottom: 14px; }
    .mp-grid { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(280px, 1fr); gap: 16px; align-items: start; }
    .mp-col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
    @media (max-width: 960px) { .mp-grid { grid-template-columns: 1fr; } .mp-card { flex-wrap: wrap; } .mp-card-main { flex: 1 1 100%; } .mp-card-due { margin-left: 74px; } .mp-card-due, .mp-card-score, .mp-card-act { flex: 1 1 auto; border-left: 0; padding: 0; } .mp-card-act .mp-btn { width: auto; } }
    .mp-box { background: #fff; border: 1px solid ${BORDER}; border-radius: 14px; padding: 18px 20px; }
    .mp-box-h { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1rem; margin-bottom: 10px; }
    .mp-text { font-size: .86rem; color: #334155; line-height: 1.65; white-space: pre-wrap; }
    .mp-rich { font-size: .86rem; color: #334155; line-height: 1.65; overflow-wrap: anywhere; }
    .mp-rich > :first-child { margin-top: 0; }
    .mp-rich > :last-child { margin-bottom: 0; }
    .mp-rich p { margin: 0 0 .6em; }
    .mp-rich h2 { font-size: 1rem; font-weight: 800; margin: .9em 0 .4em; color: ${TEXT}; }
    .mp-rich h3 { font-size: .92rem; font-weight: 700; margin: .8em 0 .35em; color: ${TEXT}; }
    .mp-rich ul, .mp-rich ol { margin: 0 0 .6em; padding-left: 1.4em; }
    .mp-rich li { padding: 2px 0; }
    .mp-rich li[data-list="bullet"] { list-style: disc; }
    .mp-rich a { color: #c2410c; text-decoration: underline; }
    .mp-rich pre, .mp-rich .ql-code-block-container { background: #0f172a; color: #e2e8f0; border-radius: 8px; padding: 10px 12px; font-size: .8rem; overflow-x: auto; white-space: pre; }
    .mp-rich-req ul, .mp-rich-req ol:has(li[data-list="bullet"]) { list-style: none; padding-left: 0; }
    .mp-rich-req ul > li, .mp-rich-req li[data-list="bullet"] { list-style: none; position: relative; padding: 4px 0 4px 26px; }
    .mp-rich-req ul > li::before, .mp-rich-req li[data-list="bullet"]::before { content: '✓'; position: absolute; left: 4px; top: 4px; color: ${ORANGE}; font-weight: 800; }
    .mp-muted { font-size: .8rem; color: ${GRAY}; }
    .mp-checks, .mp-bullets, .mp-flow, .mp-ready-list { list-style: none; margin: 0; padding: 0; }
    .mp-checks li { display: flex; gap: 9px; align-items: flex-start; font-size: .85rem; color: #334155; padding: 4px 0; line-height: 1.5; }
    .mp-checks svg { color: ${ORANGE}; flex-shrink: 0; margin-top: 3px; }
    .mp-bullets li { position: relative; padding: 4px 0 4px 16px; font-size: .85rem; color: #334155; line-height: 1.5; }
    .mp-bullets li::before { content: ''; position: absolute; left: 2px; top: 12px; width: 6px; height: 6px; border-radius: 2px; background: ${ORANGE}; }
    .mp-bullets span { color: ${GRAY}; }
    .mp-bullets em { color: #94a3b8; font-size: .78rem; }
    .mp-flow li { position: relative; display: flex; align-items: center; gap: 14px; padding: 9px 0; font-size: .88rem; color: #334155; }
    .mp-flow li span { width: 28px; height: 28px; border-radius: 50%; background: ${ORANGE}; color: #fff; display: grid; place-items: center; font-size: .78rem; font-weight: 800; flex-shrink: 0; position: relative; z-index: 1; }
    .mp-flow li:not(:last-child)::after { content: ''; position: absolute; left: 13px; top: 36px; height: calc(100% - 26px); width: 2px; background: #fed7aa; }
    .mp-result { border-color: #bbf7d0; background: linear-gradient(180deg,#f0fdf4,#fff); }
    .mp-result-row { display: flex; gap: 18px; align-items: center; }
    .mp-result-marks { font-size: 2rem; font-weight: 800; color: #15803d; line-height: 1; }
    .mp-result-marks span { font-size: .95rem; color: ${GRAY}; }
    .mp-result-fb { font-size: .88rem; color: #334155; line-height: 1.55; font-style: italic; }
    .mp-secs { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; margin-top: 16px; padding-top: 14px; border-top: 1px dashed #bbf7d0; }
    .mp-sec { background: #fff; border: 1px solid ${BORDER}; border-radius: 10px; padding: 10px 12px; }
    .mp-sec-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 6px; font-size: .8rem; font-weight: 700; color: ${TEXT}; }
    .mp-sec-top b { font-size: .95rem; color: #15803d; } .mp-sec-top small { color: ${GRAY}; font-weight: 600; font-size: .72rem; }
    .mp-sec-remark { font-size: .76rem; color: #475569; margin-top: 7px; line-height: 1.45; }
    .mp-files { display: flex; flex-direction: column; gap: 10px; }
    .mp-file { display: flex; align-items: center; gap: 14px; border: 1px solid ${BORDER}; border-radius: 12px; padding: 12px 14px; }
    .mp-file-ico { width: 42px; height: 42px; border-radius: 10px; background: #fff7ed; color: ${ORANGE}; display: grid; place-items: center; flex-shrink: 0; }
    .mp-file-main { flex: 1; min-width: 0; }
    .mp-file-label { font-weight: 700; font-size: .88rem; }
    .mp-req { color: #dc2626; margin-left: 3px; }
    .mp-file-hint { font-size: .74rem; color: ${GRAY}; margin-top: 2px; line-height: 1.4; }
    .mp-file-slot { display: flex; align-items: center; gap: 8px; width: 290px; flex-shrink: 0; justify-content: flex-end; }
    .mp-file-name { flex: 1; min-width: 0; font-size: .78rem; font-weight: 600; }
    .mp-file-name div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mp-file-name span { font-size: .7rem; color: ${GRAY}; font-weight: 500; }
    .mp-icon-btn { width: 32px; height: 32px; border-radius: 8px; border: 1px solid ${BORDER}; background: #fff; color: #475569; display: grid; place-items: center; cursor: pointer; flex-shrink: 0; }
    .mp-icon-btn:hover { background: #f8fafc; color: ${TEXT}; }
    .mp-del { color: #dc2626; }
    .mp-del:hover { background: #fef2f2; color: #b91c1c; }
    .mp-up { display: flex; align-items: center; gap: 8px; font-size: .74rem; font-weight: 700; color: ${ORANGE}; }
    .mp-actions { display: flex; justify-content: flex-end; gap: 10px; border-top: 1px solid ${BORDER}; padding-top: 16px; margin-top: 16px; }
    .mp-ready { display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .mp-ready-ico { width: 72px; height: 72px; border-radius: 50%; display: grid; place-items: center; margin-bottom: 4px; }
    .mp-ready-h { font-size: 1.05rem; font-weight: 800; }
    .mp-ready-list { align-self: stretch; margin-top: 8px; border-top: 1px solid ${BORDER}; padding-top: 10px; }
    .mp-ready-list li { display: flex; align-items: center; gap: 9px; font-size: .84rem; color: ${GRAY}; padding: 5px 4px; }
    .mp-ready-list li.is-done { color: ${TEXT}; }
    .mp-ready-list li.is-done svg { color: #16a34a; }
    .mp-dot { width: 15px; height: 15px; border-radius: 50%; border: 2px solid #cbd5e1; flex-shrink: 0; }
    .mp-tab-chat.is-chat { background: #ede9fe; color: #5b21b6; }
    .mp-chatbox { position: fixed; right: 20px; bottom: 20px; z-index: 1075; width: min(380px, calc(100vw - 24px)); height: min(540px, calc(100vh - 110px)); display: flex; flex-direction: column; overflow: hidden; background: #fff; border: 1px solid ${BORDER}; border-radius: 16px; box-shadow: 0 18px 50px rgba(15,23,42,.22); animation: mpChatIn .18s ease-out; }
    @keyframes mpChatIn { from { opacity: 0; transform: translateY(14px) scale(.98) } to { opacity: 1; transform: none } }
    .mp-chatbox-h { display: flex; align-items: center; gap: 10px; padding: 12px 12px 12px 14px; background: linear-gradient(135deg, #6d28d9, #7c3aed); color: #fff; flex-shrink: 0; }
    .mp-chatbox-ico { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; background: rgba(255,255,255,.18); flex-shrink: 0; }
    .mp-chatbox-title { font-size: .88rem; font-weight: 800; }
    .mp-chatbox-sub { font-size: .7rem; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mp-chatbox-x { width: 30px; height: 30px; border-radius: 8px; border: 0; background: rgba(255,255,255,.14); color: #fff; display: grid; place-items: center; cursor: pointer; flex-shrink: 0; }
    .mp-chatbox-x:hover { background: rgba(255,255,255,.28); }
    .mp-thread { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 14px; display: flex; flex-direction: column; gap: 10px; background: #f8fafc; scrollbar-width: thin; }
    .mp-chat-empty { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 8px; color: ${GRAY}; font-size: .82rem; text-align: center; padding: 0 24px; }
    .mp-msg { max-width: 82%; align-self: flex-start; }
    .mp-msg.is-me { align-self: flex-end; text-align: right; }
    .mp-msg-meta { font-size: .66rem; color: #94a3b8; margin-bottom: 3px; }
    .mp-msg-text { display: inline-block; text-align: left; font-size: .83rem; line-height: 1.5; padding: 8px 12px; border-radius: 12px 12px 12px 4px; background: #fff; border: 1px solid ${BORDER}; color: ${TEXT}; white-space: pre-wrap; overflow-wrap: anywhere; }
    .mp-msg.is-me .mp-msg-text { background: #6d28d9; border-color: #6d28d9; color: #fff; border-radius: 12px 12px 4px 12px; }
    .mp-compose { display: flex; gap: 8px; align-items: flex-end; border-top: 1px solid ${BORDER}; padding: 10px 12px; background: #fff; flex-shrink: 0; }
    .mp-compose textarea { flex: 1; resize: none; max-height: 110px; border: 1px solid ${BORDER}; border-radius: 10px; padding: 8px 12px; font-size: .84rem; outline: none; font-family: inherit; background: #fff !important; color: ${TEXT} !important; box-shadow: none; }
    .mp-send { width: 38px; height: 38px; flex-shrink: 0; border: 0; border-radius: 10px; background: #6d28d9; color: #fff; display: grid; place-items: center; cursor: pointer; }
    .mp-send:disabled { opacity: .45; cursor: not-allowed; }
    .mp-compose textarea::placeholder { color: #94a3b8; }
    .mp-compose textarea:focus { border-color: #c4b5fd; box-shadow: 0 0 0 3px rgba(124,58,237,.12); }
    .mp-modal { position: fixed; inset: 0; background: rgba(15,23,42,.45); display: grid; place-items: center; z-index: 1080; }
    .mp-ov { position: fixed; inset: 0; z-index: 1070; background: #f1f5f9; display: flex; animation: mpFade .15s ease-out; }
    .mp-ov-box { background: #f8fafc; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 30px 80px rgba(15,23,42,.35); animation: mpPop .18s ease-out; }
    .mp-ov-x { width: 34px; height: 34px; border-radius: 10px; border: 1px solid ${BORDER}; background: #fff; color: ${GRAY}; display: grid; place-items: center; cursor: pointer; }
    .mp-ov-x:hover { color: #dc2626; border-color: #fecaca; background: #fef2f2; }
    .mp-ov-body { flex: 1; overflow-y: auto; padding: 12px 8px 12px; }
    .mp-ov-body { scrollbar-width: thin; scrollbar-color: #cbd5e1 transparent; }
    .mp-ov-body::-webkit-scrollbar { width: 8px; height: 8px; }
    .mp-ov-body::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 8px; border: 2px solid transparent; background-clip: content-box; }
    .mp-ov-body::-webkit-scrollbar-button { display: none; }
    @media (max-width: 1280px) { .mp-stepper.is-head { order: 10; flex-basis: 100%; border-right: 0; padding-right: 4px; } }
    @keyframes mpFade { from { opacity: 0 } to { opacity: 1 } }
    @keyframes mpPop { from { opacity: 0; transform: translateY(10px) scale(.99) } to { opacity: 1; transform: none } }
    @media (max-width: 640px) { .mp-ov { padding: 0 } .mp-ov-box { height: 100%; border-radius: 0 } .mp-ov-body { padding: 12px 8px } }
    .mp-modal-box { background: #fff; border-radius: 14px; padding: 22px 24px; width: min(440px, 92vw); box-shadow: 0 20px 50px rgba(0,0,0,.2); }
    .mp-tpl-link { display: inline-flex; align-items: center; gap: 5px; margin-top: 6px; padding: 0; border: none; background: none; color: ${ORANGE}; font-size: .74rem; font-weight: 700; cursor: pointer; text-decoration: none; }
    .mp-tpl-link:hover { color: #c2410c; text-decoration: underline; }
    .mp-modal-box.mp-tpl { width: min(820px, 94vw); max-height: 88vh; padding: 0; display: flex; flex-direction: column; overflow: hidden; color: ${TEXT}; }
    .mp-tpl-head { display: flex; justify-content: space-between; gap: 16px; padding: 18px 22px 14px; border-bottom: 1px solid ${BORDER}; }
    .mp-tpl-kicker { font-size: .68rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: ${ORANGE}; }
    .mp-tpl-title { font-size: 1.15rem; font-weight: 800; margin-top: 2px; color: ${TEXT}; }
    .mp-tpl-purpose { font-size: .8rem; color: ${GRAY}; margin-top: 3px; }
    .mp-tpl-body { flex: 1; overflow-y: auto; padding: 16px 22px 8px; background: #f8fafc; }
    .mp-tpl-sec { background: #fff; border: 1px solid ${BORDER}; border-radius: 12px; padding: 12px 16px; margin-bottom: 10px; }
    .mp-tpl-sec h4 { font-size: .9rem; font-weight: 800; margin: 0 0 6px; color: ${TEXT}; }
    .mp-tpl-sec ul { margin: 4px 0 2px; padding-left: 20px; font-size: .8rem; line-height: 1.6; color: #334155; }
    .mp-tpl-note { font-size: .78rem; font-style: italic; color: ${GRAY}; margin: 0 0 6px; line-height: 1.5; }
    .mp-tpl-sec pre { background: #0f172a; color: #e2e8f0; border-radius: 8px; padding: 10px 12px; font-size: .72rem; line-height: 1.5; margin: 6px 0 2px; overflow-x: auto; }
    .mp-tpl-table { width: 100%; border-collapse: collapse; font-size: .74rem; margin: 6px 0 4px; }
    .mp-tpl-table th, .mp-tpl-table td { border: 1px solid ${BORDER}; padding: 6px 8px; height: 30px; text-align: left; vertical-align: top; color: #334155; }
    .mp-tpl-table th { background: #fff7ed; font-weight: 700; color: ${TEXT}; }
    .mp-tpl-cover { margin: 0 0 10px; background: #fff; }
    .mp-tpl-cover th { width: 34%; }
    .mp-tpl-blank { color: #cbd5e1; }
    .mp-tpl-foot { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 22px; border-top: 1px solid ${BORDER}; flex-wrap: wrap; }
    .mp-tpl-tip { display: flex; align-items: flex-start; gap: 7px; font-size: .76rem; color: #92400e; flex: 1; min-width: 220px; line-height: 1.45; }
    .mp-tpl-tip svg { flex-shrink: 0; color: #f59e0b; margin-top: 1px; }
  `}</style>
)

export default StudentMiniProjects
