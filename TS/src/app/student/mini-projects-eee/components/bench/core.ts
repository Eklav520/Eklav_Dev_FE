/* Shared core of the guided benches (Control Systems, Power Systems, Measurements, and the synchronous /
   single-phase / universal machine experiments). Each experiment is one BenchDef: what the student can set,
   how the instruments respond, which theory value the readings are checked against, graphs and questions.
   Readings come from a simulation of the apparatus; theory values come from the textbook formula. */
import type { ReactNode } from 'react'
import type { EeeExperiment } from '../experiments'
import type { Graph, PAnswer, PCtl, PReading } from '../pe/engine'

export type Vals = Record<string, number>
export interface Meter { k: string; label: string; sym: string; unit: string; dp: number; ico: string }
export interface Col { k: string; label: string; unit?: string; dp: number; src: 'in' | 'out'; derived?: boolean; labels?: string[] }
export interface BenchDef {
  exp: EeeExperiment
  topic: string
  name: string
  ctls: PCtl[]
  init: Vals
  /** the quantity the student varies; span = how far readings must be spread (0 = not checked) */
  sweep: { k: string; label: string; unit: string; span: number }
  solve: (v: Vals) => Vals
  /** measured value `m` is compared with theory `value`; floor avoids dividing by a value near zero */
  theory: (v: Vals, o: Vals) => { m: string; label: string; value: number; unit: string; formula: string; floor?: number }
  tol?: number              // allowed difference, % (default 3)
  need?: number             // readings asked for (default 5)
  meters: Meter[]
  cols: Col[]
  graphs: (v: Vals, rows: PReading[], on: boolean) => Graph[]
  /** the first graph is a time plot: its cursor runs over this x-range while the bench is on */
  anim?: (v: Vals) => number
  summary: (v: Vals, o: Vals) => [string, string][]
  answers: (v: Vals, o: Vals) => PAnswer[]
  checks?: (rows: PReading[]) => { label: string; ok: boolean }[]
  verdict: string
  warn?: (v: Vals, o: Vals) => string[]
  diagram: (v: Vals, o: Vals, on: boolean) => ReactNode
  model: string
}

/** stands for "grows without limit / never operates"; survives saving as JSON, unlike Infinity */
export const INF = 1e30
export const fmt = (n: number | null | undefined, d = 2) => (n === null || n === undefined || !Number.isFinite(n) ? '—' : Math.abs(n) >= INF / 10 ? '∞' : n.toFixed(d))
export const errOf = (m: number, th: number, floor = 1e-9) => (!Number.isFinite(m) || !Number.isFinite(th) ? NaN : m === th ? 0 : Math.min(999, (Math.abs(m - th) / Math.max(Math.abs(th), floor)) * 100))

const cache = new WeakMap<BenchDef, Map<string, Vals>>()
export function solveBench(d: BenchDef, v: Vals): Vals {
  let c = cache.get(d); if (!c) { c = new Map(); cache.set(d, c) }
  const key = JSON.stringify(v), hit = c.get(key); if (hit) return hit
  const o = { ...d.solve(v) }, t = d.theory(v, o)
  o.th = t.value; o.err = errOf(o[t.m], t.value, t.floor)
  if (c.size > 300) c.delete(c.keys().next().value as string)
  c.set(key, o); return o
}
export function benchChecks(d: BenchDef, rows: PReading[], answers: PAnswer[], right: (a: PAnswer) => boolean) {
  const tol = d.tol ?? 3, need = d.need ?? 5, xs = rows.map(r => r.in[d.sweep.k])
  const comp = rows.filter(r => r.out.err !== null && Number.isFinite(r.out.err)), good = comp.filter(r => r.out.err <= tol)
  const u = d.sweep.unit ? (d.sweep.unit === '°' ? '°' : ` ${d.sweep.unit}`) : ''
  const list = [{ label: `Record at least ${need} readings`, ok: rows.length >= need }]
  if (d.sweep.span) list.push({ label: `Vary the ${d.sweep.label.toLowerCase()} over at least ${d.sweep.span}${u}`, ok: xs.length > 0 && Math.max(...xs) - Math.min(...xs) >= d.sweep.span - 1e-9 })
  list.push({ label: `Measured values agree with theory (±${tol} %) for 3 readings`, ok: good.length >= 3 })
  list.push(...(d.checks?.(rows) || []))
  answers.slice(0, 2).forEach(a => list.push({ label: `Calculate ${a.label}`, ok: right(a) }))
  const worst = good.length ? Math.max(...good.map(r => r.out.err)) : 0
  const verdict = good.length >= 3 ? { ok: true, text: `${d.verdict} Measured and theoretical values agree within ${worst.toFixed(2)} % for ${good.length} readings.` }
    : comp.length - good.length >= 2 ? { ok: false, text: `Some readings differ from theory by more than ${tol} %. Check the settings, and whether the formula’s assumptions hold there.` } : null
  return { list, verdict }
}

