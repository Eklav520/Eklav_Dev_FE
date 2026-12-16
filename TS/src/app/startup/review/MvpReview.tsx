/* Reviewer → idea → Build MVP: every milestone's files, and approve / request changes on submitted ones. */
import { useState } from 'react'
import { FaCheck, FaCheckCircle, FaClock, FaDownload, FaEdit, FaExternalLinkAlt, FaEye, FaFileAlt, FaFileArchive, FaFilm, FaLink, FaLock, FaSpinner } from 'react-icons/fa'
import { DocPreview } from '../StartupParts'
import { type Idea, type IdeaDoc, type MvpFile, type MvpStep, MVP_STATUS, fmtDate, fmtSize, previewOf, type StartupApi } from '../startupShared'

const asDoc = (f: MvpFile): IdeaDoc => ({ _id: f._id, kind: 'other', name: f.name, size: f.size, type: f.type, uploadedAt: f.uploadedAt, url: f.url, isLink: f.isLink }) as IdeaDoc
const viewable = (f: MvpFile) => !!previewOf(asDoc(f))
const icon = (f: MvpFile) => (f.isLink ? FaLink : /\.(zip|rar|7z|tar|gz|tgz)$/i.test(f.name) ? FaFileArchive : /\.(mp4|mov|webm)$/i.test(f.name) ? FaFilm : FaFileAlt)

const APPROVE_CHIPS = ['Good work — continue with the next stage.', 'Well structured and clear.', 'Meets the template format.']
const CHANGE_CHIPS = ['Please follow the template format.', 'Add more detail and examples.', 'The file could not be opened — please re-upload.']

const MvpReview = ({ idea, api, onApply }: { idea: Idea; api: StartupApi; onApply: (i: Idea, msg: string) => void }) => {
  const mvp = idea.mvp
  const [view, setView] = useState<IdeaDoc | null>(null)
  if (!mvp) return null
  const waiting = mvp.steps.filter((s) => s.status === 'submitted').length
  const reviewed = mvp.steps.filter((s) => s.status === 'reviewed').length
  return (
    <div className="scr-mvp">
      <div className="scr-mvp-sum">
        <div className="scr-mvp-pct"><b>{mvp.pct}%</b><small>MVP progress</small></div>
        <div className="scr-mvp-meter">
          {mvp.steps.map((s) => <i key={s.key} className={`is-${s.status}`} title={`${s.title}: ${MVP_STATUS[s.status].label}`} />)}
        </div>
        <span>{reviewed} of {mvp.steps.length} reviewed{waiting ? <> · <b className="scr-mvp-wait">{waiting} waiting for you</b></> : ''}</span>
      </div>
      {mvp.steps.map((s, i) => <StepCard key={s.key} idea={idea} step={s} n={i + 1} canReview={mvp.canReview} api={api} onApply={onApply} onView={setView} />)}
      {view && <DocPreview doc={view} onClose={() => setView(null)} />}
    </div>
  )
}
export default MvpReview

