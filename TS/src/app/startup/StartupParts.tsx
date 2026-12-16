/* Startup Centre building blocks shared by the student pages and the reviewer pages.
   Wrap them in an element with class "sc-light" or "sc-dark" (see startup.css). */
import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  Bot, Briefcase, Calendar, Eye, Film, Image as ImageIcon, Link2, PlayCircle, X, Check, CheckCircle2, Clock, Cpu, Download, ExternalLink, FileText, Flag, Lightbulb,
  Leaf, HeartPulse, Sprout, Landmark, Brain, ShoppingBag, Utensils, Bus, Zap, Building2, HandHeart, Clapperboard, type LucideIcon,
  Loader2, MessageSquare, RefreshCw, Rocket, Send, Trash2, GraduationCap, Mail, Phone, Plus, HelpCircle, Sparkles, Star, TrendingUp, TriangleAlert, User, Users, Code2, Presentation,
} from 'lucide-react'
import {
  type AiReport, type Criterion, type Feedback, type HistoryItem, type Idea, type IdeaDoc, type Member, type Stage,
  CRITERION_INFO, DOC_KIND, TEAM_ROLES, JOURNEY, REVIEW_STEP, bandOf, STAGE_LABEL, STAGE_TONE, fmtDate, fmtDateTime, fmtShort, fmtSize, initials, journeyOf, previewOf, verdictTone,
} from './startupShared'
import './startup.css'

export const StageBadge = ({ stage, running }: { stage: Stage; running?: boolean }) => (
  <span className={`sc-badge t-${STAGE_TONE[stage]}`}>
    {stage === 'submitted' && running !== false ? <Loader2 size={11} className="sc-spin" /> : null}
    {stage === 'submitted' && running === false ? 'AI Evaluation Pending' : STAGE_LABEL[stage]}
  </span>
)

/* domain → icon + colours for the idea tile */
const DOMAIN_LOOK: [RegExp, LucideIcon, string, string][] = [
  [/environment|sustain/i, Leaf, '#22c55e', '#15803d'],
  [/education|edtech/i, GraduationCap, '#6366f1', '#4338ca'],
  [/health/i, HeartPulse, '#f43f5e', '#be123c'],
  [/agri/i, Sprout, '#84cc16', '#4d7c0f'],
  [/fintech|finance/i, Landmark, '#0ea5e9', '#0369a1'],
  [/iot|automation/i, Cpu, '#14b8a6', '#0f766e'],
  [/\bai\b|ml|artificial/i, Brain, '#a855f7', '#7e22ce'],
  [/commerce|retail/i, ShoppingBag, '#f97316', '#c2410c'],
  [/food|hospital/i, Utensils, '#f59e0b', '#b45309'],
  [/transport|mobility|parking/i, Bus, '#3b82f6', '#1d4ed8'],
  [/energy/i, Zap, '#eab308', '#a16207'],
  [/city|cities/i, Building2, '#64748b', '#334155'],
  [/social/i, HandHeart, '#ec4899', '#be185d'],
  [/media|entertain/i, Clapperboard, '#8b5cf6', '#6d28d9'],
]
/** The idea's domain as a coloured icon tile (student cards, idea header, reviewer tables). */
export const DomainTile = ({ domain, large, small }: { domain: string; large?: boolean; small?: boolean }) => {
  const look = DOMAIN_LOOK.find(([re]) => re.test(domain || ''))
  const [, Icon, a, b] = look || [null, Lightbulb, '#8b5cf6', '#6d28d9']
  return (
    <span className={`sc-tile${large ? ' is-lg' : small ? ' is-sm' : ''}`} title={domain || undefined}
      style={{ background: `linear-gradient(135deg, ${a}, ${b})`, boxShadow: `0 ${small ? 4 : 6}px ${small ? 10 : 16}px ${a}40` }}>
      <Icon size={large ? 40 : small ? 20 : 24} strokeWidth={1.8} />
    </span>
  )
}

export const VerdictBadge = ({ verdict }: { verdict: string }) =>
  verdict ? <span className={`sc-badge t-${verdictTone(verdict)}`}>{verdict}</span> : null

export const ScoreRing = ({ score, size = 116, stroke = 10 }: { score: number; size?: number; stroke?: number }) => {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = score >= 80 ? '#22c55e' : score >= 70 ? '#f59e0b' : score >= 60 ? '#3b82f6' : '#ef4444'
  return (
    <div className="sc-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sc-track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(100, score)) / 100)} style={{ transition: 'stroke-dashoffset .8s ease' }} />
      </svg>
      <div className="sc-ring-v"><b>{score}</b><small>/ 100</small></div>
    </div>
  )
}

