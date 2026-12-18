/* Electrical Machines Lab — machine models solved in the browser.
   • 3-phase squirrel-cage induction motor: exact per-phase equivalent circuit (IEEE), two-wattmeter method.
   • DC shunt motor: saturating magnetisation curve, armature/field rheostats, brake-drum load, 3-point starter transient.
   • 1-phase transformer: exact T-equivalent circuit with core saturation (OC, SC and direct load tests).
   Every meter reading the student records comes from these models, so the textbook calculations close. */

export type TestId = 'im-noload' | 'im-blocked' | 'im-load' | 'dc-load' | 'dc-speed' | 'tf-oc' | 'tf-sc' | 'tf-load'
export type Machine = 'im' | 'dc' | 'tf'
export const MACHINE_OF: Record<TestId, Machine> = { 'im-noload': 'im', 'im-blocked': 'im', 'im-load': 'im', 'dc-load': 'dc', 'dc-speed': 'dc', 'tf-oc': 'tf', 'tf-sc': 'tf', 'tf-load': 'tf' }
export const MACHINE_NAME: Record<Machine, string> = { im: 'Three Phase Induction Motor', dc: 'DC Shunt Motor', tf: 'Single Phase Transformer' }
export const TEST_NAME: Record<TestId, string> = {
  'im-noload': 'No Load Test', 'im-blocked': 'Blocked Rotor Test', 'im-load': 'Load Test',
  'dc-load': 'Brake Test', 'dc-speed': 'Speed Control', 'tf-oc': 'Open Circuit Test', 'tf-sc': 'Short Circuit Test', 'tf-load': 'Load Test',
}
/** experiment → the tests it uses */
export const EXP_TESTS: Record<string, TestId[]> = {
  'im-noload': ['im-noload'], 'im-blocked': ['im-blocked'], 'im-load': ['im-load'],
  'dc-load': ['dc-load'], 'dc-speed': ['dc-speed'], 'tf-ocsc': ['tf-oc', 'tf-sc'], 'tf-load': ['tf-load'],
}

/* ─────────── nameplates (the "hidden" equivalent-circuit values are what the tests should recover) ─────────── */
export const IM = { P: 5000, VL: 415, f: 50, poles: 4, conn: 'Star', R1: 1.3, X1: 2.6, R2: 1.15, X2: 2.6, Xm: 62, Rc: 1500, Pfw: 130, Irated: 9.4, nRated: 1435 }
export const DC = { P: 3700, V: 220, Ra: 0.55, Rfw: 220, Km: 1.885, a: 0.4, T0: 0.5, B: 0.0042, r: 0.15, Irated: 20, nRated: 1500, nMax: 2200, J: 0.09, La: 0.012, starterR: 10 }
export const TF = { S: 2000, V1: 230, V2: 115, f: 50, R1: 0.42, X1: 0.75, R2: 0.105, X2: 0.1875, Rc: 1600, Xm: 850, I1r: 2000 / 230, I2r: 2000 / 115 }

export const NAMEPLATE: Record<Machine, [string, string][]> = {
  im: [['Type', '3-Φ squirrel cage, star'], ['Rated output', '5 kW (6.7 hp)'], ['Voltage', '415 V, 50 Hz'], ['Current', '9.4 A'], ['Speed', '1435 rpm, 4-pole'], ['Stator R₁ (DC test)', '1.3 Ω / phase']],
  dc: [['Type', 'DC shunt motor'], ['Rated output', '3.7 kW (5 hp)'], ['Voltage', '220 V DC'], ['Current', '20 A'], ['Speed', '1500 rpm'], ['Armature R_a', '0.55 Ω'], ['Field winding R_f', '220 Ω'], ['Brake drum radius', '0.15 m']],
  tf: [['Type', '1-Φ core type, 2 kVA'], ['Voltage', '230 V / 115 V, 50 Hz'], ['HV current', '8.70 A'], ['LV current', '17.39 A'], ['Turns ratio', '2 : 1']],
}

/* ─────────── complex helpers ─────────── */
type C = [number, number]
const cx = (re: number, im = 0): C => [re, im]
const add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]]
const sub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]]
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
const div = (a: C, b: C): C => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] }
const par = (a: C, b: C): C => div(mul(a, b), add(a, b))
const mag = (a: C) => Math.hypot(a[0], a[1])
const conj = (a: C): C => [a[0], -a[1]]
const polar = (r: number, deg: number): C => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)]
const re = (a: C) => a[0]

/* ─────────── configuration ─────────── */
export interface MachCfg {
  test: TestId
  vSet: number      // autotransformer / supply setting: IM line V · DC supply V · TF applied V
  freq: 50 | 60     // IM only
  loadT: number     // N·m (IM dynamometer, DC brake)
  fieldR: number    // Ω, DC field rheostat
  armR: number      // Ω, DC armature rheostat
  loadKw: number    // kW, TF load bank (rated-voltage power)
  loadPf: 1 | 0.8   // TF load power factor
}
export const MAX: Record<Machine, { v: number; t: number }> = { im: { v: 440, t: 45 }, dc: { v: 230, t: 32 }, tf: { v: 250, t: 0 } }

export function startCfg(test: TestId): MachCfg {
  const base: MachCfg = { test, vSet: 0, freq: 50, loadT: 0, fieldR: 0, armR: 0, loadKw: 0, loadPf: 1 }
  if (test === 'im-load') return { ...base, vSet: 415 }
  if (test === 'im-noload') return { ...base, vSet: 0 }
  if (test === 'dc-load' || test === 'dc-speed') return { ...base, vSet: 220 }
  if (test === 'tf-load') return { ...base, vSet: 230 }
  return base // blocked rotor, OC and SC start with the autotransformer at zero
}

/* ─────────── meters ─────────── */
export interface Meter { k: string; label: string; sym: string; unit: string; dp: number; short?: string }
export const METERS: Record<TestId, Meter[]> = {
  'im-noload': [{ k: 'V', label: 'Line Voltage', sym: 'V₀', unit: 'V', dp: 0 }, { k: 'I', label: 'Line Current', sym: 'I₀', unit: 'A', dp: 2 }, { k: 'W1', label: 'Wattmeter W₁', sym: 'W₁', unit: 'W', dp: 0 }, { k: 'W2', label: 'Wattmeter W₂', sym: 'W₂', unit: 'W', dp: 0 }, { k: 'N', label: 'Speed', sym: 'N', unit: 'rpm', dp: 0 }],
  'im-blocked': [{ k: 'V', label: 'Line Voltage', sym: 'V_sc', unit: 'V', dp: 0 }, { k: 'I', label: 'Line Current', sym: 'I_sc', unit: 'A', dp: 2 }, { k: 'W1', label: 'Wattmeter W₁', sym: 'W₁', unit: 'W', dp: 0 }, { k: 'W2', label: 'Wattmeter W₂', sym: 'W₂', unit: 'W', dp: 0 }],
  'im-load': [{ k: 'V', label: 'Line Voltage', sym: 'V_L', unit: 'V', dp: 0 }, { k: 'I', label: 'Line Current', sym: 'I_L', unit: 'A', dp: 2 }, { k: 'W1', label: 'Wattmeter W₁', sym: 'W₁', unit: 'W', dp: 0 }, { k: 'W2', label: 'Wattmeter W₂', sym: 'W₂', unit: 'W', dp: 0 }, { k: 'N', label: 'Speed', sym: 'N', unit: 'rpm', dp: 0 }, { k: 'T', label: 'Torque (dynamometer)', sym: 'T', unit: 'N·m', dp: 1 }],
  'dc-load': [{ k: 'V', label: 'Supply Voltage', sym: 'V', unit: 'V', dp: 0 }, { k: 'IL', label: 'Line Current', sym: 'I_L', unit: 'A', dp: 2 }, { k: 'If', label: 'Field Current', sym: 'I_f', unit: 'A', dp: 3 }, { k: 'N', label: 'Speed', sym: 'N', unit: 'rpm', dp: 0 }, { k: 'S1', label: 'Spring balance S₁', sym: 'S₁', unit: 'kg', dp: 2 }, { k: 'S2', label: 'Spring balance S₂', sym: 'S₂', unit: 'kg', dp: 2 }],
  'dc-speed': [{ k: 'V', label: 'Supply Voltage', sym: 'V', unit: 'V', dp: 0 }, { k: 'Va', label: 'Armature Voltage', sym: 'V_a', unit: 'V', dp: 1 }, { k: 'Ia', label: 'Armature Current', sym: 'I_a', unit: 'A', dp: 2 }, { k: 'If', label: 'Field Current', sym: 'I_f', unit: 'A', dp: 3 }, { k: 'N', label: 'Speed', sym: 'N', unit: 'rpm', dp: 0 }],
  'tf-oc': [{ k: 'V', label: 'LV Voltage', sym: 'V₀', unit: 'V', dp: 1 }, { k: 'I', label: 'No-load Current', sym: 'I₀', unit: 'A', dp: 3 }, { k: 'W', label: 'Wattmeter (LPF)', sym: 'W₀', unit: 'W', dp: 1 }, { k: 'V2', label: 'HV Voltage (open)', sym: 'V_HV', unit: 'V', dp: 1 }],
  'tf-sc': [{ k: 'V', label: 'HV Voltage', sym: 'V_sc', unit: 'V', dp: 2 }, { k: 'I', label: 'HV Current', sym: 'I_sc', unit: 'A', dp: 2 }, { k: 'W', label: 'Wattmeter (UPF)', sym: 'W_sc', unit: 'W', dp: 1 }],
  'tf-load': [{ k: 'V1', label: 'Primary Voltage', sym: 'V₁', unit: 'V', dp: 1 }, { k: 'I1', label: 'Primary Current', sym: 'I₁', unit: 'A', dp: 2 }, { k: 'W1', label: 'Input Power', sym: 'W₁', unit: 'W', dp: 0 }, { k: 'V2', label: 'Secondary Voltage', sym: 'V₂', unit: 'V', dp: 1 }, { k: 'I2', label: 'Secondary Current', sym: 'I₂', unit: 'A', dp: 2 }, { k: 'W2', label: 'Output Power', sym: 'W₂', unit: 'W', dp: 0 }],
}
const roundTo = (v: number, dp: number) => Math.round(v * 10 ** dp) / 10 ** dp

