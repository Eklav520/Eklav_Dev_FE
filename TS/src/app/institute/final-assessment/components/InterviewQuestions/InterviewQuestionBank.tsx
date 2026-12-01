import React, { useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react'
import { Spinner } from 'react-bootstrap'
import {
  FaUpload, FaDownload, FaPlus, FaTrash, FaFileExcel, FaTimes, FaCheckCircle, FaExclamationTriangle,
  FaSearch, FaLaptopCode, FaUserTie, FaCloudUploadAlt, FaLock, FaLayerGroup, FaListUl,
} from 'react-icons/fa'
import axios from 'axios'
import { useAuthContext } from '@/context/useAuthContext'

// The question bank of an exam's Technical (tr) or HR (hr) interview round: upload a spreadsheet
// (Topic | Question) or add questions one at a time, and see / search / remove what's there.
// Shared by both rounds so they look and work the same.

type Kind = 'tr' | 'hr'
type Item = { _id: string; topic: string; question: string }

const COPY: Record<Kind, { title: string; sub: string; icon: React.ReactNode; example: string[][] }> = {
  tr: {
    title: 'Technical Interview Questions',
    sub: 'Students answer these on camera in the Technical round. Each question has a topic so you can see the coverage.',
    icon: <FaLaptopCode />,
    example: [['React', 'What is the virtual DOM in React?'], ['JavaScript', 'Explain closures in JavaScript.'], ['Database', 'Explain the ACID properties.'], ['Node.js', 'What is the event loop in Node.js?']],
  },
  hr: {
    title: 'HR Interview Questions',
    sub: 'Students answer these on camera in the HR round. Group them by topic — introduction, strengths, career goals…',
    icon: <FaUserTie />,
    example: [['Introduction', 'Tell me about yourself.'], ['Strengths', 'What are your greatest strengths?'], ['Career Goals', 'Where do you see yourself in five years?'], ['Teamwork', 'Describe a time you resolved a conflict in a team.']],
  },
}

export default function InterviewQuestionBank({ kind, defaultExamId, readOnly }: { kind: Kind; defaultExamId?: string; readOnly?: boolean }) {
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const { user } = useAuthContext()
  const token = user?.token
  const headers = { Authorization: `Bearer ${token}` }
  const copy = COPY[kind]

  useInsertionEffect(() => {
    let el = document.getElementById('iq-bank-styles') as HTMLStyleElement | null
    if (!el) { el = document.createElement('style'); el.id = 'iq-bank-styles'; document.head.appendChild(el) }
    if (el.textContent !== IQ_CSS) el.textContent = IQ_CSS
  }, [])

  // Exam (picked by the parent screen; a picker is shown only when used on its own)
  const [examId, setExamId] = useState(defaultExamId || '')
  const [exams, setExams] = useState<{ _id: string; title: string }[]>([])
  useEffect(() => { if (defaultExamId) setExamId(defaultExamId) }, [defaultExamId])
  useEffect(() => {
    if (defaultExamId || !token) return
    axios.get(`${baseURL}/api/assessment/admin/exams`, { headers }).then(r => setExams(r.data.exams || [])).catch(() => { })
  }, [token, defaultExamId])

  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(false)
  // How the round's questions are asked (Technical: uploaded or the student's resume) + how many
  const [source, setSource] = useState<'uploaded' | 'resume'>('uploaded')
  const [pickCount, setPickCount] = useState(0)
  const [roundOn, setRoundOn] = useState(true)
  const [savingSource, setSavingSource] = useState(false)
  const load = async () => {
    if (!examId || !token) return
    setLoading(true)
    try {
      const r = await axios.get(`${baseURL}/admin/${kind}/exam-questions/${examId}`, { headers })
      setItems(r.data.items || [])
      if (r.data.questionSource) setSource(r.data.questionSource)
      setPickCount(r.data.pickCount || 0)
      setRoundOn(r.data.roundEnabled !== false)
    } catch { setItems([]) }
    setLoading(false)
  }
  const changeSource = async (s: 'uploaded' | 'resume') => {
    if (s === source || !examId) return
    const prev = source
    setSource(s); setSavingSource(true)
    try {
      await axios.put(`${baseURL}/admin/${kind}/question-source/${examId}`, { questionSource: s }, { headers })
    } catch (e: any) {
      setSource(prev)
      alert(e?.response?.data?.error || 'Could not save the setting')
    }
    setSavingSource(false)
  }
  useEffect(() => { load() }, [examId, token])

  const topics = useMemo(() => [...new Set(items.map(i => i.topic))].sort((a, b) => a.localeCompare(b)), [items])

  // ── Add questions: upload a file, or one at a time ──
  const [tab, setTab] = useState<'upload' | 'single'>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string; stats?: { label: string; value: number; tone: string }[] } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const pickFile = (f?: File | null) => {
    setResult(null)
    if (!f) return
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) { setResult({ ok: false, text: 'Choose an Excel (.xlsx / .xls) or CSV file.' }); return }
    if (f.size > 10 * 1024 * 1024) { setResult({ ok: false, text: 'The file is larger than 10 MB.' }); return }
    setFile(f)
  }
  const upload = async () => {
    if (!file || !examId) return
    setUploading(true); setResult(null)
    try {
      const fd = new FormData()
      fd.append('excelFile', file)
      fd.append('examId', examId)
      const res = await fetch(`${baseURL}/admin/${kind}/upload-questions`, { method: 'POST', headers, body: fd })
      const data = await res.json()
      if (!data.success) throw new Error(data.error || data.message || 'Upload failed')
      const already = Math.max(0, (data.processed || 0) - (data.inserted || 0))
      setResult({
        ok: true,
        text: data.inserted ? `Added ${data.inserted} question${data.inserted === 1 ? '' : 's'} from ${file.name}.` : `No new questions — everything in ${file.name} is already in this exam.`,
        stats: [
          { label: 'Added', value: data.inserted || 0, tone: 'ok' },
          { label: 'Already in exam', value: already, tone: 'info' },
          { label: 'Skipped (empty / duplicate rows)', value: data.skipped || 0, tone: data.skipped ? 'warn' : 'info' },
        ],
      })
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
      load()
    } catch (e: any) {
      setResult({ ok: false, text: e.message || 'Upload failed' })
    }
    setUploading(false)
  }
  const downloadTemplate = () => {
    const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
    const csv = ['Topic,Question', ...copy.example.map(r => r.map(esc).join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${kind === 'tr' ? 'Technical' : 'HR'}_Interview_Questions_Template.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const [topic, setTopic] = useState('')
  const [question, setQuestion] = useState('')
  const [adding, setAdding] = useState(false)
  const addOne = async () => {
    if (!examId || !topic.trim() || !question.trim()) return
    setAdding(true); setResult(null)
    try {
      const r = await axios.post(`${baseURL}/admin/${kind}/exam-questions/${examId}`, { topic, question }, { headers })
      setItems(prev => [...prev, r.data.item])
      setQuestion('')
      setResult({ ok: true, text: `Added to “${topic.trim()}”.` })
    } catch (e: any) {
      setResult({ ok: false, text: e?.response?.data?.error || 'Could not add the question' })
    }
    setAdding(false)
  }

  // ── List: search + topic filter ──
  const [search, setSearch] = useState('')
  const [topicFilter, setTopicFilter] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const shown = items.filter(i =>
    (!topicFilter || i.topic === topicFilter) &&
    (!search.trim() || `${i.topic} ${i.question}`.toLowerCase().includes(search.trim().toLowerCase())))
  const groups = useMemo(() => {
    const m = new Map<string, Item[]>()
    shown.forEach(i => m.set(i.topic, [...(m.get(i.topic) || []), i]))
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [shown])
  const remove = async (id: string) => {
    if (!confirm('Remove this question from the exam?')) return
    setDeleting(id)
    try {
      await axios.delete(`${baseURL}/admin/${kind}/exam-questions/item/${id}`, { headers })
      setItems(prev => prev.filter(i => i._id !== id))
    } catch { alert('Could not remove the question') }
    setDeleting(null)
  }

  const locked = !!readOnly
  const noExam = !examId

  return (
    <div className="iq">
      {/* Header */}
      <div className="iq-head">
        <span className="iq-head-ic">{copy.icon}</span>
        <div className="iq-head-txt">
          <h3>{copy.title}</h3>
          <p>{copy.sub}</p>
        </div>
        <div className="iq-stats">
          <div><FaListUl /><b>{items.length}</b><span>Questions</span></div>
          <div><FaLayerGroup /><b>{topics.length}</b><span>Topics</span></div>
        </div>
      </div>

      {!defaultExamId && (
        <div className="iq-exam">
          <span>Exam</span>
          <select value={examId} onChange={e => setExamId(e.target.value)}>
            <option value="">— Select an exam —</option>
            {exams.map(x => <option key={x._id} value={x._id}>{x.title}</option>)}
          </select>
        </div>
      )}

      {locked && <div className="iq-locked"><FaLock /> The exam is in progress — questions can't be changed now.</div>}

      {/* How the questions are asked */}
      {examId && (
        <div className="iq-source">
          <div className="iq-source-head">
            <b>How questions are asked</b>
            {savingSource ? <span className="iq-saving"><Spinner size="sm" animation="border" /> Saving…</span>
              : <span>{source === 'uploaded'
                ? (pickCount ? `Each student gets ${Math.min(pickCount, items.length) || pickCount} of your ${items.length} question${items.length === 1 ? '' : 's'}${items.length > pickCount ? ', picked at random' : ''}.` : 'Each student gets your uploaded questions.')
                : 'Each student uploads their resume; questions are generated from it.'}</span>}
          </div>
          {kind === 'tr' ? (
            <div className="iq-source-opts">
              <button type="button" className={'iq-opt' + (source === 'uploaded' ? ' on' : '')} onClick={() => changeSource('uploaded')} disabled={locked || savingSource || !roundOn}>
                <span className="iq-radio" />
                <span><b>Uploaded questions</b><small>Students are asked the questions you add here — no choice screen.</small></span>
              </button>
              <button type="button" className={'iq-opt' + (source === 'resume' ? ' on' : '')} onClick={() => changeSource('resume')} disabled={locked || savingSource || !roundOn}>
                <span className="iq-radio" />
                <span><b>From the student's resume</b><small>Each student uploads their resume and AI generates questions from their skills.</small></span>
              </button>
            </div>
          ) : (
            <div className="iq-source-note">Students are asked the questions you add here — they don't choose topics.</div>
          )}
          {source === 'uploaded' && !loading && items.length === 0 && (
            <div className="iq-source-warn"><FaExclamationTriangle /> Add questions below — students can't start this round without them.</div>
          )}
        </div>
      )}

      {/* Resume-based: nothing to upload — each student's questions come from their own resume */}
      {source === 'resume' ? (
        <div className="iq-resume">
          <span className="iq-resume-ic"><FaCheckCircle /></span>
          <div>
            <b>No questions to upload</b>
            <p>
              Each student uploads their resume when the Technical round starts, and AI generates their
              questions from the skills and projects on it. This round is ready to publish as it is.
            </p>
            {items.length > 0 && (
              <small>{items.length} uploaded question{items.length === 1 ? ' is' : 's are'} kept but not used — switch to “Uploaded questions” to use {items.length === 1 ? 'it' : 'them'}.</small>
            )}
          </div>
        </div>
      ) : (
      <div className="iq-grid">
        {/* ── Add questions ── */}
        <div className="iq-card">
          <div className="iq-tabs">
            <button type="button" className={tab === 'upload' ? 'on' : ''} onClick={() => { setTab('upload'); setResult(null) }}><FaFileExcel /> Upload file</button>
            <button type="button" className={tab === 'single' ? 'on' : ''} onClick={() => { setTab('single'); setResult(null) }}><FaPlus /> Add one</button>
          </div>

          {tab === 'upload' ? (
            <>
              <div className="iq-cols">
                <span>Columns</span>
                <code>Topic</code><code>Question</code>
                <button type="button" className="iq-link" onClick={downloadTemplate}><FaDownload /> Template</button>
              </div>
              <label
                className={'iq-drop' + (dragging ? ' drag' : '') + (file ? ' has' : '') + (locked || noExam ? ' off' : '')}
                onDragOver={e => { e.preventDefault(); if (!locked && !noExam) setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => { e.preventDefault(); setDragging(false); if (!locked && !noExam) pickFile(e.dataTransfer.files?.[0]) }}
              >
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden disabled={locked || noExam} onChange={e => pickFile(e.target.files?.[0])} />
                {file ? (
                  <div className="iq-file">
                    <FaFileExcel className="iq-file-ic" />
                    <div><b>{file.name}</b><small>{(file.size / 1024).toFixed(1)} KB · ready to upload</small></div>
                    <button type="button" className="iq-x" onClick={e => { e.preventDefault(); setFile(null); if (fileRef.current) fileRef.current.value = '' }} aria-label="Remove file"><FaTimes /></button>
                  </div>
                ) : (
                  <>
                    <FaCloudUploadAlt className="iq-drop-ic" />
                    <b>{noExam ? 'Select an exam first' : 'Drag & drop your file here'}</b>
                    <span>or <u>browse</u> · Excel (.xlsx, .xls) or CSV · up to 10 MB</span>
                  </>
                )}
              </label>
              <button type="button" className="iq-btn primary" onClick={upload} disabled={!file || uploading || locked || noExam}>
                {uploading ? <Spinner size="sm" animation="border" /> : <FaUpload />} {uploading ? 'Uploading…' : 'Upload questions'}
              </button>
              <p className="iq-hint">Rows with an empty topic or question are skipped. Questions already in this exam aren't added twice.</p>
            </>
          ) : (
            <>
              <label className="iq-field">
                <span>Topic</span>
                <input list={`iq-topics-${kind}`} value={topic} onChange={e => setTopic(e.target.value)} placeholder={kind === 'tr' ? 'e.g. React' : 'e.g. Introduction'} disabled={locked || noExam} />
                <datalist id={`iq-topics-${kind}`}>{topics.map(t => <option key={t} value={t} />)}</datalist>
              </label>
              <label className="iq-field">
                <span>Question</span>
                <textarea rows={4} value={question} onChange={e => setQuestion(e.target.value)} placeholder={copy.example[0][1]} disabled={locked || noExam} />
              </label>
              <button type="button" className="iq-btn primary" onClick={addOne} disabled={!topic.trim() || !question.trim() || adding || locked || noExam}>
                {adding ? <Spinner size="sm" animation="border" /> : <FaPlus />} Add question
              </button>
            </>
          )}

          {result && (
            <div className={'iq-result ' + (result.ok ? 'ok' : 'err')}>
              <div className="iq-result-head">{result.ok ? <FaCheckCircle /> : <FaExclamationTriangle />} {result.text}</div>
              {result.stats && (
                <div className="iq-result-stats">
                  {result.stats.map(s => <div key={s.label} className={s.tone}><b>{s.value}</b><span>{s.label}</span></div>)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Questions in this exam ── */}
        <div className="iq-card">
          <div className="iq-list-head">
            <h4>Questions in this exam</h4>
            <div className="iq-search"><FaSearch /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search questions" /></div>
          </div>
          {topics.length > 1 && (
            <div className="iq-chips">
              <button type="button" className={!topicFilter ? 'on' : ''} onClick={() => setTopicFilter(null)}>All <i>{items.length}</i></button>
              {topics.map(t => (
                <button type="button" key={t} className={topicFilter === t ? 'on' : ''} onClick={() => setTopicFilter(topicFilter === t ? null : t)}>
                  {t} <i>{items.filter(i => i.topic === t).length}</i>
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="iq-empty"><Spinner size="sm" animation="border" /> Loading questions…</div>
          ) : items.length === 0 ? (
            <div className="iq-empty">
              <span className="iq-empty-ic">{copy.icon}</span>
              <b>No questions yet</b>
              <span>Upload a spreadsheet or add questions one at a time — they'll appear here, grouped by topic.</span>
            </div>
          ) : shown.length === 0 ? (
            <div className="iq-empty"><b>No questions match</b><span>Try another search or topic.</span></div>
          ) : (
            <div className="iq-list">
              {groups.map(([t, qs]) => (
                <div key={t} className="iq-group">
                  <div className="iq-group-head"><span>{t}</span><i>{qs.length}</i></div>
                  {qs.map(q => (
                    <div key={q._id} className="iq-item">
                      <span className="iq-no">{items.indexOf(q) + 1}</span>
                      <p>{q.question}</p>
                      {!locked && (
                        <button type="button" className="iq-del" onClick={() => remove(q._id)} disabled={deleting === q._id} title="Remove">
                          {deleting === q._id ? <Spinner size="sm" animation="border" /> : <FaTrash />}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  )
}

const IQ_CSS = `
  .iq { --c: #ff7a1a; color: #e5e7eb; font-family: inherit; }
  .iq, .iq * { box-sizing: border-box; }
  .iq-head { display: flex; align-items: center; gap: 16px; padding: 18px 20px; margin-bottom: 16px; border-radius: 14px; border: 1px solid #23262d; background: linear-gradient(135deg, rgba(255,122,26,.08), rgba(15,17,21,0) 60%), #0f1115; }
  .iq-head-ic { display: grid; place-items: center; width: 48px; height: 48px; flex-shrink: 0; border-radius: 13px; background: rgba(255,122,26,.14); color: var(--c); font-size: 21px; }
  .iq-head-txt { flex: 1; min-width: 0; }
  .iq-head-txt h3 { margin: 0 0 4px; color: #fff; font-size: 18px; font-weight: 800; }
  .iq-head-txt p { margin: 0; color: #9aa3b2; font-size: 13px; line-height: 1.5; }
  .iq-stats { display: flex; gap: 10px; flex-shrink: 0; }
  .iq-stats > div { display: grid; grid-template-columns: auto auto; align-items: center; column-gap: 8px; padding: 9px 14px; border-radius: 11px; border: 1px solid #23262d; background: #0a0b0e; }
  .iq-stats svg { grid-row: span 2; color: var(--c); font-size: 15px; }
  .iq-stats b { color: #fff; font-size: 18px; line-height: 1; }
  .iq-stats span { color: #8b93a1; font-size: 11px; font-weight: 600; }
  .iq-exam { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
  .iq-exam span { color: #9aa3b2; font-size: 12.5px; font-weight: 700; }
  .iq-exam select { flex: 1; max-width: 420px; height: 38px; padding: 0 10px; border: 1px solid #262a32; border-radius: 9px; background: #0a0b0e; color: #fff; }
  .iq-locked { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; padding: 10px 14px; border-radius: 10px; background: rgba(239,68,68,.08); border: 1px solid rgba(239,68,68,.3); color: #f87171; font-size: 13px; font-weight: 600; }

  .iq-source { display: flex; flex-direction: column; gap: 12px; margin-bottom: 14px; padding: 14px 16px; border-radius: 14px; border: 1px solid #23262d; background: #0f1115; }
  .iq-source-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .iq-source-head b { color: #fff; font-size: 14.5px; }
  .iq-source-head > span { color: #9aa3b2; font-size: 13px; }
  .iq-saving { display: inline-flex; align-items: center; gap: 6px; }
  .iq-source-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .iq-opt { display: flex; align-items: flex-start; gap: 12px; padding: 13px 14px; border: 1.5px solid #262a32; border-radius: 12px; background: #0a0b0e; color: inherit; text-align: left; cursor: pointer; transition: border-color .15s, background .15s; }
  .iq-opt:hover:not(:disabled) { border-color: #3a3f48; }
  .iq-opt.on { border-color: var(--c); background: rgba(255,122,26,.08); }
  .iq-opt:disabled { cursor: not-allowed; opacity: .6; }
  .iq-opt b { display: block; color: #f3f4f6; font-size: 14px; margin-bottom: 3px; }
  .iq-opt small { color: #8b93a1; font-size: 12.5px; line-height: 1.45; }
  .iq-radio { width: 18px; height: 18px; flex-shrink: 0; margin-top: 1px; border-radius: 50%; border: 2px solid #4b5563; }
  .iq-opt.on .iq-radio { border-color: var(--c); box-shadow: inset 0 0 0 3px #0a0b0e, inset 0 0 0 9px var(--c); }
  .iq-source-note { color: #9aa3b2; font-size: 12.5px; }
  .iq-source-warn { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 9px; background: rgba(245,158,11,.08); border: 1px solid rgba(245,158,11,.3); color: #fbbf24; font-size: 12.5px; font-weight: 600; }
  .iq-resume { display: flex; align-items: flex-start; gap: 14px; padding: 20px 22px; border-radius: 14px; border: 1px solid rgba(34,197,94,.3); background: rgba(34,197,94,.06); }
  .iq-resume-ic { display: grid; place-items: center; width: 40px; height: 40px; flex-shrink: 0; border-radius: 11px; background: rgba(34,197,94,.15); color: #4ade80; font-size: 18px; }
  .iq-resume b { display: block; margin-bottom: 4px; color: #fff; font-size: 15px; }
  .iq-resume p { margin: 0; color: #b6bdc8; font-size: 13.5px; line-height: 1.6; }
  .iq-resume small { display: block; margin-top: 8px; color: #8b93a1; font-size: 12.5px; }
  @media (max-width: 760px) { .iq-source-opts { grid-template-columns: 1fr; } }
  .iq-grid { display: grid; grid-template-columns: minmax(340px, 430px) 1fr; gap: 14px; align-items: start; }
  .iq-card { display: flex; flex-direction: column; gap: 14px; padding: 16px; border-radius: 14px; border: 1px solid #1f2229; background: #0f1115; min-width: 0; }
  .iq-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 11px; background: #0a0b0e; border: 1px solid #23262d; }
  .iq-tabs button { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 36px; border: 0; border-radius: 8px; background: transparent; color: #8b93a1; font-size: 13px; font-weight: 700; cursor: pointer; }
  .iq-tabs button.on { background: var(--c); color: #fff; }
  .iq-cols { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; color: #9aa3b2; font-size: 12.5px; }
  .iq-cols > span { font-weight: 700; margin-right: 2px; }
  .iq-cols code { padding: 2px 9px; border-radius: 6px; background: rgba(255,122,26,.1); color: #fdba74; font-size: 12px; }
  .iq-link { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; padding: 5px 11px; border: 1px solid #2a2e36; border-radius: 8px; background: #15171c; color: #d1d5db; font-size: 12.5px; font-weight: 700; cursor: pointer; }
  .iq-link:hover { border-color: var(--c); color: #fff; }
  .iq-drop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 170px; margin: 0; padding: 18px; border: 2px dashed #2a2e36; border-radius: 13px; background: #0a0b0e; text-align: center; cursor: pointer; transition: border-color .15s, background .15s; }
  .iq-drop:hover, .iq-drop.drag { border-color: var(--c); background: rgba(255,122,26,.05); }
  .iq-drop.off { cursor: not-allowed; opacity: .55; }
  .iq-drop.has { border-style: solid; border-color: rgba(34,197,94,.45); background: rgba(34,197,94,.05); }
  .iq-drop-ic { font-size: 34px; color: var(--c); }
  .iq-drop b { color: #f3f4f6; font-size: 14.5px; }
  .iq-drop > span { color: #8b93a1; font-size: 12.5px; }
  .iq-drop u { color: #fdba74; }
  .iq-file { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; }
  .iq-file-ic { font-size: 30px; color: #22c55e; flex-shrink: 0; }
  .iq-file > div { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .iq-file b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .iq-file small { color: #8b93a1; font-size: 12px; }
  .iq-x { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border: 1px solid #2a2e36; border-radius: 8px; background: #15171c; color: #9aa3b2; cursor: pointer; }
  .iq-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 42px; border: 0; border-radius: 10px; font-size: 14px; font-weight: 750; cursor: pointer; }
  .iq-btn.primary { background: var(--c); color: #fff; box-shadow: 0 6px 18px rgba(255,122,26,.22); }
  .iq-btn:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; }
  .iq-hint { margin: -4px 0 0; color: #6b7280; font-size: 12px; line-height: 1.5; }
  .iq-field { display: flex; flex-direction: column; gap: 6px; margin: 0; }
  .iq-field span { color: #9aa3b2; font-size: 12px; font-weight: 700; }
  .iq-field input, .iq-field textarea { width: 100%; padding: 10px 12px; border: 1px solid #262a32; border-radius: 10px; background: #0a0b0e; color: #fff; font-size: 14px; outline: none; resize: vertical; font-family: inherit; }
  .iq-field input:focus, .iq-field textarea:focus { border-color: var(--c); }
  .iq-result { padding: 12px 14px; border-radius: 11px; border: 1px solid; }
  .iq-result.ok { background: rgba(34,197,94,.07); border-color: rgba(34,197,94,.28); }
  .iq-result.err { background: rgba(239,68,68,.07); border-color: rgba(239,68,68,.28); }
  .iq-result-head { display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 650; }
  .iq-result.ok .iq-result-head { color: #4ade80; } .iq-result.err .iq-result-head { color: #f87171; }
  .iq-result-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; }
  .iq-result-stats > div { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border-radius: 9px; background: #0a0b0e; border: 1px solid #23262d; }
  .iq-result-stats b { color: #fff; font-size: 17px; } .iq-result-stats .ok b { color: #4ade80; } .iq-result-stats .warn b { color: #fbbf24; }
  .iq-result-stats span { color: #8b93a1; font-size: 11px; line-height: 1.3; }

  .iq-list-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .iq-list-head h4 { margin: 0; flex: 1; color: #fff; font-size: 15px; font-weight: 750; }
  .iq-search { display: flex; align-items: center; gap: 8px; width: min(280px, 100%); height: 36px; padding: 0 12px; border: 1px solid #262a32; border-radius: 9px; background: #0a0b0e; color: #6b7280; }
  .iq-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: #fff; font-size: 13px; }
  .iq-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .iq-chips button { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 1px solid #262a32; border-radius: 999px; background: #0a0b0e; color: #9aa3b2; font-size: 12.5px; font-weight: 650; cursor: pointer; }
  .iq-chips button.on { border-color: var(--c); background: rgba(255,122,26,.12); color: #fff; }
  .iq-chips i { font-style: normal; padding: 0 6px; border-radius: 999px; background: #1d2027; color: #9aa3b2; font-size: 11px; }
  .iq-chips button.on i { background: var(--c); color: #fff; }
  .iq-list { display: flex; flex-direction: column; gap: 12px; max-height: 560px; overflow-y: auto; padding-right: 2px; }
  .iq-group { border: 1px solid #1f2229; border-radius: 12px; overflow: hidden; }
  .iq-group-head { display: flex; align-items: center; justify-content: space-between; padding: 9px 14px; background: #13151a; border-bottom: 1px solid #1f2229; }
  .iq-group-head span { color: #fdba74; font-size: 12px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; }
  .iq-group-head i { font-style: normal; color: #8b93a1; font-size: 12px; font-weight: 700; }
  .iq-item { display: flex; align-items: flex-start; gap: 12px; padding: 11px 14px; border-bottom: 1px solid #191c22; }
  .iq-item:last-child { border-bottom: 0; }
  .iq-item:hover { background: #12141a; }
  .iq-no { flex-shrink: 0; display: inline-grid; place-items: center; min-width: 26px; height: 24px; padding: 0 6px; border-radius: 7px; background: #1d2027; color: #8b93a1; font-size: 11.5px; font-weight: 800; }
  .iq-item p { flex: 1; margin: 2px 0 0; color: #e5e7eb; font-size: 14px; line-height: 1.55; }
  .iq-del { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border: 1px solid rgba(239,68,68,.25); border-radius: 8px; background: rgba(239,68,68,.06); color: #f87171; cursor: pointer; opacity: .75; }
  .iq-item:hover .iq-del { opacity: 1; }
  .iq-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 46px 16px; color: #8b93a1; font-size: 13px; text-align: center; }
  .iq-empty b { color: #e5e7eb; font-size: 15px; }
  .iq-empty-ic { display: grid; place-items: center; width: 52px; height: 52px; margin-bottom: 6px; border-radius: 14px; background: rgba(255,122,26,.1); color: var(--c); font-size: 22px; }

  @media (max-width: 1000px) {
    .iq-grid { grid-template-columns: 1fr; }
    .iq-head { flex-wrap: wrap; }
  }
`
