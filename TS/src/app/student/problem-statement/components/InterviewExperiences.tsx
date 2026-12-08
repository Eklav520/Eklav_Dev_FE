import { useEffect, useMemo, useRef, useState } from 'react'
import CompanyLogo, { companyKey } from '@/components/CompanyLogo'
import { FiBriefcase, FiCode, FiBookOpen, FiExternalLink } from 'react-icons/fi'
import { LockFill } from 'react-bootstrap-icons'

/**
 * "Interview Experiences" tab: per company, links to interview-experience write-ups by candidates
 * (rounds, questions asked). Static JSON in /public/interview-experiences.json, built by
 * scripts/build-interview-experiences.cjs from github.com/realabbas/big-companies-interview-questions.
 * Only titles + links are stored; the articles themselves live on GeeksforGeeks.
 */

type Article = [string, string, string, number]          // title, url, kinds ("on-campus,internship"), year (0 = unknown)
type Company = { s: string; n: string; tag?: string; a: Article[] }
type Kind = 'all' | 'on-campus' | 'off-campus' | 'internship' | 'experienced' | 'fresher'

const KINDS: { key: Kind; label: string; color: string; bg: string }[] = [
  { key: 'all', label: 'All', color: '#ff7a00', bg: '#fff7ed' },
  { key: 'on-campus', label: 'On-Campus', color: '#2563eb', bg: '#eff6ff' },
  { key: 'off-campus', label: 'Off-Campus', color: '#7c3aed', bg: '#f5f3ff' },
  { key: 'internship', label: 'Internship', color: '#0d9488', bg: '#f0fdfa' },
  { key: 'experienced', label: 'Experienced', color: '#c2410c', bg: '#fff7ed' },
  { key: 'fresher', label: 'Fresher', color: '#15803d', bg: '#f0fdf4' },
]
const KIND_OF = Object.fromEntries(KINDS.map(k => [k.key, k]))

type Section = 'experience' | 'problem' | 'guide'
const SECTIONS: { key: Section; label: string; Icon: typeof FiBriefcase; color: string; bg: string }[] = [
  { key: 'experience', label: 'Interview experiences', Icon: FiBriefcase, color: '#c2410c', bg: '#fff7ed' },
  { key: 'problem', label: 'Coding problems asked', Icon: FiCode, color: '#2563eb', bg: '#eff6ff' },
  { key: 'guide', label: 'Preparation guides', Icon: FiBookOpen, color: '#0d9488', bg: '#f0fdfa' },
]

