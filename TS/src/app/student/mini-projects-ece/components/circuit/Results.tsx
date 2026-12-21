/* ECE Virtual Labs: result views — oscilloscope, multi-lane waveform, measurements, Bode plot,
   timing diagram and truth table. Plain SVG sized to its container. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fmtEng } from './model'
import { PROBE_COLORS } from './parts'

export type Trace = { label: string; color: string; values: number[] }
export type Samples = { t: number[]; traces: Trace[] }

export const useWidth = <T extends HTMLElement>(): [React.RefObject<T>, number] => {
  const ref = useRef<T>(null)
  const [w, setW] = useState(360)
  useEffect(() => {
    if (!ref.current) return
    const w0 = ref.current.getBoundingClientRect().width
    if (w0 > 0) setW(Math.max(200, Math.floor(w0)))
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.floor(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

export const colorOf = (c: string) => PROBE_COLORS[c] || c

/** 1-2-5 step at or above x */
export const nice = (x: number) => {
  if (!(x > 0) || !isFinite(x)) return 1
  const p = Math.pow(10, Math.floor(Math.log10(x)))
  const m = x / p
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p
}

const fmtT = (s: number) => (Math.abs(s) >= 1 ? `${+s.toFixed(2)} s` : Math.abs(s) >= 1e-3 ? `${+(s * 1e3).toFixed(2)} ms` : `${+(s * 1e6).toFixed(1)} µs`)
const tUnit = (win: number): [number, string] => (win >= 2 ? [1, 's'] : win >= 2e-3 ? [1e3, 'ms'] : [1e6, 'µs'])

/* ── statistics ── */
export type Stat = { label: string; color: string; max: number; min: number; pp: number; avg: number; rms: number; freq: number | null }
export const stats = (s: Samples): Stat[] =>
  s.traces.map(tr => {
    const v = tr.values
    if (!v.length) return { label: tr.label, color: tr.color, max: 0, min: 0, pp: 0, avg: 0, rms: 0, freq: null }
    let max = -Infinity, min = Infinity, sum = 0, sq = 0
    for (const x of v) { if (x > max) max = x; if (x < min) min = x; sum += x; sq += x * x }
    const tiny = 1e-6 * Math.max(Math.abs(max), Math.abs(min))
    const avgRaw = sum / v.length, avg = Math.abs(avgRaw) < tiny ? 0 : avgRaw, rms = Math.sqrt(sq / v.length)
    // frequency from rising crossings of the mid level (needs a real swing)
    let freq: number | null = null
    if (max - min > 1e-3 * Math.max(1, Math.abs(max), Math.abs(min))) {
      const mid = (max + min) / 2, hyst = (max - min) * 0.1
      const ups: number[] = []
      let armed = false
      for (let i = 1; i < v.length; i++) {
        if (v[i] < mid - hyst) armed = true
        if (armed && v[i - 1] < mid && v[i] >= mid) { ups.push(s.t[i - 1] + ((mid - v[i - 1]) / (v[i] - v[i - 1] || 1)) * (s.t[i] - s.t[i - 1])); armed = false }
      }
      if (ups.length >= 2) freq = (ups.length - 1) / (ups[ups.length - 1] - ups[0])
    }
    return { label: tr.label, color: tr.color, max, min, pp: max - min, avg, rms, freq }
  })

/** Phase of trace b relative to trace a (degrees, −180…180) at frequency f, by correlation with sin/cos. */
export const phaseOf = (s: Samples, a: number, b: number, f: number) => {
  const ph = (vals: number[]) => {
    let re = 0, im = 0
    vals.forEach((v, i) => { const w = 2 * Math.PI * f * s.t[i]; re += v * Math.cos(w); im += v * Math.sin(w) })
    return Math.atan2(re, im)
  }
  let d = ((ph(s.traces[b].values) - ph(s.traces[a].values)) * 180) / Math.PI
  while (d > 180) d -= 360
  while (d < -180) d += 360
  return d
}

