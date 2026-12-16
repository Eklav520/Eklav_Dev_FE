/* Student → idea → Mentor Review: who the mentor is, when the session is, what to prepare,
   and — once the session is done — the mentor's scorecard and recommendation. */
import { useEffect, useRef, useState } from 'react'
import {
  CalendarClock, CalendarPlus, Check, CheckCircle2, Circle, ClipboardCheck, Clock3, Eye, Film, Hourglass,
  Lightbulb, Linkedin, ListChecks, Loader2, MapPin, MessageCircleQuestion, Presentation, Sparkles, ThumbsUp, Target, Upload, UserCheck, Video,
} from 'lucide-react'
import { DocPreview } from '@/app/startup/StartupParts'
import {
  type Idea, type IdeaDoc, MENTOR_CATEGORY, MENTOR_CRITERIA, MENTOR_REC, MENTOR_STATUS, type Mentor,
  fmtDate, initials, previewOf, uploadIdeaDoc, useStartupApi,
} from '@/app/startup/startupShared'

const fmtWhen = (d: string) =>
  new Date(d).toLocaleString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
const until = (d: string) => {
  const ms = new Date(d).getTime() - Date.now()
  if (ms < -3 * 3600e3) return 'Session time has passed'
  if (ms < 0) return 'Happening now'
  const h = Math.round(ms / 3600e3)
  if (h < 1) return 'Starts in less than an hour'
  if (h < 24) return `Starts in ${h} hour${h === 1 ? '' : 's'}`
  const days = Math.round(h / 24)
  return `In ${days} day${days === 1 ? '' : 's'}`
}

