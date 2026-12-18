/* Manufacturing / CNC Lab — CNC turning (2-axis lathe).
   Builds an ISO (Fanuc-style) G-code program from the process set-up, turns it into a timed tool path,
   and works out cutting speed, force, power, MRR, surface finish (Ra ≈ f²/32r) and tool wear (Taylor). */

export type CncMaterial = 'al6061' | 'ms' | 'brass' | 'ss304'
export const CNC_MATERIALS: Record<CncMaterial, { label: string; kc1: number; mc: number; C: number; n: number; vc: [number, number]; rho: number; color: [string, string, string] }> = {
  al6061: { label: 'Aluminium (Al 6061)', kc1: 700, mc: 0.25, C: 1470, n: 0.3, vc: [200, 600], rho: 2.70, color: ['#f1f5f9', '#b8c2cf', '#6b7686'] },
  brass: { label: 'Brass (CuZn39Pb3)', kc1: 780, mc: 0.18, C: 1050, n: 0.3, vc: [150, 350], rho: 8.50, color: ['#fef3c7', '#d6b25e', '#8a6a1f'] },
  ms: { label: 'Mild Steel (EN8 / C45)', kc1: 1600, mc: 0.25, C: 354, n: 0.25, vc: [150, 250], rho: 7.85, color: ['#e2e8f0', '#8f9aa8', '#4b5563'] },
  ss304: { label: 'Stainless Steel (SS 304)', kc1: 2000, mc: 0.21, C: 295, n: 0.25, vc: [100, 180], rho: 8.00, color: ['#f8fafc', '#a5afbd', '#566070'] },
}
export const MACHINE = { maxRpm: 4000, kW: 7.5, rapid: 6000, nose: 0.8, eff: 0.8, toolChange: 3 } // rapid mm/min, nose radius mm, tool change s

export interface CncOps { facing: boolean; turning: boolean; step: boolean; chamfer: boolean; grooving: boolean; threading: boolean; parting: boolean }
export interface CncCfg {
  material: CncMaterial
  stockD: number; stockL: number // bar diameter, length out of the chuck (mm)
  ops: CncOps
  faceDepth: number
  turnD: number; turnL: number
  stepD: number; stepL: number
  chamfer: number
  grooveZ: number; grooveW: number; grooveD: number // centre from face, width, bottom diameter
  threadL: number; pitch: number
  partL: number // finished length (face → parting)
  rpm: number; feed: number; doc: number // roughing: spindle rpm, mm/rev, depth of cut (radial, mm)
  finish: boolean; finishFeed: number // finishing pass (0.3 mm radial stock)
  coolant: boolean
}
export const cncDefault = (): CncCfg => ({
  material: 'al6061', stockD: 40, stockL: 90,
  ops: { facing: true, turning: true, step: false, chamfer: false, grooving: false, threading: false, parting: false },
  faceDepth: 1, turnD: 30, turnL: 50, stepD: 24, stepL: 25, chamfer: 1, grooveZ: 38, grooveW: 4, grooveD: 24,
  threadL: 18, pitch: 1.5, partL: 60, rpm: 1200, feed: 0.25, doc: 2, finish: false, finishFeed: 0.1, coolant: true,
})

export type OpKey = 'facing' | 'turning' | 'step' | 'chamfer' | 'grooving' | 'threading' | 'parting'
export const OP_LABEL: Record<OpKey, string> = { facing: 'Facing', turning: 'Plain Turning', step: 'Step Turning', chamfer: 'Chamfering', grooving: 'Grooving', threading: 'Threading', parting: 'Parting-off' }
export interface Tool { id: number; name: string; kind: 'od' | 'groove' | 'thread' | 'part'; width: number }
export const TOOLS: Tool[] = [
  { id: 1, name: 'T01 OD turning tool (CNMG 120408, R0.8)', kind: 'od', width: 0.8 },
  { id: 2, name: 'T02 Grooving tool (3 mm)', kind: 'groove', width: 3 },
  { id: 3, name: 'T03 Parting blade (3 mm)', kind: 'part', width: 3 },
  { id: 4, name: 'T04 Threading tool (60°)', kind: 'thread', width: 1.2 },
]

