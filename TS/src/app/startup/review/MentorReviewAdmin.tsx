/* Reviewer → idea → Mentor Review: assign a mentor and schedule the session, see how the team prepared,
   then record the mentor's scorecard (6 areas × 10) and recommendation for the team. */
import { useEffect, useMemo, useState } from 'react'
import {
  FaCalendarAlt, FaCheck, FaCheckCircle, FaClock, FaEdit, FaExternalLinkAlt, FaEye, FaFilm, FaLightbulb, FaLinkedin,
  FaListUl, FaMapMarkerAlt, FaPlus, FaQuestionCircle, FaRegCircle, FaSave, FaSpinner, FaStar, FaUserTie, FaVideo, FaFilePowerpoint,
} from 'react-icons/fa'
import { DocPreview } from '../StartupParts'
import {
  type Idea, type IdeaDoc, MENTOR_CATEGORY, MENTOR_CRITERIA, MENTOR_REC, MENTOR_STATUS, type Mentor, type MentorRecommendation,
  type StartupApi, fmtDate, fmtDateTime, initials, previewOf,
} from '../startupShared'

/** ISO → value for <input type="datetime-local"> in the reviewer's time zone */
const toLocal = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16)
}

const Avatar = ({ name, photo, size = 48 }: { name: string; photo?: string; size?: number }) => {
  const [bad, setBad] = useState(false)
  return photo && !bad
    ? <img className="scr-mr-av" src={photo} alt="" width={size} height={size} onError={() => setBad(true)} />
    : <span className="scr-mr-av" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials(name)}</span>
}

const MentorReviewAdmin = ({ idea, api, onApply, onAddMentors }: { idea: Idea; api: StartupApi; onApply: (i: Idea, msg: string) => void; onAddMentors?: () => void }) => {
  const r = idea.mentorReview
  const [view, setView] = useState<IdeaDoc | null>(null)
  if (!r) return null
  const steps = [
    { label: 'Mentor assigned', done: r.status !== 'awaiting' },
    { label: 'Session scheduled', done: ['scheduled', 'completed'].includes(r.status) },
    { label: 'Team ready', done: !!r.prep.readyAt || r.status === 'completed' },
    { label: 'Scorecard published', done: r.status === 'completed' },
  ]
  return (
    <div className="scr-mr">
      <div className="scr-mvp-sum">
        <div className="scr-mvp-pct"><b>{steps.filter((s) => s.done).length}/4</b><small>Mentor review</small></div>
        <ol className="scr-mr-steps">
          {steps.map((s) => <li key={s.label} className={s.done ? 'is-done' : ''}><span>{s.done ? <FaCheck size={9} /> : null}</span>{s.label}</li>)}
        </ol>
        <span className={`sc-badge t-${MENTOR_STATUS[r.status].tone}`}>{MENTOR_STATUS[r.status].label}</span>
      </div>

      <div className="scr-mr-grid">
        <SessionBox idea={idea} api={api} onApply={onApply} onAddMentors={onAddMentors} />
        <PrepBox idea={idea} onView={setView} />
      </div>
      <ScoreBox idea={idea} api={api} onApply={onApply} />
      {view && <DocPreview doc={view} onClose={() => setView(null)} />}
    </div>
  )
}
export default MentorReviewAdmin

