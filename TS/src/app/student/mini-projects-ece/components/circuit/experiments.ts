/* ECE Virtual Labs: guided experiments — each loads a ready-wired circuit with aim, theory, procedure
   and what to observe. Coordinates are on the 20 px grid (see the pin offsets in parts.tsx). */
import type { Circuit, Kit, Part, Wire } from './model'
import { partDef } from './parts'

export type Experiment = {
  id: string
  lab: 'circuit' | 'vlsi'
  title: string
  level: 'Basic' | 'Intermediate' | 'Advanced'
  minutes: number
  aim: string
  apparatus: string[]
  theory: string
  procedure: string[]
  observe: string[]
  circuit: () => Circuit
}

let wk = 0
const P = (type: string, name: string, x: number, y: number, rot = 0, props: Record<string, string | number | boolean> = {}): Part =>
  ({ id: `${name}`, type, name, x, y, rot, props: { ...partDef(type).defaults, ...props } })
const W = (...pts: [number, number][]): Wire => ({ id: `w${++wk}`, pts })
const C = (kit: Kit, parts: Part[], wires: Wire[], settings?: Circuit['settings']): Circuit => ({ kit, parts, wires, notes: [], settings })

export const EXPERIMENTS: Experiment[] = [
  /* ─────────────── circuits ─────────────── */
  {
    id: 'ohms-law', lab: 'circuit', title: "Ohm's Law & Voltage Divider", level: 'Basic', minutes: 15,
    aim: "Verify Ohm's law and the voltage-divider rule for two resistors in series.",
    apparatus: ['DC source 10 V', 'Resistors 1 kΩ and 2.2 kΩ', 'Ammeter', 'Voltmeter'],
    theory: 'In a series circuit the same current I = V / (R1 + R2) flows through both resistors. The voltage across R2 is Vout = V × R2 / (R1 + R2).',
    procedure: ['Press Run.', 'Read the current on the ammeter and the voltage across R2 on the voltmeter.', 'Change V1 to 5 V, 15 V and 20 V and note the readings (select V1 and edit its voltage).', 'Plot V against I for R2: the slope is its resistance.'],
    observe: ['I = 10 / 3.2 kΩ ≈ 3.13 mA', 'V(R2) ≈ 6.88 V', 'V / I stays constant (= R)'],
    circuit: () => C('analog', [
      P('dc', 'V1', 0, 0, 0, { V: '10' }), P('ammeter', 'AM1', 80, -80), P('resistor', 'R1', 160, -40, 90, { R: '1k' }), P('resistor', 'R2', 160, 80, 90, { R: '2.2k' }),
      P('voltmeter', 'VM1', 240, 80, 90), P('ground', 'GND1', 0, 120), P('probe', 'P1', 160, 40, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, -40], [0, -80], [40, -80]), W([120, -80], [160, -80]), W([160, 0], [160, 40]), W([0, 40], [0, 120], [160, 120]), W([160, 40], [240, 40]), W([160, 120], [240, 120])]),
  },
  {
    id: 'rc-lowpass', lab: 'circuit', title: 'RC Low-Pass Filter', level: 'Basic', minutes: 20,
    aim: 'Study the frequency response of a first-order RC low-pass filter and find its cut-off frequency.',
    apparatus: ['Function generator 10 V, 1 kHz', 'Resistor 1 kΩ', 'Capacitor 0.159 µF', 'Oscilloscope'],
    theory: 'The capacitor’s reactance Xc = 1 / (2πfC) falls as frequency rises, so high frequencies are shorted to ground. At the cut-off fc = 1 / (2πRC) the output is 0.707 × input (−3 dB) and lags by 45°.',
    procedure: ['Press Run and compare Vin (yellow) and Vout (cyan) on the oscilloscope.', 'Open Measurements: note the gain and phase.', 'Change the generator frequency to 100 Hz, 500 Hz, 2 kHz, 5 kHz and 10 kHz and record the gain.', 'Open the Bode tab and press Run AC sweep to see the full response and the −3 dB point.'],
    observe: ['fc = 1 / (2π × 1 kΩ × 0.159 µF) ≈ 1 kHz', 'At 1 kHz Vout ≈ 7.07 V peak (−3 dB) and lags by 45°', 'The gain falls 20 dB per decade above fc'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 0, 0, { amp: '10', freq: '1k' }), P('resistor', 'R1', 80, -80, 0, { R: '1k' }), P('capacitor', 'C1', 200, 0, 90, { C: '0.159u' }),
      P('ground', 'GND1', 100, 120), P('probe', 'P1', 0, -80, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 200, -80, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, -40], [0, -80], [40, -80]), W([120, -80], [200, -80], [200, -40]), W([0, 40], [0, 120], [200, 120], [200, 40])]),
  },
  {
    id: 'rc-highpass', lab: 'circuit', title: 'RC High-Pass Filter', level: 'Basic', minutes: 20,
    aim: 'Study a first-order RC high-pass filter and compare it with the low-pass filter.',
    apparatus: ['Function generator 10 V, 1 kHz', 'Capacitor 0.159 µF', 'Resistor 1 kΩ', 'Oscilloscope'],
    theory: 'With the capacitor in series, low frequencies are blocked and high frequencies pass. The cut-off is again fc = 1 / (2πRC); at fc the output leads the input by 45°.',
    procedure: ['Run the simulation and note the phase lead of Vout.', 'Sweep the frequency (100 Hz … 10 kHz) and record the gain.', 'Use the Bode tab to find the −3 dB point.'],
    observe: ['fc ≈ 1 kHz', 'Gain rises 20 dB / decade below fc and is flat (0 dB) above it', 'Output leads the input'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 0, 0, { amp: '10', freq: '1k' }), P('capacitor', 'C1', 80, -80, 0, { C: '0.159u' }), P('resistor', 'R1', 200, 0, 90, { R: '1k' }),
      P('ground', 'GND1', 100, 120), P('probe', 'P1', 0, -80, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 200, -80, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, -40], [0, -80], [40, -80]), W([120, -80], [200, -80], [200, -40]), W([0, 40], [0, 120], [200, 120], [200, 40])]),
  },
  {
    id: 'rc-charging', lab: 'circuit', title: 'RC Charging & Discharging', level: 'Basic', minutes: 15,
    aim: 'Observe the charging and discharging of a capacitor and measure the time constant τ = RC.',
    apparatus: ['Square wave 0–5 V, 20 Hz', 'Resistor 10 kΩ', 'Capacitor 1 µF', 'Oscilloscope'],
    theory: 'A capacitor charges through R as Vc = V(1 − e^(−t/RC)) and discharges as Vc = V e^(−t/RC). After one time constant τ = RC it reaches 63.2 % of the final value; after 5τ it is practically full.',
    procedure: ['Run and watch Vc follow the square wave with exponential edges.', 'Measure the time for Vc to rise from 0 to 3.16 V (63.2 % of 5 V): that is τ.', 'Change C to 2.2 µF and R to 4.7 kΩ and measure τ again.'],
    observe: ['τ = 10 kΩ × 1 µF = 10 ms', 'Vc reaches ≈ 3.16 V after 10 ms'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 0, 0, { wave: 'square', amp: '2.5', offset: '2.5', freq: '20' }), P('resistor', 'R1', 80, -80, 0, { R: '10k' }), P('capacitor', 'C1', 200, 0, 90, { C: '1u' }),
      P('ground', 'GND1', 100, 120), P('probe', 'P1', 0, -80, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 200, -80, 0, { label: 'Vc', color: 'cyan' }),
    ], [W([0, -40], [0, -80], [40, -80]), W([120, -80], [200, -80], [200, -40]), W([0, 40], [0, 120], [200, 120], [200, 40])], { start: 'zero' }),
  },
  {
    id: 'half-wave', lab: 'circuit', title: 'Half-Wave Rectifier with Filter', level: 'Basic', minutes: 20,
    aim: 'Convert AC to pulsating DC with a half-wave rectifier and smooth it with a capacitor filter.',
    apparatus: ['AC source 12 V peak, 50 Hz', 'Diode 1N4007', 'Load 1 kΩ', 'Capacitor 100 µF with switch S1'],
    theory: 'The diode conducts only on positive half cycles, so the load sees half sine pulses (Vdc ≈ Vm / π). A capacitor across the load charges to the peak and supplies the load between peaks, leaving a small ripple ΔV ≈ I / (f C).',
    procedure: ['Run with S1 open: note the half-wave output and its average (Measurements).', 'Click S1 to close it (adds the 100 µF filter) and note the ripple (Vpp) and the new average.', 'Try 470 µF and a 470 Ω load and compare the ripple.'],
    observe: ['Peak output ≈ 12 − 0.7 ≈ 11.3 V', 'Without filter: Vavg ≈ 3.4 V', 'With 100 µF: ripple ≈ 1.8 V, Vavg ≈ 10.4 V'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 0, 0, { amp: '12', freq: '50' }), P('diode', 'D1', 80, -80, 0, { model: '1N4007' }), P('switch', 'S1', 200, -40, 90, { closed: false }),
      P('capacitor', 'C1', 200, 40, 90, { C: '100u' }), P('resistor', 'RL', 280, 0, 90, { R: '1k' }), P('ground', 'GND1', 100, 120),
      P('probe', 'P1', 0, -80, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 280, -80, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, -40], [0, -80], [40, -80]), W([120, -80], [280, -80], [280, -40]), W([0, 40], [0, 120], [280, 120], [280, 40]), W([200, 80], [200, 120])]),
  },
  {
    id: 'bridge', lab: 'circuit', title: 'Full-Wave Bridge Rectifier', level: 'Intermediate', minutes: 20,
    aim: 'Study a full-wave bridge rectifier and compare its output with the half-wave rectifier.',
    apparatus: ['AC source 12 V peak, 50 Hz', '4 × 1N4007', 'Load 1 kΩ'],
    theory: 'Two diodes conduct in each half cycle, so both halves reach the load in the same direction. The output frequency is twice the input (100 Hz) and Vdc ≈ 2Vm / π. Each path drops two diode voltages.',
    procedure: ['Run and note that the output has twice as many humps as the input frequency.', 'Read Vavg and Vpp in Measurements (frequency shows 100 Hz).', 'Add a 220 µF capacitor across RL (from the palette) to filter the output.'],
    observe: ['Peak output ≈ 12 − 1.4 ≈ 10.6 V', 'Output frequency 100 Hz', 'Vavg ≈ 6.4 V without a filter'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 40, 0, { amp: '12', freq: '50' }),
      P('diode', 'D1', 160, -40), P('diode', 'D2', 160, 120), P('diode', 'D3', 80, -40), P('diode', 'D4', 80, 120),
      P('resistor', 'RL', 280, 40, 90, { R: '1k' }), P('ground', 'GND1', 160, 160), P('probe', 'P1', 280, -40, 0, { label: 'Vout', color: 'cyan' }),
    ], [
      W([0, 0], [120, 0], [120, -40]), W([0, 80], [120, 80], [120, 120]), W([40, -40], [40, 160], [280, 160], [280, 80]),
      W([200, -40], [280, -40], [280, 0]), W([200, -40], [200, 120]),
    ]),
  },
  {
    id: 'zener', lab: 'circuit', title: 'Zener Diode Voltage Regulator', level: 'Intermediate', minutes: 20,
    aim: 'Use a Zener diode to hold the load voltage constant while the input voltage changes.',
    apparatus: ['DC source 12 V (variable)', 'Series resistor 470 Ω', 'Zener diode 5.1 V', 'Load 1 kΩ'],
    theory: 'Reverse biased above its breakdown voltage, a Zener diode keeps its voltage almost constant. The series resistor drops the extra voltage: Is = (Vin − Vz) / Rs, shared between the Zener and the load.',
    procedure: ['Run and read Vout.', 'Change V1 to 8 V, 10 V, 14 V and 16 V and record Vout (line regulation).', 'Change RL to 2 kΩ and 500 Ω and record Vout (load regulation).'],
    observe: ['Vout stays ≈ 5.1 V for Vin above ≈ 8 V', 'Below ≈ 7.5 V the Zener stops regulating'],
    circuit: () => C('analog', [
      P('dc', 'V1', 0, 40, 0, { V: '12' }), P('resistor', 'Rs', 80, -40, 0, { R: '470' }), P('zener', 'DZ1', 200, 0, 270, { Vz: '5.1' }), P('resistor', 'RL', 280, 0, 90, { R: '1k' }),
      P('ground', 'GND1', 100, 120), P('probe', 'P1', 0, -40, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 280, -40, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, 0], [0, -40], [40, -40]), W([120, -40], [280, -40]), W([0, 80], [0, 120], [280, 120], [280, 40]), W([200, 40], [200, 120])]),
  },
  {
    id: 'led', lab: 'circuit', title: 'LED with Current-Limiting Resistor', level: 'Basic', minutes: 10,
    aim: 'Light an LED safely and calculate its series resistor.',
    apparatus: ['DC source 9 V', 'Switch', 'Resistor 470 Ω', 'Red LED'],
    theory: 'An LED drops about 1.8–2 V (red) and needs about 10–20 mA. The series resistor is R = (Vs − Vled) / I.',
    procedure: ['Run, then click switch S1 to turn the LED on.', 'Hover over the LED (or open Measurements) to read its voltage and current.', 'Change R1 to 220 Ω and 1 kΩ and see the brightness change. Try a blue LED (≈ 3 V).', 'See why the resistor matters: replace R1 with a wire and run again. The LED overheats and burns out. Put R1 back, then press Repair & Retry.'],
    observe: ['I ≈ (9 − 1.9) / 470 ≈ 15 mA', 'LED voltage ≈ 1.9 V'],
    circuit: () => C('analog', [
      P('dc', 'V1', 0, 40, 0, { V: '9' }), P('switch', 'S1', 80, -40), P('resistor', 'R1', 200, -40, 0, { R: '470' }), P('led', 'LED1', 280, 0, 90, { color: 'red' }), P('ground', 'GND1', 140, 120),
    ], [W([0, 0], [0, -40], [40, -40]), W([120, -40], [160, -40]), W([240, -40], [280, -40]), W([0, 80], [0, 120], [280, 120], [280, 40])]),
  },
  {
    id: 'clipper', lab: 'circuit', title: 'Diode Clipper Circuit', level: 'Intermediate', minutes: 15,
    aim: 'Clip the positive peaks of a sine wave at a chosen level with a biased diode.',
    apparatus: ['Function generator 10 V, 1 kHz', 'Resistor 1 kΩ', 'Diode 1N4148', 'DC source 3 V'],
    theory: 'When the output tries to rise above Vbias + 0.7 V the diode conducts and holds it there; below that the diode is off and the output follows the input.',
    procedure: ['Run and observe the flattened positive peaks.', 'Change the bias V2 to 0 V, 5 V and 8 V and note the clipping level.', 'Rotate D1 and V2 (select, press R twice) to clip the negative half instead.'],
    observe: ['Positive peaks clipped at ≈ 3.7 V', 'Negative half passes unchanged'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 40, 0, { amp: '10', freq: '1k' }), P('resistor', 'R1', 80, -40, 0, { R: '1k' }), P('diode', 'D1', 200, 0, 90, { model: '1N4148' }), P('dc', 'V2', 200, 120, 0, { V: '3' }),
      P('ground', 'GND1', 100, 160), P('probe', 'P1', 0, -40, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 200, -40, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, 0], [0, -40], [40, -40]), W([120, -40], [200, -40]), W([200, 40], [200, 80]), W([0, 80], [0, 160], [200, 160])]),
  },
  {
    id: 'ce-amp', lab: 'circuit', title: 'Common-Emitter Amplifier', level: 'Advanced', minutes: 30,
    aim: 'Design and test a voltage-divider biased common-emitter amplifier and measure its gain.',
    apparatus: ['DC supply 12 V', 'NPN transistor (β = 100)', 'R1 47 kΩ, R2 10 kΩ, Rc 4.7 kΩ, Re 1 kΩ, RL 10 kΩ', 'Cin 10 µF, Cout 10 µF, Ce 100 µF', 'Signal 10 mV, 1 kHz'],
    theory: 'R1–R2 set the base near 2 V, so Ic ≈ (Vb − 0.7) / Re ≈ 1.3 mA and Vc sits mid-supply. With Re bypassed by Ce the gain is Av ≈ −gm (Rc ∥ RL), gm = Ic / 25 mV. The output is inverted (180° phase shift).',
    procedure: ['Run; select Q1 to read its DC operating point (B, C, E voltages).', 'Use the Waveform tab (separate scales) to compare the 10 mV input and the output.', 'Read the gain in Measurements (Vout / Vin).', 'Delete Ce and measure the gain again (it drops to about Rc ∥ RL / Re).'],
    observe: ['Vb ≈ 2.0 V, Ve ≈ 1.3 V, Vc ≈ 5.8 V', 'Voltage gain ≈ 150–165, output 180° out of phase'],
    circuit: () => C('analog', [
      P('dc', 'VCC', -200, 0, 0, { V: '12' }), P('resistor', 'R1', 0, -80, 90, { R: '47k' }), P('resistor', 'R2', 0, 40, 90, { R: '10k' }), P('resistor', 'Rc', 80, -80, 90, { R: '4.7k' }),
      P('npn', 'Q1', 80, 0), P('resistor', 'Re', 80, 80, 90, { R: '1k' }), P('capacitor', 'Ce', 160, 80, 90, { C: '100u' }), P('ac', 'Vs', -120, 40, 0, { amp: '10m', freq: '1k' }),
      P('capacitor', 'Cin', -40, 0, 0, { C: '10u' }), P('capacitor', 'Cout', 160, -40, 0, { C: '10u' }), P('resistor', 'RL', 200, 0, 90, { R: '10k' }), P('ground', 'GND1', 0, 160),
      P('probe', 'P1', -120, 0, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 200, -40, 0, { label: 'Vout', color: 'cyan' }),
    ], [
      W([-200, -40], [-200, -120], [80, -120]), W([0, -40], [0, 0]), W([0, 0], [40, 0]), W([-120, 0], [-80, 0]), W([-120, 80], [-120, 160], [0, 160]),
      W([-200, 40], [-200, 160], [-120, 160]), W([0, 80], [0, 160]), W([80, 120], [80, 160], [0, 160]), W([80, 40], [160, 40]), W([160, 120], [80, 120]),
      W([80, -40], [120, -40]), W([200, 40], [200, 160], [80, 160]),
    ]),
  },
  {
    id: 'transistor-switch', lab: 'circuit', title: 'Transistor as a Switch', level: 'Basic', minutes: 15,
    aim: 'Use an NPN transistor to switch an LED from a small base current.',
    apparatus: ['DC source 9 V', 'NPN transistor', 'Base resistor 10 kΩ with switch', 'LED with 470 Ω'],
    theory: 'With no base current the transistor is in cut-off (open). A base current large enough to saturate it (Ib > Ic / β) makes it a closed switch with Vce ≈ 0.1–0.2 V.',
    procedure: ['Run with S1 open: the LED is off and Vce ≈ 9 V.', 'Click S1: the transistor saturates, the LED lights and Vce drops near 0 V.', 'Select Q1 to read Ib and Ic.'],
    observe: ['Ib ≈ (9 − 0.7) / 10 kΩ ≈ 0.83 mA', 'Ic ≈ 14 mA (limited by the LED resistor)', 'Vce(sat) ≈ 0.1 V'],
    circuit: () => C('analog', [
      P('dc', 'V1', 0, 40, 0, { V: '9' }), P('resistor', 'R2', 240, -80, 90, { R: '470' }), P('led', 'LED1', 240, 0, 90, { color: 'green' }), P('npn', 'Q1', 240, 80),
      P('switch', 'S1', 120, -80, 90), P('resistor', 'Rb', 120, 0, 90, { R: '10k' }), P('ground', 'GND1', 120, 160), P('probe', 'P1', 240, 40, 0, { label: 'Vce', color: 'cyan' }),
    ], [W([0, 0], [0, -120], [240, -120]), W([120, 40], [120, 80], [200, 80]), W([240, 120], [240, 160], [0, 160], [0, 80])]),
  },
  {
    id: 'inverting', lab: 'circuit', title: 'Inverting Op-Amp Amplifier', level: 'Intermediate', minutes: 20,
    aim: 'Build an inverting amplifier with an op-amp and verify Av = −Rf / Rin.',
    apparatus: ['Op-amp (±15 V)', 'Rin 1 kΩ', 'Rf 10 kΩ', 'Signal 0.5 V, 1 kHz'],
    theory: 'Negative feedback keeps the inverting input at virtual ground, so Iin = Vin / Rin flows through Rf: Vout = −(Rf / Rin) Vin.',
    procedure: ['Run and compare Vin and Vout: Vout is 10× larger and inverted.', 'Measure the gain and phase in Measurements.', 'Increase the input to 2 V: the output clips at about ±13.5 V (saturation).'],
    observe: ['Gain = −10 (20 dB), phase 180°', 'Output 5 V peak for 0.5 V input'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 0, 0, { amp: '0.5', freq: '1k' }), P('resistor', 'Rin', 40, -40, 0, { R: '1k' }), P('opamp', 'U1', 120, -20), P('resistor', 'Rf', 120, -80, 0, { R: '10k' }),
      P('ground', 'GND1', 0, 60), P('ground', 'GND2', 80, 0), P('probe', 'P1', 0, -40, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 220, -20, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, 40], [0, 60]), W([80, -40], [80, -80]), W([160, -80], [160, -20]), W([160, -20], [220, -20])]),
  },
  {
    id: 'non-inverting', lab: 'circuit', title: 'Non-Inverting Op-Amp Amplifier', level: 'Intermediate', minutes: 20,
    aim: 'Build a non-inverting amplifier and verify Av = 1 + Rf / R1.',
    apparatus: ['Op-amp (±15 V)', 'R1 1 kΩ', 'Rf 4.7 kΩ', 'Signal 1 V, 1 kHz'],
    theory: 'The input drives the + input directly; the feedback divider makes V− follow it, giving Vout = (1 + Rf / R1) Vin, in phase with the input.',
    procedure: ['Run and confirm the output is in phase and 5.7× larger.', 'Make Rf = 0 Ω (voltage follower) and observe gain = 1.'],
    observe: ['Gain = 5.7 (15.1 dB), phase 0°'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 60, 0, { amp: '1', freq: '1k' }), P('opamp', 'U1', 120, -20), P('resistor', 'R1', 40, -40, 0, { R: '1k' }), P('resistor', 'Rf', 120, -80, 0, { R: '4.7k' }),
      P('ground', 'GND1', 0, -40), P('ground', 'GND2', 0, 120), P('probe', 'P1', 0, 0, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 220, -20, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, 20], [0, 0], [80, 0]), W([80, -40], [80, -80]), W([160, -80], [160, -20]), W([160, -20], [220, -20]), W([0, 100], [0, 120])]),
  },
  {
    id: 'integrator', lab: 'circuit', title: 'Op-Amp Integrator', level: 'Advanced', minutes: 20,
    aim: 'Convert a square wave into a triangle wave with an op-amp integrator.',
    apparatus: ['Op-amp', 'R 10 kΩ', 'C 0.1 µF', 'Rf 1 MΩ (DC feedback)', 'Square wave ±1 V, 1 kHz'],
    theory: 'The capacitor in the feedback path integrates the input current: Vout = −(1 / RC) ∫ Vin dt. A constant input gives a ramp, so a square wave becomes a triangle wave. Rf limits the DC gain so the output doesn’t drift.',
    procedure: ['Run and observe the triangle output.', 'Measure its peak-to-peak value: ΔV = Vin × (T/2) / RC.', 'Change the input to a sine wave: the output becomes a (negative) cosine.'],
    observe: ['Triangle ≈ 0.5 Vpp (1 V × 0.5 ms / 1 ms)'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 0, 0, { wave: 'square', amp: '1', freq: '1k' }), P('resistor', 'R1', 40, -40, 0, { R: '10k' }), P('opamp', 'U1', 120, -20), P('capacitor', 'C1', 120, -80, 0, { C: '0.1u' }),
      P('resistor', 'Rf', 120, -140, 0, { R: '1M' }), P('ground', 'GND1', 0, 60), P('ground', 'GND2', 80, 0),
      P('probe', 'P1', 0, -40, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 220, -20, 0, { label: 'Vout', color: 'cyan' }),
    ], [W([0, 40], [0, 60]), W([80, -40], [80, -140]), W([160, -140], [160, -20]), W([160, -20], [220, -20])], { start: 'zero' }),
  },
  {
    id: '555-astable', lab: 'circuit', title: '555 Timer Astable Multivibrator', level: 'Intermediate', minutes: 25,
    aim: 'Build a 555 astable oscillator that blinks an LED and verify its frequency and duty cycle.',
    apparatus: ['DC source 9 V', '555 timer', 'RA 1 kΩ, RB 68 kΩ', 'C 10 µF, 10 nF', 'LED with 330 Ω'],
    theory: 'C charges through RA + RB to 2/3 Vcc and discharges through RB to 1/3 Vcc. f = 1.44 / ((RA + 2RB) C), duty = (RA + RB) / (RA + 2RB).',
    procedure: ['Run: the LED blinks about once a second (the simulation runs in real time).', 'Watch Vc swing between 3 V and 6 V while the output switches.', 'Read the frequency in Measurements; change RB to 33 kΩ and compare.'],
    observe: ['f = 1.44 / (137 kΩ × 10 µF) ≈ 1.05 Hz', 'Duty cycle ≈ 50.4 %', 'Vc between Vcc/3 and 2Vcc/3'],
    circuit: () => C('analog', [
      P('ic555', 'IC1', 0, 0), P('dc', 'V1', -200, 0, 0, { V: '9' }), P('resistor', 'RA', -100, -60, 90, { R: '1k' }), P('resistor', 'RB', -100, 40, 90, { R: '68k' }),
      P('capacitor', 'C1', -100, 140, 90, { C: '10u' }), P('capacitor', 'C2', 60, 80, 90, { C: '10n' }), P('resistor', 'R1', 160, 0, 0, { R: '330' }), P('led', 'LED1', 200, 40, 90, { color: 'red' }),
      P('ground', 'GND1', -160, 200), P('probe', 'P1', 60, 0, 0, { label: 'Vout', color: 'yellow' }), P('probe', 'P2', -100, 100, 0, { label: 'Vc', color: 'cyan' }),
    ], [
      W([-200, -40], [-200, -100], [-100, -100]), W([-100, -100], [-20, -100], [-20, -80]), W([-20, -100], [20, -100], [20, -80]), W([-100, -20], [-60, -20]), W([-100, -20], [-100, 0]),
      W([-60, 0], [-80, 0], [-80, 20], [-60, 20]), W([-100, 80], [-80, 80], [-80, 20]), W([-100, 80], [-100, 100]), W([-100, 180], [-100, 200], [-200, 200]), W([-200, 40], [-200, 200]),
      W([0, 80], [0, 200], [-100, 200]), W([200, 80], [200, 200], [0, 200]), W([60, 120], [60, 200]), W([60, 0], [120, 0]),
    ], { start: 'zero', timebase: 0.5 }),
  },
  {
    id: 'rlc', lab: 'circuit', title: 'Series RLC Resonance', level: 'Advanced', minutes: 25,
    aim: 'Find the resonant frequency and bandwidth of a series RLC circuit.',
    apparatus: ['Function generator 1 V', 'Inductor 10 mH', 'Capacitor 1 µF', 'Resistor 100 Ω'],
    theory: 'At resonance f0 = 1 / (2π√(LC)) the reactances of L and C cancel, so the current (and the voltage across R) is maximum. The bandwidth is BW = R / (2πL) and Q = f0 / BW.',
    procedure: ['Open the Bode tab and press Run AC sweep: the peak is at f0.', 'Read the two −3 dB points and calculate BW and Q.', 'Run the transient at 1.59 kHz and confirm VR ≈ Vin. Change R to 20 Ω to see a sharper peak.'],
    observe: ['f0 ≈ 1.59 kHz', 'BW ≈ 1.59 kHz, Q ≈ 1 (R = 100 Ω)'],
    circuit: () => C('analog', [
      P('ac', 'V1', 0, 0, 0, { amp: '1', freq: '1.59k' }), P('inductor', 'L1', 80, -80, 0, { L: '10m' }), P('capacitor', 'C1', 200, -80, 0, { C: '1u' }), P('resistor', 'R1', 280, 0, 90, { R: '100' }),
      P('ground', 'GND1', 140, 120), P('probe', 'P1', 0, -80, 0, { label: 'Vin', color: 'yellow' }), P('probe', 'P2', 280, -80, 0, { label: 'VR', color: 'cyan' }),
    ], [W([0, -40], [0, -80], [40, -80]), W([120, -80], [160, -80]), W([240, -80], [280, -80], [280, -40]), W([280, 40], [280, 120], [0, 120], [0, 40])]),
  },
  {
    id: 'wheatstone', lab: 'circuit', title: 'Wheatstone Bridge', level: 'Intermediate', minutes: 15,
    aim: 'Balance a Wheatstone bridge to find an unknown resistance.',
    apparatus: ['DC source 10 V', 'R1 1 kΩ, R2 2.2 kΩ, R3 1 kΩ', 'Unknown R4', 'Voltmeter (galvanometer)'],
    theory: 'The bridge is balanced (zero voltage between A and B) when R1 / R3 = R2 / R4, so R4 = R2 × R3 / R1.',
    procedure: ['Run and read VM1 (not zero: the bridge is unbalanced).', 'Change R4 until VM1 reads 0 V.', 'Check R4 = R2 × R3 / R1.'],
    observe: ['Balance at R4 = 2.2 kΩ', 'VM1 ≈ 0.95 V with R4 = 1.5 kΩ'],
    circuit: () => C('analog', [
      P('dc', 'V1', 0, 40, 0, { V: '10' }), P('resistor', 'R1', 120, -40, 90, { R: '1k' }), P('resistor', 'R3', 120, 80, 90, { R: '1k' }), P('resistor', 'R2', 280, -40, 90, { R: '2.2k' }),
      P('resistor', 'R4', 280, 80, 90, { R: '1.5k' }), P('voltmeter', 'VM1', 200, 20), P('ground', 'GND1', 200, 160),
    ], [W([0, 0], [0, -80], [280, -80]), W([120, 0], [120, 40]), W([280, 0], [280, 40]), W([0, 80], [0, 160], [280, 160], [280, 120]), W([120, 120], [120, 160]), W([120, 20], [160, 20]), W([240, 20], [280, 20])]),
  },
  {
    id: 'ldr', lab: 'circuit', title: 'Automatic Night Lamp (LDR)', level: 'Intermediate', minutes: 20,
    aim: 'Switch an LED on automatically in the dark using an LDR and a transistor.',
    apparatus: ['DC source 9 V', 'LDR', 'Resistor 47 kΩ', 'NPN transistor', 'LED with 470 Ω'],
    theory: 'The LDR and 47 kΩ form a divider. In the dark the LDR’s resistance is high, so the base voltage rises above 0.7 V and the transistor turns the LED on. In light the base voltage is low and the LED is off.',
    procedure: ['Run with the light level at 300 lux: the LED is off.', 'Select the LDR and drag the light level down to about 20 lux: the LED turns on.', 'Find the light level at which it switches.'],
    observe: ['Bright (300 lux): Vb ≈ 0.45 V, LED off', 'Dark (10 lux): Vb ≈ 0.72 V, LED on'],
    circuit: () => C('analog', [
      P('dc', 'V1', 0, 40, 0, { V: '9' }), P('resistor', 'R1', 120, -40, 90, { R: '47k' }), P('ldr', 'LDR1', 120, 80, 90, { lux: 300 }), P('npn', 'Q1', 240, 20),
      P('resistor', 'R2', 240, -140, 90, { R: '470' }), P('led', 'LED1', 240, -60, 90, { color: 'yellow' }), P('ground', 'GND1', 60, 160), P('probe', 'P1', 200, 20, 0, { label: 'Vb', color: 'cyan' }),
    ], [W([0, 0], [0, -180], [240, -180]), W([120, -80], [120, -180]), W([120, 0], [120, 40]), W([120, 20], [200, 20]), W([0, 80], [0, 160], [240, 160], [240, 60]), W([120, 120], [120, 160])]),
  },

  /* ─────────────── digital (VLSI / HDL lab) ─────────────── */
  {
    id: 'logic-gates', lab: 'vlsi', title: 'Verification of Logic Gates', level: 'Basic', minutes: 15,
    aim: 'Verify the truth tables of AND, OR, XOR and NAND gates.',
    apparatus: ['Two input switches', 'AND, OR, XOR, NAND gates', 'Output LEDs'],
    theory: 'AND is 1 only when all inputs are 1; OR when any is 1; XOR when the inputs differ; NAND is the inverse of AND and is a universal gate.',
    procedure: ['Run, then click switches A and B to apply 00, 01, 10 and 11.', 'Note which LEDs glow for each combination.', 'Open the Truth Table tab to check your table.'],
    observe: ['AND: 0001 · OR: 0111 · XOR: 0110 · NAND: 1110'],
    circuit: () => C('digital', [
      P('lin', 'A', 0, 0), P('lin', 'B', 0, 80), P('and', 'G1', 200, -60), P('or', 'G2', 200, 40), P('xor', 'G3', 200, 140), P('nand', 'G4', 200, 240),
      P('lled', 'AND', 280, -60, 0, { color: 'red' }), P('lled', 'OR', 280, 40, 0, { color: 'green' }), P('lled', 'XOR', 280, 140, 0, { color: 'yellow' }), P('lled', 'NAND', 280, 240, 0, { color: 'blue' }),
    ], [
      W([40, 0], [80, 0]), W([80, -80], [80, 220]), W([80, -80], [160, -80]), W([80, 20], [160, 20]), W([80, 120], [160, 120]), W([80, 220], [160, 220]),
      W([40, 80], [120, 80]), W([120, -40], [120, 260]), W([120, -40], [160, -40]), W([120, 60], [160, 60]), W([120, 160], [160, 160]), W([120, 260], [160, 260]),
    ]),
  },
  {
    id: 'half-adder', lab: 'vlsi', title: 'Half Adder', level: 'Basic', minutes: 15,
    aim: 'Design a half adder that adds two bits and gives Sum and Carry.',
    apparatus: ['Two input switches', 'XOR gate', 'AND gate', 'Output LEDs'],
    theory: 'Sum = A ⊕ B and Carry = A · B. 1 + 1 = 10 in binary: Sum 0, Carry 1.',
    procedure: ['Run and apply all four input combinations.', 'Verify with the Truth Table tab.'],
    observe: ['Sum: 0110 · Carry: 0001'],
    circuit: () => C('digital', [
      P('lin', 'A', 0, 0), P('lin', 'B', 0, 80), P('xor', 'G1', 200, 0), P('and', 'G2', 200, 120), P('lled', 'SUM', 280, 0, 0, { color: 'green' }), P('lled', 'CARRY', 280, 120, 0, { color: 'red' }),
    ], [W([40, 0], [80, 0], [80, -20], [160, -20]), W([80, 0], [80, 100], [160, 100]), W([40, 80], [120, 80], [120, 20], [160, 20]), W([120, 80], [120, 140], [160, 140])]),
  },
  {
    id: 'full-adder', lab: 'vlsi', title: 'Full Adder', level: 'Intermediate', minutes: 20,
    aim: 'Design a full adder from two half adders and an OR gate.',
    apparatus: ['Three input switches (A, B, Cin)', '2 XOR, 2 AND, 1 OR gate', 'Output LEDs'],
    theory: 'Sum = A ⊕ B ⊕ Cin; Cout = A·B + Cin·(A ⊕ B). It adds three bits — the building block of ripple-carry adders.',
    procedure: ['Run and try all eight combinations.', 'Compare with the Truth Table tab.', 'Chain two full adders to make a 2-bit adder.'],
    observe: ['Sum: 01101001 · Cout: 00010111'],
    circuit: () => C('digital', [
      P('lin', 'A', 0, 0), P('lin', 'B', 0, 80), P('lin', 'CIN', 0, 240), P('xor', 'X1', 200, 20), P('xor', 'X2', 360, 40), P('and', 'N1', 200, 140), P('and', 'N2', 360, 180), P('or', 'O1', 520, 160),
      P('lled', 'SUM', 440, 40, 0, { color: 'green' }), P('lled', 'COUT', 600, 160, 0, { color: 'red' }),
    ], [
      W([40, 0], [160, 0]), W([80, 0], [80, 120], [160, 120]), W([40, 80], [120, 80], [120, 40], [160, 40]), W([120, 80], [120, 160], [160, 160]),
      W([240, 20], [320, 20]), W([300, 20], [300, 160], [320, 160]), W([40, 240], [280, 240], [280, 60], [320, 60]), W([280, 200], [320, 200]),
      W([240, 140], [480, 140]), W([400, 180], [480, 180]),
    ]),
  },
  {
    id: 'sr-latch', lab: 'vlsi', title: 'SR Latch using NAND Gates', level: 'Intermediate', minutes: 15,
    aim: 'Build a set–reset latch with two cross-coupled NAND gates and study its memory.',
    apparatus: ['Two input switches (S̄, R̄ — active low)', 'Two NAND gates', 'LEDs for Q and Q̄'],
    theory: 'With both inputs 1 the latch holds its state. S̄ = 0 sets Q = 1; R̄ = 0 resets Q = 0. S̄ = R̄ = 0 is the forbidden state (both outputs 1).',
    procedure: ['Run (both inputs start at 1).', 'Click S̄ to 0 then back to 1: Q stays 1 (memory).', 'Click R̄ to 0 then back to 1: Q stays 0.'],
    observe: ['The latch remembers the last set / reset'],
    circuit: () => C('digital', [
      P('lin', 'S̄', 0, -20, 0, { on: true }), P('lin', 'R̄', 0, 140, 0, { on: true }), P('nand', 'G1', 200, 0), P('nand', 'G2', 200, 120),
      P('lled', 'Q', 320, 0, 0, { color: 'green' }), P('lled', 'Q̄', 340, 120, 0, { color: 'red' }),
    ], [
      W([40, -20], [160, -20]), W([40, 140], [160, 140]), W([240, 0], [280, 0], [280, 60], [120, 60], [120, 100], [160, 100]),
      W([240, 120], [300, 120], [300, 40], [140, 40], [140, 20], [160, 20]),
    ]),
  },
  {
    id: 'd-flipflop', lab: 'vlsi', title: 'D Flip-Flop', level: 'Intermediate', minutes: 15,
    aim: 'Study a positive-edge-triggered D flip-flop with a clock.',
    apparatus: ['Clock 1 Hz', 'Input switch D', 'D flip-flop', 'LED for Q'],
    theory: 'On each rising clock edge Q takes the value of D; between edges Q does not change, whatever D does.',
    procedure: ['Run and watch the Timing tab.', 'Change D between clock edges: Q changes only at the next rising edge.'],
    observe: ['Q follows D, delayed to the next rising edge'],
    circuit: () => C('digital', [
      P('lin', 'D', 0, 0), P('lclk', 'CLK', 0, 40, 0, { freq: '1' }), P('dff', 'FF1', 160, 20), P('lled', 'Q', 260, 0, 0, { color: 'green' }),
    ], [W([40, 0], [100, 0]), W([40, 40], [100, 40])]),
  },
  {
    id: 'counter', lab: 'vlsi', title: '2-Bit Ripple Counter', level: 'Advanced', minutes: 20,
    aim: 'Build a 2-bit asynchronous up-counter with T flip-flops and show the count on a display.',
    apparatus: ['Clock 2 Hz', 'Logic 1 constant', 'Two T flip-flops', '7-segment display'],
    theory: 'With T = 1 each flip-flop toggles on its clock edge. The first divides the clock by 2; its Q̄ clocks the second, so the outputs count 0, 1, 2, 3, 0 …',
    procedure: ['Run and watch the display count 0–3.', 'Read the timing diagram: Q0 has half the clock frequency, Q1 a quarter.', 'Add a third T flip-flop (clocked by FF2’s Q̄) and wire its Q to input 4 to count to 7.'],
    observe: ['Count sequence 0 → 1 → 2 → 3 → 0', 'f(Q0) = f/2, f(Q1) = f/4'],
    circuit: () => C('digital', [
      P('lclk', 'CLK', 0, 40, 0, { freq: '2' }), P('lconst', 'HIGH', 0, -60, 0, { v: '1' }), P('tff', 'FF1', 160, 20), P('tff', 'FF2', 400, 20), P('lseg', 'HEX1', 600, 40),
      P('lprobe', 'PQ0', 240, -100, 0, { label: 'Q0' }), P('lprobe', 'PQ1', 500, 0, 0, { label: 'Q1' }),
    ], [
      W([40, 40], [100, 40]), W([40, -60], [80, -60], [80, 0], [100, 0]), W([80, -60], [320, -60], [320, 0], [340, 0]), W([220, 40], [340, 40]),
      W([220, 0], [240, 0], [240, -100], [520, -100], [520, 20], [540, 20]), W([460, 0], [500, 0], [500, 40], [540, 40]),
    ]),
  },
  {
    id: 'mux', lab: 'vlsi', title: '2-to-1 Multiplexer', level: 'Intermediate', minutes: 15,
    aim: 'Design a 2:1 multiplexer that selects one of two inputs with a select line.',
    apparatus: ['Input switches A, B, S', 'NOT, 2 AND, OR gates', 'Output LED'],
    theory: 'Y = A·S̄ + B·S: when S = 0 the output follows A, when S = 1 it follows B.',
    procedure: ['Run. With S = 0 toggle A and B: only A affects Y.', 'Set S = 1: now only B affects Y.', 'Check all eight rows in the Truth Table tab.'],
    observe: ['S = 0 → Y = A; S = 1 → Y = B'],
    circuit: () => C('digital', [
      P('lin', 'A', 0, 0), P('lin', 'S', 0, 120), P('lin', 'B', 0, 240), P('not', 'G1', 120, 120), P('and', 'G2', 240, 20), P('and', 'G3', 240, 220), P('or', 'G4', 360, 120),
      P('lled', 'Y', 440, 120, 0, { color: 'green' }),
    ], [
      W([40, 0], [200, 0]), W([40, 120], [80, 120]), W([160, 120], [180, 120], [180, 40], [200, 40]), W([60, 120], [60, 200], [200, 200]), W([40, 240], [200, 240]),
      W([280, 20], [300, 20], [300, 100], [320, 100]), W([280, 220], [300, 220], [300, 140], [320, 140]),
    ]),
  },
]

export const experimentsFor = (lab: Experiment['lab']) => EXPERIMENTS.filter(e => e.lab === lab)
