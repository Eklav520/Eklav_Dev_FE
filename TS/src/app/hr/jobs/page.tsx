import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import {
  FiBriefcase, FiCheckCircle, FiChevronDown, FiChevronLeft, FiChevronRight, FiClock, FiEdit2, FiEye, FiFileText,
  FiFilter, FiLayers, FiMoreVertical, FiPauseCircle, FiPlus, FiRotateCcw, FiSearch, FiTrash2, FiXCircle,
} from 'react-icons/fi'
import { useAuthContext } from '@/context/useAuthContext'
import { formatDate, plural, type Candidate } from '../candidates/types'
import { dateInput } from '../interviews/types'
import JobDetail from './JobDetail'
import { NO_APPLICANTS, STATE, STATUSES, closingNote, jobCode, stateOf, type Applicants, type Job, type JobState, type JobStatus } from './types'
import PageLoader, { useFirstLoad } from '../components/PageLoader'
import '../candidates/candidates.css'
import '../dashboard/dashboard.css'
import './jobs.css'

const PAGE_SIZE = 20
const COLUMNS = 8
const WEEK = 7 * 864e5
const TABS: { key: 'All' | JobState; label: string; Icon: typeof FiLayers }[] = [
  { key: 'All', label: 'All jobs', Icon: FiLayers },
  { key: 'Active', label: 'Active', Icon: FiCheckCircle },
  { key: 'Draft', label: 'Drafts', Icon: FiFileText },
  { key: 'On Hold', label: 'On hold', Icon: FiPauseCircle },
  { key: 'Closed', label: 'Closed', Icon: FiXCircle },
  { key: 'Expired', label: 'Expired', Icon: FiClock },
]
const NO_FILTERS = { department: '', location: '', type: '', mode: '' }

const unique = (list: (string | undefined)[]) => [...new Set(list.map(v => v?.trim()).filter((v): v is string => !!v))].sort()

/** The five most common values, with everything else added up in one last row. */
const topValues = (list: (string | undefined)[], missing: string) => {
  const counts = new Map<string, number>()
  list.forEach(v => { const k = v?.trim() || missing; counts.set(k, (counts.get(k) || 0) + 1) })
  const rows = [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count)
  if (rows.length <= 5) return rows
  return [...rows.slice(0, 4), { label: 'Others', count: rows.slice(4).reduce((n, r) => n + r.count, 0) }]
}

