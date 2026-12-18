/* Electrical Circuits Lab — circuit models for every experiment. Each experiment has a set of controls,
   an optional mode (e.g. original circuit / Thevenin equivalent), and a solver that returns the meter
   readings. Units: DC circuits use V, kΩ and mA (so V/kΩ = mA and V²/kΩ = mW); AC circuits use V rms,
   Ω, mH, µF and Hz. Everything is computed from circuit laws; nothing is tabulated. */
import type { Graph } from '../machines/engine'

export type CTopic = 'dc' | 'thm' | 'rlc' | 'ac' | 'res' | 'tr'
export interface Ctl { k: string; label: string; unit: string; min: number; max: number; step: number; opts?: number[]; labels?: string[]; only?: string[] }
export interface CDef { id: string; topic: CTopic; name: string; modeLabel?: string; modes?: [string, string][]; ctls: Ctl[]; init: CCfg }
export interface CCfg { mode: string; v: Record<string, number> }
export interface Meas { k: string; label: string; sym: string; unit: string; dp: number; val: number | null; calc?: boolean }
export interface CSol { m: Meas[]; warn: string[] }
export interface CReading { n: number; mode: string; in: Record<string, number>; out: Record<string, number> }
export interface CircDoc { cfg: CCfg; rows: CReading[]; answers: Record<string, string>; revealed: string[] }

export const TOPIC_NAME: Record<CTopic, string> = { dc: 'DC Circuits', thm: 'Network Theorems', rlc: 'RLC Circuits', ac: 'AC Analysis', res: 'Resonance', tr: 'Transient Analysis' }
export const TOPIC_SUB: Record<CTopic, string> = { dc: "Ohm's Law, KVL, KCL", thm: 'Thevenin, Norton, Superposition', rlc: 'Impedance & Phasors', ac: 'Power & Power Factor', res: 'Series & Parallel', tr: 'RC, RL, RLC' }

const RK = [0.1, 0.22, 0.33, 0.47, 0.68, 1, 1.5, 2, 2.2, 3.3, 4, 4.7, 5.6, 6.8, 8.2, 10]
const rCtl = (k: string, label: string, extra: Partial<Ctl> = {}): Ctl => ({ k, label, unit: 'kΩ', min: 0.1, max: 10, step: 0.01, opts: RK, ...extra })
const LOAD: Ctl = { k: 'load', label: 'Load terminals A–B', unit: '', min: 0, max: 2, step: 1, opts: [0, 1, 2], labels: ['Load R₃ connected', 'Open circuit (remove R₃)', 'Short circuit (A–B shorted)'] }

export const CDEFS: Record<string, CDef> = {
  'ck-kvl': {
    id: 'ck-kvl', topic: 'dc', name: 'KVL & KCL',
    ctls: [{ k: 'Vs', label: 'DC Supply (V_s)', unit: 'V', min: 0, max: 30, step: 0.5 }, rCtl('R1', 'R₁'), rCtl('R2', 'R₂'), rCtl('R3', 'R₃')],
    init: { mode: 'run', v: { Vs: 12, R1: 1, R2: 2.2, R3: 3.3 } },
  },
  'ck-thevenin': {
    id: 'ck-thevenin', topic: 'thm', name: "Thevenin's Theorem", modeLabel: 'Mode', modes: [['orig', 'Original Circuit'], ['equiv', 'Thevenin Equivalent']],
    ctls: [{ k: 'Vs', label: 'DC Supply (V_s)', unit: 'V', min: 0, max: 30, step: 0.5, only: ['orig'] }, rCtl('R1', 'R₁', { only: ['orig'] }), rCtl('R2', 'R₂', { only: ['orig'] }), rCtl('R3', 'R₃ (Load)'),
      { k: 'Vt', label: 'V_th source', unit: 'V', min: 0, max: 30, step: 0.01, only: ['equiv'] }, { k: 'Rt', label: 'R_th (decade box)', unit: 'kΩ', min: 0, max: 10, step: 0.01, only: ['equiv'] }, { ...LOAD, only: ['orig'] }],
    init: { mode: 'orig', v: { Vs: 12, R1: 2, R2: 4, R3: 1, Vt: 0, Rt: 0, load: 0 } },
  },
  'ck-norton': {
    id: 'ck-norton', topic: 'thm', name: "Norton's Theorem", modeLabel: 'Mode', modes: [['orig', 'Original Circuit'], ['equiv', 'Norton Equivalent']],
    ctls: [{ k: 'Vs', label: 'DC Supply (V_s)', unit: 'V', min: 0, max: 30, step: 0.5, only: ['orig'] }, rCtl('R1', 'R₁', { only: ['orig'] }), rCtl('R2', 'R₂', { only: ['orig'] }), rCtl('R3', 'R₃ (Load)'),
      { k: 'In', label: 'I_N current source', unit: 'mA', min: 0, max: 50, step: 0.01, only: ['equiv'] }, { k: 'Rn', label: 'R_N (decade box)', unit: 'kΩ', min: 0, max: 10, step: 0.01, only: ['equiv'] }, { ...LOAD, only: ['orig'] }],
    init: { mode: 'orig', v: { Vs: 15, R1: 3.3, R2: 2.2, R3: 1, In: 0, Rn: 0, load: 0 } },
  },
  'ck-super': {
    id: 'ck-super', topic: 'thm', name: 'Superposition Theorem', modeLabel: 'Sources active', modes: [['both', 'Both V₁ and V₂'], ['v1', 'V₁ only (V₂ shorted)'], ['v2', 'V₂ only (V₁ shorted)']],
    ctls: [{ k: 'V1', label: 'Source V₁', unit: 'V', min: 0, max: 30, step: 0.5 }, { k: 'V2', label: 'Source V₂', unit: 'V', min: 0, max: 30, step: 0.5 }, rCtl('R1', 'R₁'), rCtl('R2', 'R₂'), rCtl('R3', 'R₃')],
    init: { mode: 'both', v: { V1: 12, V2: 6, R1: 1, R2: 2.2, R3: 3.3 } },
  },
  'ck-mpt': {
    id: 'ck-mpt', topic: 'thm', name: 'Maximum Power Transfer',
    ctls: [{ k: 'Vs', label: 'DC Supply (V_s)', unit: 'V', min: 0, max: 20, step: 0.5 }, rCtl('Rs', 'Source resistance R_s', { opts: undefined, min: 0.1, max: 5, step: 0.1 }), { k: 'RL', label: 'Load R_L (decade box)', unit: 'kΩ', min: 0.1, max: 10, step: 0.1 }],
    init: { mode: 'run', v: { Vs: 10, Rs: 1, RL: 0.2 } },
  },
  'ck-rlc': {
    id: 'ck-rlc', topic: 'rlc', name: 'Series RLC Circuit',
    ctls: [{ k: 'V', label: 'AC Supply (V rms)', unit: 'V', min: 0, max: 30, step: 0.5 }, { k: 'f', label: 'Frequency', unit: 'Hz', min: 10, max: 1000, step: 1 },
      { k: 'R', label: 'Resistance R', unit: 'Ω', min: 10, max: 1000, step: 10 }, { k: 'L', label: 'Inductance L', unit: 'mH', min: 10, max: 500, step: 10 }, { k: 'C', label: 'Capacitance C', unit: 'µF', min: 1, max: 100, step: 1 }],
    init: { mode: 'run', v: { V: 10, f: 50, R: 100, L: 200, C: 20 } },
  },
  'ck-acpower': {
    id: 'ck-acpower', topic: 'ac', name: 'AC Power & Power Factor',
    ctls: [{ k: 'V', label: 'AC Supply (V rms)', unit: 'V', min: 0, max: 250, step: 5 }, { k: 'R', label: 'Load resistance R', unit: 'Ω', min: 10, max: 200, step: 1 },
      { k: 'L', label: 'Load inductance L', unit: 'mH', min: 0, max: 400, step: 5 }, { k: 'C', label: 'Correction capacitor C', unit: 'µF', min: 0, max: 100, step: 0.5 }],
    init: { mode: 'run', v: { V: 230, R: 40, L: 100, C: 0 } },
  },
  'ck-res': {
    id: 'ck-res', topic: 'res', name: 'Resonance', modeLabel: 'Circuit', modes: [['series', 'Series RLC'], ['parallel', 'Parallel RLC']],
    ctls: [{ k: 'V', label: 'Signal generator (V rms)', unit: 'V', min: 0, max: 10, step: 0.1 }, { k: 'f', label: 'Frequency', unit: 'Hz', min: 50, max: 2000, step: 1 },
      { k: 'R', label: 'Resistance R', unit: 'Ω', min: 10, max: 10000, step: 10 }, { k: 'L', label: 'Inductance L', unit: 'mH', min: 10, max: 500, step: 10 }, { k: 'C', label: 'Capacitance C', unit: 'µF', min: 0.1, max: 10, step: 0.1 }],
    init: { mode: 'series', v: { V: 5, f: 200, R: 50, L: 100, C: 1 } },
  },
  'ck-trans': {
    id: 'ck-trans', topic: 'tr', name: 'Transient Response', modeLabel: 'Circuit', modes: [['rc', 'RC (capacitor charging)'], ['rl', 'RL (inductor current rise)'], ['rlc', 'Series RLC (step)']],
    ctls: [{ k: 'Vs', label: 'Step input V_s', unit: 'V', min: 1, max: 20, step: 0.5 }, { k: 'R', label: 'Resistance R', unit: 'Ω', min: 10, max: 5000, step: 10 },
      { k: 'L', label: 'Inductance L', unit: 'mH', min: 10, max: 1000, step: 10, only: ['rl', 'rlc'] }, { k: 'C', label: 'Capacitance C', unit: 'µF', min: 1, max: 500, step: 1, only: ['rc', 'rlc'] },
      { k: 't', label: 'Observation time t', unit: 'ms', min: 0, max: 1000, step: 0.1 }],
    init: { mode: 'rc', v: { Vs: 10, R: 1000, L: 500, C: 100, t: 0 } },
  },
}
export const CIRCUIT_EXPS = Object.keys(CDEFS)
export const ctlsFor = (d: CDef, mode: string) => d.ctls.filter(c => !c.only || c.only.includes(mode))