export interface Move {
  kind: 'rapid' | 'cut' | 'thread' | 'dwell' | 'tool'
  x0: number; z0: number; x1: number; z1: number // x = diameter
  t0: number; t1: number // program time, s
  line: number; op: number; tool: number
  face?: boolean // facing move: removes everything to the right of the tool
  feed?: number // mm/rev
}
export interface OpStat { key: OpKey; label: string; tool: number; passes: number; time: number; cutTime: number; vc: number; f: number; ap: number; mrr: number; force: number; power: number; vol: number }
export interface CncProgram {
  errors: string[]; warnings: string[]
  lines: string[] // G-code
  moves: Move[]
  ops: OpStat[]
  total: number // s
  vc: number // m/min at the stock diameter
  ra: number // µm
  wear: number // % of tool life used (OD tool)
  toolLife: number // min
  power: number // kW at the spindle (max over operations)
  force: number // N (max)
  volume: number // cm³ removed
  mass: number // g removed
  zFace: number // finished face position
  dEnd: number // diameter at the face end
}

const r2 = (v: number) => (Math.round(v * 1000) / 1000).toFixed(3).replace(/\.?0+$/, '') || '0'
const fz = (v: number) => { const s = r2(v); return s.includes('.') ? s : s + '.0' }

/** finished diameter of the designed part at z (≤ 0), ignoring grooves */
export function designDia(c: CncCfg, z: number) {
  const zf = c.ops.facing ? -c.faceDepth : 0
  const d = zf - z // distance from the finished face
  let dia = c.stockD
  if (c.ops.turning && d <= c.turnL + 1e-9) dia = c.turnD
  if (c.ops.turning && c.ops.step && d <= c.stepL + 1e-9) dia = c.stepD
  return dia
}

