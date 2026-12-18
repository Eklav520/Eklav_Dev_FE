/* Thermal & CFD Lab — reduced-order heat-sink model.
   Forced convection: flat-plate correlation (developing flow) with a parallel-plate floor (Nu_Dh = 7.54),
   air heating along the channels via the ε–NTU relation, fin conduction by finite differences.
   Natural convection: Elenbaas parallel-plate correlation (finned) or vertical-plate correlation (flat plate).
   Pressure drop: Shah–London apparent friction for developing laminar flow plus entry/exit losses. */

export type Geometry = 'finned' | 'plate'
export type Analysis = 'cfd' | 'natural'
export type Fluid = 'air' | 'water'
export type FinMaterial = 'al6061' | 'copper' | 'steel'
export type Mesh = 'coarse' | 'medium' | 'fine'

export interface ThermalCfg {
  geometry: Geometry
  analysis: Analysis
  fluid: Fluid
  velocity: number // m/s (forced convection only)
  inletT: number // °C
  power: number // W
  material: FinMaterial
  baseW: number // mm, across the flow
  baseL: number // mm, along the flow
  baseT: number // mm, base thickness
  finCount: number
  finH: number // mm
  finT: number // mm
  mesh: Mesh
}

export const MATERIALS: Record<FinMaterial, { label: string; k: number; rho: number }> = {
  al6061: { label: 'Aluminium (Al 6061)', k: 167, rho: 2700 },
  copper: { label: 'Copper (C101)', k: 398, rho: 8933 },
  steel: { label: 'Steel (AISI 1010)', k: 64, rho: 7850 },
}
export const MESH_NODES: Record<Mesh, number> = { coarse: 4, medium: 10, fine: 40 }
export const MESH_LABEL: Record<Mesh, string> = { coarse: 'Coarse', medium: 'Medium', fine: 'Fine' }

export const thermalDefault = (): ThermalCfg => ({
  geometry: 'finned', analysis: 'cfd', fluid: 'air', velocity: 5, inletT: 30, power: 100, material: 'al6061',
  baseW: 100, baseL: 100, baseT: 5, finCount: 9, finH: 40, finT: 2, mesh: 'medium',
})

interface Props { rho: number; cp: number; k: number; nu: number; Pr: number; beta: number }
function fluidProps(fluid: Fluid, tC: number): Props {
  const T = tC + 273.15
  if (fluid === 'water') {
    // water near 25–60 °C (viscosity falls with temperature)
    const mu = 2.414e-5 * Math.pow(10, 247.8 / (T - 140))
    const rho = 1000 - 0.0178 * Math.pow(Math.abs(tC - 4), 1.7)
    const k = 0.569 + 0.00188 * tC - 7.9e-6 * tC * tC
    const cp = 4180
    return { rho, cp, k, nu: mu / rho, Pr: (mu * cp) / k, beta: 2.1e-4 + 6e-6 * (tC - 20) }
  }
  const rho = 101325 / (287.05 * T)
  const mu = (1.458e-6 * Math.pow(T, 1.5)) / (T + 110.4) // Sutherland
  const k = 0.0241 * Math.pow(T / 273.15, 0.81)
  const cp = 1007
  return { rho, cp, k, nu: mu / rho, Pr: (mu * cp) / k, beta: 1 / T }
}

export interface FinProfile { x: number[]; T: number[]; Ta: number[] } // x in mm from base; T numerical, Ta analytical

export interface ThermalResult {
  errors: string[]
  warnings: string[]
  tMax: number // heat-source / base bottom temperature
  tBase: number // fin root temperature
  tTip: number // fin tip (coolest point of the solid)
  tOut: number // fluid outlet (bulk)
  tFluid: number // mean fluid temperature used for convection
  h: number // average heat-transfer coefficient
  Re: number // Reynolds number (plate length or Rayleigh for natural)
  regime: string
  Nu: number
  vCh: number // channel velocity (or induced velocity in natural convection)
  spacing: number // mm between fins
  Dh: number // mm
  dp: number // Pa
  fanW: number // W of ideal fan power
  etaFin: number
  etaFinExact: number
  meshErr: number // % difference of the FD fin heat flow from the exact solution
  aEff: number // m²
  aTotal: number // m²
  rth: number // K/W
  mass: number // kg
  mLc: number
  fin: FinProfile
  iters: { it: number; res: number; tMax: number }[]
  fluidDensity: number
}

