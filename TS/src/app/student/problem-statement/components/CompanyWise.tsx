import { useEffect, useMemo, useRef, useState } from 'react'
import { LockFill } from 'react-bootstrap-icons'
import { Problem } from './problems.data'
import CompanyLogo, { companyKey } from '@/components/CompanyLogo'

/**
 * "Company Wise" tab: LeetCode questions asked by each company, by how recently they were asked.
 * Data is static JSON in /public/company-questions, built by scripts/build-company-questions.cjs
 * from github.com/snehasishroy/leetcode-companywise-interview-questions.
 * A question that also exists in Eklav's own bank (same title) can be solved here; the rest open on LeetCode.
 */

type CompanyIndex = { s: string; n: string; t: number; e: number; m: number; h: number }
type CompanyData = {
  n: string
  q: Record<string, [string, string, 'E' | 'M' | 'H', number]>   // id → [title, leetcode slug, difficulty, acceptance %]
  p: Record<Period, [number, number][]>                             // period → [id, frequency %], most frequent first
}
type Period = 'd30' | 'm3' | 'm6' | 'old' | 'all'

const PERIODS: { key: Period; label: string }[] = [
  { key: 'd30', label: 'Last 30 days' },
  { key: 'm3', label: 'Last 3 months' },
  { key: 'm6', label: 'Last 6 months' },
  { key: 'old', label: 'Older than 6 months' },
  { key: 'all', label: 'All time' },
]
const DIFF = { E: 'Easy', M: 'Medium', H: 'Hard' } as const
const DIFF_COLOR: Record<string, string> = { Easy: '#16a34a', Medium: '#f59e0b', Hard: '#dc2626' }
const DIFF_BG: Record<string, string> = { Easy: '#f0fdf4', Medium: '#fffbeb', Hard: '#fff1f2' }
const PAGE_SIZE = 20
const FREE_PROBLEMS_LIMIT = 5
/** Not enrolled yet: only the first few companies in the list can be opened. */
export const FREE_COMPANIES = 2

const PAGE_BG = 'var(--dash-page-bg, #f8fafc)'
const CARD_BG = 'var(--dash-card-bg, #ffffff)'
const BORDER = 'var(--dash-border, #e2e8f0)'
const TEXT = 'var(--dash-text, #0f172a)'
const GRAY = 'var(--dash-gray, #64748b)'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

type Props = {
  problems: Problem[]           // Eklav's own bank, to offer "Solve in Eklav"
  completedIds: number[]
  isPending?: boolean
  onSelect: (p: Problem) => void
  /** Company name to open on (e.g. from the Interview Experiences tab). */
  focus?: string
}

