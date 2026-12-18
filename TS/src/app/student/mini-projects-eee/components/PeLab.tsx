/* Power Electronics Lab — rectifiers, choppers, inverters, AC voltage controllers, DC-DC converters,
   cycloconverters and DC drives. The student sets the converter, runs it, reads the meters and the
   oscilloscope, records readings over a range of α / D / m_a, and checks them against theory.
   All values come from the time-domain simulation in pe/engine.ts. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Activity, BookOpen, Calculator, CheckCircle2, ChevronDown, Circle, ClipboardList, Cpu, Download, Eye, FlaskConical, Gauge, ListOrdered, Pause, SkipBack, SkipForward, MessageCircleQuestion, Play, Printer, RotateCcw, ShieldAlert, Square, Table2, Trash2, TriangleAlert, Waves, Zap } from 'lucide-react'
import { EEE_EXPERIMENTS, type EeeExperiment } from './experiments'
import { PDEFS, PTOPICS, TOPIC_NAME, TOPIC_SUB, answerOk, calcs, columns, critL, ctlsFor, curveGraph, meters, pchecks, rating, simulate, sweepOf, takeReading, theory, torqueSpeed, waveGraph, type PCtl, type PDoc, type PReading } from './pe/engine'
import PeSchematic, { PeTopicIcon } from './pe/Schematic'
import { execState } from './pe/exec'
import { PChart, Spectrum, sub } from './pe/Charts'
import { mxConfirm } from '../../mini-projects-mech/components/MxDialog'
import type { MachinesHandle } from './MachinesLab'

interface Props { exp: EeeExperiment; initial?: PDoc | null; studentName?: string; onDirty?: () => void; onGuide?: () => void; onSave?: () => void; onSwitchExp?: (id: string) => void }
type Tab = 'sim' | 'wave' | 'obs' | 'comp' | 'calc' | 'viva' | 'theory' | 'report'
const f = (n: number | null | undefined, d = 2) => (n !== null && n !== undefined && Number.isFinite(n) ? n.toFixed(d) : '—')
const today = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
const fmtOpt = (c: PCtl, x: number) => (c.labels ? c.labels[c.opts!.indexOf(x)] ?? String(x) : `${x}${c.unit ? ` ${c.unit}` : ''}`)

function Slider({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void }) {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const commit = () => { const v = parseFloat(t); if (Number.isFinite(v)) onChange(+Math.min(max, Math.max(min, Math.round(v / step) * step)).toFixed(6)); else setT(String(value)) }
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0
  return (
    <div className="em-slider">
      <span className="em-slider-l">{label}</span>
      <div className="em-slider-row">
        <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+parseFloat(e.target.value).toFixed(6))} aria-label={label} style={{ '--p': `${Math.min(100, pct)}%` } as React.CSSProperties} />
        <span className="em-val"><input value={t} onChange={e => setT(e.target.value)} onBlur={commit} onKeyDown={e => e.key === 'Enter' && commit()} inputMode="decimal" aria-label={`${label} value`} /><em>{unit}</em></span>
      </div>
    </div>
  )
}

const PeLab = forwardRef<MachinesHandle, Props>(({ exp, initial, studentName, onDirty, onGuide, onSave, onSwitchExp }, ref) => {
  const def = PDEFS[exp.id]
  const [v, setV] = useState<Record<string, number>>(() => ({ ...def.init, ...(initial?.v || {}) }))
  const [rows, setRows] = useState<PReading[]>(() => initial?.rows || [])
  const [answers, setAnswers] = useState<Record<string, string>>(() => initial?.answers || {})
  const [revealed, setRevealed] = useState<string[]>(() => initial?.revealed || [])
  const [tab, setTab] = useState<Tab>('sim')
  const [on, setOn] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)
  const [openQ, setOpenQ] = useState<number | null>(0)

  const sim = useMemo(() => simulate(exp.id, v), [exp.id, v])
  const th = useMemo(() => theory(exp.id, v, sim.out), [exp.id, v, sim])
  const wave = useMemo(() => waveGraph(exp.id, v, on), [exp.id, v, on])
  const curve = useMemo(() => curveGraph(exp.id, v, rows), [exp.id, v, rows])
  const cs = useMemo(() => calcs(exp.id, v, rows), [exp.id, v, rows])
  const ck = useMemo(() => pchecks(exp.id, v, rows, answers, revealed), [exp.id, v, rows, answers, revealed])
  const done = ck.list.filter(c => c.ok).length
  const topicExps = EEE_EXPERIMENTS.filter(e => e.lab === 'pe' && PDEFS[e.id]?.topic === def.topic)
  const sw = sweepOf(exp.id, v)

  /* ── execution playback: replays the simulated cycle in slow motion ── */
  const N = sim.w.vo.length, per = def.kind === 'cyclo' ? 1 : 2
  const [play, setPlay] = useState(true)
  const [speed, setSpeed] = useState(0.5)          // 1× = one supply cycle every 4 s
  const [pos, setPos] = useState(0)                // sample index over the plotted cycles
  const posRef = useRef(0)
  useEffect(() => { posRef.current = 0; setPos(0) }, [exp.id])
  useEffect(() => {
    if (!on || !play) return
    let raf = 0, last = performance.now()
    const tick = (t: number) => {
      const dt = Math.min(100, t - last); last = t
      posRef.current = (posRef.current + (dt / 4000) * N * speed) % (N * per)
      setPos(posRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [on, play, speed, N, per])
  const seek = (p: number) => { const q = ((p % (N * per)) + N * per) % (N * per); posRef.current = q; setPos(q) }
  const stepBy = (deg: number) => { setPlay(false); seek(Math.floor(posRef.current) + Math.max(1, Math.round((N * Math.abs(deg)) / 360)) * Math.sign(deg)) }
  const at = on ? execState(exp.id, sim, v, Math.floor(pos) % N) : null
  const cursorX = on ? (Math.floor(pos / N) * sim.T + sim.w.t[Math.floor(pos) % N]) * 1000 * (sim.T < 2e-3 ? 1000 : 1) : null

  const startState = useRef<string | null>(null)
  useEffect(() => {
    const now = JSON.stringify([v, rows, answers, revealed])
    if (startState.current === null) { startState.current = now; return }
    if (now !== startState.current) onDirty?.()
  }, [v, rows, answers, revealed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 2600); return () => clearTimeout(t) }, [flash])
  const set = (k: string, x: number) => setV(c => ({ ...c, [k]: x }))

  const record = () => {
    if (!on) return
    const n = rows.reduce((m, r) => Math.max(m, r.n), 0) + 1
    setRows(rs => [...rs, takeReading(n, exp.id, v)])
    setFlash(`Reading #${n} recorded`)
  }
  const reset = async () => {
    if (!(await mxConfirm({ title: 'Reset this experiment?', message: 'The converter goes back to its starting settings and all recorded readings and answers are cleared.', confirmText: 'Reset', tone: 'warn' }))) return
    setOn(false); setV({ ...def.init }); setRows([]); setAnswers({}); setRevealed([])
  }

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const lines = [`${exp.title}: ${done}/${ck.list.length} objectives, ${rows.length} reading(s).`]
      if (ck.verdict?.ok) lines.push(ck.verdict.text)
      cs.answers.forEach(a => lines.push(`${a.label}: ${f(a.value, 3)} ${a.unit}${answerOk(a, answers[a.k]) && !revealed.includes(a.k) ? ' ✓' : ''}`))
      const doc: PDoc = { v, rows, answers, revealed }
      return { data: JSON.stringify(doc), results: lines.slice(0, 8).join('\n'), done, total: ck.list.length }
    },
  }), [v, rows, answers, revealed, ck, cs, done, exp.title])

  const ctls = ctlsFor(def, v)
  const ms = meters(exp.id)
  const cols = columns(exp.id)
  const icon = (c: string) => <i className="ico">{c === 'P' ? 'P' : c === '%' ? '%' : c === 'φ' ? 'φ' : c}</i>
  const TABS: [Tab, string, JSX.Element][] = [['sim', 'Circuit & Simulation', <Play size={13} key="s" />], ['wave', 'Waveforms', <Waves size={13} key="w" />], ['obs', 'Results', <Table2 size={13} key="o" />], ['comp', 'Component Properties', <Cpu size={13} key="c" />]]
  const isRect = ['hw', 'fw', 'semi', '3ph', 'drive'].includes(def.kind)
  const sweepUnit = sw.unit === '°' ? '°' : sw.unit ? ` ${sw.unit}` : ''

  /* performance summary lines for the simulation tab */
  const o = sim.out
  const summary: [string, string][] = (() => {
    const k = def.kind
    if (isRect && k !== 'drive') return [['Firing angle (α)', `${v.a}°`], ['Average output voltage (V₀)', `${f(o.Vo, 1)} V`], ['Load current (I₀)', `${f(o.Io, 2)} A`], ['Conduction mode', sim.mode === 'continuous' ? 'Continuous' : `Discontinuous (β = ${f(o.beta, 0)}°)`], ['Rectification efficiency (η)', `${f(o.eta, 1)} %`]]
    if (k === 'drive') return [['Firing angle (α)', `${v.a}°`], ['Motor speed (N)', `${f(o.N, 0)} rpm`], ['Armature current (I_a)', `${f(o.Ia, 2)} A`], ['Armature current', sim.mode === 'continuous' ? 'Continuous' : 'Discontinuous'], ['Developed torque (T_e)', `${f(o.Te, 2)} N·m`]]
    if (k === 'chop') return [['Duty ratio (D)', `${v.D}`], ['Average output voltage (V₀)', `${f(o.Vo, 1)} V`], ['Current ripple (ΔI)', `${f(o.dI, 3)} A`], ['Conduction mode', sim.mode === 'continuous' ? 'Continuous' : 'Discontinuous'], ['Input power', `${f(o.Pin, 1)} W`]]
    if (k === 'inv') return [['Switching scheme', ['Square wave', 'Quasi-square', 'Bipolar SPWM', 'Unipolar SPWM'][v.mode]], ['Fundamental (V₀₁)', `${f(o.Vo1, 1)} V rms`], ['Voltage THD', `${f(o.thdV, 1)} %`], ['Current THD', `${f(o.thdI, 2)} %`], ['Output power', `${f(o.Po, 1)} W`]]
    if (k === 'acvc') return [['Firing angle (α)', `${v.a}°`], ['Load angle (φ)', `${f(o.phi, 1)}°`], ['RMS output (V₀)', `${f(o.Vorms, 1)} V`], ['Extinction angle (β)', `${f(o.beta, 1)}°`], ['Power factor', f(o.pf, 3)]]
    if (k === 'cyclo') return [['Output frequency (f₀)', `${f(o.fo, 2)} Hz`], ['RMS output (V₀)', `${f(o.Vorms, 1)} V`], ['Fundamental (V₀₁)', `${f(o.Vo1, 1)} V`], ['Voltage THD', `${f(o.thdV, 1)} %`], ['Power factor', f(o.pf, 3)]]
    return [['Duty ratio (D)', `${v.D}`], ['Output voltage (V₀)', `${f(o.Vo, 2)} V`], ['Gain V₀ / V_in', f(o.gain, 3)], ['Conduction mode', sim.mode === 'continuous' ? 'CCM' : 'DCM'], ['Efficiency (η)', `${f(o.eta, 1)} %`]]
  })()

  return (
    <div className="em-ws">
      <div className="ec-topics pe-topics">
        {PTOPICS.map(t => (
          <button key={t} className={`ec-topic${def.topic === t ? ' on' : ''}`} onClick={() => { if (t !== def.topic) { const e = EEE_EXPERIMENTS.find(x => x.lab === 'pe' && PDEFS[x.id]?.topic === t); if (e) onSwitchExp?.(e.id) } }}>
            <PeTopicIcon t={t} /><b>{TOPIC_NAME[t]}</b><small>{TOPIC_SUB[t]}</small>
          </button>
        ))}
      </div>

      <div className="em-exp-h">
        <h2><FlaskConical size={22} /> Experiment : <span>{exp.title}</span></h2>
        <div className="em-exp-acts">
          <button className={`em-hb${tab === 'theory' ? ' on' : ''}`} onClick={() => setTab('theory')}><BookOpen size={15} /> Theory</button>
          {onGuide && <button className="em-hb" onClick={onGuide}><ListOrdered size={15} /> Procedure</button>}
          <button className={`em-hb${tab === 'calc' ? ' on' : ''}`} onClick={() => setTab('calc')}><Calculator size={15} /> Calculations</button>
          <button className={`em-hb${tab === 'viva' ? ' on' : ''}`} onClick={() => setTab('viva')}><MessageCircleQuestion size={15} /> Viva</button>
          <button className={`em-hb${tab === 'report' ? ' on' : ''}`} onClick={() => setTab('report')}><Printer size={15} /> Report</button>
        </div>
      </div>
      {topicExps.length > 1 && (
        <div className="ec-exps">{topicExps.map(e => <button key={e.id} className={e.id === exp.id ? 'on' : ''} onClick={() => e.id !== exp.id && onSwitchExp?.(e.id)}>{PDEFS[e.id].name}</button>)}</div>
      )}

      <div className="em-tabs" role="tablist">
        {TABS.map(([k, l, ic]) => <button key={k} role="tab" aria-selected={tab === k} className={`em-tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{ic}{l}{k === 'obs' && rows.length > 0 && <small>{rows.length}</small>}</button>)}
      </div>

      {tab === 'sim' && (
        <div className="ec-body">
          <aside className="em-panel em-setup">
            <div className="em-ph">Experiment Setup</div>
            <label className="em-f"><span>Converter Type</span><select value={exp.id} onChange={e => onSwitchExp?.(e.target.value)}>{topicExps.map(e => <option key={e.id} value={e.id}>{PDEFS[e.id].name}</option>)}</select></label>
            {ctls.map(c => c.opts
              ? <label key={c.k} className="em-f"><span>{sub(c.label)}</span><select value={v[c.k]} onChange={e => set(c.k, Number(e.target.value))}>{(c.opts.includes(v[c.k]) ? c.opts : [...c.opts, v[c.k]].sort((a, b) => a - b)).map(x => <option key={x} value={x}>{fmtOpt(c, x)}</option>)}</select></label>
              : <Slider key={c.k} label={sub(c.label)} value={v[c.k]} min={c.min} max={c.max} step={c.step} unit={c.unit} onChange={x => set(c.k, x)} />)}
            {sim.warn.slice(0, 2).map(w => <div key={w} className="em-msg warn"><TriangleAlert size={14} /><span>{w}</span></div>)}
            <div className="em-spacer" />
            <button className={`em-btn-run${on ? ' stop' : ''}`} onClick={() => setOn(x => !x)}>{on ? <><Square size={16} /> Stop Simulation</> : <><Play size={18} fill="currentColor" /> Run Simulation</>}</button>
            <div className="em-row2 rec">
              <button className="em-btn2 rec" onClick={record} disabled={!on} title={on ? 'Add the meter readings to the results table' : 'Run the simulation first'}><ClipboardList size={15} /> Record reading</button>
              <button className="em-btn2" onClick={() => setTab('obs')} title="Open the results table"><Eye size={15} /> {rows.length}</button>
            </div>
            <div className="em-row2">
              <button className="em-btn2" onClick={reset}><RotateCcw size={15} /> Reset</button>
              <button className="em-btn2" onClick={() => onSave?.()} disabled={!onSave}><Download size={15} /> Save Result</button>
            </div>
            {flash && <div className="em-msg info" style={{ borderColor: 'rgba(74,222,128,.5)', color: '#bbf7d0', background: 'rgba(20,83,45,.45)' }}><CheckCircle2 size={14} /> {flash}</div>}
          </aside>

          <section className="em-panel ec-sch-p" style={{ margin: 0 }}>
            <div className="em-rig-h"><div className="em-ph">Circuit <small>{def.name}</small></div><span className={`em-status ${on ? 'on' : ''}`}><i />{on ? 'Running' : 'Supply OFF'}</span></div>
            <PeSchematic id={exp.id} v={v} sim={sim} on={on} at={at} />
            {on && at && (
              <div className="pe-play">
                <div className="pe-play-row">
                  <button className="pe-pb" onClick={() => stepBy(-1)} title="Step back 1°" aria-label="Step back"><SkipBack size={14} /></button>
                  <button className="pe-pb main" onClick={() => setPlay(x => !x)} title={play ? 'Pause' : 'Play'} aria-label={play ? 'Pause' : 'Play'}>{play ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}</button>
                  <button className="pe-pb" onClick={() => stepBy(1)} title="Step forward 1°" aria-label="Step forward"><SkipForward size={14} /></button>
                  <input className="pe-scrub" type="range" min={0} max={N * per - 1} step={1} value={Math.floor(pos)} onChange={e => { setPlay(false); seek(+e.target.value) }} aria-label="Position in cycle" style={{ '--p': `${(pos / (N * per)) * 100}%` } as React.CSSProperties} />
                  <span className="pe-time"><b>θ = {at.deg.toFixed(0)}°</b><em>t = {at.tLabel}</em></span>
                  <label className="pe-speed">Speed
                    <select value={speed} onChange={e => setSpeed(+e.target.value)}>{[0.1, 0.25, 0.5, 1, 2].map(x => <option key={x} value={x}>{x}×</option>)}</select>
                  </label>
                </div>
                <div className="pe-now"><Zap size={14} /><span>{sub(at.now)}</span></div>
                <div className="pe-event"><b>Last event:</b> {sub(at.event)}</div>
                {at.vals.length > 0 && <div className="pe-vals">{at.vals.map(x => <span key={x.label}>{sub(x.label)} <b>{x.value}</b></span>)}</div>}
              </div>
            )}
          </section>

          <aside className="em-panel em-live">
            <div className="em-ph"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Activity size={18} color="#ff7a1a" /> Live Measurements</span></div>
            <div className="em-meas">
              {ms.map(m => <div key={m.k}>{icon(m.ico)}<span>{m.label} ({sub(m.sym)})</span><b>{on && Number.isFinite(o[m.k]) ? f(o[m.k], m.dp) : '—'}<em>{m.unit}</em></b></div>)}
            </div>
          </aside>

          <div className="em-panel ec-g1"><div className="em-ph" style={{ fontSize: 14.5 }}>{wave.title}</div><PChart g={wave} height={190} cursor={cursorX} />{!on && <div className="em-chart-note">Press Run Simulation to see the waveforms.</div>}</div>
          <div className="em-panel ec-g2"><div className="em-ph" style={{ fontSize: 14.5 }}>{curve.title}</div><PChart g={curve} height={190} /></div>

          <aside className="em-panel em-res">
            <div className="em-ph">Performance Summary <small>{done}/{ck.list.length} objectives</small></div>
            <div className="em-chk pe-sum">{summary.map(([a, b]) => <div key={a} className={on ? 'ok' : ''}>{on ? <CheckCircle2 size={16} color="#22c55e" fill="rgba(34,197,94,.18)" /> : <Circle size={16} color="#475569" />}<span>{sub(a)} :</span><b>{on ? b : '—'}</b></div>)}</div>
            {on && <div className="ec-verdict"><CheckCircle2 size={20} /><span>{ck.verdict?.ok ? sub(ck.verdict.text) : `Simulation completed successfully! ${th.value !== null ? `Theory ${th.label} = ${f(th.value, 1)} ${th.unit}.` : sub(th.formula)}`}</span></div>}
            {!on && ck.verdict && <div className={`ec-verdict${ck.verdict.ok ? '' : ' bad'}`}>{ck.verdict.ok ? <CheckCircle2 size={20} /> : <ShieldAlert size={18} />}<span>{ck.verdict.text}</span></div>}
          </aside>
        </div>
      )}

      {tab === 'wave' && (
        <div className="em-page">
          {!on && <div className="em-msg warn" style={{ margin: 0 }}><TriangleAlert size={14} /><span>The supply is off. Press Run Simulation on the Circuit &amp; Simulation tab to see live waveforms.</span></div>}
          <div className="pe-scope">
            <div className="em-card"><h3 style={{ fontSize: 14 }}>{wave.title}</h3><PChart g={wave} height={220} cursor={cursorX} /></div>
            <div className="em-card"><h3 style={{ fontSize: 14 }}>Current Waveforms</h3><PChart g={waveGraph(exp.id, v, on, 'cur')} height={220} cursor={cursorX} /></div>
            <div className="em-card"><h3 style={{ fontSize: 14 }}>{waveGraph(exp.id, v, on, 'gate').title}</h3><PChart g={waveGraph(exp.id, v, on, 'gate')} height={220} cursor={cursorX} /></div>
            {sim.harm && <div className="em-card"><h3 style={{ fontSize: 14 }}>Output Voltage Spectrum <small style={{ color: '#94a3b8', fontWeight: 600 }}>THD {f(o.thdV, 1)} %</small></h3><Spectrum harm={sim.harm} height={220} /></div>}
            {def.kind === 'drive' && <div className="em-card"><h3 style={{ fontSize: 14 }}>Speed – Torque Characteristics</h3><PChart g={torqueSpeed(v)} height={220} /></div>}
          </div>
          <div className="em-card">
            <h3><Gauge size={16} /> Oscilloscope readings</h3>
            <div className="pe-kv">
              {(isRect || def.kind === 'chop' ? [['Average output', `${f(o.Vo, 2)} V`], ['RMS output', `${f(o.Vorms, 2)} V`], ['Form factor', f(o.FF, 3)], ['Ripple factor', f(o.RF, 3)], ['Peak load current', `${f(o.Ipk ?? o.Imax, 3)} A`], ['Min load current', `${f(o.Imin, 3)} A`], ['Extinction angle β', Number.isFinite(o.beta) && sim.mode === 'discontinuous' ? `${f(o.beta, 1)}°` : 'Continuous'], ['Supply current THD', `${f(o.thdI, 1)} %`]]
                : def.kind === 'inv' ? [['RMS output', `${f(o.Vorms, 2)} V`], ['Fundamental V₀₁', `${f(o.Vo1, 2)} V`], ['Voltage THD', `${f(o.thdV, 1)} %`], ['Load current I₀', `${f(o.Iorms, 3)} A`], ['Fundamental I₀₁', `${f(o.Io1, 3)} A`], ['Current THD', `${f(o.thdI, 2)} %`], ['Load angle', `${f(o.phi, 1)}°`], ['DC input current', `${f(o.Idc, 3)} A`]]
                : def.kind === 'acvc' || def.kind === 'cyclo' ? [['RMS output', `${f(o.Vorms, 2)} V`], ['Fundamental', `${f(o.Vo1, 2)} V`], ['Voltage THD', `${f(o.thdV, 1)} %`], ['Load current (rms)', `${f(o.Iorms, 3)} A`], ['Output power', `${f(o.Po, 1)} W`], ['Power factor', f(o.pf, 3)], ...(def.kind === 'acvc' ? [['Extinction angle β', `${f(o.beta, 1)}°`], ['Conduction angle γ', `${f(o.cond, 1)}°`]] : [['Output frequency', `${f(o.fo, 2)} Hz`]])]
                : [['Output voltage', `${f(o.Vo, 3)} V`], ['Output ripple ΔV₀', `${f(o.dVo, 4)} V (${f(o.ripple, 2)} %)`], ['Inductor current I_L', `${f(o.IL, 3)} A`], ['Inductor ripple ΔI_L', `${f(o.dIL, 3)} A`], ['I_L max / min', `${f(o.ILmax, 3)} / ${f(o.ILmin, 3)} A`], ['Input current', `${f(o.Iin, 3)} A`], ['Efficiency', `${f(o.eta, 2)} %`], ['Conduction mode', sim.mode === 'continuous' ? 'CCM' : 'DCM']]
              ).map(([a, b]) => <div key={a}><span>{sub(a)}</span><b>{on ? b : '—'}</b></div>)}
            </div>
          </div>
        </div>
      )}

      {tab === 'obs' && (
        <div className="em-page">
          <div className="em-card">
            <h3><Table2 size={16} /> Observation table</h3>
            <p className="sub">Readings are copied from the meters when you press <b>Record reading</b>. Vary the {sw.label.toLowerCase()} between readings. Orange columns are worked out from theory: {th.formula}.</p>
            {rows.length ? (
              <div className="em-scroll"><table className="em-tbl">
                <thead><tr><th>S.No</th>{cols.map(c => <th key={c.k}>{c.label}{c.unit ? ` (${c.unit})` : ''}</th>)}<th>Mode</th><th /></tr></thead>
                <tbody>{rows.map((r, i) => (
                  <tr key={r.n}>
                    <td>{i + 1}</td>
                    {cols.map(c => <td key={c.k} className={c.derived ? 'd' : ''} style={c.k === 'err' && Number.isFinite(r.out.err) ? { color: r.out.err <= 3 ? '#4ade80' : '#fbbf24', fontWeight: 700 } : undefined}>{f(c.src === 'in' ? r.in[c.k] : r.out[c.k], c.dp)}</td>)}
                    <td>{r.out.cont === 0 ? 'Disc.' : 'Cont.'}</td>
                    <td><button className="x" onClick={() => setRows(x => x.filter(y => y.n !== r.n))} title="Delete this reading"><Trash2 size={13} /></button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            ) : <div className="em-empty">No readings yet. Run the simulation, set the {sw.label.toLowerCase()} and press Record reading.</div>}
          </div>
          <div className="em-calc">
            <div className="em-card"><h3 style={{ fontSize: 14 }}>{curve.title}</h3><PChart g={curve} height={230} /></div>
            <div className="em-card"><h3><CheckCircle2 size={16} /> Objectives <small style={{ color: '#94a3b8' }}>{done}/{ck.list.length}</small></h3>
              <div className="em-chk">{ck.list.map(c => <div key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? <CheckCircle2 size={15} color="#4ade80" /> : <Circle size={15} color="#475569" />}{c.label}</div>)}</div>
              {ck.verdict && <div className={`ec-verdict${ck.verdict.ok ? '' : ' bad'}`} style={{ marginTop: 10 }}>{ck.verdict.ok ? <CheckCircle2 size={20} /> : <ShieldAlert size={18} />}<span>{sub(ck.verdict.text)}</span></div>}
            </div>
          </div>
          {rows.length > 0 && <div><button className="em-btn2" style={{ display: 'inline-flex' }} onClick={async () => { if (await mxConfirm({ title: 'Clear all readings?', message: 'All recorded readings for this experiment will be deleted.', confirmText: 'Clear', tone: 'danger' })) setRows([]) }}><Trash2 size={14} /> Clear all readings</button></div>}
        </div>
      )}

      {tab === 'comp' && <Components id={exp.id} v={v} />}

      {tab === 'calc' && (
        <div className="em-page">
          <div className="em-card"><h3><Calculator size={16} /> Formulas</h3><div className="em-formulas">{exp.formulas.map(x => <span key={x}>{x}</span>)}</div></div>
          <div className="em-card">
            <h3>Theoretical values</h3><p className="sub">Based on {rows.length ? 'your last recorded reading' : 'the present settings'}: {cs.basis}. Compare them with the measured values.</p>
            <div className="em-calc">{cs.answers.map(a => {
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
        </div>
      )}

      {tab === 'viva' && (
        <div className="em-page">
          <div className="em-card">
            <h3><MessageCircleQuestion size={16} /> Viva questions</h3>
            <p className="sub">Try to answer each question aloud before opening it.</p>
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
          <div className="em-card"><h3><Zap size={16} /> Theory</h3><ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.6, color: '#cbd5e1' }}>{exp.theory.map(x => <li key={x}>{x}</li>)}</ul></div>
          <div className="em-card"><h3>Formulas</h3><div className="em-formulas">{exp.formulas.map(x => <span key={x}>{x}</span>)}</div></div>
          <div className="em-card"><h3><Cpu size={16} /> Apparatus</h3><table className="em-tbl"><thead><tr><th>S.No</th><th>Apparatus</th><th>Range</th><th>Type</th><th>Qty</th></tr></thead><tbody>{exp.apparatus.map((a, i) => <tr key={a[0] + i}><td>{i + 1}</td><td>{a[0]}</td><td>{a[1]}</td><td>{a[2]}</td><td>{a[3]}</td></tr>)}</tbody></table></div>
          <div className="em-card"><h3><ShieldAlert size={16} /> Precautions</h3><ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7, color: '#cbd5e1' }}>{exp.precautions.map(x => <li key={x}>{x}</li>)}</ul></div>
          <div className="em-card"><p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>Simulation model: ideal switches (no on-state drop, instant switching), no source inductance (no overlap). Real readings are a few volts lower because of device drops and commutation overlap.</p></div>
        </div>
      )}

      {tab === 'report' && <Report exp={exp} v={v} rows={rows} answers={answers} revealed={revealed} studentName={studentName} sweepUnit={sweepUnit} />}
    </div>
  )
})
PeLab.displayName = 'PeLab'
export default PeLab

/* device stresses and load data — what a student needs to choose components */
function Components({ id, v }: { id: string; v: Record<string, number> }) {
  const d = PDEFS[id], s = simulate(id, v), o = s.out, k = d.kind
  const w = 2 * Math.PI * (v.f || v.fo || 50)
  const Lh = k === 'drive' ? v.La / 1000 : (v.L || 0) / 1000
  const Rr = k === 'drive' ? 1.5 : v.R
  const ac = ['hw', 'fw', 'semi', '3ph', 'acvc', 'cyclo', 'drive', 'inv'].includes(k)
  const load: [string, string][] = k === 'buck' || k === 'boost' || k === 'bb'
    ? [['Load resistance R', `${v.R} Ω`], ['Inductance L', `${v.L} µH`], ['Critical inductance L_crit', `${f(critL(k, v) * 1e6, 1)} µH`], ['Mode', s.mode === 'continuous' ? 'CCM (L > L_crit)' : 'DCM (L < L_crit)'], ['Capacitance C', `${v.C} µF`], ['L-C resonant frequency', `${f(1 / (2 * Math.PI * Math.sqrt(v.L * 1e-6 * v.C * 1e-6)), 0)} Hz`], ['Switching frequency', `${v.fs} kHz`], ['Inductor resistance r_L', `${v.rL} Ω`]]
    : [['Load resistance R', `${Rr} Ω`], ['Load inductance L', `${f(Lh * 1000, 0)} mH`], ['Time constant τ = L/R', `${f((Lh / Rr) * 1000, 2)} ms`], ...(ac ? [['Reactance ωL', `${f(w * Lh, 2)} Ω`] as [string, string], ['Load angle φ = tan⁻¹(ωL/R)', `${f((Math.atan2(w * Lh, Rr) * 180) / Math.PI, 1)}°`] as [string, string], ['Impedance Z', `${f(Math.hypot(Rr, w * Lh), 2)} Ω`] as [string, string]] : [['Chopping period T', `${f(1000 / v.fs, 3)} ms`] as [string, string], ['τ / T', f((Lh / Rr) * v.fs, 2)] as [string, string]])]
  const input: [string, string][] = ['hw', 'fw', 'semi', '3ph', 'drive'].includes(k)
    ? [['Supply current I_s (rms)', `${f(o.Isrms, 3)} A`], ['Fundamental I_s1 (rms)', `${f(o.Is1, 3)} A`], ['Displacement factor cos φ₁', f(o.dpf, 3)], ['Distortion factor I_s1 / I_s', f(o.Is1 / o.Isrms, 3)], ['Input power factor', f(o.pf, 3)], ['Supply current THD', `${f(o.thdI, 1)} %`]]
    : k === 'inv' ? [['DC input current', `${f(o.Idc, 3)} A`], ['Output power', `${f(o.Po, 1)} W`], ['Load PF (fundamental)', f(Math.cos((o.phi * Math.PI) / 180), 3)]]
    : k === 'acvc' || k === 'cyclo' ? [['Supply current (rms)', `${f(o.Isrms ?? o.Iorms, 3)} A`], ['Input power factor', f(o.pf, 3)], ['Output power', `${f(o.Po, 1)} W`]]
    : [['Input current (avg)', `${f(o.Iin, 3)} A`], ['Input power', `${f(o.Pin, 2)} W`], ...(o.Po !== undefined ? [['Output power', `${f(o.Po, 2)} W`] as [string, string]] : [])]
  return (
    <div className="em-page">
      <div className="em-card">
        <h3><Cpu size={16} /> Device stresses &amp; suggested ratings</h3>
        <p className="sub">Measured over one period of the present operating point. Suggested rating = 2 × peak voltage and 1.5 × rms current, rounded up to a standard device.</p>
        <div className="em-scroll"><table className="em-tbl">
          <thead><tr><th>Device</th><th>Peak voltage (PIV)</th><th>I avg</th><th>I rms</th><th>I peak</th><th>Suggested rating</th></tr></thead>
          <tbody>{s.dev.map(x => <tr key={x.name}><td><b>{x.name}</b></td><td>{f(x.Vpk, 1)} V</td><td>{f(x.Iavg, 3)} A</td><td>{f(x.Irms, 3)} A</td><td>{f(x.Ipk, 3)} A</td><td className="d">{rating(x)}</td></tr>)}</tbody>
        </table></div>
      </div>
      <div className="em-calc">
        <div className="em-card"><h3>Load</h3><div className="pe-kv one">{load.map(([a, b]) => <div key={a}><span>{sub(a)}</span><b>{b}</b></div>)}</div></div>
        <div className="em-card"><h3>Input side</h3><div className="pe-kv one">{input.map(([a, b]) => <div key={a}><span>{sub(a)}</span><b>{b}</b></div>)}</div></div>
      </div>
    </div>
  )
}

function Report({ exp, v, rows, answers, revealed, studentName }: { exp: EeeExperiment; v: Record<string, number>; rows: PReading[]; answers: Record<string, string>; revealed: string[]; studentName?: string; sweepUnit: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const cols = columns(exp.id), cs = calcs(exp.id, v, rows), ck = pchecks(exp.id, v, rows, answers, revealed)
  const sim = simulate(exp.id, v), wave = waveGraph(exp.id, v, true), curve = curveGraph(exp.id, v, rows)
  const print = () => {
    const w = window.open('', '_blank', 'width=960,height=1000'); if (!w || !ref.current) return
    w.document.write(`<html><head><title>${exp.title}</title><style>body{font-family:Segoe UI,system-ui,sans-serif;color:#0f172a;padding:28px;line-height:1.5;font-size:13px}h1{font-size:21px;margin:0 0 4px}h3{font-size:14px;margin:18px 0 6px;color:#c2410c}table{border-collapse:collapse;width:100%;font-size:11.5px;margin:4px 0}td,th{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#f1f5f9}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}svg{max-width:100%;height:auto}.meta{color:#475569}.ec-sch{background:#0f1b31;border-radius:8px}.em-legend{display:flex;gap:10px;font-size:10px}.em-legend i{display:inline-block;width:12px;height:3px;margin-right:4px;vertical-align:middle}</style></head><body>${ref.current.innerHTML}</body></html>`)
    w.document.close(); w.focus(); setTimeout(() => w.print(), 350)
  }
  return (
    <div className="mx-rep-wrap">
      <div className="mx-rep-acts"><button className="mx-btn" onClick={print}><Printer size={14} /> Print / save as PDF</button></div>
      <div className="mx-rep em-rep" ref={ref}>
        <h1>{exp.title}</h1>
        <p className="meta">Power Electronics Lab · {studentName || 'Student'} · {today()}</p>
        <h3>Aim</h3><p>{exp.aim}</p>
        <h3>Apparatus required</h3>
        <table><thead><tr><th>S.No</th><th>Apparatus</th><th>Range</th><th>Type</th><th>Qty</th></tr></thead><tbody>{exp.apparatus.map((a, i) => <tr key={a[0] + i}><td>{i + 1}</td><td>{a[0]}</td><td>{a[1]}</td><td>{a[2]}</td><td>{a[3]}</td></tr>)}</tbody></table>
        <h3>Circuit diagram</h3>
        <div style={{ background: '#0f1b31', borderRadius: 8, padding: 6 }}><PeSchematic id={exp.id} v={v} sim={sim} on={false} /></div>
        <h3>Theory</h3><ul>{exp.theory.map(x => <li key={x}>{x}</li>)}</ul>
        <h3>Formulas</h3><ul>{exp.formulas.map(x => <li key={x}>{x}</li>)}</ul>
        <h3>Procedure</h3><ol>{exp.procedure.map(x => <li key={x}>{x}</li>)}</ol>
        <h3>Observation table</h3>
        {rows.length ? <table><thead><tr><th>S.No</th>{cols.map(c => <th key={c.k}>{c.label}{c.unit ? ` (${c.unit})` : ''}</th>)}<th>Mode</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.n}><td>{i + 1}</td>{cols.map(c => <td key={c.k}>{f(c.src === 'in' ? r.in[c.k] : r.out[c.k], c.dp)}</td>)}<td>{r.out.cont === 0 ? 'Discontinuous' : 'Continuous'}</td></tr>)}</tbody></table>
          : <p>No readings recorded.</p>}
        <h3>Model calculations</h3>
        <p>{cs.basis}</p>
        {cs.answers.map(a => <div key={a.k} style={{ fontFamily: 'Consolas,monospace', fontSize: 11.5, background: '#f8fafc', padding: '6px 8px', borderRadius: 6, marginBottom: 6 }}><b>{a.label}</b>{a.steps.map(x => <div key={x}>{x}</div>)}{answers[a.k] && <div>Student's answer: {answers[a.k]} {a.unit} {answerOk(a, answers[a.k]) ? (revealed.includes(a.k) ? '(after solution)' : '✓') : '✗'}</div>}</div>)}
        <h3>Waveforms and graphs</h3><div className="grid2"><div><b style={{ fontSize: 12 }}>{wave.title}</b><PChart g={wave} light height={200} /></div><div><b style={{ fontSize: 12 }}>{curve.title}</b><PChart g={curve} light height={200} /></div></div>
        <h3>Result</h3>
        <div>{ck.list.map(c => <div key={c.label}>{c.ok ? '☑' : '☐'} {c.label}</div>)}</div>
        <p><b>{ck.verdict?.text || 'Record the readings to complete the result.'}</b></p>
        <h3>Precautions</h3><ol>{exp.precautions.map(x => <li key={x}>{x}</li>)}</ol>
      </div>
    </div>
  )
}
