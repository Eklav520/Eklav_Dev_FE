/* ECE Virtual Labs: analog circuit simulator.
   Modified nodal analysis with trapezoidal companion models for C and L, Newton–Raphson with junction
   limiting for diodes / LEDs / Zeners / BJTs (Ebers–Moll), an ideal op-amp with soft rail clipping and a
   behavioural 555 timer. DC operating point, transient (live) and small-signal AC (Bode) analyses. */
import { buildNets, fmtEng, type Circuit, type Nets, type Part } from './model'
import { partDef, pinsOf, propNum, type Live } from './parts'

/** For readings: under 1 µV there is only the solver's rounding, so a meter shows 0 V. */
export const quiet = (v: number) => (Math.abs(v) < 1e-6 ? 0 : v)

const VT = 0.025852
const GMIN = 1e-9
// Rs: series (bulk) resistance. It keeps the current realistic when a diode or LED is wired straight across a supply.
type Junction = { Is: number; n: number; Rs: number }
const DIODES: Record<string, Junction> = {
  '1N4148': { Is: 2.52e-9, n: 1.752, Rs: 0.57 }, '1N4007': { Is: 7e-9, n: 1.9, Rs: 0.04 }, '1N5819': { Is: 3e-6, n: 1.1, Rs: 0.04 },
}
// Is is raised to make up for the drop across Rs at 10 mA, so a correctly driven LED keeps its usual forward voltage
const ledJunction = (Is: number, n: number, Rs = 10): Junction => ({ Is: Is * Math.exp((0.01 * Rs) / (n * VT)), n, Rs })
const LEDS: Record<string, Junction> = {
  red: ledJunction(1e-19, 1.9), yellow: ledJunction(5e-20, 1.95), green: ledJunction(1e-21, 2), blue: ledJunction(1e-26, 2.2), white: ledJunction(1e-26, 2.2),
}
// output resistance of supplies and shunt of ammeters: negligible normally, gives a finite current in a short circuit
const R_SRC = 1e-3, R_SHUNT = 1e-2

type Mode = 'dc' | 'tran'
type Ctx = {
  mode: Mode; t: number; dt: number; x: Float64Array; scale: number
  G: (a: number, b: number, g: number) => void
  I: (a: number, b: number, i: number) => void        // current i flowing a → b through the device
  A: (r: number, c: number, v: number) => void        // raw matrix entry (node or branch rows)
  B: (r: number, v: number) => void
  v: (node: number) => number
  br: (k: number) => number                           // row of branch k
}
type AcCtx = {
  w: number
  Y: (a: number, b: number, re: number, im: number) => void
  A: (r: number, c: number, re: number, im?: number) => void
  B: (r: number, re: number) => void
  br: (k: number) => number
}
type Dev = {
  part: Part
  nodes: number[]
  branches: number
  nonlinear?: boolean
  stamp: (c: Ctx) => void
  accept?: (c: Ctx) => void
  ac?: (c: AcCtx) => void
  /** current through the part, entering pin 0 */
  current?: (c: Ctx) => number
  /** current flowing INTO the device at each pin (sums to ~0 for parts that do not draw from hidden rails) */
  pins?: (c: Ctx) => number[]
  live?: (c: Ctx) => Live | undefined
  /** branch offset assigned when the matrix is built */
  b0?: number
  input?: boolean
  setProps?: () => void
}

export type Probe = { id: string; label: string; color: string; node: number; pin?: number }
export type PartInfo = { name: string; label: string; v: number | null; i: number | null; p: number | null; extra?: string }

// set when a junction voltage was limited in this Newton iteration (then the solve has not converged yet)
let limited = false
const pnjlim = (vnew: number, vold: number, vt: number, vcrit: number) => {
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
    limited = true
    if (vold > 0) { const arg = 1 + (vnew - vold) / vt; return arg > 0 ? vold + vt * Math.log(arg) : vcrit }
    return vt * Math.log(vnew / vt)
  }
  return vnew
}
// e^x without overflow (linear beyond x = 90; LED models need large exponents)
const expl = (x: number): [number, number] => (x > 90 ? [Math.exp(90) * (1 + x - 90), Math.exp(90)] : [Math.exp(x), Math.exp(x)])

export const waveAt = (p: Part, t: number) => {
  const amp = propNum(p.props, 'amp', 0), f = Math.max(1e-6, propNum(p.props, 'freq', 1)), off = propNum(p.props, 'offset', 0)
  const ph = t * f - Math.floor(t * f)
  switch (p.props.wave) {
    case 'square': return off + (ph < Number(p.props.duty ?? 50) / 100 ? amp : -amp)
    case 'triangle': { const q = (ph + 0.25) % 1; return off + amp * (q < 0.5 ? -1 + 4 * q : 3 - 4 * q) }
    case 'sawtooth': { const q = (ph + 0.5) % 1; return off + amp * (2 * q - 1) }
    default: return off + amp * Math.sin(2 * Math.PI * ph)
  }
}