/* ─────────── induction motor ─────────── */
interface ImState { s: number; I: C; Vph: number; Pin: number; W1: number; W2: number; pf: number; N: number; Tsh: number; Pout: number; eff: number; Pcu1: number; Pcu2: number; Pcore: number; Pfw: number; Tmax: number; sMax: number; stalled: boolean; Ist: number }
function imCircuit(VL: number, f: number, s: number) {
  const k = f / IM.f
  const Vph = VL / Math.sqrt(3)
  const Z1 = cx(IM.R1, IM.X1 * k), Zm = par(cx(IM.Rc), cx(0, IM.Xm * k)), Z2 = cx(IM.R2 / s, IM.X2 * k)
  const Zin = add(Z1, par(Zm, Z2))
  const I1 = div(cx(Vph), Zin)
  const E = sub(cx(Vph), mul(I1, Z1))
  const I2 = div(E, Z2)
  const Pgap = 3 * mag(I2) ** 2 * IM.R2 / s
  const Pcore = 3 * mag(E) ** 2 / IM.Rc
  return { Vph, I1, I2, Pgap, Pcore, Pcu1: 3 * mag(I1) ** 2 * IM.R1, Pcu2: s * Pgap }
}
function imShaft(VL: number, f: number, s: number) {
  const ns = (120 * f) / IM.poles, ws = (2 * Math.PI * ns) / 60
  const c = imCircuit(VL, f, s)
  const n = ns * (1 - s)
  const Pfw = IM.Pfw * (n / ns) ** 2 * (f / IM.f) ** 2
  const Pmech = c.Pgap * (1 - s)
  const wm = ws * (1 - s)
  return { ...c, n, Pfw, Pmech, T: wm > 1e-6 ? (Pmech - Pfw) / wm : 0, Tem: c.Pgap / ws }
}
function imSolve(VL: number, f: number, TL: number, locked: boolean): ImState {
  const ns = (120 * f) / IM.poles
  const pack = (s: number, stalled: boolean): ImState => {
    const c = imShaft(VL, f, s)
    const Va = polar(c.Vph, 0), Vb = polar(c.Vph, -120), Vc = polar(c.Vph, 120)
    const Ia = c.I1, Ib = mul(c.I1, polar(1, -120))
    const W1 = re(mul(sub(Va, Vc), conj(Ia))), W2 = re(mul(sub(Vb, Vc), conj(Ib)))
    const Pin = W1 + W2, Il = mag(c.I1)
    const Pout = s >= 1 ? 0 : Math.max(0, c.Pmech - c.Pfw)
    return { s, I: c.I1, Vph: c.Vph, Pin, W1, W2, pf: Il > 1e-9 ? Pin / (3 * c.Vph * Il) : 0, N: ns * (1 - s), Tsh: s >= 1 ? 0 : c.T, Pout, eff: Pin > 1 ? Pout / Pin : 0, Pcu1: c.Pcu1, Pcu2: c.Pcu2, Pcore: c.Pcore, Pfw: s >= 1 ? 0 : c.Pfw, Tmax: 0, sMax: 0, stalled, Ist: mag(imCircuit(VL, f, 1).I1) }
  }
  // breakdown torque (scan, then refine)
  let sMax = 0.2, Tmax = -Infinity
  for (let s = 0.005; s <= 1; s += 0.005) { const T = imShaft(VL, f, s).T; if (T > Tmax) { Tmax = T; sMax = s } }
  if (locked || VL < 1) { const st = pack(1, false); return { ...st, N: 0, Tmax, sMax } }
  if (TL > Tmax) { const st = pack(1, true); return { ...st, Tmax, sMax } }
  let lo = 1e-7, hi = sMax
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (imShaft(VL, f, m).T < TL) lo = m; else hi = m }
  return { ...pack((lo + hi) / 2, false), Tmax, sMax }
}
/** torque–speed curve for the views */
export function imCurve(VL: number, f: number) {
  const ns = (120 * f) / IM.poles, pts: { n: number; T: number }[] = []
  for (let i = 0; i <= 60; i++) { const s = Math.max(1e-4, 1 - i / 60); pts.push({ n: ns * (1 - s), T: imShaft(VL, f, s).Tem }) }
  return pts
}

/* ─────────── DC shunt motor ─────────── */
export const kphi = (If: number) => (DC.Km * If) / (If + DC.a)
function dcSolve(V: number, TL: number, fieldR: number, armR: number) {
  const If = V / (DC.Rfw + fieldR)
  const K = kphi(If)
  const R = DC.Ra + armR
  const w = Math.max(0, (K * V / R - TL - DC.T0) / (K * K / R + DC.B))
  const Ia = (V - K * w) / R
  const N = (w * 60) / (2 * Math.PI)
  const Pin = V * (Ia + If), Pout = TL * w
  return { If, K, Ia, IL: Ia + If, N, w, Va: V - Ia * armR, Eb: K * w, Pin, Pout, eff: Pin > 1 ? Pout / Pin : 0, Pcu: Ia * Ia * R + V * If, Prot: (DC.T0 + DC.B * w) * w }
}
/** 3-point starter run-up: armature current and speed for the first seconds (5 studs cut out every 0.45 s) */
export function dcStartTransient(V: number, TL: number, fieldR: number, armR: number) {
  const If = V / (DC.Rfw + fieldR), K = kphi(If)
  const dt = 0.002, out: { t: number; Ia: number; N: number }[] = []
  let ia = 0, w = 0
  for (let i = 0; i <= 1500; i++) {
    const t = i * dt
    const stud = Math.min(5, Math.floor(t / 0.45))
    const Rs = DC.starterR * (1 - stud / 5)
    const R = DC.Ra + armR + Rs
    const dia = (V - K * w - ia * R) / DC.La
    ia += dia * dt
    const Tl = w > 0.5 ? TL : Math.min(TL, K * ia) // static load: holds until torque exceeds it
    const dw = (K * ia - Tl - (w > 0 ? DC.T0 + DC.B * w : 0)) / DC.J
    w = Math.max(0, w + dw * dt)
    if (i % 10 === 0) out.push({ t, Ia: ia, N: (w * 60) / (2 * Math.PI) })
  }
  return out
}

