import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  FaPlay, FaCheckCircle, FaMicrophone, FaChartLine, FaBullseye, FaStar, FaFire,
  FaFileAlt, FaQuestionCircle, FaLightbulb, FaChartBar, FaHeadphones, FaRedoAlt, FaMagic, FaSpinner,
  FaComments, FaNewspaper, FaPodcast, FaChalkboardTeacher, FaBook, FaBriefcase, FaRegClock,
} from 'react-icons/fa'
import type { IconType } from 'react-icons'
import { useAuthContext } from '@/context/useAuthContext'
import { FaLayerGroup as HeroLevelsIcon, FaChartLine as HeroProgressIcon } from 'react-icons/fa'
import { useSearchParams } from 'react-router-dom'
import { usePracticeLevel } from '../levels'
import headsetsImg from '@/assets/images/headsets.png'
import ListeningPlayer, { type ListeningExamSummary, type ListeningSource } from './ListeningPlayer'

type ListeningHistory = {
  monthlyLimit: number
  attemptsUsed: number
  remainingAttempts: number
  summary: {
    bestScore: number | null
    latestScore: number | null
    trend: string
  }
  attempts: { attempt: number; score: number; date: string }[]
}

const CATEGORY_ICON: Record<string, IconType> = {
  Conversations: FaComments, News: FaNewspaper, Interviews: FaMicrophone, Podcasts: FaPodcast,
  Lectures: FaChalkboardTeacher, Stories: FaBook, Business: FaBriefcase,
}
const CATEGORY_NAMES = Object.keys(CATEGORY_ICON)
const PASS = 70

