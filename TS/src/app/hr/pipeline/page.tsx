import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import {
  FiCalendar, FiCheckCircle, FiClock, FiDownload, FiEye, FiGitPullRequest, FiMoreVertical, FiPlus, FiRotateCcw,
  FiSearch, FiSettings, FiStar, FiUsers, FiXCircle,
} from 'react-icons/fi'
import { useAuthContext } from '@/context/useAuthContext'
import CandidateProfile from '../candidates/CandidateProfile'
import { formatDate, initials, plural, type Candidate as BaseCandidate, type CandidateStatus, type JobOption } from '../candidates/types'
import { downloadCsv } from '../components/csv'
import PageLoader, { useFirstLoad } from '../components/PageLoader'
import '../candidates/candidates.css'
import '../dashboard/dashboard.css'
import './pipeline.css'

type Candidate = BaseCandidate & { isRejected?: boolean }
type Job = JobOption & { location?: string }
interface Stage { _id: string; name: string; order: number }
type Tab = 'process' | 'new' | 'strong' | 'hired' | 'rejected' | 'all'

const CARDS = 25 // shown in a stage before "Show more"
const DAY = 864e5
const TONES = ['#2563eb', '#f59e0b', '#8b5cf6', '#06b6d4', '#14b8a6', '#10b981', '#f43f5e', '#a855f7']
const TABS: { key: Tab; label: string; Icon: typeof FiUsers }[] = [
  { key: 'process', label: 'In process', Icon: FiGitPullRequest },
  { key: 'new', label: 'New this week', Icon: FiClock },
  { key: 'strong', label: 'Strong score', Icon: FiStar },
  { key: 'hired', label: 'Hired', Icon: FiCheckCircle },
  { key: 'rejected', label: 'Rejected', Icon: FiXCircle },
  { key: 'all', label: 'All candidates', Icon: FiUsers },
]

// Same rules as the dashboard and the Interviews page.
const isRejected = (c: Candidate) => c.status === 'Rejected' || !!c.isRejected
const isHired = (c: Candidate) => !isRejected(c) && (c.status === 'Hired' || /join/i.test(c.pipelineStage || ''))
const appliedAt = (c: Candidate) => new Date(c.appliedOn || c.createdAt || 0).getTime()
const inTab = (c: Candidate, tab: Tab) => {
  if (tab === 'all') return true
  if (tab === 'rejected') return isRejected(c)
  if (tab === 'hired') return isHired(c)
  if (isRejected(c) || isHired(c)) return false
  if (tab === 'new') return Date.now() - appliedAt(c) < 7 * DAY
  return tab === 'process' || (c.score ?? 0) >= 75
}

const ago = (c: Candidate) => {
  const time = appliedAt(c)
  if (!time) return ''
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0)
  const days = Math.round((start(Date.now()) - start(time)) / DAY)
  return days <= 0 ? 'Applied today' : days === 1 ? 'Applied yesterday' : days <= 30 ? `Applied ${days} days ago` : `Applied ${formatDate(c.appliedOn || c.createdAt)}`
}

const tone = (i: number) => ({ '--tone': TONES[i % TONES.length] }) as CSSProperties

