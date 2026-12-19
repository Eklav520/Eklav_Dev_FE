import { useEffect, useMemo, useRef, useState } from 'react'
import CompanyLogo, { companyKey } from '@/components/CompanyLogo'
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi'
import { LockFill } from 'react-bootstrap-icons'
import CompanyGuideModal, { type Reading } from './CompanyGuideModal'

/**
 * Interview Experience page, "Interview Guides" tab: a card per company; a card opens Eklav's guide in a modal.
 * Companies come from /public/interview-experiences.json (scripts/build-interview-experiences.cjs), which also
 * has titles and links of articles on other sites, offered in the guide as "More reading".
 */

type Company = { s: string; n: string; a: [title: string, url: string, kinds: string, year: number][] }

const CARD_BG = 'var(--dash-card-bg, #ffffff)'
const BORDER = 'var(--dash-border, #e2e8f0)'
const TEXT = 'var(--dash-text, #0f172a)'
const GRAY = 'var(--dash-gray, #64748b)'

type Props = {
  /** Open company (its slug in the JSON); empty = none. */
  slug: string
  onOpen: (slug: string) => void
  onClose: () => void
  /** Company name typed in the page's search box (filters the grid). */
  companySearch: string
  /** Open the "Company Wise" coding list for this company (by name). */
  onPractice?: (companyName: string) => void
  /** Not enrolled yet: only the first FREE_COMPANIES are open. */
  isPending?: boolean
  /** Not enrolled in Code Challenge: only its free companies can be practised. */
  codingPending?: boolean
}

/** Same count as Company Wise, and as companyInterviewGuideRoutes.js on the server. */
const FREE_COMPANIES = 2
/** Cards per page of the grid */
const PAGE_SIZE = 30

/** The files also hold plain coding-problem articles; only interview write-ups are worth listing. */
const isWriteUp = (title: string) => /interv|experience|campus|intern|placement|recruit|written test|coding round|^how to|prepar/i.test(title)