/* ── dense LU solve (partial pivoting) ── */
const luSolve = (n: number, a: Float64Array, b: Float64Array, cache?: { lu: Float64Array; piv: Int32Array }): Float64Array | null => {
  let lu: Float64Array, piv: Int32Array
  if (cache) ({ lu, piv } = cache)
  else {
    lu = a.slice(); piv = new Int32Array(n)
    for (let k = 0; k < n; k++) {
      let p = k, m = Math.abs(lu[k * n + k])
      for (let i = k + 1; i < n; i++) { const v = Math.abs(lu[i * n + k]); if (v > m) { m = v; p = i } }
      if (m < 1e-18) return null
      piv[k] = p
      if (p !== k) for (let j = 0; j < n; j++) { const t = lu[k * n + j]; lu[k * n + j] = lu[p * n + j]; lu[p * n + j] = t }
      const d = lu[k * n + k]
      for (let i = k + 1; i < n; i++) {
        const f = (lu[i * n + k] /= d)
        if (f !== 0) for (let j = k + 1; j < n; j++) lu[i * n + j] -= f * lu[k * n + j]
      }
    }
    lastLU = { lu, piv }
  }
  const x = b.slice()
  for (let k = 0; k < n; k++) { const p = piv[k]; if (p !== k) { const t = x[k]; x[k] = x[p]; x[p] = t } }
  for (let i = 0; i < n; i++) { let s = x[i]; for (let j = 0; j < i; j++) s -= lu[i * n + j] * x[j]; x[i] = s }
  for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let j = i + 1; j < n; j++) s -= lu[i * n + j] * x[j]; x[i] = s / lu[i * n + i] }
  return x
}
let lastLU: { lu: Float64Array; piv: Int32Array } | null = null