/* ── the student's journey ── */
const JOURNEY_ICON = [Lightbulb, Bot, User, Code2, Users, Rocket]
export const Journey = ({ stage, aiRunning, history = [], compact }: { stage: Stage; aiRunning?: boolean; history?: HistoryItem[]; compact?: boolean }) => {
  const states = journeyOf(stage, aiRunning)
  const when = (keys: Stage[]) => {
    const h = [...history].reverse().find((x) => keys.includes(x.stage))
    return h ? fmtShort(h.at) : ''
  }
  const dates = [
    when(['submitted']), when(['ai_evaluated']), when(['build_mvp', 'changes_requested', 'rejected', 'under_review']),
    when(['build_mvp']), when(['mentor_review']), when(['incubation', 'launched']),
  ]
  // the review step shows the outcome
  const reviewSub = stage === 'changes_requested' ? 'Needs changes' : stage === 'rejected' ? 'Not selected' : ''
  return (
    <div className={`sc-journey${compact ? ' is-compact' : ''}`}>
      {JOURNEY.map((s, i) => {
        const st = states[i]
        const Icon = JOURNEY_ICON[i]
        const sub =
          i === REVIEW_STEP && reviewSub ? reviewSub
            : st === 'done' ? (dates[i] ? `✓ ${dates[i]}` : 'Done')
              : st === 'current' ? (i === REVIEW_STEP ? (stage === 'under_review' ? 'In review' : 'Pending review') : 'In progress')
                : st === 'blocked' ? (i === 1 ? 'Retry needed' : 'Action needed') : stage === 'rejected' ? '—' : 'Upcoming'
        return (
          <div key={s.key} className={`sc-step is-${st}${st === 'current' && i === 1 && aiRunning ? ' is-running' : ''}`}>
            <span className="sc-step-dot">{st === 'done' ? <Check size={compact ? 14 : 17} strokeWidth={3} /> : <Icon size={compact ? 14 : 16} />}</span>
            <span className="sc-step-l">{s.label}</span>
            <span className="sc-step-s">{sub}</span>
          </div>
        )
      })}
    </div>
  )
}

/* ── AI evaluation report ── */
export const AiReportView = ({ idea, onRetry, retrying, retryLabel = 'Try again' }: {
  idea: Pick<Idea, 'ai' | 'aiRunning' | 'stage' | 'title'>; onRetry?: () => void; retrying?: boolean; retryLabel?: string
}) => {
  const ai = idea.ai
  if (idea.aiRunning) {
    return (
      <div className="sc-ai-wait">
        <span className="sc-ai-wait-i"><Bot size={26} /></span>
        <div>
          <h5>AI Evaluation is in progress…</h5>
          <p>Eklav AI is analysing the idea for innovation, feasibility, impact and business potential. The report appears here in a few seconds.</p>
        </div>
        <Loader2 size={22} className="sc-spin" style={{ marginLeft: 'auto', color: 'var(--sc-primary)' }} />
      </div>
    )
  }
  if (!ai || !ai.criteria?.length) {
    if (ai?.error || idea.stage === 'submitted') {
      return (
        <div className="sc-ai-wait is-error">
          <span className="sc-ai-wait-i"><TriangleAlert size={24} /></span>
          <div>
            <h5>AI evaluation did not finish</h5>
            <p>{ai?.error || 'Eklav AI could not evaluate this idea yet.'}</p>
          </div>
          {onRetry && <button type="button" className="sc-btn is-primary is-sm" disabled={retrying} onClick={onRetry}>
            {retrying ? <Loader2 size={14} className="sc-spin" /> : <RefreshCw size={14} />} {retryLabel}</button>}
        </div>
      )
    }
    return <div className="sc-empty">The AI evaluation report appears once the idea is submitted.</div>
  }
  return <AiReportBody ai={ai} onRetry={onRetry} retrying={retrying} retryLabel={retryLabel} />
}

const CRIT_ICON: Record<string, ReactNode> = {
  innovation: <Lightbulb size={18} />, feasibility: <Cpu size={18} />, impact: <Users size={18} />,
  business: <Briefcase size={18} />, clarity: <FileText size={18} />,
}

const CRIT_SHORT: Record<string, string> = { innovation: 'Innovation', feasibility: 'Feasibility', impact: 'Impact', business: 'Business', clarity: 'Clarity' }

const CritList = ({ title, items, tone, icon }: { title: string; items?: string[]; tone: string; icon: ReactNode }) => (
  <div className={`sc-crit-col is-${tone}`}>
    <h6>{title}</h6>
    {items?.length
      ? <ul>{items.map((x, i) => <li key={i}>{icon}<span>{x}</span></li>)}</ul>
      : <p className="sc-crit-none">Nothing noted</p>}
  </div>
)

/** Five-segment meter: each segment is a fifth of the maximum (4 points out of 20). */
const SegMeter = ({ score, max, tone }: { score: number; max: number; tone: string }) => {
  const step = max / 5
  return (
    <div className={`sc-meter t-${tone}`} role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={score} aria-label={`${score} out of ${max}`}>
      {[0, 1, 2, 3, 4].map((i) => <span key={i}><i style={{ width: `${Math.max(0, Math.min(1, (score - i * step) / step)) * 100}%` }} /></span>)}
    </div>
  )
}

