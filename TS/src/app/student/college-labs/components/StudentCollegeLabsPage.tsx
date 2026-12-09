import React, { useEffect, useRef, useState } from 'react'
import Editor from '@monaco-editor/react'
import { createPortal } from 'react-dom'
import { Button, Spinner, Toast } from 'react-bootstrap'
import {
  Laptop, Search,
  Shield, Database, Cloud, Brain, Globe, ChevronDown,
  Play, Upload, RotateCcw, FileText, ChevronLeft, X, Code2, Terminal, CheckCircle2, Lightbulb, Lock, Printer,
  FlaskConical as FlaskIcon,
} from 'lucide-react'
import { useAuthContext } from '@/context/useAuthContext'
import { openLabRecord } from './labRecord'
import StudentMiniProjects from './StudentMiniProjects'

// ================= TYPES =================
type TestCase = {
  _id: string
  input: string
  expectedOutput: string
  points?: number
  matchType?: string
}

type LabProgram = {
  _id: string
  title: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  description: string
  testCases: TestCase[]
  sampleCode?: string
  tags?: string[]
  timeLimitSeconds?: number
  maxScore?: number
  branch?: string
  year?: string
  labName?: string
}

type RunResult = {
  index: number
  input: string
  expectedOutput: string
  actualOutput: string
  stderr: string
  passed: boolean
}

type JudgeResult = {
  success: boolean
  stdout: string
  stderr: string
  exitCode: number
  tests: RunResult[]
}

// TEMPORARY (testing): allow copy / paste in the lab code editor.
// Set back to false before going live to block copy, paste, cut and right-click again.
const ALLOW_EDITOR_CLIPBOARD = true

type Language = { id: string; name: string }

const LANGUAGES: Language[] = [
  { id: 'javascript', name: 'JavaScript (Node.js)' },
  { id: 'python', name: 'Python 3' },
  { id: 'java', name: 'Java' },
  { id: 'cpp', name: 'C++ (GCC)' },
  { id: 'c', name: 'C (GCC)' },
  { id: 'csharp', name: 'C# (.NET)' },
  { id: 'php', name: 'PHP' },
  { id: 'ruby', name: 'Ruby' },
  { id: 'go', name: 'Go' },
  { id: 'rust', name: 'Rust' },
  { id: 'typescript', name: 'TypeScript' },
]

const DEFAULT_CODE: Record<string, string> = {
  javascript: `function solve(input) {\n  // Write your solution here\n  console.log(input);\n}\n\n// Read input\nprocess.stdin.on('data', data => {\n  solve(data.toString().trim());\n});`,
  python: `def solve():\n    # Write your solution here\n    import sys\n    data = sys.stdin.read().strip()\n    print(data)\n\nif __name__ == "__main__":\n    solve()`,
  java: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String input = sc.nextLine();\n        System.out.println(input);\n    }\n}`,
  cpp: `#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string input;\n    getline(cin, input);\n    cout << input << endl;\n    return 0;\n}`,
  c: `#include <stdio.h>\n#include <string.h>\n\nint main() {\n    char input[1000];\n    fgets(input, sizeof(input), stdin);\n    printf("%s", input);\n    return 0;\n}`,
  csharp: `using System;\n\nclass Program {\n    static void Main() {\n        string input = Console.ReadLine();\n        Console.WriteLine(input);\n    }\n}`,
  php: `<?php\n$input = fgets(STDIN);\necho $input;\n?>`,
  ruby: `def solve\n  input = gets.chomp\n  puts input\nend\n\nsolve if __FILE__ == $0`,
  go: `package main\n\nimport (\n    "bufio"\n    "fmt"\n    "os"\n)\n\nfunc main() {\n    scanner := bufio.NewScanner(os.Stdin)\n    scanner.Scan()\n    input := scanner.Text()\n    fmt.Println(input)\n}`,
  rust: `use std::io;\n\nfn main() {\n    let mut input = String::new();\n    io::stdin().read_line(&mut input).unwrap();\n    print!("{}", input);\n}`,
  typescript: `function solve(input: string): void {\n    console.log(input);\n}\n\n// Read input\nprocess.stdin.on('data', data => {\n    solve(data.toString().trim());\n});`,
}

