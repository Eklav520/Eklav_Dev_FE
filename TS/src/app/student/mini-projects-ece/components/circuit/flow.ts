/* Current flow along the wires, for the "watch the current" animation.
   The simulator knows the current into every pin of every part. Wires are ideal, so inside one
   net the current spreads over the wire segments by Kirchhoff's current law alone: on a tree of
   wires that answer is unique (solved by peeling leaves); where wires form a loop the split is
   made by treating every segment as a tiny resistance proportional to its length. */
import { toWorld, type Circuit } from './model'
import { partDef, pinsOf } from './parts'

type Pt = [number, number]
export type FlowEdge = { a: number; b: number; len: number }
export type FlowPin = { part: string; type: string; pin: number; node: number }
export type FlowGraph = { pts: Pt[]; edges: FlowEdge[]; pins: FlowPin[] }

const key = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`

/** Wire segments split at every junction / pin that lies on them, with the part pins attached. */
export const flowGraph = (c: Circuit): FlowGraph => {
  const ids = new Map<string, number>()
  const pts: Pt[] = []
  const id = (x: number, y: number) => {
    const k = key(x, y)
    let i = ids.get(k)
    if (i === undefined) { i = pts.length; ids.set(k, i); pts.push([Math.round(x), Math.round(y)]) }
    return i
  }
  const parts = c.parts.filter(p => partDef(p.type).kit === 'analog')
  const pinPts = parts.flatMap(p => pinsOf(p.type).map((o, k) => ({ p, k, at: toWorld(p, o.x, o.y) })))
  // every point a segment could be split at
  const cand: Pt[] = [...c.wires.flatMap(w => w.pts), ...pinPts.map(q => q.at)]
  const edges: FlowEdge[] = []
  const seen = new Set<string>()
  for (const w of c.wires) {
    for (let s = 1; s < w.pts.length; s++) {
      const [x1, y1] = w.pts[s - 1], [x2, y2] = w.pts[s]
      if (x1 === x2 && y1 === y2) continue
      const hor = y1 === y2, ver = x1 === x2
      const inner = cand.filter(([px, py]) =>
        (hor && py === y1 && px > Math.min(x1, x2) && px < Math.max(x1, x2)) ||
        (ver && px === x1 && py > Math.min(y1, y2) && py < Math.max(y1, y2)))
      const t = (q: Pt) => (hor ? (q[0] - x1) / (x2 - x1) : ver ? (q[1] - y1) / (y2 - y1) : 0)
      const chain = [[x1, y1] as Pt, ...inner.sort((m, n) => t(m) - t(n)), [x2, y2] as Pt]
      for (let i = 1; i < chain.length; i++) {
        const a = id(chain[i - 1][0], chain[i - 1][1]), b = id(chain[i][0], chain[i][1])
        if (a === b) continue
        const k = a < b ? `${a}-${b}` : `${b}-${a}`
        if (seen.has(k)) continue
        seen.add(k)
        edges.push({ a, b, len: Math.max(1, Math.hypot(pts[b][0] - pts[a][0], pts[b][1] - pts[a][1])) })
      }
    }
  }
  const pins: FlowPin[] = pinPts.filter(q => ids.has(key(q.at[0], q.at[1]))).map(q => ({ part: q.p.id, type: q.p.type, pin: q.k, node: ids.get(key(q.at[0], q.at[1]))! }))
  return { pts, edges, pins }
}

/** Where a point s px along an edge (from a) lies on the path walked through the circuit: off + sgn · s.
    Dots placed by this distance run on smoothly from wire to wire and through the parts. */
export type FlowPhase = { off: number; sgn: 1 | -1 }
export const flowPhases = (g: FlowGraph): { wires: FlowPhase[]; parts: Map<string, FlowPhase & { len: number; a: number; b: number }> } => {
  const wires: FlowPhase[] = g.edges.map(() => ({ off: 0, sgn: 1 }))
  const parts = new Map<string, FlowPhase & { len: number; a: number; b: number }>()
  const byPart = new Map<string, number[]>()
  g.pins.forEach(p => { const l = byPart.get(p.part) || []; l[p.pin] = p.node; byPart.set(p.part, l) })
  byPart.forEach((n, id) => { if (n.length === 2 && n[0] != null && n[1] != null) parts.set(id, { off: 0, sgn: 1, a: n[0], b: n[1], len: Math.hypot(g.pts[n[0]][0] - g.pts[n[1]][0], g.pts[n[0]][1] - g.pts[n[1]][1]) }) })
  const all: { a: number; b: number; len: number; ph: FlowPhase }[] = [...g.edges.map((e, k) => ({ ...e, ph: wires[k] })), ...[...parts.values()].map(p => ({ a: p.a, b: p.b, len: p.len, ph: p as FlowPhase }))]
  const at = new Map<number, number[]>()
  all.forEach((e, k) => [e.a, e.b].forEach(n => at.set(n, [...(at.get(n) || []), k])))
  const dist = new Map<number, number>(), used = new Set<number>()
  for (const root of at.keys()) {
    if (dist.has(root)) continue
    dist.set(root, 0)
    const stack = [root]
    while (stack.length) {
      const n = stack.pop()!
      for (const k of at.get(n)!) {
        if (used.has(k)) continue
        used.add(k)
        const e = all[k], fromA = e.a === n, d = dist.get(n)!, m = fromA ? e.b : e.a
        e.ph.sgn = fromA ? 1 : -1
        e.ph.off = fromA ? d : d + e.len
        if (!dist.has(m)) { dist.set(m, d + e.len); stack.push(m) }
      }
    }
  }
  return { wires, parts }
}

/** Dense solve of a small symmetric system (Gaussian elimination with partial pivoting). */
const solveDense = (n: number, A: Float64Array, b: Float64Array) => {
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r * n + c]) > Math.abs(A[p * n + c])) p = r
    if (Math.abs(A[p * n + c]) < 1e-15) continue
    if (p !== c) { for (let k = 0; k < n; k++) { const t = A[c * n + k]; A[c * n + k] = A[p * n + k]; A[p * n + k] = t } const t = b[c]; b[c] = b[p]; b[p] = t }
    for (let r = c + 1; r < n; r++) {
      const f = A[r * n + c] / A[c * n + c]
      if (!f) continue
      for (let k = c; k < n; k++) A[r * n + k] -= f * A[c * n + k]
      b[r] -= f * b[c]
    }
  }
  const x = new Float64Array(n)
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]
    for (let k = r + 1; k < n; k++) s -= A[r * n + k] * x[k]
    x[r] = Math.abs(A[r * n + r]) < 1e-15 ? 0 : s / A[r * n + r]
  }
  return x
}

/**
 * Current on every edge (positive = from edge.a to edge.b).
 * pinI(part) gives the current INTO each pin of the part, null for an unknown pin (e.g. Ground,
 * which closes the circuit through the common 0 V reference): unknown pins take up whatever
 * current is left over in their net.
 */
export type FlowResult = { flow: Float64Array; pin: Map<string, number> }
export const solveFlows = (g: FlowGraph, pinI: (partId: string, type: string) => (number | null)[] | null): FlowResult => {
  const n = g.pts.length
  const inj = new Float64Array(n)             // current injected into the wire network at a point
  const unknown: number[] = []
  const unknownPins: FlowPin[] = []
  const pin = new Map<string, number>()       // resolved current INTO every wired pin
  const cache = new Map<string, (number | null)[] | null>()
  for (const p of g.pins) {
    if (!cache.has(p.part)) cache.set(p.part, pinI(p.part, p.type))
    const cur = cache.get(p.part)
    const i = cur ? cur[p.pin] : null
    if (i == null || !isFinite(i)) { unknown.push(p.node); unknownPins.push(p) }
    else { inj[p.node] -= i; pin.set(`${p.part}:${p.pin}`, i) }                       // current into the part leaves the wires
  }
  const flow = new Float64Array(g.edges.length)
  const adj: number[][] = Array.from({ length: n }, () => [])
  g.edges.forEach((e, k) => { adj[e.a].push(k); adj[e.b].push(k) })

  // connected pieces of wire
  const comp = new Int32Array(n).fill(-1)
  let nc = 0
  for (let s = 0; s < n; s++) {
    if (comp[s] >= 0 || !adj[s].length) continue
    const stack = [s]; comp[s] = nc
    while (stack.length) { const u = stack.pop()!; for (const k of adj[u]) { const e = g.edges[k], v = e.a === u ? e.b : e.a; if (comp[v] < 0) { comp[v] = nc; stack.push(v) } } }
    nc++
  }
  // unknown pins absorb their piece's imbalance (Kirchhoff: the net must balance)
  const sum = new Float64Array(nc), nUnk = new Int32Array(nc)
  for (let i = 0; i < n; i++) if (comp[i] >= 0) sum[comp[i]] += inj[i]
  for (const u of unknown) if (comp[u] >= 0) nUnk[comp[u]]++
  for (const u of unknown) if (comp[u] >= 0) inj[u] -= sum[comp[u]] / nUnk[comp[u]]
  for (const p of unknownPins) if (comp[p.node] >= 0) pin.set(`${p.part}:${p.pin}`, sum[comp[p.node]] / nUnk[comp[p.node]])

  // peel leaves: a dangling end must pass all of its current on
  const deg = adj.map(a => a.length)
  const alive = new Uint8Array(g.edges.length).fill(1)
  const queue: number[] = []
  for (let i = 0; i < n; i++) if (deg[i] === 1) queue.push(i)
  while (queue.length) {
    const u = queue.pop()!
    if (deg[u] !== 1) continue
    const k = adj[u].find(x => alive[x])
    if (k === undefined) continue
    const e = g.edges[k], v = e.a === u ? e.b : e.a
    flow[k] = e.a === u ? inj[u] : -inj[u]
    inj[v] += inj[u]; inj[u] = 0
    alive[k] = 0; deg[u]--; deg[v]--
    if (deg[v] === 1) queue.push(v)
  }
  // what is left are loops of wire: split by segment length (each segment a tiny resistor)
  const core = [...Array(n).keys()].filter(i => deg[i] > 0)
  if (core.length > 1) {
    const byComp = new Map<number, number[]>()
    core.forEach(v => { const c = comp[v]; if (!byComp.has(c)) byComp.set(c, []); byComp.get(c)!.push(v) })
    for (const nodes of byComp.values()) {
      if (nodes.length < 2) continue
      const local = new Map(nodes.map((v, i) => [v, i]))
      const m = nodes.length - 1                // the first node is the reference
      const A = new Float64Array(m * m), b = new Float64Array(m)
      const edgesHere = g.edges.map((_e, k) => k).filter(k => alive[k] && local.has(g.edges[k].a))
      for (const k of edgesHere) {
        const e = g.edges[k], gg = 1 / e.len, i = local.get(e.a)! - 1, j = local.get(e.b)! - 1
        if (i >= 0) A[i * m + i] += gg
        if (j >= 0) A[j * m + j] += gg
        if (i >= 0 && j >= 0) { A[i * m + j] -= gg; A[j * m + i] -= gg }
      }
      nodes.forEach((v, i) => { if (i > 0) b[i - 1] = inj[v] })
      const phi = solveDense(m, A, b)
      const at = (v: number) => { const i = local.get(v)!; return i === 0 ? 0 : phi[i - 1] }
      for (const k of edgesHere) { const e = g.edges[k]; flow[k] = (at(e.a) - at(e.b)) / e.len }
    }
  }
  return { flow, pin }
}

/* ── trace: follow the current from the source's + terminal round the circuit back to its − ── */
export type TraceStep = { kind: 'start' | 'pass' | 'ground' | 'end'; part: string; d0: number; d1: number; i: number }
export type Trace = { pts: Pt[]; cum: number[]; len: number; steps: TraceStep[]; jumps: Set<number>; closed: boolean }

const SOURCES = ['dc', 'ac', 'isrc']

/** Walks the circuit along the current: at every junction it takes the branch carrying the most current. */
export const traceLoop = (g: FlowGraph, r: FlowResult): Trace | null => {
  const into = (p: FlowPin) => r.pin.get(`${p.part}:${p.pin}`) ?? 0
  let peak = 0
  r.pin.forEach(v => { peak = Math.max(peak, Math.abs(v)) })
  if (peak < 1e-9) return null
  const thr = peak * 1e-3
  // start: the source pin the current leaves from (most negative current into it)
  const cands = g.pins.filter(p => into(p) < -thr)
  const src = cands.filter(p => SOURCES.includes(p.type)).sort((a, b) => into(a) - into(b))[0] || cands.sort((a, b) => into(a) - into(b))[0]
  if (!src) return null
  const adj: number[][] = Array.from({ length: g.pts.length }, () => [])
  g.edges.forEach((e, k) => { adj[e.a].push(k); adj[e.b].push(k) })
  const pinsAt = new Map<number, FlowPin[]>()
  g.pins.forEach(p => { if (!pinsAt.has(p.node)) pinsAt.set(p.node, []); pinsAt.get(p.node)!.push(p) })
  const pinsOfPart = (id: string) => g.pins.filter(p => p.part === id)

  const pts: Pt[] = [g.pts[src.node]]
  const stepList: { kind: TraceStep['kind']; part: string; i: number; a: number; b: number }[] = [{ kind: 'start', part: src.part, i: -into(src), a: 0, b: 0 }]
  const jumps = new Set<number>()
  const usedEdge = new Set<number>(), usedPart = new Set<string>([src.part])
  let u = src.node, from: FlowPin | null = src, closed = false
  for (let guard = 0; guard < 600; guard++) {
    let best: { v: number; edge?: number; pin?: FlowPin } | null = null
    for (const k of adj[u]) {
      if (usedEdge.has(k)) continue
      const e = g.edges[k], f = e.a === u ? r.flow[k] : -r.flow[k]
      if (f > thr && (!best || f > best.v)) best = { v: f, edge: k }
    }
    for (const p of pinsAt.get(u) || []) {
      if (from && p.part === from.part && p.pin === from.pin) continue
      const v = into(p)
      if (v > thr && (!best || v > best.v)) best = { v, pin: p }
    }
    if (!best) break
    if (best.edge !== undefined) {
      const e = g.edges[best.edge]
      usedEdge.add(best.edge)
      u = e.a === u ? e.b : e.a
      pts.push(g.pts[u]); from = null
      continue
    }
    const p = best.pin!
    if (p.part === src.part) { stepList.push({ kind: 'end', part: p.part, i: best.v, a: pts.length - 1, b: pts.length - 1 }); closed = true; break }
    if (p.type === 'ground') {
      // the current returns through the common 0 V reference to another ground symbol
      const out = g.pins.filter(q => q.type === 'ground' && q.node !== p.node && into(q) < -thr).sort((a, b) => into(a) - into(b))[0]
      if (!out) break
      const a = pts.length - 1
      jumps.add(a)
      pts.push(g.pts[out.node])
      stepList.push({ kind: 'ground', part: p.part, i: best.v, a, b: pts.length - 1 })
      u = out.node; from = out
      continue
    }
    if (usedPart.has(p.part)) break
    usedPart.add(p.part)
    const exit = pinsOfPart(p.part).filter(q => q !== p).sort((a, b) => into(a) - into(b))[0]
    if (!exit || into(exit) > -thr * 0.1) break
    const a = pts.length - 1
    pts.push(g.pts[exit.node])
    stepList.push({ kind: 'pass', part: p.part, i: best.v, a, b: pts.length - 1 })
    u = exit.node; from = exit
  }
  if (stepList.length < 2) return null
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const len = cum[cum.length - 1]
  if (len < 1) return null
  const stepsOut: TraceStep[] = stepList.map(s => ({ kind: s.kind, part: s.part, i: s.i, d0: cum[s.a], d1: cum[s.b] }))
  return { pts, cum, len, steps: stepsOut, jumps, closed }
}

/** Point at distance d along a trace, and the polyline travelled so far. */
export const traceAt = (t: Trace, d: number): { at: Pt; done: Pt[] } => {
  const dd = Math.max(0, Math.min(t.len, d))
  let i = 1
  while (i < t.cum.length - 1 && t.cum[i] < dd) i++
  const seg = t.cum[i] - t.cum[i - 1] || 1, f = (dd - t.cum[i - 1]) / seg
  const [x1, y1] = t.pts[i - 1], [x2, y2] = t.pts[i]
  const at: Pt = [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f]
  return { at, done: [...t.pts.slice(0, i), at] }
}

/** The same route travelled the other way (electron flow: from − round to +). */
export const reverseTrace = (t: Trace): Trace => {
  const n = t.pts.length
  const pts = [...t.pts].reverse()
  const cum = t.cum.map(c => t.len - c).reverse()
  const jumps = new Set([...t.jumps].map(a => n - 2 - a))
  const flip = (k: TraceStep['kind']): TraceStep['kind'] => (k === 'start' ? 'end' : k === 'end' ? 'start' : k)
  const steps = t.steps.map(s => ({ ...s, kind: flip(s.kind), d0: t.len - s.d1, d1: t.len - s.d0 })).reverse()
  return { ...t, pts, cum, jumps, steps }
}