const cSolve = (n: number, re: Float64Array, im: Float64Array, br: Float64Array, bi: Float64Array) => {
  const ar = re.slice(), ai = im.slice(), xr = br.slice(), xi = bi.slice()
  for (let k = 0; k < n; k++) {
    let p = k, m = Math.hypot(ar[k * n + k], ai[k * n + k])
    for (let i = k + 1; i < n; i++) { const v = Math.hypot(ar[i * n + k], ai[i * n + k]); if (v > m) { m = v; p = i } }
    if (m < 1e-20) return null
    if (p !== k) {
      for (let j = 0; j < n; j++) { let t = ar[k * n + j]; ar[k * n + j] = ar[p * n + j]; ar[p * n + j] = t; t = ai[k * n + j]; ai[k * n + j] = ai[p * n + j]; ai[p * n + j] = t }
      let t = xr[k]; xr[k] = xr[p]; xr[p] = t; t = xi[k]; xi[k] = xi[p]; xi[p] = t
    }
    const dr = ar[k * n + k], di = ai[k * n + k], dd = dr * dr + di * di
    for (let i = k + 1; i < n; i++) {
      const nr = ar[i * n + k], ni = ai[i * n + k]
      if (nr === 0 && ni === 0) continue
      const fr = (nr * dr + ni * di) / dd, fi = (ni * dr - nr * di) / dd
      for (let j = k; j < n; j++) {
        const vr = ar[k * n + j], vi = ai[k * n + j]
        ar[i * n + j] -= fr * vr - fi * vi; ai[i * n + j] -= fr * vi + fi * vr
      }
      xr[i] -= fr * xr[k] - fi * xi[k]; xi[i] -= fr * xi[k] + fi * xr[k]
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    let sr = xr[i], si = xi[i]
    for (let j = i + 1; j < n; j++) { const a = ar[i * n + j], b = ai[i * n + j]; sr -= a * xr[j] - b * xi[j]; si -= a * xi[j] + b * xr[j] }
    const dr = ar[i * n + i], di = ai[i * n + i], dd = dr * dr + di * di
    xr[i] = (sr * dr + si * di) / dd; xi[i] = (si * dr - sr * di) / dd
  }
  return { xr, xi }
}

/* ─────────────────────────── devices ─────────────────────────── */

const twoTerm = (part: Part, nodes: number[], g: () => number): Dev => ({
  part, nodes, branches: 0,
  stamp: c => c.G(nodes[0], nodes[1], g()),
  ac: c => c.Y(nodes[0], nodes[1], g(), 0),
  current: c => (c.v(nodes[0]) - c.v(nodes[1])) * g(),
})

/** A burnt part (or a tripped supply): an open circuit in place of the original device. */
const openDevice = (d: Dev): Dev => ({
  part: d.part, nodes: d.nodes, branches: d.branches, b0: d.b0,
  stamp: c => { for (let k = 0; k < d.branches; k++) c.A(c.br(k), c.br(k), 1) },
  ac: c => { for (let k = 0; k < d.branches; k++) c.A(c.br(k), c.br(k), 1) },
  current: () => 0,
  pins: () => d.nodes.map(() => 0),
})

const makeDevice = (part: Part, nodes: number[]): Dev | Dev[] | null => {
  const P = part.props
  const n = (k: string, d = 0) => propNum(P, k, d)
  const [a, b] = nodes
  switch (part.type) {
    case 'resistor': return twoTerm(part, nodes, () => 1 / Math.max(1e-6, n('R', 1e3)))
    case 'lamp': case 'motor': case 'buzzer': {
      const d = twoTerm(part, nodes, () => 1 / Math.max(1e-3, n('R', 100)))
      d.live = c => {
        const i = d.current!(c), r = Math.max(1e-3, n('R', 100))
        if (part.type === 'lamp') return { on: Math.min(1, (i * i * r) / Math.max(1e-6, n('W', 0.5))) }
        if (part.type === 'motor') return { spin: Math.min(1, Math.abs(i) / 0.25) }
        return { on: Math.abs(i) > 5e-3 ? 1 : 0 }
      }
      return d
    }
    case 'switch': case 'button': return twoTerm(part, nodes, () => (part.props.closed ? 1e2 : 1e-10))
    case 'voltmeter': {
      const d = twoTerm(part, nodes, () => 1e-8)
      d.live = c => ({ text: fmtEng(quiet(c.v(a) - c.v(b)), 'V') })
      return d
    }
    case 'ldr': return twoTerm(part, nodes, () => 1 / (2e5 * Math.pow(Math.max(1, n('lux', 300)), -0.77)))
    case 'ntc': return twoTerm(part, nodes, () => {
      const T = n('temp', 25) + 273.15
      return 1 / (Math.max(1, n('R25', 1e4)) * Math.exp(3950 * (1 / T - 1 / 298.15)))
    })
    case 'pot': {
      const [p1, p2, w] = nodes
      const R = () => Math.max(1, n('R', 1e4)), pos = () => Math.min(1, Math.max(0, n('pos', 50) / 100))
      const g1 = () => 1 / Math.max(0.5, R() * pos()), g2 = () => 1 / Math.max(0.5, R() * (1 - pos()))
      return {
        part, nodes, branches: 0,
        stamp: c => { c.G(p1, w, g1()); c.G(w, p2, g2()) },
        ac: c => { c.Y(p1, w, g1(), 0); c.Y(w, p2, g2(), 0) },
        current: c => (c.v(p1) - c.v(w)) * g1(),
        pins: c => { const i1 = (c.v(p1) - c.v(w)) * g1(), i2 = (c.v(p2) - c.v(w)) * g2(); return [i1, i2, -(i1 + i2)] },
      }
    }
    case 'capacitor': {
      const C = () => Math.max(1e-15, n('C', 1e-6))
      let v0 = 0, i0 = 0
      const d: Dev = {
        part, nodes, branches: 0,
        stamp: c => {
          if (c.mode === 'dc') return
          const g = (2 * C()) / c.dt
          c.G(a, b, g); c.I(a, b, -(g * v0 + i0))
        },
        accept: c => {
          const v = c.v(a) - c.v(b)
          if (c.mode === 'dc') { v0 = v; i0 = 0; return }
          const g = (2 * C()) / c.dt
          i0 = g * (v - v0) - i0; v0 = v
        },
        ac: c => c.Y(a, b, 0, c.w * C()),
        current: () => i0,
      }
      ;(d as any).reset = () => { v0 = 0; i0 = 0 }
      return d
    }
    case 'inductor': {
      const Lh = () => Math.max(1e-12, n('L', 1e-3))
      let v0 = 0, i0 = 0
      const d: Dev = {
        part, nodes, branches: 0,
        stamp: c => {
          if (c.mode === 'dc') { c.G(a, b, 1e4); return }
          const g = c.dt / (2 * Lh())
          c.G(a, b, g); c.I(a, b, i0 + g * v0)
        },
        accept: c => {
          const v = c.v(a) - c.v(b)
          if (c.mode === 'dc') { i0 = v * 1e4; v0 = 0; return }
          const g = c.dt / (2 * Lh())
          i0 = i0 + g * (v + v0); v0 = v
        },
        ac: c => c.Y(a, b, 0, c.w > 0 ? -1 / (c.w * Lh()) : -1e12),
        current: () => i0,
      }
      ;(d as any).reset = () => { v0 = 0; i0 = 0 }
      return d
    }
    case 'dc': case 'ac': case 'ammeter': {
      const Rs = part.type === 'ammeter' ? R_SHUNT : R_SRC
      const val = (t: number) => (part.type === 'dc' ? n('V', 0) : part.type === 'ac' ? waveAt(part, t) : 0)
      const d: Dev = {
        part, nodes, branches: 1,
        stamp: c => {
          const k = c.br(0)
          c.A(rowOf(a), k, 1); c.A(rowOf(b), k, -1); c.A(k, rowOf(a), 1); c.A(k, rowOf(b), -1); c.A(k, k, -Rs)
          c.B(k, val(c.mode === 'dc' ? 0 : c.t) * (part.type === 'ammeter' ? 1 : c.scale))
        },
        ac: c => { const k = c.br(0); c.A(rowOf(a), k, 1); c.A(rowOf(b), k, -1); c.A(k, rowOf(a), 1); c.A(k, rowOf(b), -1); c.A(k, k, -Rs); c.B(k, d.input ? 1 : 0) },
        current: c => (part.type === 'ammeter' ? c.x[c.br(0)] : -c.x[c.br(0)]),
        // the branch current leaves node a into the source
        pins: c => [c.x[c.br(0)], -c.x[c.br(0)]],
      }
      if (part.type === 'ammeter') d.live = c => ({ text: fmtEng(c.x[c.br(0)], 'A') })
      return d
    }
    case 'isrc': return {
      part, nodes, branches: 0,
      stamp: c => c.I(b, a, n('I', 0) * c.scale),
      current: () => -n('I', 0),
      pins: c => [-n('I', 0) * c.scale, n('I', 0) * c.scale],
    }
    case 'diode': case 'led': case 'zener': {
      const m = part.type === 'led' ? LEDS[String(P.color)] || LEDS.red : part.type === 'zener' ? { Is: 1e-14, n: 1, Rs: 1 } : DIODES[String(P.model)] || DIODES['1N4007']
      const nVt = m.n * VT, vcrit = nVt * Math.log(nVt / (Math.SQRT2 * m.Is))
      // breakdown term shifted so the diode carries ~5 mA at its rated Zener voltage
      const Vz = part.type === 'zener' ? Math.max(0.5, n('Vz', 5.1)) - nVt * Math.log(5e-3 / m.Is) : 0
      // vd, id, gd: junction voltage (without the drop on Rs), current and conductance
      let vd = 0, gd = 0, id = 0
      const iv = (v: number): [number, number] => {
        const [e, de] = expl(v / nVt)
        let I = m.Is * (e - 1), G = (m.Is * de) / nVt
        if (Vz) { const [er, der] = expl(-(v + Vz) / nVt); I -= m.Is * er; G += (m.Is * der) / nVt }
        return [I, G + 1e-12]
      }
      const d: Dev = {
        part, nodes, branches: 0, nonlinear: true,
        stamp: c => {
          const vt = c.v(a) - c.v(b)
          let v = vt - (m.Rs * (id + gd * (vt - vd))) / (1 + gd * m.Rs)
          v = pnjlim(v, vd, nVt, vcrit)
          if (Vz) { const r = -(v + Vz), r0 = -(vd + Vz); const rl = pnjlim(r, r0, nVt, vcrit); v = -rl - Vz }
          // the node voltages can settle before the junction does (diode straight across a supply)
          if (Math.abs(v - vd) > 1e-5 + 1e-4 * Math.abs(v)) limited = true
          vd = v
          ;[id, gd] = iv(v)
          const k = 1 / (1 + gd * m.Rs)
          c.G(a, b, gd * k); c.I(a, b, (id - gd * v) * k)
        },
        ac: c => c.Y(a, b, gd / (1 + gd * m.Rs), 0),
        current: () => id,
      }
      if (part.type === 'led') d.live = () => ({ on: Math.max(0, Math.min(1, id / 0.012)) })
      ;(d as any).reset = () => { vd = 0; gd = 0; id = 0 }
      return d
    }
    case 'npn': case 'pnp': {
      const [B, C, E] = nodes
      const pol = part.type === 'npn' ? 1 : -1
      const Is = 1e-14, bf = Math.max(1, n('beta', 100)), br = 1
      const vcrit = VT * Math.log(VT / (Math.SQRT2 * Is))
      let vbe = 0, vbc = 0
      let J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], I0 = [0, 0, 0]
      const d: Dev = {
        part, nodes, branches: 0, nonlinear: true,
        stamp: c => {
          let be = pol * (c.v(B) - c.v(E)), bc = pol * (c.v(B) - c.v(C))
          be = pnjlim(be, vbe, VT, vcrit); bc = pnjlim(bc, vbc, VT, vcrit)
          vbe = be; vbc = bc
          const [ebe, debe] = expl(be / VT), [ebc, debc] = expl(bc / VT)
          const ic = Is * (ebe - ebc) - (Is / br) * (ebc - 1)
          const ib = (Is / bf) * (ebe - 1) + (Is / br) * (ebc - 1)
          const gbe = (Is * debe) / VT, gbc = (Is * debc) / VT
          // derivatives w.r.t. Vbe, Vbc
          const dIc_be = gbe, dIc_bc = -gbc - gbc / br
          const dIb_be = gbe / bf + 1e-12, dIb_bc = gbc / br + 1e-12
          // terminal currents into the device: [B, C, E], as functions of node voltages vB, vC, vE
          const dIb = [dIb_be + dIb_bc, -dIb_bc, -dIb_be]
          const dIc = [dIc_be + dIc_bc, -dIc_bc, -dIc_be]
          const dIe = [0, 1, 2].map(k => -(dIb[k] + dIc[k]))
          J = [dIb, dIc, dIe]
          I0 = [pol * ib, pol * ic, -pol * (ib + ic)]
          const v0 = [c.v(B), c.v(C), c.v(E)]
          // linearised around the limited junction voltages
          const lin = [pol * be, pol * bc]
          const vB0 = v0[0], vE0 = vB0 - lin[0], vC0 = vB0 - lin[1]
          const vv = [vB0, vC0, vE0]
          const T = [B, C, E]
          for (let k = 0; k < 3; k++) {
            let rhs = I0[k]
            for (let j = 0; j < 3; j++) { c.A(rowOf(T[k]), rowOf(T[j]), J[k][j]); rhs -= J[k][j] * vv[j] }
            c.B(rowOf(T[k]), -rhs)
          }
        },
        ac: c => {
          const T = [B, C, E]
          for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) c.A(rowOf(T[k]), rowOf(T[j]), J[k][j])
        },
        current: () => I0[1],
        pins: () => [...I0],
      }
      d.live = () => ({ text: `Ic ${fmtEng(I0[1] * pol, 'A')}` })
      ;(d as any).reset = () => { vbe = 0; vbc = 0 }
      return d
    }
    case 'opamp': {
      const [inn, inp, out] = nodes
      const A0 = 1e5
      let fp = A0
      const d: Dev = {
        part, nodes, branches: 1, nonlinear: true,
        stamp: c => {
          const vs = Math.max(1, n('rail', 15) - 1.5) * Math.max(0.05, c.scale)
          const vd = c.v(inp) - c.v(inn)
          const th = Math.tanh((A0 * vd) / vs)
          const f0 = vs * th
          fp = Math.max(1e-6, A0 * (1 - th * th))
          const k = c.br(0)
          c.A(rowOf(out), k, 1)
          c.A(k, rowOf(out), 1); c.A(k, rowOf(inp), -fp); c.A(k, rowOf(inn), fp)
          c.B(k, f0 - fp * vd)
        },
        ac: c => { const k = c.br(0); c.A(rowOf(out), k, 1); c.A(k, rowOf(out), 1); c.A(k, rowOf(inp), -fp); c.A(k, rowOf(inn), fp) },
        current: c => -c.x[c.br(0)],
        // the inputs draw no current; the output current comes from the (hidden) supply rails
        pins: c => [0, 0, c.x[c.br(0)]],
      }
      return d
    }
    case 'ic555': {
      const [dis, thr, trig, out, ctrl, vcc, rst, gnd] = nodes
      let q = 0, vh = 0
      const d: Dev = {
        part, nodes, branches: 0,
        stamp: c => {
          c.G(vcc, ctrl, 1 / 5e3); c.G(ctrl, gnd, 1 / 1e4); c.G(vcc, gnd, 1 / 1e4); c.G(rst, vcc, 1 / 1e5)
          c.G(out, gnd, 1 / 10); c.I(gnd, out, (q * vh) / 10)
          c.G(dis, gnd, q ? 1e-10 : 1 / 10)
        },
        accept: c => {
          const g = c.v(gnd), vc = c.v(ctrl) - g
          vh = Math.max(0, c.v(vcc) - g - 1.5)
          if (c.v(rst) - g < 0.7) q = 0
          else if (c.v(trig) - g < vc / 2) q = 1
          else if (c.v(thr) - g > vc) q = 0
        },
        ac: c => { c.Y(vcc, ctrl, 1 / 5e3, 0); c.Y(ctrl, gnd, 1 / 1e4, 0); c.Y(vcc, gnd, 1 / 1e4, 0); c.Y(out, gnd, 0.1, 0); c.Y(dis, gnd, q ? 1e-10 : 0.1, 0) },
        live: () => ({ text: q ? 'OUT HIGH' : 'OUT LOW' }),
        pins: c => {
          const T = [dis, thr, trig, out, ctrl, vcc, rst, gnd], cur: number[] = new Array(8).fill(0)
          const at = (k: number) => c.v(T[k])
          const g = (pk: number, qk: number, gg: number) => { const i = gg * (at(pk) - at(qk)); cur[pk] += i; cur[qk] -= i }
          g(5, 4, 1 / 5e3); g(4, 7, 1 / 1e4); g(5, 7, 1 / 1e4); g(6, 5, 1 / 1e5); g(3, 7, 1 / 10); g(0, 7, q ? 1e-10 : 1 / 10)
          // internal output driver: current q·vh/10 enters at GND and leaves at OUT
          cur[7] += (q * vh) / 10; cur[3] -= (q * vh) / 10
          return cur
        },
      }
      ;(d as any).reset = () => { q = 0; vh = 0 }
      return d
    }
    default: return null
  }
}
// node index → matrix row (ground is -1); set per simulator before stamping
let rowOf = (node: number) => node - 1

