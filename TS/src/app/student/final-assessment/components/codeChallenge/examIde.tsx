import React, { useEffect, useInsertionEffect, useState } from 'react'
import {
  FiCheckSquare, FiChevronDown, FiChevronUp, FiMaximize2, FiMinimize2, FiPlus, FiTerminal, FiMoon, FiSun,
} from 'react-icons/fi'

// ─────────────────────────────────────────────────────────────────────────────
// The code editor pieces shared by both exam parts — the Coding part (Part B) and the
// programming questions in the Aptitude part (Part A) — so they look and work the same:
// languages + starter code, the Dark / Light editor themes, the Testcase / Test Result
// console, and the styles they use.
// ─────────────────────────────────────────────────────────────────────────────

export type TestCaseResult = {
  name: string
  passed: boolean
  stdout: string
  expected?: string
  actual?: string
  input?: string
  type?: 'positive' | 'negative'
  // false: the student's own input — there's no expected output to compare with
  checked?: boolean
}

export type JudgeResult = {
  success: boolean
  stdout: string
  stderr: string
  exitCode: number
  tests: TestCaseResult[]
}

export type Language = { id: string; name: string }

// Only the languages the judge runs reliably for the exam (stdin in, stdout out)
export const LANGUAGES: Language[] = [
  { id: 'c', name: 'C (GCC)' },
  { id: 'python', name: 'Python 3' },
  { id: 'javascript', name: 'JavaScript (Node.js)' },
  { id: 'java', name: 'Java' },
]
export const isSupportedLanguage = (id?: string | null) => !!id && LANGUAGES.some(l => l.id === id)

