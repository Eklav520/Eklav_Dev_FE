import { useEffect, useMemo, useRef, useState } from 'react'
import {
  FaArrowLeft, FaArrowRight, FaRedoAlt, FaCheckCircle, FaTimesCircle, FaBookOpen, FaSpinner,
  FaExclamationTriangle, FaListUl, FaChevronDown, FaKeyboard, FaLock, FaRegClock, FaFont, FaEyeSlash,
} from 'react-icons/fa'

/** A reading exam from the admin bank (summary shown in the exam list). */
export type ReadingExamSummary = {
  id: string
  title: string
  topic: string
  level: string
  questionCount: number
  words: number
  minutes: number
  bestPercent: number | null
  lastPercent: number | null
  attempts: number
}

/** What to open: a bank exam, or a fresh AI-generated passage (quick practice). */
export type ReadingSource = { kind: 'bank'; exam: ReadingExamSummary } | { kind: 'ai'; topic: string }

type PlayQ = { q: string; options: string[]; answer?: number }
type Loaded = { title: string; topic: string; passage: string; questions: PlayQ[]; promptId?: string }
type Outcome = {
  score: number
  correct: number
  total: number
  results: { chosen: number | null; answer: number; correct: boolean; explain: string }[]
  seconds: number
  best?: number
  attempts?: number
  feedback?: { summary?: string; recommendations?: string }
}

const PASS = 70
const LEVEL_LABEL: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }
const FONT_SIZES = [15, 16.5, 18.5]
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

type Props = {
  source: ReadingSource
  level: string
  token?: string
  baseURL: string
  /** Called when the student leaves; `changed` = an attempt was used (refresh lists/history). */
  onClose: (changed: boolean) => void
  /** Next exam to offer on the result screen. */
  nextExam?: ReadingExamSummary
  onOpenExam: (exam: ReadingExamSummary) => void
}

