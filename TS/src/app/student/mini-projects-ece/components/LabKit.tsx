/* ECE Virtual Labs: small charts and inputs shared by the Communication Lab and the Signal Processing Lab. */
import { useEffect, useState } from 'react'
import { useWidth } from './circuit/Results'
import { fmtEng, parseEng } from './circuit/model'
import type { Card, Wave } from './SignalLab'

/** min/max decimation so a dense carrier draws as a solid band and a slow signal as a clean line (NaN = gap) */
export const tracePath = (v: number[], x: number, y: number, w: number, h: number, lo: number, hi: number) => {
  if (v.length < 2) return ''
  const cols = Math.max(2, Math.min(v.length, Math.floor(w)))
  const per = v.length / cols
  const yOf = (a: number) => y + h - ((a - lo) / (hi - lo || 1)) * h
  let d = '', pen = false
  for (let c = 0; c < cols; c++) {
    const a = Math.floor(c * per), b = Math.max(a + 1, Math.floor((c + 1) * per))
    let mn = Infinity, mx = -Infinity, imn = a, imx = a
    for (let i = a; i < b && i < v.length; i++) { const q = v[i]; if (!isFinite(q)) continue; if (q < mn) { mn = q; imn = i } if (q > mx) { mx = q; imx = i } }
    if (!isFinite(mn)) { pen = false; continue }
    const px = (x + (c / (cols - 1)) * w).toFixed(1)
    for (const q of imn <= imx ? [mn, mx] : [mx, mn]) { d += `${pen ? 'L' : 'M'}${px} ${yOf(q).toFixed(1)}`; pen = true }
  }
  return d
}
export const rangeOf = (ws: Wave[]) => {
  let lo = Infinity, hi = -Infinity
  for (const w of ws) for (const v of w.values) { if (!isFinite(v)) continue; if (v < lo) lo = v; if (v > hi) hi = v }
  if (!isFinite(lo)) { lo = -1; hi = 1 }
  if (hi - lo < 1e-9) { hi += 0.5; lo -= 0.5 }
  const pad = (hi - lo) * 0.1
  return [lo - pad, hi + pad]
}

export const WaveCard = ({ card, height = 118, span, unit = 'V' }: { card: Card; height?: number; span?: number; unit?: string }) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  const w = W - 2, h = height
  const traces = card.frac ? card.traces.map(t => ({ ...t, values: t.values.slice(0, Math.max(2, Math.round(t.values.length * card.frac!))) })) : card.traces
  const [lo, hi] = rangeOf(traces)
  const shown = span != null && card.frac ? span * card.frac : span
  const X = (i: number, n: number) => 4 + (i / Math.max(1, n - 1)) * (w - 8), Y = (v: number) => 6 + (h - 12) - ((v - lo) / (hi - lo)) * (h - 12)
  return (
    <div className="cm-card">
      <div className="cm-card-h"><b>{card.title}</b>{card.traces.filter(t => t.label).length > 1 && <span>{card.traces.filter(t => t.label).map(t => <i key={t.label} style={{ ['--c' as string]: t.color }}>{t.label}</i>)}</span>}</div>
      <div ref={ref} className="cm-card-plot">
        <svg width={w} height={h} role="img" aria-label={card.title}>
          {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={(i * w) / 8} x2={(i * w) / 8} y1={0} y2={h} className="cm-grid" />)}
          {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1={0} x2={w} y1={(i * h) / 4} y2={(i * h) / 4} className="cm-grid" />)}
          {lo < 0 && hi > 0 && <line x1={0} x2={w} y1={Y(0)} y2={Y(0)} className="cm-zero" />}
          {traces.map((t, k) => t.dots
            ? <g key={k} style={{ color: t.color }}>{t.values.map((v, i) => isFinite(v) ? <g key={i}><line x1={X(i, t.values.length)} x2={X(i, t.values.length)} y1={Y(Math.max(lo, Math.min(hi, 0)))} y2={Y(v)} className="cm-stem" style={{ stroke: t.color }} /><circle cx={X(i, t.values.length)} cy={Y(v)} r={2.6} fill={t.color} /></g> : null)}</g>
            : <path key={k} d={tracePath(t.values, 4, 6, w - 8, h - 12, lo, hi)} className={`cm-trace ${t.dim ? 'is-dim' : ''}`} style={{ stroke: t.color, color: t.color }} />)}
        </svg>
        <em className="cm-amp">{fmtEng(hi, unit, 2)}</em>
        {shown != null && <em className="cm-span">{fmtEng(shown, 's', 2)}</em>}
      </div>
    </div>
  )
}

