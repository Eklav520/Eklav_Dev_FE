import { useEffect, useState } from 'react'
import { Modal, Spinner } from 'react-bootstrap'
import { FiX, FiExternalLink, FiArrowRight, FiCheck } from 'react-icons/fi'
import CompanyLogo from '@/components/CompanyLogo'
import { useAuthContext } from '@/context/useAuthContext'
import { getTenantHostname } from '@/utils/tenantHost'

/* Eklav's interview guide for one company, in a modal. The API writes a guide with AI the first time a
   company is opened and serves it from the DB afterwards, so the first visit waits a few seconds. */

type QType = 'coding' | 'technical' | 'aptitude' | 'hr'
type Guide = {
  known: boolean
  overview: string
  rounds: { name: string; what: string; tip: string }[]
  topics: { area: string; items: string[] }[]
  questions: { type: QType; question: string; answer: string }[]
  tips: string[]
}
export type Reading = { title: string; url: string }

type Props = {
  company: { s: string; n: string }
  /** Other sites' articles, listed closed at the end. */
  reading: Reading[]
  onPractice?: () => void
  onClose: () => void
}

const TYPE: Record<QType, string> = { coding: 'Coding', technical: 'Technical', aptitude: 'Aptitude', hr: 'HR' }
const POLL_MS = 2500
const MAX_POLLS = 60

const CARD_BG = 'var(--dash-card-bg, #ffffff)'
const SOFT_BG = 'var(--dash-page-bg, #f8fafc)'
const BORDER = 'var(--dash-border, #e2e8f0)'
const TEXT = 'var(--dash-text, #0f172a)'
const GRAY = 'var(--dash-gray, #64748b)'

