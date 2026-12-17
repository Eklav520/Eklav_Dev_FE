import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import {
  FaArrowLeft, FaArrowRight, FaChevronLeft, FaChevronRight, FaCheckCircle, FaClipboardCheck, FaCommentDots, FaDownload,
  FaExclamationCircle, FaExternalLinkAlt, FaFileAlt, FaFilePdf, FaFileWord, FaFolderOpen, FaInfoCircle, FaLayerGroup,
  FaPaperPlane, FaSpinner, FaTimes, FaCalendarAlt, FaPaperclip, FaStar, FaUsers, FaHourglassHalf, FaCode, FaEye, FaPencilAlt, FaCheck, FaRobot,
} from 'react-icons/fa'
import { AdminSelect, EmptyState, SearchInput, TableFooter, initialsOf } from '@/components/admin-ui'
import { openMiniProjectReport } from '@/app/student/college-labs/components/miniProjectReport'
import { openMiniProjectRecord } from '@/app/student/college-labs/components/miniProjectRecord'
import { useAuthContext } from '@/context/useAuthContext'
import { FaPrint } from 'react-icons/fa'
import MiniProjectWorkspace from '@/app/student/college-labs/components/MiniProjectWorkspace'
import MiniProjectPracticeSummary, { type PracticeSummary } from './MiniProjectPracticeSummary'
import {
  type Api, type Deliverable, type Project, type RosterRow, type SubDetail,
  STATUS_BADGE, bandOf, fmtDate, fmtSize, sectionMaxOf,
} from './miniProjectAdminShared'

/* Review one project's submissions: pick a student, look at each section (with file previews and
   the student's online workspace), mark it on the scorecard and talk to the student. */

/** Short tab names for the usual deliverables; anything else keeps the faculty's label. */
const TAB_NAMES: Record<string, string> = { document: 'Document', source: 'Code', blueprint: 'Blueprint', output: 'Output', conclusion: 'Conclusion' }
const tabLabel = (d: Deliverable) => TAB_NAMES[d.key] || d.label
const previewKind = (name: string) => {
  const ext = (name.split('.').pop() || '').toLowerCase()
  if (ext === 'pdf') return 'pdf'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext)) return 'image'
  if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video'
  if (['zip', 'rar', '7z'].includes(ext)) return 'zip'
  return 'other'
}
const isLate = (submittedAt: string | null, due: string | null) =>
  !!(submittedAt && due && new Date(submittedAt).getTime() > new Date(due).setHours(23, 59, 59, 999))

