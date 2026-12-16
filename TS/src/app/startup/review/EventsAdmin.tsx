/* Pitch & Events, reviewer side.
   Eklav admin: create / edit / delete pitch days, programs and workshops; shortlist registrations and pick winners.
   College: the events and which of its students registered (read only). */
import { useEffect, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { FaCalendarAlt, FaPlus, FaEdit, FaTrash, FaTimes, FaSpinner, FaCheckCircle, FaUsers, FaMapMarkerAlt, FaGlobe } from 'react-icons/fa'
import { AdminSelect, EmptyState, SearchInput } from '@/components/admin-ui'
import { StageBadge } from '../StartupParts'
import { type Stage, type StartupApi, type StartupEvent, EVENT_TYPE, fmtDate, fmtDateTime, fmtTime } from '../startupShared'
import { CollegePicker, type Institute } from './MentorsAdmin'
import './review.css'

type Registration = {
  _id: string; ideaId: string; ideaTitle: string; studentName: string; studentEmail: string; instituteName: string
  status: 'registered' | 'shortlisted' | 'winner' | 'cancelled'; createdAt: string; stage: Stage | ''; aiScore: number | null; domain: string
}
const REG_TONE: Record<string, string> = { registered: 'aui-badge-blue', shortlisted: 'aui-badge-amber', winner: 'aui-badge-green', cancelled: 'aui-badge-muted' }
const REG_LABEL: Record<string, string> = { registered: 'Registered', shortlisted: 'Shortlisted', winner: 'Winner', cancelled: 'Cancelled' }

const dateInput = (d?: string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '')

type EventForm = {
  title: string; type: string; description: string; highlightsText: string; date: string; endDate: string; startTime: string; endTime: string
  mode: string; venue: string; meetingLink: string; registrationDeadline: string; status: 'open' | 'closed'; requiresIdea: boolean; instituteIds: string[]
}

const EventModal = ({ event, institutes, api, onClose, onSaved }: {
  event: (StartupEvent & { meetingLink?: string }) | null; institutes: Institute[]; api: StartupApi; onClose: () => void; onSaved: () => void
}) => {
  const [f, setF] = useState<EventForm>(() => ({
    title: event?.title || '', type: event?.type || 'pitch_day', description: event?.description || '', highlightsText: (event?.highlights || []).join(', '),
    date: dateInput(event?.date), endDate: dateInput(event?.endDate), startTime: event?.startTime || '', endTime: event?.endTime || '',
    mode: event?.mode || 'online', venue: event?.venue || '', meetingLink: event?.meetingLink || '', registrationDeadline: dateInput(event?.registrationDeadline),
    status: event?.status || 'open', requiresIdea: event?.requiresIdea !== false, instituteIds: event?.instituteIds || [],
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof EventForm>(k: K, v: EventForm[K]) => setF(p => ({ ...p, [k]: v }))

  const save = async () => {
    if (!f.title.trim()) { setError('Event title is required'); return }
    if (!f.date) { setError('Event date is required'); return }
    if (f.endDate && f.endDate < f.date) { setError('The end date is before the start date'); return }
    setBusy(true); setError('')
    try {
      const { highlightsText, ...rest } = f
      const body = { ...rest, highlights: highlightsText.split(',').map(s => s.trim()).filter(Boolean), endDate: f.endDate || null, registrationDeadline: f.registrationDeadline || null }
      await api(event ? `/events/${event._id}` : '/events', { method: event ? 'PUT' : 'POST', json: body })
      onSaved()
    } catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} centered size="lg" contentClassName="aui-modal" backdropClassName="aui-backdrop">
      <div className="aui-modal-head">
        <h5 style={{ margin: 0 }}>{event ? 'Edit event' : 'New event'}</h5>
        <button type="button" className="aui-icon-btn" onClick={() => !busy && onClose()} aria-label="Close"><FaTimes size={12} /></button>
      </div>
      <div className="aui-modal-body">
        {error && <div className="aui-alert"><span>{error}</span></div>}
        <div className="scr-form">
          <div className="is-wide"><label className="aui-label">Title</label><input className="aui-input" value={f.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Eklav Startup Pitch Day 2027" /></div>
          <div>
            <label className="aui-label">Type</label>
            <AdminSelect label="Type" value={f.type} onChange={v => set('type', v)} options={Object.entries(EVENT_TYPE).map(([value, label]) => ({ value, label }))} />
          </div>
          <div>
            <label className="aui-label">Mode</label>
            <AdminSelect label="Mode" value={f.mode} onChange={v => set('mode', v)} options={[{ value: 'online', label: 'Online' }, { value: 'offline', label: 'Offline' }, { value: 'hybrid', label: 'Hybrid' }]} />
          </div>
          <div className="is-wide"><label className="aui-label">Description</label><textarea className="aui-input" value={f.description} onChange={e => set('description', e.target.value)} placeholder="What happens, who should join, what they win" /></div>
          <div className="is-wide"><label className="aui-label">Highlights <span className="aui-optional">comma separated, up to 6</span></label><input className="aui-input" value={f.highlightsText} onChange={e => set('highlightsText', e.target.value)} placeholder="Pitch to investors, Seed funding up to ₹5L, Mentorship" /></div>
          <div><label className="aui-label">Date</label><input type="date" className="aui-input" style={{ colorScheme: 'dark' }} value={f.date} onChange={e => set('date', e.target.value)} /></div>
          <div><label className="aui-label">End date <span className="aui-optional">multi-day events</span></label><input type="date" className="aui-input" style={{ colorScheme: 'dark' }} value={f.endDate} onChange={e => set('endDate', e.target.value)} /></div>
          <div><label className="aui-label">Start time</label><input type="time" className="aui-input" style={{ colorScheme: 'dark' }} value={f.startTime} onChange={e => set('startTime', e.target.value)} /></div>
          <div><label className="aui-label">End time</label><input type="time" className="aui-input" style={{ colorScheme: 'dark' }} value={f.endTime} onChange={e => set('endTime', e.target.value)} /></div>
          {f.mode !== 'online' && <div className="is-wide"><label className="aui-label">Venue</label><input className="aui-input" value={f.venue} onChange={e => set('venue', e.target.value)} placeholder="Address or hall" /></div>}
          {f.mode !== 'offline' && <div className="is-wide"><label className="aui-label">Meeting link <span className="aui-optional">optional</span></label><input className="aui-input" value={f.meetingLink} onChange={e => set('meetingLink', e.target.value)} placeholder="https://…" /></div>}
          <div><label className="aui-label">Registration closes <span className="aui-optional">optional</span></label><input type="date" className="aui-input" style={{ colorScheme: 'dark' }} value={f.registrationDeadline} onChange={e => set('registrationDeadline', e.target.value)} /></div>
          <div>
            <label className="aui-label">Registration</label>
            <AdminSelect label="Registration" value={f.status} onChange={v => set('status', v as 'open' | 'closed')} options={[{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }]} />
          </div>
          <div className="is-wide">
            <label className="aui-toggle">
              <input type="checkbox" checked={f.requiresIdea} onChange={e => set('requiresIdea', e.target.checked)} />
              <span className="aui-toggle-track" />
              <span><strong>Students register with a startup idea</strong><small>Turn off for open workshops anyone can join.</small></span>
            </label>
          </div>
          <div className="is-wide"><label className="aui-label">Open to</label><CollegePicker institutes={institutes} value={f.instituteIds} onChange={v => set('instituteIds', v)} /></div>
        </div>
      </div>
      <div className="aui-modal-foot">
        <button type="button" className="aui-btn" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="aui-btn aui-btn-primary" disabled={busy} onClick={save}>{busy ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} {event ? 'Save' : 'Create event'}</button>
      </div>
    </Modal>
  )
}

const RegistrationsModal = ({ event, api, role, onClose, onOpenIdea }: {
  event: StartupEvent; api: StartupApi; role: 'college' | 'eklav'; onClose: () => void; onOpenIdea: (id: string) => void
}) => {
  const [rows, setRows] = useState<Registration[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [saving, setSaving] = useState('')

  useEffect(() => { api<{ data: Registration[] }>(`/events/${event._id}/registrations`).then(j => setRows(j.data)).catch(e => { setError(e.message); setRows([]) }) }, [api, event._id])

  const setStatus = async (r: Registration, status: string) => {
    setSaving(r._id); setError('')
    try {
      await api(`/events/${event._id}/registrations/${r._id}`, { method: 'PUT', json: { status } })
      setRows(list => (list || []).map(x => x._id === r._id ? { ...x, status: status as Registration['status'] } : x))
    } catch (e: any) { setError(e.message) } finally { setSaving('') }
  }

  const list = (rows || []).filter(r => !q || [r.studentName, r.ideaTitle, r.instituteName].some(v => (v || '').toLowerCase().includes(q.toLowerCase())))
  return (
    <Modal show onHide={onClose} centered size="xl" contentClassName="aui-modal" backdropClassName="aui-backdrop">
      <div className="aui-modal-head">
        <div>
          <h5 style={{ margin: 0 }}>{event.title}</h5>
          <span className="aui-hint">{rows ? `${rows.length} registration${rows.length === 1 ? '' : 's'}` : 'Loading…'}{rows?.some(r => r.status === 'shortlisted') ? ` · ${rows.filter(r => r.status === 'shortlisted').length} shortlisted` : ''}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <SearchInput value={q} onChange={setQ} placeholder="Search…" />
          <button type="button" className="aui-icon-btn" onClick={onClose} aria-label="Close"><FaTimes size={12} /></button>
        </div>
      </div>
      <div className="aui-modal-body sc-dark" style={{ maxHeight: 'calc(100vh - 220px)', overflowY: 'auto' }}>
        {error && <div className="aui-alert"><span>{error}</span></div>}
        {!rows ? <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div> : !list.length ? (
          <EmptyState icon={FaUsers} title={rows.length ? 'No one matches' : 'No registrations yet'} text={rows.length ? undefined : 'Students register from Pitch & Events.'} />
        ) : (
          <div className="aui-table-scroll">
            <table className="aui-table scr-table">
              <thead><tr><th>Student</th>{role === 'eklav' && <th>College</th>}<th>Idea</th><th>AI Score</th><th>Registered</th><th style={{ width: 170 }}>Status</th></tr></thead>
              <tbody>
                {list.map((r, idx) => (
                  <tr key={r._id}>
                    <td><div className="scr-title"><b>{r.studentName}</b><small>{r.studentEmail}</small></div></td>
                    {role === 'eklav' && <td><span className="aui-hint">{r.instituteName || '—'}</span></td>}
                    <td>
                      {r.ideaId ? (
                        <div className="scr-title">
                          <b><button type="button" className="aui-btn aui-btn-sm" style={{ padding: 0, border: 0, background: 'none', color: '#eceef0', fontWeight: 700 }} onClick={() => onOpenIdea(r.ideaId)}>{r.ideaTitle}</button></b>
                          <small>{r.domain}{r.stage ? <> · <StageBadge stage={r.stage} running={false} /></> : null}</small>
                        </div>
                      ) : <span className="aui-hint">No idea</span>}
                    </td>
                    <td>{r.aiScore != null ? <><b>{r.aiScore}</b><span className="aui-hint">/100</span></> : <span className="aui-hint">—</span>}</td>
                    <td><span className="aui-hint">{fmtDateTime(r.createdAt)}</span></td>
                    <td>
                      {role === 'eklav' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <AdminSelect label="Status" value={r.status} onChange={v => setStatus(r, v)} openUp={list.length > 3 && idx >= list.length - 2}
                            options={['registered', 'shortlisted', 'winner'].map(s => ({ value: s, label: REG_LABEL[s] }))} />
                          {saving === r._id && <FaSpinner className="aui-spin" />}
                        </div>
                      ) : <span className={`aui-badge ${REG_TONE[r.status]}`}>{REG_LABEL[r.status]}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  )
}

export const EventsPanel = ({ api, role, institutes, onOpenIdea }: { api: StartupApi; role: 'college' | 'eklav'; institutes: Institute[]; onOpenIdea: (id: string) => void }) => {
  const [rows, setRows] = useState<StartupEvent[] | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [when, setWhen] = useState<'upcoming' | 'past' | ''>('upcoming')
  const [editing, setEditing] = useState<StartupEvent | 'new' | null>(null)
  const [regsFor, setRegsFor] = useState<StartupEvent | null>(null)
  const [removing, setRemoving] = useState<StartupEvent | null>(null)
  const [busy, setBusy] = useState(false)

  const load = () => api<{ data: StartupEvent[] }>('/events').then(j => setRows(j.data)).catch(e => { setError(e.message); setRows([]) })
  useEffect(() => { load() }, [api]) // eslint-disable-line react-hooks/exhaustive-deps

  const today = new Date(); today.setHours(0, 0, 0, 0)
  const isPast = (e: StartupEvent) => new Date(e.endDate || e.date).getTime() < today.getTime()
  const list = (rows || []).filter(e => !when || (when === 'past' ? isPast(e) : !isPast(e)))
    .sort((a, b) => (when === 'past' ? -1 : 1) * (new Date(a.date).getTime() - new Date(b.date).getTime()))

  const remove = async () => {
    if (!removing) return
    setBusy(true)
    try { await api(`/events/${removing._id}`, { method: 'DELETE' }); setNotice(`${removing.title} deleted`); setRemoving(null); load() }
    catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }

  const audience = (e: StartupEvent) => !e.instituteIds?.length ? 'All colleges' : e.instituteIds.length === 1
    ? (institutes.find(i => i._id === e.instituteIds[0])?.name || '1 college') : `${e.instituteIds.length} colleges`

  return (
    <div className="aui-card">
      {error && <div className="aui-alert" style={{ margin: 16 }}><span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}
      {notice && <div className="aui-alert aui-alert-success" style={{ margin: 16 }}><FaCheckCircle /> <span>{notice}</span><button type="button" className="aui-alert-close" onClick={() => setNotice('')}><FaTimes size={11} /></button></div>}
      <div className="aui-toolbar">
        <div className="aui-toolbar-title">
          <h3>Pitch &amp; Events</h3>
          <p>{role === 'eklav' ? 'Pitch days, incubation programs and workshops students can register for.' : 'Events open to your students, and who has registered.'}</p>
        </div>
        <div className="aui-toolbar-filters">
          <div className="scr-seg">
            {([['upcoming', 'Upcoming'], ['past', 'Past'], ['', 'All']] as const).map(([v, l]) => (
              <button key={l} type="button" className={when === v ? 'is-active' : ''} onClick={() => setWhen(v)}>{l}</button>
            ))}
          </div>
          {role === 'eklav' && <button type="button" className="aui-btn aui-btn-primary" onClick={() => setEditing('new')}><FaPlus size={11} /> New Event</button>}
        </div>
      </div>
      {!rows ? <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div> : !list.length ? (
        <EmptyState icon={FaCalendarAlt} title={rows.length ? `No ${when} events` : 'No events yet'}
          text={role === 'eklav' ? 'Create a pitch day or program for students to register.' : 'Eklav announces pitch days and programs here.'}
          action={role === 'eklav' && !rows.length ? <button type="button" className="aui-btn aui-btn-primary" onClick={() => setEditing('new')}><FaPlus size={11} /> New Event</button> : undefined} />
      ) : (
        <div className="aui-table-scroll">
          <table className="aui-table scr-table">
            <thead><tr><th>Event</th><th>When</th><th>Where</th>{role === 'eklav' && <th>Open to</th>}<th>Registration</th><th>Registered</th><th style={{ width: role === 'eklav' ? 150 : 110 }} /></tr></thead>
            <tbody>
              {list.map(e => (
                <tr key={e._id}>
                  <td><div className="scr-title"><b title={e.title}>{e.title}</b><small><i>{EVENT_TYPE[e.type] || e.type}</i>{e.requiresIdea ? ' · with idea' : ''}</small></div></td>
                  <td>
                    <div className="scr-title">
                      <b style={{ fontWeight: 600 }}>{fmtDate(e.date)}{e.endDate && dateInput(e.endDate) !== dateInput(e.date) ? ` – ${fmtDate(e.endDate)}` : ''}</b>
                      <small>{[fmtTime(e.startTime), fmtTime(e.endTime)].filter(Boolean).join(' – ') || 'Time TBA'}</small>
                    </div>
                  </td>
                  <td><span className="aui-hint">{e.mode === 'online' ? <><FaGlobe size={10} /> Online</> : <><FaMapMarkerAlt size={10} /> {e.venue || e.mode}</>}</span></td>
                  {role === 'eklav' && <td><span className="aui-hint">{audience(e)}</span></td>}
                  <td>
                    {e.registrationOpen ? <span className="aui-badge aui-badge-green">Open</span> : <span className="aui-badge aui-badge-muted">Closed</span>}
                    {e.registrationOpen && e.registrationDeadline && <div className="aui-hint" style={{ fontSize: '.7rem' }}>till {fmtDate(e.registrationDeadline)}</div>}
                  </td>
                  <td><b>{e.registrations ?? 0}</b></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => setRegsFor(e)}><FaUsers size={11} /> {role === 'eklav' ? 'Entries' : 'View'}</button>
                      {role === 'eklav' && <>
                        <button type="button" className="aui-icon-btn" title="Edit" onClick={() => setEditing(e)}><FaEdit size={12} /></button>
                        <button type="button" className="aui-icon-btn" title="Delete" onClick={() => setRemoving(e)}><FaTrash size={12} /></button>
                      </>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && <EventModal event={editing === 'new' ? null : editing} institutes={institutes} api={api} onClose={() => setEditing(null)}
        onSaved={() => { setNotice(editing === 'new' ? 'Event created' : 'Event saved'); setEditing(null); load() }} />}
      {regsFor && <RegistrationsModal event={regsFor} api={api} role={role} onClose={() => { setRegsFor(null); load() }} onOpenIdea={id => { setRegsFor(null); onOpenIdea(id) }} />}

      <Modal show={!!removing} onHide={() => !busy && setRemoving(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-body">
          <h5>Delete {removing?.title}?</h5>
          <p className="aui-hint" style={{ fontSize: '.82rem' }}>{removing?.registrations ? `Its ${removing.registrations} registration${removing.registrations === 1 ? '' : 's'} are deleted too.` : 'No one has registered yet.'}</p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" disabled={busy} onClick={() => setRemoving(null)}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" disabled={busy} onClick={remove}>{busy ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Delete</button>
        </div>
      </Modal>
    </div>
  )
}
