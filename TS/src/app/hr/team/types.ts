export type MemberStatus = 'Active' | 'Pending' | 'Inactive'

export interface Member {
  _id: string
  name: string
  email: string
  department?: string
  role: string // job title, typed by HR
  status: MemberStatus
  joinDate?: string
  createdAt?: string
  accountType?: string
  permissionLevel?: string
  permissions?: Record<string, boolean>
  userId?: string | null // set once they have activated their account
  lastLoginAt?: string | null
  inviteToken?: string | null
  inviteTokenExpiresAt?: string | null
}

export interface Interview {
  _id: string
  candidateName: string
  jobTitle?: string
  interviewType: string
  status: string
  scheduledAt: string
  interviewers?: { teamMemberId?: string | null }[]
}

export interface Activity { _id: string; message: string; createdAt: string; memberId?: string | null }

/** Decides which screens they get after signing in. The values are what the server stores. */
export const ACCOUNT_TYPES: { value: string; label: string; note: string }[] = [
  { value: 'Interviewer', label: 'Technical interviewer', note: 'Takes technical rounds and gives feedback' },
  { value: 'HR Interviewer', label: 'HR interviewer', note: 'Takes HR rounds and gives feedback' },
  { value: 'Hiring Manager', label: 'Hiring manager', note: 'Approves or declines candidates' },
  { value: 'HR Operations', label: 'HR operations', note: 'Handles offers and joining' },
]
export const accountLabel = (type?: string) => ACCOUNT_TYPES.find(t => t.value === (type || 'Interviewer'))?.label || type || ''

export const ACCESS_LEVELS: { value: string; note: string }[] = [
  { value: 'Full Access', note: 'Everything, including settings and users' },
  { value: 'Interview Only', note: 'View candidates, schedule and take interviews, give feedback' },
  { value: 'Limited Access', note: 'View candidates and give feedback' },
  { value: 'View Only', note: 'View candidates only' },
]

export const PERMISSIONS: [string, string][] = [
  ['viewCandidates', 'View candidates'],
  ['scheduleInterview', 'Schedule interviews'],
  ['conductInterview', 'Conduct interviews'],
  ['provideFeedback', 'Give feedback'],
  ['assessmentReports', 'Assessment reports'],
  ['manageSettings', 'Manage settings'],
  ['manageUsers', 'Manage users'],
]

export const STATUS: Record<MemberStatus, { label: string; pill: string }> = {
  Active: { label: 'Active', pill: 'hired' },
  Pending: { label: 'Invited', pill: 'under-review' },
  Inactive: { label: 'Access off', pill: 'none' },
}

/** An invited person can only be sent links until they join. */
export const isInvited = (m: Member) => m.status === 'Pending' && !m.userId
export const inviteLink = (m: Member) =>
  m.inviteToken && new Date(m.inviteTokenExpiresAt || 0).getTime() > Date.now() ? `${window.location.origin}/hr/accept-invite/${m.inviteToken}` : ''
export const inviteNote = (m: Member) => {
  if (!isInvited(m)) return ''
  const left = new Date(m.inviteTokenExpiresAt || 0).getTime() - Date.now()
  if (left <= 0) return 'Invitation expired'
  const days = Math.ceil(left / 864e5)
  return days === 1 ? 'Expires within a day' : `Expires in ${days} days`
}

export const isUpcoming = (i: Interview) => ['Scheduled', 'In Progress'].includes(i.status) && new Date(i.scheduledAt).getTime() >= Date.now()
