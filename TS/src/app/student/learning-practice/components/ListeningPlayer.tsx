import { useEffect, useMemo, useRef, useState } from 'react'
import {
  FaArrowLeft, FaArrowRight, FaPlay, FaPause, FaRedoAlt, FaCheckCircle, FaTimesCircle, FaHeadphones,
  FaSpinner, FaExclamationTriangle, FaTrophy, FaListUl, FaChevronDown, FaKeyboard, FaLock, FaBackward,
} from 'react-icons/fa'

/** A listening exam from the admin bank (summary shown in the exam list). */
export type ListeningExamSummary = {
  id: string
  title: string
  category: string
  level: string
  questionCount: number
  words: number
  minutes: number
  bestPercent: number | null
  lastPercent: number | null
  attempts: number
}

/** What to play: a bank exam, or a fresh AI-generated exercise (quick practice). */
export type ListeningSource = { kind: 'bank'; exam: ListeningExamSummary } | { kind: 'ai'; category: string }

type PlayQ = { q: string; options: string[]; answer?: number }
type Loaded = { title: string; category: string; audioUrl: string; questions: PlayQ[]; transcript?: string; promptId?: string }
type Outcome = {
  score: number
  correct: number
  total: number
  results: { chosen: number | null; answer: number; correct: boolean; explain: string }[]
  transcript: string
  best?: number
  attempts?: number
  feedback?: { summary?: string; recommendations?: string }
}

const PASS = 70
const LEVEL_LABEL: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }
const SPEEDS = [0.75, 1, 1.25]
const AI_CATEGORIES = ['Conversations', 'News', 'Interviews', 'Podcasts', 'Lectures', 'Stories', 'Business']
const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00')

type Props = {
  source: ListeningSource
  level: string
  token?: string
  baseURL: string
  /** Called when the student leaves; `changed` = an attempt was used (refresh lists/history). */
  onClose: (changed: boolean) => void
  /** Next exam to offer on the result screen. */
  nextExam?: ListeningExamSummary
  onOpenExam: (exam: ListeningExamSummary) => void
}