export function buildProgram(c: CncCfg, title = 'PART'): CncProgram {
  const errors: string[] = [], warnings: string[] = []
  const m = CNC_MATERIALS[c.material]
  const D0 = c.stockD, zf = c.ops.facing ? -c.faceDepth : 0
  const clearX = D0 + 4
  // ── validation
  if (c.rpm > MACHINE.maxRpm) errors.push(`Spindle speed ${c.rpm} rpm is above the machine limit (${MACHINE.maxRpm} rpm).`)
  if (c.rpm < 50) errors.push('Spindle speed is too low.')
  if (c.feed <= 0 || c.feed > 0.8) errors.push('Feed must be between 0.01 and 0.8 mm/rev.')
  if (c.doc <= 0 || c.doc > 6) errors.push('Depth of cut must be between 0.1 and 6 mm.')
  if (c.ops.turning && (c.turnD >= D0 || c.turnD < 4)) errors.push(`Turned diameter must be smaller than the bar (Ø${D0}).`)
  if (c.ops.turning && c.ops.step && (c.stepD >= c.turnD || c.stepL >= c.turnL)) errors.push('The step must be smaller in diameter and shorter than the turned section.')
  if (!c.ops.turning && c.ops.step) errors.push('Step turning needs plain turning first.')
  const partEnd = c.ops.parting ? c.partL + 3 : (c.ops.turning ? c.turnL : 0)
  if (-zf + partEnd > c.stockL - 8) errors.push(`The part is too long for the bar: keep at least 8 mm between the cut and the chuck (bar sticks out ${c.stockL} mm).`)
  if (c.ops.parting && c.ops.turning && c.partL < c.turnL) errors.push('Part length must be at least the turned length.')
  if (c.ops.grooving) {
    const dAt = designDia(c, zf - c.grooveZ)
    if (c.grooveD >= dAt - 0.5) errors.push(`Groove bottom Ø${c.grooveD} must be below the diameter at the groove (Ø${dAt}).`)
    if (c.grooveW < 3) errors.push('Groove width must be at least the 3 mm tool width.')
    if (c.grooveZ - c.grooveW / 2 < 1 || (c.ops.parting && c.grooveZ + c.grooveW / 2 > c.partL - 1)) errors.push('The groove must lie inside the part.')
  }
  const dEnd = designDia(c, zf)
  if (c.ops.chamfer && (c.chamfer <= 0 || c.chamfer > dEnd / 4)) errors.push('Chamfer size is out of range.')
  if (c.ops.threading) {
    const secLen = c.ops.turning ? (c.ops.step ? c.stepL : c.turnL) : c.stockL - 10
    if (c.threadL > secLen) errors.push(`Thread length ${c.threadL} mm is longer than the end section (${secLen} mm).`)
    if (c.rpm * c.pitch > 2000) warnings.push(`Threading feed ${c.rpm * c.pitch} mm/min is very fast — lathes usually thread at a lower speed.`)
  }
  const vc = Math.PI * D0 * c.rpm / 1000
  if (vc < m.vc[0]) warnings.push(`Cutting speed ${vc.toFixed(0)} m/min is below the recommended ${m.vc[0]}–${m.vc[1]} m/min for ${m.label} — poor finish and built-up edge.`)
  if (vc > m.vc[1]) warnings.push(`Cutting speed ${vc.toFixed(0)} m/min is above the recommended ${m.vc[0]}–${m.vc[1]} m/min for ${m.label} — the tool will wear quickly.`)
  if (c.stockL / D0 > 4) warnings.push('Bar overhang is more than 4 × diameter — use a tailstock centre to avoid chatter.')

  const lines: string[] = [], moves: Move[] = [], ops: OpStat[] = []
  const prog: CncProgram = { errors, warnings, lines, moves, ops, total: 0, vc, ra: 0, wear: 0, toolLife: 0, power: 0, force: 0, volume: 0, mass: 0, zFace: zf, dEnd }
  if (errors.length) return prog

  let t = 0, x = clearX + 30, z = 60, tool = 0, opIdx = -1, nLine = 0
  const L = (s: string, comment?: string) => { nLine += 10; lines.push(`N${nLine} ${s}${comment ? `   ; ${comment}` : ''}`); return lines.length - 1 }
  const rapid = (nx: number, nz: number, line: number) => {
    const d = Math.hypot((nx - x) / 2, nz - z), dt = d / MACHINE.rapid * 60
    moves.push({ kind: 'rapid', x0: x, z0: z, x1: nx, z1: nz, t0: t, t1: t + dt, line, op: opIdx, tool }); t += dt; x = nx; z = nz
  }
  const cut = (nx: number, nz: number, feed: number, line: number, extra: Partial<Move> = {}) => {
    const d = Math.hypot((nx - x) / 2, nz - z), dt = d / (feed * c.rpm) * 60
    moves.push({ kind: 'cut', x0: x, z0: z, x1: nx, z1: nz, t0: t, t1: t + dt, line, op: opIdx, tool, feed, ...extra }); t += dt; x = nx; z = nz
    return dt
  }
  const dwell = (s: number, line: number) => { moves.push({ kind: 'dwell', x0: x, z0: z, x1: x, z1: z, t0: t, t1: t + s, line, op: opIdx, tool }); t += s }
  const toolChange = (id: number) => {
    if (tool === id) return
    const line = L(`T0${id}0${id}`, TOOLS[id - 1].name.replace(/^T0\d /, ''))
    rapid(clearX + 30, 60, line)
    tool = id
    moves.push({ kind: 'tool', x0: x, z0: z, x1: x, z1: z, t0: t, t1: t + MACHINE.toolChange, line, op: opIdx, tool }); t += MACHINE.toolChange
  }
  const kc = (f: number) => m.kc1 * Math.pow(Math.max(0.02, f), -m.mc)
  const stat = (key: OpKey, toolId: number, f: number, ap: number, dia: number): OpStat => {
    const v = Math.PI * dia * c.rpm / 1000
    const force = kc(f) * f * ap
    return { key, label: OP_LABEL[key], tool: toolId, passes: 0, time: 0, cutTime: 0, vc: v, f, ap, mrr: v * ap * f, force, power: force * v / 60000 / MACHINE.eff, vol: 0 }
  }
  const begin = (s: OpStat) => { ops.push(s); opIdx = ops.length - 1; return t }
  const end = (s: OpStat, t0: number) => { s.time = t - t0; s.cutTime = moves.filter(mv => mv.op === opIdx && (mv.kind === 'cut' || mv.kind === 'thread')).reduce((a, mv) => a + mv.t1 - mv.t0, 0) }

  // ── header
  L('G21 G18 G40 G90 G99', 'mm, XZ plane, absolute, feed per rev')
  L(`(${title.toUpperCase().slice(0, 40)} - ${m.label.toUpperCase()} BAR D${D0})`)
  toolChange(1)
  L(`G97 S${c.rpm} M03`, 'Spindle ON (CW)')
  if (c.coolant) L('M08', 'Coolant ON')
  rapid(clearX, 2, L(`G00 X${fz(clearX)} Z2.0`, 'Rapid to start'))

  const fin = c.finish ? 0.3 : 0 // radial finishing allowance
  // ── facing
  if (c.ops.facing) {
    const s = stat('facing', 1, c.feed, Math.min(c.doc, c.faceDepth), D0); const t0 = begin(s)
    const passes = Math.max(1, Math.ceil(c.faceDepth / c.doc - 1e-9))
    for (let i = 1; i <= passes; i++) {
      const zz = -Math.min(c.faceDepth, (c.faceDepth / passes) * i)
      rapid(clearX, zz, L(`G00 X${fz(clearX)} Z${fz(zz)}`, i === 1 ? 'Facing' : undefined))
      cut(-1.6, zz, c.feed, L(`G01 X-1.6 F${c.feed}`), { face: true })
      rapid(-1.6, zz + 1, L(`G00 Z${fz(zz + 1)}`))
      rapid(clearX, zz + 1, L(`G00 X${fz(clearX)}`))
    }
    s.passes = passes; end(s, t0)
  }
  // ── turning sections (rough, then optional finish)
  const roughSection = (key: OpKey, fromD: number, toD: number, len: number) => {
    const s = stat(key, 1, c.feed, Math.min(c.doc, (fromD - toD) / 2), fromD); const t0 = begin(s)
    const target = toD + 2 * fin
    const radial = (fromD - target) / 2
    const passes = Math.max(1, Math.ceil(radial / c.doc - 1e-9))
    let prev = fromD
    for (let i = 1; i <= passes; i++) {
      const dia = fromD - (2 * radial * i) / passes
      rapid(dia, zf + 1, L(`G00 X${fz(dia)} Z${fz(zf + 1)}`, i === 1 ? `${OP_LABEL[key]} Ø${fromD}→Ø${toD}` : undefined))
      cut(dia, zf - len, c.feed, L(`G01 Z${fz(zf - len)} F${c.feed}`, i === 1 ? 'Turning' : undefined))
      cut(prev + 1, zf - len, c.feed, L(`G01 X${fz(prev + 1)}`))
      rapid(prev + 1, zf + 1, L(`G00 Z${fz(zf + 1)}`))
      prev = dia
    }
    s.passes = passes; end(s, t0)
  }
  if (c.ops.turning) roughSection('turning', D0, c.turnD, c.turnL)
  if (c.ops.turning && c.ops.step) roughSection('step', c.turnD, c.stepD, c.stepL)
  if (c.finish && c.ops.turning) {
    // finishing contour along the whole turned profile
    const s = stat(c.ops.step ? 'step' : 'turning', 1, c.finishFeed, fin, c.ops.step ? c.stepD : c.turnD)
    s.label = 'Finish Turning'; const t0 = begin(s)
    const d1 = c.ops.step ? c.stepD : c.turnD
    rapid(d1, zf + 1, L(`G00 X${fz(d1)} Z${fz(zf + 1)}`, 'Finishing pass'))
    cut(d1, zf - (c.ops.step ? c.stepL : c.turnL), c.finishFeed, L(`G01 Z${fz(zf - (c.ops.step ? c.stepL : c.turnL))} F${c.finishFeed}`))
    if (c.ops.step) {
      cut(c.turnD, zf - c.stepL, c.finishFeed, L(`G01 X${fz(c.turnD)}`))
      cut(c.turnD, zf - c.turnL, c.finishFeed, L(`G01 Z${fz(zf - c.turnL)}`))
    }
    cut(D0 + 1, zf - c.turnL, c.finishFeed, L(`G01 X${fz(D0 + 1)}`))
    rapid(clearX, zf + 1, L(`G00 X${fz(clearX)} Z${fz(zf + 1)}`))
    s.passes = 1; end(s, t0)
  }
  // ── chamfer
  if (c.ops.chamfer) {
    const s = stat('chamfer', 1, c.finish ? c.finishFeed : c.feed, c.chamfer, dEnd); const t0 = begin(s)
    const xs = dEnd - 2 * c.chamfer - 1
    rapid(xs, zf + 1, L(`G00 X${fz(xs)} Z${fz(zf + 1)}`, `Chamfer ${c.chamfer}×45°`))
    cut(xs, zf, s.f, L(`G01 Z${fz(zf)} F${s.f}`))
    cut(dEnd - 2 * c.chamfer, zf, s.f, L(`G01 X${fz(dEnd - 2 * c.chamfer)}`))
    cut(dEnd, zf - c.chamfer, s.f, L(`G01 X${fz(dEnd)} Z${fz(zf - c.chamfer)}`))
    rapid(clearX, zf - c.chamfer, L(`G00 X${fz(clearX)}`))
    s.passes = 1; end(s, t0)
  }
  // ── threading (G92 cycle, degressive infeed)
  if (c.ops.threading) {
    toolChange(4)
    const depth = 0.6134 * c.pitch
    const n = Math.max(4, Math.ceil(depth / 0.12))
    const s = stat('threading', 4, c.pitch, depth / n, dEnd); s.force = kc(0.1) * 0.1 * depth; s.power = s.force * s.vc / 60000 / MACHINE.eff
    const t0 = begin(s)
    rapid(dEnd + 4, zf + 4, L(`G00 X${fz(dEnd + 4)} Z${fz(zf + 4)}`, `Thread M${dEnd}×${c.pitch}`))
    for (let i = 1; i <= n; i++) {
      const dia = dEnd - 2 * depth * Math.sqrt(i / n)
      const line = L(`G92 X${fz(dia)} Z${fz(zf - c.threadL)} F${c.pitch}`, i === 1 ? 'Thread cycle' : undefined)
      rapid(dia, zf + 4, line)
      const dt = (c.threadL + 4) / (c.pitch * c.rpm) * 60
      moves.push({ kind: 'thread', x0: dia, z0: zf + 4, x1: dia, z1: zf - c.threadL, t0: t, t1: t + dt, line, op: opIdx, tool, feed: c.pitch }); t += dt; z = zf - c.threadL
      rapid(dEnd + 4, zf - c.threadL, line)
      rapid(dEnd + 4, zf + 4, line)
    }
    s.passes = n; end(s, t0)
  }
  // ── grooving
  if (c.ops.grooving) {
    toolChange(2)
    const zC = zf - c.grooveZ, zR = zC + c.grooveW / 2, zL = zC - c.grooveW / 2
    const dAt = designDia(c, zC)
    const s = stat('grooving', 2, Math.min(c.feed, 0.1), 3, dAt); s.force = kc(s.f) * s.f * 3; s.power = s.force * s.vc / 60000 / MACHINE.eff
    s.mrr = s.vc * 3 * s.f
    const t0 = begin(s)
    const steps: number[] = []
    for (let zz = zR; zz - 3 > zL + 1e-6; zz -= 2.5) steps.push(zz)
    steps.push(zL + 3)
    steps.forEach((zz, i) => {
      rapid(dAt + 2, zz, L(`G00 X${fz(dAt + 2)} Z${fz(zz)}`, i === 0 ? `Groove ${c.grooveW} wide to Ø${c.grooveD}` : undefined))
      cut(c.grooveD, zz, s.f, L(`G01 X${fz(c.grooveD)} F${s.f}`))
      dwell(0.5, L('G04 X0.5', i === 0 ? 'Dwell' : undefined))
      rapid(dAt + 2, zz, L(`G00 X${fz(dAt + 2)}`))
    })
    s.passes = steps.length; end(s, t0)
  }
  // ── parting
  if (c.ops.parting) {
    toolChange(3)
    const zp = zf - c.partL
    const dAt = designDia(c, zp - 0.01)
    const s = stat('parting', 3, Math.min(c.feed, 0.08), 3, dAt); s.force = kc(s.f) * s.f * 3; s.power = s.force * s.vc / 60000 / MACHINE.eff
    s.mrr = s.vc * 3 * s.f
    const t0 = begin(s)
    rapid(dAt + 2, zp, L(`G00 X${fz(dAt + 2)} Z${fz(zp)}`, `Part off at ${c.partL} mm`))
    cut(-0.5, zp, s.f, L(`G01 X-0.5 F${s.f}`))
    rapid(clearX, zp, L(`G00 X${fz(clearX)}`))
    s.passes = 1; end(s, t0)
  }
  // ── end
  opIdx = -1
  if (c.coolant) L('M09', 'Coolant OFF')
  rapid(clearX + 30, 60, L(`G00 X${fz(clearX + 30)} Z60.0`, 'Retract to home'))
  L('M05', 'Spindle OFF')
  L('M30', 'End of program')
  prog.total = t

  // ── results
  const mats = profileAt(c, prog, t)
  const dz = SAMPLE
  let vol = 0
  for (let i = 0; i < mats.r.length; i++) vol += Math.PI * ((D0 / 2) ** 2 - mats.r[i] ** 2) * dz
  prog.volume = vol / 1000
  prog.mass = prog.volume * m.rho
  // removed volume per operation
  let prevV = 0
  ops.forEach((o, i) => {
    const tEnd = Math.max(...moves.filter(mv => mv.op === i).map(mv => mv.t1))
    const p = profileAt(c, prog, tEnd)
    let v = 0; for (let k = 0; k < p.r.length; k++) v += Math.PI * ((D0 / 2) ** 2 - p.r[k] ** 2) * dz
    o.vol = Math.max(0, v / 1000 - prevV); prevV = v / 1000
  })
  const fFinal = c.finish && c.ops.turning ? c.finishFeed : c.feed
  prog.ra = (fFinal * fFinal) / (32 * MACHINE.nose) * 1000
  // tool wear of the OD tool: Σ t_cut / T(Vc)  (Taylor V·Tⁿ = C)
  let wear = 0
  ops.filter(o => o.tool === 1).forEach(o => { const T = Math.pow(m.C / Math.max(1, o.vc), 1 / m.n); wear += (o.cutTime / 60) / T })
  prog.wear = wear * 100
  prog.toolLife = Math.pow(m.C / Math.max(1, vc), 1 / m.n)
  prog.power = Math.max(0, ...ops.map(o => o.power))
  prog.force = Math.max(0, ...ops.map(o => o.force))
  if (prog.power > MACHINE.kW) warnings.push(`The roughing cut needs ${prog.power.toFixed(1)} kW but the spindle is rated ${MACHINE.kW} kW — reduce the depth of cut, feed or speed.`)
  return prog
}