/* fin equation θ'' = m²θ on [0, Lc], θ(0) = 1, θ'(Lc) = 0, by central differences (ghost node at the tip) */
function finFD(mLc: number, n: number) {
  const a = new Array(n + 1).fill(0), b = new Array(n + 1).fill(0), c = new Array(n + 1).fill(0), d = new Array(n + 1).fill(0)
  const dx = 1 / n, k2 = (mLc * dx) ** 2
  b[0] = 1; d[0] = 1
  for (let i = 1; i < n; i++) { a[i] = 1; b[i] = -(2 + k2); c[i] = 1 }
  a[n] = 2; b[n] = -(2 + k2) // ghost node θ_{n+1} = θ_{n-1}
  // Thomas algorithm
  for (let i = 1; i <= n; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1] }
  const th = new Array(n + 1).fill(0)
  th[n] = d[n] / b[n]
  for (let i = n - 1; i >= 0; i--) th[i] = (d[i] - c[i] * th[i + 1]) / b[i]
  // heat flow by convection from the surface (trapezoid rule), normalised so the ideal fin = 1 → this is η
  let s = 0
  for (let i = 0; i < n; i++) s += (th[i] + th[i + 1]) / 2 * dx
  return { th, eta: s }
}

export function solveThermal(cfg: ThermalCfg): ThermalResult {
  const errors: string[] = [], warnings: string[] = []
  const finned = cfg.geometry === 'finned'
  const W = cfg.baseW / 1000, L = cfg.baseL / 1000, tb = cfg.baseT / 1000
  const N = finned ? Math.max(0, Math.round(cfg.finCount)) : 0
  const t = cfg.finT / 1000, H = cfg.finH / 1000
  const mat = MATERIALS[cfg.material]
  const Q = Math.max(0, cfg.power), Tin = cfg.inletT
  const s = N >= 2 ? (W - N * t) / (N - 1) : W
  if (finned && N < 2) errors.push('Use at least 2 fins (or choose the flat plate geometry).')
  if (finned && s <= 0.0008) errors.push(`The fins do not fit: ${N} fins × ${cfg.finT} mm leave ${(s * 1000).toFixed(2)} mm gaps. Use fewer or thinner fins.`)
  if (cfg.analysis === 'cfd' && cfg.velocity <= 0) errors.push('Set an inlet velocity above 0 m/s, or switch to natural convection.')
  if (cfg.fluid === 'water' && cfg.analysis === 'cfd' && cfg.velocity > 4) warnings.push('Water velocities above about 3 m/s cause erosion and very high pumping power.')
  if (finned && s > 0 && s < 0.003 && cfg.analysis === 'natural') warnings.push('Fin gaps under 3 mm choke natural convection — the channels are too narrow for the air to rise.')

  const aBase = W * L
  const Lc = H + t / 2
  const aFin = 2 * Lc * L
  const aUnfinned = aBase - N * t * L
  const aTotal = aUnfinned + N * aFin
  const mass = (aBase * tb + N * t * H * L) * mat.rho
  const nodes = MESH_NODES[cfg.mesh]
  const iters: ThermalResult['iters'] = []

  const empty = (): ThermalResult => ({
    errors, warnings, tMax: Tin, tBase: Tin, tTip: Tin, tOut: Tin, tFluid: Tin, h: 0, Re: 0, regime: '—', Nu: 0, vCh: 0, spacing: s * 1000, Dh: 0, dp: 0, fanW: 0,
    etaFin: 1, etaFinExact: 1, meshErr: 0, aEff: aTotal, aTotal, rth: 0, mass, mLc: 0, fin: { x: [0], T: [Tin], Ta: [Tin] }, iters, fluidDensity: fluidProps(cfg.fluid, Tin).rho,
  })
  if (errors.length) return empty()

  // fixed-point iteration on the base temperature (properties at the film temperature)
  let Tb = Tin + 20, res = 1, it = 0
  let h = 0, Re = 0, Nu = 0, regime = '', vCh = 0, eta = 1, etaEx = 1, mLc = 0, Tfl = Tin, tOut = Tin, Dh = 0, p = fluidProps(cfg.fluid, Tin)
  while (it < 60 && res > 0.005) {
    it++
    const film = (Tb + Tin) / 2
    p = fluidProps(cfg.fluid, film)
    if (cfg.analysis === 'cfd') {
      vCh = finned ? cfg.velocity * W / (W - N * t) : cfg.velocity
      Re = vCh * L / p.nu
      const pr3 = Math.cbrt(p.Pr)
      if (Re < 5e5) { Nu = 0.664 * Math.sqrt(Re) * pr3; regime = 'Laminar' } else { Nu = (0.037 * Math.pow(Re, 0.8) - 871) * pr3; regime = 'Turbulent' }
      h = Nu * p.k / L
      if (finned) {
        Dh = 2 * s * H / (s + H)
        const hFd = 7.54 * p.k / Dh
        if (hFd > h) { h = hFd; Nu = h * L / p.k; regime += ' (fully developed channel)' }
      }
    } else {
      const dT = Math.max(0.5, Tb - Tin), g = 9.81, alpha = p.nu / p.Pr
      if (finned) {
        // Elenbaas: Nu_s = [576/El² + 2.873/√El]^-½, El = Ra_s · s / L (flow rises along L)
        const Ras = g * p.beta * dT * s ** 3 / (p.nu * alpha)
        const El = Math.max(1e-6, Ras * s / L)
        const Nus = Math.pow(576 / (El * El) + 2.873 / Math.sqrt(El), -0.5)
        h = Nus * p.k / s; Nu = Nus; Re = Ras; Dh = 2 * s * H / (s + H)
        regime = `Natural convection (El = ${El.toFixed(1)})`
      } else {
        const RaL = g * p.beta * dT * L ** 3 / (p.nu * alpha)
        Nu = RaL < 1e9 ? 0.59 * Math.pow(RaL, 0.25) : 0.1 * Math.cbrt(RaL)
        h = Nu * p.k / L; Re = RaL
        regime = RaL < 1e9 ? 'Natural convection (laminar)' : 'Natural convection (turbulent)'
      }
      vCh = 0.2 * Math.sqrt(g * p.beta * dT * L) // order-of-magnitude buoyant velocity, for the flow views only
    }
    // fin efficiency
    if (N > 0) {
      const m = Math.sqrt(2 * h / (mat.k * t))
      mLc = m * Lc
      etaEx = mLc > 1e-9 ? Math.tanh(mLc) / mLc : 1
      eta = finFD(mLc, nodes).eta
    }
    const aEff = aUnfinned + eta * N * aFin
    const hA = h * aEff
    let TbNew: number
    if (cfg.analysis === 'cfd' && finned) {
      const mdot = p.rho * vCh * (W - N * t) * H
      const C = mdot * p.cp
      const NTU = hA / C
      const eff = 1 - Math.exp(-NTU)
      TbNew = Tin + Q / (C * eff)
      tOut = Tin + Q / C
      // mean fluid temperature seen by the surface (log-mean)
      Tfl = TbNew - (TbNew - Tin) * eff / NTU
    } else {
      TbNew = Tin + Q / hA
      tOut = Tin
      Tfl = Tin
    }
    res = Math.abs(TbNew - Tb)
    Tb = it === 1 ? TbNew : Tb + 0.7 * (TbNew - Tb)
    iters.push({ it, res, tMax: Tb + Q * tb / (mat.k * aBase) })
  }
  const aEff = aUnfinned + eta * N * aFin
  const rBase = tb / (mat.k * aBase)
  const tMax = Tb + Q * rBase

  // fin temperature profile (FD on the selected mesh) and the exact curve
  const fd = N > 0 ? finFD(mLc, nodes) : { th: [1], eta: 1 }
  const xs: number[] = [], Ts: number[] = [], Tex: number[] = []
  const n = fd.th.length - 1
  for (let i = 0; i <= n; i++) {
    const xi = n ? i / n : 0
    xs.push(xi * Lc * 1000)
    Ts.push(Tfl + (Tb - Tfl) * fd.th[i])
    Tex.push(Tfl + (Tb - Tfl) * (mLc > 0 ? Math.cosh(mLc * (1 - xi)) / Math.cosh(mLc) : 1))
  }
  const tTip = N > 0 ? Ts[Ts.length - 1] : Tb

  // pressure drop (forced convection through the fin channels)
  let dp = 0
  if (cfg.analysis === 'cfd') {
    if (finned) {
      const ReDh = vCh * Dh / p.nu
      let fApp: number
      if (ReDh < 2300) {
        const Lp = L / (Dh * ReDh)
        fApp = Math.sqrt((3.44 / Math.sqrt(Lp)) ** 2 + 24 ** 2) / ReDh // Fanning, parallel plates
      } else fApp = 0.079 * Math.pow(ReDh, -0.25)
      const sigma = 1 - N * t / W
      const Kc = 0.42 * (1 - sigma * sigma), Ke = (1 - sigma) ** 2
      dp = (4 * fApp * L / Dh + Kc + Ke) * 0.5 * p.rho * vCh * vCh
    } else {
      // skin-friction drag over the plate expressed per unit duct area (25 mm duct height)
      const Cf = Re < 5e5 ? 1.328 / Math.sqrt(Re) : 0.074 * Math.pow(Re, -0.2)
      dp = Cf * 0.5 * p.rho * vCh * vCh * (L / 0.025)
    }
  } else {
    // buoyancy head of the warm column (drives the flow; tiny)
    const pHot = fluidProps(cfg.fluid, (Tb + Tin) / 2)
    dp = Math.abs(fluidProps(cfg.fluid, Tin).rho - pHot.rho) * 9.81 * L
  }
  const flowArea = finned ? (W - N * t) * H : W * 0.025
  const fanW = cfg.analysis === 'cfd' ? dp * vCh * flowArea : 0

  if (tMax > 150 && cfg.fluid === 'air') warnings.push(`The base reaches ${tMax.toFixed(0)} °C — far above the ~85–100 °C limit of most electronics. Increase cooling or reduce the power.`)

  return {
    errors, warnings, tMax, tBase: Tb, tTip, tOut, tFluid: Tfl, h, Re, regime, Nu, vCh, spacing: s * 1000, Dh: Dh * 1000, dp, fanW,
    etaFin: N > 0 ? eta : 1, etaFinExact: N > 0 ? etaEx : 1, meshErr: N > 0 ? Math.abs(eta - etaEx) / etaEx * 100 : 0,
    aEff, aTotal, rth: Q > 0 ? (tMax - Tin) / Q : 0, mass, mLc, fin: { x: xs, T: Ts, Ta: Tex }, iters, fluidDensity: p.rho,
  }
}

