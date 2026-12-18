/* Machine Simulation Lab — build a motor-driven gear / belt train, run it, and read speed, torque,
   power and efficiency (steady state + start-up transient). */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Activity, ChevronDown, ChevronRight, Cog, Gauge, Pause, Play, Plus, Printer, RotateCcw, Square, Trash2, Zap, Eye,
  BookOpen } from 'lucide-react'
import { gearOutline } from './cad/geom'
import {
  type Elem, type SimConfig, type Solution, BEARING_LABEL, COUPLING_LABEL, eid, simChecks, simReference, simStarter, solve, stepMotor,
  type BearingType, type CouplingType,
} from './sim/engine'
import type { MechExperiment } from './experiments'
import { mxConfirm } from './MxDialog'

export interface SimHandle { snapshot(): { data: string; results: string; done: number; total: number } }
interface Props { exp: MechExperiment; initial?: SimConfig | null; studentName?: string; onDirty?: () => void; onGuide?: () => void }
type Tab = 'setup' | 'results' | 'theory' | 'report'

const f = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '—')
const ratioTxt = (r: number) => (r >= 1 ? `${f(r, r % 1 ? 2 : 0)} : 1` : `1 : ${f(1 / r, 2)}`)
const MOTOR_KW = [0.37, 0.55, 0.75, 1.1, 1.5, 1.57, 2.2, 3.7, 5.5, 7.5]
const MOTOR_RPM = [720, 960, 1440, 1500, 2880]

/* gear outlines are cached per (module, Z) as an SVG path centred on 0,0 */
const pathCache = new Map<string, string>()
function gearPath(m: number, z: number) {
  const k = `${m}|${z}`
  if (!pathCache.has(k)) { const { pts } = gearOutline(m, z, 20, 3); pathCache.set(k, 'M' + pts.map(p => `${p[0].toFixed(2)},${(-p[1]).toFixed(2)}`).join('L') + 'Z') }
  return pathCache.get(k)!
}

const Group = ({ title, icon, children, open: o = false }: { title: string; icon: ReactNode; children: ReactNode; open?: boolean }) => {
  const [open, setOpen] = useState(o)
  return (
    <div className="mx-grp">
      <button className="mx-grp-h big" onClick={() => setOpen(!open)}><span className="ic">{icon}</span>{title}{open ? <ChevronDown size={13} className="end" /> : <ChevronRight size={13} className="end" />}</button>
      {open && <div className="mx-grp-b">{children}</div>}
    </div>
  )
}
const NumIn = ({ value, onChange, min, max, step = 1, unit }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string }) => {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const commit = () => { const v = parseFloat(t); if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v))); else setT(String(value)) }
  return <span className="mx-num"><input value={t} onChange={e => setT(e.target.value)} onBlur={commit} onKeyDown={e => e.key === 'Enter' && commit()} step={step} inputMode="decimal" />{unit && <em>{unit}</em>}</span>
}

/* ─────────── mini line chart ─────────── */
function Chart({ data, color, label, unit, tMax }: { data: [number, number][]; color: string; label: string; unit: string; tMax: number }) {
  const W = 300, H = 120, pad = { l: 40, r: 8, t: 10, b: 20 }
  const yMax = Math.max(1e-6, ...data.map(d => d[1])) * 1.15
  const X = (t: number) => pad.l + (t / tMax) * (W - pad.l - pad.r), Y = (v: number) => H - pad.b - (v / yMax) * (H - pad.t - pad.b)
  const ticks = [0, 0.5, 1].map(k => yMax * k)
  return (
    <div className="mx-chart">
      <div className="mx-chart-h"><b>{label}</b><span style={{ color }}>{data.length ? f(data[data.length - 1][1], 1) : '—'} {unit}</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {ticks.map(v => <g key={v}><line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} className="gl" /><text x={pad.l - 5} y={Y(v) + 3} className="tk" textAnchor="end">{v >= 100 ? v.toFixed(0) : v.toFixed(1)}</text></g>)}
        {[0, tMax / 2, tMax].map(t => <text key={t} x={X(t)} y={H - 5} className="tk" textAnchor="middle">{t.toFixed(1)} s</text>)}
        {data.length > 1 && <polyline points={data.map(d => `${X(d[0]).toFixed(1)},${Y(d[1]).toFixed(1)}`).join(' ')} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  )
}