/* ─────────── helpers ─────────── */
const par = (a: number, b: number) => (a * b) / (a + b)
const TAU = 2 * Math.PI
const mk = (k: string, label: string, sym: string, unit: string, dp: number, val: number | null, calc = false): Meas => ({ k, label, sym, unit, dp, val: val !== null && Number.isFinite(val) ? val : null, calc })
const lastOf = (rows: CReading[], f: (r: CReading) => boolean) => [...rows].reverse().find(f) || null
const sameIn = (a: Record<string, number>, b: Record<string, number>, keys: string[]) => keys.every(k => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-9)

/* DC two-port used by Thevenin & Norton: Vs–R1–A, R2 from A to B, load R3 across A–B */
function thvOrig(v: Record<string, number>) {
  const Vth = (v.Vs * v.R2) / (v.R1 + v.R2), Rth = par(v.R1, v.R2), Isc = v.Vs / v.R1
  return { Vth, Rth, Isc }
}
export function measuredEquiv(rows: CReading[]) {
  const oc = lastOf(rows, r => r.mode === 'orig' && r.in.load === 1), sc = lastOf(rows, r => r.mode === 'orig' && r.in.load === 2)
  const ok = oc && sc && sameIn(oc.in, sc.in, ['Vs', 'R1', 'R2'])
  const Voc = oc ? oc.out.VAB : null, Isc = sc ? sc.out.IL : null
  return { Voc, Isc, R: ok && Voc !== null && Isc ? Voc / Isc : null }
}

/* AC helpers (series RLC / parallel RLC) */
const xl = (f: number, LmH: number) => TAU * f * LmH / 1000
const xc = (f: number, CuF: number) => (CuF > 0 ? 1e6 / (TAU * f * CuF) : Infinity)
export function resonance(v: Record<string, number>, mode: string) {
  const L = v.L / 1000, C = v.C / 1e6
  const f0 = 1 / (TAU * Math.sqrt(L * C))
  const Q = mode === 'series' ? Math.sqrt(L / C) / v.R : v.R * Math.sqrt(C / L)
  return { f0, Q, BW: f0 / Q }
}
export function resAt(v: Record<string, number>, mode: string, f: number) {
  const XL = xl(f, v.L), XC = xc(f, v.C)
  if (mode === 'series') {
    const X = XL - XC, Z = Math.hypot(v.R, X), I = v.V / Z
    return { Z, I: I * 1000, phi: (Math.atan2(X, v.R) * 180) / Math.PI }
  }
  const G = 1 / v.R, B = 1 / XC - 1 / XL, Y = Math.hypot(G, B)
  return { Z: 1 / Y, I: v.V * Y * 1000, phi: (Math.atan2(-B, G) * 180) / Math.PI }
}

/* transient responses — returns v (capacitor / inductor voltage) and i in mA at t ms */
export function transient(v: Record<string, number>, mode: string, tms: number) {
  const t = Math.max(0, tms) / 1000, R = v.R, Vs = v.Vs
  if (mode === 'rc') {
    const tau = R * v.C / 1e6, e = Math.exp(-t / tau)
    return { vc: Vs * (1 - e), vr: Vs * e, i: (Vs / R) * e * 1000, tau: tau * 1000 }
  }
  if (mode === 'rl') {
    const tau = (v.L / 1000) / R, e = Math.exp(-t / tau)
    return { vc: Vs * e, vr: Vs * (1 - e), i: (Vs / R) * (1 - e) * 1000, tau: tau * 1000 }
  }
  const L = v.L / 1000, C = v.C / 1e6, wn = 1 / Math.sqrt(L * C), z = (R / 2) * Math.sqrt(C / L)
  let vc: number, dv: number
  if (z < 0.999) {
    const wd = wn * Math.sqrt(1 - z * z), e = Math.exp(-z * wn * t)
    vc = Vs * (1 - e * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t)))
    dv = Vs * e * (wn / Math.sqrt(1 - z * z)) * Math.sin(wd * t)
  } else if (z > 1.001) {
    const s1 = -wn * (z - Math.sqrt(z * z - 1)), s2 = -wn * (z + Math.sqrt(z * z - 1))
    vc = Vs * (1 + (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s1 - s2))
    dv = Vs * (s1 * s2 * (Math.exp(s1 * t) - Math.exp(s2 * t))) / (s1 - s2)
  } else {
    const e = Math.exp(-wn * t)
    vc = Vs * (1 - e * (1 + wn * t)); dv = Vs * wn * wn * t * e
  }
  const i = C * dv
  return { vc, vr: i * R, i: i * 1000, tau: NaN, wn, z }
}
export const trWindow = (v: Record<string, number>, mode: string) => {
  if (mode === 'rc') return 5 * (v.R * v.C / 1000)
  if (mode === 'rl') return 5 * (v.L / v.R)
  const L = v.L / 1000, C = v.C / 1e6, wn = 1 / Math.sqrt(L * C), z = (v.R / 2) * Math.sqrt(C / L)
  return Math.min(5000, (z < 1 ? 5 / (z * wn) : 6 * (z + Math.sqrt(Math.max(0, z * z - 1))) / wn) * 1000)
}

