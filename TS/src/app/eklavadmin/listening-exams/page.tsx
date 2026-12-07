import { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaMicrophoneAlt, FaUpload, FaFileAudio,
  FaHeadphones, FaFileExcel, FaDownload, FaPlus, FaTrash, FaEdit, FaSpinner, FaCheckCircle,
  FaExclamationTriangle, FaSearch, FaLayerGroup, FaListOl, FaEyeSlash, FaTimes, FaSave, FaMagic, FaRobot,
} from 'react-icons/fa'
import * as XLSX from 'xlsx'
import PageMetaData from '@/components/PageMetaData'
import { useAuthContext } from '@/context/useAuthContext'
import { AdminPage, PageHeader, StatCards, SearchInput, AdminSelect, EmptyState } from '@/components/admin-ui'

/**
 * Listening exam bank — English Practice → Listening.
 * Each exam = one audio + its questions, for one level and category. The audio is either a
 * recording the admin uploads (transcript optional) or a written passage the server voices
 * once on save. Students choose exams level-wise; each exam taken uses one monthly attempt.
 * Values must match the backend model (src/models/ListeningExam.js).
 */
const LEVELS = [
  { id: 'beginner', name: 'Beginner', color: '#45dd75' },
  { id: 'intermediate', name: 'Intermediate', color: '#60a5fa' },
  { id: 'advanced', name: 'Advanced', color: '#a78bfa' },
] as const
type Level = (typeof LEVELS)[number]['id']
const CATEGORIES = ['Conversations', 'News', 'Interviews', 'Podcasts', 'Lectures', 'Stories', 'Business']
const VOICES = ['alloy', 'coral', 'sage', 'verse', 'ash', 'ballad']
const TARGET = 5           // exams per level + category
const MAX_UPLOAD = 50      // exams per Excel upload
const MAX_UPLOAD_TTS = 20  // of which may use a generated voice (slow on the server)
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

const levelName = (id: string) => LEVELS.find(l => l.id === id)?.name ?? id
const levelColor = (id: string) => LEVELS.find(l => l.id === id)?.color

type Question = { q: string; options: string[]; answer: number; explain: string }
type AudioSource = 'upload' | 'tts'
type ExamSummary = { _id: string; level: Level; category: string; title: string; order: number; isActive: boolean; source: string; voice: string; audioUrl: string; audioSource: AudioSource; durationSec: number; words: number; questionCount: number; updatedAt: string }
type ExamDraft = { _id?: string; level: Level; category: string; title: string; passage: string; voice: string; order: number; isActive: boolean; audioUrl?: string; audioSource: AudioSource; durationSec: number; audioName?: string; questions: Question[] }
/** From Excel. `audioFile` = file name in the "Audio File" column (recording to attach); empty = generated voice. */
type UploadExam = { level: Level; category: string; title: string; passage: string; voice: string; audioFile: string; questions: Question[] }

