/* "Design your own" with real lab equipment: put supplies, meters, machines and loads on the bench, join their
   terminals with cables, run it, and read the meters. The wired circuit itself is solved (see solver.ts). */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type PointerEvent as PE } from 'react'
import { Cable as CableIcon, CheckCircle2, Circle as Dot, ClipboardList, PenTool, Play, RotateCcw, ShieldAlert, Square, Trash2, TriangleAlert, Undo2, X } from 'lucide-react'
import { mxConfirm } from '../../../mini-projects-mech/components/MxDialog'
import type { MachinesHandle } from '../MachinesLab'
import { Slider } from '../PeLab'
import { Case, DialMeter, RealDefs } from '../bench/real'
import { OpenMotor, Roller, Turn } from '../bench/motor'
import { ABOUT, BENCH, FAULTS, GROUPS, READY, SHAPE, START, uid, withFault, type FaultId, type Ready } from './model'
import { NAME, freshState, inspect, step, tag, type Item, type Kind, type Out, type Setup, type State } from './solver'

interface Test { n: number; ok: boolean; name: string; result: string; why: string; readings: string }
export interface EquipDoc { setup: Setup; base?: Setup | null; fault?: FaultId | null; log?: Test[] }
interface Props { initial?: EquipDoc | null; onDirty?: () => void }

