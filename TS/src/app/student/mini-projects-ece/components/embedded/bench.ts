/* ECE Virtual Labs → Embedded Systems Lab: the breadboard document. Parts sit on a grid of breadboard holes (or beside
   the board, like real modules), jumper wires join any two terminals, and nets are worked out from the way a real
   breadboard is connected inside: each half column of five holes is one strip, each power rail is one strip. */
import type { Dev } from './arduino'

export type BKind = Dev['k'] | 'resistor' | 'motor' | 'battery'
/** x, y: grid position of pin 0 (one unit = one hole). rot: quarter turns, only for parts with two legs. */
export type BPart = { id: string; k: BKind; x: number; y: number; rot?: number; label: string; color?: string; ohms?: number }
/** a, b: terminal ids — `u:13` (Arduino), `h:x:y` (hole), `p:id:n` (pin n of a part that is beside the board) */
export type BWire = { id: string; a: string; b: string; color: string }
export type Bench = { cols: number; parts: BPart[]; wires: BWire[] }

export const RED = '#ef4444', BLACK = '#1f2937'
export const WIRE_COLORS = ['#facc15', '#22c55e', '#3b82f6', '#a855f7', '#f97316', '#06b6d4', '#ec4899', '#84cc16', '#f8fafc', '#14b8a6']

/* ── the breadboard ── */
export const ROW = { 'T+': 0, 'T-': 1, a: 3, b: 4, c: 5, d: 6, e: 7, f: 10, g: 11, h: 12, i: 13, j: 14, 'B+': 16, 'B-': 17 } as const
const ROW_NAME = new Map<number, string>(Object.entries(ROW).map(([n, y]) => [y, n]))
export const rowName = (y: number) => ROW_NAME.get(y)
export const isHole = (cols: number, x: number, y: number) => x >= 0 && x < cols && ROW_NAME.has(y)
export const hole = (x: number, y: number) => `h:${x}:${y}`
/** the metal strip a hole belongs to */
export const stripOf = (x: number, y: number) => (y <= 1 ? (y ? 'rT-' : 'rT+') : y >= 16 ? (y === 17 ? 'rB-' : 'rB+') : `${y <= 7 ? 't' : 'b'}${x}`)

/* ── parts ── */
export type PartSpec = { name: string; pins: { n: string; x: number; y: number }[]; rotates?: boolean }
const row = (names: string[], step = 1) => names.map((n, i) => ({ n, x: i * step, y: 0 }))
export const SPEC: Record<BKind, PartSpec> = {
  resistor: { name: 'resistor', pins: row(['1', '2'], 3), rotates: true },
  led: { name: 'LED', pins: row(['A (+)', 'K (−)']), rotates: true },
  rgb: { name: 'RGB LED', pins: row(['R', 'K (−)', 'G', 'B']) },
  traffic: { name: 'traffic light', pins: row(['R', 'Y', 'G', 'GND']) },
  button: { name: 'push button', pins: [{ n: '1a', x: 0, y: 0 }, { n: '2a', x: 2, y: 0 }, { n: '1b', x: 0, y: 3 }, { n: '2b', x: 2, y: 3 }] },
  pot: { name: 'potentiometer', pins: row(['1', 'W', '2'], 2) },
  lm35: { name: 'LM35 sensor', pins: row(['VCC', 'OUT', 'GND']) },
  ldr: { name: 'LDR', pins: row(['1', '2'], 2), rotates: true },
  buzzer: { name: 'buzzer', pins: row(['+', '−'], 2), rotates: true },
  servo: { name: 'servo motor', pins: row(['GND', 'V+', 'SIG']) },
  lcd: { name: 'LCD 16×2', pins: row(['VSS', 'VDD', 'VO', 'RS', 'RW', 'E', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'A', 'K']) },
  seg7: { name: '7-segment display', pins: [...row(['g', 'f', 'COM', 'a', 'b']), ...row(['e', 'd', 'COM', 'c', 'dp']).map(p => ({ ...p, y: 6 }))] },
  sonar: { name: 'HC-SR04 sensor', pins: row(['VCC', 'TRIG', 'ECHO', 'GND']) },
  motor: { name: 'DC motor', pins: row(['+', '−'], 2), rotates: true },
  battery: { name: '9 V battery', pins: row(['+', '−'], 2), rotates: true },
}
/** pin numbers of segments a … g */
export const SEG_PIN = [3, 4, 8, 6, 5, 1, 0]
/** pin numbers of RS, E, D4 … D7 */
export const LCD_PIN = [3, 5, 10, 11, 12, 13]

