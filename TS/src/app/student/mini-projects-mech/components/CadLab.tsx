/* CAD Design Lab — parametric part modelling, sketch → extrude / revolve, component library,
   assembly mates, orthographic drawings, mass properties and a lab report. */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Box, ChevronDown, ChevronRight, Circle as CircleIcon, Cog, Copy, Download, Eye, EyeOff, FlipHorizontal2, Grid3x3,
  Home, Maximize2, Minus, MousePointer2, RotateCw, Ruler, Square, Trash2, ZoomIn, ZoomOut, Undo2, Pencil, Printer,
  BookOpen, CheckCircle2, Lightbulb, Target } from 'lucide-react'
import {
  type Kind, type Mesh, type Part, type Shape, type Sketch, type V2, type V3,
  DEFAULTS, FINISHES, KIND_LABEL, MATERIALS, PARAMS, buildPart, partLook, bounds, centroid, gearGeometry, material, mulM, rotMatrix,
  shapeToPoly, signedVolume, sketchProfile, toSTL, transform, area2,
} from './cad/geom'
import { type Camera, type Pick, draw, fit, pick } from './cad/render'
import type { MechExperiment } from './experiments'
import { CAD_STEPS, type StepTarget } from './cad/steps'
import { mxAlert, mxConfirm } from './MxDialog'

export interface CadDoc { parts: Part[] }
export interface CadHandle { snapshot(): { data: string; results: string; done: number; total: number } }
interface Props { exp: MechExperiment; initial?: CadDoc | null; studentName?: string; onDirty?: () => void; onGuide?: () => void }

type Tab = 'design' | 'assembly' | 'drawing' | 'analysis' | 'report'
type SkTool = 'select' | 'line' | 'rect' | 'circle'

let uid = 0
const newId = () => `p${Date.now().toString(36)}${(uid++).toString(36)}`
const r1 = (n: number) => Math.round(n * 10) / 10
const fmt = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '—')

/* ─────────── starters & reference models ─────────── */
const part = (kind: Kind, name: string, params: Record<string, number> = {}, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], extra: Partial<Part> = {}): Part =>
  ({ id: newId(), kind, name, material: MATERIALS[0].name, params: { ...DEFAULTS[kind], ...params }, pos, rot, ...extra })
const supportSketch = (holeR: number): Sketch => ({ shapes: [{ t: 'rect', x: -35, y: 0, w: 70, h: 96 }, { t: 'circle', cx: 0, cy: 72, r: holeR }] })
function bevelFrame(withSolution: boolean): Part[] {
  const H = 12 + 72, axis: V3 = [0, 90, 0]
  const ps = [
    part('plate', 'Base plate', { L: 240, W: 130, T: 12 }, [0, 0, 0], [0, 0, 0], { material: 'Cast iron (FG 260)', finish: 'grey' }),
    part('extrude', 'Support (left)', { depth: 14 }, [-95, 0, 12], [90, 0, 90], { sketch: supportSketch(23.5), material: 'Cast iron (FG 260)', finish: 'blue' }),
    part('extrude', 'Support (right)', { depth: 14 }, [25, 0, 12], [90, 0, 90], { sketch: supportSketch(23.5), material: 'Cast iron (FG 260)', finish: 'blue' }),
    part('shaft', 'Shaft', { d: 20, L: 230 }, [-120, 0, H], axis, { material: 'Steel (AISI 1045)' }),
  ]
  if (withSolution) {
    // gear on the horizontal shaft (axis +X) and a mating pinion on a vertical shaft; for a
    // 1 : 1 pair with 45° cones both pitch cones meet at one apex, rp beyond each gear's face
    const gear = { m: 2, z: 24, b: 14, cone: 45, bore: 20 }
    const rp = (gear.m * gear.z) / 2, h = gear.b * Math.cos(Math.PI / 4)
    const gx = 80, apex: V3 = [gx + rp, 0, H]
    ps.push(
      part('bearing', 'Bearing 6204 (left)', { d: 20, D: 47, B: 14 }, [-95, 0, H], axis, { material: 'Alloy steel (EN24)' }),
      part('bearing', 'Bearing 6204 (right)', { d: 20, D: 47, B: 14 }, [25, 0, H], axis, { material: 'Alloy steel (EN24)' }),
      part('bevel', 'Bevel_Gear', gear, [gx, 0, H], axis, { material: 'Alloy steel (EN24)' }),
      part('bevel', 'Bevel_Pinion (mating)', gear, [apex[0], 0, H + rp], [180, 0, 180 / gear.z], { material: 'Brass (CuZn37)' }),
      part('shaft', 'Pinion shaft', { d: 20, L: 80 }, [apex[0], 0, H + rp - h], [0, 0, 0], { material: 'Steel (AISI 1045)' }),
    )
  }
  return ps
}
export function starter(expId: string, solution = false): Part[] {
  switch (expId) {
    case 'cad-bevel': return bevelFrame(solution)
    case 'cad-spur': return solution ? [part('gear', 'Spur_Gear', { m: 2, z: 24, b: 20, bore: 20 })] : []
    case 'cad-bracket': return solution ? [part('extrude', 'Bracket', { depth: 10 }, [0, 0, 0], [0, 0, 0], {
      sketch: { shapes: [{ t: 'poly', pts: [[0, 0], [100, 0], [100, 12], [12, 12], [12, 70], [0, 70]] }, { t: 'circle', cx: 30, cy: 6, r: 3.5 }, { t: 'circle', cx: 75, cy: 6, r: 3.5 }] },
      material: 'Aluminium (6061-T6)',
    })] : []
    case 'cad-shaft': return solution ? [part('revolve', 'Stepped_Shaft', { angle: 360 }, [0, 0, 0], [0, 0, 0], {
      sketch: { shapes: [{ t: 'poly', pts: [[0, 0], [10, 0], [10, 40], [15, 40], [15, 110], [12.5, 110], [12.5, 150], [0, 150]] }] },
    })] : []
    case 'cad-fasteners': {
      // two 10 mm plates with Ø11 clearance holes, clamped between the bolt head (6.5 mm) and the washer
      const plate = (name: string, z: number, finish: string) => part('extrude', name, { depth: 10 }, [0, 0, z], [0, 0, 0], {
        sketch: { shapes: [{ t: 'rect', x: -35, y: -22, w: 70, h: 44 }, { t: 'circle', cx: 0, cy: 0, r: 5.5 }] }, material: 'Steel (AISI 1045)', finish,
      })
      const plates = [plate('Plate 1 (lower)', 6.5, 'grey'), plate('Plate 2 (upper)', 16.5, 'blue')]
      return solution ? [
        ...plates,
        part('bolt', 'Hex bolt M10', { d: 10, L: 40 }, [0, 0, 0], [0, 0, 0], { material: 'Alloy steel (EN24)' }),
        part('washer', 'Washer M10', { d: 10.5, D: 20, t: 2 }, [0, 0, 26.5], [0, 0, 0], { material: 'Stainless steel (SS 304)' }),
        part('nut', 'Hex nut M10', { d: 10 }, [0, 0, 28.5], [0, 0, 0], { finish: 'black' }),
      ] : plates
    }
    default: return []
  }
}

