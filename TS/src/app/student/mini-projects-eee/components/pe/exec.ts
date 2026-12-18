/* Step-through view of one converter cycle: at sample k of the simulated (steady-state) cycle,
   which devices conduct, which gates are pulsed, and what just happened (the last switching event). */
import { PDEFS, type Sim } from './engine'

export interface ExecState {
  on: Set<string>          // conducting devices (names as drawn on the schematic; 'P' / 'N' for converter groups)
  gate: Set<string>        // devices whose gate pulse is present
  flow: boolean            // load current is flowing
  deg: number              // position in the cycle, degrees
  tLabel: string           // time in the cycle
  now: string              // what is happening at this instant
  event: string            // the most recent switching event
  vals: { label: string; value: string }[]
}

const list = (s: Set<string>) => [...s].join(', ')
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '—')

/** Conducting devices and gate pulses at sample k. */
const PEAK = new WeakMap<Sim, number>()
const peak = (s: Sim) => { let p = PEAK.get(s); if (p === undefined) { p = Math.max(1e-9, ...s.w.io.map(Math.abs)); PEAK.set(s, p) } return p }
type Dev = { on: Set<string>; gate: Set<string> }
const CACHE = new WeakMap<Sim, Dev[]>()
/** Device states for every sample of the cycle, worked out once per simulation. */
function devices(id: string, s: Sim, v: Record<string, number>, k: number): Dev {
  let all = CACHE.get(s)
  if (!all) { all = s.w.vo.map((_, j) => devicesAt(id, s, v, j)); CACHE.set(s, all) }
  return all[k]
}
function devicesAt(id: string, s: Sim, v: Record<string, number>, k: number): Dev {
  const kind = PDEFS[id].kind, w = s.w, N = w.vo.length
  const imax = peak(s)
  const eps = imax * 1e-4
  const io = w.io[k], is = w.is?.[k] ?? 0, vs = w.vs?.[k] ?? 0
  const g1 = !!w.g1?.[k], g2 = !!w.g2?.[k]
  const on = new Set<string>(), gate = new Set<string>()
  const add = (S: Set<string>, ...n: string[]) => n.forEach(x => S.add(x))
  switch (kind) {
    case 'hw':
      if (is > eps) add(on, 'T₁'); else if (io > eps) add(on, 'D_F')
      if (g1) add(gate, 'T₁')
      break
    case 'fw': case 'drive':
      if (is > eps) add(on, 'T₁', 'T₂'); else if (is < -eps) add(on, 'T₃', 'T₄')
      if (g1) add(gate, 'T₁', 'T₂'); if (g2) add(gate, 'T₃', 'T₄')
      break
    case 'semi':
      if (is > eps) add(on, 'T₁', 'D₂')
      else if (is < -eps) add(on, 'T₃', 'D₄')
      else if (io > eps) { if (vs < 0) add(on, 'T₁', 'D₄'); else add(on, 'T₃', 'D₂') }   // freewheeling through one SCR and the opposite diode
      if (g1) add(gate, 'T₁'); if (g2) add(gate, 'T₃')
      break
    case '3ph': {
      // the pair fired most recently (30° + 60°·j + α) carries the current; j order ab, ac, bc, ba, ca, cb
      const th = ((k + 0.5) / N) * 360
      let best = 0, age = 1e9
      for (let j = 0; j < 6; j++) { const a = (((th - (30 + 60 * j + v.a)) % 360) + 360) % 360; if (a < age) { age = a; best = j } }
      const UP = ['T₁', 'T₁', 'T₃', 'T₃', 'T₅', 'T₅'], DN = ['T₆', 'T₂', 'T₂', 'T₄', 'T₄', 'T₆']
      if (Math.abs(io) > eps) add(on, UP[best], DN[best])
      if (g1) add(gate, UP[best], DN[best])
      break
    }
    case 'chop':
      if (g1) add(on, 'S'); else if (io > eps) add(on, 'D_F')
      if (g1) add(gate, 'S')
      break
    case 'buck': case 'boost': case 'bb':
      if (g1) add(on, 'S'); else if (io > eps) add(on, 'D')
      if (g1) add(gate, 'S')
      break
    case 'inv': {
      const vo = w.vo[k]
      // positive output: S₁ and S₂ gated; current against the voltage returns through their anti-parallel diodes
      if (vo > 1e-6) { add(gate, 'S₁', 'S₂'); add(on, io >= -eps ? 'S₁' : 'D₁', io >= -eps ? 'S₂' : 'D₂') }
      else if (vo < -1e-6) { add(gate, 'S₃', 'S₄'); add(on, io <= eps ? 'S₃' : 'D₃', io <= eps ? 'S₄' : 'D₄') }
      break
    }
    case 'acvc':
      if (io > eps) add(on, 'T₁'); else if (io < -eps) add(on, 'T₂')
      if (g1) add(gate, 'T₁'); if (g2) add(gate, 'T₂')
      break
    case 'cyclo':
      if (io > eps) add(on, 'P'); else if (io < -eps) add(on, 'N')
      if (g1) add(gate, 'P'); if (g2) add(gate, 'N')
      break
  }
  return { on, gate }
}