/* ─────────── transformer ─────────── */
const tfSat = (vRatio: number) => 1 + 0.22 * Math.max(0, vRatio) ** 8 // magnetising current rises sharply above rated flux
function tfSolve(test: TestId, V: number, loadKw: number, loadPf: 1 | 0.8) {
  const a = TF.V1 / TF.V2
  if (test === 'tf-oc') {
    // applied on LV; HV open. Shunt branch referred to LV.
    const vr = V / TF.V2
    const Rc = TF.Rc / (a * a), Xm = TF.Xm / (a * a) / tfSat(vr)
    const Z = add(cx(TF.R2, TF.X2), par(cx(Rc), cx(0, Xm)))
    const I = div(cx(V), Z)
    const P = re(mul(cx(V), conj(I)))
    const E = sub(cx(V), mul(I, cx(TF.R2, TF.X2)))
    return { V, I: mag(I), W: P, V2: mag(E) * a, pf: mag(I) > 0 ? P / (V * mag(I)) : 0, sat: tfSat(vr) }
  }
  if (test === 'tf-sc') {
    // applied on HV; LV shorted. Exact circuit (shunt branch is negligible but kept).
    const Zm = par(cx(TF.Rc), cx(0, TF.Xm))
    const Z = add(cx(TF.R1, TF.X1), par(Zm, cx(TF.R2 * a * a, TF.X2 * a * a)))
    const I = div(cx(V), Z)
    const P = re(mul(cx(V), conj(I)))
    return { V, I: mag(I), W: P, pf: mag(I) > 0 ? P / (V * mag(I)) : 0 }
  }
  // load test: V on HV, load bank on LV specified as kW at rated LV voltage
  const vr = V / TF.V1
  const Zm = par(cx(TF.Rc), cx(0, TF.Xm / tfSat(vr)))
  let ZL: C | null = null
  if (loadKw > 1e-6) {
    const S = (loadKw * 1000) / loadPf, Zmag = (TF.V2 * TF.V2) / S
    const ZlLv = polar(Zmag, (Math.acos(loadPf) * 180) / Math.PI)
    ZL = mul(ZlLv, cx(a * a))
  }
  const Z2 = cx(TF.R2 * a * a, TF.X2 * a * a)
  const branch2 = ZL ? add(Z2, ZL) : null
  const Zin = add(cx(TF.R1, TF.X1), branch2 ? par(Zm, branch2) : Zm)
  const I1 = div(cx(V), Zin)
  const E = sub(cx(V), mul(I1, cx(TF.R1, TF.X1)))
  const I2r = branch2 ? div(E, branch2) : cx(0)
  const V2r = ZL ? mul(I2r, ZL) : E
  const V2 = mag(V2r) / a, I2 = mag(I2r) * a
  const W1 = re(mul(cx(V), conj(I1))), W2 = ZL ? re(mul(V2r, conj(I2r))) : 0
  return { V1: V, I1: mag(I1), W1, V2, I2, W2, pf1: mag(I1) > 0 ? W1 / (V * mag(I1)) : 0, eff: W1 > 1 ? W2 / W1 : 0 }
}

/* ─────────── one solve for the whole bench ─────────── */
export interface Bench {
  vals: Record<string, number>          // exact meter values (before meter rounding)
  derived: Record<string, number>       // pf, Pin, Pout, η, slip …
  speed: number                         // rpm, for animation
  errors: string[]                      // trips — supply must be switched off
  warnings: string[]
  phaseDeg: number                      // current lag for waveforms
}
export function solveBench(c: MachCfg): Bench {
  const errors: string[] = [], warnings: string[] = []
  const m = MACHINE_OF[c.test]
  if (m === 'im') {
    const locked = c.test === 'im-blocked'
    const TL = c.test === 'im-load' ? c.loadT : 0
    const st = imSolve(c.vSet, c.freq, TL, locked)
    const I = mag(st.I)
    if (st.stalled) errors.push(`Motor stalled: the load ${c.loadT} N·m is above the breakdown torque (${st.Tmax.toFixed(1)} N·m at this voltage). The overload relay tripped.`)
    if (locked && I > 1.5 * IM.Irated) errors.push(`Blocked-rotor current ${I.toFixed(1)} A is above 150 % of rated (${IM.Irated} A). The fuse blew — keep I_sc near rated current.`)
    if (!locked && I > 1.25 * IM.Irated && !st.stalled) warnings.push(`Line current ${I.toFixed(1)} A is above 125 % of rated — the motor will overheat if run like this.`)
    if (c.vSet > IM.VL * 1.05) warnings.push(`Supply ${c.vSet} V is above the rated ${IM.VL} V.`)
    if (c.freq !== 50) warnings.push(`At ${c.freq} Hz the synchronous speed is ${(120 * c.freq) / IM.poles} rpm.`)
    if (!locked && c.vSet > 0 && c.vSet < 0.3 * IM.VL && TL === 0) warnings.push('At very low voltage the magnetising current is small and the readings change quickly — record from about 40 % of rated voltage.')
    const N = st.stalled || locked ? 0 : st.N
    const ns = (120 * c.freq) / IM.poles
    return {
      vals: { V: c.vSet, I, W1: st.W1, W2: st.W2, N, T: TL },
      derived: { Pin: st.Pin, pf: st.pf, Pout: st.Pout, eff: st.eff, slip: locked ? 1 : st.s, Pcu1: st.Pcu1, Pcu2: st.Pcu2, Pcore: st.Pcore, Pfw: st.Pfw, Tmax: st.Tmax, nMax: ns * (1 - st.sMax), ns },
      speed: N, errors, warnings, phaseDeg: (Math.acos(Math.min(1, Math.max(-1, st.pf))) * 180) / Math.PI,
    }
  }
  if (m === 'dc') {
    const st = dcSolve(c.vSet, c.loadT, c.fieldR, c.armR)
    if (st.N > DC.nMax) errors.push(`Overspeed: ${st.N.toFixed(0)} rpm is above the safe ${DC.nMax} rpm. The overspeed trip opened the supply — reduce the field rheostat (more field current).`)
    if (st.IL > 1.5 * DC.Irated) errors.push(`Line current ${st.IL.toFixed(1)} A is above 150 % of rated. The circuit breaker tripped — reduce the load.`)
    else if (st.IL > 1.1 * DC.Irated) warnings.push(`Line current ${st.IL.toFixed(1)} A is above the rated ${DC.Irated} A.`)
    if (c.vSet > 230) warnings.push('Supply is above the rated 220 V.')
    const dS = c.loadT / (9.81 * DC.r)
    const S2 = c.loadT > 0 ? 0.4 + 0.18 * dS : 0
    return {
      vals: { V: c.vSet, IL: st.IL, If: st.If, Ia: st.Ia, Va: st.Va, N: st.N, S1: S2 + dS, S2, T: c.loadT },
      derived: { Pin: st.Pin, Pout: st.Pout, eff: st.eff, Eb: st.Eb, K: st.K, Pcu: st.Pcu, Prot: st.Prot },
      speed: st.N, errors, warnings, phaseDeg: 0,
    }
  }
  const st = tfSolve(c.test, c.vSet, c.loadKw, c.loadPf)
  if (c.test === 'tf-oc') {
    const s = st as ReturnType<typeof tfSolve> & { V: number; I: number; W: number; V2: number; pf: number; sat: number }
    if (c.vSet > TF.V2 * 1.1) warnings.push(`${c.vSet} V is more than 10 % above the LV rating: the core saturates and the no-load current rises sharply.`)
    return { vals: { V: s.V, I: s.I, W: s.W, V2: s.V2 }, derived: { pf: s.pf, sat: s.sat }, speed: 0, errors, warnings, phaseDeg: (Math.acos(Math.min(1, s.pf || 0)) * 180) / Math.PI }
  }
  if (c.test === 'tf-sc') {
    const s = st as { V: number; I: number; W: number; pf: number }
    if (s.I > 1.2 * TF.I1r) errors.push(`Short-circuit current ${s.I.toFixed(2)} A is above 120 % of rated (${TF.I1r.toFixed(2)} A). The fuse blew — with the LV shorted only a few volts are needed.`)
    else if (s.I > 1.02 * TF.I1r) warnings.push('Current is above the rated HV current — bring it back to 8.70 A.')
    return { vals: { V: s.V, I: s.I, W: s.W }, derived: { pf: s.pf }, speed: 0, errors, warnings, phaseDeg: (Math.acos(Math.min(1, s.pf || 0)) * 180) / Math.PI }
  }
  const s = st as { V1: number; I1: number; W1: number; V2: number; I2: number; W2: number; pf1: number; eff: number }
  if (s.I2 > 1.2 * TF.I2r) errors.push(`Secondary current ${s.I2.toFixed(1)} A is above 120 % of rated. The MCB tripped — reduce the load.`)
  else if (s.I2 > 1.02 * TF.I2r) warnings.push('The transformer is overloaded (above 2 kVA).')
  return { vals: { V1: s.V1, I1: s.I1, W1: s.W1, V2: s.V2, I2: s.I2, W2: s.W2 }, derived: { pf: s.pf1, eff: s.eff }, speed: 0, errors, warnings, phaseDeg: (Math.acos(Math.min(1, s.pf1 || 0)) * 180) / Math.PI }
}

