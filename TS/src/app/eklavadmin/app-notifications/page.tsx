import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Modal } from 'react-bootstrap'
import axios from 'axios'
import DOMPurify from 'dompurify'
import ReactQuill from 'react-quill-new'
import 'quill/dist/quill.snow.css'
import {
  FaBell, FaCheckCircle, FaClock, FaEdit, FaExclamationTriangle, FaGlobe, FaImage, FaMobileAlt, FaPaperPlane, FaPause, FaPlay, FaPlus, FaRedo, FaSpinner, FaTimes, FaTrash, FaUniversity,
} from 'react-icons/fa'
import PageMetaData from '@/components/PageMetaData'
import { AdminPage, AdminSelect, EmptyState, PageHeader, type SelectOption } from '@/components/admin-ui'
import { useAuthContext } from '@/context/useAuthContext'

const url = `${import.meta.env.VITE_API_BASE_URL || ''}/admin/app-notifications`
const presignUrl = `${import.meta.env.VITE_API_BASE_URL || ''}/api/institute/presign-image`
const institutesUrl = `${import.meta.env.VITE_API_BASE_URL || ''}/api/institute/institutes`

/* Same limits as the server */
const TITLE_MAX = 80
const BODY_MAX = 400
const BUTTON_MAX = 20
const IMAGE_MAX_MB = 1 // larger ones load too slowly on phones

/* Same values as LINKS on the server */
const LINKS: SelectOption[] = [
  { value: '', label: 'Show the message' },
  { value: 'update', label: 'App update (Play Store)' },
  { value: 'courses', label: 'My Courses' },
  { value: 'techBytes', label: 'Tech Bytes' },
  { value: 'practice', label: 'Aptitude & Exam' },
  { value: 'english', label: 'English Practice' },
  { value: 'aiInterview', label: 'AI Interview' },
  { value: 'groupDiscussion', label: 'Group Discussion' },
  { value: 'materials', label: 'Books & Materials' },
  { value: 'labs', label: 'Virtual Labs' },
  { value: 'jobs', label: 'Jobs & Placements' },
  { value: 'performance', label: 'My Progress' },
]
const linkLabel = (link: string) => LINKS.find(l => l.value === link)?.label ?? link

interface AppNotification {
  _id: string
  title: string
  body: string
  html?: string
  link: string
  image?: string
  button?: string
  college?: string | null
  collegeName: string
  sentByEmail: string
  createdAt: string
  schedule?: string | null // the daily one that sent it
}

/* Sent by the server every day at `time` */
interface Daily extends AppNotification {
  time: string
  active: boolean
  lastSentAt: string | null
  problem: string
}

const WHEN: SelectOption[] = [{ value: '', label: 'Send now' }, { value: 'daily', label: 'Every day, automatically' }]
/* For a daily one; `id` is set while it is being changed */
const NOW = { when: '', time: '09:00', id: '' }
/* What the form is open for */
const FORMS = {
  new: { title: 'Create notification', text: 'Send a message to the phones of students who have the Eklav app' },
  copy: { title: 'Edit and send again', text: 'It goes out as a new notification. The one already sent stays as it is' },
  daily: { title: 'Edit daily notification', text: 'The change is used from the next time it is sent' },
}
const fmtClock = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

