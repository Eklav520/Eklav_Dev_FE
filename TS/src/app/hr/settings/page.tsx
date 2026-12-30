import { useCallback, useMemo, useState } from 'react'
import { FiActivity, FiCheck, FiEye, FiKey, FiMail, FiMinus, FiPlus, FiSearch, FiSend, FiShield, FiTrash2 } from 'react-icons/fi'
import { formatDate, initials } from '../candidates/types'
import { formatTime } from '../interviews/types'
import ConfirmAccess, { type Confirm } from '../team/ConfirmAccess'
import { InviteSent, MemberForm } from '../team/MemberForm'
import MemberPanel from '../team/MemberPanel'
import { ACCESS_LEVELS, PERMISSIONS, accountLabel, inviteLink, inviteNote, isUpcoming, type Member } from '../team/types'
import { useTeam } from '../team/useTeam'
import PageLoader, { useFirstLoad } from '../components/PageLoader'
import '../candidates/candidates.css'
import '../interviews/interviews.css'
import '../team/team.css'
import './settings.css'

type Tab = 'signin' | 'levels' | 'invites' | 'activity'
const LOG_STEP = 20

/** What each level allows. Keep the same as PERMISSION_PRESETS on the server. */
const ALLOWED: Record<string, string[]> = {
  'Full Access': PERMISSIONS.map(([key]) => key),
  'Interview Only': ['viewCandidates', 'scheduleInterview', 'conductInterview', 'provideFeedback'],
  'Limited Access': ['viewCandidates', 'provideFeedback'],
  'View Only': ['viewCandidates'],
}
const levelOf = (m: Member) => m.permissionLevel || 'Interview Only'