/** start-up interlocks, checked when the student switches the supply ON */
export function startProblems(c: MachCfg): { block: string[]; warn: string[] } {
  const block: string[] = [], warn: string[] = []
  if ((c.test === 'im-blocked' || c.test === 'tf-sc') && c.vSet > 0) block.push('Set the autotransformer to zero before switching on. With the rotor blocked / secondary shorted, even a small voltage drives a large current.')
  if (c.test === 'tf-oc' && c.vSet > 0) warn.push('Good practice: start the open-circuit test with the autotransformer at zero and raise the voltage slowly.')
  if (c.test === 'im-noload' && c.vSet > 0) warn.push('Good practice: start with the autotransformer at zero and raise the voltage slowly — the starting current is 5–7 times rated.')
  if (c.test === 'im-load' && c.loadT > 0) warn.push('Start the induction motor at no load (dynamometer at zero) and then apply the load.')
  if ((c.test === 'dc-load' || c.test === 'dc-speed') && c.fieldR > 0) warn.push('Keep the field rheostat at minimum while starting: maximum field gives high starting torque and a safe speed.')
  if (c.test === 'dc-load' && c.loadT > 0) warn.push('Start the DC motor with the brake belt loose (no load). A shunt motor must never be started at heavy load.')
  return { block, warn }
}

/* ─────────── recorded readings ─────────── */
export interface Reading { n: number; test: TestId; v: Record<string, number>; cfg: Pick<MachCfg, 'fieldR' | 'armR' | 'freq' | 'loadPf' | 'loadKw'> }
export function takeReading(n: number, c: MachCfg, b: Bench): Reading {
  const v: Record<string, number> = {}
  METERS[c.test].forEach(m => { v[m.k] = roundTo(b.vals[m.k] ?? 0, m.dp) })
  if (c.test === 'dc-speed') v.armR = c.armR
  return { n, test: c.test, v, cfg: { fieldR: c.fieldR, armR: c.armR, freq: c.freq, loadPf: c.loadPf, loadKw: c.loadKw } }
}
/** quantities calculated from one row, shown in the observation table */
export interface DerivedCol { k: string; label: string; unit: string; dp: number; calc: (r: Reading) => number }
const ns = (r: Reading) => (120 * (r.cfg.freq || 50)) / IM.poles
export const DERIVED: Record<TestId, DerivedCol[]> = {
  'im-noload': [
    { k: 'P0', label: 'W₀ = W₁ + W₂', unit: 'W', dp: 0, calc: r => r.v.W1 + r.v.W2 },
    { k: 'pf', label: 'cos φ₀', unit: '', dp: 3, calc: r => (r.v.W1 + r.v.W2) / (Math.sqrt(3) * r.v.V * r.v.I) },
    { k: 'Pc', label: 'W₀ − 3I₀²R₁', unit: 'W', dp: 0, calc: r => r.v.W1 + r.v.W2 - 3 * r.v.I ** 2 * IM.R1 },
  ],
  'im-blocked': [
    { k: 'Psc', label: 'W_sc = W₁ + W₂', unit: 'W', dp: 0, calc: r => r.v.W1 + r.v.W2 },
    { k: 'pf', label: 'cos φ_sc', unit: '', dp: 3, calc: r => (r.v.W1 + r.v.W2) / (Math.sqrt(3) * r.v.V * r.v.I) },
    { k: 'Z', label: 'Z_eq / ph', unit: 'Ω', dp: 3, calc: r => r.v.V / Math.sqrt(3) / r.v.I },
  ],
  'im-load': [
    { k: 'Pin', label: 'Input W₁ + W₂', unit: 'W', dp: 0, calc: r => r.v.W1 + r.v.W2 },
    { k: 'Pout', label: 'Output 2πNT/60', unit: 'W', dp: 0, calc: r => (2 * Math.PI * r.v.N * r.v.T) / 60 },
    { k: 'eff', label: 'η', unit: '%', dp: 1, calc: r => (r.v.W1 + r.v.W2 > 0 ? ((2 * Math.PI * r.v.N * r.v.T) / 60 / (r.v.W1 + r.v.W2)) * 100 : 0) },
    { k: 'pf', label: 'cos φ', unit: '', dp: 3, calc: r => (r.v.W1 + r.v.W2) / (Math.sqrt(3) * r.v.V * r.v.I) },
    { k: 'slip', label: 'Slip s', unit: '%', dp: 2, calc: r => ((ns(r) - r.v.N) / ns(r)) * 100 },
  ],
  'dc-load': [
    { k: 'T', label: 'T = (S₁−S₂)·9.81·r', unit: 'N·m', dp: 2, calc: r => (r.v.S1 - r.v.S2) * 9.81 * DC.r },
    { k: 'Pin', label: 'Input V·I_L', unit: 'W', dp: 0, calc: r => r.v.V * r.v.IL },
    { k: 'Pout', label: 'Output 2πNT/60', unit: 'W', dp: 0, calc: r => (2 * Math.PI * r.v.N * (r.v.S1 - r.v.S2) * 9.81 * DC.r) / 60 },
    { k: 'eff', label: 'η', unit: '%', dp: 1, calc: r => (r.v.V * r.v.IL > 0 ? ((2 * Math.PI * r.v.N * (r.v.S1 - r.v.S2) * 9.81 * DC.r) / 60 / (r.v.V * r.v.IL)) * 100 : 0) },
  ],
  'dc-speed': [
    { k: 'Eb', label: 'E_b = V_a − I_a R_a', unit: 'V', dp: 1, calc: r => r.v.Va - r.v.Ia * DC.Ra },
    { k: 'K', label: 'Kφ = E_b / ω', unit: 'V·s', dp: 3, calc: r => (r.v.N > 0 ? (r.v.Va - r.v.Ia * DC.Ra) / ((2 * Math.PI * r.v.N) / 60) : 0) },
    { k: 'mode', label: 'Method', unit: '', dp: 0, calc: r => (r.cfg.armR > 0 ? 1 : 0) },
  ],
  'tf-oc': [
    { k: 'pf', label: 'cos φ₀', unit: '', dp: 3, calc: r => r.v.W / (r.v.V * r.v.I) },
    { k: 'ratio', label: 'V_HV / V_LV', unit: '', dp: 3, calc: r => (r.v.V > 0 ? r.v.V2 / r.v.V : 0) },
  ],
  'tf-sc': [
    { k: 'pf', label: 'cos φ_sc', unit: '', dp: 3, calc: r => r.v.W / (r.v.V * r.v.I) },
    { k: 'Z', label: 'Z_eq (HV)', unit: 'Ω', dp: 3, calc: r => r.v.V / r.v.I },
  ],
  'tf-load': [
    { k: 'eff', label: 'η = W₂/W₁', unit: '%', dp: 1, calc: r => (r.v.W1 > 0 ? (r.v.W2 / r.v.W1) * 100 : 0) },
  ],
}

