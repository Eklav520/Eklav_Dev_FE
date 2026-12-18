/* Communication Lab → antenna radiation pattern: maths (dipoles, uniform linear array) and the polar / dB views. */
import { useWidth } from '../circuit/Results'
import { fmtEng } from '../circuit/model'
import { Lines } from '../LabKit'
import type { CommParams } from '../SignalLab'

export const ANT_TYPES: [string, string][] = [['short', 'Short (Hertzian) dipole'], ['half', 'Half-wave dipole (λ/2)'], ['full', 'Full-wave dipole (λ)'], ['array', 'Uniform linear array']]
export type AntennaOut = { theta: number[]; E: number[]; summary: [string, string][]; warn: string[]; formula: string }

export const antennaCompute = (p: CommParams): AntennaOut => {
  const type = p.ant || 'half'
  const N = Math.min(16, Math.max(2, Math.round(p.N || 4)))
  const d = Math.min(2, Math.max(0.05, p.d ?? 0.5))
  const beta = ((p.beta ?? 0) * Math.PI) / 180
  const field = (th: number) => {
    const st = Math.sin(th), ct = Math.cos(th)
    if (type === 'short') return Math.abs(st)
    if (type === 'half') return st < 1e-6 ? 0 : Math.abs(Math.cos((Math.PI / 2) * ct) / st)
    if (type === 'full') return st < 1e-6 ? 0 : Math.abs((Math.cos(Math.PI * ct) + 1) / st)
    const psi = 2 * Math.PI * d * ct + beta
    const den = N * Math.sin(psi / 2)
    return Math.abs(den) < 1e-9 ? 1 : Math.abs(Math.sin((N * psi) / 2) / den)
  }
  const theta: number[] = [], E: number[] = []
  for (let i = 0; i <= 720; i++) { const th = (i * Math.PI) / 720; theta.push((i * 180) / 720); E.push(field(th)) }
  const mx = Math.max(...E) || 1
  for (let i = 0; i < E.length; i++) E[i] /= mx
  // directivity D = 2 / ∫ |E|² sin θ dθ (pattern symmetric about the axis)
  let integ = 0
  for (let i = 1; i < E.length; i++) {
    const a = E[i - 1] ** 2 * Math.sin((theta[i - 1] * Math.PI) / 180), b = E[i] ** 2 * Math.sin((theta[i] * Math.PI) / 180)
    integ += ((a + b) / 2) * (Math.PI / 720)
  }
  const D = 2 / integ
  // half-power beam width of the main lobe on the full 0–360° cut
  const full = (k: number) => { const kk = ((k % 1440) + 1440) % 1440; return kk <= 720 ? E[kk] : E[1440 - kk] }
  const imax = E.indexOf(1)
  let lo = imax, hi = imax
  while (hi - imax < 720 && full(hi) ** 2 >= 0.5) hi++
  while (imax - lo < 720 && full(lo) ** 2 >= 0.5) lo--
  const hpbw = ((hi - lo) * 180) / 720
  // nulls and side lobes (0–180°)
  const nulls: number[] = [], peaks: number[] = []
  for (let i = 1; i < E.length - 1; i++) {
    if (E[i] < 2e-3 && E[i] <= E[i - 1] && E[i] <= E[i + 1]) nulls.push(theta[i])
    if (E[i] > E[i - 1] && E[i] >= E[i + 1]) peaks.push(E[i])
  }
  if (E[0] < 2e-3) nulls.unshift(0)
  if (E[E.length - 1] < 2e-3) nulls.push(180)
  const side = peaks.filter(v => v < 0.98)
  const sll = side.length ? 20 * Math.log10(Math.max(...side)) : null
  const lam = 3e8 / (p.fant || 300e6)
  const warn: string[] = []
  const summary: [string, string][] = [
    ['Antenna', ANT_TYPES.find(a => a[0] === type)?.[1] || type],
    ['Frequency / wavelength λ', `${fmtEng(p.fant || 300e6, 'Hz')} / ${fmtEng(lam, 'm')}`],
  ]
  if (type === 'array') {
    const scan = Math.abs(beta / (2 * Math.PI * d)) <= 1 ? (Math.acos(-beta / (2 * Math.PI * d)) * 180) / Math.PI : NaN
    summary.push(['Elements N / spacing d', `${N} / ${d.toFixed(2)} λ (${fmtEng(d * lam, 'm')})`], ['Phase shift β', `${(p.beta ?? 0).toFixed(0)}°`],
      ['Array type', Math.abs(p.beta ?? 0) < 1 ? 'Broadside' : Math.abs(Math.abs(beta) - 2 * Math.PI * d) < 0.02 ? 'End-fire' : 'Scanned (phased)'],
      ['Beam direction θ0', isFinite(scan) ? `${scan.toFixed(1)}° from the array axis` : 'not steerable with this β'])
    const s0 = isFinite(scan) ? Math.abs(Math.cos((scan * Math.PI) / 180)) : 1
    if (d >= 1 / (1 + s0)) warn.push('Grating lobes: the element spacing is too large for this beam direction (keep d < λ / (1 + |cos θ0|)).')
  } else summary.push(['Physical length', type === 'short' ? `≪ λ (e.g. λ/10 = ${fmtEng(lam / 10, 'm')})` : type === 'half' ? fmtEng(lam / 2, 'm') : fmtEng(lam, 'm')],
    ['Radiation resistance', type === 'short' ? '≈ 7.9 Ω (for l = λ/10)' : type === 'half' ? '≈ 73 Ω' : '≈ 199 Ω (at the current maximum)'])
  summary.push(['Directivity D', `${D.toFixed(2)} (${(10 * Math.log10(D)).toFixed(2)} dBi)`], ['Half-power beam width', `${hpbw.toFixed(1)}°`],
    ['Maximum at θ', `${theta[imax].toFixed(1)}°`], ['Nulls at θ', nulls.length ? nulls.slice(0, 6).map(v => `${v.toFixed(1)}°`).join(', ') + (nulls.length > 6 ? ' …' : '') : 'none'],
    ...(sll != null ? [['Highest side lobe', `${sll.toFixed(1)} dB`] as [string, string]] : []))
  const formula = type === 'short' ? 'E(θ) ∝ sin θ' : type === 'half' ? 'E(θ) ∝ cos(π/2 · cos θ) / sin θ' : type === 'full' ? 'E(θ) ∝ [cos(π cos θ) + 1] / sin θ' : 'AF(θ) = sin(Nψ/2) / (N sin(ψ/2)),  ψ = 2π(d/λ) cos θ + β'
  return { theta, E, summary, warn, formula }
}

