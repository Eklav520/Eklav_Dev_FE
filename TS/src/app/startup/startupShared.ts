/* Innovation Hub → Startup Centre: types, options and the API helper shared by the
   student pages, the college review page and the Eklav admin page. Backend: /api/startup */
import { useCallback, useMemo } from 'react'
import { useAuthContext } from '@/context/useAuthContext'

export type Stage =
  | 'draft' | 'submitted' | 'ai_evaluated' | 'under_review' | 'changes_requested'
  | 'build_mvp' | 'mentor_review' | 'incubation' | 'launched' | 'rejected'

export type Member = {
  name: string; email?: string; role: string; isLead?: boolean
  /** from the member's Eklav profile (matched by email) */
  onEklav?: boolean; branch?: string; year?: string; phone?: string; photo?: string
}
export type Criterion = {
  key: string; label: string; score: number; max: number; comment: string
  analysis?: string; strengths?: string[]; gaps?: string[]; suggestions?: string[]
}
/** What each AI parameter measures (same rubric the backend gives the AI). */
export const CRITERION_INFO: Record<string, string> = {
  innovation: 'How new the idea is compared with existing solutions, and how clearly it stands apart.',
  feasibility: 'Whether a student team can realistically build it with the stated technologies, skills and time.',
  impact: 'How significant, measurable and widespread the benefit is for the target users or society.',
  business: 'Whether there is a clear paying customer, a workable revenue model and a route to market.',
  clarity: 'How clearly, completely and specifically the problem, solution and plan are explained.',
}
/** Score band for one 0–20 parameter. */
export const bandOf = (score: number, max = 20) => {
  const p = score / (max || 20)
  return p >= 0.8 ? { label: 'Strong', tone: 'green' } : p >= 0.6 ? { label: 'Good', tone: 'blue' } : p >= 0.4 ? { label: 'Fair', tone: 'amber' } : { label: 'Weak', tone: 'red' }
}
export type AiReport = {
  score: number; verdict: string; summary: string; criteria: Criterion[]
  strengths: string[]; improvements: string[]; nextSteps: string[]
  evaluatedAt: string; durationMs: number; model: string; error?: string
}
export type FeedbackReply = { _id: string; fromRole: string; authorName: string; text: string; at: string; mine?: boolean }
export type FeedbackTag = '' | 'positive' | 'improvement' | 'suggestion' | 'question'
export type Feedback = {
  _id: string; fromRole: string; authorName: string; text: string; rating: number | null; at: string; mine?: boolean
  tag?: FeedbackTag
  /** the team's doubts and the reviewers' answers under this feedback, oldest first */
  replies?: FeedbackReply[]
}
export type HistoryItem = { stage: Stage; at: string; byRole: string; byName: string; note: string }
export type IdeaDoc = {
  _id: string; kind: string; name: string; size: number; type: string; uploadedAt: string; url: string
  uploadedByName?: string; canRemove?: boolean
  /** an external link (YouTube, Google Drive, …) instead of an uploaded file */
  isLink?: boolean
}
const EXT = (n: string) => (n.split('?')[0].match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()
/** How a document can be shown inside the app (null = open it in a new tab / download) */
export const previewOf = (d: IdeaDoc): { kind: 'video' | 'image' | 'pdf' | 'embed' | 'office'; src: string } | null => {
  if (!d.url) return null
  if (d.isLink) {
    try {
      const u = new URL(d.url)
      const host = u.hostname.replace(/^www\.|^m\./, '')
      if (host === 'youtu.be') return { kind: 'embed', src: `https://www.youtube.com/embed/${u.pathname.slice(1)}` }
      if (host === 'youtube.com') {
        const id = u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1]
        return id ? { kind: 'embed', src: `https://www.youtube.com/embed/${id}` } : null
      }
      if (host === 'drive.google.com') {
        const id = u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] || u.searchParams.get('id')
        return id ? { kind: 'embed', src: `https://drive.google.com/file/d/${id}/preview` } : null
      }
      if (host === 'vimeo.com') {
        const id = u.pathname.match(/^\/(\d+)/)?.[1]
        return id ? { kind: 'embed', src: `https://player.vimeo.com/video/${id}` } : null
      }
      if (host === 'loom.com') {
        const id = u.pathname.match(/^\/share\/([\w-]+)/)?.[1]
        return id ? { kind: 'embed', src: `https://www.loom.com/embed/${id}` } : null
      }
    } catch { /* not a valid URL */ }
    return null
  }
  const ext = EXT(d.name)
  if (d.type.startsWith('video/') || ['mp4', 'mov', 'webm'].includes(ext)) return { kind: 'video', src: d.url }
  if (d.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) return { kind: 'image', src: d.url }
  if (d.type === 'application/pdf' || ext === 'pdf') return { kind: 'pdf', src: d.url }
  // Word, PowerPoint, Excel / CSV, ZIP, text: rendered in the browser by OfficePreview
  if (['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'csv', 'zip', 'txt', 'md', 'json'].includes(ext)) return { kind: 'office', src: d.url }
  return null
}

export type IdeaLight = {
  _id: string; startupCode: string; title: string; teamName: string; domain: string; shortDescription: string
  tags: string[]; techStack: string[]; stage: Stage; stageLabel: string; aiRunning: boolean
  aiScore: number | null; aiVerdict: string; xp: number; teamSize: number
  studentId: string; studentName: string; branch: string; year: string
  instituteId: string; instituteName: string; recommended: boolean; feedbackCount: number
  /** Build MVP milestones waiting for a reviewer */
  mvpPending?: number
  /** Mentor Review at a glance (only while the idea is in Mentor Review) */
  mentorStatus?: MentorReviewStatus | ''; mentorScheduledAt?: string | null
  submittedAt: string | null; updatedAt: string; createdAt: string; mine?: boolean
}

export type Idea = IdeaLight & {
  access: 'owner' | 'member' | 'college' | 'eklav'
  canEdit: boolean; canBuild: boolean; canRetryAi: boolean; canUploadDocs?: boolean
  studentEmail: string
  problem: string; solution: string; targetUsers: string; valueProposition: string
  revenueModel: string; goToMarket: string; impacts: string[]; fundingNeed: string
  team: Member[]; lookingFor: string[]; declaration: boolean; documents: IdeaDoc[]
  mvpUrl: string; repoUrl: string; demoUrl: string; updates: { _id: string; text: string; at: string }[]
  /** the team lead can add / remove members from the Team tab */
  canManageTeam?: boolean
  /** Build MVP milestones (null before the idea is approved to Build MVP) */
  mvp?: Mvp | null
  /** Mentor Review (null before the idea reaches Mentor Review) */
  mentorReview?: MentorReview | null
  /** Eklav incubation program (null before the startup is selected for incubation) */
  incubation?: Incubation | null
  history: HistoryItem[]; ai: AiReport | null; aiRuns: number; aiRunsLeft: number | null
  feedback: Feedback[]; recommendedByName: string; rejectReason: string; changesRequested: string
  sessions?: Session[]; events?: { _id: string; status: string; title: string; date: string | null }[]
}

export type Mentor = {
  _id: string; name: string; category: 'expert' | 'founder' | 'investor'; title: string; organization: string
  expertise: string[]; bio: string; photoUrl: string; linkedinUrl: string; availability: string
  email?: string; active?: boolean; instituteIds?: string[]; sessions?: Record<string, number>
}
export type Session = {
  _id: string; mentorId?: string; mentorName: string; ideaId?: string; ideaTitle?: string
  studentName?: string; studentEmail?: string; instituteName?: string
  topic: string; message?: string; preferredDate?: string | null; status: 'requested' | 'scheduled' | 'completed' | 'cancelled'
  scheduledAt: string | null; meetingLink?: string; adminNote?: string; mentorFeedback?: string; rating?: number | null
  completedAt?: string | null; createdAt?: string
}
export type StartupEvent = {
  _id: string; title: string; type: string; description: string; highlights: string[]
  date: string; endDate: string | null; startTime: string; endTime: string; mode: string; venue: string; meetingLink?: string
  registrationDeadline: string | null; status: 'open' | 'closed'; requiresIdea: boolean; instituteIds: string[]
  registrationOpen: boolean; registrations?: number
  myRegistration?: { _id: string; ideaId: string; ideaTitle: string; status: string } | null
}

/* ───────── options ───────── */

export const DOMAINS = [
  'Environment & Sustainability', 'Education', 'Healthcare', 'Agriculture', 'FinTech', 'IoT & Automation',
  'AI / ML', 'E-commerce & Retail', 'Food & Hospitality', 'Transportation & Mobility', 'Clean Energy',
  'Smart Cities', 'Social Impact', 'Media & Entertainment', 'Others',
]
export const TECHNOLOGIES = [
  'AI / ML', 'IoT', 'Web Application', 'Mobile App', 'Cloud', 'Blockchain', 'AR / VR', 'Data Analytics',
  'Robotics', 'Computer Vision', 'NLP / Chatbots', 'Embedded Systems', 'Drones', 'Cyber Security', 'Hardware',
]
export const REVENUE_MODELS = [
  'SaaS (Subscription)', 'Freemium', 'One-time Purchase', 'Commission / Marketplace', 'Advertising',
  'Licensing', 'Hardware + Service', 'Pay per Use', 'B2B Contracts', 'Non-profit / Grants',
]
export const GTM_STRATEGIES = [
  'Pilot in Colleges', 'Direct B2B Sales', 'Online Marketing', 'Partnerships', 'Government Tie-ups',
  'App Store / Play Store', 'Community & Word of Mouth', 'Distributors / Channel Partners',
]
export const IMPACT_SUGGESTIONS = [
  'Saves time for users', 'Reduces cost', 'Improves safety', 'Clean and sustainable environment',
  'Better access to services', 'Data-driven decisions', 'Creates jobs / livelihoods', 'Improves health & well-being',
]
export const TEAM_ROLES = [
  'Team Lead', 'Development', 'AI / ML', 'IoT & Hardware', 'Design / UI-UX', 'Business & Marketing',
  'Research', 'Finance', 'Content', 'Other',
]
export const MAX_TEAM = 5
/** Mentor Connect for students is hidden for now; set to true to show the menu item, page and links again */
export const MENTOR_CONNECT_ENABLED = false

export const STAGE_LABEL: Record<Stage, string> = {
  draft: 'Draft', submitted: 'AI Evaluation in Progress', ai_evaluated: 'AI Evaluated', under_review: 'Under Review',
  changes_requested: 'Needs Changes', build_mvp: 'Build MVP', mentor_review: 'Mentor Review', incubation: 'Incubation',
  launched: 'Launched', rejected: 'Not Selected',
}
// tone per stage (used for badges in both themes)
export const STAGE_TONE: Record<Stage, 'muted' | 'purple' | 'blue' | 'amber' | 'orange' | 'green' | 'red'> = {
  draft: 'muted', submitted: 'purple', ai_evaluated: 'blue', under_review: 'amber', changes_requested: 'orange',
  build_mvp: 'purple', mentor_review: 'blue', incubation: 'green', launched: 'green', rejected: 'red',
}

/* The student's journey: Submitted → AI Evaluation → Admin Review → Build MVP → Mentor Review → Incubation */
export const JOURNEY = [
  { key: 'submitted', label: 'Idea Submitted' },
  { key: 'ai', label: 'AI Evaluation' },
  { key: 'review', label: 'Admin Review' },
  { key: 'build', label: 'Build MVP' },
  { key: 'mentor', label: 'Mentor Review' },
  { key: 'incubation', label: 'Incubation' },
] as const
export const REVIEW_STEP = 2
export type JourneyState = 'done' | 'current' | 'pending' | 'blocked'
/** state of each journey step for an idea's stage */
export const journeyOf = (stage: Stage, aiRunning = false): JourneyState[] => {
  const at: Record<Stage, number> = {
    draft: -1, submitted: 1, ai_evaluated: 2, under_review: 2, changes_requested: 2,
    build_mvp: 3, mentor_review: 4, incubation: 5, launched: 6, rejected: 2,
  }
  const cur = at[stage]
  return JOURNEY.map((_, i) => {
    if ((stage === 'rejected' || stage === 'changes_requested') && i === REVIEW_STEP) return 'blocked'
    if (i < cur) return 'done'
    if (i === cur) return stage === 'launched' ? 'done' : (stage === 'submitted' && !aiRunning ? 'blocked' : 'current')
    return 'pending'
  })
}
export const progressOf = (stage: Stage) =>
  ({ draft: 0, submitted: 15, ai_evaluated: 30, under_review: 40, changes_requested: 35, build_mvp: 60, mentor_review: 75, incubation: 90, launched: 100, rejected: 30 })[stage]

/** AI verdict colour */
export const verdictTone = (v: string) =>
  v === 'High Potential' ? 'green' : v === 'Good Potential' ? 'amber' : v === 'Feasible' ? 'blue' : 'red'

export const MENTOR_CATEGORY: Record<Mentor['category'], string> = { expert: 'Industry Expert', founder: 'Startup Founder', investor: 'Investor' }
export const EVENT_TYPE: Record<string, string> = {
  pitch_day: 'Pitch Day', program: 'Incubation Program', workshop: 'Workshop', hackathon: 'Hackathon', funding: 'Funding Opportunity',
}
export const DOC_KIND: Record<string, string> = {
  pitch_deck: 'Pitch Deck', business_plan: 'Business Plan', prototype: 'Prototype / Screens', demo_video: 'Demo Video', report: 'Project Report', other: 'Other',
}

/* ───────── format ───────── */

export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
export const fmtShort = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '')
export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
export const fmtSize = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
export const fmtTime = (t?: string) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  if (Number.isNaN(h)) return t
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}
export const initials = (name: string) =>
  (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')

/* ───────── API ───────── */

/* ── Build MVP ── */
export type MvpStatus = 'locked' | 'open' | 'submitted' | 'reviewed' | 'changes'
export type MvpFile = {
  _id: string; name: string; size: number; type: string; isLink: boolean; url: string
  uploadedAt: string; uploadedByName: string; canRemove: boolean
}
export type MvpDeliverable = { key: string; label: string; maxMB: number; accept: string; formats: string; linkHint: string; file: MvpFile | null }
export type MvpStep = {
  key: string; title: string; description: string; status: MvpStatus; pct: number; canUpload: boolean
  deliverables: MvpDeliverable[]
  submittedAt: string | null; reviewedAt: string | null; reviewedByName: string; reviewNote: string
}
export type Mvp = { steps: MvpStep[]; pct: number; canUpload: boolean; canReview: boolean }
export type MvpResource = { _id: string; title: string; kind: 'video' | 'pdf' | 'zip' | 'doc' | 'link'; note: string; size: number; url: string; isLink: boolean; active?: boolean; fileName?: string
  /** the official template for this MVP deliverable key (plan, design, source, report, final_code, demo) */
  templateFor?: string }
export const MVP_STATUS: Record<MvpStatus, { label: string; tone: string }> = {
  locked: { label: 'Locked', tone: 'muted' }, open: { label: 'In progress', tone: 'purple' }, submitted: { label: 'Under review', tone: 'blue' },
  reviewed: { label: 'Reviewed', tone: 'green' }, changes: { label: 'Needs changes', tone: 'amber' },
}

/* ── Mentor Review ── */
export type MentorReviewStatus = 'awaiting' | 'assigned' | 'scheduled' | 'completed'
export type MentorRecommendation = '' | 'incubate' | 'iterate' | 'not_ready'
export type MentorReview = {
  status: MentorReviewStatus
  mentor: { _id: string; name: string; title: string; organization: string; category: string; photoUrl: string; linkedinUrl: string; expertise: string[] } | null
  assignedAt: string | null; assignedByName: string
  session: { scheduledAt: string | null; durationMin: number; mode: 'online' | 'in_person'; meetingLink: string; venue: string; agenda: string }
  prep: { questions: string; readyAt: string | null; readyByName: string }
  result: {
    scores: { key: string; label: string; score: number }[]; overall: number | null
    strengths: string; improvements: string; summary: string
    recommendation: MentorRecommendation; recommendationLabel: string; completedAt: string | null; recordedByName: string
  } | null
  canPrep: boolean; canManage: boolean
}
export const MENTOR_STATUS: Record<MentorReviewStatus, { label: string; tone: string }> = {
  awaiting: { label: 'Mentor not assigned', tone: 'amber' }, assigned: { label: 'Mentor assigned', tone: 'purple' },
  scheduled: { label: 'Session scheduled', tone: 'blue' }, completed: { label: 'Review completed', tone: 'green' },
}
export const MENTOR_REC: Record<Exclude<MentorRecommendation, ''>, { label: string; tone: string; hint: string }> = {
  incubate: { label: 'Ready for incubation', tone: 'green', hint: 'Strong MVP and plan — put forward to Eklav incubation.' },
  iterate: { label: 'Iterate and present again', tone: 'amber', hint: 'Promising — work on the points below, then present again.' },
  not_ready: { label: 'Not ready yet', tone: 'red', hint: 'Big gaps remain in the problem, product or market.' },
}
/** what the mentor scores (1–10 each), with what each area means */
export const MENTOR_CRITERIA: { key: string; label: string; info: string }[] = [
  { key: 'problem', label: 'Problem & Need', info: 'Is the problem real, painful and validated with users?' },
  { key: 'solution', label: 'Solution & MVP', info: 'Does the MVP work and solve the core problem?' },
  { key: 'market', label: 'Market & Business Model', info: 'Who pays, how much, and how big is the market?' },
  { key: 'team', label: 'Team & Execution', info: 'Can this team build, ship and keep going?' },
  { key: 'scalability', label: 'Scalability & Impact', info: 'Can it grow beyond one campus, and what changes for users?' },
  { key: 'pitch', label: 'Pitch & Communication', info: 'Was the pitch clear, structured and convincing?' },
]

/* ── Showcase: launched startups every student can see (public summary only) ── */
export type ShowcaseCard = {
  _id: string; title: string; domain: string; tagline: string; tags: string[]; teamName: string; instituteName: string; teamSize: number
  launchedAt: string; hasDemo: boolean; demoLink: string; liveUrl: string; mine: boolean
}
export type ShowcaseDetail = ShowcaseCard & {
  problem: string; solution: string; targetUsers: string; uniqueness: string; impacts: string[]; techStack: string[]; launchNote: string
  team: { name: string; role: string; isLead: boolean }[]
  demo: { name: string; isLink: boolean; url: string; type: string } | null
}
/** YouTube thumbnail for a demo link (cards), or '' */
/** Stages in which a student may still delete their own idea (until a reviewer takes it up) — mirrors the backend */
export const STUDENT_DELETE_STAGES = ['draft', 'submitted', 'ai_evaluated', 'changes_requested', 'rejected']

export const youtubeThumb = (url: string) => {
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\.|^m\./, '')
    const id = host === 'youtu.be' ? u.pathname.slice(1) : host === 'youtube.com' ? u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] : ''
    return id && /^[\w-]{6,20}$/.test(id) ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : ''
  } catch { return '' }
}

