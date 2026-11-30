import GazeScanOverlay from "@/app/student/self-interview/components/GazeScanOverlay"
import React, { useEffect, useRef, useState } from "react"
import { Spinner } from "react-bootstrap"
import Editor from "@monaco-editor/react"
import { FiPlay } from "react-icons/fi"
import { FaFlask } from "react-icons/fa"
import {
  ConsolePanel, ExamIdeStyles, EditorThemeSwitch, useEditorMode, defineExamEditorThemes, examEditorTheme,
  monacoLanguage, LANGUAGES, DEFAULT_CODE, isSupportedLanguage,
  type RunCase, type JudgeResult, type TestCaseResult,
} from "./codeChallenge/examIde"
import { useAuthContext } from "@/context/useAuthContext"
import { useGazeDetection } from "@/app/student/self-interview/components/useGazeDetection"

type Props = {
  examId: string
  duration?: number
  onSubmit?: () => void
  forceSubmitRef?: React.MutableRefObject<() => void>
  // Tab-switch/window-blur/fullscreen-exit count from the page-level
  // useProctorGuard — folded into the submission so every violation type
  // ends up stored against this attempt, not just face/gaze ones.
  tabSwitchViolationCount?: number
  // Call right before requesting camera/mic — the resulting permission
  // bubble steals window focus and can force fullscreen to exit, which
  // would otherwise be mistaken for the student tabbing away.
  onBeforeCameraRequest?: () => void
  // One-sitting exams: every part of the exam, shown as steps in the top bar
  // (done: which of that part's questions are answered, for its question boxes)
  examParts?: { roundType: string; letter: string; name: string; state: 'done' | 'current' | 'next'; count?: number; done?: boolean[] }[]
  // One-sitting exams: tells the page which of this part's questions are answered
  onProgress?: (done: boolean[]) => void
  // One-sitting exams: move to another unfinished part without submitting this one
  onSwitchPart?: (roundType: string) => void
  // One-sitting exams: the Submit button submits the whole exam (the page asks to confirm)
  onRequestExamSubmit?: () => void
  // Submit this part straight after loading its saved draft (the page submits every part this way)
  autoSubmit?: boolean
  // A manual submit failed — the page stops its "submitting the exam" progress
  onSubmitFailed?: () => void
  // Set by this part: submits it as the student's own, confirmed submit
  examSubmitRef?: React.MutableRefObject<() => void>
  // One-sitting exams: the exam's single clock (epoch ms) — used instead of this part's own time
  examDeadline?: number
}

type Option = {
  key: string
  text: string
}

type Question = {
  id: string
  text: string
  questionType: 'MCQ' | 'FILL' | 'CODE'
  options: Option[]
  // Programming questions: worked examples shown to the student, and how many more are hidden
  examples?: { input: string; expectedOutput: string }[]
  hiddenTestCount?: number
}

// Programming questions use the same languages as the Coding part (the ones the judge runs
// reliably); anything else saved earlier falls back to JavaScript.
const codeLanguageOf = (lang?: string | null) => (isSupportedLanguage(lang) ? (lang as string) : 'javascript')
const starterCode = (lang: string) => DEFAULT_CODE[lang] || DEFAULT_CODE.javascript
// The Testcase tab starts with the question's worked examples
const examplesToCases = (q: Question): RunCase[] =>
  (q.examples || []).map(ex => ({ input: ex.input || '', expected: ex.expectedOutput || '', original: ex.input || '' }))

