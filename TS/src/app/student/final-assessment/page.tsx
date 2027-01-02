import React, { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from 'react-router-dom'
import { Card, Button, Spinner, Alert, Modal, Badge } from "react-bootstrap"
import {
  FaCalendarAlt, FaCheckCircle, FaTrophy, FaChartBar, FaBullseye,
  FaClock, FaStopwatch, FaUser, FaPlay, FaCircle, FaCog, FaTimesCircle,
  FaGraduationCap, FaClipboardList, FaExclamationCircle, FaCheckDouble, FaChevronLeft, FaChevronRight,
  FaVolumeMute, FaExpand, FaWifi, FaSync, FaBan, FaListUl, FaPlayCircle, FaHourglassHalf,
  FaDownload, FaFileAlt, FaEnvelope, FaBookOpen,
} from 'react-icons/fa'
import eklavLogo from '@/assets/images/logo_black.png'
import { useProfile } from '@/app/student/dashboard/components/hooks/useProfile'
import StudentQuiz from "./components/StudentQuiz"
import StudentCodeChallengeComponent from "./components/codeChallenge/StudentCodeChallengeComponent"
import { useAuthContext } from "@/context/useAuthContext"
import TechnicalRound from "./components/TRRound/TechnicalRound"
import HRRound from "./HRRound/HRRound"
import StudentEnglishRound from "./components/EnglishRound/StudentEnglishRound"
import { useProctorGuard } from './helper/useProctorGuard'
import ViolationAlert from './components/ViolationAlert'

type RoundKey = "mcq" | "coding" | "tr" | "hr" | "english"

type Round = {
  roundType: RoundKey
  status: "upcoming" | "active" | "completed"
  pickCount: number
  timeSeconds: number
  passPercentage?: number
  pointsPerQuestion?: number
  enabled?: boolean
  startDateTime?: string
  endDateTime?: string
  // Combined exams: the window is open but an earlier part isn't submitted yet
  locked?: boolean
}

type Assessment = {
  _id: string
  title: string
  isFree?: boolean
  description?: string
  activeRound: RoundKey | null
  createdAt: string
  published?: boolean
  rounds?: Round[]
  // separate: each round on its own date · combined: Part A, B, C in one sitting
  format?: "separate" | "combined"
}

const PART_LETTERS = "ABCDE"

// Animated result illustration shown beside the exam's part boxes once every part has a result:
// a bouncing trophy with confetti for a pass, an encouraging "keep aiming" target for a fail.
const CONFETTI = [
  { x: 30, c: '#f97316', d: 0 }, { x: 52, c: '#22c55e', d: .5 }, { x: 74, c: '#3b82f6', d: 1.1 },
  { x: 128, c: '#eab308', d: .3 }, { x: 150, c: '#ec4899', d: .9 }, { x: 170, c: '#8b5cf6', d: 1.4 },
  { x: 40, c: '#eab308', d: 1.7 }, { x: 160, c: '#22c55e', d: 2.0 },
]
function ExamVerdictArt({ passed }: { passed: boolean }) {
  return (
    <div className={'fa-verdict ' + (passed ? 'pass' : 'fail')} role="img" aria-label={passed ? 'Exam passed' : 'Exam not passed'}>
      {passed ? (
        <svg viewBox="0 0 200 150" className="fa-verdict-art">
          <circle cx="100" cy="72" r="50" className="fa-vd-glow" />
          {CONFETTI.map((p, i) => (
            <rect key={i} x={p.x} y="-10" width="6" height="10" rx="1.5" fill={p.c} className="fa-vd-confetti" style={{ animationDelay: `${p.d}s` }} />
          ))}
          <ellipse cx="100" cy="138" rx="34" ry="5" className="fa-vd-shadow" />
          <g className="fa-vd-trophy">
            <path d="M74 46 h-14 a14 14 0 0 0 14 22" className="fa-vd-handle" />
            <path d="M126 46 h14 a14 14 0 0 1 -14 22" className="fa-vd-handle" />
            <path d="M74 38 h52 v22 a26 26 0 0 1 -52 0z" className="fa-vd-cup" />
            <path d="M84 44 v14 a16 16 0 0 0 6 12" className="fa-vd-shine" />
            <rect x="94" y="84" width="12" height="16" className="fa-vd-cup" />
            <rect x="80" y="100" width="40" height="10" rx="3" className="fa-vd-base" />
            <rect x="74" y="110" width="52" height="10" rx="3" className="fa-vd-cup" />
            <path d="M100 48 l3.5 7 l7.5 1 l-5.5 5 l1.4 7.6 l-6.9 -3.7 l-6.9 3.7 l1.4 -7.6 l-5.5 -5 l7.5 -1z" className="fa-vd-star" />
          </g>
        </svg>
      ) : (
        <svg viewBox="0 0 200 150" className="fa-verdict-art">
          <ellipse cx="100" cy="138" rx="40" ry="5" className="fa-vd-shadow" />
          <g className="fa-vd-target">
            <circle cx="100" cy="74" r="44" className="fa-vd-ring r1" />
            <circle cx="100" cy="74" r="31" className="fa-vd-ring r2" />
            <circle cx="100" cy="74" r="18" className="fa-vd-ring r1" />
            <circle cx="100" cy="74" r="7" className="fa-vd-ring r3" />
          </g>
          <g className="fa-vd-arrow">
            <line x1="150" y1="34" x2="112" y2="66" className="fa-vd-shaft" />
            <path d="M112 66 l2 -10 l6 6z" className="fa-vd-tip" />
            <path d="M150 34 l8 -2 l-4 8z M146 38 l8 -2 l-4 8z" className="fa-vd-feather" />
          </g>
          <path d="M40 40 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z" className="fa-vd-spark" />
          <path d="M162 104 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2z" className="fa-vd-spark s2" />
        </svg>
      )}
      <div className="fa-verdict-title">{passed ? 'Well done!' : 'Keep going!'}</div>
      <div className="fa-verdict-sub">{passed ? 'You passed this exam' : 'Not passed this time — you’ll get there'}</div>
    </div>
  )
}
// One-sitting exams are submitted as a whole. When a submit was cut off (reload, closed tab),
// opening the exam finishes it; this remembers the last automatic try so a failing part
// can't put the page into a reload loop.
const FINISH_SUBMIT_KEY = "fa-finish-submit"
const FINISH_RETRY_MS = 2 * 60 * 1000
// Tab-switch / full-screen-exit warnings and the auto-submit after 3 of them.
// The exam runs in full screen; leaving it (Esc, minimise, Alt+Tab, another tab or window) is a violation.
const PROCTOR_WARNINGS_ENABLED = true

type RoundResult = {
  roundType: string
  score: number
  total: number
  percentage: number
  passed: boolean
  startedAt?: string
  completedAt?: string
}

type StudentResult = {
  approved: boolean
  status: string
  totalScore: number
  percentage: number
  approvalStatus: string
  comments?: string | null
  roundResults: RoundResult[]
}

// ✅ SVG ICON COMPONENTS
const AssessmentIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 4H20V20H4V4Z" stroke="#ff6b35" strokeWidth="1.5" fill="none" />
    <path d="M8 7H16M8 11H14M8 15H12" stroke="#ff6b35" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M17 17L19 19" stroke="#ff6b35" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

const MCQIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="9" stroke="#ff6b35" strokeWidth="1.5" fill="none" />
    <path d="M9 12L11 14L15 10" stroke="#ff6b35" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

const CodingIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="4" width="18" height="16" rx="2" stroke="#ff6b35" strokeWidth="1.5" fill="none" />
    <path d="M8 10L6 12L8 14M16 10L18 12L16 14M12 9L10 15" stroke="#ff6b35" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

const TechnicalIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="#ff6b35" strokeWidth="1.5" fill="none" />
    <path d="M2 17L12 22L22 17M2 12L12 17L22 12" stroke="#ff6b35" strokeWidth="1.5" fill="none" />
  </svg>
)

const HRIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="8" r="4" stroke="#ff6b35" strokeWidth="1.5" fill="none" />
    <path d="M5 20V19C5 14.5 8 12 12 12C16 12 19 14.5 19 19V20" stroke="#ff6b35" strokeWidth="1.5" fill="none" />
  </svg>
)

const EnglishIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="4" width="18" height="16" rx="2" stroke="#ff6b35" strokeWidth="1.5" fill="none" />
    <path d="M7 9H17M7 12H14M7 15H11" stroke="#ff6b35" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

const ClockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <path d="M12 6V12L16 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

const QuestionIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <path d="M9 9C9 7.5 10 6 12 6C14 6 15 7.5 15 9C15 10.5 14 11 12 12V13M12 17H12.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

const InfoIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <path d="M12 8V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M12 16H12.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

const TargetIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
  </svg>
)

const CalendarIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="6" width="18" height="15" rx="2" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <path d="M8 3V6M16 3V6M3 10H21" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const LockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="11" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <path d="M8 11V7C8 4.5 10 3 12 3C14 3 16 4.5 16 7V11" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const UnlockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="11" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <path d="M8 11V7C8 5 9 4 12 4C14 4 15 5 16 7" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

// Helper functions
function getRoundIcon(type: string) {
  switch (type) {
    case 'mcq':     return <MCQIcon />
    case 'coding':  return <CodingIcon />
    case 'tr':      return <TechnicalIcon />
    case 'hr':      return <HRIcon />
    case 'english': return <EnglishIcon />
    default:        return <AssessmentIcon />
  }
}