/* ─────────── a recorded run (for the comparison table and the checklist) ─────────── */
export interface ThermalRun {
  n: number
  geometry: Geometry; analysis: Analysis; fluid: Fluid; material: FinMaterial; mesh: Mesh
  velocity: number; power: number; finCount: number; finH: number; finT: number
  tMax: number; tTip: number; h: number; dp: number; etaFin: number; rth: number; meshErr: number
}
export const toRun = (n: number, c: ThermalCfg, r: ThermalResult): ThermalRun => ({
  n, geometry: c.geometry, analysis: c.analysis, fluid: c.fluid, material: c.material, mesh: c.mesh,
  velocity: c.velocity, power: c.power, finCount: c.finCount, finH: c.finH, finT: c.finT,
  tMax: r.tMax, tTip: r.tTip, h: r.h, dp: r.dp, etaFin: r.etaFin, rth: r.rth, meshErr: r.meshErr,
})

export interface ThermalDoc { cfg: ThermalCfg; runs: ThermalRun[] }

export function thermalStarter(expId: string): ThermalCfg {
  const c = thermalDefault()
  if (expId === 'th-natural') return { ...c, power: 100 }
  if (expId === 'th-material') return { ...c, finH: 60, finT: 1.2, finCount: 13, velocity: 2 }
  if (expId === 'th-mesh') return { ...c, mesh: 'coarse', finH: 60, finT: 1, velocity: 8 }
  return c
}

