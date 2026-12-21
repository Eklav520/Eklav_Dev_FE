/* ECE Virtual Labs → Embedded Systems Lab: the electricity on the breadboard. The wiring is turned into a circuit for
   the analog solver (Arduino pins become a voltage behind their real output resistance), so inputs read true voltages
   and parts that are connected wrongly are damaged. PWM is solved once for every combination of pins that are high. */
import { AnalogSim } from '../circuit/analog'
import type { Fault } from '../circuit/damage'
import { fmtEng, type Part, type Props } from '../circuit/model'
import { pinName, type Bus, type Uno } from './arduino'
import { LCD_PIN, netsOf, SEG_PIN, SPEC, type Bench, type BNets, type BPart } from './bench'

const R_PIN = 25, R_PULLUP = 35e3, R_OFF = 1e9
const LED_NAME: Record<string, string> = { '#ef4444': 'red', '#22c55e': 'green', '#facc15': 'yellow', '#3b82f6': 'blue', '#f97316': 'red', '#f8fafc': 'white' }
type PinState = 'in' | 'low' | 'high' | 'pullup'

export type Solution = {
  v: (node: string) => number
  /** current into the first terminal of an element */
  i: (element: string) => number
  /** modules whose supply is right */
  ok: Set<string>
  /** nets that nothing sets to a definite voltage */
  floating: Set<string>
}
type Phase = { w: number; s: Solution }
type Element = { id: string; part: string; type: string; nodes: string[] }

export class BoardSim implements Bus {
  readonly nets: BNets
  readonly unoNode: string[]
  private el: Element[] = []
  private props = new Map<string, Props>()
  private sim: AnalogSim
  private index = new Map<string, number>()
  private cache = new Map<string, Solution>()
  private pins: number[] = []
  private last: { u: Uno; rev: number; tone?: number; ph: Phase[] } | null = null

  constructor(readonly bench: Bench, readonly broken: Set<string>) {
    const N = (this.nets = netsOf(bench))
    this.unoNode = Array.from({ length: 20 }, (_, p) => N.node(`u:${p}`))
    const add = (part: string, sub: string, type: string, nodes: string[], props: Props) => {
      if (broken.has(part)) return
      const id = sub ? `${part}.${sub}` : part
      this.el.push({ id, part, type, nodes })
      this.props.set(id, props)
    }
    /** a voltage V behind a resistance R, as a current source in parallel with R */
    const source = (part: string, sub: string, plus: string, minus: string, V: number, R: number) => {
      add(part, `${sub}i`, 'isrc', [plus, minus], { I: V / R })
      add(part, `${sub}r`, 'resistor', [plus, minus], { R })
    }
    // a rail that is shorted to GND has the same node at both ends
    add('uno:5V', '', 'dc', [N.node('u:5V'), 'gnd'], { V: 5 })
    add('uno:3V3', '', 'dc', [N.node('u:3V3'), 'gnd'], { V: 3.3 })
    const used = new Set(bench.parts.flatMap(p => SPEC[p.k].pins.map((_, k) => N.pin(p, k))))
    this.unoNode.forEach((n, p) => {
      const alone = n === `u${p}` && !used.has(n) && this.unoNode.filter(m => m === n).length === 1
      if (alone || broken.has(`pin:${p}`)) return
      this.pins.push(p)
      source(`pin:${p}`, '', n, 'gnd', 0, R_OFF)
    })
    for (const p of bench.parts) {
      const t = (k: number) => N.pin(p, k)
      const led = (sub: string, a: string, k: string, color: string) => add(p.id, sub, 'led', [a, k], { color })
      const res = (sub: string, a: string, b: string, R: number) => add(p.id, sub, 'resistor', [a, b], { R })
      switch (p.k) {
        case 'resistor': res('', t(0), t(1), p.ohms || 220); break
        case 'led': led('', t(0), t(1), LED_NAME[p.color || ''] || 'red'); break
        case 'rgb': led('r', t(0), t(1), 'red'); led('g', t(2), t(1), 'green'); led('b', t(3), t(1), 'blue'); break
        case 'traffic': ['red', 'yellow', 'green'].forEach((color, k) => { res(`${k}s`, t(k), `${p.id}#${k}`, 220); led(String(k), `${p.id}#${k}`, t(3), color) }); break
        case 'seg7': SEG_PIN.forEach((k, s) => led(String(s), t(k), t(2), 'red')); break
        case 'button': add(p.id, '', 'button', [t(0), t(1)], { closed: false }); break
        case 'pot': add(p.id, '', 'pot', [t(0), t(2), t(1)], { R: 10e3, pos: 50 }); break
        case 'ldr': res('', t(0), t(1), 1e4); break
        case 'buzzer': res('', t(0), t(1), 1000); break
        case 'motor': res('', t(0), t(1), 20); break
        case 'battery': source(p.id, '', t(0), t(1), 9, 1.5); break
        case 'lm35': res('load', t(0), t(2), 5e4); source(p.id, 'out', t(1), t(2), 0, R_OFF); break
        case 'sonar': res('load', t(0), t(3), 330); res('trig', t(1), t(3), 1e6); source(p.id, 'echo', t(2), t(3), 0, 1000); break
        case 'servo': res('load', t(1), t(0), 330); res('sig', t(2), t(0), 1e6); break
        // RW is pulled up inside the module; VO without a wire drifts to VDD (no contrast)
        case 'lcd': res('load', t(1), t(0), 3000); res('light', t(14), t(15), 330); res('vo', t(2), t(1), 1e4); res('rw', t(4), t(1), 5e4); break
      }
    }
    ;['gnd', ...this.el.flatMap(e => e.nodes)].forEach(n => { if (!this.index.has(n)) this.index.set(n, this.index.size) })
    const parts: Part[] = [
      { id: 'GND', type: 'ground', name: 'GND', x: 0, y: 0, rot: 0, props: {} },
      ...this.el.map(e => ({ id: e.id, type: e.type, name: e.id, x: 0, y: 0, rot: 0, props: this.props.get(e.id)! })),
    ]
    const pinNet: Record<string, number[]> = { GND: [0] }
    this.el.forEach(e => { pinNet[e.id] = e.nodes.map(n => this.index.get(n)!) })
    this.sim = new AnalogSim({ kit: 'analog', parts, wires: [], notes: [] }, [], { pinNet, wireNet: {}, count: this.index.size, junctions: [] })
  }

