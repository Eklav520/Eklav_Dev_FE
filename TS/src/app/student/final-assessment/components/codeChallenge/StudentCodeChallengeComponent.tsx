import GazeScanOverlay from '@/app/student/self-interview/components/GazeScanOverlay'
import {
  ConsolePanel, ExamIdeStyles, EditorThemeSwitch, useEditorMode, defineExamEditorThemes, examEditorTheme,
  LANGUAGES, DEFAULT_CODE, isSupportedLanguage, type RunCase,
} from './examIde'
import React, { useEffect, useRef, useState } from 'react'
import Editor from '@monaco-editor/react'
import { Spinner, Alert } from 'react-bootstrap'
import { useAuthContext } from '@/context/useAuthContext'
import { useGazeDetection } from '@/app/student/self-interview/components/useGazeDetection'
import {
  FiCheckCircle, FiXCircle, FiFileText, FiTerminal,
  FiAlertTriangle, FiPlay, FiMoon, FiSun,
  FiCheckSquare, FiMaximize2, FiMinimize2, FiChevronDown, FiChevronUp, FiPlus,
} from 'react-icons/fi'
import { FaFlask } from 'react-icons/fa'

// ================= TYPES =================
type TestCase = {
  _id: string
  input: string
  expectedOutput: string
  points?: number
  matchType?: string
}

type TestSpec = {
  type?: string
  entry?: string
  command?: string
  timeoutSeconds?: number
  positiveTests?: TestCase[]
  negativeTests?: TestCase[]
}

type Challenge = {
  _id: string
  eventId?: string
  title: string
  slug?: string
  description: string
  timeLimitSeconds?: number
  maxScore?: number
  testSpec?: TestSpec
  createdAt?: string
  updatedAt?: string
}

type TestCaseResult = {
  name: string
  passed: boolean
  stdout: string
  expected?: string
  actual?: string
  input?: string
  type?: 'positive' | 'negative'
  // false: the student's own input — there's no expected output to compare with
  checked?: boolean
}

type JudgeResult = {
  success: boolean
  stdout: string
  stderr: string
  exitCode: number
  tests: TestCaseResult[]
}

type Language = { id: string; name: string }

// ================= CONSTANTS =================
// Copy / paste / cut / select-all and the right-click menu in the code editor.
// Allowed for now (testing); set to false to block them again during exams.
const ALLOW_EDITOR_CLIPBOARD = true

// ================= UTILITIES =================
// Pass/fail for one test (Run tests and the graded submit use this same rule):
// - a normal case: the output must match the expected output
// - an invalid-input case: must match too when an expected output is given; with none, it
//   passes as long as the program didn't crash ("your program should not crash")
function testPassed(isPositive: boolean, actual: string, expected: string, run: { stderr?: string; exitCode?: number; success?: boolean }): boolean {
  if (isPositive || expected !== '') return actual === expected
  return !run?.stderr && (run?.exitCode ?? 0) === 0 && run?.success !== false
}

