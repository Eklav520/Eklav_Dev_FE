/* Reviewer views of the ideas: the AI Evaluations table (stage tabs) and the pipeline board. */
import { useEffect, useMemo, useState } from 'react'
import { FaEye, FaLightbulb, FaSearch, FaStar, FaSpinner } from 'react-icons/fa'
import { AdminSelect, EmptyState, SearchInput, TableFooter, toOptions } from '@/components/admin-ui'
import { DomainTile, StageBadge, VerdictBadge } from '../StartupParts'
import { type IdeaLight, type Stage, DOMAINS, fmtDate, fmtShort, verdictTone } from '../startupShared'
import './review.css'

export type Bucket = 'pending' | 'ai_evaluated' | 'under_review' | 'approved' | 'changes' | 'rejected' | 'all'

export const BUCKETS: { value: Bucket; label: string; stages: Stage[] | null; color: string }[] = [
  { value: 'all', label: 'All', stages: null, color: '#cbd5e1' },
  { value: 'pending', label: 'Pending', stages: ['submitted'], color: '#a78bfa' },
  { value: 'ai_evaluated', label: 'AI Evaluated', stages: ['ai_evaluated'], color: '#60a5fa' },
  { value: 'under_review', label: 'Under Review', stages: ['under_review'], color: '#fbbf24' },
  { value: 'approved', label: 'Approved', stages: ['build_mvp', 'mentor_review', 'incubation', 'launched'], color: '#4ade80' },
  { value: 'changes', label: 'Needs Changes', stages: ['changes_requested'], color: '#fb923c' },
  { value: 'rejected', label: 'Not Selected', stages: ['rejected'], color: '#f87171' },
]
/** "Today", "Yesterday", "5 days ago", then the date */
const ago = (d?: string | null) => {
  if (!d) return ''
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5)
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 30 ? `${days} days ago` : ''
}
const inBucket = (b: Bucket, s: Stage) => {
  const def = BUCKETS.find(x => x.value === b)
  return !def?.stages || def.stages.includes(s)
}

const scoreTone = (s: number) => (s >= 80 ? 'green' : s >= 70 ? 'amber' : s >= 60 ? 'blue' : 'red')

export const ScoreCell = ({ idea }: { idea: IdeaLight }) => {
  if (idea.aiRunning) return <span className="aui-hint"><FaSpinner className="aui-spin" /> Evaluating…</span>
  if (idea.aiScore == null) return <span className="aui-hint">—</span>
  return (
    <span className={`scr-score-pill t-${idea.aiVerdict ? verdictTone(idea.aiVerdict) : scoreTone(idea.aiScore)}`}>
      <b>{idea.aiScore}</b> / 100
    </span>
  )
}

type Sort = 'latest' | 'score' | 'oldest'