/** small waveform glyph inside a block diagram */
export const Glyph = ({ v, x, y, w, h, color }: { v?: number[]; x: number; y: number; w: number; h: number; color: string }) => {
  if (!v || v.length < 2) return null
  const [lo, hi] = rangeOf([{ values: v, color }])
  return <path d={tracePath(v, x, y, w, h, lo, hi)} className="cm-glyph" style={{ stroke: color, color }} />
}

export const Lines = ({ text, x, y, size = 13 }: { text: string; x: number; y: number; size?: number }) => {
  const ls = text.split('\n')
  return <text x={x} y={y - ((ls.length - 1) * size * 0.6)} textAnchor="middle" className="cm-dg-block-t" fontSize={size}>{ls.map((l, i) => <tspan key={i} x={x} dy={i ? size * 1.2 : 0}>{l}</tspan>)}</text>
}

/** labelled numeric input that accepts engineering notation (1k, 2.5M …) */
export const Field = ({ label, value, unit, onChange, min, max, int, disabled, onEnter }: { label: string; value: number; unit?: string; onChange: (v: number) => void; min: number; max: number; int?: boolean; disabled?: boolean; onEnter?: () => void }) => {
  const show = (v: number) => (unit ? fmtEng(v, unit, 4) : String(+v.toFixed(4)))
  const [txt, setTxt] = useState(show(value))
  useEffect(() => setTxt(show(value)), [value]) // eslint-disable-line react-hooks/exhaustive-deps
  const parsed = parseEng(txt.replace(/bps$/i, '').replace(/°$/, ''))
  const bad = !isFinite(parsed) || parsed < min || parsed > max
  // only commit when the text was edited, so a rounded display never changes the stored value
  const commit = () => { if (!bad && txt !== show(value)) { const v = int ? Math.round(parsed) : parsed; onChange(v); setTxt(show(v)) } }
  return (
    <label className={`cm-field ${bad ? 'is-bad' : ''}`}>
      <span>{label}</span>
      <input value={txt} disabled={disabled} onChange={e => setTxt(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { commit(); onEnter?.() } }} />
      {bad && <small>Enter a value from {unit ? fmtEng(min, unit) : min} to {unit ? fmtEng(max, unit) : max}</small>}
    </label>
  )
}

/** round tick values (1-2-2.5-5 steps) inside [lo, hi] */
export const niceTicks = (lo: number, hi: number) => {
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || 10 * mag
  const out: number[] = []
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v)
  return out
}

