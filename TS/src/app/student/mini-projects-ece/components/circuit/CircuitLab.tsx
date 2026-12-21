/* ECE Virtual Labs: the circuit workspace — component palette, schematic canvas (place, wire, move,
   rotate, undo), part inspector and the live simulation with its result panel. Used for practice labs,
   guided experiments and ECE mini projects (the design is a plain JSON document). */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  MousePointer2, Spline, Trash2, Undo2, Redo2, RotateCw, FlipHorizontal2, Type, Search, ChevronDown, ChevronRight,
  Play, Square, RotateCcw, Maximize2, Minimize2, ZoomIn, ZoomOut, Scan, AlertTriangle, Activity, X, Copy, Zap, Pause, SkipForward, ArrowRight,
} from 'lucide-react'
import {
  GRID, buildNets, distToWire, fmtEng, nextName, parseEng, route, snap, tidy, toWorld, uid,
  type Circuit, type Kit, type Note, type Part, type Wire,
} from './model'
import { groupsFor, partDef, partsFor, pinsOf, PROBE_COLORS, type Live, type PartDef } from './parts'
import { AnalogSim, quiet } from './analog'
import { StressMonitor, type Fault } from './damage'
import { DamageMark, FaultPanel } from './FaultPanel'
import { flowGraph, flowPhases, reverseTrace, solveFlows, traceAt, traceLoop, type FlowGraph, type Trace } from './flow'
import { LogicSim } from './digital'
import { BodePlot, Lanes, Measurements, Scope, Timing, TruthTable, nice, stats, type Bode, type MeterRow, type Samples, type TimingData } from './Results'

export type LabHandle = {
  getCircuit: () => Circuit
  /** a text summary of the latest results (for saving with an experiment / submission) */
  resultSummary: () => string
  run: () => void
}
type Props = {
  kit: Kit
  initial: Circuit
  onChange?: (c: Circuit) => void
  readOnly?: boolean
  title: string
  icon?: ReactNode
  actions?: ReactNode
  /** extra content above the canvas (experiment brief) */
  banner?: ReactNode
  /** guided experiments the student can load from inside the workspace */
  experiments?: { id: string; title: string; level: string; minutes: number; aim?: string }[]
  experimentId?: string
  onPick?: (id: string) => void
}
type Tool = 'select' | 'wire' | 'delete' | 'text'
type Sel = { kind: 'part' | 'wire' | 'note'; id: string } | null
type View = { x: number; y: number; k: number }

/** seconds of viewing time for one cycle in slow motion at speed 1× */
const CYCLE = 4
const TIMEBASES = [10e-6, 20e-6, 50e-6, 100e-6, 200e-6, 500e-6, 1e-3, 2e-3, 5e-3, 10e-3, 20e-3, 50e-3, 100e-3, 200e-3, 500e-3, 1]

const worldBox = (p: Part): [number, number, number, number] => {
  const b = partDef(p.type).box
  const pts = [toWorld(p, b[0], b[1]), toWorld(p, b[2], b[3]), toWorld(p, b[0], b[3]), toWorld(p, b[2], b[1])]
  return [Math.min(...pts.map(q => q[0])), Math.min(...pts.map(q => q[1])), Math.max(...pts.map(q => q[0])), Math.max(...pts.map(q => q[1]))]
}

