/* One startup idea, opened by a reviewer (college admin / faculty / Eklav admin):
   the AI report and the full idea on the left, the decision panel on the right. */
import { useEffect, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaTimes, FaSpinner, FaRobot, FaPlay, FaCheckCircle, FaEdit, FaBan, FaUserTie, FaRocket, FaFlagCheckered,
  FaStar, FaRegStar, FaPaperPlane, FaUndo, FaExclamationTriangle, FaLink, FaFolderOpen,
} from 'react-icons/fa'
import { AiReportView, DocList, FeedbackList, IdeaOverview, Journey, StageBadge, TeamList, Timeline, VerdictBadge } from '../StartupParts'
import { type Idea, type Stage, type StartupApi, STAGE_LABEL, fmtDate, fmtDateTime } from '../startupShared'
import MvpReview from './MvpReview'
import MentorReviewAdmin from './MentorReviewAdmin'
import IncubationAdmin from './IncubationAdmin'
import './review.css'

type Tab = 'ai' | 'overview' | 'team' | 'docs' | 'feedback' | 'mvp' | 'mentor' | 'incubation' | 'progress'
type Action = { stage: Stage; label: string; tone: 'green' | 'amber' | 'blue' | 'purple' | 'red'; icon: typeof FaPlay; needsNote?: boolean; hint: string }

const ACTIONS: Record<string, Action> = {
  under_review: { stage: 'under_review', label: 'Start review', tone: 'blue', icon: FaPlay, hint: 'The student sees that the college is reviewing the idea.' },
  build_mvp: { stage: 'build_mvp', label: 'Approve → Build MVP', tone: 'green', icon: FaCheckCircle, hint: 'Approves the idea. The team starts building the MVP.' },
  changes_requested: { stage: 'changes_requested', label: 'Ask for changes', tone: 'amber', icon: FaEdit, needsNote: true, hint: 'The student edits the idea and submits again. Eklav AI re-evaluates it.' },
  mentor_review: { stage: 'mentor_review', label: 'Move to Mentor Review', tone: 'purple', icon: FaUserTie, hint: 'The MVP is ready for mentors to review.' },
  incubation: { stage: 'incubation', label: 'Select for Incubation', tone: 'green', icon: FaRocket, hint: 'Takes the startup into the Eklav incubation program.' },
  launched: { stage: 'launched', label: 'Mark as Launched', tone: 'green', icon: FaFlagCheckered, hint: 'The startup has launched.' },
  rejected: { stage: 'rejected', label: 'Not selected', tone: 'red', icon: FaBan, needsNote: true, hint: 'Closes the idea. The student sees your reason.' },
  back_build: { stage: 'build_mvp', label: 'Back to Build MVP', tone: 'amber', icon: FaUndo, hint: 'The team keeps building. When you move it to Mentor Review again, a new mentor review starts.' },
  reopen: { stage: 'under_review', label: 'Reopen review', tone: 'blue', icon: FaUndo, hint: 'Puts the idea back under review.' },
}

/* the next steps that make sense from each stage (filtered by what the reviewer may set) */
const NEXT: Record<Stage, string[]> = {
  draft: [],
  submitted: [],
  ai_evaluated: ['under_review', 'build_mvp', 'changes_requested', 'rejected'],
  under_review: ['build_mvp', 'changes_requested', 'rejected'],
  changes_requested: ['under_review', 'rejected'],
  build_mvp: ['mentor_review', 'changes_requested', 'rejected'],
  mentor_review: ['incubation', 'back_build', 'rejected'],
  incubation: ['launched', 'mentor_review'],
  launched: ['incubation'],
  rejected: ['reopen'],
}

const Stars = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => (
  <div className="scr-stars" role="radiogroup" aria-label="Rating">
    {[1, 2, 3, 4, 5].map(n => (
      <button key={n} type="button" className={n <= value ? 'is-on' : ''} onClick={() => onChange(n === value ? 0 : n)} aria-label={`${n} star${n > 1 ? 's' : ''}`}>
        {n <= value ? <FaStar size={14} /> : <FaRegStar size={14} />}
      </button>
    ))}
  </div>
)

