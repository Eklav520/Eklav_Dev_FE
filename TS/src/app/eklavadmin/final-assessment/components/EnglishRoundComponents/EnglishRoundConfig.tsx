import React, { useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react'
import { Spinner } from 'react-bootstrap'
import {
  FaTrash, FaUpload, FaPlus, FaDownload, FaHeadphones, FaMicrophone, FaBookOpen, FaSpellCheck, FaPen,
  FaImage, FaMusic, FaCheckCircle, FaExclamationTriangle, FaRobot, FaClock,
} from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import {
  SECTIONS, SKILL_GROUPS, SECTION_BY_KEY, SCORING_LABEL, groupColor,
  type EnglishSection, type SkillGroup,
} from './englishSections'

const baseURL = import.meta.env.VITE_API_BASE_URL || ''

// The exam's English part: admins add each section's questions here (one at a time, or by CSV
// for text-only sections). Students only see sections that have questions.

interface EnglishQuestion {
  _id: string
  section: EnglishSection
  question: string
  passage?: string
  optionA?: string; optionB?: string; optionC?: string; optionD?: string
  correctOptionKey?: string
  correctAnswer?: string
  explanation?: string
  sentence?: string
  audioUrl?: string
  imageUrl?: string
  points?: string[]
  parts?: string[]
  prompt?: string
  evaluationCriteria?: string[]
  maxWords?: number
  timeLimit?: number
  marks: number
}

interface Props {
  defaultExamId?: string
  readOnly?: boolean
}

const GROUP_ICON: Record<SkillGroup, React.ReactNode> = {
  listening: <FaHeadphones />, speaking: <FaMicrophone />, reading: <FaBookOpen />, grammar: <FaSpellCheck />, writing: <FaPen />,
}
const EVAL_CRITERIA_OPTIONS = ['Grammar', 'Vocabulary', 'Clarity', 'Structure', 'Professional Tone', 'Relevance', 'Conclusion']
const TIME_OPTIONS = [15, 30, 45, 60, 90, 120, 180]

// ── CSV helpers ───────────────────────────────────────────────────────────────
// Handles quoted values with commas, "" escapes and new lines inside quotes
function parseCSV(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++ }
      else if (c === '"') q = false
      else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cur); rows.push(row); row = []; cur = ''
    } else cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows.filter(r => r.some(v => v.trim()) && !r[0]?.trim().startsWith('#'))
}
function downloadTemplate(section: EnglishSection) {
  const info = SECTION_BY_KEY[section]
  if (!info.csv) return
  const content = [info.csv.join(','), ...(info.csvExample || [])].join('\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `english_${section}_template.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// A labelled form field (module level, so its input keeps focus while typing)
function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="ex-field">
      <span className="ex-label">{label}</span>
      {children}
      {hint && <span className="ex-hint">{hint}</span>}
    </div>
  )
}

const emptyForm = (section: EnglishSection) => ({
  question: '', passage: '', sentence: '', prompt: '',
  optionA: '', optionB: '', optionC: '', optionD: '', correctOptionKey: '', correctAnswer: '', explanation: '',
  audioUrl: '', imageUrl: '', points: '', parts: '',
  maxWords: section === 'essay_writing' ? 400 : 200,
  evaluationCriteria: section === 'email_writing' ? ['Grammar', 'Professional Tone', 'Clarity', 'Structure'] : ['Grammar', 'Vocabulary', 'Structure', 'Relevance'],
  marks: SECTION_BY_KEY[section].defaults.marks,
  timeLimit: SECTION_BY_KEY[section].defaults.timeLimit || 0,
  grammarType: 'mcq' as 'mcq' | 'fill',
})
type Form = ReturnType<typeof emptyForm>