const CriterionCard = ({ c }: { c: Criterion }) => {
  const max = c.max || 20
  const band = bandOf(c.score, max)
  const detailed = !!(c.analysis || c.strengths?.length || c.gaps?.length || c.suggestions?.length)
  return (
    <div className="sc-crit">
      <div className="sc-crit-h">
        <span className="sc-crit-ic">{CRIT_ICON[c.key] || <Sparkles size={18} />}</span>
        <div className="sc-crit-t">
          <b>{c.label}</b>
          <small>{CRITERION_INFO[c.key] || ''}</small>
        </div>
        <div className="sc-crit-s">
          <div className="sc-crit-score">
            <span className={`sc-badge t-${band.tone}`}>{band.label}</span>
            <b>{c.score}<small> / {max}</small></b>
          </div>
          <SegMeter score={c.score} max={max} tone={band.tone} />
        </div>
      </div>
      {(c.analysis || c.comment) && (
        <div className="sc-crit-a">
          {c.comment && <p className="sc-crit-verdict">{c.comment}</p>}
          {c.analysis && <p>{c.analysis}</p>}
        </div>
      )}
      {detailed && (
        <div className="sc-crit-cols">
          <CritList title="What works" items={c.strengths} tone="good" icon={<CheckCircle2 size={14} />} />
          <CritList title="Gaps found" items={c.gaps} tone="warn" icon={<Flag size={14} />} />
          <CritList title="How to improve" items={c.suggestions} tone="next" icon={<TrendingUp size={14} />} />
        </div>
      )}
    </div>
  )
}

