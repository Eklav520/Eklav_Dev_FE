import { useCallback, useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FiBriefcase, FiUsers, FiCheckCircle, FiCalendar, FiSearch, FiPlus, FiRefreshCw,
  FiClock, FiUserCheck, FiAlertCircle, FiChevronRight, FiVideo, FiGitPullRequest, FiMessageSquare,
  FiActivity, FiBarChart2, FiBell, FiZap,
} from 'react-icons/fi'
import { MdOutlineLocalOffer } from 'react-icons/md'
import { useAuthContext } from '@/context/useAuthContext'
import PageLoader from '../components/PageLoader'
import './dashboard.css'

// ─── Types (GET /hr/dashboard) ──────────────────────────────────────────────
interface Dashboard {
  days: number
  stats: {
    openJobs: number
    totalJobs: number
    applications: { total: number; current: number; previous: number }
    inProcess: number
    interviews: { upcoming: number; today: number }
    offers: { total: number; pending: number }
    hired: number
  }
  attention: { waitingReview: number; pendingApprovals: number; pendingOffers: number; overdueInterviews: number; closingSoon: number }
  trend: { date: string; count: number }[]
  pipeline: { name: string; count: number }[]
  openJobs: { _id: string; title: string; openings: number; applicants: number; inProcess: number; hired: number; closesOn: string | null }[]
  skills: { skill: string; jobs: number; candidates: number }[]
  upcomingInterviews: { _id: string; candidateId: string | null; candidateName: string; jobTitle: string; interviewType: string; scheduledAt: string; interviewers: string[]; meetingLink: string }[]
  recentCandidates: { _id: string; name: string; email: string; jobTitle: string; skills: string[]; score: number | null; stage: string; status: string; appliedOn: string | null }[]
  activity: { type: 'application' | 'interview' | 'feedback' | 'offer'; name: string; text: string; item: string; at: string }[]
}

const RANGES = [7, 30, 90]

const STATUS_STYLE: Record<string, { background: string; color: string }> = {
  Applied:        { background: '#eff6ff', color: '#1d4ed8' },
  'Under Review': { background: '#fff7ed', color: '#b45309' },
  Shortlisted:    { background: '#ecfdf5', color: '#047857' },
  Interview:      { background: '#eef2ff', color: '#4338ca' },
  Hired:          { background: '#ecfdf5', color: '#047857' },
  Rejected:       { background: '#fef2f2', color: '#b91c1c' },
}

