/* ECE Virtual Labs: realistic component damage. While the analog simulation runs, every part's average current,
   power and voltage are compared with its ratings. A part kept beyond its limit heats up and then fails: it becomes
   an open circuit until the student replaces it. Supplies are protected, so they trip instead of burning. */
import type { AnalogSim } from './analog'
import { fmtEng, type Part } from './model'
import { propNum } from './parts'

export type Fault = {
  id: string; name: string; label: string
  /** short tag drawn on the part */
  tag: 'BURNT' | 'FUSE BLOWN' | 'TRIPPED'
  fault: string; cause: string; result: string
  measured: string; limit: string
  fix: string[]
}
type Dev = AnalogSim['devs'][number]
type Check = {
  key: string
  value: number; limit: number; unit: string
  /** how far beyond the rating the part survives (1 = fails as soon as the rating is passed) */
  margin?: number
}

const DIODE_A: Record<string, number> = { '1N4148': 0.2, '1N4007': 1, '1N5819': 1 }
const LED_V: Record<string, number> = { red: 1.9, yellow: 2, green: 2.2, blue: 3, white: 3 }
const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82]
/** time constant of the averages, in seconds of viewing time */
const SETTLE = 0.4
/** readings are capped at this many times the limit so that one switching spike cannot dominate the average */
const CAP = 50

/** What is measured on each kind of part, and its rating. */
const checksOf = (sim: AnalogSim, d: Dev): Check[] => {
  const pins = sim.pinCurrents(d.part.id)
  if (!pins) return []
  const P = d.part.props
  const v = d.nodes.map(n => sim.v(n))
  const i = Math.abs(pins[0])
  const power = Math.abs(pins.reduce((s, c, k) => s + c * v[k], 0))
  switch (d.part.type) {
    case 'resistor': return [{ key: 'power', value: power, limit: propNum(P, 'W', 0.25), unit: 'W', margin: 2 }]
    case 'pot': return [{ key: 'power', value: power, limit: 0.25, unit: 'W', margin: 2 }]
    case 'ldr': return [{ key: 'power', value: power, limit: 0.1, unit: 'W', margin: 2 }]
    case 'ntc': return [{ key: 'power', value: power, limit: 0.25, unit: 'W', margin: 2 }]
    case 'lamp': return [{ key: 'power', value: power, limit: Math.max(1e-3, propNum(P, 'W', 0.5)), unit: 'W', margin: 1.5 }]
    case 'zener': return [{ key: 'power', value: power, limit: 0.5, unit: 'W' }]
    case 'led': return [{ key: 'current', value: i, limit: 0.03, unit: 'A' }]
    case 'diode': return [{ key: 'current', value: i, limit: DIODE_A[String(P.model)] || 1, unit: 'A' }]
    case 'motor': return [{ key: 'current', value: i, limit: 0.5, unit: 'A' }]
    case 'buzzer': return [{ key: 'current', value: i, limit: 0.1, unit: 'A' }]
    case 'ammeter': return [{ key: 'fuse', value: i, limit: 2, unit: 'A' }]
    case 'dc': case 'ac': return [{ key: 'supply', value: i, limit: 3, unit: 'A' }]
    case 'npn': case 'pnp': return [
      { key: 'base', value: i, limit: 0.2, unit: 'A' },
      // an overdriven base also causes the other two, so only the base is reported then
      { key: 'collector', value: i > 0.2 ? 0 : Math.abs(pins[1]), limit: 0.6, unit: 'A' },
      { key: 'power', value: i > 0.2 ? 0 : power, limit: 0.6, unit: 'W' },
    ]
    case 'opamp': return [{ key: 'vcc', value: Math.abs(propNum(P, 'rail', 15)), limit: 18, unit: 'V' }]
    case 'ic555': {
      const supply = v[5] - v[7]
      return [
        { key: 'vcc', value: Math.max(0, supply), limit: 18, unit: 'V' },
        { key: 'reverse', value: Math.max(0, -supply), limit: 0.5, unit: 'V' },
        { key: 'output', value: Math.abs(pins[3]), limit: 0.25, unit: 'A' },
        { key: 'discharge', value: Math.abs(pins[0]), limit: 0.25, unit: 'A' },
      ]
    }
    default: return []
  }
}

const supplyVolts = (sim: AnalogSim) => Math.max(0, ...sim.circuit.parts.map(p =>
  p.type === 'dc' ? Math.abs(propNum(p.props, 'V', 0)) : p.type === 'ac' ? Math.abs(propNum(p.props, 'amp', 0)) + Math.abs(propNum(p.props, 'offset', 0)) : 0))

/** The next standard resistor that keeps an LED near 15 mA. */
export const ledResistor = (volts: number, color: string) => {
  const r = Math.max(47, (volts - (LED_V[color] ?? 2)) / 0.015) * 0.95
  const dec = Math.pow(10, Math.floor(Math.log10(r)) - 1)
  return (E12.find(e => e * dec >= r) ?? 100) * dec
}

