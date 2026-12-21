/* ECE Virtual Labs: the part catalogue. Each part has pins on the 20 px grid (local, unrotated),
   editable properties and an SVG symbol drawn around (0,0). Live state (LED glow, meter readings,
   logic levels) comes from the simulators. */
import type { ReactNode } from 'react'
import { fmtEng, parseEng, type Kit, type Part, type Props } from './model'

export type PropDef = {
  key: string; label: string
  kind: 'eng' | 'select' | 'bool' | 'range' | 'text'
  unit?: string; options?: { v: string; l: string }[]
  min?: number; max?: number; step?: number
  /** may be changed while the simulation runs */
  live?: boolean
  hint?: string
}
export type Live = { on?: number; text?: string; level?: boolean[]; spin?: number }
export type PartDef = {
  type: string; kit: Kit; group: string; label: string; prefix: string
  pins: { name: string; x: number; y: number }[]
  props: PropDef[]; defaults: Props
  box: [number, number, number, number]
  value?: (p: Props) => string
  draw: (p: Part, live?: Live) => ReactNode
  /** clicking the part while it runs (switches, buttons, logic inputs) */
  toggle?: string
  help: string
}

const num = (p: Props, k: string, d = 0) => { const v = parseEng(p[k] as any); return isFinite(v) ? v : d }

/* ── symbol pieces (local coordinates) ── */
const L = (x1: number, y1: number, x2: number, y2: number, k?: string) => <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} />
const leadsH = (a = 24) => <>{L(-40, 0, -a, 0)}{L(a, 0, 40, 0)}</>
const leadsV = (a = 18) => <>{L(0, -40, 0, -a)}{L(0, a, 0, 40)}</>
const zig = (w = 24, h = 8) => {
  let d = `M${-w} 0`
  const n = 6, step = (2 * w) / n
  for (let i = 0; i < n; i++) d += ` L${-w + step * (i + 0.5)} ${i % 2 ? h : -h}`
  return <path d={`${d} L${w} 0`} />
}
const arrow = (x1: number, y1: number, x2: number, y2: number, k?: string) => {
  const a = Math.atan2(y2 - y1, x2 - x1), s = 5
  return (
    <g key={k}>
      {L(x1, y1, x2, y2)}
      <path d={`M${x2} ${y2} L${x2 - s * Math.cos(a - 0.5)} ${y2 - s * Math.sin(a - 0.5)} L${x2 - s * Math.cos(a + 0.5)} ${y2 - s * Math.sin(a + 0.5)} Z`} className="cp-fill" />
    </g>
  )
}
const T = (x: number, y: number, s: string, size = 9, anchor: 'start' | 'middle' | 'end' = 'middle') =>
  <text x={x} y={y} className="cp-t" fontSize={size} textAnchor={anchor} dominantBaseline="central">{s}</text>

const LED_COLORS: Record<string, string> = { red: '#ef4444', green: '#22c55e', blue: '#3b82f6', yellow: '#facc15', white: '#f8fafc' }
export const PROBE_COLORS: Record<string, string> = { yellow: '#facc15', cyan: '#22d3ee', magenta: '#e879f9', green: '#4ade80', orange: '#fb923c' }

const wavePath = (w: string) =>
  w === 'square' ? 'M-10 4 V-5 H0 V5 H10 V-4' : w === 'triangle' ? 'M-11 4 L-5.5 -5 L0 4 L5.5 -5 L11 4' : w === 'sawtooth' ? 'M-11 5 L-1 -5 V5 L9 -5 V5' : 'M-11 0 C-7 -11 -4 -11 0 0 C4 11 7 11 11 0'

const ledGlow = (color: string, on = 0) => on > 0.02 ? <circle cx={0} cy={0} r={13 + 8 * on} fill={color} opacity={0.18 + 0.35 * on} className="cp-glow" /> : null

/* ─────────────────────────── analog parts ─────────────────────────── */

