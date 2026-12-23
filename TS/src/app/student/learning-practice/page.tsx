import React, { useState, useEffect } from "react"
import PageMetaData from "@/components/PageMetaData"
import LearningPractice from "./components/LearningPractice"
import ReadingPractice from "./components/ReadingPractice"
import VocabularyPractice from "./components/VocabularyPractice"
import GrammarLessons from "@/app/student/grammar-lessons/components/GrammarLessons"
import { useSearchParams } from "react-router-dom"
import { useAuthContext } from "@/context/useAuthContext"
import { GRAMMAR_LEVELS, ALL_EXAMS, MODULE_PASS_EXAMS, examId } from "@/app/student/grammar-lessons/grammarContent"
import {
  FaHeadphones, FaBookOpen, FaFont, FaArrowRight, FaArrowLeft,
  FaCheckCircle, FaMicrophone, FaClipboardList, FaChartLine,
  FaStar, FaFire, FaBullseye, FaLightbulb, FaBrain, FaLayerGroup,
} from "react-icons/fa"
import boyImg from "@/assets/images/Boy.png"

const ORANGE  = "#ff6b00"
const BLUE    = "#3b82f6"
const PURPLE  = "#8b5cf6"
const GREEN   = "#16a34a"

// Reads the same --dash-* CSS vars StudentLayout sets for dark mode
// (light-mode values as fallback), so this page re-themes along with
// the rest of the portal without needing its own theme plumbing.
const PAGE_BG     = "var(--dash-page-bg, #f8fafc)"
const CARD_BG     = "var(--dash-card-bg, #ffffff)"
const PAGE_BORDER = "var(--dash-border, #f1f5f9)"
const PAGE_TEXT   = "var(--dash-text, #0f172a)"
const PAGE_GRAY   = "var(--dash-gray, #64748b)"
// Every tab (overview, Grammar, Listening, Reading, Vocabulary) uses this header height,
// so switching tabs never makes the top banner jump. Keep in sync with the section heroes.
const HEADER_HEIGHT = 190

// Per-section purchase info for the score table's action button.
// Grammar is free for every student; the other three are part of the Learning Practice module.
const SECTION_MODULE: Record<string, string | undefined> = {
  grammar: undefined,
  listening: "learningPracticeListening",
  reading: "learningPracticeReading",
  vocabulary: "learningPracticeVocabulary",
}

const NAV_CARDS = [
  { id: "grammar",   label: "Grammar",   color: GREEN,  bg: "#f0fdf4", Icon: FaFont,      desc: "Learn grammar level by level with lessons and practice quizzes" },
  { id: "listening", label: "Listening", color: ORANGE, bg: "#fff7f0", Icon: FaHeadphones, desc: "Improve your listening comprehension with AI-powered audio challenges" },
  { id: "reading",   label: "Reading",   color: BLUE,   bg: "#eff6ff", Icon: FaBookOpen,  desc: "Enhance reading skills with interactive passages and comprehension exercises" },
  { id: "vocabulary",label: "Vocabulary",color: PURPLE, bg: "#faf5ff", Icon: FaBrain,     desc: "Build your vocabulary with contextual learning and smart quizzes" },
]

const VIEWS = ["overview", "listening", "reading", "vocabulary", "grammar"] as const
type View = typeof VIEWS[number]
const VIEW_TITLES: Record<View, string> = {
  overview: "English Practice", listening: "Listening Practice", reading: "Reading Practice",
  vocabulary: "Vocabulary Practice", grammar: "Grammar Lessons",
}

type GrammarRow = { topicId: string; bestPercent?: number; lastPercent?: number; attempts?: number; passed?: boolean; lastAttemptAt?: string }
type VocabStats = { quizAttempts?: number; quizBestScore?: number | null; quizLatestScore?: number | null; totalWordsLearned?: number; wordsMastered?: number; currentLevel?: string }

