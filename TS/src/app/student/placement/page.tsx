import { useEffect, useState } from 'react'
import { Spinner } from 'react-bootstrap'
import {
  FaBriefcase, FaTrophy, FaBuilding, FaUsers, FaSearch, FaTimes, FaCalendarAlt, FaMapMarkerAlt,
  FaThLarge, FaList, FaChevronLeft, FaChevronRight, FaCheck, FaHourglassHalf, FaChartLine,
} from 'react-icons/fa'
import { useAuthContext } from '@/context/useAuthContext'
import placementImg from '@/assets/images/Placement.png'
import boyImg from '@/assets/images/Boy.png'

interface Drive {
  _id: string
  companyName: string
  role: string
  package: string
  location: string
  driveDate: string | null
  status: 'upcoming' | 'ongoing' | 'completed'
}

interface PlacedStudent {
  _id: string
  studentName: string
  rollNumber: string
  studentEmail: string
  department: string
  batch: string
  overallStatus: string
  drive: Drive | null
}

interface Stats {
  totalDrives: number
  activeDrives: number
  totalPlaced: number
  totalStudents: number
}

interface MyRecord {
  _id: string
  driveId: string
  studentName: string
  overallStatus: 'in_progress' | 'placed' | 'eliminated'
  isEligible: boolean
  currentRound: number
  roundResults: { order: number; status: string; roundName?: string }[]
  drive: Drive | null
}

const STATUS_LABEL: Record<string, string> = { placed: 'Selected', in_progress: 'In Progress', eliminated: 'Not Selected' }

const COMPANY_COLORS = ['#ff6b00', '#16a34a', '#2563eb', '#9333ea', '#db2777', '#0d9488', '#d97706']
const getColor = (name: string) => COMPANY_COLORS[name.charCodeAt(0) % COMPANY_COLORS.length]
const initials = (name: string) => name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

const ROWS_OPTIONS = [10, 25, 50]

