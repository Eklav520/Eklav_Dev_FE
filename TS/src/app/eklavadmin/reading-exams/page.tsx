import { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaBookOpen, FaFileExcel, FaDownload, FaPlus, FaTrash, FaEdit, FaSpinner, FaCheckCircle,
  FaExclamationTriangle, FaSearch, FaLayerGroup, FaListOl, FaEyeSlash, FaTimes, FaSave, FaMagic, FaRobot,
} from 'react-icons/fa'
import * as XLSX from 'xlsx'
import PageMetaData from '@/components/PageMetaData'
import { useAuthContext } from '@/context/useAuthContext'
import { AdminPage, PageHeader, StatCards, SearchInput, AdminSelect, EmptyState } from '@/components/admin-ui'

/**
 * Reading exam bank — English Practice → Reading.
 * Each exam = one passage + its questions, for one level and topic. Students choose exams
 * level-wise (filtered by topic); each exam taken uses one monthly attempt.
 * Values must match the backend model (src/models/ReadingExam.js).
 */
const LEVELS = [
  { id: 'beginner', name: 'Beginner', short: 'B', color: '#45dd75', words: '100–130' },
  { id: 'intermediate', name: 'Intermediate', short: 'I', color: '#60a5fa', words: '130–170' },
  { id: 'advanced', name: 'Advanced', short: 'A', color: '#a78bfa', words: '170–220' },
] as const
type Level = (typeof LEVELS)[number]['id']
const TOPICS = [
  'Technology', 'Science', 'History', 'Sports', 'Business', 'Nature', 'Travel', 'Health', 'Culture',
  'Current Events', 'Politics', 'Economics', 'Psychology', 'Space Exploration', 'Environment',
  'Education', 'Artificial Intelligence', 'Law and Justice', 'Food and Cuisine', 'Arts and Literature',
]
const TARGET = 3          // live exams per level + topic
const MAX_UPLOAD = 100    // exams per Excel upload
const MIN_WORDS = 40
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

const levelName = (id: string) => LEVELS.find(l => l.id === id)?.name ?? id
const levelColor = (id: string) => LEVELS.find(l => l.id === id)?.color

type Question = { q: string; options: string[]; answer: number; explain: string }
type ExamSummary = { _id: string; level: Level; topic: string; title: string; order: number; isActive: boolean; source: string; words: number; questionCount: number; updatedAt: string }
type ExamDraft = { _id?: string; level: Level; topic: string; title: string; passage: string; order: number; isActive: boolean; questions: Question[] }
type UploadExam = { level: Level; topic: string; title: string; passage: string; questions: Question[] }

const blankQuestion = (): Question => ({ q: '', options: ['', '', '', ''], answer: 0, explain: '' })
const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length

// ---------- Excel ----------
const HEADERS = ['Level', 'Topic', 'Exam Title', 'Passage', 'Question', 'Option A', 'Option B', 'Option C', 'Option D', 'Correct Answer', 'Explanation']