/** grid positions of a part's pins */
export const pinsAt = (p: BPart): [number, number][] => SPEC[p.k].pins.map(({ x, y }) => {
  for (let i = 0; i < (p.rot || 0) % 4; i++) { const t = x; x = -y || 0; y = t }
  return [p.x + x, p.y + y]
})

/** Why a part can't be put there, or '' when it fits. */
export const placementError = (b: Bench, p: BPart): string => {
  const pts = pinsAt(p)
  const on = pts.filter(([x, y]) => isHole(b.cols, x, y))
  if (!on.length) return ''
  if (on.length < pts.length) return `Not every leg of ${p.label} reaches a hole. Move it fully onto the breadboard, or fully off it.`
  const used = new Set([...b.parts.filter(q => q.id !== p.id).flatMap(q => pinsAt(q).map(([x, y]) => hole(x, y))), ...b.wires.flatMap(w => [w.a, w.b])])
  return on.some(([x, y]) => used.has(hole(x, y))) ? 'That hole is already in use. Choose another hole of the same column: the five holes are joined.' : ''
}

/** Wires can end on part pins that hang beside the board; they come off when the part is removed or plugged in. */
export const pruneWires = (b: Bench): Bench => {
  const ok = (t: string) => {
    if (!t.startsWith('p:')) return true
    const [, id, n] = t.split(':')
    const p = b.parts.find(q => q.id === id)
    const at = p && pinsAt(p)[+n]
    return !!at && !isHole(b.cols, at[0], at[1])
  }
  return { ...b, wires: b.wires.filter(w => ok(w.a) && ok(w.b)) }
}

/* ── nets ── */
export type BNets = { node: (terminal: string) => string; pin: (p: BPart, n: number) => string }
export const netsOf = (b: Bench): BNets => {
  const up = new Map<string, string>()
  const find = (k: string): string => { let r = k; while (up.has(r)) r = up.get(r)!; return r }
  // the Arduino's own nets always give their name to the group
  const rank = (k: string) => (k === 'gnd' ? 4 : k === '5v' ? 3 : k === '3v3' ? 2 : k[0] === 'u' ? 1 : 0)
  const join = (a: string, c: string) => { const x = find(a), y = find(c); if (x !== y) { if (rank(x) >= rank(y)) up.set(y, x); else up.set(x, y) } }
  const raw = (t: string): string => {
    const [k, i, j] = t.split(':')
    if (k === 'u') return i.startsWith('GND') ? 'gnd' : i === '5V' ? '5v' : i === '3V3' ? '3v3' : `u${i}`
    if (k === 'h') return stripOf(+i, +j)
    const p = b.parts.find(q => q.id === i)
    const at = p && pinsAt(p)[+j]
    return at && isHole(b.cols, at[0], at[1]) ? stripOf(at[0], at[1]) : t
  }
  b.parts.forEach(p => {
    const t = (n: number) => raw(`p:${p.id}:${n}`)
    if (p.k === 'button') { join(t(0), t(2)); join(t(1), t(3)) }
    if (p.k === 'seg7') join(t(2), t(7))
  })
  b.wires.forEach(w => join(raw(w.a), raw(w.b)))
  return { node: t => find(raw(t)), pin: (p, n) => find(raw(`p:${p.id}:${n}`)) }
}