/* ─────────────────────────── simulator ─────────────────────────── */

export class AnalogSim {
  devs: Dev[] = []
  N = 0                     // non-ground nodes
  size = 0
  x = new Float64Array(0)
  t = 0
  warnings: string[] = []
  error = ''
  probes: Probe[] = []
  nodeOfNet: number[] = []
  pinNode: Record<string, number[]> = {}
  wireNet: Record<string, number> = {}
  linear = true
  private cache: { a: Float64Array; lu: { lu: Float64Array; piv: Int32Array } } | null = null
  private srcFreqs: number[] = []

  /** broken: ids of burnt parts / tripped supplies, simulated as open circuits.
      nets: how the pins are joined (worked out from the schematic by default; the breadboard brings its own) */
  constructor(public circuit: Circuit, broken: string[] = [], nets: Nets = buildNets(circuit, pinsOf)) {
    const parts = circuit.parts.filter(p => partDef(p.type).kit === 'analog')
    // ground: every net touching a Ground part; otherwise the − of the first source
    const groundNets = new Set<number>()
    parts.filter(p => p.type === 'ground').forEach(p => groundNets.add(nets.pinNet[p.id][0]))
    if (!groundNets.size) {
      const src = parts.find(p => ['dc', 'ac', 'isrc'].includes(p.type))
      if (src) { groundNets.add(nets.pinNet[src.id][1]); this.warnings.push('No Ground in the circuit: the negative terminal of the first source is used as 0 V. Add a Ground part.') }
    }
    let next = 1
    this.nodeOfNet = Array.from({ length: nets.count }, (_, i) => (groundNets.has(i) ? 0 : next++))
    this.N = next - 1
    this.wireNet = nets.wireNet
    for (const p of parts) this.pinNode[p.id] = nets.pinNet[p.id].map(i => this.nodeOfNet[i])
    for (const p of parts) {
      if (p.type === 'ground' || p.type === 'probe') continue
      const d = makeDevice(p, this.pinNode[p.id])
      if (!d) continue
      ;(Array.isArray(d) ? d : [d]).forEach(x => this.devs.push(x))
      if (p.type === 'ac') this.srcFreqs.push(propNum(p.props, 'freq', 1e3))
    }
    // unconnected pins
    const used = new Map<number, number>()
    // a probe only listens: a pin with nothing but a probe on it is still open
    parts.filter(p => p.type !== 'probe').forEach(p => this.pinNode[p.id].forEach(nd => used.set(nd, (used.get(nd) || 0) + 1)))
    const loose = parts.filter(p => p.type !== 'probe' && p.type !== 'ground' && this.pinNode[p.id].some((nd, i) => nd !== 0 && used.get(nd) === 1 && !(p.type === 'ic555' && ['CTRL', 'RST', 'DIS'].includes(pinsOf(p.type)[i].name))))
    if (loose.length) this.warnings.push(`Open circuit: ${loose.slice(0, 4).map(p => p.name).join(', ')}${loose.length > 4 ? '…' : ''} ${loose.length > 1 ? 'have' : 'has'} a pin that is not connected to another part, so no current can flow through it. Add the missing part or wire.`)
    this.probes = parts.filter(p => p.type === 'probe').map(p => ({
      id: p.id, label: String(p.props.label || p.name), color: String(p.props.color || 'yellow'), node: this.pinNode[p.id][0],
    }))
    let br = 0
    for (const d of this.devs) { d.b0 = br; br += d.branches }
    this.size = this.N + br
    this.x = new Float64Array(this.size)
    broken.forEach(id => this.breakPart(id))
    this.linear = !this.devs.some(d => d.nonlinear || d.part.type === 'ic555')
    if (!this.devs.length) this.error = 'Add some components and connect them with wires.'
  }