export function thermalChecks(expId: string, _cfg: ThermalCfg, r: ThermalResult, runs: ThermalRun[]): { label: string; ok: boolean }[] {
  const ran = runs.length > 0
  const uniq = (k: keyof ThermalRun) => new Set(runs.map(x => x[k])).size
  switch (expId) {
    case 'th-fins': return [
      { label: 'Run the simulation with the starting design', ok: ran },
      { label: 'Run with at least 3 different fin counts', ok: uniq('finCount') >= 3 },
      { label: 'Bring the maximum temperature below 65 °C (100 W, 5 m/s air)', ok: runs.some(x => x.tMax < 65 && x.power >= 100 && x.velocity <= 5 && x.fluid === 'air' && x.analysis === 'cfd') },
      { label: 'Compare the pressure drop of your best design with the starting design', ok: runs.some(x => x.finCount !== 9) && runs.some(x => x.finCount === 9) },
    ]
    case 'th-velocity': return [
      { label: 'Run at 3 or more inlet velocities', ok: uniq('velocity') >= 3 },
      { label: 'Include a low-velocity run (≤ 2 m/s)', ok: runs.some(x => x.velocity <= 2 && x.analysis === 'cfd') },
      { label: 'Include a high-velocity run (≥ 8 m/s)', ok: runs.some(x => x.velocity >= 8 && x.analysis === 'cfd') },
      { label: 'Keep the geometry and power the same in every run', ok: runs.length >= 3 && uniq('finCount') === 1 && uniq('power') === 1 },
    ]
    case 'th-material': return [
      { label: 'Run with aluminium fins', ok: runs.some(x => x.material === 'al6061') },
      { label: 'Run with copper fins', ok: runs.some(x => x.material === 'copper') },
      { label: 'Run with steel fins', ok: runs.some(x => x.material === 'steel') },
      { label: 'Keep fin size, velocity and power the same', ok: runs.length >= 3 && uniq('finH') === 1 && uniq('finT') === 1 && uniq('velocity') === 1 && uniq('power') === 1 },
    ]
    case 'th-natural': return [
      { label: 'Run with forced convection (fan)', ok: runs.some(x => x.analysis === 'cfd') },
      { label: 'Run with natural convection at the same power', ok: runs.some(x => x.analysis === 'natural' && runs.some(y => y.analysis === 'cfd' && y.power === x.power)) },
      { label: 'Find a power that keeps the base below 85 °C in natural convection', ok: runs.some(x => x.analysis === 'natural' && x.tMax < 85 && x.fluid === 'air') },
    ]
    case 'th-mesh': return [
      { label: 'Run with the Coarse mesh', ok: runs.some(x => x.mesh === 'coarse') },
      { label: 'Run with the Medium mesh', ok: runs.some(x => x.mesh === 'medium') },
      { label: 'Run with the Fine mesh', ok: runs.some(x => x.mesh === 'fine') },
      { label: 'Reach a mesh error below 0.1 %', ok: runs.some(x => x.meshErr < 0.1) },
    ]
    default: return [{ label: 'Run the simulation', ok: ran }, { label: 'Results computed without errors', ok: !r.errors.length }]
  }
}