export default function StudentQuiz({ examId, duration = 600, onSubmit, forceSubmitRef, tabSwitchViolationCount = 0, onBeforeCameraRequest, examParts, onSwitchPart, onRequestExamSubmit, autoSubmit, onSubmitFailed, examSubmitRef, examDeadline, onProgress }: Props) {
  const { user } = useAuthContext()
  const token = user?.token
  const API_BASE = import.meta.env.VITE_API_BASE_URL

  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [codeLanguages, setCodeLanguages] = useState<Record<string, string>>({})
  // Programming questions (same editor + console as the Coding part): the Testcase tab's
  // cases and the last run's result, per question
  const [runCasesByQ, setRunCasesByQ] = useState<Record<string, RunCase[]>>({})
  const [runResults, setRunResults] = useState<Record<string, JudgeResult | null>>({})
  const [runningQ, setRunningQ] = useState<string | null>(null)
  const [consoleOpen, setConsoleOpen] = useState(false)
  const [consoleMax, setConsoleMax] = useState(false)
  const [consoleTab, setConsoleTab] = useState<'testcase' | 'result'>('testcase')
  const [editorMode, changeEditorMode] = useEditorMode()
  // Ctrl + Enter in the editor runs the code (kept current each render)
  const runCodeRef = useRef<() => void>(() => { })
  const codeLanguagesRef = useRef(codeLanguages)
  const [timeLeft, setTimeLeft] = useState(duration)
  const [submitted, setSubmitted] = useState(false)
  const [showWarning, setShowWarning] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [showResumeBanner, setShowResumeBanner] = useState(false)

  const draftKey = `exam_draft_${user?.id}_${examId}`
  // Kept with the draft so leaving the part and coming back shows the same questions and time
  const questionsKey = `${draftKey}_questions`
  const timeKey = `${draftKey}_time`

  // Camera recording refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunks = useRef<Blob[]>([])
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  // State (not a plain ref) so the gaze-detection effect below — which
  // depends on this value — actually re-runs once the <video> node mounts.
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const answersRef = useRef(answers)
  const questionsRef = useRef(questions)
  const submittingRef = useRef(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    codeLanguagesRef.current = codeLanguages
  }, [codeLanguages])

  // Tell the page which questions are answered, so the other part's sidebar shows them too
  const onProgressRef = useRef(onProgress)
  onProgressRef.current = onProgress
  useEffect(() => {
    if (questions.length === 0) return
    onProgressRef.current?.(questions.map(x => answers[x.id] !== undefined && answers[x.id] !== ""))
  }, [questions, answers])

  // ── Gaze/head-pose proctoring (same detector as /student/self-interview) ──
  // Unlike tab-switch/window-blur (which shows a blocking modal and caps out
  // at 3 strikes with auto-submit), face-turn/eye-gaze violations are only
  // silently tallied here and sent up with the submission for admin review —
  // no popup, no cap, no effect on the exam flow itself.
  // Suspended while the student is typing a FILL answer — looking down at
  // the keyboard to type is expected, not a violation.
  // Reuses the visible recording preview's video element + stream (via
  // useExternalStream) rather than requesting a second independent camera
  // stream — mediapipe's Camera utility always does its own getUserMedia,
  // and most Windows webcams (Media Foundation) only allow one active
  // capture session, so a second concurrent request was silently failing
  // and gaze/head detection never started.
  const [isTypingAnswer, setIsTypingAnswer] = useState(false)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const gaze = useGazeDetection(videoEl, !!cameraStream && !submitted, isTypingAnswer, { useExternalStream: true })
  const faceViolationCount = gaze.violationCount + gaze.headViolationCount + gaze.maskViolationCount + gaze.noFaceViolationCount
  // handleSubmit may run from a setInterval closure captured well before the
  // latest counts, so submission reads this ref instead of the values above.
  const violationCountsRef = useRef({
    eyeViolationCount: 0,
    headViolationCount: 0,
    maskViolationCount: 0,
    noFaceViolationCount: 0,
    tabSwitchViolationCount: 0,
    faceViolationCount: 0,
  })
  useEffect(() => {
    violationCountsRef.current = {
      eyeViolationCount: gaze.violationCount,
      headViolationCount: gaze.headViolationCount,
      maskViolationCount: gaze.maskViolationCount,
      noFaceViolationCount: gaze.noFaceViolationCount,
      tabSwitchViolationCount,
      faceViolationCount,
    }
  }, [gaze.violationCount, gaze.headViolationCount, gaze.maskViolationCount, gaze.noFaceViolationCount, tabSwitchViolationCount, faceViolationCount])

  useEffect(() => {
    questionsRef.current = questions
  }, [questions])


  useEffect(() => {
    answersRef.current = answers
  }, [answers])

  // Auto-save draft to localStorage on every answer change
  useEffect(() => {
    if (submitted || (Object.keys(answers).length === 0 && Object.keys(codeLanguages).length === 0 && Object.keys(runResults).length === 0)) return
    // runResults: each programming question's latest run, shown again on coming back
    try { localStorage.setItem(draftKey, JSON.stringify({ answers, current, codeLanguages, runResults })) } catch { }
  }, [answers, current, codeLanguages, runResults])

  // Restore draft once questions are loaded
  useEffect(() => {
    if (questions.length === 0) return
    const saved = localStorage.getItem(draftKey)
    if (!saved) return
    try {
      const { answers: savedAnswers, current: savedCurrent, codeLanguages: savedLanguages, runResults: savedRuns } = JSON.parse(saved)
      if (savedRuns && typeof savedRuns === 'object') {
        setRunResults(savedRuns)
        const q0 = questions[Math.min(savedCurrent ?? 0, questions.length - 1)]
        if (q0 && savedRuns[q0.id]) { setConsoleOpen(true); setConsoleTab('result') }
      }
      const hasAnswers = savedAnswers && typeof savedAnswers === 'object' && Object.keys(savedAnswers).length > 0
      const hasLanguages = savedLanguages && typeof savedLanguages === 'object' && Object.keys(savedLanguages).length > 0
      if (hasAnswers || hasLanguages) {
        if (hasAnswers) setAnswers(savedAnswers)
        if (hasLanguages) setCodeLanguages(savedLanguages)
        setCurrent(Math.min(savedCurrent ?? 0, questions.length - 1))
        setShowResumeBanner(true)
        setTimeout(() => setShowResumeBanner(false), 4000)
      }
    } catch {
      localStorage.removeItem(draftKey)
    }
  }, [questions])

  useEffect(() => {
    if (questions.length > 0 && !cameraStream) {
      startCameraRecording()
    }
  }, [questions])

  useEffect(() => {
    if (!loading && videoEl && cameraStream) {
      videoEl.srcObject = cameraStream

      videoEl.play().catch(() => {
        console.log("Autoplay blocked")
      })
    }
  }, [cameraStream, loading, videoEl])

  // ================= CAMERA RECORDING =================
  const startCameraRecording = async () => {
    console.log("🎥 Starting camera...")
    try {
      onBeforeCameraRequest?.()
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: "user"
        },
        audio: true,
      })
      console.log("✅ Camera stream:", stream)

      setCameraStream(stream)
      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm'
      })
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunks.current.push(e.data)
        }
      }

      recorder.onstop = () => {
        const blob = new Blob(recordedChunks.current, { type: 'video/webm' })
        console.log('Recording completed, size:', blob.size)
      }

      recorder.start(1000)
      setIsRecording(true)
      setCameraError(null)
    } catch (err) {
      console.error("Camera error", err)
      setCameraError("Unable to access camera. Please ensure camera permissions are granted.")
    }
  }

  const stopCameraRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop()
    }

    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop())
    }

    setIsRecording(false)
  }

  // ================= FETCH QUESTIONS =================
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/assessment/round/${examId}?roundType=mcq`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        const data = await res.json()
        // The server says this part can't be taken now (e.g. it was already submitted) — never
        // show another part's content in its place
        if (!res.ok || (data.roundType && data.roundType !== 'mcq')) {
          throw new Error(data.message || 'This part is not available right now')
        }

        const formatted = (data.data || []).map((q: any) => ({
          id: q._id,
          text: q.text || q.question,
          questionType: q.questionType === 'FILL' || q.questionType === 'CODE' ? q.questionType : 'MCQ',
          options: q.options || [],
          examples: Array.isArray(q.examples) ? q.examples : [],
          hiddenTestCount: Number(q.hiddenTestCount) || 0,
        }))

        // Same questions as before if the student already opened this part (questions are sampled at random)
        let chosen = formatted
        try {
          const saved = JSON.parse(localStorage.getItem(questionsKey) || 'null')
          if (Array.isArray(saved) && saved.length > 0) chosen = saved
          else localStorage.setItem(questionsKey, JSON.stringify(formatted))
        } catch { }
        setQuestions(chosen)

        // Time left carries over when coming back to this part
        const savedTime = Number(localStorage.getItem(timeKey))
        if (examDeadline) setTimeLeft(Math.max(0, Math.ceil((examDeadline - Date.now()) / 1000)))
        else if (savedTime > 0) setTimeLeft(savedTime)
        else if (data.timeLimit) setTimeLeft(data.timeLimit)

        startCameraRecording()
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    if (token) fetchQuestions()

    return () => {
      stopCameraRecording()
    }
  }, [examId, token])

  // Remember the time left, so switching to another part and back doesn't reset it
  useEffect(() => {
    if (submitted || loading || questions.length === 0) return
    localStorage.setItem(timeKey, String(timeLeft))
  }, [timeLeft])

  // ================= TIMER =================
  useEffect(() => {
    if (submitted) return

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        // One-sitting exam: read the exam's clock (keeps running while other parts are open)
        const next = examDeadline ? Math.max(0, Math.ceil((examDeadline - Date.now()) / 1000)) : prev - 1
        if (prev > 300 && next <= 300) setShowWarning(true)

        if (next <= 0) {
          clearInterval(timer)

          console.log("⏰ Timer ended - triggering auto submit")

          setTimeout(() => {
            console.log("⏳ Delayed submit after timer")
            handleSubmit(true)
          }, 300)

          return 0
        }

        return next
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [submitted, questions])

  // ================= SELECT OPTION =================
  const selectOption = (key: string) => {
    if (submitted) return

    const q = questions[current]

    if (!q) {
      console.error("❌ Question not found at index:", current)
      return
    }

    console.log("🟢 Selecting Answer:", {
      questionId: q.id,
      selected: key,
      currentIndex: current
    })

    setAnswers(prev => {
      const updated = {
        ...prev,
        [q.id]: key
      }

      console.log("🧠 Updated Answers State:", updated)
      return updated
    })
  }

  // ================= SUBMIT =================
  const handleSubmit = async (auto = false, isViolation = false) => {
    if (submitted || submittingRef.current) return

    submittingRef.current = true
    setSubmitting(true)

    console.log("🚀 Submit triggered | auto:", auto)

    console.log("📊 Questions at submit:", questions)
    console.log("🧠 Answers state:", answersRef.current)

    const latestQuestions = questionsRef.current || []

    // 🚫 Important fix: release lock if blocked here. A one-sitting exam's automatic submit still
    // goes through (scored 0) when the questions couldn't load, so the whole exam gets submitted.
    if (latestQuestions.length === 0 && !autoSubmit) {
      console.error("❌ No questions available. Skipping submit.")
      submittingRef.current = false
      setSubmitting(false)
      return
    }

    stopCameraRecording()

    try {
      let recordingUrl = ""

      /* =========================
         1. UPLOAD VIDEO (S3)
      ========================= */
      if (recordedChunks.current.length > 0) {
        console.log("📹 Uploading recorded video...")

        const blob = new Blob(recordedChunks.current, { type: "video/webm" })
        const fileName = `quiz_${Date.now()}.webm`

        const presignRes = await fetch(`${API_BASE}/api/assessment/presign/session`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fileName,
            fileType: "video/webm",
          }),
        })

        if (!presignRes.ok) {
          throw new Error("Failed to get upload URL")
        }

        const presignData = await presignRes.json()

        if (!presignData?.uploadUrl || !presignData?.fileUrl) {
          throw new Error("Invalid presign response")
        }

        const uploadRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": "video/webm",
          },
          body: blob,
        })

        if (!uploadRes.ok) {
          throw new Error("Video upload failed")
        }

        recordingUrl = presignData.fileUrl
        console.log("✅ Video uploaded:", recordingUrl)
      }

      /* =========================
         2. FORMAT ANSWERS
      ========================= */

      const latestAnswers = { ...answersRef.current }

      const formattedAnswers = latestQuestions.map((q) => ({
        qid: q.id,
        questionText: q.text,
        textAnswer: latestAnswers[q.id] || "",
        ...(q.questionType === 'CODE' ? {
          type: 'code',
          codeAnswer: latestAnswers[q.id] || "",
          language: codeLanguageOf(codeLanguagesRef.current[q.id]),
        } : {}),
        mediaPath: "",
        mediaType: "none",
        rating: 0,
        feedback: ""
      }))

      console.log("📦 Final Answers Payload:", formattedAnswers)

      // 🚫 Prevent empty submit
      if (formattedAnswers.length === 0 && !autoSubmit) {
        console.error("❌ No answers found. Blocking API call.")
        submittingRef.current = false
        setSubmitting(false)
        alert("No answers captured. Please try again.")
        return
      }

      /* =========================
         3. SUBMIT ROUND
      ========================= */

      console.log("📡 Sending API request...")

      const submitRes = await fetch(`${API_BASE}/api/assessment/complete-round`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          examId,
          roundType: "mcq",
          answers: formattedAnswers,
          sessionMediaUrl: recordingUrl,
          submittedAt: new Date(),
          autoSubmitted: auto,
          violationAutoSubmit: isViolation,
          ...violationCountsRef.current,
        }),
      })

      if (!submitRes.ok) {
        const errText = await submitRes.text()
        console.error("❌ API Error Response:", errText)
        let serverMessage = ""
        try { serverMessage = JSON.parse(errText)?.message || "" } catch { }
        throw new Error(serverMessage || "Failed to submit exam")
      }

      console.log("✅ Submit success")

      localStorage.removeItem(draftKey)
      localStorage.removeItem(questionsKey)
      localStorage.removeItem(timeKey)
      setSubmitted(true)

    } catch (err: any) {
      console.error("❌ Submit Error:", err)
      submittingRef.current = false
      setSubmitting(false)
      // A manual submit that failed keeps the student in the round so they can try again —
      // moving on would record the round with no answers. Time-up / violation submits still move on.
      if (!auto) {
        alert(`Your answers could not be submitted${err?.message ? ` (${err.message})` : ""}. Please check your connection and click Submit again.`)
        startCameraRecording()
        onSubmitFailed?.()
        return
      }
    } finally {
      // ✅ ALWAYS RUN (success or error)
      submittingRef.current = false
      setSubmitting(false)
    }

    onSubmit?.()
  }

  if (forceSubmitRef) {
    forceSubmitRef.current = () => handleSubmit(true, true)
  }
  const handleSubmitRef = useRef(handleSubmit)
  handleSubmitRef.current = handleSubmit
  // The page's "submit the whole exam" for this part (not a violation; a failure is reported back)
  if (examSubmitRef) examSubmitRef.current = () => handleSubmit(false)

  // Auto submit: once the questions and the saved draft are loaded (or failed to load), submit straight away
  useEffect(() => {
    if (!autoSubmit || loading || (questions.length === 0 && !error) || submitted) return
    const t = setTimeout(() => handleSubmitRef.current(true), 900)
    return () => clearTimeout(t)
  }, [autoSubmit, loading, questions.length, error])

  const formatTime = (t: number) => {
    const m = Math.floor(t / 60)
    const s = t % 60
    return `${m}:${s.toString().padStart(2, "0")}`
  }

  // ================= UI =================
  if (loading) return (
    <div className="d-flex justify-content-center align-items-center" style={{ height: "100vh", background: "#000" }}>
      <Spinner animation="border" variant="light" />
    </div>
  )

  if (error) return (
    <div style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "#0b0d10", color: "#e9ecf1" }}>
      <div style={{ width: "min(440px, 100%)", padding: "28px 26px 22px", border: "1px solid #262b33", borderRadius: 16, background: "#13161b", textAlign: "center" }}>
        <h3 style={{ margin: "0 0 8px", color: "#fff", fontSize: 19, fontWeight: 750 }}>
          {/already completed/i.test(error) ? "This part is already submitted" : "This part can't be opened"}
        </h3>
        <p style={{ margin: 0, color: "#a3abb8", fontSize: 14, lineHeight: 1.55 }}>
          {/already completed/i.test(error) ? "Your answers for this part were already received." : error}
        </p>
        {onSubmit && (
          <button onClick={() => onSubmit()} style={{ marginTop: 20, width: "100%", height: 44, border: 0, borderRadius: 11, background: "#ff7a1a", color: "#fff", fontSize: 15, fontWeight: 750, cursor: "pointer" }}>
            Continue
          </button>
        )}
      </div>
    </div>
  )

  if (submitting) return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        background: "#000000",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "column",
        zIndex: 9999,
        backdropFilter: "blur(0px)",
      }}
    >
      {/* Professional custom spinner with orange accent */}
      <div
        style={{
          width: "64px",
          height: "64px",
          border: "3px solid rgba(255, 255, 255, 0.1)",
          borderTop: "3px solid #ff6b35",
          borderRight: "3px solid rgba(255, 107, 53, 0.4)",
          borderRadius: "50%",
          animation: "spinnerRotate 0.8s cubic-bezier(0.68, -0.55, 0.265, 1.55) infinite",
          boxShadow: "0 0 12px rgba(255, 107, 53, 0.3)",
        }}
      />

      <p
        style={{
          color: "#ffffff",
          marginTop: "24px",
          fontSize: "1rem",
          fontWeight: 500,
          letterSpacing: "0.3px",
          background: "rgba(255, 107, 53, 0.1)",
          padding: "8px 20px",
          borderRadius: "40px",
          backdropFilter: "blur(4px)",
        }}
      >
        {timeLeft === 0
          ? "⏰ Time's up! Submitting..."
          : "Submitting your exam..."}
      </p>

      {/* Optional subtle loading dots indicator */}
      <div
        style={{
          display: "flex",
          gap: "6px",
          marginTop: "12px",
        }}
      >
        <span
          style={{
            width: "6px",
            height: "6px",
            backgroundColor: "#ff6b35",
            borderRadius: "50%",
            animation: "dotPulse 1.4s ease-in-out infinite",
            animationDelay: "0s",
          }}
        />
        <span
          style={{
            width: "6px",
            height: "6px",
            backgroundColor: "#ff6b35",
            borderRadius: "50%",
            animation: "dotPulse 1.4s ease-in-out infinite",
            animationDelay: "0.2s",
          }}
        />
        <span
          style={{
            width: "6px",
            height: "6px",
            backgroundColor: "#ff6b35",
            borderRadius: "50%",
            animation: "dotPulse 1.4s ease-in-out infinite",
            animationDelay: "0.4s",
          }}
        />
      </div>

      <style>{`
      @keyframes spinnerRotate {
        0% {
          transform: rotate(0deg);
        }
        100% {
          transform: rotate(360deg);
        }
      }
      
      @keyframes dotPulse {
        0%, 60%, 100% {
          transform: scale(1);
          opacity: 0.4;
        }
        30% {
          transform: scale(1.2);
          opacity: 1;
        }
      }
    `}</style>
    </div>
  )

  const q = questions[current]
  if (!q) return null
  const answeredCount = questions.filter(x => answers[x.id] !== undefined && answers[x.id] !== "").length
  const unanswered = questions.length - answeredCount
  const timeTone = timeLeft <= 60 ? "danger" : timeLeft <= 300 ? "warn" : "ok"
  const isLast = current === questions.length - 1
  // Programming questions: same editor, toolbar and console as the Coding part
  const codeLang = codeLanguageOf(codeLanguages[q.id])
  const codeValue = answers[q.id] ?? starterCode(codeLang)
  const runCases = runCasesByQ[q.id] ?? examplesToCases(q)
  const runResult = runResults[q.id] ?? null
  const isRunning = runningQ === q.id
  const changeCodeLanguage = (language: string) => {
    const qid = q.id
    codeLanguagesRef.current = { ...codeLanguagesRef.current, [qid]: language }
    setCodeLanguages(prev => ({ ...prev, [qid]: language }))
    // Swap in the new language's starter only while the code is still empty / a starter, so
    // switching never throws away code the student wrote
    const cur = (answers[qid] ?? '').trim()
    if (!cur || Object.values(DEFAULT_CODE).some(s => s.trim() === cur)) {
      setAnswers(prev => ({ ...prev, [qid]: starterCode(language) }))
    }
  }
  // Run the code once per input, one at a time (no challengeId, so the judge uses this stdin)
  const execCode = async (stdin: string) => {
    const res = await fetch(`${API_BASE}/api/judge/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ language: codeLang, code: codeValue, stdin }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || `Execution failed (${res.status})`)
    return data
  }
  // Run: every case in the Testcase tab. Cases still holding an example's input are checked
  // against its expected output; edited / own ones just show the output.
  // Run tests: every worked example, all checked.
  const runProgram = async (mode: 'run' | 'tests') => {
    if (runningQ) return
    const qid = q.id
    const cases: RunCase[] = mode === 'tests' ? examplesToCases(q) : runCases
    setRunningQ(qid)
    setConsoleOpen(true)
    setConsoleTab('result')
    const save = (r: JudgeResult) => setRunResults(prev => ({ ...prev, [qid]: r }))
    try {
      if (cases.length === 0) {
        const d = await execCode('')
        save({ success: !!d.success, stdout: d.stdout || '', stderr: d.stderr || '', exitCode: d.exitCode || 0, tests: [] })
        return
      }
      const tests: TestCaseResult[] = []
      let stderr = ''
      let exitCode = 0
      for (let i = 0; i < cases.length; i++) {
        const c = cases[i]
        const d = await execCode(c.input)
        const actual = String(d.stdout || '').trim()
        const hasExpected = !c.custom && c.original === c.input && c.expected != null
        if (d.stderr && !stderr) { stderr = d.stderr; exitCode = d.exitCode || 1 }
        tests.push({
          name: mode === 'tests' ? `Example ${i + 1}` : `Case ${i + 1}`,
          passed: hasExpected ? actual === (c.expected || '').trim() : !d.stderr,
          checked: hasExpected,
          stdout: actual,
          actual,
          expected: hasExpected ? c.expected : undefined,
          input: c.input,
          type: 'positive',
        })
      }
      save({ success: tests.every(t => t.passed), stdout: '', stderr, exitCode, tests })
    } catch (err: any) {
      save({ success: false, stdout: '', stderr: err.message || 'Could not run the code', exitCode: 1, tests: [] })
    } finally {
      setRunningQ(null)
    }
  }
  runCodeRef.current = () => { if (!submitted) runProgram('run') }

  const typeTag = q.questionType === 'FILL'
    ? { label: "Fill in the blank", cls: "fill" }
    : q.questionType === 'CODE'
      ? { label: "Programming", cls: "code" }
      : { label: "Multiple choice", cls: "mcq" }

  return (
    <div className="sq">
      <ExamIdeStyles />
      {/* ── Top bar ── */}
      <div className="sq-top">
        <div className="sq-top-left">
          {examParts ? (
            <div className="sq-parts" aria-label="Exam parts">
              {examParts.map((pt, i) => (
                <React.Fragment key={pt.letter}>
                  {i > 0 && <span className="sq-parts-sep">›</span>}
                  {pt.state === 'next' && onSwitchPart ? (
                    <button type="button" className={`sq-part next switchable`} onClick={() => onSwitchPart(pt.roundType)} title={`Go to Part ${pt.letter} — your answers here stay saved`}>
                      <b>{pt.letter}</b> {pt.name}
                    </button>
                  ) : (
                    <span className={`sq-part ${pt.state}`}>
                      <b>{pt.state === 'done' ? '✓' : pt.letter}</b> {pt.name}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <span className="sq-brand">Aptitude Round</span>
          )}
          <span className="sq-top-sep" />
          <span className="sq-top-count">Question <b>{current + 1}</b> of {questions.length}</span>
        </div>
        <div className="sq-top-right">
          <div className={`sq-timer ${timeTone}`} role="timer" aria-live="off">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
            {formatTime(timeLeft)}
          </div>
          <button className="sq-btn danger" onClick={() => (onRequestExamSubmit ? onRequestExamSubmit() : setConfirmSubmit(true))} disabled={submitted}>
            {onRequestExamSubmit ? "Submit exam" : "Submit"}
          </button>
        </div>
      </div>

      <div className="sq-body">
        {/* ── Question ── */}
        <div className="sq-main">
          {q.questionType === 'CODE' ? (
            <div className="sq-ide">
              {/* Problem */}
              <div className="sq-ide-problem">
                {showResumeBanner && (
                  <div className="sq-note ok">Your earlier answers were restored — carry on from where you left off.</div>
                )}
                <div className="sq-qhead">
                  <span className="sq-qnum">Q{current + 1}</span>
                  <span className={`sq-tag ${typeTag.cls}`}>{typeTag.label}</span>
                </div>
                <h2 className="sq-ide-title">{q.text}</h2>

                <div className="sq-ide-io-note">
                  Read the input from <b>standard input</b> and print the answer to <b>standard output</b>.
                </div>

                {(q.examples || []).map((ex, i) => (
                  <div key={i} className="sq-example">
                    <div className="sq-example-head">Example {i + 1}</div>
                    <div className="sq-example-body">
                      <div><span>Input</span><pre>{ex.input || ' '}</pre></div>
                      <div><span>Output</span><pre className="ok">{ex.expectedOutput || ' '}</pre></div>
                    </div>
                  </div>
                ))}
                {(q.examples || []).length === 0 && (
                  <div className="sq-hint">No examples were provided for this question.</div>
                )}
                {(q.hiddenTestCount || 0) > 0 && (
                  <div className="sq-hint">+ {q.hiddenTestCount} hidden test case{q.hiddenTestCount === 1 ? '' : 's'} will also be used to grade your answer.</div>
                )}
              </div>

              {/* Code */}
              <div className="sq-ide-code">
                <div className="cc-toolbar">
                  <div className="cc-toolbar-left">
                    <select
                      className="cc-select"
                      value={codeLang}
                      onChange={e => changeCodeLanguage(e.target.value)}
                      disabled={submitted}
                      aria-label="Language"
                    >
                      {LANGUAGES.map(lang => <option key={lang.id} value={lang.id}>{lang.name}</option>)}
                    </select>
                    <button
                      className="cc-btn ghost sm"
                      disabled={submitted}
                      onClick={() => setAnswers(prev => ({ ...prev, [q.id]: starterCode(codeLang) }))}
                      title="Replace your code with the starter template"
                    >
                      Reset code
                    </button>
                  </div>
                  <div className="cc-toolbar-right">
                    <EditorThemeSwitch mode={editorMode} onChange={changeEditorMode} />
                    <button className="cc-btn ghost" onClick={() => runProgram('run')} disabled={!!runningQ || submitted}>
                      <FiPlay /> {isRunning ? 'Running…' : 'Run'}
                    </button>
                    <button className="cc-btn primary" onClick={() => runProgram('tests')} disabled={!!runningQ || submitted}>
                      <FaFlask /> {isRunning ? 'Testing…' : 'Run tests'}
                    </button>
                  </div>
                </div>

                <div className={'cc-editor ' + editorMode}>
                  <Editor
                    height="100%"
                    language={monacoLanguage(codeLang)}
                    theme={examEditorTheme(editorMode)}
                    beforeMount={defineExamEditorThemes}
                    value={codeValue}
                    onChange={value => {
                      if (submitted) return
                      setAnswers(prev => ({ ...prev, [q.id]: value || "" }))
                    }}
                    onMount={(editor, monaco) => {
                      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runCodeRef.current())
                      editor.onDidFocusEditorText(() => setIsTypingAnswer(true))
                      editor.onDidBlurEditorText(() => setIsTypingAnswer(false))
                    }}
                    options={{
                      readOnly: submitted,
                      minimap: { enabled: false },
                      fontSize: 14,
                      lineHeight: 22,
                      fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                      lineNumbers: 'on',
                      automaticLayout: true,
                      scrollBeyondLastLine: false,
                      wordWrap: "on",
                      padding: { top: 14, bottom: 14 },
                      renderLineHighlight: 'line',
                      cursorBlinking: 'smooth',
                      scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
                    }}
                  />
                </div>

                {/* Console: Testcase / Test Result tabs (a slim bar while collapsed) — same as the Coding part */}
                <div onFocus={() => setIsTypingAnswer(true)} onBlur={() => setIsTypingAnswer(false)} style={{ display: 'contents' }}>
                  <ConsolePanel
                    open={consoleOpen}
                    onToggle={() => setConsoleOpen(p => !p)}
                    maximized={consoleMax}
                    onToggleMax={() => setConsoleMax(p => !p)}
                    tab={consoleTab}
                    onTab={tabName => { setConsoleTab(tabName); setConsoleOpen(true) }}
                    cases={runCases}
                    onCasesChange={next => setRunCasesByQ(prev => ({ ...prev, [q.id]: next }))}
                    result={runResult}
                    isRunning={isRunning}
                    light={editorMode === 'light'}
                    readOnly={submitted}
                  />
                </div>
              </div>
            </div>
          ) : (
          <div className="sq-main-inner">
            {showResumeBanner && (
              <div className="sq-note ok">Your earlier answers were restored — carry on from where you left off.</div>
            )}

            <div className="sq-qhead">
              <span className="sq-qnum">Q{current + 1}</span>
              <span className={`sq-tag ${typeTag.cls}`}>{typeTag.label}</span>
            </div>
            <h2 className="sq-question">{q.text}</h2>

            {q.questionType === 'FILL' ? (
              <div>
                <input
                  className="sq-fill"
                  type="text"
                  value={answers[q.id] || ""}
                  onChange={e => { if (!submitted) setAnswers(prev => ({ ...prev, [q.id]: e.target.value })) }}
                  onFocus={() => setIsTypingAnswer(true)}
                  onBlur={() => setIsTypingAnswer(false)}
                  disabled={submitted}
                  placeholder="Type your answer"
                />
                <div className="sq-hint">Type the exact word or value.</div>
              </div>
            ) : (
              <div className="sq-options" role="radiogroup" aria-label="Answer options">
                {q.options.map(opt => {
                  const on = answers[q.id] === opt.key
                  return (
                    <button
                      key={opt.key}
                      role="radio"
                      aria-checked={on}
                      className={`sq-option${on ? " on" : ""}`}
                      onClick={() => selectOption(opt.key)}
                      disabled={submitted}
                    >
                      <span className="sq-option-key">{opt.key}</span>
                      <span className="sq-option-text">{opt.text}</span>
                      <span className="sq-option-radio" aria-hidden="true" />
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          )}

          {/* ── Footer navigation ── */}
          <div className="sq-foot">
            <button className="sq-btn ghost" disabled={current === 0} onClick={() => setCurrent(p => p - 1)}>← Previous</button>
            {isLast ? (
              onRequestExamSubmit && (examParts?.length || 0) > 1
                ? <button className="sq-btn primary" onClick={() => {
                    const other = examParts?.find((pt) => pt.state === 'next')
                    if (other && onSwitchPart) onSwitchPart(other.roundType)
                    else onRequestExamSubmit()
                  }}>{examParts?.some((pt) => pt.state === 'next') ? 'Go to next part →' : 'Finish exam'}</button>
                : <button className="sq-btn primary" onClick={() => (onRequestExamSubmit ? onRequestExamSubmit() : setConfirmSubmit(true))} disabled={submitted}>Finish & Submit</button>
            ) : (
              <button className="sq-btn primary" onClick={() => setCurrent(p => p + 1)}>Save & Next →</button>
            )}
          </div>
        </div>

        {/* ── Sidebar ── */}
        <div className="sq-side">
          <div className="sq-panel">
            <div className="sq-panel-title">Questions</div>
            {(examParts || [{ roundType: 'mcq', letter: '', name: '', state: 'current' as const, count: questions.length }]).map((pt) => (
              <div key={pt.roundType} className={`sq-psec${pt.state === 'current' ? ' is-current' : ''}`}>
                {examParts && (
                  <div className="sq-psec-head">
                    <b>{pt.state === 'done' ? '✓' : pt.letter}</b> {pt.name}
                    <small>{pt.state === 'current' ? 'You are here' : pt.state === 'done' ? 'Submitted' : 'Click to open'}</small>
                  </div>
                )}
                <div className="sq-grid">
                  {pt.state === 'current'
                    ? questions.map((x, i) => {
                        const done = answers[x.id] !== undefined && answers[x.id] !== ""
                        return (
                          <button
                            key={i}
                            onClick={() => setCurrent(i)}
                            className={`sq-cell${i === current ? " current" : done ? " done" : ""}`}
                            aria-label={`Question ${i + 1}${done ? ", answered" : ""}`}
                          >
                            {i + 1}
                          </button>
                        )
                      })
                    : Array.from({ length: pt.count || 1 }).map((_, i) => (
                        <button
                          key={i}
                          className={`sq-cell other${pt.state === 'done' ? ' locked' : pt.done?.[i] ? ' done' : ''}`}
                          disabled={pt.state === 'done' || !onSwitchPart}
                          onClick={() => onSwitchPart?.(pt.roundType)}
                          aria-label={`Part ${pt.letter} question ${i + 1}${pt.done?.[i] ? ', answered' : ''}`}
                        >
                          {i + 1}
                        </button>
                      ))}
                </div>
              </div>
            ))}
            <div className="sq-legend">
              <span><i className="done" /> Answered · {answeredCount}</span>
              <span><i /> Not answered · {unanswered}</span>
              <span><i className="current" /> Current</span>
            </div>
          </div>

          {/* Camera preview only: proctoring (face / gaze) is still tallied in the background and
              sent with the submission for review, but nothing here flashes, changes colour or
              counts violations — that distracts the student mid-exam */}
          <div className="sq-cam">
            <div className="sq-cam-head">
              <span><span className={`sq-rec${isRecording ? " on" : ""}`} /> {cameraStream ? "Recording" : "Camera off"}</span>
            </div>
            {cameraStream ? (
              <div className="sq-cam-video">
                <video ref={setVideoEl} autoPlay muted playsInline />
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
                    widen={1}
                    calm
                  />
                )}
              </div>
            ) : (
              <div className="sq-cam-empty">Camera not started</div>
            )}
          </div>
        </div>
      </div>

      {/* ── Dialogs ── */}
      {confirmSubmit && !submitted && (
        <div className="sq-dialog-wrap" role="dialog" aria-modal="true">
          <div className="sq-dialog">
            <h3>Submit this round?</h3>
            <p>
              You’ve answered <b>{answeredCount}</b> of {questions.length} questions.
              {unanswered > 0 && <> <b className="warn">{unanswered} unanswered</b> will be marked as incorrect.</>}
            </p>
            <p className="sq-dialog-sub">You can’t change your answers after submitting.</p>
            <div className="sq-dialog-actions">
              <button className="sq-btn ghost" onClick={() => setConfirmSubmit(false)}>Keep working</button>
              <button className="sq-btn danger" onClick={() => { setConfirmSubmit(false); handleSubmit(false) }}>Submit now</button>
            </div>
          </div>
        </div>
      )}

      {cameraError && (
        <div className="sq-dialog-wrap" role="dialog" aria-modal="true">
          <div className="sq-dialog">
            <h3>Camera required</h3>
            <p>{cameraError}</p>
            <p className="sq-dialog-sub">Allow camera access in your browser to continue the exam.</p>
            <div className="sq-dialog-actions">
              <button className="sq-btn primary" onClick={() => { setCameraError(null); startCameraRecording() }}>Try again</button>
            </div>
          </div>
        </div>
      )}

      {showWarning && (
        <div className="sq-dialog-wrap" role="dialog" aria-modal="true">
          <div className="sq-dialog">
            <h3>5 minutes left</h3>
            <p>You have <b>{unanswered}</b> unanswered question{unanswered === 1 ? "" : "s"}. The round submits automatically when time runs out.</p>
            <div className="sq-dialog-actions">
              <button className="sq-btn primary" onClick={() => setShowWarning(false)}>Continue</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .sq { --bg: #0b0d10; --panel: #13161b; --panel2: #191d23; --line: #262b33; --text: #e9ecf1; --muted: #8b93a1; --accent: #ff7a1a; --accent-soft: rgba(255,122,26,.12);
              position: fixed; inset: 0; display: flex; flex-direction: column; background: var(--bg); color: var(--text); font-size: 15px; }
        .sq button { font-family: inherit; }

        /* Parts + question count on the left, timer / full screen / Submit pinned to the right edge */
        .sq-top { display: flex; align-items: center; justify-content: space-between; gap: 24px; width: 100%; box-sizing: border-box; height: 64px; padding: 0 24px; border-bottom: 1px solid var(--line); background: var(--panel); flex-shrink: 0; }
        .sq-parts { display: flex; align-items: center; gap: 8px; }
        .sq-parts-sep { color: #4b5563; }
        .sq-part { display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px 4px 4px; border: 1px solid var(--line); border-radius: 99px; color: var(--muted); font-size: 13px; font-weight: 650; white-space: nowrap; }
        .sq-part b { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--panel2); color: var(--text); font-size: 11px; }
        .sq-part.done { border-color: rgba(34,197,94,.4); color: #86efac; }
        .sq-part.done b { background: #16a34a; color: #fff; }
        .sq-part.current { border-color: var(--accent); color: #fff; background: rgba(255,122,26,.1); }
        .sq-part.current b { background: var(--accent); color: #fff; }
        .sq-part.switchable { background: transparent; cursor: pointer; font-family: inherit; }
        .sq-part.switchable:hover { border-color: #ff7a1a; color: #fff; }
        .sq-top-left { display: flex; align-items: center; gap: 14px; min-width: 0; flex: 1 1 auto; }
        .sq-brand { font-weight: 750; font-size: 15px; }
        .sq-top-sep { width: 1px; height: 20px; background: var(--line); }
        .sq-top-count { color: var(--muted); font-size: 14px; white-space: nowrap; }
        .sq-top-count b { color: var(--text); }
        .sq-top-right { display: flex; align-items: center; gap: 12px; margin-left: auto; flex: 0 0 auto; }
        /* Thin, quiet scrollbars inside the exam (the portal's global ones are thick and orange) */
        .sq, .sq * { scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.16) transparent; }
        .sq ::-webkit-scrollbar { width: 8px !important; height: 8px !important; background: transparent !important; }
        .sq ::-webkit-scrollbar-track { background: transparent !important; }
        .sq ::-webkit-scrollbar-thumb { background: rgba(255,255,255,.14) !important; border: 2px solid transparent !important; border-radius: 99px !important; background-clip: padding-box !important; }
        .sq ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,.28) !important; background-clip: padding-box !important; }
        .sq ::-webkit-scrollbar-corner { background: transparent !important; }
        .sq-timer { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel2); font-size: 17px; font-weight: 750; font-variant-numeric: tabular-nums; }
        .sq-timer.warn { border-color: rgba(245,158,11,.5); color: #fbbf24; background: rgba(245,158,11,.08); }
        .sq-timer.danger { border-color: rgba(239,68,68,.6); color: #f87171; background: rgba(239,68,68,.1); animation: sq-blink 1s infinite; }
        @keyframes sq-blink { 50% { opacity: .65; } }

        .sq-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 20px; border: 1px solid transparent; border-radius: 10px; font-size: 14px; font-weight: 700; cursor: pointer; transition: background .15s, border-color .15s, opacity .15s; }
        .sq-btn:disabled { opacity: .4; cursor: not-allowed; }
        .sq-btn.primary { background: var(--accent); color: #fff; }
        .sq-btn.primary:hover:not(:disabled) { background: #ff8c3a; }
        .sq-btn.ghost { background: transparent; border-color: var(--line); color: var(--text); }
        .sq-btn.ghost:hover:not(:disabled) { border-color: #3a414c; background: var(--panel2); }
        .sq-btn.danger { background: #dc2626; color: #fff; }
        .sq-btn.danger:hover:not(:disabled) { background: #ef4444; }

        .sq-body { flex: 1; display: flex; min-height: 0; }
        .sq-main { flex: 1; display: flex; flex-direction: column; min-width: 0; background: var(--bg); }
        .sq-main-inner { flex: 1; overflow-y: auto; padding: 32px 40px 24px; }
        .sq-main-inner > * { max-width: 880px; }
        .sq-note { margin-bottom: 18px; padding: 10px 14px; border-radius: 10px; font-size: 13.5px; }
        .sq-note.ok { border: 1px solid rgba(34,197,94,.35); background: rgba(34,197,94,.08); color: #86efac; }
        .sq-qhead { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
        .sq-qnum { color: var(--muted); font-size: 13px; font-weight: 800; letter-spacing: .04em; }
        .sq-tag { padding: 3px 10px; border-radius: 99px; font-size: 11.5px; font-weight: 700; }
        .sq-tag.mcq { background: var(--accent-soft); color: #ffa766; }
        .sq-tag.code { background: rgba(59,130,246,.14); color: #93c5fd; }
        .sq-tag.fill { background: rgba(34,197,94,.12); color: #86efac; }
        .sq-question { margin: 0 0 26px; font-size: 21px; font-weight: 600; line-height: 1.55; color: #f5f7fa; white-space: pre-wrap; }

        .sq-options { display: flex; flex-direction: column; gap: 10px; }
        .sq-option { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 16px; border: 1.5px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--text); font-size: 15px; text-align: left; cursor: pointer; transition: border-color .15s, background .15s; }
        .sq-option:hover:not(:disabled) { border-color: #3a414c; background: var(--panel2); }
        .sq-option.on { border-color: var(--accent); background: var(--accent-soft); }
        .sq-option-key { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border-radius: 8px; background: var(--panel2); border: 1px solid var(--line); color: var(--muted); font-size: 13px; font-weight: 800; }
        .sq-option.on .sq-option-key { background: var(--accent); border-color: var(--accent); color: #fff; }
        .sq-option-text { flex: 1; line-height: 1.5; }
        .sq-option-radio { width: 18px; height: 18px; flex-shrink: 0; border-radius: 50%; border: 2px solid #3a414c; }
        .sq-option.on .sq-option-radio { border: 5px solid var(--accent); }

        .sq-fill { width: 100%; height: 50px; padding: 0 16px; border: 1.5px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--text); font-size: 16px; outline: none; }
        .sq-fill:focus { border-color: var(--accent); }
        .sq-hint { margin-top: 8px; color: var(--muted); font-size: 12.5px; }
        .sq-code { border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #1e1e1e; max-width: none !important; }
        .sq-code-bar { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; border-bottom: 1px solid var(--line); background: var(--panel); color: var(--muted); font-size: 13px; font-weight: 600; }
        .sq-code-bar select { height: 32px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel2); color: var(--text); font-size: 13px; }
        .sq-code .sq-hint { margin: 0; padding: 8px 12px; background: var(--panel); border-top: 1px solid var(--line); }

        .sq-btn.sm { height: 32px; padding: 0 12px; font-size: 13px; }
        .sq-muted { color: var(--muted); font-size: 13px; }
        .sq-pill { margin-left: 8px; padding: 2px 9px; border-radius: 99px; font-size: 11.5px; font-weight: 700; text-transform: none; letter-spacing: 0; }
        .sq-pill.ok { background: rgba(34,197,94,.14); color: #86efac; }
        .sq-pill.bad { background: rgba(239,68,68,.14); color: #fca5a5; }

        .sq-ide { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(300px, 32%) 1fr; }
        .sq-ide-problem { overflow-y: auto; padding: 24px 24px 20px; border-right: 1px solid var(--line); background: var(--panel); }
        .sq-ide-title { margin: 0 0 14px; color: #f5f7fa; font-size: 18px; font-weight: 650; line-height: 1.6; white-space: pre-wrap; }
        .sq-ide-io-note { margin-bottom: 16px; padding: 10px 12px; border-radius: 10px; background: rgba(59,130,246,.08); color: #b9c6dc; font-size: 13px; line-height: 1.5; }
        .sq-ide-io-note b { color: #dbe6f7; }
        .sq-example { margin-bottom: 10px; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: var(--bg); }
        .sq-example-head { padding: 7px 12px; border-bottom: 1px solid var(--line); background: var(--panel2); color: var(--muted); font-size: 12px; font-weight: 700; }
        .sq-example-body { display: grid; grid-template-columns: 1fr 1fr; }
        .sq-example-body > div { min-width: 0; padding: 10px 12px; }
        .sq-example-body > div + div { border-left: 1px solid var(--line); }
        .sq-example-body span, .sq-case-diff span { display: block; margin-bottom: 4px; color: var(--muted); font-size: 11.5px; font-weight: 600; }
        .sq-example-body pre, .sq-ide-out pre, .sq-case-diff pre { margin: 0; color: #e9ecf1; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 13px; white-space: pre-wrap; word-break: break-word; }
        .sq-example-body pre.ok { color: #86efac; }

        /* Editor side: toolbar, editor and console come from the shared exam IDE (examIde.tsx) */
        .sq-ide-code { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: #0f172a; }

        .sq-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 40px; border-top: 1px solid var(--line); background: var(--panel); flex-shrink: 0; }

        .sq-side { width: 320px; flex-shrink: 0; display: flex; flex-direction: column; gap: 14px; padding: 18px; border-left: 1px solid var(--line); background: var(--panel); overflow: hidden; }
        .sq-panel { flex: 1; min-height: 0; overflow-y: auto; }
        .sq-panel-title { margin-bottom: 12px; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
        .sq-grid { display: grid; grid-template-columns: repeat(auto-fill, 36px); gap: 6px; }
        .sq-cell { width: 36px; height: 36px; padding: 0; border: 1.5px solid var(--line); border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 13px; font-weight: 700; cursor: pointer; transition: border-color .15s; }
        .sq-cell:hover { border-color: #3a414c; color: var(--text); }
        .sq-cell.done { border-color: rgba(34,197,94,.5); background: rgba(34,197,94,.14); color: #86efac; }
        .sq-cell.current { border-color: var(--accent); background: var(--accent); color: #fff; }
        .sq-psec + .sq-psec { margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--line); }
        .sq-psec-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; color: var(--text); font-size: 13px; font-weight: 700; }
        .sq-psec-head b { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--panel2); border: 1px solid var(--line); font-size: 11px; }
        .sq-psec.is-current .sq-psec-head b { background: var(--accent); border-color: var(--accent); color: #fff; }
        .sq-psec-head small { margin-left: auto; color: var(--muted); font-size: 11px; font-weight: 600; }
        .sq-cell.other { border-style: dashed; }
        .sq-cell.other:hover:not(:disabled) { border-color: var(--accent); color: #fff; }
        .sq-cell.locked { opacity: .45; cursor: not-allowed; }
        .sq-legend { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 10px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11.5px; }
        .sq-legend span { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
        .sq-legend i { width: 12px; height: 12px; border-radius: 4px; border: 1.5px solid var(--line); background: var(--panel2); }
        .sq-legend i.done { border-color: rgba(34,197,94,.5); background: rgba(34,197,94,.3); }
        .sq-legend i.current { border-color: var(--accent); background: var(--accent); }

        .sq-cam { flex-shrink: 0; align-self: stretch; width: 100%; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #000; transition: border-color .2s; }
        .sq-cam-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: var(--panel2); color: var(--muted); font-size: 12px; font-weight: 600; }
        .sq-cam-head > span { display: inline-flex; align-items: center; gap: 7px; }
        .sq-rec { width: 8px; height: 8px; border-radius: 50%; background: #4b5563; }
        .sq-rec.on { background: #94a3b8; }
        .sq-cam-video { position: relative; }
        .sq-cam-video video { display: block; width: 100%; }
        .sq-cam-empty { padding: 28px 12px; color: var(--muted); font-size: 12.5px; text-align: center; }

        .sq-dialog-wrap { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(3,5,8,.72); backdrop-filter: blur(3px); }
        .sq-dialog { width: min(440px, 100%); padding: 26px 26px 22px; border: 1px solid var(--line); border-radius: 16px; background: var(--panel); box-shadow: 0 30px 60px rgba(0,0,0,.5); }
        .sq-dialog h3 { margin: 0 0 8px; color: #fff; font-size: 19px; font-weight: 750; }
        .sq-dialog p { margin: 0 0 6px; color: #c7ccd5; font-size: 14.5px; line-height: 1.55; }
        .sq-dialog p b { color: #fff; }
        .sq-dialog p b.warn { color: #fbbf24; }
        .sq-dialog-sub { color: var(--muted) !important; font-size: 13px !important; }
        .sq-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }

        @media (max-width: 991.98px) {
          .sq-body { flex-direction: column; overflow-y: auto; }
          .sq-side { width: 100%; border-left: 0; border-top: 1px solid var(--line); overflow: visible; }
          .sq-panel { overflow: visible; }
          .sq-main-inner { padding: 22px 18px; overflow: visible; }
          .sq-foot { padding: 12px 18px; }
          .sq-top { gap: 12px; padding: 0 14px; }
          .sq-brand, .sq-top-sep { display: none; }
          .sq-ide { grid-template-columns: 1fr; }
          .sq-ide-problem { border-right: 0; border-bottom: 1px solid var(--line); }
          .sq-ide-code { min-height: 640px; }        }
      `}</style>
    </div>
  )
}