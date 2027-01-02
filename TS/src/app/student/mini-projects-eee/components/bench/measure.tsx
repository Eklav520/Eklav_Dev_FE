/* Measurements & Instrumentation Lab: bridges, energy meter and CT testing, transducers and data acquisition.
   Bridge samples are hidden: the theory column (a reference meter) shows a value only after the bridge is balanced. */
import type { EeeExperiment } from '../experiments'
import { C, PI, R2D, abs, add, ans, choice, ctl, cx, div, fmt as f, mul, pick, pts, range, scl, subC, type BenchDef, type Cx, type Vals } from './core'
import { Blk, Board, Dot, Ground, Meter, Res, Src, T, Tip, Wire } from './draw'
import { CapBody, Case, CoilBody, Decade, ResBody } from './real'

type App = EeeExperiment['apparatus']
const HEAD: App[0] = ['Head phone / null detector', '50 Hz – 1 kHz', 'Tuned, high gain', '1']
const LCR: App[0] = ['Digital LCR meter', '0.1 %', 'For checking', '1']

/* bridge outline: left and right are the supply corners, the detector joins top and bottom */
/* an adjustable arm is a decade box; a fixed or unknown part is shown as the part itself on a card */
const Arm = ({ x, y, l, c }: { x: number; y: number; l: string[]; c: string }) => {
  const part = /^L/.test(l[0]) ? <CoilBody /> : /^C/.test(l[0]) ? <CapBody /> : /^R_x/.test(l[0]) ? <ResBody /> : null
  return <g><g transform={`translate(${x} ${y})`}>{part ? <><Case w={128} h={56} c={c} /><g transform="translate(0 12) scale(1.25)">{part}</g></> : <Decade w={128} h={56} c={c} angle={parseFloat(l[1]) || 0} />}</g>
    <T x={x} y={y - 9} s={l[0].length + l[1].length > 20 ? 10.5 : 12.5} c="#fff">{part && l[1] === 'unknown' ? l[0] : `${l[0]}  ${l[1]}`}</T></g>
}
const Diamond = ({ label, arms, src, det, on, ac, foot }: { label: string; arms: string[][]; src: string; det: string; on: boolean; ac?: boolean; foot: string }) => <Board label={label}>
  <Wire on={on} d="M330 262H90V130H170M170 130L360 25L550 130M170 130L360 235L550 130M550 130H630V262H390" /><Wire d="M360 25V114M360 146V235" c="#fdba74" on={on && foot !== 'Balanced'} />
  {arms.map((l, i) => <Arm key={i} x={i % 2 ? 462 : 258} y={i < 2 ? 76 : 184} l={l} c={['#ff8a3d', '#38bdf8', '#4ade80', '#a78bfa'][i]} />)}
  <Meter x={360} y={130} t={ac ? 'D' : 'G'} zero={!ac} read={on ? det : ''} /><T x={384} y={135} a="start" s={12.5} c="#fde68a">{det}</T>{[[170, 130], [360, 25], [550, 130], [360, 235]].map(([x, y]) => <Dot key={`${x}${y}`} x={x} y={y} />)}
  <Blk x={360} y={262} w={74} h={28} lines={[src]} c="#cbd5e1" /><T x={480} y={282} s={12.5} c={foot === 'Balanced' ? '#4ade80' : '#94a3b8'}>{foot}</T>
</Board>
const three = (k = 'x') => (rows: { in: Vals; out: Vals }[]) => [{ label: 'Balance the bridge for three different samples', ok: new Set(rows.filter(r => r.out.bal === 1).map(r => r.in[k])).size >= 3 }]
const notBal = (_v: Vals, o: Vals) => (o.bal ? [] : ['The bridge is not balanced yet. Adjust the variable arms until the detector reads almost zero.'])
const dev = range(-20, 20, 80)

/* ═════════ 1 · Wheatstone ═════════ */
const WX = [47.3, 128.6, 1234, 8210, 56400], RA = [10, 100, 1000, 10000], Rg = 100
const wS = (v: Vals) => Math.max(1, v.a * 1000 + v.b * 100 + v.c * 10 + v.d)
const wIg = (v: Vals, S: number, X = WX[v.x]) => ((5 * (S / (X + S) - v.Q / (v.P + v.Q))) / (Rg + (v.P * v.Q) / (v.P + v.Q) + (X * S) / (X + S))) * 1e6
const wheat: BenchDef = {
  topic: 'bridge', name: 'Wheatstone bridge',
  exp: {
    id: 'ms-wheat', lab: 'measure', level: 'Beginner', minutes: 25, title: 'Measurement of Medium Resistance by the Wheatstone Bridge', short: 'Wheatstone bridge',
    aim: 'To measure unknown medium resistances (1 Ω to 100 kΩ) with a Wheatstone bridge.',
    theory: ['The Wheatstone bridge has four resistance arms: the ratio arms P and Q, the variable arm S and the unknown R_x. A DC source feeds one diagonal and a galvanometer is connected across the other.', 'When the galvanometer shows no deflection, both its ends are at the same potential. The bridge is balanced and P/Q = R_x/S.', 'The result does not depend on the supply voltage or on the galvanometer calibration, so the accuracy depends only on the three known arms.', 'The ratio P/Q is chosen so that S uses all its dials, which gives the best resolution. The bridge is not suitable for very low resistances, because the lead and contact resistances are included.'],
    formulas: ['R_x = (P / Q) × S', 'I_g = E_Th / (R_Th + R_g)', 'E_Th = E [S/(R_x + S) − Q/(P + Q)]', 'R_Th = PQ/(P + Q) + R_x S/(R_x + S)'],
    procedure: ['Select sample 1 and set P = Q = 1000 Ω.', 'Run the bridge. Turn the ×1000 dial until the galvanometer changes sign, then go back one step.', 'Repeat with the ×100, ×10 and ×1 dials until the deflection is nearly zero.', 'If S has only two or three digits, choose a smaller P/Q and balance again for better accuracy.', 'Record the balanced reading and repeat for the other samples.'],
    apparatus: [['Ratio arms P, Q', '10 Ω – 10 kΩ', 'Plug type, 0.05 %', '2'], ['Decade resistance box S', '1 Ω – 11.11 kΩ', '4 dials', '1'], ['Galvanometer', '30–0–30 µA, 100 Ω', 'Centre zero', '1'], ['DC supply', '5 V', 'Regulated', '1'], ['Unknown resistors', '5 samples', '—', '1 set']],
    precautions: ['Press the battery key before the galvanometer key.', 'Keep the contacts clean and tight.', 'Do not keep the supply on for long, as heating changes the resistances.'],
    viva: [['What is the balance condition?', 'P/Q = R_x/S, at which the galvanometer current is zero.'], ['What range is a Wheatstone bridge suitable for?', 'About 1 Ω to 100 kΩ.'], ['Why is it not used for low resistance?', 'The lead and contact resistances are comparable with the unknown. A Kelvin double bridge is used instead.'], ['Does a change in the battery voltage affect the balance?', 'No. It changes only the sensitivity.'], ['What decides the sensitivity of the bridge?', 'The supply voltage, the galvanometer sensitivity and the ratio of the arms. It is highest when the arms are nearly equal.']],
  },
  ctls: [choice('x', 'Unknown resistor', WX.map((_, i) => `Sample ${i + 1}`)), pick('P', 'Ratio arm P', 'Ω', RA), pick('Q', 'Ratio arm Q', 'Ω', RA), ctl('a', 'S dial ×1000 Ω', '', 0, 10, 1), ctl('b', 'S dial ×100 Ω', '', 0, 10, 1), ctl('c', 'S dial ×10 Ω', '', 0, 10, 1), ctl('d', 'S dial ×1 Ω', '', 0, 10, 1)],
  init: { x: 0, P: 1000, Q: 1000, a: 0, b: 1, c: 0, d: 0 }, sweep: { k: 'x', label: 'Sample', unit: '', span: 0 }, tol: 1, need: 3,
  solve: v => { const S = wS(v), Rx = (v.P / v.Q) * S, X = WX[v.x]; return { S, Ig: wIg(v, S), Rx, bal: Math.abs(Rx - X) / X <= 0.01 ? 1 : 0 } },
  theory: (v, o) => ({ m: 'Rx', label: 'Actual R_x', value: o.bal ? WX[v.x] : NaN, unit: 'Ω', formula: 'reading of a digital ohmmeter, shown after balance' }),
  meters: [{ k: 'Ig', label: 'Galvanometer current', sym: 'I_g', unit: 'µA', dp: 2, ico: 'G' }, { k: 'S', label: 'Variable arm', sym: 'S', unit: 'Ω', dp: 0, ico: 'S' }, { k: 'Rx', label: 'Bridge result (P/Q)S', sym: 'R_x', unit: 'Ω', dp: 2, ico: 'R' }],
  cols: [{ k: 'x', label: 'Sample', dp: 0, src: 'in', labels: ['1', '2', '3', '4', '5'] }, { k: 'P', label: 'P', unit: 'Ω', dp: 0, src: 'in' }, { k: 'Q', label: 'Q', unit: 'Ω', dp: 0, src: 'in' }, { k: 'S', label: 'S', unit: 'Ω', dp: 0, src: 'out' }, { k: 'Ig', label: 'I_g', unit: 'µA', dp: 2, src: 'out' }, { k: 'Rx', label: '(P/Q)S', unit: 'Ω', dp: 2, src: 'out' }, { k: 'th', label: 'Actual R_x', unit: 'Ω', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 3, src: 'out', derived: true }],
  graphs: (v, rows) => { const Sb = (WX[v.x] * v.Q) / v.P; return [
    { title: 'Galvanometer current near balance', x: 'Change of S from balance (%)', y: 'I_g (µA)', series: [{ label: 'This P and Q', color: C.cy, pts: dev.map(d => [d, wIg(v, Sb * (1 + d / 100))]) }, { label: 'P = Q = 1000 Ω', color: C.mu, dashed: true, pts: dev.map(d => [d, wIg({ ...v, P: 1000, Q: 1000 }, WX[v.x] * (1 + d / 100))]) }], note: 'A steeper line means a more sensitive bridge.' },
    { title: 'Your readings for this sample', x: 'S (Ω)', y: 'I_g (µA)', series: [{ label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.x === v.x && r.in.P === v.P && r.in.Q === v.Q), r => r.out.S, r => r.out.Ig) }] },
  ] },
  summary: (v, o) => [['Bridge', o.bal ? 'Balanced' : 'Not balanced'], ['Ratio P/Q', f(v.P / v.Q, 3)], ['S', `${f(o.S, 0)} Ω`], ['Result (P/Q)S', `${f(o.Rx)} Ω`], ['One step of S changes R_x by', `${f(v.P / v.Q, 3)} Ω`]],
  answers: (v, o) => { const S = o.S, X = o.Rx; return [ans('rx', 'R_x from the last reading', 'Ω', X, [`R_x = (P/Q) S = (${v.P}/${v.Q}) × ${f(S, 0)}`, `= ${f(X)} Ω`], 0.005), ans('rth', 'Thevenin resistance seen by the galvanometer', 'Ω', (v.P * v.Q) / (v.P + v.Q) + (X * S) / (X + S), [`R_Th = PQ/(P + Q) + R_x S/(R_x + S), with R_x = ${f(X)} Ω`, `= ${f((v.P * v.Q) / (v.P + v.Q))} + ${f((X * S) / (X + S))} = ${f((v.P * v.Q) / (v.P + v.Q) + (X * S) / (X + S))} Ω`])] },
  checks: three(), verdict: 'The bridge results agree with the actual resistances.', warn: notBal,
  diagram: (v, o, on) => <Diamond label="Wheatstone bridge" on={on} src="5 V DC" det={on ? `${f(o.Ig, 1)} µA` : 'I_g'} arms={[['P', `${v.P} Ω`], ['Q', `${v.Q} Ω`], [`R_x  (sample ${v.x + 1})`, 'unknown'], ['S', `${f(o.S, 0)} Ω`]]} foot={on ? (o.bal ? 'Balanced' : 'Not balanced') : ''} />,
  model: '5 V supply, exact ratio arms and a 100 Ω galvanometer. Sample values are fixed for every student.',
}