/* ─────────── colour map (blue → cyan → green → yellow → red) ─────────── */
const STOPS: [number, number, number][] = [[37, 99, 235], [6, 182, 212], [34, 197, 94], [250, 204, 21], [249, 115, 22], [220, 38, 38]]
export function heat(t: number) {
  const v = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0)) * (STOPS.length - 1)
  const i = Math.min(STOPS.length - 2, Math.floor(v)), f = v - i
  const a = STOPS[i], b = STOPS[i + 1]
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)},${Math.round(a[1] + (b[1] - a[1]) * f)},${Math.round(a[2] + (b[2] - a[2]) * f)})`
}
export const HEAT_GRADIENT = `linear-gradient(0deg,${STOPS.map((s, i) => `rgb(${s.join(',')}) ${(i / (STOPS.length - 1)) * 100}%`).join(',')})`

/* ─────────── approximate plan-view flow field (for the velocity / pressure / streamline views) ─────────── */
export interface FieldGeom { W: number; L: number; fins: { y0: number; y1: number }[] } // mm
export const fieldGeom = (cfg: ThermalCfg): FieldGeom => {
  const fins: { y0: number; y1: number }[] = []
  if (cfg.geometry === 'finned' && cfg.finCount >= 2) {
    const s = (cfg.baseW - cfg.finCount * cfg.finT) / (cfg.finCount - 1)
    for (let i = 0; i < cfg.finCount; i++) { const y0 = i * (cfg.finT + s); fins.push({ y0, y1: y0 + cfg.finT }) }
  }
  return { W: cfg.baseW, L: cfg.baseL, fins }
}
const smooth = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u) }

/** local speed (m/s) at plan point (x along flow, y across, mm); null inside a fin */
export function speedAt(g: FieldGeom, r: ThermalResult, V: number, x: number, y: number): number | null {
  const inFin = g.fins.find(f => y >= f.y0 && y <= f.y1)
  if (x >= 0 && x <= g.L && inFin) return null
  if (y < 0 || y > g.W || !g.fins.length) {
    // outside the sink (bypass) or flat plate: free stream with a thin boundary layer over the plate
    return V
  }
  // nearest gap
  let lo = 0, hi = g.W
  for (const f of g.fins) { if (f.y1 <= y) lo = Math.max(lo, f.y1); if (f.y0 >= y) hi = Math.min(hi, f.y0) }
  const gap = Math.max(1e-6, hi - lo), zeta = Math.max(-1, Math.min(1, ((y - lo) / gap) * 2 - 1))
  const dev = Math.min(1, Math.max(0, x) / Math.max(1, 0.05 * (r.vCh * (r.Dh / 1000) / 1.6e-5) * r.Dh)) // entry length
  const shape = 1 + (1.5 * (1 - zeta * zeta) - 1) * dev
  const vIn = r.vCh * shape
  if (x < 0) {
    // approaching flow speeds up into the gaps and stagnates in front of each fin
    const nearFin = g.fins.reduce((m, f) => Math.min(m, Math.abs(y - (f.y0 + f.y1) / 2)), 1e9)
    const t = g.fins[0].y1 - g.fins[0].y0
    const k = Math.exp(x / (0.08 * g.L))
    return Math.max(0, (V + (r.vCh - V) * k) * (1 - 0.95 * Math.exp(-((nearFin / (1.2 * t)) ** 2)) * Math.exp(x / (0.03 * g.L))))
  }
  if (x <= g.L) return vIn
  // wake: the channel profile relaxes back to the free stream
  const exitShape = 1 + (1.5 * (1 - zeta * zeta) - 1)
  const behindFin = g.fins.some(f => y >= f.y0 - 0.2 && y <= f.y1 + 0.2)
  const uExit = behindFin ? 0 : r.vCh * exitShape
  return V + (uExit - V) * Math.exp(-(x - g.L) / (0.22 * g.L))
}
/** gauge pressure (Pa, relative to the outlet) */
export function pressureAt(g: FieldGeom, r: ThermalResult, V: number, rho: number, x: number, y: number): number | null {
  const inFin = g.fins.find(f => y >= f.y0 && y <= f.y1)
  if (x >= 0 && x <= g.L && inFin) return null
  const dp = r.dp
  if (x < 0) {
    let p = dp
    if (g.fins.length && y >= 0 && y <= g.W) {
      const nearFin = g.fins.reduce((m, f) => Math.min(m, Math.abs(y - (f.y0 + f.y1) / 2)), 1e9)
      const t = g.fins[0].y1 - g.fins[0].y0
      p += 0.5 * rho * V * V * Math.exp(x / (0.03 * g.L)) * Math.exp(-((nearFin / (1.5 * t)) ** 2))
    }
    return p * smooth(-0.6 * g.L, -0.05 * g.L, x) + dp * (1 - smooth(-0.6 * g.L, -0.05 * g.L, x))
  }
  if (x <= g.L) return dp * (1 - x / g.L) * 0.88 + dp * 0.12 * (1 - smooth(0, 0.08 * g.L, x))
  return Math.max(0, dp * 0.02 * Math.exp(-(x - g.L) / (0.2 * g.L)))
}
/** a streamline: from far upstream at y0, steered into the nearest channel and relaxed downstream */
export function streamline(g: FieldGeom, y0: number, xs: number[]): [number, number][] {
  if (!g.fins.length || y0 < 0 || y0 > g.W) return xs.map(x => [x, y0])
  // centre of the gap that this line enters
  let yc = y0
  const gaps: [number, number][] = []
  for (let i = 0; i < g.fins.length - 1; i++) gaps.push([g.fins[i].y1, g.fins[i + 1].y0])
  const gp = gaps.find(([a, b]) => y0 >= a && y0 <= b)
  if (gp) { const w = gp[1] - gp[0]; yc = gp[0] + Math.max(0.2 * w, Math.min(0.8 * w, y0 - gp[0])) }
  else {
    const f = g.fins.find(f => y0 >= f.y0 && y0 <= f.y1)!
    const idx = g.fins.indexOf(f)
    const left = idx > 0 ? gaps[idx - 1] : null, right = idx < gaps.length ? gaps[idx] : null
    const pick = (y0 - f.y0) < (f.y1 - y0) ? (left || right)! : (right || left)!
    yc = (pick[0] + pick[1]) / 2 + ((pick === left ? 1 : -1) * (pick[1] - pick[0]) * 0.3)
  }
  return xs.map(x => {
    if (x < 0) return [x, y0 + (yc - y0) * smooth(-0.18 * g.L, 0, x)]
    if (x <= g.L) return [x, yc]
    return [x, yc + (y0 - yc) * smooth(g.L, 1.35 * g.L, x)]
  })
}
