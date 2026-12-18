/* Connection boards for the Electrical Machines Lab: instrument and machine terminals on a 1000 × 560
   board, and the nets the student must make. Wiring is checked net by net (any wiring that joins the
   same terminals is accepted), so a wrong link shows up as a short between two nets. */
import type { TestId } from './engine'

export type PartKind = 'src3' | 'src1' | 'srcdc' | 'ammeter' | 'voltmeter' | 'wattmeter' | 'motor3' | 'dcmotor' | 'starter' | 'rheostat' | 'tf' | 'load'
type Side = 't' | 'b' | 'l' | 'r'
export interface Term { id: string; label: string; x: number; y: number; side: Side }
export interface Part { id: string; kind: PartKind; label: string; sub: string; x: number; y: number; w: number; h: number; terms: Term[] }
export interface Board { parts: Part[]; nets: string[][] }

function part(id: string, kind: PartKind, label: string, sub: string, x: number, y: number, w: number, h: number, terms: [string, Side][]): Part {
  const bySide: Record<Side, string[]> = { t: [], b: [], l: [], r: [] }
  terms.forEach(([k, s]) => bySide[s].push(k))
  const out: Term[] = []
  ;(Object.keys(bySide) as Side[]).forEach(s => {
    const ks = bySide[s]
    ks.forEach((k, i) => {
      const f = (i + 1) / (ks.length + 1)
      const tx = s === 'l' ? x : s === 'r' ? x + w : x + w * f
      const ty = s === 't' ? y : s === 'b' ? y + h : y + h * f
      out.push({ id: `${id}.${k}`, label: k, x: Math.round(tx), y: Math.round(ty), side: s })
    })
  })
  return { id, kind, label, sub, x, y, w, h, terms: out }
}
const meter = (id: string, kind: 'ammeter' | 'voltmeter', label: string, sub: string, x: number, y: number, side: Side = 'b') => part(id, kind, label, sub, x, y, 116, 78, [['+', side], ['−', side]])
const watt = (id: string, label: string, sub: string, x: number, y: number, side: Side = 'b') => part(id, 'wattmeter', label, sub, x, y, 156, 84, [['M', side], ['L', side], ['C', side], ['V', side]])

/* ── 3-phase induction motor: two-wattmeter method (no-load, blocked-rotor and load tests) ── */
const IM_BOARD: Board = {
  parts: [
    part('S', 'src3', '3-Φ Autotransformer', '415 V, 50 Hz · output', 30, 190, 130, 210, [['R', 'r'], ['Y', 'r'], ['B', 'r']]),
    meter('A', 'ammeter', 'Ammeter', '0–20 A MI', 230, 40),
    watt('W1', 'Wattmeter W₁', '600 V / 10 A', 410, 36),
    watt('W2', 'Wattmeter W₂', '600 V / 10 A', 410, 440, 't'),
    meter('V', 'voltmeter', 'Voltmeter', '0–600 V MI', 640, 40),
    part('M', 'motor3', '3-Φ Induction Motor', '5 kW · star', 790, 190, 170, 210, [['U', 'l'], ['V', 'l'], ['W', 'l']]),
  ],
  nets: [
    ['S.R', 'A.+'], ['A.−', 'W1.M', 'W1.C'], ['W1.L', 'M.U', 'V.+'],
    ['S.Y', 'W2.M', 'W2.C'], ['W2.L', 'M.V', 'V.−'], ['S.B', 'M.W', 'W1.V', 'W2.V'],
  ],
}