const MiniProjectReview = ({ project, api, onBack, initialSubId, backLabel = 'Back' }: {
  project: Project; api: Api; onBack: () => void; initialSubId?: string; backLabel?: string
}) => {
  const sectionMax = useMemo(() => sectionMaxOf(project.deliverables, project.maxMarks), [project])
  const [rows, setRows] = useState<RosterRow[] | null>(null)
  // the student list first; a student's work after View
  const [mode, setMode] = useState<'list' | 'student'>(initialSubId ? 'student' : 'list')
  const [error, setError] = useState('')
  const [selId, setSelId] = useState<string | null>(null)
  const [detail, setDetail] = useState<SubDetail | null>(null)
  const [practice, setPractice] = useState<PracticeSummary | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [secMarks, setSecMarks] = useState<Record<string, string>>({})
  const [secRemarks, setSecRemarks] = useState<Record<string, string>>({})
  const [feedback, setFeedback] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState('')
  const [dirty, setDirty] = useState(false)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  // section shown: a deliverable key or 'discussion'
  const [view, setView] = useState<string>(() => project.deliverables[0]?.key || 'discussion')
  const [chatOpen, setChatOpen] = useState(false)
  const [gradeFor, setGradeFor] = useState<string | null>(null)   // section whose marks panel is open
  const threadRef = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = threadRef.current; if (el) el.scrollTop = el.scrollHeight }, [detail?._id, detail?.messages.length, chatOpen])

  const loadRows = () => api(`/${project._id}/submissions`).then(j => setRows(j.data || [])).catch(e => { setError(e.message); setRows([]) })
  useEffect(() => { loadRows() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const open = (id: string) => {
    if (dirty && !window.confirm('You have unsaved marks for this student. Leave without saving?')) return
    setMode('student'); setSelId(id); setDetail(null); setPractice(null); setSaved(''); setDirty(false); setLoadingDetail(true)
    setView(v => (v === 'discussion' || v === 'evaluation' ? project.deliverables[0]?.key || v : v))
    api(`/submissions/${id}`)
      .then(j => {
        const sub: SubDetail = j.submission
        setDetail(sub); setPractice(j.practice || null); setFeedback(sub.feedback || '')
        const sc = Object.fromEntries((sub.sectionScores || []).map(x => [x.deliverable, x]))
        setSecMarks(Object.fromEntries(project.deliverables.map(d => [d.key, sc[d.key] ? String(sc[d.key].marks) : ''])))
        setSecRemarks(Object.fromEntries(project.deliverables.map(d => [d.key, sc[d.key]?.remark || ''])))
      })
      .catch(e => setError(e.message))
      .finally(() => setLoadingDetail(false))
  }
  useEffect(() => {
    if (!selId && initialSubId && rows?.some(r => r._id === initialSubId)) open(initialSubId)
    else if (!selId && rows && initialSubId) setMode('list')
  }, [rows]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (mode !== 'student') return
    const onKey = (e: KeyboardEvent) => { if (e.key !== 'Escape' || document.querySelector('.ws.is-full')) return
      if (document.querySelector('.mpr-drawer')) setGradeFor(null)
      else if (document.querySelector('.mpr-chatbox')) setChatOpen(false)
      else backToListRef.current() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [mode])
  const backToListRef = useRef(() => {})
  const backToList = () => {
    if (dirty && !window.confirm('You have unsaved marks for this student. Leave without saving?')) return
    setMode('list'); setSelId(null); setDetail(null); setDirty(false); setChatOpen(false); setGradeFor(null); loadRows()
  }
  backToListRef.current = backToList

  const patchRow = (d: SubDetail) => setRows(rs => (rs ?? []).map(r => (r._id === d._id
    ? { ...r, status: d.status, marks: d.marks, messageCount: d.messages.length, awaitingReply: d.messages.length > 0 && d.messages[d.messages.length - 1].fromRole === 'student' }
    : r)))

  const secOk = (k: string) => { const v = secMarks[k]; const n = Number(v); return v !== '' && v != null && Number.isFinite(n) && n >= 0 && n <= (sectionMax[k] || 0) }
  const marksOk = project.deliverables.every(d => secOk(d.key))
  const marked = project.deliverables.filter(d => secOk(d.key)).length
  const secTotal = Math.round(project.deliverables.reduce((a, d) => a + (Number(secMarks[d.key]) || 0), 0) * 10) / 10
  const totalPct = Math.round((secTotal / (project.maxMarks || 100)) * 100)

  const evaluate = async () => {
    if (!detail) return
    setSaving(true); setSaved('')
    try {
      const sections = project.deliverables.map(d => ({ deliverable: d.key, marks: Number(secMarks[d.key]), remark: secRemarks[d.key] || '' }))
      const j = await api(`/submissions/${detail._id}/evaluate`, { method: 'PUT', body: JSON.stringify({ sections, feedback }) })
      setDetail(j.submission); patchRow(j.submission); setDirty(false); setSaved('Saved. The student can see the evaluation now.')
    } catch (e: any) { setError(e.message) } finally { setSaving(false) }
  }
  const send = async () => {
    if (!detail || !reply.trim()) return
    setSending(true)
    try {
      const j = await api(`/submissions/${detail._id}/messages`, { method: 'POST', body: JSON.stringify({ text: reply.trim() }) })
      setDetail(j.submission); patchRow(j.submission); setReply('')
    } catch (e: any) { setError(e.message) } finally { setSending(false) }
  }
  const report = () => detail && openMiniProjectReport({ project, submission: detail })

  const order = (rows ?? []).filter((r): r is RosterRow & { _id: string } => !!r._id)   // students who have opened the project
  const pos = order.findIndex(r => r._id === selId)
  const go = (step: number) => { const r = order[pos + step]; if (r) open(r._id) }
  const current = order[pos]
  const isUploaded = (k: string) => !!detail && (detail.files.some(x => x.deliverable === k) || (k === 'source' && !!current?.hasCode))
  const toGrade = (rows ?? []).filter(r => r.status === 'submitted').length
  const nextToGrade = order.find((r, i) => i !== pos && r.status === 'submitted')
  const setMark = (k: string, v: string) => { setSaved(''); setDirty(true); setSecMarks(m => ({ ...m, [k]: v })) }
  const setRemark = (k: string, v: string) => { setSaved(''); setDirty(true); setSecRemarks(r => ({ ...r, [k]: v })) }
  const graded = detail ? detail.status !== 'draft' : false
  const band = bandOf(graded && marked ? totalPct : null)

  const studentOptions = order.map(r => ({
    value: r._id,
    label: `${r.studentName || r.studentEmail} · ${r.status === 'evaluated' ? `${r.marks}/${project.maxMarks}` : STATUS_BADGE[r.status][1]}`,
  }))

  return (
    <div className="mpr">
      {error && <div className="aui-alert"><FaExclamationCircle /> <span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}

      {/* project bar */}
      <div className="mpr-bar">
        <button type="button" className="aui-btn aui-btn-sm" onClick={onBack}><FaArrowLeft size={10} /> {backLabel}</button>
        <div className="mpr-bar-title">
          <h3>{project.title}</h3>
          <p>
            <span className="aui-badge aui-badge-blue">{project.branch} {project.year}</span>
            {project.technology && <span>{project.technology}</span>}
            <span><FaCalendarAlt size={10} /> Due {project.dueDate ? fmtDate(project.dueDate) : '—'}</span>
            <span>{project.maxMarks} marks</span>
            {rows && <span>{rows.length} student{rows.length === 1 ? '' : 's'} · <b className="mpr-amber">{toGrade} to grade</b></span>}
          </p>
        </div>
      </div>

      {rows === null
        ? <div className="aui-card"><div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div></div>
        : <StudentRoster project={project} rows={rows} onView={open} />}

      {/* one student's work, in a modal over the list */}
      {mode === 'student' && createPortal(
        <div className="mpr-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) backToList() }}>
          <div className="mpr-modal" role="dialog" aria-modal="true" aria-label={`${detail?.studentName || 'Student'} · ${project.title}`}>
            <div className="mpr-modal-h">
              <div className="mpr-modal-l">
                <h3 title={project.title}>{project.title}</h3>
                {detail && (
                  <button type="button" className={`mpr-icon-btn${chatOpen ? ' is-on' : ''}`} title="Discussion" aria-label="Discussion" aria-expanded={chatOpen} onClick={() => setChatOpen(o => !o)}>
                    <FaCommentDots size={15} />
                    {detail.messages.length > 0 && <span className={`mpr-icon-badge${detail.messages[detail.messages.length - 1].fromRole === 'student' ? ' is-new' : ''}`}>{detail.messages.length}</span>}
                  </button>
                )}
              </div>
              <div className="mpr-modal-r">
                {detail && (
                  <div className="mpr-modal-who">
                    <span className="aui-avatar">{initialsOf(detail.studentName || detail.studentEmail || '?')}</span>
                    <strong>{detail.studentName || detail.studentEmail}</strong>
                    <span className={STATUS_BADGE[detail.status][0]}>{detail.status === 'submitted' ? 'Awaiting evaluation' : STATUS_BADGE[detail.status][1]}</span>
                  </div>
                )}
                <button type="button" className="mpr-close" onClick={backToList} aria-label="Close" title="Close (Esc)"><FaTimes size={14} /></button>
              </div>
            </div>
            <div className="mpr-modal-b">
            {loadingDetail || !detail ? (
              <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading the submission…</div>
            ) : (
          <div className="mpr-main">
            <div className="mpr-stepbar">
              <ol className="mpr-stepper">
                {project.deliverables.map((d, i) => {
                  const up = isUploaded(d.key)
                  const state = graded && secOk(d.key) ? 'done' : up ? 'up' : 'miss'
                  return (
                    <li key={d.key} className={`mpr-step is-${state}${view === d.key ? ' is-on' : ''}`}>
                      <button type="button" onClick={() => setView(d.key)} aria-current={view === d.key ? 'step' : undefined}>
                        <span className="mpr-step-c">{state === 'done' ? <FaCheck size={13} /> : state === 'up' && view !== d.key ? <FaCheck size={12} /> : i + 1}</span>
                        <span className="mpr-step-t">
                          <b>{tabLabel(d)}</b>
                          <small>{state === 'done' ? `${secMarks[d.key]} / ${sectionMax[d.key]} marks` : up ? (d.key === 'source' && !detail.files.some(x => x.deliverable === d.key) ? 'Code in workspace' : 'Uploaded') : 'Not uploaded'}</small>
                        </span>
                      </button>
                    </li>
                  )
                })}
                <li className={`mpr-step is-${practice && (practice.review || practice.viva.length || practice.tests) ? 'up' : 'miss'}${view === 'practice' ? ' is-on' : ''}`}>
                  <button type="button" onClick={() => setView('practice')} aria-current={view === 'practice' ? 'step' : undefined}>
                    <span className="mpr-step-c"><FaRobot size={13} /></span>
                    <span className="mpr-step-t">
                      <b>Practice</b>
                      <small>{practice?.review ? `AI review ${practice.review.score}/100` : practice?.viva.length ? `Viva ${Math.max(...practice.viva.map(v => v.score || 0))}/100` : 'AI review, tests, viva'}</small>
                    </span>
                  </button>
                </li>
                <li className={`mpr-step is-${detail.status === 'evaluated' ? 'done' : graded && marksOk ? 'up' : 'miss'}${view === 'evaluation' ? ' is-on' : ''}`}>
                  <button type="button" onClick={() => setView('evaluation')} aria-current={view === 'evaluation' ? 'step' : undefined}>
                    <span className="mpr-step-c">{detail.status === 'evaluated' ? <FaCheck size={13} /> : <FaClipboardCheck size={13} />}</span>
                    <span className="mpr-step-t">
                      <b>Evaluation</b>
                      <small>{detail.status === 'evaluated' ? `${detail.marks} / ${project.maxMarks} marks` : graded ? `${secTotal} / ${project.maxMarks} so far` : 'After submission'}</small>
                    </span>
                  </button>
                </li>
              </ol>
            </div>

            {project.deliverables.filter(d => d.key === view).map(d => {
              const f = detail.files.find(x => x.deliverable === d.key)
              const idx = project.deliverables.findIndex(x => x.key === d.key)
              const next = project.deliverables[idx + 1]
              const kind = f ? previewKind(f.name) : ''
              return (
                <div key={d.key} className="mpr-pane">
                  {/* one bar: section, file, actions, marks */}
                  <div className={`mpr-sbar${f ? '' : ' is-missing'}`}>
                    <span className="mpr-file-ico">{f ? <FaFileAlt /> : <FaExclamationCircle />}</span>
                    <div className="mpr-sbar-t">
                      <h4>{d.label}{d.hint && <i className="mpr-sbar-hint" title={d.hint}><FaInfoCircle size={11} /></i>}</h4>
                      {f
                        ? <p><b title={f.name}>{f.name}</b><span>{fmtSize(f.size)} · uploaded {fmtDate(f.uploadedAt, true)}</span></p>
                        : <p className="is-missing">{d.key === 'source' && current?.hasCode ? 'No ZIP uploaded. The code is in the Online Workspace below.' : 'Not uploaded yet'}</p>}
                    </div>
                    {f && (
                      <div className="mpr-sbar-act">
                        <a className="aui-btn aui-btn-sm" href={f.url} target="_blank" rel="noopener noreferrer"><FaExternalLinkAlt size={10} /> Open</a>
                        <a className="aui-btn aui-btn-sm" href={f.url} download={f.name}><FaDownload size={10} /> Download</a>
                      </div>
                    )}
                    {graded ? (
                      <button type="button" className={`mpr-grade-btn${secOk(d.key) ? ' is-done' : ''}`} onClick={() => setGradeFor(d.key)} title="Give marks and a comment">
                        <FaPencilAlt size={11} />
                        <span><b>{secOk(d.key) ? secMarks[d.key] : '—'}</b> / {sectionMax[d.key]}</span>
                        {secRemarks[d.key] && <FaCommentDots size={11} className="mpr-grade-c" title="Has a comment" />}
                      </button>
                    ) : <span className="mpr-pane-max">{sectionMax[d.key]} marks</span>}
                  </div>

                  {f && kind === 'pdf' && <iframe className="mpr-preview" src={f.url} title={`${d.label} preview`} />}
                  {f && kind === 'image' && <div className="mpr-preview mpr-preview-img"><img src={f.url} alt={d.label} /></div>}
                  {f && kind === 'video' && <video className="mpr-preview" src={f.url} controls />}
                  {f && kind === 'zip' && d.key !== 'source' && <div className="mpr-note"><FaFolderOpen /> ZIP archive. Download it to look inside.</div>}
                  {f && kind === 'other' && <div className="mpr-note"><FaFileWord /> This file type can't be previewed in the browser. Use Open or Download.</div>}

                  {d.key === 'source' && (
                    <div className="mpr-ws">
                      <div className="mpr-ws-h">
                        <span><FaLayerGroup size={11} /> Online Workspace</span>
                        <small>The code written in Open Workspace. Run or Build it to verify the output.</small>
                      </div>
                      <MiniProjectWorkspace key={detail._id} projectId={project._id} title={project.title} technology={project.technology} editable={false} api={api}
                        review={{ basePath: `/submissions/${detail._id}/workspace`, studentName: detail.studentName || 'The student' }} />
                    </div>
                  )}

                  <div className="mpr-pane-foot">
                    {idx > 0 && <button type="button" className="aui-btn aui-btn-sm" onClick={() => setView(project.deliverables[idx - 1].key)}><FaArrowLeft size={10} /> {tabLabel(project.deliverables[idx - 1])}</button>}
                    <span />
                    {next ? <button type="button" className="aui-btn aui-btn-sm" onClick={() => setView(next.key)}>{tabLabel(next)} <FaArrowRight size={10} /></button>
                      : <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" onClick={() => setView('practice')}>Practice <FaArrowRight size={10} /></button>}
                  </div>
                </div>
              )
            })}

            {view === 'practice' && (
              <div className="mpr-pane"><MiniProjectPracticeSummary practice={practice} studentName={detail.studentName} /></div>
            )}

            {view === 'evaluation' && (
            <div className="mpr-pane">
            {!graded ? (
              <div className="mpr-ev-off">
                <span><FaHourglassHalf /></span>
                <h4>Not submitted yet</h4>
                <p>Evaluation opens once {detail.studentName || 'the student'} submits the project. You can already look through their work and answer questions in the chat.</p>
              </div>
            ) : (
              <div className="mpr-ev">
                {/* summary */}
                <div className="mpr-ev-sum">
                  <div className="mpr-ring" style={{ ['--p' as string]: Math.min(100, totalPct) } as CSSProperties}>
                    <div><b>{totalPct}%</b><small>{secTotal} / {project.maxMarks}</small></div>
                  </div>
                  {marked > 0 ? <span className={`aui-badge ${band.cls} mpr-ev-band`}><FaStar size={9} /> {band.label}</span> : <span className="aui-badge aui-badge-muted mpr-ev-band">Not marked</span>}
                  <dl className="mpr-ev-facts">
                    <div><dt>Sections marked</dt><dd>{marked} / {project.deliverables.length}</dd></div>
                    <div><dt>Files uploaded</dt><dd>{detail.files.length} / {project.deliverables.length}</dd></div>
                    <div><dt>Submitted</dt><dd>{detail.submittedAt ? fmtDate(detail.submittedAt) : '—'}{detail.submittedAt && isLate(detail.submittedAt, project.dueDate) && <em> · late</em>}</dd></div>
                    <div><dt>Status</dt><dd><span className={STATUS_BADGE[detail.status][0]}>{STATUS_BADGE[detail.status][1]}</span></dd></div>
                  </dl>
                  <button type="button" className="aui-btn aui-btn-primary mpr-save" disabled={!marksOk || saving} onClick={evaluate}
                    title={marksOk ? '' : 'Enter valid marks for every section'}>
                    {saving ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} {detail.status === 'evaluated' ? 'Update Evaluation' : 'Publish Evaluation'}
                  </button>
                  {saved && <p className="mpr-saved"><FaCheckCircle size={10} /> {saved}</p>}
                  {!marksOk && <p className="aui-hint mpr-center">Mark every section to publish.</p>}
                  {detail.evaluatedAt && <p className="aui-hint mpr-center">Last saved by {detail.evaluatedByName || 'Faculty'} · {fmtDate(detail.evaluatedAt, true)}</p>}
                  <div className="mpr-ev-links">
                    <button type="button" className="aui-btn aui-btn-sm" onClick={report}><FaFilePdf size={11} /> Report</button>
                    {nextToGrade && <button type="button" className="aui-btn aui-btn-sm" onClick={() => open(nextToGrade._id)}>Next to grade <FaArrowRight size={10} /></button>}
                  </div>
                </div>

                {/* rubric */}
                <div className="mpr-ev-main">
                  <div className="mpr-rub">
                    <div className="mpr-rub-h"><span>Section</span><span>Score</span><span style={{ textAlign: 'right' }}>Marks</span><span /></div>
                    {project.deliverables.map((d, i) => {
                      const ok = secOk(d.key)
                      const sp = ok ? Math.round((Number(secMarks[d.key]) / (sectionMax[d.key] || 1)) * 100) : 0
                      return (
                        <div key={d.key} className={`mpr-rub-r${ok ? '' : ' is-empty'}`}>
                          <div className="mpr-rub-name">
                            <span className="mpr-rub-n">{i + 1}</span>
                            <div>
                              <button type="button" onClick={() => setView(d.key)} title={`Open ${d.label}`}>{d.label}</button>
                              <small>{secRemarks[d.key] ? <><FaCommentDots size={9} /> {secRemarks[d.key]}</> : isUploaded(d.key) ? 'No comment' : 'Not uploaded'}</small>
                            </div>
                          </div>
                          <div className={`mpr-rub-score ${!ok ? 'is-none' : sp >= 70 ? 'is-hi' : sp >= 50 ? 'is-mid' : 'is-lo'}`}>
                            <div className="mpr-rub-bar"><i style={{ width: `${sp}%` }} /></div>
                            <span>{ok ? `${sp}%` : '—'}</span>
                          </div>
                          <div className="mpr-rub-m"><span className="mpr-rub-pill">{ok ? <b>{secMarks[d.key]}</b> : <b className="mpr-rub-dash">—</b>}<small>/ {sectionMax[d.key]}</small></span></div>
                          <button type="button" className="mpr-rub-edit" onClick={() => setGradeFor(d.key)} title="Edit marks and comment" aria-label={`Edit ${d.label} marks`}><FaPencilAlt size={11} /></button>
                        </div>
                      )
                    })}
                    <div className="mpr-rub-r mpr-rub-total">
                      <span className="mpr-rub-total-l">Total score</span>
                      <div className={`mpr-rub-score ${totalPct >= 70 ? 'is-hi' : totalPct >= 50 ? 'is-mid' : 'is-lo'}`}>
                        <div className="mpr-rub-bar"><i style={{ width: `${Math.min(100, totalPct)}%` }} /></div>
                        <span>{totalPct}%</span>
                      </div>
                      <div className="mpr-rub-m"><span className="mpr-rub-pill is-total"><b>{secTotal}</b><small>/ {project.maxMarks}</small></span></div>
                      <span />
                    </div>
                  </div>

                  <div className="mpr-ev-fb">
                    <label className="aui-label">Overall feedback</label>
                    <textarea className="aui-input mpr-fb" rows={5} value={feedback} maxLength={3000}
                      placeholder="Strengths, what to improve, and how the output matched the requirements…"
                      onChange={e => { setSaved(''); setDirty(true); setFeedback(e.target.value) }} />
                    <div className="mpr-ev-fb-f">
                      <small className="aui-hint">{feedback.length}/3000 · the student sees this with the section comments</small>
                      <span className={`mpr-ev-state${dirty ? ' is-dirty' : ''}`}>{dirty ? 'Unsaved changes' : detail.evaluatedAt ? <><FaCheckCircle size={10} /> Saved</> : ''}</span>
                      <button type="button" className="aui-btn aui-btn-primary" disabled={!marksOk || saving || (!dirty && detail.status === 'evaluated')} onClick={evaluate}
                        title={marksOk ? '' : 'Enter marks for every section first'}>
                        {saving ? <FaSpinner className="aui-spin" /> : <FaPaperPlane size={11} />} {detail.status === 'evaluated' ? 'Save Feedback' : 'Publish Evaluation'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            </div>
            )}
          </div>
            )}
            </div>
          </div>
            {detail && chatOpen && (
              <div className="mpr-chatbox" role="dialog" aria-label="Discussion">
                <div className="mpr-chatbox-h">
                  <span className="aui-avatar">{initialsOf(detail.studentName || detail.studentEmail || '?')}</span>
                  <div><strong>{detail.studentName || 'Student'}</strong><small>Discussion · {project.title}</small></div>
                  <button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat"><FaTimes size={12} /></button>
                </div>
                <div className="mpr-thread" ref={threadRef}>
                    {detail.messages.length === 0 ? (
                      <div className="mpr-chat-empty"><FaCommentDots /><span>No messages yet. Questions {detail.studentName || 'the student'} asks about this project appear here.</span></div>
                    ) : detail.messages.map(m => {
                      const mine = m.fromRole === 'faculty'
                      const who = mine ? m.authorName || 'Faculty' : detail.studentName || 'Student'
                      return (
                        <div key={m._id} className={`mpr-msg${mine ? ' is-me' : ''}`}>
                          <span className="mpr-msg-av">{initialsOf(who)}</span>
                          <div className="mpr-msg-body">
                            <div className="mpr-msg-meta"><b>{mine ? `${who} (you)` : who}</b> · {fmtDate(m.at, true)}</div>
                            <div className="mpr-bubble">{m.text}</div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                <div className="mpr-compose">
                    <textarea className="aui-input" rows={2} value={reply} maxLength={2000} placeholder={`Reply to ${detail.studentName || 'the student'}…  (Enter to send, Shift + Enter for a new line)`}
                      onChange={e => setReply(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
                    <button type="button" className="aui-btn aui-btn-primary" disabled={!reply.trim() || sending} onClick={send}>
                      {sending ? <FaSpinner className="aui-spin" /> : <FaPaperPlane size={11} />} Send
                    </button>
                  </div>
              </div>
            )}

            {detail && gradeFor && (() => {
              const d = project.deliverables.find(x => x.key === gradeFor)
              if (!d) return null
              const i = project.deliverables.findIndex(x => x.key === gradeFor)
              const prev = project.deliverables[i - 1], nxt = project.deliverables[i + 1]
              const bad = secMarks[d.key] !== '' && secMarks[d.key] != null && !secOk(d.key)
              const goTo = (k: string) => { setGradeFor(k); setView(k) }
              return (
                <>
                  <div className="mpr-drawer-bg" onMouseDown={() => setGradeFor(null)} />
                  <aside className="mpr-drawer" role="dialog" aria-label={`Marks for ${d.label}`}>
                    <div className="mpr-drawer-h">
                      <div><small>Section {i + 1} of {project.deliverables.length}</small><h4>{d.label}</h4></div>
                      <button type="button" className="mpr-close" onClick={() => setGradeFor(null)} aria-label="Close"><FaTimes size={13} /></button>
                    </div>
                    <div className="mpr-drawer-b">
                      <label className="aui-label">Marks</label>
                      <div className="mpr-drawer-marks">
                        <input autoFocus className={`aui-input${bad ? ' is-invalid' : ''}`} type="number" min={0} max={sectionMax[d.key]} step="0.5" inputMode="decimal"
                          value={secMarks[d.key] ?? ''} onChange={e => setMark(d.key, e.target.value)} placeholder="0" />
                        <span>/ {sectionMax[d.key]}</span>
                      </div>
                      {bad && <p className="mpr-drawer-err">Enter a number from 0 to {sectionMax[d.key]}.</p>}
                      <div className="mpr-drawer-quick">
                        {[0, 0.25, 0.5, 0.75, 1].map(f => {
                          const v = Math.round(sectionMax[d.key] * f * 2) / 2
                          return <button key={f} type="button" className={secMarks[d.key] === String(v) ? 'is-on' : ''} onClick={() => setMark(d.key, String(v))}>{v}</button>
                        })}
                      </div>
                      <label className="aui-label" style={{ marginTop: 18 }}>Comment for the student</label>
                      <textarea className="aui-input mpr-drawer-ta" rows={6} maxLength={1000} value={secRemarks[d.key] ?? ''}
                        placeholder={`What was good in the ${d.label.toLowerCase()}, and what to improve…`} onChange={e => setRemark(d.key, e.target.value)} />
                      <small className="aui-hint">{(secRemarks[d.key] || '').length}/1000</small>
                      <div className="mpr-drawer-sum">
                        <span>Total so far</span><b>{secTotal}<small> / {project.maxMarks}</small></b><em>{marked}/{project.deliverables.length} sections marked</em>
                      </div>
                      {saved && <p className="mpr-saved"><FaCheckCircle size={10} /> {saved}</p>}
                    </div>
                    <div className="mpr-drawer-f">
                      <button type="button" className="aui-btn aui-btn-sm" disabled={!prev} onClick={() => prev && goTo(prev.key)}><FaArrowLeft size={10} /> {prev ? tabLabel(prev) : 'Previous'}</button>
                      {nxt
                        ? <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" onClick={() => goTo(nxt.key)}>{tabLabel(nxt)} <FaArrowRight size={10} /></button>
                        : <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" disabled={!marksOk || saving} onClick={async () => { await evaluate(); setGradeFor(null) }}
                            title={marksOk ? '' : 'Enter marks for every section'}>{saving ? <FaSpinner className="aui-spin" /> : <FaCheckCircle size={11} />} Save Evaluation</button>}
                    </div>
                  </aside>
                </>
              )
            })()}
        </div>,
        document.body,
      )}

      <style>{`
        .mpr { }
        .mpr-grade-btn { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border: 1px solid rgba(255,122,0,.4); border-radius: 10px; background: rgba(255,122,0,.08); color: #fdba74; font-size: .82rem; cursor: pointer; white-space: nowrap; }
        .mpr-grade-btn b { color: #fff; font-size: .95rem; }
        .mpr-grade-btn:hover { background: rgba(255,122,0,.16); border-color: #ff7a00; }
        .mpr-grade-btn.is-done { border-color: rgba(34,197,94,.45); background: rgba(34,197,94,.08); color: #86efac; }
        .mpr-grade-c { color: #a5b4fc; }
        .mpr-drawer-bg { position: fixed; inset: 0; z-index: 1065; background: rgba(0,0,0,.35); animation: mprFade .15s ease-out; }
        .mpr-drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 1066; width: min(400px, 100vw); display: flex; flex-direction: column; background: #0f1113; border-left: 1px solid #2a2d31; box-shadow: -20px 0 50px rgba(0,0,0,.5); animation: mprSlide .2s ease-out; }
        @keyframes mprSlide { from { transform: translateX(30px); opacity: 0; } to { transform: none; opacity: 1; } }
        .mpr-drawer-h { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 18px; border-bottom: 1px solid var(--aui-border); }
        .mpr-drawer-h small { font-size: .7rem; text-transform: uppercase; letter-spacing: .06em; color: #fdba74; font-weight: 700; }
        .mpr-drawer-h h4 { margin: 3px 0 0; font-size: 1.05rem; font-weight: 700; color: #f3f4f6; }
        .mpr-drawer-b { flex: 1; overflow-y: auto; padding: 18px; }
        .mpr-drawer-marks { display: flex; align-items: center; gap: 10px; }
        .mpr-drawer-marks input { width: 110px; height: 48px; text-align: center; font-size: 1.3rem; font-weight: 800; }
        .mpr-drawer-marks span { font-size: 1.1rem; font-weight: 700; color: #9ca3af; }
        .mpr-drawer-err { color: #f87171; font-size: .76rem; margin: 6px 0 0; }
        .mpr-drawer-quick { display: flex; gap: 6px; margin-top: 10px; }
        .mpr-drawer-quick button { flex: 1; height: 30px; border: 1px solid #2a2d31; border-radius: 8px; background: #15171a; color: #cbd5e1; font-size: .78rem; font-weight: 700; cursor: pointer; }
        .mpr-drawer-quick button:hover { border-color: rgba(255,122,0,.5); }
        .mpr-drawer-quick button.is-on { border-color: #ff7a00; background: rgba(255,122,0,.14); color: #ffb26b; }
        .mpr-drawer-ta { height: auto !important; resize: vertical; padding-top: 10px !important; line-height: 1.5; font-size: .85rem; }
        .mpr-drawer-sum { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-top: 18px; padding: 12px 14px; border-radius: 11px; background: rgba(255,122,0,.07); border: 1px solid rgba(255,122,0,.25); }
        .mpr-drawer-sum span { font-size: .7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #fdba74; }
        .mpr-drawer-sum b { font-size: 1.2rem; color: #fff; } .mpr-drawer-sum b small { font-size: .8rem; color: #9ca3af; }
        .mpr-drawer-sum em { margin-left: auto; font-style: normal; font-size: .74rem; color: #9ca3af; }
        .mpr-drawer-f { display: flex; justify-content: space-between; gap: 10px; padding: 14px 18px; border-top: 1px solid var(--aui-border); }
        .mpr-chatbox { position: fixed; right: 24px; bottom: 24px; z-index: 1070; width: min(380px, calc(100vw - 32px)); height: min(520px, calc(100vh - 120px)); display: flex; flex-direction: column; border: 1px solid #2f3337; border-radius: 16px; background: #0f1113; box-shadow: 0 22px 60px rgba(0,0,0,.6); overflow: hidden; animation: mprPop .18s ease-out; }
        .mpr-chatbox-h { display: flex; align-items: center; gap: 10px; padding: 12px 12px 12px 14px; background: linear-gradient(135deg, #ff7a00, #ea580c); color: #fff; }
        .mpr-chatbox-h .aui-avatar { background: rgba(255,255,255,.2); color: #fff; border-color: rgba(255,255,255,.35); }
        .mpr-chatbox-h > div { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .mpr-chatbox-h strong { font-size: .9rem; }
        .mpr-chatbox-h small { font-size: .72rem; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mpr-chatbox-h button { width: 30px; height: 30px; border-radius: 8px; border: 0; background: rgba(255,255,255,.18); color: #fff; display: grid; place-items: center; cursor: pointer; }
        .mpr-chatbox-h button:hover { background: rgba(255,255,255,.3); }
        .mpr-chatbox .mpr-thread { flex: 1; height: auto; padding: 14px 12px; }
        .mpr-chatbox .mpr-msg { max-width: 88%; }
        .mpr-chatbox .mpr-compose { padding: 10px; }
        .mpr-chatbox .mpr-compose textarea { min-height: 42px; font-size: .84rem; }
        .mpr-chatbox .mpr-compose .aui-btn { height: 40px; padding: 0 12px; }
        .mpr-modal-bg { position: fixed; inset: 0; z-index: 1060; display: flex; align-items: stretch; justify-content: stretch; padding: 0; background: rgba(0,0,0,.72); backdrop-filter: blur(3px); animation: mprFade .15s ease-out; }
        @keyframes mprFade { from { opacity: 0; } to { opacity: 1; } }
        .mpr-modal { width: 100vw; height: 100vh; display: flex; flex-direction: column; border: 0; border-radius: 0; background: #0b0c0d; box-shadow: 0 30px 80px rgba(0,0,0,.6); overflow: hidden; animation: mprPop .18s ease-out; }
        @keyframes mprPop { from { opacity: 0; transform: translateY(10px) scale(.99); } to { opacity: 1; transform: none; } }
        .mpr-modal-h { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px 12px 22px; border-bottom: 1px solid var(--aui-border); background: #111315; }
        .mpr-modal-l { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .mpr-modal-l h3 { margin: 0; font-size: 1.05rem; font-weight: 700; color: #f3f4f6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mpr-icon-btn { position: relative; flex-shrink: 0; width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid #2a2d31; border-radius: 10px; background: #15171a; color: #cbd5e1; cursor: pointer; }
        .mpr-icon-btn:hover { border-color: rgba(255,122,0,.5); color: #fff; }
        .mpr-icon-btn.is-on { border-color: #ff7a00; background: rgba(255,122,0,.14); color: #ffb26b; }
        .mpr-icon-badge { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; display: grid; place-items: center; font-size: .64rem; font-weight: 800; background: #374151; color: #fff; border: 2px solid #111315; }
        .mpr-icon-badge.is-new { background: #a855f7; }
        .mpr-modal-r { display: flex; align-items: center; gap: 14px; flex-shrink: 0; }
        .mpr-modal-who { display: flex; align-items: center; gap: 10px; padding-right: 14px; border-right: 1px solid var(--aui-border); }
        .mpr-modal-who strong { font-size: .92rem; color: #f3f4f6; }
        .mpr-close { width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid #2a2d31; border-radius: 10px; background: transparent; color: #9ca3af; cursor: pointer; }
        .mpr-close:hover { background: rgba(239,68,68,.12); border-color: rgba(239,68,68,.45); color: #f87171; }
        .mpr-modal-b { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 18px 22px 22px; }
        .mpr-modal-b .mpr-main { border: 0; padding: 0; background: none; }
        .mpr-bar { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding: 12px 18px; margin-top: 1.25rem; border: 1px solid var(--aui-border); border-radius: 14px; background: var(--aui-panel); }
        .mpr-bar-title { flex: 1; min-width: 240px; }
        .mpr-bar-who { flex: 1; min-width: 300px; display: flex; align-items: center; gap: 12px; }
        .mpr-bar-who-t { min-width: 0; }
        .mpr-bar-who-t h3 { margin: 0 0 5px; display: flex; align-items: center; gap: 10px; font-size: 1.05rem; font-weight: 700; color: #f3f4f6; }
        .mpr-bar-who-t p { margin: 0; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: .76rem; color: #9ca3af; }
        .mpr-bar-who-t p > span { display: inline-flex; align-items: center; gap: 5px; }
        .mpr-bar-who-t p > b { color: #e5e7eb; font-weight: 600; }
        .mpr-bar-who-t p span b { color: #fdba74; }
        .mpr-bar-who-t em { font-style: normal; font-size: .66rem; padding: 1px 7px; border-radius: 999px; background: rgba(74,222,128,.12); color: #4ade80; }
        .mpr-bar-who-t em.is-late { background: rgba(248,113,113,.12); color: #f87171; }
        .mpr-bar-title h3 { margin: 0 0 6px; font-size: 1.08rem; font-weight: 700; color: #f3f4f6; }
        .mpr-bar-title p { margin: 0; display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: .78rem; color: #9ca3af; }
        .mpr-bar-title p span { display: inline-flex; align-items: center; gap: 5px; }
        .mpr-amber { color: #fbbf24; font-weight: 700; }
        .mpr-switch { display: flex; align-items: center; gap: 6px; }
        .mpr-switch-sel { width: 230px; }
        .mpr-switch-n { font-size: .74rem; color: #9ca3af; min-width: 44px; text-align: right; }
        .mpr-body { margin-top: 14px; }
        .mpr-main { min-width: 0; border: 1px solid var(--aui-border); border-radius: 14px; background: var(--aui-panel); padding: 16px 18px 18px; }
        .mpr-student { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding-bottom: 14px; border-bottom: 1px solid var(--aui-border); }
        .mpr-av { width: 44px; height: 44px; font-size: .9rem; }
        .mpr-student-id { display: flex; flex-direction: column; min-width: 160px; flex: 1; }
        .mpr-student-id strong { font-size: .98rem; color: #f3f4f6; }
        .mpr-student-id small { color: #9ca3af; font-size: .78rem; }
        .mpr-facts { display: flex; gap: 0; border: 1px solid var(--aui-border); border-radius: 11px; overflow: hidden; }
        .mpr-facts > div { display: flex; flex-direction: column; gap: 4px; padding: 8px 16px; min-width: 104px; border-left: 1px solid var(--aui-border); background: #111315; }
        .mpr-facts > div:first-child { border-left: 0; }
        .mpr-facts span { font-size: .64rem; text-transform: uppercase; letter-spacing: .06em; color: #6b7280; font-weight: 700; }
        .mpr-facts b { display: inline-flex; align-items: center; gap: 6px; font-size: .82rem; color: #e5e7eb; font-weight: 700; white-space: nowrap; }
        .mpr-facts b.aui-badge { align-self: flex-start; }
        .mpr-facts b small { color: #9ca3af; font-weight: 600; }
        .mpr-facts em { font-style: normal; font-size: .66rem; padding: 1px 7px; border-radius: 999px; background: rgba(74,222,128,.12); color: #4ade80; }
        .mpr-facts em.is-late { background: rgba(248,113,113,.12); color: #f87171; }
        @media (max-width: 760px) { .mpr-facts { flex-wrap: wrap; } }
        .mpr-tabs { display: flex; align-items: center; gap: 2px; margin: 14px 0 16px; border-bottom: 1px solid var(--aui-border); overflow-x: auto; scrollbar-width: thin; }
        .mpr-tab { position: relative; display: inline-flex; align-items: center; gap: 8px; padding: 10px 14px 11px; border: 0; background: none; color: #9ca3af; font-size: .84rem; font-weight: 600; white-space: nowrap; cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; }
        .mpr-tab:hover { color: #e5e7eb; }
        .mpr-tab.is-on { color: #ff9a3c; border-bottom-color: #ff7a00; }
        .mpr-tab-n { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: .66rem; font-weight: 800; background: #1f2226; color: #9ca3af; border: 1px solid #2f3337; }
        .mpr-tab.is-on .mpr-tab-n { background: #ff7a00; border-color: #ff7a00; color: #fff; }
        .mpr-tab-n.is-done { background: rgba(34,197,94,.14); border-color: rgba(34,197,94,.4); color: #4ade80; }
        .mpr-tab-miss { width: 6px; height: 6px; border-radius: 50%; background: #f87171; }
        .mpr-tab-count { padding: 0 7px; border-radius: 999px; background: rgba(255,255,255,.07); color: #d1d5db; font-size: .68rem; }
        .mpr-tab-new { width: 7px; height: 7px; border-radius: 50%; background: #a855f7; box-shadow: 0 0 0 3px rgba(168,85,247,.25); }
        .mpr-tab-sep { width: 1px; height: 20px; background: var(--aui-border); margin: 0 8px; flex-shrink: 0; }
        .mpr-stepbar { margin: 0 0 20px; padding: 18px 8px 14px; border: 1px solid var(--aui-border); border-radius: 14px; background: linear-gradient(180deg, #0f1113, #0b0c0d); }
        .mpr-stepper { display: flex; list-style: none; margin: 0; padding: 0; }
        .mpr-step { flex: 1; position: relative; min-width: 0; display: flex; justify-content: center; }
        .mpr-step:not(:first-child)::before { content: ''; position: absolute; top: 19px; left: calc(-50% + 30px); right: calc(50% + 30px); height: 3px; border-radius: 3px; background: #262a2f; }
        .mpr-step.is-up:not(:first-child)::before { background: rgba(255,122,0,.55); }
        .mpr-step.is-done:not(:first-child)::before { background: #22c55e; }
        .mpr-step > button { display: flex; flex-direction: column; align-items: center; gap: 9px; padding: 0 6px; border: 0; background: none; color: inherit; cursor: pointer; max-width: 100%; }
        .mpr-step-c { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; font-size: .9rem; font-weight: 800; background: #15171a; color: #6b7280; border: 2px solid #33383e; transition: box-shadow .15s, transform .15s, background .15s; }
        .mpr-step.is-up .mpr-step-c { color: #ff9a3c; border-color: #ff7a00; background: rgba(255,122,0,.1); }
        .mpr-step.is-done .mpr-step-c { color: #fff; border-color: #22c55e; background: #16a34a; }
        .mpr-step.is-on .mpr-step-c { color: #fff; border-color: #ff7a00; background: #ff7a00; box-shadow: 0 0 0 5px rgba(255,122,0,.18); }
        .mpr-step.is-on.is-done .mpr-step-c { background: #16a34a; border-color: #22c55e; box-shadow: 0 0 0 5px rgba(34,197,94,.18); }
        .mpr-step > button:hover .mpr-step-c { transform: translateY(-1px); }
        .mpr-step-t { display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; max-width: 100%; }
        .mpr-step-t b { font-size: .86rem; font-weight: 700; color: #cbd5e1; white-space: nowrap; }
        .mpr-step.is-on .mpr-step-t b { color: #fff; }
        .mpr-step-t small { margin-top: 2px; font-size: .7rem; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
        .mpr-step.is-up .mpr-step-t small { color: #fdba74; }
        .mpr-step.is-miss .mpr-step-t small { color: #9ca3af; }
        .mpr-step.is-done .mpr-step-t small { color: #4ade80; }
        @media (max-width: 760px) { .mpr-step-t small { display: none; } .mpr-step-t b { font-size: .74rem; } }
        .mpr-head-btns { display: flex; gap: 8px; }
        .mpr-side-btn { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px; border: 1px solid #2a2d31; border-radius: 10px; background: #111315; color: #d1d5db; font-size: .82rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
        .mpr-side-btn:hover { border-color: rgba(255,122,0,.45); color: #fff; }
        .mpr-side-btn.is-on { border-color: #ff7a00; background: rgba(255,122,0,.12); color: #ffb26b; }
        .mpr-pane { animation: mprIn .15s ease-out; }
        .mpr-ev { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 18px; align-items: start; }
        @media (max-width: 980px) { .mpr-ev { grid-template-columns: 1fr; } }
        .mpr-ev-sum { position: sticky; top: 0; display: flex; flex-direction: column; align-items: center; padding: 22px 18px 16px; border: 1px solid #2a2d31; border-radius: 14px; background: linear-gradient(180deg, #121417, #0e1012); }
        .mpr-ring { --p: 0; width: 150px; height: 150px; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(#ff7a00 calc(var(--p) * 1%), #23272c 0); }
        .mpr-ring > div { width: 122px; height: 122px; border-radius: 50%; background: #0f1113; display: flex; flex-direction: column; align-items: center; justify-content: center; }
        .mpr-ring b { font-size: 2rem; line-height: 1; color: #fff; }
        .mpr-ring small { margin-top: 6px; font-size: .78rem; color: #9ca3af; font-weight: 600; }
        .mpr-ev-band { margin-top: 12px; }
        .mpr-ev-facts { width: 100%; margin: 18px 0 16px; padding: 0; border-top: 1px solid var(--aui-border); }
        .mpr-ev-facts > div { display: flex; justify-content: space-between; align-items: center; padding: 9px 2px; border-bottom: 1px solid var(--aui-border-soft); font-size: .8rem; }
        .mpr-ev-facts dt { color: #9ca3af; font-weight: 500; }
        .mpr-ev-facts dd { margin: 0; color: #e5e7eb; font-weight: 700; }
        .mpr-ev-facts em { color: #f87171; font-style: normal; }
        .mpr-ev-links { width: 100%; display: flex; justify-content: space-between; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--aui-border); }
        .mpr-ev-main { min-width: 0; display: flex; flex-direction: column; gap: 16px; }
        .mpr-rub { border: 1px solid #2a2d31; border-radius: 14px; overflow: hidden; background: #0f1113; }
        .mpr-rub-h, .mpr-rub-r { display: grid; grid-template-columns: minmax(0, 1fr) 220px 104px 40px; align-items: center; gap: 20px; padding: 0 18px; }
        .mpr-rub-h { height: 40px; background: #131518; border-bottom: 1px solid #2a2d31; font-size: .66rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: #6b7280; }
        .mpr-rub-r { min-height: 66px; border-bottom: 1px solid var(--aui-border-soft); transition: background .12s; }
        .mpr-rub-r:hover { background: #131518; }
        .mpr-rub-name { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .mpr-rub-n { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; flex-shrink: 0; font-size: .78rem; font-weight: 800; background: rgba(255,122,0,.12); color: #ff9a3c; }
        .mpr-rub-r.is-empty .mpr-rub-n { background: #1c1f23; color: #6b7280; }
        .mpr-rub-name > div { min-width: 0; display: flex; flex-direction: column; }
        .mpr-rub-name button { padding: 0; border: 0; background: none; color: #f3f4f6; font-size: .88rem; font-weight: 700; text-align: left; cursor: pointer; }
        .mpr-rub-name button:hover { color: #ff9a3c; }
        .mpr-rub-name small { margin-top: 3px; font-size: .74rem; color: #9ca3af; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 5px; }
        .mpr-rub-score { --c: #6b7280; --bg: rgba(107,114,128,.12); display: flex; align-items: center; gap: 12px; }
        .mpr-rub-score.is-hi { --c: #22c55e; --bg: rgba(34,197,94,.12); }
        .mpr-rub-score.is-mid { --c: #f59e0b; --bg: rgba(245,158,11,.12); }
        .mpr-rub-score.is-lo { --c: #ef4444; --bg: rgba(239,68,68,.12); }
        .mpr-rub-bar { flex: 1; height: 6px; border-radius: 999px; background: #23272c; overflow: hidden; }
        .mpr-rub-bar i { display: block; height: 100%; border-radius: 999px; background: var(--c); transition: width .3s ease; }
        .mpr-rub-score > span { min-width: 48px; text-align: center; padding: 3px 0; border-radius: 999px; font-size: .74rem; font-weight: 800; color: var(--c); background: var(--bg); }
        .mpr-rub-m { display: flex; justify-content: flex-end; }
        .mpr-rub-pill { display: inline-flex; align-items: baseline; gap: 4px; padding: 5px 12px; border-radius: 9px; background: #15171a; border: 1px solid #2a2d31; }
        .mpr-rub-pill b { font-size: 1rem; color: #fff; font-weight: 800; }
        .mpr-rub-pill small { font-size: .76rem; color: #9ca3af; font-weight: 600; }
        .mpr-rub-pill .mpr-rub-dash { color: #6b7280; }
        .mpr-rub-edit { width: 34px; height: 34px; display: grid; place-items: center; border: 1px solid #2a2d31; border-radius: 9px; background: #15171a; color: #cbd5e1; cursor: pointer; }
        .mpr-rub-edit:hover { border-color: #ff7a00; color: #ffb26b; background: rgba(255,122,0,.1); }
        .mpr-rub-r.mpr-rub-total { min-height: 60px; border-bottom: 0; background: rgba(255,122,0,.06); }
        .mpr-rub-r.mpr-rub-total:hover { background: rgba(255,122,0,.06); }
        .mpr-rub-total-l { font-size: .72rem; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; color: #fdba74; }
        .mpr-rub-pill.is-total { background: rgba(255,122,0,.12); border-color: rgba(255,122,0,.4); }
        .mpr-rub-pill.is-total b { font-size: 1.15rem; }
        .mpr-ev-fb-f { display: flex; align-items: center; gap: 14px; margin-top: 10px; }
        .mpr-ev-fb-f .aui-hint { flex: 1; }
        .mpr-ev-state { display: inline-flex; align-items: center; gap: 5px; font-size: .76rem; font-weight: 600; color: #4ade80; }
        .mpr-ev-state.is-dirty { color: #fbbf24; }
        .mpr-ev-fb { padding: 16px 18px; border: 1px solid #2a2d31; border-radius: 14px; background: #0f1113; }
        .mpr-ev-off { max-width: 520px; margin: 40px auto; text-align: center; color: #9ca3af; }
        .mpr-ev-off > span { width: 56px; height: 56px; margin: 0 auto 14px; border-radius: 16px; display: grid; place-items: center; font-size: 1.3rem; background: rgba(96,165,250,.1); color: #60a5fa; }
        .mpr-ev-off h4 { margin: 0 0 6px; color: #f3f4f6; font-size: 1.05rem; }
        .mpr-ev-off p { margin: 0; font-size: .86rem; line-height: 1.55; }
        @media (max-width: 760px) { .mpr-rub-h { display: none; } .mpr-rub-r { grid-template-columns: 1fr auto auto; padding: 10px 14px; gap: 10px; } .mpr-rub-score { display: none; } }
        .mpr-sbar { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding: 12px 14px; margin-bottom: 14px; border: 1px solid #2a2d31; border-radius: 13px; background: #111315; }
        .mpr-sbar.is-missing { border-style: dashed; }
        .mpr-sbar.is-missing .mpr-file-ico { background: rgba(248,113,113,.1); color: #f87171; }
        .mpr-sbar-t { flex: 1; min-width: 220px; }
        .mpr-sbar-t h4 { margin: 0 0 3px; display: flex; align-items: center; gap: 7px; font-size: .95rem; font-weight: 700; color: #f3f4f6; }
        .mpr-sbar-hint { color: #6b7280; cursor: help; display: inline-flex; }
        .mpr-sbar-t p { margin: 0; display: flex; align-items: center; gap: 10px; min-width: 0; font-size: .76rem; color: #9ca3af; }
        .mpr-sbar-t p b { color: #d1d5db; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 420px; }
        .mpr-sbar-t p span { white-space: nowrap; }
        .mpr-sbar-t p.is-missing { color: #f87171; }
        .mpr-sbar-act { display: flex; gap: 6px; }
        .mpr-sbar-grade { display: flex; align-items: center; gap: 8px; padding-left: 14px; border-left: 1px solid #2a2d31; }
        .mpr-sbar-grade input { width: 70px; height: 34px; text-align: center; padding: 0 4px; font-weight: 700; }
        .mpr-sbar-grade span { color: #fdba74; font-size: .82rem; font-weight: 700; }
        .mpr-sbar-grade .mpr-sbar-remark { width: 230px; text-align: left; padding: 0 10px; font-weight: 400; }
        @media (max-width: 900px) { .mpr-sbar-grade { border-left: 0; padding-left: 0; width: 100%; } .mpr-sbar-grade .mpr-sbar-remark { flex: 1; width: auto; } }
        @keyframes mprIn { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
        .mpr-pane-h { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
        .mpr-pane-h h4 { margin: 0; font-size: 1rem; font-weight: 700; color: #f3f4f6; }
        .mpr-pane-h p { margin: 3px 0 0; font-size: .78rem; color: #9ca3af; }
        .mpr-pane-max { flex-shrink: 0; font-size: .72rem; font-weight: 700; color: #fdba74; padding: 3px 10px; border-radius: 999px; background: rgba(255,122,0,.1); border: 1px solid rgba(255,122,0,.25); }
        .mpr-file { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid #2a2d31; border-radius: 11px; background: #111315; margin-bottom: 12px; }
        .mpr-file-ico { width: 36px; height: 36px; border-radius: 9px; display: grid; place-items: center; background: rgba(255,122,0,.12); color: #ff9a3c; flex-shrink: 0; }
        .mpr-file-name { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .mpr-file-name strong { font-size: .86rem; color: #e5e7eb; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mpr-file-name small { font-size: .74rem; color: #9ca3af; }
        .mpr-preview { display: block; width: 100%; height: 620px; border: 1px solid #2a2d31; border-radius: 11px; background: #fff; margin-bottom: 12px; }
        .mpr-preview-img { height: auto; max-height: 660px; overflow: auto; padding: 14px; background: #0b0c0d; text-align: center; }
        .mpr-preview-img img { max-width: 100%; height: auto; border-radius: 6px; }
        .mpr-note { display: flex; align-items: center; gap: 10px; padding: 18px 16px; border: 1px dashed #2f3337; border-radius: 11px; color: #9ca3af; font-size: .84rem; margin-bottom: 12px; }
        .mpr-note svg { color: #ff9a3c; font-size: 1.05rem; flex-shrink: 0; }
        .mpr-note.is-missing svg { color: #f87171; }
        .mpr-ws { border: 1px solid #2a2d31; border-radius: 12px; overflow: hidden; background: #f1f5f9; margin-bottom: 12px; }
        .mpr-ws-h { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 14px; background: #111315; border-bottom: 1px solid #25282b; }
        .mpr-ws-h span { display: inline-flex; align-items: center; gap: 7px; font-size: .82rem; font-weight: 700; color: #e5e7eb; }
        .mpr-ws-h span svg { color: #ff9a3c; }
        .mpr-ws-h small { color: #9ca3af; font-size: .74rem; }
        .mpr-ws > .ws, .mpr-ws > .ws-empty-page { margin: 10px; }
        .mpr-ws .ws-empty-page { color: #475569; }
        .mpr-ws .ws-readonly { display: none; }
        .mpr-pane-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 4px; }
        .mpr-chat { border: 1px solid #2a2d31; border-radius: 12px; background: #111315; overflow: hidden; }
        .mpr-thread { display: flex; flex-direction: column; gap: 14px; height: 460px; overflow-y: auto; overscroll-behavior: contain; padding: 18px 16px; }
        .mpr-chat-empty { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 8px; color: #6b7280; font-size: .82rem; text-align: center; max-width: 340px; }
        .mpr-chat-empty svg { font-size: 1.5rem; color: #4b5563; }
        .mpr-msg { display: flex; align-items: flex-end; gap: 10px; max-width: 76%; align-self: flex-start; }
        .mpr-msg.is-me { align-self: flex-end; flex-direction: row-reverse; }
        .mpr-msg-av { width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0; display: grid; place-items: center; font-size: .7rem; font-weight: 800; background: #23262a; color: #d1d5db; border: 1px solid #33373c; }
        .mpr-msg.is-me .mpr-msg-av { background: rgba(255,122,0,.15); color: #ff9a3c; border-color: rgba(255,122,0,.35); }
        .mpr-msg-body { min-width: 0; display: flex; flex-direction: column; }
        .mpr-msg.is-me .mpr-msg-body { align-items: flex-end; }
        .mpr-msg-meta { font-size: .7rem; color: #6b7280; margin-bottom: 4px; }
        .mpr-msg-meta b { color: #9ca3af; font-weight: 600; }
        .mpr-bubble { padding: 9px 14px; border-radius: 14px 14px 14px 4px; background: #1f2226; border: 1px solid #2c3035; color: #e5e7eb; font-size: .86rem; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
        .mpr-msg.is-me .mpr-bubble { border-radius: 14px 14px 4px 14px; background: rgba(255,122,0,.14); border-color: rgba(255,122,0,.3); color: #fde7d3; }
        .mpr-compose { display: flex; gap: 10px; align-items: center; padding: 12px 14px; border-top: 1px solid #25282b; background: #15171a; }
        .mpr-compose textarea { flex: 1; height: auto !important; min-height: 46px; resize: none; padding-top: 11px !important; line-height: 1.45; }
        .mpr-compose .aui-btn { height: 42px; padding: 0 18px; flex-shrink: 0; }
        .mpr-score { max-width: 760px; margin: 0 auto; }
        .mpr-score .mpr-sec { padding: 10px 12px; margin: 0; border-bottom: 1px solid var(--aui-border-soft); }
        .mpr-inline-grade { display: flex; align-items: center; gap: 8px; flex-shrink: 0; padding: 6px 8px; border-radius: 11px; border: 1px solid rgba(255,122,0,.3); background: rgba(255,122,0,.06); }
        .mpr-inline-grade input { width: 76px; height: 32px; text-align: center; padding: 0 4px; }
        .mpr-inline-grade span { color: #fdba74; font-size: .8rem; font-weight: 700; }
        .mpr-inline-grade .mpr-inline-remark { width: 240px; text-align: left; padding: 0 10px; }
        .mpr-tab-eval { margin-left: auto; }
        .mpr-score-h { display: flex; align-items: center; justify-content: space-between; padding-bottom: 12px; margin-bottom: 6px; border-bottom: 1px solid var(--aui-border); }
        .mpr-score-h span { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: .92rem; color: #f3f4f6; }
        .mpr-score-h span svg { color: #ff9a3c; }
        .mpr-score-h small { font-size: .72rem; color: #9ca3af; }
        .mpr-score-off { display: flex; gap: 10px; padding: 14px 4px; color: #9ca3af; font-size: .82rem; line-height: 1.5; }
        .mpr-score-off svg { flex-shrink: 0; margin-top: 3px; color: #60a5fa; }
        .mpr-secs { display: flex; flex-direction: column; }
        .mpr-sec { padding: 8px 8px; margin: 0 -8px; border-radius: 9px; }
        .mpr-sec.is-on { background: rgba(255,122,0,.07); }
        .mpr-sec-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .mpr-sec-name { display: inline-flex; align-items: center; gap: 8px; min-width: 0; padding: 0; border: 0; background: none; color: #e5e7eb; font-size: .84rem; font-weight: 600; text-align: left; cursor: pointer; }
        .mpr-sec-name:hover { color: #ff9a3c; }
        .mpr-ok { color: #4ade80; flex-shrink: 0; }
        .mpr-dot { width: 8px; height: 8px; border-radius: 50%; border: 1.5px solid #4b5563; flex-shrink: 0; margin: 0 1px; }
        .mpr-sec-marks { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
        .mpr-sec-marks input { width: 64px; height: 32px; text-align: center; padding: 0 4px; }
        .mpr-sec-marks span { color: #9ca3af; font-size: .8rem; min-width: 30px; }
        .mpr-remark { margin-top: 7px; height: 32px; font-size: .78rem; }
        .mpr-total { margin: 12px 0 14px; padding: 12px 14px; border-radius: 11px; background: rgba(255,122,0,.07); border: 1px solid rgba(255,122,0,.25); }
        .mpr-total-top { display: flex; align-items: baseline; justify-content: space-between; }
        .mpr-total-top span { font-size: .7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: #fdba74; }
        .mpr-total-top b { font-size: 1.5rem; color: #fff; line-height: 1; } .mpr-total-top b small { font-size: .85rem; color: #9ca3af; font-weight: 600; }
        .mpr-total-bar { height: 7px; border-radius: 6px; background: rgba(255,255,255,.07); overflow: hidden; margin: 10px 0 8px; }
        .mpr-total-bar i { display: block; height: 100%; background: linear-gradient(90deg, #fb923c, #ea580c); border-radius: 6px; transition: width .2s; }
        .mpr-total-foot { display: flex; align-items: center; justify-content: space-between; font-size: .78rem; font-weight: 700; color: #fdba74; }
        .mpr-fb-l { display: block; margin-bottom: 6px; }
        .mpr-fb { height: auto !important; resize: vertical; padding-top: 9px !important; line-height: 1.45; font-size: .82rem; }
        .mpr-save { width: 100%; justify-content: center; margin-top: 12px; height: 40px; }
        .mpr-saved { margin: 10px 0 0; font-size: .76rem; color: #4ade80; display: flex; align-items: center; gap: 6px; }
        .mpr-center { text-align: center; margin: 8px 0 0; }
        .mpr-score-actions { display: flex; justify-content: space-between; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--aui-border); }
      `}</style>
    </div>
  )
}

/* ───────────── every student of the project, with their progress ───────────── */

const ROSTER_STATUS = [
  { value: '', label: 'All' }, { value: 'submitted', label: 'To grade' }, { value: 'evaluated', label: 'Evaluated' },
  { value: 'draft', label: 'In progress' }, { value: 'not_started', label: 'Not started' },
]

const StudentRoster = ({ project, rows, onView }: { project: Project; rows: RosterRow[]; onView: (id: string) => void }) => {
  const { user } = useAuthContext()
  const record = (studentId: string) => user?.token && openMiniProjectRecord({ token: user.token, baseURL: import.meta.env.VITE_API_BASE_URL, studentId })
  const [search, setSearch] = useState('')
  const [statusF, setStatusF] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const q = search.toLowerCase()
  const shown = rows.filter(r => (!q || `${r.studentName} ${r.studentEmail} ${r.rollNumber}`.toLowerCase().includes(q)) && (!statusF || r.status === statusF))
  const paged = shown.slice((page - 1) * pageSize, page * pageSize)
  const c = (st: string) => rows.filter(r => r.status === st).length
  const steps = project.deliverables

  return (
    <>
      <div className="aui-card">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title"><h3>Students</h3><p>Progress of every student in {project.branch} {project.year}. Click View to open a student's work.</p></div>
          <div className="aui-toolbar-filters">
            <SearchInput value={search} onChange={v => { setSearch(v); setPage(1) }} placeholder="Search name, email, roll no…" />
            <AdminSelect label="Status" prefix="Status" value={statusF} options={ROSTER_STATUS.map(o => ({ value: o.value, label: `${o.label} (${o.value ? c(o.value) : rows.length})` }))} onChange={v => { setStatusF(v); setPage(1) }} />
          </div>
        </div>
        {shown.length === 0 ? (
          <EmptyState icon={FaUsers} title={rows.length ? 'No students match these filters' : 'No students in this batch'}
            text={rows.length ? undefined : `Students of ${project.branch} ${project.year} appear here.`} />
        ) : (
          <>
            <div className="aui-table-scroll">
              <table className="aui-table mpr-roster">
                <thead>
                  <tr><th>#</th><th>Student</th><th>Progress <small>({steps.map(d => tabLabel(d)).join(' → ')})</small></th><th>Code</th><th>Status</th><th>Submitted</th><th>Score</th><th style={{ textAlign: 'right' }}>Action</th></tr>
                </thead>
                <tbody>
                  {paged.map((r, i) => {
                    const done = steps.filter(d => r.uploaded.includes(d.key) || (d.key === 'source' && r.hasCode)).length
                    return (
                      <tr key={r.studentId} className={r._id ? 'is-click' : ''} onClick={() => r._id && onView(r._id)}>
                        <td className="aui-num">{(page - 1) * pageSize + i + 1}</td>
                        <td>
                          <div className="mpr-roster-st">
                            <span className="aui-avatar">{initialsOf(r.studentName || r.studentEmail)}</span>
                            <div className="aui-stack" style={{ minWidth: 0 }}>
                              <strong>{r.studentName}</strong>
                              <small>{r.rollNumber ? `${r.rollNumber} · ` : ''}{r.studentEmail}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="mpr-mini">
                            {steps.map(d => {
                              const ok = r.uploaded.includes(d.key) || (d.key === 'source' && r.hasCode)
                              return <span key={d.key} className={`mpr-mini-s${ok ? ' is-ok' : ''}`} title={`${d.label}: ${ok ? 'uploaded' : 'not uploaded'}`} />
                            })}
                            <b>{done}/{steps.length}</b>
                          </div>
                        </td>
                        <td>
                          {r.hasCode
                            ? <span className={`mpr-code${r.lastRun ? (r.lastRun.success ? ' is-ok' : ' is-bad') : ''}`} title={r.lastRun ? `Last ${r.lastRun.kind} ${fmtDate(r.lastRun.at, true)}` : 'Code saved, not run yet'}>
                                <FaCode size={10} /> {r.lastRun ? (r.lastRun.success ? 'Runs' : 'Errors') : 'Written'}
                              </span>
                            : <span className="aui-hint">—</span>}
                        </td>
                        <td>
                          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                            <span className={STATUS_BADGE[r.status][0]}>{STATUS_BADGE[r.status][1]}</span>
                            {r.awaitingReply && <span className="aui-badge aui-badge-purple" title="Waiting for your reply"><FaCommentDots size={9} /></span>}
                          </span>
                        </td>
                        <td>{r.submittedAt ? <div className="aui-stack"><span>{fmtDate(r.submittedAt)}</span><small style={{ color: isLate(r.submittedAt, project.dueDate) ? '#f87171' : '#4ade80' }}>{isLate(r.submittedAt, project.dueDate) ? 'Late' : 'On time'}</small></div> : <span className="aui-hint">—</span>}</td>
                        <td>{r.status === 'evaluated' && r.marks != null
                          ? <span className={`aui-badge ${bandOf(Math.round((r.marks / (project.maxMarks || 100)) * 100)).cls}`}>{r.marks}/{project.maxMarks}</span>
                          : <span className="aui-hint">—</span>}</td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {(r.status === 'submitted' || r.status === 'evaluated') && (
                            <button type="button" className="aui-icon-btn" style={{ marginRight: 6, verticalAlign: 'middle' }}
                              title="Mini Project Record: every project this student has submitted (print / PDF)"
                              onClick={e => { e.stopPropagation(); record(r.studentId) }}><FaPrint size={11} /></button>
                          )}
                          {r._id
                            ? <button type="button" className={`aui-btn aui-btn-sm ${r.status === 'submitted' ? 'aui-btn-primary' : 'aui-btn-soft'}`} onClick={e => { e.stopPropagation(); onView(r._id!) }}>
                                {r.status === 'submitted' ? <><FaClipboardCheck size={10} /> Evaluate</> : <><FaEye size={10} /> View</>}
                              </button>
                            : <span className="aui-hint" title="The student has not opened this project yet">Not started</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <TableFooter page={page} pageSize={pageSize} total={shown.length} onPageChange={setPage}
              pageSizeOptions={[10, 25, 50, 100]} onPageSizeChange={n => { setPageSize(n); setPage(1) }} noun="students" />
          </>
        )}
      </div>
      <style>{`
        .mpr-roster tr.is-click { cursor: pointer; }
        .mpr-roster th small { text-transform: none; letter-spacing: 0; font-weight: 500; color: #6b7280; }
        .mpr-roster-st { display: flex; align-items: center; gap: 10px; min-width: 210px; }
        .mpr-mini { display: inline-flex; align-items: center; gap: 4px; }
        .mpr-mini-s { width: 22px; height: 6px; border-radius: 4px; background: #2a2e33; }
        .mpr-mini-s.is-ok { background: #ff7a00; }
        .mpr-mini b { margin-left: 8px; font-size: .78rem; color: #d1d5db; }
        .mpr-code { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border-radius: 999px; font-size: .72rem; font-weight: 700; background: rgba(148,163,184,.12); color: #cbd5e1; }
        .mpr-code.is-ok { background: rgba(74,222,128,.12); color: #4ade80; }
        .mpr-code.is-bad { background: rgba(248,113,113,.12); color: #f87171; }
      `}</style>
    </>
  )
}

export default MiniProjectReview
