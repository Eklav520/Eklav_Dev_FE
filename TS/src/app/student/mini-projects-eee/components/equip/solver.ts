/* Equipment bench: the circuit that the student has really wired, solved as an electrical network.
   Every terminal is a node, every patch cord a tiny resistance, every machine its equivalent circuit at the
   present speed. So any connection works the way it would on the bench — also the wrong ones. */
import { DC, IM, TF, kphi } from '../machines/engine'

export type Kind = 'sup3' | 'sup1' | 'dcs' | 'sw1' | 'sw3' | 'am' | 'vm' | 'wm' | 'rheo' | 'starter' | 'im3' | 'im1' | 'dcm' | 'alt' | 'tf' | 'brake' | 'lamp' | 'lamp3' | 'ind' | 'cap'
export interface Item { id: string; k: Kind; x: number; y: number; p: Record<string, number> }
/** a = "itemId.terminal" */
export interface Cable { id: string; a: string; b: string }
export interface Setup { items: Item[]; cables: Cable[] }

export const TERMS: Record<Kind, string[]> = {
  sup3: ['R', 'Y', 'B', 'N'], sup1: ['P', 'N'], dcs: ['+', '−'], sw1: ['1', '2'], sw3: ['1', '3', '5', '2', '4', '6'], am: ['1', '2'], vm: ['1', '2'], wm: ['M', 'L', 'C', 'V'],
  rheo: ['1', '2'], starter: ['L', 'F', 'A'], im3: ['U', 'V', 'W', 'shaft'], im1: ['P', 'N', 'shaft'], dcm: ['A1', 'A2', 'F1', 'F2', 'shaft'], alt: ['U', 'V', 'W', 'N', 'F1', 'F2', 'shaft'],
  tf: ['H1', 'H2', 'L1', 'L2'], brake: ['shaft'], lamp: ['1', '2'], lamp3: ['R', 'Y', 'B', 'N'], ind: ['1', '2'], cap: ['1', '2'],
}
const ROTOR: Kind[] = ['im3', 'im1', 'dcm', 'alt']
const SRC: Kind[] = ['sup3', 'sup1', 'dcs']

/* ── complex numbers ── */
type C = [number, number]
const cx = (r: number, i = 0): C => [r, i], add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]], sub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]]
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], conj = (a: C): C => [a[0], -a[1]], abs = (a: C) => Math.hypot(a[0], a[1])
const div = (a: C, b: C): C => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] }
const par = (a: C, b: C) => div(mul(a, b), add(a, b)), scl = (a: C, k: number): C => [a[0] * k, a[1] * k], pol = (r: number, deg: number): C => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)]
const ONE = cx(1), AA = pol(1, 120), A2 = pol(1, -120)

/* ── machine data that the other experiments also use ── */
const SP = { R1: 8.8, X1: 12.2, R2: 18, X2: 9.27, Xm: 292, Pc: 24, Pf: 13, V: 230 }
const AL = { Ra: 0.9, kSC: 7.7 }
const occ = (i: number) => (720 * i) / (0.735 + i) / Math.sqrt(3)                     // phase volts at 1500 rpm
const XS = Math.sqrt((occ(1) / AL.kSC) ** 2 - AL.Ra ** 2)
const ALT_RF = 200
const WS = (2 * Math.PI * 1500) / 60

/* ── live state ── */
export interface Rotor { w: number }
export interface State {
  t: number
  rot: Record<string, Rotor>
  stud: Record<string, number>         // starter handle, 0…1
  heat: Record<string, number>         // seconds that a supply has been overloaded
  trip: { title: string; why: string; fix: string; id?: string } | null
  sat: Record<string, number>
  kField: Record<string, number>       // last field current of each DC machine and alternator
}
export const freshState = (): State => ({ t: 0, rot: {}, stud: {}, heat: {}, trip: null, sat: {}, kField: {} })
export interface Out {
  /** what each instrument or machine shows */
  val: Record<string, Record<string, number>>
  /** current in each cable, positive from a to b (for AC: in the direction in which the power flows) */
  cur: Record<string, number>
  live: boolean
  notes: string[]
}

/* ── islands: everything that is joined by conductors ── */
const LINKS: Record<Kind, string[][]> = {
  sup3: [['R', 'Y', 'B', 'N']], sup1: [['P', 'N']], dcs: [['+', '−']], sw1: [['1', '2']], sw3: [['1', '2'], ['3', '4'], ['5', '6']], am: [['1', '2']], vm: [['1', '2']], wm: [['M', 'L'], ['C', 'V']], rheo: [['1', '2']],
  starter: [['L', 'F', 'A']], im3: [['U', 'V', 'W']], im1: [['P', 'N']], dcm: [['A1', 'A2'], ['F1', 'F2']], alt: [['U', 'V', 'W', 'N'], ['F1', 'F2']], tf: [['H1', 'H2', 'L1', 'L2']], brake: [], lamp: [['1', '2']], lamp3: [['R', 'Y', 'B', 'N']], ind: [['1', '2']], cap: [['1', '2']],
}
class Sets { p = new Map<string, string>(); find(a: string): string { let r = this.p.get(a) ?? a; while (r !== (this.p.get(r) ?? r)) r = this.p.get(r) ?? r; this.p.set(a, r); return r } join(a: string, b: string) { const x = this.find(a), y = this.find(b); if (x !== y) this.p.set(x, y) } }
function islands(s: Setup, closed = false) {
  const u = new Sets()
  s.items.forEach(i => { if (closed && (i.k === 'sw1' || i.k === 'sw3') && !i.p.on) return; LINKS[i.k].forEach(g => g.slice(1).forEach(t => u.join(`${i.id}.${g[0]}`, `${i.id}.${t}`))) })
  s.cables.forEach(c => { if (!c.a.endsWith('.shaft')) u.join(c.a, c.b) })
  return u
}
const other = (s: Setup, term: string) => s.cables.filter(c => c.a === term || c.b === term).map(c => (c.a === term ? c.b : c.a))
/** machines and brakes on one shaft move together */
function shafts(s: Setup) {
  const u = new Sets(); s.cables.forEach(c => { if (c.a.endsWith('.shaft')) u.join(c.a, c.b) })
  const g = new Map<string, Item[]>(); s.items.filter(i => TERMS[i.k].includes('shaft')).forEach(i => { const r = u.find(`${i.id}.shaft`); g.set(r, [...(g.get(r) || []), i]) })
  return [...g.values()].filter(a => a.some(i => ROTOR.includes(i.k)))
}

