import logo from '@/assets/images/logo_black.png'
import { CSS, codeEditorHtml, esc, fmtDate, pad2, shell, titleCase } from './labRecord'

/* Printable Mini Project Record (A4), in the same style as the College Lab Record.
   Index page: student, a summary of the submitted projects (evaluated / awaiting, marks), each submitted project with its status and
   marks, and a certificate with signature lines. Then one section per submitted project: problem,
   requirements, deliverables handed in, the workspace code, marks and the faculty's feedback.
   The student prints it or saves it as a PDF and hands it to the faculty. */

type RecordSection = {
  key: string; label: string; required: boolean
  file: { name: string; size: number; uploadedAt: string } | null; fromWorkspace: boolean
  marks: number | null; maxMarks: number; remark: string
}
type RecordProject = {
  projectId: string; submissionId: string; title: string; technology: string; summary: string
  problem: string; requirements: string[]; dueDate: string | null; maxMarks: number
  status: 'submitted' | 'evaluated'; submittedAt: string | null; late: boolean
  marks: number | null; feedback: string; evaluatedByName: string; evaluatedAt: string | null
  sections: RecordSection[]; runtime: string; entryFile: string
  lastRun: { kind: string; success: boolean; at: string } | null
  code: { path: string; content: string; truncated: boolean }[]; codeOmitted: number
}
type RecordData = {
  selfPaced?: boolean   // eklav.in student: no college, no faculty evaluation
  student: { name: string; email: string; rollNumber: string; branch: string; department: string; year: string }
  college: { name: string; logo: string }
  projects: RecordProject[]
  pending: { projectId: string; title: string; technology: string; dueDate: string | null; status: 'in_progress' | 'not_started' }[]
  progress: { total: number; submitted: number; evaluated: number; pending: number; percent: number; marks: number; maxMarks: number }
}

const EXT_LANG: Record<string, string> = {
  java: 'java', py: 'python', c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', hpp: 'cpp', cs: 'csharp',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', ts: 'typescript', tsx: 'typescript',
  go: 'go', rs: 'rust', php: 'php', rb: 'ruby', sql: 'sql',
}
const langOf = (path: string) => { const ext = (path.includes('.') ? path.split('.').pop() || '' : '').toLowerCase(); return EXT_LANG[ext] || ext || 'text' }
const RUNTIME_NAMES: Record<string, string> = {
  java: 'Java', python: 'Python', c: 'C', cpp: 'C++', node: 'Node.js', javascript: 'Node.js', web: 'HTML / CSS / JS', react: 'React', angular: 'Angular',
  reactnative: 'Android (React Native)', typescript: 'TypeScript', go: 'Go', rust: 'Rust', php: 'PHP', ruby: 'Ruby', sqlite: 'SQL (SQLite)', circuit: 'ECE Circuit Lab', logic: 'Digital Logic (VLSI)',
}
const fmtSize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
const paragraphs = (t: string) => esc(t).split(/\n{2,}/).map(p => `<p class="lr-text">${p.replace(/\n/g, '<br>')}</p>`).join('')

/** studentId: a faculty member opening a student's record (otherwise the signed-in student's own) */
export async function openMiniProjectRecord({ token, baseURL, studentId }: { token: string; baseURL: string; studentId?: string }) {
  // open the tab inside the click so it isn't blocked as a pop-up
  const win = window.open('', '_blank')
  if (!win) { alert('Please allow pop-ups for this site to open your mini project record.'); return }
  win.document.write(shell('Mini Project Record', '<p class="lr-wait">Preparing your mini project record…</p>'))
  win.document.close()
  const show = (html: string) => { win.document.open(); win.document.write(html); win.document.close() }
  try {
    const url = studentId
      ? `${baseURL}/api/institute/mini-projects/student-record?studentId=${encodeURIComponent(studentId)}`
      : `${baseURL}/api/institute/mini-projects/my-record`
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json.success) throw new Error(json.message || 'Could not load the mini project record')
    const data: RecordData = json.data
    if (!data.projects.length) {
      show(shell('Mini Project Record', '<p class="lr-wait">No submitted mini projects yet. Submit a project, then download your record.</p>'))
      return
    }
    show(buildRecordHtml(data, baseURL))
  } catch (err: any) {
    show(shell('Mini Project Record', `<p class="lr-wait">${esc(err?.message || 'Something went wrong')}</p>`))
  }
}

