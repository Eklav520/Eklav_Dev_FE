import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  FaCheckCircle,
  FaClipboardList,
  FaCloudUploadAlt,
  FaDownload,
  FaExclamationTriangle,
  FaEye,
  FaFileExcel,
  FaFlask,
  FaHourglassHalf,
  FaInfoCircle,
  FaPercentage,
  FaPrint,
  FaSpinner,
  FaStamp,
  FaUndoAlt,
  FaSyncAlt,
  FaTimes,
  FaTrash,
  FaTrophy,
  FaUserGraduate,
  FaUsers,
} from 'react-icons/fa'
import * as XLSX from 'xlsx'
import { useAuthContext } from '@/context/useAuthContext'
import { openLabRecord } from '@/app/student/college-labs/components/labRecord'
import { FaProjectDiagram } from 'react-icons/fa'
import MiniProjectsAdmin from './MiniProjectsAdmin'
import {
  AdminPage, PageHeader, StatCards, Tabs, SearchInput, AdminSelect, TableFooter, EmptyState, ProgressBar,
  toOptions, initialsOf, type SelectOption,
} from '@/components/admin-ui'

/* ── Types ── */
type LabTestCase = { input: string; expectedOutput: string }
type LabProgram = {
  id: string
  title: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  description: string
  testCases: LabTestCase[]
  labName?: string
  branch: string
  year: string
}

type ProgEntry = {
  labId: string
  title: string
  difficulty: string
  labName?: string
  completed: boolean
  language: string | null
  submittedAt: string | null
}
type StudentProgress = {
  studentId: string
  name: string
  email: string
  completed: number
  total: number
  percentage: number
  programs: ProgEntry[]
  rollNumber?: string
  branch?: string
  year?: string
  labs: LabProgress[]
  approvedLabs: number
}
type LabApproval = { approvedAt: string; approvedByName: string; remarks: string; completedAtApproval?: number; totalAtApproval?: number }
type LabProgress = { labName: string; total: number; completed: number; percentage: number; approval: LabApproval | null }
type ProgressData = {
  totalPrograms: number
  totalStudents: number
  students: StudentProgress[]
}

type Tab = 'upload' | 'progress' | 'projects'
type StatusFilter = 'all' | 'complete' | 'inprogress' | 'notstarted'

const BRANCHES = ['CSE', 'ECE', 'EEE', 'IT', 'Mechanical', 'Civil', 'Chemical', 'Aerospace', 'Biomedical']
// branch + year in the file decide which students get each program (no batch picker on the page)
const REQUIRED_COLUMNS = ['lab', 'title', 'difficulty', 'description', 'branch', 'year', 'testcase1input', 'testcase1output']
// other header spellings accepted for the same column (spaces / _ / - and case are ignored)
const COLUMN_ALIASES: Record<string, string[]> = {
  lab: ['lab', 'labname', 'labsubject', 'subject'],
  branch: ['branch', 'department', 'dept'],
  year: ['year', 'joiningyear', 'batch', 'batchyear'],
}
const normKey = (k: string) => String(k || '').toLowerCase().replace(/[\s_-]+/g, '')
const normalizeBranch = (v: string) => BRANCHES.find(b => b.toLowerCase() === v.trim().toLowerCase()) || v.trim()
const normalizeLabName = (v: string) => String(v || '').replace(/\s+/g, ' ').trim()
const labLabel = (v?: string) => v || 'General Lab' // programs uploaded before lab names existed
const normalizeYear = (v: string) => (String(v || '').match(/(?:19|20)\d{2}/) || [''])[0]
const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced']
const DIFF_BADGE: Record<string, string> = { Beginner: 'aui-badge-green', Intermediate: 'aui-badge-amber', Advanced: 'aui-badge-red' }
const PAGE_SIZES = [10, 25, 50]

