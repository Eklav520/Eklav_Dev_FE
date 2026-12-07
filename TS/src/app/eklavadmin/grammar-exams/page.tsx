import { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaSpellCheck, FaFileExcel, FaDownload, FaPlus, FaTrash, FaEdit, FaSpinner, FaCheckCircle,
  FaExclamationTriangle, FaSearch, FaLayerGroup, FaListOl, FaEye, FaTimes, FaSave,
} from 'react-icons/fa'
import * as XLSX from 'xlsx'
import PageMetaData from '@/components/PageMetaData'
import { useAuthContext } from '@/context/useAuthContext'
import { AdminPage, PageHeader, StatCards, SearchInput, AdminSelect, EmptyState } from '@/components/admin-ui'

/**
 * Grammar exam bank — English Practice → Grammar.
 * Lessons are fixed in the student app; exams live here and can keep growing.
 * Every level has the same six modules; the target is 5–6 exams of 20–25 questions
 * per module. Students also get one built-in quick-check exam per module (not listed here).
 * Module keys must match ModuleKey in app/student/grammar-lessons/grammarContent.ts.
 */
const MODULES = [
  { key: 'parts-of-speech', title: 'Parts of Speech' },
  { key: 'articles', title: 'Articles' },
  { key: 'tenses', title: 'Tenses' },
  { key: 'prepositions', title: 'Prepositions' },
  { key: 'sentence-formation', title: 'Sentence Formation' },
  { key: 'essential-grammar', title: 'Essential Grammar' },
] as const
type ModuleKey = (typeof MODULES)[number]['key']
const LEVELS = [
  { id: 1, name: 'Beginner', color: '#45dd75' },
  { id: 2, name: 'Intermediate', color: '#60a5fa' },
  { id: 3, name: 'Advanced', color: '#a78bfa' },
]
const TARGET_EXAMS = 5
const TARGET_QUESTIONS = 20
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

const moduleTitle = (k: string) => MODULES.find(m => m.key === k)?.title ?? k
const levelName = (id: number) => LEVELS.find(l => l.id === id)?.name ?? `Level ${id}`

type Question = { q: string; options: string[]; answer: number; explain: string }
type ExamSummary = { _id: string; levelId: number; moduleKey: ModuleKey; title: string; order: number; isActive: boolean; questionCount: number; updatedAt: string }
type ExamDraft = { _id?: string; levelId: number; moduleKey: ModuleKey; title: string; order: number; isActive: boolean; questions: Question[] }
type UploadExam = { levelId: number; moduleKey: ModuleKey; title: string; questions: Question[] }

const blankQuestion = (): Question => ({ q: '', options: ['', '', '', ''], answer: 0, explain: '' })

// ---------- Excel ----------
const HEADERS = ['Level', 'Module', 'Exam Title', 'Question', 'Option A', 'Option B', 'Option C', 'Option D', 'Correct Answer', 'Explanation']

