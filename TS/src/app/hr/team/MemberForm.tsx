import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { FiCheck, FiCopy, FiX } from 'react-icons/fi'
import { ACCESS_LEVELS, ACCOUNT_TYPES, accountLabel, type Member } from './types'

const DEPARTMENTS = ['Engineering', 'Talent Acquisition', 'Human Resources', 'Marketing', 'Finance']
const TITLES = ['Admin', 'Manager', 'Team Lead', 'Recruiter', 'Member']

export interface Invite { name: string; email: string; link: string; emailSent?: boolean }

interface Props {
  member: Member | null // null to invite someone new
  baseURL: string
  token: string
  onClose: () => void
  onSaved: (invite?: Invite) => void
}

const Choice = ({ name, legend, options, value, onChange }: {
  name: string; legend: string; options: { value: string; label?: string; note: string }[]; value: string; onChange: (v: string) => void
}) => (
  <fieldset className="hrt-choice">
    <legend>{legend}</legend>
    {options.map(o => (
      <label key={o.value}>
        <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
        <span>{o.label || o.value}<small>{o.note}</small></span>
      </label>
    ))}
  </fieldset>
)

export const MemberForm = ({ member, baseURL, token, onClose, onSaved }: Props) => {
  const [form, setForm] = useState({
    name: member?.name || '',
    email: member?.email || '',
    department: member?.department || '',
    role: member?.role || '',
    accountType: member?.accountType || 'Interviewer',
    permissionLevel: member?.permissionLevel || 'Interview Only',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (change: Partial<typeof form>) => setForm(f => ({ ...f, ...change }))
  const joined = !!member?.userId // their account already exists, with its own email and screens

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    const failed = member ? 'Could not save the changes. Try again.' : 'Could not send the invitation. Try again.'
    try {
      const { email, accountType, ...rest } = form
      const values = { ...rest, name: form.name.trim(), role: form.role.trim() || 'Member', ...(!joined && { email: email.trim(), accountType }) }
      const res = await fetch(`${baseURL}/team-members${member ? `/${member._id}` : ''}`, {
        method: member ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      if (!res.ok) throw new Error()
      const saved = await res.json()
      onSaved(member ? undefined : { name: saved.name, email: saved.email, link: saved.inviteLink || '', emailSent: saved.emailSent })
    } catch {
      setError(failed)
      setSaving(false)
    }
  }

  return createPortal(
    <div className="hrc hrc-modal">
      <form className="hri-form hrt-form" role="dialog" aria-modal="true" aria-label={member ? 'Edit team member' : 'Invite team member'} onSubmit={save}>
        <div className="hrc-modal-head">
          <div>
            <h2>{member ? `Edit ${member.name}` : 'Invite a team member'}</h2>
            <p>{member ? 'Update their details and what they can do.' : 'They get an email with a link to set a password and join.'}</p>
          </div>
          <button type="button" className="hrc-icon" onClick={onClose} aria-label="Close"><FiX size={18} /></button>
        </div>
        <div className="hrc-form">
          {error && <div className="hrc-error" role="alert">{error}</div>}
          <div className="hrc-form-2">
            <label>Full name<input required autoFocus value={form.name} onChange={e => set({ name: e.target.value })} /></label>
            <label>Email
              <input type="email" required disabled={joined} value={form.email} onChange={e => set({ email: e.target.value })} placeholder="name@company.com" />
            </label>
            <label>Job title
              <input list="hrt-titles" value={form.role} onChange={e => set({ role: e.target.value })} placeholder="e.g. Recruiter" />
              <datalist id="hrt-titles">{TITLES.map(t => <option key={t} value={t} />)}</datalist>
            </label>
            <label>Department
              <input list="hrt-departments" value={form.department} onChange={e => set({ department: e.target.value })} placeholder="e.g. Engineering" />
              <datalist id="hrt-departments">{DEPARTMENTS.map(d => <option key={d} value={d} />)}</datalist>
            </label>
          </div>
          {joined ? (
            <div className="hrt-joined">Works as <strong>{accountLabel(form.accountType)}</strong><small>The email and the kind of work cannot change after someone has joined. To change them, invite the person again with another email.</small></div>
          ) : (
            <Choice name="accountType" legend="Works as" options={ACCOUNT_TYPES} value={form.accountType} onChange={accountType => set({ accountType })} />
          )}
          <Choice name="permissionLevel" legend="Access" options={ACCESS_LEVELS} value={form.permissionLevel} onChange={permissionLevel => set({ permissionLevel })} />
        </div>
        <div className="hrc-panel-foot">
          <button type="button" className="hrc-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="hrc-btn hrc-btn-primary" disabled={saving}>{saving ? 'Saving…' : member ? 'Save changes' : 'Send invitation'}</button>
        </div>
      </form>
    </div>,
    document.body
  )
}

/** Shown after an invitation, so HR can also share the link another way. */
export const InviteSent = ({ invite, onClose }: { invite: Invite; onClose: () => void }) => {
  const [copied, setCopied] = useState(false)
  return createPortal(
    <div className="hrc hrc-modal">
      <div role="dialog" aria-modal="true" aria-label="Invitation">
        <div className="hrc-modal-head">
          <div>
            <h2>{invite.emailSent === false ? 'Share this invitation link' : 'Invitation sent'}</h2>
            <p>{invite.emailSent === false ? `The email to ${invite.email} could not be sent. Send ${invite.name} this link instead.` : `${invite.name} will get an email at ${invite.email}. You can also share this link.`}</p>
          </div>
        </div>
        <div className="hrc-form">
          <div className="hrt-link">
            <input readOnly value={invite.link} aria-label="Invitation link" onFocus={e => e.target.select()} />
            <button type="button" className="hrc-btn" onClick={() => navigator.clipboard.writeText(invite.link).then(() => setCopied(true)).catch(() => {})}>
              {copied ? <><FiCheck size={14} /> Copied</> : <><FiCopy size={14} /> Copy</>}
            </button>
          </div>
          <small>The link works for 7 days. Anyone who has it can set the password, so share it only with {invite.name}.</small>
          <button type="button" className="hrc-btn hrc-btn-primary" autoFocus onClick={onClose}>Done</button>
        </div>
      </div>
    </div>,
    document.body
  )
}
