/* Equipment bench: sizes and terminals of the equipment, ready-made setups and faults. */
import { NAME, TERMS, type Cable, type Item, type Kind, type Setup } from './solver'

export const BENCH = { w: 1290, h: 620 }
type Side = 'l' | 'r' | 't' | 'b'
export interface Shape { w: number; h: number; t: Record<string, [number, number, Side]> }
const left = (names: string[], ys: number[]): Shape['t'] => Object.fromEntries(names.map((n, i) => [n, [0, ys[i], 'l' as Side]]))
const right = (w: number, names: string[], ys: number[]): Shape['t'] => Object.fromEntries(names.map((n, i) => [n, [w, ys[i], 'r' as Side]]))
export const SHAPE: Record<Kind, Shape> = {
  sup3: { w: 130, h: 180, t: right(130, ['R', 'Y', 'B', 'N'], [50, 85, 120, 155]) },
  sup1: { w: 130, h: 150, t: right(130, ['P', 'N'], [60, 110]) }, dcs: { w: 130, h: 150, t: right(130, ['+', '−'], [60, 110]) },
  sw1: { w: 90, h: 64, t: { 1: [0, 32, 'l'], 2: [90, 32, 'r'] } },
  sw3: { w: 110, h: 120, t: { ...left(['1', '3', '5'], [30, 62, 94]), ...right(110, ['2', '4', '6'], [30, 62, 94]) } },
  am: { w: 96, h: 112, t: { 1: [0, 48, 'l'], 2: [96, 48, 'r'] } }, vm: { w: 96, h: 112, t: { 1: [28, 0, 't'], 2: [68, 0, 't'] } },
  wm: { w: 124, h: 116, t: { M: [0, 44, 'l'], L: [124, 44, 'r'], C: [34, 116, 'b'], V: [90, 116, 'b'] } },
  rheo: { w: 160, h: 74, t: { 1: [0, 32, 'l'], 2: [160, 32, 'r'] } }, starter: { w: 120, h: 124, t: { L: [0, 62, 'l'], F: [120, 36, 'r'], A: [120, 88, 'r'] } },
  im3: { w: 270, h: 200, t: { ...left(['U', 'V', 'W'], [55, 95, 135]), shaft: [270, 95, 'r'] } }, im1: { w: 270, h: 200, t: { ...left(['P', 'N'], [70, 120]), shaft: [270, 95, 'r'] } },
  dcm: { w: 270, h: 200, t: { ...left(['A1', 'A2', 'F1', 'F2'], [35, 75, 115, 155]), shaft: [270, 95, 'r'] } },
  alt: { w: 270, h: 200, t: { shaft: [0, 95, 'l'], ...right(270, ['U', 'V', 'W', 'N'], [35, 75, 115, 155]), F1: [80, 200, 'b'], F2: [130, 200, 'b'] } },
  tf: { w: 200, h: 160, t: { ...left(['H1', 'H2'], [45, 110]), ...right(200, ['L1', 'L2'], [45, 110]) } },
  brake: { w: 130, h: 180, t: { shaft: [0, 95, 'l'] } }, lamp: { w: 150, h: 120, t: left(['1', '2'], [35, 80]) }, lamp3: { w: 170, h: 140, t: left(['R', 'Y', 'B', 'N'], [25, 55, 85, 115]) },
  ind: { w: 120, h: 90, t: left(['1', '2'], [28, 62]) }, cap: { w: 120, h: 90, t: left(['1', '2'], [28, 62]) },
}
export const START: Record<Kind, Record<string, number>> = {
  sup3: { V: 415 }, sup1: { V: 230 }, dcs: { V: 220 }, sw1: { on: 1 }, sw3: { on: 1 }, am: {}, vm: {}, wm: {}, rheo: { R: 0, max: 300 }, starter: {}, im3: {}, im1: {}, dcm: {}, alt: {}, tf: {}, brake: { T: 0, lock: 0 }, lamp: { kw: 1, v: 230 }, lamp3: { kw: 1 }, ind: { L: 100 }, cap: { C: 50 },
}
export const GROUPS: { name: string; kinds: Kind[] }[] = [
  { name: 'Supplies', kinds: ['sup3', 'sup1', 'dcs'] }, { name: 'Machines', kinds: ['im3', 'im1', 'dcm', 'alt', 'tf'] }, { name: 'Meters', kinds: ['am', 'vm', 'wm'] },
  { name: 'Control', kinds: ['starter', 'rheo', 'sw1', 'sw3'] }, { name: 'Loads', kinds: ['brake', 'lamp', 'lamp3', 'ind', 'cap'] },
]
export const ABOUT: Record<Kind, string> = {
  sup3: 'Autotransformer, 0–440 V line voltage, 50 Hz. N is the neutral.', sup1: 'Autotransformer, 0–250 V, 50 Hz.', dcs: '0–230 V DC.', sw1: 'Opens and closes one wire.', sw3: 'Opens and closes three wires together.',
  am: 'Always in series with the load. AC and DC.', vm: 'Always across the two points. AC and DC.', wm: 'M–L is the current coil (in series). C–V is the pressure coil (across the supply).', rheo: 'Variable series resistance.',
  starter: 'L to the supply, A to the armature, F to the field. It limits the starting current of a DC motor.', im3: '5 kW, 415 V, 9.4 A, 1435 rpm, star.', im1: '0.25 hp, 230 V, 2 A, 4-pole, capacitor start.', dcm: '3.7 kW, 220 V, 20 A, 1500 rpm. A1–A2 armature, F1–F2 field.',
  alt: '5 kVA, 415 V, 4-pole. Turn its shaft with a motor and feed F1–F2 with DC.', tf: '2 kVA, 230 V (H1–H2) / 115 V (L1–L2).', brake: 'Loads the shaft of a motor, or locks it.', lamp: 'Resistive load in steps.', lamp3: 'Star-connected resistive load for 415 V.', ind: 'Coil, lagging current.', cap: 'Leading current, for power factor correction.',
}

