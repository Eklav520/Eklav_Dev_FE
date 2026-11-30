import { useInsertionEffect, useState } from 'react'
import { FaCheck, FaTimes, FaMinus, FaRegCopy, FaCode } from 'react-icons/fa'

// One answered question in the admin's Student View (Aptitude part):
// - Multiple choice / Fill in the blank: the student's answer next to the correct one
// - Programming: the code in an editor-style panel, with the tests it passed
export type AdminAnswer = {
  questionText?: string
  questionType?: string
  selectedOption?: string
  correctAnswer?: string
  options?: { key: string; text: string }[]
  isCorrect?: boolean | null
  language?: string
  codePassedTests?: number
  codeTotalTests?: number
  // passed: null when unknown (graded before per-test results were kept); actual: what the program printed
  codeTests?: { input: string; expectedOutput: string; passed?: boolean | null; actual?: string | null; error?: string }[]
  explanation?: string
}

const LANGUAGE_NAMES: Record<string, string> = {
  c: 'C', cpp: 'C++', python: 'Python 3', javascript: 'JavaScript', java: 'Java', typescript: 'TypeScript',
}

export default function AnswerCard({ ans, index, marks }: { ans: AdminAnswer; index: number; marks: number }) {
  const type = (ans.questionType || 'MCQ').toUpperCase()
  const isCode = type === 'CODE'
  const isFill = type === 'FILL'
  const answer = (ans.selectedOption || '').trim()
  const answered = !!answer
  const status: 'ok' | 'bad' | 'none' = !answered ? 'none' : ans.isCorrect === true ? 'ok' : ans.isCorrect === false ? 'bad' : 'none'
  const statusLabel = !answered ? 'Not answered' : status === 'ok' ? 'Correct' : status === 'bad' ? 'Wrong' : 'Not graded'
  const typeLabel = isCode ? 'Programming' : isFill ? 'Fill in the blank' : 'Multiple choice'

  const optionText = (key?: string) => ans.options?.find(o => o.key === key)?.text

  return (
    <div className={`ax-card ${status}`}>
      <div className="ax-head">
        <span className="ax-num">Q{index + 1}</span>
        <div className="ax-qtext">{ans.questionText || '—'}</div>
        <div className="ax-tags">
          <span className={`ax-type ${isCode ? 'code' : isFill ? 'fill' : 'mcq'}`}>{typeLabel}</span>
          <span className={`ax-status ${status}`}>
            {status === 'ok' ? <FaCheck /> : status === 'bad' ? <FaTimes /> : <FaMinus />} {statusLabel}
          </span>
          <span className={`ax-marks ${status}`} title="Marks for this question">
            {status === 'ok' ? marks : 0} / {marks}
          </span>
        </div>
      </div>

      <div className="ax-body">
        {isCode ? (
          <CodePanel ans={ans} />
        ) : (
          <>
            <div className="ax-compare">
              <div className={`ax-ans ${status === 'bad' ? 'bad' : status === 'ok' ? 'ok' : 'none'}`}>
                <span className="ax-ans-label">Student answer</span>
                {answered ? (
                  <span className="ax-ans-value">
                    {!isFill && <b className="ax-key">{answer}</b>}
                    {isFill ? answer : optionText(answer) || ''}
                  </span>
                ) : (
                  <span className="ax-ans-value muted">Not answered</span>
                )}
              </div>
              <div className="ax-ans ok">
                <span className="ax-ans-label">Correct answer</span>
                {ans.correctAnswer ? (
                  <span className="ax-ans-value">
                    {!isFill && <b className="ax-key">{ans.correctAnswer}</b>}
                    {isFill ? ans.correctAnswer : optionText(ans.correctAnswer) || ''}
                  </span>
                ) : (
                  <span className="ax-ans-value muted">Not set</span>
                )}
              </div>
            </div>

            {!isFill && (ans.options?.length || 0) > 0 && (
              <div className="ax-options">
                {ans.options!.map(opt => {
                  const isRight = opt.key === ans.correctAnswer
                  const isPicked = opt.key === answer
                  return (
                    <div key={opt.key} className={`ax-opt${isRight ? ' right' : isPicked ? ' wrong' : ''}`}>
                      <span className="ax-opt-key">{opt.key}</span>
                      <span className="ax-opt-text">{opt.text}</span>
                      {isPicked && <span className={`ax-opt-tag ${isRight ? 'ok' : 'bad'}`}>Student's choice</span>}
                      {isRight && <span className="ax-opt-tag ok">Correct</span>}
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {ans.explanation && (
          <div className="ax-explain"><b>Explanation:</b> {ans.explanation}</div>
        )}
      </div>
    </div>
  )
}

function CodePanel({ ans }: { ans: AdminAnswer }) {
  const [copied, setCopied] = useState(false)
  const code = (ans.selectedOption || '').replace(/\r\n/g, '\n').replace(/\s+$/, '')
  const lines = code ? code.split('\n') : []
  const passed = ans.codePassedTests ?? 0
  const total = ans.codeTotalTests ?? 0
  const allPassed = total > 0 && passed === total
  const lang = ans.language ? LANGUAGE_NAMES[ans.language] || ans.language : 'Not selected'

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { }
  }

  return (
    <>
      <div className="ax-code">
        <div className="ax-code-bar">
          <span className="ax-code-lang"><FaCode /> {lang}</span>
          <span className={`ax-code-tests ${total === 0 ? 'none' : allPassed ? 'ok' : passed > 0 ? 'part' : 'bad'}`}>
            {total === 0 ? 'Not run' : `${passed} / ${total} tests passed`}
          </span>
          {code && (
            <button type="button" className="ax-code-copy" onClick={copy} title="Copy code">
              <FaRegCopy /> {copied ? 'Copied' : 'Copy'}
            </button>
          )}
        </div>
        {lines.length ? (
          <pre className="ax-code-body">
            {lines.map((ln, i) => (
              <div key={i} className="ax-ln">
                <span className="ax-ln-no">{i + 1}</span>
                <span className="ax-ln-code">{ln || ' '}</span>
              </div>
            ))}
          </pre>
        ) : (
          <div className="ax-code-empty">No code submitted</div>
        )}
      </div>

      {(ans.codeTests?.length || 0) > 0 && (
        <div className="ax-tests">
          <div className="ax-tests-title">
            Test cases used for grading <span className="ax-tests-count">{ans.codeTests!.length}</span>
          </div>
          <table className="ax-tests-table">
            <thead>
              <tr>
                <th className="ax-tc-no">#</th>
                <th>Input</th>
                <th>Expected output</th>
                <th>Student's output</th>
                <th className="ax-tc-res">Result</th>
              </tr>
            </thead>
            <tbody>
              {ans.codeTests!.map((t, i) => {
                const state = t.passed === true ? 'ok' : t.passed === false ? 'bad' : 'none'
                return (
                  <tr key={i} className={state}>
                    <td className="ax-tc-no">{i + 1}</td>
                    <td><pre>{t.input || '(empty)'}</pre></td>
                    <td><pre>{t.expectedOutput || '(empty)'}</pre></td>
                    <td>
                      {t.actual != null
                        ? <pre className={state}>{t.actual.replace(/\s+$/, '') || '(no output)'}</pre>
                        : <span className="ax-tc-muted">{state === 'ok' ? 'Same as expected' : '—'}</span>}
                      {t.error && <pre className="ax-tc-err">{t.error}</pre>}
                    </td>
                    <td className="ax-tc-res">
                      <span className={`ax-tc-pill ${state}`}>
                        {state === 'ok' ? <><FaCheck /> Passed</> : state === 'bad' ? <><FaTimes /> Failed</> : 'Not known'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {ans.codeTests!.some(t => t.passed == null) && (
            <div className="ax-tc-note">This answer was graded before each test's result was saved — click <b>Re-score</b> to see which tests passed.</div>
          )}
        </div>
      )}
    </>
  )
}

// Styles for the answer cards (light report sheet)
export const ANSWER_CARD_CSS = `
  .ax-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 2px rgba(17,24,39,.04); }
  .ax-card.ok { border-left: 4px solid #22c55e; }
  .ax-card.bad { border-left: 4px solid #ef4444; }
  .ax-card.none { border-left: 4px solid #d1d5db; }
  .ax-head { display: flex; align-items: flex-start; gap: 12px; padding: 14px 18px; border-bottom: 1px solid #f1f2f4; }
  .ax-num { flex-shrink: 0; display: inline-grid; place-items: center; min-width: 34px; height: 26px; padding: 0 8px; border-radius: 7px; background: #f3f4f6; color: #4b5563; font-size: 12px; font-weight: 800; }
  .ax-qtext { flex: 1; min-width: 0; color: #111827; font-size: 14.5px; font-weight: 600; line-height: 1.55; white-space: pre-wrap; }
  .ax-tags { display: flex; align-items: center; gap: 6px; flex-shrink: 0; flex-wrap: wrap; justify-content: flex-end; }
  .ax-type { padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; border: 1px solid; }
  .ax-type.mcq { color: #c2410c; background: #fff7ed; border-color: #fed7aa; }
  .ax-type.fill { color: #6d28d9; background: #f5f3ff; border-color: #ddd6fe; }
  .ax-type.code { color: #0369a1; background: #f0f9ff; border-color: #bae6fd; }
  .ax-status { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; }
  .ax-status svg { font-size: 9px; }
  .ax-status.ok { color: #15803d; background: #dcfce7; }
  .ax-status.bad { color: #b91c1c; background: #fee2e2; }
  .ax-status.none { color: #6b7280; background: #f3f4f6; }
  .ax-marks { padding: 3px 10px; border-radius: 7px; font-size: 11.5px; font-weight: 800; border: 1px solid #e5e7eb; color: #4b5563; background: #f9fafb; }
  .ax-marks.ok { color: #166534; border-color: #86efac; background: #f0fdf4; }
  .ax-marks.bad { color: #991b1b; border-color: #fca5a5; background: #fef2f2; }

  .ax-body { padding: 14px 18px 16px; display: flex; flex-direction: column; gap: 12px; }
  .ax-compare { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .ax-ans { display: flex; flex-direction: column; gap: 5px; padding: 10px 14px; border-radius: 10px; border: 1px solid #e5e7eb; background: #f9fafb; min-width: 0; }
  .ax-ans.ok { background: #f0fdf4; border-color: #bbf7d0; }
  .ax-ans.bad { background: #fef2f2; border-color: #fecaca; }
  .ax-ans-label { color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
  .ax-ans-value { display: flex; align-items: center; gap: 8px; color: #111827; font-size: 14px; font-weight: 600; word-break: break-word; }
  .ax-ans.ok .ax-ans-value { color: #166534; }
  .ax-ans.bad .ax-ans-value { color: #991b1b; }
  .ax-ans-value.muted { color: #9ca3af !important; font-weight: 500; font-style: italic; }
  .ax-key { display: inline-grid; place-items: center; width: 24px; height: 24px; flex-shrink: 0; border-radius: 6px; background: rgba(17,24,39,.08); font-size: 12px; }

  .ax-options { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .ax-opt { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: 1px solid #eef0f2; border-radius: 9px; color: #4b5563; font-size: 13px; }
  .ax-opt.right { border-color: #86efac; background: #f0fdf4; color: #166534; }
  .ax-opt.wrong { border-color: #fca5a5; background: #fef2f2; color: #991b1b; }
  .ax-opt-key { display: inline-grid; place-items: center; width: 22px; height: 22px; flex-shrink: 0; border-radius: 6px; background: #f3f4f6; color: #374151; font-size: 11.5px; font-weight: 800; }
  .ax-opt.right .ax-opt-key { background: #22c55e; color: #fff; }
  .ax-opt.wrong .ax-opt-key { background: #ef4444; color: #fff; }
  .ax-opt-text { flex: 1; min-width: 0; }
  .ax-opt-tag { padding: 1px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 700; white-space: nowrap; }
  .ax-opt-tag.ok { background: #dcfce7; color: #15803d; }
  .ax-opt-tag.bad { background: #fee2e2; color: #b91c1c; }

  .ax-code { border: 1px solid #1f2937; border-radius: 10px; overflow: hidden; background: #0d1117; }
  .ax-code-bar { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: #161b22; border-bottom: 1px solid #21262d; }
  .ax-code-lang { display: inline-flex; align-items: center; gap: 7px; color: #e6edf3; font-size: 12.5px; font-weight: 700; }
  .ax-code-lang svg { color: #58a6ff; }
  .ax-code-tests { padding: 2px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; }
  .ax-code-tests.ok { background: rgba(34,197,94,.15); color: #4ade80; }
  .ax-code-tests.part { background: rgba(245,158,11,.15); color: #fbbf24; }
  .ax-code-tests.bad { background: rgba(239,68,68,.15); color: #f87171; }
  .ax-code-tests.none { background: rgba(148,163,184,.15); color: #94a3b8; }
  .ax-code-copy { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 1px solid #30363d; border-radius: 7px; background: transparent; color: #c9d1d9; font-size: 12px; font-weight: 600; cursor: pointer; }
  .ax-code-copy:hover { background: #21262d; }
  .ax-code-body { margin: 0; padding: 12px 0; max-height: 380px; overflow: auto; font-family: 'JetBrains Mono', 'Fira Code', Consolas, monospace; font-size: 13px; line-height: 1.65; color: #e6edf3; background: #0d1117; }
  .ax-ln { display: flex; }
  .ax-ln:hover { background: rgba(110,118,129,.1); }
  .ax-ln-no { flex-shrink: 0; width: 46px; padding-right: 14px; text-align: right; color: #6e7681; user-select: none; }
  .ax-ln-code { flex: 1; padding-right: 16px; white-space: pre-wrap; word-break: break-word; }
  .ax-code-empty { padding: 22px; text-align: center; color: #8b949e; font-size: 13px; font-style: italic; }

  .ax-tests-title { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
  .ax-tests-count { display: inline-grid; place-items: center; min-width: 20px; height: 18px; padding: 0 6px; border-radius: 999px; background: #f3f4f6; color: #4b5563; font-size: 10.5px; letter-spacing: 0; }
  .ax-tests-table { width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden; table-layout: fixed; }
  .ax-tests-table th { padding: 8px 14px; background: #f9fafb; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; text-align: left; }
  .ax-tests-table td { padding: 9px 14px; border-bottom: 1px solid #f1f2f4; vertical-align: top; }
  .ax-tests-table tbody tr:last-child td { border-bottom: 0; }
  .ax-tests-table tbody tr:hover td { background: #fafafa; }
  .ax-tests-table .ax-tc-no { width: 52px; color: #9ca3af; font-size: 12px; font-weight: 700; }
  .ax-tests-table .ax-tc-res { width: 120px; }
  .ax-tests-table tbody tr.bad td { background: #fef7f7; }
  .ax-tests-table pre.bad { color: #b91c1c; }
  .ax-tests-table pre.ax-tc-err { margin-top: 6px; padding: 6px 8px; border-radius: 6px; background: #fee2e2; color: #991b1b; font-size: 11.5px; max-height: 120px; overflow: auto; }
  .ax-tc-muted { color: #9ca3af; font-size: 12.5px; font-style: italic; }
  .ax-tc-pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
  .ax-tc-pill svg { font-size: 9px; }
  .ax-tc-pill.ok { background: #dcfce7; color: #15803d; }
  .ax-tc-pill.bad { background: #fee2e2; color: #b91c1c; }
  .ax-tc-pill.none { background: #f3f4f6; color: #6b7280; }
  .ax-tc-note { margin-top: 8px; color: #6b7280; font-size: 12px; }
  .ax-tests-table pre { margin: 0; color: #111827; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 12.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }

  .ax-explain { padding: 10px 14px; border-radius: 9px; background: #eff6ff; color: #1e3a8a; font-size: 13px; line-height: 1.55; }

  @media (max-width: 720px) {
    .ax-head { flex-wrap: wrap; }
    .ax-tags { width: 100%; justify-content: flex-start; }
    .ax-compare, .ax-options { grid-template-columns: 1fr; }
  }
`

// Adds the card styles to <head> once
export function AnswerCardStyles() {
  useInsertionEffect(() => {
    let el = document.getElementById('admin-answer-card-styles') as HTMLStyleElement | null
    if (!el) {
      el = document.createElement('style')
      el.id = 'admin-answer-card-styles'
      document.head.appendChild(el)
    }
    if (el.textContent !== ANSWER_CARD_CSS) el.textContent = ANSWER_CARD_CSS
  }, [])
  return null
}