  /** Smallest period among AC sources (seconds), or 0 for DC circuits. */
  get period() { return this.srcFreqs.length ? 1 / Math.max(...this.srcFreqs) : 0 }
  get slowPeriod() { return this.srcFreqs.length ? 1 / Math.min(...this.srcFreqs) : 0 }
  get has555() { return this.devs.some(d => d.part.type === 'ic555') }

  v = (node: number) => (node <= 0 ? 0 : this.x[node - 1])

  private ctx(mode: Mode, t: number, dt: number, x: Float64Array, a: Float64Array, b: Float64Array, scale = 1, dev?: Dev): Ctx {
    const n = this.size
    const A = (r: number, c: number, v: number) => { if (r >= 0 && c >= 0) a[r * n + c] += v }
    return {
      mode, t, dt, x, scale,
      A, B: (r, v) => { if (r >= 0) b[r] += v },
      G: (p, q, g) => { const i = p - 1, j = q - 1; A(i, i, g); A(j, j, g); A(i, j, -g); A(j, i, -g) },
      I: (p, q, cur) => { if (p > 0) b[p - 1] -= cur; if (q > 0) b[q - 1] += cur },
      v: nd => (nd <= 0 ? 0 : x[nd - 1]),
      br: k => this.N + (dev?.b0 ?? 0) + k,
    }
  }

