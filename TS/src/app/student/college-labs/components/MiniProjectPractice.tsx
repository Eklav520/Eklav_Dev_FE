/* Practice tab of a mini project: weekly milestones with AI hints, AI code review, auto-tested features
   and viva practice. Backend: /api/institute/mini-projects/student/:id/practice… (utils/miniProjectPractice.js).
   Reviews, tests and the viva read the SAVED workspace, so the page saves the editor first (onFlush). */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle, AlertTriangle, Bot, Check, CheckCircle2, ChevronDown, ChevronRight, FlaskConical, Info, Lightbulb,
  ListChecks, Loader2, Lock, Mic, Play, Sparkles, Target, XCircle, Zap, Boxes, BookOpen, ShieldCheck, Award, Square, RotateCcw, Volume2, VolumeX, ArrowLeft, ArrowRight, Keyboard, Plus, FileCode2, X, ExternalLink,
} from 'lucide-react'

type Api = (path: string, init?: RequestInit) => Promise<any>
type Milestone = { key: string; week: number; title: string; description: string; done: boolean; doneAt: string | null }
type Area = { key: string; label: string; score: number; max: number; comment: string }
type Issue = { file: string; line: number; severity: 'error' | 'warning' | 'info'; message: string; suggestion: string }
type Review = { at: string; score: number; summary: string; strengths: string[]; areas: Area[]; issues: Issue[] }
type TestCase = { key: string; name: string; stdin: string; expected: string; match: 'contains' | 'exact' }
type TestResult = { key: string; name: string; hidden: boolean; passed: boolean; status: string; got?: string; error?: string }
type VivaQ = { q: string; focus: string; answer: string; score: number | null; feedback: string }
type Viva = { startedAt: string; submittedAt: string | null; score: number | null; summary: string; questions: VivaQ[] }
type Practice = {
  limits: { reviewsPerDay: number; hintsPerDay: number; vivaAttempts: number }
  left: { reviews: number; hints: number; viva: number }
  milestones: Milestone[]
  customMilestones: boolean
  review: Review | null
  reviewHistory: { at: string; score: number }[]
  tests: TestCase[]
  hiddenTests: number
  testRun: { at: string; passed: number; total: number; results: TestResult[] } | null
  viva: Viva[]
  status: string
}