/** The devices as the rest of the lab knows them, with the Arduino pin each one is wired to (−1 when it is not). */
export const devsOf = (b: Bench): Dev[] => {
  const N = netsOf(b)
  const unoOf = new Map<string, number>()
  for (let p = 19; p >= 0; p--) unoOf.set(N.node(`u:${p}`), p)
  const res = b.parts.filter(p => p.k === 'resistor').map(p => [N.pin(p, 0), N.pin(p, 1)])
  /** the Arduino pin on this net, or the nearest one through series resistors */
  const reach = (start: string): number => {
    let edge = [start]
    const seen = new Set(edge)
    for (let hop = 0; hop < 4 && edge.length; hop++) {
      for (const n of edge) if (unoOf.has(n)) return unoOf.get(n)!
      const next: string[] = []
      for (const n of edge) {
        if (n === 'gnd' || n === '5v' || n === '3v3') continue
        for (const [x, y] of res) { const o = x === n ? y : y === n ? x : ''; if (o && !seen.has(o)) { seen.add(o); next.push(o) } }
      }
      edge = next
    }
    return -1
  }
  return b.parts.flatMap((p): Dev[] => {
    const at = (n: number) => reach(N.pin(p, n))
    const either = (x: number, y: number) => { const v = at(x); return v >= 0 ? v : at(y) }
    const { id, label } = p
    switch (p.k) {
      case 'led': return [{ k: 'led', id, pin: either(0, 1), color: p.color || RED, label }]
      case 'rgb': return [{ k: 'rgb', id, r: at(0), g: at(2), b: at(3), label }]
      case 'traffic': return [{ k: 'traffic', id, r: at(0), y: at(1), g: at(2), label }]
      case 'button': return [{ k: 'button', id, pin: either(0, 1), pull: N.pin(p, 0) === '5v' || N.pin(p, 1) === '5v' ? 'down' : 'up', label }]
      case 'pot': return [{ k: 'pot', id, pin: at(1), label }]
      case 'lm35': return [{ k: 'lm35', id, pin: at(1), label }]
      case 'ldr': return [{ k: 'ldr', id, pin: either(1, 0), label }]
      case 'buzzer': return [{ k: 'buzzer', id, pin: either(0, 1), label }]
      case 'servo': return [{ k: 'servo', id, pin: at(2), label }]
      case 'lcd': return [{ k: 'lcd', id, pins: LCD_PIN.map(at), label }]
      case 'seg7': return [{ k: 'seg7', id, pins: SEG_PIN.map(at), label }]
      case 'sonar': return [{ k: 'sonar', id, trig: at(1), echo: at(2), label }]
      default: return []
    }
  })
}

/* ── ready-made wiring ── */
export const emptyBench = (): Bench => ({ cols: 30, parts: [], wires: [] })

