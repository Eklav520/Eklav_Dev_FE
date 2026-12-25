import { useEffect, useState } from 'react'
import { Spinner } from 'react-bootstrap'
import { FaArrowLeft, FaArrowRight, FaCheckCircle, FaPlay, FaRedo, FaLayerGroup, FaChevronLeft, FaChevronRight } from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import { PATTERN_SECTIONS } from '../sectionsConfig'
import { LEVELS, levelLabel, type LsrwLevel } from '../lsrwLevel'

/* Between picking a Pattern and starting it: the exam sets the admin's question
   bank provides (Set 1, Set 2…, see Eklav_Dev_BE/src/utils/lsrwSets.js). Starting a
   set opens the usual pattern flow with that set's questions. */

const CARD_BG = 'var(--dash-card-bg, #ffffff)'
const PAGE_BG = 'var(--dash-page-bg, #f8fafc)'
const PAGE_BORDER = 'var(--dash-border, #e2e8f0)'
const PAGE_TEXT = 'var(--dash-text, #0f172a)'
const PAGE_GRAY = 'var(--dash-gray, #64748b)'
const ORANGE = '#ff7a00'
const PER_PAGE = 10
// One colour per section position in the pattern: red, green, blue, purple.
const CHIP_COLORS = ['#ef4444', '#16a34a', '#2563eb', '#9333ea']

type SetInfo = {
  setNo: number
  covers?: { section: string; label: string; items: string[] }[]
  completedCount: number
  best: { score: number; total: number; percent: number } | null
  lastCompletedAt: string | null
  inProgress: { sectionsDone: number; sectionsTotal: number } | null
}

type Props = {
  pattern: 1 | 2
  starting: boolean
  limitMessage: string | null
  onDismissLimitMessage: () => void
  onBack: () => void
  onStart: (setNo: number, level: LsrwLevel) => void
}