/* ─────────── solver ─────────── */
export function solve(id: string, cfg: CCfg, rows: CReading[] = []): CSol {
  const v = cfg.v, warn: string[] = []
  const watt = (name: string, P_mW: number) => { if (P_mW > 250) warn.push(`${name} dissipates ${(P_mW / 1000).toFixed(2)} W — above its 0.25 W rating. In a real lab it would overheat; increase the resistance or lower the supply.`) }
  if (id === 'ck-kvl') {
    const Rp = par(v.R2, v.R3), I1 = v.Vs / (v.R1 + Rp), V1 = I1 * v.R1, V2 = v.Vs - V1, I2 = V2 / v.R2, I3 = V2 / v.R3
    watt('R₁', I1 * I1 * v.R1); watt('R₂', I2 * I2 * v.R2); watt('R₃', I3 * I3 * v.R3)
    return { warn, m: [mk('I1', 'Supply current', 'I₁', 'mA', 2, I1), mk('I2', 'Current in R₂', 'I₂', 'mA', 2, I2), mk('I3', 'Current in R₃', 'I₃', 'mA', 2, I3), mk('V1', 'Voltage across R₁', 'V₁', 'V', 2, V1), mk('V2', 'Voltage across R₂ ∥ R₃', 'V₂', 'V', 2, V2),
      mk('sumV', 'V₁ + V₂ (KVL)', 'ΣV', 'V', 2, V1 + V2, true), mk('sumI', 'I₂ + I₃ (KCL)', 'ΣI', 'mA', 2, I2 + I3, true)] }
  }
  if (id === 'ck-thevenin' || id === 'ck-norton') {
    const RL = v.load === 1 ? Infinity : v.load === 2 ? 0 : v.R3
    let VAB: number, IL: number
    if (cfg.mode === 'orig') {
      const { Vth, Rth } = thvOrig(v)
      IL = Number.isFinite(RL) ? Vth / (Rth + RL) : 0; VAB = Number.isFinite(RL) ? IL * RL : Vth
      watt('R₁', ((v.Vs - VAB) ** 2) / v.R1)
    } else if (id === 'ck-thevenin') {
      IL = v.Vt / (v.Rt + v.R3); VAB = IL * v.R3
      if (v.Vt === 0) warn.push('Set the V_th source to the open-circuit voltage you measured in the original circuit.')
    } else {
      IL = v.Rn > 0 ? (v.In * v.Rn) / (v.Rn + v.R3) : v.In; VAB = IL * v.R3
      if (v.In === 0) warn.push('Set the current source I_N to the short-circuit current you measured in the original circuit.')
    }
    const me = measuredEquiv(rows)
    return { warn, m: [mk('VAB', 'Load voltage', 'V_AB', 'V', 3, VAB), mk('IL', cfg.mode === 'orig' && v.load === 2 ? 'Short-circuit current' : 'Load current', 'I_L', 'mA', 3, IL),
      mk('Voc', 'Open-circuit voltage (recorded)', id === 'ck-thevenin' ? 'V_th' : 'V_oc', 'V', 3, me.Voc, true), mk('Isc', 'Short-circuit current (recorded)', id === 'ck-thevenin' ? 'I_sc' : 'I_N', 'mA', 3, me.Isc, true),
      mk('Req', `${id === 'ck-thevenin' ? 'R_th' : 'R_N'} = V_oc / I_sc`, id === 'ck-thevenin' ? 'R_th' : 'R_N', 'kΩ', 3, me.R, true)] }
  }
  if (id === 'ck-super') {
    const a = cfg.mode === 'v2' ? 0 : v.V1, b = cfg.mode === 'v1' ? 0 : v.V2
    const Vn = (a / v.R1 + b / v.R2) / (1 / v.R1 + 1 / v.R2 + 1 / v.R3)
    const I1 = (a - Vn) / v.R1, I2 = (b - Vn) / v.R2, I3 = Vn / v.R3
    watt('R₁', I1 * I1 * v.R1); watt('R₂', I2 * I2 * v.R2); watt('R₃', I3 * I3 * v.R3)
    return { warn, m: [mk('I1', 'Current in R₁', 'I₁', 'mA', 3, I1), mk('I2', 'Current in R₂', 'I₂', 'mA', 3, I2), mk('I3', 'Current in R₃', 'I₃', 'mA', 3, I3), mk('V3', 'Voltage across R₃', 'V₃', 'V', 3, Vn)] }
  }
  if (id === 'ck-mpt') {
    const I = v.Vs / (v.Rs + v.RL), VL = I * v.RL, P = I * VL
    watt('R_L', P)
    return { warn, m: [mk('IL', 'Load current', 'I_L', 'mA', 3, I), mk('VL', 'Load voltage', 'V_L', 'V', 3, VL), mk('PL', 'Load power V_L·I_L', 'P_L', 'mW', 3, P, true), mk('eta', 'Efficiency', 'η', '%', 1, (v.RL / (v.Rs + v.RL)) * 100, true)] }
  }
  if (id === 'ck-rlc') {
    const XL = xl(v.f, v.L), XC = xc(v.f, v.C), X = XL - XC, Z = Math.hypot(v.R, X), I = v.V / Z
    if (I > 0.2) warn.push(`Current ${(I * 1000).toFixed(0)} mA is near the 200 mA range of the ammeter — reduce the supply.`)
    return { warn, m: [mk('I', 'Current', 'I', 'mA', 2, I * 1000), mk('VR', 'Voltage across R', 'V_R', 'V', 2, I * v.R), mk('VL', 'Voltage across L', 'V_L', 'V', 2, I * XL), mk('VC', 'Voltage across C', 'V_C', 'V', 2, I * XC),
      mk('Z', 'Impedance V / I', 'Z', 'Ω', 1, Z, true), mk('phi', 'Phase angle (+ = lagging)', 'φ', '°', 1, (Math.atan2(X, v.R) * 180) / Math.PI, true), mk('pf', 'Power factor', 'cos φ', '', 3, v.R / Z, true), mk('P', 'Real power I²R', 'P', 'mW', 1, I * I * v.R * 1000, true)] }
  }
  if (id === 'ck-acpower') {
    const XL = xl(50, v.L), Zl = Math.hypot(v.R, XL), IL = v.V / Zl
    const IC = v.V * TAU * 50 * v.C / 1e6
    const Ire = (v.V / Zl) * (v.R / Zl), Iim = -(v.V / Zl) * (XL / Zl) + IC
    const I = Math.hypot(Ire, Iim), P = IL * IL * v.R, Q = IL * IL * XL - v.V * IC, S = v.V * I
    if (I > 10) warn.push(`Supply current ${I.toFixed(1)} A exceeds the 10 A rating of the load bank.`)
    if (Q < -1) warn.push('The capacitor now supplies more reactive power than the load needs: the circuit is over-corrected and the power factor is leading.')
    return { warn, m: [mk('I', 'Supply current', 'I', 'A', 3, I), mk('IL', 'Load current', 'I_L', 'A', 3, IL), mk('IC', 'Capacitor current', 'I_C', 'A', 3, IC), mk('P', 'Real power (wattmeter)', 'P', 'W', 1, P),
      mk('Q', 'Reactive power', 'Q', 'VAR', 1, Q, true), mk('S', 'Apparent power V·I', 'S', 'VA', 1, S, true), mk('pf', `Power factor ${Q >= 0 ? '(lagging)' : '(leading)'}`, 'cos φ', '', 3, S > 0 ? P / S : 1, true)] }
  }
  if (id === 'ck-res') {
    const r = resAt(v, cfg.mode, v.f)
    if (r.I > 250) warn.push(`Current ${r.I.toFixed(0)} mA is above the signal generator's 250 mA limit — reduce the amplitude.`)
    return { warn, m: [mk('f', 'Frequency', 'f', 'Hz', 0, v.f), mk('I', 'Supply current', 'I', 'mA', 2, r.I), mk('Z', 'Impedance V / I', 'Z', 'Ω', 1, r.Z, true), mk('phi', 'Phase angle (+ = lagging)', 'φ', '°', 1, r.phi, true)] }
  }
  const r = transient(v, cfg.mode, v.t)
  const vlab = cfg.mode === 'rl' ? 'Voltage across L' : 'Voltage across C'
  return { warn, m: [mk('t', 'Time after switch closes', 't', 'ms', 1, v.t), mk('vc', vlab, cfg.mode === 'rl' ? 'v_L' : 'v_C', 'V', 3, r.vc), mk('i', 'Circuit current', 'i', 'mA', 3, r.i), mk('vr', 'Voltage across R', 'v_R', 'V', 3, r.vr)] }
}

