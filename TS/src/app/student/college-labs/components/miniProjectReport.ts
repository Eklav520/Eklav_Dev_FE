import logo from '@/assets/images/logo_black.png'

/* Mini project evaluation report: how the student handled each deliverable, with the
   faculty's marks and remarks per section. Opens in a new tab, ready to print / save as PDF.
   Used by faculty (any submission) and by the student (once evaluated). */

export type ReportSection = { deliverable: string; label?: string; marks: number; maxMarks: number; remark?: string }
export type ReportData = {
  project: {
    title: string; technology?: string; branch?: string; year?: string; dueDate: string | null; maxMarks: number
    deliverables: { key: string; label: string; maxMarks?: number }[]
  }
  submission: {
    studentName?: string; studentEmail?: string; status: string; submittedAt: string | null
    files: { deliverable: string; name: string; size: number; uploadedAt?: string }[]
    marks: number | null; feedback?: string; evaluatedByName?: string; evaluatedAt?: string | null
    sectionScores?: ReportSection[]
  }
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
const fmtDate = (d?: string | null, withTime = false) =>
  d ? new Date(d).toLocaleString('en-GB', withTime
    ? { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }
    : { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
const fmtSize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
const band = (pct: number) =>
  pct >= 85 ? ['Excellent', 'good'] : pct >= 70 ? ['Very Good', 'good'] : pct >= 55 ? ['Good', 'ok'] : pct >= 40 ? ['Satisfactory', 'warn'] : ['Needs Improvement', 'bad']

/** Opens the report; pass a tab you already opened (inside the click) when the data has to be fetched first. */
export function openMiniProjectReport(data: ReportData, target?: Window | null) {
  const win = target || window.open('', '_blank')
  if (!win) { alert('Please allow pop-ups for this site to open the report.'); return }
  win.document.open()
  win.document.write(buildHtml(data))
  win.document.close()
}

function buildHtml({ project, submission: s }: ReportData) {
  const logoUrl = new URL(logo, window.location.href).href
  const due = project.dueDate ? new Date(project.dueDate).setHours(23, 59, 59, 999) : null
  const late = !!(s.submittedAt && due && new Date(s.submittedAt).getTime() > due)
  const evaluated = s.status === 'evaluated' && s.marks != null
  const scores = Object.fromEntries((s.sectionScores || []).map(x => [x.deliverable, x]))
  const hasSections = (s.sectionScores || []).length > 0
  const pct = evaluated ? Math.round((Number(s.marks) / (project.maxMarks || 100)) * 100) : 0
  const [bandLabel, bandTone] = band(pct)
  const student = s.studentName || s.studentEmail || 'Student'
  const uploaded = new Set(s.files.map(f => f.deliverable)).size

  const statusText = s.status === 'evaluated' ? 'Evaluated' : s.status === 'submitted' ? 'Submitted · awaiting evaluation' : 'Not submitted'
  const info: [string, string][] = [
    ['Student', `${esc(student)}${s.studentEmail && s.studentName ? `<small>${esc(s.studentEmail)}</small>` : ''}`],
    ['Project', esc(project.title)],
    ['Technology', esc(project.technology || '—')],
    ['Batch', esc([project.branch, project.year].filter(Boolean).join(' ') || '—')],
    ['Due date', esc(fmtDate(project.dueDate))],
    ['Submitted on', s.submittedAt ? `${esc(fmtDate(s.submittedAt, true))} <span class="tag ${late ? 'bad' : 'good'}">${late ? 'Late' : 'On time'}</span>` : '<span class="muted">Not submitted</span>'],
    ['Status', esc(statusText)],
    ['Evaluated by', evaluated ? `${esc(s.evaluatedByName || 'Faculty')}<small>${esc(fmtDate(s.evaluatedAt, true))}</small>` : '<span class="muted">—</span>'],
  ]

  const rows = project.deliverables.map((d, i) => {
    const f = s.files.find(x => x.deliverable === d.key)
    const sc = scores[d.key]
    const max = sc?.maxMarks || d.maxMarks || 0
    const p = sc && max ? Math.round((sc.marks / max) * 100) : 0
    return `<tr>
      <td class="c">${i + 1}</td>
      <td><b>${esc(sc?.label || d.label)}</b></td>
      <td>${f ? `<span class="file">${esc(f.name)}</span><small>${esc(fmtSize(f.size))}${f.uploadedAt ? ` · ${esc(fmtDate(f.uploadedAt, true))}` : ''}</small>` : '<span class="tag bad">Not uploaded</span>'}</td>
      <td class="score">${sc ? `<b>${num(sc.marks)}</b> / ${num(max)}<div class="bar"><i style="width:${p}%"></i></div>` : `<span class="muted">${max ? `— / ${num(max)}` : '—'}</span>`}</td>
      <td>${sc?.remark ? esc(sc.remark).replace(/\n/g, '<br>') : '<span class="muted">—</span>'}</td>
    </tr>`
  }).join('')

  const summary = evaluated ? `
    <div class="sum">
      <div class="sum-score"><span>${num(Number(s.marks))}</span><small>/ ${num(project.maxMarks)}</small></div>
      <div class="sum-mid">
        <div class="sum-pct">${pct}%</div>
        <div class="bar big"><i style="width:${pct}%"></i></div>
        <div class="sum-meta">${uploaded} of ${project.deliverables.length} deliverables submitted${s.submittedAt ? ` · ${late ? 'submitted late' : 'submitted on time'}` : ''}</div>
      </div>
      <div class="sum-band ${bandTone}">${bandLabel}</div>
    </div>` : `
    <div class="sum pending">
      <div class="sum-mid"><div class="sum-pct">Not evaluated yet</div>
      <div class="sum-meta">${uploaded} of ${project.deliverables.length} deliverables uploaded${s.submittedAt ? ` · submitted ${esc(fmtDate(s.submittedAt, true))}` : ''}</div></div>
    </div>`

  const title = `Mini Project Report - ${student} - ${project.title}`
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>
  <div class="toolbar"><span>Mini project report · A4</span><button type="button" onclick="window.print()">Print / Save as PDF</button></div>
  <main class="page">
    <header class="head">
      <div class="head-l">
        <p class="kicker">Mini Project Evaluation Report</p>
        <h1>${esc(project.title)}</h1>
        <p class="gen">Generated on ${esc(fmtDate(new Date().toISOString(), true))}</p>
      </div>
      <div class="head-r"><div class="eklav"><img src="${esc(logoUrl)}" alt="Eklav" /></div></div>
    </header>

    <table class="info"><tbody>
      ${info.reduce((acc, _, i) => (i % 2 ? acc : acc + `<tr><th>${info[i][0]}</th><td>${info[i][1]}</td>${info[i + 1] ? `<th>${info[i + 1][0]}</th><td>${info[i + 1][1]}</td>` : '<td></td><td></td>'}</tr>`), '')}
    </tbody></table>

    <h2>Overall Result</h2>
    ${summary}

    <h2>Section-wise Evaluation</h2>
    <table class="sec">
      <thead><tr><th class="c">#</th><th>Section</th><th>Submitted file</th><th>Marks</th><th>Faculty remarks</th></tr></thead>
      <tbody>${rows}</tbody>
      ${evaluated ? `<tfoot><tr><td></td><td colspan="2"><b>Total</b></td><td class="score"><b>${num(Number(s.marks))}</b> / ${num(project.maxMarks)}</td><td>${hasSections ? '' : '<span class="muted">Marks were given for the whole project</span>'}</td></tr></tfoot>` : ''}
    </table>

    <h2>Overall Feedback</h2>
    <div class="feedback">${s.feedback ? esc(s.feedback).replace(/\n/g, '<br>') : '<span class="muted">No overall feedback.</span>'}</div>

    <div class="sign">
      <div><div class="line"></div>Faculty signature</div>
      <div><div class="line"></div>Date</div>
    </div>
    <footer class="foot">Generated with Eklav · This report reflects the evaluation recorded on the platform.</footer>
  </main>
  </body></html>`
}

const CSS = `
@page { size: A4 portrait; margin: 10mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { background: #eef0f3; color: #1f2430; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; font-size: 11.5px; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.toolbar { position: sticky; top: 0; z-index: 5; display: flex; justify-content: center; align-items: center; gap: 16px; padding: 10px; background: #1f2430; color: #cbd5e1; font-size: 13px; }
.toolbar button { background: linear-gradient(90deg,#f97316,#ea580c); color: #fff; border: none; border-radius: 8px; padding: 8px 18px; font-weight: 700; font-size: 13px; cursor: pointer; }
.page { width: 210mm; min-height: 297mm; margin: 16px auto; background: #fff; padding: 0 0 14mm; box-shadow: 0 6px 30px rgba(0,0,0,.12); }
.head { display: flex; align-items: stretch; justify-content: space-between; background: linear-gradient(100deg, #ff9a3c 0%, #f97316 40%, #c2410c 75%, #6d28d9 100%); color: #fff; padding: 16px 14mm; }
.kicker { margin: 0; font-size: 10px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; opacity: .9; }
.head h1 { margin: 4px 0 2px; font-size: 20px; font-weight: 800; }
.gen { margin: 0; font-size: 10px; opacity: .85; }
.head-r { display: flex; align-items: flex-start; }
.eklav { background: #fff; border-radius: 999px; padding: 4px 12px; display: inline-flex; }
.eklav img { height: 16px; display: block; }
h2 { margin: 18px 14mm 8px; font-size: 12.5px; font-weight: 800; color: #c2410c; text-transform: uppercase; letter-spacing: .06em; border-bottom: 2px solid #fed7aa; padding-bottom: 4px; }
.info { width: calc(100% - 28mm); margin: 14px 14mm 0; border-collapse: collapse; }
.info th, .info td { border: 1px solid #e5e7eb; padding: 7px 9px; text-align: left; vertical-align: top; }
.info th { width: 16%; background: #fff7ed; font-weight: 700; color: #7c2d12; white-space: nowrap; }
.info td { width: 34%; }
.info small, .sec small { display: block; color: #6b7280; font-size: 10px; margin-top: 1px; }
.tag { display: inline-block; font-size: 9.5px; font-weight: 700; border-radius: 999px; padding: 1px 8px; margin-left: 4px; }
.tag.good { background: #dcfce7; color: #166534; } .tag.bad { background: #fee2e2; color: #991b1b; margin-left: 0; }
.muted { color: #9ca3af; }
.sum { margin: 0 14mm; display: flex; align-items: center; gap: 18px; border: 1px solid #fed7aa; background: #fffaf5; border-radius: 12px; padding: 14px 18px; }
.sum-score span { font-size: 34px; font-weight: 800; color: #1f2430; line-height: 1; }
.sum-score small { font-size: 14px; color: #6b7280; margin-left: 4px; }
.sum-mid { flex: 1; }
.sum-pct { font-size: 14px; font-weight: 800; margin-bottom: 5px; }
.sum-meta { font-size: 10.5px; color: #6b7280; margin-top: 6px; }
.sum-band { font-weight: 800; font-size: 12px; padding: 6px 14px; border-radius: 999px; }
.sum-band.good { background: #dcfce7; color: #166534; } .sum-band.ok { background: #dbeafe; color: #1e40af; }
.sum-band.warn { background: #fef3c7; color: #92400e; } .sum-band.bad { background: #fee2e2; color: #991b1b; }
.bar { height: 6px; background: #f1f5f9; border-radius: 4px; overflow: hidden; margin-top: 4px; }
.bar.big { height: 9px; }
.bar i { display: block; height: 100%; background: linear-gradient(90deg, #fb923c, #ea580c); border-radius: 4px; }
.sec { width: calc(100% - 28mm); margin: 0 14mm; border-collapse: collapse; }
.sec th, .sec td { border: 1px solid #e5e7eb; padding: 8px 9px; text-align: left; vertical-align: top; }
.sec thead th { background: #1f2430; color: #fff; font-size: 10.5px; text-transform: uppercase; letter-spacing: .04em; }
.sec tbody tr:nth-child(even) td { background: #fafafa; }
.sec .c { width: 26px; text-align: center; }
.sec td:nth-child(2) { width: 22%; }
.sec td:nth-child(3) { width: 26%; }
.sec .score { width: 17%; white-space: nowrap; }
.sec .file { font-weight: 600; word-break: break-all; }
.sec tfoot td { background: #fff7ed; font-size: 12px; }
.feedback { margin: 0 14mm; border: 1px solid #e5e7eb; border-left: 4px solid #f97316; border-radius: 8px; padding: 10px 14px; min-height: 44px; background: #fff; }
.sign { display: flex; justify-content: space-between; gap: 40px; margin: 40px 14mm 0; font-size: 10.5px; color: #6b7280; }
.sign > div { flex: 1; max-width: 220px; text-align: center; }
.sign .line { border-bottom: 1px solid #9ca3af; height: 28px; margin-bottom: 4px; }
.foot { margin: 26px 14mm 0; font-size: 9.5px; color: #9ca3af; text-align: center; }
@media print { body { background: #fff; } .toolbar { display: none; } .page { margin: 0; box-shadow: none; width: auto; min-height: 0; } .sec tr { break-inside: avoid; } }
`