const BROWSER = ['web', 'react', 'angular', 'reactnative']
const AREA_ICON: Record<string, typeof Target> = { functionality: Zap, structure: Boxes, readability: BookOpen, errors: ShieldCheck, practices: Award }
const when = (d: string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const band = (pct: number) => (pct >= 80 ? ['Excellent', '#16a34a'] : pct >= 65 ? ['Good', '#2563eb'] : pct >= 45 ? ['Fair', '#d97706'] : ['Needs work', '#dc2626'])

const Ring = ({ value, size = 84 }: { value: number; size?: number }) => {
  const [label, color] = band(value)
  return (
    <div className="pp-ring" style={{ width: size, height: size, ['--p' as string]: `${value}`, ['--c' as string]: color }}>
      <div><b>{value}</b><small>/100</small></div>
      <em style={{ color }}>{label}</em>
    </div>
  )
}

export type PracticeSection = 'milestones' | 'tests' | 'review' | 'viva'
export type PracticeData = Practice

const MiniProjectPractice = ({ projectId, api, editable, onFlush, onOpenCode, only, onChange }: {
  projectId: string
  api: Api
  editable: boolean
  onFlush: () => Promise<boolean>
  onOpenCode: (file: string, line: number) => void
  /** show just these cards (one step of the project flow); all four with the summary when omitted */
  only?: PracticeSection[]
  /** told whenever the practice data changes (the page uses it for step ticks) */
  onChange?: (p: Practice) => void
}) => {
  const base = `/student/${projectId}/practice`
  const [p, setP] = useState<Practice | null>(null)
  const [runtime, setRuntime] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')            // 'review' | 'tests' | 'viva' | 'grade' | 'm:<key>' | 'h:<key>'
  const [note, setNote] = useState<{ where: string; text: string } | null>(null)
  const [hintFor, setHintFor] = useState('')
  const [question, setQuestion] = useState('')
  const [hints, setHints] = useState<Record<string, { hint: string; nextSteps: string[] }>>({})
  const [answers, setAnswers] = useState<string[]>([])
  const [openViva, setOpenViva] = useState<number | null>(null)
  const [openTest, setOpenTest] = useState<string | null>(null)
  const [showIssues, setShowIssues] = useState(false)
  const [vivaOpen, setVivaOpen] = useState(false)
  useEffect(() => { if (p) onChange?.(p) }, [p]) // eslint-disable-line react-hooks/exhaustive-deps

  const load = () => api(base).then(j => { setP(j.practice); setRuntime(j.runtime || '') }).catch(e => setErr(e.message))
  useEffect(() => { load() }, [projectId]) // eslint-disable-line react-hooks/exhaustive-deps

  const open = p?.viva.find(v => !v.submittedAt) || null
  const draftKey = open ? `mpviva:${projectId}:${open.startedAt}` : ''
  useEffect(() => {
    if (!open) return
    let saved: string[] = []
    try { saved = JSON.parse(localStorage.getItem(draftKey) || '[]') } catch { /* none */ }
    setAnswers(open.questions.map((q, i) => saved[i] || q.answer || ''))
  }, [open?.startedAt]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (draftKey && answers.length) { try { localStorage.setItem(draftKey, JSON.stringify(answers)) } catch { /* full */ } } }, [answers, draftKey])

  // saves the editor, then calls the practice API; the reply carries the updated practice block
  const act = async (key: string, where: string, path: string, body?: unknown, save = true) => {
    setBusy(key); setNote(null)
    try {
      if (save && !(await onFlush())) throw new Error('Your latest code could not be saved. Check your connection and try again.')
      const j = await api(`${base}${path}`, { method: path.startsWith('/milestones') ? 'PUT' : 'POST', body: JSON.stringify(body || {}) })
      if (j.practice) setP(j.practice)
      return j
    } catch (e: any) {
      setNote({ where, text: e.message })
      return null
    } finally { setBusy('') }
  }

  if (err) return <div className="pp"><div className="pp-err"><AlertCircle size={16} /> {err}</div><PracticeStyles /></div>
  if (!p) return <div className="pp"><div className="pp-loading"><Loader2 size={22} className="pp-spin" /> Loading practice tools…</div><PracticeStyles /></div>

  const locked = !editable || !['draft', 'not_started'].includes(p.status)
  const doneCount = p.milestones.filter(m => m.done).length
  const bestViva = p.viva.filter(v => v.submittedAt).reduce((m, v) => Math.max(m, v.score || 0), -1)
  const isBrowser = BROWSER.includes(runtime)
  const Note = ({ where }: { where: string }) => (note?.where === where ? <div className="pp-note"><AlertCircle size={14} /> {note.text}</div> : null)

  const cards: Record<PracticeSection, JSX.Element> = {
    milestones: (
        <div className="pp-card">
          <div className="pp-card-h">
            <div><h3><Target size={17} /> Milestones</h3><p>{p.customMilestones ? 'Your faculty’s plan for this project' : 'A 4-week plan to finish on time'}. Stuck? Ask Eklav AI for a hint.</p></div>
            <span className="pp-chip">{p.left.hints}/{p.limits.hintsPerDay} hints left today</span>
          </div>
          <div className="pp-prog"><i style={{ width: `${p.milestones.length ? (doneCount / p.milestones.length) * 100 : 0}%` }} /></div>
          <ol className="pp-ms">
            {p.milestones.map(m => (
              <li key={m.key} className={m.done ? 'is-done' : ''}>
                <div className="pp-rail">
                  <button className="pp-check" disabled={locked || busy === `m:${m.key}`} aria-pressed={m.done} title={m.done ? 'Mark as not done' : 'Mark as done'}
                    onClick={() => act(`m:${m.key}`, 'ms', `/milestones/${m.key}`, { done: !m.done }, false)}>
                    {busy === `m:${m.key}` ? <Loader2 size={12} className="pp-spin" /> : m.done ? <Check size={14} strokeWidth={3} /> : null}
                  </button>
                  <i className="pp-rail-line" />
                </div>
                <div className="pp-ms-body">
                  <div className="pp-ms-top"><em>Week {m.week}</em><b>{m.title}</b>{m.done && m.doneAt && <small>Done {when(m.doneAt)}</small>}</div>
                  {m.description && <p>{m.description}</p>}
                  {!locked && (hintFor === m.key ? (
                    <div className="pp-hint-ask">
                      <label htmlFor={`pp-q-${m.key}`}><Sparkles size={13} /> Ask Eklav AI about <b>{m.title}</b></label>
                      <textarea id={`pp-q-${m.key}`} rows={3} value={question} autoFocus onChange={e => setQuestion(e.target.value)} placeholder="What are you stuck on? (optional) e.g. How do I store the attendance for each day?" maxLength={500} />
                      <div className="pp-hint-ask-f">
                        <small>{question.length}/500 · Eklav AI guides you; it won’t write the code for you</small>
                        <button className="pp-btn-ghost" onClick={() => setHintFor('')}>Cancel</button>
                        <button className="pp-btn pp-btn-sm" disabled={!!busy || p.left.hints <= 0} onClick={async () => {
                          const j = await act(`h:${m.key}`, `h:${m.key}`, '/hint', { milestoneKey: m.key, question })
                          if (j) { setHints(h => ({ ...h, [m.key]: { hint: j.hint, nextSteps: j.nextSteps || [] } })); setP(x => (x ? { ...x, left: j.left } : x)); setQuestion('') }
                        }}>{busy === `h:${m.key}` ? <><Loader2 size={13} className="pp-spin" /> Thinking…</> : <><Sparkles size={13} /> Get hint</>}</button>
                      </div>
                    </div>
                  ) : (
                    <button className="pp-hint-btn" onClick={() => { setHintFor(m.key); setQuestion('') }} disabled={p.left.hints <= 0}><Lightbulb size={13} /> {hints[m.key] ? 'Ask again' : 'Get a hint'}</button>
                  ))}
                  <Note where={`h:${m.key}`} />
                  {hints[m.key] && (
                    <div className="pp-hint">
                      <div className="pp-hint-h"><Sparkles size={13} /> Hint from Eklav AI</div>
                      <p>{hints[m.key].hint}</p>
                      {hints[m.key].nextSteps.length > 0 && <ul>{hints[m.key].nextSteps.map(s => <li key={s}>{s}</li>)}</ul>}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <Note where="ms" />
        </div>

    ),
    tests: (
        <div className="pp-card">
          <div className="pp-card-h">
            <div><h3><FlaskConical size={17} /> Feature Tests</h3><p>Each test gives your program an input and checks its output.</p></div>
            {p.tests.length + p.hiddenTests > 0 && <span className="pp-chip">{p.tests.length + p.hiddenTests} tests{p.hiddenTests ? ` · ${p.hiddenTests} hidden` : ''}</span>}
          </div>
          {p.tests.length + p.hiddenTests === 0 ? (
            <div className="pp-empty">No tests have been added for this project yet.</div>
          ) : isBrowser ? (
            <div className="pp-empty">Tests run for console projects (Java, Python, C, C++, Node.js…). Your project runs in the Preview, so check its features there.</div>
          ) : (
            <>
              {!locked && (
                <button className="pp-btn pp-btn-green" disabled={!!busy} onClick={() => act('tests', 'tests', '/tests/run')}>
                  {busy === 'tests' ? <><Loader2 size={15} className="pp-spin" /> Running {p.tests.length + p.hiddenTests} tests…</> : <><Play size={15} fill="currentColor" /> Run tests</>}
                </button>
              )}
              <Note where="tests" />
              {p.testRun && (
                <div className="pp-test-sum">
                  <div className="pp-bar pp-bar-lg"><i style={{ width: `${(p.testRun.passed / Math.max(1, p.testRun.total)) * 100}%`, background: p.testRun.passed === p.testRun.total ? '#16a34a' : '#f59e0b' }} /></div>
                  <span><b>{p.testRun.passed}</b> of {p.testRun.total} passed · {when(p.testRun.at)}</span>
                </div>
              )}
              <ul className="pp-tests">
                {p.tests.map(t => {
                  const r = p.testRun?.results.find(x => x.key === t.key)
                  return (
                    <li key={t.key} className={r ? (r.passed ? 'is-pass' : 'is-fail') : ''}>
                      <button className="pp-test-h" onClick={() => setOpenTest(o => (o === t.key ? null : t.key))}>
                        {r ? (r.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />) : <FlaskConical size={15} />}
                        <span>{t.name}</span>
                        {r && !r.passed && <em>{r.status}</em>}
                        <ChevronDown size={14} className={openTest === t.key ? 'is-open' : ''} />
                      </button>
                      {openTest === t.key && (
                        <div className="pp-test-b">
                          <div><small>Input</small><pre>{t.stdin || '(none)'}</pre></div>
                          <div><small>Expected output {t.match === 'contains' ? '(must contain)' : '(exact)'}</small><pre>{t.expected}</pre></div>
                          {r && !r.passed && <div><small>Your output</small><pre className="is-bad">{r.got || r.error || '(no output)'}</pre></div>}
                        </div>
                      )}
                    </li>
                  )
                })}
                {p.hiddenTests > 0 && (
                  <li className="pp-hidden-row">
                    <Lock size={14} /> {p.hiddenTests} hidden test{p.hiddenTests > 1 ? 's' : ''}
                    {p.testRun && (() => { const h = p.testRun.results.filter(x => x.hidden); return h.length ? <b>{h.filter(x => x.passed).length}/{h.length} passed</b> : null })()}
                  </li>
                )}
              </ul>
            </>
          )}
        </div>
    ),
    review: (
        <div className="pp-card pr-card">
          <div className="pr-hero">
            <div className="pr-hero-l">
              {p.review ? <Ring value={p.review.score} size={116} /> : <span className="pr-hero-ico"><Bot size={36} /></span>}
            </div>
            <div className="pr-hero-m">
              <div className="pr-kicker"><Bot size={14} /> AI Code Review<span className="pr-left">{p.left.reviews}/{p.limits.reviewsPerDay} reviews left today</span></div>
              <h3 className="pr-title">
                {p.review ? <>{band(p.review.score)[0]}: <span style={{ color: band(p.review.score)[1] }}>{p.review.score}</span> out of 100</> : 'Get your code scored by Eklav AI'}
              </h3>
              <p className="pr-summary">{p.review ? p.review.summary : 'Eklav AI reads your saved code and scores it on 5 areas before your faculty does. You get a list of issues to fix.'}</p>
              {p.review && (
                <small className="pr-when">
                  Reviewed {when(p.review.at)}
                  {p.reviewHistory.length > 1 && <> · earlier scores {p.reviewHistory.slice(1).map(h => h.score).join(', ')}</>}
                </small>
              )}
              {(!locked || (p.review?.issues.length ?? 0) > 0) && (
                <div className="pp-actions pr-actions">
                  {!locked && (
                    <button className="pp-btn" disabled={!!busy || p.left.reviews <= 0} onClick={() => act('review', 'review', '/review')}>
                      {busy === 'review' ? <><Loader2 size={15} className="pp-spin" /> Reviewing your code…</> : <><Sparkles size={15} /> {p.review ? 'Review again' : 'Review my code'}</>}
                    </button>
                  )}
                  {p.review && p.review.issues.length > 0 && <IssuesButton issues={p.review.issues} onClick={() => setShowIssues(true)} />}
                </div>
              )}
            </div>
          </div>
          <Note where="review" />
          {showIssues && p.review && <IssuesModal issues={p.review.issues} score={p.review.score} onClose={() => setShowIssues(false)} onOpenCode={(f, l) => { setShowIssues(false); onOpenCode(f, l) }} />}
          {p.review && (
            <>
              <div className="pr-areas">
                {p.review.areas.map(a => {
                  const pct = (a.score / a.max) * 100
                  const Icon = AREA_ICON[a.key] || Target
                  return (
                    <div key={a.key} className="pr-tile" style={{ ['--c' as string]: band(pct)[1] }}>
                      <div className="pr-tile-h"><span className="pr-tile-ico"><Icon size={16} /></span><span>{a.label}</span></div>
                      <div className="pr-tile-score"><b>{a.score}</b><small>/ {a.max}</small><em>{band(pct)[0]}</em></div>
                      <div className="pr-tile-bar"><i style={{ width: `${pct}%` }} /></div>
                      {a.comment && <p title={a.comment}>{a.comment}</p>}
                    </div>
                  )
                })}
              </div>
              {p.review.strengths.length > 0 && (
                <div className="pr-strengths">
                  <span className="pr-sub">What you did well</span>
                  {p.review.strengths.map(x => <span key={x} className="pr-chip"><CheckCircle2 size={13} /> {x}</span>)}
                </div>
              )}
            </>
          )}
        </div>
    ),
    viva: (
        <div className="pp-card">
          <div className="pp-card-h">
            <div><h3><Mic size={17} /> Viva Practice</h3><p>Eklav AI asks questions about <b>your own code</b>, like an examiner would, and grades your answers.</p></div>
            <span className="pp-chip">{p.left.viva}/{p.limits.vivaAttempts} attempts left</span>
          </div>
          {open ? (
            <div className="pp-viva-resume">
              <span className="pp-viva-mic"><Mic size={20} /></span>
              <div>
                <b>Viva in progress</b>
                <small>{answers.filter(x => x.trim()).length} of {open.questions.length} questions answered</small>
              </div>
              {!locked && <button className="pp-btn pp-btn-orange" onClick={() => setVivaOpen(true)}><Mic size={15} /> Continue viva</button>}
            </div>
          ) : (
            <>
              <div className="pp-viva-how">
                <span><Volume2 size={14} /> Eklav AI reads each question</span>
                <span><Mic size={14} /> You answer by speaking</span>
                <span><Sparkles size={14} /> Graded with feedback</span>
              </div>
              {!locked && (
                <button className="pp-btn pp-btn-orange" disabled={!!busy || p.left.viva <= 0} onClick={async () => { if (await act('viva', 'viva', '/viva/start')) setVivaOpen(true) }}>
                  {busy === 'viva' ? <><Loader2 size={15} className="pp-spin" /> Preparing questions from your code…</> : <><Mic size={15} /> Start viva</>}
                </button>
              )}
            </>
          )}
          <Note where="viva" />
          {p.viva.filter(v => v.submittedAt).length === 0 && !open && <div className="pp-empty">No attempts yet. The questions are about the code you wrote, so finish some of it first.</div>}
          {vivaOpen && (open || p.viva.length > 0) && (
            <VivaModal
              base={base}
              api={api}
              attempt={open}
              answers={answers}
              setAnswers={setAnswers}
              onGraded={pr => { try { localStorage.removeItem(draftKey) } catch { /* ignore */ } setP(pr) }}
              graded={!open ? p.viva.filter(v => v.submittedAt).slice(-1)[0] || null : null}
              onClose={() => setVivaOpen(false)}
            />
          )}
          {p.viva.filter(v => v.submittedAt).map((v, n) => (
            <div key={v.startedAt} className="pp-attempt">
              <button className="pp-attempt-h" onClick={() => setOpenViva(o => (o === n ? null : n))}>
                <span>Attempt {n + 1}</span><small>{v.submittedAt && when(v.submittedAt)}</small>
                <b style={{ color: band(v.score || 0)[1] }}>{v.score}/100</b>
                <ChevronDown size={14} className={openViva === n ? 'is-open' : ''} />
              </button>
              {openViva === n && (
                <div className="pp-attempt-b">
                  {v.summary && <p className="pp-summary">{v.summary}</p>}
                  {v.questions.map((q, i) => (
                    <div key={i} className="pp-vr">
                      <div className="pp-vq-h"><span>Q{i + 1}</span><p>{q.q}</p><b>{q.score}/10</b></div>
                      <div className="pp-vr-a"><small>Your answer</small><p>{q.answer || '(no answer)'}</p></div>
                      {q.feedback && <div className="pp-vr-f"><Sparkles size={12} /> {q.feedback}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
    ),
  }

  return (
    <div className="pp">
      {locked && <div className="pp-locked"><Lock size={14} /> This project is submitted, so the practice tools are read-only. Your results are kept below.</div>}

      {/* summary */}
      {!only && <div className="pp-stats">
        <div className="pp-stat"><span style={{ background: '#ede9fe', color: '#6d28d9' }}><ListChecks size={18} /></span><div><b>{doneCount}/{p.milestones.length}</b><small>Milestones done</small></div></div>
        <div className="pp-stat"><span style={{ background: '#e0f2fe', color: '#0369a1' }}><Bot size={18} /></span><div><b>{p.review ? `${p.review.score}/100` : '—'}</b><small>AI code review</small></div></div>
        <div className="pp-stat"><span style={{ background: '#dcfce7', color: '#15803d' }}><FlaskConical size={18} /></span><div><b>{p.testRun ? `${p.testRun.passed}/${p.testRun.total}` : '—'}</b><small>Tests passed</small></div></div>
        <div className="pp-stat"><span style={{ background: '#ffedd5', color: '#c2410c' }}><Mic size={18} /></span><div><b>{bestViva >= 0 ? `${bestViva}/100` : '—'}</b><small>Best viva score</small></div></div>
      </div>}

      {only ? (
        <div className={`pp-grid${only.length === 1 ? ' is-one' : ''}`}>{only.map(k => <div key={k} className="pp-col">{cards[k]}</div>)}</div>
      ) : (
        <div className="pp-grid">
          <div className="pp-col">{cards.milestones}{cards.tests}</div>
          <div className="pp-col">{cards.review}{cards.viva}</div>
        </div>
      )}
      <PracticeStyles />
    </div>
  )
}

/* ───────── Viva popup: one question at a time, read aloud; the student answers by voice ─────────
   Recording: MediaRecorder in the browser → POST …/viva/transcribe (OpenAI Whisper; the audio is not kept).
   Typing is offered only when the microphone can't be used. */
const pickMime = () => {
  const MR = (window as any).MediaRecorder
  if (!MR) return ''
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MR.isTypeSupported?.(t)) || ''
}
const MAX_SECONDS = 180
const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`

export const VivaModal = ({ base, api, attempt, answers, setAnswers, onGraded, graded, onClose }: {
  base: string
  api: Api
  attempt: Viva | null
  answers: string[]
  setAnswers: (f: (a: string[]) => string[]) => void
  onGraded: (p: Practice) => void
  graded: Viva | null
  onClose: () => void
}) => {
  const qs = attempt?.questions || []
  const [idx, setIdx] = useState(() => Math.max(0, answers.findIndex(a => !a?.trim())))
  const [phase, setPhase] = useState<'idle' | 'recording' | 'transcribing' | 'grading'>('idle')
  const [secs, setSecs] = useState(0)
  const [err, setErr] = useState('')
  const [typing, setTyping] = useState(false)          // fallback when the mic can't be used
  const [voiceOn, setVoiceOn] = useState(true)
  const [speaking, setSpeaking] = useState(false)
  const [result, setResult] = useState<Viva | null>(graded)
  const [openQ, setOpenQ] = useState<number | null>(null)
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; chunks: Blob[]; timer: number; append: boolean } | null>(null)
  const q = qs[idx]
  const answered = answers.filter(a => a?.trim()).length

  // read the question aloud
  const say = (text: string) => {
    const synth = window.speechSynthesis
    if (!synth) return
    synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-IN'; u.rate = 0.98
    u.onstart = () => setSpeaking(true); u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false)
    synth.speak(u)
  }
  useEffect(() => { if (q && voiceOn && !result) say(`Question ${idx + 1}. ${q.q}`) }, [idx, result]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { window.speechSynthesis?.cancel(); stopTracks() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && phase === 'idle') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [phase, onClose])

  const stopTracks = () => {
    const r = rec.current
    if (!r) return
    window.clearInterval(r.timer)
    r.stream.getTracks().forEach(t => t.stop())
  }
  const start = async (append: boolean) => {
    setErr('')
    window.speechSynthesis?.cancel()
    const mime = pickMime()
    if (!navigator.mediaDevices?.getUserMedia || mime === '' && !(window as any).MediaRecorder) {
      setErr('This browser cannot record audio. Use Chrome or Edge, or type your answer.'); setTyping(true); return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      const chunks: Blob[] = []
      mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      mr.onstop = () => upload(new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' }), append)
      mr.start(250)
      setSecs(0); setPhase('recording')
      const timer = window.setInterval(() => setSecs(n => { if (n + 1 >= MAX_SECONDS) stop(); return n + 1 }), 1000)
      rec.current = { mr, stream, chunks, timer, append }
    } catch (e: any) {
      setErr(e?.name === 'NotAllowedError' ? 'Microphone access was blocked. Allow the microphone in the address bar and try again, or type your answer.' : 'No microphone was found. Connect one and try again, or type your answer.')
      setTyping(true)
    }
  }
  const stop = () => {
    const r = rec.current
    if (!r || r.mr.state === 'inactive') return
    stopTracks()
    setPhase('transcribing')
    r.mr.stop()
  }
  const upload = async (blob: Blob, append: boolean) => {
    try {
      const fd = new FormData()
      fd.append('audio', blob, `answer.${/mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm'}`)
      const j = await api(`${base}/viva/transcribe`, { method: 'POST', body: fd })
      setAnswers(a => { const n = [...a]; n[idx] = append && n[idx]?.trim() ? `${n[idx].trim()} ${j.transcript}` : j.transcript; return n })
    } catch (e: any) { setErr(e.message) } finally { setPhase('idle'); rec.current = null }
  }
  const submit = async () => {
    const blank = qs.length - answered
    if (blank > 0 && !window.confirm(`${blank} question${blank > 1 ? 's are' : ' is'} not answered and will score 0. Submit anyway?`)) return
    setPhase('grading'); setErr('')
    try {
      const j = await api(`${base}/viva/submit`, { method: 'POST', body: JSON.stringify({ answers }) })
      onGraded(j.practice)
      const done = (j.practice.viva as Viva[]).filter(v => v.submittedAt)
      setResult(done[done.length - 1] || null)
      window.speechSynthesis?.cancel()
    } catch (e: any) { setErr(e.message) } finally { setPhase('idle') }
  }
  const go = (to: number) => { if (phase !== 'idle') return; setErr(''); setIdx(to) }

  return createPortal(
    <div className="pp vm-back">
      <div className="vm" role="dialog" aria-modal="true" aria-label="Viva practice">
        <div className="vm-h">
          <span className="vm-h-ico"><Mic size={18} /></span>
          <div>
            <h4>Viva Practice</h4>
            <p>{result ? 'Your result' : `Question ${idx + 1} of ${qs.length} · ${answered} answered`}</p>
          </div>
          {!result && (
            <button className="vm-icon" onClick={() => { setVoiceOn(v => !v); window.speechSynthesis?.cancel() }} title={voiceOn ? 'Mute the examiner voice' : 'Read questions aloud'}>
              {voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          )}
          <button className="vm-icon" onClick={onClose} disabled={phase !== 'idle'} title={result ? 'Close' : 'Close (your answers are kept)'}><XCircle size={20} /></button>
        </div>

        {result ? (
          <div className="vm-body vm-result">
            <div className="vm-res-top">
              <Ring value={result.score || 0} size={96} />
              <div><h5>Viva graded</h5><p>{result.summary || 'See the feedback for each question below.'}</p></div>
            </div>
            {result.questions.map((x, i) => (
              <div key={i} className="vm-res-q">
                <button onClick={() => setOpenQ(o => (o === i ? null : i))}>
                  <span>Q{i + 1}</span><p>{x.q}</p>
                  <b style={{ color: band((x.score || 0) * 10)[1] }}>{x.score}/10</b>
                  <ChevronDown size={14} className={openQ === i ? 'is-open' : ''} />
                </button>
                {openQ === i && (
                  <div className="vm-res-b">
                    <small>Your answer</small><p>{x.answer || '(no answer)'}</p>
                    {x.feedback && <div className="pp-vr-f"><Sparkles size={12} /> {x.feedback}</div>}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : q ? (
          <div className="vm-body">
            <div className="vm-dots">{qs.map((_, i) => <button key={i} className={`${answers[i]?.trim() ? 'is-done' : ''}${i === idx ? ' is-on' : ''}`} onClick={() => go(i)} aria-label={`Question ${i + 1}`} />)}</div>
            <div className="vm-q">
              <span className="vm-q-n">Q{idx + 1}</span>
              <p>{q.q}</p>
              <button className={`vm-hear${speaking ? ' is-on' : ''}`} onClick={() => say(q.q)} title="Hear the question again"><Volume2 size={15} /></button>
            </div>
            {q.focus && <small className="vm-focus">About: <code>{q.focus}</code></small>}

            <div className={`vm-rec is-${phase}`}>
              {phase === 'recording' ? (
                <>
                  <button className="vm-mic is-rec" onClick={stop} aria-label="Stop recording"><Square size={26} fill="currentColor" /></button>
                  <div className="vm-wave">{Array.from({ length: 5 }).map((_, i) => <i key={i} style={{ animationDelay: `${i * 0.12}s` }} />)}</div>
                  <b className="vm-time">{mmss(secs)} <small>/ {mmss(MAX_SECONDS)}</small></b>
                  <span className="vm-hint">Listening… tap to stop when you finish</span>
                </>
              ) : phase === 'transcribing' ? (
                <>
                  <span className="vm-mic is-busy"><Loader2 size={28} className="pp-spin" /></span>
                  <span className="vm-hint">Turning your answer into text…</span>
                </>
              ) : !answers[idx]?.trim() ? (
                <>
                  <button className="vm-mic" onClick={() => start(false)} disabled={phase !== 'idle'} aria-label="Record your answer"><Mic size={30} /></button>
                  <span className="vm-hint">Tap the mic and answer out loud, like in a real viva</span>
                </>
              ) : null}
            </div>

            {answers[idx]?.trim() && phase !== 'recording' && phase !== 'transcribing' && (
              <div className="vm-ans">
                <small>Your answer</small>
                {typing ? (
                  <textarea rows={4} value={answers[idx]} maxLength={3000} onChange={e => { const v = e.target.value; setAnswers(a => { const n = [...a]; n[idx] = v; return n }) }} />
                ) : <p>{answers[idx]}</p>}
                <div className="vm-ans-f">
                  <button className="pp-btn-ghost" onClick={() => start(false)}><RotateCcw size={13} /> Re-record</button>
                  <button className="pp-btn-ghost" onClick={() => start(true)}><Plus size={13} /> Add more</button>
                </div>
              </div>
            )}
            {typing && !answers[idx]?.trim() && (
              <div className="vm-ans">
                <small><Keyboard size={12} /> Type your answer</small>
                <textarea rows={4} maxLength={3000} placeholder="Answer in 2–5 sentences…" value={answers[idx] || ''} onChange={e => { const v = e.target.value; setAnswers(a => { const n = [...a]; n[idx] = v; return n }) }} />
              </div>
            )}
            {err && <div className="pp-note"><AlertCircle size={14} /> {err}</div>}
          </div>
        ) : <div className="vm-body"><div className="pp-empty">This viva has no questions.</div></div>}

        <div className="vm-f">
          {result ? (
            <button className="pp-btn" style={{ marginLeft: 'auto' }} onClick={onClose}><Check size={15} /> Done</button>
          ) : (
            <>
              <button className="pp-btn-ghost" disabled={idx === 0 || phase !== 'idle'} onClick={() => go(idx - 1)}><ArrowLeft size={14} /> Previous</button>
              <span className="vm-f-n">{answered}/{qs.length} answered</span>
              {idx < qs.length - 1 ? (
                <button className="pp-btn" disabled={phase !== 'idle'} onClick={() => go(idx + 1)}>{answers[idx]?.trim() ? 'Next question' : 'Skip'} <ArrowRight size={14} /></button>
              ) : (
                <button className="pp-btn pp-btn-orange" disabled={phase !== 'idle'} onClick={submit}>
                  {phase === 'grading' ? <><Loader2 size={15} className="pp-spin" /> Grading your answers…</> : <><Check size={15} /> Submit for grading</>}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <PracticeStyles />
      <style>{`
        .vm-back { position: fixed; inset: 0; z-index: 3000; display: grid; place-items: center; padding: 20px; background: rgba(15,23,42,.6); backdrop-filter: blur(3px); animation: pimFade .15s ease; }
        .vm { width: min(720px, 100%); max-height: min(92vh, 900px); display: flex; flex-direction: column; background: #fff; border-radius: 20px; overflow: hidden; box-shadow: 0 30px 80px rgba(15,23,42,.35); animation: pimUp .2s ease; }
        @keyframes pimFade { from { opacity: 0 } } @keyframes pimUp { from { transform: translateY(12px); opacity: 0 } }
        .vm-h { display: flex; align-items: center; gap: 12px; padding: 16px 20px; background: linear-gradient(135deg, #fff7ed, #fff); border-bottom: 1px solid #f1f5f9; }
        .vm-h > div { flex: 1; min-width: 0; }
        .vm-h-ico { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: #ffedd5; color: #ea580c; }
        .pp .vm-h h4 { margin: 0; font-size: 1.05rem; font-weight: 800; color: #0f172a !important; }
        .vm-h p { margin: 2px 0 0; font-size: .78rem; color: #64748b; }
        .vm-icon { border: 0; background: none; color: #94a3b8; cursor: pointer; padding: 4px; border-radius: 8px; } .vm-icon:hover:not(:disabled) { color: #0f172a; background: #f1f5f9; }
        .vm-body { flex: 1; overflow-y: auto; padding: 22px 26px; display: flex; flex-direction: column; gap: 16px; }
        .vm-dots { display: flex; justify-content: center; gap: 6px; }
        .vm-dots button { width: 10px; height: 10px; padding: 0; border: 0; border-radius: 99px; background: #e2e8f0; cursor: pointer; transition: all .2s; }
        .vm-dots button.is-done { background: #22c55e; } .vm-dots button.is-on { width: 28px; background: #f97316; }
        .vm-q { display: flex; gap: 12px; align-items: flex-start; padding: 18px; border-radius: 16px; background: #f8fafc; border: 1px solid #eef2f7; }
        .vm-q-n { flex-shrink: 0; padding: 3px 9px; border-radius: 8px; background: #fff7ed; color: #c2410c; font-size: .78rem; font-weight: 800; }
        .vm-q p { flex: 1; margin: 0; font-size: 1.08rem; font-weight: 700; line-height: 1.5; color: #0f172a; }
        .vm-hear { flex-shrink: 0; width: 34px; height: 34px; border-radius: 50%; border: 1px solid #e2e8f0; background: #fff; color: #64748b; display: grid; place-items: center; cursor: pointer; }
        .vm-hear.is-on { color: #ea580c; border-color: #fdba74; animation: vmPulse 1.2s infinite; }
        .vm-focus { margin-top: -8px; color: #94a3b8; font-size: .74rem; } .vm-focus code { color: #6d28d9; background: #f5f3ff; padding: 1px 6px; border-radius: 5px; }
        .vm-rec { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 8px 0; }
        .vm-rec:empty { display: none; }
        .vm-mic { width: 84px; height: 84px; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer; color: #fff;
          background: linear-gradient(135deg, #f97316, #ea580c); box-shadow: 0 10px 26px rgba(234,88,12,.35), 0 0 0 8px rgba(249,115,22,.12); transition: transform .12s; }
        .vm-mic:hover:not(:disabled) { transform: scale(1.04); }
        .vm-mic.is-rec { background: linear-gradient(135deg, #ef4444, #dc2626); box-shadow: 0 10px 26px rgba(220,38,38,.35); animation: vmRing 1.4s infinite; }
        .vm-mic.is-busy { background: #ede9fe; color: #6d28d9; box-shadow: none; cursor: default; }
        @keyframes vmRing { 0% { box-shadow: 0 0 0 0 rgba(239,68,68,.45) } 100% { box-shadow: 0 0 0 22px rgba(239,68,68,0) } }
        @keyframes vmPulse { 50% { box-shadow: 0 0 0 6px rgba(249,115,22,.15) } }
        .vm-wave { display: flex; align-items: center; gap: 4px; height: 26px; }
        .vm-wave i { width: 5px; height: 100%; border-radius: 4px; background: #ef4444; animation: vmWave .9s ease-in-out infinite; }
        @keyframes vmWave { 0%, 100% { transform: scaleY(.25) } 50% { transform: scaleY(1) } }
        .vm-time { font-size: 1.1rem; color: #0f172a; font-variant-numeric: tabular-nums; } .vm-time small { color: #94a3b8; font-weight: 600; }
        .vm-hint { font-size: .82rem; color: #64748b; }
        .vm-ans { padding: 14px 16px; border-radius: 14px; background: #f0fdf4; border: 1px solid #bbf7d0; display: flex; flex-direction: column; gap: 6px; }
        .vm-ans small { display: flex; align-items: center; gap: 5px; font-size: .72rem; font-weight: 800; color: #15803d; text-transform: uppercase; letter-spacing: .04em; }
        .vm-ans p { margin: 0; font-size: .92rem; line-height: 1.6; color: #0f172a; white-space: pre-wrap; }
        .pp .vm-ans textarea { width: 100%; padding: 10px 12px; border: 1px solid #bbf7d0; border-radius: 10px; font: inherit; font-size: .88rem; background: #fff !important; color: #0f172a !important; resize: vertical; outline: none; }
        .vm-ans-f { display: flex; gap: 8px; justify-content: flex-end; }
        .vm-ans-f .pp-btn-ghost { display: inline-flex; align-items: center; gap: 5px; }
        .vm-f { display: flex; align-items: center; gap: 10px; padding: 14px 20px; border-top: 1px solid #f1f5f9; background: #fff; }
        .vm-f .pp-btn { align-self: auto; } .vm-f .pp-btn-ghost { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; }
        .vm-f .pp-btn-ghost:disabled { opacity: .45; cursor: not-allowed; }
        .vm-f-n { margin: 0 auto; font-size: .78rem; font-weight: 700; color: #94a3b8; }
        .vm-res-top { display: flex; gap: 20px; align-items: center; padding-bottom: 8px; }
        .vm-res-top h5 { margin: 0 0 4px; font-size: 1.05rem; font-weight: 800; color: #0f172a; }
        .vm-res-top p { margin: 0; font-size: .86rem; color: #475569; line-height: 1.55; }
        .vm-res-q { border: 1px solid #eef2f7; border-radius: 12px; overflow: hidden; }
        .vm-res-q > button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 11px 14px; border: 0; background: #fff; cursor: pointer; text-align: left; }
        .vm-res-q > button span { flex-shrink: 0; padding: 2px 8px; border-radius: 7px; background: #fff7ed; color: #c2410c; font-size: .72rem; font-weight: 800; }
        .vm-res-q > button p { flex: 1; margin: 0; font-size: .85rem; font-weight: 600; color: #0f172a; }
        .vm-res-q > button .is-open { transform: rotate(180deg); }
        .vm-res-b { padding: 0 14px 14px; display: flex; flex-direction: column; gap: 6px; }
        .vm-res-b small { font-size: .7rem; font-weight: 700; color: #94a3b8; } .vm-res-b p { margin: 0; font-size: .84rem; color: #334155; white-space: pre-wrap; }
        @media (max-width: 560px) { .vm-body { padding: 16px; } .vm-q p { font-size: .98rem; } }
      `}</style>
    </div>,
    document.body,
  )
}

/* ───────── "Issues to fix" button + popup (Practice tab and Files section) ───────── */
const SEV = {
  error: { label: 'Errors', one: 'Error', Icon: XCircle, color: '#dc2626', bg: '#fef2f2' },
  warning: { label: 'Warnings', one: 'Warning', Icon: AlertTriangle, color: '#d97706', bg: '#fffbeb' },
  info: { label: 'Tips', one: 'Tip', Icon: Info, color: '#2563eb', bg: '#eff6ff' },
} as const

const IssuesButton = ({ issues, onClick }: { issues: Issue[]; onClick: () => void }) => {
  const errors = issues.filter(i => i.severity === 'error').length
  return (
    <button className={`pp-issues-btn${errors ? ' has-err' : ''}`} onClick={onClick}>
      <ListChecks size={15} /> Issues to fix <span>{issues.length}</span>
      {errors > 0 && <em>{errors} error{errors > 1 ? 's' : ''}</em>}
    </button>
  )
}

export const IssuesModal = ({ issues, score, onClose, onOpenCode }: { issues: Issue[]; score: number; onClose: () => void; onOpenCode: (file: string, line: number) => void }) => {
  const [sev, setSev] = useState<'all' | Issue['severity']>('all')
  const [file, setFile] = useState<string>('')          // '' = every file
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const order = { error: 0, warning: 1, info: 2 } as const
  const fileOf = (x: Issue) => x.file || 'General'
  const files = [...new Set(issues.map(fileOf))].sort((x, y) => (x === 'General' ? 1 : y === 'General' ? -1 : x.localeCompare(y)))
  const bySev = sev === 'all' ? issues : issues.filter(i => i.severity === sev)
  const shown = file ? bySev.filter(i => fileOf(i) === file) : bySev
  const groups = files
    .map(f => ({ f, items: shown.filter(i => fileOf(i) === f).sort((x, y) => (order[x.severity] ?? 1) - (order[y.severity] ?? 1) || (x.line || 0) - (y.line || 0)) }))
    .filter(g => g.items.length)
  const count = (s: Issue['severity']) => issues.filter(i => i.severity === s).length
  const [label, color] = band(score)

  return createPortal(
    <div className="pp pim-back" onClick={onClose}>
      <div className="pim" role="dialog" aria-modal="true" aria-label="Issues to fix" onClick={e => e.stopPropagation()}>
        <div className="pim-h">
          <span className="pim-h-ico"><ListChecks size={18} /></span>
          <div className="pim-h-t">
            <h4>Issues to fix</h4>
            <p>{issues.length} found in your latest AI code review</p>
          </div>
          <div className="pim-score" style={{ ['--c' as string]: color, ['--t' as string]: color + '14', ['--b' as string]: color + '40' }}>
            <svg viewBox="0 0 36 36" className="pim-score-ring" aria-hidden="true">
              <circle cx="18" cy="18" r="15" />
              <circle cx="18" cy="18" r="15" style={{ strokeDasharray: `${(Math.max(0, Math.min(100, score)) / 100) * 94.25} 94.25` }} />
            </svg>
            <div className="pim-score-t">
              <small>AI score</small>
              <span><b>{score}</b>/100</span>
            </div>
            <em>{label}</em>
          </div>
          <button className="pim-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <div className="pim-body">
          <aside className="pim-side">
            <div className="pim-side-h">Severity</div>
            <button className={`pim-nav${sev === 'all' ? ' is-on' : ''}`} onClick={() => setSev('all')}>
              <ListChecks size={15} /> All issues <span>{issues.length}</span>
            </button>
            {(['error', 'warning', 'info'] as const).map(s => {
              const S = SEV[s], n = count(s)
              return (
                <button key={s} className={`pim-nav${sev === s ? ' is-on' : ''}`} disabled={!n} onClick={() => setSev(s)} style={{ ['--c' as string]: S.color }}>
                  <S.Icon size={15} className="pim-nav-ico" /> {S.label} <span>{n}</span>
                </button>
              )
            })}
            <div className="pim-side-h">Files</div>
            <button className={`pim-nav${!file ? ' is-on' : ''}`} onClick={() => setFile('')}><FileCode2 size={15} /> All files <span>{bySev.length}</span></button>
            {files.map(f => {
              const n = bySev.filter(i => fileOf(i) === f).length
              return (
                <button key={f} className={`pim-nav pim-nav-file${file === f ? ' is-on' : ''}`} disabled={!n} onClick={() => setFile(f)} title={f}>
                  <FileCode2 size={15} /> <em>{f.split('/').pop()}</em> <span>{n}</span>
                </button>
              )
            })}
          </aside>

          <section className="pim-main">
            {groups.length === 0 && <div className="pim-none"><CheckCircle2 size={28} /> Nothing here. Pick another filter.</div>}
            {groups.map(g => (
              <div key={g.f} className="pim-group">
                <div className="pim-file"><FileCode2 size={14} /><code>{g.f}</code><span>{g.items.length} issue{g.items.length > 1 ? 's' : ''}</span></div>
                {g.items.map((x, i) => {
                  const S = SEV[x.severity] || SEV.warning
                  const canOpen = !!x.file
                  return (
                    <div key={i} className={`pim-row${canOpen ? ' can-open' : ''}`} style={{ ['--c' as string]: S.color, ['--bg' as string]: S.bg }}
                      onClick={() => canOpen && onOpenCode(x.file, x.line)} role={canOpen ? 'button' : undefined} tabIndex={canOpen ? 0 : undefined}
                      onKeyDown={e => { if (canOpen && e.key === 'Enter') onOpenCode(x.file, x.line) }}>
                      <span className="pim-row-ico" title={S.one}><S.Icon size={15} /></span>
                      <div className="pim-row-t">
                        <p>{x.message}</p>
                        {x.suggestion && <small><Lightbulb size={12} /> {x.suggestion}</small>}
                      </div>
                      <span className="pim-end">
                        {x.line > 0 && <span className="pim-line">Line {x.line}</span>}
                        {canOpen && <span className="pim-go"><ExternalLink size={13} /> Open</span>}
                      </span>
                    </div>
                  )
                })}
              </div>
            ))}
          </section>
        </div>

        <div className="pim-f">
          <span><Sparkles size={14} /><span>Click an issue to open that line in your workspace. Fix it, then press <b>Review again</b>.</span></span>
          <button className="pp-btn" onClick={onClose}>Done</button>
        </div>
      </div>
      <PracticeStyles />
      <style>{`
        .pim-back { position: fixed; inset: 0; z-index: 3000; display: grid; place-items: center; padding: 24px;
          background: rgba(15,23,42,.42); backdrop-filter: blur(8px) saturate(120%); -webkit-backdrop-filter: blur(8px) saturate(120%); animation: pimFade .18s ease; }
        .pim { width: 75vw; height: 75vh; min-width: min(680px, 100%); min-height: min(480px, 100%); max-width: 100%; max-height: 100%;
          display: flex; flex-direction: column; background: #fff; border-radius: 18px; overflow: hidden; border: 1px solid #e5e7eb;
          box-shadow: 0 24px 70px rgba(15,23,42,.28); animation: pimUp .22s cubic-bezier(.2,.8,.2,1); }
        @keyframes pimFade { from { opacity: 0 } } @keyframes pimUp { from { transform: translateY(14px) scale(.985); opacity: 0 } }
        .pp .pim-h { display: flex; align-items: center; gap: 12px; padding: 16px 20px; border-bottom: 1px solid #eef0f3; background: #fff !important; color: #0f172a; }
        .pim-h-ico { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: #f5f3ff; color: #6d28d9; border: 1px solid #ede9fe; flex-shrink: 0; }
        .pim-h-t { flex: 1; min-width: 0; }
        .pp .pim-h h4 { margin: 0; font-size: 1.02rem; font-weight: 700; color: #0f172a !important; letter-spacing: -.01em; }
        .pp .pim-h p { margin: 1px 0 0; font-size: .78rem; color: #64748b; }
        .pim-score { display: flex; align-items: center; gap: 10px; padding: 6px 8px 6px 7px; border-radius: 14px; background: var(--t); border: 1px solid var(--b); white-space: nowrap; }
        .pim-score-ring { width: 38px; height: 38px; transform: rotate(-90deg); flex-shrink: 0; }
        .pim-score-ring circle { fill: none; stroke-width: 4; stroke: #fff; }
        .pim-score-ring circle + circle { stroke: var(--c); stroke-linecap: round; transition: stroke-dasharray .5s ease; }
        .pim-score-t { display: flex; flex-direction: column; line-height: 1.1; }
        .pim-score-t small { font-size: .62rem; font-weight: 700; letter-spacing: .07em; text-transform: uppercase; color: #64748b; }
        .pim-score-t span { font-size: .78rem; font-weight: 600; color: #64748b; }
        .pim-score-t b { font-size: 1.3rem; font-weight: 800; color: var(--c); letter-spacing: -.02em; }
        .pim-score em { font-style: normal; padding: 4px 10px; border-radius: 8px; background: var(--c); color: #fff; font-size: .74rem; font-weight: 700; }
        .pim-x { width: 32px; height: 32px; display: grid; place-items: center; border: 1px solid transparent; border-radius: 9px; background: none; color: #64748b; cursor: pointer; }
        .pim-x:hover { background: #f1f5f9; color: #0f172a; }
        .pim-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 236px minmax(0, 1fr); }
        .pim-side { padding: 14px 10px; background: #fafbfc; border-right: 1px solid #eef0f3; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
        .pim-side-h { padding: 10px 10px 6px; font-size: .66rem; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: .08em; }
        .pim-side-h:first-child { padding-top: 2px; }
        .pim-nav { --c: #64748b; display: flex; align-items: center; gap: 9px; width: 100%; padding: 7px 10px; border: 0; border-radius: 8px; background: none;
          color: #334155; font-size: .82rem; font-weight: 500; text-align: left; cursor: pointer; transition: background .12s; }
        .pim-nav:hover:not(:disabled) { background: #f1f5f9; }
        .pim-nav:disabled { opacity: .4; cursor: default; }
        .pim-nav-ico { color: var(--c); }
        .pim-nav > svg:first-child { flex-shrink: 0; color: #94a3b8; }
        .pim-nav .pim-nav-ico { color: var(--c) !important; }
        .pim-nav em { font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, Consolas, monospace; font-size: .78rem; }
        .pim-nav span { margin-left: auto; min-width: 22px; padding: 1px 7px; border-radius: 99px; background: #eef0f3; color: #64748b; font-size: .7rem; font-weight: 600; text-align: center; }
        .pim-nav.is-on { background: #fff; color: #0f172a; font-weight: 600; box-shadow: 0 1px 2px rgba(15,23,42,.06), 0 0 0 1px #e5e7eb; }
        .pim-nav.is-on span { background: #ede9fe; color: #6d28d9; }
        .pim-main { overflow-y: auto; padding: 8px 0 16px; }
        .pim-main::-webkit-scrollbar, .pim-side::-webkit-scrollbar { width: 8px; } .pim-main::-webkit-scrollbar-button, .pim-side::-webkit-scrollbar-button { display: none; }
        .pim-main::-webkit-scrollbar-thumb, .pim-side::-webkit-scrollbar-thumb { background: #d5dbe3; border-radius: 8px; border: 2px solid transparent; background-clip: padding-box; }
        .pim-main::-webkit-scrollbar-track, .pim-side::-webkit-scrollbar-track { background: transparent; }
        .pim-group + .pim-group { margin-top: 6px; }
        .pim-file { position: sticky; top: -8px; z-index: 1; display: flex; align-items: center; gap: 8px; padding: 10px 22px 8px; background: rgba(255,255,255,.96); backdrop-filter: blur(4px); color: #64748b; }
        .pim-file code { font-family: ui-monospace, Consolas, monospace; font-size: .8rem; font-weight: 600; color: #0f172a; background: none; padding: 0; }
        .pim-file span { margin-left: auto; font-size: .72rem; color: #94a3b8; }
        .pim-row { display: flex; align-items: flex-start; gap: 12px; margin: 0 12px; padding: 11px 10px; border-radius: 10px; border-bottom: 1px solid #f3f4f6; transition: background .12s; }
        .pim-row.can-open { cursor: pointer; }
        .pim-row:hover { background: #f8fafc; }
        .pim-row:focus-visible { outline: 2px solid #a78bfa; outline-offset: -2px; }
        .pim-row-ico { width: 26px; height: 26px; flex-shrink: 0; border-radius: 7px; display: grid; place-items: center; color: var(--c); background: var(--bg); }
        .pim-row-t { flex: 1; min-width: 0; }
        .pim-row-t p { margin: 3px 0 0; font-size: .86rem; font-weight: 500; color: #0f172a; line-height: 1.45; }
        .pim-row-t small { display: flex; gap: 6px; margin-top: 4px; font-size: .78rem; color: #64748b; line-height: 1.45; }
        .pim-row-t small svg { flex-shrink: 0; margin-top: 2px; color: #d97706; }
        .pim-end { position: relative; flex-shrink: 0; min-width: 76px; display: flex; justify-content: flex-end; margin-top: 3px; }
        .pim-line { flex-shrink: 0; padding: 2px 8px; border-radius: 6px; background: #f1f5f9; color: #475569; font: 600 .7rem ui-monospace, Consolas, monospace; }
        .pim-go { position: absolute; right: 0; top: -3px; display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 7px; border: 1px solid #e0e7ff; background: #fff;
          color: #4338ca; font-size: .74rem; font-weight: 600; opacity: 0; pointer-events: none; transition: opacity .12s; box-shadow: 0 1px 2px rgba(15,23,42,.06); }
        .pim-line { transition: opacity .12s; }
        .pim-row:hover .pim-go, .pim-row:focus-visible .pim-go { opacity: 1; }
        .pim-row.can-open:hover .pim-line, .pim-row.can-open:focus-visible .pim-line { opacity: 0; }
        .pim-none { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 70px 20px; color: #94a3b8; font-size: .86rem; }
        .pim-none svg { color: #86efac; }
        .pp .pim-f { display: flex; align-items: center; gap: 14px; padding: 12px 20px; border-top: 1px solid #eef0f3; background: #fafbfc; }
        .pim-f > span { flex: 1; display: flex; align-items: center; gap: 7px; font-size: .78rem; color: #64748b; }
        .pim-f > span svg { color: #7c3aed; flex-shrink: 0; }
        .pim-f .pp-btn { align-self: auto; padding: 8px 18px; }
        @media (max-width: 820px) { .pim-body { grid-template-columns: 1fr; } .pim-side { display: none; } .pim-f > span { display: none; } .pim-f { justify-content: flex-end; } }
      `}</style>
    </div>,
    document.body,
  )
}

/* ───────── AI review gate on the Files (submission) section ─────────
   Code written in the Open Workspace needs at least one AI code review before the project can be submitted
   (the backend enforces it too). The page loads the gate with loadReviewGate and passes it in. */
export type ReviewGate = { hasCode: boolean; review: Review | null; left: number; perDay: number; vivaBest: number | null; testRun: Practice['testRun']; testCount: number }
export const loadReviewGate = (api: Api, projectId: string): Promise<ReviewGate> =>
  api(`/student/${projectId}/practice`).then(j => ({
    // older backends don't send hasCode: a review can only exist for workspace code
    hasCode: j.hasCode ?? !!(j.practice?.review || j.practice?.viva?.length), review: j.practice?.review || null, left: j.practice?.left?.reviews ?? 0, perDay: j.practice?.limits?.reviewsPerDay ?? 5,
    vivaBest: gateViva(j.practice), testRun: j.practice?.testRun || null, testCount: (j.practice?.tests?.length || 0) + (j.practice?.hiddenTests || 0),
  }))
export const gateViva = (pr?: Practice | null) => { const g = (pr?.viva || []).filter(v => v.submittedAt); return g.length ? Math.max(...g.map(v => v.score || 0)) : null }
export const gateFrom = (pr: Practice, hasCode: boolean, prev: ReviewGate | null): ReviewGate => ({
  hasCode: prev?.hasCode || hasCode || !!pr.review || pr.viva.length > 0, review: pr.review, left: pr.left.reviews, perDay: pr.limits.reviewsPerDay, vivaBest: gateViva(pr), testRun: pr.testRun, testCount: pr.tests.length + pr.hiddenTests,
})
export const reviewMissing = (g: ReviewGate | null) => !!g && g.hasCode && !g.review
export const vivaMissing = (g: ReviewGate | null) => !!g && g.hasCode && g.vivaBest === null

export const AiReviewCard = ({ projectId, api, gate, editable, selfPaced, onFlush, onGate, onOpenCode }: {
  projectId: string
  api: Api
  gate: ReviewGate | null
  editable: boolean
  selfPaced?: boolean
  onFlush: () => Promise<boolean>
  onGate: (g: ReviewGate) => void
  onOpenCode: (file: string, line: number) => void
}) => {
  const [busy, setBusy] = useState(false)
  const [showIssues, setShowIssues] = useState(false)
  const [err, setErr] = useState('')
  const run = async () => {
    setBusy(true); setErr('')
    try {
      if (!(await onFlush())) throw new Error('Your latest code could not be saved. Check your connection and try again.')
      await api(`/student/${projectId}/practice/review`, { method: 'POST', body: '{}' })
      onGate(await loadReviewGate(api, projectId))
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  if (!gate) return <div className="pp ar ar-loading"><Loader2 size={16} className="pp-spin" /> Checking AI code review…<PracticeStyles /></div>
  const r = gate.review
  const errors = r?.issues.filter(i => i.severity === 'error').length || 0
  const warnings = r?.issues.filter(i => i.severity === 'warning').length || 0

  return (
    <div className={`pp ar${r ? ' is-ok' : gate.hasCode ? ' is-need' : ''}`}>
      <div className="ar-h">
        <span className="ar-ico"><Bot size={18} /></span>
        <div>
          <h4>AI Code Review</h4>
          <p>{r ? (selfPaced ? 'Fix the issues below to improve your score, then review again.' : 'Your faculty will see this score with your submission.') : gate.hasCode ? 'Required before you submit. Eklav AI scores your workspace code out of 100.' : 'Write your code in Open Workspace to get an AI score.'}</p>
        </div>
        {r ? <span className="ar-badge is-ok"><CheckCircle2 size={13} /> Done</span>
          : gate.hasCode ? <span className="ar-badge is-need"><AlertTriangle size={13} /> Required</span> : null}
      </div>

      {r ? (
        <div className="ar-body">
          <Ring value={r.score} size={78} />
          <div className="ar-main">
            <div className="ar-areas">
              {r.areas.map(a => (
                <div key={a.key} className="ar-area" title={a.comment}>
                  <span>{a.label}</span>
                  <div className="pp-bar"><i style={{ width: `${(a.score / a.max) * 100}%`, background: band((a.score / a.max) * 100)[1] }} /></div>
                  <b>{a.score}/{a.max}</b>
                </div>
              ))}
            </div>
            <div className="ar-meta">
              {errors > 0 && <span className="ar-tag is-err"><XCircle size={12} /> {errors} error{errors > 1 ? 's' : ''}</span>}
              {warnings > 0 && <span className="ar-tag is-warn"><AlertTriangle size={12} /> {warnings} warning{warnings > 1 ? 's' : ''}</span>}
              <small>Reviewed {when(r.at)}</small>
            </div>
          </div>
        </div>
      ) : null}

      {err && <div className="pp-note"><AlertCircle size={14} /> {err}</div>}
      {showIssues && r && <IssuesModal issues={r.issues} score={r.score} onClose={() => setShowIssues(false)} onOpenCode={(f, l) => { setShowIssues(false); onOpenCode(f, l) }} />}
      {(gate.hasCode || r) && (
        <div className="ar-f">
          {r && r.issues.length > 0 && <IssuesButton issues={r.issues} onClick={() => setShowIssues(true)} />}
          {editable && gate.hasCode && (
            <button className="pp-btn" disabled={busy || gate.left <= 0} onClick={run} title={gate.left <= 0 ? 'No reviews left today' : ''}>
              {busy ? <><Loader2 size={15} className="pp-spin" /> Reviewing your code…</> : <><Sparkles size={15} /> {r ? 'Review again' : 'Run AI Code Review'}</>}
            </button>
          )}
          {editable && gate.hasCode && <small className="ar-left">{gate.left}/{gate.perDay} left today</small>}
        </div>
      )}
      <PracticeStyles />
      <style>{`
        .ar { gap: 12px; padding: 16px 18px; border-radius: 14px; background: #fff; border: 1px solid #e5e7eb; margin-bottom: 14px; }
        .ar.is-need { border-color: #fcd34d; background: linear-gradient(180deg, #fffbeb, #fff 60%); }
        .ar.is-ok { border-color: #bbf7d0; }
        .ar-loading { flex-direction: row; align-items: center; gap: 8px; color: #64748b; font-size: .84rem; font-weight: 600; }
        .ar-h { display: flex; align-items: flex-start; gap: 12px; }
        .ar-ico { width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; flex-shrink: 0; background: #ede9fe; color: #6d28d9; }
        .ar-h > div { flex: 1; min-width: 0; }
        .pp .ar-h h4 { margin: 0; font-size: .96rem; font-weight: 800; color: #0f172a !important; }
        .ar-h p { margin: 2px 0 0; font-size: .78rem; color: #64748b; line-height: 1.45; }
        .ar-badge { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; font-size: .72rem; font-weight: 800; white-space: nowrap; }
        .ar-badge.is-ok { background: #dcfce7; color: #15803d; } .ar-badge.is-need { background: #fef3c7; color: #b45309; }
        .ar-body { display: flex; gap: 18px; align-items: center; padding-bottom: 14px; }
        .ar-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
        .ar-areas { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 16px; }
        .ar-area { display: grid; grid-template-columns: 96px 1fr 36px; align-items: center; gap: 8px; font-size: .72rem; color: #475569; }
        .ar-area b { text-align: right; color: #0f172a; font-size: .72rem; }
        .ar-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .ar-meta small { color: #94a3b8; font-size: .72rem; }
        .ar-tag { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font-size: .7rem; font-weight: 700; }
        .ar-tag.is-err { background: #fef2f2; color: #dc2626; } .ar-tag.is-warn { background: #fffbeb; color: #b45309; }
        .ar-f { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: flex-end; padding-top: 12px; border-top: 1px solid #f1f5f9; }
        .ar-f .pp-btn { align-self: auto; }
        .ar-left { order: -1; margin-right: auto; color: #94a3b8; font-size: .72rem; }
        @media (max-width: 640px) { .ar-body { flex-direction: column; align-items: stretch; } .ar-areas { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  )
}

const PracticeStyles = () => (
  <style>{`
    .pp { display: flex; flex-direction: column; gap: 14px; padding: 4px 2px 10px; color: #0f172a; }
    .pp-loading, .pp-err { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 60px 0; color: #64748b; font-weight: 600; }
    .pp-err { color: #b91c1c; }
    .pp-spin { animation: ppSpin .8s linear infinite; }
    @keyframes ppSpin { to { transform: rotate(360deg); } }
    .pp-locked { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 10px; background: #f1f5f9; color: #475569; font-size: .84rem; font-weight: 600; }
    .pp-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
    .pp-stat { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: #fff; border: 1px solid #e5e7eb; border-radius: 14px; }
    .pp-stat > span { width: 40px; height: 40px; border-radius: 11px; display: grid; place-items: center; flex-shrink: 0; }
    .pp-stat b { display: block; font-size: 1.2rem; font-weight: 800; }
    .pp-stat small { color: #64748b; font-size: .76rem; font-weight: 600; }
    .pp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-items: start; }
    .pp-col { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
    .pp-grid.is-one { grid-template-columns: 1fr; }
    .pp-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 16px; padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
    .pp-card-h { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    .pp .pp-card-h h3 { margin: 0; display: flex; align-items: center; gap: 8px; font-size: 1.02rem; font-weight: 800; color: #0f172a !important; }
    .pp b, .pp-stat b { color: inherit; }
    .pp-card-h h3 svg { color: #6d28d9; }
    .pp-card-h p { margin: 4px 0 0; font-size: .8rem; color: #64748b; line-height: 1.45; }
    .pp-chip { flex-shrink: 0; padding: 4px 10px; border-radius: 999px; background: #f5f3ff; color: #5b21b6; font-size: .7rem; font-weight: 700; white-space: nowrap; }
    .pp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .pp-actions .pp-btn { align-self: auto; }
    .pp-issues-btn { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border: 1px solid #e2e8f0; border-radius: 10px; background: #fff; color: #334155; font-weight: 700; font-size: .84rem; cursor: pointer; }
    .pp-issues-btn:hover { border-color: #c4b5fd; background: #faf5ff; }
    .pp-issues-btn span { padding: 0 7px; border-radius: 99px; background: #ede9fe; color: #6d28d9; font-size: .74rem; }
    .pp-issues-btn em { font-style: normal; padding: 1px 8px; border-radius: 99px; background: #fef2f2; color: #dc2626; font-size: .7rem; }
    .pp-issues-btn.has-err { border-color: #fecaca; }
    .pp-btn { align-self: flex-start; display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border: 0; border-radius: 10px; cursor: pointer;
      background: #6d28d9; color: #fff; font-weight: 700; font-size: .84rem; }
    .pp-btn:hover:not(:disabled) { background: #5b21b6; }
    .pp-btn:disabled { opacity: .55; cursor: not-allowed; }
    .pp-btn-green { background: #16a34a; } .pp-btn-green:hover:not(:disabled) { background: #15803d; }
    .pp-btn-orange { background: #f97316; } .pp-btn-orange:hover:not(:disabled) { background: #ea580c; }
    .pp-btn-sm { padding: 6px 12px; font-size: .78rem; }
    .pp-btn-link { align-self: flex-start; display: inline-flex; align-items: center; gap: 5px; padding: 0; border: 0; background: none; color: #6d28d9; font-weight: 700; font-size: .78rem; cursor: pointer; }
    .pp-btn-link:disabled { color: #a8a29e; cursor: not-allowed; }
    .pp-note { display: flex; align-items: flex-start; gap: 7px; padding: 8px 12px; border-radius: 9px; background: #fef2f2; color: #b91c1c; font-size: .8rem; font-weight: 600; }
    .pp-empty { padding: 16px; border-radius: 12px; background: #f8fafc; color: #64748b; font-size: .82rem; line-height: 1.5; text-align: center; }
    .pp-muted { color: #94a3b8; font-size: .74rem; }
    .pp-prog, .pp-bar { height: 6px; border-radius: 99px; background: #f1f5f9; overflow: hidden; }
    .pp-prog i, .pp-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #8b5cf6, #6d28d9); transition: width .4s; }
    .pp-bar-lg { height: 9px; flex: 1; }
    .pp-ms { list-style: none; margin: 4px 0 0; padding: 0 0 0 2px; display: flex; flex-direction: column; gap: 0; }
    .pp-ms > li { display: grid; grid-template-columns: 26px minmax(0, 1fr); column-gap: 14px; }
    .pp-rail { display: flex; flex-direction: column; align-items: center; }
    .pp .pp-check { box-sizing: border-box; width: 24px; height: 24px; min-width: 24px; padding: 0; margin: 1px 0 0; flex-shrink: 0; border-radius: 7px; border: 2px solid #cbd5e1;
      background: #fff; color: #fff; display: grid; place-items: center; cursor: pointer; transition: background .15s, border-color .15s, box-shadow .15s; }
    .pp .pp-check:hover:not(:disabled) { border-color: #8b5cf6; box-shadow: 0 0 0 3px rgba(139, 92, 246, .14); }
    .pp .pp-check:disabled { cursor: default; }
    .pp .is-done .pp-check { background: #16a34a; border-color: #16a34a; }
    .pp-rail-line { flex: 1; width: 2px; min-height: 12px; margin: 6px 0 4px; border-radius: 2px; background: #e2e8f0; }
    .is-done .pp-rail-line { background: #86efac; }
    .pp-ms > li:last-child .pp-rail-line { display: none; }
    .pp-ms > li .pp-ms-body { padding-bottom: 18px; }
    .pp-ms > li:last-child .pp-ms-body { padding-bottom: 4px; }
    .pp-ms-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
    .pp-ms-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 26px; }
    .pp-ms-top em { font-style: normal; padding: 1px 8px; border-radius: 99px; background: #ede9fe; color: #6d28d9; font-size: .68rem; font-weight: 800; }
    .pp-ms-top b { font-size: .9rem; }
    .is-done .pp-ms-top b { color: #15803d; }
    .pp-ms-top small { color: #16a34a; font-size: .7rem; font-weight: 600; }
    .pp-ms-body > p { margin: 0; font-size: .8rem; color: #64748b; line-height: 1.45; }
    .pp-hint-ask { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; padding: 12px; border-radius: 12px; background: #faf5ff; border: 1px solid #e9d5ff; }
    .pp-hint-ask label { display: flex; align-items: center; gap: 6px; margin: 0; font-size: .78rem; font-weight: 600; color: #6d28d9; }
    .pp-hint-ask label b { color: #4c1d95; }
    .pp .pp-hint-ask textarea, .pp .pp-vq textarea { width: 100%; padding: 10px 12px; border: 1px solid #ddd6fe; border-radius: 10px; font: inherit; font-size: .84rem; line-height: 1.5;
      resize: vertical; outline: none; background: #fff !important; color: #0f172a !important; box-shadow: none; }
    .pp .pp-hint-ask textarea::placeholder, .pp .pp-vq textarea::placeholder { color: #94a3b8; }
    .pp .pp-hint-ask textarea:focus, .pp .pp-vq textarea:focus { border-color: #8b5cf6; box-shadow: 0 0 0 3px rgba(139, 92, 246, .15); }
    .pp-hint-ask-f { display: flex; align-items: center; gap: 10px; }
    .pp-hint-ask-f small { flex: 1; min-width: 0; font-size: .7rem; color: #8b5cf6; }
    .pp-btn-ghost { padding: 6px 12px; border: 1px solid #e2e8f0; border-radius: 9px; background: #fff; color: #475569; font-size: .78rem; font-weight: 700; cursor: pointer; }
    .pp-btn-ghost:hover { background: #f8fafc; }
    .pp-hint-btn { align-self: flex-start; display: inline-flex; align-items: center; gap: 5px; padding: 4px 11px; border: 1px solid #e9d5ff; border-radius: 999px; background: #faf5ff; color: #6d28d9; font-size: .74rem; font-weight: 700; cursor: pointer; }
    .pp-hint-btn:hover:not(:disabled) { background: #f3e8ff; border-color: #d8b4fe; }
    .pp-hint-btn:disabled { opacity: .5; cursor: not-allowed; }
    .pp-hint { padding: 10px 12px; border-radius: 11px; background: linear-gradient(135deg, #faf5ff, #f5f3ff); border: 1px solid #e9d5ff; font-size: .82rem; line-height: 1.5; }
    .pp-hint-h { display: flex; align-items: center; gap: 6px; font-size: .72rem; font-weight: 800; color: #7c3aed; text-transform: uppercase; letter-spacing: .04em; }
    .pp-hint p { margin: 6px 0 0; white-space: pre-wrap; }
    .pp-hint ul { margin: 6px 0 0; padding-left: 18px; }
    .pp-review { display: flex; flex-direction: column; gap: 12px; }
    .pr-card { gap: 16px; }
    .pr-hero { display: flex; gap: 26px; align-items: center; padding: 22px 24px; border-radius: 16px;
      background: radial-gradient(120% 140% at 0% 0%, #ede9fe 0%, #f5f3ff 35%, #fff 75%); border: 1px solid #e9e3ff; }
    .pr-hero-l { flex-shrink: 0; padding-bottom: 14px; }
    .pr-hero-l .pp-ring::before { inset: 9px; }
    .pr-hero-l .pp-ring b { font-size: 1.9rem; }
    .pr-hero-ico { width: 96px; height: 96px; border-radius: 28px; display: grid; place-items: center; background: #fff; color: #7c3aed; box-shadow: 0 10px 30px rgba(124,58,237,.18); }
    .pr-hero-m { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .pr-kicker { display: flex; align-items: center; gap: 6px; font-size: .74rem; font-weight: 800; color: #6d28d9; text-transform: uppercase; letter-spacing: .06em; }
    .pr-left { margin-left: auto; padding: 3px 10px; border-radius: 999px; background: #fff; border: 1px solid #e9d5ff; color: #6d28d9; font-size: .68rem; letter-spacing: 0; text-transform: none; }
    .pp .pr-title { margin: 2px 0 0; font-size: 1.35rem; font-weight: 800; color: #0f172a !important; }
    .pr-summary { margin: 0; font-size: .9rem; line-height: 1.6; color: #475569; max-width: 980px; }
    .pr-when { font-size: .74rem; color: #94a3b8; }
    .pr-actions { margin-top: 6px; }
    .pr-areas { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    .pr-tile { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 16px; border-radius: 14px; background: #fff; border: 1px solid #eef2f7; overflow: hidden;
      box-shadow: 0 1px 2px rgba(15,23,42,.04); transition: box-shadow .15s, transform .15s; }
    .pr-tile::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 3px; background: var(--c); }
    .pr-tile:hover { box-shadow: 0 8px 22px rgba(15,23,42,.08); transform: translateY(-1px); }
    .pr-tile-h { display: flex; align-items: center; gap: 8px; font-size: .82rem; font-weight: 700; color: #334155; }
    .pr-tile-ico { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; color: var(--c); background: color-mix(in srgb, var(--c) 12%, #fff); }
    .pr-tile-score { display: flex; align-items: baseline; gap: 4px; }
    .pr-tile-score b { font-size: 1.6rem; font-weight: 800; color: #0f172a; line-height: 1; }
    .pr-tile-score small { font-size: .8rem; color: #94a3b8; font-weight: 600; }
    .pr-tile-score em { margin-left: auto; font-style: normal; font-size: .68rem; font-weight: 800; color: var(--c); padding: 2px 8px; border-radius: 99px; background: color-mix(in srgb, var(--c) 10%, #fff); }
    .pr-tile-bar { height: 6px; border-radius: 99px; background: #f1f5f9; overflow: hidden; }
    .pr-tile-bar i { display: block; height: 100%; border-radius: 99px; background: var(--c); transition: width .5s; }
    .pr-tile p { margin: 0; font-size: .76rem; line-height: 1.5; color: #64748b; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .pr-strengths { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 12px 14px; border-radius: 12px; background: #f0fdf4; border: 1px solid #dcfce7; }
    .pr-sub { font-size: .72rem; font-weight: 800; color: #15803d; text-transform: uppercase; letter-spacing: .05em; margin-right: 4px; }
    .pr-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 11px; border-radius: 999px; background: #fff; border: 1px solid #bbf7d0; color: #166534; font-size: .78rem; font-weight: 600; }
    @media (max-width: 720px) { .pr-hero { flex-direction: column; align-items: flex-start; } }
    .pp-review-top { display: flex; gap: 16px; align-items: center; margin-bottom: 14px; }
    .pp-ring { position: relative; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center;
      background: conic-gradient(var(--c) calc(var(--p) * 1%), #f1f5f9 0); }
    .pp-ring::before { content: ''; position: absolute; inset: 7px; border-radius: 50%; background: #fff; }
    .pp-ring > div { position: relative; text-align: center; line-height: 1; }
    .pp-ring b { font-size: 1.35rem; font-weight: 800; } .pp-ring small { font-size: .66rem; color: #94a3b8; }
    .pp-ring em { position: absolute; bottom: -16px; left: 50%; transform: translateX(-50%); font-style: normal; font-size: .66rem; font-weight: 800; white-space: nowrap; }
    .pp-summary { margin: 0 0 4px; font-size: .84rem; line-height: 1.5; color: #334155; }
    .pp-areas { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px; margin-top: 6px; }
    .pp-area > div:first-child { display: flex; justify-content: space-between; font-size: .78rem; font-weight: 700; margin-bottom: 4px; }
    .pp-area small { display: block; margin-top: 4px; font-size: .72rem; color: #64748b; line-height: 1.4; }
    .pp-strengths { display: flex; flex-wrap: wrap; gap: 6px; }
    .pp-strengths span { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 99px; background: #f0fdf4; color: #15803d; font-size: .74rem; font-weight: 600; }
    .pp-sub-h { font-size: .74rem; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: .05em; }
    .pp-issues { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .pp-issues li { display: flex; gap: 10px; padding: 10px 12px; border-radius: 11px; border: 1px solid #f1f5f9; background: #fcfcfd; }
    .pp-issues li > svg { flex-shrink: 0; margin-top: 2px; }
    .pp-issues .is-error > svg { color: #dc2626; } .pp-issues .is-warning > svg { color: #d97706; } .pp-issues .is-info > svg { color: #2563eb; }
    .pp-issues p { margin: 0; font-size: .82rem; font-weight: 600; line-height: 1.45; }
    .pp-issues small { display: block; margin-top: 3px; font-size: .76rem; color: #475569; line-height: 1.45; }
    .pp-loc { margin-top: 5px; display: inline-flex; align-items: center; gap: 2px; padding: 2px 8px; border: 1px solid #e0e7ff; border-radius: 6px; background: #eef2ff; color: #4338ca; font: 600 .72rem Consolas, monospace; cursor: pointer; }
    .pp-loc:hover { background: #e0e7ff; }
    .pp-test-sum { display: flex; align-items: center; gap: 12px; font-size: .8rem; color: #475569; }
    .pp-tests { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .pp-tests > li { border: 1px solid #eef2f7; border-radius: 11px; overflow: hidden; }
    .pp-tests > li.is-pass { border-color: #bbf7d0; } .pp-tests > li.is-fail { border-color: #fecaca; }
    .pp-test-h { width: 100%; display: flex; align-items: center; gap: 9px; padding: 9px 12px; border: 0; background: #fff; cursor: pointer; text-align: left; font-size: .82rem; font-weight: 600; color: #0f172a; }
    .pp-test-h > svg:first-child { color: #94a3b8; flex-shrink: 0; }
    .is-pass .pp-test-h > svg:first-child { color: #16a34a; } .is-fail .pp-test-h > svg:first-child { color: #dc2626; }
    .pp-test-h span { flex: 1; }
    .pp-test-h em { font-style: normal; font-size: .7rem; font-weight: 700; color: #dc2626; }
    .pp-test-h .is-open, .pp-attempt-h .is-open { transform: rotate(180deg); }
    .pp-test-b { display: grid; gap: 8px; padding: 0 12px 12px; }
    .pp-test-b small { font-size: .7rem; font-weight: 700; color: #64748b; }
    .pp-test-b pre { margin: 3px 0 0; padding: 8px 10px; border-radius: 8px; background: #0f172a; color: #e2e8f0; font-size: .76rem; white-space: pre-wrap; max-height: 160px; overflow: auto; }
    .pp-test-b pre.is-bad { background: #450a0a; color: #fecaca; }
    .pp-hidden-row { display: flex; align-items: center; gap: 8px; padding: 9px 12px; color: #64748b; font-size: .8rem; font-weight: 600; background: #f8fafc; }
    .pp-hidden-row b { margin-left: auto; color: #0f172a; }
    .pp-viva { display: flex; flex-direction: column; gap: 12px; }
    .pp-viva-resume { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; background: #fff7ed; border: 1px solid #fed7aa; }
    .pp-viva-resume > div { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .pp-viva-resume b { font-size: .88rem; color: #9a3412; } .pp-viva-resume small { font-size: .74rem; color: #c2410c; }
    .pp-viva-resume .pp-btn { align-self: auto; }
    .pp-viva-mic { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: #f97316; color: #fff; flex-shrink: 0; }
    .pp-viva-how { display: flex; flex-wrap: wrap; gap: 8px; }
    .pp-viva-how span { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; background: #f8fafc; border: 1px solid #eef2f7; font-size: .74rem; font-weight: 600; color: #475569; }
    .pp-viva-how svg { color: #ea580c; }
    .pp-vq { display: flex; flex-direction: column; gap: 6px; }
    .pp-vq-h { display: flex; gap: 10px; align-items: flex-start; }
    .pp-vq-h > span { flex-shrink: 0; padding: 2px 8px; border-radius: 7px; background: #fff7ed; color: #c2410c; font-size: .72rem; font-weight: 800; }
    .pp-vq-h p { flex: 1; margin: 0; font-size: .86rem; font-weight: 600; line-height: 1.45; }
    .pp-vq-h b { font-size: .8rem; color: #0f172a; white-space: nowrap; }
    .pp-attempt { border: 1px solid #eef2f7; border-radius: 12px; overflow: hidden; }
    .pp-attempt-h { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 0; background: #fff; cursor: pointer; font-size: .84rem; }
    .pp-attempt-h span { font-weight: 700; } .pp-attempt-h small { flex: 1; text-align: left; color: #94a3b8; }
    .pp-attempt-b { display: flex; flex-direction: column; gap: 12px; padding: 4px 14px 14px; }
    .pp-vr { display: flex; flex-direction: column; gap: 6px; padding-top: 10px; border-top: 1px dashed #e5e7eb; }
    .pp-vr-a small { font-size: .7rem; font-weight: 700; color: #94a3b8; }
    .pp-vr-a p { margin: 2px 0 0; font-size: .8rem; color: #334155; white-space: pre-wrap; }
    .pp-vr-f { display: flex; gap: 6px; padding: 8px 10px; border-radius: 9px; background: #f5f3ff; color: #4c1d95; font-size: .78rem; line-height: 1.45; }
    .pp-vr-f svg { flex-shrink: 0; margin-top: 3px; }
    @media (max-width: 1100px) { .pp-grid { grid-template-columns: 1fr; } .pp-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 560px) { .pp-areas { grid-template-columns: 1fr; } }
  `}</style>
)

export default MiniProjectPractice