const CORD = ['#ef4444', '#facc15', '#3b82f6', '#22c55e', '#e879f9', '#fb923c', '#2dd4bf', '#cbd5e1']
const TCOL: Record<string, string> = { R: '#ef4444', U: '#ef4444', P: '#ef4444', '+': '#ef4444', Y: '#facc15', V: '#facc15', B: '#3b82f6', W: '#3b82f6', N: '#94a3b8', '−': '#94a3b8' }
const split = (t: string): [string, string] => { const i = t.indexOf('.'); return [t.slice(0, i), t.slice(i + 1)] }
const n1 = (x: number | undefined, d: number) => (x === undefined || !Number.isFinite(x) ? '—' : (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toFixed(d))
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/* ═════════ pictures, drawn from 0, 0 to the size in SHAPE ═════════ */
const Lbl = ({ x, y, s = 11, c = '#e2e8f0', children }: { x: number; y: number; s?: number; c?: string; children: string }) => <text x={x} y={y} textAnchor="middle" fontSize={s} fontWeight="800" fill={c}>{children}</text>
const Lcd = ({ x, y, w, children, on }: { x: number; y: number; w: number; children: string; on: boolean }) => <g><rect x={x - w / 2} y={y - 12} width={w} height="18" rx="3" fill="#03150e" stroke="#0f172a" /><text x={x} y={y + 2} textAnchor="middle" fontSize="12.5" fontWeight="800" fontFamily="ui-monospace,Consolas,monospace" fill={on ? '#4ade80' : '#1f5c3c'}>{children}</text></g>
function Pic({ i, v = {}, on = false, stud = 0 }: { i: Item; v?: Record<string, number>; on?: boolean; stud?: number }) {
  const { w, h } = SHAPE[i.k], p = i.p, cx = w / 2, box = (c: string) => <g transform={`translate(${cx} ${h / 2})`}><Case w={w} h={h} c={c} /></g>
  const rpm = on ? v.N || 0 : 0, live = on && (v.I || 0) > 0.02
  switch (i.k) {
    case 'sup3': case 'sup1': case 'dcs': {
      const max = i.k === 'sup3' ? 440 : i.k === 'sup1' ? 250 : 230
      return <g>{box(i.k === 'dcs' ? '#f59e0b' : '#38bdf8')}<Lbl x={cx - 12} y={26}>{i.k === 'sup3' ? '3-Φ AC' : i.k === 'sup1' ? '1-Φ AC' : 'DC SUPPLY'}</Lbl><circle cx={w - 16} cy="22" r="4.5" fill={on ? '#22c55e' : '#475569'} style={on ? { filter: 'drop-shadow(0 0 5px #22c55e)' } : undefined} />
        <g transform={`translate(${cx - 16} ${h / 2 - 2})`}><circle r="26" fill="#0f172a" stroke="#64748b" strokeWidth="2" />{Array.from({ length: 11 }, (_, k) => <path key={k} d="M0 -22V-18" stroke="#94a3b8" transform={`rotate(${-135 + k * 27})`} />)}<g transform={`rotate(${-135 + (270 * p.V) / max})`}><path d="M0 4V-18" stroke="#ff8a3d" strokeWidth="3.4" strokeLinecap="round" /></g><circle r="6" fill="url(#rlSilver)" /></g>
        <Lcd x={cx - 16} y={h - 20} w={74} on={on}>{`${p.V} V`}</Lcd></g>
    }
    case 'am': case 'vm': case 'wm': {
      const x = i.k === 'am' ? v.I : i.k === 'vm' ? v.V : v.W, u = i.k === 'am' ? 'A' : i.k === 'vm' ? 'V' : 'W', t = on ? n1(x, i.k === 'am' ? 2 : i.k === 'vm' ? 1 : 0) : ''
      return <g>{box(i.k === 'am' ? '#f59e0b' : i.k === 'vm' ? '#38bdf8' : '#a78bfa')}<g transform={`translate(${cx} 46)`}><DialMeter r={34} t={u} val={t} on={on} /></g><Lcd x={cx} y={97} w={78} on={on}>{on ? `${t} ${u}` : `- - ${u}`}</Lcd></g>
    }
    case 'rheo': return <g><rect x="8" y="16" width="144" height="32" rx="15" fill="#4b3a2a" stroke="#0f172a" />{Array.from({ length: 25 }, (_, k) => <path key={k} d={`M${17 + k * 5.2} 17V47`} stroke="url(#rlCopper)" strokeWidth="3.2" />)}<rect x="8" y="5" width="144" height="5" rx="2" fill="url(#rlSilver)" /><path d="M14 48V58M146 48V58" stroke="#64748b" strokeWidth="5" />
      <rect x={14 + (p.R / p.max) * 118} y="0" width="14" height="22" rx="3" fill="#111827" stroke="#ff8a3d" strokeWidth="1.5" /><Lbl x={cx} y={68} s={12} c="#fde68a">{`${p.R} Ω`}</Lbl></g>
    case 'starter': return <g>{box('#22c55e')}<Lbl x={cx} y={22} s={10.5}>3-POINT STARTER</Lbl>{Array.from({ length: 6 }, (_, k) => { const a = ((-60 + k * 24) * Math.PI) / 180; return <circle key={k} cx={cx + Math.sin(a) * 40} cy={88 - Math.cos(a) * 40} r="4" fill={stud > 0 && k <= Math.round(stud * 5) ? '#fbbf24' : '#8a6a1c'} /> })}<g transform={`rotate(${stud > 0 ? -60 + stud * 120 : -82} ${cx} 88)`}><path d={`M${cx} 88V46`} stroke="url(#rlSilver)" strokeWidth="6" strokeLinecap="round" /><circle cx={cx} cy="46" r="5.5" fill="#ef4444" /></g><circle cx={cx} cy="88" r="7" fill="#94a3b8" /><Lbl x={cx} y={114} s={10} c="#94a3b8">{stud >= 1 ? 'ON' : stud > 0 ? 'starting…' : 'OFF'}</Lbl></g>
    case 'sw1': case 'sw3': { const rows = i.k === 'sw1' ? [32] : [30, 62, 94]; return <g>{box(p.on ? '#22c55e' : '#ef4444')}{rows.map(y => <g key={y}><path d={`M8 ${y}H${cx - 20}M${cx + 20} ${y}H${w - 8}`} stroke="#d9773a" strokeWidth="3" /><path d={p.on ? `M${cx - 20} ${y}H${cx + 20}` : `M${cx - 20} ${y}L${cx + 13} ${y - 17}`} stroke="url(#rlSilver)" strokeWidth="5" strokeLinecap="round" /><path d={p.on ? `M${cx - 20} ${y}h40` : `M${cx - 20} ${y}l33 -17`} stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" /><circle cx={cx - 20} cy={y} r="4" fill="#fbbf24" /><circle cx={cx + 20} cy={y} r="4" fill="#fbbf24" /></g>)}<Lbl x={cx} y={h - 6} s={10} c={p.on ? '#86efac' : '#fca5a5'}>{p.on ? 'ON' : 'OFF'}</Lbl></g> }
    case 'im3': case 'im1': case 'dcm': case 'alt': {
      const alt = i.k === 'alt', d = i.k === 'dcm', name = i.k === 'im3' ? '3-Φ IM' : i.k === 'im1' ? '1-Φ IM' : d ? 'DC' : 'ALT', shaftEnd = <Roller x={alt ? 0 : 205} y={95} w={alt ? 50 : 65} h={16} rpm={rpm} fill="url(#rlSilver)" />
      return <g>{shaftEnd}<OpenMotor cx={112} cy={95} r={74} back={alt ? 262 : 236} floor={186} label={name} c={d ? 'grey' : 'blue'} kind={d ? 'dc' : alt ? 'sync' : 'im'} rpm={rpm} field={alt ? rpm : on ? 1500 * (rpm < -5 ? -1 : 1) : 0} live={alt ? on && Math.abs(rpm) > 5 && Math.abs(v.If || 0) > 0.02 : live} />
        {!alt && <rect x="0" y={d ? 20 : 40} width="34" height={d ? 150 : i.k === 'im1' ? 96 : 110} rx="5" fill="#1e293b" stroke="#64748b" />}{alt && <rect x="240" y="20" width="30" height="150" rx="5" fill="#1e293b" stroke="#64748b" />}
        <g transform="translate(160 176)"><Lcd x={22} y={12} w={96} on={on}>{on ? `${n1(Math.abs(v.N), 0)} rpm` : '- - rpm'}</Lcd></g></g>
    }
    case 'tf': return <g><rect x="22" y="6" width="156" height="148" rx="4" fill="url(#rlSilver)" stroke="#0f172a" /><rect x="64" y="38" width="72" height="84" fill="#0d1830" stroke="#0f172a" />{Array.from({ length: 9 }, (_, k) => <path key={k} d={`M22 ${14 + k * 16}H178`} stroke="#475569" strokeWidth=".6" opacity=".5" />)}
      {on && (v.V1 || 0) > 2 && <path d="M43 22H157V138H43Z" fill="none" stroke="#67e8f9" strokeWidth="2.4" strokeDasharray="7 11" className="mt-alt" />}{[28, 128].map((x, k) => <g key={x}><rect x={x} y="28" width="44" height="104" rx="8" fill="url(#rlCopper)" stroke="#7c2d12" className={on && (k ? v.I2 : v.I1) > 0.3 ? 'mt-hot' : ''} />{Array.from({ length: 10 }, (_, j) => <path key={j} d={`M${x + 2} ${34 + j * 10}h40`} stroke="#7c2d12" />)}</g>)}
      <text x="50" y="149" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">230 V</text><text x="150" y="149" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">115 V</text></g>
    case 'brake': return <g><rect x="22" y="140" width="96" height="40" fill="#1e293b" stroke="#0f172a" /><Roller x={0} y={95} w={26} h={16} rpm={rpm} fill="url(#rlSilver)" /><rect x="12" y="10" width="112" height="138" rx="9" fill="url(#rlSilver)" stroke="#0f172a" /><rect x="12" y="10" width="112" height="22" rx="9" fill="#334155" /><Lbl x={68} y={26}>{p.lock ? 'LOCKED' : 'BRAKE'}</Lbl>
      <g transform="translate(66 88)"><circle r="40" fill="#1e293b" stroke="#0f172a" strokeWidth="2" /><Turn rpm={rpm}>{[0, 60, 120].map(a => <path key={a} d="M-34 0H34" transform={`rotate(${a})`} stroke="#e2e8f0" strokeWidth="3.4" strokeLinecap="round" opacity=".8" />)}<circle cx="25" r="3.6" fill="#ff8a3d" /></Turn><circle r="8" fill="url(#rlSilver)" />{!!p.lock && <path d="M-46 -12V-46H46V-12" fill="none" stroke="#ef4444" strokeWidth="6" />}</g><Lcd x={68} y={143} w={84} on={on}>{p.lock ? 'locked' : `${p.T} N·m`}</Lcd></g>
    case 'lamp': case 'lamp3': { const q = i.k === 'lamp' ? 8 : 9, full = i.k === 'lamp' ? 2 : 4.5, lit = Math.round((p.kw / full) * q), rated = p.kw * 1000, glow = on && rated ? clamp((v.P || 0) / rated, 0, 1) : 0, col = i.k === 'lamp' ? 4 : 3
      return <g>{box('#fde047')}{Array.from({ length: q }, (_, k) => { const X = 42 + (k % col) * (i.k === 'lamp' ? 28 : 42), Y = 34 + Math.floor(k / col) * (i.k === 'lamp' ? 36 : 32), L = k < Math.max(p.kw > 0 ? 1 : 0, lit); return <g key={k}><circle cx={X} cy={Y} r="11.5" fill={L && glow > 0.02 ? '#fde047' : '#334155'} fillOpacity={L && glow > 0.02 ? 0.25 + 0.75 * glow : 1} stroke="#94a3b8" style={L && glow > 0.1 ? { filter: `drop-shadow(0 0 ${8 * glow}px #fde047)` } : undefined} /><path d={`M${X - 4} ${Y + 3}l3 -6 3 6 3 -6`} fill="none" stroke={L && glow > 0.02 ? '#b45309' : '#64748b'} strokeWidth="1.4" /></g> })}<Lbl x={cx} y={h - 10} s={11.5} c="#fde68a">{`${p.kw} kW${i.k === 'lamp' ? `, ${p.v} V` : ''}`}</Lbl></g> }
    case 'ind': return <g>{box('#4ade80')}<rect x="30" y="33" width="64" height="11" rx="2" fill="#475569" />{Array.from({ length: 9 }, (_, k) => <path key={k} d={`M${33 + k * 7} 50q-5 -12 2 -24`} fill="none" stroke="url(#rlCopper)" strokeWidth="5" strokeLinecap="round" />)}<Lbl x={cx + 6} y={76} s={11.5} c="#fde68a">{`${p.L} mH`}</Lbl></g>
    case 'cap': return <g>{box('#38bdf8')}{[36, 60, 84].map(x => <g key={x}><rect x={x - 9} y="16" width="18" height="40" rx="4" fill="url(#rlCan)" stroke="#0b1f45" /><rect x={x - 9} y="16" width="18" height="5" fill="url(#rlSilver)" /></g>)}<Lbl x={cx + 6} y={76} s={11.5} c="#fde68a">{`${p.C} µF`}</Lbl></g>
  }
}

/* ═════════ cables ═════════ */
const DIR = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] } as const
function ends(s: Setup, t: string) { const [id, n] = split(t), i = s.items.find(x => x.id === id); if (!i) return null; const q = SHAPE[i.k].t[n]; return q ? { x: i.x + q[0], y: i.y + q[1], d: DIR[q[2]] } : null }
type End = NonNullable<ReturnType<typeof ends>>
function cord(a: End, b: End) {
  const L = Math.hypot(b.x - a.x, b.y - a.y), k = clamp(L * 0.42, 22, 130)
  return { d: `M${a.x} ${a.y}C${a.x + a.d[0] * k} ${a.y + a.d[1] * k + 6} ${b.x + b.d[0] * k} ${b.y + b.d[1] * k + 6} ${b.x} ${b.y}`, len: L * 1.15 + 20 }
}
const Charges = ({ d, len, back, amp }: { d: string; len: number; back: boolean; amp: number }) => {
  const n = Math.max(1, Math.round(len / 46)), dur = len / (34 + 30 * Math.min(1, amp / 10))
  return <g className="rl-flow rl-dots">{Array.from({ length: n }, (_, i) => <circle key={i} r="6" fill="url(#rlDot)"><animateMotion path={d} dur={`${dur.toFixed(1)}s`} begin={`${((-dur * i) / n).toFixed(1)}s`} repeatCount="indefinite" keyPoints={back ? '1;0' : '0;1'} keyTimes="0;1" calcMode="linear" /></circle>)}</g>
}

/* ═════════ settings of the selected equipment ═════════ */
function Settings({ i, set }: { i: Item; set: (p: Record<string, number>) => void }) {
  const p = i.p, sl = (k: string, label: string, unit: string, min: number, max: number, st: number) => <Slider key={k} label={label} unit={unit} value={p[k]} min={min} max={max} step={st} onChange={x => set({ [k]: x })} />
  const pick = (k: string, label: string, opts: [number, string][], also?: (x: number) => Record<string, number>) => <label className="eq-f">{label}<select value={p[k]} onChange={e => set({ [k]: +e.target.value, ...(also?.(+e.target.value) || {}) })}>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
  switch (i.k) {
    case 'sup3': return sl('V', 'Line voltage', 'V', 0, 440, 1)
    case 'sup1': return sl('V', 'Voltage', 'V', 0, 250, 1)
    case 'dcs': return sl('V', 'Voltage', 'V', 0, 230, 1)
    case 'sw1': case 'sw3': return <button className={`em-hb${p.on ? ' or' : ''}`} onClick={() => set({ on: p.on ? 0 : 1 })}>{p.on ? 'Closed (ON). Click to open' : 'Open (OFF). Click to close'}</button>
    case 'rheo': return <>{pick('max', 'Size', [[10, '0–10 Ω, 20 A'], [50, '0–50 Ω, 5 A'], [300, '0–300 Ω, 2 A'], [1000, '0–1000 Ω, 1 A']], m => ({ R: Math.min(p.R, m) }))}{sl('R', 'Resistance', 'Ω', 0, p.max, p.max > 100 ? 5 : p.max > 10 ? 1 : 0.5)}</>
    case 'brake': return <>{!p.lock && sl('T', 'Load torque', 'N·m', 0, 60, 0.1)}<label className="eq-c"><input type="checkbox" checked={!!p.lock} onChange={e => set({ lock: e.target.checked ? 1 : 0 })} /> Lock the shaft</label></>
    case 'lamp': return <>{sl('kw', 'Lamps switched on', 'kW', 0, 2, 0.25)}{pick('v', 'Rated voltage', [[230, '230 V'], [115, '115 V']])}</>
    case 'lamp3': return sl('kw', 'Lamps switched on', 'kW', 0, 4.5, 0.5)
    case 'ind': return sl('L', 'Inductance', 'mH', 20, 500, 10)
    case 'cap': return sl('C', 'Capacitance', 'µF', 5, 200, 5)
    default: return null
  }
}

const copy = (s: Setup): Setup => ({ items: s.items.map(i => ({ ...i, p: { ...i.p } })), cables: s.cables.map(c => ({ ...c })) })
const EquipBench = forwardRef<MachinesHandle, Props>(({ initial, onDirty }, ref) => {
  const [setup, setSetup] = useState<Setup>(() => (initial?.setup ? copy(initial.setup) : READY[0].make()))
  const [from, setFrom] = useState(initial?.setup ? '' : READY[0].id)
  const [changed, setChanged] = useState(!!initial?.setup)
  const [base, setBase] = useState<Setup | null>(initial?.base || null)
  const [fault, setFault] = useState<FaultId | null>(initial?.fault || null)
  const [log, setLog] = useState<Test[]>(initial?.log || [])
  const [past, setPast] = useState<Setup[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [pend, setPend] = useState<string | null>(null)
  const [mouse, setMouse] = useState<[number, number] | null>(null)
  const [run, setRun] = useState(false)
  const [out, setOut] = useState<Out | null>(null)
  const sim = useRef<State>(freshState()), now = useRef(setup), svg = useRef<SVGSVGElement>(null), drag = useRef<{ id: string; dx: number; dy: number; before: Setup; moved: boolean } | null>(null)
  now.current = setup

  /* ── running: the bench is solved again 50 times per second, so every change shows at once ── */
  useEffect(() => {
    if (!run) return
    const id = setInterval(() => { let o: Out | null = null; for (let i = 0; i < 5 && !sim.current.trip; i++) o = step(now.current, sim.current); if (o) setOut(o); if (sim.current.trip) setRun(false) }, 100)
    return () => clearInterval(id)
  }, [run])
  const start = () => { sim.current = freshState(); setOut(null); setRun(true); setPend(null) }
  const stop = () => { setRun(false); sim.current = freshState(); setOut(null) }
  const check = inspect(setup, out, out ? sim.current : null), tripped = !!out && !!sim.current.trip

  /* ── editing ── */
  const edit = (f: (s: Setup) => Setup, keep = true) => { const b = copy(now.current); if (keep) setPast(p => [...p.slice(-40), b]); setSetup(f(now.current)); setChanged(true); if (tripped) stop(); onDirty?.() }
  const undo = () => { const b = past[past.length - 1]; if (!b) return; setPast(p => p.slice(0, -1)); setSetup(b); setSel(null); setPend(null); onDirty?.() }
  const add = (k: Kind, at?: [number, number]) => {
    const q = SHAPE[k], s = now.current; let [x, y] = at || [0, 0]
    if (!at) { /* first free place on the bench */
      const hit = (X: number, Y: number) => s.items.some(i => { const z = SHAPE[i.k]; return X < i.x + z.w + 30 && X + q.w + 30 > i.x && Y < i.y + z.h + 20 && Y + q.h + 20 > i.y })
      x = 40; y = 40; find: for (let Y = 30; Y + q.h <= BENCH.h - 10; Y += 30) for (let X = 30; X + q.w <= BENCH.w - 20; X += 30) if (!hit(X, Y)) { x = X; y = Y; break find }
    }
    const id = uid('e'); edit(z => ({ ...z, items: [...z.items, { id, k, x: clamp(x, 10, BENCH.w - q.w - 10), y: clamp(y, 10, BENCH.h - q.h - 10), p: { ...START[k] } }] })); setSel(id); setFault(null)
  }
  const removeSel = () => { if (!sel) return; edit(s => ({ items: s.items.filter(i => i.id !== sel), cables: s.cables.filter(c => c.id !== sel && split(c.a)[0] !== sel && split(c.b)[0] !== sel) })); setSel(null) }
  const join = (t: string) => {
    if (!pend) { setPend(t); setSel(null); return }
    if (pend === t) { setPend(null); return }
    const sh = (x: string) => x.endsWith('.shaft'); if (sh(pend) !== sh(t)) { setPend(t); return }
    const a = pend; setPend(null)
    if (now.current.cables.some(c => (c.a === a && c.b === t) || (c.a === t && c.b === a))) return
    edit(s => ({ ...s, cables: [...s.cables, { id: uid('c'), a, b: t }] }))
  }
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined)
  keys.current = e => {
    if ((e.target as HTMLElement).closest?.('input,select,textarea')) return
    if (e.key === 'Delete' || e.key === 'Backspace') { if (sel) { e.preventDefault(); removeSel() } } else if (e.key === 'Escape') { setPend(null); setSel(null) } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo() }
  }
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])
  const pos = (e: { clientX: number; clientY: number }): [number, number] => { const m = svg.current?.getScreenCTM()?.inverse(); if (!m) return [0, 0]; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y] }
  const down = (e: PE, i: Item) => { e.stopPropagation(); const [x, y] = pos(e); setSel(i.id); drag.current = { id: i.id, dx: x - i.x, dy: y - i.y, before: copy(now.current), moved: false }; svg.current?.setPointerCapture(e.pointerId) }
  const move = (e: PE) => {
    const [x, y] = pos(e); if (pend) setMouse([x, y])
    const g = drag.current; if (!g) return
    const it = now.current.items.find(i => i.id === g.id); if (!it) return
    const q = SHAPE[it.k], X = clamp(Math.round((x - g.dx) / 5) * 5, 5, BENCH.w - q.w - 5), Y = clamp(Math.round((y - g.dy) / 5) * 5, 5, BENCH.h - q.h - 5)
    if (X === it.x && Y === it.y) return
    if (!g.moved) { g.moved = true; setPast(p => [...p.slice(-40), g.before]); setChanged(true); onDirty?.() }
    setSetup(s => ({ ...s, items: s.items.map(i => (i.id === g.id ? { ...i, x: X, y: Y } : i)) }))
  }
  const up = () => { const g = drag.current; drag.current = null; if (g && !g.moved) { const it = now.current.items.find(i => i.id === g.id); if (it && (it.k === 'sw1' || it.k === 'sw3')) edit(s => ({ ...s, items: s.items.map(i => (i.id === it.id ? { ...i, p: { ...i.p, on: i.p.on ? 0 : 1 } } : i)) })) } }

  /* ── ready-made setups and faults ── */
  const replace = async () => !changed || !setup.items.length || mxConfirm({ title: 'Replace your setup?', message: 'The equipment on the bench will be removed. Save it first if you want to keep it.', confirmText: 'Replace it', cancelText: 'Keep mine', tone: 'warn' })
  const load = (s: Setup) => { stop(); setSetup(s); setSel(null); setPend(null) }
  const open = async (r: Ready | null) => { if (!(await replace())) return; load(r ? r.make() : { items: [], cables: [] }); setFrom(r ? r.id : 'blank'); setChanged(false); setBase(null); setFault(null); setPast([]) }
  const good = base || setup
  const can = useMemo(() => new Set(FAULTS.filter(f => withFault(good, f.id)).map(f => f.id)), [good])
  const inject = (id: FaultId) => { const s = withFault(good, id); if (!s) return; setBase(good); setFault(id); load(s); start(); onDirty?.() }
  const restore = () => { if (!base) return; load(base); setBase(null); setFault(null); start(); onDirty?.() }
  const record = () => { setLog(l => [...l, { n: l.reduce((m, x) => Math.max(m, x.n), 0) + 1, ok: check.ok, name: fault ? `Fault: ${FAULTS.find(f => f.id === fault)?.name}` : READY.find(r => r.id === from)?.name || 'My setup', result: check.title, why: check.why, readings: check.readings.join(', ') }]); onDirty?.() }

  const goals = [{ label: 'Supply, machine or load, and a meter', ok: good.items.some(i => ['sup3', 'sup1', 'dcs'].includes(i.k)) && good.items.some(i => ['im3', 'im1', 'dcm', 'alt', 'tf', 'lamp', 'lamp3', 'ind', 'cap'].includes(i.k)) && good.items.some(i => ['am', 'vm', 'wm'].includes(i.k)) }, { label: 'Record a working test', ok: log.some(x => x.ok) }, { label: 'Record a faulty test', ok: log.some(x => !x.ok) }]
  const done = goals.filter(g => g.ok).length
  useImperativeHandle(ref, () => ({ snapshot: () => {
    const doc: EquipDoc = { setup, base, fault, log }
    return { data: JSON.stringify(doc), results: [`Own setup: ${good.items.length} equipment, ${good.cables.length} cables, ${done}/${goals.length} objectives, ${log.length} test(s).`, ...log.slice(-6).map(x => `${x.ok ? 'Works' : 'Faulty'} – ${x.name}: ${x.result}${x.readings ? ` (${x.readings})` : ''}`)].join('\n'), done, total: goals.length }
  } }))

  const it = setup.items.find(i => i.id === sel), cab = setup.cables.find(c => c.id === sel), on = !!out && !tripped
  const pa = pend ? ends(setup, pend) : null, termName = (t: string) => `${tag(setup, split(t)[0])} ${split(t)[1]}`
  return (
    <div className="em-design eq">
      <div className="ed-bar">
        <div><label className="ed-l" htmlFor="eq-start">Start from</label><select id="eq-start" className="eq-start" value={from} onChange={e => open(READY.find(r => r.id === e.target.value) || null)}>{!from && <option value="">My own setup</option>}<option value="blank">Empty bench</option>{READY.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
        <div><span className="ed-l">Try a fault</span>{FAULTS.map(x => <button key={x.id} className={`ed-chip bad${fault === x.id ? ' on' : ''}`} disabled={!can.has(x.id)} title={can.has(x.id) ? x.tip : 'This fault does not fit this setup'} onClick={() => inject(x.id)}>{x.name}</button>)}{base && <button className="ed-chip good" onClick={restore}><Undo2 size={14} /> Back to working setup</button>}</div>
      </div>
      <div className={`ed-check ${check.empty ? 'none' : check.ok ? 'ok' : 'bad'}`} role="status">
        {check.empty ? <PenTool size={20} /> : check.ok ? <CheckCircle2 size={20} /> : <ShieldAlert size={20} />}
        <div className="ed-msg"><b>{check.title}</b> <span>{check.why}</span>{!check.ok && check.fix && <em>How to fix: {check.fix}</em>}</div>
        <ul>{check.items.map(x => <li key={x.k} className={x.ok === null ? '' : x.ok ? 'ok' : 'no'}>{x.ok === null ? <Dot size={13} /> : x.ok ? <CheckCircle2 size={13} /> : <TriangleAlert size={13} />} {x.label}</li>)}</ul>
        <button className={`em-hb eq-run${run ? ' stop' : ''}`} onClick={run ? stop : start} disabled={check.empty}>{run ? <><Square size={14} fill="currentColor" /> Stop</> : <><Play size={14} fill="currentColor" /> Run</>}</button>
        <button className="em-hb or" onClick={record} disabled={!out}><ClipboardList size={14} /> Record this test</button>
      </div>

      <div className="eq-body">
        <aside className="eq-list" aria-label="Equipment">{GROUPS.map(g => <div key={g.name}><h4>{g.name}</h4><div>{g.kinds.map(k => { const q = SHAPE[k]; return <button key={k} title={ABOUT[k]} onClick={() => add(k)} draggable onDragStart={e => e.dataTransfer.setData('text/equip', k)}><svg viewBox={`-6 -6 ${q.w + 12} ${q.h + 12}`} aria-hidden="true"><Pic i={{ id: k, k, x: 0, y: 0, p: START[k] }} /></svg>{NAME[k]}</button> })}</div></div>)}</aside>

        <div className="eq-stage">
          <div className="eq-tools"><span>{pend ? <><CableIcon size={14} /> Now click the terminal to join with <b>{termName(pend)}</b></> : 'Click two terminals to join them with a cable. Drag equipment to move it.'}</span>
            {pend && <button onClick={() => setPend(null)}><X size={14} /> Cancel</button>}<button onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)"><Undo2 size={14} /> Undo</button><button onClick={removeSel} disabled={!sel} title="Delete the selected equipment or cable"><Trash2 size={14} /> Delete</button></div>
          <svg ref={svg} viewBox={`0 0 ${BENCH.w} ${BENCH.h}`} className="eq-svg" role="application" aria-label="Equipment bench" onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerDown={() => { setSel(null); setPend(null) }}
            onDragOver={e => e.preventDefault()} onDrop={e => { const k = e.dataTransfer.getData('text/equip') as Kind; if (!SHAPE[k]) return; e.preventDefault(); const [x, y] = pos(e); add(k, [x - SHAPE[k].w / 2, y - SHAPE[k].h / 2]) }}>
            <RealDefs />
            {setup.items.map(i => { const q = SHAPE[i.k]; return <g key={i.id} transform={`translate(${i.x} ${i.y})`} className="eq-it" onPointerDown={e => down(e, i)}>
              {sel === i.id && <rect x="-7" y="-7" width={q.w + 14} height={q.h + 14} rx="12" className="eq-sel" />}<rect width={q.w} height={q.h} fill="transparent" />
              <Pic i={i} v={out?.val[i.id]} on={on} stud={on ? sim.current.stud[i.id] || 0 : 0} />
              <text x={q.w / 2} y={i.k === 'vm' ? q.h + 18 : -10} textAnchor="middle" className="eq-tag">{tag(setup, i.id)}</text></g> })}
            {setup.cables.map((c, n) => { const a = ends(setup, c.a), b = ends(setup, c.b); if (!a || !b) return null
              const shaft = c.a.endsWith('.shaft'), k = cord(a, b), q = on ? out?.cur[c.id] || 0 : 0, col = shaft ? '#94a3b8' : TCOL[split(c.a)[1]] || TCOL[split(c.b)[1]] || CORD[n % CORD.length]
              return <g key={c.id} className="eq-cord" onPointerDown={e => { e.stopPropagation(); setSel(c.id) }}>
                <path d={k.d} stroke="transparent" strokeWidth="16" /><path d={k.d} stroke={sel === c.id ? '#fdba74' : '#020617'} strokeWidth={shaft ? 15 : sel === c.id ? 9 : 6.5} opacity={sel === c.id ? 1 : 0.6} /><path d={k.d} stroke={col} strokeWidth={shaft ? 11 : 4} />
                {Math.abs(q) > 0.01 && <Charges key={q < 0 ? 'b' : 'f'} d={k.d} len={k.len} back={q < 0} amp={Math.round(Math.abs(q) / 3) * 3} />}</g> })}
            {pa && mouse && <path d={cord(pa, { x: mouse[0], y: mouse[1], d: [0, 0] as unknown as End['d'] }).d} fill="none" stroke="#fdba74" strokeWidth="3.5" strokeDasharray="8 6" pointerEvents="none" />}
            {setup.items.map(i => Object.entries(SHAPE[i.k].t).map(([n, q]) => { const t = `${i.id}.${n}`, sh = n === 'shaft', dx = q[2] === 'l' ? 15 : q[2] === 'r' ? -15 : 0, dy = 4.5, bx = q[2] === 'b' ? (q[0] > SHAPE[i.k].w / 2 || n === 'F2' ? 19 : -19) : dx * 1.25, fit = pend && pend !== t && pend.endsWith('.shaft') === sh
              return <g key={t} transform={`translate(${i.x + q[0]} ${i.y + q[1]})`} className={`eq-t${pend === t ? ' on' : fit ? ' fit' : ''}`} tabIndex={0} role="button" aria-label={termName(t)} onPointerDown={e => { e.stopPropagation(); setMouse(null); join(t) }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); join(t) } }}>
                <circle r="15" fill="transparent" />{sh ? <rect x="-6" y="-11" width="12" height="22" rx="3" fill="url(#rlSilver)" stroke="#0b1220" strokeWidth="1.5" /> : <><circle r="8" fill={TCOL[n] || '#d4a017'} stroke="#0b1220" strokeWidth="1.5" /><circle r="3.2" fill="#0b1220" /></>}
                {!sh && i.k !== 'am' && i.k !== 'vm' && <text x={bx} y={dy} textAnchor="middle">{n}</text>}</g> }))}
          </svg>
        </div>

        <aside className="eq-side">
          {it ? <><h4>{tag(setup, it.id)} <small>{NAME[it.k]}</small></h4><p>{ABOUT[it.k]}</p><Settings i={it} set={p => edit(s => ({ ...s, items: s.items.map(x => (x.id === it.id ? { ...x, p: { ...x.p, ...p } } : x)) }), false)} /><button className="em-hb sm" onClick={removeSel}><Trash2 size={13} /> Remove</button></>
            : cab ? <><h4>Cable</h4><p>{termName(cab.a)} to {termName(cab.b)}{on && !cab.a.endsWith('.shaft') ? `, carrying ${n1(Math.abs(out?.cur[cab.id] || 0), 2)} A` : ''}</p><button className="em-hb sm" onClick={removeSel}><Trash2 size={13} /> Remove the cable</button></>
              : <><h4>Settings</h4><p>Click an equipment on the bench to change its voltage, resistance or load.</p></>}
          <h4>Meters</h4>
          {setup.items.filter(i => ['am', 'vm', 'wm', 'im3', 'im1', 'dcm', 'alt', 'brake'].includes(i.k)).map(i => { const v = out?.val[i.id], t = tag(setup, i.id)
            const r: [string, string, string][] = i.k === 'am' ? [[t, n1(v?.I, 2), 'A']] : i.k === 'vm' ? [[t, n1(v?.V, 1), 'V']] : i.k === 'wm' ? [[t, n1(v?.W, 0), 'W']] : i.k === 'brake' ? [['Brake power', n1(v?.P, 0), 'W']] : [[`${t} speed`, n1(v && Math.abs(v.N), 0), 'rpm'], ...(i.k === 'dcm' || i.k === 'alt' ? [[`${t} field current`, n1(v && Math.abs(v.If), 2), 'A'] as [string, string, string]] : [])]
            return r.map(([a, b, u]) => <div key={i.id + a} className="eq-m"><span>{a}</span><b>{b} <small>{u}</small></b></div>) })}
        </aside>
      </div>

      <div className="ed-log">
        <div className="ed-goals"><b>Test log</b>{goals.map(g => <span key={g.label} className={g.ok ? 'ok' : ''}>{g.ok ? <CheckCircle2 size={14} /> : <Dot size={14} />} {g.label}</span>)}
          {log.length > 0 && <button className="em-hb sm" onClick={async () => { if (await mxConfirm({ title: 'Clear the test log?', message: 'All recorded tests of this setup are removed.', confirmText: 'Clear', tone: 'warn' })) { setLog([]); onDirty?.() } }}><RotateCcw size={13} /> Clear</button>}</div>
        {log.length > 0 && <div className="em-scroll"><table className="em-tbl"><thead><tr><th>#</th><th>Test</th><th>Result</th><th>What happened</th><th>Meters</th><th /></tr></thead>
          <tbody>{log.map(x => <tr key={x.n}><td>{x.n}</td><td>{x.name}</td><td><span className={`ed-tag ${x.ok ? 'ok' : 'bad'}`}>{x.ok ? 'Works' : 'Faulty'}</span></td><td>{x.ok ? x.why : `${x.result}. ${x.why}`}</td><td>{x.readings || '—'}</td><td className="r"><button className="x" title="Delete this test" onClick={() => { setLog(l => l.filter(q => q.n !== x.n)); onDirty?.() }}><Trash2 size={14} /></button></td></tr>)}</tbody></table></div>}
      </div>
    </div>
  )
})
EquipBench.displayName = 'EquipBench'
export default EquipBench
