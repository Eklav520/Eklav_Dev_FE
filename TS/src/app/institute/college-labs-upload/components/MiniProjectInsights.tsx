import { Fragment, useMemo, useState } from 'react'
import {
  FaArrowRight, FaCheckCircle, FaChevronDown, FaChevronRight, FaClipboardCheck, FaClock, FaCommentDots, FaDownload,
  FaExclamationTriangle, FaFolderOpen, FaHourglassHalf, FaSpinner, FaTrophy, FaUserGraduate, FaUsers, FaChartLine,
} from 'react-icons/fa'
import { AdminSelect, EmptyState, ProgressBar, SearchInput, StatCards, TableFooter, initialsOf, toOptions } from '@/components/admin-ui'
import { type PerfItem, type PerfStudent, type Performance, STATUS_BADGE, bandOf, fmtDate, isOverdue, pct } from './miniProjectAdminShared'

/* Mini Projects dashboard and Student Performance (institute / faculty). Both read GET /mini-projects/performance. */

type OpenFn = (projectId: string, submissionId?: string) => void

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null)
const scoresOf = (items: PerfItem[]) => items.map(i => pct(i.marks, i.maxMarks)).filter((x): x is number => x != null)

/* ─────────────────────────────── dashboard ─────────────────────────────── */

export const MiniProjectDashboard = ({ data }: { data: Performance | null }) => {
  const stats = useMemo(() => {
    if (!data) return null
    const items = data.students.flatMap(s => s.projects)
    const count = (st: string) => items.filter(i => i.status === st).length
    return { total: items.length, students: data.students.length, submitted: count('submitted'), evaluated: count('evaluated'), avg: avg(scoresOf(items)) }
  }, [data])
  const doneRate = stats?.total ? Math.round(((stats.submitted + stats.evaluated) / stats.total) * 100) : 0
  return (
    <StatCards loading={!stats} items={[
      { label: 'Projects', value: data?.projects.length ?? 0, icon: FaFolderOpen, tone: 'orange', hint: data ? `${data.projects.filter(p => !isOverdue(p.dueDate)).length} open` : undefined },
      { label: 'Students', value: stats?.students ?? 0, icon: FaUsers, tone: 'blue', hint: stats ? `${stats.total} assignments` : undefined },
      { label: 'Submission rate', value: `${doneRate}%`, icon: FaChartLine, tone: 'purple', hint: stats ? `${stats.submitted + stats.evaluated} of ${stats.total} submitted` : undefined },
      { label: 'To grade', value: stats?.submitted ?? 0, icon: FaHourglassHalf, tone: 'amber', hint: stats ? (stats.submitted ? 'Waiting for you' : 'All caught up') : undefined },
      { label: 'Evaluated', value: stats?.evaluated ?? 0, icon: FaCheckCircle, tone: 'green' },
      { label: 'Average score', value: stats?.avg == null ? '—' : `${stats.avg}%`, icon: FaTrophy, tone: 'orange', hint: stats?.avg == null ? 'No grades yet' : bandOf(stats.avg).label },
    ]} />
  )
}

/* ─────────────────────────── student performance ─────────────────────────── */

const SORTS = [
  { value: 'score', label: 'Average score' },
  { value: 'name', label: 'Name' },
  { value: 'pending', label: 'Most pending' },
]
const BANDS = ['Excellent', 'Good', 'Average', 'Needs help', 'Not graded']

