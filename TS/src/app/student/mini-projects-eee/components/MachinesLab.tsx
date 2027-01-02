/* Electrical Machines Lab — induction motor, DC shunt motor and transformer tests on a virtual bench.
   The student wires the circuit, switches on, adjusts the controls, records meter readings, works out
   the calculations and gets a printable lab record. All readings come from machines/engine.ts. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import {
  Activity, BookOpen, Calculator, CheckCircle2, ChevronDown, Circle, ClipboardList, Cpu, Download, Eye, Gauge, GitBranch, Info, ListOrdered,
  MessageCircleQuestion, Play, Plug, Power, Printer, RotateCcw, ShieldAlert, Square, Timer, Trash2, TriangleAlert, Zap,
} from 'lucide-react'
import type { EeeExperiment } from './experiments'
import {
  DC, EXP_TESTS, IM, MACHINE_NAME, MACHINE_OF, MAX, METERS, NAMEPLATE, TEST_NAME, TF, answerOk, calcSets, checks as buildChecks, DERIVED, graphs,
  solveBench, startCfg, startProblems, takeReading, type MachCfg, type MachDoc, type Machine, type Reading, type TestId, type Verified,
} from './machines/engine'
import { BOARDS, autoWires, boardKey, checkWires } from './machines/circuits'
import HowItWorks from './HowItWorks'
import { howSteps } from './explain'
import Rig from './machines/Rig'
import WiringBoard from './machines/Board'
import Schematic from './machines/Schematic'
import { LineChart, Legend, waveGraph } from './machines/Charts'
import { mxAlert, mxConfirm } from '../../mini-projects-mech/components/MxDialog'

export interface MachinesHandle { snapshot(): { data: string; results: string; done: number; total: number } }
interface Props { exp: EeeExperiment; initial?: MachDoc | null; studentName?: string; onDirty?: () => void; onGuide?: () => void; onSave?: () => void; onSwitchExp?: (id: string) => void }
type Tab = 'sim' | 'diagram' | 'conn' | 'obs' | 'calc' | 'viva' | 'theory' | 'report'

const EXP_OF_TEST: Record<TestId, string> = { 'im-noload': 'im-noload', 'im-blocked': 'im-blocked', 'im-load': 'im-load', 'dc-load': 'dc-load', 'dc-speed': 'dc-speed', 'tf-oc': 'tf-ocsc', 'tf-sc': 'tf-ocsc', 'tf-load': 'tf-load' }
const TESTS_OF: Record<Machine, TestId[]> = { im: ['im-noload', 'im-blocked', 'im-load'], dc: ['dc-load', 'dc-speed'], tf: ['tf-oc', 'tf-sc', 'tf-load'] }
const RATING: Record<Machine, [string, string][]> = {
  im: [['Rated Power', '5 kW'], ['Rated Voltage', '415 V (3-Phase)']],
  dc: [['Rated Power', '3.7 kW'], ['Supply Voltage', '220 V DC']],
  tf: [['Rating', '2 kVA'], ['Voltage Ratio', '230 / 115 V']],
}
/* tests where the supply is raised from zero, and the highest voltage that stays within the ratings */
const RAMPED: TestId[] = ['im-noload', 'im-blocked', 'tf-oc', 'tf-sc']
const workingVolts = (c: MachCfg) => {
  const top = c.test === 'im-noload' ? 415 : c.test === 'im-blocked' ? 200 : c.test === 'tf-oc' ? 115 : 20, step = c.test === 'tf-sc' ? 0.1 : c.test === 'im-blocked' ? 1 : 5
  for (let v = top; v > step; v -= step) { const x = Math.round(v * 10) / 10, b = solveBench({ ...c, vSet: x }); if (!b.errors.length && !b.warnings.length) return x }
  return step
}
const MACHINE_SHORT: Record<Machine, string> = { im: '3-Φ Induction Motor', dc: 'DC Shunt Motor', tf: '1-Φ Transformer' }
const f = (n: number | undefined, d = 1) => (n !== undefined && Number.isFinite(n) ? n.toFixed(d) : '—')
const today = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

/* ── slider with typed value ── */
function Slider({ label, value, min, max, step, unit, onChange, disabled, note }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void; disabled?: boolean; note?: string }) {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const commit = () => { const v = parseFloat(t); if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, Math.round(v / step) * step))); else setT(String(value)) }
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0
  return (
    <div className={`em-slider${disabled ? ' off' : ''}`}>
      <span className="em-slider-l">{label}</span>
      <div className="em-slider-row">
        <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(parseFloat(e.target.value))} aria-label={label} style={{ '--p': `${pct}%` } as React.CSSProperties} disabled={disabled} />
        <span className="em-val"><input value={t} onChange={e => setT(e.target.value)} onBlur={commit} onKeyDown={e => e.key === 'Enter' && commit()} inputMode="decimal" aria-label={`${label} value`} disabled={disabled} /><em>{unit}</em></span>
      </div>
      {note ? <small>{note}</small> : <small><span>{min}</span><span>{max} {unit}</span></small>}
    </div>
  )
}