const AiReportBody = ({ ai, onRetry, retrying, retryLabel }: { ai: AiReport; onRetry?: () => void; retrying?: boolean; retryLabel: string }) => {
  const legacy = !ai.criteria.some((c) => c.analysis || c.suggestions?.length)
  return (
    <div className="sc-ai">
      {ai.error && (
        <div className="sc-ai-wait is-error">
          <span className="sc-ai-wait-i"><TriangleAlert size={22} /></span>
          <div><h5>The last re-evaluation did not finish</h5><p>{ai.error} Showing the previous report.</p></div>
        </div>
      )}
      <div className="sc-ai-top">
        <div className="sc-ai-ring">
          <ScoreRing score={ai.score} />
          <VerdictBadge verdict={ai.verdict} />
        </div>
        <div className="sc-ai-sum">
          <h5>AI Evaluation Summary</h5>
          <p>{ai.summary || '—'}</p>
          <div className="sc-ai-mini">
            {ai.criteria.map((c) => {
              const band = bandOf(c.score, c.max || 20)
              return (
                <a key={c.key} href={`#crit-${c.key}`} onClick={(e) => { e.preventDefault(); document.getElementById(`crit-${c.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
                  <span title={c.label}>{CRIT_SHORT[c.key] || c.label}</span>
                  <b className={`t-${band.tone}`}>{c.score}<small>/{c.max || 20}</small></b>
                </a>
              )
            })}
          </div>
        </div>
        <div className="sc-ai-meta">
          <h5 style={{ margin: 0, fontSize: '.88rem', fontWeight: 800, color: 'var(--sc-text)' }}>Evaluation Details</h5>
          <div><Calendar size={14} /> Evaluated On <b>{fmtDate(ai.evaluatedAt)}</b></div>
          <div><Cpu size={14} /> Model <b>{ai.model || 'Eklav AI'}</b></div>
          <div><Clock size={14} /> Evaluation Time <b>{ai.durationMs ? ((s) => `${s} second${s === 1 ? '' : 's'}`)(Math.max(1, Math.round(ai.durationMs / 1000))) : '—'}</b></div>
          {onRetry && <button type="button" className="sc-btn is-sm" disabled={retrying} onClick={onRetry} style={{ marginTop: 4 }}>
            {retrying ? <Loader2 size={13} className="sc-spin" /> : <RefreshCw size={13} />} {retryLabel}</button>}
        </div>
      </div>

      <div className="sc-ai-sec">
        <div className="sc-ai-sec-h">
          <h5>Parameter-wise Analysis</h5>
          <span>Each parameter is scored out of 20 · Strong 16+ · Good 12–15 · Fair 8–11 · Weak below 8</span>
        </div>
        {legacy && (
          <div className="sc-ai-legacy"><Sparkles size={14} /> This report was created before detailed analysis was available. Re-run the AI evaluation to get strengths, gaps and suggestions for every parameter.</div>
        )}
        <div className="sc-crits">
          {ai.criteria.map((c) => <div key={c.key} id={`crit-${c.key}`}><CriterionCard c={c} /></div>)}
        </div>
      </div>

      <div className="sc-ai-sec">
        <div className="sc-ai-sec-h"><h5>Overall Assessment</h5></div>
        <div className="sc-ai-3">
          <div className="sc-ai-box">
            <h5>Strengths</h5>
            <ul className="sc-list is-good">{(ai.strengths.length ? ai.strengths : ['—']).map((x, i) => <li key={i}><Sparkles size={14} />{x}</li>)}</ul>
          </div>
          <div className="sc-ai-box">
            <h5>Areas to Improve</h5>
            <ul className="sc-list is-warn">{(ai.improvements.length ? ai.improvements : ['—']).map((x, i) => <li key={i}><Flag size={14} />{x}</li>)}</ul>
          </div>
          <div className="sc-ai-box">
            <h5>Recommended Next Steps</h5>
            <ol className="sc-steps-list">{(ai.nextSteps.length ? ai.nextSteps : ['Proceed to admin review.']).map((x, i) => <li key={i}><span>{i + 1}</span>{x}</li>)}</ol>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── idea content ── */
const Text = ({ v }: { v?: string }) => (v?.trim() ? <p>{v}</p> : <p className="is-empty">Not provided</p>)

const OvItem = ({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) => (
  <div className={`sc-ov-item${wide ? ' is-wide' : ''}`}><span className="sc-ov-label">{label}</span>{children}</div>
)

const OvGroup = ({ icon, title, sub, cols = 2, children }: { icon: ReactNode; title: string; sub: string; cols?: 1 | 2 | 3; children: ReactNode }) => (
  <div className="sc-ov-group">
    <div className="sc-ov-h">
      <span className="sc-ov-ic">{icon}</span>
      <div><b>{title}</b><small>{sub}</small></div>
    </div>
    <div className={`sc-ov-body is-${cols}`}>{children}</div>
  </div>
)

export const IdeaOverview = ({ idea }: { idea: Idea }) => {
  const links = [
    idea.mvpUrl && { href: idea.mvpUrl, icon: <Rocket size={14} />, label: 'Live MVP' },
    idea.repoUrl && { href: idea.repoUrl, icon: <Code2 size={14} />, label: 'Source Code' },
    idea.demoUrl && { href: idea.demoUrl, icon: <Presentation size={14} />, label: 'Demo' },
  ].filter(Boolean) as { href: string; icon: ReactNode; label: string }[]
  return (
    <div className="sc-ov">
      <OvGroup icon={<Lightbulb size={17} />} title="The Idea" sub="The problem and how the team solves it">
        <OvItem label="Problem statement"><Text v={idea.problem} /></OvItem>
        <OvItem label="Proposed solution"><Text v={idea.solution} /></OvItem>
      </OvGroup>
      <OvGroup icon={<Users size={17} />} title="Market & Value" sub="Who it is for and why they will care">
        <OvItem label="Target users / customers"><Text v={idea.targetUsers} /></OvItem>
        <OvItem label="Value proposition"><Text v={idea.valueProposition} /></OvItem>
      </OvGroup>
      <OvGroup icon={<Briefcase size={17} />} title="Business Model" sub="How it earns, launches and is built" cols={3}>
        <OvItem label="Revenue model"><Text v={idea.revenueModel} /></OvItem>
        <OvItem label="Go-to-market strategy"><Text v={idea.goToMarket} /></OvItem>
        <OvItem label="Key technologies">
          {idea.techStack?.length
            ? <div className="sc-chips">{idea.techStack.map((t) => <span key={t} className="sc-chip">{t}</span>)}</div>
            : <p className="is-empty">Not provided</p>}
        </OvItem>
      </OvGroup>
      <OvGroup icon={<Sparkles size={17} />} title="Impact" sub="Expected benefits and working links" cols={1}>
        <OvItem label="Expected impact & benefits">
          {idea.impacts?.length
            ? <ul className="sc-ov-impacts">{idea.impacts.map((x) => <li key={x}><CheckCircle2 size={15} />{x}</li>)}</ul>
            : <p className="is-empty">Not provided</p>}
        </OvItem>
        {links.length > 0 && (
          <OvItem label="MVP & links">
            <div className="sc-chips">
              {links.map((l) => <a key={l.label} className="sc-btn is-sm" href={l.href} target="_blank" rel="noreferrer">{l.icon} {l.label}</a>)}
            </div>
          </OvItem>
        )}
      </OvGroup>
    </div>
  )
}

/* role tag colour (fixed per role, so the same role always looks the same) */
const ROLE_TONE: Record<string, string> = {
  'team lead': 'purple', founder: 'purple', 'co-founder': 'purple', development: 'blue', developer: 'blue', 'ai / ml': 'green', 'iot & hardware': 'orange',
  'design / ui-ux': 'red', 'business & marketing': 'amber', research: 'blue', finance: 'green', content: 'amber',
}
const roleTone = (m: Member) => (m.isLead ? 'purple' : ROLE_TONE[(m.role || '').toLowerCase()] || 'muted')

const MemberCard = ({ m, onRemove, removing }: { m: Member; onRemove?: () => void; removing?: boolean }) => (
  <div className="sc-mcard">
    <div className="sc-mcard-h">
      {m.photo ? <img className="sc-mcard-av" src={m.photo} alt="" /> : <span className={`sc-mcard-av t-${roleTone(m)}`}>{initials(m.name)}</span>}
      <div style={{ minWidth: 0 }}>
        <b title={m.name}>{m.name}</b>
        <span className={`sc-badge t-${roleTone(m)}`}>{m.role || (m.isLead ? 'Team Lead' : 'Member')}</span>
      </div>
      {onRemove && (
        <button type="button" className="sc-icon-btn is-danger sc-mcard-x" title={`Remove ${m.name}`} disabled={removing} onClick={onRemove}>
          {removing ? <Loader2 size={14} className="sc-spin" /> : <Trash2 size={14} />}</button>
      )}
    </div>
    <div className="sc-mcard-rows">
      <div><GraduationCap size={15} /><span>{m.branch ? `${m.branch}${m.year ? ` (${m.year})` : ''}` : <em>Branch not on profile</em>}</span></div>
      <div><Mail size={15} />{m.email ? <a href={`mailto:${m.email}`} title={m.email}>{m.email}</a> : <em>No email added</em>}</div>
      <div><Phone size={15} />{m.phone ? <a href={`tel:${m.phone}`}>{m.phone}</a> : <em>{m.email && !m.onEklav ? 'Not on Eklav yet' : 'No phone on profile'}</em>}</div>
    </div>
  </div>
)

/** Team cards. Pass onAdd / onRemove (team lead) to manage the team in place. */
export const TeamList = ({ team, teamName, onAdd, onRemove, max = 5 }: {
  team: Member[]
  teamName?: string
  onAdd?: (m: { name: string; email: string; role: string }) => Promise<void>
  onRemove?: (index: number) => Promise<void>
  max?: number
}) => {
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState({ name: '', email: '', role: 'Development' })
  const [busy, setBusy] = useState<string>('')
  const [err, setErr] = useState('')
  const add = async () => {
    if (!onAdd || !f.name.trim()) return
    setBusy('add'); setErr('')
    try { await onAdd({ name: f.name.trim(), email: f.email.trim(), role: f.role }); setF({ name: '', email: '', role: 'Development' }); setAdding(false) }
    catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }
  const remove = async (i: number) => {
    if (!onRemove || !window.confirm(`Remove ${team[i]?.name} from the team?`)) return
    setBusy(`rm-${i}`); setErr('')
    try { await onRemove(i) } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }
  return (
    <div className="sc-teamv">
      <div className="sc-teamv-top">
        <div>
          <h4>Team Members <span>{team.length}</span></h4>
          {teamName && <p>{teamName} · up to {max} members</p>}
        </div>
        {onAdd && team.length < max && !adding && (
          <button type="button" className="sc-btn is-primary" onClick={() => { setAdding(true); setErr('') }}><Plus size={15} /> Add Team Member</button>
        )}
      </div>
      {adding && onAdd && (
        <div className="sc-teamv-add">
          <label><span>Name <em>*</em></span><input className="sc-input" value={f.name} maxLength={120} autoFocus placeholder="Full name" onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label><span>Email</span><input className="sc-input" type="email" value={f.email} maxLength={160} placeholder="name@college.edu" onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label><span>Role</span>
            <select className="sc-input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              {TEAM_ROLES.filter((r) => r !== 'Team Lead').map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <div className="sc-teamv-add-a">
            <button type="button" className="sc-btn" disabled={busy === 'add'} onClick={() => { setAdding(false); setErr('') }}>Cancel</button>
            <button type="button" className="sc-btn is-primary" disabled={!f.name.trim() || busy === 'add'} onClick={add}>
              {busy === 'add' ? <Loader2 size={14} className="sc-spin" /> : <Plus size={14} />} Add</button>
          </div>
          <small>Members who sign in to Eklav with this email can open the idea, add documents and join the discussion.</small>
        </div>
      )}
      {err && <div className="sc-teamv-err">{err}</div>}
      {team.length ? (
        <div className="sc-mcards">
          {team.map((m, i) => (
            <MemberCard key={`${m.email || m.name}-${i}`} m={m} removing={busy === `rm-${i}`} onRemove={onRemove && !m.isLead ? () => remove(i) : undefined} />
          ))}
        </div>
      ) : <div className="sc-empty">No team members added.</div>}
    </div>
  )
}

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'Link' } }
/* file-type icon + colour for the document table */
const fileKind = (d: IdeaDoc): { icon: ReactNode; tone: string; label: string } => {
  const p = previewOf(d)
  if (d.isLink) return p ? { icon: <PlayCircle size={17} />, tone: 'red', label: 'Video link' } : { icon: <Link2 size={17} />, tone: 'blue', label: 'Link' }
  const ext = (d.name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()
  if (p?.kind === 'video') return { icon: <Film size={17} />, tone: 'blue', label: 'Video' }
  if (p?.kind === 'image') return { icon: <ImageIcon size={17} />, tone: 'green', label: 'Image' }
  if (ext === 'pdf') return { icon: <FileText size={17} />, tone: 'red', label: 'PDF' }
  if (['ppt', 'pptx', 'key'].includes(ext)) return { icon: <Presentation size={17} />, tone: 'orange', label: 'Slides' }
  if (['xls', 'xlsx'].includes(ext)) return { icon: <FileText size={17} />, tone: 'green', label: 'Spreadsheet' }
  if (['doc', 'docx'].includes(ext)) return { icon: <FileText size={17} />, tone: 'blue', label: 'Word' }
  if (ext === 'zip') return { icon: <FileText size={17} />, tone: 'muted', label: 'ZIP' }
  return { icon: <FileText size={17} />, tone: 'purple', label: ext.toUpperCase() || 'File' }
}
const docIcon = (d: IdeaDoc) => fileKind(d).icon
/** colour of each document type tag */
const KIND_TONE: Record<string, string> = {
  pitch_deck: 'purple', business_plan: 'blue', prototype: 'amber', demo_video: 'orange', report: 'green', other: 'muted',
}

const OfficePreview = lazy(() => import('./OfficePreview').then((m) => ({ default: m.OfficePreview })))

/** Full-screen viewer: video, image, PDF, video links, and Word / PowerPoint / Excel / ZIP / text (rendered on <body>, dark) */
export const DocPreview = ({ doc, onClose }: { doc: IdeaDoc; onClose: () => void }) => {
  const p = previewOf(doc)
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  if (!p) return null
  return createPortal(
    <div className="sc-pv" role="dialog" aria-modal="true" aria-label={doc.name} onClick={onClose}>
      <div className="sc-pv-box" onClick={(e) => e.stopPropagation()}>
        <div className="sc-pv-h">
          <span className="sc-pv-i">{docIcon(doc)}</span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <b title={doc.name}>{doc.name}</b>
            <small>{doc.kind === 'proof' ? 'Goal proof' : DOC_KIND[doc.kind] || 'Document'}{doc.uploadedByName ? ` · by ${doc.uploadedByName}` : ''} · {fmtDate(doc.uploadedAt)}</small>
          </div>
          <a className="sc-pv-btn" href={doc.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open in new tab</a>
          {!doc.isLink && <a className="sc-pv-btn" href={doc.url} download={doc.name}><Download size={14} /> Download</a>}
          <button type="button" className="sc-pv-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className={`sc-pv-body is-${p.kind}`}>
          {p.kind === 'video' && <video src={p.src} controls autoPlay playsInline />}
          {p.kind === 'image' && <img src={p.src} alt={doc.name} />}
          {(p.kind === 'pdf' || p.kind === 'embed') && (
            <iframe src={p.src} title={doc.name} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
          )}
          {p.kind === 'office' && (
            <Suspense fallback={<div className="sc-of-msg"><Loader2 size={24} className="sc-spin" /></div>}>
              <OfficePreview url={p.src} name={doc.name} size={doc.size} />
            </Suspense>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Compact chips for small sets of files / links (incubation goal proof): click to preview, × to remove. */
export const ProofList = ({ docs, onRemove, removing }: { docs: IdeaDoc[]; onRemove?: (d: IdeaDoc) => void; removing?: string }) => {
  const [open, setOpen] = useState<IdeaDoc | null>(null)
  if (!docs.length) return null
  return (
    <>
      <ul className="sc-proofs">
        {docs.map((d) => {
          const f = d.isLink ? { icon: <Link2 size={14} />, tone: 'blue', label: 'Link' } : fileKind(d)
          const view = () => (previewOf(d) ? setOpen(d) : window.open(d.url, '_blank', 'noopener'))
          return (
            <li key={d._id} className="sc-proof">
              <button type="button" className="sc-proof-b" onClick={view} disabled={!d.url} title={`${d.name}${d.uploadedByName ? ` · by ${d.uploadedByName}` : ''}`}>
                <span className={`sc-proof-i t-${f.tone}`}>{f.icon}</span>
                <span className="sc-proof-t"><b>{d.name}</b><small>{d.isLink ? hostOf(d.url) : `${f.label} · ${fmtSize(d.size)}`}</small></span>
              </button>
              {onRemove && d.canRemove && (
                <button type="button" className="sc-proof-x" aria-label={`Remove ${d.name}`} disabled={removing === d._id} onClick={() => onRemove(d)}>
                  {removing === d._id ? <Loader2 size={12} className="sc-spin" /> : <X size={12} />}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {open && <DocPreview doc={open} onClose={() => setOpen(null)} />}
    </>
  )
}

export const DocList = ({ docs, onRemove, removing }: { docs: IdeaDoc[]; onRemove?: (d: IdeaDoc) => void; removing?: string }) => {
  const [open, setOpen] = useState<IdeaDoc | null>(null)
  const sorted = [...docs].sort((a, b) => new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime())
  if (!docs.length) return <div className="sc-empty">No documents yet. Pitch deck, business plan, prototype screens or a demo video help reviewers.</div>
  return (
    <div className="sc-dtable-wrap">
      <table className="sc-dtable">
        <thead>
          <tr>
            <th style={{ width: 44 }}>#</th>
            <th>Document Name</th>
            <th>Type</th>
            <th className="sc-dt-by">Uploaded By</th>
            <th>Uploaded On</th>
            <th className="sc-dt-a">Action</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((d, n) => {
            const p = previewOf(d)
            const f = fileKind(d)
            const view = () => (p ? setOpen(d) : window.open(d.url, '_blank', 'noopener'))
            return (
              <tr key={d._id}>
                <td className="sc-dt-n">{n + 1}</td>
                <td>
                  <div className="sc-dt-doc">
                    <span className={`sc-dt-i t-${f.tone}`}>{f.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <button type="button" className="sc-doc-name" title={d.name} onClick={view} disabled={!d.url}>{d.name}</button>
                      <small>{f.label} · {d.isLink ? hostOf(d.url) : fmtSize(d.size)}</small>
                    </div>
                  </div>
                </td>
                <td><span className={`sc-badge t-${KIND_TONE[d.kind] || 'muted'}`}>{DOC_KIND[d.kind] || 'Other'}</span></td>
                <td className="sc-dt-by">{d.uploadedByName || '—'}</td>
                <td className="sc-dt-date">{fmtDate(d.uploadedAt)}</td>
                <td className="sc-dt-a">
                  <div className="sc-dt-acts">
                    <button type="button" className="sc-icon-btn" title={p?.kind === 'video' || p?.kind === 'embed' ? 'Watch' : 'View'} disabled={!d.url} onClick={view}>
                      {p?.kind === 'video' || p?.kind === 'embed' ? <PlayCircle size={15} /> : <Eye size={15} />}</button>
                    {d.isLink
                      ? <a className="sc-icon-btn" href={d.url} target="_blank" rel="noreferrer" title="Open link"><ExternalLink size={15} /></a>
                      : <a className="sc-icon-btn" href={d.url || undefined} download={d.name} title="Download"><Download size={15} /></a>}
                    {onRemove && d.canRemove !== false && (
                      <button type="button" className="sc-icon-btn is-danger" title="Delete" disabled={removing === d._id} onClick={() => onRemove(d)}>
                        {removing === d._id ? <Loader2 size={15} className="sc-spin" /> : <Trash2 size={15} />}</button>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {open && <DocPreview doc={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

const ROLE_NAME: Record<string, string> = { instituteAdmin: 'College Reviewer', facultyAdmin: 'Faculty Reviewer', admin: 'Eklav Team', mentor: 'Mentor', student: 'Student Team' }
const ROLE_TONE_FB: Record<string, string> = { instituteAdmin: 'blue', facultyAdmin: 'blue', admin: 'orange', mentor: 'green', student: 'purple' }
const FB_TAG: Record<string, { label: string; tone: string }> = {
  positive: { label: 'Positive', tone: 'green' }, improvement: { label: 'Improvement', tone: 'amber' },
  suggestion: { label: 'Suggestion', tone: 'blue' }, question: { label: 'Question', tone: 'purple' },
}
const REVIEWER_TAGS = ['positive', 'improvement', 'suggestion'] as const

/** a small message box used for new feedback, general questions and doubts */
const Composer = ({ placeholder, hint, cta, onSend, onCancel, children, autoFocus, rows = 3 }: {
  placeholder: string; hint?: string; cta: string; onSend: (text: string) => Promise<void>; onCancel?: () => void
  children?: ReactNode; autoFocus?: boolean; rows?: number
}) => {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState('')
  const send = async () => {
    if (!text.trim() || sending) return
    setSending(true); setErr('')
    try { await onSend(text.trim()); setText('') } catch (e: any) { setErr(e.message) } finally { setSending(false) }
  }
  return (
    <div className="sc-compose">
      {children}
      <textarea value={text} maxLength={4000} rows={rows} autoFocus={autoFocus} placeholder={placeholder} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); if (e.key === 'Escape' && onCancel) onCancel() }} />
      <div className="sc-compose-f">
        {err ? <span className="sc-compose-err">{err}</span> : <small>Ctrl + Enter to send{hint ? ` · ${hint}` : ''}</small>}
        <div className="sc-compose-a">
          {onCancel && <button type="button" className="sc-btn is-ghost is-sm" disabled={sending} onClick={onCancel}>Cancel</button>}
          <button type="button" className="sc-btn is-primary is-sm" disabled={!text.trim() || sending} onClick={send}>
            {sending ? <Loader2 size={14} className="sc-spin" /> : <Send size={14} />} {cta}</button>
        </div>
      </div>
    </div>
  )
}

/** waiting on a reviewer: the team asked last (a doubt, or a question nobody answered yet) */
export const awaitingReply = (f: Feedback) => {
  const last = f.replies?.length ? f.replies[f.replies.length - 1] : f
  return last.fromRole === 'student'
}

/**
 * Feedback & Discussion: one card per feedback (newest first) with its own thread of doubts and answers.
 * viewer "team": students ask doubts under any feedback (onReply) and general questions (onSend).
 * viewer "reviewer": reviewers give tagged feedback (onSend) and answer doubts (onReply).
 */
export const FeedbackList = ({ items, onSend, onReply, viewer = 'team', emptyText, hint }: {
  items: Feedback[]
  onSend?: (text: string, tag?: string) => Promise<void>
  onReply?: (feedbackId: string, text: string) => Promise<void>
  viewer?: 'team' | 'reviewer'
  emptyText?: string
  /** who can read the thread, shown under the message boxes */
  hint?: string
}) => {
  const [replyTo, setReplyTo] = useState('')
  const [asking, setAsking] = useState(false)
  const [tag, setTag] = useState<string>('suggestion')
  const team = viewer === 'team'
  const list = [...items].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  const waiting = list.filter(awaitingReply).length
  const who = (x: { mine?: boolean; authorName: string; fromRole: string }) => (x.mine ? 'You' : x.authorName || ROLE_NAME[x.fromRole] || 'Someone')

  return (
    <div className="sc-fbv">
      <div className="sc-fbv-top">
        <div>
          <h4>Feedback &amp; Discussion <span>{list.length}</span></h4>
          <p>{team
            ? 'Not clear about a comment? Ask a doubt right under it — the reviewer replies in the same thread.'
            : waiting ? `${waiting} thread${waiting > 1 ? 's are' : ' is'} waiting for a reply from a reviewer.` : 'Give the team feedback and answer their doubts here.'}</p>
        </div>
        {team && onSend && !asking && (
          <button type="button" className="sc-btn is-sm" onClick={() => setAsking(true)}><MessageSquare size={14} /> Ask a general question</button>
        )}
      </div>

      {!team && onSend && (
        <Composer placeholder="Write feedback for the team…" cta="Send feedback" hint={hint} onSend={(t) => onSend(t, tag)}>
          <div className="sc-fbv-tags">
            <span>Type</span>
            {REVIEWER_TAGS.map((t) => (
              <button key={t} type="button" className={`sc-badge t-${FB_TAG[t].tone}${tag === t ? ' is-on' : ''}`} aria-pressed={tag === t} onClick={() => setTag(t)}>{FB_TAG[t].label}</button>
            ))}
          </div>
        </Composer>
      )}
      {team && asking && onSend && (
        <Composer autoFocus placeholder="Ask your college reviewers or the Eklav team a question…" cta="Ask" hint={hint}
          onSend={async (t) => { await onSend(t); setAsking(false) }} onCancel={() => setAsking(false)} />
      )}

      {list.length ? (
        <div className="sc-fbv-list">
          {list.map((f) => {
            const tg = f.tag ? FB_TAG[f.tag] : undefined
            const replies = f.replies || []
            const open = replyTo === f._id
            const own = f.fromRole === 'student'
            const ask = team ? (own ? 'Add a follow-up' : 'Ask a doubt') : 'Reply'
            const pending = !team && awaitingReply(f)
            return (
              <div key={f._id} className={`sc-fbc${pending ? ' is-pending' : ''}`}>
                <div className="sc-fbc-h">
                  <span className={`sc-fbc-av t-${ROLE_TONE_FB[f.fromRole] || 'muted'}`}>{initials(f.authorName || ROLE_NAME[f.fromRole] || '?')}</span>
                  <div className="sc-fbc-who">
                    <b>{who(f)}</b>
                    <small>{ROLE_NAME[f.fromRole] || f.fromRole}{f.rating ? <span className="sc-stars" title={`${f.rating} of 5`}> · {'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</span> : null}</small>
                  </div>
                  <div className="sc-fbc-meta">
                    <span><Calendar size={13} /> {fmtDateTime(f.at)}</span>
                    {pending && <span className="sc-badge t-red">Awaiting reply</span>}
                    {tg && <span className={`sc-badge t-${tg.tone}`}>{tg.label}</span>}
                  </div>
                </div>
                <p className="sc-fbc-text">{f.text}</p>

                {(replies.length > 0 || open) && (
                  <div className="sc-fbc-thread">
                    {replies.map((r) => (
                      <div key={r._id} className={`sc-fbr${r.fromRole === 'student' ? ' is-team' : ''}`}>
                        <span className={`sc-fbr-av t-${ROLE_TONE_FB[r.fromRole] || 'muted'}`}>{initials(r.authorName || ROLE_NAME[r.fromRole] || '?')}</span>
                        <div>
                          <div className="sc-fbr-h">
                            <b>{who(r)}</b>
                            <span className={`sc-badge t-${r.fromRole === 'student' ? 'purple' : ROLE_TONE_FB[r.fromRole] || 'muted'}`}>{r.fromRole === 'student' ? 'Doubt' : 'Answer'}</span>
                            <small>{fmtDateTime(r.at)}</small>
                          </div>
                          <p>{r.text}</p>
                        </div>
                      </div>
                    ))}
                    {open && onReply && (
                      <Composer autoFocus rows={2} cta={team ? 'Ask' : 'Reply'}
                        placeholder={team ? `What would you like ${own ? 'to add' : `${f.authorName || 'the reviewer'} to explain`}?` : 'Answer the team…'}
                        onSend={async (t) => { await onReply(f._id, t); setReplyTo('') }} onCancel={() => setReplyTo('')} />
                    )}
                  </div>
                )}

                {onReply && !open && (
                  <div className="sc-fbc-f">
                    <button type="button" className="sc-fbc-ask" onClick={() => setReplyTo(f._id)}>
                      {team ? <HelpCircle size={14} /> : <MessageSquare size={14} />} {ask}</button>
                    {replies.length > 0 && <small>{replies.length} {replies.length === 1 ? 'reply' : 'replies'}</small>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="sc-empty sc-thread-empty">
          <MessageSquare size={22} />
          <b>No feedback yet</b>
          <span>{emptyText || 'Feedback from reviewers and mentors appears here.'}</span>
        </div>
      )}
    </div>
  )
}

export const Timeline = ({ history }: { history: HistoryItem[] }) => (
  <div className="sc-timeline">
    {[...history].reverse().map((h, i) => (
      <div key={i} className="sc-tl">
        <span className="sc-tl-dot"><Star size={10} /></span>
        <div>
          <b>{STAGE_LABEL[h.stage] || h.stage}</b>
          <small>{fmtDateTime(h.at)}{h.byName ? ` · ${h.byName}` : ''}</small>
          {h.note && <p>{h.note}</p>}
        </div>
      </div>
    ))}
  </div>
)