/** generic x–y line chart (frequency responses in dB, correlation, phase …) */
export type LineSeries = { label: string; color: string; y: number[]; width?: number }
export const LineChart = ({ x, series, xfmt, yfmt, ymin, ymax, xmarks = [], ymarks = [], xlabel, height = 200 }: {
  x: number[]; series: LineSeries[]; xfmt: (v: number) => string; yfmt?: (v: number) => string; ymin?: number; ymax?: number
  xmarks?: { x: number; label: string }[]; ymarks?: { y: number; label: string }[]; xlabel?: string; height?: number
}) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  const H = height, L = 46, R = 12, T = 10, B = 30, pw = W - L - R, ph = H - T - B
  const x0 = x[0] ?? 0, x1 = x[x.length - 1] ?? 1
  let lo = ymin ?? Infinity, hi = ymax ?? -Infinity
  if (ymin == null || ymax == null) for (const s of series) for (const v of s.y) { if (!isFinite(v)) continue; if (ymin == null && v < lo) lo = v; if (ymax == null && v > hi) hi = v }
  if (!isFinite(lo) || !isFinite(hi)) { lo = -1; hi = 1 }
  if (hi - lo < 1e-9) { hi += 1; lo -= 1 }
  const X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * pw, Y = (v: number) => T + ph - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * ph
  const yt = niceTicks(lo, hi), xt = Array.from({ length: 6 }, (_, i) => x0 + ((x1 - x0) * i) / 5)
  const fy = yfmt || ((v: number) => String(+v.toPrecision(3)))
  return (
    <div ref={ref}>
      <svg width={W} height={H} role="img" aria-label={xlabel || 'chart'}>
        <rect x={L} y={T} width={pw} height={ph} className="er-screen" />
        {yt.map((v, i) => <g key={`y${i}`}><line x1={L} x2={L + pw} y1={Y(v)} y2={Y(v)} className="er-grid" /><text x={L - 5} y={Y(v)} className="er-ax" textAnchor="end" dominantBaseline="central">{fy(v)}</text></g>)}
        {xt.map((v, i) => <g key={`x${i}`}><line x1={X(v)} x2={X(v)} y1={T} y2={T + ph} className="er-grid" /><text x={X(v)} y={H - 14} className="er-ax" textAnchor="middle">{xfmt(v)}</text></g>)}
        {ymarks.filter(m => m.y >= lo && m.y <= hi).map(m => <g key={m.label}><line x1={L} x2={L + pw} y1={Y(m.y)} y2={Y(m.y)} className="er-mark" /><text x={L + pw - 4} y={Y(m.y) - 4} className="er-ax" textAnchor="end">{m.label}</text></g>)}
        {xmarks.filter(m => m.x >= x0 && m.x <= x1).map(m => <g key={m.label}><line x1={X(m.x)} x2={X(m.x)} y1={T} y2={T + ph} className="er-mark" /><text x={X(m.x) + 4} y={T + 11} className="er-ax">{m.label}</text></g>)}
        {series.map(s => <path key={s.label} d={tracePath(s.y.map(v => (isFinite(v) ? Math.max(lo, Math.min(hi, v)) : v)), L, T, pw, ph, lo, hi)} className="er-trace" style={{ stroke: s.color, strokeWidth: s.width ?? 1.6 }} />)}
        {xlabel && <text x={L + pw / 2} y={H - 1} className="er-ax er-ax-title" textAnchor="middle">{xlabel}</text>}
      </svg>
      {series.length > 1 && <div className="er-bode-foot">{series.map(s => <span key={s.label} className="er-chip"><i style={{ background: s.color }} />{s.label}</span>)}</div>}
    </div>
  )
}