  /** One Newton solve at time t (dc or one transient step). Returns false when it does not converge. */
  private solve(mode: Mode, t: number, dt: number, scale = 1, maxIt = 80): boolean {
    rowOf = nd => nd - 1
    const n = this.size
    if (!n) return true
    let x = this.x.slice()
    const a = new Float64Array(n * n), b = new Float64Array(n)
    for (let it = 0; it < maxIt; it++) {
      a.fill(0); b.fill(0)
      limited = false
      for (let i = 0; i < this.N; i++) a[i * n + i] += GMIN
      for (const d of this.devs) d.stamp(this.ctx(mode, t, dt, x, a, b, scale, d))
      let nx: Float64Array | null
      if (this.linear && mode === 'tran' && this.cache && sameMatrix(this.cache.a, a)) nx = luSolve(n, a, b, this.cache.lu)
      else {
        nx = luSolve(n, a, b)
        if (nx && this.linear && mode === 'tran' && lastLU) this.cache = { a: a.slice(), lu: lastLU }
      }
      if (!nx || nx.some(v => !isFinite(v))) return false
      let ok = !limited
      for (let i = 0; i < n; i++) if (Math.abs(nx[i] - x[i]) > 1e-6 + 1e-4 * Math.abs(nx[i])) { ok = false; break }
      x = nx
      if (this.linear || (ok && it > 0)) { this.x = x; return true }
    }
    this.x = x
    return false
  }

