/* "Design your own": starter circuits for each EEE lab, faults that can be put into any circuit the student
   has drawn, and the check that says whether the circuit works and, if not, why. */
import { AnalogSim } from '../../../mini-projects-ece/components/circuit/analog'
import { StressMonitor } from '../../../mini-projects-ece/components/circuit/damage'
import { fmtEng, parseEng, toWorld, uid, type Circuit, type Part, type Wire } from '../../../mini-projects-ece/components/circuit/model'
import { partDef, pinsOf } from '../../../mini-projects-ece/components/circuit/parts'
import type { EeeLab } from '../experiments'

type Pt = [number, number]
const P = (type: string, name: string, x: number, y: number, rot = 0, props: Part['props'] = {}): Part => ({ id: name, type, name, x, y, rot, props: { ...partDef(type).defaults, ...props } })
const C = (parts: Part[], lines: Pt[][]): Circuit => ({ kit: 'analog', parts, wires: lines.map((pts, i) => ({ id: `w${i + 1}`, pts })), notes: [] })

/* ═════════ starter circuits ═════════ */
export interface Starter { id: string; name: string; aim: string; make: () => Circuit }
const divider: Starter = { id: 'divider', name: 'Voltage divider', aim: 'Two resistors share the supply voltage.', make: () => C([
  P('dc', 'V1', 0, 0, 0, { V: '10' }), P('ammeter', 'AM1', 80, -80), P('resistor', 'R1', 160, -40, 90, { R: '1k' }), P('resistor', 'R2', 160, 80, 90, { R: '2.2k' }), P('voltmeter', 'VM1', 240, 80, 90), P('ground', 'GND1', 0, 120), P('probe', 'P1', 160, 40, 0, { label: 'Vout', color: 'cyan' })],
  [[[0, -40], [0, -80], [40, -80]], [[120, -80], [160, -80]], [[160, 0], [160, 40]], [[0, 40], [0, 120], [160, 120]], [[160, 40], [240, 40]], [[160, 120], [240, 120]]]) }
const loop = (src: Part, a: Part, b: Part, c: Part, d: Part, extra: Part[] = []) => C([src, a, b, c, d, P('ground', 'GND1', 0, 120), ...extra],
  [[[0, -40], [0, -80], [40, -80]], [[120, -80], [160, -80]], [[240, -80], [280, -80]], [[360, -80], [400, -80], [400, -40]], [[400, 40], [400, 120], [0, 120], [0, 40]]])
