/* Student → idea → Incubation: the Eklav incubation program — where the team is in it, the goals they work
   towards (and update), monthly check-ins with Eklav's replies, their manager, benefits and key dates. */
import { useRef, useState, type DragEvent } from 'react'
import {
  Briefcase, Building2, CalendarDays, CalendarRange, Check, CheckCircle2, Circle, Clock3, Cloud, Flag, Gift, GraduationCap, Handshake,
  IndianRupee, Link2, Loader2, Mail, Paperclip, UploadCloud, Megaphone, MessageSquareText, Phone, Plus, Rocket, Scale, Send, Target, TrendingUp, Users, Wrench, X,
  type LucideIcon,
} from 'lucide-react'
import {
  GOAL_STATUS, INC_BENEFITS, type Idea, type IdeaDoc, type IncCheckin, type IncGoal, fmtDate, fmtINR, initials, programWeek, uploadGoalProof, useStartupApi,
} from '@/app/startup/startupShared'
import { ProofList } from '@/app/startup/StartupParts'

export const BENEFIT_ICON: Record<string, LucideIcon> = {
  mentorship: GraduationCap, seed_fund: IndianRupee, cloud_credits: Cloud, workspace: Building2, legal: Scale,
  investor_connect: Handshake, marketing: Megaphone, tools: Wrench,
}
const daysTo = (d: string | null) => (d ? Math.ceil((new Date(d).getTime() - Date.now()) / 864e5) : null)

const IncubationTab = ({ idea, onChange }: { idea: Idea; onChange: (i: Idea) => void }) => {
  const n = idea.incubation
  if (!n) return null
  const done = n.goals.filter((g) => g.status === 'done').length
  return (
    <div className="ssc-mvp">
      <div className="ssc-mvp-main">
        <Hero idea={idea} />
        <div className="ssc-inc-stats">
          <Stat icon={TrendingUp} tone="purple" value={`${n.progress}%`} label="Program progress" />
          <Stat icon={Target} tone="green" value={`${done}/${n.goals.length}`} label="Goals achieved" />
          <Stat icon={MessageSquareText} tone="blue" value={String(n.checkins.length)} label="Check-ins shared" />
          <Stat icon={IndianRupee} tone="amber" value={n.seedFund ? fmtINR(n.seedFund) : '—'} label="Seed grant" />
        </div>
        <Goals idea={idea} onChange={onChange} />
        <Checkins idea={idea} onChange={onChange} />
      </div>
      <aside className="ssc-mvp-side">
        <Manager idea={idea} />
        <KeyDates idea={idea} />
        <Benefits idea={idea} />
      </aside>
    </div>
  )
}
export default IncubationTab