export const EvaluationsTable = ({ rows, role, onOpen, initialBucket = 'all' }: {
  rows: IdeaLight[]
  role: 'college' | 'eklav'
  onOpen: (id: string) => void
  initialBucket?: Bucket
}) => {
  const [bucket, setBucket] = useState<Bucket>(initialBucket)
  const [q, setQ] = useState('')
  const [domain, setDomain] = useState('')
  const [sort, setSort] = useState<Sort>('latest')
  const [onlyRec, setOnlyRec] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const counts = useMemo(() => Object.fromEntries(BUCKETS.map(b => [b.value, rows.filter(r => inBucket(b.value, r.stage)).length])), [rows])
  const domains = useMemo(() => [...new Set([...DOMAINS, ...rows.map(r => r.domain).filter(Boolean)])].filter(d => rows.some(r => r.domain === d)), [rows])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    const out = rows.filter(r =>
      inBucket(bucket, r.stage) &&
      (!domain || r.domain === domain) &&
      (!onlyRec || r.recommended) &&
      (!term || [r.title, r.teamName, r.studentName, r.startupCode, r.instituteName, r.branch].some(v => (v || '').toLowerCase().includes(term))))
    const at = (r: IdeaLight) => new Date(r.submittedAt || r.createdAt).getTime()
    return out.sort((a, b) => sort === 'score' ? (b.aiScore ?? -1) - (a.aiScore ?? -1) : sort === 'oldest' ? at(a) - at(b) : at(b) - at(a))
  }, [rows, bucket, q, domain, sort, onlyRec])

  useEffect(() => { setPage(1) }, [bucket, q, domain, sort, onlyRec, pageSize])
  const shown = list.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="aui-card">
      <div className="aui-toolbar">
        <div className="aui-toolbar-title">
          <h3>AI Evaluations</h3>
          <p>Every submitted idea is scored by Eklav AI first. Open one to review it and decide the next step.</p>
        </div>
        <div className="aui-toolbar-filters">
          <SearchInput value={q} onChange={setQ} placeholder={role === 'eklav' ? 'Search idea, team, college…' : 'Search idea, team, student…'} />
          <AdminSelect label="Domain" prefix="Domain:" value={domain} options={toOptions('All', domains)} onChange={setDomain} />
          <AdminSelect label="Recommended" value={onlyRec} options={[{ value: '', label: 'All ideas' }, { value: '1', label: 'Recommended only' }]} onChange={setOnlyRec} />
          <AdminSelect label="Sort" prefix="Sort:" value={sort} options={[{ value: 'latest', label: 'Latest' }, { value: 'score', label: 'AI score' }, { value: 'oldest', label: 'Oldest' }]} onChange={v => setSort(v as Sort)} />
        </div>
      </div>
      <div className="scr-stage-tabs" role="tablist" aria-label="Filter by stage">
        {BUCKETS.map(b => (
          <button key={b.value} type="button" role="tab" aria-selected={bucket === b.value} style={{ ['--c' as string]: b.color }}
            className={`${bucket === b.value ? 'is-active' : ''}${counts[b.value] ? '' : ' is-empty'}${b.value === 'all' ? ' is-all' : ''}`} onClick={() => setBucket(b.value)}>
            {b.value !== 'all' && <i aria-hidden="true" />}{b.label}<span>{counts[b.value]}</span>
          </button>
        ))}
      </div>

      {!list.length ? (
        <EmptyState icon={q ? FaSearch : FaLightbulb}
          title={rows.length ? 'No ideas here' : 'No startup ideas yet'}
          text={rows.length ? 'Try another tab or clear the filters.' : 'Ideas appear here once students submit them from the Startup Centre.'} />
      ) : (
        <>
          <div className="aui-table-scroll">
            <table className="aui-table scr-table">
              <thead>
                <tr>
                  <th style={{ width: 44 }}>#</th>
                  <th>Startup Idea</th>
                  <th>{role === 'eklav' ? 'Team / College' : 'Team / Student'}</th>
                  <th style={{ width: 120 }}>AI Score</th>
                  <th style={{ width: 170 }}>AI Verdict</th>
                  <th style={{ width: 190 }}>Stage</th>
                  <th style={{ width: 130 }}>Submitted</th>
                  <th style={{ width: 120, textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={r._id}>
                    <td className="aui-num">{(page - 1) * pageSize + i + 1}</td>
                    <td>
                      <div className="scr-idea">
                        <DomainTile domain={r.domain} small />
                        <div className="scr-title">
                        <b title={r.title}>{r.title}</b>
                        <small><i>{r.startupCode || '—'}</i> · {r.domain || 'No domain'}{r.recommended && <> · <span className="scr-rec"><FaStar size={9} /> Recommended</span></>}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="scr-title">
                        <b>{r.teamName || r.studentName}</b>
                        <small>{(role === 'eklav'
                          ? [r.teamName && r.studentName, r.instituteName || 'College not set'].filter(Boolean)
                          : [r.teamName && r.studentName, r.branch, r.year].filter(Boolean)).join(' · ') || '—'}</small>
                      </div>
                    </td>
                    <td><ScoreCell idea={r} /></td>
                    <td>{r.aiVerdict ? <VerdictBadge verdict={r.aiVerdict} /> : <span className="aui-hint">—</span>}</td>
                    <td>
                      <StageBadge stage={r.stage} running={r.aiRunning} />
                      {!!r.mvpPending && <small className="scr-mvp-flag">{r.mvpPending} MVP upload{r.mvpPending > 1 ? 's' : ''} to review</small>}
                      {r.mentorStatus === 'awaiting' && <small className="scr-mvp-flag is-amber">Assign a mentor</small>}
                      {r.mentorStatus === 'scheduled' && r.mentorScheduledAt && <small className="scr-mvp-flag">Mentor session {fmtShort(r.mentorScheduledAt)}</small>}
                      {r.mentorStatus === 'assigned' && <small className="scr-mvp-flag">Schedule the mentor session</small>}
                    </td>
                    <td><div className="scr-when"><span>{fmtDate(r.submittedAt) || '—'}</span>{ago(r.submittedAt) && <small>{ago(r.submittedAt)}</small>}</div></td>
                    <td style={{ textAlign: 'right' }}><button type="button" className="scr-review-btn" onClick={() => onOpen(r._id)}><FaEye size={13} /> Review</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TableFooter page={page} pageSize={pageSize} total={list.length} onPageChange={setPage} pageSizeOptions={[10, 25, 50]} onPageSizeChange={setPageSize} noun="ideas" />
        </>
      )}
    </div>
  )
}