let seq = 0
export const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`
const build = (list: [string, Kind, number, number, Record<string, number>?][], wires: string): Setup => ({
  items: list.map(([id, k, x, y, p]) => ({ id, k, x, y, p: { ...START[k], ...p } })),
  cables: wires.trim().split(/\s+/).map((w, i) => { const [a, b] = w.split('~'); return { id: `c${i}`, a, b } }),
})
const IMW = 's.R~a.1 a.2~w1.M w1.L~m.U s.Y~w2.M w2.L~m.V s.B~m.W w1.C~w1.M w1.V~s.B w2.C~w2.M w2.V~s.B v.1~m.U v.2~m.V m.shaft~b.shaft'
const IML = (b: Record<string, number>, V = 415): Setup => build([['s', 'sup3', 20, 210, { V }], ['a', 'am', 230, 40], ['w1', 'wm', 410, 44], ['w2', 'wm', 560, 178], ['v', 'vm', 640, 440], ['m', 'im3', 800, 200], ['b', 'brake', 1135, 200, b]], IMW)
export interface Ready { id: string; name: string; aim: string; make: () => Setup }
export const READY: Ready[] = [
  { id: 'im-load', name: 'Induction motor load test', aim: 'Two-wattmeter method. Raise the brake torque and watch current, power and speed.', make: () => IML({ T: 10 }) },
  { id: 'im-lock', name: 'Blocked rotor test', aim: 'The brake locks the shaft. Raise the voltage slowly until the rated current flows.', make: () => IML({ T: 0, lock: 1 }, 90) },
  { id: 'dc-brake', name: 'DC shunt motor brake test', aim: 'Starter, field rheostat, two ammeters and a brake.', make: () => build([['s', 'dcs', 20, 230], ['a', 'am', 220, 50], ['st', 'starter', 390, 150], ['r', 'rheo', 540, 40], ['af', 'am', 740, 24], ['v', 'vm', 600, 430], ['m', 'dcm', 820, 200], ['b', 'brake', 1135, 200, { T: 10 }]],
    's.+~a.1 a.2~st.L st.F~r.1 r.2~af.1 af.2~m.F1 st.A~m.A1 m.A2~s.− m.F2~s.− v.1~m.A1 v.2~m.A2 m.shaft~b.shaft') },
  { id: 'tf-load', name: 'Transformer load test', aim: 'Load the secondary with lamps and compare input and output.', make: () => build([['s', 'sup1', 20, 230], ['a', 'am', 220, 50], ['w', 'wm', 400, 54], ['v1', 'vm', 400, 400], ['t', 'tf', 600, 225], ['a2', 'am', 860, 80], ['v2', 'vm', 860, 400], ['l', 'lamp', 1080, 240, { kw: 1.5, v: 115 }]],
    's.P~a.1 a.2~w.M w.L~t.H1 t.H2~s.N w.C~w.M w.V~s.N v1.1~s.P v1.2~s.N t.L1~a2.1 a2.2~l.1 l.2~t.L2 v2.1~t.L1 v2.2~t.L2') },
  { id: 'im1', name: '1-phase motor load test', aim: 'Brake test on a capacitor-start motor.', make: () => build([['s', 'sup1', 20, 230], ['a', 'am', 230, 90], ['w', 'wm', 410, 94], ['v', 'vm', 560, 380], ['m', 'im1', 740, 210], ['b', 'brake', 1110, 210, { T: 0.6 }]],
    's.P~a.1 a.2~w.M w.L~m.P m.N~s.N w.C~w.M w.V~s.N v.1~m.P v.2~m.N m.shaft~b.shaft') },
  { id: 'alt', name: 'Alternator driven by a DC motor', aim: 'The DC motor turns the alternator. Its field rheostat sets the voltage, the lamps load it.', make: () => build([['s', 'dcs', 15, 90], ['st', 'starter', 190, 88], ['m', 'dcm', 370, 75], ['g', 'alt', 720, 75], ['sf', 'dcs', 370, 420, { V: 220 }], ['r', 'rheo', 590, 345, { R: 90 }], ['v', 'vm', 1000, 380], ['a', 'am', 1010, 20], ['l', 'lamp3', 1110, 160, { kw: 1.5 }]],
    's.+~st.L st.F~m.F1 st.A~m.A1 m.A2~s.− m.F2~s.− m.shaft~g.shaft sf.+~r.1 r.2~g.F1 g.F2~sf.− g.U~a.1 a.2~l.R g.V~l.Y g.W~l.B g.N~l.N v.1~g.V v.2~g.W') },
  { id: 'pf', name: 'Power factor improvement', aim: 'Close the switch to add the capacitor and watch the line current fall.', make: () => build([['s', 'sup1', 20, 230], ['a', 'am', 230, 90], ['w', 'wm', 410, 94], ['v', 'vm', 560, 400], ['l', 'ind', 1020, 110, { L: 100 }], ['k', 'sw1', 760, 300, { on: 0 }], ['c', 'cap', 1020, 300, { C: 80 }]],
    's.P~a.1 a.2~w.M w.L~l.1 l.2~s.N w.C~w.M w.V~s.N v.1~w.L v.2~s.N w.L~k.1 k.2~c.1 c.2~s.N') },
]

/* ── faults: each one changes the student's own setup the way it can go wrong in the lab ── */
export type FaultId = 'wire' | 'short' | 'swap' | 'watt' | 'starter' | 'field' | 'over' | 'acdc'
export const FAULTS: { id: FaultId; name: string; tip: string }[] = [
  { id: 'wire', name: 'Broken wire', tip: 'One wire of the supply is open' }, { id: 'short', name: 'Short circuit', tip: 'Two supply terminals are joined' }, { id: 'swap', name: 'Phases interchanged', tip: 'Two phases of the motor change places' },
  { id: 'watt', name: 'Wattmeter reversed', tip: 'M and L are interchanged' }, { id: 'starter', name: 'No starter', tip: 'The armature is connected straight to the supply' }, { id: 'field', name: 'Open field', tip: 'The field winding of the DC motor is not connected' },
  { id: 'over', name: 'Too much load', tip: 'The brake is set far too high' }, { id: 'acdc', name: 'Wrong supply', tip: 'DC instead of AC, or AC instead of DC' },
]
export function withFault(s: Setup, id: FaultId): Setup | null {
  const items: Item[] = s.items.map(i => ({ ...i, p: { ...i.p } })); let cables: Cable[] = s.cables.map(c => ({ ...c }))
  const find = (...k: Kind[]) => items.find(i => k.includes(i.k)), on = (t: string) => cables.filter(c => c.a === t || c.b === t), sup = find('sup3', 'sup1', 'dcs')
  const swap = (x: string, y: string) => { cables = cables.map(c => ({ ...c, a: c.a === x ? y : c.a === y ? x : c.a, b: c.b === x ? y : c.b === y ? x : c.b })) }
  if (id === 'wire') { const c = sup && on(`${sup.id}.${TERMS[sup.k][0]}`)[0]; if (!c) return null; cables = cables.filter(x => x !== c) }
  else if (id === 'short') { if (!sup || !cables.length) return null; cables.push({ id: uid('c'), a: `${sup.id}.${TERMS[sup.k][0]}`, b: `${sup.id}.${TERMS[sup.k][1]}` }) }
  else if (id === 'swap') { const m = find('im3'); if (!m || !on(`${m.id}.U`).length || !on(`${m.id}.V`).length) return null; swap(`${m.id}.U`, `${m.id}.V`) }
  else if (id === 'watt') { const w = find('wm'); if (!w || !on(`${w.id}.M`).length || !on(`${w.id}.L`).length) return null; swap(`${w.id}.M`, `${w.id}.L`) }
  else if (id === 'starter') { const k = find('starter'); if (!k || !on(`${k.id}.L`).length || !find('dcm')) return null; cables = cables.map(c => ({ ...c, a: c.a === `${k.id}.A` || c.a === `${k.id}.F` ? `${k.id}.L` : c.a, b: c.b === `${k.id}.A` || c.b === `${k.id}.F` ? `${k.id}.L` : c.b })) }
  else if (id === 'field') { const m = find('dcm'); if (!m || !on(`${m.id}.F1`).length) return null; cables = cables.filter(c => c.a !== `${m.id}.F1` && c.b !== `${m.id}.F1`) }
  else if (id === 'over') { const b = find('brake'); if (!b || b.p.lock || !find('im3', 'im1', 'dcm')) return null; b.p.T = find('im1') ? 2.6 : 60 }
  else { if (!sup || sup.k === 'sup3') return null; const dc = sup.k === 'dcs', o = `${sup.id}.`; sup.k = dc ? 'sup1' : 'dcs'; const map: Record<string, string> = dc ? { '+': 'P', '−': 'N' } : { P: '+', N: '−' }; const fix = (t: string) => (t.startsWith(o) ? o + map[t.slice(o.length)] : t); cables = cables.map(c => ({ ...c, a: fix(c.a), b: fix(c.b) })) }
  return { items, cables }
}
export const nameOf = (k: Kind) => NAME[k]