/* ── mentor + session: assign / edit ── */
const SessionBox = ({ idea, api, onApply, onAddMentors }: { idea: Idea; api: StartupApi; onApply: (i: Idea, msg: string) => void; onAddMentors?: () => void }) => {
  const r = idea.mentorReview!
  const [editing, setEditing] = useState(false)
  const m = r.mentor
  const s = r.session
  const form = r.canManage && (editing || !m)
  return (
    <div className="scr-box scr-mr-box">
      <h6><FaUserTie /> Mentor & session {m && r.canManage && r.status !== 'completed' && !editing && (
        <button type="button" className="scr-mr-link" onClick={() => setEditing(true)}><FaEdit size={10} /> Change</button>)}</h6>
      {form ? (
        <AssignForm idea={idea} api={api} onAddMentors={onAddMentors} onDone={(i, msg) => { onApply(i, msg); setEditing(false) }} onCancel={m ? () => setEditing(false) : undefined} />
      ) : m ? (
        <>
          <div className="scr-mr-mentor">
            <Avatar name={m.name} photo={m.photoUrl} />
            <div>
              <b>{m.name}</b>
              <small>{[m.title, m.organization].filter(Boolean).join(' · ') || MENTOR_CATEGORY[m.category as Mentor['category']] || 'Mentor'}</small>
              {!!m.expertise.length && <div className="scr-mr-tags">{m.expertise.slice(0, 5).map((x) => <span key={x}>{x}</span>)}</div>}
            </div>
            {m.linkedinUrl && <a className="aui-icon-btn" href={m.linkedinUrl} target="_blank" rel="noreferrer" title="LinkedIn"><FaLinkedin size={12} /></a>}
          </div>
          <dl className="scr-mr-kv">
            <dt><FaCalendarAlt /> When</dt><dd>{s.scheduledAt ? `${fmtDateTime(s.scheduledAt)} · ${s.durationMin} min` : <em>Not scheduled yet</em>}</dd>
            <dt>{s.mode === 'online' ? <FaVideo /> : <FaMapMarkerAlt />} Where</dt>
            <dd>{s.mode === 'online'
              ? s.meetingLink ? <a href={s.meetingLink} target="_blank" rel="noreferrer">{s.meetingLink} <FaExternalLinkAlt size={9} /></a> : <em>Online — no link yet</em>
              : s.venue || <em>In person — no venue yet</em>}</dd>
            {s.agenda && <><dt><FaListUl /> Agenda</dt><dd className="is-pre">{s.agenda}</dd></>}
          </dl>
          <p className="scr-note">Assigned by {r.assignedByName || 'a reviewer'} · {fmtDate(r.assignedAt)}</p>
        </>
      ) : <p className="scr-note">No mentor assigned yet.</p>}
    </div>
  )
}

