/* Student → Pitch & Innovation Events: pitch days and programs posted by Eklav; register an idea */
import { useEffect, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { CalendarDays, CheckCircle2, Clock, Globe, Loader2, MapPin, Mic, Trophy, X, Rocket, Wallet, Hammer, Code2 } from 'lucide-react'
import { type IdeaLight, type StartupEvent, EVENT_TYPE, fmtDate, fmtTime, useStartupApi } from '@/app/startup/startupShared'
import { Page, PageHead } from './common'

const TYPE_ICON: Record<string, any> = { pitch_day: Mic, program: Rocket, workshop: Hammer, hackathon: Code2, funding: Wallet }

const PitchEvents = () => {
  const { api } = useStartupApi()
  const [events, setEvents] = useState<StartupEvent[] | null>(null)
  const [ideas, setIdeas] = useState<IdeaLight[]>([])
  const [err, setErr] = useState('')
  const [reg, setReg] = useState<StartupEvent | null>(null)
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})

  const load = () => api<{ data: StartupEvent[] }>('/events').then((j) => setEvents(j.data)).catch((e) => { setErr(e.message); setEvents([]) })
  useEffect(() => {
    load()
    api<{ ideas: IdeaLight[] }>('/dashboard').then((j) => setIdeas(j.ideas.filter((i) => !['draft', 'rejected'].includes(i.stage)))).catch(() => {})
  }, [api]) // eslint-disable-line react-hooks/exhaustive-deps

  const unregister = async (e: StartupEvent) => {
    if (!window.confirm(`Cancel your registration for ${e.title}?`)) return
    setBusy(e._id)
    try { await api(`/events/${e._id}/register`, { method: 'DELETE' }); load() } catch (x: any) { setErr(x.message) } finally { setBusy('') }
  }

  const now = Date.now()
  const upcoming = (events || []).filter((e) => new Date(e.endDate || e.date).getTime() + 864e5 >= now)
  const past = (events || []).filter((e) => new Date(e.endDate || e.date).getTime() + 864e5 < now)

  const Card = ({ e }: { e: StartupEvent }) => {
    const Icon = TYPE_ICON[e.type] || Trophy
    const mine = e.myRegistration
    return (
      <div className="ssc-event">
        <div className="ssc-event-art">
          <Icon size={46} className="ssc-event-ic" color="#fdba74" />
          <small>{EVENT_TYPE[e.type] || 'Event'}</small>
          <h3>{e.title}</h3>
        </div>
        <div className="ssc-event-b">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <h3>{e.title}</h3>
            {mine ? <span className="sc-badge t-green"><CheckCircle2 size={11} /> Registered{mine.status !== 'registered' ? ` · ${mine.status}` : ''}</span>
              : e.registrationOpen ? <span className="sc-badge t-red">Registration Open</span> : <span className="sc-badge t-muted">Registration Closed</span>}
          </div>
          <div className="ssc-event-meta">
            <span><CalendarDays size={14} /> {fmtDate(e.date)}{e.endDate ? ` – ${fmtDate(e.endDate)}` : ''}</span>
            {(e.startTime || e.endTime) && <span><Clock size={14} /> {fmtTime(e.startTime)}{e.endTime ? ` – ${fmtTime(e.endTime)}` : ''}</span>}
            <span>{e.mode === 'online' ? <Globe size={14} /> : <MapPin size={14} />} {e.venue || (e.mode === 'online' ? 'Online' : e.mode === 'hybrid' ? 'Hybrid' : 'On campus')}</span>
            {e.registrationDeadline && <span>Register by {fmtDate(e.registrationDeadline)}</span>}
          </div>
          {e.description && <p style={open[e._id] ? undefined : { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{e.description}</p>}
          {!!e.highlights.length && <div className="ssc-pills">{e.highlights.map((h) => <span key={h} className="sc-chip">{h}</span>)}</div>}
          {mine?.ideaTitle && <small className="sc-muted">Presenting: <b style={{ color: 'var(--sc-text)' }}>{mine.ideaTitle}</b></small>}
          <div className="ssc-event-a">
            {mine && e.meetingLink && <a className="sc-btn is-primary" href={e.meetingLink} target="_blank" rel="noreferrer"><Globe size={14} /> Join event</a>}
            {!mine && e.registrationOpen && <button type="button" className="sc-btn is-primary" onClick={() => setReg(e)}>Register Now</button>}
            {mine && e.registrationOpen && <button type="button" className="sc-btn" onClick={() => setReg(e)}>Change idea</button>}
            {mine && e.registrationOpen && <button type="button" className="sc-btn is-danger" disabled={busy === e._id} onClick={() => unregister(e)}>
              {busy === e._id && <Loader2 size={14} className="sc-spin" />} Cancel registration</button>}
            {e.description && e.description.length > 220 && <button type="button" className="sc-btn is-ghost" onClick={() => setOpen({ ...open, [e._id]: !open[e._id] })}>{open[e._id] ? 'Show less' : 'View Details'}</button>}
          </div>
        </div>
      </div>
    )
  }

  return (
    <Page>
      <PageHead icon={<Trophy size={22} />} title="Pitch & Innovation Events" subtitle="Showcase your startup, get feedback and win incubation support" />
      {err && <div className="ssc-err">{err}</div>}
      {!events ? <div className="ssc-loading"><Loader2 size={28} className="sc-spin" /></div>
        : !events.length ? <div className="ssc-empty-big"><Trophy size={30} color="#7c3aed" /><h4>No events yet</h4><p>Pitch days, incubation programs and funding calls from Eklav will appear here.</p></div>
          : (
            <div className="ssc-events">
              {upcoming.map((e) => <Card key={e._id} e={e} />)}
              {!!past.length && <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: '10px 0 0', color: 'var(--sc-muted)' }}>Past events</h3>}
              {past.map((e) => <Card key={e._id} e={e} />)}
            </div>
          )}
      {reg && <RegisterModal event={reg} ideas={ideas} onClose={() => setReg(null)} onDone={() => { setReg(null); load() }} />}
    </Page>
  )
}