const ReadingPlayer = ({ source, level, token, baseURL, onClose, nextExam, onOpenExam }: Props) => {
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState<{ text: string; limit?: boolean } | null>(null)
  const [stage, setStage] = useState<'read' | 'exam' | 'result'>('read')
  const [answers, setAnswers] = useState<(number | null)[]>([])
  const [cur, setCur] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [used, setUsed] = useState(false)
  const [runKey, setRunKey] = useState(0)
  const [fontIdx, setFontIdx] = useState(1)
  const [seconds, setSeconds] = useState(0)

  // ── load (a bank exam uses one monthly attempt on start; AI practice counts on submit) ──
  useEffect(() => {
    let cancelled = false
    setData(null); setError(null); setStage('read'); setOutcome(null); setCur(0); setSubmitError(''); setSeconds(0)
    const headers = { Authorization: `Bearer ${token}` }
    const load = async () => {
      try {
        let res: Response
        if (source.kind === 'bank') {
          res = await fetch(`${baseURL}/learning/reading/exams/${source.exam.id}/start`, { method: 'POST', headers })
        } else {
          const params = new URLSearchParams({ level })
          if (source.topic && source.topic !== 'Random') params.set('topic', source.topic)
          res = await fetch(`${baseURL}/learning/reading/prompt?${params}`, { headers })
        }
        const body = await res.json().catch(() => ({}))
        if (cancelled) return
        if (res.status === 429) {
          setError({ limit: true, text: `You have used all ${body.monthlyLimit ?? ''} reading attempts for this month.` })
          return
        }
        if (!res.ok) throw new Error(body.message || body.error)
        let loaded: Loaded
        if (source.kind === 'bank') {
          setUsed(true)
          const e = body.exam
          loaded = { title: e.title, topic: e.topic, passage: e.passage, questions: e.questions }
        } else {
          // AI prompt: answers come as a letter ("A") or the option text.
          loaded = {
            title: `${body.topic || 'Reading'} · Quick practice`,
            topic: body.topic || source.topic,
            passage: body.passage || '',
            promptId: body.promptId,
            questions: (body.questions || []).map((q: any) => {
              const options: string[] = q.options || []
              const a = String(q.answer ?? '').trim()
              let answer = /^[A-F]$/i.test(a) ? a.toUpperCase().charCodeAt(0) - 65 : options.findIndex(o => o === a)
              if (answer < 0 || answer >= options.length) answer = 0
              return { q: q.q ?? q.question ?? '', options, answer }
            }),
          }
        }
        if (!loaded.passage || !loaded.questions.length) throw new Error('empty')
        setData(loaded)
        setAnswers(loaded.questions.map(() => null))
      } catch {
        if (!cancelled) setError({ text: 'We could not load this exam. Check your connection and try again.' })
      }
    }
    load()
    return () => { cancelled = true }
  }, [source, level, token, baseURL, runKey])

  // ── timer (reading + answering) ──
  useEffect(() => {
    if (!data || stage === 'result') return
    const t = window.setInterval(() => setSeconds(s => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [data, stage])

  const questions = data?.questions ?? []
  const answered = answers.filter(a => a !== null).length
  const allAnswered = questions.length > 0 && answered === questions.length
  const q = questions[cur]
  
  /** Closes the passage for the rest of the exam and shows the questions. */
  const startExam = () => {
    setStage('exam')
    setCur(0)
    bodyRef.current?.scrollTo({ top: 0 })
  }
  const bodyRef = useRef<HTMLDivElement | null>(null)

  const choose = (i: number) => setAnswers(prev => prev.map((v, k) => (k === cur ? i : v)))

  const leave = () => {
    if (stage !== 'result' && data && source.kind === 'bank' && !window.confirm('Leave this exam? Your answers will be lost and this attempt is already counted.')) return
    onClose(used)
  }

  const submit = async () => {
    if (!data || !allAnswered) return
    setSubmitting(true)
    setSubmitError('')
    try {
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      if (source.kind === 'bank') {
        const res = await fetch(`${baseURL}/learning/reading/exams/${source.exam.id}/submit`, { method: 'POST', headers, body: JSON.stringify({ answers, seconds }) })
        const body = await res.json()
        if (!res.ok || !body.success) throw new Error(body.message)
        setOutcome({ score: body.score, correct: body.correct, total: body.total, results: body.results, seconds, best: body.bestPercent, attempts: body.attempts })
      } else {
        const results = data.questions.map((qq, i) => ({ chosen: answers[i], answer: qq.answer ?? 0, correct: answers[i] === qq.answer, explain: '' }))
        const res = await fetch(`${baseURL}/learning/reading/submit`, {
          method: 'POST', headers,
          body: JSON.stringify({
            promptId: data.promptId,
            passage: data.passage,
            answers: Object.fromEntries(data.questions.map((qq, i) => [i, answers[i] === null ? '' : qq.options[answers[i]!]])),
            correctAnswers: Object.fromEntries(data.questions.map((qq, i) => [i, qq.options[qq.answer ?? 0]])),
          }),
        })
        const body = await res.json()
        if (res.status === 429) { setError({ limit: true, text: `You have used all ${body.monthlyLimit ?? ''} reading attempts for this month.` }); return }
        if (!res.ok) throw new Error(body.error)
        setUsed(true)
        const correct = results.filter(r => r.correct).length
        const rec = body.feedback?.recommendations
        setOutcome({
          score: body.score ?? Math.round((correct / results.length) * 100), correct, total: results.length, results, seconds,
          feedback: { summary: body.feedback?.summary, recommendations: Array.isArray(rec) ? rec.join(' ') : rec },
        })
      }
      setStage('result')
    } catch {
      setSubmitError('Your answers could not be submitted. Check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // Keyboard: A–D choose · Enter next/submit.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return
      if (stage !== 'exam' || !q || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      const pos = k.length === 1 && 'abcdef'.includes(k) ? k.charCodeAt(0) - 97 : k.length === 1 && '123456'.includes(k) ? Number(k) - 1 : -1
      if (pos >= 0 && pos < q.options.length) { e.preventDefault(); choose(pos) }
      else if (e.key === 'Enter') {
        e.preventDefault()
        if (cur < questions.length - 1) setCur(c => c + 1)
        else if (allAnswered) submit()
        else setCur(answers.findIndex(a => a === null))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const title = data?.title ?? (source.kind === 'bank' ? source.exam.title : 'Quick practice')
  const topic = data?.topic ?? (source.kind === 'bank' ? source.exam.topic : source.topic)
  const wordCount = useMemo(() => (data?.passage || '').split(/\s+/).filter(Boolean).length, [data])
  const suggested = source.kind === 'bank' ? source.exam.minutes : Math.max(2, Math.round(wordCount / 200 + (questions.length * 40) / 60))
  const over = seconds > suggested * 60
  const paragraphs = useMemo(() => (data?.passage || '').split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean), [data])
  const steps = [{ key: 'read', label: 'Read' }, { key: 'exam', label: 'Answer' }, { key: 'result', label: 'Result' }] as const
  const stepIdx = steps.findIndex(s => s.key === stage)
  const examView = !error && !!data && stage !== 'result'

  return (
    <div className="rp-root" role="dialog" aria-label={`Reading exam: ${title}`}>
      <style>{CSS}</style>
      {/* ── top bar ── */}
      <header className="rp-top">
        <button type="button" className="rp-exit" onClick={leave}><FaArrowLeft size={11} /> Exams</button>
        <div className="rp-top-title">
          <span className="rp-top-ico"><FaBookOpen /></span>
          <div>
            <b>{title}</b>
            <small>{LEVEL_LABEL[level] ?? level} · {topic}{questions.length ? ` · ${questions.length} questions` : ''}{wordCount ? ` · ${wordCount} words` : ''}</small>
          </div>
        </div>
        {examView && (
          <div className={`rp-timer ${over ? 'is-over' : ''}`} title={`Suggested time: about ${suggested} minutes`}>
            <FaRegClock size={12} /> <b>{fmt(seconds)}</b> <small>/ ~{suggested} min</small>
          </div>
        )}
        <ol className="rp-steps">
          {steps.map((s, i) => (
            <li key={s.key} className={i < stepIdx ? 'is-done' : i === stepIdx ? 'is-cur' : ''}>
              <span>{i < stepIdx ? <FaCheckCircle size={11} /> : i + 1}</span>{s.label}
            </li>
          ))}
        </ol>
      </header>

      {/* not <main>: the app theme styles <main> globally */}
      <div ref={bodyRef} className={`rp-body ${!error && data && stage === 'exam' ? 'is-wide' : ''}`}>
        {error ? (
          <div className="rp-state">
            <span className={`rp-state-ico ${error.limit ? 'is-lock' : 'is-err'}`}>{error.limit ? <FaLock /> : <FaExclamationTriangle />}</span>
            <h2>{error.limit ? 'Monthly limit reached' : 'Something went wrong'}</h2>
            <p>{error.text}{error.limit ? ' New attempts open next month.' : ''}</p>
            <div className="rp-row">
              {!error.limit && <button type="button" className="rp-btn rp-btn-primary" onClick={() => setRunKey(k => k + 1)}><FaRedoAlt size={11} /> Try again</button>}
              <button type="button" className="rp-btn" onClick={() => onClose(used)}>Back to exams</button>
            </div>
          </div>
        ) : !data ? (
          <div className="rp-state">
            <span className="rp-state-ico"><FaSpinner className="rp-spin" /></span>
            <h2>{source.kind === 'ai' ? 'Writing a fresh passage…' : 'Preparing your exam…'}</h2>
            <p>{source.kind === 'ai' ? 'The AI is writing a new passage and questions. This takes about 10 seconds.' : 'Loading the passage and questions.'}</p>
          </div>
        ) : stage === 'result' && outcome ? (
          <Result
            outcome={outcome} data={data} title={title} paragraphs={paragraphs}
            onRetake={source.kind === 'bank' ? () => setRunKey(k => k + 1) : undefined}
            onAnother={source.kind === 'ai' ? () => setRunKey(k => k + 1) : undefined}
            nextExam={nextExam} onOpenExam={onOpenExam} onClose={() => onClose(used)}
          />
        ) : stage === 'read' ? (
          <>
            <article className="rp-card rp-passage" aria-label="Reading passage">
              <div className="rp-pane-head">
                <span><FaBookOpen size={12} /> Read the passage</span>
                <div className="rp-font" role="group" aria-label="Text size">
                  <FaFont size={10} />
                  {FONT_SIZES.map((_, i) => (
                    <button key={i} type="button" className={i === fontIdx ? 'is-on' : ''} onClick={() => setFontIdx(i)} aria-label={['Small', 'Medium', 'Large'][i] + ' text'}>
                      {['S', 'M', 'L'][i]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rp-passage-body" style={{ fontSize: FONT_SIZES[fontIdx] }}>
                <h1 className="rp-passage-title">{data.title.replace(/ · Quick practice$/, '')}</h1>
                {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
              </div>
            </article>
            <section className="rp-card rp-ready">
              <ul className="rp-tips">
                <li><FaBookOpen /> Read the passage carefully. Take as long as you need — the timer is only a guide.</li>
                <li><FaEyeSlash /> When you start the exam the passage closes. It cannot be opened again until you submit.</li>
                <li><FaListUl /> {questions.length} questions follow. Score {PASS}% or more to pass; explanations are shown after you submit.</li>
              </ul>
              <button type="button" className="rp-btn rp-btn-primary rp-btn-lg" onClick={startExam}>
                I'm ready — start the exam (passage will close) <FaArrowRight size={11} />
              </button>
            </section>
          </>
        ) : q && (
          <div className="rp-exam">
            {/* ── side: question navigator ── */}
            <aside className="rp-card rp-side">
              <div className="rp-side-title">Questions</div>
              <div className="rp-side-progress">
                <span><b>{answered}</b> / {questions.length} answered</span>
                <div className="rp-bar"><i style={{ width: `${(answered / questions.length) * 100}%` }} /></div>
              </div>
              <div className="rp-grid">
                {questions.map((_, i) => (
                  <button key={i} type="button" aria-label={`Question ${i + 1}`} aria-current={i === cur} onClick={() => setCur(i)}
                    className={`${i === cur ? 'is-cur' : ''} ${answers[i] !== null ? 'is-ans' : ''}`}>{i + 1}</button>
                ))}
              </div>
              <ul className="rp-legend">
                <li><i className="is-cur" /> Current</li>
                <li><i className="is-ans" /> Answered</li>
                <li><i /> Not answered</li>
              </ul>
              <div className="rp-side-note"><FaLock size={10} /> Passage closed for this exam</div>
              <button type="button" className="rp-btn rp-btn-primary rp-side-submit" disabled={!allAnswered || submitting} onClick={submit}>
                {submitting ? <FaSpinner className="rp-spin" /> : <FaCheckCircle size={12} />} {allAnswered ? 'Submit answers' : `${questions.length - answered} left to answer`}
              </button>
            </aside>

            {/* ── question + options ── */}
            <section className="rp-card rp-quiz">
              <div className="rp-quiz-top">
                <span className="rp-qno">Question {cur + 1} <small>of {questions.length}</small></span>
                <span className={`rp-state-tag ${answers[cur] !== null ? 'is-ans' : ''}`}>{answers[cur] !== null ? 'Answered' : 'Not answered'}</span>
              </div>
              <h2 className="rp-q">{q.q}</h2>
              <div className="rp-options" role="radiogroup" aria-label={`Question ${cur + 1} options`}>
                {q.options.map((opt, i) => (
                  <button key={i} type="button" role="radio" aria-checked={answers[cur] === i}
                    className={`rp-option ${answers[cur] === i ? 'is-on' : ''}`} onClick={() => choose(i)}>
                    <span className="rp-key">{String.fromCharCode(65 + i)}</span>
                    <span className="rp-opt-text">{opt}</span>
                    <span className="rp-radio" aria-hidden />
                  </button>
                ))}
              </div>
              {submitError && <div className="rp-alert"><FaExclamationTriangle /> {submitError}</div>}
              <div className="rp-nav">
                <button type="button" className="rp-btn" disabled={cur === 0} onClick={() => setCur(c => c - 1)}><FaArrowLeft size={11} /> Previous</button>
                <span className="rp-hint"><FaKeyboard /> <kbd>A</kbd>–<kbd>D</kbd> · <kbd>Enter</kbd></span>
                {cur < questions.length - 1 ? (
                  <button type="button" className="rp-btn rp-btn-primary" onClick={() => setCur(c => c + 1)}>Next <FaArrowRight size={11} /></button>
                ) : (
                  <button type="button" className="rp-btn rp-btn-primary" disabled={!allAnswered || submitting} onClick={submit}
                    title={allAnswered ? '' : 'Answer every question first'}>
                    {submitting ? <FaSpinner className="rp-spin" /> : <FaCheckCircle size={12} />} {allAnswered ? 'Submit' : `${questions.length - answered} unanswered`}
                  </button>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

const Result = ({ outcome, data, title, paragraphs, onRetake, onAnother, nextExam, onOpenExam, onClose }: {
  outcome: Outcome
  data: Loaded
  title: string
  paragraphs: string[]
  onRetake?: () => void
  onAnother?: () => void
  nextExam?: ReadingExamSummary
  onOpenExam: (e: ReadingExamSummary) => void
  onClose: () => void
}) => {
  const [onlyWrong, setOnlyWrong] = useState(false)
  const [showPassage, setShowPassage] = useState(false)
  const passed = outcome.score >= PASS
  const wrong = outcome.total - outcome.correct
  const verdict = useMemo(() => (
    outcome.score >= 90 ? 'Excellent reading!' : passed ? 'Well done — you passed' : outcome.score >= 50 ? 'Almost there' : 'Keep practising'
  ), [outcome.score, passed])

  return (
    <div className="rp-result">
      <section className="rp-card rp-score">
        <div className="rp-ring" style={{ ['--p' as any]: outcome.score, ['--rc' as any]: passed ? '#16a34a' : '#ea580c' }}>
          <b>{outcome.score}%</b><small>{outcome.correct} / {outcome.total}</small>
        </div>
        <div className="rp-score-main">
          <span className={`rp-tag ${passed ? 'is-pass' : 'is-fail'}`}>{passed ? 'Passed' : `Below ${PASS}%`}</span>
          <h2>{verdict}</h2>
          <p>{passed
            ? <>You scored {outcome.score}% on <b>{title}</b>.{nextExam ? ' Move on to the next exam, or retake this one to improve.' : ''}</>
            : <>Re-read the passage below, check the explanations, then try again.</>}</p>
          <div className="rp-stats">
            <div><b className="is-green">{outcome.correct}</b><span>Correct</span></div>
            <div><b className="is-red">{wrong}</b><span>Incorrect</span></div>
            <div><b>{fmt(outcome.seconds)}</b><span>Time taken</span></div>
            {outcome.best != null && <div><b>{outcome.best}%</b><span>Best score</span></div>}
          </div>
          <div className="rp-row">
            {nextExam && passed && (
              <button type="button" className="rp-btn rp-btn-primary rp-btn-lg" onClick={() => onOpenExam(nextExam)}>Next exam: {nextExam.title} <FaArrowRight size={11} /></button>
            )}
            {onRetake && <button type="button" className={`rp-btn rp-btn-lg ${!passed || !nextExam ? 'rp-btn-primary' : ''}`} onClick={onRetake}><FaRedoAlt size={11} /> Retake exam</button>}
            {onAnother && <button type="button" className="rp-btn rp-btn-primary rp-btn-lg" onClick={onAnother}><FaRedoAlt size={11} /> Another passage</button>}
            <button type="button" className="rp-btn rp-btn-lg" onClick={onClose}>All exams</button>
          </div>
          <p className="rp-note">Retakes and new passages each use one monthly attempt.</p>
        </div>
      </section>

      {(outcome.feedback?.summary || outcome.feedback?.recommendations) && (
        <section className="rp-card rp-feedback">
          {outcome.feedback.summary && <div><h3>Summary</h3><p>{outcome.feedback.summary}</p></div>}
          {outcome.feedback.recommendations && <div><h3>How to improve</h3><p>{outcome.feedback.recommendations}</p></div>}
        </section>
      )}

      <section className="rp-card rp-transcript">
        <button type="button" className="rp-transcript-head" aria-expanded={showPassage} onClick={() => setShowPassage(s => !s)}>
          <span><FaListUl /> Passage</span>
          <FaChevronDown className={showPassage ? 'is-flip' : ''} />
        </button>
        {showPassage && <div className="rp-transcript-body">{paragraphs.map((para, i) => <p key={i}>{para}</p>)}</div>}
      </section>

      <section className="rp-card rp-review">
        <div className="rp-review-head">
          <h3>Answer review</h3>
          <div className="rp-seg">
            <button type="button" className={!onlyWrong ? 'is-on' : ''} onClick={() => setOnlyWrong(false)}>All ({outcome.total})</button>
            <button type="button" className={onlyWrong ? 'is-on' : ''} disabled={!wrong} onClick={() => setOnlyWrong(true)}>Incorrect ({wrong})</button>
          </div>
        </div>
        {data.questions.map((qq, i) => {
          const r = outcome.results[i]
          if (!r || (onlyWrong && r.correct)) return null
          return (
            <div key={i} className={`rp-review-row ${r.correct ? 'is-ok' : 'is-bad'}`}>
              <span className="rp-review-no">{i + 1}</span>
              <div>
                <p className="rp-review-q">{qq.q}</p>
                <div className="rp-review-a">
                  {!r.correct && <span className="is-bad"><FaTimesCircle size={11} /> Your answer: {r.chosen === null ? 'Not answered' : qq.options[r.chosen]}</span>}
                  <span className="is-ok"><FaCheckCircle size={11} /> {r.correct ? 'Your answer' : 'Correct answer'}: {qq.options[r.answer]}</span>
                </div>
                {r.explain && <p className="rp-review-x">{r.explain}</p>}
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}

const CSS = `
.rp-root { position: fixed; inset: 0; z-index: 1065; display: flex; flex-direction: column; background: #f5f7fb !important; font-family: 'Inter','Segoe UI',sans-serif; color: #0f172a; color-scheme: light; }
/* Pin colours: the app's dark theme restyles headings, text and sections globally. */
.rp-root h1, .rp-root h2, .rp-root h3, .rp-root b { color: inherit; }
.rp-root .rp-card { color: #0f172a; }
.rp-root button { font-family: inherit; }
.rp-root .rp-transcript-head, .rp-root .rp-transcript-head span { color: #0f172a; }
.rp-top { display: flex; align-items: center; gap: 18px; padding: 12px 28px; background: #fff; border-bottom: 1px solid #e9edf3; }
.rp-exit { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border: 1px solid #e2e8f0; border-radius: 10px; background: #fff; color: #334155; font-size: 13px; font-weight: 600; cursor: pointer; }
.rp-exit:hover { border-color: #2563eb; color: #2563eb; }
.rp-top-title { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; }
.rp-top-title > div { min-width: 0; }
.rp-top-title b { display: block; font-size: 15px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rp-top-title small { color: #64748b; font-size: 12px; }
.rp-top-ico { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 11px; background: #eff6ff; color: #2563eb; }
.rp-timer { display: inline-flex; align-items: center; gap: 7px; padding: 7px 13px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; color: #334155; font-size: 13px; font-variant-numeric: tabular-nums; }
.rp-timer b { font-size: 14px; font-weight: 800; }
.rp-timer small { color: #94a3b8; font-size: 11.5px; }
.rp-timer.is-over { border-color: #fed7aa; background: #fff7ed; color: #c2410c; }
.rp-steps { display: flex; gap: 6px; margin: 0; padding: 0; list-style: none; }
.rp-steps li { display: flex; align-items: center; gap: 7px; padding: 6px 12px 6px 6px; border-radius: 99px; background: #f1f5f9; color: #94a3b8; font-size: 12px; font-weight: 700; white-space: nowrap; }
.rp-steps li span { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: #e2e8f0; color: #64748b; font-size: 11px; }
.rp-steps li.is-cur { background: #eff6ff; color: #2563eb; }
.rp-steps li.is-cur span { background: #2563eb; color: #fff; }
.rp-steps li.is-done { color: #16a34a; background: #f0fdf4; }
.rp-steps li.is-done span { background: #dcfce7; color: #16a34a; }
.rp-body { flex: 1; min-height: 0; overflow-y: auto; padding: 28px 24px 48px; background: #f5f7fb; }
.rp-body > * { max-width: 900px; margin-left: auto; margin-right: auto; }
.rp-body.is-wide > * { max-width: 1180px; }

/* exam: navigator on the side, question in the body (the passage is closed) */
.rp-exam { display: grid; grid-template-columns: 270px minmax(0, 1fr); gap: 20px; align-items: start; }
.rp-card { background: #fff; border: 1px solid #e9edf3; border-radius: 18px; box-shadow: 0 6px 24px rgba(15,23,42,.04); }
.rp-root .rp-side { position: sticky; top: 0; padding: 20px; }
.rp-side-title { font-size: 15px; font-weight: 800; color: #0f172a; }
.rp-side-progress { margin: 10px 0 16px; color: #64748b; font-size: 12.5px; }
.rp-side-progress b { color: #0f172a; }
.rp-bar { height: 6px; margin-top: 6px; border-radius: 99px; background: #eef2f7; overflow: hidden; }
.rp-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg,#2563eb,#60a5fa); transition: width .2s; }
.rp-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 7px; }
.rp-grid button { aspect-ratio: 1; border: 1.5px solid #e2e8f0; border-radius: 10px; background: #fff; color: #475569; font-size: 13px; font-weight: 700; cursor: pointer; transition: all .12s; }
.rp-grid button:hover { border-color: #93c5fd; }
.rp-grid button.is-ans { border-color: #86efac; background: #f0fdf4; color: #15803d; }
.rp-grid button.is-cur { border-color: #2563eb; background: #2563eb; color: #fff; box-shadow: 0 4px 12px rgba(37,99,235,.3); }
.rp-legend { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 16px 0 18px; padding: 0; list-style: none; color: #64748b; font-size: 11.5px; }
.rp-legend li { display: inline-flex; align-items: center; gap: 6px; }
.rp-legend i { width: 12px; height: 12px; border: 1.5px solid #e2e8f0; border-radius: 4px; background: #fff; }
.rp-legend i.is-cur { border-color: #2563eb; background: #2563eb; }
.rp-legend i.is-ans { border-color: #86efac; background: #f0fdf4; }
.rp-side-note { display: flex; align-items: center; gap: 7px; margin: 0 0 14px; padding: 9px 12px; border-radius: 10px; background: #f8fafc; color: #64748b; font-size: 12px; }
.rp-side-submit { width: 100%; }

.rp-root .rp-passage { overflow: hidden; }
.rp-pane-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 12px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
.rp-pane-head > span { display: inline-flex; align-items: center; gap: 8px; color: #2563eb; }
.rp-font { display: inline-flex; align-items: center; gap: 4px; color: #94a3b8; }
.rp-font button { width: 26px; height: 24px; border: 1px solid #e2e8f0; border-radius: 7px; background: #fff; color: #64748b; font-size: 11px; font-weight: 800; cursor: pointer; }
.rp-font button.is-on { border-color: #2563eb; background: #eff6ff; color: #2563eb; }
.rp-passage-body { padding: 26px 34px 30px; }
.rp-root .rp-passage-title { margin: 0 0 14px; color: #0f172a !important; font-size: 1.3em; font-weight: 800; line-height: 1.3; }
.rp-passage-body p { margin: 0 0 1em; color: #1e293b; line-height: 1.8; }

.rp-ready { margin-top: 18px; padding: 22px 28px; }
.rp-tips { display: flex; flex-direction: column; gap: 12px; margin: 0 0 20px; padding: 0; list-style: none; }
.rp-tips li { display: flex; align-items: flex-start; gap: 12px; color: #475569; font-size: 14px; line-height: 1.5; }
.rp-tips svg { flex: 0 0 auto; margin-top: 3px; color: #2563eb; }
.rp-ready .rp-btn-lg { width: 100%; }
.rp-root .rp-quiz { display: flex; flex-direction: column; min-height: 440px; padding: 28px 32px; }
.rp-quiz-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.rp-qno { color: #2563eb; font-size: 13px; font-weight: 800; letter-spacing: .03em; text-transform: uppercase; }
.rp-qno small { color: #94a3b8; font-size: 12px; font-weight: 700; }
.rp-state-tag { padding: 3px 10px; border-radius: 99px; background: #f1f5f9; color: #64748b; font-size: 11.5px; font-weight: 700; }
.rp-state-tag.is-ans { background: #dcfce7; color: #15803d; }
.rp-root .rp-q { margin: 0 0 22px; color: #0f172a !important; font-size: 21px; font-weight: 750; line-height: 1.45; }
.rp-options { display: flex; flex-direction: column; gap: 10px; margin-bottom: 22px; }
.rp-option { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border: 1.5px solid #e2e8f0; border-radius: 13px; background: #fff; color: #1e293b; font-size: 15px; text-align: left; cursor: pointer; transition: all .12s; }
.rp-option:hover { border-color: #93c5fd; background: #f8fbff; }
.rp-option.is-on { border-color: #2563eb; background: #eff6ff; box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
.rp-opt-text { flex: 1; }
.rp-key { display: grid; place-items: center; width: 30px; height: 30px; flex: 0 0 30px; border: 1.5px solid #cbd5e1; border-radius: 9px; color: #64748b; font-size: 13px; font-weight: 800; }
.rp-option.is-on .rp-key { border-color: #2563eb; background: #2563eb; color: #fff; }
.rp-radio { width: 20px; height: 20px; flex: 0 0 20px; border: 2px solid #cbd5e1; border-radius: 50%; }
.rp-option.is-on .rp-radio { border: 6px solid #2563eb; }
.rp-nav { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 18px; border-top: 1px solid #f1f5f9; }
.rp-hint { display: inline-flex; align-items: center; gap: 5px; color: #94a3b8; font-size: 11.5px; }
.rp-hint kbd { padding: 1px 6px; border: 1px solid #e2e8f0; border-bottom-width: 2px; border-radius: 5px; background: #f8fafc; color: #475569; font-size: 11px; font-family: inherit; }
.rp-alert { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; padding: 10px 14px; border-radius: 10px; background: #fef2f2; color: #b91c1c; font-size: 13px; }

.rp-muted { color: #94a3b8; }
.rp-row { display: flex; flex-wrap: wrap; gap: 10px; }
.rp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 18px; border: 1px solid #e2e8f0; border-radius: 11px; background: #fff; color: #334155; font-size: 13.5px; font-weight: 700; cursor: pointer; transition: all .15s; }
.rp-btn:hover:not(:disabled) { border-color: #2563eb; color: #2563eb; }
.rp-btn:disabled { opacity: .55; cursor: not-allowed; }
.rp-btn-primary { border-color: transparent; background: linear-gradient(90deg,#2563eb,#3b82f6); color: #fff; box-shadow: 0 6px 18px rgba(37,99,235,.25); }
.rp-btn-primary:hover:not(:disabled) { color: #fff; filter: brightness(1.06); }
.rp-btn-primary:disabled { background: #e2e8f0; color: #64748b; box-shadow: none; opacity: 1; }
.rp-btn-lg { padding: 13px 22px; font-size: 14.5px; }
.rp-spin { animation: rp-spin 1s linear infinite; }
@keyframes rp-spin { to { transform: rotate(360deg); } }

/* states */
.rp-state { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8vh; text-align: center; }
.rp-state h2 { margin: 6px 0 0; font-size: 22px; font-weight: 800; }
.rp-state p { max-width: 460px; margin: 0 0 8px; color: #64748b; font-size: 14px; }
.rp-state-ico { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 20px; background: #eff6ff; color: #2563eb; font-size: 26px; }
.rp-state-ico.is-lock { background: #f1f5f9; color: #475569; }
.rp-state-ico.is-err { background: #fef2f2; color: #dc2626; }

/* result */
.rp-result { display: flex; flex-direction: column; gap: 18px; }
.rp-score { display: flex; align-items: center; gap: 32px; padding: 28px 32px; }
.rp-ring { --p: 0; --rc: #16a34a; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 150px; height: 150px; flex: 0 0 150px; border-radius: 50%; background: radial-gradient(closest-side,#fff 80%,transparent 81% 100%), conic-gradient(var(--rc) calc(var(--p) * 1%), #eef2f7 0); }
.rp-ring b { font-size: 34px; font-weight: 900; line-height: 1; }
.rp-ring small { margin-top: 4px; color: #64748b; font-size: 13px; }
.rp-score-main { flex: 1; min-width: 0; }
.rp-tag { display: inline-block; padding: 3px 10px; border-radius: 99px; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; }
.rp-tag.is-pass { background: #dcfce7; color: #15803d; }
.rp-tag.is-fail { background: #ffedd5; color: #c2410c; }
.rp-score h2 { margin: 8px 0 6px; font-size: 24px; font-weight: 850; }
.rp-score p { margin: 0 0 14px; color: #475569; font-size: 14px; line-height: 1.55; }
.rp-stats { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
.rp-stats > div { min-width: 92px; padding: 10px 14px; border: 1px solid #eef2f7; border-radius: 12px; background: #f8fafc; }
.rp-stats b { display: block; font-size: 20px; font-weight: 850; }
.rp-stats span { color: #64748b; font-size: 12px; }
.rp-stats .is-green { color: #16a34a; } .rp-stats .is-red { color: #dc2626; }
.rp-note { margin: 12px 0 0 !important; color: #94a3b8 !important; font-size: 12px !important; }
.rp-feedback { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding: 22px 26px; }
.rp-feedback h3, .rp-review h3 { margin: 0 0 6px; font-size: 15px; font-weight: 800; }
.rp-feedback p { margin: 0; color: #475569; font-size: 13.5px; line-height: 1.6; }
.rp-root section.rp-transcript { overflow: hidden; padding: 0; } /* theme reboot pads <section> */
.rp-transcript-head { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 16px 24px; border: 0; background: #fff; font-size: 15px; font-weight: 800; cursor: pointer; }
.rp-transcript-head span { display: inline-flex; align-items: center; gap: 10px; }
.rp-transcript-head svg { color: #2563eb; transition: transform .2s; }
.rp-transcript-head .is-flip { transform: rotate(180deg); }
.rp-transcript-body { padding: 4px 24px 20px; border-top: 1px solid #f1f5f9; }
.rp-transcript-body p { margin: 12px 0 0; color: #334155; font-size: 14.5px; line-height: 1.75; }
.rp-review { padding: 22px 26px; }
.rp-review-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.rp-seg { display: inline-flex; padding: 3px; border-radius: 10px; background: #f1f5f9; }
.rp-seg button { padding: 6px 12px; border: 0; border-radius: 8px; background: transparent; color: #64748b; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.rp-seg button.is-on { background: #fff; color: #0f172a; box-shadow: 0 1px 3px rgba(15,23,42,.08); }
.rp-review-row { display: flex; gap: 14px; padding: 14px 0; border-top: 1px solid #f1f5f9; }
.rp-review-no { display: grid; place-items: center; width: 28px; height: 28px; flex: 0 0 28px; border-radius: 8px; font-size: 12px; font-weight: 800; }
.rp-review-row.is-ok .rp-review-no { background: #dcfce7; color: #15803d; }
.rp-review-row.is-bad .rp-review-no { background: #fee2e2; color: #b91c1c; }
.rp-review-q { margin: 0 0 8px; font-size: 14.5px; font-weight: 650; }
.rp-review-a { display: flex; flex-wrap: wrap; gap: 8px; }
.rp-review-a span { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 8px; font-size: 13px; font-weight: 600; }
.rp-review-a .is-ok { background: #f0fdf4; color: #15803d; }
.rp-review-a .is-bad { background: #fef2f2; color: #b91c1c; }
.rp-review-x { margin: 8px 0 0; color: #64748b; font-size: 13px; line-height: 1.55; }

/* phone: everything stacks and the page scrolls */
@media (max-width: 760px) {
  .rp-top { flex-wrap: wrap; padding: 10px 14px; gap: 10px; }
  .rp-timer { order: 3; }
  .rp-body { padding: 14px 12px 40px; }
  .rp-steps { order: 4; width: 100%; }
  .rp-exam { grid-template-columns: 1fr; }
  .rp-root .rp-side { position: static; }
  .rp-grid { grid-template-columns: repeat(8, 1fr); }
  .rp-root .rp-quiz { padding: 20px; min-height: 0; }
  .rp-passage-body { padding: 18px; }
  .rp-hint { display: none; }
  .rp-score { flex-direction: column; text-align: center; }
  .rp-stats, .rp-row { justify-content: center; }
  .rp-feedback { grid-template-columns: 1fr; }
}
`

export default ReadingPlayer