const CompanyWise = ({ problems, completedIds, isPending = false, onSelect, focus }: Props) => {
  const [companies, setCompanies] = useState<CompanyIndex[] | null>(null)
  const [indexError, setIndexError] = useState(false)
  const [companySearch, setCompanySearch] = useState('')
  const [slug, setSlug] = useState<string>('')
  const [data, setData] = useState<CompanyData | null>(null)
  const [loading, setLoading] = useState(false)
  const [period, setPeriod] = useState<Period>('all')
  const [diff, setDiff] = useState<'All' | 'Easy' | 'Medium' | 'Hard'>('All')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const mainRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  /** Bring the top of the question list back into view (after changing company / page). */
  const toTop = () => {
    const el = mainRef.current
    if (el && el.getBoundingClientRect().top < 64) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const pickCompany = (s: string) => { if (!lockedSlugs.has(s)) { setSlug(s); toTop() } }
  const goPage = (n: number) => { setPage(n); toTop() }

  useEffect(() => {
    fetch('/company-questions/index.json')
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((list: CompanyIndex[]) => {
        setCompanies(list)
        const k = focus ? companyKey(focus) : ''
        const pool = isPending ? list.slice(0, FREE_COMPANIES) : list
        const hit = k ? pool.find(c => companyKey(c.n) === k || companyKey(c.s) === k) : undefined
        setSlug(s => s || hit?.s || list[0]?.s || '')
      })
      .catch(() => setIndexError(true))
  }, [])

  useEffect(() => {
    if (!slug) return
    let live = true
    setLoading(true)
    fetch(`/company-questions/${slug}.json`)
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: CompanyData) => {
        if (!live) return
        setData(d)
        // open on the most recent period that has questions
        setPeriod(PERIODS.find(x => d.p[x.key]?.length)?.key ?? 'all')
      })
      .catch(() => live && setData(null))
      .finally(() => live && setLoading(false))
    return () => { live = false }
  }, [slug])

  useEffect(() => { setPage(1) }, [slug, period, diff, search])

  useEffect(() => {
    const row = listRef.current?.querySelector<HTMLElement>('.cw-co.is-on')
    const box = listRef.current
    if (row && box && (row.offsetTop < box.scrollTop || row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)) {
      box.scrollTo({ top: row.offsetTop - box.clientHeight / 2, behavior: 'smooth' })
    }
  }, [slug, companies])

  // Eklav problems by normalised title → open them in our own editor
  const eklavByTitle = useMemo(() => {
    const m = new Map<string, { p: Problem; idx: number }>()
    problems.forEach((p, idx) => m.set(norm(p.title), { p, idx }))
    return m
  }, [problems])

  const lockedSlugs = useMemo(
    () => new Set(isPending ? (companies ?? []).slice(FREE_COMPANIES).map(c => c.s) : []),
    [companies, isPending],
  )

  const shownCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase()
    return (companies ?? []).filter(c => !q || c.n.toLowerCase().includes(q))
  }, [companies, companySearch])

  const rows = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    return (data.p[period] ?? [])
      .map(([id, freq]) => {
        const [title, lc, d, acc] = data.q[id]
        return { id, freq, title, lc, difficulty: DIFF[d], acc, eklav: eklavByTitle.get(norm(title)) }
      })
      .filter(r => (diff === 'All' || r.difficulty === diff) && (!q || r.title.toLowerCase().includes(q) || String(r.id) === q))
  }, [data, period, diff, search, eklavByTitle])

  const counts = useMemo(() => {
    const list = data?.p[period] ?? []
    const c = { Easy: 0, Medium: 0, Hard: 0 } as Record<string, number>
    list.forEach(([id]) => { c[DIFF[data!.q[id][2]]]++ })
    return c
  }, [data, period])

  const inEklav = rows.filter(r => r.eklav).length
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const current = companies?.find(c => c.s === slug)

  if (indexError) {
    return (
      <div style={{ textAlign: 'center', padding: '70px 0', color: GRAY, fontSize: '0.85rem' }}>
        Company questions are not available right now. Please try again later.
      </div>
    )
  }

  return (
    <div className="cw-wrap">
      {/* ── LEFT: companies ── */}
      <aside className="cw-side">
        <div className="cw-side-head">
          <div className="cw-title">Companies <span>({(companies?.length ?? 0).toLocaleString()})</span></div>
          <div className="cw-search">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input placeholder="Search company…" value={companySearch} onChange={e => setCompanySearch(e.target.value)} />
          </div>
        </div>
        <div className="cw-list" ref={listRef}>
          {companies === null && <div className="cw-empty">Loading companies…</div>}
          {companies !== null && shownCompanies.length === 0 && <div className="cw-empty">No company found</div>}
          {shownCompanies.map(c => {
            const off = lockedSlugs.has(c.s)
            return (
              <button key={c.s} className={`cw-co${c.s === slug ? ' is-on' : ''}${off ? ' is-locked' : ''}`} onClick={() => pickCompany(c.s)}
                disabled={off} title={off ? 'Enroll to unlock all companies' : undefined}>
                <CompanyLogo name={c.n} className="cw-av" />
                <span className="cw-co-name">{c.n}</span>
                <span className="cw-co-n">{off ? <LockFill size={10} /> : c.t}</span>
              </button>
            )
          })}
        </div>
      </aside>

      {/* ── RIGHT: the company's questions ── */}
      <div className="cw-main" ref={mainRef}>
        {current && (
          <div className="cw-hero">
            <CompanyLogo name={current.n} className="cw-av cw-av-lg" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="cw-hero-name">{current.n} interview questions</div>
              <div className="cw-hero-sub">
                {current.t.toLocaleString()} questions asked ·
                <b style={{ color: DIFF_COLOR.Easy }}> {current.e} Easy</b> ·
                <b style={{ color: DIFF_COLOR.Medium }}> {current.m} Medium</b> ·
                <b style={{ color: DIFF_COLOR.Hard }}> {current.h} Hard</b>
              </div>
            </div>
          </div>
        )}

        {/* period */}
        <div className="cw-periods">
          {PERIODS.map(x => {
            const n = data?.p[x.key]?.length ?? 0
            return (
              <button key={x.key} className={`cw-pill${period === x.key ? ' is-on' : ''}`} disabled={!n} onClick={() => setPeriod(x.key)}>
                {x.label} <span>{n}</span>
              </button>
            )
          })}
        </div>

        {isPending && (
          <div className="cw-trial">
            <LockFill size={12} color="#ff7a00" />
            <span><strong style={{ color: '#ff7a00' }}>Trial:</strong> {FREE_COMPANIES} companies and the first {FREE_PROBLEMS_LIMIT} questions of each are free. Enroll to unlock all {(companies?.length ?? 0).toLocaleString()} companies.</span>
          </div>
        )}

        <div className="cw-card">
          <div className="cw-toolbar">
            <div className="cw-diffs">
              {(['All', 'Easy', 'Medium', 'Hard'] as const).map(d => (
                <button key={d} className={`cw-diff${diff === d ? ' is-on' : ''}`} style={{ ['--c' as string]: d === 'All' ? '#ff7a00' : DIFF_COLOR[d] }} onClick={() => setDiff(d)}>
                  {d}{d !== 'All' && <span>{counts[d]}</span>}
                </button>
              ))}
            </div>
            <div className="cw-search cw-search-sm">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              <input placeholder="Search questions…" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            {inEklav > 0 && <span className="cw-note">{inEklav} available to solve in Eklav</span>}
          </div>

          <div className="cw-row cw-head">
            <div>#</div><div>Problem</div><div>Level</div><div>Acceptance</div><div>Frequency</div><div>Action</div>
          </div>

          {loading ? (
            <div className="cw-empty">Loading questions…</div>
          ) : visible.length === 0 ? (
            <div className="cw-empty">No questions match these filters</div>
          ) : visible.map((r, i) => {
            const idx = (page - 1) * PAGE_SIZE + i
            const rowLocked = isPending && idx >= FREE_PROBLEMS_LIMIT
            const locked = rowLocked || (!!r.eklav && isPending && r.eklav.idx >= FREE_PROBLEMS_LIMIT)
            const solved = !!r.eklav && completedIds.includes(r.eklav.p.id)
            if (rowLocked) return (
              <div key={r.id} className="cw-row is-locked" title="Enroll to unlock this question">
                <div className="cw-num"><LockFill size={11} /></div>
                <div className="cw-prob">
                  <span className="cw-blur">{r.title}</span>
                  <div className="cw-tags"><span>LeetCode question</span></div>
                </div>
                <div><span className="cw-lvl" style={{ color: DIFF_COLOR[r.difficulty], background: DIFF_BG[r.difficulty] }}>{r.difficulty}</span></div>
                <div className="cw-acc cw-blur">{r.acc.toFixed(1)}%</div>
                <div className="cw-freq cw-blur"><span className="cw-bar"><i style={{ width: `${Math.max(4, r.freq)}%` }} /></span><b>{Math.round(r.freq)}%</b></div>
                <div className="cw-act"><span className="cw-locked"><LockFill size={9} /> Locked</span></div>
              </div>
            )
            return (
              <div key={r.id} className="cw-row">
                <div className="cw-num">{idx + 1}</div>
                <div className="cw-prob">
                  <a href={`https://leetcode.com/problems/${r.lc}/`} target="_blank" rel="noopener noreferrer">{r.title}</a>
                  <div className="cw-tags">
                    <span>LeetCode #{r.id}</span>
                    {r.eklav && <span className="cw-tag-ek">In Eklav</span>}
                    {solved && <span className="cw-tag-ok">✓ Solved</span>}
                  </div>
                </div>
                <div><span className="cw-lvl" style={{ color: DIFF_COLOR[r.difficulty], background: DIFF_BG[r.difficulty] }}>{r.difficulty}</span></div>
                <div className="cw-acc">{r.acc.toFixed(1)}%</div>
                <div className="cw-freq" title={`Asked frequency ${r.freq}%`}>
                  <span className="cw-bar"><i style={{ width: `${Math.max(4, r.freq)}%` }} /></span>
                  <b>{Math.round(r.freq)}%</b>
                </div>
                <div className="cw-act">
                  {r.eklav ? (
                    <button className={solved ? 'cw-btn cw-btn-ghost' : 'cw-btn'} disabled={locked} onClick={() => onSelect(r.eklav!.p)}
                      title={locked ? 'Enroll to unlock this problem' : 'Solve it in the Eklav editor'}>
                      {locked ? <><LockFill size={9} /> Locked</> : solved ? 'Solve Again' : 'Solve in Eklav'}
                    </button>
                  ) : (
                    <a className="cw-btn cw-btn-ghost" href={`https://leetcode.com/problems/${r.lc}/`} target="_blank" rel="noopener noreferrer">
                      LeetCode ↗
                    </a>
                  )}
                </div>
              </div>
            )
          })}

          {totalPages > 1 && (
            <div className="cw-pager">
              <button disabled={page === 1} onClick={() => goPage(page - 1)}>‹ Prev</button>
              <span>Page {page} of {totalPages}</span>
              <button disabled={page === totalPages} onClick={() => goPage(page + 1)}>Next ›</button>
            </div>
          )}
        </div>
        <div className="cw-source">Question lists from public interview reports (github.com/snehasishroy/leetcode-companywise-interview-questions).</div>
      </div>

      <style>{`
        .cw-wrap { display: flex; gap: 18px; align-items: flex-start; background: ${PAGE_BG}; border-radius: 16px; padding: 20px; margin: 0 -8px; }
        /* sticky offsets: the layout <main> scroller has 20px padding, so -4px leaves a 16px gap under the top bar */
        .cw-side { width: 270px; flex-shrink: 0; background: ${CARD_BG}; border: 1px solid ${BORDER}; border-radius: 14px; box-shadow: 0 2px 10px rgba(0,0,0,.07);
          position: sticky; top: -4px; display: flex; flex-direction: column; max-height: calc(100vh - 64px - 32px); overflow: hidden; }
        .cw-side-head { padding: 14px 16px 12px; border-bottom: 1px solid ${BORDER}; }
        .cw-title { font-size: .88rem; font-weight: 700; color: ${TEXT}; margin-bottom: 10px; }
        .cw-title span { color: ${GRAY}; font-weight: 500; font-size: .8rem; }
        .cw-search { position: relative; display: flex; align-items: center; }
        .cw-search svg { position: absolute; left: 10px; color: ${GRAY}; }
        .cw-search input { width: 100%; height: 34px; border: 1px solid ${BORDER}; border-radius: 8px; padding: 0 10px 0 30px; font-size: .78rem; color: ${TEXT}; background: ${PAGE_BG}; outline: none; }
        .cw-search input:focus { border-color: #fdba74; }
        .cw-list { overflow-y: auto; padding: 6px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #fdba74 transparent; }
        .cw-list::-webkit-scrollbar { width: 6px; }
        .cw-list::-webkit-scrollbar-track { background: transparent; }
        .cw-list::-webkit-scrollbar-thumb { background: #fdba74; border-radius: 6px; }
        .cw-list::-webkit-scrollbar-thumb:hover { background: #ff7a00; }
        .cw-list::-webkit-scrollbar-button { display: none; height: 0; }
        .cw-co { width: 100%; display: flex; align-items: center; gap: 10px; padding: 7px 9px; border: none; background: none; border-radius: 9px; cursor: pointer; text-align: left; }
        .cw-co:hover { background: ${PAGE_BG}; }
        .cw-co.is-on { background: #fff7ed; box-shadow: inset 3px 0 0 #ff7a00; }
        .cw-co-name { flex: 1; min-width: 0; font-size: .8rem; color: ${TEXT}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cw-co.is-on .cw-co-name { font-weight: 700; color: #c2410c; }
        .cw-co-n { font-size: .7rem; font-weight: 600; color: ${GRAY}; }
        .cw-co.is-locked { opacity: .45; cursor: not-allowed; }
        .cw-co.is-locked:hover { background: none; }
        .cw-av { width: 28px; height: 28px; flex: 0 0 28px; border-radius: 8px; display: grid; place-items: center; font-size: .62rem; font-weight: 800; color: #c2410c; background: #ffedd5; }
        .cw-av-lg { width: 48px; height: 48px; flex-basis: 48px; border-radius: 13px; font-size: .95rem; color: #fff; background: linear-gradient(135deg, #ff6a00, #ff9a3c); box-shadow: 0 6px 16px rgba(255,122,0,.25); }
        .cw-main { flex: 1; min-width: 0; scroll-margin-top: 4px; }
        .cw-hero { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
        .cw-hero-name { font-size: 1.15rem; font-weight: 800; color: ${TEXT}; }
        .cw-hero-sub { font-size: .78rem; color: ${GRAY}; margin-top: 2px; }
        .cw-periods { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
        .cw-pill { border: 1px solid ${BORDER}; background: ${CARD_BG}; color: ${GRAY}; border-radius: 20px; padding: 6px 13px; font-size: .74rem; font-weight: 600; cursor: pointer; display: inline-flex; gap: 7px; align-items: center; }
        .cw-pill span { font-size: .66rem; background: ${PAGE_BG}; border-radius: 10px; padding: 1px 7px; }
        .cw-pill.is-on { border-color: #ff7a00; background: #ff7a00; color: #fff; box-shadow: 0 3px 10px rgba(255,122,0,.25); }
        .cw-pill.is-on span { background: rgba(255,255,255,.25); }
        .cw-pill:disabled { opacity: .45; cursor: not-allowed; }
        .cw-card { background: ${CARD_BG}; border: 1px solid ${BORDER}; border-radius: 12px; overflow: clip; box-shadow: 0 2px 10px rgba(0,0,0,.07); }
        .cw-toolbar { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-bottom: 1px solid ${BORDER}; flex-wrap: wrap; }
        .cw-diffs { display: flex; gap: 6px; }
        .cw-diff { border: 1px solid ${BORDER}; background: ${CARD_BG}; color: var(--c); border-radius: 8px; padding: 4px 11px; font-size: .72rem; font-weight: 700; cursor: pointer; display: inline-flex; gap: 6px; }
        .cw-diff span { color: ${GRAY}; font-weight: 600; }
        .cw-diff.is-on { border-color: var(--c); box-shadow: inset 0 0 0 1px var(--c); }
        .cw-search-sm { flex: 1 1 220px; }
        .cw-search-sm input { height: 30px; font-size: .74rem; }
        .cw-note { font-size: .7rem; font-weight: 700; color: #15803d; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 20px; padding: 3px 10px; }
        .cw-row { display: grid; grid-template-columns: 44px minmax(0,1fr) 84px 92px 150px 128px; align-items: center; padding: 10px 16px; border-bottom: 1px solid ${BORDER}; }
        .cw-row:not(.cw-head):hover { background: ${PAGE_BG}; }
        .cw-row.is-locked { opacity: .45; user-select: none; cursor: not-allowed; }
        .cw-row.is-locked:hover { background: transparent !important; }
        .cw-blur { filter: blur(4px); }
        .cw-prob > .cw-blur { display: block; font-size: .83rem; font-weight: 600; color: ${TEXT}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cw-locked { display: inline-flex; align-items: center; gap: 5px; font-size: .7rem; font-weight: 700; color: ${GRAY}; }
        .cw-trial { display: flex; align-items: center; gap: 8px; font-size: .8rem; color: ${TEXT}; background: rgba(255,122,0,0.06); border: 1px solid rgba(255,122,0,0.2); border-radius: 10px; padding: 8px 14px; margin-bottom: 14px; }
        .cw-head { position: sticky; top: -20px; z-index: 2; box-shadow: 0 1px 0 ${BORDER}; background: ${PAGE_BG}; padding: 8px 16px; font-size: .65rem; font-weight: 700; color: ${GRAY}; text-transform: uppercase; letter-spacing: .05em; }
        .cw-row > div:nth-child(n+3) { text-align: center; }
        .cw-num { font-size: .75rem; color: ${GRAY}; }
        .cw-prob { min-width: 0; padding-right: 8px; }
        .cw-prob a { font-size: .83rem; font-weight: 600; color: ${TEXT}; text-decoration: none; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cw-prob a:hover { color: #ff7a00; }
        .cw-tags { display: flex; gap: 6px; margin-top: 3px; font-size: .62rem; color: ${GRAY}; }
        .cw-tag-ek { color: #c2410c; background: #fff7ed; border-radius: 5px; padding: 0 6px; font-weight: 700; }
        .cw-tag-ok { color: #15803d; font-weight: 700; }
        .cw-lvl { font-size: .68rem; font-weight: 700; padding: 3px 10px; border-radius: 20px; }
        .cw-acc { font-size: .75rem; color: ${GRAY}; }
        .cw-freq { display: flex; align-items: center; gap: 8px; justify-content: center; }
        .cw-bar { width: 70px; height: 6px; border-radius: 4px; background: #ffedd5; overflow: hidden; }
        .cw-bar i { display: block; height: 100%; background: linear-gradient(90deg, #ff9a3c, #ff6a00); border-radius: 4px; }
        .cw-freq b { font-size: .72rem; color: ${TEXT}; width: 34px; text-align: left; }
        .cw-btn { display: inline-flex; align-items: center; gap: 5px; font-size: .68rem; font-weight: 700; padding: 5px 12px; border-radius: 7px; cursor: pointer;
          background: #ff7a00; color: #fff; border: 1.5px solid #ff7a00; white-space: nowrap; text-decoration: none; }
        .cw-btn-ghost { background: ${CARD_BG}; color: #ff7a00; }
        .cw-btn:hover { filter: brightness(.96); color: inherit; }
        .cw-btn:not(.cw-btn-ghost):hover { color: #fff; }
        .cw-btn:disabled { opacity: .5; cursor: not-allowed; }
        .cw-empty { text-align: center; padding: 36px 0; color: ${GRAY}; font-size: .8rem; }
        .cw-pager { display: flex; justify-content: center; align-items: center; gap: 14px; padding: 12px 0; font-size: .76rem; color: ${GRAY}; }
        .cw-pager button { border: 1px solid ${BORDER}; background: ${CARD_BG}; color: ${TEXT}; border-radius: 8px; padding: 6px 14px; font-size: .76rem; font-weight: 600; cursor: pointer; }
        .cw-pager button:disabled { opacity: .45; cursor: default; }
        .cw-source { font-size: .66rem; color: ${GRAY}; margin-top: 10px; text-align: right; }
      `}</style>
    </div>
  )
}

export default CompanyWise