export const AntennaDiagram = ({ p }: { p: CommParams }) => (
  <svg viewBox="30 0 900 150" className="cm-dg cm-dg-ant" role="img" aria-label="Block diagram">
    <defs><marker id="cm-arr2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#cbd5e1" /></marker></defs>
    <rect x={60} y={46} width={170} height={58} rx={9} className="cm-dg-block is-mod" /><Lines text={`RF Source\n${fmtEng(p.fant || 300e6, 'Hz')}`} x={145} y={79} />
    <line x1={230} y1={75} x2={330} y2={75} className="cm-dg-wire" markerEnd="url(#cm-arr2)" /><text x={280} y={64} textAnchor="middle" className="cm-dg-s">feed line</text>
    <rect x={334} y={46} width={210} height={58} rx={9} className="cm-dg-block" /><Lines text={(ANT_TYPES.find(a => a[0] === (p.ant || 'half'))?.[1] || '').replace(' (', '\n(')} x={439} y={79} size={12.5} />
    <line x1={544} y1={75} x2={650} y2={75} className="cm-dg-wire" markerEnd="url(#cm-arr2)" />
    {[0, 1, 2].map(k => <path key={k} d={`M${672 + k * 22} ${45 - k * 8} Q${690 + k * 22} 75 ${672 + k * 22} ${105 + k * 8}`} className="cm-dg-wave" />)}
    <text x={800} y={70} className="cm-dg-l">Radiated field</text><text x={800} y={90} className="cm-dg-s">E(θ) · far field</text>
  </svg>
)

