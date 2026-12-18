/* Mechanical Engineering Virtual Labs — dashboard (lab modules, progress, next experiments, saved work)
   and the CAD Design / Machine Simulation workspaces. Designs are saved to the same per-student
   lab-design store as the ECE labs (lab = 'mech-cad' | 'mech-sim'). */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, FolderOpen, Loader2, Lock, Save, Send, Trash2, Cog, BookOpen, ListOrdered, X, Target, Box, Flame, Drill } from 'lucide-react'
import { useAuthContext } from '@/context/useAuthContext'
import CadLab, { type CadDoc, type CadHandle } from './CadLab'
import MachineSimLab, { type SimHandle } from './MachineSimLab'
import { MECH_EXPERIMENTS, mechExp, type MechExperiment, type MechLab } from './experiments'
import type { SimConfig } from './sim/engine'
import { gearOutline } from './cad/geom'
import MechStyles from './MechStyles'
import { MxDialogHost, mxConfirm } from './MxDialog'

type View = 'overview' | 'cad' | 'sim' | 'thermal' | 'cnc' | 'work'
type SaveLab = 'mech-cad' | 'mech-sim'
interface Design { _id: string; lab: SaveLab; name: string; experimentId: string; status: 'draft' | 'submitted'; results?: string; updatedAt: string; submittedAt?: string | null }

const LAB_OF: Record<MechLab, SaveLab> = { cad: 'mech-cad', sim: 'mech-sim' }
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
function ModuleArt({ kind }: { kind: 'cad' | 'sim' | 'thermal' | 'cnc' }) {
  if (kind === 'cad') return (
    <svg viewBox="0 0 200 110" className="mx-mod-art cad">
      <defs><pattern id="bp" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#1e40af" strokeWidth=".5" opacity=".6" /></pattern></defs>
      <rect width="200" height="110" fill="#0b1e46" /><rect width="200" height="110" fill="url(#bp)" />
      <path d="M50 78l40-20 60 30-40 20z" fill="#cbd5e1" stroke="#0f172a" /><path d="M50 78v-10l40-20v10z" fill="#94a3b8" stroke="#0f172a" /><path d="M90 48v10l60 30v-10z" fill="#e2e8f0" stroke="#0f172a" />
      <path d="M78 52V24l26 13v28z" fill="#cbd5e1" stroke="#0f172a" /><path d="M78 24l12-6 26 13-12 6z" fill="#e2e8f0" stroke="#0f172a" /><ellipse cx="91" cy="38" rx="6" ry="8" fill="#334155" />
      <path d="M140 20h36M140 20v6M176 20v6" stroke="#93c5fd" strokeWidth="1" /><text x="158" y="16" fill="#93c5fd" fontSize="8" textAnchor="middle">48.00</text>
    </svg>
  )
  if (kind === 'sim') return (
    <svg viewBox="0 0 200 110" className="mx-mod-art">
      <rect width="200" height="110" fill="#111827" />
      <g className="spin-a" style={{ transformOrigin: '72px 58px' }}><path transform="translate(72 58)" d={gearD(2.2, 24)} fill="#94a3b8" stroke="#1f2937" /><circle cx="72" cy="58" r="7" fill="#1f2937" /></g>
      <g className="spin-b2" style={{ transformOrigin: `${72 + 2.2 * 20}px 58px` }}><path transform={`translate(${72 + 2.2 * 20} 58) rotate(11.25)`} d={gearD(2.2, 16)} fill="#cbd5e1" stroke="#1f2937" /><circle cx={72 + 2.2 * 20} cy="58" r="5" fill="#1f2937" /></g>
      <rect x="10" y="40" width="26" height="36" rx="5" fill="#2563eb" /><rect x="36" y="55" width="12" height="6" fill="#64748b" />
    </svg>
  )
  if (kind === 'thermal') return (
    <svg viewBox="0 0 200 110" className="mx-mod-art">
      <defs><linearGradient id="th" x1="0" x2="1"><stop offset="0" stopColor="#1d4ed8" /><stop offset=".35" stopColor="#22d3ee" /><stop offset=".6" stopColor="#facc15" /><stop offset=".85" stopColor="#f97316" /><stop offset="1" stopColor="#dc2626" /></linearGradient></defs>
      <rect width="200" height="110" fill="#0f172a" />
      <path d="M30 80c20-40 50-50 80-40s50 10 60-10v60H30z" fill="url(#th)" opacity=".95" />
      {[0, 1, 2, 3].map(i => <path key={i} d={`M20 ${30 + i * 12}c40 -10 80 10 160 -4`} fill="none" stroke="#e2e8f0" strokeWidth=".8" opacity=".5" />)}
    </svg>
  )
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art">
      <rect width="200" height="110" fill="#1c1917" />
      <rect x="40" y="70" width="120" height="30" fill="#a8a29e" stroke="#44403c" /><path d="M40 70l14-10h120l-14 10z" fill="#d6d3d1" stroke="#44403c" />
      <rect x="92" y="10" width="16" height="30" fill="#78716c" /><path d="M95 40h10v18l-5 6-5-6z" fill="#e7e5e4" stroke="#44403c" />
      {[0, 1, 2, 3, 4].map(i => <line key={i} x1="100" y1="64" x2={85 + i * 8} y2={52 + (i % 2) * 6} stroke="#fb923c" strokeWidth="1.2" />)}
    </svg>
  )
}