/* ─────────────────────────── oscilloscope ─────────────────────────── */

export const Scope = ({ data, window: win, empty }: { data: Samples; window: number; empty?: ReactNode }) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  const has = data.t.length > 1 && data.traces.length > 0
  // the right margin holds the trace legend, so it is only reserved when there are traces
  const H = 250, L = 40, R = has ? 92 : 14, T = 10, B = 34
  const pw = W - L - R, ph = H - T - B
  let vmax = 0
  data.traces.forEach(tr => tr.values.forEach(v => { if (Math.abs(v) > vmax) vmax = Math.abs(v) }))
  const allPos = data.traces.every(tr => tr.values.every(v => v >= -1e-6))
  // round grid: 3–4 steps of a 1-2-5 value above the largest |V|
  const want = Math.max(1e-3, vmax) * 1.05
  const stepV = nice(want / (allPos ? 4 : 3))
  const top = Math.ceil(want / stepV) * stepV
  const lo = allPos ? 0 : -top
  const yOf = (v: number) => T + ph - ((v - lo) / (top - lo)) * ph
  const t0 = data.t[0] ?? 0
  const [mul, unit] = tUnit(win)
  const xOf = (t: number) => L + ((t - t0) / win) * pw
  const yTicks: number[] = []
  for (let v = lo; v <= top + stepV / 2; v += stepV) yTicks.push(Math.abs(v) < stepV / 1e6 ? 0 : v)
  const step = Math.max(1, Math.floor(data.t.length / pw))
  return (
    <div ref={ref} className="er-scope">
      <svg width={W} height={H} role="img" aria-label="Oscilloscope traces">
        <rect x={L} y={T} width={pw} height={ph} className="er-screen" />
        {Array.from({ length: 11 }, (_, i) => <line key={`v${i}`} x1={L + (i / 10) * pw} x2={L + (i / 10) * pw} y1={T} y2={T + ph} className={i === 5 ? 'er-grid er-grid-mid' : 'er-grid'} />)}
        {yTicks.map((v, i) => <g key={`h${i}`}><line x1={L} x2={L + pw} y1={yOf(v)} y2={yOf(v)} className={Math.abs(v) < 1e-12 ? 'er-grid er-grid-mid' : 'er-grid'} />{has && <text x={L - 6} y={yOf(v)} className="er-ax" textAnchor="end" dominantBaseline="central">{fmtEng(v, '', 3)}</text>}</g>)}
        {Array.from({ length: 6 }, (_, i) => <text key={`x${i}`} x={L + (i / 5) * pw} y={T + ph + 14} className="er-ax" textAnchor="middle">{+((win * i) / 5 * mul).toPrecision(3)}</text>)}
        <text x={L + pw / 2} y={H - 4} className="er-ax er-ax-title" textAnchor="middle">Time ({unit})</text>
        <text x={8} y={T + ph / 2} className="er-ax er-ax-title" textAnchor="middle" transform={`rotate(-90 8 ${T + ph / 2})`}>Volts</text>
        <clipPath id="er-clip"><rect x={L} y={T} width={pw} height={ph} /></clipPath>
        <g clipPath="url(#er-clip)">
          {has && data.traces.map((tr, k) => {
            let d = ''
            for (let i = 0; i < data.t.length; i += step) d += `${d ? 'L' : 'M'}${xOf(data.t[i]).toFixed(1)} ${yOf(tr.values[i]).toFixed(1)}`
            return <path key={k} d={d} className="er-trace" style={{ stroke: colorOf(tr.color) }} />
          })}
        </g>
        {has && data.traces.map((tr, k) => {
          const pk = Math.max(...tr.values.map(Math.abs))
          return (
            <g key={k} transform={`translate(${L + pw + 10} ${T + 8 + k * 20})`}>
              <rect width={9} height={9} y={-5} rx={2} style={{ fill: colorOf(tr.color) }} />
              <text x={14} y={0} className="er-leg" dominantBaseline="central">{tr.label} ({fmtEng(pk, 'V', 3)})</text>
            </g>
          )
        })}
      </svg>
      {!has && <div className="er-empty er-empty-plot" style={{ left: L, top: T, width: pw, height: ph }}>{empty}</div>}
    </div>
  )
}