const ANALOG: PartDef[] = [
  {
    type: 'resistor', kit: 'analog', group: 'Basic Components', label: 'Resistor', prefix: 'R',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }],
    props: [
      { key: 'R', label: 'Resistance', kind: 'eng', unit: 'Ω' },
      { key: 'W', label: 'Power rating', kind: 'select', options: [{ v: '0.25', l: '¼ W' }, { v: '0.5', l: '½ W' }, { v: '1', l: '1 W' }, { v: '2', l: '2 W' }, { v: '5', l: '5 W' }, { v: '10', l: '10 W' }, { v: '25', l: '25 W' }], hint: 'It burns out when it has to dissipate far more than this' },
    ], defaults: { R: '1k', W: '0.25' },
    box: [-40, -12, 40, 12], value: p => fmtEng(num(p, 'R'), 'Ω'),
    draw: () => <>{leadsH()}{zig()}</>,
    help: 'Limits current: V = I × R.',
  },
  {
    type: 'capacitor', kit: 'analog', group: 'Basic Components', label: 'Capacitor', prefix: 'C',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }],
    props: [{ key: 'C', label: 'Capacitance', kind: 'eng', unit: 'F' }], defaults: { C: '10u' },
    box: [-40, -16, 40, 16], value: p => fmtEng(num(p, 'C'), 'F'),
    draw: () => <>{L(-40, 0, -5, 0)}{L(5, 0, 40, 0)}<g className="cp-thick">{L(-5, -14, -5, 14)}{L(5, -14, 5, 14)}</g></>,
    help: 'Stores charge: I = C dV/dt. Blocks DC, passes AC.',
  },
  {
    type: 'inductor', kit: 'analog', group: 'Basic Components', label: 'Inductor', prefix: 'L',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }],
    props: [{ key: 'L', label: 'Inductance', kind: 'eng', unit: 'H' }], defaults: { L: '10m' },
    box: [-40, -12, 40, 8], value: p => fmtEng(num(p, 'L'), 'H'),
    draw: () => <>{leadsH()}<path d="M-24 0 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0" /></>,
    help: 'Stores energy in a magnetic field: V = L dI/dt.',
  },
  {
    type: 'diode', kit: 'analog', group: 'Basic Components', label: 'Diode', prefix: 'D',
    pins: [{ name: 'A', x: -40, y: 0 }, { name: 'K', x: 40, y: 0 }],
    props: [{ key: 'model', label: 'Model', kind: 'select', options: [{ v: '1N4148', l: '1N4148 (signal)' }, { v: '1N4007', l: '1N4007 (rectifier)' }, { v: '1N5819', l: '1N5819 (Schottky)' }] }],
    defaults: { model: '1N4007' }, box: [-40, -12, 40, 12], value: p => String(p.model),
    draw: () => <>{L(-40, 0, -9, 0)}{L(9, 0, 40, 0)}<path d="M-9 -10 L-9 10 L9 0 Z" className="cp-fill-soft" /><g className="cp-thick">{L(9, -10, 9, 10)}</g></>,
    help: 'Conducts from anode (A) to cathode (K) once forward voltage (~0.7 V) is reached.',
  },
  {
    type: 'led', kit: 'analog', group: 'Basic Components', label: 'LED', prefix: 'LED',
    pins: [{ name: 'A', x: -40, y: 0 }, { name: 'K', x: 40, y: 0 }],
    props: [{ key: 'color', label: 'Colour', kind: 'select', options: Object.keys(LED_COLORS).map(v => ({ v, l: v[0].toUpperCase() + v.slice(1) })) }],
    defaults: { color: 'red' }, box: [-40, -20, 40, 14], value: p => `${p.color}`,
    draw: (p, live) => {
      const c = LED_COLORS[String(p.props.color)] || LED_COLORS.red
      return <>{ledGlow(c, live?.on)}{L(-40, 0, -9, 0)}{L(9, 0, 40, 0)}<path d="M-9 -10 L-9 10 L9 0 Z" style={{ fill: (live?.on ?? 0) > 0.02 ? c : undefined }} className="cp-fill-soft" /><g className="cp-thick">{L(9, -10, 9, 10)}</g>{arrow(0, -12, 8, -20, 'a1')}{arrow(6, -10, 14, -18, 'a2')}</>
    },
    help: 'Lights up when forward current flows (about 2 V drop). Always use a series resistor.',
  },
  {
    type: 'zener', kit: 'analog', group: 'Basic Components', label: 'Zener Diode', prefix: 'DZ',
    pins: [{ name: 'A', x: -40, y: 0 }, { name: 'K', x: 40, y: 0 }],
    props: [{ key: 'Vz', label: 'Zener voltage', kind: 'eng', unit: 'V' }], defaults: { Vz: '5.1' },
    box: [-40, -12, 40, 12], value: p => fmtEng(num(p, 'Vz'), 'V'),
    draw: () => <>{L(-40, 0, -9, 0)}{L(9, 0, 40, 0)}<path d="M-9 -10 L-9 10 L9 0 Z" className="cp-fill-soft" /><path d="M4 -13 L9 -10 L9 10 L14 13" className="cp-thick" /></>,
    help: 'Conducts in reverse at its Zener voltage: used as a voltage regulator.',
  },
  {
    type: 'npn', kit: 'analog', group: 'Basic Components', label: 'Transistor (NPN)', prefix: 'Q',
    pins: [{ name: 'B', x: -40, y: 0 }, { name: 'C', x: 0, y: -40 }, { name: 'E', x: 0, y: 40 }],
    props: [{ key: 'beta', label: 'Gain (β / hFE)', kind: 'eng' }], defaults: { beta: '100' },
    box: [-40, -40, 18, 40], value: p => `β ${num(p, 'beta', 100)}`,
    draw: () => <><circle cx={-4} cy={0} r={21} />{L(-40, 0, -13, 0)}<g className="cp-thick">{L(-13, -13, -13, 13)}</g>{L(-13, -6, 0, -18)}{L(0, -18, 0, -40)}{arrow(-13, 6, -1, 17)}{L(0, 18, 0, 40)}</>,
    help: 'A small base current controls a larger collector current (Ic = β Ib). B, C, E pins.',
  },
  {
    type: 'pnp', kit: 'analog', group: 'Basic Components', label: 'Transistor (PNP)', prefix: 'Q',
    pins: [{ name: 'B', x: -40, y: 0 }, { name: 'C', x: 0, y: 40 }, { name: 'E', x: 0, y: -40 }],
    props: [{ key: 'beta', label: 'Gain (β / hFE)', kind: 'eng' }], defaults: { beta: '100' },
    box: [-40, -40, 18, 40], value: p => `β ${num(p, 'beta', 100)}`,
    draw: () => <><circle cx={-4} cy={0} r={21} />{L(-40, 0, -13, 0)}<g className="cp-thick">{L(-13, -13, -13, 13)}</g>{arrow(0, -18, -12, -7)}{L(0, -18, 0, -40)}{L(-13, 6, 0, 18)}{L(0, 18, 0, 40)}</>,
    help: 'PNP transistor: emitter on top (to the supply), conducts when the base is pulled low.',
  },
  {
    type: 'opamp', kit: 'analog', group: 'Basic Components', label: 'Op-Amp', prefix: 'U',
    pins: [{ name: '−', x: -40, y: -20 }, { name: '+', x: -40, y: 20 }, { name: 'out', x: 40, y: 0 }],
    props: [{ key: 'rail', label: 'Supply (±)', kind: 'eng', unit: 'V', hint: 'Output swings to about 1.5 V inside the supply' }], defaults: { rail: '15' },
    box: [-40, -36, 40, 36], value: p => `±${num(p, 'rail', 15)} V`,
    draw: () => <><path d="M-28 -34 L-28 34 L30 0 Z" className="cp-fill-soft" />{L(-40, -20, -28, -20)}{L(-40, 20, -28, 20)}{L(30, 0, 40, 0)}{T(-20, -20, '−', 13)}{T(-20, 19, '+', 12)}</>,
    help: 'Ideal operational amplifier (very high gain), powered from ±supply.',
  },
  {
    type: 'ic555', kit: 'analog', group: 'Basic Components', label: '555 Timer IC', prefix: 'IC',
    pins: [
      { name: 'DIS', x: -60, y: -20 }, { name: 'THR', x: -60, y: 0 }, { name: 'TRIG', x: -60, y: 20 },
      { name: 'OUT', x: 60, y: 0 }, { name: 'CTRL', x: 60, y: 40 },
      { name: 'VCC', x: -20, y: -80 }, { name: 'RST', x: 20, y: -80 }, { name: 'GND', x: 0, y: 80 },
    ],
    props: [], defaults: {}, box: [-60, -80, 60, 80], value: () => 'NE555',
    draw: () => (
      <>
        <rect x={-40} y={-60} width={80} height={120} rx={4} className="cp-fill-soft" />
        {L(-60, -20, -40, -20)}{L(-60, 0, -40, 0)}{L(-60, 20, -40, 20)}{L(40, 0, 60, 0)}{L(40, 40, 60, 40)}{L(-20, -80, -20, -60)}{L(20, -80, 20, -60)}{L(0, 60, 0, 80)}
        {T(-36, -20, 'DIS', 7, 'start')}{T(-36, 0, 'THR', 7, 'start')}{T(-36, 20, 'TRIG', 7, 'start')}{T(36, 0, 'OUT', 7, 'end')}{T(36, 40, 'CTRL', 7, 'end')}
        {T(-20, -52, 'VCC', 7)}{T(20, -52, 'RST', 7)}{T(0, 52, 'GND', 7)}{T(0, 24, '555', 11)}
      </>
    ),
    help: 'Timer IC: astable (oscillator) or monostable (one-shot) circuits. VCC 5–15 V.',
  },

  /* sources & meters */
  {
    type: 'dc', kit: 'analog', group: 'Sources & Meters', label: 'DC Source', prefix: 'V',
    pins: [{ name: '+', x: 0, y: -40 }, { name: '−', x: 0, y: 40 }],
    props: [{ key: 'V', label: 'Voltage', kind: 'eng', unit: 'V', live: true }], defaults: { V: '5' },
    box: [-18, -40, 18, 40], value: p => fmtEng(num(p, 'V'), 'V'),
    draw: () => <>{L(0, -40, 0, -5)}{L(0, 5, 0, 40)}{L(-16, -5, 16, -5)}<g className="cp-thick">{L(-9, 5, 9, 5)}</g>{T(12, -16, '+', 10)}</>,
    help: 'Battery / DC supply. Long plate is +.',
  },
  {
    type: 'ac', kit: 'analog', group: 'Sources & Meters', label: 'Function Generator', prefix: 'V',
    pins: [{ name: '+', x: 0, y: -40 }, { name: '−', x: 0, y: 40 }],
    props: [
      { key: 'wave', label: 'Waveform', kind: 'select', live: true, options: [{ v: 'sine', l: 'Sine' }, { v: 'square', l: 'Square' }, { v: 'triangle', l: 'Triangle' }, { v: 'sawtooth', l: 'Sawtooth' }] },
      { key: 'amp', label: 'Amplitude (peak)', kind: 'eng', unit: 'V', live: true },
      { key: 'freq', label: 'Frequency', kind: 'eng', unit: 'Hz' },
      { key: 'offset', label: 'DC offset', kind: 'eng', unit: 'V', live: true },
      { key: 'duty', label: 'Duty cycle (square)', kind: 'range', min: 5, max: 95, step: 5, unit: '%', live: true },
    ],
    defaults: { wave: 'sine', amp: '5', freq: '1k', offset: '0', duty: 50 },
    box: [-20, -40, 20, 40], value: p => `${fmtEng(num(p, 'amp'), 'V')}p ${fmtEng(num(p, 'freq'), 'Hz')}`,
    draw: p => <>{leadsV()}<circle r={18} className="cp-fill-soft" /><path d={wavePath(String(p.props.wave))} />{T(12, -26, '+', 10)}</>,
    help: 'AC signal: sine, square, triangle or sawtooth with amplitude, frequency and DC offset.',
  },
  {
    type: 'isrc', kit: 'analog', group: 'Sources & Meters', label: 'Current Source', prefix: 'I',
    pins: [{ name: '+', x: 0, y: -40 }, { name: '−', x: 0, y: 40 }],
    props: [{ key: 'I', label: 'Current', kind: 'eng', unit: 'A', live: true }], defaults: { I: '1m' },
    box: [-20, -40, 20, 40], value: p => fmtEng(num(p, 'I'), 'A'),
    draw: () => <>{leadsV()}<circle r={18} className="cp-fill-soft" />{arrow(0, 10, 0, -10)}</>,
    help: 'Pushes a fixed current out of the + terminal.',
  },
  {
    type: 'ground', kit: 'analog', group: 'Sources & Meters', label: 'Ground', prefix: 'GND',
    pins: [{ name: 'g', x: 0, y: 0 }],
    props: [], defaults: {}, box: [-14, 0, 14, 24],
    draw: () => <>{L(0, 0, 0, 10)}{L(-14, 10, 14, 10)}{L(-9, 16, 9, 16)}{L(-4, 22, 4, 22)}</>,
    help: '0 V reference. Every circuit needs one ground.',
  },
  {
    type: 'probe', kit: 'analog', group: 'Sources & Meters', label: 'Scope Probe', prefix: 'P',
    pins: [{ name: 'p', x: 0, y: 0 }],
    props: [{ key: 'label', label: 'Channel name', kind: 'text' }, { key: 'color', label: 'Trace colour', kind: 'select', options: Object.keys(PROBE_COLORS).map(v => ({ v, l: v[0].toUpperCase() + v.slice(1) })) }],
    defaults: { label: 'Vout', color: 'yellow' }, box: [-4, -34, 60, 4],
    draw: (p, live) => {
      const c = PROBE_COLORS[String(p.props.color)] || PROBE_COLORS.yellow
      return <><circle r={3.5} style={{ fill: c, stroke: c }} />{L(0, 0, 12, -16)}<rect x={8} y={-32} width={50} height={16} rx={8} style={{ stroke: c, fill: `${c}22` }} />{T(33, -24, live?.text || String(p.props.label || 'Probe'), 8)}</>
    },
    help: 'Shows this point’s voltage (to ground) on the oscilloscope.',
  },
  {
    type: 'voltmeter', kit: 'analog', group: 'Sources & Meters', label: 'Voltmeter', prefix: 'VM',
    pins: [{ name: '+', x: -40, y: 0 }, { name: '−', x: 40, y: 0 }],
    props: [], defaults: {}, box: [-40, -34, 40, 18],
    draw: (_p, live) => <>{leadsH(17)}<circle r={17} className="cp-fill-soft" />{T(0, 0, 'V', 12)}{live?.text && <g><rect x={-30} y={-34} width={60} height={14} rx={3} className="cp-lcd" />{T(0, -27, live.text, 8)}</g>}</>,
    help: 'Measures the voltage between its + and − leads (connect across a part).',
  },
  {
    type: 'ammeter', kit: 'analog', group: 'Sources & Meters', label: 'Ammeter', prefix: 'AM',
    pins: [{ name: '+', x: -40, y: 0 }, { name: '−', x: 40, y: 0 }],
    props: [], defaults: {}, box: [-40, -34, 40, 18],
    draw: (_p, live) => <>{leadsH(17)}<circle r={17} className="cp-fill-soft" />{T(0, 0, 'A', 12)}{live?.text && <g><rect x={-30} y={-34} width={60} height={14} rx={3} className="cp-lcd" />{T(0, -27, live.text, 8)}</g>}</>,
    help: 'Measures current flowing from + to − (connect in series).',
  },

  /* sensors & outputs */
  {
    type: 'switch', kit: 'analog', group: 'Sensors & Modules', label: 'Switch', prefix: 'S',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }],
    props: [{ key: 'closed', label: 'Closed', kind: 'bool', live: true }], defaults: { closed: false },
    box: [-40, -18, 40, 8], value: p => (p.closed ? 'ON' : 'OFF'), toggle: 'closed',
    draw: p => <>{L(-40, 0, -16, 0)}{L(16, 0, 40, 0)}<circle cx={-16} r={2.5} className="cp-fill" /><circle cx={16} r={2.5} className="cp-fill" /><g className="cp-thick">{p.props.closed ? L(-16, 0, 16, 0) : L(-16, 0, 13, -14)}</g></>,
    help: 'Click it while the simulation runs to switch it ON / OFF.',
  },
  {
    type: 'button', kit: 'analog', group: 'Sensors & Modules', label: 'Push Button', prefix: 'SW',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }],
    props: [{ key: 'closed', label: 'Pressed', kind: 'bool', live: true }], defaults: { closed: false },
    box: [-40, -22, 40, 8], toggle: 'closed',
    draw: p => { const d = p.props.closed ? 6 : 0; return <>{L(-40, 0, -16, 0)}{L(16, 0, 40, 0)}<circle cx={-16} r={2.5} className="cp-fill" /><circle cx={16} r={2.5} className="cp-fill" /><g className="cp-thick">{L(-18, -8 + d, 18, -8 + d)}</g>{L(0, -8 + d, 0, -20 + d)}</> },
    help: 'Momentary switch: click to press / release.',
  },
  {
    type: 'pot', kit: 'analog', group: 'Sensors & Modules', label: 'Potentiometer', prefix: 'RV',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }, { name: 'W', x: 0, y: -40 }],
    props: [{ key: 'R', label: 'Total resistance', kind: 'eng', unit: 'Ω' }, { key: 'pos', label: 'Wiper position', kind: 'range', min: 0, max: 100, step: 1, unit: '%', live: true }],
    defaults: { R: '10k', pos: 50 }, box: [-40, -40, 40, 12], value: p => `${fmtEng(num(p, 'R'), 'Ω')} @${p.pos}%`,
    draw: p => { const x = -24 + 48 * (Number(p.props.pos) / 100); return <>{leadsH()}{zig()}{L(0, -40, 0, -24)}{L(0, -24, x, -24)}{arrow(x, -24, x, -10)}</> },
    help: 'Variable resistor with a wiper (W). Drag the wiper slider to change it.',
  },
  {
    type: 'ldr', kit: 'analog', group: 'Sensors & Modules', label: 'LDR (Light Sensor)', prefix: 'LDR',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }],
    props: [{ key: 'lux', label: 'Light level', kind: 'range', min: 1, max: 1000, step: 1, unit: 'lux', live: true }], defaults: { lux: 300 },
    box: [-40, -30, 40, 14], value: p => `${p.lux} lux`,
    draw: () => <>{leadsH()}<rect x={-24} y={-10} width={48} height={20} rx={10} className="cp-fill-soft" />{zig(16, 5)}{arrow(-20, -28, -10, -14, 'l1')}{arrow(-8, -28, 2, -14, 'l2')}</>,
    help: 'Resistance falls as light increases (≈ 200 kΩ dark, ≈ 1 kΩ bright).',
  },
  {
    type: 'ntc', kit: 'analog', group: 'Sensors & Modules', label: 'Thermistor (NTC)', prefix: 'TH',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }],
    props: [{ key: 'R25', label: 'Resistance at 25 °C', kind: 'eng', unit: 'Ω' }, { key: 'temp', label: 'Temperature', kind: 'range', min: -20, max: 120, step: 1, unit: '°C', live: true }],
    defaults: { R25: '10k', temp: 25 }, box: [-40, -20, 40, 14], value: p => `${p.temp} °C`,
    draw: () => <>{leadsH()}<rect x={-24} y={-9} width={48} height={18} className="cp-fill-soft" />{L(-20, 14, 14, -16)}{L(14, -16, 22, -16)}{T(28, 16, 't°', 8)}</>,
    help: 'Temperature sensor: resistance falls as temperature rises (B = 3950).',
  },
  {
    type: 'lamp', kit: 'analog', group: 'Sensors & Modules', label: 'Lamp', prefix: 'LP',
    pins: [{ name: '1', x: -40, y: 0 }, { name: '2', x: 40, y: 0 }],
    props: [{ key: 'R', label: 'Resistance', kind: 'eng', unit: 'Ω' }, { key: 'W', label: 'Rated power', kind: 'eng', unit: 'W' }], defaults: { R: '50', W: '0.5' },
    box: [-40, -16, 40, 16], value: p => fmtEng(num(p, 'W'), 'W'),
    draw: (_p, live) => <>{ledGlow('#fde047', live?.on)}{leadsH(15)}<circle r={15} className="cp-fill-soft" style={{ fill: (live?.on ?? 0) > 0.05 ? `rgba(253,224,71,${0.25 + 0.6 * (live?.on ?? 0)})` : undefined }} />{L(-10, -10, 10, 10)}{L(-10, 10, 10, -10)}</>,
    help: 'Glows brighter with more power.',
  },
  {
    type: 'motor', kit: 'analog', group: 'Sensors & Modules', label: 'DC Motor', prefix: 'M',
    pins: [{ name: '+', x: -40, y: 0 }, { name: '−', x: 40, y: 0 }],
    props: [{ key: 'R', label: 'Winding resistance', kind: 'eng', unit: 'Ω' }], defaults: { R: '20' },
    box: [-40, -18, 40, 18],
    draw: (_p, live) => <>{leadsH(17)}<circle r={17} className="cp-fill-soft" />{T(0, 0, 'M', 12)}{(live?.spin ?? 0) > 0.02 && <circle r={13} className="cp-spin" style={{ animationDuration: `${Math.max(0.15, 1.2 - (live?.spin ?? 0))}s` }} />}</>,
    help: 'Spins faster with more current.',
  },
  {
    type: 'buzzer', kit: 'analog', group: 'Sensors & Modules', label: 'Buzzer', prefix: 'BZ',
    pins: [{ name: '+', x: -40, y: 0 }, { name: '−', x: 40, y: 0 }],
    props: [{ key: 'R', label: 'Resistance', kind: 'eng', unit: 'Ω' }], defaults: { R: '100' },
    box: [-40, -24, 40, 14],
    draw: (_p, live) => <>{leadsH(16)}<path d="M-16 8 A16 16 0 0 1 16 8 Z" className="cp-fill-soft" />{(live?.on ?? 0) > 0.05 && <g className="cp-buzz"><path d="M-10 -14 q-4 -4 0 -8" /><path d="M10 -14 q4 -4 0 -8" /></g>}</>,
    help: 'Sounds (shown as waves) when more than 5 mA flows.',
  },
]