/* ═════════ 2 · Kelvin double bridge ═════════ */
const KX = [0.485, 2.35, 7.62, 38.4, 86.5], KR = [0.1, 1, 10, 100]
const kS = (v: Vals) => Math.max(0.005, v.s1 + v.s2)
const kSee = (v: Vals) => KX[v.x] + (v.meth ? v.r : 0)
const kelvin: BenchDef = {
  topic: 'bridge', name: 'Kelvin double bridge',
  exp: {
    id: 'ms-kelvin', lab: 'measure', level: 'Intermediate', minutes: 30, title: 'Measurement of Low Resistance by the Kelvin Double Bridge', short: 'Kelvin double bridge',
    aim: 'To measure resistances below 1 Ω with the Kelvin double bridge and to show the error caused by lead resistance in an ordinary Wheatstone bridge.',
    theory: ['For resistances below 1 Ω, the resistance of the connecting leads and contacts is no longer small compared with the unknown.', 'The Kelvin double bridge has a second pair of ratio arms p and q. With P/Q = p/q, the resistance r of the link between the unknown and the standard does not affect the balance.', 'The unknown has four terminals: two for current and two for potential. The potential terminals fix the length whose resistance is measured.', 'Readings are taken with the current in both directions and averaged, to remove the effect of thermoelectric EMFs.'],
    formulas: ['R_x = (P/Q) S + [q r / (p + q + r)] (P/Q − p/q)', 'With P/Q = p/q:  R_x = (P/Q) S', 'Two-terminal Wheatstone:  result = R_x + r', '% error = r / R_x × 100'],
    procedure: ['Select the Kelvin double bridge, sample 2 and P/Q = 1.', 'Run the bridge and adjust the coarse dial, then the slide wire, until the galvanometer reads zero.', 'If S is very small or beyond its range, change the ratio P/Q and balance again.', 'Record the reading and repeat for the other samples.', 'Select the Wheatstone connection for one sample, balance again and note the error due to the lead resistance.'],
    apparatus: [['Kelvin double bridge', '0.5 µΩ – 1 Ω', 'Portable', '1'], ['Standard low resistance with slide wire', '0–11 mΩ', 'Four-terminal', '1'], ['Galvanometer', '±500 µV', 'Centre zero', '1'], ['DC supply', '2 V, 10 A', 'Battery', '1'], ['Low resistance samples', 'Copper and brass rods, shunts', 'Four-terminal', '5']],
    precautions: ['Use short and thick leads.', 'Clean the contacts before tightening them.', 'Pass the heavy current only for a short time.'],
    viva: [['Why are four terminals used for a low resistance?', 'Separate current and potential terminals exclude the contact and lead resistances from the measurement.'], ['What does "double" mean in this bridge?', 'It has two sets of ratio arms.'], ['What is the condition for eliminating the link resistance?', 'The inner ratio p/q must equal the outer ratio P/Q.'], ['Why is the current reversed during the test?', 'To eliminate the error due to thermoelectric EMFs at the contacts.'], ['Give examples of low resistances.', 'Armature and series field windings, ammeter shunts, cable lengths, contacts and earth leads.']],
  },
  ctls: [choice('x', 'Unknown resistance', KX.map((_, i) => `Sample ${i + 1}`)), choice('meth', 'Connection', ['Kelvin double bridge', 'Wheatstone (2-terminal)']), pick('k', 'Ratio P/Q = p/q', '', KR), ctl('s1', 'S coarse dial', 'mΩ', 0, 10, 1), ctl('s2', 'S slide wire', 'mΩ', 0, 1, 0.005), ctl('r', 'Lead and contact resistance (r)', 'mΩ', 0.1, 5, 0.1)],
  init: { x: 1, meth: 0, k: 1, s1: 1, s2: 0, r: 1 }, sweep: { k: 'x', label: 'Sample', unit: '', span: 0 }, tol: 1, need: 3,
  solve: v => { const S = kS(v), Rx = v.k * S, X = kSee(v); return { S, Rx, Vg: ((X - Rx) * 10 * 1000) / (1 + v.k), bal: Math.abs(Rx - X) / X <= 0.008 ? 1 : 0 } },
  theory: (v, o) => ({ m: 'Rx', label: 'Actual R_x', value: o.bal ? KX[v.x] : NaN, unit: 'mΩ', formula: 'reading of a 4-wire micro-ohmmeter, shown after balance' }),
  meters: [{ k: 'Vg', label: 'Galvanometer', sym: 'V_g', unit: 'µV', dp: 1, ico: 'G' }, { k: 'S', label: 'Standard', sym: 'S', unit: 'mΩ', dp: 3, ico: 'S' }, { k: 'Rx', label: 'Bridge result (P/Q)S', sym: 'R_x', unit: 'mΩ', dp: 4, ico: 'R' }],
  cols: [{ k: 'x', label: 'Sample', dp: 0, src: 'in', labels: ['1', '2', '3', '4', '5'] }, { k: 'meth', label: 'Connection', dp: 0, src: 'in', labels: ['Kelvin', 'Wheatstone'] }, { k: 'k', label: 'P/Q', dp: 1, src: 'in' }, { k: 'S', label: 'S', unit: 'mΩ', dp: 3, src: 'out' }, { k: 'Vg', label: 'V_g', unit: 'µV', dp: 1, src: 'out' }, { k: 'Rx', label: '(P/Q)S', unit: 'mΩ', dp: 4, src: 'out' }, { k: 'th', label: 'Actual R_x', unit: 'mΩ', dp: 4, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => [
    { title: 'Error of a two-terminal Wheatstone bridge', x: 'Lead resistance r (mΩ)', y: 'Error (%)', series: [{ label: '5 mΩ resistor', color: C.re, pts: [[0, 0], [5, 100]] }, { label: '50 mΩ resistor', color: C.ye, pts: [[0, 0], [5, 10]] }, { label: 'Kelvin double bridge', color: C.gr, pts: [[0, 0], [5, 0]] }] },
    { title: 'Your readings for this sample', x: '(P/Q) S (mΩ)', y: 'V_g (µV)', series: [{ label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.x === v.x && r.in.meth === v.meth && r.in.k === v.k), r => r.out.Rx, r => r.out.Vg) }] },
  ],
  summary: (v, o) => [['Bridge', o.bal ? 'Balanced' : 'Not balanced'], ['Connection', v.meth ? 'Two-terminal Wheatstone' : 'Kelvin double bridge'], ['S', `${f(o.S, 3)} mΩ`], ['Result (P/Q)S', `${f(o.Rx, 4)} mΩ`], ['Lead resistance', v.meth ? 'Included in the result' : 'Eliminated']],
  answers: (v, o) => [ans('rx', 'Bridge result from the last reading', 'mΩ', o.Rx, [`(P/Q) S = ${v.k} × ${f(o.S, 3)} = ${f(o.Rx, 4)} mΩ`], 0.01), ans('e', 'Error if a 5 mΩ resistor is measured with two terminals and these leads', '%', v.r * 20, [`Error = r / R_x × 100 = ${v.r} / 5 × 100 = ${f(v.r * 20, 1)} %`])],
  checks: rows => [...three()(rows.filter(r => r.in.meth === 0)), { label: 'Balance once with the two-terminal Wheatstone connection', ok: rows.some(r => r.in.meth === 1 && r.out.bal === 1) }],
  verdict: 'The Kelvin bridge results agree with the actual low resistances.',
  warn: (v, o) => [...notBal(v, o), ...(v.meth && o.bal ? ['The Wheatstone connection also measures the lead resistance, so the result is too high.'] : [])],
  diagram: (v, o, on) => <Board label="Kelvin double bridge">
    <Wire on={on} d="M70 200H130M250 200H300M360 200H410M530 200H650V262H400M330 262H70V200" /><Blk x={190} y={200} w={120} h={42} lines={['R_x', `sample ${v.x + 1}`]} c="#4ade80" /><Blk x={470} y={200} w={120} h={42} lines={['S', `${f(o.S, 3)} mΩ`]} c="#a78bfa" /><Res x={330} y={200} /><T x={330} y={232} s={12} c="#fdba74">{`r = ${v.r} mΩ`}</T>
    <Wire d="M140 180V50H210M270 50H450M510 50H520V180" /><Res x={240} y={50} label="P" /><Res x={480} y={50} label="Q" /><Dot x={360} y={50} /><Wire d="M360 50V74M360 106V130" c="#fdba74" on={on && !o.bal} /><Meter x={360} y={90} t="G" zero read={on ? String(o.Vg) : ''} /><T x={384} y={95} a="start" s={12.5} c="#fde68a">{on ? `${f(o.Vg, 1)} µV` : ''}</T>
    {v.meth ? <><Wire d="M360 130V170H330V192" /><T x={470} y={150} s={12} c="#fca5a5">No inner ratio arms: r is measured too</T></> : <><Wire d="M240 180V130H270M330 130H390M450 130H430V180" /><Res x={300} y={130} label="p" /><Res x={420} y={130} label="q" /><Dot x={360} y={130} /></>}
    <Blk x={365} y={262} w={70} h={28} lines={['10 A DC']} c="#cbd5e1" /><T x={560} y={284} s={12.5} c="#4ade80">{on && o.bal ? 'Balanced' : ''}</T><T x={600} y={60} s={12.5} c="#94a3b8">{`P/Q = ${v.k}`}</T>
  </Board>,
  model: '10 A test current, equal inner and outer ratios, no thermoelectric EMF. In the Wheatstone connection the whole lead resistance adds to the unknown.',
}

/* ── AC bridge detector: exact voltage, shown as its resistive and reactive parts ── */
const acBr = (E: number, Z1: Cx, Z2: Cx, Z3: Cx, Z4: Cx) => { const D = scl(subC(div(Z2, add(Z1, Z2)), div(Z4, add(Z3, Z4))), E), u = subC(Z1, div(mul(Z2, Z3), Z4)), m = abs(u), d = abs(D) * 1000; return { D: d, Dr: m ? (d * u[0]) / m : 0, Dx: m ? (d * u[1]) / m : 0 } }
const inv = (z: Cx) => div(cx(1), z)

