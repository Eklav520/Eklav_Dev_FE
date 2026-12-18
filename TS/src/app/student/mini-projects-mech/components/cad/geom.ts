/* Mechanical CAD lab — solid geometry (no external 3D library).
   Units are millimetres. Every part is built along its own Z axis with its base at z = 0.
   Meshes are polygon soups with outward-facing winding (fixed automatically by signed volume). */

export type V2 = [number, number]
export type V3 = [number, number, number]
export interface Mesh { v: V3[]; f: number[][] }

const TAU = Math.PI * 2

/* ─────────────── small vector helpers ─────────────── */
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scl = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

/** Newell normal of a polygon (works for non-planar / concave faces). */
export function faceNormal(pts: V3[]): V3 {
  let x = 0, y = 0, z = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1])
  }
  return norm([x, y, z])
}

/* ─────────────── mesh utilities ─────────────── */
export function signedVolume(m: Mesh) {
  let v = 0
  for (const f of m.f) {
    const a = m.v[f[0]]
    for (let k = 1; k + 1 < f.length; k++) v += dot(a, cross(m.v[f[k]], m.v[f[k + 1]])) / 6
  }
  return v
}
/** Volume-weighted centroid (mm). */
export function centroid(m: Mesh): V3 {
  let v = 0, c: V3 = [0, 0, 0]
  for (const f of m.f) {
    const a = m.v[f[0]]
    for (let k = 1; k + 1 < f.length; k++) {
      const b = m.v[f[k]], d = m.v[f[k + 1]]
      const t = dot(a, cross(b, d)) / 6
      v += t; c = add(c, scl(add(add(a, b), d), t / 4))
    }
  }
  return v ? scl(c, 1 / v) : [0, 0, 0]
}
function orient(m: Mesh): Mesh { if (signedVolume(m) < 0) m.f = m.f.map(f => f.slice().reverse()); return m }
export function merge(...ms: Mesh[]): Mesh {
  const out: Mesh = { v: [], f: [] }
  for (const m of ms) { const o = out.v.length; out.v.push(...m.v); for (const f of m.f) out.f.push(f.map(i => i + o)) }
  return out
}
export function translate(m: Mesh, t: V3): Mesh { return { v: m.v.map(p => add(p, t)), f: m.f } }
/** Rotation in degrees, applied X then Y then Z. */
export function rotMatrix(rx: number, ry: number, rz: number) {
  const [a, b, c] = [rx, ry, rz].map(d => (d * Math.PI) / 180)
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c)
  // R = Rz * Ry * Rx
  return [
    [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa],
    [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa],
    [-sb, cb * sa, cb * ca],
  ]
}
export const mulM = (M: number[][], p: V3): V3 => [
  M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2],
  M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2],
  M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * p[2],
]
export function transform(m: Mesh, rot: V3, pos: V3): Mesh {
  const M = rotMatrix(rot[0], rot[1], rot[2])
  return { v: m.v.map(p => add(mulM(M, p), pos)), f: m.f }
}
export function bounds(vs: V3[]) {
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity]
  for (const p of vs) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k] }
  return { lo, hi }
}