// Editor language from the lab name ("Java Lab" → java), else from the program title ("Python - …").
// null = not a language lab (e.g. "Data Structures Lab"): keep the student's current choice.
const LANGUAGE_HINTS: [RegExp, string][] = [
  [/c\+\+|\bcpp\b/i, 'cpp'],
  [/c#|c\s*sharp|\.net/i, 'csharp'],
  [/javascript|\bjs\b|\bnode\.?js\b/i, 'javascript'], // not plain "node" (linked-list titles)
  [/typescript|\bts\b/i, 'typescript'],
  [/\bjava\b/i, 'java'],
  [/python|\bpy\b/i, 'python'],
  [/golang|^\s*go\b/i, 'go'], // "Go Lab", "Go - …" (not "go" inside a sentence)
  [/\brust\b/i, 'rust'],
  [/\bphp\b/i, 'php'],
  [/\bruby\b/i, 'ruby'],
  [/(^|[^a-z0-9+#])c(?![a-z0-9+#])/i, 'c'], // "C Lab", "C Programming", "C - Stack" (not C++ / C#)
]
const detectLanguage = (...texts: (string | undefined)[]): string | null => {
  for (const t of texts) {
    if (!t) continue
    const hit = LANGUAGE_HINTS.find(([re]) => re.test(t))
    if (hit) return hit[1]
  }
  return null
}

const DIFFICULTY_CONFIG: Record<string, { color: string; dot: string; bg: string; border: string }> = {
  Beginner:     { color: '#16a34a', dot: '#22c55e', bg: '#f0fdf4', border: '#bbf7d0' },
  Intermediate: { color: '#d97706', dot: '#f59e0b', bg: '#fffbeb', border: '#fde68a' },
  Advanced:     { color: '#dc2626', dot: '#ef4444', bg: '#fff1f2', border: '#fecaca' },
}

// ================= HELPERS =================
function unescapeText(s: unknown): string {
  if (s == null) return ''
  const str = String(s)
  return str
    .replace(/\\\\/g, '\\')
    .replace(/\\r\\n/g, '\r\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours > 0) return `${hours}h ${remainingMinutes}m`
  return `${minutes}m`
}

function getProgramIcon(title: string): { Icon: React.ElementType; color: string; bg: string } {
  const t = title.toLowerCase()
  if (t.includes('web') || t.includes('html') || t.includes('full stack') || t.includes('react') || t.includes('frontend'))
    return { Icon: Globe, color: '#3b82f6', bg: '#eff6ff' }
  if (t.includes('python') || t.includes('machine') || t.includes('ml') || t.includes('ai') || t.includes('data'))
    return { Icon: Brain, color: '#10b981', bg: '#f0fdf4' }
  if (t.includes('sql') || t.includes('database') || t.includes('db') || t.includes('nosql'))
    return { Icon: Database, color: '#f59e0b', bg: '#fffbeb' }
  if (t.includes('cloud') || t.includes('aws') || t.includes('azure') || t.includes('devops'))
    return { Icon: Cloud, color: '#6366f1', bg: '#eef2ff' }
  if (t.includes('security') || t.includes('cyber') || t.includes('hack') || t.includes('network'))
    return { Icon: Shield, color: '#ef4444', bg: '#fff1f2' }
  return { Icon: Laptop, color: '#8b5cf6', bg: '#f5f3ff' }
}

// ================= DONUT CHART =================
function DonutChart({ percentage, color = '#6c63ff' }: { percentage: number; color?: string }) {
  const r = 44
  const circ = 2 * Math.PI * r
  const dash = (percentage / 100) * circ
  return (
    <svg width="110" height="110" viewBox="0 0 110 110">
      <circle cx="55" cy="55" r={r} fill="none" stroke="#e2e8f0" strokeWidth="10" />
      <circle cx="55" cy="55" r={r} fill="none" stroke={color} strokeWidth="10"
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 55 55)" />
      <text x="55" y="51" textAnchor="middle" fill="#0f172a" fontSize="18" fontWeight="800">{percentage}%</text>
      <text x="55" y="67" textAnchor="middle" fill="#94a3b8" fontSize="9">Complete</text>
    </svg>
  )
}

// ================= CONSOLE OUTPUT (DARK MODAL) =================
const ConsoleOutput: React.FC<{
  result: JudgeResult | null
  showRawJson: boolean
  onToggleRawJson: () => void
  onRunProgramOnly: () => void
  isRunning: boolean
}> = ({ result, showRawJson, onToggleRawJson }) => {
  if (!result) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: '#888' }}>
        <p>Click "Run Tests" to execute your solution</p>
        <p style={{ fontSize: '12px', marginTop: '8px' }}>Use Ctrl+Enter for quick execution</p>
      </div>
    )
  }

  const total = result.tests?.length || 0
  const passed = result.tests?.filter(t => t.passed).length || 0

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '8px', borderBottom: '1px solid #333' }}>
        <div style={{ display: 'flex', gap: '12px' }}>
          <div>
            <span style={{ color: '#888' }}>Status:</span>
            <span style={{ marginLeft: '8px', color: result.success ? '#28a745' : '#dc3545', fontWeight: 600 }}>
              {result.success ? '✓ All Passed' : '✗ Some Failed'}
            </span>
          </div>
          {total > 0 && (
            <div>
              <span style={{ color: '#888' }}>Tests:</span>
              <span style={{ marginLeft: '8px', color: '#ff6b35', fontWeight: 600 }}>
                {passed}/{total} passed
              </span>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button size="sm" variant="outline-secondary" onClick={onToggleRawJson} style={{ background: '#222', borderColor: '#444', color: '#fff' }}>
            {showRawJson ? 'Hide JSON' : 'View JSON'}
          </Button>
        </div>
      </div>

      {showRawJson ? (
        <pre style={{ background: '#0a0a0a', padding: '12px', borderRadius: '6px', overflow: 'auto', maxHeight: '300px', fontSize: '12px', color: '#e2e8f0' }}>
          {JSON.stringify(result, null, 2)}
        </pre>
      ) : (
        <>
          {result.stdout && (
            <div style={{ marginBottom: '16px' }}>
              <div style={{ color: '#888', fontSize: '12px', marginBottom: '4px' }}>Output:</div>
              <pre style={{ background: '#0a0a0a', padding: '10px', borderRadius: '6px', overflow: 'auto', maxHeight: '120px', fontSize: '13px', color: '#e2e8f0', margin: 0 }}>
                {result.stdout}
              </pre>
            </div>
          )}
          {result.stderr && (
            <div style={{ marginBottom: '16px' }}>
              <div style={{ color: '#f87171', fontSize: '12px', marginBottom: '4px' }}>Error:</div>
              <pre style={{ background: 'rgba(220, 53, 69, 0.1)', padding: '10px', borderRadius: '6px', overflow: 'auto', maxHeight: '120px', fontSize: '13px', color: '#f87171', margin: 0 }}>
                {result.stderr}
              </pre>
            </div>
          )}
          {result.tests && result.tests.length > 0 && (
            <div>
              <div style={{ color: '#ff6b35', fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>Test Results</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                {result.tests.map((test, idx) => (
                  <div key={idx} style={{ background: test.passed ? 'rgba(40,167,69,0.1)' : 'rgba(220,53,69,0.1)', border: `1px solid ${test.passed ? '#28a74533' : '#dc354533'}`, borderRadius: '6px', padding: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <span>{test.passed ? '✅' : '❌'}</span>
                      <span style={{ fontWeight: 600, fontSize: '13px' }}>Test Case #{test.index}</span>
                    </div>
                    <div style={{ fontSize: '11px' }}>
                      <div><span style={{ color: '#888' }}>Input:</span> <code style={{ color: '#e2e8f0' }}>{test.input}</code></div>
                      <div><span style={{ color: '#888' }}>Expected:</span> <code style={{ color: '#28a745' }}>{test.expectedOutput}</code></div>
                      <div><span style={{ color: '#888' }}>Got:</span> <code style={{ color: test.passed ? '#28a745' : '#dc3545' }}>{test.actualOutput}</code></div>
                      {test.stderr && <div><span style={{ color: '#888' }}>Error:</span> <code style={{ color: '#dc3545' }}>{test.stderr}</code></div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ================= MAIN COMPONENT =================
const StudentCollegeLabsPage = () => {
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL

  const [labs, setLabs] = useState<LabProgram[]>([])
  const [completedPrograms, setCompletedPrograms] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // The student's batch as the institute uploaded it; the server sends only that batch's programs
  const [batch, setBatch] = useState<{ branch: string; year: string } | null>(null)
  const [batchNote, setBatchNote] = useState('')
  // Labs the faculty has approved for this student (labName → approval)
  const [approvals, setApprovals] = useState<Record<string, { approvedAt: string; approvedByName: string; remarks: string }>>({})

  const [searchTerm, setSearchTerm] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all')

  const [showModal, setShowModal] = useState(false)
  const [selectedLab, setSelectedLab] = useState<LabProgram | null>(null)
  const [language, setLanguage] = useState('python')
  const [code, setCode] = useState('')

  // 'available' | 'completed' | 'projects' (Mini Projects); ?tab=mini-projects opens the projects tab
  const [activeTab, setActiveTab] = useState(() =>
    new URLSearchParams(window.location.search).get('tab') === 'mini-projects' ? 'projects' : 'available')
  const [currentPage, setCurrentPage] = useState(1)
  const ITEMS_PER_PAGE = 10

  const [isRunning, setIsRunning] = useState(false)
  const [result, setResult] = useState<JudgeResult | null>(null)
  const [showRawJson, setShowRawJson] = useState(false)
  const [showTerminal, setShowTerminal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [terminalOutput, setTerminalOutput] = useState('')
  const editorRef = useRef<any | null>(null)

  // Coding workspace layout (LeetCode-style): resizable left / right panels and bottom console
  const [leftPct, setLeftPct] = useState(42)
  const [consolePct, setConsolePct] = useState(38)
  const [consoleTab, setConsoleTab] = useState<'testcase' | 'result'>('testcase')
  const [activeCase, setActiveCase] = useState(0)
  const workspaceRef = useRef<HTMLDivElement | null>(null)
  const rightPaneRef = useRef<HTMLDivElement | null>(null)
  const startDrag = (axis: 'x' | 'y') => (e: React.MouseEvent) => {
    e.preventDefault()
    const box = (axis === 'x' ? workspaceRef : rightPaneRef).current?.getBoundingClientRect()
    if (!box) return
    const move = (ev: MouseEvent) => {
      if (axis === 'x') setLeftPct(Math.min(65, Math.max(25, ((ev.clientX - box.left) / box.width) * 100)))
      else setConsolePct(Math.min(75, Math.max(12, ((box.bottom - ev.clientY) / box.height) * 100)))
    }
    const up = () => {
      window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up)
      document.body.style.cursor = ''; document.body.style.userSelect = ''
    }
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up)
  }
  const [toastState, setToastState] = useState<{
    show: boolean; title: string; message: string; variant: 'success' | 'danger' | 'warning' | 'info'
  }>({ show: false, title: '', message: '', variant: 'info' })

  const showToast = (title: string, text: string, variant: 'success' | 'danger' | 'warning' | 'info' = 'info') => {
    setToastState({ show: true, title, message: text, variant })
  }

  useEffect(() => {
    const fetchLabs = async () => {
      if (!token) return
      try {
        setLoading(true)
        setError(null)
        const res = await fetch(`${baseURL}/api/institute/college-labs/student/list`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        if (!res.ok || !data.success) throw new Error(data.message || 'Failed to fetch lab programs')
        setLabs(Array.isArray(data.data) ? data.data : [])
        setBatch(data.batch && (data.batch.branch || data.batch.year) ? data.batch : null)
        setBatchNote(data.message || '')
        setApprovals(Object.fromEntries((Array.isArray(data.approvals) ? data.approvals : []).map((a: any) => [a.labName || '', a])))
        if (data.batch && Array.isArray(data.completedIds)) {
          setCompletedPrograms(data.completedIds.map(String)) // student: solved = a passing submission on the server
        } else {
          const completed = localStorage.getItem('completedPrograms')
          if (completed) setCompletedPrograms(JSON.parse(completed))
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load labs')
      } finally {
        setLoading(false)
      }
    }
    fetchLabs()
  }, [token, baseURL])

  useEffect(() => {
    if (!showModal) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [showModal])

  // The server already returns only the programs assigned to this student's branch + joining year
  // Labs of this batch (C Lab, Data Structures Lab…). Each lab has its own progress and record.
  const labLabel = (v?: string) => v || 'General Lab'
  const labGroups = React.useMemo(() => {
    const map = new Map<string, { key: string; name: string; total: number; done: number }>()
    labs.forEach(l => {
      const key = l.labName || ''
      const g = map.get(key) || { key, name: labLabel(key), total: 0, done: 0 }
      g.total += 1
      if (completedPrograms.includes(l._id)) g.done += 1
      map.set(key, g)
    })
    return [...map.values()].sort((a, b) => (a.key === '' ? 1 : b.key === '' ? -1 : a.name.localeCompare(b.name)))
  }, [labs, completedPrograms])
  const [selectedLab_, setSelectedLab_] = useState<string | null>(null) // null = all labs
  const labGroupsInit = useRef(false)
  // default to the first lab; drop a selection that no longer exists
  useEffect(() => {
    if (!labGroups.length) return
    if (selectedLab_ === null && labGroups.length >= 1 && labs.length && !labGroupsInit.current) {
      labGroupsInit.current = true
      setSelectedLab_(labGroups[0].key)
    } else if (selectedLab_ !== null && !labGroups.some(g => g.key === selectedLab_)) {
      setSelectedLab_(labGroups[0].key)
    }
  }, [labGroups]) // eslint-disable-line react-hooks/exhaustive-deps
  const [recordMenuOpen, setRecordMenuOpen] = useState(false)
  const currentLabName = selectedLab_ === null ? '' : labLabel(selectedLab_)

  const allStudentLabs = React.useMemo(
    () => (selectedLab_ === null ? labs : labs.filter(l => (l.labName || '') === selectedLab_)),
    [labs, selectedLab_])

  const completedCount = completedPrograms.filter(id => allStudentLabs.some(l => l._id === id)).length
  const totalCount = allStudentLabs.length
  const notStartedCount = totalCount - completedCount
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  const filteredLabs = React.useMemo(() => {
    let filtered = allStudentLabs
    if (activeTab === 'available') {
      filtered = filtered.filter(lab => !completedPrograms.includes(lab._id))
    } else {
      filtered = filtered.filter(lab => completedPrograms.includes(lab._id))
    }
    if (searchTerm) {
      filtered = filtered.filter(lab =>
        lab.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lab.description.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
    if (difficultyFilter !== 'all') {
      filtered = filtered.filter(lab => lab.difficulty === difficultyFilter)
    }
    return filtered
  }, [allStudentLabs, completedPrograms, activeTab, searchTerm, difficultyFilter])

  const totalPages = Math.max(1, Math.ceil(filteredLabs.length / ITEMS_PER_PAGE))

  const paginatedLabs = React.useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredLabs.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [filteredLabs, currentPage])

  useEffect(() => { setCurrentPage(1) }, [activeTab, searchTerm, difficultyFilter, selectedLab_])
  useEffect(() => { setCurrentPage(prev => Math.min(prev, totalPages)) }, [totalPages])

  const openLabIdRef = useRef<string | null>(null)
  const [reviewing, setReviewing] = useState<{ at: string; passed: boolean } | null>(null)

  // Put the student's latest submission (passing one first) back in the editor
  const loadMySubmission = async (lab: LabProgram) => {
    if (!token) return
    try {
      const res = await fetch(`${baseURL}/api/institute/college-labs/${lab._id}/my-submission`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      const sub = data?.data
      if (!res.ok || !sub?.code || openLabIdRef.current !== lab._id) return
      if (LANGUAGES.some(l => l.id === sub.language)) setLanguage(sub.language)
      setCode(sub.code)
      const tests: RunResult[] = (sub.testResults || []).map((t: any, i: number) => ({
        index: i + 1, input: t.input || '', expectedOutput: t.expectedOutput || '',
        actualOutput: t.actualOutput || '', stderr: t.stderr || '', passed: !!t.passed,
      }))
      if (tests.length) {
        setResult({ success: !!sub.passed, stdout: '', stderr: '', exitCode: sub.passed ? 0 : 1, tests })
        setConsoleTab('result')
      }
      setReviewing({ at: sub.createdAt, passed: !!sub.passed })
    } catch { /* keep the starter code */ }
  }

  const handleShowDetails = (lab: LabProgram) => {
    openLabIdRef.current = lab._id
    setReviewing(null)
    setSelectedLab(lab)
    // Java Lab → Java, Python Lab → Python…; other labs keep the current language (student can still change it)
    const lang = detectLanguage(lab.labName, lab.title) || language
    if (lang !== language) setLanguage(lang)
    setCode(lab.sampleCode || DEFAULT_CODE[lang] || DEFAULT_CODE.python)
    setResult(null)
    setTerminalOutput('')
    setMessage('')
    setConsoleTab('testcase')
    setActiveCase(0)
    setShowModal(true)
    loadMySubmission(lab)
  }

  const handleCloseModal = () => {
    openLabIdRef.current = null
    setReviewing(null)
    setShowModal(false)
    setSelectedLab(null)
    setResult(null)
    setCode('')
  }

  const runCode = async () => {
    if (!selectedLab) return
    if (!code.trim()) { setMessage('Please write your code before running.'); setShowTerminal(true); return }
    setIsRunning(true); setShowTerminal(true); setResult(null); setMessage('')
    setTerminalOutput('Running current code...\n')
    try {
      const sampleInput = selectedLab.testCases?.[0]?.input || ''
      const res = await fetch(`${baseURL}/api/judge/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code, stdin: unescapeText(sampleInput) }),
      })
      const data = await res.json()
      const actualOutput = String(data?.stdout || '').trim()
      const stderr = String(data?.stderr || '').trim()
      const expectedOutput = unescapeText(selectedLab.testCases?.[0]?.expectedOutput || '').trim()
      let output = '▶ Code Run Result\n'
      output += `Input: ${sampleInput || '(empty)'}\n`
      output += `Output: ${actualOutput || '(empty)'}\n`
      if (stderr) output += `Error: ${stderr}\n`
      if (selectedLab.testCases?.length) {
        output += `Expected (Test 1): ${expectedOutput || '(empty)'}\n`
        output += `Match: ${actualOutput === expectedOutput ? 'YES ✅' : 'NO ❌'}\n`
      }
      setTerminalOutput(output)
      setMessage('Run completed. Use Run Tests to validate all test cases.')
    } catch (err: any) {
      setTerminalOutput(`Error: ${err.message || 'Failed to run code'}`)
      setMessage(err.message || 'Failed to run code')
    } finally {
      setIsRunning(false)
    }
  }

  const runTests = async () => {
    if (!selectedLab) return
    if (!code.trim()) { setMessage('Please write your code before running tests.'); return }
    setIsRunning(true); setShowTerminal(true); setMessage(''); setTerminalOutput('Running tests...\n')
    setConsoleTab('result'); setResult(null)
    try {
      const runResults: RunResult[] = []
      let terminalLog = ''
      for (let i = 0; i < selectedLab.testCases.length; i++) {
        const tc = selectedLab.testCases[i]
        terminalLog += `\n📝 Test Case ${i + 1}:\n`
        terminalLog += `   Input: ${tc.input || '(empty)'}\n`
        terminalLog += `   Expected: ${tc.expectedOutput || '(empty)'}\n`
        const res = await fetch(`${baseURL}/api/judge/run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language, code, stdin: unescapeText(tc.input) }),
        })
        const data = await res.json()
        const actualOutput = String(data?.stdout || '').trim()
        const expectedOutput = unescapeText(tc.expectedOutput).trim()
        const passed = res.ok && Number(data?.exitCode) === 0 && actualOutput === expectedOutput
        terminalLog += `   Actual: ${actualOutput || '(empty)'}\n`
        terminalLog += `   Status: ${passed ? '✅ PASSED' : '❌ FAILED'}\n`
        if (data?.stderr) terminalLog += `   Error: ${data.stderr}\n`
        runResults.push({ index: i + 1, input: tc.input, expectedOutput, actualOutput, stderr: String(data?.stderr || ''), passed })
      }
      setTerminalOutput(terminalLog)
      const allPassed = runResults.every(r => r.passed)
      setResult({
        success: allPassed,
        stdout: `Tests completed: ${runResults.filter(r => r.passed).length}/${runResults.length} passed`,
        stderr: '', exitCode: allPassed ? 0 : 1, tests: runResults,
      })
      setMessage(allPassed ? '✅ All test cases passed! You can now submit your solution.' : '❌ Some test cases failed. Fix your code and run again.')
    } catch (err: any) {
      setMessage(err.message || 'Failed to run test cases')
      setTerminalOutput(`Error: ${err.message}`)
    } finally {
      setIsRunning(false)
    }
  }

  const submitLab = async () => {
    if (!selectedLab || !token || !code.trim()) return
    setSubmitting(true); setMessage(''); setConsoleTab('result')
    try {
      const res = await fetch(`${baseURL}/api/institute/college-labs/${selectedLab._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ language, code }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        const apiMessage = data?.message || 'Submission failed'
        setMessage(`❌ ${apiMessage}`)
        showToast('Submission Failed', apiMessage, 'danger')
        return
      }
      const sd = data.data || {}
      if (!sd.passed) {
        const note = `${sd.testsPassed ?? 0} / ${sd.testsTotal ?? 0} test cases passed. Fix your code and submit again.`
        setMessage(`Submission saved, but not all test cases passed. ${note}`)
        showToast('Not Accepted Yet', note, 'warning')
        setReviewing({ at: new Date().toISOString(), passed: false })
        return
      }
      const updated = completedPrograms.includes(selectedLab._id) ? completedPrograms : [...completedPrograms, selectedLab._id]
      setCompletedPrograms(updated)
      localStorage.setItem('completedPrograms', JSON.stringify(updated))
      setMessage('🎉 Lab submitted successfully! Well done!')
      showToast('Submission Successful', 'Your solution has been submitted.', 'success')
      setTimeout(() => { handleCloseModal(); setActiveTab('completed') }, 1500)
    } catch (err: any) {
      const errMessage = err.message || 'Failed to submit lab'
      setMessage(errMessage)
      showToast('Submission Error', errMessage, 'danger')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor
    editor.focus()
    if (ALLOW_EDITOR_CLIPBOARD) return
    const stopClipboard = (event: any) => { event.preventDefault(); event.stopPropagation?.(); return false }
    const domNode = editor.getDomNode?.() || editor.getContainerDomNode?.()
    if (domNode) {
      domNode.addEventListener('copy', stopClipboard)
      domNode.addEventListener('paste', stopClipboard)
      domNode.addEventListener('cut', stopClipboard)
      domNode.addEventListener('contextmenu', stopClipboard)
    }
    editor.onKeyDown((e: any) => {
      const key = e.browserEvent?.key?.toLowerCase?.()
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a'].includes(key)) { e.preventDefault(); e.stopPropagation() }
    })
    if (monaco?.KeyMod && monaco?.KeyCode) {
      [monaco.KeyCode.KEY_C, monaco.KeyCode.KEY_V, monaco.KeyCode.KEY_X, monaco.KeyCode.KEY_A].forEach(keyCode => {
        editor.addCommand(monaco.KeyMod.CtrlCmd | keyCode, () => null)
      })
    }
  }

  const getMonacoLanguage = (lang: string) => {
    const map: Record<string, string> = {
      javascript: 'javascript', typescript: 'typescript', python: 'python',
      java: 'java', cpp: 'cpp', c: 'c', csharp: 'csharp', go: 'go', rust: 'rust', php: 'php', ruby: 'ruby',
    }
    return map[lang] || 'plaintext'
  }

  const editorTheme = {
    base: 'vs-dark', inherit: true,
    rules: [
      { token: 'comment', foreground: '6A9955' },
      { token: 'keyword', foreground: '569CD6', fontStyle: 'bold' },
      { token: 'string', foreground: 'CE9178' },
      { token: 'number', foreground: 'B5CEA8' },
      { token: 'function', foreground: 'DCDCAA' },
    ],
    colors: {
      'editor.background': '#1e1e1e',
      'editor.foreground': '#e2e8f0',
      'editor.lineHighlightBackground': '#2a2a2a',
      'editorCursor.foreground': '#ff7a1a',
      'editorLineNumber.foreground': '#5c5c5c',
      'editorLineNumber.activeForeground': '#c7c9d1',
    },
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <Spinner animation="border" style={{ color: '#6c63ff' }} />
      </div>
    )
  }

  // ─── INPUT STYLES ─────────────────────────────────────────────────────────
  const filterBoxStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'center', border: '1px solid #e2e8f0',
    borderRadius: 8, padding: '7px 12px', background: '#fff', gap: 8,
  }

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif' }}>

      {/* ── Page Header ── */}
      {/* Two cards of equal height: title + filters on the left, Program Progress on the right */}
      <div style={{ padding: '24px 28px 0', display: 'flex', gap: 20, alignItems: 'stretch', flexWrap: 'wrap', marginBottom: 22 }}>
        <div style={{ flex: 1, minWidth: 320, background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', padding: '20px 22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', marginBottom: 3 }}>College Lab Programs</h1>
            <p style={{ fontSize: '0.82rem', color: '#64748b', margin: 0 }}>
              Practice industry oriented programs specially designed for your year and branch.
            </p>
          </div>
          {batch && (
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  if (!token || completedCount === 0) return
                  if (selectedLab_ === null && labGroups.length > 1) { setRecordMenuOpen(o => !o); return }
                  openLabRecord({ token, baseURL, lab: selectedLab_ ?? labGroups[0]?.key ?? '' })
                }}
                disabled={completedCount === 0}
                title={completedCount === 0 ? 'Solve and submit a program first' : `A4 record of your accepted ${currentLabName || 'lab'} programs, ready to print`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8, border: 'none', borderRadius: 10, padding: '9px 16px', fontSize: '0.82rem', fontWeight: 700,
                  color: '#fff', background: completedCount === 0 ? '#cbd5e1' : 'linear-gradient(90deg,#f97316,#ea580c)',
                  cursor: completedCount === 0 ? 'not-allowed' : 'pointer', boxShadow: completedCount === 0 ? 'none' : '0 4px 12px rgba(234,88,12,0.25)' }}>
                <Printer size={15} /> Download {selectedLab_ !== null ? currentLabName : 'Lab'} Record{completedCount > 0 ? ` (${completedCount})` : ''}
                {selectedLab_ === null && labGroups.length > 1 && <ChevronDown size={14} />}
              </button>
              {recordMenuOpen && (
                <>
                  <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setRecordMenuOpen(false)} />
                  <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 6px)', zIndex: 41, minWidth: 250, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, boxShadow: '0 12px 28px rgba(15,23,42,0.14)', padding: 6 }}>
                    <div style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', padding: '6px 10px' }}>Each lab has its own record</div>
                    {labGroups.map(g => (
                      <button key={g.key} type="button" disabled={g.done === 0}
                        onClick={() => { setRecordMenuOpen(false); if (token) openLabRecord({ token, baseURL, lab: g.key }) }}
                        style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: 10, border: 'none', background: 'none', padding: '8px 10px', borderRadius: 8,
                          fontSize: '0.82rem', fontWeight: 600, color: g.done === 0 ? '#cbd5e1' : '#0f172a', cursor: g.done === 0 ? 'not-allowed' : 'pointer', textAlign: 'left' }}
                        onMouseEnter={e => { if (g.done) e.currentTarget.style.background = '#fff7ed' }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'none' }}>
                        <span><Printer size={13} style={{ marginRight: 8, color: '#f97316' }} />{g.name}</span>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{g.done}/{g.total}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* ── Filters ── */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          {/* Your batch (from the institute's student records, not editable) */}
          {batch && (
            <div>
              <div style={{ fontSize: '0.62rem', color: '#94a3b8', marginBottom: 3 }}>Your Batch</div>
              <div style={{ ...filterBoxStyle, fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', gap: 6 }}>
                <span style={{ background: '#eef2ff', color: '#4f46e5', borderRadius: 6, padding: '1px 8px' }}>{batch.branch || '—'}</span>
                <span style={{ color: '#cbd5e1' }}>·</span>
                <span style={{ background: '#f1f5f9', color: '#334155', borderRadius: 6, padding: '1px 8px' }}>{batch.year ? `${batch.year} Batch` : '—'}</span>
              </div>
            </div>
          )}
          {/* Search */}
          <div style={{ flex: 1, maxWidth: 320 }}>
            <div style={filterBoxStyle}>
              <Search size={14} style={{ color: '#94a3b8', flexShrink: 0 }} />
              <input
                type="text"
                placeholder="Search programs..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{ border: 'none', outline: 'none', fontSize: '0.82rem', color: '#0f172a', width: '100%', background: 'transparent' }}
              />
            </div>
          </div>
          {/* Difficulty */}
          <div style={{ position: 'relative' }}>
            <select
              value={difficultyFilter}
              onChange={e => setDifficultyFilter(e.target.value)}
              style={{ ...filterBoxStyle as any, fontSize: '0.82rem', color: '#0f172a', cursor: 'pointer', outline: 'none', appearance: 'none', paddingRight: 30, minWidth: 120 }}
            >
              <option value="all">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <ChevronDown size={13} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
          </div>
          {/* Your labs: one batch can have several labs */}
          {labGroups.length > 0 && (labGroups.length > 1 || labGroups[0].key !== '') && (
            <div>
              <div style={{ fontSize: '0.62rem', color: '#94a3b8', marginBottom: 3 }}>Your Labs</div>
              <div style={{ position: 'relative' }}>
                <FlaskIcon size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#f97316', pointerEvents: 'none' }} />
                <select
                  value={selectedLab_ === null ? '__all__' : selectedLab_}
                  onChange={e => setSelectedLab_(e.target.value === '__all__' ? null : e.target.value)}
                  title={selectedLab_ !== null && approvals[selectedLab_] ? 'Approved by your faculty' : undefined}
                  style={{ ...filterBoxStyle as any, fontSize: '0.82rem', fontWeight: 600, color: '#0f172a', cursor: 'pointer', outline: 'none', appearance: 'none', paddingLeft: 32, paddingRight: 30, minWidth: 170 }}
                >
                  {labGroups.length > 1 && (
                    <option value="__all__">All Labs ({labGroups.reduce((n, g) => n + g.done, 0)}/{labs.length})</option>
                  )}
                  {labGroups.map(g => (
                    <option key={g.key} value={g.key}>{g.name} ({g.done}/{g.total}){approvals[g.key] ? ' ✓ Approved' : ''}</option>
                  ))}
                </select>
                <ChevronDown size={13} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
              </div>
            </div>
          )}
        </div>
        </div>

          {/* Program Progress */}
          <div style={{ width: 300, flexShrink: 0, background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', padding: '18px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a' }}>
                {selectedLab_ !== null ? `${currentLabName} Progress` : 'Program Progress'}
              </span>
              {selectedLab_ !== null && approvals[selectedLab_] && (
                <span title={`Approved by ${approvals[selectedLab_].approvedByName || 'Faculty'} on ${new Date(approvals[selectedLab_].approvedAt).toLocaleDateString()}${approvals[selectedLab_].remarks ? ` — ${approvals[selectedLab_].remarks}` : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.68rem', fontWeight: 700, color: '#15803d', background: '#dcfce7', border: '1px solid #bbf7d0', borderRadius: 999, padding: '2px 9px', whiteSpace: 'nowrap' }}>
                  <CheckCircle2 size={12} /> Approved
                </span>
              )}
            </div>
            {selectedLab_ !== null && approvals[selectedLab_] && (
              <div style={{ fontSize: '0.7rem', color: '#15803d', marginTop: -6 }}>
                by {approvals[selectedLab_].approvedByName || 'Faculty'} · {new Date(approvals[selectedLab_].approvedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                {approvals[selectedLab_].remarks ? <span style={{ color: '#64748b' }}> — “{approvals[selectedLab_].remarks}”</span> : null}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <DonutChart percentage={progressPct} color="#6c63ff" />
              <div style={{ flex: 1 }}>
                {[
                  { label: 'Completed', value: completedCount, color: '#16a34a' },
                  { label: 'Not Started', value: notStartedCount, color: '#94a3b8' },
                  { label: 'Total Programs', value: totalCount, color: '#6c63ff' },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
                    <span style={{ fontSize: '0.73rem', color: '#64748b' }}>{item.label}</span>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: item.color }}>{item.value}</span>
                  </div>
                ))}
                <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 8, marginTop: 2, textAlign: 'right' }}>
                  <button style={{ background: 'none', border: 'none', padding: 0, color: '#6c63ff', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    View My Progress →
                  </button>
                </div>
              </div>
            </div>
          </div>
      </div>

      {/* ── Two-column body ── */}
      <div style={{ display: 'flex', gap: 20, padding: '0 28px 32px', alignItems: 'flex-start' }}>

        {/* ──────── LEFT: Programs ──────── */}
        <div style={{ flex: 1, minWidth: 0 }}>

          {/* Tabs */}
          <div style={{ display: 'flex', borderBottom: '2px solid #e2e8f0', marginBottom: 0 }}>
            {[
              { key: 'available', label: `Lab Programs` },
              { key: 'projects', label: 'Mini Projects' },
              { key: 'completed', label: `Completed (${completedCount})` },
            ].map(tab => (
              <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{
                padding: '10px 20px', border: 'none', background: 'none', cursor: 'pointer',
                fontSize: '0.85rem', fontWeight: activeTab === tab.key ? 700 : 500,
                color: activeTab === tab.key ? '#6c63ff' : '#64748b',
                borderBottom: activeTab === tab.key ? '2.5px solid #6c63ff' : '2.5px solid transparent',
                marginBottom: -2,
              }}>{tab.label}</button>
            ))}
          </div>

          {activeTab === 'projects' ? (
            <div style={{ paddingTop: 18 }}><StudentMiniProjects /></div>
          ) : (<>
          {/* Table */}
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderTop: 'none', borderRadius: '0 0 14px 14px', overflow: 'hidden' }}>

            {/* Table header */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0,1fr) 70px 80px 80px 140px 150px',
              padding: '10px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0',
            }}>
              {['Program', 'Year', 'Branch', 'Tasks', 'Progress', 'Action'].map(h => (
                <div key={h} style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</div>
              ))}
            </div>

            {filteredLabs.length === 0 ? (
              <div style={{ padding: '52px 16px', textAlign: 'center', color: '#94a3b8' }}>
                <div style={{ fontSize: '2.2rem', marginBottom: 8 }}>📭</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#475569' }}>
                  {batchNote ? 'Your batch is not set yet' : labs.length === 0 ? 'No programs assigned yet' : 'No programs found'}
                </div>
                <div style={{ fontSize: '0.78rem', marginTop: 4 }}>
                  {batchNote
                    || (labs.length === 0
                      ? `Your college hasn't assigned lab programs to ${batch ? `${batch.branch} · ${batch.year}` : 'your batch'} yet. Check back later.`
                      : activeTab === 'available' ? 'Check back later for new programs' : 'Complete some available programs first')}
                </div>
              </div>
            ) : (
              paginatedLabs.map((lab, idx) => {
                const { Icon: PIcon, color: pColor, bg: pBg } = getProgramIcon(lab.title)
                const isCompleted = completedPrograms.includes(lab._id)
                const progress = isCompleted ? 100 : 0
                const cfg = DIFFICULTY_CONFIG[lab.difficulty] || DIFFICULTY_CONFIG.Beginner
                return (
                  <div
                    key={lab._id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0,1fr) 70px 80px 80px 140px 150px',
                      padding: '14px 16px',
                      borderBottom: idx < paginatedLabs.length - 1 ? '1px solid #f1f5f9' : 'none',
                      alignItems: 'center',
                      transition: 'background 0.12s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#fafbff')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    {/* Program col */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, paddingRight: 12 }}>
                      <div style={{ width: 40, height: 40, borderRadius: 10, background: pBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <PIcon size={18} style={{ color: pColor }} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{lab.title}</div>
                        <div style={{ fontSize: '0.73rem', color: '#64748b', lineHeight: 1.4, marginBottom: 5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                          {lab.description}
                        </div>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color, borderRadius: 20, padding: '1px 8px', fontSize: '0.62rem', fontWeight: 700 }}>
                            <span style={{ width: 5, height: 5, borderRadius: '50%', background: cfg.dot, display: 'inline-block' }} />
                            {lab.difficulty}
                          </span>
                          {selectedLab_ === null && (
                            <span style={{ background: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa', borderRadius: 6, padding: '1px 7px', fontSize: '0.62rem', fontWeight: 700 }}>{labLabel(lab.labName)}</span>
                          )}
                          {lab.tags?.slice(0, 3).map(t => (
                            <span key={t} style={{ background: '#f1f5f9', color: '#475569', borderRadius: 6, padding: '1px 7px', fontSize: '0.62rem', fontWeight: 600 }}>{t}</span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Year */}
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151' }}>{lab.year || '—'}</div>

                    {/* Branch */}
                    <div style={{ fontSize: '0.72rem', color: '#374151', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lab.branch || '—'}</div>

                    {/* Tasks */}
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>{lab.testCases?.length || 0}</div>
                      <div style={{ fontSize: '0.62rem', color: '#94a3b8' }}>Test Cases</div>
                    </div>

                    {/* Progress */}
                    <div style={{ paddingRight: 8 }}>
                      <div style={{
                        fontSize: '0.72rem', fontWeight: 600, marginBottom: 5,
                        color: isCompleted ? '#16a34a' : progress > 0 ? '#6c63ff' : '#94a3b8',
                      }}>
                        {isCompleted ? 'Completed' : progress > 0 ? 'In Progress' : 'Not Started'}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ flex: 1, height: 5, background: '#e2e8f0', borderRadius: 10, overflow: 'hidden', minWidth: 0 }}>
                          <div style={{
                            height: '100%', borderRadius: 10, width: `${progress}%`, transition: 'width 0.3s',
                            background: isCompleted ? '#16a34a' : progress > 0 ? '#6c63ff' : 'transparent',
                          }} />
                        </div>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', flexShrink: 0, minWidth: 26, textAlign: 'right' }}>{progress}%</span>
                      </div>
                    </div>

                    {/* Action */}
                    <div>
                      <button
                        onClick={() => handleShowDetails(lab)}
                        style={{
                          padding: '7px 16px', borderRadius: 8, cursor: 'pointer',
                          fontSize: '0.76rem', fontWeight: 600, whiteSpace: 'nowrap',
                          background: isCompleted ? '#f0fdf4' : '#fff',
                          color: isCompleted ? '#16a34a' : '#f59e0b',
                          border: isCompleted ? '1.5px solid #bbf7d0' : '1.5px solid #f59e0b',
                        }}
                      >
                        {isCompleted ? '✓ Review' : 'Start Program →'}
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Pagination */}
          {filteredLabs.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, padding: '0 4px' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Showing {Math.min((currentPage - 1) * ITEMS_PER_PAGE + 1, filteredLabs.length)}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredLabs.length)} of {filteredLabs.length} programs
              </span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button
                  onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', color: '#374151', fontSize: '0.8rem', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', opacity: currentPage === 1 ? 0.4 : 1 }}
                >← Prev</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                  .map((p, i, arr) => (
                    <React.Fragment key={p}>
                      {i > 0 && arr[i - 1] !== p - 1 && <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>…</span>}
                      <button
                        onClick={() => setCurrentPage(p)}
                        style={{
                          width: 32, height: 32, borderRadius: 8, border: '1px solid #e2e8f0',
                          background: currentPage === p ? '#6c63ff' : '#fff',
                          color: currentPage === p ? '#fff' : '#374151',
                          fontSize: '0.8rem', fontWeight: currentPage === p ? 700 : 400, cursor: 'pointer',
                        }}
                      >{p}</button>
                    </React.Fragment>
                  ))}
                <button
                  onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', color: '#374151', fontSize: '0.8rem', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', opacity: currentPage === totalPages ? 0.4 : 1 }}
                >Next →</button>
              </div>
            </div>
          )}
          </>)}
        </div>
      </div>

      {/* ──────── CODE EDITOR MODAL (dark) ──────── */}
      {showModal && selectedLab && createPortal((() => {
        const lab = selectedLab
        const cases = lab.testCases || []
        const diff = DIFFICULTY_CONFIG[lab.difficulty] || DIFFICULTY_CONFIG.Beginner
        const tests = result?.tests || []
        const passedCount = tests.filter(t => t.passed).length
        const hasError = tests.some(t => t.stderr)
        const verdict = !result ? null
          : result.success ? { label: 'Accepted', ok: true }
          : hasError ? { label: 'Runtime Error', ok: false }
          : { label: 'Wrong Answer', ok: false }
        const caseIdx = Math.min(activeCase, Math.max(0, cases.length - 1))
        const shownTest = tests[caseIdx]
        const isDone = completedPrograms.includes(lab._id)
        return (
        <div className="lc-overlay">
          <div className="lc-shell">
            <div className="modal-toast-area">
              <Toast onClose={() => setToastState(p => ({ ...p, show: false }))} show={toastState.show} delay={5000} autohide bg={toastState.variant}>
                <Toast.Header closeButton>
                  <strong className="me-auto">{toastState.title}</strong>
                </Toast.Header>
                <Toast.Body className="toast-body-text">{toastState.message}</Toast.Body>
              </Toast>
            </div>

            {/* ── Top bar: back · Run / Submit · close ── */}
            <div className="lc-topbar">
              <button type="button" className="lc-back" onClick={handleCloseModal}>
                <ChevronLeft size={16} /> Lab Programs
              </button>
              <div className="lc-actions">
                <button type="button" className="lc-btn lc-btn-run" onClick={runTests} disabled={isRunning || submitting}>
                  {isRunning ? <Spinner animation="border" size="sm" /> : <Play size={14} fill="currentColor" />} Run
                </button>
                <button type="button" className="lc-btn lc-btn-submit" onClick={submitLab} disabled={submitting || isRunning || !code.trim()}>
                  {submitting ? <Spinner animation="border" size="sm" /> : <Upload size={14} />} Submit
                </button>
              </div>
              <div className="lc-top-right">
                {batch && isDone && (
                  <button type="button" className="lc-print" onClick={() => token && openLabRecord({ token, baseURL, labId: lab._id })}
                    title="A4 record sheet of this program, ready to print">
                    <Printer size={14} /> Print Record
                  </button>
                )}
                <button type="button" className="lc-close" onClick={handleCloseModal} aria-label="Close"><X size={18} /></button>
              </div>
            </div>

            {/* ── Workspace ── */}
            <div className="lc-workspace" ref={workspaceRef}>
              {/* Left: problem */}
              <section className="lc-panel lc-left" style={{ flexBasis: `${leftPct}%` }}>
                <div className="lc-tabs">
                  <span className="lc-tab is-active"><FileText size={14} /> Description</span>
                </div>
                <div className="lc-scroll lc-problem">
                  <h1 className="lc-title">{lab.title}</h1>
                  <div className="lc-meta">
                    <span className="lc-diff" style={{ color: diff.dot, background: `${diff.dot}1f` }}>{lab.difficulty}</span>
                    {lab.labName && <span className="lc-chip lc-chip-lab">{lab.labName}</span>}
                    {(lab.branch || lab.year) && <span className="lc-chip">{[lab.branch, lab.year].filter(Boolean).join(' · ')}</span>}
                    <span className="lc-chip">{cases.length} test case{cases.length === 1 ? '' : 's'}</span>
                    {isDone && <span className="lc-chip lc-chip-done"><CheckCircle2 size={13} /> Solved</span>}
                  </div>

                  <p className="lc-desc">{lab.description || 'No description provided.'}</p>

                  {cases.map((tc, i) => (
                    <div key={tc._id || i} className="lc-example">
                      <div className="lc-example-title">Example {i + 1}:</div>
                      <pre className="lc-example-body"><b>Input:</b> {unescapeText(tc.input) || '(empty)'}{'\n'}<b>Output:</b> {unescapeText(tc.expectedOutput) || '(empty)'}</pre>
                    </div>
                  ))}

                  <div className="lc-example-title" style={{ marginTop: 22 }}>Constraints:</div>
                  <ul className="lc-constraints">
                    <li>Read the input from <code>standard input</code> and print the answer to <code>standard output</code>.</li>
                    <li>Your output must match the expected output exactly (extra spaces at the ends are ignored).</li>
                    {lab.timeLimitSeconds ? <li>Time limit: <code>{formatDuration(lab.timeLimitSeconds)}</code></li> : null}
                    {lab.maxScore ? <li>Max score: <code>{lab.maxScore}</code></li> : null}
                  </ul>

                  <div className="lc-hint"><Lightbulb size={14} /> Use <b>Run</b> to check your code against the test cases, then <b>Submit</b> when all of them pass.</div>
                </div>
              </section>

              <div className="lc-gutter-x" onMouseDown={startDrag('x')} title="Drag to resize" />

              {/* Right: editor + console */}
              <div className="lc-right" ref={rightPaneRef}>
                <section className="lc-panel lc-editor" style={{ flexBasis: `${100 - consolePct}%` }}>
                  <div className="lc-tabs">
                    <span className="lc-tab is-active"><Code2 size={14} /> Code</span>
                    {reviewing && (
                      <span className={`lc-review ${reviewing.passed ? 'ok' : ''}`} title="Your last submitted code is loaded">
                        {reviewing.passed ? <CheckCircle2 size={12} /> : null}
                        Your {reviewing.passed ? 'accepted' : 'last'} submission{reviewing.at ? ` · ${new Date(reviewing.at).toLocaleDateString()}` : ''}
                      </span>
                    )}
                    <span className="lc-tab-spacer" />
                    {!ALLOW_EDITOR_CLIPBOARD && <span className="lc-lock" title="Copy and paste are disabled in this editor"><Lock size={12} /> Paste disabled</span>}
                  </div>
                  <div className="lc-editor-bar">
                    <select value={language} onChange={(e) => { const l = e.target.value; setLanguage(l); setCode(DEFAULT_CODE[l] || DEFAULT_CODE.python); setResult(null) }} className="lc-lang">
                      {LANGUAGES.map(lang => <option key={lang.id} value={lang.id}>{lang.name}</option>)}
                    </select>
                    <button type="button" className="lc-icon-btn" title="Reset to the starting code"
                      onClick={() => { setCode(lab.sampleCode || DEFAULT_CODE[language] || DEFAULT_CODE.python); setResult(null); setReviewing(null) }}>
                      <RotateCcw size={14} />
                    </button>
                  </div>
                  <div className="lc-editor-body">
                    <Editor
                      height="100%"
                      language={getMonacoLanguage(language)}
                      value={code}
                      onChange={(value) => setCode(value || '')}
                      onMount={handleEditorDidMount}
                      theme="custom-dark"
                      beforeMount={(monaco) => monaco.editor.defineTheme('custom-dark', editorTheme)}
                      options={{
                        minimap: { enabled: false }, fontSize: 14,
                        fontFamily: "'JetBrains Mono','Fira Code',Consolas,monospace",
                        lineNumbers: 'on', scrollBeyondLastLine: false, automaticLayout: true,
                        wordWrap: 'on', padding: { top: 12, bottom: 12 }, tabSize: 4,
                        renderLineHighlight: 'line', cursorBlinking: 'smooth', contextmenu: ALLOW_EDITOR_CLIPBOARD,
                      }}
                    />
                  </div>
                </section>

                <div className="lc-gutter-y" onMouseDown={startDrag('y')} title="Drag to resize" />

                <section className="lc-panel lc-console" style={{ flexBasis: `${consolePct}%` }}>
                  <div className="lc-tabs">
                    <button type="button" className={`lc-tab ${consoleTab === 'testcase' ? 'is-active' : ''}`} onClick={() => setConsoleTab('testcase')}>
                      <CheckCircle2 size={14} className="lc-ic-green" /> Testcase
                    </button>
                    <button type="button" className={`lc-tab ${consoleTab === 'result' ? 'is-active' : ''}`} onClick={() => setConsoleTab('result')}>
                      <Terminal size={14} className="lc-ic-green" /> Test Result
                    </button>
                  </div>
                  <div className="lc-scroll lc-console-body">
                    {consoleTab === 'result' && (isRunning || submitting) ? (
                      <div className="lc-empty"><Spinner animation="border" size="sm" /> {submitting ? 'Submitting…' : 'Running your code…'}</div>
                    ) : consoleTab === 'result' && !result ? (
                      <div className="lc-empty">{message || 'You must run your code first.'}</div>
                    ) : (
                      <>
                        {consoleTab === 'result' && verdict && (
                          <div className="lc-verdict">
                            <span className={verdict.ok ? 'lc-ok' : 'lc-bad'}>{verdict.label}</span>
                            <small>{passedCount} / {tests.length} testcases passed</small>
                          </div>
                        )}
                        {consoleTab === 'result' && message && !message.startsWith('✅') && !message.startsWith('❌') && (
                          <div className="lc-note">{message}</div>
                        )}
                        <div className="lc-cases">
                          {cases.map((_, i) => {
                            const t = consoleTab === 'result' ? tests[i] : undefined
                            return (
                              <button key={i} type="button" className={`lc-case ${caseIdx === i ? 'is-active' : ''}`} onClick={() => setActiveCase(i)}>
                                {t && <span className={`lc-dot ${t.passed ? 'ok' : 'bad'}`} />}Case {i + 1}
                              </button>
                            )
                          })}
                        </div>
                        {cases[caseIdx] && (
                          <>
                            <div className="lc-field-label">Input</div>
                            <pre className="lc-field">{unescapeText(cases[caseIdx].input) || ' '}</pre>
                            {consoleTab === 'result' && shownTest && (
                              <>
                                <div className="lc-field-label">Output</div>
                                <pre className={`lc-field ${shownTest.passed ? '' : 'is-bad'}`}>{shownTest.actualOutput || ' '}</pre>
                              </>
                            )}
                            <div className="lc-field-label">Expected</div>
                            <pre className="lc-field">{unescapeText(cases[caseIdx].expectedOutput) || ' '}</pre>
                            {consoleTab === 'result' && shownTest?.stderr && (
                              <>
                                <div className="lc-field-label lc-bad">Error</div>
                                <pre className="lc-field is-error">{shownTest.stderr}</pre>
                              </>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>
                </section>
              </div>
            </div>
          </div>
        </div>
        )
      })(), document.body)}

      <style>{`
        /* ── Coding workspace (LeetCode-style) ── */
        .lc-overlay { position: fixed; inset: 0; z-index: 2147483647; background: #0f0f0f; }
        .lc-shell { width: 100vw; height: 100dvh; display: flex; flex-direction: column; background: #0f0f0f; color: #eff1f6; font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; position: relative; }
        .modal-toast-area { position: absolute; top: 56px; right: 16px; z-index: 30; max-width: min(420px,92vw); }
        .modal-toast-area .toast { border: 1px solid rgba(255,255,255,0.2); box-shadow: 0 10px 28px rgba(0,0,0,0.45); }
        .modal-toast-area .toast-header { background: rgba(0,0,0,0.85); color: #fff; border-bottom: 1px solid rgba(255,255,255,0.12); }
        .toast-body-text { color: #fff; font-size: 0.82rem; line-height: 1.35; white-space: normal; word-break: break-word; }

        .lc-topbar { height: 48px; flex-shrink: 0; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0 12px; }
        .lc-back { justify-self: start; display: inline-flex; align-items: center; gap: 4px; background: none; border: none; color: #c7c9d1; font-size: 0.86rem; font-weight: 600; padding: 6px 10px; border-radius: 6px; cursor: pointer; }
        .lc-back:hover { background: #262626; color: #fff; }
        .lc-actions { display: flex; gap: 4px; }
        .lc-btn { display: inline-flex; align-items: center; gap: 7px; border: none; height: 32px; padding: 0 16px; font-size: 0.86rem; font-weight: 600; cursor: pointer; transition: background .15s, opacity .15s; }
        .lc-btn-run { background: #2a2a2a; color: #e6e6e6; border-radius: 8px 0 0 8px; }
        .lc-btn-run:hover:not(:disabled) { background: #363636; }
        .lc-btn-submit { background: #2a2a2a; color: #2cbb5d; border-radius: 0 8px 8px 0; }
        .lc-btn-submit:hover:not(:disabled) { background: #363636; }
        .lc-btn:disabled { opacity: .55; cursor: not-allowed; }
        .lc-btn .spinner-border { width: 13px; height: 13px; border-width: 2px; }
        .lc-top-right { justify-self: end; display: flex; align-items: center; gap: 8px; }
        .lc-print { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border-radius: 8px; border: 1px solid #3a3a3a; background: #262626; color: #fdba74; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
        .lc-print:hover { background: #303030; border-color: #f97316; }
        .lc-close { justify-self: end; background: none; border: none; color: #9ca3af; width: 32px; height: 32px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
        .lc-close:hover { background: #262626; color: #fff; }

        /* the site-wide reboot pads every <section> (incl. Monaco's wrapper) — not inside the workspace */
        .lc-shell section { padding: 0 !important; margin: 0; }
        .lc-workspace { flex: 1; min-height: 0; display: flex; padding: 0 8px 8px; }
        .lc-panel { background: #1e1e1e; border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; min-width: 0; min-height: 0; border: 1px solid #2a2a2a; }
        .lc-left { flex-grow: 0; flex-shrink: 0; }
        .lc-right { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .lc-editor, .lc-console { flex-grow: 0; flex-shrink: 0; }
        .lc-gutter-x { width: 8px; flex-shrink: 0; cursor: col-resize; position: relative; }
        .lc-gutter-y { height: 8px; flex-shrink: 0; cursor: row-resize; position: relative; }
        .lc-gutter-x::after, .lc-gutter-y::after { content: ''; position: absolute; border-radius: 2px; background: transparent; transition: background .15s; }
        .lc-gutter-x::after { left: 3px; top: 0; bottom: 0; width: 2px; }
        .lc-gutter-y::after { top: 3px; left: 0; right: 0; height: 2px; }
        .lc-gutter-x:hover::after, .lc-gutter-y:hover::after { background: #ff7a1a; }

        .lc-tabs { height: 38px; flex-shrink: 0; display: flex; align-items: center; gap: 2px; padding: 0 8px; background: #262626; border-bottom: 1px solid #2f2f2f; }
        .lc-tab { display: inline-flex; align-items: center; gap: 6px; background: none; border: none; color: #9ca3af; font-size: 0.82rem; font-weight: 600; padding: 5px 10px; border-radius: 6px; cursor: pointer; }
        .lc-tab:hover { color: #e5e7eb; background: #303030; }
        .lc-tab.is-active { color: #fff; }
        .lc-tab svg { color: #3b82f6; }
        .lc-tab .lc-ic-green { color: #2cbb5d; }
        .lc-tab-spacer { flex: 1; }
        .lc-review { display: inline-flex; align-items: center; gap: 5px; margin-left: 6px; font-size: 0.72rem; font-weight: 600; color: #f5b31c; background: rgba(245,179,28,0.12); border-radius: 999px; padding: 2px 10px; }
        .lc-review.ok { color: #2cbb5d; background: rgba(44,187,93,0.12); }
        .lc-lock { display: inline-flex; align-items: center; gap: 5px; font-size: 0.72rem; color: #8a8a8a; }

        .lc-scroll { flex: 1; min-height: 0; overflow-y: auto; }
        .lc-scroll::-webkit-scrollbar { width: 8px; }
        .lc-scroll::-webkit-scrollbar-thumb { background: #3a3a3a; border-radius: 4px; }
        .lc-problem { padding: 18px 20px 28px; }
        .lc-title { font-size: 1.45rem; font-weight: 700; color: #fff; margin: 0 0 12px; line-height: 1.3; }
        .lc-meta { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
        .lc-diff, .lc-chip { display: inline-flex; align-items: center; gap: 5px; font-size: 0.75rem; font-weight: 600; padding: 3px 11px; border-radius: 999px; }
        .lc-chip { background: #2f2f2f; color: #c7c9d1; }
        .lc-chip-done { color: #2cbb5d; }
        .lc-chip-lab { color: #fdba74; background: rgba(249,115,22,0.14); }
        .lc-desc { color: #e5e7eb; font-size: 0.95rem; line-height: 1.7; white-space: pre-wrap; margin: 0 0 20px; }
        .lc-example { margin-bottom: 16px; }
        .lc-example-title { font-weight: 700; color: #fff; font-size: 0.92rem; margin-bottom: 8px; }
        .lc-example-body { margin: 0; border-left: 2px solid #3d3d3d; padding: 4px 0 4px 14px; color: #c7c9d1; font-family: 'JetBrains Mono',Consolas,monospace; font-size: 0.85rem; line-height: 1.75; white-space: pre-wrap; background: none; }
        .lc-example-body b { color: #fff; font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; font-weight: 600; }
        .lc-constraints { margin: 0; padding-left: 20px; color: #c7c9d1; font-size: 0.88rem; line-height: 1.9; }
        .lc-constraints code, .lc-desc code { background: #2f2f2f; color: #e5e7eb; border: 1px solid #3a3a3a; border-radius: 5px; padding: 1px 6px; font-size: 0.8rem; }
        .lc-hint { margin-top: 22px; display: flex; gap: 8px; align-items: flex-start; font-size: 0.82rem; color: #a3a3a3; background: #262626; border-radius: 8px; padding: 10px 12px; }
        .lc-hint svg { color: #f5b31c; flex-shrink: 0; margin-top: 2px; }

        .lc-editor-bar { height: 36px; flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; padding: 0 8px; border-bottom: 1px solid #2a2a2a; }
        .lc-lang { background: transparent; color: #d1d5db; border: none; font-size: 0.82rem; font-weight: 600; padding: 4px 6px; border-radius: 6px; cursor: pointer; outline: none; }
        .lc-lang:hover { background: #2f2f2f; }
        .lc-lang option { background: #262626; color: #e5e7eb; }
        .lc-icon-btn { background: none; border: none; color: #9ca3af; width: 28px; height: 28px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
        .lc-icon-btn:hover { background: #2f2f2f; color: #fff; }
        .lc-editor-body { flex: 1; min-height: 0; }

        .lc-console-body { padding: 14px 18px 18px; }
        .lc-empty { height: 100%; min-height: 80px; display: flex; align-items: center; justify-content: center; gap: 10px; color: #8a8a8a; font-size: 0.88rem; }
        .lc-verdict { display: flex; align-items: baseline; gap: 12px; margin-bottom: 12px; }
        .lc-verdict span { font-size: 1.25rem; font-weight: 700; }
        .lc-verdict small { color: #8a8a8a; font-size: 0.8rem; }
        .lc-ok { color: #2cbb5d; }
        .lc-bad { color: #ef4743; }
        .lc-note { font-size: 0.82rem; color: #c7c9d1; background: #262626; border-radius: 8px; padding: 8px 12px; margin-bottom: 12px; }
        .lc-cases { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
        .lc-case { display: inline-flex; align-items: center; gap: 6px; background: none; border: none; color: #9ca3af; font-size: 0.82rem; font-weight: 600; padding: 5px 14px; border-radius: 8px; cursor: pointer; }
        .lc-case:hover { background: #262626; color: #e5e7eb; }
        .lc-case.is-active { background: #2f2f2f; color: #fff; }
        .lc-dot { width: 6px; height: 6px; border-radius: 50%; }
        .lc-dot.ok { background: #2cbb5d; }
        .lc-dot.bad { background: #ef4743; }
        .lc-field-label { font-size: 0.75rem; font-weight: 600; color: #8a8a8a; margin: 0 0 6px; }
        .lc-field { margin: 0 0 14px; background: #2a2a2a; color: #eff1f6; border-radius: 8px; padding: 10px 14px; font-family: 'JetBrains Mono',Consolas,monospace; font-size: 0.85rem; white-space: pre-wrap; word-break: break-word; }
        .lc-field.is-bad { color: #ef4743; }
        .lc-field.is-error { color: #fca5a5; background: rgba(239,71,67,0.1); }

        @media (max-width: 900px) {
          .lc-workspace { flex-direction: column; overflow-y: auto; }
          .lc-left { flex-basis: auto !important; max-height: 45vh; }
          .lc-gutter-x { display: none; }
          .lc-right { min-height: 620px; margin-top: 8px; }
        }
      `}</style>
    </div>
  )
}

export default StudentCollegeLabsPage