/* ─────────────────────────── waveform lanes ─────────────────────────── */

export const Lanes = ({ data }: { data: Samples }) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  if (data.t.length < 2) return <div ref={ref} className="er-empty er-empty-static">Run the simulation to record waveforms.</div>
  const L = 56, R = 10, lh = 74
  const pw = W - L - R
  const t0 = data.t[0], t1 = data.t[data.t.length - 1], span = t1 - t0 || 1
  const step = Math.max(1, Math.floor(data.t.length / pw))
  return (
    <div ref={ref} className="er-lanes">
      <svg width={W} height={data.traces.length * lh + 24} role="img" aria-label="Recorded waveforms">
        {data.traces.map((tr, k) => {
          let lo = Math.min(...tr.values), hi = Math.max(...tr.values)
          if (hi - lo < 1e-9) { hi += 0.5; lo -= 0.5 }
          const y0 = k * lh + 6, hh = lh - 22
          const yOf = (v: number) => y0 + hh - ((v - lo) / (hi - lo)) * hh
          // min/max per step so dense signals (carriers) are not aliased by the decimation
          let d = ''
          for (let i = 0; i < data.t.length; i += step) {
            let mn = tr.values[i], mx = mn, imn = i, imx = i
            for (let j = i + 1; j < Math.min(i + step, tr.values.length); j++) { const v = tr.values[j]; if (v < mn) { mn = v; imn = j } if (v > mx) { mx = v; imx = j } }
            const x = (L + ((data.t[i] - t0) / span) * pw).toFixed(1)
            for (const v of imn <= imx ? [mn, mx] : [mx, mn]) d += `${d ? 'L' : 'M'}${x} ${yOf(v).toFixed(1)}`
          }
          return (
            <g key={k}>
              <rect x={L} y={y0} width={pw} height={hh} className="er-screen" />
              <text x={L - 6} y={y0 + 8} className="er-ax" textAnchor="end">{fmtEng(hi, 'V', 3)}</text>
              <text x={L - 6} y={y0 + hh - 2} className="er-ax" textAnchor="end">{fmtEng(lo, 'V', 3)}</text>
              <text x={L + 6} y={y0 + 12} className="er-leg" style={{ fill: colorOf(tr.color) }}>{tr.label}</text>
              <path d={d} className="er-trace" style={{ stroke: colorOf(tr.color) }} />
            </g>
          )
        })}
        <text x={L} y={data.traces.length * lh + 16} className="er-ax">{fmtT(t0)}</text>
        <text x={L + pw} y={data.traces.length * lh + 16} className="er-ax" textAnchor="end">{fmtT(t1)}</text>
      </svg>
    </div>
  )
}

/* ─────────────────────────── measurements ─────────────────────────── */

