/* Supporting documents for a startup idea: pick the type, drop or browse files, see and remove what's attached.
   Used on the Submit Idea wizard (Team & Submit step) and on the idea's Documents tab. */
import { useRef, useState, type DragEvent } from 'react'
import {
  Briefcase, FileText, FileUp, Film, Link2, Loader2, MonitorSmartphone, Paperclip, PlayCircle, Plus, Presentation, UploadCloud, X, type LucideIcon,
} from 'lucide-react'
import { DocList } from '@/app/startup/StartupParts'
import { type Idea, type IdeaDoc, DOC_KIND, uploadIdeaDoc, useStartupApi } from '@/app/startup/startupShared'

const ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.key,.zip,.png,.jpg,.jpeg,.webp,.gif,.mp4,.mov,.webm,.txt,.md'
const MAX_DOCS = 12
const MAX_BYTES = 50 * 1024 * 1024
const KIND_ICON: Record<string, LucideIcon> = {
  pitch_deck: Presentation, business_plan: Briefcase, prototype: MonitorSmartphone, demo_video: Film, report: FileText, other: Paperclip,
}
const MAX_VIDEO_BYTES = 300 * 1024 * 1024
const isVideo = (f: File) => f.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(f.name)

const DocUploader = ({ idea, onChange, canUpload, compact }: {
  idea: Idea
  onChange: (i: Idea) => void
  canUpload: boolean
  /** smaller drop zone (wizard) */
  compact?: boolean
}) => {
  const { api } = useStartupApi()
  const [kind, setKind] = useState('pitch_deck')
  const [busy, setBusy] = useState('')
  const [removing, setRemoving] = useState('')
  const [err, setErr] = useState('')
  const [over, setOver] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const full = idea.documents.length >= MAX_DOCS

  const uploadAll = async (files: File[]) => {
    if (!files.length) return
    setErr('')
    let current = idea
    for (const file of files) {
      if (current.documents.length >= MAX_DOCS) { setErr(`You can attach up to ${MAX_DOCS} documents`); break }
      if (isVideo(file) ? file.size > MAX_VIDEO_BYTES : file.size > MAX_BYTES) {
        setErr(isVideo(file) ? `${file.name} is larger than 300 MB. Upload it to YouTube or Google Drive and add the link instead.` : `${file.name} is larger than 50 MB`)
        continue
      }
      setBusy(file.name)
      try { current = await uploadIdeaDoc(api, idea._id, file, kind); onChange(current) } catch (e: any) { setErr(`${file.name}: ${e.message}`) }
    }
    setBusy('')
    if (input.current) input.current.value = ''
  }

  const [link, setLink] = useState('')
  const [linkName, setLinkName] = useState('')
  const addLink = async () => {
    const v = link.trim()
    if (!v) return
    setErr(''); setBusy('link')
    try {
      const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/documents`, {
        method: 'POST', json: { link: v, name: linkName.trim() || (kind === 'demo_video' ? 'Demo video' : DOC_KIND[kind]), kind },
      })
      onChange(data); setLink(''); setLinkName('')
    } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault(); setOver(false)
    if (canUpload && !busy && !full) uploadAll(Array.from(e.dataTransfer.files || []))
  }

  const remove = async (d: IdeaDoc) => {
    if (!window.confirm(`Remove ${d.name}?`)) return
    setRemoving(d._id)
    try { const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/documents/${d._id}`, { method: 'DELETE' }); onChange(data) } catch (e: any) { setErr(e.message) } finally { setRemoving('') }
  }

  const KindIcon = KIND_ICON[kind] || Paperclip
  const panelOpen = canUpload && (compact || showUpload || idea.documents.length === 0)
  return (
    <div className="ssc-docs">
      {!compact && (
        <div className="ssc-docs-top">
          <div>
            <h4>Project Documents <span>{idea.documents.length} of {MAX_DOCS}</span></h4>
            <p>Pitch deck, business plan, prototype screens, reports and demo videos for reviewers and mentors.</p>
          </div>
          {canUpload && idea.documents.length > 0 && (
            <button type="button" className={`sc-btn${showUpload ? '' : ' is-primary'}`} onClick={() => setShowUpload((v) => !v)}>
              {showUpload ? <><X size={15} /> Close</> : <><Plus size={15} /> Upload Document</>}
            </button>
          )}
        </div>
      )}
      {panelOpen && (
        <div className={`ssc-up${compact ? '' : ' is-panel'}`}>
          <div className="ssc-up-type">
            <span className="ssc-up-step"><b>1</b> Choose the document type</span>
            <div className="ssc-seg" role="radiogroup" aria-label="Document type">
              {Object.entries(DOC_KIND).map(([k, v]) => {
                const I = KIND_ICON[k] || Paperclip
                return (
                  <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>
                    <I size={15} /> <span>{v}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <span className="ssc-up-step"><b>2</b> Upload a file or add a link</span>
          <div className={`ssc-up-grid${compact ? ' is-compact' : ''}`}>
            <div className={`ssc-drop${over ? ' is-over' : ''}${full ? ' is-full' : ''}`}
              onDragOver={(e) => { e.preventDefault(); if (!full) setOver(true) }} onDragLeave={() => setOver(false)} onDrop={onDrop}
              onClick={() => !busy && !full && input.current?.click()} role="button" tabIndex={0} aria-label="Upload files"
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !busy && !full && input.current?.click()}>
              <input ref={input} type="file" hidden multiple accept={ACCEPT} onChange={(e) => uploadAll(Array.from(e.target.files || []))} />
              <span className="ssc-drop-i">{busy && busy !== 'link' ? <Loader2 size={24} className="sc-spin" /> : <UploadCloud size={24} />}</span>
              {busy && busy !== 'link' ? (
                <><b>Uploading {busy}…</b><small>Please keep this page open</small></>
              ) : full ? (
                <><b>{MAX_DOCS} documents attached</b><small>Remove one to add another</small></>
              ) : (
                <>
                  <b>Drag & drop files here</b>
                  <small>or</small>
                  <span className="sc-btn is-sm ssc-drop-btn"><FileUp size={14} /> Browse files</span>
                  <small className="ssc-drop-f">PDF, PPT, Word, Excel, images or ZIP — up to 50 MB<br />Videos (MP4, MOV, WebM) — up to 300 MB</small>
                </>
              )}
              <span className="ssc-drop-as"><KindIcon size={13} /> Saved as {DOC_KIND[kind]}</span>
            </div>

            <div className={`ssc-linkbox${full ? ' is-full' : ''}`}>
              <div className="ssc-linkbox-h">
                <span className="ssc-link-i"><PlayCircle size={18} /></span>
                <div><b>Add a video or file link</b><small>Best for long demo videos</small></div>
              </div>
              <label className="ssc-linkbox-f">
                <span>Title <em>(optional)</em></span>
                <input className="ssc-in" placeholder={kind === 'demo_video' ? 'e.g. Product demo' : `e.g. ${DOC_KIND[kind]}`} value={linkName} maxLength={120} disabled={full} onChange={(e) => setLinkName(e.target.value)} />
              </label>
              <label className="ssc-linkbox-f">
                <span>Link</span>
                <div className="ssc-in-icon">
                  <Link2 size={15} />
                  <input className="ssc-in" placeholder="https://youtu.be/…" value={link} disabled={full} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addLink()} />
                </div>
              </label>
              <button type="button" className="sc-btn is-primary" disabled={!link.trim() || !!busy || full} onClick={addLink}>
                {busy === 'link' ? <Loader2 size={15} className="sc-spin" /> : <Plus size={15} />} Add link</button>
              <small className="ssc-linkbox-s">YouTube · Google Drive · Vimeo · Loom</small>
            </div>
          </div>
          {idea.access === 'member' && <p className="ssc-up-hint">You can remove the files you add. The team lead can remove any file.</p>}
        </div>
      )}
      {!canUpload && (idea.access === 'owner' || idea.access === 'member') && (
        <div className="ssc-docs-note">This idea is {idea.stage === 'launched' ? 'launched' : 'closed'}, so documents can no longer be added.</div>
      )}
      {err && <div className="ssc-err" style={{ marginTop: 12 }}>{err}</div>}
      {(idea.documents.length > 0 || !canUpload) && (
        <div className={compact ? 'ssc-attached' : ''}>
          {compact && canUpload && (
            <div className="ssc-docs-h">
              <b>Attached documents</b>
              <span>{idea.documents.length} of {MAX_DOCS}</span>
            </div>
          )}
          <DocList docs={idea.documents} onRemove={canUpload ? remove : undefined} removing={removing} />
        </div>
      )}
    </div>
  )
}

export default DocUploader