  private set(id: string, patch: Props) { const p = this.props.get(id); if (p) Object.assign(p, patch) }
  private drive(part: string, sub: string, V: number, R: number) { this.set(`${part}.${sub}i`, { I: V / R }); this.set(`${part}.${sub}r`, { R }) }

  private solve(states: PinState[], inputs: Record<string, number>): Solution {
    const key = `${states.join()}|${this.bench.parts.map(p => inputs[p.id] ?? '').join()}`
    const hit = this.cache.get(key)
    if (hit) return hit
    for (const p of this.pins) {
      const s = states[p]
      this.drive(`pin:${p}`, '', s === 'high' || s === 'pullup' ? 5 : 0, s === 'in' ? R_OFF : s === 'pullup' ? R_PULLUP : R_PIN)
    }
    for (const p of this.bench.parts) {
      const v = inputs[p.id]
      if (p.k === 'button') this.set(p.id, { closed: (v ?? 0) > 0 })
      if (p.k === 'pot') this.set(p.id, { pos: ((v ?? 512) / 1023) * 100 })
      // 200 kΩ in the dark … 2 kΩ in bright light
      if (p.k === 'ldr') this.set(p.id, { R: 200000 * Math.pow(10, (-2 * Math.max(0, Math.min(100, v ?? 70))) / 100) })
    }
    const N = this.nets
    const V = (n: string) => { const k = this.index.get(n); return k === undefined ? 0 : this.sim.netVoltage(k) }
    // a sensor only drives its output while its own supply is right, which depends on the solution itself
    let ok = new Set<string>()
    for (let pass = 0; pass < 3; pass++) {
      for (const p of this.bench.parts) if (p.k === 'lm35') this.drive(p.id, 'out', ok.has(p.id) ? Math.max(0, (inputs[p.id] ?? 25) * 0.01) : 0, ok.has(p.id) ? 100 : R_OFF)
      this.sim.operatingPoint()
      const now = new Set<string>()
      for (const p of this.bench.parts) {
        const across = (a: number, b: number) => V(N.pin(p, a)) - V(N.pin(p, b))
        const s = p.k === 'lm35' ? across(0, 2) : p.k === 'sonar' ? across(0, 3) : p.k === 'servo' || p.k === 'lcd' ? across(1, 0) : 0
        if (!this.broken.has(p.id) && s >= (p.k === 'lm35' ? 4 : 4.4)) now.add(p.id)
      }
      const same = now.size === ok.size && [...now].every(x => ok.has(x))
      ok = now
      if (same) break
    }
    const volts = new Map([...this.index.keys()].map(n => [n, V(n)]))
    const cur = new Map(this.el.map(e => [e.id, this.sim.pinCurrents(e.id)?.[0] ?? 0]))
    const sol: Solution = { v: n => volts.get(n) ?? 0, i: e => cur.get(e) ?? 0, ok, floating: this.floating(states, inputs, ok) }
    if (this.cache.size > 300) this.cache.clear()
    this.cache.set(key, sol)
    return sol
  }

