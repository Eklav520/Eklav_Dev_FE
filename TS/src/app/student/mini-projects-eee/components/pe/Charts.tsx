/* Charts for the Power Electronics Lab: time/curve plots reuse the machines LineChart; the harmonic
   spectrum is drawn here as stems (inline colours so it prints). */
import { LineChart, Legend } from '../machines/Charts'
import type { Graph } from './engine'

/* "V_in" → "Vᵢₙ", "I_L" → "Iₗ": proper subscripts wherever Unicode has them (kept as written otherwise) */
const SUB: Record<string, string> = { a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', L: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ', '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' }
export const sub = (t: string) => t.replace(/_([A-Za-z0-9]+)/g, (m, g: string) => (g.split('').every(c => SUB[c]) ? g.split('').map(c => SUB[c]).join('') : m))
const subG = (g: Graph): Graph => ({ ...g, title: sub(g.title), x: sub(g.x), y: sub(g.y), series: g.series.map(x => ({ ...x, label: sub(x.label) })) })

export function PChart({ g, light, height = 190, cursor }: { g: Graph; light?: boolean; height?: number; cursor?: number | null }) {
  const h = subG(g)
  return <><LineChart g={h} light={light} height={height} cursor={cursor} /><Legend g={h} /></>
}

export function Spectrum({ harm, title = 'Harmonic Spectrum', light, height = 190, which = 'v' }: { harm: { n: number; v: number; i: number }[]; title?: string; light?: boolean; height?: number; which?: 'v' | 'i' }) {
  const W = 330, H = height, pad = { l: 38, r: 8, t: 10, b: 30 }
  const ink = light ? '#334155' : '#94a3b8', grid = light ? '#e2e8f0' : 'rgba(148,163,184,.14)'
  const hs = harm.filter(h => h.n === 1 || (which === 'v' ? h.v : h.i) > 0.5)
  const nmax = Math.max(...harm.map(h => h.n), 5)
  const X = (n: number) => pad.l + ((n - 0.5) / nmax) * (W - pad.l - pad.r)
  const Y = (p: number) => H - pad.b - (Math.min(p, 105) / 105) * (H - pad.t - pad.b)
  const step = nmax > 40 ? 10 : nmax > 20 ? 5 : nmax > 10 ? 2 : 1
  const xt = Array.from({ length: Math.floor(nmax / step) }, (_, i) => (i + 1) * step)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="em-chart" role="img" aria-label={title}>
      {[0, 25, 50, 75, 100].map(p => <g key={p}><line x1={pad.l} x2={W - pad.r} y1={Y(p)} y2={Y(p)} stroke={grid} /><text x={pad.l - 5} y={Y(p) + 3} textAnchor="end" fill={ink} fontSize="9">{p}</text></g>)}
      <text transform={`translate(10 ${(pad.t + H - pad.b) / 2}) rotate(-90)`} textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="700">% of fundamental</text>
      <text x={(pad.l + W - pad.r) / 2} y={H - 3} textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="700">Harmonic order n</text>
      <line x1={pad.l} x2={W - pad.r} y1={Y(0)} y2={Y(0)} stroke={ink} strokeWidth=".8" />
      {[1, ...xt.filter(n => n !== 1)].map(n => <text key={n} x={X(n)} y={H - pad.b + 12} textAnchor="middle" fill={ink} fontSize="9">{n}</text>)}
      {hs.map(h => { const p = which === 'v' ? h.v : h.i, c = h.n === 1 ? '#ff8a3d' : '#38bdf8'; return <g key={h.n}><line x1={X(h.n)} x2={X(h.n)} y1={Y(0)} y2={Y(p)} stroke={c} strokeWidth={Math.max(1.6, Math.min(5, 160 / nmax))} />{(p > 8 || h.n === 1) && <text x={X(h.n)} y={Y(p) - 4} textAnchor="middle" fill={light ? '#0f172a' : '#e2e8f0'} fontSize="8.5" fontWeight="700">{p.toFixed(0)}</text>}</g> })}
    </svg>
  )
}