const CSS = `
.pl{background:#f6f7fb;min-height:100vh;padding:24px;color:#0f172a}
.pl *{box-sizing:border-box}
.pl-hero{position:relative;overflow:hidden;border-radius:20px;padding:30px 34px;display:flex;align-items:center;justify-content:space-between;gap:24px;min-height:190px;margin-bottom:18px;
  background:radial-gradient(420px 260px at 85% 70%,rgba(255,107,0,.32),transparent 70%),linear-gradient(120deg,#0f172a 0%,#1e293b 62%,#3b1d0b 100%);box-shadow:0 18px 40px -24px rgba(15,23,42,.8)}
.pl-hero::before{content:'';position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:22px 22px;mask-image:linear-gradient(90deg,transparent 30%,#000 80%);pointer-events:none}
.pl-hero-txt{position:relative;z-index:1;flex:1 1 360px;min-width:0;max-width:560px}
.pl-eyebrow{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#fdba74;background:rgba(255,107,0,.14);border:1px solid rgba(255,107,0,.35);border-radius:999px;padding:5px 12px;margin-bottom:12px}
.pl-hero h1{font-size:32px;font-weight:800;color:#fff;margin:0 0 6px;letter-spacing:-.5px}
.pl-hero p{color:#cbd5e1;font-size:14.5px;margin:0}
.pl-rate{margin-top:18px;max-width:440px}
.pl-rate-top{display:flex;justify-content:space-between;font-size:12.5px;color:#cbd5e1;margin-bottom:7px}
.pl-rate-top b{color:#fff;font-size:14px}
.pl-rate-bar{height:8px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden}
.pl-rate-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#fb923c,#ff6b00)}
.pl-hero-art{position:relative;z-index:1;height:170px;width:auto;max-width:24%;flex-shrink:1;object-fit:contain;margin:-12px -6px -30px 0;filter:drop-shadow(0 18px 30px rgba(0,0,0,.35))}
.pl-kpis{position:relative;z-index:1;display:grid;grid-template-columns:repeat(2,minmax(170px,1fr));gap:12px;flex:0 1 420px;margin-left:auto}
.pl-hero .pl-kpi{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);box-shadow:none;padding:12px 14px;gap:12px;border-radius:14px;backdrop-filter:blur(4px)}
.pl-hero .pl-kpi-ic{width:40px;height:40px;border-radius:11px;font-size:17px;background:rgba(255,255,255,.1)!important}
.pl-hero .pl-kpi small{color:#cbd5e1;font-size:11.5px}
.pl-hero .pl-kpi b{color:#fff;font-size:22px}
.pl-hero .pl-kpi em{color:#94a3b8;font-size:11px}
.pl-kpi{background:#fff;border:1px solid #e9edf3;border-radius:16px;padding:18px 20px;display:flex;align-items:center;gap:16px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.pl-kpi-ic{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;font-size:20px;flex-shrink:0}
.pl-kpi small{display:block;font-size:12px;font-weight:600;color:#64748b}
.pl-kpi b{display:block;font-size:28px;font-weight:800;line-height:1.15;color:#0f172a;font-variant-numeric:tabular-nums}
.pl-kpi em{font-style:normal;font-size:12px;color:#94a3b8;display:inline-flex;align-items:center;gap:6px}
.pl-live{width:7px;height:7px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 3px rgba(34,197,94,.18)}
.pl-tabs{display:inline-flex;gap:4px;margin-top:18px;background:#fff;border:1px solid #e9edf3;border-radius:14px;padding:4px;margin-bottom:16px}
.pl-hero .pl-tabs{margin:22px 0 0;background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.14)}
.pl-hero .pl-tab{color:#cbd5e1}
.pl-hero .pl-tab:hover{color:#fff;background:rgba(255,255,255,.08)}
.pl-hero .pl-tab.is-on{color:#fff;background:#ff6b00}
.pl-hero .pl-tab small{background:rgba(255,255,255,.14);color:#fff}
.pl-tab{display:inline-flex;align-items:center;gap:8px;border:0;background:transparent;color:#475569;font-weight:700;font-size:13.5px;padding:9px 18px;border-radius:10px;cursor:pointer}
.pl-tab:hover{color:#0f172a;background:#f8fafc}
.pl-tab.is-on{background:#ff6b00;color:#fff;box-shadow:0 6px 16px -8px rgba(255,107,0,.9)}
.pl-tab small{font-size:11px;font-weight:700;background:rgba(15,23,42,.08);border-radius:999px;padding:1px 7px}
.pl-tab.is-on small{background:rgba(255,255,255,.25)}
.pl-card{background:#fff;border:1px solid #e9edf3;border-radius:18px;box-shadow:0 1px 2px rgba(15,23,42,.04);overflow:hidden}
.pl-card-h{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 22px 0}
.pl-card-h h2{font-size:17px;font-weight:800;margin:0}
.pl-card-h span{font-size:13px;color:#64748b}
.pl-toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 22px 16px;border-bottom:1px solid #eef1f5}
.pl-search{position:relative;flex:1 1 260px;min-width:0}
.pl-search svg{position:absolute;left:13px;top:50%;transform:translateY(-50%);color:#94a3b8;font-size:13px}
.pl-search input,.pl-sel{width:100%;background:#f8fafc;border:1px solid #e2e8f0;color:#0f172a;border-radius:10px;padding:9px 12px 9px 36px;font-size:13px;outline:none;transition:border-color .15s,box-shadow .15s}
.pl-sel{width:auto;padding:9px 30px 9px 12px;cursor:pointer;color:#334155}
.pl-sel.is-empty{color:#94a3b8}
.pl-search input:focus,.pl-sel:focus{border-color:#ff6b00;box-shadow:0 0 0 3px rgba(255,107,0,.12);background:#fff}
.pl-clear{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #fecaca;color:#dc2626;border-radius:10px;padding:8px 12px;font-size:12.5px;font-weight:600;cursor:pointer}
.pl-view{display:flex;gap:2px;background:#f1f5f9;border-radius:10px;padding:3px;margin-left:auto}
.pl-view button{border:0;background:transparent;color:#64748b;border-radius:8px;padding:6px 9px;cursor:pointer;display:grid;place-items:center}
.pl-view button.is-on{background:#fff;color:#ff6b00;box-shadow:0 1px 3px rgba(15,23,42,.12)}
.pl-table-wrap{overflow-x:auto}
.pl-table{width:100%;border-collapse:collapse;font-size:13.5px}
.pl-table th{background:#f8fafc;color:#64748b;font-weight:700;font-size:11.5px;text-transform:uppercase;letter-spacing:.5px;text-align:left;padding:11px 18px;white-space:nowrap;border-bottom:1px solid #eef1f5}
.pl-table td{padding:13px 18px;border-bottom:1px solid #f1f5f9;vertical-align:middle;white-space:nowrap}
.pl-table tbody tr{transition:background .12s}
.pl-table tbody tr:hover{background:#fafbfd}
.pl-table .num{color:#94a3b8;font-size:12.5px;width:40px}
.pl-table .r{text-align:right}
.pl-person{display:flex;align-items:center;gap:12px}
.pl-av{border-radius:50%;display:grid;place-items:center;font-weight:800;flex-shrink:0}
.pl-person b{display:block;font-weight:700;color:#0f172a}
.pl-person small{display:block;color:#64748b;font-size:12px;margin-top:1px}
.pl-co{display:flex;align-items:center;gap:10px}
.pl-logo{border-radius:10px;display:grid;place-items:center;font-weight:800;flex-shrink:0;letter-spacing:.3px}
.pl-co b{display:block;font-weight:700}
.pl-co small{display:block;color:#64748b;font-size:12px}
.pl-chip{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;border:1px solid}
.pl-chip.batch{color:#1d4ed8;background:#eff6ff;border-color:#dbeafe}
.pl-chip.pkg{color:#15803d;background:#f0fdf4;border-color:#bbf7d0}
.pl-chip.dept{color:#475569;background:#f8fafc;border-color:#e2e8f0}
.pl-muted{color:#94a3b8}
.pl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px;padding:20px 22px}
.pl-gcard{border:1px solid #e9edf3;border-radius:16px;overflow:hidden;background:#fff;transition:box-shadow .15s,transform .15s}
.pl-gcard:hover{box-shadow:0 12px 28px -14px rgba(15,23,42,.3);transform:translateY(-2px)}
.pl-gcard-top{height:56px;position:relative}
.pl-gcard-top .pl-av{position:absolute;left:18px;bottom:-24px;border:3px solid #fff}
.pl-gcard-top .pl-chip{position:absolute;right:12px;top:12px;background:#fff}
.pl-gcard-body{padding:32px 18px 16px}
.pl-gcard-body h3{font-size:15px;font-weight:800;margin:0}
.pl-gcard-body .sub{font-size:12px;color:#64748b;margin:2px 0 12px}
.pl-gcard-role{display:flex;align-items:center;gap:10px;background:#f8fafc;border-radius:12px;padding:10px 12px;margin-bottom:12px}
.pl-gcard-tags{display:flex;gap:6px;flex-wrap:wrap}
.pl-empty{text-align:center;padding:64px 24px;color:#64748b}
.pl-empty-ic{width:64px;height:64px;border-radius:18px;background:#fff7ed;color:#ff6b00;display:grid;place-items:center;font-size:26px;margin:0 auto 14px}
.pl-empty b{display:block;color:#0f172a;font-size:15px;margin-bottom:4px}
.pl-pager{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 22px}
.pl-pager-l{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#64748b}
.pl-pager select,.pl-pager input{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:5px 8px;font-size:12.5px;color:#0f172a;outline:none}
.pl-pager input{width:56px;text-align:center}
.pl-pages{display:flex;align-items:center;gap:4px}
.pl-pg{min-width:34px;height:34px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#334155;font-size:12.5px;font-weight:600;cursor:pointer;display:grid;place-items:center;padding:0 8px}
.pl-pg:hover:not(:disabled){border-color:#ff6b00;color:#ff6b00}
.pl-pg.is-on{background:#ff6b00;border-color:#ff6b00;color:#fff}
.pl-pg:disabled{color:#cbd5e1;cursor:not-allowed}
.pl-win{position:relative;overflow:hidden;border-radius:18px;padding:24px 28px;margin-bottom:18px;display:flex;align-items:center;gap:20px;color:#fff;
  background:radial-gradient(360px 200px at 90% 20%,rgba(255,255,255,.18),transparent 70%),linear-gradient(120deg,#15803d,#16a34a 55%,#22c55e)}
.pl-win-ic{width:64px;height:64px;border-radius:18px;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:28px;flex-shrink:0;color:#fde68a}
.pl-win small{font-size:12px;letter-spacing:1.6px;text-transform:uppercase;font-weight:700;color:#bbf7d0}
.pl-win h2{font-size:24px;font-weight:800;margin:2px 0 4px;color:#fff}
.pl-win p{margin:0;color:#dcfce7;font-size:14px}
.pl-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:18px}
.pl-sum div{background:#fff;border:1px solid #e9edf3;border-radius:14px;padding:14px 16px}
.pl-sum small{display:block;font-size:12px;color:#64748b;font-weight:600}
.pl-sum b{font-size:22px;font-weight:800}
.pl-drives{display:flex;flex-direction:column;gap:14px}
.pl-drive{background:#fff;border:1px solid #e9edf3;border-radius:16px;padding:20px 22px;border-left:4px solid var(--c);animation:plUp .35s ease both}
@keyframes plUp{from{transform:translateY(10px);opacity:0}to{transform:none;opacity:1}}
.pl-drive-h{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.pl-drive-meta{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:#64748b;margin-top:3px}
.pl-drive-meta span{display:inline-flex;align-items:center;gap:5px}
.pl-status{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:5px 12px;font-size:12.5px;font-weight:700;border:1px solid}
.pl-status.placed{color:#15803d;background:#f0fdf4;border-color:#bbf7d0}
.pl-status.in_progress{color:#b45309;background:#fffbeb;border-color:#fde68a}
.pl-status.eliminated{color:#b91c1c;background:#fef2f2;border-color:#fecaca}
.pl-steps{display:flex;align-items:flex-start;margin-top:18px;padding-top:16px;border-top:1px dashed #e2e8f0;overflow-x:auto}
.pl-step{display:flex;flex-direction:column;align-items:center;text-align:center;min-width:110px;flex:1;position:relative}
.pl-step::before{content:'';position:absolute;top:15px;left:-50%;right:50%;height:2px;background:#e2e8f0}
.pl-step:first-child::before{display:none}
.pl-step.done::before,.pl-step.fail::before{background:#22c55e}
.pl-dot{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:13px;position:relative;z-index:1;background:#fff;border:2px solid #cbd5e1;color:#94a3b8}
.pl-step.done .pl-dot{background:#22c55e;border-color:#22c55e;color:#fff}
.pl-step.fail .pl-dot{background:#ef4444;border-color:#ef4444;color:#fff}
.pl-step.pending .pl-dot{border-color:#f59e0b;color:#f59e0b}
.pl-step b{font-size:12.5px;margin-top:8px;color:#0f172a}
.pl-step small{font-size:11.5px;color:#64748b}
@media(max-width:1350px){.pl-hero-art{display:none}}
@media(max-width:900px){.pl-hero{flex-direction:column;align-items:stretch}.pl-kpis{margin-left:0;flex-basis:auto}.pl-hero{padding:24px}.pl-hero h1{font-size:26px}}
@media(max-width:600px){.pl{padding:14px}.pl-win{flex-direction:column;text-align:center}}
`