const CompanyGuideModal = ({ company, reading, onPractice, onClose }: Props) => {
  const { user } = useAuthContext()
  const token = user?.token
  const [guide, setGuide] = useState<Guide | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [type, setType] = useState<QType | 'all'>('all')

  useEffect(() => {
    if (!token) {
      setError('Your session has expired. Please sign in again.')
      return
    }
    let live = true
    let timer: ReturnType<typeof setTimeout>
    let polls = 0
    setGuide(null); setError(''); setType('all')
    const load = async () => {
      try {
        const r = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/company-guides/${encodeURIComponent(company.s)}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-tenant-domain': getTenantHostname(),
          },
          cache: 'no-store',
        })
        const j = await r.json().catch(() => ({}))
        if (!live) return
        if (r.status === 401 || r.status === 403) setError(j.message || 'Please sign in again or enroll to unlock this guide.')
        else if (j.status === 'ok' && j.guide) setGuide(j.guide)
        else if (j.status === 'working' && ++polls < MAX_POLLS) timer = setTimeout(load, POLL_MS)
        else setError(j.message || (!r.ok ? `Could not load the guide (HTTP ${r.status}).` : 'The guide is not available right now. Please try again in a minute.'))
      } catch {
        if (live) setError('Could not load the guide. Check your connection and try again.')
      }
    }
    load()
    return () => { live = false; clearTimeout(timer) }
  }, [company.s, token, attempt])

  const questions = guide?.questions.filter(q => type === 'all' || q.type === type) ?? []

  return (
    <Modal show onHide={onClose} centered scrollable dialogClassName="cg-dialog" contentClassName="cg" aria-labelledby="cg-title">
      <div className="cg-head">
        <CompanyLogo name={company.n} className="cg-logo" />
        <div className="cg-head-txt">
          <h2 id="cg-title">{company.n} Interview Guide</h2>
          <p>Rounds, topics and practice questions</p>
        </div>
        <button type="button" className="cg-x" onClick={onClose} aria-label="Close"><FiX size={18} /></button>
      </div>

      <Modal.Body className="cg-body">
        {error ? (
          <div className="cg-state">
            <p>{error}</p>
            <button type="button" className="cg-btn" onClick={() => setAttempt(a => a + 1)}>Try again</button>
          </div>
        ) : !guide ? (
          <div className="cg-state" aria-live="polite">
            <Spinner animation="border" style={{ color: '#ff7a00' }} />
            <p>Preparing the {company.n} guide…</p>
          </div>
        ) : (
          <>
            <p className="cg-over">{guide.overview}</p>
            {!guide.known && <p className="cg-note">We don’t have details of {company.n}’s own process, so this guide covers what companies like it usually ask.</p>}

            <h3>Interview rounds</h3>
            <ol className="cg-rounds">
              {guide.rounds.map((r, i) => (
                <li key={i}>
                  <span className="cg-n">{i + 1}</span>
                  <div><b>{r.name}</b><p>{r.what}</p><p className="cg-tip"><strong>Prepare:</strong> {r.tip}</p></div>
                </li>
              ))}
            </ol>

            <h3>Topics to prepare</h3>
            <div className="cg-topics">
              {guide.topics.map((t, i) => (
                <div key={i}><b>{t.area}</b><ul>{t.items.map((x, k) => <li key={k}>{x}</li>)}</ul></div>
              ))}
            </div>

            <div className="cg-qhead">
              <h3>Practice questions</h3>
              <div className="cg-types">
                {(['all', ...(Object.keys(TYPE) as QType[]).filter(k => guide.questions.some(q => q.type === k))] as const).map(k => (
                  <button key={k} type="button" aria-pressed={type === k} className={type === k ? 'is-on' : ''} onClick={() => setType(k)}>{k === 'all' ? 'All' : TYPE[k]}</button>
                ))}
              </div>
            </div>
            <div className="cg-qs">
              {questions.map(q => (
                <details key={q.question}>
                  <summary><span className="cg-qt">{TYPE[q.type]}</span><span className="cg-q">{q.question}</span><span className="cg-show" /></summary>
                  <p>{q.answer}</p>
                </details>
              ))}
            </div>

            <h3>Tips</h3>
            <ul className="cg-tips">{guide.tips.map((t, i) => <li key={i}><FiCheck size={15} /> <span>{t}</span></li>)}</ul>

            <p className="cg-foot">Prepared by Eklav with AI as a study guide. It is not a candidate’s own account, and the real process can differ by role, college and year.</p>

            {reading.length > 0 && (
              <details className="cg-more">
                <summary>More reading ({reading.length})</summary>
                <p>Articles on GeeksforGeeks. They open in a new tab.</p>
                <ul>{reading.map(a => <li key={a.url}><a href={a.url} target="_blank" rel="noopener noreferrer">{a.title} <FiExternalLink size={12} /></a></li>)}</ul>
              </details>
            )}
          </>
        )}
      </Modal.Body>

      {onPractice && (
        <div className="cg-actions">
          <button type="button" className="cg-btn" onClick={onPractice}>Practice {company.n} coding questions <FiArrowRight size={15} /></button>
        </div>
      )}

      <style>{`
        .modal-backdrop.show { backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); background-color: rgba(15, 23, 42, .48); }
        .cg-dialog.modal-dialog { width: 100vw; max-width: none; height: 100vh; height: 100dvh; margin: 0; }
        .cg-dialog.modal-dialog-scrollable .modal-content { height: 100vh; height: 100dvh; max-height: 100vh; max-height: 100dvh; }
        .cg { background: ${CARD_BG}; color: ${TEXT}; border: 0; border-radius: 0; overflow: hidden; }
        .cg-head { display: flex; align-items: center; gap: 14px; padding: 16px 20px; border-bottom: 1px solid ${BORDER}; flex-shrink: 0; }
        .cg-logo { width: 46px; height: 46px; flex: 0 0 46px; border-radius: 12px; display: grid; place-items: center; font-weight: 800; color: #c2410c; background: #ffedd5; }
        .cg-logo.has-logo { padding: 6px; }
        .cg-head-txt { flex: 1; min-width: 0; }
        .cg h2 { margin: 0; font-size: 1.15rem; font-weight: 800; color: ${TEXT}; }
        .cg-head p { margin: 2px 0 0; font-size: .8rem; color: ${GRAY}; }
        .cg-x { display: grid; place-items: center; width: 36px; height: 36px; padding: 0; border: 1px solid ${BORDER}; border-radius: 10px; background: none; color: ${GRAY}; cursor: pointer; }
        .cg-x:hover { color: ${TEXT}; background: ${SOFT_BG}; }
        .cg .cg-body {
          flex: 1 1 auto;
          min-height: 0;
          padding: 24px clamp(20px, 4vw, 56px);
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-width: thin;
          scrollbar-color: rgba(100, 116, 139, .5) transparent;
        }
        .cg .cg-body::-webkit-scrollbar { width: 10px; }
        .cg .cg-body::-webkit-scrollbar-track { background: transparent; }
        .cg .cg-body::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, .4); border: 3px solid transparent; border-radius: 999px; background-clip: padding-box; }
        .cg .cg-body::-webkit-scrollbar-thumb:hover { background-color: rgba(100, 116, 139, .7); }
        .cg h3 { margin: 26px 0 12px; font-size: 1rem; font-weight: 800; color: ${TEXT}; }
        .cg-body p { margin: 0; font-size: .88rem; line-height: 1.6; color: ${TEXT}; }
        .cg-body .cg-note { margin-top: 12px; padding: 10px 14px; border-radius: 10px; background: rgba(255,122,0,.08); }
        .cg-rounds { list-style: none; margin: 0; padding: 0; }
        .cg-rounds > li { position: relative; display: flex; gap: 14px; padding-bottom: 16px; }
        .cg-rounds > li:last-child { padding-bottom: 0; }
        .cg-rounds > li:not(:last-child)::before { content: ''; position: absolute; left: 13px; top: 32px; bottom: 4px; width: 2px; background: ${BORDER}; }
        .cg-n { flex: 0 0 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #ff7a00; color: #fff; font-size: .8rem; font-weight: 800; }
        .cg-rounds b { display: block; padding-top: 3px; font-size: .9rem; }
        .cg-rounds p { margin-top: 3px; }
        .cg-body .cg-tip { color: ${GRAY}; }
        .cg-topics { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 18px 24px; }
        .cg-topics b { font-size: .86rem; }
        .cg-topics ul { margin: 6px 0 0; padding-left: 18px; font-size: .84rem; line-height: 1.7; color: ${GRAY}; }
        .cg-qhead { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin: 26px 0 12px; }
        .cg .cg-qhead h3 { margin: 0; }
        .cg-types { display: flex; flex-wrap: wrap; gap: 6px; }
        .cg-types button { height: 30px; margin: 0; padding: 0 12px; border: 1px solid ${BORDER}; border-radius: 999px; background: none; color: ${GRAY}; font-size: .78rem; font-weight: 600; cursor: pointer; }
        .cg-types button.is-on { border-color: #ff7a00; background: rgba(255,122,0,.1); color: #c2410c; }
        .cg-qs { border: 1px solid ${BORDER}; border-radius: 12px; overflow: hidden; }
        .cg-qs details + details { border-top: 1px solid ${BORDER}; }
        .cg-qs summary { display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px; cursor: pointer; list-style: none; font-size: .87rem; line-height: 1.5; }
        .cg-qs summary::-webkit-details-marker { display: none; }
        .cg-qs summary:hover { background: ${SOFT_BG}; }
        .cg-qt { flex: 0 0 72px; color: #c2410c; font-size: .78rem; font-weight: 700; line-height: 1.65; }
        .cg-q { flex: 1; font-weight: 600; }
        .cg-show { flex-shrink: 0; color: ${GRAY}; font-size: .78rem; font-weight: 600; line-height: 1.65; }
        .cg-show::after { content: 'Show answer'; }
        details[open] > summary .cg-show::after { content: 'Hide'; }
        .cg-qs details > p { padding: 0 14px 14px 98px; white-space: pre-line; color: ${GRAY}; }
        .cg-tips { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; font-size: .87rem; line-height: 1.5; }
        .cg-tips li { display: flex; gap: 10px; }
        .cg-tips svg { flex-shrink: 0; margin-top: 3px; color: #16a34a; }
        .cg-body .cg-foot { margin-top: 24px; padding-top: 14px; border-top: 1px solid ${BORDER}; font-size: .78rem; color: ${GRAY}; }
        .cg-more { margin-top: 12px; font-size: .82rem; }
        .cg-more summary { cursor: pointer; font-weight: 600; color: ${GRAY}; }
        .cg-more p { margin: 8px 0; font-size: .78rem; color: ${GRAY}; }
        .cg-more ul { margin: 0; padding-left: 18px; line-height: 1.9; }
        .cg-more a { color: #c2410c; }
        .cg-state { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; min-height: 260px; text-align: center; }
        .cg-actions { display: flex; justify-content: flex-end; padding: 14px 20px; border-top: 1px solid ${BORDER}; flex-shrink: 0; }
        .cg-btn { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; margin: 0; padding: 8px 18px; border: 0; border-radius: 10px; background: #ff7a00; color: #fff; font-size: .86rem; font-weight: 700; cursor: pointer; }
        .cg-btn:hover { background: #ea6f00; }
        .cg button:focus-visible, .cg summary:focus-visible { outline: 2px solid #ff7a00; outline-offset: 2px; }
        @media (max-width: 600px) {
          .cg .cg-head { padding: 14px 16px; }
          .cg .cg-body { padding: 18px 16px; }
          .cg-actions { padding: 12px 16px; }
          .cg-actions .cg-btn { width: 100%; justify-content: center; }
          .cg-qs summary { flex-wrap: wrap; }
          .cg-q { flex: 1 1 100%; order: 3; }
          .cg-show { margin-left: auto; }
          .cg-qs details > p { padding-left: 14px; }
        }
      `}</style>
    </Modal>
  )
}

export default CompanyGuideModal