/* ─────────────── 2-D polygons & triangulation ─────────────── */
export const area2 = (p: V2[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1] } return a / 2 }
const ccw = (p: V2[]) => (area2(p) < 0 ? p.slice().reverse() : p.slice())
const cw = (p: V2[]) => (area2(p) > 0 ? p.slice().reverse() : p.slice())
export function pointInPoly(pt: V2, poly: V2[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
function segCross(a: V2, b: V2, c: V2, d: V2) {
  const o = (p: V2, q: V2, r: V2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d)
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9))
}
/** Ear-clipping triangulation of a polygon with holes (holes are bridged into the outline). */
export function triangulate(outer: V2[], holes: V2[][] = []): V2[][] {
  let poly = ccw(outer)
  const hs = holes.map(cw).sort((a, b) => Math.max(...b.map(p => p[0])) - Math.max(...a.map(p => p[0])))
  for (let h = 0; h < hs.length; h++) {
    const hole = hs[h]
    let mi = 0; hole.forEach((p, i) => { if (p[0] > hole[mi][0]) mi = i })
    const M = hole[mi]
    const others = hs.slice(h + 1)
    let best = -1, bestD = Infinity
    poly.forEach((P, pi) => {
      const d = Math.hypot(P[0] - M[0], P[1] - M[1])
      if (d >= bestD) return
      const edges: [V2, V2][] = []
      for (let i = 0; i < poly.length; i++) edges.push([poly[i], poly[(i + 1) % poly.length]])
      for (const o of [hole, ...others]) for (let i = 0; i < o.length; i++) edges.push([o[i], o[(i + 1) % o.length]])
      if (edges.some(([a, b]) => segCross(M, P, a, b))) return
      best = pi; bestD = d
    })
    if (best < 0) continue
    const ring = [...hole.slice(mi), ...hole.slice(0, mi), M]
    poly = [...poly.slice(0, best + 1), ...ring, poly[best], ...poly.slice(best + 1)]
  }
  // ear clipping
  const idx = poly.map((_, i) => i)
  const tris: V2[][] = []
  const isConvex = (a: V2, b: V2, c: V2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-10
  const inTri = (p: V2, a: V2, b: V2, c: V2) => {
    const s = (q: V2, r: V2) => (r[0] - q[0]) * (p[1] - q[1]) - (r[1] - q[1]) * (p[0] - q[0])
    return s(a, b) >= -1e-10 && s(b, c) >= -1e-10 && s(c, a) >= -1e-10
  }
  let guard = 0
  while (idx.length > 3 && guard++ < 20000) {
    let clipped = false
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length]
      const a = poly[ia], b = poly[ib], c = poly[ic]
      if (!isConvex(a, b, c)) continue
      let ok = true
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue
        const p = poly[j]
        if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1]) || (p[0] === c[0] && p[1] === c[1])) continue
        if (inTri(p, a, b, c)) { ok = false; break }
      }
      if (!ok) continue
      tris.push([a, b, c]); idx.splice(i, 1); clipped = true; break
    }
    if (!clipped) break // degenerate input — stop rather than loop forever
  }
  if (idx.length === 3) tris.push(idx.map(i => poly[i]))
  return tris
}