/** stem plot for discrete sequences; x values are sample indices (or frequencies for line spectra) */
export type StemSeries = { label: string; color: string; x: number[]; y: number[]; hollow?: boolean }
export const StemChart = ({ series, xmin, xmax, xfmt = v => String(Math.round(v)), hl, xmarks = [], xlabel, height = 190, ints = true }: {
  series: StemSeries[]; xmin: number; xmax: number; xfmt?: (v: number) => string; hl?: number; xmarks?: { x: number; label: string }[]; xlabel?: string; height?: number; ints?: boolean
}) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  const H = height, L = 40, R = 12, T = 12, B = 30, pw = W - L - R, ph = H - T - B
  let lo = 0, hi = 0
  for (const s of series) for (const v of s.y) { if (v < lo) lo = v; if (v > hi) hi = v }
  if (hi - lo < 1e-9) hi = lo + 1
  const pad = (hi - lo) * 0.12; hi += pad; if (lo < 0) lo -= pad
  const X = (v: number) => L + ((v - xmin) / (xmax - xmin || 1)) * pw, Y = (v: number) => T + ph - ((v - lo) / (hi - lo)) * ph
  const span = xmax - xmin
  const stepX = ints ? Math.max(1, Math.ceil(span / 12)) : span / 6
  const xt: number[] = []
  for (let v = xmin; v <= xmax + 1e-9; v += stepX) xt.push(v)
  return (
    <div ref={ref}>
      <svg width={W} height={H} role="img" aria-label={xlabel || 'stem plot'}>
        <rect x={L} y={T} width={pw} height={ph} className="er-screen" />
        {[lo, (lo + hi) / 2, hi].map((v, i) => <g key={i}><line x1={L} x2={L + pw} y1={Y(v)} y2={Y(v)} className="er-grid" /><text x={L - 5} y={Y(v)} className="er-ax" textAnchor="end" dominantBaseline="central">{+v.toPrecision(2)}</text></g>)}
        {xt.map((v, i) => <text key={i} x={X(v)} y={H - 14} className="er-ax" textAnchor="middle">{xfmt(v)}</text>)}
        <line x1={L} x2={L + pw} y1={Y(0)} y2={Y(0)} className="er-grid-mid" />
        {hl != null && <rect x={X(hl) - 7} y={T} width={14} height={ph} className="cm-hl" />}
        {xmarks.map(m => <g key={m.label}><line x1={X(m.x)} x2={X(m.x)} y1={T} y2={T + ph} className="er-mark" /><text x={X(m.x) + 4} y={T + 11} className="er-ax">{m.label}</text></g>)}
        {series.map(s => <g key={s.label}>{s.x.map((xv, i) => xv < xmin - 1e-9 || xv > xmax + 1e-9 ? null : <g key={i}><line x1={X(xv)} x2={X(xv)} y1={Y(0)} y2={Y(s.y[i])} stroke={s.color} strokeWidth={1.8} /><circle cx={X(xv)} cy={Y(s.y[i])} r={3.4} fill={s.hollow ? '#060c19' : s.color} stroke={s.color} strokeWidth={1.6} /></g>)}</g>)}
        {xlabel && <text x={L + pw / 2} y={H - 1} className="er-ax er-ax-title" textAnchor="middle">{xlabel}</text>}
      </svg>
      {series.length > 1 && <div className="er-bode-foot">{series.map(s => <span key={s.label} className="er-chip"><i style={{ background: s.color }} />{s.label}</span>)}</div>}
    </div>
  )
}

/** pole–zero plot on the unit circle */
export const PZPlot = ({ poles, zeros }: { poles: [number, number][]; zeros: [number, number][] }) => {
  const S = 240, c = S / 2, R = 88
  const P = (re: number, im: number) => [c + re * R, c - im * R]
  // stack repeated zeros (e.g. N zeros at z = −1)
  const zc = new Map<string, number>()
  zeros.forEach(([re, im]) => { const k = `${re.toFixed(3)},${im.toFixed(3)}`; zc.set(k, (zc.get(k) || 0) + 1) })
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="cm-pz" role="img" aria-label="Pole-zero plot">
      <line x1={8} x2={S - 8} y1={c} y2={c} className="cm-grid" /><line x1={c} x2={c} y1={8} y2={S - 8} className="cm-grid" />
      <circle cx={c} cy={c} r={R} className="cm-pz-unit" />
      <text x={S - 10} y={c - 5} textAnchor="end" className="cm-pol-t">Re</text><text x={c + 5} y={16} className="cm-pol-t">Im</text>
      {[...zc.entries()].map(([k, n]) => { const [re, im] = k.split(',').map(Number); const [x, y] = P(re, im); return <g key={k}><circle cx={x} cy={y} r={5.5} className="cm-pz-z" />{n > 1 && <text x={x + 8} y={y - 7} className="cm-pol-t">{n}</text>}</g> })}
      {poles.map(([re, im], i) => { const [x, y] = P(re, im); return <g key={i} className="cm-pz-p"><line x1={x - 5} y1={y - 5} x2={x + 5} y2={y + 5} /><line x1={x - 5} y1={y + 5} x2={x + 5} y2={y - 5} /></g> })}
    </svg>
  )
}
