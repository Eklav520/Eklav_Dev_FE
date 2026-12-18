import { useEffect, useState, useMemo } from 'react'
import { Spinner } from 'react-bootstrap'
import Editor from '@monaco-editor/react'
import { useAuthContext } from '@/context/useAuthContext'
import { FaStar, FaRegStar } from 'react-icons/fa'
import { FiCode, FiX, FiCopy, FiCheck } from 'react-icons/fi'

/* ── Types ── */
type Submission = {
  _id: string
  problemId: number
  problemTitle: string
  language: string
  verdict: 'ACCEPTED' | 'PARTIALLY_ACCEPTED' | 'REJECTED'
  summary: { totalTestCases: number; passed: number; failed: number; passPercentage: number }
  attemptNumber: number
  isBestSubmission: boolean
  timeComplexity: string
  spaceComplexity: string
  code: string
  createdAt: string
}

/* ── Helpers ── */
const PAGE_SIZE = 8

const LANG_COLOR: Record<string, string> = {
  javascript: '#f7df1e', typescript: '#3178c6', python: '#3572a5',
  java: '#b07219', cpp: '#f34b7d', c: '#888', csharp: '#178600',
  php: '#4f5b93', ruby: '#cc342d', go: '#00add8', rust: '#dea584',
}

const VERDICT_CFG = {
  ACCEPTED:           { label: 'Accepted',     color: '#16a34a', bg: '#f0fdf4' },
  PARTIALLY_ACCEPTED: { label: 'Partial',      color: '#f59e0b', bg: '#fffbeb' },
  REJECTED:           { label: 'Wrong Answer', color: '#dc2626', bg: '#fff1f2' },
}

const ALL_TAGS = ['Array','String','Hash Table','Two Pointers','Stack','Tree','BFS','DFS',
  'Dynamic Programming','Linked List','Graph','Recursion','Sliding Window','Binary Search',
  'Heap','Design','Backtracking','Greedy','Math','Queue']

const getTags = (id: number) => [ALL_TAGS[id % ALL_TAGS.length], ALL_TAGS[(id * 3 + 7) % ALL_TAGS.length]]

const stars = (pct: number) => pct >= 90 ? 5 : pct >= 75 ? 4 : pct >= 60 ? 3 : pct >= 40 ? 2 : pct > 0 ? 1 : 0