/* What the phones can show */
const EDITOR = {
  modules: { toolbar: [['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['link'], ['clean']] },
  formats: ['bold', 'italic', 'underline', 'list', 'link'],
}

/* `body` is the plain text of `html` */
const EMPTY = { title: '', body: '', html: '', link: '', college: '', image: '', button: '' }
type Message = typeof EMPTY
const asHtml = (text: string) =>
  text.split('\n').map(line => `<p>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`).join('')
const messageOf = (n: AppNotification): Message => ({
  title: n.title, body: n.body, html: n.html || asHtml(n.body), link: n.link, college: n.college ?? '', image: n.image ?? '', button: n.button ?? '',
})
const fmtTime = (d: string) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

const Formatted = ({ html }: { html: string }) => (
  <div className="an-rich" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />
)

const AppNotificationsPage = () => {
  const { user } = useAuthContext()
  const token = user?.token
  const [form, setForm] = useState(EMPTY)
  const [formOpen, setFormOpen] = useState(false)
  const [formKind, setFormKind] = useState<keyof typeof FORMS>('new')
  const [colleges, setColleges] = useState<SelectOption[]>([])
  const [plan, setPlan] = useState(NOW)
  const [daily, setDaily] = useState<Daily[]>([])
  const [dailyLoaded, setDailyLoaded] = useState(false)
  const [dailyError, setDailyError] = useState('')
  const [history, setHistory] = useState<AppNotification[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState({ ...EMPTY, ...NOW, collegeName: '', again: false }) // what the dialog asks about
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('') // what was done, in words
  const [uploading, setUploading] = useState(false)
  const [removing, setRemoving] = useState<AppNotification | Daily | null>(null) // what the delete dialog asks about
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!token) return
    const headers = { Authorization: `Bearer ${token}` }
    axios.get(url, { headers })
      .then(r => setHistory(r.data.notifications))
      .catch(() => setLoadError('The sent notifications could not be loaded. Refresh the page to try again.'))
    axios.get(`${url}/daily`, { headers })
      .then(r => { setDaily(r.data.daily); setDailyLoaded(true) })
      .catch(() => setLoadError('The daily notifications could not be loaded. Refresh the page to try again.'))
    axios.get(institutesUrl, { headers })
      .then(r => setColleges(r.data.institutes
        .map((c: { _id: string; name: string }) => ({ value: c._id, label: c.name }))
        .sort((a: SelectOption, b: SelectOption) => a.label.localeCompare(b.label))))
      .catch(() => setLoadError('The colleges could not be loaded. Refresh the page to send to one college.'))
  }, [token])

  const set = (change: Partial<typeof EMPTY>) => { setForm(f => ({ ...f, ...change })); setError(''); setSentTo('') }
  const audience = message.collegeName || 'everyone'

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Choose a JPG, PNG or WebP picture.'); return }
    if (file.size > IMAGE_MAX_MB * 1024 * 1024) { setError(`The picture must be smaller than ${IMAGE_MAX_MB} MB.`); return }
    setError('')
    setUploading(true)
    try {
      const { data } = await axios.post(presignUrl, { fileName: file.name, fileType: file.type, folder: 'notifications' }, { headers: { Authorization: `Bearer ${token}` } })
      const body = new FormData()
      Object.entries(data.fields as Record<string, string>).forEach(([k, v]) => body.append(k, v))
      body.append('file', file)
      await axios.post(data.uploadUrl, body)
      set({ image: data.fileUrl })
    } catch {
      setError('The picture could not be uploaded. Try again.')
    } finally {
      setUploading(false)
    }
  }

  const ask = (e: FormEvent) => {
    e.preventDefault()
    if (!form.title.trim() || !form.body.trim()) { setError('Enter a title and a message.'); return }
    if (form.body.length > BODY_MAX) { setError(`The message is too long. It can have ${BODY_MAX} letters.`); return }
    setError('')
    if (plan.when && !plan.time) { setError('Choose a time.'); return }
    setMessage({ ...form, ...plan, collegeName: colleges.find(c => c.value === form.college)?.label ?? '', again: false })
    setAsking(true)
  }

  const askAgain = (n: AppNotification) => {
    setError('')
    setSentTo('')
    setMessage({ ...messageOf(n), ...NOW, collegeName: n.collegeName, again: true })
    setAsking(true)
  }

  /* A message that was started and closed is still there */
  const create = () => {
    if (formKind !== 'new') { setForm(EMPTY); setPlan(NOW); setFormKind('new') }
    setError('')
    setSentTo('')
    setFormOpen(true)
  }

  const closeForm = () => {
    if (uploading) return
    setFormOpen(false)
    setError('')
  }

  /* Puts a sent message back in the form to send it as a new one, or a daily one to change it */
  const edit = (n: AppNotification | Daily) => {
    set(messageOf(n))
    setPlan('time' in n ? { when: 'daily', time: n.time, id: n._id } : NOW)
    setFormKind('time' in n ? 'daily' : 'copy')
    setFormOpen(true)
  }

  const headers = { Authorization: `Bearer ${token}` }
  const saveDaily = (saved: Daily) => setDaily(list => [...list.filter(d => d._id !== saved._id), saved].sort((a, b) => a.time.localeCompare(b.time)))

  const pause = async (d: Daily) => {
    setDailyError('')
    try {
      const r = await axios.put(`${url}/daily/${d._id}`, { active: !d.active }, { headers })
      saveDaily(r.data.daily)
    } catch {
      setDailyError(`“${d.title}” could not be ${d.active ? 'paused' : 'started'}. Try again.`)
    }
  }

  const remove = async () => {
    if (!removing) return
    setDeleting(true)
    setDeleteError('')
    try {
      const isDaily = 'time' in removing
      await axios.delete(`${url}/${isDaily ? 'daily/' : ''}${removing._id}`, { headers })
      if (isDaily) setDaily(list => list.filter(d => d._id !== removing._id))
      else setHistory(list => (list ?? []).filter(n => n._id !== removing._id))
      setRemoving(null)
    } catch {
      setDeleteError('It could not be deleted. Try again.')
    } finally {
      setDeleting(false)
    }
  }

  const send = async () => {
    setSending(true)
    try {
      const { collegeName: _name, again, when, time, id, ...content } = message
      if (when) {
        const body = { ...content satisfies Message, time }
        const r = id ? await axios.put(`${url}/daily/${id}`, body, { headers }) : await axios.post(`${url}/daily`, body, { headers })
        saveDaily(r.data.daily)
        setSentTo(r.data.daily.active ? `Saved. It goes to ${audience} every day at ${fmtClock(time)}.` : 'Saved. It is paused, so press Start when it should be sent.')
      } else {
        const r = await axios.post(url, content satisfies Message, { headers })
        setHistory(list => [r.data.notification, ...(list ?? [])])
        setSentTo(`Sent to ${audience}.`)
      }
      if (!again) { setForm(EMPTY); setPlan(NOW); setFormOpen(false) }
    } catch (e) {
      setError((axios.isAxiosError(e) && e.response?.data?.message) || (message.when ? 'It could not be saved. Refresh the page and try again.' : '') || 'We could not confirm that it was sent. Refresh the page and check the list below before you try again.')
    } finally {
      setSending(false)
      setAsking(false)
      window.scrollTo({ top: 0, behavior: 'smooth' }) // the result shows above the lists
    }
  }

  return (
    <AdminPage>
      <PageMetaData title="App Notifications" />
      <PageHeader icon={FaBell} title="App Notifications" subtitle="Messages sent to the phones of students who have the Eklav app"
        actions={<button type="button" className="aui-btn aui-btn-primary" onClick={create}><FaPlus size={11} /> Create Notify</button>} />

      {!formOpen && error && <div className="aui-alert"><FaExclamationTriangle /> <span>{error}</span></div>}
      {sentTo && <div className="an-sent" role="status"><FaCheckCircle /> <span>{sentTo}</span></div>}

      {(dailyLoaded || daily.length > 0) && (
        <div className="aui-card">
          <div className="an-head">Daily notifications <small>Sent automatically every day at the time you set</small></div>
          {dailyError && <div className="aui-alert an-load"><FaExclamationTriangle /> <span>{dailyError}</span></div>}
          {!daily.length ? <EmptyState icon={FaClock} title="No daily notifications" text="Press Create Notify and set “When to send” to “Every day, automatically”." /> : (
            <div className="aui-table-scroll">
              <table className="aui-table">
                <thead><tr><th>Notification</th><th>Sent to</th><th>Time</th><th>Status</th><th className="text-end">Action</th></tr></thead>
                <tbody>
                  {daily.map(d => (
                    <tr key={d._id}>
                      <td className="an-text"><strong>{d.title}</strong>{d.html ? <Formatted html={d.html} /> : <p>{d.body}</p>}</td>
                      <td>{d.collegeName ? <><FaUniversity size={11} /> {d.collegeName}</> : <><FaGlobe size={11} /> Everyone</>}</td>
                      <td className="text-nowrap">Every day, {fmtClock(d.time)}</td>
                      <td>
                        <span className={d.active ? 'an-on' : 'an-paused'}>{d.active ? 'On' : 'Paused'}</span>
                        <small className="an-by">{d.lastSentAt ? `Last sent ${fmtTime(d.lastSentAt)}` : 'Not sent yet'}</small>
                        {d.problem && <small className="an-problem">Last time: {d.problem}</small>}
                      </td>
                      <td className="text-end">
                        <div className="an-actions">
                          <button type="button" className="aui-btn aui-btn-sm" onClick={() => edit(d)}><FaEdit size={11} /> Edit</button>
                          <button type="button" className="aui-btn aui-btn-soft aui-btn-sm" onClick={() => pause(d)}>{d.active ? <><FaPause size={10} /> Pause</> : <><FaPlay size={10} /> Start</>}</button>
                          <button type="button" className="aui-btn aui-btn-sm an-delete" onClick={() => { setDeleteError(''); setRemoving(d) }}><FaTrash size={10} /> Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="aui-card">
        <div className="an-head">Sent notifications</div>
        {loadError && <div className="aui-alert an-load"><FaExclamationTriangle /> <span>{loadError}</span></div>}
        {!history ? !loadError && <div className="an-loading"><FaSpinner className="aui-spin" /></div>
          : !history.length ? <EmptyState icon={FaBell} title="Nothing sent yet" text="Press Create Notify to send the first one." />
            : (
              <div className="aui-table-scroll">
                <table className="aui-table">
                  <thead><tr><th>Notification</th><th>Sent to</th><th>Opens</th><th>Sent by</th><th>Time</th><th className="text-end">Action</th></tr></thead>
                  <tbody>
                    {history.map(n => (
                      <tr key={n._id}>
                        <td className="an-text"><strong>{n.title}</strong>{n.html ? <Formatted html={n.html} /> : <p>{n.body}</p>}{n.image && <img src={n.image} alt="" className="an-thumb" />}</td>
                        <td>{n.collegeName ? <><FaUniversity size={11} /> {n.collegeName}</> : <><FaGlobe size={11} /> Everyone</>}</td>
                        <td>{linkLabel(n.link)}{n.button && <small className="an-by">Button: {n.button}</small>}{n.schedule && <small className="an-by">Daily</small>}</td>
                        <td>{n.sentByEmail}</td>
                        <td className="text-nowrap">{fmtTime(n.createdAt)}</td>
                        <td className="text-end">
                          <div className="an-actions">
                            <button type="button" className="aui-btn aui-btn-sm" onClick={() => edit(n)} title="Change it and send it as a new notification"><FaEdit size={11} /> Edit</button>
                            <button type="button" className="aui-btn aui-btn-soft aui-btn-sm" onClick={() => askAgain(n)} title="Send the same notification again"><FaRedo size={10} /> Resend</button>
                            <button type="button" className="aui-btn aui-btn-sm an-delete" onClick={() => { setDeleteError(''); setRemoving(n) }} title="Remove it from this list and from the app"><FaTrash size={10} /> Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </div>

      <Modal show={formOpen} onHide={closeForm} onEntered={() => titleRef.current?.focus()} keyboard={false} fullscreen aria-labelledby="an-form-title" contentClassName="aui-modal an-modal" backdropClassName="aui-backdrop">
        <div className="aui-page an-full">
          <div className="aui-modal-head">
            <span className="aui-heading-icon"><FaBell /></span>
            <div>
              <h3 id="an-form-title">{FORMS[formKind].title}</h3>
              <p>{FORMS[formKind].text}</p>
            </div>
            <button type="button" className="aui-icon-btn" onClick={closeForm} disabled={uploading} aria-label="Close"><FaTimes size={13} /></button>
          </div>
          {error && <div className="aui-alert an-form-error" role="alert"><FaExclamationTriangle /> <span>{error}</span></div>}
          <div className="aui-modal-body">
            <div className="an-top">
              <form id="an-form" className="aui-card an-form" onSubmit={ask}>
                <div className="aui-field">
                  <label className="aui-label" htmlFor="an-title">Title <span className="aui-optional">{form.title.length}/{TITLE_MAX}</span></label>
                  <input id="an-title" ref={titleRef} className="aui-input" maxLength={TITLE_MAX} value={form.title} onChange={e => set({ title: e.target.value })} placeholder="e.g. New version of Eklav is ready" />
                </div>
                <div className="aui-field">
                  <span className="aui-label">Message <span className={`aui-optional ${form.body.length > BODY_MAX ? 'an-over' : ''}`}>{form.body.length}/{BODY_MAX}</span></span>
                  <div className="an-quill">
                    <ReactQuill
                      theme="snow" modules={EDITOR.modules} formats={EDITOR.formats} value={form.html}
                      placeholder="e.g. Update now to get AI Interview and Tech Bytes"
                      onChange={(html, _delta, source, editor) => {
                        const change = { html, body: editor.getText().trim() }
                        if (source === 'user') set(change)
                        else setForm(f => ({ ...f, ...change })) // Edit or a sent message changed the box
                      }}
                    />
                  </div>
                </div>
                <div className="aui-field-row">
                  <div className="aui-field">
                    <span className="aui-label">Send to</span>
                    <AdminSelect label="Send to" value={form.college} options={[{ value: '', label: 'Everyone with the app' }, ...colleges]} onChange={college => set({ college })} />
                  </div>
                  <div className="aui-field">
                    <span className="aui-label">When tapped, open</span>
                    <AdminSelect label="When tapped, open" value={form.link} options={LINKS} onChange={link => set({ link })} />
                  </div>
                </div>
                <div className="aui-field-row">
                  <div className="aui-field">
                    <span className="aui-label">When to send</span>
                    <AdminSelect label="When to send" value={plan.when} options={WHEN} onChange={when => { setPlan({ ...plan, when, id: when ? plan.id : '' }); setError(''); setSentTo('') }} />
                  </div>
                  {plan.when && (
                    <div className="aui-field">
                      <label className="aui-label" htmlFor="an-time">Time <span className="aui-optional">Indian time</span></label>
                      <input id="an-time" type="time" className="aui-input an-time" value={plan.time} onChange={e => { setPlan({ ...plan, time: e.target.value }); setError(''); setSentTo('') }} />
                    </div>
                  )}
                </div>
                <div className="aui-field-row">
                  <div className="aui-field">
                    <span className="aui-label">Picture <span className="aui-optional">Optional, wide, up to {IMAGE_MAX_MB} MB</span></span>
                    <div className="an-picture">
                      <label className="aui-btn">
                        {uploading ? <FaSpinner className="aui-spin" /> : <FaImage size={12} />} {uploading ? 'Uploading…' : form.image ? 'Change picture' : 'Choose picture'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={uploading} />
                      </label>
                      {form.image && <button type="button" className="aui-icon-btn" onClick={() => set({ image: '' })} aria-label="Remove picture"><FaTimes size={12} /></button>}
                    </div>
                  </div>
                  <div className="aui-field">
                    <label className="aui-label" htmlFor="an-button">Button text <span className="aui-optional">Optional</span></label>
                    <input id="an-button" className="aui-input" maxLength={BUTTON_MAX} value={form.button} onChange={e => set({ button: e.target.value })} placeholder="e.g. Update Now" />
                  </div>
                </div>
                <p className="aui-hint">To message only some students, select them in Student List and choose “In-app notification”.</p>
              </form>

              <div className="aui-card an-preview" aria-label="Preview">
                <span className="aui-label"><FaMobileAlt /> How it looks on the phone</span>
                <div className="an-phone">
                  <div className="an-note">
                    <span className="an-note-icon"><FaBell /></span>
                    <div>
                      <small>Eklav · now</small>
                      <strong>{form.title || 'Title'}</strong>
                      {form.body ? <Formatted html={form.html} /> : <p>Your message shows here.</p>}
                      {form.image && <img src={form.image} alt="" className="an-note-image" />}
                      {form.button.trim() && <span className="an-note-button">{form.button}</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={closeForm} disabled={uploading}>Cancel</button>
            <button type="submit" form="an-form" className="aui-btn aui-btn-primary" disabled={uploading}>
              {plan.when ? <><FaClock size={12} /> {plan.id ? 'Save changes' : 'Save daily notification'}</> : <><FaPaperPlane size={12} /> Send notification</>}
            </button>
          </div>
        </div>
      </Modal>

      <Modal show={asking} onHide={() => !sending && setAsking(false)} centered className="an-ask" contentClassName="aui-modal" backdropClassName="aui-backdrop an-ask-backdrop">
        <div className="aui-page">
          <div className="aui-modal-head">
            <span className="aui-heading-icon"><FaPaperPlane /></span>
            <div>
              <h3>{message.when ? `Send every day at ${fmtClock(message.time)}?` : `${message.again ? 'Resend' : 'Send'} to ${audience}?`}</h3>
              <p>{message.when ? `It goes to ${audience} by itself, until you pause or delete it` : message.again ? 'They get the same message once more' : 'It reaches their phones at once'}</p>
            </div>
          </div>
          <div className="aui-modal-body an-confirm">
            <strong>{message.title}</strong>
            <Formatted html={message.html} />
            <p>Opens: {linkLabel(message.link)}</p>
            <small>{message.when && 'If this time has already passed today, the first one goes out tomorrow. '}A sent notification can’t be changed, or taken back from phones that got it.</small>
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={() => setAsking(false)} disabled={sending}>Cancel</button>
            <button type="button" className="aui-btn aui-btn-primary" onClick={send} disabled={sending}>
              {sending ? <><FaSpinner className="aui-spin" style={{ color: '#fff' }} /> {message.when ? 'Saving…' : 'Sending…'}</> : message.when ? 'Save' : message.again ? 'Resend now' : 'Send now'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal show={!!removing} onHide={() => !deleting && setRemoving(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-page">
          <div className="aui-modal-head">
            <span className="aui-heading-icon"><FaTrash /></span>
            <div>
              <h3>Delete this {removing && 'time' in removing ? 'daily ' : ''}notification?</h3>
              <p>This can’t be undone</p>
            </div>
          </div>
          <div className="aui-modal-body an-confirm">
            {deleteError && <div className="aui-alert"><FaExclamationTriangle /> <span>{deleteError}</span></div>}
            <strong>{removing?.title}</strong>
            <p>{removing && 'time' in removing ? 'It will not be sent any more. The one that was sent last stays in “Sent notifications”, where you can delete it too.' : <>It goes away from this list and from the bell in the app and website. A phone that already shows it at the top of the screen keeps it until the student clears it.</>}</p>
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={() => setRemoving(null)} disabled={deleting}>Cancel</button>
            <button type="button" className="aui-btn an-delete" onClick={remove} disabled={deleting}>
              {deleting ? <><FaSpinner className="aui-spin" /> Deleting…</> : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>

      <style>{`
        .an-top { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 1.25rem; align-items: start; max-width: 1400px; margin: 0 auto; }
        .an-modal { border: none !important; border-radius: 0 !important; background: #000 !important; }
        .an-full { display: flex; flex-direction: column; height: 100%; min-height: 0; }
        .an-form-error { margin: 1rem 1.25rem 0; }
        .an-ask { z-index: 1065; }
        .modal-backdrop.an-ask-backdrop { z-index: 1060; }
        .aui-card.an-form { overflow: visible; }
        .an-form, .an-preview { padding: 1.25rem; }
        .an-over { color: #ff6b6b !important; }
        .an-quill { border: 1px solid #34383d; border-radius: 8px; background: #17191c; }
        .an-quill:focus-within { border-color: rgba(255,122,0,0.75); box-shadow: 0 0 0 2px rgba(255,122,0,0.12); }
        .an-quill .ql-toolbar.ql-snow { border: none; border-bottom: 1px solid #2c3034; border-radius: 8px 8px 0 0; background: #111315; }
        .an-quill .ql-container.ql-snow { border: none; color: #e6e8ea; font-family: inherit; font-size: 0.86rem; }
        .an-quill .ql-editor { min-height: 120px; max-height: 280px; overflow-y: auto; line-height: 1.55; }
        .an-quill .ql-editor p { margin: 0; color: inherit; }
        .an-quill .ql-editor a { color: #6ea8ff; }
        .an-quill .ql-editor.ql-blank::before { color: #5b616a; font-style: normal; }
        .an-quill .ql-stroke { stroke: #ccc; }
        .an-quill .ql-fill { fill: #ccc; }
        .an-quill .ql-toolbar button:hover .ql-stroke, .an-quill .ql-toolbar button:focus-visible .ql-stroke, .an-quill .ql-active .ql-stroke { stroke: #ff7a00 !important; }
        .an-quill .ql-toolbar button:hover .ql-fill, .an-quill .ql-toolbar button:focus-visible .ql-fill, .an-quill .ql-active .ql-fill { fill: #ff7a00 !important; }
        .an-quill .ql-tooltip { left: 10px !important; z-index: 5; border: 1px solid #34383d; border-radius: 8px; background: #17191c; color: #e6e8ea; box-shadow: 0 8px 24px rgba(0,0,0,0.5); }
        .an-quill .ql-tooltip input[type=text] { border: 1px solid #34383d; border-radius: 6px; background: #0e1012; color: #fff; }
        .an-quill .ql-tooltip a { color: #ff9a4d; }
        .an-rich { margin-top: 2px; font-size: 0.8rem; overflow-wrap: anywhere; }
        .an-rich p { margin: 0; white-space: normal; }
        .an-rich p, .an-rich li { color: inherit; font-size: inherit; }
        .an-rich p:has(> br:only-child) { display: none; }
        .an-rich.an-rich strong { display: inline; color: inherit; font-size: inherit; font-weight: 700; }
        .an-rich ul, .an-rich ol { margin: 2px 0; padding-left: 1.2rem; }
        .an-rich ul { list-style: disc; }
        .an-rich ol { list-style: decimal; }
        .an-rich li[data-list=bullet] { list-style: disc; }
        .an-rich a { color: #1d4fd7; text-decoration: underline; pointer-events: none; }
        .an-note .an-rich { color: #333; }
        .an-text .an-rich { color: #a6abb0; font-size: 0.78rem; }
        .an-confirm .an-rich { margin: 4px 0 12px; color: #c3c7ca; font-size: inherit; }
        .an-text .an-rich a, .an-confirm .an-rich a { color: #6ea8ff; }
        .aui-btn.an-delete { border-color: rgba(255,90,90,0.4); color: #ff7b7b; }
        .aui-btn.an-delete:hover:not(:disabled) { background: rgba(255,90,90,0.14); color: #ff9a9a; }
        .an-picture { display: flex; align-items: center; gap: 8px; }
        .an-picture label { margin: 0; cursor: pointer; }
        .an-picture label:focus-within { border-color: rgba(255,122,0,0.75); }
        .an-picture input { position: absolute; width: 1px; height: 1px; opacity: 0; }
        .an-note-image { display: block; width: 100%; max-height: 170px; margin-top: 8px; border-radius: 10px; object-fit: cover; }
        .an-note-button { display: inline-block; margin-top: 10px; padding: 0.35rem 0.9rem; border-radius: 99px; background: #e8e8ea; color: #111; font-size: 0.78rem; font-weight: 600; }
        .an-thumb { width: 90px; margin-top: 6px; border-radius: 6px; }
        .an-time { color-scheme: dark; }
        .an-on, .an-paused { display: inline-block; padding: 2px 9px; border-radius: 99px; background: rgba(49,216,102,0.13); color: #45dd75; font-size: 0.72rem; font-weight: 600; }
        .an-paused { background: rgba(244,180,63,0.13); color: #f4b43f; }
        .an-problem { display: block; max-width: 260px; color: #ff7b7b; }
        .an-by { display: block; color: #858a90; }
        .an-form .aui-hint { margin: 0 0 1rem; }
        .an-form .aui-dropdown-menu { max-height: 260px; overflow-y: auto; }
        .an-sent { display: flex; align-items: center; gap: 10px; margin-bottom: 1rem; padding: 0.7rem 0.9rem; border: 1px solid rgba(49,216,102,0.3); border-radius: 10px; background: rgba(49,216,102,0.1); color: #45dd75; font-size: 0.86rem; }
        .an-phone { margin-top: 0.8rem; min-height: 190px; padding: 1.1rem 0.8rem; border: 1px solid #2c3034; border-radius: 18px; background: linear-gradient(160deg, #1b2357, #5a230e); }
        .an-note { display: flex; gap: 10px; padding: 0.75rem; border-radius: 14px; background: #fff; }
        .an-note > div { min-width: 0; }
        .an-note-icon { display: grid; place-items: center; width: 30px; height: 30px; flex: 0 0 30px; border-radius: 50%; background: #e85d00; color: #fff; font-size: 0.8rem; }
        .an-note small { display: block; color: #5b616a; font-size: 0.7rem; }
        .an-note strong { display: block; color: #111; font-size: 0.88rem; overflow-wrap: anywhere; }
        .an-note p { margin: 2px 0 0; color: #333; font-size: 0.8rem; white-space: pre-wrap; overflow-wrap: anywhere; }
        .an-head { padding: 1rem 1.25rem; color: #fff; font-weight: 700; }
        .an-head small { display: block; margin-top: 2px; color: #858a90; font-size: 0.76rem; font-weight: 400; }
        .an-load { margin: 0 1.25rem 1rem; }
        .an-loading { padding: 2rem; text-align: center; }
        .an-text { max-width: 420px; }
        .an-text strong { color: #fff; }
        .an-text p { margin: 2px 0 0; color: #a6abb0; font-size: 0.78rem; white-space: pre-wrap; overflow-wrap: anywhere; }
        .an-actions { display: inline-flex; gap: 6px; }
        .an-confirm strong { color: #fff; overflow-wrap: anywhere; }
        .an-confirm p { margin: 4px 0 12px; color: #c3c7ca; white-space: pre-wrap; overflow-wrap: anywhere; }
        .an-confirm small { color: #f4b43f; }
        @media (max-width: 991.98px) { .an-top { grid-template-columns: minmax(0, 1fr); gap: 0; } }
      `}</style>
    </AdminPage>
  )
}

export default AppNotificationsPage