const PartIcon = ({ def }: { def: PartDef }) => {
  const [x0, y0, x1, y1] = def.box
  const pad = 6
  const fake: Part = { id: 'icon', type: def.type, name: '', x: 0, y: 0, rot: 0, props: { ...def.defaults } }
  return <svg viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2}`} className="cl-ico" aria-hidden>{def.draw(fake)}</svg>
}

const CircuitLab = forwardRef<LabHandle, Props>(({ kit, initial, onChange, readOnly, title, icon, actions, banner, experiments, experimentId, onPick }, ref) => {
  const [expMenu, setExpMenu] = useState(false)
  const expMenuRef = useRef<HTMLDivElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!expMenu) return
    const off = (e: MouseEvent) => { if (!expMenuRef.current?.contains(e.target as Node)) setExpMenu(false) }
    window.addEventListener('mousedown', off)
    return () => window.removeEventListener('mousedown', off)
  }, [expMenu])
  // keep the open experiment's chip in view
  useEffect(() => { chipsRef.current?.querySelector<HTMLElement>('.is-on')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [experimentId])
  /* ── document + history ── */
  const [doc, setDoc] = useState<Circuit>(() => ({ ...initial, kit, notes: initial.notes || [] }))
  const docRef = useRef(doc)
  docRef.current = doc
  const past = useRef<Circuit[]>([])
  const future = useRef<Circuit[]>([])
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const commit = useCallback((next: Circuit, base?: Circuit) => {
    past.current = [...past.current.slice(-80), base ?? docRef.current]
    future.current = []
    setDoc(next)
    onChangeRef.current?.(next)
  }, [])
  const undo = () => { const p = past.current.pop(); if (!p) return; future.current.push(docRef.current); setDoc(p); onChangeRef.current?.(p) }
  const redo = () => { const f = future.current.pop(); if (!f) return; past.current.push(docRef.current); setDoc(f); onChangeRef.current?.(f) }

  /* ── editor state ── */
  const [tool, setTool] = useState<Tool>('select')
  const [placing, setPlacing] = useState<{ type: string; rot: number } | null>(null)
  const [sel, setSel] = useState<Sel>(null)
  const [view, setView] = useState<View>({ x: -320, y: -220, k: 1 })
  const [cursor, setCursor] = useState<[number, number]>([0, 0])
  const [drawing, setDrawing] = useState<{ pts: [number, number][]; vert: boolean } | null>(null)
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null)
  const [full, setFull] = useState(false)
  const [query, setQuery] = useState('')
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<null | { kind: 'pan'; sx: number; sy: number; v: View } | { kind: 'move'; id: string; ox: number; oy: number; base: Circuit; moved: boolean; ends: { w: string; i: number }[] } | { kind: 'note'; id: string; ox: number; oy: number; base: Circuit }>(null)

  const nets = useMemo(() => buildNets(doc, pinsOf), [doc])

  /* ── simulation ── */
  const [running, setRunning] = useState(false)
  const [, setTick] = useState(0)
  const simRef = useRef<AnalogSim | LogicSim | null>(null)
  const buf = useRef<{ t: number[]; v: number[][] }>({ t: [], v: [] })
  const tbuf = useRef<TimingData>({ t: [], lanes: [] })
  const [tab, setTab] = useState(kit === 'analog' ? 'scope' : 'timing')
  const [timebase, setTimebase] = useState<number | 'auto'>(doc.settings?.timebase ?? 'auto')
  const [startMode, setStartMode] = useState<'op' | 'zero'>(doc.settings?.start ?? 'op')
  const [bode, setBode] = useState<Bode | null>(null)
  const [simMsg, setSimMsg] = useState<{ warn: string[]; error: string }>({ warn: [], error: '' })
  const frame = useRef(0)
  const lastWall = useRef(0)
  const recCount = useRef(0)
  /** slow motion: while the current is shown, one cycle of an alternating signal takes CYCLE seconds at speed 1×.
      Until `fast` the simulation runs at full pace, so that the oscilloscope fills at once. */
  const pace = useRef({ slow: true, speed: 1, fast: 0, target: 0 })

  /* ── component damage: failed parts stay failed (open circuit) until they are replaced ── */
  const [damage, setDamage] = useState<Record<string, Fault>>({})
  const damageRef = useRef(damage)
  const monitor = useRef<StressMonitor | null>(null)
  const applyDamage = (d: Record<string, Fault>) => { damageRef.current = d; setDamage(d) }

  const autoWindow = (sim: AnalogSim) => {
    if (sim.slowPeriod) return nice(sim.slowPeriod * 2.5)
    if (sim.has555) return 1
    return 50e-3
  }
  const windowOf = (sim: AnalogSim) => (timebase !== 'auto' ? timebase * 10 : autoWindow(sim))

  const build = useCallback((c: Circuit) => {
    if (kit === 'analog') {
      const broken = Object.keys(damageRef.current)
      const s = new AnalogSim(c, broken)
      monitor.current = new StressMonitor(s, autoWindow(s), broken)
      if (!s.error) { if (startMode === 'op') { if (!s.operatingPoint()) s.warnings.push('The DC operating point did not converge; the result may be inaccurate.') } else s.zeroState() }
      return s
    }
    return new LogicSim(c)
  }, [kit, startMode]) // eslint-disable-line react-hooks/exhaustive-deps

  const resetBuffers = () => { buf.current = { t: [], v: [] }; tbuf.current = { t: [], lanes: [] }; recCount.current = 0 }

  const start = () => {
    const s = build(JSON.parse(JSON.stringify(docRef.current)) as Circuit)
    simRef.current = s
    setSimMsg({ warn: s.warnings, error: s.error })
    resetBuffers()
    setBode(null)
    if (s.error) { setRunning(false); setTick(x => x + 1); return }
    if (s instanceof AnalogSim) pace.current.fast = 1.4 * windowOf(s)
    pace.current.target = 0
    lastWall.current = performance.now()
    setRunning(true)
  }
  const stop = () => setRunning(false)
  const reset = () => { setRunning(false); simRef.current = null; monitor.current = null; resetBuffers(); setBode(null); setSimMsg({ warn: [], error: '' }); setTick(x => x + 1) }

  /** Fit a new part in place of a failed one (all of them without an id). The wiring stays as the student made it. */
  const repair = (id?: string) => {
    const left = { ...damageRef.current }
    if (id) delete left[id]
    applyDamage(id ? left : {})
    if (!id || running) start()
    else reset()
  }

  // rebuild when the circuit's wiring or parts change while running (live props are applied in place)
  const structure = useMemo(() => JSON.stringify({ p: doc.parts.map(p => [p.id, p.type, p.x, p.y, p.rot, p.flip, Object.entries(p.props).filter(([k]) => !partDef(p.type).props.find(d => d.key === k)?.live)]), w: doc.wires }), [doc])
  const structRef = useRef(structure)
  useEffect(() => {
    if (structRef.current === structure) return
    structRef.current = structure
    if (simRef.current) {
      if (running) start()
      else reset()
    }
  }, [structure]) // eslint-disable-line react-hooks/exhaustive-deps
  // live props (switches, sliders, source amplitude) go straight into the running simulator
  useEffect(() => {
    const s = simRef.current
    if (!s) return
    const simParts = s instanceof AnalogSim ? s.devs.map(d => d.part) : s.parts
    for (const p of doc.parts) { const sp = simParts.find(x => x.id === p.id); if (sp && sp !== p) Object.assign(sp.props, p.props) }
    if (s instanceof AnalogSim) { s.touch(); pace.current.fast = s.t + 1.4 * windowOf(s); flowAcc.current.peak = 0 }
    else if (!running) { s.update(s.t); setTick(x => x + 1) }
  }, [doc]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!running) return
    let raf = 0
    const loop = (now: number) => {
      const s = simRef.current
      if (!s) return
      const wall = Math.min(0.1, (now - lastWall.current) / 1000)
      lastWall.current = now
      const t0 = performance.now()
      if (s instanceof AnalogSim) {
        const win = windowOf(s)
        const fast = s.period || win / 4
        const P = pace.current
        if (P.fast > s.t + 1.5 * win) P.fast = s.t + 1.4 * win
        const slow = P.slow && s.t >= P.fast && (s.period > 0 || s.has555)
        const advance = !slow ? (win >= 0.25 ? wall : win / 24) : s.period ? (s.slowPeriod * wall * P.speed) / CYCLE : wall * P.speed
        const dt = Math.max(1e-9, Math.min(win / 1000, fast / 80))
        const recEvery = Math.max(1, Math.round(win / 500 / dt))
        // in slow motion a frame can be shorter than one step
        const target = slow && P.target > s.t - dt ? P.target + advance : s.t + advance
        P.target = target
        let failed = false
        while (s.t + (slow ? dt : 0) <= target && s.t < target && performance.now() - t0 < 12) {
          const before = s.t
          if (!s.step(dt)) failed = true
          monitor.current?.sample(s.t - before)
          if (++recCount.current % recEvery === 0) {
            const b = buf.current
            b.t.push(s.t); s.probeValues().forEach((v, i) => (b.v[i] = b.v[i] || []).push(v))
            const keep = 2600
            if (b.t.length > keep) { const cut = b.t.length - keep; b.t.splice(0, cut); b.v.forEach(a => a.splice(0, cut)) }
          }
        }
        const faults = monitor.current?.advance(wall, t => partDef(t).label) || []
        if (faults.length) {
          faults.forEach(f => s.breakPart(f.id))
          applyDamage({ ...damageRef.current, ...Object.fromEntries(faults.map(f => [f.id, f])) })
        }
        if (failed && !s.warnings.includes('The simulation had trouble converging at some steps.')) { s.warnings.push('The simulation had trouble converging at some steps.'); setSimMsg({ warn: [...s.warnings], error: s.error }) }
      } else {
        const f = s.fastestClock
        const tNew = s.t + wall
        // step at every clock half-period boundary so no edge is skipped
        let t = s.t
        const half = f ? 1 / (2 * f) : wall
        while (t < tNew && performance.now() - t0 < 12) {
          const nb = f ? (Math.floor(t / half) + 1) * half : tNew
          t = Math.min(tNew, nb + 1e-9)
          s.update(t)
          recordTiming(s)
        }
        if (!f) { s.update(tNew); recordTiming(s) }
      }
      if (++frame.current % 2 === 0) setTick(x => x + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [running, timebase]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ── current flow: moving dots along wires and through parts, speed ∝ current ── */
  const flowG = useMemo(() => (kit === 'analog' ? flowGraph(doc) : null), [doc, kit])
  const [flowOn, setFlowOn] = useState(true)
  const [flowMode, setFlowMode] = useState<'conv' | 'elec'>('conv')
  const [flowView, setFlowView] = useState<'dots' | 'trace'>('dots')
  const [flowSpeed, setFlowSpeed] = useState(1)
  pace.current.slow = flowOn
  pace.current.speed = flowSpeed
  const flowPh = useMemo(() => (flowG ? flowPhases(flowG) : null), [flowG])
  useEffect(() => { const s = simRef.current; if (s instanceof AnalogSim) pace.current.fast = s.t + 1.4 * windowOf(s) }, [timebase]) // eslint-disable-line react-hooks/exhaustive-deps
  const [tracePlay, setTracePlay] = useState(true)
  const traceRef = useRef<{ g: FlowGraph | null; t: Trace | null; mode: string; d: number }>({ g: null, t: null, mode: '', d: 0 })
  const flowAcc = useRef<{ g: FlowGraph | null; w: Float64Array; p: Map<string, number>; t: number; peak: number }>({ g: null, w: new Float64Array(0), p: new Map(), t: 0, peak: 0 })
  const hasSim = !!simRef.current
  // Stop freezes the dots with the circuit; only a path that is being traced goes on (through the held state)
  useEffect(() => {
    if (running || !flowOn || flowView !== 'trace' || kit !== 'analog' || !hasSim) return
    let raf = 0, n = 0
    const loop = () => { if (++n % 2 === 0) setTick(x => x + 1); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [running, flowOn, flowView, kit, hasSim])

  const recordTiming = (s: LogicSim) => {
    const tb = tbuf.current
    const lanes = s.lanes()
    if (tb.lanes.length !== lanes.length || tb.lanes.some((l, i) => l.label !== lanes[i].label)) { tb.t = []; tb.lanes = lanes.map(l => ({ label: l.label, kind: l.kind, values: [] })) }
    const vals = lanes.map(l => s.laneValue(l.id))
    const last = tb.t.length - 1
    if (last >= 0 && vals.every((v, i) => tb.lanes[i].values[last] === v)) { tb.t[last] = s.t; return }
    if (last >= 0) { tb.t.push(s.t); tb.lanes.forEach((l, i) => l.values.push(l.values[last])) }
    tb.t.push(s.t); tb.lanes.forEach((l, i) => l.values.push(vals[i]))
    if (tb.t.length > 4000) { tb.t.splice(0, 2000); tb.lanes.forEach(l => l.values.splice(0, 2000)) }
  }

  /** The scope picture: the last window, triggered on channel 1's rising edge when it is periodic. */
  const scopeData = (): { data: Samples; win: number } => {
    const s = simRef.current
    const probes = s instanceof AnalogSim ? s.probes : []
    const b = buf.current
    const win = s instanceof AnalogSim ? windowOf(s) : 0.01
    if (!(s instanceof AnalogSim) || b.t.length < 2) return { data: { t: [], traces: probes.map(p => ({ label: p.label, color: p.color, values: [] })) }, win }
    const tEnd = b.t[b.t.length - 1]
    let start = b.t.findIndex(t => t >= tEnd - win)
    if (s.period && b.v[0]) {
      const v = b.v[0]
      let lo = Infinity, hi = -Infinity
      for (let i = 0; i < v.length; i++) { if (v[i] < lo) lo = v[i]; if (v[i] > hi) hi = v[i] }
      const mid = (lo + hi) / 2
      const lastStart = b.t.findIndex(t => t >= tEnd - win)
      for (let i = lastStart; i > 0; i--) if (v[i - 1] < mid && v[i] >= mid && hi - lo > 1e-6) { start = i; break }
    }
    start = Math.max(0, start)
    const end = b.t.findIndex(t => t > b.t[start] + win)
    const sl = (a: number[]) => a.slice(start, end < 0 ? undefined : end)
    return { data: { t: sl(b.t), traces: probes.map((p, i) => ({ label: p.label, color: p.color, values: sl(b.v[i] || []) })) }, win }
  }
  const historyData = (): Samples => {
    const s = simRef.current
    const probes = s instanceof AnalogSim ? s.probes : []
    return { t: buf.current.t, traces: probes.map((p, i) => ({ label: p.label, color: p.color, values: buf.current.v[i] || [] })) }
  }
  const meterRows = (): MeterRow[] => {
    const s = simRef.current
    if (!(s instanceof AnalogSim)) return []
    return doc.parts
      .filter(p => ['voltmeter', 'ammeter', 'led', 'lamp', 'motor', 'npn', 'pnp', 'zener', 'diode', 'resistor'].includes(p.type))
      .slice(0, 14)
      .map(p => {
        const inf = s.info(p)
        if (!inf) return null
        const value = p.type === 'voltmeter' ? fmtEng(inf.v ?? 0, 'V') : p.type === 'ammeter' ? fmtEng(inf.i ?? 0, 'A') : p.type === 'npn' || p.type === 'pnp' ? inf.extra || '' : `${fmtEng(inf.v ?? 0, 'V')} · ${fmtEng(inf.i ?? 0, 'A')}`
        return { name: p.name, label: partDef(p.type).label, value }
      })
      .filter((x): x is MeterRow => !!x)
  }

  const resultSummary = () => {
    const s = simRef.current
    if (!s) return ''
    if (s instanceof LogicSim) {
      const tt = s.truthTable()
      return tt ? `Truth table\n${[...tt.inputs, ...tt.outputs].join(' | ')}\n${tt.rows.map(r => r.join(' | ')).join('\n')}` : 'Sequential circuit simulated (see timing diagram).'
    }
    const st = stats(historyData())
    const lines = st.map(x => `${x.label}: max ${fmtEng(x.max, 'V')}, min ${fmtEng(x.min, 'V')}, Vpp ${fmtEng(x.pp, 'V')}, avg ${fmtEng(x.avg, 'V')}, rms ${fmtEng(x.rms, 'V')}${x.freq ? `, f ${fmtEng(x.freq, 'Hz')}` : ''}`)
    const faults = docRef.current.parts.flatMap(p => damageRef.current[p.id] || []).map(f => `Fault: ${f.name} ${f.tag.toLowerCase()} (${f.fault}, ${f.measured}; limit ${f.limit})`)
    return [...lines, ...meterRows().map(m => `${m.name} (${m.label}): ${m.value}`), ...faults].join('\n')
  }
  useImperativeHandle(ref, () => ({ getCircuit: () => docRef.current, resultSummary, run: () => start() }))

  const runBode = () => {
    const s = new AnalogSim(docRef.current, Object.keys(damageRef.current))
    const f0 = s.period ? 1 / s.period : 1e3
    const r = s.acSweep(Math.max(1, f0 / 1000), Math.min(1e8, f0 * 1000), 120)
    setBode(r)
    if (!r) setSimMsg(m => ({ ...m, warn: [...new Set([...m.warn, 'The Bode plot needs a Function Generator (input) and at least one Scope Probe (output).'])] }))
  }

  /* ── geometry helpers ── */
  const toLocal = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = svgRef.current!.getBoundingClientRect()
    return [(e.clientX - r.left) / view.k + view.x, (e.clientY - r.top) / view.k + view.y]
  }
  const pinAt = (x: number, y: number): [number, number] | null => {
    let best: [number, number] | null = null, bd = 9 / view.k + 3
    for (const p of doc.parts) for (const o of pinsOf(p.type)) {
      const [px, py] = toWorld(p, o.x, o.y)
      const d = Math.hypot(px - x, py - y)
      if (d < bd) { bd = d; best = [px, py] }
    }
    return best
  }
  const partAt = (x: number, y: number) => {
    for (let i = doc.parts.length - 1; i >= 0; i--) {
      const [x0, y0, x1, y1] = worldBox(doc.parts[i])
      if (x >= x0 - 4 && x <= x1 + 4 && y >= y0 - 4 && y <= y1 + 4) return doc.parts[i]
    }
    return null
  }
  const wireAt = (x: number, y: number) => doc.wires.find(w => distToWire(w, x, y) < 6 / view.k + 1) || null
  const noteAt = (x: number, y: number) => (doc.notes || []).find(n => x >= n.x - 4 && x <= n.x + n.text.length * 7 + 4 && y >= n.y - 14 && y <= n.y + 4) || null

  /* ── actions ── */
  const addPart = (type: string, x: number, y: number, rot = 0) => {
    const def = partDef(type)
    const probeCount = doc.parts.filter(p => p.type === 'probe').length
    const props = { ...def.defaults }
    if (type === 'probe') { props.color = Object.keys(PROBE_COLORS)[probeCount % 5]; props.label = probeCount === 0 ? 'Vin' : probeCount === 1 ? 'Vout' : `V${probeCount + 1}` }
    const part: Part = { id: uid('p'), type, name: nextName(doc, def.prefix), x: snap(x), y: snap(y), rot, props }
    commit({ ...doc, parts: [...doc.parts, part] })
    setSel({ kind: 'part', id: part.id })
  }
  const removeSel = () => {
    if (!sel || readOnly) return
    if (sel.kind === 'part') commit({ ...doc, parts: doc.parts.filter(p => p.id !== sel.id) })
    else if (sel.kind === 'wire') commit({ ...doc, wires: doc.wires.filter(w => w.id !== sel.id) })
    else commit({ ...doc, notes: (doc.notes || []).filter(n => n.id !== sel.id) })
    setSel(null)
  }
  const transformSel = (f: (p: Part) => Part) => {
    if (sel?.kind !== 'part' || readOnly) return
    commit({ ...doc, parts: doc.parts.map(p => (p.id === sel.id ? f(p) : p)) })
  }
  const duplicateSel = () => {
    if (sel?.kind !== 'part' || readOnly) return
    const p = doc.parts.find(x => x.id === sel.id)
    if (!p) return
    const np: Part = { ...p, id: uid('p'), name: nextName(doc, partDef(p.type).prefix), x: p.x + 2 * GRID, y: p.y + 2 * GRID, props: { ...p.props } }
    commit({ ...doc, parts: [...doc.parts, np] })
    setSel({ kind: 'part', id: np.id })
  }
  const setProp = (id: string, key: string, value: string | number | boolean) => {
    const next = { ...doc, parts: doc.parts.map(p => (p.id === id ? { ...p, props: { ...p.props, [key]: value } } : p)) }
    commit(next)
  }
  const finishWire = (pts: [number, number][]) => {
    const clean = tidy(pts)
    setDrawing(null)
    if (clean.length < 2) return
    commit({ ...doc, wires: [...doc.wires, { id: uid('w'), pts: clean }] })
  }
  const fit = () => {
    const box = svgRef.current?.getBoundingClientRect()
    if (!box || (!doc.parts.length && !doc.wires.length)) { setView(v => ({ ...v, x: -box!.width / 2, y: -box!.height / 2, k: 1 })); return }
    const xs: number[] = [], ys: number[] = []
    doc.parts.forEach(p => { const b = worldBox(p); xs.push(b[0], b[2]); ys.push(b[1] - 20, b[3]) })
    doc.wires.forEach(w => w.pts.forEach(([x, y]) => { xs.push(x); ys.push(y) }))
    const x0 = Math.min(...xs) - 60, x1 = Math.max(...xs) + 60, y0 = Math.min(...ys) - 50, y1 = Math.max(...ys) + 50
    // the current-flow bar covers the bottom of the canvas while an analog circuit runs
    const h = kit === 'analog' ? Math.max(box.height * 0.6, box.height - 100) : box.height
    const k = Math.max(0.35, Math.min(1.6, Math.min(box.width / (x1 - x0), h / (y1 - y0))))
    setView({ k, x: (x0 + x1) / 2 - box.width / k / 2, y: (y0 + y1) / 2 - h / k / 2 })
  }
  useEffect(() => { const t = window.setTimeout(fit, 30); return () => window.clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = window.setTimeout(fit, 60); return () => window.clearTimeout(t) }, [full]) // eslint-disable-line react-hooks/exhaustive-deps

  // keep the circuit in view when the canvas changes size (side panel, fault panel, bigger practice area, full screen)
  const fitRef = useRef(fit)
  fitRef.current = fit
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    let w = el.clientWidth, h = el.clientHeight, t = 0
    const ro = new ResizeObserver(() => {
      if (Math.abs(el.clientWidth - w) < 40 && Math.abs(el.clientHeight - h) < 40) return
      w = el.clientWidth; h = el.clientHeight
      window.clearTimeout(t); t = window.setTimeout(() => { if (!drag.current) { setHover(null); fitRef.current() } }, 80)
    })
    ro.observe(el)
    return () => { ro.disconnect(); window.clearTimeout(t) }
  }, [])

  /* ── pointer handling ── */
  const onDown = (e: React.PointerEvent) => {
    if (e.button === 2) { setDrawing(null); setPlacing(null); return }
    const [x, y] = toLocal(e)
    const sx = snap(x), sy = snap(y)
    if (e.button === 1) { drag.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, v: view }; return }
    if (placing && !readOnly) { addPart(placing.type, sx, sy, placing.rot); if (!e.shiftKey) setPlacing(null); return }
    if (drawing) {
      const pin = pinAt(x, y)
      const pt: [number, number] = pin || [sx, sy]
      const lastPt = drawing.pts[drawing.pts.length - 1]
      const seg = route(lastPt, pt, drawing.vert)
      const pts = [...drawing.pts, ...seg.slice(1)]
      const onWire = doc.wires.some(w => distToWire(w, pt[0], pt[1]) < 1)
      if (pin || onWire || (pt[0] === lastPt[0] && pt[1] === lastPt[1])) finishWire(pts)
      else setDrawing({ pts, vert: drawing.vert })
      return
    }
    if (readOnly) {
      const p = partAt(x, y)
      setSel(p ? { kind: 'part', id: p.id } : null)
      drag.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, v: view }
      return
    }
    if (tool === 'text') {
      const n: Note = { id: uid('n'), x: sx, y: sy, text: 'Label' }
      commit({ ...doc, notes: [...(doc.notes || []), n] })
      setSel({ kind: 'note', id: n.id }); setTool('select')
      return
    }
    const pin = pinAt(x, y)
    const part = partAt(x, y)
    if (tool === 'delete') {
      const n = noteAt(x, y), w = wireAt(x, y)
      if (part) commit({ ...doc, parts: doc.parts.filter(p => p.id !== part.id) })
      else if (w) commit({ ...doc, wires: doc.wires.filter(q => q.id !== w.id) })
      else if (n) commit({ ...doc, notes: (doc.notes || []).filter(q => q.id !== n.id) })
      return
    }
    // a wire starts from a pin (select tool) or anywhere on the grid (wire tool)
    if (pin && (tool === 'wire' || !part || Math.hypot(pin[0] - x, pin[1] - y) < 7)) { setDrawing({ pts: [pin], vert: false }); setSel(null); return }
    if (tool === 'wire') { const w = wireAt(x, y); if (w) { setDrawing({ pts: [[sx, sy]], vert: false }); return } setDrawing({ pts: [[sx, sy]], vert: false }); return }
    const note = noteAt(x, y)
    if (note) { setSel({ kind: 'note', id: note.id }); drag.current = { kind: 'note', id: note.id, ox: x - note.x, oy: y - note.y, base: doc }; return }
    if (part) {
      setSel({ kind: 'part', id: part.id })
      const ends: { w: string; i: number }[] = []
      const pinPts = pinsOf(part.type).map(o => toWorld(part, o.x, o.y))
      doc.wires.forEach(w => [0, w.pts.length - 1].forEach(i => { if (pinPts.some(q => q[0] === w.pts[i][0] && q[1] === w.pts[i][1])) ends.push({ w: w.id, i }) }))
      drag.current = { kind: 'move', id: part.id, ox: x - part.x, oy: y - part.y, base: doc, moved: false, ends }
      return
    }
    const w = wireAt(x, y)
    if (w) { setSel({ kind: 'wire', id: w.id }); return }
    setSel(null)
    drag.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, v: view }
  }

  const onMove = (e: React.PointerEvent) => {
    const [x, y] = toLocal(e)
    setCursor([snap(x), snap(y)])
    const d = drag.current
    if (d?.kind === 'pan') { setView({ ...d.v, x: d.v.x - (e.clientX - d.sx) / d.v.k, y: d.v.y - (e.clientY - d.sy) / d.v.k }); return }
    if (d?.kind === 'note') { const nx = snap(x - d.ox), ny = snap(y - d.oy); setDoc(c => ({ ...c, notes: (c.notes || []).map(n => (n.id === d.id ? { ...n, x: nx, y: ny } : n)) })); return }
    if (d?.kind === 'move') {
      const orig = d.base.parts.find(p => p.id === d.id)!
      const nx = snap(x - d.ox), ny = snap(y - d.oy)
      const dx = nx - orig.x, dy = ny - orig.y
      if (!dx && !dy && !d.moved) return
      d.moved = true
      setDoc({
        ...d.base,
        parts: d.base.parts.map(p => (p.id === d.id ? { ...p, x: nx, y: ny } : p)),
        wires: d.base.wires.map(w => {
          const mine = d.ends.filter(en => en.w === w.id)
          if (!mine.length) return w
          let pts = w.pts.map(p => [...p] as [number, number])
          for (const en of mine) {
            const nb = en.i === 0 ? 1 : pts.length - 2
            const end = pts[en.i], nbr = pts[nb]
            const horiz = nbr && end[1] === nbr[1]
            const was: [number, number] = [end[0], end[1]]
            end[0] += dx; end[1] += dy
            if (pts.length === 2) {
              const other = pts[nb]
              if (other[0] !== end[0] && other[1] !== end[1]) pts = en.i === 0 ? [end, horiz ? [other[0], end[1]] : [end[0], other[1]], other] : [other, horiz ? [end[0], other[1]] : [other[0], end[1]], end]
            } else if (nbr) { if (horiz) nbr[1] = was[1] + dy; else nbr[0] = was[0] + dx }
          }
          return { ...w, pts }
        }),
      })
      return
    }
    if (!running) { if (hover) setHover(null); return }
    // hover readings while the simulation runs
    const s = simRef.current
    const part = partAt(x, y)
    if (s instanceof AnalogSim) {
      if (part) {
        const inf = s.info(part)
        // the solver leaks about 1 nA: an open part carries no current
        if (inf && inf.i != null && Math.abs(inf.i) < 2e-8) { inf.i = 0; if (inf.p != null) inf.p = 0 }
        if (inf) { setHover({ x: e.clientX, y: e.clientY, text: `${inf.name} · ${inf.extra || `${fmtEng(inf.v ?? 0, 'V')}${inf.i != null ? ` · ${fmtEng(inf.i, 'A')}` : ''}${inf.p != null ? ` · ${fmtEng(Math.abs(inf.p), 'W')}` : ''}`}` }); return }
      }
      const w = wireAt(x, y)
      if (w) { setHover({ x: e.clientX, y: e.clientY, text: `Node: ${fmtEng(s.netVoltage(nets.wireNet[w.id]), 'V')}` }); return }
    } else if (s instanceof LogicSim) {
      const w = wireAt(x, y)
      if (w) { setHover({ x: e.clientX, y: e.clientY, text: `Logic ${s.netValue(nets.wireNet[w.id]) === 2 ? 'X (unknown)' : s.netValue(nets.wireNet[w.id])}` }); return }
    }
    if (hover) setHover(null)
  }

  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (d?.kind === 'move') {
      if (d.moved) { const cur = docRef.current; commit({ ...cur, wires: cur.wires.map(w => ({ ...w, pts: tidy(w.pts) })) }, d.base) }
      else {
        // a click (no drag) on a switch / button / logic input while running toggles it
        const p = doc.parts.find(q => q.id === d.id)
        const def = p && partDef(p.type)
        if (p && def?.toggle && (running || def.kit === 'digital')) setProp(p.id, def.toggle, !p.props[def.toggle])
      }
    }
    if (d?.kind === 'note') commit(docRef.current, d.base)
  }

  const onWheel = (e: React.WheelEvent) => {
    const r = svgRef.current!.getBoundingClientRect()
    const [x, y] = toLocal(e)
    const k = Math.max(0.3, Math.min(3, view.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)))
    setView({ k, x: x - (e.clientX - r.left) / k, y: y - (e.clientY - r.top) / k })
  }
  const zoom = (f: number) => {
    const r = svgRef.current!.getBoundingClientRect()
    const cx = view.x + r.width / view.k / 2, cy = view.y + r.height / view.k / 2
    const k = Math.max(0.3, Math.min(3, view.k * f))
    setView({ k, x: cx - r.width / k / 2, y: cy - r.height / k / 2 })
  }

  // keyboard shortcuts while the pointer is over the workspace
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (!rootRef.current?.matches(':hover') && !full) return
      if (e.key === 'Escape') { if (drawing) setDrawing(null); else if (placing) setPlacing(null); else if (full) setFull(false); else setSel(null); return }
      if (readOnly) return
      const k = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return }
      if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return }
      if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicateSel(); return }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); return }
      if (k === 'r') { if (placing) setPlacing({ ...placing, rot: (placing.rot + 90) % 360 }); else transformSel(p => ({ ...p, rot: (p.rot + 90) % 360 })); return }
      if (k === 'f') { transformSel(p => ({ ...p, flip: !p.flip })); return }
      if (k === 'w') { setTool('wire'); return }
      if (k === 'v' || k === 's') { setTool('select'); return }
      if (k === 'g' && kit === 'analog') { setPlacing({ type: 'ground', rot: 0 }); return }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /* ── render pieces ── */
  const s = simRef.current
  const liveOf = (p: Part): Live | undefined => {
    if (!s) return undefined
    if (s instanceof AnalogSim) {
      if (p.type === 'probe') { const pr = s.probes.find(q => q.id === p.id); return pr ? { text: `${p.props.label || p.name}: ${fmtEng(quiet(s.v(pr.node)), 'V', 3)}` } : undefined }
      return s.liveOf(p.id)
    }
    return s.liveOf(p)
  }
  const vmax = useMemo(() => 1, [])
  const wireClass = (w: Wire) => {
    if (!s) return ''
    const n = nets.wireNet[w.id]
    if (s instanceof LogicSim) return s.netValue(n) === 2 ? 'is-x' : s.netValue(n) ? 'is-hi' : 'is-lo'
    return ''
  }
  const wireStyle = (w: Wire): React.CSSProperties | undefined => {
    if (!(s instanceof AnalogSim) || !running) return undefined
    const v = s.netVoltage(nets.wireNet[w.id])
    const top = Math.max(vmax, ...s.probes.map(p => Math.abs(s.v(p.node))), 5)
    const f = Math.max(-1, Math.min(1, v / top))
    if (Math.abs(f) < 0.02) return undefined
    return { stroke: f > 0 ? `rgba(74,222,128,${0.35 + 0.65 * f})` : `rgba(248,113,113,${0.35 + 0.65 * -f})` }
  }
  const faults = doc.parts.flatMap(p => damage[p.id] || [])
  const notices = s instanceof AnalogSim && !s.error ? monitor.current?.notices() || [] : []
  const warnings = [...simMsg.warn, ...notices]
  const selPart = sel?.kind === 'part' ? doc.parts.find(p => p.id === sel.id) : undefined
  const selNote = sel?.kind === 'note' ? (doc.notes || []).find(n => n.id === sel.id) : undefined
  const groups = groupsFor(kit)
  const q = query.trim().toLowerCase()
  const drawPreview: [number, number][] | null = drawing ? [...drawing.pts, ...route(drawing.pts[drawing.pts.length - 1], pinAt(cursor[0], cursor[1]) || cursor, drawing.vert).slice(1)] : null

  const flow = (() => {
    if (!flowOn || !flowG || !(s instanceof AnalogSim) || s.error) return null
    const A = flowAcc.current
    const now = performance.now() / 1000
    if (A.g !== flowG) { A.g = flowG; A.w = new Float64Array(flowG.edges.length); A.p = new Map(); A.t = now; A.peak = 0 }
    const dt = running || flowView === 'trace' ? Math.min(0.1, Math.max(0, now - A.t)) : 0
    A.t = now
    const res = solveFlows(flowG, (id, type) => (type === 'ground' ? [null] : type === 'probe' ? [0] : s.pinCurrents(id)))
    const wf = res.flow
    const through = doc.parts.flatMap(p => {
      if (pinsOf(p.type).length !== 2 || partDef(p.type).kit !== 'analog' || p.type === 'ground' || p.type === 'probe') return []
      const c = s.pinCurrents(p.id)
      return c ? [{ p, i: c[0] }] : []
    })
    let mx = 0
    wf.forEach(v => { mx = Math.max(mx, Math.abs(v)) })
    through.forEach(t => { mx = Math.max(mx, Math.abs(t.i)) })
    // remember the peak over a few cycles, so the dots really slow down between the peaks
    A.peak = Math.max(mx, A.peak * Math.exp(-dt / (s.period ? 12 / flowSpeed : 1.5)))
    // below this it is only the solver's own leakage (1 nS per node), not a current in the circuit
    if (mx < 1e-7) A.peak = 0
    if (!A.peak) return { els: [] as ReactNode[], peak: 0, trace: null as Trace | null, d: 0 }
    const sign = flowMode === 'elec' ? -1 : 1
    const els: ReactNode[] = []

    if (flowView === 'trace') {
      // one pulse travelling Start → each part → End, at the chosen speed
      const R = traceRef.current
      const key = `${flowMode}`
      const rebuild = () => { const t = traceLoop(flowG, res); R.t = t && flowMode === 'elec' ? reverseTrace(t) : t; R.g = flowG; R.mode = key; R.d = 0 }
      if (R.g !== flowG || R.mode !== key || !R.t) rebuild()
      else if (R.d > R.t.len + 50) rebuild()           // short hold at the end, then the next lap
      const t = R.t
      if (!t) return { els, peak: A.peak, trace: null, d: 0 }
      if (tracePlay) R.d += 70 * flowSpeed * dt
      const d = Math.min(R.d, t.len)
      t.pts.slice(1).forEach((q, k) => {
        const [x1, y1] = t.pts[k]
        els.push(<line key={`r${k}`} x1={x1} y1={y1} x2={q[0]} y2={q[1]} className={`cl-trace-route ${flowMode}${t.jumps.has(k) ? ' is-jump' : ''}`} />)
      })
      const { at, done } = traceAt(t, d)
      els.push(<polyline key="done" points={done.map(q => q.join(',')).join(' ')} className={`cl-trace-done ${flowMode}`} />)
      const step = [...t.steps].reverse().find(st => st.d0 <= d + 0.01)
      if (step && step.kind === 'pass' && d <= step.d1) {
        const part = doc.parts.find(p => p.id === step.part)
        if (part) { const [x0, y0, x1, y1] = worldBox(part); els.push(<rect key="hl" x={x0 - 7} y={y0 - 7} width={x1 - x0 + 14} height={y1 - y0 + 14} rx={8} className={`cl-trace-hl ${flowMode}`} />) }
      }
      for (let k = 4; k >= 1; k--) { const p = traceAt(t, d - k * 7).at; els.push(<circle key={`tr${k}`} cx={p[0]} cy={p[1]} r={6 - k} className={`cl-trace-tail ${flowMode}`} opacity={0.5 - k * 0.1} />) }
      els.push(<circle key="pulse" cx={at[0]} cy={at[1]} r={7} className={`cl-trace-pulse ${flowMode}`} />)
      return { els, peak: A.peak, trace: t, d }
    }

    const min = Math.max(1e-9, A.peak * 2e-3)
    const share = (i: number) => Math.min(1, Math.abs(i) / A.peak)
    const speed = (i: number) => 70 * Math.sqrt(share(i)) * Math.sign(i) * flowSpeed
    const SP = 20
    const tubes: ReactNode[] = [], arrows: ReactNode[] = [], tags: ReactNode[] = []
    // evenly spaced dots; ph says where this stretch lies on the path, so they run on around corners and through parts
    const dots = (key: string, x1: number, y1: number, x2: number, y2: number, acc: number, ph: { off: number; sgn: number }, i: number, part: boolean) => {
      const L = Math.hypot(x2 - x1, y2 - y1)
      const op = (part ? 0.55 : 1) * (0.25 + 0.75 * Math.sqrt(share(i)))
      for (let d = ((((acc - ph.off) * ph.sgn) % SP) + SP) % SP, k = 0; d < L; d += SP, k++)
        arrows.push(<circle key={`${key}-${k}`} cx={x1 + ((x2 - x1) * d) / L} cy={y1 + ((y2 - y1) * d) / L} r={part ? 2.2 : 2.8} opacity={op} className={`cl-fdot ${flowMode}`} />)
    }
    // label one wire run per distinct current in each net (the longest one)
    const best = new Map<string, { k: number; len: number }>()
    flowG.edges.forEach((e, k) => {
      const i = wf[k] * sign
      if (Math.abs(i) < min) return
      const ph = flowPh!.wires[k]
      A.w[k] = (A.w[k] + speed(i) * ph.sgn * dt) % 18000
      const [x1, y1] = flowG.pts[e.a], [x2, y2] = flowG.pts[e.b]
      tubes.push(<line key={`t${k}`} x1={x1} y1={y1} x2={x2} y2={y2} className={`cl-tube ${flowMode}`} strokeWidth={8} opacity={0.3 + 0.7 * share(i)} />)
      dots(`w${k}`, x1, y1, x2, y2, A.w[k], ph, i, false)
      if (e.len >= 80) {
        const id = `${Math.round(Math.log10(Math.abs(i)) * 60)}`
        const cur = best.get(id)
        if (!cur || e.len > cur.len) best.set(id, { k, len: e.len })
      }
    })
    best.forEach(({ k }) => {
      const e = flowG.edges[k], i = wf[k] * sign
      const [ax, ay] = flowG.pts[e.a], [bx, by] = flowG.pts[e.b]
      const [x1, y1, x2, y2] = i >= 0 ? [ax, ay, bx, by] : [bx, by, ax, ay]
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, hor = Math.abs(y2 - y1) < Math.abs(x2 - x1)
      const arrow = hor ? (x2 > x1 ? '→' : '←') : (y2 > y1 ? '↓' : '↑')
      const txt = `${fmtEng(Math.abs(wf[k]), 'A', 3)} ${arrow}`
      const tw = txt.length * 6.4 + 12
      const tx = hor ? mx : mx + 12 + tw / 2, ty = hor ? my - 15 : my
      tags.push(<g key={`g${k}`} className={`cl-ftag ${flowMode}`}><rect x={tx - tw / 2} y={ty - 9} width={tw} height={18} rx={9} /><text x={tx} y={ty + 4} textAnchor="middle">{txt}</text></g>)
    })
    for (const { p, i: i0 } of through) {
      const i = i0 * sign
      if (Math.abs(i) < min) continue
      const ph = flowPh!.parts.get(p.id)
      if (!ph) continue
      const acc = ((A.p.get(p.id) || 0) + speed(i) * ph.sgn * dt) % 18000
      A.p.set(p.id, acc)
      const [a, b] = pinsOf(p.type).map(o => toWorld(p, o.x, o.y))
      dots(`p${p.id}`, a[0], a[1], b[0], b[1], acc, ph, i, true)
    }
    els.push(<g key="tubes">{tubes}</g>, <g key="arrows">{arrows}</g>, <g key="tags">{tags}</g>)
    return { els, peak: A.peak, trace: null, d: 0 }
  })()
  const traceNext = () => {
    const R = traceRef.current, t = R.t
    if (!t) return
    const nx = t.steps.find(st => st.d0 > R.d + 1)
    if (nx) R.d = nx.d0 + 0.5
    else { R.t = null }
  }
  const traceRestart = () => { traceRef.current.t = null; setTracePlay(true) }

  const scope = kit === 'analog' ? scopeData() : null
  const tbWin = s instanceof AnalogSim ? windowOf(s) : null
  const timingSpan = s instanceof LogicSim ? Math.max(2, Math.min(30, s.fastestClock ? 12 / s.fastestClock : 10)) : 10

  const label = (p: Part) => {
    const def = partDef(p.type)
    if (['ground', 'probe', 'lprobe'].includes(p.type) || (def.kit === 'digital' && def.group === 'Logic Gates')) return null
    const [x0, y0, x1, y1] = worldBox(p)
    const val = def.value?.(p.props)
    const wide = x1 - x0 >= y1 - y0
    if (p.type === 'ic555') return <g className="cl-lbl"><text x={x0 + 2} y={y1 + 14}>{p.name}{val ? ` · ${val}` : ''}</text></g>
    return wide
      ? <g className="cl-lbl"><text x={(x0 + x1) / 2} y={y0 - (val ? 17 : 6)} textAnchor="middle">{p.name}</text>{val && <text x={(x0 + x1) / 2} y={y0 - 5} textAnchor="middle" className="cl-val">{val}</text>}</g>
      : <g className="cl-lbl"><text x={x1 + 6} y={(y0 + y1) / 2 - (val ? 4 : -4)}>{p.name}</text>{val && <text x={x1 + 6} y={(y0 + y1) / 2 + 10} className="cl-val">{val}</text>}</g>
  }

  const W = svgRef.current?.clientWidth ?? 800, H = svgRef.current?.clientHeight ?? 500
  const gx0 = Math.floor(view.x / GRID) * GRID, gy0 = Math.floor(view.y / GRID) * GRID

  return (
    <div ref={rootRef} className={`cl ${full ? 'is-full' : ''}`}>
      <div className="cl-head">
        <div className="cl-title">{icon}<h3>{title}</h3>
          <span className={`cl-live ${running ? 'is-on' : ''}`}><i />{running ? 'Live Simulation' : s ? 'Paused' : 'Ready'}</span>
        </div>
        <div className="cl-actions">
          {actions}
          <button className="cl-btn cl-btn-icon" title={full ? 'Exit full screen (Esc)' : 'Full screen'} onClick={() => setFull(f => !f)}>{full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
        </div>
      </div>
      {experiments && experiments.length > 0 && (
        <div className="cw-top cl-exps">
          <div className="cw-expmenu" ref={expMenuRef}>
            <button className="cw-expbtn" onClick={() => setExpMenu(m => !m)} aria-expanded={expMenu}>Experiments <small>{experiments.length}</small><ChevronDown size={15} /></button>
            {expMenu && (
              <div className="cw-menu" role="menu">
                {(['Basic', 'Intermediate', 'Advanced'] as const).map(lv => {
                  const list = experiments.filter(e => e.level === lv)
                  if (!list.length) return null
                  return (
                    <div key={lv}>
                      <div className="cl-exp-lv">{lv}</div>
                      {list.map(e => <button key={e.id} role="menuitem" className={e.id === experimentId ? 'is-on' : ''} onClick={() => { setExpMenu(false); if (e.id !== experimentId) onPick?.(e.id) }}><b>{e.title}</b><span>{e.level} · {e.minutes} min</span></button>)}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          <div className="cw-chips cl-exp-chips" ref={chipsRef}>
            {!experimentId && <span className="cw-chip is-free">Free design</span>}
            {experiments.map(e => <button key={e.id} className={`cw-chip ${e.id === experimentId ? 'is-on' : ''}`} onClick={() => e.id !== experimentId && onPick?.(e.id)} title={e.aim}>{e.title}</button>)}
          </div>
        </div>
      )}
      {banner}
      <div className="cl-body">
        {/* ── palette ── */}
        <aside className="cl-pal">
          <div className="cl-pal-h">Components</div>
          <label className="cl-search"><Search size={14} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search components…" /></label>
          <div className="cl-groups">
            {groups.map(g => {
              const items = partsFor(kit).filter(d => d.group === g && (!q || `${d.label} ${d.type}`.toLowerCase().includes(q)))
              if (!items.length) return null
              const isClosed = !q && closed[g]
              return (
                <div key={g} className="cl-group">
                  <button className="cl-group-h" onClick={() => setClosed(c => ({ ...c, [g]: !c[g] }))}>{isClosed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}{g}<small>{items.length}</small></button>
                  {!isClosed && (
                    <div className="cl-tiles">
                      {items.map(d => (
                        <button key={d.type} className={`cl-tile ${placing?.type === d.type ? 'is-on' : ''}`} title={`${d.label}: ${d.help}`} disabled={readOnly}
                          draggable={!readOnly} onDragStart={e => e.dataTransfer.setData('text/x-eklav-part', d.type)}
                          onClick={() => { setPlacing(placing?.type === d.type ? null : { type: d.type, rot: 0 }); setDrawing(null) }}>
                          <PartIcon def={d} />
                          <span>{d.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </aside>

        {/* ── canvas ── */}
        <section className="cl-canvas-wrap">
          <div className="cl-tools">
            {([['select', MousePointer2, 'Select & move (V)'], ['wire', Spline, 'Draw wire (W)'], ['text', Type, 'Text label'], ['delete', Trash2, 'Delete tool']] as const).map(([k, Ic, t]) => (
              <button key={k} className={`cl-tool ${tool === k && !placing ? 'is-on' : ''}`} title={t} disabled={readOnly && k !== 'select'} onClick={() => { setTool(k); setPlacing(null); setDrawing(null) }}><Ic size={16} />{k === 'wire' && <span>Wire</span>}</button>
            ))}
            <span className="cl-sep" />
            <button className="cl-tool" title="Rotate (R)" disabled={!selPart || readOnly} onClick={() => transformSel(p => ({ ...p, rot: (p.rot + 90) % 360 }))}><RotateCw size={16} /></button>
            <button className="cl-tool" title="Mirror (F)" disabled={!selPart || readOnly} onClick={() => transformSel(p => ({ ...p, flip: !p.flip }))}><FlipHorizontal2 size={16} /></button>
            <button className="cl-tool" title="Duplicate (Ctrl+D)" disabled={!selPart || readOnly} onClick={duplicateSel}><Copy size={15} /></button>
            <span className="cl-sep" />
            <button className="cl-tool" title="Undo (Ctrl+Z)" disabled={!past.current.length || readOnly} onClick={undo}><Undo2 size={16} /></button>
            <button className="cl-tool" title="Redo (Ctrl+Y)" disabled={!future.current.length || readOnly} onClick={redo}><Redo2 size={16} /></button>
            <span className="cl-grow" />
            <button className="cl-tool" title="Zoom out" onClick={() => zoom(1 / 1.2)}><ZoomOut size={16} /></button>
            <span className="cl-zoom">{Math.round(view.k * 100)}%</span>
            <button className="cl-tool" title="Zoom in" onClick={() => zoom(1.2)}><ZoomIn size={16} /></button>
            <button className="cl-tool" title="Fit circuit" onClick={fit}><Scan size={16} /></button>
          </div>
          <div className="cl-canvas"
            onDragOver={e => { if (!readOnly) e.preventDefault() }}
            onDrop={e => { const t = e.dataTransfer.getData('text/x-eklav-part'); if (t && !readOnly) { e.preventDefault(); const [x, y] = toLocal(e); addPart(t, x, y) } }}>
            <svg ref={svgRef} className={`cl-svg tool-${placing ? 'place' : drawing ? 'wire' : tool}`}
              viewBox={`${view.x} ${view.y} ${W / view.k} ${H / view.k}`}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={() => { onUp(); setHover(null) }}
              onDoubleClick={() => { if (drawing) finishWire(drawing.pts) }}
              onContextMenu={e => e.preventDefault()} onWheel={onWheel}>
              <defs>
                <pattern id={`cl-grid-${kit}`} x={gx0} y={gy0} width={GRID} height={GRID} patternUnits="userSpaceOnUse"><circle cx={0} cy={0} r={1} className="cl-dot" /></pattern>
              </defs>
              <rect x={view.x} y={view.y} width={W / view.k} height={H / view.k} fill={`url(#cl-grid-${kit})`} />
              {doc.wires.map(w => (
                <polyline key={w.id} points={w.pts.map(p => p.join(',')).join(' ')} className={`cl-wire ${sel?.kind === 'wire' && sel.id === w.id ? 'is-sel' : ''} ${wireClass(w)}`} style={wireStyle(w)} />
              ))}
              {nets.junctions.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={3.2} className="cl-junction" />)}
              {doc.parts.map(p => {
                const def = partDef(p.type)
                const isSel = sel?.kind === 'part' && sel.id === p.id
                return (
                  <g key={p.id} className={`cl-part ${isSel ? 'is-sel' : ''} ${damage[p.id] ? 'is-burnt' : ''} ${def.toggle ? 'is-toggle' : ''}`}>
                    {isSel && (() => { const [x0, y0, x1, y1] = worldBox(p); return <rect x={x0 - 5} y={y0 - 5} width={x1 - x0 + 10} height={y1 - y0 + 10} rx={6} className="cl-selbox" /> })()}
                    <g transform={`translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${p.flip ? -1 : 1} 1)`} className="cp">{def.draw(p, liveOf(p))}</g>
                    {label(p)}
                    {s instanceof LogicSim && (p.type === 'lled' || p.type === 'lprobe') && s.laneValue(p.id) === 2 && <text x={p.x} y={p.y - 16} textAnchor="middle" className="cl-xmark">X</text>}
                    {pinsOf(p.type).map((o, i) => { const [px, py] = toWorld(p, o.x, o.y); return <circle key={i} cx={px} cy={py} r={2.6} className="cl-pin" /> })}
                  </g>
                )
              })}
              {kit === 'analog' && doc.parts.map(p => <DamageMark key={p.id} box={worldBox(p)} heat={monitor.current?.heat(p.id) ?? 0} fault={damage[p.id]} glass={p.type === 'lamp'} />)}
              {flow && <g className="cl-flow-layer" aria-hidden>{flow.els}</g>}
              {(doc.notes || []).map(n => <text key={n.id} x={n.x} y={n.y} className={`cl-note ${sel?.kind === 'note' && sel.id === n.id ? 'is-sel' : ''}`}>{n.text}</text>)}
              {drawPreview && <polyline points={drawPreview.map(p => p.join(',')).join(' ')} className="cl-wire is-draft" />}
              {placing && (
                <g opacity={0.6} transform={`translate(${cursor[0]} ${cursor[1]}) rotate(${placing.rot})`} className="cp">{partDef(placing.type).draw({ id: 'ghost', type: placing.type, name: '', x: 0, y: 0, rot: 0, props: { ...partDef(placing.type).defaults } })}</g>
              )}
              {(tool === 'wire' || drawing) && <circle cx={cursor[0]} cy={cursor[1]} r={4} className="cl-cursor" />}
            </svg>
            {!doc.parts.length && !placing && (
              <div className="cl-hint">
                <Activity size={26} />
                <b>Start building your circuit</b>
                <span>Drag components from the left (or click one, then click here). Draw wires from pin to pin. Press <kbd>R</kbd> to rotate, <kbd>Del</kbd> to delete, scroll to zoom.</span>
              </div>
            )}
            {kit === 'analog' && s instanceof AnalogSim && !s.error && (
              <div className="cl-flowbar" onPointerDown={e => e.stopPropagation()}>
                <button className={`cl-flow-t ${flowOn ? 'is-on' : ''}`} onClick={() => setFlowOn(o => !o)} title="Show how the current moves through the circuit">
                  <Zap size={13} /> Current flow <i>{flowOn ? 'ON' : 'OFF'}</i>
                </button>
                {flowOn && (
                  <>
                    <div className="cl-flow-seg" role="group" aria-label="View">
                      <button className={flowView === 'dots' ? 'is-on' : ''} onClick={() => setFlowView('dots')} title="Dots flow along every wire and branch at once">Moving dots</button>
                      <button className={flowView === 'trace' ? 'is-on' : ''} onClick={() => { setFlowView('trace'); traceRestart() }} title="Follow one pulse from the start of the circuit, through each part, to the end">Trace path</button>
                    </div>
                    <label className="cl-flow-speed" title="Slow motion: slows the circuit, its voltages and the current together">Speed
                      <select value={flowSpeed} onChange={e => setFlowSpeed(Number(e.target.value))}>
                        {[0.1, 0.25, 0.5, 1, 2, 4].map(v => <option key={v} value={v}>{v}×</option>)}
                      </select>
                    </label>
                    <div className="cl-flow-seg" role="group" aria-label="Flow direction">
                      <button className={flowMode === 'conv' ? 'is-on' : ''} onClick={() => setFlowMode('conv')} title="Conventional current: from + through the circuit to −">Conventional</button>
                      <button className={flowMode === 'elec' ? 'is-on' : ''} onClick={() => setFlowMode('elec')} title="Electron flow: from − through the circuit to +">Electron</button>
                    </div>
                    <span className="cl-flow-hint">
                      <b className={flowMode} />{flowMode === 'conv' ? '+ → −' : '− → +'} · {flowView === 'trace' ? 'lower the speed for slow motion' : !running ? 'stopped' : s.period ? `slow motion: one cycle in ${+(CYCLE / flowSpeed).toFixed(1)} s` : 'faster dots = more current'}{flow && flow.peak > 0 ? <> · max <em>{fmtEng(flow.peak, 'A', 3)}</em></> : <> · no current flowing</>}
                    </span>
                  </>
                )}
              </div>
            )}
            {flow?.trace && flowView === 'trace' && (() => {
              const t = flow.trace, d = flow.d
              const active = t.steps.find(st => (st.kind === 'start' ? d < 2 : st.kind === 'end' ? d >= t.len - 0.5 : d >= st.d0 && d <= st.d1))
              const nameOf = (id: string) => doc.parts.find(p => p.id === id)
              return (
                <div className="cl-trace" onPointerDown={e => e.stopPropagation()}>
                  <div className="cl-trace-h">
                    <b><Zap size={13} /> Current path{flowMode === 'elec' ? ' (electrons)' : ''}</b>
                    <span>{t.closed ? 'Follows the branch carrying the most current at each junction' : 'The path does not close back to the source'}</span>
                    <div className="cl-trace-ctl">
                      <button onClick={traceRestart} title="Start again"><RotateCcw size={13} /></button>
                      <button onClick={() => setTracePlay(p => !p)} title={tracePlay ? 'Pause' : 'Play'}>{tracePlay ? <Pause size={13} /> : <Play size={13} />}</button>
                      <button onClick={traceNext} title="Jump to the next part"><SkipForward size={13} /></button>
                    </div>
                  </div>
                  <ol className="cl-trace-steps">
                    {t.steps.map((st, k) => {
                      const p = nameOf(st.part)
                      const state = st === active ? 'is-now' : st.d1 < d ? 'is-done' : ''
                      const pinSign = st.kind === 'start' ? (flowMode === 'conv' ? '+' : '−') : st.kind === 'end' ? (flowMode === 'conv' ? '−' : '+') : ''
                      const val = p ? partDef(p.type).value?.(p.props) : ''
                      return (
                        <li key={k} className={`${state} k-${st.kind}`}>
                          {k > 0 && <ArrowRight size={12} className="cl-trace-arr" />}
                          <span className="cl-trace-chip">
                            <small>{st.kind === 'start' ? 'Start' : st.kind === 'end' ? 'End' : st.kind === 'ground' ? 'Via ground' : 'Passes'}</small>
                            <b>{p?.name || '?'}{pinSign && ` (${pinSign})`}</b>
                            <em>{st.kind === 'pass' && val ? `${val} · ` : ''}{fmtEng(Math.abs(st.i), 'A', 3)}</em>
                          </span>
                        </li>
                      )
                    })}
                  </ol>
                </div>
              )
            })()}
            {(placing || drawing) && <div className="cl-mode">{placing ? <>Placing <b>{partDef(placing.type).label}</b> · click to place · <kbd>R</kbd> rotate · hold <kbd>Shift</kbd> to place several · <kbd>Esc</kbd> cancel</> : <>Drawing a wire · click to bend · click a pin or wire to finish · double-click to end · <kbd>Esc</kbd> cancel</>}</div>}

            {/* ── inspector ── */}
            {selPart && (
              <div className="cl-insp" onPointerDown={e => e.stopPropagation()}>
                <div className="cl-insp-h">
                  <b>{selPart.name}</b><span>{partDef(selPart.type).label}</span>
                  <button className="cl-x" onClick={() => setSel(null)} aria-label="Close"><X size={14} /></button>
                </div>
                <p className="cl-insp-help">{partDef(selPart.type).help}</p>
                {partDef(selPart.type).props.map(pd => {
                  const v = selPart.props[pd.key]
                  const dis = readOnly
                  return (
                    <label key={pd.key} className="cl-field">
                      <span>{pd.label}{pd.kind === 'range' ? `: ${v}${pd.unit ? ` ${pd.unit}` : ''}` : ''}</span>
                      {pd.kind === 'select' ? (
                        <select value={String(v)} disabled={dis} onChange={e => setProp(selPart.id, pd.key, e.target.value)}>{pd.options!.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
                      ) : pd.kind === 'bool' ? (
                        <button className={`cl-switch ${v ? 'is-on' : ''}`} disabled={dis} onClick={() => setProp(selPart.id, pd.key, !v)}><i />{v ? 'ON' : 'OFF'}</button>
                      ) : pd.kind === 'range' ? (
                        <input type="range" min={pd.min} max={pd.max} step={pd.step} value={Number(v)} disabled={dis} onChange={e => setProp(selPart.id, pd.key, Number(e.target.value))} />
                      ) : (
                        <EngInput value={String(v ?? '')} unit={pd.unit} text={pd.kind === 'text'} disabled={dis} onCommit={val => setProp(selPart.id, pd.key, val)} />
                      )}
                      {pd.hint && <small>{pd.hint}</small>}
                    </label>
                  )
                })}
                {s instanceof AnalogSim && (() => {
                  const inf = s.info(selPart)
                  return inf && !['ground', 'probe'].includes(selPart.type) ? (
                    <div className="cl-read">
                      {inf.extra ? <span>{inf.extra}</span> : <>
                        <span>V <b>{fmtEng(inf.v ?? 0, 'V')}</b></span>
                        {inf.i != null && <span>I <b>{fmtEng(inf.i, 'A')}</b></span>}
                        {inf.p != null && <span>P <b>{fmtEng(Math.abs(inf.p), 'W')}</b></span>}
                      </>}
                    </div>
                  ) : null
                })()}
                {!readOnly && (
                  <div className="cl-insp-foot">
                    <button className="cl-btn cl-btn-sm" onClick={() => transformSel(p => ({ ...p, rot: (p.rot + 90) % 360 }))}><RotateCw size={13} /> Rotate</button>
                    <button className="cl-btn cl-btn-sm cl-btn-danger" onClick={removeSel}><Trash2 size={13} /> Delete</button>
                  </div>
                )}
              </div>
            )}
            {selNote && !readOnly && (
              <div className="cl-insp" onPointerDown={e => e.stopPropagation()}>
                <div className="cl-insp-h"><b>Text label</b><button className="cl-x" onClick={() => setSel(null)} aria-label="Close"><X size={14} /></button></div>
                <label className="cl-field"><span>Text</span>
                  <EngInput text value={selNote.text} onCommit={val => commit({ ...doc, notes: (doc.notes || []).map(n => (n.id === selNote.id ? { ...n, text: String(val).slice(0, 80) || 'Label' } : n)) })} />
                </label>
                <div className="cl-insp-foot"><button className="cl-btn cl-btn-sm cl-btn-danger" onClick={removeSel}><Trash2 size={13} /> Delete</button></div>
              </div>
            )}
            {hover && <div className="cl-tip" style={{ left: hover.x + 14, top: hover.y + 14 }}>{hover.text}</div>}
          </div>
          <FaultPanel faults={faults} onRepair={repair} />
        </section>

        {/* ── results ── */}
        <aside className="cl-res">
          <div className="cl-res-h">
            <b>Simulation Result</b>
            {kit === 'analog' && (
              <select className="cl-tb" value={String(timebase)} onChange={e => setTimebase(e.target.value === 'auto' ? 'auto' : Number(e.target.value))} title="Time per division">
                <option value="auto">Auto{tbWin ? ` (${fmtEng(tbWin / 10, 's')}/div)` : ''}</option>
                {TIMEBASES.map(t => <option key={t} value={t}>{fmtEng(t, 's')}/div</option>)}
              </select>
            )}
          </div>
          <div className="cl-tabs">
            {(kit === 'analog' ? [['scope', 'Oscilloscope'], ['wave', 'Waveform'], ['meas', 'Measurements'], ['bode', 'Bode']] : [['timing', 'Timing'], ['truth', 'Truth Table']]).map(([k, l]) => (
              <button key={k} className={tab === k ? 'is-on' : ''} onClick={() => { setTab(k); if (k === 'truth') setTick(x => x + 1) }}>{l}</button>
            ))}
          </div>
          <div className="cl-res-body">
            {(simMsg.error || warnings.length > 0) && (
              <div className={`cl-msg ${simMsg.error ? 'is-err' : ''}`}><AlertTriangle size={14} /><div>{simMsg.error || warnings.map((w, i) => <div key={i}>{w}</div>)}</div></div>
            )}
            {tab === 'scope' && scope && <Scope data={scope.data} window={scope.win} empty={<><Play size={18} /> {s instanceof AnalogSim && !s.probes.length ? 'Add a Scope Probe to a wire to see its voltage here.' : 'Press Run to start the simulation.'}</>} />}
            {tab === 'wave' && <Lanes data={historyData()} />}
            {tab === 'meas' && <Measurements data={historyData()} meters={meterRows()} />}
            {tab === 'bode' && (
              <div>
                <div className="cl-bode-bar"><span>Frequency response from the function generator to each probe.</span><button className="cl-btn cl-btn-sm" onClick={runBode}><Activity size={13} /> {bode ? 'Recalculate' : 'Run AC sweep'}</button></div>
                {bode && <BodePlot data={bode} />}
              </div>
            )}
            {tab === 'timing' && <Timing data={tbuf.current} span={timingSpan} />}
            {tab === 'truth' && <TruthTable data={s instanceof LogicSim ? s.truthTable() : new LogicSim(doc).truthTable()} />}
            {kit === 'analog' && tab === 'scope' && (
              <label className="cl-start"><span>Start from</span>
                <select value={startMode} onChange={e => setStartMode(e.target.value as 'op' | 'zero')} disabled={running}>
                  <option value="op">DC operating point (steady)</option>
                  <option value="zero">Power-on (capacitors empty)</option>
                </select>
              </label>
            )}
          </div>
          <div className="cl-run">
            <button className="cl-btn cl-btn-run" onClick={start} disabled={running}><Play size={15} fill="currentColor" /> {s && !running ? 'Restart' : 'Run'}</button>
            {running ? <button className="cl-btn" onClick={stop}><Square size={13} fill="currentColor" /> Stop</button>
              : <button className="cl-btn" onClick={() => { if (simRef.current && !simRef.current.error) { lastWall.current = performance.now(); setRunning(true) } }} disabled={!s || !!s.error}><Play size={13} /> Resume</button>}
            <button className="cl-btn" onClick={reset}><RotateCcw size={14} /> Reset</button>
          </div>
        </aside>
      </div>
    </div>
  )
})
CircuitLab.displayName = 'CircuitLab'
export default CircuitLab

/** Text box for values like "4.7k" — applies on Enter / blur, flags values it can't read. */
const EngInput = ({ value, unit, text, disabled, onCommit }: { value: string; unit?: string; text?: boolean; disabled?: boolean; onCommit: (v: string) => void }) => {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  const bad = !text && v.trim() !== '' && !isFinite(parseEng(v))
  const apply = () => { if (!bad && v !== value) onCommit(text ? v : v.trim()) }
  return (
    <div className={`cl-eng ${bad ? 'is-bad' : ''}`}>
      <input value={v} disabled={disabled} onChange={e => setV(e.target.value)} onBlur={apply} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
      {unit && <em>{unit}</em>}
    </div>
  )
}