const RegisterModal = ({ event, ideas, onClose, onDone }: { event: StartupEvent; ideas: IdeaLight[]; onClose: () => void; onDone: () => void }) => {
  const { api } = useStartupApi()
  const [ideaId, setIdeaId] = useState(event.myRegistration?.ideaId || ideas[0]?._id || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const send = async () => {
    if (event.requiresIdea && !ideaId) return setErr('Choose the idea you will present')
    setBusy(true); setErr('')
    try { await api(`/events/${event._id}/register`, { method: 'POST', json: { ideaId: ideaId || undefined } }); onDone() } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal show onHide={() => !busy && onClose()} centered dialogClassName="ssc-modal">
      <div className="sc-light">
        <div className="ssc-modal-h">
          <div><h4>Register for {event.title}</h4><p>{fmtDate(event.date)} · {EVENT_TYPE[event.type]}</p></div>
          <button type="button" className="sc-icon-btn" onClick={onClose} aria-label="Close"><X size={15} /></button>
        </div>
        <div className="ssc-modal-b">
          {err && <div className="ssc-err">{err}</div>}
          {ideas.length ? (
            <div className="ssc-f" style={{ marginBottom: 0 }}>
              <label>Which idea will you present? {event.requiresIdea && <em>*</em>}</label>
              <select className="ssc-in" value={ideaId} onChange={(e) => setIdeaId(e.target.value)}>
                {!event.requiresIdea && <option value="">Attend without an idea</option>}
                {ideas.map((i) => <option key={i._id} value={i._id}>{i.title}{i.aiScore != null ? ` · AI ${i.aiScore}/100` : ''}</option>)}
              </select>
            </div>
          ) : event.requiresIdea
            ? <div className="ssc-note is-warn" style={{ marginBottom: 0 }}><div><b>Submit an idea first</b>You need a submitted startup idea to register for this event.</div></div>
            : <p className="sc-muted" style={{ margin: 0 }}>You can attend without an idea.</p>}
        </div>
        <div className="ssc-modal-f">
          <button type="button" className="sc-btn" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="sc-btn is-primary" disabled={busy || (event.requiresIdea && !ideas.length)} onClick={send}>
            {busy ? <Loader2 size={14} className="sc-spin" /> : <CheckCircle2 size={14} />} Register</button>
        </div>
      </div>
    </Modal>
  )
}

export default PitchEvents
