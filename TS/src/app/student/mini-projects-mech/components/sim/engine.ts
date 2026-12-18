/* Machine Simulation Lab — drive-train solver.
   A train is an ordered list of elements; each one is joined to the previous element by
   - 'motor' : the first element, keyed to the motor shaft
   - 'mesh'  : a gear meshing with the previous gear (n₂ = −n₁ Z₁/Z₂)
   - 'shaft' : mounted on the same shaft as the previous element (compound train)
   - 'belt'  : a pulley belted to the previous pulley (n₂ = n₁ D₁/D₂, same direction)
   Steady state comes from power flow with per-joint efficiencies; the start-up transient integrates
   the shaft dynamics with a linearised induction-motor torque–speed curve. */

export type Rel = 'motor' | 'mesh' | 'shaft' | 'belt'
export interface Elem { id: string; kind: 'gear' | 'pulley'; size: number; rel: Rel }
export type BearingType = 'ball' | 'roller' | 'plain'
export type CouplingType = 'rigid' | 'flexible' | 'none'
export interface SimConfig {
  motorRpm: number; motorKW: number; module: number
  bearing: BearingType; coupling: CouplingType
  loadTorque: number
  loadInertia?: number // driven-machine inertia at the output shaft, kg·m²
  elems: Elem[]
}
export const ETA = { mesh: 0.98, belt: 0.955, bearing: { ball: 0.995, roller: 0.99, plain: 0.97 }, coupling: { rigid: 0.998, flexible: 0.99, none: 1 } }
export const BEARING_LABEL: Record<BearingType, string> = { ball: 'Deep-groove ball (η 99.5 %)', roller: 'Taper roller (η 99 %)', plain: 'Plain bush (η 97 %)' }
export const COUPLING_LABEL: Record<CouplingType, string> = { rigid: 'Rigid coupling (η 99.8 %)', flexible: 'Flexible jaw coupling (η 99 %)', none: 'Direct mount (no coupling)' }

export interface ElemState {
  id: string; kind: 'gear' | 'pulley'; size: number; rel: Rel; index: number; label: string
  shaft: number; rpm: number; dir: 1 | -1; r: number; x: number; y: number
  powerKW: number; torque: number; ratioFromMotor: number
}
export interface Solution {
  errors: string[]
  states: ElemState[]
  shafts: { index: number; rpm: number; torque: number; powerKW: number; x: number }[]
  ratio: number; outRpm: number; outDir: 1 | -1
  eta: number
  ratedOutTorque: number; ratedOutKW: number
  outTorque: number; outKW: number; inKW: number
  motorTorqueRated: number; motorTorque: number; motorLoadPct: number
  overload: boolean; requiredKW: number
  slipRpm: number
  meshes: number; belts: number
  Jeq: number
}

const PI = Math.PI
const toW = (rpm: number) => (Math.abs(rpm) * 2 * PI) / 60

export function radiusOf(e: { kind: 'gear' | 'pulley'; size: number }, module: number) { return e.kind === 'gear' ? (module * e.size) / 2 : e.size / 2 }

