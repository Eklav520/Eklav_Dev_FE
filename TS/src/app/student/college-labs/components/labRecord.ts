import logo from '@/assets/images/logo_black.png'

/* Printable College Lab Record (A4).
   Opens a new tab with the student's accepted programs laid out like a lab record notebook:
   an index page plus one page per program (Aim, Program, Output, Result, signatures).
   The Eklav header and footer repeat on every printed page, so each sheet can be photocopied
   and handed in on its own. The student prints it or saves it as a PDF from the browser. */

type RecordTest = { input?: string; expectedOutput?: string; actualOutput?: string; passed?: boolean }
type RecordProgram = {
  labId: string; title: string; difficulty?: string; description?: string
  language: string; code: string; testsPassed?: number; testsTotal?: number
  testResults: RecordTest[]; submittedAt: string; submissionId: string
}
type RecordData = {
  student: { name: string; email: string; rollNumber: string; branch: string; department: string; year: string }
  college: { name: string; logo: string }
  programs: RecordProgram[]
  pending?: { labId: string; title: string; difficulty?: string }[]
  progress?: { total: number; completed: number; pending: number; percent: number }
  labName?: string | null
  approval?: { approvedAt: string; approvedByName: string; remarks?: string } | null
}

export const LANGUAGE_NAMES: Record<string, string> = {
  javascript: 'JavaScript (Node.js)', python: 'Python 3', java: 'Java', cpp: 'C++', c: 'C',
  csharp: 'C#', php: 'PHP', ruby: 'Ruby', go: 'Go', rust: 'Rust', typescript: 'TypeScript',
}

export const esc = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const unescapeText = (v: unknown) => String(v ?? '').replace(/\\n/g, '\n').replace(/\\t/g, '\t')
export const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
export const pad2 = (n: number) => String(n).padStart(2, '0')
/** "brainovision college of engg" -> "Brainovision College Of Engg"; keeps acronyms like JNTU as they are. */
export const titleCase = (s: string) =>
  String(s).trim().replace(/\s+/g, ' ').split(' ').map(w => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ')

/* ── Program block: code-editor look (title bar, line-number gutter, syntax colours) ──
   Light theme on purpose: the record is printed and photocopied. */
const C_KEYWORDS = 'auto break case char const continue default do double else enum extern float for goto if int long register return short signed sizeof static struct switch typedef union unsigned void volatile while NULL'
const KEYWORDS: Record<string, Set<string>> = {
  java: new Set('abstract boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new package private protected public return short static super switch this throw throws try void while var true false null String System Scanner'.split(' ')),
  c: new Set(C_KEYWORDS.split(' ')),
  cpp: new Set(`${C_KEYWORDS} bool class namespace new delete private public protected template this throw try catch using virtual true false nullptr std cout cin endl string vector`.split(' ')),
  csharp: new Set('abstract bool break byte case catch char class const continue decimal default do double else enum false finally float for foreach if int interface long namespace new null object private protected public return short static string struct switch this throw true try using var void while Console'.split(' ')),
  python: new Set('and as assert break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield print input int str float len range list dict set'.split(' ')),
  javascript: new Set('async await break case catch class const continue default delete do else export extends false finally for function if import in instanceof let new null return super switch this throw true try typeof var void while yield console require process'.split(' ')),
  typescript: new Set('async await break case catch class const continue default delete do else export extends false finally for function if import in instanceof interface let new null number return string boolean super switch this throw true try type typeof var void while console process'.split(' ')),
  go: new Set('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var true false nil fmt int string'.split(' ')),
  rust: new Set('as break const continue crate else enum false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while i32 i64 u32 u64 usize String Vec println'.split(' ')),
  php: new Set('abstract and array as break case catch class const continue default do echo else elseif empty extends false final for foreach function if implements isset new null private protected public return static switch this throw true try use var while'.split(' ')),
  ruby: new Set('alias and begin break case class def do else elsif end ensure false for if in module next nil not or puts redo rescue return self super then true unless until when while yield gets'.split(' ')),
}
const HASH_COMMENT = new Set(['python', 'ruby'])
const TOKEN_C = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`]*`)|(\b\d+(?:\.\d+)?[fFlLuU]?\b)|(^[ \t]*#[ \t]*\w+)|([A-Za-z_$][\w$]*)/gm
const TOKEN_HASH = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d+(?:\.\d+)?\b)|(@\w+)|([A-Za-z_][\w]*[?!]?)/g

