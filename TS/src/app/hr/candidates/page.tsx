import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  FiSearch, FiPlus, FiFilter, FiMoreVertical, FiChevronRight, FiChevronLeft, FiChevronDown, FiX, FiTrash2,
  FiCheckCircle, FiDownload, FiCalendar, FiArrowUp, FiArrowDown, FiEye,
  FiUsers, FiFileText, FiStar, FiAward, FiXCircle,
} from 'react-icons/fi'
import { useAuthContext } from '@/context/useAuthContext'
import CandidateProfile from './CandidateProfile'
import { downloadCsv } from '../components/csv'
import {
  STATUSES, collegeFullName, collegeLabel, formatDate, initials, plural, statusClass,
  type Candidate, type CandidateStatus, type JobOption,
} from './types'
import PageLoader, { useFirstLoad } from '../components/PageLoader'
import './candidates.css'

const PAGE_SIZE = 100
const emptyNewCandidate = { studentId: '', jobId: '', name: '', email: '', phone: '', skills: '', experience: '', location: '', status: '' }

const RING = 2 * Math.PI * 40
const TotalScore = ({ score }: { score: number }) => {
  const [level, label] = score >= 75 ? ['strong', 'Strong'] : score >= 50 ? ['good', 'Good'] : ['low', 'Needs practice']
  return (
    <div className={`hrc-total ${level}`}>
      <div className="hrc-ring">
        <svg viewBox="0 0 96 96" aria-hidden="true">
          <circle cx={48} cy={48} r={40} />
          {score > 0 && <circle cx={48} cy={48} r={40} className="value" strokeDasharray={`${(score / 100) * RING} ${RING}`} />}
        </svg>
        <strong>{score}</strong>
      </div>
      <span className="hrc-level">{label}</span>
    </div>
  )
}

