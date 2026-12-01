import React, { useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react'
import { Spinner } from 'react-bootstrap'
import {
  FaHeadphones, FaMicrophone, FaBookOpen, FaSpellCheck, FaPen, FaStop, FaRedo, FaPlay, FaCheck, FaUndo,
} from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import GazeScanOverlay from '@/app/student/self-interview/components/GazeScanOverlay'
import { useGazeDetection } from '@/app/student/self-interview/components/useGazeDetection'
import {
  SECTIONS, SKILL_GROUPS, SECTION_BY_KEY, SPOKEN_SECTION_KEYS,
  type EnglishSection, type SkillGroup,
} from '@/app/eklavadmin/final-assessment/components/EnglishRoundComponents/englishSections'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

// The English part of an exam, laid out like the Aptitude and Coding parts: one question at a
// time, the numbered question boxes and the camera on the right. Spoken answers are recorded,
// uploaded and transcribed as the student goes; everything is scored on submit
// (see the backend's englishExamGrader).

interface Question {
  _id: string
  section: EnglishSection
  question: string
  passage?: string
  optionA?: string; optionB?: string; optionC?: string; optionD?: string
  isFill?: boolean
  sentence?: string
  audioUrl?: string
  imageUrl?: string
  points?: string[]
  parts?: string[]          // jumbled — already shuffled by the server
  prompt?: string
  maxWords?: number
  timeLimit?: number
  marks: number
}

type Spoken = { audioUrl: string; transcript: string; recordedSeconds: number }

interface Props {
  examId: string
  duration: number
  onSubmit: () => void
  forceSubmitRef?: React.MutableRefObject<() => void>
  disarmProctor?: () => void
  armProctor?: () => void
}

const GROUP_ICON: Record<SkillGroup, React.ReactNode> = {
  listening: <FaHeadphones />, speaking: <FaMicrophone />, reading: <FaBookOpen />, grammar: <FaSpellCheck />, writing: <FaPen />,
}
const groupOf = (g: SkillGroup) => SKILL_GROUPS.find(x => x.key === g)!
const fmt = (s: number) => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0')}:${String(Math.max(0, s) % 60).padStart(2, '0')}`
const MAX_PLAYS = 2

export default function StudentEnglishRound({ examId, duration, onSubmit, forceSubmitRef, disarmProctor, armProctor }: Props) {
  const { user } = useAuthContext()
  const token = user?.token
  const draftKey = `english_draft_${user?.id}_${examId}`

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [questions, setQuestions] = useState<Question[]>([])
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [spoken, setSpoken] = useState<Record<string, Spoken>>({})
  // Listening: plays used and "listened once", per audio clip (kept while moving between questions)
  const [plays, setPlays] = useState<Record<string, number>>({})
  const [heard, setHeard] = useState<Record<string, boolean>>({})
  const [busyQid, setBusyQid] = useState<string | null>(null)   // recording / uploading
  const [timeLeft, setTimeLeft] = useState(duration)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [isTyping, setIsTyping] = useState(false)

  useInsertionEffect(() => {
    let el = document.getElementById('en-exam-styles') as HTMLStyleElement | null
    if (!el) { el = document.createElement('style'); el.id = 'en-exam-styles'; document.head.appendChild(el) }
    if (el.textContent !== EN_CSS) el.textContent = EN_CSS
  }, [])

  // Latest values for the submit (it can be called from the timer / proctor)
  const answersRef = useRef(answers); answersRef.current = answers
  const spokenRef = useRef(spoken); spokenRef.current = spoken
  const questionsRef = useRef(questions); questionsRef.current = questions
  const submittingRef = useRef(false)

  // ── Camera: shown on the right, recorded for review, face tracking in the background ──
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunks = useRef<Blob[]>([])
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null)
  const gaze = useGazeDetection(videoEl, !!cameraStream && !submitted, isTyping, { useExternalStream: true })
  const startCamera = async () => {
    // The permission prompt steals focus — don't count it as leaving the exam
    disarmProctor?.()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' }, audio: true })
      setCameraStream(stream)
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' })
      mediaRecorderRef.current = recorder
      recorder.ondataavailable = e => { if (e.data.size > 0) recordedChunks.current.push(e.data) }
      recorder.start(1000)
    } catch { /* camera denied — carry on */ }
    setTimeout(() => armProctor?.(), 500)
  }
  const cameraRef = useRef<MediaStream | null>(null); cameraRef.current = cameraStream
  const stopCamera = () => {
    if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop()
    cameraRef.current?.getTracks().forEach(t => t.stop())
  }
  useEffect(() => {
    if (videoEl && cameraStream) { videoEl.srcObject = cameraStream; videoEl.play().catch(() => { }) }
  }, [videoEl, cameraStream])

  // ── Load the paper + restore the draft ──
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/assessment/exam/${examId}/english-paper`, { headers: { Authorization: `Bearer ${token}` } })
        const data = await res.json()
        if (cancelled) return
        if (!data.success) throw new Error(data.message || 'Could not load the English questions')
        // Sections in their skill order (Listening → Speaking → Reading → Grammar → Writing)
        const order = SECTIONS.map(s => s.key)
        const qs: Question[] = (data.questions || []).slice().sort((a: Question, b: Question) => order.indexOf(a.section) - order.indexOf(b.section))
        setQuestions(qs)
        try {
          const saved = JSON.parse(localStorage.getItem(draftKey) || 'null')
          if (saved?.answers) setAnswers(saved.answers)
          if (saved?.spoken) setSpoken(saved.spoken)
          if (saved?.plays) setPlays(saved.plays)
          if (saved?.heard) setHeard(saved.heard)
          if (Number.isInteger(saved?.current)) setCurrent(Math.min(Math.max(0, saved.current), Math.max(0, qs.length - 1)))
          if (Number(saved?.timeLeft) > 0) setTimeLeft(Math.min(duration, Number(saved.timeLeft)))
        } catch { }
      } catch (e: any) {
        if (!cancelled) setLoadError(e.message || 'Could not load the English questions')
      }
      if (!cancelled) setLoading(false)
    }
    if (token) load()
    startCamera()
    return () => { cancelled = true; stopCamera() }
  }, [examId, token])

  // Auto-save (answers, recordings, listening plays, where they were, time left)
  useEffect(() => {
    if (loading || submitted) return
    try { localStorage.setItem(draftKey, JSON.stringify({ answers, spoken, plays, heard, current, timeLeft })) } catch { }
  }, [answers, spoken, plays, heard, current, timeLeft, loading, submitted])

  // ── Timer ──
  useEffect(() => {
    if (loading || submitted) return
    const t = setInterval(() => setTimeLeft(s => s - 1), 1000)
    return () => clearInterval(t)
  }, [loading, submitted])
  useEffect(() => { if (!loading && timeLeft <= 0) doSubmit() }, [timeLeft, loading])

  // ── Submit ──
  const doSubmit = async () => {
    if (submittingRef.current || submitted) return
    submittingRef.current = true
    setSubmitting(true)
    setConfirmOpen(false)
    stopCamera()

    let sessionMediaUrl = ''
    if (recordedChunks.current.length > 0) {
      try {
        const blob = new Blob(recordedChunks.current, { type: 'video/webm' })
        const presign = await fetch(`${API_BASE}/api/assessment/presign/session`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ fileName: `english_${Date.now()}.webm`, fileType: 'video/webm' }),
        }).then(r => r.json())
        if (presign?.uploadUrl && presign?.fileUrl) {
          await fetch(presign.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'video/webm' }, body: blob })
          sessionMediaUrl = presign.fileUrl
        }
      } catch { /* the answers matter more than the video */ }
    }

    const payload = questionsRef.current.map(q => ({
      qid: q._id,
      section: q.section,
      answer: answersRef.current[q._id] || '',
      transcript: spokenRef.current[q._id]?.transcript || '',
      audioUrl: spokenRef.current[q._id]?.audioUrl || '',
      recordedSeconds: spokenRef.current[q._id]?.recordedSeconds || 0,
    }))
    try {
      await fetch(`${API_BASE}/api/assessment/complete-round`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          examId, roundType: 'english', answers: payload, sessionMediaUrl,
          eyeViolationCount: gaze.violationCount, headViolationCount: gaze.headViolationCount,
          maskViolationCount: gaze.maskViolationCount, noFaceViolationCount: gaze.noFaceViolationCount,
        }),
      })
      try { localStorage.removeItem(draftKey) } catch { }
    } catch { /* the page handles a failed submit */ }
    setSubmitted(true)
    setSubmitting(false)
    submittingRef.current = false
    setTimeout(() => onSubmit(), 1200)
  }
  if (forceSubmitRef) forceSubmitRef.current = doSubmit

  // ── Derived ──
  const isAnswered = (q: Question) =>
    SPOKEN_SECTION_KEYS.includes(q.section) ? !!spoken[q._id]?.audioUrl
      // Jumbled: only once every part is placed
      : q.section === 'jumbled_sentence' ? (answers[q._id] || '').split(' | ').filter(Boolean).length === (q.parts || []).length && (q.parts || []).length > 0
      : !!(answers[q._id] || '').trim()
  const sectionsUsed = useMemo(() => SECTIONS.filter(s => questions.some(q => q.section === s.key)), [questions])
  const answeredCount = questions.filter(isAnswered).length
  const setAnswer = (qid: string, v: string) => setAnswers(a => ({ ...a, [qid]: v }))
  const go = (i: number) => { if (!busyQid) setCurrent(Math.max(0, Math.min(questions.length - 1, i))) }

  if (loading) return <div className="en-full"><Spinner animation="border" style={{ color: '#ff7a1a' }} /> Loading the English part…</div>
  if (submitted) return <div className="en-full"><div className="en-done"><FaCheck /></div><b>English part submitted</b><span>Returning to your exam…</span></div>

  const q = questions[current]
  const info = q ? SECTION_BY_KEY[q.section] : null
  const grp = info ? groupOf(info.group) : null
  // Position of this question inside its section (e.g. "Question 2 of 3" in Read Aloud)
  const inSection = q ? questions.filter(x => x.section === q.section) : []
  const posInSection = q ? inSection.findIndex(x => x._id === q._id) + 1 : 0
  const isLast = current === questions.length - 1
  const tone = timeLeft <= 60 ? 'danger' : timeLeft <= 300 ? 'warn' : 'ok'

  return (
    <div className="en">
      {/* ── Top bar ── */}
      <div className="en-top">
        <div className="en-top-left">
          <span className="en-brand">English Assessment</span>
          {info && <>
            <span className="en-sep" />
            <span className="en-chip-sec" style={{ ['--g' as any]: grp?.color }}>{GROUP_ICON[info.group]} {info.label}</span>
          </>}
          <span className="en-sep" />
          <span className="en-count">Question <b>{current + 1}</b> of {questions.length}</span>
        </div>
        <div className="en-top-right">
          <div className={'en-timer ' + tone} role="timer">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
            {fmt(timeLeft)}
          </div>
          <button className="en-btn danger" onClick={() => setConfirmOpen(true)} disabled={submitting || !!busyQid}>
            {submitting ? <Spinner size="sm" animation="border" /> : 'Submit'}
          </button>
        </div>
      </div>

      <div className="en-body">
        {/* ── Question ── */}
        <div className="en-mainwrap">
          <main className="en-main">
            {loadError ? (
              <div className="en-empty">{loadError}</div>
            ) : !q || !info ? (
              <div className="en-empty">This exam has no English questions yet.</div>
            ) : (
              <div className="en-content" style={{ ['--g' as any]: grp?.color }}>
                <div className="en-sec-head">
                  <span className="en-sec-skill">{GROUP_ICON[info.group]} {grp?.label === info.label ? info.label : `${grp?.label} · ${info.label}`}</span>
                  <p>{STUDENT_HINT[info.key]}</p>
                </div>
                <QuestionView
                  key={q._id} q={q} n={current + 1} sectionPos={`${posInSection} of ${inSection.length}`}
                  answers={answers} spoken={spoken} busyQid={busyQid} token={token}
                  plays={plays} heard={heard}
                  onPlay={url => setPlays(p => ({ ...p, [url]: (p[url] || 0) + 1 }))}
                  onHeard={url => setHeard(h => ({ ...h, [url]: true }))}
                  onAnswer={setAnswer} onSpoken={(qid, s) => setSpoken(p => ({ ...p, [qid]: s }))}
                  setBusy={setBusyQid} setTyping={setIsTyping} disarmProctor={disarmProctor} armProctor={armProctor}
                />
              </div>
            )}
          </main>

          {/* ── Footer ── */}
          <div className="en-foot">
            <button className="en-btn ghost" disabled={current === 0 || !!busyQid} onClick={() => go(current - 1)}>← Previous</button>
            {isLast
              ? <button className="en-btn primary" disabled={!!busyQid || submitting} onClick={() => setConfirmOpen(true)}>Finish & Submit</button>
              : <button className="en-btn primary" disabled={!!busyQid} onClick={() => go(current + 1)}>Save & Next →</button>}
          </div>
        </div>

        {/* ── Right: question boxes + camera (same as the Aptitude / Coding parts) ── */}
        <aside className="en-side">
          <div className="en-panel">
            <div className="en-panel-title">Questions</div>
            {sectionsUsed.map(s => {
              const items = questions.map((x, i) => ({ x, i })).filter(({ x }) => x.section === s.key)
              const done = items.filter(({ x }) => isAnswered(x)).length
              const g = groupOf(s.group)
              const here = q?.section === s.key
              return (
                <div key={s.key} className={'en-psec' + (here ? ' is-current' : '')} style={{ ['--g' as any]: g.color }}>
                  <div className="en-psec-head">
                    <span className="en-psec-ic">{GROUP_ICON[s.group]}</span>
                    {s.label}
                    <small>{done}/{items.length}</small>
                  </div>
                  <div className="en-grid">
                    {items.map(({ x, i }) => (
                      <button key={x._id} className={'en-cell' + (i === current ? ' current' : isAnswered(x) ? ' done' : '')}
                        onClick={() => go(i)} disabled={!!busyQid && i !== current} aria-label={`Question ${i + 1}${isAnswered(x) ? ', answered' : ''}`}>
                        {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
            <div className="en-legend">
              <span><i className="done" /> Answered · {answeredCount}</span>
              <span><i /> Not answered · {questions.length - answeredCount}</span>
              <span><i className="current" /> Current</span>
            </div>
          </div>

          {/* Camera preview only — proctoring is tallied in the background, nothing flashes */}
          <div className="en-cam">
            <div className="en-cam-head"><span><span className={'en-rec' + (cameraStream ? ' on' : '')} /> {cameraStream ? 'Recording' : 'Camera off'}</span></div>
            {cameraStream ? (
              <div className="en-cam-video">
                <video ref={setVideoEl} autoPlay muted playsInline />
                {gaze.isReady && (
                  <GazeScanOverlay
                    landmarks={gaze.landmarks} faceDetected={gaze.faceDetected} direction={gaze.direction}
                    isLookingAway={gaze.isLookingAway} violationCount={gaze.violationCount} lookAwaySeconds={gaze.lookAwaySeconds}
                    headDirection={gaze.headDirection} isHeadTurned={gaze.isHeadTurned}
                    headViolationCount={gaze.headViolationCount} headAwaySeconds={gaze.headAwaySeconds}
                    widen={1} calm
                  />
                )}
              </div>
            ) : (
              <div className="en-cam-empty">Camera not started</div>
            )}
          </div>
        </aside>
      </div>

      {confirmOpen && (
        <div className="en-modal" role="dialog" aria-modal="true">
          <div className="en-modal-card">
            <h3>Submit the English part?</h3>
            <p>You've answered <b>{answeredCount}</b> of {questions.length} questions.{answeredCount < questions.length && <> Unanswered questions score 0.</>}</p>
            <p className="en-muted">Spoken and written answers are scored when you submit — this can take a few seconds.</p>
            <div className="en-modal-actions">
              <button className="en-btn ghost" onClick={() => setConfirmOpen(false)}>Keep working</button>
              <button className="en-btn danger" onClick={doSubmit}>Submit</button>
            </div>
          </div>
        </div>
      )}
      {submitting && <div className="en-modal"><div className="en-modal-card center"><Spinner animation="border" style={{ color: '#ff7a1a' }} /><p>Submitting and scoring your answers…</p></div></div>}
    </div>
  )
}

const STUDENT_HINT: Record<EnglishSection, string> = {
  listen_repeat: 'Play the audio (up to two times), then record yourself repeating it exactly.',
  listening_passage: 'Play the passage (up to two times). The question appears once you have listened to it.',
  read_aloud: 'Read the sentence aloud — clearly, at a natural pace.',
  speaking_topic: 'Speak on the topic. Recording stops by itself when the time is up.',
  story_telling: 'Look at the picture and the points, then tell a story aloud before the time runs out.',
  reading_comprehension: 'Read the passage and answer the question.',
  jumbled_sentence: 'Click the parts in the right order to build the sentence. Click a placed part to remove it.',
  grammar: 'Choose the correct option, or type the missing word.',
  verbal_ability: 'Choose the correct option.',
  sentence_correction: 'Choose the grammatically correct option.',
  error_detection: 'Choose the part of the sentence that has the error.',
  para_jumbles: 'Choose the correct order.',
  email_writing: 'Write the email for the scenario. Mind the word limit.',
  essay_writing: 'Write the essay on the topic. Mind the word limit.',
}

// ── The current question ──────────────────────────────────────────────────────
type ViewProps = {
  q: Question; n: number; sectionPos: string
  answers: Record<string, string>; spoken: Record<string, Spoken>; busyQid: string | null; token?: string
  plays: Record<string, number>; heard: Record<string, boolean>
  onPlay: (url: string) => void; onHeard: (url: string) => void
  onAnswer: (qid: string, v: string) => void; onSpoken: (qid: string, s: Spoken) => void
  setBusy: (qid: string | null) => void; setTyping: (v: boolean) => void
  disarmProctor?: () => void; armProctor?: () => void
}
function QuestionView(p: ViewProps) {
  const { q, answers } = p
  const value = answers[q._id] || ''
  const set = (v: string) => p.onAnswer(q._id, v)

  if (SPOKEN_SECTION_KEYS.includes(q.section)) return <SpokenCard {...p} />
  if (q.section === 'listening_passage') {
    const url = q.audioUrl || ''
    return (
      <>
        <div className="en-passage">
          <span>Passage</span>
          <LimitedAudio src={url} used={p.plays[url] || 0} onPlay={() => p.onPlay(url)} onEnded={() => p.onHeard(url)} />
        </div>
        {p.heard[url] ? <McqCard q={q} n={p.n} pos={p.sectionPos} value={value} onPick={set} />
          : <div className="en-locked">The question appears after you've listened to the passage once.</div>}
      </>
    )
  }
  if (q.section === 'reading_comprehension') {
    return (
      <>
        <div className="en-passage"><span>Passage</span><p>{q.passage}</p></div>
        <McqCard q={q} n={p.n} pos={p.sectionPos} value={value} onPick={set} />
      </>
    )
  }
  if (q.section === 'jumbled_sentence') return <JumbledCard q={q} n={p.n} pos={p.sectionPos} value={value} onChange={set} />
  if (q.section === 'email_writing' || q.section === 'essay_writing') return <WritingCard q={q} n={p.n} pos={p.sectionPos} value={value} onChange={set} setTyping={p.setTyping} />
  if (q.isFill) return <FillCard q={q} n={p.n} pos={p.sectionPos} value={value} onChange={set} setTyping={p.setTyping} />
  return <McqCard q={q} n={p.n} pos={p.sectionPos} value={value} onPick={set} />
}

function CardHead({ n, pos, title, strong, marks }: { n: number; pos: string; title: string; strong?: boolean; marks: number }) {
  return (
    <div className="en-card-head">
      <span className="en-qno">Q{n}</span>
      <span className={'en-card-title' + (strong ? ' strong' : '')}>{title}</span>
      <span className="en-card-tags"><span className="en-pos">{pos}</span><span className="en-marks">{marks} mark{marks === 1 ? '' : 's'}</span></span>
    </div>
  )
}

// Audio the student may play at most MAX_PLAYS times (the count lives in the parent)
function LimitedAudio({ src, used, onPlay, onEnded }: { src: string; used: number; onPlay: () => void; onEnded?: () => void }) {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const left = MAX_PLAYS - used
  const play = () => {
    const a = ref.current
    if (!a || playing || left <= 0) return
    a.currentTime = 0
    a.play().then(() => { setPlaying(true); onPlay() }).catch(() => { })
  }
  return (
    <div className="en-audio">
      <audio ref={ref} src={src} preload="auto"
        onTimeUpdate={e => { const a = e.currentTarget; setPos(a.duration ? a.currentTime / a.duration : 0) }}
        onEnded={() => { setPlaying(false); setPos(1); onEnded?.() }} />
      <button type="button" className="en-audio-btn" onClick={play} disabled={playing || left <= 0} aria-label="Play audio">
        {playing ? <span className="en-eq"><i /><i /><i /></span> : <FaPlay />}
      </button>
      <div className="en-audio-bar"><div style={{ width: `${Math.round(pos * 100)}%` }} /></div>
      <span className="en-audio-left">{playing ? 'Playing…' : left > 0 ? `${left} play${left === 1 ? '' : 's'} left` : 'No plays left'}</span>
    </div>
  )
}

// ── Spoken answer: Read Aloud / Listen & Repeat / Speaking Topic / Story Telling ──
function SpokenCard({ q, n, sectionPos, spoken, busyQid, token, plays, onPlay, onSpoken, setBusy, disarmProctor, armProctor }: ViewProps) {
  const limit = q.timeLimit || 60
  const saved = spoken[q._id]
  const [state, setState] = useState<'idle' | 'recording' | 'uploading'>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const recRef = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const startedAt = useRef(0)
  const otherBusy = !!busyQid && busyQid !== q._id

  useEffect(() => () => { streamRef.current?.getTracks().forEach(t => t.stop()) }, [])
  // Count up while recording; stop on its own at the time limit
  useEffect(() => {
    if (state !== 'recording') return
    const t = setInterval(() => {
      const s = Math.floor((Date.now() - startedAt.current) / 1000)
      setElapsed(s)
      if (s >= limit) stop()
    }, 250)
    return () => clearInterval(t)
  }, [state])

  const start = async () => {
    setError('')
    disarmProctor?.()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const rec = new MediaRecorder(stream)
      chunks.current = []
      rec.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data) }
      rec.onstop = upload
      recRef.current = rec
      rec.start()
      startedAt.current = Date.now()
      setElapsed(0)
      setState('recording')
      setBusy(q._id)
    } catch {
      setError('Microphone not available — allow microphone access and try again.')
    }
    setTimeout(() => armProctor?.(), 600)
  }
  const stop = () => {
    if (recRef.current?.state === 'recording') recRef.current.stop()
    streamRef.current?.getTracks().forEach(t => t.stop())
  }
  const upload = async () => {
    setState('uploading')
    const seconds = Math.min(limit, Math.round((Date.now() - startedAt.current) / 1000))
    try {
      const fd = new FormData()
      fd.append('audio', new Blob(chunks.current, { type: 'audio/webm' }), 'answer.webm')
      const res = await fetch(`${API_BASE}/api/assessment/english/answer-audio`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd })
      const data = await res.json()
      if (!data.success) throw new Error(data.message || 'Upload failed')
      onSpoken(q._id, { audioUrl: data.audioUrl, transcript: data.transcript || '', recordedSeconds: seconds })
    } catch (e: any) {
      setError(`Your recording couldn't be saved (${e.message || 'network error'}). Please record again.`)
    }
    setState('idle')
    setBusy(null)
  }

  return (
    <div className={'en-card' + (saved ? ' done' : '')}>
      <CardHead n={n} pos={sectionPos} title={q.question} marks={q.marks} />

      {/* What to say */}
      {q.section === 'read_aloud' && <div className="en-say"><span>Sentence to read</span><p>{q.sentence}</p></div>}
      {q.section === 'speaking_topic' && <div className="en-say"><span>Topic</span><p>{q.prompt}</p></div>}
      {q.section === 'listen_repeat' && q.audioUrl && (
        <div className="en-say"><span>Listen</span><LimitedAudio src={q.audioUrl} used={plays[q.audioUrl] || 0} onPlay={() => onPlay(q.audioUrl!)} /></div>
      )}
      {q.section === 'story_telling' && (
        <div className="en-story">
          {q.imageUrl && <img src={q.imageUrl} alt="Story prompt" />}
          <div>
            {q.prompt && <h4>{q.prompt}</h4>}
            {(q.points || []).length > 0 && <>
              <span className="en-story-label">Points to include · you may add your own ideas</span>
              <ul>{q.points!.map((pt, i) => <li key={i}>{pt}</li>)}</ul>
            </>}
          </div>
        </div>
      )}

      {/* Recorder */}
      <div className={'en-rec-box' + (state === 'recording' ? ' live' : '')}>
        <div className="en-rec-row">
          {state === 'recording' ? (
            <button type="button" className="en-mic stop" onClick={stop} aria-label="Stop recording"><FaStop /></button>
          ) : (
            <button type="button" className="en-mic" onClick={start} disabled={state === 'uploading' || otherBusy} aria-label={saved ? 'Record again' : 'Start recording'}>
              {state === 'uploading' ? <Spinner size="sm" animation="border" /> : saved ? <FaRedo /> : <FaMicrophone />}
            </button>
          )}
          <div className="en-rec-main">
            <div className="en-rec-text">
              {state === 'recording' ? <><b className="live">● Recording</b> — click stop when you're done</>
                : state === 'uploading' ? <b>Saving your answer…</b>
                : saved ? <><b className="ok"><FaCheck /> Answer saved</b> · click the button to record again</>
                : otherBusy ? 'Finish the recording that is in progress first.'
                : <>Click the mic to start recording</>}
            </div>
            <div className="en-rec-track">
              <div className="en-rec-fill" style={{ width: `${Math.min(100, ((state === 'recording' ? elapsed : saved?.recordedSeconds || 0) / limit) * 100)}%` }} />
            </div>
          </div>
          <div className="en-rec-time">{fmt(state === 'recording' ? elapsed : saved?.recordedSeconds || 0)}<small> / {fmt(limit)}</small></div>
        </div>
        {state === 'recording' && <div className="en-rec-wave">{Array.from({ length: 36 }).map((_, i) => <i key={i} style={{ animationDelay: `${(i % 9) * 0.08}s` }} />)}</div>}
        {error && <div className="en-err">{error}</div>}
        {saved && state === 'idle' && (
          <div className="en-heard">
            <audio src={saved.audioUrl} controls />
            <div><span>What we heard</span><p>{saved.transcript || <i>No speech detected — try recording again, closer to the microphone.</i>}</p></div>
          </div>
        )}
      </div>
    </div>
  )
}

