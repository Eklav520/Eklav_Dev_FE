/* Signal Processing Lab: an x–y chart with labelled axes that draws continuous traces (lines) and discrete
   sequences (stems) together, plus marks and a highlighted point (e.g. the cut-off on |H(f)|). */
import { useWidth } from '../circuit/Results'
import { tracePath, niceTicks } from '../LabKit'

export type ChLine = { y: number[]; x0: number; dx: number; color: string; label?: string; dim?: boolean }
export type ChStem = { x: number[]; y: number[]; color: string; label?: string }
export type ChartSpec = {
  title: string; lines?: ChLine[]; stems?: ChStem[]; xlabel: string; ylabel: string; xfmt?: (v: number) => string
  xmarks?: { x: number; label: string }[]; ymarks?: { y: number; label: string }[]; ymin?: number; ymax?: number; dot?: { x: number; y: number; label?: string }
}
const short = (v: number) => (Math.abs(v) < 1e-9 ? '0' : String(+v.toPrecision(3)))

export const XYChart = ({ c, height = 190 }: { c: ChartSpec; height?: number }) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  const H = height, L = 50, R = 12, T = 8, B = 36, pw = Math.max(20, W - L - R), ph = H - T - B
  const lines = c.lines || [], stems = c.stems || []
  let x0 = Infinity, x1 = -Infinity, lo = Infinity, hi = -Infinity
  for (const l of lines) { x0 = Math.min(x0, l.x0); x1 = Math.max(x1, l.x0 + l.dx * (l.y.length - 1)); for (const v of l.y) if (isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v } }
  for (const s of stems) { for (const v of s.x) { if (v < x0) x0 = v; if (v > x1) x1 = v } for (const v of s.y) { if (v < lo) lo = v; if (v > hi) hi = v } }
  if (stems.length) { lo = Math.min(lo, 0); hi = Math.max(hi, 0) }
  if (!isFinite(x0)) { x0 = 0; x1 = 1 }
  if (x1 - x0 < 1e-12) { x1 = x0 + 1 }
  if (stems.length && !lines.length) { const pad = Math.max(0.5, (x1 - x0) * 0.03); x0 -= pad; x1 += pad }
  if (!isFinite(lo)) { lo = -1; hi = 1 }
  if (c.ymin != null) lo = c.ymin
  if (c.ymax != null) hi = c.ymax
  if (hi - lo < 1e-9) { hi += 1; lo -= 1 }
  if (c.ymin == null && c.ymax == null) { const p = (hi - lo) * 0.08; hi += p; lo -= lo < 0 || stems.length === 0 ? p : 0 }
  const X = (v: number) => L + ((v - x0) / (x1 - x0)) * pw, Y = (v: number) => T + ph - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * ph
  const xt = niceTicks(x0, x1), yt = niceTicks(lo, hi), fx = c.xfmt || short
  const dense = stems.reduce((a, s) => a + s.x.length, 0) > 160
  return (
    <div className="dl-chart">
      <div className="dl-chart-h"><b>{c.title}</b>{[...lines, ...stems].filter(s => s.label).length > 1 && <span>{[...lines, ...stems].filter(s => s.label).map(s => <i key={s.label} style={{ ['--c' as string]: s.color }}>{s.label}</i>)}</span>}</div>
      <div ref={ref}>
        <svg width={W} height={H} role="img" aria-label={c.title}>
          <rect x={L} y={T} width={pw} height={ph} className="er-screen" />
          {yt.map((v, i) => <g key={`y${i}`}><line x1={L} x2={L + pw} y1={Y(v)} y2={Y(v)} className="er-grid" /><text x={L - 6} y={Y(v)} className="er-ax" textAnchor="end" dominantBaseline="central">{short(v)}</text></g>)}
          {xt.map((v, i) => <g key={`x${i}`}><line x1={X(v)} x2={X(v)} y1={T} y2={T + ph} className="er-grid" /><text x={X(v)} y={T + ph + 14} className="er-ax" textAnchor="middle">{fx(v)}</text></g>)}
          {lo < 0 && hi > 0 && <line x1={L} x2={L + pw} y1={Y(0)} y2={Y(0)} className="er-grid-mid" />}
          {(c.ymarks || []).filter(m => m.y >= lo && m.y <= hi).map(m => <g key={m.label}><line x1={L} x2={L + pw} y1={Y(m.y)} y2={Y(m.y)} className="er-mark" /><text x={L + pw - 4} y={Y(m.y) - 4} className="er-ax" textAnchor="end">{m.label}</text></g>)}
          {(c.xmarks || []).filter(m => m.x >= x0 && m.x <= x1).map(m => <g key={m.label + m.x}><line x1={X(m.x)} x2={X(m.x)} y1={T} y2={T + ph} className="er-mark" /><text x={X(m.x) + 4} y={T + 11} className="er-ax">{m.label}</text></g>)}
          {lines.map((l, k) => <path key={`l${k}`} d={tracePath(l.y.map(v => (isFinite(v) ? Math.max(lo, Math.min(hi, v)) : v)), X(l.x0), T, X(l.x0 + l.dx * (l.y.length - 1)) - X(l.x0), ph, lo, hi)} className={`er-trace ${l.dim ? 'dl-dim' : ''}`} style={{ stroke: l.color }} />)}
          {stems.map((s, k) => <g key={`s${k}`}>{s.x.map((xv, i) => <g key={i}><line x1={X(xv)} x2={X(xv)} y1={Y(0)} y2={Y(s.y[i])} stroke={s.color} strokeWidth={dense ? 1 : 1.6} />{!dense && <circle cx={X(xv)} cy={Y(s.y[i])} r={3.2} fill={s.color} />}</g>)}</g>)}
          {c.dot && <g><line x1={X(c.dot.x)} x2={X(c.dot.x)} y1={Y(c.dot.y)} y2={T + ph} className="dl-dot-l" /><circle cx={X(c.dot.x)} cy={Y(c.dot.y)} r={5} className="dl-dot" />{c.dot.label && <text x={X(c.dot.x) + 8} y={Y(c.dot.y) - 6} className="er-ax">{c.dot.label}</text>}</g>}
          <text x={L + pw / 2} y={H - 3} className="er-ax er-ax-title" textAnchor="middle">{c.xlabel}</text>
          <text x={12} y={T + ph / 2} className="er-ax er-ax-title" textAnchor="middle" transform={`rotate(-90 12 ${T + ph / 2})`}>{c.ylabel}</text>
        </svg>
      </div>
    </div>
  )
}