/** Highlighted HTML, one string per source line (spans never cross a line) */
function highlightLines(code: string, language: string): string[] {
  // HTML, CSS, JSON, … (mini project files): printed as plain text
  if (!KEYWORDS[language]) return code.split('\n').map(l => esc(l))
  const kw = KEYWORDS[language]
  const re = new RegExp((HASH_COMMENT.has(language) ? TOKEN_HASH : TOKEN_C).source, (HASH_COMMENT.has(language) ? TOKEN_HASH : TOKEN_C).flags)
  const tokens: { text: string; cls: string }[] = []
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(code))) {
    if (m.index > last) tokens.push({ text: code.slice(last, m.index), cls: '' })
    let cls = ''
    if (m[1]) cls = 'c-com'
    else if (m[2]) cls = 'c-str'
    else if (m[3]) cls = 'c-num'
    else if (m[4]) cls = 'c-pre'
    else if (m[5]) {
      const word = m[5]
      const next = code.slice(re.lastIndex).match(/^\s*(.)/)?.[1]
      cls = kw.has(word) ? 'c-kw' : next === '(' ? 'c-fn' : /^[A-Z]/.test(word) ? 'c-ty' : ''
    }
    tokens.push({ text: m[0], cls })
    last = re.lastIndex
    if (m[0] === '') re.lastIndex++
  }
  if (last < code.length) tokens.push({ text: code.slice(last), cls: '' })

  const lines: string[] = ['']
  for (const t of tokens) {
    t.text.split('\n').forEach((piece, i) => {
      if (i > 0) lines.push('')
      if (piece) lines[lines.length - 1] += t.cls ? `<span class="${t.cls}">${esc(piece)}</span>` : esc(piece)
    })
  }
  return lines
}

const FILE_EXT: Record<string, string> = {
  python: 'main.py', c: 'main.c', cpp: 'main.cpp', csharp: 'Program.cs', javascript: 'main.js',
  typescript: 'main.ts', go: 'main.go', rust: 'main.rs', php: 'index.php', ruby: 'main.rb',
}
const fileNameFor = (language: string, code: string) => {
  if (language === 'java') return `${(code.match(/public\s+(?:final\s+)?class\s+(\w+)/) || [, 'Main'])[1]}.java`
  return FILE_EXT[language] || 'main.txt'
}

/** fileName: shown in the title bar (default: worked out from the language) */
export function codeEditorHtml(rawCode: string, language: string, fileName?: string) {
  // drop blank lines at the start / end, keep the student's indentation
  const code = String(rawCode || '').replace(/\r\n?/g, '\n').replace(/^(?:[ \t]*\n)+/, '').replace(/\s+$/, '')
  const lines = highlightLines(code, language)
  return `
    <div class="lr-editor">
      <div class="lr-editor-bar">
        <span class="lr-dots"><i></i><i></i><i></i></span>
        <span class="lr-file">${esc(fileName || fileNameFor(language, code))}</span>
        <span class="lr-editor-lang">${esc(LANGUAGE_NAMES[language] || language.toUpperCase())}</span>
      </div>
      <div class="lr-editor-body">
        ${lines.map((l, i) => `<div class="lr-ln"><span class="lr-no">${i + 1}</span><code>${l || '&nbsp;'}</code></div>`).join('')}
      </div>
    </div>`
}