/* ─────────── checks per experiment ─────────── */
const axisOf = (p: Part): V3 => mulM(rotMatrix(p.rot[0], p.rot[1], p.rot[2]), [0, 0, 1])
function coaxial(a: Part, b: Part) {
  const u = axisOf(a), v = axisOf(b)
  if (Math.abs(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) < 0.999) return false
  const d: V3 = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]]
  const t = d[0] * u[0] + d[1] * u[1] + d[2] * u[2]
  return Math.hypot(d[0] - t * u[0], d[1] - t * u[1], d[2] - t * u[2]) < 0.6
}
export function cadChecks(expId: string, parts: Part[]): { label: string; ok: boolean }[] {
  const of = (k: Kind) => parts.filter(p => p.kind === k)
  const P = (p: Part, k: string) => p.params[k] ?? DEFAULTS[p.kind][k]
  switch (expId) {
    case 'cad-spur': {
      const g = of('gear').find(x => P(x, 'm') === 2 && Math.round(P(x, 'z')) === 24) || of('gear')[0]
      return [
        { label: 'A spur gear is modelled', ok: !!g },
        { label: 'Module = 2 mm and 24 teeth', ok: !!g && P(g, 'm') === 2 && Math.round(P(g, 'z')) === 24 },
        { label: 'Face width = 20 mm', ok: !!g && P(g, 'b') === 20 },
        { label: 'Bore = 20 mm', ok: !!g && P(g, 'bore') === 20 },
      ]
    }
    case 'cad-bracket': {
      const e = of('extrude').find(x => x.sketch && (sketchProfile(x.sketch)?.holes.length || 0) >= 2) || of('extrude')[0]
      const holes = e?.sketch ? sketchProfile(e.sketch)?.holes.length || 0 : 0
      return [
        { label: 'A part is made with Sketch → Extrude', ok: !!e },
        { label: 'The profile has at least two holes', ok: holes >= 2 },
        { label: 'Extrude depth is at least 5 mm', ok: !!e && P(e, 'depth') >= 5 },
      ]
    }
    case 'cad-shaft': {
      const r = of('revolve')[0]
      const radii = new Set((r?.sketch ? sketchProfile(r.sketch)?.outer || [] : []).map(p => r1(p[0])).filter(x => x > 0.5))
      return [
        { label: 'A part is made with Sketch → Revolve', ok: !!r },
        { label: 'The profile has at least two different diameters', ok: radii.size >= 2 },
        { label: 'Revolved a full 360°', ok: !!r && P(r, 'angle') >= 360 },
      ]
    }
    case 'cad-bevel': {
      const sh = of('shaft')[0], bg = of('bevel')[0], br = of('bearing')
      return [
        { label: 'Bevel gear is modelled', ok: !!bg },
        { label: 'Shaft is present', ok: !!sh },
        { label: 'Two ball bearings are added', ok: br.length >= 2 },
        { label: 'Gear bore matches the shaft diameter', ok: !!bg && !!sh && P(bg, 'bore') === P(sh, 'd') },
        { label: 'Bearing bores match the shaft diameter', ok: br.length >= 2 && !!sh && br.every(b => P(b, 'd') === P(sh, 'd')) },
        { label: 'Gear and bearings are on the shaft axis', ok: !!sh && !!bg && br.length >= 2 && coaxial(sh, bg) && br.every(b => coaxial(sh, b)) },
      ]
    }
    case 'cad-fasteners': {
      const b = of('bolt')[0], n = of('nut')[0], w = of('washer')[0]
      return [
        { label: 'Hex bolt, washer and nut are modelled', ok: !!b && !!n && !!w },
        { label: 'Nut size matches the bolt', ok: !!b && !!n && P(n, 'd') === P(b, 'd') },
        { label: 'Washer fits the bolt (clearance ≤ 1.5 mm)', ok: !!b && !!w && P(w, 'd') > P(b, 'd') && P(w, 'd') <= P(b, 'd') + 1.5 },
        { label: 'Washer and nut are on the bolt axis', ok: !!b && !!n && !!w && coaxial(b, n) && coaxial(b, w) },
      ]
    }
    default: return []
  }
}

/* ─────────── meshes ─────────── */
const localCache = new Map<string, Mesh | null>()
function localMesh(p: Part) {
  const key = JSON.stringify([p.kind, p.params, p.sketch])
  if (!localCache.has(key)) { if (localCache.size > 300) localCache.clear(); localCache.set(key, buildPart(p)) }
  return localCache.get(key) || null
}
interface Solid { p: Part; mesh: Mesh; vol: number; mass: number; com: V3 }
function solids(parts: Part[]): Solid[] {
  const out: Solid[] = []
  for (const p of parts) {
    const lm = localMesh(p); if (!lm) continue
    const mesh = transform(lm, p.rot, p.pos)
    const vol = Math.abs(signedVolume(lm))
    out.push({ p, mesh, vol, mass: (vol * material(p.material).density) / 1e9, com: centroid(mesh) })
  }
  return out
}