/* ── network solution (nodal analysis, complex) ── */
interface Net { v: Map<string, C>; on: boolean }
function gauss(G: Float64Array, H: Float64Array, br: Float64Array, bi: Float64Array, n: number) {
  for (let k = 0; k < n; k++) {
    let p = k, m = 0; for (let i = k; i < n; i++) { const q = Math.abs(G[i * n + k]) + Math.abs(H[i * n + k]); if (q > m) { m = q; p = i } }
    if (p !== k) { for (let j = k; j < n; j++) { const a = k * n + j, b = p * n + j; let t = G[a]; G[a] = G[b]; G[b] = t; t = H[a]; H[a] = H[b]; H[b] = t } let t = br[k]; br[k] = br[p]; br[p] = t; t = bi[k]; bi[k] = bi[p]; bi[p] = t }
    const a = G[k * n + k], b = H[k * n + k], d = a * a + b * b
    for (let i = k + 1; i < n; i++) {
      const c = G[i * n + k], e = H[i * n + k]; if (c === 0 && e === 0) continue
      const fr = (c * a + e * b) / d, fi = (e * a - c * b) / d
      for (let j = k; j < n; j++) { const x = G[k * n + j], y = H[k * n + j]; if (x === 0 && y === 0) continue; G[i * n + j] -= fr * x - fi * y; H[i * n + j] -= fr * y + fi * x }
      br[i] -= fr * br[k] - fi * bi[k]; bi[i] -= fr * bi[k] + fi * br[k]
    }
  }
  for (let k = n - 1; k >= 0; k--) { let x = br[k], y = bi[k]; for (let j = k + 1; j < n; j++) { x -= G[k * n + j] * br[j] - H[k * n + j] * bi[j]; y -= G[k * n + j] * bi[j] + H[k * n + j] * br[j] } const a = G[k * n + k], b = H[k * n + k], d = a * a + b * b; br[k] = (x * a + y * b) / d; bi[k] = (y * a - x * b) / d }
}
const WIRE_R = 0.002, SRC_R = 0.02, AM_R = 0.005, VM_R = 1e6
export const lampR = (p: Record<string, number>) => (p.kw > 0 ? (p.v * p.v) / (p.kw * 1000) : Infinity)
const im3Z = (s: number, k: number) => { const q = Math.abs(s) < 1e-5 ? 1e-5 : s, zm = par(cx(IM.Rc), cx(0, IM.Xm * k)), z2 = cx(IM.R2 / q, IM.X2 * k); return { z: add(cx(IM.R1, IM.X1 * k), par(zm, z2)), zm, z2 } }
const im1Z = (s: number) => { const q = Math.abs(s) < 1e-5 ? 1e-5 : s, m = cx(0, SP.Xm / 2), b = (x: number) => { const r = SP.R2 / (2 * x); return div(mul(m, cx(r, SP.X2 / 2)), cx(r, (SP.X2 + SP.Xm) / 2)) }; const f = b(q), g = b(2 - q); return { z: add(cx(SP.R1, SP.X1), add(f, g)), f, g } }

