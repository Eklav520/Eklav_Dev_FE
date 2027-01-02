/* "How it works": for every experiment, what happens after the supply is switched on, one step at a time.
   Each step points at a part of the diagram (box = x, y, width, height in the diagram's own units) and
   quotes the values of the present run, so the text changes when the student moves a slider. */
import { INF, fmt as f } from './bench/core'

export interface HowStep { t: string; d: string; box: [number, number, number, number] }
type N = Record<string, number>
/** v = what the student has set, m = what the instruments show, mode = selected circuit or connection */
type Make = (v: N, m: N, mode: string) => HowStep[]
const s = (t: string, box: HowStep['box'], d: string): HowStep => ({ t, d, box })
const ohm = (k: number) => (k < 1 ? `${+(k * 1000).toFixed(0)} Ω` : `${+k.toFixed(2)} kΩ`)

/* ═════════ circuits (values in V, mA, kΩ) ═════════ */
const equiv = (norton: boolean): Make => (v, m, mode) => {
  const same = s('Compare with the original circuit', [25, 25, 450, 262], 'If both equivalent values are right, the load current is the same as in the original circuit. The load cannot tell the two circuits apart.')
  if (mode !== 'orig') return norton ? [
    s('The current source starts', [506, 100, 90, 150], `The Norton source pushes a constant ${f(v.In)} mA upwards, whatever the load is.`),
    s('The current divides at the top node', [585, 52, 75, 225], `Part of it returns through R_N = ${ohm(v.Rn)}. This part never reaches the load.`),
    s('The rest reaches the load', [650, 45, 100, 230], `By the current-divider rule the load receives I_L = ${f(m.IL, 3)} mA.`), same,
  ] : [
    s('The Thevenin source starts', [506, 100, 120, 150], `V_th = ${f(v.Vt)} V drives the equivalent circuit.`),
    s('Current passes through R_th', [555, 45, 95, 70], `R_th = ${ohm(v.Rt)} stands for all the resistance of the original network. Some voltage is lost in it.`),
    s('The load gets the rest', [650, 45, 100, 230], `The load current is I_L = V_th / (R_th + R_L) = ${f(m.IL, 3)} mA.`), same,
  ]
  const a = [
    s('The supply is switched on', [10, 75, 90, 175], `V_s = ${f(v.Vs, 1)} V is applied. Current leaves the + terminal and flows towards R₁.`),
    s('R₁ drops part of the voltage', [105, 22, 130, 65], `All of the source current passes through R₁ = ${ohm(v.R1)}, so some voltage is lost before node A.`),
  ]
  if (v.load === 1) return [...a,
    s('The load is removed', [392, 45, 105, 235], `No current can flow in the open branch. The full voltage of node A appears across A–B: V_oc = ${f(m.VAB, 3)} V.`),
    s('What this gives us', [240, 40, 155, 245], 'This open-circuit voltage is the voltage across R₂. It is the Thevenin voltage V_th.')]
  if (v.load === 2) return [...a,
    s('A and B are shorted', [392, 45, 90, 235], `The wire has no resistance, so the current takes that path and R₂ gets nothing. I_sc = ${f(m.IL, 3)} mA.`),
    s('What this gives us', [240, 40, 242, 245], 'This is the Norton current I_N. The equivalent resistance is then V_oc / I_sc.')]
  return [...a,
    s('The current divides at node A', [240, 40, 160, 245], `One part returns through R₂ = ${ohm(v.R2)}. The other part goes to the load.`),
    s('The load receives its share', [385, 45, 115, 235], `I_L = ${f(m.IL, 3)} mA flows in R₃ = ${ohm(v.R3)} and V_AB = ${f(m.VAB, 3)} V appears across it.`),
    s('The loop is complete', [50, 250, 365, 46], 'Both branch currents join at B and return to the − terminal. The ground fixes this line as 0 V.'),
  ]
}
const CIRCUITS: Record<string, Make> = {
  'ck-kvl': (v, m) => [
    s('The supply is switched on', [5, 100, 100, 175], `The source pushes current out of its + terminal with V_s = ${f(v.Vs, 1)} V. Nothing flows until the loop is closed.`),
    s('One current enters the circuit', [115, 35, 220, 65], `A₁ reads I₁ = ${f(m.I1)} mA. R₁ = ${ohm(v.R1)} carries all of it, so it drops V₁ = ${f(m.V1)} V.`),
    s('The current splits at node N', [355, 35, 270, 65], `KCL: what enters N must leave it. I₁ = I₂ + I₃, that is ${f(m.I1)} = ${f(m.I2)} + ${f(m.I3)} mA.`),
    s('Both branches see the same voltage', [320, 90, 370, 190], `R₂ and R₃ are in parallel, so each has V₂ = ${f(m.V2)} V. The smaller resistance takes the larger current.`),
    s('The currents join and return', [55, 262, 560, 36], `KVL: the rise in the source equals the drops around the loop. ${f(v.Vs, 1)} V = ${f(m.V1)} + ${f(m.V2)} V.`),
  ],
  'ck-thevenin': equiv(false), 'ck-norton': equiv(true),
  'ck-super': (v, m, mode) => [
    mode === 'v2' ? s('V₁ is switched off', [5, 75, 110, 185], 'V₁ is replaced by a wire (a short circuit), because an ideal voltage source has no resistance.') : s('V₁ drives the circuit', [5, 75, 110, 185], `V₁ = ${f(v.V1, 1)} V sends current through R₁ towards node N.`),
    mode === 'v1' ? s('V₂ is switched off', [645, 75, 110, 185], 'V₂ is replaced by a wire. Its effect will be measured separately.') : s('V₂ drives the circuit', [645, 75, 110, 185], `V₂ = ${f(v.V2, 1)} V sends current through R₂ towards node N.`),
    s('The currents meet at node N', [200, 35, 360, 130], `I₁ = ${f(m.I1, 3)} mA and I₂ = ${f(m.I2, 3)} mA meet here. A minus sign means the current really flows the other way.`),
    s('R₃ carries the sum', [335, 70, 170, 200], `I₃ = ${f(m.I3, 3)} mA flows in R₃ and gives V₃ = ${f(m.V3, 3)} V.`),
    s('Why superposition works', [30, 30, 700, 255], 'Resistors are linear. So the current with both sources equals the sum of the currents that each source gives alone.'),
  ],
  'ck-mpt': (v, m) => [
    s('The source starts', [28, 30, 270, 250], `V_s = ${f(v.Vs, 1)} V acts behind its internal resistance R_s = ${ohm(v.Rs)}.`),
    s('Some voltage is lost inside', [125, 22, 145, 65], `The load current I_L = ${f(m.IL, 3)} mA also flows in R_s, and this power is wasted as heat.`),
    s('The load gets the rest', [525, 75, 225, 170], `V_L = ${f(m.VL, 3)} V and P_L = ${f(m.PL, 3)} mW in R_L = ${f(v.RL, 1)} kΩ.`),
    s('Where is the maximum?', [500, 75, 250, 220], Math.abs(v.RL - v.Rs) < 0.051 ? 'R_L equals R_s, so the load power is at its maximum and the efficiency is 50 %.' : v.RL < v.Rs ? 'R_L is below R_s: the current is high but the voltage is low. Increase R_L to get more power.' : 'R_L is above R_s: the voltage is high but the current is low. Decrease R_L to get more power.'),
  ],
  'ck-rlc': (v, m) => [
    s('The AC source starts', [35, 95, 180, 140], `V = ${f(v.V, 1)} V at ${v.f} Hz. The voltage changes direction ${2 * v.f} times every second.`),
    s('One current flows in all parts', [105, 25, 80, 70], `R, L and C are in series, so the same I = ${f(m.I)} mA flows in each of them.`),
    s('The resistor', [180, 15, 140, 105], `V_R = ${f(m.VR)} V. It is in step with the current.`),
    s('The inductor', [320, 15, 160, 105], `V_L = ${f(m.VL)} V. The coil opposes the change of current, so its voltage is 90° ahead of the current.`),
    s('The capacitor', [480, 15, 150, 105], `V_C = ${f(m.VC)} V. It has to charge first, so its voltage is 90° behind the current.`),
    s('The voltages add as phasors', [180, 15, 455, 195], `V_L and V_C oppose each other. ${Math.abs(m.VL - m.VC) < 0.02 * Math.max(m.VL, m.VC) ? 'They cancel, so the circuit is at resonance.' : m.VL > m.VC ? 'V_L is larger, so the circuit is inductive and the current lags.' : 'V_C is larger, so the circuit is capacitive and the current leads.'} Z = ${f(m.Z, 1)} Ω.`),
  ],
  'ck-acpower': (v, m) => [
    s('The mains supply is switched on', [25, 95, 130, 140], '230 V, 50 Hz is applied to an inductive load such as a motor.'),
    s('The load draws a lagging current', [515, 50, 190, 215], `I_L = ${f(m.IL, 3)} A. The coil needs reactive power for its magnetic field, so this current lags the voltage.`),
    s('The wattmeter reads only real power', [180, 15, 95, 75], `P = ${f(m.P, 1)} W is used up in the resistance. Reactive power moves back and forth and does no work.`),
    v.C > 0 ? s('The capacitor helps', [290, 50, 150, 215], `It takes a leading current I_C = ${f(m.IC, 3)} A, which supplies the coil locally. The source has less to deliver.`) : s('No capacitor yet', [290, 50, 150, 215], 'The source must supply all of the reactive power. Add capacitance to see the supply current fall.'),
    s('Result at the supply', [90, 15, 205, 160], `Supply current I = ${f(m.I, 3)} A and power factor ${f(m.pf, 3)}.`),
  ],
  'ck-res': (v, m, mode) => mode === 'series' ? [
    s('The signal generator starts', [35, 95, 180, 140], `It applies ${f(v.V, 1)} V at ${v.f} Hz.`),
    s('L and C act against each other', [320, 22, 310, 80], 'When the frequency rises, the reactance of L rises and that of C falls. Their voltages are always opposite.'),
    s('What is left limits the current', [105, 22, 215, 80], `The total impedance is Z = ${f(m.Z, 1)} Ω, so I = ${f(m.I)} mA.`),
    s('Resonance', [265, 178, 270, 36], 'At f₀ the two reactances are equal and cancel. Only R is left, so the current is at its maximum.'),
  ] : [
    s('The signal generator starts', [35, 95, 180, 140], `It applies ${f(v.V, 1)} V at ${v.f} Hz to three branches in parallel.`),
    s('R takes an in-phase current', [325, 55, 115, 210], 'This current does real work and does not depend on the frequency.'),
    s('L and C exchange energy', [455, 55, 245, 210], 'The coil current lags and the capacitor current leads, so they flow in opposite directions at every instant.'),
    s('The ammeter shows the difference', [175, 25, 100, 70], `The source supplies only I = ${f(m.I)} mA, and Z = ${f(m.Z, 1)} Ω.`),
    s('Resonance', [215, 272, 370, 27], 'At f₀ the currents of L and C are equal and cancel. The source current is then at its minimum.'),
  ],
  'ck-trans': (v, m, mode) => [
    s('The switch closes at t = 0', [110, 22, 100, 75], `The full ${f(v.Vs, 1)} V reaches the circuit at once. Before this, everything was at zero.`),
    mode === 'rc' ? s('The empty capacitor starts to charge', [560, 55, 170, 210], 'An empty capacitor behaves like a short circuit at first. The current starts at its highest value, V_s / R.')
      : mode === 'rl' ? s('The coil resists the sudden change', [560, 55, 170, 210], 'The coil behaves like an open circuit at first. Its current starts from zero and the full voltage is across it.')
        : s('The coil and the capacitor respond', [330, 15, 410, 250], 'The coil stops the current from jumping, and the capacitor starts empty. Energy then moves between them.'),
    s(`At t = ${f(v.t, 1)} ms`, [195, 15, 150, 105], `The current is i = ${f(m.i, 3)} mA and the resistor has v_R = ${f(m.vr, 3)} V across it.`),
    s(mode === 'rl' ? 'The coil voltage dies away' : 'The capacitor voltage builds up', [560, 55, 170, 210], `At this instant ${mode === 'rl' ? 'v_L' : 'v_C'} = ${f(m.vc, 3)} V. ${mode === 'rlc' ? 'With low resistance it overshoots and rings before it settles.' : 'In each time constant τ it covers 63.2 % of the remaining way.'}`),
    s('Steady state', [30, 15, 710, 255], mode === 'rl' ? 'After about 5τ the coil is just a wire: the current is V_s / R and v_L is zero.' : 'After a long time the capacitor is charged to V_s and the current stops.'),
  ],
}