const Measures = ({ title, rows }: { title: string; rows: { label: string; count: number }[] }) => {
  const max = Math.max(1, ...rows.map(r => r.count))
  return (
    <div className="hrd-card">
      <div className="hrd-card-head"><h2>{title}</h2></div>
      <div className="hrd-measures">
        {rows.map(r => (
          <div key={r.label}>
            <div><span>{r.label}</span><b>{plural(r.count, 'job')}</b></div>
            <div className="hrd-track"><div style={{ width: `${(r.count / max) * 100}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  )
}

const HRJobsPage = () => {
  const navigate = useNavigate()
  const baseURL = import.meta.env.VITE_API_BASE_URL as string
  const { user } = useAuthContext()
  const token = (user as any)?.token as string

  const [jobs, setJobs] = useState<Job[]>([])
  const [applied, setApplied] = useState<Candidate[] | null>(null) // null until loaded
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0) // goes up after a change, to load again
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [tab, setTab] = useState<'All' | JobState>('All')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)

  const [openMenu, setOpenMenu] = useState<{ job: Job; rect: DOMRect } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [reopen, setReopen] = useState<{ job: Job; date: string } | null>(null)
  const [deleting, setDeleting] = useState<Job | null>(null)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const get = (path: string) => fetch(`${baseURL}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
    // The list leaves out jobs past their closing date; closed=1 gives those.
    Promise.all([get('/jobs'), get('/jobs?closed=1')])
      .then(([open, expired]: Job[][]) => {
        setJobs([...open, ...expired].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()))
        setFailed(false)
        setLoading(false)
      })
      .catch(() => { if (!controller.signal.aborted) { setFailed(true); setLoading(false) } })
    return () => controller.abort()
  }, [baseURL, token, version])

  // The same people as on the Candidates page, so the counts match. Slower, so the jobs don't wait for it.
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    fetch(`${baseURL}/candidates`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((list: Candidate[]) => setApplied(list.filter(c => c.hasApplied && c.jobId)))
      .catch(() => { if (!controller.signal.aborted) setError('Could not load the applicant counts. Refresh the page to try again.') })
    return () => controller.abort()
  }, [baseURL, token])

  useEffect(() => { setPage(1) }, [tab, search, filters])

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: jobs.length }
    jobs.forEach(j => { const s = stateOf(j); c[s] = (c[s] || 0) + 1 })
    return c
  }, [jobs])

  const byJob = useMemo(() => {
    if (!applied) return null
    const m = new Map<string, Applicants>()
    applied.forEach(c => {
      const a = m.get(c.jobId!) || { ...NO_APPLICANTS }
      const rejected = c.status === 'Rejected'
      const hired = !rejected && (c.status === 'Hired' || /join/i.test(c.pipelineStage || ''))
      a.total += 1
      if (Date.now() - new Date(c.appliedOn || c.createdAt || 0).getTime() < WEEK) a.thisWeek += 1
      if (hired) a.hired += 1
      else if (!rejected) a.inProcess += 1
      m.set(c.jobId!, a)
    })
    return m
  }, [applied])
  const applicantsOf = (id: string) => (byJob ? byJob.get(id) || NO_APPLICANTS : null)

  const months = useMemo(() => {
    const now = new Date()
    const known = new Set(jobs.map(j => j._id))
    const list = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
      return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('en-IN', { month: 'short' }), count: 0 }
    })
    applied?.forEach(c => {
      const d = new Date(c.appliedOn || c.createdAt || '')
      const month = known.has(c.jobId!) && list.find(m => m.key === `${d.getFullYear()}-${d.getMonth()}`)
      if (month) month.count += 1
    })
    return list
  }, [applied, jobs])
  const monthTotal = months.reduce((n, m) => n + m.count, 0)
  const monthMax = Math.max(1, ...months.map(m => m.count))

  const options = useMemo(() => ({
    department: unique(jobs.map(j => j.department)),
    location: unique(jobs.map(j => j.location)),
    type: unique(jobs.flatMap(j => j.employmentType || [])),
    mode: unique(jobs.map(j => j.workMode)),
  }), [jobs])
  const activeFilters = Object.values(filters).filter(Boolean).length

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return jobs.filter(j =>
      (tab === 'All' || stateOf(j) === tab) &&
      (!q || [j.title, j.department, j.location, j.company, jobCode(j._id)].some(v => v?.toLowerCase().includes(q))) &&
      (!filters.department || j.department?.trim() === filters.department) &&
      (!filters.location || j.location?.trim() === filters.location) &&
      (!filters.type || !!j.employmentType?.some(t => t.trim() === filters.type)) &&
      (!filters.mode || j.workMode === filters.mode))
  }, [jobs, tab, search, filters])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const shownPage = Math.min(page, pageCount)
  const shown = filtered.slice((shownPage - 1) * PAGE_SIZE, shownPage * PAGE_SIZE)

  const send = async (job: Job, method: 'PUT' | 'DELETE', values: Record<string, string>, fallback: string) => {
    setError('')
    setBusy(true)
    try {
      const body = new FormData()
      Object.entries(values).forEach(([k, v]) => body.append(k, v))
      const res = await fetch(`${baseURL}/jobs/${job._id}`, {
        method, headers: { Authorization: `Bearer ${token}` }, body: method === 'PUT' ? body : undefined,
      })
      if (!res.ok) {
        const reply = await res.json().catch(() => null)
        throw new Error(reply?.error || fallback)
      }
      setVersion(v => v + 1)
      return true
    } catch (e) {
      setError(e instanceof Error && e.message !== 'Failed to fetch' ? e.message : fallback)
      return false
    } finally {
      setBusy(false)
    }
  }

  const changeStatus = (job: Job, status: JobStatus) => {
    setOpenMenu(null)
    send(job, 'PUT', { status }, 'Could not change the status. Try again.')
  }
  const startReopen = (job: Job) => {
    setOpenMenu(null)
    setError('')
    setViewId(null)
    const date = new Date()
    date.setDate(date.getDate() + 30)
    setReopen({ job, date: dateInput(date) })
  }

  const closeDetail = useCallback(() => setViewId(null), [])
  const viewJob = jobs.find(j => j._id === viewId)
  const modalOpen = !!(reopen || deleting)

  useEffect(() => {
    if (!openMenu && !modalOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpenMenu(null); setReopen(null); setDeleting(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openMenu, modalOpen])

  const deletingCount = deleting ? applicantsOf(deleting._id)?.total || 0 : 0

  const firstLoad = useFirstLoad(loading)
  if (firstLoad) return <PageLoader label="Loading jobs…" />

  return (
    <div className="hrc">
      <div className="hrc-top">
        <div>
          <h1>Jobs</h1>
          <p>Post jobs, follow their applicants and see when they close.</p>
        </div>
        <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => navigate('/hr/jobs/create')}><FiPlus size={15} /> Create job</button>
      </div>

      {failed && <div className="hrc-error" role="alert">Could not load the jobs. <button type="button" onClick={() => setVersion(v => v + 1)}>Try again</button></div>}
      {error && !modalOpen && <div className="hrc-error" role="alert">{error}</div>}

      <div className="hrc-tabs">
        {TABS.map(({ key, label, Icon }) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            <i><Icon size={17} /></i>
            <span><strong>{(counts[key] || 0).toLocaleString('en-IN')}</strong>{label}</span>
          </button>
        ))}
      </div>

      <div className="hrc-card">
        <div className="hrc-tools">
          <div className="hrc-search">
            <FiSearch size={14} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search title, department, location or job ID" aria-label="Search jobs" />
          </div>
          <div className="hrc-filter-wrap" onKeyDown={e => { if (e.key === 'Escape') setShowFilters(false) }}>
            <button type="button" className="hrc-btn" aria-expanded={showFilters} onClick={() => setShowFilters(v => !v)}>
              <FiFilter size={13} /> Filters{activeFilters ? ` (${activeFilters})` : ''} <FiChevronDown size={14} />
            </button>
            {showFilters && (
              <>
                <div className="hrc-filter-back" onClick={() => setShowFilters(false)} />
                <div className="hrc-filters">
                  {([['department', 'Department', 'All departments'], ['location', 'Location', 'All locations'], ['type', 'Job type', 'All job types'], ['mode', 'Work mode', 'All work modes']] as const).map(([key, label, all]) => (
                    <label key={key}>{label}
                      <select value={filters[key]} onChange={e => setFilters(f => ({ ...f, [key]: e.target.value }))}>
                        <option value="">{all}</option>
                        {options[key].map(o => <option key={o}>{o}</option>)}
                      </select>
                    </label>
                  ))}
                  <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => setShowFilters(false)}>Show {plural(filtered.length, 'job')}</button>
                </div>
              </>
            )}
          </div>
          {activeFilters > 0 && <button type="button" className="hrc-link" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>}
        </div>

        <div className="hrc-scroll" onScroll={() => setOpenMenu(null)}>
          <table className="hrc-table">
            <thead>
              <tr><th>Job</th><th>Department</th><th>Location</th><th>Applicants</th><th>Hired</th><th>Closing date</th><th>Status</th><th><span className="hrc-sr">Actions</span></th></tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 5 }, (_, i) => (
                <tr key={i}><td colSpan={COLUMNS}><div className="hrc-skeleton" /></td></tr>
              ))}
              {!loading && !failed && !shown.length && (
                <tr>
                  <td colSpan={COLUMNS} className="hrc-empty">
                    {jobs.length ? 'No jobs match. Try another tab, search or filter.' : (
                      <div className="hrj-empty">
                        <i><FiBriefcase size={23} /></i>
                        <h3>Post your first job</h3>
                        <span>Students can apply as soon as it is published, and their applications appear here.</span>
                        <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => navigate('/hr/jobs/create')}><FiPlus size={15} /> Create job</button>
                      </div>
                    )}
                  </td>
                </tr>
              )}
              {!loading && shown.map(job => {
                const state = stateOf(job)
                const people = applicantsOf(job._id)
                const openings = job.numberOfOpenings || 1
                const soon = closingNote(job)
                return (
                  <tr key={job._id}>
                    <td>
                      <div className="hrj-title">
                        <i><FiBriefcase size={16} /></i>
                        <div>
                          <button type="button" className="hrc-name" onClick={() => setViewId(job._id)}>{job.title}</button>
                          <small>{[jobCode(job._id), job.employmentType?.[0], job.workMode].filter(Boolean).join(' · ')}</small>
                        </div>
                      </div>
                    </td>
                    <td>{job.department || <span className="hrc-none">—</span>}</td>
                    <td>{job.location || <span className="hrc-none">—</span>}</td>
                    <td className="hrj-people">
                      {!people ? (applied === null && error ? <span className="hrc-none">—</span> : <div className="hrc-skeleton" />) : people.total ? (
                        <>
                          <button type="button" className="hrc-link" aria-label={`See ${plural(people.total, 'applicant')} for ${job.title}`} onClick={() => navigate(`/hr/candidates?job=${job._id}`)}>{people.total.toLocaleString('en-IN')}</button>
                          {people.thisWeek > 0 && <small>{people.thisWeek} this week</small>}
                        </>
                      ) : <strong>0</strong>}
                    </td>
                    <td>
                      {people && (
                        <div className="hrj-hired">
                          {people.hired} of {openings}
                          <div aria-hidden="true"><div style={{ width: `${Math.min(100, (people.hired / openings) * 100)}%` }} /></div>
                        </div>
                      )}
                    </td>
                    <td className="hrj-close">
                      {job.expiryDate ? formatDate(job.expiryDate) : <span className="hrc-none">Not set</span>}
                      {soon ? <small className="hrj-soon">{soon}</small> : <small>Created {formatDate(job.createdAt)}</small>}
                    </td>
                    <td><span className={`hrc-status hrc-status-${STATE[state].pill}`}>{STATE[state].label}</span></td>
                    <td className="hrc-row-actions">
                      <button type="button" className="hrc-btn" aria-label={`View ${job.title}`} onClick={() => setViewId(job._id)}><FiEye size={14} /> View</button>
                      <button type="button" className="hrc-icon" aria-label={`More actions for ${job.title}`} aria-haspopup="menu" disabled={busy}
                        onClick={e => setOpenMenu({ job, rect: e.currentTarget.getBoundingClientRect() })}><FiMoreVertical size={16} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {jobs.length > 0 && (
          <div className="hrc-pages">
            <span>{filtered.length ? `${(shownPage - 1) * PAGE_SIZE + 1} to ${Math.min(shownPage * PAGE_SIZE, filtered.length)} of ${plural(filtered.length, 'job')}` : '0 jobs'}</span>
            {pageCount > 1 && (
              <div>
                <button type="button" className="hrc-btn" disabled={shownPage === 1} onClick={() => setPage(shownPage - 1)}><FiChevronLeft size={14} /> Previous</button>
                <span>Page {shownPage} of {pageCount}</span>
                <button type="button" className="hrc-btn" disabled={shownPage === pageCount} onClick={() => setPage(shownPage + 1)}>Next <FiChevronRight size={14} /></button>
              </div>
            )}
          </div>
        )}
      </div>

      {jobs.length > 0 && (
        <div className="hrd hrd-row hrd-row-3 hrj-summary">
          <div className="hrd-card">
            <div className="hrd-card-head"><h2>Applications</h2><span className="hrj-note">{applied ? `${monthTotal.toLocaleString('en-IN')} in 6 months` : ''}</span></div>
            {!applied ? <div className="hrd-empty">{error ? 'Not available right now.' : 'Loading…'}</div> : monthTotal === 0 ? (
              <div className="hrd-empty">No applications in the last 6 months. <Link to="/hr/candidates">Find candidates</Link></div>
            ) : (
              <ul className="hrj-months">
                {months.map(m => (
                  <li key={m.key}>
                    <b>{m.count}</b>
                    <div className={m.count ? '' : 'zero'} style={{ height: (m.count / monthMax) * 110 }} />
                    <span>{m.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Measures title="Jobs by department" rows={topValues(jobs.map(j => j.department), 'No department')} />
          <Measures title="Jobs by location" rows={topValues(jobs.map(j => j.location), 'No location')} />
        </div>
      )}

      {openMenu && createPortal(
        <div className="hrc">
          <div className="hrc-menu-back" onClick={() => setOpenMenu(null)} />
          <div className="hrc-menu" role="menu" style={{
            left: Math.max(8, openMenu.rect.right - 200),
            ...(openMenu.rect.bottom > window.innerHeight - 260
              ? { bottom: window.innerHeight - openMenu.rect.top + 4 }
              : { top: openMenu.rect.bottom + 4 }),
          }}>
            {openMenu.job.isExpired ? (
              <button type="button" role="menuitem" onClick={() => startReopen(openMenu.job)}><FiRotateCcw size={14} /> Reopen</button>
            ) : (
              <>
                <button type="button" role="menuitem" onClick={() => navigate(`/hr/jobs/create?id=${openMenu.job._id}`)}><FiEdit2 size={14} /> Edit job</button>
                <div>Change status to</div>
                {STATUSES.filter(s => s !== (openMenu.job.status || 'Active')).map(s => (
                  <button key={s} type="button" role="menuitem" onClick={() => changeStatus(openMenu.job, s)}>{STATE[s].label}</button>
                ))}
              </>
            )}
            <button type="button" role="menuitem" className="danger" onClick={() => { setDeleting(openMenu.job); setError(''); setOpenMenu(null) }}><FiTrash2 size={14} /> Delete</button>
          </div>
        </div>,
        document.body
      )}

      {viewJob && <JobDetail job={viewJob} applicants={applicantsOf(viewJob._id)} onClose={closeDetail} onReopen={startReopen} />}

      {reopen && createPortal(
        <div className="hrc hrc-modal">
          <div role="dialog" aria-modal="true" aria-label="Reopen job">
            <div className="hrc-modal-head"><div><h2>Reopen {reopen.job.title}</h2><p>Students can apply again until the end of the day you choose.</p></div></div>
            <form className="hrc-form" onSubmit={async e => {
              e.preventDefault()
              if (await send(reopen.job, 'PUT', { status: 'Active', applicationDeadline: reopen.date }, 'Could not reopen the job. Try again.')) setReopen(null)
            }}>
              {error && <div className="hrc-error" role="alert">{error}</div>}
              <label>New closing date
                <input type="date" required autoFocus min={dateInput(new Date())} value={reopen.date} onChange={e => setReopen({ ...reopen, date: e.target.value })} />
              </label>
              <div className="hrj-buttons">
                <button type="button" className="hrc-btn" onClick={() => setReopen(null)}>Cancel</button>
                <button type="submit" className="hrc-btn hrc-btn-primary" disabled={busy}>{busy ? 'Reopening…' : 'Reopen job'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {deleting && createPortal(
        <div className="hrc hrc-modal">
          <div role="alertdialog" aria-modal="true" aria-label="Delete job">
            <div className="hrc-modal-head"><div><h2>Delete {deleting.title}?</h2><p>This cannot be undone.{!deleting.isExpired && ' To stop applications but keep the job, change its status to Closed.'}</p></div></div>
            <div className="hrc-form">
              {error && <div className="hrc-error" role="alert">{error}</div>}
              {deletingCount > 0 && <span>{plural(deletingCount, 'candidate')} applied to this job and will no longer show under it.</span>}
              <div className="hrj-buttons">
                <button type="button" className="hrc-btn" autoFocus onClick={() => setDeleting(null)}>Cancel</button>
                <button type="button" className="hrc-btn hrc-btn-danger" disabled={busy} onClick={async () => {
                  if (await send(deleting, 'DELETE', {}, 'Could not delete the job. Try again.')) setDeleting(null)
                }}>{busy ? 'Deleting…' : 'Delete job'}</button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

export default HRJobsPage