/* ── DC shunt motor with 3-point starter ── */
const dcParts = (speed: boolean) => [
  part('S', 'srcdc', 'DC Supply', '220 V · DPST switch', 30, 200, 120, 170, [['+', 'r'], ['−', 'r']]),
  meter('A', 'ammeter', 'Ammeter I_L', '0–30 A MC', 200, 40),
  meter('V', 'voltmeter', 'Voltmeter', '0–300 V MC', 200, 440, 't'),
  part('ST', 'starter', '3-Point Starter', 'L · F · A', 380, 36, 170, 90, [['L', 'b'], ['F', 'b'], ['A', 'b']]),
  meter('A2', 'ammeter', 'Ammeter I_f', '0–2 A MC', 600, 40),
  part('RF', 'rheostat', 'Field Rheostat', '0–300 Ω, 1.5 A', 600, 440, 150, 76, [['1', 't'], ['2', 't']]),
  ...(speed ? [part('RA', 'rheostat', 'Armature Rheostat', '0–8 Ω, 25 A', 380, 440, 150, 76, [['1', 't'], ['2', 't']]), meter('V2', 'voltmeter', 'Voltmeter V_a', '0–300 V MC', 820, 36)] : []),
  part('M', 'dcmotor', 'DC Shunt Motor', '3.7 kW · 220 V', 800, 180, 160, 220, [['A', 'l'], ['AA', 'l'], ['Z', 'l'], ['ZZ', 'l']]),
]
const DC_LOAD: Board = {
  parts: dcParts(false),
  nets: [['S.+', 'A.+', 'V.+'], ['A.−', 'ST.L'], ['ST.A', 'M.A'], ['ST.F', 'A2.+'], ['A2.−', 'RF.1'], ['RF.2', 'M.Z'], ['S.−', 'V.−', 'M.AA', 'M.ZZ']],
}
const DC_SPEED: Board = {
  parts: dcParts(true),
  nets: [['S.+', 'A.+', 'V.+'], ['A.−', 'ST.L'], ['ST.A', 'RA.1'], ['RA.2', 'M.A', 'V2.+'], ['ST.F', 'A2.+'], ['A2.−', 'RF.1'], ['RF.2', 'M.Z'], ['S.−', 'V.−', 'V2.−', 'M.AA', 'M.ZZ']],
}