export const STARTERS: Record<EeeLab, Starter[]> = {
  circuits: [divider,
    { id: 'lamp', name: 'Switch and lamp', aim: 'The lamp glows only when the loop is closed.', make: () => loop(P('dc', 'V1', 0, 0, 0, { V: '12' }), P('switch', 'S1', 80, -80, 0, { closed: true }), P('ammeter', 'AM1', 200, -80), P('resistor', 'R1', 320, -80, 0, { R: '10', W: '5' }), P('lamp', 'LP1', 400, 0, 90, { R: '50', W: '3' })) },
    { id: 'rlc', name: 'Series RLC', aim: 'See how R, L and C share an AC voltage.', make: () => loop(P('ac', 'V1', 0, 0, 0, { amp: '5', freq: '500' }), P('resistor', 'R1', 80, -80, 0, { R: '220' }), P('inductor', 'L1', 200, -80, 0, { L: '100m' }), P('ammeter', 'AM1', 320, -80), P('capacitor', 'C1', 400, 0, 90, { C: '1u' }), [P('probe', 'P1', 0, -80, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 400, -80, 0, { label: 'Vc', color: 'cyan' })]) }],
  machines: [
    { id: 'motor', name: 'DC motor with switch', aim: 'Start and stop a small DC motor and read its current.', make: () => loop(P('dc', 'V1', 0, 0, 0, { V: '6' }), P('switch', 'S1', 80, -80, 0, { closed: true }), P('ammeter', 'AM1', 200, -80), P('resistor', 'R1', 320, -80, 0, { R: '5', W: '2' }), P('motor', 'M1', 400, 0, 90, { R: '20' })) },
    { id: 'speed', name: 'Speed control with a series resistor', aim: 'A larger R1 gives the motor less voltage, so it turns slower.', make: () => loop(P('dc', 'V1', 0, 0, 0, { V: '9' }), P('ammeter', 'AM1', 80, -80), P('resistor', 'R1', 200, -80, 0, { R: '22', W: '5' }), P('switch', 'S1', 320, -80, 0, { closed: true }), P('motor', 'M1', 400, 0, 90, { R: '20' }), [P('voltmeter', 'VM1', 500, 0, 90)]) }],
  pe: [
    { id: 'half', name: 'Half-wave rectifier', aim: 'The diode passes only one half of the AC wave.', make: () => C([
      P('ac', 'V1', 0, 0, 0, { amp: '12', freq: '50' }), P('diode', 'D1', 100, -80), P('resistor', 'R1', 220, 0, 90, { R: '1k', W: '0.5' }), P('ground', 'GND1', 0, 120), P('probe', 'P1', 0, -80, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 220, -80, 0, { label: 'Vout', color: 'cyan' })],
      [[[0, -40], [0, -80], [60, -80]], [[140, -80], [220, -80], [220, -40]], [[220, 40], [220, 120], [0, 120], [0, 40]]]) },
    { id: 'bridge', name: 'Bridge rectifier with filter', aim: 'Four diodes use both halves of the wave. The capacitor smooths it.', make: () => C([
      P('ac', 'V1', 0, 0, 0, { amp: '12', freq: '50' }), P('diode', 'D1', 200, -60, 270), P('diode', 'D2', 300, -60, 270), P('diode', 'D3', 200, 60, 270), P('diode', 'D4', 300, 60, 270),
      P('capacitor', 'C1', 400, 0, 90, { C: '220u' }), P('resistor', 'R1', 500, 0, 90, { R: '1k', W: '0.5' }), P('ground', 'GND1', 500, 120), P('probe', 'P1', 500, -120, 0, { label: 'Vout', color: 'cyan' })],
      [[[0, -40], [0, -60], [100, -60], [100, 0], [200, 0]], [[200, -20], [200, 0]], [[200, 0], [200, 20]], [[0, 40], [0, 160], [250 - 10, 160], [240, 0], [300, 0]], [[300, -20], [300, 0]], [[300, 0], [300, 20]],
        [[200, -100], [200, -120], [300, -120]], [[300, -100], [300, -120]], [[300, -120], [400, -120]], [[400, -120], [400, -40]], [[400, -120], [500, -120]], [[500, -120], [500, -40]],
        [[200, 100], [200, 120], [300, 120]], [[300, 100], [300, 120]], [[300, 120], [400, 120]], [[400, 40], [400, 120]], [[400, 120], [500, 120]], [[500, 40], [500, 120]]]) },
    { id: 'zener', name: 'Zener voltage regulator', aim: 'The Zener diode holds the output near 5.1 V.', make: () => C([
      P('dc', 'V1', 0, 0, 0, { V: '12' }), P('resistor', 'Rs', 100, -80, 0, { R: '330', W: '0.5' }), P('zener', 'DZ1', 200, 0, 270, { Vz: '5.1' }), P('resistor', 'RL', 300, 0, 90, { R: '1k' }), P('voltmeter', 'VM1', 400, 0, 90), P('ground', 'GND1', 0, 120)],
      [[[0, -40], [0, -80], [60, -80]], [[140, -80], [200, -80], [200, -40]], [[200, -80], [300, -80], [300, -40]], [[300, -80], [400, -80], [400, -40]], [[0, 40], [0, 120], [200, 120], [200, 40]], [[200, 120], [300, 120], [300, 40]], [[300, 120], [400, 120], [400, 40]]]) }],
  control: [
    { id: 'first', name: 'First-order RC system', aim: 'The output follows a step with time constant RC.', make: () => C([
      P('ac', 'V1', 0, 0, 0, { wave: 'square', amp: '2.5', offset: '2.5', freq: '10' }), P('resistor', 'R1', 100, -80, 0, { R: '10k' }), P('capacitor', 'C1', 220, 0, 90, { C: '1u' }), P('ground', 'GND1', 0, 120), P('probe', 'P1', 0, -80, 0, { label: 'Input', color: 'yellow' }), P('probe', 'P2', 220, -80, 0, { label: 'Output', color: 'cyan' })],
      [[[0, -40], [0, -80], [60, -80]], [[140, -80], [220, -80], [220, -40]], [[220, 40], [220, 120], [0, 120], [0, 40]]]) },
    { id: 'second', name: 'Second-order RLC system', aim: 'A small R makes the step response overshoot and ring.', make: () => loop(P('ac', 'V1', 0, 0, 0, { wave: 'square', amp: '2.5', offset: '2.5', freq: '50' }), P('resistor', 'R1', 80, -80, 0, { R: '100' }), P('inductor', 'L1', 200, -80, 0, { L: '100m' }), P('ammeter', 'AM1', 320, -80), P('capacitor', 'C1', 400, 0, 90, { C: '1u' }), [P('probe', 'P1', 0, -80, 0, { label: 'Input', color: 'yellow' }), P('probe', 'P2', 400, -80, 0, { label: 'Output', color: 'cyan' })]) },
    { id: 'amp', name: 'Op-amp gain block', aim: 'An inverting amplifier with gain −R2 / R1.', make: () => C([
      P('ac', 'V1', 0, 80, 0, { amp: '1', freq: '100' }), P('resistor', 'R1', 100, 0, 0, { R: '10k' }), P('opamp', 'U1', 260, 20), P('resistor', 'R2', 260, -80, 0, { R: '20k' }), P('resistor', 'RL', 380, 80, 90, { R: '10k' }), P('ground', 'GND1', 0, 160), P('probe', 'P1', 0, 0, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 380, 20, 0, { label: 'Vout', color: 'cyan' })],
      [[[0, 40], [0, 0], [60, 0]], [[140, 0], [180, 0], [220, 0]], [[180, 0], [180, -80], [220, -80]], [[300, -80], [340, -80], [340, 20], [300, 20]], [[340, 20], [380, 20], [380, 40]], [[0, 120], [0, 160], [200, 160], [200, 40], [220, 40]], [[200, 160], [380, 160], [380, 120]]]) }],
  power: [
    { id: 'line', name: 'Short line with a load', aim: 'A scaled model: the load voltage falls because of R and L of the line.', make: () => loop(P('ac', 'V1', 0, 0, 0, { amp: '20', freq: '50' }), P('resistor', 'Rline', 80, -80, 0, { R: '5', W: '5' }), P('inductor', 'Lline', 200, -80, 0, { L: '20m' }), P('ammeter', 'AM1', 320, -80), P('resistor', 'Load', 400, 0, 90, { R: '50', W: '10' }), [P('probe', 'P1', 0, -80, 0, { label: 'Vs', color: 'yellow' }), P('probe', 'P2', 400, -80, 0, { label: 'Vr', color: 'cyan' })]) },
    { id: 'pfc', name: 'Power factor correction', aim: 'The capacitor supplies the coil, so the source current falls.', make: () => C([
      P('ac', 'V1', 0, 0, 0, { amp: '20', freq: '50' }), P('ammeter', 'AM1', 100, -120), P('capacitor', 'C1', 220, 0, 90, { C: '25u' }), P('resistor', 'R1', 340, -60, 90, { R: '50', W: '10' }), P('inductor', 'L1', 340, 60, 90, { L: '200m' }), P('ground', 'GND1', 0, 140)],
      [[[0, -40], [0, -120], [60, -120]], [[140, -120], [220, -120], [220, -40]], [[220, -120], [340, -120], [340, -100]], [[340, -20], [340, 20]], [[0, 40], [0, 140], [220, 140], [220, 40]], [[220, 140], [340, 140], [340, 100]]]) }],
  measure: [
    { id: 'wheat', name: 'Wheatstone bridge', aim: 'Balanced when P / Q = R / S: the voltmeter then reads zero.', make: () => C([
      P('dc', 'V1', 0, 0, 0, { V: '5' }), P('resistor', 'P', 160, -60, 90, { R: '1k' }), P('resistor', 'Q', 160, 60, 90, { R: '2k' }), P('resistor', 'R', 320, -60, 90, { R: '2.2k' }), P('resistor', 'S', 320, 60, 90, { R: '4.4k' }), P('voltmeter', 'VM1', 240, 0), P('ground', 'GND1', 0, 120)],
      [[[0, -40], [0, -120], [160, -120], [160, -100]], [[160, -120], [320, -120], [320, -100]], [[160, -20], [160, 0], [160, 20]], [[320, -20], [320, 0], [320, 20]], [[160, 0], [200, 0]], [[280, 0], [320, 0]], [[0, 40], [0, 120], [160, 120], [160, 100]], [[160, 120], [320, 120], [320, 100]]]) },
    { id: 'temp', name: 'Thermistor temperature sensor', aim: 'The output voltage changes with the temperature of TH1.', make: () => C([
      P('dc', 'V1', 0, 0, 0, { V: '5' }), P('ntc', 'TH1', 160, -40, 90), P('resistor', 'R1', 160, 80, 90, { R: '10k' }), P('voltmeter', 'VM1', 260, 80, 90), P('ground', 'GND1', 0, 120)],
      [[[0, -40], [0, -80], [160, -80]], [[160, 0], [160, 40]], [[160, 40], [260, 40]], [[0, 40], [0, 120], [160, 120]], [[160, 120], [260, 120]]]) }, divider],
}
/* the speed-control voltmeter sits across the motor */
{ const s = STARTERS.machines[1], make = s.make; s.make = () => { const c = make(); c.wires.push({ id: 'w8', pts: [[400, -80], [500, -80], [500, -40]] }, { id: 'w9', pts: [[500, 40], [500, 120], [400, 120]] }); return c } }

