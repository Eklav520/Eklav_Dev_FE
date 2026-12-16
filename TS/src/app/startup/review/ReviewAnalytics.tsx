/* Startup analytics for reviewers. Each chart answers one question with the form that suits it:
   the funnel (how far ideas get), submissions per month, the AI-score spread, domains / branches,
   colleges (Eklav only) and the top ideas. One measure per chart → one hue; the score bands are an
   ordinal ramp (validated against the dark surface). */
import { useEffect, useState, type ReactNode } from 'react'
import { FaChartBar, FaLightbulb, FaRocket, FaFlagCheckered, FaRobot, FaStar, FaSpinner, FaBolt, FaArrowDown } from 'react-icons/fa'
import { EmptyState, StatCards } from '@/components/admin-ui'
import { DomainTile, StageBadge } from '../StartupParts'
import { type Stage, type StartupApi } from '../startupShared'
import './review.css'

type NV = { name: string; value: number }
type College = NV & { avgScore: number | null; approved: number; incubation: number }
type Analytics = {
  total: number; active: number; incubation: number; launched: number; recommended: number; avgScore: number | null
  byStage: Record<string, number>; byDomain: NV[]; byBranch: NV[]; byCollege: College[]
  scoreBands?: { label: string; min: number; max: number; count: number }[]
  monthly: { key: string; label: string; count: number }[]
  top: { _id: string; title: string; studentName: string; instituteName: string; stage: Stage; aiScore: number; xp: number }[]
}

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0)
const plural = (n: number, w = 'idea') => `${n} ${w}${n === 1 ? '' : 's'}`

/* ── funnel: ideas that reached each stage (or went past it) ── */
const ORDER: Stage[] = ['submitted', 'ai_evaluated', 'under_review', 'changes_requested', 'build_mvp', 'mentor_review', 'incubation', 'launched']
const FUNNEL: { label: string; from: Stage; here: Stage[] }[] = [
  { label: 'Submitted', from: 'submitted', here: ['submitted'] },
  { label: 'AI evaluated', from: 'ai_evaluated', here: ['ai_evaluated', 'under_review', 'changes_requested'] },
  { label: 'Build MVP', from: 'build_mvp', here: ['build_mvp'] },
  { label: 'Mentor Review', from: 'mentor_review', here: ['mentor_review'] },
  { label: 'Incubation', from: 'incubation', here: ['incubation'] },
  { label: 'Launched', from: 'launched', here: ['launched'] },
]
const Funnel = ({ d }: { d: Analytics }) => {
  const at = (s: Stage) => d.byStage[s] || 0
  const rejected = at('rejected')
  const steps = FUNNEL.map((f, i) => {
    const later = ORDER.slice(ORDER.indexOf(f.from)).reduce((a, s) => a + at(s), 0)
    // every rejected idea was submitted and scored by the AI before a reviewer turned it down
    const reached = later + (i <= 1 ? rejected : 0)
    return { ...f, reached, now: f.here.reduce((a, s) => a + at(s), 0) }
  })
  const top = Math.max(1, steps[0].reached)
  return (
    <div className="scr-fn">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].reached : 0
        return (
          <div key={s.label} className="scr-fn-step">
            {i > 0 && (
              <div className="scr-fn-conv" title={`${pct(s.reached, prev)}% of the ideas at “${steps[i - 1].label}” got here`}>
                <FaArrowDown size={8} /> {prev ? `${pct(s.reached, prev)}%` : '—'} moved on
              </div>
            )}
            <div className="scr-fn-row" tabIndex={0}>
              <div className="scr-fn-l"><b>{s.label}</b><small>{s.now ? `${s.now} here now` : 'none here now'}</small></div>
              <div className="scr-fn-track"><i style={{ width: `${Math.max((s.reached / top) * 100, s.reached ? 2 : 0)}%` }} /></div>
              <div className="scr-fn-v"><b>{s.reached}</b><small>{pct(s.reached, top)}%</small></div>
              <span className="scr-tip" role="tooltip"><b>{s.label}</b>{plural(s.reached)} reached this stage · {pct(s.reached, top)}% of all submitted<br />{s.now} currently here</span>
            </div>
          </div>
        )
      })}
      <p className="scr-fn-note">{rejected ? `${plural(rejected)} not selected after review` : 'No ideas rejected so far'} · counts include ideas that moved past the stage.</p>
    </div>
  )
}

