/* ECE Virtual Labs: digital logic simulator (VLSI / HDL lab). Zero-delay combinational settling,
   rising-edge flip-flops (D, JK, T), clocks, switches, LEDs, a hex display, timing diagram and an
   automatic truth table for combinational circuits. */
import { buildNets, type Circuit, type Part } from './model'
import { partDef, pinsOf, propNum, type Live } from './parts'

const GATES: Record<string, (a: number, b: number) => number> = {
  and: (a, b) => a & b, or: (a, b) => a | b, nand: (a, b) => 1 - (a & b), nor: (a, b) => 1 - (a | b),
  xor: (a, b) => a ^ b, xnor: (a, b) => 1 - (a ^ b),
}
/** unknown level: an input that nothing drives */
export const X = 2
/** f for known levels; with an unknown input the result is only known when it is the same either way */
const with3 = (f: (a: number, b: number) => number, a: number, b: number) => {
  const as = a === X ? [0, 1] : [a], bs = b === X ? [0, 1] : [b]
  const r = new Set(as.flatMap(p => bs.map(q => f(p, q))))
  return r.size === 1 ? [...r][0] : X
}
const inv = (v: number) => (v === X ? X : 1 - v)
const FLOPS = ['dff', 'jkff', 'tff']
const SOURCES = ['lin', 'lbtn', 'lclk', 'lconst']

export type Lane = { id: string; label: string; kind: 'clock' | 'input' | 'output' | 'probe'; values: number[] }

export class LogicSim {
  parts: Part[]
  pinNet: Record<string, number[]> = {}
  wireNet: Record<string, number> = {}
  net: Uint8Array
  driven: Uint8Array
  t = 0
  warnings: string[] = []
  error = ''
  private q = new Map<string, number>()
  private clkPrev = new Map<string, number>()
  private overrides = new Map<string, number>()

  constructor(public circuit: Circuit) {
    const nets = buildNets(circuit, pinsOf)
    this.parts = circuit.parts.filter(p => partDef(p.type).kit === 'digital')
    this.pinNet = nets.pinNet
    this.wireNet = nets.wireNet
    this.net = new Uint8Array(nets.count)
    this.driven = new Uint8Array(nets.count)
    // two outputs on one net is a short
    const drivers = new Map<number, string[]>()
    for (const p of this.parts) {
      outPins(p.type).forEach(i => { const n = this.pinNet[p.id][i]; drivers.set(n, [...(drivers.get(n) || []), p.name]) })
    }
    for (const [n, who] of drivers) { this.driven[n] = 1; if (who.length > 1) this.warnings.push(`Outputs of ${who.join(' and ')} are wired together (short circuit). Only one output may drive a wire.`) }
    const floating = this.parts.filter(p => inPins(p.type).some(i => !this.driven[this.pinNet[p.id][i]]))
    if (floating.length) this.warnings.push(`Unconnected input on ${floating.slice(0, 4).map(p => p.name).join(', ')}${floating.length > 4 ? '…' : ''} (its level is unknown: X).`)
    this.net.forEach((_, i) => { if (!this.driven[i]) this.net[i] = X })
    this.parts.filter(p => FLOPS.includes(p.type)).forEach(p => { this.q.set(p.id, 0); this.clkPrev.set(p.id, 0) })
    if (!this.parts.length) this.error = 'Add inputs, gates and outputs, then connect them with wires.'
    // power-on: settle without treating the first clock levels as edges
    for (const p of this.parts) if (SOURCES.includes(p.type)) this.net[this.pinNet[p.id][0]] = this.srcValue(p, 0)
    this.settle()
    this.parts.filter(p => FLOPS.includes(p.type)).forEach(p => this.clkPrev.set(p.id, this.net[this.pinNet[p.id][1]]))
  }

  get sequential() { return this.parts.some(p => FLOPS.includes(p.type)) }
  get fastestClock() { return Math.max(0, ...this.parts.filter(p => p.type === 'lclk').map(p => propNum(p.props, 'freq', 1))) }

  private srcValue(p: Part, t: number) {
    if (this.overrides.has(p.id)) return this.overrides.get(p.id)!
    if (p.type === 'lconst') return p.props.v === '1' ? 1 : 0
    if (p.type === 'lclk') { const f = Math.max(1e-3, propNum(p.props, 'freq', 1)); return (t * f) % 1 < 0.5 ? 0 : 1 }
    return p.props.on ? 1 : 0
  }

  private settle(): boolean {
    for (let round = 0; round < 64; round++) {
      let changed = false
      const set = (n: number, v: number) => { if (this.net[n] !== v) { this.net[n] = v; changed = true } }
      for (const p of this.parts) {
        const pn = this.pinNet[p.id]
        if (GATES[p.type]) set(pn[2], with3(GATES[p.type], this.net[pn[0]], this.net[pn[1]]))
        else if (p.type === 'not') set(pn[1], inv(this.net[pn[0]]))
        else if (FLOPS.includes(p.type)) {
          const q = this.q.get(p.id) || 0
          const qi = p.type === 'jkff' ? 3 : 2
          set(pn[qi], q); set(pn[qi + 1], inv(q))
        }
      }
      if (!changed) return true
    }
    return false
  }