/* ─────────── material state at time t (radius per Z sample) ─────────── */
export const SAMPLE = 0.25 // mm
export interface Profile { z0: number; r: number[]; thread: { z0: number; z1: number; depth: number } | null; parted: boolean }
export function profileAt(c: CncCfg, p: CncProgram, t: number): Profile {
  const n = Math.round(c.stockL / SAMPLE)
  const r = new Array(n).fill(c.stockD / 2) // sample i at z = -stockL + (i + 0.5)·SAMPLE
  const zOf = (i: number) => -c.stockL + (i + 0.5) * SAMPLE
  const idx = (z: number) => Math.floor((z + c.stockL) / SAMPLE - 0.5)
  let thread: Profile['thread'] = null
  for (const mv of p.moves) {
    if (mv.t0 >= t) break
    if (mv.kind !== 'cut' && mv.kind !== 'thread') continue
    const k = mv.t1 <= t ? 1 : (t - mv.t0) / (mv.t1 - mv.t0)
    const xe = mv.x0 + (mv.x1 - mv.x0) * k, ze = mv.z0 + (mv.z1 - mv.z0) * k
    if (mv.kind === 'thread') {
      // the crest stays at the major diameter; we track how far and how deep the thread has been cut
      const depth = (p.dEnd - mv.x0) / 2
      const zLow = k >= 1 ? mv.z1 : Math.max(mv.z1, Math.min(p.zFace, ze))
      if (zLow < p.zFace) thread = thread ? { z0: Math.min(thread.z0, zLow), z1: p.zFace, depth: Math.max(thread.depth, depth) } : { z0: zLow, z1: p.zFace, depth }
      continue
    }
    const tl = TOOLS[mv.tool - 1]
    if (mv.face) {
      const rr = Math.max(0, xe / 2)
      for (let i = Math.max(0, idx(ze) + 1); i < n; i++) if (zOf(i) > ze) r[i] = Math.min(r[i], rr)
      continue
    }
    if (Math.abs(mv.z1 - mv.z0) < 1e-9) {
      // radial move: a grooving / parting blade cuts [z - width, z] (reference = right edge);
      // the OD tool's nose sits at its left, so it covers [z, z + nose]
      const rr = Math.max(0, Math.min(mv.x0, xe) / 2)
      const [za, zb] = tl.kind === 'od' ? [ze, ze + tl.width] : [ze - tl.width, ze]
      for (let i = Math.max(0, idx(za)); i <= Math.min(n - 1, idx(zb) + 1); i++) { const zi = zOf(i); if (zi >= za - 1e-9 && zi <= zb + 1e-9) r[i] = Math.min(r[i], rr) }
      continue
    }
    // axial / taper move: radius interpolated along the swept Z range
    const za = Math.min(mv.z0, ze), zb = Math.max(mv.z0, ze)
    for (let i = Math.max(0, idx(za)); i <= Math.min(n - 1, idx(zb) + 1); i++) {
      const zi = zOf(i); if (zi < za - 1e-9 || zi > zb + 1e-9) continue
      const u = Math.abs(mv.z1 - mv.z0) > 1e-9 ? (zi - mv.z0) / (mv.z1 - mv.z0) : 0
      const rr = Math.max(0, (mv.x0 + (mv.x1 - mv.x0) * u) / 2)
      r[i] = Math.min(r[i], rr)
    }
  }
  // parted off when the parting band has reached the centre
  let parted = false
  if (c.ops.parting) {
    const zp = p.zFace - c.partL
    const i = idx(zp - 1.5)
    parted = i >= 0 && i < n && r[i] <= 0.01
  }
  return { z0: -c.stockL, r, thread, parted }
}