/* ═════════ 3 · Maxwell ═════════ */
const ML = [[50, 40], [120, 85], [250, 150], [80, 32]], MW = 2 * PI * 1000
const maxwell: BenchDef = {
  topic: 'bridge', name: 'Maxwell’s inductance–capacitance bridge',
  exp: {
    id: 'ms-maxwell', lab: 'measure', level: 'Intermediate', minutes: 30, title: 'Measurement of Self-Inductance by Maxwell’s Inductance–Capacitance Bridge', short: 'Maxwell’s bridge',
    aim: 'To measure the self-inductance, resistance and Q-factor of a coil by comparing it with a standard variable capacitor.',
    theory: ['An AC bridge is balanced when the products of the impedances of opposite arms are equal in both magnitude and phase. Two adjustments are therefore needed.', 'In Maxwell’s bridge the positive phase angle of the coil is balanced by the negative angle of a capacitor C₄ in parallel with R₄ in the opposite arm.', 'The two balance equations are independent: R₄ sets the resistance balance and C₄ sets the inductance balance. Neither contains the frequency.', 'The bridge is suitable for coils with Q between 1 and 10. For high Q the value of R₄ becomes very large, and Hay’s bridge is preferred.'],
    formulas: ['Z₁ Z₄ = Z₂ Z₃', 'R₁ = R₂ R₃ / R₄', 'L₁ = R₂ R₃ C₄', 'Q = ωL₁ / R₁ = ω C₄ R₄'],
    procedure: ['Select coil 1 and set R₂ = 100 Ω and R₃ = 1000 Ω.', 'Run the bridge. Adjust C₄ until the reactive part of the detector voltage is zero.', 'Adjust R₄ until the resistive part is zero.', 'Repeat the two adjustments until the detector voltage is as small as possible.', 'Record the reading and repeat for the other coils. Calculate L₁, R₁ and Q.'],
    apparatus: [['Maxwell’s bridge kit', 'R₂, R₃: 100 Ω – 1 kΩ', '0.1 %', '1'], ['Decade capacitor C₄', '0.005 – 5 µF', 'Variable', '1'], ['Audio oscillator', '1 kHz, 5 V', 'Sine', '1'], HEAD, LCR],
    precautions: ['Keep the leads short and away from magnetic fields.', 'Keep the oscillator output constant.', 'Adjust R₄ and C₄ alternately and in small steps near balance.'],
    viva: [['Why are two adjustments needed in an AC bridge?', 'Both the magnitude and the phase conditions must be satisfied.'], ['Why is Maxwell’s bridge not used for high-Q coils?', 'R₄ would have to be very large, and the phase balance becomes difficult.'], ['Is the balance affected by the frequency?', 'No. The balance equations do not contain ω.'], ['Define the Q-factor of a coil.', 'The ratio of its inductive reactance to its resistance, ωL/R.'], ['Which bridge is used for high-Q coils?', 'Hay’s bridge.']],
  },
  ctls: [choice('x', 'Unknown coil', ML.map((_, i) => `Coil ${i + 1}`)), pick('R2', 'R₂', 'Ω', [100, 500, 1000]), pick('R3', 'R₃', 'Ω', [100, 500, 1000]), ctl('C4', 'C₄ (inductance balance)', 'µF', 0.005, 5, 0.005), ctl('R4', 'R₄ (resistance balance)', 'Ω', 50, 30000, 5)],
  init: { x: 0, R2: 100, R3: 1000, C4: 1, R4: 1000 }, sweep: { k: 'x', label: 'Coil', unit: '', span: 0 }, tol: 1, need: 3,
  solve: v => { const [L, R] = ML[v.x], Lb = (v.R2 * v.R3 * v.C4) / 1000, Rb = (v.R2 * v.R3) / v.R4; return { ...acBr(5, cx(R, (MW * L) / 1000), cx(v.R2), cx(v.R3), inv(cx(1 / v.R4, MW * v.C4 * 1e-6))), L: Lb, R: Rb, Q: MW * v.C4 * 1e-6 * v.R4, bal: Math.abs(Lb - L) / L <= 0.0101 && Math.abs(Rb - R) / R <= 0.0101 ? 1 : 0 } },
  theory: (v, o) => ({ m: 'L', label: 'Actual L₁', value: o.bal ? ML[v.x][0] : NaN, unit: 'mH', formula: 'reading of a digital LCR meter, shown after balance' }),
  meters: [{ k: 'D', label: 'Detector voltage', sym: 'V_D', unit: 'mV', dp: 2, ico: 'D' }, { k: 'Dr', label: 'Resistive part (adjust R₄)', sym: 'V_R', unit: 'mV', dp: 2, ico: 'R' }, { k: 'Dx', label: 'Reactive part (adjust C₄)', sym: 'V_X', unit: 'mV', dp: 2, ico: 'X' }, { k: 'L', label: 'R₂R₃C₄', sym: 'L₁', unit: 'mH', dp: 2, ico: 'L' }, { k: 'R', label: 'R₂R₃/R₄', sym: 'R₁', unit: 'Ω', dp: 2, ico: 'R' }, { k: 'Q', label: 'Q-factor', sym: 'Q', unit: '', dp: 2, ico: 'Q' }],
  cols: [{ k: 'x', label: 'Coil', dp: 0, src: 'in', labels: ['1', '2', '3', '4'] }, { k: 'C4', label: 'C₄', unit: 'µF', dp: 3, src: 'in' }, { k: 'R4', label: 'R₄', unit: 'Ω', dp: 0, src: 'in' }, { k: 'D', label: 'V_D', unit: 'mV', dp: 2, src: 'out' }, { k: 'R', label: 'R₁', unit: 'Ω', dp: 2, src: 'out' }, { k: 'Q', label: 'Q', dp: 2, src: 'out' }, { k: 'L', label: 'L₁ bridge', unit: 'mH', dp: 2, src: 'out' }, { k: 'th', label: 'L₁ actual', unit: 'mH', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => { const [L, R] = ML[v.x], K = v.R2 * v.R3, d = (c: number, r: number) => acBr(5, cx(R, (MW * L) / 1000), cx(v.R2), cx(v.R3), inv(cx(R / K / (1 + r / 100), MW * (L / 1000 / K) * (1 + c / 100)))).D; return [
    { title: 'Detector voltage near balance', x: 'Change from the balance value (%)', y: 'V_D (mV)', series: [{ label: 'C₄ changed', color: C.cy, pts: dev.map(p => [p, d(p, 0)]) }, { label: 'R₄ changed', color: C.re, pts: dev.map(p => [p, d(0, p)]) }] },
    { title: 'Your readings: detector voltage vs C₄', x: 'C₄ (µF)', y: 'V_D (mV)', series: [{ label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.x === v.x), r => r.in.C4, r => r.out.D) }] },
  ] },
  summary: (_v, o) => [['Bridge', o.bal ? 'Balanced' : 'Not balanced'], ['L₁ = R₂R₃C₄', `${f(o.L)} mH`], ['R₁ = R₂R₃/R₄', `${f(o.R)} Ω`], ['Q-factor', f(o.Q)], ['Detector', `${f(o.D)} mV`]],
  answers: (v, o) => [ans('l', 'Inductance L₁', 'mH', o.L, [`L₁ = R₂R₃C₄ = ${v.R2} × ${v.R3} × ${v.C4}×10⁻⁶ = ${f(o.L)} mH`], 0.01), ans('r', 'Coil resistance R₁', 'Ω', o.R, [`R₁ = R₂R₃/R₄ = ${v.R2} × ${v.R3} / ${v.R4} = ${f(o.R)} Ω`], 0.02), ans('q', 'Q-factor at 1 kHz', '', o.Q, [`Q = ωC₄R₄ = 6283 × ${v.C4}×10⁻⁶ × ${v.R4} = ${f(o.Q)}`])],
  checks: three(), verdict: 'The bridge gives the actual inductance of the coils.', warn: notBal,
  diagram: (v, o, on) => <Diamond ac label="Maxwell's inductance-capacitance bridge" on={on} src="1 kHz" det={on ? `${f(o.D, 1)} mV` : 'V_D'} arms={[[`L₁, R₁  (coil ${v.x + 1})`, 'unknown'], ['R₂', `${v.R2} Ω`], ['R₃', `${v.R3} Ω`], ['R₄ ∥ C₄', `${v.R4} Ω, ${v.C4} µF`]]} foot={on ? (o.bal ? 'Balanced' : 'Not balanced') : ''} />,
  model: '5 V, 1 kHz supply and a phase-sensitive detector. Stray capacitance and the losses of C₄ are ignored.',
}