const describe = (sim: AnalogSim, part: Part, label: string, c: Check): Fault => {
  const N = part.name, type = part.type
  const f: Fault = {
    id: part.id, name: N, label, tag: 'BURNT',
    measured: c.value >= CAP * 0.9 * c.limit ? `more than ${fmtEng(CAP * 0.9 * c.limit, c.unit)}` : fmtEng(c.value, c.unit),
    limit: fmtEng(c.limit, c.unit),
    fault: 'Overcurrent', cause: 'Too much current flowed through it.', result: `${N} has burnt out and is now an open circuit.`,
    fix: [`Reduce the current through ${N}.`],
  }
  const watts = (more: string): Partial<Fault> => ({ fault: 'Overheating (too much power)', cause: 'It had to dissipate more power than it is rated for (P = V × I).', fix: [more, 'Or lower the supply voltage.'] })
  const over = ((): Partial<Fault> => {
    switch (type) {
      case 'led': {
        const vs = supplyVolts(sim), [a, b] = sim.pinNode[part.id]
        const direct = sim.circuit.parts.some(p => (p.type === 'dc' || p.type === 'ac') && [a, b].every(n => sim.pinNode[p.id].includes(n)))
          || (vs > 0 && Math.abs(sim.v(a) - sim.v(b)) > vs * 0.97)
        const R = fmtEng(ledResistor(vs, String(part.props.color)), 'Ω')
        return {
          cause: direct ? 'It is connected directly across the supply, with no current-limiting resistor.' : 'The resistance in series with it is too low.',
          result: `${N} has burnt out and will not glow.`,
          fix: [`Put a resistor of about ${R} in series with ${N} (for ${fmtEng(vs, 'V')}).`, `Connect: supply + → resistor → ${N} anode (A) → ${N} cathode (K) → supply −.`],
        }
      }
      case 'diode': return { cause: 'Nothing in the circuit limits its forward current.', fix: [`Put a load or a series resistor in the path of ${N}.`, 'Check that it is not connected directly across the supply.'] }
      case 'zener': return { ...watts(`Use a larger series resistor (Rs) between the supply and ${N}.`), cause: 'The series resistor is missing or too small, so the Zener takes too much current.' }
      case 'resistor': return watts(`Use a larger resistance, or a higher power rating for ${N}.`)
      case 'lamp': return { ...watts('Use a lamp rated for this voltage, or add a series resistor.'), fault: 'Bulb burst', cause: 'It got far more power than it is made for (P = V × I), so the filament melted and the glass burst.', result: `${N} is broken and will not light.` }
      case 'pot': return watts(`Use a larger value for ${N}, or add a fixed resistor in series so the wiper can never short the supply.`)
      case 'ldr': case 'ntc': return watts(`Add a larger fixed resistor in series with ${N}.`)
      case 'motor': return { fault: 'Motor overheated', cause: 'The voltage is too high for its winding resistance (I = V / R).', result: `The winding of ${N} has burnt and it will not turn.`, fix: [`Lower the supply so that ${N} draws less than ${fmtEng(c.limit, 'A')}.`] }
      case 'buzzer': return { cause: 'The voltage is too high for this buzzer.', fix: ['Use a lower supply voltage, or add a series resistor.'] }
      case 'ammeter': return {
        tag: 'FUSE BLOWN', fault: 'Ammeter fuse blown', cause: 'An ammeter has almost no resistance, so connecting it across a supply is a short circuit.',
        result: `The fuse of ${N} has blown and it reads 0 A.`, fix: [`Connect ${N} in series with the load, never in parallel with the supply.`, 'Use a voltmeter to measure across a part.'],
      }
      case 'dc': case 'ac': return {
        tag: 'TRIPPED', fault: 'Short circuit / overload', cause: 'The + and − terminals are joined by a path with almost no resistance.',
        result: `The protection of ${N} switched the supply off.`, fix: [`Find and remove the wire or part that joins ${N} + directly to −.`, 'Make sure that every path from + to − passes through a load.'],
      }
      case 'npn': case 'pnp':
        if (c.key === 'base') return { fault: 'Base overcurrent', cause: 'The base–emitter junction is driven without enough base resistance.', fix: [`Add a base resistor (1 kΩ to 10 kΩ) to ${N}.`, 'Check the B, C and E connections.'] }
        if (c.key === 'collector') return { fault: 'Collector overcurrent', cause: 'The collector load resistance is missing or too low.', fix: [`Put a load or resistor in the collector circuit of ${N}.`, 'Check the B, C and E connections.'] }
        return { ...watts(`Use a larger collector resistor with ${N}.`), cause: 'It carries a high current while a large voltage is across it (P = Vce × Ic).' }
      case 'opamp': return { fault: 'Supply voltage too high', cause: 'The op-amp supply is above its absolute maximum rating.', result: `${N} is damaged and has no output.`, fix: [`Set the supply of ${N} to ±15 V or less.`] }
      case 'ic555':
        if (c.key === 'vcc') return { fault: 'Supply voltage too high', cause: 'VCC is above the maximum rating of the 555.', result: `${N} is damaged and has no output.`, fix: ['Use a 5 V to 15 V supply.'] }
        if (c.key === 'reverse') return { fault: 'Supply connected in reverse', cause: 'VCC is negative with respect to GND.', result: `${N} is damaged and has no output.`, fix: ['Connect VCC to supply + and GND to supply −.'] }
        if (c.key === 'output') return { fault: 'Output overloaded', cause: 'OUT is shorted, or its load resistance is too low.', result: `${N} is damaged and has no output.`, fix: ['Add a series resistor between OUT and the load.'] }
        return { fault: 'Discharge pin overcurrent', cause: 'DIS is connected to VCC with almost no resistance.', result: `${N} is damaged and has no output.`, fix: ['Keep a resistor (1 kΩ or more) between VCC and DIS.'] }
      default: return {}
    }
  })()
  return { ...f, ...over }
}