export function takeReading(n: number, id: string, cfg: CCfg, rows: CReading[]): CReading {
  const s = solve(id, cfg, rows), out: Record<string, number> = {}
  s.m.filter(m => !m.calc || ['sumV', 'sumI', 'PL', 'eta', 'Z', 'phi', 'pf', 'P', 'Q', 'S'].includes(m.k)).forEach(m => { if (m.val !== null) out[m.k] = +m.val.toFixed(m.dp + 1) })
  return { n, mode: cfg.mode, in: { ...cfg.v }, out }
}

/* columns shown in the observation table */
export interface Col { k: string; label: string; unit: string; dp: number; src: 'in' | 'out' }
const ci = (k: string, label: string, unit: string, dp = 2): Col => ({ k, label, unit, dp, src: 'in' })
const co = (k: string, label: string, unit: string, dp = 2): Col => ({ k, label, unit, dp, src: 'out' })
export function columns(id: string): Col[] {
  switch (id) {
    case 'ck-kvl': return [ci('Vs', 'V_s', 'V', 1), co('V1', 'V₁', 'V'), co('V2', 'V₂', 'V'), co('sumV', 'V₁+V₂', 'V'), co('I1', 'I₁', 'mA'), co('I2', 'I₂', 'mA'), co('I3', 'I₃', 'mA'), co('sumI', 'I₂+I₃', 'mA')]
    case 'ck-thevenin': return [ci('R3', 'R_L', 'kΩ'), ci('load', 'A–B', ''), co('VAB', 'V_AB', 'V', 3), co('IL', 'I_L', 'mA', 3)]
    case 'ck-norton': return [ci('R3', 'R_L', 'kΩ'), ci('load', 'A–B', ''), co('VAB', 'V_AB', 'V', 3), co('IL', 'I_L', 'mA', 3)]
    case 'ck-super': return [ci('V1', 'V₁', 'V', 1), ci('V2', 'V₂', 'V', 1), co('I1', 'I₁', 'mA', 3), co('I2', 'I₂', 'mA', 3), co('I3', 'I₃', 'mA', 3), co('V3', 'V₃', 'V', 3)]
    case 'ck-mpt': return [ci('RL', 'R_L', 'kΩ', 1), co('IL', 'I_L', 'mA', 3), co('VL', 'V_L', 'V', 3), co('PL', 'P_L', 'mW', 3), co('eta', 'η', '%', 1)]
    case 'ck-rlc': return [ci('f', 'f', 'Hz', 0), co('I', 'I', 'mA'), co('VR', 'V_R', 'V'), co('VL', 'V_L', 'V'), co('VC', 'V_C', 'V'), co('Z', 'Z', 'Ω', 1), co('phi', 'φ', '°', 1)]
    case 'ck-acpower': return [ci('C', 'C', 'µF', 1), co('I', 'I', 'A', 3), co('IL', 'I_L', 'A', 3), co('IC', 'I_C', 'A', 3), co('P', 'P', 'W', 1), co('Q', 'Q', 'VAR', 1), co('S', 'S', 'VA', 1), co('pf', 'cos φ', '', 3)]
    case 'ck-res': return [ci('f', 'f', 'Hz', 0), co('I', 'I', 'mA'), co('Z', 'Z', 'Ω', 1), co('phi', 'φ', '°', 1)]
    default: return [co('t', 't', 'ms', 1), co('vc', 'v', 'V', 3), co('i', 'i', 'mA', 3), co('vr', 'v_R', 'V', 3)]
  }
}
export const LOAD_SHORT = ['R_L', 'Open', 'Short']

/* ─────────── charts ─────────── */
export interface Bar { label: string; value: number | null; color: string }
export interface Vec { label: string; x: number; y: number; from?: [number, number]; color: string }
export type CGraph = ({ kind: 'line' } & Graph) | { kind: 'bar'; title: string; y: string; bars: Bar[]; note?: string } | { kind: 'vec'; title: string; vecs: Vec[]; note?: string; unit: string }
const BL = '#3b82f6', OR = '#ff8a3d', GR = '#4ade80', CY = '#38bdf8', VI = '#c084fc', GREY = 'rgba(148,163,184,.55)'
const sweep = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
const logSweep = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a * (b / a) ** (i / n))