/* ═════════ machines on the wired rig (760 × 400) ═════════ */
const SUP: HowStep['box'] = [14, 146, 128, 222], MOT: HowStep['box'] = [146, 126, 346, 244], MET: HowStep['box'] = [146, 4, 604, 84]
const RIG: Record<string, Make> = {
  'im-noload': (v, m) => [
    s('The supply voltage is raised', SUP, `The autotransformer raises the 3-phase voltage slowly (now ${f(m.V, 0)} V). Starting at a low voltage keeps the starting current small.`),
    s('A rotating magnetic field forms', MOT, `The three stator currents are 120° apart, so their fields add up to one field that turns at ${v.freq * 30} rpm.`),
    s('The rotor starts to turn', MOT, 'The field cuts the rotor bars and induces a current in them. The force on these bars pulls the rotor along with the field.'),
    s('It runs just below the field speed', MOT, `N = ${f(m.N, 0)} rpm. With no load only friction has to be overcome, so the slip is very small.`),
    s('What the meters show', MET, `I₀ = ${f(m.I)} A is mostly magnetising current. W₁ + W₂ = ${f((m.W1 || 0) + (m.W2 || 0), 0)} W is the iron, friction and small copper loss.`),
  ],
  'im-blocked': (_v, m) => [
    s('The rotor is locked', MOT, 'The shaft is held so that it cannot turn. The motor now behaves like a transformer with a shorted secondary.'),
    s('The voltage is raised slowly', SUP, `Only ${f(m.V, 0)} V is applied. The full voltage would give a current many times the rated value.`),
    s('A large current flows', MOT, `The slip is 1, so the full induced voltage acts in the rotor. I_sc = ${f(m.I)} A.`),
    s('What the meters show', MET, `W₁ + W₂ = ${f((m.W1 || 0) + (m.W2 || 0), 0)} W is almost all copper loss, because the voltage and the core flux are low.`),
  ],
  'im-load': (v, m) => [
    s('The supply is switched on', SUP, `${f(m.V, 0)} V, 3-phase is applied and the stator field turns at ${v.freq * 30} rpm.`),
    s('The motor runs up to speed', MOT, 'The starting current is high because the rotor is standing still. It falls as the rotor speeds up.'),
    s('The dynamometer loads the shaft', [586, 168, 170, 200], `The load torque is ${f(m.T, 1)} N·m and the rotor runs at N = ${f(m.N, 0)} rpm. ${m.T > 0 ? '' : 'Raise the load torque to see it slow down.'}`),
    s('More slip gives more torque', MOT, 'A slower rotor is cut faster by the field. Its current rises until the motor torque equals the load torque.'),
    s('The meters follow the load', MET, `I_L = ${f(m.I)} A and the input is ${f((m.W1 || 0) + (m.W2 || 0), 0)} W.`),
  ],
  'dc-load': (_v, m) => [
    s('The DC supply is switched on', SUP, `${f(m.V, 0)} V is applied to the field and, through the starter, to the armature.`),
    s('The starter limits the first current', [148, 244, 116, 112], 'At standstill there is no back EMF. Without the starter resistance a very high current would flow and could burn the armature.'),
    s('The field makes the flux', [198, 100, 112, 62], `The field current I_f = ${f(m.If, 3)} A sets up a steady magnetic flux.`),
    s('The armature turns', [262, 150, 252, 220], `A current in a magnetic field feels a force (F = B I L). As the speed rises, the back EMF rises and reduces the current. N = ${f(m.N, 0)} rpm.`),
    s('The brake loads the motor', [596, 80, 140, 262], `S₁ − S₂ = ${f((m.S1 || 0) - (m.S2 || 0))} kg and I_L = ${f(m.IL)} A. More load needs more torque, so the line current rises.`),
  ],
  'dc-speed': (v, m) => [
    s('The DC supply is switched on', SUP, `${f(m.V, 0)} V feeds the field circuit and the armature circuit.`),
    s('The field makes the flux', [198, 100, 112, 62], `I_f = ${f(m.If, 3)} A. Adding field resistance weakens the flux.`),
    s('The armature gets its voltage', [148, 100, 162, 262], `V_a = ${f(m.Va, 1)} V reaches the armature after the drop in the armature rheostat (${v.armR} Ω).`),
    s('The speed settles', [262, 150, 252, 220], `N = ${f(m.N, 0)} rpm. The motor speeds up until its back EMF almost equals V_a, because N is proportional to E_b / φ.`),
    s('Two ways to change the speed', [148, 100, 366, 270], 'Lower the armature voltage to go below the rated speed. Weaken the field to go above it.'),
  ],
  'tf-oc': (_v, m) => [
    s('Voltage is applied to the LV side', SUP, `${f(m.V, 1)} V reaches the low-voltage winding. The HV side is left open.`),
    s('The core is magnetised', [272, 138, 252, 230], 'The alternating current sets up an alternating flux in the iron core.'),
    s('EMF appears in the other winding', [440, 138, 230, 230], `The same flux links both windings, so V_HV = ${f(m.V2, 1)} V is induced. No current flows there.`),
    s('What the meters show', MET, `I₀ = ${f(m.I, 3)} A is very small, so the copper loss is negligible. W₀ = ${f(m.W, 1)} W is the iron loss.`),
  ],
  'tf-sc': (_v, m) => [
    s('The LV winding is shorted', [272, 138, 400, 230], 'The LV terminals are joined by a thick wire.'),
    s('A small voltage is enough', SUP, `Only ${f(m.V)} V is applied to the HV side. Even this drives a large current.`),
    s('A large current flows', [272, 138, 252, 230], `I_sc = ${f(m.I)} A. Only the winding resistance and leakage reactance limit it.`),
    s('What the meters show', MET, `The flux is very low, so the iron loss is negligible. W_sc = ${f(m.W, 1)} W is the copper loss.`),
  ],
  'tf-load': (_v, m) => [
    s('The primary is energised', SUP, `V₁ = ${f(m.V1, 1)} V sets up the alternating flux in the core.`),
    s('The flux reaches the secondary', [272, 138, 252, 230], `It induces V₂ = ${f(m.V2, 1)} V in the secondary winding.`),
    m.I2 > 0.01 ? s('The load draws current', [554, 210, 200, 158], `I₂ = ${f(m.I2)} A flows in the load bank and takes W₂ = ${f(m.W2, 0)} W.`) : s('There is no load yet', [554, 210, 200, 158], 'Raise the load bank to see the secondary current flow.'),
    s('The primary answers', [272, 138, 252, 230], `The secondary current tries to reduce the flux. The primary draws I₁ = ${f(m.I1)} A to keep it constant.`),
    s('The difference is the loss', MET, `Input ${f(m.W1, 0)} W − output ${f(m.W2, 0)} W = ${f((m.W1 || 0) - (m.W2 || 0), 0)} W of iron and copper loss.`),
  ],
}