/* ═════════ faults the student can try on their own circuit ═════════ */
export type FaultId = 'open' | 'short' | 'ground' | 'reverse' | 'over'
export const FAULTS: { id: FaultId; name: string; tip: string }[] = [
  { id: 'open', name: 'Broken wire', tip: 'Removes the wire at the + terminal of the supply' },
  { id: 'short', name: 'Short circuit', tip: 'Joins + and − of the supply with a wire' },
  { id: 'ground', name: 'No ground', tip: 'Removes the ground' },
  { id: 'reverse', name: 'Wrong polarity', tip: 'Turns a diode or the DC supply the other way round' },
  { id: 'over', name: 'Too much voltage', tip: 'Makes the supply ten times higher' },
]
const isSrc = (p: Part) => p.type === 'dc' || p.type === 'ac'
const POLAR = ['diode', 'led', 'zener']
const pinsAt = (p: Part) => pinsOf(p.type).map(o => toWorld(p, o.x, o.y))
const same = (a: Pt, b: Pt) => a[0] === b[0] && a[1] === b[1]
/** the same circuit with one fault in it, or null when that fault does not fit this circuit */
export function withFault(c: Circuit, id: FaultId): Circuit | null {
  const src = c.parts.find(isSrc)
  if (id === 'ground') return c.parts.some(p => p.type === 'ground') ? { ...c, parts: c.parts.filter(p => p.type !== 'ground') } : null
  if (id === 'reverse') {
    const t = c.parts.find(p => POLAR.includes(p.type)) || c.parts.find(p => p.type === 'dc')
    return t ? { ...c, parts: c.parts.map(p => (p === t ? { ...p, rot: (p.rot + 180) % 360 } : p)) } : null
  }
  if (!src) return null
  const [a, b] = pinsAt(src)
  if (id === 'open') { const wires = c.wires.filter(w => !w.pts.some(p => same(p, a))); return wires.length < c.wires.length ? { ...c, wires } : null }
  if (id === 'over') { const k = src.type === 'dc' ? 'V' : 'amp'; return { ...c, parts: c.parts.map(p => (p === src ? { ...p, props: { ...p.props, [k]: String(+((parseEng(p.props[k] as string) || 1) * 10).toPrecision(4)) } } : p)) } }
  const o = toWorld(src, -60, 0), d: Pt = [o[0] - src.x, o[1] - src.y]
  const w: Wire = { id: uid('w'), pts: [a, [a[0] + d[0], a[1] + d[1]], [b[0] + d[0], b[1] + d[1]], b] }
  return { ...c, wires: [...c.wires, w] }
}

