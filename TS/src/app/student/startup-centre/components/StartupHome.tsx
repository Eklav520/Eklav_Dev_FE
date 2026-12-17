/* Student → Innovation Hub → Startup Centre: hero, stats, my journey, programs and my ideas */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight, Award, Play, Trash2, CalendarDays, Lightbulb, Loader2, Plus, Rocket, Trophy, UserRound, Users, Wallet, Sparkles, FilePen,
} from 'lucide-react'
import { type IdeaLight, type HistoryItem, EVENT_TYPE, fmtDate, fmtDateTime, progressOf, useStartupApi, MENTOR_CONNECT_ENABLED, STUDENT_DELETE_STAGES } from '@/app/startup/startupShared'
import { Journey, StageBadge } from '@/app/startup/StartupParts'
import { BASE, DomainTile, Page, PageHead } from './common'
import heroImg from '@/assets/images/startup/startup-hero.webp'
import NotificationBell, { type StartupNotification } from './NotificationBell'
import { MAX_STARTUP_IDEAS, useStartupCheckout } from './StartupGate'
import HowItWorks from './HowItWorks'

type Dash = {
  stats: { submitted: number; active: number; incubation: number; launched: number; drafts: number; xp: number }
  limits?: { ideas: number; used: number; canUpgrade?: boolean }
  ideas: IdeaLight[]
  focus: (IdeaLight & { history: HistoryItem[] }) | null
  events: { _id: string; title: string; type: string; date: string; highlights: string[]; mode: string }[]
  mentorCount: number
  sessions: { _id: string; mentorName: string; topic: string; status: string; scheduledAt: string | null }[]
  notifications?: StartupNotification[]
}

export const IdeaCard = ({ idea, onOpen, onDelete, deleting }: { idea: IdeaLight; onOpen: () => void; onDelete?: () => void; deleting?: boolean }) => (
  <div className="ssc-idea" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
    <div className="ssc-idea-h">
      <DomainTile domain={idea.domain} />
      <div style={{ minWidth: 0 }}>
        <b>{idea.title}</b>
        <small>{idea.startupCode ? `${idea.startupCode} · ` : ''}{idea.domain || 'No domain yet'}{idea.mine === false ? ' · Team member' : ''}</small>
      </div>
      {onDelete && (
        <button type="button" className="ssc-idea-del" title="Delete this idea" aria-label={`Delete ${idea.title}`} disabled={deleting}
          onClick={(e) => { e.stopPropagation(); onDelete() }} onKeyDown={(e) => e.stopPropagation()}>
          {deleting ? <Loader2 size={15} className="sc-spin" /> : <Trash2 size={15} />}
        </button>
      )}
    </div>
    {idea.shortDescription && <p>{idea.shortDescription}</p>}
    <div className="ssc-prog-bar" title={`${progressOf(idea.stage)}% of the journey`}><i style={{ width: `${progressOf(idea.stage)}%` }} /></div>
    <div className="ssc-idea-f">
      <StageBadge stage={idea.stage} running={idea.aiRunning} />
      {idea.recommended && <span className="sc-badge t-green"><Award size={11} /> Recommended</span>}
      {idea.aiScore != null && <span className="ssc-score">{idea.aiScore}<span className="sc-muted" style={{ fontWeight: 600 }}>/100</span></span>}
    </div>
  </div>
)

