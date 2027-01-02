/* Synchronous, single-phase induction and universal machine experiments (Electrical Machines Lab). */
import type { EeeExperiment } from '../experiments'
import { C, INF, PI, R2D, abs, add, ans, arg, choice, conj, ctl, cx, div, fmt as f, mul, pick, pol, pts, range, scl, subC, type BenchDef, type Vals } from './core'
import { Blk, Board, Dot, Meter, Motor, Res, Src, T, Wire, Ground } from './draw'

const S3 = Math.sqrt(3)
const VA: EeeExperiment['apparatus'] = [['Ammeter', '0–10 A', 'MI', '1'], ['Voltmeter', '0–600 V', 'MI', '1']]
const TACH: EeeExperiment['apparatus'][0] = ['Tachometer', '0–20000 rpm', 'Digital', '1']
const r2 = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d

/* ═════════ alternator: OC, SC and load tests (EMF method) ═════════ */
const AL = { Ra: 0.9, V: 415, kSC: 7.7, Ir: 6.96 }
const occ = (i: number) => (720 * i) / (0.735 + i)                     // line volts
const ZsR = occ(1) / S3 / AL.kSC, XsR = Math.sqrt(ZsR ** 2 - AL.Ra ** 2)
const alLoad = (v: Vals, I = v.I) => { const Vp = AL.V / S3, ph = (v.lag ? 1 : -1) * Math.acos(v.pf); return add(cx(Vp), mul(pol(I, ph), cx(AL.Ra, XsR))) }
const TESTS = ['Open circuit (OC)', 'Short circuit (SC)', 'Load test']
const syn: BenchDef = {
  topic: 'sy', name: 'Alternator regulation',
  exp: {
    id: 'sy-reg', lab: 'machines', level: 'Intermediate', minutes: 45, title: 'Regulation of a Three-Phase Alternator by the Synchronous Impedance (EMF) Method', short: 'Alternator regulation',
    aim: 'To conduct the open-circuit and short-circuit tests on a three-phase alternator, to find its synchronous impedance, and to determine the voltage regulation at different loads and power factors.',
    theory: [
      'Voltage regulation is the rise in terminal voltage when full load is thrown off, with the speed and excitation unchanged, given as a percentage of the rated voltage.',
      'The open-circuit test gives the open-circuit characteristic (OCC), E₀ against field current. It bends at higher field currents because the iron saturates.',
      'The short-circuit test gives the short-circuit characteristic (SCC), a straight line. At the same field current, Z_s = E₀(phase) / I_sc.',
      'With Z_s and R_a known, the EMF for any load is found from the phasor diagram. With a lagging load the regulation is positive; with a leading load it can be negative. The method is called pessimistic because Z_s is larger than its real value under saturation.',
    ],
    formulas: ['Z_s = E₀(phase) / I_sc  (same I_f)', 'X_s = √(Z_s² − R_a²)', 'E₀ = √[(V cos φ + I_a R_a)² + (V sin φ ± I_a X_s)²]', '+ for lagging, − for leading', '% Regulation = (E₀ − V) / V × 100'],
    procedure: ['Run the alternator at rated speed (1500 rpm) with the armature open. Increase I_f in steps and record the line voltage.', 'Short the armature through ammeters. Increase I_f until rated current flows and record I_sc.', 'Calculate Z_s at the field current that gives rated voltage (1 A).', 'Select the load test. Keep V = 415 V, set the load current and power factor and record E₀ after removing the load.', 'Calculate the regulation for lagging, unity and leading power factors and compare.'],
    apparatus: [['Three-phase alternator', '5 kVA, 415 V, 1500 rpm', 'Star-connected', '1'], ['DC shunt motor (prime mover)', '7.5 kW, 220 V', 'Coupled', '1'], ['Field rheostat', '0–300 Ω, 2 A', 'Wire-wound', '2'], ...VA, TACH],
    precautions: ['Keep the speed constant at the rated value throughout.', 'Start the short-circuit test with zero field current.', 'Change the field current in one direction only, to avoid hysteresis errors.'],
    viva: [['Define voltage regulation of an alternator.', 'The change in terminal voltage from full load to no load, as a percentage of rated voltage, at constant speed and excitation.'], ['Why is the SCC a straight line?', 'The armature reaction on short circuit is almost fully demagnetising, so the core stays unsaturated.'], ['Why is the EMF method called pessimistic?', 'It uses the unsaturated synchronous impedance, so the calculated regulation is higher than the actual value.'], ['When can regulation be negative?', 'With a leading power factor load, when armature reaction is magnetising.'], ['Name other methods of finding regulation.', 'The MMF (ampere-turn) method, the ZPF (Potier) method and the ASA method.']],
  },
  ctls: [choice('mode', 'Test', TESTS), ctl('If', 'Field current (I_f)', 'A', 0, 1.6, 0.05, v => v.mode < 2), ctl('I', 'Load current (I_a)', 'A', 0, 8, 0.25, v => v.mode === 2), pick('pf', 'Power factor', '', [0.6, 0.8, 0.9, 1], v => v.mode === 2), choice('lag', 'Load type', ['Lagging', 'Leading'], v => v.mode === 2)],
  init: { mode: 0, If: 0.5, I: 7, pf: 0.8, lag: 0 }, sweep: { k: 'If', label: 'Field current or load current', unit: 'A', span: 0 }, need: 6,
  solve: v => {
    if (v.mode === 0) return { E: r2(occ(v.If), 1), Ia: 0, Vt: r2(occ(v.If), 1), N: 1500, reg: NaN }
    if (v.mode === 1) return { E: NaN, Ia: r2(AL.kSC * v.If), Vt: 0, N: 1500, reg: NaN }
    const e = alLoad(v); return { E: r2(abs(e) * S3, 1), Ia: v.I, Vt: AL.V, N: 1500, reg: (100 * (abs(e) * S3 - AL.V)) / AL.V }
  },
  theory: v => { const s = Math.sqrt(1 - v.pf ** 2), Vp = AL.V / S3; return { m: 'E', label: v.mode === 2 ? 'EMF E₀ (line)' : 'E₀', value: v.mode === 2 ? S3 * Math.hypot(Vp * v.pf + v.I * AL.Ra, Vp * s + (v.lag ? -1 : 1) * v.I * XsR) : NaN, unit: 'V', formula: v.mode === 2 ? 'E₀ = √[(V cos φ + I_a R_a)² + (V sin φ ± I_a X_s)²]' : 'Z_s = E₀(phase) / I_sc at the same field current' } },
  meters: [{ k: 'N', label: 'Speed', sym: 'N', unit: 'rpm', dp: 0, ico: 'N' }, { k: 'Vt', label: 'Terminal voltage', sym: 'V', unit: 'V', dp: 1, ico: 'V' }, { k: 'Ia', label: 'Armature current', sym: 'I_a', unit: 'A', dp: 2, ico: 'A' }, { k: 'E', label: 'No-load EMF (line)', sym: 'E₀', unit: 'V', dp: 1, ico: 'E' }, { k: 'reg', label: 'Regulation', sym: 'VR', unit: '%', dp: 2, ico: '%' }],
  cols: [{ k: 'mode', label: 'Test', dp: 0, src: 'in', labels: ['OC', 'SC', 'Load'] }, { k: 'If', label: 'I_f (OC/SC)', unit: 'A', dp: 2, src: 'in' }, { k: 'Ia', label: 'I_a', unit: 'A', dp: 2, src: 'out' }, { k: 'pf', label: 'pf (load)', dp: 1, src: 'in' }, { k: 'lag', label: 'Type', dp: 0, src: 'in', labels: ['lag', 'lead'] }, { k: 'reg', label: 'Regulation', unit: '%', dp: 2, src: 'out' }, { k: 'E', label: 'E₀ measured', unit: 'V', dp: 1, src: 'out' }, { k: 'th', label: 'E₀ theory', unit: 'V', dp: 1, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (_v, rows) => { const of = (m: number) => rows.filter(r => r.in.mode === m); return [
    { title: 'OCC and SCC', x: 'Field current I_f (A)', y: 'E₀ (V)  ·  I_sc × 50 (A)', series: [{ label: 'OCC (model)', color: C.mu, dashed: true, pts: range(0, 1.6, 40).map(i => [i, occ(i)]) }, { label: 'SCC × 50 (model)', color: 'rgba(74,222,128,.5)', dashed: true, pts: [[0, 0], [1.1, AL.kSC * 1.1 * 50]] }, { label: 'OC readings', color: C.or, dots: true, pts: pts(of(0), r => r.in.If, r => r.out.E) }, { label: 'SC readings × 50', color: C.gr, dots: true, pts: pts(of(1), r => r.in.If, r => r.out.Ia * 50) }] },
    { title: 'Regulation vs load current', x: 'Load current I_a (A)', y: 'Regulation (%)', series: [...[[0.8, 0, '0.8 lag', C.re], [1, 0, 'Unity', C.gr], [0.8, 1, '0.8 lead', C.cy]].map(([pf, lag, label, color]) => ({ label: label as string, color: color as string, dashed: true, pts: range(0, 8, 30).map(I => [I, (100 * (abs(alLoad({ pf: pf as number, lag: lag as number }, I)) * S3 - AL.V)) / AL.V] as [number, number]) })), { label: 'Your readings', color: C.or, dots: true, pts: pts(of(2), r => r.in.I, r => r.out.reg) }] },
  ] },
  summary: (v, o) => [['Test', TESTS[v.mode]], ['Z_s at I_f = 1 A', `${f(ZsR)} Ω`], ['X_s', `${f(XsR)} Ω`], [v.mode === 2 ? 'No-load EMF' : v.mode === 1 ? 'Short-circuit current' : 'Open-circuit voltage', v.mode === 1 ? `${f(o.Ia)} A` : `${f(o.E, 1)} V`], ['Regulation', v.mode === 2 ? `${f(o.reg)} %` : 'Use the load test']],
  answers: v => { const s = Math.sqrt(1 - v.pf ** 2), Vp = AL.V / S3, E = Math.hypot(Vp * v.pf + v.I * AL.Ra, Vp * s + (v.lag ? -1 : 1) * v.I * XsR), rg = (100 * (E - Vp)) / Vp; return [
    ans('zs', 'Synchronous impedance Z_s at I_f = 1 A', 'Ω', ZsR, [`E₀(phase) = ${f(occ(1), 1)} / √3 = ${f(occ(1) / S3, 1)} V`, `I_sc = ${AL.kSC} A at I_f = 1 A`, `Z_s = ${f(ZsR)} Ω`]), ans('xs', 'Synchronous reactance X_s', 'Ω', XsR, [`X_s = √(${f(ZsR)}² − ${AL.Ra}²) = ${f(XsR)} Ω`]),
    ans('reg', `Regulation at I_a = ${v.I} A, pf ${v.pf} ${v.lag ? 'leading' : 'lagging'}`, '%', rg, [`V = 415/√3 = ${f(Vp, 1)} V`, `E₀ = √[(${f(Vp * v.pf, 1)} + ${f(v.I * AL.Ra, 1)})² + (${f(Vp * s, 1)} ${v.lag ? '−' : '+'} ${f(v.I * XsR, 1)})²] = ${f(E, 1)} V`, `Regulation = (${f(E, 1)} − ${f(Vp, 1)}) / ${f(Vp, 1)} × 100 = ${f(rg)} %`], 0.04)] },
  checks: rows => [{ label: 'Take at least two OC and two SC readings', ok: rows.filter(r => r.in.mode === 0).length >= 2 && rows.filter(r => r.in.mode === 1).length >= 2 }, { label: 'Load test with lagging and leading power factors', ok: rows.some(r => r.in.mode === 2 && r.in.pf < 1 && !r.in.lag) && rows.some(r => r.in.mode === 2 && r.in.pf < 1 && r.in.lag === 1) }],
  verdict: 'The alternator regulation agrees with the EMF method.',
  warn: v => (v.mode === 1 && AL.kSC * v.If > 9 ? ['The armature current is above its rating. Reduce the field current.'] : []),
  diagram: (v, o, on) => <Board label="Alternator test circuit">
    <Blk x={85} y={140} w={100} h={80} lines={['DC motor', 'prime mover']} c="#4ade80" /><rect x="135" y="134" width="48" height="12" fill="#94a3b8" /><Motor x={230} y={140} r={46} kind="sync" label="Alternator, 1500 rpm" spin={on} />
    <Wire on={on && o.Ia > 0} d="M276 140H330V80H520M330 200H520M330 140V200" /><Meter x={400} y={80} t="A" val={on ? `${f(o.Ia)} A` : undefined} below={false} /><Wire d="M450 80V200" /><Meter x={450} y={140} t="V" /><T x={472} y={166} a="start" s={12.5} c="#fde68a">{on ? `${f(o.Vt, 0)} V` : ''}</T>
    {v.mode === 0 ? <T x={580} y={144} c="#94a3b8">Terminals open</T> : v.mode === 1 ? <><path d="M520 80V200" stroke="#ef4444" strokeWidth="4" /><T x={590} y={144} c="#fca5a5">Shorted</T></> : <><Wire d="M520 80H590V110M520 200H590V170" /><Blk x={590} y={140} w={120} h={60} lines={['3-phase load', `pf ${v.pf} ${v.lag ? 'lead' : 'lag'}`]} c="#ff8a3d" /></>}
    <Wire d="M205 101V50H110" /><Res x={150} y={50} /><T x={80} y={42} s={12} c="#fdba74">{v.mode < 2 ? `I_f = ${v.If} A` : 'Field supply'}</T><T x={400} y={250} s={12.5} c="#94a3b8">{TESTS[v.mode]}</T>
  </Board>,
  model: 'cylindrical-rotor alternator, 5 kVA, 415 V, R_a = 0.9 Ω per phase. The load test uses the synchronous impedance found at rated voltage, as the EMF method does.',
}

/* ═════════ synchronous motor V-curves ═════════ */
const SMt = { V: 415, Xs: 20, Ra: 0.5, loss: 250 }
const smE = (i: number) => (800 * i) / (0.93 + i)
const smRun = (v: Vals, If = v.If) => {
  const Vp = SMt.V / S3, E = smE(If) / S3, Z = cx(SMt.Ra, SMt.Xs), need = (v.P * 1000 + SMt.loss) / 3
  const at = (d: number) => { const e = pol(E, -d), I = div(subC(cx(Vp), e), Z); return { I, Pm: mul(e, conj(I))[0] } }
  const dm = Math.atan2(SMt.Xs, SMt.Ra); if (at(dm).Pm < need) return null
  let lo = -0.1, hi = dm; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (at(m).Pm < need) lo = m; else hi = m }
  const I = at(lo).I, ph = arg(I); return { Ia: abs(I), pf: Math.cos(ph), ph, d: lo * R2D, W: 3 * Vp * I[0], E: E * S3 }
}
const smTh = (v: Vals) => { const Vp = SMt.V / S3, E = smE(v.If) / S3, s = ((v.P * 1000 + SMt.loss) / 3) * SMt.Xs / (Vp * E); return s > 1 ? INF : Math.sqrt(Vp * Vp + E * E - 2 * Vp * E * Math.sqrt(1 - s * s)) / SMt.Xs }
const vcurve: BenchDef = {
  topic: 'sy', name: 'V-curves of a synchronous motor',
  exp: {
    id: 'sy-vcurve', lab: 'machines', level: 'Intermediate', minutes: 35, title: 'V-Curves and Inverted V-Curves of a Synchronous Motor', short: 'V-curves',
    aim: 'To plot the variation of armature current and power factor of a synchronous motor with field current at constant load.',
    theory: [
      'At constant load the power taken by a synchronous motor is constant, so I_a cos φ stays constant. Changing the field current changes only the reactive part of the current.',
      'With low excitation the motor takes a lagging current. With high excitation it takes a leading current. Between the two, at normal excitation, the power factor is unity and the armature current is smallest.',
      'The graph of I_a against I_f has the shape of the letter V. The graph of power factor against I_f is an inverted V.',
      'An over-excited synchronous motor running without load works like a capacitor and is called a synchronous condenser. It is used to improve the power factor of a system.',
    ],
    formulas: ['P_in = √3 V_L I_L cos φ', 'P = (3VE / X_s) sin δ', 'I_a = √(V² + E² − 2VE cos δ) / X_s', 'cos φ = P_in / (√3 V_L I_L)', 'N_s = 120 f / P'],
    procedure: ['Start the motor with the damper winding and apply the field when it is close to synchronous speed.', 'Set the load to 1 kW and the field current to 0.5 A. Record I_a and the wattmeter reading.', 'Increase the field current in steps of 0.2 A up to 2.5 A. The armature current first falls, then rises.', 'Note the field current at which the power factor is unity.', 'Repeat the test at 2 kW and plot both V-curves.'],
    apparatus: [['Three-phase synchronous motor', '3.7 kW, 415 V, 1500 rpm', 'Salient / cylindrical', '1'], ['Brake or DC generator load', '0–4 kW', 'Coupled', '1'], ['Field rheostat', '0–200 Ω, 3 A', 'Wire-wound', '1'], ['Wattmeters', '10 A, 600 V', 'UPF', '2'], ...VA],
    precautions: ['Short the field winding through a resistor while starting.', 'Do not reduce the field current so far that the motor falls out of step.', 'Keep the load constant during each set of readings.'],
    viva: [['Why is a synchronous motor not self-starting?', 'The stator field rotates at synchronous speed and the average starting torque on the stationary rotor is zero.'], ['What is normal excitation?', 'The excitation at which the power factor is unity for the given load.'], ['What is a synchronous condenser?', 'An over-excited synchronous motor on no load, used to supply reactive power.'], ['What is hunting?', 'The oscillation of the rotor about its steady position after a change in load. Damper windings reduce it.'], ['Does the speed change with the load?', 'No. It stays at synchronous speed until the pull-out torque is exceeded.']],
  },
  ctls: [ctl('If', 'Field current (I_f)', 'A', 0.2, 3, 0.05), ctl('P', 'Shaft load', 'kW', 0, 4, 0.5)],
  init: { If: 0.5, P: 1 }, sweep: { k: 'If', label: 'Field current', unit: 'A', span: 1 }, need: 6,
  solve: v => { const r = smRun(v); return r ? { Ia: r2(r.Ia), pf: r.pf, lead: r.ph > 0.03 ? 2 : r.ph < -0.03 ? 0 : 1, d: r.d, W: r2(r.W, 0), E: r.E, N: 1500 } : { Ia: INF, pf: NaN, lead: NaN, d: NaN, W: NaN, E: smE(v.If), N: 0 } },
  theory: v => ({ m: 'Ia', label: 'Armature current I_a', value: smTh(v), unit: 'A', formula: 'I_a = √(V² + E² − 2VE cos δ) / X_s' }),
  tol: 4,
  meters: [{ k: 'N', label: 'Speed', sym: 'N', unit: 'rpm', dp: 0, ico: 'N' }, { k: 'Ia', label: 'Armature current', sym: 'I_a', unit: 'A', dp: 2, ico: 'A' }, { k: 'W', label: 'Input power', sym: 'P_in', unit: 'W', dp: 0, ico: 'W' }, { k: 'pf', label: 'Power factor', sym: 'cos φ', unit: '', dp: 3, ico: 'φ' }, { k: 'E', label: 'Excitation EMF (line)', sym: 'E', unit: 'V', dp: 0, ico: 'E' }, { k: 'd', label: 'Load angle', sym: 'δ', unit: '°', dp: 1, ico: 'δ' }],
  cols: [{ k: 'P', label: 'Load', unit: 'kW', dp: 1, src: 'in' }, { k: 'If', label: 'I_f', unit: 'A', dp: 2, src: 'in' }, { k: 'W', label: 'P_in', unit: 'W', dp: 0, src: 'out' }, { k: 'pf', label: 'cos φ', dp: 3, src: 'out' }, { k: 'lead', label: 'Nature', dp: 0, src: 'out', labels: ['Lagging', 'Unity', 'Leading'] }, { k: 'Ia', label: 'I_a measured', unit: 'A', dp: 2, src: 'out' }, { k: 'th', label: 'I_a theory', unit: 'A', dp: 2, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => { const is = range(0.2, 3, 70), mine = rows.filter(r => r.in.P === v.P), loads = [0, 2, 4].includes(v.P) ? [0, 2, 4] : [0, v.P, 4]; return [
    { title: 'V-curves', x: 'Field current I_f (A)', y: 'Armature current I_a (A)', series: [...loads.map((P, k) => ({ label: `${P} kW`, color: [C.cy, C.gr, C.vi][k], dashed: P !== v.P, pts: is.map(i => [i, smRun({ P, If: i })?.Ia ?? NaN] as [number, number]) })), { label: 'Your readings', color: C.or, dots: true, pts: pts(mine, r => r.in.If, r => r.out.Ia) }] },
    { title: 'Inverted V-curve', x: 'Field current I_f (A)', y: 'Power factor', series: [{ label: `${v.P} kW`, color: C.mu, dashed: true, pts: is.map(i => [i, smRun(v, i)?.pf ?? NaN] as [number, number]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(mine, r => r.in.If, r => r.out.pf) }] },
  ] },
  summary: (v, o) => [['Excitation', o.N ? ['Under-excited', 'Normal', 'Over-excited'][o.lead] : '—'], ['Power factor', o.N ? `${f(o.pf, 3)} ${['lagging', '', 'leading'][o.lead]}` : '—'], ['Armature current', `${f(o.Ia)} A`], ['Load angle', `${f(o.d, 1)}°`], ['Motor', o.N ? 'Running in synchronism' : 'Out of step']],
  answers: v => { const Vp = SMt.V / S3, E = smE(v.If) / S3, P = v.P * 1000 + SMt.loss, s = (P * SMt.Xs) / (3 * Vp * E), r = smRun(v); return [...(s <= 1 ? [ans('d', 'Load angle δ', '°', Math.asin(s) * R2D, [`P = ${f(P, 0)} W (shaft load + 250 W rotational loss), E = ${f(E, 1)} V/phase`, `sin δ = P X_s / (3VE) = ${f(s, 4)}`, `δ = ${f(Math.asin(s) * R2D)}°`], 0.05), ans('ia', 'Armature current I_a', 'A', smTh(v), [`I_a = √(${f(Vp, 1)}² + ${f(E, 1)}² − 2 × ${f(Vp, 1)} × ${f(E, 1)} × cos ${f(Math.asin(s) * R2D, 1)}°) / 20`, `= ${f(smTh(v))} A`])] : []), ...(r ? [ans('pf', 'Power factor from the meter readings', '', r.W / (S3 * SMt.V * r.Ia), [`cos φ = ${f(r.W, 0)} / (√3 × 415 × ${f(r.Ia)}) = ${f(r.W / (S3 * SMt.V * r.Ia), 3)}`])] : []), ans('ns', 'Synchronous speed (4 poles, 50 Hz)', 'rpm', 1500, ['N_s = 120 × 50 / 4 = 1500 rpm'])] },
  checks: rows => [{ label: 'Record lagging and leading power factors', ok: rows.some(r => r.out.lead === 0) && rows.some(r => r.out.lead === 2) }, { label: 'Find normal excitation (power factor above 0.995)', ok: rows.some(r => r.out.pf !== null && r.out.pf > 0.995) }, { label: 'Take readings at two loads', ok: new Set(rows.map(r => r.in.P)).size >= 2 }],
  verdict: 'The V-curves show minimum armature current at unity power factor.',
  warn: (_v, o) => (o.N ? [] : ['The field is too weak for this load: the motor has pulled out of step. Increase I_f or reduce the load.']),
  diagram: (v, o, on) => <Board label="Synchronous motor V-curve test">
    <Src ac x={80} y={140} label="415 V, 3-φ" /><Wire on={on} d="M100 140H410" /><Meter x={165} y={140} t="A" val={on && o.N ? `${f(o.Ia)} A` : undefined} /><Meter x={245} y={140} t="W" val={on && o.N ? `${f(o.W, 0)} W` : undefined} /><Wire d="M320 140V200" /><Meter x={320} y={215} t="V" /><T x={345} y={235} a="start" s={12.5} c="#fde68a">{on ? '415 V' : ''}</T>
    <Motor x={456} y={140} r={46} kind="sync" label="Synchronous motor" spin={on && !!o.N} /><rect x="502" y="134" width="50" height="12" fill="#94a3b8" /><Blk x={605} y={140} w={106} h={70} lines={['Brake load', `${v.P} kW`]} c="#ff8a3d" />
    <Wire d="M435 99V50H540V99" /><Res x={488} y={50} label="" /><T x={488} y={32} s={12} c="#fdba74">{`DC field: I_f = ${v.If} A`}</T><T x={605} y={205} s={12.5} c="#4ade80">{on ? (o.N ? `cos φ = ${f(o.pf)} ${['lag', '', 'lead'][o.lead]}` : 'Out of step') : ''}</T>
  </Board>,
  model: 'cylindrical-rotor motor with X_s = 20 Ω and R_a = 0.5 Ω per phase and 250 W of rotational loss. The theory column ignores R_a.',
}

/* ═════════ single-phase induction motor ═════════ */
const SP = { R1: 8.8, X1: 12.2, R2: 18, X2: 9.27, Xm: 292, Pc: 24, Pf: 13, V: 230, Ns: 1500 }
const spAt = (V: number, s: number) => {
  const m = cx(0, SP.Xm / 2), Zf = div(mul(m, cx(SP.R2 / (2 * s), SP.X2 / 2)), cx(SP.R2 / (2 * s), (SP.X2 + SP.Xm) / 2)), b = SP.R2 / (2 * (2 - s)), Zb = div(mul(m, cx(b, SP.X2 / 2)), cx(b, (SP.X2 + SP.Xm) / 2))
  const Z = add(cx(SP.R1, SP.X1), add(Zf, Zb)), I = div(cx(V), Z), i = abs(I), ws = (2 * PI * SP.Ns) / 60, Te = (i * i * (Zf[0] - Zb[0])) / ws
  return { I: i, Win: V * I[0], pf: Math.cos(arg(I)), Te, Pm: Te * ws * (1 - s), cu: i * i * (SP.R1 + s * Zf[0] + (2 - s) * Zb[0]) }
}
const spShaft = (V: number, s: number) => { const r = spAt(V, s), w = ((2 * PI * SP.Ns) / 60) * (1 - s); return r.Te - (SP.Pc * (V / SP.V) ** 2) / w - (SP.Pf * (1 - s)) / ((2 * PI * SP.Ns) / 60) }
const spRun = (V: number, TL: number) => {
  let sm = 0.01, tm = -1; for (let s = 0.01; s < 0.6; s += 0.005) { const t = spShaft(V, s); if (t > tm) { tm = t; sm = s } }
  if (TL > tm) return null
  let lo = 0.0005, hi = sm; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (spShaft(V, m) < TL) lo = m; else hi = m }
  return { s: lo, tm, ...spAt(V, lo) }
}
const spim: BenchDef = {
  topic: 'sp', name: 'Load test',
  exp: {
    id: 'sp-load', lab: 'machines', level: 'Intermediate', minutes: 35, title: 'Load Test on a Single-Phase Induction Motor', short: '1-φ motor load test',
    aim: 'To conduct a brake test on a capacitor-start single-phase induction motor and to plot its performance curves.',
    theory: [
      'A single-phase winding gives a pulsating field, which can be resolved into two equal fields rotating in opposite directions (double revolving field theory). At standstill their torques cancel, so the motor is not self-starting.',
      'An auxiliary winding with a capacitor in series is used for starting. It gives a current displaced in time, which makes a rotating field. A centrifugal switch disconnects it at about 75 % of full speed.',
      'At a slip s the rotor has a slip s with respect to the forward field and (2 − s) with respect to the backward field. The net torque is the difference between the two.',
      'The output is measured directly with the brake. It can also be found indirectly by subtracting the losses from the input.',
    ],
    formulas: ['T = (S₁ − S₂) × 9.81 × r  N·m', 'P_out = 2πNT / 60', 'P_out = P_in − copper loss − core, friction and windage loss', '% η = P_out / P_in × 100', 's = (N_s − N) / N_s', 'cos φ = P_in / (V I)'],
    procedure: ['Start the motor without load at 230 V, 50 Hz. Record V, I, W and N.', 'Load the brake drum in steps of 0.2 N·m and record the meter readings each time.', 'Continue up to about 1.3 N·m (rated load).', 'Cool the brake drum with water during the test.', 'Calculate the output, slip, power factor and efficiency, and plot the performance curves.'],
    apparatus: [['Capacitor-start induction motor', '0.25 hp, 230 V, 50 Hz, 4-pole', 'Split phase', '1'], ['Brake drum with spring balances', 'r = 0.1 m', 'Belt', '1'], ['Autotransformer', '0–270 V, 8 A', '1-phase', '1'], ['Wattmeter', '5 A, 300 V', 'LPF', '1'], ...VA, TACH],
    precautions: ['Remove the load before starting.', 'Cool the brake drum during the test.', 'Do not run the motor above its rated current for long.'],
    viva: [['Why is a single-phase induction motor not self-starting?', 'Its pulsating field produces two equal and opposite torques at standstill.'], ['What is the purpose of the capacitor?', 'It makes the auxiliary winding current lead the main winding current by nearly 90°, which gives a high starting torque.'], ['What is the function of the centrifugal switch?', 'To disconnect the starting winding at about 75 % of synchronous speed.'], ['Why is its efficiency lower than that of a three-phase motor?', 'The backward field causes additional rotor copper loss and a negative torque.'], ['How is the direction of rotation reversed?', 'By interchanging the connections of either the main or the auxiliary winding.']],
  },
  ctls: [ctl('T', 'Load torque (T)', 'N·m', 0, 2.4, 0.05), pick('V', 'Supply voltage', 'V', [180, 200, 220, 230, 240])],
  init: { T: 0.4, V: 230 }, sweep: { k: 'T', label: 'Load torque', unit: 'N·m', span: 0.8 }, tol: 5,
  solve: v => { const r = spRun(v.V, v.T); if (!r) return { N: 0, I: abs(div(cx(v.V), cx(SP.R1 + SP.R2, SP.X1 + SP.X2))), W: NaN, pf: NaN, s: 100, Po: 0, eta: 0 }; const N = Math.round(SP.Ns * (1 - r.s)), Po = (2 * PI * N * v.T) / 60, W = r2(r.Win, 0); return { N, I: r2(r.I), W, pf: W / (v.V * r2(r.I)), s: (100 * (SP.Ns - N)) / SP.Ns, Po, eta: (100 * Po) / W } },
  theory: (v, o) => { const r = spRun(v.V, v.T); return { m: 'Po', label: 'Output by loss method', value: r ? o.W - r.cu - SP.Pc * (v.V / SP.V) ** 2 - SP.Pf : NaN, unit: 'W', formula: 'P_out = P_in − copper loss − core loss 24(V/230)² W − friction 13 W', floor: 60 } },
  meters: [{ k: 'N', label: 'Speed', sym: 'N', unit: 'rpm', dp: 0, ico: 'N' }, { k: 'I', label: 'Line current', sym: 'I', unit: 'A', dp: 2, ico: 'A' }, { k: 'W', label: 'Input power', sym: 'P_in', unit: 'W', dp: 0, ico: 'W' }, { k: 'Po', label: 'Output (brake)', sym: 'P_out', unit: 'W', dp: 1, ico: 'P' }, { k: 's', label: 'Slip', sym: 's', unit: '%', dp: 2, ico: 's' }, { k: 'pf', label: 'Power factor', sym: 'cos φ', unit: '', dp: 3, ico: 'φ' }, { k: 'eta', label: 'Efficiency', sym: 'η', unit: '%', dp: 1, ico: 'η' }],
  cols: [{ k: 'V', label: 'V', unit: 'V', dp: 0, src: 'in' }, { k: 'T', label: 'T', unit: 'N·m', dp: 2, src: 'in' }, { k: 'I', label: 'I', unit: 'A', dp: 2, src: 'out' }, { k: 'W', label: 'P_in', unit: 'W', dp: 0, src: 'out' }, { k: 'N', label: 'N', unit: 'rpm', dp: 0, src: 'out' }, { k: 'pf', label: 'cos φ', dp: 3, src: 'out' }, { k: 'eta', label: 'η', unit: '%', dp: 1, src: 'out' }, { k: 'Po', label: 'P_out brake', unit: 'W', dp: 1, src: 'out' }, { k: 'th', label: 'P_out by losses', unit: 'W', dp: 1, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => { const Ts = range(0.02, 2.4, 40).map(T => ({ T, r: spRun(v.V, T) })).filter(q => q.r), ss = range(0.005, 1, 120); return [
    { title: 'Performance curves', x: 'Load torque (N·m)', y: 'η (%)  ·  pf × 100  ·  I × 20', series: [{ label: 'Efficiency', color: C.gr, pts: Ts.map(q => [q.T, (100 * q.T * ((2 * PI * SP.Ns) / 60) * (1 - q.r!.s)) / q.r!.Win]) }, { label: 'pf × 100', color: C.cy, pts: Ts.map(q => [q.T, 100 * q.r!.pf]) }, { label: 'I × 20', color: C.vi, pts: Ts.map(q => [q.T, 20 * q.r!.I]) }, { label: 'Your η', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.V === v.V), r => r.in.T, r => r.out.eta) }] },
    { title: 'Torque–slip curve (main winding)', x: 'Slip', y: 'Torque (N·m)', series: [{ label: `${v.V} V`, color: C.cy, pts: ss.map(s => [s, spAt(v.V, s).Te]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.V === v.V && r.out.N > 0), r => r.out.s / 100, r => r.in.T) }], note: 'The torque is zero at standstill (slip = 1): the motor cannot start by itself.' },
    { title: 'Speed vs load torque', x: 'Load torque (N·m)', y: 'Speed (rpm)', series: [{ label: 'Speed', color: C.mu, dashed: true, pts: Ts.map(q => [q.T, SP.Ns * (1 - q.r!.s)]) }, { label: 'Your readings', color: C.or, dots: true, pts: pts(rows.filter(r => r.in.V === v.V), r => r.in.T, r => r.out.N) }] },
  ] },
  summary: (v, o) => [['Motor', o.N ? 'Running' : 'Stalled'], ['Output power', `${f(o.Po, 1)} W`], ['Efficiency', `${f(o.eta, 1)} %`], ['Slip', `${f(o.s)} %`], ['Load compared with rating', `${f((v.T / 1.25) * 100, 0)} %`]],
  answers: (v, o) => [ans('po', 'Output power from the brake', 'W', o.Po, [`P_out = 2π × ${o.N} × ${v.T} / 60 = ${f(o.Po, 1)} W`]), ans('s', 'Slip', '%', o.s, [`s = (1500 − ${o.N}) / 1500 × 100 = ${f(o.s)} %`]), ...(o.N ? [ans('e', 'Efficiency', '%', o.eta, [`η = ${f(o.Po, 1)} / ${f(o.W, 0)} × 100 = ${f(o.eta, 1)} %`]), ans('pf', 'Power factor', '', o.pf, [`cos φ = ${f(o.W, 0)} / (${v.V} × ${f(o.I)}) = ${f(o.pf, 3)}`])] : [])],
  checks: rows => [{ label: 'Load the motor to at least 1.2 N·m', ok: rows.some(r => r.in.T >= 1.2 && r.out.N > 0) }],
  verdict: 'The brake output agrees with the loss method.',
  warn: (v, o) => (!o.N ? ['The load torque is more than the motor can give: it has stalled. Reduce the load at once.'] : o.I > 2.2 ? ['The current is above the rated value of about 2 A.'] : []),
  diagram: (v, o, on) => <Board label="Single-phase induction motor brake test">
    <Src ac x={75} y={150} val={`${v.V} V, 50 Hz`} /><Wire on={on} d="M75 130V80H420V104M420 196V235H75V170" /><Meter x={150} y={80} t="A" val={on ? `${f(o.I)} A` : undefined} below={false} /><Meter x={230} y={80} t="W" val={on ? `${f(o.W, 0)} W` : undefined} below={false} /><Wire d="M300 80V235" /><Meter x={300} y={158} t="V" /><T x={322} y={186} a="start" s={12.5} c="#fde68a">{on ? `${v.V} V` : ''}</T><Dot x={300} y={80} /><Dot x={300} y={235} />
    <Motor x={440} y={150} r={46} label="Capacitor-start motor" spin={on && !!o.N} /><rect x="486" y="144" width="48" height="12" fill="#94a3b8" /><circle cx="570" cy="150" r="36" fill="#475569" stroke="#cbd5e1" strokeWidth="3" /><path d="M534 150V62M606 150V62" stroke="#fdba74" strokeWidth="4" /><Blk x={534} y={48} w={34} h={26} lines={['S₁']} /><Blk x={606} y={48} w={34} h={26} lines={['S₂']} />
    <T x={570} y={154}>Brake</T><T x={650} y={130} c="#4ade80" s={12.5}>{on ? `${o.N} rpm` : ''}</T><T x={650} y={170} c="#fdba74" s={12.5}>{`${v.T} N·m`}</T>
  </Board>,
  model: 'double revolving field equivalent circuit of a 0.25 hp, 4-pole motor; friction varies with speed and the core loss is taken as an extra load on the shaft.',
}

/* ═════════ universal motor ═════════ */
const UM = { R: 10, X: 40, c: 0.24, Is: 3, Tf: 0.02, V: 230 }
const umK = (i: number) => (UM.c * i) / (1 + i / UM.Is)
const umRun = (v: Vals, TL = v.T, ac = v.ac) => {
  const need = TL + UM.Tf; let lo = 0.001, hi = 20; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (umK(m) * m < need) lo = m; else hi = m }
  const I = lo, E = ac ? Math.sqrt(Math.max(0, v.V ** 2 - (I * UM.X) ** 2)) - I * UM.R : v.V - I * UM.R, w = E / umK(I)
  return E <= 0 ? null : { I, E, w, N: (w * 60) / (2 * PI), pf: ac ? (E + I * UM.R) / v.V : 1 }
}
const univ: BenchDef = {
  topic: 'um', name: 'Load test on AC and DC',
  exp: {
    id: 'um-load', lab: 'machines', level: 'Beginner', minutes: 30, title: 'Load Test on a Universal Motor (AC and DC Supply)', short: 'Universal motor',
    aim: 'To conduct a load test on a universal motor with AC and DC supplies and to compare the speed–torque characteristics.',
    theory: [
      'A universal motor is a series motor built to run on either AC or DC. The field and armature carry the same current, so both reverse together on AC and the torque stays in one direction.',
      'Its torque is nearly proportional to the square of the current at light load, and its speed falls sharply as the load increases (series characteristic).',
      'On AC the winding reactance causes an additional voltage drop, so for the same torque the speed is lower than on DC and the power factor is below unity.',
      'At no load the speed becomes dangerously high, so the motor is always connected to its load. It is used in mixers, drills and vacuum cleaners.',
    ],
    formulas: ['DC:  E = V − I(R_a + R_se)', 'AC:  V² = (E + IR)² + (IX)²', 'P_out = 2πNT / 60', 'P_out = P_in − I²R − friction loss', '% η = P_out / P_in × 100'],
    procedure: ['Connect the motor to the DC supply at 230 V with a load of 0.2 N·m. Record the current and speed.', 'Increase the load in steps of 0.1 N·m and record each reading.', 'Change to the AC supply and repeat the same loads.', 'Compare the speed, power factor and efficiency on the two supplies.', 'Plot the speed–torque curves for both on the same graph.'],
    apparatus: [['Universal motor', '230 V AC/DC, 300 W', 'Series', '1'], ['Brake drum / eddy current load', '0–1 N·m', '—', '1'], ['Rectifier and autotransformer', '0–270 V, 5 A', 'AC/DC', '1'], ['Wattmeter', '5 A, 300 V', 'UPF', '1'], ...VA, TACH],
    precautions: ['Never run the motor without load.', 'Check the brushes and commutator before starting.', 'Keep away from the rotating brake drum: the speed is very high.'],
    viva: [['Why does the motor run in the same direction on AC?', 'The field flux and the armature current reverse together, so their product, the torque, keeps the same sign.'], ['Why is the speed lower on AC?', 'Part of the supply voltage is lost across the winding reactance, so the back EMF is smaller.'], ['Why must it not run without load?', 'With very small current the flux is weak and the speed rises to a dangerous value.'], ['How can the direction of rotation be reversed?', 'By reversing the connections of either the field or the armature, but not both.'], ['Why is the core laminated?', 'To reduce the eddy current loss caused by the alternating flux.']],
  },
  ctls: [choice('ac', 'Supply', ['DC', 'AC, 50 Hz']), ctl('T', 'Load torque (T)', 'N·m', 0.05, 1, 0.05), pick('V', 'Supply voltage', 'V', [110, 150, 200, 230])],
  init: { ac: 0, T: 0.3, V: 230 }, sweep: { k: 'T', label: 'Load torque', unit: 'N·m', span: 0.4 },
  solve: v => { const r = umRun(v); if (!r) return { N: 0, I: v.ac ? v.V / Math.hypot(UM.R, UM.X) : v.V / UM.R, W: NaN, Po: 0, pf: NaN, eta: 0, E: NaN }; const N = Math.round(r.N), I = r2(r.I), W = r2(v.V * r.I * r.pf, 1), Po = (2 * PI * N * v.T) / 60; return { N, I, W, Po, pf: r.pf, eta: (100 * Po) / W, E: r.E } },
  theory: (_v, o) => ({ m: 'Po', label: 'Output by loss method', value: o.N ? o.W - o.I ** 2 * UM.R - UM.Tf * ((2 * PI * o.N) / 60) : NaN, unit: 'W', formula: 'P_out = P_in − I²R − friction loss (0.02 N·m × ω)' }),
  meters: [{ k: 'N', label: 'Speed', sym: 'N', unit: 'rpm', dp: 0, ico: 'N' }, { k: 'I', label: 'Current', sym: 'I', unit: 'A', dp: 2, ico: 'A' }, { k: 'W', label: 'Input power', sym: 'P_in', unit: 'W', dp: 1, ico: 'W' }, { k: 'Po', label: 'Output (brake)', sym: 'P_out', unit: 'W', dp: 1, ico: 'P' }, { k: 'pf', label: 'Power factor', sym: 'cos φ', unit: '', dp: 3, ico: 'φ' }, { k: 'eta', label: 'Efficiency', sym: 'η', unit: '%', dp: 1, ico: 'η' }],
  cols: [{ k: 'ac', label: 'Supply', dp: 0, src: 'in', labels: ['DC', 'AC'] }, { k: 'T', label: 'T', unit: 'N·m', dp: 2, src: 'in' }, { k: 'I', label: 'I', unit: 'A', dp: 2, src: 'out' }, { k: 'N', label: 'N', unit: 'rpm', dp: 0, src: 'out' }, { k: 'W', label: 'P_in', unit: 'W', dp: 1, src: 'out' }, { k: 'eta', label: 'η', unit: '%', dp: 1, src: 'out' }, { k: 'Po', label: 'P_out brake', unit: 'W', dp: 1, src: 'out' }, { k: 'th', label: 'P_out by losses', unit: 'W', dp: 1, src: 'out', derived: true }, { k: 'err', label: 'Error', unit: '%', dp: 2, src: 'out', derived: true }],
  graphs: (v, rows) => { const Ts = range(0.1, 1, 50), mk = (g: (r: NonNullable<ReturnType<typeof umRun>>, T: number) => number, ac: number) => Ts.map(T => { const r = umRun(v, T, ac); return [T, r ? g(r, T) : NaN] as [number, number] }), my = (ac: number, k: string) => pts(rows.filter(r => r.in.ac === ac && r.in.V === v.V), r => r.in.T, r => r.out[k]); return [
    { title: 'Speed–torque characteristics', x: 'Torque (N·m)', y: 'Speed (rpm)', series: [{ label: 'DC', color: C.cy, dashed: true, pts: mk(r => r.N, 0) }, { label: 'AC', color: C.re, dashed: true, pts: mk(r => r.N, 1) }, { label: 'DC readings', color: C.gr, dots: true, pts: my(0, 'N') }, { label: 'AC readings', color: C.or, dots: true, pts: my(1, 'N') }] },
    { title: 'Efficiency vs torque', x: 'Torque (N·m)', y: 'η (%)', series: [{ label: 'DC', color: C.cy, dashed: true, pts: mk((r, T) => (100 * r.w * T) / (v.V * r.I * r.pf), 0) }, { label: 'AC', color: C.re, dashed: true, pts: mk((r, T) => (100 * r.w * T) / (v.V * r.I * r.pf), 1) }, { label: 'Your readings', color: C.or, dots: true, pts: my(v.ac, 'eta') }] },
    { title: 'Current vs torque', x: 'Torque (N·m)', y: 'Current (A)', series: [{ label: 'Current', color: C.vi, dashed: true, pts: mk(r => r.I, v.ac) }, { label: 'Your readings', color: C.or, dots: true, pts: my(v.ac, 'I') }] },
  ] },
  summary: (v, o) => [['Supply', `${v.V} V ${v.ac ? 'AC' : 'DC'}`], ['Speed', `${f(o.N, 0)} rpm`], ['Output power', `${f(o.Po, 1)} W`], ['Power factor', v.ac ? f(o.pf, 3) : 'Not applicable'], ['Efficiency', `${f(o.eta, 1)} %`]],
  answers: (v, o) => [ans('po', 'Output power from the brake', 'W', o.Po, [`P_out = 2π × ${o.N} × ${v.T} / 60 = ${f(o.Po, 1)} W`]), ...(o.N ? [ans('e', 'Efficiency', '%', o.eta, [`η = ${f(o.Po, 1)} / ${f(o.W, 1)} × 100 = ${f(o.eta, 1)} %`]), ans('eb', 'Back EMF', 'V', o.E, v.ac ? [`E = √(V² − (IX)²) − IR = √(${v.V}² − (${f(o.I)} × 40)²) − ${f(o.I)} × 10`, `= ${f(o.E, 1)} V`] : [`E = V − IR = ${v.V} − ${f(o.I)} × 10 = ${f(o.E, 1)} V`])] : [])],
  checks: rows => [{ label: 'Test the motor on both DC and AC', ok: new Set(rows.map(r => r.in.ac)).size >= 2 }],
  verdict: 'The universal motor has a series characteristic on both supplies.',
  warn: (_v, o) => (!o.N ? ['The motor cannot drive this load at this voltage and has stalled.'] : o.N > 14000 ? ['The speed is dangerously high. Never run a universal motor with so little load.'] : []),
  diagram: (v, o, on) => <Board label="Universal motor load test">
    <Src ac={!!v.ac} x={80} y={150} val={`${v.V} V ${v.ac ? 'AC' : 'DC'}`} /><Wire on={on} d="M80 130V80H450V104M450 196V235H80V170" /><Meter x={150} y={80} t="A" val={on ? `${f(o.I)} A` : undefined} below={false} /><Meter x={230} y={80} t="W" val={on ? `${f(o.W, 0)} W` : undefined} below={false} /><path d="M310 80a7 9 0 0 1 14 0a7 9 0 0 1 14 0a7 9 0 0 1 14 0a7 9 0 0 1 14 0" fill="#0d1a33" stroke="#4ade80" strokeWidth="2.6" /><T x={338} y={58} c="#86efac" s={12.5}>Series field</T>
    <Motor x={450} y={150} r={46} kind="dc" label="Armature" spin={on && !!o.N} period={Math.max(0.25, Math.min(2, 4000 / Math.max(1, o.N)))} /><rect x="496" y="144" width="50" height="12" fill="#94a3b8" /><Blk x={600} y={150} w={108} h={74} lines={['Brake', `${v.T} N·m`]} c="#ff8a3d" /><T x={600} y={216} c="#4ade80">{on ? `${f(o.N, 0)} rpm` : ''}</T><Ground x={250} y={235} />
  </Board>,
  model: 'series motor with R = 10 Ω, X = 40 Ω (50 Hz), magnetic saturation and constant friction torque; core loss and brush drop are ignored.',
}

export const MACHINES_X: BenchDef[] = [syn, vcurve, spim, univ]