interface Ctx { s: Setup; st: State; kind: Map<string, 'ac' | 'dc' | 'none' | 'mixed'>; isle: Sets }
function solveNet(c: Ctx, mode: 'ac' | 'dc', speed: (id: string) => number): Net {
  const { s, st } = c, dc = mode === 'dc', idx = new Map<string, number>()
  const inNet = (t: string) => c.kind.get(c.isle.find(t)) === mode
  s.items.forEach(i => TERMS[i.k].forEach(t => { const q = `${i.id}.${t}`; if (t !== 'shaft' && inNet(q)) idx.set(q, idx.size) }))
  const n = idx.size, v = new Map<string, C>(); if (!n) return { v, on: false }
  const G = new Float64Array(n * n), H = new Float64Array(n * n), br = new Float64Array(n), bi = new Float64Array(n)
  for (let i = 0; i < n; i++) G[i * n + i] = 1e-8
  const put = (a: number, b: number, y: C) => { G[a * n + b] += y[0]; H[a * n + b] += y[1] }
  const link = (ta: string, tb: string, y: C) => { const a = idx.get(ta), b = idx.get(tb); if (a === undefined || b === undefined) return; put(a, a, y); put(b, b, y); put(a, b, scl(y, -1)); put(b, a, scl(y, -1)) }
  const inject = (t: string, i: C) => { const a = idx.get(t); if (a !== undefined) { br[a] += i[0]; bi[a] += i[1] } }
  const Y = (z: C) => div(ONE, z), ohm = (r: number) => cx(1 / Math.max(r, 1e-4))
  const src = (p: string, q: string, e: C, z: C) => { const y = Y(z); link(p, q, y); inject(p, mul(e, y)); inject(q, scl(mul(e, y), -1)) }
  s.cables.forEach(k => { if (!k.a.endsWith('.shaft')) link(k.a, k.b, ohm(WIRE_R)) })
  for (const i of s.items) {
    const t = (x: string) => `${i.id}.${x}`, p = i.p
    if (i.k === 'sup3' && !dc) ['R', 'Y', 'B'].forEach((x, j) => src(t(x), t('N'), pol(p.V / Math.sqrt(3), -120 * j), cx(SRC_R)))
    else if (i.k === 'sup1' && !dc) src(t('P'), t('N'), cx(p.V), cx(SRC_R))
    else if (i.k === 'dcs' && dc) src(t('+'), t('−'), cx(p.V), cx(SRC_R))
    else if (i.k === 'sw1') { if (p.on) link(t('1'), t('2'), ohm(WIRE_R)) }
    else if (i.k === 'sw3') { if (p.on) [['1', '2'], ['3', '4'], ['5', '6']].forEach(([a, b]) => link(t(a), t(b), ohm(WIRE_R))) }
    else if (i.k === 'am') link(t('1'), t('2'), ohm(AM_R))
    else if (i.k === 'vm') link(t('1'), t('2'), ohm(VM_R))
    else if (i.k === 'wm') { link(t('M'), t('L'), ohm(AM_R)); link(t('C'), t('V'), ohm(VM_R)) }
    else if (i.k === 'rheo') link(t('1'), t('2'), ohm(Math.max(0.02, p.R)))
    else if (i.k === 'starter') { const h = st.stud[i.id] || 0; if (h > 0) { link(t('L'), t('A'), ohm(Math.max(0.01, DC.starterR * (1 - h)))); link(t('L'), t('F'), ohm(0.05)) } }
    else if (i.k === 'lamp') { const r = lampR(p); if (r < 1e9) link(t('1'), t('2'), ohm(r)) }
    else if (i.k === 'lamp3') { if (p.kw > 0) { const r = (415 * 415) / (p.kw * 1000);['R', 'Y', 'B'].forEach(x => link(t(x), t('N'), ohm(r))) } }
    else if (i.k === 'ind') { const L = p.L / 1000; link(t('1'), t('2'), Y(cx(Math.max(0.4, L * 15), dc ? 0 : 314.16 * L))) }
    else if (i.k === 'cap') { if (!dc) link(t('1'), t('2'), cx(1e-9, 314.16 * p.C * 1e-6)) }
    else if (i.k === 'tf') {
      const a = TF.V1 / TF.V2
      if (dc) { link(t('H1'), t('H2'), ohm(TF.R1)); link(t('L1'), t('L2'), ohm(TF.R2)) }
      else {
        const zm = par(cx(TF.Rc), cx(0, TF.Xm / (st.sat[i.id] || 1))), z11 = add(cx(TF.R1, TF.X1), zm), z12 = scl(zm, 1 / a), z22 = add(cx(TF.R2, TF.X2), scl(zm, 1 / (a * a)))
        const D = sub(mul(z11, z22), mul(z12, z12)), y11 = div(z22, D), y22 = div(z11, D), y12 = scl(div(z12, D), -1)
        link(t('H1'), t('H2'), y11); link(t('L1'), t('L2'), y22)
        const q = ['H1', 'H2', 'L1', 'L2'].map(x => idx.get(t(x))!)
        ;[[0, 2, 1], [0, 3, -1], [1, 2, -1], [1, 3, 1]].forEach(([m, k, g]) => { put(q[m], q[k], scl(y12, g)); put(q[k], q[m], scl(y12, g)) })
      }
    } else if (i.k === 'im3') {
      const q = ['U', 'V', 'W'].map(x => idx.get(t(x))); if (q.some(x => x === undefined)) continue
      if (dc) { [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => link(t('UVW'[a]), t('UVW'[b]), ohm(3 * IM.R1))); continue }
      const sl = 1 - speed(i.id) / WS, y1 = Y(im3Z(sl, 1).z), y2 = Y(im3Z(2 - sl, 1).z)
      /* phase admittances from the positive and negative sequence; the star point is not brought out, so there is no zero sequence */
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { const d = (((k - r) % 3) + 3) % 3, e1 = [ONE, AA, A2][d], e2 = [ONE, A2, AA][d]; put(q[r]!, q[k]!, scl(add(mul(y1, e1), mul(y2, e2)), 1 / 3)) }
    } else if (i.k === 'im1') { if (dc) link(t('P'), t('N'), ohm(SP.R1)); else link(t('P'), t('N'), Y(im1Z(1 - Math.abs(speed(i.id)) / WS).z)) }
    else if (i.k === 'dcm') {
      if (dc) { src(t('A1'), t('A2'), cx(emfK(st.kField[i.id] || 0) * speed(i.id)), cx(DC.Ra)); link(t('F1'), t('F2'), ohm(DC.Rfw)) }
      else { link(t('A1'), t('A2'), Y(cx(DC.Ra, 4))); link(t('F1'), t('F2'), Y(cx(DC.Rfw, 2000))) }
    } else if (i.k === 'alt') {
      if (dc || !inNet(t('U'))) link(t('F1'), t('F2'), ohm(ALT_RF))
      if (!dc) { const n1 = speed(i.id) / WS, If = st.kField[i.id] || 0, e = (occ(Math.abs(If)) + 3) * n1; ['U', 'V', 'W'].forEach((x, j) => src(t(x), t('N'), pol(e, -120 * j), cx(AL.Ra, Math.max(0.5, XS * Math.abs(n1))))) }
    }
  }
  gauss(G, H, br, bi, n)
  idx.forEach((k, t) => v.set(t, [br[k], bi[k]]))
  return { v, on: true }
}
const emfK = (If: number) => Math.sign(If || 1) * (kphi(Math.abs(If)) + 0.015)     // a little residual magnetism stays in the poles