const downloadTemplate = () => {
  const rows = [
    HEADERS,
    [1, 'Articles', 'Articles Practice 1', 'She is ___ honest person.', 'a', 'an', 'the', 'no article', 'B', '"Honest" starts with a vowel sound (the h is silent), so we use "an".'],
    [1, 'Articles', 'Articles Practice 1', 'I saw ___ elephant at the zoo.', 'a', 'an', 'the', 'no article', 'B', 'Use "an" before a vowel sound.'],
    [2, 'Tenses', 'Tenses Practice 1', 'By the time we arrived, the film ___.', 'started', 'has started', 'had started', 'starts', 'C', 'Past perfect for the earlier of two past actions.'],
  ]
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = [{ wch: 7 }, { wch: 20 }, { wch: 24 }, { wch: 48 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 15 }, { wch: 60 }]
  const guide = XLSX.utils.aoa_to_sheet([
    ['Column', 'What to enter'],
    ['Level', '1, 2 or 3 (or Beginner / Intermediate / Advanced)'],
    ['Module', MODULES.map(m => m.title).join(' / ')],
    ['Exam Title', 'Rows with the same Level + Module + Exam Title become one exam (aim for 20–25 rows per exam)'],
    ['Question', 'The question text. Use ___ for the blank.'],
    ['Option A–D', 'At least two options; leave C/D empty for fewer options'],
    ['Correct Answer', 'The letter (A, B, C or D) — or the exact text of the correct option'],
    ['Explanation', 'Shown to the student after they answer (recommended)'],
    ['', ''],
    ['Re-uploading', 'An exam with the same Level + Module + Title is replaced (or skipped — you choose when uploading)'],
  ])
  guide['!cols'] = [{ wch: 16 }, { wch: 100 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Questions')
  XLSX.utils.book_append_sheet(wb, guide, 'How to fill')
  XLSX.writeFile(wb, 'grammar-exam-template.xlsx')
}

const parseLevel = (v: unknown): number | null => {
  const s = String(v ?? '').trim().toLowerCase()
  if (!s) return null
  const n = Number(s.replace(/^level\s*/, ''))
  if ([1, 2, 3].includes(n)) return n
  const byName = LEVELS.find(l => l.name.toLowerCase() === s)
  return byName ? byName.id : null
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
const parseModule = (v: unknown): ModuleKey | null => {
  const s = norm(String(v ?? ''))
  const m = MODULES.find(x => norm(x.key) === s || norm(x.title) === s)
  return m ? m.key : null
}

/** Sheet rows → exams grouped by level + module + title, plus row errors. */
const parseSheet = (rows: unknown[][]): { exams: UploadExam[]; errors: string[] } => {
  const errors: string[] = []
  const map = new Map<string, UploadExam>()
  const header = (rows[0] ?? []).map(h => String(h ?? '').trim().toLowerCase())
  const col = (name: string, fallback: number) => {
    const i = header.indexOf(name.toLowerCase())
    return i >= 0 ? i : fallback
  }
  const c = {
    level: col('Level', 0), module: col('Module', 1), title: col('Exam Title', 2), q: col('Question', 3),
    opts: ['Option A', 'Option B', 'Option C', 'Option D', 'Option E', 'Option F'].map((h, i) => col(h, i < 4 ? 4 + i : -1)),
    answer: col('Correct Answer', 8), explain: col('Explanation', 9),
  }
  const cell = (r: unknown[], i: number) => (i < 0 ? '' : String(r[i] ?? '').trim())

  rows.slice(1).forEach((r, idx) => {
    const rowNo = idx + 2
    if (!r || r.every(v => String(v ?? '').trim() === '')) return
    const levelId = parseLevel(r[c.level])
    const moduleKey = parseModule(r[c.module])
    const title = cell(r, c.title)
    const q = cell(r, c.q)
    const options = c.opts.map(i => cell(r, i)).filter(Boolean)
    const ans = cell(r, c.answer)
    let answer = -1
    if (/^[a-f]$/i.test(ans)) answer = OPTION_LETTERS.indexOf(ans.toUpperCase())
    else if (ans) answer = options.findIndex(o => o.toLowerCase() === ans.toLowerCase())

    const problems: string[] = []
    if (!levelId) problems.push('level must be 1, 2 or 3')
    if (!moduleKey) problems.push(`unknown module "${cell(r, c.module)}"`)
    if (!title) problems.push('exam title is empty')
    if (!q) problems.push('question is empty')
    if (options.length < 2) problems.push('needs at least 2 options')
    if (answer < 0 || answer >= options.length) problems.push(`correct answer "${ans}" does not match an option`)
    if (problems.length) { errors.push(`Row ${rowNo}: ${problems.join('; ')}`); return }

    const key = `${levelId}|${moduleKey}|${title.toLowerCase()}`
    if (!map.has(key)) map.set(key, { levelId: levelId!, moduleKey: moduleKey!, title, questions: [] })
    map.get(key)!.questions.push({ q, options, answer, explain: cell(r, c.explain) })
  })
  return { exams: [...map.values()], errors }
}

// ---------- page ----------
const GrammarExamsAdmin = () => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = `${baseURL}/api/eklavadmin/grammar-exams`
  const headers = { Authorization: `Bearer ${user?.token}` }
  const jsonHeaders = { ...headers, 'Content-Type': 'application/json' }

  const [exams, setExams] = useState<ExamSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [moduleFilter, setModuleFilter] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  // upload
  const [upload, setUpload] = useState<{ fileName: string; exams: UploadExam[]; errors: string[] } | null>(null)
  const [uploadMode, setUploadMode] = useState<'replace' | 'skip'>('replace')
  const [uploading, setUploading] = useState(false)

  // editor
  const [draft, setDraft] = useState<ExamDraft | null>(null)
  const [draftLoading, setDraftLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftError, setDraftError] = useState('')

  // delete
  const [deleteExam, setDeleteExam] = useState<ExamSummary | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await fetch(api, { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not load exams')
      setExams(data.exams || [])
    } catch (e: any) {
      setLoadError(e.message || 'Could not load exams')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const flash = (tone: 'success' | 'error', text: string) => {
    setNotice({ tone, text })
    window.setTimeout(() => setNotice(n => (n?.text === text ? null : n)), 5000)
  }

  // ---- derived ----
  const active = exams.filter(e => e.isActive)
  const totalQuestions = exams.reduce((n, e) => n + e.questionCount, 0)
  const countFor = (levelId: number, key: string) => active.filter(e => e.levelId === levelId && e.moduleKey === key).length
  const cellsOnTarget = LEVELS.reduce((n, l) => n + MODULES.filter(m => countFor(l.id, m.key) >= TARGET_EXAMS).length, 0)

  const visible = useMemo(() => {
    const s = search.trim().toLowerCase()
    return exams.filter(e =>
      (!levelFilter || e.levelId === Number(levelFilter)) &&
      (!moduleFilter || e.moduleKey === moduleFilter) &&
      (!s || e.title.toLowerCase().includes(s)),
    )
  }, [exams, levelFilter, moduleFilter, search])

  // ---- upload ----
  const onFile = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target?.result as ArrayBuffer), { type: 'array' })
        const sheet = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' })
        const parsed = parseSheet(rows)
        if (!parsed.exams.length && !parsed.errors.length) parsed.errors.push('The first sheet has no question rows.')
        setUpload({ fileName: file.name, ...parsed })
      } catch {
        flash('error', 'Could not read that file. Upload an .xlsx made from the template.')
      }
    }
    reader.readAsArrayBuffer(file)
  }

  const existsAlready = (u: UploadExam) =>
    exams.some(e => e.levelId === u.levelId && e.moduleKey === u.moduleKey && e.title.toLowerCase() === u.title.toLowerCase())

  const confirmUpload = async () => {
    if (!upload?.exams.length) return
    setUploading(true)
    try {
      const res = await fetch(`${api}/bulk`, { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ exams: upload.exams, mode: uploadMode }) })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Upload failed')
      setUpload(null)
      flash('success', `Upload done: ${data.created} new exam${data.created === 1 ? '' : 's'}, ${data.updated} replaced, ${data.skipped} skipped.`)
      load()
    } catch (e: any) {
      flash('error', e.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  // ---- editor ----
  const openNew = () => {
    const levelId = Number(levelFilter) || 1
    const moduleKey = (moduleFilter || 'parts-of-speech') as ModuleKey
    const n = exams.filter(e => e.levelId === levelId && e.moduleKey === moduleKey).length
    setDraftError('')
    setDraft({ levelId, moduleKey, title: `${moduleTitle(moduleKey)} Practice ${n + 1}`, order: n + 1, isActive: true, questions: [blankQuestion()] })
  }

  const openEdit = async (e: ExamSummary) => {
    setDraftError('')
    setDraftLoading(true)
    setDraft({ _id: e._id, levelId: e.levelId, moduleKey: e.moduleKey, title: e.title, order: e.order, isActive: e.isActive, questions: [] })
    try {
      const res = await fetch(`${api}/${e._id}`, { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not load the exam')
      const x = data.exam
      setDraft({
        _id: x._id, levelId: x.levelId, moduleKey: x.moduleKey, title: x.title, order: x.order ?? 0, isActive: x.isActive,
        questions: (x.questions || []).map((q: Question) => ({ q: q.q, options: [...q.options], answer: q.answer, explain: q.explain || '' })),
      })
    } catch (err: any) {
      setDraftError(err.message || 'Could not load the exam')
    } finally {
      setDraftLoading(false)
    }
  }

  const setQ = (i: number, patch: Partial<Question>) =>
    setDraft(d => (d ? { ...d, questions: d.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) } : d))

  const validateDraft = (d: ExamDraft): string => {
    if (!d.title.trim()) return 'Give the exam a title.'
    if (!d.questions.length) return 'Add at least one question.'
    for (let i = 0; i < d.questions.length; i++) {
      const q = d.questions[i]
      const filled = q.options.map(o => o.trim()).filter(Boolean)
      if (!q.q.trim()) return `Question ${i + 1}: the question text is empty.`
      if (filled.length < 2) return `Question ${i + 1}: fill at least two options.`
      if (!q.options[q.answer]?.trim()) return `Question ${i + 1}: the correct answer points to an empty option.`
    }
    return ''
  }

  const saveDraft = async () => {
    if (!draft) return
    const err = validateDraft(draft)
    if (err) { setDraftError(err); return }
    // Drop empty options but keep the correct answer pointing at the same text.
    const questions = draft.questions.map(q => {
      const keep = q.options.map((o, i) => ({ o: o.trim(), i })).filter(x => x.o)
      return { q: q.q.trim(), options: keep.map(x => x.o), answer: keep.findIndex(x => x.i === q.answer), explain: q.explain.trim() }
    })
    setSaving(true)
    setDraftError('')
    try {
      const body = JSON.stringify({ levelId: draft.levelId, moduleKey: draft.moduleKey, title: draft.title.trim(), order: draft.order, isActive: draft.isActive, questions })
      const res = await fetch(draft._id ? `${api}/${draft._id}` : api, { method: draft._id ? 'PUT' : 'POST', headers: jsonHeaders, body })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save')
      flash('success', `"${draft.title.trim()}" saved with ${questions.length} question${questions.length === 1 ? '' : 's'}.`)
      setDraft(null)
      load()
    } catch (e: any) {
      setDraftError(e.message || 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (e: ExamSummary) => {
    setExams(list => list.map(x => (x._id === e._id ? { ...x, isActive: !e.isActive } : x)))
    try {
      const res = await fetch(`${api}/${e._id}/active`, { method: 'PATCH', headers: jsonHeaders, body: JSON.stringify({ isActive: !e.isActive }) })
      if (!res.ok) throw new Error()
    } catch {
      setExams(list => list.map(x => (x._id === e._id ? { ...x, isActive: e.isActive } : x)))
      flash('error', 'Could not change the status.')
    }
  }

  const confirmDelete = async () => {
    if (!deleteExam) return
    setDeleting(true)
    try {
      const res = await fetch(`${api}/${deleteExam._id}`, { method: 'DELETE', headers })
      if (!res.ok) throw new Error()
      setExams(list => list.filter(x => x._id !== deleteExam._id))
      setDeleteExam(null)
    } catch {
      flash('error', 'Could not delete the exam.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AdminPage className="gex-page">
      <PageMetaData title="Grammar Exam Bank" />
      <PageHeader
        icon={FaSpellCheck}
        title="Grammar Exam Bank"
        subtitle={`English Practice → Grammar. Aim for ${TARGET_EXAMS}–6 exams of 20–25 questions in every module of every level.`}
        actions={
          <>
            <button type="button" className="aui-btn" onClick={downloadTemplate}><FaDownload size={11} /> Excel template</button>
            <label className="aui-btn aui-btn-soft gex-file">
              <FaFileExcel size={12} /> Upload Excel
              <input type="file" accept=".xlsx,.xls" onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <button type="button" className="aui-btn aui-btn-primary" onClick={openNew}><FaPlus size={11} /> New exam</button>
          </>
        }
      />

      {notice && (
        <div className={`aui-alert ${notice.tone === 'success' ? 'aui-alert-success' : ''} gex-notice`}>
          {notice.tone === 'success' ? <FaCheckCircle /> : <FaExclamationTriangle />}
          <span>{notice.text}</span>
        </div>
      )}

      <StatCards
        loading={loading}
        items={[
          { label: 'Exams', value: exams.length, icon: FaLayerGroup, tone: 'orange', hint: `${active.length} active` },
          { label: 'Questions', value: totalQuestions.toLocaleString('en-IN'), icon: FaListOl, tone: 'blue', hint: exams.length ? `avg ${Math.round(totalQuestions / exams.length)} per exam` : '—' },
          { label: 'Modules on target', value: `${cellsOnTarget} / 18`, icon: FaCheckCircle, tone: 'green', hint: `${TARGET_EXAMS}+ active exams` },
          { label: 'Hidden', value: exams.length - active.length, icon: FaEye, tone: 'amber', hint: 'switched off for students' },
        ]}
      />

      {/* Coverage grid */}
      <div className="aui-card gex-cover">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Coverage</h3>
            <p>Active exams per module. Click a cell to filter the list below. Students also get one built-in quick-check per module.</p>
          </div>
        </div>
        <div className="gex-grid">
          <div className="gex-grid-head" />
          {MODULES.map(m => <div key={m.key} className="gex-grid-head">{m.title}</div>)}
          {LEVELS.map(l => (
            <div key={l.id} className="gex-grid-row">
              <div className="gex-grid-level" style={{ ['--lc' as any]: l.color }}><span>Level {l.id}</span>{l.name}</div>
              {MODULES.map(m => {
                const n = countFor(l.id, m.key)
                const on = levelFilter === String(l.id) && moduleFilter === m.key
                const tone = n >= TARGET_EXAMS ? 'ok' : n > 0 ? 'part' : 'none'
                return (
                  <button
                    key={m.key}
                    type="button"
                    className={`gex-cell is-${tone}${on ? ' is-on' : ''}`}
                    onClick={() => { if (on) { setLevelFilter(''); setModuleFilter('') } else { setLevelFilter(String(l.id)); setModuleFilter(m.key) } }}
                    title={`${l.name} · ${m.title}: ${n} active exam${n === 1 ? '' : 's'}`}
                  >
                    <b>{n}</b><small>/ {TARGET_EXAMS}</small>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Exam list */}
      <div className="aui-card">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Exams</h3>
            <p>{loading ? 'Loading…' : <><b>{visible.length}</b> of {exams.length} shown</>}</p>
          </div>
          <div className="aui-toolbar-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Search exam title…" />
            <AdminSelect label="Level" value={levelFilter} onChange={setLevelFilter}
              options={[{ value: '', label: 'All levels' }, ...LEVELS.map(l => ({ value: String(l.id), label: `Level ${l.id} · ${l.name}` }))]} />
            <AdminSelect label="Module" value={moduleFilter} onChange={setModuleFilter}
              options={[{ value: '', label: 'All modules' }, ...MODULES.map(m => ({ value: m.key, label: m.title }))]} />
          </div>
        </div>

        {loading ? (
          <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading exams…</p></div>
        ) : loadError ? (
          <EmptyState icon={FaExclamationTriangle} title="Could not load exams" text={loadError} action={<button type="button" className="aui-btn" onClick={load}>Try again</button>} />
        ) : exams.length === 0 ? (
          <EmptyState icon={FaSpellCheck} title="No exams yet" text="Download the Excel template, fill in the questions and upload it — or create an exam here."
            action={<button type="button" className="aui-btn aui-btn-primary" onClick={downloadTemplate}><FaDownload size={11} /> Excel template</button>} />
        ) : visible.length === 0 ? (
          <EmptyState icon={FaSearch} title="No exams match" text="Try a different level, module or title."
            action={<button type="button" className="aui-btn" onClick={() => { setSearch(''); setLevelFilter(''); setModuleFilter('') }}>Clear filters</button>} />
        ) : (
          <div className="aui-table-scroll">
            <table className="aui-table">
              <thead>
                <tr><th>#</th><th>Exam</th><th>Level</th><th>Module</th><th>Questions</th><th>Updated</th><th>Status</th><th className="text-end">Actions</th></tr>
              </thead>
              <tbody>
                {visible.map((e, i) => {
                  const lvl = LEVELS.find(l => l.id === e.levelId)
                  return (
                    <tr key={e._id} className={e.isActive ? '' : 'gex-off'}>
                      <td className="aui-num">{i + 1}</td>
                      <td><button type="button" className="gex-title" onClick={() => openEdit(e)}>{e.title}</button></td>
                      <td><span className="gex-level" style={{ ['--lc' as any]: lvl?.color }}>L{e.levelId} · {lvl?.name}</span></td>
                      <td>{moduleTitle(e.moduleKey)}</td>
                      <td>
                        <span className={`aui-badge ${e.questionCount >= TARGET_QUESTIONS ? 'aui-badge-green' : 'aui-badge-amber'}`}>{e.questionCount}</span>
                      </td>
                      <td className="gex-muted">{new Date(e.updatedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                      <td>
                        <label className="gex-switch" title={e.isActive ? 'Active: students see this exam' : 'Hidden from students'}>
                          <input type="checkbox" checked={e.isActive} onChange={() => toggleActive(e)} />
                          <span className="aui-toggle-track" />
                          <span>{e.isActive ? 'Active' : 'Off'}</span>
                        </label>
                      </td>
                      <td className="text-end">
                        <div className="gex-actions">
                          <button type="button" className="aui-icon-btn" title="Edit" aria-label="Edit" onClick={() => openEdit(e)}><FaEdit size={11} /></button>
                          <button type="button" className="aui-icon-btn gex-del" title="Delete" aria-label="Delete" onClick={() => setDeleteExam(e)}><FaTrash size={11} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload preview */}
      <Modal show={!!upload} onHide={() => !uploading && setUpload(null)} centered size="lg" scrollable contentClassName="aui-modal" backdropClassName="aui-backdrop">
        {upload && (
          <>
            <div className="aui-modal-head">
              <span className="gex-head-icon"><FaFileExcel /></span>
              <div>
                <h3>Check the upload</h3>
                <p>{upload.fileName} · {upload.exams.length} exam{upload.exams.length === 1 ? '' : 's'} · {upload.exams.reduce((n, e) => n + e.questions.length, 0)} questions</p>
              </div>
            </div>
            <div className="aui-modal-body">
              {upload.errors.length > 0 && (
                <div className="aui-alert gex-errors">
                  <FaExclamationTriangle />
                  <div>
                    <b>{upload.errors.length} row{upload.errors.length === 1 ? '' : 's'} will be left out:</b>
                    <ul>{upload.errors.slice(0, 12).map((er, i) => <li key={i}>{er}</li>)}</ul>
                    {upload.errors.length > 12 && <small>…and {upload.errors.length - 12} more</small>}
                  </div>
                </div>
              )}
              {upload.exams.length > 0 && (
                <>
                  <table className="aui-table gex-preview">
                    <thead><tr><th>Exam</th><th>Level</th><th>Module</th><th>Questions</th><th /></tr></thead>
                    <tbody>
                      {upload.exams.map((u, i) => (
                        <tr key={i}>
                          <td>{u.title}</td>
                          <td>L{u.levelId} · {levelName(u.levelId)}</td>
                          <td>{moduleTitle(u.moduleKey)}</td>
                          <td><span className={`aui-badge ${u.questions.length >= TARGET_QUESTIONS ? 'aui-badge-green' : 'aui-badge-amber'}`}>{u.questions.length}</span></td>
                          <td>{existsAlready(u) ? <span className="aui-badge aui-badge-blue">exists</span> : <span className="aui-badge aui-badge-muted">new</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {upload.exams.some(existsAlready) && (
                    <div className="gex-mode">
                      <span>Exams that already exist:</span>
                      <label><input type="radio" checked={uploadMode === 'replace'} onChange={() => setUploadMode('replace')} /> Replace their questions</label>
                      <label><input type="radio" checked={uploadMode === 'skip'} onChange={() => setUploadMode('skip')} /> Skip them</label>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="aui-modal-foot">
              <button type="button" className="aui-btn" onClick={() => setUpload(null)} disabled={uploading}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={confirmUpload} disabled={uploading || !upload.exams.length}>
                {uploading ? <FaSpinner className="aui-spin" /> : <FaCheckCircle size={11} />} Upload {upload.exams.length} exam{upload.exams.length === 1 ? '' : 's'}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* Editor */}
      <Modal show={!!draft} onHide={() => !saving && setDraft(null)} centered size="xl" scrollable contentClassName="aui-modal" backdropClassName="aui-backdrop">
        {draft && (
          <>
            <div className="aui-modal-head">
              <span className="gex-head-icon"><FaSpellCheck /></span>
              <div>
                <h3>{draft._id ? 'Edit exam' : 'New exam'}</h3>
                <p>{levelName(draft.levelId)} · {moduleTitle(draft.moduleKey)} · {draft.questions.length} question{draft.questions.length === 1 ? '' : 's'}</p>
              </div>
            </div>
            <div className="aui-modal-body">
              {draftLoading ? (
                <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading questions…</p></div>
              ) : (
                <>
                  <div className="gex-meta">
                    <div className="aui-field gex-meta-title">
                      <label className="aui-label">Exam title</label>
                      <input className="aui-input" value={draft.title} maxLength={120} onChange={e => setDraft({ ...draft, title: e.target.value })} />
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Level</label>
                      <select className="aui-input" value={draft.levelId} onChange={e => setDraft({ ...draft, levelId: Number(e.target.value) })}>
                        {LEVELS.map(l => <option key={l.id} value={l.id}>Level {l.id} · {l.name}</option>)}
                      </select>
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Module</label>
                      <select className="aui-input" value={draft.moduleKey} onChange={e => setDraft({ ...draft, moduleKey: e.target.value as ModuleKey })}>
                        {MODULES.map(m => <option key={m.key} value={m.key}>{m.title}</option>)}
                      </select>
                    </div>
                    <div className="aui-field gex-meta-order">
                      <label className="aui-label">Order</label>
                      <input className="aui-input" type="number" min={0} value={draft.order} onChange={e => setDraft({ ...draft, order: Number(e.target.value) || 0 })} />
                    </div>
                    <label className="gex-switch gex-meta-active">
                      <input type="checkbox" checked={draft.isActive} onChange={e => setDraft({ ...draft, isActive: e.target.checked })} />
                      <span className="aui-toggle-track" />
                      <span>{draft.isActive ? 'Active' : 'Off'}</span>
                    </label>
                  </div>

                  <div className="gex-qs">
                    {draft.questions.map((q, i) => (
                      <div key={i} className="gex-q">
                        <div className="gex-q-head">
                          <span className="gex-q-no">Q{i + 1}</span>
                          <textarea className="aui-input" rows={2} placeholder="Question text — use ___ for the blank" value={q.q} onChange={e => setQ(i, { q: e.target.value })} />
                          <button type="button" className="aui-icon-btn gex-del" title="Remove question" aria-label="Remove question"
                            onClick={() => setDraft({ ...draft, questions: draft.questions.filter((_, j) => j !== i) })}><FaTimes size={11} /></button>
                        </div>
                        <div className="gex-opts">
                          {q.options.map((o, oi) => (
                            <label key={oi} className={`gex-opt${q.answer === oi ? ' is-correct' : ''}`} title="Select the correct answer">
                              <input type="radio" name={`ans-${i}`} checked={q.answer === oi} onChange={() => setQ(i, { answer: oi })} />
                              <span className="gex-opt-letter">{OPTION_LETTERS[oi]}</span>
                              <input className="aui-input" value={o} placeholder={`Option ${OPTION_LETTERS[oi]}${oi > 1 ? ' (optional)' : ''}`}
                                onChange={e => setQ(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} />
                            </label>
                          ))}
                        </div>
                        <input className="aui-input gex-explain" value={q.explain} placeholder="Explanation shown after answering (recommended)" onChange={e => setQ(i, { explain: e.target.value })} />
                      </div>
                    ))}
                  </div>
                  <button type="button" className="aui-btn gex-add" onClick={() => setDraft({ ...draft, questions: [...draft.questions, blankQuestion()] })}>
                    <FaPlus size={10} /> Add question
                  </button>
                </>
              )}
            </div>
            <div className="aui-modal-foot gex-foot">
              {draftError ? <span className="gex-err"><FaExclamationTriangle /> {draftError}</span> : <span className="gex-muted">The radio button marks the correct answer.</span>}
              <button type="button" className="aui-btn" onClick={() => setDraft(null)} disabled={saving}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={saveDraft} disabled={saving || draftLoading}>
                {saving ? <FaSpinner className="aui-spin" /> : <FaSave size={11} />} Save exam
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* Delete */}
      <Modal show={!!deleteExam} onHide={() => !deleting && setDeleteExam(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-head">
          <span className="gex-head-icon gex-head-danger"><FaTrash /></span>
          <div>
            <h3>Delete this exam?</h3>
            <p>{deleteExam?.title}</p>
          </div>
        </div>
        <div className="aui-modal-body">
          <p className="gex-modal-text">Its {deleteExam?.questionCount} questions are removed for good. Students' past scores stay, but the exam disappears from their list. To hide it and keep it, switch it off instead.</p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" onClick={() => setDeleteExam(null)} disabled={deleting}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Delete
          </button>
        </div>
      </Modal>

      <style>{GEX_CSS}</style>
    </AdminPage>
  )
}

const GEX_CSS = `
  .gex-file { position: relative; cursor: pointer; margin: 0; }
  .gex-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
  .gex-notice { margin-bottom: 1rem; }
  .gex-cover { margin: 1rem 0; }
  .gex-grid { display: grid; grid-template-columns: 150px repeat(6, minmax(0, 1fr)); gap: 8px; padding: 0.4rem 1.1rem 1.1rem; }
  .gex-grid-row { display: contents; }
  .gex-grid-head { color: #9da2a8; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; text-align: center; align-self: end; }
  .gex-grid-level { display: flex; flex-direction: column; justify-content: center; padding-left: 10px; border-left: 3px solid var(--lc); color: #eceef0; font-size: 0.84rem; font-weight: 700; }
  .gex-grid-level span { color: var(--lc); font-size: 0.66rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; }
  .gex-cell { display: flex; align-items: baseline; justify-content: center; gap: 3px; padding: 12px 6px; border: 1px solid #2c3034; border-radius: 10px; background: #111315; color: #eceef0; cursor: pointer; transition: border-color .15s, background .15s; }
  .gex-cell b { font-size: 1.25rem; font-weight: 800; }
  .gex-cell small { color: #6b7280; font-size: 0.72rem; }
  .gex-cell.is-none b { color: #fb737a; }
  .gex-cell.is-part b { color: #fbbf24; }
  .gex-cell.is-ok b { color: #45dd75; }
  .gex-cell:hover { border-color: #454a50; }
  .gex-cell.is-on { border-color: #ff7a00; background: rgba(255,122,0,0.08); }
  .gex-title { padding: 0; border: 0; background: none; color: #eceef0; font-weight: 650; text-align: left; cursor: pointer; }
  .gex-title:hover { color: #ff9a3c; }
  .gex-level { display: inline-flex; align-items: center; gap: 6px; color: #d1d5db; font-size: 0.8rem; white-space: nowrap; }
  .gex-level::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--lc); }
  .gex-muted { color: #858a90; font-size: 0.78rem; }
  .gex-off td { opacity: 0.55; }
  .gex-off td:nth-last-child(-n+2) { opacity: 1; }
  .gex-actions { display: inline-flex; gap: 6px; }
  .gex-switch { position: relative; display: inline-flex; align-items: center; gap: 7px; margin: 0; color: #9da2a8; font-size: 0.72rem; font-weight: 650; cursor: pointer; }
  .gex-switch input { position: absolute; opacity: 0; pointer-events: none; }
  .gex-switch .aui-toggle-track { margin-top: 0; }
  .gex-switch input:checked + .aui-toggle-track { background: #31c45e; }
  .gex-switch input:checked + .aui-toggle-track::after { background: #fff; transform: translateX(16px); }
  .gex-switch input:checked ~ span:last-child { color: #45dd75; }
  .gex-switch span:last-child { min-width: 36px; }
  .gex-del:hover { border-color: rgba(251,95,103,0.55) !important; color: #fb737a !important; }
  .gex-head-icon { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 10px; background: rgba(255,122,0,0.12); color: #ff9a3c; }
  .gex-head-danger { background: rgba(251,95,103,0.12); color: #fb737a; }
  .gex-modal-text { margin: 0; color: #c4c8cc; font-size: 0.86rem; line-height: 1.55; }
  .gex-errors { align-items: flex-start; margin-bottom: 1rem; }
  .gex-errors ul { margin: 6px 0 0; padding-left: 18px; font-size: 0.8rem; }
  .gex-preview td, .gex-preview th { font-size: 0.82rem; }
  .gex-mode { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 1rem; padding: 0.75rem 1rem; border: 1px solid #2c3034; border-radius: 10px; color: #c4c8cc; font-size: 0.84rem; }
  .gex-mode label { display: inline-flex; align-items: center; gap: 6px; margin: 0; cursor: pointer; }
  .gex-meta { display: grid; grid-template-columns: 2fr 1fr 1fr 90px auto; gap: 12px; align-items: end; }
  .gex-meta .aui-field { margin-bottom: 0; }
  .gex-meta-active { margin-bottom: 10px !important; }
  .gex-qs { display: flex; flex-direction: column; gap: 12px; margin-top: 1.25rem; }
  .gex-q { padding: 12px; border: 1px solid #2c3034; border-radius: 12px; background: #111315; }
  .gex-q-head { display: flex; align-items: flex-start; gap: 10px; }
  .gex-q-head textarea { flex: 1; resize: vertical; min-height: 44px; }
  .gex-q-no { flex: 0 0 auto; min-width: 36px; padding: 6px 0; color: #ff9a3c; font-size: 0.8rem; font-weight: 800; }
  .gex-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 10px 0 8px 46px; }
  .gex-opt { position: relative; display: flex; align-items: center; gap: 8px; margin: 0; cursor: pointer; }
  .gex-opt input[type=radio] { position: absolute; opacity: 0; pointer-events: none; }
  .gex-opt-letter { display: grid; place-items: center; width: 28px; height: 28px; flex: 0 0 28px; border: 1px solid #3a3f45; border-radius: 50%; color: #9da2a8; font-size: 0.74rem; font-weight: 800; }
  .gex-opt.is-correct .gex-opt-letter { border-color: #31c45e; background: #31c45e; color: #fff; }
  .gex-opt.is-correct .aui-input { border-color: rgba(49,196,94,0.55); }
  .gex-explain { margin-left: 46px; width: calc(100% - 46px); font-size: 0.82rem; }
  .gex-add { margin-top: 12px; }
  .gex-foot { gap: 10px; }
  .gex-foot > span { margin-right: auto; font-size: 0.8rem; }
  .gex-err { display: inline-flex; align-items: center; gap: 6px; color: #fb737a; }
  @media (max-width: 900px) {
    .gex-grid { grid-template-columns: 110px repeat(6, minmax(52px, 1fr)); overflow-x: auto; }
    .gex-meta { grid-template-columns: 1fr 1fr; }
    .gex-opts { grid-template-columns: 1fr; margin-left: 0; }
    .gex-explain { margin-left: 0; width: 100%; }
  }
`

export default GrammarExamsAdmin