  private floating(states: PinState[], inputs: Record<string, number>, ok: Set<string>): Set<string> {
    const driven = new Set<string>(['gnd', '5v', '3v3'])
    for (const p of this.pins) if (states[p] !== 'in') driven.add(this.unoNode[p])
    const link: [string, string][] = []
    for (const e of this.el) {
      const p = this.bench.parts.find(q => q.id === e.part)
      if (!p || e.type === 'isrc') continue
      if (p.k === 'battery') { driven.add(e.nodes[0]); driven.add(e.nodes[1]); continue }
      if (e.id === `${p.id}.outr` || e.id === `${p.id}.echor`) { if (ok.has(p.id)) driven.add(e.nodes[0]); continue }
      if (e.type === 'button' && !((inputs[p.id] ?? 0) > 0)) continue
      if (Number(this.props.get(e.id)?.R) >= 1e6) continue
      for (let k = 1; k < e.nodes.length; k++) link.push([e.nodes[0], e.nodes[k]])
    }
    for (let grew = true; grew;) {
      grew = false
      for (const [a, b] of link) if (driven.has(a) !== driven.has(b)) { driven.add(a); driven.add(b); grew = true }
    }
    return new Set([...this.index.keys(), ...this.unoNode].filter(n => !driven.has(n)))
  }

  /** The board right now: one solution per combination of PWM pins that are high together, with its share of the time. */
  phases(u: Uno): Phase[] {
    const tone = u.toneAt()?.pin, L = this.last
    if (L && L.u === u && L.rev === u.rev && L.tone === tone) return L.ph
    const duty = u.mode.map((_, p) => (p === tone ? 0.5 : u.level(p)))
    const cuts = [...new Set([0, 1, ...this.pins.map(p => duty[p])])].sort((a, b) => a - b)
    const ph = cuts.slice(1).map((hi, k) => {
      const mid = (hi + cuts[k]) / 2
      const states = duty.map((d, p): PinState => (u.mode[p] === 1 ? (d > mid ? 'high' : 'low') : u.mode[p] === 2 ? 'pullup' : 'in'))
      return { w: hi - cuts[k], s: this.solve(states, u.inputs) }
    })
    this.last = { u, rev: u.rev, tone, ph }
    return ph
  }

  /* ── what the running sketch sees ── */
  volts(u: Uno, p: number) {
    if (!this.pins.includes(p)) return u.mode[p] === 2 ? 5 : 0
    return this.phases(u).reduce((a, { w, s }) => a + w * s.v(this.unoNode[p]), 0)
  }
  isFloating(u: Uno, p: number) { return u.mode[p] === 0 && this.phases(u)[0].s.floating.has(this.unoNode[p]) }
  noisy(p: number) { return this.bench.parts.some(q => (q.k === 'lm35' || q.k === 'ldr') && [0, 1].some(k => this.nets.pin(q, k) === this.unoNode[p])) }
  /** the working HC-SR04 whose ECHO is wired to this pin and whose TRIG is driven by an output */
  sonarOn(u: Uno, p: number) {
    const { ok } = this.phases(u)[0].s
    return this.bench.parts.find(q => q.k === 'sonar' && ok.has(q.id) && this.nets.pin(q, 2) === this.unoNode[p]
      && this.unoNode.some((n, t) => n === this.nets.pin(q, 1) && u.mode[t] === 1))?.id ?? null
  }