  private accept(mode: Mode, t: number, dt: number) {
    const a = new Float64Array(0), b = new Float64Array(0)
    for (const d of this.devs) d.accept?.(this.ctx(mode, t, dt, this.x, a, b, 1, d))
  }

  /** DC operating point (capacitors open, inductors shorted). Source stepping if plain Newton fails. */
  operatingPoint(): boolean {
    this.x = new Float64Array(this.size)
    let ok = this.solve('dc', 0, 1)
    if (!ok) {
      this.x = new Float64Array(this.size)
      ok = true
      for (const s of [0.1, 0.25, 0.5, 0.75, 0.9, 1]) ok = this.solve('dc', 0, 1, s, 120) && ok
    }
    this.accept('dc', 0, 1)
    this.t = 0
    return ok
  }

  /** Power-on start: every capacitor empty, every inductor without current. */
  zeroState() {
    this.x = new Float64Array(this.size)
    this.devs.forEach(d => (d as any).reset?.())
    this.t = 0
  }

  /** One transient step of dt; halves the step when Newton struggles. */
  step(dt: number): boolean {
    const x0 = this.x.slice()
    if (this.solve('tran', this.t + dt, dt)) { this.t += dt; this.accept('tran', this.t, dt); return true }
    this.x = x0
    const h = dt / 4
    for (let i = 0; i < 4; i++) {
      const ok = this.solve('tran', this.t + h, h, 1, 150)
      this.t += h; this.accept('tran', this.t, h)
      if (!ok && i === 3) { this.cache = null; return false }
    }
    this.cache = null
    return true
  }

