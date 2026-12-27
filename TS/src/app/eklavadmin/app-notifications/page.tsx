import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Modal } from 'react-bootstrap'
import axios from 'axios'
import {
  FaBell, FaCheckCircle, FaEdit, FaExclamationTriangle, FaGlobe, FaImage, FaMobileAlt, FaPaperPlane, FaRedo, FaSpinner, FaTimes, FaUniversity,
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
  link: string
  image?: string
  button?: string
  college?: string | null
  collegeName: string
  sentByEmail: string
  createdAt: string
}

const EMPTY = { title: '', body: '', link: '', college: '', image: '', button: '' }
type Message = typeof EMPTY
const messageOf = (n: AppNotification): Message => ({
  title: n.title, body: n.body, link: n.link, college: n.college ?? '', image: n.image ?? '', button: n.button ?? '',
})
const fmtTime = (d: string) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

const AppNotificationsPage = () => {
  const { user } = useAuthContext()
  const token = user?.token
  const [form, setForm] = useState(EMPTY)
  const [colleges, setColleges] = useState<SelectOption[]>([])
  const [history, setHistory] = useState<AppNotification[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState({ ...EMPTY, collegeName: '', again: false }) // what the dialog asks about
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [uploading, setUploading] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!token) return
    const headers = { Authorization: `Bearer ${token}` }
    axios.get(url, { headers })
      .then(r => setHistory(r.data.notifications))
      .catch(() => setLoadError('The sent notifications could not be loaded. Refresh the page to try again.'))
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
    setError('')
    setMessage({ ...form, collegeName: colleges.find(c => c.value === form.college)?.label ?? '', again: false })
    setAsking(true)
  }

  const askAgain = (n: AppNotification) => {
    setError('')
    setSentTo('')
    setMessage({ ...messageOf(n), collegeName: n.collegeName, again: true })
    setAsking(true)
  }

  /* Puts a sent message back in the form, to change it and send it as a new one */
  const edit = (n: AppNotification) => {
    set(messageOf(n))
    window.scrollTo({ top: 0, behavior: 'smooth' })
    titleRef.current?.focus({ preventScroll: true })
  }

  const send = async () => {
    setSending(true)
    try {
      const { collegeName: _name, again, ...content } = message
      const r = await axios.post(url, content satisfies Message, { headers: { Authorization: `Bearer ${token}` } })
      setHistory(list => [r.data.notification, ...(list ?? [])])
      setSentTo(audience)
      if (!again) setForm(EMPTY)
    } catch (e) {
      setError((axios.isAxiosError(e) && e.response?.data?.message) || 'We could not confirm that it was sent. Refresh the page and check the list below before you try again.')
    } finally {
      setSending(false)
      setAsking(false)
      window.scrollTo({ top: 0, behavior: 'smooth' }) // the result shows above the form
    }
  }

  return (
    <AdminPage>
      <PageMetaData title="App Notifications" />
      <PageHeader icon={FaBell} title="App Notifications" subtitle="Send a message to the phones of students who have the Eklav app" />

      <div className="an-top">
        <form className="aui-card an-form" onSubmit={ask}>
          {error && <div className="aui-alert"><FaExclamationTriangle /> <span>{error}</span></div>}
          {sentTo && <div className="an-sent" role="status"><FaCheckCircle /> <span>Sent to {sentTo}.</span></div>}

          <div className="aui-field">
            <label className="aui-label" htmlFor="an-title">Title <span className="aui-optional">{form.title.length}/{TITLE_MAX}</span></label>
            <input id="an-title" ref={titleRef} className="aui-input" maxLength={TITLE_MAX} value={form.title} onChange={e => set({ title: e.target.value })} placeholder="e.g. New version of Eklav is ready" />
          </div>
          <div className="aui-field">
            <label className="aui-label" htmlFor="an-body">Message <span className="aui-optional">{form.body.length}/{BODY_MAX}</span></label>
            <textarea id="an-body" className="aui-input an-body" rows={4} maxLength={BODY_MAX} value={form.body} onChange={e => set({ body: e.target.value })} placeholder="e.g. Update now to get AI Interview and Tech Bytes" />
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
          <button type="submit" className="aui-btn aui-btn-primary" disabled={uploading}><FaPaperPlane size={12} /> Send notification</button>
        </form>

        <div className="aui-card an-preview" aria-label="Preview">
          <span className="aui-label"><FaMobileAlt /> How it looks on the phone</span>
          <div className="an-phone">
            <div className="an-note">
              <span className="an-note-icon"><FaBell /></span>
              <div>
                <small>Eklav · now</small>
                <strong>{form.title || 'Title'}</strong>
                <p>{form.body || 'Your message shows here.'}</p>
                {form.image && <img src={form.image} alt="" className="an-note-image" />}
                {form.button.trim() && <span className="an-note-button">{form.button}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="aui-card">
        <div className="an-head">Sent notifications</div>
        {loadError && <div className="aui-alert an-load"><FaExclamationTriangle /> <span>{loadError}</span></div>}
        {!history ? !loadError && <div className="an-loading"><FaSpinner className="aui-spin" /></div>
          : !history.length ? <EmptyState icon={FaBell} title="Nothing sent yet" text="Notifications you send will be listed here." />
            : (
              <div className="aui-table-scroll">
                <table className="aui-table">
                  <thead><tr><th>Notification</th><th>Sent to</th><th>Opens</th><th>Sent by</th><th>Time</th><th className="text-end">Action</th></tr></thead>
                  <tbody>
                    {history.map(n => (
                      <tr key={n._id}>
                        <td className="an-text"><strong>{n.title}</strong><p>{n.body}</p>{n.image && <img src={n.image} alt="" className="an-thumb" />}</td>
                        <td>{n.collegeName ? <><FaUniversity size={11} /> {n.collegeName}</> : <><FaGlobe size={11} /> Everyone</>}</td>
                        <td>{linkLabel(n.link)}{n.button && <small className="an-by">Button: {n.button}</small>}</td>
                        <td>{n.sentByEmail}</td>
                        <td className="text-nowrap">{fmtTime(n.createdAt)}</td>
                        <td className="text-end">
                          <div className="an-actions">
                            <button type="button" className="aui-btn aui-btn-sm" onClick={() => edit(n)} title="Change it and send it as a new notification"><FaEdit size={11} /> Edit</button>
                            <button type="button" className="aui-btn aui-btn-soft aui-btn-sm" onClick={() => askAgain(n)} title="Send the same notification again"><FaRedo size={10} /> Resend</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </div>

      <Modal show={asking} onHide={() => !sending && setAsking(false)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-page">
          <div className="aui-modal-head">
            <span className="aui-heading-icon"><FaPaperPlane /></span>
            <div>
              <h3>{message.again ? 'Resend' : 'Send'} to {audience}?</h3>
              <p>{message.again ? 'They get the same message once more' : 'It reaches their phones at once'}</p>
            </div>
          </div>
          <div className="aui-modal-body an-confirm">
            <strong>{message.title}</strong>
            <p>{message.body}</p>
            <p>Opens: {linkLabel(message.link)}</p>
            <small>A sent notification can’t be changed or taken back.</small>
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={() => setAsking(false)} disabled={sending}>Cancel</button>
            <button type="button" className="aui-btn aui-btn-primary" onClick={send} disabled={sending}>
              {sending ? <><FaSpinner className="aui-spin" style={{ color: '#fff' }} /> Sending…</> : message.again ? 'Resend now' : 'Send now'}
            </button>
          </div>
        </div>
      </Modal>

      <style>{`
        .an-top { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 1.25rem; align-items: start; }
        .aui-card.an-form { overflow: visible; }
        .an-form, .an-preview { padding: 1.25rem; }
        .an-body { height: auto; min-height: 110px; padding-top: 0.65rem; padding-bottom: 0.65rem; line-height: 1.5; resize: vertical; }
        .an-picture { display: flex; align-items: center; gap: 8px; }
        .an-picture label { margin: 0; cursor: pointer; }
        .an-picture label:focus-within { border-color: rgba(255,122,0,0.75); }
        .an-picture input { position: absolute; width: 1px; height: 1px; opacity: 0; }
        .an-note-image { display: block; width: 100%; max-height: 170px; margin-top: 8px; border-radius: 10px; object-fit: cover; }
        .an-note-button { display: inline-block; margin-top: 10px; padding: 0.35rem 0.9rem; border-radius: 99px; background: #e8e8ea; color: #111; font-size: 0.78rem; font-weight: 600; }
        .an-thumb { width: 90px; margin-top: 6px; border-radius: 6px; }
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