/* ─────────────────────────── digital parts ─────────────────────────── */

const gateLeads = (out = 25) => <>{L(-40, -20, -20, -20)}{L(-40, 20, -20, 20)}{L(out, 0, 40, 0)}</>
const AND = 'M-20 -25 H0 A25 25 0 0 1 0 25 H-20 Z'
const OR = 'M-24 -25 Q2 -25 25 0 Q2 25 -24 25 Q-12 0 -24 -25 Z'
const bubble = (x: number) => <circle cx={x} cy={0} r={4} className="cp-fill-soft" />
const gate = (type: string, label: string, shape: ReactNode, help: string): PartDef => ({
  type, kit: 'digital', group: 'Logic Gates', label, prefix: 'G',
  pins: [{ name: 'A', x: -40, y: -20 }, { name: 'B', x: -40, y: 20 }, { name: 'Y', x: 40, y: 0 }],
  props: [], defaults: {}, box: [-40, -26, 40, 26], draw: () => shape, help,
})
const ffBox = (labels: [string, number][], clockY: number, outs = true) => (
  <>
    <rect x={-40} y={-40} width={80} height={80} rx={3} className="cp-fill-soft" />
    {labels.map(([s, y]) => <g key={s}>{L(-60, y, -40, y)}{s !== '>' && T(-34, y, s, 8, 'start')}</g>)}
    <path d={`M-40 ${clockY - 6} L-32 ${clockY} L-40 ${clockY + 6}`} />
    {outs && <>{L(40, -20, 60, -20)}{L(40, 20, 60, 20)}{T(34, -20, 'Q', 8, 'end')}{T(34, 20, 'Q', 8, 'end')}<line x1={28.5} y1={15} x2={34} y2={15} strokeWidth={0.9} /></>}
  </>
)
const SEG: Record<string, string> = { a: 'M-10 -26 H10', b: 'M12 -24 V-2', c: 'M12 2 V24', d: 'M-10 26 H10', e: 'M-12 2 V24', f: 'M-12 -24 V-2', g: 'M-10 0 H10' }
const HEX = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg', 'abcefg', 'cdefg', 'adef', 'bcdeg', 'adefg', 'aefg']

