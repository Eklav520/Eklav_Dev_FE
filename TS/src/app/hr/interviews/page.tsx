import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  FiAward, FiCheckCircle, FiChevronLeft, FiChevronRight, FiClock, FiEye, FiPlus, FiSearch, FiTrendingUp, FiUsers, FiXCircle,
} from 'react-icons/fi'
import { useAuthContext } from '@/context/useAuthContext'
import { initials } from '../candidates/types'
import InterviewDetail from './InterviewDetail'
import ScheduleForm from './ScheduleForm'
import { CATEGORY, formatDay, formatTime, interviewStatus, startFor, type Category, type OverviewRow, type ScheduleStart } from './types'
import PageLoader, { useFirstLoad } from '../components/PageLoader'
import '../candidates/candidates.css'
import './interviews.css'

const COLUMNS = 6
const TABS: { key: 'All' | Category; stat: string; label: string; Icon: typeof FiUsers }[] = [
  { key: 'All', stat: 'total', label: 'All candidates', Icon: FiUsers },
  { key: 'Active', stat: 'active', label: 'In progress', Icon: FiTrendingUp },
  { key: 'AwaitingApproval', stat: 'awaitingApproval', label: 'Awaiting approval', Icon: FiClock },
  { key: 'Offered', stat: 'offered', label: 'Offered', Icon: FiAward },
  { key: 'Joined', stat: 'joined', label: 'Joined', Icon: FiCheckCircle },
  { key: 'Rejected', stat: 'rejected', label: 'Rejected', Icon: FiXCircle },
]

