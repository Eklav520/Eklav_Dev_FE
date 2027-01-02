/* EEE Virtual Labs — dashboard (six lab modules, progress, saved work) and the lab workspace. Work is
   saved in the same per-student lab-design store as the ECE and Mechanical labs (lab = 'eee-…'). */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Award, BookOpen, Dumbbell, FlaskConical, Search, Users, CheckCircle2, ChevronRight, Clock, FolderOpen, Home, ListOrdered, Loader2, Maximize2, Minimize2, Save, Send, Target, Trash2, X, Zap, Cpu, CircuitBoard, Cog, Waypoints, Activity, Gauge, Network, PenTool } from 'lucide-react'
import { useAuthContext } from '@/context/useAuthContext'
import MechStyles from '../../mini-projects-mech/components/MechStyles'
import { MxDialogHost, mxConfirm } from '../../mini-projects-mech/components/MxDialog'
import MachinesLab, { type MachinesHandle } from './MachinesLab'
import type { MachDoc } from './machines/engine'
import CircuitsLab from './CircuitsLab'
import PeLab from './PeLab'
import BenchLab from './BenchLab'
import ExperimentMenu, { type Family } from './ExperimentMenu'
import ExpIcon from './ExpIcon'
import { CONTROL } from './bench/control'
import { POWER } from './bench/power'
import { MEASURE } from './bench/measure'
import { MACHINES_X } from './bench/machinesX'
import type { BenchDef } from './bench/core'
import { PDEFS, PTOPICS, TOPIC_NAME as PE_TOPIC, type PDoc } from './pe/engine'
import { CDEFS, TOPIC_NAME as CIRC_TOPIC, type CircDoc } from './circuits/engine'
import { EEE_EXPERIMENTS, eeeExp, type EeeExperiment, type EeeLab } from './experiments'
import { EEE_CSS } from './EeeStyles'
import type { OwnDoc } from './design/OwnLab'
import { CircuitsArt, ControlArt, MachinesArt, MeasureArt, PeArt, PowerArt } from './ModuleArt'

/* the free circuit sheet brings the circuit editor with it, so it is loaded only when it is opened */
const OwnLab = lazy(() => import('./design/OwnLab'))
const DESIGN_ID = 'design'

type View = 'overview' | EeeLab | 'work'
type SaveLab = 'eee-circuits' | 'eee-machines' | 'eee-power-electronics' | 'eee-control' | 'eee-power-systems' | 'eee-measurements'
interface Design { _id: string; lab: SaveLab; name: string; experimentId: string; status: 'draft' | 'submitted'; results?: string; updatedAt: string }

const LAB_OF: Record<EeeLab, SaveLab> = { circuits: 'eee-circuits', machines: 'eee-machines', pe: 'eee-power-electronics', control: 'eee-control', power: 'eee-power-systems', measure: 'eee-measurements' }
const LAB_FROM = Object.fromEntries(Object.entries(LAB_OF).map(([k, v]) => [v, k])) as Record<SaveLab, EeeLab>
const LIVE: EeeLab[] = ['circuits', 'machines', 'pe', 'control', 'power', 'measure']
const LAB_NAME: Record<EeeLab, string> = { circuits: 'Electrical Circuits Lab', machines: 'Electrical Machines Lab', pe: 'Power Electronics Lab', control: 'Control Systems Lab', power: 'Power Systems Lab', measure: 'Measurements & Instrumentation Lab' }
const LAB_SHORT: Record<EeeLab, string> = { circuits: 'Circuits', machines: 'Machines', pe: 'Power Electronics', control: 'Control', power: 'Power Systems', measure: 'Measurements' }
const LabIcon = ({ lab, size = 15 }: { lab: EeeLab; size?: number }) => lab === 'circuits' ? <CircuitBoard size={size} /> : lab === 'machines' ? <Cog size={size} /> : lab === 'pe' ? <Cpu size={size} /> : lab === 'control' ? <Waypoints size={size} /> : lab === 'power' ? <Zap size={size} /> : <Gauge size={size} />
/* labs that run on the shared guided bench, with their topics */
const BENCH: Partial<Record<EeeLab, { defs: BenchDef[]; topics: Record<string, string> }>> = {
  control: { defs: CONTROL, topics: { time: 'Time Response', ess: 'Steady-State Error', stab: 'Stability', freq: 'Frequency Response', comp: 'Compensators', pid: 'PID Control' } },
  power: { defs: POWER, topics: { line: 'Transmission Lines', flow: 'Load Flow', fault: 'Fault Analysis', relay: 'Protection', stab: 'Stability', lfc: 'Frequency Control' } },
  measure: { defs: MEASURE, topics: { bridge: 'Bridges', power: 'Meters & CT', sensor: 'Transducers', instr: 'Data Acquisition' } },
}
/* the experiment dropdown of each lab */
const inLab = (lab: EeeLab, ok: (id: string) => boolean) => EEE_EXPERIMENTS.filter(e => e.lab === lab && ok(e.id)).map(e => e.id)
const FAMILIES: Record<EeeLab, Family[]> = {
  circuits: (Object.keys(CIRC_TOPIC) as (keyof typeof CIRC_TOPIC)[]).map(k => ({ label: CIRC_TOPIC[k], ids: inLab('circuits', id => CDEFS[id]?.topic === k) })),
  pe: PTOPICS.map(k => ({ label: PE_TOPIC[k], ids: inLab('pe', id => PDEFS[id]?.topic === k) })),
  machines: [
    { label: 'DC Machine (Motor)', ids: ['dc-load', 'dc-speed'] }, { label: 'Transformer', ids: ['tf-ocsc', 'tf-load'] }, { label: 'Three Phase Induction Motor', ids: ['im-noload', 'im-blocked', 'im-load'] },
    { label: 'Synchronous Machine', ids: ['sy-reg', 'sy-vcurve'] }, { label: 'Single Phase Induction Motor', ids: ['sp-load'] }, { label: 'Universal Motor', ids: ['um-load'] }],
  ...(Object.fromEntries((['control', 'power', 'measure'] as const).map(l => [l, Object.entries(BENCH[l]!.topics).map(([k, label]) => ({ label, ids: BENCH[l]!.defs.filter(d => d.topic === k).map(d => d.exp.id) }))])) as Record<'control' | 'power' | 'measure', Family[]>),
}
type DocState = { id: string | null; name: string; data: unknown | null; status: 'draft' | 'submitted' | null }
const blankDoc = (): DocState => ({ id: null, name: '', data: null, status: null })
const when = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '')

