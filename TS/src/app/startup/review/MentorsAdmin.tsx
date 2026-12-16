/* Mentor Connect, reviewer side.
   Eklav admin: the mentor directory (add / edit / hide) and every session request (schedule, link, complete with feedback).
   College: its students' session requests, read only. */
import { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaUserTie, FaPlus, FaEdit, FaTrash, FaTimes, FaSpinner, FaCheckCircle, FaCalendarCheck, FaVideo, FaEye, FaLinkedin, FaStar, FaRegStar,
} from 'react-icons/fa'
import { AdminSelect, EmptyState, SearchInput, TableFooter, initialsOf } from '@/components/admin-ui'
import { type Mentor, type Session, type StartupApi, MENTOR_CATEGORY, fmtDate, fmtDateTime } from '../startupShared'
import './review.css'

export type Institute = { _id: string; name: string }

/* "All colleges" or a picked list */
export const CollegePicker = ({ institutes, value, onChange }: { institutes: Institute[]; value: string[]; onChange: (ids: string[]) => void }) => {
  const [q, setQ] = useState('')
  const all = value.length === 0
  const [picking, setPicking] = useState(!all)
  const list = institutes.filter(i => !q || i.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <div className="scr-seg" style={{ marginBottom: 8 }}>
        <button type="button" className={!picking ? 'is-active' : ''} onClick={() => { setPicking(false); onChange([]) }}>All colleges</button>
        <button type="button" className={picking ? 'is-active' : ''} onClick={() => setPicking(true)}>Selected colleges{value.length ? ` (${value.length})` : ''}</button>
      </div>
      {picking && (
        <>
          <div style={{ marginBottom: 8 }}><SearchInput value={q} onChange={setQ} placeholder="Search colleges…" /></div>
          <div className="scr-pick">
            {list.map(i => (
              <label key={i._id}>
                <input type="checkbox" checked={value.includes(i._id)} onChange={e => onChange(e.target.checked ? [...value, i._id] : value.filter(x => x !== i._id))} />
                {i.name}
              </label>
            ))}
            {!list.length && <p className="aui-hint" style={{ padding: 10, margin: 0 }}>No colleges match.</p>}
          </div>
          {picking && !value.length && <p className="aui-hint" style={{ marginTop: 6 }}>Pick at least one college, or choose All colleges.</p>}
        </>
      )}
    </div>
  )
}

const Avatar = ({ m }: { m: Pick<Mentor, 'name' | 'photoUrl'> }) =>
  m.photoUrl ? <img src={m.photoUrl} alt="" /> : <span className="aui-avatar">{initialsOf(m.name)}</span>