/* ─────────── calculations the student works out (checked against their own readings) ─────────── */
export interface Answer { k: string; label: string; unit: string; value: number; tol: number; steps: string[] }
export interface CalcSet { title: string; basis: string; answers: Answer[] }
const fx = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '—')
const nearest = (rows: Reading[], key: string, target: number) => rows.reduce<Reading | null>((b, r) => (!b || Math.abs(r.v[key] - target) < Math.abs(b.v[key] - target) ? r : b), null)
const linFit = (pts: [number, number][]) => {
  const n = pts.length; if (n < 2) return null
  const sx = pts.reduce((s, p) => s + p[0], 0), sy = pts.reduce((s, p) => s + p[1], 0)
  const sxx = pts.reduce((s, p) => s + p[0] * p[0], 0), sxy = pts.reduce((s, p) => s + p[0] * p[1], 0)
  const d = n * sxx - sx * sx; if (Math.abs(d) < 1e-9) return null
  const m = (n * sxy - sx * sy) / d
  return { m, c: (sy - m * sx) / n }
}
export function calcSets(expId: string, rows: Reading[], pick: Record<string, number>): CalcSet[] {
  const of = (t: TestId) => rows.filter(r => r.test === t)
  const chosen = (t: TestId, fallback: Reading | null) => of(t).find(r => r.n === pick[t]) || fallback
  if (expId === 'im-noload') {
    const rs = of('im-noload'), r = chosen('im-noload', nearest(rs, 'V', IM.VL))
    if (!r) return []
    const V = r.v.V, I = r.v.I, P = r.v.W1 + r.v.W2, Vph = V / Math.sqrt(3)
    const pf = P / (Math.sqrt(3) * V * I), sn = Math.sqrt(Math.max(0, 1 - pf * pf))
    const sets: CalcSet[] = [{
      title: 'No-load (shunt-branch) parameters', basis: `Reading #${r.n}: V₀ = ${V} V, I₀ = ${I} A, W₁ = ${r.v.W1} W, W₂ = ${r.v.W2} W`,
      answers: [
        { k: 'pf', label: 'No-load power factor cos φ₀', unit: '', value: pf, tol: 0.02, steps: [`W₀ = W₁ + W₂ = ${r.v.W1} + (${r.v.W2}) = ${fx(P, 0)} W`, `cos φ₀ = W₀ / (√3 V₀ I₀) = ${fx(P, 0)} / (1.732 × ${V} × ${I}) = ${fx(pf, 4)}`] },
        { k: 'R0', label: 'No-load resistance R₀ per phase', unit: 'Ω', value: Vph / (I * pf), tol: 0.03, steps: [`V_ph = V₀/√3 = ${fx(Vph)} V`, `I_w = I₀ cos φ₀ = ${fx(I * pf, 4)} A`, `R₀ = V_ph / I_w = ${fx(Vph / (I * pf), 1)} Ω`] },
        { k: 'X0', label: 'No-load reactance X₀ per phase', unit: 'Ω', value: Vph / (I * sn), tol: 0.03, steps: [`sin φ₀ = √(1 − cos²φ₀) = ${fx(sn, 4)}`, `I_μ = I₀ sin φ₀ = ${fx(I * sn, 4)} A`, `X₀ = V_ph / I_μ = ${fx(Vph / (I * sn), 2)} Ω`] },
      ],
    }]
    const pts = rs.filter(x => x.v.V > 0).map(x => [(x.v.V / 100) ** 2, x.v.W1 + x.v.W2 - 3 * x.v.I ** 2 * IM.R1] as [number, number])
    const fit = pts.length >= 3 ? linFit(pts) : null
    if (fit) sets.push({
      title: 'Separation of losses (graph of W₀ − 3I₀²R₁ against V²)', basis: `${pts.length} readings · straight-line fit`,
      answers: [{ k: 'Pfw', label: 'Friction & windage loss (intercept at V = 0)', unit: 'W', value: fit.c, tol: 0.12, steps: [`Plot (W₀ − 3I₀²R₁) against V₀² and extend the line to V₀ = 0.`, `Best-fit line: y = ${fx(fit.m, 2)}·(V/100)² + ${fx(fit.c, 1)}`, `Intercept = friction & windage loss ≈ ${fx(fit.c, 0)} W; the rest is core loss.`] }],
    })
    return sets
  }
  if (expId === 'im-blocked') {
    const r = chosen('im-blocked', nearest(of('im-blocked'), 'I', IM.Irated)); if (!r) return []
    const V = r.v.V, I = r.v.I, P = r.v.W1 + r.v.W2, Vph = V / Math.sqrt(3)
    const Z = Vph / I, R = P / (3 * I * I), X = Math.sqrt(Math.max(0, Z * Z - R * R))
    return [{
      title: 'Series (equivalent) parameters referred to the stator', basis: `Reading #${r.n}: V_sc = ${V} V, I_sc = ${I} A, W_sc = ${fx(P, 0)} W · R₁ = ${IM.R1} Ω (DC test)`,
      answers: [
        { k: 'Z', label: 'Z_eq per phase', unit: 'Ω', value: Z, tol: 0.02, steps: [`Z_eq = (V_sc/√3) / I_sc = ${fx(Vph)} / ${I} = ${fx(Z, 3)} Ω`] },
        { k: 'R', label: 'R_eq per phase', unit: 'Ω', value: R, tol: 0.02, steps: [`R_eq = W_sc / (3 I_sc²) = ${fx(P, 0)} / (3 × ${I}²) = ${fx(R, 3)} Ω`] },
        { k: 'X', label: 'X_eq per phase', unit: 'Ω', value: X, tol: 0.03, steps: [`X_eq = √(Z_eq² − R_eq²) = √(${fx(Z, 3)}² − ${fx(R, 3)}²) = ${fx(X, 3)} Ω`, `X₁ = X₂' ≈ X_eq / 2 = ${fx(X / 2, 3)} Ω`] },
        { k: 'R2', label: "Rotor resistance R₂' (referred)", unit: 'Ω', value: R - IM.R1, tol: 0.05, steps: [`R₂' = R_eq − R₁ = ${fx(R, 3)} − ${IM.R1} = ${fx(R - IM.R1, 3)} Ω`] },
      ],
    }]
  }
  if (expId === 'im-load') {
    const rs = of('im-load').filter(x => x.v.T > 0)
    const r = chosen('im-load', rs.reduce<Reading | null>((b, x) => (!b || Math.abs(x.v.T - 33) < Math.abs(b.v.T - 33) ? x : b), null)); if (!r) return []
    const Pin = r.v.W1 + r.v.W2, Pout = (2 * Math.PI * r.v.N * r.v.T) / 60, n0 = ns(r)
    return [{
      title: 'Performance at one load point', basis: `Reading #${r.n}: V = ${r.v.V} V, I = ${r.v.I} A, W₁ = ${r.v.W1} W, W₂ = ${r.v.W2} W, N = ${r.v.N} rpm, T = ${r.v.T} N·m`,
      answers: [
        { k: 'Pout', label: 'Output power', unit: 'W', value: Pout, tol: 0.02, steps: [`P_out = 2πNT / 60 = 2π × ${r.v.N} × ${r.v.T} / 60 = ${fx(Pout, 0)} W`] },
        { k: 'eff', label: 'Efficiency η', unit: '%', value: (Pout / Pin) * 100, tol: 0.02, steps: [`P_in = W₁ + W₂ = ${fx(Pin, 0)} W`, `η = P_out / P_in × 100 = ${fx((Pout / Pin) * 100, 2)} %`] },
        { k: 'pf', label: 'Power factor cos φ', unit: '', value: Pin / (Math.sqrt(3) * r.v.V * r.v.I), tol: 0.02, steps: [`cos φ = P_in / (√3 V_L I_L) = ${fx(Pin, 0)} / (1.732 × ${r.v.V} × ${r.v.I}) = ${fx(Pin / (Math.sqrt(3) * r.v.V * r.v.I), 4)}`, `Check: tan φ = √3 (W₂ − W₁)/(W₂ + W₁) gives the same angle.`] },
        { k: 'slip', label: 'Slip', unit: '%', value: ((n0 - r.v.N) / n0) * 100, tol: 0.03, steps: [`N_s = 120 f / P = 120 × ${r.cfg.freq || 50} / ${IM.poles} = ${n0} rpm`, `s = (N_s − N) / N_s × 100 = (${n0} − ${r.v.N}) / ${n0} × 100 = ${fx(((n0 - r.v.N) / n0) * 100, 2)} %`] },
      ],
    }]
  }
  if (expId === 'dc-load') {
    const rs = of('dc-load').filter(x => x.v.S1 > 0)
    const r = chosen('dc-load', rs.reduce<Reading | null>((b, x) => (!b || Math.abs(x.v.IL - DC.Irated) < Math.abs(b.v.IL - DC.Irated) ? x : b), null)); if (!r) return []
    const T = (r.v.S1 - r.v.S2) * 9.81 * DC.r, Pout = (2 * Math.PI * r.v.N * T) / 60, Pin = r.v.V * r.v.IL
    return [{
      title: 'Brake-test calculations', basis: `Reading #${r.n}: V = ${r.v.V} V, I_L = ${r.v.IL} A, N = ${r.v.N} rpm, S₁ = ${r.v.S1} kg, S₂ = ${r.v.S2} kg · drum radius r = ${DC.r} m`,
      answers: [
        { k: 'T', label: 'Shaft torque T', unit: 'N·m', value: T, tol: 0.02, steps: [`T = (S₁ − S₂) × 9.81 × r = (${r.v.S1} − ${r.v.S2}) × 9.81 × ${DC.r} = ${fx(T, 3)} N·m`] },
        { k: 'Pout', label: 'Output power', unit: 'W', value: Pout, tol: 0.02, steps: [`P_out = 2πNT / 60 = 2π × ${r.v.N} × ${fx(T, 3)} / 60 = ${fx(Pout, 0)} W`] },
        { k: 'Pin', label: 'Input power', unit: 'W', value: Pin, tol: 0.01, steps: [`P_in = V × I_L = ${r.v.V} × ${r.v.IL} = ${fx(Pin, 0)} W`] },
        { k: 'eff', label: 'Efficiency η', unit: '%', value: (Pout / Pin) * 100, tol: 0.02, steps: [`η = P_out / P_in × 100 = ${fx((Pout / Pin) * 100, 2)} %`] },
      ],
    }]
  }
  if (expId === 'dc-speed') {
    const rs = of('dc-speed'); if (!rs.length) return []
    const r = chosen('dc-speed', rs[rs.length - 1])!
    const Eb = r.v.Va - r.v.Ia * DC.Ra, w = (2 * Math.PI * r.v.N) / 60
    return [{
      title: 'Back EMF and flux at one setting', basis: `Reading #${r.n}: V_a = ${r.v.Va} V, I_a = ${r.v.Ia} A, I_f = ${r.v.If} A, N = ${r.v.N} rpm · R_a = ${DC.Ra} Ω`,
      answers: [
        { k: 'Eb', label: 'Back EMF E_b', unit: 'V', value: Eb, tol: 0.01, steps: [`E_b = V_a − I_a R_a = ${r.v.Va} − ${r.v.Ia} × ${DC.Ra} = ${fx(Eb, 2)} V`] },
        { k: 'K', label: 'Flux constant Kφ = E_b / ω', unit: 'V·s/rad', value: Eb / w, tol: 0.02, steps: [`ω = 2πN / 60 = ${fx(w, 2)} rad/s`, `Kφ = E_b / ω = ${fx(Eb, 2)} / ${fx(w, 2)} = ${fx(Eb / w, 4)} V·s/rad`, `Since N ∝ E_b / φ, a weaker field (smaller Kφ) gives a higher speed.`] },
      ],
    }]
  }
  if (expId === 'tf-ocsc') {
    const sets: CalcSet[] = []
    const o = chosen('tf-oc', nearest(of('tf-oc'), 'V', TF.V2))
    const s = chosen('tf-sc', nearest(of('tf-sc'), 'I', TF.I1r))
    let Pi = 0, Req = 0, Xeq = 0, ok = 0
    if (o) {
      const pf = o.v.W / (o.v.V * o.v.I), sn = Math.sqrt(Math.max(0, 1 - pf * pf)); Pi = o.v.W; ok++
      sets.push({ title: 'Open-circuit test (shunt branch, referred to LV)', basis: `Reading #${o.n}: V₀ = ${o.v.V} V, I₀ = ${o.v.I} A, W₀ = ${o.v.W} W, V_HV = ${o.v.V2} V`, answers: [
        { k: 'oc-pf', label: 'cos φ₀', unit: '', value: pf, tol: 0.02, steps: [`cos φ₀ = W₀ / (V₀ I₀) = ${o.v.W} / (${o.v.V} × ${o.v.I}) = ${fx(pf, 4)}`] },
        { k: 'Rc', label: 'Core-loss resistance R₀ (LV)', unit: 'Ω', value: o.v.V / (o.v.I * pf), tol: 0.03, steps: [`I_w = I₀ cos φ₀ = ${fx(o.v.I * pf, 4)} A`, `R₀ = V₀ / I_w = ${fx(o.v.V / (o.v.I * pf), 1)} Ω`, `Referred to HV: × a² = × 4 → ${fx((4 * o.v.V) / (o.v.I * pf), 0)} Ω`] },
        { k: 'Xm', label: 'Magnetising reactance X₀ (LV)', unit: 'Ω', value: o.v.V / (o.v.I * sn), tol: 0.03, steps: [`I_μ = I₀ sin φ₀ = ${fx(o.v.I * sn, 4)} A`, `X₀ = V₀ / I_μ = ${fx(o.v.V / (o.v.I * sn), 1)} Ω`] },
        { k: 'a', label: 'Turns ratio V_HV / V_LV', unit: '', value: o.v.V2 / o.v.V, tol: 0.01, steps: [`a = ${o.v.V2} / ${o.v.V} = ${fx(o.v.V2 / o.v.V, 3)}`] },
      ] })
    }
    if (s) {
      Req = s.v.W / (s.v.I * s.v.I); const Z = s.v.V / s.v.I; Xeq = Math.sqrt(Math.max(0, Z * Z - Req * Req)); ok++
      sets.push({ title: 'Short-circuit test (series branch, referred to HV)', basis: `Reading #${s.n}: V_sc = ${s.v.V} V, I_sc = ${s.v.I} A, W_sc = ${s.v.W} W`, answers: [
        { k: 'Zeq', label: 'Z_eq (HV)', unit: 'Ω', value: Z, tol: 0.02, steps: [`Z_eq = V_sc / I_sc = ${s.v.V} / ${s.v.I} = ${fx(Z, 4)} Ω`] },
        { k: 'Req', label: 'R_eq (HV)', unit: 'Ω', value: Req, tol: 0.02, steps: [`R_eq = W_sc / I_sc² = ${s.v.W} / ${s.v.I}² = ${fx(Req, 4)} Ω`] },
        { k: 'Xeq', label: 'X_eq (HV)', unit: 'Ω', value: Xeq, tol: 0.03, steps: [`X_eq = √(Z_eq² − R_eq²) = ${fx(Xeq, 4)} Ω`] },
      ] })
    }
    if (ok === 2 && s && o) {
      const Pcu = s.v.W * (TF.I1r / s.v.I) ** 2
      const eff = (TF.S / (TF.S + Pi + Pcu)) * 100
      const reg = ((TF.I1r * Req * 0.8 + TF.I1r * Xeq * 0.6) / TF.V1) * 100
      sets.push({ title: 'Predetermined performance at full load', basis: `Iron loss W_i = ${Pi} W (OC at rated V) · full-load copper loss from the SC reading`, answers: [
        { k: 'eff', label: 'Efficiency at full load, unity pf', unit: '%', value: eff, tol: 0.005, steps: [`Full-load Cu loss = W_sc × (I_rated / I_sc)² = ${s.v.W} × (${fx(TF.I1r, 3)} / ${s.v.I})² = ${fx(Pcu, 1)} W`, `η = S cos φ / (S cos φ + W_i + W_cu) = 2000 / (2000 + ${Pi} + ${fx(Pcu, 1)}) × 100 = ${fx(eff, 2)} %`] },
        { k: 'reg', label: 'Regulation at full load, 0.8 pf lagging', unit: '%', value: reg, tol: 0.04, steps: [`% R = I (R_eq cos φ + X_eq sin φ) / V₁ × 100`, `= ${fx(TF.I1r, 3)} × (${fx(Req, 4)} × 0.8 + ${fx(Xeq, 4)} × 0.6) / 230 × 100 = ${fx(reg, 2)} %`] },
      ] })
    }
    return sets
  }
  if (expId === 'tf-load') {
    const rs = of('tf-load'); const nl = rs.find(x => x.v.I2 < 0.05)
    const loaded = rs.filter(x => x.v.I2 > 0.05)
    const r = chosen('tf-load', loaded.reduce<Reading | null>((b, x) => (!b || Math.abs(x.v.I2 - TF.I2r) < Math.abs(b.v.I2 - TF.I2r) ? x : b), null)); if (!r) return []
    const answers: Answer[] = [{ k: 'eff', label: 'Efficiency η', unit: '%', value: (r.v.W2 / r.v.W1) * 100, tol: 0.01, steps: [`η = W₂ / W₁ × 100 = ${r.v.W2} / ${r.v.W1} × 100 = ${fx((r.v.W2 / r.v.W1) * 100, 2)} %`] }]
    if (nl) answers.push({ k: 'reg', label: 'Voltage regulation', unit: '%', value: ((nl.v.V2 - r.v.V2) / nl.v.V2) * 100, tol: 0.05, steps: [`No-load secondary voltage V₂₀ = ${nl.v.V2} V (reading #${nl.n})`, `% Regulation = (V₂₀ − V₂) / V₂₀ × 100 = (${nl.v.V2} − ${r.v.V2}) / ${nl.v.V2} × 100 = ${fx(((nl.v.V2 - r.v.V2) / nl.v.V2) * 100, 2)} %`] })
    return [{ title: 'Efficiency and regulation by direct loading', basis: `Reading #${r.n}: V₂ = ${r.v.V2} V, I₂ = ${r.v.I2} A, W₁ = ${r.v.W1} W, W₂ = ${r.v.W2} W${nl ? '' : ' · record a no-load reading (load OFF) to calculate regulation'}`, answers }]
  }
  return []
}
export const answerOk = (a: Answer, txt: string | undefined) => {
  if (txt === undefined || txt.trim() === '') return null
  const v = parseFloat(txt); if (!Number.isFinite(v)) return false
  return Math.abs(v - a.value) <= Math.max(Math.abs(a.value) * a.tol, a.unit === '' ? 0.01 : 0.05)
}