/** where the tool tip is at time t, plus the active move */
export function toolAt(p: CncProgram, t: number) {
  const mv = p.moves.find(m => t >= m.t0 && t < m.t1) || (t >= p.total ? p.moves[p.moves.length - 1] : p.moves[0])
  if (!mv) return { x: 0, z: 0, mv: null as Move | null }
  const k = mv.t1 > mv.t0 ? Math.max(0, Math.min(1, (t - mv.t0) / (mv.t1 - mv.t0))) : 1
  return { x: mv.x0 + (mv.x1 - mv.x0) * k, z: mv.z0 + (mv.z1 - mv.z0) * k, mv }
}

/* ─────────── recorded runs, experiments ─────────── */
export interface CncRun { n: number; material: CncMaterial; rpm: number; feed: number; doc: number; finish: boolean; finishFeed: number; vc: number; time: number; ra: number; wear: number; volume: number; power: number }
export interface CncDoc { cfg: CncCfg; runs: CncRun[] }
export const toCncRun = (n: number, c: CncCfg, p: CncProgram): CncRun => ({ n, material: c.material, rpm: c.rpm, feed: c.feed, doc: c.doc, finish: c.finish, finishFeed: c.finishFeed, vc: p.vc, time: p.total, ra: p.ra, wear: p.wear, volume: p.volume, power: p.power })

