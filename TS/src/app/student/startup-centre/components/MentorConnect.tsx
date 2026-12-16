/* Student → Mentor Connect: mentors listed by Eklav; book a session about one of your ideas */
import { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { CalendarCheck, Linkedin, Loader2, Search, Users, X, Video, Clock } from 'lucide-react'
import {
  type IdeaLight, type Mentor, type Session, MENTOR_CATEGORY, fmtDate, fmtDateTime, initials, useStartupApi,
} from '@/app/startup/startupShared'
import { Page, PageHead } from './common'

type Cat = 'all' | Mentor['category']
const STATUS_TONE: Record<Session['status'], string> = { requested: 'amber', scheduled: 'blue', completed: 'green', cancelled: 'muted' }

const MentorConnect = () => {
  const { api } = useStartupApi()
  const [mentors, setMentors] = useState<Mentor[] | null>(null)
  const [sessions, setSessions] = useState<Session[]>([])
  const [ideas, setIdeas] = useState<IdeaLight[]>([])
  const [cat, setCat] = useState<Cat>('all')
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [book, setBook] = useState<Mentor | null>(null)
  const [cancelling, setCancelling] = useState('')

  const loadSessions = () => api<{ data: Session[] }>('/sessions').then((j) => setSessions(j.data)).catch(() => {})
  useEffect(() => {
    api<{ data: Mentor[] }>('/mentors').then((j) => setMentors(j.data)).catch((e) => { setErr(e.message); setMentors([]) })
    api<{ ideas: IdeaLight[] }>('/dashboard').then((j) => setIdeas(j.ideas.filter((i) => !['draft', 'rejected'].includes(i.stage)))).catch(() => {})
    loadSessions()
  }, [api]) // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => (mentors || []).filter((m) =>
    (cat === 'all' || m.category === cat) &&
    (!q || `${m.name} ${m.title} ${m.organization} ${m.expertise.join(' ')}`.toLowerCase().includes(q.toLowerCase()))), [mentors, cat, q])
  const openWith = (mentorId: string) => sessions.find((s) => s.mentorId === mentorId && ['requested', 'scheduled'].includes(s.status))

  const cancel = async (s: Session) => {
    if (!window.confirm(`Cancel your session request with ${s.mentorName}?`)) return
    setCancelling(s._id)
    try { await api(`/sessions/${s._id}`, { method: 'PUT', json: { status: 'cancelled' } }); loadSessions() } catch (e: any) { setErr(e.message) } finally { setCancelling('') }
  }

  const tabs: { k: Cat; label: string }[] = [
    { k: 'all', label: 'All Mentors' }, { k: 'expert', label: 'Industry Experts' }, { k: 'founder', label: 'Startup Founders' }, { k: 'investor', label: 'Investors' },
  ]
  const active = sessions.filter((s) => s.status !== 'cancelled')

  return (
    <Page>
      <PageHead icon={<Users size={22} />} title="Mentor Connect" subtitle="Get guidance from industry experts, founders and investors" />
      {err && <div className="ssc-err">{err}</div>}

      {active.length > 0 && (
        <div className="ssc-card" style={{ marginBottom: 16 }}>
          <div className="ssc-card-h"><h3>My Sessions ({active.length})</h3></div>
          <div className="ssc-sessions">
            {active.map((s) => (
              <div key={s._id} className="ssc-session">
                <div>
                  <b>{s.mentorName} · {s.topic}</b>
                  <small>
                    {s.ideaTitle ? `${s.ideaTitle} · ` : ''}
                    {s.status === 'scheduled' ? <><Clock size={11} style={{ verticalAlign: -1 }} /> {fmtDateTime(s.scheduledAt)}</>
                      : s.status === 'completed' ? `Completed ${fmtDate(s.completedAt)}`
                        : `Requested ${fmtDate(s.createdAt)}${s.preferredDate ? ` · prefers ${fmtDate(s.preferredDate)}` : ''} · the Eklav team will schedule it`}
                  </small>
                  {s.status === 'completed' && s.mentorFeedback && <small style={{ color: 'var(--sc-text-2)', marginTop: 6 }}>“{s.mentorFeedback}”</small>}
                  {s.adminNote && <small>Note: {s.adminNote}</small>}
                </div>
                <div className="ssc-session-a">
                  <span className={`sc-badge t-${STATUS_TONE[s.status]}`}>{s.status}</span>
                  {s.status === 'scheduled' && s.meetingLink && <a className="sc-btn is-primary is-sm" href={s.meetingLink} target="_blank" rel="noreferrer"><Video size={13} /> Join</a>}
                  {['requested', 'scheduled'].includes(s.status) && (
                    <button type="button" className="sc-btn is-sm is-danger" disabled={cancelling === s._id} onClick={() => cancel(s)}>
                      {cancelling === s._id ? <Loader2 size={13} className="sc-spin" /> : null} Cancel</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="ssc-card">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
          <div className="ssc-tabs" style={{ marginBottom: 0, borderBottom: 'none' }}>
            {tabs.map((t) => (
              <button type="button" key={t.k} className={`ssc-tab${cat === t.k ? ' is-on' : ''}`} onClick={() => setCat(t.k)}>
                {t.label}<span>{(mentors || []).filter((m) => t.k === 'all' || m.category === t.k).length}</span>
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', position: 'relative', minWidth: 240 }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--sc-muted)' }} />
            <input className="ssc-in" style={{ paddingLeft: 34 }} value={q} placeholder="Search by name, company or skill" onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        {!mentors ? <div className="ssc-loading"><Loader2 size={28} className="sc-spin" /></div>
          : !shown.length ? <div className="sc-empty">{mentors.length ? 'No mentors match.' : 'Mentors will be listed here soon.'}</div>
            : (
              <div className="ssc-mentors">
                {shown.map((m) => {
                  const open = openWith(m._id)
                  return (
                    <div key={m._id} className="ssc-mentor">
                      {m.photoUrl ? <img className="ssc-mentor-ph" src={m.photoUrl} alt={m.name} /> : <span className="ssc-mentor-ph">{initials(m.name)}</span>}
                      <b>{m.name}{m.linkedinUrl && <a href={m.linkedinUrl} target="_blank" rel="noreferrer" title="LinkedIn"><Linkedin size={15} /></a>}</b>
                      <small>{[m.title, m.organization].filter(Boolean).join(', ')}</small>
                      <span className="sc-badge t-purple">{MENTOR_CATEGORY[m.category]}</span>
                      {!!m.expertise.length && <div className="ssc-pills">{m.expertise.map((x) => <span key={x} className="sc-chip">{x}</span>)}</div>}
                      {m.availability && <small><Clock size={11} style={{ verticalAlign: -1 }} /> {m.availability}</small>}
                      <button type="button" className="sc-btn is-primary is-sm" disabled={!!open} onClick={() => setBook(m)}>
                        <CalendarCheck size={14} /> {open ? (open.status === 'scheduled' ? 'Session scheduled' : 'Request sent') : 'Book Session'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
      </div>

      {book && <BookModal mentor={book} ideas={ideas} onClose={() => setBook(null)} onDone={() => { setBook(null); loadSessions() }} />}
    </Page>
  )
}

const BookModal = ({ mentor, ideas, onClose, onDone }: { mentor: Mentor; ideas: IdeaLight[]; onClose: () => void; onDone: () => void }) => {
  const { api } = useStartupApi()
  const [ideaId, setIdeaId] = useState(ideas[0]?._id || '')
  const [topic, setTopic] = useState('')
  const [message, setMessage] = useState('')
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const today = new Date().toISOString().slice(0, 10)

  const send = async () => {
    if (!topic.trim()) return setErr('What would you like to discuss?')
    setBusy(true); setErr('')
    try { await api('/sessions', { method: 'POST', json: { mentorId: mentor._id, ideaId: ideaId || undefined, topic, message, preferredDate: date || undefined } }); onDone() }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} centered dialogClassName="ssc-modal" className="sc-light">
      <div className="sc-light">
        <div className="ssc-modal-h">
          <div><h4>Book a session with {mentor.name}</h4><p>{[mentor.title, mentor.organization].filter(Boolean).join(', ')}</p></div>
          <button type="button" className="sc-icon-btn" onClick={onClose} aria-label="Close"><X size={15} /></button>
        </div>
        <div className="ssc-modal-b">
          {err && <div className="ssc-err">{err}</div>}
          <div className="ssc-f">
            <label>Startup idea <small>(optional)</small></label>
            <select className="ssc-in" value={ideaId} onChange={(e) => setIdeaId(e.target.value)}>
              <option value="">General guidance — no specific idea</option>
              {ideas.map((i) => <option key={i._id} value={i._id}>{i.title}</option>)}
            </select>
          </div>
          <div className="ssc-f">
            <label>Topic <em>*</em></label>
            <input className="ssc-in" value={topic} maxLength={200} placeholder="e.g. Pricing model and pilot plan" onChange={(e) => setTopic(e.target.value)} />
          </div>
          <div className="ssc-f">
            <label>Message <small>(optional)</small></label>
            <textarea className="ssc-in" rows={3} value={message} maxLength={1500} placeholder="Share context or specific questions" onChange={(e) => setMessage(e.target.value)} />
          </div>
          <div className="ssc-f" style={{ marginBottom: 0 }}>
            <label>Preferred date <small>(optional)</small></label>
            <input type="date" className="ssc-in" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <p className="sc-muted" style={{ fontSize: '.78rem', margin: '12px 0 0' }}>The Eklav team confirms the time with the mentor and shares a meeting link here.</p>
        </div>
        <div className="ssc-modal-f">
          <button type="button" className="sc-btn" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="sc-btn is-primary" disabled={busy} onClick={send}>{busy ? <Loader2 size={14} className="sc-spin" /> : <CalendarCheck size={14} />} Request Session</button>
        </div>
      </div>
    </Modal>
  )
}

export default MentorConnect