const BLUE = '#2563eb', VIOLET = '#7c3aed', AMBER = '#d97706', TEAL = '#0d9488', PINK = '#db2777', GREEN = '#059669', RED = '#dc2626'
// The same order as the stage columns on the Pipeline page.
const STAGE_TONES = ['#2563eb', '#f59e0b', '#8b5cf6', '#06b6d4', '#14b8a6', '#10b981', '#f43f5e', '#a855f7']
/** Sets the colour a card, tile or icon is drawn in. */
const tone = (color: string) => ({ '--tone': color }) as CSSProperties
/** The same person always gets the same colour. */
const personTone = (name: string) => tone([BLUE, VIOLET, AMBER, TEAL, PINK, GREEN][[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 6])

const ACTIVITY = {
  application: { icon: <FiUsers size={14} />, color: BLUE },
  interview: { icon: <FiCalendar size={14} />, color: VIOLET },
  feedback: { icon: <FiMessageSquare size={14} />, color: AMBER },
  offer: { icon: <MdOutlineLocalOffer size={15} />, color: PINK },
}

// ─── Formatting ─────────────────────────────────────────────────────────────
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || '?'
const shortDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const chartDate = (d: string) => shortDate(`${d}T00:00:00`)

const interviewTime = (d: string) => {
  const date = new Date(d)
  const time = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (date.toDateString() === new Date().toDateString()) return `Today, ${time}`
  if (date.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${time}`
  return `${shortDate(d)}, ${time}`
}

const timeAgo = (d: string) => {
  const min = Math.floor((Date.now() - new Date(d).getTime()) / 60000)
  if (min < 1) return 'Just now'
  if (min < 60) return `${min} min ago`
  if (min < 24 * 60) return `${plural(Math.floor(min / 60), 'hour')} ago`
  if (min < 7 * 24 * 60) return `${plural(Math.floor(min / 1440), 'day')} ago`
  return shortDate(d)
}

const change = (current: number, previous: number, days: number) => {
  if (!previous) return `${current} in the last ${days} days`
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct === 0) return `Same as previous ${days} days`
  return `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs previous ${days} days`
}

// ─── Pieces ─────────────────────────────────────────────────────────────────
const Card = ({ title, icon, color, action, children }: { title: string; icon: ReactNode; color: string; action?: ReactNode; children: ReactNode }) => (
  <section className="hrd-card hrd-toned" style={tone(color)}>
    <div className="hrd-card-head">
      <h2><i>{icon}</i>{title}</h2>
      {action}
    </div>
    {children}
  </section>
)

const Empty = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => <div className="hrd-empty"><i>{icon}</i><div>{children}</div></div>

const TrendChart = ({ data }: { data: Dashboard['trend'] }) => {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(...data.map(d => d.count))
  // A round top value that always halves to a whole number.
  const step = Math.pow(10, Math.floor(Math.log10(Math.max(max, 1))))
  const top = Math.max(4, [2, 4, 6, 8, 10].map(m => m * step).find(v => v >= max) ?? max)
  const ticks = [0, Math.floor(data.length / 2), data.length - 1]
  const shown = active === null ? null : data[active]

  return (
    <div className="hrd-chart">
      <div className="hrd-plot" role="img" aria-label={`Applications per day, highest ${max}`} onMouseLeave={() => setActive(null)}>
        {[top, top / 2, 0].map(v => (
          <div key={v} className="hrd-grid" style={{ bottom: `${(v / top) * 100}%` }}><span>{v}</span></div>
        ))}
        <div className="hrd-bars">
          {data.map((d, i) => (
            <div key={d.date} className="hrd-bar-slot" onMouseEnter={() => setActive(i)} onClick={() => setActive(i)}>
              <div className="hrd-bar" style={{ height: `${(d.count / top) * 100}%`, opacity: active === null || active === i ? 1 : 0.45 }} />
            </div>
          ))}
        </div>
        {shown && active !== null && (
          <div
            className="hrd-tip"
            style={{
              left: `${((active + 0.5) / data.length) * 100}%`,
              transform: `translateX(${active < data.length * 0.15 ? '0' : active > data.length * 0.85 ? '-100%' : '-50%'})`,
            }}
          >
            <strong>{plural(shown.count, 'application')}</strong>
            <span>{chartDate(shown.date)}</span>
          </div>
        )}
      </div>
      <div className="hrd-axis">
        {ticks.map(i => <span key={i}>{chartDate(data[i].date)}</span>)}
      </div>
      <div className="hrd-sr"><table>
        <caption>Applications per day</caption>
        <tbody>{data.map(d => <tr key={d.date}><th>{chartDate(d.date)}</th><td>{d.count}</td></tr>)}</tbody>
      </table></div>
    </div>
  )
}

const Bar = ({ value, max, color }: { value: number; max: number; color?: string }) => (
  <div className="hrd-track" style={color ? tone(color) : undefined}><div style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div>
)

// ─── Main ───────────────────────────────────────────────────────────────────
const HRDashboard = () => {
  const navigate = useNavigate()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const { user } = useAuthContext()
  const token = (user as any)?.token as string | undefined
  const name = String((user as any)?.fullName || (user as any)?.name || '').trim().split(/\s+/)[0]

  const [days, setDays] = useState(30)
  const [data, setData] = useState<Dashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const load = useCallback((signal?: AbortSignal) => {
    if (!baseURL || !token) return
    setLoading(true)
    fetch(`${baseURL}/hr/dashboard?days=${days}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d: Dashboard) => { setData(d); setError(''); setLoading(false) })
      .catch(() => {
        if (signal?.aborted) return
        setError('Could not load the dashboard. Check your connection and try again.')
        setLoading(false)
      })
  }, [baseURL, token, days])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = search.trim()
    navigate(q ? `/hr/candidates?search=${encodeURIComponent(q)}` : '/hr/candidates')
  }

  const s = data?.stats
  const cards = s ? [
    { label: 'Open jobs', value: s.openJobs, sub: `${s.totalJobs} in total`, icon: <FiBriefcase size={17} />, to: '/hr/jobs', color: BLUE },
    { label: 'Applications', value: s.applications.total, sub: change(s.applications.current, s.applications.previous, data.days), icon: <FiUsers size={17} />, to: '/hr/candidates', color: VIOLET },
    { label: 'In process', value: s.inProcess, sub: 'Not yet hired or rejected', icon: <FiGitPullRequest size={17} />, to: '/hr/pipeline', color: AMBER },
    { label: 'Upcoming interviews', value: s.interviews.upcoming, sub: `${s.interviews.today} today`, icon: <FiCalendar size={17} />, to: '/hr/interviews', color: TEAL },
    { label: 'Offers', value: s.offers.total, sub: `${s.offers.pending} waiting for approval`, icon: <MdOutlineLocalOffer size={18} />, to: '/hr/approvals', color: PINK },
    { label: 'Hired', value: s.hired, sub: 'All time', icon: <FiCheckCircle size={17} />, to: '/hr/candidates', color: GREEN },
  ] : []

  const a = data?.attention
  const attention = a ? [
    { n: a.waitingReview, text: `${plural(a.waitingReview, 'application')} not reviewed for over 3 days`, icon: <FiClock size={15} />, to: '/hr/pipeline', color: AMBER },
    { n: a.pendingApprovals, text: `${plural(a.pendingApprovals, 'interview result')} waiting for approval`, icon: <FiUserCheck size={15} />, to: '/hr/approvals', color: VIOLET },
    { n: a.pendingOffers, text: `${plural(a.pendingOffers, 'offer')} waiting for approval`, icon: <MdOutlineLocalOffer size={16} />, to: '/hr/approvals', color: PINK },
    { n: a.overdueInterviews, text: `${plural(a.overdueInterviews, 'past interview')} not marked as completed`, icon: <FiAlertCircle size={15} />, to: '/hr/interviews', color: RED },
    { n: a.closingSoon, text: `${plural(a.closingSoon, 'job')} closing within 7 days with open positions`, icon: <FiBriefcase size={15} />, to: '/hr/jobs', color: BLUE },
  ].filter(x => x.n > 0) : []

  const maxStage = Math.max(0, ...(data?.pipeline ?? []).map(p => p.count))
  const maxSkill = Math.max(0, ...(data?.skills ?? []).map(k => k.candidates))

  if (!data && !error) return <PageLoader label="Loading your dashboard…" />

  return (
    <div className="hrd">
      <div className="hrd-top hrd-banner">
        <div>
          <h1>{name ? `Welcome back, ${name}` : 'Welcome back'}</h1>
          <p>Your hiring at a glance.</p>
        </div>
        <div className="hrd-actions">
          <form onSubmit={onSearch} className="hrd-search" role="search">
            <FiSearch size={14} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, job or skill" aria-label="Search candidates" />
          </form>
          <button type="button" className="hrd-btn" onClick={() => load()} disabled={loading} title="Refresh" aria-label="Refresh">
            <FiRefreshCw size={14} className={loading ? 'hrd-spin' : ''} />
          </button>
          <button type="button" className="hrd-btn hrd-btn-primary" onClick={() => navigate('/hr/jobs/create')}>
            <FiPlus size={15} /> Create job
          </button>
        </div>
      </div>

      {error && (
        <div className="hrd-error" role="alert">
          {error} <button type="button" onClick={() => load()}>Try again</button>
        </div>
      )}

      {data && (
        <>
          <div className="hrd-stats">
            {cards.map(c => (
              <Link key={c.label} to={c.to} className="hrd-stat" style={tone(c.color)}>
                <span className="hrd-stat-label"><i>{c.icon}</i>{c.label}</span>
                <span className="hrd-stat-value">{c.value.toLocaleString('en-IN')}</span>
                <span className="hrd-stat-sub">{c.sub}</span>
              </Link>
            ))}
          </div>

          <div className="hrd-row hrd-row-2">
            <Card
              title="Applications per day"
              icon={<FiBarChart2 size={16} />}
              color={BLUE}
              action={
                <div className="hrd-range" role="group" aria-label="Period">
                  {RANGES.map(r => (
                    <button key={r} type="button" aria-pressed={days === r} onClick={() => setDays(r)}>{r} days</button>
                  ))}
                </div>
              }
            >
              {data.stats.applications.current === 0
                ? <Empty icon={<FiBarChart2 size={24} />}>No applications in the last {data.days} days.</Empty>
                : <TrendChart key={data.days} data={data.trend} />}
            </Card>

            <Card title="Needs your attention" icon={<FiBell size={16} />} color={attention.length ? RED : GREEN}>
              {attention.length === 0
                ? <Empty icon={<FiCheckCircle size={24} />}>Nothing is waiting for you.</Empty>
                : (
                  <div className="hrd-list">
                    {attention.map(x => (
                      <Link key={x.text} to={x.to} className="hrd-attention" style={tone(x.color)}>
                        <i>{x.icon}</i><span>{x.text}</span><FiChevronRight size={15} />
                      </Link>
                    ))}
                  </div>
                )}
            </Card>
          </div>

          <div className="hrd-row hrd-row-2">
            <Card title="Open jobs" icon={<FiBriefcase size={16} />} color={BLUE} action={<Link to="/hr/jobs">View all</Link>}>
              {data.openJobs.length === 0
                ? <Empty icon={<FiBriefcase size={24} />}>No open jobs. <Link to="/hr/jobs/create">Create a job</Link></Empty>
                : (
                  <div className="hrd-scroll">
                    <table className="hrd-table">
                      <thead><tr><th>Job</th><th className="num">Applicants</th><th className="num">In process</th><th className="num">Hired</th><th>Closes</th></tr></thead>
                      <tbody>
                        {data.openJobs.map(j => (
                          <tr key={j._id}>
                            <td><Link to={`/hr/jobs/create?id=${j._id}`} title="Edit this job">{j.title}</Link></td>
                            <td className="num">{j.applicants}</td>
                            <td className="num">{j.inProcess}</td>
                            <td className="num">{j.hired} of {j.openings}</td>
                            <td className="nowrap">{j.closesOn ? shortDate(j.closesOn) : 'No end date'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </Card>

            <Card title="Upcoming interviews" icon={<FiCalendar size={16} />} color={TEAL} action={<Link to="/hr/interviews">View all</Link>}>
              {data.upcomingInterviews.length === 0
                ? <Empty icon={<FiCalendar size={24} />}>No interviews scheduled.</Empty>
                : (
                  <div className="hrd-list">
                    {data.upcomingInterviews.map(iv => (
                      <div key={iv._id} className="hrd-interview">
                        <div className="hrd-avatar" style={personTone(iv.candidateName)}>{initials(iv.candidateName)}</div>
                        <div className="hrd-grow">
                          {iv.candidateId
                            ? <Link to={`/hr/interviews?candidate=${iv.candidateId}`}>{iv.candidateName}</Link>
                            : <strong>{iv.candidateName}</strong>}
                          <small>{[iv.interviewType, iv.jobTitle].filter(Boolean).join(' · ')}</small>
                          <small>{interviewTime(iv.scheduledAt)}{iv.interviewers.length ? ` with ${iv.interviewers.join(', ')}` : ''}</small>
                        </div>
                        {/^https?:\/\//i.test(iv.meetingLink) && (
                          <a className="hrd-btn" href={iv.meetingLink} target="_blank" rel="noopener noreferrer"><FiVideo size={13} /> Join</a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
            </Card>
          </div>

          <div className="hrd-row hrd-row-3">
            <Card title="Candidates by stage" icon={<FiGitPullRequest size={16} />} color={AMBER} action={<Link to="/hr/pipeline">Open pipeline</Link>}>
              {data.stats.inProcess === 0
                ? <Empty icon={<FiGitPullRequest size={24} />}>No candidates in process.</Empty>
                : (
                  <div className="hrd-measures">
                    {data.pipeline.map((p, i) => (
                      <div key={p.name}>
                        <div><span>{p.name}</span><b>{p.count}</b></div>
                        <Bar value={p.count} max={maxStage} color={STAGE_TONES[i % STAGE_TONES.length]} />
                      </div>
                    ))}
                  </div>
                )}
            </Card>

            <Card title="Skills your open jobs need" icon={<FiZap size={16} />} color={VIOLET}>
              {data.skills.length === 0
                ? <Empty icon={<FiZap size={24} />}>Add required skills to your open jobs to see them here.</Empty>
                : (
                  <div className="hrd-measures">
                    {data.skills.map(k => (
                      <div key={k.skill}>
                        <div><span>{k.skill} <small>{plural(k.jobs, 'job')}</small></span><b>{plural(k.candidates, 'candidate')}</b></div>
                        <Bar value={k.candidates} max={maxSkill} />
                      </div>
                    ))}
                  </div>
                )}
            </Card>

            <Card title="Recent activity" icon={<FiActivity size={16} />} color={PINK}>
              {data.activity.length === 0
                ? <Empty icon={<FiActivity size={24} />}>No activity yet.</Empty>
                : (
                  <div className="hrd-list">
                    {data.activity.map((x, i) => (
                      <div key={i} className="hrd-activity" style={tone(ACTIVITY[x.type].color)}>
                        <i>{ACTIVITY[x.type].icon}</i>
                        <div><p><strong>{x.name}</strong> {x.text} {x.item}</p><small>{timeAgo(x.at)}</small></div>
                      </div>
                    ))}
                  </div>
                )}
            </Card>
          </div>

          <Card title="Recent candidates" icon={<FiUsers size={16} />} color={GREEN} action={<Link to="/hr/candidates">View all</Link>}>
            {data.recentCandidates.length === 0
              ? <Empty icon={<FiUsers size={24} />}>Candidates appear here when they apply to your jobs.</Empty>
              : (
                <div className="hrd-scroll">
                  <table className="hrd-table">
                    <thead><tr><th>Candidate</th><th>Job</th><th>Skills</th><th className="num">Eklav score</th><th>Stage</th><th>Status</th><th>Applied</th></tr></thead>
                    <tbody>
                      {data.recentCandidates.map(c => (
                        <tr key={c._id}>
                          <td>
                            <div className="hrd-person">
                              <div className="hrd-avatar" style={personTone(c.name)}>{initials(c.name)}</div>
                              <div><Link to={`/hr/interviews?candidate=${c._id}`}>{c.name}</Link><small>{c.email}</small></div>
                            </div>
                          </td>
                          <td>{c.jobTitle || '—'}</td>
                          <td>
                            <div className="hrd-chips">
                              {c.skills.slice(0, 3).map((k, i) => <span key={i}>{k}</span>)}
                              {c.skills.length > 3 && <span title={c.skills.slice(3).join(', ')}>+{c.skills.length - 3}</span>}
                              {c.skills.length === 0 && '—'}
                            </div>
                          </td>
                          <td className="num">{c.score === null ? '—' : Math.round(c.score * 10) / 10}</td>
                          <td className="nowrap">{c.stage}</td>
                          <td><span className="hrd-status" style={STATUS_STYLE[c.status] ?? STATUS_STYLE.Applied}>{c.status}</span></td>
                          <td className="nowrap">{c.appliedOn ? shortDate(c.appliedOn) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </Card>
        </>
      )}
    </div>
  )
}

export default HRDashboard
