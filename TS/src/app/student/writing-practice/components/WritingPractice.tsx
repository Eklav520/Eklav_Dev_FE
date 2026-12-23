import React, { useState, useEffect } from 'react'
import { Container, Spinner, Modal } from 'react-bootstrap'
import { FaFeatherAlt, FaRedo, FaCheckCircle, FaPenAlt, FaEnvelope, FaFileAlt, FaLightbulb, FaClipboardList, FaBullseye, FaEdit, FaClock, FaBold, FaItalic, FaUnderline, FaListUl, FaListOl, FaAlignLeft, FaAlignCenter, FaAlignRight, FaLink, FaUndoAlt, FaRedoAlt, FaPlay, FaMagic, FaRegClock, FaArrowRight, FaArrowLeft, FaChartLine, FaLayerGroup } from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import LevelPicker from '@/app/student/learning-practice/components/LevelPicker'
import { usePracticeLevel } from '@/app/student/learning-practice/levels'
import { GUIDES, frameParts, buildTemplateDom, type ScaffoldPart } from './WritingGuide'

// ─── Interfaces ───────────────────────────────────────────────────────────────

interface WritingFeedbackResult {
  score: number
  corrections?: string
  idealAnswer?: string
  feedback?: FeedbackDetail
}

interface FeedbackDetail {
  overall?: string
  grammar?: string
  tone?: string
  suggestions?: string[]
}

interface WritingAttempt {
  _id?: string
  mode: string
  prompt: string
  title?: string
  level?: string
  taskId?: string
  score?: number
  createdAt?: string
}

/** A task from the admin bank (/eklavadmin/writing-tasks), as listed for a level. */
interface WritingTaskSummary {
  id: string
  mode: ModeType
  level: string
  title: string
  promptPreview: string
  minWords: number
  maxWords: number
  timeMin: number
  bestPercent: number | null
  lastPercent: number | null
  attempts: number
}

/** The task being written: a bank task (id set) or a quick AI task. */
interface ActiveTask {
  id?: string
  mode: ModeType
  level: string
  title: string
  prompt: string
  sourceText: string
  minWords: number
  maxWords: number
  timeMin: number
}

const PASS = 60
const LEVEL_NAME: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }

interface WritingHistoryUI {
  monthlyLimit: number
  attemptsUsed: number
  remainingAttempts: number
  bestScore: number | null
  trend?: string
}

type ModeType = 'essay' | 'email' | 'summary'

// ─── Static config ────────────────────────────────────────────────────────────

interface ModeConfig {
  label: string
  desc: string
  tags: string[]
  color: string
  bg: string
  Icon: React.ElementType
  statIcon: React.ElementType
}

const MODES: Record<ModeType, ModeConfig> = {
  essay: {
    label: 'Essay Writing',
    desc: 'Write structured essays on different topics.',
    tags: ['Opinion', 'Argumentative', 'Descriptive'],
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.1)',
    Icon: FaPenAlt,
    statIcon: FaEdit,
  },
  email: {
    label: 'Email Writing',
    desc: 'Learn professional email writing for any situation.',
    tags: ['Formal', 'Informal', 'Business'],
    color: '#10b981',
    bg: 'rgba(16,185,129,0.1)',
    Icon: FaEnvelope,
    statIcon: FaEnvelope,
  },
  summary: {
    label: 'Summary Writing',
    desc: 'Summarize long content into short and clear points.',
    tags: ['Article', 'Report', 'Text'],
    color: '#8b5cf6',
    bg: 'rgba(139,92,246,0.1)',
    Icon: FaFileAlt,
    statIcon: FaClipboardList,
  },
}

const WORD_LIMITS: Record<ModeType, number> = { essay: 300, email: 200, summary: 150 }

// ─── Component ────────────────────────────────────────────────────────────────

