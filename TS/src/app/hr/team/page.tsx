import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  FiCheckCircle, FiChevronLeft, FiChevronRight, FiEdit2, FiEye, FiMail, FiMoreVertical, FiPauseCircle, FiPlus,
  FiSearch, FiSend, FiTrash2, FiUsers,
} from 'react-icons/fi'
import { formatDate, initials, plural } from '../candidates/types'
import ConfirmAccess, { type Confirm } from './ConfirmAccess'
import { InviteSent, MemberForm } from './MemberForm'
import MemberPanel from './MemberPanel'
import {
  ACCOUNT_TYPES, STATUS, accountLabel, inviteLink, inviteNote, isInvited, isUpcoming,
  type Member, type MemberStatus,
} from './types'
import { useTeam } from './useTeam'
import PageLoader, { useFirstLoad } from '../components/PageLoader'
import '../candidates/candidates.css'
import '../interviews/interviews.css'
import './team.css'

const PAGE_SIZE = 20
const COLUMNS = 7
const TABS: { key: 'All' | MemberStatus; label: string; Icon: typeof FiUsers }[] = [
  { key: 'All', label: 'All members', Icon: FiUsers },
  { key: 'Active', label: 'Active', Icon: FiCheckCircle },
  { key: 'Pending', label: 'Invited, not joined', Icon: FiMail },
  { key: 'Inactive', label: 'Access off', Icon: FiPauseCircle },
]

