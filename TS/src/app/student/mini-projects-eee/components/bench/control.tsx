/* Control Systems Lab: seven experiments. Responses are integrated in the time domain (Runge–Kutta). */
import type { EeeExperiment } from '../experiments'
import { C, INF, PI, R2D, abs, ans, arg, choice, ctl, cubic, fmt as f, pick, pts, range, simTF, sineTest, tfAt, type BenchDef, type Vals } from './core'
import { Blk, Board, Cap, Dot, Ground, Meter, Motor, Res, Src, Sum, T, Tip, Wire } from './draw'

const CRO: EeeExperiment['apparatus'][0] = ['Digital storage oscilloscope', '100 MHz, 2 channel', 'Digital', '1']
const GEN: EeeExperiment['apparatus'][0] = ['Function generator', '0.01 Hz – 1 MHz', 'Sine / square / ramp', '1']
const SIMK: EeeExperiment['apparatus'][0] = ['Linear system simulator kit', '±12 V', 'Op-amp based', '1']
const db = (x: number) => 20 * Math.log10(x)
type P = [number, number][]

/* ── feedback loop diagram shared by four experiments ── */
const Loop = ({ on, g, gc, r, c, label }: { on: boolean; g: string[]; gc?: string[]; r: string; c: string; label: string }) => (
  <Board label={label}>
    <Wire on={on} d="M40 120H136M164 120H250" /><Wire on={on} d={gc ? 'M350 120H400M560 120H680' : 'M250 120H300M500 120H680'} /><Wire on={on} d="M620 120V225H150V134" />
    <Tip x={136} y={120} /><Tip x={gc ? 250 : 300} y={120} />{gc && <Tip x={400} y={120} />}<Tip x={684} y={120} /><Tip x={150} y={134} deg={-90} /><Dot x={620} y={120} />
    <Sum x={150} y={120} />
    {gc ? <><Blk x={300} y={120} w={100} h={64} lines={gc} c="#ff8a3d" /><Blk x={480} y={120} w={160} h={64} lines={g} /></> : <Blk x={400} y={120} w={200} h={70} lines={g} />}
    <T x={66} y={104} c="#fdba74">{`R(s) ${r}`}</T><T x={650} y={104} c="#4ade80">{`C(s) ${c}`}</T><T x={206} y={104} c="#94a3b8">E(s)</T><T x={385} y={216} c="#94a3b8" s={12}>Unity feedback, H(s) = 1</T>
  </Board>
)

