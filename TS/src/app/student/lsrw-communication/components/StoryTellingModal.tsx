import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  FaBookOpen, FaImage, FaArrowLeft, FaArrowRight, FaPaperPlane, FaCheckCircle, FaTimes,
  FaShieldAlt, FaExclamationTriangle, FaVideoSlash, FaGraduationCap, FaMicrophone, FaFont,
  FaTimesCircle, FaLightbulb, FaVolumeUp, FaStop, FaCommentDots, FaUserEdit, FaSpinner,
} from 'react-icons/fa'
import { useGazeDetection } from '@/app/student/self-interview/components/useGazeDetection'
import GazeScanOverlay from '@/app/student/self-interview/components/GazeScanOverlay'
import { useProctorGuard } from '@/app/student/final-assessment/helper/useProctorGuard'
import { useAuthContext } from '@/context/useAuthContext'
import { levelQS } from '../lsrwLevel'

const PAGE_BG     = 'var(--dash-page-bg, #f8fafc)'
const CARD_BG     = 'var(--dash-card-bg, #ffffff)'
const PAGE_BORDER = 'var(--dash-border, #e2e8f0)'
const PAGE_TEXT   = 'var(--dash-text, #0f172a)'
const PAGE_GRAY   = 'var(--dash-gray, #64748b)'

const ORANGE = '#ff7a00'
const DEFAULT_QUESTION_COUNT = 10
const DEFAULT_TIME_LIMIT_SEC = 120 // used only for placeholder slots with no admin-set time limit — also the max recording time per prompt

// imagePending: a text prompt whose picture the server is drawing right now (first time it's opened)
type StoryDbItem = { _id: string; promptType: 'image' | 'text'; imageUrl?: string; imagePending?: boolean; promptText?: string; points: string[]; marks: number; timeLimit?: number }

// Placeholder fallback — used only while no real admin-uploaded prompts
// have loaded yet (fetched from /api/student/lsrw-storytelling-content).
const placeholderQuestion = (i: number) => ({
  number: i + 1,
  itemId: undefined as string | undefined,
  promptType: 'image' as 'image' | 'text',
  imageUrl: undefined as string | undefined,
  imagePending: false,
  promptText: undefined as string | undefined,
  points: i === 0
    ? ['A boy was returning home in the rain.', 'He saw a puppy shivering on the road.', 'He decided to help the puppy.', 'What happened next?', 'Moral of the story.']
    : [`Placeholder point 1 for prompt ${i + 1}.`, `Placeholder point 2 for prompt ${i + 1}.`, `Placeholder point 3 for prompt ${i + 1}.`, 'What happened next?', 'Moral of the story.'],
  timeLimit: DEFAULT_TIME_LIMIT_SEC,
})

const buildQuestions = (items: StoryDbItem[]) => {
  const count = items.length || DEFAULT_QUESTION_COUNT
  return Array.from({ length: count }, (_, i) => {
    const real = items[i]
    if (!real) return placeholderQuestion(i)
    return {
      number: i + 1,
      itemId: real._id,
      promptType: real.promptType,
      imageUrl: real.imageUrl,
      imagePending: !!real.imagePending && !real.imageUrl,
      promptText: real.promptText,
      points: real.points,
      timeLimit: real.timeLimit ?? DEFAULT_TIME_LIMIT_SEC,
    }
  })
}

type StoryBreakdown = { grammar: number; structure: number; creativity: number; completeness: number }
type StoryFeedback = { feedback: string; mistakes: string[]; sampleAnswer: string; score: number | null; breakdown: StoryBreakdown | null }
const scoreTone = (n: number) => (n >= 75 ? { c: '#15803d', bg: '#f0fdf4', label: 'Excellent' } : n >= 50 ? { c: '#b45309', bg: '#fffbeb', label: 'Good effort' } : { c: '#b91c1c', bg: '#fef2f2', label: 'Needs practice' })

const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

type Props = {
  show: boolean
  onClose: () => void
  onSubmitted?: (result?: { scoreAwarded: number; totalMarks: number; submissionId: string }) => void
  practiceMode?: boolean
  setNo?: number | null
}

