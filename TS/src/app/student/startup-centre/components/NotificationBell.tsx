/* Startup Centre notifications: AI results, review decisions, feedback, mentor sessions and new events.
   "Unread" = newer than the last time the student opened the bell (kept in this browser). */
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Bot, CalendarDays, CheckCircle2, MessageSquare, PencilLine, Trophy, XCircle } from 'lucide-react'
import { fmtDateTime } from '@/app/startup/startupShared'

export type StartupNotification = {
  id: string; kind: 'ai' | 'stage' | 'warn' | 'bad' | 'feedback' | 'session' | 'event'; text: string; note: string; at: string; link: string
}

const LOOK: Record<StartupNotification['kind'], [typeof Bell, string, string]> = {
  ai: [Bot, '#7c3aed', '#f3efff'],
  stage: [CheckCircle2, '#16a34a', '#ecfdf3'],
  warn: [PencilLine, '#d97706', '#fffbeb'],
  bad: [XCircle, '#dc2626', '#fef2f2'],
  feedback: [MessageSquare, '#2563eb', '#eff6ff'],
  session: [CalendarDays, '#0891b2', '#ecfeff'],
  event: [Trophy, '#ea580c', '#fff7ed'],
}

const ago = (d: string) => {
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 1440) return `${Math.round(m / 60)} h ago`
  if (m < 10080) return `${Math.round(m / 1440)} d ago`
  return fmtDateTime(d)
}

const NotificationBell = ({ items, storageKey }: { items: StartupNotification[]; storageKey: string }) => {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(() => Number(localStorage.getItem(storageKey) || 0))
  const ref = useRef<HTMLDivElement>(null)
  const unread = items.filter((n) => new Date(n.at).getTime() > seen).length

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const toggle = () => {
    if (!open && unread) {
      // mark as read when the list is closed again, so the new ones stay highlighted while it is open
      const now = Date.now()
      localStorage.setItem(storageKey, String(now))
      setTimeout(() => setSeen(now), 0)
    }
    setOpen((v) => !v)
  }
  const [highlightAfter] = useState(seen)

  return (
    <div className="ssc-bell" ref={ref}>
      <button type="button" className="ssc-bell-btn" onClick={toggle} aria-label={`Notifications${unread ? ` (${unread} new)` : ''}`} aria-expanded={open}>
        <Bell size={19} />
        {unread > 0 && <span className="ssc-bell-dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="ssc-bell-menu" role="dialog" aria-label="Notifications">
          <div className="ssc-bell-h"><b>Notifications</b><small>{items.length ? `${items.length} update${items.length === 1 ? '' : 's'}` : ''}</small></div>
          {!items.length ? (
            <div className="ssc-bell-empty"><Bell size={22} /><p>No updates yet. You’ll hear here when Eklav AI scores your idea or your college reviews it.</p></div>
          ) : (
            <ul>
              {items.map((n) => {
                const [Icon, color, bg] = LOOK[n.kind] || LOOK.stage
                const fresh = new Date(n.at).getTime() > highlightAfter
                return (
                  <li key={n.id}>
                    <button type="button" className={fresh ? 'is-new' : ''} onClick={() => { setOpen(false); navigate(n.link) }}>
                      <span className="ssc-bell-i" style={{ color, background: bg }}><Icon size={15} /></span>
                      <span className="ssc-bell-t">
                        <b>{n.text}</b>
                        {n.note && <small className="ssc-bell-n">{n.note}</small>}
                        <small>{ago(n.at)}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default NotificationBell