/* ═══════════════════════════ page ═══════════════════════════ */
const MechVirtualLabs = () => {
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = useCallback((path: string, init: RequestInit = {}) =>
    fetch(`${baseURL}/api/institute/ece-labs${path}`, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers || {}) } })
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || j.success === false) throw new Error(j.message || 'Something went wrong'); return j }), [baseURL, token])

  const [view, setView] = useState<View>('overview')
  const [expId, setExpId] = useState<Record<MechLab, string>>({ cad: 'cad-bevel', sim: 'sim-idler' })
  const [docs, setDocs] = useState<Record<MechLab, { id: string | null; name: string; data: unknown | null; status: 'draft' | 'submitted' | null }>>({
    cad: { id: null, name: '', data: null, status: null }, sim: { id: null, name: '', data: null, status: null },
  })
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

  const lab: MechLab | null = view === 'cad' || view === 'sim' ? view : null
  const exp = lab ? mechExp(expId[lab])! : null

  const load = useCallback(() => {
    if (!token) return
    api('/designs?labs=mech-cad,mech-sim').then(j => setDesigns((j.data || []).filter((d: Design) => d.lab === 'mech-cad' || d.lab === 'mech-sim'))).catch(() => setDesigns([]))
  }, [api, token])
  useEffect(load, [load])
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 4000); return () => clearTimeout(t) }, [flash])

  const completed = useMemo(() => new Set((designs || []).filter(d => d.status === 'submitted').map(d => d.experimentId)), [designs])
  const pct = Math.round((completed.size / MECH_EXPERIMENTS.length) * 100)
  const nextUp = MECH_EXPERIMENTS.filter(e => !completed.has(e.id)).slice(0, 3)

  const confirmLeave = async () => !dirty || mxConfirm({ title: 'Leave without saving?', message: 'You have unsaved changes in this workspace. If you leave now, they will be lost.', confirmText: 'Leave without saving', cancelText: 'Keep working', tone: 'warn' })
  const openExperiment = async (e: MechExperiment) => {
    if (lab && !(await confirmLeave())) return
    setExpId(x => ({ ...x, [e.lab]: e.id }))
    setDocs(d => ({ ...d, [e.lab]: { id: null, name: '', data: null, status: null } }))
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
  const switchView = async (v: View) => { if (lab && v !== lab && !(await confirmLeave())) return; setView(v); setDirty(false) }
  const openDesign = async (d: Design) => {
    if (lab && !(await confirmLeave())) return
    try {
      setBusy(true)
      const j = await api(`/designs/${d._id}`)
      const l: MechLab = d.lab === 'mech-cad' ? 'cad' : 'sim'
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
    const snap = lab === 'cad' ? cadRef.current?.snapshot() : simRef.current?.snapshot()
    if (!snap) return
    if (submit && snap.done < snap.total && !(await mxConfirm({ title: 'Submit incomplete experiment?', message: `Only ${snap.done} of ${snap.total} checklist items are complete. You can keep working, or submit it as it is.`, confirmText: 'Submit anyway', cancelText: 'Keep working', tone: 'warn' }))) return
    const cur = docs[lab]
    if (!cur.id && !name) { setNameVal(exp.title); setAsk({ submit }); return }
    try {
      setBusy(true)
      const body = { lab: LAB_OF[lab], name: (name || cur.name).slice(0, 120), experimentId: exp.id, data: snap.data, results: snap.results, status: submit ? 'submitted' : (cur.status || 'draft') }
      const j = cur.id ? await api(`/designs/${cur.id}`, { method: 'PUT', body: JSON.stringify(body) }) : await api('/designs', { method: 'POST', body: JSON.stringify(body) })
      setDocs(d => ({ ...d, [lab]: { id: j.design?._id || cur.id, name: body.name, data: cur.data, status: body.status as 'draft' | 'submitted' } }))
      setDirty(false); setFlash({ ok: true, text: submit ? 'Experiment submitted' : 'Saved' }); load()
    } catch (e) { setFlash({ ok: false, text: (e as Error).message }) } finally { setBusy(false) }
  }

  const TABS: { k: View; label: string; soon?: boolean }[] = [
    { k: 'overview', label: 'Overview' }, { k: 'cad', label: 'CAD Lab' }, { k: 'sim', label: 'Machine Simulation' },
    { k: 'thermal', label: 'Thermal Lab', soon: true }, { k: 'cnc', label: 'Manufacturing Lab', soon: true }, { k: 'work', label: 'My Work' },
  ]
  const MODULES: { k: 'cad' | 'sim' | 'thermal' | 'cnc'; title: string; desc: string; icon: JSX.Element; soon?: boolean }[] = [
    { k: 'cad', title: 'CAD Design Lab', desc: 'Sketch, extrude and revolve parts, design involute gears and build assemblies with drawings.', icon: <Box size={15} /> },
    { k: 'sim', title: 'Machine Simulation Lab', desc: 'Build gear and belt drives, run the motor and analyse speed, torque, power and efficiency.', icon: <Cog size={15} /> },
    { k: 'thermal', title: 'Thermal & CFD Lab', desc: 'Heat transfer, flow and thermal performance studies.', icon: <Flame size={15} />, soon: true },
    { k: 'cnc', title: 'Manufacturing / CNC Lab', desc: 'CAM tool paths, CNC machining and process simulation.', icon: <Drill size={15} />, soon: true },
  ]
  const labDesigns = (designs || []).filter(d => !lab || d.lab === LAB_OF[lab])

  return (
    <div className="mx-page">
      <MechStyles />
      <MxDialogHost />
      {/* ── hero ── */}
      <div className="mx-hero">
        <span className="mx-hero-bg" />
        <div className="mx-hero-txt">
          <span className="mx-eyebrow"><Cog size={12} /> Virtual Labs</span>
          <h1>Mechanical Engineering <em>Virtual Labs</em></h1>
          <p className="mx-hero-tag">Design <i>•</i> Simulate <i>•</i> Analyze <i>•</i> Practice <i>•</i> Report</p>
          <div className="mx-hero-stats">
            <span><b>2</b> live labs</span>
            <span><b>{MECH_EXPERIMENTS.length}</b> guided experiments</span>
            <span>Runs in your browser · no installs</span>
          </div>
        </div>
        <HeroArt />
      </div>

      <nav className="mx-nav">
        {TABS.map(t => (
          <button key={t.k} className={`mx-nav-b${view === t.k ? ' on' : ''}`} onClick={() => switchView(t.k)}>
            {t.label}{t.soon && <small>Soon</small>}{t.k === 'work' && designs && designs.length > 0 && <small className="n">{designs.length}</small>}
          </button>
        ))}
      </nav>

      {!lab && flash && <div className={`mx-flash${flash.ok ? ' ok' : ''}`}>{flash.ok ? <CheckCircle2 size={15} /> : '⚠'} {flash.text}</div>}

      {/* ── overview ── */}
      {view === 'overview' && (
        <>
          <div className="mx-sec-h"><h2>Lab Modules</h2></div>
          <div className="mx-mods">
            {MODULES.map(m => (
              <div key={m.k} className={`mx-mod${m.soon ? ' soon' : ''}`}>
                <div className="mx-mod-img"><ModuleArt kind={m.k} />{m.soon && <span className="mx-soon"><Lock size={11} /> Coming soon</span>}</div>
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
                  <b>{completed.size} / {MECH_EXPERIMENTS.length} experiments submitted</b>
                  <p>Mechanical Engineering</p>
                  <div className="mx-prog-split">
                    <span>CAD {MECH_EXPERIMENTS.filter(e => e.lab === 'cad' && completed.has(e.id)).length}/{MECH_EXPERIMENTS.filter(e => e.lab === 'cad').length}</span>
                    <span>Simulation {MECH_EXPERIMENTS.filter(e => e.lab === 'sim' && completed.has(e.id)).length}/{MECH_EXPERIMENTS.filter(e => e.lab === 'sim').length}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="mx-card">
              <div className="mx-sub">{nextUp.length ? 'Up next' : 'All experiments submitted 🎉'}</div>
              {nextUp.map(e => (
                <div key={e.id} className="mx-next">
                  <span className="ic">{e.lab === 'cad' ? <Box size={15} /> : <Cog size={15} />}</span>
                  <div><b>{e.title}</b><small>{e.lab === 'cad' ? 'CAD Design Lab' : 'Machine Simulation Lab'} · {e.level} · <Clock size={10} /> {e.minutes} min</small></div>
                  <button className="mx-btn ghost sm" onClick={() => openExperiment(e)}>Start</button>
                </div>
              ))}
            </div>
          </div>
          <div className="mx-sec-h"><h2>All Experiments</h2></div>
          <div className="mx-exps">
            {MECH_EXPERIMENTS.map(e => (
              <button key={e.id} className="mx-exp" onClick={() => openExperiment(e)}>
                <span className={`lab ${e.lab}`}>{e.lab === 'cad' ? 'CAD' : 'Simulation'}</span>
                {completed.has(e.id) && <span className="done"><CheckCircle2 size={13} /> Submitted</span>}
                <b>{e.title}</b>
                <p>{e.aim}</p>
                <small>{e.level} · {e.minutes} min</small>
              </button>
            ))}
          </div>
        </>
      )}

      {(view === 'thermal' || view === 'cnc') && (
        <div className="mx-soonbox">
          <ModuleArt kind={view} />
          <div>
            <h2>{view === 'thermal' ? 'Thermal & CFD Lab' : 'Manufacturing / CNC Lab'} is coming soon</h2>
            <p>{view === 'thermal' ? 'Heat-transfer and flow experiments are being built.' : 'CAM tool-path and CNC machining experiments are being built.'} Meanwhile, try the CAD Design and Machine Simulation labs.</p>
            <div className="mx-acts"><button className="mx-btn" onClick={() => switchView('cad')}>Open CAD Lab</button><button className="mx-btn ghost" onClick={() => switchView('sim')}>Open Machine Simulation</button></div>
          </div>
        </div>
      )}

      {/* ── workspace: opens full screen over the app shell ── */}
      {lab && exp && (
        <div className="mx-full" role="dialog" aria-label={lab === 'cad' ? 'CAD Design Lab' : 'Machine Simulation Lab'}>
          <div className="mx-expbar">
            <div className="mx-expbar-l">
              <button className="mx-back" onClick={() => switchView('overview')} title="Back to all labs"><ArrowLeft size={15} /> All labs</button>
              <span className="mx-labname"><span className="mx-labico">{lab === 'cad' ? <Box size={15} /> : <Cog size={15} />}</span>{lab === 'cad' ? 'CAD Design Lab' : 'Machine Simulation Lab'}</span>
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
              <button className="mx-btn" onClick={() => save(true)} disabled={busy}><Send size={14} /> Submit</button>
            </div>
          </div>
          <div className="mx-full-body">
          <main className="mx-full-main">
          {flash && <div className={`mx-flash${flash.ok ? ' ok' : ''}`}>{flash.ok ? <CheckCircle2 size={15} /> : '⚠'} {flash.text}</div>}
          {lab === 'cad'
            ? <CadLab key={`cad${wsKey}`} ref={cadRef} exp={exp} initial={docs.cad.data as CadDoc | null} studentName={(user as { fullName?: string } | undefined)?.fullName} onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} />
            : <MachineSimLab key={`sim${wsKey}`} ref={simRef} exp={exp} initial={docs.sim.data as SimConfig | null} studentName={(user as { fullName?: string } | undefined)?.fullName} onDirty={() => setDirty(true)} onGuide={() => setBriefOpen(true)} />}
          {labDesigns.length > 0 && (
            <div className="mx-card" style={{ marginTop: 16 }}>
              <div className="mx-sub">Your saved {lab === 'cad' ? 'CAD' : 'simulation'} work</div>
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
          <div className="mx-sub">My saved designs & submissions</div>
          {designs === null ? <div className="mx-blank"><Loader2 className="spin" size={18} /> Loading…</div>
            : designs.length ? <WorkTable designs={designs} onOpen={openDesign} onDelete={remove} />
              : <div className="mx-blank">Nothing saved yet. Open an experiment and press Save.</div>}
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

function WorkTable({ designs, onOpen, onDelete }: { designs: Design[]; onOpen: (d: Design) => void; onDelete: (d: Design) => void }) {
  return (
    <div className="mx-work">
      <table>
        <thead><tr><th>Name</th><th>Lab</th><th>Experiment</th><th>Status</th><th>Updated</th><th /></tr></thead>
        <tbody>{designs.map(d => (
          <tr key={d._id}>
            <td><b>{d.name}</b>{d.results && <small>{d.results.split('\n')[0]}</small>}</td>
            <td>{d.lab === 'mech-cad' ? 'CAD Design' : 'Machine Simulation'}</td>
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