/* ── what the supplies see: which kind of current every island carries ── */
function context(s: Setup, st: State): Ctx {
  const isle = islands(s), kind: Ctx['kind'] = new Map()
  const mark = (t: string, k: 'ac' | 'dc') => { const r = isle.find(t), o = kind.get(r); kind.set(r, !o || o === k ? k : 'mixed') }
  s.items.forEach(i => { if (i.k === 'sup3') mark(`${i.id}.R`, 'ac'); if (i.k === 'sup1') mark(`${i.id}.P`, 'ac'); if (i.k === 'dcs') mark(`${i.id}.+`, 'dc'); if (i.k === 'alt') mark(`${i.id}.U`, 'ac') })
  return { s, st, kind, isle }
}

/* ── one look at the whole bench at the present speeds ── */
interface Look { ac: Net; dc: Net; te: Record<string, number>; V: (t: string) => C; isDc: (t: string) => boolean }
function look(c: Ctx, speed: (id: string) => number): Look {
  const { s, st } = c
  const dc = solveNet(c, 'dc', speed); let V = (t: string): C => dc.v.get(t) || [0, 0]
  s.items.forEach(i => { if (i.k === 'dcm' || i.k === 'alt') { const a = V(`${i.id}.F1`), b = V(`${i.id}.F2`); st.kField[i.id] = (a[0] - b[0]) / (i.k === 'dcm' ? DC.Rfw : ALT_RF) } })
  const ac = solveNet(c, 'ac', speed); V = t => dc.v.get(t) || ac.v.get(t) || [0, 0]
  const isDc = (t: string) => c.kind.get(c.isle.find(t)) === 'dc', te: Record<string, number> = {}
  for (const i of s.items) {
    const d = (a: string, b: string) => sub(V(`${i.id}.${a}`), V(`${i.id}.${b}`)), w = speed(i.id)
    if (i.k === 'im3' && ac.v.has(`${i.id}.U`)) {
      const [a, b, q] = ['U', 'V', 'W'].map(x => V(`${i.id}.${x}`)), v1 = scl(add(a, add(mul(AA, b), mul(A2, q))), 1 / 3), v2 = scl(add(a, add(mul(A2, b), mul(AA, q))), 1 / 3), sl = 1 - w / WS
      const gap = (v: C, x: number) => { const z = im3Z(x, 1), i1 = div(v, z.z), e = sub(v, mul(i1, cx(IM.R1, IM.X1))); return (3 * abs(div(e, z.z2)) ** 2 * IM.R2) / (Math.abs(x) < 1e-5 ? 1e-5 : x) }
      te[i.id] = (gap(v1, sl) - gap(v2, 2 - sl)) / WS
    } else if (i.k === 'im1' && ac.v.has(`${i.id}.P`)) {
      const v = abs(d('P', 'N')), sl = 1 - Math.abs(w) / WS, z = im1Z(sl), i1 = v / abs(z.z)
      /* the starting winding with its capacitor helps up to about 75 % of full speed */
      te[i.id] = (i1 * i1 * (z.f[0] - z.g[0])) / WS + (Math.abs(w) < 0.75 * WS ? 2.6 * (v / SP.V) ** 2 : 0)
    } else if (i.k === 'dcm' && dc.v.has(`${i.id}.A1`)) { const K = emfK(st.kField[i.id] || 0), ia = (d('A1', 'A2')[0] - K * w) / DC.Ra; te[i.id] = K * ia }
    else if (i.k === 'alt' && ac.v.has(`${i.id}.U`)) {
      const n1 = w / WS, e = (occ(Math.abs(st.kField[i.id] || 0)) + 3) * n1; let P = 0
      if (Math.abs(w) > 1) { ['U', 'V', 'W'].forEach((x, j) => { const E = pol(e, -120 * j), I = div(sub(E, d(x, 'N')), cx(AL.Ra, Math.max(0.5, XS * Math.abs(n1)))); P += mul(E, conj(I))[0] }); te[i.id] = -P / w } else te[i.id] = 0
    }
  }
  return { ac, dc, te, V, isDc }
}

