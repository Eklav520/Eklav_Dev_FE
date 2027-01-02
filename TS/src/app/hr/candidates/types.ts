import { tenantDisplayName } from '@/constants/tenantNames'

export const STATUSES = ['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Hired', 'Rejected'] as const
export type CandidateStatus = typeof STATUSES[number]

export interface College { short: string; name: string; domain: string }

export interface Candidate {
  _id: string
  jobId: string | null
  studentId?: string | null
  name: string
  email?: string
  phone?: string
  jobTitle?: string | null
  skills?: string[]
  experience?: string
  location?: string
  college?: College | null
  resumeUrl?: string
  score?: number | null
  status: CandidateStatus | null
  pipelineStage?: string | null
  source: 'Applied' | 'Referral' | null
  appliedOn: string | null
  createdAt: string | null
  hasApplied?: boolean
  /** Set when any company has already hired this person */
  selected?: { company: string; jobTitle: string } | null
}

export interface JobOption { _id: string; title: string; status?: string; skills?: string[]; requiredSkills?: string[] }


export const formatDate = (iso?: string | null) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || '?'
export const plural = (n: number, one: string) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : `${one}s`}`

/** The college as shown in the list: its site's short name (acem.eklav.in → ACEM). */
export const collegeLabel = (c?: College | null) => c?.short || c?.name || ''
export const collegeFullName = (c?: College | null) => {
  if (!c) return ''
  if (c.name && c.name.toUpperCase() !== c.short) return c.name // the full name saved on the server
  const listed = tenantDisplayName(c.short, c.domain)
  return listed && listed !== c.short ? listed : c.name
}

export const statusClass = (s?: string | null) => `hrc-status hrc-status-${(s || 'none').toLowerCase().replace(/\s+/g, '-')}`