const fmtDur = (sec: number) => (sec > 0 ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}` : '')
/** Reads an audio file's length in the browser (0 if it can't be read). */
const measureDuration = (file: File) => new Promise<number>(resolve => {
  const url = URL.createObjectURL(file)
  const a = new Audio()
  const done = (v: number) => { URL.revokeObjectURL(url); resolve(Number.isFinite(v) ? Math.round(v) : 0) }
  a.preload = 'metadata'
  a.onloadedmetadata = () => done(a.duration)
  a.onerror = () => done(0)
  a.src = url
})

const blankQuestion = (): Question => ({ q: '', options: ['', '', '', ''], answer: 0, explain: '' })
const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length

// ---------- Excel ----------
const HEADERS = ['Level', 'Category', 'Exam Title', 'Audio File', 'Transcript', 'Question', 'Option A', 'Option B', 'Option C', 'Option D', 'Correct Answer', 'Explanation', 'Voice']

const downloadTemplate = () => {
  const passage = 'Riya: Hi Arjun, are you coming to the library this evening? Arjun: I want to, but my bus leaves at six. Riya: The library closes at eight, so you can come after you reach home. Arjun: Good idea. I will bring my notes for the science test on Monday. Riya: Great, see you at seven then.'
  const rows = [
    HEADERS,
    ['Beginner', 'Conversations', 'Evening at the Library', 'library-evening.mp3', passage, 'What time does the library close?', 'Six', 'Seven', 'Eight', 'Nine', 'C', 'Riya says "The library closes at eight".', ''],
    ['Beginner', 'Conversations', 'Evening at the Library', '', '', 'What will Arjun bring?', 'His bus pass', 'His notes', 'A book', 'Lunch', 'B', 'Arjun says he will bring his notes for the science test.', ''],
    ['Beginner', 'Conversations', 'Evening at the Library', '', '', 'When is the science test?', 'Today', 'Saturday', 'Sunday', 'Monday', 'D', 'He mentions the test on Monday.', ''],
  ]
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = [{ wch: 13 }, { wch: 15 }, { wch: 24 }, { wch: 22 }, { wch: 60 }, { wch: 40 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 15 }, { wch: 50 }, { wch: 9 }]
  const guide = XLSX.utils.aoa_to_sheet([
    ['Column', 'What to enter'],
    ['Level', 'Beginner / Intermediate / Advanced (or 1 / 2 / 3)'],
    ['Category', CATEGORIES.join(' / ')],
    ['Exam Title', 'Rows with the same Level + Category + Exam Title become one exam (one row per question)'],
    ['Audio File', 'FIRST row of each exam: the file name of its recording (e.g. library-evening.mp3). Select those audio files together with this sheet when uploading. Leave empty to let the server create a voice from the Transcript.'],
    ['Transcript', 'FIRST row of each exam: the words spoken. Optional with an Audio File (shown to students after they submit); required without one (at least 20 words). Beginner 90–120 words, Intermediate 130–160, Advanced 160–200.'],
    ['Question', 'The question text'],
    ['Option A–D', 'At least two options'],
    ['Correct Answer', 'The letter (A–D) or the exact text of the correct option'],
    ['Explanation', 'Shown to the student after submitting (recommended)'],
    ['Voice', `Only for exams without an Audio File, first row: ${VOICES.join(', ')} (default alloy)`],
    ['', ''],
    ['Limits', `Up to ${MAX_UPLOAD} exams per file (at most ${MAX_UPLOAD_TTS} without an Audio File). Audio files up to 25 MB each: mp3, wav, m4a, ogg.`],
  ])
  guide['!cols'] = [{ wch: 16 }, { wch: 110 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Exams')
  XLSX.utils.book_append_sheet(wb, guide, 'How to fill')
  XLSX.writeFile(wb, 'listening-exam-template.xlsx')
}

const parseLevel = (v: unknown): Level | null => {
  const s = String(v ?? '').trim().toLowerCase().replace(/^level\s*/, '')
  if (s === '1') return 'beginner'
  if (s === '2') return 'intermediate'
  if (s === '3') return 'advanced'
  return (LEVELS.find(l => l.id === s)?.id ?? null) as Level | null
}
const parseCategory = (v: unknown) => CATEGORIES.find(c => c.toLowerCase() === String(v ?? '').trim().toLowerCase()) ?? null

const parseSheet = (rows: unknown[][]): { exams: UploadExam[]; errors: string[] } => {
  const errors: string[] = []
  const map = new Map<string, UploadExam & { firstRow: number }>()
  const header = (rows[0] ?? []).map(h => String(h ?? '').trim().toLowerCase())
  const col = (names: string[], fallback: number) => {
    const i = header.findIndex(h => names.some(n => h === n.toLowerCase()))
    return i >= 0 ? i : fallback
  }
  const c = {
    level: col(['Level'], 0), category: col(['Category'], 1), title: col(['Exam Title'], 2), audio: col(['Audio File', 'Audio'], 3),
    passage: col(['Transcript', 'Passage', 'Passage / Transcript'], 4), q: col(['Question'], 5),
    opts: ['A', 'B', 'C', 'D', 'E', 'F'].map((l, i) => col([`Option ${l}`], i < 4 ? 6 + i : -1)),
    answer: col(['Correct Answer'], 10), explain: col(['Explanation'], 11), voice: col(['Voice'], 12),
  }
  const cell = (r: unknown[], i: number) => (i < 0 ? '' : String(r[i] ?? '').trim())

  rows.slice(1).forEach((r, idx) => {
    const rowNo = idx + 2
    if (!r || r.every(v => String(v ?? '').trim() === '')) return
    const level = parseLevel(r[c.level])
    const category = parseCategory(r[c.category])
    const title = cell(r, c.title)
    const q = cell(r, c.q)
    const options = c.opts.map(i => cell(r, i)).filter(Boolean)
    const ans = cell(r, c.answer)
    let answer = -1
    if (/^[a-f]$/i.test(ans)) answer = OPTION_LETTERS.indexOf(ans.toUpperCase())
    else if (ans) answer = options.findIndex(o => o.toLowerCase() === ans.toLowerCase())
    const problems: string[] = []
    if (!level) problems.push('level must be Beginner, Intermediate or Advanced')
    if (!category) problems.push(`unknown category "${cell(r, c.category)}"`)
    if (!title) problems.push('exam title is empty')
    if (!q) problems.push('question is empty')
    if (options.length < 2) problems.push('needs at least 2 options')
    if (answer < 0 || answer >= options.length) problems.push(`correct answer "${ans}" does not match an option`)
    if (problems.length) { errors.push(`Row ${rowNo}: ${problems.join('; ')}`); return }
    const key = `${level}|${category}|${title.toLowerCase()}`
    if (!map.has(key)) map.set(key, { level: level!, category: category!, title, passage: '', voice: 'alloy', audioFile: '', questions: [], firstRow: rowNo })
    const ex = map.get(key)!
    const audioFile = cell(r, c.audio)
    if (audioFile && !ex.audioFile) ex.audioFile = audioFile.split(/[\\/]/).pop()!
    const passage = cell(r, c.passage)
    if (passage && !ex.passage) ex.passage = passage
    const voice = cell(r, c.voice).toLowerCase()
    if (voice && VOICES.includes(voice)) ex.voice = voice
    ex.questions.push({ q, options, answer, explain: cell(r, c.explain) })
  })
  const exams: UploadExam[] = []
  for (const ex of map.values()) {
    if (!ex.audioFile && wordCount(ex.passage) < 20) { errors.push(`"${ex.title}" (row ${ex.firstRow}): no Audio File, and the transcript is missing or shorter than 20 words — this exam is left out`); continue }
    const { firstRow: _ignored, ...rest } = ex
    void _ignored
    exams.push(rest)
  }
  return { exams, errors }
}

// ---------- page ----------
const ListeningExamsAdmin = () => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = `${baseURL}/api/eklavadmin/listening-exams`
  const headers = { Authorization: `Bearer ${user?.token}` }
  const jsonHeaders = { ...headers, 'Content-Type': 'application/json' }

  const [exams, setExams] = useState<ExamSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const [upload, setUpload] = useState<{ fileName: string; exams: UploadExam[]; errors: string[] } | null>(null)
  const [uploadMode, setUploadMode] = useState<'replace' | 'skip'>('replace')
  const [uploading, setUploading] = useState(false)
  const [uploadStep, setUploadStep] = useState('')
  // Recordings picked for the Excel upload, by lower-case file name.
  const [audioFiles, setAudioFiles] = useState<Record<string, File>>({})
  const [audioBusy, setAudioBusy] = useState(false)

  const [gen, setGen] = useState<{ level: Level; category: string; count: number; questionCount: number; publish: boolean } | null>(null)
  const [generating, setGenerating] = useState(false)
  const [genError, setGenError] = useState('')

  const [draft, setDraft] = useState<ExamDraft | null>(null)
  const [draftLoading, setDraftLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftError, setDraftError] = useState('')
  const [originalPassage, setOriginalPassage] = useState('')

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

  /** Stores one recording on the server; returns its URL. */
  const uploadAudio = async (file: File): Promise<string> => {
    const fd = new FormData()
    fd.append('audio', file)
    const res = await fetch(`${api}/upload-audio`, { method: 'POST', headers, body: fd })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.success) throw new Error(data.message || `Could not upload ${file.name}`)
    return data.audioUrl
  }

  const active = exams.filter(e => e.isActive)
  const totalQuestions = exams.reduce((n, e) => n + e.questionCount, 0)
  const countFor = (level: string, category: string) => active.filter(e => e.level === level && e.category === category).length
  const onTarget = LEVELS.reduce((n, l) => n + CATEGORIES.filter(c => countFor(l.id, c) >= TARGET).length, 0)
  const hidden = exams.length - active.length

  const visible = useMemo(() => {
    const s = search.trim().toLowerCase()
    return exams.filter(e =>
      (!levelFilter || e.level === levelFilter) &&
      (!categoryFilter || e.category === categoryFilter) &&
      (!statusFilter || (statusFilter === 'active' ? e.isActive : !e.isActive)) &&
      (!s || e.title.toLowerCase().includes(s)),
    )
  }, [exams, levelFilter, categoryFilter, statusFilter, search])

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
        setAudioFiles({})
        setUpload({ fileName: file.name, ...parsed })
      } catch {
        flash('error', 'Could not read that file. Upload an .xlsx made from the template.')
      }
    }
    reader.readAsArrayBuffer(file)
  }
  const existsAlready = (u: UploadExam) => exams.some(e => e.level === u.level && e.category === u.category && e.title.toLowerCase() === u.title.toLowerCase())

  const confirmUpload = async () => {
    if (!upload?.exams.length) return
    setUploading(true)
    try {
      // 1) store the recordings, 2) save every exam in one request.
      const payload = []
      let n = 0
      const withAudio = upload.exams.filter(u => u.audioFile).length
      for (const u of upload.exams) {
        const { audioFile, ...rest } = u
        if (!audioFile) { payload.push({ ...rest, audioSource: 'tts' }); continue }
        const file = audioFiles[audioFile.toLowerCase()]
        if (!file) throw new Error(`Audio file "${audioFile}" was not selected`)
        setUploadStep(`Uploading audio ${++n} of ${withAudio}: ${file.name}`)
        const [audioUrl, durationSec] = await Promise.all([uploadAudio(file), measureDuration(file)])
        payload.push({ ...rest, audioSource: 'upload', audioUrl, durationSec })
      }
      setUploadStep(upload.exams.some(u => !u.audioFile) ? 'Saving exams and creating voices…' : 'Saving exams…')
      const res = await fetch(`${api}/bulk`, { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ exams: payload, mode: uploadMode }) })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Upload failed')
      setUpload(null)
      const failed = data.failed?.length ? ` ${data.failed.length} failed (audio could not be made): ${data.failed.join(', ')}.` : ''
      flash(data.failed?.length ? 'error' : 'success', `Upload done: ${data.created} new, ${data.updated} updated, ${data.skipped} skipped.${failed}`)
      load()
    } catch (e: any) {
      flash('error', e.message || 'Upload failed')
    } finally {
      setUploading(false)
      setUploadStep('')
    }
  }

  const pickAudioFiles = (list: FileList | null) => {
    if (!list) return
    setAudioFiles(prev => {
      const next = { ...prev }
      for (const f of Array.from(list)) next[f.name.toLowerCase()] = f
      return next
    })
  }
  const neededAudio = upload ? upload.exams.filter(u => u.audioFile) : []
  const missingAudio = neededAudio.filter(u => !audioFiles[u.audioFile.toLowerCase()])
  const ttsInUpload = upload ? upload.exams.filter(u => !u.audioFile).length : 0

  // ---- AI generate ----
  const openGenerate = () => {
    setGenError('')
    setGen({ level: (levelFilter || 'beginner') as Level, category: categoryFilter || 'Conversations', count: 3, questionCount: 8, publish: false })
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
    setOriginalPassage('')
    const level = (levelFilter || 'beginner') as Level
    const category = categoryFilter || 'Conversations'
    setDraft({ level, category, title: '', passage: '', voice: 'alloy', order: 0, isActive: true, audioSource: 'upload', durationSec: 0, questions: [blankQuestion()] })
  }
  const openEdit = async (e: ExamSummary) => {
    setDraftError('')
    setDraftLoading(true)
    setDraft({ _id: e._id, level: e.level, category: e.category, title: e.title, passage: '', voice: e.voice, order: e.order, isActive: e.isActive, audioUrl: e.audioUrl, audioSource: e.audioSource || 'tts', durationSec: e.durationSec || 0, questions: [] })
    try {
      const res = await fetch(`${api}/${e._id}`, { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not load the exam')
      const x = data.exam
      setOriginalPassage(x.passage)
      setDraft({
        _id: x._id, level: x.level, category: x.category, title: x.title, passage: x.passage, voice: x.voice || 'alloy',
        order: x.order ?? 0, isActive: x.isActive, audioUrl: x.audioUrl, audioSource: x.audioSource || 'tts', durationSec: x.durationSec || 0,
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
    if (d.audioSource === 'upload' && !d.audioUrl) return 'Upload the audio recording.'
    if (d.audioSource === 'tts' && wordCount(d.passage) < 20) return 'The passage needs at least 20 words for the generated voice.'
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
        level: draft.level, category: draft.category, title: draft.title.trim(), passage: draft.passage.trim(), voice: draft.voice,
        order: draft.order, isActive: draft.isActive, questions,
        audioSource: draft.audioSource, audioUrl: draft.audioSource === 'upload' ? draft.audioUrl : undefined, durationSec: draft.durationSec,
      })
      const res = await fetch(draft._id ? `${api}/${draft._id}` : api, { method: draft._id ? 'PUT' : 'POST', headers: jsonHeaders, body })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save')
      flash('success', `"${draft.title.trim()}" saved${draft.audioSource === 'tts' && (!draft._id || data.audioRegenerated) ? ' — new voice created' : ''}.`)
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

  const passageChanged = !!draft?._id && draft.passage.trim() !== originalPassage.trim()
  const willVoice = draft?.audioSource === 'tts' && (passageChanged || !draft._id || !draft.audioUrl)

  const onDraftAudio = async (file: File | undefined) => {
    if (!file || !draft) return
    if (!file.type.startsWith('audio/')) { setDraftError('Choose an audio file (mp3, wav, m4a, ogg).'); return }
    if (file.size > 25 * 1024 * 1024) { setDraftError('Audio files must be under 25 MB.'); return }
    setDraftError('')
    setAudioBusy(true)
    try {
      const [audioUrl, durationSec] = await Promise.all([uploadAudio(file), measureDuration(file)])
      setDraft(d => (d ? { ...d, audioSource: 'upload', audioUrl, durationSec, audioName: file.name } : d))
    } catch (e: any) {
      setDraftError(e.message || 'Could not upload the audio')
    } finally {
      setAudioBusy(false)
    }
  }

  return (
    <AdminPage className="lex-page">
      <PageMetaData title="Listening Exam Bank" />
      <PageHeader
        icon={FaHeadphones}
        title="Listening Exam Bank"
        subtitle={`English Practice → Listening. Upload recordings with their questions — aim for ${TARGET}+ exams in every category of every level.`}
        actions={
          <>
            <button type="button" className="aui-btn" onClick={downloadTemplate}><FaDownload size={11} /> Excel template</button>
            <label className="aui-btn aui-btn-soft lex-file">
              <FaFileExcel size={12} /> Upload Excel
              <input type="file" accept=".xlsx,.xls" onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <button type="button" className="aui-btn" onClick={openGenerate} title="Optional: let AI write and voice draft exams"><FaMagic size={11} /> Generate with AI</button>
            <button type="button" className="aui-btn aui-btn-primary" onClick={openNew} title="Upload your own recording, then add its questions and options"><FaMicrophoneAlt size={11} /> Upload audio exam</button>
          </>
        }
      />

      {notice && (
        <div className={`aui-alert ${notice.tone === 'success' ? 'aui-alert-success' : ''} lex-notice`}>
          {notice.tone === 'success' ? <FaCheckCircle /> : <FaExclamationTriangle />}
          <span>{notice.text}</span>
        </div>
      )}

      <StatCards
        loading={loading}
        items={[
          { label: 'Exams', value: exams.length, icon: FaLayerGroup, tone: 'orange', hint: `${active.length} live for students` },
          { label: 'Questions', value: totalQuestions.toLocaleString('en-IN'), icon: FaListOl, tone: 'blue', hint: exams.length ? `avg ${Math.round(totalQuestions / exams.length)} per exam` : '—' },
          { label: 'Categories on target', value: `${onTarget} / ${LEVELS.length * CATEGORIES.length}`, icon: FaCheckCircle, tone: 'green', hint: `${TARGET}+ live exams` },
          { label: 'Hidden / drafts', value: hidden, icon: FaEyeSlash, tone: 'amber', hint: 'review, then switch on' },
        ]}
      />

      {/* Coverage */}
      <div className="aui-card lex-cover">
        <div className="aui-toolbar">
          <div className="aui-toolbar-title">
            <h3>Coverage</h3>
            <p>Live exams per level and category. Click a cell to filter the list below.</p>
          </div>
        </div>
        <div className="lex-grid">
          <div className="lex-grid-head" />
          {CATEGORIES.map(c => <div key={c} className="lex-grid-head">{c}</div>)}
          {LEVELS.map(l => (
            <div key={l.id} className="lex-grid-row">
              <div className="lex-grid-level" style={{ ['--lc' as any]: l.color }}>{l.name}</div>
              {CATEGORIES.map(c => {
                const n = countFor(l.id, c)
                const on = levelFilter === l.id && categoryFilter === c
                return (
                  <button key={c} type="button" className={`lex-cell is-${n >= TARGET ? 'ok' : n > 0 ? 'part' : 'none'}${on ? ' is-on' : ''}`}
                    title={`${l.name} · ${c}: ${n} live exam${n === 1 ? '' : 's'}`}
                    onClick={() => { if (on) { setLevelFilter(''); setCategoryFilter('') } else { setLevelFilter(l.id); setCategoryFilter(c) } }}>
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
            <h3>Exams</h3>
            <p>{loading ? 'Loading…' : <><b>{visible.length}</b> of {exams.length} shown</>}</p>
          </div>
          <div className="aui-toolbar-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Search exam title…" />
            <AdminSelect label="Level" value={levelFilter} onChange={setLevelFilter} options={[{ value: '', label: 'All levels' }, ...LEVELS.map(l => ({ value: l.id, label: l.name }))]} />
            <AdminSelect label="Category" value={categoryFilter} onChange={setCategoryFilter} options={[{ value: '', label: 'All categories' }, ...CATEGORIES.map(c => ({ value: c, label: c }))]} />
            <AdminSelect label="Status" value={statusFilter} onChange={setStatusFilter} options={[{ value: '', label: 'All statuses' }, { value: 'active', label: 'Live' }, { value: 'hidden', label: 'Hidden / drafts' }]} />
          </div>
        </div>

        {loading ? (
          <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading exams…</p></div>
        ) : loadError ? (
          <EmptyState icon={FaExclamationTriangle} title="Could not load exams" text={loadError} action={<button type="button" className="aui-btn" onClick={load}>Try again</button>} />
        ) : exams.length === 0 ? (
          <EmptyState icon={FaHeadphones} title="No listening exams yet"
            text="Upload a recording and add its questions and options — one exam at a time, or many at once with an Excel sheet plus the audio files. Pick the level for each exam."
            action={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="aui-btn aui-btn-primary" onClick={openNew}><FaMicrophoneAlt size={11} /> Upload audio exam</button>
                <button type="button" className="aui-btn" onClick={openGenerate}><FaMagic size={11} /> Generate with AI</button>
              </div>
            } />
        ) : visible.length === 0 ? (
          <EmptyState icon={FaSearch} title="No exams match" text="Try a different level, category, status or title."
            action={<button type="button" className="aui-btn" onClick={() => { setSearch(''); setLevelFilter(''); setCategoryFilter(''); setStatusFilter('') }}>Clear filters</button>} />
        ) : (
          <div className="aui-table-scroll">
            <table className="aui-table">
              <thead>
                <tr><th>#</th><th>Exam</th><th>Level</th><th>Category</th><th>Questions</th><th>Audio</th><th>Status</th><th className="text-end">Actions</th></tr>
              </thead>
              <tbody>
                {visible.map((e, i) => (
                  <tr key={e._id} className={e.isActive ? '' : 'lex-off'}>
                    <td className="aui-num">{i + 1}</td>
                    <td>
                      <button type="button" className="lex-title" onClick={() => openEdit(e)}>{e.title}</button>
                      <div className="lex-sub">
                        {e.source === 'ai' && <span className="aui-badge aui-badge-purple"><FaRobot size={9} /> AI</span>}
                        {e.source === 'excel' && <span className="aui-badge aui-badge-muted">Excel</span>}
                        {e.audioSource === 'upload'
                          ? <span className="aui-badge aui-badge-blue"><FaMicrophoneAlt size={9} /> Recording</span>
                          : <span className="aui-badge aui-badge-muted">Voice: {e.voice}</span>}
                        <span>{e.durationSec ? fmtDur(e.durationSec) : e.words ? `${e.words} words` : ''}</span>
                      </div>
                    </td>
                    <td><span className="lex-level" style={{ ['--lc' as any]: levelColor(e.level) }}>{levelName(e.level)}</span></td>
                    <td>{e.category}</td>
                    <td><span className={`aui-badge ${e.questionCount >= 8 ? 'aui-badge-green' : 'aui-badge-amber'}`}>{e.questionCount}</span></td>
                    <td>{e.audioUrl ? <audio className="lex-audio" controls preload="none" src={e.audioUrl} /> : <span className="aui-badge aui-badge-red">missing</span>}</td>
                    <td>
                      <label className="lex-switch" title={e.isActive ? 'Live: students see this exam' : 'Hidden from students'}>
                        <input type="checkbox" checked={e.isActive} onChange={() => toggleActive(e)} />
                        <span className="aui-toggle-track" />
                        <span>{e.isActive ? 'Live' : 'Off'}</span>
                      </label>
                    </td>
                    <td className="text-end">
                      <div className="lex-actions">
                        <button type="button" className="aui-icon-btn" title="Edit" aria-label="Edit" onClick={() => openEdit(e)}><FaEdit size={11} /></button>
                        <button type="button" className="aui-icon-btn lex-del" title="Delete" aria-label="Delete" onClick={() => setDeleteExam(e)}><FaTrash size={11} /></button>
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
              <span className="lex-head-icon"><FaMagic /></span>
              <div><h3>Generate exams with AI</h3><p>Passage, questions, explanations and audio — ready to review</p></div>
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
                  <label className="aui-label">Category</label>
                  <select className="aui-input" value={gen.category} onChange={e => setGen({ ...gen, category: e.target.value })}>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c} ({countFor(gen.level, c)} live)</option>)}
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
              {generating && <p className="lex-wait"><FaSpinner className="aui-spin" /> Writing and recording {gen.count} exam{gen.count === 1 ? '' : 's'} — about 15 seconds each. Keep this window open.</p>}
              {genError && <p className="lex-err"><FaExclamationTriangle /> {genError}</p>}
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
              <span className="lex-head-icon"><FaFileExcel /></span>
              <div>
                <h3>Check the upload</h3>
                <p>{upload.fileName} · {upload.exams.length} exam{upload.exams.length === 1 ? '' : 's'} · {upload.exams.reduce((n, e) => n + e.questions.length, 0)} questions</p>
              </div>
            </div>
            <div className="aui-modal-body">
              {upload.errors.length > 0 && (
                <div className="aui-alert lex-errors">
                  <FaExclamationTriangle />
                  <div>
                    <b>{upload.errors.length} problem{upload.errors.length === 1 ? '' : 's'} — these rows/exams will be left out:</b>
                    <ul>{upload.errors.slice(0, 12).map((er, i) => <li key={i}>{er}</li>)}</ul>
                    {upload.errors.length > 12 && <small>…and {upload.errors.length - 12} more</small>}
                  </div>
                </div>
              )}
              {upload.exams.length > MAX_UPLOAD && (
                <div className="aui-alert lex-errors"><FaExclamationTriangle /><span>This file has {upload.exams.length} exams. Upload at most {MAX_UPLOAD} at a time — split the file.</span></div>
              )}
              {ttsInUpload > MAX_UPLOAD_TTS && (
                <div className="aui-alert lex-errors"><FaExclamationTriangle /><span>{ttsInUpload} exams have no Audio File (generated voice). At most {MAX_UPLOAD_TTS} per upload — attach recordings or split the file.</span></div>
              )}
              {neededAudio.length > 0 && (
                <div className={`lex-audio-pick ${missingAudio.length ? '' : 'is-ok'}`}>
                  <div>
                    <b><FaFileAudio /> Audio files: {neededAudio.length - missingAudio.length} of {neededAudio.length} selected</b>
                    <small>{missingAudio.length ? <>Still needed: {missingAudio.slice(0, 4).map(u => u.audioFile).join(', ')}{missingAudio.length > 4 ? ` +${missingAudio.length - 4} more` : ''}</> : 'Every recording named in the sheet is attached.'}</small>
                  </div>
                  <label className="aui-btn aui-btn-soft lex-file">
                    <FaUpload size={11} /> Select audio files
                    <input type="file" accept="audio/*" multiple onChange={e => { pickAudioFiles(e.target.files); e.target.value = '' }} />
                  </label>
                </div>
              )}
              {upload.exams.length > 0 && (
                <>
                  <table className="aui-table lex-preview">
                    <thead><tr><th>Exam</th><th>Level</th><th>Category</th><th>Audio</th><th>Questions</th><th /></tr></thead>
                    <tbody>
                      {upload.exams.map((u, i) => (
                        <tr key={i}>
                          <td>{u.title}</td>
                          <td>{levelName(u.level)}</td>
                          <td>{u.category}</td>
                          <td>
                            {!u.audioFile ? <span className="aui-badge aui-badge-muted">Generated voice</span>
                              : audioFiles[u.audioFile.toLowerCase()] ? <span className="aui-badge aui-badge-green"><FaCheckCircle size={9} /> {u.audioFile}</span>
                              : <span className="aui-badge aui-badge-red">{u.audioFile} — not selected</span>}
                          </td>
                          <td><span className="aui-badge aui-badge-green">{u.questions.length}</span></td>
                          <td>{existsAlready(u) ? <span className="aui-badge aui-badge-blue">exists</span> : <span className="aui-badge aui-badge-muted">new</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {upload.exams.some(existsAlready) && (
                    <div className="lex-mode">
                      <span>Exams that already exist:</span>
                      <label><input type="radio" checked={uploadMode === 'replace'} onChange={() => setUploadMode('replace')} /> Replace passage &amp; questions</label>
                      <label><input type="radio" checked={uploadMode === 'skip'} onChange={() => setUploadMode('skip')} /> Skip them</label>
                    </div>
                  )}
                  {uploading && uploadStep ? <p className="lex-wait"><FaSpinner className="aui-spin" /> {uploadStep}</p>
                    : ttsInUpload > 0 && <p className="lex-wait">{ttsInUpload} exam{ttsInUpload === 1 ? '' : 's'} without an Audio File will get a generated voice — about 5 seconds each.</p>}
                </>
              )}
            </div>
            <div className="aui-modal-foot">
              <button type="button" className="aui-btn" onClick={() => setUpload(null)} disabled={uploading}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={confirmUpload}
                disabled={uploading || !upload.exams.length || upload.exams.length > MAX_UPLOAD || ttsInUpload > MAX_UPLOAD_TTS || missingAudio.length > 0}>
                {uploading ? <FaSpinner className="aui-spin" /> : <FaCheckCircle size={11} />} {uploading ? 'Uploading…' : missingAudio.length ? `Select ${missingAudio.length} more audio file${missingAudio.length === 1 ? '' : 's'}` : `Upload ${upload.exams.length} exam${upload.exams.length === 1 ? '' : 's'}`}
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
              <span className="lex-head-icon"><FaHeadphones /></span>
              <div>
                <h3>{draft._id ? 'Edit listening exam' : 'New listening exam'}</h3>
                <p>{levelName(draft.level)} · {draft.category} · {draft.questions.length} question{draft.questions.length === 1 ? '' : 's'}</p>
              </div>
            </div>
            <div className="aui-modal-body">
              {draftLoading ? (
                <div className="aui-empty"><FaSpinner className="aui-spin" /><p>Loading…</p></div>
              ) : (
                <>
                  <div className="lex-meta">
                    <div className="aui-field lex-meta-title">
                      <label className="aui-label">Exam title</label>
                      <input className="aui-input" value={draft.title} maxLength={120} onChange={e => setDraft({ ...draft, title: e.target.value })} />
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Level</label>
                      <select className="aui-input" value={draft.level} onChange={e => setDraft({ ...draft, level: e.target.value as Level })}>
                        {LEVELS.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </div>
                    <div className="aui-field">
                      <label className="aui-label">Category</label>
                      <select className="aui-input" value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })}>
                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <label className="lex-switch lex-meta-active">
                      <input type="checkbox" checked={draft.isActive} onChange={e => setDraft({ ...draft, isActive: e.target.checked })} />
                      <span className="aui-toggle-track" />
                      <span>{draft.isActive ? 'Live' : 'Off'}</span>
                    </label>
                  </div>

                  <div className="lex-audio-box">
                    <div className="lex-audio-head">
                      <span className="aui-label">Audio</span>
                      <div className="lex-seg" role="group" aria-label="Audio source">
                        <button type="button" className={draft.audioSource === 'upload' ? 'is-on' : ''} onClick={() => setDraft({ ...draft, audioSource: 'upload' })}><FaMicrophoneAlt size={10} /> Upload recording</button>
                        <button type="button" className={draft.audioSource === 'tts' ? 'is-on' : ''} onClick={() => setDraft({ ...draft, audioSource: 'tts' })}><FaRobot size={10} /> Generate voice from text</button>
                      </div>
                    </div>
                    {draft.audioSource === 'upload' ? (
                      <div className="lex-audio-up">
                        {audioBusy ? <span className="lex-wait"><FaSpinner className="aui-spin" /> Uploading audio…</span>
                          : draft.audioUrl && (draft.audioName || draft._id) ? (
                            <>
                              <audio controls preload="metadata" src={draft.audioUrl} />
                              <small>{draft.audioName ?? 'Current recording'}{draft.durationSec ? ` · ${fmtDur(draft.durationSec)}` : ''}</small>
                            </>
                          ) : <small className="lex-muted">mp3, wav, m4a or ogg · up to 25 MB</small>}
                        <label className="aui-btn aui-btn-soft lex-file">
                          <FaUpload size={11} /> {draft.audioUrl ? 'Replace file' : 'Choose audio file'}
                          <input type="file" accept="audio/*" onChange={e => { onDraftAudio(e.target.files?.[0]); e.target.value = '' }} />
                        </label>
                      </div>
                    ) : (
                      <div className="lex-audio-up">
                        <select className="aui-input lex-voice" value={draft.voice} onChange={e => setDraft({ ...draft, voice: e.target.value })} aria-label="Voice">
                          {VOICES.map(v => <option key={v} value={v}>Voice: {v}</option>)}
                        </select>
                        {draft.audioUrl && !willVoice ? <audio controls preload="none" src={draft.audioUrl} />
                          : <small className="lex-hint">The server will voice the passage below when you save.</small>}
                      </div>
                    )}
                  </div>

                  <div className="aui-field lex-passage">
                    <label className="aui-label">
                      {draft.audioSource === 'upload' ? 'Transcript (optional — shown to students after they submit)' : 'Passage (read aloud)'}
                      <span className="lex-count">{wordCount(draft.passage)} words</span>
                    </label>
                    <textarea className="aui-input" rows={5} value={draft.passage} onChange={e => setDraft({ ...draft, passage: e.target.value })}
                      placeholder={draft.audioSource === 'upload' ? 'The words spoken in the recording (recommended).' : 'The text the student will hear. For dialogues, name the speakers: “Riya: …”'} />
                  </div>

                  <div className="lex-qs">
                    {draft.questions.map((q, i) => (
                      <div key={i} className="lex-q">
                        <div className="lex-q-head">
                          <span className="lex-q-no">Q{i + 1}</span>
                          <textarea className="aui-input" rows={2} placeholder="Question text" value={q.q} onChange={e => setQ(i, { q: e.target.value })} />
                          <button type="button" className="aui-icon-btn lex-del" title="Remove question" aria-label="Remove question"
                            onClick={() => setDraft({ ...draft, questions: draft.questions.filter((_, j) => j !== i) })}><FaTimes size={11} /></button>
                        </div>
                        <div className="lex-opts">
                          {q.options.map((o, oi) => (
                            <label key={oi} className={`lex-opt${q.answer === oi ? ' is-correct' : ''}`} title="Select the correct answer">
                              <input type="radio" name={`lans-${i}`} checked={q.answer === oi} onChange={() => setQ(i, { answer: oi })} />
                              <span className="lex-opt-letter">{OPTION_LETTERS[oi]}</span>
                              <input className="aui-input" value={o} placeholder={`Option ${OPTION_LETTERS[oi]}${oi > 1 ? ' (optional)' : ''}`}
                                onChange={e => setQ(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} />
                            </label>
                          ))}
                        </div>
                        <input className="aui-input lex-explain" value={q.explain} placeholder="Explanation shown after submitting (recommended)" onChange={e => setQ(i, { explain: e.target.value })} />
                      </div>
                    ))}
                  </div>
                  <button type="button" className="aui-btn lex-add" onClick={() => setDraft({ ...draft, questions: [...draft.questions, blankQuestion()] })}>
                    <FaPlus size={10} /> Add question
                  </button>
                </>
              )}
            </div>
            <div className="aui-modal-foot lex-foot">
              {draftError ? <span className="lex-err"><FaExclamationTriangle /> {draftError}</span> : <span className="lex-muted">The radio button marks the correct answer.</span>}
              <button type="button" className="aui-btn" onClick={() => setDraft(null)} disabled={saving}>Cancel</button>
              <button type="button" className="aui-btn aui-btn-primary" onClick={saveDraft} disabled={saving || draftLoading || audioBusy}>
                {saving ? <FaSpinner className="aui-spin" /> : <FaSave size={11} />} {saving && willVoice ? 'Saving & creating voice…' : 'Save exam'}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* Delete */}
      <Modal show={!!deleteExam} onHide={() => !deleting && setDeleteExam(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-modal-head">
          <span className="lex-head-icon lex-head-danger"><FaTrash /></span>
          <div><h3>Delete this exam?</h3><p>{deleteExam?.title}</p></div>
        </div>
        <div className="aui-modal-body">
          <p className="lex-modal-text">The exam and its {deleteExam?.questionCount} questions are removed for good. Students' past scores stay. To hide it and keep it, switch it off instead.</p>
        </div>
        <div className="aui-modal-foot">
          <button type="button" className="aui-btn" onClick={() => setDeleteExam(null)} disabled={deleting}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? <FaSpinner className="aui-spin" /> : <FaTrash size={11} />} Delete
          </button>
        </div>
      </Modal>

      <style>{LEX_CSS}</style>
    </AdminPage>
  )
}

const LEX_CSS = `
  .lex-file { position: relative; cursor: pointer; margin: 0; }
  .lex-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
  .lex-notice { margin-bottom: 1rem; }
  .lex-cover { margin: 1rem 0; }
  .lex-grid { display: grid; grid-template-columns: 130px repeat(7, minmax(0, 1fr)); gap: 8px; padding: 0.4rem 1.1rem 1.1rem; }
  .lex-grid-row { display: contents; }
  .lex-grid-head { color: #9da2a8; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; text-align: center; align-self: end; }
  .lex-grid-level { display: flex; align-items: center; padding-left: 10px; border-left: 3px solid var(--lc); color: #eceef0; font-size: 0.84rem; font-weight: 700; }
  .lex-cell { display: flex; align-items: baseline; justify-content: center; gap: 3px; padding: 12px 6px; border: 1px solid #2c3034; border-radius: 10px; background: #111315; color: #eceef0; cursor: pointer; }
  .lex-cell b { font-size: 1.2rem; font-weight: 800; }
  .lex-cell small { color: #6b7280; font-size: 0.72rem; }
  .lex-cell.is-none b { color: #fb737a; } .lex-cell.is-part b { color: #fbbf24; } .lex-cell.is-ok b { color: #45dd75; }
  .lex-cell:hover { border-color: #454a50; }
  .lex-cell.is-on { border-color: #ff7a00; background: rgba(255,122,0,0.08); }
  .lex-title { padding: 0; border: 0; background: none; color: #eceef0; font-weight: 650; text-align: left; cursor: pointer; }
  .lex-title:hover { color: #ff9a3c; }
  .lex-sub { display: flex; align-items: center; gap: 6px; margin-top: 3px; color: #858a90; font-size: 0.72rem; }
  .lex-level { display: inline-flex; align-items: center; gap: 6px; color: #d1d5db; font-size: 0.8rem; white-space: nowrap; }
  .lex-level::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--lc); }
  .lex-audio { width: 190px; height: 32px; }
  .lex-off td { opacity: 0.55; } .lex-off td:nth-last-child(-n+2) { opacity: 1; }
  .lex-actions { display: inline-flex; gap: 6px; }
  .lex-switch { position: relative; display: inline-flex; align-items: center; gap: 7px; margin: 0; color: #9da2a8; font-size: 0.72rem; font-weight: 650; cursor: pointer; }
  .lex-switch input { position: absolute; opacity: 0; pointer-events: none; }
  .lex-switch .aui-toggle-track { margin-top: 0; }
  .lex-switch input:checked + .aui-toggle-track { background: #31c45e; }
  .lex-switch input:checked + .aui-toggle-track::after { background: #fff; transform: translateX(16px); }
  .lex-switch input:checked ~ span:last-child { color: #45dd75; }
  .lex-switch span:last-child { min-width: 30px; }
  .lex-del:hover { border-color: rgba(251,95,103,0.55) !important; color: #fb737a !important; }
  .lex-head-icon { display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 10px; background: rgba(255,122,0,0.12); color: #ff9a3c; }
  .lex-head-danger { background: rgba(251,95,103,0.12); color: #fb737a; }
  .lex-modal-text { margin: 0; color: #c4c8cc; font-size: 0.86rem; line-height: 1.55; }
  .lex-errors { align-items: flex-start; margin-bottom: 1rem; }
  .lex-errors ul { margin: 6px 0 0; padding-left: 18px; font-size: 0.8rem; }
  .lex-preview td, .lex-preview th { font-size: 0.82rem; }
  .lex-mode { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 1rem; padding: 0.75rem 1rem; border: 1px solid #2c3034; border-radius: 10px; color: #c4c8cc; font-size: 0.84rem; }
  .lex-mode label { display: inline-flex; align-items: center; gap: 6px; margin: 0; cursor: pointer; }
  .lex-wait { display: flex; align-items: center; gap: 8px; margin: 1rem 0 0; color: #9da2a8; font-size: 0.8rem; }
  .lex-err { display: inline-flex; align-items: center; gap: 6px; margin: 0.75rem 0 0; color: #fb737a; font-size: 0.82rem; }
  .lex-meta { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr auto; gap: 12px; align-items: end; }
  .lex-meta .aui-field { margin-bottom: 0; }
  .lex-meta-active { margin-bottom: 10px !important; }
  .lex-audio-box { margin-top: 1rem; padding: 12px 14px; border: 1px solid #2c3034; border-radius: 12px; background: #111315; }
  .lex-audio-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
  .lex-audio-head .aui-label { margin: 0; }
  .lex-seg { display: inline-flex; padding: 3px; border: 1px solid #2c3034; border-radius: 9px; background: #17191c; }
  .lex-seg button { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border: 0; border-radius: 7px; background: transparent; color: #9da2a8; font-size: 0.76rem; font-weight: 650; cursor: pointer; }
  .lex-seg button.is-on { background: rgba(255,122,0,0.15); color: #ff9a3c; }
  .lex-audio-up { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .lex-audio-up audio { flex: 1; min-width: 260px; height: 36px; }
  .lex-audio-up small { color: #9da2a8; font-size: 0.76rem; }
  .lex-voice { width: 180px; }
  .lex-audio-pick { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 1rem; padding: 12px 14px; border: 1px dashed rgba(251,191,36,0.5); border-radius: 10px; background: rgba(251,191,36,0.06); }
  .lex-audio-pick.is-ok { border-color: rgba(69,221,117,0.5); background: rgba(69,221,117,0.06); }
  .lex-audio-pick b { display: flex; align-items: center; gap: 8px; color: #eceef0; font-size: 0.86rem; }
  .lex-audio-pick small { display: block; margin-top: 3px; color: #9da2a8; font-size: 0.76rem; }
  .lex-passage { margin-top: 1rem; }
  .lex-passage textarea { resize: vertical; line-height: 1.6; }
  .lex-passage audio { width: 100%; margin-top: 6px; }
  .lex-count { float: right; color: #858a90; font-weight: 500; }
  .lex-hint { color: #fbbf24; font-size: 0.76rem; }
  .lex-qs { display: flex; flex-direction: column; gap: 12px; margin-top: 0.5rem; }
  .lex-q { padding: 12px; border: 1px solid #2c3034; border-radius: 12px; background: #111315; }
  .lex-q-head { display: flex; align-items: flex-start; gap: 10px; }
  .lex-q-head textarea { flex: 1; resize: vertical; min-height: 44px; }
  .lex-q-no { flex: 0 0 auto; min-width: 36px; padding: 6px 0; color: #ff9a3c; font-size: 0.8rem; font-weight: 800; }
  .lex-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 10px 0 8px 46px; }
  .lex-opt { position: relative; display: flex; align-items: center; gap: 8px; margin: 0; cursor: pointer; }
  .lex-opt input[type=radio] { position: absolute; opacity: 0; pointer-events: none; }
  .lex-opt-letter { display: grid; place-items: center; width: 28px; height: 28px; flex: 0 0 28px; border: 1px solid #3a3f45; border-radius: 50%; color: #9da2a8; font-size: 0.74rem; font-weight: 800; }
  .lex-opt.is-correct .lex-opt-letter { border-color: #31c45e; background: #31c45e; color: #fff; }
  .lex-opt.is-correct .aui-input { border-color: rgba(49,196,94,0.55); }
  .lex-explain { margin-left: 46px; width: calc(100% - 46px); font-size: 0.82rem; }
  .lex-add { margin-top: 12px; }
  .lex-foot { gap: 10px; }
  .lex-foot > span { margin: 0 auto 0 0; font-size: 0.8rem; }
  .lex-muted { color: #858a90; }
  @media (max-width: 1000px) {
    .lex-grid { grid-template-columns: 100px repeat(7, minmax(52px, 1fr)); overflow-x: auto; }
    .lex-meta { grid-template-columns: 1fr 1fr; }
    .lex-opts { grid-template-columns: 1fr; margin-left: 0; }
    .lex-explain { margin-left: 0; width: 100%; }
  }
`

export default ListeningExamsAdmin
