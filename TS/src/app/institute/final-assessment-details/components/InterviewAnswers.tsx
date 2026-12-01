import { useInsertionEffect, useState } from 'react'
import { FaRobot, FaVideo, FaCode, FaCheck, FaMinus, FaRegCopy, FaExclamationTriangle } from 'react-icons/fa'

// The admin's view of a Technical / HR interview: the session video, then every question with the
// student's (spoken → transcribed) answer, any code, and the AI's score (0-10) and feedback.

export type InterviewData = {
  submittedAt?: string
  sessionMediaUrl?: string
  aiScore?: number | null
  topics?: string[]
  answers: {
    questionText: string
    textAnswer: string
    codeAnswer?: string
    codeLanguage?: string
    aiScore?: number | null
    aiFeedback?: string
    keyPoints?: string[]
  }[]
  violations?: { tabSwitches: number; face: number }
}

const tone = (s: number | null | undefined) => (s == null ? 'none' : s >= 7 ? 'ok' : s >= 4 ? 'mid' : 'bad')

export default function InterviewAnswers({ data }: { data: InterviewData }) {
  useInsertionEffect(() => {
    let el = document.getElementById('admin-interview-styles') as HTMLStyleElement | null
    if (!el) { el = document.createElement('style'); el.id = 'admin-interview-styles'; document.head.appendChild(el) }
    if (el.textContent !== IA_CSS) el.textContent = IA_CSS
  }, [])

  const answered = data.answers.filter(a => a.textAnswer.trim() || (a.codeAnswer || '').trim()).length
  return (
    <div className="ia">
      {/* Summary + session video */}
      <div className="ia-top">
        <div className={'ia-score ' + tone(data.aiScore)}>
          <span><FaRobot /> AI interview score</span>
          <b>{data.aiScore == null ? '—' : data.aiScore}<small> / 10</small></b>
          <em>{answered} of {data.answers.length} questions answered{data.submittedAt ? ` · ${new Date(data.submittedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</em>
        </div>
        <div className="ia-video">
          <span><FaVideo /> Interview recording</span>
          {data.sessionMediaUrl
            ? <video src={data.sessionMediaUrl} controls preload="metadata" />
            : <div className="ia-novideo">No recording was saved for this interview.</div>}
        </div>
      </div>
      {(data.violations?.tabSwitches || data.violations?.face) ? (
        <div className="ia-flags"><FaExclamationTriangle /> Proctoring notes: {data.violations!.tabSwitches} tab / window switch{data.violations!.tabSwitches === 1 ? '' : 'es'} · {data.violations!.face} face / gaze alert{data.violations!.face === 1 ? '' : 's'}</div>
      ) : null}

      {/* Every question */}
      <div className="ia-list">
        {data.answers.map((a, i) => <AnswerItem key={i} a={a} n={i + 1} />)}
      </div>
    </div>
  )
}

function AnswerItem({ a, n }: { a: InterviewData['answers'][number]; n: number }) {
  const [copied, setCopied] = useState(false)
  const t = tone(a.aiScore)
  const hasAnswer = !!a.textAnswer.trim()
  return (
    <div className={'ia-item ' + t}>
      <div className="ia-q">
        <span className="ia-no">Q{n}</span>
        <p>{a.questionText}</p>
        <span className={'ia-mark ' + t}>{a.aiScore == null ? <FaMinus /> : a.aiScore >= 7 ? <FaCheck /> : null} {a.aiScore == null ? 'Not scored' : `${a.aiScore} / 10`}</span>
      </div>
      {/* Student's answer | AI feedback, side by side */}
      <div className={'ia-body' + (a.aiFeedback || (a.keyPoints || []).length ? ' split' : '')}>
        <div className="ia-col">
        <div className={'ia-answer' + (hasAnswer ? '' : ' empty')}>
          <span>Student's answer</span>
          <p>{hasAnswer ? a.textAnswer : 'Not answered'}</p>
        </div>
        {(a.codeAnswer || '').trim() && (
          <div className="ia-code">
            <div className="ia-code-bar">
              <span><FaCode /> Code{a.codeLanguage ? ` · ${a.codeLanguage}` : ''}</span>
              <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(a.codeAnswer || ''); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { } }}>
                <FaRegCopy /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre>{a.codeAnswer}</pre>
          </div>
        )}
        </div>
        {(a.aiFeedback || (a.keyPoints || []).length > 0) && (
          <div className="ia-fb">
            <div className="ia-fb-head"><FaRobot /> AI evaluation</div>
            {a.aiFeedback && <p>{a.aiFeedback}</p>}
            {(a.keyPoints || []).length > 0 && <>
              <span className="ia-fb-label">A strong answer covers</span>
              <ul>{a.keyPoints!.map((k, i) => <li key={i}>{k}</li>)}</ul>
            </>}
          </div>
        )}
      </div>
    </div>
  )
}

const IA_CSS = `
  .ia { display: flex; flex-direction: column; gap: 14px; }
  .ia-top { display: grid; grid-template-columns: minmax(220px, 280px) 1fr; gap: 12px; }
  .ia-score { display: flex; flex-direction: column; justify-content: center; gap: 6px; padding: 16px 18px; border-radius: 12px; border: 1px solid; }
  .ia-score.ok { background: #f0fdf4; border-color: #bbf7d0; --t: #16a34a; } .ia-score.mid { background: #fffbeb; border-color: #fde68a; --t: #d97706; }
  .ia-score.bad { background: #fef2f2; border-color: #fecaca; --t: #dc2626; } .ia-score.none { background: #f9fafb; border-color: #e5e7eb; --t: #6b7280; }
  .ia-score > span { display: inline-flex; align-items: center; gap: 7px; color: #6b7280; font-size: 11.5px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; }
  .ia-score b { color: var(--t); font-size: 34px; font-weight: 800; line-height: 1; }
  .ia-score b small { color: #6b7280; font-size: 16px; }
  .ia-score em { color: #4b5563; font-size: 12.5px; font-style: normal; }
  .ia-video { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-radius: 12px; border: 1px solid #e5e7eb; background: #fff; }
  .ia-video > span { display: inline-flex; align-items: center; gap: 7px; color: #6b7280; font-size: 11.5px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; }
  .ia-video video { width: 100%; max-height: 260px; border-radius: 9px; background: #000; }
  .ia-novideo { padding: 22px; border-radius: 9px; background: #f9fafb; color: #9ca3af; font-size: 13px; text-align: center; }
  .ia-flags { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-radius: 10px; background: #fffbeb; border: 1px solid #fde68a; color: #92400e; font-size: 13px; }
  .ia-list { display: flex; flex-direction: column; gap: 12px; }
  .ia-item { border: 1px solid #e5e7eb; border-radius: 12px; background: #fff; overflow: hidden; }
  .ia-item.ok { border-left: 4px solid #22c55e; } .ia-item.mid { border-left: 4px solid #f59e0b; } .ia-item.bad { border-left: 4px solid #ef4444; } .ia-item.none { border-left: 4px solid #d1d5db; }
  .ia-q { display: flex; align-items: flex-start; gap: 12px; padding: 14px 18px; border-bottom: 1px solid #f1f2f4; }
  .ia-no { flex-shrink: 0; padding: 3px 9px; border-radius: 7px; background: #f3f4f6; color: #4b5563; font-size: 12px; font-weight: 800; }
  .ia-q p { flex: 1; margin: 1px 0 0; color: #111827; font-size: 14.5px; font-weight: 650; line-height: 1.55; }
  .ia-mark { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; padding: 3px 11px; border-radius: 999px; font-size: 12px; font-weight: 800; }
  .ia-mark.ok { background: #dcfce7; color: #15803d; } .ia-mark.mid { background: #fef3c7; color: #92400e; } .ia-mark.bad { background: #fee2e2; color: #b91c1c; } .ia-mark.none { background: #f3f4f6; color: #6b7280; }
  .ia-body { display: flex; flex-direction: column; gap: 12px; padding: 14px 18px 16px; }
  .ia-body.split { display: grid; grid-template-columns: 1fr 1fr; align-items: stretch; }
  .ia-col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .ia-body.split .ia-answer { flex: 1; }
  .ia-answer { padding: 10px 14px; border-radius: 10px; background: #f9fafb; border: 1px solid #e5e7eb; }
  .ia-answer span, .ia-fb-label { display: block; margin-bottom: 4px; color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
  .ia-answer p { margin: 0; color: #111827; font-size: 14px; line-height: 1.7; white-space: pre-wrap; }
  .ia-answer.empty p { color: #dc2626; font-style: italic; }
  .ia-code { border: 1px solid #1f2937; border-radius: 10px; overflow: hidden; background: #0d1117; }
  .ia-code-bar { display: flex; align-items: center; justify-content: space-between; padding: 7px 12px; background: #161b22; border-bottom: 1px solid #21262d; }
  .ia-code-bar span { display: inline-flex; align-items: center; gap: 7px; color: #e6edf3; font-size: 12.5px; font-weight: 700; }
  .ia-code-bar button { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border: 1px solid #30363d; border-radius: 7px; background: transparent; color: #c9d1d9; font-size: 12px; cursor: pointer; }
  .ia-code pre { margin: 0; padding: 12px 14px; max-height: 320px; overflow: auto; color: #e6edf3; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 13px; line-height: 1.6; white-space: pre-wrap; }
  .ia-fb { padding: 10px 14px; border-radius: 10px; background: #f5f3ff; border: 1px solid #ddd6fe; color: #2e1065; font-size: 13px; }
  .ia-fb-head { display: flex; align-items: center; gap: 7px; margin-bottom: 4px; font-size: 12px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
  .ia-fb p { margin: 0 0 6px; line-height: 1.55; }
  .ia-fb ul { margin: 0; padding-left: 18px; line-height: 1.6; }
  @media (max-width: 900px) { .ia-body.split { grid-template-columns: 1fr; } }
  @media (max-width: 760px) { .ia-top { grid-template-columns: 1fr; } }
`