const same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every(x => b.has(x))

export function execState(id: string, s: Sim, v: Record<string, number>, kIn: number): ExecState {
  const kind = PDEFS[id].kind, w = s.w, N = w.vo.length
  const k = ((Math.floor(kIn) % N) + N) % N
  const cur = devices(id, s, v, k)
  const deg = ((k + 0.5) / N) * 360
  const tSec = (k + 0.5) / N * s.T
  const tLabel = s.T < 2e-3 ? `${f(tSec * 1e6, 1)} µs` : `${f(tSec * 1e3, 2)} ms`
  const ac = !['chop', 'buck', 'boost', 'bb'].includes(kind)
  const imax = peak(s)
  const flow = Math.abs(w.io[k]) > imax * 1e-4

  // what is happening now
  let now: string
  if (!cur.on.size) now = kind === 'inv' ? 'Output shorted / zero state: no switch pair applies the DC voltage (v₀ = 0).' : 'All devices are OFF — no current flows through the load.'
  else if (kind === 'cyclo') now = `${cur.on.has('P') ? 'P-converter (positive group)' : 'N-converter (negative group)'} is conducting.`
  else {
    const names = list(cur.on)
    const extra =
      kind === 'semi' && !(w.is?.[k]) ? ' — freewheeling: the load current circulates, v₀ = 0' :
        kind === 'hw' && cur.on.has('D_F') ? ' — freewheeling diode carries the load current, v₀ = 0' :
          (kind === 'chop' || kind === 'buck' || kind === 'boost' || kind === 'bb') && cur.on.has('S') ? ' — switch ON, energy flows from the source' :
            (kind === 'chop' || kind === 'buck' || kind === 'boost' || kind === 'bb') ? ' — switch OFF, the inductor current keeps flowing through the diode' :
              kind === 'inv' && [...cur.on].some(x => x.startsWith('D')) ? ' — current returns through the diodes (energy goes back to C_dc)' :
                (kind === 'fw' || kind === 'drive') && (w.vo[k] < 0) ? ' — v₀ is negative here: the inductance keeps the SCRs on after the supply reverses' : ''
    now = `${names} ${cur.on.size > 1 ? 'are' : 'is'} conducting${extra}.`
  }

  // the last switching event before this instant (searching back through the cycle)
  let event = ''
  let prev = cur
  for (let q = 1; q < N; q++) {
    const j = (k - q + N) % N
    const d = devices(id, s, v, j)
    if (!same(d.on, prev.on)) {
      const at = (j + 1) % N, atDeg = ((at + 0.5) / N) * 360
      const turnedOn = [...prev.on].filter(x => !d.on.has(x)), turnedOff = [...d.on].filter(x => !prev.on.has(x))
      const when = ac ? `at θ = ${f(atDeg, 0)}°` : `at t = ${s.T < 2e-3 ? f(((at + 0.5) / N) * s.T * 1e6, 1) + ' µs' : f(((at + 0.5) / N) * s.T * 1e3, 2) + ' ms'}`
      const gated = devices(id, s, v, at).gate
      const parts: string[] = []
      if (turnedOn.length) parts.push(`${turnedOn.join(', ')} turned ON ${turnedOn.some(x => gated.has(x)) ? '(gate pulse)' : '(forward-biased)'}`)
      if (turnedOff.length) parts.push(`${turnedOff.join(', ')} turned OFF ${Math.abs(w.io[at]) < imax * 1e-4 ? '(current fell to zero)' : '(commutated)'}`)
      event = `${parts.join(' · ')} ${when}`
      break
    }
    prev = d
  }
  if (!event) event = cur.on.size ? 'Conduction is continuous — no switching in this cycle.' : 'No device turns on in this cycle.'

  const vals: { label: string; value: string }[] = []
  if (w.vs) vals.push({ label: kind === '3ph' ? 'v_an' : 'v_s', value: `${f(w.vs[k], 0)} V` })
  vals.push({ label: kind === 'drive' ? 'v_a' : 'v₀', value: `${f(w.vo[k], 0)} V` })
  vals.push({ label: kind === 'buck' || kind === 'boost' || kind === 'bb' ? 'i_L' : kind === 'drive' ? 'i_a' : 'i₀', value: `${f(w.io[k], 2)} A` })
  return { on: cur.on, gate: cur.gate, flow, deg, tLabel, now, event, vals }
}