/* ── banner ── */
const Hero = ({ idea }: { idea: Idea }) => {
  const n = idea.incubation!
  const pw = programWeek(n.startDate, n.endDate)
  const dd = daysTo(n.demoDayAt)
  const launched = idea.stage === 'launched'
  return (
    <div className={`ssc-mvp-hero ssc-inc-hero${launched ? ' is-launched' : ''}`}>
      <div className="ssc-mvp-hero-t">
        <small className="ssc-inc-kicker">{n.cohort || 'Eklav Incubation'}</small>
        <h3>{launched ? `${idea.title.split(/[–-]/)[0].trim()} is live! 🚀` : 'Welcome to Eklav Incubation'}</h3>
        <p>{launched
          ? n.launchNote || `Launched on ${fmtDate(n.launchedAt)}. Keep sharing your numbers — the Eklav network is behind you.`
          : n.welcomeNote || 'Your startup was selected for the Eklav incubation program. Work through the goals below, share a check-in every month and get ready to pitch at Demo Day.'}</p>
      </div>
      {launched ? (
        <div className="ssc-inc-launch"><Rocket size={38} /><b>Launched</b><small>{fmtDate(n.launchedAt)}</small></div>
      ) : pw ? (
        <div className="ssc-inc-week">
          <div className="ssc-inc-week-ring" style={{ ['--p' as string]: `${pw.pct}%` }}>
            <div><small>Week</small><b>{pw.started ? pw.week : 0}</b><small>of {pw.total}</small></div>
          </div>
          <ul>
            <li><CalendarRange size={14} /> {fmtDate(n.startDate)} – {fmtDate(n.endDate)}</li>
            {dd != null && <li><Flag size={14} /> {dd > 1 ? `Demo Day in ${dd} days` : dd === 1 ? 'Demo Day is tomorrow' : dd === 0 ? 'Demo Day is today' : 'Demo Day is done'}</li>}
            {n.managerName && <li><Briefcase size={14} /> Manager: {n.managerName}</li>}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

const Stat = ({ icon: Ic, tone, value, label }: { icon: LucideIcon; tone: string; value: string; label: string }) => (
  <div className={`ssc-inc-stat t-${tone}`}>
    <span><Ic size={20} /></span>
    <div><b>{value}</b><small>{label}</small></div>
  </div>
)

/* ── goals ── */
const Goals = ({ idea, onChange }: { idea: Idea; onChange: (i: Idea) => void }) => {
  const n = idea.incubation!
  const [edit, setEdit] = useState('')
  return (
    <div className="ssc-mvp-card">
      <div className="ssc-mvp-card-h">
        <span className="ssc-mvp-ic ssc-inc-ic"><Target size={22} /></span>
        <div style={{ flex: 1 }}>
          <h4>Incubation Goals</h4>
          <p>Milestones agreed with the Eklav team. {n.canUpdate ? 'Update your progress as you go — your manager follows it.' : 'Progress the team reported.'}</p>
        </div>
      </div>
      {!n.goals.length ? <div className="ssc-mvp-empty">Your incubation manager will add your goals soon.</div> : (
        <ul className="ssc-inc-goals">
          {n.goals.map((g, i) => (
            <GoalRow key={g._id} idea={idea} g={g} n={i + 1} editing={edit === g._id} onEdit={(on) => setEdit(on ? g._id : '')} onChange={onChange} />
          ))}
        </ul>
      )}
    </div>
  )
}

const GoalRow = ({ idea, g, n, editing, onEdit, onChange }: {
  idea: Idea; g: IncGoal; n: number; editing: boolean; onEdit: (on: boolean) => void; onChange: (i: Idea) => void
}) => {
  const { api } = useStartupApi()
  const [f, setF] = useState({ status: g.status, progress: g.progress, note: g.note })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const due = daysTo(g.dueDate)
  const late = g.status !== 'done' && due != null && due < 0
  const st = GOAL_STATUS[g.status]
  const pct = g.status === 'done' ? 100 : g.progress
  const needProof = f.status === 'done' && !(g.proofs?.length)
  const save = async () => {
    setBusy(true); setErr('')
    try {
      const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/incubation/goals/${g._id}`, { method: 'PUT', json: f })
      onChange(data); onEdit(false)
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const open = () => { setF({ status: g.status, progress: g.progress, note: g.note }); setErr(''); onEdit(true) }
  return (
    <li className={`ssc-inc-goal is-${g.status}`}>
      <div className="ssc-inc-goal-ring" style={{ ['--p' as string]: `${pct}%` }}>
        {g.status === 'done' ? <Check size={18} strokeWidth={3} /> : <b>{pct}<small>%</small></b>}
      </div>
      <div className="ssc-inc-goal-t">
        <div className="ssc-inc-goal-top">
          <b><em>{n}.</em> {g.title}</b>
          <span className={`sc-badge t-${st.tone}`}>{st.label}</span>
        </div>
        {g.target && <small className="ssc-inc-goal-target"><Target size={12} /> {g.target}</small>}
        <div className="ssc-inc-goal-meta">
          {g.dueDate && <span className={late ? 'is-late' : ''}><Clock3 size={12} /> Due {fmtDate(g.dueDate)}{late ? ` · ${-due!} day${due === -1 ? '' : 's'} late` : g.status !== 'done' && due != null && due <= 7 ? ` · ${due} day${due === 1 ? '' : 's'} left` : ''}</span>}
          {g.updatedByName && <span>Updated by {g.updatedByName} · {fmtDate(g.updatedAt)}</span>}
        </div>
        {g.note && !editing && <p className="ssc-inc-goal-note">{g.note}</p>}
        {!editing && g.proofs?.length > 0 && <div className="ssc-inc-goal-proofs"><ProofList docs={g.proofs} /></div>}

        {editing && (
          <div className="ssc-inc-edit">
            <div className="ssc-inc-seg" role="radiogroup" aria-label="Status">
              {(Object.keys(GOAL_STATUS) as IncGoal['status'][]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={f.status === k} className={f.status === k ? 'is-on' : ''}
                  onClick={() => setF((p) => ({ ...p, status: k, progress: k === 'done' ? 100 : k === 'todo' ? 0 : p.progress >= 100 || p.progress === 0 ? 25 : p.progress }))}>
                  {GOAL_STATUS[k].label}
                </button>
              ))}
            </div>
            {f.status === 'in_progress' && (
              <div className="ssc-inc-steps" role="radiogroup" aria-label="Progress">
                <span>How far along?</span>
                {[10, 25, 50, 75, 90].map((v) => (
                  <button key={v} type="button" role="radio" aria-checked={f.progress === v} className={f.progress === v ? 'is-on' : ''} onClick={() => setF((p) => ({ ...p, progress: v }))}>{v}%</button>
                ))}
              </div>
            )}
            <textarea className="ssc-in" rows={2} maxLength={600} value={f.note} placeholder="What changed? e.g. Interviewed 18 of 30 customers — 12 would pay ₹99/month."
              onChange={(e) => setF((p) => ({ ...p, note: e.target.value }))} />
            <GoalProof idea={idea} g={g} needed={needProof} onChange={onChange} />
            {err && <div className="ssc-dl-err">{err}</div>}
            <div className="ssc-inc-edit-f">
              <button type="button" className="sc-btn is-sm" disabled={busy} onClick={() => onEdit(false)}>Cancel</button>
              <button type="button" className="sc-btn is-primary is-sm" disabled={busy || needProof} title={needProof ? 'Attach proof to mark this goal done' : undefined} onClick={save}>{busy ? <Loader2 size={13} className="sc-spin" /> : <Check size={13} />} Save update</button>
            </div>
          </div>
        )}
      </div>
      {idea.incubation!.canUpdate && !editing && <button type="button" className="sc-btn is-sm ssc-inc-goal-btn" onClick={open}>Update</button>}
    </li>
  )
}

/* ── goal proof: files or links that show the goal is met (needed to mark it done) ── */
const PROOF_MAX = 6
const PROOF_MB = 50
const PROOF_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.md,.png,.jpg,.jpeg,.webp,.gif,.mp4,.mov,.webm,.zip'
const GoalProof = ({ idea, g, needed, onChange }: { idea: Idea; g: IncGoal; needed: boolean; onChange: (i: Idea) => void }) => {
  const { api } = useStartupApi()
  const proofs = g.proofs || []
  const [busy, setBusy] = useState('')
  const [removing, setRemoving] = useState('')
  const [err, setErr] = useState('')
  const [over, setOver] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [link, setLink] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const full = proofs.length >= PROOF_MAX

  const upload = async (files: File[]) => {
    if (!files.length) return
    setErr('')
    let count = proofs.length
    for (const file of files) {
      if (count >= PROOF_MAX) { setErr(`Up to ${PROOF_MAX} proofs per goal`); break }
      if (file.size > PROOF_MB * 1024 * 1024) { setErr(`${file.name} is larger than ${PROOF_MB} MB — upload it to Google Drive and add the link instead`); continue }
      setBusy(file.name)
      try { onChange(await uploadGoalProof(api, idea._id, g._id, file)); count++ } catch (e: any) { setErr(`${file.name}: ${e.message}`) }
    }
    setBusy('')
    if (input.current) input.current.value = ''
  }
  const addLink = async () => {
    const v = link.trim()
    if (!v) return
    setErr(''); setBusy('link')
    try {
      const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/incubation/goals/${g._id}/proofs`, { method: 'POST', json: { link: v } })
      onChange(data); setLink(''); setLinkOpen(false)
    } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }
  const remove = async (d: IdeaDoc) => {
    if (!window.confirm(`Remove ${d.name}?`)) return
    setErr(''); setRemoving(d._id)
    try {
      const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/incubation/goals/${g._id}/proofs/${d._id}`, { method: 'DELETE' })
      onChange(data)
    } catch (e: any) { setErr(e.message) } finally { setRemoving('') }
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault(); setOver(false)
    if (!busy && !full) upload(Array.from(e.dataTransfer.files || []))
  }

  return (
    <div className={`ssc-inc-proof${needed ? ' is-needed' : ''}${over ? ' is-over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); if (!full) setOver(true) }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
      <div className="ssc-inc-proof-h">
        <span className="ssc-inc-proof-ic"><Paperclip size={14} /></span>
        <div>
          <b>Proof {proofs.length > 0 && <em>{proofs.length}/{PROOF_MAX}</em>}</b>
          <small>{needed
            ? 'Attach at least one file or link to mark this goal done.'
            : 'Show the work — interview notes, screenshots, invoices, a registration certificate or a link. Saved as soon as you add it.'}</small>
        </div>
      </div>
      <ProofList docs={proofs} onRemove={remove} removing={removing} />
      {!full && (
        <div className="ssc-inc-proof-acts">
          <input ref={input} type="file" multiple hidden accept={PROOF_ACCEPT} onChange={(e) => upload(Array.from(e.target.files || []))} />
          <button type="button" className="sc-btn is-sm" disabled={!!busy} onClick={() => input.current?.click()}>
            {busy && busy !== 'link' ? <Loader2 size={13} className="sc-spin" /> : <UploadCloud size={14} />} {busy && busy !== 'link' ? `Uploading ${busy}…` : 'Upload file'}
          </button>
          <button type="button" className={`sc-btn is-sm${linkOpen ? ' is-on' : ''}`} disabled={!!busy} onClick={() => setLinkOpen((v) => !v)}><Link2 size={14} /> Add link</button>
          <span className="ssc-inc-proof-hint">or drop files here · PDF, image, Office, video, ZIP · up to {PROOF_MB} MB</span>
        </div>
      )}
      {linkOpen && !full && (
        <div className="ssc-inc-proof-link">
          <input className="ssc-in" type="url" autoFocus value={link} placeholder="https://drive.google.com/… or a live dashboard / app link"
            onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink() } }} />
          <button type="button" className="sc-btn is-primary is-sm" disabled={!link.trim() || !!busy} onClick={addLink}>
            {busy === 'link' ? <Loader2 size={13} className="sc-spin" /> : <Plus size={13} />} Add
          </button>
        </div>
      )}
      {err && <div className="ssc-dl-err">{err}</div>}
    </div>
  )
}

/* ── monthly check-ins ── */
const Checkins = ({ idea, onChange }: { idea: Idea; onChange: (i: Idea) => void }) => {
  const n = idea.incubation!
  const { api } = useStartupApi()
  const [open, setOpen] = useState(false)
  const empty = { summary: '', users: '', revenue: '', blockers: '', help: '' }
  const [f, setF] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const last = n.checkins[0]
  const since = last ? Math.floor((Date.now() - new Date(last.at).getTime()) / 864e5) : null
  const post = async () => {
    if (!f.summary.trim()) { setErr('Tell us what the team got done'); return }
    setBusy(true); setErr('')
    try {
      const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/incubation/checkins`, { method: 'POST', json: f })
      onChange(data); setF(empty); setOpen(false)
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="ssc-mvp-card">
      <div className="ssc-mvp-card-h">
        <span className="ssc-mvp-ic ssc-inc-ic is-blue"><MessageSquareText size={22} /></span>
        <div style={{ flex: 1 }}>
          <h4>Monthly Check-ins</h4>
          <p>{last ? `Last check-in ${since === 0 ? 'today' : `${since} day${since === 1 ? '' : 's'} ago`}.` : 'No check-ins yet.'} Share progress, numbers and blockers — the Eklav team replies to every one.</p>
        </div>
        {n.canUpdate && !open && <button type="button" className="sc-btn is-primary is-sm" onClick={() => setOpen(true)}><Plus size={14} /> New check-in</button>}
      </div>

      {open && (
        <div className="ssc-inc-form">
          <label htmlFor="ci-s">What did the team get done this month? <em>*</em></label>
          <textarea id="ci-s" className="ssc-in" rows={3} maxLength={3000} autoFocus value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })}
            placeholder="e.g. Pilot live at 2 hostels, shipped payments, signed up the second canteen." />
          <div className="ssc-inc-form-2">
            <div><label htmlFor="ci-u"><Users size={13} /> Active users</label><input id="ci-u" className="ssc-in" type="number" min={0} value={f.users} onChange={(e) => setF({ ...f, users: e.target.value })} placeholder="e.g. 120" /></div>
            <div><label htmlFor="ci-r"><IndianRupee size={13} /> Revenue this month (₹)</label><input id="ci-r" className="ssc-in" type="number" min={0} value={f.revenue} onChange={(e) => setF({ ...f, revenue: e.target.value })} placeholder="e.g. 4500" /></div>
          </div>
          <div className="ssc-inc-form-2">
            <div><label htmlFor="ci-b">Blockers</label><textarea id="ci-b" className="ssc-in" rows={2} maxLength={1500} value={f.blockers} onChange={(e) => setF({ ...f, blockers: e.target.value })} placeholder="What is slowing you down?" /></div>
            <div><label htmlFor="ci-h">Help needed from Eklav</label><textarea id="ci-h" className="ssc-in" rows={2} maxLength={1500} value={f.help} onChange={(e) => setF({ ...f, help: e.target.value })} placeholder="Intros, mentors, tech, legal…" /></div>
          </div>
          {err && <div className="ssc-dl-err">{err}</div>}
          <div className="ssc-inc-edit-f">
            <button type="button" className="sc-btn is-sm" disabled={busy} onClick={() => { setOpen(false); setErr('') }}><X size={13} /> Cancel</button>
            <button type="button" className="sc-btn is-primary is-sm" disabled={busy || !f.summary.trim()} onClick={post}>{busy ? <Loader2 size={13} className="sc-spin" /> : <Send size={13} />} Share check-in</button>
          </div>
        </div>
      )}

      {n.checkins.length ? <div className="ssc-inc-cis">{n.checkins.map((c) => <CheckinCard key={c._id} c={c} />)}</div>
        : !open && <div className="ssc-mvp-empty">{n.canUpdate ? 'Share your first check-in — what you built, your numbers and where you need help.' : 'No check-ins yet.'}</div>}
    </div>
  )
}

export const CheckinCard = ({ c, children }: { c: IncCheckin; children?: React.ReactNode }) => (
  <div className="ssc-inc-ci">
    <div className="ssc-inc-ci-h">
      <span className="ssc-inc-ci-date"><b>{new Date(c.at).getDate()}</b><small>{new Date(c.at).toLocaleString('en-GB', { month: 'short' })}</small></span>
      <div><b>Check-in · {new Date(c.at).toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</b><small>by {c.byName || 'the team'}</small></div>
      <div className="ssc-inc-ci-m">
        {c.users != null && <span><Users size={12} /> {c.users.toLocaleString('en-IN')} users</span>}
        {c.revenue != null && <span><IndianRupee size={12} /> {c.revenue.toLocaleString('en-IN')}</span>}
      </div>
    </div>
    <p>{c.summary}</p>
    {(c.blockers || c.help) && (
      <div className="ssc-inc-ci-bh">
        {c.blockers && <div><small>Blockers</small>{c.blockers}</div>}
        {c.help && <div><small>Help needed</small>{c.help}</div>}
      </div>
    )}
    {c.reply ? (
      <div className="ssc-inc-ci-r">
        <span className="ssc-lfb-av">{initials(c.replyByName || 'E')}</span>
        <div><b>{c.replyByName || 'Eklav team'} <small>· {fmtDate(c.replyAt)}</small></b>{c.reply}</div>
      </div>
    ) : children || <small className="ssc-inc-ci-wait"><Clock3 size={12} /> Waiting for a reply from the Eklav team</small>}
  </div>
)

/* ── side ── */
const Manager = ({ idea }: { idea: Idea }) => {
  const n = idea.incubation!
  const email = /@/.test(n.managerContact) ? n.managerContact : ''
  const phone = !email && /\d{6,}/.test(n.managerContact.replace(/\D/g, '')) ? n.managerContact : ''
  return (
    <div className="ssc-mvp-card">
      <div className="ssc-mvp-side-h"><h4><Briefcase size={18} /> Incubation Manager</h4></div>
      {n.managerName ? (
        <div className="ssc-inc-mgr">
          <span className="ssc-mr-av" style={{ width: 48, height: 48, fontSize: 16 }}>{initials(n.managerName)}</span>
          <div><b>{n.managerName}</b><small>Eklav Incubation</small></div>
          {email && <a className="sc-icon-btn" href={`mailto:${email}`} title={email}><Mail size={15} /></a>}
          {phone && <a className="sc-icon-btn" href={`tel:${phone.replace(/[^\d+]/g, '')}`} title={phone}><Phone size={15} /></a>}
        </div>
      ) : <div className="ssc-mvp-empty">Your manager will be assigned soon.</div>}
      {n.managerName && n.managerContact && <small className="ssc-inc-mgr-c">{n.managerContact}</small>}
    </div>
  )
}

const KeyDates = ({ idea }: { idea: Idea }) => {
  const n = idea.incubation!
  const rows = [
    { icon: CalendarDays, label: 'Program starts', d: n.startDate },
    { icon: Flag, label: 'Demo Day', d: n.demoDayAt },
    { icon: CalendarRange, label: 'Program ends', d: n.endDate },
    ...(n.launchedAt ? [{ icon: Rocket, label: 'Launched', d: n.launchedAt }] : []),
  ].filter((r) => r.d)
  return (
    <div className="ssc-mvp-card">
      <div className="ssc-mvp-side-h"><h4><CalendarDays size={18} /> Key Dates</h4></div>
      {rows.length ? (
        <ul className="ssc-inc-dates">
          {rows.map((r) => {
            const left = daysTo(r.d)
            return (
              <li key={r.label} className={left != null && left < 0 ? 'is-past' : ''}>
                <span><r.icon size={15} /></span>
                <div><b>{r.label}</b><small>{fmtDate(r.d)}</small></div>
                {left != null && <em>{left > 0 ? `in ${left}d` : left === 0 ? 'today' : <Check size={14} strokeWidth={3} />}</em>}
              </li>
            )
          })}
        </ul>
      ) : <div className="ssc-mvp-empty">Dates will be shared soon.</div>}
    </div>
  )
}

const Benefits = ({ idea }: { idea: Idea }) => {
  const n = idea.incubation!
  const list = INC_BENEFITS.filter((b) => n.benefits.includes(b.key))
  return (
    <div className="ssc-mvp-card ssc-inc-ben">
      <div className="ssc-mvp-side-h"><h4><Gift size={18} /> Your Benefits</h4></div>
      {list.length ? (
        <ul>
          {list.map((b) => {
            const Ic = BENEFIT_ICON[b.key] || CheckCircle2
            return (
              <li key={b.key}>
                <span><Ic size={16} /></span>
                <div><b>{b.label}{b.key === 'seed_fund' && n.seedFund ? ` · ${fmtINR(n.seedFund)}` : ''}</b>
                  <small>{b.key === 'workspace' && n.workspace ? n.workspace : b.text}</small></div>
              </li>
            )
          })}
        </ul>
      ) : <div className="ssc-mvp-empty"><Circle size={14} /> Benefits will be listed here.</div>}
    </div>
  )
}