const downloadTemplate = () => {
  const passage = 'Many cities in India now have bicycle-sharing schemes. A rider unlocks a cycle with a mobile app, uses it for a short trip and leaves it at any station. The schemes are cheap and reduce traffic on busy roads.\n\nHowever, they work best when cities build safe cycle lanes. Without them, many people feel that cycling next to buses and cars is too dangerous, so they choose other ways to travel.'
  const rows = [
    HEADERS,
    ['Beginner', 'Environment', 'Cycles for Everyone', passage, 'How does a rider unlock a cycle?', 'With a key', 'With a mobile app', 'With a card', 'With a coin', 'B', 'The passage says a rider unlocks a cycle "with a mobile app".'],
    ['Beginner', 'Environment', 'Cycles for Everyone', '', 'What is one benefit of the schemes?', 'They reduce traffic', 'They sell cycles', 'They build roads', 'They are free', 'A', 'The schemes "reduce traffic on busy roads".'],
    ['Beginner', 'Environment', 'Cycles for Everyone', '', 'Why do some people not cycle?', 'Cycles are costly', 'The app is slow', 'It feels dangerous', 'Stations are closed', 'C', 'Without cycle lanes, cycling next to buses and cars feels "too dangerous".'],
  ]
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = [{ wch: 13 }, { wch: 18 }, { wch: 24 }, { wch: 70 }, { wch: 40 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 55 }]
  const guide = XLSX.utils.aoa_to_sheet([
    ['Column', 'What to enter'],
    ['Level', 'Beginner / Intermediate / Advanced (or 1 / 2 / 3)'],
    ['Topic', TOPICS.join(' / ')],
    ['Exam Title', 'Rows with the same Level + Topic + Exam Title become one exam (one row per question). The title is shown above the passage.'],
    ['Passage', `FIRST row of each exam: the reading passage (at least ${MIN_WORDS} words). Separate paragraphs with a line break (Alt+Enter in Excel). Suggested length: ${LEVELS.map(l => `${l.name} ${l.words}`).join(', ')} words.`],
    ['Question', 'The question text'],
    ['Option A–D', 'At least two options'],
    ['Correct Answer', 'The letter (A–D) or the exact text of the correct option'],
    ['Explanation', 'Shown to the student after submitting (recommended)'],
    ['', ''],
    ['Limits', `Up to ${MAX_UPLOAD} exams per file. 8–10 questions per exam works well.`],
  ])
  guide['!cols'] = [{ wch: 16 }, { wch: 110 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Exams')
  XLSX.utils.book_append_sheet(wb, guide, 'How to fill')
  XLSX.writeFile(wb, 'reading-exam-template.xlsx')
}

const parseLevel = (v: unknown): Level | null => {
  const s = String(v ?? '').trim().toLowerCase().replace(/^level\s*/, '')
  if (s === '1') return 'beginner'
  if (s === '2') return 'intermediate'
  if (s === '3') return 'advanced'
  return (LEVELS.find(l => l.id === s)?.id ?? null) as Level | null
}
/** Accepts the stored value ("Law and Justice") or the student-page label ("Law & Justice", "Space"). */
const parseTopic = (v: unknown) => {
  const s = String(v ?? '').trim().toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ')
  return TOPICS.find(t => t.toLowerCase() === s) ?? (s === 'space' ? 'Space Exploration' : null)
}

const parseSheet = (rows: unknown[][]): { exams: UploadExam[]; errors: string[] } => {
  const errors: string[] = []
  const map = new Map<string, UploadExam & { firstRow: number }>()
  const header = (rows[0] ?? []).map(h => String(h ?? '').trim().toLowerCase())
  const col = (names: string[], fallback: number) => {
    const i = header.findIndex(h => names.some(n => h === n.toLowerCase()))
    return i >= 0 ? i : fallback
  }
  const c = {
    level: col(['Level'], 0), topic: col(['Topic', 'Category'], 1), title: col(['Exam Title', 'Title'], 2),
    passage: col(['Passage'], 3), q: col(['Question'], 4),
    opts: ['A', 'B', 'C', 'D', 'E', 'F'].map((l, i) => col([`Option ${l}`], i < 4 ? 5 + i : -1)),
    answer: col(['Correct Answer'], 9), explain: col(['Explanation'], 10),
  }
  const cell = (r: unknown[], i: number) => (i < 0 ? '' : String(r[i] ?? '').trim())

  rows.slice(1).forEach((r, idx) => {
    const rowNo = idx + 2
    if (!r || r.every(v => String(v ?? '').trim() === '')) return
    const level = parseLevel(r[c.level])
    const topic = parseTopic(r[c.topic])
    const title = cell(r, c.title)
    const q = cell(r, c.q)
    const options = c.opts.map(i => cell(r, i)).filter(Boolean)
    const ans = cell(r, c.answer)
    let answer = -1
    if (/^[a-f]$/i.test(ans)) answer = OPTION_LETTERS.indexOf(ans.toUpperCase())
    else if (ans) answer = options.findIndex(o => o.toLowerCase() === ans.toLowerCase())
    const problems: string[] = []
    if (!level) problems.push('level must be Beginner, Intermediate or Advanced')
    if (!topic) problems.push(`unknown topic "${cell(r, c.topic)}"`)
    if (!title) problems.push('exam title is empty')
    if (!q) problems.push('question is empty')
    if (options.length < 2) problems.push('needs at least 2 options')
    if (answer < 0 || answer >= options.length) problems.push(`correct answer "${ans}" does not match an option`)
    if (problems.length) { errors.push(`Row ${rowNo}: ${problems.join('; ')}`); return }
    const key = `${level}|${topic}|${title.toLowerCase()}`
    if (!map.has(key)) map.set(key, { level: level!, topic: topic!, title, passage: '', questions: [], firstRow: rowNo })
    const ex = map.get(key)!
    const passage = cell(r, c.passage)
    if (passage && !ex.passage) ex.passage = passage
    ex.questions.push({ q, options, answer, explain: cell(r, c.explain) })
  })
  const exams: UploadExam[] = []
  for (const ex of map.values()) {
    if (wordCount(ex.passage) < MIN_WORDS) { errors.push(`"${ex.title}" (row ${ex.firstRow}): the passage is missing or shorter than ${MIN_WORDS} words — this exam is left out`); continue }
    const { firstRow: _ignored, ...rest } = ex
    void _ignored
    exams.push(rest)
  }
  return { exams, errors }
}

// ---------- page ----------
const ReadingExamsAdmin = () => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = `${baseURL}/api/eklavadmin/reading-exams`
  const headers = { Authorization: `Bearer ${user?.token}` }
  const jsonHeaders = { ...headers, 'Content-Type': 'application/json' }

  const [exams, setExams] = useState<ExamSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [topicFilter, setTopicFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const [upload, setUpload] = useState<{ fileName: string; exams: UploadExam[]; errors: string[] } | null>(null)
  const [uploadMode, setUploadMode] = useState<'replace' | 'skip'>('replace')
  const [uploading, setUploading] = useState(false)

  const [gen, setGen] = useState<{ level: Level; topic: string; count: number; questionCount: number; publish: boolean } | null>(null)
  const [generating, setGenerating] = useState(false)
  const [genError, setGenError] = useState('')

  const [draft, setDraft] = useState<ExamDraft | null>(null)
  const [draftLoading, setDraftLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftError, setDraftError] = useState('')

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
    window.setTimeout(() => setNotice(n => (n?.text === text ? null : n)), 6000)
  }

  const active = exams.filter(e => e.isActive)
  const totalQuestions = exams.reduce((n, e) => n + e.questionCount, 0)
  const countFor = (level: string, topic: string) => active.filter(e => e.level === level && e.topic === topic).length
  const onTarget = LEVELS.reduce((n, l) => n + TOPICS.filter(t => countFor(l.id, t) >= TARGET).length, 0)
  const hidden = exams.length - active.length
  const perLevel = (level: string) => active.filter(e => e.level === level).length

  const visible = useMemo(() => {
    const s = search.trim().toLowerCase()
    return exams.filter(e =>
      (!levelFilter || e.level === levelFilter) &&
      (!topicFilter || e.topic === topicFilter) &&
      (!statusFilter || (statusFilter === 'active' ? e.isActive : !e.isActive)) &&
      (!s || e.title.toLowerCase().includes(s)),
    )
  }, [exams, levelFilter, topicFilter, statusFilter, search])

  // ---- upload ----
  const onFile = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target?.result as ArrayBuffer), { type: 'array' })
        const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' })
        const parsed = parseSheet(rows)
        if (!parsed.exams.length && !parsed.errors.length) parsed.errors.push('The first sheet has no question rows.')
        setUpload({ fileName: file.name, ...parsed })
      } catch {
        flash('error', 'Could not read that file. Upload an .xlsx made from the template.')
      }
    }
    reader.readAsArrayBuffer(file)
  }
  const existsAlready = (u: UploadExam) => exams.some(e => e.level === u.level && e.topic === u.topic && e.title.toLowerCase() === u.title.toLowerCase())

  const confirmUpload = async () => {
    if (!upload?.exams.length) return
    setUploading(true)
    try {
      const res = await fetch(`${api}/bulk`, { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ exams: upload.exams, mode: uploadMode }) })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Upload failed')
      setUpload(null)
      const failed = data.failed?.length ? ` ${data.failed.length} failed: ${data.failed.join(', ')}.` : ''
      flash(data.failed?.length ? 'error' : 'success', `Upload done: ${data.created} new, ${data.updated} updated, ${data.skipped} skipped.${failed}`)
      load()
    } catch (e: any) {
      flash('error', e.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  // ---- AI generate ----
  const openGenerate = () => {
    setGenError('')
    setGen({ level: (levelFilter || 'beginner') as Level, topic: topicFilter || 'Technology', count: 3, questionCount: 8, publish: false })
  }
  const runGenerate = async () => {
    if (!gen) return
    setGenerating(true)
    setGenError('')
    try {
      const res = await fetch(`${api}/generate`, { method: 'POST', headers: jsonHeaders, body: JSON.stringify(gen) })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Generation failed')
      setGen(null)
      flash('success', `${data.created.length} AI exam${data.created.length === 1 ? '' : 's'} created${gen.publish ? ' and published' : ' as hidden drafts — review and switch them on'}.${data.failed ? ` ${data.failed} could not be drafted.` : ''}`)
      if (!gen.publish) setStatusFilter('hidden')
      load()
    } catch (e: any) {
      setGenError(e.message || 'Generation failed')
    } finally {
      setGenerating(false)
    }
  }

  // ---- editor ----
  const openNew = () => {
    setDraftError('')
    setDraft({ level: (levelFilter || 'beginner') as Level, topic: topicFilter || 'Technology', title: '', passage: '', order: 0, isActive: true, questions: [blankQuestion()] })
  }
  const openEdit = async (e: ExamSummary) => {
    setDraftError('')
    setDraftLoading(true)
    setDraft({ _id: e._id, level: e.level, topic: e.topic, title: e.title, passage: '', order: e.order, isActive: e.isActive, questions: [] })
    try {
      const res = await fetch(`${api}/${e._id}`, { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not load the exam')
      const x = data.exam
      setDraft({
        _id: x._id, level: x.level, topic: x.topic, title: x.title, passage: x.passage,
        order: x.order ?? 0, isActive: x.isActive,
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
    if (wordCount(d.passage) < MIN_WORDS) return `The passage needs at least ${MIN_WORDS} words.`
    if (!d.questions.length) return 'Add at least one question.'
    for (let i = 0; i < d.questions.length; i++) {
      const q = d.questions[i]
      if (!q.q.trim()) return `Question ${i + 1}: the question text is empty.`
      if (q.options.filter(o => o.trim()).length < 2) return `Question ${i + 1}: fill at least two options.`
      if (!q.options[q.answer]?.trim()) return `Question ${i + 1}: the correct answer points to an empty option.`
    }
    return ''
  }

  const saveDraft = async () => {
    if (!draft) return
    const err = validateDraft(draft)
    if (err) { setDraftError(err); return }
    const questions = draft.questions.map(q => {
      const keep = q.options.map((o, i) => ({ o: o.trim(), i })).filter(x => x.o)
      return { q: q.q.trim(), options: keep.map(x => x.o), answer: keep.findIndex(x => x.i === q.answer), explain: q.explain.trim() }
    })
    setSaving(true)
    setDraftError('')
    try {
      const body = JSON.stringify({
        level: draft.level, topic: draft.topic, title: draft.title.trim(), passage: draft.passage.trim(),
        order: draft.order, isActive: draft.isActive, questions,
      })
      const res = await fetch(draft._id ? `${api}/${draft._id}` : api, { method: draft._id ? 'PUT' : 'POST', headers: jsonHeaders, body })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save')
      flash('success', `"${draft.title.trim()}" saved.`)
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

  const draftWords = draft ? wordCount(draft.passage) : 0
  const draftLevel = draft ? LEVELS.find(l => l.id === draft.level) : undefined

  return (
    <AdminPage className="rex-page">
      <PageMetaData title="Reading Exam Bank" />
      <PageHeader
        icon={FaBookOpen}
        title="Reading Exam Bank"
        subtitle={`English Practice → Reading. Passages with their questions — aim for ${TARGET}+ live exams in every topic of every level.`}
        actions={
          <>
            <button type="button" className="aui-btn" onClick={downloadTemplate}><FaDownload size={11} /> Excel template</button>
            <label className="aui-btn aui-btn-soft rex-file">
              <FaFileExcel size={12} /> Upload Excel
              <input type="file" accept=".xlsx,.xls" onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <button type="button" className="aui-btn aui-btn-soft" onClick={openGenerate}><FaMagic size={11} /> Generate with AI</button>
            <button type="button" className="aui-btn aui-btn-primary" onClick={openNew}><FaPlus size={11} /> New exam</button>
          </>
        }
      />

      {notice && (
        <div className={`aui-alert ${notice.tone === 'success' ? 'aui-alert-success' : ''} rex-notice`}>
          {notice.tone === 'success' ? <FaCheckCircle /> : <FaExclamationTriangle />}
          <span>{notice.text}</span>
        </div>
      )}

      <StatCards
        loading={loading}
        items={[
          { label: 'Exams', value: exams.length, icon: FaLayerGroup, tone: 'orange', hint: `${active.length} live · ${LEVELS.map(l => `${l.short} ${perLevel(l.id)}`).join(' · ')}` },
          { label: 'Questions', value: totalQuestions.toLocaleString('en-IN'), icon: FaListOl, tone: 'blue', hint: exams.length ? `avg ${Math.round(totalQuestions / exams.length)} per exam` : '—' },
          { label: 'Topics on target', value: `${onTarget} / ${LEVELS.length * TOPICS.length}`, icon: FaCheckCircle, tone: 'green', hint: `${TARGET}+ live exams per level` },
          { label: 'Hidden / drafts', value: hidden, icon: FaEyeSlash, tone: 'amber', hint: 'review, then switch on' },
        ]}
      />

      {/* Coverage */}
      <div className="aui-card rex-cover">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Coverage</h3>
            <p>Live exams per topic — Beginner / Intermediate / Advanced. Click a number to filter the list below.</p>
          </div>
          <div className="rex-legend">{LEVELS.map(l => <span key={l.id} style={{ ['--lc' as any]: l.color }}>{l.short} = {l.name}</span>)}</div>
        </div>
        <div className="rex-grid">
          {TOPICS.map(t => (
            <div key={t} className={`rex-topic ${topicFilter === t ? 'is-on' : ''}`}>
              <button type="button" className="rex-topic-name" onClick={() => { setTopicFilter(topicFilter === t && !levelFilter ? '' : t); setLevelFilter('') }}>{t}</button>
              <div className="rex-topic-cells">
                {LEVELS.map(l => {
                  const n = countFor(l.id, t)
                  const on = levelFilter === l.id && topicFilter === t
                  return (
                    <button key={l.id} type="button" className={`rex-cell is-${n >= TARGET ? 'ok' : n > 0 ? 'part' : 'none'}${on ? ' is-on' : ''}`}
                      title={`${l.name} · ${t}: ${n} live exam${n === 1 ? '' : 's'}`}
                      onClick={() => { if (on) { setLevelFilter(''); setTopicFilter('') } else { setLevelFilter(l.id); setTopicFilter(t) } }}>
                      <small style={{ color: l.color }}>{l.short}</small><b>{n}</b>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="aui-card">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Exams</h3>
            <p>{loading ? 'Loading…' : <><b>{visible.length}</b> of {exams.length} shown</>}</p>
          </div>
          <div className="aui-toolbar-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Search exam title…" />
            <AdminSelect label="Level" value={levelFilter} onChange={setLevelFilter} options={[{ value: '', label: 'All levels' }, ...LEVELS.map(l => ({ value: l.id, label: l.name }))]} />
            <AdminSelect label="Topic" value={topicFilter} onChange={setTopicFilter} options={[{ value: '', label: 'All topics' }, ...TOPICS.map(t => ({ value: t, label: t }))]} />
            <AdminSelect label="Status" value={statusFilter} onChange={setStatusFilter} options={[{ value: '', label: 'All statuses' }, { value: 'active', label: 'Live' }, { value: 'hidden', label: 'Hidden / drafts' }]} />
          </div>
        </div>

        {loading ? (
          <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading exams…</p></div>
        ) : loadError ? (
          <EmptyState icon={FaExclamationTriangle} title="Could not load exams" text={loadError} action={<button type="button" className="aui-btn" onClick={load}>Try again</button>} />
        ) : exams.length === 0 ? (
          <EmptyState icon={FaBookOpen} title="No reading exams yet" text="Generate a first batch with AI, upload an Excel file, or create an exam by hand."
            action={<button type="button" className="aui-btn aui-btn-primary" onClick={openGenerate}><FaMagic size={11} /> Generate with AI</button>} />
        ) : visible.length === 0 ? (
          <EmptyState icon={FaSearch} title="No exams match" text="Try a different level, topic, status or title."
            action={<button type="button" className="aui-btn" onClick={() => { setSearch(''); setLevelFilter(''); setTopicFilter(''); setStatusFilter('') }}>Clear filters</button>} />
        ) : (
          <div className="aui-table-scroll">
            <table className="aui-table">
              <thead>
                <tr><th>#</th><th>Exam</th><th>Level</th><th>Topic</th><th>Passage</th><th>Questions</th><th>Status</th><th className="text-end">Actions</th></tr>
              </thead>
              <tbody>
                {visible.map((e, i) => (
                  <tr key={e._id} className={e.isActive ? '' : 'rex-off'}>
                    <td className="aui-num">{i + 1}</td>
                    <td>
                      <button type="button" className="rex-title" onClick={() => openEdit(e)}>{e.title}</button>
                      <div className="rex-sub">
                        {e.source === 'ai' && <span className="aui-badge aui-badge-purple"><FaRobot size={9} /> AI</span>}
                        {e.source === 'excel' && <span className="aui-badge aui-badge-muted">Excel</span>}
                        {e.source === 'manual' && <span className="aui-badge aui-badge-muted">Manual</span>}
                      </div>
                    </td>
                    <td><span className="rex-level" style={{ ['--lc' as any]: levelColor(e.level) }}>{levelName(e.level)}</span></td>
                    <td>{e.topic}</td>
                    <td className="rex-words">{e.words} words</td>
                    <td><span className={`aui-badge ${e.questionCount >= 8 ? 'aui-badge-green' : 'aui-badge-amber'}`}>{e.questionCount}</span></td>
                    <td>
                      <label className="rex-switch" title={e.isActive ? 'Live: students see this exam' : 'Hidden from students'}>
                        <input type="checkbox" checked={e.isActive} onChange={() => toggleActive(e)} />
                        <span className="aui-toggle-track" />
                        <span>{e.isActive ? 'Live' : 'Off'}</span>
                      </label>
                    </td>
                    <td className="text-end">
                      <div className="rex-actions">
                        <button type="button" className="aui-icon-btn" title="Edit" aria-label="Edit" onClick={() => openEdit(e)}><FaEdit size={11} /></button>
                        <button type="button" className="aui-icon-btn rex-del" title="Delete" aria-label="Delete" onClick={() => setDeleteExam(e)}><FaTrash size={11} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate with AI */}
      <Modal show={!!gen} onHide={() => !generating && setGen(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        {gen && (
          <>
            <div className="aui-modal-head">
              <span className="rex-head-icon"><FaMagic /></span>
              <div><h3>Generate exams with AI</h3><p>Passage, questions and explanations — ready to review</p></div>
            </div>
            <div className="aui-modal-body">
              <div className="aui-field-row">
                <div className="aui-field">
                  <label className="aui-label">Level</label>
                  <select className="aui-input" value={gen.level} onChange={e => setGen({ ...gen, level: e.target.value as Level })}>
                    {LEVELS.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
                <div className="aui-field">
                  <label className="aui-label">Topic</label>
                  <select className="aui-input" value={gen.topic} onChange={e => setGen({ ...gen, topic: e.target.value })}>
                    {TOPICS.map(t => <option key={t} value={t}>{t} ({countFor(gen.level, t)} live)</option>)}
                  </select>
                </div>
                <div className="aui-field">
                  <label className="aui-label">How many exams</label>
                  <select className="aui-input" value={gen.count} onChange={e => setGen({ ...gen, count: Number(e.target.value) })}>
                    {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div className="aui-field">
                  <label className="aui-label">Questions per exam</label>
                  <select className="aui-input" value={gen.questionCount} onChange={e => setGen({ ...gen, questionCount: Number(e.target.value) })}>
                    {[5, 6, 8, 10, 12].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>
              <label className="aui-toggle">
                <input type="checkbox" checked={gen.publish} onChange={e => setGen({ ...gen, publish: e.target.checked })} />
                <span className="aui-toggle-track" />
                <span><strong>Publish immediately</strong><small>Off (recommended): exams are saved hidden so you can check them first.</small></span>
              </label>
              {generating && <p className="rex-wait"><FaSpinner className="aui-spin" /> Writing {gen.count} exam{gen.count === 1 ? '' : 's'} — about 10 seconds each. Keep this window open.</p>}
              {genError && <p className="rex-err"><FaExclamationTriangle /> {genError}</p>}
            </div>
            <div className="aui-modal-foot">
              <button type="button" className="aui-btn" onClick={() => setGen(null)} disabled={generating}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={runGenerate} disabled={generating}>
                {generating ? <FaSpinner className="aui-spin" /> : <FaMagic size={11} />} Generate {gen.count}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* Upload preview */}
      <Modal show={!!upload} onHide={() => !uploading && setUpload(null)} centered size="lg" scrollable contentClassName="aui-modal" backdropClassName="aui-backdrop">
        {upload && (
          <>
            <div className="aui-modal-head">
              <span className="rex-head-icon"><FaFileExcel /></span>
              <div>
                <h3>Check the upload</h3>
                <p>{upload.fileName} · {upload.exams.length} exam{upload.exams.length === 1 ? '' : 's'} · {upload.exams.reduce((n, e) => n + e.questions.length, 0)} questions</p>
              </div>
            </div>
            <div className="aui-modal-body">
              {upload.errors.length > 0 && (
                <div className="aui-alert rex-errors">
                  <FaExclamationTriangle />
                  <div>
                    <b>{upload.errors.length} problem{upload.errors.length === 1 ? '' : 's'} — these rows/exams will be left out:</b>
                    <ul>{upload.errors.slice(0, 12).map((er, i) => <li key={i}>{er}</li>)}</ul>
                    {upload.errors.length > 12 && <small>…and {upload.errors.length - 12} more</small>}
                  </div>
                </div>
              )}
              {upload.exams.length > MAX_UPLOAD && (
                <div className="aui-alert rex-errors"><FaExclamationTriangle /><span>This file has {upload.exams.length} exams. Upload at most {MAX_UPLOAD} at a time — split the file.</span></div>
              )}
              {upload.exams.length > 0 && (
                <>
                  <table className="aui-table rex-preview">
                    <thead><tr><th>Exam</th><th>Level</th><th>Topic</th><th>Passage</th><th>Questions</th><th /></tr></thead>
                    <tbody>
                      {upload.exams.map((u, i) => (
                        <tr key={i}>
                          <td>{u.title}</td>
                          <td>{levelName(u.level)}</td>
                          <td>{u.topic}</td>
                          <td>{wordCount(u.passage)} words</td>
                          <td><span className="aui-badge aui-badge-green">{u.questions.length}</span></td>
                          <td>{existsAlready(u) ? <span className="aui-badge aui-badge-blue">exists</span> : <span className="aui-badge aui-badge-muted">new</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {upload.exams.some(existsAlready) && (
                    <div className="rex-mode">
                      <span>Exams that already exist:</span>
                      <label><input type="radio" checked={uploadMode === 'replace'} onChange={() => setUploadMode('replace')} /> Replace passage &amp; questions</label>
                      <label><input type="radio" checked={uploadMode === 'skip'} onChange={() => setUploadMode('skip')} /> Skip them</label>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="aui-modal-foot">
              <button type="button" className="aui-btn" onClick={() => setUpload(null)} disabled={uploading}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={confirmUpload} disabled={uploading || !upload.exams.length || upload.exams.length > MAX_UPLOAD}>
                {uploading ? <FaSpinner className="aui-spin" /> : <FaCheckCircle size={11} />} {uploading ? 'Uploading…' : `Upload ${upload.exams.length} exam${upload.exams.length === 1 ? '' : 's'}`}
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
              <span className="rex-head-icon"><FaBookOpen /></span>
              <div>
                <h3>{draft._id ? 'Edit reading exam' : 'New reading exam'}</h3>
                <p>{levelName(draft.level)} · {draft.topic} · {draft.questions.length} question{draft.questions.length === 1 ? '' : 's'}</p>
              </div>
            </div>
            <div className="aui-modal-body">
              {draftLoading ? (
                <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading…</p></div>
              ) : (
                <>
                  <div className="rex-meta">
                    <div className="aui-field">
                      <label className="aui-label">Exam title (shown above the passage)</label>
                      <input className="aui-input" value={draft.title} maxLength={120} onChange={e => setDraft({ ...draft, title: e.target.value })} />
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Level</label>
                      <select className="aui-input" value={draft.level} onChange={e => setDraft({ ...draft, level: e.target.value as Level })}>
                        {LEVELS.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Topic</label>
                      <select className="aui-input" value={draft.topic} onChange={e => setDraft({ ...draft, topic: e.target.value })}>
                        {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <label className="rex-switch rex-meta-active">
                      <input type="checkbox" checked={draft.isActive} onChange={e => setDraft({ ...draft, isActive: e.target.checked })} />
                      <span className="aui-toggle-track" />
                      <span>{draft.isActive ? 'Live' : 'Off'}</span>
                    </label>
                  </div>

                  <div className="aui-field rex-passage">
                    <label className="aui-label">
                      Passage
                      <span className={`rex-count ${draftWords && draftWords < MIN_WORDS ? 'is-low' : ''}`}>{draftWords} words{draftLevel ? ` · suggested ${draftLevel.words}` : ''}</span>
                    </label>
                    <textarea className="aui-input" rows={9} value={draft.passage} onChange={e => setDraft({ ...draft, passage: e.target.value })}
                      placeholder="The text students read. Leave an empty line between paragraphs." />
                  </div>

                  <div className="rex-qs">
                    {draft.questions.map((q, i) => (
                      <div key={i} className="rex-q">
                        <div className="rex-q-head">
                          <span className="rex-q-no">Q{i + 1}</span>
                          <textarea className="aui-input" rows={2} placeholder="Question text" value={q.q} onChange={e => setQ(i, { q: e.target.value })} />
                          <button type="button" className="aui-icon-btn rex-del" title="Remove question" aria-label="Remove question"
                            onClick={() => setDraft({ ...draft, questions: draft.questions.filter((_, j) => j !== i) })}><FaTimes size={11} /></button>
                        </div>
                        <div className="rex-opts">
                          {q.options.map((o, oi) => (
                            <label key={oi} className={`rex-opt${q.answer === oi ? ' is-correct' : ''}`} title="Select the correct answer">
                              <input type="radio" name={`rans-${i}`} checked={q.answer === oi} onChange={() => setQ(i, { answer: oi })} />
                              <span className="rex-opt-letter">{OPTION_LETTERS[oi]}</span>
                              <input className="aui-input" value={o} placeholder={`Option ${OPTION_LETTERS[oi]}${oi > 1 ? ' (optional)' : ''}`}
                                onChange={e => setQ(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} />
                            </label>
                          ))}
                        </div>
                        <input className="aui-input rex-explain" value={q.explain} placeholder="Explanation shown after submitting (recommended)" onChange={e => setQ(i, { explain: e.target.value })} />
                      </div>
                    ))}
                  </div>
                  <button type="button" className="aui-btn rex-add" onClick={() => setDraft({ ...draft, questions: [...draft.questions, blankQuestion()] })}>
                    <FaPlus size={10} /> Add question
                  </button>
                </>
              )}
            </div>
            <div className="aui-modal-foot rex-foot">
              {draftError ? <span className="rex-err"><FaExclamationTriangle /> {draftError}</span> : <span className="rex-muted">The radio button marks the correct answer.</span>}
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
          <span className="rex-head-icon rex-head-danger"><FaTrash /></span>
          <div><h3>Delete this exam?</h3><p>{deleteExam?.title}</p></div>
        </div>
        <div className="aui-modal-body">
          <p className="rex-modal-text">The exam and its {deleteExam?.questionCount} questions are removed for good. Students' past scores stay. To hide it and keep it, switch it off instead.</p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" onClick={() => setDeleteExam(null)} disabled={deleting}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Delete
          </button>
        </div>
      </Modal>

      <style>{REX_CSS}</style>
    </AdminPage>
  )
}

const REX_CSS = `
  .rex-file { position: relative; cursor: pointer; margin: 0; }
  .rex-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
  .rex-notice { margin-bottom: 1rem; }
  .rex-cover { margin: 1rem 0; }
  .rex-legend { display: flex; gap: 12px; color: #9da2a8; font-size: 0.72rem; }
  .rex-legend span::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 5px; border-radius: 50%; background: var(--lc); }
  .rex-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; padding: 0.4rem 1.1rem 1.1rem; }
  .rex-topic { padding: 10px; border: 1px solid #2c3034; border-radius: 12px; background: #111315; }
  .rex-topic.is-on { border-color: #ff7a00; }
  .rex-topic-name { display: block; width: 100%; margin-bottom: 8px; padding: 0; border: 0; background: none; color: #eceef0; font-size: 0.8rem; font-weight: 700; text-align: left; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rex-topic-name:hover { color: #ff9a3c; }
  .rex-topic-cells { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .rex-cell { display: flex; align-items: baseline; justify-content: center; gap: 5px; padding: 6px 4px; border: 1px solid #2c3034; border-radius: 8px; background: #17191c; color: #eceef0; cursor: pointer; }
  .rex-cell small { font-size: 0.66rem; font-weight: 800; }
  .rex-cell b { font-size: 1rem; font-weight: 800; }
  .rex-cell.is-none b { color: #fb737a; } .rex-cell.is-part b { color: #fbbf24; } .rex-cell.is-ok b { color: #45dd75; }
  .rex-cell:hover { border-color: #454a50; }
  .rex-cell.is-on { border-color: #ff7a00; background: rgba(255,122,0,0.1); }
  .rex-title { padding: 0; border: 0; background: none; color: #eceef0; font-weight: 650; text-align: left; cursor: pointer; }
  .rex-title:hover { color: #ff9a3c; }
  .rex-sub { display: flex; align-items: center; gap: 6px; margin-top: 3px; color: #858a90; font-size: 0.72rem; }
  .rex-level { display: inline-flex; align-items: center; gap: 6px; color: #d1d5db; font-size: 0.8rem; white-space: nowrap; }
  .rex-level::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--lc); }
  .rex-words { color: #9da2a8; font-size: 0.8rem; white-space: nowrap; }
  .rex-off td { opacity: 0.55; } .rex-off td:nth-last-child(-n+2) { opacity: 1; }
  .rex-actions { display: inline-flex; gap: 6px; }
  .rex-switch { position: relative; display: inline-flex; align-items: center; gap: 7px; margin: 0; color: #9da2a8; font-size: 0.72rem; font-weight: 650; cursor: pointer; }
  .rex-switch input { position: absolute; opacity: 0; pointer-events: none; }
  .rex-switch .aui-toggle-track { margin-top: 0; }
  .rex-switch input:checked + .aui-toggle-track { background: #31c45e; }
  .rex-switch input:checked + .aui-toggle-track::after { background: #fff; transform: translateX(16px); }
  .rex-switch input:checked ~ span:last-child { color: #45dd75; }
  .rex-switch span:last-child { min-width: 30px; }
  .rex-del:hover { border-color: rgba(251,95,103,0.55) !important; color: #fb737a !important; }
  .rex-head-icon { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 10px; background: rgba(255,122,0,0.12); color: #ff9a3c; }
  .rex-head-danger { background: rgba(251,95,103,0.12); color: #fb737a; }
  .rex-modal-text { margin: 0; color: #c4c8cc; font-size: 0.86rem; line-height: 1.55; }
  .rex-errors { align-items: flex-start; margin-bottom: 1rem; }
  .rex-errors ul { margin: 6px 0 0; padding-left: 18px; font-size: 0.8rem; }
  .rex-preview td, .rex-preview th { font-size: 0.82rem; }
  .rex-mode { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 1rem; padding: 0.75rem 1rem; border: 1px solid #2c3034; border-radius: 10px; color: #c4c8cc; font-size: 0.84rem; }
  .rex-mode label { display: inline-flex; align-items: center; gap: 6px; margin: 0; cursor: pointer; }
  .rex-wait { display: flex; align-items: center; gap: 8px; margin: 1rem 0 0; color: #9da2a8; font-size: 0.8rem; }
  .rex-err { display: inline-flex; align-items: center; gap: 6px; margin: 0.75rem 0 0; color: #fb737a; font-size: 0.82rem; }
  .rex-meta { display: grid; grid-template-columns: 2fr 1fr 1.2fr auto; gap: 12px; align-items: end; }
  .rex-meta .aui-field { margin-bottom: 0; }
  .rex-meta-active { margin-bottom: 10px !important; }
  .rex-passage { margin-top: 1rem; }
  .rex-passage textarea { resize: vertical; min-height: 210px; line-height: 1.65; }
  .rex-count { float: right; color: #858a90; font-weight: 500; }
  .rex-count.is-low { color: #fbbf24; }
  .rex-qs { display: flex; flex-direction: column; gap: 12px; margin-top: 0.5rem; }
  .rex-q { padding: 12px; border: 1px solid #2c3034; border-radius: 12px; background: #111315; }
  .rex-q-head { display: flex; align-items: flex-start; gap: 10px; }
  .rex-q-head textarea { flex: 1; resize: vertical; min-height: 44px; }
  .rex-q-no { flex: 0 0 auto; min-width: 36px; padding: 6px 0; color: #ff9a3c; font-size: 0.8rem; font-weight: 800; }
  .rex-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 10px 0 8px 46px; }
  .rex-opt { position: relative; display: flex; align-items: center; gap: 8px; margin: 0; cursor: pointer; }
  .rex-opt input[type=radio] { position: absolute; opacity: 0; pointer-events: none; }
  .rex-opt-letter { display: grid; place-items: center; width: 28px; height: 28px; flex: 0 0 28px; border: 1px solid #3a3f45; border-radius: 50%; color: #9da2a8; font-size: 0.74rem; font-weight: 800; }
  .rex-opt.is-correct .rex-opt-letter { border-color: #31c45e; background: #31c45e; color: #fff; }
  .rex-opt.is-correct .aui-input { border-color: rgba(49,196,94,0.55); }
  .rex-explain { margin-left: 46px; width: calc(100% - 46px); font-size: 0.82rem; }
  .rex-add { margin-top: 12px; }
  .rex-foot { gap: 10px; }
  .rex-foot > span { margin: 0 auto 0 0; font-size: 0.8rem; }
  .rex-muted { color: #858a90; }
  @media (max-width: 1000px) {
    .rex-meta { grid-template-columns: 1fr 1fr; }
    .rex-opts { grid-template-columns: 1fr; margin-left: 0; }
    .rex-explain { margin-left: 0; width: 100%; }
  }
`

export default ReadingExamsAdmin