  /** the LiquidCrystal object of the sketch that talks to this display */
  lcdOf(u: Uno, p: BPart) {
    return u.lcds.find(l => {
      if (l.i2c) return true
      const a = l.args.length === 7 ? [l.args[0], ...l.args.slice(2)] : l.args
      return a.length === 6 && LCD_PIN.every((k, i) => this.unoNode[a[i]] === this.nets.pin(p, k))
    })
  }
  /** what keeps a display from showing text ('' when it is wired well) */
  lcdProblem(u: Uno, p: BPart): string {
    const s = this.phases(u)[0].s
    if (s.v(this.nets.pin(p, 4)) > 2.5) return `Connect RW of ${p.label} to GND, or it never accepts data.`
    if (s.v(this.nets.pin(p, 2)) > 1.5) return `Connect VO (contrast) of ${p.label} to GND, or its text stays invisible.`
    return this.lcdOf(u, p) ? '' : `The data wires of ${p.label} do not match the pins in LiquidCrystal lcd(rs, e, d4, d5, d6, d7).`
  }

  /** Wiring slips that do no harm but keep the circuit from working. */
  notices(u: Uno | null): string[] {
    const out: string[] = []
    const N = this.nets
    const ph = u ? this.phases(u) : []
    for (const p of this.bench.parts) {
      if (this.broken.has(p.id)) continue
      if (SPEC[p.k].pins.length === 2 && N.pin(p, 0) === N.pin(p, 1)) { out.push(`Both legs of ${p.label} are joined by the same strip, so it is bypassed. Put them in different columns.`); continue }
      if (!u) continue
      if (p.k === 'led' && ph.some(({ s }) => !s.floating.has(N.pin(p, 0)) && !s.floating.has(N.pin(p, 1)) && s.v(N.pin(p, 0)) - s.v(N.pin(p, 1)) < -1))
        out.push(`${p.label} is connected in reverse, so it does not glow. Its long leg (A) must face the Arduino pin or 5 V.`)
      if (!['lm35', 'sonar', 'servo', 'lcd'].includes(p.k)) continue
      if (!ph.some(({ s }) => s.ok.has(p.id))) out.push(`${p.label} has no power: connect ${p.k === 'servo' ? 'V+' : p.k === 'lcd' ? 'VDD' : 'VCC'} to 5 V and ${p.k === 'lcd' ? 'VSS' : 'GND'} to GND.`)
      else if (p.k === 'lcd') { const t = this.lcdProblem(u, p); if (t) out.push(t) }
    }
    return out
  }
}

/* ─────────────────────────── damage ─────────────────────────── */

type Check = { id: string; key: string; value: number; limit: number; unit: string; margin?: number; at?: number }
/** ratios are capped here: beyond it a part fails at the same speed */
const CAP = 50

const checksOf = (b: BoardSim, u: Uno): Check[] => {
  const ph = b.phases(u), N = b.nets, out: Check[] = []
  const mean = (f: (s: Solution) => number) => ph.reduce((a, { w, s }) => a + w * f(s), 0)
  const push = (id: string, key: string, value: number, limit: number, unit: string, margin?: number, at?: number) => out.push({ id, key, value, limit, unit, margin, at })
  for (const p of b.bench.parts) {
    if (b.broken.has(p.id)) continue
    const V = (s: Solution, x: number, y: number) => s.v(N.pin(p, x)) - s.v(N.pin(p, y))
    const amps = (sub = '') => mean(s => Math.abs(s.i(sub ? `${p.id}.${sub}` : p.id)))
    const watts = (y: number) => mean(s => Math.abs(V(s, 0, y) * s.i(p.id)))
    const supply = (x: number, y: number, max: number) => { const v = mean(s => V(s, x, y)); push(p.id, 'vcc', Math.max(0, v), max, 'V'); push(p.id, 'reverse', Math.max(0, -v), 0.5, 'V') }
    switch (p.k) {
      case 'resistor': push(p.id, 'power', watts(1), 0.25, 'W', 2); break
      case 'ldr': push(p.id, 'power', watts(1), 0.1, 'W', 2); break
      case 'pot': push(p.id, 'power', watts(2), 0.25, 'W', 2); break
      case 'led': push(p.id, 'current', amps(), 0.03, 'A'); break
      case 'rgb': ['r', 'g', 'b'].forEach(k => push(p.id, 'current', amps(k), 0.03, 'A')); break
      case 'seg7': SEG_PIN.forEach((_, k) => push(p.id, 'current', amps(String(k)), 0.03, 'A')); break
      case 'traffic': [0, 1, 2].forEach(k => push(p.id, 'vcc', Math.max(0, mean(s => V(s, k, 3))), 7, 'V')); break
      case 'buzzer': push(p.id, 'vcc', mean(s => Math.abs(V(s, 0, 1))), 8, 'V'); break
      case 'motor': push(p.id, 'current', amps(), 0.35, 'A'); break
      case 'battery': push(p.id, 'short', mean(s => Math.abs(9 - V(s, 0, 1)) / 1.5), 1.5, 'A'); break
      case 'servo': supply(1, 0, 7.2); break
      case 'lcd': supply(1, 0, 5.8); break
      case 'sonar': supply(0, 3, 5.8); break
      case 'lm35': supply(0, 2, 30); break
    }
  }
  for (let p = 0; p < 20; p++) {
    if (b.broken.has(`pin:${p}`)) continue
    if (u.mode[p] === 1) push(`pin:${p}`, 'pin', mean(s => Math.abs(s.i(`pin:${p}.r`) + s.i(`pin:${p}.i`))), 0.04, 'A', 1, p)
    push(`pin:${p}`, 'over', mean(s => s.v(b.unoNode[p])), 5.8, 'V', 1, p)
  }
  // a supply that delivers current has a negative current into its + terminal
  if (!b.broken.has('uno:5V')) { const i = mean(s => s.i('uno:5V')); push('uno:5V', i > 0 ? 'back' : 'supply', Math.abs(i), 0.5, 'A') }
  if (!b.broken.has('uno:3V3')) push('uno:3V3', 'supply', mean(s => Math.abs(s.i('uno:3V3'))), 0.15, 'A')
  return out
}