/* ─────────── characteristic graphs ─────────── */
export interface Series { label: string; color: string; pts: [number, number][]; dashed?: boolean; dots?: boolean }
export interface Graph { title: string; x: string; y: string; series: Series[]; note?: string }
const OR = '#ff8a3d', CY = '#38bdf8', GR = '#4ade80', VI = '#c084fc'
export function graphs(expId: string, rows: Reading[], c: MachCfg): Graph[] {
  const of = (t: TestId) => rows.filter(r => r.test === t)
  const sweep = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
  if (expId === 'im-noload') {
    const rs = of('im-noload')
    const th = sweep(120, 440, 16).map(V => ({ V, b: solveBench({ ...c, test: 'im-noload', vSet: V }) }))
    const pts = rs.map(r => [(r.v.V / 100) ** 2, r.v.W1 + r.v.W2 - 3 * r.v.I ** 2 * IM.R1] as [number, number])
    const fit = pts.length >= 3 ? linFit(pts) : null
    return [
      { title: 'No-load current vs Voltage', x: 'Line voltage V₀ (V)', y: 'I₀ (A)', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: th.map(p => [p.V, p.b.vals.I]) }, { label: 'Your readings', color: CY, dots: true, pts: rs.map(r => [r.v.V, r.v.I]) }] },
      { title: 'Loss separation: (W₀ − 3I₀²R₁) vs V²', x: '(V₀ / 100)²', y: 'Constant loss (W)', note: fit ? `Intercept ≈ ${fit.c.toFixed(0)} W = friction & windage` : 'Record 3 or more readings to draw the line', series: [{ label: 'Your readings', color: OR, dots: true, pts }, ...(fit ? [{ label: 'Best fit', color: OR, dashed: true, pts: [[0, fit.c], [Math.max(...pts.map(p => p[0]), 17.2), fit.c + fit.m * Math.max(...pts.map(p => p[0]), 17.2)]] as [number, number][] }] : [])] },
    ]
  }
  if (expId === 'im-blocked') {
    const rs = of('im-blocked')
    const th = sweep(0, 150, 15).map(V => ({ V, b: solveBench({ ...c, test: 'im-blocked', vSet: V }) }))
    return [
      { title: 'Short-circuit current vs Voltage', x: 'V_sc (V)', y: 'I_sc (A)', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: th.map(p => [p.V, p.b.vals.I]) }, { label: 'Your readings', color: CY, dots: true, pts: rs.map(r => [r.v.V, r.v.I]) }] },
      { title: 'Copper loss vs Current', x: 'I_sc (A)', y: 'W_sc (W)', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: th.map(p => [p.b.vals.I, p.b.vals.W1 + p.b.vals.W2]) }, { label: 'Your readings', color: OR, dots: true, pts: rs.map(r => [r.v.I, r.v.W1 + r.v.W2]) }] },
    ]
  }
  if (expId === 'im-load') {
    const rs = of('im-load').sort((a, b) => a.v.T - b.v.T)
    const th = sweep(0, 40, 20).map(T => ({ T, b: solveBench({ ...c, test: 'im-load', vSet: IM.VL, loadT: T }) })).filter(p => !p.b.errors.length)
    return [
      { title: 'Speed vs Load Torque', x: 'Load torque (N·m)', y: 'Speed (rpm)', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: th.map(p => [p.T, p.b.vals.N]) }, { label: 'Your readings', color: OR, dots: true, pts: rs.map(r => [r.v.T, r.v.N]) }] },
      { title: 'Efficiency & power factor vs Output', x: 'Output (kW)', y: 'η (%) · pf × 100', series: [
        { label: 'η model', color: 'rgba(74,222,128,.45)', dashed: true, pts: th.map(p => [p.b.derived.Pout / 1000, p.b.derived.eff * 100]) },
        { label: 'pf model', color: 'rgba(192,132,252,.45)', dashed: true, pts: th.map(p => [p.b.derived.Pout / 1000, p.b.derived.pf * 100]) },
        { label: 'η (yours)', color: GR, dots: true, pts: rs.map(r => [(2 * Math.PI * r.v.N * r.v.T) / 60000, r.v.W1 + r.v.W2 > 0 ? ((2 * Math.PI * r.v.N * r.v.T) / 60 / (r.v.W1 + r.v.W2)) * 100 : 0]) },
        { label: 'pf (yours)', color: VI, dots: true, pts: rs.map(r => [(2 * Math.PI * r.v.N * r.v.T) / 60000, ((r.v.W1 + r.v.W2) / (Math.sqrt(3) * r.v.V * r.v.I)) * 100]) },
      ] },
    ]
  }
  if (expId === 'dc-load') {
    const rs = of('dc-load').sort((a, b) => a.v.S1 - a.v.S2 - (b.v.S1 - b.v.S2))
    const th = sweep(0, 28, 14).map(T => ({ T, b: solveBench({ ...c, test: 'dc-load', vSet: 220, loadT: T, fieldR: 0, armR: 0 }) }))
    const T = (r: Reading) => (r.v.S1 - r.v.S2) * 9.81 * DC.r
    return [
      { title: 'Speed vs Torque', x: 'Torque (N·m)', y: 'Speed (rpm)', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: th.map(p => [p.T, p.b.vals.N]) }, { label: 'Your readings', color: OR, dots: true, pts: rs.map(r => [T(r), r.v.N]) }] },
      { title: 'Efficiency vs Output', x: 'Output (kW)', y: 'η (%)', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: th.map(p => [p.b.derived.Pout / 1000, p.b.derived.eff * 100]) }, { label: 'Your readings', color: GR, dots: true, pts: rs.map(r => [(2 * Math.PI * r.v.N * T(r)) / 60000, r.v.V * r.v.IL > 0 ? ((2 * Math.PI * r.v.N * T(r)) / 60 / (r.v.V * r.v.IL)) * 100 : 0]) }] },
    ]
  }
  if (expId === 'dc-speed') {
    const rs = of('dc-speed')
    const fieldRows = rs.filter(r => r.cfg.armR === 0).sort((a, b) => a.v.If - b.v.If)
    const armRows = rs.filter(r => r.cfg.armR > 0 || r.cfg.fieldR === 0).sort((a, b) => a.v.Va - b.v.Va)
    const thF = sweep(0, 380, 19).map(R => solveBench({ ...c, test: 'dc-speed', vSet: 220, fieldR: R, armR: 0 })).filter(b => b.vals.N < 2400)
    const thA = sweep(0, 8, 16).map(R => solveBench({ ...c, test: 'dc-speed', vSet: 220, fieldR: 0, armR: R }))
    return [
      { title: 'Field control: Speed vs Field current', x: 'Field current I_f (A)', y: 'Speed (rpm)', note: 'Armature rheostat at zero', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: thF.map(b => [b.vals.If, b.vals.N]) }, { label: 'Your readings', color: OR, dots: true, pts: fieldRows.map(r => [r.v.If, r.v.N]) }] },
      { title: 'Armature control: Speed vs Armature voltage', x: 'Armature voltage V_a (V)', y: 'Speed (rpm)', note: 'Field rheostat at zero (full field)', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: thA.map(b => [b.vals.Va, b.vals.N]) }, { label: 'Your readings', color: CY, dots: true, pts: armRows.filter(r => r.cfg.fieldR === 0).map(r => [r.v.Va, r.v.N]) }] },
    ]
  }
  if (expId === 'tf-ocsc') {
    const oc = of('tf-oc'), sc = of('tf-sc')
    const thO = sweep(10, 130, 24).map(V => solveBench({ ...c, test: 'tf-oc', vSet: V }))
    const thS = sweep(0, 18, 18).map(V => solveBench({ ...c, test: 'tf-sc', vSet: V }))
    return [
      { title: 'OC test: I₀ and W₀ vs Voltage', x: 'V₀ (V)', y: 'I₀ (A) · W₀ / 50', note: 'Curve bends upward near rated voltage: core saturation', series: [
        { label: 'I₀ model', color: 'rgba(56,189,248,.45)', dashed: true, pts: thO.map(b => [b.vals.V, b.vals.I]) }, { label: 'W₀/50 model', color: 'rgba(255,138,61,.45)', dashed: true, pts: thO.map(b => [b.vals.V, b.vals.W / 50]) },
        { label: 'I₀ (yours)', color: CY, dots: true, pts: oc.map(r => [r.v.V, r.v.I]) }, { label: 'W₀/50 (yours)', color: OR, dots: true, pts: oc.map(r => [r.v.V, r.v.W / 50]) },
      ] },
      { title: 'SC test: W_sc vs I_sc', x: 'I_sc (A)', y: 'W_sc (W)', note: 'Copper loss ∝ I²', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: thS.map(b => [b.vals.I, b.vals.W]) }, { label: 'Your readings', color: OR, dots: true, pts: sc.map(r => [r.v.I, r.v.W]) }] },
    ]
  }
  if (expId === 'tf-load') {
    const rs = of('tf-load').sort((a, b) => a.v.I2 - b.v.I2)
    const th = sweep(0, 2.2, 22).map(k => solveBench({ ...c, test: 'tf-load', vSet: 230, loadKw: k }))
    return [
      { title: 'Secondary voltage vs Load current', x: 'I₂ (A)', y: 'V₂ (V)', series: [{ label: `Model (pf ${c.loadPf})`, color: 'rgba(148,163,184,.55)', dashed: true, pts: th.map(b => [b.vals.I2, b.vals.V2]) }, { label: 'Your readings', color: CY, dots: true, pts: rs.map(r => [r.v.I2, r.v.V2]) }] },
      { title: 'Efficiency vs Output', x: 'Output W₂ (W)', y: 'η (%)', series: [{ label: 'Model', color: 'rgba(148,163,184,.55)', dashed: true, pts: th.filter(b => b.vals.W2 > 30).map(b => [b.vals.W2, b.derived.eff * 100]) }, { label: 'Your readings', color: GR, dots: true, pts: rs.filter(r => r.v.W1 > 0 && r.v.W2 > 0).map(r => [r.v.W2, (r.v.W2 / r.v.W1) * 100]) }] },
    ]
  }
  return []
}