/* ── small helpers used by the experiments ── */
export const PI = Math.PI, D2R = PI / 180, R2D = 180 / PI
export const ctl = (k: string, label: string, unit: string, min: number, max: number, step: number, show?: PCtl['show']): PCtl => ({ k, label, unit, min, max, step, show })
export const pick = (k: string, label: string, unit: string, opts: number[], show?: PCtl['show']): PCtl => ({ k, label, unit, min: opts[0], max: opts[opts.length - 1], step: 1, opts, show })
export const choice = (k: string, label: string, labels: string[], show?: PCtl['show']): PCtl => ({ k, label, unit: '', min: 0, max: labels.length - 1, step: 1, opts: labels.map((_, i) => i), labels, show })
export const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
export const ans = (k: string, label: string, unit: string, value: number, steps: string[], tol = 0.03): PAnswer => ({ k, label, unit, value, tol, steps })
export const pts = (rows: PReading[], x: (r: PReading) => number, y: (r: PReading) => number): [number, number][] => rows.map(r => [x(r), y(r)] as [number, number]).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[1]) < INF / 10)
export const C = { or: '#ff8a3d', cy: '#38bdf8', gr: '#4ade80', ye: '#facc15', ma: '#e879f9', vi: '#a78bfa', re: '#f87171', mu: 'rgba(148,163,184,.65)' }

/* complex numbers as [re, im] */
export type Cx = [number, number]
export const cx = (re: number, im = 0): Cx => [re, im]
export const pol = (m: number, rad: number): Cx => [m * Math.cos(rad), m * Math.sin(rad)]
export const add = (a: Cx, b: Cx): Cx => [a[0] + b[0], a[1] + b[1]]
export const subC = (a: Cx, b: Cx): Cx => [a[0] - b[0], a[1] - b[1]]
export const mul = (a: Cx, b: Cx): Cx => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
export const div = (a: Cx, b: Cx): Cx => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] }
export const scl = (a: Cx, k: number): Cx => [a[0] * k, a[1] * k]
export const conj = (a: Cx): Cx => [a[0], -a[1]]
export const abs = (a: Cx) => Math.hypot(a[0], a[1])
export const arg = (a: Cx) => Math.atan2(a[1], a[0])
export const sqrtC = (a: Cx): Cx => pol(Math.sqrt(abs(a)), arg(a) / 2)
export const coshC = (a: Cx): Cx => [Math.cosh(a[0]) * Math.cos(a[1]), Math.sinh(a[0]) * Math.sin(a[1])]
export const sinhC = (a: Cx): Cx => [Math.sinh(a[0]) * Math.cos(a[1]), Math.cosh(a[0]) * Math.sin(a[1])]
/** solve A x = b (complex, partial pivoting) */
export function solveC(A: Cx[][], b: Cx[]): Cx[] {
  const n = b.length, M = A.map((r, i) => [...r, b[i]] as Cx[])
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (abs(M[r][i]) > abs(M[p][i])) p = r
    ;[M[i], M[p]] = [M[p], M[i]]
    for (let r = 0; r < n; r++) if (r !== i) { const k = div(M[r][i], M[i][i]); for (let c = i; c <= n; c++) M[r][c] = subC(M[r][c], mul(k, M[i][c])) }
  }
  return M.map((r, i) => div(r[n], r[i]))
}

