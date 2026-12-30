export const TYPES = ['Technical Interview', 'HR Interview', 'Case Study', 'Screening', 'Managerial Round']

export type Category = 'Active' | 'AwaitingApproval' | 'Offered' | 'Joined' | 'Rejected'

/** Label and pill colour (classes in candidates.css) for where a candidate stands. */
export const CATEGORY: Record<Category, { label: string; pill: string }> = {
  Active: { label: 'In progress', pill: 'applied' },
  AwaitingApproval: { label: 'Awaiting approval', pill: 'under-review' },
  Offered: { label: 'Offered', pill: 'interview' },
  Joined: { label: 'Joined', pill: 'hired' },
  Rejected: { label: 'Rejected', pill: 'rejected' },
}

const INTERVIEW_PILL: Record<string, string> = { Scheduled: 'applied', 'In Progress': 'interview', Completed: 'hired', Cancelled: 'rejected' }

/** A scheduled interview whose time has passed without being completed is overdue. */
export const interviewStatus = (i: { status: string; scheduledAt: string }) => {
  const overdue = i.status === 'Scheduled' && new Date(i.scheduledAt).getTime() < Date.now()
  return { label: overdue ? 'Overdue' : i.status, pill: overdue ? 'rejected' : INTERVIEW_PILL[i.status] || 'none' }
}

export interface OverviewRow {
  _id: string
  name: string
  email: string
  jobId: string | null
  jobTitle: string
  currentStage: string
  currentStageIndex: number
  totalStages: number
  currentOwnerName: string
  statusCategory: Category
  interview: { type: string; status: string; scheduledAt: string } | null
}

export interface TeamMember { _id: string; name: string; department?: string; role?: string; status?: string }

export interface Timeline {
  candidate: {
    _id: string; name: string; email: string; phone?: string; jobId?: string | null; jobTitle: string; department?: string
    appliedOn: string; resumeUrl?: string; pipelineStage: string; statusCategory: Category
  }
  pipelineSteps: { name: string; state: 'completed' | 'current' | 'upcoming' }[]
  currentRound: {
    _id: string; interviewType: string; status: string; scheduledAt: string; durationMinutes?: number
    meetingLink?: string; interviewers: { _id: string | null; name: string }[]
  } | null
  interviewHistory: {
    _id: string; interviewType: string; status: string; scheduledAt: string
    interviewerNames: string[]; feedbackScore: number | null; recommendation: string | null
  }[]
  feedbackList: {
    _id: string; interviewType: string; interviewerName: string
    criteria: { key: string; label: string; rating: number | null }[]
    overallRating: number | null; recommendation: string | null
    strengths: string[]; areasToImprove: string[]; additionalComments: string
    approvalStatus: string; submittedAt: string
  }[]
  timeline: { label: string; actor: string; timestamp: string; upcoming?: boolean }[]
}

/** What the schedule form starts with. `interviewId` is set when an interview is being moved. */
export interface ScheduleStart {
  interviewId?: string
  candidateId: string
  candidateName: string
  candidateEmail: string
  jobId: string
  jobTitle: string
  interviewType: string
  interviewers: { _id: string; name: string }[]
  date: string
  time: string
  durationMinutes: string
  meetingLink: string
}

export const startFor = (c?: { _id: string; name: string; email?: string; jobId?: string | null; jobTitle?: string }, stage = ''): ScheduleStart => ({
  candidateId: c?._id || '',
  candidateName: c?.name || '',
  candidateEmail: c?.email || '',
  jobId: c?.jobId || '',
  jobTitle: c?.jobTitle || '',
  interviewType: TYPES.includes(stage) ? stage : TYPES[0],
  interviewers: [],
  date: '',
  time: '',
  durationMinutes: '30',
  meetingLink: '',
})

const pad = (n: number) => String(n).padStart(2, '0')
export const dateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const timeInput = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

export const formatTime = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
/** "Today", "Tomorrow", or "Fri, 02 Jan 2026" */
export const formatDay = (iso: string) => {
  const day = dateInput(new Date(iso))
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (day === dateInput(new Date())) return 'Today'
  if (day === dateInput(tomorrow)) return 'Tomorrow'
  return new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
}