const fmt = (dateStr: string | null) => {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const statusOf = (pct: number): StatusFilter => (pct >= 100 ? 'complete' : pct > 0 ? 'inprogress' : 'notstarted')
const completionBadge = (pct: number) => (pct >= 100 ? 'aui-badge-green' : pct > 0 ? 'aui-badge-amber' : 'aui-badge-muted')

const DifficultyBadge = ({ value }: { value: string }) => (
  <span className={`aui-badge ${DIFF_BADGE[value] || 'aui-badge-muted'}`}>{value || '—'}</span>
)

/* ── Component ── */
const CollegeLabsUpload = () => {
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL

  const [activeTab, setActiveTab] = useState<Tab>('upload')
  const [projectCount, setProjectCount] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  /* saved programs */
  const [programs, setPrograms] = useState<LabProgram[]>([])
  const [programsLoading, setProgramsLoading] = useState(true)
  const [programSearch, setProgramSearch] = useState('')
  const [diffFilter, setDiffFilter] = useState('')
  const [labFilter, setLabFilter] = useState('')
  const [branchFilter, setBranchFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [programPage, setProgramPage] = useState(1)
  const [programPageSize, setProgramPageSize] = useState(10)
  const [programToDelete, setProgramToDelete] = useState<LabProgram | null>(null)
  // Bulk delete: every program currently shown by the filters (all of them when no filter is set)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [bulkConfirmText, setBulkConfirmText] = useState('')
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  /* upload — file is validated locally first, then sent to S3 and processed */
  const currentYear = new Date().getFullYear()
  const [skippedRows, setSkippedRows] = useState<string[]>([])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<LabProgram[]>([])
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  /* student progress */
  const [progressData, setProgressData] = useState<ProgressData | null>(null)
  const [progressLoading, setProgressLoading] = useState(false)
  const [progressError, setProgressError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [studentPage, setStudentPage] = useState(1)
  const [studentPageSize, setStudentPageSize] = useState(10)

  /* student detail modal */
  const [modalStudent, setModalStudent] = useState<StudentProgress | null>(null)
  const [modalFilter, setModalFilter] = useState<'all' | 'done' | 'todo'>('all')
  // Student modal: which lab is open, and the faculty approval for it
  const [modalLab, setModalLab] = useState('')
  const [approveRemarks, setApproveRemarks] = useState('')
  const [approving, setApproving] = useState(false)
  const [approveError, setApproveError] = useState('')

  /* ── Upload helpers ── */
  const normalizeDifficulty = (value: string): LabProgram['difficulty'] => {
    const n = String(value || '').trim().toLowerCase()
    if (n === 'advanced') return 'Advanced'
    if (n === 'intermediate') return 'Intermediate'
    return 'Beginner'
  }

  const validateColumns = (row: Record<string, any>) => {
    const keys = Object.keys(row || {}).map(normKey)
    return REQUIRED_COLUMNS.filter(col => !(COLUMN_ALIASES[col] || [col]).some(a => keys.includes(normKey(a))))
  }

  const getCellValue = (row: Record<string, any>, key: string) => {
    const wanted = (COLUMN_ALIASES[key] || [key]).map(normKey)
    const matched = Object.keys(row).find(k => wanted.includes(normKey(k)))
    return matched ? String(row[matched] ?? '').trim() : ''
  }

  const fetchPrograms = async () => {
    if (!token) return
    const res = await fetch(`${baseURL}/api/institute/college-labs`, { headers: { Authorization: `Bearer ${token}` } })
    const data = await res.json()
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to fetch labs')
    setPrograms(Array.isArray(data.data) ? data.data.map((p: any) => ({ ...p, id: p._id || p.id, testCases: p.testCases || [] })) : [])
  }

  const resetFile = () => {
    setSelectedFile(null); setPreview([]); setSkippedRows([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleBulkFile = async (file: File) => {
    try {
      setError(''); setMessage('')
      const arrayBuffer = await file.arrayBuffer()
      const workbook = XLSX.read(arrayBuffer, { type: 'array' })
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
      const rows: Record<string, any>[] = XLSX.utils.sheet_to_json(firstSheet, { defval: '', raw: false })
      if (!rows.length) { resetFile(); setError('File is empty.'); return }
      const missingColumns = validateColumns(rows[0])
      if (missingColumns.length) { resetFile(); setError(`Missing required columns: ${missingColumns.join(', ')}`); return }

      const skipped: string[] = []
      const mapped: LabProgram[] = rows.map((row, index) => {
        const rowNo = index + 2 // row 1 is the header
        const title = getCellValue(row, 'title')
        const difficulty = normalizeDifficulty(getCellValue(row, 'difficulty'))
        const description = getCellValue(row, 'description')
        const testCases: LabTestCase[] = []
        for (let i = 1; i <= 5; i++) {
          const input = getCellValue(row, `testcase${i}input`)
          const expectedOutput = getCellValue(row, `testcase${i}output`)
          if (input && expectedOutput) testCases.push({ input, expectedOutput })
        }
        if (!title) return null
        const labName = normalizeLabName(getCellValue(row, 'lab'))
        const branch = normalizeBranch(getCellValue(row, 'branch'))
        const rawYear = getCellValue(row, 'year')
        const year = normalizeYear(rawYear)
        if (!labName) { skipped.push(`Row ${rowNo} (${title}): lab name is empty`); return null }
        if (!branch) { skipped.push(`Row ${rowNo} (${title}): branch is empty`); return null }
        if (!year) { skipped.push(`Row ${rowNo} (${title}): ${rawYear ? `"${rawYear}" is not a joining year` : 'year is empty'}`); return null }
        if (!testCases.length) { skipped.push(`Row ${rowNo} (${title}): needs at least one test case`); return null }
        return { id: `${Date.now()}-${index}`, title, difficulty, description, testCases, labName, branch, year }
      }).filter(Boolean) as LabProgram[]

      if (!mapped.length) {
        resetFile()
        setError(`No programs can be uploaded. ${skipped.slice(0, 3).join(' · ')}${skipped.length > 3 ? ` · and ${skipped.length - 3} more` : ''}`)
        return
      }
      setPreview(mapped); setSkippedRows(skipped); setSelectedFile(file)
    } catch {
      resetFile()
      setError('Failed to parse file. Please upload a valid Excel/CSV file.')
    }
  }

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (file) handleBulkFile(file)
  }

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files?.[0]; if (file) handleBulkFile(file)
  }

  // Confirmed from the in-app dialog (replaces the browser confirm box)
  const removeProgram = async () => {
    if (!programToDelete) return
    setDeleting(true)
    try {
      const res = await fetch(`${baseURL}/api/institute/college-labs/${programToDelete.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        setError(d.message || 'Failed to delete program')
        return
      }
      setPrograms(prev => prev.filter(p => p.id !== programToDelete.id))
      setMessage(`"${programToDelete.title}" deleted.`)
    } catch {
      setError('Failed to delete program')
    } finally {
      setDeleting(false); setProgramToDelete(null)
    }
  }

  const removeShownPrograms = async () => {
    const ids = filteredPrograms.map(p => p.id)
    if (!ids.length || !token) return
    setBulkDeleting(true); setError(''); setMessage('')
    try {
      const res = await fetch(`${baseURL}/api/institute/college-labs/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ids }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.success) { setError(d.message || 'Failed to delete programs'); return }
      const gone = new Set(ids)
      setPrograms(prev => prev.filter(p => !gone.has(p.id)))
      setMessage(`Deleted ${d.deletedPrograms} program${d.deletedPrograms === 1 ? '' : 's'} and ${d.deletedSubmissions} student submission${d.deletedSubmissions === 1 ? '' : 's'}.`)
      setBulkDeleteOpen(false)
    } catch {
      setError('Failed to delete programs')
    } finally {
      setBulkDeleting(false)
    }
  }

  const uploadBulkFile = async () => {
    if (!token) { setError('Login required.'); return }
    if (!selectedFile) { setError('Please choose a file first.'); return }
    try {
      setUploading(true); setError(''); setMessage('Generating secure upload URL...')
      const presignRes = await fetch(`${baseURL}/api/institute/college-labs/generate-presigned-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fileName: selectedFile.name, fileType: selectedFile.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      })
      const presignData = await presignRes.json()
      if (!presignRes.ok || !presignData.success) throw new Error(presignData.message || 'Failed to create upload URL')

      setMessage('Uploading file to S3...')
      const putRes = await fetch(presignData.uploadUrl, { method: 'PUT', headers: { 'Content-Type': selectedFile.type || 'application/octet-stream' }, body: selectedFile })
      if (!putRes.ok) throw new Error('Failed to upload file to S3')

      setMessage('Processing uploaded file...')
      const processRes = await fetch(`${baseURL}/api/institute/college-labs/process-upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fileUrl: presignData.fileUrl }), // branch / year are read from each row
      })
      const processData = await processRes.json()
      if (!processRes.ok || !processData.success) throw new Error(processData.message || 'Failed to process uploaded file')

      await fetchPrograms()
      const serverErrors: string[] = Array.isArray(processData.errors) ? processData.errors : []
      setMessage(`Upload complete: ${processData.stats?.validRows || 0} processed, ${processData.stats?.skippedRows || 0} skipped.`)
      if (serverErrors.length) setError(`Skipped: ${serverErrors.slice(0, 3).join(' · ')}${serverErrors.length > 3 ? ` · and ${serverErrors.length - 3} more` : ''}`)
      resetFile()
    } catch (err: any) {
      setMessage('')
      setError(err.message || 'Bulk upload failed')
    } finally { setUploading(false) }
  }

  const downloadTemplate = () => {
    const rows = [
      { lab: 'C Lab', title: 'Sum of Two Numbers', difficulty: 'Beginner', description: 'Read two integers and print their sum.', branch: 'CSE', year: currentYear - 2, testCase1Input: '10 20', testCase1Output: '30' },
      { lab: 'Data Structures Lab', title: 'Reverse a Linked List', difficulty: 'Intermediate', description: 'Read n numbers into a linked list, reverse it and print the list.', branch: 'CSE', year: currentYear - 2, testCase1Input: '3\n1 2 3', testCase1Output: '3 2 1' },
      { lab: 'Python Lab', title: 'Palindrome Number', difficulty: 'Beginner', description: 'Print YES if the number reads the same forward and backward; otherwise print NO.', branch: 'IT', year: currentYear - 1, testCase1Input: '1221', testCase1Output: 'YES' },
    ]
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Labs')
    const help = XLSX.utils.aoa_to_sheet([
      ['Column', 'What to enter'],
      ['lab', 'Name of the lab, e.g. C Lab, Data Structures Lab. Use the same spelling for every program of that lab. Each lab gets its own progress and record for the students.'],
      ['branch', `One of: ${BRANCHES.join(', ')}`],
      ['year', 'Joining year of the students, e.g. ' + (currentYear - 2)],
      ['difficulty', DIFFICULTIES.join(' / ')],
      ['testCase1Input … testCase5Output', 'At least one input / output pair per program'],
    ])
    XLSX.utils.book_append_sheet(wb, help, 'How to fill')
    XLSX.writeFile(wb, 'college_labs_template.xlsx')
  }

  /* ── Progress helpers ── */
  const fetchProgress = async () => {
    if (!token) return
    try {
      setProgressLoading(true); setProgressError('')
      const res = await fetch(`${baseURL}/api/institute/college-labs/student-progress`, { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load progress')
      setProgressData(data)
    } catch (err: any) {
      setProgressError(err.message || 'Failed to load student progress')
    } finally { setProgressLoading(false) }
  }

  /* ── Derived data ── */
  const programLabs = useMemo(() => [...new Set(programs.map(p => labLabel(p.labName)))].sort(), [programs])
  const programBranches = useMemo(() => [...new Set(programs.map(p => p.branch).filter(Boolean))].sort(), [programs])
  const programYears = useMemo(() => [...new Set(programs.map(p => p.year).filter(Boolean))].sort().reverse(), [programs])

  const filteredPrograms = useMemo(() => {
    const q = programSearch.trim().toLowerCase()
    return programs.filter(p =>
      (!q || p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)) &&
      (!diffFilter || p.difficulty === diffFilter) &&
      (!labFilter || labLabel(p.labName) === labFilter) &&
      (!branchFilter || p.branch === branchFilter) &&
      (!yearFilter || p.year === yearFilter))
  }, [programs, programSearch, diffFilter, labFilter, branchFilter, yearFilter])

  const students = progressData?.students ?? []

  const statusCounts = useMemo(() => {
    const counts = { all: students.length, complete: 0, inprogress: 0, notstarted: 0 }
    students.forEach(s => { counts[statusOf(s.percentage)] += 1 })
    return counts
  }, [students])

  const statusOptions: SelectOption[] = [
    { value: 'all', label: `All students (${statusCounts.all})` },
    { value: 'complete', label: `Completed (${statusCounts.complete})` },
    { value: 'inprogress', label: `In progress (${statusCounts.inprogress})` },
    { value: 'notstarted', label: `Not started (${statusCounts.notstarted})` },
  ]

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter(s =>
      (!q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)) &&
      (statusFilter === 'all' || statusOf(s.percentage) === statusFilter))
  }, [students, search, statusFilter])

  const avgCompletion = useMemo(() => {
    if (!students.length) return 0
    return Math.round(students.reduce((acc, s) => acc + s.percentage, 0) / students.length)
  }, [students])

  const pagedPrograms = filteredPrograms.slice((programPage - 1) * programPageSize, programPage * programPageSize)
  const pagedStudents = filteredStudents.slice((studentPage - 1) * studentPageSize, studentPage * studentPageSize)

  const modalLabPrograms = useMemo(
    () => (modalStudent ? modalStudent.programs.filter(p => (p.labName || '') === modalLab) : []),
    [modalStudent, modalLab])
  const modalPrograms = useMemo(() => {
    if (modalFilter === 'done') return modalLabPrograms.filter(p => p.completed)
    if (modalFilter === 'todo') return modalLabPrograms.filter(p => !p.completed)
    return modalLabPrograms
  }, [modalLabPrograms, modalFilter])

  const openStudent = (s: StudentProgress) => {
    setModalStudent(s); setModalFilter('all')
    setModalLab(s.labs?.[0]?.labName ?? ''); setApproveRemarks(''); setApproveError('')
  }

  // Approve (or revoke) the open student's lab — the teacher decides, even if programs are pending
  const saveApproval = async (approve: boolean) => {
    if (!modalStudent || !token) return
    setApproving(true); setApproveError('')
    try {
      const res = await fetch(`${baseURL}/api/institute/college-labs/approvals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ studentId: modalStudent.studentId, labName: modalLab, approve, remarks: approveRemarks }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.success) { setApproveError(d.message || 'Could not save the approval'); return }
      const update = (st: StudentProgress): StudentProgress => {
        if (st.studentId !== modalStudent.studentId) return st
        const labs = st.labs.map(l => (l.labName === modalLab ? { ...l, approval: d.approval } : l))
        return { ...st, labs, approvedLabs: labs.filter(l => l.approval).length }
      }
      setModalStudent(prev => (prev ? update(prev) : prev))
      setProgressData(prev => (prev ? { ...prev, students: prev.students.map(update) } : prev))
      setApproveRemarks('')
    } catch {
      setApproveError('Could not save the approval')
    } finally {
      setApproving(false)
    }
  }

  /* ── Effects ── */
  useEffect(() => {
    if (!token) return
    fetchPrograms().catch(err => setError(err.message || 'Failed to load labs')).finally(() => setProgramsLoading(false))
    fetchProgress() // header stats need it on either tab
  }, [token]) // eslint-disable-line

  useEffect(() => { setProgramPage(1) }, [programSearch, diffFilter, labFilter, branchFilter, yearFilter, programPageSize])
  useEffect(() => { setStudentPage(1) }, [search, statusFilter, studentPageSize])

  const programFiltersActive = !!(programSearch || diffFilter || labFilter || branchFilter || yearFilter)
  const clearProgramFilters = () => { setProgramSearch(''); setDiffFilter(''); setBranchFilter(''); setYearFilter('') }

  /* ── Render ── */
  return (
    <AdminPage className="cl-page">
      <PageHeader
        icon={FaFlask}
        title="College Labs"
        actions={
          <Tabs<Tab>
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { value: 'upload', label: 'Lab Programs', icon: FaCloudUploadAlt, count: programs.length },
              { value: 'progress', label: 'Student Progress', icon: FaUserGraduate, count: progressData?.totalStudents ?? '—' },
              { value: 'projects', label: 'Mini Projects', icon: FaProjectDiagram, count: projectCount ?? '—' },
            ]}
          />
        }
      />

      {error && (
        <div className="aui-alert"><FaExclamationTriangle /> <span>{error}</span>
          <button type="button" className="aui-alert-close" onClick={() => setError('')} aria-label="Dismiss"><FaTimes size={11} /></button>
        </div>
      )}
      {message && (
        <div className={`aui-alert ${uploading ? 'aui-alert-info' : 'aui-alert-success'}`}>
          {uploading ? <FaSpinner className="aui-spin" /> : <FaCheckCircle />} <span>{message}</span>
          {!uploading && <button type="button" className="aui-alert-close" onClick={() => setMessage('')} aria-label="Dismiss"><FaTimes size={11} /></button>}
        </div>
      )}

      {/* ── MINI PROJECTS TAB ── */}
      {activeTab === 'projects' && <MiniProjectsAdmin onCount={setProjectCount} />}

      {/* ── LAB PROGRAMS TAB ── */}
      {activeTab === 'upload' && (
        <>
          <div className="aui-card">
            <div className="aui-toolbar">
              <div className="aui-toolbar-title">
                <h3>Bulk Upload</h3>
                <p>Add lab programs from an Excel or CSV file</p>
              </div>
              <div className="cl-tool-stats">
              <StatCards
                inline
                items={[
                  { label: 'Lab Programs', value: programsLoading ? '—' : programs.length, icon: FaClipboardList, tone: 'orange' },
                  { label: 'Students', value: progressData ? progressData.totalStudents : '—', icon: FaUsers, tone: 'blue' },
                  { label: 'Avg Completion', value: progressData ? `${avgCompletion}%` : '—', icon: FaPercentage, tone: 'green' },
                  { label: 'Fully Completed', value: progressData ? statusCounts.complete : '—', icon: FaTrophy, tone: 'purple' },
                ]}
              />
              </div>
              <div className="aui-toolbar-filters">
                <button type="button" className="aui-btn" onClick={downloadTemplate}><FaDownload size={11} /> Download Template</button>
              </div>
            </div>

            <div className="cl-upload">
              {/* The file: branch + year come from its own columns */}
              <div className="cl-step">
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={onFileChange} className="d-none" />
                {selectedFile ? (
                  <div className="cl-file">
                    <span className="cl-file-icon"><FaFileExcel /></span>
                    <div className="aui-stack">
                      <strong>{selectedFile.name}</strong>
                      <small>{(selectedFile.size / 1024).toFixed(1)} KB · {preview.length} program{preview.length === 1 ? '' : 's'} found</small>
                    </div>
                    <span className="aui-badge aui-badge-green aui-badge-dot">Validated</span>
                    <button type="button" className="aui-icon-btn" onClick={resetFile} disabled={uploading} aria-label="Remove file"><FaTimes size={11} /></button>
                  </div>
                ) : (
                  <div
                    className={`cl-drop${dragging ? ' is-dragging' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click() } }}
                    onDragOver={e => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                  >
                    <span className="cl-drop-icon"><FaCloudUploadAlt /></span>
                    <strong>Drop your file here, or <u>browse</u></strong>
                    <small>.xlsx, .xls or .csv</small>
                  </div>
                )}
                <div className="cl-columns">
                  <span>Required columns</span>
                  {REQUIRED_COLUMNS.map(col => <code key={col} className={col === 'lab' || col === 'branch' || col === 'year' ? 'is-key' : undefined}>{col}</code>)}
                  <span className="cl-columns-opt">Up to 5 test cases: testcase2input … testcase5output</span>
                </div>
                <p className="aui-hint cl-tag-hint">
                  <FaInfoCircle /> <span>Each program goes into its <b>lab</b> (e.g. C Lab, Data Structures Lab) for the students of the <b>branch</b> and joining <b>year</b> in its row. One batch can have several labs, and one file can cover several labs and batches.</span>
                </p>
              </div>
            </div>

            {preview.length > 0 && (
              <>
                <div className="cl-preview-head">
                  <span>Preview</span>
                  <small>{preview.length} program{preview.length === 1 ? '' : 's'} ready to upload</small>
                </div>
                {skippedRows.length > 0 && (
                  <div className="cl-skipped">
                    <strong>{skippedRows.length} row{skippedRows.length === 1 ? '' : 's'} will be skipped:</strong>
                    <ul>{skippedRows.slice(0, 6).map(r => <li key={r}>{r}</li>)}</ul>
                    {skippedRows.length > 6 && <small>…and {skippedRows.length - 6} more. Fix them in the file and choose it again.</small>}
                  </div>
                )}
                <div className="aui-table-scroll cl-preview-scroll">
                  <table className="aui-table">
                    <thead>
                      <tr>
                        <th style={{ width: 48 }}>#</th>
                        <th>Program</th>
                        <th style={{ width: 210 }}>Lab · Batch</th>
                        <th style={{ width: 130 }}>Difficulty</th>
                        <th style={{ width: 120 }}>Test Cases</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.map((p, i) => (
                        <tr key={p.id}>
                          <td className="aui-num">{i + 1}</td>
                          <td>
                            <div className="aui-stack cl-program">
                              <strong>{p.title}</strong>
                              {p.description && <small title={p.description}>{p.description}</small>}
                            </div>
                          </td>
                          <td>
                            <div className="cl-assign">
                              <span className="cl-lab-name">{labLabel(p.labName)}</span>
                              <span><span className="aui-badge aui-badge-blue">{p.branch}</span>{' '}<span className="aui-badge aui-badge-muted">{p.year}</span></span>
                            </div>
                          </td>
                          <td><DifficultyBadge value={p.difficulty} /></td>
                          <td><span className="aui-badge aui-badge-purple">{p.testCases.length} case{p.testCases.length === 1 ? '' : 's'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="cl-upload-foot">
              <span className="aui-hint">
                {selectedFile
                  ? <>Programs go into <b>{new Set(preview.map(p => `${p.labName}|${p.branch}|${p.year}`)).size}</b> lab{new Set(preview.map(p => `${p.labName}|${p.branch}|${p.year}`)).size === 1 ? '' : 's'} across <b>{new Set(preview.map(p => `${p.branch} · ${p.year}`)).size}</b> batch{new Set(preview.map(p => `${p.branch} · ${p.year}`)).size === 1 ? '' : 'es'}</>
                  : 'Choose a file to preview the programs before uploading'}
              </span>
              <div className="cl-upload-actions">
                <button type="button" className="aui-btn" onClick={resetFile} disabled={!selectedFile || uploading}>Clear</button>
                <button type="button" className="aui-btn aui-btn-primary" onClick={uploadBulkFile} disabled={!selectedFile || uploading}>
                  {uploading ? <><FaSpinner className="aui-spin cl-spin-light" /> Uploading…</> : <><FaCloudUploadAlt /> Upload {preview.length || ''} Program{preview.length === 1 ? '' : 's'}</>}
                </button>
              </div>
            </div>
          </div>

          <div className="aui-card">
            <div className="aui-toolbar">
              <div className="aui-toolbar-title">
                <h3>Lab Programs</h3>
                <p>{programFiltersActive ? `${filteredPrograms.length} of ${programs.length} programs` : `${programs.length} program${programs.length === 1 ? '' : 's'} uploaded`}</p>
              </div>
              <div className="aui-toolbar-filters">
                <SearchInput value={programSearch} onChange={setProgramSearch} placeholder="Search programs…" />
                <AdminSelect label="Lab" value={labFilter} options={toOptions('All labs', programLabs)} onChange={setLabFilter} />
                <AdminSelect label="Difficulty" value={diffFilter} options={toOptions('All levels', DIFFICULTIES)} onChange={setDiffFilter} />
                <AdminSelect label="Branch" value={branchFilter} options={toOptions('All branches', programBranches)} onChange={setBranchFilter} />
                <AdminSelect label="Year" value={yearFilter} options={toOptions('All years', programYears)} onChange={setYearFilter} />
                {filteredPrograms.length > 0 && (
                  <button type="button" className="aui-btn cl-bulk-del" onClick={() => { setBulkConfirmText(''); setBulkDeleteOpen(true) }}
                    title={programFiltersActive ? 'Delete the programs shown by these filters' : 'Delete all lab programs'}>
                    <FaTrash size={11} /> {programFiltersActive ? `Delete ${filteredPrograms.length} shown` : 'Delete all'}
                  </button>
                )}
              </div>
            </div>

            {programsLoading ? (
              <div className="aui-empty"><FaSpinner className="aui-spin" size={22} /> Loading lab programs…</div>
            ) : filteredPrograms.length === 0 ? (
              programs.length === 0
                ? <EmptyState icon={FaClipboardList} title="No lab programs yet" text="Upload an Excel or CSV file above to add programs for a branch and batch." />
                : <EmptyState icon={FaClipboardList} title="No programs match" text="Try a different search or filter." action={<button type="button" className="aui-btn aui-btn-sm" onClick={clearProgramFilters}>Clear filters</button>} />
            ) : (
              <>
                <div className="aui-table-scroll">
                  <table className="aui-table">
                    <thead>
                      <tr>
                        <th style={{ width: 48 }}>#</th>
                        <th>Program</th>
                        <th style={{ width: 180 }}>Lab</th>
                        <th style={{ width: 130 }}>Difficulty</th>
                        <th style={{ width: 170 }}>Batch</th>
                        <th style={{ width: 120 }}>Test Cases</th>
                        <th style={{ width: 80 }} className="text-end">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedPrograms.map((p, i) => (
                        <tr key={p.id}>
                          <td className="aui-num">{(programPage - 1) * programPageSize + i + 1}</td>
                          <td>
                            <div className="aui-stack cl-program">
                              <strong>{p.title}</strong>
                              {p.description && <small title={p.description}>{p.description}</small>}
                            </div>
                          </td>
                          <td><span className={`cl-lab-name ${p.labName ? '' : 'is-legacy'}`}>{labLabel(p.labName)}</span></td>
                          <td><DifficultyBadge value={p.difficulty} /></td>
                          <td>
                            <div className="cl-batch">
                              <span className="aui-badge aui-badge-blue">{p.branch || '—'}</span>
                              <span className="aui-badge aui-badge-muted">{p.year || '—'}</span>
                            </div>
                          </td>
                          <td><span className="aui-badge aui-badge-purple">{p.testCases.length} case{p.testCases.length === 1 ? '' : 's'}</span></td>
                          <td className="text-end">
                            <button type="button" className="aui-icon-btn cl-delete" onClick={() => setProgramToDelete(p)} title="Delete program" aria-label={`Delete ${p.title}`}><FaTrash size={11} /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TableFooter
                  page={programPage}
                  pageSize={programPageSize}
                  total={filteredPrograms.length}
                  onPageChange={setProgramPage}
                  pageSizeOptions={PAGE_SIZES}
                  onPageSizeChange={setProgramPageSize}
                  noun="programs"
                />
              </>
            )}
          </div>
        </>
      )}

      {/* ── STUDENT PROGRESS TAB ── */}
      {activeTab === 'progress' && (
        <div className="aui-card">
          <div className="aui-toolbar">
            <div className="aui-toolbar-title">
              <h3>Student Progress</h3>
              <p>Programs completed by each student</p>
            </div>
            <div className="aui-toolbar-filters">
              <SearchInput value={search} onChange={setSearch} placeholder="Search name or email…" />
              <AdminSelect label="Status" value={statusFilter} options={statusOptions} onChange={v => setStatusFilter(v as StatusFilter)} />
              <button type="button" className="aui-btn" onClick={fetchProgress} disabled={progressLoading}>
                <FaSyncAlt size={11} className={progressLoading ? 'aui-spin' : ''} /> Refresh
              </button>
            </div>
          </div>

          {progressError && <div className="aui-alert cl-card-alert"><FaExclamationTriangle /> <span>{progressError}</span></div>}

          {progressLoading && !progressData ? (
            <div className="aui-empty"><FaSpinner className="aui-spin" size={22} /> Loading student progress…</div>
          ) : !progressData ? (
            <EmptyState icon={FaUserGraduate} title="Progress not loaded" text="Click Refresh to load student progress." />
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              icon={FaUserGraduate}
              title={students.length ? 'No students match' : 'No students yet'}
              text={students.length ? 'Try a different search or status.' : 'Students appear here once lab programs are assigned to their batch.'}
            />
          ) : (
            <>
              <div className="aui-table-scroll">
                <table className="aui-table">
                  <thead>
                    <tr>
                      <th style={{ width: 48 }}>#</th>
                      <th>Student</th>
                      <th style={{ width: 240 }}>Progress</th>
                      <th style={{ width: 170 }}>Programs</th>
                      <th style={{ width: 150 }}>Lab Approval</th>
                      <th style={{ width: 110 }}>Completion</th>
                      <th style={{ width: 100 }} className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedStudents.map((s, i) => (
                      <tr key={s.studentId}>
                        <td className="aui-num">{(studentPage - 1) * studentPageSize + i + 1}</td>
                        <td>
                          <div className="aui-person">
                            <span className="aui-avatar">{initialsOf(s.name)}</span>
                            <div className="aui-stack">
                              <strong>{s.name}</strong>
                              <small>{s.email}</small>
                            </div>
                          </div>
                        </td>
                        <td><ProgressBar value={s.percentage} label={`${s.completed}/${s.total}`} /></td>
                        <td>
                          <span className="cl-split">
                            <b className="is-done">{s.completed}</b> done <i>·</i> <b className="is-left">{s.total - s.completed}</b> left
                          </span>
                        </td>
                        <td>
                          {s.labs?.length
                            ? <span className={`aui-badge ${s.approvedLabs === s.labs.length ? 'aui-badge-green' : s.approvedLabs ? 'aui-badge-amber' : 'aui-badge-muted'}`} title={s.labs.map(l => `${labLabel(l.labName)}: ${l.approval ? 'approved' : 'not approved'}`).join('\n')}>
                                <FaStamp size={10} /> {s.approvedLabs}/{s.labs.length} lab{s.labs.length === 1 ? '' : 's'}
                              </span>
                            : <span className="aui-num">—</span>}
                        </td>
                        <td><span className={`aui-badge ${completionBadge(s.percentage)}`}>{s.percentage}%</span></td>
                        <td className="text-end">
                          <button type="button" className="aui-btn aui-btn-sm aui-btn-soft" onClick={() => openStudent(s)}>
                            <FaEye size={11} /> View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <TableFooter
                page={studentPage}
                pageSize={studentPageSize}
                total={filteredStudents.length}
                onPageChange={setStudentPage}
                pageSizeOptions={PAGE_SIZES}
                onPageSizeChange={setStudentPageSize}
                noun="students"
              />
            </>
          )}
        </div>
      )}

      {/* ── STUDENT DETAIL MODAL ── */}
      <Modal show={!!modalStudent} onHide={() => setModalStudent(null)} fullscreen scrollable dialogClassName="cl-dialog" contentClassName="aui-modal" backdropClassName="aui-backdrop">
        {modalStudent && (() => {
          const ml = modalStudent.labs?.find(l => l.labName === modalLab) || null
          const doneCount = modalLabPrograms.filter(p => p.completed).length
          const todoCount = modalLabPrograms.length - doneCount
          const labPct = modalLabPrograms.length ? Math.round((doneCount / modalLabPrograms.length) * 100) : 0
          return (
            <div className="aui-page cl-modal">
              <div className="aui-modal-head">
                <span className="aui-avatar cl-modal-avatar">{initialsOf(modalStudent.name)}</span>
                <div>
                  <h3>{modalStudent.name}</h3>
                  <p>
                    {modalStudent.email}
                    {modalStudent.rollNumber ? <> · Roll No {modalStudent.rollNumber}</> : null}
                    {modalStudent.branch ? <> · {modalStudent.branch}{modalStudent.year ? ` ${modalStudent.year}` : ''}</> : null}
                  </p>
                </div>
                <button type="button" className="aui-icon-btn" onClick={() => setModalStudent(null)} aria-label="Close"><FaTimes size={12} /></button>
              </div>

              <div className="aui-modal-body">
                {!modalStudent.labs?.length ? (
                  <EmptyState icon={FaFlask} title="No labs assigned" text="No lab programs are uploaded for this student's branch and joining year yet." />
                ) : (
                <>
                {/* lab tabs + this lab's numbers, in one row */}
                <div className="cl-lab-row">
                  <div className="cl-lab-tabs" role="tablist" aria-label="Labs">
                    {modalStudent.labs.map(l => (
                      <button key={l.labName} type="button" role="tab" aria-selected={l.labName === modalLab}
                        className={`cl-lab-tab ${l.labName === modalLab ? 'is-active' : ''}`}
                        onClick={() => { setModalLab(l.labName); setModalFilter('all'); setApproveRemarks(''); setApproveError('') }}>
                        <FaFlask size={11} /> {labLabel(l.labName)}
                        <span className="cl-lab-tab-count">{l.completed}/{l.total}</span>
                        {l.approval && <FaStamp size={11} className="cl-lab-tab-ok" title="Approved" />}
                      </button>
                    ))}
                  </div>
                  <div className="cl-lab-stats">
                    <span className="cl-stat is-done"><FaCheckCircle size={11} /> <b>{doneCount}</b> done</span>
                    <span className="cl-stat is-left"><FaHourglassHalf size={11} /> <b>{todoCount}</b> pending</span>
                    <span className="cl-stat cl-stat-bar">
                      <span className="cl-mini-bar"><i style={{ width: `${labPct}%` }} /></span>
                      <b>{labPct}%</b>
                    </span>
                  </div>
                </div>

                {/* faculty approval of this lab — one slim bar */}
                <div className={`cl-approval ${ml?.approval ? 'is-approved' : ''}`}>
                  <span className="cl-approval-icon"><FaStamp /></span>
                  {ml?.approval ? (
                    <div className="cl-approval-text">
                      <strong>{labLabel(modalLab)} approved</strong>
                      <small>
                        by {ml.approval.approvedByName || 'Faculty'} on {fmt(ml.approval.approvedAt)}
                        {typeof ml.approval.completedAtApproval === 'number' ? ` · ${ml.approval.completedAtApproval}/${ml.approval.totalAtApproval} done at approval` : ''}
                        {ml.approval.remarks ? <em> · “{ml.approval.remarks}”</em> : null}
                      </small>
                    </div>
                  ) : (
                    <>
                      <div className="cl-approval-text">
                        <strong>Approve {labLabel(modalLab)}</strong>
                        <small>
                          {todoCount > 0
                            ? <><FaExclamationTriangle size={10} className="cl-warn" /> {todoCount} of {modalLabPrograms.length} pending — you can approve anyway</>
                            : <>All {modalLabPrograms.length} programs completed</>}
                        </small>
                      </div>
                      <input className="cl-approval-remarks" value={approveRemarks} maxLength={300} disabled={approving}
                        onChange={e => setApproveRemarks(e.target.value)} placeholder="Remarks (optional)" />
                    </>
                  )}
                  <div className="cl-approval-actions">
                    <button type="button" className="aui-btn aui-btn-sm" disabled={approving || doneCount === 0}
                      title={doneCount === 0 ? 'No programs completed yet' : 'Open this student\'s lab record'}
                      onClick={() => token && openLabRecord({ token, baseURL, lab: modalLab, studentId: modalStudent.studentId })}>
                      <FaPrint size={11} /> Lab Record
                    </button>
                    {ml?.approval ? (
                      <button type="button" className="aui-btn aui-btn-sm cl-revoke" disabled={approving} onClick={() => saveApproval(false)}>
                        {approving ? <FaSpinner className="aui-spin" size={11} /> : <FaUndoAlt size={11} />} Revoke
                      </button>
                    ) : (
                      <button type="button" className="aui-btn aui-btn-sm cl-approve" disabled={approving} onClick={() => saveApproval(true)}>
                        {approving ? <FaSpinner className="aui-spin" size={11} /> : <FaStamp size={11} />} Approve Lab
                      </button>
                    )}
                  </div>
                  {approveError && <div className="cl-approval-error">{approveError}</div>}
                </div>

                <div className="cl-modal-bar">
                  <span className="aui-section-label">Programs</span>
                  <Tabs
                    small
                    label="Program status"
                    value={modalFilter}
                    onChange={setModalFilter}
                    items={[
                      { value: 'all', label: 'All', count: modalLabPrograms.length },
                      { value: 'done', label: 'Completed', count: doneCount },
                      { value: 'todo', label: 'Pending', count: todoCount },
                    ]}
                  />
                </div>

                <div className="aui-card cl-modal-table">
                  {modalPrograms.length === 0 ? (
                    <EmptyState icon={FaClipboardList} title="Nothing here" text={modalFilter === 'done' ? 'No programs completed yet.' : 'No programs to show.'} />
                  ) : (
                    <div className="aui-table-scroll">
                      <table className="aui-table">
                        <thead>
                          <tr>
                            <th style={{ width: 44 }}>#</th>
                            <th>Program</th>
                            <th style={{ width: 120 }}>Difficulty</th>
                            <th style={{ width: 110 }}>Status</th>
                            <th style={{ width: 110 }}>Language</th>
                            <th style={{ width: 125 }}>Completed On</th>
                          </tr>
                        </thead>
                        <tbody>
                          {modalPrograms.map((prog, idx) => (
                            <tr key={prog.labId}>
                              <td className="aui-num">{idx + 1}</td>
                              <td className="cl-modal-title">{prog.title}</td>
                              <td><DifficultyBadge value={prog.difficulty} /></td>
                              <td>
                                {prog.completed
                                  ? <span className="aui-badge aui-badge-green aui-badge-dot">Done</span>
                                  : <span className="aui-badge aui-badge-red aui-badge-dot">Pending</span>}
                              </td>
                              <td>{prog.language ? <span className="aui-badge aui-badge-blue">{prog.language}</span> : <span className="aui-num">—</span>}</td>
                              <td className="aui-num">{fmt(prog.submittedAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                </>
                )}
              </div>
            </div>
          )
        })()}
      </Modal>

      {/* ── DELETE CONFIRM ── */}
      <Modal show={!!programToDelete} onHide={() => !deleting && setProgramToDelete(null)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-page">
          <div className="aui-modal-body cl-confirm">
            <span className="cl-confirm-icon"><FaTrash /></span>
            <h3>Delete this program?</h3>
            <p><b>{programToDelete?.title}</b> will be removed from {labLabel(programToDelete?.labName)} for {programToDelete?.branch} · {programToDelete?.year}. This can’t be undone.</p>
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={() => setProgramToDelete(null)} disabled={deleting}>Cancel</button>
            <button type="button" className="aui-btn aui-btn-danger" onClick={removeProgram} disabled={deleting}>
              {deleting ? <><FaSpinner className="aui-spin" /> Deleting…</> : <><FaTrash size={11} /> Delete Program</>}
            </button>
          </div>
        </div>
      </Modal>

      {/* ── BULK DELETE CONFIRM ── */}
      <Modal show={bulkDeleteOpen} onHide={() => !bulkDeleting && setBulkDeleteOpen(false)} centered contentClassName="aui-modal" backdropClassName="aui-backdrop">
        <div className="aui-page">
          <div className="aui-modal-body cl-confirm">
            <span className="cl-confirm-icon"><FaTrash /></span>
            <h3>Delete {filteredPrograms.length} program{filteredPrograms.length === 1 ? '' : 's'}?</h3>
            <p>
              {programFiltersActive
                ? <>All programs shown by the current filters{labFilter ? <> in <b>{labFilter}</b></> : null}{branchFilter ? <> · <b>{branchFilter}</b></> : null}{yearFilter ? <> · <b>{yearFilter}</b></> : null} will be removed</>
                : <>Every lab program of your institute will be removed</>}
              , together with the students&apos; submissions and progress for them. Students lose these programs from their College Labs page and lab records. This can&apos;t be undone.
            </p>
            <label className="cl-bulk-confirm">
              Type <b>DELETE</b> to confirm
              <input value={bulkConfirmText} onChange={e => setBulkConfirmText(e.target.value)} placeholder="DELETE" autoFocus disabled={bulkDeleting} />
            </label>
          </div>
          <div className="aui-modal-foot">
            <button type="button" className="aui-btn" onClick={() => setBulkDeleteOpen(false)} disabled={bulkDeleting}>Cancel</button>
            <button type="button" className="aui-btn aui-btn-danger" onClick={removeShownPrograms} disabled={bulkDeleting || bulkConfirmText.trim() !== 'DELETE'}>
              {bulkDeleting ? <><FaSpinner className="aui-spin" /> Deleting…</> : <><FaTrash size={11} /> Delete {filteredPrograms.length} Program{filteredPrograms.length === 1 ? '' : 's'}</>}
            </button>
          </div>
        </div>
      </Modal>

      <style>{`
        .cl-bulk-del { color: #f87171 !important; border-color: rgba(248,113,113,0.35) !important; white-space: nowrap; }
        .cl-bulk-del:hover { background: rgba(248,113,113,0.1) !important; border-color: #f87171 !important; }
        .cl-bulk-confirm { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; font-size: 0.8rem; color: #a8a29e; text-align: left; }
        .cl-bulk-confirm input { background: #111; border: 1px solid #3f3f46; border-radius: 8px; color: #fff; padding: 8px 10px; font-size: 0.85rem; letter-spacing: 1px; outline: none; }
        .cl-bulk-confirm input:focus { border-color: #f87171; }
        .cl-page .aui-alert { margin-top: 1.25rem; margin-bottom: 0; }

        /* Upload card */
        .cl-upload { display: block; padding: 1.1rem; }
        .cl-assign { display: flex; flex-direction: column; gap: 4px; }
        .cl-lab-name { display: inline-block; font-size: 0.78rem; font-weight: 700; color: #fdba74; background: rgba(249,115,22,0.12); border: 1px solid rgba(249,115,22,0.3); border-radius: 6px; padding: 2px 8px; white-space: nowrap; }
        .cl-lab-name.is-legacy { color: #9ca3af; background: rgba(156,163,175,0.1); border-color: rgba(156,163,175,0.25); font-weight: 600; }
        .cl-columns code.is-key { border-color: rgba(255,122,0,0.55); color: #ffb06a; }
        .cl-skipped { padding: 0.7rem 1.1rem; border-top: 1px solid #25282b; background: rgba(245,158,11,0.08); color: #fbbf24; font-size: 0.76rem; }
        .cl-skipped ul { margin: 4px 0 0; padding-left: 18px; color: #e5c07b; }
        .cl-skipped small { color: #a8a29e; }
        .cl-step-head { display: flex; align-items: center; gap: 8px; margin-bottom: 0.85rem; color: #fff; font-size: 0.85rem; font-weight: 700; }
        .cl-step-head span { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: rgba(255,122,0,0.15); color: #ff9a3c; font-size: 0.7rem; font-weight: 800; }
        .cl-step .aui-field { margin-bottom: 0.85rem; }
        .cl-tag-hint { display: flex; gap: 7px; align-items: flex-start; line-height: 1.45; }
        .cl-tag-hint svg { flex: 0 0 auto; margin-top: 2px; color: #ff9a3c; }
        .cl-tag-hint b { color: #e5e7eb; }

        .cl-drop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 150px; padding: 1.25rem; border: 1.5px dashed #3a3f45; border-radius: 12px; background: #111315; color: #9aa0a6; text-align: center; cursor: pointer; transition: border-color 0.15s, background 0.15s; }
        .cl-drop:hover, .cl-drop:focus-visible, .cl-drop.is-dragging { border-color: rgba(255,122,0,0.7); background: rgba(255,122,0,0.05); outline: none; }
        .cl-drop strong { color: #e5e7eb; font-size: 0.88rem; font-weight: 650; }
        .cl-drop strong u { color: #ff9a3c; text-decoration: none; }
        .cl-drop small { color: #6b7280; font-size: 0.74rem; }
        .cl-drop-icon { display: grid; place-items: center; width: 46px; height: 46px; margin-bottom: 4px; border: 1px solid rgba(255,122,0,0.25); border-radius: 13px; background: rgba(255,122,0,0.1); color: #ff7a00; font-size: 1.25rem; }

        .cl-file { display: flex; align-items: center; gap: 12px; min-height: 76px; padding: 0.85rem 1rem; border: 1px solid rgba(49,216,102,0.25); border-radius: 12px; background: rgba(49,216,102,0.05); }
        .cl-file .aui-stack { flex: 1; }
        .cl-file-icon { display: grid; place-items: center; width: 40px; height: 40px; flex: 0 0 40px; border-radius: 10px; background: rgba(49,216,102,0.13); color: #45dd75; font-size: 1.1rem; }

        .cl-columns { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 0.8rem; color: #6b7280; font-size: 0.72rem; }
        .cl-columns > span:first-child { margin-right: 2px; color: #9da2a8; font-weight: 650; }
        .cl-columns code { padding: 2px 7px; border: 1px solid #2c3034; border-radius: 6px; background: #17191c; color: #d1d5db; font-size: 0.7rem; }
        .cl-columns-opt { flex-basis: 100%; }

        .cl-preview-head { display: flex; align-items: baseline; gap: 10px; padding: 0.7rem 1.1rem; border-top: 1px solid #25282b; background: #111315; }
        .cl-preview-head span { color: #fff; font-size: 0.82rem; font-weight: 700; }
        .cl-preview-head small { color: #858a90; font-size: 0.74rem; }
        .cl-preview-scroll { max-height: 300px; overflow-y: auto; border-radius: 0; border-top: 1px solid #25282b; }
        .cl-preview-scroll thead th { position: sticky; top: 0; z-index: 1; background: #17191b; }

        .cl-upload-foot { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem; padding: 0.8rem 1.1rem; border-top: 1px solid #25282b; }
        .cl-upload-foot b { color: #e5e7eb; }
        .cl-upload-actions { display: flex; gap: 8px; }
        .cl-spin-light { color: #fff; }

        /* Tables */
        .cl-program { max-width: 520px; }
        .cl-program small { white-space: nowrap; }
        .cl-batch { display: flex; gap: 6px; }
        .cl-delete:hover { border-color: rgba(251,95,103,0.55) !important; color: #fb737a !important; }
        .cl-split { color: #858a90; font-size: 0.76rem; white-space: nowrap; }
        .cl-split b { font-weight: 700; }
        .cl-split .is-done { color: #45dd75; }
        .cl-split .is-left { color: #fb737a; }
        .cl-split i { margin: 0 3px; color: #3f444a; font-style: normal; }
        .cl-card-alert { margin: 0.8rem !important; }

        /* Student modal */
        /* student modal: full screen */
        .cl-dialog { width: 100vw; max-width: none; height: 100dvh; margin: 0; }
        .cl-dialog .aui-modal { border-radius: 0; border: none; height: 100dvh; }
        .cl-tool-stats { flex: 1; display: flex; min-width: 0; margin-left: 1.25rem; }
        .cl-tool-stats .aui-stats-inline { justify-content: flex-start; flex: 1 1 auto; flex-wrap: nowrap; }
        @media (max-width: 1199.98px) { .cl-tool-stats { flex-basis: 100%; margin-left: 0; order: 3; } .cl-tool-stats .aui-stats-inline { flex-wrap: wrap; } }
        .cl-modal .aui-modal-body { scrollbar-color: #3a3f45 transparent; }
        .cl-modal .aui-modal-body::-webkit-scrollbar { width: 8px; }
        .cl-modal .aui-modal-body::-webkit-scrollbar-track { background: transparent; }
        .cl-modal .aui-modal-body::-webkit-scrollbar-thumb { background: #3a3f45; border-radius: 4px; }
        .cl-modal { display: flex; flex-direction: column; min-height: 0; height: 100dvh; max-height: 100dvh; }
        .cl-modal .aui-modal-body { flex: 1; min-height: 0; overflow-y: auto; }
        .cl-modal-avatar { width: 42px; height: 42px; flex-basis: 42px; font-size: 0.85rem; }
        .cl-modal .aui-tile .aui-progress { margin-top: 2px; }
        .cl-tone-green { background: rgba(49,216,102,0.13); color: #45dd75; }
        .cl-tone-red { background: rgba(251,95,103,0.13); color: #fb737a; }
        .cl-tone-orange { background: rgba(255,122,0,0.13); color: #ff9a3c; }
        .cl-modal-bar { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; margin: 0.8rem 0 0.55rem; }
        .cl-modal-bar .aui-section-label { margin: 0; }
        .cl-modal-table { margin-top: 0 !important; overflow: hidden; }
        .cl-modal-table .aui-table-scroll { border-radius: 12px; }
        .cl-modal-title { color: #eceef0 !important; font-weight: 600; }
        .cl-lab-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 0.7rem; }
        .cl-lab-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
        .cl-lab-tab { display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px; border: 1px solid #2c3036; background: #16181b; color: #b5bac0; font-size: 0.8rem; font-weight: 650; cursor: pointer; }
        .cl-lab-tab:hover { border-color: #4a4f56; color: #fff; }
        .cl-lab-tab.is-active { border-color: rgba(255,122,0,0.6); background: rgba(255,122,0,0.12); color: #ffb06a; }
        .cl-lab-tab-count { font-size: 0.7rem; padding: 1px 7px; border-radius: 999px; background: #24272b; color: #c9cdd2; }
        .cl-lab-tab.is-active .cl-lab-tab-count { background: #ff7a00; color: #fff; }
        .cl-lab-tab-ok { color: #45dd75; }
        .cl-lab-stats { display: flex; align-items: center; gap: 14px; font-size: 0.78rem; color: #9aa0a6; }
        .cl-stat { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
        .cl-stat b { color: #fff; }
        .cl-stat.is-done svg { color: #45dd75; }
        .cl-stat.is-left svg { color: #fb737a; }
        .cl-mini-bar { width: 120px; height: 6px; border-radius: 999px; background: #2a2d31; overflow: hidden; }
        .cl-mini-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg,#ff9a3c,#ff7a00); }
        .cl-approval { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; padding: 0.55rem 0.75rem; border: 1px solid #2c3036; border-radius: 12px; background: #141619; }
        .cl-approval.is-approved { border-color: rgba(69,221,117,0.35); background: rgba(69,221,117,0.06); }
        .cl-approval-icon { display: inline-grid; place-items: center; width: 32px; height: 32px; flex-shrink: 0; border-radius: 9px; background: rgba(255,122,0,0.12); color: #ff9a3c; }
        .cl-approval.is-approved .cl-approval-icon { background: rgba(69,221,117,0.13); color: #45dd75; }
        .cl-approval-text { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 0 1 auto; }
        .cl-approval.is-approved .cl-approval-text { flex: 1; }
        .cl-approval strong { color: #fff; font-size: 0.86rem; }
        .cl-approval small { color: #9aa0a6; font-size: 0.74rem; }
        .cl-approval em { color: #cfd3d8; }
        .cl-warn { color: #fbbf24; margin-right: 2px; }
        .cl-approval-remarks { flex: 1; min-width: 180px; background: #0d0e10; border: 1px solid #2f3338; border-radius: 8px; color: #e5e7eb; padding: 6px 10px; font-size: 0.8rem; outline: none; }
        .cl-approval-remarks:focus { border-color: #ff7a00; }
        .cl-approval-actions { display: flex; gap: 8px; flex-shrink: 0; margin-left: auto; }
        .cl-approve { background: linear-gradient(90deg,#16a34a,#22c55e) !important; border-color: transparent !important; color: #fff !important; }
        .cl-revoke:hover { border-color: rgba(251,95,103,0.55) !important; color: #fb737a !important; }
        .cl-approval-error { width: 100%; color: #fb737a; font-size: 0.78rem; }

        /* Delete confirm */
        .cl-confirm { padding: 1.5rem 1.5rem 1.1rem; text-align: center; }
        .cl-confirm-icon { display: inline-grid; place-items: center; width: 48px; height: 48px; margin-bottom: 0.75rem; border: 1px solid rgba(251,95,103,0.3); border-radius: 14px; background: rgba(251,95,103,0.12); color: #fb737a; font-size: 1.05rem; }
        .cl-confirm h3 { margin: 0 0 0.4rem; color: #fff; font-size: 1.05rem; font-weight: 750; }
        .cl-confirm p { margin: 0; color: #9aa0a6; font-size: 0.82rem; line-height: 1.5; }
        .cl-confirm p b { color: #e5e7eb; }

        @media (max-width: 991.98px) {
          .cl-upload { grid-template-columns: 1fr; }
        }
        @media (max-width: 575.98px) {
          .cl-upload-foot { flex-direction: column; align-items: stretch; }
          .cl-upload-actions { justify-content: flex-end; }
        }
      `}</style>
    </AdminPage>
  )
}

export default CollegeLabsUpload
