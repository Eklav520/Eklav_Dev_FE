import { useEffect, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import CaseStudyModal, { type CaseStudy } from './CaseStudyModal'
import { BsPlusCircle, BsXLg, BsTrash, BsCloudUpload, BsCameraVideo, BsCheckCircleFill, BsExclamationCircle, BsCodeSlash, BsPencil } from 'react-icons/bs'

interface VideoItem {
  file: File
  previewUrl: string
  description: string
  caseStudy?: CaseStudy
}

const VIDEO_ACCEPT =
  'video/mp4,video/webm,video/ogg,video/quicktime,video/x-msvideo,video/x-matroska,video/x-ms-wmv,video/mpeg,.mp4,.mov,.avi,.mkv,.wmv,.webm,.mpeg,.mpg'

const fmtSize = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`

const AddVideos = ({ onAddVideos }: { onAddVideos: (videos: VideoItem[]) => void }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [videoItems, setVideoItems] = useState<VideoItem[]>([])
  const [bulkDescription, setBulkDescription] = useState('')
  const [drag, setDrag] = useState(false)
  const [caseIdx, setCaseIdx] = useState<number | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  // Preview URLs are revoked when an item is removed or the modal is discarded —
  // not on every edit (that used to break the previews while typing).
  const itemsRef = useRef<VideoItem[]>([])
  itemsRef.current = videoItems
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.previewUrl)), [])

  const addFiles = (list: FileList | File[] | null | undefined) => {
    const files = Array.from(list || []).filter((f) => f.type.startsWith('video/') || /\.(mp4|mov|avi|mkv|wmv|webm|mpeg|mpg|ogg)$/i.test(f.name))
    if (!files.length) return
    setVideoItems((items) => {
      const seen = new Set(items.map((i) => `${i.file.name}:${i.file.size}`))
      const fresh = files
        .filter((f) => !seen.has(`${f.name}:${f.size}`))
        .map((file) => ({ file, previewUrl: URL.createObjectURL(file), description: '', caseStudy: undefined }))
      return [...items, ...fresh]
    })
  }

  const update = (index: number, patch: Partial<VideoItem>) =>
    setVideoItems((items) => items.map((item, i) => (i === index ? { ...item, ...patch } : item)))

  const removeVideoItem = (index: number) =>
    setVideoItems((items) => {
      URL.revokeObjectURL(items[index].previewUrl)
      return items.filter((_, i) => i !== index)
    })

  const handleBulkDescription = () => {
    const text = bulkDescription.trim()
    if (!text) return
    setVideoItems((items) => items.map((item) => ({ ...item, description: item.description.trim() ? item.description : text })))
    setBulkDescription('')
  }

  const close = () => {
    videoItems.forEach((i) => URL.revokeObjectURL(i.previewUrl))
    setVideoItems([])
    setBulkDescription('')
    setIsOpen(false)
  }

  const withDesc = videoItems.filter((v) => v.description.trim()).length
  const missing = videoItems.length - withDesc

  const handleSave = () => {
    if (!videoItems.length || missing > 0) return
    onAddVideos(videoItems)
    setVideoItems([]) // ownership of the files passes to the form; URLs aren't used after this
    setBulkDescription('')
    setIsOpen(false)
  }

  return (
    <>
      <button type="button" className="ccm-open-btn" onClick={() => setIsOpen(true)}>
        <BsPlusCircle /> Add videos
      </button>

      <Modal show={isOpen} onHide={close} fullscreen backdrop="static" keyboard={false} dialogClassName="ccm-full" contentClassName="ccx-modal" backdropClassName="ccm-blur">
        <div className="ccm-head">
          <div>
            <h5>Add lesson videos</h5>
            <p>Pick one or more videos, give each a short description, then add them to the course.</p>
          </div>
          <button type="button" className="ccm-x" onClick={close} aria-label="Close"><BsXLg /></button>
        </div>

        <Modal.Body className="ccm-body">
          <div className="ccm-videos">
            {/* Left: pick files + bulk actions */}
            <div className="ccm-side">
              <input ref={fileRef} type="file" accept={VIDEO_ACCEPT} multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
              <button
                type="button"
                className={`ccm-drop${drag ? ' is-drag' : ''}`}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files) }}
              >
                <BsCloudUpload size={26} />
                <strong>{videoItems.length ? 'Add more videos' : 'Choose videos'}</strong>
                <span>Click or drag files here · MP4, MOV, WebM, MKV…</span>
              </button>

              <label className="ccm-label">Same description for all</label>
              <div className="ccm-inline">
                <input
                  className="form-control"
                  placeholder="e.g. Module 1 — Introduction"
                  value={bulkDescription}
                  onChange={(e) => setBulkDescription(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleBulkDescription() } }}
                />
                <button type="button" className="ccm-btn" onClick={handleBulkDescription} disabled={!bulkDescription.trim() || !videoItems.length}>Apply</button>
              </div>
              <small className="ccm-hint">Fills only the videos that don’t have a description yet.</small>

              <div className="ccm-stats">
                <div><b>{videoItems.length}</b><span>Selected</span></div>
                <div><b>{withDesc}</b><span>Described</span></div>
                <div className={missing ? 'is-warn' : ''}><b>{missing}</b><span>Need description</span></div>
              </div>
            </div>

            {/* Right: the selected videos */}
            <div className="ccm-list">
              {videoItems.length === 0 ? (
                <div className="ccm-empty">
                  <BsCameraVideo size={30} />
                  <strong>No videos selected yet</strong>
                  <span>Choose videos on the left — they’ll show up here so you can preview and describe each one.</span>
                </div>
              ) : (
                videoItems.map((item, index) => (
                  <div key={item.previewUrl} className={`ccm-video${item.description.trim() ? '' : ' is-missing'}`}>
                    <video src={item.previewUrl} controls preload="metadata" />
                    <div className="ccm-video-body">
                      <div className="ccm-video-head">
                        <span className="ccm-video-no">{index + 1}</span>
                        <div className="ccm-video-name">
                          <strong title={item.file.name}>{item.file.name}</strong>
                          <small>{fmtSize(item.file.size)}</small>
                        </div>
                        {item.description.trim()
                          ? <BsCheckCircleFill className="ccm-ok" title="Ready" />
                          : <BsExclamationCircle className="ccm-warn" title="Needs a description" />}
                        <button type="button" className="ccm-icon-btn" onClick={() => removeVideoItem(index)} aria-label={`Remove ${item.file.name}`}><BsTrash /></button>
                      </div>
                      <textarea
                        className="form-control"
                        rows={2}
                        placeholder="What is this lesson about? (required)"
                        value={item.description}
                        onChange={(e) => update(index, { description: e.target.value })}
                      />
                      {item.caseStudy ? (
                        <div className="ccm-case-chip">
                          <BsCodeSlash />
                          <div>
                            <small>Case study</small>
                            <strong title={item.caseStudy.title}>{item.caseStudy.title}</strong>
                          </div>
                          <button type="button" className="ccm-icon-btn" onClick={() => setCaseIdx(index)} aria-label="Edit case study"><BsPencil /></button>
                          <button type="button" className="ccm-icon-btn" onClick={() => update(index, { caseStudy: undefined })} aria-label="Remove case study"><BsTrash /></button>
                        </div>
                      ) : (
                        <button type="button" className="ccm-add-case" onClick={() => setCaseIdx(index)}>
                          <BsCodeSlash /> Add coding case study <span>(optional)</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Modal.Body>

        <div className="ccm-foot">
          <span className={missing ? 'is-warn' : ''}>
            {!videoItems.length ? 'No videos selected' : missing ? `${missing} video${missing > 1 ? 's' : ''} still need a description` : 'All videos are ready to add'}
          </span>
          <button type="button" className="ccm-btn ghost" onClick={close}>Cancel</button>
          <button type="button" className="ccm-btn primary" onClick={handleSave} disabled={!videoItems.length || missing > 0}>
            Add {videoItems.length || ''} video{videoItems.length === 1 ? '' : 's'}
          </button>
        </div>
      </Modal>

      <CaseStudyModal
        show={caseIdx !== null && !!videoItems[caseIdx]}
        videoName={caseIdx !== null ? videoItems[caseIdx]?.file.name || '' : ''}
        value={caseIdx !== null ? videoItems[caseIdx]?.caseStudy : undefined}
        onClose={() => setCaseIdx(null)}
        onSave={(cs) => { if (caseIdx !== null) update(caseIdx, { caseStudy: cs }); setCaseIdx(null) }}
        onRemove={() => { if (caseIdx !== null) update(caseIdx, { caseStudy: undefined }); setCaseIdx(null) }}
      />
    </>
  )
}

export default AddVideos