const StartupHome = () => {
  const { api, user } = useStartupApi()
  const navigate = useNavigate()
  const [d, setD] = useState<Dash | null>(null)
  const [err, setErr] = useState('')
  const [howOpen, setHowOpen] = useState(false)
  const [deleting, setDeleting] = useState('')
  const [actionErr, setActionErr] = useState('')
  const canDelete = (i: IdeaLight) => i.mine !== false && STUDENT_DELETE_STAGES.includes(i.stage) && !i.aiRunning
  const removeIdea = async (i: IdeaLight) => {
    const what = i.stage === 'draft' ? 'this draft' : 'this idea, its AI evaluation and its documents'
    if (!window.confirm(`Delete “${i.title}”?\n\nThis permanently removes ${what}. It cannot be undone.`)) return
    setDeleting(i._id); setActionErr('')
    try { await api(`/ideas/${i._id}`, { method: 'DELETE' }); await load() }
    catch (e: any) { setActionErr(e.message) }
    finally { setDeleting('') }
  }

  const load = () => api<Dash>('/dashboard').then(setD).catch((e) => setErr(e.message))
  useEffect(() => { load() }, [api]) // eslint-disable-line react-hooks/exhaustive-deps
  // keep the cards fresh while Eklav AI is evaluating
  const evaluating = !!d?.ideas.some((i) => i.aiRunning)
  useEffect(() => {
    if (!evaluating) return
    const t = setInterval(load, 4000)
    return () => clearInterval(t)
  }, [evaluating]) // eslint-disable-line react-hooks/exhaustive-deps

  const slotMax = d?.limits?.ideas ?? MAX_STARTUP_IDEAS
  const slotUsed = d?.limits?.used ?? 0
  const slotsFull = !!d && slotUsed >= slotMax
  // on the 6-idea plan: upgrade to 12 ideas for the difference in price (same end date)
  const canUpgrade = !!d?.limits?.canUpgrade
  const upgrade = useStartupCheckout(() => { load() })
  const submit = () => { if (!slotsFull) navigate(`${BASE}/submit`) }
  const stats = d?.stats
  const statItems = [
    { label: 'Ideas Submitted', value: stats?.submitted, icon: Lightbulb, color: '#f59e0b', bg: '#fffbeb' },
    { label: 'Active Projects', value: stats?.active, icon: Users, color: '#7c3aed', bg: '#f3efff' },
    { label: 'In Incubation', value: stats?.incubation, icon: Rocket, color: '#f97316', bg: '#fff7ed' },
    { label: 'Launched Startups', value: stats?.launched, icon: Trophy, color: '#eab308', bg: '#fefce8' },
  ]

  return (
    <Page>
      <PageHead title="Startup Centre" subtitle="Turn your ideas into real startups"
        right={(
          <>
            <div className="ssc-stats is-head">
              {statItems.map(({ label, value, icon: Icon, color, bg }) => (
                <div key={label} className="ssc-stat" title={label}>
                  <span className="ssc-stat-i" style={{ background: bg, color }}><Icon size={17} /></span>
                  <div><b>{d ? (value ?? 0) : '—'}</b><small>{label}</small></div>
                </div>
              ))}
            </div>
            <NotificationBell items={d?.notifications || []} storageKey={`eklav-startup-seen-${(user as any)?._id || (user as any)?.email || 'me'}`} />
          </>
        )} />

      <div className="ssc-hero">
        <div>
          <h2>Eklav <span>Startup Centre</span></h2>
          <div className="ssc-hero-tag">Ideate • Validate • Build • Incubate • Launch</div>
          <p>A complete ecosystem to turn your innovative ideas into real startups — AI evaluation, mentor guidance, MVP support, incubation and funding.</p>
          <div className="ssc-hero-btns">
            <button type="button" className="sc-btn is-orange" onClick={submit} disabled={slotsFull} title={slotsFull ? `All ${slotMax} idea slots are used` : undefined}>Submit Your Idea <ArrowRight size={16} /></button>
            <button type="button" className="sc-btn ssc-outline" onClick={() => navigate(`${BASE}/events`)}>Explore Programs</button>
            <button type="button" className="ssc-hero-how" onClick={() => setHowOpen(true)}><span><Play size={12} fill="currentColor" /></span> How it works</button>
          </div>
        </div>
        <div className="ssc-rocket"><img src={heroImg} alt="A student working with the Eklav AI assistant" loading="eager" /></div>
        <div className="ssc-feats">
          {MENTOR_CONNECT_ENABLED ? (
            <button type="button" className="ssc-feat" onClick={() => navigate(`${BASE}/mentors`)}>
              <span className="ssc-feat-i"><UserRound size={16} /></span>
              <span><b>Expert Mentorship</b><small>{d?.mentorCount ? `${d.mentorCount} mentors from industry` : 'Guidance from industry experts'}</small></span>
            </button>
          ) : (
            <div className="ssc-feat is-static">
              <span className="ssc-feat-i"><UserRound size={16} /></span>
              <span><b>Expert Feedback</b><small>Reviewers guide your idea</small></span>
            </div>
          )}
          <button type="button" className="ssc-feat" onClick={() => navigate(`${BASE}/events`)}>
            <span className="ssc-feat-i"><Award size={16} /></span>
            <span><b>Incubation Support</b><small>Build and scale your MVP</small></span>
          </button>
          <button type="button" className="ssc-feat" onClick={() => navigate(`${BASE}/events`)}>
            <span className="ssc-feat-i"><Wallet size={16} /></span>
            <span><b>Funding Opportunities</b><small>Connect with investors & grants</small></span>
          </button>
        </div>
      </div>

      {err && <div className="ssc-err">{err}</div>}
      {!d && !err && <div className="ssc-loading"><Loader2 size={30} className="sc-spin" /></div>}

      {d && (
        <>
          <div className="ssc-row">
            <div className="ssc-card">
              <div className="ssc-card-h">
                <h3>My Startup Journey</h3>
                {d.focus && <button type="button" className="ssc-link" onClick={() => navigate(`${BASE}/idea/${d.focus!._id}`)}>Open idea →</button>}
              </div>
              {d.focus ? (
                <>
                  <div className="ssc-focus-t">
                    <b>{d.focus.title}</b>
                    <StageBadge stage={d.focus.stage} running={d.focus.aiRunning} />
                  </div>
                  {d.focus.stage === 'draft'
                    ? <div className="ssc-note is-info"><FilePen size={18} /><div><b>Your idea is still a draft</b>Finish the 4 steps and submit it to get your AI evaluation.</div>
                        <button type="button" className="sc-btn is-primary is-sm" onClick={() => navigate(`${BASE}/submit?id=${d.focus!._id}`)}>Continue</button></div>
                    : <Journey stage={d.focus.stage} aiRunning={d.focus.aiRunning} history={d.focus.history} />}
                </>
              ) : (
                <div className="ssc-empty-big">
                  <Sparkles size={30} color="#7c3aed" />
                  <h4>Start your startup journey</h4>
                  <p>Submit your first idea — Eklav AI evaluates it in seconds and your college reviews it.</p>
                  <button type="button" className="sc-btn is-primary" onClick={submit}><Plus size={15} /> Submit Your Idea</button>
                </div>
              )}
            </div>

            <div className="ssc-card">
              <div className="ssc-card-h"><h3>Ongoing Programs</h3><a href={`${BASE}/events`} onClick={(e) => { e.preventDefault(); navigate(`${BASE}/events`) }}>View All</a></div>
              {d.events.length ? d.events.map((ev) => (
                <div key={ev._id} className="ssc-prog">
                  <div className="ssc-prog-art"><Trophy size={30} /></div>
                  <div style={{ minWidth: 0 }}>
                    <b>{ev.title}</b>
                    <small>{EVENT_TYPE[ev.type] || 'Program'} · {fmtDate(ev.date)}{ev.highlights?.length ? ` · ${ev.highlights.join(' • ')}` : ''}</small>
                    <button type="button" className="sc-btn is-primary is-sm" onClick={() => navigate(`${BASE}/events`)}>Apply Now</button>
                  </div>
                </div>
              )) : <div className="sc-empty"><CalendarDays size={16} style={{ verticalAlign: -3, marginRight: 6 }} />No open programs right now. New pitch days and programs appear here.</div>}
              {MENTOR_CONNECT_ENABLED && d.sessions.length > 0 && (
                <>
                  <div className="ssc-card-h" style={{ marginTop: 16, marginBottom: 8 }}><h3 style={{ fontSize: '.92rem' }}>Mentor Sessions</h3>
                    <a href={`${BASE}/mentors`} onClick={(e) => { e.preventDefault(); navigate(`${BASE}/mentors`) }}>Manage</a></div>
                  {d.sessions.map((s) => (
                    <div key={s._id} className="ssc-fact" style={{ marginBottom: 8 }}>
                      <Users size={16} />
                      <div><b>{s.mentorName}</b>{s.status === 'scheduled' ? `Scheduled · ${fmtDateTime(s.scheduledAt)}` : `Requested · ${s.topic}`}</div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          <div className="ssc-card">
            <div className="ssc-card-h">
              <h3>My Startup Ideas ({d.ideas.length})</h3>
              <span className={`ssc-slots${slotsFull ? ' is-full' : ''}`} title={`You can place up to ${slotMax} startup ideas`}>
                <i style={{ ['--w' as string]: `${Math.min(100, (slotUsed / slotMax) * 100)}%` }} />
                {slotUsed}/{slotMax} ideas placed
              </span>
              {canUpgrade && (
                <button type="button" className="ssc-upgrade" onClick={() => upgrade.buy('12months')} disabled={upgrade.busy}>
                  {upgrade.busy ? <Loader2 size={13} className="sc-spin" /> : <Sparkles size={13} />} Upgrade to {MAX_STARTUP_IDEAS} ideas
                </button>
              )}
            </div>
            {(actionErr || upgrade.err) && <div className="ssc-note is-warn" style={{ marginBottom: 12 }}><div>{actionErr || upgrade.err}</div></div>}
            <div className="ssc-ideas">
              {d.ideas.map((i) => (
                <IdeaCard key={i._id} idea={i} onOpen={() => navigate(i.stage === 'draft' ? `${BASE}/submit?id=${i._id}` : `${BASE}/idea/${i._id}`)}
                  onDelete={canDelete(i) ? () => removeIdea(i) : undefined} deleting={deleting === i._id} />
              ))}
              <div className={`ssc-new${slotsFull ? ' is-full' : ''}`} role="button" tabIndex={0} aria-disabled={slotsFull} onClick={submit} onKeyDown={(e) => e.key === 'Enter' && submit()}>
                <span><Plus size={20} /></span>
                {slotsFull
                  ? `All ${slotMax} idea slots used — ${canUpgrade ? `upgrade to ${MAX_STARTUP_IDEAS} ideas, or ` : ''}delete an idea that is not yet under review to free one`
                  : 'Submit a new idea'}
              </div>
            </div>
          </div>
        </>
      )}
      <HowItWorks show={howOpen} onClose={() => setHowOpen(false)} onStart={submit} canStart={!slotsFull} />
    </Page>
  )
}

export default StartupHome