/* ── linear systems in the time domain ── */
/** Response of num(s)/den(s) (descending powers, proper) to u(t), by fourth-order Runge–Kutta. Stops at |y| > lim. */
export function simTF(num: number[], den: number[], u: (t: number) => number, T: number, N = 800, lim = Infinity): [number, number][] {
  const a0 = den[0], n = den.length - 1, a = den.slice(1).map(x => x / a0)
  const b = [...Array(n + 1 - num.length).fill(0), ...num].map(x => x / a0), d = b[0]
  const c = a.map((ai, i) => b[i + 1] - d * ai)       // output row for states ordered highest derivative first
  const y = (x: ArrayLike<number>, ut: number) => { let r = d * ut; for (let i = 0; i < n; i++) r += c[i] * x[i]; return r }
  const bound = 2 * Math.max(...a.map((ai, i) => Math.abs(ai) ** (1 / (i + 1))), 1e-9)
  const dt = T / N, sub = Math.min(400, Math.max(1, Math.ceil((dt * bound) / 0.5))), h = dt / sub
  /* fixed buffers: this loop runs up to a few hundred thousand times */
  const x = new Float64Array(n), q = new Float64Array(n), k = [0, 1, 2, 3].map(() => new Float64Array(n))
  const f = (src: Float64Array, ut: number, to: Float64Array) => { let r = ut; for (let i = 0; i < n; i++) r -= a[i] * src[i]; for (let i = n - 1; i > 0; i--) to[i] = src[i - 1]; to[0] = r }
  const step = (kk: Float64Array, by: number) => { for (let i = 0; i < n; i++) q[i] = x[i] + by * kk[i] }
  const out: [number, number][] = [[0, y(x, u(0))]]
  for (let m = 0; m < N; m++) {
    for (let p = 0; p < sub; p++) {
      const t = m * dt + p * h, um = u(t + h / 2)
      f(x, u(t), k[0]); step(k[0], h / 2); f(q, um, k[1]); step(k[1], h / 2); f(q, um, k[2]); step(k[2], h); f(q, u(t + h), k[3])
      for (let i = 0; i < n; i++) x[i] += (h / 6) * (k[0][i] + 2 * k[1][i] + 2 * k[2][i] + k[3][i])
    }
    const yy = y(x, u((m + 1) * dt)); out.push([(m + 1) * dt, yy])
    if (!Number.isFinite(yy) || Math.abs(yy) > lim) break
  }
  return out
}
/** Drive num/den with sin ωt, wait for steady state, and measure gain and phase (deg) as a scope would. */
export function sineTest(num: number[], den: number[], w: number, settle: number) {
  const P = (2 * PI) / w, n0 = Math.ceil(settle / P), per = 100, tot = (n0 + 2) * P
  const y = simTF(num, den, t => Math.sin(w * t), tot, (n0 + 2) * per).slice(n0 * per)
  let s = 0, c = 0; for (let i = 0; i < per; i++) { s += y[i][1] * Math.sin(w * y[i][0]); c += y[i][1] * Math.cos(w * y[i][0]) }
  s *= 2 / per; c *= 2 / per
  return { gain: Math.hypot(s, c), phase: Math.atan2(c, s) * R2D, wave: y.map(([t, yy]) => [t - n0 * P, yy, Math.sin(w * t)] as [number, number, number]) }
}
export const tfAt = (num: number[], den: number[], w: number): Cx => { const ev = (p: number[]) => p.reduce<Cx>((a, k) => add(mul(a, [0, w]), [k, 0]), [0, 0]); return div(ev(num), ev(den)) }
/** roots of s³ + a s² + b s + c; complex pair last */
export function cubic(a: number, b: number, c: number): Cx[] {
  const q = b / 3 - (a * a) / 9, r = (a * b) / 6 - c / 2 - (a * a * a) / 27, D = q * q * q + r * r
  if (D > 1e-12) {
    const s = Math.cbrt(r + Math.sqrt(D)), t = Math.cbrt(r - Math.sqrt(D)), re = -(s + t) / 2 - a / 3, im = (Math.sqrt(3) / 2) * Math.abs(s - t)
    return [[s + t - a / 3, 0], [re, im], [re, -im]]
  }
  const m = Math.sqrt(Math.max(0, -q)), th = m < 1e-12 ? 0 : Math.acos(Math.max(-1, Math.min(1, r / (m * m * m))))
  return [0, 1, 2].map(k => 2 * m * Math.cos((th + 2 * PI * k) / 3) - a / 3).sort((x, y) => x - y).map(x => [x, 0] as Cx)
}