const SetSelectionScreen = ({ pattern, starting, limitMessage, onDismissLimitMessage, onBack, onStart }: Props) => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const [sets, setSets] = useState<SetInfo[]>([])
  const [missing, setMissing] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [startingSet, setStartingSet] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const sections = PATTERN_SECTIONS[pattern]
  const u = user as any
  const who = u?._id || u?.id || u?.email || 'me'
  // the level the student last looked at, per pattern
  const levelKey = `lsrw-level:${who}:${pattern}`
  const [level, setLevelState] = useState<LsrwLevel>(() => {
    try { const v = localStorage.getItem(levelKey); return v === 'medium' || v === 'advanced' ? v : 'beginner' } catch { return 'beginner' }
  })
  const setLevel = (l: LsrwLevel) => { setLevelState(l); try { localStorage.setItem(levelKey, l) } catch { /* storage blocked */ } }
  /** how many sets each level has (null until loaded) */
  const [levelSets, setLevelSets] = useState<Record<LsrwLevel, number> | null>(null)

  useEffect(() => {
    if (!user?.token) return
    let cancelled = false
    setLoading(true)
    setError(false)
    fetch(`${baseURL}/api/student/lsrw-pattern/sets?pattern=${pattern}&level=${level}`, { headers: { Authorization: `Bearer ${user.token}` } })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return
        if (!d?.success) { setError(true); return }
        setSets(d.sets || [])
        setPage(1)
        setMissing(d.missingSections || [])
        if (d.levels) setLevelSets(d.levels)
      })
      .catch(() => { if (!cancelled) setError(true) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [pattern, level, user?.token, baseURL])

  useEffect(() => { if (!starting) setStartingSet(null) }, [starting])

  // A set's attempt is only saved once its first section is finished, so remember
  // locally which sets the student opened — those show "Resume" straight away.
  // Beginner keeps the key used before levels existed, so started sets still show Resume
  const storeKey = `lsrw-started:${who}:${pattern}${level === 'beginner' ? '' : `:${level}`}`
  const [startedAt, setStartedAt] = useState<Record<number, string>>({})
  useEffect(() => {
    try { setStartedAt(JSON.parse(localStorage.getItem(storeKey) || '{}') || {}) } catch { setStartedAt({}) }
  }, [storeKey])
  const markStarted = (n: number) => {
    const next = { ...startedAt, [n]: new Date().toISOString() }
    setStartedAt(next)
    try { localStorage.setItem(storeKey, JSON.stringify(next)) } catch { /* storage full/blocked */ }
  }
  const isResumable = (x: SetInfo) => {
    if (x.inProgress) return true
    const t = startedAt[x.setNo]
    return !!t && (!x.lastCompletedAt || new Date(t) > new Date(x.lastCompletedAt))
  }

  const start = (n: number) => { markStarted(n); setStartingSet(n); onStart(n, level) }
  const doneSets = sets.filter((s) => s.completedCount > 0).length
  const pageCount = Math.max(1, Math.ceil(sets.length / PER_PAGE))
  const curPage = Math.min(page, pageCount)
  const pageSets = sets.slice((curPage - 1) * PER_PAGE, curPage * PER_PAGE)
  const goPage = (n: number) => {
    setPage(n)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="lss" style={{ background: PAGE_BG, minHeight: '100vh', padding: '24px 28px 40px' }}>
      <div className="lss-head">
        <div>
          <button type="button" className="lss-back" onClick={onBack}><FaArrowLeft size={11} /> All patterns</button>
          <h2>LSRW Communication Skills — Pattern {pattern}</h2>
          <p>Choose your level, then pick a set. Each set is a complete exam: {sections.map((s) => s.label).join(' → ')}.</p>
        </div>
        {!loading && sets.length > 0 && (
          <div className="lss-summary">
            <div><b>{sets.length}</b><small>Sets available</small></div>
            <div><b>{doneSets}</b><small>Completed</small></div>
          </div>
        )}
      </div>

      <div className="lss-levels" role="tablist" aria-label="Level">
        {LEVELS.map((l) => {
          const n = levelSets?.[l.key]
          return (
            <button key={l.key} type="button" role="tab" aria-selected={level === l.key} className={`lss-level${level === l.key ? ' is-on' : ''}`} style={{ ['--c' as any]: l.color }} onClick={() => setLevel(l.key)}>
              <span className="lss-level-dot" />
              <span className="lss-level-text"><b>{l.label}</b><small>{l.sub}</small></span>
              <span className={`lss-level-count${n ? '' : ' soon'}`}>{n == null ? '…' : n ? `${n} set${n === 1 ? '' : 's'}` : 'Coming soon'}</span>
            </button>
          )
        })}
      </div>

      {limitMessage && (
        <div className="lss-alert">
          <span>{limitMessage}</span>
          <button type="button" onClick={onDismissLimitMessage}>Dismiss</button>
        </div>
      )}

      {loading ? (
        <div className="lss-empty"><Spinner animation="border" size="sm" style={{ color: ORANGE }} /> Loading sets…</div>
      ) : error ? (
        <div className="lss-empty">Couldn’t load the sets. Please try again.</div>
      ) : sets.length === 0 ? (
        <div className="lss-empty">
          <FaLayerGroup size={22} />
          <strong>{level === 'beginner' ? 'No sets available yet' : `${levelLabel(level)} sets are coming soon`}</strong>
          <span>{level !== 'beginner' && levelSets?.[level] === 0 ? `Questions for the ${levelLabel(level)} level haven’t been added yet. Try the other levels meanwhile.` : missing.length ? `Questions still need to be added for: ${missing.join(', ')}.` : 'Questions haven’t been added for this pattern yet.'}</span>
        </div>
      ) : (
        <>
        <div className="lss-list">
          {pageSets.map((s) => {
            const busy = starting && startingSet === s.setNo
            const done = s.completedCount > 0
            const resume = isResumable(s)
            return (
              <div key={s.setNo} className={`lss-row${resume ? ' is-progress' : done ? ' is-done' : ''}`}>
                <span className="lss-num">{s.setNo}</span>
                <div className="lss-title">
                  <strong>LSRW Communication Skills — Pattern {pattern} · {levelLabel(level)} · Set {s.setNo} Exam</strong>
                  <div className="lss-sub">
                    <small>
                      {s.inProgress
                        ? `In progress · ${s.inProgress.sectionsDone} of ${s.inProgress.sectionsTotal} sections done`
                        : resume
                          ? 'Started · pick up where you left off'
                          : done
                            ? `Best ${s.best ? `${s.best.score} / ${s.best.total} (${s.best.percent}%)` : '—'} · ${s.completedCount} attempt${s.completedCount !== 1 ? 's' : ''}`
                            : `${sections.length} sections · Not attempted yet`}
                    </small>
                    {sections.map((d, ci) => {
                      const detail = s.covers?.find((c) => c.section === d.key)?.items.join(', ')
                      return (
                        <span key={d.key} className="lss-chip" style={{ ['--c' as any]: CHIP_COLORS[ci % CHIP_COLORS.length] }} title={detail ? `${d.label}: ${detail}` : d.label}>
                          {d.label}
                        </span>
                      )
                    })}
                  </div>
                </div>
                {resume ? <span className="lss-tag progress">In progress</span>
                  : done ? <span className="lss-tag done"><FaCheckCircle size={10} /> Completed</span>
                  : <span className="lss-tag new">New</span>}
                <button type="button" className={`lss-btn${resume ? ' resume' : done ? ' ghost' : ''}`} disabled={starting} onClick={() => start(s.setNo)}>
                  {busy ? <><Spinner animation="border" size="sm" /> Opening…</>
                    : resume ? <>Resume <FaArrowRight size={11} /></>
                    : done ? <><FaRedo size={10} /> Retake</>
                    : <><FaPlay size={10} /> Start</>}
                </button>
              </div>
            )
          })}
        </div>
        {pageCount > 1 && (
          <div className="lss-pager">
            <span>Showing {(curPage - 1) * PER_PAGE + 1}–{Math.min(curPage * PER_PAGE, sets.length)} of {sets.length} sets</span>
            <div className="lss-pages">
              <button type="button" disabled={curPage === 1} onClick={() => goPage(curPage - 1)}><FaChevronLeft size={10} /></button>
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                <button type="button" key={n} className={n === curPage ? 'is-active' : ''} onClick={() => goPage(n)}>{n}</button>
              ))}
              <button type="button" disabled={curPage === pageCount} onClick={() => goPage(curPage + 1)}><FaChevronRight size={10} /></button>
            </div>
          </div>
        )}
        </>
      )}

      <style>{`
        .lss { font-family: "Segoe UI", system-ui, sans-serif; }
        .lss-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
        .lss-back { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 10px; padding: 6px 12px; border: 1px solid ${PAGE_BORDER}; border-radius: 8px; background: ${CARD_BG}; color: ${PAGE_TEXT}; font-size: 12.5px; font-weight: 700; cursor: pointer; }
        .lss-head h2 { margin: 0 0 4px; font-size: 1.35rem; font-weight: 800; color: ${PAGE_TEXT}; }
        .lss-head p { margin: 0; font-size: 13px; color: ${PAGE_GRAY}; }
        .lss-summary { display: flex; gap: 10px; }
        .lss-summary div { display: flex; flex-direction: column; align-items: center; min-width: 96px; padding: 8px 14px; border: 1px solid ${PAGE_BORDER}; border-radius: 12px; background: ${CARD_BG}; }
        .lss-summary b { font-size: 1.2rem; font-weight: 800; color: ${PAGE_TEXT}; }
        .lss-summary small { font-size: 11px; color: ${PAGE_GRAY}; }
        .lss-alert { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; padding: 10px 14px; border: 1px solid #fecaca; border-radius: 10px; background: #fef2f2; color: #b91c1c; font-size: 13px; }
        .lss-levels { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
        .lss-level { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1.5px solid ${PAGE_BORDER}; border-radius: 12px; background: ${CARD_BG}; color: ${PAGE_TEXT}; text-align: left; cursor: pointer; font-family: inherit; transition: border-color .15s, box-shadow .15s; }
        .lss-level:hover { border-color: color-mix(in srgb, var(--c) 55%, transparent); }
        .lss-level.is-on { border-color: var(--c); background: color-mix(in srgb, var(--c) 7%, ${CARD_BG}); box-shadow: 0 4px 14px color-mix(in srgb, var(--c) 18%, transparent); }
        .lss-level-dot { width: 12px; height: 12px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--c); }
        .lss-level.is-on .lss-level-dot { background: var(--c); }
        .lss-level-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .lss-level-text b { font-size: 14px; font-weight: 800; }
        .lss-level-text small { font-size: 11.5px; color: ${PAGE_GRAY}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lss-level-count { flex-shrink: 0; padding: 3px 9px; border-radius: 20px; background: color-mix(in srgb, var(--c) 12%, transparent); color: var(--c); font-size: 11px; font-weight: 700; white-space: nowrap; }
        .lss-level-count.soon { background: rgba(100,116,139,0.12); color: ${PAGE_GRAY}; }
        @media (max-width: 760px) { .lss-levels { grid-template-columns: 1fr; } }
        .lss-alert button { border: 0; background: none; color: #b91c1c; font-weight: 700; cursor: pointer; }
        .lss-empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 48px 20px; border: 1px dashed ${PAGE_BORDER}; border-radius: 14px; background: ${CARD_BG}; color: ${PAGE_GRAY}; font-size: 13px; text-align: center; }
        .lss-empty strong { color: ${PAGE_TEXT}; font-size: 15px; }
        .lss-list { display: flex; flex-direction: column; gap: 14px; }
        .lss-row { display: flex; align-items: center; gap: 18px; min-height: 104px; padding: 20px 24px; border: 1px solid ${PAGE_BORDER}; border-radius: 12px; background: ${CARD_BG}; box-shadow: 0 1px 4px rgba(0,0,0,0.03); transition: border-color .15s, box-shadow .15s; }
        .lss-row:hover { border-color: rgba(255,122,0,0.45); box-shadow: 0 4px 14px rgba(255,122,0,0.08); }
        .lss-row.is-progress { border-color: rgba(234,88,12,0.5); }
        .lss-num { display: inline-flex; align-items: center; justify-content: center; width: 46px; height: 46px; flex-shrink: 0; border-radius: 12px; background: rgba(255,122,0,0.1); color: ${ORANGE}; font-size: 15px; font-weight: 800; }
        .lss-row.is-done .lss-num { background: rgba(22,163,74,0.1); color: #16a34a; }
        .lss-title { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
        .lss-title strong { font-size: 15px; font-weight: 800; color: ${PAGE_TEXT}; }
        .lss-title small { font-size: 12px; color: ${PAGE_GRAY}; }
        .lss-sub { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
        .lss-chip { padding: 3px 10px; border: 1px solid color-mix(in srgb, var(--c) 35%, transparent); border-radius: 20px; background: color-mix(in srgb, var(--c) 12%, transparent); color: var(--c); font-size: 11px; font-weight: 600; white-space: nowrap; cursor: default; }
        .lss-chip.more { color: ${PAGE_GRAY}; cursor: help; }
        .lss-tag { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 20px; font-size: 10.5px; font-weight: 700; white-space: nowrap; }
        .lss-tag.new { background: rgba(100,116,139,0.12); color: ${PAGE_GRAY}; }
        .lss-tag.progress { background: rgba(234,88,12,0.12); color: #ea580c; }
        .lss-tag.done { background: rgba(22,163,74,0.12); color: #16a34a; }
        .lss-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-width: 110px; flex-shrink: 0; padding: 8px 16px; border: 1px solid ${ORANGE}; border-radius: 10px; background: ${ORANGE}; color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; }
        .lss-btn.ghost { background: transparent; color: ${ORANGE}; }
        .lss-pager { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 16px; font-size: 12.5px; color: ${PAGE_GRAY}; }
        .lss-pages { display: flex; gap: 6px; flex-wrap: wrap; }
        .lss-pages button { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; height: 34px; padding: 0 10px; border: 1px solid ${PAGE_BORDER}; border-radius: 8px; background: ${CARD_BG}; color: ${PAGE_TEXT}; font-size: 13px; font-weight: 700; cursor: pointer; }
        .lss-pages button.is-active { border-color: ${ORANGE}; background: ${ORANGE}; color: #fff; }
        .lss-pages button:disabled { opacity: .45; cursor: not-allowed; }
        .lss-btn.resume { border-color: #2563eb; background: #2563eb; }
        .lss-btn.resume:hover:not(:disabled) { background: #1d4ed8; border-color: #1d4ed8; }
        .lss-row.is-progress { border-color: rgba(37,99,235,0.45) !important; }
        .lss-tag.progress { background: rgba(37,99,235,0.12) !important; color: #2563eb !important; }
        .lss-row.is-progress .lss-num { background: rgba(37,99,235,0.1); color: #2563eb; }
        .lss-btn:disabled { opacity: .6; cursor: not-allowed; }
        @media (max-width: 640px) { .lss-row { flex-wrap: wrap; } .lss-title { flex-basis: calc(100% - 52px); } .lss-btn { width: 100%; } }
      `}</style>
    </div>
  )
}

export default SetSelectionScreen