/* ═════════ machines on the guided bench (720 × 290) ═════════ */
const MACHX: Record<string, Make> = {
  'sy-reg': (v, m) => [
    s('The prime mover turns the shaft', [25, 90, 170, 100], `The DC motor drives the alternator at ${f(m.N, 0)} rpm, so its frequency stays at 50 Hz.`),
    s('The field is switched on', [30, 24, 200, 50], `DC flows in the rotor winding${v.mode < 2 ? ` (I_f = ${v.If} A)` : ''} and turns the rotor into an electromagnet.`),
    s('EMF is induced in the stator', [178, 85, 104, 130], 'The turning rotor field cuts the stator conductors. Three EMFs appear, 120° apart.'),
    v.mode === 0 ? s('Terminals are open', [430, 65, 220, 150], `No current flows, so the voltmeter reads the full EMF: ${f(m.Vt, 1)} V. More field current gives more voltage until the iron saturates.`)
      : v.mode === 1 ? s('Terminals are shorted', [370, 40, 290, 175], `The whole EMF is used up inside the machine. I_a = ${f(m.Ia)} A is limited only by the synchronous impedance.`)
        : s('The load draws current', [370, 40, 290, 175], `I_a = ${f(m.Ia)} A flows. The drop in Z_s ${m.reg >= 0 ? 'lowers' : 'raises'} the terminal voltage to ${f(m.Vt, 1)} V: regulation ${f(m.reg)} %.`),
  ],
  'sy-vcurve': (v, m) => m.N ? [
    s('3-phase supply is switched on', [25, 95, 110, 95], '415 V makes a stator field that turns at 1500 rpm.'),
    s('The motor is brought up to speed', [400, 88, 112, 130], 'A synchronous motor cannot start by itself. Damper bars first run it up like an induction motor.'),
    s('The DC field locks the rotor', [425, 20, 130, 80], `With I_f = ${v.If} A the rotor poles lock on to the stator field. The speed is now exactly ${f(m.N, 0)} rpm.`),
    s('The load pulls the rotor back a little', [545, 100, 130, 80], `The rotor stays locked but lags by the load angle δ = ${f(m.d, 1)}°. It does not slow down.`),
    s('The field sets the power factor', [140, 110, 130, 75], `I_a = ${f(m.Ia)} A at cos φ = ${f(m.pf, 3)} ${['lagging (under-excited)', '(normal excitation)', 'leading (over-excited)'][m.lead] || ''}.`),
  ] : [
    s('3-phase supply is switched on', [25, 95, 110, 95], 'The stator field turns at 1500 rpm.'),
    s('The field is too weak for this load', [425, 20, 130, 80], `I_f = ${v.If} A cannot hold the rotor at ${v.P} kW.`),
    s('The motor falls out of step', [400, 88, 112, 130], 'The rotor slips past the stator field and a very large current flows. Increase the field current or reduce the load.'),
  ],
  'sp-load': (v, m) => m.N ? [
    s('Single-phase supply is switched on', [25, 120, 105, 90], `${v.V} V, 50 Hz feeds the main winding. Alone, it makes a field that only pulsates and cannot start the rotor.`),
    s('The capacitor makes a second phase', [392, 95, 98, 130], 'The capacitor shifts the current of the starting winding. The two windings together give a rotating field and the motor starts.'),
    s('The starting winding is cut out', [392, 95, 98, 130], `Near 75 % of full speed a centrifugal switch opens it. The motor runs on at N = ${f(m.N, 0)} rpm.`),
    s('The brake loads the shaft', [512, 30, 118, 160], `T = ${v.T} N·m. The slip is ${f(m.s)} % to give this torque.`),
    s('What the meters show', [125, 35, 135, 70], `I = ${f(m.I)} A and P_in = ${f(m.W, 0)} W. Output is ${f(m.Po, 1)} W, so η = ${f(m.eta, 1)} %.`),
  ] : [
    s('Single-phase supply is switched on', [25, 120, 105, 90], `${v.V} V is applied.`),
    s('The load is too heavy', [512, 30, 118, 160], `${v.T} N·m is more than the motor can give at this voltage.`),
    s('The motor stalls', [392, 95, 98, 130], `The rotor stands still and the current rises to ${f(m.I)} A. Switch off quickly, or the winding will burn.`),
  ],
  'um-load': (v, m) => m.N ? [
    s('The supply is switched on', [30, 120, 100, 90], `${v.V} V ${v.ac ? 'AC' : 'DC'} is applied. Field and armature are in series.`),
    s('The same current makes the flux', [295, 42, 86, 52], `I = ${f(m.I)} A passes through the series field and sets up the flux.`),
    s('The armature turns', [400, 95, 100, 130], v.ac ? 'On AC the flux and the armature current reverse together, so the torque always acts in the same direction.' : 'The armature current in this flux feels a force and the motor turns.'),
    s('The speed depends on the load', [540, 105, 120, 120], `At ${v.T} N·m it runs at ${f(m.N, 0)} rpm. A light load means little flux and a very high speed, so never run it without load.`),
    s('What the meters show', [125, 35, 135, 70], `P_in = ${f(m.W, 1)} W, P_out = ${f(m.Po, 1)} W, η = ${f(m.eta, 1)} %.`),
  ] : [
    s('The supply is switched on', [30, 120, 100, 90], `${v.V} V ${v.ac ? 'AC' : 'DC'} is applied.`),
    s('The motor cannot turn the load', [400, 95, 100, 130], `The motor stalls and draws ${f(m.I)} A. Reduce the load torque or raise the voltage.`),
  ],
}