const WritingPractice: React.FC = () => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const token = user?.token

  const PREMIUM_DEFAULT = 30

  // Full access (status === 'approved', same as institute-granted students)
  // OR a standalone "writingPractice" module purchase unlock Writing
  // Practice — no free trial, fully locked otherwise. Server-enforced in
  // writingRoutes.js's GET /prompt/:mode and POST /submit.
  type ModulePlan = '6months' | '12months'
  const [moduleInfo, setModuleInfo] = useState<{ fullAccess: boolean; active: boolean; plans: Record<ModulePlan, number>; label: string } | null>(null)
  const [buyingPlan, setBuyingPlan] = useState<ModulePlan | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<ModulePlan>('12months')
  const [buyError, setBuyError] = useState<string | null>(null)

  const fetchModuleAccess = () => {
    if (!token) return
    fetch(`${baseURL}/api/student/module-access`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (!data.success) return
        const mod = data.modules?.writingPractice
        setModuleInfo({
          fullAccess: !!data.fullAccess,
          active: !!mod?.active,
          plans: { '6months': mod?.plans?.['6months'] ?? 19900, '12months': mod?.plans?.['12months'] ?? 34900 },
          label: mod?.label ?? 'Writing Practice',
        })
      })
      .catch(() => {})
  }
  useEffect(fetchModuleAccess, [token, baseURL])

  const hasAccess = moduleInfo ? (moduleInfo.fullAccess || moduleInfo.active) : user?.status?.toLowerCase() === 'approved'

  const buyModule = (plan: ModulePlan) => {
    if (!token || buyingPlan) return
    setBuyingPlan(plan)
    setBuyError(null)
    fetch(`${baseURL}/api/student/module-access/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ moduleKey: 'writingPractice', plan }),
    })
      .then((r) => r.json())
      .then((order) => {
        if (!order.success) throw new Error(order.message || 'Failed to start payment')
        const options = {
          key: order.key,
          amount: order.amount,
          currency: order.currency,
          name: 'Eklav',
          description: order.moduleLabel,
          order_id: order.orderId,
          prefill: { name: (user as any)?.fullName || '', email: user?.email || '' },
          theme: { color: '#ff7a00' },
          handler: async (response: any) => {
            try {
              const verifyRes = await fetch(`${baseURL}/api/student/module-access/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ ...response, moduleKey: 'writingPractice', plan }),
              })
              const verifyData = await verifyRes.json()
              if (!verifyData.success) throw new Error(verifyData.message || 'Payment verification failed')
              fetchModuleAccess()
              fetchWritingHistory()
            } catch (e: any) {
              setBuyError(e.message || 'Payment verification failed. Contact support.')
            } finally {
              setBuyingPlan(null)
            }
          },
          modal: { ondismiss: () => setBuyingPlan(null) },
        }
        const razorpay = new (window as any).Razorpay(options)
        razorpay.on('payment.failed', (response: any) => {
          setBuyError(`Payment failed: ${response.error?.description || 'Unknown error'}`)
          setBuyingPlan(null)
        })
        razorpay.open()
      })
      .catch((e) => { setBuyError(e.message || 'Failed to start payment'); setBuyingPlan(null) })
  }

  // Buy one attempt outright for a small fixed fee instead of the 6/12-month
  // unlock. Essay/Email/Summary each have their OWN ₹9 purchase — they share
  // one WritingHistory doc/monthlyLimit server-side, so a bonus attempt is
  // tracked per-type in the AttemptBonus ledger instead (writingRoutes.js);
  // buying one type does not unlock the others.
  const SINGLE_ATTEMPT_PRICE_RUPEES = 9
  const WRITING_MODULE_KEY: Record<ModeType, string> = {
    essay: 'writingPracticeEssay',
    email: 'writingPracticeEmail',
    summary: 'writingPracticeSummary',
  }
  const [bonusRemaining, setBonusRemaining] = useState<Record<ModeType, number>>({ essay: 0, email: 0, summary: 0 })
  const fetchBonusRemaining = (m: ModeType) => {
    if (!token) return
    fetch(`${baseURL}/api/student/module-access/single-attempt/bonus/${WRITING_MODULE_KEY[m]}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => { if (data.success) setBonusRemaining((prev) => ({ ...prev, [m]: data.bonusRemaining ?? 0 })) })
      .catch(() => {})
  }
  useEffect(() => {
    if (!token) return
    (['essay', 'email', 'summary'] as const).forEach(fetchBonusRemaining)
  }, [token, baseURL])

  const [buyingAttemptFor, setBuyingAttemptFor] = useState<ModeType | null>(null)
  const buySingleAttempt = (m: ModeType) => {
    if (!token || buyingAttemptFor) return
    setBuyingAttemptFor(m)
    setBuyError(null)
    const moduleKey = WRITING_MODULE_KEY[m]
    fetch(`${baseURL}/api/student/module-access/single-attempt/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ moduleKey }),
    })
      .then((r) => r.json())
      .then((order) => {
        if (!order.success) throw new Error(order.message || 'Failed to start payment')
        const options = {
          key: order.key,
          amount: order.amount,
          currency: order.currency,
          name: 'Eklav',
          description: order.moduleLabel,
          order_id: order.orderId,
          prefill: { name: (user as any)?.fullName || '', email: user?.email || '' },
          theme: { color: '#ff7a00' },
          handler: async (response: any) => {
            try {
              const verifyRes = await fetch(`${baseURL}/api/student/module-access/single-attempt/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ ...response, moduleKey }),
              })
              const verifyData = await verifyRes.json()
              if (!verifyData.success) throw new Error(verifyData.message || 'Payment verification failed')
              fetchBonusRemaining(m)
            } catch (e: any) {
              setBuyError(e.message || 'Payment verification failed. Contact support.')
            } finally {
              setBuyingAttemptFor(null)
            }
          },
          modal: { ondismiss: () => setBuyingAttemptFor(null) },
        }
        const razorpay = new (window as any).Razorpay(options)
        razorpay.on('payment.failed', (response: any) => {
          setBuyError(`Payment failed: ${response.error?.description || 'Unknown error'}`)
          setBuyingAttemptFor(null)
        })
        razorpay.open()
      })
      .catch((e) => { setBuyError(e.message || 'Failed to start payment'); setBuyingAttemptFor(null) })
  }

  // Reads the same --dash-* CSS vars StudentLayout sets for dark mode
  // (light-mode values as fallback), so this page re-themes along with
  // the rest of the portal without needing its own theme plumbing.
  const PAGE_BG     = 'var(--dash-page-bg, #f8fafc)'

  const [started, setStarted] = useState(false)
  const [mode, setMode] = useState<ModeType>('essay')
  const [prompt, setPrompt] = useState('')
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState<WritingFeedbackResult | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [fetchingPrompt, setFetchingPrompt] = useState(false)
  const [history, setHistory] = useState<WritingHistoryUI | null>(null)
  const [rawAttempts, setRawAttempts] = useState<WritingAttempt[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [timeLeft, setTimeLeft] = useState(30 * 60)
  const [idealExpanded, setIdealExpanded] = useState(false)
  const [feedbackTab, setFeedbackTab] = useState<'model' | 'mistakes' | 'overall'>('model')
  // Level-wise task bank
  const [level, setLevel] = usePracticeLevel()
  const [typeTab, setTypeTab] = useState<ModeType>('essay')
  const [view, setView] = useState<'overview' | 'tasks'>('overview')
  const [tasks, setTasks] = useState<WritingTaskSummary[] | null>(null)
  const [tasksError, setTasksError] = useState(false)
  const [task, setTask] = useState<ActiveTask | null>(null)
  const [taskError, setTaskError] = useState('')

  const editorRef = React.useRef<HTMLDivElement>(null)
  // Fill-in template for the loaded topic (POST /writing/scaffold); Beginner gets it in the editor.
  const [scaffold, setScaffold] = useState<ScaffoldPart[] | null>(null)
  const [scaffoldLoading, setScaffoldLoading] = useState(false)
  const [scaffoldFor, setScaffoldFor] = useState<unknown>(null)   // the task the outline request finished for
  const [templateOn, setTemplateOn] = useState(false)
  const [blanks, setBlanks] = useState<{ label: string; done: boolean }[]>([])   // template placeholders, ticked once filled
  const templateTextRef = React.useRef('')
  const autoFilledFor = React.useRef<unknown>(null)

  // ─── API functions ────────────────────────────────────────────────────────

  const resetSession = () => {
    setFeedback(null)
    setSubmitted(false)
    setText('')
    setPrompt('')
    setTask(null)
    setTaskError('')
    setScaffold(null)
    setTemplateOn(false)
    setBlanks([])
    templateTextRef.current = ''
    if (editorRef.current) editorRef.current.innerHTML = ''
  }
  const applyTask = (t: ActiveTask) => {
    setTask(t)
    setPrompt(t.prompt)
    setTimeLeft(t.timeMin * 60)
  }

  /** Quick AI practice: a fresh task of this type for the chosen level. */
  const startWriting = async (selectedMode?: ModeType) => {
    const m = selectedMode ?? mode
    if (!canWriteMode(m)) return
    setMode(m)
    setStarted(true)
    resetSession()
    setFetchingPrompt(true)
    try {
      const res = await fetch(`${baseURL}/writing/prompt/${m}?level=${level}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok || !data?.prompt) throw new Error()
      applyTask({
        mode: m, level, title: data.title || '', prompt: data.prompt, sourceText: data.sourceText || '',
        minWords: data.minWords || 0, maxWords: data.maxWords || WORD_LIMITS[m], timeMin: data.timeMin || 30,
      })
    } catch {
      setTaskError('We could not create a task right now. Try again in a moment.')
    } finally {
      setFetchingPrompt(false)
    }
  }

  /** A task from the admin bank (the attempt is counted when the student submits). */
  const startTask = async (t: WritingTaskSummary) => {
    if (!canWriteMode(t.mode)) return
    setMode(t.mode)
    setStarted(true)
    resetSession()
    setFetchingPrompt(true)
    try {
      const res = await fetch(`${baseURL}/writing/tasks/${t.id}`, { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || data.error)
      applyTask(data.task)
    } catch (e: any) {
      setTaskError(e?.message || 'We could not load this task. Try again.')
    } finally {
      setFetchingPrompt(false)
    }
  }

  const loadTasks = React.useCallback(async () => {
    if (!token) return
    setTasksError(false)
    try {
      const res = await fetch(`${baseURL}/writing/tasks?level=${level}`, { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error()
      setTasks(data.tasks || [])
    } catch {
      setTasks([])
      setTasksError(true)
    }
  }, [baseURL, token, level])
  useEffect(() => { setTasks(null); loadTasks() }, [loadTasks])

  const fetchWritingHistory = async () => {
    if (!token || !user?.id) return
    try {
      setLoadingHistory(true)
      const res = await fetch(`${baseURL}/writing/history/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Failed to fetch writing history')
      const data = await res.json()

      if (!Array.isArray(data) || data.length === 0) {
        setHistory({ attemptsUsed: 0, monthlyLimit: hasAccess ? PREMIUM_DEFAULT : 0, remainingAttempts: hasAccess ? PREMIUM_DEFAULT : 0, bestScore: null })
        setRawAttempts([])
        return
      }

      const latest = data[0]
      const attempts: WritingAttempt[] = latest.attempts || []
      // Trust the backend's stored limit as-is — it's already 0 for a
      // never-purchased student, or >0 if they bought a single attempt (see
      // moduleAccessRoutes.js single-attempt/verify), even without full
      // `hasAccess`. Clamping to 0 here whenever !hasAccess used to erase
      // that bonus.
      const monthlyLimit = latest.monthlyLimit ?? (hasAccess ? PREMIUM_DEFAULT : 0)
      const attemptsUsed = attempts.length
      const remainingAttempts = Math.max(monthlyLimit - attemptsUsed, 0)
      const bestScore = latest.summary?.bestScore ?? (attempts.length > 0 ? Math.max(...attempts.map((a: any) => a.score ?? 0)) : null)

      setHistory({ attemptsUsed, monthlyLimit, remainingAttempts, bestScore, trend: latest.summary?.trend })
      setRawAttempts(attempts)
    } catch (err) {
      console.error('Writing history error:', err)
    } finally {
      setLoadingHistory(false)
    }
  }

  useEffect(() => {
    if (token && user?.id) fetchWritingHistory()
  }, [token, user?.id])

  useEffect(() => {
    if (!started) return
    setTimeLeft(30 * 60)
    setIdealExpanded(false)
    setFeedbackTab('model')
    const id = setInterval(() => setTimeLeft(t => Math.max(t - 1, 0)), 1000)
    return () => clearInterval(id)
  }, [started])

  // Shared 30/month cap — only meaningful for a full-access student.
  // history.monthlyLimit already reflects full unlock (30) or 0 if never
  // purchased; a bonus is per-type now (bonusRemaining), not tracked here.
  const maxAllowedAttempts = history?.monthlyLimit ?? (hasAccess ? PREMIUM_DEFAULT : 0)
  // Can this specific writing type actually be started: full access with
  // attempts left in the shared pool, OR a bought-and-unused bonus for
  // just that type.
  const canWriteMode = (m: ModeType) =>
    (hasAccess && !!history && history.attemptsUsed < maxAllowedAttempts) || bonusRemaining[m] > 0
  const attemptsAvailable = canWriteMode(mode)
  const isLimitReached = !attemptsAvailable

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')} : ${String(s % 60).padStart(2, '0')}`
  const wordCount = text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0
  const charCount = text.length
  const wordLimit = task?.maxWords || WORD_LIMITS[mode]
  const minWords = task?.minWords || Math.max(0, wordLimit - 50)
  const modeCfg = MODES[mode]

  const isBeginner = (task?.level ?? level) === 'beginner'

  // Outline for the loaded topic — written by AI from the task itself.
  useEffect(() => {
    if (!task || !token) return
    let cancelled = false
    setScaffold(null)
    setScaffoldLoading(true)
    fetch(`${baseURL}/writing/scaffold`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(task.id ? { taskId: task.id } : { mode: task.mode, level: task.level, title: task.title, prompt: task.prompt, sourceText: task.sourceText }),
    })
      .then(r => r.json())
      .then(d => { if (!cancelled) setScaffold(d?.success && Array.isArray(d.parts) && d.parts.length ? d.parts : null) })
      .catch(() => { if (!cancelled) setScaffold(null) })
      .finally(() => { if (!cancelled) { setScaffoldLoading(false); setScaffoldFor(task) } })
    return () => { cancelled = true }
  }, [task, token, baseURL])

  /** Draw the template in the editor like a plain email; [Placeholders] are replaced by typing over them. */
  const renderTemplate = (el: HTMLDivElement, parts: ScaffoldPart[]) => buildTemplateDom(el, parts)

  const bracketHint = (t: string) => t.replace(/(^|[.!?]\s+)((?:Explain|Describe)\b[^.!?\[\]\n]*?\bin 1-2 sentences)\.?/gi, (_m: string, pre: string, ph: string) => `${pre}[${ph.replace(/\b\w/g, c => c.toUpperCase())}].`)

  /** Select a whole [Placeholder] so the next keystroke replaces it. */
  const selectPlaceholder = (node: Element | null) => {
    if (!node) return
    editorRef.current?.focus()
    const range = document.createRange()
    range.selectNodeContents(node)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  }
  const placeholderAtCaret = () => {
    const at = window.getSelection()?.anchorNode
    return (at instanceof Element ? at : at?.parentElement)?.closest('.wp-ph') ?? null
  }

  // Beginner help: put the fill-in-the-blanks outline into the editor.
  const insertTemplate = (ask = true) => {
    const el = editorRef.current
    if (!el) return
    if (ask && el.innerText.trim() && !window.confirm('Replace what you have written with a fresh template?')) return
    const parts = (scaffold ?? GUIDES[mode].template.split('\n\n').map((text, i, all) => ({ label: i === all.length - 1 && /regards/i.test(text) ? 'Sign-off' : '', text })))
      .map(pt => (/^\s*subject\s*:/i.test(pt.text) ? { ...pt, text: 'Subject: [Write A Short Subject Line]' } : { ...pt, text: bracketHint(pt.text) }))
    renderTemplate(el, parts)
    const phs = Array.from(el.querySelectorAll<HTMLElement>('.wp-ph'))
    phs.forEach((ph, i) => { ph.dataset.i = String(i) })
    setBlanks(phs.map(ph => ({ label: (ph.dataset.ph || '').replace(/^\[|\]$/g, ''), done: false })))
    templateTextRef.current = parts.map(pt => frameParts(pt.text).map(x => (x.blank ? '___' : x.text)).join('')).join('\n')
    setTemplateOn(true)
    setText(el.innerText)
    selectPlaceholder(el.querySelector('.wp-ph'))
  }

  // Beginner: once the outline is ready (or could not be made), fill an empty editor with it.
  useEffect(() => {
    if (!task || !isBeginner || scaffoldFor !== task || submitted || autoFilledFor.current === task) return
    autoFilledFor.current = task
    if (editorRef.current && !editorRef.current.innerText.trim()) insertTemplate(false)
  }, [task, isBeginner, scaffoldFor, submitted]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Editor input: a placeholder the student typed over becomes plain text (their words). */
  const onEditorInput = () => {
    const el = editorRef.current
    if (!el) return
    el.querySelectorAll<HTMLElement>('.wp-ph').forEach(ph => {
      if (ph.textContent === ph.dataset.ph) return
      const typed = ph.textContent || ''
      const hadCaret = ph.contains(window.getSelection()?.anchorNode ?? null)
      if (!typed) { ph.remove(); return }
      const node = document.createTextNode(typed)
      ph.replaceWith(node)
      if (hadCaret) {
        const range = document.createRange()
        range.setStart(node, typed.length)
        range.collapse(true)
        const sel = window.getSelection()
        sel?.removeAllRanges()
        sel?.addRange(range)
      }
    })
    const left = new Set(Array.from(el.querySelectorAll<HTMLElement>('.wp-ph')).map(ph => ph.dataset.i))
    setBlanks(bs => (bs.some((b, i) => b.done !== !left.has(String(i))) ? bs.map((b, i) => ({ ...b, done: !left.has(String(i)) })) : bs))
    setText(el.innerText ?? '')
  }

  /** Clicking a placeholder selects it, so typing replaces it. */
  const onEditorMouseUp = () => {
    const sel = window.getSelection()
    if (sel && sel.isCollapsed) selectPlaceholder(placeholderAtCaret())
  }

  /** Tab jumps to the next placeholder (Shift+Tab to the previous one). */
  const onEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return
    const all = Array.from(editorRef.current?.querySelectorAll('.wp-ph') || [])
    if (!all.length) return
    e.preventDefault()
    const cur = placeholderAtCaret()
    const anchor = window.getSelection()?.anchorNode
    let i = cur ? all.indexOf(cur) : -1
    if (i < 0 && anchor) {
      // first placeholder after the caret
      i = all.findIndex(ph => !!(anchor.compareDocumentPosition(ph) & Node.DOCUMENT_POSITION_FOLLOWING)) - 1
    }
    const next = e.shiftKey ? all[Math.max(0, i - 1)] : all[Math.min(all.length - 1, i + 1)] ?? all[0]
    selectPlaceholder(next)
  }

  const applyFmt = (cmd: string, val?: string) => {
    editorRef.current?.focus()
    document.execCommand(cmd, false, val)
    setText(editorRef.current?.innerText ?? '')
  }

  const toolbarBtnStyle: React.CSSProperties = {
    width: 26, height: 26, borderRadius: 5, border: '1px solid transparent',
    background: 'transparent', cursor: 'pointer', display: 'flex',
    alignItems: 'center', justifyContent: 'center', color: '#475569',
  }

  const handleSubmit = async () => {
    if (!text.trim()) return alert('Please write your response first!')
    if (submitted) return
    const emptyBlanks = editorRef.current
      ? editorRef.current.querySelectorAll('.wp-ph').length
      : 0
    if (emptyBlanks && !window.confirm(`${emptyBlanks} [placeholder]${emptyBlanks > 1 ? 's are' : ' is'} not filled in yet. Submit anyway?`)) return
    setLoading(true)
    try {
      const res = await fetch(`${baseURL}/writing/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          studentId: user?.id, mode, prompt, text,
          level: task?.level ?? level, taskId: task?.id, title: task?.title,
          sourceText: task?.id ? undefined : task?.sourceText,
          templateText: templateOn ? templateTextRef.current : undefined,
        }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setFeedback({
        score: data.score,
        corrections: data.feedback?.corrections,
        idealAnswer: data.feedback?.idealAnswer,
        feedback: data.feedback?.feedback,
      })
      setSubmitted(true)
      fetchWritingHistory()
      fetchBonusRemaining(mode)
      if (task?.id) loadTasks()
    } catch (err) {
      console.error('Error submitting writing:', err)
    } finally {
      setLoading(false)
    }
  }

  const restartPractice = () => {
    setStarted(false)
    resetSession()
  }

  /** Bank task → the next task of the same type; quick practice → a fresh AI task. */
  const fetchNewTopic = () => {
    if (task?.id) {
      const nx = nextTaskAfter(task.id)
      if (nx) startTask(nx)
    } else startWriting(mode)
  }

  const getScoreVariant = (score: number) => score >= 80 ? 'success' : score >= 60 ? 'warning' : 'danger'

  const getScoreFeedback = (score: number) => {
    if (score >= 90) return 'Excellent!'
    if (score >= 80) return 'Very Good!'
    if (score >= 70) return 'Good!'
    if (score >= 60) return 'Fair'
    return 'Needs Improvement'
  }

  const formatParagraphs = (t?: string) => {
    if (!t) return null
    return t.split(/\n+/).filter(p => p.trim()).map((p, i) => <p key={i} className="mb-2">{p}</p>)
  }

  /** Sentences of one long paragraph, grouped: opening alone, a "Thank you…" line alone, the rest two by two. */
  const groupSentences = (t: string) => {
    const s = t.split(/(?<=[.!?])\s+(?=[A-Z"'])/).map(x => x.trim()).filter(Boolean)
    if (s.length <= 2) return [t]
    const out: string[] = [s[0]]
    let buf: string[] = []
    s.slice(1).forEach(x => {
      if (/^(thank|i look forward|looking forward)/i.test(x)) { if (buf.length) out.push(buf.join(' ')); buf = []; out.push(x); return }
      buf.push(x)
      if (buf.length === 2) { out.push(buf.join(' ')); buf = [] }
    })
    if (buf.length) out.push(buf.join(' '))
    return out
  }

  /** Split an AI answer into subject · greeting · paragraphs · sign-off (works on one-line answers too). */
  const splitDocument = (raw: string) => {
    let t = raw.replace(/\r/g, '').trim()
    let subject = ''
    const sm = t.match(/^\s*subject\s*:\s*/i)
    if (sm) {
      t = t.slice(sm[0].length)
      const nl = t.indexOf('\n')
      const g0 = t.slice(1).search(/\b(Dear|Hi|Hello|To whom)\b/i)
      const end = nl >= 0 ? nl : g0 < 0 ? -1 : g0 + 1
      if (end > 0) { subject = t.slice(0, end).trim(); t = t.slice(end).trim() } else { subject = t.trim(); t = '' }
    }
    let greeting = ''
    const gm = t.match(/^(Dear|Hi|Hello|To whom)[^,\n]*,/i)
    if (gm) { greeting = gm[0]; t = t.slice(gm[0].length).trim() }
    let signoff: string[] = []
    const so = t.search(/\b(Best regards|Kind regards|Warm regards|Thanks and regards|With regards|Regards|Yours sincerely|Yours faithfully|Yours truly|Sincerely)\s*,/i)
    if (so >= 0 && (greeting || subject)) {
      const tail = t.slice(so).trim()
      t = t.slice(0, so).trim()
      const c = tail.indexOf(',')
      signoff = [tail.slice(0, c + 1), ...tail.slice(c + 1).split('\n')].map(x => x.trim()).filter(Boolean)
    }
    let paras = t.split(/\n\s*\n|\n/).map(x => x.trim()).filter(Boolean)
    if (paras.length === 1) paras = groupSentences(paras[0])
    return { subject, greeting, paras, signoff }
  }

  const renderStructured = (text: string) => {
    if (!text) return null
    const { subject, greeting, paras, signoff } = splitDocument(text)
    return (
      <div className="wp-doc">
        {subject && (
          <div className="wp-doc-head">
            <span>Subject</span>
            <b>{subject}</b>
          </div>
        )}
        <div className="wp-doc-body">
          {greeting && <p className="wp-doc-greet">{greeting}</p>}
          {paras.map((p, i) => <p key={i}>{p}</p>)}
        </div>
        {signoff.length > 0 && (
          <div className="wp-doc-foot">
            {signoff.map((l, i) => <div key={i} className={i ? 'wp-doc-name' : ''}>{l}</div>)}
          </div>
        )}
      </div>
    )
  }

  // ─── Derived values ───────────────────────────────────────────────────────

  const normalizeScore = (s: number) => s <= 10 ? s * 10 : s
  const rating = (v: number | null) =>
    v === null ? { text: 'Not started', fg: '#64748b', bg: '#f1f5f9' }
      : v >= 80 ? { text: 'Excellent', fg: '#15803d', bg: '#dcfce7' }
      : v >= PASS ? { text: 'Good', fg: '#1d4ed8', bg: '#dbeafe' }
      : { text: 'Keep going', fg: '#c2410c', bg: '#ffedd5' }

  // ─── Task bank (level-wise) ───────────────────────────────────────────────
  const levelName = LEVEL_NAME[level] ?? 'Beginner'
  const tasksOf = (m: ModeType) => (tasks ?? []).filter(t => t.mode === m)
  const doneOf = (m: ModeType) => tasksOf(m).filter(t => t.attempts > 0).length
  const visibleTasks = tasksOf(typeTab)
  const nextUp = visibleTasks.find(t => !t.attempts) ?? visibleTasks.find(t => (t.bestPercent ?? 0) < PASS) ?? visibleTasks[0]
  function nextTaskAfter(id: string) {
    const cur = (tasks ?? []).find(t => t.id === id)
    const list = cur ? tasksOf(cur.mode) : []
    const i = list.findIndex(t => t.id === id)
    if (i < 0) return undefined
    return list.slice(i + 1).find(t => (t.bestPercent ?? 0) < PASS) ?? list[i + 1]
  }
  // Sidebar / scores table: open that writing type (levels + tasks)
  const openType = (m: ModeType) => {
    setTypeTab(m)
    setView('tasks')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // ─── JSX ──────────────────────────────────────────────────────────────────

  const questionBlock = (
    <>
      {/* Topic Card */}
      <div style={{ background: '#f8fafc', borderRadius: 14, padding: '14px 16px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#6c63ff', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 8 }}>{task?.id ? 'Your Task' : "Today's Topic"}</div>
            {fetchingPrompt ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#6c63ff', fontSize: '0.85rem' }}>
                <Spinner animation="border" size="sm" /> {mode === 'summary' ? 'Preparing the text and your task…' : 'Preparing your task…'}
              </div>
            ) : taskError ? (
              <div style={{ color: '#dc2626', fontSize: '0.85rem' }}>{taskError}</div>
            ) : (
              <>
                <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#6c63ff', lineHeight: 1.35, marginBottom: 6 }}>
                  {task?.title || prompt.split(/[.!?\n]/)[0]?.trim() || prompt}
                </div>
                <div style={{ fontSize: '0.84rem', color: '#334155', lineHeight: 1.65, whiteSpace: 'pre-line' }}>{prompt}</div>
              </>
            )}
          </div>
          <div style={{ flexShrink: 0, width: 56, height: 56, borderRadius: 14, background: modeCfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <modeCfg.Icon style={{ fontSize: '1.5rem', color: modeCfg.color }} />
          </div>
        </div>
        {/* Info pills */}
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 12 }}>
          {[`Level: ${LEVEL_NAME[task?.level ?? level]}`, `Words: ${minWords}–${wordLimit}`, `Time: ${task?.timeMin ?? 30} minutes`, 'Focus: Ideas, Structure, Language, Coherence'].map(p => (
            <span key={p} style={{ fontSize: '0.7rem', fontWeight: 600, color: '#475569', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 20, padding: '4px 11px' }}>{p}</span>
          ))}
        </div>
      </div>

      {/* Text to summarise / situation (bank + AI summary tasks) */}
      {!fetchingPrompt && task?.sourceText && (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 14, background: '#fff', flexShrink: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 16px', borderBottom: '1px solid #f1f5f9', fontSize: '0.7rem', fontWeight: 700, color: modeCfg.color, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            <span>{mode === 'summary' ? 'Text to summarise' : 'Situation'}</span>
            <span style={{ color: '#94a3b8' }}>{task.sourceText.split(/\s+/).filter(Boolean).length} words</span>
          </div>
          <div style={{ maxHeight: 280, overflowY: 'auto', padding: '12px 16px', fontSize: '0.86rem', lineHeight: 1.75, color: '#1e293b' }}>
            {task.sourceText.split(/\n\s*\n|\n/).filter(x => x.trim()).map((x, k) => <p key={k} style={{ margin: '0 0 10px' }}>{x}</p>)}
          </div>
        </div>
      )}
    </>
  )

  return (
    <Container fluid style={{ padding: 0, background: PAGE_BG, minHeight: '100vh' }}>

      {/* ════ START SCREEN ════ */}
      <style>{WX_CSS}</style>
      <div className="wp-layout">

        {/* Sidebar — one card per writing type */}
        <aside className="wp-side">
          <button type="button" className={`wp-side-head ${view === 'overview' ? 'is-on' : ''}`} onClick={() => setView('overview')}><FaFeatherAlt /> Writing Practice</button>
          {(Object.entries(MODES) as [ModeType, ModeConfig][]).map(([key, cfg]) => (
            <div key={key} role="button" tabIndex={0} aria-pressed={view === 'tasks' && typeTab === key}
              className={`wp-side-card ${view === 'tasks' && typeTab === key ? 'is-on' : ''}`} style={{ ['--tc' as any]: cfg.color, ['--tb' as any]: cfg.bg }}
              onClick={() => openType(key)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openType(key) } }}>
              <div className="wp-side-top"><span className="wp-side-ico"><cfg.Icon /></span><b>{cfg.label}</b></div>
              <p>{cfg.desc}</p>
              <span className="wp-side-go"><FaArrowRight /></span>
            </div>
          ))}
        </aside>

        {/* MAIN */}
        <div className="wp-main-col">

          {view === 'overview' && (<>
          {/* Hero Card */}
          <div style={{ background: 'linear-gradient(120deg, #fff7f0 0%, #ffedd5 45%, #fed7aa 75%, #fb923c 100%)', border: '1px solid #fdba74', borderRadius: 16, padding: '18px 28px', minHeight: 170, display: 'flex', alignItems: 'center', justifyContent: 'space-between', overflow: 'hidden', position: 'relative' }}>

            {/* Watermark dot grid */}
            <div style={{ position: 'absolute', inset: 0, opacity: 0.12, backgroundImage: 'radial-gradient(circle, #c2410c 1.5px, transparent 1.5px)', backgroundSize: '20px 20px', pointerEvents: 'none' }} />

            {/* Watermark text */}
            <div style={{ position: 'absolute', right: 220, top: '50%', transform: 'translateY(-50%) rotate(-18deg)', fontSize: 96, fontWeight: 900, color: 'rgba(234,88,12,0.07)', letterSpacing: -4, pointerEvents: 'none', userSelect: 'none', lineHeight: 1 }}>WRITE</div>

            {/* Watermark rings */}
            <div style={{ position: 'absolute', right: 180, bottom: -40, width: 180, height: 180, borderRadius: '50%', border: '2px solid rgba(234,88,12,0.1)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', right: 200, bottom: -60, width: 240, height: 240, borderRadius: '50%', border: '2px solid rgba(234,88,12,0.06)', pointerEvents: 'none' }} />

            <div style={{ position: 'relative', zIndex: 1 }}>
              <h2 style={{ fontWeight: 800, fontSize: '1.6rem', color: '#0f172a', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                Writing Practice
                {!hasAccess && (
                  <span title="Unlock this module, or subscribe to a full plan" style={{ fontSize: '0.68rem', fontWeight: 800, background: '#ea580c', color: '#fff', borderRadius: 20, padding: '4px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    🔒 PREMIUM MODULE
                  </span>
                )}
              </h2>
              <p style={{ color: '#7c3d12', fontSize: '0.88rem', marginBottom: 12, lineHeight: 1.5 }}>
                Practice daily. Improve steadily. Excel confidently.
              </p>
              {/* the features and, without the module, its prices share one row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
                  {[
                    { Icon: FaLayerGroup, label: 'Level-wise Practice', sub: 'From simple tasks to\nprofessional writing' },
                    { Icon: FaChartLine,  label: 'Track Progress',      sub: 'See your scores improve\nlevel by level' },
                  ].map(({ Icon: BIcon, label, sub }) => (
                    <div key={label} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,122,0,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <BIcon style={{ color: '#ea580c', fontSize: 16 }} />
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{label}</div>
                        <div style={{ fontSize: 11, color: '#7c3d12', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
                {!hasAccess && (() => {
                  const price6 = (moduleInfo?.plans?.['6months'] ?? 19900) / 100
                  const price12 = (moduleInfo?.plans?.['12months'] ?? 34900) / 100
                  const betterValue = price12 / 12 < price6 / 6
                  const isBusy = buyingPlan === selectedPlan
                  return (
                    <div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 0, background: '#fff', border: '1px solid #fdba74', borderRadius: 10, padding: 4 }}>
                        {(['6months', '12months'] as const).map((plan) => {
                          const price = plan === '6months' ? price6 : price12
                          const active = selectedPlan === plan
                          const highlight = plan === '12months' && betterValue
                          return (
                            <button
                              key={plan}
                              onClick={() => setSelectedPlan(plan)}
                              style={{
                                position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1,
                                padding: '6px 14px', borderRadius: 7, minWidth: 78,
                                border: active ? '1.5px solid #ea580c' : '1.5px solid transparent', cursor: 'pointer',
                                background: active ? '#fff7ed' : 'transparent',
                              }}
                            >
                              {highlight && (
                                <span style={{
                                  position: 'absolute', top: -8, right: -4, background: '#16a34a', color: '#fff', fontSize: 8.5,
                                  fontWeight: 700, letterSpacing: 0.2, borderRadius: 10, padding: '2px 5px', whiteSpace: 'nowrap',
                                }}>
                                  BEST
                                </span>
                              )}
                              <span style={{ fontSize: 10.5, fontWeight: 700, color: active ? '#ea580c' : '#999', whiteSpace: 'nowrap' }}>
                                {plan === '6months' ? '6 Months' : '12 Months'}
                              </span>
                              <span style={{ fontSize: 14, fontWeight: 800, color: '#1a1a1a' }}>₹{price}</span>
                            </button>
                          )
                        })}
                        <button
                          onClick={() => buyModule(selectedPlan)}
                          disabled={!!buyingPlan || !moduleInfo}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 6, background: '#ea580c', border: 'none', color: '#fff',
                            borderRadius: 7, padding: '9px 18px', fontSize: 12.5, fontWeight: 700, marginLeft: 6,
                            cursor: buyingPlan ? 'not-allowed' : 'pointer', opacity: buyingPlan && !isBusy ? 0.5 : 1,
                          }}
                        >
                          {isBusy ? 'Processing…' : 'Buy Now'}
                        </button>
                      </div>
                      {buyError && <div style={{ color: '#dc2626', fontSize: 11.5, marginTop: 6 }}>{buyError}</div>}
                    </div>
                  )
                })()}
              </div>
            </div>

            {/* Illustration */}
            <div style={{ flexShrink: 0, position: 'relative', width: 220, height: 170, margin: '-16px 0', transform: 'scale(0.8)', transformOrigin: 'right center', userSelect: 'none', zIndex: 1 }}>
              {/* Notebook body */}
              <div style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 110, height: 148, background: 'linear-gradient(145deg, #5a52d5, #3730a3)', borderRadius: 12, boxShadow: '5px 6px 28px rgba(99,88,255,0.35)', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 18px', gap: 8 }}>
                {[100, 80, 65, 50].map((w, i) => (
                  <div key={i} style={{ height: 3.5, background: 'rgba(255,255,255,0.45)', borderRadius: 2, width: `${w}%` }} />
                ))}
                {/* Spine */}
                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 14, background: 'rgba(0,0,0,0.18)', borderRadius: '12px 0 0 12px' }} />
                {/* Watermark "W" on notebook */}
                <div style={{ position: 'absolute', bottom: 8, right: 10, fontSize: 28, fontWeight: 900, color: 'rgba(255,255,255,0.08)', lineHeight: 1 }}>W</div>
              </div>
              {/* Pen */}
              <div style={{ position: 'absolute', right: 90, top: 4, transform: 'rotate(-38deg)', transformOrigin: 'bottom center' }}>
                <FaPenAlt style={{ fontSize: '2.6rem', color: '#0f172a', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))' }} />
              </div>
              {/* Floating envelope bubble */}
              <div style={{ position: 'absolute', left: 4, top: 8, width: 34, height: 34, borderRadius: '50%', background: '#fff', boxShadow: '0 3px 10px rgba(234,88,12,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FaEnvelope style={{ fontSize: '0.9rem', color: '#ff6b00' }} />
              </div>
              {/* Floating edit bubble */}
              <div style={{ position: 'absolute', left: 18, bottom: 8, width: 30, height: 30, borderRadius: '50%', background: '#fff', boxShadow: '0 3px 10px rgba(234,88,12,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FaEdit style={{ fontSize: '0.8rem', color: '#ff6b00' }} />
              </div>
            </div>
          </div>

          {/* Your Scores — one row per writing type */}
          <div className="wp-scores">
            <div className="wp-scores-head">
              <span className="wp-scores-ico"><FaChartLine /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>Your Scores</b>
                <small>Best and latest score in every writing type. Pick a type on the left to practise.</small>
              </div>
              {history && (
                <span className="wp-scores-pill">{Math.min(history.attemptsUsed, maxAllowedAttempts)} / {maxAllowedAttempts} attempts used this month</span>
              )}
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>{['Writing type', 'Progress', 'Best score', 'Last score', 'Performance', ''].map((h, i) => <th key={i}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {(Object.entries(MODES) as [ModeType, ModeConfig][]).map(([key, cfg]) => {
                    const list = tasksOf(key)
                    const done = doneOf(key)
                    const scores = rawAttempts.filter(a => a.mode === key).map(a => normalizeScore(a.score ?? 0))
                    const best = scores.length ? Math.max(...scores) : null
                    const last = scores.length ? scores[scores.length - 1] : null
                    const r = rating(best)
                    const isBuying = buyingAttemptFor === key
                    return (
                      <tr key={key} style={{ ['--tc' as any]: cfg.color, ['--tb' as any]: cfg.bg }}>
                        <td>
                          <div className="wp-sec">
                            <span className="wp-sec-ico"><cfg.Icon /></span>
                            <div><b>{cfg.label}</b><small>{scores.length} written · 3 levels</small></div>
                          </div>
                        </td>
                        <td style={{ minWidth: 190 }}>
                          <b className="wp-main">{tasks === null ? '--' : list.length ? `${done} / ${list.length} tasks` : 'No tasks yet'}</b>
                          <small className="wp-sub">{levelName} level</small>
                          {list.length > 0 && <div className="wp-bar"><i style={{ width: `${Math.round((done / list.length) * 100)}%` }} /></div>}
                        </td>
                        <td>
                          {best === null ? <span className="wp-none">--</span> : (
                            <div>
                              <span className="wp-best">{best}</span><span className="wp-pct">%</span>
                              <div className="wp-bar is-small"><i style={{ width: `${best}%` }} /></div>
                            </div>
                          )}
                        </td>
                        <td>{last === null ? <span className="wp-none">--</span> : <><span className="wp-last">{last}</span><span className="wp-pct">%</span></>}</td>
                        <td><span className="wp-rate" style={{ color: r.fg, background: r.bg }}>{r.text}</span></td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {canWriteMode(key) ? (
                            <button type="button" className="wp-go" onClick={() => openType(key)}>
                              {best === null ? 'Start' : 'Practice'} <FaArrowRight size={10} />
                            </button>
                          ) : (
                            <button type="button" className="wp-try" disabled={isBuying} onClick={() => buySingleAttempt(key)} title={`Try 1 ${cfg.label} attempt without committing to a plan`}>
                              {isBuying ? 'Processing…' : <>Try once · ₹{SINGLE_ATTEMPT_PRICE_RUPEES}</>}
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          </>)}

          {view === 'tasks' && (<>
          {/* Writing-type header — levels and tasks live only here, not on the overview */}
          <div className="wp-type-head" style={{ ['--tc' as any]: MODES[typeTab].color, ['--tb' as any]: MODES[typeTab].bg }}>
            <button type="button" className="wp-back" onClick={() => setView('overview')}><FaArrowLeft size={10} /> All writing types</button>
            <div className="wp-type-row">
              <span className="wp-type-ico">{React.createElement(MODES[typeTab].Icon)}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2>{MODES[typeTab].label}</h2>
                <p>{MODES[typeTab].desc} Pick a level, then a task.</p>
              </div>
              {!canWriteMode(typeTab) && (
                <button type="button" className="wp-try" disabled={buyingAttemptFor === typeTab} onClick={() => buySingleAttempt(typeTab)}>
                  {buyingAttemptFor === typeTab ? 'Processing…' : <>Try once · ₹{SINGLE_ATTEMPT_PRICE_RUPEES}</>}
                </button>
              )}
            </div>
          </div>
          {/* Level → writing type → tasks (admin bank: /eklavadmin/writing-tasks) */}
          <div className="wx" id="wx-tasks">
            <LevelPicker
              value={level}
              onChange={setLevel}
              color="#ff7a00"
              subtitle="Tasks, word limits and AI scoring follow the level you choose"
              descriptions={{
                beginner: 'Short everyday tasks with simple words',
                intermediate: 'Longer tasks with reasons and examples',
                advanced: 'Professional tasks that argue and persuade',
              }}
            />

            <div className="wx-head">
              <div>
                <h3>{levelName} {MODES[typeTab].label} Tasks</h3>
                <p>
                  {tasks === null ? 'Loading tasks…'
                    : visibleTasks.length ? <>{visibleTasks.length} task{visibleTasks.length === 1 ? '' : 's'} · {doneOf(typeTab)} done · pass mark {PASS}%</>
                    : 'New tasks for this level are on the way.'}
                </p>
              </div>
              {visibleTasks.length > 0 && (
                <button type="button" className="wx-ai" onClick={() => startWriting(typeTab)} disabled={!canWriteMode(typeTab)} title="A brand-new AI task every time">
                  <FaMagic size={11} /> Quick AI practice
                </button>
              )}
            </div>

            {tasks === null ? (
              <div className="wx-grid">{Array.from({ length: 3 }, (_, i) => <div key={i} className="wx-card is-skeleton" />)}</div>
            ) : visibleTasks.length === 0 ? (
              <div className="wx-empty">
                <span className="wx-empty-ico" style={{ color: MODES[typeTab].color, background: MODES[typeTab].bg }}>{React.createElement(MODES[typeTab].Icon)}</span>
                <b>{tasksError ? 'Tasks could not be loaded' : `${levelName} ${MODES[typeTab].label.toLowerCase()} tasks are being added`}</b>
                <p>{tasksError ? 'Check your connection and try again.' : 'Meanwhile, practise with a fresh AI task at this level — new every time.'}</p>
                {tasksError
                  ? <button type="button" className="wx-btn" onClick={loadTasks}><FaRedo size={11} /> Try again</button>
                  : <button type="button" className="wx-btn is-primary" onClick={() => startWriting(typeTab)} disabled={!canWriteMode(typeTab)}><FaMagic size={11} /> Start AI practice</button>}
              </div>
            ) : (
              <div className="wx-grid">
                {visibleTasks.map((t, i) => {
                  const cfg = MODES[t.mode]
                  const passed = (t.bestPercent ?? 0) >= PASS
                  return (
                    <div key={t.id} className={`wx-card ${nextUp?.id === t.id ? 'is-next' : ''}`} style={{ ['--tc' as any]: cfg.color, ['--tb' as any]: cfg.bg }}>
                      <div className="wx-card-top">
                        <span className="wx-card-ico"><cfg.Icon /></span>
                        <span className="wx-card-no">Task {i + 1}</span>
                        {t.attempts > 0
                          ? <span className={`wx-badge ${passed ? 'is-pass' : 'is-try'}`}>{passed ? <FaCheckCircle size={9} /> : null} Best {t.bestPercent}%</span>
                          : nextUp?.id === t.id ? <span className="wx-badge is-next">Up next</span> : <span className="wx-badge">New</span>}
                      </div>
                      <b className="wx-card-title">{t.title}</b>
                      <p className="wx-card-text">{t.promptPreview}{t.promptPreview.length >= 150 ? '…' : ''}</p>
                      <span className="wx-card-meta">{t.minWords}–{t.maxWords} words · <FaRegClock size={9} /> {t.timeMin} min</span>
                      <div className="wx-card-foot">
                        <span>{t.attempts ? `${t.attempts} attempt${t.attempts === 1 ? '' : 's'} · last ${t.lastPercent}%` : 'Not written yet'}</span>
                        <button type="button" className={`wx-btn ${t.attempts ? '' : 'is-primary'}`} onClick={() => startTask(t)} disabled={!canWriteMode(t.mode)}>
                          {t.attempts ? <><FaRedo size={10} /> Rewrite</> : <><FaPlay size={9} /> Start</>}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {visibleTasks.length > 0 && (
              <button type="button" className="wx-start" onClick={() => nextUp && startTask(nextUp)} disabled={!nextUp || !canWriteMode(typeTab)}>
                <FaPlay size={13} />
                {!canWriteMode(typeTab) ? (!hasAccess ? 'Locked — unlock Writing Practice to start' : 'Monthly limit reached') : `Start ${nextUp?.attempts ? 'again' : 'next task'}: ${nextUp?.title ?? ''}`}
              </button>
            )}
            <p className="wx-foot-note">Each task you submit uses one of your monthly writing attempts{history ? ` (${history.remainingAttempts} left this month)` : ''}.</p>
          </div>
          </>)}
        </div>
      </div>

      {/* ════ WRITING PRACTICE MODAL ════ */}
      <Modal show={started} fullscreen onHide={restartPractice} className="writing-practice-modal">

        {/* ── Header ── */}
        <Modal.Header closeButton style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '10px 20px', minHeight: 58 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: modeCfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <modeCfg.Icon style={{ fontSize: '1rem', color: modeCfg.color }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a', lineHeight: 1.2 }}>{modeCfg.label}</div>
                <div style={{ fontSize: '0.71rem', color: '#64748b' }}>{LEVEL_NAME[task?.level ?? level]} level · {task?.id ? 'Task bank' : 'Quick AI practice'}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginRight: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <div style={{ fontSize: '0.64rem', color: '#64748b', lineHeight: 1, marginBottom: 2 }}>Time Left</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FaClock style={{ fontSize: '1rem', color: timeLeft < 300 ? '#dc2626' : '#6c63ff' }} />
                  <div style={{ fontWeight: 800, fontSize: '1.25rem', color: timeLeft < 300 ? '#dc2626' : '#6c63ff', lineHeight: 1, letterSpacing: 2, fontVariantNumeric: 'tabular-nums' }}>
                    {formatTime(timeLeft)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Modal.Header>

        {/* ── Body: Two Columns ── */}
        {/* row-reverse: the answer sits on the right, the question / feedback on the left */}
        <Modal.Body style={{ padding: 0, display: 'flex', flexDirection: 'row-reverse', overflow: 'hidden', height: 'calc(100vh - 58px)' }}>

          {/* ── Writing Panel (shown on the right) ── */}
          <div className="wp-scroll-col" style={{ width: '54%', overflowY: 'auto', borderLeft: '1px solid #e2e8f0', padding: '20px 22px', background: '#fff', display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Answer Section */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>Your Answer</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.72rem', color: '#16a34a' }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
                  Auto-saving...
                </span>
              </div>

              {(templateOn || (isBeginner && scaffoldLoading)) && (
                <div className="wp-legend">
                  {scaffoldLoading && !templateOn
                    ? <span><Spinner animation="border" size="sm" style={{ width: 11, height: 11, borderWidth: 2 }} /> Preparing a template for this topic…</span>
                    : <>
                        <span><span className="wp-ph-demo">[Placeholder]</span> click and type your own words</span>
                        <span style={{ color: '#94a3b8' }}>· Tab jumps to the next one</span>
                        {isBeginner && !submitted && (
                          <button type="button" className="wp-reset" onClick={() => insertTemplate()}>
                            <FaRedo /> Reset template
                          </button>
                        )}
                      </>}
                </div>
              )}

              {/* Toolbar */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px 10px 0 0', padding: '5px 8px', display: 'flex', alignItems: 'center', gap: 1, background: '#f8fafc', flexWrap: 'wrap' }}>
                {([{ I: FaUndoAlt, c: 'undo', t: 'Undo' }, { I: FaRedoAlt, c: 'redo', t: 'Redo' }] as {I: React.ElementType; c: string; t: string}[]).map(({ I, c, t }) => (
                  <button key={c} title={t} onClick={() => applyFmt(c)} style={toolbarBtnStyle}><I style={{ fontSize: '0.65rem' }} /></button>
                ))}
                <div style={{ width: 1, height: 16, background: '#e2e8f0', margin: '0 4px' }} />
                <select style={{ height: 24, border: '1px solid #e2e8f0', borderRadius: 6, padding: '0 5px', fontSize: '0.7rem', color: '#475569', background: '#fff', cursor: 'pointer' }}>
                  <option>Paragraph</option><option>Heading 1</option><option>Heading 2</option>
                </select>
                <div style={{ width: 1, height: 16, background: '#e2e8f0', margin: '0 4px' }} />
                {([{ I: FaBold, c: 'bold' }, { I: FaItalic, c: 'italic' }, { I: FaUnderline, c: 'underline' }] as {I: React.ElementType; c: string}[]).map(({ I, c }) => (
                  <button key={c} onClick={() => applyFmt(c)} style={toolbarBtnStyle}><I style={{ fontSize: '0.65rem' }} /></button>
                ))}
                <div style={{ width: 1, height: 16, background: '#e2e8f0', margin: '0 4px' }} />
                {([{ I: FaListUl, c: 'insertUnorderedList' }, { I: FaListOl, c: 'insertOrderedList' }] as {I: React.ElementType; c: string}[]).map(({ I, c }) => (
                  <button key={c} onClick={() => applyFmt(c)} style={toolbarBtnStyle}><I style={{ fontSize: '0.65rem' }} /></button>
                ))}
                <div style={{ width: 1, height: 16, background: '#e2e8f0', margin: '0 4px' }} />
                {([{ I: FaAlignLeft, c: 'justifyLeft' }, { I: FaAlignCenter, c: 'justifyCenter' }, { I: FaAlignRight, c: 'justifyRight' }] as {I: React.ElementType; c: string}[]).map(({ I, c }) => (
                  <button key={c} onClick={() => applyFmt(c)} style={toolbarBtnStyle}><I style={{ fontSize: '0.65rem' }} /></button>
                ))}
                <div style={{ width: 1, height: 16, background: '#e2e8f0', margin: '0 4px' }} />
                <button onClick={() => { const u = window.prompt('URL'); if (u) applyFmt('createLink', u) }} style={toolbarBtnStyle}><FaLink style={{ fontSize: '0.65rem' }} /></button>
              </div>

              {/* Content-editable Editor */}
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={onEditorInput}
                onKeyDown={onEditorKeyDown}
                onMouseUp={onEditorMouseUp}
                onPaste={e => e.preventDefault()}
                onCopy={e => e.preventDefault()}
                onCut={e => e.preventDefault()}
                onContextMenu={e => e.preventDefault()}
                data-placeholder={`Start writing your ${mode} here… Express your thoughts clearly and creatively.`}
                style={{ minHeight: 280, border: '1px solid #e2e8f0', borderTop: 'none', borderRadius: '0 0 10px 10px', padding: '14px 16px', fontSize: '0.9rem', lineHeight: 1.78, color: '#1e293b', outline: 'none', overflowY: 'auto', userSelect: 'none' }}
              />

              {/* Word count footer */}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '0.73rem', color: '#64748b' }}>
                <span>Words: {wordCount} | Characters: {charCount}</span>
                <span style={{ fontWeight: 600, color: wordCount > wordLimit ? '#dc2626' : '#64748b' }}>
                  {wordCount} / {wordLimit} Words
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                disabled={loading || !text.trim() || isLimitReached || submitted}
                onClick={handleSubmit}
                style={{ flex: 1, padding: '10px 0', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #ff6a00, #ff9a3c)', color: '#fff', fontSize: '0.85rem', fontWeight: 700, cursor: loading || !text.trim() || isLimitReached || submitted ? 'not-allowed' : 'pointer', opacity: loading || !text.trim() || isLimitReached || submitted ? 0.5 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}
              >
                {loading ? <><Spinner animation="border" size="sm" /> Evaluating…</> : submitted ? <><FaCheckCircle /> Submitted</> : <><FaCheckCircle /> Submit</>}
              </button>
              <button
                onClick={fetchNewTopic}
                disabled={fetchingPrompt || (!!task?.id && !nextTaskAfter(task.id))}
                style={{ padding: '10px 18px', borderRadius: 10, border: '1.5px solid #e2e8f0', color: '#475569', background: '#f8fafc', fontSize: '0.85rem', fontWeight: 600, cursor: fetchingPrompt ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {fetchingPrompt ? <Spinner animation="border" size="sm" /> : <FaRedo />} {task?.id ? 'Next task' : 'New Topic'}
              </button>
            </div>
          </div>

          {/* ── Question / AI Feedback Panel (shown on the left) ── */}
          <div className="wp-scroll-col" style={{ flex: 1, overflowY: 'auto', padding: '20px 22px', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {questionBlock}
            {loading ? (
              <div style={{ padding: '40px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, textAlign: 'center' }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'linear-gradient(135deg, #6c63ff, #9b93ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 20px rgba(108,99,255,0.3)' }}>
                  <FaFeatherAlt style={{ color: '#fff', fontSize: '1.2rem' }} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>Analyzing Your Writing</div>
                  <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 5 }}>Our AI is evaluating your grammar, tone, and structure…</div>
                </div>
                <Spinner animation="border" style={{ color: '#6c63ff' }} />
              </div>
            ) : feedback ? (
              <>
                {/* Header with inline score */}
                {(() => {
                  const s = feedback.score <= 10 ? feedback.score * 10 : feedback.score
                  return (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <FaLightbulb style={{ color: '#6c63ff', fontSize: '1rem' }} />
                        <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#0f172a' }}>AI Feedback</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.62rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', lineHeight: 1, marginBottom: 2 }}>Overall Score</div>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'flex-end', gap: 2 }}>
                          <span style={{ fontSize: '1.8rem', fontWeight: 900, color: s >= 80 ? '#ff7a00' : s >= 60 ? '#f59e0b' : '#dc2626', lineHeight: 1 }}>{s}</span>
                          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>/100</span>
                        </div>
                        <div style={{ fontSize: '0.68rem', fontWeight: 700, color: s >= 70 ? '#16a34a' : '#dc2626', marginTop: 2 }}>
                          {s >= 70 ? '👍' : '💪'} {getScoreFeedback(s)}
                        </div>
                      </div>
                    </div>
                  )
                })()}

                {/* ── Tabs ── */}
                <div style={{ background: '#fff', borderRadius: 14, boxShadow: '0 2px 10px rgba(0,0,0,0.07)', overflow: 'hidden' }}>
                  {/* Tab bar */}
                  <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0' }}>
                    {([
                      { key: 'model',    label: 'Model Answer' },
                      { key: 'mistakes', label: 'Mistakes & Improvements' },
                      { key: 'overall',  label: 'Overall Feedback' },
                    ] as { key: typeof feedbackTab; label: string }[]).map(t => (
                      <button
                        key={t.key}
                        onClick={() => setFeedbackTab(t.key)}
                        style={{
                          flex: 1, padding: '11px 6px', border: 'none', background: 'none',
                          fontSize: '0.76rem', fontWeight: feedbackTab === t.key ? 700 : 500,
                          color: feedbackTab === t.key ? '#6c63ff' : '#64748b',
                          borderBottom: feedbackTab === t.key ? '2.5px solid #6c63ff' : '2.5px solid transparent',
                          cursor: 'pointer', transition: 'color 0.15s',
                        }}
                      >{t.label}</button>
                    ))}
                  </div>

                  {/* Tab content */}
                  <div style={{ padding: '16px 18px' }}>

                    {/* Model Answer */}
                    {feedbackTab === 'model' && (
                      <div>
                        {feedback.idealAnswer
                          ? renderStructured(feedback.idealAnswer)
                          : <div style={{ color: '#94a3b8', fontSize: '0.82rem', textAlign: 'center', padding: '24px 0' }}>No model answer available.</div>
                        }
                      </div>
                    )}

                    {/* Mistakes & Improvements */}
                    {feedbackTab === 'mistakes' && (
                      <div>
                        {feedback.corrections
                          ? renderStructured(feedback.corrections)
                          : <div style={{ color: '#94a3b8', fontSize: '0.82rem', textAlign: 'center', padding: '24px 0' }}>No corrections available.</div>
                        }
                      </div>
                    )}

                    {/* Overall Feedback */}
                    {feedbackTab === 'overall' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {/* Overall */}
                        {feedback.feedback?.overall && (
                          <div style={{ background: '#f8fafc', borderRadius: 10, padding: '12px 14px', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.78rem', color: '#0f172a', marginBottom: 6 }}>Summary</div>
                            <div style={{ fontSize: '0.81rem', color: '#374151', lineHeight: 1.65 }}>{feedback.feedback.overall}</div>
                          </div>
                        )}
                        {/* Grammar + Tone */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          {feedback.feedback?.grammar && (
                            <div style={{ background: '#eff6ff', borderRadius: 10, padding: '12px 14px', border: '1px solid #dbeafe' }}>
                              <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginBottom: 6 }}>
                                <FaEdit style={{ fontSize: '0.65rem', color: '#3b82f6' }} />
                                <span style={{ fontWeight: 700, fontSize: '0.76rem', color: '#1e40af' }}>Grammar</span>
                              </div>
                              <div style={{ fontSize: '0.76rem', color: '#374151', lineHeight: 1.55 }}>{feedback.feedback.grammar}</div>
                            </div>
                          )}
                          {feedback.feedback?.tone && (
                            <div style={{ background: '#fdf2f8', borderRadius: 10, padding: '12px 14px', border: '1px solid #fce7f3' }}>
                              <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginBottom: 6 }}>
                                <FaBullseye style={{ fontSize: '0.65rem', color: '#ec4899' }} />
                                <span style={{ fontWeight: 700, fontSize: '0.76rem', color: '#9d174d' }}>Tone & Structure</span>
                              </div>
                              <div style={{ fontSize: '0.76rem', color: '#374151', lineHeight: 1.55 }}>{feedback.feedback.tone}</div>
                            </div>
                          )}
                        </div>
                        {/* Suggestions */}
                        {feedback.feedback?.suggestions?.length ? (
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.78rem', color: '#0f172a', marginBottom: 8 }}>Suggestions to Improve</div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                              {feedback.feedback.suggestions.slice(0, 4).map((s, i) => {
                                const meta = [
                                  { bg: '#eff6ff', Icon: FaEdit,        ic: '#3b82f6' },
                                  { bg: '#f0fdf4', Icon: FaCheckCircle, ic: '#10b981' },
                                  { bg: '#fffbeb', Icon: FaLightbulb,   ic: '#f59e0b' },
                                  { bg: '#fff1f2', Icon: FaBullseye,    ic: '#ef4444' },
                                ][i % 4]
                                return (
                                  <div key={i} style={{ background: '#f8fafc', borderRadius: 10, padding: '10px 12px', border: '1px solid #e2e8f0', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                                    <div style={{ width: 24, height: 24, borderRadius: 7, background: meta.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                      <meta.Icon style={{ fontSize: '0.58rem', color: meta.ic }} />
                                    </div>
                                    <div style={{ fontSize: '0.74rem', color: '#374151', lineHeight: 1.5 }}>{s}</div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Checklist: every blank of the template, ticked as the student fills it */}
                {templateOn && blanks.length > 0 && (
                  <div className="wp-check">
                    <div className="wp-check-head">
                      <span>Fill in these</span>
                      <b>{blanks.filter(b => b.done).length} / {blanks.length} done</b>
                    </div>
                    <div className="wp-check-bar"><i style={{ width: `${(blanks.filter(b => b.done).length / blanks.length) * 100}%` }} /></div>
                    <ul>
                      {blanks.map((b, i) => (
                        <li key={i} className={b.done ? 'is-done' : ''}
                          onClick={() => selectPlaceholder(editorRef.current?.querySelector(`.wp-ph[data-i="${i}"]`) ?? null)}>
                          <span className="wp-check-box">{b.done && <FaCheckCircle />}</span>{b.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Tip */}
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '10px 13px', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <FaLightbulb style={{ color: '#f59e0b', fontSize: '0.82rem', marginTop: 2, flexShrink: 0 }} />
                  <span style={{ fontSize: '0.76rem', color: '#64748b', lineHeight: 1.55 }}>
                    {mode === 'essay'
                      ? 'Tip: A good essay has a clear introduction, body and conclusion. Make sure your ideas are well-organised and supported with examples.'
                      : mode === 'email'
                      ? 'Tip: Keep your email concise and professional. Start with a clear subject and end with a call to action.'
                      : 'Tip: Focus on the main points only. Use your own words and keep it shorter than the original text.'}
                  </span>
                </div>
                <div className="wp-fb-note">
                  <FaChartLine /> After you submit, your score, corrections and a model answer appear here.
                </div>
              </div>
            )}
          </div>
        </Modal.Body>
      </Modal>

      <style>{`
        .wp-part { margin-bottom: 12px; }
        .wp-part:last-child { margin-bottom: 0; }
        .wp-tsec { position: relative; padding: 22px 14px 12px; border-radius: 10px; }
        .wp-tsec::before { position: absolute; top: 5px; left: 14px; font-size: .62rem; font-weight: 800; letter-spacing: .09em; color: #94a3b8;
          text-transform: uppercase; pointer-events: none; user-select: none; }
        .wp-tsec-head { background: #f8fafc; border: 1px solid #e2e8f0; }
        .wp-tsec-head::before { content: 'Header · Subject'; }
        .wp-tsec-head .wp-part { font-weight: 700; color: #0f172a; }
        .wp-tsec-body::before { content: 'Body'; }
        .wp-tsec-foot { background: #f8fafc; border: 1px solid #e2e8f0; }
        .wp-tsec-foot::before { content: 'Footer · Sign-off'; }
        .wp-divider { height: 0; border-top: 1px dashed #cbd5e1; margin: 12px 4px; user-select: none; }
        .wp-ph, .wp-ph-demo { color: #ea580c; background: #fff7ed; border-radius: 4px; padding: 0 2px; font-weight: 600; cursor: pointer; user-select: text; -webkit-user-select: text; }
        .wp-ph:hover { background: #ffedd5; }
        .wp-legend { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: .72rem; color: #475569; font-weight: 600; margin-bottom: 8px; }
        .wp-legend > span { display: inline-flex; align-items: center; gap: 6px; }
        .wp-reset { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; border: 1px solid #fdba74; background: #fff7ed; color: #c2410c;
          font-size: .72rem; font-weight: 700; padding: 4px 10px; border-radius: 8px; cursor: pointer; }
        .wp-reset:hover { background: #ffedd5; }
        .wp-check { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 14px 16px; }
        .wp-check-head { display: flex; justify-content: space-between; align-items: center; font-size: .7rem; font-weight: 700; color: #ff6a00;
          text-transform: uppercase; letter-spacing: .07em; }
        .wp-check-head b { color: #475569; text-transform: none; letter-spacing: 0; }
        .wp-check-bar { height: 5px; border-radius: 4px; background: #ffedd5; margin: 9px 0 10px; overflow: hidden; }
        .wp-check-bar i { display: block; height: 100%; background: #ff7a00; border-radius: 4px; transition: width .25s; }
        .wp-check ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
        .wp-check li { display: flex; align-items: center; gap: 9px; padding: 6px 8px; border-radius: 8px; font-size: .82rem; color: #334155; cursor: pointer; }
        .wp-check li:hover { background: #fff7ed; }
        .wp-check li.is-done { color: #94a3b8; text-decoration: line-through; cursor: default; }
        .wp-check li.is-done:hover { background: none; }
        .wp-check-box { width: 16px; height: 16px; flex: 0 0 16px; border: 1.5px solid #fdba74; border-radius: 5px; display: grid; place-items: center; color: #16a34a; font-size: .8rem; }
        .wp-check li.is-done .wp-check-box { border-color: transparent; }
        .wp-fb-note { display: flex; align-items: center; gap: 8px; font-size: .76rem; color: #64748b; background: #f1f5f9; border: 1px dashed #cbd5e1; border-radius: 10px; padding: 10px 13px; }
        .wp-fb-note svg { color: #6c63ff; flex-shrink: 0; }
        .wp-scroll-col > * { flex-shrink: 0; }
        .wp-doc { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; font-size: .87rem; color: #1e293b; line-height: 1.75; }
        .wp-doc-head { display: flex; align-items: baseline; gap: 10px; padding: 11px 16px; background: #f5f3ff; border-bottom: 1px solid #e9e5ff; }
        .wp-doc-head span { font-size: .66rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #6c63ff; flex-shrink: 0; }
        .wp-doc-head b { font-weight: 700; color: #0f172a; }
        .wp-doc-body { padding: 14px 16px 4px; }
        .wp-doc-body p { margin: 0 0 12px; }
        .wp-doc-greet { font-weight: 600; }
        .wp-doc-foot { margin: 0 16px; padding: 10px 0 14px; border-top: 1px dashed #e2e8f0; }
        .wp-doc-name { font-weight: 700; color: #0f172a; }
        .writing-practice-modal .modal-header .btn-close {
          filter: brightness(0) saturate(100%) invert(49%) sepia(83%) saturate(1200%) hue-rotate(5deg) brightness(105%);
          opacity: 0.85;
        }
        .writing-practice-modal .modal-header .btn-close:hover { opacity: 1; }
        .writing-practice-modal .modal-dialog { margin: 0; }
        .writing-practice-modal .modal-body > div::-webkit-scrollbar { display: none; }
        .writing-practice-modal .modal-body > div { scrollbar-width: none; -ms-overflow-style: none; }
        [contenteditable]:empty::before {
          content: attr(data-placeholder);
          color: #94a3b8;
          pointer-events: none;
        }
      `}</style>
    </Container>
  )
}

const WX_CSS = `
  .wp-layout { display: flex; align-items: stretch; min-height: 100vh; }
  .wp-side { width: 250px; flex: 0 0 250px; display: flex; flex-direction: column; gap: 12px; padding: 24px 14px; background: var(--dash-card-bg, #fff); border-right: 1px solid var(--dash-border, #f1f5f9); }
  .wp-side-head { display: flex; width: 100%; text-align: left; cursor: pointer; align-items: center; gap: 8px; margin-bottom: 6px; padding: 8px 10px; border-radius: 10px; background: transparent; border: 1.5px solid transparent; color: var(--dash-text, #0f172a); font-size: 1rem; font-weight: 800; }
  .wp-side-head.is-on { background: rgba(255,122,0,.07); border-color: rgba(255,122,0,.3); color: #ea580c; }
  .wp-side-head svg { color: #ea580c; }
  .wp-type-head { padding: 18px 24px 20px; border: 1px solid var(--dash-border, #f1f5f9); border-radius: 16px; background: linear-gradient(120deg, var(--tb), var(--dash-card-bg, #fff) 70%); }
  .wp-back { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 12px; padding: 0; border: 0; background: none; color: var(--dash-gray, #64748b); font-size: .76rem; font-weight: 600; cursor: pointer; }
  .wp-back:hover { color: var(--tc); }
  .wp-type-row { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
  .wp-type-ico { display: grid; place-items: center; width: 52px; height: 52px; flex: 0 0 52px; border-radius: 14px; background: var(--tc); color: #fff; font-size: 1.3rem; }
  .wp-type-head h2 { margin: 0; color: var(--dash-text, #0f172a); font-size: 1.4rem; font-weight: 800; }
  .wp-type-head p { margin: 3px 0 0; color: var(--dash-gray, #64748b); font-size: .82rem; }
  .wp-side-card { padding: 14px 14px 12px; border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 14px; background: var(--dash-card-bg, #fff); cursor: pointer; transition: all .15s; outline: none; box-shadow: 0 1px 4px rgba(0,0,0,.04); }
  .wp-side-card:hover, .wp-side-card:focus-visible { border-color: var(--tc); }
  .wp-side-card.is-on { border-color: var(--tc); background: var(--tb); box-shadow: 0 4px 16px rgba(15,23,42,.08); }
  .wp-side-top { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
  .wp-side-top b { color: var(--dash-text, #0f172a); font-size: .88rem; font-weight: 700; }
  .wp-side-card.is-on .wp-side-top b { color: var(--tc); }
  .wp-side-ico { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 10px; background: var(--tb); color: var(--tc); font-size: 1rem; }
  .wp-side-card p { margin: 0 0 10px; color: var(--dash-gray, #64748b); font-size: .7rem; line-height: 1.5; }
  .wp-side-go { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid var(--tc); background: var(--tb); color: var(--tc); font-size: .7rem; }
  .wp-main-col { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 20px 24px; }
  .wp-scores { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #f1f5f9); border-radius: 18px; box-shadow: 0 2px 12px rgba(0,0,0,.05); overflow: hidden; }
  .wp-scores-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 18px 24px; border-bottom: 1px solid var(--dash-border, #f1f5f9); }
  .wp-scores-head b { display: block; color: var(--dash-text, #0f172a); font-size: 1rem; font-weight: 800; }
  .wp-scores-head small { display: block; color: var(--dash-gray, #64748b); font-size: .75rem; }
  .wp-scores-ico { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 10px; background: #fff7ed; color: #ff7a00; font-size: 1.05rem; }
  .wp-scores-pill { padding: 5px 12px; border-radius: 20px; background: #fff7ed; border: 1px solid #fed7aa; color: #ea580c; font-size: .74rem; font-weight: 700; white-space: nowrap; }
  .wp-scores table { width: 100%; min-width: 820px; border-collapse: collapse; }
  .wp-scores th { padding: 11px 20px; text-align: left; background: var(--dash-page-bg, #f8fafc); border-bottom: 1px solid var(--dash-border, #f1f5f9); color: var(--dash-gray, #64748b); font-size: .68rem; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; white-space: nowrap; }
  .wp-scores td { padding: 16px 20px; border-bottom: 1px solid var(--dash-border, #f1f5f9); vertical-align: middle; }
  .wp-scores tr:last-child td { border-bottom: 0; }
  .wp-sec { display: flex; align-items: center; gap: 12px; }
  .wp-sec-ico { display: grid; place-items: center; width: 40px; height: 40px; flex: 0 0 40px; border-radius: 11px; background: var(--tb); color: var(--tc); font-size: 1.05rem; }
  .wp-sec b { display: block; color: var(--dash-text, #0f172a); font-size: .88rem; font-weight: 800; }
  .wp-sec small, .wp-sub { display: block; color: var(--dash-gray, #64748b); font-size: .7rem; }
  .wp-main { display: block; color: var(--dash-text, #0f172a); font-size: .82rem; font-weight: 700; }
  .wp-sub { margin-top: 2px; }
  .wp-bar { margin-top: 7px; max-width: 170px; height: 5px; border-radius: 5px; background: var(--dash-page-bg, #f1f5f9); overflow: hidden; }
  .wp-bar.is-small { width: 80px; height: 4px; margin-top: 5px; }
  .wp-bar i { display: block; height: 100%; border-radius: inherit; background: var(--tc); }
  .wp-none { color: var(--dash-gray, #94a3b8); font-size: 1.2rem; font-weight: 800; }
  .wp-best { color: var(--tc); font-size: 1.35rem; font-weight: 900; }
  .wp-last { color: var(--dash-text, #0f172a); font-size: 1.1rem; font-weight: 800; }
  .wp-pct { color: var(--dash-gray, #64748b); font-size: .78rem; }
  .wp-rate { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: .72rem; font-weight: 700; white-space: nowrap; }
  .wp-go { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border: 1.5px solid var(--tc); border-radius: 10px; background: transparent; color: var(--tc); font-size: .78rem; font-weight: 700; cursor: pointer; }
  .wp-go:hover { background: var(--tb); }
  .wp-try { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border: 0; border-radius: 10px; background: var(--tc); color: #fff; font-size: .78rem; font-weight: 700; cursor: pointer; }
  .wp-try:disabled { opacity: .6; cursor: not-allowed; }
  #wx-tasks { scroll-margin-top: 80px; }
  @media (max-width: 991px) {
    .wp-layout { flex-direction: column; }
    .wp-side { width: auto; flex: none; flex-direction: row; overflow-x: auto; padding: 14px; border-right: 0; border-bottom: 1px solid var(--dash-border, #f1f5f9); }
    .wp-side-head { display: none; }
    .wp-side-card { min-width: 220px; }
    .wp-main-col { padding: 16px; }
  }
  .wx { display: flex; flex-direction: column; }
  .wx-sec-title { margin: 22px 0 12px; color: var(--dash-text, #0f172a); font-size: 1rem; font-weight: 700; }
  .wx-types { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .wx-type { position: relative; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px 16px; border: 2px solid var(--dash-border, #e2e8f0); border-radius: 14px; background: var(--dash-card-bg, #fff); cursor: pointer; transition: all .15s; outline: none; }
  .wx-type:hover { border-color: var(--tc); }
  .wx-type.is-on { border-color: var(--tc); background: var(--tb); box-shadow: 0 4px 14px rgba(15,23,42,.06); }
  .wx-type:focus-visible { box-shadow: 0 0 0 3px var(--tb); }
  .wx-type-ico { display: grid; place-items: center; width: 42px; height: 42px; flex: 0 0 42px; border-radius: 12px; background: var(--tb); color: var(--tc); font-size: 1.1rem; }
  .wx-type.is-on .wx-type-ico { background: var(--tc); color: #fff; }
  .wx-type-main { flex: 1; min-width: 0; }
  .wx-type-main b { display: block; color: var(--dash-text, #0f172a); font-size: .9rem; font-weight: 700; }
  .wx-type-main small { display: block; color: var(--dash-gray, #64748b); font-size: .74rem; line-height: 1.45; }
  .wx-type-check { position: absolute; top: 10px; right: 10px; color: var(--tc); font-size: .9rem; }
  .wx-buy { width: 100%; padding: 7px 0; border: 1.5px dashed var(--tc); border-radius: 9px; background: transparent; color: var(--tc); font-size: .76rem; font-weight: 700; cursor: pointer; }
  .wx-buy:disabled { opacity: .6; cursor: not-allowed; }
  .wx-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin: 22px 0 12px; }
  .wx-head h3 { margin: 0; color: var(--dash-text, #0f172a); font-size: 1rem; font-weight: 800; }
  .wx-head p { margin: 3px 0 0; color: var(--dash-gray, #64748b); font-size: .78rem; }
  .wx-ai { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border: 1.5px dashed #fdba74; border-radius: 10px; background: transparent; color: #ea580c; font-size: .78rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
  .wx-ai:hover:not(:disabled) { border-style: solid; background: rgba(255,122,0,.06); }
  .wx-ai:disabled { opacity: .5; cursor: not-allowed; }
  .wx-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; }
  .wx-card { display: flex; flex-direction: column; gap: 6px; min-height: 190px; padding: 15px; border: 1.5px solid var(--dash-border, #eef2f7); border-radius: 14px; background: var(--dash-card-bg, #fff); transition: border-color .15s, box-shadow .15s, transform .15s; }
  .wx-card:hover { border-color: var(--tc); box-shadow: 0 10px 24px rgba(15,23,42,.06); transform: translateY(-1px); }
  .wx-card.is-next { border-color: var(--tc); }
  .wx-card.is-skeleton { background: linear-gradient(90deg,#f1f5f9 25%,#f8fafc 50%,#f1f5f9 75%); background-size: 200% 100%; animation: wx-sk 1.2s linear infinite; border-color: transparent; }
  @keyframes wx-sk { to { background-position: -200% 0; } }
  .wx-card-top { display: flex; align-items: center; gap: 9px; margin-bottom: 2px; }
  .wx-card-ico { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 9px; background: var(--tb); color: var(--tc); font-size: .85rem; }
  .wx-card-no { color: #94a3b8; font-size: .66rem; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; }
  .wx-badge { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; padding: 3px 9px; border-radius: 99px; background: #f1f5f9; color: #64748b; font-size: .64rem; font-weight: 800; }
  .wx-badge.is-pass { background: #dcfce7; color: #15803d; }
  .wx-badge.is-try { background: #ffedd5; color: #c2410c; }
  .wx-badge.is-next { background: var(--tc); color: #fff; }
  .wx-card-title { color: var(--dash-text, #0f172a); font-size: .9rem; font-weight: 800; line-height: 1.35; }
  .wx-card-text { margin: 0; color: var(--dash-gray, #64748b); font-size: .75rem; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .wx-card-meta { display: inline-flex; align-items: center; gap: 4px; color: #94a3b8; font-size: .72rem; font-weight: 600; }
  .wx-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 10px; border-top: 1px dashed var(--dash-border, #eef2f7); color: #94a3b8; font-size: .7rem; }
  .wx-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 7px 14px; border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 9px; background: transparent; color: var(--dash-text, #334155); font-size: .76rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
  .wx-btn:hover:not(:disabled) { border-color: #ff7a00; color: #ff7a00; }
  .wx-btn.is-primary { border-color: transparent; background: #ff7a00; color: #fff; }
  .wx-btn.is-primary:hover:not(:disabled) { background: #ea6a00; color: #fff; }
  .wx-btn:disabled { opacity: .5; cursor: not-allowed; }
  .wx-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 30px 16px; border: 1.5px dashed var(--dash-border, #e2e8f0); border-radius: 14px; text-align: center; }
  .wx-empty-ico { display: grid; place-items: center; width: 50px; height: 50px; margin-bottom: 4px; border-radius: 15px; font-size: 1.2rem; }
  .wx-empty b { color: var(--dash-text, #0f172a); font-size: .92rem; }
  .wx-empty p { max-width: 420px; margin: 0 0 8px; color: var(--dash-gray, #64748b); font-size: .8rem; }
  .wx-start { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; margin-top: 16px; padding: 14px 0; border: 0; border-radius: 12px; background: linear-gradient(90deg,#ff6a00 0%,#ff9a3c 100%); color: #fff; font-size: .95rem; font-weight: 800; cursor: pointer; box-shadow: 0 6px 20px rgba(255,107,0,.25); }
  .wx-start:disabled { background: #cbd5e1; box-shadow: none; cursor: not-allowed; }
  .wx-foot-note { margin: 8px 0 0; color: #94a3b8; font-size: .74rem; text-align: center; }
  @media (max-width: 900px) { .wx-types { grid-template-columns: 1fr; } }
`

export default WritingPractice