const SESSION_TONE: Record<Session['status'], string> = { requested: 'aui-badge-amber', scheduled: 'aui-badge-blue', completed: 'aui-badge-green', cancelled: 'aui-badge-muted' }
const SESSION_LABEL: Record<Session['status'], string> = { requested: 'Requested', scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled' }

/* ───────── mentor form ───────── */

type MentorForm = Omit<Mentor, '_id' | 'sessions'> & { expertiseText: string }
const blankMentor: MentorForm = {
  name: '', category: 'expert', title: '', organization: '', expertise: [], expertiseText: '', bio: '', photoUrl: '', linkedinUrl: '',
  availability: '', email: '', active: true, instituteIds: [],
}

const MentorModal = ({ mentor, institutes, api, onClose, onSaved }: {
  mentor: Mentor | null; institutes: Institute[]; api: StartupApi; onClose: () => void; onSaved: (m: Mentor) => void
}) => {
  const [f, setF] = useState<MentorForm>(() => mentor ? { ...blankMentor, ...mentor, expertiseText: (mentor.expertise || []).join(', ') } : blankMentor)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof MentorForm>(k: K, v: MentorForm[K]) => setF(p => ({ ...p, [k]: v }))

  const save = async () => {
    if (!f.name.trim()) { setError('Mentor name is required'); return }
    setBusy(true); setError('')
    try {
      const { expertiseText, ...rest } = f
      const body = { ...rest, expertise: expertiseText.split(',').map(s => s.trim()).filter(Boolean) }
      const j = await api<{ data: Mentor }>(mentor ? `/mentors/${mentor._id}` : '/mentors', { method: mentor ? 'PUT' : 'POST', json: body })
      onSaved(j.data)
    } catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} centered size="lg" contentClassName="aui-modal" backdropClassName="aui-backdrop">
      <div className="aui-modal-head">
        <h5 style={{ margin: 0 }}>{mentor ? 'Edit mentor' : 'Add mentor'}</h5>
        <button type="button" className="aui-icon-btn" onClick={() => !busy && onClose()} aria-label="Close"><FaTimes size={12} /></button>
      </div>
      <div className="aui-modal-body">
        {error && <div className="aui-alert"><span>{error}</span></div>}
        <div className="scr-form">
          <div><label className="aui-label">Name</label><input className="aui-input" value={f.name} onChange={e => set('name', e.target.value)} placeholder="Full name" /></div>
          <div>
            <label className="aui-label">Category</label>
            <AdminSelect label="Category" value={f.category} onChange={v => set('category', v as Mentor['category'])}
              options={Object.entries(MENTOR_CATEGORY).map(([value, label]) => ({ value, label }))} />
          </div>
          <div><label className="aui-label">Title</label><input className="aui-input" value={f.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Product Head" /></div>
          <div><label className="aui-label">Organization</label><input className="aui-input" value={f.organization} onChange={e => set('organization', e.target.value)} placeholder="Company / fund" /></div>
          <div className="is-wide"><label className="aui-label">Expertise <span className="aui-optional">comma separated, up to 8</span></label><input className="aui-input" value={f.expertiseText} onChange={e => set('expertiseText', e.target.value)} placeholder="AI/ML, Product, Fundraising" /></div>
          <div><label className="aui-label">Email <span className="aui-optional">not shown to students</span></label><input className="aui-input" type="email" value={f.email || ''} onChange={e => set('email', e.target.value)} /></div>
          <div><label className="aui-label">Availability</label><input className="aui-input" value={f.availability} onChange={e => set('availability', e.target.value)} placeholder="e.g. Weekends, 6–8 PM" /></div>
          <div><label className="aui-label">Photo URL <span className="aui-optional">optional</span></label><input className="aui-input" value={f.photoUrl} onChange={e => set('photoUrl', e.target.value)} placeholder="https://…" /></div>
          <div><label className="aui-label">LinkedIn <span className="aui-optional">optional</span></label><input className="aui-input" value={f.linkedinUrl} onChange={e => set('linkedinUrl', e.target.value)} placeholder="https://linkedin.com/in/…" /></div>
          <div className="is-wide"><label className="aui-label">About</label><textarea className="aui-input" value={f.bio} onChange={e => set('bio', e.target.value)} placeholder="A short introduction students will read" /></div>
          <div className="is-wide"><label className="aui-label">Available to</label><CollegePicker institutes={institutes} value={f.instituteIds || []} onChange={v => set('instituteIds', v)} /></div>
          <div className="is-wide">
            <label className="aui-toggle">
              <input type="checkbox" checked={f.active !== false} onChange={e => set('active', e.target.checked)} />
              <span className="aui-toggle-track" />
              <span><strong>Visible to students</strong><small>Hidden mentors keep their past sessions.</small></span>
            </label>
          </div>
        </div>
      </div>
      <div className="aui-modal-foot">
        <button type="button" className="aui-btn" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="aui-btn aui-btn-primary" disabled={busy} onClick={save}>{busy ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} {mentor ? 'Save' : 'Add mentor'}</button>
      </div>
    </Modal>
  )
}

/* ───────── session dialog ───────── */

const toLocalInput = (d?: string | null) => {
  if (!d) return ''
  const x = new Date(d)
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

const SessionModal = ({ session, api, readOnly, onClose, onSaved }: {
  session: Session; api: StartupApi; readOnly: boolean; onClose: () => void; onSaved: (s: Session) => void
}) => {
  const [status, setStatus] = useState(session.status)
  const [at, setAt] = useState(toLocalInput(session.scheduledAt || session.preferredDate))
  const [link, setLink] = useState(session.meetingLink || '')
  const [adminNote, setAdminNote] = useState(session.adminNote || '')
  const [feedback, setFeedback] = useState(session.mentorFeedback || '')
  const [rating, setRating] = useState(session.rating || 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    if (status === 'scheduled' && !at) { setError('Pick the session date and time'); return }
    setBusy(true); setError('')
    try {
      const j = await api<{ data: Session }>(`/sessions/${session._id}`, {
        method: 'PUT',
        json: { status, scheduledAt: at ? new Date(at).toISOString() : undefined, meetingLink: link, adminNote, mentorFeedback: feedback, rating: rating || null },
      })
      onSaved(j.data)
    } catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} centered size="lg" contentClassName="aui-modal" backdropClassName="aui-backdrop">
      <div className="aui-modal-head">
        <h5 style={{ margin: 0 }}>Session with {session.mentorName}</h5>
        <button type="button" className="aui-icon-btn" onClick={() => !busy && onClose()} aria-label="Close"><FaTimes size={12} /></button>
      </div>
      <div className="aui-modal-body">
        {error && <div className="aui-alert"><span>{error}</span></div>}
        <dl className="scr-kv">
          <dt>Student</dt><dd>{session.studentName}{session.studentEmail ? ` · ${session.studentEmail}` : ''}</dd>
          {session.instituteName && <><dt>College</dt><dd>{session.instituteName}</dd></>}
          <dt>Idea</dt><dd>{session.ideaTitle || '—'}</dd>
          <dt>Topic</dt><dd>{session.topic}</dd>
          {session.message && <><dt>Message</dt><dd>{session.message}</dd></>}
          <dt>Preferred date</dt><dd>{fmtDate(session.preferredDate) || 'Any'}</dd>
          <dt>Requested</dt><dd>{fmtDateTime(session.createdAt)}</dd>
          {readOnly && <>
            <dt>Status</dt><dd><span className={`aui-badge ${SESSION_TONE[session.status]}`}>{SESSION_LABEL[session.status]}</span></dd>
            {session.scheduledAt && <><dt>Scheduled</dt><dd>{fmtDateTime(session.scheduledAt)}</dd></>}
            {session.meetingLink && <><dt>Meeting link</dt><dd><a href={session.meetingLink} target="_blank" rel="noreferrer">{session.meetingLink}</a></dd></>}
            {session.mentorFeedback && <><dt>Mentor feedback</dt><dd>{session.mentorFeedback}{session.rating ? ` (${session.rating}/5)` : ''}</dd></>}
          </>}
        </dl>
        {!readOnly && (
          <div className="scr-form">
            <div>
              <label className="aui-label">Status</label>
              <AdminSelect label="Status" value={status} onChange={v => setStatus(v as Session['status'])}
                options={(Object.keys(SESSION_LABEL) as Session['status'][]).map(s => ({ value: s, label: SESSION_LABEL[s] }))} />
            </div>
            <div><label className="aui-label">Date & time</label><input type="datetime-local" className="aui-input" style={{ colorScheme: 'dark' }} value={at} onChange={e => setAt(e.target.value)} /></div>
            <div className="is-wide"><label className="aui-label">Meeting link</label><input className="aui-input" value={link} onChange={e => setLink(e.target.value)} placeholder="https://meet.google.com/…" /></div>
            <div className="is-wide"><label className="aui-label">Note to the student <span className="aui-optional">optional</span></label><input className="aui-input" value={adminNote} onChange={e => setAdminNote(e.target.value)} placeholder="e.g. Bring your pitch deck" /></div>
            {status === 'completed' && <>
              <div className="is-wide">
                <label className="aui-label">Mentor feedback <span className="aui-optional">shown on the idea’s Mentor Feedback tab</span></label>
                <textarea className="aui-input" value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="What the mentor advised" />
              </div>
              <div>
                <label className="aui-label">Mentor rating</label>
                <div className="scr-stars">
                  {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={n <= rating ? 'is-on' : ''} onClick={() => setRating(n === rating ? 0 : n)}>{n <= rating ? <FaStar size={15} /> : <FaRegStar size={15} />}</button>)}
                </div>
              </div>
            </>}
          </div>
        )}
      </div>
      <div className="aui-modal-foot">
        <button type="button" className="aui-btn" disabled={busy} onClick={onClose}>{readOnly ? 'Close' : 'Cancel'}</button>
        {!readOnly && <button type="button" className="aui-btn aui-btn-primary" disabled={busy} onClick={save}>{busy ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} Save</button>}
      </div>
    </Modal>
  )
}

