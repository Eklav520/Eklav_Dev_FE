import React, { useEffect, useRef, useState } from 'react'
import { Button, Card, Container, Row, Col, Spinner, Badge, ProgressBar, Alert, Modal, Form } from 'react-bootstrap'
import { useAuthContext } from '@/context/useAuthContext'
import { FaMicrophone, FaStop, FaStar, FaLightbulb, FaCheckCircle, FaRedo, FaPlay, FaExclamationTriangle, FaMobileAlt, FaKeyboard, FaArrowLeft, FaLock, FaTrophy } from 'react-icons/fa'
import { useNavigate } from 'react-router-dom'

type Prompt = {
  _id: string
  text: string
}

type Feedback = {
  correctedTranscript: string
  grammar: string
  fluency: string
  vocabulary: string
  pronunciation: string
  recommendations: string
  score: number
  scores?: { grammar: number; fluency: number; vocabulary: number; sentence: number }
  studentAudioUrl?: string
  correctedAudioUrl?: string
}

type JamHistory = {
  monthlyLimit: number
  attemptsUsed: number
  remainingAttempts: number
  summary: {
    bestScore: number | null
    latestScore: number | null
    trend?: 'FIRST' | 'IMPROVED' | 'DROPPED' | 'SAME' | 'NA'
  }
  attempts: {
    attempt: number
    score: number
    date: string
    promptText?: string | null
    breakdown?: Record<string, string> | null
    scores?: { grammar: number; fluency: number; vocabulary: number; sentence: number } | null
    studentAudioUrl?: string | null
    correctedAudioUrl?: string | null
  }[]
}