const J: Record<string, number> = { im3: 0.11, im1: 0.012, dcm: 0.09, alt: 0.1, brake: 0.01 }
/** friction that always acts against the motion */
function drag(g: Item[], w: number, V: (t: string) => C) {
  let t = 0
  g.forEach(i => { if (i.k === 'im3') t += (IM.Pfw * Math.abs(w)) / (WS * WS); if (i.k === 'dcm') t += DC.T0 + DC.B * Math.abs(w); if (i.k === 'alt') t += 0.3 + 0.001 * Math.abs(w); if (i.k === 'im1') t += SP.Pf / WS + (Math.abs(w) > 10 ? (SP.Pc * (abs(sub(V(`${i.id}.P`), V(`${i.id}.N`))) / SP.V) ** 2) / Math.abs(w) : 0); if (i.k === 'brake') t += i.p.T })
  return t
}
export const DT = 0.02
/** moves the bench on by DT seconds */
export function step(s: Setup, st: State): Out {
  const c = context(s, st), groups = shafts(s), wOf = new Map<string, number>()
  const load = () => groups.forEach(g => { const w = st.rot[g[0].id]?.w || 0; g.forEach(i => wOf.set(i.id, w)) }); load()
  const speed = (id: string) => wOf.get(id) || 0
  let L = look(c, speed)
  if (!st.trip) for (const g of groups) {
    const w = st.rot[g[0].id]?.w || 0, locked = g.some(i => i.k === 'brake' && i.p.lock)
    const sum = (x: Look) => g.reduce((a, i) => a + (x.te[i.id] || 0), 0), T = sum(L), jj = g.reduce((a, i) => a + (J[i.k] || 0), 0)
    let n = 0
    if (!locked) {
      const fr = drag(g, w, L.V), still = Math.abs(w) < 0.5 && Math.abs(T) <= fr
      if (!still) {
        /* implicit step: the torque curve is steep near the running speed */
        g.forEach(i => wOf.set(i.id, w + 0.5)); const T2 = sum(look(c, speed)); g.forEach(i => wOf.set(i.id, w))
        const k = Math.min(0, (T2 - T) / 0.5), dir = Math.abs(w) < 0.5 ? Math.sign(T) : Math.sign(w)
        n = w + (DT * (T - dir * fr)) / (jj - DT * k); if (Math.abs(w) >= 0.5 && n * w < 0) n = 0
      }
    }
    g.forEach(i => { st.rot[i.id] = { w: n } })
  }
  load(); L = look(c, speed); st.t += DT
  /* starters: the handle moves stud by stud while the line is alive, and springs back when the field current is lost */
  s.items.filter(i => i.k === 'starter').forEach(i => {
    const h = st.stud[i.id] || 0, mate = other(s, `${i.id}.L`).length > 0 && L.dc.v.has(`${i.id}.L`)
    const sup = s.items.some(q => q.k === 'dcs' && q.p.V > 20 && mate && c.isle.find(`${q.id}.+`) === c.isle.find(`${i.id}.L`))
    const iF = h > 0 ? cableSum(s, L, `${i.id}.F`) : 1
    st.stud[i.id] = !sup || st.trip ? 0 : h > 0.15 && Math.abs(iF) < 0.05 ? 0 : Math.min(1, h === 0 ? 0.02 : h + DT / 2.4)
  })
  const val: Out['val'] = {}, cur: Out['cur'] = {}, notes: string[] = [], set = (id: string, o: Record<string, number>) => { val[id] = { ...(val[id] || {}), ...o } }
  /* currents in the cables */
  s.cables.forEach(k => {
    if (k.a.endsWith('.shaft')) { cur[k.id] = 0; return }
    const a = L.V(k.a), i = scl(sub(a, L.V(k.b)), 1 / WIRE_R); let m = abs(i)
    if (L.isDc(k.a)) m = i[0]
    else if (abs(a) > 3) m *= Math.sign(mul(a, conj(i))[0]) || 1
    else m *= Math.sign(i[0]) || 1
    cur[k.id] = Math.abs(m) < 2e-3 ? 0 : m
  })
  const io = (t: string): C => cableC(s, L, t)
  for (const i of s.items) {
    const t = (x: string) => `${i.id}.${x}`, d = (a: string, b: string) => sub(L.V(t(a)), L.V(t(b)))
    const sz = (x: C) => (L.isDc(t(TERMS[i.k][0])) ? x[0] : abs(x))
    if (i.k === 'am') set(i.id, { I: sz(scl(d('1', '2'), 1 / AM_R)) })
    else if (i.k === 'vm') set(i.id, { V: sz(d('1', '2')) })
    else if (i.k === 'wm') { const I = scl(d('M', 'L'), 1 / AM_R); set(i.id, { W: L.isDc(t('M')) === L.isDc(t('C')) ? mul(d('C', 'V'), conj(I))[0] : 0 }) }
    else if (SRC.includes(i.k)) set(i.id, { I: Math.max(...TERMS[i.k].slice(0, i.k === 'sup3' ? 3 : 1).map(x => abs(io(t(x))))) })
    else if (i.k === 'lamp') { const r = lampR(i.p), v = abs(d('1', '2')); set(i.id, { V: v, P: r < 1e9 ? (v * v) / r : 0 }) }
    else if (i.k === 'lamp3') { const v = ['R', 'Y', 'B'].map(x => abs(d(x, 'N'))); set(i.id, { V: Math.max(...v), P: i.p.kw > 0 ? v.reduce((a, x) => a + (x * x * i.p.kw * 1000) / (415 * 415), 0) : 0 }) }
    else if (i.k === 'rheo' || i.k === 'ind' || i.k === 'cap') set(i.id, { I: abs(io(t('1'))), V: abs(d('1', '2')) })
    else if (i.k === 'tf') { const vh = abs(d('H1', 'H2')); st.sat[i.id] = L.ac.v.has(t('H1')) ? 1 + 0.22 * Math.min(1.5, vh / TF.V1) ** 8 : 1; set(i.id, { V1: vh, V2: abs(d('L1', 'L2')), I1: abs(io(t('H1'))), I2: abs(io(t('L1'))) }) }
    else if (ROTOR.includes(i.k)) set(i.id, {
      N: (speed(i.id) * 60) / (2 * Math.PI), T: L.te[i.id] || 0, I: i.k === 'dcm' ? abs(io(t('A1'))) : Math.max(...TERMS[i.k].filter(x => x !== 'shaft' && !x.startsWith('F')).map(x => abs(io(t(x))))), If: st.kField[i.id] || 0,
      V: i.k === 'dcm' ? abs(d('A1', 'A2')) : i.k === 'im1' ? abs(d('P', 'N')) : Math.max(abs(d('U', 'V')), abs(d('V', 'W')), abs(d('W', 'U'))),
    })
    else if (i.k === 'brake') { const w = speed(i.id); set(i.id, { N: (w * 60) / (2 * Math.PI), T: i.p.lock ? 0 : i.p.T, P: i.p.lock ? 0 : i.p.T * Math.abs(w) }) }
  }
  if (!st.trip) st.trip = protect(s, st, c, val)
  if (st.trip) notes.push(st.trip.title)
  return { val, cur: st.trip ? Object.fromEntries(s.cables.map(k => [k.id, 0])) : cur, live: !st.trip && Object.values(cur).some(x => x), notes }
}
/** current that leaves the cables into this terminal */
function cableC(s: Setup, L: Look, t: string): C { let r: C = [0, 0]; s.cables.forEach(k => { if (k.a === t || k.b === t) r = add(r, scl(sub(L.V(k.a === t ? k.b : k.a), L.V(t)), 1 / WIRE_R)) }); return r }
const cableSum = (s: Setup, L: Look, t: string) => abs(cableC(s, L, t))