/* ─────────── live trend (dark telemetry card) ─────────── */
function Trend({ data, target, tMax, color }: { data: [number, number][]; target: number; tMax: number; color: string }) {
  const W = 320, H = 92, pad = { l: 34, r: 6, t: 8, b: 16 }
  const yMax = Math.max(1, target, ...data.map(d => d[1])) * 1.12
  const X = (t: number) => pad.l + (t / tMax) * (W - pad.l - pad.r), Y = (v: number) => H - pad.b - (v / yMax) * (H - pad.t - pad.b)
  const pts = data.map(d => `${X(d[0]).toFixed(1)},${Y(d[1]).toFixed(1)}`)
  const lbl = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0))
  return (
    <svg className="mx-trend-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <defs><linearGradient id="mxTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {[0, 0.5, 1].map(k => <g key={k}><line x1={pad.l} x2={W - pad.r} y1={Y(yMax * k / 1.12)} y2={Y(yMax * k / 1.12)} className="gl" /><text x={pad.l - 5} y={Y(yMax * k / 1.12) + 3} className="tk" textAnchor="end">{lbl(yMax * k / 1.12)}</text></g>)}
      {[0, tMax / 2, tMax].map(t => <text key={t} x={X(t)} y={H - 3} className="tk" textAnchor={t === 0 ? 'start' : t === tMax ? 'end' : 'middle'}>{t.toFixed(0)}s</text>)}
      {target > 0 && <line x1={pad.l} x2={W - pad.r} y1={Y(target)} y2={Y(target)} className="tg" />}
      {pts.length > 1 && <polygon points={`${X(data[0][0])},${Y(0)} ${pts.join(' ')} ${X(data[data.length - 1][0])},${Y(0)}`} fill="url(#mxTrendFill)" />}
      {pts.length > 1 && <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
    </svg>
  )
}

