/* Mechanical Engineering Virtual Labs — dashboard (lab modules, progress, next experiments, saved work)
   and the CAD Design / Machine Simulation workspaces. Designs are saved to the same per-student
   lab-design store as the ECE labs (lab = 'mech-cad' | 'mech-sim'). */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, FolderOpen, Loader2, Lock, Save, Send, Trash2, Cog, BookOpen, ListOrdered, X, Target, Box, Flame, Drill, LayoutGrid, ListChecks, Dumbbell, Award, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuthContext } from '@/context/useAuthContext'
import CadLab, { type CadDoc, type CadHandle } from './CadLab'
import MachineSimLab, { type SimHandle } from './MachineSimLab'
import ThermalLab, { type ThermalHandle } from './ThermalLab'
import CncLab, { type CncHandle } from './CncLab'
import type { ThermalDoc } from './thermal/engine'
import type { CncDoc } from './cnc/engine'
import { MECH_EXPERIMENTS, mechExp, type MechExperiment, type MechLab } from './experiments'
import type { SimConfig } from './sim/engine'
import { gearOutline } from './cad/geom'
import MechStyles from './MechStyles'
import MechModuleArt from './MechModuleArt'
import { MxDialogHost, mxConfirm } from './MxDialog'

type View = 'overview' | 'experiments' | 'cad' | 'sim' | 'thermal' | 'cnc' | 'work'
type SaveLab = 'mech-cad' | 'mech-sim' | 'mech-thermal' | 'mech-cnc'
interface Design { _id: string; lab: SaveLab; name: string; experimentId: string; status: 'draft' | 'submitted'; results?: string; updatedAt: string; submittedAt?: string | null }

const LAB_OF: Record<MechLab, SaveLab> = { cad: 'mech-cad', sim: 'mech-sim', thermal: 'mech-thermal', cnc: 'mech-cnc' }
const LAB_FROM: Record<SaveLab, MechLab> = { 'mech-cad': 'cad', 'mech-sim': 'sim', 'mech-thermal': 'thermal', 'mech-cnc': 'cnc' }
const LABS: MechLab[] = ['cad', 'sim', 'thermal', 'cnc']
const LAB_NAME: Record<MechLab, string> = { cad: 'CAD Design Lab', sim: 'Machine Simulation Lab', thermal: 'Thermal & CFD Lab', cnc: 'Manufacturing / CNC Lab' }
const LAB_SHORT: Record<MechLab, string> = { cad: 'CAD', sim: 'Simulation', thermal: 'Thermal', cnc: 'CNC' }
const LabIcon = ({ lab, size = 15 }: { lab: MechLab; size?: number }) => lab === 'cad' ? <Box size={size} /> : lab === 'sim' ? <Cog size={size} /> : lab === 'thermal' ? <Flame size={size} /> : <Drill size={size} />
type DocState = { id: string | null; name: string; data: unknown | null; status: 'draft' | 'submitted' | null }
const blankDoc = (): DocState => ({ id: null, name: '', data: null, status: null })
const when = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '')