const ListeningPlayer = ({ source, level, token, baseURL, onClose, nextExam, onOpenExam }: Props) => {
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState<{ text: string; limit?: boolean } | null>(null)
  const [stage, setStage] = useState<'listen' | 'answer' | 'result'>('listen')
  const [heard, setHeard] = useState(false)          // questions unlock after one full listen
  const [answers, setAnswers] = useState<(number | null)[]>([])
  const [cur, setCur] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [used, setUsed] = useState(false)
  const [runKey, setRunKey] = useState(0)

  // ── load (uses one monthly attempt on the server) ──
  useEffect(() => {
    let cancelled = false
    setData(null); setError(null); setStage('listen'); setHeard(false); setOutcome(null); setCur(0); setSubmitError('')
    const headers = { Authorization: `Bearer ${token}` }
    const load = async () => {
      try {
        let res: Response
        if (source.kind === 'bank') {
          res = await fetch(`${baseURL}/learning/listening/exams/${source.exam.id}/start`, { method: 'POST', headers })
        } else {
          const category = source.category === 'Random' ? AI_CATEGORIES[Math.floor(Math.random() * AI_CATEGORIES.length)] : source.category
          const params = new URLSearchParams({ difficulty: level, level, category })
          res = await fetch(`${baseURL}/learning/listening/prompt?${params}`, { headers })
        }
        const body = await res.json().catch(() => ({}))
        if (cancelled) return
        if (res.status === 429) {
          setError({ limit: true, text: `You have used all ${body.monthlyLimit ?? ''} listening attempts for this month.` })
          return
        }
        if (!res.ok) throw new Error(body.message || body.error)
        setUsed(true)
        let loaded: Loaded
        if (source.kind === 'bank') {
          const e = body.exam
          loaded = { title: e.title, category: e.category, audioUrl: e.audioUrl, questions: e.questions }
        } else {
          // AI prompt: answers come as a letter ("A") or the option text.
          loaded = {
            title: `${body.category || 'Listening'} · Quick practice`,
            category: body.category || source.category,
            audioUrl: body.audioUrl,
            transcript: body.transcript,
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
        setData(loaded)
        setAnswers(loaded.questions.map(() => null))
      } catch {
        if (!cancelled) setError({ text: 'We could not load this exam. Check your connection and try again.' })
      }
    }
    load()
    return () => { cancelled = true }
  }, [source, level, token, baseURL, runKey])

  // ── audio ──
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [speed, setSpeed] = useState(1)
  const toggle = () => {
    const a = audioRef.current
    if (!a) return
    if (a.paused) a.play().catch(() => {}); else a.pause()
  }
  const seek = (sec: number) => { const a = audioRef.current; if (a) { a.currentTime = Math.max(0, Math.min(sec, a.duration || 0)) } }
  useEffect(() => { if (audioRef.current) audioRef.current.playbackRate = speed }, [speed, data])
  // Leaving the exam (or the result screen) stops the audio.
  useEffect(() => () => { audioRef.current?.pause() }, [])

  const questions = data?.questions ?? []
  const answered = answers.filter(a => a !== null).length
  const allAnswered = questions.length > 0 && answered === questions.length
  const q = questions[cur]

  /** Closes the audio for the rest of the exam and shows the questions. */
  const startAnswering = () => {
    const a = audioRef.current
    if (a) { a.pause(); a.currentTime = 0 }
    setPlaying(false)
    setStage('answer')
    window.scrollTo({ top: 0 })
  }

  const choose = (i: number) => setAnswers(prev => prev.map((v, k) => (k === cur ? i : v)))

  const submit = async () => {
    if (!data || !allAnswered) return
    setSubmitting(true)
    setSubmitError('')
    audioRef.current?.pause()
    try {
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      if (source.kind === 'bank') {
        const res = await fetch(`${baseURL}/learning/listening/exams/${source.exam.id}/submit`, { method: 'POST', headers, body: JSON.stringify({ answers }) })
        const body = await res.json()
        if (!res.ok || !body.success) throw new Error(body.message)
        setOutcome({ score: body.score, correct: body.correct, total: body.total, results: body.results, transcript: body.transcript, best: body.bestPercent, attempts: body.attempts })
      } else {
        const results = data.questions.map((qq, i) => ({ chosen: answers[i], answer: qq.answer ?? 0, correct: answers[i] === qq.answer, explain: '' }))
        const res = await fetch(`${baseURL}/learning/listening/submit`, {
          method: 'POST', headers,
          body: JSON.stringify({
            promptId: data.promptId,
            answers: Object.fromEntries(data.questions.map((qq, i) => [i, answers[i] === null ? '' : qq.options[answers[i]!]])),
            correctAnswers: Object.fromEntries(data.questions.map((qq, i) => [i, qq.options[qq.answer ?? 0]])),
          }),
        })
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        const correct = results.filter(r => r.correct).length
        setOutcome({ score: body.score ?? Math.round((correct / results.length) * 100), correct, total: results.length, results, transcript: data.transcript || '', feedback: body.feedback })
      }
      setStage('result')
      window.scrollTo({ top: 0 })
    } catch {
      setSubmitError('Your answers could not be submitted. Check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // Keyboard: Space play/pause · A–D choose · Enter next/submit.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return
      if (e.key === ' ' && stage === 'listen') { e.preventDefault(); toggle(); return }
      if (stage !== 'answer' || !q) return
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
  const category = data?.category ?? (source.kind === 'bank' ? source.exam.category : source.category)
  const pct = duration ? (time / duration) * 100 : 0
  const steps = [{ key: 'listen', label: 'Listen' }, { key: 'answer', label: 'Answer' }, { key: 'result', label: 'Result' }] as const
  const stepIdx = steps.findIndex(s => s.key === stage)

  return (
    <div className="lp-root" role="dialog" aria-label={`Listening exam: ${title}`}>
      <style>{CSS}</style>
      {/* ── top bar ── */}
      <header className="lp-top">
        <button type="button" className="lp-exit" onClick={() => onClose(used)}><FaArrowLeft size={11} /> Exams</button>
        <div className="lp-top-title">
          <span className="lp-top-ico"><FaHeadphones /></span>
          <div>
            <b>{title}</b>
            <small>{LEVEL_LABEL[level] ?? level} · {category}{questions.length ? ` · ${questions.length} questions` : ''}</small>
          </div>
        </div>
        <ol className="lp-steps">
          {steps.map((s, i) => (
            <li key={s.key} className={i < stepIdx ? 'is-done' : i === stepIdx ? 'is-cur' : ''}>
              <span>{i < stepIdx ? <FaCheckCircle size={11} /> : i + 1}</span>{s.label}
            </li>
          ))}
        </ol>
      </header>

      {/* not <main>: the app theme styles <main> globally */}
      <div className={`lp-body ${stage === 'answer' ? 'is-wide' : ''}`}>
        {error ? (
          <div className="lp-state">
            <span className={`lp-state-ico ${error.limit ? 'is-lock' : 'is-err'}`}>{error.limit ? <FaLock /> : <FaExclamationTriangle />}</span>
            <h2>{error.limit ? 'Monthly limit reached' : 'Something went wrong'}</h2>
            <p>{error.text}{error.limit ? ' New attempts open next month.' : ''}</p>
            <div className="lp-row">
              {!error.limit && <button type="button" className="lp-btn lp-btn-primary" onClick={() => setRunKey(k => k + 1)}><FaRedoAlt size={11} /> Try again</button>}
              <button type="button" className="lp-btn" onClick={() => onClose(used)}>Back to exams</button>
            </div>
          </div>
        ) : !data ? (
          <div className="lp-state">
            <span className="lp-state-ico"><FaSpinner className="lp-spin" /></span>
            <h2>{source.kind === 'ai' ? 'Creating a fresh exercise…' : 'Preparing your exam…'}</h2>
            <p>{source.kind === 'ai' ? 'The AI is writing and recording a new passage. This takes about 15 seconds.' : 'Loading the audio and questions.'}</p>
          </div>
        ) : stage === 'result' && outcome ? (
          <Result
            outcome={outcome} data={data} title={title}
            onRetake={source.kind === 'bank' ? () => setRunKey(k => k + 1) : undefined}
            onAnother={source.kind === 'ai' ? () => setRunKey(k => k + 1) : undefined}
            nextExam={nextExam} onOpenExam={onOpenExam} onClose={() => onClose(used)}
          />
        ) : (
          <>
            {stage === 'listen' ? (
              <>
                {/* ── audio player (listen stage only — no replay once the exam starts) ── */}
                <section className="lp-player">
                  <audio
                    ref={audioRef} src={data.audioUrl} preload="auto"
                    onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
                    onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
                    onLoadedMetadata={e => { setDuration(e.currentTarget.duration); e.currentTarget.playbackRate = speed }}
                    onEnded={() => { setPlaying(false); setHeard(true) }}
                  />
                  <button type="button" className="lp-play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
                    {playing ? <FaPause /> : <FaPlay style={{ marginLeft: 3 }} />}
                  </button>
                  <div className="lp-player-main">
                    <div className="lp-player-head">
                      <b>{playing ? 'Listening…' : heard ? 'Audio finished — you can listen again before you start' : time > 0 ? 'Paused' : 'Press play and listen carefully'}</b>
                      <span className={`lp-eq ${playing ? 'is-on' : ''}`} aria-hidden>{Array.from({ length: 5 }, (_, i) => <i key={i} />)}</span>
                    </div>
                    <div
                      className="lp-track"
                      onClick={e => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * (duration || 0)) }}
                    >
                      <i style={{ width: `${pct}%` }} />
                      <span style={{ left: `${pct}%` }} />
                    </div>
                    <div className="lp-player-foot">
                      <span>{fmt(time)} / {fmt(duration)}</span>
                      <div className="lp-player-tools">
                        <button type="button" onClick={() => seek(time - 5)} title="Back 5 seconds"><FaBackward size={10} /> 5s</button>
                        <div className="lp-speed" role="group" aria-label="Playback speed">
                          {SPEEDS.map(s => <button key={s} type="button" className={s === speed ? 'is-on' : ''} onClick={() => setSpeed(s)}>{s}x</button>)}
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="lp-card lp-listen">
                  <ul className="lp-tips">
                    <li><FaHeadphones /> Use earphones in a quiet place. You can pause, rewind 5 seconds and change the speed.</li>
                    <li><FaListUl /> Listen to the full audio to unlock the {questions.length} questions. Listen as many times as you need <b>before</b> you start.</li>
                    <li><FaLock /> Once you start answering, the audio is closed — it cannot be played again during the exam.</li>
                    <li><FaTrophy /> Score {PASS}% or more to pass. The transcript and explanations are shown after you submit.</li>
                  </ul>
                  <button type="button" className="lp-btn lp-btn-primary lp-btn-lg" disabled={!heard} onClick={startAnswering}>
                    {heard ? <>Start answering — audio will close <FaArrowRight size={11} /></> : <><FaLock size={11} /> Listen to the full audio to unlock the questions</>}
                  </button>
                </section>
              </>
            ) : q && (
              <div className="lp-exam">
                {/* ── side: question navigator ── */}
                <aside className="lp-card lp-side">
                  <div className="lp-side-title">Questions</div>
                  <div className="lp-side-progress">
                    <span><b>{answered}</b> / {questions.length} answered</span>
                    <div className="lp-bar"><i style={{ width: `${(answered / questions.length) * 100}%` }} /></div>
                  </div>
                  <div className="lp-grid">
                    {questions.map((_, i) => (
                      <button key={i} type="button" aria-label={`Question ${i + 1}`} aria-current={i === cur} onClick={() => setCur(i)}
                        className={`${i === cur ? 'is-cur' : ''} ${answers[i] !== null ? 'is-ans' : ''}`}>{i + 1}</button>
                    ))}
                  </div>
                  <ul className="lp-legend">
                    <li><i className="is-cur" /> Current</li>
                    <li><i className="is-ans" /> Answered</li>
                    <li><i /> Not answered</li>
                  </ul>
                  <div className="lp-side-note"><FaLock size={10} /> Audio closed for this exam</div>
                  <button type="button" className="lp-btn lp-btn-primary lp-side-submit" disabled={!allAnswered || submitting} onClick={submit}>
                    {submitting ? <FaSpinner className="lp-spin" /> : <FaCheckCircle size={12} />} {allAnswered ? 'Submit answers' : `${questions.length - answered} left to answer`}
                  </button>
                </aside>

                {/* ── body: question + options ── */}
                <section className="lp-card lp-quiz">
                  <div className="lp-quiz-top">
                    <span className="lp-qno">Question {cur + 1} <small>of {questions.length}</small></span>
                    <span className={`lp-state-tag ${answers[cur] !== null ? 'is-ans' : ''}`}>{answers[cur] !== null ? 'Answered' : 'Not answered'}</span>
                  </div>
                  <h2 className="lp-q">{q.q}</h2>
                  <div className="lp-options" role="radiogroup" aria-label={`Question ${cur + 1} options`}>
                    {q.options.map((opt, i) => (
                      <button key={i} type="button" role="radio" aria-checked={answers[cur] === i}
                        className={`lp-option ${answers[cur] === i ? 'is-on' : ''}`} onClick={() => choose(i)}>
                        <span className="lp-key">{String.fromCharCode(65 + i)}</span>
                        <span className="lp-opt-text">{opt}</span>
                        <span className="lp-radio" aria-hidden />
                      </button>
                    ))}
                  </div>
                  {submitError && <div className="lp-alert"><FaExclamationTriangle /> {submitError}</div>}
                  <div className="lp-nav">
                    <button type="button" className="lp-btn" disabled={cur === 0} onClick={() => setCur(c => c - 1)}><FaArrowLeft size={11} /> Previous</button>
                    <span className="lp-hint"><FaKeyboard /> <kbd>A</kbd>–<kbd>D</kbd> choose · <kbd>Enter</kbd> next</span>
                    {cur < questions.length - 1 ? (
                      <button type="button" className="lp-btn lp-btn-primary" onClick={() => setCur(c => c + 1)}>Next <FaArrowRight size={11} /></button>
                    ) : (
                      <button type="button" className="lp-btn lp-btn-primary" disabled={!allAnswered || submitting} onClick={submit}
                        title={allAnswered ? '' : 'Answer every question first'}>
                        {submitting ? <FaSpinner className="lp-spin" /> : <FaCheckCircle size={12} />} {allAnswered ? 'Submit answers' : `${questions.length - answered} unanswered`}
                      </button>
                    )}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

const Result = ({ outcome, data, title, onRetake, onAnother, nextExam, onOpenExam, onClose }: {
  outcome: Outcome
  data: Loaded
  title: string
  onRetake?: () => void
  onAnother?: () => void
  nextExam?: ListeningExamSummary
  onOpenExam: (e: ListeningExamSummary) => void
  onClose: () => void
}) => {
  const [onlyWrong, setOnlyWrong] = useState(false)
  const [showTranscript, setShowTranscript] = useState(false)
  const passed = outcome.score >= PASS
  const wrong = outcome.total - outcome.correct
  const transcript = outcome.transcript || data.transcript || ''
  const verdict = useMemo(() => (
    outcome.score >= 90 ? 'Excellent listening!' : passed ? 'Well done — you passed' : outcome.score >= 50 ? 'Almost there' : 'Keep practising'
  ), [outcome.score, passed])

  return (
    <div className="lp-result">
      <section className="lp-card lp-score">
        <div className="lp-ring" style={{ ['--p' as any]: outcome.score, ['--rc' as any]: passed ? '#16a34a' : '#ea580c' }}>
          <b>{outcome.score}%</b><small>{outcome.correct} / {outcome.total}</small>
        </div>
        <div className="lp-score-main">
          <span className={`lp-tag ${passed ? 'is-pass' : 'is-fail'}`}>{passed ? 'Passed' : `Below ${PASS}%`}</span>
          <h2>{verdict}</h2>
          <p>{passed
            ? <>You scored {outcome.score}% on <b>{title}</b>.{nextExam ? ' Move on to the next exam, or retake this one to improve.' : ''}</>
            : <>Read the transcript below while replaying the audio, check the explanations, then try again.</>}</p>
          <div className="lp-stats">
            <div><b className="is-green">{outcome.correct}</b><span>Correct</span></div>
            <div><b className="is-red">{wrong}</b><span>Incorrect</span></div>
            {outcome.best != null && <div><b>{outcome.best}%</b><span>Best score</span></div>}
            {outcome.attempts != null && <div><b>{outcome.attempts}</b><span>Attempt{outcome.attempts === 1 ? '' : 's'}</span></div>}
          </div>
          <div className="lp-row">
            {nextExam && passed && (
              <button type="button" className="lp-btn lp-btn-primary lp-btn-lg" onClick={() => onOpenExam(nextExam)}>Next exam: {nextExam.title} <FaArrowRight size={11} /></button>
            )}
            {onRetake && <button type="button" className={`lp-btn lp-btn-lg ${!passed || !nextExam ? 'lp-btn-primary' : ''}`} onClick={onRetake}><FaRedoAlt size={11} /> Retake exam</button>}
            {onAnother && <button type="button" className="lp-btn lp-btn-primary lp-btn-lg" onClick={onAnother}><FaRedoAlt size={11} /> Another exercise</button>}
            <button type="button" className="lp-btn lp-btn-lg" onClick={onClose}>All exams</button>
          </div>
          <p className="lp-note">Retakes and new exercises each use one monthly attempt.</p>
        </div>
      </section>

      {(outcome.feedback?.summary || outcome.feedback?.recommendations) && (
        <section className="lp-card lp-feedback">
          {outcome.feedback.summary && <div><h3>Summary</h3><p>{outcome.feedback.summary}</p></div>}
          {outcome.feedback.recommendations && <div><h3>How to improve</h3><p>{outcome.feedback.recommendations}</p></div>}
        </section>
      )}

      {transcript && (
        <section className="lp-card lp-transcript">
          <button type="button" className="lp-transcript-head" aria-expanded={showTranscript} onClick={() => setShowTranscript(s => !s)}>
            <span><FaListUl /> Transcript</span>
            <FaChevronDown className={showTranscript ? 'is-flip' : ''} />
          </button>
          {showTranscript && (
            <div className="lp-transcript-body">
              <audio controls src={data.audioUrl} />
              {transcript.split(/\n+/).map((para, i) => <p key={i}>{para}</p>)}
            </div>
          )}
        </section>
      )}

      <section className="lp-card lp-review">
        <div className="lp-review-head">
          <h3>Answer review</h3>
          <div className="lp-seg">
            <button type="button" className={!onlyWrong ? 'is-on' : ''} onClick={() => setOnlyWrong(false)}>All ({outcome.total})</button>
            <button type="button" className={onlyWrong ? 'is-on' : ''} disabled={!wrong} onClick={() => setOnlyWrong(true)}>Incorrect ({wrong})</button>
          </div>
        </div>
        {data.questions.map((qq, i) => {
          const r = outcome.results[i]
          if (!r || (onlyWrong && r.correct)) return null
          return (
            <div key={i} className={`lp-review-row ${r.correct ? 'is-ok' : 'is-bad'}`}>
              <span className="lp-review-no">{i + 1}</span>
              <div>
                <p className="lp-review-q">{qq.q}</p>
                <div className="lp-review-a">
                  {!r.correct && <span className="is-bad"><FaTimesCircle size={11} /> Your answer: {r.chosen === null ? 'Not answered' : qq.options[r.chosen]}</span>}
                  <span className="is-ok"><FaCheckCircle size={11} /> {r.correct ? 'Your answer' : 'Correct answer'}: {qq.options[r.answer]}</span>
                </div>
                {r.explain && <p className="lp-review-x">{r.explain}</p>}
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}

const CSS = `
.lp-root { position: fixed; inset: 0; z-index: 1065; display: flex; flex-direction: column; background: #f6f7fb !important; font-family: 'Inter','Segoe UI',sans-serif; color: #0f172a; }
/* Pin colours: the app's dark theme restyles headings, text and sections globally. */
.lp-root h1, .lp-root h2, .lp-root h3, .lp-root b { color: inherit; }
.lp-root .lp-card { color: #0f172a; }
.lp-root { color-scheme: light; } /* native audio controls stay light in dark theme */
.lp-root button { font-family: inherit; }
.lp-root .lp-transcript-head, .lp-root .lp-transcript-head span { color: #0f172a; }
.lp-top { display: flex; align-items: center; gap: 18px; padding: 12px 28px; background: #fff; border-bottom: 1px solid #e9edf3; box-shadow: 0 1px 0 rgba(15,23,42,.02); }
.lp-exit { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border: 1px solid #e2e8f0; border-radius: 10px; background: #fff; color: #334155; font-size: 13px; font-weight: 600; cursor: pointer; }
.lp-exit:hover { border-color: #ff6b00; color: #ff6b00; }
.lp-top-title { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; }
.lp-top-title > div { min-width: 0; }
.lp-top-title b { display: block; font-size: 15px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lp-top-title small { color: #64748b; font-size: 12px; }
.lp-top-ico { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 11px; background: #fff1e6; color: #ff6b00; }
.lp-steps { display: flex; gap: 6px; margin: 0; padding: 0; list-style: none; }
.lp-steps li { display: flex; align-items: center; gap: 7px; padding: 6px 12px 6px 6px; border-radius: 99px; background: #f1f5f9; color: #94a3b8; font-size: 12px; font-weight: 700; }
.lp-steps li span { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: #e2e8f0; color: #64748b; font-size: 11px; }
.lp-steps li.is-cur { background: #fff1e6; color: #ff6b00; }
.lp-steps li.is-cur span { background: #ff6b00; color: #fff; }
.lp-steps li.is-done { color: #16a34a; background: #f0fdf4; }
.lp-steps li.is-done span { background: #dcfce7; color: #16a34a; }
.lp-body { flex: 1; overflow-y: auto; padding: 28px 24px 48px; }
.lp-body { background: #f6f7fb; }
.lp-body > * { max-width: 900px; margin-left: auto; margin-right: auto; }
.lp-body.is-wide > * { max-width: 1180px; }

/* answer stage: navigator on the side, question in the body */
.lp-exam { display: grid; grid-template-columns: 270px minmax(0, 1fr); gap: 20px; align-items: start; }
.lp-root .lp-side { position: sticky; top: 0; padding: 20px; }
.lp-side-title { font-size: 15px; font-weight: 800; color: #0f172a; }
.lp-side-progress { margin: 10px 0 16px; color: #64748b; font-size: 12.5px; }
.lp-side-progress b { color: #0f172a; }
.lp-bar { height: 6px; margin-top: 6px; border-radius: 99px; background: #eef2f7; overflow: hidden; }
.lp-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg,#ff6b00,#ff9a3c); transition: width .2s; }
.lp-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.lp-grid button { aspect-ratio: 1; border: 1.5px solid #e2e8f0; border-radius: 10px; background: #fff; color: #475569; font-size: 13px; font-weight: 700; cursor: pointer; transition: all .12s; }
.lp-grid button:hover { border-color: #fdba74; }
.lp-grid button.is-ans { border-color: #86efac; background: #f0fdf4; color: #15803d; }
.lp-grid button.is-cur { border-color: #ff6b00; background: #ff6b00; color: #fff; box-shadow: 0 4px 12px rgba(255,107,0,.3); }
.lp-legend { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 16px 0 0; padding: 0; list-style: none; color: #64748b; font-size: 11.5px; }
.lp-legend li { display: inline-flex; align-items: center; gap: 6px; }
.lp-legend i { width: 12px; height: 12px; border: 1.5px solid #e2e8f0; border-radius: 4px; background: #fff; }
.lp-legend i.is-cur { border-color: #ff6b00; background: #ff6b00; }
.lp-legend i.is-ans { border-color: #86efac; background: #f0fdf4; }
.lp-side-note { display: flex; align-items: center; gap: 7px; margin: 16px 0 14px; padding: 9px 12px; border-radius: 10px; background: #f8fafc; color: #64748b; font-size: 12px; }
.lp-side-submit { width: 100%; }
.lp-card { background: #fff; border: 1px solid #e9edf3; border-radius: 18px; box-shadow: 0 6px 24px rgba(15,23,42,.04); }
.lp-muted { color: #94a3b8; }
.lp-row { display: flex; flex-wrap: wrap; gap: 10px; }
.lp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 18px; border: 1px solid #e2e8f0; border-radius: 11px; background: #fff; color: #334155; font-size: 13.5px; font-weight: 700; cursor: pointer; transition: all .15s; }
.lp-btn:hover:not(:disabled) { border-color: #ff6b00; color: #ff6b00; }
.lp-btn:disabled { opacity: .55; cursor: not-allowed; }
.lp-btn-primary { border-color: transparent; background: linear-gradient(90deg,#ff6b00,#ff9a3c); color: #fff; box-shadow: 0 6px 18px rgba(255,107,0,.25); }
.lp-btn-primary:hover:not(:disabled) { color: #fff; filter: brightness(1.05); }
.lp-btn-primary:disabled { background: #e2e8f0; color: #64748b; box-shadow: none; opacity: 1; }
.lp-btn-lg { padding: 13px 22px; font-size: 14.5px; }
.lp-spin { animation: lp-spin 1s linear infinite; }
@keyframes lp-spin { to { transform: rotate(360deg); } }

/* states */
.lp-state { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8vh; text-align: center; }
.lp-state h2 { margin: 6px 0 0; font-size: 22px; font-weight: 800; }
.lp-state p { max-width: 460px; margin: 0 0 8px; color: #64748b; font-size: 14px; }
.lp-state-ico { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 20px; background: #fff1e6; color: #ff6b00; font-size: 26px; }
.lp-state-ico.is-lock { background: #f1f5f9; color: #475569; }
.lp-state-ico.is-err { background: #fef2f2; color: #dc2626; }

/* player */
.lp-player { position: relative; display: flex; align-items: center; gap: 22px; padding: 26px 28px; border-radius: 22px; background: linear-gradient(120deg,#1f2937 0%,#111827 60%,#3b1d08 100%); color: #fff; box-shadow: 0 14px 40px rgba(17,24,39,.25); overflow: hidden; }
.lp-player::after { content: ""; position: absolute; right: -60px; top: -60px; width: 220px; height: 220px; border-radius: 50%; background: radial-gradient(circle,rgba(255,107,0,.35),transparent 70%); pointer-events: none; }
.lp-player.is-compact { position: sticky; top: -28px; z-index: 2; padding: 14px 20px; gap: 16px; border-radius: 16px; margin-bottom: 18px; }
.lp-play { display: grid; place-items: center; width: 74px; height: 74px; flex: 0 0 74px; border: 0; border-radius: 50%; background: linear-gradient(135deg,#ff6b00,#ff9a3c); color: #fff; font-size: 24px; cursor: pointer; box-shadow: 0 0 0 8px rgba(255,107,0,.18); transition: transform .15s; z-index: 1; }
.lp-play:hover { transform: scale(1.05); }
.is-compact .lp-play { width: 46px; height: 46px; flex-basis: 46px; font-size: 16px; box-shadow: 0 0 0 5px rgba(255,107,0,.18); }
.lp-player-main { flex: 1; min-width: 0; z-index: 1; }
.lp-player-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.lp-player-head b { font-size: 16px; font-weight: 700; }
.lp-eq { display: inline-flex; align-items: flex-end; gap: 3px; height: 22px; }
.lp-eq i { width: 4px; height: 6px; border-radius: 2px; background: #ff9a3c; opacity: .5; }
.lp-eq.is-on i { opacity: 1; animation: lp-eq .9s ease-in-out infinite; }
.lp-eq.is-on i:nth-child(2) { animation-delay: .15s } .lp-eq.is-on i:nth-child(3) { animation-delay: .3s } .lp-eq.is-on i:nth-child(4) { animation-delay: .45s } .lp-eq.is-on i:nth-child(5) { animation-delay: .6s }
@keyframes lp-eq { 0%,100% { height: 6px } 50% { height: 22px } }
.lp-track { position: relative; height: 8px; border-radius: 99px; background: rgba(255,255,255,.16); cursor: pointer; }
.lp-track i { position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: linear-gradient(90deg,#ff6b00,#ffb067); }
.lp-track span { position: absolute; top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; background: #fff; box-shadow: 0 2px 8px rgba(0,0,0,.35); }
.lp-player-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 10px; color: #cbd5e1; font-size: 12.5px; font-variant-numeric: tabular-nums; }
.lp-player-tools { display: flex; align-items: center; gap: 10px; }
.lp-player-tools > button, .lp-speed button { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border: 1px solid rgba(255,255,255,.18); border-radius: 8px; background: transparent; color: #e2e8f0; font-size: 12px; font-weight: 600; cursor: pointer; }
.lp-speed { display: inline-flex; gap: 4px; }
.lp-speed button.is-on { border-color: #ff9a3c; background: rgba(255,154,60,.18); color: #ffb067; }

/* listen stage */
.lp-listen { margin-top: 18px; padding: 24px 28px; }
.lp-tips { display: flex; flex-direction: column; gap: 14px; margin: 0 0 22px; padding: 0; list-style: none; }
.lp-tips li { display: flex; align-items: flex-start; gap: 12px; color: #475569; font-size: 14px; line-height: 1.5; }
.lp-tips svg { flex: 0 0 auto; margin-top: 3px; color: #ff6b00; }
.lp-listen .lp-btn-lg { width: 100%; }

/* quiz */
.lp-root .lp-quiz { padding: 28px 32px; min-height: 440px; display: flex; flex-direction: column; }
.lp-quiz-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.lp-qno { color: #ff6b00; font-size: 13px; font-weight: 800; letter-spacing: .03em; text-transform: uppercase; }
.lp-qno small { color: #94a3b8; font-size: 12px; font-weight: 700; }
.lp-state-tag { padding: 3px 10px; border-radius: 99px; background: #f1f5f9; color: #64748b; font-size: 11.5px; font-weight: 700; }
.lp-state-tag.is-ans { background: #dcfce7; color: #15803d; }
.lp-dots { display: flex; flex-wrap: wrap; gap: 6px; margin: 14px 0 22px; }
.lp-dots button { width: 32px; height: 32px; border: 1px solid #e2e8f0; border-radius: 9px; background: #fff; color: #64748b; font-size: 12px; font-weight: 700; cursor: pointer; }
.lp-dots button.is-ans { border-color: #fed7aa; background: #fff7ed; color: #c2410c; }
.lp-dots button.is-cur { border-color: #ff6b00; background: #ff6b00; color: #fff; }
.lp-root .lp-q { margin: 0 0 22px; color: #0f172a !important; font-size: 21px; font-weight: 750; line-height: 1.45; }
.lp-options { display: flex; flex-direction: column; gap: 10px; }
.lp-option { display: flex; align-items: center; gap: 14px; padding: 15px 18px; border: 1.5px solid #e2e8f0; border-radius: 13px; background: #fff; color: #1e293b; font-size: 15.5px; text-align: left; cursor: pointer; transition: all .12s; }
.lp-opt-text { flex: 1; }
.lp-radio { width: 20px; height: 20px; flex: 0 0 20px; border: 2px solid #cbd5e1; border-radius: 50%; }
.lp-option.is-on .lp-radio { border: 6px solid #ff6b00; }
.lp-option:hover { border-color: #fdba74; background: #fffaf5; }
.lp-option.is-on { border-color: #ff6b00; background: #fff4eb; box-shadow: 0 0 0 3px rgba(255,107,0,.12); }
.lp-key { display: grid; place-items: center; width: 30px; height: 30px; flex: 0 0 30px; border: 1.5px solid #cbd5e1; border-radius: 9px; color: #64748b; font-size: 13px; font-weight: 800; }
.lp-option.is-on .lp-key { border-color: #ff6b00; background: #ff6b00; color: #fff; }
.lp-nav { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: auto; padding-top: 22px; border-top: 1px solid #f1f5f9; }
.lp-options { margin-bottom: 24px; }
.lp-hint { display: inline-flex; align-items: center; gap: 6px; color: #94a3b8; font-size: 12px; }
.lp-hint kbd { padding: 1px 6px; border: 1px solid #e2e8f0; border-bottom-width: 2px; border-radius: 5px; background: #f8fafc; color: #475569; font-size: 11px; font-family: inherit; }
.lp-alert { display: flex; align-items: center; gap: 8px; margin-top: 16px; padding: 10px 14px; border-radius: 10px; background: #fef2f2; color: #b91c1c; font-size: 13px; }

/* result */
.lp-result { display: flex; flex-direction: column; gap: 18px; }
.lp-score { display: flex; align-items: center; gap: 32px; padding: 28px 32px; }
.lp-ring { --p: 0; --rc: #16a34a; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 150px; height: 150px; flex: 0 0 150px; border-radius: 50%; background: radial-gradient(closest-side,#fff 80%,transparent 81% 100%), conic-gradient(var(--rc) calc(var(--p) * 1%), #eef2f7 0); }
.lp-ring b { font-size: 34px; font-weight: 900; line-height: 1; }
.lp-ring small { margin-top: 4px; color: #64748b; font-size: 13px; }
.lp-score-main { flex: 1; min-width: 0; }
.lp-tag { display: inline-block; padding: 3px 10px; border-radius: 99px; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; }
.lp-tag.is-pass { background: #dcfce7; color: #15803d; }
.lp-tag.is-fail { background: #ffedd5; color: #c2410c; }
.lp-score h2 { margin: 8px 0 6px; font-size: 24px; font-weight: 850; }
.lp-score p { margin: 0 0 14px; color: #475569; font-size: 14px; line-height: 1.55; }
.lp-stats { display: flex; gap: 10px; margin-bottom: 18px; }
.lp-stats > div { min-width: 92px; padding: 10px 14px; border: 1px solid #eef2f7; border-radius: 12px; background: #f8fafc; }
.lp-stats b { display: block; font-size: 20px; font-weight: 850; }
.lp-stats span { color: #64748b; font-size: 12px; }
.lp-stats .is-green { color: #16a34a; } .lp-stats .is-red { color: #dc2626; }
.lp-note { margin: 12px 0 0 !important; color: #94a3b8 !important; font-size: 12px !important; }
.lp-feedback { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding: 22px 26px; }
.lp-feedback h3, .lp-review h3 { margin: 0 0 6px; font-size: 15px; font-weight: 800; }
.lp-feedback p { margin: 0; color: #475569; font-size: 13.5px; line-height: 1.6; }
.lp-root section.lp-transcript { overflow: hidden; padding: 0; } /* theme reboot pads <section> */
.lp-transcript-head { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 16px 24px; border: 0; background: #fff; font-size: 15px; font-weight: 800; cursor: pointer; }
.lp-transcript-head span { display: inline-flex; align-items: center; gap: 10px; }
.lp-transcript-head svg { color: #ff6b00; transition: transform .2s; }
.lp-transcript-head .is-flip { transform: rotate(180deg); }
.lp-transcript-body { padding: 0 24px 20px; border-top: 1px solid #f1f5f9; }
.lp-transcript-body audio { width: 100%; margin: 16px 0 8px; }
.lp-transcript-body p { margin: 10px 0 0; color: #334155; font-size: 14.5px; line-height: 1.75; }
.lp-review { padding: 22px 26px; }
.lp-review-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.lp-seg { display: inline-flex; padding: 3px; border-radius: 10px; background: #f1f5f9; }
.lp-seg button { padding: 6px 12px; border: 0; border-radius: 8px; background: transparent; color: #64748b; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.lp-seg button.is-on { background: #fff; color: #0f172a; box-shadow: 0 1px 3px rgba(15,23,42,.08); }
.lp-review-row { display: flex; gap: 14px; padding: 14px 0; border-top: 1px solid #f1f5f9; }
.lp-review-no { display: grid; place-items: center; width: 28px; height: 28px; flex: 0 0 28px; border-radius: 8px; font-size: 12px; font-weight: 800; }
.lp-review-row.is-ok .lp-review-no { background: #dcfce7; color: #15803d; }
.lp-review-row.is-bad .lp-review-no { background: #fee2e2; color: #b91c1c; }
.lp-review-q { margin: 0 0 8px; font-size: 14.5px; font-weight: 650; }
.lp-review-a { display: flex; flex-wrap: wrap; gap: 8px; }
.lp-review-a span { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 8px; font-size: 13px; font-weight: 600; }
.lp-review-a .is-ok { background: #f0fdf4; color: #15803d; }
.lp-review-a .is-bad { background: #fef2f2; color: #b91c1c; }
.lp-review-x { margin: 8px 0 0; color: #64748b; font-size: 13px; line-height: 1.55; }

@media (max-width: 760px) {
  .lp-top { flex-wrap: wrap; padding: 10px 14px; gap: 10px; }
  .lp-steps { order: 3; width: 100%; }
  .lp-body { padding: 16px 12px 40px; }
  .lp-player { padding: 18px; gap: 14px; }
  .lp-play { width: 56px; height: 56px; flex-basis: 56px; }
  .lp-hint { display: none; }
  .lp-exam { grid-template-columns: 1fr; }
  .lp-root .lp-side { position: static; }
  .lp-grid { grid-template-columns: repeat(8, 1fr); }
  .lp-root .lp-quiz { padding: 20px; min-height: 0; }
  .lp-score { flex-direction: column; text-align: center; }
  .lp-stats, .lp-row { justify-content: center; }
  .lp-feedback { grid-template-columns: 1fr; }
}
`

export default ListeningPlayer