/** What kind of write-up a title is. */
const sectionOf = (title: string): Section =>
  /^how to|prepar|frequently asked|\btips\b|guide|roadmap|\bcrack/i.test(title) ? 'guide'
    : /interv|experience|campus|intern|\bfte\b|full[\s-]?time|placement|hiring|recruit|written test|aptitude|coding round/i.test(title) ? 'experience'
    : 'problem'

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The part of a title that tells write-ups apart: "Amazon Interview Experience for SDE-1 (0–2 yrs)" → "SDE-1 · 0–2 yrs". */
function headline(title: string, company: string): string {
  let t = title
  const words = company.split(/\s+/).filter(w => w.length > 1)
  for (const w of [company, ...words]) t = t.replace(new RegExp(`\\b${esc(w)}\\b`, 'gi'), ' ')
  t = t
    .replace(/\b(i?interview|interviews)\s+(experiences?|questions?)\b/gi, ' ')
    .replace(/\b(i?interview|experiences?)\b/gi, ' ')
    .replace(/\bset\s*[-–]?\s*\d+\b/gi, ' ')
    .replace(/\b(india|corp|corporation|limited|ltd|inc|labs?)\b/gi, ' ')
    .replace(/\s*-\s*(20\d\d)\b/g, ' · $1')
    .replace(/[()[\]]/g, ' | ')
    .replace(/\s*[|:–—-]\s*(?=[|:–—-]|$)/g, ' ')
    .replace(/\s*\|\s*/g, ' · ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s·,:–—-]*(?:(?:for|of|at|in)\b)?\s*/i, '')
    .replace(/(\s*·\s*)+/g, ' · ')
    .replace(/^[\s·,:–—-]+|[\s·,:–—-]+$/g, '')
    .trim()
  if (!t || t.length < 2) return 'Interview experience'
  return t[0].toUpperCase() + t.slice(1)
}

const PAGE_BG = 'var(--dash-page-bg, #f8fafc)'
const CARD_BG = 'var(--dash-card-bg, #ffffff)'
const BORDER = 'var(--dash-border, #e2e8f0)'
const TEXT = 'var(--dash-text, #0f172a)'
const GRAY = 'var(--dash-gray, #64748b)'


type Props = {
  /** Open the "Company Wise" coding list for this company (by name). */
  onPractice?: (companyName: string) => void
  /** Not enrolled yet: only the first FREE_LIMIT write-ups of each company are open. */
  isPending?: boolean
}

const FREE_LIMIT = 5
/** Not enrolled yet: only the first few companies in the list can be opened (same count as Company Wise). */
const FREE_COMPANIES = 2

const InterviewExperiences = ({ onPractice, isPending = false }: Props) => {
  const [companies, setCompanies] = useState<Company[] | null>(null)
  const [error, setError] = useState(false)
  const [codingKeys, setCodingKeys] = useState<Set<string>>(new Set())
  const [freeCodingKeys, setFreeCodingKeys] = useState<Set<string>>(new Set())
  const [slug, setSlug] = useState('')
  const [companySearch, setCompanySearch] = useState('')
  const [kind, setKind] = useState<Kind>('all')
  const [search, setSearch] = useState('')
  const mainRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/interview-experiences.json')
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Company[]) => { setCompanies(d); setSlug(s => s || d[0]?.s || '') })
      .catch(() => setError(true))
    // which companies also have a coding-question list (for the "Practice" button)
    fetch('/company-questions/index.json')
      .then(r => (r.ok ? r.json() : []))
      .then((list: { s: string; n: string }[]) => {
        const keys = (l: { s: string; n: string }[]) => new Set(l.flatMap(c => [companyKey(c.n), companyKey(c.s)]))
        setCodingKeys(keys(list))
        setFreeCodingKeys(keys(list.slice(0, FREE_COMPANIES)))
      })
      .catch(() => {})
  }, [])

  useEffect(() => { setKind('all'); setSearch('') }, [slug])

  const company = companies?.find(c => c.s === slug)
  const lockedSlugs = useMemo(
    () => new Set(isPending ? (companies ?? []).slice(FREE_COMPANIES).map(c => c.s) : []),
    [companies, isPending],
  )

  const pick = (s: string) => {
    if (lockedSlugs.has(s)) return
    setSlug(s)
    const el = mainRef.current
    if (el && el.getBoundingClientRect().top < 64) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const shownCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase()
    return (companies ?? []).filter(c => !q || c.n.toLowerCase().includes(q))
  }, [companies, companySearch])

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: company?.a.length ?? 0 }
    company?.a.forEach(([, , kinds]) => kinds.split(',').filter(Boolean).forEach(k => { c[k] = (c[k] || 0) + 1 }))
    return c
  }, [company])

  const articles = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (company?.a ?? []).filter(([title, , kinds]) =>
      (kind === 'all' || kinds.split(',').includes(kind)) && (!q || title.toLowerCase().includes(q)))
  }, [company, kind, search])

  // keep the chosen company visible in its list
  useEffect(() => {
    const box = listRef.current
    const row = box?.querySelector<HTMLElement>('.ie-co.is-on')
    if (row && box && (row.offsetTop < box.scrollTop || row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)) {
      box.scrollTo({ top: row.offsetTop - box.clientHeight / 2, behavior: 'smooth' })
    }
  }, [slug, companies])

  if (error) {
    return <div style={{ textAlign: 'center', padding: '70px 0', color: GRAY, fontSize: '0.85rem' }}>Interview experiences are not available right now. Please try again later.</div>
  }

  const practiceKeys = isPending ? freeCodingKeys : codingKeys
  const canPractice = !!company && !!onPractice && (practiceKeys.has(companyKey(company.n)) || practiceKeys.has(companyKey(company.s)))

  return (
    <div className="ie-wrap">
      {/* ── LEFT: companies ── */}
      <aside className="ie-side">
        <div className="ie-side-head">
          <div className="ie-title">Companies <span>({(companies?.length ?? 0).toLocaleString()})</span></div>
          <div className="ie-search">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input placeholder="Search company…" value={companySearch} onChange={e => setCompanySearch(e.target.value)} />
          </div>
        </div>
        <div className="ie-list" ref={listRef}>
          {companies === null && <div className="ie-empty">Loading companies…</div>}
          {companies !== null && shownCompanies.length === 0 && <div className="ie-empty">No company found</div>}
          {shownCompanies.map(c => {
            const off = lockedSlugs.has(c.s)
            return (
              <button key={c.s} className={`ie-co${c.s === slug ? ' is-on' : ''}${off ? ' is-locked' : ''}`} onClick={() => pick(c.s)}
                disabled={off} title={off ? 'Enroll to unlock all companies' : undefined}>
                <CompanyLogo name={c.n} className="ie-av" />
                <span className="ie-co-name">{c.n}</span>
                <span className="ie-co-n">{off ? <LockFill size={10} /> : c.a.length || '↗'}</span>
              </button>
            )
          })}
        </div>
      </aside>

      {/* ── RIGHT: the company's interview write-ups ── */}
      <div className="ie-main" ref={mainRef}>
        {company && (
          <>
            <div className="ie-hero">
              <CompanyLogo name={company.n} className="ie-av ie-av-lg" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ie-hero-name">{company.n} interview experiences</div>
                <div className="ie-hero-sub">
                  {company.a.length
                    ? <>{company.a.length} write-ups by candidates: the rounds they faced and the questions they were asked</>
                    : <>Read candidates' write-ups on GeeksforGeeks</>}
                </div>
              </div>
              <div className="ie-hero-acts">
                {canPractice && (
                  <button className="ie-btn" onClick={() => onPractice!(company.n)}>Practice {company.n} coding questions →</button>
                )}
                {company.tag && !isPending && (
                  <a className="ie-btn ie-btn-ghost" href={company.tag} target="_blank" rel="noopener noreferrer">All on GeeksforGeeks ↗</a>
                )}
              </div>
            </div>

            {isPending && company.a.length > 0 && (
              <div className="ie-trial">
                <LockFill size={12} color="#ff7a00" />
                <span><strong style={{ color: '#ff7a00' }}>Trial:</strong> {FREE_COMPANIES} companies and the first {FREE_LIMIT} write-ups of each are free. Enroll to unlock all {(companies?.length ?? 0).toLocaleString()} companies.</span>
              </div>
            )}

            {company.a.length > 0 && (
              <div className="ie-bar">
                <div className="ie-kinds">
                  {KINDS.filter(k => k.key === 'all' || counts[k.key]).map(k => (
                    <button key={k.key} className={`ie-kind${kind === k.key ? ' is-on' : ''}`} style={{ ['--c' as string]: k.color, ['--b' as string]: k.bg }} onClick={() => setKind(k.key)}>
                      {k.label} <span>{counts[k.key] || 0}</span>
                    </button>
                  ))}
                </div>
                <div className="ie-search ie-search-sm">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                  <input placeholder="Search, e.g. SDE, 2019, NQT…" value={search} onChange={e => setSearch(e.target.value)} />
                </div>
              </div>
            )}

            {company.a.length === 0 ? (
              <div className="ie-card ie-empty">No write-ups saved for {company.n} here. Use “All on GeeksforGeeks” above to read them.</div>
            ) : articles.length === 0 ? (
              <div className="ie-card ie-empty">No write-ups match these filters</div>
            ) : (
              <div className="ie-docs">
                {(() => { let shown = 0; return SECTIONS.map(sec => {
                  const rows = articles.filter(([title]) => sectionOf(title) === sec.key)
                  if (!rows.length) return null
                  return (
                    <div key={sec.key} className="ie-sec">
                      <div className="ie-sec-head">
                        <sec.Icon style={{ color: sec.color }} /> {sec.label} <span>{rows.length}</span>
                      </div>
                      {rows.map(([title, url, kinds, year]) => {
                        let host = 'link'
                        try { host = new URL(url).hostname.replace(/^www\./, '') } catch { /* keep "link" */ }
                        const kindList = kinds.split(',').filter(Boolean)
                        if (isPending && shown++ >= FREE_LIMIT) return (
                          <div key={url} className="ie-row is-locked" title="Enroll to unlock this write-up">
                            <span className="ie-ico" style={{ color: sec.color, background: sec.bg }}><LockFill /></span>
                            <span className="ie-row-main">
                              <span className="ie-row-title ie-blur">{sec.key === 'experience' ? headline(title, company.n) : title}</span>
                              <span className="ie-row-meta ie-blur">
                                {kindList.map(k => <span key={k} className="ie-tag">{KIND_OF[k]?.label ?? k}</span>)}
                                {year > 0 && <span className="ie-tag">{year}</span>}
                              </span>
                            </span>
                            <span className="ie-open"><LockFill size={10} /> Locked</span>
                          </div>
                        )
                        return (
                          <a key={url} className="ie-row" href={url} target="_blank" rel="noopener noreferrer" title={title}>
                            <span className="ie-ico" style={{ color: sec.color, background: sec.bg }}><sec.Icon /></span>
                            <span className="ie-row-main">
                              <span className="ie-row-title">{sec.key === 'experience' ? headline(title, company.n) : title}</span>
                              <span className="ie-row-meta">
                                {kindList.map(k => (
                                  <span key={k} className="ie-tag" style={{ color: KIND_OF[k]?.color }}><i style={{ background: KIND_OF[k]?.color }} />{KIND_OF[k]?.label ?? k}</span>
                                ))}
                                {year > 0 && <span className="ie-tag">{year}</span>}
                                <span className="ie-host">{host}</span>
                              </span>
                            </span>
                            <span className="ie-open">Read <FiExternalLink /></span>
                          </a>
                        )
                      })}
                    </div>
                  )
                }) })()}
              </div>
            )}
          </>
        )}
        <div className="ie-source">Links to interview write-ups on GeeksforGeeks, mostly posted 2017–2021; a few may have moved. List from github.com/realabbas/big-companies-interview-questions.</div>
      </div>

      <style>{`
        .ie-wrap { display: flex; gap: 18px; align-items: flex-start; background: ${PAGE_BG}; border-radius: 16px; padding: 20px; margin: 0 -8px; }
        /* sticky offsets: the layout <main> scroller has 20px padding, so -4px leaves a 16px gap under the top bar */
        .ie-side { width: 270px; flex-shrink: 0; background: ${CARD_BG}; border: 1px solid ${BORDER}; border-radius: 14px; box-shadow: 0 2px 10px rgba(0,0,0,.07);
          position: sticky; top: -4px; display: flex; flex-direction: column; max-height: calc(100vh - 64px - 32px); overflow: hidden; }
        .ie-side-head { padding: 14px 16px 12px; border-bottom: 1px solid ${BORDER}; }
        .ie-title { font-size: .88rem; font-weight: 700; color: ${TEXT}; margin-bottom: 10px; }
        .ie-title span { color: ${GRAY}; font-weight: 500; font-size: .8rem; }
        .ie-search { position: relative; display: flex; align-items: center; }
        .ie-search svg { position: absolute; left: 10px; color: ${GRAY}; }
        .ie-search input { width: 100%; height: 34px; border: 1px solid ${BORDER}; border-radius: 8px; padding: 0 10px 0 30px; font-size: .78rem; color: ${TEXT}; background: ${PAGE_BG}; outline: none; }
        .ie-search input:focus { border-color: #fdba74; }
        .ie-list { overflow-y: auto; padding: 6px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #fdba74 transparent; }
        .ie-list::-webkit-scrollbar { width: 6px; }
        .ie-list::-webkit-scrollbar-thumb { background: #fdba74; border-radius: 6px; }
        .ie-list::-webkit-scrollbar-button { display: none; height: 0; }
        .ie-co { width: 100%; display: flex; align-items: center; gap: 10px; padding: 7px 9px; border: none; background: none; border-radius: 9px; cursor: pointer; text-align: left; }
        .ie-co:hover { background: ${PAGE_BG}; }
        .ie-co.is-on { background: #fff7ed; box-shadow: inset 3px 0 0 #ff7a00; }
        .ie-co-name { flex: 1; min-width: 0; font-size: .8rem; color: ${TEXT}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ie-co.is-on .ie-co-name { font-weight: 700; color: #c2410c; }
        .ie-co-n { font-size: .7rem; font-weight: 600; color: ${GRAY}; }
        .ie-co.is-locked { opacity: .45; cursor: not-allowed; }
        .ie-co.is-locked:hover { background: none; }
        .ie-av { width: 28px; height: 28px; flex: 0 0 28px; border-radius: 8px; display: grid; place-items: center; font-size: .62rem; font-weight: 800; color: #c2410c; background: #ffedd5; }
        .ie-av-lg { width: 48px; height: 48px; flex-basis: 48px; border-radius: 13px; font-size: .95rem; color: #fff; background: linear-gradient(135deg, #ff6a00, #ff9a3c); box-shadow: 0 6px 16px rgba(255,122,0,.25); }
        .ie-main { flex: 1; min-width: 0; scroll-margin-top: 4px; }
        .ie-hero { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; flex-wrap: wrap; }
        .ie-hero-name { font-size: 1.15rem; font-weight: 800; color: ${TEXT}; }
        .ie-hero-sub { font-size: .78rem; color: ${GRAY}; margin-top: 2px; }
        .ie-hero-acts { display: flex; gap: 8px; flex-wrap: wrap; }
        .ie-btn { display: inline-flex; align-items: center; gap: 6px; font-size: .74rem; font-weight: 700; padding: 8px 14px; border-radius: 9px; cursor: pointer;
          background: #ff7a00; color: #fff; border: 1.5px solid #ff7a00; text-decoration: none; white-space: nowrap; box-shadow: 0 3px 10px rgba(255,122,0,.22); }
        .ie-btn:hover { color: #fff; filter: brightness(.96); }
        .ie-btn-ghost { background: ${CARD_BG}; color: #ff7a00; box-shadow: none; }
        .ie-btn-ghost:hover { color: #c2410c; }
        .ie-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
        .ie-kinds { display: flex; gap: 7px; flex-wrap: wrap; }
        .ie-kind { border: 1px solid ${BORDER}; background: ${CARD_BG}; color: var(--c); border-radius: 20px; padding: 5px 12px; font-size: .73rem; font-weight: 700; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
        .ie-kind span { font-size: .66rem; color: ${GRAY}; background: ${PAGE_BG}; border-radius: 10px; padding: 0 7px; }
        .ie-kind.is-on { background: var(--b); border-color: var(--c); box-shadow: inset 0 0 0 1px var(--c); }
        .ie-search-sm { flex: 1 1 220px; }
        .ie-search-sm input { height: 32px; font-size: .75rem; background: ${CARD_BG}; }
        .ie-docs { display: flex; flex-direction: column; gap: 14px; }
        .ie-sec { background: ${CARD_BG}; border: 1px solid ${BORDER}; border-radius: 12px; overflow: clip; box-shadow: 0 2px 10px rgba(0,0,0,.05); }
        .ie-sec-head { display: flex; align-items: center; gap: 8px; padding: 11px 18px; background: ${PAGE_BG}; border-bottom: 1px solid ${BORDER};
          font-size: .7rem; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: ${TEXT}; }
        .ie-sec-head span { font-size: .66rem; color: ${GRAY}; background: ${CARD_BG}; border: 1px solid ${BORDER}; border-radius: 10px; padding: 0 7px; letter-spacing: 0; }
        .ie-row { display: flex; align-items: center; gap: 14px; padding: 13px 18px; border-bottom: 1px solid ${BORDER}; text-decoration: none; transition: background .12s; }
        .ie-row:last-child { border-bottom: none; }
        .ie-row:hover { background: #fffaf5; }
        .ie-row.is-locked { opacity: .45; user-select: none; cursor: not-allowed; }
        .ie-row.is-locked:hover { background: transparent; }
        .ie-row.is-locked:hover .ie-row-title { color: ${TEXT}; }
        .ie-row.is-locked:hover .ie-open { color: ${GRAY}; background: ${CARD_BG}; border-color: ${BORDER}; }
        .ie-blur { filter: blur(4px); }
        .ie-trial { display: flex; align-items: center; gap: 8px; font-size: .8rem; color: ${TEXT}; background: rgba(255,122,0,0.06); border: 1px solid rgba(255,122,0,0.2); border-radius: 10px; padding: 8px 14px; margin-bottom: 14px; }
        .ie-ico { width: 36px; height: 36px; flex: 0 0 36px; border-radius: 10px; display: grid; place-items: center; font-size: .95rem; }
        .ie-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
        .ie-row-title { font-size: .87rem; font-weight: 650; color: ${TEXT}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ie-row:hover .ie-row-title { color: #c2410c; }
        .ie-row-meta { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: .7rem; color: ${GRAY}; }
        .ie-tag { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; }
        .ie-tag i { width: 6px; height: 6px; border-radius: 50%; display: inline-block; }
        .ie-host { color: #94a3b8; }
        .ie-open { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; font-size: .72rem; font-weight: 700; color: ${GRAY};
          border: 1px solid ${BORDER}; border-radius: 8px; padding: 6px 12px; background: ${CARD_BG}; transition: all .12s; }
        .ie-row:hover .ie-open { color: #fff; background: #ff7a00; border-color: #ff7a00; }
        .ie-card { background: ${CARD_BG}; border: 1px solid ${BORDER}; border-radius: 12px; }
        .ie-empty { text-align: center; padding: 36px 16px; color: ${GRAY}; font-size: .8rem; }
        .ie-source { font-size: .66rem; color: ${GRAY}; margin-top: 12px; text-align: right; }
      `}</style>
    </div>
  )
}

export default InterviewExperiences