/* ─────────── small UI bits ─────────── */
const Num = ({ value, onChange, step = 1, min, max, unit }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string }) => {
  const [txt, setTxt] = useState(String(value))
  useEffect(() => setTxt(String(value)), [value])
  const commit = () => { const v = parseFloat(txt); if (Number.isFinite(v)) onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v))); else setTxt(String(value)) }
  return (
    <span className="mx-num">
      <input value={txt} onChange={e => setTxt(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') commit() }} inputMode="decimal" step={step} />
      {unit && <em>{unit}</em>}
    </span>
  )
}
const Group = ({ title, children, open: o = true }: { title: string; children: ReactNode; open?: boolean }) => {
  const [open, setOpen] = useState(o)
  return (
    <div className="mx-grp">
      <button className="mx-grp-h" onClick={() => setOpen(!open)}>{open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}{title}</button>
      {open && <div className="mx-grp-b">{children}</div>}
    </div>
  )
}
const LibIcon = ({ kind }: { kind: Kind }) => {
  const s = { width: 30, height: 30 }
  switch (kind) {
    case 'gear': return <svg viewBox="0 0 32 32" {...s}><path d="M16 3l2 3.4 3.8-1 .6 3.9 3.9.6-1 3.8L28.7 16l-3.4 2 1 3.8-3.9.6-.6 3.9-3.8-1L16 28.7l-2-3.4-3.8 1-.6-3.9-3.9-.6 1-3.8L3.3 16l3.4-2-1-3.8 3.9-.6.6-3.9 3.8 1z" fill="#94a3b8" stroke="#475569" strokeWidth="1" /><circle cx="16" cy="16" r="4" fill="#fff" stroke="#475569" /></svg>
    case 'bevel': return <svg viewBox="0 0 32 32" {...s}><path d="M5 22l5-14h12l5 14z" fill="#94a3b8" stroke="#475569" /><path d="M9 11h14M7.5 15h17M6.3 19h19.4" stroke="#475569" strokeWidth=".8" /></svg>
    case 'shaft': return <svg viewBox="0 0 32 32" {...s}><rect x="3" y="13" width="26" height="6" rx="2" fill="#94a3b8" stroke="#475569" transform="rotate(-30 16 16)" /></svg>
    case 'bearing': return <svg viewBox="0 0 32 32" {...s}><circle cx="16" cy="16" r="12" fill="#94a3b8" stroke="#475569" /><circle cx="16" cy="16" r="8.5" fill="#e2e8f0" stroke="#475569" />{Array.from({ length: 8 }, (_, i) => <circle key={i} cx={16 + 10.2 * Math.cos(i * 0.785)} cy={16 + 10.2 * Math.sin(i * 0.785)} r="1.4" fill="#475569" />)}<circle cx="16" cy="16" r="5" fill="#fff" stroke="#475569" /></svg>
    case 'pulley': return <svg viewBox="0 0 32 32" {...s}><circle cx="16" cy="16" r="12" fill="#94a3b8" stroke="#475569" /><circle cx="16" cy="16" r="9" fill="none" stroke="#475569" strokeDasharray="2 1.5" /><circle cx="16" cy="16" r="3.5" fill="#fff" stroke="#475569" /></svg>
    case 'bolt': return <svg viewBox="0 0 32 32" {...s}><path d="M6 4h9v6H6z" fill="#94a3b8" stroke="#475569" transform="rotate(-35 16 16)" /><rect x="8.5" y="10" width="4" height="18" fill="#94a3b8" stroke="#475569" transform="rotate(-35 16 16)" /></svg>
    case 'nut': return <svg viewBox="0 0 32 32" {...s}><path d="M16 4l10.4 6v12L16 28 5.6 22V10z" fill="#94a3b8" stroke="#475569" /><circle cx="16" cy="16" r="5" fill="#fff" stroke="#475569" /></svg>
    case 'washer': return <svg viewBox="0 0 32 32" {...s}><ellipse cx="16" cy="16" rx="12" ry="7" fill="#94a3b8" stroke="#475569" /><ellipse cx="16" cy="15" rx="5" ry="2.6" fill="#fff" stroke="#475569" /></svg>
    case 'key': return <svg viewBox="0 0 32 32" {...s}><rect x="5" y="12" width="22" height="8" rx="3" fill="#94a3b8" stroke="#475569" transform="rotate(-20 16 16)" /></svg>
    case 'plate': return <svg viewBox="0 0 32 32" {...s}><path d="M4 19l12-6 12 6-12 6z" fill="#94a3b8" stroke="#475569" /><path d="M4 19v3l12 6 12-6v-3" fill="#64748b" stroke="#475569" /></svg>
    default: return <Box size={22} />
  }
}
const LIB: Kind[] = ['gear', 'bevel', 'shaft', 'bearing', 'pulley', 'bolt', 'nut', 'washer', 'key', 'plate']
const LIB_LABEL: Partial<Record<Kind, string>> = { gear: 'Gear', bevel: 'Bevel', shaft: 'Shaft', bearing: 'Bearing', pulley: 'Pulley', bolt: 'Bolt', nut: 'Nut', washer: 'Washer', key: 'Key', plate: 'Plate' }

/* ─────────── views ─────────── */
const VIEWS: Record<string, { yaw: number; pitch: number; ortho?: boolean }> = {
  Iso: { yaw: -50, pitch: 28 }, Front: { yaw: -90, pitch: 0, ortho: true }, Top: { yaw: -90, pitch: 89.9, ortho: true }, Right: { yaw: 0, pitch: 0, ortho: true },
  Back: { yaw: 90, pitch: 0, ortho: true }, Left: { yaw: 180, pitch: 0, ortho: true }, Bottom: { yaw: -90, pitch: -89, ortho: true },
}

/* ═══════════════════════════ component ═══════════════════════════ */
const CadLab = forwardRef<CadHandle, Props>(({ exp, initial, studentName, onDirty, onGuide }, ref) => {
  const [parts, setPartsRaw] = useState<Part[]>(() => initial?.parts?.length ? initial.parts : starter(exp.id))
  const [history, setHistory] = useState<Part[][]>([])
  const [selId, setSelId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('design')
  const [grid, setGrid] = useState(true)
  const [sk, setSk] = useState<null | { tool: SkTool; shapes: Shape[]; editing?: string; op: 'extrude' | 'revolve'; value: number }>(null)
  const firstDirty = useRef(true)

  const setParts = useCallback((fn: (ps: Part[]) => Part[]) => {
    setPartsRaw(prev => { const next = fn(prev); if (next !== prev) setHistory(h => [...h.slice(-30), prev]); return next })
  }, [])
  useEffect(() => { if (firstDirty.current) { firstDirty.current = false; return } onDirty?.() }, [parts]) // eslint-disable-line react-hooks/exhaustive-deps
  const undo = () => setHistory(h => { if (!h.length) return h; setPartsRaw(h[h.length - 1]); return h.slice(0, -1) })

  const sol = useMemo(() => solids(parts), [parts])
  const visible = useMemo(() => sol.filter(s => !s.p.hidden), [sol])
  const sel = parts.find(p => p.id === selId) || null
  const selSolid = sol.find(s => s.p.id === selId)
  const totalMass = sol.reduce((n, s) => n + s.mass, 0)
  const checks = useMemo(() => cadChecks(exp.id, parts), [exp.id, parts])
  const done = checks.filter(c => c.ok).length
  const steps = CAD_STEPS[exp.id] || []
  const curStep = checks.findIndex(c => !c.ok)
  const glowSet = new Set<StepTarget>(curStep >= 0 ? steps[curStep]?.target || [] : [])
  const glow = (t: StepTarget) => (glowSet.has(t) ? ' glow' : '')

  /* ── viewport ── */
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const camRef = useRef<Camera>({ yaw: -50, pitch: 28, dist: 600, target: [0, 0, 30], zoom: 2 })
  const picksRef = useRef<Pick[]>([])
  const sizeRef = useRef({ w: 600, h: 420 })
  const fitted = useRef(false)

  const sceneBounds = useCallback(() => {
    const vs = visible.flatMap(s => s.mesh.v)
    return vs.length ? bounds(vs) : { lo: [-60, -60, 0] as V3, hi: [60, 60, 60] as V3 }
  }, [visible])

  const redraw = useCallback(() => {
    const c = canvasRef.current; if (!c) return
    const ctx = c.getContext('2d'); if (!ctx) return
    const { w, h } = sizeRef.current, dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const b = sceneBounds()
    const gridSize = Math.max(120, Math.max(b.hi[0] - b.lo[0], b.hi[1] - b.lo[1]) * 0.9)
    picksRef.current = draw(ctx, w, h, visible.map(s => ({ id: s.p.id, mesh: s.mesh, ...partLook(s.p), selected: s.p.id === selId, hover: s.p.id === hoverId && s.p.id !== selId })), camRef.current, { grid, triad: true, bg: 'dark', gridSize, shadows: true, viewCube: true })
  }, [visible, selId, hoverId, grid, sceneBounds])

  const fitView = useCallback(() => {
    const b = sceneBounds()
    camRef.current = fit(camRef.current, b.lo, b.hi, sizeRef.current.w, sizeRef.current.h)
    redraw()
  }, [sceneBounds, redraw])
  const setView = (k: string) => { const v = VIEWS[k]; camRef.current = { ...camRef.current, yaw: v.yaw, pitch: v.pitch, ortho: !!v.ortho }; fitView() }

  useEffect(() => {
    const el = wrapRef.current, c = canvasRef.current
    if (!el || !c) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
      sizeRef.current = { w: Math.max(200, r.width), h: Math.max(200, r.height) }
      c.width = sizeRef.current.w * dpr; c.height = sizeRef.current.h * dpr
      c.style.width = sizeRef.current.w + 'px'; c.style.height = sizeRef.current.h + 'px'
      if (!fitted.current) { fitted.current = true; const b = sceneBounds(); camRef.current = fit(camRef.current, b.lo, b.hi, sizeRef.current.w, sizeRef.current.h) }
      redraw()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [tab, sk]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { redraw() }, [redraw])

  const drag = useRef<null | { x: number; y: number; moved: boolean; pan: boolean }>(null)
  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, moved: false, pan: e.button === 2 || e.shiftKey || e.button === 1 }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) {
      const r = canvasRef.current!.getBoundingClientRect()
      const h = pick(picksRef.current, e.clientX - r.left, e.clientY - r.top)
      canvasRef.current!.style.cursor = h ? 'pointer' : ''
      const id = h && !h.startsWith('__view:') ? h : null
      if (id !== hoverId) setHoverId(id)
      return
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true
    d.x = e.clientX; d.y = e.clientY
    const cam = camRef.current
    if (d.pan) {
      const y = (cam.yaw * Math.PI) / 180, p = (cam.pitch * Math.PI) / 180
      const rgt: V3 = [-Math.sin(y), Math.cos(y), 0], up: V3 = [-Math.sin(p) * Math.cos(y), -Math.sin(p) * Math.sin(y), Math.cos(p)]
      const k = 1 / cam.zoom
      camRef.current = { ...cam, target: [cam.target[0] - (rgt[0] * dx - up[0] * dy) * k, cam.target[1] - (rgt[1] * dx - up[1] * dy) * k, cam.target[2] - (rgt[2] * dx - up[2] * dy) * k] }
    } else {
      camRef.current = { ...cam, yaw: cam.yaw - dx * 0.4, pitch: Math.max(-89, Math.min(89.9, cam.pitch + dy * 0.4)), ortho: false }
    }
    redraw()
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null
    if (d && !d.moved) {
      const r = canvasRef.current!.getBoundingClientRect()
      const hit = pick(picksRef.current, e.clientX - r.left, e.clientY - r.top)
      if (hit?.startsWith('__view:')) setView(hit.slice(7))
      else setSelId(hit)
    }
  }
  const onWheel = (e: React.WheelEvent) => { camRef.current = { ...camRef.current, zoom: camRef.current.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12) }; redraw() }
  const zoomBy = (k: number) => { camRef.current = { ...camRef.current, zoom: camRef.current.zoom * k }; redraw() }

  /* ── part operations ── */
  const update = (id: string, fn: (p: Part) => Part) => setParts(ps => ps.map(p => (p.id === id ? fn(p) : p)))
  const addPart = (kind: Kind) => {
    const b = sceneBounds()
    const x = parts.length ? r1(b.hi[0] + 40) : 0
    const p = part(kind, `${KIND_LABEL[kind]} ${parts.filter(q => q.kind === kind).length + 1}`, {}, [x, 0, 0])
    setParts(ps => [...ps, p]); setSelId(p.id)
    setTimeout(fitView, 0)
  }
  const duplicate = () => { if (!sel) return; const p = { ...sel, id: newId(), name: sel.name + ' copy', pos: [sel.pos[0] + 30, sel.pos[1], sel.pos[2]] as V3 }; setParts(ps => [...ps, p]); setSelId(p.id) }
  const mirror = () => { if (!sel) return; const p = { ...sel, id: newId(), name: sel.name + ' (mirror)', pos: [-sel.pos[0], sel.pos[1], sel.pos[2]] as V3, rot: [sel.rot[0], -sel.rot[1], -sel.rot[2]] as V3 }; setParts(ps => [...ps, p]); setSelId(p.id) }
  const remove = () => { if (!sel) return; setParts(ps => ps.filter(p => p.id !== sel.id)); setSelId(null) }
  const loadReference = async () => { if (parts.length && !(await mxConfirm({ title: 'Load the reference model?', message: 'Your current model will be replaced with the reference model for this experiment. You can undo this afterwards.', confirmText: 'Load reference' }))) return; setParts(() => starter(exp.id, true)); setSelId(null); setTimeout(fitView, 0) }
  const resetModel = async () => { if (!(await mxConfirm({ title: 'Start this experiment again?', message: 'The model will be cleared back to the experiment starting point.', confirmText: 'Reset model', tone: 'danger' }))) return; setParts(() => starter(exp.id)); setSelId(null); setTimeout(fitView, 0) }
  const exportSTL = () => {
    const stl = toSTL(exp.title, visible.map(s => s.mesh))
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([stl], { type: 'model/stl' })); a.download = `${exp.title.replace(/[^a-z0-9]+/gi, '_')}.stl`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  // assembly mates
  const alignTo = (targetId: string) => {
    const t = parts.find(p => p.id === targetId); if (!sel || !t) return
    const u = axisOf(t), d: V3 = [sel.pos[0] - t.pos[0], sel.pos[1] - t.pos[1], sel.pos[2] - t.pos[2]]
    const k = d[0] * u[0] + d[1] * u[1] + d[2] * u[2]
    update(sel.id, p => ({ ...p, rot: [...t.rot] as V3, pos: [r1(t.pos[0] + u[0] * k), r1(t.pos[1] + u[1] * k), r1(t.pos[2] + u[2] * k)] }))
  }
  const placeOn = (targetId: string) => {
    const t = sol.find(s => s.p.id === targetId), me = sol.find(s => s.p.id === selId); if (!t || !me || !sel) return
    const tb = bounds(t.mesh.v), mb = bounds(me.mesh.v)
    update(sel.id, p => ({ ...p, pos: [p.pos[0], p.pos[1], r1(p.pos[2] + tb.hi[2] - mb.lo[2])] }))
  }

  /* ── sketch ── */
  const startSketch = (tool: SkTool, op: 'extrude' | 'revolve' = 'extrude') => setSk(s => s ? { ...s, tool } : { tool, shapes: [], op, value: op === 'extrude' ? 20 : 360 })
  const editSketch = (p: Part) => setSk({ tool: 'select', shapes: p.sketch?.shapes || [], editing: p.id, op: p.kind === 'revolve' ? 'revolve' : 'extrude', value: p.kind === 'revolve' ? (p.params.angle ?? 360) : (p.params.depth ?? 20) })
  const finishSketch = () => {
    if (!sk) return
    const sketch = { shapes: sk.shapes }
    if (!sketchProfile(sketch)) { mxAlert({ title: 'No closed shape yet', message: 'Draw at least one closed shape — a rectangle, a circle or a closed line profile — before finishing the sketch.', tone: 'warn' }); return }
    if (sk.op === 'revolve' && sk.shapes.some(s => shapeToPoly(s).some(p => p[0] < -0.01))) { mxAlert({ title: 'Profile crosses the axis', message: 'For Revolve, keep the whole profile to the right of the Y axis (X ≥ 0). X is the radius of the revolved part.', tone: 'warn' }); return }
    if (sk.editing) update(sk.editing, p => ({ ...p, kind: sk.op, sketch, params: (sk.op === 'extrude' ? { depth: sk.value } : { angle: sk.value }) as Record<string, number> }))
    else {
      const p = part(sk.op, `${sk.op === 'extrude' ? 'Extrude' : 'Revolve'} ${parts.filter(q => q.kind === sk.op).length + 1}`, sk.op === 'extrude' ? { depth: sk.value } : { angle: sk.value }, [0, 0, 0], [0, 0, 0], { sketch })
      setParts(ps => [...ps, p]); setSelId(p.id)
    }
    setSk(null); setTimeout(fitView, 0)
  }

  /* ── handle for saving ── */
  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const lines = [`${exp.title}: ${done}/${checks.length} checks passed.`, `Parts: ${sol.length}, total mass ${totalMass.toFixed(3)} kg.`]
      sol.filter(s => s.p.kind === 'gear' || s.p.kind === 'bevel').forEach(s => {
        const g = gearGeometry(s.p.params.m, s.p.params.z)
        lines.push(`${s.p.name}: m=${s.p.params.m}, Z=${s.p.params.z}, d=${fmt(g.rp * 2)} mm, da=${fmt(g.ra * 2)} mm, df=${fmt(g.rf * 2)} mm, mass ${s.mass.toFixed(3)} kg`)
      })
      return { data: JSON.stringify({ parts } satisfies CadDoc), results: lines.join('\n'), done, total: checks.length }
    },
  }), [parts, sol, checks, done, totalMass, exp.title])

  /* ═══════ render ═══════ */
  const TABS: [Tab, string][] = [['design', 'Design'], ['assembly', 'Assembly'], ['drawing', 'Drawing'], ['analysis', 'Analysis'], ['report', 'Report']]
  return (
    <div className="mx-ws">
      <div className="mx-ws-top">
        <div className="mx-tabs">{TABS.map(([k, l]) => <button key={k} className={`mx-tab${tab === k ? ' on' : ''}${k === 'assembly' && tab !== 'assembly' ? glow('tab:assembly') : ''}`} onClick={() => { setTab(k); setSk(null) }}>{l}</button>)}</div>
        <div className="mx-acts">
          <button className="mx-btn ghost" onClick={undo} disabled={!history.length} title="Undo"><Undo2 size={14} /> Undo</button>
          <button className="mx-btn ghost" onClick={loadReference} title="Load the reference model for this experiment"><Eye size={14} /> Reference</button>
          <button className="mx-btn ghost" onClick={exportSTL} disabled={!visible.length} title="Export visible parts as an STL file"><Download size={14} /> Export STL</button>
          {onGuide && <button className="mx-btn guide" onClick={onGuide} title="Aim, procedure and theory for this experiment"><BookOpen size={14} /> Guide</button>}
        </div>
      </div>

      {(tab === 'design' || tab === 'assembly') && (
        <div className="mx-body">
          {/* ── left: modelling tools ── */}
          <aside className="mx-panel mx-left">
            <div className="mx-ph">Modeling Tools</div>
            <Group title="Sketch">
              <div className="mx-tools">
                <button className={`mx-tool${sk?.tool === 'line' ? ' on' : ''}${glow('sk:line')}`} onClick={() => startSketch('line')} title="Line / polyline"><Minus size={17} style={{ transform: 'rotate(-45deg)' }} /><span>Line</span></button>
                <button className={`mx-tool${sk?.tool === 'rect' ? ' on' : ''}${glow('sk:rect')}`} onClick={() => startSketch('rect')} title="Rectangle"><Square size={16} /><span>Rect</span></button>
                <button className={`mx-tool${sk?.tool === 'circle' ? ' on' : ''}${glow('sk:circle')}`} onClick={() => startSketch('circle')} title="Circle"><CircleIcon size={16} /><span>Circle</span></button>
                <button className={`mx-tool${sk?.tool === 'select' ? ' on' : ''}`} onClick={() => startSketch('select')} title="Select / delete sketch shapes"><MousePointer2 size={16} /><span>Select</span></button>
              </div>
            </Group>
            <Group title="Create">
              <div className="mx-tools">
                <button className={`mx-tool${sk?.op === 'extrude' ? ' on' : ''}${glow('cr:extrude')}`} onClick={() => sk ? setSk({ ...sk, op: 'extrude', value: sk.op === 'extrude' ? sk.value : 20 }) : startSketch('rect', 'extrude')} title="Extrude a sketch"><Box size={16} /><span>Extrude</span></button>
                <button className={`mx-tool${sk?.op === 'revolve' ? ' on' : ''}${glow('cr:revolve')}`} onClick={() => sk ? setSk({ ...sk, op: 'revolve', value: sk.op === 'revolve' ? sk.value : 360 }) : startSketch('line', 'revolve')} title="Revolve a sketch about the Y axis"><RotateCw size={16} /><span>Revolve</span></button>
              </div>
            </Group>
            <Group title="Modify">
              <div className="mx-tools">
                <button className="mx-tool" onClick={duplicate} disabled={!sel} title="Duplicate"><Copy size={16} /><span>Copy</span></button>
                <button className="mx-tool" onClick={mirror} disabled={!sel} title="Mirror across the YZ plane"><FlipHorizontal2 size={16} /><span>Mirror</span></button>
                <button className="mx-tool" onClick={() => sel && update(sel.id, p => ({ ...p, hidden: !p.hidden }))} disabled={!sel} title="Hide / show"><EyeOff size={16} /><span>Hide</span></button>
                <button className="mx-tool danger" onClick={remove} disabled={!sel} title="Delete part"><Trash2 size={16} /><span>Delete</span></button>
              </div>
            </Group>
            <Group title="Components Library">
              <div className="mx-lib">
                {LIB.map(k => <button key={k} className={`mx-libi${glow(`lib:${k}` as StepTarget)}`} onClick={() => addPart(k)} title={`Add ${KIND_LABEL[k]}`}><LibIcon kind={k} /><span>{LIB_LABEL[k]}</span></button>)}
              </div>
            </Group>
          </aside>

          {/* ── centre: viewport or sketch ── */}
          <div className="mx-view-wrap">
            {sk ? (
              <SketchPad sk={sk} setSk={setSk} onFinish={finishSketch} />
            ) : (
              <div className="mx-view" ref={wrapRef} onContextMenu={e => e.preventDefault()}>
                <canvas ref={canvasRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onWheel={onWheel} />
                <div className="mx-vbar">
                  <button onClick={() => setView('Iso')} title="Home (isometric)"><Home size={15} /></button>
                  <button onClick={fitView} title="Fit all"><Maximize2 size={15} /></button>
                  <button onClick={() => zoomBy(1.2)} title="Zoom in"><ZoomIn size={15} /></button>
                  <button onClick={() => zoomBy(1 / 1.2)} title="Zoom out"><ZoomOut size={15} /></button>
                  <i />
                  {['Front', 'Top', 'Right'].map(v => <button key={v} className="txt" onClick={() => setView(v)}>{v}</button>)}
                  <i />
                  <button className={grid ? 'on' : ''} onClick={() => setGrid(!grid)} title="Grid"><Grid3x3 size={15} /></button>
                </div>
                {!visible.length && (
                  <div className="mx-empty">
                    <Cog size={30} />
                    <b>Start modelling</b>
                    <span>Pick a part from the Components Library, or use Sketch → Extrude / Revolve to make your own.</span>
                  </div>
                )}
                <div className="mx-vhint">Drag to rotate · Shift / right-drag to pan · Scroll to zoom · Click to select</div>
              </div>
            )}
          </div>

          {/* ── right: properties / assembly ── */}
          <aside className="mx-panel mx-right">
            {checks.length > 0 && (
              <div className="mx-steps">
                <div className="mx-steps-h"><Target size={14} /><b>Experiment steps</b><em>{done}/{checks.length}</em></div>
                <div className="mx-steps-bar"><i style={{ width: `${(done / checks.length) * 100}%` }} /></div>
                {curStep >= 0 && steps[curStep] ? (
                  <div className="mx-step-now">
                    <small>Step {curStep + 1} of {checks.length}</small>
                    <b>{steps[curStep].title}</b>
                    <p>{steps[curStep].how}</p>
                    <p className="why"><Lightbulb size={12} /> {steps[curStep].why}</p>
                    {steps[curStep].target?.includes('tab:assembly') && tab !== 'assembly' && <button className="mx-btn sm" onClick={() => { setTab('assembly'); setSk(null) }}>Open the Assembly tab</button>}
                  </div>
                ) : curStep < 0 ? (
                  <div className="mx-step-done"><CheckCircle2 size={16} /> <span><b>All steps complete.</b> Check the Drawing and Analysis tabs, then Save and Submit.</span></div>
                ) : null}
                <ol className="mx-steps-list">
                  {checks.map((c, i) => (
                    <li key={c.label} className={c.ok ? 'ok' : i === curStep ? 'now' : ''}><i>{c.ok ? '✓' : i + 1}</i><span>{steps[i]?.title || c.label}</span></li>
                  ))}
                </ol>
                <button className="mx-link" onClick={resetModel}>Start over</button>
              </div>
            )}
            {tab === 'design' ? (
              <>
                <div className="mx-ph">Model Properties</div>
                {!sel ? (
                  <>
                    <p className="mx-muted">Select a part in the viewport or the list below to edit it.</p>
                    <PartList parts={parts} sol={sol} selId={selId} onSel={setSelId} onToggle={id => update(id, p => ({ ...p, hidden: !p.hidden }))} />
                    <div className="mx-total">Total mass <b>{totalMass.toFixed(3)} kg</b></div>
                  </>
                ) : (
                  <div className="mx-props">
                    <label className="mx-row"><span>Name</span><input className="mx-in" value={sel.name} onChange={e => update(sel.id, p => ({ ...p, name: e.target.value.slice(0, 60) }))} /></label>
                    <label className="mx-row"><span>Type</span><b className="mx-val">{KIND_LABEL[sel.kind]}</b></label>
                    <label className="mx-row"><span>Material</span>
                      <select className="mx-in" value={sel.material} onChange={e => update(sel.id, p => ({ ...p, material: e.target.value }))}>{MATERIALS.map(m => <option key={m.name}>{m.name}</option>)}</select>
                    </label>
                    <label className="mx-row"><span>Finish</span>
                      <select className="mx-in" value={sel.finish || 'natural'} onChange={e => update(sel.id, p => ({ ...p, finish: e.target.value }))}>{FINISHES.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}</select>
                    </label>
                    <div className="mx-row"><span>Density</span><b className="mx-val">{material(sel.material).density} kg/m³</b></div>
                    <div className="mx-row"><span>Volume</span><b className="mx-val">{selSolid ? (selSolid.vol / 1000).toFixed(2) + ' cm³' : '—'}</b></div>
                    <div className="mx-row"><span>Mass</span><b className="mx-val strong">{selSolid ? selSolid.mass.toFixed(3) + ' kg' : '—'}</b></div>
                    <div className="mx-row"><span>Size (X × Y × Z)</span><b className="mx-val">{selSolid ? (() => { const b = bounds(selSolid.mesh.v); return [0, 1, 2].map(k => fmt(b.hi[k] - b.lo[k], 0)).join(' × ') + ' mm' })() : '—'}</b></div>

                    <div className="mx-sub">Dimensions</div>
                    {PARAMS[sel.kind].map(d => (
                      <div className="mx-row" key={d.key}><span>{d.label}</span>
                        <Num value={sel.params[d.key] ?? DEFAULTS[sel.kind][d.key]} min={d.min} max={d.max} step={d.step} unit={d.unit}
                          onChange={v => update(sel.id, p => ({ ...p, params: { ...p.params, [d.key]: d.key === 'z' ? Math.round(v) : v } }))} />
                      </div>
                    ))}
                    {(sel.kind === 'extrude' || sel.kind === 'revolve') && <button className="mx-btn ghost wide" onClick={() => editSketch(sel)}><Pencil size={13} /> Edit sketch</button>}
                    {!selSolid && <p className="mx-warn">These dimensions can't make a valid solid — adjust them.</p>}
                    {(sel.kind === 'gear' || sel.kind === 'bevel') && <GearData p={sel} />}

                    <div className="mx-sub">Position (mm) & rotation (°)</div>
                    <div className="mx-xyz">
                      {(['X', 'Y', 'Z'] as const).map((a, i) => <label key={a}><em>{a}</em><Num value={sel.pos[i]} onChange={v => update(sel.id, p => { const pos = [...p.pos] as V3; pos[i] = v; return { ...p, pos } })} /></label>)}
                    </div>
                    <div className="mx-xyz">
                      {(['RX', 'RY', 'RZ'] as const).map((a, i) => <label key={a}><em>{a}</em><Num value={sel.rot[i]} step={15} onChange={v => update(sel.id, p => { const rot = [...p.rot] as V3; rot[i] = v; return { ...p, rot } })} /></label>)}
                    </div>
                    <button className="mx-btn ghost wide" onClick={() => setSelId(null)}>Done</button>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="mx-ph">Assembly</div>
                <PartList parts={parts} sol={sol} selId={selId} onSel={setSelId} onToggle={id => update(id, p => ({ ...p, hidden: !p.hidden }))} />
                {sel ? (
                  <div className="mx-mates">
                    <div className="mx-sub">Mate “{sel.name}” to…</div>
                    {parts.filter(p => p.id !== sel.id).map(t => (
                      <div key={t.id} className="mx-mate">
                        <span>{t.name}</span>
                        <button onClick={() => alignTo(t.id)} title="Make coaxial (same axis), keeping its position along the axis">Coaxial</button>
                        <button onClick={() => placeOn(t.id)} title="Rest on top of this part">On top</button>
                      </div>
                    ))}
                    <div className="mx-sub">Slide along X / Y / Z</div>
                    <div className="mx-xyz">
                      {(['X', 'Y', 'Z'] as const).map((a, i) => <label key={a}><em>{a}</em><Num value={sel.pos[i]} onChange={v => update(sel.id, p => { const pos = [...p.pos] as V3; pos[i] = v; return { ...p, pos } })} /></label>)}
                    </div>
                  </div>
                ) : <p className="mx-muted">Select a part, then mate it to another part.</p>}
                <div className="mx-total">Total mass <b>{totalMass.toFixed(3)} kg</b></div>
              </>
            )}
          </aside>
        </div>
      )}

      {tab === 'drawing' && <Drawing exp={exp} sol={visible} studentName={studentName} />}
      {tab === 'analysis' && <Analysis sol={sol} />}
      {tab === 'report' && <Report exp={exp} sol={sol} checks={checks} studentName={studentName} />}
    </div>
  )
})
CadLab.displayName = 'CadLab'
export default CadLab

/* ─────────── part list ─────────── */
function PartList({ parts, sol, selId, onSel, onToggle }: { parts: Part[]; sol: Solid[]; selId: string | null; onSel: (id: string) => void; onToggle: (id: string) => void }) {
  if (!parts.length) return <p className="mx-muted">No parts yet.</p>
  return (
    <div className="mx-plist">
      {parts.map(p => {
        const s = sol.find(x => x.p.id === p.id)
        return (
          <div key={p.id} className={`mx-pl${p.id === selId ? ' on' : ''}${p.hidden ? ' off' : ''}`} onClick={() => onSel(p.id)}>
            <span className="sw" style={{ background: partLook(p).color }} />
            <span className="nm">{p.name}<small>{KIND_LABEL[p.kind]}</small></span>
            <span className="ms">{s ? s.mass.toFixed(2) + ' kg' : '—'}</span>
            <button onClick={e => { e.stopPropagation(); onToggle(p.id) }} title={p.hidden ? 'Show' : 'Hide'}>{p.hidden ? <EyeOff size={13} /> : <Eye size={13} />}</button>
          </div>
        )
      })}
    </div>
  )
}

function GearData({ p }: { p: Part }) {
  const m = p.params.m ?? 2, z = Math.round(p.params.z ?? 24), g = gearGeometry(m, z)
  const rows: [string, string][] = [
    ['Pitch dia d = mZ', fmt(g.rp * 2, 2) + ' mm'], ['Outside dia d_a', fmt(g.ra * 2, 2) + ' mm'], ['Root dia d_f', fmt(g.rf * 2, 2) + ' mm'],
    ['Base dia d_b', fmt(g.rb * 2, 2) + ' mm'], ['Circular pitch p', fmt(g.p, 3) + ' mm'], ['Tooth thickness', fmt(g.s, 3) + ' mm'],
  ]
  if (p.kind === 'bevel') rows.push(['Pitch cone angle δ', (p.params.cone ?? 45) + '°'], ['Cone distance', fmt(g.rp / Math.sin(((p.params.cone ?? 45) * Math.PI) / 180), 2) + ' mm'])
  return (
    <div className="mx-gear">
      <div className="mx-sub">Gear data (φ = 20°)</div>
      {rows.map(([a, b]) => <div className="mx-row" key={a}><span>{a}</span><b className="mx-val">{b}</b></div>)}
    </div>
  )
}

/* ─────────── sketch pad ─────────── */
function SketchPad({ sk, setSk, onFinish }: {
  sk: { tool: SkTool; shapes: Shape[]; editing?: string; op: 'extrude' | 'revolve'; value: number }
  setSk: (fn: (s: typeof sk | null) => typeof sk | null) => void
  onFinish: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 700, h: 460 })
  const [draft, setDraft] = useState<null | { a: V2; b: V2 }>(null)
  const [poly, setPoly] = useState<V2[]>([])
  const [hover, setHover] = useState<V2 | null>(null)
  const [selIdx, setSelIdx] = useState<number | null>(null)
  const [scale, setScale] = useState(2.2)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setSize({ w: r.width, h: r.height }) })
    ro.observe(el); return () => ro.disconnect()
  }, [])
  const ox = sk.op === 'revolve' ? size.w * 0.22 : size.w * 0.3, oy = size.h * 0.78
  const toMM = (x: number, y: number): V2 => { const s = 5; return [Math.round((x - ox) / scale / s) * s, Math.round((oy - y) / scale / s) * s] }
  const toPx = (p: V2): V2 => [ox + p[0] * scale, oy - p[1] * scale]
  const at = (e: React.PointerEvent): V2 => { const r = ref.current!.getBoundingClientRect(); return toMM(e.clientX - r.left, e.clientY - r.top) }
  const setShapes = (fn: (s: Shape[]) => Shape[]) => setSk(s => (s ? { ...s, shapes: fn(s.shapes) } : s))

  const down = (e: React.PointerEvent) => {
    const p = at(e)
    if (sk.tool === 'rect' || sk.tool === 'circle') setDraft({ a: p, b: p })
    else if (sk.tool === 'line') {
      if (poly.length >= 3 && Math.hypot(p[0] - poly[0][0], p[1] - poly[0][1]) < 0.1) { setShapes(s => [...s, { t: 'poly', pts: poly }]); setPoly([]) }
      else if (!poly.length || p[0] !== poly[poly.length - 1][0] || p[1] !== poly[poly.length - 1][1]) setPoly([...poly, p])
    } else if (sk.tool === 'select') {
      const i = [...sk.shapes].reverse().findIndex(s => { const pts = shapeToPoly(s); return pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 6) || (Math.abs(area2(pts)) > 0 && insideMM(p, pts)) })
      setSelIdx(i < 0 ? null : sk.shapes.length - 1 - i)
    }
  }
  const move = (e: React.PointerEvent) => { const p = at(e); setHover(p); if (draft) setDraft({ ...draft, b: p }) }
  const up = () => {
    if (!draft) return
    const { a, b } = draft
    if (sk.tool === 'rect' && Math.abs(b[0] - a[0]) >= 5 && Math.abs(b[1] - a[1]) >= 5) setShapes(s => [...s, { t: 'rect', x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) }])
    if (sk.tool === 'circle') { const r = Math.hypot(b[0] - a[0], b[1] - a[1]); if (r >= 2.5) setShapes(s => [...s, { t: 'circle', cx: a[0], cy: a[1], r }]) }
    setDraft(null)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (e.key === 'Escape') { setPoly([]); setDraft(null) }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selIdx !== null) { setShapes(s => s.filter((_, i) => i !== selIdx)); setSelIdx(null) }
      if (e.key === 'Enter' && poly.length >= 3) { setShapes(s => [...s, { t: 'poly', pts: poly }]); setPoly([]) }
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }) // re-binds each render so it sees fresh state

  const gridLines = []
  const step = 10 * scale
  for (let x = ox % step; x < size.w; x += step) gridLines.push(<line key={'x' + x} x1={x} y1={0} x2={x} y2={size.h} className={Math.round((x - ox) / step) % 5 === 0 ? 'mj' : ''} />)
  for (let y = oy % step; y < size.h; y += step) gridLines.push(<line key={'y' + y} x1={0} y1={y} x2={size.w} y2={y} className={Math.round((oy - y) / step) % 5 === 0 ? 'mj' : ''} />)
  const path = (pts: V2[], close = true) => pts.map((p, i) => `${i ? 'L' : 'M'}${toPx(p).join(',')}`).join(' ') + (close ? 'Z' : '')
  const label = (p: V2, t: string, k: string) => { const [x, y] = toPx(p); return <text key={k} x={x} y={y} className="mx-sk-dim">{t}</text> }

  return (
    <div className="mx-sk">
      <div className="mx-sk-top">
        <b>Sketch — {sk.editing ? 'editing profile' : 'XY plane'}</b>
        <span>{sk.tool === 'line' ? 'Click to add points · click the first point or press Enter to close · Esc cancels' : sk.tool === 'rect' ? 'Drag to draw a rectangle' : sk.tool === 'circle' ? 'Drag from the centre to set the radius' : 'Click a shape, then press Delete to remove it'} · snaps to 5 mm</span>
        <span className="mx-sk-zoom"><button onClick={() => setScale(s => Math.min(8, s * 1.25))}>+</button><button onClick={() => setScale(s => Math.max(0.6, s / 1.25))}>−</button></span>
      </div>
      <div className="mx-sk-pad" ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => setHover(null)}>
        <svg width={size.w} height={size.h}>
          <g className="mx-sk-grid">{gridLines}</g>
          <line x1={0} y1={oy} x2={size.w} y2={oy} className="ax-x" />
          <line x1={ox} y1={0} x2={ox} y2={size.h} className={sk.op === 'revolve' ? 'ax-rev' : 'ax-y'} />
          {sk.op === 'revolve' && <text x={ox + 6} y={14} className="mx-sk-dim rev">Axis of revolution (X = radius)</text>}
          {sk.shapes.map((s, i) => {
            const pts = shapeToPoly(s)
            return <path key={i} d={path(pts)} className={`shape${i === selIdx ? ' sel' : ''}`} />
          })}
          {sk.shapes.map((s, i) => s.t === 'rect' ? label([s.x + s.w / 2, s.y + s.h], `${s.w} × ${s.h}`, 'l' + i) : s.t === 'circle' ? label([s.cx, s.cy + s.r], `Ø${r1(s.r * 2)}`, 'l' + i) : null)}
          {draft && sk.tool === 'rect' && <path d={path([[draft.a[0], draft.a[1]], [draft.b[0], draft.a[1]], [draft.b[0], draft.b[1]], [draft.a[0], draft.b[1]]])} className="draft" />}
          {draft && sk.tool === 'circle' && (() => { const r = Math.hypot(draft.b[0] - draft.a[0], draft.b[1] - draft.a[1]); const c = toPx(draft.a); return <><circle cx={c[0]} cy={c[1]} r={r * scale} className="draft" />{label(draft.b, `Ø${r1(r * 2)}`, 'dc')}</> })()}
          {draft && sk.tool === 'rect' && label(draft.b, `${Math.abs(draft.b[0] - draft.a[0])} × ${Math.abs(draft.b[1] - draft.a[1])}`, 'dr')}
          {poly.length > 0 && <path d={path(hover ? [...poly, hover] : poly, false)} className="draft" />}
          {poly.map((p, i) => { const q = toPx(p); return <circle key={i} cx={q[0]} cy={q[1]} r={i === 0 ? 5 : 3} className={i === 0 ? 'pt0' : 'pt'} /> })}
          {poly.length > 0 && hover && label(hover, `${r1(Math.hypot(hover[0] - poly[poly.length - 1][0], hover[1] - poly[poly.length - 1][1]))} mm`, 'ln')}
          {hover && (() => { const q = toPx(hover); return <g className="cursor"><circle cx={q[0]} cy={q[1]} r={3} /><text x={q[0] + 8} y={q[1] - 8}>({hover[0]}, {hover[1]})</text></g> })()}
        </svg>
      </div>
      <div className="mx-sk-bar">
        <div className="seg">
          <button className={sk.op === 'extrude' ? 'on' : ''} onClick={() => setSk(s => s && { ...s, op: 'extrude', value: s.op === 'extrude' ? s.value : 20 })}><Box size={13} /> Extrude</button>
          <button className={sk.op === 'revolve' ? 'on' : ''} onClick={() => setSk(s => s && { ...s, op: 'revolve', value: s.op === 'revolve' ? s.value : 360 })}><RotateCw size={13} /> Revolve</button>
        </div>
        <label>{sk.op === 'extrude' ? 'Depth' : 'Angle'}<Num value={sk.value} min={sk.op === 'extrude' ? 1 : 30} max={sk.op === 'extrude' ? 500 : 360} unit={sk.op === 'extrude' ? 'mm' : '°'} onChange={v => setSk(s => s && { ...s, value: v })} /></label>
        <span className="mx-sk-count"><Ruler size={13} /> {sk.shapes.length} shape{sk.shapes.length === 1 ? '' : 's'}</span>
        <button className="mx-btn ghost" onClick={() => setSk(() => null)}>Cancel</button>
        <button className="mx-btn" onClick={onFinish} disabled={!sk.shapes.length}>Finish {sk.op === 'extrude' ? 'extrude' : 'revolve'}</button>
      </div>
    </div>
  )
}
function insideMM(p: V2, poly: V2[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/* ─────────── drawing sheet ─────────── */
function ViewCanvas({ sol, cam, label }: { sol: Solid[]; cam: Partial<Camera>; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = wrap.current, c = ref.current; if (!el || !c) return
    const paint = () => {
      const r = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
      c.width = r.width * dpr; c.height = r.height * dpr; c.style.width = r.width + 'px'; c.style.height = r.height + 'px'
      const ctx = c.getContext('2d')!; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const vs = sol.flatMap(s => s.mesh.v); if (!vs.length) { ctx.clearRect(0, 0, r.width, r.height); return }
      const b = bounds(vs)
      const camera = fit({ yaw: 0, pitch: 0, dist: 500, target: [0, 0, 0], zoom: 1, ...cam } as Camera, b.lo, b.hi, r.width, r.height * 0.92)
      draw(ctx, r.width, r.height, sol.map(s => ({ id: s.p.id, mesh: s.mesh, color: '#ffffff' })), camera, { mode: 'line', bg: 'light' })
    }
    const ro = new ResizeObserver(paint); ro.observe(el); return () => ro.disconnect()
  }, [sol, cam])
  return <div className="mx-dv" ref={wrap}><canvas ref={ref} /><span>{label}</span></div>
}
function Drawing({ exp, sol, studentName }: { exp: MechExperiment; sol: Solid[]; studentName?: string }) {
  const vs = sol.flatMap(s => s.mesh.v)
  const b = vs.length ? bounds(vs) : null
  const mats = Array.from(new Set(sol.map(s => s.p.material)))
  const views = useMemo(() => [
    { label: 'FRONT VIEW', cam: { yaw: -90, pitch: 0, ortho: true } },
    { label: 'TOP VIEW', cam: { yaw: -90, pitch: 89.9, ortho: true } },
    { label: 'RIGHT SIDE VIEW', cam: { yaw: 0, pitch: 0, ortho: true } },
    { label: 'ISOMETRIC VIEW', cam: { yaw: -50, pitch: 28, ortho: true } },
  ], [])
  if (!sol.length) return <div className="mx-blank">Add some parts in the Design tab to generate a drawing.</div>
  return (
    <div className="mx-sheet">
      <div className="mx-sheet-grid">{views.map(v => <ViewCanvas key={v.label} sol={sol} cam={v.cam} label={v.label} />)}</div>
      <div className="mx-title">
        <div><small>TITLE</small><b>{exp.title}</b></div>
        <div><small>OVERALL SIZE (L × W × H)</small><b>{b ? `${fmt(b.hi[0] - b.lo[0])} × ${fmt(b.hi[1] - b.lo[1])} × ${fmt(b.hi[2] - b.lo[2])} mm` : '—'}</b></div>
        <div><small>MATERIAL</small><b>{mats.length === 1 ? mats[0] : `${mats.length} materials`}</b></div>
        <div><small>PROJECTION</small><b>First angle · Units mm</b></div>
        <div><small>DRAWN BY</small><b>{studentName || 'Student'}</b></div>
        <div><small>DATE</small><b>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</b></div>
      </div>
      <div className="mx-bom">
        <div className="mx-sub">Bill of materials</div>
        <table><thead><tr><th>#</th><th>Part</th><th>Type</th><th>Material</th><th>Mass (kg)</th></tr></thead>
          <tbody>{sol.map((s, i) => <tr key={s.p.id}><td>{i + 1}</td><td>{s.p.name}</td><td>{KIND_LABEL[s.p.kind]}</td><td>{s.p.material}</td><td>{s.mass.toFixed(3)}</td></tr>)}</tbody></table>
      </div>
    </div>
  )
}

/* ─────────── analysis ─────────── */
function Analysis({ sol }: { sol: Solid[] }) {
  const M = sol.reduce((n, s) => n + s.mass, 0)
  const com: V3 = M ? [0, 1, 2].map(k => sol.reduce((n, s) => n + s.com[k] * s.mass, 0) / M) as V3 : [0, 0, 0]
  const gears = sol.filter(s => s.p.kind === 'gear' || s.p.kind === 'bevel')
  const pairs: { a: Solid; b: Solid }[] = []
  for (let i = 0; i < gears.length; i++) for (let j = i + 1; j < gears.length; j++) if (gears[i].p.params.m === gears[j].p.params.m && gears[i].p.kind === 'gear' && gears[j].p.kind === 'gear') pairs.push({ a: gears[i], b: gears[j] })
  if (!sol.length) return <div className="mx-blank">Add some parts in the Design tab to see the analysis.</div>
  return (
    <div className="mx-an">
      <div className="mx-kpis">
        <div><small>Parts</small><b>{sol.length}</b></div>
        <div><small>Total mass</small><b>{M.toFixed(3)}<em> kg</em></b></div>
        <div><small>Total volume</small><b>{(sol.reduce((n, s) => n + s.vol, 0) / 1000).toFixed(1)}<em> cm³</em></b></div>
        <div><small>Centre of mass (X, Y, Z)</small><b className="sm">{com.map(v => fmt(Math.abs(v) < 0.05 ? 0 : v)).join(', ')}<em> mm</em></b></div>
      </div>
      <div className="mx-card">
        <div className="mx-sub">Mass properties</div>
        <table><thead><tr><th>Part</th><th>Material</th><th>ρ (kg/m³)</th><th>Volume (cm³)</th><th>Mass (kg)</th><th>% of total</th></tr></thead>
          <tbody>{sol.map(s => <tr key={s.p.id}><td>{s.p.name}</td><td>{s.p.material}</td><td>{material(s.p.material).density}</td><td>{(s.vol / 1000).toFixed(2)}</td><td>{s.mass.toFixed(3)}</td><td>{M ? ((s.mass / M) * 100).toFixed(1) : 0}%</td></tr>)}</tbody></table>
        <p className="mx-muted">Volumes are computed exactly from the solid model (divergence theorem); curved surfaces are faceted, so values are within about 1–2 % of the true value.</p>
      </div>
      {(() => {
        const bev = sol.filter(s => s.p.kind === 'bevel')
        if (bev.length < 2) return null
        const [a, b] = bev, z1 = a.p.params.z, z2 = b.p.params.z
        const d1 = (Math.atan(z1 / z2) * 180) / Math.PI, d2 = 90 - d1
        const ok = Math.abs((a.p.params.cone ?? 45) - d1) < 0.6 && Math.abs((b.p.params.cone ?? 45) - d2) < 0.6 && a.p.params.m === b.p.params.m
        return (
          <div className="mx-card">
            <div className="mx-sub">Bevel gear pair (shafts at 90°)</div>
            <table><thead><tr><th>Pair</th><th>Ratio Z₂/Z₁</th><th>Required cone angles δ₁ / δ₂</th><th>Modelled</th><th>Check</th></tr></thead>
              <tbody><tr><td>{a.p.name} + {b.p.name}</td><td>{fmt(z2 / z1, 3)}</td><td>{fmt(d1, 2)}° / {fmt(d2, 2)}°</td><td>{a.p.params.cone ?? 45}° / {b.p.params.cone ?? 45}°</td><td style={{ color: ok ? '#16a34a' : '#dc2626', fontWeight: 700 }}>{ok ? 'Cones match — gears mesh' : 'Adjust: tan δ₁ = Z₁/Z₂, same module'}</td></tr></tbody></table>
          </div>
        )
      })()}
      {gears.length > 0 && (
        <div className="mx-card">
          <div className="mx-sub">Gear geometry (pressure angle 20°)</div>
          <table><thead><tr><th>Gear</th><th>m</th><th>Z</th><th>d (mm)</th><th>d<sub>a</sub> (mm)</th><th>d<sub>f</sub> (mm)</th><th>d<sub>b</sub> (mm)</th><th>p (mm)</th></tr></thead>
            <tbody>{gears.map(s => { const g = gearGeometry(s.p.params.m, s.p.params.z); return <tr key={s.p.id}><td>{s.p.name}</td><td>{s.p.params.m}</td><td>{s.p.params.z}</td><td>{fmt(g.rp * 2, 2)}</td><td>{fmt(g.ra * 2, 2)}</td><td>{fmt(g.rf * 2, 2)}</td><td>{fmt(g.rb * 2, 2)}</td><td>{fmt(g.p, 3)}</td></tr> })}</tbody></table>
          {pairs.length > 0 && (<>
            <div className="mx-sub" style={{ marginTop: 12 }}>Possible gear pairs (same module)</div>
            <table><thead><tr><th>Pair</th><th>Ratio Z₂/Z₁</th><th>Centre distance a = m(Z₁+Z₂)/2</th></tr></thead>
              <tbody>{pairs.map(({ a, b }) => <tr key={a.p.id + b.p.id}><td>{a.p.name} + {b.p.name}</td><td>{fmt(b.p.params.z / a.p.params.z, 3)}</td><td>{fmt((a.p.params.m * (a.p.params.z + b.p.params.z)) / 2, 2)} mm</td></tr>)}</tbody></table>
          </>)}
        </div>
      )}
    </div>
  )
}

/* ─────────── report ─────────── */
function Report({ exp, sol, checks, studentName }: { exp: MechExperiment; sol: Solid[]; checks: { label: string; ok: boolean }[]; studentName?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const print = () => {
    const w = window.open('', '_blank', 'width=900,height=1000'); if (!w || !ref.current) return
    w.document.write(`<html><head><title>${exp.title}</title><style>body{font-family:Segoe UI,system-ui,sans-serif;color:#0f172a;padding:28px;line-height:1.5}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:20px 0 6px;color:#c2410c}table{border-collapse:collapse;width:100%;font-size:12.5px}td,th{border:1px solid #cbd5e1;padding:5px 8px;text-align:left}th{background:#f1f5f9}.mx-rep-chk div{margin:3px 0}</style></head><body>${ref.current.innerHTML}</body></html>`)
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300)
  }
  const M = sol.reduce((n, s) => n + s.mass, 0)
  return (
    <div className="mx-rep-wrap">
      <div className="mx-rep-acts"><button className="mx-btn" onClick={print}><Printer size={14} /> Print / save as PDF</button></div>
      <div className="mx-rep" ref={ref}>
        <h1>{exp.title}</h1>
        <p className="meta">CAD Design Lab · {studentName || 'Student'} · {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
        <h2>Aim</h2><p>{exp.aim}</p>
        <h2>Theory</h2><ul>{exp.theory.map(t => <li key={t}>{t}</li>)}</ul>
        <h2>Procedure</h2><ol>{exp.procedure.map(t => <li key={t}>{t}</li>)}</ol>
        <h2>Observations</h2>
        {sol.length ? (
          <table><thead><tr><th>#</th><th>Part</th><th>Material</th><th>Key dimensions</th><th>Mass (kg)</th></tr></thead>
            <tbody>{sol.map((s, i) => <tr key={s.p.id}><td>{i + 1}</td><td>{s.p.name}</td><td>{s.p.material}</td><td>{PARAMS[s.p.kind].map(d => `${d.label.split(' (')[0]} ${s.p.params[d.key] ?? DEFAULTS[s.p.kind][d.key]}${d.unit === '°' ? '°' : ''}`).join(', ')}</td><td>{s.mass.toFixed(3)}</td></tr>)}
              <tr><td colSpan={4}><b>Total</b></td><td><b>{M.toFixed(3)}</b></td></tr></tbody></table>
        ) : <p>No parts modelled yet.</p>}
        <h2>Result</h2>
        <div className="mx-rep-chk">{checks.map(c => <div key={c.label}>{c.ok ? '☑' : '☐'} {c.label}</div>)}</div>
        <p>{checks.every(c => c.ok) ? 'All the objectives of the experiment were met.' : `${checks.filter(c => c.ok).length} of ${checks.length} objectives are complete.`}</p>
      </div>
    </div>
  )
}