/* ═════════ 4 · Schering ═════════ */
const SX: [string, number, number][] = [['Bakelite sheet', 106, 0.021], ['Glass plate', 185, 0.012], ['Power cable, 3 m', 940, 0.006], ['Transformer oil cell', 64, 0.003]], SR4 = 1000 / PI, SW = 2 * PI * 50
const schering: BenchDef = {
  topic: 'bridge', name: 'Schering bridge',
  exp: {
    id: 'ms-schering', lab: 'measure', level: 'Advanced', minutes: 30, title: 'Measurement of Capacitance and Dielectric Loss by the Schering Bridge', short: 'Schering bridge',
    aim: 'To measure the capacitance and the dissipation factor (tan δ) of insulating samples with a high-voltage Schering bridge.',
    theory: ['A real capacitor has a small loss, which can be shown as a resistance r_x in series with C_x. The loss angle δ is the angle by which the current falls short of leading the voltage by 90°.', 'The Schering bridge compares the sample with a loss-free standard capacitor C₂ (compressed gas). R₃ sets the capacitance balance and C₄ sets the loss balance.', 'The high voltage is almost completely across C_x and C₂. The low-voltage arms R₃ and R₄ are near earth potential, so the operator is safe.', 'A rising value of tan δ shows moisture, ageing or voids in the insulation. The test is widely used on cables, bushings and transformers.'],
    formulas: ['C_x = C₂ R₄ / R₃', 'r_x = R₃ C₄ / C₂', 'tan δ = ω C_x r_x = ω C₄ R₄', 'R₄ = 1000/π = 318.3 Ω at 50 Hz:  tan δ = 0.1 × C₄ (µF)', 'Dielectric loss P = V² ω C_x tan δ'],
    procedure: ['Select the bakelite sheet and set the standard capacitor to 100 pF.', 'Run at 5 kV. Adjust R₃ until the capacitive part of the detector voltage is zero.', 'Adjust C₄ until the loss part is zero.', 'Repeat both adjustments, then record C_x and tan δ.', 'Repeat for the other samples. Use the 1000 pF standard for the cable.'],
    apparatus: [['Schering bridge', '10 kV', 'With spark gaps', '1'], ['Standard capacitor C₂', '100 pF / 1000 pF, 10 kV', 'Compressed gas', '1'], ['HV testing transformer', '230 V / 10 kV', '1-phase', '1'], HEAD, ['Insulation samples', 'Bakelite, glass, cable, oil cell', '—', '1 each']],
    precautions: ['Keep the HV area fenced and interlocked.', 'Earth the HV terminal with a discharge rod before touching the sample.', 'Check that the spark gaps across the low-voltage arms are in place.'],
    viva: [['What is the loss angle δ?', 'The complement of the phase angle: δ = 90° − φ. It is zero for an ideal capacitor.'], ['Why is a compressed gas capacitor used as the standard?', 'It has almost no dielectric loss at high voltage.'], ['Why are spark gaps connected across R₃ and R₄?', 'If the sample breaks down, they limit the voltage on the low-voltage arms and protect the operator.'], ['What does a high tan δ indicate?', 'Poor insulation: moisture, impurities, voids or ageing.'], ['What is a typical tan δ of good insulation?', 'Less than about 0.01 at 50 Hz.']],
  },
  ctls: [choice('x', 'Insulation sample', SX.map(s => s[0])), pick('C2', 'Standard capacitor C₂', 'pF', [100, 1000]), ctl('V', 'Test voltage', 'kV', 1, 10, 0.5), ctl('R3', 'R₃ (capacitance balance)', 'Ω', 10, 6000, 0.5), ctl('C4', 'C₄ (loss balance)', 'µF', 0, 0.5, 0.001)],
  init: { x: 0, C2: 100, V: 5, R3: 500, C4: 0.1 }, sweep: { k: 'x', label: 'Sample', unit: '', span: 0 }, tol: 1, need: 3,
  solve: v => { const [, Cx0, td] = SX[v.x], Xc = 1 / (SW * Cx0 * 1e-12), cb = (v.C2 * SR4) / v.R3, t = SW * v.C4 * 1e-6 * SR4, a = acBr(v.V * 1000, cx(Xc * td, -Xc), cx(v.R3), cx(0, -1 / (SW * v.C2 * 1e-12)), inv(cx(1 / SR4, SW * v.C4 * 1e-6))); return { ...a, C: cb, td: t * 100, P: (v.V * 1000) ** 2 * SW * cb * 1e-12 * t * 1000, bal: Math.abs(cb - Cx0) / Cx0 <= 0.0101 && Math.abs(t - td) <= 0.00031 ? 1 : 0 } },
  theory: (v, o) => ({ m: 'C', label: 'Actual C_x', value: o.bal ? SX[v.x][1] : NaN, unit: 'pF', formula: 'value from the sample certificate, shown after balance' }),
  meters: [{ k: 'D', label: 'Detector voltage', sym: 'V_D', unit: 'mV', dp: 2, ico: 'D' }, { k: 'Dx', label: 'Capacitive part (adjust R₃)', sym: 'V_C', unit: 'mV', dp: 2, ico: 'C' }, { k: 'Dr', label: 'Loss part (adjust C₄)', sym: 'V_L', unit: 'mV', dp: 2, ico: 'L' }, { k: 'C', label: 'C₂R₄/R₃', sym: 'C_x', unit: 'pF', dp: 2, ico: 'C' }, { k: 'td', label: 'Dissipation factor', sym: 'tan δ', unit: '%', dp: 2, ico: 'δ' }, { k: 'P', label: 'Dielectric loss', sym: 'P', unit: 'mW', dp: 2, ico: 'P' }],
  cols: [{ k: 'x', label: 'Sample', dp: 0, src: 'in', labels: ['Bakelite', 'Glass', 'Cable', 'Oil cell'] }, { k: 'C2', label: 'C₂', unit: 'pF', dp: 0, src: 'in' }, { k: 'R3', label: 'R₃', unit: 'Ω', dp: 1, src: 'in' }, { k: 'C4', label: 'C₄', unit: 'µF', dp: 3, src: 'in' }, { k: 'D', label: 'V_D', unit: 'mV', dp: 2, src: 'out' }, { k: 'td', label: 'tan δ', unit: '%', dp: 2, src: 'out' }, { k: 'C', label: 'C_x bridge', unit: 'pF', dp: 2, src: 'out' }, { k: 'th', label: 'C_x actual', unit: 'pF', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => { const [, Cx0, td] = SX[v.x], Xc = 1 / (SW * Cx0 * 1e-12), R3b = (v.C2 * SR4) / Cx0, c4 = td / (SW * SR4), d = (p: number, q: number) => acBr(v.V * 1000, cx(Xc * td, -Xc), cx(R3b * (1 + p / 100)), cx(0, -1 / (SW * v.C2 * 1e-12)), inv(cx(1 / SR4, SW * c4 * (1 + q / 100)))).D; return [
    { title: 'Detector voltage near balance', x: 'Change from the balance value (%)', y: 'V_D (mV)', series: [{ label: 'R₃ changed', color: C.cy, pts: dev.map(p => [p, d(p, 0)]) }, { label: 'C₄ changed', color: C.re, pts: dev.map(p => [p, d(0, p)]) }], note: 'The loss balance is much less sensitive, so the capacitance is balanced first.' },
    { title: 'Dielectric loss vs test voltage', x: 'Test voltage (kV)', y: 'Loss (mW)', series: [{ label: 'With the present bridge setting', color: C.vi, dashed: true, pts: range(0, 10, 40).map(V => [V, (V * 1000) ** 2 * SW * ((v.C2 * SR4) / v.R3) * 1e-12 * SW * v.C4 * 1e-6 * SR4 * 1000]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.x === v.x), r => r.in.V, r => r.out.P) }] },
  ] },
  summary: (v, o) => [['Bridge', o.bal ? 'Balanced' : 'Not balanced'], ['C_x = C₂R₄/R₃', `${f(o.C)} pF`], ['tan δ', `${f(o.td / 100, 4)}`], ['Dielectric loss', `${f(o.P)} mW at ${v.V} kV`], ['Condition', o.bal ? (o.td <= 1 ? 'Good insulation' : 'High dielectric loss') : '—']],
  answers: (v, o) => [ans('c', 'Capacitance C_x', 'pF', o.C, [`C_x = C₂R₄/R₃ = ${v.C2} × 318.3 / ${v.R3} = ${f(o.C)} pF`], 0.01), ans('p', 'Dielectric loss', 'mW', o.P, [`tan δ = 0.1 × ${v.C4} = ${f(o.td / 100, 4)}`, `P = V²ωC_x tan δ = (${v.V * 1000})² × 314.16 × ${f(o.C)}×10⁻¹² × ${f(o.td / 100, 4)} = ${f(o.P)} mW`]), ans('t', 'Dissipation factor in per cent', '%', o.td, [`tan δ = ωC₄R₄ = 314.16 × ${v.C4}×10⁻⁶ × 318.3 = ${f(o.td / 100, 4)}`, `= ${f(o.td)} %`])],
  checks: three(), verdict: 'The bridge gives the actual capacitance of the samples.', warn: notBal,
  diagram: (v, o, on) => <Diamond ac label="High-voltage Schering bridge" on={on} src={`${v.V} kV`} det={on ? `${f(o.D, 1)} mV` : 'V_D'} arms={[['C_x, r_x', SX[v.x][0]], ['R₃', `${v.R3} Ω`], ['C₂ (standard)', `${v.C2} pF`], ['R₄ ∥ C₄', `318.3 Ω, ${v.C4} µF`]]} foot={on ? (o.bal ? 'Balanced' : 'Not balanced') : ''} />,
  model: '50 Hz supply, loss-free standard capacitor and a phase-sensitive detector. Sample values do not change with voltage.',
}

/* ═════════ 5 · energy meter ═════════ */
const EK = 1200
const emRel = (v: Vals, I = v.I) => { const ph = Math.acos(v.pf), p = (I * v.pf) / 10; return (1 + (3.5 + v.br) / 100) * (Math.cos(ph + ((1.2 - v.lag) * PI) / 180) / v.pf) + (v.ll - 0.6) / 100 / p }
const energy: BenchDef = {
  topic: 'power', name: 'Energy meter calibration',
  exp: {
    id: 'ms-energy', lab: 'measure', level: 'Intermediate', minutes: 35, title: 'Calibration of a Single-Phase Energy Meter', short: 'Energy meter',
    aim: 'To find the percentage error of a single-phase induction type energy meter at different loads and power factors, and to adjust it so that the error is within ±2 %.',
    theory: ['In an induction type energy meter, the disc is driven by eddy currents and its speed is proportional to the power. The number of revolutions is therefore proportional to the energy.', 'The meter constant K gives the revolutions per kWh. Energy registered = N/K. The true energy is found from a wattmeter and a stop watch.', 'Three adjustments are provided. The brake magnet changes the speed at all loads. The light-load adjustment gives a small torque to overcome friction. The lag adjustment corrects the phase angle between the pressure coil flux and the voltage, which matters at low power factor.', 'A positive error means that the meter runs fast and records more than the energy used.'],
    formulas: ['E_registered = N / K', 'E_true = W × t / (3.6 × 10⁶) kWh', '% error = (E_registered − E_true) / E_true × 100', 'Time for N revolutions = 3.6×10⁶ N / (K W)'],
    procedure: ['Set the load to 10 A at unity power factor. Count 20 revolutions of the disc and note the time.', 'Calculate the error. Adjust the brake magnet until the error is nearly zero.', 'Set the power factor to 0.5 and remove the error with the lag adjustment.', 'Reduce the load to 0.5 A at unity power factor and remove the error with the light-load adjustment.', 'Record readings at 0.5, 2, 5, 10 and 15 A and draw the error curve.'],
    apparatus: [['Single-phase energy meter', '230 V, 10 A, 1200 rev/kWh', 'Induction', '1'], ['Wattmeter', '300 V, 15 A', 'UPF / LPF', '1'], ['Phantom loading set with phase shifter', '0–15 A', '—', '1'], ['Stop watch', '0.01 s', 'Digital', '1']],
    precautions: ['Keep the meter vertical.', 'Start the stop watch exactly when the mark on the disc passes the front.', 'Seal the meter after adjustment.'],
    viva: [['What is the meter constant?', 'The number of disc revolutions per kWh.'], ['What is creeping?', 'Slow rotation of the disc with voltage applied but no load. It is stopped by two holes or an iron piece on the disc.'], ['What is phantom loading?', 'Supplying the pressure and current coils from separate sources, so that a meter is tested at full load without wasting much energy.'], ['What is the function of the brake magnet?', 'It gives a braking torque proportional to speed, so the disc speed becomes proportional to the power.'], ['Why is the lag adjustment needed?', 'The pressure coil flux must lag the voltage by exactly 90° for correct readings at all power factors.']],
  },
  ctls: [ctl('I', 'Load current', 'A', 0.5, 15, 0.5), pick('pf', 'Power factor (lag)', '', [0.5, 0.8, 1]), ctl('n', 'Revolutions counted', '', 5, 50, 5), ctl('br', 'Brake magnet adjustment', '%', -6, 6, 0.25), ctl('lag', 'Lag adjustment', '°', 0, 2.5, 0.1), ctl('ll', 'Light-load adjustment', '%', 0, 1.5, 0.05)],
  init: { I: 10, pf: 1, n: 20, br: 0, lag: 0, ll: 0 }, sweep: { k: 'I', label: 'Load current', unit: 'A', span: 10 }, tol: 2,
  solve: v => { const W = 230 * v.I * v.pf, t = Math.round(((3.6e6 * v.n) / (EK * W * emRel(v))) * 100) / 100, Et = (W * t) / 3600; return { W, t, Er: (1000 * v.n) / EK, Et, e: (100 * ((1000 * v.n) / EK - Et)) / Et } },
  theory: (_v, o) => ({ m: 'Er', label: 'True energy', value: o.Et, unit: 'Wh', formula: 'E_true = W × t / 3600 (wattmeter and stop watch)' }),
  meters: [{ k: 'W', label: 'Wattmeter', sym: 'W', unit: 'W', dp: 0, ico: 'W' }, { k: 't', label: 'Time for N revolutions', sym: 't', unit: 's', dp: 2, ico: 't' }, { k: 'Er', label: 'Energy registered', sym: 'E_r', unit: 'Wh', dp: 3, ico: 'E' }, { k: 'e', label: 'Meter error', sym: 'e', unit: '%', dp: 2, ico: '%' }],
  cols: [{ k: 'I', label: 'I', unit: 'A', dp: 1, src: 'in' }, { k: 'pf', label: 'pf', dp: 1, src: 'in' }, { k: 'n', label: 'N', unit: 'rev', dp: 0, src: 'in' }, { k: 't', label: 't', unit: 's', dp: 2, src: 'out' }, { k: 'W', label: 'W', unit: 'W', dp: 0, src: 'out' }, { k: 'Er', label: 'E registered', unit: 'Wh', dp: 3, src: 'out' }, { k: 'th', label: 'E true', unit: 'Wh', dp: 3, src: 'out', derived: true }, { k: 'e', label: 'Meter error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => { const c = (q: Vals) => range(0.5, 15, 58).map(I => [I, (emRel(q, I) - 1) * 100] as [number, number]), my = rows.filter(r => r.in.br === v.br && r.in.lag === v.lag && r.in.ll === v.ll), lim = (y: number): [number, number][] => [[0.5, y], [15, y]]; return [
    { title: 'Error curve with the present adjustment', x: 'Load current (A)', y: 'Error (%)', series: [{ label: 'pf 1', color: C.cy, pts: c({ ...v, pf: 1 }) }, { label: 'pf 0.5', color: C.re, pts: c({ ...v, pf: 0.5 }) }, { label: '+2 % limit', color: C.mu, dashed: true, pts: lim(2) }, { label: '−2 % limit', color: 'rgba(148,163,184,.6)', dashed: true, pts: lim(-2) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(my, r => r.in.I, r => r.out.e) }] },
    { title: 'Energy registered vs true energy', x: 'True energy (Wh)', y: 'Registered (Wh)', series: [{ label: 'Ideal', color: C.mu, dashed: true, pts: [[0, 0], [45, 45]] }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => r.out.Et, r => r.out.Er) }] },
  ] },
  summary: (_v, o) => [['Meter runs', Math.abs(o.e) < 0.2 ? 'Correctly' : o.e > 0 ? 'Fast' : 'Slow'], ['Error', `${f(o.e)} %`], ['Within ±2 %?', Math.abs(o.e) <= 2 ? 'Yes' : 'No'], ['Registered', `${f(o.Er, 3)} Wh`], ['True', `${f(o.Et, 3)} Wh`]],
  answers: (v, o) => [ans('er', 'Energy registered', 'Wh', o.Er, [`E = N/K = ${v.n}/1200 kWh = ${f(o.Er, 3)} Wh`], 0.01), ans('et', 'True energy', 'Wh', o.Et, [`E = W × t / 3600 = ${f(o.W, 0)} × ${f(o.t)} / 3600 = ${f(o.Et, 3)} Wh`], 0.01), ans('t', 'Time an exact meter would take', 's', (3.6e6 * v.n) / (EK * o.W), [`t = 3.6×10⁶ × ${v.n} / (1200 × ${f(o.W, 0)}) = ${f((3.6e6 * v.n) / (EK * o.W))} s`], 0.01)],
  checks: rows => [{ label: 'Bring the error within ±2 % at 1 A or less', ok: rows.some(r => r.in.I <= 1 && Math.abs(r.out.e) <= 2) }, { label: 'Bring the error within ±2 % at 0.5 power factor', ok: rows.some(r => r.in.pf === 0.5 && Math.abs(r.out.e) <= 2) }],
  verdict: 'After adjustment the meter registers the true energy.',
  warn: (_v, o) => (Math.abs(o.e) > 2 ? [`The meter runs ${o.e > 0 ? 'fast' : 'slow'}: its error is outside ±2 %. Use the adjustments.`] : []),
  diagram: (v, o, on) => <Board label="Energy meter calibration circuit">
    <Src ac x={75} y={150} val="230 V" /><Wire on={on} d="M75 130V80H600V115M600 185V240H75V170" /><Meter x={150} y={80} t="A" val={on ? `${f(v.I, 1)} A` : undefined} below={false} /><Meter x={235} y={80} t="W" val={on ? `${f(o.W, 0)} W` : undefined} below={false} /><Wire d="M235 96V240" />
    <rect x="320" y="52" width="170" height="160" rx="12" fill="#0f2440" stroke="#38bdf8" strokeWidth="2" /><rect x="345" y="66" width="120" height="28" rx="4" fill="#020617" stroke="#64748b" /><T x={405} y={85} s={14} c="#4ade80">{on ? `${f(o.Er, 2)} Wh` : '0.00 Wh'}</T>
    <ellipse cx="405" cy="130" rx="62" ry="13" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="2" /><rect x="343" y="122" width="124" height="16" fill="none" />{on && <circle r="5" fill="#ef4444"><animateMotion dur={`${Math.min(8, Math.max(0.5, o.t / v.n))}s`} repeatCount="indefinite" path="M343 133a62 13 0 0 0 124 0a62 13 0 0 0 -124 0" /></circle>}<T x={405} y={172} s={12}>1200 rev / kWh</T><T x={405} y={192} s={12} c="#94a3b8">{on ? `${v.n} rev in ${f(o.t)} s` : 'Energy meter'}</T><Wire d="M405 212V240" />
    <Blk x={600} y={150} w={110} h={66} lines={['Load', `${v.I} A`, `pf ${v.pf}`]} c="#ff8a3d" />
  </Board>,
  model: 'the meter as supplied runs fast, has friction error at light load and a 1.2° lag error. The stop watch reads to 0.01 s.',
}