export type MeterRow = { name: string; label: string; value: string }
export const Measurements = ({ data, meters }: { data: Samples; meters: MeterRow[] }) => {
  const st = stats(data)
  const ref = st[0]
  return (
    <div className="er-meas">
      {st.length ? (
        <table className="er-table">
          <thead><tr><th>Channel</th><th>Max</th><th>Min</th><th>Vpp</th><th>Avg</th><th>RMS</th><th>Freq</th></tr></thead>
          <tbody>
            {st.map((s, i) => (
              <tr key={i}>
                <td><i style={{ background: colorOf(s.color) }} />{s.label}</td>
                <td>{fmtEng(s.max, 'V')}</td><td>{fmtEng(s.min, 'V')}</td><td>{fmtEng(s.pp, 'V')}</td>
                <td>{fmtEng(s.avg, 'V')}</td><td>{fmtEng(s.rms, 'V')}</td><td>{s.freq ? fmtEng(s.freq, 'Hz') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <div className="er-empty er-empty-static">Add a Scope Probe and run the simulation to measure signals.</div>}
      {st.length >= 2 && ref.pp > 1e-9 && (
        <div className="er-gains">
          {st.slice(1).map((s, i) => {
            const g = s.pp / ref.pp
            const ph = ref.freq ? phaseOf(data, 0, i + 1, ref.freq) : null
            return (
              <div key={i} className="er-gain">
                <span>{s.label} / {ref.label}</span>
                <b>{g.toFixed(3)}×</b>
                <small>{(20 * Math.log10(Math.max(1e-12, g))).toFixed(2)} dB{ph != null ? ` · phase ${ph.toFixed(1)}°` : ''}</small>
              </div>
            )
          })}
        </div>
      )}
      {!!meters.length && (
        <table className="er-table er-meters">
          <thead><tr><th>Meter / part</th><th>Reading</th></tr></thead>
          <tbody>{meters.map(m => <tr key={m.name}><td><b>{m.name}</b> <small>{m.label}</small></td><td>{m.value}</td></tr>)}</tbody>
        </table>
      )}
    </div>
  )
}

/* ─────────────────────────── Bode plot ─────────────────────────── */

export type Bode = { f: number[]; series: { label: string; color: string; db: number[]; phase: number[] }[]; input: string }
export const BodePlot = ({ data }: { data: Bode }) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  const L = 44, R = 12, H = 150
  const pw = W - L - R
  const lf0 = Math.log10(data.f[0]), lf1 = Math.log10(data.f[data.f.length - 1])
  const xOf = (f: number) => L + ((Math.log10(f) - lf0) / (lf1 - lf0)) * pw
  const decades: number[] = []
  for (let e = Math.ceil(lf0); e <= Math.floor(lf1); e++) decades.push(Math.pow(10, e))
  const chart = (key: 'db' | 'phase', title: string) => {
    const all = data.series.flatMap(s => s[key])
    let lo = Math.min(...all), hi = Math.max(...all)
    if (key === 'phase') { lo = Math.min(-90, Math.floor(lo / 45) * 45); hi = Math.max(90, Math.ceil(hi / 45) * 45) }
    else { const st = nice((hi - lo) / 4 || 10); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st + (hi === lo ? st : 0) }
    const yOf = (v: number) => 8 + (H - 28) - ((v - lo) / (hi - lo || 1)) * (H - 28)
    const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
    return (
      <svg width={W} height={H} role="img" aria-label={title}>
        <rect x={L} y={8} width={pw} height={H - 28} className="er-screen" />
        {decades.map(f => <g key={f}><line x1={xOf(f)} x2={xOf(f)} y1={8} y2={H - 20} className="er-grid" /><text x={xOf(f)} y={H - 6} className="er-ax" textAnchor="middle">{fmtEng(f, 'Hz', 2)}</text></g>)}
        {ticks.map((v, i) => <g key={i}><line x1={L} x2={L + pw} y1={yOf(v)} y2={yOf(v)} className="er-grid" /><text x={L - 6} y={yOf(v)} className="er-ax" textAnchor="end" dominantBaseline="central">{Math.round(v)}{key === 'db' ? '' : '°'}</text></g>)}
        <text x={L + 6} y={20} className="er-ax er-ax-title">{title}</text>
        {data.series.map((s, k) => <path key={k} className="er-trace" style={{ stroke: colorOf(s.color) }} d={s[key].map((v, i) => `${i ? 'L' : 'M'}${xOf(data.f[i]).toFixed(1)} ${yOf(v).toFixed(1)}`).join('')} />)}
      </svg>
    )
  }
  // −3 dB point of the first probe, relative to its pass-band maximum
  const s0 = data.series[0]
  const peak = Math.max(...s0.db)
  let fc: number | null = null
  for (let i = 1; i < s0.db.length; i++) {
    const a = s0.db[i - 1] - (peak - 3), b = s0.db[i] - (peak - 3)
    if (a * b < 0) { fc = data.f[i - 1] * Math.pow(data.f[i] / data.f[i - 1], a / (a - b)); break }
  }
  return (
    <div ref={ref} className="er-bode">
      {chart('db', 'Gain (dB)')}
      {chart('phase', 'Phase (degrees)')}
      <div className="er-bode-foot">
        Input: <b>{data.input}</b> · {data.series.map(s => <span key={s.label} className="er-chip"><i style={{ background: colorOf(s.color) }} />{s.label}</span>)}
        {fc && <span> · −3 dB cut-off ≈ <b>{fmtEng(fc, 'Hz')}</b></span>}
      </div>
    </div>
  )
}

/* ─────────────────────────── timing diagram ─────────────────────────── */

export type TimingData = { t: number[]; lanes: { label: string; kind: string; values: number[] }[] }
export const Timing = ({ data, span }: { data: TimingData; span: number }) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  if (!data.lanes.length) return <div ref={ref} className="er-empty er-empty-static">Add a Clock, Input Switches, Output LEDs or Timing Probes to see their signals.</div>
  const L = 64, R = 10, lh = 30
  const pw = W - L - R
  const tEnd = data.t.length ? data.t[data.t.length - 1] : span
  const t0 = Math.max(0, tEnd - span)
  const xOf = (t: number) => L + ((t - t0) / span) * pw
  return (
    <div ref={ref} className="er-timing">
      <svg width={W} height={data.lanes.length * lh + 22} role="img" aria-label="Timing diagram">
        {data.lanes.map((ln, k) => {
          const y1 = k * lh + 8, y0 = y1 + lh - 12
          let d = ''
          let prev = -1
          data.t.forEach((t, i) => {
            if (t < t0 && i < data.t.length - 1 && data.t[i + 1] < t0) return
            const x = Math.max(L, xOf(t)), y = ln.values[i] === 2 ? (y0 + y1) / 2 : ln.values[i] ? y1 : y0
            d += !d ? `M${x} ${y}` : prev !== ln.values[i] ? `H${x} V${y}` : ''
            prev = ln.values[i]
          })
          if (d) d += `H${L + pw}`
          return (
            <g key={k}>
              <text x={L - 8} y={(y0 + y1) / 2} className="er-leg" textAnchor="end" dominantBaseline="central">{ln.label}</text>
              <line x1={L} x2={L + pw} y1={y0} y2={y0} className="er-grid" />
              <path d={d} className={`er-trace er-logic er-logic-${ln.kind}`} />
            </g>
          )
        })}
        <text x={L} y={data.lanes.length * lh + 16} className="er-ax">{fmtT(t0)}</text>
        <text x={L + pw} y={data.lanes.length * lh + 16} className="er-ax" textAnchor="end">{fmtT(t0 + span)}</text>
      </svg>
    </div>
  )
}

export const TruthTable = ({ data }: { data: { inputs: string[]; outputs: string[]; rows: number[][] } | null }) =>
  !data ? (
    <div className="er-empty er-empty-static">The truth table is made for combinational circuits: add Input Switches (up to 6) and Output LEDs. Circuits with flip-flops use the timing diagram.</div>
  ) : (
    <div className="er-meas">
      <table className="er-table er-truth">
        <thead><tr>{data.inputs.map(s => <th key={s}>{s}</th>)}{data.outputs.map(s => <th key={s} className="is-out">{s}</th>)}</tr></thead>
        <tbody>{data.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={`${j >= data.inputs.length ? 'is-out' : ''} ${v === 2 ? 'is-x' : v ? 'is-1' : ''}`}>{v === 2 ? 'X' : v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