export function buildRecordHtml(data: RecordData, baseURL: string) {
  // Only the projects the student has submitted; pending ones are not part of the record
  const { student, college, projects, progress: prog, selfPaced } = data
  const awaiting = prog.submitted - prog.evaluated
  const score = prog.maxMarks ? Math.round((prog.marks / prog.maxMarks) * 100) : null
  const status =
    score == null ? (selfPaced ? { label: 'Submitted', tone: 'good' } : { label: 'Awaiting Evaluation', tone: 'warn' })
    : score >= 85 ? { label: 'Excellent', tone: 'good' }
    : score >= 70 ? { label: 'Good', tone: 'good' }
    : score >= 50 ? { label: 'Average', tone: 'warn' }
    : { label: 'Needs Improvement', tone: 'bad' }
  const note = selfPaced ? 'Self-paced projects completed on Eklav.' : awaiting
    ? `${awaiting} project${awaiting === 1 ? ' is' : 's are'} awaiting the faculty's evaluation.`
    : 'All submitted projects are evaluated.'
  const logoUrl = new URL(logo, window.location.href).href
  const collegeLogo = college.logo ? (/^https?:\/\//i.test(college.logo) ? college.logo : `${baseURL}${college.logo}`) : ''
  const generatedOn = new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
  const branchLine = [student.branch || student.department, student.year && `${student.year} Batch`].filter(Boolean).join(' · ')
  const collegeName = titleCase(college.name || '')
  const pctOf = (m: number | null, max: number) => (m != null && max ? Math.round((m / max) * 100) : null)

  const header = `
  <header class="lr-head">
    <div class="lr-brand">
      ${collegeLogo ? `<img class="lr-college-logo" src="${esc(collegeLogo)}" alt="" onerror="this.remove()" />` : ''}
      <div class="lr-college-block">
        <p class="lr-college">${esc(collegeName || 'College')}</p>
        <p class="lr-gen">Generated on: ${esc(generatedOn)}</p>
      </div>
    </div>
    <div class="lr-band">
      <div class="lr-eklav"><img src="${esc(logoUrl)}" alt="Eklav" /></div>
      <h1>Mini Project Record</h1>
    </div>
  </header>`

  const footer = `
  <footer class="lr-foot">
    <div class="lr-foot-brand"><img src="${esc(logoUrl)}" alt="Eklav" /></div>
    <p><b>${esc(student.name || 'Student')}</b>${student.rollNumber ? ` &nbsp;|&nbsp; Roll No: <b>${esc(student.rollNumber)}</b>` : ''}${branchLine ? ` &nbsp;|&nbsp; ${esc(branchLine)}` : ''}</p>
    <p class="lr-foot-right">Verified on Eklav &nbsp;·&nbsp; www.eklav.in</p>
  </footer>`

  const statusCell = (p: RecordProject) =>
    p.status === 'evaluated' ? '<td class="c lr-ok">Evaluated</td>' : '<td class="c mp-sub">Submitted</td>'

  const indexPage = `
  <section class="lr-page">
    <h2 class="lr-page-title">Index</h2>
    <div class="lr-card lr-student">
      <div><span>Student Name</span><b>${esc(student.name || '—')}</b></div>
      <div><span>Roll Number</span><b>${esc(student.rollNumber || '—')}</b></div>
      <div><span>Branch</span><b>${esc(student.branch || student.department || '—')}</b></div>
      <div><span>Batch (Joining Year)</span><b>${esc(student.year || '—')}</b></div>
      <div class="lr-wide"><span>College</span><b>${esc(collegeName || '—')}</b></div>
      <div class="lr-wide"><span>Email</span><b>${esc(student.email || '—')}</b></div>
    </div>
    <div class="lr-card lr-progress">
      <div class="lr-ring" style="--p:${score ?? 0}"><b>${score != null ? `${score}%` : '—'}</b><span>Score</span></div>
      <div class="lr-prog-main">
        <div class="lr-prog-head">
          <h3>Mini Project Summary</h3>
          <span class="lr-status lr-status-${status.tone}">${status.label}</span>
        </div>
        <div class="lr-bar"><i style="width:${score ?? 0}%"></i></div>
        <div class="lr-prog-stats">
          <div><b class="lr-ok">${prog.submitted}</b><span>Projects Submitted</span></div>
          <div><b>${prog.evaluated}</b><span>Evaluated</span></div>
          <div><b class="${awaiting ? 'lr-pend' : ''}">${awaiting}</b><span>Awaiting Evaluation</span></div>
          <div><b>${prog.maxMarks ? `${num(prog.marks)} / ${num(prog.maxMarks)}` : '—'}</b><span>Total Marks</span></div>
        </div>
        <p class="lr-prog-note">${esc(note)}</p>
      </div>
    </div>
    <table class="lr-table lr-index">
      <thead><tr><th style="width:44px">S.No</th><th>Name of the Project</th><th style="width:96px">Technology</th><th style="width:86px">Submitted</th><th style="width:76px">Status</th><th style="width:70px">Marks</th><th style="width:96px">Faculty Sign</th></tr></thead>
      <tbody>
        ${projects.map((p, i) => `<tr>
          <td class="c">${pad2(i + 1)}</td>
          <td><b>${esc(p.title)}</b>${p.late ? ' <span class="mp-late">Late</span>' : ''}</td>
          <td>${esc(p.technology || '—')}</td>
          <td>${p.submittedAt ? esc(fmtDate(p.submittedAt)) : '—'}</td>
          ${statusCell(p)}
          <td class="c">${p.marks != null ? `<b>${num(p.marks)}</b> / ${num(p.maxMarks)}` : '—'}</td>
          <td></td>
        </tr>`).join('')}
      </tbody>
    </table>
    <div class="lr-cert">
      <h3>Certificate</h3>
      <p>This is to certify that <b>${esc(student.name || '________________')}</b>${student.rollNumber ? ` (Roll No. <b>${esc(student.rollNumber)}</b>)` : ''}${branchLine ? `, ${esc(branchLine)}` : ''},
      has developed and submitted the <b>${prog.submitted}</b> mini project${prog.submitted === 1 ? '' : 's'} listed above${selfPaced ? '' : ` at
      <b>${esc(collegeName || 'the college')}</b>`} on the Eklav platform${prog.maxMarks ? `, securing <b>${num(prog.marks)} / ${num(prog.maxMarks)}</b> marks in the evaluated projects` : ''}.</p>
      ${selfPaced ? '' : `<div class="lr-signs">
        <div><i></i><span>Signature of the Faculty</span></div>
        <div><i></i><span>Signature of the HOD</span></div>
      </div>`}
    </div>
  </section>`

  const projectPages = projects.map((p, i) => {
    const pct = pctOf(p.marks, p.maxMarks)
    const sections = p.sections.map((s, k) => `<tr>
      <td class="c">${k + 1}</td>
      <td><b>${esc(s.label)}</b>${s.required ? '' : ' <span class="mp-muted">(optional)</span>'}</td>
      <td>${s.file ? `${esc(s.file.name)} <span class="mp-muted">· ${esc(fmtSize(s.file.size))} · ${esc(fmtDate(s.file.uploadedAt))}</span>`
        : s.fromWorkspace ? 'Written in the Eklav workspace <span class="mp-muted">(code below)</span>'
        : '<span class="lr-pend">Not uploaded</span>'}</td>
      <td class="c">${s.marks != null ? `<b>${num(s.marks)}</b> / ${num(s.maxMarks)}` : s.maxMarks ? `— / ${num(s.maxMarks)}` : '—'}</td>
      <td>${s.remark ? esc(s.remark) : '<span class="mp-muted">—</span>'}</td>
    </tr>`).join('')

    const code = p.code.map(f => `
      ${codeEditorHtml(f.content, langOf(f.path), f.path)}
      ${f.truncated ? `<p class="mp-note">${esc(f.path)} is long, so only its first part is printed.</p>` : ''}`).join('')

    return `
  <section class="lr-page">
    <div class="lr-exp-head">
      <div><span>Project No.</span><b>${pad2(i + 1)}</b></div>
      <div class="lr-exp-title">${esc(p.title)}</div>
      <div><span>Submitted</span><b>${p.submittedAt ? esc(fmtDate(p.submittedAt)) : '—'}</b></div>
    </div>
    <div class="mp-meta">
      ${p.technology ? `<span><b>Technology:</b> ${esc(p.technology)}</span>` : ''}
      ${p.runtime ? `<span><b>Workspace:</b> ${esc(RUNTIME_NAMES[p.runtime] || p.runtime)}</span>` : ''}
      <span><b>Due date:</b> ${p.dueDate ? esc(fmtDate(p.dueDate)) : 'No deadline'}</span>
      <span><b>Submission:</b> ${p.late ? '<span class="mp-late">Late</span>' : 'On time'}</span>
      ${p.lastRun ? `<span><b>Last ${p.lastRun.kind === 'build' ? 'build' : 'run'}:</b> ${p.lastRun.success ? '<span class="lr-ok">Successful</span>' : '<span class="lr-bad">Had errors</span>'}</span>` : ''}
    </div>

    <h3 class="lr-h">Problem Statement</h3>
    ${p.problem ? paragraphs(p.problem) : `<p class="lr-text">${esc(p.summary || p.title)}</p>`}

    ${p.requirements.length ? `<h3 class="lr-h">Requirements</h3>
    <ul class="mp-req">${p.requirements.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}

    <h3 class="lr-h">Deliverables &amp; Marks</h3>
    <table class="lr-table">
      <thead><tr><th style="width:36px">#</th><th style="width:150px">Deliverable</th><th>Submitted</th><th style="width:74px">Marks</th><th style="width:150px">Faculty Remark</th></tr></thead>
      <tbody>${sections}</tbody>
      <tfoot><tr class="mp-total">
        <td colspan="3" style="text-align:right">Total</td>
        <td class="c">${p.marks != null ? `<b>${num(p.marks)}</b> / ${num(p.maxMarks)}` : `— / ${num(p.maxMarks)}`}</td>
        <td>${pct != null ? `<b>${pct}%</b>` : '<span class="mp-muted">Awaiting evaluation</span>'}</td>
      </tr></tfoot>
    </table>

    ${p.code.length ? `<h3 class="lr-h">Source Code</h3>
    ${code}
    ${p.codeOmitted ? `<p class="mp-note">${p.codeOmitted} more file${p.codeOmitted === 1 ? ' is' : 's are'} in the project but not printed, to keep the record short.</p>` : ''}` : ''}

    <h3 class="lr-h">Evaluation</h3>
    ${p.status === 'evaluated' ? `
    <div class="lr-card mp-eval">
      <div><span>Marks</span><b>${num(p.marks ?? 0)} / ${num(p.maxMarks)}${pct != null ? ` (${pct}%)` : ''}</b></div>
      <div><span>Evaluated by</span><b>${esc(p.evaluatedByName || 'Faculty')}</b></div>
      <div><span>Evaluated on</span><b>${p.evaluatedAt ? esc(fmtDate(p.evaluatedAt)) : '—'}</b></div>
      ${p.feedback ? `<div class="lr-wide"><span>Faculty Feedback</span><p>${esc(p.feedback).replace(/\n/g, '<br>')}</p></div>` : ''}
    </div>` : `<p class="lr-text">${selfPaced ? 'Submitted on Eklav.' : 'Submitted and awaiting the faculty’s evaluation.'}</p>`}

    <div class="lr-signs lr-signs-3"${selfPaced ? ' hidden style="display:none"' : ''}>
      <div><i></i><span>Signature of the Student</span></div>
      <div><i></i><span>Marks Awarded</span></div>
      <div><i></i><span>Signature of the Faculty</span></div>
    </div>
    <p class="lr-sub-id">Submission ID: ${esc(p.submissionId)}</p>
  </section>`
  }).join('')

  const docTitle = `Mini Project Record - ${student.name || 'Student'}${student.rollNumber ? ` (${student.rollNumber})` : ''}`
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>${esc(docTitle)}</title><style>${CSS}${MP_CSS}</style></head>
<body>
  <div class="lr-toolbar">
    <span>${projects.length} project${projects.length === 1 ? '' : 's'} · A4</span>
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>
  ${header}
  ${footer}
  <table class="lr-frame">
    <thead><tr><td><div class="lr-head-space"></div></td></tr></thead>
    <tfoot><tr><td><div class="lr-foot-space"></div></td></tr></tfoot>
    <tbody><tr><td>${indexPage}${projectPages}</td></tr></tbody>
  </table>
</body></html>`
}

// additions to the Lab Record styles
const MP_CSS = `
.mp-sub { color: #1d4ed8; font-weight: 700; }
.mp-late { display: inline-block; padding: 0 6px; border-radius: 4px; font-size: 9px; font-weight: 700; color: #b91c1c; background: #fee2e2; vertical-align: 1px; }
.mp-muted { color: #8a8f98; font-size: 10px; }
.mp-meta { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 8px 0 4px; font-size: 10.5px; color: #374151; }
.mp-meta b { color: #111827; }
.mp-req { margin: 0 0 6px; padding-left: 18px; font-size: 11px; line-height: 1.55; }
.mp-req li { margin: 1px 0; }
.mp-total td { background: #fff4ea; font-weight: 700; }
.mp-note { margin: 4px 0 10px; font-size: 9.5px; color: #8a8f98; font-style: italic; }
.mp-eval { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 14px; }
.mp-eval span { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: .5px; color: #8a8f98; }
.mp-eval b { font-size: 12px; }
.mp-eval .lr-wide { grid-column: 1 / -1; }
.mp-eval p { margin: 2px 0 0; font-size: 11px; line-height: 1.55; }
`