/* ═════════ 6 · current transformer ═════════ */
const ctRun = (v: Vals, pc = v.p) => { const Is = (5 * pc) / 100, Z = v.va / 25, E = Is * (Z + 0.05), Im = 0.6 * (E / 3) ** 0.6, Iw = 0.35 * (E / 3) ** 0.65, d = Math.acos(v.pf), n = 20 - v.tc, Ip = add(cx(n * Is), cx(Im * Math.sin(d) + Iw * Math.cos(d), Im * Math.cos(d) - Iw * Math.sin(d))); return { Is, Ip: abs(Ip), R: abs(Ip) / Is, th: Math.atan2(Ip[1], Ip[0]) * R2D * 60, Rt: n + (Im * Math.sin(d) + Iw * Math.cos(d)) / Is, Im, Iw, n } }
const ctx: BenchDef = {
  topic: 'power', name: 'Current transformer errors',
  exp: {
    id: 'ms-ct', lab: 'measure', level: 'Advanced', minutes: 30, title: 'Ratio Error and Phase-Angle Error of a Current Transformer', short: 'CT errors',
    aim: 'To find the ratio error and phase-angle error of a 100/5 A current transformer at different primary currents and burdens.',
    theory: ['An ideal current transformer gives a secondary current that is exactly I_p/n and in phase with it. A real one needs an exciting current I₀, so part of the primary current is not transformed.', 'I₀ has a magnetising part I_m and a core-loss part I_w. The ratio error comes mainly from I_w and the phase-angle error mainly from I_m when the burden is resistive.', 'The errors increase at low primary current, because the core works at low permeability, and with larger burden, because more flux is needed.', 'Ratio error can be reduced by turns compensation: one or two secondary turns fewer than the nominal number.'],
    formulas: ['R = I_p / I_s ≈ n + (I_w cos δ + I_m sin δ) / I_s', '% ratio error = (K_n − R) / R × 100', 'θ ≈ (I_m cos δ − I_w sin δ) / (n I_s) rad', '1 rad = 3437.7 minutes', 'Burden Z = VA / I_s²  (at 5 A)'],
    procedure: ['Set the burden to 15 VA at 0.8 power factor and the primary current to 100 %.', 'Run and record the actual ratio, ratio error and phase angle.', 'Repeat at 60, 40, 20 and 10 % of the rated current.', 'Increase the burden to 30 VA and repeat.', 'Apply a turns compensation of 0.1 and see its effect on the ratio error.'],
    apparatus: [['Current transformer under test', '100/5 A, 15 VA, class 1', 'Ring type', '1'], ['Standard CT and comparator', '100/5 A, class 0.1', 'Silsbee / electronic', '1'], ['Variable burden box', '2.5–30 VA', 'R-L', '1'], ['High current source', '0–120 A', 'Loading transformer', '1']],
    precautions: ['Never open the CT secondary while primary current flows.', 'Demagnetise the core before the test.', 'Earth one terminal of the secondary.'],
    viva: [['Why must the CT secondary never be open?', 'The whole primary current would magnetise the core and a dangerously high voltage would appear at the secondary. The core would also overheat.'], ['What is the burden of a CT?', 'The load connected to its secondary, given in VA at the rated current.'], ['What causes the errors of a CT?', 'The exciting current needed for the core flux and core loss.'], ['Where does the phase-angle error matter?', 'In power and energy measurement, mostly at low power factor.'], ['What is the knee point?', 'The point on the excitation curve where a 10 % rise in voltage needs a 50 % rise in exciting current.']],
  },
  ctls: [ctl('p', 'Primary current', '% rated', 5, 120, 5), pick('va', 'Burden', 'VA', [2.5, 5, 10, 15, 20, 30]), pick('pf', 'Burden power factor', '', [0.5, 0.8, 1]), ctl('tc', 'Turns compensation', 'turns', 0, 0.3, 0.05)],
  init: { p: 100, va: 15, pf: 0.8, tc: 0 }, sweep: { k: 'p', label: 'Primary current', unit: '%', span: 80 }, tol: 0.2,
  solve: v => { const r = ctRun(v); return { Ip: r.Ip, Is: r.Is, R: r.R, re: (100 * (20 - r.R)) / r.R, pa: r.th, I0: Math.hypot(r.Im, r.Iw) } },
  theory: v => ({ m: 'R', label: 'Ratio from the formula', value: ctRun(v).Rt, unit: '', formula: 'R ≈ n + (I_w cos δ + I_m sin δ) / I_s' }),
  meters: [{ k: 'Ip', label: 'Primary current', sym: 'I_p', unit: 'A', dp: 2, ico: 'A' }, { k: 'Is', label: 'Secondary current', sym: 'I_s', unit: 'A', dp: 3, ico: 'A' }, { k: 'R', label: 'Actual ratio', sym: 'R', unit: '', dp: 3, ico: 'R' }, { k: 're', label: 'Ratio error', sym: 'e', unit: '%', dp: 3, ico: '%' }, { k: 'pa', label: 'Phase-angle error', sym: 'θ', unit: 'min', dp: 1, ico: 'θ' }, { k: 'I0', label: 'Exciting current', sym: 'I₀', unit: 'A', dp: 3, ico: 'A' }],
  cols: [{ k: 'p', label: 'Current', unit: '%', dp: 0, src: 'in' }, { k: 'va', label: 'Burden', unit: 'VA', dp: 1, src: 'in' }, { k: 'tc', label: 'Comp.', unit: 'turns', dp: 2, src: 'in' }, { k: 're', label: 'Ratio error', unit: '%', dp: 3, src: 'out' }, { k: 'pa', label: 'θ', unit: 'min', dp: 1, src: 'out' }, { k: 'R', label: 'R measured', dp: 3, src: 'out' }, { k: 'th', label: 'R formula', dp: 3, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 3, src: 'out', derived: true }],
  graphs: (v, rows) => { const ps = range(5, 120, 46), my = rows.filter(r => r.in.va === v.va && r.in.pf === v.pf && r.in.tc === v.tc); return [
    { title: 'Ratio error vs primary current', x: 'Primary current (% of rated)', y: 'Ratio error (%)', series: [...[...new Set([5, v.va, 30])].map((va, i) => ({ label: `${va} VA`, color: [C.gr, C.cy, C.re][i], dashed: va !== v.va, pts: ps.map(p => { const R = ctRun({ ...v, va }, p).R; return [p, (100 * (20 - R)) / R] as [number, number] }) })), { label: 'Your readings', color: C.or, dots: true, pts: pts(my, r => r.in.p, r => r.out.re) }] },
    { title: 'Phase-angle error vs primary current', x: 'Primary current (% of rated)', y: 'θ (minutes)', series: [{ label: `${v.va} VA`, color: C.mu, dashed: true, pts: ps.map(p => [p, ctRun(v, p).th]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(my, r => r.in.p, r => r.out.pa) }] },
  ] },
  summary: (v, o) => { const lim = v.p >= 100 ? 1 : v.p >= 20 ? 1.5 : 3; return [['Actual ratio', f(o.R, 3)], ['Ratio error', `${f(o.re, 3)} %`], ['Phase-angle error', `${f(o.pa, 1)} minutes`], [`Class 1 limit at ${v.p} %`, `±${lim} %`], ['Within class 1?', Math.abs(o.re) <= lim ? 'Yes' : 'No']] },
  answers: (v, o) => { const r = ctRun(v), d = Math.acos(v.pf); return [ans('R', 'Actual ratio from the formula', '', r.Rt, [`n = ${f(r.n)}, I_w = ${f(r.Iw, 3)} A, I_m = ${f(r.Im, 3)} A, I_s = ${f(r.Is, 3)} A`, `R = ${f(r.n)} + (${f(r.Iw, 3)} × ${v.pf} + ${f(r.Im, 3)} × ${f(Math.sin(d), 3)}) / ${f(r.Is, 3)} = ${f(r.Rt, 3)}`], 0.001), ans('z', 'Burden impedance at 5 A', 'mΩ', v.va * 40, [`Z = VA / I² = ${v.va} / 25 = ${f(v.va / 25, 3)} Ω = ${f(v.va * 40, 0)} mΩ`]), ans('e', 'Size of the ratio error × 100', '%', Math.abs(o.re) * 100, [`e = (20 − ${f(o.R, 3)}) / ${f(o.R, 3)} × 100 = ${f(o.re, 3)} %`, `Size × 100 = ${f(Math.abs(o.re) * 100, 1)}`], 0.05)] },
  checks: rows => [{ label: 'Test with two different burdens', ok: new Set(rows.map(r => r.in.va)).size >= 2 }],
  verdict: 'The ratio found from the exciting current agrees with the measured ratio.',
  diagram: (v, o, on) => <Board label="Current transformer test">
    <Wire on={on} d="M40 90H680" /><T x={110} y={76} c="#fdba74">{on ? `I_p = ${f(o.Ip, 1)} A` : 'I_p'}</T><circle cx="330" cy="90" r="40" fill="none" stroke="#64748b" strokeWidth="18" /><circle cx="330" cy="90" r="40" fill="none" stroke="#ff8a3d" strokeWidth="18" strokeDasharray="5 9" /><path d="M280 90H380" stroke="#cbd5e1" strokeWidth="3" /><T x={330} y={34} c="#fdba74">CT 100/5 A</T>
    <Wire on={on} d="M306 128V230H540V200M354 128V170H420M452 170H540V180" /><Meter x={436} y={170} t="A" /><T x={436} y={148} s={12.5} c="#fde68a">{on ? `${f(o.Is, 3)} A` : ''}</T><Blk x={590} y={190} w={150} h={60} lines={[`Burden ${v.va} VA`, `pf ${v.pf}`]} c="#4ade80" /><Ground x={400} y={230} />
    <Blk x={130} y={200} w={190} h={66} lines={['Comparator', on ? `e = ${f(o.re, 2)} %` : 'Ratio error', on ? `θ = ${f(o.pa, 1)} min` : 'Phase angle']} c="#a78bfa" />
  </Board>,
  model: '100/5 A ring-type CT with a non-linear exciting current. The readings use exact phasors and the theory column uses the textbook approximation.',
}

/* ═════════ 7 · LVDT ═════════ */
const LS = 0.25
const lv = (x: number, V: number) => (LS * V) / 5 * x / (1 + (Math.abs(x) / 25) ** 6)
const lvdt: BenchDef = {
  topic: 'sensor', name: 'LVDT',
  exp: {
    id: 'ms-lvdt', lab: 'measure', level: 'Beginner', minutes: 25, title: 'Measurement of Displacement by an LVDT', short: 'LVDT',
    aim: 'To study the output characteristics of a linear variable differential transformer and to find its sensitivity and linear range.',
    theory: ['An LVDT has one primary winding, two identical secondary windings in series opposition, and a movable soft iron core.', 'With the core at the centre, equal EMFs are induced in the two secondaries and the output is zero (null position). When the core moves, one EMF increases and the other decreases, so the output is proportional to the displacement.', 'The phase of the output changes by 180° when the core crosses the null position. A phase-sensitive detector gives a DC output whose sign shows the direction.', 'The output is linear only within a limited range. A small residual voltage remains at null because of harmonics and stray capacitance.'],
    formulas: ['E_o = E_s1 − E_s2', 'E_o = S × x', 'Sensitivity S = ΔE_o / Δx  (V/mm)', 'S is proportional to the excitation voltage', '% non-linearity = maximum deviation / full-scale output × 100'],
    procedure: ['Apply 5 V, 2.5 kHz to the primary.', 'Set the micrometer to 0 mm and note the residual voltage.', 'Move the core in steps of 2 mm up to +20 mm and record the output.', 'Repeat on the negative side.', 'Plot the output against displacement. Find the sensitivity from the slope and mark the linear range.'],
    apparatus: [['LVDT trainer', '±20 mm', 'With signal conditioner', '1'], ['Micrometer', '0–25 mm, 0.01 mm', 'With clamp', '1'], ['Oscillator', '2.5 kHz, 1–10 V', 'Sine', '1'], ['Digital voltmeter', '0–2 V', 'DC / AC', '1'], ['CRO', '20 MHz', 'Dual channel', '1']],
    precautions: ['Move the core slowly and without sideways force.', 'Keep the LVDT away from strong magnetic fields.', 'Use the same excitation voltage for the whole set of readings.'],
    viva: [['What does LVDT stand for?', 'Linear Variable Differential Transformer.'], ['Why are the secondaries connected in series opposition?', 'To get zero output at the centre and an output proportional to the displacement from it.'], ['How is the direction of motion known?', 'From the phase of the output with respect to the excitation.'], ['Give two advantages of the LVDT.', 'No friction between the core and the coils, and very high resolution.'], ['What is the residual voltage?', 'The small output that remains at the null position.']],
  },
  ctls: [ctl('x', 'Core displacement', 'mm', -20, 20, 0.5), ctl('V', 'Excitation voltage', 'V', 1, 10, 0.5)],
  init: { x: 5, V: 5 }, sweep: { k: 'x', label: 'Core displacement', unit: 'mm', span: 20 },
  solve: v => { const E = lv(v.x, v.V), res = 0.004; return { E1: 0.9 * (v.V / 5) * 2.5 + E / 2, E2: 0.9 * (v.V / 5) * 2.5 - E / 2, Eo: E + (v.x ? 0 : res), S: v.x ? E / v.x : NaN } },
  theory: v => ({ m: 'Eo', label: 'Output E_o', value: (LS * v.V * v.x) / 5, unit: 'V', formula: 'E_o = S x,  S = 0.05 V/mm per volt of excitation', floor: 0.15 }),
  meters: [{ k: 'Eo', label: 'Output voltage', sym: 'E_o', unit: 'V', dp: 3, ico: 'V' }, { k: 'E1', label: 'Secondary 1', sym: 'E_s1', unit: 'V', dp: 3, ico: 'V' }, { k: 'E2', label: 'Secondary 2', sym: 'E_s2', unit: 'V', dp: 3, ico: 'V' }, { k: 'S', label: 'E_o / x', sym: 'S', unit: 'V/mm', dp: 4, ico: 'S' }],
  cols: [{ k: 'x', label: 'x', unit: 'mm', dp: 1, src: 'in' }, { k: 'V', label: 'Excitation', unit: 'V', dp: 1, src: 'in' }, { k: 'E1', label: 'E_s1', unit: 'V', dp: 3, src: 'out' }, { k: 'E2', label: 'E_s2', unit: 'V', dp: 3, src: 'out' }, { k: 'Eo', label: 'E_o measured', unit: 'V', dp: 3, src: 'out' }, { k: 'th', label: 'E_o theory', unit: 'V', dp: 3, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: () => 800,
  graphs: (v, rows, on) => { const ts = range(0, 800, 160), s = (A: number) => ts.map(t => [t, A * Math.sin(2 * PI * 0.0025 * t)] as [number, number]); return [
    { title: 'Excitation and output waveforms', x: 'Time (µs)', y: 'Voltage (V)', series: [{ label: 'Excitation', color: C.mu, pts: on ? s(v.V) : [] }, { label: 'Output E_o', color: C.cy, pts: on ? s(lv(v.x, v.V)) : [] }], note: 'The output is in phase with the excitation on one side of null and in opposite phase on the other.' },
    { title: 'Output vs displacement', x: 'Displacement (mm)', y: 'E_o (V)', series: [{ label: 'E_o = S x', color: C.mu, dashed: true, pts: [[-20, -LS * v.V * 4], [20, LS * v.V * 4]] }, { label: 'LVDT', color: 'rgba(56,189,248,.55)', pts: range(-20, 20, 80).map(x => [x, lv(x, v.V)]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.V === v.V), r => r.in.x, r => r.out.Eo) }] },
  ] },
  summary: (v, o) => [['Core position', v.x === 0 ? 'Null' : v.x > 0 ? 'Towards secondary 1' : 'Towards secondary 2'], ['Output', `${f(o.Eo, 3)} V`], ['Phase', v.x < 0 ? 'Opposite (180°)' : 'In phase'], ['Sensitivity (theory)', `${f((LS * v.V) / 5, 3)} V/mm`], ['Linear range', 'About ±12 mm']],
  answers: (v, o) => [ans('eo', 'Size of the output from the formula', 'mV', Math.abs(LS * v.V * v.x) * 200, [`S = 0.05 × ${v.V} = ${f(0.05 * v.V, 3)} V/mm`, `E_o = ${f(0.05 * v.V, 3)} × ${Math.abs(v.x)} = ${f(0.05 * v.V * Math.abs(v.x), 3)} V = ${f(50 * v.V * Math.abs(v.x), 1)} mV`]), ans('s', 'Sensitivity at this excitation', 'mV/mm', 50 * v.V, [`S = 50 mV/mm per volt × ${v.V} V = ${f(50 * v.V, 1)} mV/mm`]), ...(v.x ? [ans('x', 'Displacement indicated by the measured output', 'mm', o.Eo / (0.05 * v.V), [`x = E_o / S = ${f(o.Eo, 3)} / ${f(0.05 * v.V, 3)} = ${f(o.Eo / (0.05 * v.V))} mm`])] : [])],
  checks: rows => [{ label: 'Take readings on both sides of null', ok: rows.some(r => r.in.x > 0) && rows.some(r => r.in.x < 0) }, { label: 'Find the non-linear region (beyond 15 mm)', ok: rows.some(r => Math.abs(r.in.x) > 15) }],
  verdict: 'The LVDT output is proportional to the displacement within its linear range.',
  warn: v => (Math.abs(v.x) > 14 ? ['The core is outside the linear range, so the output is no longer proportional to the displacement.'] : []),
  diagram: (v, o, on) => <Board label="LVDT with movable core">
    <rect x="200" y="86" width="330" height="26" rx="4" fill="#1e293b" stroke="#64748b" /><rect x="200" y="160" width="330" height="26" rx="4" fill="#1e293b" stroke="#64748b" />
    {[210, 320, 430].map((x, i) => <g key={x}>{range(0, 8, 8).map(k => <path key={k} d={`M${x + 6 + k * 10} 86v26M${x + 6 + k * 10} 160v26`} stroke={i === 1 ? '#ff8a3d' : '#4ade80'} strokeWidth="4" />)}</g>)}
    <rect x={280 + v.x * 3.4} y="122" width="170" height="28" rx="4" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="2" /><path d={`M${450 + v.x * 3.4} 136H610`} stroke="#cbd5e1" strokeWidth="5" /><Blk x={645} y={136} w={90} h={44} lines={['Micrometer', `${v.x} mm`]} c="#cbd5e1" />
    <T x={250} y={76} c="#86efac">Secondary 1</T><T x={365} y={76} c="#fdba74">Primary</T><T x={478} y={76} c="#86efac">Secondary 2</T><Wire on={on} d="M340 86V40H100M390 86V24H100" /><Blk x={75} y={34} w={110} h={44} lines={['Oscillator', `${v.V} V, 2.5 kHz`]} />
    <Wire d="M250 186V236H330M480 186V236H410" /><Blk x={370} y={236} w={130} h={48} lines={['Signal conditioner', on ? `E_o = ${f(o.Eo, 3)} V` : 'E_o']} c="#a78bfa" /><path d="M365 66V206" stroke="#64748b" strokeDasharray="3 4" />
  </Board>,
  model: 'sensitivity of 50 mV/mm per volt of excitation, a 4 mV residual voltage and loss of linearity near the ends of the stroke.',
}

/* ═════════ 8 · strain gauge ═════════ */
const SG = { L: 0.2, b: 0.025, t: 0.003, GF: 2, V: 5, G: 500 }, SM = [['Mild steel', 200], ['Aluminium', 70]] as const, NB = ['Quarter bridge (1 gauge)', 'Half bridge (2 gauges)', 'Full bridge (4 gauges)']
const sgE = (v: Vals, m = v.m) => (6 * (m / 1000) * 9.81 * SG.L) / (SM[v.mat][1] * 1e9 * SG.b * SG.t ** 2)
const sgV = (v: Vals, m = v.m) => { const e = sgE(v, m) * SG.GF, t = 12e-6 * v.dT * SG.GF, a = 1 + e + t, b = 1 - e + t; const r = v.n === 0 ? [a, 1, 1, 1] : v.n === 1 ? [a, b, 1, 1] : [a, b, a, b]; return SG.V * (r[0] / (r[0] + r[1]) - r[3] / (r[2] + r[3])) * SG.G * 1000 }
const strain: BenchDef = {
  topic: 'sensor', name: 'Strain gauge',
  exp: {
    id: 'ms-strain', lab: 'measure', level: 'Intermediate', minutes: 30, title: 'Measurement of Strain on a Cantilever Beam with Strain Gauges', short: 'Strain gauge',
    aim: 'To measure the strain in a loaded cantilever using quarter, half and full bridge connections, and to study temperature compensation.',
    theory: ['A strain gauge is a thin foil resistor bonded to the surface. Its resistance changes in proportion to the strain: ΔR/R = GF × ε, where GF is the gauge factor (about 2).', 'The change is very small, so it is measured with a Wheatstone bridge and an instrumentation amplifier.', 'On a cantilever the top surface is in tension and the bottom surface in compression. Using two or four active gauges doubles or quadruples the output.', 'A temperature change also alters the gauge resistance. In half and full bridges, all gauges change equally and the effect cancels.'],
    formulas: ['ε = 6 F L / (E b t²)', 'ΔR / R = GF × ε', 'V_o = (n/4) V_ex GF ε × gain', 'n = 1, 2 or 4 active gauges', 'σ = E ε'],
    procedure: ['Select the steel beam and the quarter bridge, with no temperature change.', 'Load the pan in steps of 100 g up to 1000 g and record the amplifier output.', 'Repeat with the half bridge and the full bridge.', 'Set a temperature rise of 10 °C and compare the quarter and the full bridge at the same load.', 'Plot the output against the load and compare the slopes.'],
    apparatus: [['Cantilever beam', '25 mm × 3 mm, L = 200 mm', 'Steel / aluminium', '1'], ['Strain gauges', '120 Ω, GF = 2', 'Foil', '4'], ['Strain indicator', 'Excitation 5 V, gain 500', 'With amplifier', '1'], ['Weights', '100 g', 'Slotted', '10']],
    precautions: ['Balance the bridge before loading.', 'Add the weights gently.', 'Do not load beyond 1 kg.'],
    viva: [['Define gauge factor.', 'The ratio of the relative change in resistance to the strain: (ΔR/R)/ε.'], ['Why is a full bridge preferred?', 'It has four times the output of a quarter bridge and compensates for temperature.'], ['What is a dummy gauge?', 'An unstrained gauge in the adjacent arm, used for temperature compensation.'], ['What is the unit of strain?', 'It has no unit. It is usually given in microstrain (µm/m).'], ['Name applications of strain gauges.', 'Load cells, pressure transducers, torque measurement and structural testing.']],
  },
  ctls: [ctl('m', 'Load on the pan', 'g', 0, 1000, 50), choice('n', 'Bridge connection', NB), choice('mat', 'Beam material', SM.map(s => s[0])), ctl('dT', 'Temperature rise', '°C', 0, 20, 1)],
  init: { m: 200, n: 0, mat: 0, dT: 0 }, sweep: { k: 'm', label: 'Load', unit: 'g', span: 500 },
  solve: v => { const Vo = sgV(v), n = [1, 2, 4][v.n]; return { Vo, e: (Vo / 1000 / SG.G / (SG.V * SG.GF * (n / 4))) * 1e6, dR: 120 * SG.GF * sgE(v) * 1000, sig: SM[v.mat][1] * 1e3 * sgE(v) } },
  theory: v => ({ m: 'Vo', label: 'Amplifier output V_o', value: SG.V * SG.GF * sgE(v) * ([1, 2, 4][v.n] / 4) * SG.G * 1000, unit: 'mV', formula: 'V_o = (n/4) V_ex GF ε × 500', floor: 5 }),
  meters: [{ k: 'Vo', label: 'Amplifier output', sym: 'V_o', unit: 'mV', dp: 1, ico: 'V' }, { k: 'e', label: 'Indicated strain', sym: 'ε', unit: 'µε', dp: 1, ico: 'ε' }, { k: 'dR', label: 'Gauge resistance change', sym: 'ΔR', unit: 'mΩ', dp: 2, ico: 'R' }, { k: 'sig', label: 'Bending stress', sym: 'σ', unit: 'MPa', dp: 2, ico: 'σ' }],
  cols: [{ k: 'm', label: 'Load', unit: 'g', dp: 0, src: 'in' }, { k: 'n', label: 'Bridge', dp: 0, src: 'in', labels: ['Quarter', 'Half', 'Full'] }, { k: 'dT', label: 'ΔT', unit: '°C', dp: 0, src: 'in' }, { k: 'e', label: 'Strain', unit: 'µε', dp: 1, src: 'out' }, { k: 'Vo', label: 'V_o measured', unit: 'mV', dp: 1, src: 'out' }, { k: 'th', label: 'V_o theory', unit: 'mV', dp: 1, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => [
    { title: 'Output vs load', x: 'Load (g)', y: 'V_o (mV)', series: [...['Quarter', 'Half', 'Full'].map((n, i) => ({ label: n, color: [C.cy, C.gr, C.vi][i], dashed: true, pts: [0, 1000].map(m => [m, sgV({ ...v, n: i, dT: 0 }, m)] as [number, number]) })), { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.n === v.n && r.in.mat === v.mat), r => r.in.m, r => r.out.Vo) }] },
    { title: 'Effect of temperature at this load', x: 'Temperature rise (°C)', y: 'V_o (mV)', series: ['Quarter', 'Half', 'Full'].map((n, i) => ({ label: n, color: [C.re, C.gr, C.vi][i], pts: range(0, 20, 20).map(dT => [dT, sgV({ ...v, n: i, dT })] as [number, number]) })) },
  ],
  summary: (v, o) => [['Indicated strain', `${f(o.e, 1)} µε`], ['Strain from the load', `${f(sgE(v) * 1e6, 1)} µε`], ['Bending stress', `${f(o.sig)} MPa`], ['Active gauges', ['1', '2', '4'][v.n]], ['Temperature error', v.n ? 'Compensated' : `${f(o.e - sgE(v) * 1e6, 1)} µε`]],
  answers: (v, o) => { const e = sgE(v) * 1e6, n = [1, 2, 4][v.n]; return [ans('e', 'Strain at the gauge', 'µε', e, [`F = ${f((v.m / 1000) * 9.81, 3)} N, E = ${SM[v.mat][1]} GPa`, `ε = 6FL/(Ebt²) = 6 × ${f((v.m / 1000) * 9.81, 3)} × 0.2 / (${SM[v.mat][1]}×10⁹ × 0.025 × 0.003²) = ${f(e, 1)} µε`]), ans('v', 'Amplifier output V_o', 'mV', SG.V * SG.GF * e * 1e-6 * (n / 4) * SG.G * 1000, [`V_o = (${n}/4) × 5 × 2 × ${f(e, 1)}×10⁻⁶ × 500 = ${f(SG.V * SG.GF * e * 1e-6 * (n / 4) * SG.G * 1000, 1)} mV`]), ans('s', 'Bending stress', 'MPa', o.sig, [`σ = Eε = ${SM[v.mat][1]}×10³ × ${f(e, 1)}×10⁻⁶ = ${f(o.sig)} MPa`])] },
  checks: rows => [{ label: 'Use all three bridge connections', ok: new Set(rows.map(r => r.in.n)).size >= 3 }, { label: 'Check the effect of a temperature rise', ok: rows.some(r => r.in.dT >= 5) }],
  verdict: 'The strain bridge output is proportional to the load.',
  warn: v => (v.n === 0 && v.dT > 0 ? ['A quarter bridge has no temperature compensation, so the reading includes an apparent strain.'] : []),
  diagram: (v, o, on) => { const d = Math.min(46, (sgE(v) / 9.4e-4) * 46 + v.m / 90); return <Board label="Strain gauges on a cantilever beam">
    <path d="M60 50V190" stroke="#64748b" strokeWidth="16" />{range(0, 6, 6).map(k => <path key={k} d={`M52 ${62 + k * 20}l-16 12`} stroke="#64748b" strokeWidth="2" />)}<path d={`M68 110Q220 110 400 ${110 + d}`} stroke={v.mat ? '#e2e8f0' : '#94a3b8'} strokeWidth="12" fill="none" /><Wire d={`M395 ${116 + d}V${160 + d}`} /><Blk x={395} y={178 + d} w={82} h={36} lines={[`${v.m} g`]} c="#ff8a3d" />
    <rect x="96" y="96" width="40" height="9" rx="2" fill="#facc15" /><T x={116} y={84} s={12} c="#fde68a">Gauge (tension)</T>{v.n > 0 && <><rect x="96" y="115" width="40" height="9" rx="2" fill="#4ade80" /><T x={130} y={145} s={12} c="#86efac">Gauge (compression)</T></>}{v.n === 2 && <><rect x="142" y="97" width="40" height="9" rx="2" fill="#facc15" /><rect x="142" y="116" width="40" height="9" rx="2" fill="#4ade80" /></>}
    <Wire on={on} d="M136 100H180V40H500M116 124V250H590V168" /><Blk x={590} y={60} w={180} h={54} lines={['Wheatstone bridge', ['1 active gauge', '2 active gauges', '4 active gauges'][v.n]]} /><Wire on={on} d="M590 87V120" /><Blk x={590} y={146} w={180} h={50} lines={['Amplifier × 500', on ? `V_o = ${f(o.Vo, 1)} mV` : 'V_o']} c="#a78bfa" /><T x={250} y={274} s={12.5} c="#94a3b8">{`${SM[v.mat][0]} beam, 25 × 3 mm, L = 200 mm${v.dT ? `,  ΔT = ${v.dT} °C` : ''}`}</T>
  </Board> },
  model: '120 Ω gauges with GF = 2, 5 V excitation and an exact bridge circuit. The temperature effect is 12 µε per °C for every gauge.',
}

/* ═════════ 9 · temperature sensors ═════════ */
const TS = ['RTD (Pt100)', 'Thermocouple type K', 'Thermocouple type J', 'Thermistor (NTC 10 kΩ)'], TK = [0, 2.023, 4.096, 6.138, 8.138, 10.153, 12.209, 14.293, 16.397], TJ = [0, 2.585, 5.269, 8.01, 10.779, 13.555, 16.327, 19.09, 21.848]
const tab = (a: number[], t: number) => { const i = Math.min(6, Math.floor(t / 50)), u = t / 50 - i; return a[i] * ((u - 1) * (u - 2)) / 2 - a[i + 1] * u * (u - 2) + (a[i + 2] * u * (u - 1)) / 2 }
const tR = (s: number, t: number) => (s === 0 ? 100 * (1 + 3.9083e-3 * t - 5.775e-7 * t * t) : 10000 * Math.exp((3950 + 0.4 * (t - 25)) * (1 / (t + 273.15) - 1 / 298.15)))
const tE = (s: number, t: number, ref: number) => { const a = s === 1 ? TK : TJ; return tab(a, t) - tab(a, ref) }
const tRead = (v: Vals, t = Math.min(v.T, v.s === 3 ? 150 : 400)) => (v.s === 0 || v.s === 3 ? tR(v.s, t) : tE(v.s, t, v.ref))
const tTh = (v: Vals, t = Math.min(v.T, v.s === 3 ? 150 : 400)) => (v.s === 0 ? 100 * (1 + 0.00385 * t) : v.s === 3 ? 10000 * Math.exp(3950 * (1 / (t + 273.15) - 1 / 298.15)) : (v.s === 1 ? 0.041 : 0.0535) * (t - v.ref))
const TU = ['Ω', 'mV', 'mV', 'Ω'], TAU = [8, 2, 2, 5]
const temp: BenchDef = {
  topic: 'sensor', name: 'Temperature sensors',
  exp: {
    id: 'ms-temp', lab: 'measure', level: 'Beginner', minutes: 30, title: 'Characteristics of Temperature Sensors: RTD, Thermocouple and Thermistor', short: 'Temperature sensors',
    aim: 'To plot and compare the characteristics of a platinum RTD, type K and type J thermocouples, and an NTC thermistor.',
    theory: ['The resistance of a platinum RTD increases almost linearly with temperature. A Pt100 has 100 Ω at 0 °C and about 138.5 Ω at 100 °C.', 'A thermocouple gives an EMF that depends on the difference between the hot and cold junction temperatures (Seebeck effect). The cold junction must be kept at a known temperature or compensated.', 'The resistance of an NTC thermistor falls exponentially as the temperature rises. It is very sensitive but non-linear, and its range is small (here up to 150 °C).', 'The RTD is the most accurate, the thermocouple has the widest range and is quick and rugged, and the thermistor is the most sensitive.'],
    formulas: ['RTD:  R_T = R₀ (1 + αT),  α = 0.00385 /°C', 'Type K:  E ≈ 0.041 (T_h − T_c) mV', 'Type J:  E ≈ 0.0535 (T_h − T_c) mV', 'Thermistor:  R = R₂₅ exp[β(1/T − 1/298.15)],  T in K', 'β = 3950 K'],
    procedure: ['Select the RTD and place it in the bath at 50 °C. Wait for a steady reading and record it.', 'Increase the temperature in steps of 50 °C up to 400 °C and record each reading.', 'Repeat with the type K and type J thermocouples, cold junction at 0 °C.', 'Change the cold junction to 25 °C and note the change in EMF.', 'Repeat with the thermistor up to 150 °C. Plot and compare the characteristics.'],
    apparatus: [['Temperature bath / furnace', '0–400 °C', 'With controller', '1'], ['RTD', 'Pt100', 'Platinum', '1'], ['Thermocouples', 'Types K and J', 'Sheathed', '1 each'], ['Thermistor', '10 kΩ at 25 °C', 'NTC', '1'], ['Digital multimeter', '0.01 mV / 0.01 Ω', '5½ digit', '1']],
    precautions: ['Wait until the reading is steady at each temperature.', 'Keep the cold junction temperature constant.', 'Use a small measuring current to avoid self-heating.'],
    viva: [['What is the Seebeck effect?', 'An EMF is produced in a circuit of two different metals when their junctions are at different temperatures.'], ['Why is platinum used for RTDs?', 'It is stable, has a wide range and its resistance changes almost linearly with temperature.'], ['What is cold junction compensation?', 'Adding a voltage equal to the EMF of the cold junction temperature, so that the reading corresponds to a reference of 0 °C.'], ['Why is a three-wire connection used for an RTD?', 'To cancel the resistance of the lead wires.'], ['What do NTC and PTC mean?', 'Negative and positive temperature coefficient of resistance.']],
  },
  ctls: [choice('s', 'Sensor', TS), ctl('T', 'Bath temperature', '°C', 0, 400, 5), pick('ref', 'Cold junction', '°C', [0, 25, 40], v => v.s === 1 || v.s === 2)],
  init: { s: 0, T: 50, ref: 0 }, sweep: { k: 'T', label: 'Temperature', unit: '°C', span: 100 }, tol: 4,
  solve: v => { const y = tRead(v), t = Math.min(v.T, v.s === 3 ? 150 : 400), d = 0.5, r = v.s === 0 || v.s === 3, lo = Math.max(0, t - d), hi = Math.min(400, t + d); return { T: t, y, R: r ? y : NaN, E: r ? NaN : y, sens: ((tRead(v, hi) - tRead(v, lo)) / (hi - lo)) * (r ? 1 : 1000) } },
  theory: v => ({ m: 'y', label: v.s === 1 || v.s === 2 ? 'Thermocouple EMF' : 'Sensor resistance', value: tTh(v), unit: TU[v.s], formula: ['R_T = R₀(1 + αT)', 'E = 0.041 (T_h − T_c)', 'E = 0.0535 (T_h − T_c)', 'R = R₂₅ exp[β(1/T − 1/298.15)]'][v.s], floor: v.s === 1 || v.s === 2 ? 1 : 1e-9 }),
  meters: [{ k: 'T', label: 'Bath temperature', sym: 'T', unit: '°C', dp: 0, ico: 'T' }, { k: 'R', label: 'Resistance', sym: 'R', unit: 'Ω', dp: 2, ico: 'R' }, { k: 'E', label: 'Thermo-EMF', sym: 'E', unit: 'mV', dp: 3, ico: 'E' }, { k: 'sens', label: 'Sensitivity (Ω or µV per °C)', sym: 'S', unit: '/°C', dp: 3, ico: 'S' }],
  cols: [{ k: 's', label: 'Sensor', dp: 0, src: 'in', labels: ['Pt100', 'Type K', 'Type J', 'NTC'] }, { k: 'T', label: 'T', unit: '°C', dp: 0, src: 'out' }, { k: 'ref', label: 'Cold jn.', unit: '°C', dp: 0, src: 'in' }, { k: 'y', label: 'Reading', unit: 'Ω or mV', dp: 3, src: 'out' }, { k: 'th', label: 'Theory', unit: 'Ω or mV', dp: 3, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => 6 * TAU[v.s],
  graphs: (v, rows, on) => { const top = v.s === 3 ? 150 : 400, t = Math.min(v.T, top), ts = range(0, 6 * TAU[v.s], 60), my = rows.filter(r => r.in.s === v.s && (v.s === 0 || v.s === 3 || r.in.ref === v.ref)), u = TU[v.s], x = range(0, top, 50); return [
    { title: 'Response when the sensor is placed in the bath', x: 'Time (s)', y: 'Sensor temperature (°C)', series: [{ label: TS[v.s], color: C.cy, pts: on ? ts.map(s => [s, t + (25 - t) * Math.exp(-s / TAU[v.s])]) : [] }, { label: 'Bath', color: C.mu, dashed: true, pts: [[0, t], [6 * TAU[v.s], t]] }] },
    { title: `${TS[v.s]} characteristic`, x: 'Temperature (°C)', y: `Reading (${u})`, series: [{ label: 'Formula', color: C.mu, dashed: true, pts: x.map(a => [a, tTh(v, a)]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(my, r => r.out.T, r => r.out.y) }] },
    { title: 'Comparison (reading ÷ reading at 100 °C)', x: 'Temperature (°C)', y: 'Relative reading', series: TS.map((n, s) => ({ label: n, color: [C.cy, C.gr, C.ye, C.re][s], pts: range(s === 3 ? 60 : 0, s === 3 ? 150 : 400, 40).map(a => [a, tRead({ ...v, s, ref: 0 }, a) / tRead({ ...v, s, ref: 0 }, 100)] as [number, number]) })) },
  ] },
  summary: (v, o) => [['Sensor', TS[v.s]], ['Reading', `${f(o.y, 3)} ${TU[v.s]}`], ['Sensitivity', `${f(o.sens, 3)} ${v.s === 1 || v.s === 2 ? 'µV' : 'Ω'}/°C`], ['Time constant', `${TAU[v.s]} s`], ['Range here', v.s === 3 ? '0–150 °C' : '0–400 °C']],
  answers: (v, o) => { const t = o.T, y = tTh(v); return [ans('y', v.s === 1 || v.s === 2 ? 'EMF from the formula' : 'Resistance from the formula', TU[v.s], y, [[`R = 100 (1 + 0.00385 × ${t}) = ${f(y)} Ω`, `E = 0.041 × (${t} − ${v.ref}) = ${f(y, 3)} mV`, `E = 0.0535 × (${t} − ${v.ref}) = ${f(y, 3)} mV`, `R = 10000 exp[3950 (1/${f(t + 273.15)} − 1/298.15)] = ${f(y, 1)} Ω`][v.s]]), ans('pt', 'Temperature of a Pt100 that reads 138.5 Ω', '°C', 100, ['T = (138.5/100 − 1) / 0.00385 = 100 °C']), ans('tc', 'EMF of a type K thermocouple at 200 °C with its cold junction at 25 °C', 'mV', 0.041 * 175, ['E ≈ 0.041 × (200 − 25) = 7.18 mV'])] },
  checks: rows => [{ label: 'Test at least three sensors', ok: new Set(rows.map(r => r.in.s)).size >= 3 }],
  verdict: 'The sensors follow their characteristic equations.',
  warn: v => (v.s === 3 && v.T > 150 ? ['The thermistor is limited to 150 °C, so the bath is held at 150 °C.'] : []),
  diagram: (v, o, on) => { const tc = v.s === 1 || v.s === 2; return <Board label="Temperature sensor in a bath">
    <rect x="70" y="110" width="190" height="140" rx="10" fill="#0b1324" stroke="#64748b" strokeWidth="3" /><rect x="74" y="146" width="182" height="100" rx="7" fill={on ? '#7c2d12' : '#1e3a8a'} opacity=".75" /><path d="M95 236q12 -12 24 0t24 0t24 0t24 0t24 0" stroke="#fb923c" strokeWidth="4" fill="none" /><T x={165} y={274} s={12.5} c="#94a3b8">{`Bath: ${f(o.T, 0)} °C`}</T>
    <rect x="156" y="62" width="16" height="140" rx="7" fill="#cbd5e1" /><circle cx="164" cy="198" r="9" fill="#facc15" /><T x={164} y={46} c="#fdba74">{TS[v.s]}</T>
    {tc ? <><Wire on={on} d="M172 80H320V120" c="#f87171" /><Wire on={on} d="M172 96H360V120" c="#38bdf8" /><Blk x={340} y={148} w={110} h={54} lines={['Cold junction', `${v.ref} °C`]} c="#38bdf8" /><Wire d="M395 148H470" /></> : <><Wire on={on} d="M172 80H470V120M172 96H300V190H470V176" /><T x={360} y={70} s={12} c="#94a3b8">1 mA measuring current</T></>}
    <Blk x={560} y={148} w={180} h={74} lines={['Digital multimeter', on ? `${f(o.y, tc ? 3 : 2)} ${TU[v.s]}` : '—']} c="#4ade80" fill="#052e1a" />
  </Board> },
  model: 'Pt100 and thermocouple values from the standard tables (IEC 60751 and IEC 60584); self-heating is ignored.',
}

/* ═════════ 10 · data acquisition ═════════ */
const daq = (v: Vals) => { const N = v.fs, q = 10 / 2 ** v.n, A = (v.A / 1000) * v.G, x = Array.from({ length: N }, (_, i) => A * Math.sin((2 * PI * v.f * i) / N + 0.5)), clip = (a: number) => Math.max(-5, Math.min(5 - q, a)), y = x.map(a => clip(Math.round(a / q) * q)); return { N, q, A, x, y } }
const alias = (fi: number, fs: number) => { const r = fi % fs; return r > fs / 2 ? fs - r : r }
const dacq: BenchDef = {
  topic: 'instr', name: 'Data acquisition',
  exp: {
    id: 'ms-daq', lab: 'measure', level: 'Intermediate', minutes: 30, title: 'Signal Conditioning and Data Acquisition: Sampling, Aliasing and Resolution', short: 'Data acquisition',
    aim: 'To acquire a sensor signal through an instrumentation amplifier and an ADC, and to study the effects of gain, resolution and sampling rate.',
    theory: ['A sensor signal of a few millivolts must be amplified to use the full input range of the ADC. This is done by an instrumentation amplifier, which has high input resistance and high common-mode rejection.', 'An n-bit ADC divides its input range into 2ⁿ steps. The smallest step (1 LSB) is the resolution. Rounding to the nearest step causes quantisation noise of LSB/√12 rms.', 'Sampling theorem: the sampling rate must be more than twice the highest frequency in the signal. If it is lower, the signal appears at a false lower frequency. This is called aliasing.', 'An anti-aliasing low-pass filter is placed before the ADC to remove frequencies above half the sampling rate.'],
    formulas: ['LSB = V_range / 2ⁿ', 'Quantisation noise = LSB / √12', 'f_s > 2 f_max', 'Apparent frequency = |f − k f_s|', 'Amplifier gain G = 1 + 2R / R_g'],
    procedure: ['Apply a 10 mV, 20 Hz signal. Set the gain to 100, 8 bits and a sampling rate of 500 samples/s.', 'Run and record the detected frequency.', 'Increase the signal frequency in steps past half the sampling rate and record the detected frequency each time.', 'Change the ADC to 4, 10 and 12 bits and note the quantisation noise.', 'Increase the gain until the signal uses most of the ±5 V range, without clipping.'],
    apparatus: [['Signal source (sensor simulator)', '1–50 mV, 1–600 Hz', 'Sine', '1'], ['Instrumentation amplifier', 'Gain 1–1000', 'Three op-amp', '1'], ['DAQ card', '±5 V, 4–12 bits, up to 1000 S/s', 'USB', '1'], ['Personal computer', '—', 'With DAQ software', '1']],
    precautions: ['Do not exceed the input range of the ADC.', 'Use shielded twisted leads for millivolt signals.', 'Ground the shield at one end only.'],
    viva: [['State the sampling theorem.', 'A signal can be recovered from its samples if the sampling rate is more than twice its highest frequency.'], ['What is aliasing?', 'The appearance of a high frequency signal as a false low frequency when the sampling rate is too low.'], ['What is the resolution of a 10-bit ADC with a 10 V range?', '10 V / 1024 = 9.77 mV.'], ['Why is an instrumentation amplifier used?', 'It amplifies small differential signals and rejects noise common to both inputs.'], ['What is the purpose of the sample and hold circuit?', 'To keep the input constant while the ADC converts it.']],
  },
  ctls: [ctl('f', 'Signal frequency', 'Hz', 1, 600, 1), ctl('A', 'Sensor signal (peak)', 'mV', 1, 50, 1), pick('G', 'Amplifier gain', '', [1, 10, 50, 100, 200, 500, 1000]), pick('fs', 'Sampling rate', 'S/s', [100, 200, 500, 1000]), pick('n', 'ADC resolution', 'bit', [4, 6, 8, 10, 12])],
  init: { f: 20, A: 10, G: 100, fs: 500, n: 8 }, sweep: { k: 'f', label: 'Signal frequency', unit: 'Hz', span: 200 }, tol: 2,
  solve: v => { const d = daq(v), half = d.N / 2; let best = 0, k = 0; for (let b = 0; b <= half; b++) { let s = 0, c = 0; for (let i = 0; i < d.N; i++) { const a = (2 * PI * ((b * i) % d.N)) / d.N; c += d.y[i] * Math.cos(a); s += d.y[i] * Math.sin(a) } const m = Math.hypot(s, c) * (b === 0 || b === half ? 0.5 : 1); if (m > best * 1.000001) { best = m; k = b } } const e = Math.sqrt(d.x.reduce((s, a, i) => s + (a - d.y[i]) ** 2, 0) / d.N); return { fd: best < 1e-9 ? NaN : k, lsb: d.q * 1000, qn: e * 1000, Vp: d.A, use: Math.min(100, d.A * 20), clip: d.A > 5 ? 1 : 0 } },
  theory: v => ({ m: 'fd', label: 'Expected frequency', value: alias(v.f, v.fs), unit: 'Hz', formula: '|f − k f_s|  (equal to f when f_s > 2f)', floor: 1 }),
  meters: [{ k: 'fd', label: 'Detected frequency', sym: 'f_d', unit: 'Hz', dp: 0, ico: 'f' }, { k: 'Vp', label: 'Amplified signal (peak)', sym: 'V_p', unit: 'V', dp: 3, ico: 'V' }, { k: 'lsb', label: 'ADC step (1 LSB)', sym: 'LSB', unit: 'mV', dp: 2, ico: 'Δ' }, { k: 'qn', label: 'Conversion error (rms)', sym: 'e_q', unit: 'mV', dp: 2, ico: 'e' }, { k: 'use', label: 'ADC range used', sym: '', unit: '%', dp: 0, ico: '%' }],
  cols: [{ k: 'f', label: 'f', unit: 'Hz', dp: 0, src: 'in' }, { k: 'fs', label: 'f_s', unit: 'S/s', dp: 0, src: 'in' }, { k: 'n', label: 'Bits', dp: 0, src: 'in' }, { k: 'G', label: 'Gain', dp: 0, src: 'in' }, { k: 'qn', label: 'e_q', unit: 'mV', dp: 2, src: 'out' }, { k: 'fd', label: 'f detected', unit: 'Hz', dp: 0, src: 'out' }, { k: 'th', label: 'f expected', unit: 'Hz', dp: 0, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => 3000 / Math.min(v.f, v.fs / 3),
  graphs: (v, rows, on) => { const d = daq(v), T = 3 / Math.min(v.f, v.fs / 3), n = Math.min(d.N - 1, Math.floor(T * v.fs)), st: [number, number][] = []; for (let i = 0; i <= n; i++) { const t = (1000 * i) / v.fs; if (i) st.push([t, d.y[i - 1]]); st.push([t, d.y[i]]) } return [
    { title: 'Signal and ADC output', x: 'Time (ms)', y: 'Voltage (V)', series: [{ label: 'Amplified signal', color: C.mu, pts: on ? range(0, T, 400).map(t => [t * 1000, d.A * Math.sin(2 * PI * v.f * t + 0.5)]) : [] }, { label: 'ADC output', color: C.cy, pts: on ? st : [] }] },
    { title: 'Detected frequency vs signal frequency', x: 'Signal frequency (Hz)', y: 'Detected frequency (Hz)', series: [{ label: `f_s = ${v.fs} S/s`, color: C.mu, dashed: true, pts: range(0, 600, 600).map(x => [x, alias(x, v.fs)]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.fs === v.fs), r => r.in.f, r => r.out.fd) }] },
    { title: 'ADC step size vs number of bits', x: 'Bits', y: '1 LSB (mV)', series: [{ label: '10 V range', color: C.vi, pts: [4, 5, 6, 7, 8, 9, 10, 11, 12].map(b => [b, 10000 / 2 ** b]) }] },
  ] },
  summary: (v, o) => [['Sampling', v.fs > 2 * v.f ? 'Correct (f_s > 2f)' : 'Too slow: aliasing'], ['Detected frequency', `${f(o.fd, 0)} Hz`], ['ADC step', `${f(o.lsb)} mV`], ['ADC range used', `${f(o.use, 0)} %`], ['Clipping', o.clip ? 'Yes, reduce the gain' : 'No']],
  answers: v => { const q = 10000 / 2 ** v.n; return [ans('q', 'ADC step (1 LSB)', 'mV', q, [`LSB = 10 V / 2^${v.n} = ${f(q)} mV`]), ans('fm', 'Lowest sampling rate for this signal', 'S/s', 2 * v.f, [`2f = 2 × ${v.f} = ${2 * v.f} samples/s (the rate must be higher than this)`]), ans('n', 'Ideal quantisation noise', 'mV', q / Math.sqrt(12), [`LSB/√12 = ${f(q)} / 3.464 = ${f(q / Math.sqrt(12))} mV`])] },
  checks: rows => [{ label: 'Observe aliasing (signal above half the sampling rate)', ok: rows.some(r => r.in.f > r.in.fs / 2) }, { label: 'Use two ADC resolutions', ok: new Set(rows.map(r => r.in.n)).size >= 2 }],
  verdict: 'The detected frequency follows the sampling theorem.',
  warn: (v, o) => [...(v.fs <= 2 * v.f ? ['The sampling rate is not more than twice the signal frequency: the signal is aliased.'] : []), ...(o.clip ? ['The amplified signal is larger than the ±5 V range and is clipped. Reduce the gain.'] : []), ...(o.use < 10 ? ['The signal uses very little of the ADC range. Increase the gain.'] : [])],
  diagram: (v, o, on) => <Board label="Data acquisition chain">
    <Wire on={on} d="M100 130H170M280 130H320M420 130H450M550 130H590" /><Src ac x={75} y={130} label="Sensor" val={`${v.A} mV, ${v.f} Hz`} /><path d="M170 80V180L280 130Z" fill="#0f2440" stroke="#ff8a3d" strokeWidth="2" /><T x={208} y={135} s={13}>{`×${v.G}`}</T><T x={222} y={66} c="#fdba74" s={12.5}>Instrumentation amplifier</T>
    <Tip x={320} y={130} /><Tip x={450} y={130} /><Tip x={590} y={130} /><Blk x={370} y={130} w={100} lines={['Sample', '& hold']} /><Blk x={500} y={130} w={100} lines={['ADC', `${v.n} bit`]} c="#a78bfa" /><Blk x={645} y={130} w={110} h={76} lines={['Computer', on ? `${f(o.fd, 0)} Hz` : '—']} c="#4ade80" fill="#052e1a" />
    <Wire d="M370 158V210" /><Tip x={370} y={158} deg={-90} /><Blk x={370} y={228} w={120} h={38} lines={[`f_s = ${v.fs} S/s`]} c="#cbd5e1" /><T x={560} y={222} s={12.5} c={v.fs > 2 * v.f ? '#4ade80' : '#f87171'}>{v.fs > 2 * v.f ? 'Sampling is fast enough' : 'Aliasing'}</T>
  </Board>,
  model: 'ideal amplifier and a ±5 V ADC that rounds to the nearest step. No anti-aliasing filter, so that aliasing can be seen.',
}

export const MEASURE: BenchDef[] = [wheat, kelvin, maxwell, schering, energy, ctx, lvdt, strain, temp, dacq]