export const PolarPlot = ({ a, db }: { a: { theta: number[]; E: number[] }; db: boolean }) => {
  const S = 300, c = S / 2, R = 120
  const rOf = (e: number) => (db ? Math.max(0, (20 * Math.log10(Math.max(e, 1e-6)) + 30) / 30) : e)
  let d = ''
  for (let k = 0; k <= 1440; k += 2) {
    const i = k <= 720 ? k : 1440 - k
    const phi = (k * Math.PI) / 720
    const r = rOf(a.E[i]) * R
    d += `${d ? 'L' : 'M'}${(c + r * Math.sin(phi)).toFixed(1)} ${(c - r * Math.cos(phi)).toFixed(1)}`
  }
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="cm-polar" role="img" aria-label="Polar radiation pattern">
      {[1, 2 / 3, 1 / 3].map((f, i) => <g key={i}><circle cx={c} cy={c} r={R * f} className="cm-grid" fill="none" /><text x={c + 3} y={c - R * f + 11} className="cm-pol-t">{db ? `${-10 * i} dB` : (1 - i / 3).toFixed(2)}</text></g>)}
      {Array.from({ length: 12 }, (_, i) => { const ph = (i * Math.PI) / 6; return <g key={i}><line x1={c} y1={c} x2={c + R * Math.sin(ph)} y2={c - R * Math.cos(ph)} className="cm-grid" /><text x={c + (R + 13) * Math.sin(ph)} y={c - (R + 13) * Math.cos(ph)} textAnchor="middle" dominantBaseline="central" className="cm-pol-t">{i * 30}°</text></g> })}
      <path d={`${d}Z`} className="cm-pol-path" />
      <line x1={c} y1={c - 16} x2={c} y2={c + 16} className="cm-pol-ant" />
    </svg>
  )
}

export const RectPattern = ({ a }: { a: { theta: number[]; E: number[] } }) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  const H = 210, L = 40, Rr = 10, T = 10, B = 28, pw = W - L - Rr, ph = H - T - B
  const yOf = (e: number) => T + (Math.min(40, -20 * Math.log10(Math.max(e, 1e-4))) / 40) * ph
  let d = ''
  a.theta.forEach((t, i) => { if (i % 2 === 0) d += `${d ? 'L' : 'M'}${(L + (t / 180) * pw).toFixed(1)} ${yOf(a.E[i]).toFixed(1)}` })
  return (
    <div ref={ref}>
      <svg width={W} height={H} role="img" aria-label="Pattern in dB">
        <rect x={L} y={T} width={pw} height={ph} className="er-screen" />
        {[0, 10, 20, 30, 40].map(v => <g key={v}><line x1={L} x2={L + pw} y1={T + (v / 40) * ph} y2={T + (v / 40) * ph} className="er-grid" /><text x={L - 5} y={T + (v / 40) * ph} className="er-ax" textAnchor="end" dominantBaseline="central">{-v}</text></g>)}
        {[0, 30, 60, 90, 120, 150, 180].map(v => <g key={v}><line x1={L + (v / 180) * pw} x2={L + (v / 180) * pw} y1={T} y2={T + ph} className="er-grid" /><text x={L + (v / 180) * pw} y={H - 12} className="er-ax" textAnchor="middle">{v}°</text></g>)}
        <line x1={L} x2={L + pw} y1={T + (3 / 40) * ph} y2={T + (3 / 40) * ph} className="er-mark" />
        <text x={L + pw - 4} y={T + (3 / 40) * ph - 4} className="er-ax" textAnchor="end">−3 dB</text>
        <path d={d} className="er-trace" style={{ stroke: '#facc15' }} />
        <text x={L + pw / 2} y={H - 1} className="er-ax er-ax-title" textAnchor="middle">θ from the antenna axis · dB</text>
      </svg>
    </div>
  )
}