const describe = (b: BoardSim, c: Check): Fault => {
  const p = b.bench.parts.find(q => q.id === c.id)
  const N = p?.label || ''
  const f: Fault = {
    id: c.id, name: N, label: p ? SPEC[p.k].name : 'Arduino Uno', tag: 'BURNT',
    measured: c.value >= CAP * c.limit ? `more than ${fmtEng(CAP * c.limit, c.unit)}` : fmtEng(c.value, c.unit), limit: fmtEng(c.limit, c.unit),
    fault: 'Overcurrent', cause: 'Too much current flowed through it.', result: `${N} has burnt out and no longer works.`, fix: [`Reduce the current through ${N}.`],
  }
  if (!p) {
    const pin = c.at === undefined ? '' : pinName(c.at)
    if (c.key === 'pin') return {
      ...f, name: pin, fault: 'Arduino pin overloaded', cause: 'The pin had to carry more current than it can. It is shorted, or it drives a load that needs a transistor.',
      result: `Pin ${pin} of the Arduino is destroyed.`, fix: [`Remove any wire that joins ${pin} directly to GND, 5 V or another output.`, 'Drive LEDs through a 220 Ω resistor, and motors through a transistor or a motor driver.'],
    }
    if (c.key === 'over') return {
      ...f, name: pin, fault: 'Voltage too high for the pin', cause: 'The pins of an Arduino Uno accept 0 V to 5 V only.',
      result: `Pin ${pin} of the Arduino is destroyed.`, fix: ['Never connect the 9 V battery to an Arduino pin.', 'Use a voltage divider to measure higher voltages.'],
    }
    const rail = c.id === 'uno:5V' ? '5 V' : '3.3 V'
    const trip: Fault = { ...f, name: `${rail} supply`, tag: 'TRIPPED' }
    if (c.key === 'back') return {
      ...trip, fault: 'Outside supply on the 5V pin', cause: 'A higher voltage is joined to the 5V pin and pushes current back into the board.',
      result: 'The Arduino has shut down.', fix: ['Keep the battery + away from the 5 V rail.', 'Join only the grounds of the battery and the Arduino.'],
    }
    return {
      ...trip, fault: 'Short circuit / overload', cause: b.nets.node('u:5V') === b.nets.node('u:3V3') && b.nets.node('u:5V') !== 'gnd' ? 'The 5V and 3.3V pins are joined to each other.' : `${rail} is joined to GND by a path with almost no resistance.`,
      result: c.id === 'uno:5V' ? 'The USB port cut the power and the Arduino has shut down.' : 'The 3.3 V regulator has shut down.',
      fix: [`Find and remove the wire or part that joins ${rail} directly to GND.`, 'Check that no wire crosses from the + rail to the − rail.'],
    }
  }
  const vcc = p.k === 'servo' ? 'V+' : p.k === 'lcd' ? 'VDD' : 'VCC', gnd = p.k === 'lcd' ? 'VSS' : 'GND'
  if (c.key === 'reverse') return { ...f, fault: 'Supply connected in reverse', cause: 'Its supply pin and its ground pin are swapped.', result: `${N} is damaged and no longer works.`, fix: [`Swap the supply wires of ${N}: ${vcc} to 5 V, ${gnd} to GND.`] }
  if (c.key === 'vcc') return { ...f, fault: 'Supply voltage too high', cause: `${N} is made for a 5 V circuit.`, result: `${N} is damaged and no longer works.`, fix: [`Power ${N} from the 5V pin of the Arduino, not from the battery.`] }
  switch (p.k) {
    case 'led': case 'rgb': case 'seg7': {
      const legs = p.k === 'led' ? [0, 1] : p.k === 'rgb' ? [0, 1, 2, 3] : [...SEG_PIN, 2]
      const hasR = b.bench.parts.some(r => r.k === 'resistor' && [0, 1].some(k => legs.some(n => { const x = b.nets.pin(p, n); return x !== 'gnd' && x !== '5v' && b.nets.pin(r, k) === x })))
      const each = p.k === 'led' ? N : `each ${p.k === 'rgb' ? 'colour' : 'segment'} of ${N}`
      return {
        ...f, cause: hasR ? 'The resistance in series with it is too low.' : 'There is no current-limiting resistor in series with it.', result: `${N} has burnt out and will not glow.`,
        fix: [`Put a 220 Ω resistor in series with ${each}.`, `Connect: Arduino pin → resistor → ${p.k === 'led' ? 'long leg (A) → short leg (K)' : p.k === 'rgb' ? 'R, G, B → K (−)' : 'segments a … g → COM'} → GND.`],
      }
    }
    case 'resistor': case 'ldr': case 'pot':
      return { ...f, fault: 'Overheating (too much power)', cause: 'It had to dissipate more power than it is rated for (P = V × I).', fix: [p.k === 'resistor' ? `Use a larger resistance for ${N}.` : `Put a fixed resistor in series with ${N}.`, 'Or use a lower supply voltage.'] }
    case 'motor': return { ...f, fault: 'Motor overheated', cause: 'The voltage is too high for this 6 V motor.', result: `The winding of ${N} has burnt and it will not turn.`, fix: ['Run it from a 5 V to 6 V supply.'] }
    case 'battery': return { ...f, fault: 'Battery short circuit', cause: 'The + and − of the battery are joined by a path with almost no resistance.', result: `${N} overheated and is dead.`, fix: ['Remove the wire or part that joins battery + directly to −.'] }
    default: return f
  }
}