export function solve(cfg: SimConfig): Solution {
  const errors: string[] = []
  const N = Math.max(1, cfg.motorRpm), P = Math.max(0.01, cfg.motorKW)
  const states: ElemState[] = []
  let shaft = 0, rpm = N, x = 0, eta = ETA.coupling[cfg.coupling] * ETA.bearing[cfg.bearing]
  let meshes = 0, belts = 0
  const shaftEta: number[] = [eta]
  let gN = 0, pN = 0
  cfg.elems.forEach((e, i) => {
    const prev = states[i - 1]
    const r = radiusOf(e, cfg.module)
    if (i === 0 && e.rel !== 'motor') errors.push('The first element must be on the motor shaft.')
    if (i > 0 && e.rel === 'motor') errors.push(`${e.kind === 'gear' ? 'Gear' : 'Pulley'} ${i + 1} can't also be on the motor shaft.`)
    if (e.rel === 'mesh') {
      if (!prev || prev.kind !== 'gear' || e.kind !== 'gear') errors.push('A gear can only mesh with another gear.')
      else { shaft++; rpm = -rpm * (prev.size / e.size); x = prev.x + prev.r + r; meshes++; eta *= ETA.mesh * ETA.bearing[cfg.bearing]; shaftEta[shaft] = eta }
    } else if (e.rel === 'belt') {
      if (!prev || prev.kind !== 'pulley' || e.kind !== 'pulley') errors.push('A belt joins two pulleys.')
      else { shaft++; rpm = rpm * (prev.size / e.size); x = prev.x + Math.max(prev.r + r + 70, 2.1 * (prev.r + r)); belts++; eta *= ETA.belt * ETA.bearing[cfg.bearing]; shaftEta[shaft] = eta }
    } else if (e.rel === 'shaft' && prev) { x = prev.x }
    if (e.kind === 'gear' && e.size < 8) errors.push(`Gear ${i + 1} needs at least 8 teeth (undercutting).`)
    const label = e.kind === 'gear' ? `Gear ${++gN}` : `Pulley ${++pN}`
    states.push({ id: e.id, kind: e.kind, size: e.size, rel: e.rel, index: i, label, shaft, rpm, dir: rpm >= 0 ? 1 : -1, r, x, y: 0, powerKW: 0, torque: 0, ratioFromMotor: N / Math.abs(rpm) })
  })

  const last = states[states.length - 1]
  const outRpm = last ? Math.abs(last.rpm) : N
  const ratio = N / outRpm
  const ratedOutKW = P * eta
  const ratedOutTorque = (ratedOutKW * 1000) / toW(outRpm)
  const motorTorqueRated = (P * 1000) / toW(N)

  // operating point: rated capacity when there is no load; actual power flow when a load is set
  const overload = cfg.loadTorque > ratedOutTorque + 1e-9
  const loaded = cfg.loadTorque > 0
  const outTorque = loaded ? cfg.loadTorque : ratedOutTorque
  const outKW = loaded ? (cfg.loadTorque * toW(outRpm)) / 1000 : ratedOutKW
  const inKW = outKW / eta
  const requiredKW = loaded ? inKW : P
  const motorTorque = (inKW * 1000) / toW(N)

  // per-shaft power & torque along the train (power falls by each joint's efficiency)
  const shaftsMap = new Map<number, { index: number; rpm: number; torque: number; powerKW: number; x: number }>()
  for (const s of states) {
    const pk = inKW * (shaftEta[s.shaft] ?? eta)
    s.powerKW = pk; s.torque = (pk * 1000) / toW(s.rpm)
    if (!shaftsMap.has(s.shaft)) shaftsMap.set(s.shaft, { index: s.shaft, rpm: s.rpm, torque: s.torque, powerKW: pk, x: s.x })
  }

  // reflected inertia (steel discs, 20 mm face) + rotor estimate
  const Jdisc = (rmm: number, b = 0.02) => 0.5 * 7850 * PI * Math.pow(rmm / 1000, 4) * b
  const Jload = Math.max(0, cfg.loadInertia ?? 0.2) * Math.pow(outRpm / N, 2)
  const Jeq = 0.0025 * Math.max(0.3, P) + Jload + states.reduce((n, s) => n + Jdisc(s.r, s.kind === 'pulley' ? 0.024 : 0.02) * Math.pow(s.rpm / N, 2), 0)

  return {
    errors: Array.from(new Set(errors)), states, shafts: Array.from(shaftsMap.values()),
    ratio, outRpm, outDir: last ? last.dir : 1, eta,
    ratedOutTorque, ratedOutKW, outTorque, outKW, inKW,
    motorTorqueRated, motorTorque, motorLoadPct: (inKW / P) * 100,
    overload, requiredKW, slipRpm: loaded && !overload ? (0.04 * N * motorTorque) / motorTorqueRated : 0,
    meshes, belts, Jeq,
  }
}

/** One step of the start-up transient (motor shaft). Returns the new motor speed (rpm) and torque (N·m). */
export function stepMotor(sol: Solution, cfg: SimConfig, rpm: number, dt: number) {
  const w0 = toW(cfg.motorRpm), w = (rpm * 2 * PI) / 60
  const Tr = sol.motorTorqueRated
  const Tm = Math.max(0, Math.min(2.2 * Tr, (Tr * (w0 - w)) / (w0 * 0.04)))
  const ratioAbs = sol.ratio
  const Tload = cfg.loadTorque > 0 ? cfg.loadTorque / (ratioAbs * sol.eta) : 0
  const Tfric = 0.01 * Tr * Math.min(1, w / Math.max(1, w0))
  const a = (Tm - Tload - Tfric) / sol.Jeq
  const w2 = Math.max(0, w + a * dt)
  return { rpm: (w2 * 60) / (2 * PI), torque: Tm }
}