function unescapeText(s: unknown): string {
  if (s == null) return ''
  const str = String(s)
  return str
    .replace(/\\\\/g, '\\')
    .replace(/\\r\\n/g, '\r\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
}

// ================= MAIN COMPONENT =================
interface Props {
  eventId: string
  onSubmitted?: () => void
  baseURL?: string
  // Tab-switch/window-blur/fullscreen-exit count from the page-level
  // useProctorGuard — folded into the submission alongside the face/gaze
  // violations tracked in this component.
  tabSwitchViolationCount?: number
  // Call right before requesting camera/mic — the resulting permission
  // bubble steals window focus and can force fullscreen to exit, which
  // would otherwise be mistaken for the student tabbing away.
  onBeforeCameraRequest?: () => void
  // One-sitting exams: every part of the exam, shown as steps in the top bar
  // (done: which of that part's questions are answered, for its question boxes)
  examParts?: { roundType: string; letter: string; name: string; state: 'done' | 'current' | 'next'; count?: number; done?: boolean[] }[]
  // One-sitting exams: tells the page which of this part's problems have code written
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
  // Lets the page submit this part (whole-exam submit, or 3 proctoring warnings)
  forceSubmitRef?: React.MutableRefObject<() => void>
}

export default function StudentCodeChallengeComponent({ eventId, onSubmitted, baseURL = import.meta.env.VITE_API_BASE_URL, tabSwitchViolationCount = 0, onBeforeCameraRequest, examParts, onSwitchPart, onRequestExamSubmit, autoSubmit, onSubmitFailed, forceSubmitRef, examSubmitRef, examDeadline, onProgress }: Props) {
  const { user } = useAuthContext()
  const token = user?.token

  // State
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [language, setLanguage] = useState('javascript')
  const [code, setCode] = useState(DEFAULT_CODE.javascript)
  const [codes, setCodes] = useState<Record<string, string>>({})
  // Tell the page which problems have code written (same rule as the sidebar), so the other
  // part's sidebar shows them too
  const onProgressRef = useRef(onProgress)
  onProgressRef.current = onProgress
  useEffect(() => {
    if (challenges.length === 0) return
    onProgressRef.current?.(challenges.map((ch) => {
      const src = (codes[ch._id] || '').trim()
      return !!src && !Object.values(DEFAULT_CODE).some((d) => d.trim() === src)
    }))
  }, [challenges, codes])
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [result, setResult] = useState<JudgeResult | null>(null)
  const [showTerminal, setShowTerminal] = useState(false)
  const editorRef = useRef<any | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [roundConfig, setRoundConfig] = useState<any>(null)

  const [showResumeBanner, setShowResumeBanner] = useState(false)
  const draftKey = `coding_draft_${user?.id}_${eventId}`
  // Kept with the draft so leaving the part and coming back shows the same problems and time
  const idsKey = `${draftKey}_ids`
  const timeKey = `${draftKey}_time`

  // Camera refs
  // State (not a plain ref) so the gaze-detection effect below — which
  // depends on this value — actually re-runs once the <video> node mounts.
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)

  // ── Gaze/head-pose/mask/no-face proctoring (same detector as the MCQ round
  // and /student/self-interview). No blocking modal, no strike cap — just a
  // silent tally sent up with the submission for admin review, same as the
  // aptitude round. Reuses this panel's existing camera stream/video element
  // (via useExternalStream) rather than requesting a second independent
  // camera stream — mediapipe's Camera utility always does its own
  // getUserMedia, and most Windows webcams only allow one active capture
  // session at a time.
  // Unlike the MCQ round's FILL-blank input, there's no single discrete
  // "answer field" here to suspend tracking for — the whole round is spent
  // typing code — so this always runs unsuspended.
  const gaze = useGazeDetection(videoEl, !!cameraStream && !submitted, false, { useExternalStream: true })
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

  // Current challenge
  const currentChallenge = challenges[currentQuestionIndex]
  const [showQuestionPanel, setShowQuestionPanel] = useState(true)
  // Problem panel width as a % of the body; the student can drag the divider or use Expand
  const PANEL_DEFAULT = 27
  const PANEL_WIDE = 50
  const [panelPct, setPanelPct] = useState(PANEL_DEFAULT)
  const [resizing, setResizing] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  // Latest run / test result of each problem (saved with the draft, shown again on coming back)
  const [results, setResults] = useState<Record<string, JudgeResult>>({})
  const resultsRef = useRef(results)
  resultsRef.current = results
  // False until the saved draft has been read back — saving earlier would overwrite it with
  // the starter code
  const draftReadyRef = useRef(false)

  // Console: which tab is showing, whether it's maximized, and the Testcase inputs Run uses
  const [consoleTab, setConsoleTab] = useState<'testcase' | 'result'>('testcase')
  const [consoleMax, setConsoleMax] = useState(false)
  const [runCases, setRunCases] = useState<RunCase[]>([])
  // Each problem starts with its examples as the cases (the student can edit them or add their own)
  useEffect(() => {
    const examples = currentChallenge?.testSpec?.positiveTests || []
    setRunCases(examples.map(t => {
      const input = unescapeText(t.input)
      return { input, original: input, expected: unescapeText(t.expectedOutput) }
    }))
    // Show this problem's latest result again (how many cases passed last time)
    const last = currentChallenge?._id ? resultsRef.current[currentChallenge._id] : undefined
    setResult(last ?? null)
    setConsoleTab(last ? 'result' : 'testcase')
  }, [currentChallenge?._id])
  // Keep every run's result against its problem
  useEffect(() => {
    if (!result || !currentChallenge?._id) return
    const id = currentChallenge._id
    setResults(prev => (prev[id] === result ? prev : { ...prev, [id]: result }))
  }, [result])
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunks = useRef<Blob[]>([])

  // ================= CAMERA RECORDING =================
  const startCamera = async () => {
    try {
      onBeforeCameraRequest?.()
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 } },
        audio: true,
      })

      setCameraStream(stream)

      /* 🎥 START RECORDING */
      const recorder = new MediaRecorder(stream, {
        mimeType: "video/webm"
      })

      mediaRecorderRef.current = recorder
      recordedChunks.current = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunks.current.push(e.data)
        }
      }

      recorder.start(1000)

    } catch (err) {
      console.error("Camera error:", err)
      setCameraError("Unable to access camera")
    }
  }

  const stopAndUploadRecording = async () => {
    return new Promise<string>((resolve) => {
      const recorder = mediaRecorderRef.current

      if (!recorder) return resolve("")

      recorder.onstop = async () => {
        try {
          const blob = new Blob(recordedChunks.current, {
            type: "video/webm"
          })

          if (!blob.size) return resolve("")

          const fileName = `coding_${Date.now()}.webm`

          const presignRes = await fetch(`${baseURL}/api/assessment/presign/session`, {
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

          const { uploadUrl, fileUrl } = await presignRes.json()

          await fetch(uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": "video/webm" },
            body: blob,
          })

          resolve(fileUrl)
        } catch (err) {
          console.error("Upload error:", err)
          resolve("")
        }
      }

      recorder.stop()
    })
  }


  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop())
      setCameraStream(null)
    }
  }

  // Assigns the stream once both the stream and the <video> node exist —
  // whichever resolves second (camera permission vs. the question-panel
  // finishing its initial load) triggers this, instead of relying on
  // startCamera() to catch a video node that may not have mounted yet.
  useEffect(() => {
    if (videoEl && cameraStream) {
      videoEl.srcObject = cameraStream
      videoEl.play().catch(() => {})
    }
  }, [videoEl, cameraStream])

  // ================= FETCH CHALLENGES =================
  useEffect(() => {
    let cancelled = false
    const fetchRoundAndChallenges = async () => {
      try {
        setLoading(true);

        let pickCount = 2;
        let totalTime = 60 * 60;

        try {
          const roundRes = await fetch(`${baseURL}/api/assessment/exams/${eventId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });

          if (roundRes.ok) {
            const examData = await roundRes.json();
            console.log('Exam data:', examData);

            let codingRound = null;
            if (Array.isArray(examData.rounds)) {
              codingRound = examData.rounds.find((r: any) => r.roundType === 'coding');
            }

            if (codingRound) {
              pickCount = codingRound.pickCount || 2;
              totalTime = codingRound.timeSeconds || 60 * 60;
              setRoundConfig(codingRound);
            }
          }
        } catch (err) {
          console.warn('Could not fetch exam details, using defaults:', err);
        }

        const challengesRes = await fetch(`${baseURL}/api/events/${eventId}/codechallenges`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!challengesRes.ok) {
          throw new Error(`Failed to fetch challenges: ${challengesRes.status}`);
        }

        const data = await challengesRes.json();
        console.log('Challenges data:', data);

        const allChallenges: Challenge[] = data?.challenges || [];

        if (allChallenges.length === 0) {
          setError('No challenges available for this exam');
          setLoading(false);
          return;
        }

        const shuffled = [...allChallenges];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }

        let selectedChallenges = shuffled.slice(0, Math.min(pickCount, allChallenges.length));
        // Same problems as before if the student already opened this part (they're picked at random)
        try {
          const savedIds: string[] | null = JSON.parse(localStorage.getItem(idsKey) || 'null')
          const savedPick = (savedIds || []).map(id => allChallenges.find(ch => ch._id === id)).filter(Boolean) as Challenge[]
          if (savedIds && savedPick.length === savedIds.length && savedPick.length > 0) selectedChallenges = savedPick
          else localStorage.setItem(idsKey, JSON.stringify(selectedChallenges.map(ch => ch._id)))
        } catch { }
        console.log('Selected challenges:', selectedChallenges);

        // A newer load has replaced this one (React mounts twice in development): applying
        // it now would put the starter code back over the student's restored code
        if (cancelled) return;

        setChallenges(selectedChallenges);
        // Time left carries over when coming back to this part
        const savedTime = Number(localStorage.getItem(timeKey))
        setTimeLeft(examDeadline ? Math.max(0, Math.ceil((examDeadline - Date.now()) / 1000)) : savedTime > 0 ? savedTime : totalTime);

        // Start from the student's saved code (if any) — never the starter over written code
        let savedDraft: { codes?: Record<string, string>; language?: string } = {};
        try { savedDraft = JSON.parse(localStorage.getItem(draftKey) || '{}') || {} } catch { }
        const startLang = isSupportedLanguage(savedDraft.language) ? (savedDraft.language as string) : language;
        const initialCodes: Record<string, string> = {};
        selectedChallenges.forEach((challenge) => {
          initialCodes[challenge._id] = savedDraft.codes?.[challenge._id] || DEFAULT_CODE[startLang] || DEFAULT_CODE.javascript;
        });
        setCodes(initialCodes);
        setCode(initialCodes[selectedChallenges[0]._id]);

      } catch (err: any) {
        if (cancelled) return;
        console.error('Error fetching challenges:', err);
        setError(err.message || 'Failed to load challenges');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (eventId && token) {
      fetchRoundAndChallenges();
    }
    startCamera();

    return () => { cancelled = true; stopCamera() };
  }, [eventId, token]);

  // Update code when switching questions
  useEffect(() => {
    if (currentChallenge && codes[currentChallenge._id]) {
      setCode(codes[currentChallenge._id])
    }
  }, [currentChallenge, codes])

  // Auto-save draft to localStorage whenever codes or question index changes
  // (only once the saved draft has been read back — see draftReadyRef)
  useEffect(() => {
    if (submitted || challenges.length === 0 || !draftReadyRef.current) return
    try { localStorage.setItem(draftKey, JSON.stringify({ codes, currentQuestionIndex, language, results })) } catch { }
  }, [codes, currentQuestionIndex, language, results])

  // Restore draft after challenges load
  useEffect(() => {
    if (challenges.length === 0) return
    const saved = localStorage.getItem(draftKey)
    draftReadyRef.current = true
    if (!saved) return
    try {
      const { codes: savedCodes, currentQuestionIndex: savedIndex, language: savedLang, results: savedResults } = JSON.parse(saved)
      if (savedResults && typeof savedResults === 'object') {
        setResults(savedResults)
        resultsRef.current = savedResults
        const idx = Math.min(savedIndex ?? 0, challenges.length - 1)
        const last = savedResults[challenges[idx]?._id]
        if (last) { setResult(last); setConsoleTab('result'); setShowTerminal(true) }
      }
      if (savedCodes && Object.keys(savedCodes).length > 0) {
        setCodes(savedCodes)
        // A draft saved in a language that's no longer offered falls back to JavaScript
        setLanguage(isSupportedLanguage(savedLang) ? savedLang : 'javascript')
        const idx = Math.min(savedIndex ?? 0, challenges.length - 1)
        setCurrentQuestionIndex(idx)
        const challengeId = challenges[idx]?._id
        if (challengeId && savedCodes[challengeId]) {
          setCode(savedCodes[challengeId])
        }
        setShowResumeBanner(true)
        setTimeout(() => setShowResumeBanner(false), 4000)
      }
    } catch {
      localStorage.removeItem(draftKey)
    }
  }, [challenges])

  // Save code when it changes
  const handleCodeChange = (value: string | undefined) => {
    const newCode = value ?? ''
    setCode(newCode)
    if (currentChallenge) {
      setCodes(prev => ({ ...prev, [currentChallenge._id]: newCode }))
    }
  }

  const runCodeRef = useRef<() => void>(() => {})
  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor
    editor.focus()

    const stopClipboard = (event: any) => {
      event.preventDefault()
      event.stopPropagation?.()
      return false
    }

    const domNode = editor.getDomNode?.() || editor.getContainerDomNode?.()
    if (domNode && !ALLOW_EDITOR_CLIPBOARD) {
      domNode.addEventListener('copy', stopClipboard)
      domNode.addEventListener('paste', stopClipboard)
      domNode.addEventListener('cut', stopClipboard)
      domNode.addEventListener('contextmenu', stopClipboard)
    }

    editor.onKeyDown((e: any) => {
      if (ALLOW_EDITOR_CLIPBOARD) return
      const key = e.browserEvent?.key?.toLowerCase?.()
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a'].includes(key)) {
        e.preventDefault()
        e.stopPropagation()
      }
    })

    if (monaco?.KeyMod && monaco?.KeyCode) {
      const blockedKeys = [
        monaco.KeyCode.KEY_C,
        monaco.KeyCode.KEY_V,
        monaco.KeyCode.KEY_X,
        monaco.KeyCode.KEY_A,
      ]
      if (!ALLOW_EDITOR_CLIPBOARD) {
        blockedKeys.forEach((keyCode) => {
          editor.addCommand(monaco.KeyMod.CtrlCmd | keyCode, () => null)
        })
      }
      // Ctrl/Cmd + Enter runs the code (through a ref, so it always uses the latest code)
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        setShowTerminal(true)
        runCodeRef.current()
      })
    }
  }

  // Remember the time left, so switching to another part and back doesn't reset it
  useEffect(() => {
    if (submitted || timeLeft == null || challenges.length === 0) return
    localStorage.setItem(timeKey, String(timeLeft))
  }, [timeLeft])

  // ================= TIMER =================
  useEffect(() => {
    if (submitted || timeLeft == null) return
    // Loaded after the exam's clock already ran out: submit straight away
    if (timeLeft <= 0) { if (examDeadline) handleSubmitRef.current(true); return }

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        // One-sitting exam: read the exam's clock (keeps running while other parts are open)
        const next = examDeadline ? Math.max(0, Math.ceil((examDeadline - Date.now()) / 1000)) : prev ? prev - 1 : 0
        if (next <= 0) {
          clearInterval(timer)
          handleSubmitRef.current(true)
          return 0
        }
        return next
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [submitted, timeLeft])

  useEffect(() => {
    window.dispatchEvent(new Event('resize'))
  }, [showQuestionPanel])

  // Drag the divider between the problem and the editor
  useEffect(() => {
    if (!resizing) return
    const onMove = (e: MouseEvent) => {
      const box = bodyRef.current?.getBoundingClientRect()
      if (!box) return
      const pct = ((e.clientX - box.left) / box.width) * 100
      setPanelPct(Math.min(60, Math.max(20, pct)))
    }
    const onUp = () => setResizing(false)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    document.body.classList.add('cc-resizing')
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      document.body.classList.remove('cc-resizing')
    }
  }, [resizing])

  // ================= RUN CODE ONLY (No Tests) =================
  // Run: the code on every case in the Testcase tab (fed in as standard input). Cases still
  // holding an example's input are checked against its expected output; edited / own ones aren't.
  const runCodeOnly = async () => {
    if (isRunning) return
    setIsRunning(true)
    setShowTerminal(true)
    setConsoleTab('result')

    try {
      const runOne = async (stdin: string) => {
        const res = await fetch(`${baseURL}/api/judge/run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // No challengeId: with one, /api/judge/run ignores stdin and runs every stored test,
          // returning all their outputs joined together. We run one input at a time.
          body: JSON.stringify({ language, code, stdin }),
        })
        if (!res.ok) {
          const errorText = await res.text()
          throw new Error(`Execution failed: ${res.status} ${errorText}`)
        }
        return res.json()
      }

      // No cases: just run the program once
      if (runCases.length === 0) {
        const data = await runOne('')
        setResult({ success: data.success || false, stdout: data.stdout || '', stderr: data.stderr || '', exitCode: data.exitCode || 0, tests: [] })
        return
      }

      const tests: TestCaseResult[] = []
      let stderr = ''
      let exitCode = 0
      for (let i = 0; i < runCases.length; i++) {
        const c = runCases[i]
        const data = await runOne(c.input)
        const actual = (data.stdout || '').trim()
        const hasExpected = !c.custom && c.original === c.input && c.expected != null
        if (data.stderr && !stderr) { stderr = data.stderr; exitCode = data.exitCode || 1 }
        tests.push({
          name: `Case ${i + 1}`,
          passed: hasExpected ? actual === (c.expected || '').trim() : !data.stderr,
          checked: hasExpected,
          stdout: actual,
          actual,
          expected: hasExpected ? c.expected : undefined,
          input: c.input,
          type: 'positive',
        })
      }
      setResult({
        success: tests.every(t => t.passed),
        stdout: '',
        stderr,
        exitCode,
        tests,
      })
    } catch (err: any) {
      console.error('Run error:', err)
      setResult({
        success: false,
        stdout: '',
        stderr: err.message,
        exitCode: 1,
        tests: [],
      })
    } finally {
      setIsRunning(false)
    }
  }

  // ================= RUN ALL TESTS =================
  const runAllTests = async () => {
    if (!currentChallenge?.testSpec) {
      await runCodeOnly()
      return
    }

    const positiveTests = currentChallenge.testSpec.positiveTests || []
    const negativeTests = currentChallenge.testSpec.negativeTests || []
    const allTests = [...positiveTests, ...negativeTests]

    setIsRunning(true)
    setShowTerminal(true)
    setConsoleTab('result')

    const testResults: TestCaseResult[] = []
    let allPassed = true

    for (let i = 0; i < allTests.length; i++) {
      const test = allTests[i]
      const isPositive = i < positiveTests.length

      try {
        // No challengeId — see runCodeOnly: it would make the judge ignore this test's stdin
        const payload = {
          language,
          code,
          stdin: unescapeText(test.input)
        }

        const res = await fetch(`${baseURL}/api/judge/run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })

        const data = await res.json()
        const actualOutput = data.stdout?.trim() || ''
        const expectedOutput = unescapeText(test.expectedOutput).trim()
        const passed = testPassed(isPositive, actualOutput, expectedOutput, data)

        if (!passed) allPassed = false

        testResults.push({
          name: `${isPositive ? 'Positive' : 'Negative'} Test ${isPositive ? positiveTests.indexOf(test) + 1 : negativeTests.indexOf(test) + 1}`,
          passed,
          stdout: actualOutput,
          expected: expectedOutput,
          actual: actualOutput,
          input: unescapeText(test.input),
          type: isPositive ? 'positive' : 'negative',
        })
      } catch (err: any) {
        allPassed = false
        testResults.push({
          name: `${isPositive ? 'Positive' : 'Negative'} Test ${isPositive ? positiveTests.indexOf(test) + 1 : negativeTests.indexOf(test) + 1}`,
          passed: false,
          stdout: '',
          expected: unescapeText(test.expectedOutput),
          actual: err.message,
          input: unescapeText(test.input),
          type: isPositive ? 'positive' : 'negative',
        })
      }
    }

    const newResult = {
      success: allPassed,
      stdout: '',
      stderr: '',
      exitCode: allPassed ? 0 : 1,
      tests: testResults,
    }

    setResult(newResult)

    // ✅ STORE PER QUESTION
    if (currentChallenge?._id) {
      setResults(prev => ({
        ...prev,
        [currentChallenge._id]: newResult
      }))
    }

    setIsRunning(false)
  }

  // ================= SUBMIT =================
  // Run one problem's tests on the given code — used at submit time, so the score is for the final
  // code even if the student never pressed "Run tests" (or changed the code afterwards)
  const gradeChallenge = async (challenge: Challenge, src: string): Promise<TestCaseResult[]> => {
    const positive = challenge.testSpec?.positiveTests || []
    const negative = challenge.testSpec?.negativeTests || []
    const out: TestCaseResult[] = []
    for (const [i, test] of [...positive, ...negative].entries()) {
      const isPositive = i < positive.length
      const expected = unescapeText(test.expectedOutput).trim()
      try {
        const res = await fetch(`${baseURL}/api/judge/run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // No challengeId — see runCodeOnly: it would make the judge ignore this test's stdin
          body: JSON.stringify({ language, code: src, stdin: unescapeText(test.input) }),
        })
        const data = await res.json()
        const actual = data.stdout?.trim() || ''
        out.push({ name: `${isPositive ? 'Positive' : 'Negative'} Test ${i + 1}`, passed: testPassed(isPositive, actual, expected, data), stdout: actual, expected, actual, input: unescapeText(test.input), type: isPositive ? 'positive' : 'negative' })
      } catch (err: any) {
        out.push({ name: `Test ${i + 1}`, passed: false, stdout: '', expected, actual: err?.message || 'error', input: unescapeText(test.input), type: isPositive ? 'positive' : 'negative' })
      }
    }
    return out
  }

  const handleSubmit = async (auto = false) => {
    if (submitted) return
    setSubmitted(true)
    const sessionMediaUrl = await stopAndUploadRecording()
    stopCamera()

    try {
      // Grade every problem on its final code (unchanged starter code counts as not attempted)
      const graded: Record<string, TestCaseResult[]> = {}
      for (const ch of challenges) {
        const src = (codes[ch._id] || '').trim()
        const untouched = !src || Object.values(DEFAULT_CODE).some((d) => d.trim() === src)
        graded[ch._id] = untouched ? [] : await gradeChallenge(ch, codes[ch._id])
      }

      const submitRes = await fetch(`${baseURL}/api/assessment/complete-round`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          examId: eventId,
          roundType: 'coding',
          sessionMediaUrl,
          autoSubmitted: auto,
          language,

          submissions: challenges.map(c => {
            const tests = graded[c._id] || []
            return {
              questionId: c._id,
              code: codes[c._id],
              testResults: tests.map(t => ({ input: t.input, expected: t.expected, actual: t.actual, passed: t.passed })),
              testsPassed: tests.filter(t => t.passed).length,
              // Not attempted still counts every test, so it scores 0 out of the real total
              testsTotal: tests.length || ((c.testSpec?.positiveTests?.length || 0) + (c.testSpec?.negativeTests?.length || 0)),
            }
          }),

          completedQuestions: challenges.map(c => c._id),
          ...violationCountsRef.current,
        })
      })

      if (!submitRes.ok && submitRes.status !== 400) throw new Error(`Submit failed (${submitRes.status})`)
      localStorage.removeItem(draftKey); localStorage.removeItem(idsKey); localStorage.removeItem(timeKey)
      onSubmitted?.()
    } catch (err) {
      console.error('Submit error:', err)
      if (auto) {
        // Time-up / exam-submit must still move on
        onSubmitted?.()
      } else {
        setSubmitted(false)
        alert('Your code could not be submitted. Please check your connection and try again.')
        onSubmitFailed?.()
      }
    }
  }
  const handleSubmitRef = useRef(handleSubmit)
  handleSubmitRef.current = handleSubmit
  if (forceSubmitRef) forceSubmitRef.current = () => handleSubmitRef.current(true)
  if (examSubmitRef) examSubmitRef.current = () => handleSubmitRef.current(false)

  // Auto submit: once the problems and the saved code are loaded, submit straight away. If they
  // couldn't load, the part is still submitted (scored 0) so the whole exam gets submitted.
  useEffect(() => {
    if (!autoSubmit || loading || (challenges.length === 0 && !error) || submitted) return
    const t = setTimeout(() => handleSubmitRef.current(true), 900)
    return () => clearTimeout(t)
  }, [autoSubmit, loading, challenges.length, error])

  // ================= UI HELPERS =================
  const formatTime = (t: number | null) => {
    if (!t) return '00:00'
    const m = Math.floor(t / 60)
    const s = t % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const getMonacoLanguage = (lang: string) => {
    const map: Record<string, string> = {
      javascript: 'javascript',
      typescript: 'typescript',
      python: 'python',
      java: 'java',
      cpp: 'cpp',
      c: 'c',
      csharp: 'csharp',
      go: 'go',
      rust: 'rust',
      php: 'php',
      ruby: 'ruby',
      assembly: 'assembly', // Assembly language support
    }
    return map[lang] || 'plaintext'
  }

  // Editor colours: the student picks dark or light (kept in this browser for next time)
  const [editorMode, changeEditorMode] = useEditorMode()

  runCodeRef.current = runCodeOnly

  // ================= RENDER =================
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#000' }}>
        <Spinner animation="border" variant="light" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert variant="dark" style={{ background: '#111', color: '#ff6b35', borderColor: '#ff6b35', margin: '16px' }}>
        {error}
      </Alert>
    )
  }

  const timeTone = timeLeft == null ? 'ok' : timeLeft <= 60 ? 'danger' : timeLeft <= 300 ? 'warn' : 'ok'
  const positives = currentChallenge?.testSpec?.positiveTests || []
  const negatives = currentChallenge?.testSpec?.negativeTests || []
  const passedCount = result?.tests?.filter(t => t.passed).length || 0
  const testCount = result?.tests?.length || 0
  // Description: lines that look like headings ("Input", "Output", "Constraints", "Example") become subheadings
  const isHeading = (line: string) => /^\s*(input|output|constraints?|examples?|note|explanation)\b.*:?\s*$/i.test(line) && line.trim().length < 40

  return (
    <div className="cc">
      {/* Toolbar, buttons, editor and console styles — shared with the Aptitude part's programming questions */}
      <ExamIdeStyles />
      {showResumeBanner && (
        <div className="cc-banner"><FiCheckCircle /> Previous session restored — your code has been loaded</div>
      )}

      {/* ── Top bar ── */}
      <div className="cc-top">
        {/* Same header as the Aptitude part: parts · question count on the left; timer · full screen · Submit on the right */}
        <div className="cc-top-left">
          {examParts ? (
            <div className="cc-parts" aria-label="Exam parts">
              {examParts.map((pt, i) => (
                <React.Fragment key={pt.letter}>
                  {i > 0 && <span className="cc-parts-sep">›</span>}
                  {pt.state === 'next' && onSwitchPart ? (
                    <button type="button" className={`cc-part next switchable`} onClick={() => onSwitchPart(pt.roundType)} title={`Go to Part ${pt.letter} — your answers here stay saved`}>
                      <b>{pt.letter}</b> {pt.name}
                    </button>
                  ) : (
                    <span className={`cc-part ${pt.state}`}>
                      <b>{pt.state === 'done' ? '✓' : pt.letter}</b> {pt.name}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <span className="cc-brand">Coding Round</span>
          )}
          <span className="cc-sep" />
          <span className="cc-top-count">Question <b>{currentQuestionIndex + 1}</b> of {challenges.length}</span>
        </div>
        <div className="cc-top-right">
          <div className={`cc-timer ${timeTone}`} role="timer">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
            {formatTime(timeLeft)}
          </div>
          <button className="cc-btn danger cc-top-submit" onClick={() => (onRequestExamSubmit ? onRequestExamSubmit() : setConfirmSubmit(true))} disabled={submitted || isRunning}>
            {onRequestExamSubmit ? 'Submit exam' : 'Submit'}
          </button>
        </div>
      </div>

      <div className="cc-body">
       {/* Problem + editor, with the footer navigation underneath (the side panel stays full height) */}
       <div className="cc-mainwrap">
        <div className="cc-mainrow" ref={bodyRef}>
        {/* ── Problem ── */}
        {showQuestionPanel ? (
          <div className="cc-problem" style={{ width: `${panelPct}%` }}>
            <div className="cc-problem-head">
              <span className="cc-problem-tab"><FiFileText /> Description</span>
              <div className="cc-problem-actions">
                <button
                  className="cc-mini-btn"
                  onClick={() => setPanelPct(p => (p >= PANEL_WIDE - 1 ? PANEL_DEFAULT : PANEL_WIDE))}
                  title={panelPct >= PANEL_WIDE - 1 ? 'Make narrower' : 'Make wider'}
                  aria-label={panelPct >= PANEL_WIDE - 1 ? 'Make problem panel narrower' : 'Make problem panel wider'}
                >
                  {panelPct >= PANEL_WIDE - 1 ? '⇤' : '⇥'}
                </button>
                <button className="cc-mini-btn" onClick={() => setShowQuestionPanel(false)} title="Hide problem" aria-label="Hide problem panel">«</button>
              </div>
            </div>
            <div className="cc-problem-scroll">
              {/* Same layout as the programming questions in the Aptitude part */}
              <div className="cc-qhead">
                <span className="cc-qnum">Q{currentQuestionIndex + 1}</span>
                <span className="cc-qtag">Programming</span>
                {currentChallenge?.maxScore ? <span className="cc-points">{currentChallenge.maxScore} pts</span> : null}
              </div>
              <h1 className="cc-title">{currentChallenge?.title}</h1>

              {currentChallenge?.description?.trim() && (
                <div className="cc-desc">
                  {currentChallenge.description.split('\n').map((line, i) => {
                    if (line.trim() === '') return <div key={i} className="cc-gap" />
                    if (isHeading(line)) return <h3 key={i}>{line.replace(/:\s*$/, '')}</h3>
                    return <p key={i}>{line}</p>
                  })}
                </div>
              )}

              <div className="cc-io-note">
                Read the input from <b>standard input</b> and print the answer to <b>standard output</b>.
              </div>

              {positives.map((test, idx) => (
                <div key={`pos-${idx}`} className="cc-example">
                  <div className="cc-example-head">Example {idx + 1}</div>
                  <div className="cc-example-body">
                    <div><span>Input</span><pre>{unescapeText(test.input) || ' '}</pre></div>
                    <div><span>Output</span><pre className="ok">{unescapeText(test.expectedOutput) || ' '}</pre></div>
                  </div>
                </div>
              ))}
              {positives.length === 0 && (
                <div className="cc-hint">No examples were provided for this question.</div>
              )}

              {negatives.map((test, idx) => (
                <div key={`neg-${idx}`} className="cc-example neg">
                  <div className="cc-example-head">Invalid input {negatives.length > 1 ? idx + 1 : ''} · your program should not crash</div>
                  <div className="cc-example-body">
                    <div><span>Input</span><pre>{unescapeText(test.input) || ' '}</pre></div>
                    <div><span>Output</span><pre className={unescapeText(test.expectedOutput) ? 'ok' : 'muted'}>{unescapeText(test.expectedOutput) || 'No specific output'}</pre></div>
                  </div>
                </div>
              ))}
            </div>

          </div>
        ) : (
          <button className="cc-rail" onClick={() => setShowQuestionPanel(true)} title="Show problem" aria-label="Show problem panel">
            <span>»</span>
            <span className="cc-rail-label"><FiFileText /> Problem</span>
          </button>
        )}
        {showQuestionPanel && (
          <div
            className={'cc-divider' + (resizing ? ' active' : '')}
            onMouseDown={e => { e.preventDefault(); setResizing(true) }}
            onDoubleClick={() => setPanelPct(PANEL_DEFAULT)}
            role="separator"
            aria-orientation="vertical"
            title="Drag to resize · double-click to reset"
          />
        )}

        {/* ── Editor ── */}
        <div className="cc-work">
          <div className="cc-toolbar">
            <div className="cc-toolbar-left">
              <select
                className="cc-select"
                value={language}
                onChange={(e) => {
                  const newLang = e.target.value
                  setLanguage(newLang)
                  const newDefaultCode = DEFAULT_CODE[newLang] || DEFAULT_CODE.javascript
                  setCode(newDefaultCode)
                  if (currentChallenge) setCodes(prev => ({ ...prev, [currentChallenge._id]: newDefaultCode }))
                }}
                aria-label="Language"
              >
                {LANGUAGES.map(lang => <option key={lang.id} value={lang.id}>{lang.name}</option>)}
              </select>
              <button
                className="cc-btn ghost sm"
                onClick={() => {
                  const fresh = DEFAULT_CODE[language] || DEFAULT_CODE.javascript
                  setCode(fresh)
                  if (currentChallenge) setCodes(prev => ({ ...prev, [currentChallenge._id]: fresh }))
                }}
                disabled={submitted}
                title="Replace your code with the starter template"
              >
                Reset code
              </button>
            </div>
            <div className="cc-toolbar-right">
              <EditorThemeSwitch mode={editorMode} onChange={changeEditorMode} />
              <button className="cc-btn ghost" onClick={() => { setShowTerminal(true); runCodeOnly() }} disabled={isRunning}>
                <FiPlay /> {isRunning ? 'Running…' : 'Run'}
              </button>
              <button className="cc-btn primary" onClick={() => { setShowTerminal(true); runAllTests() }} disabled={isRunning}>
                <FaFlask /> {isRunning ? 'Testing…' : 'Run tests'}
              </button>
            </div>
          </div>

          <div className={'cc-editor ' + editorMode}>
            <Editor
              height="100%"
              language={getMonacoLanguage(language)}
              value={code}
              onChange={handleCodeChange}
              onMount={handleEditorDidMount}
              theme={examEditorTheme(editorMode)}
              beforeMount={defineExamEditorThemes}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                lineHeight: 22,
                fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                automaticLayout: true,
                wordWrap: 'on',
                padding: { top: 14, bottom: 14 },
                renderLineHighlight: 'line',
                cursorBlinking: 'smooth',
                contextmenu: ALLOW_EDITOR_CLIPBOARD,
                scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
              }}
            />
          </div>

          {/* Console: Testcase / Test Result tabs (a slim bar while collapsed) */}
          <ConsolePanel
            open={showTerminal}
            onToggle={() => setShowTerminal(p => !p)}
            maximized={consoleMax}
            onToggleMax={() => setConsoleMax(p => !p)}
            tab={consoleTab}
            onTab={tabName => { setConsoleTab(tabName); setShowTerminal(true) }}
            cases={runCases}
            onCasesChange={setRunCases}
            result={result}
            isRunning={isRunning}
            light={editorMode === 'light'}
            readOnly={submitted}
          />
        </div>
        </div>{/* /cc-mainrow */}

        {/* ── Footer navigation (same as the Aptitude part) ── */}
        {(() => {
          const isLastProblem = currentQuestionIndex >= challenges.length - 1
          const otherPart = examParts?.find((pt) => pt.state === 'next')
          const goTo = (idx: number) => { setCurrentQuestionIndex(idx); setResult(null) }
          return (
            <div className="cc-foot">
              <button type="button" className="cc-btn ghost" disabled={currentQuestionIndex === 0} onClick={() => goTo(currentQuestionIndex - 1)}>← Previous</button>
              {!isLastProblem ? (
                <button type="button" className="cc-btn primary" onClick={() => goTo(currentQuestionIndex + 1)}>Save &amp; Next →</button>
              ) : onRequestExamSubmit && (examParts?.length || 0) > 1 ? (
                <button type="button" className="cc-btn primary" disabled={submitted} onClick={() => {
                  if (otherPart && onSwitchPart) onSwitchPart(otherPart.roundType)
                  else onRequestExamSubmit()
                }}>{otherPart ? 'Go to next part →' : 'Finish exam'}</button>
              ) : (
                <button type="button" className="cc-btn primary" disabled={submitted || isRunning} onClick={() => (onRequestExamSubmit ? onRequestExamSubmit() : setConfirmSubmit(true))}>Finish &amp; Submit</button>
              )}
            </div>
          )
        })()}
       </div>{/* /cc-mainwrap */}

        {/* ── Right panel: questions of every part, and the camera ── */}
        <div className="cc-side">
          <div className="cc-panel">
            <div className="cc-panel-title">Questions</div>
            {(examParts || [{ roundType: 'coding', letter: '', name: '', state: 'current' as const, count: challenges.length }]).map((pt) => (
              <div key={pt.roundType} className={`cc-psec${pt.state === 'current' ? ' is-current' : ''}`}>
                {examParts && (
                  <div className="cc-psec-head">
                    <b>{pt.state === 'done' ? '✓' : pt.letter}</b> {pt.name}
                    <small>{pt.state === 'current' ? 'You are here' : pt.state === 'done' ? 'Submitted' : 'Click to open'}</small>
                  </div>
                )}
                <div className="cc-grid">
                  {pt.state === 'current'
                    ? challenges.map((ch, i) => {
                        const src = (codes[ch._id] || '').trim()
                        const written = !!src && !Object.values(DEFAULT_CODE).some((d) => d.trim() === src)
                        return (
                          <button key={ch._id} className={`cc-cell${i === currentQuestionIndex ? ' current' : written ? ' done' : ''}`}
                            onClick={() => { setCurrentQuestionIndex(i); setResult(null) }} aria-label={`Problem ${i + 1}${written ? ', code written' : ''}`}>
                            {i + 1}
                          </button>
                        )
                      })
                    : Array.from({ length: pt.count || 1 }).map((_, i) => (
                        <button key={i} className={`cc-cell other${pt.state === 'done' ? ' locked' : pt.done?.[i] ? ' done' : ''}`}
                          disabled={pt.state === 'done' || !onSwitchPart} onClick={() => onSwitchPart?.(pt.roundType)}
                          aria-label={`Part ${pt.letter} question ${i + 1}${pt.done?.[i] ? ', answered' : ''}`}>
                          {i + 1}
                        </button>
                      ))}
                </div>
              </div>
            ))}
            <div className="cc-legend">
              <span><i className="done" /> Written</span>
              <span><i /> Not started</span>
              <span><i className="current" /> Current</span>
            </div>
          </div>

          {/* Camera */}
            {/* Camera preview only: proctoring (face / gaze) is still tallied in the background and
                sent with the submission for review, but nothing here flashes, changes colour or
                counts violations — that distracts the student mid-exam */}
            <div className="cc-cam">
              {cameraError ? (
                <div className="cc-cam-error">
                  <span><FiAlertTriangle /> {cameraError}</span>
                  <button className="cc-btn ghost sm" onClick={startCamera}>Retry camera</button>
                </div>
              ) : (
                <div className="cc-cam-row">
                  <div className="cc-cam-video">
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
                  <div className="cc-cam-info">
                    <span className="cc-cam-label"><span className={'cc-rec' + (cameraStream ? ' on' : '')} /> {cameraStream ? 'Recording' : 'Starting camera…'}</span>
                  </div>
                </div>
              )}
            </div>
        </div>
      </div>

      {/* Submit confirmation */}
      {confirmSubmit && !submitted && (
        <div className="cc-dialog-wrap" role="dialog" aria-modal="true">
          <div className="cc-dialog">
            <h3>Submit your code?</h3>
            <p>
              {challenges.length > 1
                ? <>Your code for all <b>{challenges.length}</b> questions will be submitted and checked against the hidden test cases.</>
                : <>Your code will be submitted and checked against the hidden test cases.</>}
            </p>
            {result && testCount > 0 && passedCount < testCount && (
              <p className="warn">Your last test run passed {passedCount} of {testCount} tests.</p>
            )}
            <p className="sub">You can’t edit your code after submitting.</p>
            <div className="cc-dialog-actions">
              <button className="cc-btn ghost" onClick={() => setConfirmSubmit(false)}>Keep coding</button>
              <button className="cc-btn danger" onClick={() => { setConfirmSubmit(false); handleSubmit(false) }}>Submit now</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .cc { --bg: #0b0d10; --panel: #13161b; --panel2: #191d23; --line: #262b33; --text: #e9ecf1; --muted: #8b93a1; --accent: #ff7a1a;
              position: fixed; inset: 0; display: flex; flex-direction: column; background: var(--bg); color: var(--text); font-size: 14px; }
        .cc button { font-family: inherit; }
        .cc-banner { position: absolute; top: 72px; left: 50%; z-index: 20; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 99px; background: #15803d; color: #fff; font-size: 13px; font-weight: 600; animation: cc-fade .5s ease 3.5s forwards; }
        @keyframes cc-fade { to { opacity: 0; pointer-events: none; } }

        .cc-top { display: flex; align-items: center; justify-content: space-between; gap: 24px; width: 100%; box-sizing: border-box; height: 64px; padding: 0 24px; border-bottom: 1px solid var(--line); background: var(--panel); flex-shrink: 0; }
        .cc-top-count { color: var(--muted); font-size: 14px; white-space: nowrap; }
        .cc-top-count b { color: var(--text); }
        .cc-btn.cc-top-submit { height: 40px; padding: 0 20px; border-radius: 10px; font-size: 14px; }
        /* Thin, quiet scrollbars inside the exam (the portal's global ones are thick and orange) */
        .cc, .cc * { scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.16) transparent; }
        .cc ::-webkit-scrollbar { width: 8px !important; height: 8px !important; background: transparent !important; }
        .cc ::-webkit-scrollbar-track { background: transparent !important; }
        .cc ::-webkit-scrollbar-thumb { background: rgba(255,255,255,.14) !important; border: 2px solid transparent !important; border-radius: 99px !important; background-clip: padding-box !important; }
        .cc ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,.28) !important; background-clip: padding-box !important; }
        .cc ::-webkit-scrollbar-corner { background: transparent !important; }
        /* Footer navigation — same as the Aptitude part */
        .cc-mainwrap { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
        .cc-mainrow { flex: 1; min-height: 0; display: flex; }
        .cc-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 40px; border-top: 1px solid var(--line); background: var(--panel); flex-shrink: 0; }
        .cc-foot .cc-btn { height: 40px; padding: 0 20px; border-radius: 10px; font-size: 14px; }
        .cc-foot .cc-btn.ghost { background: transparent; }
        .cc-parts { display: flex; align-items: center; gap: 8px; }
        .cc-parts-sep { color: #4b5563; }
        .cc-part { display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px 4px 4px; border: 1px solid var(--line); border-radius: 99px; color: var(--muted); font-size: 13px; font-weight: 650; white-space: nowrap; }
        .cc-part b { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--panel2); color: var(--text); font-size: 11px; }
        .cc-part.done { border-color: rgba(34,197,94,.4); color: #86efac; }
        .cc-part.done b { background: #16a34a; color: #fff; }
        .cc-part.current { border-color: var(--accent); color: #fff; background: rgba(255,122,26,.1); }
        .cc-part.current b { background: var(--accent); color: #fff; }
        .cc-part.switchable { background: transparent; cursor: pointer; font-family: inherit; }
        .cc-part.switchable:hover { border-color: #ff7a1a; color: #fff; }
        .cc-top-left, .cc-top-right { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .cc-brand { font-size: 15px; font-weight: 750; white-space: nowrap; }
        .cc-sep { width: 1px; height: 20px; background: var(--line); }
        .cc-qtabs { display: flex; gap: 6px; }
        .cc-qtab { height: 30px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 13px; font-weight: 700; cursor: pointer; }
        .cc-qtab.on { border-color: var(--accent); background: var(--accent); color: #fff; }
        .cc-icon-btn { display: grid; place-items: center; width: 36px; height: 36px; border: 1px solid var(--line); border-radius: 9px; background: var(--panel2); color: var(--muted); cursor: pointer; }
        .cc-icon-btn:hover { color: var(--text); border-color: #3a414c; }
        .cc-timer { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel2); font-size: 17px; font-weight: 750; font-variant-numeric: tabular-nums; }
        .cc-timer.warn { border-color: rgba(245,158,11,.5); color: #fbbf24; background: rgba(245,158,11,.08); }
        .cc-timer.danger { border-color: rgba(239,68,68,.6); color: #f87171; background: rgba(239,68,68,.1); animation: cc-blink 1s infinite; }
        @keyframes cc-blink { 50% { opacity: .65; } }


        .cc-body { flex: 1; display: flex; min-height: 0; }

        .cc-problem { flex-shrink: 0; min-width: 280px; display: flex; flex-direction: column; background: var(--panel); }
        .cc-problem-head { display: flex; align-items: center; justify-content: space-between; height: 42px; padding: 0 8px 0 16px; border-bottom: 1px solid var(--line); flex-shrink: 0; }
        .cc-problem-tab { display: inline-flex; align-items: center; gap: 7px; height: 100%; color: var(--text); font-size: 13px; font-weight: 700; box-shadow: inset 0 -2px 0 var(--accent); }
        .cc-problem-actions { display: flex; gap: 4px; }
        .cc-mini-btn { display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 7px; background: transparent; color: var(--muted); font-size: 15px; cursor: pointer; }
        .cc-mini-btn:hover { background: var(--panel2); color: var(--text); }
        .cc-problem-scroll { flex: 1; overflow-y: auto; padding: 24px 24px 20px; }
        .cc-divider { width: 6px; flex-shrink: 0; margin: 0 -3px; position: relative; z-index: 2; cursor: col-resize; background: transparent; }
        .cc-divider::after { content: ''; position: absolute; top: 0; bottom: 0; left: 50%; width: 1px; background: var(--line); transition: background .15s, width .15s; transform: translateX(-50%); }
        .cc-divider:hover::after, .cc-divider.active::after { width: 3px; background: var(--accent); }
        body.cc-resizing { cursor: col-resize !important; user-select: none !important; }
        body.cc-resizing .cc-work { pointer-events: none; }
        .cc-rail { display: flex; flex-direction: column; align-items: center; gap: 14px; width: 40px; flex-shrink: 0; padding: 12px 0; border: 0; border-right: 1px solid var(--line); background: var(--panel); color: var(--muted); cursor: pointer; }
        .cc-rail:hover { color: var(--text); background: var(--panel2); }
        .cc-rail-label { display: inline-flex; align-items: center; gap: 6px; writing-mode: vertical-rl; font-size: 12.5px; font-weight: 700; letter-spacing: .04em; }
        .cc-rail-label svg { transform: rotate(90deg); }
        .cc-ex { margin-bottom: 14px; }
        .cc-ex-title { margin-bottom: 6px; color: var(--text); font-size: 13.5px; font-weight: 700; }
        .cc-ex-block { padding: 10px 14px; border-left: 3px solid #3a414c; border-radius: 0 8px 8px 0; background: var(--bg); }
        .cc-ex-block.neg { border-left-color: rgba(239,68,68,.5); }
        .cc-ex-row { display: flex; align-items: baseline; gap: 8px; }
        .cc-ex-row + .cc-ex-row { margin-top: 6px; }
        .cc-ex-row b { flex-shrink: 0; width: 56px; color: var(--muted); font-size: 13px; font-weight: 700; }
        .cc-ex-row pre { flex: 1; min-width: 0; margin: 0; color: #e9ecf1; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 13px; white-space: pre-wrap; word-break: break-word; }
        .cc-ex-row pre.muted { color: var(--muted); font-family: inherit; }
        .cc-kicker { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
        .cc-points { padding: 2px 8px; border-radius: 99px; background: rgba(255,122,26,.12); color: #ffa766; letter-spacing: 0; text-transform: none; }
        .cc-title { margin: 0 0 14px; color: #f5f7fa; font-size: 18px; font-weight: 650; line-height: 1.6; }
        .cc-qhead { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
        .cc-qnum { color: var(--muted); font-size: 13px; font-weight: 800; letter-spacing: .04em; }
        .cc-qtag { padding: 3px 10px; border-radius: 99px; background: rgba(59,130,246,.14); color: #93c5fd; font-size: 11.5px; font-weight: 700; }
        .cc-io-note { margin: 4px 0 16px; padding: 10px 12px; border-radius: 10px; background: rgba(59,130,246,.08); color: #b9c6dc; font-size: 13px; line-height: 1.5; }
        .cc-io-note b { color: #dbe6f7; }
        .cc-hint { margin-top: 8px; color: var(--muted); font-size: 12.5px; }
        .cc-desc p { margin: 0 0 8px; color: #c7ccd5; font-size: 14px; line-height: 1.7; }
        .cc-desc h3, .cc-section h3 { margin: 18px 0 8px; color: #fff; font-size: 14px; font-weight: 750; }
        .cc-gap { height: 6px; }
        .cc-section { margin-top: 22px; }
        .cc-muted { margin: -2px 0 10px; color: var(--muted); font-size: 13px; }
        .cc-example { margin-bottom: 10px; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: var(--bg); }
        .cc-example-head { padding: 7px 12px; border-bottom: 1px solid var(--line); background: var(--panel2); color: var(--muted); font-size: 12px; font-weight: 700; }
        .cc-example-body { display: grid; grid-template-columns: 1fr 1fr; }
        .cc-example-body > div { padding: 10px 12px; min-width: 0; }
        .cc-example-body > div + div { border-left: 1px solid var(--line); }
        .cc-example-body span { display: block; margin-bottom: 4px; color: var(--muted); font-size: 11.5px; font-weight: 600; }
        .cc-example-body pre { margin: 0; color: #e9ecf1; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 13px; white-space: pre-wrap; word-break: break-word; }
        .cc-example-body pre.ok { color: #86efac; }
        .cc-example-body pre.bad { color: #fca5a5; }
        .cc-example-body pre.muted { color: var(--muted); font-family: inherit; font-size: 12.5px; }
        .cc-example.neg { border-color: rgba(239,68,68,.25); }

        .cc-side { width: 320px; flex-shrink: 0; display: flex; flex-direction: column; gap: 14px; padding: 18px; border-left: 1px solid var(--line); background: var(--panel); overflow: hidden; }
        .cc-panel { flex: 1; min-height: 0; overflow-y: auto; }
        .cc-panel-title { margin-bottom: 12px; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
        .cc-psec + .cc-psec { margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--line); }
        .cc-psec-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; color: var(--text); font-size: 13px; font-weight: 700; }
        .cc-psec-head b { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--panel2); border: 1px solid var(--line); font-size: 11px; }
        .cc-psec.is-current .cc-psec-head b { background: var(--accent); border-color: var(--accent); color: #fff; }
        .cc-psec-head small { margin-left: auto; color: var(--muted); font-size: 11px; font-weight: 600; }
        .cc-grid { display: grid; grid-template-columns: repeat(auto-fill, 36px); gap: 6px; }
        .cc-cell { width: 36px; height: 36px; padding: 0; border: 1.5px solid var(--line); border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 13px; font-weight: 700; cursor: pointer; }
        .cc-cell:hover:not(:disabled) { border-color: #3a414c; color: var(--text); }
        .cc-cell.done { border-color: rgba(34,197,94,.5); background: rgba(34,197,94,.14); color: #86efac; }
        .cc-cell.current { border-color: var(--accent); background: var(--accent); color: #fff; }
        .cc-cell.other { border-style: dashed; }
        .cc-cell.other:hover:not(:disabled) { border-color: var(--accent); color: #fff; }
        .cc-cell.locked { opacity: .45; cursor: not-allowed; }
        .cc-legend { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 10px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11.5px; }
        .cc-legend span { white-space: nowrap; }
        .cc-legend span { display: flex; align-items: center; gap: 8px; }
        .cc-legend i { width: 12px; height: 12px; border-radius: 4px; border: 1.5px solid var(--line); background: var(--panel2); }
        .cc-legend i.done { border-color: rgba(34,197,94,.5); background: rgba(34,197,94,.3); }
        .cc-legend i.current { border-color: var(--accent); background: var(--accent); }
        .cc-cam { flex-shrink: 0; align-self: stretch; width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel2); transition: background .2s, border-color .2s; }
        .cc-side .cc-cam-row { flex-direction: column; align-items: stretch; }
        .cc-side .cc-cam-video { width: 100%; }
        .cc-cam-row { display: flex; align-items: center; gap: 12px; }
        .cc-cam-video { position: relative; width: 150px; flex-shrink: 0; border-radius: 8px; overflow: hidden; background: #000; }
        .cc-cam-video video { display: block; width: 100%; }
        .cc-cam-info { display: flex; flex-direction: column; gap: 6px; min-width: 0; font-size: 12.5px; }
        .cc-cam-label { display: inline-flex; align-items: center; gap: 7px; color: var(--muted); font-weight: 600; }
        .cc-rec { width: 8px; height: 8px; border-radius: 50%; background: #4b5563; }
        .cc-rec.on { background: #94a3b8; }
        .cc-cam-error { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; color: #fca5a5; font-size: 12.5px; }

        .cc-work { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; background: #0f172a; }

        .cc-dialog-wrap { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(3,5,8,.72); backdrop-filter: blur(3px); }
        .cc-dialog { width: min(440px, 100%); padding: 26px 26px 22px; border: 1px solid var(--line); border-radius: 16px; background: var(--panel); box-shadow: 0 30px 60px rgba(0,0,0,.5); }
        .cc-dialog h3 { margin: 0 0 8px; color: #fff; font-size: 19px; font-weight: 750; }
        .cc-dialog p { margin: 0 0 6px; color: #c7ccd5; font-size: 14.5px; line-height: 1.55; }
        .cc-dialog p b { color: #fff; }
        .cc-dialog p.warn { color: #fbbf24; }
        .cc-dialog p.sub { color: var(--muted); font-size: 13px; }
        .cc-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }

        @media (max-width: 991.98px) {
          .cc-body { flex-direction: column; overflow-y: auto; }
          .cc-problem { width: 100% !important; min-width: 0; max-height: 45vh; border-bottom: 1px solid var(--line); }
          .cc-side { width: 100%; border-left: 0; border-top: 1px solid var(--line); overflow: visible; }
          .cc-panel { overflow: visible; }
          .cc-divider, .cc-rail { display: none; }
          .cc-work { min-height: 70vh; }
          .cc-theme-switch button { padding: 0 9px; }
        }
      `}</style>
    </div>
  )
}