function McqCard({ q, n, pos, value, onPick }: { q: Question; n: number; pos: string; value: string; onPick: (v: string) => void }) {
  const opts = (['A', 'B', 'C', 'D'] as const).filter(k => (q as any)[`option${k}`])
  return (
    <div className={'en-card' + (value ? ' done' : '')}>
      <CardHead n={n} pos={pos} title={q.question} strong marks={q.marks} />
      <div className="en-opts">
        {opts.map(k => (
          <button key={k} type="button" className={'en-opt' + (value === k ? ' on' : '')} onClick={() => onPick(k)}>
            <span className="en-opt-key">{k}</span><span className="en-opt-text">{(q as any)[`option${k}`]}</span>
            <span className="en-opt-radio" />
          </button>
        ))}
      </div>
    </div>
  )
}

function FillCard({ q, n, pos, value, onChange, setTyping }: { q: Question; n: number; pos: string; value: string; onChange: (v: string) => void; setTyping: (v: boolean) => void }) {
  return (
    <div className={'en-card' + (value.trim() ? ' done' : '')}>
      <CardHead n={n} pos={pos} title={q.question} strong marks={q.marks} />
      <input className="en-input" value={value} onChange={e => onChange(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} placeholder="Type your answer" />
    </div>
  )
}

// Answer stored as the chosen parts joined by " | "
function JumbledCard({ q, n, pos, value, onChange }: { q: Question; n: number; pos: string; value: string; onChange: (v: string) => void }) {
  const parts = q.parts || []
  const chosen = value ? value.split(' | ').map(s => s.trim()).filter(Boolean) : []
  const used: number[] = []
  chosen.forEach(c => { const i = parts.findIndex((p, j) => p === c && !used.includes(j)); if (i >= 0) used.push(i) })
  const add = (i: number) => onChange([...chosen, parts[i]].join(' | '))
  const removeAt = (k: number) => onChange(chosen.filter((_, j) => j !== k).join(' | '))
  return (
    <div className={'en-card' + (chosen.length === parts.length && parts.length ? ' done' : '')}>
      <CardHead n={n} pos={pos} title={q.question} marks={q.marks} />
      <span className="en-small-label">Word bank</span>
      <div className="en-bank">
        {parts.map((p, i) => used.includes(i) ? null : <button key={i} type="button" className="en-chip" onClick={() => add(i)}>{p}</button>)}
        {used.length === parts.length && <span className="en-muted">All parts placed.</span>}
      </div>
      <span className="en-small-label">Your sentence</span>
      <div className="en-answer">
        {chosen.length === 0 ? <span className="en-muted">Click the parts above in the right order.</span>
          : chosen.map((c, k) => <button key={k} type="button" className="en-chip placed" onClick={() => removeAt(k)} title="Remove">{c}</button>)}
      </div>
      {chosen.length > 0 && <button type="button" className="en-link" onClick={() => onChange('')}><FaUndo /> Clear</button>}
    </div>
  )
}

function WritingCard({ q, n, pos, value, onChange, setTyping }: { q: Question; n: number; pos: string; value: string; onChange: (v: string) => void; setTyping: (v: boolean) => void }) {
  const words = value.trim() ? value.trim().split(/\s+/).length : 0
  const max = q.maxWords || 300
  return (
    <div className={'en-card' + (value.trim() ? ' done' : '')}>
      <CardHead n={n} pos={pos} title={q.question} strong marks={q.marks} />
      {q.prompt && <div className="en-say soft"><span>{q.section === 'email_writing' ? 'Scenario' : 'Instructions'}</span><p>{q.prompt}</p></div>}
      <textarea className="en-input" rows={11} value={value} onChange={e => onChange(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} placeholder="Write your answer here…" />
      <div className={'en-words' + (words > max ? ' over' : '')}>{words} / {max} words</div>
    </div>
  )
}

const EN_CSS = `
  .en { --bg: #0b0d10; --panel: #13161b; --panel2: #191d23; --line: #262b33; --text: #e9ecf1; --muted: #8b93a1; --accent: #ff7a1a;
    position: fixed; inset: 0; display: flex; flex-direction: column; background: var(--bg); color: var(--text); font-family: inherit; }
  .en, .en * { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.16) transparent; }
  .en *::-webkit-scrollbar { width: 8px; height: 8px; } .en *::-webkit-scrollbar-thumb { background: rgba(255,255,255,.14); border-radius: 8px; }
  .en-full { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; background: #0b0d10; color: #e9ecf1; }
  .en-full span { color: #8b93a1; font-size: 14px; }
  .en-done { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; background: rgba(34,197,94,.15); color: #4ade80; font-size: 26px; }

  /* Top bar (same as the Aptitude part) */
  .en-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; height: 64px; padding: 0 24px; border-bottom: 1px solid var(--line); background: var(--panel); flex-shrink: 0; }
  .en-top-left, .en-top-right { display: flex; align-items: center; gap: 14px; min-width: 0; }
  .en-brand { font-size: 16px; font-weight: 800; white-space: nowrap; }
  .en-sep { width: 1px; height: 22px; background: var(--line); }
  .en-chip-sec { display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--g) 55%, transparent); background: color-mix(in srgb, var(--g) 12%, transparent); color: #fff; font-size: 13px; font-weight: 700; white-space: nowrap; }
  .en-chip-sec svg { color: var(--g); }
  .en-count { color: var(--muted); font-size: 15px; white-space: nowrap; } .en-count b { color: var(--text); }
  .en-timer { display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .en-timer.warn { color: #fbbf24; border-color: rgba(251,191,36,.4); } .en-timer.danger { color: #f87171; border-color: rgba(248,113,113,.5); }

  .en-body { flex: 1; min-height: 0; display: flex; }
  .en-mainwrap { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .en-main { flex: 1; min-height: 0; overflow-y: auto; }
  .en-content { max-width: 1040px; margin: 0 auto; padding: 26px 40px 32px; }
  .en-empty { padding: 80px 20px; text-align: center; color: var(--muted); }
  .en-sec-head { margin-bottom: 16px; }
  .en-sec-skill { display: inline-flex; align-items: center; gap: 7px; color: var(--g); font-size: 12px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; }
  .en-sec-head p { margin: 6px 0 0; color: var(--muted); font-size: 14px; }

  .en-card { padding: 22px 24px; border: 1px solid var(--line); border-radius: 16px; background: var(--panel); }
  .en-card.done { border-color: rgba(34,197,94,.35); }
  .en-card-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 18px; }
  .en-qno { flex-shrink: 0; padding: 4px 10px; border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 12.5px; font-weight: 800; }
  .en-card-title { flex: 1; color: #cfd5de; font-size: 15px; line-height: 1.6; padding-top: 2px; }
  .en-card-title.strong { color: #fff; font-size: 18px; font-weight: 650; }
  .en-card-tags { display: flex; gap: 6px; flex-shrink: 0; }
  .en-pos { padding: 4px 10px; border-radius: 999px; background: var(--panel2); color: var(--muted); font-size: 12px; font-weight: 700; white-space: nowrap; }
  .en-marks { padding: 4px 10px; border-radius: 999px; background: rgba(255,122,26,.12); color: #fdba74; font-size: 12px; font-weight: 700; white-space: nowrap; }

  .en-say { margin-bottom: 16px; padding: 16px 18px; border-radius: 12px; background: rgba(255,122,26,.07); border: 1px solid rgba(255,122,26,.25); }
  .en-say.soft { background: var(--bg); border-color: var(--line); }
  .en-say span, .en-small-label, .en-story-label, .en-passage > span { display: block; margin-bottom: 8px; color: #fdba74; font-size: 11.5px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
  .en-say.soft span { color: var(--muted); }
  .en-say p { margin: 0; color: #fff; font-size: 18px; font-weight: 600; line-height: 1.55; }
  .en-say.soft p { font-size: 15px; font-weight: 500; color: #d6dbe3; }
  .en-story { display: grid; grid-template-columns: minmax(240px, 420px) 1fr; gap: 22px; margin-bottom: 18px; }
  .en-story img { width: 100%; max-height: 280px; object-fit: cover; border-radius: 14px; border: 1px solid var(--line); }
  .en-story h4 { margin: 2px 0 12px; color: #fff; font-size: 19px; font-weight: 750; }
  .en-story ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; }
  .en-story li { position: relative; padding: 9px 12px 9px 34px; border-radius: 10px; background: var(--bg); border: 1px solid var(--line); color: #e5e7eb; font-size: 14.5px; }
  .en-story li::before { content: ''; position: absolute; left: 13px; top: 50%; width: 9px; height: 9px; margin-top: -4.5px; border-radius: 50%; background: var(--accent); }

  /* Recorder */
  .en-rec-box { padding: 16px 18px; border-radius: 14px; background: var(--bg); border: 1px solid var(--line); transition: border-color .2s; }
  .en-rec-box.live { border-color: rgba(239,68,68,.5); }
  .en-rec-row { display: flex; align-items: center; gap: 16px; }
  .en-mic { display: grid; place-items: center; width: 56px; height: 56px; flex-shrink: 0; border: 0; border-radius: 50%; background: var(--accent); color: #fff; font-size: 20px; cursor: pointer; box-shadow: 0 8px 22px rgba(255,122,26,.32); transition: transform .15s; }
  .en-mic:hover:not(:disabled) { transform: scale(1.05); }
  .en-mic:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; }
  .en-mic.stop { background: #ef4444; box-shadow: 0 0 0 7px rgba(239,68,68,.18); }
  .en-rec-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 9px; }
  .en-rec-text { color: var(--muted); font-size: 14px; }
  .en-rec-text b { color: var(--text); } .en-rec-text b.live { color: #f87171; } .en-rec-text b.ok { color: #4ade80; }
  .en-rec-track { height: 6px; border-radius: 6px; background: #20252e; overflow: hidden; }
  .en-rec-fill { height: 100%; background: var(--accent); transition: width .25s linear; }
  .en-rec-box.live .en-rec-fill { background: #ef4444; }
  .en-rec-time { flex-shrink: 0; color: #fff; font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .en-rec-time small { color: var(--muted); font-size: 13px; font-weight: 600; }
  .en-rec-wave { display: flex; align-items: center; justify-content: center; gap: 4px; height: 32px; margin-top: 12px; }
  .en-rec-wave i { width: 3px; border-radius: 3px; background: #ef4444; animation: en-wave .7s ease-in-out infinite alternate; }
  @keyframes en-wave { from { height: 5px; } to { height: 28px; } }
  .en-err { margin-top: 12px; padding: 9px 12px; border-radius: 9px; background: rgba(239,68,68,.1); color: #fca5a5; font-size: 13px; }
  .en-heard { display: grid; grid-template-columns: auto 1fr; align-items: start; gap: 16px; margin-top: 14px; padding-top: 14px; border-top: 1px dashed var(--line); }
  .en-heard audio { height: 36px; width: 280px; }
  .en-heard span { display: block; margin-bottom: 4px; color: var(--muted); font-size: 11.5px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; }
  .en-heard p { margin: 0; color: #e5e7eb; font-size: 14.5px; line-height: 1.6; }

  /* Listening audio */
  .en-audio { display: flex; align-items: center; gap: 12px; }
  .en-audio-btn { display: grid; place-items: center; width: 44px; height: 44px; flex-shrink: 0; border: 0; border-radius: 50%; background: #3b82f6; color: #fff; cursor: pointer; }
  .en-audio-btn:disabled { background: #2a3140; color: #8b93a1; cursor: not-allowed; }
  .en-audio-bar { flex: 1; height: 6px; border-radius: 6px; background: #232833; overflow: hidden; }
  .en-audio-bar div { height: 100%; background: #3b82f6; transition: width .2s linear; }
  .en-audio-left { color: var(--muted); font-size: 12.5px; white-space: nowrap; }
  .en-eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; }
  .en-eq i { width: 3px; background: #fff; animation: en-wave .5s ease-in-out infinite alternate; } .en-eq i:nth-child(2) { animation-delay: .15s; } .en-eq i:nth-child(3) { animation-delay: .3s; }

  .en-passage { margin-bottom: 14px; padding: 16px 18px; border-radius: 14px; border: 1px solid var(--line); background: #0f1216; }
  .en-passage > span { color: var(--g); }
  .en-passage p { margin: 0; color: #d6dbe3; font-size: 15px; line-height: 1.8; white-space: pre-wrap; max-height: 300px; overflow-y: auto; }
  .en-locked { padding: 22px; border-radius: 12px; border: 1px dashed var(--line); color: var(--muted); text-align: center; font-size: 14px; }

  /* Multiple choice (same look as the Aptitude part) */
  .en-opts { display: flex; flex-direction: column; gap: 10px; }
  .en-opt { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg); color: #d6dbe3; font-size: 15px; text-align: left; cursor: pointer; transition: border-color .15s, background .15s; }
  .en-opt:hover { border-color: #3a414c; }
  .en-opt.on { border-color: var(--accent); background: rgba(255,122,26,.1); color: #fff; }
  .en-opt-key { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border-radius: 8px; background: var(--panel2); border: 1px solid var(--line); font-size: 13px; font-weight: 800; }
  .en-opt.on .en-opt-key { background: var(--accent); border-color: var(--accent); color: #fff; }
  .en-opt-text { flex: 1; }
  .en-opt-radio { width: 18px; height: 18px; flex-shrink: 0; border-radius: 50%; border: 2px solid #4b5563; }
  .en-opt.on .en-opt-radio { border-color: var(--accent); box-shadow: inset 0 0 0 3px var(--panel), inset 0 0 0 9px var(--accent); }
  .en-input { width: 100%; padding: 13px 15px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg); color: #fff; font-size: 15px; line-height: 1.7; outline: none; resize: vertical; font-family: inherit; }
  .en-input:focus { border-color: var(--accent); }
  .en-words { margin-top: 6px; color: var(--muted); font-size: 12.5px; text-align: right; } .en-words.over { color: #f87171; }

  .en-bank, .en-answer { display: flex; flex-wrap: wrap; gap: 8px; min-height: 54px; margin-bottom: 16px; padding: 12px; border-radius: 12px; }
  .en-bank { background: var(--bg); border: 1px solid var(--line); }
  .en-answer { background: rgba(255,122,26,.05); border: 1px dashed rgba(255,122,26,.4); margin-bottom: 8px; }
  .en-chip { padding: 9px 15px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel2); color: #fff; font-size: 15px; cursor: pointer; }
  .en-chip:hover { border-color: var(--accent); }
  .en-chip.placed { border-color: rgba(255,122,26,.5); background: rgba(255,122,26,.12); }
  .en-link { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; color: var(--muted); font-size: 12.5px; cursor: pointer; padding: 0; }
  .en-muted { color: var(--muted); font-size: 13px; }

  .en-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 40px; border-top: 1px solid var(--line); background: var(--panel); flex-shrink: 0; }
  .en-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 44px; padding: 0 22px; border: 1px solid transparent; border-radius: 10px; font-size: 14.5px; font-weight: 700; cursor: pointer; }
  .en-btn:disabled { opacity: .45; cursor: not-allowed; }
  .en-btn.primary { background: var(--accent); color: #fff; }
  .en-btn.ghost { background: var(--panel2); border-color: var(--line); color: var(--text); }
  .en-btn.danger { background: #dc2626; color: #fff; }

  /* Right panel: question boxes + camera (same as the Aptitude part) */
  .en-side { width: 320px; flex-shrink: 0; display: flex; flex-direction: column; gap: 14px; padding: 18px; border-left: 1px solid var(--line); background: var(--panel); overflow: hidden; }
  .en-panel { flex: 1; min-height: 0; overflow-y: auto; }
  .en-panel-title { margin-bottom: 12px; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
  .en-psec + .en-psec { margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--line); }
  .en-psec-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; color: var(--text); font-size: 13px; font-weight: 700; }
  .en-psec-ic { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: color-mix(in srgb, var(--g) 18%, transparent); color: var(--g); font-size: 10px; }
  .en-psec.is-current .en-psec-ic { background: var(--g); color: #fff; }
  .en-psec-head small { margin-left: auto; color: var(--muted); font-size: 11px; font-weight: 600; }
  .en-grid { display: grid; grid-template-columns: repeat(auto-fill, 36px); gap: 6px; }
  .en-cell { width: 36px; height: 36px; padding: 0; border: 1.5px solid var(--line); border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 13px; font-weight: 700; cursor: pointer; transition: border-color .15s; }
  .en-cell:hover:not(:disabled) { border-color: #3a414c; color: var(--text); }
  .en-cell:disabled { cursor: not-allowed; opacity: .5; }
  .en-cell.done { border-color: rgba(34,197,94,.5); background: rgba(34,197,94,.14); color: #86efac; }
  .en-cell.current { border-color: var(--accent); background: var(--accent); color: #fff; }
  .en-legend { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 10px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11.5px; }
  .en-legend span { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
  .en-legend i { width: 12px; height: 12px; border-radius: 4px; border: 1.5px solid var(--line); background: var(--panel2); }
  .en-legend i.done { border-color: rgba(34,197,94,.5); background: rgba(34,197,94,.3); }
  .en-legend i.current { border-color: var(--accent); background: var(--accent); }
  .en-cam { flex-shrink: 0; width: 100%; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #000; }
  .en-cam-head { display: flex; align-items: center; padding: 8px 12px; background: var(--panel2); color: var(--muted); font-size: 12px; font-weight: 600; }
  .en-cam-head > span { display: inline-flex; align-items: center; gap: 7px; }
  .en-rec { width: 8px; height: 8px; border-radius: 50%; background: #4b5563; } .en-rec.on { background: #94a3b8; }
  .en-cam-video { position: relative; }
  .en-cam-video video { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; background: #000; }
  .en-cam-empty { padding: 28px 12px; color: var(--muted); font-size: 12.5px; text-align: center; }

  .en-modal { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(3,5,8,.75); backdrop-filter: blur(4px); }
  .en-modal-card { width: min(440px, 100%); padding: 26px 26px 22px; border: 1px solid var(--line); border-radius: 16px; background: var(--panel); }
  .en-modal-card.center { display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
  .en-modal-card h3 { margin: 0 0 10px; font-size: 19px; color: #fff; }
  .en-modal-card p { margin: 0 0 8px; color: #b6bdc8; font-size: 14px; line-height: 1.55; }
  .en-modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }

  @media (max-width: 1100px) {
    .en-side { width: 270px; }
    .en-story { grid-template-columns: 1fr; }
    .en-content { padding: 22px 22px 28px; }
  }
  @media (max-width: 860px) {
    .en-body { flex-direction: column; overflow-y: auto; }
    .en-side { width: 100%; border-left: 0; border-top: 1px solid var(--line); }
    .en-chip-sec, .en-sep { display: none; }
    .en-heard { grid-template-columns: 1fr; }
  }
`
