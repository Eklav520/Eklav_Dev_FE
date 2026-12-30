import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { FiActivity, FiCalendar, FiCheck, FiEdit2, FiMail, FiSend, FiShield, FiUser, FiX } from 'react-icons/fi'
import { Empty, Fact, InfoRow } from '../components/profileParts'
import { formatDate, initials, plural } from '../candidates/types'
import { formatDay, formatTime, interviewStatus } from '../interviews/types'
import { PERMISSIONS, STATUS, accountLabel, inviteNote, isInvited, isUpcoming, type Activity, type Interview, type Member } from './types'

interface Props {
  member: Member
  interviews: Interview[] // theirs only
  activity: Activity[]
  busy: boolean
  modalOpen: boolean
  onClose: () => void
  onEdit: () => void
  onResend: () => void
}

const MemberPanel = ({ member: m, interviews, activity, busy, modalOpen, onClose, onEdit, onResend }: Props) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !modalOpen) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, modalOpen])

  const upcoming = interviews.filter(isUpcoming).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
  const others = interviews.filter(i => !isUpcoming(i)).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
  const listed = [...upcoming, ...others].slice(0, 8)

  return createPortal(
    <div className="hrc hrc-panel-wrap">
      <div className="hrc-backdrop" onClick={onClose} />
      <div className="hrc-panel hrt-panel" role="dialog" aria-modal="true" aria-label={m.name}>
        <div className="hrc-panel-head">
          <div className="hrc-avatar hrc-avatar-lg">{initials(m.name)}</div>
          <div className="hrc-grow">
            <h2>{m.name} <span className={`hrc-status hrc-status-${STATUS[m.status].pill}`}>{STATUS[m.status].label}</span></h2>
            <p>{[m.role, m.department].filter(Boolean).join(' · ')}</p>
            <p className="hrc-contact"><a href={`mailto:${m.email}`}><FiMail size={13} /> {m.email}</a></p>
          </div>
          <button type="button" className="hrc-icon" onClick={onClose} aria-label="Close"><FiX size={19} /></button>
        </div>

        <div className="hrc-panel-body">
          <InfoRow tone="#f2622f" icon={<FiUser />} title="Details" note={inviteNote(m)}>
            <dl className="hrc-facts">
              <Fact label="Works as">{accountLabel(m.accountType)}</Fact>
              <Fact label="Job title">{m.role}</Fact>
              <Fact label="Department">{m.department}</Fact>
              <Fact label={isInvited(m) ? 'Invited on' : 'Added on'}>{formatDate(m.joinDate || m.createdAt)}</Fact>
              {m.lastLoginAt && <Fact label="Last sign-in">{formatDate(m.lastLoginAt)}, {formatTime(m.lastLoginAt)}</Fact>}
            </dl>
          </InfoRow>

          <InfoRow tone="#7c3aed" icon={<FiShield />} title="Access" note={m.permissionLevel || ''}>
            <ul className="hrt-access">
              {PERMISSIONS.map(([key, label]) => {
                const on = !!m.permissions?.[key]
                return <li key={key} className={on ? 'on' : ''}>{on ? <FiCheck size={14} /> : <FiX size={14} />} {label}<span className="hrc-sr">{on ? ': allowed' : ': not allowed'}</span></li>
              })}
            </ul>
          </InfoRow>

          <InfoRow tone="#2563eb" icon={<FiCalendar />} title="Interviews" note={interviews.length ? `${upcoming.length} upcoming, ${interviews.length} in total` : ''}>
            {listed.length ? (
              <ul className="hri-list">
                {listed.map(i => {
                  const status = interviewStatus(i)
                  return (
                    <li key={i._id}>
                      <div><strong>{i.candidateName}</strong><span>{[i.interviewType, `${formatDay(i.scheduledAt)}, ${formatTime(i.scheduledAt)}`].join(' · ')}</span></div>
                      <span className={`hrc-status hrc-status-${status.pill}`}>{status.label}</span>
                    </li>
                  )
                })}
              </ul>
            ) : <Empty>No interviews assigned yet.</Empty>}
          </InfoRow>

          {activity.length > 0 && (
            <InfoRow tone="#059669" icon={<FiActivity />} title="Recent changes" note="">
              <ul className="hrc-education">
                {activity.slice(0, 6).map(a => <li key={a._id}><strong>{a.message}</strong><span>{formatDate(a.createdAt)}, {formatTime(a.createdAt)}</span></li>)}
              </ul>
            </InfoRow>
          )}
        </div>

        <div className="hrc-panel-foot">
          {isInvited(m) && <button type="button" className="hrc-btn" disabled={busy} onClick={onResend}><FiSend size={14} /> {busy ? 'Sending…' : 'Send new invitation'}</button>}
          <button type="button" className="hrc-btn hrc-btn-primary" onClick={onEdit}><FiEdit2 size={14} /> Edit</button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default MemberPanel
