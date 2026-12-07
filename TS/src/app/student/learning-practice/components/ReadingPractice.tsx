import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  FaBookOpen, FaPlay, FaCheckCircle, FaRedoAlt, FaMagic, FaRegClock,
  FaLaptopCode, FaFlask, FaLandmark, FaBriefcase, FaLeaf,
  FaHeartbeat, FaGraduationCap, FaPalette, FaFootballBall,
  FaPlane, FaBalanceScale, FaChartLine, FaBrain, FaRocket,
  FaNewspaper, FaBook, FaGavel, FaUtensils, FaRobot,
  FaBullseye, FaStar, FaFire, FaChartBar, FaGlobeAsia,
} from 'react-icons/fa'
import type { IconType } from 'react-icons'
import { useAuthContext } from '@/context/useAuthContext'
import { FaLayerGroup as HeroLevelsIcon, FaChartLine as HeroProgressIcon } from 'react-icons/fa'
import { useSearchParams } from 'react-router-dom'
import { usePracticeLevel } from '../levels'
import LevelPicker from './LevelPicker'
import ReadingPlayer, { type ReadingExamSummary, type ReadingSource } from './ReadingPlayer'
import bookImg from '@/assets/images/Reading.png'

type ReadingHistory = {
  monthlyLimit: number
  attemptsUsed: number
  remainingAttempts: number
  summary: {
    bestScore: number | null
    latestScore: number | null
    trend: string
  }
  attempts: { attempt: number; score: number | null; createdAt?: string; date?: string }[]
}

// Topic chips. `value` is what the server stores (ReadingExam.TOPICS) and what the AI uses.
const TOPICS: { label: string; value: string; Icon: IconType }[] = [
  { label: 'Technology',           value: 'Technology',           Icon: FaLaptopCode   },
  { label: 'Science',              value: 'Science',              Icon: FaFlask        },
  { label: 'History',              value: 'History',              Icon: FaLandmark     },
  { label: 'Sports',               value: 'Sports',               Icon: FaFootballBall },
  { label: 'Business',             value: 'Business',             Icon: FaBriefcase    },
  { label: 'Nature',               value: 'Nature',               Icon: FaLeaf         },
  { label: 'Travel',               value: 'Travel',               Icon: FaPlane        },
  { label: 'Health',               value: 'Health',               Icon: FaHeartbeat    },
  { label: 'Culture',              value: 'Culture',              Icon: FaPalette      },
  { label: 'Current Events',       value: 'Current Events',       Icon: FaNewspaper    },
  { label: 'Politics',             value: 'Politics',             Icon: FaBalanceScale },
  { label: 'Economics',            value: 'Economics',            Icon: FaChartLine    },
  { label: 'Psychology',           value: 'Psychology',           Icon: FaBrain        },
  { label: 'Space',                value: 'Space Exploration',    Icon: FaRocket       },
  { label: 'Environment',          value: 'Environment',          Icon: FaGlobeAsia    },
  { label: 'Education',            value: 'Education',            Icon: FaGraduationCap},
  { label: 'Artificial Intelligence', value: 'Artificial Intelligence', Icon: FaRobot },
  { label: 'Law & Justice',        value: 'Law and Justice',      Icon: FaGavel        },
  { label: 'Food & Cuisine',       value: 'Food and Cuisine',     Icon: FaUtensils     },
  { label: 'Arts & Literature',    value: 'Arts and Literature',  Icon: FaBook         },
]
const TOPIC_ICON: Record<string, IconType> = Object.fromEntries(TOPICS.map(t => [t.value, t.Icon]))
const TOPIC_LABEL: Record<string, string> = Object.fromEntries(TOPICS.map(t => [t.value, t.label]))
const PASS = 70
const LEVEL_NAME: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }

const ReadingPractice: React.FC = () => {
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

  const [history, setHistory] = useState<ReadingHistory | null>(null)
  const [historyLoading, setHistoryLoading] = useState(true)
  // Level + topic come from the overview card (?level=, ?topic=); level stays in the URL.
  const [level, setLevel] = usePracticeLevel()
  const [searchParams] = useSearchParams()
  const [filter, setFilter] = useState<string>(() => {
    const t = searchParams.get('topic') || ''
    return TOPICS.some(x => x.value === t) ? t : 'All'
  })

  // Exam bank for the selected level (admin-managed: /eklavadmin/reading-exams).
  const [exams, setExams] = useState<ReadingExamSummary[] | null>(null)
  const [examsError, setExamsError] = useState(false)
  // The exam (or AI quick practice) being taken — full-screen player.
  const [source, setSource] = useState<ReadingSource | null>(null)

  const maxAllowedAttempts = history?.monthlyLimit ?? 0
  const isLimitReached = !!history && history.attemptsUsed >= maxAllowedAttempts

  const computeStreak = (attempts: { createdAt?: string; date?: string }[]): number => {
    if (!attempts?.length) return 0
    const days = Array.from(new Set(
      attempts.map(a => new Date(a.createdAt || a.date || '').toISOString().slice(0, 10))
    )).sort().reverse()
    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    if (days[0] !== today && days[0] !== yesterday) return 0
    let streak = 1
    for (let i = 1; i < days.length; i++) {
      const diff = (new Date(days[i - 1]).getTime() - new Date(days[i]).getTime()) / 86400000
      if (diff === 1) streak++
      else break
    }
    return streak
  }

  const streak = computeStreak((history?.attempts ?? []).filter(a => a.createdAt || a.date))

  const fetchReadingHistory = useCallback(async () => {
    try {
      const res = await fetch(`${baseURL}/learning/reading/history`, { headers: { Authorization: `Bearer ${token}` } })
      setHistory(await res.json())
    } catch (err) {
      console.error('Error fetching reading history', err)
    } finally {
      setHistoryLoading(false)
    }
  }, [baseURL, token])

  const loadExams = useCallback(async () => {
    setExamsError(false)
    try {
      const res = await fetch(`${baseURL}/learning/reading/exams?level=${level}`, { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (!data.success) throw new Error()
      setExams(data.exams || [])
    } catch {
      setExams([])
      setExamsError(true)
    }
  }, [baseURL, token, level])

  useEffect(() => { if (token && baseURL) fetchReadingHistory() }, [token, baseURL, fetchReadingHistory])
  useEffect(() => { if (token) { setExams(null); loadExams() } }, [token, loadExams])

  // The player is full-screen: stop the page behind it from scrolling.
  useEffect(() => {
    if (!source) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [source])

  const visible = useMemo(() => (exams ?? []).filter(e => filter === 'All' || e.topic === filter), [exams, filter])
  const countIn = (t: string) => (exams ?? []).filter(e => e.topic === t).length
  const nextUp = visible.find(e => !e.attempts) ?? visible.find(e => (e.bestPercent ?? 0) < PASS) ?? visible[0]
  const takenCount = (exams ?? []).filter(e => e.attempts > 0).length
  const nextAfter = (id: string) => {
    const i = visible.findIndex(e => e.id === id)
    return visible.slice(i + 1).find(e => (e.bestPercent ?? 0) < PASS) ?? visible[i + 1]
  }
  // Topics with exams first, so students see what is ready.
  const chipTopics = useMemo(() => {
    if (!exams) return TOPICS
    return [...TOPICS].sort((a, b) => Number(countIn(b.value) > 0) - Number(countIn(a.value) > 0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exams])

  const openExam = (exam: ReadingExamSummary) => { if (!isLimitReached) setSource({ kind: 'bank', exam }) }
  const openAI = () => { if (!isLimitReached) setSource({ kind: 'ai', topic: filter === 'All' ? 'Random' : filter }) }
  const closePlayer = (changed: boolean) => {
    setSource(null)
    if (changed) { fetchReadingHistory(); loadExams() }
  }

  const BLUE = '#3b82f6'
  const levelName = LEVEL_NAME[level] ?? 'Beginner'
  const filterLabel = TOPIC_LABEL[filter] ?? filter

  return (
    <>
      {/* ── Start Screen ── */}
      <div style={{ fontFamily: "'Inter','Segoe UI',sans-serif", background: '#fff', minHeight: '100%' }}>

        {/* Hero / Header */}
        <div style={{
          display: 'flex', alignItems: 'stretch', justifyContent: 'space-between',
          background: 'linear-gradient(120deg, #eff6ff 0%, #dbeafe 55%, #bfdbfe 100%)',
          borderBottom: '1px solid #bfdbfe', minHeight: 272 /* = English Practice HEADER_HEIGHT */,
          position: 'relative', overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', inset: 0, opacity: 0.10, backgroundImage: 'radial-gradient(circle, #1d4ed8 1.5px, transparent 1.5px)', backgroundSize: '20px 20px', pointerEvents: 'none' }} />

          {/* Left: title + features */}
          <div style={{ padding: '28px 28px 20px', zIndex: 2, display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1 }}>
            <h1 style={{ fontSize: 32, fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>
              Reading Practice
            </h1>
            <div style={{ width: 48, height: 3, background: BLUE, borderRadius: 4, marginBottom: 12 }} />
            <p style={{ fontSize: 13, color: '#1e40af', margin: '0 0 20px', lineHeight: 1.6 }}>
              Level-wise reading exams on topics you choose, with instant scores,<br />time tracking and an explanation for every answer.
            </p>
            <div style={{ display: 'flex', gap: 22 }}>
              {[
                { Icon: HeroLevelsIcon,   label: 'Level-wise Practice', sub: 'From basics to\nprofessional English' },
                { Icon: HeroProgressIcon, label: 'Track Progress',      sub: 'See your scores improve\nlevel by level' },
              ].map(({ Icon: FIcon, label, sub }) => (
                <div key={label} style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 9, background: `${BLUE}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <FIcon style={{ color: BLUE, fontSize: 15 }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{label}</div>
                    <div style={{ fontSize: 11, color: '#3b82f6', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: illustration + decorative elements */}
          <div style={{ position: 'relative', width: 260, flexShrink: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 2 }}>
            <div style={{ position: 'absolute', top: 20, right: 20, width: 140, height: 140, borderRadius: '50%', background: 'rgba(59,130,246,0.12)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', top: 14, left: 22, fontSize: 42, fontWeight: 900, color: 'rgba(59,130,246,0.18)', fontFamily: 'serif' }}>A</div>
            <div style={{ position: 'absolute', top: 60, right: 14, fontSize: 30, fontWeight: 900, color: 'rgba(59,130,246,0.13)', fontFamily: 'serif' }}>C</div>
            <img src={bookImg} alt="Reading" style={{ height: 200, width: 'auto', objectFit: 'contain', position: 'relative', zIndex: 2 }} />
          </div>

          {/* Right: Your Progress (same panel as Listening / Grammar) */}
          <div style={{ width: 280, flexShrink: 0, padding: '18px 20px', zIndex: 2, display: 'flex', flexDirection: 'column', justifyContent: 'center', borderLeft: '1px solid #bfdbfe', background: 'rgba(255,255,255,0.35)' }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a', marginBottom: 12 }}>Your Progress</div>
            {[
              { label: !hasAccess ? 'Free Attempts' : 'Monthly Attempts', value: !historyLoading && history ? `${Math.min(history.attemptsUsed, maxAllowedAttempts)} / ${maxAllowedAttempts}` : '-- / --', color: BLUE, Icon: FaBullseye },
              { label: 'Best Score', value: !historyLoading && history?.summary?.bestScore != null ? `${history.summary.bestScore}%` : '--', color: '#f59e0b', Icon: FaStar },
              { label: 'Latest Score', value: !historyLoading && history?.summary?.latestScore != null ? `${history.summary.latestScore}%` : '--', color: '#22c55e', Icon: FaChartBar },
              { label: 'Current Streak', value: !historyLoading ? `${streak} Day${streak !== 1 ? 's' : ''}` : '--', color: '#ff6b00', Icon: FaFire },
            ].map(({ label, value, color, Icon: PIcon }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid rgba(191,219,254,0.7)' }}>
                <div style={{ width: 34, height: 34, borderRadius: 9, background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <PIcon style={{ color, fontSize: 15 }} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>{label}</div>
                  <div style={{ fontSize: 16, fontWeight: 900, color, lineHeight: 1.1 }}>{value}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '24px 32px 32px' }}>

          {/* Choose a Difficulty Level */}
          <div style={{ marginBottom: 26 }}>
            <LevelPicker
              value={level}
              onChange={setLevel}
              color={BLUE}
              subtitle="Each level has its own set of reading exams"
              descriptions={{
                beginner: 'Short passages, simple words and direct questions',
                intermediate: 'Longer passages with main-idea and vocabulary questions',
                advanced: 'Complex passages testing inference, tone and purpose',
              }}
            />
          </div>

          {/* ── Exams of the selected level ── */}
          <div className="rx">
            <div className="rx-head">
              <div>
                <h3>{levelName} Exams</h3>
                <p>
                  {exams === null ? 'Loading exams…'
                    : exams.length ? <>{exams.length} exam{exams.length === 1 ? '' : 's'} · {takenCount} taken · pass mark {PASS}%</>
                    : 'New exams for this level are on the way.'}
                </p>
              </div>
              {exams !== null && exams.length > 0 && (
                <button type="button" className="rx-ai" onClick={openAI} disabled={isLimitReached} title="A brand-new AI passage every time">
                  <FaMagic size={11} /> Quick AI practice{filter !== 'All' ? ` · ${filterLabel}` : ''}
                </button>
              )}
            </div>

            <div className="rx-chips" role="tablist" aria-label="Topics">
              {[{ label: 'All', value: 'All', Icon: FaBookOpen as IconType }, ...chipTopics].map(({ label, value, Icon }) => {
                const n = value === 'All' ? (exams ?? []).length : countIn(value)
                return (
                  <button key={value} type="button" role="tab" aria-selected={filter === value}
                    className={`rx-chip ${filter === value ? 'is-on' : ''} ${n === 0 && value !== 'All' ? 'is-empty' : ''}`}
                    onClick={() => setFilter(value)}>
                    <Icon size={11} /> {label}{exams !== null && <small>{n}</small>}
                  </button>
                )
              })}
            </div>

            {isLimitReached && (
              <div className="rx-alert">
                <FaBullseye />
                {!hasAccess ? 'Unlock Learning Practice on the English Practice page, or subscribe to a full plan, to start.' : 'You have used all your reading attempts for this month. New attempts open next month.'}
              </div>
            )}

            {exams === null ? (
              <div className="rx-grid">{Array.from({ length: 6 }, (_, i) => <div key={i} className="rx-card is-skeleton" />)}</div>
            ) : visible.length === 0 ? (
              <div className="rx-empty">
                <span className="rx-empty-ico"><FaBookOpen /></span>
                <b>{examsError ? 'Exams could not be loaded' : exams.length ? `No ${filterLabel} exams in ${levelName} yet` : `${levelName} exams are being added`}</b>
                <p>{examsError ? 'Check your connection and try again.' : 'Meanwhile, practise with a fresh AI passage — new every time.'}</p>
                <div className="rx-empty-actions">
                  {examsError
                    ? <button type="button" className="rx-btn" onClick={loadExams}><FaRedoAlt size={11} /> Try again</button>
                    : <button type="button" className="rx-btn is-primary" onClick={openAI} disabled={isLimitReached}><FaMagic size={11} /> Start AI practice{filter !== 'All' ? ` · ${filterLabel}` : ''}</button>}
                  {exams.length > 0 && filter !== 'All' && <button type="button" className="rx-btn" onClick={() => setFilter('All')}>Show all exams</button>}
                </div>
              </div>
            ) : (
              <div className="rx-grid">
                {visible.map((e, i) => {
                  const Icon = TOPIC_ICON[e.topic] ?? FaBookOpen
                  const passed = (e.bestPercent ?? 0) >= PASS
                  return (
                    <div key={e.id} className={`rx-card ${nextUp?.id === e.id ? 'is-next' : ''}`}>
                      <div className="rx-card-top">
                        <span className="rx-card-ico"><Icon /></span>
                        <span className="rx-card-no">Exam {i + 1}</span>
                        {e.attempts > 0
                          ? <span className={`rx-badge ${passed ? 'is-pass' : 'is-try'}`}>{passed ? <FaCheckCircle size={9} /> : null} Best {e.bestPercent}%</span>
                          : nextUp?.id === e.id ? <span className="rx-badge is-next">Up next</span> : <span className="rx-badge">New</span>}
                      </div>
                      <b className="rx-card-title">{e.title}</b>
                      <span className="rx-card-meta">{TOPIC_LABEL[e.topic] ?? e.topic} · {e.questionCount} questions · <FaRegClock size={9} /> ~{e.minutes} min</span>
                      <div className="rx-card-foot">
                        <span>{e.attempts ? `${e.attempts} attempt${e.attempts === 1 ? '' : 's'} · last ${e.lastPercent}%` : 'Not taken yet'}</span>
                        <button type="button" className={`rx-btn ${e.attempts ? '' : 'is-primary'}`} onClick={() => openExam(e)} disabled={isLimitReached}>
                          {e.attempts ? <><FaRedoAlt size={10} /> Retake</> : <><FaPlay size={9} /> Start</>}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {exams !== null && visible.length > 0 && (
              <button type="button" className="rx-start" onClick={() => nextUp && openExam(nextUp)} disabled={isLimitReached || !nextUp}>
                <FaPlay size={13} />
                {isLimitReached ? (!hasAccess ? 'Locked — Unlock to Start' : 'Monthly limit reached') : `Start ${nextUp?.attempts ? 'again' : 'next exam'}: ${nextUp?.title ?? ''}`}
              </button>
            )}
            <p className="rx-foot-note">Each exam you start uses one of your monthly attempts{history ? ` (${Math.max(0, maxAllowedAttempts - history.attemptsUsed)} left this month)` : ''}.</p>
          </div>
        </div>
      </div>

      {source && (
        <ReadingPlayer
          source={source}
          level={level}
          token={token}
          baseURL={baseURL}
          onClose={closePlayer}
          nextExam={source.kind === 'bank' ? nextAfter(source.exam.id) : undefined}
          onOpenExam={openExam}
        />
      )}

      <style>{`
        .rx-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
        .rx-head h3 { margin: 0; color: #0f172a; font-size: 15px; font-weight: 800; }
        .rx-head p { margin: 3px 0 0; color: #64748b; font-size: 12.5px; }
        .rx-ai { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border: 1.5px dashed #93c5fd; border-radius: 10px; background: #f8fbff; color: #1d4ed8; font-size: 12.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
        .rx-ai:hover:not(:disabled) { border-style: solid; background: #eff6ff; }
        .rx-ai:disabled { opacity: .5; cursor: not-allowed; }
        .rx-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
        .rx-chip { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border: 1.5px solid #e2e8f0; border-radius: 99px; background: #f8fafc; color: #374151; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all .15s; }
        .rx-chip small { min-width: 18px; padding: 0 5px; border-radius: 99px; background: #e2e8f0; color: #475569; font-size: 10.5px; font-weight: 700; text-align: center; }
        .rx-chip.is-empty { color: #94a3b8; }
        .rx-chip.is-on { border-color: #3b82f6; background: #eff6ff; color: #1d4ed8; }
        .rx-chip.is-on small { background: #3b82f6; color: #fff; }
        .rx-alert { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; padding: 12px 16px; border: 1px solid #fed7aa; border-radius: 12px; background: #fff7ed; color: #9a3412; font-size: 13px; }
        .rx-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
        .rx-card { display: flex; flex-direction: column; gap: 6px; min-height: 150px; padding: 16px; border: 1.5px solid #eef2f7; border-radius: 16px; background: #fff; transition: border-color .15s, box-shadow .15s, transform .15s; }
        .rx-card:hover { border-color: #bfdbfe; box-shadow: 0 10px 24px rgba(15,23,42,.06); transform: translateY(-1px); }
        .rx-card.is-next { border-color: #93c5fd; background: linear-gradient(180deg,#f5f9ff,#fff 60%); }
        .rx-card.is-skeleton { background: linear-gradient(90deg,#f1f5f9 25%,#f8fafc 50%,#f1f5f9 75%); background-size: 200% 100%; animation: rx-sk 1.2s linear infinite; border-color: transparent; }
        @keyframes rx-sk { to { background-position: -200% 0; } }
        .rx-card-top { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
        .rx-card-ico { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: #eff6ff; color: #2563eb; font-size: 14px; }
        .rx-card-no { color: #94a3b8; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; }
        .rx-badge { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; padding: 3px 9px; border-radius: 99px; background: #f1f5f9; color: #64748b; font-size: 10.5px; font-weight: 800; }
        .rx-badge.is-pass { background: #dcfce7; color: #15803d; }
        .rx-badge.is-try { background: #ffedd5; color: #c2410c; }
        .rx-badge.is-next { background: #2563eb; color: #fff; }
        .rx-card-title { color: #0f172a; font-size: 14.5px; font-weight: 800; line-height: 1.35; }
        .rx-card-meta { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px; color: #64748b; font-size: 12px; }
        .rx-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 10px; border-top: 1px dashed #eef2f7; color: #94a3b8; font-size: 11.5px; }
        .rx-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 7px 14px; border: 1.5px solid #e2e8f0; border-radius: 9px; background: #fff; color: #334155; font-size: 12.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
        .rx-btn:hover:not(:disabled) { border-color: #2563eb; color: #2563eb; }
        .rx-btn.is-primary { border-color: transparent; background: #2563eb; color: #fff; }
        .rx-btn.is-primary:hover:not(:disabled) { background: #1d4ed8; color: #fff; }
        .rx-btn:disabled { opacity: .5; cursor: not-allowed; }
        .rx-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 34px 16px; border: 1.5px dashed #e2e8f0; border-radius: 16px; background: #fcfcfd; text-align: center; }
        .rx-empty-ico { display: grid; place-items: center; width: 52px; height: 52px; margin-bottom: 4px; border-radius: 16px; background: #eff6ff; color: #2563eb; font-size: 20px; }
        .rx-empty b { color: #0f172a; font-size: 15px; }
        .rx-empty p { max-width: 420px; margin: 0 0 8px; color: #64748b; font-size: 13px; }
        .rx-empty-actions { display: flex; gap: 8px; }
        .rx-start { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; margin-top: 18px; padding: 16px 0; border: 0; border-radius: 14px; background: linear-gradient(90deg,#2563eb 0%,#3b82f6 100%); color: #fff; font-size: 16px; font-weight: 800; cursor: pointer; box-shadow: 0 6px 20px rgba(59,130,246,.3); }
        .rx-start:disabled { background: #cbd5e1; box-shadow: none; cursor: not-allowed; }
        .rx-foot-note { margin: 10px 0 0; color: #94a3b8; font-size: 12px; text-align: center; }
      `}</style>
    </>
  )
}

export default ReadingPractice