/* ═════════ control systems (720 × 290) ═════════ */
const LOOP: Record<'inp' | 'sum' | 'fb' | 'out' | 'sys', HowStep['box']> = { inp: [14, 85, 112, 55], sum: [122, 92, 58, 62], fb: [132, 128, 505, 112], out: [585, 85, 128, 60], sys: [292, 78, 216, 84] }
/* controller types: 0 P, 1 PI, 2 PD, 3 PID */
const HAS_I = (v: N) => v.mode === 1 || v.mode === 3, HAS_D = (v: N) => v.mode >= 2
const CONTROL: Record<string, Make> = {
  'cs-step2': (v, m) => [
    s('A step is applied', [45, 92, 190, 80], `The input jumps from 0 to ${v.A} V at t = 0.`),
    s('The system stores energy', [245, 82, 230, 96], 'The output cannot jump, because energy has to build up in the system first. It starts slowly and then rises.'),
    s('The output rises', [475, 95, 190, 80], `It goes from 10 % to 90 % of the final value in t_r = ${f(m.tr, 3)} s.`),
    v.z < 1 ? s('It overshoots', [475, 95, 190, 80], `Damping is low (ζ = ${v.z}), so the output passes the final value and peaks at ${f(m.cmax, 3)} V: an overshoot of ${f(m.Mp)} %.`) : s('There is no overshoot', [475, 95, 190, 80], `Damping is high (ζ = ${v.z}), so the output creeps up to the final value.`),
    s('It settles', [245, 82, 420, 96], `After t_s = ${f(m.ts, 3)} s the output stays close to ${v.A} V.`),
  ],
  'cs-motor': (v, m) => [
    s('Armature voltage is applied', [45, 100, 110, 110], `V_a = ${v.Va} V is switched on at t = 0. The motor is still at rest.`),
    s('Current builds up', [155, 30, 240, 78], 'The inductance delays the current for a very short time. At rest there is no back EMF, so the current then rises to its peak.'),
    s('The motor accelerates', [385, 90, 90, 115], `The torque K_t I_a turns the disc. A larger inertia (J = ${v.J} ×10⁻³) makes it speed up more slowly.`),
    s('Back EMF rises', [155, 30, 240, 78], `E_b grows with the speed and reaches ${f(m.Eb)} V. The current falls to ${f(m.Ia)} A.`),
    s('Steady speed', [465, 58, 170, 156], `The speed settles at ${f(m.N, 0)} rpm. It took τ_m = ${f(m.tau, 1)} ms to reach 63.2 % of this.`),
  ],
  'cs-ess': (v, m) => [
    s('The input is applied', LOOP.inp, `A ${['step', 'ramp', 'parabolic'][v.inp] || ''} signal r(t) asks the output to follow it.`),
    s('The error is formed', LOOP.sum, 'The summing point subtracts the output from the input: e = r − c.'),
    s('The error drives the system', LOOP.sys, `The Type ${v.type} system has ${v.type || 'no'} integrator${v.type === 1 ? '' : 's'} and a gain K = ${v.K}. An integrator keeps acting until its input is zero.`),
    s('The output is fed back', LOOP.fb, 'The output is compared with the input all the time, so the loop corrects itself.'),
    s('What error remains', LOOP.out, Math.abs(m.ess) >= INF / 10 ? 'The output falls further and further behind. This system cannot follow this input.' : `After a long time the error is e_ss = ${f(m.ess, 4)}.`),
  ],
  'cs-rl': (v, m) => [
    s('A step is applied', LOOP.inp, 'The input asks the output to go to 1.'),
    s('The gain multiplies the error', LOOP.sys, `K = ${v.K} decides how strongly the system reacts to the error.`),
    s('The poles delay the output', LOOP.sys, `The poles at 0, −${v.a} and −${v.b} delay the signal. By the time a correction arrives, it may be too late.`),
    s('The feedback returns', LOOP.fb, 'With a delayed feedback and too much gain, the loop pushes the output the wrong way.'),
    m.re > 1e-3 ? s('The loop is unstable', LOOP.out, `The dominant poles are at σ = +${f(m.re, 3)}, in the right half-plane. Each swing is larger than the one before. Reduce K.`) : m.re >= -1e-3 ? s('The loop is at the limit', LOOP.out, 'The poles are on the imaginary axis, so the output swings for ever with the same size.') : s('The loop is stable', LOOP.out, `The dominant pole is at σ = ${f(m.re, 3)}, so the response dies out. Gain margin = ${f(m.GM)} dB.`),
  ],
  'cs-bode': (v, m) => [
    s('A sine wave is applied', [30, 75, 150, 92], `The generator gives 1 V at ω = ${v.w} rad/s.`),
    s('The system responds', [245, 76, 230, 90], 'At first there is a short transient. Then the output becomes a sine wave of the same frequency.'),
    s('The size changes', [560, 95, 140, 140], `The output amplitude is ${f(m.Vo, 4)} V, which is a gain of ${f(m.dB)} dB.`),
    s('The wave is delayed', [560, 95, 140, 140], `The output is shifted by ${f(m.ph, 1)}°. Each time constant adds more lag as the frequency rises.`),
    s('Build the plot', [245, 76, 455, 160], 'Repeat this at many frequencies. The gain and phase values together make the Bode plot.'),
  ],
  'cs-comp': (v, m) => [
    s('A sine wave is applied', [35, 115, 110, 95], `1 V at ${v.fr} Hz enters the network.`),
    v.mode === 0 ? s('Two paths to the output', [200, 6, 170, 112], 'The signal can pass through R₁ or through C. High frequencies pass easily through the capacitor.') : s('The signal passes R₁', [235, 50, 95, 65], `R₁ = ${v.R1} kΩ is in series with the output.`),
    v.mode === 0 ? s('R₂ gives the output', [400, 75, 100, 170], 'The capacitor current runs ahead of the voltage, so the voltage across R₂ leads the input.') : s('The capacitor holds the output back', [400, 75, 110, 170], 'The capacitor needs time to charge, so the output lags the input. At high frequencies only R₂ remains.'),
    s('Read the CRO', [530, 125, 160, 60], `V_o = ${f(m.Vo, 3)} V. The output ${m.ph >= 0 ? 'leads' : 'lags'} the input by ${f(Math.abs(m.ph), 1)}°.`),
  ],
  'cs-pid': (v, m) => [
    s('The set point changes', LOOP.inp, 'The desired output jumps to 1 at t = 0.'),
    s('The error is formed', LOOP.sum, 'The output is still 0, so the error is 1.'),
    s('The controller acts', [244, 80, 112, 80], `P acts on the present error (K_p = ${v.Kp}).${HAS_I(v) ? ' I adds up past error and removes the offset.' : ''}${HAS_D(v) ? ' D reacts to how fast the error changes and adds damping.' : ''}`),
    s('The process responds', [395, 80, 170, 80], 'Three lags in the process delay the output. The feedback then corrects the controller again and again.'),
    m.stable ? s('The output settles', LOOP.out, `It settles at ${f(m.css, 4)} with an offset of ${f(m.off, 4)} and an overshoot of ${f(m.Mp, 1)} %.`) : s('The loop is unstable', LOOP.out, 'The controller is too strong and the output swings more and more. Reduce the gains.'),
  ],
}