/* ─────────── artwork ─────────── */
function Tower({ x, s = 1, o = 1 }: { x: number; s?: number; o?: number }) {
  return (
    <g transform={`translate(${x} ${150 - 170 * s}) scale(${s})`} opacity={o} stroke="#020617" strokeWidth="2" fill="none">
      <path d="M-14 170L-4 40H4L14 170M-11 140H11M-8 100H8M-6 70H6M-11 140L8 100M11 140L-8 100M-8 100L6 70M8 100L-6 70" />
      <path d="M-34 52H34M-26 74H26M-4 40V30H4V40" /><path d="M-34 52l8 22M34 52l-8 22" />
    </g>
  )
}
function HeroArt() {
  return (
    <svg className="em-hero-art" viewBox="0 0 420 150" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="emSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1e3a8a" stopOpacity="0" /><stop offset=".55" stopColor="#c2410c" stopOpacity=".55" /><stop offset="1" stopColor="#fb923c" stopOpacity=".9" /></linearGradient>
        <radialGradient id="emSun" cx="50%" cy="100%" r="60%"><stop offset="0" stopColor="#fde68a" stopOpacity=".9" /><stop offset="1" stopColor="#fb923c" stopOpacity="0" /></radialGradient>
        <linearGradient id="emFade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".25" stopColor="#fff" stopOpacity="1" /><stop offset=".8" stopColor="#fff" stopOpacity="1" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="emMask"><rect width="420" height="150" fill="url(#emFade)" /></mask>
      </defs>
      <g mask="url(#emMask)">
        <rect width="420" height="150" fill="url(#emSky)" />
        <ellipse cx="230" cy="150" rx="120" ry="60" fill="url(#emSun)" />
        <g stroke="#020617" fill="none">
          <Tower x={70} s={0.7} /><Tower x={190} s={0.95} /><Tower x={320} s={0.8} /><Tower x={400} s={0.55} />
          {[0, 1].map(i => <path key={i} d={`M0 ${48 + i * 18}Q70 ${68 + i * 18} 70 ${42 + i * 18}Q130 ${70 + i * 16} 190 ${30 + i * 21}Q255 ${68 + i * 18} 320 ${42 + i * 18}Q360 ${62 + i * 14} 420 ${52 + i * 12}`} strokeWidth=".8" opacity=".9" />)}
        </g>
      </g>
    </svg>
  )
}
function ModuleArt({ kind }: { kind: EeeLab }) {
  if (kind === 'circuits') return <CircuitsArt />
  if (kind === 'machines') return <MachinesArt />
  if (kind === 'pe') return <PeArt />
  if (kind === 'control') return <ControlArt />
  if (kind === 'power') return <PowerArt />
  return <MeasureArt />
}