/* five columns; review sub-stages and "launched" fold into their column and show as a small tag on the card */
const COLUMNS: { key: string; label: string; tone: string; stages: Stage[] }[] = [
  { key: 'submitted', label: 'Submitted', tone: 'blue', stages: ['submitted'] },
  { key: 'ai', label: 'AI Evaluation', tone: 'purple', stages: ['ai_evaluated', 'under_review', 'changes_requested'] },
  { key: 'mvp', label: 'Build MVP', tone: 'amber', stages: ['build_mvp'] },
  { key: 'mentor', label: 'Mentor Review', tone: 'green', stages: ['mentor_review'] },
  { key: 'incubation', label: 'Incubation', tone: 'orange', stages: ['incubation', 'launched'] },
]
const CARD_TAG: Partial<Record<Stage, { label: string; tone: string }>> = {
  under_review: { label: 'Under review', tone: 'amber' }, changes_requested: { label: 'Needs changes', tone: 'orange' }, launched: { label: 'Launched', tone: 'green' },
}

export const PipelineBoard = ({ rows, role, onOpen }: { rows: IdeaLight[]; role: 'college' | 'eklav'; onOpen: (id: string) => void }) => {
  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const list = rows.filter(r => !term || [r.title, r.teamName, r.studentName, r.instituteName].some(v => (v || '').toLowerCase().includes(term)))
  return (
    <div className="aui-card">
      <div className="aui-toolbar">
        <div className="aui-toolbar-title">
          <h3>Incubation Pipeline</h3>
          <p>Where every idea is, from AI evaluation to launch. {rows.filter(r => r.stage === 'rejected').length} not selected (see AI Evaluations → Not Selected).</p>
        </div>
        <div className="aui-toolbar-filters"><SearchInput value={q} onChange={setQ} placeholder="Search ideas…" /></div>
      </div>
      <div className="scr-board sc-dark">
        {COLUMNS.map(col => {
          const items = list.filter(r => col.stages.includes(r.stage))
          return (
            <div key={col.key} className={`scr-col t-${col.tone}`}>
              <div className="scr-col-h"><span className="dot" /> {col.label} <span>{items.length}</span></div>
              <div className="scr-col-b">
                {items.length ? items.map(r => (
                  <button key={r._id} type="button" className="scr-kcard" onClick={() => onOpen(r._id)}>
                    <b>{r.title}</b>
                    {CARD_TAG[r.stage] && <span className={`sc-badge t-${CARD_TAG[r.stage]!.tone} scr-kcard-tag`}>{CARD_TAG[r.stage]!.label}</span>}
                    <small>{r.teamName || r.studentName}{role === 'eklav' && r.instituteName ? ` · ${r.instituteName}` : ''}</small>
                    <div className="scr-kcard-f">
                      {r.aiRunning ? <span className="sc-badge t-purple"><FaSpinner className="aui-spin" size={9} /> AI</span>
                        : r.aiScore != null ? <span className={`sc-badge t-${r.aiScore >= 80 ? 'green' : r.aiScore >= 70 ? 'amber' : r.aiScore >= 60 ? 'blue' : 'red'}`}>{r.aiScore}/100</span> : null}
                      {r.domain && <span className="sc-chip">{r.domain}</span>}
                      {r.recommended && <span className="scr-rec"><FaStar size={9} /></span>}
                    </div>
                  </button>
                )) : <div className="scr-col-empty">No ideas</div>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