/* ═════════ power systems (720 × 290) ═════════ */
const POWER: Record<string, Make> = {
  'ps-abcd': (v, m) => [
    s('The sending end is energised', [18, 100, 105, 105], `The station applies V_s = ${f(m.Vs, 1)} kV so that the far end gets ${v.Vr} kV.`),
    s('Current enters the line', [125, 38, 70, 65], `I_s = ${f(m.Is, 1)} A leaves the sending end.`),
    s('The line resists and delays', [250, 48, 170, 70], `Resistance R causes heat loss. Reactance X causes most of the voltage drop over ${v.l} km.`),
    v.m ? s('The line also charges', [195, 75, 320, 160], 'The conductors and the ground act like a capacitor. The Y/2 branches carry this charging current.') : s('Charging is ignored here', [195, 75, 320, 160], 'The short-line formula leaves out the line capacitance. That is acceptable only up to about 80 km.'),
    s('The load gets its power', [505, 40, 180, 160], `I_r = ${f(m.Ir, 1)} A reaches the load. Regulation is ${f(m.reg)} % and efficiency ${f(m.eta)} %.`),
  ],
  'ps-ferranti': (v, m) => [
    s('The line is switched on with no load', [40, 120, 100, 145], `V_s = ${v.Vs} kV is applied. The far end is open.`),
    s('The line capacitance charges', [170, 65, 340, 170], `Every kilometre of line acts as a small capacitor. The charging current is I_c = ${f(m.Ic, 1)} A.`),
    s('Leading current flows through the line', [130, 62, 360, 36], 'A leading current in the line inductance adds to the voltage instead of reducing it.'),
    m.rise > 0 ? s('The far end rises', [555, 42, 95, 145], `V_r = ${f(m.Vr, 1)} kV: a rise of ${f(m.rise)} %. This is the Ferranti effect.`) : s('The voltage at the far end', [555, 42, 95, 145], `V_r = ${f(m.Vr, 1)} kV. The reactor has cancelled the rise.`),
    v.k > 0 ? s('The reactor absorbs it', [500, 75, 100, 190], `The shunt reactor takes ${v.k} % of the charging current and holds the voltage down.`) : s('How to control it', [500, 75, 110, 160], 'A shunt reactor at the far end absorbs the charging current. Add compensation to try it.'),
  ],
  'ps-gs': (v, m) => [
    s('Start with a guess', [55, 18, 655, 260], 'All unknown voltages are first taken as 1 ∠ 0° pu. This is called a flat start.'),
    s('The slack bus is fixed', [48, 22, 130, 130], 'Bus 1 is held at 1.05 pu. It supplies whatever power the other buses and the losses need.'),
    s('Bus 2 is corrected', [525, 18, 188, 122], `Its new voltage is worked out from its load and its neighbours: ${f(m.V2, 4)} ∠ ${f(m.d2)}°.`),
    s('Bus 3 uses the new value at once', [245, 210, 320, 70], `This is the Gauss–Seidel idea: ${f(m.V3, 4)} ∠ ${f(m.d3)}°.`),
    s('Repeat until it stops changing', [55, 18, 655, 260], `After ${v.it} iteration${v.it > 1 ? 's' : ''} the largest mismatch is ${f(m.mis, 4)} MVA. The slack bus then gives ${f(m.P1, 1)} MW.`),
  ],
  'ps-fault': (v, m) => [
    s('The alternator runs normally', [38, 78, 104, 130], 'Before the fault the three phase voltages are equal and 120° apart, and no fault current flows.'),
    s('The fault occurs', [480, 55, 50, 205], `A ${['line-to-ground', 'line-to-line', 'double line-to-ground', 'three-phase'][v.type]} fault happens. The voltage at this point collapses.`),
    s('The machine reactance limits the current', [185, 55, 70, 155], `Only the sequence reactances (X₁ = ${v.X1}, X₂ = ${v.X2}, X₀ = ${v.X0} pu) and the fault path oppose the current.`),
    s('Fault current flows', [308, 46, 115, 165], `I_f = ${f(m.If, 3)} pu, which is ${f(m.kA, 3)} kA. Look at which phases carry it.`),
    s('The phase voltages', [565, 46, 112, 165], v.type === 3 ? 'All three phases are equally affected, so the system stays balanced.' : 'A healthy phase keeps most of its voltage. The system is now unbalanced.'),
  ],
  'ps-relay': (v, m) => !(m.t < INF / 10) ? [
    s('Current flows in the line', [55, 40, 140, 45], `I_f = ${v.If} A passes through the breaker and the CT.`),
    s('The CT gives a small copy', [330, 20, 100, 80], `It steps this down to ${f(m.Is)} A for the relay.`),
    s('The relay does not trip', [195, 130, 140, 105], `PSM = ${f(m.M)}. The current is not above the plug setting, so the disc stays still and the breaker stays closed.`),
  ] : [
    s('A fault raises the line current', [55, 40, 140, 45], `I_f = ${v.If} A flows, more than normal.`),
    s('The CT gives a small copy', [330, 20, 100, 80], `It steps the current down to ${f(m.Is)} A for the relay.`),
    s('The relay disc starts to turn', [195, 130, 140, 105], `The current is ${f(m.M)} times the setting (PSM). A larger current turns the disc faster.`),
    s('The contacts close', [500, 135, 160, 80], `After ${f(m.t)} s the disc reaches the contacts. The time multiplier (${v.tms}) sets how far it must travel.`),
    s('The breaker trips', [180, 45, 95, 88], 'The relay energises the trip coil, the breaker opens and the faulty part is cut off.'),
  ],
  'ps-swing': (v, m) => [
    s('Before the fault', [38, 50, 115, 150], `The turbine gives P_m = ${v.Pm} pu and the same power goes out. The rotor sits at δ₀ = ${f(m.d0, 1)}°.`),
    s('A fault hits line 2', [305, 158, 90, 90], 'The voltage at the fault falls to zero, so no electrical power can leave the machine.'),
    s('The rotor speeds up', [38, 75, 115, 125], 'The turbine still pushes, but nothing takes the power. The extra energy accelerates the rotor and δ increases.'),
    s('The breaker clears the fault', [395, 155, 110, 50], `Line 2 is removed after ${v.tc} s, when δ has reached ${f(m.dc, 1)}°. Line 1 can carry power again and slows the rotor.`),
    m.stable ? s('The machine swings and stays in step', [385, 222, 195, 30], `The angle peaks at ${f(m.mx, 1)}° and returns. The fault was cleared before the critical time ${f(m.tcr, 3)} s.`) : s('The machine loses synchronism', [385, 222, 195, 30], `The fault lasted longer than the critical time ${f(m.tcr, 3)} s. The angle keeps growing, so the machine must be disconnected.`),
  ],
  'ps-lfc': (v, m) => [
    s('The load rises suddenly', [430, 35, 140, 105], `ΔP_L = ${v.dP} pu more power is demanded. At this instant the turbine still gives the old power.`),
    s('The frequency dips', [545, 62, 170, 92], `The missing power is taken from the spinning machines, so they slow down. The largest dip is ${f(m.dip, 4)} Hz.`),
    s('The governor senses the speed', [128, 128, 562, 112], 'Through the droop (1/R) the governor sees the fall and asks for more power.'),
    s('The turbine opens', [185, 85, 250, 70], `The valve lets in more steam after a short delay. ${Number.isFinite(m.dPg) ? `Generation rises by ${f(m.dPg, 4)} pu.` : 'The generation keeps swinging.'}`),
    v.mode === 1 ? s('The integral control finishes the job', [300, 242, 140, 42], 'It keeps acting until the frequency error is zero, so the frequency returns to normal.') : s('A small error remains', [545, 62, 170, 92], `The governor alone leaves Δf = ${f(m.df, 4)} Hz. Add integral control to remove it.`),
  ],
}