const InterviewExperiences = ({ slug, onOpen, onClose, companySearch, onPractice, isPending = false, codingPending = false }: Props) => {
  const [companies, setCompanies] = useState<Company[] | null>(null)
  const [error, setError] = useState(false)
  const [codingKeys, setCodingKeys] = useState<Set<string>>(new Set())
  const [freeCodingKeys, setFreeCodingKeys] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/interview-experiences.json')
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Company[]) => setCompanies(d))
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

  useEffect(() => { setPage(1) }, [companySearch])

  const lockedSlugs = useMemo(
    () => new Set(isPending ? (companies ?? []).slice(FREE_COMPANIES).map(c => c.s) : []),
    [companies, isPending],
  )
  // a locked company can't be opened from a link either
  const company = lockedSlugs.has(slug) ? undefined : companies?.find(c => c.s === slug)
  const reading = useMemo<Reading[]>(() => (company?.a ?? []).filter(([t]) => isWriteUp(t)).map(([title, url]) => ({ title, url })), [company])

  const goPage = (n: number) => { setPage(n); topRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }) }

  const shownCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase()
    return (companies ?? []).filter(c => !q || c.n.toLowerCase().includes(q))
  }, [companies, companySearch])

  if (error) return <div className="text-center" style={{ padding: '70px 0', color: GRAY, fontSize: '0.85rem' }}>Interview guides are not available right now. Please try again later.</div>

  const practiceKeys = codingPending ? freeCodingKeys : codingKeys
  const canPractice = !!company && !!onPractice && (practiceKeys.has(companyKey(company.n)) || practiceKeys.has(companyKey(company.s)))

  const pages = Math.max(1, Math.ceil(shownCompanies.length / PAGE_SIZE))
  const from = (page - 1) * PAGE_SIZE

  return (
    <div className="ie-wrap" ref={topRef}>
      {companies === null ? (
        <div className="ie-empty">Loading companies…</div>
      ) : (
        <>
          {isPending && (
            <div className="ie-trial">
              <LockFill size={12} color="#ff7a00" />
              <span><strong style={{ color: '#ff7a00' }}>Trial:</strong> {FREE_COMPANIES} company guides are free. Enroll to unlock all {companies.length.toLocaleString()} companies.</span>
            </div>
          )}
          {shownCompanies.length === 0 ? <div className="ie-empty">No companies found.</div> : (
            <div className="ie-grid">
              {shownCompanies.slice(from, from + PAGE_SIZE).map(c => {
                const off = lockedSlugs.has(c.s)
                return (
                  <button type="button" key={c.s} className={`ie-tile${off ? ' is-locked' : ''}`} onClick={() => onOpen(c.s)}
                    disabled={off} title={off ? 'Enroll to unlock all companies' : undefined}>
                    {off && <span className="ie-tile-lock"><LockFill size={10} /></span>}
                    <span className="ie-tile-frame"><CompanyLogo name={c.n} className="ie-tile-logo" /></span>
                    <span className="ie-tile-name">{c.n}</span>
                    <span className="ie-tile-n">Interview Guide <FiChevronRight size={11} /></span>
                  </button>
                )
              })}
            </div>
          )}
          {pages > 1 && (
            <nav className="ie-pager" aria-label="Company pages">
              <span>Showing <b>{from + 1}–{Math.min(from + PAGE_SIZE, shownCompanies.length)}</b> of <b>{shownCompanies.length}</b> companies</span>
              <div>
                <button type="button" disabled={page === 1} onClick={() => goPage(page - 1)}><FiChevronLeft /> Previous</button>
                <span>Page {page} of {pages}</span>
                <button type="button" disabled={page === pages} onClick={() => goPage(page + 1)}>Next <FiChevronRight /></button>
              </div>
            </nav>
          )}
        </>
      )}

      {company && (
        <CompanyGuideModal company={company} reading={reading} onClose={onClose} onPractice={canPractice ? () => onPractice!(company.n) : undefined} />
      )}

      <style>{`
        .ie-wrap { scroll-margin-top: 80px; }
        /* company cards: same look as the Mock Interview Papers tab */
        .ie-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
        .ie-tile { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; margin: 0; padding: 18px; text-align: center; cursor: pointer;
          background: ${CARD_BG}; border: 1px solid ${BORDER}; border-radius: 14px; transition: border-color .15s, box-shadow .15s; }
        .ie-tile:hover:not(:disabled) { border-color: #fdba74; box-shadow: 0 8px 22px rgba(15,23,42,.08); }
        .ie-tile:focus-visible { outline: 2px solid #ff7a00; outline-offset: 2px; }
        .ie-tile.is-locked { cursor: not-allowed; }
        .ie-tile.is-locked > :not(.ie-tile-lock) { opacity: .55; }
        .ie-tile-lock { position: absolute; top: 10px; right: 10px; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; background: rgba(15,23,42,.06); color: #94a3b8; }
        .ie-tile-frame { width: 108px; height: 108px; border-radius: 20px; padding: 6px; border: 2px solid #ff7a00; box-shadow: 0 8px 22px rgba(255,122,0,.22);
          background: linear-gradient(150deg, rgba(255,122,0,.14), rgba(255,122,0,.02)); }
        .ie-tile-logo { width: 100%; height: 100%; border-radius: 14px; display: grid; place-items: center; font-size: 1.7rem; font-weight: 800; color: #ff7a00; }
        .ie-tile-logo.has-logo { padding: 17px; box-shadow: none !important; }
        .ie-tile-name { font-weight: 700; color: ${TEXT}; font-size: .88rem; line-height: 1.3; }
        .ie-tile-n { display: inline-flex; align-items: center; gap: 4px; background: rgba(255,122,0,.08); color: #ff7a00; font-size: .68rem; font-weight: 700; border-radius: 20px; padding: 3px 10px; }
        .ie-pager { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-top: 18px; font-size: .8rem; color: ${GRAY}; }
        .ie-pager b { color: ${TEXT}; }
        .ie-pager div { display: flex; align-items: center; gap: 12px; }
        .ie-pager button { display: inline-flex; align-items: center; gap: 4px; height: 36px; padding: 0 14px; border: 1px solid ${BORDER}; border-radius: 9px; background: ${CARD_BG}; color: ${TEXT}; font-size: .8rem; font-weight: 600; cursor: pointer; }
        .ie-pager button:hover:not(:disabled) { border-color: #fdba74; color: #ff7a00; }
        .ie-pager button:disabled { opacity: .5; cursor: not-allowed; }
        .ie-trial { display: flex; align-items: center; gap: 8px; font-size: .8rem; color: ${TEXT}; background: rgba(255,122,0,0.06); border: 1px solid rgba(255,122,0,0.2); border-radius: 10px; padding: 8px 14px; margin-bottom: 14px; }
        .ie-empty { text-align: center; padding: 60px 16px; color: ${GRAY}; font-size: .85rem; }
      `}</style>
    </div>
  )
}

export default InterviewExperiences