type PracticeHistory = {
  attemptsUsed: number
  monthlyLimit: number
  summary: { bestScore: number | null; latestScore: number | null }
}

const EnglishPractice = () => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const token = user?.token

  // The open section lives in ?view= so a reload (or a Grammar lesson link) keeps the student where they were.
  const [searchParams, setSearchParams] = useSearchParams()
  const viewParam = searchParams.get("view") as View | null
  const view: View = viewParam && (VIEWS as readonly string[]).includes(viewParam) ? viewParam : "overview"
  const setView = (v: View) => setSearchParams(v === "overview" ? {} : { view: v })
  const inGrammarLesson = view === "grammar" && !!(searchParams.get("lesson") || searchParams.get("exam"))
  const [listeningStats, setListeningStats] = useState<PracticeHistory | null>(null)
  const [readingStats, setReadingStats]     = useState<PracticeHistory | null>(null)

  const [grammarProgress, setGrammarProgress] = useState<GrammarRow[] | null>(null)
  const [grammarBank, setGrammarBank] = useState<{ id: string; levelId: number; moduleKey: string }[]>([])
  const [vocabStats, setVocabStats] = useState<VocabStats | null>(null)

  // Scores for the overview table — refreshed whenever the student comes back to the overview.
  useEffect(() => {
    if (!token || !baseURL || view !== "overview") return
    const headers = { Authorization: `Bearer ${token}` }
    fetch(`${baseURL}/learning/listening/history`, { headers })
      .then(r => r.json()).then(setListeningStats).catch(() => {})
    fetch(`${baseURL}/learning/reading/history`, { headers })
      .then(r => r.json()).then(setReadingStats).catch(() => {})
    fetch(`${baseURL}/api/student/grammar-lessons/progress`, { headers })
      .then(r => r.json()).then(d => { if (d?.success) setGrammarProgress(d.progress || []) }).catch(() => {})
    fetch(`${baseURL}/api/student/grammar-lessons/exams`, { headers })
      .then(r => r.json()).then(d => { if (d?.success) setGrammarBank(d.exams || []) }).catch(() => {})
    fetch(`${baseURL}/learning/vocab/stats`, { headers })
      .then(r => r.json()).then(d => { if (d && !d.error) setVocabStats(d) }).catch(() => {})
  }, [token, baseURL, view])

  // Full access (status === 'approved', same as institute-granted students)
  // OR a standalone "learningPractice" module purchase both unlock the full
  // 30-attempt monthly allowance for Listening + Reading — server-enforced
  // in learningRoutes.js. Shown here on the hub overview so a student sees
  // the price before drilling into either sub-feature.
  type ModulePlan = "6months" | "12months"
  const [moduleInfo, setModuleInfo] = useState<{ fullAccess: boolean; active: boolean; plans: Record<ModulePlan, number>; label: string } | null>(null)
  const [buyingPlan, setBuyingPlan] = useState<ModulePlan | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<ModulePlan>("12months")
  const [buyError, setBuyError] = useState<string | null>(null)

  const fetchModuleAccess = () => {
    if (!token) return
    fetch(`${baseURL}/api/student/module-access`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (!data.success) return
        const mod = data.modules?.learningPractice
        setModuleInfo({
          fullAccess: !!data.fullAccess,
          active: !!mod?.active,
          plans: { "6months": mod?.plans?.["6months"] ?? 19900, "12months": mod?.plans?.["12months"] ?? 34900 },
          label: mod?.label ?? "Learning Practice",
        })
      })
      .catch(() => {})
  }
  useEffect(fetchModuleAccess, [token, baseURL])

  const hasAccess = moduleInfo ? (moduleInfo.fullAccess || moduleInfo.active) : user?.status?.toLowerCase() === "approved"
  // A locked student's base allowance is always 0, so any remaining
  // allowance on Listening/Reading can only have come from a bought
  // single-attempt (₹9) bonus for that specific section (see
  // bumpMonthlyLimit in moduleAccessRoutes.js) — each section is sold and
  // tracked separately now, unlike the old combined "buy both" purchase.
  const listeningBonusAvailable = !hasAccess && !!listeningStats && listeningStats.monthlyLimit > listeningStats.attemptsUsed
  const readingBonusAvailable = !hasAccess && !!readingStats && readingStats.monthlyLimit > readingStats.attemptsUsed
  // Vocabulary has no monthlyLimit field to read — its bonus lives in the
  // AttemptBonus ledger instead (see attemptBonus.js), fetched separately.
  const [vocabBonusRemaining, setVocabBonusRemaining] = useState(0)
  const fetchVocabBonus = () => {
    if (!token) return
    fetch(`${baseURL}/api/student/module-access/single-attempt/bonus/learningPracticeVocabulary`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => { if (data.success) setVocabBonusRemaining(data.bonusRemaining ?? 0) })
      .catch(() => {})
  }
  useEffect(fetchVocabBonus, [token, baseURL])
  const vocabBonusAvailable = !hasAccess && vocabBonusRemaining > 0

  const buyModule = (plan: ModulePlan) => {
    if (!token || buyingPlan) return
    setBuyingPlan(plan)
    setBuyError(null)
    fetch(`${baseURL}/api/student/module-access/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ moduleKey: "learningPractice", plan }),
    })
      .then((r) => r.json())
      .then((order) => {
        if (!order.success) throw new Error(order.message || "Failed to start payment")
        const options = {
          key: order.key,
          amount: order.amount,
          currency: order.currency,
          name: "Eklav",
          description: order.moduleLabel,
          order_id: order.orderId,
          prefill: { name: (user as any)?.fullName || "", email: user?.email || "" },
          theme: { color: "#ff7a00" },
          handler: async (response: any) => {
            try {
              const verifyRes = await fetch(`${baseURL}/api/student/module-access/verify`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ ...response, moduleKey: "learningPractice", plan }),
              })
              const verifyData = await verifyRes.json()
              if (!verifyData.success) throw new Error(verifyData.message || "Payment verification failed")
              fetchModuleAccess()
            } catch (e: any) {
              setBuyError(e.message || "Payment verification failed. Contact support.")
            } finally {
              setBuyingPlan(null)
            }
          },
          modal: { ondismiss: () => setBuyingPlan(null) },
        }
        const razorpay = new (window as any).Razorpay(options)
        razorpay.on("payment.failed", (response: any) => {
          setBuyError(`Payment failed: ${response.error?.description || "Unknown error"}`)
          setBuyingPlan(null)
        })
        razorpay.open()
      })
      .catch((e) => { setBuyError(e.message || "Failed to start payment"); setBuyingPlan(null) })
  }

  // Buy one attempt outright for a small fixed fee instead of the 6/12-month
  // unlock — each of the 3 sections (Listening/Reading/Vocabulary) is its
  // own ₹9 purchase now, rather than one combined "Listening + Reading"
  // bundle, so a student who only cares about one section doesn't pay for
  // the others. `refresh` re-fetches whatever stats that section's card
  // needs to reflect the new bonus.
  const SINGLE_ATTEMPT_PRICE_RUPEES = 9
  const [buyingAttemptFor, setBuyingAttemptFor] = useState<string | null>(null)
  const buySectionAttempt = (moduleKey: string, refresh: () => void) => {
    if (!token || buyingAttemptFor) return
    setBuyingAttemptFor(moduleKey)
    setBuyError(null)
    fetch(`${baseURL}/api/student/module-access/single-attempt/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ moduleKey }),
    })
      .then((r) => r.json())
      .then((order) => {
        if (!order.success) throw new Error(order.message || "Failed to start payment")
        const options = {
          key: order.key,
          amount: order.amount,
          currency: order.currency,
          name: "Eklav",
          description: order.moduleLabel,
          order_id: order.orderId,
          prefill: { name: (user as any)?.fullName || "", email: user?.email || "" },
          theme: { color: "#ff7a00" },
          handler: async (response: any) => {
            try {
              const verifyRes = await fetch(`${baseURL}/api/student/module-access/single-attempt/verify`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ ...response, moduleKey }),
              })
              const verifyData = await verifyRes.json()
              if (!verifyData.success) throw new Error(verifyData.message || "Payment verification failed")
              refresh()
            } catch (e: any) {
              setBuyError(e.message || "Payment verification failed. Contact support.")
            } finally {
              setBuyingAttemptFor(null)
            }
          },
          modal: { ondismiss: () => setBuyingAttemptFor(null) },
        }
        const razorpay = new (window as any).Razorpay(options)
        razorpay.on("payment.failed", (response: any) => {
          setBuyError(`Payment failed: ${response.error?.description || "Unknown error"}`)
          setBuyingAttemptFor(null)
        })
        razorpay.open()
      })
      .catch((e) => { setBuyError(e.message || "Failed to start payment"); setBuyingAttemptFor(null) })
  }

  const fetchListeningStats = () => {
    if (!token) return
    fetch(`${baseURL}/learning/listening/history`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()).then(setListeningStats).catch(() => {})
  }
  const fetchReadingStats = () => {
    if (!token) return
    fetch(`${baseURL}/learning/reading/history`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()).then(setReadingStats).catch(() => {})
  }

  const goTo = (id: string) => setView(id as View)

  // ── Score table rows ──
  type ScoreRow = {
    id: string; label: string; color: string; bg: string; Icon: typeof FaFont
    main: string; sub: string; bar: number | null
    best: number | null; last: number | null
  }
  const pctOf = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0)
  // Grammar: each module has a built-in quick check + exams from the admin exam bank ("x-…");
  // a module is complete after passing MODULE_PASS_EXAMS of them (same rule as GrammarLessons).
  // Rows from the older topic-based course are ignored.
  const examIds = new Set([...ALL_EXAMS.map(e => e.id), ...grammarBank.map(e => e.id)])
  const g = (grammarProgress ?? []).filter(r => examIds.has(r.topicId))
  const gAttempted = g.filter(r => (r.attempts ?? 0) > 0)
  const gLast = [...gAttempted].sort((a, b) => String(b.lastAttemptAt ?? "").localeCompare(String(a.lastAttemptAt ?? "")))[0]
  const gPassed = new Set(g.filter(r => r.passed).map(r => r.topicId))
  const moduleDone = (levelId: number, key: string) => {
    const ids = [examId(levelId, key as any), ...grammarBank.filter(e => e.levelId === levelId && e.moduleKey === key).map(e => e.id)]
    return ids.filter(id => gPassed.has(id)).length >= Math.min(MODULE_PASS_EXAMS, ids.length)
  }
  const gModules = GRAMMAR_LEVELS.reduce((n, l) => n + l.modules.length, 0)
  const gDone = GRAMMAR_LEVELS.reduce((n, l) => n + l.modules.filter(m => moduleDone(l.id, m.key)).length, 0)
  const gLevel = GRAMMAR_LEVELS.find(l => l.modules.some(m => !moduleDone(l.id, m.key)))
  const historyRow = (stats: PracticeHistory | null) => {
    const used = stats?.attemptsUsed ?? 0
    const limit = stats?.monthlyLimit ?? 0
    return {
      main: stats ? `${used} / ${limit} attempts` : "--",
      sub: "This month",
      bar: limit > 0 ? pctOf(used, limit) : null,
      best: stats?.summary?.bestScore ?? null,
      last: stats?.summary?.latestScore ?? null,
    }
  }
  const nav = (id: string) => NAV_CARDS.find(n => n.id === id)!
  const SCORE_ROWS: ScoreRow[] = [
    {
      ...nav("grammar"),
      main: grammarProgress ? `${gDone} / ${gModules} modules` : "--",
      sub: gLevel ? `Now on Level ${gLevel.id} · ${gLevel.name}` : "All levels completed",
      bar: grammarProgress ? pctOf(gDone, gModules) : null,
      best: gAttempted.length ? Math.max(...gAttempted.map(r => r.bestPercent ?? 0)) : null,
      last: gLast?.lastPercent ?? null,
    },
    { ...nav("listening"), ...historyRow(listeningStats) },
    { ...nav("reading"), ...historyRow(readingStats) },
    {
      ...nav("vocabulary"),
      main: vocabStats ? `${vocabStats.totalWordsLearned ?? 0} words learned` : "--",
      sub: vocabStats ? `${vocabStats.quizAttempts ?? 0} quizzes · ${vocabStats.wordsMastered ?? 0} mastered` : "",
      bar: null,
      best: vocabStats?.quizBestScore ?? null,
      last: vocabStats?.quizLatestScore ?? null,
    },
  ]
  const rating = (v: number | null) =>
    v === null ? { text: "Not started", fg: "#64748b", bg: "#f1f5f9" }
      : v >= 80 ? { text: "Excellent", fg: "#15803d", bg: "#dcfce7" }
      : v >= 60 ? { text: "Good", fg: "#1d4ed8", bg: "#dbeafe" }
      : { text: "Keep going", fg: "#c2410c", bg: "#ffedd5" }
  const goBack = () => setView("overview")

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: PAGE_BG, fontFamily: "'Inter','Segoe UI',sans-serif" }}>
      <PageMetaData title="English Practice" />

      {/* ── Left Sidebar ── hidden inside a grammar lesson, which has its own lesson sidebar */}
      {!inGrammarLesson && (
      <div style={{ width: 260, background: CARD_BG, borderRight: `1px solid ${PAGE_BORDER}`, display: "flex", flexDirection: "column", padding: "24px 14px", gap: 12, flexShrink: 0 }}>
        <button
          type="button"
          onClick={goBack}
          title="English Practice overview"
          style={{
            display: "flex", alignItems: "center", gap: 8, width: "100%", textAlign: "left", cursor: "pointer",
            fontSize: 16, fontWeight: 800, marginBottom: 8, padding: "8px 10px", borderRadius: 10,
            border: `1.5px solid ${view === "overview" ? ORANGE + "55" : "transparent"}`,
            background: view === "overview" ? ORANGE + "10" : "transparent",
            color: view === "overview" ? ORANGE : PAGE_TEXT,
          }}
        >
          <FaLayerGroup style={{ fontSize: 15, color: ORANGE, flexShrink: 0 }} /> English Practice
        </button>
        {NAV_CARDS.map(({ id, label, color, bg, Icon: NavIcon, desc }) => (
          <div
            key={id}
            onClick={() => goTo(id)}
            style={{
              background: view === id ? color + "10" : CARD_BG,
              border: `1.5px solid ${view === id ? color + "55" : PAGE_BORDER}`,
              borderRadius: 14, padding: "14px 14px 10px", cursor: "pointer",
              transition: "all 0.15s",
              boxShadow: view === id ? `0 4px 16px ${color}20` : "0 1px 4px rgba(0,0,0,0.04)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <NavIcon style={{ color, fontSize: 18 }} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 14, color: view === id ? color : PAGE_TEXT }}>{label}</div>
            </div>
            <div style={{ fontSize: 11, color: PAGE_GRAY, lineHeight: 1.5, marginBottom: 10 }}>{desc}</div>
            <button
              onClick={e => { e.stopPropagation(); goTo(id) }}
              style={{ width: 30, height: 30, borderRadius: "50%", border: `1.5px solid ${color}40`, background: bg, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <FaArrowRight style={{ color, fontSize: 11 }} />
            </button>
          </div>
        ))}
      </div>

      )}

      {/* ── Main Content ── */}
      {/* Lesson/exam view: no overflow here, so the grammar sidebar can stick to the page scroll. */}
      <div style={{ flex: 1, minWidth: 0, overflow: inGrammarLesson ? "visible" : "auto" }}>

        {view === "overview" ? (
          <div>
            {/* Hero Banner */}
            <div style={{
              background: "linear-gradient(120deg, #fffbf5 0%, #fff5e8 55%, #ffecd4 100%)",
              borderBottom: "1px solid #fde8c8",
              padding: "20px 32px 0",
              display: "flex", alignItems: "flex-end", justifyContent: "space-between",
              minHeight: HEADER_HEIGHT, position: "relative", overflow: "hidden",
            }}>
              <div style={{ position: "absolute", right: 0, left: "45%", top: 0, bottom: 0, opacity: 0.14, backgroundImage: "radial-gradient(circle, #cc5500 1.5px, transparent 1.5px)", backgroundSize: "18px 18px", pointerEvents: "none" }} />
              <div style={{ zIndex: 2, paddingBottom: 18 }}>
                <h1 style={{ fontSize: 28, fontWeight: 900, color: "#0f172a", margin: "0 0 4px", lineHeight: 1.1, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  English Practice
                  {!hasAccess && (
                    <span title="Unlock this module, or subscribe to a full plan" style={{ fontSize: 12, fontWeight: 800, background: ORANGE, color: "#fff", borderRadius: 20, padding: "4px 12px", display: "inline-flex", alignItems: "center", gap: 5 }}>
                      🔒 PREMIUM MODULE
                    </span>
                  )}
                </h1>
                <p style={{ fontSize: 13.5, color: "#64748b", margin: "0 0 12px" }}>Practice daily. Improve steadily. Excel confidently.</p>
                <div style={{ display: "flex", alignItems: "center", gap: 28, flexWrap: "wrap" }}>
                  {/* Same two header items as every section tab */}
                  {[
                    { Icon: FaLayerGroup, label: "Level-wise Practice", sub: "From basics to\nprofessional English" },
                    { Icon: FaChartLine,  label: "Track Progress",      sub: "See your scores improve\nlevel by level" },
                  ].map(({ Icon: BIcon, label, sub }) => (
                    <div key={label} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: 10, background: ORANGE + "18", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <BIcon style={{ color: ORANGE, fontSize: 16 }} />
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>{label}</div>
                        <div style={{ fontSize: 11, color: "#94a3b8", lineHeight: 1.5, whiteSpace: "pre-line" }}>{sub}</div>
                      </div>
                    </div>
                  ))}

                  {!hasAccess && (() => {
                    const price6 = (moduleInfo?.plans?.["6months"] ?? 19900) / 100
                    const price12 = (moduleInfo?.plans?.["12months"] ?? 34900) / 100
                    const betterValue = price12 / 12 < price6 / 6
                    const isBusy = buyingPlan === selectedPlan
                    return (
                      <div>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 0, background: "#fff", border: "1px solid #f0d9c0", borderRadius: 10, padding: 4 }}>
                          {(["6months", "12months"] as const).map((plan) => {
                            const price = plan === "6months" ? price6 : price12
                            const active = selectedPlan === plan
                            const highlight = plan === "12months" && betterValue
                            return (
                              <button
                                key={plan}
                                onClick={() => setSelectedPlan(plan)}
                                style={{
                                  position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 1,
                                  padding: "6px 14px", borderRadius: 7, minWidth: 78,
                                  border: active ? `1.5px solid ${ORANGE}` : "1.5px solid transparent", cursor: "pointer",
                                  background: active ? "#fff7ed" : "transparent",
                                }}
                              >
                                {highlight && (
                                  <span style={{
                                    position: "absolute", top: -8, right: -4, background: "#16a34a", color: "#fff", fontSize: 8.5,
                                    fontWeight: 700, letterSpacing: 0.2, borderRadius: 10, padding: "2px 5px", whiteSpace: "nowrap",
                                  }}>
                                    BEST
                                  </span>
                                )}
                                <span style={{ fontSize: 10.5, fontWeight: 700, color: active ? ORANGE : "#999", whiteSpace: "nowrap" }}>
                                  {plan === "6months" ? "6 Months" : "12 Months"}
                                </span>
                                <span style={{ fontSize: 14, fontWeight: 800, color: "#1a1a1a" }}>₹{price}</span>
                              </button>
                            )
                          })}
                          <button
                            onClick={() => buyModule(selectedPlan)}
                            disabled={!!buyingPlan || !moduleInfo}
                            style={{
                              display: "flex", alignItems: "center", gap: 6, background: ORANGE, border: "none", color: "#fff",
                              borderRadius: 7, padding: "9px 18px", fontSize: 12.5, fontWeight: 700, marginLeft: 6,
                              cursor: buyingPlan ? "not-allowed" : "pointer", opacity: buyingPlan && !isBusy ? 0.5 : 1,
                            }}
                          >
                            {isBusy ? "Processing…" : "Buy Now"}
                          </button>
                        </div>
                        {buyError && <div style={{ color: "#dc2626", fontSize: 11.5, marginTop: 6 }}>{buyError}</div>}
                      </div>
                    )
                  })()}
                </div>
              </div>
              <img src={boyImg} alt="English practice" style={{ height: 150, width: "auto", objectFit: "contain", alignSelf: "flex-end", zIndex: 2, flexShrink: 0 }} />
            </div>

            {/* Your Scores — one row per section (the sidebar opens each section) */}
            <div style={{ padding: "28px 28px 32px" }}>
              <div style={{ background: CARD_BG, borderRadius: 18, border: `1px solid ${PAGE_BORDER}`, boxShadow: "0 2px 12px rgba(0,0,0,0.05)", overflow: "hidden" }}>
                <div style={{ padding: "18px 24px", borderBottom: `1px solid ${PAGE_BORDER}`, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: "#fff7ed", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <FaChartLine style={{ color: ORANGE, fontSize: 17 }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: PAGE_TEXT }}>Your Scores</div>
                    <div style={{ fontSize: 12, color: PAGE_GRAY }}>Best and latest score in every section. Pick a section on the left to practise.</div>
                  </div>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", minWidth: 820, borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ background: PAGE_BG }}>
                        {["Section", "Progress", "Best Score", "Last Score", "Performance", ""].map((h, i) => (
                          <th key={i} style={{ textAlign: "left", padding: "11px 20px", fontSize: 11, fontWeight: 700, color: PAGE_GRAY, textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: `1px solid ${PAGE_BORDER}`, whiteSpace: "nowrap" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {SCORE_ROWS.map(({ id, label, color, bg, Icon: RIcon, main, sub, bar, best, last }) => {
                        const r = rating(best)
                        const moduleKey = SECTION_MODULE[id]
                        const bonusAvailable = id === "listening" ? listeningBonusAvailable
                          : id === "reading" ? readingBonusAvailable
                          : id === "vocabulary" ? vocabBonusAvailable : false
                        const refresh = id === "listening" ? fetchListeningStats
                          : id === "reading" ? fetchReadingStats
                          : fetchVocabBonus
                        const canEnter = !moduleKey || hasAccess || bonusAvailable
                        const isBuying = !!moduleKey && buyingAttemptFor === moduleKey
                        const cell: React.CSSProperties = { padding: "16px 20px", borderBottom: `1px solid ${PAGE_BORDER}`, verticalAlign: "middle" }
                        return (
                          <tr key={id}>
                            <td style={cell}>
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div style={{ width: 40, height: 40, borderRadius: 11, background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                  <RIcon style={{ color, fontSize: 18 }} />
                                </div>
                                <div>
                                  <div style={{ fontSize: 14, fontWeight: 800, color: PAGE_TEXT }}>{label}</div>
                                  <div style={{ fontSize: 11, color: PAGE_GRAY }}>{id === "grammar" ? "Free for all students" : "3 levels · AI questions"}</div>
                                </div>
                              </div>
                            </td>
                            <td style={{ ...cell, minWidth: 190 }}>
                              <div style={{ fontSize: 13, fontWeight: 700, color: PAGE_TEXT }}>{main}</div>
                              {sub && <div style={{ fontSize: 11, color: PAGE_GRAY, marginTop: 2 }}>{sub}</div>}
                              {bar !== null && (
                                <div style={{ marginTop: 7, height: 5, borderRadius: 5, background: PAGE_BG, overflow: "hidden", maxWidth: 170 }}>
                                  <div style={{ height: "100%", width: `${bar}%`, background: color, borderRadius: 5 }} />
                                </div>
                              )}
                            </td>
                            <td style={cell}>
                              {best === null ? <span style={{ fontSize: 20, fontWeight: 800, color: PAGE_GRAY }}>--</span> : (
                                <div>
                                  <span style={{ fontSize: 22, fontWeight: 900, color }}>{best}</span><span style={{ fontSize: 13, color: PAGE_GRAY }}>%</span>
                                  <div style={{ marginTop: 5, height: 4, borderRadius: 4, background: PAGE_BG, overflow: "hidden", width: 80 }}>
                                    <div style={{ height: "100%", width: `${best}%`, background: color, borderRadius: 4 }} />
                                  </div>
                                </div>
                              )}
                            </td>
                            <td style={cell}>
                              {last === null ? <span style={{ fontSize: 20, fontWeight: 800, color: PAGE_GRAY }}>--</span> : (
                                <span><span style={{ fontSize: 18, fontWeight: 800, color: PAGE_TEXT }}>{last}</span><span style={{ fontSize: 12, color: PAGE_GRAY }}>%</span></span>
                              )}
                            </td>
                            <td style={cell}>
                              <span style={{ display: "inline-block", fontSize: 11.5, fontWeight: 700, color: r.fg, background: r.bg, borderRadius: 20, padding: "4px 12px", whiteSpace: "nowrap" }}>{r.text}</span>
                            </td>
                            <td style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>
                              {canEnter ? (
                                <button
                                  onClick={() => goTo(id)}
                                  style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "transparent", border: `1.5px solid ${color}`, color, borderRadius: 10, padding: "7px 14px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
                                >
                                  {best === null ? "Start" : "Practice"} <FaArrowRight style={{ fontSize: 10 }} />
                                </button>
                              ) : (
                                <button
                                  onClick={() => buySectionAttempt(moduleKey!, refresh)}
                                  disabled={isBuying}
                                  title={`Try 1 ${label} attempt without committing to a plan`}
                                  style={{ display: "inline-flex", alignItems: "center", gap: 6, background: color, border: "none", color: "#fff", borderRadius: 10, padding: "8px 14px", fontSize: 12.5, fontWeight: 700, cursor: isBuying ? "not-allowed" : "pointer", opacity: isBuying ? 0.6 : 1 }}
                                >
                                  {isBuying ? "Processing…" : <>Try once · ₹{SINGLE_ATTEMPT_PRICE_RUPEES}</>}
                                </button>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {buyError && <div style={{ color: "#dc2626", fontSize: 12, padding: "10px 24px" }}>{buyError}</div>}
              </div>
            </div>
          </div>

        ) : (
          /* ── Practice Component View ── */
          <div>
            <PageMetaData title={VIEW_TITLES[view]} />
            {/* Section header sits flush at the top (same spot and height as the overview banner);
                the sidebar's "English Practice" entry goes back to the overview. A grammar lesson
                keeps padding because it has no banner. */}
            <div style={{ padding: inGrammarLesson ? "20px 28px" : 0 }}>
              {view === "listening"  && <LearningPractice />}
              {view === "reading"    && <ReadingPractice />}
              {view === "vocabulary" && <VocabularyPractice />}
              {view === "grammar"    && <GrammarLessons keepParams={{ view: "grammar" }} />}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default EnglishPractice