/* ═════════ measurements (720 × 290) ═════════ */
type Say = (v: N, m: N) => string
const bridge = (src: string, arms: [string, string], up: Say, low: Say, det: Say, res: Say): Make => (v, m) => [
  s('The source feeds the bridge', [310, 240, 100, 45], src),
  s(arms[0], [190, 48, 340, 56], up(v, m)),
  s(arms[1], [190, 156, 340, 56], low(v, m)),
  s('The detector compares two points', [335, 100, 130, 60], det(v, m)),
  m.bal ? s('The bridge is balanced', [160, 15, 400, 230], res(v, m)) : s('The bridge is not balanced', [160, 15, 400, 230], 'Change the variable arms until the detector reads almost zero. Only then is the formula correct.'),
]
const MEASURE: Record<string, Make> = {
  'ms-wheat': bridge('5 V DC is applied between the left and right corners. The current splits into two paths.', ['The upper path', 'The lower path'],
    v => `One part flows through P = ${v.P} Ω and Q = ${v.Q} Ω. Their ratio sets the voltage of the top corner.`,
    (_v, m) => `The other part flows through the unknown R_x and the variable arm S = ${f(m.S, 0)} Ω. They set the voltage of the bottom corner.`,
    (_v, m) => `The galvanometer joins the top and bottom corners. If their voltages differ, current flows: I_g = ${f(m.Ig, 1)} µA.`,
    (_v, m) => `Both corners are at the same voltage, so almost no current flows in G. R_x = (P/Q) S = ${f(m.Rx, 2)} Ω.`),
  'ms-kelvin': (v, m) => [
    s('A large current flows', [60, 175, 600, 105], '10 A DC passes through R_x and the standard S in series. Both values are very small, so a large current is needed.'),
    s('The link adds an unwanted drop', [290, 183, 82, 55], `The lead between them has r = ${v.r} mΩ, which is comparable with R_x itself.`),
    v.meth ? s('Only the outer arms are used', [135, 25, 390, 52], 'In this connection the drop in r is measured together with R_x, so the result is wrong.') : s('The inner arms remove this drop', [235, 105, 220, 62], 'The arms p and q share the drop across r in the same ratio as P and Q, so it cancels.'),
    s('The galvanometer compares', [335, 65, 130, 50], `It reads ${f(m.Vg, 1)} µV.`),
    m.bal ? s('The bridge is balanced', [120, 175, 420, 50], `R_x = (P/Q) S = ${f(m.Rx, 4)} mΩ.`) : s('The bridge is not balanced', [400, 175, 140, 50], 'Adjust the coarse dial and the slide wire of S until G reads almost zero.'),
  ],
  'ms-maxwell': bridge('A 1 kHz supply is used, because an inductance shows its effect only with AC.', ['The unknown coil', 'The balancing arm'],
    v => `The coil (L₁, R₁) is in series with R₂ = ${v.R2} Ω. The coil makes its current lag.`,
    v => `R₃ = ${v.R3} Ω is in series with R₄ and C₄ in parallel. The capacitor gives the matching phase shift.`,
    (_v, m) => `V_D = ${f(m.D, 1)} mV. Both size and phase must match, so two adjustments are needed: R₄ and C₄.`,
    (_v, m) => `L₁ = R₂R₃C₄ = ${f(m.L, 2)} mH and R₁ = R₂R₃/R₄ = ${f(m.R, 2)} Ω.`),
  'ms-schering': bridge('A high voltage is applied, so that the insulation is tested as it works in service.', ['The insulation sample', 'The standard capacitor'],
    v => `The sample C_x is in series with R₃ = ${v.R3} Ω. Its small loss makes the current lead by a little less than 90°.`,
    v => `The loss-free capacitor C₂ = ${v.C2} pF is in series with R₄ and C₄ in parallel.`,
    (_v, m) => `V_D = ${f(m.D, 1)} mV. R₃ balances the capacitance and C₄ balances the loss.`,
    (_v, m) => `C_x = C₂R₄/R₃ = ${f(m.C, 1)} pF, with a dissipation factor of ${f(m.td, 4)}.`),
  'ms-energy': (v, m) => [
    s('The load is switched on', [540, 112, 120, 78], `${v.I} A flows at power factor ${v.pf}. The wattmeter reads ${f(m.W, 0)} W.`),
    s('Two coils act on the disc', [318, 50, 175, 165], 'The pressure coil makes a flux from the voltage, and the current coil makes one from the current. Together they induce eddy currents.'),
    s('The disc turns', [335, 108, 140, 46], 'The driving torque is proportional to the power, so the disc turns faster with more load. The brake magnet keeps the speed proportional.'),
    s('Count the turns', [335, 108, 140, 46], `${v.n} revolutions take ${f(m.t, 1)} s. Each revolution stands for a fixed amount of energy.`),
    s('Compare with the wattmeter', [205, 40, 290, 62], `The meter shows ${f(m.Er, 2)} Wh, an error of ${f(m.e, 2)} %. ${Math.abs(m.e) < 0.5 ? 'The meter is well adjusted.' : 'Use the adjustments to reduce it.'}`),
  ],
  'ms-ct': (v, m) => [
    s('The line current passes the core', [35, 55, 235, 50], `The primary carries the line current I_p = ${f(m.Ip, 1)} A.`),
    s('A flux is set up in the ring', [275, 18, 110, 130], 'The alternating current magnetises the iron ring around it.'),
    s('The secondary gives a small copy', [395, 130, 150, 65], `The winding on the ring delivers I_s = ${f(m.Is, 3)} A to the meter.`),
    s('The burden uses a little voltage', [510, 155, 160, 70], `To drive ${v.va} VA the core needs some exciting current (${f(m.I0, 3)} A). This part never reaches the secondary.`),
    s('That causes the errors', [30, 162, 205, 76], `Ratio error ${f(m.re, 2)} % and phase-angle error ${f(m.pa, 1)} min. Never open the secondary while current flows.`),
  ],
  'ms-lvdt': (v, m) => [
    s('The primary is excited', [15, 8, 415, 110], `The oscillator feeds ${v.V} V at 2.5 kHz to the middle coil, which makes an alternating flux.`),
    s('The core guides the flux', [205, 115, 325, 42], `The iron core is at ${v.x} mm. Its position decides how much flux reaches each side coil.`),
    s('Two voltages are induced', [195, 62, 340, 130], `Secondary 1 gives ${f(m.E1, 3)} V and secondary 2 gives ${f(m.E2, 3)} V.`),
    s('They are connected in opposition', [245, 185, 240, 80], `Only the difference remains: E_o = ${f(m.Eo, 3)} V.`),
    s('What it tells us', [300, 208, 140, 56], v.x === 0 ? 'The core is at the centre, so both voltages are equal and cancel. This is the null position.' : 'The size of E_o gives the distance, and its phase gives the direction.'),
  ],
  'ms-strain': (v, m) => [
    s('The load bends the beam', [60, 90, 385, 165], `${v.m} g on the pan bends it. The top surface is stretched and the bottom is squeezed.`),
    s('The gauge stretches too', [60, 70, 140, 84], `Its thin wire becomes longer and thinner, so its resistance changes by ${f(m.dR, 4)} Ω.`),
    s('The bridge senses this change', [495, 30, 190, 60], 'The change is far too small for an ohmmeter. The bridge turns it into a small voltage.'),
    s('The amplifier makes it readable', [495, 118, 190, 56], `After ×500 the output is V_o = ${f(m.Vo, 1)} mV.`),
    s('From strain to stress', [60, 70, 385, 120], `The indicated strain gives a bending stress of ${f(m.sig, 2)} MPa at the gauge.`),
  ],
  'ms-temp': (v, m) => { const tc = v.s === 1 || v.s === 2; return [
    s('The bath heats the sensor', [62, 55, 206, 200], `The sensor slowly takes the temperature of the bath, ${f(m.T, 0)} °C.`),
    tc ? s('The junction makes a voltage', [146, 180, 36, 36], 'Two different metals joined together give a small EMF when one end is hotter than the other.') : s('The resistance changes', [146, 180, 36, 36], v.s === 0 ? 'In platinum, heat makes the atoms vibrate more and the resistance rises almost in a straight line.' : 'In a thermistor, heat frees more charge carriers and the resistance falls very quickly.'),
    tc ? s('The cold junction matters', [280, 116, 120, 64], `The EMF depends on the difference from the cold junction at ${v.ref} °C.`) : s('A small current is passed', [268, 52, 215, 145], 'Only a very small current is used, so the sensor does not heat itself.'),
    s('The meter shows the result', [465, 106, 190, 84], tc ? `E = ${f(m.E, 3)} mV.` : `R = ${f(m.R, 2)} Ω.`),
  ] },
  'ms-daq': (v, m) => [
    s('The sensor gives a weak signal', [20, 80, 110, 105], `Only ${v.A} mV at ${v.f} Hz. This is too small for the converter.`),
    s('The amplifier raises it', [130, 52, 185, 132], `A gain of ${v.G} gives a peak of ${f(m.Vp, 3)} V. It also rejects noise that is common to both wires.`),
    s('Samples are taken', [305, 95, 130, 158], `The voltage is caught and held ${v.fs} times a second.`),
    s('The ADC makes numbers', [445, 95, 110, 70], `With ${v.n} bits there are ${2 ** v.n} levels. Each sample is rounded to the nearest one.`),
    s('The computer rebuilds the wave', [585, 85, 120, 90], v.fs > 2 * v.f ? `It detects ${f(m.fd, 0)} Hz, which is correct because the sampling rate is more than twice the signal frequency.` : `${Number.isFinite(m.fd) ? `It detects ${f(m.fd, 0)} Hz.` : 'It cannot find the signal.'} The sampling is too slow for this signal (aliasing).`),
  ],
}

const ALL: Record<string, Make> = { ...CIRCUITS, ...RIG, ...MACHX, ...CONTROL, ...POWER, ...MEASURE }
export const howSteps = (id: string, v: N, m: N, mode = ''): HowStep[] => ALL[id]?.(v, m, mode) || []