  /** Recomputes every net at time t (clocks follow t). */
  update(t: number) {
    this.t = t
    for (const p of this.parts) if (SOURCES.includes(p.type)) this.net[this.pinNet[p.id][0]] = this.srcValue(p, t)
    let stable = this.settle()
    for (let round = 0; round < 32; round++) {
      let changed = false
      for (const p of this.parts) {
        if (!FLOPS.includes(p.type)) continue
        const pn = this.pinNet[p.id]
        const clk = this.net[pn[1]], was = this.clkPrev.get(p.id) || 0
        this.clkPrev.set(p.id, clk)
        if (was === 0 && clk === 1) {
          const q = this.q.get(p.id) || 0
          let nq = q
          if (p.type === 'dff') nq = this.net[pn[0]]
          else if (p.type === 'tff') nq = with3((d, s) => (d ? 1 - s : s), this.net[pn[0]], q)
          else { const j = this.net[pn[0]], k = this.net[pn[2]]; const jk = [j, k].includes(X) ? (j === X ? [0, 1] : [j]).flatMap(a => (k === X ? [0, 1] : [k]).map(c => (a && c ? inv(q) : a ? 1 : c ? 0 : q))) : [j && k ? inv(q) : j ? 1 : k ? 0 : q]; nq = jk.every(v => v === jk[0]) ? jk[0] : X }
          if (nq !== q) { this.q.set(p.id, nq); changed = true }
        }
      }
      if (!changed) break
      stable = this.settle() && stable
    }
    if (!stable && !this.warnings.some(w => w.startsWith('The circuit oscillates'))) this.warnings.push('The circuit oscillates (a feedback loop without a flip-flop never settles).')
  }

  netValue(net: number) { return this.net[net] ?? 0 }

  liveOf(p: Part): Live | undefined {
    const pn = this.pinNet[p.id]
    if (!pn) return undefined
    if (p.type === 'lseg') return { level: pn.map(n => this.net[n] === 1) }
    if (['lled', 'lprobe', 'lclk'].includes(p.type)) return { level: [this.net[pn[0]] === 1] }
    return undefined
  }

  /** Signals for the timing diagram: clocks, inputs, probes and LEDs, top to bottom. */
  lanes(): Omit<Lane, 'values'>[] {
    const order = (k: string) => ({ clock: 0, input: 1, probe: 2, output: 3 } as Record<string, number>)[k]
    return this.parts
      .map(p => {
        const kind = p.type === 'lclk' ? 'clock' : p.type === 'lin' || p.type === 'lbtn' ? 'input' : p.type === 'lprobe' ? 'probe' : p.type === 'lled' ? 'output' : null
        return kind ? { id: p.id, label: p.type === 'lprobe' ? String(p.props.label || p.name) : p.name, kind: kind as Lane['kind'] } : null
      })
      .filter((x): x is Omit<Lane, 'values'> => !!x)
      .sort((a, b) => order(a.kind) - order(b.kind) || a.label.localeCompare(b.label, undefined, { numeric: true }))
  }
  laneValue(id: string) { const p = this.parts.find(x => x.id === id); return p ? this.net[this.pinNet[p.id][0]] : 0 }

  /** Truth table of a combinational circuit (inputs = switches, outputs = LEDs and probes). */
  truthTable(): { inputs: string[]; outputs: string[]; rows: number[][] } | null {
    if (this.sequential) return null
    const ins = this.parts.filter(p => p.type === 'lin' || p.type === 'lbtn').sort((a, b) => a.y - b.y || a.x - b.x)
    const outs = this.parts.filter(p => p.type === 'lled' || p.type === 'lprobe').sort((a, b) => a.y - b.y || a.x - b.x)
    if (!ins.length || !outs.length || ins.length > 6) return null
    const rows: number[][] = []
    for (let m = 0; m < 1 << ins.length; m++) {
      ins.forEach((p, i) => this.overrides.set(p.id, (m >> (ins.length - 1 - i)) & 1))
      this.update(this.t)
      rows.push([...ins.map((_, i) => (m >> (ins.length - 1 - i)) & 1), ...outs.map(p => this.net[this.pinNet[p.id][0]])])
    }
    this.overrides.clear()
    this.update(this.t)
    return { inputs: ins.map(p => p.name), outputs: outs.map(p => (p.type === 'lprobe' ? String(p.props.label || p.name) : p.name)), rows }
  }
}

const outPins = (type: string): number[] =>
  SOURCES.includes(type) ? [0] : GATES[type] ? [2] : type === 'not' ? [1] : type === 'jkff' ? [3, 4] : FLOPS.includes(type) ? [2, 3] : []
const inPins = (type: string): number[] =>
  GATES[type] ? [0, 1] : type === 'not' ? [0] : type === 'dff' || type === 'tff' ? [0, 1] : type === 'jkff' ? [0, 1, 2] : type === 'lled' ? [0] : []