export default function EnglishRoundConfig({ defaultExamId, readOnly }: Props) {
  const { user } = useAuthContext()
  const authHeaders = { Authorization: `Bearer ${user?.token}` }
  const examId = defaultExamId

  const [group, setGroup] = useState<SkillGroup>('listening')
  const [section, setSection] = useState<EnglishSection>('listen_repeat')
  const [questions, setQuestions] = useState<EnglishQuestion[]>([])
  const [loading, setLoading] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [form, setForm] = useState<Form>(() => emptyForm('listen_repeat'))
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [uploadingMedia, setUploadingMedia] = useState<'image' | 'audio' | null>(null)
  const [csvBusy, setCsvBusy] = useState(false)
  const csvRef = useRef<HTMLInputElement>(null)

  useInsertionEffect(() => {
    let el = document.getElementById('ex-admin-styles') as HTMLStyleElement | null
    if (!el) { el = document.createElement('style'); el.id = 'ex-admin-styles'; document.head.appendChild(el) }
    if (el.textContent !== EX_CSS) el.textContent = EX_CSS
  }, [])

  const info = SECTION_BY_KEY[section]
  const color = groupColor(info.group)
  const sectionQs = questions.filter(q => q.section === section)
  const countBy = (s: EnglishSection) => questions.filter(q => q.section === s).length
  const marksBy = (s: EnglishSection) => questions.filter(q => q.section === s).reduce((t, q) => t + (q.marks || 0), 0)
  const totalMarks = questions.reduce((t, q) => t + (q.marks || 0), 0)

  // Passages already added (Listening passage / Reading comprehension) — new questions can join one
  const existingPassages = useMemo(() => {
    const key = section === 'listening_passage' ? 'audioUrl' : section === 'reading_comprehension' ? 'passage' : null
    if (!key) return []
    return [...new Set(sectionQs.map(q => (q as any)[key]).filter(Boolean))] as string[]
  }, [section, questions])

  const fetchQuestions = async () => {
    if (!examId) return
    setLoading(true)
    try {
      const res = await fetch(`${baseURL}/api/assessment/admin/exam/${examId}/english-questions`, { headers: authHeaders })
      const data = await res.json()
      if (data.success) setQuestions(data.questions || [])
    } catch { }
    setLoading(false)
  }
  useEffect(() => { fetchQuestions() }, [examId])

  const pickSection = (s: EnglishSection) => {
    setSection(s); setGroup(SECTION_BY_KEY[s].group); setForm(emptyForm(s)); setMsg(null)
  }
  const pickGroup = (g: SkillGroup) => {
    const first = SECTIONS.find(s => s.group === g)!
    pickSection(first.key)
  }
  const set = (patch: Partial<Form>) => setForm(f => ({ ...f, ...patch }))

  // ── Media upload (picture / audio) ──
  const uploadMedia = async (file: File, kind: 'image' | 'audio') => {
    setUploadingMedia(kind); setMsg(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch(`${baseURL}/api/assessment/admin/english-media`, { method: 'POST', headers: authHeaders, body: fd })
      const data = await res.json()
      if (!data.success) throw new Error(data.message || 'Upload failed')
      set(kind === 'image' ? { imageUrl: data.url } : { audioUrl: data.url })
    } catch (e: any) {
      setMsg({ type: 'err', text: e.message || 'Upload failed' })
    }
    setUploadingMedia(null)
  }

  // ── Add one question ──
  const save = async () => {
    if (!examId) return
    setSaving(true); setMsg(null)
    const isFill = section === 'grammar' && form.grammarType === 'fill'
    const body: any = {
      section,
      question: form.question, passage: form.passage, sentence: form.sentence, prompt: form.prompt,
      optionA: isFill ? '' : form.optionA, optionB: isFill ? '' : form.optionB,
      optionC: isFill ? '' : form.optionC, optionD: isFill ? '' : form.optionD,
      correctOptionKey: isFill ? '' : form.correctOptionKey,
      correctAnswer: isFill ? form.correctAnswer : '',
      explanation: form.explanation,
      audioUrl: form.audioUrl, imageUrl: form.imageUrl,
      points: form.points, parts: form.parts,
      evaluationCriteria: form.evaluationCriteria, maxWords: form.maxWords,
      marks: form.marks, timeLimit: form.timeLimit || undefined,
    }
    try {
      const res = await fetch(`${baseURL}/api/assessment/admin/exam/${examId}/english-questions/item`, {
        method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.message || 'Could not save')
      setMsg({ type: 'ok', text: `Added to ${info.label}.` })
      // Keep the shared passage / audio so the next question can join it
      setForm(f => ({ ...emptyForm(section), passage: f.passage, audioUrl: section === 'listening_passage' ? f.audioUrl : '', grammarType: f.grammarType, marks: f.marks, timeLimit: f.timeLimit }))
      fetchQuestions()
    } catch (e: any) {
      setMsg({ type: 'err', text: e.message })
    }
    setSaving(false)
  }

  // ── CSV upload (text-only sections) ──
  const uploadCSV = async (file: File) => {
    if (!examId || !info.csv) return
    setCsvBusy(true); setMsg(null)
    try {
      const rows = parseCSV(await file.text())
      if (rows.length < 2) throw new Error('The file has no question rows.')
      const head = rows[0].map(h => h.trim().toLowerCase())
      let lastPassage = ''
      const items = rows.slice(1).map(r => {
        const get = (k: string) => (r[head.indexOf(k.toLowerCase())] ?? '').trim()
        const item: any = { section }
        info.csv!.forEach(col => { item[col] = get(col) })
        if (section === 'reading_comprehension') {
          if (item.passage) lastPassage = item.passage
          item.passage = lastPassage
        }
        return item
      })
      const res = await fetch(`${baseURL}/api/assessment/admin/exam/${examId}/english-questions/bulk`, {
        method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ questions: items }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.message || 'Upload failed')
      const skipped: any[] = data.skipped || []
      setMsg({
        type: skipped.length ? 'err' : 'ok',
        text: `Added ${data.inserted} question${data.inserted === 1 ? '' : 's'} to ${info.label}.` +
          (skipped.length ? ` Skipped ${skipped.length}: ${skipped.slice(0, 3).map(s => `row ${s.row + 1} (${s.reason})`).join(', ')}${skipped.length > 3 ? '…' : ''}` : ''),
      })
      fetchQuestions()
    } catch (e: any) {
      setMsg({ type: 'err', text: e.message || 'Upload failed' })
    }
    setCsvBusy(false)
    if (csvRef.current) csvRef.current.value = ''
  }

  const remove = async (id: string) => {
    if (!confirm('Delete this question?')) return
    setDeletingId(id)
    try {
      await fetch(`${baseURL}/api/assessment/admin/english-questions/${id}`, { method: 'DELETE', headers: authHeaders })
      setQuestions(q => q.filter(x => x._id !== id))
    } catch { }
    setDeletingId(null)
  }

  if (readOnly) {
    return <div className="ex-locked">🔒 Exam is in progress — editing is disabled.</div>
  }

  // ── Form fields per section ──
  const marksAndTime = (withTime: boolean) => (
    <div className="ex-row">
      <Field label="Marks">
        <input type="number" min={1} max={100} className="ex-input" value={form.marks} onChange={e => set({ marks: Number(e.target.value) })} />
      </Field>
      {withTime && (
        <Field label="Recording time">
          <select className="ex-input" value={form.timeLimit} onChange={e => set({ timeLimit: Number(e.target.value) })}>
            {TIME_OPTIONS.map(t => <option key={t} value={t}>{t < 60 ? `${t} seconds` : `${t / 60} min${t > 60 ? 's' : ''}`}</option>)}
          </select>
        </Field>
      )}
    </div>
  )
  const mcqFields = () => (
    <>
      <Field label="Question"><textarea rows={2} className="ex-input" value={form.question} onChange={e => set({ question: e.target.value })} placeholder="Type the question" /></Field>
      <div className="ex-opts">
        {(['A', 'B', 'C', 'D'] as const).map(k => (
          <div key={k} className={'ex-opt' + (form.correctOptionKey === k ? ' on' : '')}>
            <button type="button" className="ex-opt-key" onClick={() => set({ correctOptionKey: k })} title="Mark as the correct answer">{k}</button>
            <input className="ex-input" value={(form as any)[`option${k}`]} onChange={e => set({ [`option${k}`]: e.target.value } as any)} placeholder={`Option ${k}${k > 'B' ? ' (optional)' : ''}`} />
          </div>
        ))}
      </div>
      <span className="ex-hint">Click a letter to mark the correct answer{form.correctOptionKey ? ` — ${form.correctOptionKey} is correct` : ''}.</span>
      <Field label="Explanation (optional)"><input className="ex-input" value={form.explanation} onChange={e => set({ explanation: e.target.value })} placeholder="Why this answer is correct" /></Field>
    </>
  )
  const mediaPicker = (kind: 'image' | 'audio') => {
    const url = kind === 'image' ? form.imageUrl : form.audioUrl
    return (
      <div className="ex-media">
        {url ? (
          kind === 'image' ? <img src={url} alt="" className="ex-media-img" /> : <audio src={url} controls className="ex-media-audio" />
        ) : (
          <div className="ex-media-empty">{kind === 'image' ? <FaImage /> : <FaMusic />} No {kind === 'image' ? 'picture' : 'audio'} yet</div>
        )}
        <label className="ex-btn ghost">
          {uploadingMedia === kind ? <Spinner size="sm" animation="border" /> : <FaUpload />}
          {url ? 'Replace' : `Upload ${kind === 'image' ? 'picture' : 'audio'}`}
          <input type="file" accept={kind === 'image' ? 'image/*' : 'audio/*'} hidden onChange={e => { const f = e.target.files?.[0]; if (f) uploadMedia(f, kind); e.target.value = '' }} />
        </label>
      </div>
    )
  }

  const formBody = () => {
    switch (section) {
      case 'listen_repeat':
        return <>
          <Field label="Audio clip">{mediaPicker('audio')}</Field>
          <Field label="What the audio says" hint="The student's repetition is compared word by word with this. Students don't see it.">
            <textarea rows={2} className="ex-input" value={form.sentence} onChange={e => set({ sentence: e.target.value })} placeholder="e.g. Please submit the report before Friday." />
          </Field>
          {marksAndTime(true)}
        </>
      case 'listening_passage':
        return <>
          <Field label="Passage audio">
            {existingPassages.length > 0 && (
              <select className="ex-input" value={existingPassages.includes(form.audioUrl) ? form.audioUrl : ''} onChange={e => set({ audioUrl: e.target.value })} style={{ marginBottom: 8 }}>
                <option value="">— New passage (upload audio below) —</option>
                {existingPassages.map((u, i) => <option key={u} value={u}>Passage {i + 1} (add another question to it)</option>)}
              </select>
            )}
            {mediaPicker('audio')}
          </Field>
          {mcqFields()}
          {marksAndTime(false)}
        </>
      case 'read_aloud':
        return <>
          <Field label="Sentence to read aloud"><textarea rows={2} className="ex-input" value={form.sentence} onChange={e => set({ sentence: e.target.value })} placeholder="e.g. Regular exercise helps people maintain a healthy lifestyle." /></Field>
          {marksAndTime(true)}
        </>
      case 'speaking_topic':
        return <>
          <Field label="Topic"><textarea rows={2} className="ex-input" value={form.prompt} onChange={e => set({ prompt: e.target.value })} placeholder="e.g. Should exams be conducted online?" /></Field>
          {marksAndTime(true)}
        </>
      case 'story_telling':
        return <>
          <Field label="Picture">{mediaPicker('image')}</Field>
          <Field label="Story title / prompt"><input className="ex-input" value={form.prompt} onChange={e => set({ prompt: e.target.value })} placeholder="e.g. Saving the Turtle" /></Field>
          <Field label="Points to include" hint="One point per line.">
            <textarea rows={4} className="ex-input" value={form.points} onChange={e => set({ points: e.target.value })} placeholder={'A boy was walking along the beach.\nHe noticed a small turtle near some plastic waste.\nMoral of the story.'} />
          </Field>
          {marksAndTime(true)}
        </>
      case 'reading_comprehension':
        return <>
          <Field label="Passage">
            {existingPassages.length > 0 && (
              <select className="ex-input" value={existingPassages.includes(form.passage) ? form.passage : ''} onChange={e => set({ passage: e.target.value })} style={{ marginBottom: 8 }}>
                <option value="">— New passage —</option>
                {existingPassages.map((p, i) => <option key={i} value={p}>Passage {i + 1}: {p.slice(0, 60)}…</option>)}
              </select>
            )}
            <textarea rows={4} className="ex-input" value={form.passage} onChange={e => set({ passage: e.target.value })} placeholder="Paste the passage" />
          </Field>
          {mcqFields()}
          {marksAndTime(false)}
        </>
      case 'jumbled_sentence': {
        const parts = form.parts.split('\n').map(s => s.trim()).filter(Boolean)
        return <>
          <Field label="Parts in the correct order" hint="One part per line. Students get them shuffled.">
            <textarea rows={4} className="ex-input" value={form.parts} onChange={e => set({ parts: e.target.value })} placeholder={'The children\ncharged\nthe batteries\nwith careful attention'} />
          </Field>
          {parts.length > 1 && <div className="ex-preview"><b>Correct sentence:</b> {parts.join(' ')}</div>}
          {marksAndTime(false)}
        </>
      }
      case 'grammar':
        return <>
          <div className="ex-toggle">
            <button type="button" className={form.grammarType === 'mcq' ? 'on' : ''} onClick={() => set({ grammarType: 'mcq' })}>Multiple choice</button>
            <button type="button" className={form.grammarType === 'fill' ? 'on' : ''} onClick={() => set({ grammarType: 'fill' })}>Fill in the blank</button>
          </div>
          {form.grammarType === 'mcq' ? mcqFields() : <>
            <Field label="Question" hint="Use ___ for the blank."><textarea rows={2} className="ex-input" value={form.question} onChange={e => set({ question: e.target.value })} placeholder="e.g. He ___ (go) to school every day." /></Field>
            <Field label="Correct answer" hint="Matched ignoring capitals and punctuation."><input className="ex-input" value={form.correctAnswer} onChange={e => set({ correctAnswer: e.target.value })} placeholder="e.g. goes" /></Field>
          </>}
          {marksAndTime(false)}
        </>
      case 'email_writing':
      case 'essay_writing':
        return <>
          <Field label={section === 'email_writing' ? 'Task' : 'Essay topic'}><input className="ex-input" value={form.question} onChange={e => set({ question: e.target.value })} placeholder={section === 'email_writing' ? 'e.g. Write an email to HR requesting an interview reschedule' : 'e.g. Impact of Artificial Intelligence on Future Jobs'} /></Field>
          <Field label={section === 'email_writing' ? 'Scenario' : 'Instructions'}><textarea rows={3} className="ex-input" value={form.prompt} onChange={e => set({ prompt: e.target.value })} placeholder="Context or instructions for the student" /></Field>
          <Field label="What the AI should look for">
            <div className="ex-chips">
              {EVAL_CRITERIA_OPTIONS.map(c => (
                <button type="button" key={c} className={form.evaluationCriteria.includes(c) ? 'on' : ''}
                  onClick={() => set({ evaluationCriteria: form.evaluationCriteria.includes(c) ? form.evaluationCriteria.filter(x => x !== c) : [...form.evaluationCriteria, c] })}>{c}</button>
              ))}
            </div>
          </Field>
          <div className="ex-row">
            <Field label="Max words"><input type="number" min={50} max={2000} className="ex-input" value={form.maxWords} onChange={e => set({ maxWords: Number(e.target.value) })} /></Field>
            <Field label="Marks"><input type="number" min={1} max={100} className="ex-input" value={form.marks} onChange={e => set({ marks: Number(e.target.value) })} /></Field>
          </div>
        </>
      default:
        return <>{mcqFields()}{marksAndTime(false)}</>
    }
  }

  // ── One added question, as a compact card ──
  const itemBody = (q: EnglishQuestion) => {
    const opts = (['A', 'B', 'C', 'D'] as const).filter(k => (q as any)[`option${k}`])
    switch (q.section) {
      case 'listen_repeat':
        return <>{q.audioUrl && <audio src={q.audioUrl} controls className="ex-item-audio" />}<div className="ex-item-sub">Audio says: “{q.sentence}”</div></>
      case 'read_aloud':
        return <div className="ex-item-main">“{q.sentence}”</div>
      case 'speaking_topic':
        return <div className="ex-item-main">{q.prompt}</div>
      case 'story_telling':
        return (
          <div className="ex-story">
            {q.imageUrl && <img src={q.imageUrl} alt="" />}
            <div>
              {q.prompt && <div className="ex-item-main">{q.prompt}</div>}
              {(q.points || []).length > 0 && <ul>{q.points!.map((p, i) => <li key={i}>{p}</li>)}</ul>}
            </div>
          </div>
        )
      case 'jumbled_sentence':
        return <div className="ex-parts">{(q.parts || []).map((p, i) => <span key={i}><b>{i + 1}</b>{p}</span>)}</div>
      case 'email_writing':
      case 'essay_writing':
        return <>
          <div className="ex-item-main">{q.question}</div>
          {q.prompt && <div className="ex-item-sub">{q.prompt}</div>}
          <div className="ex-chips small">{(q.evaluationCriteria || []).map(c => <span key={c}>{c}</span>)}</div>
        </>
      default:
        return <>
          <div className="ex-item-main">{q.question}</div>
          {q.section === 'grammar' && !opts.length
            ? <div className="ex-item-sub">Answer: <b className="ok">{q.correctAnswer}</b></div>
            : <div className="ex-item-opts">{opts.map(k => <span key={k} className={q.correctOptionKey === k ? 'ok' : ''}>{k}. {(q as any)[`option${k}`]}</span>)}</div>}
        </>
    }
  }

  // Group passage-based questions under their passage / audio
  const groupedList = () => {
    const key = section === 'reading_comprehension' ? 'passage' : section === 'listening_passage' ? 'audioUrl' : null
    if (!key) return [{ head: null as string | null, items: sectionQs }]
    const out: { head: string | null; items: EnglishQuestion[] }[] = []
    sectionQs.forEach(q => {
      const h = (q as any)[key] || ''
      const g = out.find(x => x.head === h)
      if (g) g.items.push(q); else out.push({ head: h, items: [q] })
    })
    return out
  }

  return (
    <div className="ex" style={{ ['--c' as any]: color }}>
      {/* Overview: every skill with its questions and marks */}
      <div className="ex-overview">
        {SKILL_GROUPS.map(g => {
          const secs = SECTIONS.filter(s => s.group === g.key)
          const n = secs.reduce((t, s) => t + countBy(s.key), 0)
          const m = secs.reduce((t, s) => t + marksBy(s.key), 0)
          return (
            <button key={g.key} type="button" className={'ex-skill' + (group === g.key ? ' on' : '')} style={{ ['--g' as any]: g.color }} onClick={() => pickGroup(g.key)}>
              <span className="ex-skill-ic">{GROUP_ICON[g.key]}</span>
              <span className="ex-skill-txt"><b>{g.label}</b><small>{n ? `${n} question${n === 1 ? '' : 's'} · ${m} marks` : 'Not added'}</small></span>
            </button>
          )
        })}
        <div className="ex-total"><small>English part total</small><b>{questions.length} questions · {totalMarks} marks</b></div>
      </div>

      {/* Sections of the chosen skill */}
      <div className="ex-tabs">
        {SECTIONS.filter(s => s.group === group).map(s => (
          <button key={s.key} type="button" className={'ex-tab' + (section === s.key ? ' on' : '')} onClick={() => pickSection(s.key)}>
            {s.label}{countBy(s.key) > 0 && <span className="ex-count">{countBy(s.key)}</span>}
          </button>
        ))}
      </div>

      {/* Section header */}
      <div className="ex-head">
        <div>
          <h4>{info.label}</h4>
          <p>{info.short}</p>
        </div>
        <span className={'ex-scoring ' + info.scoring}>{info.scoring === 'ai' ? <FaRobot /> : <FaCheckCircle />} {SCORING_LABEL[info.scoring]}</span>
      </div>

      {msg && <div className={'ex-msg ' + msg.type}>{msg.type === 'ok' ? <FaCheckCircle /> : <FaExclamationTriangle />} {msg.text}</div>}

      <div className="ex-grid">
        {/* Add form */}
        <div className="ex-card">
          <div className="ex-card-title"><FaPlus /> Add a question</div>
          {formBody()}
          <button type="button" className="ex-btn primary" onClick={save} disabled={saving}>
            {saving ? <Spinner size="sm" animation="border" /> : <FaPlus />} {saving ? 'Saving…' : `Add to ${info.label}`}
          </button>

          {info.csv && (
            <div className="ex-csv">
              <div className="ex-csv-head">
                <span><b>Or upload many at once</b> — CSV with columns: {info.csv.map(c => <code key={c}>{c}</code>)}</span>
              </div>
              {section === 'jumbled_sentence' && <span className="ex-hint">Separate the parts with | in the correct order.</span>}
              {section === 'reading_comprehension' && <span className="ex-hint">Write the passage once; leave it blank for the next questions of the same passage.</span>}
              {section === 'grammar' && <span className="ex-hint">Multiple choice: fill the options and correctOptionKey. Fill in the blank: leave options empty and fill correctAnswer.</span>}
              <div className="ex-csv-actions">
                <button type="button" className="ex-btn ghost" onClick={() => downloadTemplate(section)}><FaDownload /> Template</button>
                <label className="ex-btn ghost">
                  {csvBusy ? <Spinner size="sm" animation="border" /> : <FaUpload />} Upload CSV
                  <input ref={csvRef} type="file" accept=".csv" hidden onChange={e => { const f = e.target.files?.[0]; if (f) uploadCSV(f) }} />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Added questions */}
        <div className="ex-card">
          <div className="ex-card-title">
            Questions in {info.label}
            <span className="ex-card-meta">{sectionQs.length} · {marksBy(section)} marks</span>
          </div>
          {loading ? (
            <div className="ex-empty"><Spinner size="sm" animation="border" /> Loading…</div>
          ) : sectionQs.length === 0 ? (
            <div className="ex-empty">No questions yet. Add one on the left — this section is left out of the exam until it has questions.</div>
          ) : (
            <div className="ex-list">
              {groupedList().map((g, gi) => (
                <div key={gi} className={g.head ? 'ex-group' : ''}>
                  {g.head && (section === 'listening_passage'
                    ? <div className="ex-group-head"><span>Passage {gi + 1}</span><audio src={g.head} controls /></div>
                    : <div className="ex-group-head"><span>Passage {gi + 1}</span><p>{g.head}</p></div>)}
                  {g.items.map((q, i) => (
                    <div key={q._id} className="ex-item">
                      <span className="ex-item-no">{i + 1}</span>
                      <div className="ex-item-body">
                        {itemBody(q)}
                        <div className="ex-item-meta">
                          <span>{q.marks} mark{q.marks === 1 ? '' : 's'}</span>
                          {q.timeLimit ? <span><FaClock /> {q.timeLimit}s</span> : null}
                          {q.maxWords ? <span>max {q.maxWords} words</span> : null}
                        </div>
                      </div>
                      <button type="button" className="ex-del" onClick={() => remove(q._id)} disabled={deletingId === q._id} title="Delete">
                        {deletingId === q._id ? <Spinner size="sm" animation="border" /> : <FaTrash />}
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const EX_CSS = `
  .ex { color: #e5e7eb; font-family: inherit; }
  .ex, .ex * { box-sizing: border-box; }
  .ex-locked { padding: 12px 16px; border-radius: 10px; background: rgba(239,68,68,.08); border: 1px solid rgba(239,68,68,.3); color: #f87171; font-weight: 600; }
  .ex-overview { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)) minmax(170px, auto); gap: 10px; margin-bottom: 16px; }
  .ex-skill { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border: 1px solid #23262d; border-radius: 12px; background: #0f1115; color: inherit; text-align: left; cursor: pointer; transition: border-color .15s, background .15s; min-width: 0; }
  .ex-skill:hover { border-color: #353a44; }
  .ex-skill.on { border-color: var(--g); background: color-mix(in srgb, var(--g) 10%, #0f1115); }
  .ex-skill-ic { display: inline-grid; place-items: center; width: 34px; height: 34px; flex-shrink: 0; border-radius: 9px; background: color-mix(in srgb, var(--g) 16%, transparent); color: var(--g); font-size: 15px; }
  .ex-skill-txt { display: flex; flex-direction: column; min-width: 0; }
  .ex-skill-txt b { font-size: 13.5px; color: #f3f4f6; }
  .ex-skill-txt small { font-size: 11.5px; color: #8b93a1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ex-total { display: flex; flex-direction: column; justify-content: center; padding: 10px 14px; border-radius: 12px; background: #15171c; border: 1px dashed #2a2e36; }
  .ex-total small { color: #8b93a1; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; font-weight: 700; }
  .ex-total b { color: #fff; font-size: 13.5px; margin-top: 2px; }

  .ex-tabs { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; }
  .ex-tab { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 14px; border: 1px solid #23262d; border-radius: 999px; background: #0f1115; color: #9aa3b2; font-size: 13px; font-weight: 650; cursor: pointer; }
  .ex-tab:hover { color: #e5e7eb; }
  .ex-tab.on { border-color: var(--c); color: #fff; background: color-mix(in srgb, var(--c) 14%, #0f1115); }
  .ex-count { min-width: 20px; padding: 0 6px; border-radius: 999px; background: var(--c); color: #fff; font-size: 11px; font-weight: 800; line-height: 18px; text-align: center; }

  .ex-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 14px 18px; margin-bottom: 14px; border-radius: 12px; background: color-mix(in srgb, var(--c) 8%, #0f1115); border: 1px solid color-mix(in srgb, var(--c) 30%, transparent); }
  .ex-head h4 { margin: 0 0 4px; font-size: 16px; font-weight: 800; color: #fff; }
  .ex-head p { margin: 0; color: #a3abb8; font-size: 13px; line-height: 1.5; }
  .ex-scoring { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; }
  .ex-scoring.auto, .ex-scoring.match { background: rgba(34,197,94,.12); color: #4ade80; }
  .ex-scoring.ai { background: rgba(168,85,247,.14); color: #c084fc; }

  .ex-msg { display: flex; align-items: center; gap: 8px; padding: 9px 14px; margin-bottom: 14px; border-radius: 9px; font-size: 13px; font-weight: 600; }
  .ex-msg.ok { background: rgba(34,197,94,.08); color: #4ade80; border: 1px solid rgba(34,197,94,.25); }
  .ex-msg.err { background: rgba(239,68,68,.08); color: #f87171; border: 1px solid rgba(239,68,68,.25); }

  .ex-grid { display: grid; grid-template-columns: minmax(340px, 440px) 1fr; gap: 14px; align-items: start; }
  .ex-card { display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 12px; background: #0f1115; border: 1px solid #1f2229; min-width: 0; }
  .ex-card-title { display: flex; align-items: center; gap: 8px; color: #f3f4f6; font-size: 14px; font-weight: 750; }
  .ex-card-meta { margin-left: auto; color: #8b93a1; font-size: 12px; font-weight: 600; }
  .ex-field { display: flex; flex-direction: column; gap: 6px; margin: 0; min-width: 0; flex: 1; }
  .ex-label { color: #9aa3b2; font-size: 12px; font-weight: 700; }
  .ex-hint { color: #6b7280; font-size: 11.5px; line-height: 1.45; }
  .ex-input { width: 100%; padding: 9px 12px; border: 1px solid #262a32; border-radius: 9px; background: #0a0b0e; color: #f3f4f6; font-size: 13.5px; outline: none; font-family: inherit; resize: vertical; }
  .ex-input:focus { border-color: var(--c); }
  .ex-row { display: flex; gap: 10px; }
  .ex-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ex-opt { display: flex; align-items: center; gap: 6px; }
  .ex-opt-key { flex-shrink: 0; width: 30px; height: 30px; border: 1px solid #2a2e36; border-radius: 8px; background: #15171c; color: #9aa3b2; font-weight: 800; cursor: pointer; }
  .ex-opt.on .ex-opt-key { background: #22c55e; border-color: #22c55e; color: #fff; }
  .ex-opt.on .ex-input { border-color: rgba(34,197,94,.5); }
  .ex-toggle { display: inline-flex; padding: 3px; border-radius: 9px; background: #0a0b0e; border: 1px solid #262a32; align-self: flex-start; }
  .ex-toggle button { height: 30px; padding: 0 14px; border: 0; border-radius: 6px; background: transparent; color: #8b93a1; font-size: 12.5px; font-weight: 700; cursor: pointer; }
  .ex-toggle button.on { background: var(--c); color: #fff; }
  .ex-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .ex-chips button, .ex-chips span { padding: 4px 11px; border-radius: 999px; border: 1px solid #262a32; background: #0a0b0e; color: #8b93a1; font-size: 12px; font-weight: 600; cursor: pointer; }
  .ex-chips button.on { border-color: var(--c); color: #fff; background: color-mix(in srgb, var(--c) 18%, transparent); }
  .ex-chips.small span { cursor: default; font-size: 11px; padding: 2px 9px; }
  .ex-preview { padding: 9px 12px; border-radius: 9px; background: rgba(34,197,94,.08); color: #bbf7d0; font-size: 13px; }
  .ex-media { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .ex-media-img { width: 120px; height: 80px; object-fit: cover; border-radius: 8px; border: 1px solid #262a32; }
  .ex-media-audio { height: 36px; max-width: 100%; }
  .ex-media-empty { display: inline-flex; align-items: center; gap: 8px; padding: 9px 12px; border-radius: 9px; border: 1px dashed #2a2e36; color: #6b7280; font-size: 12.5px; }

  .ex-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 38px; padding: 0 16px; border-radius: 9px; font-size: 13px; font-weight: 700; cursor: pointer; border: 1px solid transparent; margin: 0; }
  .ex-btn.primary { background: var(--c); color: #fff; }
  .ex-btn.primary:disabled { opacity: .6; cursor: not-allowed; }
  .ex-btn.ghost { background: #15171c; border-color: #262a32; color: #d1d5db; }
  .ex-btn.ghost:hover { border-color: #3a3f48; }
  .ex-csv { display: flex; flex-direction: column; gap: 8px; padding-top: 12px; border-top: 1px dashed #23262d; }
  .ex-csv-head { color: #9aa3b2; font-size: 12px; line-height: 1.7; }
  .ex-csv-head b { color: #d1d5db; }
  .ex-csv-head code { margin: 0 3px; padding: 1px 6px; border-radius: 5px; background: rgba(245,158,11,.1); color: #fbbf24; font-size: 11px; }
  .ex-csv-actions { display: flex; gap: 8px; }

  .ex-empty { padding: 26px 12px; text-align: center; color: #6b7280; font-size: 13px; }
  .ex-list { display: flex; flex-direction: column; gap: 10px; max-height: 620px; overflow-y: auto; padding-right: 2px; }
  .ex-group { display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 11px; border: 1px solid #1f2229; background: #0b0c10; }
  .ex-group-head { display: flex; flex-direction: column; gap: 6px; }
  .ex-group-head span { color: var(--c); font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; }
  .ex-group-head p { margin: 0; color: #a3abb8; font-size: 12.5px; line-height: 1.55; max-height: 80px; overflow: auto; }
  .ex-group-head audio { height: 34px; }
  .ex-item { display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px; border-radius: 10px; background: #13151a; border: 1px solid #1f2229; }
  .ex-item-no { flex-shrink: 0; display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 7px; background: #1d2027; color: #8b93a1; font-size: 11.5px; font-weight: 800; }
  .ex-item-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .ex-item-main { color: #f3f4f6; font-size: 13.5px; line-height: 1.5; }
  .ex-item-sub { color: #9aa3b2; font-size: 12.5px; line-height: 1.5; }
  .ex-item-sub .ok, .ex-item-opts .ok { color: #4ade80; }
  .ex-item-opts { display: flex; flex-wrap: wrap; gap: 5px; }
  .ex-item-opts span { padding: 2px 8px; border-radius: 6px; background: #0a0b0e; border: 1px solid #1f2229; color: #8b93a1; font-size: 12px; }
  .ex-item-opts span.ok { border-color: rgba(34,197,94,.4); background: rgba(34,197,94,.08); font-weight: 700; }
  .ex-item-audio { height: 32px; max-width: 100%; }
  .ex-item-meta { display: flex; gap: 10px; color: #6b7280; font-size: 11.5px; }
  .ex-item-meta span { display: inline-flex; align-items: center; gap: 4px; }
  .ex-parts { display: flex; flex-wrap: wrap; gap: 6px; }
  .ex-parts span { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 7px; background: #0a0b0e; border: 1px solid #262a32; color: #e5e7eb; font-size: 12.5px; }
  .ex-parts b { color: var(--c); font-size: 11px; }
  .ex-story { display: flex; gap: 12px; }
  .ex-story img { width: 110px; height: 76px; object-fit: cover; border-radius: 8px; flex-shrink: 0; }
  .ex-story ul { margin: 4px 0 0; padding-left: 18px; color: #a3abb8; font-size: 12.5px; }
  .ex-del { flex-shrink: 0; display: inline-grid; place-items: center; width: 30px; height: 30px; border: 1px solid rgba(239,68,68,.3); border-radius: 8px; background: rgba(239,68,68,.08); color: #f87171; cursor: pointer; }
  .ex-del:hover { background: rgba(239,68,68,.16); }

  @media (max-width: 1100px) {
    .ex-overview { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .ex-grid { grid-template-columns: 1fr; }
  }
  @media (max-width: 640px) {
    .ex-overview { grid-template-columns: 1fr 1fr; }
    .ex-opts { grid-template-columns: 1fr; }
  }
`