/* ═════════ circuit check ═════════ */
export interface CheckItem { k: string; label: string; ok: boolean | null }
export interface CircuitCheck { items: CheckItem[]; ok: boolean; empty: boolean; title: string; why: string; fix: string[]; readings: string[] }
const METER: Record<string, 'V' | 'A'> = { voltmeter: 'V', ammeter: 'A' }

/** Simulates the circuit for a moment and looks for the usual mistakes, the most important one first. */
export function checkCircuit(c: Circuit): CircuitCheck {
  const src = c.parts.some(p => isSrc(p) || p.type === 'isrc'), gnd = c.parts.some(p => p.type === 'ground'), load = c.parts.some(p => !isSrc(p) && !['isrc', 'ground', 'probe', 'voltmeter', 'ammeter', 'switch', 'button'].includes(p.type))
  const items: CheckItem[] = [{ k: 'src', label: 'Supply', ok: src }, { k: 'gnd', label: 'Ground', ok: gnd }, { k: 'loop', label: 'All pins connected', ok: null }, { k: 'flow', label: 'Current flows', ok: null }, { k: 'safe', label: 'No part overloaded', ok: null }]
  const set = (k: string, ok: boolean) => { items.find(i => i.k === k)!.ok = ok }
  const out = (title: string, why: string, fix: string[], readings: string[] = []): CircuitCheck => ({ items, ok: !title, empty: !c.parts.length, title: title || 'The circuit works', why, fix, readings })
  if (!c.parts.length) return out('Empty sheet', 'Nothing is placed yet.', ['Pick a part on the left, click on the sheet to place it, then join the pins with wires.', 'Or load a starter circuit above.'])
  if (!src) return out('No supply', 'Nothing can push current through this circuit.', ['Add a DC Source or a Function Generator.'])
  if (!load) return out('No load', 'The supply has nothing to feed.', ['Add a load such as a resistor, lamp or motor.'])
  const sim = new AnalogSim(c)
  const loose = sim.warnings.find(w => w.startsWith('Open circuit'))
  set('loop', !loose)
  const T = sim.slowPeriod || (sim.has555 ? 0.05 : 0), mon = new StressMonitor(sim, T || 1)
  const srcs = sim.devs.filter(d => isSrc(d.part) || d.part.type === 'isrc')
  let peak = 0, solved = true
  const sq: Record<string, { s: number; n: number; last: number }> = {}
  const look = (dt: number) => {
    mon.sample(dt)
    srcs.forEach(d => { const i = sim.pinCurrents(d.part.id)?.[0]; if (i) peak = Math.max(peak, Math.abs(i)) })
    c.parts.forEach(p => { const u = METER[p.type]; if (!u) return; const info = sim.info(p), x = u === 'V' ? info?.v : info?.i; if (x === null || x === undefined) return; const q = (sq[p.id] ||= { s: 0, n: 0, last: 0 }); q.s += x * x; q.n++; q.last = x })
  }
  if (!T) { solved = sim.operatingPoint(); look(4) }
  else {
    solved = sim.operatingPoint()
    const fast = sim.period || T / 4, steps = Math.min(4000, Math.max(600, Math.round((T * 3) / fast) * 60)), dt = (T * 3) / steps
    for (let i = 0; i < steps; i++) { if (!sim.step(dt)) { solved = false; break } look(dt) }
  }
  const readings = c.parts.filter(p => sq[p.id]).map(p => { const q = sq[p.id]; return `${p.name} = ${sim.period ? `${fmtEng(Math.sqrt(q.s / q.n), METER[p.type])} rms` : fmtEng(Math.abs(q.last) < (METER[p.type] === 'V' ? 1e-4 : 1e-8) ? 0 : q.last, METER[p.type])}` })
  const faults = mon.advance(12, t => partDef(t).label)
  const flows = peak > 2e-7
  set('flow', flows); set('safe', !faults.length)
  const off = c.parts.filter(p => (p.type === 'switch' || p.type === 'button') && !p.props.closed)
  if (faults.length) { const q = faults[0]; return out(`${q.fault}: ${q.name}`, `${q.cause} ${q.result}`, q.fix, readings) }
  if (loose) return out('Open circuit', loose.replace(/^Open circuit:\s*/, ''), ['Join the free pin with a wire so that the current has a complete path from + back to −.'], readings)
  if (!flows && off.length) return out(`${off[0].name} is open`, 'The switch breaks the loop, so no current flows.', [`Click ${off[0].name} while the circuit runs to close it.`], readings)
  const back = [...mon.notices()]
  if (back.length) return out('Wrong polarity', back[0], ['Turn the part round: select it and press R twice.'], readings)
  if (!flows) {
    const d = c.parts.find(p => POLAR.includes(p.type))
    return d ? out('No current flows', `${d.name} blocks the current. It conducts only from anode (A) to cathode (K).`, [`Turn ${d.name} round: select it and press R twice.`], readings)
      : out('No current flows', 'There is no complete path from + to − of the supply.', ['Check every wire, and that no capacitor blocks a DC supply.'], readings)
  }
  if (!gnd) return out('No ground', 'The circuit has no 0 V reference, so voltages at a point cannot be measured properly. The simulator uses the − terminal for now.', ['Add a Ground (key G) and join it to the − side of the supply.'], readings)
  const neg = !sim.period && c.parts.find(p => METER[p.type] && sq[p.id] && sq[p.id].last < (METER[p.type] === 'V' ? -1e-4 : -1e-7))
  if (neg) return out('Meter reads backwards', `${neg.name} shows a negative value, so the supply or the meter is connected the wrong way round.`, [`Turn the supply or ${neg.name} round.`], readings)
  if (!solved && c.parts.some(p => p.type === 'opamp')) return out('The op-amp output is probably clipped', 'The input is too large, so the output would have to go beyond the op-amp supply.', ['Lower the input voltage or the gain.'], readings)
  if (!solved) return out('No steady solution', 'The simulator could not solve this circuit.', ['Look for a supply that is joined directly to another supply.'], readings)
  return out('', 'The loop is complete, current flows and every part is within its rating.', [], readings)
}