  /** The part has failed: from now on it is an open circuit. */
  breakPart(id: string) {
    this.devs = this.devs.map(d => (d.part.id === id ? openDevice(d) : d))
    this.cache = null
  }

  /** Changing a value while running (sliders, switches): parts read their props live; drop the cached matrix. */
  touch() { this.cache = null }

  probeValues(): number[] { return this.probes.map(p => this.v(p.node)) }

  private devCtx(d: Dev) { return this.ctx('tran', this.t, 1, this.x, new Float64Array(0), new Float64Array(0), 1, d) }

  liveOf(partId: string): Live | undefined {
    const d = this.devs.find(x => x.part.id === partId)
    return d?.live?.(this.devCtx(d))
  }

  info(part: Part): PartInfo | null {
    const nodes = this.pinNode[part.id]
    if (!nodes) return null
    const def = partDef(part.type)
    const d = this.devs.find(x => x.part.id === part.id)
    const v = nodes.length >= 2 ? this.v(nodes[0]) - this.v(nodes[1]) : nodes.length ? this.v(nodes[0]) : null
    const i = d?.current ? d.current(this.devCtx(d)) : null
    const pins = def.pins.map((p, k) => `${p.name}: ${fmtEng(this.v(nodes[k]), 'V')}`).join(' · ')
    return { name: part.name, label: def.label, v, i, p: v != null && i != null && nodes.length === 2 ? v * i : null, extra: nodes.length > 2 ? pins : undefined }
  }

  /** Current flowing into each pin of a part (null when the part has no simulated device). */
  pinCurrents(partId: string): number[] | null {
    const d = this.devs.find(x => x.part.id === partId)
    if (!d) return null
    const c = this.devCtx(d)
    if (d.pins) return d.pins(c)
    if (d.current && d.nodes.length === 2) { const i = d.current(c); return [i, -i] }
    return null
  }

  netVoltage(net: number) { return this.v(this.nodeOfNet[net] ?? 0) }

  /** Small-signal frequency response from the input source (the first function generator) to every probe. */
  acSweep(fmin: number, fmax: number, points = 80): { f: number[]; series: { label: string; color: string; db: number[]; phase: number[] }[]; input: string } | null {
    const src = this.devs.find(d => d.part.type === 'ac') || this.devs.find(d => d.part.type === 'dc')
    if (!src || !this.probes.length) return null
    if (!this.operatingPoint()) return null
    this.devs.forEach(d => (d.input = d === src))
    rowOf = nd => nd - 1
    const n = this.size
    const f: number[] = [], series = this.probes.map(p => ({ label: p.label, color: p.color, db: [] as number[], phase: [] as number[] }))
    for (let i = 0; i < points; i++) {
      const fr = fmin * Math.pow(fmax / fmin, i / (points - 1))
      const w = 2 * Math.PI * fr
      const re = new Float64Array(n * n), im = new Float64Array(n * n), br = new Float64Array(n), bi = new Float64Array(n)
      for (let k = 0; k < this.N; k++) re[k * n + k] += GMIN
      for (const d of this.devs) {
        const A = (r: number, c: number, vr: number, vi = 0) => { if (r >= 0 && c >= 0) { re[r * n + c] += vr; im[r * n + c] += vi } }
        d.ac?.({
          w, A,
          Y: (p, q, gr, gi) => { const a = p - 1, b = q - 1; A(a, a, gr, gi); A(b, b, gr, gi); A(a, b, -gr, -gi); A(b, a, -gr, -gi) },
          B: (r, v) => { if (r >= 0) br[r] += v },
          br: k => this.N + (d.b0 ?? 0) + k,
        })
      }
      const s = cSolve(n, re, im, br, bi)
      f.push(fr)
      this.probes.forEach((p, k) => {
        const vr = p.node > 0 && s ? s.xr[p.node - 1] : 0, vi = p.node > 0 && s ? s.xi[p.node - 1] : 0
        const mag = Math.hypot(vr, vi)
        series[k].db.push(20 * Math.log10(Math.max(1e-12, mag)))
        series[k].phase.push((Math.atan2(vi, vr) * 180) / Math.PI)
      })
    }
    this.devs.forEach(d => (d.input = false))
    return { f, series, input: src.part.name }
  }
}

const sameMatrix = (a: Float64Array, b: Float64Array) => {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}
