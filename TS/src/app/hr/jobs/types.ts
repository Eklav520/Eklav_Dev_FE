export const STATUSES = ['Active', 'Draft', 'On Hold', 'Closed'] as const
export type JobStatus = typeof STATUSES[number]
export type JobState = JobStatus | 'Expired'

export interface Job {
  _id: string
  title: string
  company?: string
  department?: string
  location?: string
  status?: JobStatus
  expiryDate?: string | null
  isExpired?: boolean
  createdAt: string
  reportsTo?: string
  jobSummary?: string
  jobDescription?: string
  workMode?: string
  requiredSkills?: string[]
  preferredSkills?: string[]
  minQualification?: string
  preferredQualification?: string
  minExperience?: number | null
  maxExperience?: number | null
  salaryType?: string
  currency?: string
  minSalary?: number | null
  maxSalary?: number | null
  salaryPeriod?: string
  benefits?: string[]
  employmentType?: string[]
  experienceLevel?: string[]
  noticePeriod?: string
  workShift?: string
  numberOfOpenings?: number
  applyMethod?: string
  requiredDocuments?: string[]
}

/** People who applied to one job. */
export interface Applicants { total: number; thisWeek: number; inProcess: number; hired: number }
export const NO_APPLICANTS: Applicants = { total: 0, thisWeek: 0, inProcess: 0, hired: 0 }

/** Label and pill colour (classes in candidates.css). */
export const STATE: Record<JobState, { label: string; pill: string }> = {
  Active: { label: 'Active', pill: 'hired' },
  Draft: { label: 'Draft', pill: 'applied' },
  'On Hold': { label: 'On hold', pill: 'under-review' },
  Closed: { label: 'Closed', pill: 'none' },
  Expired: { label: 'Expired', pill: 'rejected' },
}

/** A job past its closing date takes no applications, unless HR had already closed or not published it. */
export const stateOf = (job: Job): JobState => {
  const status = job.status || 'Active'
  return job.isExpired && (status === 'Active' || status === 'On Hold') ? 'Expired' : status
}

export const jobCode = (id: string) => `JD-${id.slice(-5).toUpperCase()}`

/** "Closes today", "3 days left"; empty when it is more than two weeks away. */
export const closingNote = (job: Job) => {
  if (stateOf(job) !== 'Active' || !job.expiryDate) return ''
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((midnight(new Date(job.expiryDate)) - midnight(new Date())) / 864e5)
  if (days <= 0) return 'Closes today'
  return days <= 14 ? `${days} ${days === 1 ? 'day' : 'days'} left` : ''
}

export const salaryText = (job: Job) => {
  if (!job.salaryType) return ''
  if (job.salaryType === 'Not Disclosed') return 'Not disclosed'
  const amount = [job.minSalary, job.maxSalary].filter((n): n is number => !!n).map(n => n.toLocaleString('en-IN')).join(' to ')
  return amount ? `${job.currency || 'INR'} ${amount} ${(job.salaryPeriod || 'Per Year').toLowerCase()}` : job.salaryType
}

export const experienceText = (job: Job) => {
  const { minExperience: min, maxExperience: max } = job
  if (min == null && max == null) return ''
  if (min != null && max != null) return min === max ? `${min} years` : `${min} to ${max} years`
  return min != null ? `${min} years or more` : `Up to ${max} years`
}