const SpeakingPractice: React.FC = () => {
  const { user } = useAuthContext()
  const navigate = useNavigate()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const token = user?.token

  // Full access (status === 'approved', same as institute-granted students)
  // OR a standalone "justAMinute" module purchase both give the full
  // 30-session monthly allowance instead of the 5-session free trial —
  // server-enforced in POST /speaking/submit and GET /api/just-a-minute/history,
  // so `history.monthlyLimit` below is always the real, already-correct number.
  type ModulePlan = '6months' | '12months'
  const [moduleInfo, setModuleInfo] = useState<{ fullAccess: boolean; active: boolean; plans: Record<ModulePlan, number>; label: string; endDate?: string | null } | null>(null)
  // Tracks whether the module-access check has actually returned yet. Until
  // it has, `hasAccess` falling back to a `user.status` guess caused a
  // flash of the wrong UI on slow networks — locked/price-picker briefly
  // shown to already-purchased students, or the Start button briefly
  // enabled for students who turn out to be locked. Gate on this instead of
  // guessing so nothing renders until the real answer is known.
  const [moduleInfoLoaded, setModuleInfoLoaded] = useState(false)
  const [buyingPlan, setBuyingPlan] = useState<ModulePlan | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<ModulePlan>('12months')
  const [buyError, setBuyError] = useState<string | null>(null)

  const fetchModuleAccess = () => {
    if (!token) return
    fetch(`${baseURL}/api/student/module-access`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (!data.success) return
        const mod = data.modules?.justAMinute
        setModuleInfo({
          fullAccess: !!data.fullAccess,
          active: !!mod?.active,
          plans: { '6months': mod?.plans?.['6months'] ?? 19900, '12months': mod?.plans?.['12months'] ?? 34900 },
          label: mod?.label ?? 'Just A Minute',
          endDate: mod?.endDate ?? null,
        })
      })
      .catch(() => {})
      .finally(() => setModuleInfoLoaded(true))
  }
  useEffect(fetchModuleAccess, [token, baseURL])

  const hasAccess = moduleInfoLoaded && (moduleInfo ? (moduleInfo.fullAccess || moduleInfo.active) : user?.status?.toLowerCase() === 'approved')
  const modulePurchased = moduleInfoLoaded && !!moduleInfo?.active && !moduleInfo?.fullAccess

  const buyModule = (plan: ModulePlan) => {
    if (!token || buyingPlan) return
    setBuyingPlan(plan)
    setBuyError(null)
    fetch(`${baseURL}/api/student/module-access/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ moduleKey: 'justAMinute', plan }),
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
                body: JSON.stringify({ ...response, moduleKey: 'justAMinute', plan }),
              })
              const verifyData = await verifyRes.json()
              if (!verifyData.success) throw new Error(verifyData.message || 'Payment verification failed')
              fetchModuleAccess()
              fetchJamHistory()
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
  // unlock — mirrors buyModule above but hits the single-attempt endpoints
  // and just raises this month's attempt cap by 1 (server-side) rather than
  // touching moduleAccess.
  const SINGLE_ATTEMPT_PRICE_RUPEES = 9
  const [buyingSingleAttempt, setBuyingSingleAttempt] = useState(false)
  const buySingleAttempt = () => {
    if (!token || buyingSingleAttempt) return
    setBuyingSingleAttempt(true)
    setBuyError(null)
    fetch(`${baseURL}/api/student/module-access/single-attempt/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ moduleKey: 'justAMinute' }),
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
                body: JSON.stringify({ ...response, moduleKey: 'justAMinute' }),
              })
              const verifyData = await verifyRes.json()
              if (!verifyData.success) throw new Error(verifyData.message || 'Payment verification failed')
              fetchJamHistory()
            } catch (e: any) {
              setBuyError(e.message || 'Payment verification failed. Contact support.')
            } finally {
              setBuyingSingleAttempt(false)
            }
          },
          modal: { ondismiss: () => setBuyingSingleAttempt(false) },
        }
        const razorpay = new (window as any).Razorpay(options)
        razorpay.on('payment.failed', (response: any) => {
          setBuyError(`Payment failed: ${response.error?.description || 'Unknown error'}`)
          setBuyingSingleAttempt(false)
        })
        razorpay.open()
      })
      .catch((e) => { setBuyError(e.message || 'Failed to start payment'); setBuyingSingleAttempt(false) })
  }

  // Reads the same --dash-* CSS vars StudentLayout sets for dark mode
  // (light-mode values as fallback), so this page re-themes along with
  // the rest of the portal without needing its own theme plumbing.
  const PAGE_TEXT = 'var(--dash-text, #1a1a2e)'
  const PAGE_GRAY = 'var(--dash-gray, #6c757d)'
  const CARD_BG = 'var(--dash-card-bg, #ffffff)'

  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)

  const [loadingPrompt, setLoadingPrompt] = useState(false)
  const [recording, setRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [manualTranscript, setManualTranscript] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [loading, setLoading] = useState(false)
  const [sampleAnswer, setSampleAnswer] = useState<string>('')
  const [recordingTime, setRecordingTime] = useState(0)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunks = useRef<Blob[]>([])
  const recognitionRef = useRef<any>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const audioStreamRef = useRef<MediaStream | null>(null)

  const [maxDuration] = useState(60)
  const [timeUp, setTimeUp] = useState(false)
  const [history, setHistory] = useState<JamHistory | null>(null)

  const [loadingHistory, setLoadingHistory] = useState(false)
  const [loadingNewTopic, setLoadingNewTopic] = useState(false)
  const [showMobileHelp, setShowMobileHelp] = useState(false)
  const [recordingError, setRecordingError] = useState<string>('')
  const [isMobile, setIsMobile] = useState(false)
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null)
  const [isWebView, setIsWebView] = useState(false)
  const [showManualInput, setShowManualInput] = useState(false)
  const [pendingAudioUri, setPendingAudioUri] = useState<string | null>(null)
  const [selectedAttempt, setSelectedAttempt] = useState<JamHistory['attempts'][0] | null>(null)
  const [preloadedPrompt, setPreloadedPrompt] = useState<Prompt | null>(null)
  const [availableMonths, setAvailableMonths] = useState<string[]>([])
  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [scoreFilter, setScoreFilter] = useState<'all' | 'excellent' | 'good' | 'needs'>('all')
  const [loadingPreloadedPrompt, setLoadingPreloadedPrompt] = useState(false)
  const [activeTab, setActiveTab] = useState('your-answer')
  const [attemptsPage, setAttemptsPage] = useState(1)
  const finalTranscriptRef = useRef('')
  const sessionIdRef = useRef<string>('')
  const isSubmittingRef = useRef(false)
  const isStoppingRef = useRef(false)
  const [submissionFailed, setSubmissionFailed] = useState(false)
  const lastSubmitDataRef = useRef<{ audio: Blob | string; transcript: string } | null>(null)

  // The server already returns the correct effective limit in
  // history.monthlyLimit — full unlock (30), or 0 plus any single-attempt
  // top-ups a locked student bought this month. Gate purely on that count
  // rather than `hasAccess`, so a bought single attempt is actually usable
  // even though the module itself is still locked.
  const maxAllowedAttempts = history?.monthlyLimit ?? 0
  const attemptsAvailable = !!history && history.attemptsUsed < maxAllowedAttempts
  const isLimitReached = !attemptsAvailable

  useEffect(() => {
    // Check if mobile device
    const checkMobile = () => {
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
      setIsMobile(isMobileDevice)

      // Check if in WebView
      const isInWebView = typeof (window as any).ReactNativeWebView !== 'undefined'
      setIsWebView(isInWebView)

      // Show help modal on mobile first visit
      if (isMobileDevice && !localStorage.getItem('mobileHelpShown') && !isInWebView) {
        setTimeout(() => {
          setShowMobileHelp(true)
        }, 1000)
      }

      // For WebView, set up message handler
      if (isInWebView) {
        console.log('Running in WebView environment');
        // Set up handler for native audio ready
        (window as any).onNativeAudioReady = handleNativeAudioReady
      }
    }

    checkMobile()

    // Cleanup on unmount
    return () => {
      stopAllMedia()
      if (isWebView) {
        (window as any).onNativeAudioReady = null
      }
    }
  }, [])

  // Handle audio URI from native (WebView)
  const handleNativeAudioReady = (audioUri: string) => {
    const currentSession = sessionIdRef.current

    if (!currentSession) return

    // âŒ stale callback â†' ignore
    if (currentSession !== sessionIdRef.current) {
      console.warn('Stale native audio ignored')
      return
    }

    if (finalTranscriptRef.current.trim()) {
      submitAudioToBackend(audioUri, finalTranscriptRef.current)
    } else {
      setPendingAudioUri(audioUri)
      setShowManualInput(true)
    }
  }


  const stopAllMedia = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
        recognitionRef.current.onend = null
      } catch (e) {
        console.log('Speech recognition cleanup:', e)
      }
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }

    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach(track => track.stop())
      audioStreamRef.current = null
    }

    if (audioContext) {
      audioContext.close()
    }
  }

  useEffect(() => {
    if (token) {
      fetchJamHistory()
      fetchAvailableMonths()
      preloadPrompt()
    }

    return () => {
      stopAllMedia()
    }
  }, [token])

  useEffect(() => {
    if (selectedMonth) {
      fetchJamHistory(selectedMonth)
      setAttemptsPage(1)
    }
  }, [selectedMonth])

  const fetchJamHistory = async (month?: string) => {
    if (!token) return
    try {
      setLoadingHistory(true)
      const url = month
        ? `${baseURL}/api/just-a-minute/history?month=${month}`
        : `${baseURL}/api/just-a-minute/history`
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) throw new Error('History fetch failed')
      const data = await res.json()
      setHistory(data)
    } catch (err) {
      console.error('JAM history error', err)
    } finally {
      setLoadingHistory(false)
    }
  }

  const fetchAvailableMonths = async () => {
    // Always generate last 6 months so the dropdown is never empty
    const generated: string[] = []
    const now = new Date()
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      generated.push(`${y}-${m}`)
    }
    setAvailableMonths(generated)
    // Pick current month as default
    if (!selectedMonth) setSelectedMonth(generated[0])

    // Also fetch from backend to know which months actually have data (for future use)
    if (!token) return
    try {
      const res = await fetch(`${baseURL}/api/just-a-minute/history/months`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data = await res.json()
      // Merge API months with generated — include any older months from DB not in last 6
      const merged = Array.from(new Set([...generated, ...(data.months || [])]))
        .sort()
        .reverse()
      setAvailableMonths(merged)
    } catch (err) {
      // Keep the generated months even if API fails
    }
  }

  // â­ Fetch speaking topic (for recording session)
  const fetchPrompt = async () => {
    const res = await fetch(`${baseURL}/speaking/prompt`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()

    sessionIdRef.current = crypto.randomUUID()
    isSubmittingRef.current = false
    isStoppingRef.current = false
    finalTranscriptRef.current = ''
    audioChunks.current = []

    setPrompt(data)
  }

  // Pre-load a topic for display on the start screen
  const preloadPrompt = async () => {
    if (!token) return
    try {
      setLoadingPreloadedPrompt(true)
      const res = await fetch(`${baseURL}/speaking/prompt`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      setPreloadedPrompt(data)
    } catch (err) {
      console.error('preloadPrompt error', err)
    } finally {
      setLoadingPreloadedPrompt(false)
    }
  }

  // â­ User clicks Start Speaking â€" use preloaded prompt if available
  const beginPractice = async () => {
    if (isLimitReached) return
    setShowPrompt(true)
    if (preloadedPrompt) {
      sessionIdRef.current = crypto.randomUUID()
      isSubmittingRef.current = false
      isStoppingRef.current = false
      finalTranscriptRef.current = ''
      audioChunks.current = []
      setPrompt(preloadedPrompt)
    } else {
      setLoadingPrompt(true)
      await fetchPrompt()
      setLoadingPrompt(false)
    }
  }

  const fetchSampleAnswer = async (question: string) => {
    try {
      const res = await fetch(`${baseURL}/speaking/sampleAnswer?prompt=${encodeURIComponent(question)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      setSampleAnswer(data.sampleAnswer)
    } catch (err) {
      console.error('Error fetching sample answer:', err)
    }
  }

  const checkMediaRecorderSupport = (): boolean => {
    return typeof MediaRecorder !== 'undefined' &&
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported('audio/webm')
  }

  const getSupportedMimeType = (): string | null => {
    const types = [
      'audio/webm',
      'audio/webm;codecs=opus',
      'audio/mp4',
      'audio/mp4;codecs=opus',
      'audio/ogg;codecs=opus',
      'audio/ogg',
      'audio/wav',
      'audio/mpeg'
    ]

    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type
      }
    }
    return 'audio/webm' // Fallback
  }

  const startRecording = async () => {
    setRecordingError('')
    setTranscript('')
    setManualTranscript('')
    setFeedback(null)
    setSampleAnswer('')
    setRecordingTime(0)
    setTimeUp(false)
    setShowManualInput(false)
    setPendingAudioUri(null)

    if (prompt) fetchSampleAnswer(prompt.text)

    // ðŸ"´ WEBVIEW MODE: Use native recording
    if (isWebView) {
      console.log('Using native recording via WebView')

      // Send message to React Native to start recording
      if ((window as any).ReactNativeWebView) {
        (window as any).ReactNativeWebView.postMessage(
          JSON.stringify({
            type: "START_AUDIO",
            promptId: prompt?._id || '',
            userId: user?.id || ''
          })
        )
      }

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => {
          if (prev + 1 >= maxDuration) {
            clearInterval(timerRef.current!)
            setTimeUp(true)
            stopRecording()
            return maxDuration
          }
          return prev + 1
        })
      }, 1000)

      setRecording(true)
      return
    }

    // ðŸ"µ BROWSER MODE: Use Web APIs
    try {
      // Request microphone permissions
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      })
      audioStreamRef.current = stream

      // Check MediaRecorder support
      if (!checkMediaRecorderSupport()) {
        if (isMobile) {
          setRecordingError('Media recording not fully supported on your mobile browser. Try using Chrome or Firefox on Android, or Safari on iOS.')
          setShowMobileHelp(true)
          return
        } else {
          setRecordingError('Your browser does not support audio recording. Please try Chrome, Firefox, or Edge.')
          return
        }
      }

      const mimeType = getSupportedMimeType()

      // Create MediaRecorder with options for better mobile compatibility
      const options = mimeType ? { mimeType } : {}
      mediaRecorderRef.current = new MediaRecorder(stream, options)
      audioChunks.current = []

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunks.current.push(event.data)
      }

      mediaRecorderRef.current.onerror = (event) => {
        console.error('MediaRecorder error:', event)
        setRecordingError('Recording error occurred. Please try again.')
        stopRecording()
      }

      // Start recording with timeslice for better mobile performance
      mediaRecorderRef.current.start(1000)
      setRecording(true)

      // Timer
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => {
          if (prev + 1 >= maxDuration) {
            clearInterval(timerRef.current!)
            setTimeUp(true)
            stopRecording()
            return maxDuration
          }
          return prev + 1
        })
      }, 1000)

      // Speech recognition with fallback (disable for mobile WebView)
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

      if (SpeechRecognition && !isWebView) {
        try {
          recognitionRef.current = new SpeechRecognition()
          recognitionRef.current.continuous = true
          recognitionRef.current.interimResults = true
          recognitionRef.current.lang = 'en-US'
          recognitionRef.current.maxAlternatives = 1

          // For iOS/Safari compatibility
          if (isMobile) {
            recognitionRef.current.interimResults = false
          }

          let finalTranscript = ''
          recognitionRef.current.onresult = (event: any) => {
            let finalTranscript = finalTranscriptRef.current
            let interimTranscript = ''

            for (let i = event.resultIndex; i < event.results.length; i++) {
              const chunk = event.results[i][0].transcript
              if (event.results[i].isFinal) {
                finalTranscript += ' ' + chunk
              } else {
                interimTranscript += chunk
              }
            }

            finalTranscriptRef.current = finalTranscript.trim()
            setTranscript((finalTranscript + ' ' + interimTranscript).trim())
          }


          recognitionRef.current.onerror = (event: any) => {
            console.log('Speech recognition error:', event.error)
            // Don't show error for common mobile issues
            if (event.error !== 'no-speech' && event.error !== 'aborted') {
              setRecordingError(`Speech recognition error: ${event.error}`)
            }
          }

          recognitionRef.current.onend = () => {
            if (recording) {
              // Restart recognition if still recording (for continuous mode)
              try {
                recognitionRef.current.start()
              } catch (e) {
                console.log('Speech recognition restart failed:', e)
              }
            }
          }

          recognitionRef.current.start()
        } catch (error) {
          console.log('Speech recognition initialization failed:', error)
        }
      } else if (!isWebView) {
        console.log('Speech Recognition API not supported')
      }

    } catch (error) {
      console.error('Error accessing microphone:', error)
      setRecordingError('Could not access microphone. Please check permissions and try again.')
      setRecording(false)
    }
  }

  const stopRecording = async () => {
    if (isStoppingRef.current) return
    isStoppingRef.current = true

    if (timerRef.current) clearInterval(timerRef.current)

    setRecording(false)

    // ðŸ"´ WEBVIEW MODE: Stop native recording
    if (isWebView) {
      console.log('Stopping native recording via WebView')

      // Send message to React Native to stop recording
      if ((window as any).ReactNativeWebView) {
        (window as any).ReactNativeWebView.postMessage(
          JSON.stringify({ type: "STOP_AUDIO" })
        )
      }

      // Stop speech recognition if it was running
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop()
        } catch (e) {
          console.log('Error stopping recognition:', e)
        }
      }

      return
    }

    // ðŸ"µ BROWSER MODE: Stop web recording
    // Stop speech recognition
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch (e) {
        console.log('Error stopping recognition:', e)
      }
    }

    // Stop media recorder
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      return new Promise<void>((resolve) => {
        mediaRecorderRef.current!.onstop = () => {
          // â³ Allow speech recognition to flush final transcript
          setTimeout(async () => {
            await processAudioRecording()
            resolve()
          }, 500) // 300â€"500ms is ideal
        }
        mediaRecorderRef.current!.stop()

      })
    } else {
      await processAudioRecording()
    }
  }

  const processAudioRecording = async () => {
    const currentSession = sessionIdRef.current

    if (audioChunks.current.length === 0) {
      setLoading(false)
      return
    }

    const mimeType = mediaRecorderRef.current?.mimeType || 'audio/webm'
    const audioBlob = new Blob(audioChunks.current, { type: mimeType })

    // âŒ If session changed â†' DO NOTHING
    if (currentSession !== sessionIdRef.current) {
      console.warn('Stale recording ignored')
      return
    }

    await submitAudioToBackend(audioBlob, finalTranscriptRef.current)
  }


  const submitAudioToBackend = async (audioData: Blob | string, transcriptText: string) => {

    if (isSubmittingRef.current) return
    isSubmittingRef.current = true

    // ðŸš¨ HARD VALIDATION
    if (!prompt?._id) {
      setRecordingError('Speaking topic missing. Please retry.')
      return
    }

    if (!user?.id) {
      setRecordingError('User session expired. Please login again.')
      return
    }

    if (!transcriptText?.trim()) {
      // â›" DO NOT AUTO SUBMIT
      setShowManualInput(true)
      setLoading(false)
      return
    }
    setLoading(true)
    setSubmissionFailed(false)
    lastSubmitDataRef.current = { audio: audioData, transcript: transcriptText }

    try {
      const formData = new FormData()

      // Handle both Blob (browser) and string URI (native) audio data
      if (audioData instanceof Blob) {
        formData.append('audio', audioData, `speech.webm`)
      } else if (typeof audioData === 'string') {
        // For native audio URI, fetch and convert to blob
        const response = await fetch(audioData)
        const audioBlob = await response.blob()
        formData.append('audio', audioBlob, 'speech.mp3')
      }

      formData.append('studentId', user?.id || '')
      formData.append('promptId', prompt?._id || '')
      formData.append('promptText', prompt?.text || '')
      formData.append('transcript', transcriptText || '')

      const res = await fetch(`${baseURL}/speaking/submit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })

      if (!res.ok) {
        const errorText = await res.text()
        throw new Error(`Submission failed: ${errorText}`)
      }

      const data = await res.json()

      setFeedback({
        correctedTranscript: data.correctedTranscript,
        grammar: data.feedback.grammar,
        fluency: data.feedback.fluency,
        vocabulary: data.feedback.vocabulary,
        pronunciation: data.feedback.pronunciation,
        recommendations: data.feedback.recommendations,
        score: data.score,
        scores: data.scores,
        studentAudioUrl: data.studentAudioUrl,
        correctedAudioUrl: data.correctedAudioUrl,
      })
      setActiveTab('model-answer')

      // Clear pending state
      setPendingAudioUri(null)
      setShowManualInput(false)
      setSubmissionFailed(false)
    } catch (error) {
      console.error('Error submitting speech:', error)
      setRecordingError(error instanceof Error ? error.message : 'Failed to submit recording. Please try again.')
      setSubmissionFailed(true)
    } finally {
      setLoading(false)
      isSubmittingRef.current = false
    }
  }

  const handleManualSubmit = () => {
    if (!pendingAudioUri) {
      setRecordingError('No audio recording found')
      return
    }

    if (!manualTranscript.trim()) {
      setRecordingError('Please enter what you said during recording')
      return
    }

    submitAudioToBackend(pendingAudioUri, manualTranscript)
  }

  const resetPractice = async () => {
    stopAllMedia()

    // âŒ invalidate previous session immediately
    sessionIdRef.current = ''

    setTranscript('')
    setManualTranscript('')
    setFeedback(null)
    setSampleAnswer('')
    setRecordingTime(0)
    setRecordingError('')
    setShowManualInput(false)
    setPendingAudioUri(null)
    setActiveTab('your-answer')

    setLoadingPrompt(true)
    setPrompt(null)

    try {
      await fetchPrompt()
    } finally {
      setLoadingPrompt(false)
    }
  }

  const fetchAnotherTopic = async () => {
    if (recording) return
    stopAllMedia()
    sessionIdRef.current = ''
    finalTranscriptRef.current = ''
    audioChunks.current = []
    setTranscript('')
    setManualTranscript('')
    setFeedback(null)
    setSampleAnswer('')
    setRecordingTime(0)
    setRecordingError('')
    setShowManualInput(false)
    setPendingAudioUri(null)
    setTimeUp(false)
    setLoadingNewTopic(true)
    try {
      await fetchPrompt()
    } finally {
      setLoadingNewTopic(false)
    }
  }

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  const getScoreVariant = (score: number) => (score >= 80 ? 'success' : score >= 60 ? 'warning' : 'danger')

  const getScoreFeedback = (score: number) =>
    score >= 90 ? 'Excellent!' : score >= 80 ? 'Very Good!' : score >= 70 ? 'Good!' : score >= 60 ? 'Fair' : 'Needs Improvement'

  const getAttemptFeedback = (score: number): string => {
    if (score >= 80) return 'Excellent fluency and clear expression!'
    if (score >= 60) return 'Good fluency and clear expression.'
    if (score >= 40) return 'Try to improve your vocabulary and confidence.'
    return 'Keep practicing to improve your overall performance.'
  }

  const formatMonthKey = (key: string) => {
    const [y, m] = key.split('-')
    return new Date(Number(y), Number(m) - 1, 1).toLocaleString('default', { month: 'short', year: 'numeric' })
  }

  const computeWordDiff = (orig: string, corr: string) => {
    const ow = orig.trim().split(/\s+/).filter(Boolean)
    const cw = corr.trim().split(/\s+/).filter(Boolean)
    const m = ow.length, n = cw.length
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++)
        dp[i][j] = ow[i-1].toLowerCase().replace(/[^\w]/g, '') === cw[j-1].toLowerCase().replace(/[^\w]/g, '')
          ? dp[i-1][j-1] + 1
          : Math.max(dp[i-1][j], dp[i][j-1])
    const origOut: { w: string; ok: boolean }[] = []
    const corrOut: { w: string; ok: boolean }[] = []
    let i = m, j = n
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && ow[i-1].toLowerCase().replace(/[^\w]/g, '') === cw[j-1].toLowerCase().replace(/[^\w]/g, '')) {
        origOut.unshift({ w: ow[i-1], ok: true }); corrOut.unshift({ w: cw[j-1], ok: true }); i--; j--
      } else if (j > 0 && (i === 0 || dp[i][j-1] >= dp[i-1][j])) {
        corrOut.unshift({ w: cw[j-1], ok: false }); j--
      } else {
        origOut.unshift({ w: ow[i-1], ok: false }); i--
      }
    }
    return { origOut, corrOut }
  }

  const formatAttemptDate = (dateStr: string) => {
    const d = new Date(dateStr)
    const day = d.getDate()
    const month = d.toLocaleString('en-US', { month: 'short' })
    const year = d.getFullYear()
    const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    return { date: `${day} ${month} ${year}`, time }
  }

  const closeMobileHelp = () => {
    setShowMobileHelp(false)
    localStorage.setItem('mobileHelpShown', 'true')
  }

  const highlightFeedbackText = (text: string) => {
    if (!text) return text

    let quoteIndex = 0

    return text.split(/('.*?')/g).map((part, index) => {
      if (part.startsWith("'") && part.endsWith("'")) {
        const content = part.replace(/'/g, '')
        const isIncorrect = quoteIndex % 2 === 0
        quoteIndex++

        return (
          <span
            key={index}
            style={{
              backgroundColor: isIncorrect ? '#fee2e2' : '#dcfce7',
              color: isIncorrect ? '#991b1b' : '#065f46',
              padding: '2px 6px',
              borderRadius: '4px',
              fontWeight: 600,
              margin: '0 4px',
              display: 'inline-block',
            }}
          >
            {content}
          </span>
        )
      }

      return <span key={index}>{part}</span>
    })
  }



  return (
    <Container fluid className="speaking-practice-container">
      {/* Mobile Help Modal */}
      <Modal show={showMobileHelp} onHide={closeMobileHelp} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <FaMobileAlt className="me-2" />
            Mobile Recording Tips
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="mobile-tips">
            <h6>For best recording experience on mobile:</h6>
            <ul>
              <li>ðŸ"± <strong>Use Chrome or Firefox on Android</strong></li>
              <li>ðŸ <strong>Use Safari on iOS</strong></li>
              <li>ðŸŽ¤ <strong>Hold phone close to mouth</strong> (10-15 cm)</li>
              <li>ðŸ"‡ <strong>Find a quiet environment</strong></li>
              <li>ðŸ"¶ <strong>Ensure stable internet connection</strong></li>
              <li>âœ… <strong>Allow microphone permissions</strong> when prompted</li>
            </ul>
            {isWebView && (
              <Alert variant="info" className="mt-2">
                <strong>App Mode:</strong> You're using the Eklav.in mobile app.
                Audio recording uses native device capabilities.
              </Alert>
            )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="primary" onClick={closeMobileHelp}>
            Got it!
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Manual Transcript Modal for WebView */}
      <Modal show={showManualInput} onHide={() => setShowManualInput(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <FaKeyboard className="me-2" />
            Enter Your Speech
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>Please type what you said during your recording:</p>
          <Form.Group>
            <Form.Control
              as="textarea"
              rows={4}
              value={manualTranscript}
              onChange={(e) => setManualTranscript(e.target.value)}
              placeholder="Type your speech here..."
            />
          </Form.Group>
          <small className="text-muted">
            This helps our AI provide accurate feedback on your pronunciation and grammar.
          </small>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowManualInput(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleManualSubmit}>
            Submit for Analysis
          </Button>
        </Modal.Footer>
      </Modal>

      {/* â­ START SCREEN */}
      {!showPrompt && (
        <div style={{ padding: '0 0 24px' }}>
          <Row className="g-4 align-items-stretch" style={{ marginBottom: 20 }}>

            {/* â•â• LEFT COLUMN â•â• */}
            <Col lg={7} className="d-flex">

              {/* Hero header card */}
              <div style={{ position: 'relative' as const, background: 'linear-gradient(120deg,#c7d2fe 0%,#a5b4fc 50%,#818cf8 100%)', borderRadius: 24, padding: '28px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, overflow: 'hidden', boxShadow: '0 8px 32px rgba(108,99,255,0.25)', width: '100%' }}>
                {/* Watermark decorative circles */}
                <div style={{ position: 'absolute' as const, top: -40, right: 110, width: 160, height: 160, borderRadius: '50%', background: 'rgba(108,99,255,0.08)', pointerEvents: 'none' as const }} />
                <div style={{ position: 'absolute' as const, top: 20, right: 60, width: 100, height: 100, borderRadius: '50%', background: 'rgba(108,99,255,0.06)', pointerEvents: 'none' as const }} />
                <div style={{ position: 'absolute' as const, bottom: -30, right: 140, width: 120, height: 120, borderRadius: '50%', background: 'rgba(180,120,255,0.07)', pointerEvents: 'none' as const }} />
                <div style={{ position: 'absolute' as const, bottom: -20, left: -20, width: 90, height: 90, borderRadius: '50%', background: 'rgba(108,99,255,0.05)', pointerEvents: 'none' as const }} />

                <div style={{ flex: 1, position: 'relative' as const, zIndex: 1 }}>
                  <h2 style={{ fontWeight: 800, fontSize: '1.75rem', color: '#1a1a2e', marginBottom: 8, letterSpacing: '-0.3px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' as const }}>
                    Just A Minute
                    {moduleInfoLoaded && !hasAccess && (
                      <span title="Unlock this module, or subscribe to a full plan" style={{ fontSize: '0.72rem', fontWeight: 800, background: '#fff', color: '#ea580c', padding: '5px 12px', borderRadius: 20, border: '1.5px solid #ea580c', letterSpacing: 0.2, display: 'inline-flex', alignItems: 'center', gap: 6, boxShadow: '0 2px 6px rgba(0,0,0,0.12)' }}>
                        <FaLock size={11} /> PREMIUM MODULE
                      </span>
                    )}
                    {modulePurchased && (
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, background: '#f0fdf4', color: '#166534', padding: '5px 12px', borderRadius: 20, border: '1.5px solid #86efac', letterSpacing: 0.2, display: 'inline-flex', alignItems: 'center', gap: 6, boxShadow: '0 2px 6px rgba(0,0,0,0.08)', whiteSpace: 'nowrap' as const }}>
                        <FaTrophy size={11} color="#16a34a" />
                        Unlocked{moduleInfo?.endDate ? ` — valid until ${new Date(moduleInfo.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                      </span>
                    )}
                  </h2>
                  {moduleInfoLoaded && !hasAccess && (() => {
                    const price6 = (moduleInfo?.plans?.['6months'] ?? 19900) / 100
                    const price12 = (moduleInfo?.plans?.['12months'] ?? 34900) / 100
                    const betterValue = price12 / 12 < price6 / 6
                    const isBusy = buyingPlan === selectedPlan
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' as const, marginBottom: 16 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 0, background: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,122,0,0.3)', borderRadius: 10, padding: 4 }}>
                          <button
                            onClick={buySingleAttempt}
                            disabled={buyingSingleAttempt || attemptsAvailable}
                            title={attemptsAvailable ? 'You already have a bonus attempt available' : 'Try one attempt without committing to a plan'}
                            style={{
                              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1,
                              padding: '6px 14px', borderRadius: 7, minWidth: 78, marginRight: 4,
                              border: '1.5px dashed #f0a860', cursor: (buyingSingleAttempt || attemptsAvailable) ? 'not-allowed' : 'pointer',
                              background: '#fff7ed', opacity: attemptsAvailable ? 0.6 : 1,
                            }}
                          >
                            <span style={{ fontSize: 10.5, fontWeight: 700, color: '#ff7a00', whiteSpace: 'nowrap' as const }}>1 Attempt</span>
                            <span style={{ fontSize: 14, fontWeight: 800, color: '#1a1a1a' }}>
                              {attemptsAvailable ? '✓' : buyingSingleAttempt ? '…' : `₹${SINGLE_ATTEMPT_PRICE_RUPEES}`}
                            </span>
                          </button>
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
                                  border: active ? '1.5px solid #ff7a00' : '1.5px solid transparent', cursor: 'pointer',
                                  background: active ? '#fff' : 'transparent',
                                }}
                              >
                                {highlight && (
                                  <span style={{
                                    position: 'absolute', top: -8, right: -4, background: '#16a34a', color: '#fff', fontSize: 8.5,
                                    fontWeight: 700, letterSpacing: 0.2, borderRadius: 10, padding: '2px 5px', whiteSpace: 'nowrap' as const,
                                  }}>
                                    BEST
                                  </span>
                                )}
                                <span style={{ fontSize: 10.5, fontWeight: 700, color: active ? '#ff7a00' : '#999', whiteSpace: 'nowrap' as const }}>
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
                              display: 'flex', alignItems: 'center', gap: 6, background: '#ff7a00', border: 'none', color: '#fff',
                              borderRadius: 7, padding: '9px 18px', fontSize: 12.5, fontWeight: 700, marginLeft: 6,
                              cursor: buyingPlan ? 'not-allowed' : 'pointer', opacity: buyingPlan && !isBusy ? 0.5 : 1,
                            }}
                          >
                            {isBusy ? 'Processing…' : 'Buy Now'}
                          </button>
                        </div>
                        {buyError && <span style={{ color: '#dc2626', fontSize: '0.78rem', fontWeight: 600 }}>{buyError}</span>}
                      </div>
                    )
                  })()}
                  <p style={{ color: '#5a5a7a', fontSize: '0.88rem', marginBottom: 20, lineHeight: 1.65, fontWeight: 400 }}>
                    Speak on the given topic for just 60 seconds.<br />Organize your thoughts and express your ideas clearly!
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' as const }}>
                    {[
                      { label: '60 Seconds', icon: <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><circle cx="12" cy="12" r="10" stroke="#6c63ff" strokeWidth="2"/><polyline points="12,6 12,12 16,14" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/></svg>, bg: 'rgba(255,255,255,0.75)', text: '#6c63ff', border: 'rgba(108,99,255,0.2)' },
                      { label: 'AI Evaluation', icon: <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><rect x="2" y="3" width="20" height="14" rx="2" stroke="#ff7a00" strokeWidth="2"/><path d="M8 21h8M12 17v4" stroke="#ff7a00" strokeWidth="2" strokeLinecap="round"/></svg>, bg: 'rgba(255,255,255,0.75)', text: '#ff7a00', border: 'rgba(255,122,0,0.2)' },
                      { label: 'Detailed Feedback', icon: <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><path d="M18 20V10M12 20V4M6 20v-6" stroke="#16a34a" strokeWidth="2" strokeLinecap="round"/></svg>, bg: 'rgba(255,255,255,0.75)', text: '#16a34a', border: 'rgba(22,163,74,0.2)' },
                    ].map(b => (
                      <span key={b.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: b.bg, color: b.text, fontSize: '0.78rem', fontWeight: 600, padding: '5px 14px', borderRadius: 20, border: `1px solid ${b.border}`, backdropFilter: 'blur(4px)' }}>
                        {b.icon}{b.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Mic graphic */}
                <div style={{ flexShrink: 0, position: 'relative' as const, zIndex: 1 }}>
                  <svg viewBox="0 0 110 140" width="110" height="140" fill="none">
                    <defs>
                      <linearGradient id="micGrad" x1="30" y1="10" x2="80" y2="90" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#a393f5"/>
                        <stop offset="1" stopColor="#5c4fcf"/>
                      </linearGradient>
                      <linearGradient id="micShine" x1="38" y1="14" x2="55" y2="50" gradientUnits="userSpaceOnUse">
                        <stop stopColor="rgba(255,255,255,0.45)"/>
                        <stop offset="1" stopColor="rgba(255,255,255,0)"/>
                      </linearGradient>
                      <filter id="micShadow" x="-30%" y="-10%" width="160%" height="140%">
                        <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#6c63ff" floodOpacity="0.35"/>
                      </filter>
                    </defs>
                    {/* Glow ring */}
                    <ellipse cx="55" cy="132" rx="28" ry="6" fill="rgba(108,99,255,0.18)"/>
                    {/* Mic body */}
                    <rect x="32" y="10" width="46" height="72" rx="23" fill="url(#micGrad)" filter="url(#micShadow)"/>
                    {/* Shine */}
                    <rect x="38" y="14" width="14" height="36" rx="7" fill="url(#micShine)"/>
                    {/* Grille lines */}
                    <line x1="42" y1="30" x2="68" y2="30" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round"/>
                    <line x1="40" y1="38" x2="70" y2="38" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round"/>
                    <line x1="40" y1="46" x2="70" y2="46" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round"/>
                    <line x1="42" y1="54" x2="68" y2="54" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" strokeLinecap="round"/>
                    {/* Stand arc */}
                    <path d="M22 60c0 18.2 14.8 33 33 33s33-14.8 33-33" stroke="#7c6fd4" strokeWidth="4" strokeLinecap="round"/>
                    {/* Stand pole */}
                    <line x1="55" y1="93" x2="55" y2="114" stroke="#7c6fd4" strokeWidth="4" strokeLinecap="round"/>
                    {/* Base */}
                    <line x1="38" y1="114" x2="72" y2="114" stroke="#7c6fd4" strokeWidth="4" strokeLinecap="round"/>
                  </svg>
                </div>
              </div>

            </Col>

            {/* RIGHT: Performance — same row as hero, matches height */}
            <Col lg={5} className="d-flex">
              <div style={{ background: CARD_BG, borderRadius: 18, padding: '20px 24px', boxShadow: '0 4px 20px rgba(0,0,0,0.07)', width: '100%' }}>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: PAGE_TEXT, marginBottom: 16 }}>Your Latest Performance</div>
                {(() => {
                  const hasAttempts = !!(history && history.summary.latestScore !== null)
                  const score = hasAttempts ? (history!.summary.latestScore ?? 0) : 0
                  const r = 54, circ = 2 * Math.PI * r
                  const dash = (score / 100) * circ
                  return (
                    <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' as const }}>
                      <div style={{ position: 'relative' as const, flexShrink: 0 }}>
                        <svg width="130" height="130" viewBox="0 0 130 130">
                          <circle cx="65" cy="65" r={r} fill="none" stroke="#f0f0f0" strokeWidth="10"/>
                          <circle cx="65" cy="65" r={r} fill="none" stroke={hasAttempts ? '#ff7a00' : '#e2e8f0'} strokeWidth="10" strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset="0" strokeLinecap="round" transform="rotate(-90 65 65)"/>
                          <text x="65" y="60" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 22, fontWeight: 800, fill: hasAttempts ? PAGE_TEXT : PAGE_GRAY }}>{score}</text>
                          <text x="65" y="78" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 11, fill: PAGE_GRAY }}>/100</text>
                        </svg>
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1.05rem', color: hasAttempts ? PAGE_TEXT : PAGE_GRAY, marginBottom: 4 }}>
                          {hasAttempts ? (score >= 80 ? 'Great Job!' : score >= 60 ? 'Good Work!' : 'Keep Going!') : 'No Attempts Yet'}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: PAGE_GRAY, lineHeight: 1.4 }}>
                          {hasAttempts ? 'Keep practicing to achieve perfection.' : 'Start your first session to see your score here.'}
                        </div>
                        <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                          <div style={{ background: '#fff7ed', borderRadius: 10, padding: '6px 12px', textAlign: 'center' as const }}>
                            <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginBottom: 1 }}>Best Score</div>
                            <div style={{ fontWeight: 700, color: '#ff7a00', fontSize: '0.95rem' }}>{hasAttempts ? `${history!.summary.bestScore ?? 0}/100` : '0/100'}</div>
                          </div>
                          <div style={{ background: '#f0efff', borderRadius: 10, padding: '6px 12px', textAlign: 'center' as const }}>
                            <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginBottom: 1 }}>Attempts</div>
                            <div style={{ fontWeight: 700, color: '#6c63ff', fontSize: '0.95rem' }}>{history ? `${history.attemptsUsed}/${history.monthlyLimit}` : '0/30'}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })()}
              </div>
            </Col>
          </Row>

          <Row className="g-4 align-items-stretch">
            <Col lg={7} className="d-flex flex-column">

              {/* Start Speaking card */}
              <div style={{ background: CARD_BG, borderRadius: 18, padding: '28px 28px 24px', boxShadow: '0 4px 20px rgba(0,0,0,0.07)', flex: 1 }}>

                {/* Title */}
                <div style={{ fontWeight: 700, color: PAGE_TEXT, fontSize: '1.05rem', marginBottom: 18 }}>Ready to test your speaking skills?</div>

                {/* Tips 2x2 grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 22 }}>
                  {([
                    { icon: <svg viewBox="0 0 24 24" fill="none" width="18" height="18"><path d="M12 2a7 7 0 0 1 7 7c0 2.5-1.5 5-3.5 6.5V17H8.5v-1.5C6.5 14 5 11.5 5 9a7 7 0 0 1 7-7z" stroke="#6c63ff" strokeWidth="1.5"/><line x1="8.5" y1="20" x2="15.5" y2="20" stroke="#6c63ff" strokeWidth="1.5" strokeLinecap="round"/><line x1="12" y1="17" x2="12" y2="20" stroke="#6c63ff" strokeWidth="1.5"/></svg>, bg: '#ede9fe', title: 'Plan Before You Speak', desc: 'Take 5–10 seconds to organize your thoughts.' },
                    { icon: <svg viewBox="0 0 24 24" fill="none" width="18" height="18"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" stroke="#16a34a" strokeWidth="1.5" strokeLinecap="round"/><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15z" stroke="#16a34a" strokeWidth="1.5"/></svg>, bg: '#dcfce7', title: 'Expand Your Vocabulary', desc: 'Use varied words to express ideas better.' },
                    { icon: <svg viewBox="0 0 24 24" fill="none" width="18" height="18"><circle cx="12" cy="12" r="10" stroke="#0284c7" strokeWidth="1.5"/><polyline points="12,6 12,12 16,14" stroke="#0284c7" strokeWidth="1.5" strokeLinecap="round"/></svg>, bg: '#e0f2fe', title: 'Maintain Good Pace', desc: 'A steady pace is ideal — not too fast or slow.' },
                    { icon: <svg viewBox="0 0 24 24" fill="none" width="18" height="18"><path d="M2 12c0 0 3-5 10-5s10 5 10 5-3 5-10 5S2 12 2 12z" stroke="#f59e0b" strokeWidth="1.5"/><circle cx="12" cy="12" r="3" stroke="#f59e0b" strokeWidth="1.5"/></svg>, bg: '#fef9c3', title: 'Practice Regularly', desc: 'More practice builds confidence and fluency.' },
                  ]).map((tip, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, background: 'var(--dash-page-bg, #fafafa)', borderRadius: 12, padding: '12px 14px' }}>
                      <div style={{ width: 32, height: 32, borderRadius: '50%', background: tip.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{tip.icon}</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.78rem', color: PAGE_TEXT, marginBottom: 2 }}>{tip.title}</div>
                        <div style={{ fontSize: '0.72rem', color: PAGE_GRAY, lineHeight: 1.4 }}>{tip.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Hint pills */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' as const, marginBottom: 22 }}>
                  {[
                    { label: '60 Seconds', color: '#ede9fe', text: '#6c63ff' },
                    { label: 'Speak Clearly', color: '#e0f2fe', text: '#0284c7' },
                    { label: 'Express Your Ideas', color: '#fef9c3', text: '#a16207' },
                    { label: 'Be Confident', color: '#fee2e2', text: '#dc2626' },
                  ].map(h => (
                    <span key={h.label} style={{ background: h.color, color: h.text, fontSize: '0.75rem', fontWeight: 600, padding: '5px 13px', borderRadius: 20 }}>{h.label}</span>
                  ))}
                </div>

                {/* Start Speaking button */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <button
                    style={{ background: isLimitReached ? '#e5e7eb' : '#ff7a00', border: 'none', borderRadius: 30, padding: '13px 52px', color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: isLimitReached ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: isLimitReached ? 'none' : '0 4px 16px rgba(255,122,0,0.35)' }}
                    onClick={beginPractice}
                    disabled={isLimitReached}
                  >
                    <svg viewBox="0 0 24 24" fill="none" width="18" height="18">
                      <rect x="8" y="1" width="8" height="13" rx="4" fill="white"/>
                      <path d="M5 10a7 7 0 0 0 14 0" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                      <line x1="12" y1="17" x2="12" y2="21" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                      <line x1="9" y1="21" x2="15" y2="21" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                    {!moduleInfoLoaded ? 'Loading…' : attemptsAvailable ? 'Start Speaking (60 Seconds)' : 'Locked — Unlock to Start'}
                  </button>
                  {moduleInfoLoaded && isLimitReached ? (
                    <div style={{ textAlign: 'center', fontSize: '0.78rem', color: '#dc2626', fontWeight: 600 }}>
                      {!hasAccess ? 'Unlock Just A Minute, or subscribe to a full plan, to start.' : 'Monthly limit reached. Try again next month.'}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', fontSize: '0.75rem', color: PAGE_GRAY }}>Click the button above to reveal your topic and start speaking.</div>
                  )}
                </div>
              </div>


            </Col>

            {/* Speaking Progress card */}
            <Col lg={5} className="d-flex flex-column">
              {(() => {
                const hasAttempts = !!(history && history.attempts.length > 0)
                const sessions = history?.attemptsUsed ?? 0
                const limit = history?.monthlyLimit ?? 30
                const used = sessions
                const left = Math.max(0, limit - used)
                const usedPct = Math.round((used / limit) * 100)

                // Compute averages from all attempts
                const attWithScores = (history?.attempts ?? []).filter(a => (a as any).scores)
                const avgOf = (key: string) => attWithScores.length
                  ? Math.round(attWithScores.reduce((s, a) => s + ((a as any).scores?.[key] ?? 0), 0) / attWithScores.length)
                  : 0
                const avgFluency    = avgOf('fluency')
                const avgGrammar    = avgOf('grammar')
                const avgVocabulary = avgOf('vocabulary')

                const bestScore = history?.summary?.bestScore ?? 0
                const avgScore  = hasAttempts
                  ? Math.round((history!.attempts.map(a => a.score).filter(v => typeof v === 'number').reduce((a, b) => a + b, 0)) / sessions)
                  : 0
                const trend = history?.summary?.trend
                const motivMsg = !hasAttempts ? 'Start practicing!'
                  : trend === 'IMPROVED' ? 'Improving this month'
                  : trend === 'DROPPED'  ? 'Keep pushing!'
                  : trend === 'SAME'     ? 'Staying consistent'
                  : 'First attempt done!'
                const motivLabel = !hasAttempts ? 'No attempts yet'
                  : avgScore >= 80 ? 'Excellent!'
                  : avgScore >= 60 ? 'Good Progress!'
                  : 'Keep Practicing!'
                const r = 46, circ = 2 * Math.PI * r
                const dash = (avgScore / 100) * circ

                return (
                  <div style={{ background: CARD_BG, borderRadius: 18, padding: '20px 22px', boxShadow: '0 4px 20px rgba(0,0,0,0.07)', flex: 1, display: 'flex', flexDirection: 'column' as const, gap: 14 }}>
                    {/* Header */}
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1rem', color: PAGE_TEXT }}>Your Speaking Progress</div>
                      <div style={{ fontSize: '0.75rem', color: PAGE_GRAY, marginTop: 2 }}>This Month · {sessions} session{sessions !== 1 ? 's' : ''}</div>
                    </div>

                    {/* Avg Score + Attempts side by side — compact */}
                    <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>

                      {/* Circular avg score — compact */}
                      {/* Fixed peach box — background never changes with theme, so keep text fixed too */}
                      <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column' as const, alignItems: 'center', justifyContent: 'center', background: '#fff8f0', borderRadius: 10, padding: '8px 12px', gap: 2 }}>
                        <svg width="68" height="68" viewBox="0 0 110 110">
                          <circle cx="55" cy="55" r={r} fill="none" stroke="#f0f0f0" strokeWidth="9"/>
                          <circle cx="55" cy="55" r={r} fill="none" stroke="#ff7a00" strokeWidth="9"
                            strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset="0"
                            strokeLinecap="round" transform="rotate(-90 55 55)"/>
                          <text x="55" y="50" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 22, fontWeight: 800, fill: hasAttempts ? '#1a1a2e' : '#94a3b8' }}>{avgScore}%</text>
                          <text x="55" y="68" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 10, fill: '#9ca3af' }}>Avg Score</text>
                        </svg>
                        <div style={{ fontWeight: 700, fontSize: '0.72rem', color: '#ff7a00', textAlign: 'center' as const }}>{motivLabel}</div>
                        <div style={{ fontSize: '0.65rem', color: '#6c757d', display: 'flex', alignItems: 'center', gap: 2 }}>
                          {trend === 'IMPROVED' && <span style={{ color: '#16a34a' }}>↑</span>}
                          {trend === 'DROPPED'  && <span style={{ color: '#dc2626' }}>↓</span>}
                          {trend === 'SAME'     && <span style={{ color: '#6c63ff' }}>→</span>}
                          {motivMsg}
                        </div>
                      </div>

                      {/* Attempts bar — compact */}
                      <div style={{ flex: 1, background: '#fff8f0', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column' as const, justifyContent: 'center', gap: 7 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{ width: 24, height: 24, borderRadius: 7, background: '#ff7a00', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <svg viewBox="0 0 24 24" fill="none" width="12" height="12"><circle cx="12" cy="12" r="10" stroke="white" strokeWidth="2"/><polyline points="12,6 12,12 16,14" stroke="white" strokeWidth="2" strokeLinecap="round"/></svg>
                          </div>
                          <span style={{ fontWeight: 700, fontSize: '0.76rem', color: '#1a1a2e' }}>Attempts This Month</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '1.3rem', fontWeight: 800, color: '#1a1a2e', lineHeight: 1 }}>{used} <span style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 400 }}>/ {limit}</span></span>
                          <span style={{ fontWeight: 700, fontSize: '0.76rem', color: '#ff7a00' }}>{left} left</span>
                        </div>
                        <div style={{ height: 5, background: '#ffe4c4', borderRadius: 3 }}>
                          <div style={{ height: 5, background: '#ff7a00', borderRadius: 3, width: `${usedPct}%`, transition: 'width 0.6s ease' }} />
                        </div>
                        <div style={{ fontSize: '0.65rem', color: '#9ca3af' }}>{used} / {limit} used</div>
                      </div>

                    </div>

                    {/* Score bars — 2 per row */}
                    {(() => {
                      const bars = [
                        {
                          label: 'Best Score', val: bestScore, color: '#6c63ff', bg: '#ede9fe',
                          icon: <svg viewBox="0 0 24 24" fill="#6c63ff" width="13" height="13"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/></svg>,
                        },
                        {
                          label: 'Fluency', val: avgFluency, color: '#0284c7', bg: '#e0f2fe',
                          icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><path d="M18 20V10M12 20V4M6 20v-6" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round"/></svg>,
                        },
                        {
                          label: 'Grammar', val: avgGrammar, color: '#16a34a', bg: '#dcfce7',
                          icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><path d="M4 7h16M4 12h10M4 17h7" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round"/></svg>,
                        },
                        {
                          label: 'Vocabulary', val: avgVocabulary, color: '#f97316', bg: '#fff7ed',
                          icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#f97316" strokeWidth="2" strokeLinecap="round"/></svg>,
                        },
                      ]
                      const rows = [[bars[0], bars[1]], [bars[2], bars[3]]]
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 10 }}>
                          {rows.map((pair, ri) => (
                            <div key={ri} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                              {pair.map(item => (
                                <div key={item.label} style={{ background: 'var(--dash-page-bg, #fafafa)', borderRadius: 10, padding: '10px 12px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                      <div style={{ width: 22, height: 22, borderRadius: 6, background: item.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{item.icon}</div>
                                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: PAGE_TEXT }}>{item.label}</span>
                                    </div>
                                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: item.color }}>{item.val}%</span>
                                  </div>
                                  <div style={{ height: 5, background: '#ececec', borderRadius: 3 }}>
                                    <div style={{ height: 5, background: item.color, borderRadius: 3, width: `${item.val}%`, transition: 'width 0.6s ease' }} />
                                  </div>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )
                    })()}

                    {/* View Detailed Feedback: opens the report of the latest attempt (attempts are oldest first) */}
                    <button
                      onClick={() => { if (hasAttempts) setSelectedAttempt(history!.attempts[history!.attempts.length - 1]) }}
                      disabled={!hasAttempts}
                      title={hasAttempts ? 'Open the report of your latest attempt' : 'Complete a session to see detailed feedback'}
                      style={{ marginTop: 'auto', background: 'none', border: '1.5px solid #e5e7eb', borderRadius: 10, padding: '9px 14px', color: PAGE_GRAY, fontWeight: 600, fontSize: '0.8rem', cursor: hasAttempts ? 'pointer' : 'not-allowed', opacity: hasAttempts ? 1 : 0.6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', transition: 'border-color 0.15s' }}
                    >
                      <span>{hasAttempts ? 'View Detailed Feedback' : 'Detailed feedback appears after your first session'}</span>
                      <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><polyline points="9,18 15,12 9,6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </button>
                  </div>
                )
              })()}
            </Col>

          </Row>

          {/* Your Recent Attempts — full width below */}
          <Row className="g-4 mt-0">
            <Col lg={12}>
              {(() => {
                const allAttempts = history?.attempts ?? []
                // Apply score filter
                const filtered = allAttempts.filter(a => {
                  if (scoreFilter === 'excellent') return a.score >= 80
                  if (scoreFilter === 'good') return a.score >= 60 && a.score < 80
                  if (scoreFilter === 'needs') return a.score < 60
                  return true
                })
                const hasAttempts = filtered.length > 0
                const PAGE_SIZE = 5
                const sorted = [...filtered].reverse()
                const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
                const page = Math.min(attemptsPage, totalPages)
                const pageItems = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                return (
                  <div style={{ background: CARD_BG, borderRadius: 18, padding: '18px 20px', boxShadow: '0 4px 20px rgba(0,0,0,0.07)' }}>
                    {/* Header + Filters */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' as const, gap: 10, marginBottom: 14 }}>
                      <span style={{ fontWeight: 700, fontSize: '1rem', color: PAGE_TEXT }}>Your Recent Attempts</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' as const }}>

                        {/* Month filter */}
                        <div style={{ position: 'relative' as const, display: 'inline-flex', alignItems: 'center' }}>
                          <svg viewBox="0 0 24 24" fill="none" width="13" height="13" style={{ position: 'absolute' as const, left: 9, pointerEvents: 'none' as const }}>
                            <rect x="3" y="4" width="18" height="18" rx="2" stroke="#6c757d" strokeWidth="1.8"/>
                            <line x1="16" y1="2" x2="16" y2="6" stroke="#6c757d" strokeWidth="1.8" strokeLinecap="round"/>
                            <line x1="8" y1="2" x2="8" y2="6" stroke="#6c757d" strokeWidth="1.8" strokeLinecap="round"/>
                            <line x1="3" y1="10" x2="21" y2="10" stroke="#6c757d" strokeWidth="1.8"/>
                          </svg>
                          <select
                            value={selectedMonth}
                            onChange={e => { setSelectedMonth(e.target.value); setAttemptsPage(1) }}
                            style={{ appearance: 'none' as const, paddingLeft: 28, paddingRight: 24, paddingTop: 6, paddingBottom: 6, border: '1.5px solid #e5e7eb', borderRadius: 8, fontSize: '0.78rem', color: PAGE_TEXT, fontWeight: 600, background: CARD_BG, cursor: 'pointer', outline: 'none' }}
                          >
                            {availableMonths.length === 0 && (
                              <option value="">{formatMonthKey(new Date().toISOString().slice(0,7))}</option>
                            )}
                            {availableMonths.map(m => (
                              <option key={m} value={m}>{formatMonthKey(m)}</option>
                            ))}
                          </select>
                          <svg viewBox="0 0 24 24" fill="none" width="12" height="12" style={{ position: 'absolute' as const, right: 7, pointerEvents: 'none' as const }}>
                            <polyline points="6,9 12,15 18,9" stroke="#6c757d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </div>

                        {/* Score filter pills */}
                        {([
                          { key: 'all',       label: 'All',         color: '#374151', activeBg: '#1a1a2e',  activeText: '#fff' },
                          { key: 'excellent', label: '80+ Excellent', color: '#16a34a', activeBg: '#dcfce7', activeText: '#16a34a' },
                          { key: 'good',      label: '60–79 Good',  color: '#d97706', activeBg: '#fef9c3', activeText: '#d97706' },
                          { key: 'needs',     label: '<60 Needs Work', color: '#dc2626', activeBg: '#fee2e2', activeText: '#dc2626' },
                        ] as const).map(f => (
                          <button
                            key={f.key}
                            onClick={() => { setScoreFilter(f.key); setAttemptsPage(1) }}
                            style={{
                              padding: '5px 11px', fontSize: '0.73rem', fontWeight: 600, borderRadius: 20, cursor: 'pointer', transition: 'all 0.15s',
                              background: scoreFilter === f.key ? f.activeBg : 'var(--dash-page-bg, #f8f9fa)',
                              color: scoreFilter === f.key ? f.activeText : PAGE_GRAY,
                              border: scoreFilter === f.key ? `1.5px solid ${f.activeText}` : '1.5px solid #e5e7eb',
                            }}
                          >{f.label}</button>
                        ))}

                        <span style={{ fontSize: '0.73rem', color: PAGE_GRAY, whiteSpace: 'nowrap' as const }}>{sorted.length} result{sorted.length !== 1 ? 's' : ''}</span>
                      </div>
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                      <thead>
                        <tr>
                          {['Date & Time', 'Overall', 'Grammar', 'Fluency', 'Vocabulary', 'Sentence', 'Duration', 'Action'].map(h => (
                            <th key={h} style={{ textAlign: 'left', padding: '5px 10px', color: PAGE_GRAY, fontWeight: 600, fontSize: '0.72rem', borderBottom: '1px solid #f0f0f0', whiteSpace: 'nowrap' as const }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {!hasAttempts && (
                          <tr>
                            <td colSpan={8} style={{ padding: '28px 6px', textAlign: 'center' }}>
                              <div style={{ fontSize: '1.6rem', marginBottom: 6 }}>🎤</div>
                              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: PAGE_GRAY, marginBottom: 3 }}>No Attempts Yet</div>
                              <div style={{ fontSize: '0.75rem', color: PAGE_GRAY }}>Complete your first speaking session to see results here.</div>
                            </td>
                          </tr>
                        )}
                        {pageItems.map((att) => {
                          const { date, time } = formatAttemptDate(att.date)
                          const isBest = att.score === history!.summary.bestScore
                          const scoreColor = att.score >= 80 ? '#16a34a' : att.score >= 60 ? '#d97706' : '#dc2626'
                          return (
                            <tr key={att.attempt}>
                              <td style={{ padding: '8px 10px', borderBottom: '1px solid #f8f8f8', verticalAlign: 'middle' }}>
                                <div style={{ fontWeight: 600, fontSize: '0.78rem', color: PAGE_TEXT }}>{date}</div>
                                <div style={{ fontSize: '0.7rem', color: PAGE_GRAY }}>{time}</div>
                              </td>
                              <td style={{ padding: '8px 10px', borderBottom: '1px solid #f8f8f8', verticalAlign: 'middle' }}>
                                <span style={{ color: scoreColor, fontWeight: 700, fontSize: '0.82rem' }}>{att.score}/100</span>
                                {isBest && <span style={{ display: 'block', background: '#dcfce7', color: '#16a34a', fontSize: '0.6rem', fontWeight: 700, padding: '1px 5px', borderRadius: 10, marginTop: 2, width: 'fit-content' }}>Best</span>}
                              </td>
                              {(['grammar','fluency','vocabulary','sentence'] as const).map(key => {
                                const sc = (att as any).scores
                                const v = sc?.[key]
                                const c = key === 'grammar' ? '#0284c7' : key === 'fluency' ? '#6c63ff' : key === 'vocabulary' ? '#ff7a00' : '#16a34a'
                                return (
                                  <td key={key} style={{ padding: '8px 10px', borderBottom: '1px solid #f8f8f8', verticalAlign: 'middle' }}>
                                    {v != null ? <span style={{ color: c, fontWeight: 700, fontSize: '0.78rem' }}>{v}</span> : <span style={{ color: '#d1d5db', fontSize: '0.72rem' }}>—</span>}
                                  </td>
                                )
                              })}
                              <td style={{ padding: '8px 10px', borderBottom: '1px solid #f8f8f8', verticalAlign: 'middle', color: PAGE_GRAY, fontSize: '0.78rem' }}>1:00</td>
                              <td style={{ padding: '8px 10px', borderBottom: '1px solid #f8f8f8', verticalAlign: 'middle' }}>
                                <button className="jam-view-report-btn" style={{ fontSize: '0.72rem', padding: '4px 8px' }} onClick={() => setSelectedAttempt(att)}>View Report</button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTop: '1px solid #f5f5f5' }}>
                        <span style={{ fontSize: '0.72rem', color: PAGE_GRAY }}>Page {page} of {totalPages}</span>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            onClick={() => setAttemptsPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid #e5e7eb', background: page === 1 ? 'var(--dash-page-bg, #f9fafb)' : CARD_BG, color: page === 1 ? '#d1d5db' : PAGE_TEXT, cursor: page === 1 ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><polyline points="15,18 9,12 15,6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                          </button>
                          {Array.from({ length: totalPages }, (_, i) => i + 1).map(pg => (
                            <button
                              key={pg}
                              onClick={() => setAttemptsPage(pg)}
                              style={{ width: 28, height: 28, borderRadius: 8, border: pg === page ? '1.5px solid #6c63ff' : '1px solid #e5e7eb', background: pg === page ? '#6c63ff' : CARD_BG, color: pg === page ? '#fff' : PAGE_TEXT, cursor: 'pointer', fontSize: '0.72rem', fontWeight: pg === page ? 700 : 400, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >{pg}</button>
                          ))}
                          <button
                            onClick={() => setAttemptsPage(p => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages}
                            style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid #e5e7eb', background: page === totalPages ? 'var(--dash-page-bg, #f9fafb)' : CARD_BG, color: page === totalPages ? '#d1d5db' : PAGE_TEXT, cursor: page === totalPages ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><polyline points="9,18 15,12 9,6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })()}
            </Col>
          </Row>

          {/* View Report modal */}
          {selectedAttempt && (() => {
            const { date, time } = formatAttemptDate(selectedAttempt.date)
            const score = selectedAttempt.score
            const scoreColor = score >= 80 ? '#16a34a' : score >= 60 ? '#d97706' : '#dc2626'
            const scoreBg = score >= 80 ? '#dcfce7' : score >= 60 ? '#fef9c3' : '#fee2e2'
            const r = 44, circ = 2 * Math.PI * r
            const dash = (score / 100) * circ
            return (
              <div
                style={{ position: 'fixed' as const, inset: 0, background: 'rgba(15,15,30,0.55)', backdropFilter: 'blur(4px)', zIndex: 1060, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
                onClick={() => setSelectedAttempt(null)}
              >
                <div
                  style={{ background: '#ffffff', borderRadius: 24, width: '100%', maxWidth: 420, overflow: 'hidden', boxShadow: '0 24px 60px rgba(0,0,0,0.18)' }}
                  onClick={e => e.stopPropagation()}
                >
                  {/* Gradient header */}
                  <div style={{ background: 'linear-gradient(120deg,#eceaff 0%,#e8d8ff 60%,#fde8ff 100%)', padding: '24px 24px 20px', position: 'relative' as const }}>
                    <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#1a1a2e' }}>Attempt #{selectedAttempt.attempt} Report</div>
                    <div style={{ fontSize: '0.78rem', color: '#6c757d', marginTop: 2 }}>{date} {'·'} {time}</div>
                    <button
                      onClick={() => setSelectedAttempt(null)}
                      style={{ position: 'absolute' as const, top: 16, right: 16, background: 'rgba(255,255,255,0.7)', border: 'none', borderRadius: '50%', width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#6c757d', fontSize: '1rem', fontWeight: 700, lineHeight: 1 }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" width="16" height="16"><path d="M18 6 6 18M6 6l12 12" stroke="#6c757d" strokeWidth="2.5" strokeLinecap="round"/></svg>
                    </button>
                  </div>

                  {/* Body */}
                  <div style={{ padding: '28px 28px 24px' }}>
                    {/* Score circle */}
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                      <div style={{ position: 'relative' as const }}>
                        <svg width="120" height="120" viewBox="0 0 120 120">
                          <circle cx="60" cy="60" r={r} fill="none" stroke="#f0f0f0" strokeWidth="9"/>
                          <circle cx="60" cy="60" r={r} fill="none" stroke={scoreColor} strokeWidth="9"
                            strokeDasharray={`${dash} ${circ}`}
                            strokeDashoffset={circ * 0.25}
                            strokeLinecap="round"
                          />
                          <text x="60" y="55" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 26, fontWeight: 800, fill: scoreColor }}>{score}</text>
                          <text x="60" y="72" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 11, fill: '#9ca3af' }}>/100</text>
                        </svg>
                      </div>
                    </div>

                    {/* Label pill */}
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                      <span style={{ background: scoreBg, color: scoreColor, fontWeight: 700, fontSize: '0.85rem', padding: '5px 18px', borderRadius: 20 }}>{getScoreFeedback(score)}</span>
                    </div>

                    {/* Stats row */}
                    <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
                      <div style={{ flex: 1, background: '#f8f9ff', borderRadius: 12, padding: '12px 14px', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.68rem', color: '#9ca3af', fontWeight: 600, marginBottom: 4, textTransform: 'uppercase' as const, letterSpacing: '0.5px' }}>Score</div>
                        <div style={{ fontWeight: 800, fontSize: '1.1rem', color: scoreColor }}>{score}/100</div>
                      </div>
                      <div style={{ flex: 1, background: '#f8f9ff', borderRadius: 12, padding: '12px 14px', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.68rem', color: '#9ca3af', fontWeight: 600, marginBottom: 4, textTransform: 'uppercase' as const, letterSpacing: '0.5px' }}>Duration</div>
                        <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1a1a2e' }}>1:00</div>
                      </div>
                      <div style={{ flex: 1, background: '#f8f9ff', borderRadius: 12, padding: '12px 14px', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.68rem', color: '#9ca3af', fontWeight: 600, marginBottom: 4, textTransform: 'uppercase' as const, letterSpacing: '0.5px' }}>Attempt</div>
                        <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1a1a2e' }}>#{selectedAttempt.attempt}</div>
                      </div>
                    </div>

                    {/* Feedback box */}
                    <div style={{ background: 'linear-gradient(135deg,#f8f7ff,#fff8f0)', borderRadius: 14, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 20 }}>
                      <div style={{ width: 32, height: 32, borderRadius: 8, background: scoreBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <svg viewBox="0 0 24 24" fill="none" width="16" height="16"><path d="M12 2a10 10 0 1 1 0 20A10 10 0 0 1 12 2zm0 6v5m0 3v.5" stroke={scoreColor} strokeWidth="2" strokeLinecap="round"/></svg>
                      </div>
                      <div style={{ fontSize: '0.85rem', color: '#374151', lineHeight: 1.6 }}>{getAttemptFeedback(score)}</div>
                    </div>

                    {/* Close button */}
                    <button
                      onClick={() => setSelectedAttempt(null)}
                      style={{ width: '100%', background: '#ff7a00', border: 'none', borderRadius: 12, padding: '11px', color: '#fff', fontWeight: 700, fontSize: '0.92rem', cursor: 'pointer' }}
                    >
                      Close Report
                    </button>
                  </div>
                </div>
              </div>
            )
          })()}
        </div>
      )}


      {/* SPINNER WHILE LOADING TOPIC */}
      {showPrompt && loadingPrompt && (
        <div style={{ display: 'flex', flexDirection: 'column' as const, alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 16 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg,#eceaff,#fde8ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(108,99,255,0.2)' }}>
            <svg viewBox="0 0 24 24" fill="none" width="30" height="30"><rect x="8" y="1" width="8" height="13" rx="4" stroke="#6c63ff" strokeWidth="2"/><path d="M5 10a7 7 0 0 0 14 0" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/><line x1="12" y1="17" x2="12" y2="21" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/><line x1="9" y1="21" x2="15" y2="21" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/></svg>
          </div>
          <div style={{ fontWeight: 700, color: '#1a1a2e', fontSize: '1rem' }}>Loading your speaking topic...</div>
          <div style={{ fontSize: '0.82rem', color: '#9ca3af' }}>Please wait a moment</div>
        </div>
      )}

      {/* MAIN PRACTICE UI */}
      {showPrompt && !loadingPrompt && prompt && (
        <div style={{ padding: '0 0 32px' }}>
          <Row className="g-3">

            {/* LEFT: Speaking area */}
            <Col lg={6} md={12}>

              {/* Header bar */}
              <div style={{ background: CARD_BG, borderRadius: 18, padding: '13px 18px', marginBottom: 14, boxShadow: '0 4px 20px rgba(0,0,0,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                  <button
                    style={{ background: 'rgba(108,99,255,0.08)', border: '1.5px solid rgba(108,99,255,0.2)', borderRadius: '50%', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: recording ? 'not-allowed' : 'pointer', color: '#6c63ff', flexShrink: 0, opacity: recording ? 0.4 : 1 }}
                    onClick={() => { if (!recording) { stopAllMedia(); setShowPrompt(false); setFeedback(null); setTranscript(''); setSampleAnswer(''); setRecordingTime(0); setRecordingError('') } }}
                    disabled={recording}
                  >
                    <svg viewBox="0 0 24 24" fill="none" width="16" height="16"><path d="M19 12H5M5 12l7-7M5 12l7 7" stroke="#6c63ff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
                  <div style={{ width: 34, height: 34, borderRadius: 10, background: 'linear-gradient(135deg,#eceaff,#fde8ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <svg viewBox="0 0 24 24" fill="none" width="17" height="17"><rect x="8" y="1" width="8" height="13" rx="4" stroke="#6c63ff" strokeWidth="2"/><path d="M5 10a7 7 0 0 0 14 0" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/><line x1="12" y1="17" x2="12" y2="21" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/><line x1="9" y1="21" x2="15" y2="21" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/></svg>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.9rem', color: PAGE_TEXT }}>Just A Minute</div>
                    <div style={{ fontSize: '0.7rem', color: PAGE_GRAY, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>Speak on the given topic for just 60 seconds. Organize your thoughts and express your ideas clearly!</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f4f3ff', border: '1.5px solid #e0deff', borderRadius: 12, padding: '7px 14px', flexShrink: 0 }}>
                  <svg viewBox="0 0 24 24" fill="none" width="16" height="16"><circle cx="12" cy="12" r="10" stroke="#6c63ff" strokeWidth="2"/><polyline points="12,6 12,12 16,14" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/></svg>
                  <div>
                    <div style={{ fontSize: '0.62rem', color: '#9ca3af', fontWeight: 600, letterSpacing: '0.2px', lineHeight: 1.2 }}>Time Left</div>
                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#1a1a2e', lineHeight: 1.1, letterSpacing: 0, fontVariantNumeric: 'tabular-nums', fontFamily: 'monospace' }}>{recording ? formatTime(maxDuration - recordingTime) : formatTime(maxDuration)}</div>
                  </div>
                </div>
              </div>

              {/* Topic card — lavender bg, text left, mic right with wave lines */}
              <div style={{ background: 'linear-gradient(135deg,#f0eeff 0%,#ede8ff 100%)', borderRadius: 18, padding: '20px 20px 20px 22px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 16, minHeight: 130 }}>
                {/* Left: text */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: '#6c63ff', fontWeight: 700, fontSize: '0.68rem', letterSpacing: '0.6px', textTransform: 'uppercase' as const, marginBottom: 6 }}>Today's Topic</div>
                  <h3 style={{ fontWeight: 800, fontSize: '1.05rem', color: '#f97316', marginBottom: 6, lineHeight: 1.4 }}>
                    {loadingNewTopic ? <span style={{ color: '#9ca3af' }}>Generating new topic...</span> : prompt.text}
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: '#6c757d', marginBottom: 12, lineHeight: 1.55 }}>Share your thoughts on how this topic affects the lives of people today.</p>
                  {!recording && !feedback && (
                    <button
                      style={{ background: '#ffffff', border: '1.5px solid #d4cfff', borderRadius: 20, padding: '5px 14px', fontSize: '0.73rem', color: '#6c63ff', fontWeight: 600, cursor: loadingNewTopic ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, boxShadow: '0 1px 4px rgba(108,99,255,0.08)' }}
                      onClick={fetchAnotherTopic}
                      disabled={recording || loadingNewTopic}
                    >
                      <svg viewBox="0 0 24 24" fill="none" width="12" height="12"><path d="M1 4v6h6M23 20v-6h-6" stroke="#6c63ff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4-4.64 4.36A9 9 0 0 1 3.51 15" stroke="#6c63ff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      Change Topic
                    </button>
                  )}
                </div>

                {/* Right: mic + horizontal wave lines */}
                <div style={{ flexShrink: 0, position: 'relative' as const, width: 100, height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {/* Horizontal wave bars left */}
                  <div style={{ position: 'absolute' as const, left: 0, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column' as const, gap: 4, alignItems: 'flex-end' }}>
                    {[18,26,16,30,14,22,10].map((h,i) => (
                      <div key={i} className={recording ? 'jam-bar-anim' : ''} style={{ width: `${h}px`, height: 3, borderRadius: 2, background: 'rgba(108,99,255,0.25)' }} />
                    ))}
                  </div>
                  {/* Mic SVG */}
                  <svg viewBox="0 0 110 140" width="70" height="88" fill="none" style={{ position: 'relative' as const, zIndex: 1 }}>
                    <defs>
                      <linearGradient id="micGrad3" x1="30" y1="10" x2="80" y2="90" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#a393f5"/>
                        <stop offset="1" stopColor="#5c4fcf"/>
                      </linearGradient>
                      <linearGradient id="micShine3" x1="38" y1="14" x2="55" y2="50" gradientUnits="userSpaceOnUse">
                        <stop stopColor="rgba(255,255,255,0.45)"/>
                        <stop offset="1" stopColor="rgba(255,255,255,0)"/>
                      </linearGradient>
                      <filter id="micShadow3" x="-30%" y="-10%" width="160%" height="140%">
                        <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#6c63ff" floodOpacity="0.3"/>
                      </filter>
                    </defs>
                    <ellipse cx="55" cy="132" rx="28" ry="5" fill="rgba(108,99,255,0.15)"/>
                    <rect x="32" y="10" width="46" height="72" rx="23" fill="url(#micGrad3)" filter="url(#micShadow3)"/>
                    <rect x="38" y="14" width="14" height="36" rx="7" fill="url(#micShine3)"/>
                    <line x1="42" y1="30" x2="68" y2="30" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round"/>
                    <line x1="40" y1="38" x2="70" y2="38" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round"/>
                    <line x1="40" y1="46" x2="70" y2="46" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round"/>
                    <line x1="42" y1="54" x2="68" y2="54" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" strokeLinecap="round"/>
                    <path d="M22 60c0 18.2 14.8 33 33 33s33-14.8 33-33" stroke="#7c6fd4" strokeWidth="4" strokeLinecap="round"/>
                    <line x1="55" y1="93" x2="55" y2="114" stroke="#7c6fd4" strokeWidth="4" strokeLinecap="round"/>
                    <line x1="38" y1="114" x2="72" y2="114" stroke="#7c6fd4" strokeWidth="4" strokeLinecap="round"/>
                  </svg>
                  {/* Horizontal wave bars right */}
                  <div style={{ position: 'absolute' as const, right: 0, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column' as const, gap: 4, alignItems: 'flex-start' }}>
                    {[16,28,12,32,10,24,14].map((h,i) => (
                      <div key={i} className={recording ? 'jam-bar-anim' : ''} style={{ width: `${h}px`, height: 3, borderRadius: 2, background: 'rgba(108,99,255,0.25)' }} />
                    ))}
                  </div>
                </div>
              </div>

              {recordingError && (
                <div style={{ background: '#fee2e2', borderRadius: 12, padding: '10px 14px', marginBottom: 12, fontSize: '0.82rem', color: '#dc2626', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <svg viewBox="0 0 24 24" fill="none" width="16" height="16"><path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" stroke="#dc2626" strokeWidth="2" strokeLinecap="round"/></svg>
                  {recordingError}
                </div>
              )}

              {/* Recording section — centred card */}
              <div style={{ background: CARD_BG, borderRadius: 18, padding: '32px 24px 28px', boxShadow: '0 4px 20px rgba(0,0,0,0.07)', display: 'flex', flexDirection: 'column' as const, alignItems: 'center' }}>

                {/* Status badge */}
                <div style={{ marginBottom: 24 }}>
                  {recording ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#fff0f0', color: '#dc2626', fontSize: '0.8rem', fontWeight: 700, padding: '5px 14px', borderRadius: 20 }}>
                      <span className="jam-rec-dot" style={{ width: 7, height: 7, borderRadius: '50%', background: '#dc2626', display: 'inline-block' }}/>
                      Recording...
                    </span>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#f0eeff', color: '#6c63ff', fontSize: '0.8rem', fontWeight: 600, padding: '5px 16px', borderRadius: 20 }}>
                      Ready to speak
                    </span>
                  )}
                </div>

                {/* Dots — Mic — Dots (symmetric row) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, width: '100%' }}>
                  {/* Left dots / waveform */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: recording ? 3 : 5, flex: 1, overflow: 'hidden', height: 44 }}>
                    {recording
                      ? Array.from({ length: 14 }).map((_, i) => {
                          const colors = ['#22c55e','#4ade80','#86efac','#facc15','#fb923c','#f97316','#ef4444']
                          const c = colors[Math.floor(i / 14 * colors.length)]
                          return <div key={i} className="jam-bar jam-bar-anim" style={{ width: 4, flexShrink: 0, borderRadius: 3, background: c, '--i': i } as React.CSSProperties} />
                        })
                      : Array.from({ length: 10 }).map((_, i) => (
                          <div key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: '#e0deff', flexShrink: 0 }} />
                        ))
                    }
                  </div>

                  {/* Mic button with aura — centred */}
                  <div style={{ position: 'relative' as const, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 90, height: 90 }}>
                    <div style={{ position: 'absolute' as const, width: 90, height: 90, borderRadius: '50%', background: 'rgba(255,122,0,0.07)' }} />
                    <div style={{ position: 'absolute' as const, width: 72, height: 72, borderRadius: '50%', background: 'rgba(255,122,0,0.12)' }} />
                    <div style={{ position: 'absolute' as const, width: 57, height: 57, borderRadius: '50%', background: 'rgba(255,122,0,0.18)' }} />
                    <button
                      onClick={recording ? stopRecording : startRecording}
                      disabled={isLimitReached && !recording}
                      style={{ position: 'relative' as const, zIndex: 1, width: 46, height: 46, borderRadius: '50%', border: 'none', background: 'linear-gradient(135deg,#ffb347,#ff7a00)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: (isLimitReached && !recording) ? 'not-allowed' : 'pointer', boxShadow: '0 4px 16px rgba(255,122,0,0.45)', transition: 'transform 0.15s' }}
                    >
                      {recording
                        ? <svg viewBox="0 0 24 24" fill="white" width="18" height="18"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>
                        : <svg viewBox="0 0 24 24" fill="none" width="20" height="20"><rect x="8" y="1" width="8" height="13" rx="4" fill="white"/><path d="M5 10a7 7 0 0 0 14 0" stroke="white" strokeWidth="2.2" strokeLinecap="round"/><line x1="12" y1="17" x2="12" y2="21" stroke="white" strokeWidth="2.2" strokeLinecap="round"/><line x1="9" y1="21" x2="15" y2="21" stroke="white" strokeWidth="2.2" strokeLinecap="round"/></svg>
                      }
                    </button>
                  </div>

                  {/* Right dots / waveform */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: recording ? 3 : 5, flex: 1, overflow: 'hidden', height: 44 }}>
                    {recording
                      ? Array.from({ length: 14 }).map((_, i) => {
                          const colors = ['#ef4444','#f97316','#fb923c','#facc15','#86efac','#4ade80','#22c55e']
                          const c = colors[Math.floor(i / 14 * colors.length)]
                          return <div key={i} className="jam-bar jam-bar-anim" style={{ width: 4, flexShrink: 0, borderRadius: 3, background: c, '--i': i + 14 } as React.CSSProperties} />
                        })
                      : Array.from({ length: 10 }).map((_, i) => (
                          <div key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: '#e0deff', flexShrink: 0 }} />
                        ))
                    }
                  </div>
                </div>

                {/* Tip text */}
                <div style={{ fontSize: '0.8rem', color: '#7c6fd4', marginBottom: 22, textAlign: 'center' as const }}>
                  Make sure to speak clearly and cover your points.
                </div>

                {/* Action button */}
                {recording ? (
                  <button onClick={stopRecording} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: '#fff0f0', border: '1.5px solid #fecaca', borderRadius: 10, padding: '9px 22px', color: '#dc2626', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}>
                    <svg viewBox="0 0 24 24" fill="#dc2626" width="14" height="14"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>
                    Finish Early
                  </button>
                ) : loading ? (
                  <button disabled style={{ background: 'linear-gradient(90deg,#6c63ff,#8b7cf8)', border: 'none', borderRadius: 50, padding: '13px 48px', color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: 'not-allowed', opacity: 0.75, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span className="spinner-border spinner-border-sm" style={{ width: 16, height: 16, borderWidth: 2 }} />
                    Submitting...
                  </button>
                ) : submissionFailed && lastSubmitDataRef.current ? (
                  <div style={{ display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 10 }}>
                    <button
                      onClick={() => {
                        const d = lastSubmitDataRef.current
                        if (d) { setRecordingError(''); submitAudioToBackend(d.audio, d.transcript) }
                      }}
                      style={{ background: 'linear-gradient(90deg,#f97316,#fb923c)', border: 'none', borderRadius: 50, padding: '13px 48px', color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: 'pointer', boxShadow: '0 6px 18px rgba(249,115,22,0.4)', letterSpacing: '0.2px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" width="18" height="18"><path d="M1 4v6h6" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M3.51 15a9 9 0 1 0 .49-4.95L1 10" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      Resubmit
                    </button>
                    <button
                      onClick={() => { setSubmissionFailed(false); setRecordingError(''); lastSubmitDataRef.current = null }}
                      style={{ background: 'none', border: 'none', color: '#9ca3af', fontSize: '0.78rem', cursor: 'pointer', textDecoration: 'underline' }}
                    >
                      Start over (record again)
                    </button>
                  </div>
                ) : !feedback ? (
                  <button onClick={startRecording} disabled={isLimitReached} style={{ background: isLimitReached ? '#e5e7eb' : 'linear-gradient(90deg,#6c63ff,#8b7cf8)', border: 'none', borderRadius: 50, padding: '13px 48px', color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: isLimitReached ? 'not-allowed' : 'pointer', boxShadow: '0 6px 18px rgba(108,99,255,0.35)', letterSpacing: '0.2px' }}>
                    Start Speaking
                  </button>
                ) : null}
              </div>
            </Col>

            {/* RIGHT: Feedback — always visible */}
            <Col lg={6} md={12}>
              <div style={{ background: CARD_BG, borderRadius: 18, padding: '18px 20px', boxShadow: '0 4px 20px rgba(0,0,0,0.07)' }}>

                {/* ── PERFORMANCE HEADER with score opposite ── */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: PAGE_TEXT }}>Your Performance</div>
                  {feedback && !loading ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ textAlign: 'right' as const }}>
                        <div style={{ fontSize: '0.6rem', color: PAGE_GRAY, fontWeight: 600 }}>OVERALL SCORE</div>
                        <div style={{ fontWeight: 800, fontSize: '1.2rem', color: '#ff7a00', lineHeight: 1 }}>{feedback.score}<span style={{ fontSize: '0.7rem', color: PAGE_GRAY, fontWeight: 400 }}>/100</span></div>
                      </div>
                      <span style={{ background: feedback.score >= 80 ? '#dcfce7' : feedback.score >= 60 ? '#fef9c3' : '#fee2e2', color: feedback.score >= 80 ? '#16a34a' : feedback.score >= 60 ? '#a16207' : '#dc2626', fontWeight: 700, fontSize: '0.7rem', padding: '3px 9px', borderRadius: 20 }}>{getScoreFeedback(feedback.score)}</span>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'right' as const }}>
                      <div style={{ fontSize: '0.6rem', color: PAGE_GRAY, fontWeight: 600 }}>OVERALL SCORE</div>
                      <div style={{ fontWeight: 800, fontSize: '1.2rem', color: PAGE_GRAY, lineHeight: 1 }}>--<span style={{ fontSize: '0.7rem', fontWeight: 400 }}>/100</span></div>
                    </div>
                  )}
                </div>
                <div style={{ fontSize: '0.78rem', color: PAGE_GRAY, marginBottom: 16 }}>
                  {feedback && !loading
                    ? (feedback.score >= 60 ? 'Great job! You communicated your ideas well.' : 'Keep practicing to improve your score.')
                    : 'Complete speaking to see your detailed AI feedback here.'}
                </div>

                {/* ── TABS (underline style with icons) ── */}
                <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid #f0f0f0', marginBottom: 18 }}>
                  {([
                    { key: 'your-answer',  label: 'Your Answer',  icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><rect x="8" y="1" width="8" height="13" rx="4" stroke="currentColor" strokeWidth="2"/><path d="M5 10a7 7 0 0 0 14 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><line x1="12" y1="17" x2="12" y2="21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg> },
                    { key: 'model-answer', label: 'Model Answer', icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg> },
                    { key: 'transcript',   label: 'Transcript',   icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2"/><line x1="7" y1="8" x2="17" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><line x1="7" y1="12" x2="14" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg> },
                    { key: 'voice',        label: 'Voice',        icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><rect x="8" y="1" width="8" height="13" rx="4" stroke="currentColor" strokeWidth="2"/><path d="M5 10a7 7 0 0 0 14 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg> },
                    { key: 'analysis',     label: 'Analysis',     icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2"/><line x1="7" y1="8" x2="17" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><line x1="7" y1="12" x2="14" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><line x1="7" y1="16" x2="11" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg> },
                    { key: 'detailed',     label: 'Detailed',     icon: <svg viewBox="0 0 24 24" fill="none" width="13" height="13"><path d="M18 20V10M12 20V4M6 20v-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg> },
                  ]).map(tab => {
                    const isActive = activeTab === tab.key
                    return (
                      <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '8px 4px', background: 'none', border: 'none', borderBottom: isActive ? '2.5px solid #6c63ff' : '2.5px solid transparent', marginBottom: -2, color: isActive ? '#6c63ff' : PAGE_GRAY, fontWeight: isActive ? 700 : 500, fontSize: '0.74rem', cursor: 'pointer', whiteSpace: 'nowrap' as const, transition: 'all 0.15s' }}>
                        {tab.icon}{tab.label}
                      </button>
                    )
                  })}
                </div>

                {/* Loading */}
                {loading && (
                  <div style={{ display: 'flex', flexDirection: 'column' as const, alignItems: 'center', justifyContent: 'center', minHeight: 260, gap: 14 }}>
                    <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'linear-gradient(135deg,#eceaff,#fde8ff)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Spinner animation="border" style={{ color: '#6c63ff', width: 26, height: 26, borderWidth: 3 }} />
                    </div>
                    <div style={{ fontWeight: 700, color: PAGE_TEXT, fontSize: '0.92rem' }}>Analyzing your speech...</div>
                    <div style={{ fontSize: '0.76rem', color: PAGE_GRAY }}>AI is evaluating fluency, grammar and vocabulary</div>
                  </div>
                )}

                {/* Placeholder skeleton */}
                {!loading && !feedback && (
                  <div>
                    {/* Your Answer — always live, no skeleton needed */}
                    {activeTab === 'your-answer' && (
                      <div style={{ minHeight: 220 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                          {recording && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fee2e2', color: '#dc2626', fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', borderRadius: 12 }}>
                              <span className="jam-rec-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: '#dc2626', display: 'inline-block' }}/>
                              Recording...
                            </span>
                          )}
                        </div>
                        <div style={{
                          background: 'linear-gradient(135deg,#fdf8ff 0%,#f5f0ff 100%)',
                          border: '1.5px solid #e8e0ff',
                          borderRadius: 12,
                          padding: '18px 20px',
                          minHeight: 160,
                          fontFamily: "'Georgia', 'Palatino Linotype', serif",
                          fontSize: transcript ? '1.08rem' : '0.85rem',
                          fontWeight: transcript ? 700 : 400,
                          color: transcript ? '#4f35e8' : '#c4c4c4',
                          lineHeight: 1.85,
                          letterSpacing: transcript ? '0.01em' : 'normal',
                          transition: 'all 0.2s',
                        }}>
                          {isWebView && !transcript ? 'Speech-to-text not available in app mode.' : transcript || 'Start speaking to see your live transcript here...'}
                        </div>
                        {isWebView && showManualInput && (
                          <div style={{ marginTop: 10 }}>
                            <Form.Control as="textarea" rows={4} value={manualTranscript} onChange={(e) => setManualTranscript(e.target.value)} placeholder="Type what you said here..." style={{ fontSize: '0.85rem' }} />
                            <button onClick={handleManualSubmit} disabled={!manualTranscript.trim()} style={{ marginTop: 8, background: '#6c63ff', border: 'none', borderRadius: 8, padding: '6px 16px', color: '#fff', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer' }}>Submit Transcript</button>
                          </div>
                        )}
                      </div>
                    )}
                    {/* Model Answer skeleton */}
                    {activeTab === 'model-answer' && (
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.82rem', color: '#d1d5db', marginBottom: 8 }}>Model Answer <span style={{ fontWeight: 400 }}>(Ideal Answer)</span></div>
                        <div style={{ background: '#f8f9fa', borderRadius: 12, padding: '16px', display: 'flex', flexDirection: 'column' as const, gap: 8 }}>
                          {[85, 95, 70, 88, 60].map((w, i) => <div key={i} style={{ height: 8, background: '#e5e7eb', borderRadius: 4, width: `${w}%` }} />)}
                        </div>
                      </div>
                    )}
                    {activeTab === 'transcript' && (
                      <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 12 }}>
                        {['Your Original Transcript', 'AI Corrected Transcript'].map((label, idx) => (
                          <div key={label}>
                            <div style={{ fontWeight: 600, fontSize: '0.82rem', color: '#d1d5db', marginBottom: 6 }}>{label}</div>
                            <div style={{ background: idx === 0 ? '#f8f9fa' : '#f0fdf4', borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column' as const, gap: 6 }}>
                              {[80, 92, 65].map((w, i) => <div key={i} style={{ height: 7, background: idx === 0 ? '#e5e7eb' : '#bbf7d0', borderRadius: 3, width: `${w}%` }} />)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTab === 'voice' && (
                      <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 12 }}>
                        {['Your Voice', 'AI Corrected Voice'].map(label => (
                          <div key={label}>
                            <div style={{ fontWeight: 600, fontSize: '0.82rem', color: '#d1d5db', marginBottom: 6 }}>{label}</div>
                            <div style={{ background: '#f8f9fa', borderRadius: 12, height: 44 }} />
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTab === 'analysis' && (
                      <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 10 }}>
                        <div style={{ background: '#f8f9fa', borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column' as const, gap: 6 }}>
                          {[80, 92, 65].map((w, i) => <div key={i} style={{ height: 7, background: '#e5e7eb', borderRadius: 3, width: `${w}%` }} />)}
                        </div>
                        <div style={{ background: '#fff', borderRadius: 12, padding: '12px 14px', border: '1px solid #f0f0f0', display: 'flex', flexDirection: 'column' as const, gap: 8 }}>
                          {[85, 70, 90, 60].map((w, i) => <div key={i} style={{ height: 8, background: '#e5e7eb', borderRadius: 4, width: `${w}%` }} />)}
                        </div>
                      </div>
                    )}
                    {activeTab === 'detailed' && (
                      <div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8, marginBottom: 12 }}>
                          {([{ c: '#f0efff' }, { c: '#fff7ed' }, { c: '#dcfce7' }, { c: '#e0f2fe' }]).map((x, i) => (
                            <div key={i} style={{ background: x.c, borderRadius: 12, padding: '10px 12px', opacity: 0.5 }}>
                              <div style={{ height: 8, background: 'rgba(0,0,0,0.1)', borderRadius: 3, width: '50%', marginBottom: 8 }} />
                              <div style={{ height: 6, background: 'rgba(0,0,0,0.07)', borderRadius: 3, width: '80%', marginBottom: 4 }} />
                              <div style={{ height: 6, background: 'rgba(0,0,0,0.05)', borderRadius: 3, width: '60%' }} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Filled feedback */}
                {feedback && !loading && (
                  <div>

                    {/* Tab 1: Model Answer */}
                    {/* Tab 1: Your Answer */}
                    {activeTab === 'your-answer' && (
                      <div style={{ minHeight: 220 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.83rem', color: '#1a1a2e' }}>Your Answer <span style={{ fontWeight: 400, color: '#6c757d' }}>(Speaking to Text)</span></div>
                        </div>
                        <div style={{ background: '#f8f9fa', borderRadius: 12, padding: '16px', minHeight: 160, fontSize: '0.85rem', color: transcript ? '#374151' : '#c4c4c4', lineHeight: 1.8 }}>
                          {isWebView && !transcript ? 'Speech-to-text not available in app mode.' : transcript || 'No transcript recorded.'}
                        </div>
                      </div>
                    )}

                    {/* Tab 2: Model Answer */}
                    {activeTab === 'model-answer' && (
                      <div>
                        {sampleAnswer ? (
                          <>
                            <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1a1a2e', marginBottom: 10 }}>Model Answer <span style={{ color: '#9ca3af', fontWeight: 400, fontSize: '0.85rem' }}>(Ideal Answer)</span></div>
                            <div style={{ background: '#f8f9ff', borderRadius: 12, padding: '18px 20px', fontSize: '1.05rem', color: '#374151', lineHeight: 1.8, borderLeft: '3px solid #6c63ff' }}>{sampleAnswer}</div>
                          </>
                        ) : (
                          <div style={{ textAlign: 'center' as const, color: '#9ca3af', fontSize: '0.82rem', padding: '40px 0' }}>Model answer not available for this topic.</div>
                        )}
                      </div>
                    )}

                    {/* Tab 3: Transcript */}
                    {activeTab === 'transcript' && (
                      <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 14 }}>
                        {transcript && (
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1a1a2e', marginBottom: 10 }}>Your Original Transcript</div>
                            <div style={{ background: '#f8f9fa', borderRadius: 12, padding: '18px 20px', fontSize: '1.05rem', color: '#374151', lineHeight: 1.8 }}>{transcript}</div>
                          </div>
                        )}
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1a1a2e', marginBottom: 10 }}>AI Corrected Transcript</div>
                          <div style={{ background: '#f0fdf4', borderRadius: 12, padding: '18px 20px', fontSize: '1.05rem', color: '#15803d', lineHeight: 1.8, borderLeft: '3px solid #16a34a' }}>{feedback.correctedTranscript}</div>
                        </div>
                      </div>
                    )}

                    {/* Tab 3: Voice (both) */}
                    {activeTab === 'voice' && (
                      <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 16 }}>
                        {([
                          { url: feedback.studentAudioUrl, label: 'Your Voice', badge: 'You', badgeBg: '#f0efff', badgeColor: '#6c63ff', waveBg: '#f0efff', waveColor: '#6c63ff', type: ['audio/webm','audio/mpeg'] },
                          { url: feedback.correctedAudioUrl, label: 'AI Corrected Voice', badge: 'AI', badgeBg: '#dcfce7', badgeColor: '#16a34a', waveBg: '#f0fdf4', waveColor: '#16a34a', type: ['audio/mpeg'] },
                        ]).map(item => item.url && (
                          <div key={item.label} style={{ background: item.waveBg, borderRadius: 14, padding: '14px 16px' }}>
                            {/* Header */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}>
                              <span style={{ background: item.badgeColor, color: '#fff', borderRadius: 6, padding: '2px 8px', fontSize: '0.66rem', fontWeight: 700 }}>{item.badge}</span>
                              <span style={{ fontWeight: 700, fontSize: '0.83rem', color: '#1a1a2e' }}>{item.label}</span>
                            </div>
                            {/* Decorative waveform bars */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, height: 36, marginBottom: 10 }}>
                              {Array.from({ length: 36 }).map((_, i) => {
                                const heights = [8,14,20,28,22,32,18,26,12,30,24,16,28,20,10,34,22,28,16,30,24,12,26,20,32,14,22,28,18,10,26,30,16,22,14,8]
                                return (
                                  <div key={i} style={{ width: 3, height: heights[i] || 10, borderRadius: 3, background: item.waveColor, opacity: 0.55 + (i % 3) * 0.15 }} />
                                )
                              })}
                            </div>
                            {/* Audio player */}
                            <audio controls style={{ width: '100%', height: 32, borderRadius: 8, accentColor: item.badgeColor } as React.CSSProperties}>
                              {item.type.map(t => <source key={t} src={item.url!} type={t} />)}
                            </audio>
                          </div>
                        ))}
                        {!feedback.studentAudioUrl && !feedback.correctedAudioUrl && (
                          <div style={{ textAlign: 'center' as const, color: '#9ca3af', fontSize: '0.82rem', padding: '40px 0' }}>Audio not available.</div>
                        )}
                      </div>
                    )}

                    {/* Tab 4: Analysis (Sentence Analysis + Category Scores) */}
                    {activeTab === 'analysis' && (() => {
                      const diff = computeWordDiff(transcript || '', feedback.correctedTranscript || '')
                      const sc = feedback.scores
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 10 }}>

                          {/* ── Word-level diff ── */}
                          {transcript && feedback.correctedTranscript && (
                            <div style={{ background: '#f8f9fa', borderRadius: 12, padding: '12px 14px' }}>
                              <div style={{ fontWeight: 700, fontSize: '0.78rem', color: '#1a1a2e', marginBottom: 8 }}>Sentence Analysis</div>
                              {/* Student line */}
                              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
                                <span style={{ flexShrink: 0, marginTop: 2, fontSize: '0.68rem', fontWeight: 700, color: '#dc2626', background: '#fee2e2', borderRadius: 6, padding: '2px 7px' }}>YOU</span>
                                <span style={{ flex: 1, fontSize: '0.8rem', lineHeight: 1.7 }}>
                                  {diff.origOut.map((t, idx) => (
                                    <span key={idx} style={t.ok ? { color: '#374151' } : { color: '#dc2626', background: '#fee2e2', borderRadius: 3, padding: '0 2px', textDecoration: 'line-through', marginRight: 1 }}>{t.w} </span>
                                  ))}
                                </span>
                              </div>
                              {/* AI corrected line */}
                              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                <span style={{ flexShrink: 0, marginTop: 2, fontSize: '0.68rem', fontWeight: 700, color: '#16a34a', background: '#dcfce7', borderRadius: 6, padding: '2px 7px' }}>AI</span>
                                <span style={{ flex: 1, fontSize: '0.8rem', lineHeight: 1.7 }}>
                                  {diff.corrOut.map((t, idx) => (
                                    <span key={idx} style={t.ok ? { color: '#374151' } : { color: '#16a34a', background: '#dcfce7', borderRadius: 3, padding: '0 2px', fontWeight: 600, marginRight: 1 }}>{t.w} </span>
                                  ))}
                                </span>
                              </div>
                            </div>
                          )}

                          {/* ── Category score bars ── */}
                          {sc && (
                            <div style={{ background: '#fff', borderRadius: 12, padding: '12px 14px', border: '1px solid #f0f0f0' }}>
                              <div style={{ fontWeight: 700, fontSize: '0.78rem', color: '#1a1a2e', marginBottom: 10 }}>Category Scores</div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', columnGap: 16, rowGap: 10 }}>
                                {([
                                  { label: 'Grammar',    val: sc.grammar,    color: '#0284c7' },
                                  { label: 'Fluency',    val: sc.fluency,    color: '#6c63ff' },
                                  { label: 'Vocabulary', val: sc.vocabulary, color: '#ff7a00' },
                                  { label: 'Sentence',   val: sc.sentence,   color: '#16a34a' },
                                ]).map(s => (
                                  <div key={s.label}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                                      <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#374151' }}>{s.label}</span>
                                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: s.color }}>{s.val}/100</span>
                                    </div>
                                    <div style={{ height: 6, background: '#f0f0f0', borderRadius: 4 }}>
                                      <div style={{ height: 6, background: s.color, borderRadius: 4, width: `${s.val}%`, transition: 'width 0.6s ease' }} />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })()}

                    {/* Tab 5: Detailed Feedback (Grammar/Fluency/Vocabulary/Recommendations) */}
                    {activeTab === 'detailed' && (
                        <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 10 }}>

                          {/* ── Category text feedback ── */}
                          {([
                            { label: 'Grammar',    color: '#0284c7', bg: '#e0f2fe', borderColor: '#93c5fd', text: feedback.grammar,    icon: <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><path d="M4 7h16M4 12h10M4 17h7" stroke="#0284c7" strokeWidth="2" strokeLinecap="round"/></svg> },
                            { label: 'Fluency',    color: '#6c63ff', bg: '#f0efff', borderColor: '#c7c3ff', text: feedback.fluency,    icon: <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><path d="M18 20V10M12 20V4M6 20v-6" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/></svg> },
                            { label: 'Vocabulary', color: '#ff7a00', bg: '#fff7ed', borderColor: '#fed7aa', text: feedback.vocabulary, icon: <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#ff7a00" strokeWidth="2" strokeLinecap="round"/></svg> },
                          ] as const).map(item => (
                            <div key={item.label} style={{ background: item.bg, borderRadius: 12, padding: '10px 14px', borderLeft: `3px solid ${item.borderColor}` }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                <div style={{ width: 24, height: 24, borderRadius: 6, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>{item.icon}</div>
                                <span style={{ fontWeight: 700, fontSize: '0.78rem', color: item.color }}>{item.label}</span>
                              </div>
                              <div style={{ fontSize: '0.76rem', color: '#374151', lineHeight: 1.6 }}>{String(item.text || 'No feedback available.')}</div>
                            </div>
                          ))}

                          {/* ── Recommendations ── */}
                          {feedback.recommendations && (
                            <div style={{ background: 'linear-gradient(135deg,#dcfce7,#f0fdf4)', borderRadius: 12, padding: '12px 14px', borderLeft: '3px solid #86efac', display: 'flex', alignItems: 'flex-start', gap: 9 }}>
                              <svg viewBox="0 0 24 24" fill="none" width="17" height="17" style={{ flexShrink: 0, marginTop: 1 }}><circle cx="12" cy="12" r="10" stroke="#16a34a" strokeWidth="2"/><path d="M9 12l2 2 4-4" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: '0.78rem', color: '#15803d', marginBottom: 3 }}>Recommendations</div>
                                <div style={{ fontSize: '0.76rem', color: '#15803d', lineHeight: 1.6 }}>{feedback.recommendations}</div>
                              </div>
                            </div>
                          )}
                        </div>
                    )}

                    <div style={{ marginTop: 20 }}>
                      <button onClick={resetPractice} style={{ width: '100%', background: 'linear-gradient(90deg,#6c63ff,#8b7cf8)', border: 'none', borderRadius: 12, padding: '12px', color: '#fff', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', boxShadow: '0 4px 14px rgba(108,99,255,0.28)' }}>
                        Try Another Topic
                      </button>
                    </div>
                  </div>
                )}

              </div>
            </Col>

          </Row>
        </div>
      )}

      <style>{`
        /* Waveform bar */
        .jam-bar { height: 4px; transition: height 0.1s; }
        .jam-bar-anim {
          animation: jamBarPulse 0.6s ease-in-out infinite alternate;
          animation-delay: calc(var(--i, 0) * 0.04s);
        }
        @keyframes jamBarPulse {
          from { height: 4px; }
          to   { height: 22px; }
        }
        /* Recording dot blink */
        .jam-rec-dot { animation: jamBlink 1s step-start infinite; }
        @keyframes jamBlink { 0%,100% { opacity: 1; } 50% { opacity: 0; } }
        /* Mic wave rings */
        .jam-wave-ring { animation: jamRing 1.8s ease-out infinite; }
        .jam-wave-ring-2 { animation-delay: 0.5s; }
        .jam-wave-ring-3 { animation-delay: 1s; }
        @keyframes jamRing {
          0%   { transform: scale(0.85); opacity: 0.7; }
          100% { transform: scale(1.25); opacity: 0; }
        }
        /* View Report button */
        .jam-view-report-btn {
          background: none; border: 1px solid #e5e7eb; border-radius: 8px;
          padding: 4px 10px; font-size: 0.75rem; color: ${PAGE_GRAY}; cursor: pointer;
        }
        .jam-view-report-btn:hover { border-color: #6c63ff; color: #6c63ff; }
        /* View All button */
        .jam-view-all-btn {
          background: none; border: 1px solid #e5e7eb; border-radius: 8px;
          padding: 4px 10px; font-size: 0.75rem; color: #6c757d; cursor: pointer;
        }
        .speaking-practice-container {
          padding: 1rem !important;
        }
        
        .app-badge {
          font-size: 0.75rem;
          padding: 0.25rem 0.5rem;
        }
        
        /* Mobile Tips */
        .mobile-tips ul {
          padding-left: 1.5rem;
        }
        
        .mobile-tips li {
          margin-bottom: 0.5rem;
        }
        
        .mobile-note {
          display: block;
          margin-top: 0.5rem;
        }
        
        /* Start Screen */
        .start-screen-container {
          display: flex;
          justify-content: center;
          margin-top: 2rem;
        }
        
        .start-screen-card {
          max-width: 650px;
          background: #ffffff;
          border-radius: 24px;
          padding: 2rem;
          text-align: center;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
          border: none;
          width: 100%;
          position: relative;
        }

        /* back-btn used in both start screen (white card) and practice header (dark card) */
        .back-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: rgba(255,122,0,0.08);
          border: 1.5px solid rgba(255,122,0,0.35);
          color: #ff7a00;
          border-radius: 20px;
          padding: 5px 14px;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          flex-shrink: 0;
          transition: background 0.18s, border-color 0.18s;
        }
        .back-btn:hover:not(:disabled) {
          background: #ff7a00;
          border-color: #ff7a00;
          color: #fff;
        }
        .back-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
        /* position override for start-screen card only */
        .start-screen-card .back-btn {
          position: absolute;
          top: 1.2rem;
          left: 1.2rem;
          background: none;
          border-color: #e0e0e0;
          color: #888;
        }
        .start-screen-card .back-btn:hover {
          background: none;
          border-color: #ff7a00;
          color: #ff7a00;
        }
        
        .welcome-icon {
          font-size: 3rem;
          margin-bottom: 1rem;
        }
        
        .welcome-title {
          font-weight: bold;
          color: #1a3353;
          margin-bottom: 1rem;
          font-size: 1.75rem;
        }
        
        .welcome-description {
          color: #4a5568;
          line-height: 1.6;
          margin-bottom: 1.5rem;
          font-size: 1rem;
        }
        
        .start-button {
          border-radius: 12px;
          background: #ff7a00;
          border: none;
          padding: 0.75rem 2rem;
          font-weight: 600;
          font-size: 1rem;
          width: 100%;
        }
        
        .start-button:hover:not(:disabled) {
          background: #e96d00;
          transform: translateY(-2px);
          transition: all 0.3s ease;
        }
        
        .start-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        
        .history-card {
          margin-top: 1.5rem;
          border: none;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
          border-radius: 12px;
        }
        
        .history-card-body {
          padding: 1rem;
        }
        
        .history-stats {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }
        
        .stat-item {
          flex: 1;
          min-width: 120px;
        }
        
        .best-score {
          text-align: right;
        }
        
        .stat-label {
          margin-bottom: 0.25rem;
          font-size: 0.875rem;
          color: #4a5568;
        }
        
        .stat-value {
          color: #4a5568;
        }
        
        .score-value {
          font-size: 1.25rem;
          font-weight: bold;
          color: #28a745;
        }
        
        /* Loading Screen */
        .loading-screen {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          height: 70vh;
        }
        
        .loading-text {
          margin-top: 1rem;
          color: #6c757d;
        }
        
        /* Main Practice Card */
        .main-practice-card {
          margin-top: 1rem;
          border: none;
          border-radius: 20px;
          padding: 1.5rem;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
        }
        
        .practice-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.5rem;
          flex-wrap: wrap;
          gap: 1rem;
        }
        
        .practice-title {
          color: #ff7a00;
          font-weight: bold;
          margin: 0;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1.25rem;
        }
        
        .status-badge {
          font-size: 0.875rem;
          padding: 0.5rem 1rem;
          border-radius: 20px;
        }
        
        .practice-content {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        
        @media (min-width: 992px) {
          .practice-content {
            flex-direction: row;
          }
          
          .topic-section,
          .transcript-section {
            flex: 1;
          }
        }
        
        .topic-card {
          padding: 1.5rem;
          border-radius: 16px;
          background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
          border-left: 5px solid #ff7a00;
          margin-bottom: 1.5rem;
        }

        .topic-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.75rem;
        }

        .topic-title {
          color: #ff7a00;
          font-weight: bold;
          font-size: 1.1rem;
        }

        .another-topic-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #fff;
          border: 1.5px solid #ff7a00;
          color: #ff7a00;
          border-radius: 20px;
          padding: 5px 14px;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.18s, color 0.18s;
          flex-shrink: 0;
        }
        .another-topic-btn:hover:not(:disabled) {
          background: #ff7a00;
          color: #fff;
        }
        .another-topic-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .topic-loading-text {
          color: #aaa;
          font-style: italic;
        }
        
        .topic-text {
          font-size: 1.05rem;
          line-height: 1.6;
          color: #212529;
          margin: 0;
        }
        
        .recording-controls {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          align-items: flex-start;
        }
        
        @media (min-width: 576px) {
          .recording-controls {
            flex-direction: row;
            align-items: center;
          }
        }
        
        .record-button,
        .stop-button {
          border-radius: 50px;
          padding: 0.75rem 1.5rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 180px;
        }
        
        .record-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        
        .timer-badge {
          font-size: 1rem;
          padding: 0.5rem 1rem;
          border-radius: 20px;
        }
        
        .transcript-card {
          border: 1px solid #dee2e6;
          border-radius: 12px;
          padding: 1.5rem;
          background: white;
          height: 100%;
          min-height: 220px;
          max-height: 280px;
          display: flex;
          flex-direction: column;
        }
        
        .transcript-title {
          color: #ff7a00;
          font-weight: bold;
          margin-bottom: 1rem;
          font-size: 1.1rem;
        }
        
        .transcript-content {
          flex: 1;
          overflow-y: auto;
          line-height: 1.6;
          color: #212529;
          font-size: 0.95rem;
        }
        
        /* Feedback Section */
        .feedback-section {
          margin-top: 2rem;
          padding-top: 2rem;
          border-top: 1px solid #dee2e6;
        }
        
        .feedback-title {
          color: #28a745;
          font-weight: bold;
          margin-bottom: 1.5rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1.25rem;
        }
        
        .loading-feedback {
          text-align: center;
          padding: 2rem;
        }
        
        .loading-feedback-text {
          margin-top: 1rem;
          color: #6c757d;
        }
        
        .score-display {
          text-align: center;
          margin-bottom: 2rem;
          background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
          padding: 1.5rem;
          border-radius: 16px;
        }
        
        .score-display h5 {
          color: #212529;
          margin-bottom: 0.5rem;
        }
        
        .score-number {
          font-size: 3rem;
          font-weight: bold;
          color: #ff7a00;
          margin: 0.5rem 0;
        }
        
        .score-feedback {
          color: #6c757d;
          margin-bottom: 1rem;
          font-size: 1.1rem;
        }
        
        .score-progress {
          height: 10px;
          border-radius: 5px;
          margin-top: 1rem;
        }
        
        .alert-title {
          font-size: 1rem;
          margin-bottom: 0.5rem;
          display: flex;
          align-items: center;
        }
        
        .sample-answer-alert,
        .corrected-transcript-alert,
        .recommendations-alert {
          border-radius: 12px;
          border: none;
          margin-bottom: 1rem;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }
        
        .audio-alert {
          border-radius: 12px;
          border: none;
          margin-bottom: 1rem;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }
        
        .audio-player {
          width: 100%;
          margin-top: 0.5rem;
        }
        
        .feedback-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1rem;
          margin: 1.5rem 0;
        }
        
        @media (min-width: 768px) {
          .feedback-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        
        .feedback-item {
          padding: 1rem;
          border-radius: 10px;
          background: white;
          border-left: 4px solid;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }
        
        .grammar {
          border-left-color: #ff7a00;
        }
        
        .fluency {
          border-left-color: #28a745;
        }
        
        .vocabulary {
          border-left-color: #ffc107;
        }
        
        .pronunciation {
          border-left-color: #dc3545;
        }
        
        .reset-button-container {
          text-align: center;
          margin-top: 2rem;
        }
        
        .reset-button {
          border-radius: 25px;
          padding: 0.75rem 2rem;
          font-weight: 600;
        }
        
        /* Mobile Responsive */
        @media (max-width: 768px) {
          .speaking-practice-container {
            padding: 0.75rem !important;
          }
          
          .start-screen-card {
            padding: 1.5rem;
            margin: 0 0.5rem;
          }
          
          .welcome-title {
            font-size: 1.5rem;
          }
          
          .main-practice-card {
            padding: 1rem;
            margin: 0.5rem;
          }
          
          .practice-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 0.5rem;
          }
          
          .status-badge {
            align-self: flex-start;
          }
          
          .record-button,
          .stop-button {
            width: 100%;
            min-width: unset;
          }
          
          .topic-text {
            font-size: 1rem;
          }
          
          .score-number {
            font-size: 2.5rem;
          }
          
          .feedback-item strong {
            display: block;
            margin-bottom: 0.25rem;
          }
          
          .audio-player {
            height: 40px;
          }
        }
        
        @media (max-width: 576px) {
          .welcome-title {
            font-size: 1.4rem;
          }
          
          .practice-title,
          .feedback-title {
            font-size: 1.1rem;
          }
          
          .history-stats {
            flex-direction: column;
            align-items: flex-start;
            gap: 1rem;
          }
          
          .best-score {
            text-align: left;
          }
          
          .stat-item {
            width: 100%;
          }
          
          .score-number {
            font-size: 2rem;
          }
          
          .audio-player {
            height: 36px;
          }
          
          .reset-button {
            width: 100%;
          }
        }
        
        @media (max-width: 400px) {
          .start-screen-card {
            padding: 1rem;
          }
          
          .welcome-icon {
            font-size: 2.5rem;
          }
          
          .main-practice-card {
            padding: 0.75rem;
          }
          
          .topic-card,
          .transcript-card {
            padding: 1rem;
          }
          
          .score-display {
            padding: 1rem;
          }
          
          .score-number {
            font-size: 1.75rem;
          }
        }
        
        /* Touch device optimizations */
        @media (hover: none) and (pointer: coarse) {
          .record-button,
          .stop-button,
          .reset-button,
          .start-button {
            min-height: 48px;
            padding: 0.875rem 1.5rem;
          }
          
          .audio-player {
            height: 44px;
          }
          
          .transcript-content {
            font-size: 1rem;
            line-height: 1.8;
          }
        }
      .record-button {
        background: #ff7a00 !important;
        border-color: #ff7a00 !important;
      }

      .record-button:hover {
        background: #e96d00 !important;
        border-color: #e96d00 !important;
      }

      .history-card-modern {
          margin-top: 1.5rem;
          border: none;
          border-radius: 18px;
          background: linear-gradient(135deg, #fff8f1 0%, #ffe8d1 100%);
          box-shadow: 0 8px 20px rgba(255, 122, 0, 0.15);
        }

        .history-grid {
          display: flex;
          justify-content: space-between;
          gap: 1.5rem;
          flex-wrap: wrap;
        }

        .history-box {
          display: flex;
          align-items: center;
          gap: 1rem;
          flex: 1;
          min-width: 150px;
          background: white;
          padding: 1rem;
          border-radius: 14px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
        }

        .history-icon {
          font-size: 1.8rem;
        }

        .history-label {
          font-size: 0.85rem;
          color: #6c757d;
          margin-bottom: 2px;
        }

        .history-value {
          font-size: 1.2rem;
          font-weight: 700;
          color: #212529;
        }

        .history-value.highlight {
          color: #ff7a00;
        }
          .trial-badge-modern {
          background: rgba(255, 122, 0, 0.15);
          color: #ff7a00;
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 600;
          border: 1px solid rgba(255, 122, 0, 0.4);
        }

        .trial-limit-box-modern {
          margin-top: 14px;
          background: linear-gradient(135deg, #fff3e6 0%, #ffe0c2 100%);
          color: #8a4b00;
          padding: 10px 16px;
          border-radius: 12px;
          font-size: 0.9rem;
          font-weight: 600;
          display: inline-block;
          box-shadow: 0 4px 12px rgba(255, 122, 0, 0.15);
        }


        /* â"€â"€ Section cards (Recent Attempts / Tips) â"€â"€ */
        .jam-section-card {
          border: none;
          border-radius: 18px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.07);
          height: 100%;
        }

        .jam-section-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 14px;
        }

        .jam-section-title {
          display: flex;
          align-items: center;
          font-weight: 700;
          font-size: 1rem;
          color: #1a1a2e;
        }

        .jam-view-all-btn {
          background: none;
          border: none;
          color: #ff7a00;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
          padding: 0;
        }
        .jam-view-all-btn:hover { text-decoration: underline; }

        /* Table */
        .jam-table-wrap { overflow-x: auto; }

        .jam-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.875rem;
        }

        .jam-table th {
          text-align: left;
          padding: 8px 10px;
          color: #6c757d;
          font-weight: 600;
          font-size: 0.8rem;
          border-bottom: 1px solid #f0f0f0;
          white-space: nowrap;
        }

        .jam-table td {
          padding: 10px 10px;
          border-bottom: 1px solid #f8f8f8;
          vertical-align: middle;
          color: #374151;
        }

        .jam-table tr:last-child td { border-bottom: none; }

        .jam-date-cell {
          display: flex;
          align-items: flex-start;
          gap: 8px;
        }

        .jam-date-main { font-weight: 600; font-size: 0.85rem; color: #1a1a2e; }
        .jam-date-sub  { font-size: 0.75rem; color: #9ca3af; margin-top: 1px; }

        .jam-duration { color: #6c757d; white-space: nowrap; }

        .jam-best-badge {
          display: inline-block;
          background: #dcfce7;
          color: #16a34a;
          font-size: 0.68rem;
          font-weight: 700;
          padding: 1px 7px;
          border-radius: 20px;
          margin-top: 3px;
        }

        .jam-feedback-text {
          color: #4b5563;
          font-size: 0.82rem;
          max-width: 200px;
        }

        .jam-view-report-btn {
          background: none;
          border: 1.5px solid #e0e7ef;
          border-radius: 8px;
          padding: 5px 14px;
          font-size: 0.8rem;
          font-weight: 600;
          color: ${PAGE_TEXT};
          cursor: pointer;
          white-space: nowrap;
          transition: border-color 0.15s, color 0.15s;
        }
        .jam-view-report-btn:hover {
          border-color: #ff7a00;
          color: #ff7a00;
        }

        /* Tips */
        .jam-tip-item {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 10px 0;
          border-bottom: 1px solid #f5f5f5;
        }
        .jam-tip-item:last-of-type { border-bottom: none; }

        .jam-tip-icon {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .jam-tip-title {
          font-weight: 700;
          font-size: 0.875rem;
          color: #1a1a2e;
          margin-bottom: 2px;
        }

        .jam-tip-desc {
          font-size: 0.78rem;
          color: #6c757d;
        }

        /* Motivational banner */
        .jam-motivational-banner {
          margin-top: 1.5rem;
          background: linear-gradient(135deg, #fff8f1 0%, #fff3e8 100%);
          border-radius: 16px;
          padding: 16px 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          box-shadow: 0 2px 10px rgba(255,122,0,0.1);
        }

        .jam-banner-left {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .jam-banner-title {
          font-weight: 700;
          font-size: 0.9rem;
          color: #1a1a2e;
        }

        .jam-banner-sub {
          font-size: 0.8rem;
          color: #9ca3af;
          margin-top: 2px;
        }

        .jam-how-btn {
          display: inline-flex;
          align-items: center;
          background: white;
          border: 1.5px solid #ff7a00;
          color: #ff7a00;
          font-weight: 600;
          font-size: 0.85rem;
          border-radius: 10px;
          padding: 8px 16px;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.15s, color 0.15s;
          flex-shrink: 0;
        }
        .jam-how-btn:hover {
          background: #ff7a00;
          color: white;
        }

      `}</style>
    </Container>
  )
}

export default SpeakingPractice