/* ─────────────── primitive builders ─────────────── */
/** Extrude an outline with holes from z = 0 to z = h (top optionally scaled — used for bevel gears). */
export function extrude(outer: V2[], holes: V2[][], h: number, topScale = 1): Mesh {
  const v: V3[] = [], f: number[][] = []
  const wall = (loop: V2[], inward: boolean) => {
    const o = v.length, n = loop.length
    loop.forEach(([x, y]) => v.push([x, y, 0]))
    loop.forEach(([x, y]) => v.push([x * topScale, y * topScale, h]))
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, q = [o + i, o + j, o + n + j, o + n + i]
      f.push(inward ? q.reverse() : q)
    }
  }
  wall(ccw(outer), false)
  holes.forEach(hl => wall(ccw(hl), true))
  for (const t of triangulate(outer, holes)) {
    const o = v.length
    t.forEach(([x, y]) => v.push([x, y, 0])); f.push([o + 2, o + 1, o])
    const o2 = v.length
    t.forEach(([x, y]) => v.push([x * topScale, y * topScale, h])); f.push([o2, o2 + 1, o2 + 2])
  }
  return orient({ v, f })
}
/** Extrude a ring whose outer outline and inner outline are sampled at the same polar angles. */
export function extrudeRing(outer: V2[], inner: V2[], h: number, topScale = 1, innerTopScale = topScale): Mesh {
  const n = outer.length, v: V3[] = [], f: number[][] = []
  outer.forEach(([x, y]) => v.push([x, y, 0])); outer.forEach(([x, y]) => v.push([x * topScale, y * topScale, h]))
  inner.forEach(([x, y]) => v.push([x, y, 0])); inner.forEach(([x, y]) => v.push([x * innerTopScale, y * innerTopScale, h]))
  const OB = 0, OT = n, IB = 2 * n, IT = 3 * n
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    f.push([OB + i, OB + j, OT + j, OT + i])
    f.push([IB + j, IB + i, IT + i, IT + j])
    f.push([OT + i, OT + j, IT + j, IT + i])
    f.push([OB + j, OB + i, IB + i, IB + j])
  }
  return orient({ v, f })
}
/** Revolve a closed (r, z) profile (r ≥ 0) about the Z axis. */
export function revolve(profile: V2[], segs = 40, degrees = 360): Mesh {
  const full = degrees >= 359.99
  const steps = Math.max(3, Math.round((segs * degrees) / 360))
  const cols = full ? steps : steps + 1
  const v: V3[] = [], f: number[][] = []
  const n = profile.length
  for (let j = 0; j < cols; j++) {
    const a = (j / steps) * ((degrees * Math.PI) / 180), c = Math.cos(a), s = Math.sin(a)
    profile.forEach(([r, z]) => v.push([r * c, r * s, z]))
  }
  for (let j = 0; j < (full ? cols : cols - 1); j++) {
    const j2 = (j + 1) % cols
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n
      const q = [j * n + i, j * n + i2, j2 * n + i2, j2 * n + i]
      const keep = q.filter((idx, k) => { const p = v[idx], nx = v[q[(k + 1) % 4]]; return !(Math.abs(p[0] - nx[0]) < 1e-9 && Math.abs(p[1] - nx[1]) < 1e-9 && Math.abs(p[2] - nx[2]) < 1e-9) })
      if (keep.length >= 3) f.push(keep)
    }
  }
  if (!full) {
    const tris = triangulate(profile)
    for (const t of tris) {
      const o = v.length
      t.forEach(([r, z]) => v.push([r, 0, z])); f.push([o, o + 1, o + 2])
      const a = (degrees * Math.PI) / 180, o2 = v.length
      t.forEach(([r, z]) => v.push([r * Math.cos(a), r * Math.sin(a), z])); f.push([o2 + 2, o2 + 1, o2])
    }
  }
  return orient({ v, f })
}
export const circle = (r: number, n = 48, cx = 0, cy = 0): V2[] => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * TAU), cy + r * Math.sin((i / n) * TAU)])
const polarAt = (thetas: number[], r: (t: number) => number): V2[] => thetas.map(t => [r(t) * Math.cos(t), r(t) * Math.sin(t)])

/* ─────────────── involute spur-gear profile ─────────────── */
const inv = (a: number) => Math.tan(a) - a
export interface GearGeo { rp: number; ra: number; rf: number; rb: number; p: number; s: number }
export function gearGeometry(m: number, z: number, pressureDeg = 20): GearGeo {
  const a = (pressureDeg * Math.PI) / 180, rp = (m * z) / 2
  return { rp, ra: rp + m, rf: Math.max(rp - 1.25 * m, m * 0.5), rb: rp * Math.cos(a), p: Math.PI * m, s: (Math.PI * m) / 2 }
}
/** Polar-monotonic involute outline (CCW). Returns points and their polar angles. */
export function gearOutline(m: number, z: number, pressureDeg = 20, flankSteps = 4) {
  const g = gearGeometry(m, z, pressureDeg)
  const a = (pressureDeg * Math.PI) / 180
  const psi = Math.PI / (2 * z)
  const half = (r: number) => (r <= g.rb ? psi + inv(a) : psi + inv(a) - inv(Math.acos(g.rb / r)))
  const rStart = Math.max(g.rf, g.rb)
  const pts: { t: number; r: number }[] = []
  for (let k = 0; k < z; k++) {
    const c = (k / z) * TAU
    const gapL = c - Math.PI / z, phiRoot = half(rStart)
    pts.push({ t: gapL, r: g.rf }, { t: (gapL + (c - phiRoot)) / 2, r: g.rf }, { t: c - phiRoot - 1e-6, r: g.rf })
    for (let i = 0; i <= flankSteps; i++) { const r = rStart + ((g.ra - rStart) * i) / flankSteps; pts.push({ t: c - half(r), r }) }
    pts.push({ t: c, r: g.ra })
    for (let i = flankSteps; i >= 0; i--) { const r = rStart + ((g.ra - rStart) * i) / flankSteps; pts.push({ t: c + half(r), r }) }
    pts.push({ t: c + phiRoot + 1e-6, r: g.rf }, { t: (c + phiRoot + c + Math.PI / z) / 2, r: g.rf })
  }
  // drop any repeated angle (keeps the outline strictly monotonic for the ring caps)
  const clean = pts.filter((p, i) => i === 0 || p.t > pts[i - 1].t + 1e-7)
  return { geo: g, pts: clean.map(p => [p.r * Math.cos(p.t), p.r * Math.sin(p.t)] as V2), thetas: clean.map(p => p.t) }
}