/* ─────────── artwork ─────────── */
const gearD = (m: number, z: number) => { const { pts } = gearOutline(m, z, 20, 2); return 'M' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L') + 'Z' }
function HeroArt() {
  const m = 4.2, z1 = 22, z2 = 13, c1x = 120, cy = 92, c2x = c1x + (m * (z1 + z2)) / 2
  const m3 = 3, z3 = 16, c3x = c2x + (m * z2 + m3 * z3) / 2 * 0.82, c3y = cy - (m * z2 + m3 * z3) / 2 * 0.57
  return (
    <svg className="mx-hero-art" viewBox="0 0 330 180" aria-hidden>
      <defs>
        <radialGradient id="mhg" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#f8fafc" /><stop offset=".5" stopColor="#94a3b8" /><stop offset="1" stopColor="#334155" /></radialGradient>
        <radialGradient id="mho" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#fed7aa" /><stop offset=".5" stopColor="#fb923c" /><stop offset="1" stopColor="#9a3412" /></radialGradient>
      </defs>
      <g className="spin-a" style={{ transformOrigin: `${c1x}px ${cy}px` }}><path transform={`translate(${c1x} ${cy})`} d={gearD(m, z1)} fill="url(#mhg)" stroke="#1e293b" strokeWidth="1" /><circle cx={c1x} cy={cy} r="16" fill="#0f172a" stroke="#64748b" strokeWidth="2" /></g>
      <g className="spin-b" style={{ transformOrigin: `${c2x}px ${cy}px`, animationDuration: `${(14 * z2) / z1}s` }}><path transform={`translate(${c2x} ${cy}) rotate(${180 / z2})`} d={gearD(m, z2)} fill="url(#mho)" stroke="#7c2d12" strokeWidth="1" /><circle cx={c2x} cy={cy} r="9" fill="#0f172a" stroke="#fdba74" strokeWidth="2" /></g>
      <g className="spin-c" style={{ transformOrigin: `${c3x}px ${c3y}px` }}><path transform={`translate(${c3x} ${c3y})`} d={gearD(m3, z3)} fill="url(#mhg)" stroke="#1e293b" strokeWidth="1" opacity=".7" /><circle cx={c3x} cy={c3y} r="7" fill="#0f172a" /></g>
    </svg>
  )
}
/* ═══════════════════════════ page ═══════════════════════════ */
/** practice: My Colleges → Mech Virtual Labs (free practice, saved for the student only).
    experiments: Intern Projects → Intern Project Mech (each experiment submitted for evaluation). */
const MechVirtualLabs = ({ mode = 'practice' }: { mode?: 'practice' | 'experiments' }) => {
  const isExp = mode === 'experiments'
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = useCallback((path: string, init: RequestInit = {}) =>
    fetch(`${baseURL}/api/institute/ece-labs${path}`, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers || {}) } })
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || j.success === false) throw new Error(j.message || 'Something went wrong'); return j }), [baseURL, token])

  const [view, setView] = useState<View>(isExp ? 'experiments' : 'overview')
  const [expId, setExpId] = useState<Record<MechLab, string>>({ cad: 'cad-bevel', sim: 'sim-idler', thermal: 'th-fins', cnc: 'cnc-face-turn' })
  const [docs, setDocs] = useState<Record<MechLab, DocState>>({ cad: blankDoc(), sim: blankDoc(), thermal: blankDoc(), cnc: blankDoc() })
  const [wsKey, setWsKey] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [briefOpen, setBriefOpen] = useState(false)
  const [designs, setDesigns] = useState<Design[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)
  const [ask, setAsk] = useState<null | { submit: boolean }>(null)
  const [nameVal, setNameVal] = useState('')
  const cadRef = useRef<CadHandle>(null)
  const simRef = useRef<SimHandle>(null)
  const thermalRef = useRef<ThermalHandle>(null)
  const cncRef = useRef<CncHandle>(null)

  const lab: MechLab | null = view === 'cad' || view === 'sim' || view === 'thermal' || view === 'cnc' ? view : null
  const exp = lab ? mechExp(expId[lab])! : null

  const load = useCallback(() => {
    if (!token) return
    api(`/designs?labs=mech-cad,mech-sim,mech-thermal,mech-cnc&kind=${isExp ? 'experiment' : 'practice'}`).then(j => setDesigns((j.data || []).filter((d: Design) => d.lab in LAB_FROM))).catch(() => setDesigns([]))
  }, [api, token])
  useEffect(load, [load])
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 4000); return () => clearTimeout(t) }, [flash])

  // Intern Project Mech: submitted experiments; Mech Virtual Labs: experiments practised (saved at least once)
  const completed = useMemo(() => new Set((designs || []).filter(d => !isExp || d.status === 'submitted').map(d => d.experimentId)), [designs, isExp])
  const started = useMemo(() => new Set((designs || []).map(d => d.experimentId)), [designs])
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'wip' | 'done'>('all')
  /** Intern Project Mech: each experiment's AI picture (saved in the DB) and how many students submitted it */
  const [catalog, setCatalog] = useState<Record<string, { image: string; imagePending: boolean; completed: number }>>({})
  const catalogPolls = useRef(0)
  const loadCatalog = useCallback(() => {
    const items = MECH_EXPERIMENTS.map(e => ({ id: e.id, title: e.title, lab: `${LAB_NAME[e.lab]} (mechanical engineering)`, aim: e.aim }))
    return api('/catalog', { method: 'POST', body: JSON.stringify({ items }) }).then(j => setCatalog(j.data || {})).catch(() => setCatalog(c => ({ ...c })))
  }, [api])
  useEffect(() => { if (token && isExp) loadCatalog() }, [token, isExp, loadCatalog])
  const imagesPending = Object.values(catalog).some(c => c.imagePending)
  useEffect(() => {
    if (!isExp || !imagesPending || catalogPolls.current >= 40) return
    const t = window.setTimeout(() => { catalogPolls.current++; loadCatalog() }, 15000)
    return () => window.clearTimeout(t)
  }, [catalog, imagesPending, isExp, loadCatalog])
  const pct = Math.round((completed.size / MECH_EXPERIMENTS.length) * 100)
  const nextUp = MECH_EXPERIMENTS.filter(e => !completed.has(e.id)).slice(0, 3)

  const confirmLeave = async () => !dirty || mxConfirm({ title: 'Leave without saving?', message: 'You have unsaved changes in this workspace. If you leave now, they will be lost.', confirmText: 'Leave without saving', cancelText: 'Keep working', tone: 'warn' })
  const openExperiment = async (e: MechExperiment) => {
    // Intern Project Mech: continue the student's own attempt
    const mine = isExp ? (designs || []).find(d => d.experimentId === e.id) : undefined
    if (mine) { openDesign(mine); return }
    if (lab && !(await confirmLeave())) return
    setExpId(x => ({ ...x, [e.lab]: e.id }))
    setDocs(d => ({ ...d, [e.lab]: blankDoc() }))
    setView(e.lab); setWsKey(k => k + 1); setDirty(false); setBriefOpen(false)
  }
  useEffect(() => {
    if (!lab) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [lab])
  useEffect(() => {
    if (!briefOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setBriefOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [briefOpen])
  const [expFilter, setExpFilter] = useState<'all' | MechLab>('all')
  const shownExps = MECH_EXPERIMENTS.filter(e => (expFilter === 'all' || e.lab === expFilter) && (statusFilter === 'all' || (statusFilter === 'done' ? completed.has(e.id) : statusFilter === 'wip' ? started.has(e.id) && !completed.has(e.id) : !started.has(e.id))))
  const switchView = async (v: View) => { if (lab && v !== lab && !(await confirmLeave())) return; setView(v); setDirty(false) }
  const openDesign = async (d: Design) => {
    if (lab && !(await confirmLeave())) return
    try {
      setBusy(true)
      const j = await api(`/designs/${d._id}`)
      const l: MechLab = LAB_FROM[d.lab]
      const data = j.design?.data ? JSON.parse(j.design.data) : null
      setExpId(x => ({ ...x, [l]: mechExp(d.experimentId)?.lab === l ? d.experimentId : x[l] }))
      setDocs(x => ({ ...x, [l]: { id: d._id, name: d.name, data, status: d.status } }))
      setView(l); setWsKey(k => k + 1); setDirty(false)
    } catch (e) { setFlash({ ok: false, text: (e as Error).message }) } finally { setBusy(false) }
  }
  const remove = async (d: Design) => {
    if (!(await mxConfirm({ title: 'Delete this design?', message: `“${d.name}” will be permanently deleted. This can't be undone.`, confirmText: 'Delete', tone: 'danger' }))) return
    try { await api(`/designs/${d._id}`, { method: 'DELETE' }); setDesigns(ds => (ds || []).filter(x => x._id !== d._id)); setFlash({ ok: true, text: 'Design deleted' }) } catch (e) { setFlash({ ok: false, text: (e as Error).message }) }
  }
  const save = async (submit: boolean, name?: string) => {
    if (!lab || !exp) return
    const snap = (lab === 'cad' ? cadRef : lab === 'sim' ? simRef : lab === 'thermal' ? thermalRef : cncRef).current?.snapshot()
    if (!snap) return
    if (submit && snap.done < snap.total && !(await mxConfirm({ title: 'Submit incomplete experiment?', message: `Only ${snap.done} of ${snap.total} checklist items are complete. You can keep working, or submit it as it is.`, confirmText: 'Submit anyway', cancelText: 'Keep working', tone: 'warn' }))) return
    const cur = docs[lab]
    if (!cur.id && !name) { setNameVal(exp.title); setAsk({ submit }); return }
    try {
      setBusy(true)
      const body = { lab: LAB_OF[lab], name: (name || cur.name).slice(0, 120), experimentId: exp.id, kind: isExp ? 'experiment' : 'practice', data: snap.data, results: snap.results, status: submit && isExp ? 'submitted' : (cur.status || 'draft') }
      const j = cur.id ? await api(`/designs/${cur.id}`, { method: 'PUT', body: JSON.stringify(body) }) : await api('/designs', { method: 'POST', body: JSON.stringify(body) })
      setDocs(d => ({ ...d, [lab]: { id: j.design?._id || cur.id, name: body.name, data: cur.data, status: body.status as 'draft' | 'submitted' } }))
      setDirty(false); setFlash({ ok: true, text: submit ? 'Experiment submitted' : 'Saved' }); load()
    } catch (e) { setFlash({ ok: false, text: (e as Error).message }) } finally { setBusy(false) }
  }

  const TABS: { k: View; label: string; icon: JSX.Element; soon?: boolean }[] = isExp ? [
    { k: 'experiments', label: 'Experiments', icon: <ListChecks size={16} /> },
    { k: 'work', label: 'My Submissions', icon: <FolderOpen size={16} /> },
  ] : [
    { k: 'overview', label: 'Overview', icon: <LayoutGrid size={16} /> },
    { k: 'cad', label: 'CAD Lab', icon: <Box size={16} /> },
    { k: 'sim', label: 'Machine Simulation', icon: <Cog size={16} /> },
    { k: 'thermal', label: 'Thermal & CFD', icon: <Flame size={16} /> },
    { k: 'cnc', label: 'Manufacturing', icon: <Drill size={16} /> },
    { k: 'work', label: 'My Practice', icon: <FolderOpen size={16} /> },
  ]
  const MODULES: { k: MechLab; title: string; desc: string; icon: JSX.Element; soon?: boolean }[] = [
    { k: 'cad', title: 'CAD Design Lab', desc: 'Sketch, extrude and revolve parts, design involute gears and build assemblies with drawings.', icon: <Box size={15} /> },
    { k: 'sim', title: 'Machine Simulation Lab', desc: 'Build gear and belt drives, run the motor and analyse speed, torque, power and efficiency.', icon: <Cog size={15} /> },
    { k: 'thermal', title: 'Thermal & CFD Lab', desc: 'Simulate heat sinks: temperature contours, velocity, pressure and streamlines, fin efficiency and pressure drop.', icon: <Flame size={15} /> },
    { k: 'cnc', title: 'Manufacturing / CNC Lab', desc: 'Set up CNC turning, generate G-code, watch the tool path and get machining time, finish and tool wear.', icon: <Drill size={15} /> },
  ]
  const labDesigns = (designs || []).filter(d => !lab || d.lab === LAB_OF[lab])
  const studentName = (user as { fullName?: string } | undefined)?.fullName

  return (
    <div className="mx-page">
      <MechStyles />
      <MxDialogHost />
      {/* ── hero ── */}
      <div className="mx-hero">
        <span className="mx-hero-bg" />
        <div className="mx-hero-txt">
          <span className="mx-eyebrow"><Cog size={12} /> {isExp ? 'Intern Projects' : 'Virtual Labs'}</span>
          {isExp ? <h1>Intern Project <em>Mechanical</em></h1> : <h1>Mechanical Engineering <em>Virtual Labs</em></h1>}
          <p className="mx-hero-tag">{isExp ? <>Design <i>•</i> Simulate <i>•</i> Submit <i>•</i> Get Evaluated</> : <>Design <i>•</i> Simulate <i>•</i> Analyze <i>•</i> Practice</>}</p>
          <div className="mx-hero-stats">
            {isExp ? <>
              <span><b>{MECH_EXPERIMENTS.length}</b> experiments</span>
              <span><b>{completed.size}</b> submitted</span>
              <span><b>{Math.max(0, started.size - completed.size)}</b> in progress</span>
            </> : <>
              <span><b>4</b> live labs</span>
              <span>Practice as often as you like</span>
              <span>Runs in your browser · no installs</span>
            </>}
          </div>
        </div>
        <HeroArt />
      </div>

      <nav className="mx-nav">
        {TABS.map(t => (
          <button key={t.k} className={`mx-nav-b${view === t.k ? ' on' : ''}`} onClick={() => switchView(t.k)}>
            <span className="ic">{t.icon}</span><span className="lb">{t.label}</span>{t.soon && <small>Soon</small>}
            {t.k === 'experiments' && <small className="n">{MECH_EXPERIMENTS.length}</small>}
            {t.k === 'work' && designs && designs.length > 0 && <small className="n">{designs.length}</small>}
          </button>
        ))}
      </nav>

      <div className={`mx-mode-note${isExp ? ' is-exp' : ''}`}>
        {isExp ? <Award size={18} /> : <Dumbbell size={18} />}
        <span>{isExp
          ? <><b>Experiments for evaluation.</b> Open an experiment, complete its checklist and press <b>Submit</b>. Your submissions are listed under My Submissions.</>
          : <><b>Lab practice.</b> Try any lab and experiment as often as you like; nothing here is submitted or graded.</>}</span>
        {isExp
          ? <Link to="/student/mini-projects-mech" className="mx-mode-link">Want to practise first? Mech Virtual Labs <ArrowRight size={14} /></Link>
          : <Link to="/student/intern-projects-mech" className="mx-mode-link">Submit for evaluation: Intern Project Mech <ArrowRight size={14} /></Link>}
      </div>

      {!lab && flash && <div className={`mx-flash${flash.ok ? ' ok' : ''}`}>{flash.ok ? <CheckCircle2 size={15} /> : '⚠'} {flash.text}</div>}

      {/* ── overview ── */}
      {view === 'overview' && (
        <>
          <div className="mx-sec-h"><h2>Lab Modules</h2></div>
          <div className="mx-mods">
            {MODULES.map(m => (
              <div key={m.k} className={`mx-mod${m.soon ? ' soon' : ''}`}>
                <div className="mx-mod-img"><MechModuleArt kind={m.k} />{m.soon && <span className="mx-soon"><Lock size={11} /> Coming soon</span>}</div>
                <div className="mx-mod-b">
                  <h3>{m.icon}{m.title}</h3>
                  <p>{m.desc}</p>
                  {m.soon ? <button className="mx-btn ghost" disabled>Coming soon</button>
                    : <button className="mx-btn" onClick={() => switchView(m.k as View)}>Open Lab <ArrowRight size={14} /></button>}
                </div>
              </div>
            ))}
          </div>
          <div className="mx-row2">
            <div className="mx-card mx-prog-card">
              <div className="mx-sub">My Lab Progress</div>
              <div className="mx-prog-in">
                <div className="mx-ring" style={{ background: `conic-gradient(#22c55e ${pct * 3.6}deg, #e2e8f0 0)` }}><span>{pct}%</span></div>
                <div>
                  <b>{completed.size} / {MECH_EXPERIMENTS.length} experiments practised</b>
                  <p>Mechanical Engineering</p>
                  <div className="mx-prog-split">
                    {LABS.map(l => <span key={l}>{LAB_SHORT[l]} {MECH_EXPERIMENTS.filter(e => e.lab === l && completed.has(e.id)).length}/{MECH_EXPERIMENTS.filter(e => e.lab === l).length}</span>)}
                  </div>
                </div>
              </div>
            </div>
            <div className="mx-card">
              <div className="mx-sub">{nextUp.length ? 'Try next' : 'All experiments practised 🎉'}</div>
              {nextUp.map(e => (
                <div key={e.id} className="mx-next">
                  <span className="ic"><LabIcon lab={e.lab} /></span>
                  <div><b>{e.title}</b><small>{LAB_NAME[e.lab]} · {e.level} · <Clock size={10} /> {e.minutes} min</small></div>
                  <button className="mx-btn ghost sm" onClick={() => openExperiment(e)}>Practice</button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── all experiments ── */}
      {view === 'experiments' && (
        <>
          <div className="mx-sec-h">
            <div className="mx-chips">
              {(['all', ...LABS] as const).map(k => {
                const n = k === 'all' ? MECH_EXPERIMENTS.length : MECH_EXPERIMENTS.filter(e => e.lab === k).length
                return <button key={k} className={`mx-chip${expFilter === k ? ' on' : ''}`} onClick={() => setExpFilter(k)}>{k === 'all' ? 'All labs' : LAB_SHORT[k]} <i>{n}</i></button>
              })}
            </div>
          </div>
          <div className="mx-ip-head">
            <b>All Experiments</b><small>{shownExps.length}</small>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="Filter by status">
              <option value="all">All statuses</option><option value="new">Not started</option><option value="wip">In progress</option><option value="done">Submitted</option>
            </select>
          </div>
          <div className="mx-ip-list">
            {shownExps.map(e => {
              const info = catalog[e.id]
              const st = completed.has(e.id) ? 'done' : started.has(e.id) ? 'wip' : 'new'
              return (
                <div key={e.id} className="mx-ip-card" role="button" tabIndex={0} onClick={() => openExperiment(e)} onKeyDown={k => { if (k.key === 'Enter') openExperiment(e) }}>
                  <MxThumb src={info?.image ? `${baseURL}${info.image}` : ''} pending={!!info?.imagePending} lab={e.lab} />
                  <div className="mx-ip-main">
                    <h4>{e.title}</h4>
                    <div className="mx-ip-tags"><span className={`mx-ip-tag ${e.lab}`}>{LAB_NAME[e.lab]}</span><span className={`mx-ip-tag lv ${e.level.toLowerCase()}`}>{e.level}</span></div>
                    <p>{e.aim}</p>
                    <div className="mx-ip-done"><Users size={13} /> {info?.completed ? <><b>{info.completed}</b> {info.completed === 1 ? 'student' : 'students'} submitted</> : 'No one has submitted this yet'}</div>
                  </div>
                  <div className="mx-ip-col"><Clock size={16} /><div><small>Duration</small><b>{e.minutes} min</b></div></div>
                  <div className="mx-ip-col"><Award size={16} /><div><small>Status</small><b className={`mx-ip-st ${st}`}>{st === 'done' ? 'Submitted' : st === 'wip' ? 'In progress' : 'Not started'}</b></div></div>
                  <div className="mx-ip-act">
                    <button className={`mx-btn${st === 'done' ? ' ghost' : ''}`} onClick={k => { k.stopPropagation(); openExperiment(e) }}>{st === 'done' ? 'View Experiment' : st === 'wip' ? 'Continue' : 'Start Experiment'} <ArrowRight size={14} /></button>
                  </div>
                </div>
              )
            })}
            {!shownExps.length && <div className="mx-blank">No experiments match this filter.</div>}
          </div>
        </>
      )}

      {/* ── workspace: opens full screen over the app shell ── */}
      {lab && exp && (
        <div className="mx-full" role="dialog" aria-label={LAB_NAME[lab]}>
          <div className="mx-expbar">
            <div className="mx-expbar-l">
              <button className="mx-back" onClick={() => switchView(isExp ? 'experiments' : 'overview')} title={isExp ? 'Back to the experiments' : 'Back to all labs'}><ArrowLeft size={15} /> {isExp ? 'Experiments' : 'All labs'}</button>
              <span className="mx-labname"><span className="mx-labico"><LabIcon lab={lab} /></span>{LAB_NAME[lab]}</span>
              <label className="mx-exp-pick">Experiment:
                <select value={exp.id} onChange={e => { const x = mechExp(e.target.value); if (x) openExperiment(x) }}>
                  {MECH_EXPERIMENTS.filter(e => e.lab === lab).map(e => <option key={e.id} value={e.id}>{e.title}{completed.has(e.id) ? ' ✓' : ''}</option>)}
                </select>
              </label>
              {docs[lab].id && <span className="mx-docname"><FolderOpen size={13} /> {docs[lab].name}{docs[lab].status === 'submitted' && <em>Submitted</em>}</span>}
              {dirty && <span className="mx-dirty">Unsaved changes</span>}
            </div>
            <div className="mx-acts">
              <button className="mx-btn ghost" onClick={() => save(false)} disabled={busy}>{busy ? <Loader2 size={14} className="spin" /> : <Save size={14} />} Save</button>
              {isExp && <button className="mx-btn" onClick={() => save(true)} disabled={busy}><Send size={14} /> Submit</button>}
            </div>
          </div>
          <div className="mx-full-body">
          <main className="mx-full-main">
          {flash && <div className={`mx-flash${flash.ok ? ' ok' : ''}`}>{flash.ok ? <CheckCircle2 size={15} /> : '⚠'} {flash.text}</div>}
          {lab === 'cad' && <CadLab key={`cad${wsKey}`} ref={cadRef} exp={exp} initial={docs.cad.data as CadDoc | null} studentName={studentName} onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} />}
          {lab === 'sim' && <MachineSimLab key={`sim${wsKey}`} ref={simRef} exp={exp} initial={docs.sim.data as SimConfig | null} studentName={studentName} onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} />}
          {lab === 'thermal' && <ThermalLab key={`th${wsKey}`} ref={thermalRef} exp={exp} initial={docs.thermal.data as ThermalDoc | null} studentName={studentName} onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} />}
          {lab === 'cnc' && <CncLab key={`cnc${wsKey}`} ref={cncRef} exp={exp} initial={docs.cnc.data as CncDoc | null} studentName={studentName} onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} />}
          {labDesigns.length > 0 && (
            <div className="mx-card" style={{ marginTop: 16 }}>
              <div className="mx-sub">Your saved {LAB_SHORT[lab]} work</div>
              <WorkTable designs={labDesigns} onOpen={openDesign} onDelete={remove} />
            </div>
          )}
          </main>
          </div>
          {briefOpen && <div className="mx-drawer-back" onClick={() => setBriefOpen(false)} />}
          <aside className={`mx-drawer${briefOpen ? ' open' : ''}`} aria-label="Experiment guide" aria-hidden={!briefOpen}>
            <div className="mx-drawer-h">
              <span className="mx-drawer-ico"><BookOpen size={16} /></span>
              <div><small>Experiment guide</small><b>{exp.title}</b></div>
              <button onClick={() => setBriefOpen(false)} title="Close guide"><X size={17} /></button>
            </div>
            <div className="mx-guide-b">
              <div className="mx-guide-chips"><span className={`lv ${exp.level.toLowerCase()}`}>{exp.level}</span><span><Clock size={11} /> {exp.minutes} min</span></div>
              <div className="mx-guide-sec mx-guide-aim"><div className="mx-guide-t"><Target size={13} /> Aim</div><p>{exp.aim}</p></div>
              <div className="mx-guide-sec"><div className="mx-guide-t"><ListOrdered size={13} /> Procedure</div>
                <ol className="mx-steps">{exp.procedure.map((p, i) => <li key={p}><b>{i + 1}</b><span>{p}</span></li>)}</ol>
              </div>
              <div className="mx-guide-sec"><div className="mx-guide-t"><BookOpen size={13} /> Theory</div>
                <ul className="mx-theory">{exp.theory.map(p => <li key={p}>{p}</li>)}</ul>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ── my work ── */}
      {view === 'work' && (
        <div className="mx-card">
          <div className="mx-sub">{isExp ? 'My experiments & submissions' : 'My saved practice'}</div>
          {designs === null ? <div className="mx-blank"><Loader2 className="spin" size={18} /> Loading…</div>
            : designs.length ? <WorkTable designs={designs} onOpen={openDesign} onDelete={remove} />
              : <div className="mx-blank">{isExp ? 'Nothing yet. Open an experiment, then press Save or Submit.' : 'Nothing saved yet. Open a lab and press Save.'}</div>}
        </div>
      )}

      {/* ── name prompt ── */}
      {ask && (
        <div className="mx-modal" onClick={() => setAsk(null)}>
          <form className="mx-modal-b" onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); if (nameVal.trim()) { const s = ask.submit; setAsk(null); save(s, nameVal.trim()) } }}>
            <h3>{ask.submit ? 'Submit experiment' : 'Save design'}</h3>
            <label>Name<input autoFocus value={nameVal} maxLength={120} onChange={e => setNameVal(e.target.value)} /></label>
            <div className="mx-acts"><button type="button" className="mx-btn ghost" onClick={() => setAsk(null)}>Cancel</button><button className="mx-btn" disabled={!nameVal.trim()}>{ask.submit ? 'Submit' : 'Save'}</button></div>
          </form>
        </div>
      )}
    </div>
  )
}
export default MechVirtualLabs