/* ═════════ 1 · second-order time response ═════════ */
const s2T = (v: Vals) => Math.min(100, Math.max(10, v.z < 1 ? 5 / v.z : 12 * v.z)) / v.wn
const s2 = (v: Vals, T = s2T(v), N = 2000) => simTF([v.wn ** 2], [1, 2 * v.z * v.wn, v.wn ** 2], () => v.A, T, N)
const mpTh = (z: number) => (z < 1 ? 100 * Math.exp((-PI * z) / Math.sqrt(1 - z * z)) : 0)
const step2: BenchDef = {
  topic: 'time', name: 'Second-order response',
  exp: {
    id: 'cs-step2', lab: 'control', level: 'Beginner', minutes: 30, title: 'Time Response of a Second-Order System', short: 'Second-order response',
    aim: 'To obtain the step response of a second-order system for different damping ratios, and to measure its rise time, peak time, peak overshoot and settling time.',
    theory: [
      'The standard second-order system is C(s)/R(s) = ω_n² / (s² + 2ζω_n s + ω_n²). The damping ratio ζ decides the shape of the response and the natural frequency ω_n decides its speed.',
      'ζ < 1 is underdamped: the output overshoots and oscillates at the damped frequency ω_d = ω_n√(1 − ζ²). ζ = 1 is critically damped: the fastest response without overshoot. ζ > 1 is overdamped and slow.',
      'The peak overshoot depends only on ζ. The settling time depends on the product ζω_n, which is the distance of the poles from the imaginary axis.',
      'The 2 % settling time formula 4/(ζω_n) uses the envelope of the oscillation, so the time read from the actual response can be somewhat different.',
    ],
    formulas: ['M_p = 100 e^(−πζ/√(1−ζ²)) %', 't_p = π / ω_d', 't_r = (π − θ) / ω_d,  θ = cos⁻¹ζ', 't_s ≈ 4 / (ζω_n)  (2 %)', 'ω_d = ω_n √(1 − ζ²)'],
    procedure: ['Set ω_n = 5 rad/s, step size A = 1 V and ζ = 0.2. Press Run Simulation.', 'Read the peak value, peak time, rise time and settling time. Press Record reading.', 'Repeat for ζ = 0.4, 0.6, 0.8 and 1.0. Notice how the overshoot disappears.', 'Keep ζ constant and change ω_n: the overshoot stays the same but the response becomes faster.', 'Calculate M_p and t_p from the formulas and compare them with the readings.'],
    apparatus: [SIMK, GEN, CRO, ['Connecting leads', '—', 'BNC and patch cords', 'As required']],
    precautions: ['Keep the step small enough that the op-amps do not saturate.', 'Use a square wave slow enough for the output to settle before the next edge.', 'Use the DC coupling setting on the oscilloscope.'],
    viva: [['What is the damping ratio?', 'The ratio of the actual damping to the critical damping of the system.'], ['Which quantity depends only on ζ?', 'The peak overshoot. The rise, peak and settling times also depend on ω_n.'], ['What are the poles of an underdamped system?', 'A complex conjugate pair, s = −ζω_n ± jω_d, in the left half of the s-plane.'], ['What happens when ζ = 0?', 'The poles lie on the imaginary axis and the output oscillates forever at ω_n.'], ['Which range of ζ is common in practice?', 'About 0.4 to 0.8, a good compromise between speed and overshoot.']],
  },
  ctls: [ctl('z', 'Damping ratio (ζ)', '', 0.05, 2, 0.01), ctl('wn', 'Natural frequency (ω_n)', 'rad/s', 1, 20, 0.5), ctl('A', 'Step input (A)', 'V', 1, 10, 0.5)],
  init: { z: 0.2, wn: 5, A: 1 }, sweep: { k: 'z', label: 'Damping ratio', unit: '', span: 0.5 },
  solve: v => {
    const y = s2(v), A = v.A
    let k = 0; y.forEach((p, i) => { if (p[1] > y[k][1]) k = i })
    const over = y[k][1] > A * 1.0005
    const cross = (lv: number) => { const i = y.findIndex(p => p[1] >= lv * A); return i < 1 ? NaN : y[i - 1][0] + ((lv * A - y[i - 1][1]) / (y[i][1] - y[i - 1][1])) * (y[i][0] - y[i - 1][0]) }
    let ts = 0; for (let i = y.length - 1; i >= 0; i--) if (Math.abs(y[i][1] - A) > 0.02 * A) { ts = y[i][0]; break }
    return { cmax: y[k][1], Mp: over ? (100 * (y[k][1] - A)) / A : 0, tp: over ? y[k][0] : NaN, tr: over ? cross(1) : cross(0.9) - cross(0.1), ts, css: A }
  },
  theory: v => ({ m: 'Mp', label: 'Overshoot M_p', value: mpTh(v.z), unit: '%', formula: 'M_p = 100 e^(−πζ/√(1−ζ²))', floor: 5 }),
  meters: [{ k: 'cmax', label: 'Peak output', sym: 'C_max', unit: 'V', dp: 3, ico: 'V' }, { k: 'Mp', label: 'Peak overshoot', sym: 'M_p', unit: '%', dp: 2, ico: '%' }, { k: 'tr', label: 'Rise time', sym: 't_r', unit: 's', dp: 3, ico: 't' }, { k: 'tp', label: 'Peak time', sym: 't_p', unit: 's', dp: 3, ico: 't' }, { k: 'ts', label: 'Settling time', sym: 't_s', unit: 's', dp: 3, ico: 't' }],
  cols: [{ k: 'z', label: 'ζ', dp: 2, src: 'in' }, { k: 'wn', label: 'ω_n', unit: 'rad/s', dp: 1, src: 'in' }, { k: 'tr', label: 't_r', unit: 's', dp: 3, src: 'out' }, { k: 'tp', label: 't_p', unit: 's', dp: 3, src: 'out' }, { k: 'ts', label: 't_s', unit: 's', dp: 3, src: 'out' }, { k: 'Mp', label: 'M_p measured', unit: '%', dp: 2, src: 'out' }, { k: 'th', label: 'M_p theory', unit: '%', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: s2T,
  graphs: (v, rows, on) => {
    const T = s2T(v), y = on ? s2(v, T, 500) : []
    return [
      { title: 'Step response c(t)', x: 'Time (s)', y: 'Output (V)', series: [{ label: 'Input r(t)', color: C.mu, dashed: true, pts: [[0, v.A], [T, v.A]] }, { label: 'Output c(t)', color: C.cy, pts: y }] },
      { title: 'Peak overshoot vs damping ratio', x: 'Damping ratio ζ', y: 'M_p (%)', series: [{ label: 'Theory', color: C.mu, dashed: true, pts: range(0.05, 1, 40).map(z => [z, mpTh(z)]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => r.in.z, r => r.out.Mp) }] },
      { title: 'Effect of damping (same ω_n)', x: 'Time (s)', y: 'c(t) / A', series: [[0.1, C.re], [0.4, C.or], [0.7, C.gr], [1, C.cy], [2, C.vi]].map(([z, c]) => ({ label: `ζ = ${z}`, color: c as string, pts: simTF([v.wn ** 2], [1, 2 * (z as number) * v.wn, v.wn ** 2], () => 1, 15 / v.wn, 250) })) },
    ]
  },
  summary: (v, o) => [['Type of response', v.z < 1 ? 'Underdamped' : v.z === 1 ? 'Critically damped' : 'Overdamped'], ['Damped frequency (ω_d)', v.z < 1 ? `${f(v.wn * Math.sqrt(1 - v.z ** 2))} rad/s` : 'No oscillation'], ['Poles', v.z < 1 ? `−${f(v.z * v.wn)} ± j${f(v.wn * Math.sqrt(1 - v.z ** 2))}` : `−${f(v.wn * (v.z - Math.sqrt(v.z ** 2 - 1)))}, −${f(v.wn * (v.z + Math.sqrt(v.z ** 2 - 1)))}`], ['Overshoot (M_p)', `${f(o.Mp)} %`], ['Settling time (t_s)', `${f(o.ts, 3)} s`]],
  answers: v => { const u = v.z < 1, wd = v.wn * Math.sqrt(Math.max(0, 1 - v.z ** 2)); return [
    ans('mp', 'Peak overshoot M_p', '%', mpTh(v.z), u ? [`M_p = 100 e^(−π × ${v.z} / √(1 − ${v.z}²))`, `= ${f(mpTh(v.z))} %`] : ['ζ ≥ 1, so there is no overshoot: M_p = 0']),
    ans('wd', 'Damped frequency ω_d', 'rad/s', wd, u ? [`ω_d = ${v.wn} × √(1 − ${v.z}²) = ${f(wd, 3)} rad/s`] : ['ζ ≥ 1: no oscillation, ω_d = 0']),
    ans('ts', 'Settling time 4/(ζω_n)', 's', 4 / (v.z * v.wn), [`t_s = 4 / (${v.z} × ${v.wn}) = ${f(4 / (v.z * v.wn), 3)} s`]),
  ] },
  checks: rows => [{ label: 'Record an underdamped and a critically damped or overdamped response', ok: rows.some(r => r.in.z < 1) && rows.some(r => r.in.z >= 1) }],
  verdict: 'Overshoot falls as damping increases.',
  diagram: (v, o, on) => <Board label="Second-order system test">
    <Wire on={on} d="M110 130H250M470 130H600" /><Tip x={250} y={130} /><Tip x={584} y={130} />
    <Src x={90} y={130} label="Step input" val={`A = ${v.A} V`} /><Blk x={360} y={130} w={220} h={86} lines={['ω_n² / (s² + 2ζω_n s + ω_n²)', `ζ = ${v.z},  ω_n = ${v.wn} rad/s`]} />
    <Meter x={600} y={130} t="CRO" val={on ? `C_max = ${f(o.cmax)} V` : undefined} c="#4ade80" /><T x={360} y={230} c="#94a3b8">{v.z < 1 ? 'Underdamped (ζ < 1)' : v.z === 1 ? 'Critically damped (ζ = 1)' : 'Overdamped (ζ > 1)'}</T>
  </Board>,
  model: 'ideal linear second-order system; the response is integrated numerically and the times are read from it.',
}

/* ═════════ 2 · transfer function of a DC servomotor ═════════ */
const SM = { Ra: 2, La: 0.005, K: 0.1, B: 0.001 }
const smDen = SM.Ra * SM.B + SM.K ** 2
const smTau = (v: Vals) => (SM.Ra * v.J * 1e-3) / smDen
const smSim = (v: Vals, N = 1500) => simTF([SM.K], [SM.La * v.J * 1e-3, SM.Ra * v.J * 1e-3 + SM.La * SM.B, smDen], () => v.Va, 7 * smTau(v), N)
const servo: BenchDef = {
  topic: 'time', name: 'DC servomotor',
  exp: {
    id: 'cs-motor', lab: 'control', level: 'Intermediate', minutes: 35, title: 'Transfer Function of an Armature-Controlled DC Servomotor', short: 'Servomotor transfer function',
    aim: 'To determine the gain constant and the mechanical time constant of an armature-controlled DC servomotor from its speed response, and to write its transfer function.',
    theory: [
      'With constant field current the torque is T = K_t i_a and the back EMF is e_b = K_b ω. The armature circuit gives V_a = R_a i_a + L_a di_a/dt + e_b.',
      'The armature inductance is very small, so the speed responds almost like a first-order system: ω(s)/V_a(s) = K_m / (1 + sτ_m).',
      'K_m is the final speed per volt. τ_m is the time taken to reach 63.2 % of the final speed after the voltage is applied.',
      'A larger inertia makes the motor slower to respond but does not change its final speed.',
    ],
    formulas: ['ω(s)/V_a(s) = K_m / (1 + sτ_m)', 'K_m = K_t / (R_a B + K_t K_b)', 'τ_m = R_a J / (R_a B + K_t K_b)', 'ω = 2πN / 60'],
    procedure: ['Set V_a = 12 V and the load inertia J = 10 × 10⁻³ kg·m². Press Run Simulation.', 'Read the final speed and the time taken to reach 63.2 % of it. Record the reading.', 'Change the inertia (fit another disc) and repeat for at least five values.', 'Change V_a and record again: the time constant should not change.', 'Calculate K_m and τ_m and write the transfer function.'],
    apparatus: [['DC servomotor', '24 V, 2000 rpm', 'Armature-controlled', '1'], ['Regulated DC supply', '0–30 V, 5 A', 'Digital', '1'], ['Inertia discs', '2–50 × 10⁻³ kg·m²', 'Steel', '1 set'], ['Tachogenerator / speed sensor', '0–3000 rpm', 'Optical', '1'], CRO],
    precautions: ['Switch on the field before the armature supply.', 'Let the motor stop completely before every step test.', 'Tighten the inertia disc before running.'],
    viva: [['What is a transfer function?', 'The ratio of the Laplace transform of the output to that of the input, with zero initial conditions.'], ['Why can L_a be neglected?', 'The electrical time constant L_a/R_a is much smaller than the mechanical time constant.'], ['How is the time constant read from the response?', 'It is the time at which the speed reaches 63.2 % of its final value.'], ['How does a servomotor differ from an ordinary DC motor?', 'It has low rotor inertia, a linear torque-speed curve and a quick response in both directions.'], ['What does the back EMF do?', 'It acts as built-in negative feedback and adds damping.']],
  },
  ctls: [ctl('J', 'Load inertia (J) ×10⁻³', 'kg·m²', 2, 50, 1), ctl('Va', 'Armature voltage (V_a)', 'V', 2, 24, 0.5)],
  init: { J: 10, Va: 12 }, sweep: { k: 'J', label: 'Load inertia', unit: '×10⁻³ kg·m²', span: 20 },
  solve: v => {
    const y = smSim(v), w = y[y.length - 1][1], i = y.findIndex(p => p[1] >= 0.632 * w)
    const t = y[i - 1][0] + ((0.632 * w - y[i - 1][1]) / (y[i][1] - y[i - 1][1])) * (y[i][0] - y[i - 1][0])
    return { w, N: (w * 60) / (2 * PI), tau: t * 1000, Km: w / v.Va, Ia: (SM.B * w) / SM.K, Eb: SM.K * w }
  },
  theory: v => ({ m: 'tau', label: 'Time constant τ_m', value: smTau(v) * 1000, unit: 'ms', formula: 'τ_m = R_a J / (R_a B + K_t K_b)' }),
  meters: [{ k: 'N', label: 'Final speed', sym: 'N', unit: 'rpm', dp: 0, ico: 'N' }, { k: 'w', label: 'Final speed', sym: 'ω', unit: 'rad/s', dp: 1, ico: 'ω' }, { k: 'tau', label: 'Time to 63.2 %', sym: 'τ_m', unit: 'ms', dp: 1, ico: 't' }, { k: 'Ia', label: 'Armature current', sym: 'I_a', unit: 'A', dp: 2, ico: 'A' }, { k: 'Eb', label: 'Back EMF', sym: 'E_b', unit: 'V', dp: 2, ico: 'V' }],
  cols: [{ k: 'J', label: 'J ×10⁻³', unit: 'kg·m²', dp: 0, src: 'in' }, { k: 'Va', label: 'V_a', unit: 'V', dp: 1, src: 'in' }, { k: 'N', label: 'Speed', unit: 'rpm', dp: 0, src: 'out' }, { k: 'Km', label: 'K_m', unit: 'rad/s/V', dp: 2, src: 'out' }, { k: 'tau', label: 'τ_m measured', unit: 'ms', dp: 1, src: 'out' }, { k: 'th', label: 'τ_m theory', unit: 'ms', dp: 1, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => 7 * smTau(v),
  graphs: (v, rows, on) => { const y = on ? smSim(v, 300) : [], t = smTau(v), w = (SM.K / smDen) * v.Va; return [
    { title: 'Speed response', x: 'Time (s)', y: 'Speed ω (rad/s)', series: [{ label: 'Speed', color: C.cy, pts: y }, { label: '63.2 % level', color: C.or, dashed: true, pts: [[0, 0.632 * w], [7 * t, 0.632 * w]] }] },
    { title: 'Time constant vs inertia', x: 'J (×10⁻³ kg·m²)', y: 'τ_m (ms)', series: [{ label: 'Theory', color: C.mu, dashed: true, pts: [[2, smTau({ J: 2 }) * 1000], [50, smTau({ J: 50 }) * 1000]] }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => r.in.J, r => r.out.tau) }] },
    { title: 'Final speed vs armature voltage', x: 'V_a (V)', y: 'ω (rad/s)', series: [{ label: 'Theory', color: C.mu, dashed: true, pts: [[0, 0], [24, (SM.K / smDen) * 24]] }, { label: 'Your readings', color: C.gr, dots: true, pts: pts(rows, r => r.in.Va, r => r.out.w) }] },
  ] },
  summary: (v, o) => [['Gain constant (K_m)', `${f(o.Km)} rad/s/V`], ['Time constant (τ_m)', `${f(o.tau / 1000, 3)} s`], ['Transfer function', `${f(o.Km)} / (1 + ${f(o.tau / 1000, 3)}s)`], ['Electrical time constant', `${f((SM.La / SM.Ra) * 1000, 1)} ms`], ['Final speed (N)', `${f(o.N, 0)} rpm`]],
  answers: v => [ans('km', 'Gain constant K_m', 'rad/s/V', SM.K / smDen, [`K_m = K_t / (R_a B + K_t K_b) = 0.1 / (2 × 0.001 + 0.1 × 0.1)`, `= ${f(SM.K / smDen)} rad/s per volt`]), ans('tau', 'Time constant τ_m', 'ms', smTau(v) * 1000, [`τ_m = R_a J / (R_a B + K_t K_b) = 2 × ${f(v.J / 1000, 3)} / 0.012`, `= ${f(smTau(v) * 1000, 1)} ms`]), ans('n', 'Final speed', 'rpm', ((SM.K / smDen) * v.Va * 60) / (2 * PI), [`ω = K_m V_a = ${f(SM.K / smDen)} × ${v.Va} = ${f((SM.K / smDen) * v.Va)} rad/s`, `N = 60ω / 2π = ${f(((SM.K / smDen) * v.Va * 60) / (2 * PI), 0)} rpm`])],
  checks: rows => [{ label: 'Record readings at two armature voltages', ok: new Set(rows.map(r => r.in.Va)).size >= 2 }],
  verdict: 'The servomotor behaves as a first-order system.',
  diagram: (v, o, on) => <Board label="Armature-controlled DC servomotor">
    <Wire on={on} d="M90 110V60H430V95M430 175V215H90V150" /><Src x={90} y={130} val={`V_a = ${v.Va} V`} /><Res x={190} y={60} label="R_a" val="2 Ω" /><Res x={290} y={60} label="L_a" val="5 mH" /><Meter x={370} y={60} t="A" val={on ? `${f(o.Ia)} A` : undefined} />
    <Motor kind="dc" x={430} y={135} label="Servomotor" spin={on} period={Math.max(0.35, 60 / Math.max(20, o.N / 6))} /><rect x="470" y="129" width="70" height="12" fill="#94a3b8" /><rect x="540" y="92" width={20 + v.J * 0.7} height="86" rx="4" fill="#64748b" stroke="#cbd5e1" /><T x={570} y={205} c="#fdba74">{`J = ${v.J} ×10⁻³`}</T>
    <T x={570} y={74} c="#4ade80">{on ? `N = ${f(o.N, 0)} rpm` : 'Inertia disc'}</T><T x={260} y={250} c="#94a3b8" s={12}>K_t = K_b = 0.1,  B = 0.001 N·m·s/rad,  constant field</T>
  </Board>,
  model: 'armature resistance, inductance, inertia and viscous friction are included; magnetic saturation and brush drop are not.',
}

/* ═════════ 3 · steady-state error ═════════ */
const ESS: { num: (K: number) => number[]; den: number[]; T: number; g: string }[] = [
  { num: K => [K], den: [0.2, 1.2, 1], T: 10, g: 'K / (s+1)(0.2s+1)' }, { num: K => [K], den: [0.2, 1, 0], T: 24, g: 'K / s(0.2s+1)' }, { num: K => [K, K], den: [0.1, 1, 0, 0], T: 60, g: 'K(s+1) / s²(0.1s+1)' }]
const INP = ['Step', 'Ramp', 'Parabolic'], inp = (k: number) => (t: number) => (k === 0 ? 1 : k === 1 ? t : (t * t) / 2)
const essSim = (v: Vals, N = 900): { c: P; e: P; T: number } => {
  const s = ESS[v.type], n = s.num(v.K), den = s.den.map((d, i) => d + (n[i - (s.den.length - n.length)] ?? 0)), u = inp(v.inp)
  const c = simTF(n, den, u, s.T, N); return { c, e: c.map(([t, y]) => [t, u(t) - y]), T: s.T }
}
const essTh = (v: Vals) => (v.inp < v.type ? 0 : v.inp > v.type ? INF : v.inp === 0 ? 1 / (1 + v.K) : 1 / v.K)
const essExp: BenchDef = {
  topic: 'ess', name: 'System type & error',
  exp: {
    id: 'cs-ess', lab: 'control', level: 'Intermediate', minutes: 35, title: 'Steady-State Error of Type 0, Type 1 and Type 2 Systems', short: 'Steady-state error',
    aim: 'To measure the steady-state error of unity-feedback systems of different types for step, ramp and parabolic inputs, and to study the effect of the loop gain.',
    theory: [
      'The type of a system is the number of open-loop poles at the origin (pure integrators) in G(s)H(s).',
      'The steady-state error is found with the error constants: K_p = lim G(s), K_v = lim sG(s) and K_a = lim s²G(s), as s → 0.',
      'A type 0 system follows a step with a finite error and cannot follow a ramp. A type 1 system follows a step with zero error and a ramp with a finite error. A type 2 system also follows a parabola with a finite error.',
      'Raising the gain K reduces a finite error, but too much gain can make a real system oscillate.',
    ],
    formulas: ['Step:  e_ss = 1 / (1 + K_p)', 'Ramp:  e_ss = 1 / K_v', 'Parabola:  e_ss = 1 / K_a', 'e_ss = lim sE(s) as s → 0'],
    procedure: ['Choose Type 0, the step input and K = 2. Run the simulation and record the steady-state error.', 'Increase K in steps and record the error each time.', 'Change to the ramp input and observe that the error keeps growing.', 'Repeat with the Type 1 system (step and ramp) and the Type 2 system (ramp and parabola).', 'Fill in the 3 × 3 table of error against system type and input.'],
    apparatus: [SIMK, GEN, CRO, ['Gain potentiometer', '0–20', '10-turn', '1']],
    precautions: ['Wait until the transient is over before reading the error.', 'Keep the ramp slow enough that the amplifiers do not saturate.', 'Check that the closed loop is stable before reading the error: the final value theorem is only valid for stable systems.'],
    viva: [['What is the type of a system?', 'The number of poles of the open-loop transfer function at the origin.'], ['What is the difference between type and order?', 'Type counts the poles at the origin. Order is the highest power of s in the characteristic equation.'], ['How can the steady-state error to a step be made zero?', 'Add an integrator, which raises the system type to 1.'], ['When is the final value theorem valid?', 'Only when sE(s) has all its poles in the left half-plane, that is, when the system is stable.'], ['What is the unit of K_v?', 'Per second (s⁻¹).']],
  },
  ctls: [choice('type', 'System type', ['Type 0', 'Type 1', 'Type 2']), choice('inp', 'Test input', INP), ctl('K', 'Loop gain (K)', '', 0.5, 20, 0.5)],
  init: { type: 0, inp: 0, K: 2 }, sweep: { k: 'K', label: 'Loop gain', unit: '', span: 5 },
  solve: v => { const { c, e, T } = essSim(v), a = e[e.length - 1][1], b = e[Math.floor(e.length * 0.85)][1], grow = Math.abs(a) > 0.05 && a - b > 0.03 * Math.abs(a); return { ess: grow ? INF : Math.abs(a) < 5e-4 ? 0 : a, css: c[c.length - 1][1], r: inp(v.inp)(T), Kp: v.type === 0 ? v.K : INF, Kv: v.type === 0 ? 0 : v.type === 1 ? v.K : INF, Ka: v.type < 2 ? 0 : v.K } },
  theory: v => ({ m: 'ess', label: 'Steady-state error e_ss', value: essTh(v), unit: '', formula: v.inp === 0 ? 'e_ss = 1/(1 + K_p)' : v.inp === 1 ? 'e_ss = 1/K_v' : 'e_ss = 1/K_a', floor: 0.02 }),
  meters: [{ k: 'r', label: 'Input at the end', sym: 'r', unit: '', dp: 2, ico: 'r' }, { k: 'css', label: 'Output at the end', sym: 'c', unit: '', dp: 3, ico: 'c' }, { k: 'ess', label: 'Steady-state error', sym: 'e_ss', unit: '', dp: 4, ico: 'e' }, { k: 'Kp', label: 'Position constant', sym: 'K_p', unit: '', dp: 1, ico: 'K' }, { k: 'Kv', label: 'Velocity constant', sym: 'K_v', unit: 's⁻¹', dp: 1, ico: 'K' }, { k: 'Ka', label: 'Acceleration constant', sym: 'K_a', unit: 's⁻²', dp: 1, ico: 'K' }],
  cols: [{ k: 'type', label: 'Type', dp: 0, src: 'in' }, { k: 'inp', label: 'Input', dp: 0, src: 'in', labels: INP }, { k: 'K', label: 'K', dp: 1, src: 'in' }, { k: 'ess', label: 'e_ss measured', dp: 4, src: 'out' }, { k: 'th', label: 'e_ss theory', dp: 4, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => ESS[v.type].T,
  graphs: (v, rows, on) => { const s = on ? essSim(v, 400) : { c: [], e: [], T: 1 }; return [
    { title: 'Input and output', x: 'Time (s)', y: 'Amplitude', series: [{ label: 'Input r(t)', color: C.mu, dashed: true, pts: on ? range(0, s.T, 100).map(t => [t, inp(v.inp)(t)]) : [] }, { label: 'Output c(t)', color: C.cy, pts: s.c }] },
    { title: 'Finite error vs gain', x: 'Loop gain K', y: 'e_ss', series: [{ label: '1/(1+K)', color: C.mu, dashed: true, pts: range(0.5, 20, 50).map(K => [K, 1 / (1 + K)]) }, { label: '1/K', color: C.vi, dashed: true, pts: range(0.5, 20, 50).map(K => [K, 1 / K]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.inp === r.in.type), r => r.in.K, r => r.out.ess) }], note: 'Plotted for readings where the input matches the system type.' },
    { title: 'Error e(t)', x: 'Time (s)', y: 'e(t)', series: [{ label: 'Error', color: C.re, pts: s.e }] },
  ] },
  summary: (v, o) => [['System type', String(v.type)], ['Input', INP[v.inp]], ['Steady-state error', f(o.ess, 4)], ['Error constant in use', v.inp === 0 ? `K_p = ${f(o.Kp, 1)}` : v.inp === 1 ? `K_v = ${f(o.Kv, 1)}` : `K_a = ${f(o.Ka, 1)}`], ['Can it follow the input?', v.inp < v.type ? 'Yes, without error' : v.inp === v.type ? 'Yes, with a fixed error' : 'No, the error grows']],
  answers: v => [ans('e0', 'Step error of the Type 0 system', '', 1 / (1 + v.K), [`K_p = K = ${v.K}`, `e_ss = 1 / (1 + ${v.K}) = ${f(1 / (1 + v.K), 4)}`]), ans('e1', 'Ramp error of the Type 1 system', '', 1 / v.K, [`K_v = K = ${v.K}`, `e_ss = 1 / ${v.K} = ${f(1 / v.K, 4)}`]), ans('k', 'Gain needed for a 5 % step error (Type 0)', '', 19, ['0.05 = 1 / (1 + K)', 'K = 1/0.05 − 1 = 19'])],
  checks: rows => [{ label: 'Record readings for two system types', ok: new Set(rows.map(r => r.in.type)).size >= 2 }, { label: 'Find a case where the error grows without limit', ok: rows.some(r => r.out.ess >= INF / 10) }],
  verdict: 'The steady-state error depends on the system type, the input and the gain.',
  diagram: (v, o, on) => <Loop on={on} label="Unity feedback system" r={`(${INP[v.inp].toLowerCase()})`} c="" g={[ESS[v.type].g, `Type ${v.type},  K = ${v.K}`, on ? `e_ss = ${f(o.ess, 4)}` : '']} />,
  model: 'linear unity-feedback loops; the error is read at the end of a long run.',
}

/* ═════════ 4 · root locus and Routh ═════════ */
const kcr = (v: Vals) => v.a * v.b * (v.a + v.b)
const rlPoles = (v: Vals, K = v.K) => cubic(v.a + v.b, v.a * v.b, K)
const rl: BenchDef = {
  topic: 'stab', name: 'Root locus & stability',
  exp: {
    id: 'cs-rl', lab: 'control', level: 'Intermediate', minutes: 40, title: 'Root Locus and Stability of a Third-Order System', short: 'Root locus',
    aim: 'To plot the root locus of G(s) = K/[s(s+a)(s+b)], to find the gain at which the closed loop becomes unstable, and to verify it with the Routh–Hurwitz criterion.',
    theory: [
      'The root locus is the path of the closed-loop poles as the gain K changes from 0 to ∞. It starts at the open-loop poles and ends at the open-loop zeros or at infinity.',
      'The characteristic equation here is s³ + (a+b)s² + ab·s + K = 0. The system is stable only while every root lies in the left half-plane.',
      'In the Routh array the first column contains [ab(a+b) − K]/(a+b), so the critical gain is K_cr = ab(a+b). At K_cr the response oscillates steadily at ω = √(ab).',
      'The gain margin, 20 log(K_cr/K), tells how much the gain can still be raised before the loop becomes unstable. Here it is measured from the frequency at which the phase of G(jω) is −180°.',
    ],
    formulas: ['1 + G(s)H(s) = 0', 'Centroid = −(a + b) / 3', 'Asymptotes: 60°, 180°, 300°', 'K_cr = ab(a + b)', 'ω_osc = √(ab)', 'GM = 20 log₁₀(K_cr / K)  dB'],
    procedure: ['Set a = 2, b = 4 and a small gain K = 2. Run and observe the step response and the pole positions.', 'Increase K slowly. Record the readings and watch the two poles meet, leave the real axis and move to the right.', 'Find the gain at which the output oscillates with constant amplitude. Record it as K_cr.', 'Increase K further and see the output grow without limit.', 'Calculate K_cr and ω_osc from the Routh array and compare.'],
    apparatus: [SIMK, GEN, CRO, ['Gain potentiometer', '0–1000', '10-turn', '1'], ['Root-locus graph sheet', 'Equal scales', '—', '1']],
    precautions: ['Use the same scale on both axes of the root-locus plot.', 'Increase the gain in small steps near the critical value.', 'Switch off quickly if the output saturates.'],
    viva: [['What is a root locus?', 'The path traced by the closed-loop poles in the s-plane as a parameter, usually the gain K, changes from 0 to ∞.'], ['What is the breakaway point?', 'The point where two branches on the real axis meet and leave it. There dK/ds = 0.'], ['How many asymptotes are there?', 'The number of poles minus the number of zeros. Here it is 3.'], ['What does a row of zeros in the Routh array mean?', 'There are roots placed symmetrically about the origin, often a pair on the imaginary axis.'], ['What are the angle and magnitude conditions?', 'The angle of G(s)H(s) must be an odd multiple of 180° and its magnitude must be 1.']],
  },
  ctls: [ctl('K', 'Gain (K)', '', 1, 400, 0.5), ctl('a', 'Open-loop pole (a)', '', 1, 5, 0.5), ctl('b', 'Open-loop pole (b)', '', 1, 10, 0.5)],
  init: { K: 5, a: 2, b: 4 }, sweep: { k: 'K', label: 'Gain', unit: '', span: 20 },
  solve: v => {
    const r = rlPoles(v), dom = r.reduce((m, x) => (x[0] > m[0] ? x : m))
    /* gain margin from the frequency response: find where the phase of G(jω) crosses −180° */
    const ph = (w: number) => 90 + (Math.atan(w / v.a) + Math.atan(w / v.b)) * R2D
    let lo = 1e-3, hi = 1e3; for (let i = 0; i < 80; i++) { const m = Math.sqrt(lo * hi); if (ph(m) < 180) lo = m; else hi = m }
    return { p1: r[0][0], re: dom[0], im: Math.abs(dom[1]), z: abs(dom) > 1e-9 ? -dom[0] / abs(dom) : 0, GM: -db(abs(tfAt([v.K], [1, v.a + v.b, v.a * v.b, 0], lo))), wpc: lo }
  },
  theory: v => ({ m: 'GM', label: 'Gain margin', value: db(kcr(v) / v.K), unit: 'dB', formula: 'GM = 20 log[ab(a+b)/K]', floor: 1 }),
  meters: [{ k: 're', label: 'Dominant pole, real part', sym: 'σ', unit: '', dp: 3, ico: 'σ' }, { k: 'im', label: 'Imaginary part', sym: 'ω_d', unit: 'rad/s', dp: 3, ico: 'ω' }, { k: 'z', label: 'Damping ratio', sym: 'ζ', unit: '', dp: 3, ico: 'ζ' }, { k: 'GM', label: 'Gain margin', sym: 'GM', unit: 'dB', dp: 2, ico: 'G' }, { k: 'wpc', label: 'Phase-crossover frequency', sym: 'ω_pc', unit: 'rad/s', dp: 3, ico: 'ω' }],
  cols: [{ k: 'K', label: 'K', dp: 1, src: 'in' }, { k: 're', label: 'σ', dp: 3, src: 'out' }, { k: 'im', label: '± jω', dp: 3, src: 'out' }, { k: 'z', label: 'ζ', dp: 3, src: 'out' }, { k: 'GM', label: 'GM measured', unit: 'dB', dp: 2, src: 'out' }, { k: 'th', label: 'GM theory', unit: 'dB', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => 40 / (v.a + v.b) * 2,
  graphs: (v, rows, on) => {
    const Kc = kcr(v), T = 80 / (v.a + v.b), Ks = range(0, 1, 160).map(x => x * x * Math.max(3 * Kc, v.K * 1.2)), L = Ks.map(K => rlPoles(v, K)), now = rlPoles(v)
    const y = on ? simTF([v.K], [1, v.a + v.b, v.a * v.b, v.K], () => 1, T, 500, 6) : []
    return [
      { title: 'Closed-loop step response', x: 'Time (s)', y: 'c(t)', series: [{ label: 'Output', color: v.K > Kc * 1.001 ? C.re : C.cy, pts: y }, { label: 'Final value', color: C.mu, dashed: true, pts: [[0, 1], [T, 1]] }] },
      { title: 'Root locus', x: 'Real axis σ', y: 'Imaginary axis jω', series: [{ label: 'Branch 1', color: C.cy, pts: L.map(r => r[0]) }, { label: 'Branch 2', color: C.gr, pts: L.map(r => (r[1][1] ? r[1] : r[2])) }, { label: 'Branch 3', color: C.vi, pts: L.map(r => (r[1][1] ? r[2] : r[1])) }, ...now.map((p, i) => ({ label: i ? `Pole ${i + 1}` : 'Present poles', color: C.or, dots: true, pts: [p] as P }))].filter((s, i) => i < 4 || s.pts.length) },
      { title: 'Gain margin vs gain', x: 'Gain K', y: 'GM (dB)', series: [{ label: 'Theory', color: C.mu, dashed: true, pts: range(2, 2 * Kc, 50).map(K => [K, db(Kc / K)]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => r.in.K, r => r.out.GM) }] },
    ]
  },
  summary: (v, o) => [['Closed loop', Math.abs(v.K / kcr(v) - 1) < 0.005 ? 'Marginally stable' : v.K < kcr(v) ? 'Stable' : 'Unstable'], ['Poles', rlPoles(v).map(p => (Math.abs(p[1]) < 1e-9 ? f(p[0]) : p[1] > 0 ? `${f(p[0])} ± j${f(p[1])}` : '')).filter(Boolean).join(',  ')], ['Gain margin', `${f(o.GM)} dB`], ['Centroid', f(-(v.a + v.b) / 3)], ['Damping ratio (ζ)', f(o.z, 3)]],
  answers: v => [ans('kcr', 'Critical gain K_cr', '', kcr(v), ['Routh: (a+b)·ab − K = 0', `K_cr = ${v.a} × ${v.b} × (${v.a} + ${v.b}) = ${f(kcr(v))}`]), ans('w', 'Frequency of oscillation at K_cr', 'rad/s', Math.sqrt(v.a * v.b), [`ω = √(ab) = √(${v.a} × ${v.b}) = ${f(Math.sqrt(v.a * v.b), 3)} rad/s`]), ans('c', 'Centroid of the asymptotes', '', -(v.a + v.b) / 3, [`(0 − ${v.a} − ${v.b}) / 3 = ${f(-(v.a + v.b) / 3, 3)}`])],
  checks: rows => [{ label: 'Record a stable and an unstable case', ok: rows.some(r => r.in.K < kcr(r.in)) && rows.some(r => r.in.K > kcr(r.in)) }, { label: 'Find the critical gain (within 2 %)', ok: rows.some(r => Math.abs(r.in.K / kcr(r.in) - 1) <= 0.02) }],
  verdict: 'The Routh criterion gives the same stability limit as the root locus.',
  warn: v => (v.K > kcr(v) * 1.002 ? ['Two closed-loop poles are in the right half-plane: the output grows without limit.'] : []),
  diagram: (v, o, on) => <Loop on={on} label="Third-order unity feedback system" r="(step)" c="" g={['K / s(s+a)(s+b)', `K = ${v.K},  a = ${v.a},  b = ${v.b}`, v.K > kcr(v) * 1.002 ? 'UNSTABLE' : `ζ = ${f(o.z)}`]} />,
  model: 'linear system. The graph stops when the output passes six times the input.',
}

/* ═════════ 5 · Bode plot ═════════ */
const T3 = 0.02
const bd = (v: Vals) => { const a = v.T1, b = v.T2, c = T3; return [a * b * c, a * b + b * c + a * c, a + b + c, 1] }
const bdPh = (v: Vals, w: number) => -(Math.atan(w * v.T1) + Math.atan(w * v.T2) + Math.atan(w * T3)) * R2D
const bdMag = (v: Vals, w: number) => abs(tfAt([v.K], bd(v), w))
const bdK = (v: Vals) => (v.T1 + v.T2 + T3) * (1 / v.T1 + 1 / v.T2 + 1 / T3) - 1
const bisect = (g: (w: number) => boolean) => { let lo = 1e-3, hi = 1e4; for (let i = 0; i < 90; i++) { const m = Math.sqrt(lo * hi); if (g(m)) lo = m; else hi = m } return lo }
const bdWgc = (v: Vals) => (v.K > 1 ? bisect(w => bdMag(v, w) > 1) : NaN)
const Wopts = [0.1, 0.2, 0.5, 1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 100]
const bode: BenchDef = {
  topic: 'freq', name: 'Bode plot',
  exp: {
    id: 'cs-bode', lab: 'control', level: 'Advanced', minutes: 45, title: 'Frequency Response and Bode Plot', short: 'Bode plot',
    aim: 'To measure the gain and phase shift of a system over a range of frequencies, to draw its Bode plot, and to find the gain margin and phase margin.',
    theory: [
      'When a stable linear system is driven by a sine wave, its steady output is a sine wave of the same frequency with a different amplitude and phase. The ratio of amplitudes is |G(jω)| and the phase shift is ∠G(jω).',
      'A Bode plot shows the gain in decibels and the phase in degrees against the frequency on a logarithmic scale. Each time constant T adds a slope of −20 dB/decade above its corner frequency 1/T.',
      'The gain-crossover frequency ω_gc is where the gain is 0 dB. The phase-crossover frequency ω_pc is where the phase is −180°.',
      'Phase margin = 180° + phase at ω_gc. Gain margin = −(gain in dB at ω_pc). Both must be positive for a stable closed loop.',
    ],
    formulas: ['G(s) = K / (1+sT₁)(1+sT₂)(1+sT₃)', '|G| dB = 20 log₁₀(V_o / V_i)', '∠G = −tan⁻¹ωT₁ − tan⁻¹ωT₂ − tan⁻¹ωT₃', 'PM = 180° + ∠G(jω_gc)', 'GM = −20 log₁₀|G(jω_pc)|'],
    procedure: ['Set K = 10, T₁ = 1 s and T₂ = 0.2 s. T₃ is fixed at 0.02 s.', 'Set ω = 0.1 rad/s and run. Read the output amplitude and the phase shift from the oscilloscope and record.', 'Raise the frequency step by step up to 100 rad/s and record each reading.', 'Plot the gain in dB and the phase against log ω.', 'Mark ω_gc and ω_pc on the plot and find the phase margin and gain margin.'],
    apparatus: [SIMK, GEN, CRO, ['Semi-log graph sheet', '4 cycles', '—', '2']],
    precautions: ['Wait for the output to become steady at each frequency.', 'Keep the input amplitude constant.', 'Use a small input so that the output is not clipped.'],
    viva: [['Why is a logarithmic frequency scale used?', 'It shows a wide range of frequencies clearly, and the plots of the separate factors can simply be added.'], ['What is a corner frequency?', 'The frequency 1/T at which the low- and high-frequency asymptotes of a factor meet. The true gain there is 3 dB below the asymptote.'], ['What is the slope of a first-order lag above its corner?', '−20 dB per decade, or −6 dB per octave.'], ['What do positive gain and phase margins mean?', 'The closed-loop system is stable (for a minimum-phase system).'], ['What phase margin is usually preferred?', 'About 30° to 60°.']],
  },
  ctls: [pick('w', 'Frequency (ω)', 'rad/s', Wopts), ctl('K', 'Gain (K)', '', 1, 100, 1), pick('T1', 'Time constant T₁', 's', [0.5, 1, 2]), pick('T2', 'Time constant T₂', 's', [0.1, 0.2, 0.4])],
  init: { w: 1, K: 10, T1: 1, T2: 0.2 }, sweep: { k: 'w', label: 'Frequency', unit: 'rad/s', span: 20 }, need: 6,
  solve: v => { const s = sineTest([v.K], bd(v), v.w, 9 * v.T1), ph = s.phase > 5 ? s.phase - 360 : s.phase, wg = bdWgc(v); return { Vo: s.gain, dB: db(s.gain), ph, M: s.gain, wgc: wg, PM: 180 + bdPh(v, wg), GM: db(bdK(v) / v.K) } },
  theory: v => ({ m: 'M', label: '|G(jω)|', value: bdMag(v, v.w), unit: '', formula: '|G| = K / √[(1+ω²T₁²)(1+ω²T₂²)(1+ω²T₃²)]' }),
  meters: [{ k: 'Vo', label: 'Output amplitude (V_i = 1 V)', sym: 'V_o', unit: 'V', dp: 4, ico: 'V' }, { k: 'dB', label: 'Gain', sym: 'dB', unit: 'dB', dp: 2, ico: 'G' }, { k: 'ph', label: 'Phase shift', sym: 'φ', unit: '°', dp: 1, ico: 'φ' }],
  cols: [{ k: 'w', label: 'ω', unit: 'rad/s', dp: 1, src: 'in' }, { k: 'dB', label: 'Gain', unit: 'dB', dp: 2, src: 'out' }, { k: 'ph', label: 'Phase', unit: '°', dp: 1, src: 'out' }, { k: 'M', label: '|G| measured', dp: 4, src: 'out' }, { k: 'th', label: '|G| theory', dp: 4, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => (4 * PI) / v.w,
  graphs: (v, rows, on) => {
    const ws = range(-1, 2, 90), wave = on ? sineTest([v.K], bd(v), v.w, 9 * v.T1).wave : []
    return [
      { title: 'Input and output waveforms', x: 'Time (s)', y: 'Amplitude (V)', series: [{ label: 'Input', color: C.mu, pts: wave.map(p => [p[0], p[2]]) }, { label: 'Output', color: C.cy, pts: wave.map(p => [p[0], p[1]]) }] },
      { title: 'Bode plot — gain', x: 'log₁₀ ω  (ω in rad/s)', y: 'Gain (dB)', series: [{ label: 'Theory', color: C.mu, dashed: true, pts: ws.map(x => [x, db(bdMag(v, 10 ** x))]) }, { label: '0 dB', color: 'rgba(250,204,21,.5)', pts: [[-1, 0], [2, 0]] }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => Math.log10(r.in.w), r => r.out.dB) }] },
      { title: 'Bode plot — phase', x: 'log₁₀ ω  (ω in rad/s)', y: 'Phase (°)', series: [{ label: 'Theory', color: C.mu, dashed: true, pts: ws.map(x => [x, bdPh(v, 10 ** x)]) }, { label: '−180°', color: 'rgba(250,204,21,.5)', pts: [[-1, -180], [2, -180]] }, { label: 'Your readings', color: C.gr, dots: true, pts: pts(rows, r => Math.log10(r.in.w), r => r.out.ph) }] },
      { title: 'Nyquist plot', x: 'Real part', y: 'Imaginary part', series: [{ label: 'G(jω)', color: C.vi, pts: range(-2, 2.5, 140).map(x => tfAt([v.K], bd(v), 10 ** x)) }, { label: 'Critical point (−1, 0)', color: C.re, dots: true, pts: [[-1, 0]] }] },
    ]
  },
  summary: (v, o) => [['Gain at this frequency', `${f(o.dB)} dB`], ['Phase at this frequency', `${f(o.ph, 1)}°`], ['Corner frequencies', `${f(1 / v.T1, 1)}, ${f(1 / v.T2, 1)}, 50 rad/s`], ['Closed loop would be', v.K < bdK(v) ? 'Stable' : 'Unstable'], ['Output : input', `${f(o.M, 3)} : 1`]],
  answers: v => { const wg = bdWgc(v), wp = Math.sqrt((v.T1 + v.T2 + T3) / (v.T1 * v.T2 * T3)); return [
    ans('g', 'Gain in dB at this frequency', 'dB', db(bdMag(v, v.w)), [`|G| = ${v.K} / √[(1 + (${v.w}×${v.T1})²)(1 + (${v.w}×${v.T2})²)(1 + (${v.w}×0.02)²)] = ${f(bdMag(v, v.w), 4)}`, `20 log₁₀ = ${f(db(bdMag(v, v.w)))} dB`]),
    ans('gm', 'Gain margin', 'dB', db(bdK(v) / v.K), [`ω_pc = √[(T₁+T₂+T₃)/(T₁T₂T₃)] = ${f(wp)} rad/s`, `|G(jω_pc)| = ${f(v.K / bdK(v), 4)}`, `GM = ${f(db(bdK(v) / v.K))} dB`]),
    ...(v.K > 1 ? [ans('pm', 'Phase margin', '°', 180 + bdPh(v, wg), [`ω_gc (where |G| = 1) = ${f(wg, 3)} rad/s`, `∠G = ${f(bdPh(v, wg), 1)}°`, `PM = 180° − ${f(-bdPh(v, wg), 1)}° = ${f(180 + bdPh(v, wg), 1)}°`], 0.05)] : []),
  ] },
  checks: rows => [{ label: 'Record readings above and below 0 dB', ok: rows.some(r => r.out.dB > 0) && rows.some(r => r.out.dB < 0) }],
  verdict: 'The measured frequency response follows the transfer function.',
  diagram: (v, o, on) => <Board label="Frequency response test">
    <Wire on={on} d="M110 120H250M470 120H600M160 120V225H585M600 136V208" /><Tip x={250} y={120} /><Tip x={584} y={120} /><Dot x={160} y={120} />
    <Src ac x={90} y={120} label="Sine generator" val={`1 V,  ω = ${v.w} rad/s`} /><Blk x={360} y={120} w={220} h={80} lines={['K / (1+sT₁)(1+sT₂)(1+sT₃)', `K = ${v.K},  T = ${v.T1}, ${v.T2}, 0.02 s`]} />
    <Blk x={630} y={165} w={120} h={130} lines={['Oscilloscope', on ? `${f(o.dB, 1)} dB` : 'CH1  CH2', on ? `φ = ${f(o.ph, 0)}°` : '']} c="#4ade80" fill="#052e1a" />
  </Board>,
  model: 'the system is driven by a sine wave until it is steady, then the gain and phase are measured over one cycle.',
}

/* ═════════ 6 · lead and lag compensator ═════════ */
const cp = (v: Vals) => {
  const R1 = v.R1 * 1e3, R2 = v.R2 * 1e3, Cf = v.Cf * 1e-6
  if (v.mode === 0) { const T = R1 * Cf, al = R2 / (R1 + R2); return { num: [al * T, al], den: [al * T, 1], T, al, wm: 1 / (T * Math.sqrt(al)), pm: Math.asin((1 - al) / (1 + al)) * R2D, tau: T } }
  const T = R2 * Cf, be = (R1 + R2) / R2; return { num: [T, 1], den: [be * T, 1], T, al: be, wm: 1 / (T * Math.sqrt(be)), pm: -Math.asin((be - 1) / (be + 1)) * R2D, tau: be * T }
}
const comp: BenchDef = {
  topic: 'comp', name: 'Lead / lag network',
  exp: {
    id: 'cs-comp', lab: 'control', level: 'Intermediate', minutes: 35, title: 'Characteristics of Lead and Lag Compensating Networks', short: 'Lead / lag compensator',
    aim: 'To obtain the frequency response of R-C lead and lag networks and to find the maximum phase angle and the frequency at which it occurs.',
    theory: [
      'A compensator is added to a control system to improve its margins or its steady-state accuracy without replacing the plant.',
      'The lead network G = α(1 + sT)/(1 + sαT), with α < 1, advances the phase. It improves the phase margin and the speed of response, but it also reduces the gain at low frequency.',
      'The lag network G = (1 + sT)/(1 + sβT), with β > 1, reduces the gain at high frequency. It improves steady-state accuracy but makes the response slower.',
      'The largest phase angle occurs at the geometric mean of the two corner frequencies.',
    ],
    formulas: ['Lead:  α = R₂/(R₁+R₂),  T = R₁C', 'φ_m = sin⁻¹[(1 − α)/(1 + α)]', 'ω_m = 1 / (T√α)', 'Lag:  β = (R₁+R₂)/R₂,  T = R₂C', 'φ_m = −sin⁻¹[(β − 1)/(β + 1)],  ω_m = 1/(T√β)'],
    procedure: ['Connect the lead network with R₁ = 10 kΩ, R₂ = 1 kΩ and C = 0.1 µF.', 'Apply a 1 V sine wave at 20 Hz. Read the output amplitude and phase and record.', 'Increase the frequency in steps up to 10 kHz and record each reading.', 'Find the frequency at which the phase is greatest and compare it with ω_m / 2π.', 'Repeat the test for the lag network.'],
    apparatus: [GEN, CRO, ['Decade resistance box', '1–100 kΩ', '—', '2'], ['Decade capacitance box', '0.01–1 µF', '—', '1']],
    precautions: ['Keep the input amplitude constant at all frequencies.', 'Do not load the output: use a ×10 probe.', 'Connect the grounds of the generator and oscilloscope together.'],
    viva: [['What is compensation?', 'Adding a network or controller so that the system meets its required performance.'], ['Which compensator improves transient response?', 'The lead compensator, because it raises the phase margin and bandwidth.'], ['Which compensator improves steady-state error?', 'The lag compensator.'], ['Where are the pole and zero of a lead network?', 'The zero is closer to the origin than the pole. In a lag network the pole is closer.'], ['Why is an amplifier used with a passive lead network?', 'To make up for its low-frequency attenuation α.']],
  },
  ctls: [choice('mode', 'Network', ['Lead', 'Lag']), pick('fr', 'Frequency (f)', 'Hz', [10, 20, 50, 100, 200, 300, 500, 700, 1000, 2000, 5000, 10000]), pick('R1', 'R₁', 'kΩ', [4.7, 10, 22, 47]), pick('R2', 'R₂', 'kΩ', [0.47, 1, 2.2, 4.7]), pick('Cf', 'C', 'µF', [0.047, 0.1, 0.22, 0.47])],
  init: { mode: 0, fr: 100, R1: 10, R2: 1, Cf: 0.1 }, sweep: { k: 'fr', label: 'Frequency', unit: 'Hz', span: 900 }, need: 6,
  solve: v => { const c = cp(v), s = sineTest(c.num, c.den, 2 * PI * v.fr, 9 * c.tau); return { Vo: s.gain, dB: db(s.gain), ph: s.phase } },
  theory: v => { const c = cp(v); return { m: 'ph', label: 'Phase φ', value: arg(tfAt(c.num, c.den, 2 * PI * v.fr)) * R2D, unit: '°', formula: v.mode ? 'φ = tan⁻¹ωT − tan⁻¹ωβT' : 'φ = tan⁻¹ωT − tan⁻¹ωαT', floor: 5 } },
  meters: [{ k: 'Vo', label: 'Output amplitude (V_i = 1 V)', sym: 'V_o', unit: 'V', dp: 4, ico: 'V' }, { k: 'dB', label: 'Gain', sym: 'dB', unit: 'dB', dp: 2, ico: 'G' }, { k: 'ph', label: 'Phase shift', sym: 'φ', unit: '°', dp: 2, ico: 'φ' }],
  cols: [{ k: 'mode', label: 'Network', dp: 0, src: 'in', labels: ['Lead', 'Lag'] }, { k: 'fr', label: 'f', unit: 'Hz', dp: 0, src: 'in' }, { k: 'Vo', label: 'V_o', unit: 'V', dp: 4, src: 'out' }, { k: 'dB', label: 'Gain', unit: 'dB', dp: 2, src: 'out' }, { k: 'ph', label: 'φ measured', unit: '°', dp: 2, src: 'out' }, { k: 'th', label: 'φ theory', unit: '°', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => 2000 / v.fr,
  graphs: (v, rows, on) => { const c = cp(v), xs = range(1, 4, 90), w = on ? sineTest(c.num, c.den, 2 * PI * v.fr, 9 * c.tau).wave : [], G = (x: number) => tfAt(c.num, c.den, 2 * PI * 10 ** x), mine = rows.filter(r => r.in.mode === v.mode); return [
    { title: 'Input and output waveforms', x: 'Time (ms)', y: 'Amplitude (V)', series: [{ label: 'Input', color: C.mu, pts: w.map(p => [p[0] * 1000, p[2]]) }, { label: 'Output', color: C.cy, pts: w.map(p => [p[0] * 1000, p[1]]) }] },
    { title: 'Phase vs frequency', x: 'log₁₀ f  (f in Hz)', y: 'Phase (°)', series: [{ label: 'Theory', color: C.mu, dashed: true, pts: xs.map(x => [x, arg(G(x)) * R2D]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(mine, r => Math.log10(r.in.fr), r => r.out.ph) }] },
    { title: 'Gain vs frequency', x: 'log₁₀ f  (f in Hz)', y: 'Gain (dB)', series: [{ label: 'Theory', color: C.mu, dashed: true, pts: xs.map(x => [x, db(abs(G(x)))]) }, { label: 'Your readings', color: C.gr, dots: true, pts: pts(mine, r => Math.log10(r.in.fr), r => r.out.dB) }] },
  ] },
  summary: (v, o) => { const c = cp(v); return [['Network', v.mode ? 'Lag' : 'Lead'], [v.mode ? 'β' : 'α', f(c.al, 4)], ['Time constant (T)', `${f(c.T * 1000, 3)} ms`], ['Phase now', `${f(o.ph)}°`], ['Zero, pole', `−${f(1 / c.T, 0)}, −${f(1 / (c.T * c.al), 0)}`]] },
  answers: v => { const c = cp(v); return [ans('pm', 'Maximum phase angle φ_m', '°', c.pm, v.mode ? [`β = (${v.R1} + ${v.R2}) / ${v.R2} = ${f(c.al, 3)}`, `φ_m = −sin⁻¹[(β−1)/(β+1)] = ${f(c.pm)}°`] : [`α = ${v.R2} / (${v.R1} + ${v.R2}) = ${f(c.al, 4)}`, `φ_m = sin⁻¹[(1−α)/(1+α)] = ${f(c.pm)}°`]), ans('fm', 'Frequency of maximum phase', 'Hz', c.wm / (2 * PI), [`T = ${f(c.T * 1000, 3)} ms`, `ω_m = 1 / (T√${v.mode ? 'β' : 'α'}) = ${f(c.wm, 1)} rad/s`, `f_m = ω_m / 2π = ${f(c.wm / (2 * PI), 1)} Hz`])] },
  checks: rows => [{ label: 'Test both the lead and the lag network', ok: new Set(rows.map(r => r.in.mode)).size >= 2 }],
  verdict: 'The lead network advances the phase and the lag network delays it.',
  diagram: (v, o, on) => <Board label={v.mode ? 'Lag network' : 'Lead network'}>
    <Src ac x={90} y={150} val={`1 V, ${v.fr} Hz`} /><Wire on={on} d="M90 130V80H430M560 240H90V170" />
    {v.mode === 0 ? <><Wire d="M210 80V40H350V80" /><Cap x={280} y={40} label="" val="" /><T x={280} y={22} c="#fdba74">{`C = ${v.Cf} µF`}</T><Res x={280} y={80} val={`R₁ = ${v.R1} kΩ`} /><Wire on={on} d="M430 80V240" /><Res x={430} y={160} v label="R₂" val={`${v.R2} kΩ`} /><Dot x={210} y={80} /><Dot x={350} y={80} /></>
      : <><Res x={280} y={80} label="R₁" val={`${v.R1} kΩ`} /><Wire on={on} d="M430 80V240" /><Res x={430} y={120} v label="R₂" val={`${v.R2} kΩ`} /><Cap x={430} y={195} v label="C" val={`${v.Cf} µF`} /></>}
    <Wire d="M430 80H560V134M560 166V240" /><Dot x={430} y={80} /><Dot x={430} y={240} /><Meter x={560} y={150} t="CRO" c="#4ade80" /><T x={640} y={146} c="#4ade80">{on ? `${f(o.Vo, 3)} V` : 'V_o'}</T><T x={640} y={166} c="#4ade80">{on ? `φ = ${f(o.ph, 1)}°` : ''}</T><Ground x={260} y={240} />
  </Board>,
  model: 'ideal R and C, a generator with no internal resistance and an oscilloscope that does not load the network.',
}

/* ═════════ 7 · PID controller ═════════ */
const PL = [1, 0.5, 0.1], plDen = [PL[0] * PL[1] * PL[2], PL[0] * PL[1] + PL[1] * PL[2] + PL[0] * PL[2], PL[0] + PL[1] + PL[2], 1]
const Ku = (PL[0] + PL[1] + PL[2]) * (1 / PL[0] + 1 / PL[1] + 1 / PL[2]) - 1, Pu = (2 * PI) / Math.sqrt((PL[0] + PL[1] + PL[2]) / (PL[0] * PL[1] * PL[2]))
const PIDN = ['P', 'PI', 'PD', 'PID'], hasI = (v: Vals) => v.mode === 1 || v.mode === 3, hasD = (v: Vals) => v.mode >= 2
const pidT = (v: Vals) => (hasI(v) ? Math.min(150, Math.max(15, (7 * (1 + v.Kp)) / v.Ki)) : 15)
const pidSim = (v: Vals, N = 1500, T = pidT(v)) => {
  const Ki = hasI(v) ? v.Ki : 0, Kd = hasD(v) ? v.Kd : 0
  const num = Ki ? [Kd, v.Kp, Ki] : [Kd, v.Kp], den = (Ki ? [...plDen, 0] : [...plDen]).map((d, i, a) => d + (num[i - (a.length - num.length)] ?? 0))
  return simTF(num, den, () => 1, T, N, 50)
}
const pid: BenchDef = {
  topic: 'pid', name: 'P, PI, PD, PID control',
  exp: {
    id: 'cs-pid', lab: 'control', level: 'Advanced', minutes: 45, title: 'Effect of P, PI, PD and PID Controllers', short: 'PID controller',
    aim: 'To study the effect of proportional, integral and derivative action on the step response of a third-order process, and to tune a PID controller by the Ziegler–Nichols method.',
    theory: [
      'The PID controller output is u = K_p e + K_i ∫e dt + K_d de/dt, where e is the error between the set point and the output.',
      'Proportional action reduces the error but leaves an offset of 1/(1 + K_p) on a type 0 process. Raising K_p too far causes oscillation.',
      'Integral action removes the offset but makes the loop more oscillatory. Derivative action reacts to the rate of change, adds damping and reduces the overshoot.',
      'Ziegler–Nichols ultimate-cycle method: with P control only, raise K_p until the output oscillates steadily. This gives the ultimate gain K_u and period P_u, from which the settings are calculated.',
    ],
    formulas: ['G_c(s) = K_p + K_i/s + K_d s', 'P control:  c_ss = K_p / (1 + K_p)', 'K_u = (ΣT)(Σ1/T) − 1', 'P_u = 2π √(T₁T₂T₃ / ΣT)', 'Z–N PID:  K_p = 0.6K_u,  T_i = P_u/2,  T_d = P_u/8', 'K_i = K_p/T_i,  K_d = K_p T_d'],
    procedure: ['Select P control with K_p = 2. Run and record the final output and the overshoot.', 'Increase K_p in steps. The offset falls and the overshoot rises. Find the gain at which the output oscillates steadily (K_u).', 'Select PI control and observe that the offset becomes zero.', 'Select PD control and observe the smaller overshoot, with the offset still present.', 'Calculate the Ziegler–Nichols PID settings, enter them and record the response.'],
    apparatus: [['PID controller trainer', 'K_p 0–25', 'Analog / digital', '1'], ['Process simulator', 'Three time constants', '1 s, 0.5 s, 0.1 s', '1'], GEN, CRO],
    precautions: ['Increase the gains slowly and in small steps.', 'Do not leave the process oscillating for a long time.', 'Derivative action amplifies noise: filter the measured signal in a real loop.'],
    viva: [['What is offset?', 'The steady difference between the set point and the output that remains with proportional control.'], ['How does integral action remove the offset?', 'The integral keeps growing while any error remains, so it stops only when the error is zero.'], ['Why is derivative action never used alone?', 'It gives no output for a constant error, so it cannot correct a steady error.'], ['What is integral windup?', 'The integral term keeps growing while the actuator is saturated, which causes a large overshoot later.'], ['What is the ultimate gain?', 'The proportional gain at which the loop oscillates with constant amplitude.']],
  },
  ctls: [choice('mode', 'Controller', PIDN), ctl('Kp', 'Proportional gain (K_p)', '', 0.5, 25, 0.1), ctl('Ki', 'Integral gain (K_i)', 's⁻¹', 0.2, 25, 0.1, hasI), ctl('Kd', 'Derivative gain (K_d)', 's', 0, 5, 0.05, hasD)],
  init: { mode: 0, Kp: 2, Ki: 1, Kd: 0.5 }, sweep: { k: 'Kp', label: 'Proportional gain', unit: '', span: 5 },
  solve: v => {
    const y = pidSim(v), n = y.length, early = y[n - 1][0] < pidT(v) * 0.999
    const pp = (a: number, b: number) => { const s = y.slice(Math.floor(a * n), Math.floor(b * n)).map(p => p[1]); return Math.max(...s) - Math.min(...s) }
    const osc = early || (pp(0.75, 1) > 0.03 && pp(0.75, 1) > 0.97 * pp(0.5, 0.75)), css = osc ? NaN : y[n - 1][1], pk = Math.max(...y.map(p => p[1]))
    let ts = 0; if (!osc) for (let i = n - 1; i >= 0; i--) if (Math.abs(y[i][1] - css) > 0.02 * css) { ts = y[i][0]; break }
    return { css, off: osc ? NaN : Math.abs(1 - css) < 2e-3 ? 0 : 1 - css, Mp: osc ? NaN : Math.max(0, (100 * (pk - css)) / css), ts: osc ? INF : ts, stable: osc ? 0 : 1 }
  },
  theory: (v, o) => ({ m: 'css', label: 'Final output c_ss', value: !o.stable ? NaN : hasI(v) ? 1 : v.Kp / (1 + v.Kp), unit: '', formula: hasI(v) ? 'c_ss = 1 (integral action removes the offset)' : 'c_ss = K_p / (1 + K_p)' }),
  meters: [{ k: 'css', label: 'Final output', sym: 'c_ss', unit: '', dp: 4, ico: 'c' }, { k: 'off', label: 'Offset', sym: 'e_ss', unit: '', dp: 4, ico: 'e' }, { k: 'Mp', label: 'Peak overshoot', sym: 'M_p', unit: '%', dp: 1, ico: '%' }, { k: 'ts', label: 'Settling time', sym: 't_s', unit: 's', dp: 2, ico: 't' }],
  cols: [{ k: 'mode', label: 'Controller', dp: 0, src: 'in', labels: PIDN }, { k: 'Kp', label: 'K_p', dp: 2, src: 'in' }, { k: 'Mp', label: 'M_p', unit: '%', dp: 1, src: 'out' }, { k: 'ts', label: 't_s', unit: 's', dp: 2, src: 'out' }, { k: 'css', label: 'c_ss measured', dp: 4, src: 'out' }, { k: 'th', label: 'c_ss theory', dp: 4, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => Math.min(15, pidT(v)),
  graphs: (v, rows, on) => { const T = Math.min(15, pidT(v)); return [
    { title: 'Closed-loop step response', x: 'Time (s)', y: 'Output c(t)', series: [{ label: 'Set point', color: C.mu, dashed: true, pts: [[0, 1], [T, 1]] }, { label: `${PIDN[v.mode]} control`, color: C.cy, pts: on ? pidSim(v, 500, T).filter(p => Math.abs(p[1]) < 5) : [] }] },
    { title: 'Offset with P / PD control', x: 'K_p', y: 'Final output c_ss', series: [{ label: 'K_p/(1+K_p)', color: C.mu, dashed: true, pts: range(0.5, 25, 50).map(K => [K, K / (1 + K)]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.mode % 2 === 0), r => r.in.Kp, r => r.out.css) }] },
    { title: 'Same K_p, four controllers', x: 'Time (s)', y: 'Output c(t)', series: [0, 1, 2, 3].map(m => ({ label: PIDN[m], color: [C.re, C.or, C.gr, C.cy][m], pts: pidSim({ ...v, mode: m }, 300, 10).filter(p => Math.abs(p[1]) < 3) })) },
  ] },
  summary: (v, o) => [['Controller', PIDN[v.mode]], ['Loop', o.stable ? 'Stable' : 'Oscillating / unstable'], ['Offset', o.stable ? f(o.off, 4) : '—'], ['Overshoot', o.stable ? `${f(o.Mp, 1)} %` : '—'], ['Settling time', `${f(o.ts)} s`]],
  answers: v => [ans('css', 'Final output with P control at this K_p', '', v.Kp / (1 + v.Kp), [`c_ss = ${v.Kp} / (1 + ${v.Kp}) = ${f(v.Kp / (1 + v.Kp), 4)}`]), ans('ku', 'Ultimate gain K_u', '', Ku, ['ΣT = 1 + 0.5 + 0.1 = 1.6 s', 'Σ1/T = 1 + 2 + 10 = 13', `K_u = 1.6 × 13 − 1 = ${f(Ku)}`]), ans('pu', 'Ultimate period P_u', 's', Pu, [`P_u = 2π √(0.05 / 1.6) = ${f(Pu, 3)} s`]), ans('ki', 'Ziegler–Nichols K_i for PID', 's⁻¹', (0.6 * Ku) / (Pu / 2), [`K_p = 0.6 × ${f(Ku)} = ${f(0.6 * Ku)}`, `T_i = P_u / 2 = ${f(Pu / 2, 3)} s`, `K_i = K_p / T_i = ${f((0.6 * Ku) / (Pu / 2))}`])],
  checks: rows => [{ label: 'Compare at least three controllers', ok: new Set(rows.map(r => r.in.mode)).size >= 3 }, { label: 'Record the ultimate gain (steady oscillation with P control)', ok: rows.some(r => r.in.mode === 0 && Math.abs(r.in.Kp / Ku - 1) < 0.03) }],
  verdict: 'Integral action removes the offset and derivative action adds damping.',
  warn: (_v, o) => (o.stable ? [] : ['The loop is oscillating and does not settle. Reduce the gains, or add derivative action.']),
  diagram: (v, o, on) => <Loop on={on} label="PID control loop" r="= 1" c={on && o.stable ? `→ ${f(o.css, 3)}` : ''} gc={[PIDN[v.mode], `K_p = ${v.Kp}`, [hasI(v) && `K_i ${v.Ki}`, hasD(v) && `K_d ${v.Kd}`].filter(Boolean).join('  ')].filter(Boolean)} g={['Process', '1/(s+1)(0.5s+1)(0.1s+1)']} />,
  model: 'linear process with an ideal controller (no saturation, noise or derivative filter).',
}

export const CONTROL: BenchDef[] = [step2, servo, essExp, rl, bode, comp, pid]