export const NAME: Record<Kind, string> = {
  sup3: '3-phase supply', sup1: '1-phase supply', dcs: 'DC supply', sw1: 'Switch', sw3: '3-pole switch', am: 'Ammeter', vm: 'Voltmeter', wm: 'Wattmeter', rheo: 'Rheostat', starter: '3-point starter', im3: '3-phase induction motor', im1: '1-phase induction motor',
  dcm: 'DC shunt motor', alt: '3-phase alternator', tf: 'Transformer', brake: 'Brake / dynamometer', lamp: 'Lamp load', lamp3: '3-phase lamp load', ind: 'Inductive load', cap: 'Capacitor bank',
}
/** "A1", "W2": short names that count the items of one kind */
const SHORT: Record<Kind, string> = { sup3: 'Supply', sup1: 'Supply', dcs: 'DC supply', sw1: 'S', sw3: 'S', am: 'A', vm: 'V', wm: 'W', rheo: 'Rh', starter: 'Starter', im3: 'Motor', im1: 'Motor', dcm: 'DC motor', alt: 'Alternator', tf: 'Transformer', brake: 'Brake', lamp: 'Load', lamp3: 'Load', ind: 'L', cap: 'C' }
export function tag(s: Setup, id: string) {
  const it = s.items.find(i => i.id === id); if (!it) return ''
  const same = s.items.filter(i => SHORT[i.k] === SHORT[it.k]), n = same.indexOf(it) + 1, sh = SHORT[it.k]
  return sh.length <= 2 ? `${sh}${n}` : same.length > 1 ? `${sh} ${n}` : sh
}

/* ── protection: fuses, overload relay, overspeed ── */
const LIMIT: Partial<Record<Kind, [number, number]>> = { sup3: [150, 20], sup1: [70, 22], dcs: [110, 30] }   // [fuse, overload relay] in A
function protect(s: Setup, st: State, c: Ctx, val: Out['val']): State['trip'] {
  const mixed = s.items.find(i => SRC.includes(i.k) && c.kind.get(c.isle.find(`${i.id}.${TERMS[i.k][0]}`)) === 'mixed')
  if (mixed) return { title: 'AC and DC supplies are joined', why: 'Two supplies of different kinds meet in one circuit. On a real bench this destroys the equipment, so the fuses opened.', fix: 'Remove the cable that joins the AC side to the DC side.', id: mixed.id }
  for (const i of s.items) {
    const v = val[i.id] || {}
    if (i.k === 'dcm' && Math.abs(v.N) > DC.nMax) return { title: `Overspeed: ${Math.abs(v.N).toFixed(0)} rpm`, why: Math.abs(v.If) < 0.1 ? 'The field circuit is open. With almost no flux the DC motor races to a dangerous speed.' : 'The field current is too small. Less flux means more speed.', fix: 'Check the wires of F1 and F2, and reduce the field rheostat.', id: i.id }
    const lim = LIMIT[i.k]; if (!lim) continue
    const I = v.I || 0; st.heat[i.id] = I > lim[1] ? (st.heat[i.id] || 0) + DT : 0
    if (I > lim[0]) return { ...blame(s, c, val, i, I), id: i.id }
    if (st.heat[i.id] > 2.5) return { ...blame(s, c, val, i, I, true), id: i.id }
  }
  return null
}
function blame(s: Setup, c: Ctx, val: Out['val'], sup: Item, I: number, slow = false): { title: string; why: string; fix: string } {
  const isle = (t: string) => c.isle.find(t) === c.isle.find(`${sup.id}.${TERMS[sup.k][0]}`), A = `${I.toFixed(0)} A`
  const title = slow ? `Overload relay tripped at ${A}` : `Short circuit: the fuse blew at ${A}`, u = new Sets()
  s.cables.forEach(k => u.join(k.a, k.b)); const same = (a: string, b: string) => u.find(a) === u.find(b), name = (i: Item) => tag(s, i.id)
  const T = TERMS[sup.k]; for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) if (same(`${sup.id}.${T[a]}`, `${sup.id}.${T[b]}`)) return { title, why: `Terminals ${T[a]} and ${T[b]} of the supply are joined directly by a cable.`, fix: 'Remove that cable. The current must always pass through a load.' }

  for (const m of s.items.filter(i => (i.k === 'am' || i.k === 'wm') && isle(`${i.id}.${TERMS[i.k][0]}`))) { const u3 = new Sets(); s.cables.forEach(k => u3.join(k.a, k.b)); u3.join(`${m.id}.${m.k === 'am' ? '1' : 'M'}`, `${m.id}.${m.k === 'am' ? '2' : 'L'}`)
    for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) if (u3.find(`${sup.id}.${T[a]}`) === u3.find(`${sup.id}.${T[b]}`)) return { title, why: `${name(m)} is connected across the supply. Its ${m.k === 'am' ? 'resistance' : 'current coil'} is almost zero, so it makes a short circuit.`, fix: m.k === 'am' ? 'Connect the ammeter in series with the load.' : 'Connect M and L in series with the load, and C and V across it.' } }
  const on = (k: Kind, t: string) => s.items.find(i => i.k === k && isle(`${i.id}.${t}`))
  const dcm = on('dcm', 'A1'); if (dcm) {
    if (sup.k !== 'dcs') return { title, why: 'The DC motor is connected to an AC supply. Its windings are made for direct current.', fix: 'Use the DC supply for this motor.' }
    const v = val[dcm.id]
    if (Math.abs(v.If) < 0.1) return { title, why: 'The field winding gets no current, so the motor makes no back EMF and the armature takes a very large current.', fix: 'Connect F1 and F2 to the supply (F1 through the starter terminal F).' }
    if (!s.items.some(i => i.k === 'starter')) return { title, why: `The DC motor was started directly. At standstill there is no back EMF, so only R_a = ${DC.Ra} Ω limits the current.`, fix: 'Put a 3-point starter (or a large rheostat) in the armature circuit.' }
    return { title, why: slow ? 'The DC motor is loaded far above its rated 20 A.' : 'The starter is bypassed or the armature is shorted.', fix: slow ? 'Reduce the brake torque.' : 'Check that the armature is fed only from terminal A of the starter.' }
  }
  const im = on('im3', 'U'); if (im) {
    if (sup.k === 'dcs') return { title, why: 'An induction motor on DC has no rotating field. Only the small winding resistance limits the current.', fix: 'Use the 3-phase AC supply.' }
    const lock = s.items.some(i => i.k === 'brake' && i.p.lock && shafts(s).some(g => g.includes(i) && g.includes(im)))
    if (lock) return { title, why: 'The rotor is locked and the voltage is too high for a blocked-rotor test.', fix: 'Set the autotransformer to zero and raise it slowly to about 90 V, until the rated current flows.' }
    if (s.cables.filter(k => [`${im.id}.U`, `${im.id}.V`, `${im.id}.W`].some(t => k.a === t || k.b === t)).length < 3) return { title, why: 'One phase of the motor is not connected. It cannot start and draws a large current.', fix: 'Connect all three terminals U, V and W.' }
    if (Math.abs(val[im.id].N) < 300) return { title, why: 'The motor does not run: one phase is missing, or the load is larger than the torque it can give.', fix: 'Check all three phases, then reduce the load torque.' }
    return { title, why: 'The motor is loaded far above its rated 9.4 A.', fix: 'Reduce the load torque.' }
  }
  const tf = on('tf', 'H1'); if (tf) {
    if (sup.k === 'dcs') return { title, why: 'A transformer does not work on DC. The flux does not change, so there is no back EMF and the winding is almost a short circuit.', fix: 'Use the 1-phase AC supply.' }
    const shorted = same(`${tf.id}.L1`, `${tf.id}.L2`) || same(`${tf.id}.H1`, `${tf.id}.H2`) || s.items.some(i => i.k === 'am' && ((same(`${i.id}.1`, `${tf.id}.L1`) && same(`${i.id}.2`, `${tf.id}.L2`)) || (same(`${i.id}.2`, `${tf.id}.L1`) && same(`${i.id}.1`, `${tf.id}.L2`))))
    if (shorted) return { title, why: 'One winding of the transformer is shorted and the supply voltage is too high.', fix: 'For a short-circuit test start at zero and raise the voltage only to about 15 V.' }
    return { title, why: 'The transformer takes much more than its rated current.', fix: 'Check that the supply is on the right winding (230 V on H1–H2, 115 V on L1–L2) and reduce the load.' }
  }
  if (on('im1', 'P') && sup.k === 'dcs') return { title, why: 'A 1-phase induction motor cannot run on DC.', fix: 'Use the 1-phase AC supply.' }
  return { title, why: 'The equipment takes more current than this supply can give.', fix: 'Reduce the load, or look for a path with almost no resistance between the supply terminals.' }
}