const StudentPlacementPage = () => {
  const { user } = useAuthContext()
  const baseURL  = import.meta.env.VITE_API_BASE_URL
  const headers  = { Authorization: `Bearer ${user?.token}` }

  const [tab, setTab]                 = useState<'board' | 'mine'>('board')
  const [viewMode, setViewMode]       = useState<'list' | 'grid'>('list')
  const [students, setStudents]       = useState<PlacedStudent[]>([])
  const [drives, setDrives]           = useState<Drive[]>([])
  const [myRecords, setMyRecords]     = useState<MyRecord[]>([])
  const [stats, setStats]             = useState<Stats | null>(null)
  const [batches, setBatches]         = useState<string[]>([])
  const [departments, setDepartments] = useState<string[]>([])
  const [loading, setLoading]         = useState(true)
  const [myLoading, setMyLoading]     = useState(false)
  const [myLoaded, setMyLoaded]       = useState(false)

  const [search, setSearch]           = useState('')
  const [filterBatch, setFilterBatch] = useState('')
  const [filterDept, setFilterDept]   = useState('')
  const [filterDrive, setFilterDrive] = useState('')

  const [page, setPage]               = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [goToPage, setGoToPage]       = useState('')

  const fetchBoard = async (batch = '', dept = '', driveId = '') => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (batch)   params.set('batch', batch)
      if (dept)    params.set('department', dept)
      if (driveId) params.set('driveId', driveId)
      const res  = await fetch(`${baseURL}/api/placement-drives/student/board?${params}`, { headers })
      const data = await res.json()
      if (data.success) {
        setStudents(data.students || [])
        setDrives(data.drives || [])
        setStats(data.stats)
        setBatches(data.filters?.batches || [])
        setDepartments(data.filters?.departments || [])
      }
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const fetchMine = async () => {
    const email = user?.email
    if (!email) return
    setMyLoading(true)
    try {
      const res  = await fetch(`${baseURL}/api/placement-drives/student/my-status?email=${encodeURIComponent(email)}`, { headers })
      const data = await res.json()
      if (data.success) setMyRecords(data.records || [])
    } catch (e) { console.error(e) }
    finally { setMyLoading(false); setMyLoaded(true) }
  }

  useEffect(() => { fetchBoard() }, [])
  useEffect(() => { if (tab === 'mine') fetchMine() }, [tab])

  const handleFilter = (batch: string, dept: string, driveId: string) => {
    setFilterBatch(batch); setFilterDept(dept); setFilterDrive(driveId)
    setPage(1)
    fetchBoard(batch, dept, driveId)
  }
  const clearFilters = () => { setSearch(''); handleFilter('', '', '') }

  const filtered = students.filter(s => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      s.studentName.toLowerCase().includes(q) ||
      s.studentEmail?.toLowerCase().includes(q) ||
      s.rollNumber?.toLowerCase().includes(q) ||
      s.department?.toLowerCase().includes(q) ||
      s.drive?.companyName?.toLowerCase().includes(q) ||
      s.drive?.role?.toLowerCase().includes(q)
    )
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage))
  const paginated  = filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage)
  const hasFilters = filterBatch || filterDept || filterDrive || search
  const rate       = stats && stats.totalStudents > 0 ? Math.min(100, (stats.totalPlaced / stats.totalStudents) * 100) : null

  const handleGoToPage = () => {
    const p = parseInt(goToPage)
    if (!isNaN(p) && p >= 1 && p <= totalPages) setPage(p)
    setGoToPage('')
  }

  const studentName = myRecords.find(r => r.studentName)?.studentName || user?.fullName || user?.firstName || user?.username || 'Student'

  return (
    <div className="pl">
      <style>{CSS}</style>

      {/* ── Hero ── */}
      <div className="pl-hero">
        <div className="pl-hero-txt">
          <span className="pl-eyebrow"><FaBriefcase size={11} /> Campus Placements</span>
          <h1>Placement Board</h1>
          <p>Follow your college&apos;s placement drives, see who got placed and track your own progress round by round.</p>
          {rate !== null && stats && (
            <div className="pl-rate">
              <div className="pl-rate-top"><span>Placement rate</span><span><b>{rate.toFixed(1)}%</b> · {stats.totalPlaced} of {stats.totalStudents} students</span></div>
              <div className="pl-rate-bar"><i style={{ width: `${rate}%` }} /></div>
            </div>
          )}
          <div className="pl-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'board'} className={`pl-tab ${tab === 'board' ? 'is-on' : ''}`} onClick={() => setTab('board')}>
              <FaUsers size={14} /> Placed Students {!loading && <small>{students.length}</small>}
            </button>
            <button role="tab" aria-selected={tab === 'mine'} className={`pl-tab ${tab === 'mine' ? 'is-on' : ''}`} onClick={() => setTab('mine')}>
              <FaChartLine size={13} /> My Status {myLoaded && <small>{myRecords.length}</small>}
            </button>
          </div>
        </div>
        {/* ── KPI cards (inside the banner) ── */}
        {stats && (
          <div className="pl-kpis">
            {[
              { label: 'Total drives',    value: stats.totalDrives,   note: 'All time',            color: '#ff6b00', bg: '#fff7ed', icon: <FaBriefcase /> },
              { label: 'Active drives',   value: stats.activeDrives,  note: 'Hiring now',          color: '#16a34a', bg: '#f0fdf4', icon: <FaBuilding />, live: stats.activeDrives > 0 },
              { label: 'Students placed', value: stats.totalPlaced,   note: 'All time',            color: '#9333ea', bg: '#faf5ff', icon: <FaTrophy /> },
              { label: 'Total enrolled',  value: stats.totalStudents, note: 'Students in drives',  color: '#2563eb', bg: '#eff6ff', icon: <FaUsers /> },
            ].map(k => (
              <div key={k.label} className="pl-kpi">
                <div className="pl-kpi-ic" style={{ background: k.bg, color: k.color }}>{k.icon}</div>
                <div>
                  <small>{k.label}</small>
                  <b>{k.value}</b>
                  <em>{k.live && <i className="pl-live" />}{k.note}</em>
                </div>
              </div>
            ))}
          </div>
        )}
        <img className="pl-hero-art" src={tab === 'mine' ? boyImg : placementImg} alt="" />
      </div>


      {/* ── Placed students ── */}
      {tab === 'board' && (
        <div className="pl-card">
          <div className="pl-card-h">
            <h2>Placed students</h2>
            <span>
              {filtered.length > 0
                ? `Showing ${(page - 1) * rowsPerPage + 1}–${Math.min(page * rowsPerPage, filtered.length)} of ${filtered.length}`
                : 'No results'}
            </span>
          </div>

          <div className="pl-toolbar">
            <div className="pl-search">
              <FaSearch />
              <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Search by name, roll number, company or role…" aria-label="Search placed students" />
            </div>
            <FilterSelect value={filterDrive} onChange={v => handleFilter(filterBatch, filterDept, v)} placeholder="All drives" label="Drive"
              options={drives.map(d => ({ value: d._id, label: d.companyName + (d.role ? ` — ${d.role}` : '') }))} />
            <FilterSelect value={filterDept} onChange={v => handleFilter(filterBatch, v, filterDrive)} placeholder="All departments" label="Department"
              options={departments.map(d => ({ value: d, label: d }))} />
            <FilterSelect value={filterBatch} onChange={v => handleFilter(v, filterDept, filterDrive)} placeholder="All batches" label="Batch"
              options={batches.map(b => ({ value: b, label: b }))} />
            {hasFilters && <button className="pl-clear" onClick={clearFilters}><FaTimes size={10} /> Clear filters</button>}
            <div className="pl-view" role="radiogroup" aria-label="View">
              <button role="radio" aria-checked={viewMode === 'list'} title="List view" className={viewMode === 'list' ? 'is-on' : ''} onClick={() => setViewMode('list')}><FaList size={13} /></button>
              <button role="radio" aria-checked={viewMode === 'grid'} title="Grid view" className={viewMode === 'grid' ? 'is-on' : ''} onClick={() => setViewMode('grid')}><FaThLarge size={13} /></button>
            </div>
          </div>

          {loading ? (
            <div className="pl-empty"><Spinner variant="warning" /></div>
          ) : filtered.length === 0 ? (
            <div className="pl-empty">
              <div className="pl-empty-ic"><FaTrophy /></div>
              <b>No placed students{hasFilters ? ' match these filters' : ' yet'}</b>
              {hasFilters ? 'Try a different search or clear the filters.' : 'Students appear here as soon as they are selected in a drive.'}
            </div>
          ) : viewMode === 'list' ? (
            <ListView students={paginated} startIdx={(page - 1) * rowsPerPage} />
          ) : (
            <GridView students={paginated} />
          )}

          {filtered.length > 0 && (
            <div className="pl-pager">
              <div className="pl-pager-l">
                Rows per page
                <select value={rowsPerPage} onChange={e => { setRowsPerPage(Number(e.target.value)); setPage(1) }} aria-label="Rows per page">
                  {ROWS_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="pl-pages">
                <button className="pl-pg" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} aria-label="Previous page"><FaChevronLeft size={10} /></button>
                {getPaginationRange(page, totalPages).map((p, i) =>
                  p === '...'
                    ? <span key={`dots-${i}`} className="pl-muted" style={{ padding: '0 4px' }}>…</span>
                    : <button key={p} className={`pl-pg ${page === Number(p) ? 'is-on' : ''}`} onClick={() => setPage(Number(p))}>{p}</button>
                )}
                <button className="pl-pg" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} aria-label="Next page"><FaChevronRight size={10} /></button>
              </div>
              <div className="pl-pager-l">
                Go to page
                <input value={goToPage} onChange={e => setGoToPage(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleGoToPage()} aria-label="Go to page" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── My status ── */}
      {tab === 'mine' && <MyStatusTab myRecords={myRecords} myLoading={myLoading} studentName={studentName} />}
    </div>
  )
}

/* ── Pagination helper ── */
const getPaginationRange = (current: number, total: number): (number | '...')[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 3) return [1, 2, 3, '...', total]
  if (current >= total - 2) return [1, '...', total - 2, total - 1, total]
  return [1, '...', current - 1, current, current + 1, '...', total]
}

/* ── Small building blocks ── */
const Avatar = ({ name, color, size = 40 }: { name: string; color: string; size?: number }) => (
  <div className="pl-av" style={{ width: size, height: size, background: `${color}14`, color, fontSize: size * 0.36, boxShadow: `inset 0 0 0 1.5px ${color}33` }}>{initials(name)}</div>
)
const CompanyLogo = ({ name, size = 34 }: { name: string; size?: number }) => {
  const c = getColor(name)
  return <div className="pl-logo" style={{ width: size, height: size, background: `${c}12`, color: c, fontSize: size * 0.32, boxShadow: `inset 0 0 0 1.5px ${c}30` }}>{name.slice(0, 2).toUpperCase()}</div>
}

/* ── List view ── */
const ListView = ({ students, startIdx }: { students: PlacedStudent[]; startIdx: number }) => (
  <div className="pl-table-wrap">
    <table className="pl-table">
      <thead>
        <tr><th>#</th><th>Student</th><th>Email</th><th>Department</th><th>Batch</th><th>Company &amp; role</th><th className="r">Package</th></tr>
      </thead>
      <tbody>
        {students.map((s, idx) => {
          const color = s.drive ? getColor(s.drive.companyName) : '#64748b'
          return (
            <tr key={s._id}>
              <td className="num">{startIdx + idx + 1}</td>
              <td>
                <div className="pl-person">
                  <Avatar name={s.studentName} color={color} size={38} />
                  <div><b>{s.studentName}</b>{s.rollNumber && <small>{s.rollNumber}</small>}</div>
                </div>
              </td>
              <td className="pl-muted">{s.studentEmail || '—'}</td>
              <td>{s.department ? <span className="pl-chip dept">{s.department}</span> : <span className="pl-muted">—</span>}</td>
              <td>{s.batch ? <span className="pl-chip batch">{s.batch}</span> : <span className="pl-muted">—</span>}</td>
              <td>
                {s.drive ? (
                  <div className="pl-co"><CompanyLogo name={s.drive.companyName} /><div><b>{s.drive.companyName}</b><small>{s.drive.role || '—'}</small></div></div>
                ) : <span className="pl-muted">—</span>}
              </td>
              <td className="r">{s.drive?.package ? <span className="pl-chip pkg">{s.drive.package}</span> : <span className="pl-muted">—</span>}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  </div>
)

/* ── Grid view ── */
const GridView = ({ students }: { students: PlacedStudent[] }) => (
  <div className="pl-grid">
    {students.map(s => {
      const color = s.drive ? getColor(s.drive.companyName) : '#64748b'
      return (
        <div key={s._id} className="pl-gcard">
          <div className="pl-gcard-top" style={{ background: `linear-gradient(120deg, ${color}26, ${color}0d)` }}>
            <div className="pl-av" style={{ width: 52, height: 52, background: '#fff', color, fontSize: 18, boxShadow: `inset 0 0 0 2px ${color}40` }}>{initials(s.studentName)}</div>
            {s.drive?.package && <span className="pl-chip pkg">{s.drive.package}</span>}
          </div>
          <div className="pl-gcard-body">
            <h3>{s.studentName}</h3>
            <div className="sub">{[s.rollNumber, s.studentEmail].filter(Boolean).join(' · ') || '—'}</div>
            {s.drive && (
              <div className="pl-gcard-role pl-co"><CompanyLogo name={s.drive.companyName} size={32} /><div><b>{s.drive.companyName}</b><small>{s.drive.role || '—'}</small></div></div>
            )}
            <div className="pl-gcard-tags">
              {s.department && <span className="pl-chip dept">{s.department}</span>}
              {s.batch && <span className="pl-chip batch">Batch {s.batch}</span>}
            </div>
          </div>
        </div>
      )
    })}
  </div>
)

/* ── My status ── */
const MyStatusTab = ({ myRecords, myLoading, studentName }: { myRecords: MyRecord[]; myLoading: boolean; studentName: string }) => {
  if (myLoading) return <div className="pl-card pl-empty"><Spinner variant="warning" /></div>
  if (myRecords.length === 0) return (
    <div className="pl-card pl-empty">
      <div className="pl-empty-ic"><FaBriefcase /></div>
      <b>You are not enrolled in any placement drive yet</b>
      Drives you are shortlisted for will appear here with your round-by-round progress.
    </div>
  )

  const offers = myRecords.filter(r => r.overallStatus === 'placed' && r.drive)
  const counts = {
    total: myRecords.length,
    placed: offers.length,
    progress: myRecords.filter(r => r.overallStatus === 'in_progress').length,
    out: myRecords.filter(r => r.overallStatus === 'eliminated').length,
  }
  const best = offers[0]?.drive

  return (
    <>
      {best && (
        <div className="pl-win">
          <div className="pl-win-ic"><FaTrophy /></div>
          <div>
            <small>Congratulations</small>
            <h2>{studentName}, you&apos;re selected!</h2>
            <p>{best.role ? `${best.role} at ` : ''}<b>{best.companyName}</b>{best.package ? ` · ${best.package}` : ''}{offers.length > 1 ? ` — and ${offers.length - 1} more offer${offers.length > 2 ? 's' : ''}` : ''}</p>
          </div>
        </div>
      )}

      <div className="pl-sum">
        <div><small>Drives enrolled</small><b>{counts.total}</b></div>
        <div><small>Selected</small><b style={{ color: '#16a34a' }}>{counts.placed}</b></div>
        <div><small>In progress</small><b style={{ color: '#d97706' }}>{counts.progress}</b></div>
        <div><small>Not selected</small><b style={{ color: '#dc2626' }}>{counts.out}</b></div>
      </div>

      <div className="pl-drives">
        {myRecords.map((r, idx) => {
          const drive = r.drive
          if (!drive) return null
          const status = r.overallStatus
          const accent = status === 'placed' ? '#22c55e' : status === 'eliminated' ? '#ef4444' : getColor(drive.companyName)
          const rounds = [...r.roundResults].sort((a, b) => a.order - b.order)
          return (
            <div key={r._id} className="pl-drive" style={{ ['--c' as string]: accent, animationDelay: `${idx * 0.06}s` }}>
              <div className="pl-drive-h">
                <div className="pl-co">
                  <CompanyLogo name={drive.companyName} size={46} />
                  <div>
                    <b style={{ fontSize: 16 }}>{drive.companyName}</b>
                    <div className="pl-drive-meta">
                      {drive.role && <span><FaBriefcase size={10} />{drive.role}</span>}
                      {drive.location && <span><FaMapMarkerAlt size={10} />{drive.location}</span>}
                      {drive.driveDate && <span><FaCalendarAlt size={10} />{fmtDate(drive.driveDate)}</span>}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {drive.package && <span className="pl-chip pkg" style={{ padding: '5px 12px', fontSize: 12.5 }}>{drive.package}</span>}
                  <span className={`pl-status ${status}`}>
                    {status === 'placed' ? <FaCheck size={10} /> : status === 'eliminated' ? <FaTimes size={10} /> : <FaHourglassHalf size={10} />}
                    {STATUS_LABEL[status]}
                  </span>
                </div>
              </div>
              {rounds.length > 0 && (
                <div className="pl-steps" aria-label="Round results">
                  {rounds.map(rr => {
                    const cls = rr.status === 'qualified' ? 'done' : rr.status === 'not_qualified' ? 'fail' : 'pending'
                    return (
                      <div key={rr.order} className={`pl-step ${cls}`}>
                        <div className="pl-dot">{cls === 'done' ? <FaCheck /> : cls === 'fail' ? <FaTimes /> : rr.order}</div>
                        <b>{rr.roundName || `Round ${rr.order}`}</b>
                        <small>{cls === 'done' ? 'Cleared' : cls === 'fail' ? 'Not cleared' : 'Pending'}</small>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}

/* ── Filter select ── */
const FilterSelect = ({ value, onChange, placeholder, label, options }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; options: { value: string; label: string }[] }) => (
  <select className={`pl-sel ${value ? '' : 'is-empty'}`} value={value} onChange={e => onChange(e.target.value)} aria-label={label}>
    <option value="">{placeholder}</option>
    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
)

export default StudentPlacementPage
