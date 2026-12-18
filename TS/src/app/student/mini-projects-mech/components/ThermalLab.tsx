/* Thermal & CFD Lab — heat-sink heat transfer and flow. The model is solved in the browser
   (see thermal/engine.ts); the views show temperature, velocity, pressure and streamlines. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { BookOpen, Gauge, Play, Printer, RotateCcw, Thermometer, Trash2, Flame, Loader2, Snowflake } from 'lucide-react'
import type { MechExperiment } from './experiments'
import {
  type ThermalCfg, type ThermalDoc, type ThermalResult, type ThermalRun, HEAT_GRADIENT, MATERIALS, MESH_LABEL, MESH_NODES,
  fieldGeom, heat, pressureAt, solveThermal, speedAt, streamline, thermalChecks, thermalStarter, toRun,
} from './thermal/engine'
import { mxConfirm } from './MxDialog'

export interface ThermalHandle { snapshot(): { data: string; results: string; done: number; total: number } }
interface Props { exp: MechExperiment; initial?: ThermalDoc | null; studentName?: string; onDirty?: () => void; onGuide?: () => void }
type Tab = 'setup' | 'results' | 'theory' | 'report'
type ViewMode = 'temp' | 'vel' | 'pres' | 'stream'

const f = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '—')
const NumIn = ({ value, onChange, min, max, step = 1, unit, disabled }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string; disabled?: boolean }) => {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const commit = () => { const v = parseFloat(t); if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, Math.round(v / step) * step))); else setT(String(value)) }
  return <span className={`mx-num${disabled ? ' off' : ''}`}><input value={t} disabled={disabled} onChange={e => setT(e.target.value)} onBlur={commit} onKeyDown={e => e.key === 'Enter' && commit()} inputMode="decimal" />{unit && <em>{unit}</em>}</span>
}

/* ═════════════ isometric heat-sink view (temperature contour + flow lines) ═════════════ */
const C30 = Math.cos(Math.PI / 6), S30 = 0.5
function HeatSinkIso({ cfg, res, mode }: { cfg: ThermalCfg; res: ThermalResult | null; mode: 'temp' | 'stream' }) {
  const L = cfg.baseL, W = cfg.baseW, tb = cfg.baseT, H = cfg.geometry === 'finned' ? cfg.finH : 0
  const P = (x: number, y: number, z: number): [number, number] => [(x - y) * C30, (x + y) * S30 - z]
  const pts = (...a: [number, number, number][]) => a.map(p => P(...p).map(v => v.toFixed(1)).join(',')).join(' ')
  const g = fieldGeom(cfg)
  const Tin = cfg.inletT, Tmax = res ? res.tMax : Tin + 1
  const nt = (T: number) => (T - Tin) / Math.max(1e-6, Tmax - Tin)
  const natural = cfg.analysis === 'natural'
  // flow lines (3-D polylines)
  const lines: [number, number, number][][] = []
  const warm: boolean[] = [] // line passes through the fin channels (heated air)
  if (!natural) {
    const ys = [0.08, 0.3, 0.52, 0.74, 0.96].map(k => k * W)
    const zs = [tb + H * 0.45, tb + H * 0.95, tb + H * 1.35 + 6]
    ys.forEach((y, i) => zs.forEach((z, j) => {
      if ((i + j) % 2 === 1 && j !== 2) return
      const line: [number, number, number][] = []
      for (let k = 0; k <= 40; k++) {
        const x = -0.55 * L + (k / 40) * 2.1 * L
        const bump = j === 2 ? 0 : Math.exp(-(((x - 0.5 * L) / (0.6 * L)) ** 2)) * (H * 0.18)
        line.push([x, y, z + bump])
      }
      lines.push(line); warm.push(j !== 2)
    }))
  } else {
    // buoyant plumes rising out of the channels
    const xs = [0.2, 0.5, 0.8].map(k => k * L)
    const ys = g.fins.length > 1 ? g.fins.slice(0, -1).map((fn, i) => (fn.y1 + g.fins[i + 1].y0) / 2).filter((_, i, a) => a.length < 6 || i % 2 === 0) : [0.25 * W, 0.5 * W, 0.75 * W]
    ys.forEach((y, i) => xs.forEach((x, j) => {
      if ((i + j) % 2) return
      const line: [number, number, number][] = []
      for (let k = 0; k <= 30; k++) { const z = tb + 2 + (k / 30) * (H + 55); line.push([x + Math.sin(k / 4 + i) * 3, y, z]) }
      lines.push(line); warm.push(true)
    }))
  }
  // bounds
  const all: [number, number][] = [P(0, 0, 0), P(L, 0, 0), P(0, W, 0), P(L, W, 0), P(0, 0, tb + H), P(L, W, tb + H), P(0, W, tb + H), P(L, 0, tb + H)]
  lines.forEach(l => l.forEach(p => all.push(P(...p))))
  const xMin = Math.min(...all.map(p => p[0])) - 12, xMax = Math.max(...all.map(p => p[0])) + 12
  const yMin = Math.min(...all.map(p => p[1])) - 12, yMax = Math.max(...all.map(p => p[1])) + 30
  const gid = (i: number) => `tlFin${i}`
  const stops = (res?.fin.T || []).map((T, i, a) => ({ o: a.length > 1 ? i / (a.length - 1) : 0, c: heat(nt(T)) }))
  const baseTop = res ? heat(nt(res.tBase)) : '#9aa6b6'
  const baseSide = res ? heat(nt((res.tBase + res.tMax) / 2)) : '#7b8796'
  const solid = !res
  const lineD = (l: [number, number, number][]) => 'M' + l.map(p => P(...p).map(v => v.toFixed(1)).join(',')).join('L')
  return (
    <svg className="tl-iso" viewBox={`${xMin} ${yMin} ${xMax - xMin} ${yMax - yMin}`} preserveAspectRatio="xMidYMid meet">
      <defs>
        {g.fins.map((fn, i) => {
          const [sx, sy] = P(0, fn.y1, tb)
          return (
            <linearGradient key={i} id={gid(i)} gradientUnits="userSpaceOnUse" x1={sx} y1={sy} x2={sx + 0.433 * (H + cfg.finT / 2)} y2={sy - 0.75 * (H + cfg.finT / 2)}>
              {solid ? <><stop offset="0" stopColor="#cbd5e1" /><stop offset="1" stopColor="#94a3b8" /></> : stops.map(s => <stop key={s.o} offset={s.o} stopColor={s.c} />)}
            </linearGradient>
          )
        })}
        {res && lines.map((l, i) => {
          const a = natural ? P(...l[0]) : P(0, l[0][1], l[0][2]), b = natural ? P(...l[l.length - 1]) : P(L, l[0][1], l[0][2])
          const hot = warm[i] ? (natural ? res.tBase - (res.tBase - Tin) * 0.35 : res.tOut) : Tin
          return <linearGradient key={'lg' + i} id={`tlAir${i}`} gradientUnits="userSpaceOnUse" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}><stop offset="0" stopColor={heat(0)} /><stop offset="1" stopColor={heat(nt(hot) * (natural ? 1 : 2.2))} /></linearGradient>
        })}
        <marker id="tlArr" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#bae6fd" /></marker>
        <filter id="tlGlow"><feGaussianBlur stdDeviation="0.6" /></filter>
      </defs>
      {/* ground shadow */}
      <polygon points={pts([-4, -4, 0], [L + 8, -4, 0], [L + 8, W + 8, 0], [-4, W + 8, 0])} fill="rgba(0,0,0,.35)" transform="translate(4 6)" />
      {/* base */}
      <polygon points={pts([0, 0, tb], [L, 0, tb], [L, W, tb], [0, W, tb])} fill={baseTop} stroke="rgba(15,23,42,.55)" strokeWidth=".5" />
      <polygon points={pts([L, 0, 0], [L, W, 0], [L, W, tb], [L, 0, tb])} fill={baseSide} stroke="rgba(15,23,42,.55)" strokeWidth=".5" style={{ filter: 'brightness(.82)' }} />
      <polygon points={pts([0, W, 0], [L, W, 0], [L, W, tb], [0, W, tb])} fill={res ? heat(nt(res.tMax)) : '#8592a3'} stroke="rgba(15,23,42,.55)" strokeWidth=".5" style={{ filter: 'brightness(.92)' }} />
      {/* fins, back to front */}
      {g.fins.map((fn, i) => (
        <g key={i}>
          <polygon points={pts([0, fn.y1, tb], [L, fn.y1, tb], [L, fn.y1, tb + H], [0, fn.y1, tb + H])} fill={`url(#${gid(i)})`} stroke="rgba(15,23,42,.6)" strokeWidth=".45" />
          <polygon points={pts([L, fn.y0, tb], [L, fn.y1, tb], [L, fn.y1, tb + H], [L, fn.y0, tb + H])} fill={`url(#${gid(i)})`} stroke="rgba(15,23,42,.6)" strokeWidth=".45" style={{ filter: 'brightness(.8)' }} />
          <polygon points={pts([0, fn.y0, tb + H], [L, fn.y0, tb + H], [L, fn.y1, tb + H], [0, fn.y1, tb + H])} fill={res ? heat(nt(res.tTip)) : '#e2e8f0'} stroke="rgba(15,23,42,.6)" strokeWidth=".45" style={{ filter: 'brightness(1.12)' }} />
        </g>
      ))}
      {/* heat source label */}
      {(() => { const [x, y] = P(L, W, 0); return <text x={x} y={y + 12} className="tl-iso-lbl" textAnchor="middle">▲ Heat source {cfg.power} W on the underside</text> })()}
      {/* flow lines */}
      {(mode === 'stream' || res) && lines.map((l, i) => (
        <path key={i} d={lineD(l)} className={`tl-flow${res ? ' run' : ''}`} markerEnd="url(#tlArr)" style={{ stroke: res ? `url(#tlAir${i})` : undefined, animationDuration: `${natural ? 3.2 : Math.max(0.6, 6 / Math.max(0.3, cfg.velocity))}s` }} />
      ))}
      {/* axis triad */}
      {(() => {
        const [ox, oy] = [xMin + 22, yMax - 22]
        const ax = (dx: number, dy: number, dz: number, c: string, t: string) => { const [px, py] = P(dx * 14, dy * 14, dz * 14); return <g key={t}><line x1={ox} y1={oy} x2={ox + px} y2={oy + py} stroke={c} strokeWidth="1.4" /><text x={ox + px * 1.3} y={oy + py * 1.3 + 3} fill={c} className="tl-ax">{t}</text></g> }
        return <g>{ax(1, 0, 0, '#ef4444', 'X')}{ax(0, 1, 0, '#22c55e', 'Y')}{ax(0, 0, 1, '#60a5fa', 'Z')}</g>
      })()}
    </svg>
  )
}