export const shell = (title: string, body: string) => `<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>${esc(title)}</title><style>${CSS}</style></head>
<body>${body}</body></html>`

// lab: the lab's name ('' = programs uploaded before lab names existed) → that lab's own record
// studentId: an institute admin / faculty opening a student's record (otherwise the signed-in student's own)
export async function openLabRecord({ token, baseURL, labId, lab, studentId }: { token: string; baseURL: string; labId?: string; lab?: string; studentId?: string }) {
  // Open the tab straight away (inside the click) so the browser doesn't block it as a pop-up
  const win = window.open('', '_blank')
  if (!win) {
    alert('Please allow pop-ups for this site to open your lab record.')
    return
  }
  win.document.write(shell('Lab Record', '<p class="lr-wait">Preparing your lab record…</p>'))
  win.document.close()

  try {
    const params = new URLSearchParams()
    if (labId) params.set('labId', labId)
    else if (lab !== undefined) params.set('lab', lab)
    if (studentId) params.set('studentId', studentId)
    const qs = params.toString()
    const endpoint = studentId ? 'student-record' : 'my-record'
    const res = await fetch(`${baseURL}/api/institute/college-labs/${endpoint}${qs ? `?${qs}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const json = await res.json()
    if (!res.ok || !json.success) throw new Error(json.message || 'Could not load your lab record')
    const data: RecordData = json.data
    if (!data.programs.length) {
      win.document.open()
      win.document.write(shell('Lab Record', '<p class="lr-wait">No accepted programs yet. Solve a program and submit it, then download your record.</p>'))
      win.document.close()
      return
    }
    win.document.open()
    win.document.write(buildRecordHtml(data, baseURL, !labId))
    win.document.close()
  } catch (err: any) {
    win.document.open()
    win.document.write(shell('Lab Record', `<p class="lr-wait">${esc(err?.message || 'Something went wrong')}</p>`))
    win.document.close()
  }
}

function buildRecordHtml(data: RecordData, baseURL: string, withIndex: boolean) {
  const { student, college, programs } = data
  const labName = data.labName || (data.labName === '' && programs.length ? 'General Lab' : '')
  const recordTitle = labName ? `${labName} Record` : 'College Lab Record'
  const pending = data.pending || []
  const prog = data.progress || { total: programs.length, completed: programs.length, pending: 0, percent: programs.length ? 100 : 0 }
  const status =
    prog.percent >= 100 ? { label: 'Completed', tone: 'good', note: 'All assigned programs are completed.' }
    : prog.percent >= 50 ? { label: 'On Track', tone: 'good', note: `${prog.pending} program${prog.pending === 1 ? '' : 's'} left to complete.` }
    : prog.percent > 0 ? { label: 'In Progress', tone: 'warn', note: `${prog.pending} program${prog.pending === 1 ? '' : 's'} left to complete.` }
    : { label: 'Not Started', tone: 'bad', note: 'No programs completed yet.' }
  const logoUrl = new URL(logo, window.location.href).href
  const collegeLogo = college.logo ? (/^https?:\/\//i.test(college.logo) ? college.logo : `${baseURL}${college.logo}`) : ''
  const generatedOn = new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
  const branchLine = [student.branch || student.department, student.year && `${student.year} Batch`].filter(Boolean).join(' · ')

  const collegeName = titleCase(college.name || '')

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
      <h1>${esc(recordTitle)}</h1>
    </div>
  </header>`

  const footer = `
  <footer class="lr-foot">
    <div class="lr-foot-brand"><img src="${esc(logoUrl)}" alt="Eklav" /></div>
    <p><b>${esc(student.name || 'Student')}</b>${student.rollNumber ? ` &nbsp;|&nbsp; Roll No: <b>${esc(student.rollNumber)}</b>` : ''}${branchLine ? ` &nbsp;|&nbsp; ${esc(branchLine)}` : ''}</p>
    <p class="lr-foot-right">Verified on Eklav &nbsp;·&nbsp; www.eklav.in</p>
  </footer>`

  const studentCard = `
  <div class="lr-card lr-student">
    <div><span>Student Name</span><b>${esc(student.name || '—')}</b></div>
    <div><span>Roll Number</span><b>${esc(student.rollNumber || '—')}</b></div>
    <div><span>Branch</span><b>${esc(student.branch || student.department || '—')}</b></div>
    <div><span>Batch (Joining Year)</span><b>${esc(student.year || '—')}</b></div>
    <div class="lr-wide"><span>College</span><b>${esc(collegeName || '—')}</b></div>
    <div class="lr-wide"><span>Email</span><b>${esc(student.email || '—')}</b></div>
  </div>`

  const indexPage = withIndex ? `
  <section class="lr-page">
    <h2 class="lr-page-title">Index${labName ? ` <small>· ${esc(labName)}</small>` : ''}</h2>
    ${studentCard}
    <div class="lr-card lr-progress">
      <div class="lr-ring" style="--p:${prog.percent}"><b>${prog.percent}%</b><span>Complete</span></div>
      <div class="lr-prog-main">
        <div class="lr-prog-head">
          <h3>Lab Progress</h3>
          <span class="lr-status lr-status-${status.tone}">${status.label}</span>
        </div>
        <div class="lr-bar"><i style="width:${prog.percent}%"></i></div>
        <div class="lr-prog-stats">
          <div><b>${prog.total}</b><span>Programs Assigned</span></div>
          <div><b class="lr-ok">${prog.completed}</b><span>Completed</span></div>
          <div><b class="lr-pend">${prog.pending}</b><span>Pending</span></div>
          <div><b>${prog.percent}%</b><span>Progress</span></div>
        </div>
        <p class="lr-prog-note">${esc(status.note)}</p>
      </div>
    </div>
    <table class="lr-table lr-index">
      <thead><tr><th style="width:44px">S.No</th><th>Name of the Experiment</th><th style="width:120px">Language</th><th style="width:96px">Date</th><th style="width:70px">Status</th><th style="width:110px">Faculty Sign</th></tr></thead>
      <tbody>
        ${programs.map((p, i) => `<tr>
          <td class="c">${pad2(i + 1)}</td>
          <td><b>${esc(p.title)}</b></td>
          <td>${esc(LANGUAGE_NAMES[p.language] || p.language)}</td>
          <td>${esc(fmtDate(p.submittedAt))}</td>
          <td class="c lr-ok">Completed</td>
          <td></td>
        </tr>`).join('')}
        ${pending.map((p, i) => `<tr class="lr-row-pending">
          <td class="c">${pad2(programs.length + i + 1)}</td>
          <td>${esc(p.title)}</td>
          <td>—</td>
          <td>—</td>
          <td class="c lr-pend">Pending</td>
          <td></td>
        </tr>`).join('')}
      </tbody>
    </table>
    <div class="lr-cert">
      <h3>Certificate</h3>
      <p>This is to certify that <b>${esc(student.name || '________________')}</b>${student.rollNumber ? ` (Roll No. <b>${esc(student.rollNumber)}</b>)` : ''}${branchLine ? `, ${esc(branchLine)}` : ''},
      has completed <b>${prog.completed}</b> of <b>${prog.total}</b> experiment${prog.total === 1 ? '' : 's'} (<b>${prog.percent}%</b>) listed above in the ${labName ? `<b>${esc(labName)}</b>` : 'college lab programme'} of
      <b>${esc(collegeName || 'the college')}</b>. Each program was executed and verified against its test cases on the Eklav platform.</p>
      ${data.approval ? `
      <div class="lr-approved">
        <span class="lr-approved-stamp">&#10003; APPROVED</span>
        <div>
          <b>Approved by ${esc(data.approval.approvedByName || 'Faculty')}</b> on ${esc(fmtDate(data.approval.approvedAt))}
          ${data.approval.remarks ? `<p>Remarks: ${esc(data.approval.remarks)}</p>` : ''}
        </div>
      </div>` : ''}
      <div class="lr-signs">
        <div><i></i><span>Signature of the Faculty</span></div>
        <div><i></i><span>Signature of the HOD</span></div>
      </div>
    </div>
  </section>` : ''

  const programPages = programs.map((p, i) => {
    const total = p.testsTotal ?? p.testResults.length
    const passed = p.testsPassed ?? p.testResults.filter(t => t.passed).length
    return `
  <section class="lr-page">
    <div class="lr-exp-head">
      <div><span>Experiment No.</span><b>${pad2(i + 1)}</b></div>
      <div class="lr-exp-title">${esc(p.title)}</div>
      <div><span>Date</span><b>${esc(fmtDate(p.submittedAt))}</b></div>
    </div>

    <h3 class="lr-h">Aim</h3>
    <p class="lr-text lr-aim">${esc(p.description || p.title)}</p>

    <h3 class="lr-h">Program</h3>
    ${codeEditorHtml(p.code, p.language)}

    <h3 class="lr-h">Output</h3>
    <table class="lr-table lr-out">
      <thead><tr><th style="width:52px">Test</th><th>Input</th><th>Expected Output</th><th>Program Output</th><th style="width:64px">Status</th></tr></thead>
      <tbody>
        ${p.testResults.map((t, k) => `<tr>
          <td class="c">${k + 1}</td>
          <td><pre>${esc(unescapeText(t.input)) || '—'}</pre></td>
          <td><pre>${esc(unescapeText(t.expectedOutput)) || '—'}</pre></td>
          <td><pre>${esc(t.actualOutput) || '—'}</pre></td>
          <td class="c ${t.passed ? 'lr-ok' : 'lr-bad'}">${t.passed ? 'Passed' : 'Failed'}</td>
        </tr>`).join('')}
      </tbody>
    </table>

    <h3 class="lr-h">Result</h3>
    <p class="lr-text">The program was written, executed and verified successfully. <b>${passed} of ${total}</b> test case${total === 1 ? '' : 's'} passed.</p>

    <div class="lr-signs lr-signs-3">
      <div><i></i><span>Signature of the Student</span></div>
      <div><i></i><span>Marks Awarded</span></div>
      <div><i></i><span>Signature of the Faculty</span></div>
    </div>
    <p class="lr-sub-id">Submission ID: ${esc(p.submissionId)}</p>
  </section>`
  }).join('')

  const docTitle = `${recordTitle} - ${student.name || 'Student'}${student.rollNumber ? ` (${student.rollNumber})` : ''}`
  return shell(docTitle, `
  <div class="lr-toolbar">
    <span>${programs.length} program${programs.length === 1 ? '' : 's'} · A4</span>
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>
  ${header}
  ${footer}
  <table class="lr-frame">
    <thead><tr><td><div class="lr-head-space"></div></td></tr></thead>
    <tfoot><tr><td><div class="lr-foot-space"></div></td></tr></tfoot>
    <tbody><tr><td>${indexPage}${programPages}</td></tr></tbody>
  </table>`)
}

/* Header / footer are position:fixed when printing, so Chrome repeats them on every page;
   the empty thead / tfoot rows reserve their space so page content never runs underneath. */
export const CSS = `
@page { size: A4 portrait; margin: 8mm 10mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { background: #eef0f3; color: #1f2430; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; font-size: 11.5px; line-height: 1.45;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.lr-wait { font-size: 15px; color: #555; text-align: center; margin-top: 30vh; }

.lr-toolbar { position: sticky; top: 0; z-index: 5; display: flex; justify-content: center; align-items: center; gap: 16px; padding: 10px; background: #1f2430; color: #cbd5e1; font-size: 13px; }
.lr-toolbar button { background: linear-gradient(90deg,#f97316,#ea580c); color: #fff; border: none; border-radius: 8px; padding: 8px 18px; font-weight: 700; font-size: 13px; cursor: pointer; }

/* Header */
.lr-head { display: flex; align-items: stretch; justify-content: space-between; background: #fff; height: 23mm; border-bottom: 1px solid #f1e4d6; }
.lr-brand { display: flex; align-items: center; gap: 10px; padding: 0 14px; min-width: 0; flex: 1; }
.lr-college-logo { height: 46px; width: 46px; object-fit: contain; border-radius: 8px; flex-shrink: 0; }
.lr-college-block { min-width: 0; }
.lr-college { margin: 0; font-size: 19px; font-weight: 800; line-height: 1.2; color: #1f2430; letter-spacing: .2px; }
.lr-gen { margin: 3px 0 0; font-size: 9.5px; color: #6b7280; }
.lr-band { display: flex; flex-direction: column; justify-content: center; align-items: flex-end; gap: 5px;
  padding: 0 14px 0 60px; min-width: 46%; text-align: right;
  background: linear-gradient(100deg, #ff9a3c 0%, #f97316 40%, #c2410c 72%, #6d28d9 100%);
  clip-path: polygon(44px 0, 100% 0, 100% 100%, 0 100%); color: #fff; }
.lr-band h1 { margin: 0; font-size: 17px; font-weight: 800; letter-spacing: .2px; }
.lr-eklav { display: inline-flex; align-items: center; background: #fff; border-radius: 999px; padding: 3px 10px; }
.lr-eklav img { height: 15px; width: auto; display: block; }

/* Footer */
.lr-foot { display: flex; align-items: center; gap: 14px; height: 11mm; padding: 0 12px; border-top: 1px solid #fde4cc;
  background: linear-gradient(90deg, #fff 0%, #fff 55%, #ffedd5 82%, #fdba74 100%); font-size: 9.5px; }
.lr-foot p { margin: 0; }
.lr-foot-brand { padding-right: 12px; border-right: 1px solid #e5e7eb; }
.lr-foot-brand img { height: 20px; display: block; }
.lr-foot-right { margin-left: auto !important; color: #5b6270; }

/* Page frame */
.lr-frame { width: 100%; border-collapse: collapse; }
.lr-frame > thead > tr > td, .lr-frame > tfoot > tr > td, .lr-frame > tbody > tr > td { padding: 0; }
.lr-head-space, .lr-foot-space { display: none; }
.lr-page { background: #fff; padding: 8mm 6mm 6mm; }

/* Content */
.lr-page-title small { font-size: 13px; color: #1f2430; letter-spacing: .3px; text-transform: none; }
.lr-page-title { margin: 0 0 10px; font-size: 17px; text-align: center; letter-spacing: 1px; text-transform: uppercase; color: #c2410c; }
.lr-card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; }
.lr-student { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 14px; }
.lr-student .lr-wide { grid-column: span 2; }
.lr-student span { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: .5px; color: #8a8f98; }
.lr-student b { font-size: 12px; }

.lr-table { width: 100%; border-collapse: collapse; margin: 4px 0 8px; }
.lr-table th, .lr-table td { border: 1px solid #d9dde3; padding: 5px 7px; vertical-align: top; text-align: left; }
.lr-table th { background: #fff4ea; font-size: 10px; text-transform: uppercase; letter-spacing: .4px; color: #7c2d12; }
.lr-table td.c, .lr-table th.c { text-align: center; }
.lr-table pre { margin: 0; white-space: pre-wrap; word-break: break-word; font-family: 'Consolas','Courier New',monospace; font-size: 10.5px; }
.lr-index td { height: 26px; }
.lr-row-pending td { color: #6b7280; background: #fafafa; }
.lr-pend { color: #b45309; font-weight: 700; }

.lr-progress { display: flex; align-items: center; gap: 18px; }
.lr-ring { --p: 0; flex-shrink: 0; width: 92px; height: 92px; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center;
  background: radial-gradient(closest-side, #fff 76%, transparent 77% 100%), conic-gradient(#f97316 calc(var(--p) * 1%), #f1e4d6 0); }
.lr-ring b { font-size: 19px; line-height: 1; }
.lr-ring span { font-size: 8.5px; color: #8a8f98; text-transform: uppercase; letter-spacing: .5px; margin-top: 2px; }
.lr-prog-main { flex: 1; min-width: 0; }
.lr-prog-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.lr-prog-head h3 { margin: 0; font-size: 12.5px; text-transform: uppercase; letter-spacing: .6px; color: #c2410c; }
.lr-status { font-size: 10.5px; font-weight: 700; padding: 2px 10px; border-radius: 999px; }
.lr-status-good { color: #15803d; background: #dcfce7; }
.lr-status-warn { color: #b45309; background: #fef3c7; }
.lr-status-bad { color: #b91c1c; background: #fee2e2; }
.lr-bar { height: 8px; border-radius: 999px; background: #f1e4d6; overflow: hidden; }
.lr-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #fb923c, #ea580c); }
.lr-prog-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 8px; }
.lr-prog-stats b { display: block; font-size: 15px; }
.lr-prog-stats span { font-size: 9px; color: #8a8f98; text-transform: uppercase; letter-spacing: .4px; }
.lr-prog-note { margin: 6px 0 0; font-size: 10.5px; color: #5b6270; }
.lr-ok { color: #15803d; font-weight: 700; }
.lr-bad { color: #b91c1c; font-weight: 700; }

.lr-cert { margin-top: 16px; border: 1px dashed #f0b27a; border-radius: 10px; padding: 12px 14px; }
.lr-cert h3 { margin: 0 0 6px; font-size: 13px; color: #c2410c; text-transform: uppercase; letter-spacing: .6px; }
.lr-cert p { margin: 0; font-size: 11.5px; line-height: 1.7; }
.lr-approved { display: flex; align-items: center; gap: 12px; margin-top: 12px; padding: 8px 12px; border: 1px solid #86efac; border-radius: 10px; background: #f0fdf4; font-size: 11px; color: #14532d; }
.lr-approved p { margin: 2px 0 0 !important; font-size: 10.5px !important; color: #166534; }
.lr-approved-stamp { flex-shrink: 0; border: 2px solid #16a34a; color: #16a34a; border-radius: 6px; padding: 3px 9px; font-weight: 800; font-size: 11px; letter-spacing: 1.2px; transform: rotate(-4deg); }

.lr-exp-head { display: flex; align-items: center; gap: 12px; border: 1.5px solid #f97316; border-radius: 10px; padding: 8px 12px; margin-bottom: 8px; }
.lr-exp-head > div:not(.lr-exp-title) { white-space: nowrap; }
.lr-exp-head span { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: .5px; color: #8a8f98; }
.lr-exp-head b { font-size: 14px; }
.lr-exp-title { flex: 1; text-align: center; font-size: 15px; font-weight: 800; color: #1f2430; }

.lr-h { margin: 12px 0 5px; font-size: 12px; text-transform: uppercase; letter-spacing: .7px; color: #c2410c; border-bottom: 1px solid #f3e1cf; padding-bottom: 3px; }
.lr-h small { float: right; text-transform: none; letter-spacing: 0; color: #5b6270; font-weight: 600; font-size: 10.5px; }
.lr-text { margin: 0; font-size: 11.5px; white-space: pre-wrap; }
.lr-aim { font-weight: 700; font-size: 12px; color: #111827; }

.lr-editor { border: 1px solid #d0d7de; border-radius: 8px; overflow: hidden; background: #fff; }
.lr-editor-bar { display: flex; align-items: center; gap: 10px; padding: 5px 10px; background: #f6f8fa;
  border-bottom: 1px solid #d0d7de; font-size: 10.5px; color: #374151; }
.lr-dots { display: inline-flex; gap: 5px; }
.lr-dots i { width: 9px; height: 9px; border-radius: 50%; display: inline-block; background: #ff5f57; }
.lr-dots i:nth-child(2) { background: #febc2e; }
.lr-dots i:nth-child(3) { background: #28c840; }
.lr-file { font-family: 'Consolas','Courier New',monospace; font-weight: 600; padding: 2px 8px; background: #fff;
  border: 1px solid #d0d7de; border-bottom-color: #fff; border-radius: 5px 5px 0 0; margin-bottom: -6px; }
.lr-editor-lang { margin-left: auto; font-size: 9.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em;
  color: #6b7280; }
.lr-editor-body { padding: 6px 0; background: linear-gradient(to right, #f3f4f6 0 38px, #fff 38px);
  font-family: 'Consolas','Courier New',monospace; font-size: 10.5px; line-height: 1.55; color: #1f2328; }
.lr-ln { display: grid; grid-template-columns: 38px 1fr; }
.lr-no { text-align: right; padding-right: 8px; color: #9ca3af; font-size: 9.5px; user-select: none; }
.lr-ln code { padding-left: 10px; padding-right: 8px; white-space: pre-wrap; word-break: break-word; font-family: inherit; }
.c-kw, .c-pre { color: #cf222e; font-weight: 600; }
.c-str { color: #0a3069; }
.c-com { color: #6e7781; font-style: italic; }
.c-num { color: #0550ae; }
.c-fn { color: #8250df; }
.c-ty { color: #953800; }
@media print { .lr-ln { break-inside: avoid; } .lr-editor-bar { break-after: avoid; } }

.lr-signs { display: flex; justify-content: space-between; gap: 24px; margin-top: 34px; }
.lr-signs > div { flex: 1; text-align: center; }
.lr-signs i { display: block; border-bottom: 1px solid #6b7280; height: 1px; margin-bottom: 5px; }
.lr-signs span { font-size: 10.5px; color: #374151; font-weight: 600; }
.lr-signs-3 { margin-top: 40px; }
.lr-sub-id { margin: 14px 0 0; text-align: right; font-size: 8.5px; color: #9ca3af; }

/* Screen: show the sheets like pages */
@media screen {
  .lr-head, .lr-foot, .lr-frame { max-width: 210mm; width: 100%; margin: 0 auto; }
  .lr-head { margin-top: 14px; }
  .lr-page { max-width: 210mm; margin: 0 auto 10px; box-shadow: 0 2px 10px rgba(0,0,0,.08); }
  .lr-foot { margin-bottom: 24px; }
  body { display: flex; flex-direction: column; }
  .lr-toolbar { order: 0; } .lr-head { order: 1; } .lr-frame { order: 2; } .lr-foot { order: 3; }
  .lr-frame { display: block; width: 100%; }
  .lr-frame > thead, .lr-frame > tfoot { display: none; }
  .lr-frame > tbody, .lr-frame > tbody > tr, .lr-frame > tbody > tr > td { display: block; }
}

/* Print: fixed header + footer repeat on every page; each experiment starts on a new sheet */
@media print {
  body { background: #fff; }
  .lr-toolbar { display: none; }
  .lr-head { position: fixed; top: 0; left: 0; right: 0; }
  .lr-foot { position: fixed; bottom: 0; left: 0; right: 0; }
  .lr-head-space { display: block; height: 25mm; }
  .lr-foot-space { display: block; height: 13mm; }
  .lr-page { padding: 2mm 1mm 0; box-shadow: none; }
  .lr-page + .lr-page { break-before: page; page-break-before: always; }
  .lr-table tr, .lr-code li, .lr-signs, .lr-exp-head { break-inside: avoid; }
  .lr-h { break-after: avoid; }
}
`