/* ── submissions per month: columns on a gridded axis ── */
const niceMax = (v: number) => { const steps = [2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]; return steps.find((s) => s >= v) || Math.ceil(v / 1000) * 1000 }
const Monthly = ({ months }: { months: Analytics['monthly'] }) => {
  const max = niceMax(Math.max(1, ...months.map((m) => m.count)))
  const ticks = [max, max / 2, 0]
  const total = months.reduce((a, m) => a + m.count, 0)
  const peak = months.reduce((a, m) => (m.count > a.count ? m : a), months[0])
  const last = months[months.length - 1]
  const prev = months[months.length - 2]
  return (
    <>
      <div className="scr-kpi">
        <b>{total}</b><span>in 6 months</span>
        {prev && <em className={last.count >= prev.count ? 'is-up' : 'is-down'}>{last.count - prev.count >= 0 ? '+' : ''}{last.count - prev.count} vs {prev.label}</em>}
      </div>
      <div className="scr-mc" role="img" aria-label={`Ideas submitted per month: ${months.map((m) => `${m.label} ${m.count}`).join(', ')}`}>
        <div className="scr-mc-y">{ticks.map((t) => <span key={t}>{Number.isInteger(t) ? t : t.toFixed(1)}</span>)}</div>
        <div className="scr-mc-plot">
          {ticks.map((t) => <i key={t} className="scr-mc-grid" style={{ bottom: `${(t / max) * 100}%` }} />)}
          {months.map((m) => (
            <div key={m.key} className="scr-mc-col" tabIndex={0}>
              {m.count > 0 && <span className="scr-mc-bar" style={{ height: `${(m.count / max) * 100}%` }}>{m === peak && <b>{m.count}</b>}</span>}
              <span className="scr-tip" role="tooltip"><b>{m.label}</b>{plural(m.count)} submitted</span>
            </div>
          ))}
        </div>
      </div>
      <div className="scr-mc-x">{months.map((m) => <span key={m.key}>{m.label}</span>)}</div>
    </>
  )
}

/* ── AI score spread: one segmented bar (ordinal ramp) + a labelled legend ── */
const BAND_COLOR = ['#6a4fcf', '#8669e3', '#a48cf0', '#c6b8fa']
const Scores = ({ d }: { d: Analytics }) => {
  const bands = d.scoreBands || []
  const n = bands.reduce((a, b) => a + b.count, 0)
  if (!n) return <p className="scr-note">No AI-scored ideas yet.</p>
  return (
    <>
      <div className="scr-kpi"><b>{d.avgScore ?? '—'}</b><span>/ 100 average · {plural(n)} scored</span></div>
      <div className="scr-sbar" role="img" aria-label={bands.map((b) => `${b.label} ${b.count}`).join(', ')}>
        {bands.map((b, i) => b.count > 0 && (
          <span key={b.label} className="scr-sbar-p" tabIndex={0} style={{ flexGrow: b.count, background: BAND_COLOR[i] }}>
            <span className="scr-tip" role="tooltip"><b>{b.label} · {b.min}–{b.max}</b>{plural(b.count)} · {pct(b.count, n)}%</span>
          </span>
        ))}
      </div>
      <ul className="scr-legend">
        {bands.map((b, i) => (
          <li key={b.label}>
            <i style={{ background: BAND_COLOR[i] }} />
            <span>{b.label}<small>{b.min}–{b.max}</small></span>
            <b>{b.count}</b><em>{pct(b.count, n)}%</em>
          </li>
        ))}
      </ul>
    </>
  )
}

/* ── ranked lists (domains, branches) ── */
const Ranked = ({ items, total, domain, limit = 6 }: { items: NV[]; total: number; domain?: boolean; limit?: number }) => {
  if (!items.length) return <p className="scr-note">Nothing to show yet.</p>
  const shown = items.length > limit ? [...items.slice(0, limit - 1), { name: `${items.length - limit + 1} more`, value: items.slice(limit - 1).reduce((a, x) => a + x.value, 0) }] : items
  const max = Math.max(1, ...shown.map((x) => x.value))
  return (
    <ol className="scr-rank">
      {shown.map((x, i) => (
        <li key={x.name} tabIndex={0}>
          {domain ? <DomainTile domain={x.name} small /> : <span className="scr-rank-n">{i + 1}</span>}
          <div className="scr-rank-t">
            <div><span title={x.name}>{x.name}</span><b>{x.value}</b><em>{pct(x.value, total)}%</em></div>
            <span className="scr-rank-bar"><i style={{ width: `${(x.value / max) * 100}%` }} /></span>
          </div>
          <span className="scr-tip" role="tooltip"><b>{x.name}</b>{plural(x.value)} · {pct(x.value, total)}% of all</span>
        </li>
      ))}
    </ol>
  )
}

const Box = ({ title, sub, wide, children }: { title: string; sub?: string; wide?: boolean; children: ReactNode }) => (
  <section className={`scr-box scr-an-box${wide ? ' is-wide' : ''}`}>
    <header><h6>{title}</h6>{sub && <p>{sub}</p>}</header>
    {children}
  </section>
)