/* ─────────── presets ─────────── */
let n = 0
export const eid = () => `e${Date.now().toString(36)}${(n++).toString(36)}`
const g = (size: number, rel: Rel): Elem => ({ id: eid(), kind: 'gear', size, rel })
const p = (size: number, rel: Rel): Elem => ({ id: eid(), kind: 'pulley', size, rel })
const base: Omit<SimConfig, 'elems'> = { motorRpm: 1500, motorKW: 1.5, module: 3, bearing: 'ball', coupling: 'flexible', loadTorque: 0, loadInertia: 0.2 }
export function simStarter(expId: string): SimConfig {
  switch (expId) {
    case 'sim-simple': return { ...base, elems: [g(20, 'motor'), g(40, 'mesh')] }
    case 'sim-idler': return { ...base, motorKW: 1.57, elems: [g(20, 'motor'), g(40, 'mesh'), g(20, 'mesh')] }
    case 'sim-compound': return { ...base, motorRpm: 1440, elems: [g(20, 'motor'), g(60, 'mesh')] }
    case 'sim-belt': return { ...base, motorRpm: 1440, elems: [p(100, 'motor')] }
    case 'sim-load': return { ...base, motorRpm: 1440, motorKW: 0.75, loadTorque: 40, elems: [g(20, 'motor'), g(60, 'mesh')] }
    default: return { ...base, elems: [g(20, 'motor'), g(40, 'mesh')] }
  }
}
export function simReference(expId: string): SimConfig {
  switch (expId) {
    case 'sim-compound': return { ...base, motorRpm: 1440, elems: [g(18, 'motor'), g(54, 'mesh'), g(18, 'shaft'), g(54, 'mesh')] }
    case 'sim-belt': return { ...base, motorRpm: 1440, elems: [p(100, 'motor'), p(250, 'belt')] }
    case 'sim-load': return { ...base, motorRpm: 1440, motorKW: 2.2, loadTorque: 40, elems: [g(20, 'motor'), g(60, 'mesh')] }
    default: return simStarter(expId)
  }
}

export function simChecks(expId: string, cfg: SimConfig, sol: Solution, ran: boolean): { label: string; ok: boolean }[] {
  const gears = cfg.elems.filter(e => e.kind === 'gear')
  const ok = !sol.errors.length
  const ranRow = { label: 'Simulation run to steady state', ok: ran }
  switch (expId) {
    case 'sim-simple': return [
      { label: 'Motor drives a 2-gear train (Z₁ = 20, Z₂ = 40)', ok: ok && gears.length === 2 && cfg.elems[0]?.size === 20 && cfg.elems[1]?.size === 40 && cfg.elems[1]?.rel === 'mesh' },
      { label: 'Speed ratio i = 2 : 1', ok: ok && Math.abs(sol.ratio - 2) < 0.005 },
      ranRow,
    ]
    case 'sim-idler': return [
      { label: 'Three gears in mesh (driver, idler, driven)', ok: ok && cfg.elems.length === 3 && cfg.elems.every((e, i) => e.kind === 'gear' && (i === 0 || e.rel === 'mesh')) },
      { label: 'Overall ratio 1 : 1 (idler does not change it)', ok: ok && Math.abs(sol.ratio - 1) < 0.005 },
      { label: 'Output turns the same way as the motor', ok: ok && sol.outDir === 1 },
      ranRow,
    ]
    case 'sim-compound': return [
      { label: 'Uses a compound stage (two gears on one shaft)', ok: ok && cfg.elems.some(e => e.rel === 'shaft' && e.kind === 'gear') },
      { label: 'Overall reduction at least 8 : 1', ok: ok && sol.ratio >= 8 - 1e-9 },
      { label: 'Output speed below 180 rpm from 1440 rpm', ok: ok && cfg.motorRpm === 1440 && sol.outRpm < 180 },
      ranRow,
    ]
    case 'sim-belt': return [
      { label: 'Two pulleys connected by a belt', ok: ok && cfg.elems.some(e => e.rel === 'belt') },
      { label: 'Driver Ø100 mm, driven Ø250 mm (i = 2.5)', ok: ok && Math.abs(sol.ratio - 2.5) < 0.005 },
      ranRow,
    ]
    case 'sim-load': return [
      { label: 'Load torque set to at least 40 N·m', ok: cfg.loadTorque >= 40 },
      { label: 'Reduction of about 3 : 1 (2.5 – 3.5)', ok: ok && sol.ratio >= 2.5 && sol.ratio <= 3.5 },
      { label: 'Motor is not overloaded', ok: ok && !sol.overload },
      ranRow,
    ]
    default: return [ranRow]
  }
}