/* ───────── sessions table ───────── */

export const SessionsPanel = ({ api, role }: { api: StartupApi; role: 'college' | 'eklav' }) => {
  const [rows, setRows] = useState<Session[] | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState<'' | Session['status']>(role === 'eklav' ? 'requested' : '')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Session | null>(null)

  useEffect(() => { api<{ data: Session[] }>('/sessions').then(j => setRows(j.data)).catch(e => { setError(e.message); setRows([]) }) }, [api])
  useEffect(() => { setPage(1) }, [status, q])

  const counts = useMemo(() => {
    const c: Record<string, number> = { '': rows?.length || 0 }
    rows?.forEach(s => { c[s.status] = (c[s.status] || 0) + 1 })
    return c
  }, [rows])
  const list = (rows || []).filter(s => (!status || s.status === status) &&
    (!q || [s.studentName, s.mentorName, s.ideaTitle, s.topic, s.instituteName].some(v => (v || '').toLowerCase().includes(q.toLowerCase()))))
  const pageSize = 10
  const shown = list.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="aui-card">
      <div className="aui-toolbar">
        <div className="aui-toolbar-title">
          <h3>Mentor Sessions</h3>
          <p>{role === 'eklav' ? 'Students request a mentor; schedule the session, share the link and record the mentor’s feedback.' : 'Mentor sessions your students have requested. Eklav schedules them with the mentors.'}</p>
        </div>
        <div className="aui-toolbar-filters"><SearchInput value={q} onChange={setQ} placeholder="Search student, mentor, idea…" /></div>
      </div>
      <div className="scr-stage-tabs">
        {(['', 'requested', 'scheduled', 'completed', 'cancelled'] as const).map(s => (
          <button key={s || 'all'} type="button" className={status === s ? 'is-active' : ''} onClick={() => setStatus(s)}>
            {s ? SESSION_LABEL[s] : 'All'} <span>{counts[s] || 0}</span>
          </button>
        ))}
      </div>
      {error && <div className="aui-alert" style={{ margin: 16 }}><span>{error}</span></div>}
      {!rows ? <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div> : !list.length ? (
        <EmptyState icon={FaCalendarCheck} title="No sessions here" text={rows.length ? 'Try another tab.' : 'Session requests appear here when students book a mentor.'} />
      ) : (
        <>
          <div className="aui-table-scroll">
            <table className="aui-table scr-table">
              <thead><tr><th>Student</th><th>Mentor</th><th>Idea / Topic</th><th>When</th><th>Status</th><th style={{ width: 110 }} /></tr></thead>
              <tbody>
                {shown.map(s => (
                  <tr key={s._id}>
                    <td><div className="scr-title"><b>{s.studentName}</b><small>{role === 'eklav' ? s.instituteName : s.studentEmail}</small></div></td>
                    <td>{s.mentorName}</td>
                    <td><div className="scr-title"><b title={s.topic}>{s.topic}</b><small>{s.ideaTitle || 'No idea linked'}</small></div></td>
                    <td><span className="aui-hint">{s.scheduledAt ? fmtDateTime(s.scheduledAt) : s.preferredDate ? `Prefers ${fmtDate(s.preferredDate)}` : 'Any date'}</span></td>
                    <td>
                      <span className={`aui-badge ${SESSION_TONE[s.status]}`}>{SESSION_LABEL[s.status]}</span>
                      {s.status === 'scheduled' && s.meetingLink && <a className="aui-icon-btn" style={{ marginLeft: 6 }} href={s.meetingLink} target="_blank" rel="noreferrer" title="Meeting link"><FaVideo size={11} /></a>}
                    </td>
                    <td>
                      <button type="button" className={`aui-btn aui-btn-sm ${role === 'eklav' && ['requested', 'scheduled'].includes(s.status) ? 'aui-btn-primary' : 'aui-btn-soft'}`} onClick={() => setOpen(s)}>
                        {role === 'eklav' ? (s.status === 'requested' ? 'Schedule' : 'Manage') : <><FaEye size={11} /> View</>}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TableFooter page={page} pageSize={pageSize} total={list.length} onPageChange={setPage} noun="sessions" />
        </>
      )}
      {open && <SessionModal session={open} api={api} readOnly={role !== 'eklav'} onClose={() => setOpen(null)}
        onSaved={s => { setRows(r => (r || []).map(x => x._id === s._id ? s : x)); setOpen(null) }} />}
    </div>
  )
}

/* ───────── mentor directory (Eklav) ───────── */

export const MentorsPanel = ({ api, institutes }: { api: StartupApi; institutes: Institute[] }) => {
  const [rows, setRows] = useState<Mentor[] | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [editing, setEditing] = useState<Mentor | 'new' | null>(null)
  const [removing, setRemoving] = useState<Mentor | null>(null)
  const [busy, setBusy] = useState(false)

  const load = () => api<{ data: Mentor[] }>('/mentors').then(j => setRows(j.data)).catch(e => { setError(e.message); setRows([]) })
  useEffect(() => { load() }, [api]) // eslint-disable-line react-hooks/exhaustive-deps

  const list = (rows || []).filter(m => (!cat || m.category === cat) &&
    (!q || [m.name, m.organization, m.title, ...(m.expertise || [])].some(v => (v || '').toLowerCase().includes(q.toLowerCase()))))

  const remove = async () => {
    if (!removing) return
    setBusy(true)
    try {
      const j = await api<{ deactivated?: boolean; message?: string }>(`/mentors/${removing._id}`, { method: 'DELETE' })
      setNotice(j.deactivated ? j.message || 'Mentor hidden' : `${removing.name} removed`)
      setRemoving(null); load()
    } catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }

  const audience = (m: Mentor) => !m.instituteIds?.length ? 'All colleges' : m.instituteIds.length === 1
    ? (institutes.find(i => i._id === m.instituteIds![0])?.name || '1 college') : `${m.instituteIds.length} colleges`

  return (
    <div className="aui-card">
      {error && <div className="aui-alert" style={{ margin: 16 }}><span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}
      {notice && <div className="aui-alert aui-alert-success" style={{ margin: 16 }}><FaCheckCircle /> <span>{notice}</span><button type="button" className="aui-alert-close" onClick={() => setNotice('')}><FaTimes size={11} /></button></div>}
      <div className="aui-toolbar">
        <div className="aui-toolbar-title"><h3>Mentors</h3><p>Industry experts, founders and investors students can book from Mentor Connect.</p></div>
        <div className="aui-toolbar-filters">
          <SearchInput value={q} onChange={setQ} placeholder="Search mentors…" />
          <AdminSelect label="Category" prefix="Type:" value={cat} onChange={setCat} options={[{ value: '', label: 'All' }, ...Object.entries(MENTOR_CATEGORY).map(([value, label]) => ({ value, label }))]} />
          <button type="button" className="aui-btn aui-btn-primary" onClick={() => setEditing('new')}><FaPlus size={11} /> Add Mentor</button>
        </div>
      </div>
      {!rows ? <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div> : !list.length ? (
        <EmptyState icon={FaUserTie} title={rows.length ? 'No mentors match' : 'No mentors yet'} text={rows.length ? 'Clear the filters.' : 'Add the first mentor so students can book sessions.'}
          action={rows.length ? undefined : <button type="button" className="aui-btn aui-btn-primary" onClick={() => setEditing('new')}><FaPlus size={11} /> Add Mentor</button>} />
      ) : (
        <div className="aui-table-scroll">
          <table className="aui-table scr-table">
            <thead><tr><th>Mentor</th><th>Category</th><th>Expertise</th><th>Available to</th><th>Sessions</th><th>Status</th><th style={{ width: 90 }} /></tr></thead>
            <tbody>
              {list.map(m => (
                <tr key={m._id}>
                  <td>
                    <div className="scr-mentor">
                      <Avatar m={m} />
                      <div className="scr-title">
                        <b>{m.name} {m.linkedinUrl && <a href={m.linkedinUrl} target="_blank" rel="noreferrer" title="LinkedIn"><FaLinkedin size={11} /></a>}</b>
                        <small>{[m.title, m.organization].filter(Boolean).join(' · ') || '—'}</small>
                      </div>
                    </div>
                  </td>
                  <td><span className="aui-badge aui-badge-purple">{MENTOR_CATEGORY[m.category]}</span></td>
                  <td><div className="scr-chips">{(m.expertise || []).slice(0, 4).map(x => <span key={x} className="aui-badge aui-badge-muted">{x}</span>)}{(m.expertise?.length || 0) > 4 && <span className="aui-hint">+{m.expertise.length - 4}</span>}</div></td>
                  <td><span className="aui-hint">{audience(m)}</span></td>
                  <td>
                    <span className="aui-hint">
                      {m.sessions?.requested ? <><b style={{ color: '#fbbf24' }}>{m.sessions.requested}</b> requested · </> : null}
                      {m.sessions?.scheduled || 0} scheduled · {m.sessions?.completed || 0} done
                    </span>
                  </td>
                  <td>{m.active !== false ? <span className="aui-badge aui-badge-green">Visible</span> : <span className="aui-badge aui-badge-muted">Hidden</span>}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="aui-icon-btn" title="Edit" onClick={() => setEditing(m)}><FaEdit size={12} /></button>
                      <button type="button" className="aui-icon-btn" title="Remove" onClick={() => setRemoving(m)}><FaTrash size={12} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && <MentorModal mentor={editing === 'new' ? null : editing} institutes={institutes} api={api} onClose={() => setEditing(null)}
        onSaved={m => { setNotice(editing === 'new' ? `${m.name} added` : `${m.name} saved`); setEditing(null); load() }} />}

      <Modal show={!!removing} onHide={() => !busy && setRemoving(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-body">
          <h5>Remove {removing?.name}?</h5>
          <p className="aui-hint" style={{ fontSize: '.82rem' }}>If the mentor has sessions, they are hidden from students instead, so the session history stays.</p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" disabled={busy} onClick={() => setRemoving(null)}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" disabled={busy} onClick={remove}>{busy ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Remove</button>
        </div>
      </Modal>
    </div>
  )
}
