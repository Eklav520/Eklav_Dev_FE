import { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaPenAlt, FaEnvelope, FaFileAlt, FaFeatherAlt, FaFileExcel, FaDownload, FaPlus, FaTrash, FaEdit, FaSpinner, FaCheckCircle,
  FaExclamationTriangle, FaSearch, FaLayerGroup, FaEyeSlash, FaSave, FaMagic, FaRobot, FaClock,
} from 'react-icons/fa'
import type { IconType } from 'react-icons'
import * as XLSX from 'xlsx'
import PageMetaData from '@/components/PageMetaData'
import { useAuthContext } from '@/context/useAuthContext'
import { AdminPage, PageHeader, StatCards, SearchInput, AdminSelect, EmptyState } from '@/components/admin-ui'

/**
 * Writing task bank — Writing Practice (Essay / Email / Summary), level-wise.
 * Each task = instructions (+ the text to summarise for Summary tasks) for one level and type.
 * Students pick tasks per level; the AI scores what they write against the task and level.
 * Values must match the backend model (src/models/WritingTask.js).
 */
const LEVELS = [
  { id: 'beginner', name: 'Beginner', color: '#45dd75' },
  { id: 'intermediate', name: 'Intermediate', color: '#60a5fa' },
  { id: 'advanced', name: 'Advanced', color: '#a78bfa' },
] as const
type Level = (typeof LEVELS)[number]['id']
type Mode = 'essay' | 'email' | 'summary'
const MODES: { id: Mode; name: string; Icon: IconType; color: string }[] = [
  { id: 'essay', name: 'Essay', Icon: FaPenAlt, color: '#60a5fa' },
  { id: 'email', name: 'Email', Icon: FaEnvelope, color: '#34d399' },
  { id: 'summary', name: 'Summary', Icon: FaFileAlt, color: '#a78bfa' },
]
// Same defaults as the server (WRITING_DEFAULTS) — used when a task leaves them empty.
const DEFAULTS: Record<Level, Record<Mode, [number, number]> & { minutes: number }> = {
  beginner: { essay: [120, 180], email: [80, 120], summary: [50, 80], minutes: 20 },
  intermediate: { essay: [200, 260], email: [120, 170], summary: [70, 110], minutes: 30 },
  advanced: { essay: [280, 350], email: [150, 220], summary: [90, 140], minutes: 40 },
}
const TARGET = 10         // live tasks per level + type
const MAX_UPLOAD = 150
const MIN_SUMMARY_SOURCE = 80

const levelName = (id: string) => LEVELS.find(l => l.id === id)?.name ?? id
const levelColor = (id: string) => LEVELS.find(l => l.id === id)?.color
const modeOf = (id: string) => MODES.find(m => m.id === id) ?? MODES[0]
const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length

type TaskSummary = { _id: string; level: Level; mode: Mode; title: string; order: number; isActive: boolean; source: string; promptPreview: string; sourceWords: number; minWords: number; maxWords: number; timeMin: number; updatedAt: string }
type TaskDraft = { _id?: string; level: Level; mode: Mode; title: string; prompt: string; sourceText: string; minWords: number; maxWords: number; timeMin: number; order: number; isActive: boolean }
type UploadTask = Omit<TaskDraft, '_id' | 'order' | 'isActive'>

const limitsText = (t: { level: Level; mode: Mode; minWords: number; maxWords: number; timeMin: number }) => {
  const d = DEFAULTS[t.level]
  const [a, b] = d[t.mode]
  return `${t.minWords || a}–${t.maxWords || b} words · ${t.timeMin || d.minutes} min`
}

// ---------- Excel ----------
const HEADERS = ['Level', 'Type', 'Title', 'Task', 'Text to Summarise / Situation', 'Min Words', 'Max Words', 'Time (min)']

