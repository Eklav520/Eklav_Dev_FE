import { useEffect, useRef, useState } from 'react'
import { FaCheck, FaCopy, FaLink, FaWhatsapp } from 'react-icons/fa'
import { examShareLink } from '@/utils/examLink'

const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // the clipboard isn't available on plain http pages: copy through a hidden field instead
    const field = document.createElement('textarea')
    field.value = text
    field.style.cssText = 'position:fixed;opacity:0'
    document.body.appendChild(field)
    field.select()
    let ok = false
    try { ok = document.execCommand('copy') } catch { /* not supported */ }
    field.remove()
    return ok
  }
}

const useCopyLink = (examId: string) => {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number>()
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => setCopied(false), [examId])
  const copy = async () => {
    const link = examShareLink(examId)
    if (!(await copyText(link))) { window.prompt('Copy this exam link:', link); return }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 2000)
  }
  return { copied, copy }
}

/** Copies an exam's student link. `icon` is the small square button used in toolbars. */
export const CopyExamLinkButton = ({ examId, published, icon }: { examId: string; published: boolean; icon?: boolean }) => {
  const { copied, copy } = useCopyLink(examId)
  const title = published ? 'Copy the exam link for students' : 'Publish the exam to share its link'
  if (icon) {
    return (
      <button type="button" className="aui-icon-btn" onClick={copy} disabled={!published} title={copied ? 'Link copied' : title} aria-label={copied ? 'Link copied' : 'Copy exam link'}>
        {copied ? <FaCheck size={12} style={{ color: '#4ade80' }} /> : <FaLink size={12} />}
      </button>
    )
  }
  return (
    <button type="button" className="aui-btn aui-btn-sm" onClick={copy} disabled={!published} title={title}>
      {copied ? <><FaCheck style={{ color: '#4ade80' }} /> Link copied</> : <><FaLink style={{ color: '#ff7a00' }} /> Copy exam link</>}
    </button>
  )
}

/** The link with Copy and WhatsApp, on the publish step. */
export const ExamShareBox = ({ examId, title, published }: { examId: string; title: string; published: boolean }) => {
  const { copied, copy } = useCopyLink(examId)
  const link = examShareLink(examId)
  const message = `${title ? `Exam: ${title}` : 'Your exam'}\nOpen this link and sign in with your Eklav email and password:\n${link}`
  return (
    <div className="afc-share">
      <div className="afc-share-text">
        <strong><FaLink size={11} /> Exam link for students</strong>
        <small>
          {published
            ? 'Students open this link, sign in with their email and password, and go straight to this exam.'
            : 'Publish the exam to get a link you can share with students.'}
        </small>
      </div>
      {published && (
        <div className="afc-share-row">
          <input type="text" readOnly value={link} aria-label="Exam link" onFocus={e => e.target.select()} />
          <button type="button" className="aui-btn aui-btn-primary" onClick={copy}>
            {copied ? <><FaCheck size={11} /> Copied</> : <><FaCopy size={11} /> Copy link</>}
          </button>
          <a className="aui-btn" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
            <FaWhatsapp size={14} style={{ color: '#4ade80' }} /> WhatsApp
          </a>
        </div>
      )}
      <style>{`
        .afc-share { margin: 1rem; padding: 0.85rem 1rem; border: 1px solid #2a2d31; border-radius: 10px; background: #15171a; }
        .afc-share-text strong { display: flex; align-items: center; gap: 7px; color: #e5e7eb; font-size: 0.82rem; font-weight: 650; }
        .afc-share-text strong svg { color: #ff7a00; }
        .afc-share-text small { color: #9da2a8; font-size: 0.74rem; }
        .afc-share-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 0.7rem; }
        .afc-share-row input { flex: 1 1 260px; min-width: 0; height: 36px; padding: 0 0.75rem; border: 1px solid #2c3034; border-radius: 8px; outline: none; background: #0f1113; color: #e6e8ea; font-size: 0.8rem; text-overflow: ellipsis; }
        .afc-share-row input:focus { border-color: rgba(255,122,0,0.6); }
      `}</style>
    </div>
  )
}