/* ─────────── checklist ─────────── */
export interface Check { label: string; ok: boolean }
export function checks(expId: string, rows: Reading[], ctx: { wiredBySelf: boolean; answers: Record<string, string>; revealed: string[]; pick: Record<string, number> }): Check[] {
  const of = (t: TestId) => rows.filter(r => r.test === t)
  const sets = calcSets(expId, rows, ctx.pick)
  const all = sets.flatMap(s => s.answers)
  const right = all.filter(a => answerOk(a, ctx.answers[a.k]) && !ctx.revealed.includes(a.k)).length
  const out: Check[] = [{ label: 'Wire the circuit yourself and verify the connections', ok: ctx.wiredBySelf }]
  const spread = (rs: Reading[], k: string) => (rs.length ? Math.max(...rs.map(r => r.v[k])) - Math.min(...rs.map(r => r.v[k])) : 0)
  if (expId === 'im-noload') {
    const rs = of('im-noload')
    out.push({ label: 'Record at least 5 readings from about 40 % to 100 % of rated voltage', ok: rs.length >= 5 && rs.some(r => r.v.V >= 400) && rs.some(r => r.v.V <= 260) })
    out.push({ label: 'Observe a negative wattmeter reading (power factor below 0.5)', ok: rs.some(r => r.v.W2 < 0 || r.v.W1 < 0) })
  } else if (expId === 'im-blocked') {
    const rs = of('im-blocked')
    out.push({ label: 'Record at least 4 readings up to rated current (9.4 A)', ok: rs.length >= 4 && rs.some(r => Math.abs(r.v.I - IM.Irated) <= 0.4) })
  } else if (expId === 'im-load') {
    const rs = of('im-load')
    out.push({ label: 'Record a no-load reading and at least 5 loaded readings', ok: rs.some(r => r.v.T === 0) && rs.filter(r => r.v.T > 0).length >= 5 })
    out.push({ label: 'Load the motor up to its full load (about 33 N·m)', ok: rs.some(r => r.v.T >= 31) })
  } else if (expId === 'dc-load') {
    const rs = of('dc-load')
    out.push({ label: 'Record at least 6 readings from no load to full load (20 A)', ok: rs.length >= 6 && rs.some(r => r.v.S1 === 0) && rs.some(r => r.v.IL >= 19) })
  } else if (expId === 'dc-speed') {
    const rs = of('dc-speed')
    out.push({ label: 'Field control: at least 4 readings at different field currents (armature rheostat 0)', ok: rs.filter(r => r.cfg.armR === 0).length >= 4 && spread(rs.filter(r => r.cfg.armR === 0), 'If') > 0.25 })
    out.push({ label: 'Armature control: at least 4 readings with the armature rheostat (full field)', ok: rs.filter(r => r.cfg.armR > 0 && r.cfg.fieldR === 0).length >= 4 })
  } else if (expId === 'tf-ocsc') {
    out.push({ label: 'OC test: at least 4 readings up to rated LV voltage (115 V)', ok: of('tf-oc').length >= 4 && of('tf-oc').some(r => Math.abs(r.v.V - TF.V2) <= 2) })
    out.push({ label: 'SC test: at least 4 readings up to rated HV current (8.70 A)', ok: of('tf-sc').length >= 4 && of('tf-sc').some(r => Math.abs(r.v.I - TF.I1r) <= 0.25) })
  } else if (expId === 'tf-load') {
    const rs = of('tf-load')
    out.push({ label: 'Record a no-load reading and at least 5 loaded readings up to full load', ok: rs.some(r => r.v.I2 < 0.05) && rs.filter(r => r.v.I2 > 0.05).length >= 5 && rs.some(r => r.v.I2 >= 16.5) })
  }
  out.push({ label: all.length ? `Work out the calculations yourself (${right}/${all.length} correct)` : 'Work out the calculations (record readings first)', ok: all.length > 0 && right === all.length })
  return out
}

/* ─────────── saved document ─────────── */
export type Verified = 'self' | 'auto' | null
export interface MachDoc { cfg: MachCfg; rows: Reading[]; answers: Record<string, string>; revealed: string[]; wires: Record<string, [string, string][]>; verified: Record<string, Verified>; pick: Record<string, number> }