/** a calendar invite the student can add to Google / Outlook / phone calendars */
const downloadIcs = (idea: Idea) => {
  const r = idea.mentorReview!
  const start = new Date(r.session.scheduledAt!)
  const end = new Date(start.getTime() + (r.session.durationMin || 45) * 60e3)
  const z = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const esc = (t: string) => t.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Eklav//Startup Centre//EN', 'BEGIN:VEVENT',
    `UID:mentor-${idea._id}@eklav`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(start)}`, `DTEND:${z(end)}`,
    `SUMMARY:${esc(`Mentor Review — ${idea.title} with ${r.mentor?.name || 'mentor'}`)}`,
    `DESCRIPTION:${esc(r.session.agenda || 'Pitch your MVP to your Eklav mentor.')}`,
    `LOCATION:${esc(r.session.mode === 'online' ? r.session.meetingLink : r.session.venue)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = 'mentor-review.ics'
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const MentorReviewTab = ({ idea, onChange, onGoto }: { idea: Idea; onChange: (i: Idea) => void; onGoto: (tab: 'mvp' | 'documents' | 'feedback') => void }) => {
  const r = idea.mentorReview
  const [view, setView] = useState<IdeaDoc | null>(null)
  if (!r) return null
  const done = r.status === 'completed' && r.result
  return (
    <div className="ssc-mvp">
      <div className="ssc-mvp-main">
        <Hero idea={idea} />
        {done && <Verdict idea={idea} onGoto={onGoto} />}
        <div className="ssc-mr-pair">
          <MentorCard idea={idea} />
          <SessionCard idea={idea} />
        </div>
        {!done && <Prep idea={idea} onChange={onChange} onGoto={onGoto} onView={setView} />}
      </div>
      <aside className="ssc-mvp-side">
        <HowItWorks status={r.status} />
        <Criteria />
        <PitchTips />
      </aside>
      {view && <DocPreview doc={view} onClose={() => setView(null)} />}
    </div>
  )
}
export default MentorReviewTab

/* ── banner with the 4 review steps ── */
const Hero = ({ idea }: { idea: Idea }) => {
  const r = idea.mentorReview!
  const steps = [
    { label: 'Mentor assigned', done: r.status !== 'awaiting', note: r.mentor?.name || 'Waiting' },
    { label: 'Session scheduled', done: ['scheduled', 'completed'].includes(r.status), note: r.session.scheduledAt ? fmtDate(r.session.scheduledAt) : 'Not yet' },
    { label: 'Team ready', done: !!r.prep.readyAt || r.status === 'completed', note: r.prep.readyAt ? fmtDate(r.prep.readyAt) : r.status === 'completed' ? 'Done' : 'Prepare below' },
    { label: 'Review completed', done: r.status === 'completed', note: r.result?.completedAt ? fmtDate(r.result.completedAt) : 'After the session' },
  ]
  const cur = steps.findIndex((s) => !s.done)
  const res = r.status === 'completed' ? r.result : null
  if (res) {
    const rec = res.recommendation ? MENTOR_REC[res.recommendation] : null
    const overall = res.overall ?? 0
    return (
      <div className="ssc-mvp-hero ssc-mr-hero is-done">
        <div className="ssc-mr-hero-score" style={{ ['--p' as string]: `${overall}%` }}>
          <div><b>{overall}</b><small>/ 100</small></div>
        </div>
        <div className="ssc-mr-hero-v">
          <small>Mentor Review · verdict on {fmtDate(res.completedAt)}</small>
          <h3>{rec?.label || 'Review completed'}</h3>
          {rec && <p>{rec.hint}</p>}
          <span className="ssc-mr-hero-by"><MentorAvatar name={r.mentor?.name || 'M'} photo={r.mentor?.photoUrl} size={26} /> {r.mentor?.name}{r.mentor?.organization ? ` · ${r.mentor.organization}` : ''}</span>
        </div>
        <ol className="ssc-mr-steps is-compact">
          {steps.map((s) => (
            <li key={s.label} className="is-done">
              <span><Check size={12} strokeWidth={3} /></span>
              <div><b>{s.label}</b><small>{s.note}</small></div>
            </li>
          ))}
        </ol>
      </div>
    )
  }
  return (
    <div className="ssc-mvp-hero ssc-mr-hero">
      <div className="ssc-mvp-hero-t">
        <h3>Mentor Review</h3>
        <p>Your MVP is ready to meet a mentor. Pitch it, show the demo and get an expert’s scorecard — a strong review takes you to Eklav incubation.</p>
        <span className={`sc-badge t-${MENTOR_STATUS[r.status].tone} ssc-mr-hero-b`}>{MENTOR_STATUS[r.status].label}</span>
      </div>
      <ol className="ssc-mr-steps">
        {steps.map((s, i) => (
          <li key={s.label} className={s.done ? 'is-done' : i === cur ? 'is-now' : ''}>
            <span>{s.done ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
            <div><b>{s.label}</b><small>{s.note}</small></div>
          </li>
        ))}
      </ol>
    </div>
  )
}

/* ── the mentor ── */
export const MentorAvatar = ({ name, photo, size = 64 }: { name: string; photo?: string; size?: number }) => {
  const [bad, setBad] = useState(false)
  return photo && !bad
    ? <img className="ssc-mr-av" src={photo} alt="" width={size} height={size} onError={() => setBad(true)} />
    : <span className="ssc-mr-av" style={{ width: size, height: size, fontSize: size * 0.34 }}>{initials(name)}</span>
}

const MentorCard = ({ idea }: { idea: Idea }) => {
  const m = idea.mentorReview!.mentor
  return (
    <div className="ssc-mvp-card ssc-mr-card">
      <div className="ssc-mvp-side-h"><h4><UserCheck size={18} /> Your Mentor</h4></div>
      {m ? (
        <div className="ssc-mr-mentor">
          <MentorAvatar name={m.name} photo={m.photoUrl} />
          <div className="ssc-mr-mentor-t">
            <b>{m.name}</b>
            <small>{[m.title, m.organization].filter(Boolean).join(' · ') || 'Eklav mentor'}</small>
            {m.category && <span className="sc-badge t-purple">{MENTOR_CATEGORY[m.category as Mentor['category']] || m.category}</span>}
          </div>
          {m.linkedinUrl && <a className="sc-icon-btn" href={m.linkedinUrl} target="_blank" rel="noreferrer" title="LinkedIn profile"><Linkedin size={15} /></a>}
          {!!m.expertise.length && <div className="ssc-mr-tags">{m.expertise.map((x) => <span key={x} className="sc-chip">{x}</span>)}</div>}
        </div>
      ) : (
        <div className="ssc-mr-wait">
          <span><Hourglass size={20} /></span>
          <div><b>A mentor is being matched</b><small>Your reviewer picks a mentor who knows your domain{idea.domain ? ` (${idea.domain})` : ''}. You’ll get a notification.</small></div>
        </div>
      )}
    </div>
  )
}

/* ── the session ── */
const SessionCard = ({ idea }: { idea: Idea }) => {
  const r = idea.mentorReview!
  const s = r.session
  const online = s.mode === 'online'
  return (
    <div className="ssc-mvp-card ssc-mr-card">
      <div className="ssc-mvp-side-h"><h4><CalendarClock size={18} /> Review Session</h4></div>
      {s.scheduledAt ? (
        <div className="ssc-mr-sess">
          <div className="ssc-mr-date">
            <span><b>{new Date(s.scheduledAt).getDate()}</b><small>{new Date(s.scheduledAt).toLocaleString('en-GB', { month: 'short' })}</small></span>
            <div>
              <b>{fmtWhen(s.scheduledAt)}</b>
              <small><Clock3 size={12} /> {s.durationMin} min · {r.status === 'completed' ? 'Completed' : until(s.scheduledAt)}</small>
            </div>
          </div>
          <div className="ssc-mr-where">
            {online ? <Video size={15} /> : <MapPin size={15} />}
            <span>{online ? (s.meetingLink ? 'Online meeting' : 'Online — the link will be shared soon') : s.venue || 'In person — venue to be shared'}</span>
          </div>
          {s.agenda && <p className="ssc-mr-agenda">{s.agenda}</p>}
          {r.status !== 'completed' && (
            <div className="ssc-mr-acts">
              {online && s.meetingLink && <a className="sc-btn is-primary is-sm" href={s.meetingLink} target="_blank" rel="noreferrer"><Video size={14} /> Join meeting</a>}
              <button type="button" className="sc-btn is-sm" onClick={() => downloadIcs(idea)}><CalendarPlus size={14} /> Add to calendar</button>
            </div>
          )}
        </div>
      ) : (
        <div className="ssc-mr-wait">
          <span><CalendarClock size={20} /></span>
          <div><b>{r.mentor ? 'Session time coming soon' : 'Not scheduled yet'}</b><small>The date, time and meeting link appear here once your reviewer schedules the session.</small></div>
        </div>
      )}
    </div>
  )
}

/* ── preparation checklist ── */
const Prep = ({ idea, onChange, onGoto, onView }: {
  idea: Idea; onChange: (i: Idea) => void; onGoto: (tab: 'mvp' | 'documents' | 'feedback') => void; onView: (d: IdeaDoc) => void
}) => {
  const r = idea.mentorReview!
  const { api } = useStartupApi()
  const [q, setQ] = useState(r.prep.questions)
  const [busy, setBusy] = useState<'' | 'q' | 'ready' | 'deck'>('')
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState(false)
  const deckInput = useRef<HTMLInputElement>(null)
  useEffect(() => setQ(r.prep.questions), [r.prep.questions])

  const deck = [...idea.documents].reverse().find((d) => d.kind === 'pitch_deck')
  const demoFile = idea.mvp?.steps.find((s) => s.key === 'final')?.deliverables.find((d) => d.key === 'demo')?.file
  const demoDoc = idea.documents.find((d) => d.kind === 'demo_video')
  const demoView: IdeaDoc | undefined = demoFile
    ? { _id: demoFile._id, kind: 'demo_video', name: demoFile.name, size: demoFile.size, type: demoFile.type, uploadedAt: demoFile.uploadedAt, url: demoFile.url, isLink: demoFile.isLink }
    : demoDoc
  const steps = idea.mvp?.steps || []
  const submitted = steps.filter((s) => ['submitted', 'reviewed'].includes(s.status)).length
  const can = r.canPrep

  const save = async (json: Record<string, unknown>, what: 'q' | 'ready') => {
    setBusy(what); setErr('')
    try {
      const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/mentor-review/prep`, { method: 'POST', json })
      onChange(data)
      if (what === 'q') { setSaved(true); setTimeout(() => setSaved(false), 2200) }
    } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }
  const uploadDeck = async (file: File) => {
    if (!/\.(pdf|pptx?|key)$/i.test(file.name)) { setErr('Upload the pitch deck as PDF or PowerPoint'); return }
    if (file.size > 50 * 1048576) { setErr('The pitch deck must be smaller than 50 MB'); return }
    setBusy('deck'); setErr('')
    try { onChange(await uploadIdeaDoc(api, idea._id, file, 'pitch_deck')) } catch (e: any) { setErr(e.message) } finally { setBusy(''); if (deckInput.current) deckInput.current.value = '' }
  }

  const items = [
    {
      ok: !!deck, icon: Presentation, title: 'Pitch deck (8–12 slides)',
      text: deck ? deck.name : 'Problem, solution, demo screenshots, market, business model, team and your ask.',
      action: deck
        ? <>{previewOf(deck) && <button type="button" className="sc-btn is-sm" onClick={() => onView(deck)}><Eye size={13} /> View</button>}
            {can && <button type="button" className="sc-btn is-sm" disabled={busy === 'deck'} onClick={() => deckInput.current?.click()}><Upload size={13} /> Replace</button>}</>
        : can && <button type="button" className="sc-btn is-primary is-sm" disabled={busy === 'deck'} onClick={() => deckInput.current?.click()}>
            {busy === 'deck' ? <Loader2 size={13} className="sc-spin" /> : <Upload size={13} />} Upload deck</button>,
    },
    {
      ok: !!(demoFile || demoDoc || idea.demoUrl), icon: Film, title: 'Demo video (2–3 min)',
      text: demoFile ? demoFile.name : demoDoc ? demoDoc.name : idea.demoUrl || 'A short screen recording of the MVP’s main flow — a backup if the live demo fails.',
      action: demoView && previewOf(demoView)
        ? <button type="button" className="sc-btn is-sm" onClick={() => onView(demoView)}><Eye size={13} /> View</button>
        : !idea.demoUrl && <button type="button" className="sc-btn is-sm" onClick={() => onGoto('mvp')}>Add in Build MVP</button>,
    },
    {
      ok: steps.length > 0 && submitted === steps.length, icon: ListChecks, title: 'MVP milestones submitted',
      text: `${submitted} of ${steps.length} milestones submitted — the mentor sees all of them.`,
      action: submitted < steps.length && <button type="button" className="sc-btn is-sm" onClick={() => onGoto('mvp')}>Go to Build MVP</button>,
    },
    {
      ok: !!r.prep.questions.trim(), icon: MessageCircleQuestion, title: 'Questions for your mentor',
      text: 'What do you most want advice on? The mentor reads these before the session.',
    },
  ]
  const readyCount = items.filter((i) => i.ok).length

  return (
    <div className="ssc-mvp-card">
      <div className="ssc-mvp-card-h">
        <span className="ssc-mvp-ic"><ClipboardCheck size={22} /></span>
        <div style={{ flex: 1 }}>
          <h4>Prepare for your session</h4>
          <p>Mentors give the best advice when they see your work beforehand. {readyCount} of {items.length} ready.</p>
        </div>
        <div className="ssc-mr-ring" style={{ ['--p' as string]: `${(readyCount / items.length) * 100}%` }}><b>{readyCount}/{items.length}</b></div>
      </div>
      <ul className="ssc-mr-prep">
        {items.map((it) => (
          <li key={it.title} className={it.ok ? 'is-ok' : ''}>
            <span className="ssc-mr-chk">{it.ok ? <CheckCircle2 size={20} /> : <Circle size={20} />}</span>
            <span className="ssc-mr-pi"><it.icon size={17} /></span>
            <div className="ssc-mr-pt"><b>{it.title}</b><small title={it.text}>{it.text}</small></div>
            <div className="ssc-mr-pa">{it.action}</div>
          </li>
        ))}
      </ul>
      <input ref={deckInput} type="file" hidden accept=".pdf,.ppt,.pptx,.key" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadDeck(f) }} />

      <div className="ssc-mr-q">
        <label htmlFor="mr-q">Questions for your mentor</label>
        <textarea id="mr-q" className="ssc-in" rows={4} maxLength={2000} value={q} disabled={!can} onChange={(e) => setQ(e.target.value)}
          placeholder={'e.g.\n1. Should we charge canteens or students first?\n2. Is our tech stack fine for 5,000 daily orders?\n3. What would make this ready for incubation?'} />
        <div className="ssc-mr-q-f">
          <small>{saved ? <span className="ssc-mr-saved"><Check size={12} strokeWidth={3} /> Saved</span> : `${q.length} / 2000`}</small>
          {can && <button type="button" className="sc-btn is-sm" disabled={busy === 'q' || q === r.prep.questions} onClick={() => save({ questions: q }, 'q')}>
            {busy === 'q' && <Loader2 size={13} className="sc-spin" />} Save questions</button>}
        </div>
      </div>

      {err && <div className="ssc-err" style={{ marginTop: 12 }}>{err}</div>}

      <div className={`ssc-mr-ready${r.prep.readyAt ? ' is-on' : ''}`}>
        {r.prep.readyAt ? <CheckCircle2 size={22} /> : <Target size={22} />}
        <div>
          <b>{r.prep.readyAt ? 'Your team is marked ready' : 'Ready for the session?'}</b>
          <small>{r.prep.readyAt ? `${r.prep.readyByName || 'Your team'} confirmed on ${fmtDate(r.prep.readyAt)} — your reviewer and mentor can see it.` : 'Let your reviewer know the deck, demo and questions are in place.'}</small>
        </div>
        {can && (r.prep.readyAt
          ? <button type="button" className="sc-btn is-sm" disabled={busy === 'ready'} onClick={() => save({ ready: false }, 'ready')}>Undo</button>
          : <button type="button" className="sc-btn is-primary is-sm" disabled={busy === 'ready' || q !== r.prep.questions} title={q !== r.prep.questions ? 'Save your questions first' : undefined}
              onClick={() => save({ ready: true }, 'ready')}>{busy === 'ready' ? <Loader2 size={13} className="sc-spin" /> : <ThumbsUp size={13} />} We are ready</button>)}
      </div>
    </div>
  )
}

/* ── the mentor's scorecard ── */
const scoreTone = (n: number) => (n >= 8 ? 'green' : n >= 6 ? 'blue' : n >= 4 ? 'amber' : 'red')
const scoreBand = (n: number) => (n >= 9 ? 'Excellent' : n >= 7 ? 'Strong' : n >= 5 ? 'Fair' : 'Needs work')
const lines = (t: string) => t.split(/\n+/).map((x) => x.replace(/^\s*[-•*\d.)]+\s*/, '').trim()).filter(Boolean)

const Verdict = ({ idea, onGoto }: { idea: Idea; onGoto: (tab: 'feedback') => void }) => {
  const r = idea.mentorReview!
  const res = r.result!
  return (
    <div className="ssc-mvp-card ssc-mr-verdict">
      {res.summary && <blockquote className="ssc-mr-quote">“{res.summary}”</blockquote>}

      <div className="ssc-mr-sc-h"><h5>Scorecard</h5><small>6 areas · scored out of 10 by your mentor</small></div>
      <div className="ssc-mr-sc">
        {res.scores.map((s) => (
          <div key={s.key} className={`ssc-mr-sci t-${scoreTone(s.score)}`}>
            <div className="ssc-mr-sci-ring" style={{ ['--p' as string]: `${s.score * 10}%` }} role="img" aria-label={`${s.score} out of 10`}>
              <b>{s.score}</b><small>/10</small>
            </div>
            <div className="ssc-mr-sci-t">
              <div><b>{s.label}</b><span className="ssc-mr-sci-band">{scoreBand(s.score)}</span></div>
              <small>{MENTOR_CRITERIA.find((c) => c.key === s.key)?.info}</small>
            </div>
          </div>
        ))}
      </div>

      <div className="ssc-mr-lists">
        <div className="is-good">
          <h5><Sparkles size={15} /> What worked</h5>
          {lines(res.strengths).length ? <ul>{lines(res.strengths).map((x) => <li key={x}>{x}</li>)}</ul> : <p>—</p>}
        </div>
        <div className="is-fix">
          <h5><Lightbulb size={15} /> What to improve</h5>
          {lines(res.improvements).length ? <ul>{lines(res.improvements).map((x) => <li key={x}>{x}</li>)}</ul> : <p>—</p>}
        </div>
      </div>
      <div className="ssc-mr-v-f">
        <small>{res.recommendation === 'incubate' ? 'Your idea has been put forward to the Eklav incubation team.' : 'Work on the points above — your reviewer decides the next step.'}</small>
        <button type="button" className="sc-btn is-sm" onClick={() => onGoto('feedback')}>Ask a doubt about this review</button>
      </div>
    </div>
  )
}

/* ── side cards ── */
const HowItWorks = ({ status }: { status: string }) => (
  <div className="ssc-mvp-card">
    <div className="ssc-mvp-side-h"><h4><ListChecks size={18} /> How it works</h4></div>
    <ol className="ssc-mr-how">
      {[
        ['A mentor is assigned', 'An industry expert, founder or investor matched to your domain.', status !== 'awaiting'],
        ['You prepare', 'Pitch deck, demo video and your questions.', status === 'completed'],
        ['Pitch & demo (30–45 min)', '7–10 min pitch, live demo, then Q&A and advice.', status === 'completed'],
        ['Scorecard', 'The mentor scores 6 areas and recommends the next step.', status === 'completed'],
      ].map(([t, d, ok], i) => (
        <li key={t as string} className={ok ? 'is-ok' : ''}><span>{ok ? <Check size={12} strokeWidth={3} /> : i + 1}</span><div><b>{t}</b><small>{d}</small></div></li>
      ))}
    </ol>
  </div>
)

const Criteria = () => (
  <div className="ssc-mvp-card">
    <div className="ssc-mvp-side-h"><h4><Target size={18} /> What mentors score</h4></div>
    <ul className="ssc-mr-crit">
      {MENTOR_CRITERIA.map((c) => <li key={c.key}><b>{c.label}</b><small>{c.info}</small></li>)}
    </ul>
  </div>
)

const PitchTips = () => (
  <div className="ssc-mvp-card ssc-mr-tips">
    <div className="ssc-mvp-side-h"><h4><Lightbulb size={18} /> Pitch in 7 minutes</h4></div>
    <ol>
      {['Problem — one real user story (1 min)', 'Solution & live demo (3 min)', 'Market and who pays (1 min)', 'Traction, team and what’s next (1 min)', 'Your ask — what you need from Eklav (1 min)'].map((t) => <li key={t}>{t}</li>)}
    </ol>
  </div>
)