const HRInterviewsPage = () => {
  const baseURL = import.meta.env.VITE_API_BASE_URL as string
  const { user } = useAuthContext()
  const token = (user as any)?.token as string
  const [searchParams] = useSearchParams()

  const [rows, setRows] = useState<OverviewRow[]>([])
  const [stats, setStats] = useState<Record<string, number>>({})
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState<'All' | Category>('All')
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [version, setVersion] = useState(0) // goes up after a save, to load again
  // ?candidate=<id> (links on the dashboard) opens that candidate.
  const [openId, setOpenId] = useState(searchParams.get('candidate'))
  const [form, setForm] = useState<ScheduleStart | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { setSearch(typed.trim()); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [typed])

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    setLoading(true)
    fetch(`${baseURL}/hr/candidates-overview?${new URLSearchParams({ tab, search, page: String(page), pageSize: String(pageSize) })}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal,
    })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(d => { setRows(d.rows || []); setStats(d.stats || {}); setTotal(d.total || 0); setFailed(false); setLoading(false) })
      .catch(() => { if (!controller.signal.aborted) { setFailed(true); setLoading(false) } })
    return () => controller.abort()
  }, [baseURL, token, tab, search, page, pageSize, version])

  // ?schedule=<id> (Candidates page) opens the form with that candidate filled in.
  const scheduleFor = searchParams.get('schedule')
  useEffect(() => {
    if (!scheduleFor || !token) return
    const controller = new AbortController()
    fetch(`${baseURL}/hr/candidates/${scheduleFor}/timeline`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(d => setForm(startFor(d.candidate, d.candidate.pipelineStage)))
      .catch(() => { if (!controller.signal.aborted) setForm(startFor()) })
    return () => controller.abort()
  }, [scheduleFor, baseURL, token])

  const closeForm = useCallback(() => setForm(null), [])
  const closeDetail = useCallback(() => setOpenId(null), [])
  const pageCount = Math.max(1, Math.ceil(total / pageSize))

  const firstLoad = useFirstLoad(loading)
  if (firstLoad) return <PageLoader label="Loading interviews…" />

  return (
    <div className="hrc">
      <div className="hrc-top">
        <div>
          <h1>Interviews</h1>
          <p>Follow every candidate from application to joining.</p>
        </div>
        <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => setForm(startFor())}><FiPlus size={15} /> Schedule interview</button>
      </div>

      {failed && <div className="hrc-error" role="alert">Could not load the interviews. <button type="button" onClick={() => setVersion(v => v + 1)}>Try again</button></div>}

      <div className="hrc-tabs">
        {TABS.map(({ key, stat, label, Icon }) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => { setTab(key); setPage(1) }}>
            <i><Icon size={17} /></i>
            <span><strong>{(stats[stat] ?? 0).toLocaleString('en-IN')}</strong>{label}</span>
          </button>
        ))}
      </div>

      <div className="hrc-card">
        <div className="hrc-tools">
          <div className="hrc-search">
            <FiSearch size={14} />
            <input value={typed} onChange={e => setTyped(e.target.value)} placeholder="Search name, email or job" aria-label="Search candidates" />
          </div>
        </div>

        <div className="hrc-scroll">
          <table className="hrc-table">
            <thead>
              <tr><th>Candidate</th><th>Job</th><th>Stage</th><th>Interview</th><th>Status</th><th><span className="hrc-sr">Actions</span></th></tr>
            </thead>
            <tbody>
              {loading && !rows.length && Array.from({ length: 5 }, (_, i) => (
                <tr key={i}><td colSpan={COLUMNS}><div className="hrc-skeleton" /></td></tr>
              ))}
              {!loading && !failed && !rows.length && (
                <tr><td colSpan={COLUMNS} className="hrc-empty">{search ? 'No candidates match your search.' : 'No candidates here yet.'}</td></tr>
              )}
              {rows.map(r => {
                const status = r.interview && interviewStatus(r.interview)
                return (
                  <tr key={r._id}>
                    <td>
                      <div className="hrc-person">
                        <div className="hrc-avatar">{initials(r.name)}</div>
                        <div>
                          <button type="button" className="hrc-name" onClick={() => setOpenId(r._id)}>{r.name}</button>
                          <small title={r.email}>{r.email}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className="hri-job" title={r.jobTitle}>{r.jobTitle || '—'}</span></td>
                    <td>
                      <div className={`hri-stage${r.statusCategory === 'Rejected' ? ' is-stopped' : ''}`}>
                        <div><strong>{r.currentStage}</strong><small>Step {r.currentStageIndex} of {r.totalStages}</small></div>
                        <div aria-hidden="true">{Array.from({ length: r.totalStages }, (_, i) => <i key={i} className={i < r.currentStageIndex ? 'on' : ''} />)}</div>
                      </div>
                    </td>
                    <td>
                      {r.interview && status ? (
                        <div className="hri-when">
                          <div><strong>{formatDay(r.interview.scheduledAt)}, {formatTime(r.interview.scheduledAt)}</strong> <span className={`hrc-status hrc-status-${status.pill}`}>{status.label}</span></div>
                          <small>{r.interview.type}{r.currentOwnerName !== '—' && ` with ${r.currentOwnerName}`}</small>
                        </div>
                      ) : r.statusCategory === 'Rejected' || r.statusCategory === 'Joined'
                        ? <span className="hrc-none">—</span>
                        : <button type="button" className="hrc-link" onClick={() => setForm(startFor(r, r.currentStage))}>Schedule interview</button>}
                    </td>
                    <td><span className={`hrc-status hrc-status-${CATEGORY[r.statusCategory].pill}`}>{CATEGORY[r.statusCategory].label}</span></td>
                    <td className="hrc-row-actions">
                      <button type="button" className="hrc-btn" aria-label={`View interviews of ${r.name}`} onClick={() => setOpenId(r._id)}><FiEye size={14} /> View</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="hrc-pages">
          <span>{total ? `${(page - 1) * pageSize + 1} to ${Math.min(page * pageSize, total)} of ${total.toLocaleString('en-IN')}` : '0 candidates'}</span>
          <div>
            <select value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1) }} aria-label="Candidates per page">
              {[20, 50, 100].map(n => <option key={n} value={n}>{n} per page</option>)}
            </select>
            <button type="button" className="hrc-btn" disabled={page === 1} onClick={() => setPage(page - 1)}><FiChevronLeft size={14} /> Previous</button>
            <span>Page {page} of {pageCount}</span>
            <button type="button" className="hrc-btn" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next <FiChevronRight size={14} /></button>
          </div>
        </div>
      </div>

      {openId && <InterviewDetail id={openId} version={version} formOpen={!!form} baseURL={baseURL} token={token} onClose={closeDetail} onSchedule={setForm} onChanged={() => setVersion(v => v + 1)} />}
      {form && <ScheduleForm start={form} baseURL={baseURL} token={token} onClose={closeForm} onSaved={() => { setForm(null); setVersion(v => v + 1) }} />}
    </div>
  )
}

export default HRInterviewsPage