export const MiniProjectPerformance = ({ data, onOpen }: { data: Performance | null; onOpen: OpenFn }) => {
  const [search, setSearch] = useState('')
  const [branchF, setBranchF] = useState('')
  const [yearF, setYearF] = useState('')
  const [projectF, setProjectF] = useState('')
  const [bandF, setBandF] = useState('')
  const [sort, setSort] = useState('score')
  const [openRow, setOpenRow] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const rows = useMemo(() => (data?.students ?? []).map(s => {
    const items = projectF ? s.projects.filter(p => p.projectId === projectF) : s.projects
    const sc = scoresOf(items)
    const a = avg(sc)
    return {
      s, items, avg: a, band: a == null ? 'Not graded' : bandOf(a).label,
      submitted: items.filter(p => p.status === 'submitted' || p.status === 'evaluated').length,
      evaluated: items.filter(p => p.status === 'evaluated').length,
      pending: items.filter(p => p.status === 'not_started' || p.status === 'draft').length,
      overdue: items.filter(p => p.overdue).length,
      last: items.map(p => p.updatedAt || '').sort().pop() || null,
    }
  }).filter(r => r.items.length), [data, projectF])

  const branches = useMemo(() => [...new Set(rows.map(r => r.s.branch).filter(Boolean))].sort(), [rows])
  const years = useMemo(() => [...new Set(rows.map(r => r.s.year).filter(Boolean))].sort().reverse(), [rows])
  const q = search.toLowerCase()
  const shown = rows
    .filter(r => (!q || `${r.s.name} ${r.s.email} ${r.s.rollNumber}`.toLowerCase().includes(q)) && (!branchF || r.s.branch === branchF) && (!yearF || r.s.year === yearF) && (!bandF || r.band === bandF))
    .sort((a, b) => sort === 'name' ? a.s.name.localeCompare(b.s.name)
      : sort === 'pending' ? b.pending - a.pending || a.s.name.localeCompare(b.s.name)
        : (b.avg ?? -1) - (a.avg ?? -1) || a.s.name.localeCompare(b.s.name))
  const paged = shown.slice((page - 1) * pageSize, page * pageSize)
  const classAvg = avg(rows.map(r => r.avg).filter((x): x is number => x != null))
  const projTitle = (id: string) => data?.projects.find(p => p._id === id)?.title || 'Project'

  const exportCsv = () => {
    const head = ['Student', 'Email', 'Roll No', 'Branch', 'Year', 'Assigned', 'Submitted', 'Evaluated', 'Pending', 'Overdue', 'Average %', 'Band']
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = shown.map(r => [r.s.name, r.s.email, r.s.rollNumber, r.s.branch, r.s.year, r.items.length, r.submitted, r.evaluated, r.pending, r.overdue, r.avg ?? '', r.band].map(cell).join(','))
    const blob = new Blob([[head.map(cell).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `mini-project-performance-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
    URL.revokeObjectURL(a.href)
  }

  if (!data) return <div className="aui-card"><div className="aui-empty"><FaSpinner className="aui-spin" /> Loading…</div></div>

  return (
    <>
      <StatCards items={[
        { label: 'Students', value: rows.length, icon: FaUserGraduate, tone: 'blue' },
        { label: 'Class average', value: classAvg == null ? '—' : `${classAvg}%`, icon: FaTrophy, tone: 'orange', hint: classAvg == null ? 'No grades yet' : bandOf(classAvg).label },
        { label: 'Fully submitted', value: rows.filter(r => r.pending === 0).length, icon: FaCheckCircle, tone: 'green', hint: 'Every assigned project' },
        { label: 'With overdue work', value: rows.filter(r => r.overdue > 0).length, icon: FaClock, tone: 'red' },
      ]} />
      <div className="aui-card">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title"><h3>Student Performance</h3><p>Each student's mini projects, progress and scores. Expand a row for the project-by-project breakdown.</p></div>
          <div className="aui-toolbar-filters">
            <SearchInput value={search} onChange={v => { setSearch(v); setPage(1) }} placeholder="Search name, email, roll no…" />
            <AdminSelect label="Project" prefix="Project" value={projectF} options={[{ value: '', label: 'All' }, ...data.projects.map(p => ({ value: p._id, label: p.title }))]} onChange={v => { setProjectF(v); setPage(1) }} />
            <AdminSelect label="Branch" prefix="Branch" value={branchF} options={toOptions('All', branches)} onChange={v => { setBranchF(v); setPage(1) }} />
            <AdminSelect label="Year" prefix="Year" value={yearF} options={toOptions('All', years)} onChange={v => { setYearF(v); setPage(1) }} />
            <AdminSelect label="Band" prefix="Band" value={bandF} options={toOptions('All', BANDS)} onChange={v => { setBandF(v); setPage(1) }} />
            <AdminSelect label="Sort" prefix="Sort" value={sort} options={SORTS} onChange={setSort} />
            <button type="button" className="aui-btn" onClick={exportCsv} disabled={!shown.length}><FaDownload size={11} /> Export</button>
          </div>
        </div>

        {shown.length === 0 ? (
          <EmptyState icon={FaUserGraduate} title={rows.length ? 'No students match these filters' : 'No students assigned yet'}
            text={rows.length ? undefined : 'Students appear here once a project is assigned to their branch and joining year.'} />
        ) : (
          <>
            <div className="aui-table-scroll">
              <table className="aui-table mpi-table">
                <thead>
                  <tr><th style={{ width: 34 }} /><th>Student</th><th>Batch</th><th>Progress</th><th>Evaluated</th><th>Average</th><th>Band</th><th>Last activity</th></tr>
                </thead>
                <tbody>
                  {paged.map(r => {
                    const isOpen = openRow === r.s.studentId
                    const band = bandOf(r.avg)
                    return (
                      <Fragment key={r.s.studentId}>
                        <tr className={`mpi-row${isOpen ? ' is-open' : ''}`} onClick={() => setOpenRow(isOpen ? null : r.s.studentId)}>
                          <td>{isOpen ? <FaChevronDown size={10} /> : <FaChevronRight size={10} />}</td>
                          <td>
                            <div className="mpi-student">
                              <span className="aui-avatar">{initialsOf(r.s.name)}</span>
                              <div className="aui-stack" style={{ minWidth: 0 }}>
                                <strong>{r.s.name}</strong>
                                <small>{r.s.rollNumber ? `${r.s.rollNumber} · ` : ''}{r.s.email}</small>
                              </div>
                            </div>
                          </td>
                          <td><span className="aui-badge aui-badge-blue">{r.s.branch || '—'} {r.s.year}</span></td>
                          <td style={{ minWidth: 170 }}>
                            <ProgressBar value={(r.submitted / r.items.length) * 100} label={`${r.submitted}/${r.items.length}`} />
                            {r.overdue > 0 && <small className="mpi-overdue">{r.overdue} overdue</small>}
                          </td>
                          <td className="aui-num">{r.evaluated}</td>
                          <td>{r.avg == null ? <span className="aui-hint">—</span> : <b className="mpi-avg">{r.avg}%</b>}</td>
                          <td>{r.avg == null ? <span className="aui-badge aui-badge-muted">Not graded</span> : <span className={`aui-badge ${band.cls}`}>{band.label}</span>}</td>
                          <td className="aui-hint">{r.last ? fmtDate(r.last) : '—'}</td>
                        </tr>
                        {isOpen && (
                          <tr className="mpi-detail-row">
                            <td colSpan={8}>
                              <StudentBreakdown s={r.s} items={r.items} projTitle={projTitle} onOpen={onOpen} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <TableFooter page={page} pageSize={pageSize} total={shown.length} onPageChange={setPage}
              pageSizeOptions={[10, 25, 50, 100]} onPageSizeChange={n => { setPageSize(n); setPage(1) }} noun="students" />
          </>
        )}
      </div>
      <InsightStyles />
    </>
  )
}

const StudentBreakdown = ({ s, items, projTitle, onOpen }: { s: PerfStudent; items: PerfItem[]; projTitle: (id: string) => string; onOpen: OpenFn }) => (
  <div className="mpi-break">
    {items.map(p => {
      const sc = pct(p.marks, p.maxMarks)
      return (
        <div key={p.projectId} className="mpi-break-row">
          <div className="mpi-break-name"><strong>{projTitle(p.projectId)}</strong><small>{p.fileCount}/{p.deliverableCount} files{p.submittedAt ? ` · submitted ${fmtDate(p.submittedAt)}` : ''}{p.late ? ' · late' : ''}</small></div>
          <span className={STATUS_BADGE[p.status][0]}>{STATUS_BADGE[p.status][1]}</span>
          {p.overdue ? <span className="aui-badge aui-badge-red">Overdue</span> : <span />}
          <div className="mpi-break-score">{p.marks != null ? <><b>{p.marks}</b><small> / {p.maxMarks}</small> <em>{sc}%</em></> : <span className="aui-hint">—</span>}</div>
          {p.submissionId
            ? <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => onOpen(p.projectId, p.submissionId || undefined)}>{p.status === 'submitted' ? <><FaClipboardCheck size={10} /> Evaluate</> : 'Open'}</button>
            : <span className="aui-hint mpi-break-na" title={`${s.name} has not opened this project yet`}>Not started</span>}
        </div>
      )
    })}
  </div>
)

const InsightStyles = () => (
  <style>{`
    .mpi-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 16px; }
    @media (max-width: 1100px) { .mpi-grid { grid-template-columns: 1fr; } }
    .mpi-col { display: flex; flex-direction: column; }
    .mpi-card { padding: 0 0 6px; }
    .mpi-card-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 18px; border-bottom: 1px solid var(--aui-border); }
    .mpi-card-h h3 { margin: 0; display: inline-flex; align-items: center; gap: 9px; font-size: .95rem; font-weight: 700; color: #f3f4f6; }
    .mpi-card-h h3 svg { color: #ff9a3c; }
    .mpi-card-h small { color: #9ca3af; font-size: .74rem; }
    .mpi-pad { padding: 16px 18px; }
    .mpi-muted { color: #6b7280; font-size: .8rem; margin: 6px 0 2px; }
    .mpi-attn { padding: 6px 18px 8px; }
    .mpi-attn-group { padding: 10px 0; border-bottom: 1px dashed var(--aui-border); }
    .mpi-attn-group:last-child { border-bottom: 0; }
    .mpi-attn-t { display: flex; align-items: center; gap: 8px; font-size: .78rem; font-weight: 700; color: #d1d5db; margin-bottom: 6px; }
    .mpi-attn-t b { margin-left: auto; padding: 1px 9px; border-radius: 999px; background: rgba(255,255,255,.06); color: #e5e7eb; font-size: .72rem; }
    .mpi-pip { width: 8px; height: 8px; border-radius: 50%; }
    .mpi-pip.is-amber { background: #f59e0b; } .mpi-pip.is-purple { background: #a855f7; } .mpi-pip.is-red { background: #ef4444; }
    .mpi-attn-row { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 8px; margin: 0 -8px; border: 0; border-radius: 9px; background: none; color: inherit; text-align: left; cursor: pointer; }
    .mpi-attn-row:hover { background: #17191b; }
    .mpi-attn-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .mpi-attn-txt strong { font-size: .84rem; color: #e5e7eb; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mpi-attn-txt small { font-size: .72rem; color: #9ca3af; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mpi-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .mpi-chip { padding: 3px 10px; border-radius: 999px; font-size: .74rem; background: rgba(239,68,68,.1); color: #fca5a5; border: 1px solid rgba(239,68,68,.25); }
    .mpi-more { border: 0; background: none; padding: 4px 0; color: #ff9a3c; font-size: .76rem; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
    .mpi-more:hover { text-decoration: underline; }
    .mpi-dist { padding: 14px 18px 10px; display: flex; flex-direction: column; gap: 11px; }
    .mpi-dist-row { display: grid; grid-template-columns: 82px minmax(0, 1fr) 30px; align-items: center; gap: 10px; font-size: .78rem; color: #9ca3af; }
    .mpi-dist-row b { color: #e5e7eb; text-align: right; }
    .mpi-dist-track { height: 10px; border-radius: 6px; background: rgba(255,255,255,.05); overflow: hidden; }
    .mpi-dist-track i { display: block; height: 100%; border-radius: 6px; min-width: 2px; }
    .mpi-dist-track i.is-green, .mpi-proj-bar i.is-green, .mpi-legend i.is-green { background: #22c55e; }
    .mpi-dist-track i.is-blue, .mpi-proj-bar i.is-blue, .mpi-legend i.is-blue { background: #3b82f6; }
    .mpi-dist-track i.is-amber, .mpi-proj-bar i.is-amber, .mpi-legend i.is-amber { background: #f59e0b; }
    .mpi-dist-track i.is-red, .mpi-proj-bar i.is-red, .mpi-legend i.is-red { background: #ef4444; }
    .mpi-dist-track i.is-grey, .mpi-proj-bar i.is-grey, .mpi-legend i.is-grey { background: #374151; }
    .mpi-top { list-style: none; margin: 0; padding: 8px 18px 6px; }
    .mpi-top li { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--aui-border-soft); }
    .mpi-top li:last-child { border-bottom: 0; }
    .mpi-top li b { color: #4ade80; font-size: .92rem; }
    .mpi-rank { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: .74rem; font-weight: 800; background: #1f2226; color: #9ca3af; flex-shrink: 0; }
    .mpi-rank.r1 { background: rgba(250,204,21,.16); color: #facc15; } .mpi-rank.r2 { background: rgba(203,213,225,.14); color: #cbd5e1; } .mpi-rank.r3 { background: rgba(251,146,60,.16); color: #fb923c; }
    .mpi-legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: .74rem; color: #9ca3af; }
    .mpi-legend span { display: inline-flex; align-items: center; gap: 6px; }
    .mpi-legend i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
    .mpi-projects { display: flex; flex-direction: column; }
    .mpi-proj { display: grid; grid-template-columns: minmax(200px, 1.3fr) minmax(160px, 1.4fr) minmax(170px, auto) 70px 14px; align-items: center; gap: 18px; padding: 14px 20px; border: 0; border-top: 1px solid var(--aui-border); background: none; color: inherit; text-align: left; cursor: pointer; }
    .mpi-proj:hover { background: #131517; }
    .mpi-proj-name { min-width: 0; display: flex; flex-direction: column; }
    .mpi-proj-name strong { font-size: .88rem; color: #f3f4f6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mpi-proj-name small { font-size: .74rem; color: #9ca3af; } .mpi-proj-name em { color: #f87171; font-style: normal; }
    .mpi-proj-bar { display: flex; height: 10px; border-radius: 6px; overflow: hidden; background: #374151; }
    .mpi-proj-bar i { display: block; height: 100%; }
    .mpi-proj-nums { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: .78rem; color: #9ca3af; }
    .mpi-proj-nums b { color: #e5e7eb; }
    .mpi-proj-avg { display: flex; flex-direction: column; align-items: flex-end; }
    .mpi-proj-avg small { font-size: .64rem; color: #6b7280; text-transform: uppercase; letter-spacing: .06em; }
    .mpi-proj-avg b { font-size: .95rem; color: #fdba74; }
    .mpi-proj-go { color: #4b5563; }
    @media (max-width: 900px) { .mpi-proj { grid-template-columns: 1fr; gap: 8px; } .mpi-proj-avg { align-items: flex-start; } .mpi-proj-go { display: none; } }
    .mpi-table .mpi-row { cursor: pointer; }
    .mpi-table .mpi-row.is-open td { background: rgba(255,122,0,.05); }
    .mpi-student { display: flex; align-items: center; gap: 10px; min-width: 200px; }
    .mpi-avg { color: #fdba74; }
    .mpi-overdue { display: block; color: #f87171; font-size: .7rem; margin-top: 2px; }
    .mpi-detail-row > td { background: #0b0c0d; padding: 0 !important; }
    .mpi-break { padding: 6px 16px 10px 52px; }
    .mpi-break-row { display: grid; grid-template-columns: minmax(200px, 1fr) 110px 80px 150px 110px; align-items: center; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--aui-border-soft); }
    .mpi-break-row:last-child { border-bottom: 0; }
    .mpi-break-name { min-width: 0; display: flex; flex-direction: column; }
    .mpi-break-name strong { font-size: .84rem; color: #e5e7eb; }
    .mpi-break-name small { font-size: .72rem; color: #9ca3af; }
    .mpi-break-score b { color: #f3f4f6; } .mpi-break-score small { color: #9ca3af; } .mpi-break-score em { font-style: normal; color: #fdba74; font-size: .74rem; margin-left: 4px; }
    .mpi-break-na { text-align: center; font-size: .74rem; }
    .mpi-break-row > button { justify-self: end; }
  `}</style>
)
