/* Bar, phasor and line charts for the Electrical Circuits Lab (inline colours so they print). */
import type { CGraph } from './engine'
import { LineChart, Legend } from '../machines/Charts'

const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)), k = v / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p }
const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2))

export function CChart({ g, light, height = 190 }: { g: CGraph; light?: boolean; height?: number }) {
  if (g.kind === 'line') return <><LineChart g={g} light={light} height={height} /><Legend g={g} /></>
  const ink = light ? '#334155' : '#94a3b8', grid = light ? '#e2e8f0' : 'rgba(148,163,184,.14)', txt = light ? '#0f172a' : '#fff'
  const W = 330, H = height
  if (g.kind === 'bar') {
    const vals = g.bars.map(b => b.value ?? 0), top = Math.max(...vals.map(Math.abs)), hi = top > 1e-9 ? nice(top * 1.15) : 5, lo = Math.min(0, ...vals) < 0 ? -nice(Math.abs(Math.min(...vals)) * 1.15) : 0
    const pad = { l: 40, r: 8, t: 10, b: 34 }, Y = (x: number) => H - pad.b - ((x - lo) / (hi - lo)) * (H - pad.t - pad.b)
    const n = g.bars.length, slot = (W - pad.l - pad.r) / n, bw = Math.min(56, slot * 0.56)
    const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="em-chart" role="img" aria-label={g.title}>
        {ticks.map(t => <g key={t}><line x1={pad.l} x2={W - pad.r} y1={Y(t)} y2={Y(t)} stroke={grid} /><text x={pad.l - 5} y={Y(t) + 3} textAnchor="end" fill={ink} fontSize="9">{fmt(t)}</text></g>)}
        <text x="10" y={(H - pad.b + pad.t) / 2} fill={ink} fontSize="9.5" transform={`rotate(-90 10 ${(H - pad.b + pad.t) / 2})`} textAnchor="middle">{g.y}</text>
        <line x1={pad.l} x2={W - pad.r} y1={Y(0)} y2={Y(0)} stroke={ink} strokeWidth=".8" />
        {g.bars.map((b, i) => {
          const cx = pad.l + slot * i + slot / 2
          return (
            <g key={b.label}>
              {b.value !== null ? <>
                <rect x={cx - bw / 2} y={Math.min(Y(b.value), Y(0))} width={bw} height={Math.max(1, Math.abs(Y(b.value) - Y(0)))} rx="3" fill={b.color} />
                <text x={cx} y={Y(b.value) - 5} textAnchor="middle" fill={txt} fontSize="10.5" fontWeight="800">{fmt(b.value)}</text>
              </> : <text x={cx} y={Y(0) - 8} textAnchor="middle" fill={ink} fontSize="9.5">not recorded</text>}
              <text x={cx} y={H - pad.b + 14} textAnchor="middle" fill={ink} fontSize="9.5">{b.label.length > 16 ? b.label.split(' ')[0] : b.label}</text>
              {b.label.length > 16 && <text x={cx} y={H - pad.b + 25} textAnchor="middle" fill={ink} fontSize="9.5">{b.label.split(' ').slice(1).join(' ')}</text>}
            </g>
          )
        })}
      </svg>
    )
  }
  /* vectors */
  if (!g.vecs.length) return <svg viewBox={`0 0 ${W} ${H}`} className="em-chart"><text x={W / 2} y={H / 2} textAnchor="middle" fill={ink} fontSize="11">{g.note || 'No data'}</text></svg>
  const ends = g.vecs.flatMap(v => { const f = v.from || [0, 0]; return [f, [f[0] + v.x, f[1] + v.y]] })
  const xs = ends.map(p => p[0]), ys = ends.map(p => p[1])
  const x0 = Math.min(0, ...xs), x1 = Math.max(...xs), y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys)
  const span = Math.max(x1 - x0, (y1 - y0) * 1.4, 1e-9), sc = Math.min((W - 60) / span, (H - 40) / Math.max(y1 - y0, span / 2.2))
  const ox = 30 - x0 * sc + ((W - 60) - (x1 - x0) * sc) / 2, oy = 20 + y1 * sc + ((H - 40) - (y1 - y0) * sc) / 2
  const P = (x: number, y: number): [number, number] => [ox + x * sc, oy - y * sc]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="em-chart" role="img" aria-label={g.title}>
      <defs>{g.vecs.map(v => <marker key={v.label} id={`ah${v.label.replace(/\W/g, '')}${light ? 'l' : ''}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={v.color} /></marker>)}</defs>
      <line x1="8" x2={W - 8} y1={oy} y2={oy} stroke={grid} strokeWidth="1.2" /><line x1={ox} x2={ox} y1="8" y2={H - 8} stroke={grid} strokeWidth="1.2" />
      {g.vecs.map(v => {
        const f = v.from || [0, 0], a = P(f[0], f[1]), b = P(f[0] + v.x, f[1] + v.y), len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len < 2) return null
        return <g key={v.label}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={v.color} strokeWidth="2.6" markerEnd={`url(#ah${v.label.replace(/\W/g, '')}${light ? 'l' : ''})`} strokeDasharray={v.from ? '0' : undefined} />
          {(() => { const vert = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) * 1.5, hor = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) * 1.5
            return <text x={(a[0] + b[0]) / 2 + (vert ? 7 : hor ? 0 : -8)} y={(a[1] + b[1]) / 2 + (vert ? 4 : hor ? 15 : -6)} textAnchor={vert ? 'start' : hor ? 'middle' : 'end'} fill={v.color} fontSize="11" fontWeight="800">{v.label} {fmt(Math.hypot(v.x, v.y))}</text> })()}</g>
      })}
      <text x={W - 6} y={H - 6} textAnchor="end" fill={ink} fontSize="9">{g.unit}</text>
    </svg>
  )
}
export const chartNote = (g: CGraph) => g.note
