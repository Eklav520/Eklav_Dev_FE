/* Small SVG charts for the Electrical Machines Lab. Colours are inline attributes (not CSS classes) so the
   charts print correctly when copied into the report window. */
import type { Graph } from './engine'
import { DC, TF, dcStartTransient, type MachCfg } from './engine'

const niceStep = (span: number, n = 4) => {
  const raw = span / n, p = 10 ** Math.floor(Math.log10(raw || 1)), k = raw / p
  return (k < 1.5 ? 1 : k < 3 ? 2 : k < 7 ? 5 : 10) * p
}
const ticks = (lo: number, hi: number, n = 4) => {
  const st = niceStep(hi - lo || 1, n), a = Math.floor(lo / st) * st, out: number[] = []
  for (let v = a; v <= hi + st * 0.001; v += st) out.push(+v.toFixed(10))
  return out
}
const fmt = (v: number) => (Math.abs(v) >= 10000 ? `${+(v / 1000).toFixed(1)}k` : Math.abs(v) >= 100 ? v.toFixed(0) : String(+v.toFixed(2)))

interface Props { g: Graph; light?: boolean; height?: number; cursor?: number | null }
export function LineChart({ g, light, height = 190, cursor }: Props) {
  const W = 330, H = height, pad = { l: 40, r: 10, t: 8, b: 32 }
  const all = g.series.flatMap(s => s.pts).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]))
  const ink = light ? '#334155' : '#94a3b8', grid = light ? '#e2e8f0' : 'rgba(148,163,184,.14)'
  if (!all.length) return <svg viewBox={`0 0 ${W} ${H}`} className="em-chart"><text x={W / 2} y={H / 2} textAnchor="middle" fill={ink} fontSize="11">No data</text></svg>
  let x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]))
  let y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]))
  if (x1 - x0 < 1e-9) { x0 -= 1; x1 += 1 }
  const ypad = (y1 - y0) * 0.08 || Math.abs(y1) * 0.1 || 1
  y0 -= ypad; y1 += ypad
  const dataMin = Math.min(...all.map(p => p[1]))
  if (y0 > 0 && y0 < (y1 - y0) * 0.6) y0 = 0
  if (dataMin >= 0 && y0 < 0) y0 = 0
  const xt = ticks(x0, x1, 5), yt = ticks(y0, y1, 4)
  x0 = Math.min(x0, xt[0]); x1 = Math.max(x1, xt[xt.length - 1]); y0 = dataMin >= 0 ? Math.max(0, Math.min(y0, yt[0])) : Math.min(y0, yt[0]); y1 = Math.max(y1, yt[yt.length - 1])
  const X = (v: number) => pad.l + ((v - x0) / (x1 - x0)) * (W - pad.l - pad.r)
  const Y = (v: number) => H - pad.b - ((v - y0) / (y1 - y0)) * (H - pad.t - pad.b)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="em-chart" role="img" aria-label={g.title}>
      {yt.map(v => <g key={`y${v}`}><line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} stroke={grid} strokeWidth="1" /><text x={pad.l - 5} y={Y(v) + 3} textAnchor="end" fill={ink} fontSize="9">{fmt(v)}</text></g>)}
      {xt.map(v => <text key={`x${v}`} x={X(v)} y={H - pad.b + 12} textAnchor="middle" fill={ink} fontSize="9">{fmt(v)}</text>)}
      <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} stroke={ink} strokeWidth=".8" opacity=".6" />
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke={ink} strokeWidth=".8" opacity=".6" />
      {y0 < 0 && y1 > 0 && <line x1={pad.l} x2={W - pad.r} y1={Y(0)} y2={Y(0)} stroke={ink} strokeWidth=".8" opacity=".5" />}
      <text x={(pad.l + W - pad.r) / 2} y={H - 4} textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="700">{g.x}</text>
      <text transform={`translate(10 ${(pad.t + H - pad.b) / 2}) rotate(-90)`} textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="700">{g.y}</text>
      {g.series.map(s => {
        const pts = s.pts.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]))
        const line = s.dots ? [...pts].sort((a, b) => a[0] - b[0]) : pts
        return (
          <g key={s.label}>
            {line.length > 1 && <polyline points={line.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={s.dots ? 1.6 : 1.4} strokeDasharray={s.dashed ? '4 3' : undefined} strokeLinejoin="round" />}
            {s.dots && pts.map((p, i) => <circle key={i} cx={X(p[0])} cy={Y(p[1])} r="3.2" fill={s.color} stroke={light ? '#fff' : '#0f1b31'} strokeWidth="1" />)}
          </g>
        )
      })}
      {cursor != null && Number.isFinite(cursor) && cursor >= x0 && cursor <= x1 && (
        <g className="em-cursor">
          <line x1={X(cursor)} x2={X(cursor)} y1={pad.t} y2={H - pad.b} stroke="#ff7a1a" strokeWidth="1.6" />
          <path d={`M${X(cursor) - 4} ${pad.t - 1}h8l-4 6z`} fill="#ff7a1a" />
          {g.series.filter(s => !s.dots).map(s => {
            const pts = s.pts; if (pts.length < 2) return null
            let k = 0; while (k < pts.length - 2 && pts[k + 1][0] < cursor) k++
            const a = pts[k], b = pts[k + 1]; const f = b[0] === a[0] ? 0 : (cursor - a[0]) / (b[0] - a[0])
            const yv = a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, f))
            return Number.isFinite(yv) ? <circle key={s.label} cx={X(cursor)} cy={Y(Math.max(y0, Math.min(y1, yv)))} r="3" fill={s.color} stroke="#fff" strokeWidth="1" /> : null
          })}
        </g>
      )}
    </svg>
  )
}
export function Legend({ g }: { g: Graph }) {
  return <div className="em-legend">{g.series.map(s => <span key={s.label} style={{ color: s.color }}><i className={s.dashed ? 'd' : ''} style={{ background: s.dashed ? undefined : s.color }} /><b style={{ color: '#94a3b8', fontWeight: 600 }}>{s.label}</b></span>)}</div>
}

