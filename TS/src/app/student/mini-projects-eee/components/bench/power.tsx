/* Power Systems Lab: seven experiments (transmission lines, load flow, faults, protection, stability, LFC). */
import type { EeeExperiment } from '../experiments'
import { C, D2R, INF, PI, R2D, abs, add, ans, arg, choice, conj, coshC, ctl, cx, div, fmt as f, mul, pick, pol, pts, range, scl, simTF, sinhC, solveC, sqrtC, subC, type BenchDef, type Cx, type Vals } from './core'
import { Blk, Board, Cap, Dot, Ground, Ind, Meter, Motor, Res, Src, Sum, T, Tip, Wire } from './draw'

const S3 = Math.sqrt(3)
const SIM: EeeExperiment['apparatus'][0] = ['Power system simulator', '415 V, 5 kVA model', 'Digital metering', '1']
const MFM: EeeExperiment['apparatus'][0] = ['Multifunction meter', '0–500 V, 0–20 A', 'True RMS', '2']

/* ═════════ 1 · transmission line ═════════ */
const LN = { r: 0.08, x: 0.4, b: 2.8e-6 }
const MODELS = ['Short line', 'Nominal T', 'Nominal π', 'Long line (exact)']
const abcd = (m: number, l: number): { A: Cx; B: Cx; Cc: Cx } => {
  const Z = cx(LN.r * l, LN.x * l), Y = cx(0, LN.b * l), YZ = mul(Y, Z), h = add(cx(1), scl(YZ, 0.5)), q = add(cx(1), scl(YZ, 0.25))
  if (m === 0) return { A: cx(1), B: Z, Cc: cx(0) }
  if (m === 1) return { A: h, B: mul(Z, q), Cc: Y }
  if (m === 2) return { A: h, B: Z, Cc: mul(Y, q) }
  const g = sqrtC(YZ), Zc = sqrtC(div(Z, Y)); return { A: coshC(g), B: mul(Zc, sinhC(g)), Cc: div(sinhC(g), Zc) }
}
const line = (v: Vals, m: number, l = v.l, P = v.P) => {
  const Vr = cx((v.Vr * 1e3) / S3), I = (P * 1e6) / (S3 * v.Vr * 1e3 * v.pf), Ir = pol(I, (v.lag ? 1 : -1) * Math.acos(v.pf)), k = abcd(m, l)
  const Vs = add(mul(k.A, Vr), mul(k.B, Ir)), Is = add(mul(k.Cc, Vr), mul(k.A, Ir)), Ps = (3 * mul(Vs, conj(Is))[0]) / 1e6
  return { Vs: (abs(Vs) * S3) / 1e3, Is: abs(Is), Ir: I, Ps, eta: (100 * P) / Ps, reg: (100 * (abs(Vs) / abs(k.A) - abs(Vr))) / abs(Vr), del: arg(Vs) * R2D, A: abs(k.A), Aa: arg(k.A) * R2D, B: abs(k.B), Ba: arg(k.B) * R2D }
}
const abcdExp: BenchDef = {
  topic: 'line', name: 'ABCD parameters',
  exp: {
    id: 'ps-abcd', lab: 'power', level: 'Intermediate', minutes: 40, title: 'ABCD Parameters, Regulation and Efficiency of a Transmission Line', short: 'ABCD parameters',
    aim: 'To find the ABCD parameters of a three-phase transmission line, to calculate its voltage regulation and efficiency, and to compare the short, nominal-T, nominal-π and long-line models.',
    theory: [
      'A transmission line is a two-port network: V_s = A V_r + B I_r and I_s = C V_r + D I_r. For a symmetrical line A = D and AD − BC = 1.',
      'For a short line (below about 80 km) the shunt capacitance is ignored: A = D = 1, B = Z, C = 0.',
      'For a medium line (80–250 km) the capacitance is lumped at the middle (nominal T) or half at each end (nominal π). In both, A = D = 1 + YZ/2.',
      'For a long line the parameters are distributed: A = cosh(γl), B = Z_c sinh(γl), C = sinh(γl)/Z_c, with γ = √(yz) and Z_c = √(z/y).',
    ],
    formulas: ['V_s = A V_r + B I_r', 'A = D = 1 + YZ/2  (T and π)', 'B = Z (π),  Z(1 + YZ/4) (T)', '% Regulation = (|V_s/A| − |V_r|) / |V_r| × 100', '% η = P_r / P_s × 100', 'I_r = P / (√3 V_r cos φ)'],
    procedure: ['Set V_r = 220 kV, length 100 km, load 100 MW at 0.8 lagging. Choose the short-line model for the theory.', 'Run, and record the sending-end voltage, current and power.', 'Increase the length up to 400 km in steps of 50 km and record each reading. Notice where the short-line model goes wrong.', 'Repeat with the nominal-π model.', 'Calculate the regulation and efficiency and compare.'],
    apparatus: [SIM, ['Transmission line model', 'π sections, 50 km each', 'R-L-C', '8'], MFM, ['Variable load bank', '0–5 kW, 0–5 kVAr', 'R-L-C', '1']],
    precautions: ['Discharge the line capacitors before touching the terminals.', 'Do not open a long line suddenly at full voltage: the receiving end voltage rises.', 'Keep the receiving-end voltage constant while changing the load.'],
    viva: [['Why are ABCD parameters useful?', 'They describe the line by its end quantities only, and lines in cascade are handled by multiplying their matrices.'], ['What are the units of A, B, C and D?', 'A and D have no unit, B is in ohms and C is in siemens.'], ['What condition does a passive reciprocal network satisfy?', 'AD − BC = 1.'], ['When is a line called long?', 'Above about 250 km, where the distributed nature of the parameters must be considered.'], ['Can the regulation be negative?', 'Yes, with a leading power factor load the receiving-end voltage can rise when loaded.']],
  },
  ctls: [ctl('l', 'Line length', 'km', 20, 500, 10), choice('m', 'Model for theory', MODELS), pick('Vr', 'Receiving voltage (V_r)', 'kV', [132, 220, 400]), ctl('P', 'Load (P)', 'MW', 10, 400, 5), pick('pf', 'Power factor', '', [0.7, 0.8, 0.85, 0.9, 0.95, 1]), choice('lag', 'Load type', ['Lagging', 'Leading'])],
  init: { l: 100, m: 0, Vr: 220, P: 100, pf: 0.8, lag: 0 }, sweep: { k: 'l', label: 'Line length', unit: 'km', span: 150 }, tol: 2,
  solve: v => line(v, 3),
  theory: v => ({ m: 'Vs', label: 'V_s from the chosen model', value: line(v, v.m).Vs, unit: 'kV', formula: `V_s = A V_r + B I_r (${MODELS[v.m].toLowerCase()})` }),
  meters: [{ k: 'Vs', label: 'Sending-end voltage', sym: 'V_s', unit: 'kV', dp: 2, ico: 'V' }, { k: 'Is', label: 'Sending-end current', sym: 'I_s', unit: 'A', dp: 1, ico: 'A' }, { k: 'Ir', label: 'Receiving-end current', sym: 'I_r', unit: 'A', dp: 1, ico: 'A' }, { k: 'Ps', label: 'Sending-end power', sym: 'P_s', unit: 'MW', dp: 2, ico: 'W' }, { k: 'reg', label: 'Voltage regulation', sym: 'VR', unit: '%', dp: 2, ico: '%' }, { k: 'eta', label: 'Efficiency', sym: 'η', unit: '%', dp: 2, ico: 'η' }, { k: 'del', label: 'Load angle', sym: 'δ', unit: '°', dp: 2, ico: 'δ' }],
  cols: [{ k: 'l', label: 'Length', unit: 'km', dp: 0, src: 'in' }, { k: 'P', label: 'P', unit: 'MW', dp: 0, src: 'in' }, { k: 'm', label: 'Model', dp: 0, src: 'in', labels: MODELS }, { k: 'reg', label: 'Regulation', unit: '%', dp: 2, src: 'out' }, { k: 'eta', label: 'η', unit: '%', dp: 2, src: 'out' }, { k: 'Vs', label: 'V_s measured', unit: 'kV', dp: 2, src: 'out' }, { k: 'th', label: 'V_s theory', unit: 'kV', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => [
    { title: 'Sending-end voltage vs length', x: 'Length (km)', y: 'V_s (kV)', series: [...[0, 2, 3].map((m, i) => ({ label: MODELS[m], color: [C.re, C.gr, C.mu][i], dashed: m === 3, pts: range(20, 500, 48).map(l => [l, line(v, m, l).Vs] as [number, number]) })), { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => r.in.l, r => r.out.Vs) }] },
    { title: 'Regulation and efficiency vs load', x: 'Load P (MW)', y: '%', series: [{ label: 'Efficiency', color: C.gr, pts: range(20, 400, 38).map(P => [P, line(v, 3, v.l, P).eta]) }, { label: 'Regulation', color: C.cy, pts: range(20, 400, 38).map(P => [P, line(v, 3, v.l, P).reg]) }] },
  ],
  summary: v => { const k = line(v, v.m); return [['Model', MODELS[v.m]], ['A = D', `${f(k.A, 4)} ∠ ${f(k.Aa, 2)}°`], ['B', `${f(k.B, 1)} ∠ ${f(k.Ba, 1)}° Ω`], ['Regulation', `${f(k.reg)} %`], ['Efficiency', `${f(k.eta)} %`]] },
  answers: v => { const k = line(v, v.m); return [ans('ir', 'Receiving-end current I_r', 'A', k.Ir, [`I_r = ${v.P}×10⁶ / (√3 × ${v.Vr}×10³ × ${v.pf}) = ${f(k.Ir, 1)} A`]), ans('b', '|B| of the chosen model', 'Ω', k.B, [`Z = (0.08 + j0.4) × ${v.l} Ω`, `|B| = ${f(k.B)} Ω`]), ans('reg', 'Voltage regulation (chosen model)', '%', k.reg, [`|V_s| = ${f(k.Vs)} kV (line)`, `|V_s| / |A| = ${f(k.Vs / k.A)} kV`, `Regulation = (${f(k.Vs / k.A)} − ${v.Vr}) / ${v.Vr} × 100 = ${f(k.reg)} %`], 0.05)] },
  checks: rows => [{ label: 'Use at least two line models', ok: new Set(rows.map(r => r.in.m)).size >= 2 }],
  verdict: 'The chosen line model predicts the sending-end voltage.',
  warn: (_v, o) => (o.reg > 30 ? ['The regulation is very high. A line like this would need a higher voltage or reactive compensation.'] : []),
  diagram: (v, o, on) => <Board label="Transmission line model">
    <Wire on={on} d="M90 130V80H620V130M620 190V230H90V170" /><Src ac x={90} y={150} /><T x={40} y={118} c="#fdba74">V_s</T><T x={52} y={196} s={12} c="#fde68a">{on ? `${f(o.Vs, 1)} kV` : ''}</T>
    <Meter x={160} y={80} t="A" val={on ? `${f(o.Is, 0)} A` : undefined} below={false} /><Res x={290} y={80} label="R" val={`${f(LN.r * v.l, 1)} Ω`} /><Ind x={380} y={80} label="X" val={`${f(LN.x * v.l, 0)} Ω`} />
    <Wire d="M220 80V230M460 80V230" />{v.m !== 0 && <><Cap x={220} y={160} v label="Y/2" /><Cap x={460} y={160} v label="Y/2" /></>}{v.m === 0 && <><rect x="215" y="86" width="10" height="138" fill="#0f1c36" /><rect x="455" y="86" width="10" height="138" fill="#0f1c36" /></>}
    <Meter x={540} y={80} t="A" val={on ? `${f(o.Ir, 0)} A` : undefined} below={false} /><Blk x={620} y={160} w={110} h={66} lines={['Load', `${v.P} MW`, `pf ${v.pf} ${v.lag ? 'lead' : 'lag'}`]} c="#ff8a3d" /><T x={340} y={262} s={12.5} c="#94a3b8">{`${v.l} km,  V_r = ${v.Vr} kV,  theory: ${MODELS[v.m]}`}</T>
  </Board>,
  model: 'balanced line with r = 0.08 Ω, x = 0.4 Ω and b = 2.8 µS per km per phase. Readings come from the exact long-line equations.',
}

/* ═════════ 2 · Ferranti effect ═════════ */
const FR = { r: 0.03, x: 0.32, b: 3.6e-6 }
const fer = (v: Vals, l = v.l, k = v.k / 100) => {
  const kf = v.f / 50, Z = cx(FR.r * l, FR.x * kf * l), Y = cx(0, FR.b * kf * l), g = sqrtC(mul(Y, Z)), Zc = sqrtC(div(Z, Y)), A = coshC(g), B = mul(Zc, sinhC(g)), Cc = div(sinhC(g), Zc)
  const Yr = cx(0, -k * FR.b * kf * l), d = add(A, mul(B, Yr)), Vs = (v.Vs * 1e3) / S3, Vr = div(cx(Vs), d), Is = add(mul(Cc, Vr), mul(A, mul(Yr, Vr)))
  return { Vr: (abs(Vr) * S3) / 1e3, Ic: abs(Is), Qc: (S3 * v.Vs * 1e3 * abs(Is)) / 1e6 }
}
const ferTh = (v: Vals, l = v.l) => { const q = FR.x * FR.b * (v.f / 50) ** 2 * l * l, k = v.k / 100; return v.Vs / (1 - q / 2 + k * q) }
const ferr: BenchDef = {
  topic: 'line', name: 'Ferranti effect',
  exp: {
    id: 'ps-ferranti', lab: 'power', level: 'Beginner', minutes: 25, title: 'Ferranti Effect and Shunt Reactor Compensation', short: 'Ferranti effect',
    aim: 'To observe the rise of receiving-end voltage on an unloaded long line (Ferranti effect) and to reduce it with a shunt reactor.',
    theory: [
      'On a lightly loaded or open long line the charging current flows through the line inductance. Since this current leads the voltage by 90°, the inductive drop adds to the voltage and the receiving-end voltage becomes higher than the sending-end voltage.',
      'The rise is proportional to the square of the line length and the square of the frequency. It is small below about 200 km.',
      'A shunt reactor at the receiving end absorbs the charging reactive power and brings the voltage back towards normal. It is switched off when the line is heavily loaded.',
    ],
    formulas: ['V_r = V_s / cosh(γl)', 'V_r ≈ V_s / (1 − ω²LCl²/2)', 'Rise ≈ V_s ω²LCl² / 2', 'ωL = 0.32 Ω/km,  ωC = 3.6 µS/km (50 Hz)'],
    procedure: ['Set V_s = 400 kV, 50 Hz, length 100 km and no reactor.', 'Run and record the receiving-end voltage and charging current.', 'Increase the length to 600 km in steps of 100 km and record each reading.', 'At 500 km, switch in the shunt reactor in steps and find the compensation that brings V_r back to V_s.', 'Plot V_r/V_s against length.'],
    apparatus: [SIM, ['Transmission line model', 'π sections, 50 km each', 'L-C', '12'], ['Shunt reactor', '0–100 % compensation', 'Tapped', '1'], MFM],
    precautions: ['Energise a long line at reduced voltage first.', 'Check the insulation rating of the meters at the receiving end.', 'Discharge the line before changing connections.'],
    viva: [['What is the Ferranti effect?', 'The rise of receiving-end voltage above the sending-end voltage on a lightly loaded or open long line.'], ['What causes it?', 'The leading charging current flowing through the series inductance of the line.'], ['How is it reduced?', 'By shunt reactors, static VAR compensators or by loading the line.'], ['Does it occur in DC lines?', 'No. In steady state there is no charging current and no inductive drop.'], ['Why is it more serious in cables?', 'Cables have a much larger capacitance per km, so the charging current is high even at short lengths.']],
  },
  ctls: [ctl('l', 'Line length', 'km', 50, 600, 10), pick('Vs', 'Sending voltage (V_s)', 'kV', [220, 400, 765]), pick('f', 'Frequency', 'Hz', [50, 60]), ctl('k', 'Shunt reactor compensation', '%', 0, 100, 5)],
  init: { l: 300, Vs: 400, f: 50, k: 0 }, sweep: { k: 'l', label: 'Line length', unit: 'km', span: 300 }, tol: 2,
  solve: v => { const a = fer(v); return { ...a, ratio: a.Vr / v.Vs, rise: (100 * (a.Vr - v.Vs)) / v.Vs } },
  theory: v => ({ m: 'Vr', label: 'Receiving-end voltage V_r', value: ferTh(v), unit: 'kV', formula: 'V_r ≈ V_s / (1 − ω²LCl²/2 + k ω²LCl²)' }),
  meters: [{ k: 'Vr', label: 'Receiving-end voltage', sym: 'V_r', unit: 'kV', dp: 2, ico: 'V' }, { k: 'rise', label: 'Voltage rise', sym: 'ΔV', unit: '%', dp: 2, ico: '%' }, { k: 'Ic', label: 'Charging current', sym: 'I_c', unit: 'A', dp: 1, ico: 'A' }, { k: 'Qc', label: 'Charging reactive power', sym: 'Q_c', unit: 'MVAr', dp: 1, ico: 'Q' }],
  cols: [{ k: 'l', label: 'Length', unit: 'km', dp: 0, src: 'in' }, { k: 'k', label: 'Reactor', unit: '%', dp: 0, src: 'in' }, { k: 'Ic', label: 'I_c', unit: 'A', dp: 1, src: 'out' }, { k: 'rise', label: 'Rise', unit: '%', dp: 2, src: 'out' }, { k: 'Vr', label: 'V_r measured', unit: 'kV', dp: 2, src: 'out' }, { k: 'th', label: 'V_r theory', unit: 'kV', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => [
    { title: 'V_r / V_s vs line length', x: 'Length (km)', y: 'V_r / V_s', series: [{ label: 'No reactor', color: C.re, pts: range(0.1, 600, 50).map(l => [l, fer(v, l, 0).Vr / v.Vs]) }, { label: `${v.k} % compensation`, color: C.gr, pts: range(0.1, 600, 50).map(l => [l, fer(v, l).Vr / v.Vs]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => r.in.l, r => r.out.ratio) }] },
    { title: 'Effect of the shunt reactor at this length', x: 'Compensation (%)', y: 'V_r (kV)', series: [{ label: 'V_r', color: C.cy, pts: range(0, 100, 40).map(k => [k, fer(v, v.l, k / 100).Vr]) }, { label: 'V_s', color: C.mu, dashed: true, pts: [[0, v.Vs], [100, v.Vs]] }] },
  ],
  summary: (v, o) => [['V_r / V_s', f(o.ratio, 4)], ['Voltage rise', `${f(o.rise)} %`], ['Charging current', `${f(o.Ic, 1)} A`], ['Reactor', v.k ? `${v.k} %` : 'Not connected'], ['Line length', `${v.l} km`]],
  answers: v => { const q = FR.x * FR.b * (v.f / 50) ** 2 * v.l ** 2, t = v.Vs / (1 - q / 2); return [ans('vr', 'Open-line V_r without a reactor', 'kV', t, [`ω²LCl² = ${f(FR.x * (v.f / 50), 3)} × ${f(FR.b * (v.f / 50) * 1e6, 2)}×10⁻⁶ × ${v.l}² = ${f(q, 4)}`, `V_r = ${v.Vs} / (1 − ${f(q / 2, 4)}) = ${f(t, 1)} kV`], 0.01), ans('ic', 'Approximate charging current', 'A', (FR.b * (v.f / 50) * v.l * v.Vs * 1e3) / S3, [`I_c ≈ ωCl × V_s/√3 = ${f(FR.b * (v.f / 50) * v.l * 1e6, 1)}×10⁻⁶ × ${f((v.Vs * 1e3) / S3, 0)}`, `= ${f((FR.b * (v.f / 50) * v.l * v.Vs * 1e3) / S3, 1)} A`], 0.05)] },
  checks: rows => [{ label: 'Bring V_r within 2 % of V_s with the reactor (line of 400 km or more)', ok: rows.some(r => r.in.k > 0 && r.in.l >= 400 && Math.abs(r.out.rise) <= 2) }],
  verdict: 'The receiving-end voltage rises with the square of the length.',
  diagram: (v, o, on) => <Board label="Unloaded long line with shunt reactor">
    <Wire on={on} d="M90 130V80H560M560 230H90V170" /><Src ac x={90} y={150} /><T x={90} y={256} s={12} c="#fde68a">{`V_s = ${v.Vs} kV`}</T>
    {[190, 320, 450].map(x => <g key={x}><Ind x={x - 20} y={80} /><Wire d={`M${x + 30} 80V230`} on={on} /><Cap x={x + 30} y={155} v /></g>)}<T x={300} y={55} c="#94a3b8" s={12.5}>{`${v.l} km open line,  ${v.f} Hz`}</T>
    <Wire d="M560 80H600V135M600 175V230H560" /><Meter x={600} y={155} t="V" /><T x={600} y={60} c="#4ade80">{on ? `V_r = ${f(o.Vr, 1)} kV` : 'V_r'}</T>{v.k > 0 && <><Wire d="M540 80V230" on={on} /><Ind x={540} y={155} v label="" /><T x={548} y={256} s={12} c="#fdba74">{`Reactor ${v.k} %`}</T></>}
  </Board>,
  model: 'distributed line with r = 0.03 Ω, x = 0.32 Ω and b = 3.6 µS per km at 50 Hz, open at the receiving end. The theory column ignores resistance.',
}

/* ═════════ 3 · Gauss–Seidel load flow ═════════ */
const y12 = cx(10, -20), y13 = cx(10, -30), y23 = cx(16, -32)
const Yb: Cx[][] = [[add(y12, y13), scl(y12, -1), scl(y13, -1)], [scl(y12, -1), add(y12, y23), scl(y23, -1)], [scl(y13, -1), scl(y23, -1), add(y13, y23)]]
const gs = (v: Vals, it: number, acc: number) => {
  const S = [cx(0), cx(-v.P2 / 100, -v.Q2 / 100), cx(-v.P3 / 100, -v.Q3 / 100)], V: Cx[] = [cx(1.05), cx(1), cx(1)], h: { V2: number; V3: number; mis: number }[] = []
  const inj = (i: number) => mul(V[i], conj(Yb[i].reduce<Cx>((s, y, k) => add(s, mul(y, V[k])), cx(0)))), push = () => h.push({ V2: abs(V[1]), V3: abs(V[2]), mis: Math.max(...[1, 2].flatMap(i => { const d = subC(S[i], inj(i)); return [Math.abs(d[0]), Math.abs(d[1])] })) })
  push()
  for (let n = 0; n < it; n++) {
    for (const i of [1, 2]) { let s = div(conj(S[i]), conj(V[i])); for (let k = 0; k < 3; k++) if (k !== i) s = subC(s, mul(Yb[i][k], V[k])); const nw = div(s, Yb[i][i]); V[i] = add(V[i], scl(subC(nw, V[i]), acc)) }
    push(); if (!Number.isFinite(h[h.length - 1].mis) || h[h.length - 1].mis > 1e4) break
  }
  return { V, h, S1: inj(0) }
}
const conv = (v: Vals) => { const r = gs(v, 600, 1); return r.h[r.h.length - 1].mis < 1e-6 ? r : null }
const flow: BenchDef = {
  topic: 'flow', name: 'Gauss–Seidel load flow',
  exp: {
    id: 'ps-gs', lab: 'power', level: 'Advanced', minutes: 45, title: 'Load Flow Analysis by the Gauss–Seidel Method', short: 'Gauss–Seidel load flow',
    aim: 'To find the bus voltages, slack-bus power and line losses of a three-bus system by the Gauss–Seidel method, and to study the effect of the acceleration factor on convergence.',
    theory: [
      'A load flow study finds the steady-state voltage magnitude and angle at every bus for given loads and generation.',
      'Buses are of three types. At the slack bus |V| and δ are known, at a PQ (load) bus P and Q are known, and at a PV (generator) bus P and |V| are known.',
      'The power equations are non-linear, so they are solved by repeated substitution. Each new voltage is used at once in the same iteration. The process stops when the change between iterations is very small.',
      'Multiplying each change by an acceleration factor of about 1.2 to 1.6 often reduces the number of iterations, but too large a value causes divergence.',
    ],
    formulas: ['V_i = (1/Y_ii) [ (P_i − jQ_i)/V_i* − Σ Y_ik V_k ]', 'V_i(new) = V_i(old) + α ΔV_i', 'Y_ii = sum of admittances at bus i', 'Y_ik = −(admittance between i and k)', 'P_loss = ΣP_gen − ΣP_load'],
    procedure: ['Keep the given loads: bus 2 = 256.6 + j110.2 MVA and bus 3 = 138.6 + j45.2 MVA (base 100 MVA).', 'Set the number of iterations to 1, run and record V₂ and V₃.', 'Increase the iterations one by one and record until the voltages stop changing.', 'Change the acceleration factor to 1.2, 1.4 and so on, and compare how quickly the mismatch falls.', 'Note the slack-bus power and the line losses.'],
    apparatus: [['Personal computer', '—', 'With load flow software', '1'], ['One-line diagram and line data', '3-bus system', '100 MVA base', '1']],
    precautions: ['Enter loads as negative injected power.', 'Keep all quantities in per unit on the same base.', 'Check the power mismatch, not only the voltage change, before accepting the result.'],
    viva: [['Why is a slack bus needed?', 'The line losses are not known in advance, so one bus must supply the difference between generation and load plus losses.'], ['What is a flat start?', 'Starting the iterations with all unknown voltages at 1∠0° per unit.'], ['Compare Gauss–Seidel with Newton–Raphson.', 'Gauss–Seidel is simple and needs little memory but takes many iterations. Newton–Raphson converges in 3 to 5 iterations for any system size.'], ['What is Y-bus?', 'The bus admittance matrix. It relates the bus currents to the bus voltages: I = YV. It is sparse and symmetrical.'], ['What is the purpose of the acceleration factor?', 'To reduce the number of iterations needed for convergence.']],
  },
  ctls: [ctl('it', 'Number of iterations', '', 1, 30, 1), ctl('acc', 'Acceleration factor (α)', '', 1, 2, 0.05), ctl('P2', 'Bus 2 load P₂', 'MW', 0, 600, 0.1), ctl('Q2', 'Bus 2 load Q₂', 'MVAr', 0, 300, 0.1), ctl('P3', 'Bus 3 load P₃', 'MW', 0, 600, 0.1), ctl('Q3', 'Bus 3 load Q₃', 'MVAr', 0, 300, 0.1)],
  init: { it: 1, acc: 1, P2: 256.6, Q2: 110.2, P3: 138.6, Q3: 45.2 }, sweep: { k: 'it', label: 'Number of iterations', unit: '', span: 5 }, tol: 0.1,
  solve: v => { const r = gs(v, v.it, v.acc), L = r.h[r.h.length - 1]; return { V2: L.V2, d2: arg(r.V[1]) * R2D, V3: L.V3, d3: arg(r.V[2]) * R2D, mis: L.mis * 100, P1: r.S1[0] * 100, Q1: r.S1[1] * 100, loss: r.S1[0] * 100 - v.P2 - v.P3 } },
  theory: v => { const r = conv(v); return { m: 'V2', label: 'Final |V₂|', value: r ? abs(r.V[1]) : NaN, unit: 'pu', formula: 'fully converged solution (mismatch below 10⁻⁶ pu)' } },
  meters: [{ k: 'V2', label: 'Bus 2 voltage', sym: '|V₂|', unit: 'pu', dp: 5, ico: 'V' }, { k: 'd2', label: 'Bus 2 angle', sym: 'δ₂', unit: '°', dp: 3, ico: 'δ' }, { k: 'V3', label: 'Bus 3 voltage', sym: '|V₃|', unit: 'pu', dp: 5, ico: 'V' }, { k: 'd3', label: 'Bus 3 angle', sym: 'δ₃', unit: '°', dp: 3, ico: 'δ' }, { k: 'mis', label: 'Largest mismatch', sym: 'ΔS', unit: 'MVA', dp: 4, ico: 'Δ' }, { k: 'P1', label: 'Slack power', sym: 'P₁', unit: 'MW', dp: 2, ico: 'P' }, { k: 'Q1', label: 'Slack reactive power', sym: 'Q₁', unit: 'MVAr', dp: 2, ico: 'Q' }],
  cols: [{ k: 'it', label: 'Iterations', dp: 0, src: 'in' }, { k: 'acc', label: 'α', dp: 2, src: 'in' }, { k: 'V3', label: '|V₃|', unit: 'pu', dp: 5, src: 'out' }, { k: 'mis', label: 'Mismatch', unit: 'MVA', dp: 4, src: 'out' }, { k: 'V2', label: '|V₂| now', unit: 'pu', dp: 5, src: 'out' }, { k: 'th', label: '|V₂| final', unit: 'pu', dp: 5, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 3, src: 'out', derived: true }],
  graphs: (v, rows) => { const a = gs(v, Math.max(10, v.it), v.acc).h, b = gs(v, Math.max(10, v.it), 1).h, lg = (h: typeof a) => h.map((p, i) => [i, Math.log10(Math.max(1e-10, p.mis * 100))] as [number, number]).filter(p => Number.isFinite(p[1])); return [
    { title: 'Convergence of the bus voltages', x: 'Iteration', y: '|V| (pu)', series: [{ label: '|V₂|', color: C.cy, pts: a.map((p, i) => [i, p.V2] as [number, number]).filter(p => p[1] < 3) }, { label: '|V₃|', color: C.gr, pts: a.map((p, i) => [i, p.V3] as [number, number]).filter(p => p[1] < 3) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => r.in.it, r => r.out.V2) }] },
    { title: 'Mismatch vs iteration (log scale)', x: 'Iteration', y: 'log₁₀ ΔS (MVA)', series: [{ label: `α = ${v.acc}`, color: C.or, pts: lg(a) }, ...(v.acc === 1 ? [] : [{ label: 'α = 1', color: C.mu, dashed: true, pts: lg(b) }])] },
  ] },
  summary: (v, o) => [['V₂', `${f(o.V2, 4)} ∠ ${f(o.d2)}°`], ['V₃', `${f(o.V3, 4)} ∠ ${f(o.d3)}°`], ['Slack power', `${f(o.P1, 1)} + j${f(o.Q1, 1)}`], ['Line losses', `${f(o.loss)} MW`], ['Converged?', o.mis < 0.01 ? 'Yes (below 0.01 MVA)' : 'Not yet']],
  answers: v => { const r = conv(v), first = gs(v, 1, 1); return [
    ans('y', '|Y₂₂| of the Y-bus', 'pu', abs(Yb[1][1]), ['Y₂₂ = y₁₂ + y₂₃ = (10 − j20) + (16 − j32) = 26 − j52', `|Y₂₂| = ${f(abs(Yb[1][1]))} pu`]),
    ans('v', '|V₂| after the first iteration (α = 1)', 'pu', first.h[1].V2, [`V₂ = (1/Y₂₂)[(P₂ − jQ₂)/V₂* + y₁₂V₁ + y₂₃V₃], with P₂ = −${f(v.P2 / 100, 3)}, Q₂ = −${f(v.Q2 / 100, 3)}`, `= ${f(first.h[1].V2, 4)} pu`], 0.005),
    ...(r ? [ans('loss', 'Total line loss (converged)', 'MW', r.S1[0] * 100 - v.P2 - v.P3, [`P₁ = ${f(r.S1[0] * 100)} MW`, `Loss = ${f(r.S1[0] * 100)} − ${v.P2} − ${v.P3} = ${f(r.S1[0] * 100 - v.P2 - v.P3)} MW`])] : []),
  ] },
  checks: rows => [{ label: 'Use at least two acceleration factors', ok: new Set(rows.map(r => r.in.acc)).size >= 2 }, { label: 'Reach a mismatch below 0.01 MVA', ok: rows.some(r => r.out.mis !== null && r.out.mis < 0.01) }],
  verdict: 'The Gauss–Seidel iterations converge to the load flow solution.',
  warn: (v, o) => [...(!conv(v) ? ['No solution was found for this load: the lines cannot deliver that much power.'] : []), ...(conv(v) && v.acc > 1.7 ? ['A large acceleration factor can slow down convergence or make it diverge.'] : []), ...(o.V2 < 0.9 && conv(v) ? ['Bus 2 voltage is below 0.9 pu.'] : [])],
  diagram: (v, o, on) => <Board label="Three-bus power system">
    <Wire on={on} d="M150 70H560" /><Wire on={on} d="M150 90L340 230" /><Wire on={on} d="M560 90L370 230" />
    <path d="M140 45V110M570 45V110M300 232H410" stroke="#fde047" strokeWidth="6" strokeLinecap="round" />
    <Src ac x={80} y={78} /><Wire d="M100 78H140" /><T x={80} y={126} s={12} c="#94a3b8">Slack</T><T x={80} y={144} s={12} c="#fde68a">{on ? `${f(o.P1, 1)} MW` : '1.05 ∠ 0°'}</T><T x={152} y={38}>Bus 1</T>
    <T x={570} y={34}>Bus 2</T><Wire d="M570 78H625" /><Tip x={630} y={78} /><T x={672} y={74} s={12} c="#fdba74">{`${v.P2} MW`}</T><T x={672} y={91} s={12} c="#fdba74">{`${v.Q2} MVAr`}</T><T x={590} y={130} s={12.5} c="#4ade80">{on ? `${f(o.V2, 4)} ∠ ${f(o.d2)}°` : ''}</T>
    <T x={270} y={237}>Bus 3</T><Wire d="M355 235V262" /><Tip x={355} y={270} deg={90} /><T x={425} y={262} a="start" s={12} c="#fdba74">{`${v.P3} MW + j${v.Q3} MVAr`}</T><T x={440} y={228} a="start" s={12.5} c="#4ade80">{on ? `${f(o.V3, 4)} ∠ ${f(o.d3)}°` : ''}</T>
    <T x={350} y={60} s={12} c="#94a3b8">y₁₂ = 10 − j20</T><T x={205} y={172} s={12} c="#94a3b8">10 − j30</T><T x={505} y={172} s={12} c="#94a3b8">16 − j32</T>
  </Board>,
  model: 'three-bus system on a 100 MVA base with line admittances y₁₂ = 10 − j20, y₁₃ = 10 − j30 and y₂₃ = 16 − j32 pu; line charging is ignored.',
}

/* ═════════ 4 · faults ═════════ */
const FT = ['Line-to-ground (LG)', 'Line-to-line (LL)', 'Double line-to-ground (LLG)', 'Three-phase (LLL)'], FS = ['LG', 'LL', 'LLG', 'LLL']
const aOp = pol(1, 120 * D2R), a2 = pol(1, -120 * D2R)
/* phase-domain solution: V = E − Z·I with the fault conditions on phases a, b, c */
const fault = (v: Vals, type = v.type, Rf = v.Rf) => {
  const Z0 = cx(0, v.X0 + 3 * v.Xn), Z1 = cx(0, v.X1), Z2 = cx(0, v.X2)
  const zs = scl(add(add(Z0, Z1), Z2), 1 / 3), zm = scl(add(add(Z0, mul(a2, Z1)), mul(aOp, Z2)), 1 / 3), zn = scl(add(add(Z0, mul(aOp, Z1)), mul(a2, Z2)), 1 / 3)
  const Z = [[zs, zn, zm], [zm, zs, zn], [zn, zm, zs]], E = [cx(1), a2, aOp], O = cx(0), I1 = cx(1), R = cx(Rf + 1e-9)
  const dif = (i: number, k: number) => ({ row: [0, 1, 2].map(c => subC(Z[i][c], Z[k][c])), rhs: subC(E[i], E[k]) })
  let A: Cx[][], b: Cx[]
  if (type === 0) { A = [[add(Z[0][0], R), Z[0][1], Z[0][2]], [O, I1, O], [O, O, I1]]; b = [E[0], O, O] }
  else if (type === 1) { const d = dif(1, 2); A = [[I1, O, O], [O, I1, I1], [d.row[0], add(d.row[1], R), d.row[2]]]; b = [O, O, d.rhs] }
  else if (type === 2) { const d = dif(1, 2); A = [[I1, O, O], d.row, [Z[1][0], add(Z[1][1], R), add(Z[1][2], R)]]; b = [O, d.rhs, E[1]] }
  else { const p = dif(0, 1), q = dif(0, 2); A = [[I1, I1, I1], [add(p.row[0], R), subC(p.row[1], R), p.row[2]], [add(q.row[0], R), q.row[1], subC(q.row[2], R)]]; b = [O, p.rhs, q.rhs] }
  const I = solveC(A, b), V = E.map((e, i) => subC(e, Z[i].reduce<Cx>((s, z, c) => add(s, mul(z, I[c])), O)))
  return { I, V, If: type === 1 ? abs(I[1]) : type === 2 ? abs(add(I[1], I[2])) : abs(I[0]) }
}
const faultTh = (v: Vals, type = v.type, Rf = v.Rf) => {
  const Z0 = v.X0 + 3 * v.Xn
  if (type === 0) return 3 / Math.hypot(v.X1 + v.X2 + Z0, 3 * Rf)
  if (type === 1) return S3 / Math.hypot(v.X1 + v.X2, Rf)
  if (type === 3) return 1 / Math.hypot(v.X1, Rf)
  const g = cx(3 * Rf, Z0), p = div(mul(cx(0, v.X2), g), add(cx(0, v.X2), g)), I1 = div(cx(1), add(cx(0, v.X1), p)); return 3 * abs(div(mul(I1, cx(0, v.X2)), add(cx(0, v.X2), g)))
}
const IB = (25e6 / (S3 * 13.2e3)) / 1e3
const faults: BenchDef = {
  topic: 'fault', name: 'Symmetrical & unsymmetrical faults',
  exp: {
    id: 'ps-fault', lab: 'power', level: 'Advanced', minutes: 45, title: 'Symmetrical and Unsymmetrical Fault Analysis', short: 'Fault analysis',
    aim: 'To measure the fault current for LG, LL, LLG and three-phase faults at the terminals of an unloaded alternator and to verify them with the sequence networks.',
    theory: [
      'Any unbalanced set of three phasors can be split into positive, negative and zero sequence components. Each sequence sees its own impedance Z₁, Z₂ and Z₀.',
      'In an LG fault the three sequence networks are in series. In an LL fault the positive and negative networks are in parallel opposition and there is no zero sequence current. In an LLG fault all three are in parallel.',
      'A three-phase fault is balanced, so only the positive sequence network is used.',
      'The LG fault is the most common (about 70–80 % of faults). It can be more severe than the three-phase fault at the terminals of a solidly grounded alternator, because X₀ is small. Grounding through a reactor X_n reduces it, as 3X_n adds to the zero sequence impedance.',
    ],
    formulas: ['LG:  I_f = 3E / (Z₁ + Z₂ + Z₀ + 3Z_f)', 'LL:  I_f = √3 E / (Z₁ + Z₂ + Z_f)', 'LLG:  I_a1 = E / [Z₁ + Z₂ ∥ (Z₀ + 3Z_f)],  I_f = 3I_a0', 'LLL:  I_f = E / (Z₁ + Z_f)', 'Z₀ = X₀ + 3X_n', 'I_base = MVA / (√3 kV)'],
    procedure: ['Set X₁ = 0.25, X₂ = 0.35, X₀ = 0.10 pu, X_n = 0 and no fault resistance.', 'Select the LG fault, run and record the fault current and the phase voltages.', 'Repeat for the LL, LLG and three-phase faults.', 'Add fault resistance and then neutral grounding reactance, and observe their effect.', 'Compare each fault current with the value from the sequence networks.'],
    apparatus: [SIM, ['Alternator model', '25 MVA, 13.2 kV base', 'Unloaded', '1'], ['Fault simulator switch', 'LG / LL / LLG / LLL', 'Timer controlled', '1'], ['Current recorder', '0–10 pu', '3 phase', '1']],
    precautions: ['Apply each fault only for a short time.', 'Apply faults at reduced voltage on the laboratory model.', 'Make sure that the protection is set before the test.'],
    viva: [['What are symmetrical components?', 'Three balanced sets (positive, negative and zero sequence) whose sum gives the original unbalanced phasors.'], ['Why is there no zero sequence current in an LL fault?', 'There is no path to ground, so I_a + I_b + I_c = 0.'], ['Which fault is the most frequent and which is usually the most severe?', 'LG is the most frequent. The three-phase fault is usually the most severe on lines.'], ['Why is the neutral grounded through a reactor?', 'To limit the ground fault current without affecting normal operation.'], ['What is the value of the operator a?', 'a = 1∠120°, so that 1 + a + a² = 0.']],
  },
  ctls: [choice('type', 'Fault type', FT), ctl('Rf', 'Fault resistance (Z_f)', 'pu', 0, 0.5, 0.01), ctl('X1', 'Positive sequence X₁', 'pu', 0.05, 1, 0.01), ctl('X2', 'Negative sequence X₂', 'pu', 0.05, 1, 0.01), ctl('X0', 'Zero sequence X₀', 'pu', 0.02, 1, 0.01), ctl('Xn', 'Neutral reactance X_n', 'pu', 0, 0.5, 0.01)],
  init: { type: 0, Rf: 0, X1: 0.25, X2: 0.35, X0: 0.1, Xn: 0 }, sweep: { k: 'Rf', label: 'Fault resistance', unit: 'pu', span: 0.1 }, tol: 1,
  solve: v => { const r = fault(v); return { If: r.If, kA: r.If * IB, Ia: abs(r.I[0]), Ib: abs(r.I[1]), Ic: abs(r.I[2]), Va: abs(r.V[0]), Vb: abs(r.V[1]), Vc: abs(r.V[2]) } },
  theory: v => ({ m: 'If', label: 'Fault current I_f', value: faultTh(v), unit: 'pu', formula: ['I_f = 3E/(Z₁+Z₂+Z₀+3Z_f)', 'I_f = √3E/(Z₁+Z₂+Z_f)', 'I_f = 3I_a0', 'I_f = E/(Z₁+Z_f)'][v.type] }),
  meters: [{ k: 'If', label: 'Fault current', sym: 'I_f', unit: 'pu', dp: 3, ico: 'I' }, { k: 'kA', label: 'Fault current', sym: 'I_f', unit: 'kA', dp: 3, ico: 'I' }, { k: 'Ia', label: 'Phase a current', sym: 'I_a', unit: 'pu', dp: 3, ico: 'a' }, { k: 'Ib', label: 'Phase b current', sym: 'I_b', unit: 'pu', dp: 3, ico: 'b' }, { k: 'Ic', label: 'Phase c current', sym: 'I_c', unit: 'pu', dp: 3, ico: 'c' }, { k: 'Va', label: 'Phase a voltage', sym: 'V_a', unit: 'pu', dp: 3, ico: 'V' }, { k: 'Vb', label: 'Phase b voltage', sym: 'V_b', unit: 'pu', dp: 3, ico: 'V' }, { k: 'Vc', label: 'Phase c voltage', sym: 'V_c', unit: 'pu', dp: 3, ico: 'V' }],
  cols: [{ k: 'type', label: 'Fault', dp: 0, src: 'in', labels: FS }, { k: 'Rf', label: 'Z_f', unit: 'pu', dp: 2, src: 'in' }, { k: 'Xn', label: 'X_n', unit: 'pu', dp: 2, src: 'in' }, { k: 'kA', label: 'I_f', unit: 'kA', dp: 3, src: 'out' }, { k: 'If', label: 'I_f measured', unit: 'pu', dp: 3, src: 'out' }, { k: 'th', label: 'I_f theory', unit: 'pu', dp: 3, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: () => 40,
  graphs: (v, rows, on) => { const r = fault(v), ts = range(0, 40, 200), w = (c: Cx) => ts.map(t => [t, abs(c) * Math.SQRT2 * Math.sin(2 * PI * 0.05 * t + arg(c))] as [number, number]); return [
    { title: 'Phase currents during the fault', x: 'Time (ms)', y: 'Current (pu)', series: [['i_a', C.re], ['i_b', C.ye], ['i_c', C.cy]].map(([l, c], i) => ({ label: l, color: c, pts: on ? w(r.I[i]) : [] })) },
    { title: 'Fault current vs fault resistance', x: 'Z_f (pu)', y: 'I_f (pu)', series: [...FS.map((n, t) => ({ label: n, color: [C.re, C.gr, C.vi, C.cy][t], dashed: t !== v.type, pts: range(0, 0.5, 40).map(z => [z, faultTh(v, t, z)] as [number, number]) })), { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(q => q.in.type === v.type), q => q.in.Rf, q => q.out.If) }] },
    { title: 'Phase voltages during the fault', x: 'Time (ms)', y: 'Voltage (pu)', series: [['v_a', C.re], ['v_b', C.ye], ['v_c', C.cy]].map(([l, c], i) => ({ label: l, color: c, pts: on ? w(r.V[i]) : [] })) },
  ] },
  summary: (v, o) => [['Fault', FS[v.type]], ['Fault current', `${f(o.If, 3)} pu = ${f(o.kA)} kA`], ['Compared with LLL fault', `${f(o.If / faultTh(v, 3))} times`], ['Z₀ = X₀ + 3X_n', `${f(v.X0 + 3 * v.Xn)} pu`], ['Fault MVA', f(o.If * 25, 1)]],
  answers: v => [ans('if', 'Fault current I_f', 'pu', faultTh(v), [[`I_f = 3 / |j(${v.X1} + ${v.X2} + ${f(v.X0 + 3 * v.Xn)}) + 3 × ${v.Rf}|`, `I_f = √3 / |j(${v.X1} + ${v.X2}) + ${v.Rf}|`, `I_a1 = 1 / [Z₁ + Z₂ ∥ (Z₀ + 3Z_f)], then I_f = 3I_a0`, `I_f = 1 / |j${v.X1} + ${v.Rf}|`][v.type], `= ${f(faultTh(v), 3)} pu`], 0.02), ans('ib', 'Base current', 'A', IB * 1000, ['I_base = 25×10⁶ / (√3 × 13.2×10³)', `= ${f(IB * 1000, 0)} A`]), ans('ka', 'Three-phase fault current with Z_f = 0', 'kA', IB / v.X1, [`I_f = 1 / ${v.X1} = ${f(1 / v.X1, 2)} pu`, `× ${f(IB, 4)} kA = ${f(IB / v.X1)} kA`])],
  checks: rows => [{ label: 'Record all four types of fault', ok: new Set(rows.map(r => r.in.type)).size >= 4 }],
  verdict: 'The measured fault currents agree with the sequence networks.',
  diagram: (v, o, on) => { const y = [70, 130, 190], col = ['#f87171', '#facc15', '#38bdf8'], hit = [[0], [1, 2], [1, 2], [0, 1, 2]][v.type]; return <Board label={`${FT[v.type]} fault on an alternator`}>
    <Motor x={90} y={130} r={44} kind="sync" label="Alternator" spin={on} /><Wire d="M90 174V214" />{v.Xn > 0 ? <T x={140} y={232} a="start" s={12} c="#fdba74">{`X_n = ${v.Xn} pu`}</T> : null}<Ground x={90} y={222} />
    {y.map((yy, i) => <g key={yy}><Wire d={`M${i === 1 ? 134 : 124} ${yy}H640`} c={col[i]} on={on && hit.includes(i)} /><Ind x={220} y={yy} /><Meter x={330} y={yy} t="A" c={col[i]} /><T x={352} y={yy - 9} a="start" s={12} c="#fde68a">{on ? `${f([o.Ia, o.Ib, o.Ic][i])} pu` : ''}</T><T x={655} y={yy + 4} a="start" c={col[i]}>{'abc'[i]}</T><T x={600} y={yy - 9} s={12} c="#94a3b8">{on ? `${f([o.Va, o.Vb, o.Vc][i])} pu` : ''}</T>{hit.includes(i) && <circle cx={500} cy={yy} r="5" fill="#ef4444" />}</g>)}
    {v.type > 0 && <path d={`M500 ${y[hit[0]]}V190`} stroke="#ef4444" strokeWidth="3" />}{(v.type === 0 || v.type === 2) && <><path d={`M500 ${v.type ? 190 : 70}V238`} stroke="#ef4444" strokeWidth="3" /><Ground x={500} y={238} /></>}
    {on && <path d="M512 92l14 -20 -4 15 14 -3 -16 22 4 -16z" transform={v.type ? 'translate(0 70)' : ''} fill="#fde047" />}<T x={400} y={272} s={12.5} c="#fca5a5">{`${FT[v.type]} fault${v.Rf ? `,  Z_f = ${v.Rf} pu` : ''}`}</T>
  </Board> },
  model: 'unloaded alternator with E = 1 pu on a 25 MVA, 13.2 kV base. Readings are solved directly in phase quantities; steady fault current only (no DC offset).',
}

/* ═════════ 5 · IDMT relay ═════════ */
const CV = ['Standard inverse', 'Very inverse', 'Extremely inverse'], CK = [[0.14, 0.02], [13.5, 1], [80, 2]], PSo = [50, 75, 100, 125, 150, 200]
const psm = (v: Vals, I = v.If) => I / ((v.ct * v.ps) / 100)
const rT = (c: number, M: number, tms: number) => (M <= 1 ? INF : (tms * CK[c][0]) / (M ** CK[c][1] - 1))
const relay: BenchDef = {
  topic: 'relay', name: 'IDMT over-current relay',
  exp: {
    id: 'ps-relay', lab: 'power', level: 'Intermediate', minutes: 35, title: 'Characteristics of an IDMT Over-Current Relay', short: 'IDMT relay',
    aim: 'To plot the operating time of an inverse definite minimum time (IDMT) over-current relay against the plug setting multiplier for different time multiplier settings.',
    theory: [
      'An IDMT relay operates faster when the fault current is larger. At very high currents the time becomes almost constant because the magnetic circuit saturates. This is the "definite minimum time".',
      'The plug setting (PS) fixes the current at which the relay starts to operate. The plug setting multiplier is PSM = relay current / plug setting current.',
      'The time multiplier setting (TMS) scales the whole curve. In an induction disc relay it changes the distance that the disc must travel.',
      'Relays in series along a feeder are graded: the relay farther from the fault waits 0.3 to 0.4 s longer, so that only the nearest breaker trips.',
    ],
    formulas: ['PSM = I_f / (CT ratio × plug setting current)', 'Standard inverse:  t = 0.14 TMS / (PSM^0.02 − 1)', 'Very inverse:  t = 13.5 TMS / (PSM − 1)', 'Extremely inverse:  t = 80 TMS / (PSM² − 1)'],
    procedure: ['Select the standard inverse curve, CT ratio 400/5, plug setting 100 % and TMS = 0.2.', 'Set the fault current to 800 A (PSM = 2) and run. Note the operating time on the time counter.', 'Increase the fault current in steps up to PSM = 20 and record each reading.', 'Repeat with TMS = 0.5.', 'Plot the operating time against PSM for both settings.'],
    apparatus: [['IDMT over-current relay', '5 A, 50–200 %', 'Induction disc / numerical', '1'], ['Current injection set', '0–100 A', 'Secondary injection', '1'], ['Digital time counter', '0.01 s', 'Start / stop contacts', '1'], ['Ammeter', '0–100 A', 'MI', '1']],
    precautions: ['Never open the CT secondary while current flows in the primary.', 'Apply high currents only for a short time, to avoid heating the relay coil.', 'Allow the disc to return fully before the next test.'],
    viva: [['What does IDMT mean?', 'Inverse Definite Minimum Time.'], ['What is the plug setting multiplier?', 'The ratio of the fault current in the relay coil to the pick-up current set by the plug.'], ['What does the time multiplier setting do?', 'It adjusts the operating time for a given PSM, by changing the travel of the disc.'], ['Where are extremely inverse relays used?', 'With fuses and for transformer and motor feeders, where the heating is proportional to I²t.'], ['Why is a grading margin needed between relays?', 'It allows for the breaker opening time, relay overshoot and timing errors, so that only the nearest breaker opens.']],
  },
  ctls: [ctl('If', 'Fault current (primary)', 'A', 100, 10000, 50), choice('c', 'Relay curve', CV), { ...pick('ct', 'CT ratio', '', [100, 200, 400, 600, 800]), labels: [100, 200, 400, 600, 800].map(x => `${x} / 5`) }, pick('ps', 'Plug setting', '%', PSo), ctl('tms', 'Time multiplier (TMS)', '', 0.05, 1, 0.05)],
  init: { If: 800, c: 0, ct: 400, ps: 100, tms: 0.2 }, sweep: { k: 'If', label: 'Fault current', unit: 'A', span: 1500 },
  solve: v => { const M = psm(v), t = rT(v.c, Math.min(20, M), v.tms); return { M, Is: (v.If * 5) / v.ct, t: t >= INF ? INF : Math.round((t + 0.015) * 100) / 100 } },
  theory: v => ({ m: 't', label: 'Operating time t', value: rT(v.c, Math.min(20, psm(v)), v.tms), unit: 's', formula: ['t = 0.14 TMS/(PSM^0.02 − 1)', 't = 13.5 TMS/(PSM − 1)', 't = 80 TMS/(PSM² − 1)'][v.c], floor: 1 }),
  meters: [{ k: 'Is', label: 'Relay current', sym: 'I_s', unit: 'A', dp: 2, ico: 'A' }, { k: 'M', label: 'Plug setting multiplier', sym: 'PSM', unit: '', dp: 2, ico: 'M' }, { k: 't', label: 'Operating time', sym: 't', unit: 's', dp: 2, ico: 't' }],
  cols: [{ k: 'c', label: 'Curve', dp: 0, src: 'in', labels: ['SI', 'VI', 'EI'] }, { k: 'tms', label: 'TMS', dp: 2, src: 'in' }, { k: 'If', label: 'I_f', unit: 'A', dp: 0, src: 'in' }, { k: 'M', label: 'PSM', dp: 2, src: 'out' }, { k: 't', label: 't measured', unit: 's', dp: 2, src: 'out' }, { k: 'th', label: 't theory', unit: 's', dp: 3, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: v => Math.min(10, 1.3 * Math.min(60, rT(v.c, Math.min(20, psm(v)), v.tms))),
  graphs: (v, rows, on) => { const t = rT(v.c, Math.min(20, psm(v)), v.tms), T = Math.min(10, 1.3 * Math.min(60, t)), Ms = range(1.5, 20, 60); return [
    { title: 'Disc travel', x: 'Time (s)', y: 'Travel (%)', series: [{ label: 'Disc', color: C.cy, pts: on ? range(0, T, 60).map(x => [x, t >= INF ? 0 : Math.min(100, (100 * x) / t)]) : [] }, { label: 'Trip contact', color: C.re, dashed: true, pts: [[0, 100], [T, 100]] }] },
    { title: 'Operating time vs PSM', x: 'PSM', y: 'Time (s)', series: [...[0.5, 1].map((k, i) => ({ label: `TMS ${f(v.tms * k)}`, color: [C.vi, C.mu][i], dashed: true, pts: Ms.map(M => [M, rT(v.c, M, v.tms * k)] as [number, number]) })), { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.c === v.c && r.in.tms === v.tms), r => r.out.M, r => r.out.t) }] },
    { title: 'The three standard curves', x: 'PSM', y: 'Time (s)', series: CV.map((n, c) => ({ label: n, color: [C.cy, C.gr, C.re][c], pts: range(2.5, 20, 60).map(M => [M, rT(c, M, v.tms)] as [number, number]) })) },
  ] },
  summary: (v, o) => [['Curve', CV[v.c]], ['Pick-up current', `${f((v.ct * v.ps) / 100, 0)} A primary`], ['PSM', f(o.M)], ['Operating time', o.t >= INF ? 'Does not operate' : `${f(o.t)} s`], ['Upstream relay should take', o.t >= INF ? '—' : `${f(o.t + 0.3)} s or more`]],
  answers: v => { const M = psm(v), t = rT(v.c, Math.min(20, M), v.tms); return [ans('m', 'PSM', '', M, [`Pick-up = ${v.ct} × ${v.ps}/100 = ${f((v.ct * v.ps) / 100, 0)} A`, `PSM = ${v.If} / ${f((v.ct * v.ps) / 100, 0)} = ${f(M)}`]), ...(t < INF ? [ans('t', 'Operating time t', 's', t, [`t = ${CK[v.c][0]} × ${v.tms} / (${f(Math.min(20, M))}^${CK[v.c][1]} − 1) = ${f(t, 3)} s`])] : []), ans('tms', 'TMS of a standard inverse upstream relay for t = 1 s at PSM 10', '', (1 * (10 ** 0.02 - 1)) / 0.14, ['TMS = t (PSM^0.02 − 1) / 0.14', `= (10^0.02 − 1) / 0.14 = ${f((10 ** 0.02 - 1) / 0.14, 3)}`])] },
  checks: rows => [{ label: 'Record readings at two TMS values', ok: new Set(rows.map(r => r.in.tms)).size >= 2 }],
  verdict: 'The relay follows its inverse time characteristic.',
  warn: v => (psm(v) <= 1 ? ['The current is below the pick-up value, so the relay does not operate.'] : psm(v) > 20 ? ['Above PSM 20 the relay is saturated and its operating time no longer falls.'] : []),
  diagram: (v, o, on) => <Board label="Over-current relay test circuit">
    <Wire on={on} d="M50 70H660" /><T x={120} y={56} c="#fdba74">{`I_f = ${v.If} A`}</T><Blk x={230} y={70} w={60} h={40} lines={['CB']} c={on && o.t < INF ? '#ef4444' : '#4ade80'} />
    <circle cx={380} cy={70} r="22" fill="none" stroke="#ff8a3d" strokeWidth="5" /><T x={380} y={36} c="#fdba74">{`CT ${v.ct}/5`}</T><Wire on={on} d="M368 90V150H330M392 90V215H330" /><Meter x={368} y={122} t="A" /><T x={412} y={126} a="start" s={12} c="#fde68a">{on ? `${f(o.Is)} A` : ''}</T>
    <rect x="200" y="135" width="130" height="95" rx="10" fill="#0f2440" stroke="#38bdf8" strokeWidth="2" /><g className={on && o.t < INF ? 'em-spin' : ''} style={{ animationDuration: '3s' }}><circle cx="240" cy="182" r="27" fill="#94a3b8" stroke="#e2e8f0" /><path d="M240 182V157" stroke="#ff8a3d" strokeWidth="4" /></g><T x={298} y={176} s={12}>51</T><T x={298} y={194} s={11} c="#94a3b8">{`TMS ${v.tms}`}</T>
    <Wire d="M230 135V90" c="#f87171" dash /><T x={200} y={116} s={12} c="#fca5a5">trip</T><Blk x={580} y={175} w={150} h={70} lines={['Time counter', on ? (o.t >= INF ? 'No trip' : `${f(o.t)} s`) : '0.00 s']} c="#4ade80" fill="#052e1a" /><T x={580} y={232} s={12.5} c="#94a3b8">{`PSM = ${f(o.M)}`}</T><T x={265} y={254} s={12} c="#94a3b8">{CV[v.c]}</T>
  </Board>,
  model: 'IEC 60255 curves with a minimum time above PSM 20; the time counter adds the contact delay and reads to 0.01 s.',
}

/* ═════════ 6 · swing curve ═════════ */
const sw = (v: Vals) => {
  const d0 = Math.asin(Math.min(1, v.Pm / v.Pmax)), P2 = v.k * v.Pmax, dm = PI - Math.asin(Math.min(1, v.Pm / P2))
  const Ae = (dc: number) => v.Pm * (dc - d0), Ad = (dc: number, d: number) => P2 * (Math.cos(dc) - Math.cos(d)) - v.Pm * (d - dc)
  const cc = (v.Pm * (dm - d0) + P2 * Math.cos(dm)) / P2, dcr = Math.acos(Math.max(-1, Math.min(1, cc))), tcr = Math.sqrt((2 * v.H * (dcr - d0)) / (PI * v.f * v.Pm))
  const dc = d0 + ((PI * v.f * v.Pm) / (2 * v.H)) * v.tc ** 2
  let mx = INF; if (dc < dm && Ad(dc, dm) >= Ae(dc)) { let lo = dc, hi = dm; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (Ad(dc, m) < Ae(dc)) lo = m; else hi = m } mx = lo * R2D }
  return { d0, P2, dm, dcr, tcr, dc, mx }
}
const swSim = (v: Vals, T = 2, tc = v.tc) => {
  const { d0, P2 } = sw(v), n = 2000, h = T / n, k = (PI * v.f) / v.H, a = (t: number, d: number) => k * (v.Pm - (t < tc ? 0 : P2 * Math.sin(d)))
  let d = d0, w = 0; const out: [number, number][] = [[0, d * R2D]]
  for (let i = 0; i < n; i++) { const t = i * h, k1 = a(t, d), k2 = a(t + h / 2, d + (h / 2) * w), k3 = a(t + h / 2, d + (h / 2) * (w + (h / 2) * k1)), k4 = a(t + h, d + h * (w + (h / 2) * k2)); d += h * w + ((h * h) / 6) * (k1 + k2 + k3); w += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4); out.push([t + h, d * R2D]); if (d > 2 * PI) break }
  return out
}
const swing: BenchDef = {
  topic: 'stab', name: 'Swing curve',
  exp: {
    id: 'ps-swing', lab: 'power', level: 'Advanced', minutes: 40, title: 'Transient Stability: Swing Curve and Critical Clearing Time', short: 'Swing curve',
    aim: 'To plot the swing curve of a generator connected to an infinite bus for a three-phase fault, and to find the critical clearing angle and time.',
    theory: [
      'In steady state the mechanical input P_m equals the electrical output P_e = P_max sin δ. During a three-phase fault near the generator, P_e falls to zero and the rotor accelerates.',
      'The rotor motion follows the swing equation (H/πf) d²δ/dt² = P_m − P_e. After the fault is cleared, P_e exceeds P_m and the rotor slows down.',
      'Equal area criterion: the system is stable if the accelerating area during the fault can be balanced by the decelerating area after clearing.',
      'The largest angle at which the fault can be cleared without losing synchronism is the critical clearing angle δ_cr. The corresponding time is the critical clearing time t_cr.',
    ],
    formulas: ['(H/πf) d²δ/dt² = P_m − P_e', 'δ₀ = sin⁻¹(P_m / P_max)', 'δ_m = π − sin⁻¹(P_m / P₂)', 'cos δ_cr = [P_m(δ_m − δ₀) + P₂ cos δ_m] / P₂', 't_cr = √[2H(δ_cr − δ₀) / (πf P_m)]'],
    procedure: ['Set H = 5 s, P_m = 0.8 pu and P_max = 2 pu, with the line fully restored after the fault.', 'Set the clearing time to 0.1 s, run and record the largest swing angle.', 'Increase the clearing time in steps and record until the machine loses synchronism.', 'Narrow down the critical clearing time and compare it with the equal area result.', 'Repeat with a larger H, and with one line out after the fault.'],
    apparatus: [['Personal computer', '—', 'With stability software', '1'], ['Generator and line data', 'H, X_d′, line reactance', 'Per unit', '1']],
    precautions: ['Keep the time step small (0.001 s or less).', 'Use angles in radians inside the swing equation.', 'Use the same base for H and the powers.'],
    viva: [['What is transient stability?', 'The ability of a system to stay in synchronism after a large disturbance such as a fault.'], ['What is the inertia constant H?', 'The kinetic energy stored at synchronous speed divided by the machine rating. Its unit is MJ/MVA, or seconds.'], ['What is an infinite bus?', 'A bus whose voltage and frequency stay constant whatever power is taken or supplied.'], ['How can transient stability be improved?', 'By faster breakers and auto-reclosing, higher voltage, lower reactance, fast excitation and higher inertia.'], ['What are the limits of the equal area criterion?', 'It applies only to one machine and an infinite bus, or to two machines, and it gives the angle but not the time directly.']],
  },
  ctls: [ctl('tc', 'Fault clearing time (t_c)', 's', 0.02, 0.8, 0.005), ctl('H', 'Inertia constant (H)', 's', 2, 10, 0.5), ctl('Pm', 'Mechanical input (P_m)', 'pu', 0.2, 1.2, 0.05), ctl('Pmax', 'P_max before the fault', 'pu', 1.5, 3, 0.1), ctl('k', 'P_max after / before', '', 0.85, 1, 0.05), pick('f', 'Frequency', 'Hz', [50, 60])],
  init: { tc: 0.1, H: 5, Pm: 0.8, Pmax: 2, k: 1, f: 50 }, sweep: { k: 'tc', label: 'Clearing time', unit: 's', span: 0.1 },
  solve: v => { const y = swSim(v), s = sw(v), mx = Math.max(...y.map(p => p[1])); let lo = 0, hi = 2; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (Math.max(...swSim(v, 3, m).map(p => p[1])) < 180) lo = m; else hi = m } return { d0: s.d0 * R2D, dc: y[Math.min(y.length - 1, Math.round(v.tc / 0.001))][1], mx: mx >= 180 ? INF : mx, tcr: lo, stable: mx >= 180 ? 0 : 1 } },
  theory: v => ({ m: 'mx', label: 'Largest swing angle δ_max', value: sw(v).mx, unit: '°', formula: 'δ_max from equal accelerating and decelerating areas' }),
  meters: [{ k: 'd0', label: 'Initial rotor angle', sym: 'δ₀', unit: '°', dp: 2, ico: 'δ' }, { k: 'dc', label: 'Angle at clearing', sym: 'δ_c', unit: '°', dp: 2, ico: 'δ' }, { k: 'mx', label: 'Largest swing angle', sym: 'δ_max', unit: '°', dp: 2, ico: 'δ' }, { k: 'tcr', label: 'Critical clearing time', sym: 't_cr', unit: 's', dp: 3, ico: 't' }],
  cols: [{ k: 'tc', label: 't_c', unit: 's', dp: 3, src: 'in' }, { k: 'H', label: 'H', unit: 's', dp: 1, src: 'in' }, { k: 'dc', label: 'δ_c', unit: '°', dp: 2, src: 'out' }, { k: 'stable', label: 'Result', dp: 0, src: 'out', labels: ['Unstable', 'Stable'] }, { k: 'mx', label: 'δ_max measured', unit: '°', dp: 2, src: 'out' }, { k: 'th', label: 'δ_max theory', unit: '°', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: () => 2,
  graphs: (v, rows, on) => { const s = sw(v), ds = range(0, 180, 90); return [
    { title: 'Swing curve', x: 'Time (s)', y: 'Rotor angle δ (°)', series: [{ label: `t_c = ${v.tc} s`, color: C.cy, pts: on ? swSim(v).filter((_, i) => i % 8 === 0) : [] }, { label: 'At t_cr', color: C.mu, dashed: true, pts: swSim(v, 2, s.tcr * 0.995).filter((_, i) => i % 8 === 0) }] },
    { title: 'Power–angle curves', x: 'δ (°)', y: 'Power (pu)', series: [{ label: 'Before fault', color: C.gr, pts: ds.map(d => [d, v.Pmax * Math.sin(d * D2R)]) }, { label: 'After clearing', color: C.cy, dashed: true, pts: ds.map(d => [d, s.P2 * Math.sin(d * D2R)]) }, { label: 'P_m', color: C.ye, pts: [[0, v.Pm], [180, v.Pm]] }, { label: 'δ_cr', color: C.re, dashed: true, pts: [[s.dcr * R2D, 0], [s.dcr * R2D, v.Pmax]] }] },
    { title: 'Largest swing vs clearing time', x: 't_c (s)', y: 'δ_max (°)', series: [{ label: 'Equal area theory', color: C.mu, dashed: true, pts: range(0.02, s.tcr * 0.998, 40).map(tc => [tc, sw({ ...v, tc }).mx] as [number, number]).filter(p => p[1] < 181) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows, r => r.in.tc, r => r.out.mx) }] },
  ] },
  summary: (v, o) => [['System', o.stable ? 'Stable' : 'Loses synchronism'], ['Initial angle (δ₀)', `${f(o.d0)}°`], ['Critical angle (δ_cr)', `${f(sw(v).dcr * R2D)}°`], ['Critical time (t_cr)', `${f(o.tcr, 3)} s = ${f(o.tcr * v.f, 1)} cycles`], ['Clearing time', `${v.tc} s`]],
  answers: v => { const s = sw(v); return [ans('dcr', 'Critical clearing angle δ_cr', '°', s.dcr * R2D, [`δ₀ = sin⁻¹(${v.Pm}/${v.Pmax}) = ${f(s.d0 * R2D)}° = ${f(s.d0, 4)} rad`, `δ_m = 180° − sin⁻¹(${v.Pm}/${f(s.P2)}) = ${f(s.dm * R2D)}° = ${f(s.dm, 4)} rad`, `cos δ_cr = [${v.Pm}(${f(s.dm, 4)} − ${f(s.d0, 4)}) + ${f(s.P2)} cos δ_m] / ${f(s.P2)} = ${f(Math.cos(s.dcr), 4)}`, `δ_cr = ${f(s.dcr * R2D)}°`]), ans('tcr', 'Critical clearing time', 'ms', s.tcr * 1000, [`t_cr = √[2 × ${v.H} × (${f(s.dcr, 4)} − ${f(s.d0, 4)}) / (π × ${v.f} × ${v.Pm})]`, `= ${f(s.tcr, 4)} s = ${f(s.tcr * 1000, 0)} ms`]), ans('d0', 'Initial rotor angle δ₀', '°', s.d0 * R2D, [`δ₀ = sin⁻¹(${v.Pm} / ${v.Pmax}) = ${f(s.d0 * R2D)}°`])] },
  checks: rows => [{ label: 'Record a stable and an unstable case', ok: rows.some(r => r.out.stable === 1) && rows.some(r => r.out.stable === 0) }],
  verdict: 'The swing curve agrees with the equal area criterion.',
  warn: (_v, o) => (o.stable ? [] : ['The fault was cleared too late: the rotor angle keeps increasing and the machine loses synchronism.']),
  diagram: (v, o, on) => <Board label="Single machine connected to an infinite bus">
    <Motor x={95} y={130} r={46} kind="sync" label={`H = ${v.H} s`} spin={on} period={o.stable ? 1.2 : 0.5} /><Wire on={on} d="M141 130H200M260 130H330M330 90H560M330 170H560" /><path d="M330 65V195M560 65V195" stroke="#fde047" strokeWidth="6" strokeLinecap="round" />
    <circle cx="218" cy="130" r="20" fill="none" stroke="#38bdf8" strokeWidth="2.4" /><circle cx="242" cy="130" r="20" fill="none" stroke="#38bdf8" strokeWidth="2.4" /><Ind x={445} y={90} label="Line 1" /><Ind x={445} y={170} val="Line 2" />
    <path d="M350 176l14 24 -10 -2 8 24 -20 -28 11 2z" fill="#ef4444" opacity={on ? 1 : 0.5} /><T x={350} y={240} s={12} c="#fca5a5">3-phase fault</T><T x={628} y={124}>Infinite bus</T><T x={628} y={142} s={12} c="#94a3b8">V = 1 ∠ 0°</T><Wire d="M560 130H578" />
    <T x={95} y={66} c="#fdba74">{`P_m = ${v.Pm} pu`}</T><T x={480} y={240} c={o.stable ? '#4ade80' : '#f87171'}>{on ? (o.stable ? `Stable, δ_max = ${f(o.mx, 1)}°` : 'Loses synchronism') : `Cleared at ${v.tc} s`}</T>
  </Board>,
  model: 'one machine and an infinite bus, constant voltage behind transient reactance, no damping, and zero power transfer during the fault.',
}

/* ═════════ 7 · load frequency control ═════════ */
const Tg = 0.08, Tt = 0.3
const lfSim = (v: Vals, N = 1500) => {
  const D = v.D / 1000, Kp = 1 / D, Tp = (2 * v.H) / (v.f * D), g = [Tg * Tt, Tg + Tt, 1], ps = [Tp * g[0], Tp * g[1] + g[0], Tp + g[1], 1]
  if (v.mode === 0) return simTF([-Kp * g[0], -Kp * g[1], -Kp], [ps[0], ps[1], ps[2], 1 + Kp / v.R], () => v.dP, 20, N, 50)
  return simTF([-Kp * g[0], -Kp * g[1], -Kp, 0], [ps[0], ps[1], ps[2], 1 + Kp / v.R, v.Ki * Kp], () => v.dP, 20 + 30 / v.Ki, N, 50)
}
const lfTh = (v: Vals) => (v.mode ? 0 : -v.dP / (v.D / 1000 + 1 / v.R))
const lfc: BenchDef = {
  topic: 'lfc', name: 'Load frequency control',
  exp: {
    id: 'ps-lfc', lab: 'power', level: 'Advanced', minutes: 35, title: 'Load Frequency Control of a Single-Area Power System', short: 'Load frequency control',
    aim: 'To study how the frequency of a single-area power system responds to a sudden load change, with governor (primary) control alone and with integral (secondary) control.',
    theory: [
      'When the load increases suddenly, the extra energy first comes from the rotating masses, so the speed and frequency fall.',
      'The governor senses the fall and opens the turbine valve. Its speed regulation (droop) R tells how many hertz the frequency falls for a 1 pu rise in output. With the governor alone the frequency settles at a value below normal.',
      'The frequency-dependent loads also help: D is the change in load per hertz. Together, β = D + 1/R is the area frequency response.',
      'An integral controller (automatic generation control) keeps changing the reference of the governor until the frequency error becomes zero.',
    ],
    formulas: ['Δf_ss = −ΔP_L / (D + 1/R)', 'β = D + 1/R', 'K_p = 1/D', 'T_p = 2H / (f D)', 'With integral control:  Δf_ss = 0'],
    procedure: ['Set ΔP_L = 0.01 pu, R = 2.4 Hz/pu, D = 8 × 10⁻³ pu/Hz and H = 5 s, with governor control only.', 'Run and record the largest dip and the steady frequency deviation.', 'Repeat for larger load changes and for a different droop R.', 'Select governor + integral control and observe that the deviation returns to zero.', 'Increase K_i and see the response become oscillatory.'],
    apparatus: [['Personal computer', '—', 'With simulation software', '1'], ['Single-area system data', 'H, D, R, T_g, T_t', 'Per unit', '1']],
    precautions: ['Use a load change small enough for the linear model to be valid.', 'Keep D in pu/Hz and R in Hz/pu.', 'Do not set the integral gain so high that the loop oscillates.'],
    viva: [['Why must the frequency be kept constant?', 'Motor speeds, clocks and turbine blades depend on it. A large deviation can damage turbines and trip generators.'], ['What is droop?', 'The fall in frequency from no load to full load of a governor, given in Hz/pu MW or in per cent.'], ['Why does governor action alone leave an error?', 'It is a proportional control: an output change needs a permanent frequency change.'], ['What is area control error?', 'In an interconnected system, ACE = ΔP_tie + BΔf. Secondary control drives it to zero.'], ['What is the difference between primary and secondary control?', 'Primary control is the fast local governor action. Secondary control is slower, central, and removes the remaining error.']],
  },
  ctls: [ctl('dP', 'Load change (ΔP_L)', 'pu', 0.01, 0.1, 0.005), choice('mode', 'Control', ['Governor only', 'Governor + integral']), ctl('R', 'Droop (R)', 'Hz/pu', 1, 6, 0.1), ctl('D', 'Load damping (D) ×10⁻³', 'pu/Hz', 4, 20, 1), ctl('H', 'Inertia constant (H)', 's', 2, 10, 0.5), ctl('Ki', 'Integral gain (K_i)', '', 0.1, 1, 0.05, v => v.mode === 1), pick('f', 'System frequency', 'Hz', [50, 60])],
  init: { dP: 0.01, mode: 0, R: 2.4, D: 8, H: 5, Ki: 0.3, f: 50 }, sweep: { k: 'dP', label: 'Load change', unit: 'pu', span: 0.03 },
  solve: v => { const y = lfSim(v), n = y.length, s = y.map(p => p[1]), osc = Math.max(...s.slice(Math.floor(n * 0.8))) - Math.min(...s.slice(Math.floor(n * 0.8))) > 0.02 * v.dP * v.R, k = s.indexOf(Math.min(...s)); const df = s[n - 1]; return { df: osc ? NaN : Math.abs(df) < 2e-4 * v.R * v.dP * 50 ? 0 : df, dip: s[k], td: y[k][0], fr: osc ? NaN : v.f + df, dPg: osc ? NaN : v.dP + (v.D / 1000) * df, osc: osc ? 1 : 0 } },
  theory: v => ({ m: 'df', label: 'Steady frequency deviation', value: lfTh(v), unit: 'Hz', formula: v.mode ? 'Δf_ss = 0 (integral control)' : 'Δf_ss = −ΔP_L / (D + 1/R)', floor: 0.005 }),
  meters: [{ k: 'df', label: 'Steady deviation', sym: 'Δf_ss', unit: 'Hz', dp: 4, ico: 'f' }, { k: 'dip', label: 'Largest dip', sym: 'Δf_min', unit: 'Hz', dp: 4, ico: 'f' }, { k: 'td', label: 'Time of largest dip', sym: 't', unit: 's', dp: 2, ico: 't' }, { k: 'fr', label: 'Final frequency', sym: 'f', unit: 'Hz', dp: 3, ico: 'f' }, { k: 'dPg', label: 'Rise in generation', sym: 'ΔP_g', unit: 'pu', dp: 4, ico: 'P' }],
  cols: [{ k: 'mode', label: 'Control', dp: 0, src: 'in', labels: ['Governor', 'Gov. + integral'] }, { k: 'dP', label: 'ΔP_L', unit: 'pu', dp: 3, src: 'in' }, { k: 'R', label: 'R', unit: 'Hz/pu', dp: 1, src: 'in' }, { k: 'dip', label: 'Dip', unit: 'Hz', dp: 4, src: 'out' }, { k: 'df', label: 'Δf_ss measured', unit: 'Hz', dp: 4, src: 'out' }, { k: 'th', label: 'Δf_ss theory', unit: 'Hz', dp: 4, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  anim: () => 20,
  graphs: (v, rows, on) => { const cut = (m: number) => lfSim({ ...v, mode: m }, 1200).filter((p, i) => p[0] <= 20 && i % 2 === 0); return [
    { title: 'Frequency deviation after the load change', x: 'Time (s)', y: 'Δf (Hz)', series: [{ label: 'Δf', color: C.cy, pts: on ? cut(v.mode) : [] }, { label: 'Zero deviation', color: C.mu, dashed: true, pts: [[0, 0], [20, 0]] }] },
    { title: 'Steady deviation vs load change', x: 'ΔP_L (pu)', y: 'Δf_ss (Hz)', series: [{ label: 'Governor only (theory)', color: C.mu, dashed: true, pts: [0, 0.1].map(dP => [dP, lfTh({ ...v, mode: 0, dP }) || 0]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.mode === 0 && r.in.R === v.R), r => r.in.dP, r => r.out.df) }] },
    { title: 'Governor alone and with integral control', x: 'Time (s)', y: 'Δf (Hz)', series: [{ label: 'Governor only', color: C.re, pts: cut(0) }, { label: 'Governor + integral', color: C.gr, pts: cut(1) }] },
  ] },
  summary: (v, o) => [['Control', v.mode ? 'Governor + integral' : 'Governor only'], ['Frequency settles at', `${f(o.fr, 3)} Hz`], ['Largest dip', `${f(-o.dip, 4)} Hz`], ['β = D + 1/R', `${f(v.D / 1000 + 1 / v.R, 4)} pu/Hz`], ['Response', o.osc ? 'Oscillatory' : 'Settles']],
  answers: v => { const b = v.D / 1000 + 1 / v.R; return [ans('df', 'Fall in frequency with governor only', 'mHz', (v.dP / b) * 1000, [`β = ${v.D / 1000} + 1/${v.R} = ${f(b, 4)} pu/Hz`, `|Δf| = ${v.dP} / ${f(b, 4)} = ${f(v.dP / b, 4)} Hz = ${f((v.dP / b) * 1000, 1)} mHz`]), ans('tp', 'Power system time constant T_p', 's', (2 * v.H) / ((v.f * v.D) / 1000), [`T_p = 2H / (f D) = 2 × ${v.H} / (${v.f} × ${v.D / 1000}) = ${f((2 * v.H) / ((v.f * v.D) / 1000))} s`]), ans('kp', 'Power system gain K_p', 'Hz/pu', 1000 / v.D, [`K_p = 1/D = 1 / ${v.D / 1000} = ${f(1000 / v.D, 1)} Hz/pu`])] },
  checks: rows => [{ label: 'Compare governor control with and without the integral controller', ok: new Set(rows.map(r => r.in.mode)).size >= 2 }, { label: 'Use two values of droop', ok: new Set(rows.map(r => r.in.R)).size >= 2 }],
  verdict: 'The steady frequency deviation follows the droop and load damping.',
  warn: (_v, o) => (o.osc ? ['The frequency is oscillating. Reduce K_i or increase the droop R.'] : []),
  diagram: (v, o, on) => <Board label="Load frequency control loop">
    <Wire on={on} d="M70 120H126M154 120H190M290 120H330M430 120H486M514 120H550M650 120H700" /><Wire on={on} d="M680 120V215H430M330 215H140V134" />{v.mode === 1 && <><Wire on={on} d="M680 215V262H430M310 262H70V120" /><Blk x={370} y={262} w={120} h={30} lines={[`−K_i / s,  K_i = ${v.Ki}`]} c="#4ade80" /></>}
    <Sum x={140} y={120} /><Sum x={500} y={120} /><Tip x={190} y={120} /><Tip x={330} y={120} /><Tip x={550} y={120} /><Tip x={704} y={120} /><Dot x={680} y={120} />
    <Blk x={240} y={120} w={100} lines={['Governor', '1/(1+0.08s)']} /><Blk x={380} y={120} w={100} lines={['Turbine', '1/(1+0.3s)']} /><Blk x={600} y={120} w={100} lines={['System', 'K_p/(1+sT_p)']} c="#ff8a3d" /><Blk x={380} y={215} w={100} h={40} lines={[`1/R = ${f(1 / v.R, 3)}`]} c="#a78bfa" />
    <Wire d="M500 60V106" /><Tip x={500} y={106} deg={90} /><T x={500} y={50} c="#fdba74">{`ΔP_L = ${v.dP} pu`}</T><T x={662} y={78} c="#4ade80">{on && !o.osc ? `Δf = ${f(o.df, 4)} Hz` : 'Δf'}</T>
  </Board>,
  model: 'linear single-area model with T_g = 0.08 s and T_t = 0.3 s; no generation rate limit or dead band.',
}

export const POWER: BenchDef[] = [abcdExp, ferr, flow, faults, relay, swing, lfc]