/** Wire a list of devices onto a breadboard the way a lab manual shows it (reference wiring, and older saved designs). */
export const autoWire = (devs: Dev[]): Bench => {
  const parts: BPart[] = [], wires: BWire[] = []
  let c = 2, topX = 1, botX = 1, ci = 0, rn = 0, n = 0
  let topRails = false
  const usedRail = new Set<string>([hole(0, ROW['B+']), hole(0, ROW['B-'])])
  const wire = (a: string, b: string, color = WIRE_COLORS[ci++ % WIRE_COLORS.length]) => { wires.push({ id: `w${++n}`, a, b, color }) }
  const rail = (x: number, y: number) => {
    let k = x
    while (usedRail.has(hole(k, y))) k++
    usedRail.add(hole(k, y))
    if (y <= 1) topRails = true
    return hole(k, y)
  }
  const gnd = (from: string, x: number, top = false) => wire(from, rail(x, top ? ROW['T-'] : ROW['B-']), BLACK)
  const vcc = (from: string, x: number, top = false) => wire(from, rail(x, top ? ROW['T+'] : ROW['B+']), RED)
  const uno = (p: number, to: string) => { if (p >= 0) wire(`u:${p}`, to) }
  const res = (x: number, y: number, ohms: number, rot = 1) => { rn++; parts.push({ id: `R${rn}`, k: 'resistor', x, y, rot, label: `R${rn}`, ohms }) }
  const H = (x: number, r: keyof typeof ROW) => hole(x, ROW[r])
  for (const d of devs) {
    const base = { id: d.id, k: d.k, label: d.label }
    const P = (k: number) => `p:${d.id}:${k}`
    switch (d.k) {
      case 'led':
        res(c, ROW.e, 220); parts.push({ ...base, x: c, y: ROW.h, color: d.color })
        uno(d.pin, H(c, 'a')); gnd(H(c + 1, 'j'), c + 1); c += 5; break
      case 'rgb':
        parts.push({ ...base, x: c, y: ROW.h })
        for (const [o, p] of [[0, d.r], [2, d.g], [3, d.b]]) { res(c + o, ROW.e, 220); uno(p, H(c + o, 'a')) }
        gnd(H(c + 1, 'j'), c + 1); c += 7; break
      case 'button':
        parts.push({ ...base, x: c, y: ROW.e })
        uno(d.pin, H(c, 'a'))
        if (d.pull === 'down') { vcc(H(c + 2, 'j'), c + 2); res(c, ROW.i, 10000, 0); gnd(H(c + 3, 'j'), c + 3) } else gnd(H(c + 2, 'j'), c + 2)
        c += 6; break
      case 'pot':
        parts.push({ ...base, x: c, y: ROW.h })
        gnd(H(c, 'j'), c); uno(d.pin, H(c + 2, 'j')); vcc(H(c + 4, 'j'), c + 4); c += 8; break
      case 'lm35':
        parts.push({ ...base, x: c, y: ROW.h })
        vcc(H(c, 'j'), c); uno(d.pin, H(c + 1, 'j')); gnd(H(c + 2, 'j'), c + 2); c += 6; break
      case 'ldr':
        parts.push({ ...base, x: c, y: ROW.h }); res(c + 2, ROW.e, 10000)
        vcc(H(c, 'j'), c); uno(d.pin, H(c + 2, 'j')); gnd(H(c + 2, 'a'), c + 2, true); c += 7; break
      case 'buzzer':
        parts.push({ ...base, x: c, y: ROW.h })
        uno(d.pin, H(c, 'f')); gnd(H(c + 2, 'j'), c + 2); c += 7; break
      case 'seg7':
        parts.push({ ...base, x: c, y: ROW.c })
        d.pins.forEach((p, s) => {
          const k = SEG_PIN[s], x = c + (k % 5), r = c + 7 + s
          res(r, ROW.e, 220); uno(p, H(r, 'a')); wire(H(r, 'i'), k < 5 ? H(x, 'a') : H(x, 'i'))
        })
        gnd(H(c + 2, 'j'), c + 2); c += 16; break
      case 'traffic': {
        const x = botX + 1; botX += 7
        parts.push({ ...base, x, y: 20 })
        ;[d.r, d.y, d.g].forEach((p, k) => uno(p, P(k))); gnd(P(3), x + 3); break
      }
      case 'servo': {
        const x = botX + 3; botX += 11
        parts.push({ ...base, x, y: 20 })
        gnd(P(0), x); vcc(P(1), x + 1); uno(d.pin, P(2)); break
      }
      case 'sonar': {
        const x = topX + 3; topX += 11
        parts.push({ ...base, x, y: -3 })
        vcc(P(0), x, true); uno(d.trig, P(1)); uno(d.echo, P(2)); gnd(P(3), x + 3, true); break
      }
      case 'lcd': {
        const x = topX + 1; topX += 20
        parts.push({ ...base, x, y: -3 })
        gnd(P(0), x, true); vcc(P(1), x + 1, true); gnd(P(2), x + 2, true); gnd(P(4), x + 4, true); vcc(P(14), x + 14, true); gnd(P(15), x + 15, true)
        LCD_PIN.forEach((k, i) => uno(d.pins[i], P(k))); break
      }
    }
  }
  const cols = Math.max(30, c + 1, topX + 1, botX + 1, ...[...usedRail].map(h => +h.split(':')[1] + 3))
  if (devs.length) {
    wire('u:5V', hole(0, ROW['B+']), RED); wire('u:GND2', hole(0, ROW['B-']), BLACK)
    if (topRails) { wire(hole(cols - 1, ROW['B+']), hole(cols - 1, ROW['T+']), RED); wire(hole(cols - 2, ROW['B-']), hole(cols - 2, ROW['T-']), BLACK) }
  }
  return { cols, parts, wires }
}