export function cgraphs(id: string, cfg: CCfg, rows: CReading[], on: boolean): CGraph[] {
  const v = cfg.v, s = solve(id, cfg, rows), g = (k: string) => s.m.find(m => m.k === k)?.val ?? null
  if (id === 'ck-kvl') return [
    { kind: 'bar', title: 'KVL: supply vs sum of drops', y: 'Voltage (V)', bars: [{ label: 'V_s', value: on ? v.Vs : null, color: BL }, { label: 'V₁', value: on ? g('V1') : null, color: CY }, { label: 'V₂', value: on ? g('V2') : null, color: VI }, { label: 'V₁+V₂', value: on ? g('sumV') : null, color: OR }] },
    { kind: 'bar', title: 'KCL: current into node = out', y: 'Current (mA)', bars: [{ label: 'I₁', value: on ? g('I1') : null, color: BL }, { label: 'I₂', value: on ? g('I2') : null, color: CY }, { label: 'I₃', value: on ? g('I3') : null, color: VI }, { label: 'I₂+I₃', value: on ? g('sumI') : null, color: OR }] },
  ]
  if (id === 'ck-thevenin' || id === 'ck-norton') {
    const o = lastOf(rows, r => r.mode === 'orig' && r.in.load === 0), e = lastOf(rows, r => r.mode === 'equiv' && (!o || Math.abs(r.in.R3 - o.in.R3) < 1e-9))
    const nm = id === 'ck-thevenin' ? 'Thevenin' : 'Norton'
    return [
      { kind: 'bar', title: 'Voltage across load (V_AB)', y: 'Voltage (V)', bars: [{ label: 'Original circuit', value: o ? o.out.VAB : null, color: BL }, { label: `${nm} equivalent`, value: e ? e.out.VAB : null, color: OR }], note: 'From your recorded readings with the load connected' },
      { kind: 'bar', title: 'Current through load (I_L)', y: 'Current (mA)', bars: [{ label: 'Original circuit', value: o ? o.out.IL : null, color: BL }, { label: `${nm} equivalent`, value: e ? e.out.IL : null, color: OR }] },
    ]
  }
  if (id === 'ck-super') {
    const pick = (m: string) => lastOf(rows, r => r.mode === m)
    const a = pick('v1'), b = pick('v2'), c = pick('both')
    const sum = (k: string) => (a && b ? a.out[k] + b.out[k] : null)
    return [
      { kind: 'bar', title: 'Current in R₃ (I₃)', y: 'Current (mA)', bars: [{ label: 'V₁ only', value: a?.out.I3 ?? null, color: CY }, { label: 'V₂ only', value: b?.out.I3 ?? null, color: VI }, { label: 'Sum', value: sum('I3'), color: OR }, { label: 'Both', value: c?.out.I3 ?? null, color: BL }], note: 'From your recorded readings' },
      { kind: 'bar', title: 'Voltage across R₃ (V₃)', y: 'Voltage (V)', bars: [{ label: 'V₁ only', value: a?.out.V3 ?? null, color: CY }, { label: 'V₂ only', value: b?.out.V3 ?? null, color: VI }, { label: 'Sum', value: sum('V3'), color: OR }, { label: 'Both', value: c?.out.V3 ?? null, color: BL }] },
    ]
  }
  if (id === 'ck-mpt') {
    const xs = sweep(0.1, 10, 60), rs = rows
    return [
      { kind: 'line', title: 'Load power vs Load resistance', x: 'R_L (kΩ)', y: 'P_L (mW)', series: [{ label: 'Theory', color: GREY, dashed: true, pts: xs.map(R => [R, (v.Vs ** 2 * R) / (v.Rs + R) ** 2]) }, { label: 'Your readings', color: OR, dots: true, pts: rs.map(r => [r.in.RL, r.out.PL]) }] },
      { kind: 'line', title: 'Efficiency vs Load resistance', x: 'R_L (kΩ)', y: 'η (%)', series: [{ label: 'Theory', color: GREY, dashed: true, pts: xs.map(R => [R, (R / (v.Rs + R)) * 100]) }, { label: 'Your readings', color: GR, dots: true, pts: rs.map(r => [r.in.RL, r.out.eta]) }] },
    ]
  }
  if (id === 'ck-rlc') {
    const I = (g('I') ?? 0) / 1000, ph = ((g('phi') ?? 0) * Math.PI) / 180
    const VR = I * v.R, VL = I * xl(v.f, v.L), VC = I * xc(v.f, v.C)
    const T = 1 / v.f, ts = sweep(0, 2 * T, 120), Vp = v.V * Math.SQRT2, Ip = (g('I') ?? 0) * Math.SQRT2
    return [
      { kind: 'vec', title: 'Phasor diagram (current as reference)', unit: 'V', vecs: on ? [{ label: 'V_R', x: VR, y: 0, color: CY }, { label: 'V_L', x: 0, y: VL, from: [VR, 0], color: GR }, { label: 'V_C', x: 0, y: -VC, from: [VR, VL], color: VI }, { label: 'V', x: VR, y: VL - VC, color: OR }] : [], note: on ? `φ = ${(ph * 180 / Math.PI).toFixed(1)}° ${ph > 0.002 ? '(inductive, current lags)' : ph < -0.002 ? '(capacitive, current leads)' : '(resistive — resonance)'}` : 'Run the simulation to draw the phasors' },
      { kind: 'line', title: 'Voltage & current waveforms', x: 'Time (ms)', y: 'v (V) · i (mA)', series: on ? [{ label: 'v(t)', color: OR, pts: ts.map(t => [t * 1000, Vp * Math.sin(TAU * v.f * t)]) }, { label: 'i(t) mA', color: CY, pts: ts.map(t => [t * 1000, Ip * Math.sin(TAU * v.f * t - ph)]) }] : [] },
    ]
  }
  if (id === 'ck-acpower') {
    const P = g('P') ?? 0, Q = g('Q') ?? 0, cs = sweep(0, 100, 50)
    const pfAt = (C: number) => { const s2 = solve(id, { ...cfg, v: { ...v, C } }); return s2.m.find(m => m.k === 'pf')!.val! }
    const iAt = (C: number) => solve(id, { ...cfg, v: { ...v, C } }).m.find(m => m.k === 'I')!.val!
    return [
      { kind: 'vec', title: 'Power triangle', unit: 'W / VAR', vecs: on ? [{ label: 'P', x: P, y: 0, color: CY }, { label: 'Q', x: 0, y: Q, from: [P, 0], color: GR }, { label: 'S', x: P, y: Q, color: OR }] : [], note: on ? `S = ${(g('S') ?? 0).toFixed(0)} VA, pf = ${(g('pf') ?? 0).toFixed(3)}` : 'Run the simulation to draw the triangle' },
      { kind: 'line', title: 'Power factor & current vs C', x: 'Capacitor C (µF)', y: 'cos φ · I (A)', series: [{ label: 'pf (theory)', color: GREY, dashed: true, pts: cs.map(C => [C, pfAt(C)]) }, { label: 'I (theory)', color: 'rgba(56,189,248,.45)', dashed: true, pts: cs.map(C => [C, iAt(C)]) }, { label: 'pf (yours)', color: OR, dots: true, pts: rows.map(r => [r.in.C, r.out.pf]) }, { label: 'I (yours)', color: CY, dots: true, pts: rows.map(r => [r.in.C, r.out.I]) }] },
    ]
  }
  if (id === 'ck-res') {
    const { f0 } = resonance(v, cfg.mode), fs = logSweep(50, 2000, 120), rs = rows.filter(r => r.mode === cfg.mode)
    return [
      { kind: 'line', title: `Current vs Frequency (${cfg.mode})`, x: 'Frequency (Hz)', y: 'I (mA)', note: `Theoretical f₀ = ${f0.toFixed(1)} Hz`, series: [{ label: 'Theory', color: GREY, dashed: true, pts: fs.map(f => [f, resAt(v, cfg.mode, f).I]) }, { label: 'Your readings', color: OR, dots: true, pts: rs.map(r => [r.in.f, r.out.I]) }] },
      { kind: 'line', title: 'Phase angle vs Frequency', x: 'Frequency (Hz)', y: 'φ (°)', series: [{ label: 'Theory', color: GREY, dashed: true, pts: fs.map(f => [f, resAt(v, cfg.mode, f).phi]) }, { label: 'Your readings', color: GR, dots: true, pts: rs.map(r => [r.in.f, r.out.phi]) }] },
    ]
  }
  const T = trWindow(v, cfg.mode), ts = sweep(0, T, 160), rs = rows.filter(r => r.mode === cfg.mode)
  const vl = cfg.mode === 'rl' ? 'v_L(t)' : 'v_C(t)'
  return [
    { kind: 'line', title: `${vl} after the switch closes`, x: 't (ms)', y: 'Voltage (V)', series: [{ label: 'Theory', color: GREY, dashed: true, pts: on ? ts.map(t => [t, transient(v, cfg.mode, t).vc]) : [] }, { label: 'Your readings', color: OR, dots: true, pts: rs.map(r => [r.out.t, r.out.vc]) }, ...(on ? [{ label: 'Now', color: '#fde047', dots: true, pts: [[v.t, transient(v, cfg.mode, v.t).vc]] as [number, number][] }] : [])] },
    { kind: 'line', title: 'Current i(t)', x: 't (ms)', y: 'i (mA)', series: [{ label: 'Theory', color: GREY, dashed: true, pts: on ? ts.map(t => [t, transient(v, cfg.mode, t).i]) : [] }, { label: 'Your readings', color: CY, dots: true, pts: rs.map(r => [r.out.t, r.out.i]) }] },
  ]
}