/** Heats up whatever is beyond its limits and reports what fails. */
export class BoardMonitor {
  private heatOf = new Map<string, number>()
  constructor(private board: BoardSim) {}
  /** 0 = cool … 1 = about to fail */
  heat(id: string) { return Math.min(1, this.heatOf.get(id) || 0) }

  /** `t` seconds of viewing time have passed. */
  advance(u: Uno, t: number): Fault[] {
    const worst = new Map<string, Check & { ratio: number }>()
    for (const c of checksOf(this.board, u)) {
      const ratio = Math.min(CAP, c.value / (c.limit * (c.margin ?? 1)))
      if (ratio > (worst.get(c.id)?.ratio ?? -1)) worst.set(c.id, { ...c, ratio })
    }
    const failed: Check[] = []
    // parts give way first, then Arduino pins; the supply protection reacts last
    const rank = (id: string) => (id.startsWith('uno:') ? 2 : id.startsWith('pin:') ? 1 : 0)
    worst.forEach((c, id) => {
      const h = this.heatOf.get(id) || 0
      const pace = [1, 0.5, 0.4][rank(id)]
      const next = c.ratio > 1 ? h + t * pace * (c.unit === 'V' ? 1.6 : Math.min(1.6, 0.25 + (c.ratio - 1) * 0.5)) : Math.max(0, h - t * 0.5)
      this.heatOf.set(id, next)
      if (next >= 1) failed.push(c)
    })
    const first = Math.min(...failed.map(c => rank(c.id)))
    return failed.filter(c => rank(c.id) === first).map(c => describe(this.board, c))
  }
}
