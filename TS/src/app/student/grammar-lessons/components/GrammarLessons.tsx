import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  FaArrowLeft, FaArrowRight, FaBookOpen, FaCheck, FaCheckCircle, FaTimesCircle, FaLock, FaRegClock,
  FaLightbulb, FaRedoAlt, FaTrophy, FaSpinner, FaPlay, FaExclamationTriangle,
  FaListUl, FaChevronDown, FaRegQuestionCircle, FaKeyboard, FaFlagCheckered, FaLayerGroup,
  FaChartLine, FaBullseye, FaStar, FaClipboardCheck,
} from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import booksImg from '@/assets/images/Bookalone.png'
import {
  GRAMMAR_LEVELS, ALL_LESSONS, ALL_EXAMS, MODULE_INFO, PASS_PERCENT, MODULE_PASS_EXAMS, examId,
  type FlatLesson, type GrammarQuestion, type ModuleKey,
} from '../grammarContent'

type ExamProgress = { topicId: string; bestPercent: number; lastPercent: number; attempts: number; passed: boolean; passedAt?: string | null; lastAttemptAt?: string | null }
type Status = 'done' | 'retry' | 'new' | 'locked'

/** Exam summary from the admin exam bank (questions are loaded when the exam is opened). */
type BankExam = { id: string; levelId: number; moduleKey: ModuleKey; title: string; questionCount: number }
/** One exam of a module: the built-in quick check (no 1, questions ship with the app) or a bank exam. */
type Exam = { id: string; levelId: number; moduleKey: ModuleKey; title: string; questionCount: number; no: number; builtin: boolean; questions?: GrammarQuestion[] }
type Step = { kind: 'lesson'; lesson: FlatLesson } | { kind: 'exam'; exam: Exam }

/** Exams + progress for the whole course, derived once in the root and passed down. */
type Course = {
  progress: Record<string, ExamProgress>
  read: Record<string, true>
  allExams: Exam[]
  examsOf: (levelId: number, key: ModuleKey) => Exam[]
  findExam: (id: string) => Exam | undefined
  /** Exams to pass to complete the module. */
  required: (levelId: number, key: ModuleKey) => number
  passedIn: (levelId: number, key: ModuleKey) => number
  moduleDone: (levelId: number, key: ModuleKey) => boolean
  levelDone: (levelId: number) => boolean
  /** Every level is open — students may start directly at Level 2 or 3. Kept as a hook for future rules. */
  levelUnlocked: (levelId: number) => boolean
  examStatus: (e: Exam) => Status
  /** Course order in a level: each module's lessons, then its exams. */
  steps: (levelId: number) => Step[]
}

const buildCourse = (bank: BankExam[], progress: Record<string, ExamProgress>, read: Record<string, true>): Course => {
  const byModule = new Map<string, Exam[]>()
  const mk = (levelId: number, key: string) => `${levelId}|${key}`
  for (const l of GRAMMAR_LEVELS) {
    for (const m of l.modules) {
      const quick = ALL_EXAMS.find(e => e.id === examId(l.id, m.key))!
      const list: Exam[] = [{ id: quick.id, levelId: l.id, moduleKey: m.key, title: 'Quick Check', questionCount: quick.questions.length, no: 1, builtin: true, questions: quick.questions }]
      // The API already returns bank exams in the admin's order.
      for (const b of bank) {
        if (b.levelId === l.id && b.moduleKey === m.key) list.push({ id: b.id, levelId: b.levelId, moduleKey: b.moduleKey, title: b.title, questionCount: b.questionCount, no: list.length + 1, builtin: false })
      }
      byModule.set(mk(l.id, m.key), list)
    }
  }
  const allExams = [...byModule.values()].flat()
  const examsOf = (levelId: number, key: ModuleKey) => byModule.get(mk(levelId, key)) ?? []
  const required = (levelId: number, key: ModuleKey) => Math.min(MODULE_PASS_EXAMS, examsOf(levelId, key).length)
  const passedIn = (levelId: number, key: ModuleKey) => examsOf(levelId, key).filter(e => progress[e.id]?.passed).length
  const moduleDone = (levelId: number, key: ModuleKey) => passedIn(levelId, key) >= required(levelId, key)
  const levelDone = (levelId: number) => !!GRAMMAR_LEVELS.find(l => l.id === levelId)?.modules.every(m => moduleDone(levelId, m.key))
  const levelUnlocked: (levelId: number) => boolean = () => true
  return {
    progress, read, allExams, examsOf, required, passedIn, moduleDone, levelDone, levelUnlocked,
    findExam: id => allExams.find(e => e.id === id),
    examStatus: e => {
      if (!levelUnlocked(e.levelId)) return 'locked'
      const p = progress[e.id]
      return p?.passed ? 'done' : p?.attempts ? 'retry' : 'new'
    },
    steps: levelId => (GRAMMAR_LEVELS.find(l => l.id === levelId)?.modules ?? []).flatMap(m => [
      ...ALL_LESSONS.filter(x => x.levelId === levelId && x.moduleKey === m.key).map(lesson => ({ kind: 'lesson' as const, lesson })),
      ...examsOf(levelId, m.key).map(exam => ({ kind: 'exam' as const, exam })),
    ]),
  }
}

/** Renders *highlighted* fragments of lesson text. */
const Hl = ({ text }: { text: string }) => (
  <>
    {text.split(/\*([^*]+)\*/g).map((part, i) => (i % 2 ? <mark key={i} className="gl-hl">{part}</mark> : <Fragment key={i}>{part}</Fragment>))}
  </>
)

