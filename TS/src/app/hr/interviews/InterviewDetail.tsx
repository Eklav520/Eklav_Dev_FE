import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FiActivity, FiCalendar, FiCheck, FiCopy, FiDownload, FiGitCommit, FiList, FiMail, FiPhone, FiStar, FiVideo, FiX, FiXCircle } from 'react-icons/fi'
import { Empty, Fact, InfoRow, fileUrl } from '../components/profileParts'
import { formatDate, initials, plural } from '../candidates/types'
import { CATEGORY, dateInput, formatDay, formatTime, interviewStatus, startFor, timeInput, type ScheduleStart, type Timeline } from './types'

const Stars = ({ rating }: { rating: number | null }) => (
  <span className="hri-stars" role="img" aria-label={rating === null ? 'Not rated' : `${rating} out of 5`}>
    {[1, 2, 3, 4, 5].map(n => <FiStar key={n} size={13} className={rating !== null && n <= Math.round(rating) ? 'on' : ''} />)}
  </span>
)

interface Props {
  id: string
  version: number // changes when an interview was saved, to load again
  formOpen: boolean
  baseURL: string
  token: string
  onClose: () => void
  onSchedule: (start: ScheduleStart) => void
  onChanged: () => void
}

const InterviewDetail = ({ id, version, formOpen, baseURL, token, onClose, onSchedule, onChanged }: Props) => {
  const [data, setData] = useState<Timeline | null>(null)
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [asking, setAsking] = useState(false) // whether to really reject
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setFailed(false)
    setAsking(false)
    setData(d => (d?.candidate._id === id ? d : null))
    fetch(`${baseURL}/hr/candidates/${id}/timeline`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(setData)
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [id, version, baseURL, token])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !formOpen) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, formOpen])

  const c = data?.candidate
  const round = data?.currentRound
  const status = round && interviewStatus(round)
  const link = round?.meetingLink?.trim() && (/^https?:\/\//i.test(round.meetingLink.trim()) ? round.meetingLink.trim() : `https://${round.meetingLink.trim()}`)
  const resume = fileUrl(baseURL, c?.resumeUrl)
  const open = c && c.statusCategory !== 'Rejected' && c.statusCategory !== 'Joined'
  const step = data ? data.pipelineSteps.findIndex(s => s.state === 'current') : -1

  const copy = () => navigator.clipboard.writeText(link || '').then(() => {
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }).catch(() => {})

  const setStatus = async (status: 'Rejected' | 'Under Review') => {
    if (!c) return
    setSaving(true)
    setSaveError('')
    try {
      const res = await fetch(`${baseURL}/candidates/${c._id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, isRejected: status === 'Rejected' }),
      })
      if (!res.ok) throw new Error()
      setAsking(false)
      onChanged()
    } catch {
      setSaveError(status === 'Rejected' ? `Could not reject ${c.name}. Try again.` : `Could not undo the rejection of ${c.name}. Try again.`)
    } finally {
      setSaving(false)
    }
  }

  const reschedule = () => {
    if (!c || !round) return
    const at = new Date(round.scheduledAt)
    onSchedule({
      ...startFor(c, round.interviewType),
      interviewId: round._id,
      interviewers: round.interviewers.filter((p): p is { _id: string; name: string } => !!p._id),
      date: dateInput(at),
      time: timeInput(at),
      durationMinutes: String(round.durationMinutes || 30),
      meetingLink: round.meetingLink || '',
    })
  }

  return createPortal(
    <div className="hrc hrc-panel-wrap">
      <div className="hrc-backdrop" onClick={onClose} />
      <div className="hrc-panel hri-panel" role="dialog" aria-modal="true" aria-label={c ? `Interviews of ${c.name}` : 'Candidate interviews'}>
        <div className="hrc-panel-head">
          {c && <div className="hrc-avatar hrc-avatar-lg">{initials(c.name)}</div>}
          <div className="hrc-grow">
            {c && (
              <>
                <h2>{c.name} <span className={`hrc-status hrc-status-${CATEGORY[c.statusCategory].pill}`}>{CATEGORY[c.statusCategory].label}</span></h2>
                <p>{[c.jobTitle, `Applied ${formatDate(c.appliedOn)}`].filter(Boolean).join(' · ')}</p>
                <p className="hrc-contact">
                  {c.email && <a href={`mailto:${c.email}`}><FiMail size={13} /> {c.email}</a>}
                  {c.phone && <a href={`tel:${c.phone}`}><FiPhone size={13} /> {c.phone}</a>}
                  {resume && <a href={resume} target="_blank" rel="noopener noreferrer"><FiDownload size={13} /> Resume</a>}
                </p>
              </>
            )}
          </div>
          <button type="button" className="hrc-icon" onClick={onClose} aria-label="Close"><FiX size={19} /></button>
        </div>

        <div className="hrc-panel-body">
          {failed && <div className="hrc-error" role="alert">Could not load this candidate. Close and open again.</div>}
          {!data && !failed && <div className="hrc-loading" role="status"><span /> Loading interviews…</div>}
          {data && c && (
            <>
              <InfoRow tone="#f2622f" icon={<FiGitCommit />} title="Hiring stage" note={step >= 0 ? `Step ${step + 1} of ${data.pipelineSteps.length}` : c.pipelineStage}>
                <ol className="hri-steps">
                  {data.pipelineSteps.map((s, i) => (
                    <li key={s.name} className={s.state} aria-current={s.state === 'current' ? 'step' : undefined}>
                      <i>{s.state === 'completed' ? <FiCheck size={13} /> : i + 1}</i>
                      <span>{s.name}</span>
                    </li>
                  ))}
                </ol>
              </InfoRow>

              <InfoRow tone="#2563eb" icon={<FiCalendar />} title="Current interview" note={round?.interviewType || ''}>
                {round && status ? (
                  <>
                    <dl className="hrc-facts">
                      <Fact label="Date">{formatDay(round.scheduledAt)}</Fact>
                      <Fact label="Time">{formatTime(round.scheduledAt)}, {round.durationMinutes || 30} minutes</Fact>
                      <Fact label="Status"><span className={`hrc-status hrc-status-${status.pill}`}>{status.label}</span></Fact>
                      <Fact label="Interviewers">{round.interviewers.map(p => p.name).join(', ') || 'Not assigned'}</Fact>
                      <Fact label="Where">{link ? 'Online' : 'In person'}</Fact>
                    </dl>
                    {link && (
                      <div className="hri-link">
                        <a className="hrc-btn" href={link} target="_blank" rel="noopener noreferrer"><FiVideo size={14} /> Open meeting</a>
                        <button type="button" className="hrc-btn" onClick={copy}><FiCopy size={14} /> {copied ? 'Copied' : 'Copy link'}</button>
                      </div>
                    )}
                  </>
                ) : <Empty>No interview scheduled yet</Empty>}
              </InfoRow>

              <InfoRow tone="#8b5cf6" icon={<FiList />} title="All rounds" note={plural(data.interviewHistory.length, 'interview')}>
                {data.interviewHistory.length ? (
                  <ul className="hri-list">
                    {data.interviewHistory.map(h => {
                      const s = interviewStatus(h)
                      return (
                        <li key={h._id}>
                          <div><strong>{h.interviewType}</strong><span>{formatDay(h.scheduledAt)}, {formatTime(h.scheduledAt)}{h.interviewerNames.length > 0 && ` with ${h.interviewerNames.join(', ')}`}</span></div>
                          {h.feedbackScore !== null && <b>{h.feedbackScore} / 5</b>}
                          <span className={`hrc-status hrc-status-${s.pill}`}>{s.label}</span>
                        </li>
                      )
                    })}
                  </ul>
                ) : <Empty>No interviews yet</Empty>}
              </InfoRow>

              <InfoRow tone="#f59e0b" icon={<FiStar />} title="Feedback" note={plural(data.feedbackList.length, 'review')}>
                {data.feedbackList.length ? data.feedbackList.map(f => (
                  <div key={f._id} className="hri-feedback">
                    <div className="hri-feedback-head">
                      <div><strong>{f.interviewerName}</strong><span>{[f.interviewType, formatDate(f.submittedAt)].filter(Boolean).join(', ')}</span></div>
                      {typeof f.overallRating === 'number' && <b>{f.overallRating} / 5</b>}
                      {f.recommendation && <span className="hrc-status">{f.recommendation}{f.approvalStatus && f.approvalStatus !== 'Not Required' && ` (${f.approvalStatus.toLowerCase()})`}</span>}
                    </div>
                    {f.criteria?.length > 0 && <dl>{f.criteria.map(k => <div key={k.key}><dt>{k.label}</dt><dd><Stars rating={k.rating} /></dd></div>)}</dl>}
                    {f.strengths?.length > 0 && <p><strong>Strengths:</strong> {f.strengths.join(', ')}</p>}
                    {f.areasToImprove?.length > 0 && <p><strong>To improve:</strong> {f.areasToImprove.join(', ')}</p>}
                    {f.additionalComments && <p>{f.additionalComments}</p>}
                  </div>
                )) : <Empty>No feedback submitted yet</Empty>}
              </InfoRow>

              <InfoRow tone="#10b981" icon={<FiActivity />} title="Activity" note="Oldest first">
                {data.timeline.length ? (
                  <ol className="hrc-education">
                    {data.timeline.map((e, i) => (
                      <li key={i} className={e.upcoming ? 'upcoming' : undefined}>
                        <strong>{e.label}</strong>
                        <span>{[e.timestamp && `${formatDay(e.timestamp)}, ${formatTime(e.timestamp)}`, e.actor].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ol>
                ) : <Empty>No activity yet</Empty>}
              </InfoRow>
            </>
          )}
        </div>

        {saveError && <div className="hrc-error" role="alert" style={{ margin: '12px 24px 0' }}>{saveError}</div>}
        {c?.statusCategory === 'Rejected' && (
          <div className="hrc-panel-foot">
            <span>This candidate was rejected.</span>
            <button type="button" className="hrc-btn" disabled={saving} onClick={() => setStatus('Under Review')}>{saving ? 'Saving…' : 'Undo rejection'}</button>
          </div>
        )}
        {open && asking && (
          <div className="hrc-panel-foot">
            <span><strong>Reject {c.name} for this job?</strong> They move to the Rejected list. You can undo this later.{round?.status === 'Scheduled' && ' Their scheduled interview is not cancelled, so tell the interviewer.'}</span>
            <button type="button" className="hrc-btn" autoFocus onClick={() => setAsking(false)}>Cancel</button>
            <button type="button" className="hrc-btn hrc-btn-danger" disabled={saving} onClick={() => setStatus('Rejected')}><FiXCircle size={15} /> {saving ? 'Rejecting…' : 'Yes, reject'}</button>
          </div>
        )}
        {open && !asking && (
          <div className="hrc-panel-foot">
            {status?.label === 'Overdue' && <span>This interview's time has passed. Reschedule it or ask the interviewer to complete it.</span>}
            <button type="button" className="hrc-btn hrc-btn-danger" onClick={() => setAsking(true)}><FiXCircle size={15} /> Reject</button>
            {round?.status === 'Scheduled' && <button type="button" className="hrc-btn" onClick={reschedule}><FiCalendar size={15} /> Reschedule</button>}
            <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => onSchedule(startFor(c, c.pipelineStage))}><FiCalendar size={15} /> Schedule {round ? 'another round' : 'interview'}</button>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}

export default InterviewDetail