const HRCandidatesPage = () => {
  const baseURL = import.meta.env.VITE_API_BASE_URL as string
  const navigate = useNavigate()
  const { user } = useAuthContext()
  const token = (user as any)?.token as string | undefined

  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [jobs, setJobs] = useState<JobOption[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const [activeTab, setActiveTab] = useState<'All' | CandidateStatus>('All')
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') || '') // set by the dashboard's search box
  const [page, setPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)
  const [filterJob, setFilterJob] = useState(searchParams.get('job') || '') // set by the applicant count on Jobs
  const [filterCollege, setFilterCollege] = useState('')
  const [filterSkill, setFilterSkill] = useState('')
  const [minScore, setMinScore] = useState(0)
  const [sortBy, setSortBy] = useState<'date' | 'score'>('score')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [openMenu, setOpenMenu] = useState<{ candidate: Candidate; rect: DOMRect } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  const [showAdd, setShowAdd] = useState(searchParams.has('add')) // opened from the Pipeline page
  const [newCandidate, setNewCandidate] = useState(emptyNewCandidate)
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')

  const fetchAll = useCallback(() => {
    if (!baseURL || !token) return
    setLoading(true)
    const get = (path: string) => fetch(`${baseURL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
    Promise.all([get('/candidates'), get('/jobs')])
      .then(([c, j]) => { setCandidates(Array.isArray(c) ? c : []); setJobs(Array.isArray(j) ? j : []); setLoadError(false) })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false))
  }, [baseURL, token])

  useEffect(fetchAll, [fetchAll])

  useEffect(() => {
    setPage(1)
    setSelectedIds(new Set())
  }, [activeTab, search, filterJob, filterCollege, filterSkill, minScore])

  // ── Lists and counts ──
  const counts = useMemo(() => {
    const c: Record<string, number> = { applied: 0, month: 0 }
    const now = new Date()
    candidates.forEach(cd => {
      if (cd.status) c[cd.status] = (c[cd.status] || 0) + 1
      if (!cd.hasApplied) return
      c.applied += 1
      const d = new Date(cd.appliedOn || cd.createdAt || 0)
      if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) c.month += 1
    })
    return c
  }, [candidates])

  const colleges = useMemo(() => {
    const m = new Map<string, { label: string; text: string; hasSite: boolean; count: number }>()
    candidates.forEach(({ college }) => {
      const label = collegeLabel(college)
      if (!label) return
      const full = collegeFullName(college)
      // "ACEM - Aditya College of Engineering"
      const text = full && full.toLowerCase() !== label.toLowerCase() ? `${label} - ${full}` : label
      const row = m.get(label) || { label, text, hasSite: !!college?.short, count: 0 }
      row.count += 1
      m.set(label, row)
    })
    // Names typed by students without a college site come last.
    return [...m.values()].sort((a, b) => Number(b.hasSite) - Number(a.hasSite) || a.label.localeCompare(b.label))
  }, [candidates])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const skill = filterSkill.trim().toLowerCase()
    return candidates.filter(cd => {
      if (activeTab === 'Applied' && !cd.hasApplied) return false
      if (activeTab !== 'All' && activeTab !== 'Applied' && cd.status !== activeTab) return false
      if (q && ![cd.name, cd.email, cd.jobTitle, collegeLabel(cd.college), collegeFullName(cd.college), ...(cd.skills || [])]
        .some(v => (v || '').toLowerCase().includes(q))) return false
      if (filterJob && cd.jobId !== filterJob) return false
      if (filterCollege && collegeLabel(cd.college) !== filterCollege) return false
      if (skill && !(cd.skills || []).some(s => s.toLowerCase().includes(skill))) return false
      if (minScore > 0 && (cd.score == null || cd.score < minScore)) return false
      return true
    }).sort((a, b) => {
      const value = (c: Candidate) => (sortBy === 'score' ? c.score ?? -1 : new Date(c.appliedOn || c.createdAt || 0).getTime())
      return sortDir === 'desc' ? value(b) - value(a) : value(a) - value(b)
    })
  }, [candidates, activeTab, search, filterJob, filterCollege, filterSkill, minScore, sortBy, sortDir])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const paged = useMemo(() => filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE), [filtered, current])

  // Pages are long, so a new page starts from its first row.
  const cardRef = useRef<HTMLDivElement>(null)
  const goTo = (p: number) => { setPage(p); cardRef.current?.scrollIntoView({ block: 'start' }) }

  const activeFilterCount = [filterJob, filterCollege, filterSkill].filter(Boolean).length + (minScore > 0 ? 1 : 0)
  const resetFilters = () => { setFilterJob(''); setFilterCollege(''); setFilterSkill(''); setMinScore(0) }
  const sort = (by: 'date' | 'score') => {
    if (sortBy === by) setSortDir(d => (d === 'desc' ? 'asc' : 'desc'))
    else { setSortBy(by); setSortDir('desc') }
    setPage(1)
  }

  // ── Actions ──
  const changeStatus = async (cd: Candidate, status: CandidateStatus) => {
    setOpenMenu(null)
    setActionError('')
    setBusy(true)
    try {
      const res = await fetch(`${baseURL}/candidates/${cd._id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        // Leaving "Rejected" must also clear the pipeline board's rejected mark, and the reverse.
        body: JSON.stringify({ status, isRejected: status === 'Rejected' }),
      })
      if (!res.ok) throw new Error()
      setCandidates(prev => prev.map(c => (c._id === cd._id ? { ...c, status } : c)))
      if (status === 'Hired' || cd.selected) fetchAll() // updates "Selected" on all of this student's rows
    } catch {
      setActionError(`Could not change the status of ${cd.name}. Try again.`)
    } finally {
      setBusy(false)
    }
  }

  const removeCandidates = async (ids: string[], question: string) => {
    setOpenMenu(null)
    if (!window.confirm(question)) return
    setActionError('')
    setBusy(true)
    const done = await Promise.all(ids.map(id =>
      fetch(`${baseURL}/candidates/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.ok).catch(() => false)))
    const removed = ids.filter((_, i) => done[i])
    if (removed.length < ids.length) setActionError(`Removed ${removed.length} of ${plural(ids.length, 'candidate')}. Try the rest again.`)
    setSelectedIds(new Set())
    setBusy(false)
    if (removed.length) fetchAll()
  }

  // A student who has not applied has no candidate record yet. Shortlisting makes
  // one, which needs a job, so this opens the Add form with their details filled in.
  const shortlistFromPool = (cd: Candidate) => {
    setOpenMenu(null)
    setViewId(null)
    setAddError('')
    setNewCandidate({
      studentId: cd.studentId || '', jobId: '', name: cd.name, email: cd.email || '', phone: cd.phone || '',
      skills: (cd.skills || []).join(', '), experience: cd.experience || '', location: cd.location || '', status: 'Shortlisted',
    })
    setShowAdd(true)
  }

  const closeAdd = () => { setShowAdd(false); setAddError(''); setNewCandidate(emptyNewCandidate) }

  const handleAdd = async () => {
    if (!newCandidate.jobId || !newCandidate.name.trim()) {
      setAddError('Choose a job and enter the candidate name.')
      return
    }
    setAdding(true)
    setAddError('')
    try {
      const res = await fetch(`${baseURL}/candidates`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(newCandidate),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Could not add the candidate. Try again.')
      closeAdd()
      fetchAll()
    } catch (e: any) {
      setAddError(e.message)
    } finally {
      setAdding(false)
    }
  }

  const view = (cd: Candidate) => { setActionError(''); setViewId(cd._id) }
  const schedule = (cd: Candidate) => navigate(`/hr/interviews?schedule=${cd._id}`)

  const exportCsv = () => {
    const header = ['Name', 'College', 'Phone', 'Email', 'Job', 'Skills', 'Total score', 'Status', 'Selected by', 'Applied on']
    const rows = filtered.map(cd => [
      cd.name, collegeLabel(cd.college), cd.phone || '', cd.email || '', cd.jobTitle || '', (cd.skills || []).join('; '),
      cd.score ?? '', cd.status || 'Not applied', cd.selected ? cd.selected.company || 'Already selected' : '', cd.appliedOn ? formatDate(cd.appliedOn) : '',
    ])
    downloadCsv('candidates.csv', [header, ...rows])
  }

  const viewed = candidates.find(c => c._id === viewId)
  // Only real candidates can be removed; students who have not applied have no record.
  const selectable = paged.filter(c => c.hasApplied)
  // Ticking is only for removing several candidates at once, so "All students" has no tick boxes.
  const showTicks = activeTab !== 'All' && selectable.length > 0
  const columns = showTicks ? 9 : 8
  const allSelected = selectable.length > 0 && selectable.every(c => selectedIds.has(c._id))
  const toggle = (ids: string[], on: boolean) => setSelectedIds(prev => {
    const next = new Set(prev)
    ids.forEach(id => (on ? next.add(id) : next.delete(id)))
    return next
  })

  const TABS: { key: 'All' | CandidateStatus; label: string; count: number; Icon: typeof FiUsers }[] = [
    { key: 'All', label: 'All students', count: candidates.length, Icon: FiUsers },
    { key: 'Applied', label: 'Candidates', count: counts.applied, Icon: FiFileText },
    { key: 'Shortlisted', label: 'Shortlisted', count: counts.Shortlisted || 0, Icon: FiStar },
    { key: 'Interview', label: 'Interview', count: counts.Interview || 0, Icon: FiCalendar },
    { key: 'Hired', label: 'Hired', count: counts.Hired || 0, Icon: FiAward },
    { key: 'Rejected', label: 'Rejected', count: counts.Rejected || 0, Icon: FiXCircle },
  ]

  const SortHead = ({ by, children }: { by: 'date' | 'score'; children: string }) => (
    <button type="button" className="hrc-sort" onClick={() => sort(by)}>
      {children} {sortBy === by && (sortDir === 'desc' ? <FiArrowDown size={12} /> : <FiArrowUp size={12} />)}
    </button>
  )

  const field = (key: keyof typeof emptyNewCandidate, label: string, placeholder: string) => (
    <label>{label}
      <input value={newCandidate[key]} placeholder={placeholder} onChange={e => setNewCandidate(f => ({ ...f, [key]: e.target.value }))} />
    </label>
  )

  const firstLoad = useFirstLoad(loading)
  if (firstLoad) return <PageLoader label="Loading candidates…" />

  return (
    <div className="hrc">
      <div className="hrc-top">
        <div>
          <h1>Candidates</h1>
          <p>
            {loading && !candidates.length ? 'Loading…' : `${plural(candidates.length, 'student')} from ${plural(colleges.filter(c => c.hasSite).length, 'college')} · ${plural(counts.month, 'new candidate')} this month`}
          </p>
        </div>
        <div className="hrc-actions">
          <button type="button" className="hrc-btn" onClick={exportCsv} disabled={!filtered.length}><FiDownload size={14} /> Export</button>
          <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => { setNewCandidate(emptyNewCandidate); setShowAdd(true) }}><FiPlus size={15} /> Add candidate</button>
        </div>
      </div>

      {loadError && <div className="hrc-error" role="alert">Could not load candidates. <button type="button" onClick={fetchAll}>Try again</button></div>}
      {actionError && !viewed && <div className="hrc-error" role="alert">{actionError}</div>}

      <div className="hrc-tabs">
        {TABS.map(({ key, label, count, Icon }) => (
          <button key={key} type="button" aria-pressed={activeTab === key} onClick={() => setActiveTab(key)}>
            <i><Icon size={17} /></i>
            <span><strong>{count.toLocaleString('en-IN')}</strong>{label}</span>
          </button>
        ))}
      </div>

      <div className="hrc-card" ref={cardRef}>
        <div className="hrc-tools">
          <div className="hrc-search">
            <FiSearch size={14} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, college, job or skill" aria-label="Search candidates" />
          </div>
          <select value={filterCollege} onChange={e => setFilterCollege(e.target.value)} aria-label="College">
            <option value="">All colleges</option>
            {colleges.map(c => <option key={c.label} value={c.label}>{c.text} ({c.count})</option>)}
          </select>
          <div className="hrc-filter-wrap" onKeyDown={e => { if (e.key === 'Escape') setShowFilters(false) }}>
            <button type="button" className="hrc-btn" aria-expanded={showFilters} onClick={() => setShowFilters(v => !v)}>
              <FiFilter size={13} /> Filters{activeFilterCount ? ` (${activeFilterCount})` : ''} <FiChevronDown size={14} />
            </button>
            {showFilters && (
              <>
                <div className="hrc-filter-back" onClick={() => setShowFilters(false)} />
                <div className="hrc-filters">
                  <label>Job
                    <select value={filterJob} onChange={e => setFilterJob(e.target.value)}>
                      <option value="">All jobs</option>
                      {jobs.map(j => <option key={j._id} value={j._id}>{j.title}</option>)}
                      {/* A job that has closed is not in the list */}
                      {filterJob && !jobs.some(j => j._id === filterJob) && <option value={filterJob}>{candidates.find(c => c.jobId === filterJob)?.jobTitle || 'Closed job'}</option>}
                    </select>
                  </label>
                  <label>Total score
                    <select value={minScore} onChange={e => setMinScore(Number(e.target.value))}>
                      <option value={0}>Any score</option>
                      {[10, 20, 30, 40, 50, 60, 75, 90].map(n => <option key={n} value={n}>{n} or more</option>)}
                    </select>
                  </label>
                  <label>Skill
                    <input value={filterSkill} onChange={e => setFilterSkill(e.target.value)} placeholder="e.g. React" />
                  </label>
                  <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => setShowFilters(false)}>Show {plural(filtered.length, 'student')}</button>
                </div>
              </>
            )}
          </div>
          {activeFilterCount > 0 && <button type="button" className="hrc-link" onClick={resetFilters}>Clear filters</button>}
        </div>

        {selectedIds.size > 0 && (
          <div className="hrc-selected">
            <strong>{selectedIds.size} selected</strong>
            <button type="button" className="hrc-link" onClick={() => setSelectedIds(new Set())}>Clear</button>
            <button type="button" className="hrc-btn hrc-btn-danger" disabled={busy}
              onClick={() => removeCandidates([...selectedIds], `Remove ${plural(selectedIds.size, 'candidate')}? This cannot be undone.`)}>
              <FiTrash2 size={13} /> Remove
            </button>
          </div>
        )}

        <div className="hrc-scroll" onScroll={() => setOpenMenu(null)}>
          <table className="hrc-table">
            <thead>
              <tr>
                {showTicks && <th className="hrc-tick"><input type="checkbox" aria-label="Select all on this page" checked={allSelected} onChange={() => toggle(selectable.map(c => c._id), !allSelected)} /></th>}
                <th>Student</th>
                <th>College</th>
                <th title="Overall practice score for the last 30 days, out of 100"><SortHead by="score">Total score</SortHead></th>
                <th>Job</th>
                <th>Status</th>
                <th title="Whether any company has already hired this student">Selected</th>
                <th><SortHead by="date">Applied</SortHead></th>
                <th><span className="hrc-sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && !candidates.length && Array.from({ length: 6 }, (_, i) => (
                <tr key={i}><td colSpan={columns}><div className="hrc-skeleton" /></td></tr>
              ))}
              {!loading && !loadError && paged.length === 0 && (
                <tr><td colSpan={columns} className="hrc-empty">No students match. Try another search, tab or filter.</td></tr>
              )}
              {paged.map(cd => (
                <tr key={cd._id}>
                  {showTicks && <td className="hrc-tick"><input type="checkbox" aria-label={`Select ${cd.name}`} checked={selectedIds.has(cd._id)} onChange={e => toggle([cd._id], e.target.checked)} /></td>}
                  <td>
                    <div className="hrc-person">
                      <div className="hrc-avatar">{initials(cd.name)}</div>
                      <div>
                        <button type="button" className="hrc-name" onClick={() => view(cd)}>{cd.name}</button>
                        <small title={cd.email}>{cd.email || cd.phone}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    {cd.college?.short
                      ? <span className="hrc-college" title={`${collegeFullName(cd.college)} (${cd.college.domain})`}>{cd.college.short}</span>
                      : <span className="hrc-college-typed" title={cd.college?.name}>{cd.college?.name || '—'}</span>}
                  </td>
                  <td>
                    {cd.score == null ? <span className="hrc-none">No score yet</span> : <TotalScore score={Math.round(cd.score)} />}
                  </td>
                  <td className="hrc-job">{cd.jobTitle || <span className="hrc-none">Not applied</span>}</td>
                  <td>{cd.status
                    ? <><span className={statusClass(cd.status)}>{cd.status}</span>{cd.pipelineStage && cd.pipelineStage !== cd.status && cd.status !== 'Rejected' && <small>{cd.pipelineStage}</small>}</>
                    : <span className="hrc-none">—</span>}
                  </td>
                  <td>{cd.selected
                    ? <span title={cd.selected.jobTitle}><span className="hrc-status hrc-status-hired">Already selected</span>{cd.selected.company && <small>by {cd.selected.company}</small>}</span>
                    : <span className="hrc-none">Not yet</span>}
                  </td>
                  <td className="hrc-date">{formatDate(cd.appliedOn)}</td>
                  <td className="hrc-row-actions">
                    <button type="button" className="hrc-btn" aria-label={`View progress of ${cd.name}`} onClick={() => view(cd)}><FiEye size={14} /> View</button>
                    <button type="button" className="hrc-icon" aria-label={`Actions for ${cd.name}`} aria-haspopup="menu"
                      onClick={e => setOpenMenu({ candidate: cd, rect: e.currentTarget.getBoundingClientRect() })}>
                      <FiMoreVertical size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hrc-pages">
          <span>{filtered.length ? `${(current - 1) * PAGE_SIZE + 1} to ${Math.min(current * PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString('en-IN')}` : '0 students'}</span>
          <div>
            <button type="button" className="hrc-btn" disabled={current === 1} onClick={() => goTo(current - 1)}><FiChevronLeft size={14} /> Previous</button>
            <span>Page {current} of {pageCount}</span>
            <button type="button" className="hrc-btn" disabled={current === pageCount} onClick={() => goTo(current + 1)}>Next <FiChevronRight size={14} /></button>
          </div>
        </div>
      </div>

      {openMenu && createPortal(
        <div className="hrc">
          <div className="hrc-menu-back" onClick={() => setOpenMenu(null)} />
          <div className="hrc-menu" role="menu" style={{
            left: Math.max(8, openMenu.rect.right - 200),
            ...(openMenu.rect.bottom > window.innerHeight - 330
              ? { bottom: window.innerHeight - openMenu.rect.top + 4 }
              : { top: openMenu.rect.bottom + 4 }),
          }}>
            {openMenu.candidate.hasApplied ? (
              <>
                <button type="button" role="menuitem" onClick={() => schedule(openMenu.candidate)}><FiCalendar size={13} /> Schedule interview</button>
                <div>Change status to</div>
                {STATUSES.filter(s => s !== openMenu.candidate.status).map(s => (
                  <button key={s} type="button" role="menuitem" disabled={busy} onClick={() => changeStatus(openMenu.candidate, s)}>{s}</button>
                ))}
                <button type="button" role="menuitem" className="danger" onClick={() => removeCandidates([openMenu.candidate._id], `Remove ${openMenu.candidate.name} from ${openMenu.candidate.jobTitle || 'candidates'}? This cannot be undone.`)}><FiTrash2 size={13} /> Remove</button>
              </>
            ) : (
              <button type="button" role="menuitem" onClick={() => shortlistFromPool(openMenu.candidate)}><FiCheckCircle size={13} /> Shortlist for a job</button>
            )}
          </div>
        </div>,
        document.body
      )}

      {viewed && token && (
        <CandidateProfile
          candidate={viewed}
          job={jobs.find(j => j._id === viewed.jobId)}
          busy={busy}
          error={actionError}
          baseURL={baseURL}
          token={token}
          onClose={() => setViewId(null)}
          onStatus={changeStatus}
          onShortlistFromPool={shortlistFromPool}
          onSchedule={schedule}
        />
      )}

      {showAdd && createPortal(
        <div className="hrc hrc-modal">
          <div role="dialog" aria-modal="true" aria-label="Add candidate">
            <div className="hrc-modal-head">
              <div>
                <h2>{newCandidate.studentId ? `Shortlist ${newCandidate.name}` : 'Add candidate'}</h2>
                <p>{newCandidate.studentId ? 'Choose the job. Their progress stays linked.' : 'For referrals and people without an Eklav account.'}</p>
              </div>
              <button type="button" className="hrc-icon" onClick={closeAdd} aria-label="Close"><FiX size={18} /></button>
            </div>
            <div className="hrc-form">
              {addError && <div className="hrc-error" role="alert">{addError}</div>}
              <label>Job
                <select value={newCandidate.jobId} onChange={e => setNewCandidate(f => ({ ...f, jobId: e.target.value }))}>
                  <option value="">Choose a job</option>
                  {jobs.filter(j => (j.status || 'Active') === 'Active').map(j => <option key={j._id} value={j._id}>{j.title}</option>)}
                </select>
              </label>
              {!newCandidate.studentId && (
                <>
                  {field('name', 'Name', 'Full name')}
                  <div className="hrc-form-2">{field('phone', 'Phone (optional)', '+91')}{field('email', 'Email (optional)', 'name@example.com')}</div>
                  <div className="hrc-form-2">{field('experience', 'Experience (optional)', 'e.g. 2 years')}{field('location', 'Location (optional)', 'City')}</div>
                  {field('skills', 'Skills, separated by commas (optional)', 'React, Node.js')}
                </>
              )}
            </div>
            <div className="hrc-panel-foot">
              <button type="button" className="hrc-btn" onClick={closeAdd}>Cancel</button>
              <button type="button" className="hrc-btn hrc-btn-primary" onClick={handleAdd} disabled={adding}>{adding ? 'Saving…' : newCandidate.studentId ? 'Shortlist' : 'Add candidate'}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

export default HRCandidatesPage