const HRSettingsPage = () => {
  const {
    baseURL, token, members, activity, byMember, loading, failed, error, busy, invite,
    setInvite, setError, fetchAll, setStatus, setLevel, remove, resend, shareLink,
  } = useTeam(200)

  const [tab, setTab] = useState<Tab>('signin')
  const [search, setSearch] = useState('')
  const [logCount, setLogCount] = useState(LOG_STEP)
  const [viewId, setViewId] = useState<string | null>(null)
  const [form, setForm] = useState<{ member: Member | null } | null>(null)
  const [confirm, setConfirm] = useState<Confirm | null>(null)

  const joined = useMemo(() => members.filter(m => m.userId), [members])
  const invited = useMemo(() => members.filter(m => !m.userId), [members])
  const canSignIn = joined.filter(m => m.status !== 'Inactive').length
  const q = search.trim().toLowerCase()
  const shown = (tab === 'invites' ? invited : joined)
    .filter(m => !q || [m.name, m.email, m.role].some(v => v?.toLowerCase().includes(q)))

  const closePanel = useCallback(() => setViewId(null), [])
  const closeForm = useCallback(() => setForm(null), [])
  const closeConfirm = useCallback(() => setConfirm(null), [])
  const ask = (kind: Confirm['kind'], member: Member) => { setError(''); setConfirm({ kind, member }) }
  const viewed = members.find(m => m._id === viewId)

  const TABS: { key: Tab; label: string; value: string | number; Icon: typeof FiKey }[] = [
    { key: 'signin', label: 'Can sign in', value: `${canSignIn} of ${joined.length}`, Icon: FiKey },
    { key: 'levels', label: 'Access levels', value: ACCESS_LEVELS.length, Icon: FiShield },
    { key: 'invites', label: 'Open invitations', value: invited.length, Icon: FiMail },
    { key: 'activity', label: 'Recent changes', value: activity.length, Icon: FiActivity },
  ]

  const person = (m: Member) => (
    <div className="hrc-person">
      <div className="hrc-avatar">{initials(m.name)}</div>
      <div>
        <button type="button" className="hrc-name" onClick={() => setViewId(m._id)}>{m.name}</button>
        <small title={m.email}>{m.email}</small>
      </div>
    </div>
  )
  const filler = (columns: number, none: string) => (
    <>
      {loading && Array.from({ length: 4 }, (_, i) => <tr key={i}><td colSpan={columns}><div className="hrc-skeleton" /></td></tr>)}
      {!loading && !failed && !shown.length && <tr><td colSpan={columns} className="hrc-empty">{q ? 'Nobody matches this search.' : none}</td></tr>}
    </>
  )
  const searchBox = (
    <div className="hrc-tools">
      <div className="hrc-search">
        <FiSearch size={14} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email or job title" aria-label="Search people" />
      </div>
    </div>
  )

  const firstLoad = useFirstLoad(loading)
  if (firstLoad) return <PageLoader label="Loading settings…" />

  return (
    <div className="hrc">
      <div className="hrc-top">
        <div>
          <h1>Settings</h1>
          <p>Who can sign in to your HR portal, and what they can do there.</p>
        </div>
        <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => setForm({ member: null })}><FiPlus size={15} /> Invite member</button>
      </div>

      {failed && <div className="hrc-error" role="alert">Could not load the settings. <button type="button" onClick={fetchAll}>Try again</button></div>}
      {error && <div className="hrc-error" role="alert">{error}</div>}

      <div className="hrc-tabs hrt-tabs">
        {TABS.map(({ key, label, value, Icon }) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => { setTab(key); setSearch('') }}>
            <i><Icon size={17} /></i>
            <span><strong>{loading || failed ? '–' : value}</strong>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'signin' && (
        <div className="hrc-card">
          {searchBox}
          <div className="hrc-scroll">
            <table className="hrc-table">
              <thead><tr><th>Member</th><th>Works as</th><th>Access level</th><th>Last sign-in</th><th>Sign-in</th><th><span className="hrc-sr">Actions</span></th></tr></thead>
              <tbody>
                {filler(6, 'Nobody has joined yet. Invite someone to get started.')}
                {shown.map(m => {
                  const on = m.status !== 'Inactive'
                  return (
                    <tr key={m._id}>
                      <td>{person(m)}</td>
                      <td><span className="hrt-type">{accountLabel(m.accountType)}</span><small>{[m.role, m.department].filter(Boolean).join(', ')}</small></td>
                      <td>
                        <select className="hrs-level" value={levelOf(m)} disabled={busy} onChange={e => setLevel(m, e.target.value)} aria-label={`Access level of ${m.name}`}>
                          {ACCESS_LEVELS.map(l => <option key={l.value}>{l.value}</option>)}
                        </select>
                      </td>
                      <td className="hrc-date">{m.lastLoginAt ? <>{formatDate(m.lastLoginAt)}<small>{formatTime(m.lastLoginAt)}</small></> : <span className="hrc-none">Not recorded yet</span>}</td>
                      <td>
                        <button type="button" role="switch" aria-checked={on} aria-label={`${m.name} can sign in`} className="hrs-switch" disabled={busy}
                          onClick={() => (on ? ask('off', m) : setStatus(m, 'Active'))}><i />{on ? 'Allowed' : 'Turned off'}</button>
                      </td>
                      <td className="hrc-row-actions">
                        <button type="button" className="hrc-btn" aria-label={`View ${m.name}`} onClick={() => setViewId(m._id)}><FiEye size={14} /> View</button>
                        <button type="button" className="hrc-icon" aria-label={`Remove ${m.name}`} title="Remove" disabled={busy} onClick={() => ask('remove', m)}><FiTrash2 size={15} /></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'levels' && (
        <div className="hrc-card">
          <div className="hrs-head"><h2>What each access level allows</h2><p>Choose a person's level in the Sign-in list or when you invite them.</p></div>
          <div className="hrc-scroll">
            <table className="hrc-table hrs-matrix">
              <thead>
                <tr>
                  <th>Permission</th>
                  {ACCESS_LEVELS.map(l => {
                    const people = members.filter(m => levelOf(m) === l.value).length
                    return <th key={l.value} scope="col">{l.value}<small>{people === 1 ? '1 person' : `${people} people`}</small></th>
                  })}
                </tr>
              </thead>
              <tbody>
                {PERMISSIONS.map(([key, label]) => (
                  <tr key={key}>
                    <th scope="row">{label}</th>
                    {ACCESS_LEVELS.map(l => {
                      const on = ALLOWED[l.value].includes(key)
                      return <td key={l.value} className={on ? 'on' : ''}>{on ? <FiCheck size={17} /> : <FiMinus size={15} />}<span className="hrc-sr">{on ? 'Allowed' : 'Not allowed'}</span></td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="hrs-note">The pages someone sees after signing in depend on what they work as, for example Technical interviewer or Hiring manager.</div>
        </div>
      )}

      {tab === 'invites' && (
        <div className="hrc-card">
          {searchBox}
          <div className="hrc-scroll">
            <table className="hrc-table">
              <thead><tr><th>Person</th><th>Will work as</th><th>Access level</th><th>Invited on</th><th>Invitation</th><th><span className="hrc-sr">Actions</span></th></tr></thead>
              <tbody>
                {filler(6, 'No open invitations. Everyone you invited has joined.')}
                {shown.map(m => {
                  const link = inviteLink(m)
                  return (
                    <tr key={m._id}>
                      <td>{person(m)}</td>
                      <td><span className="hrt-type">{accountLabel(m.accountType)}</span><small>{[m.role, m.department].filter(Boolean).join(', ')}</small></td>
                      <td><span className={`hrt-access-pill${levelOf(m) === 'Full Access' ? ' full' : ''}`}>{levelOf(m)}</span></td>
                      <td className="hrc-date">{formatDate(m.joinDate || m.createdAt)}</td>
                      <td><span className={`hrc-status hrc-status-${link ? 'under-review' : 'rejected'}`}>{link ? inviteNote(m) || 'Waiting' : 'Expired'}</span></td>
                      <td className="hrc-row-actions">
                        {link && <button type="button" className="hrc-btn" onClick={() => shareLink(m)}>Get link</button>}{' '}
                        <button type="button" className="hrc-btn" disabled={busy} onClick={() => resend(m)}><FiSend size={13} /> Send again</button>
                        <button type="button" className="hrc-icon" aria-label={`Remove ${m.name}`} title="Remove" disabled={busy} onClick={() => ask('remove', m)}><FiTrash2 size={15} /></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="hrc-card">
          <div className="hrs-head"><h2>Recent changes</h2><p>Invitations, joins, and changes to access or status, newest first.</p></div>
          {activity.length ? (
            <ul className="hrs-log">
              {activity.slice(0, logCount).map(a => (
                <li key={a._id}><i><FiActivity size={15} /></i><span>{a.message}</span><time dateTime={a.createdAt}>{formatDate(a.createdAt)}, {formatTime(a.createdAt)}</time></li>
              ))}
            </ul>
          ) : <div className="hrc-empty">{loading ? 'Loading…' : 'No changes yet.'}</div>}
          {activity.length > logCount && <div className="hrs-more"><button type="button" className="hrc-btn" onClick={() => setLogCount(logCount + LOG_STEP)}>Show more</button></div>}
        </div>
      )}

      {viewed && (
        <MemberPanel member={viewed} interviews={byMember.get(viewed._id) || []} activity={activity.filter(a => a.memberId === viewed._id)}
          busy={busy} modalOpen={!!form || !!invite} onClose={closePanel} onEdit={() => setForm({ member: viewed })} onResend={() => resend(viewed)} />
      )}
      {form && <MemberForm member={form.member} baseURL={baseURL} token={token} onClose={closeForm} onSaved={sent => { setForm(null); if (sent) setInvite(sent); fetchAll() }} />}
      {invite && <InviteSent invite={invite} onClose={() => setInvite(null)} />}
      {confirm && (
        <ConfirmAccess confirm={confirm} hasUpcoming={(byMember.get(confirm.member._id) || []).some(isUpcoming)} busy={busy} onCancel={closeConfirm}
          onConfirm={async () => { await (confirm.kind === 'off' ? setStatus(confirm.member, 'Inactive') : remove(confirm.member)); setConfirm(null) }} />
      )}
    </div>
  )
}

export default HRSettingsPage