const HRTeamPage = () => {
  const {
    baseURL, token, members, activity, byMember, loading, failed, error, busy, invite,
    setInvite, setError, fetchAll, setStatus, remove, resend, shareLink,
  } = useTeam()

  const [tab, setTab] = useState<'All' | MemberStatus>('All')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [department, setDepartment] = useState('')
  const [page, setPage] = useState(1)

  const [openMenu, setOpenMenu] = useState<{ member: Member; rect: DOMRect } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [form, setForm] = useState<{ member: Member | null } | null>(null)
  const [confirm, setConfirm] = useState<Confirm | null>(null)

  useEffect(() => { setPage(1) }, [tab, search, type, department])

  useEffect(() => {
    if (!openMenu) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenMenu(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openMenu])

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: members.length }
    members.forEach(m => { c[m.status] = (c[m.status] || 0) + 1 })
    return c
  }, [members])
  const departments = useMemo(() => [...new Set(members.map(m => m.department?.trim()).filter((d): d is string => !!d))].sort(), [members])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return members.filter(m =>
      (tab === 'All' || m.status === tab) &&
      (!q || [m.name, m.email, m.role, m.department].some(v => v?.toLowerCase().includes(q))) &&
      (!type || (m.accountType || 'Interviewer') === type) &&
      (!department || m.department?.trim() === department))
  }, [members, tab, search, type, department])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const shownPage = Math.min(page, pageCount)
  const shown = filtered.slice((shownPage - 1) * PAGE_SIZE, shownPage * PAGE_SIZE)

  const closePanel = useCallback(() => setViewId(null), [])
  const closeForm = useCallback(() => setForm(null), [])
  const closeConfirm = useCallback(() => setConfirm(null), [])
  const pick = (action: () => void) => { setOpenMenu(null); action() }
  const ask = (kind: Confirm['kind'], member: Member) => pick(() => { setError(''); setConfirm({ kind, member }) })
  const viewed = members.find(m => m._id === viewId)
  const menuFor = openMenu?.member

  const firstLoad = useFirstLoad(loading)
  if (firstLoad) return <PageLoader label="Loading the team…" />

  return (
    <div className="hrc">
      <div className="hrc-top">
        <div>
          <h1>Team members</h1>
          <p>The people who interview, approve and hire with you.</p>
        </div>
        <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => setForm({ member: null })}><FiPlus size={15} /> Invite member</button>
      </div>

      {failed && <div className="hrc-error" role="alert">Could not load the team. <button type="button" onClick={fetchAll}>Try again</button></div>}
      {error && <div className="hrc-error" role="alert">{error}</div>}

      <div className="hrc-tabs hrt-tabs">
        {TABS.map(({ key, label, Icon }) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            <i><Icon size={17} /></i>
            <span><strong>{(counts[key] || 0).toLocaleString('en-IN')}</strong>{label}</span>
          </button>
        ))}
      </div>

      <div className="hrc-card">
        <div className="hrc-tools">
          <div className="hrc-search">
            <FiSearch size={14} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email or job title" aria-label="Search team members" />
          </div>
          <select style={{ width: 210 }} value={type} onChange={e => setType(e.target.value)} aria-label="Works as">
            <option value="">All kinds of work</option>
            {ACCOUNT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          {departments.length > 0 && (
            <select style={{ width: 200 }} value={department} onChange={e => setDepartment(e.target.value)} aria-label="Department">
              <option value="">All departments</option>
              {departments.map(d => <option key={d}>{d}</option>)}
            </select>
          )}
        </div>

        <div className="hrc-scroll" onScroll={() => setOpenMenu(null)}>
          <table className="hrc-table">
            <thead>
              <tr><th>Member</th><th>Works as</th><th>Access</th><th>Interviews</th><th>Status</th><th>Added</th><th><span className="hrc-sr">Actions</span></th></tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 4 }, (_, i) => <tr key={i}><td colSpan={COLUMNS}><div className="hrc-skeleton" /></td></tr>)}
              {!loading && !failed && !shown.length && (
                <tr><td colSpan={COLUMNS} className="hrc-empty">{members.length ? 'Nobody matches. Try another tab, search or filter.' : 'No team members yet. Invite the first one to share the hiring work.'}</td></tr>
              )}
              {shown.map(m => {
                const theirs = byMember.get(m._id) || []
                const upcoming = theirs.filter(isUpcoming).length
                const note = inviteNote(m)
                return (
                  <tr key={m._id}>
                    <td>
                      <div className="hrc-person">
                        <div className="hrc-avatar">{initials(m.name)}</div>
                        <div>
                          <button type="button" className="hrc-name" onClick={() => setViewId(m._id)}>{m.name}</button>
                          <small title={m.email}>{m.email}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className="hrt-type">{accountLabel(m.accountType)}</span><small>{[m.role, m.department].filter(Boolean).join(', ')}</small></td>
                    <td><span className={`hrt-access-pill${m.permissionLevel === 'Full Access' ? ' full' : ''}`}>{m.permissionLevel || 'Interview Only'}</span></td>
                    <td className="hrc-date">{theirs.length ? <>{plural(theirs.length, 'interview')}<small>{upcoming ? `${upcoming} upcoming` : 'None upcoming'}</small></> : <span className="hrc-none">None yet</span>}</td>
                    <td>
                      <span className={`hrc-status hrc-status-${STATUS[m.status].pill}`}>{STATUS[m.status].label}</span>
                      {note && <small className={note.endsWith('expired') ? 'hrt-expired' : ''}>{note}</small>}
                    </td>
                    <td className="hrc-date">{formatDate(m.joinDate || m.createdAt)}</td>
                    <td className="hrc-row-actions">
                      <button type="button" className="hrc-btn" aria-label={`View ${m.name}`} onClick={() => setViewId(m._id)}><FiEye size={14} /> View</button>
                      <button type="button" className="hrc-icon" aria-label={`More actions for ${m.name}`} aria-haspopup="menu" disabled={busy}
                        onClick={e => setOpenMenu({ member: m, rect: e.currentTarget.getBoundingClientRect() })}><FiMoreVertical size={16} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {members.length > 0 && (
          <div className="hrc-pages">
            <span>{plural(filtered.length, 'member')}</span>
            {pageCount > 1 && (
              <div>
                <button type="button" className="hrc-btn" disabled={shownPage === 1} onClick={() => setPage(shownPage - 1)}><FiChevronLeft size={14} /> Previous</button>
                <span>Page {shownPage} of {pageCount}</span>
                <button type="button" className="hrc-btn" disabled={shownPage === pageCount} onClick={() => setPage(shownPage + 1)}>Next <FiChevronRight size={14} /></button>
              </div>
            )}
          </div>
        )}
      </div>

      {openMenu && menuFor && createPortal(
        <div className="hrc">
          <div className="hrc-menu-back" onClick={() => setOpenMenu(null)} />
          <div className="hrc-menu" role="menu" style={{
            left: Math.max(8, openMenu.rect.right - 200),
            ...(openMenu.rect.bottom > window.innerHeight - 210
              ? { bottom: window.innerHeight - openMenu.rect.top + 4 }
              : { top: openMenu.rect.bottom + 4 }),
          }}>
            <button type="button" role="menuitem" onClick={() => pick(() => setForm({ member: menuFor }))}><FiEdit2 size={14} /> Edit</button>
            {isInvited(menuFor) ? (
              <>
                {inviteLink(menuFor) && <button type="button" role="menuitem" onClick={() => pick(() => shareLink(menuFor))}><FiMail size={14} /> Get invitation link</button>}
                <button type="button" role="menuitem" onClick={() => pick(() => resend(menuFor))}><FiSend size={14} /> Send new invitation</button>
              </>
            ) : menuFor.status === 'Active'
              ? <button type="button" role="menuitem" onClick={() => ask('off', menuFor)}><FiPauseCircle size={14} /> Turn off access</button>
              : <button type="button" role="menuitem" onClick={() => pick(() => setStatus(menuFor, 'Active'))}><FiCheckCircle size={14} /> Turn on access</button>}
            <button type="button" role="menuitem" className="danger" onClick={() => ask('remove', menuFor)}><FiTrash2 size={14} /> Remove</button>
          </div>
        </div>,
        document.body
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

export default HRTeamPage