/* ─────────────── catalogue of parts ─────────────── */
export type Kind = 'gear' | 'bevel' | 'shaft' | 'bearing' | 'pulley' | 'bolt' | 'nut' | 'washer' | 'key' | 'plate' | 'extrude' | 'revolve'
export type Shape = { t: 'rect'; x: number; y: number; w: number; h: number } | { t: 'circle'; cx: number; cy: number; r: number } | { t: 'poly'; pts: V2[] }
export interface Sketch { shapes: Shape[] }
export interface Part {
  id: string; kind: Kind; name: string; material: string
  params: Record<string, number>; sketch?: Sketch
  pos: V3; rot: V3; hidden?: boolean
  /** surface finish: natural metal colour or a paint colour */
  finish?: string
}

export const shapeToPoly = (s: Shape): V2[] =>
  s.t === 'rect' ? [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]]
    : s.t === 'circle' ? circle(s.r, 40, s.cx, s.cy)
      : s.pts
/** Split a sketch into one outer profile (largest area) and the closed shapes inside it (holes). */
export function sketchProfile(sk: Sketch) {
  const polys = sk.shapes.map(shapeToPoly).filter(p => p.length >= 3 && Math.abs(area2(p)) > 1)
  if (!polys.length) return null
  const outer = polys.reduce((a, b) => (Math.abs(area2(b)) > Math.abs(area2(a)) ? b : a))
  const holes = polys.filter(p => p !== outer && p.every(q => pointInPoly(q, outer)))
  return { outer, holes }
}