/* Intern Project Mech card picture: the AI photo from the DB, or the lab icon (pulsing while the photo is being made) */
function MxThumb({ src, pending, lab }: { src: string; pending: boolean; lab: MechLab }) {
  const [broken, setBroken] = useState(false)
  if (src && !broken) return <img className="mx-ip-img" src={src} alt="" width={132} height={99} loading="lazy" decoding="async" crossOrigin="anonymous" onError={() => setBroken(true)} />
  return <span className={`mx-ip-img is-icon ${lab}${pending ? ' is-pending' : ''}`}><LabIcon lab={lab} size={30} /></span>
}

function WorkTable({ designs, onOpen, onDelete }: { designs: Design[]; onOpen: (d: Design) => void; onDelete: (d: Design) => void }) {
  return (
    <div className="mx-work">
      <table>
        <thead><tr><th>Name</th><th>Lab</th><th>Experiment</th><th>Status</th><th>Updated</th><th /></tr></thead>
        <tbody>{designs.map(d => (
          <tr key={d._id}>
            <td><b>{d.name}</b>{d.results && <small>{d.results.split('\n')[0]}</small>}</td>
            <td>{LAB_NAME[LAB_FROM[d.lab]] || d.lab}</td>
            <td>{mechExp(d.experimentId)?.title || '—'}</td>
            <td><span className={`mx-st ${d.status}`}>{d.status === 'submitted' ? 'Submitted' : 'Draft'}</span></td>
            <td>{when(d.updatedAt)}</td>
            <td className="r"><button className="mx-btn ghost sm" onClick={() => onOpen(d)}>Open</button><button className="mx-icon-b" onClick={() => onDelete(d)} title="Delete"><Trash2 size={14} /></button></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}