const StoryTellingModal = ({ show, onClose, onSubmitted, practiceMode, setNo }: Props) => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL

  const [current, setCurrent] = useState(1)
  const [showResults, setShowResults] = useState(false)
  const [loadingFeedback, setLoadingFeedback] = useState(false)
  const [feedback, setFeedback] = useState<Record<number, StoryFeedback>>({})

  // Read-aloud for the feedback report — browser speech synthesis, same
  // approach as the LSRW results screen. One clip plays at a time; the key
  // says which button is "playing" so it can switch to Stop.
  const [speakingKey, setSpeakingKey] = useState<string | null>(null)
  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeakingKey(null)
  }
  const speak = (key: string, text: string) => {
    if (!('speechSynthesis' in window) || !text.trim()) return
    window.speechSynthesis.cancel()
    if (speakingKey === key) { setSpeakingKey(null); return }
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'en-IN'
    utter.rate = 0.95
    const voice = window.speechSynthesis.getVoices().find(v => v.lang === 'en-IN') || window.speechSynthesis.getVoices().find(v => v.lang.startsWith('en'))
    if (voice) utter.voice = voice
    utter.onend = () => setSpeakingKey(k => (k === key ? null : k))
    utter.onerror = () => setSpeakingKey(k => (k === key ? null : k))
    setSpeakingKey(key)
    window.speechSynthesis.speak(utter)
  }
  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel() }, [])

  // The student tells the story out loud rather than typing it — same
  // record-and-transcribe pattern as the Speaking section. One recording
  // attempt per question; once it ends, it's locked (no re-recording).
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [lockedQuestions, setLockedQuestions] = useState<Record<number, boolean>>({})
  const [transcripts, setTranscripts] = useState<Record<number, string>>({})
  const recognitionRef = useRef<any>(null)
  const recognitionActiveRef = useRef(false)
  const transcriptAccumRef = useRef('')
  const currentRef = useRef(1)
  useEffect(() => { currentRef.current = current }, [current])

  const stopRecognition = () => {
    recognitionActiveRef.current = false
    try { recognitionRef.current?.stop() } catch { /* no-op */ }
  }

  const startRecognitionWithRetry = (rec: any, attempt = 0) => {
    if (!recognitionActiveRef.current) return
    try { rec.start() } catch {
      if (attempt < 8) setTimeout(() => startRecognitionWithRetry(rec, attempt + 1), 150)
    }
  }

  const getRecognition = () => {
    if (recognitionRef.current) return recognitionRef.current
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return null
    const rec = new SR()
    rec.lang = 'en-IN'
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1
    rec.onresult = (e: any) => {
      let newFinal = ''
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) newFinal += ' ' + e.results[i][0].transcript
        else interim += ' ' + e.results[i][0].transcript
      }
      if (newFinal.trim()) transcriptAccumRef.current = (transcriptAccumRef.current + ' ' + newFinal.trim()).trim()
      setTranscripts((prev) => ({ ...prev, [currentRef.current]: (transcriptAccumRef.current + ' ' + interim).trim() }))
    }
    rec.onerror = () => { /* swallow — onend below restarts unless we've intentionally stopped */ }
    rec.onend = () => { if (recognitionActiveRef.current) startRecognitionWithRetry(rec) }
    recognitionRef.current = rec
    return rec
  }

  // Real admin-uploaded prompts, when any exist — falls back to a
  // placeholder slot (see buildQuestions) for anything not yet uploaded.
  const [items, setItems] = useState<StoryDbItem[]>([])
  useEffect(() => {
    if (!show || !user?.token) return
    setShowResults(false)
    fetch(`${baseURL}/api/student/lsrw-storytelling-content${!practiceMode && setNo ? `?set=${setNo}${levelQS()}` : ''}`, { headers: { Authorization: `Bearer ${user.token}` } })
      .then((r) => r.json())
      .then((data) => { if (data.success) setItems(data.items) })
      .catch(() => {})
  }, [show, user?.token, baseURL])

  // Pictures still being drawn on the server: ask for each one (the server
  // saves it in the database, so the next student gets it straight away).
  const pendingKey = items.filter((i) => i.imagePending && !i.imageUrl).map((i) => i._id).join(',')
  useEffect(() => {
    if (!pendingKey || !user?.token) return
    let alive = true
    pendingKey.split(',').forEach((id) => {
      fetch(`${baseURL}/api/student/lsrw-storytelling-content/${id}/image`, { headers: { Authorization: `Bearer ${user.token}` } })
        .then((r) => r.json())
        .catch(() => ({ success: false }))
        .then((data) => {
          if (!alive) return
          setItems((prev) => prev.map((i) => (i._id === id ? { ...i, imagePending: false, imageUrl: data?.success && data.imageUrl ? data.imageUrl : i.imageUrl } : i)))
        })
    })
    return () => { alive = false }
  }, [pendingKey, user?.token, baseURL])

  const QUESTIONS = useMemo(() => buildQuestions(items), [items])
  const TOTAL_QUESTIONS = QUESTIONS.length
  const MARKS_TOTAL = items.length ? items.reduce((sum, i) => sum + i.marks, 0) : TOTAL_QUESTIONS

  const q = QUESTIONS[current - 1]

  const goTo = (n: number) => {
    if (n < 1 || n > TOTAL_QUESTIONS || recording) return
    setCurrent(n)
  }

  const nextQuestion = () => goTo(current + 1)

  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const finishRecording = (qNumber: number, seconds: number) => {
    stopRecognition()
    setRecording(false)
    setTranscripts((prev) => ({ ...prev, [qNumber]: transcriptAccumRef.current.trim() }))
    setLockedQuestions((prev) => ({ ...prev, [qNumber]: true }))
  }

  const toggleRecording = () => {
    if (lockedQuestions[current]) return
    const maxSeconds = q?.timeLimit ?? DEFAULT_TIME_LIMIT_SEC
    if (recording) {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current)
      if (recordSeconds > 0) finishRecording(current, recordSeconds)
      else { stopRecognition(); setRecording(false) }
      return
    }
    setRecording(true)
    setRecordSeconds(0)
    transcriptAccumRef.current = ''
    setTranscripts((prev) => ({ ...prev, [current]: '' }))

    const rec = getRecognition()
    if (rec) {
      recognitionActiveRef.current = true
      startRecognitionWithRetry(rec)
    }

    recordTimerRef.current = setInterval(() => {
      setRecordSeconds((s) => {
        if (s + 1 >= maxSeconds) {
          if (recordTimerRef.current) clearInterval(recordTimerRef.current)
          finishRecording(current, maxSeconds)
          return maxSeconds
        }
        return s + 1
      })
    }, 1000)
  }
  useEffect(() => () => { if (recordTimerRef.current) clearInterval(recordTimerRef.current); stopRecognition() }, [])

  const finishSection = async () => {
    if (!practiceMode) {
      const items = QUESTIONS.filter((qq) => qq.itemId).map((qq) => ({
        itemId: qq.itemId,
        story: transcripts[qq.number] || '',
      }))

      let result: { scoreAwarded: number; totalMarks: number; submissionId: string } | undefined
      if (items.length > 0 && user?.token) {
        try {
          const res = await fetch(`${baseURL}/api/student/lsrw-storytelling-content/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
            body: JSON.stringify({
              items,
              exitedEarly: false,
              violations: {
                tabSwitches: proctor.violationCount,
                lookingAway: gaze.violationCount,
                headTurned: gaze.headViolationCount,
                faceCovered: gaze.maskViolationCount,
                faceNotVisible: gaze.noFaceViolationCount,
              },
            }),
          })
          const data = await res.json()
          if (data.success) {
            result = {
              scoreAwarded: data.submission.totalScoreAwarded,
              totalMarks: data.submission.totalMarks,
              submissionId: data.submission._id,
            }
          }
        } catch { /* still close even if the save fails — don't block the student */ }
      }

      onSubmitted?.(result)
      onClose()
      return
    }

    setShowResults(true)
    setLoadingFeedback(true)
    const results = await Promise.all(QUESTIONS.map(async (question) => {
      try {
        const res = await fetch(`${baseURL}/api/student/lsrw-storytelling-content/practice-feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` },
          body: JSON.stringify({ promptText: question.promptText, points: question.points, story: transcripts[question.number] || '' }),
        })
        const data = await res.json()
        return {
          number: question.number,
          feedback: data.success ? data.feedback : "Couldn't load feedback for this story.",
          mistakes: data.success && Array.isArray(data.mistakes) ? data.mistakes : [],
          sampleAnswer: data.success ? (data.sampleAnswer || '') : '',
          score: data.success && typeof data.score === 'number' ? data.score : null,
          breakdown: data.success && data.breakdown ? data.breakdown as StoryBreakdown : null,
        }
      } catch {
        return { number: question.number, feedback: "Couldn't load feedback for this story.", mistakes: [], sampleAnswer: '', score: null, breakdown: null }
      }
    }))
    setFeedback(Object.fromEntries(results.map((r) => [r.number, { feedback: r.feedback, mistakes: r.mistakes, sampleAnswer: r.sampleAnswer, score: r.score, breakdown: r.breakdown }])))
    setLoadingFeedback(false)
  }

  const stateOf = (n: number): 'current' | 'answered' | 'notVisited' => {
    if (n === current) return 'current'
    if (lockedQuestions[n]) return 'answered'
    return 'notVisited'
  }

  // ── Camera + face/gaze proctoring — identical setup to the other LSRW
  // sections (same reused hooks; real, live detection, not fabricated; no
  // backend persistence yet for this round).
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)

  useEffect(() => {
    if (!show || practiceMode) {
      cameraStream?.getTracks().forEach((t) => t.stop())
      setCameraStream(null)
      setCameraError(null)
      return
    }
    let cancelled = false
    navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' } })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return }
        stream.getVideoTracks().forEach((track) => {
          track.onended = () => {
            setCameraStream(null)
            setCameraError('Camera was closed or disconnected. Proctoring has stopped.')
          }
        })
        setCameraStream(stream)
      })
      .catch(() => { if (!cancelled) setCameraError('Camera access denied or unavailable.') })
    return () => {
      cancelled = true
      cameraStream?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, practiceMode])

  useEffect(() => {
    if (videoEl && cameraStream) {
      videoEl.srcObject = cameraStream
      videoEl.play().catch(() => {})
    }
  }, [videoEl, cameraStream])

  const gaze = useGazeDetection(videoEl, !!cameraStream, false, { useExternalStream: true })
  const faceViolationCount = gaze.violationCount + gaze.headViolationCount + gaze.maskViolationCount + gaze.noFaceViolationCount

  const proctor = useProctorGuard(
    { maxViolations: 9999, enabled: show && !practiceMode, captureFullscreenExit: false, autoReenterFullscreen: false, preventEscFullscreen: false },
    {}
  )
  useEffect(() => {
    if (show && !practiceMode) proctor.arm()
    else proctor.disarm()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, practiceMode])

  const isLastQuestion = current === TOTAL_QUESTIONS

  if (!show || !q) return null

  if (showResults) {
    const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window
    const wordsOf = (t?: string) => (t?.trim() ? t.trim().split(/\s+/).length : 0)
    const told = QUESTIONS.filter(qq => transcripts[qq.number]?.trim()).length
    const totalMistakes = QUESTIONS.reduce((n, qq) => n + (feedback[qq.number]?.mistakes.length || 0), 0)
    const scored = QUESTIONS.map(qq => feedback[qq.number]?.score).filter((n): n is number => typeof n === 'number')
    const avgScore = scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null
    const closeAll = () => { stopSpeaking(); onClose() }

    const ListenBtn = ({ id, text, label = 'Listen', tone }: { id: string; text: string; label?: string; tone: string }) => {
      if (!canSpeak || !text.trim()) return null
      const on = speakingKey === id
      return (
        <button type="button" className={`stf-listen${on ? ' is-on' : ''}`} style={{ '--tone': tone } as CSSProperties} onClick={() => speak(id, text)} aria-label={on ? 'Stop reading' : label}>
          {on ? <FaStop size={10} /> : <FaVolumeUp size={12} />}
          <span>{on ? 'Stop' : label}</span>
          {on && <i className="stf-eq"><b /><b /><b /></i>}
        </button>
      )
    }

    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 999999, background: PAGE_BG, overflowY: 'auto' }}>
        <style>{`
          .stf{min-height:100vh;padding:24px 32px 36px;font-family:"Segoe UI",system-ui,sans-serif;color:${PAGE_TEXT}}
          .stf-head{display:flex;align-items:center;gap:20px;margin-bottom:20px;flex-wrap:wrap}
          .stf-head .stf-x{margin-left:auto}
          .stf-sum+.stf-x{margin-left:0}
          .stf-title{display:flex;align-items:center;gap:12px}
          .stf-title-ic{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#ff9a3d,${ORANGE});color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px -10px ${ORANGE}}
          .stf-title h2{margin:0;font-size:20px;font-weight:800;color:${PAGE_TEXT}}
          .stf-title p{margin:2px 0 0;font-size:12.5px;color:${PAGE_GRAY}}
          .stf-x{width:34px;height:34px;border-radius:9px;border:1px solid ${PAGE_BORDER};background:${CARD_BG};display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
          .stf-x:disabled{cursor:not-allowed;opacity:.6}
          .stf-sum{display:flex;gap:10px;margin-left:auto;flex-wrap:wrap}
          .stf-sum>div{background:${CARD_BG};border:1px solid ${PAGE_BORDER};border-radius:12px;padding:8px 16px;min-width:130px}
          .stf-sum small{display:block;font-size:11.5px;color:${PAGE_GRAY};font-weight:600}
          .stf-sum b{font-size:20px;font-weight:800;color:${PAGE_TEXT}}
          .stf-sum em{font-style:normal;font-size:12px;color:${PAGE_GRAY};margin-left:4px}
          .stf-card{background:${CARD_BG};border:1px solid ${PAGE_BORDER};border-radius:16px;margin-bottom:16px;box-shadow:0 1px 4px rgba(0,0,0,.03);overflow:hidden}
          .stf-card-h{display:flex;align-items:center;gap:14px;padding:12px 18px;border-bottom:1px solid ${PAGE_BORDER}}
          .stf-num{width:34px;height:34px;border-radius:10px;background:#fff7ed;color:${ORANGE};font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
          .stf-thumb{width:64px;height:48px;border-radius:9px;object-fit:cover;flex-shrink:0;background:#fff7ed;display:flex;align-items:center;justify-content:center;color:${ORANGE}}
          .stf-card-h h3{margin:0;font-size:14.5px;font-weight:800;color:${PAGE_TEXT}}
          .stf-card-h p{margin:2px 0 0;font-size:12px;color:${PAGE_GRAY};overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
          .stf-card-h .stf-tag{margin-left:auto;flex-shrink:0;font-size:11.5px;font-weight:700;border-radius:999px;padding:4px 11px}
          .stf-body{padding:16px 18px;display:grid;grid-template-columns:minmax(260px,340px) minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:stretch}
          .stf-col{display:flex;flex-direction:column;gap:12px;min-width:0}
          .stf-col>*{flex:0 0 auto}
          .stf-col>*:last-child{flex:1 1 auto}
          .stf-prompt{border:1px solid ${PAGE_BORDER};border-radius:12px;overflow:hidden;background:${PAGE_BG};display:flex;flex-direction:column}
          .stf-pts{flex:1}
          .stf-col:first-child>.stf-prompt{flex:0 0 auto}
          .stf-col:first-child>:last-child{flex:1 1 auto}
          .stf-prompt img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover}
          .stf-prompt-txt{padding:14px;font-size:13.5px;line-height:1.55;color:${PAGE_TEXT};white-space:pre-wrap}
          .stf-pts{padding:10px 14px 12px;border-top:1px solid ${PAGE_BORDER}}
          .stf-pts small{display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:${PAGE_GRAY};margin-bottom:6px}
          .stf-pts ul{list-style:none;margin:0;padding:0;display:grid;gap:5px}
          .stf-pts li{display:flex;gap:7px;font-size:12.5px;line-height:1.45;color:${PAGE_TEXT}}
          .stf-pts li svg{color:${ORANGE};flex-shrink:0;margin-top:3px}
          .stf-score{display:flex;align-items:center;gap:10px;padding-left:14px;border-left:1px solid ${PAGE_BORDER};flex-shrink:0}
          .stf-ring{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center}
          .stf-ring span{width:36px;height:36px;border-radius:50%;background:${CARD_BG};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;color:var(--sc)}
          .stf-score b{display:block;font-size:13px;font-weight:800}
          .stf-score small{display:block;font-size:11px;color:${PAGE_GRAY}}
          .stf-avg b{font-size:22px}
          .stf-bd{border:1px solid ${PAGE_BORDER};border-radius:12px;padding:12px 14px;background:${CARD_BG};flex:0 0 auto!important;display:grid;grid-template-columns:1fr 1fr;gap:9px 18px}
          .stf-bd>small{grid-column:1/-1}
          .stf-bd>small{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:${PAGE_GRAY}}
          .stf-bd-row{display:grid;grid-template-columns:1fr auto;row-gap:4px;font-size:12.5px;color:${PAGE_TEXT}}
          .stf-bd-row b{font-size:12.5px;font-weight:800}
          .stf-bd-row em{font-style:normal;font-weight:600;color:${PAGE_GRAY};font-size:11px}
          .stf-bd-row i{grid-column:1/-1;height:6px;border-radius:999px;background:#eef2f7;overflow:hidden}
          .stf-bd-row u{display:block;height:100%;border-radius:999px}
          .stf-empty{border:1px dashed ${PAGE_BORDER};border-radius:12px;padding:18px;text-align:center;font-size:12.5px;color:${PAGE_GRAY};display:flex;align-items:center;justify-content:center}
          .stf-sec{border-radius:12px;padding:12px 14px;border:1px solid;border-left-width:4px}
          .stf-sec-h{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em}
          .stf-sec-h .stf-listen{margin-left:auto}
          .stf-sec-t{font-size:13.5px;line-height:1.6;white-space:pre-wrap}
          .stf-story{background:${PAGE_BG};border-color:${PAGE_BORDER};border-left-color:#94a3b8}
          .stf-story .stf-sec-h{color:${PAGE_GRAY}}
          .stf-story .stf-sec-t{color:${PAGE_TEXT}}
          .stf-fb{background:#fff7ed;border-color:#fed7aa;border-left-color:${ORANGE}}
          .stf-fb .stf-sec-h{color:#c2410c}.stf-fb .stf-sec-t{color:#7c2d12}
          .stf-mis{background:#fef2f2;border-color:#fecaca;border-left-color:#dc2626}
          .stf-mis .stf-sec-h{color:#b91c1c}
          .stf-mis ul{list-style:none;margin:0;padding:0;display:grid;gap:7px}
          .stf-mis li{display:flex;gap:8px;font-size:13px;line-height:1.5;color:#7f1d1d}
          .stf-ok{background:#f0fdf4;border-color:#bbf7d0;border-left-color:#16a34a}
          .stf-ok .stf-sec-h{color:#15803d}.stf-ok .stf-sec-t{color:#14532d}
          .stf-listen{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 11px;border-radius:999px;border:1px solid color-mix(in srgb,var(--tone) 35%,transparent);background:#fff;color:var(--tone);font-size:11.5px;font-weight:700;cursor:pointer;text-transform:none;letter-spacing:0;transition:background .15s}
          .stf-listen:hover{background:color-mix(in srgb,var(--tone) 10%,#fff)}
          .stf-listen.is-on{background:var(--tone);color:#fff;border-color:var(--tone)}
          .stf-eq{display:inline-flex;align-items:flex-end;gap:2px;height:10px}
          .stf-eq b{width:2px;background:currentColor;border-radius:1px;animation:stfEq .8s ease-in-out infinite}
          .stf-eq b:nth-child(2){animation-delay:.15s}.stf-eq b:nth-child(3){animation-delay:.3s}
          @keyframes stfEq{0%,100%{height:3px}50%{height:10px}}
          .stf-load{background:${CARD_BG};border:1px solid ${PAGE_BORDER};border-radius:16px;padding:40px 20px;text-align:center;color:${PAGE_GRAY};font-size:13.5px}
          .stf-spin{width:34px;height:34px;border-radius:50%;border:3px solid #fed7aa;border-top-color:${ORANGE};margin:0 auto 12px;animation:stfSpin .8s linear infinite}
          @keyframes stfSpin{to{transform:rotate(360deg)}}
          .stf-foot{display:flex;justify-content:center;margin-top:22px}
          .stf-done{background:${ORANGE};border:none;border-radius:10px;padding:12px 34px;font-size:14px;font-weight:700;color:#fff;cursor:pointer;box-shadow:0 8px 18px -10px ${ORANGE}}
          .stf-done:disabled{opacity:.6;cursor:not-allowed}
          @media(max-width:1280px){.stf-body{grid-template-columns:minmax(220px,300px) minmax(0,1fr)}.stf-body>.stf-col:first-child{grid-row:span 2}.stf-body>.stf-col:last-child{grid-column:2}}
          @media(max-width:1500px){.stf-sum{order:3;flex-basis:100%;margin-left:0}.stf-sum+.stf-x{margin-left:auto}.stf-sum>div{flex:1}}
          @media(max-width:820px){.stf{padding:18px}.stf-body{grid-template-columns:1fr}.stf-body>.stf-col:last-child{grid-column:auto}.stf-sum{margin-left:0}}
        `}</style>
        <div className="stf">
          <div className="stf-head">
            <div className="stf-title">
              <span className="stf-title-ic"><FaGraduationCap size={20} /></span>
              <div>
                <h2>Practice Feedback — Story Telling</h2>
                <p>This was a practice attempt — nothing was saved or scored towards your real record.</p>
              </div>
            </div>
            {!loadingFeedback && (
              <div className="stf-sum">
                <div><small>Stories told</small><b>{told}</b><em>of {QUESTIONS.length}</em></div>
                {avgScore !== null && (
                  <div className="stf-avg" style={{ borderColor: scoreTone(avgScore).c + '55', background: scoreTone(avgScore).bg }}>
                    <small>Average score</small><b style={{ color: scoreTone(avgScore).c }}>{avgScore}</b><em>/ 100</em>
                  </div>
                )}
                <div><small>Points to improve</small><b>{totalMistakes}</b></div>
                <div><small>Words spoken</small><b>{QUESTIONS.reduce((n, qq) => n + wordsOf(transcripts[qq.number]), 0)}</b></div>
              </div>
            )}
            <button className="stf-x" style={loadingFeedback ? { marginLeft: 'auto' } : undefined} onClick={closeAll} disabled={loadingFeedback} aria-label="Close">
              <FaTimes size={13} color={PAGE_GRAY} />
            </button>
          </div>

          {loadingFeedback ? (
            <div className="stf-load"><div className="stf-spin" />Reviewing your stories and preparing feedback…</div>
          ) : (
            <>
              {QUESTIONS.map((question, idx) => {
                const fb = feedback[question.number]
                const story = transcripts[question.number]?.trim() || ''
                const words = wordsOf(story)
                const k = `q${question.number}`
                return (
                  <div key={question.number} className="stf-card">
                    <div className="stf-card-h">
                      <span className="stf-num">{idx + 1}</span>
                      <div style={{ minWidth: 0 }}>
                        <h3>Story {idx + 1}</h3>
                        <p>{canSpeak ? 'Tap Listen on any section to hear it read aloud' : 'Your story, feedback and a sample answer'}</p>
                      </div>
                      <span className="stf-tag" style={story ? { background: '#f0fdf4', color: '#15803d' } : { background: '#f1f5f9', color: '#64748b' }}>
                        {story ? `${words} words` : 'Not recorded'}
                      </span>
                      {typeof fb?.score === 'number' && (() => {
                        const t = scoreTone(fb.score)
                        return (
                          <div className="stf-score" style={{ ['--sc' as string]: t.c } as CSSProperties}>
                            <div className="stf-ring" style={{ background: `conic-gradient(${t.c} ${fb.score * 3.6}deg, #e2e8f0 0)` }}><span>{fb.score}</span></div>
                            <div><b style={{ color: t.c }}>{t.label}</b><small>Score out of 100</small></div>
                          </div>
                        )
                      })()}
                    </div>

                    <div className="stf-body">
                      <div className="stf-col">
                        <div className="stf-prompt">
                          {question.imageUrl && <img src={question.imageUrl} alt={`Prompt for story ${idx + 1}`} />}
                          {(!question.imageUrl || (question.promptType === 'text' && question.promptText)) && (
                            <div className="stf-prompt-txt">{question.promptText || 'Story prompt'}</div>
                          )}
                          {question.points.length > 0 && (
                            <div className="stf-pts">
                              <small>Points to include</small>
                              <ul>{question.points.map((pt, pi) => <li key={pi}><FaCheckCircle size={11} />{pt}</li>)}</ul>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="stf-col">
                      <div className="stf-sec stf-story">
                        <div className="stf-sec-h"><FaUserEdit size={12} /> Your story
                          <ListenBtn id={`${k}-story`} text={story} tone="#475569" />
                        </div>
                        <div className="stf-sec-t">{story || <em style={{ color: PAGE_GRAY }}>No story was recorded for this prompt.</em>}</div>
                      </div>

                      <div className="stf-sec stf-fb">
                        <div className="stf-sec-h"><FaCommentDots size={12} /> AI Feedback
                          <ListenBtn id={`${k}-fb`} text={fb?.feedback || ''} tone="#ea580c" />
                        </div>
                        <div className="stf-sec-t">{fb?.feedback}</div>
                      </div>
                      </div>

                      <div className="stf-col">
                      {fb?.breakdown && (
                        <div className="stf-bd">
                          <small>Score breakdown</small>
                          {([['Grammar', fb.breakdown.grammar], ['Sentence structure', fb.breakdown.structure], ['Creativity & points', fb.breakdown.creativity], ['Completeness', fb.breakdown.completeness]] as [string, number][]).map(([lbl, v]) => (
                            <div key={lbl} className="stf-bd-row">
                              <span>{lbl}</span><b>{v}<em>/25</em></b>
                              <i><u style={{ width: `${(v / 25) * 100}%`, background: scoreTone(v * 4).c }} /></i>
                            </div>
                          ))}
                        </div>
                      )}

                      {fb && fb.mistakes.length > 0 && (
                        <div className="stf-sec stf-mis">
                          <div className="stf-sec-h"><FaExclamationTriangle size={11} /> Mistakes to improve
                            <ListenBtn id={`${k}-mis`} text={fb.mistakes.map((m, i) => `${i + 1}. ${m}`).join(' ')} tone="#dc2626" />
                          </div>
                          <ul>
                            {fb.mistakes.map((m, mi) => (
                              <li key={mi}><FaTimesCircle size={12} color="#dc2626" style={{ marginTop: 3, flexShrink: 0 }} />{m}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {fb?.sampleAnswer && (
                        <div className="stf-sec stf-ok">
                          <div className="stf-sec-h"><FaLightbulb size={12} /> Sample answer
                            <ListenBtn id={`${k}-ans`} text={fb.sampleAnswer} tone="#16a34a" />
                          </div>
                          <div className="stf-sec-t">{fb.sampleAnswer}</div>
                        </div>
                      )}
                      {!fb?.sampleAnswer && !(fb && fb.mistakes.length > 0) && (
                        <div className="stf-empty">No mistakes or sample answer for this story.</div>
                      )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </>
          )}
          <div className="stf-foot">
            <button className="stf-done" onClick={closeAll} disabled={loadingFeedback}>Done</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    // Full-page takeover — same pattern as the other LSRW sections and
    // Final Assessment's live exam rounds (a plain fixed div, not a
    // react-bootstrap Modal), so there's no backdrop/z-index stacking to fight.
    <div style={{ position: 'fixed', inset: 0, zIndex: 999999, background: PAGE_BG, overflowY: 'auto' }}>
      <button
        onClick={onClose}
        aria-label="Close"
        style={{
          position: 'fixed', top: 14, right: 20, zIndex: 1,
          width: 32, height: 32, borderRadius: 8, border: `1px solid ${PAGE_BORDER}`, background: CARD_BG,
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}
      >
        <FaTimes size={13} color={PAGE_GRAY} />
      </button>
      <div style={{ padding: '56px 24px 20px', fontFamily: '"Segoe UI", system-ui, sans-serif' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20, alignItems: 'stretch' }}>

          {/* ── Main Column ─────────────────────────────── */}
          <div>
            <div style={{ background: CARD_BG, border: `1px solid ${PAGE_BORDER}`, borderRadius: 14, padding: '16px 20px', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ color: ORANGE, fontWeight: 800, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaBookOpen size={14} /> Story Telling
                  {practiceMode && (
                    <span style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #16a34a44', borderRadius: 20, padding: '3px 12px', fontSize: 11, fontWeight: 700 }}>
                      PRACTICE — not scored or saved
                    </span>
                  )}
                </span>
                <span style={{ background: '#fff7ed', color: ORANGE, border: '1px solid #fed7aa', borderRadius: 20, padding: '3px 12px', fontSize: 11, fontWeight: 700 }}>{MARKS_TOTAL} Marks</span>
              </div>
              <p style={{ color: PAGE_GRAY, fontSize: 13, margin: '0 0 14px' }}>
                {q.promptType === 'image' || q.imageUrl || q.imagePending
                  ? 'Look at the picture and the points given below. Use your imagination to tell a creative and meaningful story out loud.'
                  : 'Look at the given prompt and the points below. Use your imagination to tell a creative and meaningful story out loud.'}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: 20, marginBottom: 16, alignItems: 'stretch' }}>
                <div>
                  {q.promptType === 'image' ? (
                    <>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: PAGE_TEXT, marginBottom: 6 }}>Prompt Image</div>
                      {q.imageUrl ? (
                        <div style={{ width: '100%', borderRadius: 12, overflow: 'hidden', lineHeight: 0 }}>
                          <img src={q.imageUrl} alt="" style={{ display: 'block', width: '100%', maxHeight: 260, objectFit: 'contain' }} />
                        </div>
                      ) : (
                        <div style={{
                          border: `1.5px dashed ${PAGE_BORDER}`, borderRadius: 12, background: PAGE_BG,
                          minHeight: 160, display: 'flex', flexDirection: 'column' as const, alignItems: 'center', justifyContent: 'center', gap: 8, color: PAGE_GRAY,
                        }}>
                          <FaImage size={26} />
                          <span style={{ fontSize: 12 }}>Prompt image placeholder — Question {current}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 12, padding: q.imageUrl || q.imagePending ? '12px 14px' : '16px 18px', height: '100%', display: 'flex', flexDirection: 'column' as const }}>
                      {q.imageUrl ? (
                        <div style={{ width: '100%', borderRadius: 10, overflow: 'hidden', lineHeight: 0, marginBottom: 10, background: '#fff' }}>
                          <img src={q.imageUrl} alt="" style={{ display: 'block', width: '100%', maxHeight: 240, objectFit: 'contain' }} />
                        </div>
                      ) : q.imagePending && (
                        <div style={{ width: '100%', height: 200, borderRadius: 10, marginBottom: 10, background: '#fff', border: '1.5px dashed #fed7aa', display: 'flex', flexDirection: 'column' as const, alignItems: 'center', justifyContent: 'center', gap: 8, color: ORANGE, fontSize: 12.5, fontWeight: 600 }}>
                          <style>{'@keyframes stf-spin{to{transform:rotate(360deg)}}'}</style>
                          <FaSpinner size={22} style={{ animation: 'stf-spin 1s linear infinite' }} />
                          Creating the picture for this story…
                          <small style={{ color: PAGE_GRAY, fontWeight: 500 }}>Read the prompt and points meanwhile. It appears here in under a minute.</small>
                        </div>
                      )}
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: ORANGE, marginBottom: q.imageUrl || q.imagePending ? 4 : 8 }}>Concept Name</div>
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                        <div style={{ fontSize: 14.5, color: '#1e293b', fontWeight: 600, lineHeight: 1.6 }}>{q.promptText}</div>
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: 36 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: PAGE_TEXT, marginBottom: 8 }}>Points to Include (You may use your own ideas as well)</div>
                  <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 6 }}>
                    {q.points.map((p) => (
                      <div key={p} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: PAGE_TEXT }}>
                        <FaCheckCircle size={11} color={ORANGE} style={{ marginTop: 3, flexShrink: 0 }} />
                        {p}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, alignItems: 'stretch' }}>
                {/* Recording Time */}
                <div style={{ border: `1px solid ${PAGE_BORDER}`, borderRadius: 12, padding: '12px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <FaMicrophone size={12} color={ORANGE} />
                      <span style={{ fontWeight: 700, fontSize: 13, color: PAGE_TEXT }}>Recording Time</span>
                    </div>
                    {recording ? (
                      (() => {
                        const remaining = Math.max(0, q.timeLimit - recordSeconds)
                        const radius = 15
                        const circumference = 2 * Math.PI * radius
                        const progress = Math.min(1, recordSeconds / q.timeLimit)
                        const low = remaining <= 5
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 2 }}>
                            <svg width={36} height={36} style={{ transform: 'rotate(-90deg)' }}>
                              <circle cx={18} cy={18} r={radius} fill="none" stroke={PAGE_BORDER} strokeWidth={3} />
                              <circle
                                cx={18} cy={18} r={radius} fill="none" stroke={low ? '#dc2626' : ORANGE} strokeWidth={3}
                                strokeDasharray={circumference} strokeDashoffset={circumference * progress}
                                strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }}
                              />
                            </svg>
                            <span style={{ fontSize: 10.5, fontWeight: 700, color: low ? '#dc2626' : ORANGE }}>{fmtTime(remaining)}</span>
                          </div>
                        )
                      })()
                    ) : (
                      <span style={{ fontSize: 11.5, color: PAGE_GRAY }}>Max Time <strong style={{ color: ORANGE }}>{fmtTime(q.timeLimit)}</strong></span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: PAGE_GRAY, marginBottom: 10 }}>You have {q.timeLimit} seconds to tell your story.</div>

                  <div style={{ background: PAGE_BG, border: `1px solid ${PAGE_BORDER}`, borderRadius: 10, padding: '10px 16px', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 2, height: 22, justifyContent: 'center' }}>
                      {Array.from({ length: 48 }, (_, i) => {
                        const active = recording && i < Math.round((recordSeconds / q.timeLimit) * 48)
                        const h = 6 + ((i * 37) % 16)
                        return <span key={i} style={{ width: 3, height: h, borderRadius: 2, background: active ? ORANGE : PAGE_BORDER, flexShrink: 0 }} />
                      })}
                    </div>
                    <div style={{ textAlign: 'center' as const, fontSize: 11.5, color: PAGE_GRAY, marginTop: 4 }}>
                      {fmtTime(recordSeconds)} / {fmtTime(q.timeLimit)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 4 }}>
                    <button
                      onClick={toggleRecording}
                      disabled={lockedQuestions[current]}
                      style={{
                        width: 44, height: 44, borderRadius: '50%', border: 'none',
                        cursor: lockedQuestions[current] ? 'not-allowed' : 'pointer',
                        background: lockedQuestions[current] ? PAGE_BORDER : recording ? '#dc2626' : ORANGE,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: recording ? '0 0 0 6px rgba(220,38,38,0.15)' : 'none',
                      }}
                    >
                      <FaMicrophone size={16} color={lockedQuestions[current] ? PAGE_GRAY : '#fff'} />
                    </button>
                    <span style={{ fontSize: 11.5, color: PAGE_GRAY }}>
                      {recording
                        ? 'Recording… click to stop'
                        : lockedQuestions[current]
                          ? 'Attempt used — one recording per question'
                          : 'Click the mic and tell your story'}
                    </span>
                  </div>
                </div>

                {/* Speech to Text */}
                <div style={{ border: `1px solid ${PAGE_BORDER}`, borderRadius: 12, padding: '12px 16px', display: 'flex', flexDirection: 'column' as const }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <FaFont size={12} color={ORANGE} />
                    <span style={{ fontWeight: 700, fontSize: 13, color: PAGE_TEXT }}>Speech to Text</span>
                    {recording && (
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#dc2626', animation: 'lsrw-pulse 1s infinite' }} />
                    )}
                  </div>
                  <div style={{ flex: 1, background: PAGE_BG, border: `1px solid ${PAGE_BORDER}`, borderRadius: 10, padding: '12px 14px', minHeight: 100, fontSize: 12.5, color: PAGE_TEXT, lineHeight: 1.6, overflowY: 'auto' as const }}>
                    {transcripts[current] ? (
                      `"${transcripts[current]}"`
                    ) : (
                      <span style={{ color: PAGE_GRAY, fontStyle: 'italic' as const }}>
                        {recording ? 'Listening…' : 'Your spoken story will appear here as text once you start recording.'}
                      </span>
                    )}
                  </div>
                  <style>{`@keyframes lsrw-pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }`}</style>
                </div>
              </div>
            </div>

            {/* Prev / Next */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
              <button
                onClick={() => goTo(current - 1)}
                disabled={current === 1 || recording}
                style={{ display: 'flex', alignItems: 'center', gap: 8, background: CARD_BG, border: `1px solid ${PAGE_BORDER}`, borderRadius: 10, padding: '10px 18px', fontSize: 13, fontWeight: 700, color: (current === 1 || recording) ? '#94a3b8' : PAGE_TEXT, cursor: (current === 1 || recording) ? 'not-allowed' : 'pointer' }}
              >
                <FaArrowLeft size={11} /> Previous Question
              </button>
              {isLastQuestion ? (
                <button
                  onClick={finishSection}
                  disabled={recording || !lockedQuestions[current]}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, background: ORANGE, border: 'none', borderRadius: 10, padding: '10px 22px', fontSize: 13, fontWeight: 700, color: '#fff', cursor: (recording || !lockedQuestions[current]) ? 'not-allowed' : 'pointer', opacity: (recording || !lockedQuestions[current]) ? 0.6 : 1 }}
                >
                  <FaPaperPlane size={12} /> {practiceMode ? 'See Feedback' : 'Submit Section'}
                </button>
              ) : (
                <button
                  onClick={nextQuestion}
                  disabled={recording || !lockedQuestions[current]}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, background: ORANGE, border: 'none', borderRadius: 10, padding: '10px 20px', fontSize: 13, fontWeight: 700, color: '#fff', cursor: (recording || !lockedQuestions[current]) ? 'not-allowed' : 'pointer', opacity: (recording || !lockedQuestions[current]) ? 0.6 : 1 }}
                >
                  Next Question <FaArrowRight size={11} />
                </button>
              )}
            </div>

            {/* Live proctoring violations */}
            {!practiceMode && (
              <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 14, padding: '12px 20px', marginTop: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <FaExclamationTriangle size={12} color="#dc2626" />
                  <span style={{ fontWeight: 700, fontSize: 12.5, color: '#dc2626' }}>Proctoring — Live Violations</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
                  {[
                    ['Tab Switches', proctor.violationCount],
                    ['Looking Away', gaze.violationCount],
                    ['Head Turned', gaze.headViolationCount],
                    ['Face Covered', gaze.maskViolationCount],
                    ['Face Not Visible', gaze.noFaceViolationCount],
                  ].map(([label, count]) => (
                    <span key={label as string} style={{
                      background: (count as number) > 0 ? '#fee2e2' : CARD_BG,
                      border: `1px solid ${(count as number) > 0 ? '#fca5a5' : PAGE_BORDER}`,
                      color: (count as number) > 0 ? '#dc2626' : PAGE_GRAY,
                      borderRadius: 20, padding: '6px 10px', fontSize: 11.5, fontWeight: 700,
                      textAlign: 'center' as const,
                    }}>
                      {label}: {count}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Sidebar ────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 16 }}>
            <div style={{ position: 'sticky', top: 56, zIndex: 2, background: CARD_BG, border: `1px solid ${PAGE_BORDER}`, borderRadius: 14, padding: '16px 18px', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, color: PAGE_TEXT, marginBottom: 14 }}>Question Navigator</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 14 }}>
                {QUESTIONS.map((qq) => {
                  const st = stateOf(qq.number)
                  const style = st === 'current'
                    ? { bg: ORANGE, color: '#fff', border: ORANGE }
                    : st === 'answered'
                      ? { bg: CARD_BG, color: '#22c55e', border: '#22c55e' }
                      : { bg: CARD_BG, color: PAGE_TEXT, border: PAGE_BORDER }
                  return (
                    <button
                      key={qq.number}
                      onClick={() => goTo(qq.number)}
                      style={{
                        width: 32, height: 32, borderRadius: '50%', border: `1.5px solid ${style.border}`,
                        background: style.bg, color: style.color, fontSize: 12, fontWeight: 700, cursor: recording ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {qq.number}
                    </button>
                  )
                })}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: '4px 14px', fontSize: 11, color: PAGE_GRAY }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: CARD_BG, border: `1px solid ${PAGE_BORDER}`, display: 'inline-block' }} /> Not Visited</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: ORANGE, display: 'inline-block' }} /> In Progress</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: CARD_BG, border: '1px solid #22c55e', display: 'inline-block' }} /> Answered</span>
              </div>
            </div>

            {/* Camera / face proctoring preview — identical wiring AND sizing
                to the other LSRW sections. Pinned to the bottom of the
                stretched sidebar column (margin-top: auto) so its bottom
                edge lines up with the main column's Proctoring — Live
                Violations panel, whatever the question count. */}
            {!practiceMode && (
              <div style={{
                marginTop: 'auto', width: '100%',
                background: CARD_BG, border: `1px solid ${PAGE_BORDER}`, borderRadius: 14, padding: '12px',
                boxShadow: '0 1px 4px rgba(0,0,0,0.03)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, padding: '0 4px' }}>
                  <FaShieldAlt size={13} color={ORANGE} />
                  <span style={{ fontWeight: 700, fontSize: 12.5, color: PAGE_TEXT }}>Proctoring Camera</span>
                </div>
                {cameraError ? (
                  <div style={{ display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 8, padding: '20px 8px', color: PAGE_GRAY, fontSize: 11.5, textAlign: 'center' as const }}>
                    <FaVideoSlash size={20} />
                    {cameraError}
                  </div>
                ) : (
                  <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', background: '#111' }}>
                    <video ref={setVideoEl} autoPlay muted playsInline style={{ width: '100%', display: 'block' }} />
                    {gaze.isReady && (
                      <GazeScanOverlay
                        landmarks={gaze.landmarks}
                        faceDetected={gaze.faceDetected}
                        direction={gaze.direction}
                        isLookingAway={gaze.isLookingAway}
                        violationCount={gaze.violationCount}
                        lookAwaySeconds={gaze.lookAwaySeconds}
                        headDirection={gaze.headDirection}
                        isHeadTurned={gaze.isHeadTurned}
                        headViolationCount={gaze.headViolationCount}
                        headAwaySeconds={gaze.headAwaySeconds}
                        maskDetected={gaze.maskDetected}
                        maskViolationCount={gaze.maskViolationCount}
                        maskAwaySeconds={gaze.maskAwaySeconds}
                        widen={1}
                      />
                    )}
                  </div>
                )}
                {!cameraError && (
                  <div style={{ fontSize: 10.5, color: PAGE_GRAY, marginTop: 8, textAlign: 'center' as const }}>
                    {faceViolationCount > 0 ? `${faceViolationCount} face violation(s) detected` : 'Face tracking active'}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default StoryTellingModal