/* ── waveforms ── */
export function waveGraph(c: MachCfg, on: boolean, vals: Record<string, number>, phaseDeg: number): Graph {
  const t = c.test
  if (t === 'dc-load' || t === 'dc-speed') {
    const tr = dcStartTransient(Math.max(1, c.vSet), c.loadT, c.fieldR, c.armR).filter((_, i) => i % 3 === 0)
    return {
      title: 'Starting transient (3-point starter)', x: 'Time (s)', y: 'I_a (A) · N / 50 (rpm)',
      series: [{ label: 'Armature current I_a', color: '#ff8a3d', pts: tr.map(p => [p.t, p.Ia]) }, { label: 'Speed N / 50', color: '#38bdf8', pts: tr.map(p => [p.t, p.N / 50]) }],
      note: `Peak ${Math.max(...tr.map(p => p.Ia)).toFixed(1)} A with the starter; without it ${(c.vSet / (DC.Ra + c.armR)).toFixed(0)} A would flow.`,
    }
  }
  const f = t.startsWith('im') ? c.freq : 50
  const n = 120, T = 2 / f
  const vPk = (t.startsWith('im') ? c.vSet / Math.sqrt(3) : c.vSet) * Math.SQRT2 * (on ? 1 : 0)
  const I = t.startsWith('im') ? vals.I : t === 'tf-load' ? vals.I1 : vals.I
  const iPk = (I || 0) * Math.SQRT2
  const phi = (phaseDeg * Math.PI) / 180
  const tt = Array.from({ length: n + 1 }, (_, k) => (k / n) * T)
  const w = 2 * Math.PI * f
  if (t.startsWith('im')) {
    const sc = iPk > 0 ? (vPk * 0.6) / iPk : 1
    return {
      title: 'Voltage & current waveforms', x: 'Time (ms)', y: 'V (V) · i (scaled)',
      series: [
        { label: 'v_R', color: '#ef4444', pts: tt.map(x => [x * 1000, vPk * Math.sin(w * x)]) },
        { label: 'v_Y', color: '#facc15', pts: tt.map(x => [x * 1000, vPk * Math.sin(w * x - (2 * Math.PI) / 3)]) },
        { label: 'v_B', color: '#3b82f6', pts: tt.map(x => [x * 1000, vPk * Math.sin(w * x + (2 * Math.PI) / 3)]) },
        { label: `i_R ×${sc.toFixed(0)}`, color: '#e2e8f0', dashed: true, pts: tt.map(x => [x * 1000, iPk * sc * Math.sin(w * x - phi)]) },
      ],
      note: on && iPk > 0 ? `Phase current lags the phase voltage by φ = ${phaseDeg.toFixed(1)}° (cos φ = ${Math.cos(phi).toFixed(3)}).` : 'Switch on the supply to see the waveforms.',
    }
  }
  // transformer: magnetising current is peaky (3rd harmonic) when the core is near saturation
  const ocLike = t === 'tf-oc' || (t === 'tf-load' && (vals.I2 || 0) < 0.05)
  const ratio = t === 'tf-oc' ? c.vSet / TF.V2 : c.vSet / TF.V1
  const h3 = ocLike ? Math.min(0.45, 0.12 + 0.3 * Math.max(0, ratio - 0.7)) : 0
  const sc = iPk > 0 ? (vPk * 0.6) / iPk : 1
  return {
    title: ocLike ? 'Voltage & no-load current' : 'Voltage & current waveforms', x: 'Time (ms)', y: 'V (V) · i (scaled)',
    series: [
      { label: 'v', color: '#38bdf8', pts: tt.map(x => [x * 1000, vPk * Math.sin(w * x)]) },
      { label: `i ×${sc.toFixed(0)}`, color: '#ff8a3d', dashed: !ocLike, pts: tt.map(x => [x * 1000, (iPk * sc * (Math.sin(w * x - phi) + h3 * Math.sin(3 * (w * x - phi)))) / (1 + h3 * 0.6)]) },
    ],
    note: !on ? 'Switch on the supply to see the waveforms.' : ocLike ? `No-load current is peaky (3rd harmonic ≈ ${(h3 * 100).toFixed(0)} %) because the B–H curve of the core is non-linear.` : `Current lags the voltage by ${phaseDeg.toFixed(1)}°.`,
  }
}