export interface ParamDef { key: string; label: string; min: number; max: number; step: number; unit?: string }
export const PARAMS: Record<Kind, ParamDef[]> = {
  gear: [{ key: 'm', label: 'Module (m)', min: 0.5, max: 10, step: 0.5, unit: 'mm' }, { key: 'z', label: 'Teeth (Z)', min: 8, max: 120, step: 1 }, { key: 'b', label: 'Face width', min: 2, max: 120, step: 1, unit: 'mm' }, { key: 'bore', label: 'Bore dia', min: 0, max: 200, step: 1, unit: 'mm' }],
  bevel: [{ key: 'm', label: 'Module (m)', min: 0.5, max: 10, step: 0.5, unit: 'mm' }, { key: 'z', label: 'Teeth (Z)', min: 8, max: 100, step: 1 }, { key: 'b', label: 'Face width', min: 2, max: 80, step: 1, unit: 'mm' }, { key: 'cone', label: 'Pitch cone angle', min: 10, max: 80, step: 1, unit: '°' }, { key: 'bore', label: 'Bore dia', min: 0, max: 150, step: 1, unit: 'mm' }],
  shaft: [{ key: 'd', label: 'Diameter', min: 2, max: 200, step: 1, unit: 'mm' }, { key: 'L', label: 'Length', min: 5, max: 1000, step: 1, unit: 'mm' }],
  bearing: [{ key: 'd', label: 'Bore (d)', min: 3, max: 150, step: 1, unit: 'mm' }, { key: 'D', label: 'Outer dia (D)', min: 8, max: 300, step: 1, unit: 'mm' }, { key: 'B', label: 'Width (B)', min: 3, max: 80, step: 1, unit: 'mm' }],
  pulley: [{ key: 'D', label: 'Pitch dia', min: 20, max: 500, step: 1, unit: 'mm' }, { key: 'b', label: 'Width', min: 5, max: 120, step: 1, unit: 'mm' }, { key: 'bore', label: 'Bore dia', min: 0, max: 150, step: 1, unit: 'mm' }],
  bolt: [{ key: 'd', label: 'Nominal dia (M)', min: 3, max: 36, step: 1, unit: 'mm' }, { key: 'L', label: 'Shank length', min: 5, max: 300, step: 1, unit: 'mm' }],
  nut: [{ key: 'd', label: 'Nominal dia (M)', min: 3, max: 36, step: 1, unit: 'mm' }],
  washer: [{ key: 'd', label: 'Inner dia', min: 3, max: 60, step: 0.5, unit: 'mm' }, { key: 'D', label: 'Outer dia', min: 6, max: 120, step: 0.5, unit: 'mm' }, { key: 't', label: 'Thickness', min: 0.5, max: 10, step: 0.5, unit: 'mm' }],
  key: [{ key: 'w', label: 'Width', min: 2, max: 40, step: 1, unit: 'mm' }, { key: 'h', label: 'Height', min: 2, max: 30, step: 1, unit: 'mm' }, { key: 'L', label: 'Length', min: 5, max: 200, step: 1, unit: 'mm' }],
  plate: [{ key: 'L', label: 'Length', min: 10, max: 1000, step: 1, unit: 'mm' }, { key: 'W', label: 'Width', min: 10, max: 1000, step: 1, unit: 'mm' }, { key: 'T', label: 'Thickness', min: 2, max: 100, step: 1, unit: 'mm' }],
  extrude: [{ key: 'depth', label: 'Extrude depth', min: 1, max: 500, step: 1, unit: 'mm' }],
  revolve: [{ key: 'angle', label: 'Revolve angle', min: 30, max: 360, step: 5, unit: '°' }],
}
export const DEFAULTS: Record<Kind, Record<string, number>> = {
  gear: { m: 2, z: 24, b: 20, bore: 20 }, bevel: { m: 2, z: 24, b: 14, cone: 45, bore: 20 },
  shaft: { d: 20, L: 160 }, bearing: { d: 20, D: 47, B: 14 }, pulley: { D: 100, b: 24, bore: 20 },
  bolt: { d: 10, L: 40 }, nut: { d: 10 }, washer: { d: 10.5, D: 20, t: 2 }, key: { w: 6, h: 6, L: 28 },
  plate: { L: 220, W: 120, T: 12 }, extrude: { depth: 20 }, revolve: { angle: 360 },
}
export const KIND_LABEL: Record<Kind, string> = {
  gear: 'Spur gear', bevel: 'Bevel gear', shaft: 'Shaft', bearing: 'Ball bearing', pulley: 'V-pulley', bolt: 'Hex bolt', nut: 'Hex nut',
  washer: 'Washer', key: 'Parallel key', plate: 'Base plate', extrude: 'Extruded part', revolve: 'Revolved part',
}

const hexOutline = (s: number, thetas: number[]): V2[] => thetas.map(t => {
  const seg = Math.round(t / (Math.PI / 3)) * (Math.PI / 3)
  const r = s / 2 / Math.cos(t - seg)
  return [r * Math.cos(t), r * Math.sin(t)]
})
const ring = (rIn: number, rOut: number, z0: number, z1: number, segs = 48) =>
  revolve([[rIn, z0], [rOut, z0], [rOut, z1], [rIn, z1]], segs)