const shuffleIdx = (n: number) => {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const levelOf = (id: number) => GRAMMAR_LEVELS.find(l => l.id === id)!
const stepKey = (s: Step) => (s.kind === 'lesson' ? s.lesson.id : s.exam.id)
const examLabel = (e: Exam) => `Exam ${e.no} · ${e.title}`
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

// Lessons the student has opened — kept on this device (exam results are saved on the server).
const readKey = (uid?: string) => `eklav-grammar-read-${uid || 'me'}`
const loadRead = (uid?: string): Record<string, true> => {
  try { return JSON.parse(localStorage.getItem(readKey(uid)) || '{}') } catch { return {} }
}

/* ═══════════════════════════════ Root ═══════════════════════════════ */

type GrammarLessonsProps = {
  /** URL params to keep when navigating inside the lessons (e.g. { view: 'grammar' } when embedded in English Practice). */
  keepParams?: Record<string, string>
}

const GrammarLessons = ({ keepParams }: GrammarLessonsProps = {}) => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const [params, setParams] = useSearchParams()
  const uid = (user as any)?._id || (user as any)?.id

  const [progress, setProgress] = useState<Record<string, ExamProgress>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [read, setRead] = useState<Record<string, true>>(() => loadRead(uid))
  const [bank, setBank] = useState<BankExam[]>([])
  const [bankLoading, setBankLoading] = useState(true)

  useEffect(() => {
    if (!user?.token) return
    let cancelled = false
    const headers = { Authorization: `Bearer ${user.token}` }
    setLoading(true)
    fetch(`${baseURL}/api/student/grammar-lessons/progress`, { headers })
      .then(r => r.json())
      .then(data => {
        if (cancelled) return
        if (!data.success) throw new Error(data.message)
        const map: Record<string, ExamProgress> = {}
        for (const row of data.progress || []) map[row.topicId] = row
        setProgress(map)
        setLoadError('')
      })
      .catch(() => !cancelled && setLoadError('We could not load your saved progress. You can still study — refresh later to sync.'))
      .finally(() => !cancelled && setLoading(false))
    // Exam bank: if it fails, the built-in quick checks still work.
    setBankLoading(true)
    fetch(`${baseURL}/api/student/grammar-lessons/exams`, { headers })
      .then(r => r.json())
      .then(data => { if (!cancelled && data.success) setBank(data.exams || []) })
      .catch(() => { /* keep the built-in exams only */ })
      .finally(() => !cancelled && setBankLoading(false))
    return () => { cancelled = true }
  }, [user?.token, baseURL])

  const markRead = useCallback((lessonId: string) => {
    setRead(prev => {
      if (prev[lessonId]) return prev
      const next = { ...prev, [lessonId]: true as const }
      try { localStorage.setItem(readKey(uid), JSON.stringify(next)) } catch { /* storage full / private mode */ }
      return next
    })
  }, [uid])

  const course = useMemo(() => buildCourse(bank, progress, read), [bank, progress, read])

  const lessonId = params.get('lesson')
  const examParam = params.get('exam')
  const lesson = lessonId ? ALL_LESSONS.find(l => l.id === lessonId) : undefined
  const exam = !lesson && examParam ? course.findExam(examParam) : undefined
  const current: Step | undefined = lesson ? { kind: 'lesson', lesson } : exam ? { kind: 'exam', exam } : undefined
  const currentLevelId = lesson?.levelId ?? exam?.levelId
  // Locks depend on saved progress (and bank exams on the bank list) — wait for them before deciding.
  const waiting = (!!current && currentLevelId! > 1 && (loading || bankLoading)) || (!current && !!examParam && bankLoading)

  const go = (next: Record<string, string>) => {
    setParams({ ...(keepParams || {}), ...next })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const openStep = (s: Step) => go(s.kind === 'lesson' ? { lesson: s.lesson.id } : { exam: s.exam.id })
  const goHome = (levelId?: number) => go(levelId ? { level: ['beginner', 'intermediate', 'advanced'][levelId - 1] } : {})

  const onAttemptSaved = (p: ExamProgress) => setProgress(prev => ({ ...prev, [p.topicId]: p }))

  let body: JSX.Element
  if (waiting) {
    body = <div className="gl-loading"><FaSpinner className="gl-spin" /> Loading…</div>
  } else if (current && course.levelUnlocked(currentLevelId!)) {
    body = (
      <Player
        key={stepKey(current)}
        step={current}
        course={course}
        markRead={markRead}
        onOpen={openStep}
        onHome={goHome}
        onSaved={onAttemptSaved}
        token={user?.token}
        baseURL={baseURL}
      />
    )
  } else {
    body = (
      <Home
        course={course}
        loading={loading || bankLoading}
        loadError={loadError}
        onOpen={openStep}
        lockedNotice={!!current}
        missingExam={!!examParam && !current}
        requestedLevel={levelParamToId(params.get('level'))}
      />
    )
  }

  return (
    <div className={keepParams ? 'gl-root gl-embedded' : 'gl-root'}>
      <style>{CSS}</style>
      {body}
    </div>
  )
}

/* ═══════════════════════════════ Home ═══════════════════════════════ */
/* Same layout family as Listening / Reading / Vocabulary practice:
   hero (title · features · illustration · Your Progress) → level cards + what you get → start button */

const HERO_FEATURES = [
  { Icon: FaLayerGroup, label: 'Level-wise Lessons', sub: 'From basics to\nprofessional English' },
  { Icon: FaChartLine, label: 'Track Progress', sub: 'Unlock the next level\nas you complete topics' },
]

const WHAT_YOU_GET = [
  { Icon: FaBookOpen, label: 'Clear explanation for every topic' },
  { Icon: FaTimesCircle, label: 'Examples & common mistakes' },
  { Icon: FaClipboardCheck, label: 'Several practice exams per module' },
  { Icon: FaLightbulb, label: 'Tips for interviews & emails' },
]

// ?level=beginner|intermediate|advanced (from the English Practice overview) → grammar level id.
const levelParamToId = (v: string | null): number | null =>
  v === 'beginner' ? 1 : v === 'intermediate' ? 2 : v === 'advanced' ? 3 : null

/** Where "Start / Continue" should take the student inside a level. */
const nextStepIn = (course: Course, levelId: number): Step | undefined => {
  const mod = levelOf(levelId).modules.find(m => !course.moduleDone(levelId, m.key))
  if (!mod) return undefined
  const unread = ALL_LESSONS.find(l => l.levelId === levelId && l.moduleKey === mod.key && !course.read[l.id])
  if (unread) return { kind: 'lesson', lesson: unread }
  const exams = course.examsOf(levelId, mod.key)
  return { kind: 'exam', exam: exams.find(e => !course.progress[e.id]?.passed) ?? exams[0] }
}

const Home = ({ course, loading, loadError, onOpen, lockedNotice, missingExam, requestedLevel }: {
  course: Course
  loading: boolean
  loadError: string
  onOpen: (s: Step) => void
  lockedNotice: boolean
  missingExam: boolean
  requestedLevel?: number | null
}) => {
  const { progress, read } = course
  const totalExams = course.allExams.length
  const passedExams = course.allExams.filter(e => progress[e.id]?.passed).length
  const attempted = course.allExams.filter(e => progress[e.id]?.attempts)
  const avg = attempted.length ? Math.round(attempted.reduce((s, e) => s + (progress[e.id]?.bestPercent || 0), 0) / attempted.length) : null
  const lastRow = course.allExams.map(e => progress[e.id]).filter(p => p?.lastAttemptAt).sort((a, b) => String(b!.lastAttemptAt).localeCompare(String(a!.lastAttemptAt)))[0]
  const levelsDone = GRAMMAR_LEVELS.filter(l => course.levelDone(l.id)).length

  // Open on the level the student is working on, unless they picked one on the overview.
  const currentLevel = GRAMMAR_LEVELS.find(l => !course.levelDone(l.id))?.id ?? GRAMMAR_LEVELS[GRAMMAR_LEVELS.length - 1].id
  const [activeLevel, setActiveLevel] = useState<number>(requestedLevel ?? currentLevel)
  useEffect(() => { if (!loading) setActiveLevel(requestedLevel ?? currentLevel) }, [loading, requestedLevel]) // eslint-disable-line react-hooks/exhaustive-deps
  const level = levelOf(activeLevel)
  const unlocked = course.levelUnlocked(level.id)
  const target = unlocked ? nextStepIn(course, level.id) : undefined
  const firstStep = course.steps(level.id)[0]
  const startedLevel = course.allExams.some(e => e.levelId === level.id && progress[e.id]?.attempts) ||
    ALL_LESSONS.some(l => l.levelId === level.id && read[l.id])

  const dash = (v: string | null) => (loading ? '--' : v ?? '--')
  const PROGRESS = [
    { label: 'Exams Passed', value: dash(`${passedExams} / ${totalExams}`), color: '#ff6b00', Icon: FaBullseye },
    { label: 'Average Score', value: dash(avg === null ? null : `${avg}%`), color: '#3b82f6', Icon: FaStar },
    { label: 'Last Score', value: dash(lastRow ? `${lastRow.lastPercent}%` : null), color: '#22c55e', Icon: FaChartLine },
    { label: 'Levels Completed', value: dash(`${levelsDone} / ${GRAMMAR_LEVELS.length}`), color: '#8b5cf6', Icon: FaTrophy },
  ]

  // Levels are all open; when an earlier level is not finished we only advise.
  const earlierOpen = GRAMMAR_LEVELS.filter(l => l.id < level.id && !course.levelDone(l.id))
  let startLabel = ''
  let startStep: Step | undefined = target
  if (!unlocked) startLabel = `Complete Level ${level.id - 1} to unlock`
  else if (!target) { startLabel = `Review Level ${level.id} · ${level.name}`; startStep = firstStep }
  else if (!startedLevel) startLabel = `Start Level ${level.id}: ${MODULE_INFO[level.modules[0].key].title}`
  else if (target.kind === 'exam') startLabel = `Continue: ${MODULE_INFO[target.exam.moduleKey].title} · ${examLabel(target.exam)}`
  else startLabel = `Continue: ${MODULE_INFO[target.lesson.moduleKey].title} · ${target.lesson.title}`

  return (
    <div className="gh">
      {/* ── Hero ── */}
      <div className="gh-hero">
        <div className="gh-dots" />
        <div className="gh-hero-left">
          <h1>Grammar Lessons</h1>
          <div className="gh-underline" />
          <p>Master English grammar step by step — every level has 6 modules with clear lessons and several practice exams in each module.</p>
          <div className="gh-features">
            {HERO_FEATURES.map(({ Icon, label, sub }) => (
              <div key={label} className="gh-feature">
                <span className="gh-feature-ico"><Icon /></span>
                <div><b>{label}</b><small>{sub}</small></div>
              </div>
            ))}
          </div>
        </div>
        <div className="gh-hero-art"><img src={booksImg} alt="" /></div>
        <div className="gh-progress">
          <div className="gh-progress-title">Your Progress</div>
          {PROGRESS.map(({ label, value, color, Icon }) => (
            <div key={label} className="gh-progress-row">
              <span className="gh-progress-ico" style={{ background: `${color}15`, color }}><Icon /></span>
              <div><small>{label}</small><b style={{ color }}>{value}</b></div>
            </div>
          ))}
        </div>
      </div>

      {(lockedNotice || missingExam || loadError) && (
        <div className="gh-alerts">
          {lockedNotice && <div className="gl-alert"><FaLock size={12} /> That page could not be opened. Pick a level below.</div>}
          {missingExam && <div className="gl-alert"><FaExclamationTriangle size={12} /> That exam is no longer available. Pick another exam from the module.</div>}
          {loadError && <div className="gl-alert"><FaExclamationTriangle size={12} /> {loadError}</div>}
        </div>
      )}

      {/* ── Level cards + what you get ── */}
      <div className="gh-row">
        <div className="gh-levels">
          <div className="gh-h">Choose a Level</div>
          <div className="gh-level-grid">
            {GRAMMAR_LEVELS.map(l => {
              const active = l.id === activeLevel
              const d = l.modules.filter(m => course.moduleDone(l.id, m.key)).length
              const lessons = l.modules.reduce((s, m) => s + m.lessons.length, 0)
              const exams = course.allExams.filter(e => e.levelId === l.id).length
              const complete = d === l.modules.length
              return (
                <button key={l.id} type="button" className={`gh-level ${active ? 'is-active' : ''}`} onClick={() => setActiveLevel(l.id)}>
                  <span className="gh-bars">
                    {[1, 2, 3].map(n => <i key={n} className={n <= l.id ? 'is-on' : ''} style={{ height: 8 + n * 6 }} />)}
                  </span>
                  <span className="gh-level-no">Level {l.id}</span>
                  <b>{l.name}</b>
                  <small>{l.modules.length} modules · {lessons} lessons{'\n'}{plural(exams, 'practice exam')}</small>
                  <span className="gh-level-foot">
                    {complete ? <span className="gh-tag is-done"><FaCheckCircle size={9} /> Completed</span>
                      : l.id === currentLevel ? <span className="gh-tag">Recommended</span>
                      : null}
                    <span className="gh-level-count">{d}/{l.modules.length} modules</span>
                  </span>
                  {active && <span className="gh-check"><FaCheck size={10} /></span>}
                </button>
              )
            })}
          </div>
        </div>
        <div className="gh-get">
          <div className="gh-get-blob" />
          <div className="gh-h">What you will get</div>
          {WHAT_YOU_GET.map(({ Icon, label }) => (
            <div key={label} className="gh-get-row"><span><Icon /></span>{label}</div>
          ))}
        </div>
      </div>

      {/* ── Start the selected level (modules, lessons and exams are listed in the lesson sidebar) ── */}
      <div className="gh-topics">
        <button type="button" className="gh-start" disabled={!startStep} onClick={() => startStep && onOpen(startStep)}>
          {startStep ? <FaPlay size={13} /> : <FaLock size={13} />} {startLabel}
        </button>
        {earlierOpen.length > 0 && !startedLevel && !loading && (
          <p className="gh-advice">
            <FaLightbulb size={12} /> Level {level.id} builds on {earlierOpen.map(l => `Level ${l.id} (${l.name})`).join(' and ')}.
            You can start here directly — if a topic feels new, revise it in the earlier level first.
          </p>
        )}
      </div>
    </div>
  )
}

/* ══════════════════════════ Course player ══════════════════════════ */

const Player = ({ step, course, markRead, onOpen, onHome, onSaved, token, baseURL }: {
  step: Step
  course: Course
  markRead: (id: string) => void
  onOpen: (s: Step) => void
  onHome: (levelId?: number) => void
  onSaved: (p: ExamProgress) => void
  token?: string
  baseURL: string
}) => {
  const levelId = step.kind === 'lesson' ? step.lesson.levelId : step.exam.levelId
  const moduleKey = step.kind === 'lesson' ? step.lesson.moduleKey : step.exam.moduleKey
  const level = levelOf(levelId)
  const mod = MODULE_INFO[moduleKey]
  const steps = course.steps(levelId)
  const idx = steps.findIndex(s => stepKey(s) === stepKey(step))
  const prev = idx > 0 ? steps[idx - 1] : undefined
  const next = idx < steps.length - 1 ? steps[idx + 1] : undefined
  const moduleLessons = ALL_LESSONS.filter(l => l.levelId === levelId && l.moduleKey === moduleKey)
  const moduleExams = course.examsOf(levelId, moduleKey)
  const required = course.required(levelId, moduleKey)

  useEffect(() => { if (step.kind === 'lesson') markRead(step.lesson.id) }, [step, markRead])

  const stepTitle = (s: Step) => (s.kind === 'lesson' ? s.lesson.title : `${MODULE_INFO[s.exam.moduleKey].title} · ${examLabel(s.exam)}`)

  return (
    <div className="gl-player" style={{ ['--lc' as any]: level.color, ['--lbg' as any]: level.bg }}>
      <Sidebar levelId={levelId} current={step} course={course} onOpen={onOpen} onHome={onHome} />

      <div className="gl-main">
        <div className="gl-crumbs">
          <button type="button" onClick={() => onHome(levelId)}>Grammar Lessons</button>
          <span>/</span>
          <button type="button" onClick={() => onHome(levelId)}>Level {level.id} · {level.name}</button>
          <span>/</span>
          <b>Module {mod.no} · {mod.title}</b>
        </div>

        {step.kind === 'lesson' ? (
          <>
            <div className="gl-topic-head">
              <div className="gl-topic-title">
                <h1>{step.lesson.title}</h1>
                <p>{step.lesson.summary}</p>
                <div className="gl-topic-chips">
                  <span className="gl-chip">Module {mod.no} · Lesson {step.lesson.lessonNo} of {moduleLessons.length}</span>
                  <span className="gl-chip is-plain"><FaRegClock size={10} /> {step.lesson.minutes} min read</span>
                </div>
              </div>
            </div>
            <Lesson lesson={step.lesson} />
            {next?.kind === 'exam' && (
              <div className="gl-cta">
                <div className="gl-cta-ico"><FaFlagCheckered /></div>
                <div className="gl-cta-text">
                  <b>You have finished the {mod.title} lessons</b>
                  <span>
                    {moduleExams.length > 1
                      ? <>This module has {moduleExams.length} practice exams — pass {required} of them ({PASS_PERCENT}% or more) to complete it.</>
                      : <>Take the module exam — score {PASS_PERCENT}% or more to complete this module.</>}
                  </span>
                </div>
                <button type="button" className="gl-btn gl-btn-primary gl-btn-lg" onClick={() => onOpen(next)}>
                  Start Exam {next.exam.no} <FaArrowRight size={11} />
                </button>
              </div>
            )}
          </>
        ) : (
          <ExamView
            key={step.exam.id}
            exam={step.exam}
            course={course}
            lessons={moduleLessons}
            token={token}
            baseURL={baseURL}
            onSaved={onSaved}
            onOpen={onOpen}
            onHome={onHome}
          />
        )}

        <div className="gl-pager">
          {prev ? (
            <button type="button" className="gl-pager-btn" onClick={() => onOpen(prev)}>
              <FaArrowLeft size={11} /><span><small>Previous</small><b>{stepTitle(prev)}</b></span>
            </button>
          ) : <span />}
          {next ? (
            <button type="button" className="gl-pager-btn is-next" onClick={() => onOpen(next)}>
              <span><small>{next.kind === 'exam' ? 'Next · Exam' : 'Next'}</small><b>{stepTitle(next)}</b></span><FaArrowRight size={11} />
            </button>
          ) : <span />}
        </div>
      </div>
    </div>
  )
}

const Sidebar = ({ levelId, current, course, onOpen, onHome }: {
  levelId: number
  current: Step
  course: Course
  onOpen: (s: Step) => void
  onHome: (levelId?: number) => void
}) => {
  const { progress, read } = course
  const level = levelOf(levelId)
  const currentModule = current.kind === 'lesson' ? current.lesson.moduleKey : current.exam.moduleKey
  const [openMobile, setOpenMobile] = useState(false)
  const [openMods, setOpenMods] = useState<Record<string, boolean>>({ [currentModule]: true })
  // One module open at a time keeps the menu short — the current module opens automatically.
  useEffect(() => { setOpenMods({ [currentModule]: true }) }, [currentModule])
  const done = level.modules.filter(m => course.moduleDone(levelId, m.key)).length
  const pct = Math.round((done / level.modules.length) * 100)
  const activeKey = stepKey(current)

  return (
    <aside className={`gl-side ${openMobile ? 'is-open' : ''}`}>
      <div className="gl-side-head">
        <button type="button" className="gl-side-back" onClick={() => onHome(levelId)}><FaArrowLeft size={10} /> All levels</button>
        <button type="button" className="gl-side-toggle" onClick={() => setOpenMobile(o => !o)}>
          <FaListUl size={11} /> Course content <FaChevronDown size={10} className={openMobile ? 'is-flip' : ''} />
        </button>
      </div>
      <div className="gl-side-progress">
        <div className="gl-side-level-title"><span>Level {level.id}</span><b>{level.name}</b></div>
        <div className="gl-side-progress-row"><span>Modules completed</span><b>{done}/{level.modules.length}</b></div>
        <div className="gl-track is-sm"><i style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="gl-side-body">
        {level.modules.map(m => {
          const info = MODULE_INFO[m.key]
          const lessons = ALL_LESSONS.filter(l => l.levelId === levelId && l.moduleKey === m.key)
          const exams = course.examsOf(levelId, m.key)
          const passed = course.passedIn(levelId, m.key)
          const required = course.required(levelId, m.key)
          const modDone = course.moduleDone(levelId, m.key)
          const isOpen = !!openMods[m.key]
          return (
            <div key={m.key} className={`gl-side-mod ${modDone ? 'is-done' : ''}`}>
              <button type="button" className="gl-side-mod-head" aria-expanded={isOpen} onClick={() => setOpenMods(s => (s[m.key] ? {} : { [m.key]: true }))}>
                <span className="gl-side-mod-no">{modDone ? <FaCheck size={10} /> : info.no}</span>
                <span className="gl-side-mod-text">
                  <b>{info.title}</b>
                  <small>{lessons.length} lessons · {plural(exams.length, 'exam')} · {modDone ? 'Completed' : `${passed}/${required} passed`}</small>
                </span>
                <FaChevronDown size={10} className={isOpen ? 'is-flip' : ''} />
              </button>
              {isOpen && (
                <ul>
                  {lessons.map(l => {
                    const active = l.id === activeKey
                    const isRead = !!read[l.id]
                    return (
                      <li key={l.id}>
                        <button type="button" className={`gl-side-item ${isRead ? 'is-read' : ''} ${active ? 'is-active' : ''}`}
                          onClick={() => { onOpen({ kind: 'lesson', lesson: l }); setOpenMobile(false) }}>
                          <span className="gl-side-mark">{isRead ? <FaCheck size={8} /> : l.lessonNo}</span>
                          <span className="gl-side-label">{l.title}<small>{l.minutes} min read</small></span>
                        </button>
                      </li>
                    )
                  })}
                  <li className="gl-side-sub">Practice exams · pass {required} to complete</li>
                  {exams.map(e => {
                    const p = progress[e.id]
                    return (
                      <li key={e.id}>
                        <button type="button" className={`gl-side-item gl-side-exam ${p?.passed ? 'is-done' : ''} ${e.id === activeKey ? 'is-active' : ''}`}
                          onClick={() => { onOpen({ kind: 'exam', exam: e }); setOpenMobile(false) }}>
                          <span className="gl-side-mark">{p?.passed ? <FaCheck size={8} /> : <FaClipboardCheck size={9} />}</span>
                          <span className="gl-side-label">{examLabel(e)}<small>{e.questionCount} questions{p?.attempts ? ` · best ${p.bestPercent}%` : ` · pass ${PASS_PERCENT}%`}</small></span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </aside>
  )
}

/* ═══════════════════════════════ Lesson ═══════════════════════════════ */

const Lesson = ({ lesson }: { lesson: FlatLesson }) => {
  const mistakes = lesson.mistakes ?? []
  return (
    <article className="gl-lesson">
      <section className="gl-block">
        <h2 className="gl-block-title"><span>01</span> Explanation</h2>
        <p className="gl-intro"><Hl text={lesson.intro} /></p>
      </section>

      <section className="gl-block">
        <h2 className="gl-block-title"><span>02</span> Rules &amp; examples</h2>
        <div className="gl-rules">
          {lesson.rules.map((r, i) => (
            <div key={i} className="gl-rule">
              <div className="gl-rule-no">{i + 1}</div>
              <div className="gl-rule-body">
                <h3>{r.title}</h3>
                {r.text && <p><Hl text={r.text} /></p>}
                <div className="gl-examples">
                  <span className="gl-examples-label">Examples</span>
                  <ul>{r.examples.map((e, j) => <li key={j}><Hl text={e} /></li>)}</ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {mistakes.length > 0 && (
        <section className="gl-block">
          <h2 className="gl-block-title"><span>03</span> Common mistakes</h2>
          <div className="gl-mistakes">
            <div className="gl-mistakes-head"><span>Incorrect</span><span>Correct</span><span>Why</span></div>
            {mistakes.map((m, i) => (
              <div key={i} className="gl-mistake">
                <div className="gl-wrong"><FaTimesCircle size={12} /><span>{m.wrong}</span></div>
                <div className="gl-right"><FaCheckCircle size={12} /><span>{m.right}</span></div>
                <p>{m.why}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {lesson.tip && (
        <aside className="gl-tip">
          <span className="gl-tip-ico"><FaLightbulb size={14} /></span>
          <div><b>Pro tip</b><p><Hl text={lesson.tip} /></p></div>
        </aside>
      )}
    </article>
  )
}

/* ═══════════════════════════════ Exam ═══════════════════════════════ */

const ExamView = ({ exam, course, lessons, token, baseURL, onSaved, onOpen, onHome }: {
  exam: Exam
  course: Course
  lessons: FlatLesson[]
  token?: string
  baseURL: string
  onSaved: (p: ExamProgress) => void
  onOpen: (s: Step) => void
  onHome: (levelId?: number) => void
}) => {
  const [started, setStarted] = useState(false)
  const [questions, setQuestions] = useState<GrammarQuestion[] | null>(exam.questions ?? null)
  const [qError, setQError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const mod = MODULE_INFO[exam.moduleKey]
  const status = course.examStatus(exam)
  const previous = course.progress[exam.id]
  const total = course.examsOf(exam.levelId, exam.moduleKey).length
  const required = course.required(exam.levelId, exam.moduleKey)
  const passedIn = course.passedIn(exam.levelId, exam.moduleKey)

  // Bank exams: questions come from the server when the exam is opened.
  useEffect(() => {
    if (exam.questions || !token) return
    let cancelled = false
    setQError('')
    fetch(`${baseURL}/api/student/grammar-lessons/exams/${exam.id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        if (cancelled) return
        if (!data.success || !data.exam?.questions?.length) throw new Error(data.message)
        setQuestions(data.exam.questions)
      })
      .catch(() => !cancelled && setQError('This exam could not be loaded. Check your connection and try again.'))
    return () => { cancelled = true }
  }, [exam.id, exam.questions, token, baseURL, reloadKey])

  if (started && questions) {
    return (
      <Quiz exam={exam} questions={questions} course={course} token={token} baseURL={baseURL} onSaved={onSaved}
        onReview={() => lessons[0] && onOpen({ kind: 'lesson', lesson: lessons[0] })}
        onOpen={onOpen} onHome={onHome} />
    )
  }

  const count = questions?.length ?? exam.questionCount
  return (
    <>
      <div className="gl-topic-head">
        <div className="gl-topic-title">
          <h1>{mod.title} — {examLabel(exam)}</h1>
          <p>Module {mod.no} of Level {exam.levelId} · exam {exam.no} of {total}. Covers: {lessons.map(l => l.title).join(', ')}.</p>
          <div className="gl-topic-chips">
            <span className="gl-chip"><FaRegQuestionCircle size={10} /> {count} questions</span>
            <span className="gl-chip is-plain">Pass mark {PASS_PERCENT}%</span>
            <span className="gl-chip is-plain">Module: {passedIn}/{required} exams passed</span>
            {status === 'done' && <span className="gl-chip is-done"><FaCheckCircle size={10} /> Passed · best {previous?.bestPercent}%</span>}
            {status === 'retry' && <span className="gl-chip is-retry">Best {previous?.bestPercent}% · need {PASS_PERCENT}%</span>}
          </div>
        </div>
      </div>
      <div className="gl-exam-card">
        <div className="gl-exam-ico"><FaClipboardCheck /></div>
        <div className="gl-exam-body">
          <b>{status === 'done' ? 'Retake the exam any time to improve your score' : 'Ready for the exam?'}</b>
          <ul>
            <li>{count} multiple-choice questions on {mod.title}.</li>
            <li>After each answer you will see whether it is correct, with an explanation.</li>
            <li>
              Score {PASS_PERCENT}% or more to pass.{' '}
              {total > 1 ? `Pass ${required} of the ${total} exams in this module to complete it.` : 'Passing it completes the module.'}
            </li>
            <li>Options are shuffled on every attempt. You can retake as many times as you like.</li>
          </ul>
          {qError && <div className="gl-alert"><FaExclamationTriangle size={12} /> {qError}</div>}
          <div className="gl-exam-actions">
            {qError ? (
              <button type="button" className="gl-btn gl-btn-primary gl-btn-lg" onClick={() => setReloadKey(k => k + 1)}>
                <FaRedoAlt size={11} /> Try again
              </button>
            ) : (
              <button type="button" className="gl-btn gl-btn-primary gl-btn-lg" disabled={!questions} onClick={() => setStarted(true)}>
                {questions ? <FaPlay size={11} /> : <FaSpinner className="gl-spin" size={11} />} {!questions ? 'Loading exam…' : previous?.attempts ? 'Retake exam' : 'Start exam'}
              </button>
            )}
            {lessons[0] && (
              <button type="button" className="gl-btn gl-btn-lg" onClick={() => onOpen({ kind: 'lesson', lesson: lessons[0] })}>
                <FaBookOpen size={11} /> Revise the lessons
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

type Prepared = GrammarQuestion & { order: number[] }  // order[displayPos] = original option index
const KEYS = 'abcdef'

const Quiz = ({ exam, questions: source, course, token, baseURL, onSaved, onReview, onOpen, onHome }: {
  exam: Exam
  questions: GrammarQuestion[]
  course: Course
  token?: string
  baseURL: string
  onSaved: (p: ExamProgress) => void
  onReview: () => void
  onOpen: (s: Step) => void
  onHome: (levelId?: number) => void
}) => {
  const prepare = useCallback((): Prepared[] => source.map(q => ({ ...q, order: shuffleIdx(q.options.length) })), [source])
  const blank = useCallback(() => source.map(() => null as number | null), [source])
  const [questions, setQuestions] = useState<Prepared[]>(prepare)
  const [cur, setCur] = useState(0)
  const [selected, setSelected] = useState<(number | null)[]>(blank)   // pending choice (original option index)
  const [checked, setChecked] = useState<(number | null)[]>(blank)     // committed answer (original option index)
  const [finished, setFinished] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saved, setSaved] = useState<ExamProgress | null>(null)
  const previous = useMemo(() => course.progress[exam.id], []) // eslint-disable-line react-hooks/exhaustive-deps

  const q = questions[cur]
  const isChecked = checked[cur] !== null
  const choice = isChecked ? checked[cur] : selected[cur]
  const answeredCount = checked.filter(c => c !== null).length
  const isLast = cur === questions.length - 1

  const score = useMemo(() => questions.reduce((s, qq, i) => s + (checked[i] === qq.answer ? 1 : 0), 0), [questions, checked])
  const percent = Math.round((score / questions.length) * 100)
  const passed = percent >= PASS_PERCENT

  const select = (orig: number) => { if (!isChecked) setSelected(s => s.map((v, i) => (i === cur ? orig : v))) }
  const check = () => { if (!isChecked && selected[cur] !== null) setChecked(c => c.map((v, i) => (i === cur ? selected[cur] : v))) }

  const finish = async () => {
    setFinished(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (!token) return
    setSaving(true)
    setSaveError('')
    try {
      // Bank exams are graded on the server from the answer key; questions keep their original order.
      const body = exam.builtin
        ? { score, total: questions.length, levelId: exam.levelId, moduleKey: exam.moduleKey }
        : { answers: checked }
      const res = await fetch(`${baseURL}/api/student/grammar-lessons/${exam.id}/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.message)
      setSaved(data.progress)
      onSaved(data.progress)
    } catch {
      setSaveError('Your score could not be saved. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  const advance = () => {
    if (!isChecked) return check()
    if (isLast) {
      if (answeredCount === questions.length) finish()
      else setCur(checked.findIndex(c => c === null))
    } else setCur(c => c + 1)
  }

  const restart = () => {
    setQuestions(prepare())
    setSelected(blank())
    setChecked(blank())
    setCur(0)
    setFinished(false)
    setSaveError('')
    setSaved(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Keyboard: A–F / 1–6 choose, Enter checks or moves on.
  useEffect(() => {
    if (finished) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      const k = e.key.toLowerCase()
      const pos = k.length === 1 && '123456'.includes(k) ? Number(k) - 1 : k.length === 1 && KEYS.includes(k) ? KEYS.indexOf(k) : -1
      if (pos >= 0 && pos < q.order.length) { e.preventDefault(); select(q.order[pos]) }
      else if (e.key === 'Enter') { e.preventDefault(); advance() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (finished) {
    return (
      <Result
        exam={exam} course={course} questions={questions} checked={checked} score={score} percent={percent} passed={passed}
        saving={saving} saveError={saveError} saved={saved} previous={previous}
        onRetry={restart} onReview={onReview} onOpen={onOpen} onHome={onHome}
      />
    )
  }

  const correctSoFar = score
  return (
    <div className="gl-quiz">
      <div className="gl-quiz-title">{MODULE_INFO[exam.moduleKey].title} — {examLabel(exam)}</div>
      <div className="gl-quiz-top">
        <div className="gl-quiz-count">
          <b>Question {cur + 1}</b><span> of {questions.length}</span>
        </div>
        <div className="gl-quiz-score">
          <span><FaCheckCircle size={11} /> {correctSoFar} correct</span>
          <span className="is-muted">{answeredCount}/{questions.length} answered</span>
        </div>
      </div>
      <div className="gl-segments">
        {questions.map((qq, i) => (
          <button key={i} type="button" aria-label={`Go to question ${i + 1}`} onClick={() => setCur(i)}
            className={`${i === cur ? 'is-cur' : ''} ${checked[i] === null ? '' : checked[i] === qq.answer ? 'is-ok' : 'is-bad'}`} />
        ))}
      </div>

      <div className="gl-q-card">
        <p className="gl-q-label">Choose the correct answer</p>
        <h2 className="gl-q">{q.q}</h2>
        <div className="gl-options" role="radiogroup">
          {q.order.map((orig, pos) => {
            const isCorrect = orig === q.answer
            const isChosen = orig === choice
            const cls = !isChecked ? (isChosen ? 'is-selected' : '') : isCorrect ? 'is-correct' : isChosen ? 'is-wrong' : 'is-dim'
            return (
              <button key={orig} type="button" role="radio" aria-checked={isChosen} className={`gl-option ${cls}`} disabled={isChecked} onClick={() => select(orig)}>
                <span className="gl-opt-key">{String.fromCharCode(65 + pos)}</span>
                <span className="gl-opt-text">{q.options[orig]}</span>
                {isChecked && isCorrect && <FaCheckCircle className="gl-opt-ico" />}
                {isChecked && isChosen && !isCorrect && <FaTimesCircle className="gl-opt-ico" />}
              </button>
            )
          })}
        </div>

        {isChecked && (
          <div className={`gl-feedback ${checked[cur] === q.answer ? 'is-ok' : 'is-bad'}`}>
            <span className="gl-feedback-ico">{checked[cur] === q.answer ? <FaCheckCircle /> : <FaTimesCircle />}</span>
            <div>
              <b>{checked[cur] === q.answer ? 'Correct!' : <>Incorrect — the correct answer is “{q.options[q.answer]}”.</>}</b>
              {q.explain && <p>{q.explain}</p>}
            </div>
          </div>
        )}
      </div>

      <div className="gl-quiz-nav">
        <button type="button" className="gl-btn" disabled={cur === 0} onClick={() => setCur(c => c - 1)}><FaArrowLeft size={11} /> Previous</button>
        <span className="gl-kbd-hint"><FaKeyboard size={12} /> Press <kbd>A</kbd>–<kbd>D</kbd> to choose, <kbd>Enter</kbd> to continue</span>
        {!isChecked ? (
          <button type="button" className="gl-btn gl-btn-primary" disabled={selected[cur] === null} onClick={check}>Check answer</button>
        ) : isLast && answeredCount === questions.length ? (
          <button type="button" className="gl-btn gl-btn-primary" onClick={finish}>See my result <FaTrophy size={11} /></button>
        ) : (
          <button type="button" className="gl-btn gl-btn-primary" onClick={advance}>
            {isLast ? 'Go to unanswered' : 'Next question'} <FaArrowRight size={11} />
          </button>
        )}
      </div>
    </div>
  )
}

/* ═══════════════════════════════ Result ═══════════════════════════════ */

const Result = ({ exam, course, questions, checked, score, percent, passed, saving, saveError, saved, previous, onRetry, onReview, onOpen, onHome }: {
  exam: Exam
  course: Course
  questions: Prepared[]
  checked: (number | null)[]
  score: number
  percent: number
  passed: boolean
  saving: boolean
  saveError: string
  saved: ExamProgress | null
  previous?: ExamProgress
  onRetry: () => void
  onReview: () => void
  onOpen: (s: Step) => void
  onHome: (levelId?: number) => void
}) => {
  const [onlyWrong, setOnlyWrong] = useState(false)
  const wrong = questions.length - score
  const best = saved?.bestPercent ?? Math.max(previous?.bestPercent ?? 0, percent)
  const attempts = saved?.attempts ?? (previous?.attempts ?? 0) + 1
  const mod = MODULE_INFO[exam.moduleKey]
  const level = levelOf(exam.levelId)

  // Evaluated with the freshly saved progress (the course is rebuilt after onSaved).
  const modDone = course.moduleDone(exam.levelId, exam.moduleKey)
  const remaining = Math.max(0, course.required(exam.levelId, exam.moduleKey) - course.passedIn(exam.levelId, exam.moduleKey))
  const levelDone = course.levelDone(exam.levelId)
  const nextExam = course.examsOf(exam.levelId, exam.moduleKey).find(e => e.id !== exam.id && !course.progress[e.id]?.passed)
  const modIdx = level.modules.findIndex(m => m.key === exam.moduleKey)
  const nextModuleKey = level.modules[modIdx + 1]?.key
  const nextModuleFirst = nextModuleKey ? ALL_LESSONS.find(l => l.levelId === exam.levelId && l.moduleKey === nextModuleKey) : undefined
  const nextLevel = GRAMMAR_LEVELS.find(l => l.id === exam.levelId + 1)
  const nextLevelFirst = nextLevel ? course.steps(nextLevel.id)[0] : undefined

  let primary: JSX.Element
  if (!passed) {
    primary = <button type="button" className="gl-btn gl-btn-primary gl-btn-lg" onClick={onReview}><FaBookOpen size={11} /> Revise the lessons</button>
  } else if (!modDone && nextExam) {
    primary = (
      <button type="button" className="gl-btn gl-btn-primary gl-btn-lg" onClick={() => onOpen({ kind: 'exam', exam: nextExam })}>
        Next: Exam {nextExam.no} <FaArrowRight size={11} />
      </button>
    )
  } else if (nextModuleFirst) {
    primary = (
      <button type="button" className="gl-btn gl-btn-primary gl-btn-lg" onClick={() => onOpen({ kind: 'lesson', lesson: nextModuleFirst })}>
        Next module: {MODULE_INFO[nextModuleFirst.moduleKey].title} <FaArrowRight size={11} />
      </button>
    )
  } else if (levelDone && nextLevelFirst && nextLevel) {
    primary = (
      <button type="button" className="gl-btn gl-btn-primary gl-btn-lg" onClick={() => onOpen(nextLevelFirst)}>
        Start Level {nextLevel.id} <FaArrowRight size={11} />
      </button>
    )
  } else {
    primary = <button type="button" className="gl-btn gl-btn-primary gl-btn-lg" onClick={() => onHome(exam.levelId)}>Back to Grammar home</button>
  }

  return (
    <div className="gl-result">
      <section className={`gl-result-card ${passed ? 'is-pass' : 'is-fail'}`}>
        <div className="gl-ring" style={{ ['--p' as any]: percent, ['--rc' as any]: passed ? '#16a34a' : '#ea580c' }}>
          <b>{percent}%</b><small>{score} / {questions.length}</small>
        </div>
        <div className="gl-result-main">
          <span className={`gl-result-tag ${passed ? 'is-pass' : 'is-fail'}`}>{passed ? 'Passed' : `Below ${PASS_PERCENT}%`}</span>
          <h2>{!passed ? 'Almost there — revise and try again' : modDone ? <>Module completed <FaTrophy /></> : 'Exam passed'}</h2>
          <p>
            {!passed
              ? <>You need {PASS_PERCENT}% to pass <b>{examLabel(exam)}</b>. Revise the {mod.title} lessons — the options are shuffled on every attempt.</>
              : levelDone
                ? <>You have completed every module of <b>Level {level.id} · {level.name}</b>.</>
                : modDone
                  ? <>You have completed <b>{mod.title}</b>. Keep practising the other exams any time.</>
                  : <>Pass {plural(remaining, 'more exam')} in <b>{mod.title}</b> to complete the module.</>}
          </p>
          <div className="gl-result-stats">
            <div><b className="is-green">{score}</b><span>Correct</span></div>
            <div><b className="is-red">{wrong}</b><span>Incorrect</span></div>
            <div><b>{best}%</b><span>Best score</span></div>
            <div><b>{attempts}</b><span>Attempt{attempts === 1 ? '' : 's'}</span></div>
          </div>
          {saving && <span className="gl-note"><FaSpinner className="gl-spin" size={11} /> Saving your score…</span>}
          {saveError && <span className="gl-note is-error"><FaExclamationTriangle size={11} /> {saveError}</span>}
          <div className="gl-result-actions">
            {primary}
            <button type="button" className="gl-btn gl-btn-lg" onClick={onRetry}><FaRedoAlt size={11} /> Retake exam</button>
          </div>
        </div>
      </section>

      <section className="gl-review">
        <div className="gl-review-head">
          <h3>Answer review</h3>
          <div className="gl-seg is-sm">
            <button type="button" className={!onlyWrong ? 'is-active' : ''} onClick={() => setOnlyWrong(false)}>All ({questions.length})</button>
            <button type="button" className={onlyWrong ? 'is-active' : ''} onClick={() => setOnlyWrong(true)} disabled={wrong === 0}>Incorrect ({wrong})</button>
          </div>
        </div>
        {questions.map((qq, i) => {
          const ok = checked[i] === qq.answer
          if (onlyWrong && ok) return null
          return (
            <div key={i} className={`gl-review-row ${ok ? 'is-ok' : 'is-bad'}`}>
              <span className="gl-review-no">{i + 1}</span>
              <div className="gl-review-body">
                <p className="gl-review-q">{qq.q}</p>
                <div className="gl-review-a">
                  {!ok && <span className="gl-your"><FaTimesCircle size={11} /> Your answer: {checked[i] !== null ? qq.options[checked[i]!] : 'Not answered'}</span>}
                  <span className="gl-correct"><FaCheckCircle size={11} /> {ok ? 'Your answer' : 'Correct answer'}: {qq.options[qq.answer]}</span>
                </div>
                {qq.explain && <p className="gl-review-x">{qq.explain}</p>}
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}

/* ═══════════════════════════════ Styles ═══════════════════════════════ */

const CSS = `
.gl-root { --t: var(--dash-text, #0f172a); --g: var(--dash-gray, #64748b); --bd: var(--dash-border, #e2e8f0);
  --card: var(--dash-card-bg, #ffffff); --pg: var(--dash-page-bg, #f8fafc); --or: #ff7a00; --or-d: #ea6c00;
  --lc: #ff7a00; --lbg: #fff7ed;
  color: var(--t); padding: 4px 2px 32px; font-size: 14px; }
.gl-root h1, .gl-root h2, .gl-root h3 { color: var(--t); margin: 0; letter-spacing: -.01em; }
.gl-root p { margin: 0; }
/* cancel the site-wide section padding; sections that need their own padding re-declare it below */
.gl-root section { padding: 0; }
.gl-root section.gl-result-card { padding: 26px 28px; }
.gl-root button { font-family: inherit; }

/* ── primitives ── */
.gl-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid var(--bd); background: var(--card);
  color: var(--t); border-radius: 10px; padding: 9px 16px; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap;
  transition: background .15s, border-color .15s, color .15s, box-shadow .15s; }
.gl-btn:hover:not(:disabled) { border-color: #cbd5e1; background: var(--pg); }
.gl-btn:disabled { opacity: .45; cursor: not-allowed; }
.gl-btn:focus-visible, .gl-option:focus-visible, .gl-row-body:focus-visible { outline: 3px solid rgba(255,122,0,.35); outline-offset: 2px; }
.gl-btn-primary { background: var(--or); border-color: var(--or); color: #fff; box-shadow: 0 1px 2px rgba(234,108,0,.25); }
.gl-btn-primary:hover:not(:disabled) { background: var(--or-d); border-color: var(--or-d); color: #fff; }
.gl-btn-lg { padding: 11px 20px; font-size: 13.5px; border-radius: 11px; }
.gl-btn-sm { padding: 6px 12px; font-size: 12px; border-radius: 8px; }
.gl-chip { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 600; padding: 4px 10px; border-radius: 999px;
  background: var(--lbg); color: var(--lc); white-space: nowrap; }
.gl-chip.is-plain { background: var(--pg); color: var(--g); border: 1px solid var(--bd); }
.gl-chip.is-done { background: #dcfce7; color: #15803d; }
.gl-chip.is-retry { background: #ffedd5; color: #c2410c; }
.gl-chip.is-locked { background: var(--pg); color: var(--g); border: 1px solid var(--bd); }
.gl-badge { font-size: 11.5px; font-weight: 600; padding: 3px 9px; border-radius: 6px; white-space: nowrap; }
.gl-badge.is-done { background: #dcfce7; color: #15803d; }
.gl-badge.is-retry { background: #ffedd5; color: #c2410c; }
.gl-badge.is-locked { background: var(--pg); color: var(--g); border: 1px solid var(--bd); }
.gl-track { height: 8px; background: #eef2f6; border-radius: 99px; overflow: hidden; }
.gl-track.is-sm { height: 6px; }
.gl-track i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #ffa149, var(--or)); transition: width .5s ease; }
.gl-alert { display: flex; align-items: center; gap: 8px; background: #fff7ed; border: 1px solid #fed7aa; color: #9a3412;
  border-radius: 10px; padding: 10px 14px; font-size: 13px; margin-bottom: 16px; }
.gl-loading { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 100px 0; color: var(--g); }
.gl-spin { animation: gl-spin 1s linear infinite; }
@keyframes gl-spin { to { transform: rotate(360deg); } }
.gl-hl { background: var(--lbg); color: var(--lc); padding: 1px 4px; border-radius: 4px; font-weight: 600; }
kbd { font-family: inherit; font-size: 10.5px; font-weight: 700; background: var(--card); border: 1px solid var(--bd); border-bottom-width: 2px;
  border-radius: 4px; padding: 0 5px; color: var(--t); }

/* ── home: hero ── */
.gl-hero { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(300px, 1fr); gap: 0; background: var(--card);
  border: 1px solid var(--bd); border-radius: 18px; overflow: hidden; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(15,23,42,.04); }
.gl-hero-main { padding: 28px 30px; background: radial-gradient(120% 140% at 0% 0%, #fff4e8 0%, var(--card) 55%); }
.gl-eyebrow { display: inline-flex; align-items: center; gap: 7px; font-size: 11.5px; font-weight: 700; color: var(--or);
  text-transform: uppercase; letter-spacing: .07em; }
.gl-hero h1 { font-size: 28px; font-weight: 800; margin: 8px 0 8px; }
.gl-hero-main > p { font-size: 14px; color: var(--g); line-height: 1.65; max-width: 620px; }
.gl-hero-main > p b { color: var(--t); }
.gl-resume { display: flex; align-items: center; gap: 16px; justify-content: space-between; flex-wrap: wrap; margin-top: 20px;
  background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 14px 16px; max-width: 620px; }
.gl-resume.is-done { justify-content: flex-start; color: #f59e0b; }
.gl-resume-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.gl-resume-info span { font-size: 11.5px; font-weight: 600; color: var(--g); text-transform: uppercase; letter-spacing: .05em; }
.gl-resume-info b { font-size: 16px; color: var(--t); }
.gl-resume-info small { font-size: 12px; color: var(--g); }
.gl-hero-side { padding: 26px 28px; border-left: 1px solid var(--bd); display: flex; flex-direction: column; justify-content: center; gap: 12px; }
.gl-progress-head { display: flex; justify-content: space-between; align-items: baseline; }
.gl-progress-head span { font-size: 13px; font-weight: 600; color: var(--g); }
.gl-progress-head b { font-size: 24px; font-weight: 800; }
.gl-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 6px; }
.gl-stat { display: flex; align-items: center; gap: 10px; background: var(--pg); border: 1px solid var(--bd); border-radius: 12px; padding: 10px 12px; }
.gl-stat > div { display: flex; flex-direction: column; min-width: 0; }
.gl-stat b { font-size: 17px; font-weight: 800; line-height: 1.15; }
.gl-stat b small { font-size: 12px; font-weight: 600; color: var(--g); }
.gl-stat > div > span { font-size: 11.5px; color: var(--g); }
.gl-stat-ico { width: 32px; height: 32px; border-radius: 9px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 14px; }
.gl-stat-ico.is-green { background: #dcfce7; color: #16a34a; }
.gl-stat-ico.is-blue { background: #dbeafe; color: #2563eb; }
.gl-stat-ico.is-orange { background: #ffedd5; color: #ea580c; }
.gl-stat-ico.is-violet { background: #ede9fe; color: #7c3aed; }

/* ── home: level path ── */
.gl-path { display: flex; align-items: center; gap: 0; margin-bottom: 16px; }
.gl-path-line { flex: 1; height: 2px; min-width: 16px; background: var(--bd); margin: 0 6px; }
.gl-path-line.is-on { background: #cbd5e1; }
.gl-step { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 14px; border: 1px solid var(--bd);
  background: var(--card); cursor: pointer; text-align: left; flex: 0 1 300px; min-width: 0; transition: all .15s; color: var(--t); }
.gl-step:hover { border-color: #cbd5e1; }
.gl-step.is-active { border-color: var(--lc); box-shadow: 0 0 0 3px var(--lbg); }
.gl-step-dot { width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  font-weight: 800; font-size: 14px; background: var(--lbg); color: var(--lc); border: 2px solid transparent; }
.gl-step.is-active .gl-step-dot { background: var(--lc); color: #fff; }
.gl-step.is-done .gl-step-dot { background: #16a34a; color: #fff; }
.gl-step.is-locked .gl-step-dot { background: var(--pg); color: var(--g); border-color: var(--bd); }
.gl-step-text { display: flex; flex-direction: column; min-width: 0; }
.gl-step-text small { font-size: 11px; font-weight: 700; color: var(--g); text-transform: uppercase; letter-spacing: .06em; }
.gl-step-text b { font-size: 15px; font-weight: 800; }
.gl-step-text em { font-size: 12px; font-style: normal; color: var(--g); }

/* ── home: topic list ── */
.gl-panel { background: var(--card); border: 1px solid var(--bd); border-radius: 18px; overflow: hidden; box-shadow: 0 1px 3px rgba(15,23,42,.04); }
.gl-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 18px 22px;
  border-bottom: 1px solid var(--bd); background: linear-gradient(90deg, var(--lbg), var(--card) 70%); }
.gl-panel-head h2 { font-size: 18px; font-weight: 800; }
.gl-panel-head p { font-size: 13px; color: var(--g); margin-top: 3px; }
.gl-meter { display: flex; flex-direction: column; gap: 6px; min-width: 200px; }
.gl-meter span { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: var(--g); justify-content: flex-end; }
.gl-meter .gl-track i { background: var(--lc); }
.gl-list { list-style: none; margin: 0; padding: 6px 0; }
.gl-row { display: flex; align-items: center; gap: 16px; padding: 14px 22px; position: relative; }
.gl-row + .gl-row { border-top: 1px solid var(--bd); }
.gl-row:hover:not(.is-locked) { background: var(--pg); }
.gl-row-mark { width: 32px; height: 32px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 800; border: 2px solid var(--bd); color: var(--g); background: var(--card); }
.gl-row.is-new .gl-row-mark, .gl-row.is-retry .gl-row-mark { border-color: var(--lc); color: var(--lc); }
.gl-row.is-done .gl-row-mark { background: #16a34a; border-color: #16a34a; color: #fff; }
.gl-row-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; text-align: left; background: none; border: 0;
  padding: 0; cursor: pointer; color: var(--t); border-radius: 6px; }
.gl-row-body:disabled { cursor: not-allowed; }
.gl-row-title { font-size: 15px; font-weight: 700; }
.gl-row-sum { font-size: 13px; color: var(--g); line-height: 1.5; }
.gl-row-meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--g); margin-top: 2px; }
.gl-row-meta span { display: inline-flex; align-items: center; gap: 5px; }
.gl-row-side { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.gl-row.is-locked .gl-row-title, .gl-row.is-locked .gl-row-sum { opacity: .55; }

/* ── player layout ── */
.gl-player { display: grid; grid-template-columns: 290px minmax(0, 1fr); gap: 22px; align-items: start; }
.gl-side { position: sticky; top: 16px; background: var(--card); border: 1px solid var(--bd); border-radius: 16px; overflow: hidden;
  max-height: calc(100vh - 120px); display: flex; flex-direction: column; }
.gl-side-head { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; border-bottom: 1px solid var(--bd); }
.gl-side-back { display: inline-flex; align-items: center; gap: 6px; background: none; border: 0; color: var(--g); font-size: 12.5px;
  font-weight: 600; cursor: pointer; padding: 4px 6px; border-radius: 6px; }
.gl-side-back:hover { color: var(--or); background: var(--pg); }
.gl-side-toggle { display: none; align-items: center; gap: 6px; background: var(--pg); border: 1px solid var(--bd); color: var(--t);
  font-size: 12.5px; font-weight: 600; border-radius: 8px; padding: 5px 10px; cursor: pointer; }
.is-flip { transform: rotate(180deg); }
.gl-side-progress { padding: 12px 16px; border-bottom: 1px solid var(--bd); display: grid; gap: 7px; }
.gl-side-progress-row { display: flex; justify-content: space-between; font-size: 12px; color: var(--g); font-weight: 600; }
.gl-side-progress b { color: var(--t); }
.gl-side-body { overflow-y: auto; padding: 6px 0 8px; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: transparent transparent; scrollbar-gutter: stable; }
.gl-side-body:hover { scrollbar-color: #cbd5e1 transparent; }
.gl-side-body::-webkit-scrollbar { width: 6px; }
.gl-side-body::-webkit-scrollbar-track { background: transparent; }
.gl-side-body::-webkit-scrollbar-thumb { background: transparent; border-radius: 99px; }
.gl-side-body:hover::-webkit-scrollbar-thumb { background: #cbd5e1; }
.gl-side-body::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
.gl-side-body::-webkit-scrollbar-button { display: none; height: 0; }
.gl-side-level-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; background: none; border: 0;
  padding: 10px 16px; cursor: pointer; color: var(--g); text-align: left; }
.gl-side-level-head > span { display: flex; flex-direction: column; }
.gl-side-level-head b { font-size: 13px; color: var(--t); font-weight: 700; }
.gl-side-level-head small { font-size: 11.5px; }
.gl-side-level ul { list-style: none; margin: 0 0 6px; padding: 0; }
.gl-side-item { display: flex; align-items: flex-start; gap: 10px; width: 100%; background: none; border: 0; border-left: 3px solid transparent;
  padding: 8px 14px 8px 13px; text-align: left; cursor: pointer; color: var(--t); }
.gl-side-item:hover:not(:disabled) { background: var(--pg); }
.gl-side-item:disabled { cursor: not-allowed; opacity: .5; }
.gl-side-item.is-active { background: var(--lbg); border-left-color: var(--lc); }
.gl-side-mark { width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  font-size: 10.5px; font-weight: 800; border: 1.5px solid var(--bd); color: var(--g); margin-top: 1px; }
.gl-side-item.is-done .gl-side-mark { background: #16a34a; border-color: #16a34a; color: #fff; }
.gl-side-item.is-active .gl-side-mark { border-color: var(--lc); color: var(--lc); }
.gl-side-item.is-active.is-done .gl-side-mark { color: #fff; }
.gl-side-label { display: flex; flex-direction: column; font-size: 13px; font-weight: 600; line-height: 1.35; }
.gl-side-item.is-active .gl-side-label { color: var(--lc); }
.gl-side-label small { font-size: 11px; color: var(--g); font-weight: 500; margin-top: 2px; }

.gl-main { min-width: 0; max-width: 880px; }
.gl-crumbs { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; font-size: 12.5px; color: var(--g); margin-bottom: 12px; }
.gl-crumbs button { background: none; border: 0; padding: 0; color: var(--g); cursor: pointer; font-size: inherit; }
.gl-crumbs button:hover { color: var(--or); text-decoration: underline; }
.gl-crumbs b { color: var(--t); font-weight: 600; }
.gl-topic-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; flex-wrap: wrap;
  padding-bottom: 18px; margin-bottom: 22px; border-bottom: 1px solid var(--bd); }
.gl-topic-title { min-width: 0; flex: 1 1 360px; }
.gl-topic-title h1 { font-size: 27px; font-weight: 800; }
.gl-topic-title > p { font-size: 14.5px; color: var(--g); margin-top: 5px; }
.gl-topic-chips { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 12px; }
.gl-seg { display: inline-flex; background: var(--pg); border: 1px solid var(--bd); border-radius: 12px; padding: 4px; gap: 2px; }
.gl-seg button { display: inline-flex; align-items: center; gap: 7px; border: 0; background: transparent; color: var(--g);
  padding: 8px 16px; border-radius: 9px; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.gl-seg button:hover:not(:disabled):not(.is-active) { color: var(--t); }
.gl-seg button:disabled { opacity: .45; cursor: not-allowed; }
.gl-seg button.is-active { background: var(--card); color: var(--t); box-shadow: 0 1px 3px rgba(15,23,42,.12); }
.gl-seg.is-sm button { padding: 5px 12px; font-size: 12px; }

/* ── lesson ── */
.gl-lesson { display: grid; gap: 30px; }
.gl-block-title { display: flex; align-items: center; gap: 10px; font-size: 17px !important; font-weight: 800; margin-bottom: 14px !important; }
.gl-block-title span { font-size: 11.5px; font-weight: 800; color: var(--lc); background: var(--lbg); border-radius: 6px; padding: 3px 7px; letter-spacing: .04em; }
.gl-intro { font-size: 15px; line-height: 1.8; color: var(--t); background: var(--card); border: 1px solid var(--bd);
  border-left: 4px solid var(--lc); border-radius: 12px; padding: 16px 20px; }
.gl-rules { display: grid; gap: 12px; }
.gl-rule { display: flex; gap: 14px; background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 16px 18px; }
.gl-rule-no { width: 30px; height: 30px; border-radius: 9px; background: var(--lbg); color: var(--lc); font-weight: 800; font-size: 13.5px;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.gl-rule-body { flex: 1; min-width: 0; }
.gl-rule h3 { font-size: 15.5px; font-weight: 700; }
.gl-rule-body > p { font-size: 14px; color: var(--g); line-height: 1.65; margin-top: 4px; }
.gl-examples { margin-top: 12px; background: var(--pg); border: 1px solid var(--bd); border-radius: 10px; padding: 10px 14px; }
.gl-examples-label { display: block; font-size: 10.5px; font-weight: 800; color: var(--g); text-transform: uppercase; letter-spacing: .08em; margin-bottom: 6px; }
.gl-examples ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
.gl-examples li { position: relative; padding-left: 16px; font-size: 14px; line-height: 1.6; }
.gl-examples li::before { content: ''; position: absolute; left: 2px; top: 9px; width: 6px; height: 6px; border-radius: 50%; background: var(--lc); }
.gl-mistakes { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; overflow: hidden; }
.gl-mistakes-head, .gl-mistake { display: grid; grid-template-columns: 1fr 1fr 1.15fr; gap: 16px; padding: 12px 18px; align-items: start; }
.gl-mistakes-head { background: var(--pg); border-bottom: 1px solid var(--bd); font-size: 11px; font-weight: 800; color: var(--g);
  text-transform: uppercase; letter-spacing: .08em; padding-top: 9px; padding-bottom: 9px; }
.gl-mistake + .gl-mistake { border-top: 1px solid var(--bd); }
.gl-wrong, .gl-right { display: flex; gap: 8px; align-items: flex-start; font-size: 14px; line-height: 1.5; }
.gl-wrong svg, .gl-right svg { margin-top: 4px; flex-shrink: 0; }
.gl-wrong { color: #b91c1c; }
.gl-wrong span { text-decoration: line-through; text-decoration-color: rgba(185,28,28,.5); }
.gl-right { color: #15803d; font-weight: 600; }
.gl-mistake p { font-size: 13px; color: var(--g); line-height: 1.55; }
.gl-tip { display: flex; gap: 12px; align-items: flex-start; background: #fffbeb; border: 1px solid #fde68a; border-radius: 14px; padding: 14px 18px; }
.gl-tip-ico { width: 30px; height: 30px; border-radius: 9px; background: #fef3c7; color: #b45309; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.gl-tip b { font-size: 13.5px; color: #92400e; }
.gl-tip p { font-size: 14px; line-height: 1.6; color: #78350f; margin-top: 2px; }
.gl-cta { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-top: 30px; border-radius: 16px; padding: 18px 22px;
  background: linear-gradient(110deg, #fff4e8, var(--card) 75%); border: 1px solid #fed7aa; }
.gl-cta-ico { width: 44px; height: 44px; border-radius: 12px; background: var(--or); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }
.gl-cta-text { flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 2px; }
.gl-cta-text b { font-size: 15.5px; }
.gl-cta-text span { font-size: 13px; color: var(--g); }
.gl-pager { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; }
.gl-pager-btn { display: flex; align-items: center; gap: 12px; background: var(--card); border: 1px solid var(--bd); border-radius: 12px;
  padding: 12px 16px; cursor: pointer; color: var(--g); text-align: left; min-width: 0; }
.gl-pager-btn:hover:not(.is-locked) { border-color: #cbd5e1; color: var(--t); }
.gl-pager-btn > span { display: flex; flex-direction: column; min-width: 0; }
.gl-pager-btn small { font-size: 11.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; }
.gl-pager-btn b { font-size: 14px; color: var(--t); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gl-pager-btn.is-next { justify-content: flex-end; text-align: right; grid-column: 2; }
.gl-pager-btn.is-locked { cursor: not-allowed; opacity: .6; }

/* ── quiz ── */
.gl-quiz { max-width: 780px; }
.gl-quiz-top { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.gl-quiz-count b { font-size: 16px; font-weight: 800; }
.gl-quiz-count span { font-size: 14px; color: var(--g); }
.gl-quiz-score { display: flex; gap: 14px; font-size: 12.5px; font-weight: 600; }
.gl-quiz-score span { display: inline-flex; align-items: center; gap: 5px; color: #16a34a; }
.gl-quiz-score .is-muted { color: var(--g); }
.gl-segments { display: flex; gap: 5px; margin-bottom: 18px; }
.gl-segments button { flex: 1; height: 6px; border-radius: 99px; border: 0; padding: 0; background: #e8edf3; cursor: pointer; transition: background .2s; }
.gl-segments button.is-ok { background: #22c55e; }
.gl-segments button.is-bad { background: #ef4444; }
.gl-segments button.is-cur { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--lc); }
.gl-q-card { background: var(--card); border: 1px solid var(--bd); border-radius: 18px; padding: 26px 28px; box-shadow: 0 1px 3px rgba(15,23,42,.04); }
.gl-q-label { font-size: 11.5px; font-weight: 700; color: var(--g); text-transform: uppercase; letter-spacing: .07em; margin-bottom: 8px !important; }
.gl-q { font-size: 19px !important; font-weight: 700; line-height: 1.5; margin-bottom: 20px !important; }
.gl-options { display: grid; gap: 10px; }
.gl-option { display: flex; align-items: center; gap: 14px; width: 100%; text-align: left; background: var(--card); color: var(--t);
  border: 1.5px solid var(--bd); border-radius: 12px; padding: 13px 16px; font-size: 15px; cursor: pointer; transition: all .12s; }
.gl-option:hover:not(:disabled) { border-color: #cbd5e1; background: var(--pg); }
.gl-option:disabled { cursor: default; }
.gl-opt-key { width: 30px; height: 30px; border-radius: 8px; background: var(--pg); border: 1px solid var(--bd); font-weight: 700; font-size: 13px;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--g); }
.gl-opt-text { flex: 1; line-height: 1.45; }
.gl-opt-ico { flex-shrink: 0; font-size: 17px; }
.gl-option.is-selected { border-color: var(--or); background: #fff7ed; }
.gl-option.is-selected .gl-opt-key { background: var(--or); border-color: var(--or); color: #fff; }
.gl-option.is-correct { border-color: #22c55e; background: #f0fdf4; }
.gl-option.is-correct .gl-opt-key { background: #22c55e; border-color: #22c55e; color: #fff; }
.gl-option.is-correct .gl-opt-ico { color: #16a34a; }
.gl-option.is-wrong { border-color: #ef4444; background: #fef2f2; }
.gl-option.is-wrong .gl-opt-key { background: #ef4444; border-color: #ef4444; color: #fff; }
.gl-option.is-wrong .gl-opt-ico { color: #dc2626; }
.gl-option.is-dim { opacity: .5; }
.gl-feedback { display: flex; gap: 12px; margin-top: 18px; border-radius: 12px; padding: 14px 16px; animation: gl-in .2s ease; }
.gl-feedback.is-ok { background: #f0fdf4; border: 1px solid #bbf7d0; color: #14532d; }
.gl-feedback.is-bad { background: #fef2f2; border: 1px solid #fecaca; color: #7f1d1d; }
.gl-feedback-ico { font-size: 18px; margin-top: 1px; }
.gl-feedback.is-ok .gl-feedback-ico { color: #16a34a; }
.gl-feedback.is-bad .gl-feedback-ico { color: #dc2626; }
.gl-feedback b { font-size: 14px; }
.gl-feedback p { font-size: 14px; line-height: 1.6; margin-top: 3px; opacity: .9; }
@keyframes gl-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.gl-quiz-nav { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 18px; }
.gl-kbd-hint { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--g); }

/* ── result ── */
.gl-result { max-width: 880px; display: grid; gap: 22px; }
.gl-result-card { display: flex; gap: 28px; align-items: center; flex-wrap: wrap; border-radius: 18px; padding: 26px 28px; border: 1px solid var(--bd); background: var(--card); }
.gl-result-card.is-pass { background: linear-gradient(115deg, #ecfdf5, var(--card) 65%); border-color: #bbf7d0; }
.gl-result-card.is-fail { background: linear-gradient(115deg, #fff7ed, var(--card) 65%); border-color: #fed7aa; }
.gl-ring { --p: 0; --rc: var(--or); width: 136px; height: 136px; border-radius: 50%; flex-shrink: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; position: relative; background: conic-gradient(var(--rc) calc(var(--p) * 1%), #e8edf3 0); }
.gl-ring::before { content: ''; position: absolute; inset: 11px; border-radius: 50%; background: var(--card); }
.gl-ring b, .gl-ring small { position: relative; }
.gl-ring b { font-size: 30px; font-weight: 800; line-height: 1; }
.gl-ring small { font-size: 12px; color: var(--g); margin-top: 4px; font-weight: 600; }
.gl-result-main { flex: 1; min-width: 280px; }
.gl-result-tag { display: inline-block; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; padding: 3px 9px; border-radius: 6px; }
.gl-result-tag.is-pass { background: #dcfce7; color: #15803d; }
.gl-result-tag.is-fail { background: #ffedd5; color: #c2410c; }
.gl-result-main h2 { display: flex; align-items: center; gap: 8px; font-size: 22px; font-weight: 800; margin: 8px 0 6px !important; }
.gl-result-main h2 svg { color: #f59e0b; }
.gl-result-main > p { font-size: 14px; color: var(--g); line-height: 1.6; }
.gl-result-main > p b { color: var(--t); }
.gl-result-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 16px 0; max-width: 520px; }
.gl-result-stats div { background: var(--card); border: 1px solid var(--bd); border-radius: 10px; padding: 8px 12px; display: flex; flex-direction: column; }
.gl-result-stats b { font-size: 18px; font-weight: 800; }
.gl-result-stats b.is-green { color: #16a34a; }
.gl-result-stats b.is-red { color: #dc2626; }
.gl-result-stats span { font-size: 11.5px; color: var(--g); }
.gl-note { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--g); margin-bottom: 10px; }
.gl-note.is-error { color: #dc2626; }
.gl-result-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.gl-review { background: var(--card); border: 1px solid var(--bd); border-radius: 18px; overflow: hidden; }
.gl-review-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 20px; border-bottom: 1px solid var(--bd); flex-wrap: wrap; }
.gl-review-head h3 { font-size: 16px; font-weight: 800; }
.gl-review-row { display: flex; gap: 14px; padding: 14px 20px; }
.gl-review-row + .gl-review-row { border-top: 1px solid var(--bd); }
.gl-review-no { width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 12.5px; font-weight: 800; }
.gl-review-row.is-ok .gl-review-no { background: #dcfce7; color: #15803d; }
.gl-review-row.is-bad .gl-review-no { background: #fee2e2; color: #b91c1c; }
.gl-review-body { flex: 1; min-width: 0; }
.gl-review-q { font-size: 14.5px; font-weight: 600; line-height: 1.5; }
.gl-review-a { display: flex; flex-wrap: wrap; gap: 6px 18px; margin-top: 6px; font-size: 13px; }
.gl-review-a span { display: inline-flex; align-items: center; gap: 6px; }
.gl-your { color: #b91c1c; }
.gl-correct { color: #15803d; font-weight: 600; }
.gl-review-x { font-size: 13px; color: var(--g); margin-top: 5px !important; line-height: 1.55; }

/* ── home (Listening-style layout) ── */
/* Inside English Practice the home sits flush under the page, like the other sections. */
.gl-embedded { padding: 0 0 32px; }
.gl-embedded .gh { border: 0; border-radius: 0; }
.gh { background: var(--card); border: 1px solid var(--bd); border-radius: 16px; overflow: hidden; font-family: 'Inter','Segoe UI',sans-serif; }
.gh-hero { display: grid; grid-template-columns: minmax(0, 1fr) auto 280px; align-items: stretch; min-height: 272px; position: relative; overflow: hidden;
  background: linear-gradient(120deg, #fffbf5 0%, #fff5e8 50%, #ffecd4 100%); border-bottom: 1px solid #f1f5f9; }
.gh-dots { position: absolute; inset: 0; opacity: .12; pointer-events: none;
  background-image: radial-gradient(circle, #cc5500 1.5px, transparent 1.5px); background-size: 20px 20px; }
.gh-hero-left { position: relative; z-index: 2; padding: 28px 28px 22px; display: flex; flex-direction: column; justify-content: center; }
.gh-hero-left h1 { font-size: 32px; font-weight: 900; color: #0f172a !important; margin: 0 0 8px !important; }
.gh-underline { width: 48px; height: 3px; background: #ff6b00; border-radius: 4px; margin-bottom: 12px; }
.gh-hero-left > p { font-size: 13px; color: #64748b; line-height: 1.6; margin: 0 0 20px !important; max-width: 460px; }
.gh-features { display: flex; gap: 26px; flex-wrap: wrap; }
.gh-feature { display: flex; align-items: flex-start; gap: 10px; }
.gh-feature-ico { width: 36px; height: 36px; border-radius: 10px; background: #ff6b0018; color: #ff6b00; display: flex; align-items: center; justify-content: center; font-size: 15px; flex-shrink: 0; }
.gh-feature b { display: block; font-size: 12px; font-weight: 700; color: #0f172a; }
.gh-feature small { display: block; font-size: 11px; color: #94a3b8; line-height: 1.5; white-space: pre-line; }
.gh-hero-art { position: relative; z-index: 2; display: flex; align-items: flex-end; justify-content: center; padding: 10px 8px 0; }
.gh-hero-art img { height: 190px; width: auto; object-fit: contain; }
.gh-progress { position: relative; z-index: 2; padding: 18px 20px; border-left: 1px solid #fde8c8; display: flex; flex-direction: column; justify-content: center; }
.gh-progress-title { font-size: 13px; font-weight: 800; color: #0f172a; margin-bottom: 10px; }
.gh-progress-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid #f1e6d8; }
.gh-progress-row:last-child { border-bottom: 0; }
.gh-progress-ico { width: 34px; height: 34px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 14px; flex-shrink: 0; }
.gh-progress-row small { display: block; font-size: 10px; color: #94a3b8; font-weight: 600; }
.gh-progress-row b { display: block; font-size: 16px; font-weight: 900; line-height: 1.15; }
.gh-alerts { padding: 16px 28px 0; }
.gh-alerts .gl-alert { margin-bottom: 0; }
.gh-alerts .gl-alert + .gl-alert { margin-top: 8px; }
.gh-h { font-size: 14px; font-weight: 800; color: var(--t); margin-bottom: 14px; }
.gh-row { display: grid; grid-template-columns: minmax(0, 1fr) 300px; border-bottom: 1px solid var(--bd); }
.gh-levels { padding: 22px 28px; border-right: 1px solid var(--bd); }
.gh-level-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.gh-level { position: relative; display: flex; flex-direction: column; align-items: flex-start; text-align: left; gap: 4px;
  border: 2px solid #e2e8f0; border-radius: 14px; padding: 16px 14px 14px; background: var(--card); cursor: pointer; transition: all .15s; color: var(--t); }
.gh-level:hover { border-color: #fdba74; }
.gh-level.is-active { border-color: #ff6b00; background: #fff7f0; }
.gh-bars { display: flex; align-items: flex-end; gap: 2px; height: 26px; margin-bottom: 6px; }
.gh-bars i { width: 6px; border-radius: 2px; background: #e2e8f0; }
.gh-bars i.is-on { background: #cbd5e1; }
.gh-level.is-active .gh-bars i.is-on { background: #ff6b00; }
.gh-level b { font-size: 13.5px; font-weight: 800; }
.gh-level.is-active b { color: #ff6b00; }
.gh-level small { font-size: 11px; color: #94a3b8; line-height: 1.5; white-space: pre-line; }
.gh-level-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; width: 100%; margin-top: 8px; flex-wrap: wrap; }
.gh-level-count { font-size: 10.5px; font-weight: 700; color: #94a3b8; }
.gh-tag { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 700; background: #ff6b0018; color: #ff6b00; border-radius: 20px; padding: 3px 10px; }
.gh-tag.is-done { background: #dcfce7; color: #15803d; }
.gh-tag.is-locked { background: #f1f5f9; color: #64748b; }
.gh-level.is-locked b, .gh-level.is-locked small { opacity: .65; }
.gh-check { position: absolute; top: 10px; right: 10px; width: 20px; height: 20px; border-radius: 50%; background: #ff6b00; color: #fff; display: flex; align-items: center; justify-content: center; }
.gh-get { position: relative; overflow: hidden; padding: 22px 24px; }
.gh-get-blob { position: absolute; bottom: -40px; right: -40px; width: 160px; height: 160px; border-radius: 50%; background: #eff6ff; pointer-events: none; }
.gh-get .gh-h, .gh-get-row { position: relative; }
.gh-get-row { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; font-size: 13px; font-weight: 600; color: var(--t); }
.gh-get-row span { width: 30px; height: 30px; border-radius: 8px; background: #ff6b0015; color: #ff6b00; display: flex; align-items: center; justify-content: center; font-size: 13px; flex-shrink: 0; }
.gh-topics { padding: 20px 28px 26px; }
.gh-topics-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.gh-topics-meta { font-size: 12px; font-weight: 600; color: var(--g); }
.gh-list { border: 1px solid var(--bd); border-radius: 14px; padding: 0 !important; margin-bottom: 18px !important; overflow: hidden; }
.gh-list .gl-row { padding: 13px 18px; }
.gh-start { width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 16px 0; border: 0; border-radius: 14px;
  background: linear-gradient(90deg, #ff6b00 0%, #ff9a3c 100%); color: #fff; font-weight: 800; font-size: 16px; cursor: pointer;
  box-shadow: 0 6px 20px #ff6b0040; transition: transform .15s, box-shadow .15s; }
.gh-start:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 24px #ff6b0055; }
.gh-start:disabled { background: #cbd5e1; box-shadow: none; cursor: not-allowed; }
/* Breakpoints follow the width of the Grammar panel itself (not the window),
   because inside English Practice it sits next to two sidebars. */
.gh { container-type: inline-size; container-name: gh; }
@container gh (max-width: 1080px) {
  .gh-hero { grid-template-columns: minmax(0, 1fr) 250px; }
  .gh-hero-art { display: none; }
  .gh-row { grid-template-columns: minmax(0, 1fr) 260px; }
}
@container gh (max-width: 820px) {
  .gh-hero, .gh-row { grid-template-columns: 1fr; }
  .gh-progress { border-left: 0; border-top: 1px solid #fde8c8; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 18px; }
  .gh-progress-title { grid-column: 1 / -1; }
  .gh-progress-row:nth-last-child(2) { border-bottom: 0; }
  .gh-levels { border-right: 0; border-bottom: 1px solid var(--bd); }
}
@container gh (max-width: 600px) {
  .gh-hero-left, .gh-levels, .gh-get, .gh-topics, .gh-progress { padding-left: 18px; padding-right: 18px; }
  .gh-hero-left h1 { font-size: 26px; }
  .gh-level-grid { grid-template-columns: 1fr; }
  .gh-progress { grid-template-columns: 1fr; }
  .gh-list .gl-row { flex-wrap: wrap; }
  .gh-list .gl-row-side { width: 100%; justify-content: flex-end; }
}

/* ── module sidebar / exam ── */
.gl-side-level-title { display: flex; align-items: baseline; gap: 8px; }
.gl-side-level-title span { font-size: 11px; font-weight: 800; color: var(--lc); background: var(--lbg); border-radius: 6px; padding: 2px 7px; text-transform: uppercase; letter-spacing: .05em; }
.gl-side-level-title b { font-size: 15px; font-weight: 800; color: var(--t); }
.gl-side-mod + .gl-side-mod { border-top: 1px solid var(--bd); }
.gl-side-mod-head { display: flex; align-items: center; gap: 10px; width: 100%; background: none; border: 0; padding: 11px 14px; cursor: pointer; color: var(--g); text-align: left; }
.gl-side-mod-head:hover { background: var(--pg); }
.gl-side-mod-no { width: 24px; height: 24px; border-radius: 7px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  font-size: 12px; font-weight: 800; background: var(--lbg); color: var(--lc); }
.gl-side-mod.is-done .gl-side-mod-no { background: #16a34a; color: #fff; }
.gl-side-mod-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.gl-side-mod-text b { font-size: 13.5px; color: var(--t); font-weight: 700; }
.gl-side-mod-text small { font-size: 11px; }
.gl-side-mod ul { list-style: none; margin: 0 0 8px; padding: 0 0 0 10px; }
.gl-side-item.is-read .gl-side-mark { background: #dcfce7; border-color: #86efac; color: #16a34a; }
.gl-side-exam .gl-side-mark { border-color: var(--lc); color: var(--lc); border-radius: 6px; }
.gl-side-exam .gl-side-label { color: var(--lc); }
.gl-side-exam.is-done .gl-side-mark { background: #16a34a; border-color: #16a34a; color: #fff; }
.gl-exam-card { display: flex; gap: 18px; align-items: flex-start; background: linear-gradient(110deg, var(--lbg), var(--card) 70%);
  border: 1px solid var(--bd); border-radius: 18px; padding: 24px 26px; }
.gl-exam-ico { width: 48px; height: 48px; border-radius: 14px; background: var(--lc); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 20px; flex-shrink: 0; }
.gl-exam-body { flex: 1; min-width: 0; }
.gl-exam-body > b { font-size: 17px; font-weight: 800; }
.gl-exam-body ul { margin: 10px 0 18px; padding-left: 18px; display: grid; gap: 6px; font-size: 14px; color: var(--g); line-height: 1.55; }
.gl-exam-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.gl-quiz-title { font-size: 13px; font-weight: 800; color: var(--lc); text-transform: uppercase; letter-spacing: .06em; margin-bottom: 8px; }
.gh-level-no { font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: .06em; }
.gh-level.is-active .gh-level-no { color: #ff6b00; }

/* ── responsive ── */
@media (max-width: 1100px) {
  .gl-hero { grid-template-columns: 1fr; }
  .gl-hero-side { border-left: 0; border-top: 1px solid var(--bd); }
  .gl-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .gl-player { grid-template-columns: 1fr; }
  .gl-side { position: static; max-height: none; }
  .gl-side-toggle { display: inline-flex; }
  .gl-side:not(.is-open) .gl-side-body, .gl-side:not(.is-open) .gl-side-progress { display: none; }
  .gl-main { max-width: none; }
}
@media (max-width: 720px) {
  .gl-hero-main, .gl-hero-side { padding: 20px; }
  .gl-hero h1 { font-size: 23px; }
  .gl-stats { grid-template-columns: 1fr 1fr; }
  .gl-path { flex-direction: column; align-items: stretch; gap: 8px; }
  .gl-path-line { display: none; }
  .gl-step { flex: 1 1 auto; }
  .gl-row { flex-wrap: wrap; padding: 14px 16px; }
  .gl-row-side { width: 100%; justify-content: flex-end; }
  .gl-mistakes-head { display: none; }
  .gl-mistake { grid-template-columns: 1fr; gap: 6px; }
  .gl-q-card { padding: 18px; }
  .gl-q { font-size: 17px !important; }
  .gl-kbd-hint { display: none; }
  .gl-result-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gl-pager { grid-template-columns: 1fr; }
  .gl-pager-btn.is-next { grid-column: 1; }
}
/* multiple exams per module + open levels */
.gl-side-sub { margin: 8px 0 2px; padding: 0 10px; color: var(--g); font-size: 10.5px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; list-style: none; }
.gh-advice { display: flex; align-items: flex-start; gap: 8px; margin: 12px 2px 0; color: var(--g); font-size: 13px; line-height: 1.5; }
.gh-advice svg { flex: 0 0 auto; margin-top: 3px; color: #f59e0b; }
.gl-exam-body .gl-alert { margin: 0 0 12px; }
`

export default GrammarLessons