const StepCard = ({ idea, step, n, canReview, api, onApply, onView }: {
  idea: Idea; step: MvpStep; n: number; canReview: boolean; api: StartupApi; onApply: (i: Idea, msg: string) => void; onView: (d: IdeaDoc) => void
}) => {
  const [mode, setMode] = useState<'' | 'approve' | 'changes'>('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const st = MVP_STATUS[step.status]
  const files = step.deliverables.filter((d) => d.file)
  const send = async () => {
    if (mode === 'changes' && !note.trim()) { setErr('Tell the team what to change'); return }
    setBusy(true); setErr('')
    try {
      const j = await api<{ data: Idea }>(`/ideas/${idea._id}/mvp/${step.key}/review`, { method: 'POST', json: { decision: mode, note: note.trim() } })
      onApply(j.data, mode === 'changes' ? `Changes requested on ${step.title}` : `${step.title} marked as reviewed`)
      setMode(''); setNote('')
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className={`scr-ms is-${step.status}`}>
      <div className="scr-ms-h">
        <span className="scr-ms-n">{step.status === 'reviewed' ? <FaCheck size={12} /> : step.status === 'locked' ? <FaLock size={11} /> : n}</span>
        <div className="scr-ms-t">
          <b>{step.title}</b>
          <small>{step.description}</small>
        </div>
        <span className={`sc-badge t-${st.tone}`}>{step.status === 'submitted' && <FaClock size={10} />}{st.label}</span>
      </div>

      {files.length > 0 ? (
        <div className="scr-ms-files">
          {step.deliverables.map((d) => {
            const f = d.file
            if (!f) return <div key={d.key} className="scr-ms-file is-missing"><FaFileAlt /><span>{d.label}</span><small>Not uploaded yet</small></div>
            const Ic = icon(f)
            return (
              <div key={d.key} className="scr-ms-file">
                <Ic />
                <span title={f.name}><b>{f.name}</b><small>{d.label}{f.isLink ? ' · link' : ` · ${fmtSize(f.size)}`} · {f.uploadedByName || 'Team'} · {fmtDate(f.uploadedAt)}</small></span>
                {viewable(f) && <button type="button" className="aui-icon-btn" title="View" onClick={() => onView(asDoc(f))}><FaEye size={12} /></button>}
                {f.isLink
                  ? <a className="aui-icon-btn" href={f.url} target="_blank" rel="noreferrer" title="Open link"><FaExternalLinkAlt size={11} /></a>
                  : <a className="aui-icon-btn" href={f.url || undefined} download={f.name} title="Download"><FaDownload size={11} /></a>}
              </div>
            )
          })}
        </div>
      ) : (
        <p className="scr-ms-empty">{step.status === 'locked' ? 'Opens after the previous milestone is submitted.' : 'The team has not uploaded anything yet.'}</p>
      )}

      {step.reviewNote && step.status !== 'submitted' && (
        <div className={`scr-ms-note${step.status === 'changes' ? ' is-amber' : ''}`}>
          <b>{step.reviewedByName || 'Reviewer'}{step.reviewedAt ? ` · ${fmtDate(step.reviewedAt)}` : ''}:</b> {step.reviewNote}
        </div>
      )}

      {canReview && step.status === 'submitted' && (
        mode ? (
          <div className={`scr-ms-review is-${mode}`}>
            <div className="scr-ms-review-h">
              <span>{mode === 'changes' ? <FaEdit /> : <FaCheckCircle />}</span>
              <div>
                <b>{mode === 'changes' ? 'Request changes' : 'Approve'} · {step.title}</b>
                <small>{mode === 'changes'
                  ? 'The team sees this note and uploads a new version. Later stages stay locked until they resubmit.'
                  : 'The stage is marked Reviewed. Your note (optional) appears in the team’s Feedback & Discussion.'}</small>
              </div>
            </div>
            <label className="scr-ms-review-l" htmlFor={`rv-${step.key}`}>{mode === 'changes' ? 'What should the team change?' : 'Note for the team'}{mode === 'changes' && <em> *</em>}</label>
            <textarea id={`rv-${step.key}`} className="scr-ms-ta" rows={4} maxLength={2000} autoFocus value={note} onChange={(e) => { setNote(e.target.value); setErr('') }}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); if (e.key === 'Escape') setMode('') }}
              placeholder={mode === 'changes' ? 'e.g. Add the order-history and canteen dashboard screens, and include the database design.' : 'e.g. Clear plan and module list — good choice of stack. Continue with the next stage.'} />
            <div className="scr-ms-chips">
              {(mode === 'changes' ? CHANGE_CHIPS : APPROVE_CHIPS).map((c) => (
                <button key={c} type="button" onClick={() => setNote((n) => (n.trim() ? `${n.trim()} ${c}` : c))}>+ {c}</button>
              ))}
            </div>
            <div className="scr-ms-review-f">
              {err ? <span className="scr-ms-err">{err}</span> : <small>{note.length} / 2000 · Ctrl + Enter to send</small>}
              <button type="button" className="aui-btn aui-btn-sm" disabled={busy} onClick={() => { setMode(''); setErr(''); setNote('') }}>Cancel</button>
              <button type="button" className={`aui-btn aui-btn-sm ${mode === 'changes' ? 'scr-btn-amber' : 'scr-btn-green'}`} disabled={busy || (mode === 'changes' && !note.trim())} onClick={send}>
                {busy ? <FaSpinner className="aui-spin" /> : mode === 'changes' ? <FaEdit /> : <FaCheckCircle />} {mode === 'changes' ? 'Send changes request' : 'Mark as reviewed'}
              </button>
            </div>
          </div>
        ) : (
          <div className="scr-ms-acts">
            <span className="scr-ms-when">Submitted {fmtDate(step.submittedAt)}</span>
            <button type="button" className="aui-btn aui-btn-sm" onClick={() => setMode('changes')}><FaEdit /> Request changes</button>
            <button type="button" className="aui-btn aui-btn-sm scr-btn-green" onClick={() => setMode('approve')}><FaCheckCircle /> Approve</button>
          </div>
        )
      )}
    </div>
  )
}