const box = (x: number, y: number, z: number): Mesh => extrude([[-x / 2, -y / 2], [x / 2, -y / 2], [x / 2, y / 2], [-x / 2, y / 2]], [], z)
function sphere(r: number, cx: number, cy: number, cz: number) {
  const prof: V2[] = Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + (i / 6) * Math.PI; return [Math.max(0, r * Math.cos(a)), r * Math.sin(a)] })
  return translate(revolve(prof, 10), [cx, cy, cz])
}

/** Build the solid for a part (local coordinates). Returns null when the inputs can't make a solid. */
export function buildPart(p: Part): Mesh | null {
  const q = { ...DEFAULTS[p.kind], ...p.params }
  switch (p.kind) {
    case 'gear': {
      const { pts, thetas, geo } = gearOutline(q.m, Math.round(q.z))
      const rb = Math.min(q.bore / 2, geo.rf * 0.85)
      if (rb <= 0.2) return extrude(pts, [], q.b)
      return extrudeRing(pts, polarAt(thetas, () => rb), q.b)
    }
    case 'bevel': {
      const { pts, thetas, geo } = gearOutline(q.m, Math.round(q.z))
      const d = (q.cone * Math.PI) / 180
      const top = Math.max(0.3, (geo.rp - q.b * Math.sin(d)) / geo.rp), h = q.b * Math.cos(d)
      const rb = Math.min(q.bore / 2, geo.rf * top * 0.7)
      const teeth = rb > 0.2 ? extrudeRing(pts, polarAt(thetas, () => rb), h, top, 1) : extrude(pts, [], h, top)
      const hubR = Math.min(geo.rf * 0.75, Math.max(rb * 1.7, rb + 4)), hubL = Math.max(6, q.b * 0.7)
      const hub = rb > 0.2 ? ring(rb, hubR, -hubL, 0) : revolve([[0, -hubL], [hubR, -hubL], [hubR, 0], [0, 0]], 40)
      return merge(teeth, hub)
    }
    case 'shaft': {
      const r = q.d / 2, c = Math.min(1, r * 0.1)
      return revolve([[0, 0], [r - c, 0], [r, c], [r, q.L - c], [r - c, q.L], [0, q.L]], 40)
    }
    case 'bearing': {
      if (q.D <= q.d + 4) return null
      const t = (q.D - q.d) / 2, ri = q.d / 2, ro = q.D / 2, w = t * 0.28
      const balls = Math.max(6, Math.floor((Math.PI * (ri + ro)) / (t * 0.62)))
      const br = t * 0.24, pr = (ri + ro) / 2
      const parts = [ring(ri, ri + w, 0, q.B), ring(ro - w, ro, 0, q.B)]
      for (let i = 0; i < balls; i++) { const a = (i / balls) * TAU; parts.push(sphere(br, pr * Math.cos(a), pr * Math.sin(a), q.B / 2)) }
      return merge(...parts)
    }
    case 'pulley': {
      const R = q.D / 2, rb = Math.min(q.bore / 2, R * 0.6), g = Math.min(q.b * 0.35, R * 0.25)
      return revolve([[rb, 0], [R, 0], [R, q.b * 0.18], [R - g, q.b * 0.5], [R, q.b * 0.82], [R, q.b], [rb, q.b]], 48)
    }
    case 'bolt': {
      const s = q.d * 1.5, k = q.d * 0.65
      const th = Array.from({ length: 36 }, (_, i) => (i / 36) * TAU)
      const head = extrude(hexOutline(s, th), [], k)
      const r = q.d / 2, c = r * 0.15
      return merge(head, revolve([[0, k], [r, k], [r, k + q.L - c], [r - c, k + q.L], [0, k + q.L]], 32))
    }
    case 'nut': {
      const s = q.d * 1.6, m = q.d * 0.8
      const th = Array.from({ length: 48 }, (_, i) => (i / 48) * TAU)
      return extrudeRing(hexOutline(s, th), polarAt(th, () => q.d / 2), m)
    }
    case 'washer': return q.D > q.d ? ring(q.d / 2, q.D / 2, 0, q.t) : null
    case 'key': return translate(box(q.L, q.w, q.h), [0, 0, 0])
    case 'plate': return box(q.L, q.W, q.T)
    case 'extrude': {
      const pr = p.sketch && sketchProfile(p.sketch)
      return pr ? extrude(pr.outer, pr.holes, q.depth) : null
    }
    case 'revolve': {
      const pr = p.sketch && sketchProfile(p.sketch)
      if (!pr) return null
      const prof = pr.outer.map(([x, y]) => [Math.max(0, x), y] as V2)
      return revolve(prof, 48, q.angle)
    }
  }
}