/* ─────────── calculations ─────────── */
export interface CAnswer { k: string; label: string; unit: string; value: number; tol: number; steps: string[] }
const fx = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '—')
export function answerOk(a: CAnswer, s: string | undefined) {
  if (!s || !s.trim()) return null
  const x = parseFloat(s.replace(/[^0-9eE.+-]/g, ''))
  if (!Number.isFinite(x)) return false
  return Math.abs(x - a.value) <= Math.max(Math.abs(a.value) * a.tol, 1e-6)
}
/* the values the calculation is based on: the last recorded reading's settings, else the current settings */
export function calcBasis(cfg: CCfg, rows: CReading[]) { const r = rows[rows.length - 1]; return r ? { ...cfg.v, ...r.in } : cfg.v }
export function calcs(id: string, cfg: CCfg, rows: CReading[]): { basis: string; answers: CAnswer[] } {
  const v = calcBasis(cfg, rows), A = (k: string, label: string, unit: string, value: number, steps: string[], tol = 0.02): CAnswer => ({ k, label, unit, value, tol, steps })
  if (id === 'ck-kvl') {
    const Rp = par(v.R2, v.R3), I1 = v.Vs / (v.R1 + Rp), V2 = I1 * Rp
    return { basis: `V_s = ${v.Vs} V, R₁ = ${v.R1} kΩ, R₂ = ${v.R2} kΩ, R₃ = ${v.R3} kΩ`, answers: [
      A('Rp', 'R₂ ∥ R₃', 'kΩ', Rp, [`R₂∥R₃ = R₂R₃/(R₂+R₃) = ${v.R2}×${v.R3}/(${v.R2}+${v.R3}) = ${fx(Rp, 3)} kΩ`]),
      A('I1', 'Supply current I₁', 'mA', I1, [`R_total = R₁ + R₂∥R₃ = ${v.R1} + ${fx(Rp, 3)} = ${fx(v.R1 + Rp, 3)} kΩ`, `I₁ = V_s / R_total = ${v.Vs} / ${fx(v.R1 + Rp, 3)} = ${fx(I1, 3)} mA`]),
      A('V2', 'Voltage V₂ across R₂ ∥ R₃', 'V', V2, [`V₂ = I₁ × (R₂∥R₃) = ${fx(I1, 3)} × ${fx(Rp, 3)} = ${fx(V2, 3)} V`, `Check: V₁ + V₂ = ${fx(I1 * v.R1, 3)} + ${fx(V2, 3)} = ${v.Vs} V (KVL)`]),
      A('I2', 'Current I₂ in R₂', 'mA', V2 / v.R2, [`I₂ = V₂ / R₂ = ${fx(V2, 3)} / ${v.R2} = ${fx(V2 / v.R2, 3)} mA`, `I₃ = V₂ / R₃ = ${fx(V2 / v.R3, 3)} mA, and I₂ + I₃ = ${fx(I1, 3)} mA = I₁ (KCL)`]),
    ] }
  }
  if (id === 'ck-thevenin' || id === 'ck-norton') {
    const { Vth, Rth, Isc } = thvOrig(v), IL = Vth / (Rth + v.R3)
    const th = id === 'ck-thevenin'
    return { basis: `V_s = ${v.Vs} V, R₁ = ${v.R1} kΩ, R₂ = ${v.R2} kΩ, R_L = R₃ = ${v.R3} kΩ`, answers: [
      th ? A('Vth', 'Thevenin voltage V_th', 'V', Vth, [`Remove the load; R₁ and R₂ form a divider`, `V_th = V_s × R₂/(R₁+R₂) = ${v.Vs} × ${v.R2}/${fx(v.R1 + v.R2, 2)} = ${fx(Vth, 3)} V`])
        : A('In', 'Norton current I_N', 'mA', Isc, [`Short A–B; R₂ is shorted out`, `I_N = V_s / R₁ = ${v.Vs} / ${v.R1} = ${fx(Isc, 3)} mA`]),
      A('Rth', th ? 'Thevenin resistance R_th' : 'Norton resistance R_N', 'kΩ', Rth, ['Replace V_s by a short circuit and look into A–B', `R = R₁ ∥ R₂ = ${v.R1}×${v.R2}/(${v.R1}+${v.R2}) = ${fx(Rth, 3)} kΩ`]),
      A('IL', 'Load current I_L', 'mA', IL, th ? [`I_L = V_th / (R_th + R_L) = ${fx(Vth, 3)} / (${fx(Rth, 3)} + ${v.R3}) = ${fx(IL, 3)} mA`] : [`Current divider: I_L = I_N × R_N/(R_N + R_L) = ${fx(Isc, 3)} × ${fx(Rth, 3)}/${fx(Rth + v.R3, 3)} = ${fx(IL, 3)} mA`]),
      A('VL', 'Load voltage V_AB', 'V', IL * v.R3, [`V_AB = I_L × R_L = ${fx(IL, 3)} × ${v.R3} = ${fx(IL * v.R3, 3)} V`]),
    ] }
  }
  if (id === 'ck-super') {
    const G = 1 / v.R1 + 1 / v.R2 + 1 / v.R3, a = (v.V1 / v.R1) / G / v.R3, b = (v.V2 / v.R2) / G / v.R3
    return { basis: `V₁ = ${v.V1} V, V₂ = ${v.V2} V, R₁ = ${v.R1} kΩ, R₂ = ${v.R2} kΩ, R₃ = ${v.R3} kΩ`, answers: [
      A('Ia', 'I₃ due to V₁ alone', 'mA', a, [`V₂ shorted: R₂ ∥ R₃ = ${fx(par(v.R2, v.R3), 3)} kΩ`, `Node voltage = V₁ × (R₂∥R₃)/(R₁ + R₂∥R₃) = ${fx(a * v.R3, 3)} V`, `I₃′ = ${fx(a * v.R3, 3)} / ${v.R3} = ${fx(a, 3)} mA`]),
      A('Ib', 'I₃ due to V₂ alone', 'mA', b, [`V₁ shorted: R₁ ∥ R₃ = ${fx(par(v.R1, v.R3), 3)} kΩ`, `Node voltage = V₂ × (R₁∥R₃)/(R₂ + R₁∥R₃) = ${fx(b * v.R3, 3)} V`, `I₃″ = ${fx(b * v.R3, 3)} / ${v.R3} = ${fx(b, 3)} mA`]),
      A('It', 'Total I₃ (both sources)', 'mA', a + b, [`I₃ = I₃′ + I₃″ = ${fx(a, 3)} + ${fx(b, 3)} = ${fx(a + b, 3)} mA`]),
    ] }
  }
  if (id === 'ck-mpt') {
    const Pm = v.Vs ** 2 / (4 * v.Rs)
    return { basis: `V_s = ${v.Vs} V, R_s = ${v.Rs} kΩ`, answers: [
      A('RL', 'Load for maximum power R_L', 'kΩ', v.Rs, ['Maximum power is transferred when R_L = R_s', `R_L = ${v.Rs} kΩ`]),
      A('Pm', 'Maximum power P_max', 'mW', Pm, [`P_max = V_s² / (4R_s) = ${v.Vs}² / (4 × ${v.Rs}) = ${fx(Pm, 3)} mW`]),
      A('eta', 'Efficiency at maximum power', '%', 50, ['η = R_L / (R_s + R_L) = R_s / 2R_s = 50 %'], 0.01),
    ] }
  }
  if (id === 'ck-rlc') {
    const XL = xl(v.f, v.L), XC = xc(v.f, v.C), Z = Math.hypot(v.R, XL - XC), phi = (Math.atan2(XL - XC, v.R) * 180) / Math.PI
    return { basis: `V = ${v.V} V, f = ${v.f} Hz, R = ${v.R} Ω, L = ${v.L} mH, C = ${v.C} µF`, answers: [
      A('XL', 'Inductive reactance X_L', 'Ω', XL, [`X_L = 2πfL = 2π × ${v.f} × ${v.L / 1000} = ${fx(XL, 2)} Ω`]),
      A('XC', 'Capacitive reactance X_C', 'Ω', XC, [`X_C = 1 / (2πfC) = 1 / (2π × ${v.f} × ${v.C}×10⁻⁶) = ${fx(XC, 2)} Ω`]),
      A('Z', 'Impedance Z', 'Ω', Z, [`Z = √(R² + (X_L − X_C)²) = √(${v.R}² + ${fx(XL - XC, 2)}²) = ${fx(Z, 2)} Ω`]),
      A('I', 'Current I', 'mA', (v.V / Z) * 1000, [`I = V / Z = ${v.V} / ${fx(Z, 2)} = ${fx((v.V / Z) * 1000, 2)} mA`]),
      A('phi', 'Phase angle φ', '°', phi, [`φ = tan⁻¹((X_L − X_C)/R) = tan⁻¹(${fx(XL - XC, 2)}/${v.R}) = ${fx(phi, 2)}° (${phi >= 0 ? 'lagging' : 'leading'})`], 0.03),
    ] }
  }
  if (id === 'ck-acpower') {
    const XL = xl(50, v.L), Z = Math.hypot(v.R, XL), I = v.V / Z, P = I * I * v.R, Q = I * I * XL, pf = v.R / Z, C = (Q / (v.V ** 2 * TAU * 50)) * 1e6
    return { basis: `V = ${v.V} V, 50 Hz, R = ${v.R} Ω, L = ${v.L} mH (load alone, no capacitor)`, answers: [
      A('P', 'Real power of the load P', 'W', P, [`X_L = 2π × 50 × ${v.L / 1000} = ${fx(XL, 2)} Ω,  Z = √(R² + X_L²) = ${fx(Z, 2)} Ω`, `I = V/Z = ${fx(I, 3)} A,  P = I²R = ${fx(P, 1)} W`]),
      A('Q', 'Reactive power Q', 'VAR', Q, [`Q = I²X_L = ${fx(I, 3)}² × ${fx(XL, 2)} = ${fx(Q, 1)} VAR`]),
      A('pf', 'Load power factor', '', pf, [`cos φ = R/Z = ${v.R}/${fx(Z, 2)} = ${fx(pf, 3)} lagging`]),
      A('C', 'Capacitor for unity power factor', 'µF', C, ['The capacitor must supply all of Q: V²·ωC = Q', `C = Q / (V² · 2πf) = ${fx(Q, 1)} / (${v.V}² × 314.16) = ${fx(C, 2)} µF`], 0.03),
    ] }
  }
  if (id === 'ck-res') {
    const { f0, Q, BW } = resonance(v, cfg.mode), ser = cfg.mode === 'series'
    return { basis: `${ser ? 'Series' : 'Parallel'} circuit: R = ${v.R} Ω, L = ${v.L} mH, C = ${v.C} µF, V = ${v.V} V`, answers: [
      A('f0', 'Resonant frequency f₀', 'Hz', f0, [`f₀ = 1 / (2π√(LC)) = 1 / (2π√(${v.L / 1000} × ${v.C}×10⁻⁶)) = ${fx(f0, 1)} Hz`]),
      A('Q', 'Quality factor Q', '', Q, ser ? [`Q = (1/R)√(L/C) = (1/${v.R}) × √(${v.L / 1000}/${v.C}×10⁻⁶) = ${fx(Q, 2)}`] : [`Q = R√(C/L) = ${v.R} × √(${v.C}×10⁻⁶/${v.L / 1000}) = ${fx(Q, 2)}`], 0.03),
      A('BW', 'Bandwidth', 'Hz', BW, [`BW = f₀ / Q = ${fx(f0, 1)} / ${fx(Q, 2)} = ${fx(BW, 1)} Hz`], 0.03),
      A('I0', ser ? 'Current at resonance (maximum)' : 'Current at resonance (minimum)', 'mA', (v.V / v.R) * 1000, [ser ? `At f₀, X_L = X_C so Z = R: I₀ = V/R = ${v.V}/${v.R} = ${fx((v.V / v.R) * 1000, 2)} mA` : `At f₀ the L and C currents cancel so Z = R: I₀ = V/R = ${fx((v.V / v.R) * 1000, 2)} mA`]),
    ] }
  }
  const m = cfg.mode
  if (m === 'rc' || m === 'rl') {
    const tau = m === 'rc' ? (v.R * v.C) / 1000 : v.L / v.R
    return { basis: `${m.toUpperCase()} circuit: V_s = ${v.Vs} V, R = ${v.R} Ω, ${m === 'rc' ? `C = ${v.C} µF` : `L = ${v.L} mH`}`, answers: [
      A('tau', 'Time constant τ', 'ms', tau, [m === 'rc' ? `τ = RC = ${v.R} × ${v.C}×10⁻⁶ = ${fx(tau, 2)} ms` : `τ = L/R = ${v.L / 1000} / ${v.R} = ${fx(tau, 3)} ms`]),
      A('vt', m === 'rc' ? 'v_C at t = τ' : 'i at t = τ', m === 'rc' ? 'V' : 'mA', m === 'rc' ? v.Vs * (1 - Math.exp(-1)) : (v.Vs / v.R) * (1 - Math.exp(-1)) * 1000, [m === 'rc' ? `v_C(τ) = V_s(1 − e⁻¹) = 0.632 × ${v.Vs} = ${fx(v.Vs * 0.632, 3)} V` : `i(τ) = (V_s/R)(1 − e⁻¹) = 0.632 × ${fx((v.Vs / v.R) * 1000, 2)} = ${fx((v.Vs / v.R) * 632, 3)} mA`]),
      A('t5', 'Time to reach steady state (≈ 5τ)', 'ms', 5 * tau, [`5τ = 5 × ${fx(tau, 3)} = ${fx(5 * tau, 2)} ms (the response is then within 0.7 % of its final value)`], 0.03),
    ] }
  }
  const L = v.L / 1000, C = v.C / 1e6, wn = 1 / Math.sqrt(L * C), z = (v.R / 2) * Math.sqrt(C / L)
  const ans = [
    A('wn', 'Natural frequency ωₙ', 'rad/s', wn, [`ωₙ = 1/√(LC) = 1/√(${L} × ${v.C}×10⁻⁶) = ${fx(wn, 1)} rad/s`]),
    A('z', 'Damping ratio ζ', '', z, [`ζ = (R/2)√(C/L) = (${v.R}/2) × √(${v.C}×10⁻⁶/${L}) = ${fx(z, 3)} → ${z < 1 ? 'under-damped' : z > 1 ? 'over-damped' : 'critically damped'}`], 0.03),
  ]
  if (z < 1) { const Mp = 100 * Math.exp((-z * Math.PI) / Math.sqrt(1 - z * z)); ans.push(A('Mp', 'Peak overshoot of v_C', '%', Mp, [`Mp = e^(−ζπ/√(1−ζ²)) × 100 = ${fx(Mp, 2)} %`], 0.04)) }
  return { basis: `Series RLC: V_s = ${v.Vs} V, R = ${v.R} Ω, L = ${v.L} mH, C = ${v.C} µF`, answers: ans }
}