/* ── single-phase transformer ── */
const tfPart = (x: number, y: number) => part('T', 'tf', '1-Φ Transformer', '2 kVA · 230 / 115 V', x, y, 190, 200, [['A', 'l'], ['B', 'l'], ['a', 'r'], ['b', 'r']])
const TF_OC: Board = {
  parts: [
    part('S', 'src1', '1-Φ Autotransformer', '0–270 V · output', 30, 200, 120, 170, [['P', 'r'], ['N', 'r']]),
    meter('A', 'ammeter', 'Ammeter', '0–2 A MI', 200, 40),
    watt('W', 'Wattmeter (LPF)', '150 V / 2 A', 360, 36),
    meter('V', 'voltmeter', 'Voltmeter', '0–150 V MI', 220, 440, 't'),
    { ...tfPart(560, 180), label: '1-Φ Transformer', sub: 'LV energised · HV open' },
    meter('V2', 'voltmeter', 'Voltmeter (HV)', '0–300 V MI', 830, 240, 'l'),
  ].map(p => (p.id === 'T' ? flipTf(p) : p)),
  nets: [['S.P', 'A.+'], ['A.−', 'W.M', 'W.C'], ['W.L', 'V.+', 'T.a'], ['S.N', 'W.V', 'V.−', 'T.b'], ['T.A', 'V2.+'], ['T.B', 'V2.−']],
}
/** OC test feeds the LV winding, so draw the LV terminals (a, b) on the supply side */
function flipTf(p: Part): Part {
  return { ...p, terms: p.terms.map(t => (t.side === 'l' ? { ...t, id: `T.${t.label.toLowerCase()}`, label: t.label.toLowerCase() } : { ...t, id: `T.${t.label.toUpperCase()}`, label: t.label.toUpperCase() })) }
}
const TF_SC: Board = {
  parts: [
    part('S', 'src1', '1-Φ Autotransformer', '0–270 V · output', 30, 200, 120, 170, [['P', 'r'], ['N', 'r']]),
    meter('A', 'ammeter', 'Ammeter', '0–10 A MI', 200, 40),
    watt('W', 'Wattmeter (UPF)', '75 V / 10 A', 360, 36),
    meter('V', 'voltmeter', 'Voltmeter', '0–30 V MI', 220, 440, 't'),
    { ...tfPart(600, 180), sub: 'HV energised · LV shorted' },
  ],
  nets: [['S.P', 'A.+'], ['A.−', 'W.M', 'W.C'], ['W.L', 'V.+', 'T.A'], ['S.N', 'W.V', 'V.−', 'T.B'], ['T.a', 'T.b']],
}
const TF_LOAD: Board = {
  parts: [
    part('S', 'src1', '1-Φ Autotransformer', '230 V · output', 20, 210, 110, 150, [['P', 'r'], ['N', 'r']]),
    meter('A1', 'ammeter', 'Ammeter I₁', '0–10 A MI', 150, 40),
    watt('W1', 'Wattmeter W₁', '300 V / 10 A UPF', 290, 36),
    meter('V1', 'voltmeter', 'Voltmeter V₁', '0–300 V MI', 170, 450, 't'),
    tfPart(400, 190),
    meter('A2', 'ammeter', 'Ammeter I₂', '0–20 A MI', 640, 40),
    watt('W2', 'Wattmeter W₂', '150 V / 20 A UPF', 780, 36),
    meter('V2', 'voltmeter', 'Voltmeter V₂', '0–150 V MI', 650, 450, 't'),
    part('LD', 'load', 'Load Bank', 'R / RL · 0–2.4 kW', 830, 220, 140, 140, [['1', 'l'], ['2', 'l']]),
  ],
  nets: [['S.P', 'A1.+'], ['A1.−', 'W1.M', 'W1.C'], ['W1.L', 'V1.+', 'T.A'], ['S.N', 'W1.V', 'V1.−', 'T.B'], ['T.a', 'A2.+'], ['A2.−', 'W2.M', 'W2.C'], ['W2.L', 'V2.+', 'LD.1'], ['T.b', 'W2.V', 'V2.−', 'LD.2']],
}

export const BOARDS: Record<TestId, Board> = {
  'im-noload': IM_BOARD, 'im-blocked': IM_BOARD, 'im-load': IM_BOARD,
  'dc-load': DC_LOAD, 'dc-speed': DC_SPEED, 'tf-oc': TF_OC, 'tf-sc': TF_SC, 'tf-load': TF_LOAD,
}
/** boards differ between OC and SC, so the wiring is stored per board */
export const boardKey = (t: TestId) => (t.startsWith('im-') ? 'im' : t)

/** the wires of a correct circuit: a chain through each net */
export const autoWires = (b: Board): [string, string][] => b.nets.flatMap(n => n.slice(1).map((t, i) => [n[i], t] as [string, string]))

export interface WireCheck { ok: boolean; missing: number; wrong: [string, string][]; complete: string[][]; total: number }
export function checkWires(b: Board, wires: [string, string][]): WireCheck {
  const parent = new Map<string, string>()
  const find = (x: string): string => { let p = parent.get(x) ?? x; if (p !== x) { p = find(p); parent.set(x, p) } return p }
  const unite = (a: string, c: string) => { parent.set(find(a), find(c)) }
  wires.forEach(([a, c]) => unite(a, c))
  const netOf = new Map<string, number>()
  b.nets.forEach((n, i) => n.forEach(t => netOf.set(t, i)))
  // a wire is wrong if it joins terminals of two different nets (or a terminal that must stay free)
  const wrong = wires.filter(([a, c]) => netOf.get(a) === undefined || netOf.get(c) === undefined || netOf.get(a) !== netOf.get(c))
  const complete = b.nets.filter(n => n.every(t => find(t) === find(n[0])))
  const missing = b.nets.length - complete.length
  return { ok: missing === 0 && wrong.length === 0, missing, wrong, complete, total: b.nets.length }
}