/* ═══════════════════════════ page ═══════════════════════════ */
/** practice: My Colleges → EEE Virtual Labs (free practice and own designs, saved for the student only).
    experiments: Intern Projects → Intern Project EEE (each experiment submitted for evaluation). */
const EeeVirtualLabs = ({ mode = 'practice' }: { mode?: 'practice' | 'experiments' }) => {
  const isExp = mode === 'experiments'
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = useCallback((path: string, init: RequestInit = {}) =>
    fetch(`${baseURL}/api/institute/ece-labs${path}`, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers || {}) } })
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || j.success === false) throw new Error(j.message || 'Something went wrong'); return j }), [baseURL, token])

  const [view, setView] = useState<View>('overview')
  const [pickMod, setPickMod] = useState<EeeLab | null>(null)
  const [full, setFull] = useState(false)
  const [design, setDesign] = useState(false)
  const [expId, setExpId] = useState('ck-thevenin')
  const [doc, setDoc] = useState<DocState>(blankDoc())
  const [wsKey, setWsKey] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [briefOpen, setBriefOpen] = useState(false)
  const [designs, setDesigns] = useState<Design[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)
  const [ask, setAsk] = useState<null | { submit: boolean }>(null)
  const [nameVal, setNameVal] = useState('')
  const labRef = useRef<MachinesHandle>(null)

  const lab: EeeLab | null = LIVE.includes(view as EeeLab) ? (view as EeeLab) : null
  const exp = lab ? (eeeExp(expId)?.lab === lab ? eeeExp(expId)! : EEE_EXPERIMENTS.find(e => e.lab === lab)!) : null

  const load = useCallback(() => {
    if (!token) return
    api(`/designs?labs=${Object.values(LAB_OF).join(',')}&kind=${isExp ? 'experiment' : 'practice'}`).then(j => setDesigns((j.data || []).filter((d: Design) => d.lab in LAB_FROM))).catch(() => setDesigns([]))
  }, [api, token, isExp])
  useEffect(load, [load])
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 4000); return () => clearTimeout(t) }, [flash])

  // Intern Project EEE: submitted experiments; EEE Virtual Labs: experiments practised (saved at least once)
  const completed = useMemo(() => new Set((designs || []).filter(d => (!isExp || d.status === 'submitted') && eeeExp(d.experimentId)).map(d => d.experimentId)), [designs, isExp])
  const started = useMemo(() => new Set((designs || []).filter(d => eeeExp(d.experimentId)).map(d => d.experimentId)), [designs])
  const doneWord = isExp ? 'submitted' : 'practised'
  /** Intern Project EEE: list filters, and how many students submitted each experiment */
  const [labFilter, setLabFilter] = useState<'all' | EeeLab>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'wip' | 'done'>('all')
  const [query, setQuery] = useState('')
  const [counts, setCounts] = useState<Record<string, { completed: number }>>({})
  const loadCounts = useCallback(() => {
    if (!token || !isExp) return
    const items = EEE_EXPERIMENTS.map(e => ({ id: e.id, title: e.title, lab: LAB_NAME[e.lab] }))
    api('/catalog', { method: 'POST', body: JSON.stringify({ items, images: false }) }).then(j => setCounts(j.data || {})).catch(() => undefined)
  }, [api, token, isExp])
  useEffect(loadCounts, [loadCounts])
  const stateOf = (id: string) => completed.has(id) ? 'done' : started.has(id) ? 'wip' : 'new'
  const shownExps = EEE_EXPERIMENTS.filter(e => (labFilter === 'all' || e.lab === labFilter) && (statusFilter === 'all' || stateOf(e.id) === statusFilter) && (!query.trim() || `${e.title} ${e.short || ''} ${e.aim}`.toLowerCase().includes(query.trim().toLowerCase())))
  const pct = Math.round((completed.size / EEE_EXPERIMENTS.length) * 100)
  const nextUp = EEE_EXPERIMENTS.filter(e => !completed.has(e.id)).slice(0, 3)

  const confirmLeave = async () => !dirty || mxConfirm({ title: 'Leave without saving?', message: 'You have unsaved changes in this experiment. If you leave now, they will be lost.', confirmText: 'Leave without saving', cancelText: 'Keep working', tone: 'warn' })
  const openExperiment = async (e: EeeExperiment) => {
    // Intern Project EEE: continue the student's own attempt
    const mine = isExp ? (designs || []).find(d => d.experimentId === e.id) : undefined
    if (mine) { openDesign(mine); return }
    if (lab && !(await confirmLeave())) return
    if (!lab) toggleFull(true)
    setDesign(false); setExpId(e.id); setDoc(blankDoc()); setView(e.lab); setPickMod(e.lab); setWsKey(k => k + 1); setDirty(false); setBriefOpen(false)
  }
  /* use the whole monitor where the browser allows it (phones without it still get the full-window layout) */
  const toggleFull = (v: boolean) => {
    setFull(v)
    if (v) document.documentElement.requestFullscreen?.().catch(() => undefined)
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined)
  }
  useEffect(() => () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined) }, [])
  const openOwn = async (k: EeeLab) => {
    if (lab && !(await confirmLeave())) return
    if (!lab) toggleFull(true)
    setDesign(true); setDoc(blankDoc()); setView(k); setPickMod(k); setWsKey(x => x + 1); setDirty(false); setBriefOpen(false); window.scrollTo({ top: 0 })
  }
  const closeOwn = async () => { if (!(await confirmLeave())) return; setDesign(false); setDoc(blankDoc()); setWsKey(x => x + 1); setDirty(false) }
  const switchExp = (id: string) => { const x = eeeExp(id); if (x) openExperiment(x) }
  const bench = lab && exp ? BENCH[lab] || (MACHINES_X.some(d => d.exp.id === exp.id) ? { defs: MACHINES_X } : null) : null
  useEffect(() => {
    if (!full) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !briefOpen) toggleFull(false) }
    /* leaving the browser's full screen (Esc, F11) also closes the lab's full-screen layout */
    const onFs = () => { if (!document.fullscreenElement) setFull(false) }
    window.addEventListener('keydown', onKey); document.addEventListener('fullscreenchange', onFs)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); document.removeEventListener('fullscreenchange', onFs) }
  }, [full, briefOpen])
  useEffect(() => {
    if (!briefOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setBriefOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [briefOpen])
  const switchView = async (v: View) => { if (lab && v !== lab && !(await confirmLeave())) return; if (LIVE.includes(v as EeeLab)) { if (!lab) toggleFull(true) } else if (full) toggleFull(false); if (design) { setDesign(false); setDoc(blankDoc()); setWsKey(k => k + 1) } setView(v); setDirty(false); if (LIVE.includes(v as EeeLab) && eeeExp(expId)?.lab !== v) { setExpId(EEE_EXPERIMENTS.find(e => e.lab === v)!.id); setDoc(blankDoc()); setWsKey(k => k + 1) } setPickMod(v !== 'work' && v !== 'overview' ? v : null); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const openModule = (k: EeeLab) => { if (view !== k) switchView(k) }
  const openDesign = async (d: Design) => {
    if (lab && !(await confirmLeave())) return
    try {
      if (!lab) toggleFull(true)
      setBusy(true)
      const j = await api(`/designs/${d._id}`)
      const data = j.design?.data ? JSON.parse(j.design.data) : null
      setDesign(d.experimentId === DESIGN_ID)
      if (eeeExp(d.experimentId)) setExpId(d.experimentId)
      setDoc({ id: d._id, name: d.name, data, status: d.status })
      setView(LAB_FROM[d.lab]); setPickMod(LAB_FROM[d.lab]); setWsKey(k => k + 1); setDirty(false)
    } catch (e) { if (!lab) toggleFull(false); setFlash({ ok: false, text: (e as Error).message }) } finally { setBusy(false) }
  }
  const remove = async (d: Design) => {
    if (!(await mxConfirm({ title: 'Delete this work?', message: `“${d.name}” will be permanently deleted. This can't be undone.`, confirmText: 'Delete', tone: 'danger' }))) return
    try { await api(`/designs/${d._id}`, { method: 'DELETE' }); setDesigns(ds => (ds || []).filter(x => x._id !== d._id)); setFlash({ ok: true, text: 'Deleted' }) } catch (e) { setFlash({ ok: false, text: (e as Error).message }) }
  }
  const save = async (submit: boolean, name?: string) => {
    if (!lab || !exp) return
    const snap = labRef.current?.snapshot()
    if (!snap) return
    if (submit && snap.done < snap.total && !(await mxConfirm({ title: 'Submit incomplete experiment?', message: `Only ${snap.done} of ${snap.total} objectives are complete. You can keep working, or submit it as it is.`, confirmText: 'Submit anyway', cancelText: 'Keep working', tone: 'warn' }))) return
    if (!doc.id && !name) { setNameVal(design ? 'My own design' : exp.title); setAsk({ submit }); return }
    try {
      setBusy(true)
      const body = { lab: LAB_OF[lab], name: (name || doc.name).slice(0, 120), experimentId: design ? DESIGN_ID : exp.id, kind: isExp ? 'experiment' : 'practice', data: snap.data, results: snap.results, status: submit && isExp ? 'submitted' : (doc.status || 'draft') }
      const j = doc.id ? await api(`/designs/${doc.id}`, { method: 'PUT', body: JSON.stringify(body) }) : await api('/designs', { method: 'POST', body: JSON.stringify(body) })
      setDoc(d => ({ ...d, id: j.design?._id || d.id, name: body.name, status: body.status as 'draft' | 'submitted' }))
      setDirty(false); setFlash({ ok: true, text: submit ? (design ? 'Design submitted' : 'Experiment submitted') : 'Saved' }); load(); if (submit) loadCounts()
    } catch (e) { setFlash({ ok: false, text: (e as Error).message }) } finally { setBusy(false) }
  }

  const MODULES: { k: EeeLab; sub: string }[] = [
    { k: 'circuits', sub: 'DC, AC, Network Theorems, Transient Analysis' },
    { k: 'machines', sub: 'DC, Induction, Synchronous & Special Machines' },
    { k: 'pe', sub: 'Rectifiers, Inverters, Choppers, AC Voltage Control' },
    { k: 'control', sub: 'System Modeling, Time & Frequency Response' },
    { k: 'power', sub: 'Load Flow, Fault Analysis, Stability, Protection' },
    { k: 'measure', sub: 'Meters, Transducers, DAQ and Signal Conditioning' },
  ]
  const labDesigns = (designs || []).filter(d => !lab || d.lab === LAB_OF[lab])
  const studentName = (user as { fullName?: string } | undefined)?.fullName
  const LAB_SUB: Record<EeeLab, string> = { circuits: 'Design, simulate and analyse DC, AC and network circuits.', machines: 'Study, simulate and analyse the performance of DC machines, transformers and induction motors.', pe: 'Design, simulate and analyse converters, inverters, choppers and AC voltage controllers.', control: 'Study the time response, stability, frequency response and tuning of control systems.', power: 'Analyse transmission lines, load flow, faults, protection and stability.', measure: 'Practise bridges, meter calibration, transducers and data acquisition.' }
  const LAB_CHK: Record<EeeLab, string[]> = { circuits: ['Build Circuits', 'Run Simulations', 'Analyze Results'], machines: ['Virtual Setup', 'Live Measurements', 'Performance Analysis'], pe: ['Converter Circuits', 'Real-time Waveforms', 'Performance Analysis'], control: ['Live Responses', 'Stability Analysis', 'Controller Tuning'], power: ['Line Models', 'Fault Studies', 'Protection'], measure: ['Bridge Balancing', 'Transducers', 'Error Analysis'] }
  const titleWords = lab ? LAB_NAME[lab].split(' ') : []

  return (
    <div className="mx-page em-hub">
      <MechStyles />
      <style>{EEE_CSS}</style>
      <MxDialogHost />

      {/* ── hero (main screen and My Work only; a lab uses its own header bar) ── */}
      {!lab && <header className="em-hero">
        <div className="em-hero-l">
          <div className="em-crumb"><Home size={14} /><span>{isExp ? 'Intern Projects' : 'Virtual Labs'}</span><ChevronRight size={13} />
            {view === 'overview' ? <span className="on">Electrical &amp; Electronics Engineering (EEE)</span> : <button className="em-crumb-b" onClick={() => switchView('overview')}>Electrical &amp; Electronics Engineering (EEE)</button>}
            {view !== 'overview' && <><ChevronRight size={13} /><span className="on">{lab ? LAB_NAME[lab] : isExp ? 'My Submissions' : 'My Practice'}</span></>}</div>
          <div className="em-hero-title">
            <Zap size={46} className="em-hero-bolt" strokeWidth={2.2} />
            <div>
              {lab ? <h1>{titleWords.slice(0, -1).join(' ')} <em>{titleWords[titleWords.length - 1]}</em></h1> : isExp ? <h1>Intern Project <em>EEE</em></h1> : <h1>EEE <em>Virtual Labs</em></h1>}
              <p>{lab ? LAB_SUB[lab] : isExp ? 'Do each EEE experiment yourself: run it, record your readings, answer the questions and submit it for evaluation.' : view === 'work' ? 'Your saved practice across all EEE labs. Only you can see it.' : 'Choose a lab below to start practising — simulate and analyse circuits, machines, power electronics and power systems.'}</p>
            </div>
          </div>
        </div>
        <HeroArt />
        <div className="em-hero-r">
          <ul className="em-hero-chk">
            {(lab ? LAB_CHK[lab] : isExp ? ['Run the experiment', 'Record your readings', 'Submit for evaluation'] : ['Interactive Simulation', 'Real-time Measurements', 'Industry-grade Experiments']).map(x => <li key={x}><CheckCircle2 size={17} /> {x}</li>)}
          </ul>
          <button className={`em-work-b${view === 'work' ? ' on' : ''}`} onClick={() => switchView(view === 'work' ? 'overview' : 'work')}>
            <FolderOpen size={14} /> {isExp ? 'My Submissions' : 'My Practice'}{designs && designs.length > 0 && <b>{designs.length}</b>}
            <span className="em-work-p">{completed.size}/{EEE_EXPERIMENTS.length} {doneWord}</span>
          </button>
        </div>
      </header>}

      {!lab && <div className={`em-mode${isExp ? ' is-exp' : ''}`}>
        {isExp ? <Award size={18} /> : <Dumbbell size={18} />}
        <span>{isExp
          ? <><b>Experiments for evaluation.</b> Open an experiment, complete its objectives and press <b>Submit</b>. Your work is listed under My Submissions.</>
          : <><b>Lab practice.</b> Try any experiment as often as you like, or design your own. Nothing here is submitted or graded.</>}</span>
        {isExp
          ? <Link to="/student/mini-projects-eee">Want to practise first? EEE Virtual Labs <ArrowRight size={14} /></Link>
          : <Link to="/student/intern-projects-eee">Submit for evaluation: Intern Project EEE <ArrowRight size={14} /></Link>}
      </div>}

      {/* ── Intern Project EEE: the experiment list ── */}
      {isExp && !lab && <div className="em-iptabs" role="tablist">
        <button role="tab" aria-selected={view === 'overview'} className={view === 'overview' ? 'on' : ''} onClick={() => switchView('overview')}><FlaskConical size={16} /> Experiments <small>{EEE_EXPERIMENTS.length}</small></button>
        <button role="tab" aria-selected={view === 'work'} className={view === 'work' ? 'on' : ''} onClick={() => switchView('work')}><FolderOpen size={16} /> My Submissions {!!designs?.length && <small>{designs.length}</small>}</button>
      </div>}
      {isExp && !lab && flash && <div className={`mx-flash${flash.ok ? ' ok' : ''}`}>{flash.ok ? <CheckCircle2 size={15} /> : '⚠'} {flash.text}</div>}
      {isExp && view === 'overview' && <>
        <div className="em-ipbar">
          <b>All experiments</b><small>{shownExps.length}</small>
          <label><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search experiments…" aria-label="Search experiments" /></label>
          <select value={labFilter} onChange={e => setLabFilter(e.target.value as typeof labFilter)} aria-label="Filter by lab">
            <option value="all">All labs</option>{LIVE.map(k => <option key={k} value={k}>{LAB_NAME[k]}</option>)}
          </select>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="Filter by status">
            <option value="all">All statuses</option><option value="new">Not started</option><option value="wip">In progress</option><option value="done">Submitted</option>
          </select>
        </div>
        {designs === null ? <div className="em-empty"><Loader2 className="spin" size={16} /> Loading…</div> : <div className="em-iplist">
          {shownExps.map(e => {
            const st = stateOf(e.id), n = counts[e.id]?.completed || 0
            return (
              <div key={e.id} className="em-ip">
                <span className="em-ip-art"><ExpIcon id={e.id} /></span>
                <div className="em-ip-main">
                  <h4>{e.title}</h4>
                  <div className="em-ip-tags"><span><LabIcon lab={e.lab} size={12} /> {LAB_NAME[e.lab]}</span><span className={`lv ${e.level.toLowerCase()}`}>{e.level}</span></div>
                  <p>{e.aim}</p>
                  <small><Users size={13} /> {n ? <><b>{n}</b> {n === 1 ? 'student' : 'students'} submitted</> : 'No one has submitted this yet'}</small>
                </div>
                <div className="em-ip-col"><Clock size={16} /><div><small>Duration</small><b>{e.minutes} min</b></div></div>
                <div className="em-ip-col"><Award size={16} /><div><small>Status</small><b className={`st-${st}`}>{st === 'done' ? 'Submitted' : st === 'wip' ? 'In progress' : 'Not started'}</b></div></div>
                <button className={`em-hb${st === 'done' ? '' : ' or'}`} disabled={busy} onClick={() => openExperiment(e)}>{st === 'done' ? 'View experiment' : st === 'wip' ? 'Continue' : 'Start experiment'} <ArrowRight size={14} /></button>
              </div>
            )
          })}
          {!shownExps.length && <div className="em-empty">No experiments match. Try another search, lab or status.</div>}
        </div>}
      </>}

      {/* ── lab modules (practice main screen) ── */}
      {!isExp && view === 'overview' && <>
      <div className="em-sec-h"><h2>Choose a lab</h2><span>{LIVE.length} of {MODULES.length} labs available · {EEE_EXPERIMENTS.length} experiments</span></div>
      <div className="em-mods" aria-label="EEE lab modules">
        {MODULES.map(m => {
          const on = pickMod === m.k, n = EEE_EXPERIMENTS.filter(e => e.lab === m.k).length
          const sub = EEE_EXPERIMENTS.filter(e => e.lab === m.k && completed.has(e.id)).length
          return (
            <button key={m.k} className={`em-mod${on ? ' on' : ''}`} onClick={() => openModule(m.k)}>
              <span className="em-mod-art"><ModuleArt kind={m.k} /></span>
              <b>{LAB_NAME[m.k]}</b>
              <small>{m.sub}</small>
              <span className="em-mod-cta">{n} experiments{sub > 0 && ` · ${sub} practised`}<i>Open Lab <ArrowRight size={13} /></i></span>
            </button>
          )
        })}
      </div>

      <div className="em-own">
        <PenTool size={26} />
        <div><b>Design your own experiment</b><small>Put motors, meters, supplies and loads on a bench, or draw a circuit. Wire it, run it, then try faults such as a short circuit or a broken wire.</small></div>
        <button className="em-hb own" onClick={() => openOwn('circuits')}>Circuit sheet</button>
        <button className="em-hb or" onClick={() => openOwn('machines')}>Equipment bench <ArrowRight size={14} /></button>
      </div>

      {!lab && flash && <div className={`mx-flash${flash.ok ? ' ok' : ''}`}>{flash.ok ? <CheckCircle2 size={15} /> : '⚠'} {flash.text}</div>}
      </>}

      {/* ── lab workspace ── */}
      {lab && exp && (
        <section className={`em-lab${full ? ' full' : ''}`} aria-label={LAB_NAME[lab]}>
          <div className="em-labbar">
            <div className="em-labbar-l">
              <button className="em-hb sm" onClick={() => switchView('overview')} title={isExp ? 'Back to the experiments' : 'Back to all EEE labs'}><ArrowLeft size={14} /> {isExp ? 'All experiments' : 'All labs'}</button>
              <LabIcon lab={lab} size={19} />
              <b>{LAB_NAME[lab]}</b>
              <span className="em-labbar-exp">{design ? 'Design your own' : <>{exp.level} · {exp.minutes} min · {EEE_EXPERIMENTS.filter(e => e.lab === lab).length} experiments</>}</span>
              {doc.id && <span className="em-docname"><FolderOpen size={12} /> {doc.name}{doc.status === 'submitted' && <em>Submitted</em>}</span>}
              {dirty && <span className="em-dirty">Unsaved changes</span>}
            </div>
            <div className="em-labbar-r">
              <ExperimentMenu key={lab} families={FAMILIES[lab]} icon={<LabIcon lab={lab} />} expId={design ? null : exp.id} done={completed} doneText={isExp ? 'Submitted' : 'Practised'} onPick={switchExp} />
              {design ? !isExp && <button className="em-hb" onClick={closeOwn}><ArrowLeft size={14} /> Experiments</button>
                : !isExp && <button className="em-hb own" onClick={() => openOwn(lab)} title="Build any experiment yourself, run it and try faults"><PenTool size={14} /> Design your own</button>}
              <button className="em-hb" onClick={() => save(false)} disabled={busy}>{busy ? <Loader2 size={14} className="spin" /> : <Save size={14} />} Save</button>
              {isExp && <button className="em-hb or" onClick={() => save(true)} disabled={busy}><Send size={14} /> Submit</button>}
              <button className="em-hb ic" onClick={() => toggleFull(!full)} title={full ? 'Exit full screen' : 'Full screen'}>{full ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
            </div>
          </div>
          {flash && <div className={`mx-flash${flash.ok ? ' ok' : ''}`} style={{ margin: '0 0 10px' }}>{flash.ok ? <CheckCircle2 size={15} /> : '⚠'} {flash.text}</div>}
          {design
            ? <Suspense fallback={<div className="em-empty"><Loader2 className="spin" size={16} /> Opening your workspace…</div>}><OwnLab key={`d${wsKey}`} ref={labRef} lab={lab} initial={doc.data as OwnDoc | null} onDirty={() => setDirty(true)} /></Suspense>
            : bench
            ? <BenchLab key={`b${wsKey}`} ref={labRef} exp={exp} defs={bench.defs} labName={LAB_NAME[lab]} initial={doc.data as PDoc | null} studentName={studentName}
              onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} onSave={() => save(false)} />
            : lab === 'pe'
            ? <PeLab key={`p${wsKey}`} ref={labRef} exp={exp} initial={doc.data as PDoc | null} studentName={studentName}
              onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} onSave={() => save(false)} onSwitchExp={switchExp} />
            : lab === 'circuits'
            ? <CircuitsLab key={`c${wsKey}`} ref={labRef} exp={exp} initial={doc.data as CircDoc | null} studentName={studentName}
              onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} onSave={() => save(false)} />
            : <MachinesLab key={`m${wsKey}`} ref={labRef} exp={exp} initial={doc.data as MachDoc | null} studentName={studentName}
              onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} onSave={() => save(false)} onSwitchExp={switchExp} />}
        </section>
      )}

      {/* ── progress + saved work ── */}
      {view !== 'work' && (!isExp || lab) && (
        <div className="em-foot">
          <div className="em-card em-prog-card">
            <h3><Target size={15} /> My Lab Progress</h3>
            <div className="em-prog-in">
              <div className="em-ring" style={{ background: `conic-gradient(#22c55e ${pct * 3.6}deg, rgba(148,163,184,.18) 0)` }}><span>{pct}%</span></div>
              <div>
                <b>{completed.size} / {EEE_EXPERIMENTS.length} experiments {doneWord}</b>
                <div className="em-next">{nextUp.length ? nextUp.map(e => <button key={e.id} onClick={() => openExperiment(e)}><ArrowRight size={12} /> {e.title}</button>) : <span>All experiments {doneWord} 🎉</span>}</div>
              </div>
            </div>
          </div>
          <div className="em-card">
            <h3><FolderOpen size={15} /> {lab ? `Your saved ${LAB_SHORT[lab]} work` : 'Your saved practice'}</h3>
            {designs === null ? <div className="em-empty"><Loader2 className="spin" size={16} /> Loading…</div>
              : labDesigns.length ? <WorkTable practice={!isExp} designs={labDesigns.slice(0, 5)} onOpen={openDesign} onDelete={remove} />
                : <div className="em-empty">Nothing saved yet. Run an experiment and press <b>Save</b> — your readings, wiring and answers are kept.</div>}
          </div>
        </div>
      )}

      {view === 'work' && (
        <div className="em-card">
          <h3><FolderOpen size={15} /> {isExp ? 'My experiments & submissions' : 'My saved practice'}</h3>
          {designs === null ? <div className="em-empty"><Loader2 className="spin" size={16} /> Loading…</div>
            : designs.length ? <WorkTable practice={!isExp} designs={designs} onOpen={openDesign} onDelete={remove} />
              : <div className="em-empty">{isExp ? 'Nothing yet. Open an experiment, then press Save or Submit.' : 'Nothing saved yet. Open a lab and press Save.'}</div>}
        </div>
      )}

      {lab && exp && !design && <>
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
            <div className="mx-guide-sec"><div className="mx-guide-t"><Activity size={13} /> Precautions</div>
              <ul className="mx-theory">{exp.precautions.map(p => <li key={p}>{p}</li>)}</ul>
            </div>
          </div>
        </aside>
      </>}

      {ask && (
        <div className="mx-modal" onClick={() => setAsk(null)}>
          <form className="mx-modal-b" onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); if (nameVal.trim()) { const s = ask.submit; setAsk(null); save(s, nameVal.trim()) } }}>
            <h3>{ask.submit ? 'Submit experiment' : 'Save experiment'}</h3>
            <label>Name<input autoFocus value={nameVal} maxLength={120} onChange={e => setNameVal(e.target.value)} /></label>
            <div className="mx-acts"><button type="button" className="mx-btn ghost" onClick={() => setAsk(null)}>Cancel</button><button className="mx-btn" disabled={!nameVal.trim()}>{ask.submit ? 'Submit' : 'Save'}</button></div>
          </form>
        </div>
      )}
    </div>
  )
}
export default EeeVirtualLabs

function WorkTable({ practice, designs, onOpen, onDelete }: { practice?: boolean; designs: Design[]; onOpen: (d: Design) => void; onDelete: (d: Design) => void }) {
  return (
    <div className="em-scroll">
      <table className="em-tbl em-work">
        <thead><tr><th>Name</th><th>Lab</th><th>Experiment</th>{!practice && <th>Status</th>}<th>Updated</th><th /></tr></thead>
        <tbody>{designs.map(d => (
          <tr key={d._id}>
            <td><b>{d.name}</b>{d.results && <small>{d.results.split('\n')[0]}</small>}</td>
            <td>{LAB_NAME[LAB_FROM[d.lab]] || d.lab}</td>
            <td>{d.experimentId === DESIGN_ID ? 'Own design' : eeeExp(d.experimentId)?.title || '—'}</td>
            {!practice && <td><span className={`mx-st ${d.status}`}>{d.status === 'submitted' ? 'Submitted' : 'In progress'}</span></td>}
            <td>{when(d.updatedAt)}</td>
            <td className="r"><button className="em-hb sm" onClick={() => onOpen(d)}>Open</button><button className="x" onClick={() => onDelete(d)} title="Delete"><Trash2 size={14} /></button></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}