/* ─────────── objectives & conclusion ─────────── */
export interface CCheck { label: string; ok: boolean }
export function cchecks(id: string, cfg: CCfg, rows: CReading[], answers: Record<string, string>, revealed: string[]): { list: CCheck[]; verdict: { ok: boolean; text: string } | null } {
  const as = calcs(id, cfg, rows).answers
  const right = as.filter(a => answerOk(a, answers[a.k]) && !revealed.includes(a.k)).length
  const calcCheck: CCheck = { label: `Work out the calculations yourself (${right}/${as.length})`, ok: rows.length > 0 && right === as.length }
  const close = (a: number, b: number, tol = 0.02) => Math.abs(a - b) <= Math.max(Math.abs(b) * tol, 1e-4)
  if (id === 'ck-kvl') {
    const vs = new Set(rows.map(r => r.in.Vs)).size
    const kvl = rows.length > 0 && rows.every(r => close(r.out.sumV, r.in.Vs, 0.01)), kcl = rows.length > 0 && rows.every(r => close(r.out.sumI, r.out.I1, 0.01))
    return { list: [{ label: 'Record readings at 3 or more supply voltages', ok: vs >= 3 }, { label: 'KVL: V₁ + V₂ = V_s in every reading', ok: vs >= 1 && kvl }, { label: 'KCL: I₂ + I₃ = I₁ in every reading', ok: vs >= 1 && kcl }, calcCheck],
      verdict: vs >= 3 && kvl && kcl ? { ok: true, text: "KVL and KCL are verified. The drops add up to the supply, and the currents into the node equal the currents out." } : null }
  }
  if (id === 'ck-thevenin' || id === 'ck-norton') {
    const th = id === 'ck-thevenin', me = measuredEquiv(rows)
    const o = lastOf(rows, r => r.mode === 'orig' && r.in.load === 0), e = o ? lastOf(rows, r => r.mode === 'equiv' && Math.abs(r.in.R3 - o.in.R3) < 1e-9) : null
    const match = !!(o && e && close(e.out.IL, o.out.IL, 0.02))
    return { list: [
      { label: 'Measure the load current in the original circuit', ok: !!o },
      { label: `Measure the open-circuit voltage${th ? ' (V_th)' : ''} and the short-circuit current${th ? '' : ' (I_N)'}`, ok: me.R !== null },
      { label: `Build the ${th ? 'Thevenin' : 'Norton'} equivalent and record I_L with the same load`, ok: !!e },
      { label: 'Load current matches the original within 2 %', ok: match }, calcCheck],
      verdict: match ? { ok: true, text: `${th ? "Thevenin's" : "Norton's"} theorem is verified. The load behaves the same in both circuits.` } : o && e ? { ok: false, text: `The load currents differ (${o.out.IL.toFixed(3)} vs ${e.out.IL.toFixed(3)} mA). Set the equivalent source and resistance to the values you measured.` } : null }
  }
  if (id === 'ck-super') {
    const a = lastOf(rows, r => r.mode === 'v1'), b = lastOf(rows, r => r.mode === 'v2'), c = lastOf(rows, r => r.mode === 'both')
    const same = !!(a && b && c && sameIn(a.in, c.in, ['V1', 'V2', 'R1', 'R2', 'R3']) && sameIn(b.in, c.in, ['V1', 'V2', 'R1', 'R2', 'R3']))
    const ok = same && close(a!.out.I3 + b!.out.I3, c!.out.I3, 0.01)
    return { list: [{ label: 'Record with both sources active', ok: !!c }, { label: 'Record with V₁ only (V₂ replaced by a short)', ok: !!a }, { label: 'Record with V₂ only (V₁ replaced by a short)', ok: !!b }, { label: 'I₃′ + I₃″ equals I₃ (same circuit values)', ok }, calcCheck],
      verdict: ok ? { ok: true, text: 'The superposition theorem is verified: the response to both sources equals the sum of the responses to each source acting alone.' } : a && b && c && !same ? { ok: false, text: 'Keep V₁, V₂ and the resistors the same in all three readings.' } : null }
  }
  if (id === 'ck-mpt') {
    const Rs = cfg.v.Rs, rs = rows.filter(r => Math.abs(r.in.Rs - Rs) < 1e-9 && Math.abs(r.in.Vs - cfg.v.Vs) < 1e-9)
    const best = rs.reduce<CReading | null>((m, r) => (!m || r.out.PL > m.out.PL ? r : m), null)
    const below = rs.some(r => r.in.RL < Rs * 0.8), above = rs.some(r => r.in.RL > Rs * 1.25)
    const ok = rs.length >= 6 && below && above && !!best && Math.abs(best.in.RL - Rs) <= Rs * 0.25
    return { list: [{ label: 'Record at least 6 readings for different R_L', ok: rs.length >= 6 }, { label: 'Cover R_L both below and above R_s', ok: below && above }, { label: 'Find the peak of P_L from your readings', ok }, calcCheck],
      verdict: ok ? { ok: true, text: `Maximum power (${best!.out.PL.toFixed(2)} mW) was transferred at R_L = ${best!.in.RL} kΩ ≈ R_s. The theorem is verified; efficiency at that point is 50 %.` } : null }
  }
  if (id === 'ck-rlc') {
    const ind = rows.some(r => r.out.phi > 2), cap = rows.some(r => r.out.phi < -2), res = rows.some(r => Math.abs(r.out.phi) <= 5)
    return { list: [{ label: 'Record a reading where the circuit is capacitive (φ < 0)', ok: cap }, { label: 'Record a reading where the circuit is inductive (φ > 0)', ok: ind }, { label: 'Find the frequency where V_L ≈ V_C (φ ≈ 0)', ok: res }, calcCheck],
      verdict: rows.length ? { ok: true, text: `V ≠ V_R + V_L + V_C arithmetically, but V = √(V_R² + (V_L − V_C)²): the voltages add as phasors. Example: ${(() => { const r = rows[rows.length - 1]; return `${r.out.VR.toFixed(2)} + ${r.out.VL.toFixed(2)} + ${r.out.VC.toFixed(2)} ≠ ${r.in.V} V` })()}.` } : null }
  }
  if (id === 'ck-acpower') {
    const raw = rows.find(r => r.in.C === 0), corr = rows.find(r => r.in.C > 0 && r.out.pf >= 0.95 && r.out.Q >= -1)
    const ok = !!raw && !!corr && corr.out.I < raw.out.I && Math.abs(corr.out.P - raw.out.P) < raw.out.P * 0.01
    return { list: [{ label: 'Record the load alone (C = 0)', ok: !!raw }, { label: 'Add a capacitor that raises the power factor to 0.95 lagging or better', ok: !!corr }, { label: 'Real power stays the same while the supply current falls', ok }, calcCheck],
      verdict: ok ? { ok: true, text: `Power factor improved from ${raw!.out.pf.toFixed(3)} to ${corr!.out.pf.toFixed(3)}: the supply current fell from ${raw!.out.I.toFixed(2)} A to ${corr!.out.I.toFixed(2)} A for the same ${raw!.out.P.toFixed(0)} W.` } : null }
  }
  if (id === 'ck-res') {
    const out: CCheck[] = [], { f0 } = resonance(cfg.v, cfg.mode)
    const rs = rows.filter(r => r.mode === cfg.mode && sameIn(r.in, cfg.v, ['R', 'L', 'C']))
    const below = rs.filter(r => r.in.f < f0 * 0.95).length, above = rs.filter(r => r.in.f > f0 * 1.05).length
    const ext = rs.reduce<CReading | null>((m, r) => (!m || (cfg.mode === 'series' ? r.out.I > m.out.I : r.out.I < m.out.I) ? r : m), null)
    const found = !!ext && Math.abs(ext.in.f - f0) <= f0 * 0.05 && below >= 3 && above >= 3
    out.push({ label: `Record 8 or more readings (${rs.length} so far for these values)`, ok: rs.length >= 8 }, { label: 'At least 3 readings below and 3 above f₀', ok: below >= 3 && above >= 3 }, { label: `Locate the current ${cfg.mode === 'series' ? 'maximum' : 'minimum'} within 5 % of f₀`, ok: found }, calcCheck)
    return { list: out, verdict: found ? { ok: true, text: `Resonance observed at about ${ext!.in.f} Hz (theory ${f0.toFixed(1)} Hz). The current is ${cfg.mode === 'series' ? 'maximum' : 'minimum'} and the circuit is purely resistive there (φ ≈ 0).` } : null }
  }
  const rs = rows.filter(r => r.mode === cfg.mode), T = trWindow(cfg.v, cfg.mode)
  const spread = rs.length >= 6 && rs.some(r => r.out.t <= T * 0.1) && rs.some(r => r.out.t >= T * 0.8)
  const out: CCheck[] = [{ label: 'Record 6 or more readings', ok: rs.length >= 6 }, { label: 'Cover the response from the start to steady state', ok: spread }]
  if (cfg.mode !== 'rlc') {
    const tau = cfg.mode === 'rc' ? (cfg.v.R * cfg.v.C) / 1000 : cfg.v.L / cfg.v.R
    const at = rs.find(r => Math.abs(r.out.t - tau) <= tau * 0.05)
    out.push({ label: 'Take a reading at t = τ', ok: !!at }, calcCheck)
    return { list: out, verdict: at && spread ? { ok: true, text: `At t = τ = ${tau.toFixed(2)} ms the ${cfg.mode === 'rc' ? 'capacitor voltage' : 'inductor current'} reached ${(cfg.mode === 'rc' ? (at.out.vc / cfg.v.Vs) : (at.out.i / ((cfg.v.Vs / cfg.v.R) * 1000))) * 100 > 0 ? (((cfg.mode === 'rc' ? at.out.vc / cfg.v.Vs : at.out.i / ((cfg.v.Vs / cfg.v.R) * 1000))) * 100).toFixed(1) : '—'} % of its final value (theory 63.2 %).` } : null }
  }
  const peak = rs.reduce((m, r) => Math.max(m, r.out.vc), 0)
  out.push({ label: 'Capture the peak of v_C', ok: rs.length >= 3 && peak > 0 }, calcCheck)
  return { list: out, verdict: spread ? { ok: true, text: peak > cfg.v.Vs * 1.005 ? `The response overshot to ${peak.toFixed(2)} V (${(((peak - cfg.v.Vs) / cfg.v.Vs) * 100).toFixed(1)} % above V_s): the circuit is under-damped.` : 'No overshoot was recorded: the circuit is critically or over-damped.' } : null }
}