const AssignForm = ({ idea, api, onDone, onCancel, onAddMentors }: {
  idea: Idea; api: StartupApi; onDone: (i: Idea, msg: string) => void; onCancel?: () => void; onAddMentors?: () => void
}) => {
  const r = idea.mentorReview!
  const [mentors, setMentors] = useState<Mentor[] | null>(null)
  const [f, setF] = useState({
    mentorId: r.mentor?._id || '', scheduledAt: toLocal(r.session.scheduledAt), durationMin: r.session.durationMin || 45,
    mode: r.session.mode || 'online', meetingLink: r.session.meetingLink, venue: r.session.venue,
    agenda: r.session.agenda || '7–10 min pitch and live MVP demo, then Q&A and the mentor’s advice.',
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    api<{ data: Mentor[] }>('/mentors').then((j) => setMentors(j.data.filter((x) => x.active !== false))).catch((e) => { setErr(e.message); setMentors([]) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // mentors whose expertise matches the idea's domain / tech first
  const sorted = useMemo(() => {
    const words = [idea.domain, ...idea.techStack].join(' ').toLowerCase()
    const fit = (m: Mentor) => m.expertise.filter((x) => words.includes(x.toLowerCase().split(/[ /]/)[0])).length
    return [...(mentors || [])].sort((a, b) => fit(b) - fit(a) || a.name.localeCompare(b.name))
  }, [mentors, idea.domain, idea.techStack])
  const pick = sorted.find((x) => x._id === f.mentorId)
  const save = async () => {
    if (!f.mentorId) { setErr('Choose a mentor'); return }
    setBusy(true); setErr('')
    try {
      const j = await api<{ data: Idea }>(`/ideas/${idea._id}/mentor-review/assign`, {
        method: 'POST', json: { ...f, scheduledAt: f.scheduledAt ? new Date(f.scheduledAt).toISOString() : null },
      })
      onDone(j.data, f.scheduledAt ? 'Mentor assigned and session scheduled' : 'Mentor assigned')
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="scr-mr-form">
      {!r.mentor && <p className="scr-note">Choose the industry expert, founder or investor who will review this MVP. The team sees the mentor and session details in their Mentor Review tab.</p>}
      <label className="scr-mr-l">Mentor <em>*</em></label>
      {mentors === null ? <p className="scr-note"><FaSpinner className="aui-spin" /> Loading mentors…</p>
        : !mentors.length ? (
          <div className="scr-mr-nomentor">
            <FaUserTie />
            <div>
              <b>No mentors added yet</b>
              <small>{onAddMentors
                ? 'Mentors are managed in Startup Centre → Mentors. Add one (name, role, company, expertise), then come back to assign.'
                : 'Mentors are added by the Eklav team. Ask them to add mentors for your college, then assign one here.'}</small>
            </div>
            {onAddMentors && <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" onClick={onAddMentors}><FaPlus size={10} /> Add mentors</button>}
          </div>
        )
        : (
          <div className="scr-mr-pick" role="radiogroup" aria-label="Mentor">
            {sorted.map((m) => (
              <button key={m._id} type="button" role="radio" aria-checked={f.mentorId === m._id} className={f.mentorId === m._id ? 'is-on' : ''} onClick={() => setF((p) => ({ ...p, mentorId: m._id }))}>
                <Avatar name={m.name} photo={m.photoUrl} size={34} />
                <span><b>{m.name}</b><small>{[m.title, m.organization].filter(Boolean).join(' · ') || MENTOR_CATEGORY[m.category]}</small></span>
                {f.mentorId === m._id ? <FaCheckCircle className="scr-mr-pick-ok" /> : <FaRegCircle className="scr-mr-pick-off" />}
              </button>
            ))}
          </div>
        )}
      {pick && !!pick.expertise.length && <p className="scr-note">Expertise: {pick.expertise.join(', ')}{pick.availability ? ` · Available: ${pick.availability}` : ''}</p>}

      <div className="scr-mr-row">
        <div><label className="scr-mr-l" htmlFor="mr-at">Session date & time</label>
          <input id="mr-at" className="scr-mr-in" type="datetime-local" value={f.scheduledAt} onChange={(e) => setF((p) => ({ ...p, scheduledAt: e.target.value }))} /></div>
        <div><label className="scr-mr-l" htmlFor="mr-dur">Duration</label>
          <select id="mr-dur" className="scr-mr-in" value={f.durationMin} onChange={(e) => setF((p) => ({ ...p, durationMin: Number(e.target.value) }))}>
            {[30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} min</option>)}
          </select></div>
      </div>
      <div className="scr-mr-seg" role="radiogroup" aria-label="Mode">
        {(['online', 'in_person'] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={f.mode === k} className={f.mode === k ? 'is-on' : ''} onClick={() => setF((p) => ({ ...p, mode: k }))}>
            {k === 'online' ? <><FaVideo /> Online</> : <><FaMapMarkerAlt /> In person</>}
          </button>
        ))}
      </div>
      {f.mode === 'online'
        ? <input className="scr-mr-in" type="url" value={f.meetingLink} placeholder="Meeting link — Google Meet / Zoom / Teams" onChange={(e) => setF((p) => ({ ...p, meetingLink: e.target.value }))} />
        : <input className="scr-mr-in" value={f.venue} maxLength={200} placeholder="Venue — e.g. Incubation Cell, Block C, Room 204" onChange={(e) => setF((p) => ({ ...p, venue: e.target.value }))} />}
      <label className="scr-mr-l" htmlFor="mr-ag">Agenda for the team</label>
      <textarea id="mr-ag" className="scr-mr-in" rows={2} maxLength={1500} value={f.agenda} onChange={(e) => setF((p) => ({ ...p, agenda: e.target.value }))} />
      <p className="scr-note">The team sees the mentor, time and link in their Mentor Review tab and gets a notification. Leave the time empty to share it later.</p>
      {err && <span className="scr-ms-err">{err}</span>}
      <div className="scr-ms-review-f">
        <small />
        {onCancel && <button type="button" className="aui-btn aui-btn-sm" disabled={busy} onClick={onCancel}>Cancel</button>}
        <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" disabled={busy || !f.mentorId} onClick={save}>
          {busy ? <FaSpinner className="aui-spin" /> : <FaCheck />} {r.mentor ? 'Save changes' : f.scheduledAt ? 'Assign & schedule' : 'Assign mentor'}
        </button>
      </div>
    </div>
  )
}

/* ── how the team prepared ── */
const PrepBox = ({ idea, onView }: { idea: Idea; onView: (d: IdeaDoc) => void }) => {
  const r = idea.mentorReview!
  const deck = [...idea.documents].reverse().find((d) => d.kind === 'pitch_deck')
  const demo = idea.mvp?.steps.find((s) => s.key === 'final')?.deliverables.find((d) => d.key === 'demo')?.file
  const demoDoc = idea.documents.find((d) => d.kind === 'demo_video')
  const steps = idea.mvp?.steps || []
  const submitted = steps.filter((s) => ['submitted', 'reviewed'].includes(s.status)).length
  const demoAsDoc: IdeaDoc | undefined = demo ? ({ _id: demo._id, kind: 'demo_video', name: demo.name, size: demo.size, type: demo.type, uploadedAt: demo.uploadedAt, url: demo.url, isLink: demo.isLink }) : demoDoc
  const rows = [
    { ok: !!deck, icon: FaFilePowerpoint, label: 'Pitch deck', value: deck?.name || 'Not uploaded', doc: deck },
    { ok: !!demoAsDoc || !!idea.demoUrl, icon: FaFilm, label: 'Demo video', value: demoAsDoc?.name || idea.demoUrl || 'Not added', doc: demoAsDoc },
    { ok: steps.length > 0 && submitted === steps.length, icon: FaListUl, label: 'MVP milestones', value: `${submitted} of ${steps.length} submitted` },
  ]
  return (
    <div className="scr-box scr-mr-box">
      <h6><FaCheckCircle /> Team preparation
        <span className={`sc-badge t-${r.prep.readyAt ? 'green' : 'muted'} scr-mr-h-b`}>{r.prep.readyAt ? 'Ready' : 'Preparing'}</span></h6>
      <ul className="scr-mr-prep">
        {rows.map((x) => (
          <li key={x.label} className={x.ok ? 'is-ok' : ''}>
            {x.ok ? <FaCheckCircle className="scr-mr-ok" /> : <FaRegCircle className="scr-mr-off" />}
            <x.icon className="scr-mr-pi" />
            <span><b>{x.label}</b><small title={x.value}>{x.value}</small></span>
            {x.doc && previewOf(x.doc) && <button type="button" className="aui-icon-btn" title="View" onClick={() => onView(x.doc!)}><FaEye size={12} /></button>}
          </li>
        ))}
      </ul>
      <div className="scr-mr-qs">
        <b><FaQuestionCircle /> Questions for the mentor</b>
        {r.prep.questions ? <p>{r.prep.questions}</p> : <p className="scr-note">The team has not added questions yet.</p>}
      </div>
      {r.prep.readyAt && <p className="scr-note"><FaCheck style={{ color: '#4ade80' }} /> {r.prep.readyByName || 'The team'} marked the team ready on {fmtDate(r.prep.readyAt)}.</p>}
    </div>
  )
}

/* ── the mentor's scorecard ── */
const lines = (t: string) => t.split(/\n+/).map((x) => x.replace(/^\s*[-•*\d.)]+\s*/, '').trim()).filter(Boolean)
const tone = (n: number) => (n >= 8 ? 'green' : n >= 6 ? 'blue' : n >= 4 ? 'amber' : 'red')

const ScoreBox = ({ idea, api, onApply }: { idea: Idea; api: StartupApi; onApply: (i: Idea, msg: string) => void }) => {
  const r = idea.mentorReview!
  const res = r.result
  const done = r.status === 'completed'
  const [f, setF] = useState(() => ({
    scores: Object.fromEntries((res?.scores || []).filter((s) => s.score).map((s) => [s.key, s.score])) as Record<string, number>,
    strengths: res?.strengths || '', improvements: res?.improvements || '', summary: res?.summary || '',
    recommendation: (res?.recommendation || '') as MentorRecommendation,
  }))
  const [busy, setBusy] = useState<'' | 'draft' | 'publish'>('')
  const [err, setErr] = useState('')
  const [confirm, setConfirm] = useState(false)

  if (!r.mentor) {
    return <div className="scr-box"><h6><FaStar /> Mentor’s scorecard</h6><p className="scr-note">Assign a mentor first. After the session, record the mentor’s scores and advice here.</p></div>
  }
  if (done && res) {
    const rec = res.recommendation ? MENTOR_REC[res.recommendation] : null
    return (
      <div className="scr-box scr-mr-box">
        <h6><FaStar /> Mentor’s scorecard <span className="scr-mr-h-n">Published {fmtDate(res.completedAt)} by {res.recordedByName}</span></h6>
        <div className="scr-mr-res">
          <div className="scr-mr-total"><b>{res.overall ?? '—'}</b><small>/ 100</small></div>
          <div>
            {rec && <span className={`sc-badge t-${rec.tone}`}>{rec.label}</span>}
            {res.summary && <p className="scr-mr-sum">“{res.summary}”</p>}
          </div>
        </div>
        <div className="scr-mr-sc">
          {res.scores.map((s) => (
            <div key={s.key} className={`scr-mr-sci t-${tone(s.score)}`}>
              <div className="scr-mr-sci-ring" style={{ ['--p' as string]: `${s.score * 10}%` }} role="img" aria-label={`${s.score} out of 10`}><b>{s.score}</b><small>/10</small></div>
              <div><b>{s.label}</b><span>{s.score >= 9 ? 'Excellent' : s.score >= 7 ? 'Strong' : s.score >= 5 ? 'Fair' : 'Needs work'}</span></div>
            </div>
          ))}
        </div>
        <div className="scr-mr-lists">
          <div className="is-good"><b>What worked</b>{lines(res.strengths).length ? <ul>{lines(res.strengths).map((x) => <li key={x}>{x}</li>)}</ul> : <p>—</p>}</div>
          <div className="is-fix"><b>What to improve</b>{lines(res.improvements).length ? <ul>{lines(res.improvements).map((x) => <li key={x}>{x}</li>)}</ul> : <p>—</p>}</div>
        </div>
      </div>
    )
  }
  if (!r.canManage) return null

  const scored = MENTOR_CRITERIA.filter((c) => f.scores[c.key]).length
  const overall = scored === MENTOR_CRITERIA.length ? Math.round((MENTOR_CRITERIA.reduce((a, c) => a + f.scores[c.key], 0) / scored) * 10) : null
  const missing = scored < MENTOR_CRITERIA.length ? `Score ${MENTOR_CRITERIA.length - scored} more area${MENTOR_CRITERIA.length - scored === 1 ? '' : 's'}`
    : !f.recommendation ? 'Choose a recommendation' : !f.summary.trim() && !f.improvements.trim() ? 'Add a summary or what to improve' : ''
  const save = async (complete: boolean) => {
    setBusy(complete ? 'publish' : 'draft'); setErr('')
    try {
      const j = await api<{ data: Idea }>(`/ideas/${idea._id}/mentor-review/result`, { method: 'POST', json: { ...f, complete } })
      onApply(j.data, complete ? 'Mentor review published to the team' : 'Draft saved — the team cannot see it yet')
      setConfirm(false)
    } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }

  return (
    <div className="scr-box scr-mr-box is-score">
      <h6><FaStar /> Record the mentor’s scorecard <span className="scr-mr-h-n">{res ? 'Draft saved · ' : ''}the team sees it after you publish</span></h6>
      <div className="scr-mr-score">
        {MENTOR_CRITERIA.map((c) => (
          <div key={c.key} className="scr-mr-crit">
            <div><b>{c.label}</b><small>{c.info}</small></div>
            <div className="scr-mr-ten" role="radiogroup" aria-label={c.label}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" role="radio" aria-checked={f.scores[c.key] === n}
                  className={f.scores[c.key] >= n ? `is-on t-${tone(f.scores[c.key])}` : ''}
                  onClick={() => setF((p) => ({ ...p, scores: { ...p.scores, [c.key]: n } }))}>{n}</button>
              ))}
            </div>
            <b className="scr-mr-val">{f.scores[c.key] ? `${f.scores[c.key]}/10` : '—'}</b>
          </div>
        ))}
        <div className="scr-mr-overall"><span>Overall</span><b>{overall ?? '—'}</b><small>/ 100 · average of the 6 areas</small></div>
      </div>

      <label className="scr-mr-l">Mentor’s recommendation <em>*</em></label>
      <div className="scr-mr-recs" role="radiogroup" aria-label="Recommendation">
        {(Object.keys(MENTOR_REC) as Exclude<MentorRecommendation, ''>[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={f.recommendation === k} className={`t-${MENTOR_REC[k].tone}${f.recommendation === k ? ' is-on' : ''}`}
            onClick={() => setF((p) => ({ ...p, recommendation: k }))}>
            <b>{f.recommendation === k ? <FaCheckCircle /> : <FaRegCircle />} {MENTOR_REC[k].label}</b>
            <small>{MENTOR_REC[k].hint}</small>
          </button>
        ))}
      </div>

      <div className="scr-mr-row">
        <div><label className="scr-mr-l" htmlFor="mr-s">What worked <span>one point per line</span></label>
          <textarea id="mr-s" className="scr-mr-in" rows={4} maxLength={3000} value={f.strengths} onChange={(e) => setF((p) => ({ ...p, strengths: e.target.value }))}
            placeholder={'Clear problem with real canteen data\nWorking order flow in the demo'} /></div>
        <div><label className="scr-mr-l" htmlFor="mr-i">What to improve <span>one point per line</span></label>
          <textarea id="mr-i" className="scr-mr-in" rows={4} maxLength={3000} value={f.improvements} onChange={(e) => setF((p) => ({ ...p, improvements: e.target.value }))}
            placeholder={'Validate pricing with 3 canteens\nAdd payment failure handling'} /></div>
      </div>
      <label className="scr-mr-l" htmlFor="mr-sum"><FaLightbulb /> Mentor’s summary</label>
      <textarea id="mr-sum" className="scr-mr-in" rows={3} maxLength={3000} value={f.summary} onChange={(e) => setF((p) => ({ ...p, summary: e.target.value }))}
        placeholder="In the mentor’s words — the overall impression and the one thing the team should do next." />

      {err && <span className="scr-ms-err">{err}</span>}
      {confirm ? (
        <div className="scr-mr-confirm">
          <FaClock />
          <span>Publish to the team? They see the scores, advice and recommendation{f.recommendation === 'incubate' ? ', and the idea is recommended to Eklav incubation' : ''}. It cannot be edited afterwards.</span>
          <button type="button" className="aui-btn aui-btn-sm" disabled={!!busy} onClick={() => setConfirm(false)}>Back</button>
          <button type="button" className="aui-btn aui-btn-sm scr-btn-green" disabled={!!busy} onClick={() => save(true)}>{busy === 'publish' ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} Publish</button>
        </div>
      ) : (
        <div className="scr-ms-review-f">
          <small>{missing || 'Ready to publish'}</small>
          <button type="button" className="aui-btn aui-btn-sm" disabled={!!busy} onClick={() => save(false)}>{busy === 'draft' ? <FaSpinner className="aui-spin" /> : <FaSave />} Save draft</button>
          <button type="button" className="aui-btn aui-btn-sm scr-btn-green" disabled={!!busy || !!missing} onClick={() => setConfirm(true)}><FaCheckCircle /> Publish to team</button>
        </div>
      )}
    </div>
  )
}
