/* Shared types and helpers for the institute Mini Projects pages. */

export type Deliverable = {
  key: string; label: string; hint: string; required: boolean
  maxMarks?: number  // marks for this section (0 / empty = share the total equally)
  templateKey?: string; templateName?: string; templateSize?: number; templateUrl?: string  // faculty template
}
/* Practice tools: weekly milestones (empty = Eklav's default 4-week plan) and input → output feature tests */
export type Milestone = { key: string; week: number; title: string; description: string }
export type FeatureTest = { key: string; name: string; stdin: string; expected: string; match: 'contains' | 'exact'; hidden: boolean }
export type Project = {
  _id: string; title: string; technology: string; summary: string; problemStatement: string
  requirements: string[]; requirementsHtml?: string; deliverables: Deliverable[]; branch: string; year: string
  milestones?: Milestone[]; tests?: FeatureTest[]
  dueDate: string | null; maxMarks: number; submitted?: number; evaluated?: number
  /** Set when the project comes from the Eklav library: its content is managed by Eklav. */
  source?: { libraryId: string; syncedAt?: string } | null
}

/* Eklav admin: the shared Mini Project Library and which colleges can use each project */
export type LibraryGrant = {
  instituteId: string; instituteName: string; domain?: string; projectId: string
  branch: string; year: string; dueDate: string | null; grantedAt: string
}
export type LibraryProject = Omit<Project, 'branch' | 'year' | 'dueDate' | 'source'> & {
  category?: string; grants: LibraryGrant[]; createdAt?: string; updatedAt?: string
}
/** What the project editor works on: a batch project, or a library project (no batch). */
export type EditableProject = Omit<Project, 'branch' | 'year' | 'dueDate'> & Partial<Pick<Project, 'branch' | 'year' | 'dueDate'>>
export type SubRow = {
  _id: string; studentId: string; studentName: string; studentEmail: string
  status: 'draft' | 'submitted' | 'evaluated'; submittedAt: string | null; marks: number | null
  fileCount: number; messageCount: number; awaitingReply: boolean
}
export type SubFile = { deliverable: string; name: string; size: number; url: string; uploadedAt: string }
export type Message = { _id: string; fromRole: 'student' | 'faculty'; authorName: string; text: string; at: string }
export type SectionScore = { deliverable: string; label: string; marks: number; maxMarks: number; remark: string }
export type SubDetail = SubRow & { files: SubFile[]; feedback: string; evaluatedByName: string; evaluatedAt: string | null; messages: Message[]; sectionScores?: SectionScore[] }
export type AllRow = {
  _id: string; projectId: string; projectTitle: string; technology: string; branch: string; year: string; dueDate: string | null
  maxMarks: number; deliverableCount: number; studentId: string; studentName: string; studentEmail: string
  status: SubRow['status']; submittedAt: string | null; marks: number | null; late: boolean
  fileCount: number; messageCount: number; awaitingReply: boolean; updatedAt: string
}

/* GET /mini-projects/:id/submissions — every student of the project's batch */
export type RosterRow = {
  _id: string | null; studentId: string; studentName: string; studentEmail: string; rollNumber: string
  status: 'not_started' | SubRow['status']; submittedAt: string | null; marks: number | null
  uploaded: string[]; fileCount: number; hasCode: boolean; lastRun: { kind: string; success: boolean; at: string } | null
  messageCount: number; awaitingReply: boolean; updatedAt: string | null
}

/* GET /mini-projects/performance */
export type PerfStatus = 'not_started' | SubRow['status']
export type PerfItem = {
  projectId: string; submissionId: string | null; status: PerfStatus; marks: number | null; maxMarks: number
  submittedAt: string | null; late: boolean; overdue: boolean; fileCount: number; deliverableCount: number
  awaitingReply: boolean; updatedAt: string | null
}
export type PerfStudent = { studentId: string; name: string; email: string; rollNumber: string; branch: string; year: string; projects: PerfItem[] }
export type PerfProject = { _id: string; title: string; technology: string; branch: string; year: string; dueDate: string | null; maxMarks: number; assigned: number }
export type Performance = { projects: PerfProject[]; students: PerfStudent[] }

export type Api = (path: string, init?: RequestInit) => Promise<any>

/** Marks per section: the faculty's split, or the total shared equally (same rule as the server). */
export const sectionMaxOf = (deliverables: Deliverable[], total: number): Record<string, number> => {
  if (!deliverables.length) return {}
  if (deliverables.every(d => Number(d.maxMarks) > 0)) return Object.fromEntries(deliverables.map(d => [d.key, Number(d.maxMarks)]))
  const base = Math.floor(total / deliverables.length), extra = total - base * deliverables.length
  return Object.fromEntries(deliverables.map((d, i) => [d.key, base + (i < extra ? 1 : 0)]))
}

export const fmtDate = (d: string | null, withTime = false) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '—'
export const fmtSize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
export const isOverdue = (d: string | null) => !!d && new Date(d).setHours(23, 59, 59, 999) < Date.now()
export const pct = (marks: number | null | undefined, max: number) => (marks == null || !max ? null : Math.round((marks / max) * 100))

export const STATUS_BADGE: Record<PerfStatus, [string, string]> = {
  not_started: ['aui-badge aui-badge-muted', 'Not started'],
  draft: ['aui-badge aui-badge-blue', 'In progress'],
  submitted: ['aui-badge aui-badge-amber aui-badge-dot', 'To grade'],
  evaluated: ['aui-badge aui-badge-green aui-badge-dot', 'Evaluated'],
}

/** Grade band for a percentage. */
export const bandOf = (p: number | null): { label: string; cls: string } =>
  p == null ? { label: '—', cls: 'aui-badge-muted' }
    : p >= 85 ? { label: 'Excellent', cls: 'aui-badge-green' }
      : p >= 70 ? { label: 'Good', cls: 'aui-badge-blue' }
        : p >= 50 ? { label: 'Average', cls: 'aui-badge-amber' }
          : { label: 'Needs help', cls: 'aui-badge-red' }
