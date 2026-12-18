/* ECE Virtual Labs: the circuit document (parts, wires, notes), geometry on the 20 px grid,
   engineering-number parsing / formatting and net connectivity. Shared by the editor and both simulators. */

export const GRID = 20

export type Kit = 'analog' | 'digital'
export type Props = Record<string, string | number | boolean>
export type Part = { id: string; type: string; name: string; x: number; y: number; rot: number; flip?: boolean; props: Props }
export type Wire = { id: string; pts: [number, number][] }
export type Note = { id: string; x: number; y: number; text: string }
export type Circuit = { kit: Kit; parts: Part[]; wires: Wire[]; notes: Note[]; settings?: { timebase?: number; start?: 'op' | 'zero' } }

export const emptyCircuit = (kit: Kit = 'analog'): Circuit => ({ kit, parts: [], wires: [], notes: [] })

let seq = 0
export const uid = (p = 'x') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`

export const snap = (v: number) => Math.round(v / GRID) * GRID

/** A local pin offset → world position for a part's rotation (clockwise degrees) and mirror. */
export const toWorld = (part: Pick<Part, 'x' | 'y' | 'rot' | 'flip'>, lx: number, ly: number): [number, number] => {
  let x = part.flip ? -lx : lx, y = ly
  const r = ((part.rot % 360) + 360) % 360
  for (let i = 0; i < r / 90; i++) { const t = x; x = -y; y = t }
  return [part.x + x, part.y + y]
}

/* ── engineering numbers ── */

const PREFIX: Record<string, number> = { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, meg: 1e6, G: 1e9 }

/** "4.7k", "10u", "0.1µF", "2.2 MΩ", "1e-3" → number (NaN when it can't be read) */
export const parseEng = (input: string | number): number => {
  if (typeof input === 'number') return input
  const s = String(input).trim().replace(/\s+/g, '').replace(/(ohms?|Ω|F|H|V|A|Hz|W|s)$/i, '')
  const m = s.match(/^([-+]?\d*\.?\d+(?:e[-+]?\d+)?)(meg|[fpnuµmkKMG])?$/i)
  if (!m) return NaN
  const unit = m[2] ? (m[2].toLowerCase() === 'meg' ? 'meg' : m[2] === 'K' ? 'k' : m[2]) : ''
  return parseFloat(m[1]) * (unit ? PREFIX[unit] ?? 1 : 1)
}

const STEPS: [number, string][] = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]
/** 4700, 'Ω' → "4.7 kΩ"; 0.000001, 'F' → "1 µF" */
export const fmtEng = (v: number, unit = '', digits = 3): string => {
  if (!isFinite(v)) return '—'
  if (v === 0) return `0 ${unit}`.trim()
  const a = Math.abs(v)
  const [mul, pre] = STEPS.find(([m]) => a >= m * 0.9995) || STEPS[STEPS.length - 1]
  const n = v / mul
  const txt = Math.abs(n) >= 100 ? n.toFixed(Math.max(0, digits - 3)) : Math.abs(n) >= 10 ? n.toFixed(Math.max(0, digits - 2)) : n.toFixed(Math.max(0, digits - 1))
  return `${parseFloat(txt)} ${pre}${unit}`.trim()
}

/* ── connectivity ── */

const key = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`

export type PinRef = { part: Part; pin: number; x: number; y: number }
export type Nets = {
  /** net index for each part's pins: pinNet[part.id][pinIndex] */
  pinNet: Record<string, number[]>
  /** net index of every wire */
  wireNet: Record<string, number>
  count: number
  /** grid points where three or more conductors meet (junction dots) */
  junctions: [number, number][]
}