/* ── Incubation ── */
export type IncGoal = {
  _id: string; title: string; target: string; dueDate: string | null; status: 'todo' | 'in_progress' | 'done'; progress: number
  note: string; updatedByName: string; updatedAt: string
  /** files / links the team attached to show the goal is met (required to mark it done) */
  proofs: IdeaDoc[]
}
export type IncCheckin = {
  _id: string; summary: string; users: number | null; revenue: number | null; blockers: string; help: string
  byName: string; at: string; reply: string; replyByName: string; replyAt: string | null
}
export type Incubation = {
  cohort: string; startDate: string | null; endDate: string | null; demoDayAt: string | null
  managerName: string; managerContact: string; benefits: string[]; seedFund: number; workspace: string; welcomeNote: string
  goals: IncGoal[]; progress: number; checkins: IncCheckin[]; launchedAt: string | null; launchNote: string
  canManage: boolean; canUpdate: boolean
}
export const INC_BENEFITS: { key: string; label: string; text: string }[] = [
  { key: 'mentorship', label: 'Mentorship', text: 'Regular sessions with Eklav mentors' },
  { key: 'seed_fund', label: 'Seed grant', text: 'Funding for the first milestones' },
  { key: 'cloud_credits', label: 'Cloud credits', text: 'AWS / Google Cloud credits for your product' },
  { key: 'workspace', label: 'Workspace', text: 'A desk at the incubation centre' },
  { key: 'legal', label: 'Legal & company setup', text: 'Help with registration, IP and agreements' },
  { key: 'investor_connect', label: 'Investor connect', text: 'Introductions to angels and VCs' },
  { key: 'marketing', label: 'Marketing support', text: 'Launch, social media and PR help' },
  { key: 'tools', label: 'Startup tools', text: 'Free or discounted SaaS tools' },
]
export const GOAL_STATUS: Record<IncGoal['status'], { label: string; tone: string }> = {
  todo: { label: 'Not started', tone: 'muted' }, in_progress: { label: 'In progress', tone: 'blue' }, done: { label: 'Done', tone: 'green' },
}
export const fmtINR = (n: number | null | undefined) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`)
/** which week of the program we are in (1-based, clamped) and how many weeks it has */
export const programWeek = (start: string | null, end: string | null) => {
  if (!start || !end) return null
  const s = new Date(start).getTime(), e = new Date(end).getTime(), now = Date.now()
  const total = Math.max(1, Math.round((e - s) / (7 * 864e5)))
  const week = Math.min(total, Math.max(1, Math.floor((now - s) / (7 * 864e5)) + 1))
  return { week, total, pct: Math.min(100, Math.max(0, Math.round(((now - s) / (e - s)) * 100))), started: now >= s, ended: now > e }
}

/** PUT a file to a presigned S3 URL, reporting progress (0–100). Large MVP files need the feedback. */
export const putFile = (uploadUrl: string, file: File, onProgress?: (pct: number) => void) =>
  new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest()
    x.open('PUT', uploadUrl)
    x.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
    x.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100)) }
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error('Upload failed. Please try again.')))
    x.onerror = () => reject(new Error('Upload failed — check your connection and try again.'))
    x.send(file)
  })

export type StartupApi = <T = any>(path: string, init?: RequestInit & { json?: unknown }) => Promise<T>

export const useStartupApi = () => {
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = useCallback<StartupApi>(async (path, init = {}) => {
    const { json, ...rest } = init
    const res = await fetch(`${baseURL}/api/startup${path}`, {
      ...rest,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(rest.headers || {}) },
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok || j.success === false) {
      const err: any = new Error(j.message || `Request failed (${res.status})`)
      err.status = res.status
      err.missing = j.missing
      throw err
    }
    return j
  }, [baseURL, token])
  return useMemo(() => ({ api, user }), [api, user])
}

/** Attach a proof file to an incubation goal: presigned S3 PUT, then register it. Returns the updated idea. */
export const uploadGoalProof = async (api: StartupApi, ideaId: string, goalId: string, file: File): Promise<Idea> => {
  const base = `/ideas/${ideaId}/incubation/goals/${goalId}`
  const { uploadUrl, key } = await api<{ uploadUrl: string; key: string }>(`${base}/upload-url`, {
    method: 'POST', json: { fileName: file.name, fileType: file.type || 'application/octet-stream', size: file.size },
  })
  const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file })
  if (!put.ok) throw new Error('Upload failed. Please try again.')
  const j = await api<{ data: Idea }>(`${base}/proofs`, { method: 'POST', json: { key, name: file.name, size: file.size, type: file.type } })
  return j.data
}

/** Upload a document to an idea: presigned S3 PUT, then register it. Returns the updated idea. */
export const uploadIdeaDoc = async (api: StartupApi, ideaId: string, file: File, kind: string): Promise<Idea> => {
  const { uploadUrl, key } = await api<{ uploadUrl: string; key: string }>(`/ideas/${ideaId}/upload-url`, {
    method: 'POST', json: { fileName: file.name, fileType: file.type || 'application/octet-stream', size: file.size },
  })
  const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file })
  if (!put.ok) throw new Error('Upload failed. Please try again.')
  const j = await api<{ data: Idea }>(`/ideas/${ideaId}/documents`, {
    method: 'POST', json: { key, name: file.name, size: file.size, type: file.type, kind },
  })
  return j.data
}
