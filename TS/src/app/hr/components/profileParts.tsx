// Pieces shared by the HR side panels (Candidates and Interviews). Styles are in candidates/candidates.css.
import type { CSSProperties, ReactNode } from 'react'
import { FiInbox } from 'react-icons/fi'

/** One part of the profile, laid out like the rows of the progress report above it. */
export const InfoRow = ({ tone, icon, title, note, children }: { tone: string; icon: ReactNode; title: string; note: string; children: ReactNode }) => (
  <div className="hrc-info" style={{ '--tone': tone } as CSSProperties}>
    <div>
      <h4><i>{icon}</i>{title}</h4>
      {note && <p>{note}</p>}
    </div>
    <div>{children}</div>
  </div>
)

export const Empty = ({ children }: { children: string }) => <div className="hrc-info-empty"><FiInbox size={16} /> {children}</div>

export const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div><dt>{label}</dt><dd>{children || '—'}</dd></div>
)

/** Uploads are saved as a path on the API server; older ones can be a full link. */
export const fileUrl = (baseURL: string, path?: string | null) => {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  const clean = path.replace(/\\/g, '/').replace(/^\/+/, '')
  return `${baseURL}/${clean.startsWith('uploads/') ? clean : `uploads/${clean}`}`
}