/* ─────────────── materials ─────────────── */
/* color = natural surface colour; shine = specular strength (0 matt … 1 polished) */
export const MATERIALS: { name: string; density: number; color: string; shine: number }[] = [
  { name: 'Steel (AISI 1045)', density: 7850, color: '#a7b1bf', shine: 0.75 },
  { name: 'Alloy steel (EN24)', density: 7840, color: '#8f9cb0', shine: 0.7 },
  { name: 'Cast iron (FG 260)', density: 7200, color: '#646c78', shine: 0.25 },
  { name: 'Stainless steel (SS 304)', density: 8000, color: '#c4ccd6', shine: 0.9 },
  { name: 'Aluminium (6061-T6)', density: 2700, color: '#d0d7e0', shine: 0.6 },
  { name: 'Brass (CuZn37)', density: 8440, color: '#d2a645', shine: 0.85 },
  { name: 'Nylon (PA6)', density: 1140, color: '#ece6d6', shine: 0.15 },
  { name: 'Titanium (Ti-6Al-4V)', density: 4430, color: '#9fa6ba', shine: 0.6 },
]
export const material = (name: string) => MATERIALS.find(m => m.name === name) || MATERIALS[0]

/** Paint / coating options. 'natural' shows the bare material. */
export const FINISHES: { key: string; label: string; color?: string; shine: number }[] = [
  { key: 'natural', label: 'Natural (bare metal)', shine: 0 },
  { key: 'blue', label: 'Painted — machine blue', color: '#2f62a8', shine: 0.35 },
  { key: 'grey', label: 'Painted — dark grey', color: '#4a525e', shine: 0.3 },
  { key: 'green', label: 'Painted — green', color: '#2f7d5b', shine: 0.35 },
  { key: 'orange', label: 'Painted — safety orange', color: '#e0691c', shine: 0.35 },
  { key: 'black', label: 'Black oxide', color: '#2a2e35', shine: 0.45 },
]
/** Colour and shine a part is drawn with. */
export const partLook = (p: Pick<Part, 'material' | 'finish'>) => {
  const f = FINISHES.find(x => x.key === p.finish)
  if (f?.color) return { color: f.color, shine: f.shine }
  const m = material(p.material)
  return { color: m.color, shine: m.shine }
}

/* ─────────────── STL export ─────────────── */
export function toSTL(name: string, meshes: Mesh[]) {
  const out: string[] = [`solid ${name.replace(/\s+/g, '_')}`]
  for (const m of meshes) for (const f of m.f) {
    const pts = f.map(i => m.v[i]), n = faceNormal(pts)
    for (let k = 1; k + 1 < pts.length; k++) {
      out.push(`facet normal ${n.map(x => x.toFixed(5)).join(' ')}`, 'outer loop')
      for (const p of [pts[0], pts[k], pts[k + 1]]) out.push(`vertex ${p.map(x => x.toFixed(4)).join(' ')}`)
      out.push('endloop', 'endfacet')
    }
  }
  out.push(`endsolid ${name.replace(/\s+/g, '_')}`)
  return out.join('\n')
}