// Starter code: every template reads the whole of standard input and prints to standard output
export const DEFAULT_CODE: Record<string, string> = {
  c: `#include <stdio.h>

int main() {
    // Read the input from standard input, e.g. two numbers:
    // int a, b;
    // scanf("%d %d", &a, &b);

    // Print the answer to standard output:
    // printf("%d\\n", a + b);

    return 0;
}`,
  python: `import sys

# The whole of standard input (split it into lines or numbers as you need)
data = sys.stdin.read().split()

# Write your solution here and print the answer, e.g.:
# a, b = int(data[0]), int(data[1])
# print(a + b)
`,
  javascript: `// The whole of standard input (split it into lines or numbers as you need)
const data = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/);

// Write your solution here and print the answer, e.g.:
// const a = Number(data[0]), b = Number(data[1]);
// console.log(a + b);
`,
  java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        // Read the input from standard input, e.g. two numbers:
        // int a = sc.nextInt();
        // int b = sc.nextInt();

        // Print the answer to standard output:
        // System.out.println(a + b);
    }
}`,
}

// Monaco's name for each language
export const monacoLanguage = (lang: string) =>
  ({ javascript: 'javascript', python: 'python', java: 'java', c: 'c', cpp: 'cpp', typescript: 'typescript' } as Record<string, string>)[lang] || 'plaintext'

// ── Editor themes (Dark / Light, the student's choice kept in this browser) ──
export type EditorMode = 'dark' | 'light'
export function useEditorMode(): [EditorMode, (mode: EditorMode) => void] {
  const [mode, setMode] = useState<EditorMode>(() => {
    try { return localStorage.getItem('exam_editor_theme') === 'light' ? 'light' : 'dark' } catch { return 'dark' }
  })
  const change = (m: EditorMode) => {
    setMode(m)
    try { localStorage.setItem('exam_editor_theme', m) } catch { }
  }
  return [mode, change]
}

export const EXAM_EDITOR_THEMES = {
    'exam-dark': {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6A9955' },
        { token: 'keyword', foreground: '569CD6' },
        { token: 'string', foreground: 'CE9178' },
        { token: 'number', foreground: 'B5CEA8' },
        { token: 'function', foreground: 'DCDCAA' },
      ],
      colors: {
        'editor.background': '#0b0d10',
        'editor.foreground': '#e9ecf1',
        'editor.lineHighlightBackground': '#15181d',
        'editor.lineHighlightBorder': '#15181d',
        'editorLineNumber.foreground': '#4b5361',
        'editorLineNumber.activeForeground': '#c7ccd5',
        'editorCursor.foreground': '#ff7a1a',
        'editor.selectionBackground': '#264f78',
        'editorIndentGuide.background1': '#1f242b',
      },
    },
    'exam-light': {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6A737D', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'D73A49' },
        { token: 'string', foreground: '032F62' },
        { token: 'number', foreground: '005CC5' },
        { token: 'function', foreground: '6F42C1' },
      ],
      colors: {
        'editor.background': '#ffffff',
        'editor.foreground': '#24292e',
        'editor.lineHighlightBackground': '#f6f8fa',
        'editor.lineHighlightBorder': '#f6f8fa',
        'editorLineNumber.foreground': '#a0a7b1',
        'editorLineNumber.activeForeground': '#24292e',
        'editorCursor.foreground': '#ea580c',
        'editor.selectionBackground': '#c8e1ff',
        'editorIndentGuide.background1': '#eef0f3',
      },
    },
} as const

// Pass as the Editor's beforeMount
export const defineExamEditorThemes = (monaco: any) => {
  monaco.editor.defineTheme('exam-dark', EXAM_EDITOR_THEMES['exam-dark'] as any)
  monaco.editor.defineTheme('exam-light', EXAM_EDITOR_THEMES['exam-light'] as any)
}
export const examEditorTheme = (mode: EditorMode) => (mode === 'light' ? 'exam-light' : 'exam-dark')

// Dark / Light switch for the editor toolbar
export const EditorThemeSwitch = ({ mode, onChange }: { mode: EditorMode; onChange: (m: EditorMode) => void }) => (
  <div className="cc-theme-switch" role="group" aria-label="Editor theme">
    <button type="button" className={mode === 'dark' ? 'on' : ''} onClick={() => onChange('dark')} aria-pressed={mode === 'dark'} title="Dark editor">
      <FiMoon /> Dark
    </button>
    <button type="button" className={mode === 'light' ? 'on' : ''} onClick={() => onChange('light')} aria-pressed={mode === 'light'} title="Light editor">
      <FiSun /> Light
    </button>
  </div>
)

// A case in the Testcase tab: the examples (expected output known) plus the student's own inputs
export type RunCase = { input: string; expected?: string; original?: string; custom?: boolean }

export const cleanOut = (s?: string) => (s ?? '').replace(/\r\n/g, '\n').replace(/\s+$/, '')

// Console under the editor, laid out like LeetCode: "Testcase" (the inputs Run uses, editable)
// and "Test Result" (verdict, a pill per case, then Input / Output / Expected)
export const ConsolePanel: React.FC<{
  open: boolean
  onToggle: () => void
  maximized: boolean
  onToggleMax: () => void
  tab: 'testcase' | 'result'
  onTab: (tab: 'testcase' | 'result') => void
  cases: RunCase[]
  onCasesChange: (cases: RunCase[]) => void
  result: JudgeResult | null
  isRunning: boolean
  light: boolean
  readOnly: boolean
}> = ({ open, onToggle, maximized, onToggleMax, tab, onTab, cases, onCasesChange, result, isRunning, light, readOnly }) => {
  const [activeCase, setActiveCase] = useState(0)
  const [activeResult, setActiveResult] = useState(0)
  const tests = result?.tests || []

  // Results open on the first failing case — the one the student needs to look at
  useEffect(() => {
    const firstFail = tests.findIndex(t => t.checked !== false && !t.passed)
    setActiveResult(firstFail >= 0 ? firstFail : 0)
  }, [result])
  useEffect(() => {
    if (activeCase > cases.length - 1) setActiveCase(Math.max(0, cases.length - 1))
  }, [cases.length])

  const updateCase = (i: number, input: string) =>
    onCasesChange(cases.map((c, j) => (j === i ? { ...c, input } : c)))
  const addCase = () => {
    onCasesChange([...cases, { input: cases[activeCase]?.input ?? '', custom: true }])
    setActiveCase(cases.length)
  }
  const removeCase = (i: number) => onCasesChange(cases.filter((_, j) => j !== i))

  // Verdict, LeetCode-style
  const checked = tests.filter(t => t.checked !== false)
  const passed = checked.filter(t => t.passed).length
  const verdict = !result ? null
    : result.stderr && (checked.length === 0 || passed < checked.length) ? { label: 'Runtime Error', tone: 'bad' }
    : checked.length === 0 ? { label: 'Finished', tone: 'plain' }
    : passed === checked.length ? { label: 'Accepted', tone: 'ok' }
    : { label: 'Wrong Answer', tone: 'bad' }

  let pos = 0, neg = 0
  const labels = tests.map(x => (x.type === 'negative' ? `Invalid ${++neg}` : `Case ${++pos}`))
  const t = tests[Math.min(activeResult, Math.max(0, tests.length - 1))]
  const current = cases[activeCase]

  const Field = ({ label, value, tone = '' }: { label: string; value?: string; tone?: string }) => (
    <div className="cn-field">
      <label>{label}</label>
      <pre className={'cn-box ' + tone + (cleanOut(value) ? '' : ' empty')}>{cleanOut(value) || (label === 'Input' ? ' ' : 'No output')}</pre>
    </div>
  )

  return (
    <div className={'cn' + (open ? ' open' : '') + (maximized && open ? ' max' : '') + (light ? ' light' : '')}>
      <div className="cn-head">
        <div className="cn-tabs" role="tablist">
          <button role="tab" aria-selected={open && tab === 'testcase'} className={'cn-tab' + (open && tab === 'testcase' ? ' on' : '')} onClick={() => onTab('testcase')}>
            <FiCheckSquare className="cn-ic case" /> Testcase
          </button>
          <span className="cn-sep" />
          <button role="tab" aria-selected={open && tab === 'result'} className={'cn-tab' + (open && tab === 'result' ? ' on' : '')} onClick={() => onTab('result')}>
            <FiTerminal className="cn-ic res" /> Test Result
            {verdict && !isRunning && <i className={'cn-dot ' + verdict.tone} />}
            {isRunning && <span className="cn-spin sm" />}
          </button>
        </div>
        <div className="cn-actions">
          {open && (
            <button className="cn-icon" onClick={onToggleMax} title={maximized ? 'Restore' : 'Maximize'} aria-label={maximized ? 'Restore console' : 'Maximize console'}>
              {maximized ? <FiMinimize2 /> : <FiMaximize2 />}
            </button>
          )}
          <button className="cn-icon" onClick={onToggle} title={open ? 'Collapse' : 'Expand'} aria-label={open ? 'Collapse console' : 'Expand console'}>
            {open ? <FiChevronDown /> : <FiChevronUp />}
          </button>
        </div>
      </div>

      {open && (
        <div className="cn-body">
          {tab === 'testcase' ? (
            <>
              <div className="cn-pills">
                {cases.map((c, i) => (
                  <span key={i} className={'cn-pill' + (i === activeCase ? ' on' : '')}>
                    <button onClick={() => setActiveCase(i)}>Case {i + 1}</button>
                    {c.custom && !readOnly && (
                      <button className="cn-x" onClick={() => removeCase(i)} aria-label={`Remove case ${i + 1}`} title="Remove this case">×</button>
                    )}
                  </span>
                ))}
                {!readOnly && cases.length < 8 && (
                  <button className="cn-add" onClick={addCase} title="Add a test case" aria-label="Add a test case"><FiPlus /></button>
                )}
              </div>
              {current ? (
                <div className="cn-field">
                  <label>Input</label>
                  <textarea
                    className="cn-box"
                    value={current.input}
                    onChange={e => updateCase(activeCase, e.target.value)}
                    readOnly={readOnly}
                    spellCheck={false}
                    rows={Math.min(8, Math.max(2, current.input.split('\n').length))}
                    aria-label={`Input for case ${activeCase + 1}`}
                  />
                </div>
              ) : (
                <div className="cn-empty">Add a case with <b>+</b> to run your code on your own input.</div>
              )}
              <div className="cn-hint">
                <b>Run</b> uses these inputs · <b>Run tests</b> also checks hidden cases · Ctrl + Enter runs
              </div>
            </>
          ) : isRunning ? (
            // Placeholder shaped like the results (verdict, case pills, Input, Output) while the code runs
            <div className="cn-skel" role="status" aria-live="polite" aria-label="Running your code">
              <span className="sk sk-verdict" />
              <div className="sk-row">
                {Array.from({ length: Math.max(1, Math.min(cases.length || 3, 4)) }).map((_, i) => <span key={i} className="sk sk-pill" />)}
              </div>
              <span className="sk sk-label" />
              <span className="sk sk-box" />
              <span className="sk sk-label" />
              <span className="sk sk-box" />
            </div>
          ) : !result ? (
            <div className="cn-empty">You must run your code first.</div>
          ) : (
            <>
              <div className="cn-verdict">
                <span className={'cn-verdict-title ' + verdict!.tone}>{verdict!.label}</span>
                {checked.length > 0 && <span className="cn-verdict-sub">{passed} / {checked.length} test cases passed</span>}
              </div>

              {tests.length > 0 && (
                <div className="cn-pills">
                  {tests.map((x, i) => (
                    <span key={i} className={'cn-pill' + (i === activeResult ? ' on' : '')}>
                      <button onClick={() => setActiveResult(i)}>
                        <i className={'cn-dot ' + (x.checked === false ? 'plain' : x.passed ? 'ok' : 'bad')} /> {labels[i]}
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {t ? (
                <>
                  {t.type === 'negative' && <div className="cn-note">Invalid input — your program should handle it without crashing.</div>}
                  <Field label="Input" value={t.input} />
                  <Field label="Output" value={t.actual} tone={t.checked === false ? '' : t.passed ? '' : 'bad'} />
                  {cleanOut(t.expected) !== '' && <Field label="Expected" value={t.expected} tone="ok" />}
                </>
              ) : (
                <Field label="Output" value={result.stdout} />
              )}

              {result.stderr && (
                <div className="cn-field">
                  <label className="bad">Error</label>
                  <pre className="cn-box err">{result.stderr}</pre>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ── Styles for the toolbar, buttons, editor and console (uses the exam's --bg / --panel / --line … colours) ──
export const EXAM_IDE_CSS = `
        .cc-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; padding: 0 16px; border: 1px solid transparent; border-radius: 9px; font-size: 13.5px; font-weight: 700; cursor: pointer; white-space: nowrap; transition: background .15s, border-color .15s, opacity .15s; }
        .cc-btn.sm { height: 32px; padding: 0 12px; font-size: 12.5px; }
        .cc-btn:disabled { opacity: .45; cursor: not-allowed; }
        .cc-btn.primary { background: var(--accent); color: #fff; }
        .cc-btn.primary:hover:not(:disabled) { background: #ff8c3a; }
        .cc-btn.ghost { background: var(--panel2); border-color: var(--line); color: var(--text); }
        .cc-btn.ghost:hover:not(:disabled) { border-color: #3a414c; }
        .cc-btn.submit { background: #16a34a; color: #fff; }
        .cc-btn.submit:hover:not(:disabled) { background: #22c55e; }
        .cc-btn.danger { background: #dc2626; color: #fff; }
        .cc-btn.danger:hover:not(:disabled) { background: #ef4444; }
        .cc-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; border-bottom: 1px solid var(--line); background: var(--panel); flex-shrink: 0; flex-wrap: wrap; }
        .cc-toolbar-left, .cc-toolbar-right { display: flex; align-items: center; gap: 8px; }
        .cc-select { height: 34px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel2); color: var(--text); font-size: 13px; font-weight: 600; cursor: pointer; }
        .cc-theme-switch { display: inline-flex; margin-right: 4px; padding: 3px; border: 1px solid var(--line); border-radius: 9px; background: var(--bg); }
        .cc-theme-switch button { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 0; border-radius: 6px; background: transparent; color: var(--muted); font-size: 12.5px; font-weight: 650; cursor: pointer; transition: background .15s, color .15s; }
        .cc-theme-switch button:hover { color: var(--text); }
        .cc-theme-switch button.on { background: var(--panel2); color: var(--text); box-shadow: inset 0 0 0 1px var(--line); }
        .cc-editor { flex: 1 1 auto; min-height: 120px; position: relative; overflow: hidden; background: #0b0d10; }
        .cc-editor.light { background: #ffffff; }

        /* Console (LeetCode-style): Testcase / Test Result tabs. Follows the editor's Dark / Light choice. */
        /* Above the editor, so its header buttons (maximize / minimize / collapse) always take clicks */
        .cn { position: relative; z-index: 2; flex-shrink: 0; display: flex; flex-direction: column; border-top: 1px solid var(--line); background: var(--panel); }
        .cn.open { height: 36vh; min-height: 220px; flex-shrink: 1; }
        /* Maximized: takes the room it can, but always leaves the editor its minimum height */
        .cn.open.max { height: 68vh; flex-shrink: 1; min-height: 220px; }
        .cn.light { --bg: #ffffff; --panel: #ffffff; --panel2: #f2f3f5; --line: #e5e7eb; --text: #1f2328; --muted: #6b7280; }
        .cn-head { display: flex; align-items: center; justify-content: space-between; height: 42px; padding: 0 8px 0 10px; flex-shrink: 0; border-bottom: 1px solid transparent; }
        .cn.open .cn-head { border-bottom-color: var(--line); }
        .cn-tabs { display: flex; align-items: center; gap: 2px; }
        .cn-tab { display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 10px; border: 0; border-radius: 6px; background: transparent; color: var(--muted); font-size: 13.5px; font-weight: 600; cursor: pointer; transition: color .15s, background .15s; }
        .cn-tab:hover { background: var(--panel2); color: var(--text); }
        .cn-tab.on { color: var(--text); font-weight: 700; }
        .cn-ic { font-size: 15px; }
        .cn-ic.case { color: #22c55e; }
        .cn-ic.res { color: #22c55e; }
        .cn-sep { width: 1px; height: 16px; margin: 0 4px; background: var(--line); }
        .cn-actions { display: flex; gap: 2px; }
        .cn-icon { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; border: 0; border-radius: 6px; background: transparent; color: var(--muted); font-size: 16px; cursor: pointer; }
        .cn-icon:hover { background: var(--panel2); color: var(--text); }
        .cn-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 18px 16px; background: var(--panel); color: var(--text); }
        .cn-pills { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 16px; }
        .cn-pill { display: inline-flex; align-items: center; border-radius: 8px; transition: background .15s; }
        .cn-pill button { display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 14px; border: 0; border-radius: 8px; background: transparent; color: var(--muted); font-size: 13.5px; font-weight: 600; cursor: pointer; }
        .cn-pill:hover button { color: var(--text); }
        .cn-pill.on { background: var(--panel2); }
        .cn-pill.on button { color: var(--text); font-weight: 700; }
        .cn-pill .cn-x { width: 22px; height: 22px; margin-right: 6px; padding: 0; justify-content: center; border-radius: 5px; font-size: 15px; line-height: 1; }
        .cn-pill .cn-x:hover { background: rgba(239,68,68,.15); color: #ef4444; }
        .cn-add { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: var(--muted); font-size: 17px; cursor: pointer; }
        .cn-add:hover { background: var(--panel2); color: var(--text); }
        .cn-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--muted); }
        .cn-dot.ok { background: #22c55e; }
        .cn-dot.bad { background: #ef4444; }
        .cn-tab .cn-dot { margin-left: 2px; }
        .cn-field { margin-bottom: 14px; }
        .cn-field label { display: block; margin-bottom: 7px; color: var(--muted); font-size: 12.5px; font-weight: 600; }
        .cn-field label.bad { color: #ef4444; }
        .cn-box { display: block; width: 100%; margin: 0; padding: 11px 14px; border: 1px solid transparent; border-radius: 9px; background: var(--panel2); color: var(--text); font-family: 'JetBrains Mono', Consolas, monospace; font-size: 13.5px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; max-height: 200px; overflow: auto; }
        textarea.cn-box { resize: vertical; outline: none; transition: border-color .15s; }
        textarea.cn-box:focus { border-color: var(--accent); }
        .cn-box.empty { color: var(--muted); font-family: inherit; font-style: italic; }
        .cn-box.ok { color: #16a34a; }
        .cn-box.bad { color: #ef4444; }
        .cn-box.err { background: rgba(239,68,68,.08); color: #ef4444; }
        .cn:not(.light) .cn-box.ok { color: #86efac; }
        .cn:not(.light) .cn-box.bad, .cn:not(.light) .cn-box.err { color: #fca5a5; }
        .cn-verdict { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
        .cn-verdict-title { font-size: 19px; font-weight: 750; }
        .cn-verdict-title.ok { color: #22c55e; }
        .cn-verdict-title.bad { color: #ef4444; }
        .cn-verdict-title.plain { color: var(--text); }
        .cn-verdict-sub { color: var(--muted); font-size: 13px; }
        .cn-note { margin-bottom: 14px; padding: 9px 12px; border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 12.5px; }
        .cn-empty { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 110px; color: var(--muted); font-size: 13.5px; text-align: center; }
        .cn-empty b { color: var(--text); }
        .cn-hint { margin-top: 4px; color: var(--muted); font-size: 12px; }
        .cn-hint b { color: var(--text); font-weight: 650; }
        .cn-spin { display: inline-block; width: 16px; height: 16px; border: 2px solid var(--line); border-top-color: var(--accent); border-radius: 50%; animation: cn-spin .8s linear infinite; }
        .cn-spin.sm { width: 11px; height: 11px; border-width: 2px; margin-left: 2px; }
        @keyframes cn-spin { to { transform: rotate(360deg); } }
        /* Loading skeleton while the code runs */
        .cn-skel { display: flex; flex-direction: column; align-items: flex-start; gap: 0; }
        .sk { display: block; border-radius: 8px; background: linear-gradient(90deg, var(--panel2) 0%, var(--line) 50%, var(--panel2) 100%); background-size: 200% 100%; animation: sk-shimmer 1.3s ease-in-out infinite; }
        .sk-verdict { width: 230px; height: 28px; margin-bottom: 20px; }
        .sk-row { display: flex; gap: 14px; margin-bottom: 20px; }
        .sk-pill { width: 150px; height: 30px; }
        .sk-label { width: 92px; height: 18px; margin-bottom: 12px; }
        .sk-box { width: 100%; height: 44px; margin-bottom: 22px; }
        @keyframes sk-shimmer { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }
        @media (prefers-reduced-motion: reduce) { .sk { animation: none; } }
`
// Adds the styles to <head> once (shared by both exam parts) instead of an inline <style>
// element, so they always apply, whichever part renders first
const EXAM_IDE_STYLE_ID = 'exam-ide-styles'
export const ExamIdeStyles = () => {
  useInsertionEffect(() => {
    let el = document.getElementById(EXAM_IDE_STYLE_ID) as HTMLStyleElement | null
    if (!el) {
      el = document.createElement('style')
      el.id = EXAM_IDE_STYLE_ID
      document.head.appendChild(el)
    }
    if (el.textContent !== EXAM_IDE_CSS) el.textContent = EXAM_IDE_CSS
  }, [])
  return null
}