const ListeningPractice: React.FC = () => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const token = user?.token

  // Full access (status === 'approved', same as institute-granted students)
  // OR a standalone "learningPractice" module purchase both give the full
  // monthly allowance — server-enforced in learningRoutes.js, so
  // `history.monthlyLimit` below is always the real number. Purchasing happens
  // on the English Practice hub page; this page only needs to know if it's unlocked.
  const [hasModuleAccess, setHasModuleAccess] = useState<boolean | null>(null)
  useEffect(() => {
    if (!token) return
    fetch(`${baseURL}/api/student/module-access`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => { if (data.success) setHasModuleAccess(!!data.fullAccess || !!data.modules?.learningPractice?.active) })
      .catch(() => {})
  }, [token, baseURL])
  const hasAccess = hasModuleAccess ?? (user?.status?.toLowerCase() === 'approved')

  const [history, setHistory] = useState<ListeningHistory | null>(null)
  const [historyLoading, setHistoryLoading] = useState(true)
  // Level + category come from the overview card (?level=, ?category=) and stay in the URL.
  const [difficulty, setDifficulty] = usePracticeLevel()
  const [searchParams] = useSearchParams()
  const [filter, setFilter] = useState(() => {
    const c = searchParams.get('category')
    return c && CATEGORY_NAMES.includes(c) ? c : 'All'
  })

  // Exam bank for the selected level (admin-managed: /eklavadmin/listening-exams).
  const [exams, setExams] = useState<ListeningExamSummary[] | null>(null)
  const [examsError, setExamsError] = useState(false)
  // The exam (or AI quick practice) being played — full-screen player.
  const [source, setSource] = useState<ListeningSource | null>(null)
  // Practice from the admin-uploaded exam bank, or a fresh AI exercise — the student chooses.
  const [mode, setMode] = useState<'bank' | 'ai'>('bank')

  const maxAllowedAttempts = history?.monthlyLimit ?? 0
  const isLimitReached = !!history && history.attemptsUsed >= maxAllowedAttempts

  const computeStreak = (attempts: { date: string }[]): number => {
    if (!attempts?.length) return 0
    const days = Array.from(new Set(
      attempts.map(a => new Date(a.date).toISOString().slice(0, 10))
    )).sort().reverse()
    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    // Streak must start from today or yesterday
    if (days[0] !== today && days[0] !== yesterday) return 0
    let streak = 1
    for (let i = 1; i < days.length; i++) {
      const diff = (new Date(days[i - 1]).getTime() - new Date(days[i]).getTime()) / 86400000
      if (diff === 1) streak++
      else break
    }
    return streak
  }

  const streak = computeStreak(history?.attempts ?? [])
  const lastScore = history?.summary?.latestScore

  const fetchListeningHistory = useCallback(async () => {
    try {
      const res = await fetch(`${baseURL}/learning/listening/history`, { headers: { Authorization: `Bearer ${token}` } })
      setHistory(await res.json())
    } catch (err) {
      console.error('Error fetching listening history', err)
    } finally {
      setHistoryLoading(false)
    }
  }, [baseURL, token])

  const loadExams = useCallback(async () => {
    setExamsError(false)
    try {
      const res = await fetch(`${baseURL}/learning/listening/exams?level=${difficulty}`, { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (!data.success) throw new Error()
      setExams(data.exams || [])
    } catch {
      setExams([])
      setExamsError(true)
    }
  }, [baseURL, token, difficulty])

  useEffect(() => { if (token) fetchListeningHistory() }, [token, fetchListeningHistory])
  useEffect(() => { if (token) { setExams(null); loadExams() } }, [token, loadExams])

  // The player is full-screen: stop the page behind it from scrolling.
  useEffect(() => {
    if (!source) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [source])

  const visible = useMemo(() => (exams ?? []).filter(e => filter === 'All' || e.category === filter), [exams, filter])
  const countIn = (c: string) => (exams ?? []).filter(e => e.category === c).length
  const nextUp = visible.find(e => !e.attempts) ?? visible.find(e => (e.bestPercent ?? 0) < PASS) ?? visible[0]
  const takenCount = (exams ?? []).filter(e => e.attempts > 0).length
  const nextAfter = (id: string) => {
    const i = visible.findIndex(e => e.id === id)
    return visible.slice(i + 1).find(e => (e.bestPercent ?? 0) < PASS) ?? visible[i + 1]
  }

  const openExam = (exam: ListeningExamSummary) => { if (!isLimitReached) setSource({ kind: 'bank', exam }) }
  const openAI = () => { if (!isLimitReached) setSource({ kind: 'ai', category: filter === 'All' ? 'Random' : filter }) }
  const closePlayer = (changed: boolean) => {
    setSource(null)
    if (changed) { fetchListeningHistory(); loadExams() }
  }

  const ORANGE = '#ff6b00'

  const DIFFICULTIES = [
    { id: 'beginner',     label: 'Beginner',     sub: 'Simple conversations\nand slow-paced audio', recommended: true  },
    { id: 'intermediate', label: 'Intermediate',  sub: 'Daily conversations\nand moderate pace',     recommended: false },
    { id: 'advanced',     label: 'Advanced',      sub: 'Fast-paced audio\nand complex topics',       recommended: false },
  ]

  const FEATURES_HERO = [
    { Icon: HeroLevelsIcon,   label: 'Level-wise Practice', sub: 'From basics to\nprofessional English' },
    { Icon: HeroProgressIcon, label: 'Track Progress',      sub: 'See your scores improve\nlevel by level' },
  ]

  const WHAT_YOU_GET = [
    { Icon: FaFileAlt,          label: 'Audio transcripts'        },
    { Icon: FaQuestionCircle,   label: 'Comprehension questions'  },
    { Icon: FaLightbulb,        label: 'Detailed explanations'    },
    { Icon: FaChartBar,         label: 'Performance analytics'    },
  ]

  const levelName = DIFFICULTIES.find(d => d.id === difficulty)?.label ?? 'Beginner'

  return (
    <>
      {/* ── Start Screen ── */}
      <div style={{ fontFamily: "'Inter','Segoe UI',sans-serif", background: '#fff' }}>

        {/* ── Hero Row ── */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr auto 280px',
          gap: 0, alignItems: 'stretch',
          background: 'linear-gradient(120deg, #fffbf5 0%, #fff5e8 50%, #ffecd4 100%)',
          borderBottom: '1px solid #f1f5f9', minHeight: 272 /* = English Practice HEADER_HEIGHT */, position: 'relative', overflow: 'hidden',
        }}>
          {/* dot pattern */}
          <div style={{ position: 'absolute', inset: 0, opacity: 0.12, backgroundImage: 'radial-gradient(circle, #cc5500 1.5px, transparent 1.5px)', backgroundSize: '20px 20px', pointerEvents: 'none' }} />

          {/* Left: title + features */}
          <div style={{ padding: '28px 28px 20px', zIndex: 2, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <h1 style={{ fontSize: 32, fontWeight: 900, color: '#0f172a', margin: 0 }}>
                Listening Practice
              </h1>
            </div>
            <div style={{ width: 48, height: 3, background: ORANGE, borderRadius: 4, marginBottom: 12 }} />
            <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 20px', lineHeight: 1.6, maxWidth: 440 }}>
              Level-wise listening exams with real-life audio,<br />instant scores, transcripts and explanations.
            </p>
            <div style={{ display: 'flex', gap: 28 }}>
              {FEATURES_HERO.map(({ Icon: FIcon, label, sub }) => (
                <div key={label} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: `${ORANGE}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <FIcon style={{ color: ORANGE, fontSize: 16 }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{label}</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Center: headsets illustration */}
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: '0 8px', zIndex: 2 }}>
            <img src={headsetsImg} alt="Headsets" style={{ height: 210, width: 'auto', objectFit: 'contain' }} />
          </div>

          {/* Right: Your Progress card */}
          <div style={{ padding: '18px 20px', zIndex: 2, display: 'flex', flexDirection: 'column', justifyContent: 'center', borderLeft: '1px solid #fde8c8' }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a', marginBottom: 12 }}>Your Progress</div>
            {[
              { label: !hasAccess ? 'Free Attempts' : 'Monthly Attempts', value: !historyLoading && history ? `${Math.min(history.attemptsUsed, maxAllowedAttempts)} / ${maxAllowedAttempts}` : '-- / --', color: ORANGE, Icon: FaBullseye },
              { label: 'Best Score',     value: !historyLoading && history?.summary?.bestScore != null ? `${history.summary.bestScore}%` : '--', color: '#3b82f6', Icon: FaStar },
              { label: 'Last Score',     value: !historyLoading && lastScore != null ? `${lastScore}%` : '--', color: '#22c55e', Icon: FaChartLine },
              { label: 'Current Streak', value: !historyLoading ? `${streak} Day${streak !== 1 ? 's' : ''}` : '--', color: '#8b5cf6', Icon: FaFire },
            ].map(({ label, value, color, Icon: PIcon }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ width: 34, height: 34, borderRadius: 9, background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <PIcon style={{ color, fontSize: 15 }} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>{label}</div>
                  <div style={{ fontSize: 16, fontWeight: 900, color, lineHeight: 1.1 }}>{value}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Difficulty + What You Get ── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 0, borderBottom: '1px solid #f1f5f9' }}>

          {/* Left: Choose a Difficulty Level */}
          <div style={{ padding: '22px 28px', borderRight: '1px solid #f1f5f9' }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 14 }}>Choose a Difficulty Level</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              {DIFFICULTIES.map(({ id, label, sub, recommended }) => {
                const active = difficulty === id
                return (
                  <div
                    key={id}
                    onClick={() => setDifficulty(id as typeof difficulty)}
                    style={{
                      border: `2px solid ${active ? ORANGE : '#e2e8f0'}`,
                      borderRadius: 14, padding: '16px 14px', cursor: 'pointer',
                      background: active ? '#fff7f0' : '#fff',
                      transition: 'all 0.15s',
                      position: 'relative',
                    }}
                  >
                    {/* Bar icon */}
                    <div style={{ display: 'flex', gap: 2, marginBottom: 10 }}>
                      {[1,2,3].map(n => (
                        <div key={n} style={{ width: 6, borderRadius: 2, background: active ? ORANGE : (id === 'intermediate' && n <= 2) || (id === 'advanced' && n <= 3) || (id === 'beginner' && n <= 1) ? '#cbd5e1' : '#e2e8f0', height: n === 1 ? 12 : n === 2 ? 18 : 24, alignSelf: 'flex-end' }} />
                      ))}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: active ? ORANGE : '#0f172a', marginBottom: 4 }}>{label}</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{sub}</div>
                    {recommended && (
                      <div style={{ marginTop: 8, display: 'inline-block', fontSize: 10, fontWeight: 700, background: `${ORANGE}18`, color: ORANGE, borderRadius: 20, padding: '3px 10px' }}>Recommended</div>
                    )}
                    {active && (
                      <div style={{ position: 'absolute', top: 10, right: 10, width: 20, height: 20, borderRadius: '50%', background: ORANGE, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <FaCheckCircle style={{ color: '#fff', fontSize: 11 }} />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Right: What you will get */}
          <div style={{ padding: '22px 24px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', bottom: -40, right: -40, width: 160, height: 160, borderRadius: '50%', background: '#eff6ff', pointerEvents: 'none' }} />
            <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 14 }}>What you will get</div>
            {WHAT_YOU_GET.map(({ Icon: WIcon, label }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ width: 30, height: 30, borderRadius: 8, background: `${ORANGE}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <WIcon style={{ color: ORANGE, fontSize: 13 }} />
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
        {/* ── Exams of the selected level ── */}
        <div className="lx">
          <div className="lx-head">
            <div>
              <h3>{levelName} {mode === 'ai' ? 'AI Practice' : 'Exams'}</h3>
              <p>
                {mode === 'ai' ? 'A brand-new AI-voiced passage with questions, at your level, every time.'
                  : exams === null ? 'Loading exams…'
                  : exams.length ? <>{exams.length} exam{exams.length === 1 ? '' : 's'} · {takenCount} taken · pass mark {PASS}%</>
                  : 'New exams for this level are on the way.'}
              </p>
            </div>
          </div>

          {/* Practice mode: trainer-uploaded exam bank, or AI */}
          <div className="lx-modes" role="tablist" aria-label="How do you want to practise?">
            <button type="button" role="tab" aria-selected={mode === 'bank'} className={`lx-mode ${mode === 'bank' ? 'is-on' : ''}`} onClick={() => setMode('bank')}>
              <span className="lx-mode-ico"><FaHeadphones /></span>
              <span className="lx-mode-main">
                <b>Exam Bank</b>
                <small>{exams === null ? 'Loading…' : `${exams.length} recorded exam${exams.length === 1 ? '' : 's'} uploaded by your trainers`}</small>
              </span>
              {mode === 'bank' && <FaCheckCircle className="lx-mode-check" />}
            </button>
            <button type="button" role="tab" aria-selected={mode === 'ai'} className={`lx-mode ${mode === 'ai' ? 'is-on' : ''}`} onClick={() => setMode('ai')}>
              <span className="lx-mode-ico is-ai"><FaMagic /></span>
              <span className="lx-mode-main">
                <b>AI Practice</b>
                <small>A fresh AI passage and questions every time</small>
              </span>
              {mode === 'ai' && <FaCheckCircle className="lx-mode-check" />}
            </button>
          </div>

          <div className="lx-chips" role="tablist" aria-label="Categories">
            {['All', ...CATEGORY_NAMES].map(c => {
              const Icon = CATEGORY_ICON[c] ?? FaHeadphones
              const n = c === 'All' ? (exams ?? []).length : countIn(c)
              return (
                <button key={c} type="button" role="tab" aria-selected={filter === c} className={`lx-chip ${filter === c ? 'is-on' : ''} ${mode === 'bank' && n === 0 && c !== 'All' ? 'is-empty' : ''}`} onClick={() => setFilter(c)}>
                  <Icon size={11} /> {c}{mode === 'bank' && exams !== null && <small>{n}</small>}
                </button>
              )
            })}
          </div>

          {isLimitReached && (
            <div className="lx-alert">
              <FaBullseye />
              {!hasAccess ? 'Unlock Learning Practice on the English Practice page, or subscribe to a full plan, to start.' : 'You have used all your listening attempts for this month. New attempts open next month.'}
            </div>
          )}

          {mode === 'ai' ? (
            <div className="lx-aipanel">
              <span className="lx-aipanel-ico"><FaMagic /></span>
              <div className="lx-aipanel-main">
                <b>{filter === 'All' ? 'Any category' : filter} · {levelName}</b>
                <p>The AI writes and records a new {filter === 'All' ? '' : `${filter.toLowerCase()} `}passage for your level, then asks questions about it. Pick a category above, or keep “All” for a surprise. Takes about 15 seconds to prepare.</p>
              </div>
              <button type="button" className="lx-btn is-primary" onClick={openAI} disabled={isLimitReached}>
                <FaPlay size={10} /> Start AI practice
              </button>
            </div>
          ) : exams === null ? (
            <div className="lx-grid">{Array.from({ length: 6 }, (_, i) => <div key={i} className="lx-card is-skeleton" />)}</div>
          ) : visible.length === 0 ? (
            <div className="lx-empty">
              <span className="lx-empty-ico"><FaHeadphones /></span>
              <b>{examsError ? 'Exams could not be loaded' : exams.length ? `No ${filter} exams in ${levelName} yet` : `${levelName} exams are being added`}</b>
              <p>{examsError ? 'Check your connection and try again.' : 'Meanwhile, practise with a fresh AI exercise — a new passage every time.'}</p>
              <div className="lx-empty-actions">
                {examsError
                  ? <button type="button" className="lx-btn" onClick={loadExams}><FaRedoAlt size={11} /> Try again</button>
                  : <button type="button" className="lx-btn is-primary" onClick={openAI} disabled={isLimitReached}><FaMagic size={11} /> Start AI practice{filter !== 'All' ? ` · ${filter}` : ''}</button>}
                {exams.length > 0 && filter !== 'All' && <button type="button" className="lx-btn" onClick={() => setFilter('All')}>Show all exams</button>}
              </div>
            </div>
          ) : (
            <div className="lx-grid">
              {visible.map((e, i) => {
                const Icon = CATEGORY_ICON[e.category] ?? FaHeadphones
                const passed = (e.bestPercent ?? 0) >= PASS
                return (
                  <div key={e.id} className={`lx-card ${nextUp?.id === e.id ? 'is-next' : ''}`}>
                    <div className="lx-card-top">
                      <span className="lx-card-ico"><Icon /></span>
                      <span className="lx-card-no">Exam {i + 1}</span>
                      {e.attempts > 0
                        ? <span className={`lx-badge ${passed ? 'is-pass' : 'is-try'}`}>{passed ? <FaCheckCircle size={9} /> : null} Best {e.bestPercent}%</span>
                        : nextUp?.id === e.id ? <span className="lx-badge is-next">Up next</span> : <span className="lx-badge">New</span>}
                    </div>
                    <b className="lx-card-title">{e.title}</b>
                    <span className="lx-card-meta">{e.category} · {e.questionCount} questions · <FaRegClock size={9} /> ~{e.minutes} min audio</span>
                    <div className="lx-card-foot">
                      <span>{e.attempts ? `${e.attempts} attempt${e.attempts === 1 ? '' : 's'} · last ${e.lastPercent}%` : 'Not taken yet'}</span>
                      <button type="button" className={`lx-btn ${e.attempts ? '' : 'is-primary'}`} onClick={() => openExam(e)} disabled={isLimitReached}>
                        {e.attempts ? <><FaRedoAlt size={10} /> Retake</> : <><FaPlay size={9} /> Start</>}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {mode === 'bank' && exams !== null && visible.length > 0 && (
            <button type="button" className="lx-start" onClick={() => nextUp && openExam(nextUp)} disabled={isLimitReached || !nextUp}>
              {exams === null ? <FaSpinner className="lx-spin" /> : <FaPlay size={13} />}
              {isLimitReached ? (!hasAccess ? 'Locked — Unlock to Start' : 'Monthly limit reached') : `Start ${nextUp?.attempts ? 'again' : 'next exam'}: ${nextUp?.title ?? ''}`}
            </button>
          )}
          <p className="lx-foot-note">Each exam you start uses one of your monthly attempts{history ? ` (${Math.max(0, maxAllowedAttempts - history.attemptsUsed)} left this month)` : ''}.</p>
        </div>
      </div>

      {source && (
        <ListeningPlayer
          source={source}
          level={difficulty}
          token={token}
          baseURL={baseURL}
          onClose={closePlayer}
          nextExam={source.kind === 'bank' ? nextAfter(source.exam.id) : undefined}
          onOpenExam={openExam}
        />
      )}

      <style>{`
        .lx { padding: 20px 28px 26px; }
        .lx-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
        .lx-head h3 { margin: 0; color: #0f172a; font-size: 15px; font-weight: 800; }
        .lx-head p { margin: 3px 0 0; color: #64748b; font-size: 12.5px; }
        .lx-ai { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border: 1.5px dashed #fdba74; border-radius: 10px; background: #fffaf5; color: #c2410c; font-size: 12.5px; font-weight: 700; cursor: pointer; }
        .lx-ai:hover:not(:disabled) { border-style: solid; background: #fff1e6; }
        .lx-ai:disabled { opacity: .5; cursor: not-allowed; }
        .lx-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 16px; }
        .lx-mode { position: relative; display: flex; align-items: center; gap: 12px; padding: 14px 16px; border: 2px solid #e2e8f0; border-radius: 14px; background: #fff; text-align: left; cursor: pointer; transition: all .15s; }
        .lx-mode:hover { border-color: #fdba74; }
        .lx-mode.is-on { border-color: #ff6b00; background: #fff7f0; box-shadow: 0 4px 14px rgba(255,107,0,.1); }
        .lx-mode-ico { display: grid; place-items: center; width: 42px; height: 42px; flex: 0 0 42px; border-radius: 12px; background: #fff1e6; color: #ff6b00; font-size: 17px; }
        .lx-mode-ico.is-ai { background: #f3e8ff; color: #9333ea; }
        .lx-mode.is-on .lx-mode-ico { background: #ff6b00; color: #fff; }
        .lx-mode-main { flex: 1; min-width: 0; }
        .lx-mode-main b { display: block; color: #0f172a; font-size: 14px; font-weight: 800; }
        .lx-mode-main small { display: block; color: #64748b; font-size: 11.5px; line-height: 1.45; }
        .lx-mode-check { position: absolute; top: 10px; right: 10px; color: #ff6b00; font-size: 14px; }
        .lx-aipanel { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding: 22px; border: 1.5px dashed #d8b4fe; border-radius: 16px; background: linear-gradient(120deg, #faf5ff, #fff 70%); }
        .lx-aipanel-ico { display: grid; place-items: center; width: 52px; height: 52px; flex: 0 0 52px; border-radius: 14px; background: #9333ea; color: #fff; font-size: 20px; }
        .lx-aipanel-main { flex: 1; min-width: 240px; }
        .lx-aipanel-main b { display: block; color: #0f172a; font-size: 15px; font-weight: 800; }
        .lx-aipanel-main p { margin: 4px 0 0; color: #64748b; font-size: 12.5px; line-height: 1.55; }
        @media (max-width: 640px) { .lx-modes { grid-template-columns: 1fr; } }
        .lx-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
        .lx-chip { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border: 1.5px solid #e2e8f0; border-radius: 99px; background: #f8fafc; color: #374151; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all .15s; }
        .lx-chip small { min-width: 18px; padding: 0 5px; border-radius: 99px; background: #e2e8f0; color: #475569; font-size: 10.5px; font-weight: 700; text-align: center; }
        .lx-chip.is-empty { color: #94a3b8; }
        .lx-chip.is-on { border-color: #ff6b00; background: #fff7f0; color: #ff6b00; }
        .lx-chip.is-on small { background: #ff6b00; color: #fff; }
        .lx-alert { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; padding: 12px 16px; border: 1px solid #fed7aa; border-radius: 12px; background: #fff7ed; color: #9a3412; font-size: 13px; }
        .lx-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
        .lx-card { display: flex; flex-direction: column; gap: 6px; min-height: 150px; padding: 16px; border: 1.5px solid #eef2f7; border-radius: 16px; background: #fff; transition: border-color .15s, box-shadow .15s, transform .15s; }
        .lx-card:hover { border-color: #fed7aa; box-shadow: 0 10px 24px rgba(15,23,42,.06); transform: translateY(-1px); }
        .lx-card.is-next { border-color: #ffb27a; background: linear-gradient(180deg,#fffaf5,#fff 60%); }
        .lx-card.is-skeleton { background: linear-gradient(90deg,#f1f5f9 25%,#f8fafc 50%,#f1f5f9 75%); background-size: 200% 100%; animation: lx-sk 1.2s linear infinite; border-color: transparent; }
        @keyframes lx-sk { to { background-position: -200% 0; } }
        .lx-card-top { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
        .lx-card-ico { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: #fff1e6; color: #ff6b00; font-size: 14px; }
        .lx-card-no { color: #94a3b8; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; }
        .lx-badge { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; padding: 3px 9px; border-radius: 99px; background: #f1f5f9; color: #64748b; font-size: 10.5px; font-weight: 800; }
        .lx-badge.is-pass { background: #dcfce7; color: #15803d; }
        .lx-badge.is-try { background: #ffedd5; color: #c2410c; }
        .lx-badge.is-next { background: #ff6b00; color: #fff; }
        .lx-card-title { color: #0f172a; font-size: 14.5px; font-weight: 800; line-height: 1.35; }
        .lx-card-meta { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px; color: #64748b; font-size: 12px; }
        .lx-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 10px; border-top: 1px dashed #eef2f7; color: #94a3b8; font-size: 11.5px; }
        .lx-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 7px 14px; border: 1.5px solid #e2e8f0; border-radius: 9px; background: #fff; color: #334155; font-size: 12.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
        .lx-btn:hover:not(:disabled) { border-color: #ff6b00; color: #ff6b00; }
        .lx-btn.is-primary { border-color: transparent; background: #ff6b00; color: #fff; }
        .lx-btn.is-primary:hover:not(:disabled) { background: #ea6200; color: #fff; }
        .lx-btn:disabled { opacity: .5; cursor: not-allowed; }
        .lx-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 34px 16px; border: 1.5px dashed #e2e8f0; border-radius: 16px; background: #fcfcfd; text-align: center; }
        .lx-empty-ico { display: grid; place-items: center; width: 52px; height: 52px; margin-bottom: 4px; border-radius: 16px; background: #fff1e6; color: #ff6b00; font-size: 20px; }
        .lx-empty b { color: #0f172a; font-size: 15px; }
        .lx-empty p { max-width: 420px; margin: 0 0 8px; color: #64748b; font-size: 13px; }
        .lx-empty-actions { display: flex; gap: 8px; }
        .lx-start { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; margin-top: 18px; padding: 16px 0; border: 0; border-radius: 14px; background: linear-gradient(90deg,#ff6b00 0%,#ff9a3c 100%); color: #fff; font-size: 16px; font-weight: 800; cursor: pointer; box-shadow: 0 6px 20px rgba(255,107,0,.25); }
        .lx-start:disabled { background: #cbd5e1; box-shadow: none; cursor: not-allowed; }
        .lx-spin { animation: lx-spin 1s linear infinite; }
        @keyframes lx-spin { to { transform: rotate(360deg); } }
        .lx-foot-note { margin: 10px 0 0; color: #94a3b8; font-size: 12px; text-align: center; }
      `}</style>
    </>
  )
}

export default ListeningPractice