/* ─────────── drive-train view ─────────── */
function TrainView({ cfg, sol, angle, selId, onSel, running }: { cfg: SimConfig; sol: Solution; angle: number; selId: string | null; onSel: (id: string) => void; running: boolean }) {
  const st = sol.states
  if (!st.length) return <div className="mx-blank dark">Add a gear or pulley from the Components panel to build the drive.</div>
  // angle of each element from the motor angle (meshing phase keeps teeth interlocked)
  const ang: number[] = []
  st.forEach((s, i) => {
    const prev = st[i - 1]
    if (!prev || s.rel === 'motor') ang.push(angle)
    else if (s.rel === 'shaft') ang.push(ang[i - 1])
    else if (s.rel === 'belt') ang.push(ang[i - 1] * (prev.size / s.size))
    else ang.push(Math.PI - Math.PI / s.size - ang[i - 1] * (prev.size / s.size))
  })
  const maxR = Math.max(...st.map(s => s.r))
  const motorW = Math.max(110, maxR * 1.1), motorH = Math.max(80, maxR * 1.1)
  const x0 = st[0].x - maxR - motorW - 30, x1 = Math.max(...st.map(s => s.x + s.r)) + 30
  const baseY = maxR + 42
  const y0 = -maxR - 78
  const vb = `${x0} ${y0} ${x1 - x0} ${baseY + 34 - y0}`
  const k = Math.max(0.6, (x1 - x0) / 620) // keeps labels a readable size whatever the train length
  const shafts = Array.from(new Set(st.map(s => s.shaft))).map(sh => st.find(s => s.shaft === sh)!)
  const deg = (a: number) => (-a * 180) / Math.PI
  return (
    <svg className="mx-train" viewBox={vb} preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id="mxSteel" cx="40%" cy="35%" r="75%"><stop offset="0" stopColor="#e2e8f0" /><stop offset=".55" stopColor="#94a3b8" /><stop offset="1" stopColor="#475569" /></radialGradient>
        <radialGradient id="mxSteel2" cx="40%" cy="35%" r="75%"><stop offset="0" stopColor="#f1f5f9" /><stop offset=".6" stopColor="#b6c2d2" /><stop offset="1" stopColor="#64748b" /></radialGradient>
        <linearGradient id="mxMotor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b82f6" /><stop offset=".5" stopColor="#1d4ed8" /><stop offset="1" stopColor="#1e3a8a" /></linearGradient>
        <linearGradient id="mxBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cbd5e1" /><stop offset="1" stopColor="#64748b" /></linearGradient>
        <marker id="mxArr" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#ff7a1a" /></marker>
      </defs>
      {/* base plate */}
      <rect x={x0 + 10} y={baseY} width={x1 - x0 - 20} height={16} rx={4} fill="url(#mxBase)" stroke="#475569" />
      {/* pedestals (bearing blocks) under each shaft */}
      {shafts.map(s => <g key={'ped' + s.shaft}><path d={`M${s.x - 16},${baseY} L${s.x - 9},${12} L${s.x + 9},${12} L${s.x + 16},${baseY} Z`} fill="#334155" opacity=".9" /><circle cx={s.x} cy={0} r={13} fill="#1e293b" stroke="#64748b" /></g>)}
      {/* motor */}
      <g>
        <rect x={st[0].x - maxR - motorW - 10} y={-motorH / 2} width={motorW} height={motorH} rx={12} fill="url(#mxMotor)" stroke="#1e3a8a" />
        {Array.from({ length: 7 }, (_, i) => <rect key={i} x={st[0].x - maxR - motorW + 4 + i * ((motorW - 34) / 6)} y={-motorH / 2 - 5} width={5} height={motorH + 10} rx={2} fill="#1e40af" />)}
        <rect x={st[0].x - maxR - 16} y={-motorH * 0.32} width={10} height={motorH * 0.64} rx={3} fill="#1e3a8a" />
        <rect x={st[0].x - maxR - motorW + 6} y={motorH / 2 - 2} width={motorW - 32} height={baseY - motorH / 2 + 2} fill="#1e293b" />
        <text x={st[0].x - maxR - motorW / 2 - 10} y={-4 * k} className="mx-motor-t" textAnchor="middle" style={{ fontSize: 9.5 * k }}>{cfg.motorKW} kW</text>
        <text x={st[0].x - maxR - motorW / 2 - 10} y={9 * k} className="mx-motor-t" textAnchor="middle" style={{ fontSize: 9.5 * k }}>{cfg.motorRpm} rpm</text>
      </g>
      {/* motor shaft */}
      <rect x={st[0].x - maxR - 8} y={-5} width={maxR + 8} height={10} fill="#94a3b8" stroke="#475569" />
      {/* belts (behind pulleys) */}
      {st.map((s, i) => {
        if (s.rel !== 'belt') return null
        const a = st[i - 1], d = s.x - a.x, beta = Math.acos(Math.max(-1, Math.min(1, (a.r - s.r) / d)))
        const P = (cx: number, r: number, t: number) => `${(cx + r * Math.cos(t)).toFixed(1)},${(r * Math.sin(t)).toFixed(1)}`
        const pth = `M${P(a.x, a.r, -beta)} L${P(s.x, s.r, -beta)} A${s.r},${s.r} 0 ${2 * beta > Math.PI ? 1 : 0} 1 ${P(s.x, s.r, beta)} L${P(a.x, a.r, beta)} A${a.r},${a.r} 0 ${2 * Math.PI - 2 * beta > Math.PI ? 1 : 0} 1 ${P(a.x, a.r, -beta)}`
        return <path key={'belt' + s.id} d={pth} fill="none" stroke="#0f172a" strokeWidth={7} strokeLinejoin="round" strokeDasharray={running ? '14 6' : undefined} strokeDashoffset={-(ang[i - 1] * a.r) % 20} />
      })}
      {/* gears & pulleys (compound gears on the same shaft drawn in front) */}
      {st.map((s, i) => {
        const sel = s.id === selId
        return (
          <g key={s.id} transform={`translate(${s.x},0)`} onClick={() => onSel(s.id)} style={{ cursor: 'pointer' }}>
            {s.kind === 'gear' ? (
              <g transform={`rotate(${deg(ang[i])})`}>
                <path d={gearPath(cfg.module, s.size)} fill={s.rel === 'shaft' ? 'url(#mxSteel2)' : 'url(#mxSteel)'} stroke={sel ? '#ff7a1a' : '#334155'} strokeWidth={sel ? 2.2 : 0.8} />
                <circle r={Math.max(6, s.r * 0.62)} fill="none" stroke="#64748b" strokeWidth={0.8} opacity=".7" />
                {Array.from({ length: 4 }, (_, k) => <circle key={k} cx={s.r * 0.42 * Math.cos(k * Math.PI / 2)} cy={s.r * 0.42 * Math.sin(k * Math.PI / 2)} r={Math.max(2, s.r * 0.09)} fill="#475569" opacity=".75" />)}
                <line x1={0} y1={0} x2={s.r * 0.62} y2={0} stroke="#ff7a1a" strokeWidth={2} opacity=".85" />
              </g>
            ) : (
              <g transform={`rotate(${deg(ang[i])})`}>
                <circle r={s.r} fill="url(#mxSteel)" stroke={sel ? '#ff7a1a' : '#334155'} strokeWidth={sel ? 2.2 : 1} />
                <circle r={s.r * 0.86} fill="none" stroke="#475569" strokeWidth={1.2} />
                {Array.from({ length: 5 }, (_, k) => <line key={k} x1={0} y1={0} x2={s.r * 0.82 * Math.cos((k * 2 * Math.PI) / 5)} y2={s.r * 0.82 * Math.sin((k * 2 * Math.PI) / 5)} stroke="#64748b" strokeWidth={Math.max(3, s.r * 0.08)} strokeLinecap="round" />)}
              </g>
            )}
            <circle r={9} fill="#2563eb" stroke="#1e3a8a" />
            <circle r={3.5} fill="#e2e8f0" />
          </g>
        )
      })}
      {/* direction arrows + labels */}
      {st.map((s, i) => {
        const r = s.r + 10, a0 = -2.3, a1 = -0.85
        const [from, to] = s.dir === 1 ? [a1, a0] : [a0, a1]
        const P = (t: number) => `${(s.x + r * Math.cos(t)).toFixed(1)},${(r * Math.sin(t)).toFixed(1)}`
        const front = s.rel === 'shaft' || st[i + 1]?.rel === 'shaft'
        const onShaft = st.filter(q => Math.abs(q.x - s.x) < 0.5)
        const ly = -(Math.max(...onShaft.map(q => q.r)) + 14 + 22 * k) - onShaft.indexOf(s) * 36 * k
        return (
          <g key={'lb' + s.id}>
            {!front && <path d={`M${P(from)} A${r},${r} 0 0 ${s.dir === 1 ? 0 : 1} ${P(to)}`} fill="none" stroke="#ff7a1a" strokeWidth={2.4} markerEnd="url(#mxArr)" />}
            <g transform={`translate(${s.x},${ly}) scale(${k})`}>
              <rect x={-30} y={-17} width={60} height={30} rx={6} className="mx-tag" />
              <text y={-4} textAnchor="middle" className="mx-tag-t">{s.label}</text>
              <text y={8.5} textAnchor="middle" className="mx-tag-s">{s.kind === 'gear' ? `Z = ${s.size}` : `Ø ${s.size}`}</text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}

/* ═══════════════════════════ component ═══════════════════════════ */
const MachineSimLab = forwardRef<SimHandle, Props>(({ exp, initial, studentName, onDirty, onGuide }, ref) => {
  const [cfg, setCfgRaw] = useState<SimConfig>(() => initial?.elems ? initial : simStarter(exp.id))
  const [tab, setTab] = useState<Tab>('setup')
  const [selId, setSelId] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [ran, setRan] = useState(false)
  const [speed, setSpeed] = useState(1)
  const sol = useMemo(() => solve(cfg), [cfg])
  const checks = useMemo(() => simChecks(exp.id, cfg, sol, ran), [exp.id, cfg, sol, ran])
  const done = checks.filter(c => c.ok).length
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } onDirty?.() }, [cfg]) // eslint-disable-line react-hooks/exhaustive-deps

  // simulation state
  const sim = useRef({ t: 0, rpm: 0, angle: 0, hist: [] as { t: number; rpm: number; tq: number }[] })
  const [frame, setFrame] = useState(0)
  const T_MAX = 4
  const setCfg = (fn: (c: SimConfig) => SimConfig) => { setCfgRaw(c => fn(c)); resetSim(); setRan(false) }
  const resetSim = () => { sim.current = { t: 0, rpm: 0, angle: 0, hist: [] }; setFrame(x => x + 1) }

  useEffect(() => {
    if (!running) return
    let raf = 0, last = performance.now()
    const loop = (now: number) => {
      const dtReal = Math.min(0.05, (now - last) / 1000); last = now
      const s = sim.current
      if (!sol.errors.length) {
        let dt = dtReal * speed * 0.6 // simulated time runs a little slower than real time so the start-up is visible
        let tq = s.hist.length ? s.hist[s.hist.length - 1].tq : 0
        while (dt > 0) { const h = Math.min(0.002, dt); const r = stepMotor(sol, cfg, s.rpm, h); s.rpm = r.rpm; tq = r.torque; s.t += h; dt -= h }
        if (s.t <= T_MAX && (!s.hist.length || s.t - s.hist[s.hist.length - 1].t > 0.02)) s.hist.push({ t: s.t, rpm: s.rpm, tq })
        if (s.t > 0.5 && Math.abs(s.rpm - (cfg.motorRpm - sol.slipRpm)) / cfg.motorRpm < 0.01) setRan(true)
        // animation: real rpm would be a blur, so the picture is slowed to about one motor turn every 2 s
        s.angle += ((s.rpm / cfg.motorRpm) * Math.PI * dtReal * speed)
      }
      setFrame(x => (x + 1) % 1e9)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [running, sol, cfg, speed])

  const s = sim.current
  const live = running || s.t > 0
  const curRatio = s.rpm / cfg.motorRpm
  const liveOut = live ? sol.outRpm * curRatio : 0
  void frame

  /* ── editing ── */
  const sel = cfg.elems.find(e => e.id === selId) || null
  const add = (kind: 'gear' | 'pulley', rel: Elem['rel']) => {
    const e: Elem = { id: eid(), kind, rel: cfg.elems.length ? rel : 'motor', size: kind === 'gear' ? (rel === 'shaft' ? 18 : 40) : (rel === 'shaft' ? 80 : 160) }
    setCfg(c => ({ ...c, elems: [...c.elems, e] })); setSelId(e.id)
  }
  const removeSel = async () => {
    if (!sel) return
    const i = cfg.elems.findIndex(e => e.id === sel.id)
    if (i < cfg.elems.length - 1 && !(await mxConfirm({ title: 'Remove this element?', message: 'Everything after it in the drive train will be removed too.', confirmText: 'Remove', tone: 'danger' }))) return
    setCfg(c => ({ ...c, elems: c.elems.slice(0, i) })); setSelId(null)
  }
  const last = cfg.elems[cfg.elems.length - 1]
  const canMesh = !last || last.kind === 'gear', canBelt = !!last && last.kind === 'pulley'
  const runToggle = () => { if (sol.errors.length) return; if (!running && s.t >= T_MAX) resetSim(); setRunning(r => !r) }
  const reset = () => { setRunning(false); resetSim() }

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const lines = [
        `${exp.title}: ${done}/${checks.length} checks passed.`,
        `Motor ${cfg.motorKW} kW @ ${cfg.motorRpm} rpm → output ${f(sol.outRpm, 1)} rpm (${sol.outDir === 1 ? 'same direction' : 'reversed'}), ratio ${ratioTxt(sol.ratio)}.`,
        `Output torque ${f(sol.outTorque)} N·m, power ${f(sol.outKW, 3)} kW, overall efficiency ${f(sol.eta * 100, 1)} %${cfg.loadTorque > 0 ? `, load ${cfg.loadTorque} N·m${sol.overload ? ' (OVERLOADED)' : ''}` : ''}.`,
        `Train: ${sol.states.map(x => `${x.label} ${x.kind === 'gear' ? 'Z' + x.size : 'Ø' + x.size} (${f(Math.abs(x.rpm), 1)} rpm)`).join(' → ')}`,
      ]
      return { data: JSON.stringify(cfg), results: lines.join('\n'), done, total: checks.length }
    },
  }), [cfg, sol, checks, done, exp.title])

  const TABS: [Tab, string][] = [['setup', 'Setup'], ['results', 'Results'], ['theory', 'Theory'], ['report', 'Report']]
  const spd = live ? Math.abs(liveOut) : sol.outRpm
  const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0))
  const kpis = [
    { icon: <Gauge size={16} />, label: 'Speed', value: f(spd, 0), unit: 'rpm', sub: live ? `${f(clamp01(spd / Math.max(1, sol.outRpm)) * 100, 0)} % of ${f(sol.outRpm, 0)} rpm` : `Ratio ${f(sol.ratio, 2)} : 1`, pct: live ? clamp01(spd / Math.max(1, sol.outRpm)) : 1, c: '#38bdf8' },
    { icon: <Cog size={16} />, label: 'Torque', value: f(sol.outTorque), unit: 'N·m', sub: `Rated ${f(sol.ratedOutTorque)} N·m`, pct: clamp01(sol.outTorque / Math.max(1e-6, sol.ratedOutTorque)), over: sol.outTorque > sol.ratedOutTorque * 1.02, c: '#f59e0b' },
    { icon: <Zap size={16} />, label: 'Power', value: f(sol.outKW), unit: 'kW', sub: `Motor ${cfg.motorKW} kW`, pct: clamp01(sol.outKW / Math.max(1e-6, cfg.motorKW)), over: sol.overload, c: '#facc15' },
    { icon: <Activity size={16} />, label: 'Efficiency', value: f(sol.eta * 100, 1), unit: '%', sub: `${f((1 - sol.eta) * sol.inKW * 1000, 0)} W lost`, pct: clamp01(sol.eta), c: '#22c55e' },
  ]
  const status = sol.errors.length ? { k: 'err', t: 'Check set-up' } : sol.overload ? { k: 'bad', t: 'Overloaded' } : running ? (ran ? { k: 'ok', t: 'Steady state' } : { k: 'run', t: 'Starting up' }) : s.t > 0 ? { k: 'pause', t: ran ? 'Paused · steady' : 'Paused' } : { k: 'idle', t: 'Ready' }
  return (
    <div className="mx-ws">
      <div className="mx-ws-top">
        <div className="mx-tabs">{TABS.map(([k, l]) => <button key={k} className={`mx-tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{l}</button>)}</div>
        <div className="mx-acts">
          <button className="mx-btn ghost" onClick={async () => { if (await mxConfirm({ title: 'Load the reference set-up?', message: 'Your current drive train will be replaced with the reference set-up for this experiment.', confirmText: 'Load reference' })) { setCfg(() => simReference(exp.id)); setSelId(null) } }}><Eye size={14} /> Reference</button>
          <button className="mx-btn ghost" onClick={reset}><RotateCcw size={14} /> Reset</button>
          <button className="mx-btn" onClick={runToggle} disabled={!!sol.errors.length || !cfg.elems.length}>{running ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Run Simulation</>}</button>
          {onGuide && <button className="mx-btn guide" onClick={onGuide} title="Aim, procedure and theory for this experiment"><BookOpen size={14} /> Guide</button>}
        </div>
      </div>

      {tab === 'setup' && (
        <div className="mx-body sim">
          <aside className="mx-panel mx-left">
            <div className="mx-ph">Components</div>
            <Group title="Power Source" icon={<Zap size={15} />} open>
              <label className="mx-row"><span>Motor speed</span><select className="mx-in" value={cfg.motorRpm} onChange={e => setCfg(c => ({ ...c, motorRpm: +e.target.value }))}>{MOTOR_RPM.map(v => <option key={v} value={v}>{v} rpm</option>)}</select></label>
              <label className="mx-row"><span>Rated power</span><select className="mx-in" value={cfg.motorKW} onChange={e => setCfg(c => ({ ...c, motorKW: +e.target.value }))}>{MOTOR_KW.map(v => <option key={v} value={v}>{v} kW</option>)}</select></label>
            </Group>
            <Group title="Gears" icon={<Cog size={15} />} open>
              <label className="mx-row"><span>Module (all gears)</span><select className="mx-in" value={cfg.module} onChange={e => setCfg(c => ({ ...c, module: +e.target.value }))}>{[1, 1.5, 2, 2.5, 3, 4, 5].map(v => <option key={v} value={v}>{v} mm</option>)}</select></label>
              <button className="mx-add" onClick={() => add('gear', 'mesh')} disabled={!canMesh}><Plus size={13} /> {cfg.elems.length ? 'Meshing gear' : 'Gear on motor shaft'}</button>
              <button className="mx-add" onClick={() => add('gear', 'shaft')} disabled={!cfg.elems.length}><Plus size={13} /> Gear on same shaft (compound)</button>
            </Group>
            <Group title="Belts & Pulleys" icon={<span className="mx-belt-ic" />}>
              <button className="mx-add" onClick={() => add('pulley', cfg.elems.length ? 'shaft' : 'motor')}><Plus size={13} /> {cfg.elems.length ? 'Pulley on same shaft' : 'Pulley on motor shaft'}</button>
              <button className="mx-add" onClick={() => add('pulley', 'belt')} disabled={!canBelt}><Plus size={13} /> Belted pulley</button>
            </Group>
            <Group title="Bearings" icon={<span className="mx-brg-ic" />}>
              {(Object.keys(BEARING_LABEL) as BearingType[]).map(b => <label key={b} className="mx-radio"><input type="radio" checked={cfg.bearing === b} onChange={() => setCfg(c => ({ ...c, bearing: b }))} />{BEARING_LABEL[b]}</label>)}
            </Group>
            <Group title="Couplings" icon={<span className="mx-cpl-ic" />}>
              {(Object.keys(COUPLING_LABEL) as CouplingType[]).map(b => <label key={b} className="mx-radio"><input type="radio" checked={cfg.coupling === b} onChange={() => setCfg(c => ({ ...c, coupling: b }))} />{COUPLING_LABEL[b]}</label>)}
            </Group>
            <Group title="Loads" icon={<span className="mx-load-ic" />} open={cfg.loadTorque > 0}>
              <div className="mx-row"><span>Load torque on output</span><NumIn value={cfg.loadTorque} min={0} max={5000} step={1} unit="N·m" onChange={v => setCfg(c => ({ ...c, loadTorque: v }))} /></div>
              <p className="mx-muted">0 = no load (shows the rated capacity of the drive).</p>
              <div className="mx-row"><span>Driven machine inertia</span><NumIn value={cfg.loadInertia ?? 0.2} min={0} max={50} step={0.05} unit="kg·m²" onChange={v => setCfg(c => ({ ...c, loadInertia: v }))} /></div>
              <p className="mx-muted">Sets how long the drive takes to start up.</p>
            </Group>
          </aside>

          <div className="mx-view-wrap">
            <div className="mx-view light">
              <TrainView cfg={cfg} sol={sol} angle={s.angle} selId={selId} onSel={setSelId} running={running} />
              {!!sol.errors.length && <div className="mx-err">{sol.errors.map(e => <div key={e}>⚠ {e}</div>)}</div>}
              {sol.overload && <div className="mx-err warn">⚠ Motor overloaded: the load needs {f(sol.requiredKW)} kW at the input but the motor is rated {cfg.motorKW} kW.</div>}
              <div className="mx-slow">Animation slowed for visibility</div>
            </div>
            <div className="mx-deck">
              <div className="mx-transport">
                <button onClick={runToggle} className="go" disabled={!!sol.errors.length || !cfg.elems.length}>{running ? <><Pause size={14} /> Pause</> : <><Play size={14} /> {s.t > 0 && s.t < T_MAX ? 'Resume' : 'Run'}</>}</button>
                <button onClick={reset} className="sq" title="Stop and reset"><Square size={12} /></button>
                <span className={`mx-status ${status.k}`}><i />{status.t}</span>
                <div className="mx-track">
                  <div className="bar"><i style={{ width: `${Math.min(100, (s.t / T_MAX) * 100)}%` }} /></div>
                  <div className="ticks">{[0, 1, 2, 3, 4].map(t => <span key={t}>{t}s</span>)}</div>
                </div>
                <span className="mx-clock"><b>{f(Math.min(s.t, T_MAX), 2)}</b> / {f(T_MAX, 2)} s</span>
                <div className="mx-seg" role="group" aria-label="Playback speed">{[0.25, 0.5, 1, 2, 4].map(v => <button key={v} className={speed === v ? 'on' : ''} onClick={() => setSpeed(v)}>{v}×</button>)}</div>
              </div>
              <div className="mx-tele">
                {kpis.map(k => (
                  <div key={k.label} className={`mx-tile${'over' in k && k.over ? ' over' : ''}`} style={{ ['--c' as string]: k.c }}>
                    <div className="hd"><span>{k.label}</span><em>{k.icon}</em></div>
                    <div className="val"><b>{k.value}</b><small>{k.unit}</small></div>
                    <div className="meter"><i style={{ width: `${k.pct * 100}%` }} /></div>
                    <div className="sub">{k.sub}</div>
                  </div>
                ))}
                <div className="mx-tile trend" style={{ ['--c' as string]: '#a78bfa' }}>
                  <div className="hd"><span>Speed trend</span><em className="lg"><i /> rpm <i className="dash" /> target</em></div>
                  {s.hist.length > 1
                    ? <Trend data={s.hist.map(h => [h.t, Math.abs(h.rpm * sol.outRpm / cfg.motorRpm)] as [number, number])} target={sol.outRpm} tMax={T_MAX} color="#a78bfa" />
                    : <div className="empty"><Play size={13} /> Run the simulation to record the start-up curve</div>}
                </div>
              </div>
            </div>
          </div>

          <aside className="mx-panel mx-right">
            <div className="mx-ph">Simulation Parameters</div>
            <div className="mx-row"><span>Motor speed</span><b className="mx-val">{cfg.motorRpm} rpm</b></div>
            {cfg.elems.map((e, i) => {
              const st = sol.states[i]
              return (
                <div key={e.id} className={`mx-row elem${e.id === selId ? ' on' : ''}`} onClick={() => setSelId(e.id)}>
                  <span>{st?.label} {e.kind === 'gear' ? 'teeth (Z)' : 'dia (mm)'}<small>{e.rel === 'motor' ? 'on motor shaft' : e.rel === 'mesh' ? 'meshes with previous' : e.rel === 'belt' ? 'belted to previous' : 'same shaft as previous'}</small></span>
                  <NumIn value={e.size} min={e.kind === 'gear' ? 8 : 30} max={e.kind === 'gear' ? 150 : 600} onChange={v => setCfg(c => ({ ...c, elems: c.elems.map(x => (x.id === e.id ? { ...x, size: e.kind === 'gear' ? Math.round(v) : v } : x)) }))} />
                </div>
              )
            })}
            {sel && <button className="mx-btn ghost wide danger" onClick={removeSel}><Trash2 size={13} /> Remove {sol.states.find(x => x.id === sel.id)?.label}</button>}
            <div className="mx-ph" style={{ marginTop: 14 }}>Results</div>
            <div className="mx-res">
              <div><span>Output speed</span><b>{f(sol.outRpm, 1)} rpm</b></div>
              <div><span>Direction</span><b>{sol.outDir === 1 ? 'Same as motor' : 'Reversed'}</b></div>
              <div><span>Overall ratio</span><b>{ratioTxt(sol.ratio)}</b></div>
              <div><span>Output torque</span><b>{f(sol.outTorque)} N·m</b></div>
              <div><span>Output power</span><b>{f(sol.outKW, 3)} kW</b></div>
              <div><span>Motor torque{cfg.loadTorque > 0 ? '' : ' (rated)'}</span><b>{f(sol.motorTorque)} N·m</b></div>
              <div><span>Motor load</span><b className={sol.overload ? 'bad' : ''}>{cfg.loadTorque > 0 ? `${f(sol.motorLoadPct, 0)} %` : 'No load set'}</b></div>
              <div><span>Efficiency</span><b>{f(sol.eta * 100, 1)} %</b></div>
            </div>
            <div className="mx-chk">
              <div className="mx-sub">Experiment checklist <em>{done}/{checks.length}</em></div>
              {checks.map(c => <div key={c.label} className={c.ok ? 'ok' : ''}><i>{c.ok ? '✓' : ''}</i>{c.label}</div>)}
            </div>
          </aside>
        </div>
      )}

      {tab === 'results' && (
        <div className="mx-an">
          <div className="mx-kpis">
            <div><small>Overall ratio</small><b>{ratioTxt(sol.ratio)}</b></div>
            <div><small>Output speed</small><b>{f(sol.outRpm, 1)}<em> rpm</em></b></div>
            <div><small>Output torque</small><b>{f(sol.outTorque)}<em> N·m</em></b></div>
            <div><small>Overall efficiency</small><b>{f(sol.eta * 100, 1)}<em> %</em></b></div>
          </div>
          <div className="mx-card">
            <div className="mx-sub">Element-wise results</div>
            <table><thead><tr><th>Element</th><th>Size</th><th>Joined by</th><th>Shaft</th><th>Speed (rpm)</th><th>Direction</th><th>Power (kW)</th><th>Torque (N·m)</th></tr></thead>
              <tbody>{sol.states.map(x => <tr key={x.id}><td>{x.label}</td><td>{x.kind === 'gear' ? `Z = ${x.size}` : `Ø ${x.size} mm`}</td><td>{x.rel === 'motor' ? 'Motor shaft' : x.rel === 'mesh' ? 'Gear mesh' : x.rel === 'belt' ? 'Belt' : 'Same shaft'}</td><td>S{x.shaft + 1}</td><td>{f(Math.abs(x.rpm), 1)}</td><td>{x.dir === 1 ? '↻ CW' : '↺ CCW'}</td><td>{f(x.powerKW, 3)}</td><td>{f(x.torque)}</td></tr>)}</tbody></table>
            <p className="mx-muted">Efficiencies used: gear mesh 98 %, V-belt 95.5 %, {BEARING_LABEL[cfg.bearing].toLowerCase()} per shaft, {COUPLING_LABEL[cfg.coupling].toLowerCase()}. {cfg.loadTorque > 0 ? 'Values are at the set load.' : 'With no load, torque and power show the rated capacity at the output.'}</p>
          </div>
          <div className="mx-charts2">
            <Chart data={s.hist.map(h => [h.t, Math.abs(h.rpm * sol.outRpm / cfg.motorRpm)] as [number, number])} color="#7c3aed" label="Output speed vs time" unit="rpm" tMax={T_MAX} />
            <Chart data={s.hist.map(h => [h.t, h.tq] as [number, number])} color="#f59e0b" label="Motor torque vs time" unit="N·m" tMax={T_MAX} />
          </div>
          {!s.hist.length && <p className="mx-muted">Run the simulation in the Setup tab to record the start-up curves.</p>}
        </div>
      )}

      {tab === 'theory' && (
        <div className="mx-rep">
          <h1>{exp.title}</h1>
          <h2>Aim</h2><p>{exp.aim}</p>
          <h2>Theory</h2><ul>{exp.theory.map(t => <li key={t}>{t}</li>)}</ul>
          <h2>Key formulas</h2>
          <ul>
            <li>Gear pair: n₁ Z₁ = n₂ Z₂ → i = Z₂ / Z₁; belt drive: n₁ D₁ = n₂ D₂.</li>
            <li>Compound train: i = Π (driven teeth) / Π (driver teeth).</li>
            <li>Torque T = 9550 × P(kW) / n(rpm) N·m; output power P_out = η P_in.</li>
            <li>Start-up: J_eq dω/dt = T_motor(ω) − T_load / (i η), with J_eq = J_motor + Σ J_k (n_k / n_m)².</li>
          </ul>
          <h2>Model assumptions</h2>
          <ul>
            <li>Gears are steel discs of 20 mm face width (for inertia); pulleys 24 mm wide. The driven machine adds {cfg.loadInertia ?? 0.2} kg·m² at the output shaft.</li>
            <li>The motor follows a straight-line torque–speed curve with 4 % slip at rated torque and a 2.2× breakdown limit.</li>
            <li>Losses are modelled as constant efficiencies per joint; there is no belt slip.</li>
          </ul>
          <h2>Procedure</h2><ol>{exp.procedure.map(t => <li key={t}>{t}</li>)}</ol>
        </div>
      )}

      {tab === 'report' && <SimReport exp={exp} cfg={cfg} sol={sol} checks={checks} studentName={studentName} />}
    </div>
  )
})
MachineSimLab.displayName = 'MachineSimLab'
export default MachineSimLab

function SimReport({ exp, cfg, sol, checks, studentName }: { exp: MechExperiment; cfg: SimConfig; sol: Solution; checks: { label: string; ok: boolean }[]; studentName?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const print = () => {
    const w = window.open('', '_blank', 'width=900,height=1000'); if (!w || !ref.current) return
    w.document.write(`<html><head><title>${exp.title}</title><style>body{font-family:Segoe UI,system-ui,sans-serif;color:#0f172a;padding:28px;line-height:1.5}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:20px 0 6px;color:#c2410c}table{border-collapse:collapse;width:100%;font-size:12.5px}td,th{border:1px solid #cbd5e1;padding:5px 8px;text-align:left}th{background:#f1f5f9}</style></head><body>${ref.current.innerHTML}</body></html>`)
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300)
  }
  return (
    <div className="mx-rep-wrap">
      <div className="mx-rep-acts"><button className="mx-btn" onClick={print}><Printer size={14} /> Print / save as PDF</button></div>
      <div className="mx-rep" ref={ref}>
        <h1>{exp.title}</h1>
        <p className="meta">Machine Simulation Lab · {studentName || 'Student'} · {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
        <h2>Aim</h2><p>{exp.aim}</p>
        <h2>Set-up</h2>
        <p>Motor {cfg.motorKW} kW at {cfg.motorRpm} rpm, module {cfg.module} mm, {BEARING_LABEL[cfg.bearing].toLowerCase()}, {COUPLING_LABEL[cfg.coupling].toLowerCase()}{cfg.loadTorque > 0 ? `, load torque ${cfg.loadTorque} N·m` : ''}.</p>
        <h2>Observation table</h2>
        <table><thead><tr><th>Element</th><th>Size</th><th>Speed (rpm)</th><th>Direction</th><th>Torque (N·m)</th><th>Power (kW)</th></tr></thead>
          <tbody>{sol.states.map(x => <tr key={x.id}><td>{x.label}</td><td>{x.kind === 'gear' ? `Z = ${x.size}` : `Ø ${x.size} mm`}</td><td>{f(Math.abs(x.rpm), 1)}</td><td>{x.dir === 1 ? 'CW' : 'CCW'}</td><td>{f(x.torque)}</td><td>{f(x.powerKW, 3)}</td></tr>)}</tbody></table>
        <h2>Calculations</h2>
        <p>Overall ratio i = n_motor / n_out = {cfg.motorRpm} / {f(sol.outRpm, 1)} = {f(sol.ratio, 3)}</p>
        <p>Output torque T = 9550 × {f(sol.outKW, 3)} / {f(sol.outRpm, 1)} = {f(sol.outTorque)} N·m</p>
        <p>Overall efficiency η = {f(sol.eta * 100, 1)} %</p>
        <h2>Result</h2>
        <div>{checks.map(c => <div key={c.label}>{c.ok ? '☑' : '☐'} {c.label}</div>)}</div>
        <p>{checks.every(c => c.ok) ? 'All the objectives of the experiment were met.' : `${checks.filter(c => c.ok).length} of ${checks.length} objectives are complete.`}</p>
      </div>
    </div>
  )
}

