/* Eklav admin → MVP Resources: guides, templates and videos shown to every team in the Build MVP tab. */
import { useEffect, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { FaBook, FaCheckCircle, FaFilm, FaYoutube, FaFileAlt, FaFileArchive, FaLink, FaPlay, FaPlus, FaSpinner, FaTimes, FaTrash, FaUpload } from 'react-icons/fa'
import { EmptyState } from '@/components/admin-ui'
import { type MvpResource, type StartupApi, fmtSize, putFile, youtubeThumb } from '../startupShared'
import { MVP_TEMPLATES } from '../mvpTemplates'
import './review.css'

const KIND_ICON = { video: FaPlay, pdf: FaFileAlt, zip: FaFileArchive, doc: FaFileAlt, link: FaLink }
const TEMPLATE_FOR: [string, string][] = [
  ['plan', '1. Project Setup — Project Plan'], ['design', '2. UI / Prototype Design'], ['source', '3. Core Development — Source Code'],
  ['report', '4. Testing — Test Report'], ['final_code', '5. Final MVP — Final Code'], ['demo', '5. Final MVP — Demo Video'],
]
const ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.rar,.7z,.mp4,.mov,.webm'

/* Eklav admin → the explainer video students watch from Startup Centre home → "How it works" → Watch video */
const VIDEO_ACCEPT = '.mp4,.webm,.mov'
const ytEmbed = (link: string) => {
  const thumb = youtubeThumb(link)
  const id = thumb.match(/\/vi\/([\w-]+)\//)?.[1]
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : ''
}

/** Eklav admin → Startup Centre header → “How it works” → this popup */
export const HowVideoDialog = ({ api, onClose }: { api: StartupApi; onClose: () => void }) => {
  const [video, setVideo] = useState<MvpResource | null | undefined>(undefined)
  const [editing, setEditing] = useState(false)
  const [link, setLink] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [pct, setPct] = useState<number | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const load = () => api<{ data: MvpResource | null }>('/how-it-works-video').then(j => setVideo(j.data)).catch(e => { setError(e.message); setVideo(null) })
  useEffect(() => { load() }, [api]) // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => { setLink(''); setFile(null); setEditing(false); if (input.current) input.current.value = '' }
  const pick = (f: File | null) => {
    if (f && !/\.(mp4|webm|mov)$/i.test(f.name)) { setError('Upload an MP4, WebM or MOV video'); return }
    if (f && f.size > 300 * 1024 * 1024) { setError('Videos must be smaller than 300 MB — use a YouTube link for longer videos'); return }
    setError(''); setFile(f)
  }
  const save = async () => {
    if (!file && !link.trim()) { setError('Upload a video or paste a YouTube link'); return }
    setBusy('save'); setError('')
    try {
      if (file) {
        setPct(0)
        const { uploadUrl, key } = await api<{ uploadUrl: string; key: string }>('/mvp-resources/upload-url', {
          method: 'POST', json: { fileName: file.name, fileType: file.type || 'video/mp4', size: file.size },
        })
        await putFile(uploadUrl, file, setPct)
        await api('/how-it-works-video', { method: 'PUT', json: { key, fileName: file.name, size: file.size } })
      } else {
        await api('/how-it-works-video', { method: 'PUT', json: { link: link.trim() } })
      }
      setNotice('Video saved — students now see “Watch video” in How it works')
      reset(); load()
    } catch (e: any) { setError(e.message) } finally { setBusy(''); setPct(null) }
  }
  const remove = async () => {
    if (!window.confirm('Remove the How it works video? Students will only see the illustrated steps.')) return
    setBusy('remove')
    try { await api('/how-it-works-video', { method: 'DELETE' }); setNotice('Video removed'); load() }
    catch (e: any) { setError(e.message) } finally { setBusy('') }
  }

  const embed = video?.isLink ? ytEmbed(video.url) : ''
  return (
    <Modal show onHide={() => busy !== 'save' && onClose()} centered size="xl" contentClassName="aui-modal scr-how" backdropClassName="aui-backdrop">
      <div className="aui-modal-head">
        <div>
          <h5 style={{ margin: 0 }}>“How it works” video</h5>
          <p className="scr-how-sub">Students watch this from Startup Centre → How it works → Watch video, next to the 8 illustrated steps.</p>
        </div>
        <button type="button" className="aui-icon-btn" onClick={() => busy !== 'save' && onClose()} aria-label="Close"><FaTimes size={12} /></button>
      </div>
      <div className="aui-modal-body">
      {error && <div className="aui-alert" style={{ marginBottom: 14 }}><span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}
      {notice && <div className="aui-alert aui-alert-success" style={{ marginBottom: 14 }}><FaCheckCircle /> <span>{notice}</span><button type="button" className="aui-alert-close" onClick={() => setNotice('')}><FaTimes size={11} /></button></div>}

      {video === undefined ? <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div> : (
        <div className="scr-how-body">
          {video && !editing && (
            <div className="scr-how-now">
              <div className="scr-how-player">
                {video.isLink
                  ? (embed ? <iframe src={embed} title="How it works video" allowFullScreen /> : <a href={video.url} target="_blank" rel="noreferrer">{video.url}</a>)
                  : <video src={video.url} controls preload="metadata" />}
              </div>
              <div className="scr-how-meta">
                <span className={`scr-res-ic is-video`}>{video.isLink ? <FaYoutube size={13} /> : <FaFilm size={13} />}</span>
                <div><b>{video.isLink ? 'YouTube video' : video.fileName || 'Uploaded video'}</b><small>{video.isLink ? video.url : fmtSize(video.size)} · live for students</small></div>
              </div>
            </div>
          )}

          {(!video || editing) && (
            <div className="scr-how-up">
              <div
                className={`scr-how-drop${drag ? ' is-drag' : ''}${file ? ' has-file' : ''}${link.trim() ? ' is-off' : ''}`}
                role="button" tabIndex={0} aria-label="Upload a video"
                onClick={() => !link.trim() && !busy && input.current?.click()}
                onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && !link.trim() && input.current?.click()}
                onDragOver={e => { e.preventDefault(); if (!link.trim()) setDrag(true) }}
                onDragLeave={() => setDrag(false)}
                onDrop={e => { e.preventDefault(); setDrag(false); if (!link.trim()) pick(e.dataTransfer.files?.[0] || null) }}
              >
                <span className="scr-how-drop-i">{file ? <FaFilm size={20} /> : <FaUpload size={18} />}</span>
                {file ? (
                  <>
                    <b title={file.name}>{file.name}</b>
                    <small>{fmtSize(file.size)} · <u onClick={e => { e.stopPropagation(); setFile(null); if (input.current) input.current.value = '' }}>Remove</u></small>
                  </>
                ) : (
                  <>
                    <b>Drop your video here, or <u>browse</u></b>
                    <small>MP4, WebM or MOV · up to 300 MB</small>
                  </>
                )}
                {pct !== null && <div className="scr-how-prog"><i><b style={{ width: `${pct}%` }} /></i><span>{pct}%</span></div>}
              </div>
              <input ref={input} type="file" hidden accept={VIDEO_ACCEPT} onChange={e => pick(e.target.files?.[0] || null)} />

              <div className="scr-how-side">
                <div className="scr-how-or"><span>or</span></div>
                <label className="scr-how-yt">
                  <span><FaYoutube size={13} /> YouTube link</span>
                  <input className="aui-input" type="url" value={link} disabled={!!file} placeholder="https://youtu.be/…" onChange={e => setLink(e.target.value)} />
                  <small>Unlisted YouTube videos work too — best for videos longer than a few minutes.</small>
                </label>
                <div className="scr-how-acts">
                  {video && <button type="button" className="aui-btn" disabled={!!busy} onClick={reset}>Cancel</button>}
                  <button type="button" className="aui-btn aui-btn-primary" disabled={!!busy || (!file && !link.trim())} onClick={save}>
                    {busy === 'save' ? <><FaSpinner className="aui-spin" /> {pct !== null ? `Uploading ${pct}%` : 'Saving…'}</> : <><FaCheckCircle size={11} /> {video ? 'Save new video' : 'Save video'}</>}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      </div>
      {video && !editing && (
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" disabled={!!busy} onClick={remove}>{busy === 'remove' ? <FaSpinner className="aui-spin" size={11} /> : <FaTrash size={11} />} Remove</button>
          <button type="button" className="aui-btn" disabled={!!busy} onClick={() => { setNotice(''); setEditing(true) }}><FaUpload size={11} /> Replace video</button>
          <button type="button" className="aui-btn aui-btn-primary" onClick={onClose}><FaCheckCircle size={11} /> Done</button>
        </div>
      )}
    </Modal>
  )
}

export const ResourcesPanel = (props: { api: StartupApi }) => <MvpResourcesCard api={props.api} />

const MvpResourcesCard = ({ api }: { api: StartupApi }) => {
  const [rows, setRows] = useState<MvpResource[] | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [templateFor, setTemplateFor] = useState('')
  const [link, setLink] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [pct, setPct] = useState<number | null>(null)
  const [busy, setBusy] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const load = () => api<{ data: MvpResource[] }>('/mvp-resources').then(j => setRows(j.data)).catch(e => { setError(e.message); setRows([]) })
  useEffect(() => { load() }, [api]) // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => { setTitle(''); setNote(''); setTemplateFor(''); setLink(''); setFile(null); setAdding(false); if (input.current) input.current.value = '' }
  const save = async () => {
    if (!title.trim()) { setError('Give the resource a title'); return }
    if (!file && !link.trim()) { setError('Upload a file or add a link'); return }
    setBusy('save'); setError('')
    try {
      if (file) {
        setPct(0)
        const { uploadUrl, key } = await api<{ uploadUrl: string; key: string }>('/mvp-resources/upload-url', {
          method: 'POST', json: { fileName: file.name, fileType: file.type || 'application/octet-stream', size: file.size },
        })
        await putFile(uploadUrl, file, setPct)
        await api('/mvp-resources', { method: 'POST', json: { title: title.trim(), note: note.trim(), templateFor, key, fileName: file.name, size: file.size } })
      } else {
        await api('/mvp-resources', { method: 'POST', json: { title: title.trim(), note: note.trim(), templateFor, link: link.trim() } })
      }
      setNotice(`${title.trim()} added — students see it in the Build MVP tab`)
      reset(); load()
    } catch (e: any) { setError(e.message) } finally { setBusy(''); setPct(null) }
  }
  const remove = async (r: MvpResource) => {
    if (!window.confirm(`Remove “${r.title}”? Students will no longer see it.`)) return
    setBusy(r._id)
    try { await api(`/mvp-resources/${r._id}`, { method: 'DELETE' }); setNotice(`${r.title} removed`); load() }
    catch (e: any) { setError(e.message) } finally { setBusy('') }
  }

  return (
    <div className="aui-card">
      {error && <div className="aui-alert" style={{ margin: 16 }}><span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}
      {notice && <div className="aui-alert aui-alert-success" style={{ margin: 16 }}><FaCheckCircle /> <span>{notice}</span><button type="button" className="aui-alert-close" onClick={() => setNotice('')}><FaTimes size={11} /></button></div>}
      <div className="aui-toolbar">
        <div className="aui-toolbar-title">
          <h3>MVP Guidelines &amp; Resources</h3>
          <p>Guides, templates and videos every team sees while building its MVP.</p>
        </div>
        <div className="aui-toolbar-filters">
          {!adding && <button type="button" className="aui-btn aui-btn-primary" onClick={() => setAdding(true)}><FaPlus size={11} /> Add Resource</button>}
        </div>
      </div>

      {adding && (
        <div className="scr-res-form">
          <label><span>Title *</span><input className="aui-input" value={title} maxLength={160} autoFocus placeholder="How to Build an MVP – Step by Step" onChange={e => setTitle(e.target.value)} /></label>
          <label><span>Label <em>(optional)</em></span><input className="aui-input" value={note} maxLength={40} placeholder="12:40 or PDF – 2.4 MB" onChange={e => setNote(e.target.value)} /></label>
          <label className="scr-res-for"><span>Use as <em>(optional)</em></span>
            <select className="aui-input" value={templateFor} onChange={e => setTemplateFor(e.target.value)}>
              <option value="">General resource — shown in “MVP Guidelines &amp; Resources”</option>
              {TEMPLATE_FOR.map(([k, l]) => <option key={k} value={k}>Official template for {l}</option>)}
            </select>
            {templateFor && <small>Students get this file from “Download” on that stage instead of the built-in {MVP_TEMPLATES[templateFor]?.title} template. It replaces any earlier template for the same stage.</small>}
          </label>
          <div className="scr-res-src">
            <button type="button" className={`scr-res-file${file ? ' has-file' : ''}`} disabled={!!link.trim()} onClick={() => input.current?.click()}>
              <FaUpload /> {file ? <><b>{file.name}</b> <small>{fmtSize(file.size)}</small></> : 'Upload a file (PDF, Word, PPT, ZIP or video · max 300 MB)'}
            </button>
            <span>or</span>
            <input className="aui-input" type="url" value={link} disabled={!!file} placeholder="https://youtube.com/… or any link" onChange={e => setLink(e.target.value)} />
            <input ref={input} type="file" hidden accept={ACCEPT} onChange={e => setFile(e.target.files?.[0] || null)} />
          </div>
          {pct !== null && <div className="scr-res-bar"><i style={{ width: `${pct}%` }} /></div>}
          <div className="scr-res-acts">
            <button type="button" className="aui-btn" disabled={!!busy} onClick={reset}>Cancel</button>
            <button type="button" className="aui-btn aui-btn-primary" disabled={!!busy} onClick={save}>
              {busy === 'save' ? <><FaSpinner className="aui-spin" /> {pct !== null ? `Uploading ${pct}%` : 'Saving…'}</> : <><FaPlus size={11} /> Add</>}
            </button>
          </div>
        </div>
      )}

      {!rows ? <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div> : !rows.length ? (
        <EmptyState icon={FaBook} title="No resources yet" text="Add an MVP guide, a sample project structure or an architecture template for students." />
      ) : (
        <div className="aui-table-scroll">
          <table className="aui-table scr-table">
            <thead><tr><th style={{ width: 44 }}>#</th><th>Resource</th><th>Type</th><th>Shown as</th><th>Label</th><th style={{ width: 120, textAlign: 'right' }}>Action</th></tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const Ic = KIND_ICON[r.kind] || FaFileAlt
                return (
                  <tr key={r._id}>
                    <td className="aui-num">{i + 1}</td>
                    <td><div className="scr-idea"><span className={`scr-res-ic is-${r.kind}`}><Ic size={13} /></span><div className="scr-title"><b title={r.title}>{r.title}</b><small>{r.isLink ? 'Link' : fmtSize(r.size)}</small></div></div></td>
                    <td><span className="aui-hint" style={{ textTransform: 'uppercase' }}>{r.kind}</span></td>
                    <td>{r.templateFor ? <span className="sc-badge t-purple">Template · {TEMPLATE_FOR.find(([k]) => k === r.templateFor)?.[1].replace(/^\d\. /, '') || r.templateFor}</span> : <span className="aui-hint">General</span>}</td>
                    <td><span className="aui-hint">{r.note || '—'}</span></td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <a className="aui-icon-btn" href={r.url} target="_blank" rel="noreferrer" title="Open"><FaLink size={11} /></a>{' '}
                      <button type="button" className="aui-icon-btn" title="Remove" disabled={busy === r._id} onClick={() => remove(r)}>{busy === r._id ? <FaSpinner className="aui-spin" size={11} /> : <FaTrash size={11} />}</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