const ReviewAnalytics = ({ api, role, instituteId, onOpen }: { api: StartupApi; role: 'college' | 'eklav'; instituteId: string; onOpen: (id: string) => void }) => {
  const [data, setData] = useState<Analytics | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setData(null)
    api<{ data: Analytics }>(`/review/analytics${instituteId ? `?instituteId=${instituteId}` : ''}`)
      .then(j => setData(j.data)).catch(e => setError(e.message))
  }, [api, instituteId])

  if (error) return <div className="aui-alert"><span>{error}</span></div>
  if (!data) return <div className="aui-card"><div className="aui-empty"><FaSpinner className="aui-spin" /> Loading analytics…</div></div>
  if (!data.total) return <div className="aui-card"><EmptyState icon={FaChartBar} title="No data yet" text="Analytics appear once students submit startup ideas." /></div>

  const colleges = role === 'eklav' && !instituteId ? data.byCollege : []
  const maxCollege = Math.max(1, ...colleges.map((c) => c.value))
  return (
    <>
      <StatCards items={[
        { label: 'Ideas submitted', value: data.total, icon: FaLightbulb, tone: 'orange' },
        { label: 'In progress', value: data.active, icon: FaBolt, tone: 'blue' },
        { label: 'Average AI score', value: data.avgScore != null ? `${data.avgScore}/100` : '—', icon: FaRobot, tone: 'purple' },
        { label: 'Recommended', value: data.recommended, icon: FaStar, tone: 'amber' },
        { label: 'In incubation', value: data.incubation, icon: FaRocket, tone: 'green' },
        { label: 'Launched', value: data.launched, icon: FaFlagCheckered, tone: 'green' },
      ]} />
      <div className="aui-card">
        <div className="scr-an">
          <Box title="Startup funnel" sub="How far ideas get, from submission to launch">
            <Funnel d={data} />
          </Box>
          <div className="scr-an-stack">
            <Box title="Ideas submitted" sub="Last 6 months"><Monthly months={data.monthly} /></Box>
            <Box title="AI score spread" sub="Every scored idea, by score band"><Scores d={data} /></Box>
          </div>
          <Box title="Top domains" sub="Where students are building"><Ranked items={data.byDomain} total={data.total} domain /></Box>
          <Box title="Branches" sub="Who is submitting"><Ranked items={data.byBranch} total={data.total} /></Box>

          {colleges.length > 0 && (
            <Box title="Colleges" sub="Ideas, quality and progress per college" wide>
              <div className="aui-table-scroll">
                <table className="aui-table scr-table scr-ctable">
                  <thead><tr><th style={{ width: 44 }}>#</th><th>College</th><th style={{ width: '28%' }}>Ideas</th><th>Avg AI score</th><th>Approved</th><th>Incubation</th><th>Approval rate</th></tr></thead>
                  <tbody>
                    {colleges.map((c, i) => (
                      <tr key={c.name}>
                        <td className="aui-num">{i + 1}</td>
                        <td><b className="scr-ct-name">{c.name}</b></td>
                        <td><div className="scr-ct-ideas"><span className="scr-rank-bar"><i style={{ width: `${(c.value / maxCollege) * 100}%` }} /></span><b>{c.value}</b></div></td>
                        <td>{c.avgScore != null ? <><b>{c.avgScore}</b><span className="aui-hint">/100</span></> : <span className="aui-hint">—</span>}</td>
                        <td>{c.approved}</td>
                        <td>{c.incubation}</td>
                        <td>{pct(c.approved, c.value)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Box>
          )}

          <Box title="Top ideas" sub="Highest Startup XP among active ideas" wide>
            {data.top.length ? (
              <div className="aui-table-scroll">
                <table className="aui-table scr-table">
                  <thead><tr><th style={{ width: 44 }}>#</th><th>Idea</th><th>{role === 'eklav' ? 'College' : 'Student'}</th><th>AI Score</th><th>Startup XP</th><th>Stage</th><th /></tr></thead>
                  <tbody>
                    {data.top.map((t, i) => (
                      <tr key={t._id}>
                        <td className="aui-num">{i + 1}</td>
                        <td><div className="scr-title"><b>{t.title}</b>{role === 'eklav' && <small>{t.studentName}</small>}</div></td>
                        <td><span className="aui-hint">{role === 'eklav' ? t.instituteName : t.studentName}</span></td>
                        <td><b>{t.aiScore}</b><span className="aui-hint">/100</span></td>
                        <td>{t.xp}</td>
                        <td><StageBadge stage={t.stage} running={false} /></td>
                        <td style={{ textAlign: 'right' }}><button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => onOpen(t._id)}>Open</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="scr-note">No AI-scored ideas yet.</p>}
          </Box>
        </div>
      </div>
    </>
  )
}

export default ReviewAnalytics