type State = { heat: number; ratio: number; avg: Record<string, { sum: number; w: number }>; worst: Check | null }

export class StressMonitor {
  private st = new Map<string, State>()
  private dead = new Set<string>()
  private seen = 0
  private since = 0

  /** window: simulated seconds that make up one screen of the scope (at least one full signal period) */
  constructor(private sim: AnalogSim, private window: number, broken: string[] = []) { broken.forEach(id => this.dead.add(id)) }

  /** Record one simulation step of dt seconds. */
  sample(dt: number) {
    const k = Math.exp(-dt / this.window)
    this.seen += dt
    this.since += dt
    for (const d of this.sim.devs) {
      const id = d.part.id
      if (this.dead.has(id)) continue
      const checks = checksOf(this.sim, d)
      if (!checks.length) continue
      let s = this.st.get(id)
      if (!s) this.st.set(id, (s = { heat: 0, ratio: 0, avg: {}, worst: null }))
      s.ratio = 0
      s.worst = null
      for (const c of checks) {
        const a = (s.avg[c.key] ||= { sum: 0, w: 0 })
        const now = isFinite(c.value) ? Math.min(c.value, CAP * c.limit) : CAP * c.limit
        a.sum = a.sum * k + now * (1 - k)
        a.w = a.w * k + (1 - k)
        const mean = a.sum / a.w, ratio = mean / (c.limit * (c.margin ?? 1))
        // steady circuits report the present value, alternating ones the average
        if (!s.worst || ratio > s.ratio) { s.ratio = ratio; s.worst = { ...c, value: this.sim.period || this.sim.has555 ? mean : Math.max(now, mean) } }
      }
    }
  }

  /** Heat up or cool down after `wall` seconds of viewing time; returns the parts that have just failed. */
  advance(wall: number, labelOf: (type: string) => string): Fault[] {
    // until one window has passed, a slowed-down view heats more slowly: a peak must not be mistaken for the average
    const t = this.since >= this.window ? wall : Math.min(wall, (this.seen / this.window) * SETTLE)
    this.seen = 0
    const failed: Part[] = []
    const isSource = (p: Part) => p.type === 'dc' || p.type === 'ac'
    for (const d of this.sim.devs) {
      const s = this.st.get(d.part.id)
      if (!s || this.dead.has(d.part.id)) continue
      // too much voltage breaks a chip at once; too much current or power has to heat the part first
      if (s.ratio > 1) s.heat += t * (s.worst?.unit === 'V' ? 1.6 : Math.min(1.6, 0.25 + (s.ratio - 1) * 0.5)) * (isSource(d.part) ? 0.6 : 1)
      else s.heat = Math.max(0, s.heat - t * 0.5)
      if (s.heat >= 1) failed.push(d.part)
    }
    const faults = failed.map(p => describe(this.sim, p, labelOf(p.type), this.st.get(p.id)!.worst!))
    if (failed.some(p => !isSource(p))) {
      // the failed part opened the circuit, so the supply gets a fresh chance before it trips
      this.sim.devs.forEach(d => { const s = this.st.get(d.part.id); if (s && isSource(d.part)) { s.heat = 0; s.avg = {} } })
      const kept = faults.filter(f => !failed.some(p => p.id === f.id && isSource(p)))
      kept.forEach(f => this.dead.add(f.id))
      return kept
    }
    faults.forEach(f => this.dead.add(f.id))
    return faults
  }

  /** 0 = cool … 1 = about to fail */
  heat(id: string) { return this.dead.has(id) ? 0 : Math.min(1, this.st.get(id)?.heat ?? 0) }

  /** Wrong connections that do no harm, but stop the circuit from working. */
  notices(): string[] {
    if (this.sim.period) return []
    return this.sim.devs.filter(d => d.part.type === 'led' && !this.dead.has(d.part.id) && this.sim.v(d.nodes[0]) - this.sim.v(d.nodes[1]) < -1)
      .map(d => `${d.part.name} is connected in reverse, so it does not glow. Its anode (A) must face supply +.`)
  }
}