const fmtDate = (iso: string) => {
  const d = new Date(iso)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ', ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

const known = (v: string) => v && v !== 'Not calculated' && v !== 'N/A'

// Reads the same --dash-* CSS vars StudentLayout sets for dark mode
// (light-mode values as fallback). The CodeModal below is an intentional
// fixed dark code viewer and does NOT use these.
const PAGE_BG     = 'var(--dash-page-bg, #f8fafc)'
const CARD_BG     = 'var(--dash-card-bg, #ffffff)'
const PAGE_BORDER = 'var(--dash-border, #e2e8f0)'
const PAGE_TEXT   = 'var(--dash-text, #0f172a)'
const PAGE_GRAY   = 'var(--dash-gray, #64748b)'

const pct = (n: number, total: number) => total > 0 ? `${((n / total) * 100).toFixed(2)}%` : '0.00%'

/* ── Icons ── */
const IconSearch    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
const IconCalendar  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
const IconReset     = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4"/></svg>
const IconChevDown  = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
const IconChevLeft  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
const IconChevRight = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
const IconSubmit    = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
const IconCheck     = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
const IconWrong     = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
const IconClock     = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
const IconCode2     = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>

/* ── Filter Select ── */
const FilterSelect = ({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) => (
  <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
    <select value={value} onChange={e => onChange(e.target.value)}
      style={{ appearance: 'none', background: CARD_BG, border: `1px solid ${PAGE_BORDER}`, borderRadius: 8, padding: '7px 32px 7px 12px', fontSize: '0.8rem', color: PAGE_TEXT, fontWeight: 500, cursor: 'pointer', outline: 'none', minWidth: 150, height: 36 }}>
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
    <span style={{ position: 'absolute', right: 10, pointerEvents: 'none', color: PAGE_GRAY }}><IconChevDown /></span>
  </div>
)

/* ── Code Modal ── */
const LANG_EXT: Record<string, string> = {
  javascript: 'js', typescript: 'ts', python: 'py', java: 'java', cpp: 'cpp', c: 'c',
  csharp: 'cs', php: 'php', ruby: 'rb', go: 'go', rust: 'rs',
}

const MONACO_LANG: Record<string, string> = {
  javascript: 'javascript', typescript: 'typescript', python: 'python', java: 'java', cpp: 'cpp', c: 'c',
  csharp: 'csharp', php: 'php', ruby: 'ruby', go: 'go', rust: 'rust',
}

function CodeModal({ s, onClose }: { s: Submission; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const v = VERDICT_CFG[s.verdict] ?? VERDICT_CFG.REJECTED
  const lines = (s.code ?? '').replace(/\n$/, '').split('\n')
  const fileName = s.language === 'java' ? 'Main.java' : `solution.${LANG_EXT[s.language] ?? 'txt'}`
  const copy = () => { navigator.clipboard.writeText(s.code); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  // Esc closes; lock page scroll while open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  return (
    <div className="cm-overlay" onClick={onClose}>
      <div className="cm-dialog" role="dialog" aria-modal="true" aria-label={`Code for ${s.problemTitle}`} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="cm-head">
          <div className="cm-head-icon"><FiCode size={16} /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="cm-title" title={s.problemTitle}>
              <span className="cm-id">#{s.problemId}</span>{s.problemTitle}
            </div>
            <div className="cm-meta">
              <span className="cm-chip" style={{ textTransform: 'capitalize' }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: LANG_COLOR[s.language] ?? '#888' }} />{s.language}
              </span>
              <span className="cm-chip" style={{ color: v.color, background: `${v.color}1f`, borderColor: `${v.color}55` }}>{v.label}</span>
              <span className="cm-chip">{s.summary.passed}/{s.summary.totalTestCases} tests passed</span>
              <span className="cm-chip">Attempt #{s.attemptNumber}</span>
              {s.isBestSubmission && <span className="cm-chip" style={{ color: '#facc15', background: 'rgba(250,204,21,0.1)', borderColor: 'rgba(250,204,21,0.35)' }}>★ Best</span>}
            </div>
          </div>
          <button className="cm-icon-btn" onClick={onClose} aria-label="Close"><FiX size={16} /></button>
        </div>

        {/* Editor tab bar (VS Code style) */}
        <div className="cm-filebar">
          <span className="cm-file">
            <span className="cm-file-icon" style={{ color: LANG_COLOR[s.language] ?? '#888' }}>{(LANG_EXT[s.language] ?? 'txt').toUpperCase().slice(0, 2)}</span>
            {fileName}
          </span>
          <span style={{ flex: 1 }} />
          <button className={`cm-copy${copied ? ' done' : ''}`} onClick={copy}>
            {copied ? <FiCheck size={12} /> : <FiCopy size={12} />}{copied ? 'Copied' : 'Copy code'}
          </button>
        </div>

        {/* Code — Monaco (the VS Code editor), read-only */}
        <div className="cm-code">
          <Editor
            height="100%"
            theme="vs-dark"
            language={MONACO_LANG[s.language] ?? 'plaintext'}
            value={s.code ?? ''}
            loading={<Spinner animation="border" size="sm" style={{ color: '#ff7a00' }} />}
            options={{
              readOnly: true,
              domReadOnly: true,
              minimap: { enabled: lines.length > 40 },
              fontSize: 13.5,
              fontFamily: '"Cascadia Code","Fira Code",Consolas,"Courier New",monospace',
              fontLigatures: true,
              lineHeight: 22,
              scrollBeyondLastLine: false,
              renderLineHighlight: 'line',
              smoothScrolling: true,
              padding: { top: 12, bottom: 12 },
              automaticLayout: true,
              contextmenu: false,
              folding: true,
              guides: { indentation: true, bracketPairs: true },
              bracketPairColorization: { enabled: true },
              scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
            }}
          />
        </div>

        {/* Status bar (VS Code style) */}
        <div className="cm-status">
          <span className="cm-status-item"><FiCheck size={12} /> {v.label} · {s.summary.passed}/{s.summary.totalTestCases} tests</span>
          {known(s.timeComplexity) && <span className="cm-status-item">Time {s.timeComplexity}</span>}
          {known(s.spaceComplexity) && <span className="cm-status-item">Space {s.spaceComplexity}</span>}
          <span style={{ flex: 1 }} />
          <span className="cm-status-item">Submitted {fmtDate(s.createdAt)}</span>
          <span className="cm-status-item">{lines.length} lines</span>
          <span className="cm-status-item">UTF-8</span>
          <span className="cm-status-item" style={{ textTransform: 'capitalize' }}>{s.language}</span>
        </div>
      </div>

      <style>{`
        .cm-overlay { position: fixed; inset: 0; z-index: 1060; background: rgba(2,6,23,0.72); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; padding: 24px 16px; }
        .cm-dialog { width: 100%; max-width: 980px; height: min(86vh, 780px); display: flex; flex-direction: column; background: #1e1e1e; border: 1px solid #3c3c3c; border-radius: 12px; box-shadow: 0 24px 80px rgba(0,0,0,0.6); overflow: hidden; }
        .cm-head { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px 12px; background: #252526; border-bottom: 1px solid #1e1e1e; }
        .cm-head-icon { width: 34px; height: 34px; flex-shrink: 0; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #ff7a00; background: rgba(255,122,0,0.12); }
        .cm-title { font-weight: 700; font-size: 0.92rem; line-height: 1.4; color: #e7e7e7; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .cm-id { font-family: "Cascadia Code","Fira Code",Consolas,monospace; font-size: 0.75rem; color: #9d9d9d; background: #1e1e1e; border: 1px solid #3c3c3c; border-radius: 5px; padding: 1px 6px; margin-right: 8px; vertical-align: 1px; }
        .cm-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
        .cm-chip { display: inline-flex; align-items: center; gap: 5px; font-size: 0.68rem; font-weight: 600; color: #a6a6a6; background: #2d2d2d; border: 1px solid #3c3c3c; border-radius: 999px; padding: 2px 9px; }
        .cm-icon-btn { flex-shrink: 0; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; border-radius: 6px; border: 0; background: transparent; color: #a6a6a6; cursor: pointer; }
        .cm-icon-btn:hover { color: #fff; background: rgba(255,255,255,0.08); }
        .cm-filebar { display: flex; align-items: stretch; background: #252526; border-bottom: 1px solid #1e1e1e; padding-right: 10px; flex-shrink: 0; }
        .cm-file { display: inline-flex; align-items: center; gap: 8px; font-size: 0.8rem; color: #ffffff; padding: 8px 18px 8px 14px; background: #1e1e1e; border-top: 2px solid #ff7a00; border-right: 1px solid #252526; }
        .cm-file-icon { font-family: "Cascadia Code",Consolas,monospace; font-size: 0.62rem; font-weight: 800; }
        .cm-copy { align-self: center; display: inline-flex; align-items: center; gap: 6px; font-size: 0.72rem; font-weight: 500; color: #cccccc; background: transparent; border: 1px solid #3c3c3c; border-radius: 5px; padding: 4px 10px; cursor: pointer; }
        .cm-copy:hover { background: rgba(255,255,255,0.06); color: #fff; }
        .cm-copy.done { color: #89d185; border-color: rgba(137,209,133,0.45); }
        .cm-code { flex: 1; min-height: 0; background: #1e1e1e; }
        .cm-code > section { padding: 0 !important; }   /* @monaco-editor/react wrapper is a <section>; the theme pads sections */
        .cm-status { display: flex; align-items: center; gap: 2px; height: 26px; padding: 0 8px; background: #007acc; color: #ffffff; font-size: 0.7rem; flex-shrink: 0; white-space: nowrap; overflow: hidden; }
        .cm-status-item { display: inline-flex; align-items: center; gap: 5px; padding: 0 8px; height: 100%; }
        .cm-status-item:hover { background: rgba(255,255,255,0.12); }
      `}</style>
    </div>
  )
}

/* ── Main ── */
const SubmissionsTab = () => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL

  const [data, setData]           = useState<Submission[]>([])
  const [loading, setLoading]     = useState(true)
  const [codeModal, setCodeModal] = useState<Submission | null>(null)
  const [search, setSearch]       = useState('')
  const [filterLang, setFilterLang]     = useState('All Languages')
  const [filterStatus, setFilterStatus] = useState('All Status')
  const [page, setPage]           = useState(1)

  useEffect(() => {
    fetch(`${baseURL}/api/ai/me`, { headers: { Authorization: `Bearer ${user?.token}` } })
      .then(r => r.json())
      .then(j => setData(j.data || []))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  /* Stats */
  const total    = data.length
  const accepted = data.filter(s => s.verdict === 'ACCEPTED').length
  const wrong    = data.filter(s => s.verdict === 'REJECTED').length
  const partial  = data.filter(s => s.verdict === 'PARTIALLY_ACCEPTED').length

  const statCards = [
    { icon: <IconSubmit />, iconColor: '#6366f1', iconBg: '#eef2ff', value: total,    label: 'Total Submissions', sub: 'Across all problems' },
    { icon: <IconCheck />,  iconColor: '#16a34a', iconBg: '#f0fdf4', value: accepted, label: 'Accepted',           sub: `${pct(accepted, total)} Acceptance Rate` },
    { icon: <IconWrong />,  iconColor: '#f59e0b', iconBg: '#fffbeb', value: wrong,    label: 'Wrong Answer',       sub: `${pct(wrong, total)} of total` },
    { icon: <IconClock />,  iconColor: '#ef4444', iconBg: '#fff1f2', value: partial,  label: 'Partially Accepted', sub: `${pct(partial, total)} of total` },
    { icon: <IconCode2 />,  iconColor: '#7c3aed', iconBg: '#f5f3ff', value: 0,        label: 'Compilation Error',  sub: `0.00% of total` },
  ]

  /* Filter options */
  const langOptions   = ['All Languages', ...Array.from(new Set(data.map(s => s.language)))]
  const statusOptions = ['All Status', 'Accepted', 'Wrong Answer', 'Partially Accepted']

  /* Filtered */
  const filtered = useMemo(() => data.filter(s => {
    if (search && !s.problemTitle.toLowerCase().includes(search.toLowerCase())) return false
    if (filterLang !== 'All Languages' && s.language !== filterLang) return false
    if (filterStatus !== 'All Status') {
      const vLabel = VERDICT_CFG[s.verdict]?.label
      if (filterStatus === 'Accepted' && vLabel !== 'Accepted') return false
      if (filterStatus === 'Wrong Answer' && vLabel !== 'Wrong Answer') return false
      if (filterStatus === 'Partially Accepted' && vLabel !== 'Partial') return false
    }
    return true
  }), [data, search, filterLang, filterStatus])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageData   = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const resetFilters = () => { setSearch(''); setFilterLang('All Languages'); setFilterStatus('All Status'); setPage(1) }

  const pageRange = () => {
    const pages: (number | '...')[] = []
    if (totalPages <= 7) { for (let i = 1; i <= totalPages; i++) pages.push(i); return pages }
    pages.push(1)
    if (page > 3) pages.push('...')
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i)
    if (page < totalPages - 2) pages.push('...')
    pages.push(totalPages)
    return pages
  }

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
      <Spinner animation="border" style={{ color: '#ff7a00' }} />
    </div>
  )

  return (
    <div style={{ padding: '20px 4px' }}>

      {/* ── Stat Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 12, marginBottom: 20 }}>
        {statCards.map(c => (
          <div key={c.label} style={{ background: CARD_BG, borderRadius: 12, padding: '14px 16px', border: `1px solid ${PAGE_BORDER}`, display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, background: c.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: c.iconColor, flexShrink: 0 }}>{c.icon}</div>
            <div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: PAGE_TEXT, lineHeight: 1.1 }}>{c.value}</div>
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: PAGE_TEXT, marginTop: 2 }}>{c.label}</div>
              <div style={{ fontSize: '0.63rem', color: PAGE_GRAY, marginTop: 1 }}>{c.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Table Card ── */}
      <div style={{ background: CARD_BG, borderRadius: 14, border: `1px solid ${PAGE_BORDER}`, overflow: 'hidden' }}>

        {/* Filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: `1px solid ${PAGE_BORDER}`, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: PAGE_GRAY }}><IconSearch /></span>
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Search by problem title..."
              style={{ border: `1px solid ${PAGE_BORDER}`, borderRadius: 8, padding: '7px 12px 7px 32px', fontSize: '0.8rem', color: PAGE_TEXT, outline: 'none', background: CARD_BG, width: 280, height: 36, boxSizing: 'border-box' }} />
          </div>

          <FilterSelect value={filterLang}   onChange={v => { setFilterLang(v);   setPage(1) }} options={langOptions} />
          <FilterSelect value={filterStatus} onChange={v => { setFilterStatus(v); setPage(1) }} options={statusOptions} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: `1px solid ${PAGE_BORDER}`, borderRadius: 8, padding: '7px 14px', fontSize: '0.8rem', color: PAGE_GRAY, cursor: 'pointer', background: CARD_BG }}>
            <IconCalendar /><span>Select Date Range</span>
          </div>

          <div style={{ flex: 1 }} />

          <button onClick={resetFilters} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 8, border: `1px solid ${PAGE_BORDER}`, background: CARD_BG, color: PAGE_GRAY, fontSize: '0.8rem', fontWeight: 500, cursor: 'pointer' }}>
            <IconReset /> Reset Filters
          </button>
        </div>

        {/* Table */}
        {filtered.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: PAGE_GRAY, fontSize: '0.85rem' }}>
            {data.length === 0 ? '🚀 No submissions yet — start solving!' : 'No submissions match your filters.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="sub-table">
              <colgroup>
                <col />
                <col style={{ width: 120 }} />
                <col style={{ width: 150 }} />
                <col style={{ width: 130 }} />
                <col style={{ width: 160 }} />
                <col style={{ width: 170 }} />
                <col style={{ width: 120 }} />
              </colgroup>
              <thead>
                <tr>
                  {['Problem', 'Language', 'Status', 'Pass Rate', 'Complexity', 'Submitted On', 'Action'].map(h => (
                    <th key={h} style={{ textAlign: h === 'Action' ? 'center' : 'left' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageData.map(s => {
                  const v      = VERDICT_CFG[s.verdict] ?? VERDICT_CFG.REJECTED
                  const lColor = LANG_COLOR[s.language] ?? '#888'
                  const tags   = getTags(s.problemId)
                  const starCount = stars(s.summary.passPercentage)
                  const hasTime  = known(s.timeComplexity)
                  const hasSpace = known(s.spaceComplexity)

                  return (
                    <tr key={s._id}>

                      {/* Problem */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span className="sub-id">#{s.problemId}</span>
                          <span className="sub-title" title={s.problemTitle}>{s.problemTitle}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }}>
                          {tags.map(t => <span key={t} className="sub-tag">{t}</span>)}
                          <span style={{ display: 'inline-flex', gap: 2, marginLeft: 2 }}>
                            {Array.from({ length: 5 }).map((_, i) =>
                              i < starCount ? <FaStar key={i} size={10} color="#facc15" /> : <FaRegStar key={i} size={10} color="#cbd5e1" />
                            )}
                          </span>
                          {s.isBestSubmission && <span className="sub-best">BEST</span>}
                        </div>
                      </td>

                      {/* Language */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ width: 9, height: 9, borderRadius: '50%', background: lColor, flexShrink: 0 }} />
                          <span style={{ color: PAGE_TEXT, fontWeight: 600, textTransform: 'capitalize' }}>{s.language}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td>
                        <span className="sub-status" style={{ color: v.color, background: v.bg, borderColor: `${v.color}33` }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: v.color }} />
                          {v.label}
                        </span>
                      </td>

                      {/* Pass Rate */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
                          <span style={{ fontWeight: 700, color: v.color }}>{s.summary.passPercentage}%</span>
                          <span style={{ fontSize: '0.7rem', color: PAGE_GRAY }}>{s.summary.passed}/{s.summary.totalTestCases}</span>
                        </div>
                        <div className="sub-bar"><span style={{ width: `${Math.min(100, s.summary.passPercentage)}%`, background: v.color }} /></div>
                      </td>

                      {/* Complexity */}
                      <td>
                        {hasTime || hasSpace ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: '0.74rem' }}>
                            <span><span className="sub-cx-label">Time</span><span className="sub-cx">{hasTime ? s.timeComplexity : '—'}</span></span>
                            <span><span className="sub-cx-label">Space</span><span className="sub-cx">{hasSpace ? s.spaceComplexity : '—'}</span></span>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: PAGE_GRAY }}>Not analysed</span>
                        )}
                      </td>

                      {/* Submitted On */}
                      <td>
                        <div style={{ color: PAGE_TEXT, fontWeight: 500, fontSize: '0.78rem' }}>{fmtDate(s.createdAt)}</div>
                        <div style={{ color: PAGE_GRAY, fontSize: '0.7rem', marginTop: 3 }}>Attempt #{s.attemptNumber}</div>
                      </td>

                      {/* Action */}
                      <td style={{ textAlign: 'center' }}>
                        <button className="sub-view" onClick={() => setCodeModal(s)}>
                          <FiCode size={13} /> View Code
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <style>{`
              .sub-table { width: 100%; min-width: 980px; border-collapse: collapse; table-layout: fixed; font-size: 0.82rem; }
              .sub-table thead th { padding: 11px 16px; font-size: 0.68rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: ${PAGE_GRAY}; background: ${PAGE_BG}; border-bottom: 1px solid ${PAGE_BORDER}; white-space: nowrap; }
              .sub-table tbody td { padding: 14px 16px; vertical-align: middle; border-bottom: 1px solid ${PAGE_BORDER}; overflow: hidden; }
              .sub-table tbody tr { transition: background .15s; }
              .sub-table tbody tr:hover { background: ${PAGE_BG}; }
              .sub-table tbody tr:last-child td { border-bottom: 0; }
              .sub-id { flex-shrink: 0; font-family: "Fira Code","Consolas",monospace; font-size: 0.68rem; font-weight: 600; color: ${PAGE_GRAY}; background: ${PAGE_BG}; border: 1px solid ${PAGE_BORDER}; border-radius: 5px; padding: 1px 6px; }
              .sub-title { min-width: 0; font-weight: 600; color: ${PAGE_TEXT}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
              .sub-tag { font-size: 0.65rem; font-weight: 500; color: ${PAGE_GRAY}; background: ${PAGE_BG}; border: 1px solid ${PAGE_BORDER}; border-radius: 5px; padding: 1px 7px; }
              .sub-best { font-size: 0.6rem; font-weight: 800; letter-spacing: .05em; color: #b45309; background: #fef3c7; border: 1px solid #fde68a; border-radius: 5px; padding: 1px 6px; }
              .sub-status { display: inline-flex; align-items: center; gap: 6px; font-size: 0.72rem; font-weight: 600; border: 1px solid; border-radius: 999px; padding: 3px 10px; white-space: nowrap; }
              .sub-bar { height: 5px; border-radius: 999px; background: ${PAGE_BORDER}; margin-top: 6px; overflow: hidden; }
              .sub-bar span { display: block; height: 100%; border-radius: 999px; }
              .sub-cx-label { display: inline-block; width: 40px; color: ${PAGE_GRAY}; font-size: 0.68rem; }
              .sub-cx { font-family: "Fira Code","Consolas",monospace; color: ${PAGE_TEXT}; }
              .sub-view { display: inline-flex; align-items: center; gap: 6px; font-size: 0.74rem; font-weight: 600; color: #ff7a00; background: transparent; border: 1px solid rgba(255,122,0,.45); border-radius: 8px; padding: 6px 12px; cursor: pointer; white-space: nowrap; transition: background .15s, color .15s; }
              .sub-view:hover { background: #ff7a00; color: #fff; }
            `}</style>
          </div>
        )}

        {/* Pagination */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderTop: `1px solid ${PAGE_BORDER}` }}>
          <span style={{ fontSize: '0.75rem', color: PAGE_GRAY }}>
            Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} submissions
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              style={{ width: 32, height: 32, borderRadius: 7, border: `1px solid ${PAGE_BORDER}`, background: CARD_BG, cursor: page === 1 ? 'not-allowed' : 'pointer', color: page === 1 ? PAGE_GRAY : PAGE_TEXT, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IconChevLeft />
            </button>
            {pageRange().map((p, i) =>
              p === '...' ? (
                <span key={`e${i}`} style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', color: PAGE_GRAY, fontSize: '0.8rem' }}>···</span>
              ) : (
                <button key={p} onClick={() => setPage(p as number)}
                  style={{ width: 32, height: 32, borderRadius: 7, border: page === p ? 'none' : `1px solid ${PAGE_BORDER}`, background: page === p ? '#ff7a00' : CARD_BG, color: page === p ? '#fff' : PAGE_TEXT, fontWeight: page === p ? 700 : 400, fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: page === p ? '0 2px 8px rgba(255,122,0,0.3)' : 'none' }}>
                  {p}
                </button>
              )
            )}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              style={{ width: 32, height: 32, borderRadius: 7, border: `1px solid ${PAGE_BORDER}`, background: CARD_BG, cursor: page === totalPages ? 'not-allowed' : 'pointer', color: page === totalPages ? PAGE_GRAY : PAGE_TEXT, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IconChevRight />
            </button>
          </div>
        </div>
      </div>

      {codeModal && <CodeModal s={codeModal} onClose={() => setCodeModal(null)} />}
    </div>
  )
}

export default SubmissionsTab