const ReviewDialog = ({ id, api, role, stagesAllowed, onClose, onChanged, onAddMentors }: {
  id: string
  api: StartupApi
  role: 'college' | 'eklav'
  stagesAllowed: string[]
  onClose: () => void
  onChanged: (idea: Idea) => void
  /** Eklav admin: close the dialog and open the Mentors section */
  onAddMentors?: () => void
}) => {
  const [idea, setIdea] = useState<Idea | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('ai')
  const [busy, setBusy] = useState('')
  const [pending, setPending] = useState<Action | null>(null)
  const [note, setNote] = useState('')
  const [fbText, setFbText] = useState('')
  const [fbRating, setFbRating] = useState(0)
  const [notice, setNotice] = useState('')

  const load = () => api<{ data: Idea }>(`/ideas/${id}`).then(j => setIdea(j.data)).catch(e => setError(e.message))
  useEffect(() => { load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // follow a running AI evaluation
  useEffect(() => {
    if (!idea?.aiRunning) return
    const t = setInterval(load, 3000)
    return () => clearInterval(t)
  }, [idea?.aiRunning]) // eslint-disable-line react-hooks/exhaustive-deps

  const apply = (next: Idea, msg: string) => { setIdea(next); onChanged(next); setNotice(msg); setError('') }

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setError(''); setNotice('')
    try { await fn() } catch (e: any) { setError(e.message) } finally { setBusy('') }
  }

  const move = (a: Action) => run('stage', async () => {
    if (a.needsNote && !note.trim()) throw new Error(a.stage === 'rejected' ? 'Tell the student why it was not selected' : 'Tell the student what to change')
    const j = await api<{ data: Idea }>(`/ideas/${id}/stage`, { method: 'POST', json: { stage: a.stage, note: note.trim() } })
    apply(j.data, `Moved to ${STAGE_LABEL[a.stage]}`)
    setPending(null); setNote('')
  })

  const evaluate = () => run('ai', async () => {
    const j = await api<{ data: Idea }>(`/ideas/${id}/evaluate`, { method: 'POST' })
    apply(j.data, 'Eklav AI is evaluating the idea again')
    setTab('ai')
  })

  const recommend = (on: boolean) => run('rec', async () => {
    const j = await api<{ data: Idea }>(`/ideas/${id}/recommend`, { method: 'POST', json: { recommended: on } })
    apply(j.data, on ? 'Recommended for Eklav incubation' : 'Recommendation removed')
  })

  const sendFeedback = () => run('fb', async () => {
    if (!fbText.trim()) throw new Error('Write some feedback')
    const j = await api<{ data: Idea }>(`/ideas/${id}/feedback`, { method: 'POST', json: { text: fbText.trim(), rating: fbRating || null } })
    apply(j.data, 'Feedback sent to the team')
    setFbText(''); setFbRating(0); setTab('feedback')
  })

  const actions = idea
    ? NEXT[idea.stage].map(k => ACTIONS[k]).filter(a => a && stagesAllowed.includes(a.stage))
    : []
  const lockedForCollege = role === 'college' && idea && ['incubation', 'launched'].includes(idea.stage)

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: 'ai', label: 'AI Evaluation' },
    { value: 'overview', label: 'Overview' },
    { value: 'team', label: 'Team', count: idea?.team.length },
    { value: 'docs', label: 'Documents', count: idea?.documents.length },
    { value: 'feedback', label: 'Discussion', count: idea?.feedback.length },
    ...(idea?.mvp ? [{ value: 'mvp' as Tab, label: 'Build MVP', count: idea.mvp.steps.filter(s => s.status === 'submitted').length || undefined }] : []),
    ...(idea?.mentorReview ? [{ value: 'mentor' as Tab, label: 'Mentor Review', count: idea.mentorReview.status === 'awaiting' || (idea.mentorReview.canManage && idea.mentorReview.status !== 'completed' && !!idea.mentorReview.prep.readyAt) ? 1 : undefined }] : []),
    ...(idea?.incubation ? [{ value: 'incubation' as Tab, label: 'Incubation', count: idea.incubation.checkins.filter(c => !c.reply).length || undefined }] : []),
    { value: 'progress', label: 'Progress' },
  ]

  return (
    <Modal show onHide={() => !busy && onClose()} fullscreen contentClassName="aui-modal scr-dialog-content" backdropClassName="aui-backdrop" dialogClassName="scr-dialog">
      {!idea ? (
        <div className="aui-modal-body">
          {error ? <div className="aui-alert"><span>{error}</span></div> : <div className="aui-empty"><FaSpinner className="aui-spin" /> Loading the idea…</div>}
          <div style={{ textAlign: 'right' }}><button type="button" className="aui-btn" onClick={onClose}>Close</button></div>
        </div>
      ) : (
        <div className="sc-dark" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1, overflow: 'hidden' }}>
          <div className="scr-rv-head">
            <div style={{ minWidth: 0, flex: '1 1 320px' }}>
              <h4>{idea.title}</h4>
              <p>
                {idea.startupCode || 'No code yet'} · {idea.domain || 'No domain'} · {idea.teamName || idea.studentName}
                {role === 'eklav' && idea.instituteName ? ` · ${idea.instituteName}` : ''}
              </p>
              <div className="scr-rv-badges">
                <StageBadge stage={idea.stage} running={idea.aiRunning} />
                {idea.ai?.verdict && <VerdictBadge verdict={idea.ai.verdict} />}
                {idea.recommended && <span className="sc-badge t-amber"><FaStar size={10} /> Recommended</span>}
              </div>
            </div>
            <div className="scr-rv-facts">
              <div><small>Student</small><b title={idea.studentEmail}>{idea.studentName || '—'}</b></div>
              <div><small>Branch · Year</small><b>{[idea.branch, idea.year].filter(Boolean).join(' · ') || '—'}</b></div>
              <div><small>Submitted</small><b>{fmtDate(idea.submittedAt) || '—'}</b></div>
              <div><small>AI Score</small><b>{idea.ai?.score != null ? `${idea.ai.score} / 100` : '—'}</b></div>
            </div>
            <button type="button" className="aui-icon-btn" onClick={() => !busy && onClose()} aria-label="Close"><FaTimes size={12} /></button>
          </div>

          <div className="scr-rv">
            <div className="scr-rv-main">
              {idea.stage === 'rejected' && idea.rejectReason && <div className="scr-banner is-red"><FaBan style={{ marginTop: 2 }} /><span><b>Not selected:</b> {idea.rejectReason}</span></div>}
              {idea.stage === 'changes_requested' && idea.changesRequested && <div className="scr-banner is-amber"><FaEdit style={{ marginTop: 2 }} /><span><b>Changes asked:</b> {idea.changesRequested}</span></div>}

              <div className="sc-card" style={{ padding: '14px 16px', marginBottom: 14 }}><Journey stage={idea.stage} aiRunning={idea.aiRunning} history={idea.history} compact /></div>

              <nav className="scr-rv-tabs" role="tablist" aria-label="Idea sections">
                {tabs.map(t => (
                  <button key={t.value} type="button" role="tab" aria-selected={tab === t.value} className={tab === t.value ? 'is-active' : ''} onClick={() => setTab(t.value)}>
                    {t.label}
                    {t.count != null && <span>{t.count}</span>}
                  </button>
                ))}
              </nav>

              {tab === 'ai' && <AiReportView idea={idea} onRetry={idea.ai?.score != null ? undefined : evaluate} retrying={busy === 'ai'} retryLabel="Run AI evaluation" />}
              {tab === 'overview' && <IdeaOverview idea={idea} />}
              {tab === 'team' && <TeamList team={idea.team} teamName={idea.teamName} />}
              {tab === 'docs' && <DocList docs={idea.documents} />}
              {tab === 'mvp' && <MvpReview idea={idea} api={api} onApply={apply} />}
              {tab === 'incubation' && <IncubationAdmin idea={idea} api={api} onApply={apply} />}
              {tab === 'mentor' && <MentorReviewAdmin idea={idea} api={api} onApply={apply} onAddMentors={onAddMentors} />}
              {tab === 'feedback' && (
                <FeedbackList items={idea.feedback} viewer="reviewer" hint="the student team and other reviewers see this"
                  emptyText="No feedback yet. Feedback you send and questions from the team appear here."
                  onSend={async (text, tag) => {
                    const j = await api<{ data: Idea }>(`/ideas/${id}/feedback`, { method: 'POST', json: { text, tag } })
                    apply(j.data, 'Feedback sent to the team')
                  }}
                  onReply={async (fid, text) => {
                    const j = await api<{ data: Idea }>(`/ideas/${id}/feedback/${fid}/replies`, { method: 'POST', json: { text } })
                    apply(j.data, 'Reply sent to the team')
                  }} />
              )}
              {tab === 'progress' && (
                <div style={{ display: 'grid', gap: 14 }}>
                  {(idea.mvpUrl || idea.repoUrl || idea.demoUrl) && (
                    <div className="scr-box">
                      <h6><FaLink /> MVP links</h6>
                      <dl className="scr-kv" style={{ margin: 0 }}>
                        {idea.mvpUrl && <><dt>Live MVP</dt><dd><a href={idea.mvpUrl} target="_blank" rel="noreferrer">{idea.mvpUrl}</a></dd></>}
                        {idea.repoUrl && <><dt>Source code</dt><dd><a href={idea.repoUrl} target="_blank" rel="noreferrer">{idea.repoUrl}</a></dd></>}
                        {idea.demoUrl && <><dt>Demo</dt><dd><a href={idea.demoUrl} target="_blank" rel="noreferrer">{idea.demoUrl}</a></dd></>}
                      </dl>
                    </div>
                  )}
                  <div className="scr-box">
                    <h6>Team updates</h6>
                    {idea.updates.length ? (
                      <div className="scr-updates">
                        {[...idea.updates].reverse().map(u => <div key={u._id}><small>{fmtDateTime(u.at)}</small>{u.text}</div>)}
                      </div>
                    ) : <p className="scr-note">The team has not posted any progress updates yet.</p>}
                  </div>
                  <div className="scr-box"><h6>History</h6><Timeline history={idea.history} /></div>
                </div>
              )}
            </div>

            <aside className="scr-rv-side">
              {error && <div className="aui-alert" style={{ margin: 0 }}><span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}
              {notice && <div className="aui-alert aui-alert-success" style={{ margin: 0 }}><FaCheckCircle /> <span>{notice}</span></div>}

              <div className="scr-box">
                <h6>Decision</h6>
                {idea.stage === 'submitted' ? (
                  idea.aiRunning
                    ? <p className="scr-note"><FaSpinner className="aui-spin" /> Eklav AI is evaluating this idea. You can review it once the report is ready.</p>
                    : (
                      <div className="scr-actions">
                        <p className="scr-note"><FaExclamationTriangle style={{ color: '#fbbf24' }} /> The AI evaluation did not finish{idea.ai?.error ? `: ${idea.ai.error}` : ''}.</p>
                        <button type="button" className="aui-btn scr-act-purple" disabled={!!busy} onClick={evaluate}>{busy === 'ai' ? <FaSpinner className="aui-spin" /> : <FaRobot />} Run AI evaluation</button>
                      </div>
                    )
                ) : lockedForCollege ? (
                  <p className="scr-note">This startup is in the Eklav incubation program. Eklav manages it from here; you can still send feedback.</p>
                ) : pending ? (
                  <div className="scr-pending">
                    <b>{pending.label}</b>
                    <p className="scr-note">{pending.hint}</p>
                    <textarea className="scr-textarea" value={note} onChange={e => setNote(e.target.value)} autoFocus
                      placeholder={pending.needsNote ? (pending.stage === 'rejected' ? 'Why was it not selected? (the student sees this)' : 'What should the team change? (the student sees this)') : 'Note to the team (optional)'} />
                    <div className="scr-pending-row">
                      <button type="button" className="aui-btn aui-btn-sm" disabled={!!busy} onClick={() => { setPending(null); setNote('') }}>Cancel</button>
                      <button type="button" className={`aui-btn aui-btn-sm scr-act-${pending.tone}`} disabled={!!busy || (pending.needsNote && !note.trim())} onClick={() => move(pending)}>
                        {busy === 'stage' ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} Confirm
                      </button>
                    </div>
                  </div>
                ) : actions.length ? (
                  <div className="scr-actions">
                    {['ai_evaluated', 'under_review'].includes(idea.stage) && (
                      idea.documents.length ? (
                        <button type="button" className="scr-docs-ready" onClick={() => setTab('docs')}>
                          <FaFolderOpen /> <span><b>{idea.documents.length} document{idea.documents.length === 1 ? '' : 's'} attached</b><small>Pitch deck, videos and files from the team · view before deciding</small></span>
                        </button>
                      ) : <p className="scr-note">The team has not attached any documents.</p>
                    )}
                    {actions.map(a => (
                      <button key={a.label} type="button" className={`aui-btn scr-act-${a.tone}`} disabled={!!busy} onClick={() => { setPending(a); setNote('') }}>
                        <a.icon size={12} /> {a.label}
                      </button>
                    ))}
                    {role === 'college' && idea.stage === 'mentor_review' && <p className="scr-note">Incubation is decided by Eklav. Recommend the idea below to put it forward.</p>}
                  </div>
                ) : <p className="scr-note">No further steps from here.</p>}
              </div>

              {!['draft', 'rejected'].includes(idea.stage) && (
                <div className="scr-box">
                  <h6><FaStar style={{ color: '#fbbf24' }} /> Eklav incubation</h6>
                  <div className="scr-switch">
                    <span>{idea.recommended ? `Recommended${idea.recommendedByName ? ` by ${idea.recommendedByName}` : ''}` : 'Recommend this idea to Eklav'}</span>
                    <label className="aui-toggle" title={idea.recommended ? 'Remove recommendation' : 'Recommend'}>
                      <input type="checkbox" checked={idea.recommended} disabled={busy === 'rec'} onChange={e => recommend(e.target.checked)} />
                      <span className="aui-toggle-track" />
                    </label>
                  </div>
                </div>
              )}

              <div className="scr-box">
                <h6>Feedback to the team</h6>
                <textarea className="scr-textarea" value={fbText} onChange={e => setFbText(e.target.value)} placeholder="Suggestions, questions or encouragement…" />
                <div className="scr-switch" style={{ marginTop: 8 }}>
                  <Stars value={fbRating} onChange={setFbRating} />
                  <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" disabled={!!busy || !fbText.trim()} onClick={sendFeedback}>
                    {busy === 'fb' ? <FaSpinner className="aui-spin" /> : <FaPaperPlane size={11} />} Send
                  </button>
                </div>
              </div>

              {idea.stage !== 'submitted' && !idea.aiRunning && (
                <div className="scr-box">
                  <h6><FaRobot /> Eklav AI</h6>
                  <p className="scr-note" style={{ marginBottom: 8 }}>
                    {idea.ai?.evaluatedAt ? `Last evaluated ${fmtDateTime(idea.ai.evaluatedAt)}` : 'Not evaluated yet'} · {idea.aiRuns || 0} run{idea.aiRuns === 1 ? '' : 's'}
                  </p>
                  <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" disabled={!!busy || lockedForCollege === true} onClick={evaluate}>
                    {busy === 'ai' ? <FaSpinner className="aui-spin" /> : <FaRobot size={11} />} Re-run AI evaluation
                  </button>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default ReviewDialog