const HRPipelinePage = () => {
  const navigate = useNavigate()
  const baseURL = import.meta.env.VITE_API_BASE_URL as string
  const { user } = useAuthContext()
  const token = (user as any)?.token as string

  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [stages, setStages] = useState<Stage[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState<string | null>(null)

  const [tab, setTab] = useState<Tab>('process')
  const [search, setSearch] = useState('')
  const [filterJob, setFilterJob] = useState('')
  const [filterLocation, setFilterLocation] = useState('')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const [openMenu, setOpenMenu] = useState<{ candidate: Candidate; rect: DOMRect } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [overStage, setOverStage] = useState<string | null>(null)

  const fetchAll = useCallback(() => {
    if (!token) return
    setLoading(true)
    const get = (path: string) => fetch(`${baseURL}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
    // closed=1 adds the jobs past their closing date, whose candidates can still be in process.
    Promise.all([get('/candidates'), get('/pipeline-stages'), get('/jobs'), get('/jobs?closed=1')])
      .then(([people, steps, open, closed]: [Candidate[], Stage[], Job[], Job[]]) => {
        setCandidates(people.filter(c => c.hasApplied)) // the list also has students who never applied
        setStages([...steps].sort((a, b) => a.order - b.order))
        setJobs([...open, ...closed])
        setFailed(false)
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false))
  }, [baseURL, token])
  useEffect(fetchAll, [fetchAll])

  useEffect(() => {
    if (!openMenu) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenMenu(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openMenu])

  // ── Lists and counts ──
  const names = useMemo(() => stages.map(s => s.name), [stages])
  /** A stage that was renamed or deleted puts its candidates back in the first one. */
  const stageIndex = useCallback((c: Candidate) => Math.max(0, names.indexOf(c.pipelineStage || '')), [names])

  const jobOptions = useMemo(() => {
    const m = new Map<string, string>()
    candidates.forEach(c => { if (c.jobId) m.set(c.jobId, c.jobTitle || 'Untitled job') })
    return [...m].sort((a, b) => a[1].localeCompare(b[1]))
  }, [candidates])
  const locationOf = useMemo(() => new Map(jobs.map(j => [j._id, j.location?.trim() || ''])), [jobs])
  const locations = useMemo(() => [...new Set(locationOf.values())].filter(Boolean).sort(), [locationOf])

  const matching = useMemo(() => {
    const q = search.trim().toLowerCase()
    return candidates.filter(c =>
      (!q || [c.name, c.email, c.jobTitle].some(v => v?.toLowerCase().includes(q))) &&
      (!filterJob || c.jobId === filterJob) &&
      (!filterLocation || locationOf.get(c.jobId || '') === filterLocation))
  }, [candidates, search, filterJob, filterLocation, locationOf])

  const columns = useMemo(() => {
    const list: Candidate[][] = names.map(() => [])
    matching.filter(c => inTab(c, tab)).forEach(c => list[stageIndex(c)]?.push(c))
    list.forEach(cards => cards.sort((a, b) => appliedAt(b) - appliedAt(a)))
    return list
  }, [matching, tab, names, stageIndex])

  // How many got as far as each stage, not how many are in it today.
  const reached = useMemo(() => {
    const at = matching.map(c => (isHired(c) ? names.length - 1 : stageIndex(c)))
    return names.map((name, i) => ({ name, count: at.filter(n => n >= i).length }))
  }, [matching, names, stageIndex])

  const topJobs = useMemo(() => {
    const m = new Map<string, { title: string; count: number }>()
    matching.filter(c => inTab(c, 'process')).forEach(c => {
      const row = m.get(c.jobId || '') || { title: c.jobTitle || 'Untitled job', count: 0 }
      row.count += 1
      m.set(c.jobId || '', row)
    })
    return [...m.values()].sort((a, b) => b.count - a.count).slice(0, 6)
  }, [matching])

  // ── Actions ──
  const save = async (c: Candidate, change: Partial<Pick<Candidate, 'pipelineStage' | 'status' | 'isRejected'>>, message: string) => {
    setOpenMenu(null)
    setError('')
    setSavingId(c._id)
    // Shown at once; put back if it could not be saved.
    const update = (values: Partial<Candidate>) => setCandidates(list => list.map(x => (x._id === c._id ? { ...x, ...values } : x)))
    update(change)
    try {
      const res = await fetch(`${baseURL}/candidates/${c._id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(change),
      })
      if (!res.ok) throw new Error()
    } catch {
      update({ pipelineStage: c.pipelineStage, status: c.status, isRejected: c.isRejected })
      setError(message)
    } finally {
      setSavingId(null)
    }
  }
  const moveTo = (c: Candidate, stage: string) => save(c, { pipelineStage: stage }, `Could not move ${c.name}. Try again.`)
  const setStatus = (c: Candidate, status: CandidateStatus) =>
    save(c, { status, isRejected: status === 'Rejected' }, `Could not change the status of ${c.name}. Try again.`)
  const schedule = (c: Candidate) => navigate(`/hr/interviews?schedule=${c._id}`)

  const drop = (stage: string) => {
    const c = candidates.find(x => x._id === draggedId)
    setDraggedId(null)
    setOverStage(null)
    if (c && !savingId && names[stageIndex(c)] !== stage) moveTo(c, stage)
  }

  const exportCsv = () => downloadCsv('pipeline.csv', [
    ['Name', 'Email', 'Phone', 'Job', 'Stage', 'Status', 'Total score', 'Applied on'],
    ...columns.flatMap((cards, i) => cards.map(c => [
      c.name, c.email || '', c.phone || '', c.jobTitle || '', names[i], isRejected(c) ? 'Rejected' : c.status || 'Applied', c.score ?? '', formatDate(c.appliedOn),
    ])),
  ])

  const viewed = candidates.find(c => c._id === viewId)
  const shownCount = columns.reduce((n, cards) => n + cards.length, 0)
  const filtering = !!(search.trim() || filterJob || filterLocation)
  const maxJob = Math.max(1, ...topJobs.map(j => j.count))

  const firstLoad = useFirstLoad(loading)
  if (firstLoad) return <PageLoader label="Loading the pipeline…" />

  return (
    <div className="hrc">
      <div className="hrc-top">
        <div>
          <h1>Pipeline</h1>
          <p>See where every candidate stands and move them to the next stage.</p>
        </div>
        <div className="hrc-actions">
          <button type="button" className="hrc-btn" onClick={() => navigate('/hr/pipeline/manage')}><FiSettings size={14} /> Manage stages</button>
          <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => navigate('/hr/candidates?add=1')}><FiPlus size={15} /> Add candidate</button>
        </div>
      </div>

      {failed && <div className="hrc-error" role="alert">Could not load the pipeline. <button type="button" onClick={fetchAll}>Try again</button></div>}
      {error && !viewed && <div className="hrc-error" role="alert">{error}</div>}

      <div className="hrc-tabs">
        {TABS.map(({ key, label, Icon }) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            <i><Icon size={17} /></i>
            <span><strong>{matching.filter(c => inTab(c, key)).length.toLocaleString('en-IN')}</strong>{label}</span>
          </button>
        ))}
      </div>

      {!loading && !failed && !candidates.length && (
        <div className="hrp-start">
          <i><FiUsers size={20} /></i>
          <div><strong>No candidates in the pipeline yet</strong>Shortlist a student, or wait for applications to your jobs. They will appear in the stages below.</div>
          <button type="button" className="hrc-btn" onClick={() => navigate('/hr/jobs/create')}>Create job</button>
          <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => navigate('/hr/candidates')}>Find students</button>
        </div>
      )}

      <div className="hrc-card hrp-tools">
        <div className="hrc-tools">
          <div className="hrc-search">
            <FiSearch size={14} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email or job" aria-label="Search candidates" />
          </div>
          <select value={filterJob} onChange={e => setFilterJob(e.target.value)} aria-label="Job">
            <option value="">All jobs</option>
            {jobOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
          <select value={filterLocation} onChange={e => setFilterLocation(e.target.value)} aria-label="Location">
            <option value="">All locations</option>
            {locations.map(l => <option key={l}>{l}</option>)}
          </select>
          {filtering && <button type="button" className="hrc-link" onClick={() => { setSearch(''); setFilterJob(''); setFilterLocation('') }}>Clear</button>}
          <span className="hrc-grow" />
          <button type="button" className="hrc-btn" onClick={exportCsv} disabled={!shownCount}><FiDownload size={14} /> Export</button>
        </div>
      </div>

      <div className="hrp-board">
        {loading && !stages.length && Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="hrp-col" style={tone(i)}>
            <div className="hrp-col-head"><div className="hrc-skeleton hrc-grow" /></div>
            <div className="hrp-cards"><div className="hrc-skeleton" style={{ height: 84 }} /></div>
          </div>
        ))}
        {stages.map((stage, i) => {
          const cards = columns[i] || []
          const shown = expanded[stage._id] ? cards : cards.slice(0, CARDS)
          return (
            <div key={stage._id} className={`hrp-col${overStage === stage._id ? ' is-over' : ''}`} style={tone(i)}
              onDragOver={e => { if (draggedId) { e.preventDefault(); setOverStage(stage._id) } }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverStage(null) }}
              onDrop={e => { e.preventDefault(); drop(stage.name) }}>
              <div className="hrp-col-head"><i>{i + 1}</i><h2 title={stage.name}>{stage.name}</h2><b>{cards.length}</b></div>
              <div className="hrp-cards" onScroll={() => setOpenMenu(null)}>
                {!cards.length && <div className="hrp-none">{draggedId ? 'Drop here' : 'No candidates'}</div>}
                {shown.map(c => (
                  <div key={c._id} className={`hrp-card${c._id === draggedId || c._id === savingId ? ' is-moving' : ''}`} draggable
                    onDragStart={e => { setDraggedId(c._id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.name) }}
                    onDragEnd={() => { setDraggedId(null); setOverStage(null) }}>
                    <div className="hrp-card-top">
                      <div className="hrc-avatar">{initials(c.name)}</div>
                      <div>
                        <button type="button" className="hrc-name" title={c.name} onClick={() => setViewId(c._id)}>{c.name}</button>
                        <small title={c.jobTitle || ''}>{c.jobTitle || 'No job'}</small>
                      </div>
                      <button type="button" className="hrc-icon" aria-label={`Move or update ${c.name}`} aria-haspopup="menu" disabled={!!savingId}
                        onClick={e => setOpenMenu({ candidate: c, rect: e.currentTarget.getBoundingClientRect() })}><FiMoreVertical size={15} /></button>
                    </div>
                    <div className="hrp-card-foot">
                      <span>{ago(c)}</span>
                      {isRejected(c) ? <span className="hrc-status hrc-status-rejected">Rejected</span>
                        : isHired(c) ? <span className="hrc-status hrc-status-hired">Hired</span>
                          : c.score != null && <span className={`hrc-total ${c.score >= 75 ? 'strong' : c.score >= 50 ? 'good' : ''}`}><span className="hrc-level" title="Total score">Score {c.score}</span></span>}
                    </div>
                  </div>
                ))}
                {cards.length > shown.length && (
                  <button type="button" className="hrc-link hrp-more" onClick={() => setExpanded(x => ({ ...x, [stage._id]: true }))}>Show {cards.length - shown.length} more</button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {matching.length > 0 && (
        <div className="hrd hrd-row hrd-row-2 hrp-summary">
          <div className="hrd-card">
            <div className="hrd-card-head"><h2>How far candidates get</h2><span className="hrp-note">{plural(matching.length, 'candidate')}, including hired and rejected</span></div>
            <ul className="hrp-funnel">
              {reached.map(r => (
                <li key={r.name}>
                  <span title={r.name}>{r.name}</span>
                  <div aria-hidden="true">{r.count > 0 && <div style={{ width: `${(r.count / matching.length) * 100}%` }} />}</div>
                  <b>{r.count.toLocaleString('en-IN')} <small>({Math.round((r.count / matching.length) * 100)}%)</small></b>
                </li>
              ))}
            </ul>
          </div>
          <div className="hrd-card">
            <div className="hrd-card-head"><h2>In process by job</h2><Link to="/hr/jobs">View jobs</Link></div>
            {topJobs.length ? (
              <div className="hrd-measures">
                {topJobs.map((j, i) => (
                  <div key={i}>
                    <div><span>{j.title}</span><b>{plural(j.count, 'candidate')}</b></div>
                    <div className="hrd-track"><div style={{ width: `${(j.count / maxJob) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            ) : <div className="hrd-empty">Nobody is in process right now.</div>}
          </div>
        </div>
      )}

      {openMenu && createPortal(
        <div className="hrc">
          <div className="hrc-menu-back" onClick={() => setOpenMenu(null)} />
          <div className="hrc-menu" role="menu" style={{
            left: Math.max(8, openMenu.rect.right - 200),
            maxHeight: '60vh', overflowY: 'auto',
            ...(openMenu.rect.bottom > window.innerHeight * 0.4
              ? { bottom: Math.min(window.innerHeight * 0.4, window.innerHeight - openMenu.rect.top + 4) }
              : { top: openMenu.rect.bottom + 4 }),
          }}>
            <button type="button" role="menuitem" onClick={() => { setViewId(openMenu.candidate._id); setOpenMenu(null) }}><FiEye size={14} /> View profile</button>
            {isRejected(openMenu.candidate) ? (
              <button type="button" role="menuitem" onClick={() => setStatus(openMenu.candidate, 'Under Review')}><FiRotateCcw size={14} /> Undo rejection</button>
            ) : (
              <>
                <button type="button" role="menuitem" onClick={() => schedule(openMenu.candidate)}><FiCalendar size={14} /> Schedule interview</button>
                <button type="button" role="menuitem" className="danger" onClick={() => setStatus(openMenu.candidate, 'Rejected')}><FiXCircle size={14} /> Reject</button>
              </>
            )}
            <div>Move to</div>
            {stages.map((s, i) => i !== stageIndex(openMenu.candidate) && (
              <button key={s._id} type="button" role="menuitem" style={tone(i)} onClick={() => moveTo(openMenu.candidate, s.name)}><i /> {s.name}</button>
            ))}
          </div>
        </div>,
        document.body
      )}

      {viewed && (
        <CandidateProfile
          candidate={isRejected(viewed) ? { ...viewed, status: 'Rejected' } : viewed}
          job={jobs.find(j => j._id === viewed.jobId)}
          busy={!!savingId}
          error={error}
          baseURL={baseURL}
          token={token}
          onClose={() => { setViewId(null); setError('') }}
          onStatus={setStatus}
          onShortlistFromPool={() => {}} // everyone here already has a job
          onSchedule={schedule}
        />
      )}
    </div>
  )
}

export default HRPipelinePage