/* ═════════════ plan view (velocity / pressure / streamlines) ═════════════ */
function PlanView({ cfg, res, mode }: { cfg: ThermalCfg; res: ThermalResult; mode: 'vel' | 'pres' | 'stream' }) {
  const g = fieldGeom(cfg)
  const L = g.L, W = g.W
  const x0 = -0.5 * L, x1 = 1.6 * L, y0 = -0.14 * W, y1 = 1.14 * W
  const V = cfg.analysis === 'cfd' ? cfg.velocity : res.vCh
  const resV = cfg.analysis === 'cfd' ? res : { ...res }
  const cells = useMemo(() => {
    const nx = 84, ny = 42, out: { x: number; y: number; w: number; h: number; v: number | null }[] = []
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = x0 + (i + 0.5) * (x1 - x0) / nx, y = y0 + (j + 0.5) * (y1 - y0) / ny
      const v = mode === 'pres' ? pressureAt(g, resV, V, res.fluidDensity, x, y) : speedAt(g, resV, V, x, y)
      out.push({ x: x0 + i * (x1 - x0) / nx, y: y0 + j * (y1 - y0) / ny, w: (x1 - x0) / nx + 0.05, h: (y1 - y0) / ny + 0.05, v })
    }
    return out
  }, [cfg, res, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const vals = cells.map(c => c.v).filter((v): v is number => v !== null)
  const vMin = mode === 'pres' ? Math.min(...vals) : 0, vMax = Math.max(1e-6, ...vals)
  const Y = (y: number) => y1 + y0 - y // flip so +y is up
  const xs = Array.from({ length: 61 }, (_, i) => x0 + (i / 60) * (x1 - x0))
  const seeds = Array.from({ length: 15 }, (_, i) => y0 + 0.06 * (y1 - y0) + (i / 14) * 0.88 * (y1 - y0))
  return (
    <div className="tl-plan">
      <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} preserveAspectRatio="xMidYMid meet">
        {mode !== 'stream' ? cells.map((c, i) => c.v === null ? null : <rect key={i} x={c.x} y={Y(c.y + c.h)} width={c.w} height={c.h} fill={heat((c.v - vMin) / (vMax - vMin))} />)
          : <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="#0b1324" />}
        <rect x={0} y={Y(W)} width={L} height={W} fill="none" stroke="rgba(255,255,255,.55)" strokeDasharray="3 2" strokeWidth=".5" />
        {g.fins.map((fn, i) => <rect key={i} x={0} y={Y(fn.y1)} width={L} height={fn.y1 - fn.y0} fill="#334155" stroke="#0f172a" strokeWidth=".4" />)}
        {mode === 'vel' && Array.from({ length: 22 }, (_, i) => Array.from({ length: 11 }, (_, j) => {
          const x = x0 + (i + 0.5) * (x1 - x0) / 22, y = y0 + (j + 0.5) * (y1 - y0) / 11
          const v = speedAt(g, resV, V, x, y); if (v === null || v < 0.02 * vMax) return null
          const len = (v / vMax) * (x1 - x0) / 26
          return <line key={`${i}-${j}`} x1={x - len / 2} y1={Y(y)} x2={x + len / 2} y2={Y(y)} className="tl-vec" markerEnd="url(#tlVec)" />
        }))}
        {mode === 'stream' && seeds.map((s, i) => {
          const pl = streamline(g, s, xs)
          const vAvg = speedAt(g, resV, V, 0.5 * L, pl[30][1]) ?? V
          return <polyline key={i} points={pl.map(p => `${p[0].toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} fill="none" stroke={heat(vAvg / vMax)} strokeWidth=".9" className="tl-stream" style={{ animationDuration: `${Math.max(0.5, 3 / Math.max(0.2, vAvg))}s` }} />
        })}
        <defs><marker id="tlVec" markerWidth="5" markerHeight="5" refX="2.5" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 z" fill="#fff" /></marker></defs>
        <text x={x0 + 3} y={y0 + 7} className="tl-plan-t">{cfg.analysis === 'cfd' ? 'Inlet →' : 'Rising air →'}</text>
        <text x={x1 - 3} y={y0 + 7} className="tl-plan-t" textAnchor="end">→ Outlet</text>
      </svg>
      <Legend min={vMin} max={vMax} unit={mode === 'pres' ? 'Pa' : 'm/s'} title={mode === 'pres' ? 'Pressure (gauge)' : 'Velocity'} />
    </div>
  )
}

function Legend({ min, max, unit, title }: { min: number; max: number; unit: string; title: string }) {
  const ticks = Array.from({ length: 7 }, (_, i) => max - (i / 6) * (max - min))
  const d = max - min < 5 ? 2 : max - min < 50 ? 1 : 0
  return (
    <div className="tl-legend">
      <b>{title} ({unit})</b>
      <div className="tl-legend-in"><span className="bar" style={{ background: HEAT_GRADIENT }} /><span className="tk">{ticks.map((t, i) => <i key={i}>{t.toFixed(d)}</i>)}</span></div>
    </div>
  )
}

/* ═════════════ charts ═════════════ */
function FinChart({ res }: { res: ThermalResult }) {
  const Wd = 320, Ht = 170, pad = { l: 40, r: 10, t: 10, b: 30 }
  const xs = res.fin.x, xMax = Math.max(1, xs[xs.length - 1])
  const all = [...res.fin.T, ...res.fin.Ta]
  const lo = Math.floor(Math.min(...all) - 1), hi = Math.ceil(Math.max(...all) + 1)
  const X = (x: number) => pad.l + (x / xMax) * (Wd - pad.l - pad.r), Yy = (T: number) => Ht - pad.b - ((T - lo) / Math.max(1e-6, hi - lo)) * (Ht - pad.t - pad.b)
  const exact = Array.from({ length: 41 }, (_, i) => { const u = i / 40; const T = res.tFluid + (res.tBase - res.tFluid) * (res.mLc > 0 ? Math.cosh(res.mLc * (1 - u)) / Math.cosh(res.mLc) : 1); return `${X(u * xMax).toFixed(1)},${Yy(T).toFixed(1)}` })
  const yt = [0, 0.25, 0.5, 0.75, 1].map(k => lo + k * (hi - lo))
  return (
    <svg className="tl-chart" viewBox={`0 0 ${Wd} ${Ht}`}>
      {yt.map(v => <g key={v}><line x1={pad.l} x2={Wd - pad.r} y1={Yy(v)} y2={Yy(v)} className="gl" /><text x={pad.l - 5} y={Yy(v) + 3} textAnchor="end" className="tk">{v.toFixed(0)}</text></g>)}
      {[0, 0.25, 0.5, 0.75, 1].map(k => <text key={k} x={X(k * xMax)} y={Ht - pad.b + 13} textAnchor="middle" className="tk">{(k * xMax).toFixed(0)}</text>)}
      <text x={(Wd + pad.l) / 2} y={Ht - 3} textAnchor="middle" className="ax">Distance along fin (mm)</text>
      <text x={10} y={(Ht - pad.b) / 2} textAnchor="middle" className="ax" transform={`rotate(-90 10 ${(Ht - pad.b) / 2})`}>T (°C)</text>
      <polyline points={exact.join(' ')} fill="none" stroke="#94a3b8" strokeDasharray="4 3" strokeWidth="1.2" />
      <polyline points={xs.map((x, i) => `${X(x).toFixed(1)},${Yy(res.fin.T[i]).toFixed(1)}`).join(' ')} fill="none" stroke="#ff7a1a" strokeWidth="2" />
      {xs.length <= 41 && xs.map((x, i) => <circle key={i} cx={X(x)} cy={Yy(res.fin.T[i])} r={xs.length > 20 ? 1.6 : 2.6} fill="#ff7a1a" stroke="#fff" strokeWidth=".6" />)}
    </svg>
  )
}
function ResidualChart({ iters, upto }: { iters: ThermalResult['iters']; upto: number }) {
  const Wd = 220, Ht = 58, pad = 6
  const it = iters.slice(0, Math.max(1, upto))
  const lg = (v: number) => Math.log10(Math.max(1e-4, v))
  const top = Math.max(1, Math.ceil(lg(iters[0]?.res || 10))), bot = -3
  const X = (i: number) => pad + (i / Math.max(1, iters.length - 1)) * (Wd - 2 * pad), Yy = (v: number) => pad + ((top - lg(v)) / (top - bot)) * (Ht - 2 * pad)
  return (
    <svg className="tl-resid" viewBox={`0 0 ${Wd} ${Ht}`} preserveAspectRatio="none">
      {[top, 0, -2].map(v => <line key={v} x1={pad} x2={Wd - pad} y1={Yy(10 ** v)} y2={Yy(10 ** v)} className="gl" />)}
      <polyline points={it.map((p, i) => `${X(i).toFixed(1)},${Yy(p.res).toFixed(1)}`).join(' ')} fill="none" stroke="#38bdf8" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/* ═════════════ component ═════════════ */
const ThermalLab = forwardRef<ThermalHandle, Props>(({ exp, initial, studentName, onDirty, onGuide }, ref) => {
  const [cfg, setCfgRaw] = useState<ThermalCfg>(() => initial?.cfg ? { ...thermalStarter(exp.id), ...initial.cfg } : thermalStarter(exp.id))
  const [runs, setRuns] = useState<ThermalRun[]>(() => initial?.runs || [])
  const [solved, setSolved] = useState<{ cfg: ThermalCfg; res: ThermalResult } | null>(() => (initial?.runs?.length && initial.cfg ? { cfg: initial.cfg, res: solveThermal(initial.cfg) } : null))
  const [tab, setTab] = useState<Tab>('setup')
  const [side, setSide] = useState<'sim' | 'model'>('sim')
  const [view, setView] = useState<ViewMode>('temp')
  const [solving, setSolving] = useState<{ res: ThermalResult; it: number } | null>(null)
  const live = useMemo(() => solveThermal(cfg), [cfg])
  const stale = !solved || JSON.stringify(solved.cfg) !== JSON.stringify(cfg)
  const res = solved?.res || null
  const checks = useMemo(() => thermalChecks(exp.id, cfg, live, runs), [exp.id, cfg, live, runs])
  const done = checks.filter(c => c.ok).length
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } onDirty?.() }, [cfg, runs]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof ThermalCfg>(k: K, v: ThermalCfg[K]) => setCfgRaw(c => ({ ...c, [k]: v }))

  // "solver": replays the real convergence history of the fixed-point iteration
  useEffect(() => {
    if (!solving) return
    if (solving.it >= solving.res.iters.length) {
      const r = solving.res
      setSolved({ cfg, res: r }); setRuns(rs => [...rs, toRun((rs[rs.length - 1]?.n || 0) + 1, cfg, r)].slice(-30)); setSolving(null)
      return
    }
    const t = setTimeout(() => setSolving(s => (s ? { ...s, it: s.it + 1 } : s)), 900 / Math.max(4, solving.res.iters.length))
    return () => clearTimeout(t)
  }, [solving]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = () => { if (live.errors.length || solving) return; setSolving({ res: live, it: 0 }) }
  const reset = async () => {
    if (!(await mxConfirm({ title: 'Reset this experiment?', message: 'The set-up goes back to the starting design and all recorded runs are cleared.', confirmText: 'Reset', tone: 'warn' }))) return
    setCfgRaw(thermalStarter(exp.id)); setRuns([]); setSolved(null)
  }

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const r = res || live
      const lines = [
        `${exp.title}: ${done}/${checks.length} checks passed, ${runs.length} run(s).`,
        `${cfg.geometry === 'finned' ? `${cfg.finCount} fins ${cfg.finH}×${cfg.finT} mm` : 'Flat plate'}, ${MATERIALS[cfg.material].label}, ${cfg.analysis === 'cfd' ? `${cfg.fluid} at ${cfg.velocity} m/s` : 'natural convection'}, ${cfg.power} W.`,
        `T_max ${f(r.tMax)} °C, fin tip ${f(r.tTip)} °C, h ${f(r.h)} W/m²K, Δp ${f(r.dp, 2)} Pa, η_fin ${f(r.etaFin * 100)} %, R_th ${f(r.rth, 3)} K/W.`,
      ]
      return { data: JSON.stringify({ cfg, runs } satisfies ThermalDoc), results: lines.join('\n'), done, total: checks.length }
    },
  }), [cfg, runs, res, live, checks, done, exp.title])

  const natural = cfg.analysis === 'natural'
  const status = live.errors.length ? { k: 'err', t: 'Check set-up' } : solving ? { k: 'run', t: `Solving… iteration ${solving.it}/${solving.res.iters.length}` } : !solved ? { k: 'idle', t: 'Ready — press Run Simulation' } : stale ? { k: 'pause', t: 'Set-up changed — run again' } : { k: 'ok', t: `Converged in ${solved.res.iters.length} iterations` }
  const VIEWS: [ViewMode, string][] = [['temp', 'Temperature Contour'], ['vel', 'Velocity Field'], ['pres', 'Pressure Contour'], ['stream', 'Streamlines']]
  const TABS: [Tab, string][] = [['setup', 'Simulation'], ['results', 'Results'], ['theory', 'Theory'], ['report', 'Report']]

  return (
    <div className="mx-ws">
      <div className="mx-ws-top">
        <div className="mx-tabs">{TABS.map(([k, l]) => <button key={k} className={`mx-tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{l}</button>)}</div>
        <div className="mx-acts">
          <button className="mx-btn ghost" onClick={reset}><RotateCcw size={14} /> Reset</button>
          <button className="mx-btn" onClick={run} disabled={!!live.errors.length || !!solving}>{solving ? <Loader2 size={14} className="spin" /> : <Play size={14} />} Run Simulation</button>
          {onGuide && <button className="mx-btn guide" onClick={onGuide}><BookOpen size={14} /> Guide</button>}
        </div>
      </div>

      {tab === 'setup' && (
        <div className="tl-body">
          {/* ── left: set-up ── */}
          <aside className="tl-side">
            <div className="tl-seg">
              <button className={side === 'sim' ? 'on' : ''} onClick={() => setSide('sim')}>Simulation Setup</button>
              <button className={side === 'model' ? 'on' : ''} onClick={() => setSide('model')}>Model &amp; Physics</button>
            </div>
            {side === 'sim' ? (
              <div className="tl-form">
                <label className="tl-f"><span>Geometry</span><select className="mx-in" value={cfg.geometry} onChange={e => set('geometry', e.target.value as ThermalCfg['geometry'])}><option value="finned">Heat Sink with Fins</option><option value="plate">Flat Plate</option></select></label>
                <div className="tl-f"><span>Analysis Type</span>
                  <div className="tl-radios">
                    <label><input type="radio" checked={natural} onChange={() => set('analysis', 'natural')} /> Natural</label>
                    <label><input type="radio" checked={!natural} onChange={() => set('analysis', 'cfd')} /> Forced (CFD)</label>
                  </div>
                </div>
                <label className="tl-f"><span>Fluid</span><select className="mx-in" value={cfg.fluid} onChange={e => set('fluid', e.target.value as ThermalCfg['fluid'])}><option value="air">Air</option><option value="water">Water</option></select></label>
                <div className="tl-f"><span>Inlet Velocity</span><NumIn value={cfg.velocity} min={0} max={20} step={0.1} unit="m/s" disabled={natural} onChange={v => set('velocity', v)} /></div>
                <div className="tl-f"><span>Inlet Temperature</span><NumIn value={cfg.inletT} min={0} max={60} step={1} unit="°C" onChange={v => set('inletT', v)} /></div>
                <div className="tl-f"><span>Heat Source (Power)</span><NumIn value={cfg.power} min={1} max={500} step={1} unit="W" onChange={v => set('power', v)} /></div>
                <label className="tl-f"><span>Mesh Size</span><select className="mx-in" value={cfg.mesh} onChange={e => set('mesh', e.target.value as ThermalCfg['mesh'])}>{(['coarse', 'medium', 'fine'] as const).map(m => <option key={m} value={m}>{MESH_LABEL[m]} ({MESH_NODES[m]} el./fin)</option>)}</select></label>
                {natural && <p className="mx-muted">Natural convection: the air is moved by buoyancy only, so the velocity input is not used.</p>}
              </div>
            ) : (
              <div className="tl-form">
                <label className="tl-f"><span>Fin material</span><select className="mx-in" value={cfg.material} onChange={e => set('material', e.target.value as ThermalCfg['material'])}>{Object.entries(MATERIALS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}</select></label>
                <div className="tl-f"><span>Base width (across flow)</span><NumIn value={cfg.baseW} min={30} max={300} unit="mm" onChange={v => set('baseW', v)} /></div>
                <div className="tl-f"><span>Base length (along flow)</span><NumIn value={cfg.baseL} min={30} max={300} unit="mm" onChange={v => set('baseL', v)} /></div>
                <div className="tl-f"><span>Base thickness</span><NumIn value={cfg.baseT} min={1} max={20} step={0.5} unit="mm" onChange={v => set('baseT', v)} /></div>
                {cfg.geometry === 'finned' && <>
                  <div className="tl-f"><span>Number of fins</span><NumIn value={cfg.finCount} min={2} max={60} unit="" onChange={v => set('finCount', Math.round(v))} /></div>
                  <div className="tl-f"><span>Fin height</span><NumIn value={cfg.finH} min={5} max={150} unit="mm" onChange={v => set('finH', v)} /></div>
                  <div className="tl-f"><span>Fin thickness</span><NumIn value={cfg.finT} min={0.5} max={10} step={0.1} unit="mm" onChange={v => set('finT', v)} /></div>
                  <div className="tl-info"><span>Fin spacing</span><b>{f(live.spacing, 2)} mm</b></div>
                </>}
                <div className="tl-info"><span>Heat-sink mass</span><b>{f(live.mass * 1000, 0)} g</b></div>
                <div className="tl-info"><span>Wetted area</span><b>{f(live.aTotal * 1e4, 0)} cm²</b></div>
                <div className="tl-models">
                  <b>Models used</b>
                  <span>{natural ? (cfg.geometry === 'finned' ? 'Elenbaas parallel-plate natural convection' : 'Vertical-plate natural convection') : 'Flat-plate correlation, floor Nu = 7.54 (channel)'}</span>
                  <span>Fin conduction: finite differences ({MESH_NODES[cfg.mesh]} elements)</span>
                  <span>{natural ? 'No fan — buoyancy-driven flow' : 'Air heating by ε–NTU; Δp by Shah–London'}</span>
                </div>
              </div>
            )}
            {!!live.errors.length && <div className="tl-err">{live.errors.map(e => <div key={e}>⚠ {e}</div>)}</div>}
            <button className="tl-run" onClick={run} disabled={!!live.errors.length || !!solving}>{solving ? <><Loader2 size={15} className="spin" /> Solving…</> : <><Play size={15} /> Run Simulation</>}</button>
          </aside>

          {/* ── centre: views ── */}
          <section className="tl-main">
            <div className="tl-vtabs">{VIEWS.map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}</div>
            <div className={`tl-view${stale && solved ? ' stale' : ''}`}>
              {view === 'temp' || !res ? (
                <>
                  <HeatSinkIso cfg={solved?.cfg || cfg} res={view === 'temp' ? res : null} mode={view === 'stream' ? 'stream' : 'temp'} />
                  {res && view === 'temp' && <Legend min={(solved?.cfg || cfg).inletT} max={res.tMax} unit="°C" title="Temperature" />}
                  {!res && <div className="tl-hint"><Play size={14} /> Press <b>Run Simulation</b> to solve the model and see the {VIEWS.find(v => v[0] === view)![1].toLowerCase()}.</div>}
                </>
              ) : <PlanView cfg={solved!.cfg} res={res} mode={view as 'vel' | 'pres' | 'stream'} />}
              {stale && solved && !solving && <div className="tl-stale">Showing the last run — the set-up has changed. <button onClick={run} disabled={!!live.errors.length}>Run again</button></div>}
              {solving && <div className="tl-solving"><Loader2 size={16} className="spin" /> Solving — iteration {solving.it} · residual {f(solving.res.iters[Math.max(0, solving.it - 1)]?.res ?? 1, 4)} K</div>}
            </div>
            <div className="tl-strip">
              <span className={`mx-status ${status.k}`}><i />{status.t}</span>
              <div className="tl-strip-res">
                <small>Residual (ΔT per iteration)</small>
                {(solving || res) ? <ResidualChart iters={(solving?.res || res)!.iters} upto={solving ? solving.it : (res?.iters.length || 0)} /> : <em>—</em>}
              </div>
              <div className="tl-strip-kv"><small>Regime</small><b>{res ? res.regime : '—'}</b></div>
              <div className="tl-strip-kv"><small>{natural ? 'Rayleigh no.' : 'Reynolds no.'}</small><b>{res ? res.Re.toExponential(2) : '—'}</b></div>
            </div>
            {!!live.warnings.length && <div className="tl-warn">{live.warnings.map(w => <div key={w}>⚠ {w}</div>)}</div>}
          </section>

          {/* ── right: results ── */}
          <aside className="tl-side right">
            <div className="tl-ph">Results &amp; Analysis</div>
            <div className="tl-kpis">
              <div className="tl-kpi" style={{ ['--c' as string]: '#f97316' }}><Thermometer size={18} /><div><small>Max Temperature</small><b>{res ? `${f(res.tMax)} °C` : '—'}</b></div></div>
              <div className="tl-kpi" style={{ ['--c' as string]: '#38bdf8' }}><Snowflake size={18} /><div><small>{cfg.geometry === 'finned' ? 'Fin tip (min)' : 'Min Temperature'}</small><b>{res ? `${f(res.tTip)} °C` : '—'}</b></div></div>
              <div className="tl-kpi" style={{ ['--c' as string]: '#facc15' }}><Gauge size={18} /><div><small>Pressure Drop</small><b>{res ? `${f(res.dp, res.dp < 1 ? 3 : 1)} Pa` : '—'}</b></div></div>
              <div className="tl-kpi" style={{ ['--c' as string]: '#f43f5e' }}><Flame size={18} /><div><small>Avg. Heat Transfer Coeff.</small><b>{res ? <>{f(res.h)} <em>W/m²·K</em></> : '—'}</b></div></div>
            </div>
            <div className="tl-card">
              <div className="tl-card-h">Temperature vs Distance (Fin) {res && <span><i className="fd" /> FD <i className="ex" /> exact</span>}</div>
              {res && cfg.geometry === 'finned' && solved?.cfg.geometry === 'finned' ? <FinChart res={res} /> : <div className="tl-empty">{res ? 'No fins — flat plate' : 'Run the simulation'}</div>}
            </div>
            <div className="mx-res">
              <div><span>Thermal resistance</span><b>{res ? `${f(res.rth, 3)} K/W` : '—'}</b></div>
              <div><span>Fin efficiency</span><b>{res ? `${f(res.etaFin * 100, 2)} %` : '—'}</b></div>
              <div><span>Outlet air temperature</span><b>{res ? `${f(res.tOut)} °C` : '—'}</b></div>
              <div><span>{natural ? 'Induced velocity (approx.)' : 'Channel velocity'}</span><b>{res ? `${f(res.vCh, 2)} m/s` : '—'}</b></div>
              <div><span>Fan power (ideal)</span><b>{res ? `${f(res.fanW * 1000, 1)} mW` : '—'}</b></div>
            </div>
            <div className="mx-chk">
              <div className="mx-sub">Experiment checklist <em>{done}/{checks.length}</em></div>
              {checks.map(c => <div key={c.label} className={c.ok ? 'ok' : ''}><i>{c.ok ? '✓' : ''}</i>{c.label}</div>)}
            </div>
          </aside>
        </div>
      )}

      {tab === 'results' && <ThermalResults exp={exp} res={res} cfg={solved?.cfg || cfg} runs={runs} onClear={async () => { if (await mxConfirm({ title: 'Clear all runs?', message: 'The comparison table and the checklist progress that depends on it will be cleared.', confirmText: 'Clear runs', tone: 'danger' })) setRuns([]) }} />}

      {tab === 'theory' && (
        <div className="mx-rep">
          <h1>{exp.title}</h1>
          <h2>Aim</h2><p>{exp.aim}</p>
          <h2>Theory</h2><ul>{exp.theory.map(t => <li key={t}>{t}</li>)}</ul>
          <h2>Key formulas</h2>
          <ul>
            <li>Reynolds number Re = V L / ν; laminar plate: Nu = 0.664 Re^½ Pr^⅓; turbulent: Nu = (0.037 Re^0.8 − 871) Pr^⅓; h = Nu k / L.</li>
            <li>Fin: m = √(2h / k t), L_c = H + t/2, η_f = tanh(m L_c) / (m L_c); profile θ/θ_b = cosh m(L_c − x) / cosh m L_c.</li>
            <li>Effective area A_eff = A_base − N t L + η_f N (2 L_c L). Air heating: T_b = T_in + Q / [ṁ c_p (1 − e^−NTU)], NTU = h A_eff / ṁ c_p.</li>
            <li>Natural convection (Elenbaas): Nu_s = [576/El² + 2.873/√El]^−½, El = Ra_s s / L.</li>
            <li>Pressure drop Δp = (4 f_app L / D_h + K_c + K_e) ½ ρ V_ch², D_h = 2 s H / (s + H).</li>
          </ul>
          <h2>Model assumptions</h2>
          <ul>
            <li>Steady state; the heat source covers the whole base (uniform heat flux); the base is a good heat spreader.</li>
            <li>Air properties are taken at the film temperature and updated each iteration; radiation is neglected.</li>
            <li>This is a reduced-order (engineering-correlation) model, not a full Navier–Stokes CFD solution. The velocity, pressure and streamline views are approximate fields built from the solved channel velocity and pressure drop.</li>
          </ul>
          <h2>Procedure</h2><ol>{exp.procedure.map(t => <li key={t}>{t}</li>)}</ol>
        </div>
      )}

      {tab === 'report' && <ThermalReport exp={exp} cfg={solved?.cfg || cfg} res={res} runs={runs} checks={checks} studentName={studentName} />}
    </div>
  )
})
ThermalLab.displayName = 'ThermalLab'
export default ThermalLab

/* ═════════════ results tab ═════════════ */
function RunsChart({ runs, xKey, xLabel }: { runs: ThermalRun[]; xKey: keyof ThermalRun | null; xLabel: string }) {
  const Wd = 520, Ht = 200, pad = { l: 44, r: 44, t: 14, b: 34 }
  const pts = runs.map(r => ({ x: xKey ? Number(r[xKey]) : r.n, t: r.tMax, p: r.dp })).sort((a, b) => a.x - b.x)
  if (pts.length < 2) return <div className="tl-empty">Run the simulation at least twice to compare.</div>
  const xMin = Math.min(...pts.map(p => p.x)), xMax = Math.max(...pts.map(p => p.x)), xr = xMax - xMin || 1
  const tLo = Math.min(...pts.map(p => p.t)) * 0.95, tHi = Math.max(...pts.map(p => p.t)) * 1.05
  const pHi = Math.max(1e-6, ...pts.map(p => p.p)) * 1.1
  const X = (x: number) => pad.l + ((x - xMin) / xr) * (Wd - pad.l - pad.r)
  const YT = (t: number) => Ht - pad.b - ((t - tLo) / Math.max(1e-6, tHi - tLo)) * (Ht - pad.t - pad.b)
  const YP = (p: number) => Ht - pad.b - (p / pHi) * (Ht - pad.t - pad.b)
  return (
    <svg className="tl-chart wide" viewBox={`0 0 ${Wd} ${Ht}`}>
      {[0, 0.5, 1].map(k => <g key={k}><line x1={pad.l} x2={Wd - pad.r} y1={pad.t + k * (Ht - pad.t - pad.b)} y2={pad.t + k * (Ht - pad.t - pad.b)} className="gl" />
        <text x={pad.l - 5} y={pad.t + k * (Ht - pad.t - pad.b) + 3} textAnchor="end" className="tk" fill="#f97316">{(tHi - k * (tHi - tLo)).toFixed(0)}</text>
        <text x={Wd - pad.r + 5} y={pad.t + k * (Ht - pad.t - pad.b) + 3} className="tk" fill="#0ea5e9">{(pHi * (1 - k)).toFixed(1)}</text></g>)}
      {pts.map((p, i) => <text key={i} x={X(p.x)} y={Ht - pad.b + 13} textAnchor="middle" className="tk">{Number.isInteger(p.x) ? p.x : p.x.toFixed(1)}</text>)}
      <text x={(Wd) / 2} y={Ht - 4} textAnchor="middle" className="ax">{xLabel}</text>
      <polyline points={pts.map(p => `${X(p.x)},${YT(p.t)}`).join(' ')} fill="none" stroke="#f97316" strokeWidth="2" />
      <polyline points={pts.map(p => `${X(p.x)},${YP(p.p)}`).join(' ')} fill="none" stroke="#0ea5e9" strokeWidth="2" strokeDasharray="5 3" />
      {pts.map((p, i) => <g key={i}><circle cx={X(p.x)} cy={YT(p.t)} r="3" fill="#f97316" /><circle cx={X(p.x)} cy={YP(p.p)} r="3" fill="#0ea5e9" /></g>)}
    </svg>
  )
}
function ThermalResults({ exp, res, cfg, runs, onClear }: { exp: MechExperiment; res: ThermalResult | null; cfg: ThermalCfg; runs: ThermalRun[]; onClear: () => void }) {
  const xBy: Record<string, [keyof ThermalRun | null, string]> = { 'th-fins': ['finCount', 'Number of fins'], 'th-velocity': ['velocity', 'Inlet velocity (m/s)'] }
  const [xKey, xLabel] = xBy[exp.id] || [null, 'Run number']
  return (
    <div className="mx-an">
      <div className="mx-kpis">
        <div><small>Max temperature</small><b>{res ? f(res.tMax) : '—'}<em> °C</em></b></div>
        <div><small>Thermal resistance</small><b>{res ? f(res.rth, 3) : '—'}<em> K/W</em></b></div>
        <div><small>Heat-transfer coeff.</small><b>{res ? f(res.h) : '—'}<em> W/m²·K</em></b></div>
        <div><small>Pressure drop</small><b>{res ? f(res.dp, 2) : '—'}<em> Pa</em></b></div>
      </div>
      {res && (
        <div className="mx-card">
          <div className="mx-sub">Solution details (last run)</div>
          <table><tbody>
            <tr><td>Flow regime</td><td>{res.regime}</td><td>{cfg.analysis === 'cfd' ? 'Reynolds no. (plate length)' : 'Rayleigh no.'}</td><td>{res.Re.toExponential(3)}</td></tr>
            <tr><td>Nusselt number</td><td>{f(res.Nu, 2)}</td><td>Heat-transfer coeff. h</td><td>{f(res.h, 2)} W/m²·K</td></tr>
            <tr><td>Fin spacing / D_h</td><td>{f(res.spacing, 2)} mm / {f(res.Dh, 2)} mm</td><td>Channel velocity</td><td>{f(res.vCh, 2)} m/s</td></tr>
            <tr><td>m·L_c</td><td>{f(res.mLc, 3)}</td><td>Fin efficiency (FD / exact)</td><td>{f(res.etaFin * 100, 3)} % / {f(res.etaFinExact * 100, 3)} % (error {f(res.meshErr, 3)} %)</td></tr>
            <tr><td>Total area / effective area</td><td>{f(res.aTotal * 1e4, 0)} / {f(res.aEff * 1e4, 0)} cm²</td><td>Base / fin-tip temperature</td><td>{f(res.tBase)} / {f(res.tTip)} °C</td></tr>
            <tr><td>Outlet fluid temperature</td><td>{f(res.tOut)} °C</td><td>Ideal fan power</td><td>{f(res.fanW * 1000, 2)} mW</td></tr>
          </tbody></table>
        </div>
      )}
      <div className="mx-card">
        <div className="mx-sub">Recorded runs <em>{runs.length}</em>{runs.length > 0 && <button className="mx-link" style={{ marginLeft: 10 }} onClick={onClear}><Trash2 size={11} /> Clear</button>}</div>
        {runs.length ? (
          <table><thead><tr><th>#</th><th>Set-up</th><th>Material</th><th>Mesh</th><th>V (m/s)</th><th>Q (W)</th><th>T_max (°C)</th><th>Tip (°C)</th><th>h (W/m²K)</th><th>Δp (Pa)</th><th>η_fin</th></tr></thead>
            <tbody>{runs.map(r => <tr key={r.n}><td>{r.n}</td><td>{r.geometry === 'finned' ? `${r.finCount} fins ${r.finH}×${r.finT}` : 'Flat plate'} · {r.analysis === 'cfd' ? r.fluid : 'natural'}</td><td>{MATERIALS[r.material].label.split(' ')[0]}</td><td>{MESH_LABEL[r.mesh]}</td><td>{r.analysis === 'cfd' ? r.velocity : '—'}</td><td>{r.power}</td><td><b>{f(r.tMax)}</b></td><td>{f(r.tTip)}</td><td>{f(r.h)}</td><td>{f(r.dp, 2)}</td><td>{f(r.etaFin * 100, 2)} %</td></tr>)}</tbody></table>
        ) : <p className="mx-muted">Each press of Run Simulation adds a row here.</p>}
      </div>
      <div className="mx-card">
        <div className="mx-sub">Trend <span className="tl-lg"><i className="t" /> T_max (°C) <i className="p" /> Δp (Pa)</span></div>
        <RunsChart runs={runs} xKey={xKey} xLabel={xLabel} />
      </div>
    </div>
  )
}

function ThermalReport({ exp, cfg, res, runs, checks, studentName }: { exp: MechExperiment; cfg: ThermalCfg; res: ThermalResult | null; runs: ThermalRun[]; checks: { label: string; ok: boolean }[]; studentName?: string }) {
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
        <p className="meta">Thermal &amp; CFD Lab · {studentName || 'Student'} · {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
        <h2>Aim</h2><p>{exp.aim}</p>
        <h2>Set-up</h2>
        <p>{cfg.geometry === 'finned' ? `Heat sink ${cfg.baseL} × ${cfg.baseW} × ${cfg.baseT} mm base with ${cfg.finCount} fins ${cfg.finH} mm tall and ${cfg.finT} mm thick` : `Flat plate ${cfg.baseL} × ${cfg.baseW} × ${cfg.baseT} mm`}, {MATERIALS[cfg.material].label}. {cfg.analysis === 'cfd' ? `Forced convection, ${cfg.fluid} at ${cfg.velocity} m/s and ${cfg.inletT} °C` : `Natural convection in ${cfg.fluid} at ${cfg.inletT} °C`}; heat input {cfg.power} W; {MESH_LABEL[cfg.mesh].toLowerCase()} mesh.</p>
        <h2>Observation table</h2>
        {runs.length ? <table><thead><tr><th>Run</th><th>Set-up</th><th>V (m/s)</th><th>Q (W)</th><th>T_max (°C)</th><th>h (W/m²K)</th><th>Δp (Pa)</th><th>η_fin (%)</th></tr></thead>
          <tbody>{runs.map(r => <tr key={r.n}><td>{r.n}</td><td>{r.geometry === 'finned' ? `${r.finCount} fins, ${MATERIALS[r.material].label.split(' ')[0]}, ${MESH_LABEL[r.mesh]}` : 'Flat plate'} {r.analysis === 'natural' ? '(natural)' : ''}</td><td>{r.analysis === 'cfd' ? r.velocity : '—'}</td><td>{r.power}</td><td>{f(r.tMax)}</td><td>{f(r.h)}</td><td>{f(r.dp, 2)}</td><td>{f(r.etaFin * 100, 2)}</td></tr>)}</tbody></table>
          : <p>No runs recorded yet.</p>}
        {res && <>
          <h2>Calculations (last run)</h2>
          <p>{cfg.analysis === 'cfd' ? `Re = V_ch L / ν = ${res.Re.toExponential(3)} (${res.regime.toLowerCase()}); Nu = ${f(res.Nu, 2)}; h = ${f(res.h, 2)} W/m²·K.` : `Ra = ${res.Re.toExponential(3)}; Nu = ${f(res.Nu, 2)}; h = ${f(res.h, 2)} W/m²·K.`}</p>
          {cfg.geometry === 'finned' && <p>m L_c = {f(res.mLc, 3)} → η_f = tanh(m L_c)/(m L_c) = {f(res.etaFinExact * 100, 2)} % (finite-difference {f(res.etaFin * 100, 2)} %).</p>}
          <p>Thermal resistance R_th = (T_max − T_in) / Q = ({f(res.tMax)} − {cfg.inletT}) / {cfg.power} = {f(res.rth, 3)} K/W.</p>
        </>}
        <h2>Result</h2>
        <div>{checks.map(c => <div key={c.label}>{c.ok ? '☑' : '☐'} {c.label}</div>)}</div>
        <p>{checks.every(c => c.ok) ? 'All the objectives of the experiment were met.' : `${checks.filter(c => c.ok).length} of ${checks.length} objectives are complete.`}</p>
        <p style={{ fontSize: 11.5, color: '#64748b' }}>Model: engineering correlations with a finite-difference fin solution (reduced-order CFD).</p>
      </div>
    </div>
  )
}