export default function StudentAssessmentController() {
  const { user } = useAuthContext()
  // Student's profile (name shown on the report — the same source as the sidebar)
  const { profile: studentProfile } = useProfile()
  const token = user?.token
  const API_BASE = import.meta.env.VITE_API_BASE_URL
  const isPending = (user?.status || '').trim().toLowerCase() === 'pending'

  const [loading, setLoading] = useState(true)
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [listLoaded, setListLoaded] = useState(false)
  // Exam from a shared link (?exam=<id>): opened once the list has loaded
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedExamId = searchParams.get('exam')
  const [linkNotice, setLinkNotice] = useState('')
  const [studentProgressMap, setStudentProgressMap] = useState<Record<string, { completedRounds: string[]; status: string }>>({})
  const [selectedAssessment, setSelectedAssessment] = useState<any>(null)
  const [rounds, setRounds] = useState<Round[]>([])
  const [activeRound, setActiveRound] = useState<RoundKey | null>(null)
  const [completedRounds, setCompletedRounds] = useState<string[]>([])
  const [examStatus, setExamStatus] = useState<string>("")

  const [isRunning, setIsRunning] = useState(false)
  const [roundConfig, setRoundConfig] = useState<any>(null)
  const [showAssessmentModal, setShowAssessmentModal] = useState(false)
  const [showStartScreen, setShowStartScreen] = useState(false)
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [startingRound, setStartingRound] = useState<string | null>(null)
  // One sitting: the part the student asked to move to (confirmation open)
  const [switchTo, setSwitchTo] = useState<Round | null>(null)
  const [switching, setSwitching] = useState(false)
  // One sitting: which questions of each part are answered (reported by the part while it is
  // open, kept in this browser), so every part's question boxes stay up to date in both parts
  const partProgressKey = selectedAssessment?._id ? `exam_part_progress_${user?.id}_${selectedAssessment._id}` : ''
  const [partProgress, setPartProgress] = useState<Record<string, boolean[]>>({})
  useEffect(() => {
    if (!partProgressKey) { setPartProgress({}); return }
    try { setPartProgress(JSON.parse(localStorage.getItem(partProgressKey) || '{}') || {}) } catch { setPartProgress({}) }
  }, [partProgressKey])
  const reportPartProgress = useCallback((roundType: string, done: boolean[]) => {
    setPartProgress(prev => {
      const old = prev[roundType]
      if (old && old.length === done.length && old.every((v, i) => v === done[i])) return prev
      const next = { ...prev, [roundType]: done }
      try { if (partProgressKey) localStorage.setItem(partProgressKey, JSON.stringify(next)) } catch { }
      return next
    })
  }, [partProgressKey])
  const [showViolationAlert, setShowViolationAlert] = useState(false)
  const [studentResult, setStudentResult] = useState<StudentResult | null>(null)

  // Portal list state
  const [tick, setTick] = useState(0)
  const [activeFilter, setActiveFilter] = useState('all')
  // Newest exam first by default
  const [sortBy, setSortBy] = useState<'latest' | 'oldest'>('latest')
  const [calendarMonth, setCalendarMonth] = useState(new Date())
  const [resultsMap, setResultsMap] = useState<Record<string, StudentResult | null>>({})
  const [reportAssessment, setReportAssessment] = useState<Assessment | null>(null)
  const [reportTab, setReportTab] = useState('overview')
  const [showFullCalendar, setShowFullCalendar] = useState(false)
  const [fullCalMonth, setFullCalMonth] = useState(new Date())
  const [fullCalView, setFullCalView] = useState<'month' | 'list'>('month')
  const [fcFilterStatus, setFcFilterStatus] = useState('all')
  const [fcFilterType, setFcFilterType] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const PAGE_SIZE = 5
  const [featuredAsmId, setFeaturedAsmId] = useState<string | null>(null)

  // Full access (status === 'approved') OR a standalone "finalAssessment"
  // module purchase unlocks starting/submitting a round — no free trial,
  // fully locked otherwise. Server-enforced in POST /api/assessment/start/:examId
  // and POST /api/assessment/complete-round.
  type ModulePlan = '6months' | '12months'
  const [moduleInfo, setModuleInfo] = useState<{ fullAccess: boolean; active: boolean; plans: Record<ModulePlan, number>; label: string; endDate?: string | null } | null>(null)
  const [buyingPlan, setBuyingPlan] = useState<ModulePlan | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<ModulePlan>('12months')
  const [buyError, setBuyError] = useState<string | null>(null)

  const fetchModuleAccess = useCallback(() => {
    if (!token) return
    fetch(`${API_BASE}/api/student/module-access`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        if (!data.success) return
        const mod = data.modules?.finalAssessment
        setModuleInfo({
          fullAccess: !!data.fullAccess,
          active: !!mod?.active,
          plans: { '6months': mod?.plans?.['6months'] ?? 19900, '12months': mod?.plans?.['12months'] ?? 34900 },
          label: mod?.label ?? 'Final Assessment',
          endDate: mod?.endDate ?? null,
        })
      })
      .catch(() => {})
  }, [token, API_BASE])
  useEffect(fetchModuleAccess, [fetchModuleAccess])

  const hasAccess = moduleInfo ? (moduleInfo.fullAccess || moduleInfo.active) : user?.status?.toLowerCase() === 'approved'
  // An exam the admin marked free can be taken without buying Final Assessment (server-checked too)
  const canTakeSelected = hasAccess || !!selectedAssessment?.isFree
  // Public (free) exams are open to everyone — even profiles still awaiting approval.
  const pendingForSelected = isPending && !selectedAssessment?.isFree
  const modulePurchased = !!moduleInfo?.active && !moduleInfo?.fullAccess

  const buyModule = (plan: ModulePlan) => {
    if (!token || buyingPlan) return
    setBuyingPlan(plan)
    setBuyError(null)
    fetch(`${API_BASE}/api/student/module-access/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ moduleKey: 'finalAssessment', plan }),
    })
      .then(r => r.json())
      .then(order => {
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
              const verifyRes = await fetch(`${API_BASE}/api/student/module-access/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ ...response, moduleKey: 'finalAssessment', plan }),
              })
              const verifyData = await verifyRes.json()
              if (!verifyData.success) throw new Error(verifyData.message || 'Payment verification failed')
              fetchModuleAccess()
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
      .catch(e => { setBuyError(e.message || 'Failed to start payment'); setBuyingPlan(null) })
  }

  // Reads the same --dash-* CSS vars StudentLayout sets for dark mode
  // (light-mode values as fallback), so this page re-themes with the portal.
  const PAGE_BG     = 'var(--dash-page-bg, #f1f5f9)'
  const CARD_BG     = 'var(--dash-card-bg, #ffffff)'
  const PAGE_BORDER = 'var(--dash-border, #e2e8f0)'
  const PAGE_TEXT   = 'var(--dash-text, #0f172a)'
  const PAGE_GRAY   = 'var(--dash-gray, #64748b)'

  const submitRef = useRef<() => void>(() => {})
  const mcqForceSubmitRef = useRef<() => void>(() => {})
  const violationPendingRef = useRef(false)
  // One-sitting exams are submitted as a whole: the current part, then every other part
  // (each part is opened behind the "Submitting your exam" screen and submits its saved draft)
  const codingForceSubmitRef = useRef<() => void>(() => {})
  const mcqExamSubmitRef = useRef<() => void>(() => {})
  const codingExamSubmitRef = useRef<() => void>(() => {})
  const examSubmittingRef = useRef(false)
  const combinedRef = useRef(false)
  const [examSubmitting, setExamSubmitting] = useState(false)
  const [confirmExamSubmit, setConfirmExamSubmit] = useState(false)
  const [autoSubmitPart, setAutoSubmitPart] = useState<string | null>(null)
  // One-sitting exams run on one clock (epoch ms): the parts' times added up, from the first start.
  // Set by the server; worked out here only if the server didn't send one.
  const [examDeadline, setExamDeadline] = useState<number | null>(null)
  const examDeadlineRef = useRef<number | null>(null)
  // Drives a full-screen "Submitting..." overlay from the moment max
  // violations is reached until the page reloads with fresh data — covers
  // both the 3s countdown and the actual submit request, so there's no
  // jarring instant cut to the assessment list.
  const [autoSubmitting, setAutoSubmitting] = useState(false)
  const onViolationCb = useCallback(() => setShowViolationAlert(true), [])
  const onMaxReachedCb = useCallback(() => {
    violationPendingRef.current = true
    if (combinedRef.current) { examSubmittingRef.current = true; setExamSubmitting(true) }
    setAutoSubmitting(true)
    setTimeout(() => submitRef.current(), 3000)
  }, [])

  const proctor = useProctorGuard(
    {
      maxViolations: 3,
      // Off: no warning pop-up and no auto-submit (the exam still opens in full screen)
      enabled: isRunning && PROCTOR_WARNINGS_ENABLED,
      captureFullscreenExit: true,
      autoReenterFullscreen: true,
      preventEscFullscreen: true,
    },
    { onViolation: onViolationCb, onMaxReached: onMaxReachedCb }
  )

  // Fetch assessments — list + full detail for each (for round data)
  useEffect(() => {
    const fetchAssessments = async () => {
      try {
        const [assessRes, progressRes] = await Promise.all([
          fetch(`${API_BASE}/api/assessment/admin/exams`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_BASE}/api/assessment/my-progress`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ])

        const data = await assessRes.json()
        const progressData = await progressRes.json()

        let localProgressMap: Record<string, { completedRounds: string[]; status: string }> = {}
        if (progressData.success && Array.isArray(progressData.data)) {
          progressData.data.forEach((p: any) => { localProgressMap[p.examId] = p })
          setStudentProgressMap(localProgressMap)
        }

        if (!data.success) {
          console.error("Failed to fetch assessments")
          return
        }

        const basicList: Assessment[] = data.exams || []
        setAssessments(basicList)

        // Fetch full detail for each exam in parallel to get rounds with dates
        const detailed = await Promise.all(
          basicList.map(async (exam) => {
            try {
              const dr = await fetch(`${API_BASE}/api/assessment/admin/exam/${exam._id}`, {
                headers: { Authorization: `Bearer ${token}` },
              })
              const dd = await dr.json()
              if (dd.success && dd.exam) {
                const now = new Date()
                const rounds: Round[] = (dd.exam.rounds || []).map((r: any) => {
                  const start = new Date(r.startDateTime)
                  const end = new Date(r.endDateTime)
                  let status: Round["status"] = "upcoming"
                  if (now >= start && now <= end) status = "active"
                  else if (now > end) status = "completed"
                  return { ...r, status }
                })
                return { ...exam, ...dd.exam, rounds, published: dd.exam.published }
              }
            } catch { }
            return exam
          })
        )

        setAssessments(detailed)
        setListLoaded(true)

        // Fetch results for assessments with any completed rounds or fully completed
        const completedIds = detailed.filter(a => {
          const p = localProgressMap[a._id]
          return p?.status === 'completed' || (p?.completedRounds?.length ?? 0) > 0
        }).map(a => a._id)
        const resultEntries = await Promise.allSettled(
          completedIds.map(async (id) => {
            const r = await fetch(`${API_BASE}/api/assessment/result/${id}`, { headers: { Authorization: `Bearer ${token}` } })
            const d = await r.json()
            return [id, d.success ? d : null] as [string, StudentResult | null]
          })
        )
        const rm: Record<string, StudentResult | null> = {}
        resultEntries.forEach(r => { if (r.status === 'fulfilled') rm[r.value[0]] = r.value[1] })
        setResultsMap(rm)

        // Auto-select featured assessment: live first, then most recent
        const now = new Date()
        const liveAsm = detailed.find(a => (a.rounds ?? []).some((r: any) => {
          const s = r.startDateTime ? new Date(r.startDateTime) : null
          const e = r.endDateTime ? new Date(r.endDateTime) : null
          return s && e && now >= s && now <= e
        }))
        const fallback = [...detailed].sort((a, b) => {
          const ta = a.rounds?.[0]?.startDateTime ? new Date(a.rounds[0].startDateTime).getTime() : 0
          const tb = b.rounds?.[0]?.startDateTime ? new Date(b.rounds[0].startDateTime).getTime() : 0
          return tb - ta
        })[0]
        setFeaturedAsmId(prev => prev ?? (liveAsm ?? fallback)?._id ?? null)

      } catch (err) {
        console.error("Fetch assessments error", err)
      } finally {
        setLoading(false)
      }
    }

    if (token) fetchAssessments()
  }, [token])

  // Fetch exam details
  const handleSelectAssessment = async (assessment: Assessment) => {
    setSelectedAssessment(assessment)
    setShowStartScreen(true)
    setAgreedToTerms(false)
    setShowAssessmentModal(true)
    setModalLoading(true)

    try {
      const res = await fetch(`${API_BASE}/api/assessment/current-exam`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      const data = await res.json()

      if (data.success && data.examId === assessment._id) {
        const examDescription = data.description || data.exam?.description || assessment.description || ""

        setSelectedAssessment((prev: any) => ({
          ...prev,
          description: prev?.description || examDescription,
        }))
        setRounds(data.rounds || [])
        setActiveRound(data.activeRound)
        setCompletedRounds(data.completedRounds || [])
        setExamStatus(data.status)
      } else {
        const examRes = await fetch(`${API_BASE}/api/assessment/admin/exam/${assessment._id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const examData = await examRes.json()

        if (examData.success && examData.exam) {
          const now = new Date()
          const formattedRounds = examData.exam.rounds.map((r: any) => {
            const startDate = new Date(r.startDateTime)
            const endDate = new Date(r.endDateTime)
            let status: "upcoming" | "active" | "completed" = "upcoming"

            if (now >= startDate && now <= endDate) {
              status = "active"
            } else if (now > endDate) {
              status = "completed"
            }

            return {
              roundType: r.roundType,
              status: status,
              pickCount: r.pickCount,
              timeSeconds: r.timeSeconds,
              passPercentage: r.passPercentage,
              startDateTime: r.startDateTime,
              endDateTime: r.endDateTime
            }
          })
          const now2 = new Date()
          const allEnded = formattedRounds.every((r: any) => r.endDateTime && new Date(r.endDateTime) < now2)
          const anyActive = formattedRounds.some((r: any) => r.status === "active")
          const computedStatus = allEnded ? "completed" : anyActive ? "active" : "upcoming"

          setSelectedAssessment(examData.exam)
          setRounds(formattedRounds)
          // Use cached progress map to restore completedRounds when current-exam doesn't match
          const cached = studentProgressMap[assessment._id]
          setCompletedRounds(cached?.completedRounds || [])
          setExamStatus(cached?.status === 'completed' ? 'completed' : computedStatus)
        }
      }

      // Fetch student result (scores + admin comments)
      try {
        const resultRes = await fetch(`${API_BASE}/api/assessment/result/${assessment._id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const resultData = await resultRes.json()
        if (resultData.success) {
          setStudentResult(resultData)
          setResultsMap(prev => ({ ...prev, [assessment._id]: resultData }))
          // Sync completedRounds from result if not already set from current-exam
          if (resultData.completedRounds?.length > 0) {
            setCompletedRounds((prev) => prev.length > 0 ? prev : resultData.completedRounds)
          }
        } else {
          setStudentResult(null)
        }
      } catch {
        setStudentResult(null)
      }

    } catch (err) {
      console.error("Fetch exam details error", err)
    } finally {
      setModalLoading(false)
    }
  }

  useEffect(() => {
    if (loading || !linkedExamId) return
    if (!listLoaded) {
      setLinkNotice('We couldn’t load your exams, so the exam from your link could not be opened. Check your internet connection and refresh the page.')
      return
    }
    const linked = assessments.find(a => a._id === linkedExamId)
    if (linked) {
      setLinkNotice('')
      setFeaturedAsmId(linked._id)
      handleSelectAssessment(linked)
    } else {
      setLinkNotice('The exam from your link is not available for your account. It may be for another branch, batch or college, or it is not open to students yet. Please check with your college.')
    }
    // the link has done its job: a refresh shows the normal page
    setSearchParams(prev => { prev.delete('exam'); return prev }, { replace: true })
  }, [loading, listLoaded, linkedExamId])

  const handleCloseModal = () => {
    setShowAssessmentModal(false)
    setTimeout(() => {
      setSelectedAssessment(null)
      setRounds([])
      setActiveRound(null)
      setCompletedRounds([])
      setExamStatus("")
      setStartingRound(null)
      setStudentResult(null)
    }, 300)
  }

  const applyExamDeadline = (fromServer?: string | null) => {
    if (selectedAssessment?.format !== "combined" || rounds.length < 2) {
      examDeadlineRef.current = null
      setExamDeadline(null)
      return
    }
    const key = `exam_deadline_${user?.id}_${selectedAssessment._id}`
    let deadline = fromServer ? new Date(fromServer).getTime() : 0
    if (!deadline) {
      try { deadline = Number(localStorage.getItem(key)) || 0 } catch { }
    }
    if (!deadline) {
      const total = rounds.reduce((s, r) => s + (r.timeSeconds || 0), 0)
      const closes = Math.max(0, ...rounds.map(r => (r.endDateTime ? new Date(r.endDateTime).getTime() : 0)))
      deadline = Date.now() + total * 1000
      if (closes > 0) deadline = Math.min(deadline, closes)
    }
    try { localStorage.setItem(key, String(deadline)) } catch { }
    examDeadlineRef.current = deadline
    setExamDeadline(deadline)
  }

  const handleStartRound = async (round: Round): Promise<boolean> => {
    if (pendingForSelected) {
      alert('Your profile is awaiting admin approval. Assessments unlock once you are enrolled.')
      return false
    }
    if (!canTakeSelected) {
      alert('Unlock Final Assessment, or subscribe to a full plan, to start.')
      return false
    }
    setStartingRound(round.roundType)
    try {
      const startRes = await fetch(`${API_BASE}/api/assessment/start/${selectedAssessment._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ roundType: round.roundType }),
      })

      const startData = await startRes.json()

      if (!startData.success) {
        alert(startData.message || "Cannot start this round")
        setStartingRound(null)
        return false
      }

      applyExamDeadline(startData.examDeadline)
      setRoundConfig({
        questionCount: round.pickCount,
        duration: round.timeSeconds,
        type: round.roundType,
        passPercentage: round.passPercentage
      })

      setActiveRound(round.roundType)
      setIsRunning(true)
      await proctor.enterFullscreen()
      proctor.arm()

      // 🔥 Delay closing modal (IMPORTANT FIX)
      setTimeout(() => {
        setShowAssessmentModal(false)
      }, 100)

      setStartingRound(null)
      return true
    } catch (err) {
      console.error("Start round error", err)
      alert("Failed to start round")
      setStartingRound(null)
      return false
    }
  }

  const handleRoundSubmit = async () => {
    proctor.disarm()
    proctor.reset()
    const wasViolation = violationPendingRef.current
    violationPendingRef.current = false
    try {
      const submitRes = await fetch(`${API_BASE}/api/assessment/complete-round`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          examId: selectedAssessment._id,
          roundType: roundConfig?.type,
          violationAutoSubmit: wasViolation,
        }),
      })

      const submitData = await submitRes.json()

      if (!submitData.success) {
        console.error("Submit failed", submitData.message)
      }

      // Immediately mark this round as completed in local state
      // so the UI is correct even if current-exam refresh fails
      const submittedRound = roundConfig?.type
      if (submittedRound) {
        setCompletedRounds(prev =>
          prev.includes(submittedRound) ? prev : [...prev, submittedRound]
        )
      }

      const refreshRes = await fetch(`${API_BASE}/api/assessment/current-exam`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      const refreshData = await refreshRes.json()

      if (refreshData.success && refreshData.examId === selectedAssessment._id) {
        setRounds(refreshData.rounds || [])
        setActiveRound(refreshData.activeRound)
        setCompletedRounds(refreshData.completedRounds || [])
        setExamStatus(refreshData.status)
      }

    } catch (err) {
      console.error("Submit error", err)
    }

    // Every round submission reloads the whole page instead of relying on
    // the modal/state transition below — the Assessment Portal's list/card
    // data (and the "Round Details & Summary" / "Round Flow" panels) come
    // from a separate fetch on mount that this function's state updates
    // don't reach, so without a reload they kept showing stale status
    // until the student manually refreshed the browser.
    // One-sitting exam: a submitted part means the whole exam is submitted — however it was
    // triggered (Submit button, exam clock, violations), every other part is submitted too
    const submitted = roundConfig?.type
    const isCombinedExam = selectedAssessment?.format === "combined"
    const doneNow = new Set([...completedRounds, ...(submitted ? [submitted] : [])])
    const nextPart = isCombinedExam ? rounds.find(r => !doneNow.has(r.roundType)) : undefined

    if (isCombinedExam) {
      if (nextPart) {
        // Open the next unsubmitted part behind the "Submitting your exam" screen; it submits its saved draft
        examSubmittingRef.current = true
        setExamSubmitting(true)
        setRoundConfig({ questionCount: nextPart.pickCount, duration: nextPart.timeSeconds, type: nextPart.roundType, passPercentage: nextPart.passPercentage })
        setActiveRound(nextPart.roundType)
        setAutoSubmitPart(nextPart.roundType)
        return
      }
      examSubmittingRef.current = false
      try { sessionStorage.removeItem(`${FINISH_SUBMIT_KEY}_${selectedAssessment._id}`) } catch { }
      try { localStorage.removeItem(`exam_deadline_${user?.id}_${selectedAssessment._id}`) } catch { }
      window.location.reload()
      return
    }

    if (examStatus === "completed") {
      alert("🎉 Congratulations! You have successfully completed all rounds! 🎉")
    }
    window.location.reload()
  }

  submitRef.current = (roundConfig?.type === 'mcq')
    ? () => mcqForceSubmitRef.current()
    : roundConfig?.type === 'coding'
      ? () => codingForceSubmitRef.current()
      : handleRoundSubmit
  combinedRef.current = selectedAssessment?.format === "combined"

  // "Submit exam" (one-sitting exams): confirm once, then submit every part
  const requestExamSubmit = () => setConfirmExamSubmit(true)
  const confirmWholeExamSubmit = () => {
    setConfirmExamSubmit(false)
    examSubmittingRef.current = true
    setExamSubmitting(true)
    if (roundConfig?.type === 'mcq') mcqExamSubmitRef.current()
    else if (roundConfig?.type === 'coding') codingExamSubmitRef.current()
    else handleRoundSubmit()
  }
  const examSubmitFailed = () => {
    examSubmittingRef.current = false
    setExamSubmitting(false)
    setAutoSubmitPart(null)
  }
  // English round: forceSubmitRef is passed directly to StudentEnglishRound via prop,
  // so submitRef already points to handleRoundSubmit as fallback

  // ── Round label (must be before useMemo that references it) ────────────────
  // One-sitting exams show their rounds as "Part A · Aptitude Round"
  const getRoundLabel = (type: string) => {
    const base = getBaseRoundLabel(type)
    if (selectedAssessment?.format !== "combined") return base
    const i = (selectedAssessment.rounds ?? []).findIndex((r: any) => r.roundType === type)
    return i >= 0 ? `Part ${PART_LETTERS[i]} · ${base}` : base
  }
  const getBaseRoundLabel = (type: string) => {
    const labels: Record<string, string> = { mcq: "Aptitude Round", coding: "Coding Round", tr: "Technical Round", hr: "HR Round", english: "English Round" }
    return labels[type] || type.toUpperCase()
  }

  // ── Refresh result when report view opens (picks up latest admin comments) ──
  useEffect(() => {
    if (!reportAssessment || !token) return
    const id = reportAssessment._id
    fetch(`${API_BASE}/api/assessment/result/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => { if (d.success) setResultsMap(prev => ({ ...prev, [id]: d })) })
      .catch(() => {})
  }, [reportAssessment])

  // ── Tick every second for live timers ──────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000)
    return () => clearInterval(id)
  }, [])

  // ── Report access: only once the institute has approved the result ─────────
  const isReportReady = (examId?: string) => {
    const r: any = examId ? resultsMap[examId] : null
    return !!r && (r.approved === true || r.approvalStatus === 'approved')
  }
  const openReport = (asm: any) => {
    if (!asm || !isReportReady(asm._id)) return
    setReportAssessment(asm)
    setReportTab('overview')
  }
  // The report replaces the list in the same page, which kept the list's scroll position —
  // open it at the top instead (the window and whichever layout container scrolls)
  const reportOpenId = reportAssessment?._id
  useEffect(() => {
    if (!reportOpenId) return
    const toTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      let el: HTMLElement | null = document.querySelector('.srp-sheet')
      while (el) {
        if (el.scrollTop > 0) el.scrollTop = 0
        el = el.parentElement
      }
      document.scrollingElement && (document.scrollingElement.scrollTop = 0)
    }
    toTop()
    const raf = requestAnimationFrame(toTop)
    return () => cancelAnimationFrame(raf)
  }, [reportOpenId])
  // Shown instead of "View Report" while the result is still being reviewed
  const UnderReviewBadge = ({ compact = false }: { compact?: boolean }) => (
    <span className={'fa-review-lock' + (compact ? ' compact' : '')} title="Your result is being reviewed — the report opens once it's approved">
      <FaHourglassHalf style={{ fontSize: 11 }} /> Under review
    </span>
  )

  // ── Portal helper functions ─────────────────────────────────────────────────
  const LOGO_COLORS = ['#f97316','#fb923c','#ea580c','#ff7a2f','#f87171','#fbbf24','#e8671a','#ff6b35']
  const getLogoColor = (title: string) => {
    let h = 0; for (let i = 0; i < title.length; i++) h = h * 31 + title.charCodeAt(i)
    return LOGO_COLORS[Math.abs(h) % LOGO_COLORS.length]
  }
  const getInitials = (title: string) => {
    const w = title.trim().split(/\s+/)
    return w.length >= 2 ? (w[0][0] + w[1][0]).toUpperCase() : title.slice(0, 2).toUpperCase()
  }
  const getCountdown = (dateStr?: string) => {
    if (!dateStr) return null
    const diff = new Date(dateStr).getTime() - Date.now()
    if (diff <= 0) return null
    return {
      days: Math.floor(diff / 86400000),
      hrs:  Math.floor((diff % 86400000) / 3600000),
      mins: Math.floor((diff % 3600000) / 60000),
      secs: Math.floor((diff % 60000) / 1000),
    }
  }
  const getAsmStatus = (assessment: Assessment) => {
    const progress = studentProgressMap[assessment._id]
    if (progress?.status === 'completed') return 'completed'
    const rounds = assessment.rounds ?? []
    const now = new Date()
    if (rounds.some(r => {
      const s = r.startDateTime ? new Date(r.startDateTime) : null
      const e = r.endDateTime   ? new Date(r.endDateTime)   : null
      return s && e && now >= s && now <= e
    })) return 'live'
    const firstStart = rounds[0]?.startDateTime
    if (firstStart && new Date(firstStart) > now) return 'upcoming'
    return 'past'
  }

  // ── Portal computed values ──────────────────────────────────────────────────
  const stats = React.useMemo(() => {
    let upcoming = 0, completed = 0
    assessments.forEach(a => {
      const s = getAsmStatus(a)
      if (s === 'upcoming' || s === 'live') upcoming++
      if (s === 'completed') completed++
    })
    const results = Object.values(resultsMap).filter(Boolean) as StudentResult[]
    const passed = results.filter(r => r.status === 'passed').length
    const avgScore = results.length > 0 ? Math.round(results.reduce((s, r) => s + r.percentage, 0) / results.length) : 0
    return { upcoming, completed, passed, certificates: passed, avgScore, placementReady: Math.min(100, passed * 25 + completed * 10) }
  }, [assessments, studentProgressMap, resultsMap])

  const filteredAssessments = React.useMemo(() => {
    const now = new Date()
    const today    = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const tomorrow = new Date(today.getTime() + 86400000)
    const nextWeek = new Date(today.getTime() + 7 * 86400000)
    let list = assessments.filter(a => {
      const st = getAsmStatus(a)
      if (activeFilter === 'upcoming') return st === 'upcoming'
      if (activeFilter === 'live')     return st === 'live'
      if (activeFilter === 'completed') return st === 'completed'
      if (activeFilter === 'today') return (a.rounds ?? []).some(r => { const d = r.startDateTime ? new Date(r.startDateTime) : null; return d && d >= today && d < tomorrow })
      if (activeFilter === 'tomorrow') return (a.rounds ?? []).some(r => { const d = r.startDateTime ? new Date(r.startDateTime) : null; return d && d >= tomorrow && d < new Date(tomorrow.getTime() + 86400000) })
      if (activeFilter === 'thisweek') return (a.rounds ?? []).some(r => { const d = r.startDateTime ? new Date(r.startDateTime) : null; return d && d >= today && d <= nextWeek })
      return true
    })
    // An exam's date: its latest round's start (else when it was created); ties → newer exam first
    const examTime = (a: any) => {
      const starts = (a.rounds ?? []).map((r: any) => (r.startDateTime ? new Date(r.startDateTime).getTime() : 0)).filter((t: number) => t > 0)
      return starts.length ? Math.max(...starts) : (a.createdAt ? new Date(a.createdAt).getTime() : 0)
    }
    const created = (a: any) => (a.createdAt ? new Date(a.createdAt).getTime() : 0)
    list = [...list].sort((a, b) => {
      const diff = examTime(b) - examTime(a) || created(b) - created(a)
      return sortBy === 'oldest' ? -diff : diff
    })
    return list
  }, [assessments, studentProgressMap, activeFilter, sortBy])

  const calDays = React.useMemo(() => {
    const year = calendarMonth.getFullYear(), month = calendarMonth.getMonth()
    const first = new Date(year, month, 1), last = new Date(year, month + 1, 0)
    const startDay = (first.getDay() + 6) % 7
    const asmDates = new Set<number>()
    assessments.forEach(a => (a.rounds ?? []).forEach(r => {
      if (r.startDateTime) { const d = new Date(r.startDateTime); if (d.getFullYear() === year && d.getMonth() === month) asmDates.add(d.getDate()) }
    }))
    const today = new Date(); const todayDate = today.getDate(), todayMonth = today.getMonth(), todayYear = today.getFullYear()
    const cells: { day: number | null; isToday: boolean; hasAssessment: boolean }[] = []
    for (let i = 0; i < startDay; i++) cells.push({ day: null, isToday: false, hasAssessment: false })
    for (let d = 1; d <= last.getDate(); d++) cells.push({ day: d, isToday: d === todayDate && month === todayMonth && year === todayYear, hasAssessment: asmDates.has(d) })
    return cells
  }, [calendarMonth, assessments])




  const isRoundCompleted = (roundType: string) => completedRounds.includes(roundType)

  const isRoundActive = (round: Round) =>
    round.status === "active" && !isRoundCompleted(round.roundType)

  // One sitting: some parts submitted, others not — the exam submit was cut off. Parts are never
  // submitted on their own, so the remaining ones still have to be submitted.
  const submitInterrupted = selectedAssessment?.format === "combined" && rounds.length > 1 &&
    completedRounds.length > 0 && rounds.some(r => !isRoundCompleted(r.roundType))
  const [finishingSubmit, setFinishingSubmit] = useState(false)

  // Submit the remaining parts: each opens behind the "Submitting your exam" screen and submits
  // its saved draft (handleRoundSubmit moves on to the next one, then reloads)
  const finishExamSubmit = async () => {
    if (!selectedAssessment || examSubmittingRef.current || finishingSubmit) return
    const next = rounds.find(r => !isRoundCompleted(r.roundType))
    if (!next) return
    setFinishingSubmit(true)
    try { sessionStorage.setItem(`${FINISH_SUBMIT_KEY}_${selectedAssessment._id}`, String(Date.now())) } catch { }
    try {
      const res = await fetch(`${API_BASE}/api/assessment/start/${selectedAssessment._id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ roundType: next.roundType }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.message || "Could not submit the exam")
      if (data.examDeadline) applyExamDeadline(data.examDeadline)
      examSubmittingRef.current = true
      setExamSubmitting(true)
      setRoundConfig({ questionCount: next.pickCount, duration: next.timeSeconds, type: next.roundType, passPercentage: next.passPercentage })
      setActiveRound(next.roundType)
      setAutoSubmitPart(next.roundType)
      setIsRunning(true)
      setShowAssessmentModal(false)
    } catch (err: any) {
      alert(err.message || "Could not submit the exam")
    } finally {
      setFinishingSubmit(false)
    }
  }

  // Opening an exam whose submit was cut off finishes it straight away (once every couple of
  // minutes at most, so a part that keeps failing can't loop; the button below retries)
  const autoFinishTriedRef = useRef<string | null>(null)
  useEffect(() => {
    if (!showAssessmentModal || modalLoading || isRunning || !submitInterrupted || !selectedAssessment) return
    if (autoFinishTriedRef.current === selectedAssessment._id) return
    autoFinishTriedRef.current = selectedAssessment._id
    let last = 0
    try { last = Number(sessionStorage.getItem(`${FINISH_SUBMIT_KEY}_${selectedAssessment._id}`)) || 0 } catch { }
    if (Date.now() - last < FINISH_RETRY_MS) return
    finishExamSubmit()
  }, [showAssessmentModal, modalLoading, isRunning, submitInterrupted, selectedAssessment])

  // Move to another unfinished part. The current part isn't submitted: its answers and time left
  // are kept (saved by the part itself) and it can be reopened from the same part steps.
  const confirmSwitchPart = async () => {
    if (!switchTo || !selectedAssessment) return
    setSwitching(true)
    try {
      const res = await fetch(`${API_BASE}/api/assessment/start/${selectedAssessment._id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ roundType: switchTo.roundType }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.message || "Could not open that part")
      if (data.examDeadline) applyExamDeadline(data.examDeadline)
      setRoundConfig({ questionCount: switchTo.pickCount, duration: switchTo.timeSeconds, type: switchTo.roundType, passPercentage: switchTo.passPercentage })
      setActiveRound(switchTo.roundType)
      setSwitchTo(null)
    } catch (err: any) {
      alert(err.message || "Could not open that part")
    } finally {
      setSwitching(false)
    }
  }
  const requestSwitchPart = (roundType: string) => {
    const target = rounds.find(r => r.roundType === roundType)
    if (target && !completedRounds.includes(roundType) && roundType !== roundConfig?.type) setSwitchTo(target)
  }

  // Part steps shown in the running exam's top bar (one-sitting exams only)
  const examParts = selectedAssessment?.format === "combined" && rounds.length > 1
    ? rounds.map((r, i) => ({
        roundType: r.roundType,
        letter: PART_LETTERS[i],
        name: getBaseRoundLabel(r.roundType).replace(/ Round$/, ''),
        count: r.pickCount || 1,
        done: partProgress[r.roundType],
        state: (completedRounds.includes(r.roundType) ? 'done' : r.roundType === roundConfig?.type ? 'current' : 'next') as 'done' | 'current' | 'next',
      }))
    : undefined

  const getRoundStatus = (round: Round) => {
    if (isRoundCompleted(round.roundType)) return { text: "Completed", color: "#28a745" }
    if (round.status === "active") return { text: "Available", color: "#ff6b35" }
    if (round.status === "completed") return { text: "Ended", color: "#dc3545" }
    return { text: "Upcoming", color: "#ffc107" }
  }

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = minutes % 60

    if (hours > 0) return `${hours}h ${remainingMinutes}m`
    return `${minutes} minutes`
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Not scheduled"
    return new Date(dateString).toLocaleString()
  }

  const formatCardDate = (dateString?: string) => {
    if (!dateString) return "—"
    return new Date(dateString).toLocaleString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true,
    })
  }

  const getRoundStatusFromDates = (round: Round): { label: string; color: string; bg: string } => {
    const now = new Date()
    const start = round.startDateTime ? new Date(round.startDateTime) : null
    const end = round.endDateTime ? new Date(round.endDateTime) : null
    if (isRoundCompleted(round.roundType)) return { label: "Completed", color: "#28a745", bg: "rgba(40,167,69,0.12)" }
    if (start && end && now >= start && now <= end) return { label: "Active", color: "#ff6b35", bg: "rgba(255,107,53,0.12)" }
    if (start && now < start) return { label: "Upcoming", color: "#ffc107", bg: "rgba(255,193,7,0.12)" }
    if (end && now > end) return { label: "Ended", color: "#dc3545", bg: "rgba(220,53,69,0.12)" }
    return { label: "Scheduled", color: "#888", bg: "rgba(136,136,136,0.12)" }
  }

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ height: "100vh", background: PAGE_BG }}>
        <Spinner animation="border" variant="secondary" />
      </div>
    )
  }

  return (
    <div style={{ background: PAGE_BG, minHeight: "100vh" }}>
      {/* ── Assessment Report View ── */}
      {!isRunning && !selectedAssessment && reportAssessment && isReportReady(reportAssessment._id) && (() => {
        const rpt = reportAssessment
        const rptResult = resultsMap[rpt._id]
        const rptProgress = studentProgressMap[rpt._id]
        const rptRounds = rpt.rounds ?? []
        const firstRound = rptRounds[0]
        const totalDuration = rptRounds.reduce((s, r) => s + (r.timeSeconds ?? 0), 0)
        const passed = rptResult?.status === 'passed'
        // One-sitting exam: parts are "Part A, Part B…"
        const rptCombined = (rpt as any).format === 'combined' && rptRounds.length > 1
        const rptResultOf = (t: string) => rptResult?.roundResults?.find((x: any) => x.roundType === t)
        const fmtDay = (d?: string) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : ''

        return (
          <div className="rpt-wrapper">
            {(() => {
              // ── Student assessment report: one printable sheet (no tabs) ──
              // The name from the student's profile (as in the sidebar), then the login details; email only as a last resort
              const p: any = studentProfile || {}
              const u: any = user || {}
              const studentName = p.fullName || p.name || u.fullName || [u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || u.name || u.email || 'Student'
              const studentEmail = p.email || user?.email || ''
              const initialsS = String(studentName).trim().split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
              const scored: any[] = rptRounds.map(r => rptResultOf(r.roundType)).filter(Boolean)
              const gotAll = scored.reduce((s, r) => s + (Number(r.score) || 0), 0)
              const outOfAll = scored.reduce((s, r) => s + (Number(r.total) || 0), 0)
              const overallPct = outOfAll > 0 ? (gotAll / outOfAll) * 100 : 0
              const partsPassed = scored.filter(r => r.passed).length
              const approval = rptResult?.approvalStatus ?? 'pending'
              const generatedOn = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
              const ring = 2 * Math.PI * 44
              // Chart rows: every part + overall — total marks vs marks scored, with the pass mark
              const chart = [
                ...rptRounds.map((r, i) => {
                  const rr: any = rptResultOf(r.roundType)
                  return {
                    key: r.roundType,
                    label: rptCombined ? `Part ${PART_LETTERS[i]}` : getBaseRoundLabel(r.roundType).replace(/ Round$/, ''),
                    name: getBaseRoundLabel(r.roundType).replace(/ Round$/, ''),
                    score: rr ? Number(rr.score) || 0 : null,
                    total: rr ? Number(rr.total) || 0 : null,
                    pct: rr ? Math.max(0, Math.min(100, Number(rr.percentage) || 0)) : 0,
                    pass: (r as any).passPercentage ?? 40,
                    passed: rr ? !!rr.passed : null,
                  }
                }),
                ...(scored.length > 1 ? [{ key: 'overall', label: 'Overall', name: 'All parts', score: gotAll, total: outOfAll, pct: overallPct, pass: null as number | null, passed: passed }] : []),
              ]
              return (
                <>
                  {/* Page header — same look as the Assessment Portal header (not printed) */}
                  <div className="ap-header srp-toolbar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <div className="ap-header-icon"><AssessmentIcon /></div>
                      <div style={{ minWidth: 0 }}>
                        <h1 className="ap-title">Assessment Report</h1>
                        <p className="ap-subtitle srp-head-sub">{rpt.title} · your result</p>
                      </div>
                    </div>
                    <div className="srp-head-actions">
                      <button type="button" className="srp-back" onClick={() => setReportAssessment(null)}>
                        <FaChevronLeft style={{ fontSize: 11 }} /> Back to Assessments
                      </button>
                      <button type="button" className="srp-print" onClick={() => window.print()} title="Download report (PDF)" aria-label="Download report as PDF">
                        <FaDownload />
                      </button>
                    </div>
                  </div>

                  <div className="srp-sheet">
                    {/* Banner — Eklav logo · exam · report title */}
                    <div className="srp-top">
                      <div className="srp-left">
                        <div className="srp-brand">
                          <img src={eklavLogo} alt="EKLAV" />
                          <span>AI-Powered Learning &amp; Placement Platform</span>
                        </div>
                        <div className="srp-divider" />
                        <div className="srp-exam">
                          <small>Exam</small>
                          <strong>{rpt.title}</strong>
                        </div>
                      </div>
                      <div className="srp-title">
                        <FaFileAlt className="srp-title-icon" />
                        <div>
                          <h1>Assessment Report</h1>
                          <p><FaCalendarAlt /> Generated on: {generatedOn}</p>
                        </div>
                      </div>
                    </div>

                    <div className="srp-body">
                      {/* Student + overall result */}
                      <div className="srp-profile">
                        <div className="srp-avatar">{initialsS || 'S'}</div>
                        <div className="srp-profile-main">
                          <h3>{studentName}</h3>
                          {studentEmail && <p><FaEnvelope /> {studentEmail}</p>}
                          <p><FaBookOpen /> {rpt.title}</p>
                        </div>
                        <div className="srp-profile-meta">
                          {firstRound?.startDateTime && <p><FaCalendarAlt /> <b>Exam date:</b> {fmtDay(firstRound.startDateTime)}</p>}
                          {totalDuration > 0 && <p><FaHourglassHalf /> <b>Duration:</b> {Math.round(totalDuration / 60)} mins</p>}
                          <p><FaListUl /> <b>Format:</b> {rptCombined ? `${rptRounds.length} parts · one sitting` : `${rptRounds.length} round${rptRounds.length === 1 ? '' : 's'}`}</p>
                        </div>
                        <div className={'srp-overall ' + (scored.length ? (passed ? 'ok' : 'bad') : 'none')}>
                          <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
                            <circle cx="52" cy="52" r="44" fill="none" stroke="#eef0f3" strokeWidth="9" />
                            <circle cx="52" cy="52" r="44" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round"
                              strokeDasharray={String(ring)} strokeDashoffset={String(ring * (1 - overallPct / 100))} transform="rotate(-90 52 52)" />
                          </svg>
                          <div className="srp-overall-in">
                            <b>{Math.round(overallPct)}%</b>
                            <span>{gotAll} / {outOfAll}</span>
                          </div>
                          <div className="srp-overall-tag">{scored.length ? (passed ? 'Passed' : 'Failed') : 'Under review'}</div>
                        </div>
                      </div>

                      {/* Key figures */}
                      <div className="srp-stats">
                        <div><span>Total score</span><b>{gotAll} <small>/ {outOfAll}</small></b></div>
                        <div><span>{rptCombined ? 'Parts passed' : 'Rounds passed'}</span><b>{partsPassed} <small>/ {rptRounds.length}</small></b></div>
                        <div><span>Overall</span><b>{overallPct.toFixed(1)}%</b></div>
                        <div><span>Result</span><b className={passed ? 'ok' : 'bad'}>{scored.length ? (passed ? 'Qualified' : 'Not qualified') : '—'}</b></div>
                        <div><span>Status</span><b style={{ textTransform: 'capitalize' }}>{approval}</b></div>
                      </div>

                      {/* Each part: score + pass percentage */}
                      <h2 className="srp-sec">{rptCombined ? 'Part-wise Score' : 'Round-wise Score'}</h2>
                      <div className="srp-parts">
                        {rptRounds.map((rnd, i) => {
                          const rr: any = rptResultOf(rnd.roundType)
                          const done = rptProgress?.completedRounds?.includes(rnd.roundType)
                          const pct = rr ? Math.max(0, Math.min(100, Number(rr.percentage) || 0)) : 0
                          const passMark = (rnd as any).passPercentage ?? 40
                          const tone = rr ? (rr.passed ? 'ok' : 'bad') : 'none'
                          return (
                            <div key={rnd.roundType} className={'srp-part ' + tone}>
                              <div className="srp-part-top">
                                <span className="srp-kicker">{rptCombined ? `Part ${PART_LETTERS[i]}` : `Round ${i + 1}`}</span>
                                <span className={'srp-chip ' + tone}>{rr ? (rr.passed ? 'Pass' : 'Fail') : done ? 'Under review' : 'Not attempted'}</span>
                              </div>
                              <div className="srp-part-name">{getBaseRoundLabel(rnd.roundType)}</div>
                              {rr ? (
                                <>
                                  <div className="srp-part-marks"><b>{rr.score}</b><span>/ {rr.total} marks</span></div>
                                  <div className="srp-track"><i style={{ width: `${pct}%` }} /><em style={{ left: `${passMark}%` }} /></div>
                                  <div className="srp-part-foot">
                                    <span><b>{pct.toFixed(1)}%</b> scored</span>
                                    <span>Pass mark <b>{passMark}%</b></span>
                                  </div>
                                  {rr.completedAt && <div className="srp-part-date">Completed on {fmtDay(rr.completedAt)}</div>}
                                </>
                              ) : (
                                <div className="srp-part-empty">{done ? 'Submitted — score pending review.' : 'This part was not attempted.'}</div>
                              )}
                            </div>
                          )
                        })}
                      </div>

                      {/* Score table: one row per part + the total */}
                      <h2 className="srp-sec">Score Table</h2>
                      <div className="srp-table-wrap">
                        <table className="srp-table">
                          <thead>
                            <tr>
                              <th>{rptCombined ? 'Part' : 'Round'}</th>
                              <th className="c">Total Marks</th>
                              <th className="c">Marks Scored</th>
                              <th className="c">Percentage</th>
                              <th className="c">Pass Mark</th>
                              <th className="c">Result</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rptRounds.map((rnd, i) => {
                              const rr: any = rptResultOf(rnd.roundType)
                              const done = rptProgress?.completedRounds?.includes(rnd.roundType)
                              const passMark = (rnd as any).passPercentage ?? 40
                              return (
                                <tr key={rnd.roundType}>
                                  <td>
                                    <b>{rptCombined ? `Part ${PART_LETTERS[i]} · ` : ''}{getBaseRoundLabel(rnd.roundType)}</b>
                                    {rr?.completedAt && <small>Completed {fmtDay(rr.completedAt)}</small>}
                                  </td>
                                  <td className="c">{rr ? rr.total : '—'}</td>
                                  <td className="c"><b>{rr ? rr.score : '—'}</b></td>
                                  <td className="c">{rr ? `${(Number(rr.percentage) || 0).toFixed(1)}%` : '—'}</td>
                                  <td className="c">{passMark}%</td>
                                  <td className="c">
                                    {rr
                                      ? <span className={'srp-chip ' + (rr.passed ? 'ok' : 'bad')}>{rr.passed ? 'Pass' : 'Fail'}</span>
                                      : <span className="srp-chip none">{done ? 'Under review' : 'Not attempted'}</span>}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                          {scored.length > 0 && (
                            <tfoot>
                              <tr>
                                <td><b>Total</b></td>
                                <td className="c"><b>{outOfAll}</b></td>
                                <td className="c"><b>{gotAll}</b></td>
                                <td className="c"><b>{overallPct.toFixed(1)}%</b></td>
                                <td className="c">—</td>
                                <td className="c"><span className={'srp-chip ' + (passed ? 'ok' : 'bad')}>{passed ? 'Qualified' : 'Not qualified'}</span></td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>

                      {/* Marks overview: total marks vs marks scored, per part */}
                      <h2 className="srp-sec">Marks Overview</h2>
                      <div className="srp-chart">
                        <div className="srp-chart-legend">
                          <span><i className="tot" /> Total marks</span>
                          <span><i className="got" /> Marks scored</span>
                          <span><i className="pm" /> Pass mark</span>
                        </div>
                        <div className="srp-chart-plot">
                          <div className="srp-chart-grid">
                            {[100, 75, 50, 25, 0].map(v => <div key={v}><span>{v}%</span></div>)}
                          </div>
                          <div className="srp-chart-groups">
                            {chart.map(c => (
                              <div key={c.key} className="srp-chart-group">
                                <div className="srp-chart-bars">
                                  <div className="srp-bar tot" style={{ height: c.total != null ? '100%' : '0%' }}>
                                    <span>{c.total ?? '—'}</span>
                                  </div>
                                  <div className={'srp-bar got ' + (c.passed == null ? 'none' : c.passed ? 'ok' : 'bad')} style={{ height: `${c.score != null ? Math.max(c.pct, 1.5) : 0}%` }}>
                                    <span>{c.score ?? '—'}</span>
                                  </div>
                                  {c.pass != null && <div className="srp-passline" style={{ bottom: `${c.pass}%` }} title={`Pass mark ${c.pass}%`} />}
                                </div>
                                <div className="srp-chart-label">
                                  <b>{c.label}</b>
                                  <span>{c.key === 'overall' ? `${c.pct.toFixed(1)}%` : c.name}{c.key !== 'overall' && c.score != null ? ` · ${c.pct.toFixed(0)}%` : ''}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Remarks from the evaluator */}
                      {rptResult?.comments && (
                        <>
                          <h2 className="srp-sec">Evaluator Remarks</h2>
                          <div className="srp-remarks">“{rptResult.comments}”</div>
                        </>
                      )}

                      {/* Signature */}
                      <div className="srp-sign">
                        <div className="srp-sign-note">
                          <b>Note</b>
                          <span>This is a system-generated report of the student's performance in “{rpt.title}”. Scores are final once approved by the institute.</span>
                          <span className="srp-sign-meta">Generated on {generatedOn}</span>
                        </div>
                        <div className="srp-sign-box">
                          <div className="srp-seal" aria-hidden="true">
                            <span>EKLAV</span>
                            <FaCheckCircle />
                            <span>VERIFIED</span>
                          </div>
                          <div className="srp-sign-block">
                            <img className="srp-sign-logo" src={eklavLogo} alt="Eklav" />
                            <div className="srp-sign-line" />
                            <b>Authorized Signatory</b>
                            <span>Eklav · AI-Powered Learning &amp; Placement Platform</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )
            })()}

            <style>{`
              .rpt-wrapper { background: var(--dash-page-bg, #f8fafc); min-height: 100vh; padding: 0 0 40px; }

              /* ── Student assessment report sheet ── */
              /* Header bar: uses .ap-header (white bar, icon tile, title) + the actions on the right */
              .srp-toolbar { gap: 16px; margin-bottom: 24px; }
              .srp-head-sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              /* Both buttons: same 40px height, same baseline, fixed gap (the portal's global button styles must not shift them) */
              .srp-head-actions { display: flex !important; align-items: center !important; gap: 10px !important; flex-shrink: 0; }
              .srp-head-actions > button { box-sizing: border-box !important; height: 40px !important; margin: 0 !important; vertical-align: middle; line-height: 1 !important; transform: none !important; }
              .srp-back { display: inline-flex; align-items: center; gap: 7px; padding: 0 16px !important; border: 1px solid var(--dash-border, #e2e8f0); border-radius: 10px; background: var(--dash-card-bg, #fff); color: var(--dash-text, #0f172a); font-size: 13.5px; font-weight: 600; cursor: pointer; transition: border-color .15s, color .15s; }
              .srp-back:hover { border-color: #fdba74; color: #ea580c; }
              .srp-print { display: inline-flex; align-items: center; justify-content: center; width: 40px; min-width: 40px; padding: 0 !important; border: 1px solid #f97316; border-radius: 10px; background: linear-gradient(135deg, #ff9a3c, #f97316); color: #fff; font-size: 15px; cursor: pointer; box-shadow: none; }
              .srp-print:hover { background: linear-gradient(135deg, #f97316, #ea580c); }
              .srp-sheet { max-width: 1040px; margin: 0 auto; overflow: hidden; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; color: #1f2328; box-shadow: 0 10px 30px rgba(15,23,42,.08); font-family: 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              .srp-top { display: flex; align-items: stretch; justify-content: space-between; border-bottom: 1px solid #eef0f3; background: #fff !important; }
              /* Keep the portal's global heading / section styles out of the sheet */
              .srp-sheet h1, .srp-sheet h2, .srp-sheet h3 { font-family: inherit; }
              .srp-sheet .srp-profile, .srp-sheet .srp-stats, .srp-sheet .srp-parts, .srp-sheet .srp-chart, .srp-sheet .srp-sign { box-sizing: border-box; }
              .srp-left { display: flex; align-items: stretch; min-width: 0; }
              .srp-brand { display: flex; flex-direction: column; justify-content: center; gap: 3px; padding: 16px 22px; flex-shrink: 0; }
              .srp-brand img { height: 38px; width: auto; align-self: flex-start; }
              .srp-brand span { color: #1f2328; font-size: 10.5px; font-weight: 600; }
              .srp-divider { width: 1px; margin: 18px 0; flex-shrink: 0; background: linear-gradient(180deg, transparent, #d1d5db 20%, #d1d5db 80%, transparent); }
              .srp-exam { display: flex; flex-direction: column; justify-content: center; gap: 2px; min-width: 0; padding: 12px 22px; }
              .srp-exam small { color: #f97316; font-size: 10.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
              .srp-exam strong { overflow: hidden; color: #111827; font-size: 18px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
              .srp-title { display: flex; align-items: center; gap: 14px; flex-shrink: 0; padding: 16px 26px 16px 76px; background: linear-gradient(100deg, #ff9a3c 0%, #f97316 40%, #c2410c 72%, #6d28d9 100%); clip-path: polygon(52px 0, 100% 0, 100% 100%, 0 100%); color: #fff; }
              .srp-title-icon { font-size: 32px; opacity: .95; }
              .srp-title h1 { margin: 0; color: #fff; font-size: 22px; font-weight: 800; }
              .srp-title p { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; font-size: 11.5px; opacity: .95; }
              .srp-body { padding: 18px 22px 20px; }
              .srp-profile { display: flex; align-items: center; gap: 18px; padding: 16px 18px; border: 1px solid #e5e7eb; border-radius: 14px; box-shadow: 0 2px 8px rgba(17,24,39,.04); }
              .srp-avatar { display: grid; place-items: center; width: 66px; height: 66px; flex: 0 0 66px; border: 3px solid #fdba74; border-radius: 50%; background: #fff7ed; color: #f97316; font-size: 22px; font-weight: 800; }
              .srp-profile-main { flex: 1 1 auto; min-width: 0; padding-right: 16px; border-right: 1px solid #e5e7eb; }
              .srp-profile-main h3 { margin: 0 0 6px; color: #111827; font-size: 20px; font-weight: 800; }
              .srp-profile p { display: flex; align-items: center; gap: 7px; margin: 0; color: #374151; font-size: 12.5px; }
              .srp-profile p + p { margin-top: 4px; }
              .srp-profile p svg { flex-shrink: 0; color: #f97316; }
              .srp-profile p b { color: #111827; }
              .srp-profile-meta { flex: 1 1 auto; min-width: 0; }
              .srp-overall { position: relative; display: grid; place-items: center; flex-shrink: 0; width: 120px; color: #9ca3af; }
              .srp-overall.ok { color: #22c55e; } .srp-overall.bad { color: #ef4444; }
              .srp-overall-in { position: absolute; top: 0; left: 0; right: 0; height: 104px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
              .srp-overall-in b { color: #111827; font-size: 22px; font-weight: 800; line-height: 1; }
              .srp-overall-in span { margin-top: 3px; color: #6b7280; font-size: 11px; font-weight: 600; }
              .srp-overall-tag { margin-top: 4px; padding: 2px 12px; border-radius: 99px; background: currentColor; font-size: 12px; font-weight: 800; }
              .srp-overall-tag { color: #fff; }
              .srp-overall.ok .srp-overall-tag { background: #16a34a; } .srp-overall.bad .srp-overall-tag { background: #dc2626; } .srp-overall.none .srp-overall-tag { background: #9ca3af; }
              .srp-stats { display: grid; grid-template-columns: repeat(5, 1fr); margin-top: 14px; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; }
              .srp-stats > div { display: flex; flex-direction: column; gap: 3px; padding: 12px 14px; border-right: 1px solid #eef0f3; background: #fcfcfd; }
              .srp-stats > div:last-child { border-right: 0; }
              .srp-stats span { color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
              .srp-stats b { color: #111827; font-size: 18px; font-weight: 800; }
              .srp-stats b small { color: #6b7280; font-size: 12px; font-weight: 600; }
              .srp-stats b.ok { color: #16a34a; } .srp-stats b.bad { color: #dc2626; }
              .srp-sec { display: flex; align-items: center; gap: 10px; margin: 22px 0 12px; padding-left: 10px; border-left: 4px solid #f97316; color: #111827; font-size: 15.5px; font-weight: 800; }
              .srp-parts { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
              .srp-part { padding: 14px 16px; border: 1px solid #e5e7eb; border-top: 4px solid #cbd5e1; border-radius: 12px; background: #fff; box-shadow: 0 2px 8px rgba(17,24,39,.04); }
              .srp-part.ok { border-top-color: #22c55e; } .srp-part.bad { border-top-color: #ef4444; } .srp-part.none { border-top-color: #f59e0b; }
              .srp-part-top { display: flex; align-items: center; justify-content: space-between; }
              .srp-kicker { color: #f97316; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
              .srp-chip { padding: 2px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; }
              .srp-chip.ok { background: #dcfce7; color: #166534; } .srp-chip.bad { background: #fee2e2; color: #991b1b; } .srp-chip.none { background: #fef3c7; color: #92400e; }
              .srp-part-name { margin: 2px 0 10px; color: #111827; font-size: 16px; font-weight: 800; }
              .srp-part-marks { display: flex; align-items: baseline; gap: 6px; color: #6b7280; font-size: 12.5px; }
              .srp-part-marks b { color: #111827; font-size: 28px; font-weight: 800; line-height: 1; }
              .srp-track { position: relative; height: 8px; margin: 10px 0 8px; border-radius: 99px; background: #eef0f3; }
              .srp-track i { display: block; height: 100%; border-radius: 99px; background: #f97316; }
              .srp-part.ok .srp-track i { background: linear-gradient(90deg, #16a34a, #22c55e); } .srp-part.bad .srp-track i { background: linear-gradient(90deg, #dc2626, #f87171); }
              .srp-track em { position: absolute; top: -3px; width: 2px; height: 14px; border-radius: 2px; background: #334155; }
              .srp-part-foot { display: flex; justify-content: space-between; color: #6b7280; font-size: 12px; }
              .srp-part-foot b { color: #111827; }
              .srp-part-date { margin-top: 6px; color: #9ca3af; font-size: 11.5px; }
              .srp-part-empty { color: #92400e; font-size: 12.5px; font-weight: 600; }
              /* Score table */
              .srp-table-wrap { overflow-x: auto; border: 1px solid #e5e7eb; border-radius: 12px; }
              .srp-table { width: 100%; margin: 0; border-collapse: collapse; font-size: 13px; }
              .srp-table th { padding: 10px 14px; background: #fff4ea; border-bottom: 2px solid #ffd2a8; color: #9a3d00; font-size: 11px; font-weight: 800; letter-spacing: .05em; text-align: left; text-transform: uppercase; white-space: nowrap; }
              .srp-table td { padding: 11px 14px; border-bottom: 1px solid #eef0f3; color: #374151; vertical-align: middle; }
              .srp-table td b { color: #111827; }
              .srp-table td small { display: block; margin-top: 2px; color: #9ca3af; font-size: 11px; }
              .srp-table tbody tr:nth-child(even) td { background: #fcfcfd; }
              .srp-table tfoot td { border-bottom: 0; background: #fffaf5; border-top: 2px solid #fed7aa; }
              .srp-table .c { text-align: center; }
              /* Marks chart */
              .srp-chart { padding: 14px 18px 12px; border: 1px solid #e5e7eb; border-radius: 12px; }
              .srp-chart-legend { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 14px; margin-bottom: 10px; color: #4b5563; font-size: 12px; font-weight: 600; }
              .srp-chart-legend span { display: inline-flex; align-items: center; gap: 6px; }
              .srp-chart-legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; }
              .srp-chart-legend i.tot { background: #e5e7eb; } .srp-chart-legend i.got { background: #f97316; }
              .srp-chart-legend i.pm { height: 0; border-top: 2px dashed #334155; border-radius: 0; }
              .srp-chart-plot { position: relative; height: 230px; margin: 28px 0 0 38px; }
              .srp-chart-grid { position: absolute; inset: 0 0 44px 0; display: flex; flex-direction: column; justify-content: space-between; }
              .srp-chart-grid > div { position: relative; border-top: 1px dashed #eef0f3; }
              .srp-chart-grid > div:last-child { border-top: 1px solid #d1d5db; }
              .srp-chart-grid span { position: absolute; left: -38px; top: -8px; width: 32px; color: #9ca3af; font-size: 10.5px; text-align: right; }
              .srp-chart-groups { position: absolute; inset: 0; display: flex; justify-content: space-around; align-items: stretch; }
              .srp-chart-group { display: flex; flex-direction: column; align-items: center; flex: 1; max-width: 180px; }
              .srp-chart-bars { position: relative; display: flex; align-items: flex-end; justify-content: center; gap: 10px; width: 100%; height: calc(100% - 44px); }
              .srp-bar { position: relative; width: 38px; border-radius: 6px 6px 0 0; }
              .srp-bar span { position: absolute; top: -18px; left: 50%; transform: translateX(-50%); color: #374151; font-size: 11.5px; font-weight: 800; white-space: nowrap; }
              .srp-bar.tot { background: #e5e7eb; }
              .srp-bar.got { background: linear-gradient(180deg, #fb923c, #f97316); }
              .srp-bar.got.ok { background: linear-gradient(180deg, #4ade80, #16a34a); } .srp-bar.got.bad { background: linear-gradient(180deg, #f87171, #dc2626); }
              .srp-passline { position: absolute; left: 6%; right: 6%; border-top: 2px dashed #334155; }
              .srp-chart-label { display: flex; flex-direction: column; align-items: center; gap: 1px; height: 44px; padding-top: 8px; text-align: center; }
              .srp-chart-label b { color: #111827; font-size: 12.5px; font-weight: 800; }
              .srp-chart-label span { color: #6b7280; font-size: 11px; }
              .srp-remarks { padding: 14px 16px; border: 1px solid #fed7aa; border-left: 4px solid #f97316; border-radius: 10px; background: #fffaf5; color: #374151; font-size: 13.5px; font-style: italic; line-height: 1.6; }
              /* Signature */
              .srp-sign { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-top: 26px; padding-top: 18px; border-top: 1px solid #e5e7eb; }
              .srp-sign-note { display: flex; flex-direction: column; gap: 4px; max-width: 460px; color: #6b7280; font-size: 11.5px; line-height: 1.5; }
              .srp-sign-note b { color: #111827; font-size: 12px; }
              .srp-sign-meta { color: #9ca3af; }
              .srp-sign-box { display: flex; align-items: center; gap: 18px; }
              .srp-seal { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; width: 78px; height: 78px; border: 2px solid #f97316; border-radius: 50%; color: #f97316; box-shadow: inset 0 0 0 4px #fff, inset 0 0 0 5px #fdba74; transform: rotate(-12deg); }
              .srp-seal span { font-size: 9px; font-weight: 900; letter-spacing: .12em; }
              .srp-seal svg { font-size: 18px; }
              .srp-sign-block { display: flex; flex-direction: column; align-items: center; min-width: 210px; text-align: center; }
              .srp-sign-logo { display: block; height: 34px; width: auto; margin: 0 auto 2px; }
              .srp-sign-line { width: 100%; margin: 4px 0 6px; border-top: 1.5px solid #111827; }
              .srp-sign-block b { color: #111827; font-size: 13px; }
              .srp-sign-block span { color: #6b7280; font-size: 11px; }
              @media (max-width: 860px) {
                .srp-top { flex-direction: column; } .srp-title { clip-path: none; padding: 14px 20px; }
                .srp-profile { flex-wrap: wrap; } .srp-profile-main { border-right: 0; padding-right: 0; }
                .srp-stats { grid-template-columns: repeat(2, 1fr); }
                .srp-sign { flex-direction: column; align-items: stretch; }
              }
              /* Download PDF: print only the report sheet */
              @media print {
                body * { visibility: hidden !important; }
                .srp-sheet, .srp-sheet * { visibility: visible !important; }
                .srp-sheet { position: absolute; left: 0; top: 0; width: 100%; max-width: none; border: 0; border-radius: 0; box-shadow: none; }
                .srp-toolbar { display: none !important; }
                @page { margin: 10mm; }
              }
              .rpt-breadcrumb { display: flex; align-items: center; gap: 6px; padding: 16px 28px 0; font-size: 13px; color: var(--dash-gray, #64748b); }
              .rpt-bc-link { background: none; border: none; color: #ff6b35; font-size: 13px; font-weight: 600; cursor: pointer; padding: 0; }
              .rpt-bc-sep { color: var(--dash-gray, #94a3b8); }
              .rpt-bc-current { color: var(--dash-text, #0f172a); font-weight: 600; }
              .rpt-layout { display: grid; grid-template-columns: 1fr 280px; gap: 16px; padding: 16px 28px 0; align-items: start; }
              .rpt-main { display: flex; flex-direction: column; gap: 14px; }
              .rpt-sidebar { display: flex; flex-direction: column; gap: 12px; }

              .rpt-header-card { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; overflow: hidden; }
              .rpt-header-top { display: flex; gap: 16px; align-items: stretch; padding: 20px 24px 16px; }
              .rpt-logo { width: 56px; height: 56px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 800; color: #fff; flex-shrink: 0; }
              .rpt-header-info { flex: 1; min-width: 0; }
              .rpt-title { font-size: 18px; font-weight: 800; color: var(--dash-text, #0f172a); margin: 0; }
              .rpt-status-chip { font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 20px; background: #dcfce7; color: #16a34a; border: 1px solid #bbf7d0; }
              .rpt-meta-row { display: flex; align-items: center; gap: 14px; font-size: 12px; color: var(--dash-gray, #64748b); margin: 6px 0 10px; flex-wrap: wrap; }
              .rpt-meta-row span { display: flex; align-items: center; gap: 5px; }
              .rpt-rounds-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
              .rpt-rounds-lbl { font-size: 12px; font-weight: 700; color: var(--dash-text, #0f172a); }
              .rpt-round-chip { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 8px; background: #eff6ff; color: #3b82f6; }
              .rpt-round-chip.done { background: #f0fdf4; color: #16a34a; }
              .rpt-round-date { font-size: 10px; color: var(--dash-gray, #94a3b8); margin-left: 4px; }

              .rpt-score-box { flex-shrink: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border-left: 1.5px solid var(--dash-border, #e2e8f0); padding-left: 24px; }
              .rpt-score-label { font-size: 11px; font-weight: 700; color: var(--dash-gray, #64748b); text-align: center; }
              .rpt-score-row { display: flex; align-items: center; gap: 12px; }
              .rpt-score-circle-wrap { position: relative; width: 100px; height: 100px; flex-shrink: 0; }
              .rpt-score-inner { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
              .rpt-score-pct { font-size: 20px; font-weight: 900; color: var(--dash-text, #0f172a); }
              .rpt-score-frac { font-size: 16px; font-weight: 800; color: var(--dash-text, #0f172a); white-space: nowrap; }
              .rpt-perf-badge { font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 20px; display: flex; align-items: center; }
              .rpt-perf-badge.good { background: #f0fdf4; color: #16a34a; }
              .rpt-perf-badge.low { background: #fef2f2; color: #ef4444; }

              .rpt-tabs { display: flex; border-top: 1px solid var(--dash-border, #f1f5f9); padding: 0 24px; gap: 0; }
              .rpt-tab { background: none; border: none; padding: 12px 18px; font-size: 13px; font-weight: 600; color: var(--dash-gray, #64748b); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; }
              .rpt-tab.active { color: #ff6b35; border-bottom-color: #ff6b35; }

              .rpt-content { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; padding: 20px 24px; }
              .rpt-section-title { font-size: 14px; font-weight: 800; color: var(--dash-text, #0f172a); margin-bottom: 14px; }

              .rpt-perf-cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
              .rpt-perf-card { background: var(--dash-page-bg, #f8fafc); border-radius: 12px; padding: 16px 14px; display: flex; flex-direction: row; align-items: center; gap: 12px; }
              .rpt-perf-icon { width: 38px; height: 38px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 17px; flex-shrink: 0; }
              .rpt-perf-val { font-size: 17px; font-weight: 900; color: var(--dash-text, #0f172a); line-height: 1.2; }
              .rpt-perf-lbl { font-size: 12px; font-weight: 700; color: var(--dash-gray, #374151); margin-top: 2px; }
              .rpt-perf-sub { font-size: 11px; color: var(--dash-gray, #94a3b8); margin-top: 1px; }

              .rpt-round-table { border: 1px solid var(--dash-border, #f1f5f9); border-radius: 10px; overflow: hidden; }
              .rpt-bar-wrap { height: 6px; background: var(--dash-border, #e2e8f0); border-radius: 3px; flex: 1; overflow: hidden; display: inline-block; width: 80px; vertical-align: middle; margin-right: 8px; }
              .rpt-bar-fill { height: 100%; border-radius: 3px; }
              .rpt-bar-pct { font-size: 12px; font-weight: 700; vertical-align: middle; }
              .rpt-badge { font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 20px; display: inline-block; }
              .rpt-badge.pass { background: #f0fdf4; color: #16a34a; }
              .rpt-badge.fail { background: #fef2f2; color: #ef4444; }

              .rpt-rws-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
              /* Part tiles (Part-wise Summary) */
              .rpt-part { padding: 14px 16px 14px; border: 1px solid var(--dash-border, #e2e8f0); border-top: 4px solid #cbd5e1; border-radius: 12px; background: var(--dash-card-bg, #fff); box-shadow: 0 2px 8px rgba(15,23,42,.04); }
              .rpt-part.ok { border-top-color: #22c55e; } .rpt-part.bad { border-top-color: #ef4444; } .rpt-part.none { border-top-color: #f59e0b; }
              .rpt-part-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
              .rpt-part-kicker { color: #f97316; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
              .rpt-part-chip { padding: 2px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; }
              .rpt-part-chip.ok { background: #dcfce7; color: #166534; } .rpt-part-chip.bad { background: #fee2e2; color: #991b1b; } .rpt-part-chip.none { background: #fef3c7; color: #92400e; }
              .rpt-part-name { margin: 2px 0 10px; color: var(--dash-text, #0f172a); font-size: 16px; font-weight: 800; }
              .rpt-part-marks { display: flex; align-items: baseline; gap: 6px; color: var(--dash-gray, #64748b); font-size: 12.5px; }
              .rpt-part-marks b { color: var(--dash-text, #0f172a); font-size: 28px; font-weight: 800; line-height: 1; }
              .rpt-part-track { position: relative; height: 8px; margin: 10px 0 8px; border-radius: 99px; background: var(--dash-border, #eef0f3); }
              .rpt-part-track i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #f97316, #fb923c); }
              .rpt-part.ok .rpt-part-track i { background: linear-gradient(90deg, #16a34a, #22c55e); }
              .rpt-part.bad .rpt-part-track i { background: linear-gradient(90deg, #dc2626, #f87171); }
              .rpt-part-track em { position: absolute; top: -3px; width: 2px; height: 14px; border-radius: 2px; background: #334155; }
              .rpt-part-foot { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 10px; color: var(--dash-gray, #64748b); font-size: 11.5px; }
              .rpt-part-foot b { color: var(--dash-text, #0f172a); }
              .rpt-part-empty { padding: 6px 0 2px; color: #92400e; font-size: 12.5px; font-weight: 600; }
              .rpt-status-chip.fail { background: #fee2e2; color: #b91c1c; border-color: #fecaca; }
              .rpt-round-chip.fail { background: #fef2f2; color: #dc2626; }
              .rpt-rp-score.ok { color: #16a34a !important; } .rpt-rp-score.bad { color: #dc2626 !important; }
              .rpt-rp-tip.done { background: #f0fdf4 !important; color: #15803d !important; }
              .rpt-rws-card { background: var(--dash-page-bg, #f8fafc); border-radius: 12px; padding: 16px; border: 1px solid var(--dash-border, #e2e8f0); }
              .rpt-rws-name { font-size: 13px; font-weight: 700; color: var(--dash-text, #0f172a); }
              .rpt-rws-date { font-size: 11px; color: var(--dash-gray, #94a3b8); margin-bottom: 10px; }
              .rpt-rws-score { font-size: 22px; font-weight: 800; color: var(--dash-text, #0f172a); line-height: 1; }
              .rpt-rws-pct { font-size: 12px; font-weight: 700; margin-top: 2px; }

              .rpt-two-col { display: flex; gap: 20px; align-items: flex-start; }
              .rpt-total-row { background: var(--dash-page-bg, #f8fafc); }
              .rpt-round-table-head { display: grid; padding: 10px 16px; background: var(--dash-page-bg, #f8fafc); font-size: 11px; font-weight: 700; color: var(--dash-gray, #64748b); text-transform: uppercase; letter-spacing: 0.05em; }
              .rpt-round-table-row { display: grid; padding: 12px 16px; border-top: 1px solid var(--dash-border, #f1f5f9); font-size: 13px; color: var(--dash-gray, #374151); font-weight: 500; align-items: center; }

              .rpt-summary-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
              .rpt-summary-item { background: var(--dash-page-bg, #f8fafc); border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
              .rpt-summary-item span { font-size: 11px; color: var(--dash-gray, #64748b); font-weight: 600; }
              .rpt-summary-item strong { font-size: 14px; color: var(--dash-text, #0f172a); font-weight: 800; }
              .rpt-feedback-box { background: var(--dash-page-bg, #f8fafc); border-radius: 10px; padding: 16px; font-size: 13px; color: var(--dash-gray, #374151); line-height: 1.6; }
              .rpt-feedback-card { display: flex; gap: 14px; align-items: flex-start; background: #fff7ed; border: 1.5px solid #fed7aa; border-radius: 14px; padding: 20px; }
              .rpt-feedback-icon { font-size: 28px; flex-shrink: 0; line-height: 1; }
              .rpt-feedback-body { display: flex; flex-direction: column; gap: 6px; }
              .rpt-feedback-label { font-size: 11px; font-weight: 800; color: #ea580c; text-transform: uppercase; letter-spacing: 0.06em; }
              .rpt-feedback-text { font-size: 14px; color: var(--dash-gray, #374151); line-height: 1.7; white-space: pre-wrap; }
              .rpt-empty-msg { color: var(--dash-gray, #94a3b8); font-size: 13px; text-align: center; padding: 32px; }

              .rpt-side-card { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; padding: 16px; }
              .rpt-side-title { font-size: 13px; font-weight: 800; color: var(--dash-text, #0f172a); margin-bottom: 12px; }
              .rpt-rp-row { display: flex; align-items: flex-start; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--dash-border, #f1f5f9); }
              .rpt-rp-row:last-child { border-bottom: none; }
              .rpt-rp-icon { width: 26px; height: 26px; border-radius: 50%; background: var(--dash-page-bg, #f1f5f9); color: var(--dash-gray, #94a3b8); display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 2px solid var(--dash-border, #e2e8f0); }
              .rpt-rp-icon.done { background: #22c55e; color: #fff; border-color: #22c55e; }
              .rpt-rp-icon.active { background: #eff6ff; color: #3b82f6; border-color: #3b82f6; }
              .rpt-rp-tip { margin-top: 10px; background: #eff6ff; border-radius: 8px; padding: 8px 10px; font-size: 11px; color: #3b82f6; font-weight: 600; display: flex; align-items: center; }
              .rpt-rp-info { flex: 1; min-width: 0; }
              .rpt-rp-name { font-size: 12px; font-weight: 700; color: var(--dash-text, #0f172a); }
              .rpt-rp-sub { font-size: 10px; color: var(--dash-gray, #94a3b8); margin-top: 1px; }
              .rpt-rp-score { font-size: 11px; font-weight: 700; color: #ff6b35; flex-shrink: 0; }
              .rpt-action-btn { width: 100%; background: none; border: none; display: flex; align-items: center; gap: 10px; padding: 9px 4px; font-size: 12px; font-weight: 600; color: var(--dash-gray, #374151); cursor: pointer; border-bottom: 1px solid var(--dash-border, #f1f5f9); text-align: left; }
              .rpt-action-btn:last-child { border-bottom: none; }
              .rpt-action-btn:hover { color: #ff6b35; }
              .rpt-detail-row { display: flex; justify-content: space-between; align-items: center; padding: 7px 0; border-bottom: 1px solid var(--dash-border, #f8fafc); font-size: 12px; }
              .rpt-detail-row:last-child { border-bottom: none; }
              .rpt-detail-row span:first-child { color: var(--dash-gray, #64748b); }
              .rpt-detail-row span:last-child { font-weight: 700; color: var(--dash-text, #0f172a); }
            `}</style>
          </div>
        )
      })()}

      {/* ── Start Assessment Screen ── */}
      {!isRunning && selectedAssessment && showStartScreen && (() => {
        const activeRoundObj = rounds.find(r => isRoundActive(r)) ?? rounds.find(r => !isRoundCompleted(r.roundType))
        const progress = studentProgressMap[selectedAssessment._id]
        const isLiveNow = rounds.some(r => isRoundActive(r))
        // Next upcoming round = not completed, not currently live, startDateTime in the future
        const nextUpcomingRound = rounds.find(r => !isRoundCompleted(r.roundType) && !isRoundActive(r) && r.startDateTime && new Date(r.startDateTime) > new Date())
        const asmCountdown = getCountdown(nextUpcomingRound?.startDateTime ?? rounds[0]?.startDateTime)
        const totalDur = rounds.reduce((s, r) => s + (r.timeSeconds ?? 0), 0)

        return (
          <div className="ss-wrapper">
            {/* Breadcrumb */}
            <div className="ss-breadcrumb">
              <button className="ss-bc-btn" onClick={() => { setShowStartScreen(false); setSelectedAssessment(null); setShowAssessmentModal(false) }}>
                <FaChevronLeft style={{ fontSize: 11 }} /> Assessments
              </button>
              <span className="ss-bc-sep">›</span>
              <span className="ss-bc-item">{selectedAssessment.title}</span>
              <span className="ss-bc-sep">›</span>
              <span className="ss-bc-item active">Start Assessment</span>
            </div>

            {modalLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
                <Spinner animation="border" variant="secondary" />
              </div>
            ) : (
              <div className="ss-body">
                {/* ── Left Column ── */}
                <div className="ss-left">

                  {/* Assessment header card — inside left column so right sidebar aligns beside it */}
                  <div className="ss-header-card">
                    <div className="ss-header-left">
                      <div className="ap-card-logo" style={{ background: getLogoColor(selectedAssessment.title), width: 56, height: 56, fontSize: 18 }}>{getInitials(selectedAssessment.title)}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                          <h2 className="ss-title">{selectedAssessment.title}</h2>
                          {selectedAssessment.isFree && <span className="fa-free-badge" title="Free exam — no purchase needed">Free</span>}
                          <span className={'ap-status-chip ap-status-' + (isLiveNow ? 'live' : 'upcoming')}>{isLiveNow ? 'Live Now' : 'Scheduled'}</span>
                        </div>
                        <div className="ap-card-meta-row" style={{ marginBottom: 8 }}>
                          {rounds[0]?.startDateTime && <span><FaCalendarAlt /> {new Date(rounds[0].startDateTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>}
                          {rounds[0]?.startDateTime && <span><FaClock /> {new Date(rounds[0].startDateTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>}
                          {totalDur > 0 && <span><FaStopwatch /> {Math.round(totalDur / 60)} Mins</span>}
                          {progress?.completedRounds?.length ? <span><FaUser /> Attempts: {progress.completedRounds.length}</span> : null}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 13, fontWeight: 800, color: PAGE_TEXT }}>Rounds:</span>
                          {rounds.map(r => {
                            const done = isRoundCompleted(r.roundType)
                            const live = isRoundActive(r)
                            const iconColor = done || live ? '#16a34a' : '#3b82f6'
                            const chipIcons: Record<string, React.ReactNode> = {
                              aptitude: <FaChartBar style={{ fontSize: 9, color: iconColor }} />,
                              mcq: <FaChartBar style={{ fontSize: 9, color: iconColor }} />,
                              coding: <FaClipboardList style={{ fontSize: 9, color: iconColor }} />,
                              tr: <FaGraduationCap style={{ fontSize: 9, color: iconColor }} />,
                              hr: <FaUser style={{ fontSize: 9, color: iconColor }} />,
                              english: <FaClipboardList style={{ fontSize: 9, color: iconColor }} />,
                            }
                            const chipDate = !done && !live && r.startDateTime ? new Date(r.startDateTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : null
                            return (
                              <span key={r.roundType} className={'ap-round-chip' + (done ? ' done' : '') + (live ? ' live-round' : '')}>
                                <span className="ap-chip-name">{chipIcons[r.roundType] ?? <FaCircle style={{ fontSize: 7 }} />}{getRoundLabel(r.roundType)}</span>
                                {done && <span className="ap-chip-sub done">Completed</span>}
                                {live && <span className="ap-chip-sub live">Live Now</span>}
                                {!done && !live && chipDate && <span className="ap-chip-sub upcoming">{chipDate}</span>}
                                {!done && !live && !chipDate && <span className="ap-chip-sub upcoming">Upcoming</span>}
                              </span>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                    <div className="ss-header-timer">
                      {isLiveNow ? (
                        <div className="ap-live-timer-box">
                          <div className="ap-live-timer-label">Closes in</div>
                          {(() => {
                            const liveR = rounds.find(r => isRoundActive(r))
                            const el = liveR?.endDateTime ? Math.max(0, Math.floor((new Date(liveR.endDateTime!).getTime() - Date.now()) / 1000)) : 0
                            const h = Math.floor(el/3600), m = Math.floor((el%3600)/60), s = el%60
                            return (
                              <div className="ap-live-countdown">
                                <div className="ap-live-unit"><span className="ap-live-num">{String(h).padStart(2,'0')}</span><span className="ap-live-lbl">Hrs</span></div>
                                <span className="ap-live-sep">:</span>
                                <div className="ap-live-unit"><span className="ap-live-num">{String(m).padStart(2,'0')}</span><span className="ap-live-lbl">Mins</span></div>
                                <span className="ap-live-sep">:</span>
                                <div className="ap-live-unit"><span className="ap-live-num">{String(s).padStart(2,'0')}</span><span className="ap-live-lbl">Secs</span></div>
                              </div>
                            )
                          })()}
                        </div>
                      ) : asmCountdown ? (
                        <div>
                          {nextUpcomingRound ? (
                            <div className="ss-starts-label">
                              <div style={{ fontSize: 13, fontWeight: 800, color: PAGE_TEXT, marginBottom: 2 }}>{getRoundLabel(nextUpcomingRound.roundType)}</div>
                              <div>Starts in</div>
                            </div>
                          ) : (
                            <div className="ss-starts-label">Assessment starts in</div>
                          )}
                          <div className="ap-starts-timer-box" style={{ display: 'inline-block' }}>
                            <div className="ap-countdown">
                              <div className="ap-live-unit"><span>{String(asmCountdown.days).padStart(2,'0')}</span><span className="ap-cd-unit-lbl">Days</span></div>
                              <span className="ap-cd-sep">:</span>
                              <div className="ap-live-unit"><span>{String(asmCountdown.hrs).padStart(2,'0')}</span><span className="ap-cd-unit-lbl">Hrs</span></div>
                              <span className="ap-cd-sep">:</span>
                              <div className="ap-live-unit"><span>{String(asmCountdown.mins).padStart(2,'0')}</span><span className="ap-cd-unit-lbl">Mins</span></div>
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Round Schedule Table */}
                  <div className="ss-round-table-card">
                    <div className="ss-section-title" style={{ marginBottom: 16 }}>Round Details & Summary</div>
                    <table className="ss-round-table">
                      <thead>
                        <tr>
                          <th>Round</th>
                          <th>Status</th>
                          <th>Score</th>
                          <th>Date & Time</th>
                          <th style={{ textAlign: 'right' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rounds.map((r, i) => {
                          const done = isRoundCompleted(r.roundType)
                          const live = isRoundActive(r)
                          const now = new Date()
                          const start = r.startDateTime ? new Date(r.startDateTime) : null
                          const end = r.endDateTime ? new Date(r.endDateTime) : null
                          const ended = end ? now > end && !done : false
                          const scheduled = !done && !live && !ended && start && now < start

                          // Per-round score from results
                          const roundResult = resultsMap[selectedAssessment._id]?.roundResults?.find((rr: any) => rr.roundType === r.roundType)
                          const scoreStr = done && roundResult ? `${roundResult.score}/${roundResult.total}` : '—'

                          // Date & Time cell
                          const dateTimeCell = (() => {
                            if (live && end) {
                              const diffMs = end.getTime() - now.getTime()
                              if (diffMs > 0) {
                                const h = Math.floor(diffMs / 3600000)
                                const m = Math.floor((diffMs % 3600000) / 60000)
                                const s = Math.floor((diffMs % 60000) / 1000)
                                const countdown = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
                                return (
                                  <div>
                                    <span className="ss-rt-live-dot" />
                                    <span className="ss-rt-live-label">Live</span>
                                    <div className="ss-rt-ends-in">Ends in {countdown}</div>
                                  </div>
                                )
                              }
                            }
                            if (done && roundResult?.completedAt) {
                              return <span className="ss-rt-date">{new Date(roundResult.completedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                            }
                            if (start) {
                              return <span className="ss-rt-date">{start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, {start.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                            }
                            return <span className="ss-rt-date">—</span>
                          })()

                          // Round icon
                          const roundIcon = done
                            ? <span className="ss-rt-icon done"><FaCheckCircle /></span>
                            : live
                            ? <span className="ss-rt-icon live"><FaPlayCircle /></span>
                            : <span className="ss-rt-icon upcoming"><FaClock /></span>

                          return (
                            <tr key={i} className={'ss-rt-row' + (live ? ' live' : done ? ' done' : '')}>
                              <td>
                                <div className="ss-rt-name">
                                  {roundIcon}
                                  {getRoundLabel(r.roundType)}
                                </div>
                              </td>
                              <td>
                                {done ? <span className="ss-rt-badge done">Completed</span>
                                  : live ? <span className="ss-rt-badge live">Live Now</span>
                                  : ended ? <span className="ss-rt-badge ended">Ended</span>
                                  : <span className="ss-rt-badge upcoming">Scheduled</span>}
                              </td>
                              <td className="ss-rt-score">{scoreStr}</td>
                              <td>{dateTimeCell}</td>
                              <td style={{ textAlign: 'right' }}>
                                {(() => {
                                  const hasReport = done && roundResult && isReportReady(selectedAssessment?._id)
                                  if (hasReport) {
                                    return (
                                      <button
                                        className="ss-rt-btn view-report"
                                        onClick={() => {
                                          openReport(selectedAssessment)
                                          setShowAssessmentModal(false)
                                          setShowStartScreen(false)
                                          setSelectedAssessment(null)
                                        }}
                                      >
                                        View Report
                                      </button>
                                    )
                                  }
                                  if (done) return <UnderReviewBadge compact />
                                  // One sitting: a single Start button below the table runs every part
                                  if (selectedAssessment?.format === "combined") {
                                    return null
                                  }
                                  if (live && !done) {
                                    return (
                                      <button
                                        className={'ss-rt-btn continue' + (agreedToTerms && canTakeSelected ? '' : ' disabled')}
                                        disabled={!agreedToTerms || startingRound === r.roundType || !canTakeSelected}
                                        onClick={() => agreedToTerms && handleStartRound(r)}
                                      >
                                        {startingRound === r.roundType ? 'Starting…' : !canTakeSelected ? '🔒 Locked' : 'Start Assessment'} <FaChevronRight style={{ fontSize: 10, marginLeft: 4 }} />
                                      </button>
                                    )
                                  }
                                  return (
                                    <button className={'ss-rt-btn view-details' + (scheduled ? ' scheduled' : '')} disabled>
                                      View Details
                                    </button>
                                  )
                                })()}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>

                    {/* Checkbox attached to table bottom */}
                    <div className="ss-table-checkbox-row">
                      <label className="ss-checkbox-row" onClick={() => setAgreedToTerms(v => !v)}>
                        <div className={'ss-custom-check' + (agreedToTerms ? ' checked' : '')}>
                          {agreedToTerms && <FaCheckCircle style={{ fontSize: 16, color: '#ff6b35' }} />}
                        </div>
                        <span>I have read and understood all the instructions and guidelines.</span>
                      </label>
                      {selectedAssessment?.format === "combined" && (() => {
                        // The exam was submitted but some parts didn't go through: finish submitting them
                        // (no answering — submitting a part submits the whole exam)
                        if (submitInterrupted) {
                          const pending = rounds.filter(r => !isRoundCompleted(r.roundType))
                          return (
                            <div className="ss-sitting-start">
                              <span className="ss-sitting-note">
                                Your exam was submitted, but {pending.map(r => <b key={r.roundType}>Part {PART_LETTERS[rounds.indexOf(r)]} </b>)}
                                didn’t finish submitting. It will be submitted with your saved answers.
                              </span>
                              <button
                                className={'ss-rt-btn continue' + (finishingSubmit || examSubmitting ? ' disabled' : '')}
                                disabled={finishingSubmit || examSubmitting}
                                onClick={finishExamSubmit}
                              >
                                {finishingSubmit || examSubmitting ? 'Submitting…' : 'Finish submitting exam'}
                                <FaChevronRight style={{ fontSize: 10, marginLeft: 4 }} />
                              </button>
                            </div>
                          )
                        }
                        const nextPart = rounds.find(r => isRoundActive(r))
                        if (!nextPart) return null
                        const totalMin = Math.round(rounds.reduce((t, r) => t + (r.timeSeconds ?? 0), 0) / 60)
                        return (
                          <div className="ss-sitting-start">
                            <span className="ss-sitting-note">
                              All {rounds.length} parts run back to back · about <b>{totalMin} min</b> in total. Submitting submits every part together.
                            </span>
                            <button
                              className={'ss-rt-btn continue' + (agreedToTerms && canTakeSelected ? '' : ' disabled')}
                              disabled={!agreedToTerms || !!startingRound || !canTakeSelected || pendingForSelected}
                              onClick={() => agreedToTerms && handleStartRound(nextPart)}
                            >
                              {startingRound ? 'Starting…' : !canTakeSelected ? '🔒 Locked' : 'Start Assessment'}
                              <FaChevronRight style={{ fontSize: 10, marginLeft: 4 }} />
                            </button>
                          </div>
                        )
                      })()}
                    </div>
                  </div>

                  {/* Before You Start + Assessment Details side by side */}
                  <div className="ss-content-row">
                    {/* Left: instructions */}
                    <div className="ss-content-left ss-before-box">
                      <div className="ss-section-title">Before You Start</div>
                      <div className="ss-section-sub">Please read the instructions carefully</div>
                      <div className="ss-instructions-grid">
                        {[
                          { icon: <FaVolumeMute />, iconBg: '#fff3e0', iconColor: '#f97316', title: 'Find a quiet place', desc: 'Avoid distractions and ensure complete focus.' },
                          { icon: <FaExpand />,     iconBg: '#f1f5f9', iconColor: '#475569', title: 'Full screen mode',   desc: 'The assessment will open in full screen mode.' },
                          { icon: <FaWifi />,       iconBg: '#eff6ff', iconColor: '#3b82f6', title: 'Stable internet',    desc: 'Ensure stable internet connection throughout the assessment.' },
                          { icon: <FaSync />,       iconBg: '#fff7ed', iconColor: '#f97316', title: 'Do not refresh',     desc: 'Do not refresh or close the browser during the assessment.' },
                          { icon: <FaBan />,        iconBg: '#fef2f2', iconColor: '#ef4444', title: 'No switching tabs',  desc: 'Do not switch tabs or open other applications.' },
                          { icon: <FaClock />,      iconBg: '#fffbeb', iconColor: '#f59e0b', title: 'Time management',    desc: 'Manage your time well and attempt all questions.' },
                        ].map((item, i) => (
                          <div key={i} className="ss-instr-card">
                            <div className="ss-instr-icon" style={{ background: item.iconBg, color: item.iconColor }}>{item.icon}</div>
                            <div>
                              <div className="ss-instr-title">{item.title}</div>
                              <div className="ss-instr-desc">{item.desc}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                      {/* Note */}
                      <div className="ss-note" style={{ marginTop: 12 }}>
                        <FaExclamationCircle style={{ color: '#d97706', flexShrink: 0 }} />
                        <span><strong>Note:</strong> If any malpractice is detected, your assessment may be terminated and reported.</span>
                      </div>
                    </div>

                    {/* Right: Assessment Details */}
                    {activeRoundObj && (
                      <div className="ss-content-right">
                        <div className="ss-details-box">
                          <div className="ss-section-title" style={{ marginBottom: 16 }}>Assessment Details</div>
                          {[
                            { icon: <FaClipboardList />, label: 'Round', value: getRoundLabel(activeRoundObj.roundType) },
                            { icon: <FaCheckDouble />, label: 'Total Questions', value: String(activeRoundObj.pickCount || '—') },
                            { icon: <FaChartBar />, label: 'Total Marks', value: String(activeRoundObj.pickCount || '—') },
                            { icon: <FaClock />, label: 'Duration', value: activeRoundObj.timeSeconds ? Math.round(activeRoundObj.timeSeconds / 60) + ' Minutes' : '—' },
                            { icon: <FaExclamationCircle />, label: 'Negative Marking', value: activeRoundObj.pointsPerQuestion ? 'Yes' : 'No' },
                            { icon: <FaBullseye />, label: 'Passing Score', value: activeRoundObj.passPercentage ? activeRoundObj.passPercentage + '% (' + Math.ceil((activeRoundObj.pickCount || 0) * (activeRoundObj.passPercentage || 0) / 100) + ' Marks)' : '—' },
                          ].map((row, i) => (
                            <div key={i} className="ss-detail-row">
                              <span className="ss-detail-icon">{row.icon}</span>
                              <span className="ss-detail-label">{row.label}</span>
                              <span className="ss-detail-value">{row.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                </div>

              </div>
            )}
          </div>
        )
      })()}

      {/* ── Full Calendar View ── */}
      {!isRunning && !selectedAssessment && !reportAssessment && showFullCalendar && (() => {
        const fcYear = fullCalMonth.getFullYear()
        const fcMonthIdx = fullCalMonth.getMonth()
        const monthName = fullCalMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
        const daysInMonth = new Date(fcYear, fcMonthIdx + 1, 0).getDate()
        const firstDow = new Date(fcYear, fcMonthIdx, 1).getDay() // 0=Sun
        const startOffset = firstDow === 0 ? 6 : firstDow - 1 // Mon-based offset
        const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7
        const today = new Date()
        const todayKey = today.toISOString().slice(0, 10)

        // Build events map keyed by 'YYYY-MM-DD'
        const eventsMap: Record<string, { time: string; title: string; status: string; assessment: Assessment }[]> = {}
        assessments.forEach(a => {
          const asmStatus = getAsmStatus(a)
          ;(a.rounds ?? []).forEach(r => {
            if (r.startDateTime) {
              const d = new Date(r.startDateTime)
              const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
              if (!eventsMap[key]) eventsMap[key] = []
              eventsMap[key].push({
                time: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase(),
                title: a.title,
                status: asmStatus,
                assessment: a,
              })
            }
          })
        })

        // Filtered upcoming list
        const upcomingList = assessments.filter(a => {
          const s = getAsmStatus(a)
          if (fcFilterStatus !== 'all' && s !== fcFilterStatus) return false
          if (fcFilterType !== 'all' && !(a.rounds ?? []).some(r => r.roundType === fcFilterType)) return false
          return true
        }).slice(0, 8)

        const statusColor: Record<string, string> = { live: '#16a34a', upcoming: '#f97316', scheduled: '#3b82f6', completed: '#64748b', past: '#94a3b8' }
        const statusEventBg: Record<string, string> = { live: '#dcfce7', upcoming: '#fff7ed', scheduled: '#eff6ff', completed: '#f8fafc', past: '#f8fafc' }
        const statusEventText: Record<string, string> = { live: '#15803d', upcoming: '#ea580c', scheduled: '#1d4ed8', completed: '#475569', past: '#94a3b8' }
        const statusLabel: Record<string, string> = { live: 'Live', upcoming: 'Upcoming', scheduled: 'Scheduled', completed: 'Completed', past: 'Ended' }

        const DAY_HEADERS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

        return (
          <div className="fc-wrapper">
            {/* Top bar */}
            <div className="fc-topbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button className="fc-today-btn" onClick={() => setFullCalMonth(new Date())}>Today</button>
                <button className="fc-nav-btn" onClick={() => setFullCalMonth(new Date(fcYear, fcMonthIdx - 1, 1))}>‹</button>
                <button className="fc-nav-btn" onClick={() => setFullCalMonth(new Date(fcYear, fcMonthIdx + 1, 1))}>›</button>
                <span className="fc-month-title">{monthName}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="fc-view-tabs">
                  {(['month', 'list'] as const).map(v => (
                    <button key={v} className={'fc-view-tab' + (fullCalView === v ? ' active' : '')} onClick={() => setFullCalView(v)}>
                      {v.charAt(0).toUpperCase() + v.slice(1)}
                    </button>
                  ))}
                </div>
                <button className="fc-back-btn" onClick={() => setShowFullCalendar(false)}>← Back</button>
              </div>
            </div>

            <div className="fc-body">
              {/* Main calendar area */}
              <div className="fc-main">
                {fullCalView === 'month' ? (
                  <div className="fc-grid">
                    {/* Day headers */}
                    {DAY_HEADERS.map(d => <div key={d} className="fc-day-header">{d}</div>)}
                    {/* Day cells */}
                    {Array.from({ length: totalCells }).map((_, ci) => {
                      const dayNum = ci - startOffset + 1
                      const isCurrentMonth = dayNum >= 1 && dayNum <= daysInMonth
                      const dateKey = fcYear + '-' + String(fcMonthIdx + 1).padStart(2, '0') + '-' + String(dayNum).padStart(2, '0')
                      const dayEvents = isCurrentMonth ? (eventsMap[dateKey] ?? []) : []
                      const isToday = dateKey === todayKey
                      return (
                        <div key={ci} className={'fc-cell' + (isCurrentMonth ? '' : ' fc-cell-other') + (isToday ? ' fc-cell-today' : '')}>
                          <div className={'fc-cell-num' + (isToday ? ' today' : '')}>{isCurrentMonth ? dayNum : ''}</div>
                          {dayEvents.slice(0, 2).map((ev, ei) => (
                            <div key={ei} className="fc-event" style={{ background: statusEventBg[ev.status] ?? '#eff6ff', color: statusEventText[ev.status] ?? '#1d4ed8' }}>
                              <div className="fc-event-time">{ev.time}</div>
                              <div className="fc-event-title">{ev.title}</div>
                              <span className="fc-event-chip" style={{ background: statusColor[ev.status] + '22', color: statusColor[ev.status] }}>{statusLabel[ev.status] ?? ev.status}</span>
                            </div>
                          ))}
                          {dayEvents.length > 2 && <div className="fc-more">+{dayEvents.length - 2} more</div>}
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  /* List view */
                  <div className="fc-list">
                    {Object.entries(eventsMap).filter(([key]) => key.startsWith(fcYear + '-' + String(fcMonthIdx + 1).padStart(2, '0'))).sort(([a], [b]) => a.localeCompare(b)).map(([key, evs]) => (
                      <div key={key} className="fc-list-group">
                        <div className="fc-list-date">{new Date(key + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
                        {evs.map((ev, ei) => (
                          <div key={ei} className="fc-list-event">
                            <div className="fc-list-time">{ev.time}</div>
                            <div style={{ flex: 1 }}>
                              <div className="fc-list-title">{ev.title}</div>
                            </div>
                            <span className="fc-event-chip" style={{ background: statusColor[ev.status] + '22', color: statusColor[ev.status] }}>{statusLabel[ev.status] ?? ev.status}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                    {Object.keys(eventsMap).filter(k => k.startsWith(fcYear + '-' + String(fcMonthIdx + 1).padStart(2, '0'))).length === 0 && (
                      <div style={{ textAlign: 'center', padding: 60, color: PAGE_GRAY }}>No assessments this month</div>
                    )}
                  </div>
                )}

                {/* Legend */}
                <div className="fc-legend">
                  {[{ color: '#16a34a', label: 'Live Now' }, { color: '#f97316', label: 'Upcoming' }, { color: '#3b82f6', label: 'Scheduled' }, { color: '#10b981', label: 'Completed' }, { color: '#ef4444', label: 'Cancelled' }, { color: '#8b5cf6', label: 'Attempted' }].map(l => (
                    <span key={l.label} className="fc-legend-item"><span className="fc-legend-dot" style={{ background: l.color }} />{l.label}</span>
                  ))}
                </div>
              </div>

              {/* Right sidebar */}
              <div className="fc-sidebar">
                {/* Mini calendar */}
                <div className="fc-mini-cal">
                  <div className="fc-mini-nav">
                    <button onClick={() => setFullCalMonth(new Date(fcYear, fcMonthIdx - 1, 1))}>‹</button>
                    <span>{fullCalMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
                    <button onClick={() => setFullCalMonth(new Date(fcYear, fcMonthIdx + 1, 1))}>›</button>
                  </div>
                  <div className="fc-mini-grid">
                    {['M','T','W','T','F','S','S'].map((d, i) => <div key={i} className="fc-mini-header">{d}</div>)}
                    {Array.from({ length: Math.ceil((startOffset + daysInMonth) / 7) * 7 }).map((_, ci) => {
                      const dn = ci - startOffset + 1
                      const inMonth = dn >= 1 && dn <= daysInMonth
                      const dk = fcYear + '-' + String(fcMonthIdx + 1).padStart(2, '0') + '-' + String(dn).padStart(2, '0')
                      const hasEv = inMonth && !!eventsMap[dk]
                      const isT = dk === todayKey
                      return (
                        <div key={ci} className={'fc-mini-day' + (inMonth ? '' : ' other') + (isT ? ' today' : '') + (hasEv && inMonth ? ' has-ev' : '')}>
                          {inMonth ? dn : ''}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Filters */}
                <div className="fc-side-card">
                  <div className="fc-side-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
                    Filters <button className="fc-clear-btn" onClick={() => { setFcFilterStatus('all'); setFcFilterType('all') }}>Clear</button>
                  </div>
                  <select className="fc-select" value={fcFilterStatus} onChange={e => setFcFilterStatus(e.target.value)}>
                    <option value="all">All Status</option>
                    <option value="live">Live</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="completed">Completed</option>
                  </select>
                  <select className="fc-select" value={fcFilterType} onChange={e => setFcFilterType(e.target.value)}>
                    <option value="all">All Types</option>
                    <option value="mcq">Aptitude Round</option>
                    <option value="coding">Coding Round</option>
                    <option value="tr">Technical Round</option>
                    <option value="hr">HR Interview</option>
                    <option value="english">English Round</option>
                  </select>
                  <button className="fc-apply-btn">Apply Filters</button>
                </div>

                {/* Upcoming assessments */}
                <div className="fc-side-card">
                  <div className="fc-side-title">Upcoming Assessments <span style={{ color: '#ff6b35' }}>({upcomingList.length})</span></div>
                  {upcomingList.map((a, i) => {
                    const s = getAsmStatus(a)
                    const firstRound = (a.rounds ?? [])[0]
                    return (
                      <div key={i} className="fc-upcoming-row">
                        <div className="ap-card-logo" style={{ background: getLogoColor(a.title), width: 34, height: 34, fontSize: 11, flexShrink: 0 }}>{getInitials(a.title)}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="fc-upcoming-title">{a.title}</div>
                          <div className="fc-upcoming-date">
                            {firstRound?.startDateTime ? new Date(firstRound.startDateTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ' · ' + new Date(firstRound.startDateTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '—'}
                          </div>
                        </div>
                        <span className="fc-event-chip" style={{ background: (statusColor[s] ?? '#94a3b8') + '22', color: statusColor[s] ?? '#94a3b8', flexShrink: 0 }}>{statusLabel[s] ?? s}</span>
                      </div>
                    )
                  })}
                </div>

                {/* Quick Actions */}
                <div className="fc-side-card">
                  <div className="fc-side-title">Quick Actions</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button className="fc-quick-btn" onClick={() => {
                      // The most recent exam whose result has been approved
                      const ready = assessments.find(a => isReportReady(a._id))
                      if (!ready) { alert('No report yet — results appear here once they are approved.'); return }
                      setShowFullCalendar(false); openReport(ready)
                    }}>
                      <FaChartBar style={{ fontSize: 13 }} /> View My Results
                    </button>
                    <button className="fc-quick-btn" onClick={() => setShowFullCalendar(false)}>
                      <FaClipboardList style={{ fontSize: 13 }} /> Assessment History
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Assessment Portal List ── */}
      {!isRunning && !selectedAssessment && !reportAssessment && !showFullCalendar && (
        <div className="ap-wrapper">

          {/* Header */}
          <div className="ap-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="ap-header-icon"><AssessmentIcon /></div>
              <div>
                <h1 className="ap-title" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  Assessment Portal
                  {!hasAccess && (
                    <span title="Unlock this module, or subscribe to a full plan" style={{ fontSize: '0.62rem', fontWeight: 800, color: '#ff7a00', background: 'rgba(255,122,0,0.1)', border: '1px solid rgba(255,122,0,0.3)', borderRadius: 20, padding: '3px 10px', letterSpacing: '0.03em' }}>
                      🔒 PREMIUM MODULE
                    </span>
                  )}
                  {modulePurchased && (
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, color: '#166534', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 20, padding: '3px 10px', letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
                      🏆 Unlocked{moduleInfo?.endDate ? ` — valid until ${new Date(moduleInfo.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                    </span>
                  )}
                </h1>
                <p className="ap-subtitle">Explore, attempt and track all your assessments in one place.</p>
              </div>
            </div>

            {!hasAccess && (() => {
              const price6 = (moduleInfo?.plans?.['6months'] ?? 19900) / 100
              const price12 = (moduleInfo?.plans?.['12months'] ?? 34900) / 100
              const betterValue = price12 / 12 < price6 / 6
              const isBusy = buyingPlan === selectedPlan
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 0, background: '#fff', border: '1px solid #f0d9c0', borderRadius: 10, padding: 4, flexShrink: 0 }}>
                  {(['6months', '12months'] as ModulePlan[]).map((plan) => {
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
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: active ? '#ff7a00' : '#999', whiteSpace: 'nowrap' }}>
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
              )
            })()}
          </div>

          {buyError && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 10, padding: '10px 16px', fontSize: 12.5, margin: '14px 28px 0' }}>
              {buyError}
            </div>
          )}

          {linkNotice && (
            <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 12, background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: 10, padding: '12px 16px', fontSize: 13.5, lineHeight: 1.5, margin: '14px 28px 0' }}>
              <span style={{ flex: 1 }}>{linkNotice}</span>
              <button type="button" onClick={() => setLinkNotice('')} aria-label="Close" style={{ border: 0, background: 'none', color: 'inherit', fontSize: 18, lineHeight: 1, padding: 2 }}>×</button>
            </div>
          )}

          {isPending && (
            <div className="ap-pending-banner">
              <LockIcon />
              <span><strong>Enrollment required:</strong> Final assessments are available only for enrolled students. Exams marked <b>Free</b> are open to you now.</span>
            </div>
          )}

          {/* Two-column layout */}
          <div className="ap-layout">
          <div className="ap-main">

          {/* ── Featured Assessment Card ── */}
          {(() => {
            const fa = assessments.find(a => a._id === featuredAsmId)
            if (!fa) {
              // No exam to feature: a friendly animated placeholder instead of an empty white space
              if (loading) return <div className="fa-featured-card fa-feat-empty"><div className="fa-feat-skel" /></div>
              return (
                <div className="fa-featured-card fa-feat-empty">
                  <svg className="fa-empty-art" viewBox="0 0 240 180" role="img" aria-label="No exams scheduled">
                    {/* soft backdrop */}
                    <ellipse cx="120" cy="160" rx="70" ry="8" className="fa-ea-shadow" />
                    <circle cx="120" cy="88" r="70" className="fa-ea-halo" />
                    {/* clipboard (floats) */}
                    <g className="fa-ea-board">
                      <rect x="78" y="36" width="84" height="108" rx="12" className="fa-ea-paper" />
                      <rect x="100" y="28" width="40" height="16" rx="6" className="fa-ea-clip" />
                      {[0, 1, 2].map(i => (
                        <g key={i} transform={`translate(0 ${i * 26})`}>
                          <rect x="92" y="62" width="14" height="14" rx="4" className="fa-ea-box" />
                          <path d="M95 69 l3 3 l6 -7" className={'fa-ea-tick t' + i} />
                          <rect x="114" y="64" width="36" height="5" rx="2.5" className="fa-ea-line" />
                          <rect x="114" y="72" width="24" height="4" rx="2" className="fa-ea-line dim" />
                        </g>
                      ))}
                    </g>
                    {/* calendar badge (drifts) */}
                    <g className="fa-ea-cal">
                      <rect x="150" y="96" width="44" height="40" rx="9" className="fa-ea-cal-bg" />
                      <rect x="150" y="96" width="44" height="12" rx="6" className="fa-ea-cal-top" />
                      <text x="172" y="129" textAnchor="middle" className="fa-ea-cal-txt">?</text>
                    </g>
                    {/* sparkles (twinkle) */}
                    <path d="M58 54 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z" className="fa-ea-spark s1" />
                    <path d="M182 40 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z" className="fa-ea-spark s2" />
                    <path d="M62 120 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2z" className="fa-ea-spark s3" />
                  </svg>
                  <div className="fa-empty-copy">
                    <h3>No exams scheduled yet</h3>
                    <p>When your institute schedules an assessment for you, it will show up here with its date, parts and a countdown.</p>
                    <span className="fa-empty-tip">💡 Keep practising — you'll be ready when it's announced.</span>
                  </div>
                </div>
              )
            }
            const faRounds: Round[] = fa.rounds ?? []
            const faProgress = studentProgressMap[fa._id]
            const faResult = resultsMap[fa._id]
            const faCompletedTypes = faProgress?.completedRounds ?? []
            const faApprovedTypes = faResult?.roundResults?.map((r: any) => r.roundType) ?? []
            const faDoneTypes = faApprovedTypes.length > 0 ? faApprovedTypes : faCompletedTypes
            const faAllDone = faRounds.length > 0 && faDoneTypes.length >= faRounds.length
            const faLogo = getLogoColor(fa.title)
            const faInitials = getInitials(fa.title)
            const now2 = new Date()
            const faStatus = getAsmStatus(fa)
            const faStartedAt = faCompletedTypes.length > 0 ? faRounds.find(r => r.roundType === faCompletedTypes[0])?.startDateTime : faRounds[0]?.startDateTime
            // One sitting: the exam is started/continued as a whole, never part by part
            const faCombined = fa.format === 'combined'
            const faNextPart = faRounds.find(r => !faCompletedTypes.includes(r.roundType))
            const faOpen = !!faNextPart?.startDateTime && !!faNextPart?.endDateTime
              && now2 >= new Date(faNextPart.startDateTime) && now2 <= new Date(faNextPart.endDateTime)
            const faCloseIn = faCombined && faOpen && faNextPart?.endDateTime
              ? Math.max(0, Math.floor((new Date(faNextPart.endDateTime).getTime() - now2.getTime()) / 1000))
              : 0
            const partLabel = (type: string, idx: number) =>
              faCombined ? `Part ${PART_LETTERS[idx]} · ${getBaseRoundLabel(type)}` : getBaseRoundLabel(type)
            return (
              <div className="fa-featured-card">
                {/* Header row */}
                <div className="fa-feat-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div className="fa-feat-logo" style={{ background: faLogo }}>{faInitials}</div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h2 className="fa-feat-title">{fa.title}</h2>
                        {fa.isFree && <span className="fa-free-badge" title="Free exam — no purchase needed">Free</span>}
                        <span className={'fa-feat-badge ' + faStatus}>{faStatus === 'live' ? 'Live Now' : faStatus === 'completed' ? 'Completed' : faStatus === 'past' ? 'Ended' : 'Upcoming'}</span>
                      </div>
                      <div className="fa-feat-meta">
                        <span><FaListUl style={{ marginRight: 4 }} /> {faCombined ? `${faRounds.length} parts · one sitting` : `Total Rounds: ${faRounds.length}`}</span>
                        {faCloseIn > 0 && (
                          <span style={{ color: '#c2410c', fontWeight: 700 }}>
                            <FaClock style={{ marginRight: 4 }} /> Closes in {Math.floor(faCloseIn / 3600)}h {String(Math.floor((faCloseIn % 3600) / 60)).padStart(2, '0')}m
                          </span>
                        )}
                        {faStartedAt && <span><FaCalendarAlt style={{ marginRight: 4 }} /> Started on: {new Date(faStartedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>}
                      </div>
                    </div>
                  </div>
                  {faCombined && faOpen && !(isPending && !fa.isFree) ? (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {faCompletedTypes.length > 0 && (isReportReady(fa._id) ? (
                        <button className="fa-feat-details-btn" style={{ color: '#ea580c', borderColor: '#fed7aa', background: '#fff7ed' }} onClick={() => openReport(fa)}>
                          <FaChartBar style={{ marginRight: 6 }} /> View Report
                        </button>
                      ) : <UnderReviewBadge />)}
                      <button className="fa-feat-start-btn" onClick={() => handleSelectAssessment(fa)}>
                        <FaPlay style={{ marginRight: 7, fontSize: 11 }} /> {faCompletedTypes.length > 0 ? 'Finish Submitting' : 'Start Exam'}
                      </button>
                    </div>
                  ) : faCompletedTypes.length > 0 ? (
                    isReportReady(fa._id) ? (
                      <button className="fa-feat-details-btn" style={{ color: '#ea580c', borderColor: '#fed7aa', background: '#fff7ed' }} onClick={() => openReport(fa)}>
                        <FaChartBar style={{ marginRight: 6 }} /> View Report
                      </button>
                    ) : <UnderReviewBadge />
                  ) : (
                    <button className="fa-feat-details-btn" onClick={() => handleSelectAssessment(fa)}>View Details</button>
                  )}
                </div>

                {/* Round Progress */}
                <div className="fa-feat-rounds-label">{faCombined ? 'Exam Parts' : 'Round Progress'}</div>
                <div className="fa-feat-rounds" style={{
                  justifyContent: faRounds.length === 1 ? 'center' : 'space-between',
                }}>
                  {faRounds.map((r, idx) => {
                    const s = r.startDateTime ? new Date(r.startDateTime) : null
                    const e = r.endDateTime ? new Date(r.endDateTime) : null
                    const isCompleted = faCompletedTypes.includes(r.roundType)
                    const inWindow = !isCompleted && s && e && now2 >= s && now2 <= e
                    const isLive = inWindow
                    const isScheduled = !isCompleted && !inWindow && s && now2 < s
                    const roundResult = faResult?.roundResults?.find((rr: any) => rr.roundType === r.roundType)
                    const roundSt = isCompleted ? 'completed' : isLive ? 'live' : isScheduled ? 'scheduled' : 'ended'
                    const isEnded = !isCompleted && !inWindow && !isScheduled
                    return (
                      <React.Fragment key={r.roundType}>
                        <div className={'fa-round-card ' + roundSt + (isCompleted && roundResult && !roundResult.passed ? ' fail' : '')}
                          style={faRounds.length === 1 ? { width: '360px', minWidth: '360px', maxWidth: '360px' } : { flex: 1, width: 'auto', minWidth: 0, maxWidth: 'none' }}>
                          {/* Floating circle badge — positioned above the card border */}
                          <div className={'fa-round-num ' + roundSt}>
                            {isCompleted ? <FaCheckCircle style={{ fontSize: 15 }} /> : faCombined ? PART_LETTERS[idx] : idx + 1}
                          </div>

                          <div className="fa-round-name">{partLabel(r.roundType, idx)}</div>

                          {isCompleted && (
                            <>
                              <div className="fa-round-status-badge completed">
                                <FaCheckCircle style={{ marginRight: 4, fontSize: 10 }} /> Completed
                              </div>
                              {roundResult ? (
                                <>
                                  {/* Result | Score side by side (same layout as the scheduled cards), date on one line */}
                                  <div className="fa-round-split-row">
                                    <div className="fa-round-split-col">
                                      <div className="fa-round-date-label">Result</div>
                                      <div className={'fa-round-verdict ' + (roundResult.passed ? 'pass' : 'fail')}>
                                        {roundResult.passed ? 'PASS' : 'FAIL'}
                                      </div>
                                    </div>
                                    <div className="fa-round-split-divider" />
                                    <div className="fa-round-split-col">
                                      <div className="fa-round-date-label">Score</div>
                                      <div className={'fa-round-score-val ' + (roundResult.passed ? 'pass' : 'fail')}>
                                        {Math.round(roundResult.percentage)}%
                                      </div>
                                    </div>
                                  </div>
                                  {roundResult.completedAt && (
                                    <div className="fa-round-date fa-round-date-inline">
                                      Completed on {new Date(roundResult.completedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <div className="fa-round-review-badge">Under Review</div>
                              )}
                            </>
                          )}

                          {isLive && faCombined && (
                            <>
                              <div className="fa-round-status-badge live">
                                <span className="fa-live-dot" />Open
                              </div>
                              <div style={{ marginTop: 10, fontSize: 14, fontWeight: 700, color: 'var(--dash-text, #0f172a)' }}>
                                {r.pickCount ? `${r.pickCount} question${r.pickCount === 1 ? '' : 's'}` : ''}{r.timeSeconds ? ` · ${Math.round(r.timeSeconds / 60)} min` : ''}
                              </div>
                              <div style={{ marginTop: 6, fontSize: 12, color: 'var(--dash-gray, #64748b)' }}>
                                {faCompletedTypes.length > 0 ? 'Opens when you continue the exam' : 'Opens when you start the exam'}
                              </div>
                            </>
                          )}

                          {isLive && !faCombined && (() => {
                            const remaining = e ? Math.max(0, Math.floor((e.getTime() - now2.getTime()) / 1000)) : 0
                            const h = Math.floor(remaining / 3600), m = Math.floor((remaining % 3600) / 60), sec = remaining % 60
                            return (
                              <>
                                <div className="fa-round-status-badge live">
                                  <span className="fa-live-dot" />Live
                                </div>
                                <div className="fa-round-timer">
                                  <div className="fa-timer-unit">
                                    <span className="fa-timer-val">{String(h).padStart(2, '0')}</span>
                                    <span className="fa-timer-lbl">Hrs</span>
                                  </div>
                                  <span className="fa-round-timer-colon">:</span>
                                  <div className="fa-timer-unit">
                                    <span className="fa-timer-val">{String(m).padStart(2, '0')}</span>
                                    <span className="fa-timer-lbl">Mins</span>
                                  </div>
                                  <span className="fa-round-timer-colon">:</span>
                                  <div className="fa-timer-unit">
                                    <span className="fa-timer-val">{String(sec).padStart(2, '0')}</span>
                                    <span className="fa-timer-lbl">Secs</span>
                                  </div>
                                </div>
                                <button className="fa-round-start-btn" onClick={() => handleSelectAssessment(fa)}>Start Now</button>
                              </>
                            )
                          })()}

                          {isScheduled && (() => {
                            const remaining = Math.max(0, Math.floor((s!.getTime() - now2.getTime()) / 1000))
                            const d = Math.floor(remaining / 86400)
                            const h = Math.floor((remaining % 86400) / 3600)
                            const m = Math.floor((remaining % 3600) / 60)
                            const sec = remaining % 60
                            return (
                              <>
                                <div className="fa-round-status-badge scheduled">Scheduled</div>
                                <div className="fa-round-split-row">
                                  <div className="fa-round-split-col">
                                    <div className="fa-round-date-label">Date &amp; Time</div>
                                    <div className="fa-round-date-value">
                                      {s!.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                      <span className="fa-round-time-inline">{s!.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                                    </div>
                                  </div>
                                  <div className="fa-round-split-divider" />
                                  <div className="fa-round-split-col">
                                    <div className="fa-round-date-label">Starts in</div>
                                    <div className="fa-round-timer scheduled compact">
                                      {d > 0 && (
                                        <>
                                          <div className="fa-timer-unit">
                                            <span className="fa-timer-val">{d}</span>
                                            <span className="fa-timer-lbl">{d === 1 ? 'Day' : 'Days'}</span>
                                          </div>
                                          <span className="fa-round-timer-colon">:</span>
                                        </>
                                      )}
                                      <div className="fa-timer-unit">
                                        <span className="fa-timer-val">{String(h).padStart(2, '0')}</span>
                                        <span className="fa-timer-lbl">Hrs</span>
                                      </div>
                                      <span className="fa-round-timer-colon">:</span>
                                      <div className="fa-timer-unit">
                                        <span className="fa-timer-val">{String(m).padStart(2, '0')}</span>
                                        <span className="fa-timer-lbl">Mins</span>
                                      </div>
                                      <span className="fa-round-timer-colon">:</span>
                                      <div className="fa-timer-unit">
                                        <span className="fa-timer-val">{String(sec).padStart(2, '0')}</span>
                                        <span className="fa-timer-lbl">Secs</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                <button className="fa-round-details-btn" onClick={() => handleSelectAssessment(fa)}>View Details</button>
                              </>
                            )
                          })()}

                          {isEnded && (
                            <>
                              <div className="fa-round-status-badge ended">Not Attended</div>
                              <div className="fa-round-verdict fail">ABSENT</div>
                              <div className="fa-round-score">Score</div>
                              <div className="fa-round-score-val fail">0/{r.pickCount ?? 0}</div>
                              {e && (
                                <div className="fa-round-date">
                                  Completed on<br />
                                  {e.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                        {idx < faRounds.length - 1 && (
                          <div className="fa-round-arrow">
                            <svg width="56" height="16" viewBox="0 0 56 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <line x1="2" y1="8" x2="42" y2="8" stroke={PAGE_GRAY} strokeWidth="5" strokeDasharray="6 3" strokeLinecap="round" />
                              <polyline points="38,2 52,8 38,14" stroke={PAGE_GRAY} strokeWidth="5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
                            </svg>
                          </div>
                        )}
                      </React.Fragment>
                    )
                  })}
                  {/* Animated result once every part has its result */}
                  {(() => {
                    const rr: any[] = faResult?.roundResults ?? []
                    if (!faAllDone || faRounds.length === 0 || !faRounds.every(r => rr.some(x => x.roundType === r.roundType))) return null
                    const st = String(faResult?.status || '').toLowerCase()
                    const passed = st === 'passed' || st === 'pass' ? true
                      : st === 'failed' || st === 'fail' ? false
                      : rr.every(x => x.passed)
                    return <ExamVerdictArt passed={passed} />
                  })()}
                </div>
              </div>
            )
          })()}

          </div>{/* closes ap-main */}

          {/* hidden old content */}
          <div style={{ display: 'none' }}>
              {/* Stats row */}
              <div className="ap-stats-row">
                {[
                  { icon: <FaCalendarAlt />, bg: '#ede9fe', iconBg: '#7c3aed', label: 'Upcoming',  sub: 'Assessments', value: stats.upcoming },
                  { icon: <FaCheckCircle />, bg: '#dcfce7', iconBg: '#16a34a', label: 'Completed', sub: 'Assessments', value: stats.completed },
                  { icon: <FaTrophy />,      bg: '#fef9c3', iconBg: '#ca8a04', label: 'Passed',    sub: 'Assessments', value: stats.passed },
                ].map(s => (
                  <div key={s.label} className="ap-stat-card">
                    <div className="ap-stat-icon" style={{ background: s.bg, color: s.iconBg }}>{s.icon}</div>
                    <div>
                      <div className="ap-stat-num">{s.value}</div>
                      <div className="ap-stat-lbl">{s.label}</div>
                      <div className="ap-stat-sub">{s.sub}</div>
                    </div>
                  </div>
                ))}
                <div className="ap-stat-card">
                  <div className="ap-stat-icon" style={{ background: '#fff7ed', color: '#ea580c' }}><FaChartBar /></div>
                  <div>
                    <div className="ap-stat-num">{stats.avgScore}%</div>
                    <div className="ap-stat-lbl">Average Score</div>
                    <div className="ap-stat-sub">Overall</div>
                  </div>
                </div>
                <div className="ap-stat-card">
                  <div className="ap-stat-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}><FaBullseye /></div>
                  <div>
                    <div className="ap-stat-num">{stats.placementReady}%</div>
                    <div className="ap-stat-lbl">Placement Ready</div>
                    <div className="ap-stat-sub">Keep it up!</div>
                  </div>
                </div>
              </div>

              {/* Filter bar */}
              <div className="ap-filter-bar">
                <div className="ap-filter-tabs">
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'upcoming', label: 'Upcoming' },
                    { key: 'live', label: 'Live Now' },
                    { key: 'today', label: 'Today' },
                    { key: 'tomorrow', label: 'Tomorrow' },
                    { key: 'thisweek', label: 'This Week' },
                    { key: 'completed', label: 'Completed' },
                  ].map(f => (
                    <button key={f.key} className={'ap-tab' + (activeFilter === f.key ? ' active' : '')} onClick={() => { setActiveFilter(f.key); setCurrentPage(1) }}>
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="ap-filter-right">
                  <select value={sortBy} onChange={e => setSortBy(e.target.value as 'latest' | 'oldest')} className="ap-sort-select">
                    <option value="latest">Sort by: Latest first</option>
                    <option value="oldest">Sort by: Oldest first</option>
                  </select>
                  <button className="ap-filter-icon-btn"><FaCog style={{ marginRight: 5 }} /> Filters</button>
                </div>
              </div>

              {/* Cards */}
              {assessments.length === 0 ? (
                <div className="ap-empty"><AssessmentIcon /><h3>No assessments available</h3><p>Check back later</p></div>
              ) : filteredAssessments.length === 0 ? (
                <div className="ap-empty"><AssessmentIcon /><h3>No assessments match this filter</h3></div>
              ) : (() => {
                const totalPages = Math.ceil(filteredAssessments.length / PAGE_SIZE)
                const pagedAssessments = filteredAssessments.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
                return (<>{pagedAssessments.map(assessment => {
                const asmStatus = getAsmStatus(assessment)
                const progress   = studentProgressMap[assessment._id]
                const rounds     = assessment.rounds ?? []
                const firstRound = rounds[0]
                const totalDuration = rounds.reduce((s, r) => s + (r.timeSeconds ?? 0), 0)
                const logoColor  = getLogoColor(assessment.title)
                const initials   = getInitials(assessment.title)
                const countdown  = asmStatus === 'upcoming' ? getCountdown(firstRound?.startDateTime) : null
                const now        = new Date()
                const liveRound  = rounds.find(r => { const s = r.startDateTime ? new Date(r.startDateTime) : null; const e = r.endDateTime ? new Date(r.endDateTime) : null; return s && e && now >= s && now <= e })
                const result     = resultsMap[assessment._id]

                // Derive the currently active / next pending round for the info bar
                const completedRoundKeys = progress?.completedRounds ?? []
                const activeRoundObj = liveRound
                const lastCompletedRound = completedRoundKeys.length > 0
                  ? rounds.find(r => r.roundType === completedRoundKeys[completedRoundKeys.length - 1])
                  : null

                return (
                  <div key={assessment._id} className={['ap-card', isPending && !assessment.isFree ? 'ap-disabled' : '', asmStatus === 'live' ? 'ap-card-live' : ''].filter(Boolean).join(' ')}>
                    {/* Main row */}
                    <div style={{ display: 'flex', alignItems: 'center', padding: '18px 24px', gap: 18 }}>
                      {/* Logo */}
                      <div className="ap-card-logo" style={{ background: logoColor, flexShrink: 0 }}>{initials}</div>

                      {/* Info */}
                      <div className="ap-card-info">
                        <div className="ap-card-title-row">
                          <h3 className="ap-card-title">{assessment.title}</h3>
                          {assessment.isFree && <span className="fa-free-badge" title="Free exam — no purchase needed">Free</span>}
                          <span className={'ap-status-chip ap-status-' + asmStatus}>
                            {asmStatus === 'live' ? <>Live Now</> : asmStatus === 'completed' ? <><FaCheckCircle style={{ marginRight: 4 }} />Completed</> : asmStatus === 'past' ? <><FaTimesCircle style={{ marginRight: 4 }} />Ended</> : <><FaCalendarAlt style={{ marginRight: 4 }} />Scheduled</>}
                          </span>
                        </div>
                        <div className="ap-card-meta-row">
                          {firstRound?.startDateTime && <span><FaCalendarAlt /> {new Date(firstRound.startDateTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>}
                          {firstRound?.startDateTime && <span><FaClock /> {new Date(firstRound.startDateTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>}
                          {totalDuration > 0 && <span><FaStopwatch /> {Math.round(totalDuration / 60)} Mins</span>}
                        </div>
                        {rounds.length > 0 && (
                          <div className="ap-card-rounds">
                            <div className="ap-rounds-label">Rounds :</div>
                            <div className="ap-rounds-chips">
                              {rounds.map(r => {
                                const isDone = completedRoundKeys.includes(r.roundType)
                                const isLiveRound = asmStatus === 'live' && liveRound?.roundType === r.roundType
                                const iconColor = isDone || isLiveRound ? '#16a34a' : '#3b82f6'
                                const chipIcons: Record<string, React.ReactNode> = {
                                  aptitude: <FaChartBar style={{ fontSize: 9, color: iconColor }} />,
                                  mcq:      <FaChartBar style={{ fontSize: 9, color: iconColor }} />,
                                  coding:   <FaClipboardList style={{ fontSize: 9, color: iconColor }} />,
                                  tr:       <FaGraduationCap style={{ fontSize: 9, color: iconColor }} />,
                                  hr:       <FaUser style={{ fontSize: 9, color: iconColor }} />,
                                  english:  <FaClipboardList style={{ fontSize: 9, color: iconColor }} />,
                                }
                                const chipDate = !isDone && !isLiveRound && r.startDateTime
                                  ? new Date(r.startDateTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                  : null
                                return (
                                  <span key={r.roundType} className={'ap-round-chip' + (isDone ? ' done' : '') + (isLiveRound ? ' live-round' : '')}>
                                    <span className="ap-chip-name">
                                      {chipIcons[r.roundType] ?? <FaCircle style={{ fontSize: 7 }} />}
                                      {getRoundLabel(r.roundType)}
                                    </span>
                                    {isDone && <span className="ap-chip-sub done">Completed</span>}
                                    {isLiveRound && <span className="ap-chip-sub live">Live Now</span>}
                                    {!isDone && !isLiveRound && chipDate && <span className="ap-chip-sub upcoming">{chipDate}</span>}
                                    {!isDone && !isLiveRound && !chipDate && <span className="ap-chip-sub upcoming">Upcoming</span>}
                                  </span>
                                )
                              })}
                            </div>
                          </div>
                        )}
                      </div>{/* end ap-card-info */}

                      {/* Timer / Score */}
                      <div className="ap-card-timer">
                        {asmStatus === 'upcoming' && countdown && (
                          <div className="ap-starts-timer-box">
                            <div className="ap-starts-timer-label">Starts In</div>
                            <div className="ap-countdown">
                              <div className="ap-live-unit">
                                <span>{String(countdown.days).padStart(2,'0')}</span>
                                <span className="ap-cd-unit-lbl">Days</span>
                              </div>
                              <span className="ap-cd-sep">:</span>
                              <div className="ap-live-unit">
                                <span>{String(countdown.hrs).padStart(2,'0')}</span>
                                <span className="ap-cd-unit-lbl">Hrs</span>
                              </div>
                              <span className="ap-cd-sep">:</span>
                              <div className="ap-live-unit">
                                <span>{String(countdown.mins).padStart(2,'0')}</span>
                                <span className="ap-cd-unit-lbl">Mins</span>
                              </div>
                            </div>
                          </div>
                        )}
                        {asmStatus === 'live' && (
                          <div className="ap-live-timer-box">
                            <div className="ap-live-timer-label">Live</div>
                            {(() => {
                              const el = liveRound?.startDateTime ? Math.max(0, Math.floor((Date.now() - new Date(liveRound.startDateTime!).getTime()) / 1000)) : 0
                              const h = Math.floor(el/3600), m = Math.floor((el%3600)/60), s = el%60
                              return (
                                <div className="ap-live-countdown">
                                  <div className="ap-live-unit">
                                    <span className="ap-live-num">{String(h).padStart(2,'0')}</span>
                                    <span className="ap-live-lbl">Hrs</span>
                                  </div>
                                  <span className="ap-live-sep">:</span>
                                  <div className="ap-live-unit">
                                    <span className="ap-live-num">{String(m).padStart(2,'0')}</span>
                                    <span className="ap-live-lbl">Mins</span>
                                  </div>
                                  <span className="ap-live-sep">:</span>
                                  <div className="ap-live-unit">
                                    <span className="ap-live-num">{String(s).padStart(2,'0')}</span>
                                    <span className="ap-live-lbl">Secs</span>
                                  </div>
                                </div>
                              )
                            })()}
                          </div>
                        )}
                        {asmStatus === 'completed' && (
                          (result?.approved || (result && !result.approved)) ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                                <div className="ap-timer-label">Score</div>
                                <div style={{ position: 'relative', width: 62, height: 62, flexShrink: 0 }}>
                                  <svg width="62" height="62" viewBox="0 0 62 62">
                                    <circle cx="31" cy="31" r="26" fill="none" stroke="#e2e8f0" strokeWidth="5"/>
                                    {result?.approved && (
                                      <circle cx="31" cy="31" r="26" fill="none"
                                        stroke={result.status === 'passed' ? '#22c55e' : '#ef4444'}
                                        strokeWidth="5" strokeLinecap="round"
                                        strokeDasharray={String(2 * Math.PI * 26)}
                                        strokeDashoffset={String(2 * Math.PI * 26 * (1 - Math.round(result.percentage) / 100))}
                                        transform="rotate(-90 31 31)"
                                      />
                                    )}
                                  </svg>
                                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                                    {result?.approved ? `${Math.round(result.percentage)}%` : '0%'}
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                                <div className="ap-timer-label">Result</div>
                                {result?.approved ? (
                                  <span className={'ap-result-badge ' + (result.status === 'passed' ? 'pass' : 'fail')}>
                                    {result.status === 'passed' ? 'PASS' : 'FAIL'}
                                  </span>
                                ) : (
                                  <span className="ap-result-badge" style={{ background: '#fef3c7', color: '#d97706', border: '1px solid #fcd34d', fontSize: 10, padding: '3px 8px', whiteSpace: 'nowrap' }}>
                                    Under Review
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : <div className="ap-timer-label" style={{ color: '#22c55e', display: 'flex', alignItems: 'center', gap: 4 }}><FaCheckCircle /> Completed</div>
                        )}
                        {asmStatus === 'upcoming' && !countdown && (
                          <div className="ap-timer-label" style={{ color: '#94a3b8' }}>Upcoming</div>
                        )}
                        {asmStatus === 'past' && (
                          <div className="ap-timer-label" style={{ color: '#ef4444' }}>Ended</div>
                        )}
                      </div>

                      {/* Action */}
                      <div className="ap-card-action">
                        {(() => {
                          const approvedRoundTypes = result?.roundResults?.map((r: any) => r.roundType) ?? []
                          const doneTypes = approvedRoundTypes.length > 0 ? approvedRoundTypes : completedRoundKeys
                          const pendingRounds = rounds.filter(r => !doneTypes.includes(r.roundType))
                          const allRoundsDone = rounds.length > 0 && pendingRounds.length === 0
                          const hasLiveIncomplete = pendingRounds.some(r => {
                            const s = r.startDateTime ? new Date(r.startDateTime) : null
                            const e = r.endDateTime ? new Date(r.endDateTime) : null
                            return s && e && now >= s && now <= e
                          })
                          if (isPending && !assessment.isFree) return <button className="ap-btn ap-btn-disabled" disabled><LockIcon /> Enroll</button>
                          if (hasLiveIncomplete) return <button className="ap-btn ap-btn-start" onClick={() => handleSelectAssessment(assessment)}><FaPlay style={{ marginRight: 5 }} />Start Assessment</button>
                          if (allRoundsDone && isReportReady(assessment._id)) return <button className="ap-btn ap-btn-report" onClick={() => openReport(assessment)}>View Report</button>
                          if (asmStatus === 'live') return <button className="ap-btn ap-btn-start" onClick={() => handleSelectAssessment(assessment)}><FaPlay style={{ marginRight: 5 }} />Start Assessment</button>
                          return <button className="ap-btn ap-btn-details" onClick={() => handleSelectAssessment(assessment)}>View Details</button>
                        })()}
                      </div>
                    </div>

                    {/* Info bar */}
                    {asmStatus === 'live' && lastCompletedRound && activeRoundObj && (
                      <div className="ap-info-bar">
                        <FaCheckCircle style={{ color: '#16a34a', fontSize: 13, flexShrink: 0 }} />
                        <span>{getRoundLabel(lastCompletedRound.roundType)} completed. You are now in <strong>{getRoundLabel(activeRoundObj.roundType)}</strong>.</span>
                      </div>
                    )}
                    {asmStatus === 'upcoming' && lastCompletedRound && (() => {
                      const nextRound = rounds.find(r => !completedRoundKeys.includes(r.roundType))
                      const nextDate = nextRound?.startDateTime ? new Date(nextRound.startDateTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : null
                      return nextRound ? (
                        <div className="ap-info-bar">
                          <FaCheckCircle style={{ color: '#16a34a', fontSize: 13, flexShrink: 0 }} />
                          <span>{getRoundLabel(lastCompletedRound.roundType)} round completed. Next round (<strong>{getRoundLabel(nextRound.roundType)}</strong>) {nextDate ? ('is scheduled on ' + nextDate + '.') : 'will be scheduled soon.'}</span>
                        </div>
                      ) : null
                    })()}
                    {completedRoundKeys.length > 0 && (
                      <div className="ap-info-bar">
                        {(() => {
                          // Use approved roundResults length vs total exam rounds for accuracy
                          const approvedTypes = result?.roundResults?.map((r: any) => r.roundType) ?? []
                          const doneTypes = approvedTypes.length > 0 ? approvedTypes : completedRoundKeys
                          const pendingRounds = rounds.filter(r => !doneTypes.includes(r.roundType))
                          const allRoundsDone = rounds.length > 0 && pendingRounds.length === 0
                          if (!allRoundsDone && pendingRounds.length > 0) {
                            const nextPending = pendingRounds[0]
                            return <><FaCheckCircle style={{ color: '#16a34a', fontSize: 13, flexShrink: 0 }} /><span>{doneTypes.map(getRoundLabel).join(', ')} completed. <strong>{getRoundLabel(nextPending.roundType)}</strong> is pending — start it when it's live.</span></>
                          }
                          if (result?.approved && result.status === 'passed') return <><FaCheckCircle style={{ color: '#16a34a', fontSize: 13, flexShrink: 0 }} /><span>All rounds completed. Congratulations! You passed this assessment.</span></>
                          if (result && !result.approved) return <><FaSync style={{ color: '#f59e0b', fontSize: 13, flexShrink: 0 }} /><span>Your submission is <strong>under review</strong>. Results will be declared after admin approval.</span></>
                          return <><FaCheckCircle style={{ color: '#16a34a', fontSize: 13, flexShrink: 0 }} /><span>All rounds completed. Results will be declared after admin review.</span></>
                        })()}
                      </div>
                    )}
                  </div>
                )
              })}
                {totalPages > 1 && (
                  <div className="ap-pagination">
                    <button className="ap-page-btn" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>‹ Prev</button>
                    {Array.from({ length: totalPages }).map((_, i) => (
                      <button key={i} className={'ap-page-btn ap-page-num' + (currentPage === i + 1 ? ' active' : '')} onClick={() => setCurrentPage(i + 1)}>{i + 1}</button>
                    ))}
                    <button className="ap-page-btn" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}>Next ›</button>
                  </div>
                )}
              </>)
              })()}
          </div>{/* closes hidden old content */}

            {/* Right sidebar */}
            <div className="ap-sidebar">

              {/* Calendar */}
              <div className="ap-cal-card">
                <div className="ap-cal-header">
                  <button className="ap-cal-nav" onClick={() => setCalendarMonth(m => new Date(m.getFullYear(), m.getMonth()-1,1))}>‹</button>
                  <span className="ap-cal-month">{calendarMonth.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</span>
                  <button className="ap-cal-nav" onClick={() => setCalendarMonth(m => new Date(m.getFullYear(), m.getMonth()+1,1))}>›</button>
                </div>
                <div className="ap-cal-grid">
                  {['MON','TUE','WED','THU','FRI','SAT','SUN'].map(d => <div key={d} className="ap-cal-dow">{d}</div>)}
                  {calDays.map((cell, i) => (
                    <div key={i} className={['ap-cal-day', !cell.day ? 'empty' : '', cell.isToday ? 'today' : '', cell.hasAssessment ? 'has-asm' : ''].filter(Boolean).join(' ')}>
                      {cell.day}
                    </div>
                  ))}
                </div>
                {/* Exam days are marked in the grid; the legend explains the colours */}
                <div className="ap-cal-legend">
                  <span><i className="is-exam" /> Exam day</span>
                  <span><i className="is-today" /> Today</span>
                </div>
                <button className="ap-cal-view-all" onClick={() => { setShowFullCalendar(true); setFullCalMonth(new Date(calendarMonth)) }}>View Full Calendar <span style={{ fontSize: 15 }}>→</span></button>
              </div>

            </div>
          </div>

          {/* Full-width assessments table, below the featured card and calendar */}
          <div className="ap-table-full">
          {/* ── All Assessments Table ── */}
          {(() => {
            const tblTotalPages = Math.ceil(filteredAssessments.length / PAGE_SIZE)
            const tblPaged = filteredAssessments.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
            return (
          <div className="fa-table-section">
            <div className="fa-table-header-row">
              <div className="fa-table-title">All Assessments by Company</div>
              <div className="fa-tbl-filters">
                {[
                  { key: 'all',       label: 'All' },
                  { key: 'live',      label: 'Live' },
                  { key: 'upcoming',  label: 'Upcoming' },
                  { key: 'completed', label: 'Completed' },
                  { key: 'today',     label: 'Today' },
                  { key: 'tomorrow',  label: 'Tomorrow' },
                  { key: 'thisweek',  label: 'This Week' },
                ].map(f => (
                  <button
                    key={f.key}
                    className={'fa-tbl-filter-btn' + (activeFilter === f.key ? ' active' : '')}
                    onClick={() => { setActiveFilter(f.key); setCurrentPage(1) }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <table className="fa-asm-table">
              <thead>
                <tr>
                  <th>Company / Assessment</th>
                  <th>Access</th>
                  <th>Rounds</th>
                  <th>Progress</th>
                  <th>Your Score</th>
                  <th>Status</th>
                  <th>Next Round / Action</th>
                </tr>
              </thead>
              <tbody>
                {tblPaged.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <div className="fa-tbl-empty">
                        <div className="fa-tbl-empty-icon">📋</div>
                        <div className="fa-tbl-empty-title">No Assessments Scheduled</div>
                        <div className="fa-tbl-empty-sub">
                          {activeFilter === 'all'
                            ? 'You have no assessments at this time. Check back later.'
                            : `No assessments match the "${activeFilter}" filter.`}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
                {tblPaged.map(assessment => {
                  const asmStatus = getAsmStatus(assessment)
                  const progress = studentProgressMap[assessment._id]
                  const result = resultsMap[assessment._id]
                  const aRounds: Round[] = assessment.rounds ?? []
                  const completedTypes = progress?.completedRounds ?? []
                  const approvedTypes = result?.roundResults?.map((r: any) => r.roundType) ?? []
                  const doneTypes = approvedTypes.length > 0 ? approvedTypes : completedTypes
                  const logoColor = getLogoColor(assessment.title)
                  const initials = getInitials(assessment.title)
                  const isFeatured = assessment._id === featuredAsmId
                  const now3 = new Date()
                  const liveRound3 = aRounds.find(r => { const s = r.startDateTime ? new Date(r.startDateTime) : null; const e = r.endDateTime ? new Date(r.endDateTime) : null; return s && e && now3 >= s && now3 <= e && !doneTypes.includes(r.roundType) })
                  const nextRound = aRounds.find(r => !doneTypes.includes(r.roundType))
                  const score = result?.approved && result.percentage != null ? `${Math.round(result.percentage)}%` : '—'
                  const hasAnyCompleted = completedTypes.length > 0
                  return (
                    <tr
                      key={assessment._id}
                      className={'fa-asm-row' + (isFeatured ? ' selected' : '')}
                      onClick={() => setFeaturedAsmId(assessment._id)}
                    >
                      {/* Company / Assessment */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div className="fa-tbl-logo" style={{ background: logoColor }}>{initials}</div>
                          <div className="fa-tbl-name">{assessment.title}</div>
                        </div>
                      </td>

                      {/* Access */}
                      <td>
                        {assessment.isFree
                          ? <span className="fa-access-pill public" title="Anyone can take this exam — no purchase needed">Free</span>
                          : <span className="fa-access-pill private" title="Only for students who purchased Final Assessment">Paid</span>}
                      </td>

                      {/* Rounds */}
                      <td className="fa-tbl-rounds">{aRounds.length} Round{aRounds.length !== 1 ? 's' : ''}</td>

                      {/* Progress dots with connecting lines */}
                      <td>
                        <div className="fa-progress-dots">
                          {aRounds.map((r, i) => {
                            const done = doneTypes.includes(r.roundType)
                            const live = !done && liveRound3?.roundType === r.roundType
                            return (
                              <React.Fragment key={i}>
                                <div className={'fa-prog-dot' + (done ? ' done' : live ? ' live' : '')} title={getRoundLabel(r.roundType)}>
                                  {done ? <FaCheckCircle style={{ fontSize: 10 }} /> : getRoundLabel(r.roundType).charAt(0)}
                                </div>
                                {i < aRounds.length - 1 && (
                                  <div className={'fa-prog-line' + (done ? ' done' : '')} />
                                )}
                              </React.Fragment>
                            )
                          })}
                        </div>
                      </td>

                      {/* Your Score */}
                      <td className="fa-tbl-score">
                        {result?.approved && result.percentage != null
                          ? <span style={{ fontWeight: 700, color: result.status === 'passed' ? '#16a34a' : '#ef4444' }}>{Math.round(result.percentage)}%</span>
                          : <span style={{ color: PAGE_GRAY }}>—</span>}
                      </td>

                      {/* Status chip */}
                      <td>
                        <span className={'fa-status-chip ' + asmStatus}>
                          {asmStatus === 'live' ? 'Live' : asmStatus === 'completed' ? 'Completed' : asmStatus === 'past' ? 'Ended' : 'Upcoming'}
                        </span>
                      </td>

                      {/* Next Round / Action */}
                      <td>
                        {isPending && !assessment.isFree ? (
                          <span className="fa-tbl-action locked" title="Your profile is awaiting admin approval">
                            <LockIcon /> Enrollment Required
                          </span>
                        ) : liveRound3 && !doneTypes.includes(liveRound3.roundType) ? (
                          <span className="fa-tbl-action live" onClick={e => { e.stopPropagation(); handleSelectAssessment(assessment) }}>
                            {assessment.format === 'combined'
                              ? (completedTypes.length > 0 ? 'Finish submitting' : 'Start exam')
                              : <>Resume {getBaseRoundLabel(liveRound3.roundType)}</>} <FaChevronRight className="fa-tbl-chevron" />
                          </span>
                        ) : hasAnyCompleted && !nextRound ? (
                          isReportReady(assessment._id) ? (
                            <span className="fa-tbl-action report" onClick={e => { e.stopPropagation(); openReport(assessment) }}>
                              View Report <FaChevronRight className="fa-tbl-chevron" />
                            </span>
                          ) : <UnderReviewBadge compact />
                        ) : nextRound?.startDateTime ? (
                          <span className="fa-tbl-action date">
                            <FaCalendarAlt style={{ marginRight: 6, fontSize: 11, flexShrink: 0 }} />
                            Starts on {new Date(nextRound.startDateTime).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                            <FaChevronRight className="fa-tbl-chevron" />
                          </span>
                        ) : (
                          <span style={{ color: PAGE_GRAY }}>—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {/* Pagination */}
            {tblTotalPages > 1 && (
              <div className="fa-tbl-pagination">
                <button className="fa-pg-btn" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>
                  ‹ Prev
                </button>
                {Array.from({ length: tblTotalPages }).map((_, i) => (
                  <button key={i} className={'fa-pg-btn fa-pg-num' + (currentPage === i + 1 ? ' active' : '')} onClick={() => setCurrentPage(i + 1)}>
                    {i + 1}
                  </button>
                ))}
                <button className="fa-pg-btn" disabled={currentPage === tblTotalPages} onClick={() => setCurrentPage(p => p + 1)}>
                  Next ›
                </button>
              </div>
            )}
          </div>
          )
          })()}

          </div>
        </div>
      )}

      {/* Assessment Detail Modal */}
      <Modal
        show={showAssessmentModal && !showStartScreen}
        onHide={handleCloseModal}
        fullscreen={true}
        backdrop="static"
        className="assessment-modal"
      >
        {/* ── Compact Header ── */}
        <Modal.Header style={{
          background: "#0d0d0d",
          borderBottom: "1px solid #1f1f1f",
          padding: "0.85rem 1.5rem",
          alignItems: "center"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: 0 }}>
            <div style={{
              width: "36px", height: "36px", flexShrink: 0,
              background: "rgba(255,107,53,0.15)", borderRadius: "10px",
              display: "flex", alignItems: "center", justifyContent: "center"
            }}>
              <AssessmentIcon />
            </div>
            <div style={{ minWidth: 0 }}>
              <Modal.Title style={{ color: "#fff", fontSize: "1.15rem", fontWeight: 700, margin: 0, lineHeight: 1.3 }}>
                {selectedAssessment?.title}
              </Modal.Title>
              {selectedAssessment?.description && (
                <p style={{ color: "#888", margin: 0, fontSize: "0.78rem", lineHeight: 1.4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {selectedAssessment.description}
                </p>
              )}
            </div>
            {/* Status pill inline */}
            {examStatus && (
              <span style={{
                marginLeft: "0.75rem", flexShrink: 0,
                background: examStatus === "active" ? "rgba(40,167,69,0.15)" : examStatus === "completed" ? "rgba(108,117,125,0.2)" : "rgba(255,193,7,0.15)",
                color: examStatus === "active" ? "#28a745" : examStatus === "completed" ? "#aaa" : "#ffc107",
                border: `1px solid ${examStatus === "active" ? "rgba(40,167,69,0.4)" : examStatus === "completed" ? "#444" : "rgba(255,193,7,0.4)"}`,
                borderRadius: "20px", padding: "0.2rem 0.75rem", fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.04em"
              }}>
                {examStatus === "active" ? <><FaCircle style={{ fontSize: 8, color: '#22c55e', marginRight: 5 }} /> In Progress</> : examStatus === "completed" ? <><FaCheckCircle style={{ fontSize: 10, marginRight: 5 }} /> Completed</> : <><FaClock style={{ fontSize: 10, marginRight: 5 }} /> Upcoming</>}
              </span>
            )}
          </div>
          <button
            onClick={handleCloseModal}
            style={{
              background: "rgba(255,255,255,0.07)", border: "1px solid #2a2a2a",
              borderRadius: "8px", width: "34px", height: "34px", flexShrink: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", transition: "all 0.2s", color: "#aaa", marginLeft: "1rem"
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,107,53,0.15)"; e.currentTarget.style.color = "#ff6b35" }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.07)"; e.currentTarget.style.color = "#aaa" }}
          >
            <CloseIcon />
          </button>
        </Modal.Header>

        <Modal.Body style={{ background: "#000", color: "#fff", padding: "1.5rem" }}>
          {modalLoading ? (
            <div className="text-center py-5">
              <Spinner animation="border" style={{ color: "#ff6b35" }} />
              <p className="mt-3" style={{ color: "#666", fontSize: "0.9rem" }}>Loading details…</p>
            </div>
          ) : (
            <div style={{ maxWidth: "860px", margin: "0 auto" }}>

              {/* Progress tracker */}
              {rounds.length > 0 && (
                <div className="am-progress-bar">
                  {rounds.map((round, idx) => {
                    const isCompleted = isRoundCompleted(round.roundType)
                    const isActive = isRoundActive(round)
                    return (
                      <React.Fragment key={idx}>
                        <div className={['am-step', isCompleted ? 'done' : isActive ? 'live' : ''].filter(Boolean).join(' ')}>
                          <div className="am-step-icon">{getRoundIcon(round.roundType)}</div>
                          <span className="am-step-label">{round.roundType.toUpperCase()}</span>
                          {isCompleted && <span className="am-step-tag done"><FaCheckCircle style={{ fontSize: 9, marginRight: 3 }} /> Done</span>}
                          {isActive && !isCompleted && <span className="am-step-tag live"><FaCircle style={{ fontSize: 7, marginRight: 3 }} /> Live</span>}
                          {!isActive && !isCompleted && <span className="am-step-tag">Upcoming</span>}
                        </div>
                        {idx < rounds.length - 1 && <div className={'am-connector' + (isCompleted ? ' done' : '')} />}
                      </React.Fragment>
                    )
                  })}
                </div>
              )}

              {/* Section heading */}
              <p className="am-section-label">Rounds</p>

              {/* Round cards */}
              {rounds.length === 0 ? (
                <p style={{ color: "#666", textAlign: "center", padding: "3rem 0" }}>No rounds available.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {rounds.map((round, index) => {
                    const status = getRoundStatus(round)
                    const isActive = isRoundActive(round)
                    const isCompleted = isRoundCompleted(round.roundType)

                    return (
                      <div key={index} className={['am-round-card', isActive ? 'active' : '', isCompleted ? 'completed' : ''].filter(Boolean).join(' ')}>
                        {/* Left: icon + title */}
                        <div className="am-round-left">
                          <div className="am-round-icon-wrap" style={{ background: isActive ? "rgba(255,107,53,0.18)" : "rgba(255,255,255,0.05)" }}>
                            {getRoundIcon(round.roundType)}
                          </div>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                              <span className="am-round-title">{getRoundLabel(round.roundType)}</span>
                              <span className="am-status-pill" style={{ color: status.color, background: status.color + "1a", border: `1px solid ${status.color}44` }}>
                                {status.text}
                              </span>
                            </div>
                            {/* Dates */}
                            {round.startDateTime && (
                              <div className="am-dates">
                                <CalendarIcon />
                                <span>{formatCardDate(round.startDateTime)}</span>
                                <span className="am-arrow">→</span>
                                <span>{formatCardDate(round.endDateTime)}</span>
                              </div>
                            )}
                            {/* Meta chips */}
                            <div className="am-meta-row">
                              <span className="am-chip"><ClockIcon /> {formatDuration(round.timeSeconds)}</span>
                              <span className="am-chip"><QuestionIcon /> {round.pickCount} Questions</span>
                              {round.passPercentage && <span className="am-chip"><TargetIcon /> {round.passPercentage}% to Pass</span>}
                              {round.pointsPerQuestion && <span className="am-chip">⭐ {round.pointsPerQuestion} pt/Q</span>}
                            </div>
                          </div>
                        </div>

                        {/* Right: CTA button */}
                        <button
                          className={'am-cta' + (isActive && !isCompleted && !pendingForSelected && canTakeSelected ? ' enabled' : '')}
                          disabled={!isActive || isCompleted || pendingForSelected || !canTakeSelected}
                          onClick={() => handleStartRound(round)}
                        >
                          {startingRound === round.roundType ? (
                            <Spinner animation="border" size="sm" />
                          ) : isCompleted ? (
                            <><CheckIcon /> Completed</>
                          ) : pendingForSelected ? (
                            <><LockIcon /> Enrollment Required</>
                          ) : !canTakeSelected ? (
                            <><LockIcon /> Locked — Unlock to Start</>
                          ) : isActive ? (
                            <><UnlockIcon /> Start Round</>
                          ) : (
                            <><LockIcon /> Locked</>
                          )}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* ── Results Section ── */}
              {studentResult && (
                <>
                  <p className="am-section-label" style={{ marginTop: "2rem" }}>My Results</p>

                  {/* Pending state */}
                  {!studentResult.approved && (
                    <div style={{
                      background: "#0d0d0d", border: "1px solid #2a2a2a",
                      borderLeft: "3px solid #ffc107", borderRadius: "10px",
                      padding: "1rem 1.25rem", display: "flex", alignItems: "center", gap: "0.75rem"
                    }}>
                      <span style={{ fontSize: "1.2rem" }}>⏳</span>
                      <div>
                        <p style={{ color: "#ffc107", fontWeight: 700, margin: "0 0 0.2rem", fontSize: "0.88rem" }}>Result Under Review</p>
                        <p style={{ color: "#666", margin: 0, fontSize: "0.8rem" }}>Your result has been submitted and is awaiting admin approval.</p>
                      </div>
                    </div>
                  )}

                  {/* Approved: show full result */}
                  {studentResult.approved && (<>

                  {/* Overall score bar */}
                  <div className="am-result-summary">
                    <div className="am-result-stat">
                      <span className="am-result-stat-label">Total Score</span>
                      <strong className="am-result-stat-value">{studentResult.totalScore}</strong>
                    </div>
                    <div className="am-result-stat">
                      <span className="am-result-stat-label">Percentage</span>
                      <strong className="am-result-stat-value">{Number(studentResult.percentage).toFixed(1)}%</strong>
                    </div>
                    <div className="am-result-stat">
                      <span className="am-result-stat-label">Result</span>
                      <strong className={'am-result-stat-value ' + (studentResult.status === 'passed' ? 'pass' : 'fail')}>
                        {studentResult.status === "passed" ? <><FaCheckCircle style={{ marginRight: 4 }} /> Passed</> : <><FaTimesCircle style={{ marginRight: 4 }} /> Failed</>}
                      </strong>
                    </div>
                    <div className="am-result-stat">
                      <span className="am-result-stat-label">Approval</span>
                      <strong className={'am-result-stat-value approval-' + studentResult.approvalStatus}>
                        {studentResult.approvalStatus === "approved" ? <><FaCheckCircle style={{ marginRight: 4 }} /> Approved</> :
                          studentResult.approvalStatus === "rejected" ? <><FaTimesCircle style={{ marginRight: 4 }} /> Rejected</> : <><FaClock style={{ marginRight: 4 }} /> Pending</>}
                      </strong>
                    </div>
                  </div>

                  {/* Per-round results */}
                  {studentResult.roundResults.length > 0 && (
                    <div className="am-round-results">
                      {studentResult.roundResults.map((rr, i) => (
                        <div key={i} className={'am-rr-row ' + (rr.passed ? 'passed' : 'failed')}>
                          <div className="am-rr-left">
                            <span className="am-rr-type-icon">{getRoundIcon(rr.roundType as RoundKey)}</span>
                            <span className="am-rr-label">{getRoundLabel(rr.roundType as RoundKey)}</span>
                          </div>
                          <div className="am-rr-scores">
                            <span className="am-rr-score">{rr.score} / {rr.total}</span>
                            <span className="am-rr-pct">{rr.percentage}%</span>
                          </div>
                          <div className="am-rr-bar-wrap">
                            <div className="am-rr-bar">
                              <div className="am-rr-fill" style={{ width: `${rr.percentage}%`, background: rr.passed ? "#28a745" : "#dc3545" }} />
                            </div>
                          </div>
                          <span className={'am-rr-badge ' + (rr.passed ? 'pass' : 'fail')}>
                            {rr.passed ? <><FaCheckCircle style={{ marginRight: 3, fontSize: 10 }} /> Pass</> : <><FaTimesCircle style={{ marginRight: 3, fontSize: 10 }} /> Fail</>}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Admin comments */}
                  {studentResult.comments && (
                    <div className="am-comments-box">
                      <p className="am-comments-label">💬 Feedback from Admin</p>
                      <p className="am-comments-text">"{studentResult.comments}"</p>
                    </div>
                  )}
                  </>
                )}
                </>
              )}
            </div>
          )}
        </Modal.Body>
      </Modal>

      {/* Quiz Round */}
      {isRunning && roundConfig?.type === "mcq" && selectedAssessment && (
        <div style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", background: "#000", zIndex: 999999 }}>
          <StudentQuiz
            examId={selectedAssessment._id}
            duration={roundConfig.duration}
            onSubmit={handleRoundSubmit}
            forceSubmitRef={mcqForceSubmitRef}
            tabSwitchViolationCount={proctor.violationCount}
            onBeforeCameraRequest={proctor.suppressBlurBriefly}
            examParts={examParts}
            onSwitchPart={examParts && !examSubmitting ? requestSwitchPart : undefined}
            onRequestExamSubmit={examParts ? requestExamSubmit : undefined}
            autoSubmit={autoSubmitPart === 'mcq'}
            examDeadline={examParts ? examDeadline ?? undefined : undefined}
            onSubmitFailed={examSubmitFailed}
            examSubmitRef={mcqExamSubmitRef}
            onProgress={examParts ? (done) => reportPartProgress('mcq', done) : undefined}
          />
        </div>
      )}

      {/* Coding Round */}
      {isRunning && roundConfig?.type === "coding" && selectedAssessment && (
        <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 999999 }}>
          <StudentCodeChallengeComponent
            eventId={selectedAssessment._id}
            onSubmitted={handleRoundSubmit}
            tabSwitchViolationCount={proctor.violationCount}
            onBeforeCameraRequest={proctor.suppressBlurBriefly}
            examParts={examParts}
            onSwitchPart={examParts && !examSubmitting ? requestSwitchPart : undefined}
            onRequestExamSubmit={examParts ? requestExamSubmit : undefined}
            autoSubmit={autoSubmitPart === 'coding'}
            examDeadline={examParts ? examDeadline ?? undefined : undefined}
            onSubmitFailed={examSubmitFailed}
            forceSubmitRef={codingForceSubmitRef}
            examSubmitRef={codingExamSubmitRef}
            onProgress={examParts ? (done) => reportPartProgress('coding', done) : undefined}
          />
        </div>
      )}

      {isRunning && roundConfig?.type === "tr" && selectedAssessment && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "#000",
          zIndex: 9999999   // 🔥 increase this
        }}>
          <TechnicalRound
            examId={selectedAssessment._id}
            duration={roundConfig.duration}
            onSubmitted={handleRoundSubmit}
            tabSwitchViolationCount={proctor.violationCount}
            onBeforeCameraRequest={proctor.suppressBlurBriefly}
            disarmProctor={proctor.disarm}
            armProctor={proctor.arm}
          />
        </div>
      )}

      {isRunning && roundConfig?.type === "hr" && selectedAssessment && (
        <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 9999999 }}>
          <HRRound
            examId={selectedAssessment._id}
            duration={roundConfig.duration}
            onSubmitted={handleRoundSubmit}
            tabSwitchViolationCount={proctor.violationCount}
            onBeforeCameraRequest={proctor.suppressBlurBriefly}
          />
        </div>
      )}

      {isRunning && roundConfig?.type === "english" && selectedAssessment && (
        <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 9999999 }}>
          <StudentEnglishRound
            examId={selectedAssessment._id}
            duration={roundConfig.duration}
            onSubmit={handleRoundSubmit}
            forceSubmitRef={submitRef}
            disarmProctor={proctor.disarm}
            armProctor={proctor.arm}
          />
        </div>
      )}

      {/* One-sitting exam: confirm submitting the whole exam */}
      {isRunning && confirmExamSubmit && (
        <div className="ss-switch-wrap" role="dialog" aria-modal="true">
          <div className="ss-switch">
            <h3>Submit the whole exam?</h3>
            <p>All {rounds.length} parts are submitted together:</p>
            <div className="ss-submit-parts">
              {rounds.map((r, i) => (
                <span key={r.roundType} className={completedRounds.includes(r.roundType) ? 'is-done' : ''}>
                  <b>{completedRounds.includes(r.roundType) ? '✓' : PART_LETTERS[i]}</b> {getBaseRoundLabel(r.roundType)}
                </span>
              ))}
            </div>
            <p className="ss-switch-sub">Unanswered questions score 0. You can’t change your answers after submitting.</p>
            <div className="ss-switch-actions">
              <button className="ss-switch-btn ghost" onClick={() => setConfirmExamSubmit(false)}>Keep working</button>
              <button className="ss-switch-btn danger" onClick={confirmWholeExamSubmit}>Submit exam</button>
            </div>
          </div>
        </div>
      )}

      {/* One-sitting exam: every part is being submitted */}
      {examSubmitting && (
        <div className="ss-submitting" role="status" aria-live="polite">
          <div className="ss-submitting-card">
            <span className="ss-break-spin-lg" />
            <h2>Submitting your exam…</h2>
            <p>Please keep this window open.</p>
            <div className="ss-submit-parts">
              {rounds.map((r, i) => {
                const done = completedRounds.includes(r.roundType)
                const now = !done && r.roundType === roundConfig?.type
                return (
                  <span key={r.roundType} className={done ? 'is-done' : now ? 'is-now' : ''}>
                    <b>{done ? '✓' : PART_LETTERS[i]}</b> {getBaseRoundLabel(r.roundType)}
                    <small>{done ? 'Submitted' : now ? 'Submitting…' : 'Waiting'}</small>
                  </span>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* One-sitting exam: confirm moving to another part */}
      {isRunning && switchTo && (() => {
        const fromIdx = rounds.findIndex(r => r.roundType === roundConfig?.type)
        const toIdx = rounds.findIndex(r => r.roundType === switchTo.roundType)
        return (
          <div className="ss-switch-wrap" role="dialog" aria-modal="true">
            <div className="ss-switch">
              <h3>Go to Part {PART_LETTERS[toIdx]} · {getBaseRoundLabel(switchTo.roundType)}?</h3>
              <p>Part {PART_LETTERS[fromIdx]} is <b>not submitted</b> — your answers there are saved and its timer pauses. You can come back to it from the part steps at the top.</p>
              <div className="ss-switch-actions">
                <button className="ss-switch-btn ghost" onClick={() => setSwitchTo(null)} disabled={switching}>Stay here</button>
                <button className="ss-switch-btn" onClick={confirmSwitchPart} disabled={switching}>{switching ? 'Opening…' : `Go to Part ${PART_LETTERS[toIdx]}`}</button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Full-screen gate: the exam stays covered until it's back in full screen. Browsers only allow
          entering full screen right after a click, so re-entering on its own can fail — this gives the
          student the click. (Leaving full screen was already counted as a violation.) */}
      {isRunning && PROCTOR_WARNINGS_ENABLED && proctor.armed && !proctor.isFullscreen && !showViolationAlert && !autoSubmitting && (
        <div className="fs-gate" role="alertdialog" aria-modal="true" aria-labelledby="fs-gate-title">
          <div className="fs-gate-card">
            <div className="fs-gate-icon">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
            </div>
            <h3 id="fs-gate-title">The exam runs in full screen</h3>
            <p>Your exam is paused on this screen. Return to full screen to continue — your answers and the timer are kept.</p>
            <p className="fs-gate-warn">Leaving full screen, switching tabs or minimising the window counts as a violation ({proctor.violationCount} of {proctor.maxViolations} used).</p>
            <button className="fs-gate-btn" autoFocus onClick={() => { proctor.enterFullscreen() }}>Return to full screen</button>
          </div>
          <style>{`
            .fs-gate { position: fixed; inset: 0; z-index: 2147483646; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(3,5,8,.92); backdrop-filter: blur(6px); }
            .fs-gate-card { width: min(460px, 100%); padding: 30px 28px 24px; border: 1px solid #2a2f37; border-radius: 18px; background: #14171c; color: #e9ecf1; text-align: center; box-shadow: 0 30px 70px rgba(0,0,0,.55); }
            .fs-gate-icon { display: inline-grid; place-items: center; width: 56px; height: 56px; margin-bottom: 14px; border-radius: 16px; background: rgba(255,122,26,.12); color: #ff7a1a; }
            .fs-gate-card h3 { margin: 0 0 8px; color: #fff; font-size: 19px; font-weight: 750; }
            .fs-gate-card p { margin: 0 0 10px; color: #a3abb8; font-size: 14px; line-height: 1.55; }
            .fs-gate-warn { padding: 9px 12px; border-radius: 10px; background: rgba(239,68,68,.08); color: #fca5a5 !important; font-size: 13px !important; }
            .fs-gate-btn { width: 100%; height: 44px; margin-top: 8px; border: 0; border-radius: 11px; background: #ff7a1a; color: #fff; font-size: 15px; font-weight: 750; cursor: pointer; }
            .fs-gate-btn:hover { background: #ff8c3a; }
          `}</style>
        </div>
      )}

      {isRunning && (
        <ViolationAlert
          show={showViolationAlert}
          count={proctor.violationCount}
          maxViolations={proctor.maxViolations}
          onClose={() => {
            setShowViolationAlert(false)
            proctor.acknowledge()
            proctor.enterFullscreen()
          }}
        />
      )}

      {autoSubmitting && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 2147483647,
          background: 'rgba(0,0,0,0.85)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          color: '#fff', gap: 16,
        }}>
          <Spinner animation="border" style={{ width: 56, height: 56, color: '#ff6b6b' }} />
          <div style={{ fontSize: '1.1rem', fontWeight: 600 }}>Submitting your exam…</div>
          <div style={{ fontSize: '0.85rem', color: '#ccc' }}>Maximum violations reached — this round is being auto-submitted.</div>
        </div>
      )}

      <style>{`
        /* ── Featured Assessment Card ──────────────────────────────────── */
        .fa-featured-card { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 16px; padding: 20px 24px; margin-bottom: 0; height: 100%; display: flex; flex-direction: column; }
        .fa-feat-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 14px; gap: 16px; }
        .fa-feat-logo { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 800; color: #fff; flex-shrink: 0; }
        .fa-feat-title { font-size: 20px; font-weight: 800; color: var(--dash-text, #0f172a); margin: 0; }
        .fa-feat-badge { border-radius: 20px; padding: 3px 12px; font-size: 12px; font-weight: 700; }
        .fa-feat-badge.live { background: #dcfce7; color: #16a34a; border: 1px solid #86efac; }
        .fa-feat-badge.completed { background: #f0fdf4; color: #16a34a; border: 1px solid #86efac; }
        /* No exam to feature: animated empty state */
        /* Picture beside the text (the featured card is a column by default), both centred as one group */
        .fa-featured-card.fa-feat-empty { display: flex !important; flex-direction: row !important; align-items: center !important; justify-content: center !important; gap: 32px; min-height: 0; padding: 24px 28px; text-align: left; }
        .fa-empty-art { width: 200px; max-width: 40%; height: auto; flex-shrink: 0; }
        .fa-ea-shadow { fill: rgba(15,23,42,.08); animation: fa-ea-shadow 3.2s ease-in-out infinite; transform-origin: 120px 160px; }
        .fa-ea-halo { fill: rgba(249,115,22,.08); }
        .fa-ea-board { animation: fa-ea-float 3.2s ease-in-out infinite; }
        .fa-ea-paper { fill: var(--dash-card-bg, #fff); stroke: #fdba74; stroke-width: 2.5; }
        .fa-ea-clip { fill: #f97316; }
        .fa-ea-box { fill: none; stroke: #cbd5e1; stroke-width: 2; }
        .fa-ea-tick { fill: none; stroke: #22c55e; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 16; stroke-dashoffset: 16; animation: fa-ea-tick 4.8s ease-in-out infinite; }
        .fa-ea-tick.t1 { animation-delay: .6s; } .fa-ea-tick.t2 { animation-delay: 1.2s; }
        .fa-ea-line { fill: #e2e8f0; } .fa-ea-line.dim { fill: #f1f5f9; }
        .fa-ea-cal { animation: fa-ea-drift 4s ease-in-out infinite; transform-origin: 172px 116px; }
        .fa-ea-cal-bg { fill: var(--dash-card-bg, #fff); stroke: #93c5fd; stroke-width: 2; }
        .fa-ea-cal-top { fill: #3b82f6; }
        .fa-ea-cal-txt { fill: #3b82f6; font: 800 18px Roboto, Segoe UI, sans-serif; }
        .fa-ea-spark { fill: #fbbf24; animation: fa-ea-twinkle 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        .fa-ea-spark.s2 { fill: #f97316; animation-delay: .8s; } .fa-ea-spark.s3 { fill: #a78bfa; animation-delay: 1.5s; }
        @keyframes fa-ea-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        @keyframes fa-ea-shadow { 0%, 100% { transform: scaleX(1); opacity: 1; } 50% { transform: scaleX(.85); opacity: .6; } }
        @keyframes fa-ea-drift { 0%, 100% { transform: translate(0, 0) rotate(-4deg); } 50% { transform: translate(-4px, -6px) rotate(4deg); } }
        @keyframes fa-ea-twinkle { 0%, 100% { transform: scale(.6); opacity: .35; } 50% { transform: scale(1.15); opacity: 1; } }
        @keyframes fa-ea-tick { 0%, 15% { stroke-dashoffset: 16; } 35%, 80% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 16; } }
        @media (prefers-reduced-motion: reduce) { .fa-ea-board, .fa-ea-shadow, .fa-ea-cal, .fa-ea-spark, .fa-ea-tick { animation: none; } .fa-ea-tick { stroke-dashoffset: 0; } }
        .fa-empty-copy { max-width: 380px; }
        .fa-empty-copy h3 { margin: 0 0 8px; color: var(--dash-text, #0f172a); font-size: 20px; font-weight: 800; }
        .fa-empty-copy p { margin: 0 0 14px; color: var(--dash-gray, #64748b); font-size: 13.5px; line-height: 1.6; }
        .fa-empty-tip { display: inline-block; padding: 7px 12px; border-radius: 10px; background: rgba(249,115,22,.08); color: #c2410c; font-size: 12.5px; font-weight: 600; }
        .fa-feat-skel { width: 100%; height: 240px; border-radius: 12px; background: linear-gradient(90deg, rgba(148,163,184,.10) 0%, rgba(148,163,184,.22) 50%, rgba(148,163,184,.10) 100%); background-size: 200% 100%; animation: fa-skel 1.3s ease-in-out infinite; }
        @keyframes fa-skel { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }
        @media (max-width: 760px) { .fa-featured-card.fa-feat-empty { flex-direction: column !important; text-align: center; } .fa-empty-art { max-width: 60%; } }
        /* "Under review" in place of View Report until the result is approved */
        .fa-review-lock { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border: 1px dashed #fcd34d; border-radius: 10px; background: #fffbeb; color: #b45309; font-size: 13px; font-weight: 700; white-space: nowrap; cursor: not-allowed; }
        .fa-review-lock.compact { padding: 4px 12px; border: 1px dashed #fcd34d; border-radius: 99px; font-size: 12px; line-height: 1.5; }
        .fa-feat-badge.upcoming { background: #eff6ff; color: #2563eb; border: 1px solid #bfdbfe; }
        .fa-feat-badge.past { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
        .fa-feat-meta { display: flex; gap: 18px; margin-top: 6px; font-size: 13px; color: var(--dash-gray, #64748b); }
        .fa-feat-details-btn { background: var(--dash-card-bg, #fff); border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 10px; padding: 8px 18px; font-size: 13px; font-weight: 700; color: #2563eb; cursor: pointer; white-space: nowrap; flex-shrink: 0; }
        .fa-feat-details-btn:hover { background: #eff6ff; }
        .fa-feat-start-btn { display: inline-flex; align-items: center; background: #ff7a00; border: 0; border-radius: 10px; padding: 9px 20px; font-size: 13.5px; font-weight: 800; color: #fff; cursor: pointer; white-space: nowrap; box-shadow: 0 6px 16px rgba(255,122,0,.25); }
        .fa-feat-start-btn:hover { background: #ea580c; }
        .fa-feat-report-btn { background: #fff7ed; border: 1.5px solid #fed7aa; border-radius: 10px; padding: 5px 14px; font-size: 12px; font-weight: 700; color: #ea580c; cursor: pointer; display: inline-flex; align-items: center; }
        .fa-feat-report-btn:hover { background: #ffedd5; }
        .fa-feat-rounds-label { font-size: 14px; font-weight: 800; color: var(--dash-text, #0f172a); letter-spacing: 0.01em; margin-bottom: 4px; padding-top: 14px; border-top: 1.5px solid var(--dash-border, #e2e8f0); }
        /* Result illustration beside the part boxes */
        .fa-verdict { flex: 0 0 170px; display: flex; flex-direction: column; align-items: center; justify-content: center; margin-left: 28px; padding: 6px 4px; text-align: center; align-self: stretch; }
        .fa-verdict-art { width: 150px; height: 112px; overflow: visible; }
        .fa-verdict-title { margin-top: 4px; font-size: 16px; font-weight: 800; }
        .fa-verdict.pass .fa-verdict-title { color: #16a34a; }
        .fa-verdict.fail .fa-verdict-title { color: #ea580c; }
        .fa-verdict-sub { margin-top: 2px; color: var(--dash-gray, #64748b); font-size: 12px; line-height: 1.35; }
        .fa-vd-shadow { fill: rgba(15,23,42,.10); transform-box: fill-box; transform-origin: center; animation: fa-vd-shadow 2.4s ease-in-out infinite; }
        .fa-vd-glow { fill: rgba(250,204,21,.18); transform-box: fill-box; transform-origin: center; animation: fa-vd-pulse 2.4s ease-in-out infinite; }
        .fa-vd-trophy { animation: fa-vd-bounce 2.4s ease-in-out infinite; }
        .fa-vd-cup { fill: #facc15; stroke: #ca8a04; stroke-width: 2; }
        .fa-vd-base { fill: #a16207; }
        .fa-vd-handle { fill: none; stroke: #ca8a04; stroke-width: 5; stroke-linecap: round; }
        .fa-vd-shine { fill: none; stroke: rgba(255,255,255,.7); stroke-width: 3; stroke-linecap: round; }
        .fa-vd-star { fill: #fff; transform-box: fill-box; transform-origin: center; animation: fa-vd-twinkle 1.8s ease-in-out infinite; }
        .fa-vd-confetti { transform-box: fill-box; transform-origin: center; animation: fa-vd-fall 2.6s linear infinite; opacity: 0; }
        .fa-vd-ring.r1 { fill: #fff7ed; stroke: #fdba74; stroke-width: 2; }
        .fa-vd-ring.r2 { fill: #ffedd5; stroke: #fb923c; stroke-width: 2; }
        .fa-vd-ring.r3 { fill: #f97316; }
        .fa-vd-target { transform-box: fill-box; transform-origin: center; animation: fa-vd-wobble 2.6s ease-in-out infinite; }
        .fa-vd-arrow { animation: fa-vd-shoot 2.6s ease-in-out infinite; }
        .fa-vd-shaft { stroke: #475569; stroke-width: 4; stroke-linecap: round; }
        .fa-vd-tip { fill: #475569; }
        .fa-vd-feather { fill: #3b82f6; }
        .fa-vd-spark { fill: #fbbf24; transform-box: fill-box; transform-origin: center; animation: fa-vd-twinkle 2.2s ease-in-out infinite; }
        .fa-vd-spark.s2 { fill: #fb923c; animation-delay: 1s; }
        @keyframes fa-vd-bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        @keyframes fa-vd-shadow { 0%, 100% { transform: scaleX(1); opacity: 1; } 50% { transform: scaleX(.8); opacity: .55; } }
        @keyframes fa-vd-pulse { 0%, 100% { transform: scale(.92); opacity: .7; } 50% { transform: scale(1.06); opacity: 1; } }
        @keyframes fa-vd-twinkle { 0%, 100% { transform: scale(.7); opacity: .5; } 50% { transform: scale(1.15); opacity: 1; } }
        @keyframes fa-vd-fall { 0% { transform: translateY(0) rotate(0); opacity: 0; } 10% { opacity: 1; } 85% { opacity: 1; } 100% { transform: translateY(150px) rotate(320deg); opacity: 0; } }
        @keyframes fa-vd-shoot { 0% { transform: translate(34px, -28px); opacity: 0; } 20% { opacity: 1; } 42% { transform: translate(0, 0); } 48% { transform: translate(-2px, 2px); } 54%, 85% { transform: translate(0, 0); opacity: 1; } 100% { transform: translate(0, 0); opacity: 0; } }
        @keyframes fa-vd-wobble { 0%, 40%, 100% { transform: rotate(0); } 45% { transform: rotate(-3deg); } 52% { transform: rotate(2deg); } 58% { transform: rotate(0); } }
        @media (prefers-reduced-motion: reduce) { .fa-vd-trophy, .fa-vd-shadow, .fa-vd-glow, .fa-vd-star, .fa-vd-confetti, .fa-vd-target, .fa-vd-arrow, .fa-vd-spark { animation: none; } .fa-vd-confetti { opacity: 0; } }
        @media (max-width: 900px) { .fa-verdict { display: none; } }
        .fa-feat-rounds { display: flex; align-items: center; gap: 0; overflow-x: auto; padding: 22px 40px 4px; width: 100%; box-sizing: border-box; flex: 1; align-content: center; }
        .fa-round-arrow { flex: 0 0 64px; width: 64px; display: flex; align-items: center; justify-content: center; align-self: center; padding: 0 4px; }

        /* Card: fixed size, position:relative so the circle can float above */
        .fa-round-card { position: relative; background: var(--dash-card-bg, #fff); border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 16px; padding: 24px 18px 12px; width: 220px; min-width: 180px; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; flex-shrink: 0; }
        .fa-round-card.completed { background: rgba(34,197,94,.08); border-color: #86efac; border-width: 1.5px; }
        .fa-round-card.completed.fail { background: rgba(239,68,68,.08); border-color: #fca5a5; }
        .fa-round-card.live { background: var(--dash-card-bg, #fff); border-color: #93c5fd; border-width: 2px; }
        .fa-round-card.scheduled { background: rgba(249,115,22,.07); border-color: #fcd34d; }
        .fa-round-card.ended { background: var(--dash-page-bg, #fafafa); border-color: var(--dash-border, #e2e8f0); }

        /* Floating circle — sits on top of the card border */
        .fa-round-num { position: absolute; top: -18px; left: 50%; transform: translateX(-50%); width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 800; flex-shrink: 0; border: 3px solid var(--dash-card-bg, #fff); box-shadow: 0 2px 8px rgba(0,0,0,0.12); }
        .fa-round-num.completed { background: #16a34a; color: #fff; }
        .fa-round-num.live { background: #2563eb; color: #fff; }
        .fa-round-num.scheduled { background: #f59e0b; color: #fff; }
        .fa-round-num.ended { background: #94a3b8; color: #fff; }

        .fa-round-name { font-size: 16px; font-weight: 800; color: var(--dash-text, #0f172a); margin-top: 2px; }

        /* Status chips */
        .fa-round-status-badge { font-size: 11px; font-weight: 700; border-radius: 20px; padding: 4px 12px; display: inline-flex; align-items: center; gap: 5px; }
        .fa-round-status-badge.completed { background: #dcfce7; color: #16a34a; }
        .fa-round-status-badge.live { background: transparent; color: var(--dash-gray, #374151); border: none; padding: 4px 0; }
        .fa-round-status-badge.scheduled { background: #fff7ed; color: #f59e0b; border: 1px solid #fcd34d; }
        .fa-round-status-badge.ended { background: #fee2e2; color: #dc2626; }
        .fa-live-dot { width: 9px; height: 9px; background: #22c55e; border-radius: 50%; animation: pulse 1.2s ease-in-out infinite; display: inline-block; flex-shrink: 0; }

        /* Verdict PASS / FAIL / ABSENT */
        .fa-round-verdict { font-size: 20px; font-weight: 900; letter-spacing: 0.02em; margin: 2px 0; line-height: 1; }
        .fa-round-verdict.pass { color: #16a34a; }
        .fa-round-verdict.fail { color: #ef4444; }

        /* "Score" label */
        .fa-round-score { font-size: 12px; color: var(--dash-gray, #64748b); margin: 0; line-height: 1.4; }

        /* Score value e.g. 78/100 */
        .fa-round-score-val { font-size: 22px; font-weight: 800; line-height: 1.2; }
        .fa-round-score-val.pass { color: #16a34a; }
        .fa-round-score-val.fail { color: #ef4444; }

        /* Completed date below round name */
        .fa-round-completed-date { font-size: 11px; color: var(--dash-gray, #64748b); font-weight: 500; text-align: center; line-height: 1.4; }

        /* PASS / FAIL badge chip */
        .fa-round-verdict-badge { font-size: 13px; font-weight: 800; border-radius: 20px; padding: 5px 20px; display: inline-block; letter-spacing: 0.04em; }
        .fa-round-verdict-badge.pass { background: #dcfce7; color: #16a34a; border: 1px solid #86efac; }
        .fa-round-verdict-badge.fail { background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; }

        /* Score: X/Y */
        .fa-round-score-ratio { font-size: 14px; font-weight: 700; color: #2563eb; text-align: center; }

        /* Under Review chip */
        .fa-round-review-badge { font-size: 11px; font-weight: 700; border-radius: 20px; padding: 4px 12px; background: #fef3c7; color: #d97706; border: 1px solid #fcd34d; margin-top: auto; }

        /* Completed-on date (small text under score) */
        .fa-round-date { font-size: 12px; color: var(--dash-gray, #64748b); line-height: 1.8; text-align: center; }
        /* Completed card: Result | Score side by side, date on one line — keeps it as short as the other cards */
        .fa-round-date-inline { margin-top: 4px; line-height: 1.4; }
        .fa-round-split-col .fa-round-verdict { margin: 2px 0 0; font-size: 22px; line-height: 1.2; }
        .fa-round-split-col .fa-round-score-val { margin-top: 2px; }

        /* Scheduled card date/time breakdown */
        .fa-round-date-label { font-size: 11px; color: var(--dash-gray, #94a3b8); font-weight: 500; text-align: center; margin-bottom: -2px; }
        .fa-round-date-value { font-size: 15px; font-weight: 800; color: var(--dash-text, #0f172a); text-align: center; line-height: 1.3; }
        .fa-round-time-inline { display: block; font-size: 13px; font-weight: 700; color: var(--dash-gray, #64748b); }
        .fa-round-time-value { font-size: 18px; font-weight: 800; color: var(--dash-text, #0f172a); text-align: center; line-height: 1.3; }

        /* Live timer */
        .fa-round-timer { display: flex; align-items: flex-start; justify-content: center; gap: 2px; }
        .fa-timer-unit { display: flex; flex-direction: column; align-items: center; gap: 2px; }
        .fa-timer-val { font-size: 22px; font-weight: 800; color: #1e3a8a; line-height: 1; letter-spacing: 0.01em; }
        .fa-timer-lbl { font-size: 10px; font-weight: 800; color: var(--dash-gray, #64748b); }
        .fa-round-timer-colon { font-size: 20px; font-weight: 800; color: #1e3a8a; line-height: 1; margin-top: 1px; }
        .fa-round-timer.scheduled .fa-timer-val,
        .fa-round-timer.scheduled .fa-round-timer-colon { color: #f59e0b; }

        .fa-round-split-row { display: flex; align-items: stretch; width: 100%; gap: 10px; }
        .fa-round-split-col { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .fa-round-split-col:last-child { gap: 6px; }
        .fa-round-split-divider { width: 1px; align-self: stretch; background: var(--dash-border, #e2e8f0); margin: 2px 0; }

        .fa-round-timer.compact { gap: 1px; }
        .fa-round-timer.compact .fa-timer-val { font-size: 18px; }
        .fa-round-timer.compact .fa-timer-lbl { font-size: 9px; }
        .fa-round-timer.compact .fa-round-timer-colon { font-size: 16px; }

        /* Buttons */
        .fa-round-start-btn { background: #2563eb; color: #fff; border: none; border-radius: 10px; padding: 9px 16px; font-size: 12px; font-weight: 700; cursor: pointer; margin-top: auto; width: 100%; }
        .fa-round-start-btn:hover { background: #1d4ed8; }
        .fa-round-details-btn { background: var(--dash-card-bg, #fff); border: 1.5px solid #f59e0b; color: #f59e0b; border-radius: 10px; padding: 9px 16px; font-size: 12px; font-weight: 700; cursor: pointer; width: 100%; margin-top: auto; }
        .fa-round-details-btn:hover { background: #fff7ed; }

        /* ── All Assessments Table ─────────────────────────────────────── */
        .fa-table-section { margin-bottom: 16px; background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 16px; overflow: hidden; }
        .fa-table-header-row { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px 12px; border-bottom: 1px solid var(--dash-border, #f1f5f9); gap: 12px; flex-wrap: wrap; }
        .fa-table-title { font-size: 15px; font-weight: 800; color: var(--dash-text, #0f172a); }
        .fa-tbl-filters { display: flex; gap: 6px; flex-wrap: wrap; }
        .fa-tbl-filter-btn { background: var(--dash-page-bg, #f8fafc); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 20px; padding: 5px 16px; font-size: 12px; font-weight: 600; color: var(--dash-gray, #64748b); cursor: pointer; transition: all 0.15s; }
        .fa-tbl-filter-btn:hover { background: var(--dash-border, #f1f5f9); color: var(--dash-text, #0f172a); border-color: #cbd5e1; }
        .fa-tbl-filter-btn.active { background: #ff6b35; border-color: #ff6b35; color: #fff; }
        .fa-asm-table { width: 100%; border-collapse: collapse; }
        .fa-asm-table thead tr { background: var(--dash-page-bg, #f8fafc); }
        .fa-asm-table th { text-align: left; padding: 10px 20px; font-size: 11px; font-weight: 700; color: var(--dash-gray, #94a3b8); text-transform: uppercase; letter-spacing: 0.06em; border-bottom: 1px solid var(--dash-border, #e2e8f0); white-space: nowrap; }
        .fa-tbl-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; text-align: center; }
        .fa-tbl-empty-icon { font-size: 40px; margin-bottom: 12px; opacity: 0.5; }
        .fa-tbl-empty-title { font-size: 15px; font-weight: 800; color: var(--dash-gray, #64748b); margin-bottom: 6px; }
        .fa-tbl-empty-sub { font-size: 13px; color: var(--dash-gray, #94a3b8); max-width: 320px; line-height: 1.5; }
        .fa-asm-row { cursor: pointer; transition: background 0.12s; border-bottom: 1px solid var(--dash-border, #f1f5f9); }
        .fa-asm-row:last-child { border-bottom: none; }
        .fa-asm-row:hover { background: var(--dash-page-bg, #f8fafc); }
        .fa-asm-row.selected { background: rgba(249,115,22,.10); }
        .fa-asm-row td { padding: 14px 20px; vertical-align: middle; }

        /* Company cell */
        .fa-tbl-logo { width: 38px; height: 38px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; color: #fff; flex-shrink: 0; }
        .fa-tbl-name { font-size: 13px; font-weight: 700; color: var(--dash-text, #0f172a); line-height: 1.3; }
        .fa-tbl-rounds { font-size: 13px; font-weight: 500; color: var(--dash-gray, #475569); white-space: nowrap; }
        .fa-tbl-score { font-size: 13px; text-align: center; }

        /* Progress dots + connecting line */
        .fa-progress-dots { display: flex; align-items: center; gap: 0; }
        .fa-prog-dot { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; background: var(--dash-page-bg, #f1f5f9); color: var(--dash-gray, #94a3b8); border: 2px solid var(--dash-border, #e2e8f0); flex-shrink: 0; }
        .fa-prog-dot.done { background: #16a34a; color: #fff; border-color: #16a34a; }
        .fa-prog-dot.live { background: #2563eb; color: #fff; border-color: #2563eb; }
        .fa-prog-line { width: 14px; height: 2px; background: var(--dash-border, #e2e8f0); flex-shrink: 0; }
        .fa-prog-line.done { background: #16a34a; }

        /* Status chips */
        .fa-status-chip { border-radius: 20px; padding: 4px 14px; font-size: 11px; font-weight: 700; white-space: nowrap; display: inline-block; }
        .fa-status-chip.live { background: #dcfce7; color: #16a34a; border: 1px solid #86efac; }
        .fa-status-chip.completed { background: #f0fdf4; color: #16a34a; border: 1px solid #86efac; }
        .fa-status-chip.upcoming { background: #ede9fe; color: #7c3aed; border: 1px solid #c4b5fd; }
        .fa-status-chip.past { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }

        /* Action column */
        .fa-tbl-action { font-size: 13px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
        .fa-tbl-action.live { color: #2563eb; }
        .fa-tbl-action.live:hover { text-decoration: underline; }
        /* View Report: a pill the same size and shape as the "Under review" badge, so they line up */
        .fa-tbl-action.report { gap: 6px; padding: 4px 12px; border: 1px solid #fdba74; border-radius: 99px; background: #fff7ed; color: #ea580c; font-size: 12px; font-weight: 700; line-height: 1.5; transition: background .15s, border-color .15s; }
        .fa-tbl-action.report:hover { border-color: #f97316; background: #ffedd5; }
        .fa-tbl-action.report .fa-tbl-chevron { margin: 0; font-size: 10px; }
        .fa-tbl-action.date { color: var(--dash-gray, #475569); font-weight: 500; cursor: default; }
        .fa-access-pill { display: inline-flex; align-items: center; padding: 3px 10px; border-radius: 20px; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
        .fa-access-pill.public { background: #dcfce7; color: #15803d; }
        .fa-access-pill.private { background: #f1f5f9; color: #475569; }
        .fa-free-badge { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 20px; background: #dcfce7; color: #15803d; font-size: 10.5px; font-weight: 800; letter-spacing: .4px; text-transform: uppercase; white-space: nowrap; }
        .fa-tbl-action.locked { color: #94a3b8; font-weight: 500; cursor: not-allowed; }
        .fa-tbl-chevron { font-size: 12px; flex-shrink: 0; margin-left: 2px; }

        /* Table pagination */
        .fa-tbl-pagination { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 14px 20px; border-top: 1px solid var(--dash-border, #f1f5f9); }
        .fa-pg-btn { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 8px; padding: 6px 14px; font-size: 13px; font-weight: 600; color: var(--dash-gray, #475569); cursor: pointer; transition: all 0.15s; }
        .fa-pg-btn:hover:not(:disabled) { background: var(--dash-page-bg, #f8fafc); border-color: #cbd5e1; color: var(--dash-text, #0f172a); }
        .fa-pg-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .fa-pg-num { min-width: 36px; text-align: center; padding: 6px 10px; }
        .fa-pg-num.active { background: #ff6b35; border-color: #ff6b35; color: #fff; }

        /* ── Assessment Portal ─────────────────────────────────────────── */
        .ap-wrapper { background: var(--dash-page-bg, #f8fafc); min-height: 100vh; padding: 0; }

        .ap-header {
          background: var(--dash-card-bg, #fff); border-bottom: 1px solid var(--dash-border, #e2e8f0);
          padding: 16px 28px; display: flex; align-items: center; justify-content: space-between;
        }
        .ap-header-icon {
          width: 42px; height: 42px; background: #fff7ed; border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
        }
        .ap-title { font-size: 1.3rem; font-weight: 800; color: var(--dash-text, #0f172a); margin: 0; }
        .ap-subtitle { font-size: 12px; color: var(--dash-gray, #64748b); margin: 0; }

        .ap-pending-banner {
          margin: 12px 28px; background: #fff7ed; border: 1px solid #fed7aa;
          border-radius: 10px; padding: 10px 16px; display: flex; align-items: center;
          gap: 10px; font-size: 13px; color: #92400e;
        }

        /* Stats */
        .ap-stats-row {
          display: flex; gap: 12px; flex-wrap: wrap; padding: 0;
        }
        .ap-stat-card {
          background: #fff; border: 1px solid #e2e8f0; border-radius: 12px;
          padding: 14px 16px; display: flex; align-items: center; gap: 12px;
          flex: 1; min-width: 140px;
        }
        .ap-stat-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }
        .ap-stat-num { font-size: 1.5rem; font-weight: 800; color: #0f172a; line-height: 1; }
        .ap-stat-lbl { font-size: 11px; font-weight: 700; color: #374151; margin-top: 2px; }
        .ap-stat-sub { font-size: 10px; color: #94a3b8; }

        .ap-stat-large {
          background: #fff; border: 1px solid #e2e8f0; border-radius: 12px;
          padding: 14px 20px; display: flex; align-items: center; gap: 12px;
          flex: 1.4; min-width: 160px;
        }
        .ap-stat-large.green .ap-stat-num-lg { color: #16a34a; }
        .ap-stat-icon-lg { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }
        .ap-stat-num-lg { font-size: 1.8rem; font-weight: 900; color: #ff6b35; line-height: 1; }

        /* Layout */
        .ap-layout { display: grid; grid-template-columns: 1fr 280px; gap: 16px; padding: 16px 28px 16px; align-items: stretch; }
        .ap-table-full { padding: 0 28px 32px; }
        .ap-table-full .fa-table-section { margin-bottom: 0; }
        .ap-main > .fa-featured-card { flex: 1; }
        @media (max-width: 991.98px) { .ap-layout { grid-template-columns: 1fr; padding: 16px; } .ap-table-full { padding: 0 16px 24px; } }
        .ap-main { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
        .ap-sidebar { display: flex; flex-direction: column; gap: 12px; }

        /* Filter bar */
        .ap-filter-bar {
          background: #fff; border: 1px solid #e2e8f0; border-radius: 12px;
          padding: 10px 14px; display: flex; align-items: center; justify-content: space-between;
          gap: 10px; flex-wrap: wrap;
        }
        .ap-filter-tabs { display: flex; gap: 4px; flex-wrap: wrap; }
        .ap-tab {
          background: transparent; border: none; padding: 6px 12px; border-radius: 20px;
          font-size: 12px; font-weight: 600; color: #64748b; cursor: pointer; transition: all 0.15s;
        }
        .ap-tab:hover { background: #f1f5f9; color: #374151; }
        .ap-tab.active { background: #ff6b35; color: #fff; }
        .ap-filter-right { display: flex; align-items: center; gap: 8px; }
        .ap-sort-select {
          padding: 6px 10px; border: 1px solid #e2e8f0; border-radius: 8px;
          font-size: 12px; color: #374151; background: #fff; outline: none; cursor: pointer;
        }
        .ap-filter-icon-btn {
          display: flex; align-items: center; gap: 5px; padding: 6px 12px;
          border: 1px solid #e2e8f0; border-radius: 8px; background: #fff;
          font-size: 12px; font-weight: 700; color: #374151; cursor: pointer;
        }

        /* Assessment card */
        .ap-card {
          background: #fff; border: 1px solid #e2e8f0; border-radius: 14px;
          padding: 0; display: flex; flex-direction: column; align-items: stretch; gap: 0;
          overflow: hidden;
          transition: box-shadow 0.2s, border-color 0.2s;
        }
        .ap-card:hover { box-shadow: 0 4px 20px rgba(0,0,0,0.07); border-color: #cbd5e1; }
        .ap-card.ap-card-live { border-left: 3px solid #22c55e; }
        .ap-card.ap-disabled { opacity: 0.6; pointer-events: none; }

        .ap-card-logo {
          width: 68px; height: 68px; border-radius: 14px; display: flex; align-items: center;
          justify-content: center; font-size: 22px; font-weight: 900; color: #fff; flex-shrink: 0;
          letter-spacing: -1px;
        }

        .ap-card-info { flex: 1; min-width: 0; }
        .ap-card-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
        .ap-card-title { font-size: 16px; font-weight: 800; color: var(--dash-text, #0f172a); margin: 0; letter-spacing: -0.2px; }

        .ap-status-chip {
          font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 20px;
          white-space: nowrap; flex-shrink: 0;
        }
        .ap-status-upcoming  { background: #eff6ff; color: #2563eb; }
        .ap-status-live      { background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0; }
        .ap-status-completed { background: #f0fdf4; color: #16a34a; }
        .ap-status-past      { background: #f1f5f9; color: #64748b; }

        .ap-card-meta-row {
          display: flex; align-items: center; gap: 0; font-size: 13px; color: var(--dash-gray, #64748b);
          font-weight: 500; margin-bottom: 10px; white-space: nowrap;
        }
        .ap-card-meta-row span {
          display: flex; align-items: center; gap: 6px;
          padding-right: 16px; margin-right: 16px;
          border-right: 1px solid var(--dash-border, #e2e8f0);
        }
        .ap-card-meta-row span:last-child { border-right: none; padding-right: 0; margin-right: 0; }
        .ap-card-meta-row svg { width: 12px; height: 12px; flex-shrink: 0; color: var(--dash-gray, #94a3b8); vertical-align: middle; position: relative; top: -1px; }

        .ap-card-rounds { display: flex; flex-direction: column; gap: 6px; }
        .ap-rounds-label { font-size: 13px; font-weight: 800; color: var(--dash-text, #0f172a); }
        .ap-rounds-chips { display: flex; align-items: flex-start; gap: 8px; flex-wrap: wrap; }
        .ap-round-chip {
          display: inline-flex; flex-direction: column; align-items: flex-start; gap: 3px;
          padding: 7px 12px; border-radius: 8px; background: #eff6ff; white-space: nowrap;
        }
        .ap-round-chip.done { background: rgba(34,197,94,.10); }
        .ap-round-chip.live-round { background: rgba(34,197,94,.10); }
        .ap-chip-name { display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 700; color: #3b82f6; }
        .ap-round-chip.done .ap-chip-name { color: #16a34a; }
        .ap-round-chip.live-round .ap-chip-name { color: #16a34a; }
        .ap-chip-sub { font-size: 10px; font-weight: 700; }
        .ap-chip-sub.done { color: #16a34a; }
        .ap-chip-sub.live { color: #16a34a; }
        .ap-chip-sub.upcoming { color: #94a3b8; }

        /* Info bar */
        .ap-info-bar { display: flex; align-items: center; gap: 10px; padding: 11px 24px; background: #f0fdf4; border-top: 1px solid #d1fae5; font-size: 13px; color: #15803d; font-weight: 500; width: 100%; box-sizing: border-box; }

        /* Timer / Score section */
        .ap-card-timer { flex: 0 0 190px; width: 190px; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; border-left: 1px solid var(--dash-border, #f1f5f9); border-right: 1px solid var(--dash-border, #f1f5f9); padding: 0 18px; min-height: 90px; }

        /* Starts In timer box */
        .ap-starts-timer-box { background: rgba(249,115,22,.08); border: none; border-radius: 12px; padding: 12px 16px; text-align: center; min-width: 140px; }
        .ap-starts-timer-label { font-size: 11px; font-weight: 800; color: #c2410c; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 5px; }
        .ap-cd-unit-lbl { font-size: 10px; font-weight: 700; color: var(--dash-text, #0f172a); }

        /* Live timer box */
        .ap-live-timer-box { background: rgba(34,197,94,.08); border: none; border-radius: 12px; padding: 12px 16px; text-align: center; min-width: 140px; }
        .ap-live-timer-label { font-size: 11px; font-weight: 800; color: #15803d; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 5px; }
        .ap-live-countdown { display: flex; align-items: center; justify-content: center; gap: 2px; }
        .ap-live-unit { display: flex; flex-direction: column; align-items: center; gap: 3px; }
        .ap-live-num { font-size: 1.35rem; font-weight: 900; color: #22c55e; font-variant-numeric: tabular-nums; line-height: 1; }
        .ap-live-lbl { font-size: 10px; font-weight: 700; color: var(--dash-text, #0f172a); }
        .ap-live-sep { font-size: 1.1rem; font-weight: 700; color: #22c55e; opacity: 0.5; margin: 0 1px; padding-bottom: 14px; }
        .ap-timer-label { font-size: 11px; font-weight: 700; color: var(--dash-gray, #64748b); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 5px; }
        .ap-countdown { display: flex; align-items: center; justify-content: center; gap: 3px; font-variant-numeric: tabular-nums; }
        .ap-countdown span:not(.ap-cd-sep):not(.ap-cd-unit-lbl) { font-size: 1.6rem; font-weight: 900; color: #ff6b35; line-height: 1; }
        .ap-cd-sep { color: #ff6b35; font-size: 1.4rem; font-weight: 900; opacity: 0.6; padding-bottom: 14px; }
        .ap-score-num { font-size: 1.6rem; font-weight: 900; color: var(--dash-text, #0f172a); line-height: 1; }
        .ap-result-badge {
          display: inline-block; font-size: 18px; font-weight: 900; letter-spacing: 0.5px;
          margin-top: 2px; background: none; border: none; padding: 0;
        }
        .ap-result-badge.pass { color: #16a34a; }
        .ap-result-badge.fail { color: #ef4444; }

        /* Card action buttons */
        .ap-card-action { flex-shrink: 0; padding-left: 16px; display: flex; align-items: center; }
        .ap-btn {
          width: 160px; padding: 11px 16px; border-radius: 10px; font-size: 13px; font-weight: 700;
          cursor: pointer; transition: all 0.15s; white-space: nowrap; border: none;
          display: flex; align-items: center; justify-content: center; gap: 6px;
        }
        .ap-btn-details { background: #ff6b35; border: none; color: #fff; }
        .ap-btn-details:hover { background: #e55a25; }
        .ap-btn-start { background: #ff6b35; color: #fff; border: none; }
        .ap-btn-start:hover { background: #f05a22; }
        .ap-btn-report { background: #fff; border: 2px solid #ff6b35; color: #ff6b35; }
        .ap-btn-report:hover { background: #fff3ee; }
        .ap-btn-disabled { background: #f1f5f9; color: #94a3b8; cursor: not-allowed; border: none; }

        /* ── Start Screen ── */
        .ss-wrapper { padding: 24px 24px 48px; }
        .ss-breadcrumb { display: flex; align-items: center; gap: 8px; margin-bottom: 20px; font-size: 13px; }
        .ss-bc-btn { background: none; border: none; color: #ff6b35; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 5px; padding: 0; font-size: 13px; }
        .ss-bc-sep { color: var(--dash-gray, #94a3b8); }
        .ss-bc-item { color: var(--dash-gray, #64748b); font-weight: 500; }
        .ss-bc-item.active { color: var(--dash-text, #0f172a); font-weight: 700; }

        .ss-header-card { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 16px; padding: 20px 24px; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
        .ss-header-left { display: flex; align-items: flex-start; gap: 16px; flex: 1; min-width: 0; }
        .ss-title { font-size: 18px; font-weight: 800; color: var(--dash-text, #0f172a); margin: 0; }
        .ss-header-timer { flex-shrink: 0; }
        .ss-starts-label { font-size: 12px; font-weight: 700; color: var(--dash-gray, #64748b); text-align: center; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.05em; }

        .ss-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; align-items: flex-start; }

        .ss-left { display: flex; flex-direction: column; gap: 16px; }

        .ss-content-row { display: grid; grid-template-columns: 3fr 2fr; gap: 16px; align-items: stretch; }
        .ss-content-left { display: flex; flex-direction: column; }
        .ss-content-right { display: flex; flex-direction: column; }
        .ss-before-box { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; padding: 20px; box-sizing: border-box; }
        .ss-details-box { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; padding: 20px; box-sizing: border-box; display: flex; flex-direction: column; height: 100%; }
        .ss-info-bar { display: flex; align-items: flex-start; gap: 12px; padding: 14px 18px; background: #eff6ff; border-radius: 12px; font-size: 13px; color: #1e40af; line-height: 1.5; }

        .ss-section-title { font-size: 15px; font-weight: 800; color: var(--dash-text, #0f172a); }
        .ss-section-sub { font-size: 12px; color: var(--dash-gray, #64748b); margin-top: 2px; margin-bottom: 12px; }
        .ss-instructions-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .ss-instr-card { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 10px; padding: 10px 12px; display: flex; align-items: center; gap: 10px; }
        .ss-instr-icon { width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 12px; flex-shrink: 0; }
        .ss-instr-title { font-size: 12px; font-weight: 700; color: var(--dash-text, #0f172a); margin-bottom: 2px; }
        .ss-instr-desc { font-size: 11px; color: var(--dash-gray, #64748b); line-height: 1.3; }

        .ss-note { display: flex; align-items: flex-start; gap: 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 12px 16px; font-size: 12px; color: #92400e; }

        .ss-detail-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--dash-border, #f1f5f9); font-size: 13px; }
        .ss-detail-row:last-child { border-bottom: none; }
        .ss-tip-box { display: flex; align-items: flex-start; gap: 10px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 12px 14px; font-size: 12px; color: #374151; margin-top: 14px; line-height: 1.5; }
        .ss-tip-box strong { color: #16a34a; font-weight: 700; }
        .ss-tip-icon { width: 28px; height: 28px; background: #dcfce7; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #16a34a; font-size: 13px; flex-shrink: 0; margin-top: 1px; }
        .ss-detail-icon { color: var(--dash-gray, #94a3b8); font-size: 13px; flex-shrink: 0; width: 16px; }
        .ss-detail-label { color: var(--dash-gray, #64748b); font-weight: 500; flex: 1; }
        .ss-detail-value { color: var(--dash-text, #0f172a); font-weight: 700; }

        .ss-round-table-card { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; padding: 20px 24px; }
        .ss-round-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .ss-round-table thead tr { border-bottom: 1.5px solid var(--dash-border, #f1f5f9); }
        .ss-round-table th { text-align: left; padding: 10px 12px; font-size: 11px; font-weight: 700; color: var(--dash-gray, #94a3b8); text-transform: uppercase; letter-spacing: 0.05em; }
        .ss-rt-row { border-bottom: 1px solid var(--dash-border, #f8fafc); transition: background 0.1s; }
        .ss-rt-row:last-child { border-bottom: none; }
        .ss-rt-row.live { background: rgba(34,197,94,.08); }
        .ss-rt-row.done { background: #fafafa; }
        .ss-rt-row td { padding: 14px 12px; vertical-align: middle; }
        .ss-rt-name { display: flex; align-items: center; gap: 10px; font-weight: 700; color: var(--dash-text, #0f172a); white-space: nowrap; }
        .ss-rt-icon { display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }
        .ss-rt-icon.done { color: #22c55e; }
        .ss-rt-icon.live { color: #3b82f6; }
        .ss-rt-icon.upcoming { color: #f59e0b; }
        .ss-rt-score { font-weight: 700; color: var(--dash-text, #0f172a); font-size: 13px; }
        .ss-rt-date { color: var(--dash-gray, #64748b); font-size: 12px; white-space: nowrap; }
        .ss-rt-live-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #22c55e; margin-right: 6px; animation: pulse 1.4s infinite; }
        .ss-rt-live-label { font-size: 12px; font-weight: 700; color: #16a34a; }
        .ss-rt-ends-in { font-size: 11px; color: var(--dash-gray, #64748b); margin-top: 2px; }
        .ss-rt-badge { display: inline-block; font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 20px; white-space: nowrap; }
        .ss-rt-badge.done { background: #dcfce7; color: #16a34a; }
        .ss-rt-badge.live { background: #dcfce7; color: #16a34a; }
        .ss-rt-badge.upcoming { background: #fff7ed; color: #f59e0b; border: 1px solid #fed7aa; }
        .ss-rt-badge.ended { background: #f1f5f9; color: #94a3b8; }
        .ss-rt-btn { border-radius: 8px; padding: 8px 16px; font-size: 12px; font-weight: 700; cursor: not-allowed; white-space: nowrap; border: 1.5px solid var(--dash-border, #e2e8f0); background: var(--dash-page-bg, #f8fafc); color: var(--dash-gray, #94a3b8); }
        .ss-rt-btn.view-report { background: var(--dash-card-bg, #fff); color: #2563eb; border-color: #bfdbfe; cursor: pointer; }
        .ss-rt-btn.view-report:hover { background: #eff6ff; }
        .ss-rt-btn.continue { background: #1e3a5f; color: #fff; border-color: #1e3a5f; cursor: pointer; display: inline-flex; align-items: center; }
        .ss-rt-btn.continue:hover { background: #162d4a; }
        .ss-rt-btn.continue.disabled { background: #94a3b8; border-color: #94a3b8; cursor: not-allowed; }
        .ss-rt-btn.view-details.scheduled { background: var(--dash-card-bg, #fff); color: #ea580c; border-color: #fed7aa; cursor: not-allowed; }

        .ss-table-checkbox-row { border-top: 1px solid var(--dash-border, #f1f5f9); padding: 14px 20px; background: var(--dash-page-bg, #fafafa); }
        .ss-sitting-start { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--dash-border, #e2e8f0); }
        .ss-sitting-note { color: var(--dash-gray, #64748b); font-size: 13px; }
        .ss-sitting-note b { color: var(--dash-text, #0f172a); }

        .ss-switch-wrap { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(3,5,8,.72); backdrop-filter: blur(3px); }
        .ss-switch { width: min(440px, 100%); padding: 26px 26px 22px; border: 1px solid #262b33; border-radius: 16px; background: #13161b; color: #e9ecf1; box-shadow: 0 30px 60px rgba(0,0,0,.5); }
        .ss-switch h3 { margin: 0 0 8px; color: #fff; font-size: 19px; font-weight: 750; }
        .ss-switch p { margin: 0; color: #c7ccd5; font-size: 14.5px; line-height: 1.55; }
        .ss-switch p b { color: #fbbf24; }
        .ss-switch-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
        .ss-switch-btn { height: 40px; padding: 0 18px; border: 0; border-radius: 10px; background: #ff7a1a; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; }
        .ss-switch-btn.danger { background: #dc2626; }
        .ss-switch-sub { margin-top: 10px !important; color: #8b93a1 !important; font-size: 13px !important; }
        .ss-submit-parts { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 12px 0 4px; }
        .ss-submit-parts span { display: inline-flex; align-items: center; gap: 7px; padding: 5px 12px 5px 5px; border: 1px solid #262b33; border-radius: 99px; color: #c7ccd5; font-size: 13px; font-weight: 650; }
        .ss-submit-parts b { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: #262b33; color: #fff; font-size: 11px; }
        .ss-submit-parts small { color: #8b93a1; font-size: 11px; font-weight: 600; }
        .ss-submit-parts .is-done { border-color: rgba(34,197,94,.4); color: #86efac; }
        .ss-submit-parts .is-done b { background: #16a34a; }
        .ss-submit-parts .is-now { border-color: #ff7a1a; color: #fff; }
        .ss-submit-parts .is-now b { background: #ff7a1a; }
        .ss-submitting { position: fixed; inset: 0; z-index: 2147483600; display: flex; align-items: center; justify-content: center; padding: 20px; background: #0b0d10; color: #e9ecf1; }
        .ss-submitting-card { width: min(480px, 100%); text-align: center; }
        .ss-submitting-card h2 { margin: 16px 0 4px; color: #fff; font-size: 21px; font-weight: 750; }
        .ss-submitting-card p { margin: 0 0 12px; color: #8b93a1; font-size: 14px; }
        .ss-break-spin-lg { display: inline-block; width: 44px; height: 44px; border: 3px solid rgba(255,167,102,.25); border-top-color: #ffa766; border-radius: 50%; animation: ss-spin2 .8s linear infinite; }
        @keyframes ss-spin2 { to { transform: rotate(360deg); } }
        .ss-switch-btn.ghost { border: 1px solid #262b33; background: transparent; color: #e9ecf1; }
        .ss-switch-btn:disabled { opacity: .55; cursor: not-allowed; }
        .ss-break { position: fixed; inset: 0; z-index: 9999999; display: flex; flex-direction: column; background: #0b0d10; color: #e9ecf1; }
        .ss-break-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 64px; padding: 0 24px; border-bottom: 1px solid #262b33; background: #13161b; font-weight: 750; }
        .ss-break-parts { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: #8b93a1; }
        .ss-break-part { display: inline-flex; align-items: center; gap: 7px; padding: 4px 10px 4px 4px; border-radius: 99px; border: 1px solid #262b33; }
        .ss-break-part b { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: #262b33; color: #e9ecf1; font-size: 11px; }
        .ss-break-part.done { border-color: rgba(34,197,94,.4); color: #86efac; }
        .ss-break-part.done b { background: #16a34a; color: #fff; }
        .ss-break-part.next { border-color: #ff7a1a; color: #fff; }
        .ss-break-part.next b { background: #ff7a1a; color: #fff; }
        .ss-break-sep { color: #4b5563; }
        .ss-break-card { width: min(460px, calc(100% - 40px)); margin: auto; padding: 32px 30px 26px; border: 1px solid #262b33; border-radius: 18px; background: #13161b; text-align: center; }
        .ss-break-icon { display: inline-grid; place-items: center; width: 56px; height: 56px; margin-bottom: 12px; border-radius: 50%; background: rgba(34,197,94,.14); color: #4ade80; font-size: 26px; }
        .ss-break-card h2 { margin: 0 0 4px; color: #fff; font-size: 20px; font-weight: 750; }
        .ss-break-card > p { margin: 0 0 20px; color: #8b93a1; font-size: 14px; }
        .ss-break-next { display: flex; flex-direction: column; gap: 2px; margin-bottom: 20px; padding: 14px; border: 1px solid #262b33; border-radius: 14px; background: #191d23; }
        .ss-break-next small { color: #ffa766; font-size: 11px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
        .ss-break-next b { color: #fff; font-size: 17px; }
        .ss-break-next span { color: #8b93a1; font-size: 13px; }
        .ss-break-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 46px; border: 0; border-radius: 12px; background: #ff7a1a; color: #fff; font-size: 15px; font-weight: 800; cursor: pointer; }
        .ss-break-btn:hover:not(:disabled) { background: #ff8c3a; }
        .ss-break-btn:disabled { opacity: .6; cursor: not-allowed; }
        .ss-break-hint { margin-top: 10px; color: #6b7280; font-size: 12px; }
        .ss-checkbox-row { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--dash-gray, #374151); cursor: pointer; font-weight: 500; user-select: none; }
        .ss-custom-check { width: 18px; height: 18px; border: 2px solid #cbd5e1; border-radius: 4px; background: var(--dash-card-bg, #fff); display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: border-color 0.15s; }
        .ss-custom-check.checked { border-color: #ff6b35; background: var(--dash-card-bg, #fff); }
        .ss-start-btn { background: #ff6b35; color: #fff; border: none; border-radius: 12px; padding: 14px; font-size: 15px; font-weight: 800; cursor: pointer; width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; transition: background 0.15s; }
        .ss-start-btn:hover:not(:disabled) { background: #e55a25; }
        .ss-start-btn:disabled { background: #f1f5f9; color: #94a3b8; cursor: not-allowed; }

        .ss-right { display: flex; flex-direction: column; gap: 14px; position: sticky; top: 24px; }
        .ss-side-card { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; padding: 16px; }
        .ss-side-title { font-size: 14px; font-weight: 800; color: var(--dash-text, #0f172a); margin-bottom: 14px; }

        .ss-round-row { display: flex; align-items: flex-start; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--dash-border, #f1f5f9); }
        .ss-round-row:last-child { border-bottom: none; }
        .ss-round-icon { width: 28px; height: 28px; border-radius: 50%; background: var(--dash-page-bg, #f1f5f9); color: var(--dash-gray, #94a3b8); display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 2px solid var(--dash-border, #e2e8f0); }
        .ss-round-icon.done { background: #22c55e; color: #fff; border-color: #22c55e; }
        .ss-round-icon.live { background: #eff6ff; color: #3b82f6; border-color: #3b82f6; }
        .ss-round-name { font-size: 13px; font-weight: 700; color: var(--dash-text, #0f172a); }
        .ss-round-sub { font-size: 11px; color: var(--dash-gray, #64748b); margin-top: 2px; }
        .ss-round-score { font-size: 13px; font-weight: 800; color: #16a34a; flex-shrink: 0; }

        .ss-flow { display: flex; align-items: flex-start; justify-content: space-between; }
        .ss-flow-step { display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .ss-flow-icon { width: 32px; height: 32px; border-radius: 50%; background: var(--dash-page-bg, #f1f5f9); color: var(--dash-gray, #94a3b8); display: flex; align-items: center; justify-content: center; border: 2px solid var(--dash-border, #e2e8f0); }
        .ss-flow-icon.done { background: #22c55e; color: #fff; border-color: #22c55e; }
        .ss-flow-icon.live { background: #eff6ff; color: #3b82f6; border-color: #3b82f6; }
        .ss-flow-label { font-size: 11px; font-weight: 700; color: var(--dash-text, #0f172a); text-align: center; }
        .ss-flow-sub { font-size: 10px; color: var(--dash-gray, #94a3b8); text-align: center; }
        .ss-flow-line { flex: 1; height: 2px; background: var(--dash-border, #e2e8f0); margin-top: 15px; }
        .ss-flow-line.done { background: #22c55e; }

        .ss-support-btn { width: 100%; border: 1.5px solid #ff6b35; background: var(--dash-card-bg, #fff); color: #ff6b35; border-radius: 10px; padding: 10px; font-size: 13px; font-weight: 700; cursor: pointer; }
        .ss-support-btn:hover { background: #fff3ee; }

        .ap-pagination { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 16px 0 4px; }
        .ap-page-btn { background: var(--dash-card-bg, #fff); border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 8px; padding: 6px 14px; font-size: 13px; font-weight: 600; color: var(--dash-gray, #374151); cursor: pointer; transition: all 0.15s; }
        .ap-page-btn:hover:not(:disabled) { border-color: #ff6b35; color: #ff6b35; }
        .ap-page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .ap-page-num { min-width: 36px; text-align: center; padding: 6px 8px; }
        .ap-page-num.active { background: #ff6b35; border-color: #ff6b35; color: #fff; }

        .ap-empty {
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          padding: 5rem 1rem; color: var(--dash-gray, #94a3b8); text-align: center; gap: 0.75rem;
          background: var(--dash-card-bg, #fff); border-radius: 14px; border: 1px solid var(--dash-border, #e2e8f0);
        }
        .ap-empty h3 { color: var(--dash-gray, #374151); margin: 0; font-size: 1rem; }
        .ap-empty p  { color: var(--dash-gray, #94a3b8); margin: 0; font-size: 0.85rem; }

        /* ── Full Calendar ── */
        .fc-wrapper { max-width: 1400px; margin: 0 auto; padding: 20px 24px 48px; display: flex; flex-direction: column; gap: 16px; }
        .fc-topbar { display: flex; align-items: center; justify-content: space-between; }
        .fc-today-btn { background: var(--dash-card-bg, #fff); border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 8px; padding: 6px 14px; font-size: 13px; font-weight: 600; cursor: pointer; color: var(--dash-gray, #374151); }
        .fc-today-btn:hover { border-color: #ff6b35; color: #ff6b35; }
        .fc-nav-btn { background: none; border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 8px; width: 32px; height: 32px; cursor: pointer; font-size: 16px; color: var(--dash-gray, #374151); display: flex; align-items: center; justify-content: center; }
        .fc-nav-btn:hover { border-color: #ff6b35; color: #ff6b35; }
        .fc-month-title { font-size: 18px; font-weight: 800; color: var(--dash-text, #0f172a); margin-left: 6px; }
        .fc-view-tabs { display: flex; background: var(--dash-border, #f1f5f9); border-radius: 8px; padding: 3px; gap: 2px; }
        .fc-view-tab { background: none; border: none; border-radius: 6px; padding: 5px 14px; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--dash-gray, #64748b); }
        .fc-view-tab.active { background: #ff6b35; color: #fff; }
        .fc-back-btn { background: none; border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 8px; padding: 6px 14px; font-size: 13px; font-weight: 600; cursor: pointer; color: var(--dash-gray, #64748b); }
        .fc-back-btn:hover { border-color: #ff6b35; color: #ff6b35; }

        .fc-body { display: grid; grid-template-columns: 1fr 280px; gap: 16px; align-items: flex-start; }
        .fc-main { display: flex; flex-direction: column; gap: 0; background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; overflow: hidden; }

        .fc-grid { display: grid; grid-template-columns: repeat(7, 1fr); }
        .fc-day-header { background: var(--dash-page-bg, #f8fafc); border-bottom: 1px solid var(--dash-border, #e2e8f0); border-right: 1px solid var(--dash-border, #f1f5f9); padding: 10px 8px; font-size: 11px; font-weight: 700; color: var(--dash-gray, #64748b); text-align: center; letter-spacing: 0.04em; }
        .fc-day-header:last-child { border-right: none; }
        .fc-cell { border-right: 1px solid var(--dash-border, #f1f5f9); border-bottom: 1px solid var(--dash-border, #f1f5f9); padding: 8px 6px; min-height: 110px; display: flex; flex-direction: column; gap: 4px; }
        .fc-cell:nth-child(7n) { border-right: none; }
        .fc-cell-other { background: #fafafa; }
        .fc-cell-today { background: #fff8f5; }
        .fc-cell-num { font-size: 13px; font-weight: 600; color: var(--dash-gray, #374151); width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
        .fc-cell-num.today { background: #ff6b35; color: #fff; font-weight: 800; }
        .fc-event { border-radius: 6px; padding: 5px 7px; display: flex; flex-direction: column; gap: 2px; cursor: pointer; }
        .fc-event:hover { filter: brightness(0.97); }
        .fc-event-time { font-size: 10px; font-weight: 600; opacity: 0.75; }
        .fc-event-title { font-size: 11px; font-weight: 700; line-height: 1.3; }
        .fc-event-chip { display: inline-block; font-size: 9px; font-weight: 700; padding: 1px 6px; border-radius: 20px; margin-top: 2px; align-self: flex-start; }
        .fc-more { font-size: 10px; color: var(--dash-gray, #64748b); font-weight: 600; padding-left: 2px; }

        .fc-list { display: flex; flex-direction: column; }
        .fc-list-group { border-bottom: 1px solid var(--dash-border, #f1f5f9); }
        .fc-list-date { padding: 10px 16px; font-size: 12px; font-weight: 700; color: var(--dash-gray, #64748b); background: var(--dash-page-bg, #f8fafc); border-bottom: 1px solid var(--dash-border, #f1f5f9); }
        .fc-list-event { display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-bottom: 1px solid var(--dash-border, #f8fafc); }
        .fc-list-time { font-size: 12px; font-weight: 600; color: var(--dash-gray, #374151); white-space: nowrap; min-width: 80px; }
        .fc-list-title { font-size: 13px; font-weight: 700; color: var(--dash-text, #0f172a); }

        .fc-legend { display: flex; align-items: center; gap: 16px; padding: 12px 16px; border-top: 1px solid var(--dash-border, #f1f5f9); flex-wrap: wrap; }
        .fc-legend-item { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--dash-gray, #64748b); font-weight: 500; }
        .fc-legend-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }

        .fc-sidebar { display: flex; flex-direction: column; gap: 12px; }
        .fc-side-card { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 12px; padding: 14px 16px; }
        .fc-side-title { font-size: 13px; font-weight: 800; color: var(--dash-text, #0f172a); margin-bottom: 12px; }

        .fc-mini-cal { background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 12px; padding: 12px 14px; }
        .fc-mini-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
        .fc-mini-nav span { font-size: 12px; font-weight: 700; color: var(--dash-text, #0f172a); }
        .fc-mini-nav button { background: none; border: none; cursor: pointer; color: var(--dash-gray, #64748b); font-size: 15px; padding: 2px 6px; }
        .fc-mini-nav button:hover { color: #ff6b35; }
        .fc-mini-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
        .fc-mini-header { font-size: 9px; font-weight: 700; color: var(--dash-gray, #94a3b8); text-align: center; padding: 3px 0; }
        .fc-mini-day { font-size: 11px; color: var(--dash-gray, #374151); text-align: center; padding: 4px 2px; border-radius: 50%; cursor: pointer; }
        .fc-mini-day.other { color: #cbd5e1; }
        .fc-mini-day.today { background: #ff6b35; color: #fff; font-weight: 800; border-radius: 50%; }
        .fc-mini-day.has-ev { background: #eff6ff; color: #2563eb; font-weight: 700; border-radius: 50%; }
        .fc-mini-day.today.has-ev { background: #ff6b35; color: #fff; }

        .fc-select { width: 100%; border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 8px; padding: 8px 10px; font-size: 12px; color: var(--dash-gray, #374151); background: var(--dash-card-bg, #fff); margin-bottom: 8px; cursor: pointer; }
        .fc-apply-btn { width: 100%; background: #ff6b35; color: #fff; border: none; border-radius: 8px; padding: 9px; font-size: 13px; font-weight: 700; cursor: pointer; margin-top: 4px; }
        .fc-apply-btn:hover { background: #e55a25; }
        .fc-clear-btn { background: none; border: none; color: #ff6b35; font-size: 12px; font-weight: 700; cursor: pointer; padding: 0; }

        .fc-upcoming-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--dash-border, #f1f5f9); }
        .fc-upcoming-row:last-child { border-bottom: none; }
        .fc-upcoming-title { font-size: 12px; font-weight: 700; color: var(--dash-text, #0f172a); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .fc-upcoming-date { font-size: 10px; color: var(--dash-gray, #94a3b8); margin-top: 1px; }

        .fc-quick-btn { display: flex; align-items: center; justify-content: center; gap: 6px; background: var(--dash-page-bg, #f8fafc); border: 1.5px solid var(--dash-border, #e2e8f0); border-radius: 8px; padding: 9px 8px; font-size: 11px; font-weight: 700; color: var(--dash-gray, #374151); cursor: pointer; }
        .fc-quick-btn:hover { border-color: #ff6b35; color: #ff6b35; background: #fff8f5; }

        /* Calendar */
        .ap-cal-card {
          background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; padding: 14px 16px;
          /* Fills the row so it lines up with the featured exam card beside it */
          flex: 1; display: flex; flex-direction: column;
        }
        .ap-cal-card .ap-cal-legend { margin-top: auto; }
        .ap-cal-card .ap-cal-grid { margin-bottom: 10px; }
        .ap-cal-header {
          display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;
        }
        .ap-cal-month { font-size: 13px; font-weight: 700; color: var(--dash-text, #0f172a); }
        .ap-cal-nav {
          background: transparent; border: none; cursor: pointer; font-size: 16px;
          color: var(--dash-gray, #64748b); width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;
          border-radius: 6px; transition: background 0.15s;
        }
        .ap-cal-nav:hover { background: var(--dash-border, #f1f5f9); }
        .ap-cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
        .ap-cal-dow { font-size: 9px; font-weight: 700; color: var(--dash-gray, #94a3b8); text-align: center; padding: 4px 0; }
        .ap-cal-day {
          font-size: 11px; font-weight: 500; color: var(--dash-gray, #374151); text-align: center;
          padding: 5px 2px; border-radius: 6px; cursor: default;
        }
        .ap-cal-day.empty { }
        .ap-cal-day.today { background: #ff6b35; color: #fff; font-weight: 700; }
        .ap-cal-day.has-asm { background: #dcfce7; color: #16a34a; font-weight: 700; border-radius: 50%; }
        .ap-cal-day.today.has-asm { background: #dcfce7; color: #16a34a; box-shadow: inset 0 0 0 2px #ff6b35; }
        .ap-cal-legend { display: flex; justify-content: center; gap: 16px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--dash-border, #f1f5f9); color: var(--dash-gray, #64748b); font-size: 11px; font-weight: 600; }
        .ap-cal-legend span { display: inline-flex; align-items: center; gap: 6px; }
        .ap-cal-legend i { width: 10px; height: 10px; border-radius: 50%; }
        .ap-cal-legend i.is-exam { background: #dcfce7; box-shadow: inset 0 0 0 1.5px #16a34a; }
        .ap-cal-legend i.is-today { background: #ff6b35; }
        .ap-cal-events { margin-top: 10px; display: flex; flex-direction: column; gap: 0; }
        .ap-cal-event { display: flex; align-items: center; gap: 8px; padding: 7px 2px; border-bottom: 1px solid var(--dash-border, #f1f5f9); }
        .ap-cal-event:last-child { border-bottom: none; }
        .ap-cal-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
        .ap-cal-event-date { font-size: 11px; color: var(--dash-gray, #374151); font-weight: 500; white-space: nowrap; }
        .ap-cal-event-time { font-size: 11px; color: var(--dash-gray, #374151); font-weight: 500; white-space: nowrap; }
        .ap-cal-event-title { font-size: 11px; color: var(--dash-text, #0f172a); font-weight: 700; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ap-cal-view-all {
          display: inline-flex; align-items: center; gap: 4px;
          background: transparent; border: none; color: #ff6b35;
          font-size: 13px; font-weight: 700; cursor: pointer;
          padding: 10px 0 2px; text-decoration: none;
          border-top: 1px solid var(--dash-border, #f1f5f9); margin-top: 10px; width: 100%; justify-content: center;
        }
        .ap-cal-view-all:hover { color: #e55a25; }

        /* Sidebar: Journey */
        .ap-journey-card {
          background: var(--dash-card-bg, #fff); border: 1px solid var(--dash-border, #e2e8f0); border-radius: 14px; padding: 16px;
        }
        .ap-journey-title { font-size: 14px; font-weight: 800; color: var(--dash-text, #0f172a); margin: 0 0 14px; }
        .ap-journey-steps { display: flex; flex-direction: column; }
        .ap-journey-step { display: flex; gap: 12px; align-items: flex-start; }
        .ap-journey-icon-col { display: flex; flex-direction: column; align-items: center; flex-shrink: 0; width: 28px; }
        .ap-journey-icon {
          width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center;
          justify-content: center; flex-shrink: 0;
          background: var(--dash-page-bg, #f1f5f9); color: var(--dash-gray, #cbd5e1); border: 2px solid var(--dash-border, #e2e8f0);
        }
        .ap-jstep-done .ap-journey-icon { background: #22c55e; color: #fff; border-color: #22c55e; }
        .ap-jstep-live .ap-journey-icon { background: #ff6b35; color: #fff; border-color: #ff6b35; }
        .ap-journey-line { width: 2px; flex: 1; background: var(--dash-border, #e2e8f0); margin: 3px 0; min-height: 18px; }
        .ap-jstep-done .ap-journey-line { background: #22c55e; }
        .ap-journey-content { padding-top: 4px; padding-bottom: 14px; }
        .ap-journey-name { font-size: 12px; font-weight: 700; color: var(--dash-text, #0f172a); }
        .ap-jstep-live .ap-journey-name { color: #ff6b35; }
        .ap-journey-sub { font-size: 10px; color: var(--dash-gray, #94a3b8); margin-top: 2px; }
        .ap-jstep-done .ap-journey-sub { color: var(--dash-gray, #64748b); }
        .ap-jstep-live .ap-journey-sub { color: var(--dash-gray, #64748b); }
        .ap-jstep-badge {
          font-size: 9px; font-weight: 700; color: #ff6b35;
          background: #fff3ee; border: 1px solid #ffcfb8;
          border-radius: 20px; padding: 1px 7px; white-space: nowrap;
        }
        .ap-journey-illustration {
          margin: 4px 0 8px; padding: 8px; background: var(--dash-page-bg, #f8fafc);
          border-radius: 10px; display: flex; align-items: center; justify-content: center;
        }
        .ap-journey-cta { padding-top: 4px; }
        .ap-journey-cta-title { font-size: 13px; font-weight: 800; color: var(--dash-text, #0f172a); margin-bottom: 4px; }
        .ap-journey-cta-text { font-size: 11px; color: var(--dash-gray, #64748b); margin: 0 0 10px; line-height: 1.5; }
        .ap-journey-cta-btn {
          width: 100%; background: #ff6b35; border: none; color: #fff; border-radius: 10px;
          padding: 10px; font-size: 13px; font-weight: 700; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: background 0.15s;
        }
        .ap-journey-cta-btn:hover { background: #e55a25; }

        /* ── Modal styles ──────────────────────────────────────────────── */
        .am-section-label {
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #555;
          margin: 1.5rem 0 0.75rem;
        }

        /* Progress tracker */
        .am-progress-bar {
          display: flex;
          align-items: center;
          gap: 0;
          background: #0d0d0d;
          border: 1px solid #1f1f1f;
          border-radius: 12px;
          padding: 1rem 1.25rem;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .am-step {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.25rem;
          min-width: 72px;
        }

        .am-step-icon {
          width: 38px; height: 38px;
          border-radius: 10px;
          background: #1a1a1a;
          border: 1px solid #2a2a2a;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.2s;
        }

        .am-step.live .am-step-icon  { background: rgba(255,107,53,0.18); border-color: #ff6b35; }
        .am-step.done .am-step-icon  { background: rgba(40,167,69,0.15);  border-color: #28a745; }

        .am-step-label {
          font-size: 0.68rem;
          font-weight: 700;
          color: #666;
          letter-spacing: 0.05em;
        }

        .am-step.live .am-step-label { color: #ff6b35; }
        .am-step.done .am-step-label { color: #28a745; }

        .am-step-tag {
          font-size: 0.6rem;
          font-weight: 600;
          background: #1a1a1a;
          color: #555;
          padding: 0.1rem 0.4rem;
          border-radius: 4px;
        }

        .am-step-tag.live { background: rgba(255,107,53,0.15); color: #ff6b35; }
        .am-step-tag.done { background: rgba(40,167,69,0.12);  color: #28a745; }

        .am-connector {
          flex: 1;
          height: 1px;
          background: #222;
          min-width: 20px;
          align-self: flex-start;
          margin-top: 19px;
        }

        .am-connector.done { background: #28a745; }

        /* Round cards */
        .am-round-card {
          background: #0d0d0d;
          border: 1px solid #1f1f1f;
          border-radius: 12px;
          padding: 1rem 1.25rem;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 1rem;
          transition: border-color 0.2s;
        }

        .am-round-card.active    { border-color: #ff6b3566; }
        .am-round-card.completed { border-color: #28a74544; }

        .am-round-left {
          display: flex;
          align-items: flex-start;
          gap: 0.85rem;
          flex: 1;
          min-width: 0;
        }

        .am-round-icon-wrap {
          width: 40px; height: 40px; flex-shrink: 0;
          border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
        }

        .am-round-title {
          color: #fff;
          font-weight: 700;
          font-size: 0.95rem;
        }

        .am-status-pill {
          font-size: 0.68rem;
          font-weight: 700;
          padding: 0.18rem 0.55rem;
          border-radius: 20px;
          letter-spacing: 0.03em;
        }

        .am-dates {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          color: #666;
          font-size: 0.75rem;
          margin: 0.3rem 0 0.45rem;
          flex-wrap: wrap;
        }

        .am-arrow { color: #444; }

        .am-meta-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
        }

        .am-chip {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          background: #141414;
          border: 1px solid #242424;
          color: #999;
          font-size: 0.73rem;
          padding: 0.2rem 0.55rem;
          border-radius: 6px;
        }

        /* CTA button */
        .am-cta {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          background: #1a1a1a;
          border: 1px solid #2a2a2a;
          color: #666;
          padding: 0.5rem 1.1rem;
          border-radius: 8px;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: not-allowed;
          transition: all 0.2s;
          white-space: nowrap;
          align-self: center;
        }

        .am-cta.enabled {
          background: #ff6b35;
          border-color: #ff6b35;
          color: #000;
          cursor: pointer;
          font-weight: 700;
        }

        .am-cta.enabled:hover {
          background: #ff9a5c;
          border-color: #ff9a5c;
        }

        /* ── Results section ─────────────────────────────────────────── */
        .am-result-summary {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
          gap: 0.75rem;
          margin-bottom: 1rem;
        }

        .am-result-stat {
          background: #0d0d0d;
          border: 1px solid #1f1f1f;
          border-radius: 10px;
          padding: 0.85rem 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .am-result-stat-label {
          font-size: 0.68rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #555;
        }

        .am-result-stat-value {
          font-size: 1.1rem;
          font-weight: 700;
          color: #fff;
        }

        .am-result-stat-value.pass  { color: #28a745; }
        .am-result-stat-value.fail  { color: #dc3545; }
        .am-result-stat-value.approval-approved { color: #28a745; }
        .am-result-stat-value.approval-rejected { color: #dc3545; }
        .am-result-stat-value.approval-pending  { color: #ffc107; }

        /* Per-round result rows */
        .am-round-results {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          margin-bottom: 1rem;
        }

        .am-rr-row {
          display: flex;
          align-items: center;
          gap: 1rem;
          background: #0d0d0d;
          border: 1px solid #1f1f1f;
          border-radius: 10px;
          padding: 0.75rem 1rem;
          flex-wrap: wrap;
        }

        .am-rr-row.passed { border-color: rgba(40,167,69,0.25); }
        .am-rr-row.failed { border-color: rgba(220,53,69,0.2);  }

        .am-rr-left {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          min-width: 140px;
        }

        .am-rr-type-icon {
          display: flex;
          align-items: center;
          transform: scale(0.85);
          opacity: 0.8;
        }

        .am-rr-label {
          color: #fff;
          font-weight: 600;
          font-size: 0.88rem;
        }

        .am-rr-scores {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          min-width: 90px;
        }

        .am-rr-score {
          color: #ccc;
          font-size: 0.88rem;
          font-weight: 600;
        }

        .am-rr-pct {
          color: #888;
          font-size: 0.78rem;
        }

        .am-rr-bar-wrap {
          flex: 1;
          min-width: 80px;
        }

        .am-rr-bar {
          height: 6px;
          background: #1a1a1a;
          border-radius: 3px;
          overflow: hidden;
        }

        .am-rr-fill {
          height: 100%;
          border-radius: 3px;
          transition: width 0.4s ease;
        }

        .am-rr-badge {
          font-size: 0.72rem;
          font-weight: 700;
          padding: 0.2rem 0.6rem;
          border-radius: 6px;
          white-space: nowrap;
        }

        .am-rr-badge.pass { background: rgba(40,167,69,0.15);  color: #28a745; }
        .am-rr-badge.fail { background: rgba(220,53,69,0.12);  color: #dc3545; }

        /* Admin comments */
        .am-comments-box {
          background: #0d0d0d;
          border: 1px solid #2a2a2a;
          border-left: 3px solid #ff6b35;
          border-radius: 10px;
          padding: 1rem 1.25rem;
        }

        .am-comments-label {
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #ff6b35;
          margin: 0 0 0.5rem;
        }

        .am-comments-text {
          color: #ccc;
          font-size: 0.9rem;
          line-height: 1.6;
          margin: 0;
          font-style: italic;
        }

        /* remove margin */
        .main-content-wrapper {
          margin-top: 0 !important;
        }

        /* 🔥 TARGET INLINE STYLE PARENT */
        div[style*="padding: 24px"] {
          padding: 0 !important;
        }
        .assessment-modal .modal-content {
          background: #000;
          border-radius: 0;
          height: 100vh;
        }
        
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes slideIn {
          from {
            transform: translateY(20px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        
        .modal-content {
          animation: slideIn 0.3s ease-out;
        }
        
        ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        
        ::-webkit-scrollbar-track {
          background: #111;
        }
        
        ::-webkit-scrollbar-thumb {
          background: #ff6b35;
          border-radius: 4px;
        }
        
        ::-webkit-scrollbar-thumb:hover {
          background: #ff9a5c;
        }

        .violation-alert.modal { z-index: 99999999 !important; }
      `}</style>
    </div>
  )
}