const MachinesLab = forwardRef<MachinesHandle, Props>(({ exp, initial, studentName, onDirty, onGuide, onSave, onSwitchExp }, ref) => {
  const tests = EXP_TESTS[exp.id] || ['im-noload']
  const [cfg, setCfgRaw] = useState<MachCfg>(() => (initial?.cfg && tests.includes(initial.cfg.test) ? initial.cfg : startCfg(tests[0])))
  const [rows, setRows] = useState<Reading[]>(() => initial?.rows || [])
  const [answers, setAnswers] = useState<Record<string, string>>(() => initial?.answers || {})
  const [revealed, setRevealed] = useState<string[]>(() => initial?.revealed || [])
  const [wires, setWires] = useState<Record<string, [string, string][]>>(() => initial?.wires || {})
  const [verified, setVerified] = useState<Record<string, Verified>>(() => initial?.verified || {})
  const [pick, setPick] = useState<Record<string, number>>(() => initial?.pick || {})
  const [tab, setTab] = useState<Tab>('sim')
  const [on, setOn] = useState(false)
  const [trip, setTrip] = useState<string | null>(null)
  const [disp, setDisp] = useState<Record<string, number>>({})
  const [starter, setStarter] = useState(0)
  const [openQ, setOpenQ] = useState<number | null>(0)
  const [flash, setFlash] = useState<string | null>(null)

  const machine = MACHINE_OF[cfg.test]
  const bench = useMemo(() => solveBench(cfg), [cfg])
  const bk = boardKey(cfg.test)
  const wiredOk = !!verified[bk]
  const expBoards = [...new Set(tests.map(boardKey))]
  const wiredBySelf = expBoards.every(k => verified[k] === 'self')
  const list = useMemo(() => buildChecks(exp.id, rows, { wiredBySelf, answers, revealed, pick }), [exp.id, rows, wiredBySelf, answers, revealed, pick])
  const done = list.filter(c => c.ok).length
  const sets = useMemo(() => calcSets(exp.id, rows, pick), [exp.id, rows, pick])
  const gr = useMemo(() => graphs(exp.id, rows, cfg), [exp.id, rows, cfg])

  /* mark unsaved only when the work really differs from what was opened (safe under StrictMode double effects) */
  const startState = useRef<string | null>(null)
  useEffect(() => {
    const now = JSON.stringify([cfg, rows, answers, revealed, wires, verified, pick])
    if (startState.current === null) { startState.current = now; return }
    if (now !== startState.current) onDirty?.()
  }, [cfg, rows, answers, revealed, wires, verified, pick]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 2600); return () => clearTimeout(t) }, [flash])
  const set = <K extends keyof MachCfg>(k: K, v: MachCfg[K]) => { if (k === 'vSet') endRamp(); setCfgRaw(c => ({ ...c, [k]: v })) }

  /* protection: a fault while running trips the supply */
  useEffect(() => { if (on && bench.errors.length) { setOn(false); setTrip(bench.errors[0]) } }, [on, bench])

  /* DC starter handle moves stud by stud after switching on */
  useEffect(() => {
    if (!on || machine !== 'dc') { setStarter(0); return }
    const t0 = performance.now(); let raf = 0
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / 2400); setStarter(p); if (p < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [on, machine])

  /* meters settle smoothly toward the solved values (needles / motor run-up) */
  const target = useMemo(() => {
    const o: Record<string, number> = {}
    Object.keys(bench.vals).forEach(k => { o[k] = on ? bench.vals[k] : 0 })
    o.__speed = on ? bench.speed * (machine === 'dc' ? Math.min(1, starter * 1.1) : 1) : 0
    return o
  }, [bench, on, machine, starter])
  const targetRef = useRef(target); targetRef.current = target
  const dispRef = useRef<Record<string, number>>({})
  useEffect(() => {
    let raf = 0, last = performance.now()
    const tick = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000); last = t
      const d = dispRef.current, n: Record<string, number> = { ...d }
      let moving = false
      Object.entries(targetRef.current).forEach(([k, v]) => {
        const tau = k === '__speed' || k === 'N' ? (on ? 0.55 : 1.1) : 0.22
        const cur = d[k] ?? 0, nx = cur + (v - cur) * (1 - Math.exp(-dt / tau))
        n[k] = Math.abs(v - nx) < Math.max(1e-4, Math.abs(v) * 1e-4) ? v : nx
        if (n[k] !== v) moving = true
      })
      dispRef.current = n; setDisp(n)
      if (moving) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, on])
  const settled = on && Object.entries(target).every(([k, v]) => Math.abs((disp[k] ?? 0) - v) <= Math.max(0.005, Math.abs(v) * 0.004))

  /* ── actions ── */
  const rampT = useRef<ReturnType<typeof setInterval> | null>(null), rampTo = useRef(0)
  /** stop raising the supply; finish = leave the control at the value it was going to */
  const endRamp = (finish = false) => {
    if (!rampT.current) return
    clearInterval(rampT.current); rampT.current = null
    if (finish) setCfgRaw(c => ({ ...c, vSet: rampTo.current }))
  }
  useEffect(() => () => { if (rampT.current) clearInterval(rampT.current) }, [])
  useEffect(() => { if (!on) endRamp() }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  const switchOn = async () => {
    if (on) { endRamp(true); setOn(false); return }
    /* wiring by hand is optional practice: an unwired bench is connected for the student */
    if (!wiredOk) {
      const own = wires[bk] || [], ok = own.length > 0 && checkWires(BOARDS[cfg.test], own).ok
      if (own.length && !ok && !(await mxConfirm({ title: 'Your wiring is not finished', message: 'Some connections are missing or wrong. We can connect the circuit correctly and run it. This replaces the wires you placed.', confirmText: 'Connect it and run', cancelText: 'Keep wiring', tone: 'info' }))) { setTab('conn'); return }
      if (!ok) setWires(x => ({ ...x, [bk]: autoWires(BOARDS[cfg.test]) }))
      setVerified(x => ({ ...x, [bk]: ok ? 'self' : 'auto' }))
    }
    setTrip(null)
    if (RAMPED.includes(cfg.test)) {
      /* these tests must start from zero volts: the supply is raised smoothly to the value set, or to a safe working value */
      const to = cfg.vSet || workingVolts(cfg), t0 = performance.now()
      endRamp()
      rampTo.current = to
      setCfgRaw(c => ({ ...c, vSet: 0 })); setOn(true)
      rampT.current = setInterval(() => {
        const p = Math.min(1, (performance.now() - t0) / 3000)
        setCfgRaw(c => ({ ...c, vSet: p < 1 ? Math.round(to * p * 10) / 10 : to }))
        if (p >= 1) endRamp()
      }, 100)
      return
    }
    const tip = startProblems(cfg).warn[0]
    if (tip) setFlash(tip)
    setOn(true)
  }
  const record = () => {
    if (!on || !settled) return
    const n = (rows.reduce((m, r) => Math.max(m, r.n), 0) || 0) + 1
    setRows(rs => [...rs, takeReading(n, cfg, bench)])
    setFlash(`Reading #${n} recorded`)
  }
  const reset = async () => {
    if (!(await mxConfirm({ title: 'Reset this experiment?', message: 'The controls go back to their starting positions and all recorded readings, calculations and wiring are cleared.', confirmText: 'Reset', tone: 'warn' }))) return
    setOn(false); setTrip(null); setCfgRaw(startCfg(tests[0])); setRows([]); setAnswers({}); setRevealed([]); setWires({}); setVerified({}); setPick({})
  }
  const pickTest = async (t: TestId) => {
    if (t === cfg.test) return
    if (on) { await mxAlert({ title: 'Switch off first', message: 'Switch off the supply before changing the test or the machine.', tone: 'warn' }); return }
    const e = EXP_OF_TEST[t]
    if (e !== exp.id) { onSwitchExp?.(e); return }
    setTrip(null); setCfgRaw(startCfg(t))
  }

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const lines = [`${exp.title}: ${done}/${list.length} objectives, ${rows.length} reading(s).`]
      sets.forEach(s => s.answers.forEach(a => lines.push(`${a.label}: ${f(a.value, a.unit === '' ? 3 : 2)} ${a.unit}${answerOk(a, answers[a.k]) && !revealed.includes(a.k) ? ' ✓' : ''}`)))
      const doc: MachDoc = { cfg, rows, answers, revealed, wires, verified, pick }
      return { data: JSON.stringify(doc), results: lines.slice(0, 8).join('\n'), done, total: list.length }
    },
  }), [cfg, rows, answers, revealed, wires, verified, pick, list, done, sets, exp.title])

  const status = trip ? { k: 'trip', t: 'Tripped' } : on ? { k: 'on', t: settled ? 'Running · steady' : 'Running · settling…' } : { k: '', t: 'Supply OFF' }
  const meters = METERS[cfg.test]
  const wave = useMemo(() => waveGraph(cfg, on && !trip, bench.vals, bench.phaseDeg), [cfg, on, trip, bench])
  const TABS: [Tab, string, JSX.Element][] = [['sim', 'Simulation', <Play size={13} key="s" />], ['diagram', 'Circuit Diagram', <GitBranch size={13} key="d" />], ['conn', 'Connections', <Plug size={13} key="c" />], ['obs', 'Observations', <ClipboardList size={13} key="o" />], ['calc', 'Calculations', <Calculator size={13} key="k" />], ['viva', 'Viva Questions', <MessageCircleQuestion size={13} key="v" />]]

  return (
    <div className="em-ws">
      <div className="em-exp-h">
        <h2><Zap size={22} /> Experiment : <span>{exp.title}</span></h2>
        <div className="em-exp-acts">
          <button className={`em-hb${tab === 'theory' ? ' on' : ''}`} onClick={() => setTab('theory')}><BookOpen size={15} /> Theory</button>
          {onGuide && <button className="em-hb" onClick={onGuide}><ListOrdered size={15} /> Procedure</button>}
          <button className={`em-hb${tab === 'report' ? ' on' : ''}`} onClick={() => setTab('report')}><Printer size={15} /> Report</button>
        </div>
      </div>

      <div className="em-tabs" role="tablist">
        {TABS.map(([k, l, ic]) => <button key={k} role="tab" aria-selected={tab === k} className={`em-tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{ic}{l}{k === 'obs' && rows.length > 0 && <small>{rows.length}</small>}{k === 'conn' && wiredOk && <CheckCircle2 size={13} className="ok" />}</button>)}
      </div>

      {tab === 'sim' && (
        <div className="em-body">
          {/* ── set-up ── */}
          <aside className="em-panel em-setup">
            <div className="em-ph">Experiment Setup <button className="em-np-b" onClick={() => setTab('diagram')} title="Full nameplate and apparatus"><Info size={13} /> Nameplate</button></div>
            <label className="em-f"><span>Machine</span>
              <select value={machine} disabled={on} onChange={e => pickTest(TESTS_OF[e.target.value as Machine][0])}>
                {(Object.keys(MACHINE_NAME) as Machine[]).map(m => <option key={m} value={m}>{MACHINE_SHORT[m]}</option>)}
              </select>
            </label>
            <div className="em-f top"><span>Test Type</span>
              <div className="em-radios">{TESTS_OF[machine].map(t => <label key={t} className={cfg.test === t ? 'on' : ''}><input type="radio" checked={cfg.test === t} disabled={on && t !== cfg.test} onChange={() => pickTest(t)} /> {TEST_NAME[t]}</label>)}</div>
            </div>
            {RATING[machine].map(([k, v]) => <div key={k} className="em-f"><span>{k}</span><span className="em-box">{v}</span></div>)}
            <div className="em-sub">Control</div>
            {machine === 'im' && <>
              <Slider label={cfg.test === 'im-load' ? 'Supply voltage' : 'Autotransformer'} value={cfg.vSet} min={0} max={MAX.im.v} step={cfg.test === 'im-blocked' ? 1 : 5} unit="V" onChange={v => set('vSet', v)} />
              <label className="em-f"><span>Frequency</span><select value={cfg.freq} onChange={e => set('freq', Number(e.target.value) as 50 | 60)} disabled={on}><option value={50}>50 Hz</option><option value={60}>60 Hz</option></select></label>
              <Slider label="Load torque" value={cfg.test === 'im-load' ? cfg.loadT : 0} min={0} max={MAX.im.t} step={0.5} unit="N·m" onChange={v => set('loadT', v)} disabled={cfg.test !== 'im-load'} note={cfg.test === 'im-noload' ? 'Dynamometer uncoupled for the no-load test' : cfg.test === 'im-blocked' ? 'Rotor locked by the brake' : undefined} />
            </>}
            {machine === 'dc' && <>
              <Slider label="Field rheostat" value={cfg.fieldR} min={0} max={300} step={5} unit="Ω" onChange={v => set('fieldR', v)} />
              {cfg.test === 'dc-speed' && <Slider label="Armature rheostat" value={cfg.armR} min={0} max={8} step={0.25} unit="Ω" onChange={v => set('armR', v)} />}
              <Slider label={cfg.test === 'dc-load' ? 'Brake load (torque)' : 'Light load (torque)'} value={cfg.loadT} min={0} max={cfg.test === 'dc-load' ? MAX.dc.t : 10} step={0.5} unit="N·m" onChange={v => set('loadT', v)} />
            </>}
            {machine === 'tf' && <>
              <Slider label="Autotransformer" value={cfg.vSet} min={0} max={cfg.test === 'tf-sc' ? 20 : cfg.test === 'tf-oc' ? 130 : MAX.tf.v} step={cfg.test === 'tf-sc' ? 0.1 : cfg.test === 'tf-oc' ? 0.5 : 1} unit="V" onChange={v => set('vSet', Math.round(v * 10) / 10)} note={cfg.test === 'tf-oc' ? 'Applied to the LV winding (rated 115 V)' : cfg.test === 'tf-sc' ? 'Applied to the HV winding — rated current needs only ~15 V' : 'Primary (HV) voltage — keep at 230 V'} />
              {cfg.test === 'tf-load' && <>
                <Slider label="Load bank" value={cfg.loadKw} min={0} max={2.4} step={0.1} unit="kW" onChange={v => set('loadKw', Math.round(v * 10) / 10)} />
                <div className="em-f"><span>Load type</span><div className="em-radios"><label><input type="radio" checked={cfg.loadPf === 1} onChange={() => set('loadPf', 1)} /> Resistive</label><label><input type="radio" checked={cfg.loadPf === 0.8} onChange={() => set('loadPf', 0.8)} /> R-L (0.8)</label></div></div>
              </>}
            </>}

            {!wiredOk && <div className="em-msg info"><Plug size={14} /><span>Press <b>Run</b> and the circuit is connected for you. To practise, wire it yourself.</span><button onClick={() => setTab('conn')}>Wire it</button></div>}
            {trip && <div className="em-msg err"><ShieldAlert size={14} /><span>{trip}</span><button onClick={() => setTrip(null)}>Reset trip</button></div>}
            {!trip && bench.warnings.slice(0, 2).map(w => <div key={w} className="em-msg warn"><TriangleAlert size={14} /><span>{w}</span></div>)}
            <div className="em-spacer" />
            <button className={`em-btn-run${on ? ' stop' : ''}`} onClick={switchOn} disabled={!!trip}>{on ? <><Square size={16} /> Stop Simulation</> : <><Play size={18} fill="currentColor" /> Run Simulation</>}</button>
            <div className="em-row2 rec">
              <button className="em-btn2 rec" onClick={record} disabled={!on || !settled} title={!on ? 'Run the simulation first' : !settled ? 'Wait for the meters to settle' : 'Add the meter readings to the observation table'}><ClipboardList size={15} /> Record reading</button>
              <button className="em-btn2" onClick={() => setTab('obs')} title="Open the observation table"><Eye size={15} /> {rows.filter(r => r.test === cfg.test).length}</button>
            </div>
            <div className="em-row2">
              <button className="em-btn2" onClick={reset}><RotateCcw size={15} /> Reset</button>
              <button className="em-btn2" onClick={() => onSave?.()} disabled={!onSave}><Download size={15} /> Save Result</button>
            </div>
            {flash && <div className="em-msg info" style={{ borderColor: 'rgba(74,222,128,.5)', color: '#bbf7d0', background: 'rgba(20,83,45,.45)' }}><CheckCircle2 size={14} /> {flash}</div>}
          </aside>

          {/* ── rig ── */}
          <section className="em-panel em-rig" style={{ padding: 10, margin: 0 }}>
            <div className="em-rig-h"><div className="em-ph">Virtual Lab Setup <small>{MACHINE_NAME[machine]} · {TEST_NAME[cfg.test]}</small></div><span className={`em-status ${status.k}`}><i />{status.t}</span></div>
            <Rig cfg={cfg} on={on} vals={disp} speed={disp.__speed ?? 0} tripped={!!trip} starter={starter} />
          </section>

          {/* ── live measurements ── */}
          <aside className="em-panel em-live">
            <div className="em-ph">Live Measurements</div>
            <LiveList cfg={cfg} meters={meters} disp={disp} bench={bench} on={on && !trip} />
            <HowItWorks steps={howSteps(cfg.test, cfg as unknown as Record<string, number>, bench.vals)} on={on} />
          </aside>

          {/* ── graphs ── */}
          <div className="em-panel em-g1"><div className="em-ph" style={{ fontSize: 12.5 }}>{wave.title}</div><LineChart g={wave} height={170} /><Legend g={wave} />{wave.note && <div className="em-chart-note">{wave.note}</div>}</div>
          {gr.slice(0, 2).map((g, i) => (
            <div key={g.title} className={`em-panel em-g${i + 2}`}><div className="em-ph" style={{ fontSize: 12.5 }}>{g.title}</div><LineChart g={g} height={170} /><Legend g={g} />{g.note && <div className="em-chart-note">{g.note}</div>}</div>
          ))}

          {/* ── results ── */}
          <aside className="em-panel em-res">
            <div className="em-ph">Results &amp; Observations <small>{done}/{list.length}</small></div>
            <div className="em-prog"><i style={{ width: `${(done / Math.max(1, list.length)) * 100}%` }} /></div>
            <div className="em-chk">{list.map(c => <div key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? <CheckCircle2 size={15} color="#4ade80" /> : <Circle size={15} color="#475569" />}{c.label}</div>)}</div>
            <Insights expId={exp.id} rows={rows} cfg={cfg} on={on && !trip} bench={bench} />
          </aside>
        </div>
      )}

      {tab === 'diagram' && (
        <div className="em-page">
          {tests.map(t => (
            <div key={t} className="em-card">
              <h3><GitBranch size={16} /> Circuit diagram — {MACHINE_NAME[MACHINE_OF[t]]}, {TEST_NAME[t]}</h3>
              <p className="sub">Standard symbols: A ammeter, V voltmeter, W wattmeter (thick bar = current coil M–L, C–V = pressure coil).</p>
              <Schematic test={t} />
            </div>
          ))}
          <div className="em-card"><h3><Cpu size={16} /> Apparatus required</h3><ApparatusTable exp={exp} /></div>
          <div className="em-card"><h3><Info size={16} /> Machine nameplate</h3><table className="em-tbl"><tbody>{NAMEPLATE[machine].map(([k, v]) => <tr key={k}><td style={{ color: '#94a3b8' }}>{k}</td><td>{v}</td></tr>)}</tbody></table></div>
        </div>
      )}

      {tab === 'conn' && (
        <div className="em-page">
          {tests.length > 1 && <div className="mx-tabs" style={{ gap: 6 }}>{tests.map(t => <button key={t} className={`mx-tab${cfg.test === t ? ' on' : ''}`} onClick={() => pickTest(t)}>{TEST_NAME[t]}{verified[boardKey(t)] && <CheckCircle2 size={12} style={{ marginLeft: 5 }} />}</button>)}</div>}
          <WiringBoard key={bk} board={BOARDS[cfg.test]} title={`${MACHINE_NAME[machine]} — ${TEST_NAME[cfg.test]}`} wires={wires[bk] || []}
            onWires={w => { setWires(x => ({ ...x, [bk]: w })); if (on) { setOn(false); setFlash('Supply switched off while you change the wiring') } }}
            verified={verified[bk] || null} onVerified={v => setVerified(x => ({ ...x, [bk]: v }))} />
        </div>
      )}

      {tab === 'obs' && (
        <div className="em-page">
          {tests.map(t => {
            const rs = rows.filter(r => r.test === t), ms = METERS[t], ds = DERIVED[t]
            const pk = pick[t]
            return (
              <div key={t} className="em-card">
                <h3><ClipboardList size={16} /> Observation table — {TEST_NAME[t]}</h3>
                <p className="sub">Readings are taken from the meters when you press <b>Record reading</b> on the Simulation tab. Orange columns are calculated. Pick the reading to use in the Calculations tab with the radio button.</p>
                {rs.length ? (
                  <div className="em-scroll"><table className="em-tbl">
                    <thead><tr><th>Use</th><th>S.No</th>{ms.map(m => <th key={m.k}>{m.sym}{m.unit ? ` (${m.unit})` : ''}</th>)}{t === 'dc-speed' && <><th>R_f (Ω)</th><th>R_ext (Ω)</th></>}{ds.filter(d => d.k !== 'mode').map(d => <th key={d.k}>{d.label}{d.unit ? ` (${d.unit})` : ''}</th>)}<th /></tr></thead>
                    <tbody>{rs.map((r, i) => (
                      <tr key={r.n} className={pk === r.n ? 'pick' : ''}>
                        <td><input type="radio" name={`pick-${t}`} checked={pk === r.n} onChange={() => setPick(p => ({ ...p, [t]: r.n }))} aria-label={`Use reading ${i + 1}`} /></td>
                        <td>{i + 1}</td>
                        {ms.map(m => <td key={m.k} style={r.v[m.k] < 0 ? { color: '#fca5a5' } : undefined}>{r.v[m.k].toFixed(m.dp)}</td>)}
                        {t === 'dc-speed' && <><td>{r.cfg.fieldR}</td><td>{r.cfg.armR}</td></>}
                        {ds.filter(d => d.k !== 'mode').map(d => <td key={d.k} className="d">{f(d.calc(r), d.dp)}</td>)}
                        <td><button className="x" onClick={() => setRows(x => x.filter(y => y.n !== r.n))} title="Delete this reading"><Trash2 size={13} /></button></td>
                      </tr>
                    ))}</tbody>
                  </table></div>
                ) : <div className="em-empty">No readings yet. Switch on the supply on the Simulation tab, set the controls and press Record reading.</div>}
                {t.startsWith('im-') && rs.some(r => r.v.W1 < 0 || r.v.W2 < 0) && <div className="em-msg info" style={{ marginTop: 8 }}><Info size={14} /> A negative wattmeter reading is recorded after reversing its pressure-coil connections. Always add it with its sign: W = W₁ + W₂.</div>}
              </div>
            )
          })}
          {rows.length > 0 && <div><button className="em-btn2" style={{ display: 'inline-flex' }} onClick={async () => { if (await mxConfirm({ title: 'Clear all readings?', message: 'All recorded readings for this experiment will be deleted.', confirmText: 'Clear', tone: 'danger' })) { setRows([]); setPick({}) } }}><Trash2 size={14} /> Clear all readings</button></div>}
        </div>
      )}

      {tab === 'calc' && (
        <div className="em-page">
          <div className="em-card"><h3><Calculator size={16} /> Formulas</h3><div className="em-formulas">{exp.formulas.map(x => <span key={x}>{x}</span>)}</div></div>
          {!sets.length && <div className="em-card"><div className="em-empty">Record readings first. The calculations use your own readings, so every student gets their own numbers.</div></div>}
          {sets.map(s => (
            <div key={s.title} className="em-card">
              <h3>{s.title}</h3><p className="sub">{s.basis}</p>
              <div className="em-calc">{s.answers.map(a => {
                const ok = answerOk(a, answers[a.k]), rev = revealed.includes(a.k)
                return (
                  <div key={a.k} className={`em-ans${ok === true ? ' ok' : ok === false ? ' bad' : ''}`}>
                    <div className="em-ans-h">{a.label}</div>
                    <div className="em-ans-in"><input value={answers[a.k] || ''} onChange={e => setAnswers(x => ({ ...x, [a.k]: e.target.value }))} placeholder="Your answer" inputMode="decimal" aria-label={a.label} /><em>{a.unit}</em></div>
                    {ok === true && <div className={`em-ans-st ${rev ? 'rev' : 'ok'}`}><CheckCircle2 size={13} /> {rev ? 'Correct (after viewing the solution)' : 'Correct'}</div>}
                    {ok === false && <div className="em-ans-st bad"><TriangleAlert size={13} /> Not quite — check the formula and units (±{(a.tol * 100).toFixed(0)} % allowed)</div>}
                    {rev ? <div className="em-steps">{a.steps.map(x => <div key={x}>{x}</div>)}</div>
                      : <button className="em-link" onClick={async () => { if (await mxConfirm({ title: 'Show the solution?', message: 'You can still type the answer, but the checklist only counts answers you work out before viewing the solution.', confirmText: 'Show solution', tone: 'info' })) setRevealed(r => [...r, a.k]) }}><Eye size={12} /> Show solution</button>}
                  </div>
                )
              })}</div>
            </div>
          ))}
          {gr.length > 0 && <div className="em-calc">{gr.map(g => <div key={g.title} className="em-card"><h3 style={{ fontSize: 13 }}>{g.title}</h3><LineChart g={g} height={200} /><Legend g={g} />{g.note && <div className="em-chart-note">{g.note}</div>}</div>)}</div>}
        </div>
      )}

      {tab === 'viva' && (
        <div className="em-page">
          <div className="em-card">
            <h3><MessageCircleQuestion size={16} /> Viva questions</h3>
            <p className="sub">Try to answer each question aloud before opening it — these are the questions examiners ask most often for this experiment.</p>
            <div className="em-viva">{exp.viva.map(([q, a], i) => (
              <div key={q} className={`em-q${openQ === i ? ' open' : ''}`}>
                <button onClick={() => setOpenQ(openQ === i ? null : i)} aria-expanded={openQ === i}><b>{i + 1}</b><span>{q}</span><ChevronDown size={16} /></button>
                {openQ === i && <p>{a}</p>}
              </div>
            ))}</div>
          </div>
        </div>
      )}

      {tab === 'theory' && (
        <div className="em-page">
          <div className="em-card"><h3><BookOpen size={16} /> Aim</h3><p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#cbd5e1' }}>{exp.aim}</p></div>
          <div className="em-card"><h3>Theory</h3><ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.6, color: '#cbd5e1' }}>{exp.theory.map(x => <li key={x}>{x}</li>)}</ul></div>
          <div className="em-card"><h3>Formulas</h3><div className="em-formulas">{exp.formulas.map(x => <span key={x}>{x}</span>)}</div></div>
          <div className="em-card"><h3><Cpu size={16} /> Apparatus</h3><ApparatusTable exp={exp} /></div>
          <div className="em-card"><h3><ShieldAlert size={16} /> Precautions</h3><ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7, color: '#cbd5e1' }}>{exp.precautions.map(x => <li key={x}>{x}</li>)}</ul></div>
        </div>
      )}

      {tab === 'report' && <LabReport exp={exp} rows={rows} sets={sets} answers={answers} revealed={revealed} checks={list} cfg={cfg} studentName={studentName} />}
    </div>
  )
})
MachinesLab.displayName = 'MachinesLab'
export default MachinesLab

/* ═════════════ pieces ═════════════ */
function LiveList({ cfg, meters, disp, bench, on }: { cfg: MachCfg; meters: { k: string; label: string; sym: string; unit: string; dp: number }[]; disp: Record<string, number>; bench: ReturnType<typeof solveBench>; on: boolean }) {
  const icon = (k: string) => <i className="ico">{k.startsWith('V') ? 'V' : k.startsWith('I') ? 'A' : k.startsWith('W') ? 'W' : k === 'N' ? <Timer size={12} /> : k === 'T' ? <Gauge size={12} /> : <Power size={12} />}</i>
  const icon2 = (l: string) => <i className="ico">{/factor/i.test(l) ? 'φ' : /effic/i.test(l) ? '%' : /slip/i.test(l) ? 's' : /regul/i.test(l) ? <Activity size={12} /> : /torque/i.test(l) ? <Gauge size={12} /> : /emf/i.test(l) ? 'E' : <Zap size={12} />}</i>
  const d = bench.derived, m = MACHINE_OF[cfg.test]
  const extra: [string, string, string][] = []
  if (m === 'im') {
    extra.push(['Input power (W₁ + W₂)', f(d.Pin / 1000, 3), 'kW'], ['Power factor cos φ', f(d.pf, 3), ''])
    if (cfg.test !== 'im-blocked') extra.push(['Slip', f(d.slip * 100, 2), '%'])
    if (cfg.test === 'im-load') extra.push(['Output power', f(d.Pout / 1000, 3), 'kW'], ['Efficiency η', f(d.eff * 100, 1), '%'])
  } else if (m === 'dc') {
    extra.push(['Back EMF E_b', f(d.Eb, 1), 'V'], ['Input power', f(d.Pin / 1000, 3), 'kW'])
    if (cfg.loadT > 0) extra.push(['Torque', f(cfg.loadT, 1), 'N·m'], ['Output power', f(d.Pout / 1000, 3), 'kW'], ['Efficiency η', f(d.eff * 100, 1), '%'])
  } else {
    extra.push(['Power factor', f(d.pf, 3), ''])
    if (cfg.test === 'tf-load') extra.push(['Efficiency η', f(d.eff * 100, 2), '%'], ['Regulation (from 230 V no-load)', f(((solveBench({ ...cfg, loadKw: 0 }).vals.V2 - bench.vals.V2) / solveBench({ ...cfg, loadKw: 0 }).vals.V2) * 100, 2), '%'])
  }
  return (
    <div className="em-meas">
      <div className="sep">Meters</div>
      {meters.map(mt => <div key={mt.k}>{icon(mt.k)}<span>{mt.label} ({mt.sym})</span><b className={on && (disp[mt.k] ?? 0) < 0 ? 'neg' : ''}>{on ? f(disp[mt.k] ?? 0, mt.dp) : '—'}<em>{mt.unit}</em></b></div>)}
      <div className="sep">Calculated</div>
      {extra.map(([l, v, u]) => <div key={l}>{icon2(l)}<span>{l}</span><b>{on ? v : '—'}<em>{u}</em></b></div>)}
    </div>
  )
}

function Insights({ expId, rows, cfg, on, bench }: { expId: string; rows: Reading[]; cfg: MachCfg; on: boolean; bench: ReturnType<typeof solveBench> }) {
  const out: string[] = []
  const rs = rows.filter(r => r.test === cfg.test)
  if (expId === 'im-noload') {
    if (on) out.push(`No-load current is ${f((bench.vals.I / IM.Irated) * 100, 0)} % of rated current — large, because of the air gap.`)
    if (rs.some(r => r.v.W2 < 0)) out.push('W₂ reads negative: the power factor is below 0.5.')
    if (rs.length >= 2) out.push(`Speed stays near ${f(Math.min(...rs.map(r => r.v.N)), 0)}–${f(Math.max(...rs.map(r => r.v.N)), 0)} rpm while the voltage changes: slip is tiny at no load.`)
  } else if (expId === 'im-blocked') {
    if (on) out.push(`Only ${f((cfg.vSet / IM.VL) * 100, 0)} % of rated voltage drives ${f(bench.vals.I, 2)} A.`)
    if (on) out.push(`Power factor ${f(bench.derived.pf, 2)} — much higher than at no load, because the input is now mostly copper loss.`)
  } else if (expId === 'im-load') {
    const nl = rs.find(r => r.v.T === 0), fl = rs.reduce<Reading | null>((b, r) => (!b || r.v.T > b.v.T ? r : b), null)
    if (nl && fl && fl.v.T > 0) out.push(`Speed fell from ${nl.v.N} to ${fl.v.N} rpm (${f(((nl.v.N - fl.v.N) / nl.v.N) * 100, 1)} %) as load rose to ${fl.v.T} N·m.`)
    if (on) out.push(`Breakdown torque at this voltage is about ${f(bench.derived.Tmax, 0)} N·m.`)
  } else if (expId === 'dc-load') {
    const nl = rs.find(r => r.v.S1 === 0), fl = rs.reduce<Reading | null>((b, r) => (!b || r.v.IL > b.v.IL ? r : b), null)
    if (nl && fl && fl !== nl) out.push(`Speed regulation (no load → ${fl.v.IL} A): ${f(((nl.v.N - fl.v.N) / fl.v.N) * 100, 1)} %.`)
    out.push(`Starting current with the 3-point starter peaks near ${f(220 / (DC.Ra + DC.starterR), 0)}–40 A instead of ${f(220 / DC.Ra, 0)} A.`)
  } else if (expId === 'dc-speed') {
    if (on) out.push(`Back EMF ${f(bench.derived.Eb, 1)} V, flux constant Kφ ${f(bench.derived.K, 3)} V·s/rad.`)
    out.push('Field control raises the speed above base speed; armature control lowers it.')
  } else if (expId === 'tf-ocsc') {
    if (on && cfg.test === 'tf-oc') out.push(`No-load current ${f((bench.vals.I / TF.I2r) * 100, 1)} % of rated LV current; HV reads ${f(bench.vals.V2, 1)} V (ratio ${f(bench.vals.V2 / Math.max(1e-6, bench.vals.V), 3)}).`)
    if (on && cfg.test === 'tf-sc') out.push(`Impedance voltage: ${f((cfg.vSet / TF.V1) * 100, 1)} % of rated HV voltage gives ${f(bench.vals.I, 2)} A.`)
  } else if (expId === 'tf-load') {
    if (on) out.push(`Secondary voltage ${f(bench.vals.V2, 1)} V at ${f(bench.vals.I2, 1)} A load.`)
    if (cfg.loadPf === 0.8) out.push('With the R-L load the voltage drop (and regulation) is larger than with a resistive load.')
  }
  if (!out.length) return null
  return <div className="em-insight">{out.slice(0, 3).map(x => <div key={x}>{x}</div>)}</div>
}

function ApparatusTable({ exp }: { exp: EeeExperiment }) {
  return <table className="em-tbl"><thead><tr><th>S.No</th><th>Apparatus</th><th>Range</th><th>Type</th><th>Qty</th></tr></thead><tbody>{exp.apparatus.map((a, i) => <tr key={a[0] + i}><td>{i + 1}</td><td>{a[0]}</td><td>{a[1]}</td><td>{a[2]}</td><td>{a[3]}</td></tr>)}</tbody></table>
}

function LabReport({ exp, rows, sets, answers, revealed, checks, cfg, studentName }: { exp: EeeExperiment; rows: Reading[]; sets: ReturnType<typeof calcSets>; answers: Record<string, string>; revealed: string[]; checks: { label: string; ok: boolean }[]; cfg: MachCfg; studentName?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const tests = EXP_TESTS[exp.id] || []
  const gr = graphs(exp.id, rows, cfg)
  const print = () => {
    const w = window.open('', '_blank', 'width=960,height=1000'); if (!w || !ref.current) return
    w.document.write(`<html><head><title>${exp.title}</title><style>body{font-family:Segoe UI,system-ui,sans-serif;color:#0f172a;padding:28px;line-height:1.5;font-size:13px}h1{font-size:21px;margin:0 0 4px}h3{font-size:14px;margin:18px 0 6px;color:#c2410c}table{border-collapse:collapse;width:100%;font-size:11.5px;margin:4px 0}td,th{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#f1f5f9}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}svg{max-width:100%;height:auto}.meta{color:#475569}.steps{font-family:Consolas,monospace;font-size:11.5px;background:#f8fafc;padding:6px 8px;border-radius:6px}</style></head><body>${ref.current.innerHTML}</body></html>`)
    w.document.close(); w.focus(); setTimeout(() => w.print(), 350)
  }
  return (
    <div className="mx-rep-wrap">
      <div className="mx-rep-acts"><button className="mx-btn" onClick={print}><Printer size={14} /> Print / save as PDF</button></div>
      <div className="mx-rep em-rep" ref={ref}>
        <h1>{exp.title}</h1>
        <p className="meta">Electrical Machines Lab · {studentName || 'Student'} · {today()}</p>
        <h3>Aim</h3><p>{exp.aim}</p>
        <h3>Apparatus required</h3>
        <table><thead><tr><th>S.No</th><th>Apparatus</th><th>Range</th><th>Type</th><th>Qty</th></tr></thead><tbody>{exp.apparatus.map((a, i) => <tr key={a[0] + i}><td>{i + 1}</td><td>{a[0]}</td><td>{a[1]}</td><td>{a[2]}</td><td>{a[3]}</td></tr>)}</tbody></table>
        <h3>Name plate details</h3>
        <table><tbody>{NAMEPLATE[MACHINE_OF[tests[0] || cfg.test]].map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>
        <h3>Circuit diagram</h3>
        {tests.map(t => <div key={t} style={{ marginBottom: 8 }}><Schematic test={t} /></div>)}
        <h3>Theory</h3><ul>{exp.theory.map(x => <li key={x}>{x}</li>)}</ul>
        <h3>Formulas</h3><ul>{exp.formulas.map(x => <li key={x}>{x}</li>)}</ul>
        <h3>Procedure</h3><ol>{exp.procedure.map(x => <li key={x}>{x}</li>)}</ol>
        {tests.map(t => {
          const rs = rows.filter(r => r.test === t), ms = METERS[t], ds = DERIVED[t].filter(d => d.k !== 'mode')
          return (
            <div key={t}>
              <h3>Observation table — {TEST_NAME[t]}</h3>
              {rs.length ? <table><thead><tr><th>S.No</th>{ms.map(m => <th key={m.k}>{m.sym}{m.unit ? ` (${m.unit})` : ''}</th>)}{ds.map(d => <th key={d.k}>{d.label}{d.unit ? ` (${d.unit})` : ''}</th>)}</tr></thead>
                <tbody>{rs.map((r, i) => <tr key={r.n}><td>{i + 1}</td>{ms.map(m => <td key={m.k}>{r.v[m.k].toFixed(m.dp)}</td>)}{ds.map(d => <td key={d.k}>{f(d.calc(r), d.dp)}</td>)}</tr>)}</tbody></table>
                : <p>No readings recorded.</p>}
            </div>
          )
        })}
        {sets.length > 0 && <>
          <h3>Model calculations</h3>
          {sets.map(s => <div key={s.title}><p><b>{s.title}</b> — {s.basis}</p>{s.answers.map(a => <div key={a.k} className="steps" style={{ fontFamily: 'Consolas,monospace', fontSize: 11.5, background: '#f8fafc', padding: '6px 8px', borderRadius: 6, marginBottom: 6 }}>{a.steps.map(x => <div key={x}>{x}</div>)}{answers[a.k] && <div>Student's answer: {answers[a.k]} {a.unit} {answerOk(a, answers[a.k]) ? (revealed.includes(a.k) ? '(after solution)' : '✓') : '✗'}</div>}</div>)}</div>)}
        </>}
        {gr.length > 0 && <><h3>Model graphs</h3><div className="grid2">{gr.map(g => <div key={g.title}><b style={{ fontSize: 12 }}>{g.title}</b><LineChart g={g} light height={200} /></div>)}</div></>}
        <h3>Result</h3>
        <div>{checks.map(c => <div key={c.label}>{c.ok ? '☑' : '☐'} {c.label}</div>)}</div>
        <p>{sets.flatMap(s => s.answers).map(a => `${a.label} = ${f(a.value, a.unit === '' ? 3 : 2)} ${a.unit}`).join('; ') || 'Record readings to obtain the results.'}</p>
        <h3>Precautions</h3><ol>{exp.precautions.map(x => <li key={x}>{x}</li>)}</ol>
      </div>
    </div>
  )
}