const DIGITAL: PartDef[] = [
  {
    type: 'lin', kit: 'digital', group: 'Inputs & Outputs', label: 'Input Switch', prefix: 'IN',
    pins: [{ name: 'out', x: 40, y: 0 }], props: [{ key: 'on', label: 'Value (1 / 0)', kind: 'bool', live: true }], defaults: { on: false },
    box: [-22, -14, 40, 14], toggle: 'on',
    draw: p => <><rect x={-22} y={-14} width={34} height={28} rx={5} className={p.props.on ? 'cp-hi' : 'cp-fill-soft'} />{T(-5, 0, p.props.on ? '1' : '0', 13)}{L(12, 0, 40, 0)}</>,
    help: 'Click to toggle between 0 and 1.',
  },
  {
    type: 'lbtn', kit: 'digital', group: 'Inputs & Outputs', label: 'Push Button', prefix: 'BT',
    pins: [{ name: 'out', x: 40, y: 0 }], props: [{ key: 'on', label: 'Pressed', kind: 'bool', live: true }], defaults: { on: false },
    box: [-22, -14, 40, 14], toggle: 'on',
    draw: p => <><rect x={-22} y={-14} width={34} height={28} rx={14} className={p.props.on ? 'cp-hi' : 'cp-fill-soft'} />{T(-5, 0, '⏻', 10)}{L(12, 0, 40, 0)}</>,
    help: 'Gives 1 while pressed (click again to release).',
  },
  {
    type: 'lclk', kit: 'digital', group: 'Inputs & Outputs', label: 'Clock', prefix: 'CLK',
    pins: [{ name: 'out', x: 40, y: 0 }], props: [{ key: 'freq', label: 'Frequency', kind: 'eng', unit: 'Hz' }], defaults: { freq: '1' },
    box: [-22, -14, 40, 14], value: p => fmtEng(num(p, 'freq', 1), 'Hz'),
    draw: (_p, live) => <><rect x={-22} y={-14} width={34} height={28} rx={5} className={live?.level?.[0] ? 'cp-hi' : 'cp-fill-soft'} /><path d="M-16 6 H-11 V-6 H-5 V6 H1 V-6 H6" />{L(12, 0, 40, 0)}</>,
    help: 'Square-wave clock for flip-flops and counters.',
  },
  {
    type: 'lconst', kit: 'digital', group: 'Inputs & Outputs', label: 'Constant', prefix: 'K',
    pins: [{ name: 'out', x: 40, y: 0 }], props: [{ key: 'v', label: 'Value', kind: 'select', options: [{ v: '1', l: '1 (HIGH / VCC)' }, { v: '0', l: '0 (LOW / GND)' }] }], defaults: { v: '1' },
    box: [-14, -12, 40, 12],
    draw: p => <><rect x={-14} y={-12} width={26} height={24} rx={4} className={p.props.v === '1' ? 'cp-hi' : 'cp-fill-soft'} />{T(-1, 0, String(p.props.v), 12)}{L(12, 0, 40, 0)}</>,
    help: 'Fixed logic 1 or 0.',
  },
  {
    type: 'lled', kit: 'digital', group: 'Inputs & Outputs', label: 'Output LED', prefix: 'OUT',
    pins: [{ name: 'in', x: -40, y: 0 }], props: [{ key: 'color', label: 'Colour', kind: 'select', options: Object.keys(LED_COLORS).map(v => ({ v, l: v[0].toUpperCase() + v.slice(1) })) }], defaults: { color: 'red' },
    box: [-40, -14, 14, 14],
    draw: (p, live) => { const c = LED_COLORS[String(p.props.color)] || LED_COLORS.red; const on = !!live?.level?.[0]; return <>{on && ledGlow(c, 1)}{L(-40, 0, -12, 0)}<circle r={12} className="cp-fill-soft" style={on ? { fill: c } : undefined} /></> },
    help: 'Lights when its input is 1.',
  },
  {
    type: 'lseg', kit: 'digital', group: 'Inputs & Outputs', label: '7-Segment (Hex)', prefix: 'HEX',
    pins: [{ name: '1', x: -60, y: -30 + 10 }, { name: '2', x: -60, y: 0 }, { name: '4', x: -60, y: 20 }, { name: '8', x: -60, y: 40 }].map((p, i) => ({ ...p, y: -20 + i * 20 })),
    props: [], defaults: {}, box: [-60, -40, 30, 40],
    draw: (_p, live) => {
      const lv = live?.level || []
      const v = (lv[0] ? 1 : 0) + (lv[1] ? 2 : 0) + (lv[2] ? 4 : 0) + (lv[3] ? 8 : 0)
      return (
        <>
          <rect x={-40} y={-40} width={70} height={80} rx={4} className="cp-fill-soft" />
          {[0, 1, 2, 3].map(i => <g key={i}>{L(-60, -20 + i * 20, -40, -20 + i * 20)}{T(-35, -20 + i * 20, String(1 << i), 7, 'start')}</g>)}
          <g transform="translate(7 0)">{Object.entries(SEG).map(([s, d]) => <path key={s} d={d} className={live && HEX[v].includes(s) ? 'cp-seg-on' : 'cp-seg'} />)}</g>
        </>
      )
    },
    help: 'Shows the 4-bit input (1, 2, 4, 8) as a hex digit 0–F.',
  },
  {
    type: 'lprobe', kit: 'digital', group: 'Inputs & Outputs', label: 'Timing Probe', prefix: 'P',
    pins: [{ name: 'p', x: 0, y: 0 }],
    props: [{ key: 'label', label: 'Signal name', kind: 'text' }], defaults: { label: 'Q' }, box: [-4, -34, 60, 4],
    draw: (p, live) => <><circle r={3.5} className="cp-fill" />{L(0, 0, 12, -16)}<rect x={8} y={-32} width={50} height={16} rx={8} className={live?.level?.[0] ? 'cp-hi' : 'cp-fill-soft'} />{T(33, -24, String(p.props.label || 'P'), 8)}</>,
    help: 'Adds this signal to the timing diagram.',
  },
  gate('and', 'AND', <>{gateLeads()}<path d={AND} className="cp-fill-soft" /></>, 'Y = A · B (1 only when both inputs are 1).'),
  gate('or', 'OR', <>{L(-40, -20, -18, -20)}{L(-40, 20, -18, 20)}{L(25, 0, 40, 0)}<path d={OR} className="cp-fill-soft" /></>, 'Y = A + B (1 when any input is 1).'),
  {
    type: 'not', kit: 'digital', group: 'Logic Gates', label: 'NOT', prefix: 'G',
    pins: [{ name: 'A', x: -40, y: 0 }, { name: 'Y', x: 40, y: 0 }], props: [], defaults: {}, box: [-40, -18, 40, 18],
    draw: () => <>{L(-40, 0, -20, 0)}<path d="M-20 -16 L-20 16 L12 0 Z" className="cp-fill-soft" />{bubble(16)}{L(20, 0, 40, 0)}</>,
    help: 'Y = Ā (inverts the input).',
  },
  gate('nand', 'NAND', <>{L(-40, -20, -20, -20)}{L(-40, 20, -20, 20)}{L(33, 0, 40, 0)}<path d={AND} className="cp-fill-soft" />{bubble(29)}</>, 'Y = (A · B)̄ — universal gate.'),
  gate('nor', 'NOR', <>{L(-40, -20, -18, -20)}{L(-40, 20, -18, 20)}{L(33, 0, 40, 0)}<path d={OR} className="cp-fill-soft" />{bubble(29)}</>, 'Y = (A + B)̄ — universal gate.'),
  gate('xor', 'XOR', <>{L(-40, -20, -18, -20)}{L(-40, 20, -18, 20)}{L(25, 0, 40, 0)}<path d={OR} className="cp-fill-soft" /><path d="M-30 -25 Q-18 0 -30 25" /></>, 'Y = A ⊕ B (1 when the inputs differ).'),
  gate('xnor', 'XNOR', <>{L(-40, -20, -18, -20)}{L(-40, 20, -18, 20)}{L(33, 0, 40, 0)}<path d={OR} className="cp-fill-soft" /><path d="M-30 -25 Q-18 0 -30 25" />{bubble(29)}</>, 'Y = (A ⊕ B)̄ (1 when the inputs are equal).'),
  {
    type: 'dff', kit: 'digital', group: 'Flip-Flops', label: 'D Flip-Flop', prefix: 'FF',
    pins: [{ name: 'D', x: -60, y: -20 }, { name: 'CLK', x: -60, y: 20 }, { name: 'Q', x: 60, y: -20 }, { name: 'Q̄', x: 60, y: 20 }],
    props: [], defaults: {}, box: [-60, -40, 60, 40],
    draw: () => ffBox([['D', -20], ['>', 20]], 20),
    help: 'On the clock’s rising edge, Q takes the value of D.',
  },
  {
    type: 'jkff', kit: 'digital', group: 'Flip-Flops', label: 'JK Flip-Flop', prefix: 'FF',
    pins: [{ name: 'J', x: -60, y: -20 }, { name: 'CLK', x: -60, y: 0 }, { name: 'K', x: -60, y: 20 }, { name: 'Q', x: 60, y: -20 }, { name: 'Q̄', x: 60, y: 20 }],
    props: [], defaults: {}, box: [-60, -40, 60, 40],
    draw: () => ffBox([['J', -20], ['>', 0], ['K', 20]], 0),
    help: 'J=K=0 hold, J=1 set, K=1 reset, J=K=1 toggle (on the rising edge).',
  },
  {
    type: 'tff', kit: 'digital', group: 'Flip-Flops', label: 'T Flip-Flop', prefix: 'FF',
    pins: [{ name: 'T', x: -60, y: -20 }, { name: 'CLK', x: -60, y: 20 }, { name: 'Q', x: 60, y: -20 }, { name: 'Q̄', x: 60, y: 20 }],
    props: [], defaults: {}, box: [-60, -40, 60, 40],
    draw: () => ffBox([['T', -20], ['>', 20]], 20),
    help: 'Toggles Q on each rising clock edge while T = 1 (used in counters).',
  },
]

export const PARTS: PartDef[] = [...ANALOG, ...DIGITAL]
const BY_TYPE = new Map(PARTS.map(p => [p.type, p]))
export const partDef = (type: string): PartDef => BY_TYPE.get(type) || ANALOG[0]
export const pinsOf = (type: string) => partDef(type).pins
export const partsFor = (kit: Kit) => PARTS.filter(p => p.kit === kit)
export const groupsFor = (kit: Kit) => [...new Set(partsFor(kit).map(p => p.group))]
export { num as propNum, LED_COLORS }