/** Connectivity of a circuit: pins and wire points that touch share a net. pinsOf gives each part's local pin offsets. */
export const buildNets = (c: Circuit, pinsOf: (type: string) => { x: number; y: number }[]): Nets => {
  const parent = new Map<string, string>()
  const find = (k: string): string => {
    let r = k
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!
    let n = k
    while (parent.has(n) && parent.get(n) !== r) { const nx = parent.get(n)!; parent.set(n, r); n = nx }
    if (!parent.has(r)) parent.set(r, r)
    return r
  }
  const union = (a: string, b: string) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb) }
  const degree = new Map<string, number>()
  const bump = (k: string, n = 1) => degree.set(k, (degree.get(k) || 0) + n)

  // every pin and wire vertex is a point; wires join their vertices
  const pins: { part: Part; pts: [number, number][] }[] = c.parts.map(p => ({ part: p, pts: pinsOf(p.type).map(o => toWorld(p, o.x, o.y)) }))
  pins.forEach(({ pts }) => pts.forEach(([x, y]) => { find(key(x, y)); bump(key(x, y)) }))
  for (const w of c.wires) {
    w.pts.forEach(([x, y], i) => {
      find(key(x, y))
      if (i > 0) union(key(x, y), key(w.pts[i - 1][0], w.pts[i - 1][1]))
      // a wire's ends count once, a bend twice (two segments) but a bend is not a junction
      bump(key(x, y), i === 0 || i === w.pts.length - 1 ? 1 : 2)
    })
  }
  // a point lying on the inside of another wire's segment joins it (T junction)
  const points = [...new Set([...parent.keys()])].map(k => k.split(',').map(Number) as [number, number])
  for (const w of c.wires) {
    for (let i = 1; i < w.pts.length; i++) {
      const [x1, y1] = w.pts[i - 1], [x2, y2] = w.pts[i]
      for (const [px, py] of points) {
        if ((px === x1 && py === y1) || (px === x2 && py === y2)) continue
        const onH = y1 === y2 && py === y1 && px > Math.min(x1, x2) && px < Math.max(x1, x2)
        const onV = x1 === x2 && px === x1 && py > Math.min(y1, y2) && py < Math.max(y1, y2)
        if (onH || onV) { union(key(px, py), key(x1, y1)); bump(key(px, py), 2) }
      }
    }
  }
  const ids = new Map<string, number>()
  const netOf = (k: string) => { const r = find(k); if (!ids.has(r)) ids.set(r, ids.size); return ids.get(r)! }
  const pinNet: Record<string, number[]> = {}
  pins.forEach(({ part, pts }) => { pinNet[part.id] = pts.map(([x, y]) => netOf(key(x, y))) })
  const wireNet: Record<string, number> = {}
  c.wires.forEach(w => { wireNet[w.id] = netOf(key(w.pts[0][0], w.pts[0][1])) })
  const junctions = [...degree.entries()].filter(([, d]) => d >= 3).map(([k]) => k.split(',').map(Number) as [number, number])
    .filter(([x, y]) => c.wires.some(w => w.pts.some(p => p[0] === x && p[1] === y) || w.pts.some((p, i) => i > 0 && onSeg(w.pts[i - 1], p, x, y))))
  return { pinNet, wireNet, count: ids.size, junctions }
}

const onSeg = (a: [number, number], b: [number, number], x: number, y: number) =>
  (a[1] === b[1] && y === a[1] && x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0])) ||
  (a[0] === b[0] && x === a[0] && y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1]))

/** Distance from a point to a wire (for hit testing). */
export const distToWire = (w: Wire, x: number, y: number) => {
  let best = Infinity
  for (let i = 1; i < w.pts.length; i++) {
    const [x1, y1] = w.pts[i - 1], [x2, y2] = w.pts[i]
    const dx = x2 - x1, dy = y2 - y1
    const len2 = dx * dx + dy * dy || 1
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2))
    best = Math.min(best, Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)))
  }
  return best
}

/** Orthogonal route from a to b (horizontal first, or vertical first). */
export const route = (a: [number, number], b: [number, number], vertFirst = false): [number, number][] => {
  if (a[0] === b[0] || a[1] === b[1]) return [a, b]
  return vertFirst ? [a, [a[0], b[1]], b] : [a, [b[0], a[1]], b]
}

/** Removes repeated and collinear middle points. */
export const tidy = (pts: [number, number][]): [number, number][] => {
  const out: [number, number][] = []
  for (const p of pts) {
    const last = out[out.length - 1]
    if (last && last[0] === p[0] && last[1] === p[1]) continue
    if (out.length >= 2) {
      const a = out[out.length - 2], b = out[out.length - 1]
      if ((a[0] === b[0] && b[0] === p[0]) || (a[1] === b[1] && b[1] === p[1])) out.pop()
    }
    out.push(p)
  }
  return out
}

/** Next free designator for a prefix: R1, R2… */
export const nextName = (c: Circuit, prefix: string) => {
  const used = new Set(c.parts.map(p => p.name))
  for (let i = 1; ; i++) if (!used.has(`${prefix}${i}`)) return `${prefix}${i}`
}