const downloadTemplate = () => {
  const article = 'Many Indian cities are planting "miniature forests" in small spaces such as school grounds and road sides. The method, first used in Japan, places many native trees very close together so that they grow quickly and compete for sunlight.\n\nSupporters say these forests grow ten times faster than normal plantations, cool the area around them and bring back birds and insects within a few years. They also need little care after the first two years.\n\nCritics point out that the forests are expensive to plant per square metre and cannot replace large natural forests. They argue that cities should also protect existing trees, which store far more carbon than young saplings.'
  const rows = [
    HEADERS,
    ['Beginner', 'Essay', 'My Favourite Festival', 'Write an essay about your favourite festival. Say when it is celebrated, how your family celebrates it and why you like it.', '', '', '', ''],
    ['Intermediate', 'Email', 'Request for Project Extension', 'Write an email to your professor asking for a three-day extension for your mini-project. Include: the reason, what you have finished so far, and the new date you propose.', '', 120, 170, 25],
    ['Advanced', 'Summary', 'Miniature Forests in Cities', 'Summarise the article in your own words. Cover the method, its benefits and the criticism.', article, '', '', ''],
  ]
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = [{ wch: 13 }, { wch: 10 }, { wch: 30 }, { wch: 70 }, { wch: 80 }, { wch: 11 }, { wch: 11 }, { wch: 11 }]
  const guide = XLSX.utils.aoa_to_sheet([
    ['Column', 'What to enter'],
    ['Level', 'Beginner / Intermediate / Advanced (or 1 / 2 / 3)'],
    ['Type', 'Essay / Email / Summary'],
    ['Title', 'Short task title shown to students. One row = one task. Level + Type + Title must be unique.'],
    ['Task', 'What the student must write (at least 5 words). For emails, list the points the email must include.'],
    ['Text to Summarise / Situation', `Summary: the article to summarise (required, at least ${MIN_SUMMARY_SOURCE} words; use Alt+Enter for paragraphs). Email: optional message being replied to. Essay: leave empty.`],
    ['Min / Max Words', `Optional. Empty = level default: ${LEVELS.map(l => `${l.name} essay ${DEFAULTS[l.id].essay.join('–')}, email ${DEFAULTS[l.id].email.join('–')}, summary ${DEFAULTS[l.id].summary.join('–')}`).join('; ')}.`],
    ['Time (min)', `Optional. Empty = level default: ${LEVELS.map(l => `${l.name} ${DEFAULTS[l.id].minutes}`).join(', ')} minutes.`],
    ['', ''],
    ['Limits', `Up to ${MAX_UPLOAD} tasks per file.`],
  ])
  guide['!cols'] = [{ wch: 28 }, { wch: 120 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Tasks')
  XLSX.utils.book_append_sheet(wb, guide, 'How to fill')
  XLSX.writeFile(wb, 'writing-task-template.xlsx')
}

const parseLevel = (v: unknown): Level | null => {
  const s = String(v ?? '').trim().toLowerCase().replace(/^level\s*/, '')
  if (s === '1') return 'beginner'
  if (s === '2') return 'intermediate'
  if (s === '3') return 'advanced'
  return (LEVELS.find(l => l.id === s)?.id ?? null) as Level | null
}
const parseMode = (v: unknown): Mode | null => {
  const s = String(v ?? '').trim().toLowerCase().replace(/\s*writing$/, '')
  return (MODES.find(m => m.id === s)?.id ?? null)
}
const num = (v: unknown) => { const n = Math.round(Number(String(v ?? '').trim())); return Number.isFinite(n) && n > 0 ? n : 0 }

const parseSheet = (rows: unknown[][]): { tasks: UploadTask[]; errors: string[] } => {
  const errors: string[] = []
  const header = (rows[0] ?? []).map(h => String(h ?? '').trim().toLowerCase())
  const col = (names: string[], fallback: number) => {
    const i = header.findIndex(h => names.some(n => h === n.toLowerCase()))
    return i >= 0 ? i : fallback
  }
  const c = {
    level: col(['Level'], 0), mode: col(['Type', 'Writing Type'], 1), title: col(['Title', 'Task Title'], 2), prompt: col(['Task', 'Prompt', 'Instructions'], 3),
    source: col(['Text to Summarise / Situation', 'Text to Summarise', 'Source Text', 'Situation'], 4),
    min: col(['Min Words'], 5), max: col(['Max Words'], 6), time: col(['Time (min)', 'Time'], 7),
  }
  const cell = (r: unknown[], i: number) => (i < 0 ? '' : String(r[i] ?? '').trim())
  const seen = new Set<string>()
  const tasks: UploadTask[] = []
  rows.slice(1).forEach((r, idx) => {
    const rowNo = idx + 2
    if (!r || r.every(v => String(v ?? '').trim() === '')) return
    const level = parseLevel(r[c.level])
    const mode = parseMode(r[c.mode])
    const title = cell(r, c.title)
    const prompt = cell(r, c.prompt)
    const sourceText = cell(r, c.source)
    const minWords = num(r[c.min]), maxWords = num(r[c.max]), timeMin = num(r[c.time])
    const problems: string[] = []
    if (!level) problems.push('level must be Beginner, Intermediate or Advanced')
    if (!mode) problems.push('type must be Essay, Email or Summary')
    if (!title) problems.push('title is empty')
    if (wordCount(prompt) < 5) problems.push('task instructions are missing or too short')
    if (mode === 'summary' && wordCount(sourceText) < MIN_SUMMARY_SOURCE) problems.push(`summary needs the text to summarise (${MIN_SUMMARY_SOURCE}+ words)`)
    if (minWords && maxWords && minWords > maxWords) problems.push('Min Words is more than Max Words')
    const key = `${level}|${mode}|${title.toLowerCase()}`
    if (!problems.length && seen.has(key)) problems.push('duplicate of an earlier row (same level, type and title)')
    if (problems.length) { errors.push(`Row ${rowNo}: ${problems.join('; ')}`); return }
    seen.add(key)
    tasks.push({ level: level!, mode: mode!, title, prompt, sourceText, minWords, maxWords, timeMin })
  })
  return { tasks, errors }
}

// ---------- page ----------
const WritingTasksAdmin = () => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = `${baseURL}/api/eklavadmin/writing-tasks`
  const headers = { Authorization: `Bearer ${user?.token}` }
  const jsonHeaders = { ...headers, 'Content-Type': 'application/json' }

  const [tasks, setTasks] = useState<TaskSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [modeFilter, setModeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const [upload, setUpload] = useState<{ fileName: string; tasks: UploadTask[]; errors: string[] } | null>(null)
  const [uploadMode, setUploadMode] = useState<'replace' | 'skip'>('replace')
  const [uploading, setUploading] = useState(false)

  const [gen, setGen] = useState<{ level: Level; mode: Mode; count: number; publish: boolean } | null>(null)
  const [generating, setGenerating] = useState(false)
  const [genError, setGenError] = useState('')

  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const [draftLoading, setDraftLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftError, setDraftError] = useState('')

  const [deleteTask, setDeleteTask] = useState<TaskSummary | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await fetch(api, { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not load tasks')
      setTasks(data.tasks || [])
    } catch (e: any) {
      setLoadError(e.message || 'Could not load tasks')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const flash = (tone: 'success' | 'error', text: string) => {
    setNotice({ tone, text })
    window.setTimeout(() => setNotice(n => (n?.text === text ? null : n)), 6000)
  }

  const active = tasks.filter(t => t.isActive)
  const countFor = (level: string, mode: string) => active.filter(t => t.level === level && t.mode === mode).length
  const onTarget = LEVELS.reduce((n, l) => n + MODES.filter(m => countFor(l.id, m.id) >= TARGET).length, 0)
  const hidden = tasks.length - active.length

  const visible = useMemo(() => {
    const s = search.trim().toLowerCase()
    return tasks.filter(t =>
      (!levelFilter || t.level === levelFilter) &&
      (!modeFilter || t.mode === modeFilter) &&
      (!statusFilter || (statusFilter === 'active' ? t.isActive : !t.isActive)) &&
      (!s || t.title.toLowerCase().includes(s) || t.promptPreview.toLowerCase().includes(s)),
    )
  }, [tasks, levelFilter, modeFilter, statusFilter, search])

  // ---- upload ----
  const onFile = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target?.result as ArrayBuffer), { type: 'array' })
        const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' })
        const parsed = parseSheet(rows)
        if (!parsed.tasks.length && !parsed.errors.length) parsed.errors.push('The first sheet has no task rows.')
        setUpload({ fileName: file.name, ...parsed })
      } catch {
        flash('error', 'Could not read that file. Upload an .xlsx made from the template.')
      }
    }
    reader.readAsArrayBuffer(file)
  }
  const existsAlready = (u: UploadTask) => tasks.some(t => t.level === u.level && t.mode === u.mode && t.title.toLowerCase() === u.title.toLowerCase())

  const confirmUpload = async () => {
    if (!upload?.tasks.length) return
    setUploading(true)
    try {
      const res = await fetch(`${api}/bulk`, { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ tasks: upload.tasks, mode: uploadMode }) })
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
    setGen({ level: (levelFilter || 'beginner') as Level, mode: (modeFilter || 'essay') as Mode, count: 3, publish: false })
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
      flash('success', `${data.created.length} AI task${data.created.length === 1 ? '' : 's'} created${gen.publish ? ' and published' : ' as hidden drafts — review and switch them on'}.${data.failed ? ` ${data.failed} could not be drafted.` : ''}`)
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
    setDraft({ level: (levelFilter || 'beginner') as Level, mode: (modeFilter || 'essay') as Mode, title: '', prompt: '', sourceText: '', minWords: 0, maxWords: 0, timeMin: 0, order: 0, isActive: true })
  }
  const openEdit = async (t: TaskSummary) => {
    setDraftError('')
    setDraftLoading(true)
    setDraft({ _id: t._id, level: t.level, mode: t.mode, title: t.title, prompt: '', sourceText: '', minWords: t.minWords, maxWords: t.maxWords, timeMin: t.timeMin, order: t.order, isActive: t.isActive })
    try {
      const res = await fetch(`${api}/${t._id}`, { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not load the task')
      const x = data.task
      setDraft({
        _id: x._id, level: x.level, mode: x.mode, title: x.title, prompt: x.prompt, sourceText: x.sourceText || '',
        minWords: x.minWords || 0, maxWords: x.maxWords || 0, timeMin: x.timeMin || 0, order: x.order ?? 0, isActive: x.isActive,
      })
    } catch (err: any) {
      setDraftError(err.message || 'Could not load the task')
    } finally {
      setDraftLoading(false)
    }
  }

  const validateDraft = (d: TaskDraft): string => {
    if (!d.title.trim()) return 'Give the task a title.'
    if (wordCount(d.prompt) < 5) return 'Write the task instructions (at least 5 words).'
    if (d.mode === 'summary' && wordCount(d.sourceText) < MIN_SUMMARY_SOURCE) return `A summary task needs the text to summarise (at least ${MIN_SUMMARY_SOURCE} words).`
    if (d.minWords && d.maxWords && d.minWords > d.maxWords) return 'Minimum words is more than maximum words.'
    return ''
  }

  const saveDraft = async () => {
    if (!draft) return
    const err = validateDraft(draft)
    if (err) { setDraftError(err); return }
    setSaving(true)
    setDraftError('')
    try {
      const { _id, ...rest } = draft
      const body = JSON.stringify({ ...rest, title: draft.title.trim(), prompt: draft.prompt.trim(), sourceText: draft.sourceText.trim() })
      const res = await fetch(_id ? `${api}/${_id}` : api, { method: _id ? 'PUT' : 'POST', headers: jsonHeaders, body })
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

  const toggleActive = async (t: TaskSummary) => {
    setTasks(list => list.map(x => (x._id === t._id ? { ...x, isActive: !t.isActive } : x)))
    try {
      const res = await fetch(`${api}/${t._id}/active`, { method: 'PATCH', headers: jsonHeaders, body: JSON.stringify({ isActive: !t.isActive }) })
      if (!res.ok) throw new Error()
    } catch {
      setTasks(list => list.map(x => (x._id === t._id ? { ...x, isActive: t.isActive } : x)))
      flash('error', 'Could not change the status.')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTask) return
    setDeleting(true)
    try {
      const res = await fetch(`${api}/${deleteTask._id}`, { method: 'DELETE', headers })
      if (!res.ok) throw new Error()
      setTasks(list => list.filter(x => x._id !== deleteTask._id))
      setDeleteTask(null)
    } catch {
      flash('error', 'Could not delete the task.')
    } finally {
      setDeleting(false)
    }
  }

  const dDef = draft ? DEFAULTS[draft.level] : null

  return (
    <AdminPage className="wtx-page">
      <PageMetaData title="Writing Task Bank" />
      <PageHeader
        icon={FaFeatherAlt}
        title="Writing Task Bank"
        subtitle={`Writing Practice → Essay, Email, Summary. Aim for ${TARGET}+ live tasks in every type of every level.`}
        actions={
          <>
            <button type="button" className="aui-btn" onClick={downloadTemplate}><FaDownload size={11} /> Excel template</button>
            <label className="aui-btn aui-btn-soft wtx-file">
              <FaFileExcel size={12} /> Upload Excel
              <input type="file" accept=".xlsx,.xls" onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <button type="button" className="aui-btn aui-btn-soft" onClick={openGenerate}><FaMagic size={11} /> Generate with AI</button>
            <button type="button" className="aui-btn aui-btn-primary" onClick={openNew}><FaPlus size={11} /> New task</button>
          </>
        }
      />

      {notice && (
        <div className={`aui-alert ${notice.tone === 'success' ? 'aui-alert-success' : ''} wtx-notice`}>
          {notice.tone === 'success' ? <FaCheckCircle /> : <FaExclamationTriangle />}
          <span>{notice.text}</span>
        </div>
      )}

      <StatCards
        loading={loading}
        items={[
          { label: 'Tasks', value: tasks.length, icon: FaLayerGroup, tone: 'orange', hint: `${active.length} live for students` },
          { label: 'By type (live)', value: MODES.map(m => active.filter(t => t.mode === m.id).length).join(' / '), icon: FaFeatherAlt, tone: 'blue', hint: 'Essay / Email / Summary' },
          { label: 'Sets on target', value: `${onTarget} / ${LEVELS.length * MODES.length}`, icon: FaCheckCircle, tone: 'green', hint: `${TARGET}+ live tasks` },
          { label: 'Hidden / drafts', value: hidden, icon: FaEyeSlash, tone: 'amber', hint: 'review, then switch on' },
        ]}
      />

      {/* Coverage */}
      <div className="aui-card wtx-cover">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Coverage</h3>
            <p>Live tasks per level and type. Click a cell to filter the list below.</p>
          </div>
        </div>
        <div className="wtx-grid">
          <div className="wtx-grid-head" />
          {MODES.map(m => <div key={m.id} className="wtx-grid-head"><m.Icon size={10} /> {m.name}</div>)}
          {LEVELS.map(l => (
            <div key={l.id} className="wtx-grid-row">
              <div className="wtx-grid-level" style={{ ['--lc' as any]: l.color }}>{l.name}</div>
              {MODES.map(m => {
                const n = countFor(l.id, m.id)
                const on = levelFilter === l.id && modeFilter === m.id
                return (
                  <button key={m.id} type="button" className={`wtx-cell is-${n >= TARGET ? 'ok' : n > 0 ? 'part' : 'none'}${on ? ' is-on' : ''}`}
                    title={`${l.name} · ${m.name}: ${n} live task${n === 1 ? '' : 's'}`}
                    onClick={() => { if (on) { setLevelFilter(''); setModeFilter('') } else { setLevelFilter(l.id); setModeFilter(m.id) } }}>
                    <b>{n}</b><small>/ {TARGET}</small>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="aui-card">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Tasks</h3>
            <p>{loading ? 'Loading…' : <><b>{visible.length}</b> of {tasks.length} shown</>}</p>
          </div>
          <div className="aui-toolbar-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Search title or task…" />
            <AdminSelect label="Level" value={levelFilter} onChange={setLevelFilter} options={[{ value: '', label: 'All levels' }, ...LEVELS.map(l => ({ value: l.id, label: l.name }))]} />
            <AdminSelect label="Type" value={modeFilter} onChange={setModeFilter} options={[{ value: '', label: 'All types' }, ...MODES.map(m => ({ value: m.id, label: m.name }))]} />
            <AdminSelect label="Status" value={statusFilter} onChange={setStatusFilter} options={[{ value: '', label: 'All statuses' }, { value: 'active', label: 'Live' }, { value: 'hidden', label: 'Hidden / drafts' }]} />
          </div>
        </div>

        {loading ? (
          <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading tasks…</p></div>
        ) : loadError ? (
          <EmptyState icon={FaExclamationTriangle} title="Could not load tasks" text={loadError} action={<button type="button" className="aui-btn" onClick={load}>Try again</button>} />
        ) : tasks.length === 0 ? (
          <EmptyState icon={FaFeatherAlt} title="No writing tasks yet" text="Generate a first batch with AI, upload an Excel file, or create a task by hand."
            action={<button type="button" className="aui-btn aui-btn-primary" onClick={openGenerate}><FaMagic size={11} /> Generate with AI</button>} />
        ) : visible.length === 0 ? (
          <EmptyState icon={FaSearch} title="No tasks match" text="Try a different level, type, status or search."
            action={<button type="button" className="aui-btn" onClick={() => { setSearch(''); setLevelFilter(''); setModeFilter(''); setStatusFilter('') }}>Clear filters</button>} />
        ) : (
          <div className="aui-table-scroll">
            <table className="aui-table">
              <thead>
                <tr><th>#</th><th>Task</th><th>Level</th><th>Type</th><th>Limits</th><th>Status</th><th className="text-end">Actions</th></tr>
              </thead>
              <tbody>
                {visible.map((t, i) => {
                  const m = modeOf(t.mode)
                  return (
                    <tr key={t._id} className={t.isActive ? '' : 'wtx-off'}>
                      <td className="aui-num">{i + 1}</td>
                      <td>
                        <button type="button" className="wtx-title" onClick={() => openEdit(t)}>{t.title}</button>
                        <div className="wtx-prev">{t.promptPreview}</div>
                        <div className="wtx-sub">
                          {t.source === 'ai' && <span className="aui-badge aui-badge-purple"><FaRobot size={9} /> AI</span>}
                          {t.source === 'excel' && <span className="aui-badge aui-badge-muted">Excel</span>}
                          {t.mode === 'summary' && <span>text: {t.sourceWords} words</span>}
                        </div>
                      </td>
                      <td><span className="wtx-level" style={{ ['--lc' as any]: levelColor(t.level) }}>{levelName(t.level)}</span></td>
                      <td><span className="wtx-mode" style={{ color: m.color }}><m.Icon size={10} /> {m.name}</span></td>
                      <td className="wtx-limits">{limitsText(t)}</td>
                      <td>
                        <label className="wtx-switch" title={t.isActive ? 'Live: students see this task' : 'Hidden from students'}>
                          <input type="checkbox" checked={t.isActive} onChange={() => toggleActive(t)} />
                          <span className="aui-toggle-track" />
                          <span>{t.isActive ? 'Live' : 'Off'}</span>
                        </label>
                      </td>
                      <td className="text-end">
                        <div className="wtx-actions">
                          <button type="button" className="aui-icon-btn" title="Edit" aria-label="Edit" onClick={() => openEdit(t)}><FaEdit size={11} /></button>
                          <button type="button" className="aui-icon-btn wtx-del" title="Delete" aria-label="Delete" onClick={() => setDeleteTask(t)}><FaTrash size={11} /></button>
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

      {/* Generate with AI */}
      <Modal show={!!gen} onHide={() => !generating && setGen(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        {gen && (
          <>
            <div className="aui-modal-head">
              <span className="wtx-head-icon"><FaMagic /></span>
              <div><h3>Generate tasks with AI</h3><p>Instructions (and the text to summarise) — ready to review</p></div>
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
                  <label className="aui-label">Type</label>
                  <select className="aui-input" value={gen.mode} onChange={e => setGen({ ...gen, mode: e.target.value as Mode })}>
                    {MODES.map(m => <option key={m.id} value={m.id}>{m.name} ({countFor(gen.level, m.id)} live)</option>)}
                  </select>
                </div>
                <div className="aui-field">
                  <label className="aui-label">How many tasks</label>
                  <select className="aui-input" value={gen.count} onChange={e => setGen({ ...gen, count: Number(e.target.value) })}>
                    {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>
              <label className="aui-toggle">
                <input type="checkbox" checked={gen.publish} onChange={e => setGen({ ...gen, publish: e.target.checked })} />
                <span className="aui-toggle-track" />
                <span><strong>Publish immediately</strong><small>Off (recommended): tasks are saved hidden so you can check them first.</small></span>
              </label>
              {generating && <p className="wtx-wait"><FaSpinner className="aui-spin" /> Writing {gen.count} task{gen.count === 1 ? '' : 's'} — a few seconds each. Keep this window open.</p>}
              {genError && <p className="wtx-err"><FaExclamationTriangle /> {genError}</p>}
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
              <span className="wtx-head-icon"><FaFileExcel /></span>
              <div>
                <h3>Check the upload</h3>
                <p>{upload.fileName} · {upload.tasks.length} task{upload.tasks.length === 1 ? '' : 's'}</p>
              </div>
            </div>
            <div className="aui-modal-body">
              {upload.errors.length > 0 && (
                <div className="aui-alert wtx-errors">
                  <FaExclamationTriangle />
                  <div>
                    <b>{upload.errors.length} problem{upload.errors.length === 1 ? '' : 's'} — these rows will be left out:</b>
                    <ul>{upload.errors.slice(0, 12).map((er, i) => <li key={i}>{er}</li>)}</ul>
                    {upload.errors.length > 12 && <small>…and {upload.errors.length - 12} more</small>}
                  </div>
                </div>
              )}
              {upload.tasks.length > MAX_UPLOAD && (
                <div className="aui-alert wtx-errors"><FaExclamationTriangle /><span>This file has {upload.tasks.length} tasks. Upload at most {MAX_UPLOAD} at a time — split the file.</span></div>
              )}
              {upload.tasks.length > 0 && (
                <>
                  <table className="aui-table wtx-preview">
                    <thead><tr><th>Task</th><th>Level</th><th>Type</th><th>Limits</th><th /></tr></thead>
                    <tbody>
                      {upload.tasks.map((u, i) => (
                        <tr key={i}>
                          <td>{u.title}</td>
                          <td>{levelName(u.level)}</td>
                          <td>{modeOf(u.mode).name}</td>
                          <td>{limitsText(u)}</td>
                          <td>{existsAlready(u) ? <span className="aui-badge aui-badge-blue">exists</span> : <span className="aui-badge aui-badge-muted">new</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {upload.tasks.some(existsAlready) && (
                    <div className="wtx-mode-pick">
                      <span>Tasks that already exist:</span>
                      <label><input type="radio" checked={uploadMode === 'replace'} onChange={() => setUploadMode('replace')} /> Replace them</label>
                      <label><input type="radio" checked={uploadMode === 'skip'} onChange={() => setUploadMode('skip')} /> Skip them</label>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="aui-modal-foot">
              <button type="button" className="aui-btn" onClick={() => setUpload(null)} disabled={uploading}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={confirmUpload} disabled={uploading || !upload.tasks.length || upload.tasks.length > MAX_UPLOAD}>
                {uploading ? <FaSpinner className="aui-spin" /> : <FaCheckCircle size={11} />} {uploading ? 'Uploading…' : `Upload ${upload.tasks.length} task${upload.tasks.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* Editor */}
      <Modal show={!!draft} onHide={() => !saving && setDraft(null)} centered size="xl" scrollable contentClassName="aui-modal" backdropClassName="aui-backdrop">
        {draft && dDef && (
          <>
            <div className="aui-modal-head">
              <span className="wtx-head-icon"><FaFeatherAlt /></span>
              <div>
                <h3>{draft._id ? 'Edit writing task' : 'New writing task'}</h3>
                <p>{levelName(draft.level)} · {modeOf(draft.mode).name}</p>
              </div>
            </div>
            <div className="aui-modal-body">
              {draftLoading ? (
                <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading…</p></div>
              ) : (
                <>
                  {/* Type first — the rest of the form (fields, hints, word limits) follows it */}
                  <div className="aui-field">
                    <label className="aui-label">Type</label>
                    <div className="wtx-types" role="radiogroup" aria-label="Writing type">
                      {MODES.map(m => (
                        <button key={m.id} type="button" role="radio" aria-checked={draft.mode === m.id}
                          className={`wtx-type ${draft.mode === m.id ? 'is-on' : ''}`} style={{ ['--mc' as string]: m.color }}
                          onClick={() => setDraft({ ...draft, mode: m.id })}>
                          <span className="wtx-type-ico"><m.Icon /></span>
                          <span className="wtx-type-main">
                            <b>{m.name}</b>
                            <small>{m.id === 'essay' ? 'Opinion, argument or description' : m.id === 'email' ? 'Formal or informal email / reply' : 'Shorten a given text in own words'}</small>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="wtx-meta">
                    <div className="aui-field">
                      <label className="aui-label">Level</label>
                      <select className="aui-input" value={draft.level} onChange={e => setDraft({ ...draft, level: e.target.value as Level })}>
                        {LEVELS.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Title (shown to students)</label>
                      <input className="aui-input" value={draft.title} maxLength={120} onChange={e => setDraft({ ...draft, title: e.target.value })} />
                    </div>
                    <label className="wtx-switch wtx-meta-active">
                      <input type="checkbox" checked={draft.isActive} onChange={e => setDraft({ ...draft, isActive: e.target.checked })} />
                      <span className="aui-toggle-track" />
                      <span>{draft.isActive ? 'Live' : 'Off'}</span>
                    </label>
                  </div>

                  <div className="aui-field wtx-text">
                    <label className="aui-label">
                      Task — what the student must write
                      <span className="wtx-count">{wordCount(draft.prompt)} words</span>
                    </label>
                    <textarea className="aui-input wtx-prompt" value={draft.prompt} onChange={e => setDraft({ ...draft, prompt: e.target.value })}
                      placeholder={draft.mode === 'email' ? 'Who the student writes to and why, and the points the email must include.' : draft.mode === 'summary' ? 'E.g. Summarise the article in your own words. Cover the main idea and the key points.' : 'The essay question, and what to cover (opinion, reasons, examples).'} />
                  </div>

                  {draft.mode !== 'essay' && (
                    <div className="aui-field wtx-text">
                      <label className="aui-label">
                        {draft.mode === 'summary' ? 'Text to summarise (required)' : 'Situation / message being replied to (optional)'}
                        <span className={`wtx-count ${draft.mode === 'summary' && wordCount(draft.sourceText) < MIN_SUMMARY_SOURCE ? 'is-low' : ''}`}>{wordCount(draft.sourceText)} words</span>
                      </label>
                      <textarea className="aui-input wtx-source" value={draft.sourceText} onChange={e => setDraft({ ...draft, sourceText: e.target.value })}
                        placeholder={draft.mode === 'summary' ? 'Paste the article. Leave an empty line between paragraphs.' : 'Optional: the email the student is replying to.'} />
                    </div>
                  )}

                  <div className="wtx-limits-row">
                    <div className="aui-field">
                      <label className="aui-label">Min words</label>
                      <input className="aui-input" type="number" min={0} value={draft.minWords || ''} placeholder={`${dDef[draft.mode][0]} (default)`} onChange={e => setDraft({ ...draft, minWords: Math.max(0, Number(e.target.value) || 0) })} />
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Max words</label>
                      <input className="aui-input" type="number" min={0} value={draft.maxWords || ''} placeholder={`${dDef[draft.mode][1]} (default)`} onChange={e => setDraft({ ...draft, maxWords: Math.max(0, Number(e.target.value) || 0) })} />
                    </div>
                    <div className="aui-field">
                      <label className="aui-label"><FaClock size={10} /> Time (minutes)</label>
                      <input className="aui-input" type="number" min={0} value={draft.timeMin || ''} placeholder={`${dDef.minutes} (default)`} onChange={e => setDraft({ ...draft, timeMin: Math.max(0, Number(e.target.value) || 0) })} />
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="aui-modal-foot wtx-foot">
              {draftError ? <span className="wtx-err"><FaExclamationTriangle /> {draftError}</span> : <span className="wtx-muted">Empty limits use the level defaults.</span>}
              <button type="button" className="aui-btn" onClick={() => setDraft(null)} disabled={saving}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={saveDraft} disabled={saving || draftLoading}>
                {saving ? <FaSpinner className="aui-spin" /> : <FaSave size={11} />} Save task
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* Delete */}
      <Modal show={!!deleteTask} onHide={() => !deleting && setDeleteTask(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-head">
          <span className="wtx-head-icon wtx-head-danger"><FaTrash /></span>
          <div><h3>Delete this task?</h3><p>{deleteTask?.title}</p></div>
        </div>
        <div className="aui-modal-body">
          <p className="wtx-modal-text">The task is removed for good. Students' past attempts and scores stay. To hide it and keep it, switch it off instead.</p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" onClick={() => setDeleteTask(null)} disabled={deleting}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Delete
          </button>
        </div>
      </Modal>

      <style>{WTX_CSS}</style>
    </AdminPage>
  )
}

const WTX_CSS = `
  .wtx-file { position: relative; cursor: pointer; margin: 0; }
  .wtx-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
  .wtx-notice { margin-bottom: 1rem; }
  .wtx-cover { margin: 1rem 0; }
  .wtx-grid { display: grid; grid-template-columns: 140px repeat(3, minmax(0, 1fr)); gap: 8px; padding: 0.4rem 1.1rem 1.1rem; }
  .wtx-grid-row { display: contents; }
  .wtx-grid-head { display: flex; align-items: center; justify-content: center; gap: 6px; color: #9da2a8; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
  .wtx-grid-level { display: flex; align-items: center; padding-left: 10px; border-left: 3px solid var(--lc); color: #eceef0; font-size: 0.84rem; font-weight: 700; }
  .wtx-cell { display: flex; align-items: baseline; justify-content: center; gap: 3px; padding: 12px 6px; border: 1px solid #2c3034; border-radius: 10px; background: #111315; color: #eceef0; cursor: pointer; }
  .wtx-cell b { font-size: 1.2rem; font-weight: 800; }
  .wtx-cell small { color: #6b7280; font-size: 0.72rem; }
  .wtx-cell.is-none b { color: #fb737a; } .wtx-cell.is-part b { color: #fbbf24; } .wtx-cell.is-ok b { color: #45dd75; }
  .wtx-cell:hover { border-color: #454a50; }
  .wtx-cell.is-on { border-color: #ff7a00; background: rgba(255,122,0,0.08); }
  .wtx-title { padding: 0; border: 0; background: none; color: #eceef0; font-weight: 650; text-align: left; cursor: pointer; }
  .wtx-title:hover { color: #ff9a3c; }
  .wtx-prev { max-width: 460px; margin-top: 2px; color: #9da2a8; font-size: 0.74rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .wtx-sub { display: flex; align-items: center; gap: 6px; margin-top: 4px; color: #858a90; font-size: 0.72rem; }
  .wtx-level { display: inline-flex; align-items: center; gap: 6px; color: #d1d5db; font-size: 0.8rem; white-space: nowrap; }
  .wtx-level::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--lc); }
  .wtx-mode { display: inline-flex; align-items: center; gap: 6px; font-size: 0.8rem; font-weight: 650; white-space: nowrap; }
  .wtx-limits { color: #9da2a8; font-size: 0.78rem; white-space: nowrap; }
  .wtx-off td { opacity: 0.55; } .wtx-off td:nth-last-child(-n+2) { opacity: 1; }
  .wtx-actions { display: inline-flex; gap: 6px; }
  .wtx-switch { position: relative; display: inline-flex; align-items: center; gap: 7px; margin: 0; color: #9da2a8; font-size: 0.72rem; font-weight: 650; cursor: pointer; }
  .wtx-switch input { position: absolute; opacity: 0; pointer-events: none; }
  .wtx-switch .aui-toggle-track { margin-top: 0; }
  .wtx-switch input:checked + .aui-toggle-track { background: #31c45e; }
  .wtx-switch input:checked + .aui-toggle-track::after { background: #fff; transform: translateX(16px); }
  .wtx-switch input:checked ~ span:last-child { color: #45dd75; }
  .wtx-switch span:last-child { min-width: 30px; }
  .wtx-del:hover { border-color: rgba(251,95,103,0.55) !important; color: #fb737a !important; }
  .wtx-head-icon { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 10px; background: rgba(255,122,0,0.12); color: #ff9a3c; }
  .wtx-head-danger { background: rgba(251,95,103,0.12); color: #fb737a; }
  .wtx-modal-text { margin: 0; color: #c4c8cc; font-size: 0.86rem; line-height: 1.55; }
  .wtx-errors { align-items: flex-start; margin-bottom: 1rem; }
  .wtx-errors ul { margin: 6px 0 0; padding-left: 18px; font-size: 0.8rem; }
  .wtx-preview td, .wtx-preview th { font-size: 0.82rem; }
  .wtx-mode-pick { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 1rem; padding: 0.75rem 1rem; border: 1px solid #2c3034; border-radius: 10px; color: #c4c8cc; font-size: 0.84rem; }
  .wtx-mode-pick label { display: inline-flex; align-items: center; gap: 6px; margin: 0; cursor: pointer; }
  .wtx-wait { display: flex; align-items: center; gap: 8px; margin: 1rem 0 0; color: #9da2a8; font-size: 0.8rem; }
  .wtx-err { display: inline-flex; align-items: center; gap: 6px; margin: 0.75rem 0 0; color: #fb737a; font-size: 0.82rem; }
  .wtx-meta { display: grid; grid-template-columns: 1fr 2fr auto; gap: 12px; align-items: end; }
  .wtx-types { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .wtx-type { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: 1.5px solid #25282b; border-radius: 12px; background: #141618; color: inherit; text-align: left; cursor: pointer; transition: border-color .15s, background .15s; }
  .wtx-type:hover { border-color: color-mix(in srgb, var(--mc) 60%, transparent); }
  .wtx-type.is-on { border-color: var(--mc); background: color-mix(in srgb, var(--mc) 12%, #141618); }
  .wtx-type-ico { display: grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; border-radius: 10px; background: color-mix(in srgb, var(--mc) 16%, transparent); color: var(--mc); font-size: 0.9rem; }
  .wtx-type.is-on .wtx-type-ico { background: var(--mc); color: #0b0c0d; }
  .wtx-type-main { min-width: 0; }
  .wtx-type-main b { display: block; color: #f1f3f5; font-size: 0.86rem; font-weight: 700; }
  .wtx-type-main small { display: block; color: #8b9196; font-size: 0.7rem; line-height: 1.35; }
  .wtx-meta .aui-field { margin-bottom: 0; }
  .wtx-meta-active { margin-bottom: 10px !important; }
  .wtx-text { margin-top: 1rem; }
  .wtx-text textarea { resize: vertical; line-height: 1.65; }
  .wtx-prompt { min-height: 96px; }
  .wtx-source { min-height: 220px; }
  .wtx-count { float: right; color: #858a90; font-weight: 500; }
  .wtx-count.is-low { color: #fbbf24; }
  .wtx-limits-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 0.5rem; }
  .wtx-foot { gap: 10px; }
  .wtx-foot > span { margin: 0 auto 0 0; font-size: 0.8rem; }
  .wtx-muted { color: #858a90; }
  @media (max-width: 1000px) {
    .wtx-meta { grid-template-columns: 1fr 1fr; }
    .wtx-types { grid-template-columns: 1fr; }
    .wtx-limits-row { grid-template-columns: 1fr; }
  }
`

export default WritingTasksAdmin