export function cncStarter(expId: string): CncCfg {
  const c = cncDefault()
  switch (expId) {
    case 'cnc-step': return { ...c, rpm: 2000, stockD: 40, ops: { ...c.ops, step: true, chamfer: true }, turnD: 32, turnL: 60, stepD: 25, stepL: 30, feed: 0.2 }
    case 'cnc-finish': return { ...c, rpm: 2000, ops: { ...c.ops, step: true, chamfer: true }, turnD: 32, turnL: 55, stepD: 26, stepL: 25, feed: 0.3 }
    case 'cnc-steel': return { ...c, material: 'ms', rpm: 2500, feed: 0.3, doc: 3 }
    case 'cnc-groove': return { ...c, rpm: 2000, ops: { ...c.ops, grooving: true, parting: true, chamfer: true }, turnD: 32, turnL: 50, partL: 55, grooveZ: 25, grooveW: 4, grooveD: 26, chamfer: 1 }
    case 'cnc-thread': return { ...c, ops: { ...c.ops, step: true, chamfer: true, threading: true }, turnD: 30, turnL: 50, stepD: 20, stepL: 25, threadL: 18, pitch: 1.5, chamfer: 1.5, material: 'ms', rpm: 1600 }
    default: return c
  }
}

export function cncChecks(expId: string, c: CncCfg, p: CncProgram, done: boolean, runs: CncRun[]): { label: string; ok: boolean }[] {
  const ok = !p.errors.length
  const m = CNC_MATERIALS[c.material]
  switch (expId) {
    case 'cnc-face-turn': return [
      { label: 'Facing selected (1 mm)', ok: c.ops.facing && c.faceDepth === 1 },
      { label: 'Plain turning Ø40 → Ø30 over 50 mm', ok: c.stockD === 40 && c.ops.turning && c.turnD === 30 && c.turnL === 50 },
      { label: `Cutting speed within ${m.vc[0]}–${m.vc[1]} m/min`, ok: ok && p.vc >= m.vc[0] && p.vc <= m.vc[1] },
      { label: 'Run the program to the end', ok: ok && done },
    ]
    case 'cnc-step': return [
      { label: 'Ø32 × 60 and Ø25 × 30 steps', ok: c.ops.turning && c.ops.step && c.turnD === 32 && c.turnL === 60 && c.stepD === 25 && c.stepL === 30 },
      { label: '1 × 45° chamfer on the end', ok: c.ops.chamfer && c.chamfer === 1 },
      { label: 'Surface finish Ra ≤ 3.2 µm', ok: ok && p.ra <= 3.2 },
      { label: 'Run the program to the end', ok: ok && done },
    ]
    case 'cnc-finish': return [
      { label: 'Complete runs with 3 or more different finishing feeds', ok: new Set(runs.map(r => (r.finish ? r.finishFeed : r.feed))).size >= 3 },
      { label: 'Use a finishing pass', ok: c.finish },
      { label: 'Achieve Ra ≤ 0.8 µm (N6 finish)', ok: runs.some(r => r.ra <= 0.8) },
      { label: 'Keep the total machining time under 3 minutes', ok: runs.some(r => r.ra <= 0.8 && r.time < 180) },
    ]
    case 'cnc-steel': return [
      { label: 'Material: mild steel', ok: c.material === 'ms' },
      { label: 'Cutting speed within 150–250 m/min', ok: ok && c.material === 'ms' && p.vc >= 150 && p.vc <= 250 },
      { label: 'Spindle power within the 7.5 kW rating', ok: ok && p.power <= MACHINE.kW },
      { label: 'Tool wear for this part under 25 %', ok: ok && p.wear < 25 },
      { label: 'Run the program to the end', ok: ok && done && c.material === 'ms' },
    ]
    case 'cnc-groove': return [
      { label: 'Groove 4 mm wide to Ø26', ok: c.ops.grooving && c.grooveW === 4 && c.grooveD === 26 },
      { label: 'Part off a 55 mm long component', ok: c.ops.parting && c.partL === 55 },
      { label: 'Grooving and parting feeds ≤ 0.1 mm/rev (automatic)', ok: c.ops.grooving && c.ops.parting },
      { label: 'Run the program to the end (part drops off)', ok: ok && done && c.ops.parting },
    ]
    case 'cnc-thread': return [
      { label: 'M20 × 1.5 thread, 18 mm long', ok: c.ops.threading && c.ops.step && c.stepD === 20 && c.pitch === 1.5 && c.threadL === 18 },
      { label: 'Chamfer the thread start', ok: c.ops.chamfer },
      { label: 'Threading feed (rpm × pitch) ≤ 2000 mm/min', ok: c.rpm * c.pitch <= 2000 },
      { label: 'Run the program to the end', ok: ok && done },
    ]
    default: return [{ label: 'Run the program', ok: ok && done }]
  }
}