/* ── inspection before and during the run ── */
export interface Check { ok: boolean; empty: boolean; title: string; why: string; fix: string; items: { k: string; label: string; ok: boolean | null }[]; readings: string[] }
export function inspect(s: Setup, out: Out | null, st: State | null): Check {
  const empty = !s.items.length, sups = s.items.filter(i => SRC.includes(i.k))
  const used = new Set(s.cables.flatMap(c => [c.a, c.b]))
  /* terminals that may stay free: neutrals, shafts, an open winding of the transformer, the field of an alternator that is not excited */
  const free = (i: Item, t: string) => t === 'shaft' || t === 'N' && i.k !== 'sup1' && i.k !== 'im1' || i.k === 'tf' && !['H1', 'H2', 'L1', 'L2'].some(x => x[0] !== t[0] && !used.has(`${i.id}.${x}`)) || i.k === 'alt' && !t.startsWith('F') || SRC.includes(i.k)
  const loose = s.items.flatMap(i => TERMS[i.k].filter(t => !used.has(`${i.id}.${t}`) && !free(i, t)).map(t => `${tag(s, i.id)} (${t})`))
  const flows = !!out?.live, trip = st?.trip || null, warn: [string, string, string][] = []
  if (out && !trip) for (const i of s.items) {
    const v = out.val[i.id] || {}, n = tag(s, i.id)
    if ((i.k === 'am') && v.I < -0.05 || i.k === 'vm' && v.V < -0.5) warn.push([`${n} reads backwards`, `${n} shows a negative value because its two wires are interchanged.`, `Change over the two wires of ${n}.`])
    if (i.k === 'im3' && v.V > 60 && !s.items.some(b => b.k === 'brake' && b.p.lock) && Math.abs(v.N) < 30 && (st?.t || 0) > 2) warn.push(['The motor hums but does not turn', 'Only a pulsating field is produced, or the load is too heavy to start.', 'Check that all three phases reach U, V and W.'])
    if (i.k === 'im1' && v.V > 60 && !s.items.some(b => b.k === 'brake' && b.p.lock) && Math.abs(v.N) < 30 && (st?.t || 0) > 2) warn.push(['The motor does not turn', sups.some(q => q.k === 'dcs') ? 'Direct current gives no rotating field. The winding only gets hot.' : 'The load is larger than the starting torque of the motor.', sups.some(q => q.k === 'dcs') ? 'Use the 1-phase AC supply.' : 'Reduce the load torque.'])
    if (i.k === 'dcm' && v.V > 4 && Math.abs(v.If) < 0.05 && (st?.t || 0) > 1) warn.push(['The field winding gets no current', 'Without flux the motor cannot make torque or back EMF. The starter lets go of its handle to protect the armature.', 'Connect F1 and F2 to the supply (F1 through the starter terminal F).'])
    if (i.k === 'starter' && st && !st.stud[i.id] && st.t > 1 && sups.some(q => q.k !== 'dcs') && !sups.some(q => q.k === 'dcs')) warn.push(['The starter does not hold', 'A 3-point starter and a DC motor need direct current. This supply gives AC.', 'Use the DC supply.'])
    if (i.k === 'im3' && v.N < -30) warn.push(['The motor turns backwards', 'Two phases are interchanged, so the magnetic field rotates the other way.', 'Change over any two of the three motor wires.'])
    if (i.k === 'im3' && v.I > IM.Irated * 1.15 && Math.abs(v.N) > 300) warn.push([`${n} is overloaded`, `It takes ${v.I.toFixed(1)} A, the rated current is ${IM.Irated} A.`, 'Reduce the load torque.'])
    if (i.k === 'dcm' && v.I > DC.Irated * 1.15 && (st?.t || 0) > 4) warn.push([`${n} is overloaded`, `It takes ${v.I.toFixed(1)} A, the rated current is ${DC.Irated} A.`, 'Reduce the load torque.'])
    if (i.k === 'dcm' && v.N < -30) warn.push([`${n} turns backwards`, 'Either the armature or the field is connected the other way round.', 'Change over the two field wires or the two armature wires.'])
    if (i.k === 'tf' && (v.V1 > TF.V1 * 1.15)) warn.push([`${n} gets too much voltage`, `The HV winding is at ${v.V1.toFixed(0)} V and is made for 230 V. The core saturates.`, 'Apply 230 V to H1–H2 or 115 V to L1–L2, not more.'])
    if (i.k === 'tf' && v.I1 > TF.I1r * 1.15) warn.push([`${n} is overloaded`, `The HV winding carries ${v.I1.toFixed(1)} A, the rated current is ${TF.I1r.toFixed(1)} A.`, 'Reduce the load.'])
    if (i.k === 'lamp' && v.V > i.p.v * 1.15) warn.push([`${n} gets too much voltage`, `The lamps are made for ${i.p.v} V and get ${v.V.toFixed(0)} V.`, 'Lower the voltage or choose lamps for a higher voltage.'])
    if (i.k === 'lamp3' && v.V > 275) warn.push([`${n} gets too much voltage`, `Each phase gets ${v.V.toFixed(0)} V and is made for 240 V.`, 'Lower the excitation or the speed.'])
  }
  if (out && !trip) {
    const wm = s.items.filter(i => i.k === 'wm'), three = sups.some(i => i.k === 'sup3'), sum = wm.reduce((a, i) => a + out.val[i.id].W, 0), low = wm.find(i => out.val[i.id].W < -2)
    if (low && (!three || (wm.length > 1 && sum < -2))) warn.push([`${tag(s, low.id)} reads backwards`, three ? 'The sum W₁ + W₂ is negative, which is not possible for a motor. The current coil of one wattmeter is connected the wrong way round.' : 'Its current coil is connected the wrong way round.', 'Change over the wires of M and L.'])
  }
  const readings = out ? s.items.flatMap(i => { const v = out.val[i.id] || {}, n = tag(s, i.id); return i.k === 'am' ? [`${n} ${v.I.toFixed(2)} A`] : i.k === 'vm' ? [`${n} ${v.V.toFixed(1)} V`] : i.k === 'wm' ? [`${n} ${v.W.toFixed(0)} W`] : ROTOR.includes(i.k) ? [`${n} ${Math.abs(v.N).toFixed(0)} rpm`] : i.k === 'brake' && i.p.T ? [`load ${i.p.T} N·m`] : [] }) : []
  const items = [{ k: 's', label: 'Supply', ok: sups.length > 0 && sups.every(i => i.p.V > 0) }, { k: 'w', label: 'All terminals wired', ok: loose.length === 0 && !empty }, { k: 'f', label: 'Current flows', ok: out ? flows : null }, { k: 'r', label: 'Nothing overloaded', ok: out ? !trip && !warn.length : null }]
  const r = (ok: boolean, title: string, why: string, fix = ''): Check => ({ ok, empty, title, why, fix, items, readings })
  if (empty) return r(false, 'The bench is empty', 'Click an equipment in the list to put it on the bench. Then click one terminal and another to join them with a cable.')
  if (trip) return r(false, trip.title, trip.why, trip.fix)
  if (!sups.length) return r(false, 'No supply on the bench', 'Nothing can run without a supply.', 'Add a 3-phase, 1-phase or DC supply.')
  if (warn.length) return r(false, ...warn[0])
  if (loose.length) return r(false, 'Some terminals are not connected', `${loose.slice(0, 4).join(', ')}${loose.length > 4 ? ` and ${loose.length - 4} more` : ''} ${loose.length > 1 ? 'have' : 'has'} no cable.`, 'Join them with a cable, or remove the equipment that you do not need.')
  if (!out) return r(true, 'Ready to run', 'Every terminal is connected. Press Run.')
  const sw = s.items.find(i => (i.k === 'sw1' || i.k === 'sw3') && !i.p.on)
  if (!flows) { const z = sups.find(i => !i.p.V); return r(false, 'No current flows', z ? `${tag(s, z.id)} is set to 0 V.` : sw ? `${tag(s, sw.id)} is open.` : 'There is no closed path from the supply through a load and back.', z ? 'Select the supply and raise its voltage.' : sw ? 'Click the switch to close it.' : 'Follow the cables from one supply terminal to the other and close the gap.') }
  return r(true, 'The setup works', 'Current flows, and every equipment is within its rating.')
}
