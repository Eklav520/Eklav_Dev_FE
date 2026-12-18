/* ECE Virtual Labs → IoT Lab: practice workbench for ESP32 IoT nodes. The student wires sensors / actuators to the
   board from the Components Library (or loads the reference wiring), sets the automation rules and the Wi-Fi / MQTT
   settings and runs the node against a simulated environment and broker. Panels: circuit, generated firmware, Serial
   Monitor, live dashboard, MQTT settings and the experiment checklist; tabs for theory, procedure, code, a cloud
   dashboard (charts, controls, message log, map), observations and the report. Model in ./iot/engine.ts. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Maximize2, Minimize2, AlertTriangle, Play, Square, RotateCcw, Copy, Download, CheckCircle2, ChevronDown, ChevronRight, Search, X, Trash2, Undo2, Redo2,
  Monitor, BookOpen, ListOrdered, ClipboardList, FileText, CodeXml, LayoutDashboard, Cpu, Thermometer, Droplets, Footprints, SunDim, Sprout, Zap, MapPin,
  StepForward, ToggleRight, Lightbulb, Volume2, MonitorSmartphone, Wifi, WifiOff, Radio, Globe, Cloud, Server, Settings2, Eraser, LayoutGrid, Activity, Circle, Info, MousePointer2, Send, Gauge,
} from 'lucide-react'
import { highlight } from './EmbeddedLab'
import { XYChart, type ChartSpec } from './dsplab/Charts'
import {
  DEVS, SIG_INFO, IOT_EXPERIMENTS, IotSim, goals, generateCode, newDev, pinName, pinNote, pinProblem, boardPins, isActuator, cmdWord, clock, devSigs, BROKERS, LAB_SSID, LAB_PASS,
  type IotParams, type IotDev, type DevKind, type Sig, type Board, type IotExperiment, type ExecEv, type ExecKind,
} from './iot/engine'

export type IotHandle = { getParams: () => IotParams; resultSummary: () => string }
type Props = { initial: IotParams; onChange?: (p: IotParams) => void; title: string; icon?: ReactNode; actions?: ReactNode; experimentId?: string; onPick?: (id: string) => void }
type Tab = 'simulation' | 'theory' | 'procedure' | 'code' | 'cloud' | 'observation' | 'report'
const TABS: [Tab, string, typeof Monitor][] = [['simulation', 'Simulation', Monitor], ['theory', 'Theory', BookOpen], ['procedure', 'Procedure', ListOrdered], ['code', 'Code', CodeXml], ['cloud', 'Cloud Dashboard', LayoutDashboard], ['observation', 'Observation', ClipboardList], ['report', 'Report', FileText]]
const SIG_ICON: Record<Sig, typeof Thermometer> = { temp: Thermometer, hum: Droplets, motion: Footprints, light: SunDim, soil: Sprout, current: Zap, power: Gauge, dist: MapPin }
const SIG_COLOR: Record<Sig, string> = { temp: '#22d3ee', hum: '#a78bfa', motion: '#4ade80', light: '#facc15', soil: '#84cc16', current: '#fb923c', power: '#f472b6', dist: '#38bdf8' }
const RATES = [1, 5, 10, 30, 60]
const LOADS = ['Light', 'Fan', 'Pump', 'Load', 'Heater', 'Door lock']
const clone = (p: IotParams): IotParams => JSON.parse(JSON.stringify(p))

/* ─────────────────────────── library ─────────────────────────── */

type LibItem = { id: string; name: string; icon: typeof Cpu; desc: string; dev?: DevKind; board?: Board; act?: 'mqtt' | 'http' | 'wifi' | 'cloud' }
const LIB: { id: string; name: string; color: string; items: LibItem[] }[] = [
  { id: 'mcu', name: 'Microcontrollers', color: '#22d3ee', items: [
    { id: 'esp32', name: 'ESP32', icon: Cpu, board: 'esp32', desc: 'ESP32 DevKit: dual-core 240 MHz with built-in Wi-Fi and Bluetooth, 3.3 V GPIO, 12-bit ADC.' },
    { id: 'uno', name: 'Arduino Uno', icon: Cpu, board: 'uno', desc: 'Arduino Uno (ATmega328P, 5 V). No Wi-Fi: data stays local.' },
  ] },
  { id: 'sens', name: 'Sensors', color: '#4ade80', items: [
    { id: 'dht11', name: 'DHT11', icon: Thermometer, dev: 'dht11', desc: DEVS.dht11.desc }, { id: 'pir', name: 'PIR (Motion)', icon: Footprints, dev: 'pir', desc: DEVS.pir.desc },
    { id: 'ldr', name: 'LDR (Light)', icon: SunDim, dev: 'ldr', desc: DEVS.ldr.desc }, { id: 'soil', name: 'Soil Moisture', icon: Sprout, dev: 'soil', desc: DEVS.soil.desc },
    { id: 'acs712', name: 'ACS712 (Current)', icon: Zap, dev: 'acs712', desc: DEVS.acs712.desc }, { id: 'gps', name: 'GPS', icon: MapPin, dev: 'gps', desc: DEVS.gps.desc },
  ] },
  { id: 'act', name: 'Actuators', color: '#facc15', items: [
    { id: 'relay', name: 'Relay (Switch)', icon: ToggleRight, dev: 'relay', desc: DEVS.relay.desc }, { id: 'led', name: 'LED', icon: Lightbulb, dev: 'led', desc: DEVS.led.desc },
    { id: 'buzzer', name: 'Buzzer', icon: Volume2, dev: 'buzzer', desc: DEVS.buzzer.desc },
  ] },
  { id: 'conn', name: 'Connectivity', color: '#38bdf8', items: [
    { id: 'wifi', name: 'Wi-Fi', icon: Wifi, act: 'wifi', desc: 'Built-in 2.4 GHz Wi-Fi of the ESP32 (set the SSID and password in MQTT Settings).' },
    { id: 'mqtt', name: 'MQTT', icon: Radio, act: 'mqtt', desc: 'Publish / subscribe messaging through a broker (port 1883). Click to use MQTT.' },
    { id: 'http', name: 'HTTP', icon: Globe, act: 'http', desc: 'REST upload to a cloud channel (ThingSpeak-style HTTP GET/POST). Click to use HTTP.' },
  ] },
  { id: 'disp', name: 'Displays', color: '#a78bfa', items: [{ id: 'oled', name: 'OLED 0.96"', icon: MonitorSmartphone, dev: 'oled', desc: DEVS.oled.desc }] },
  { id: 'svc', name: 'IoT Services (Cloud)', color: '#f472b6', items: [
    { id: 'dash', name: 'Cloud Dashboard', icon: LayoutDashboard, act: 'cloud', desc: 'Live tiles, charts, remote control and the MQTT message log.' },
    { id: 'broker', name: 'MQTT Broker', icon: Server, act: 'mqtt', desc: `Public brokers: ${BROKERS.join(', ')}.` },
    { id: 'ts', name: 'ThingSpeak', icon: Cloud, act: 'http', desc: 'HTTP cloud channel: the node sends its readings with an API key.' },
  ] },
]

/* ─────────────────────────── board drawing ─────────────────────────── */

const ESP_L: (number | string)[] = ['EN', 36, 39, 34, 35, 32, 33, 25, 26, 27, 14, 12, 13, 'GND', 'VIN']
const ESP_R: (number | string)[] = [23, 22, 1, 3, 21, 19, 18, 5, 17, 16, 4, 2, 15, 'GND', '3V3']
const BX = 382, BY = 52, BWD = 136, BHT = 300, PSTEP = 19
const WFX = BX + BWD / 2 + 22, WFY = BY - 30, CLX = 812, CLY = 22     // Wi-Fi antenna → cloud / broker node
const UNO_T = [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]
const UNO_B: (number | string)[] = ['5V', 'GND', 14, 15, 16, 17, 18, 19]
function headerXY(b: Board, p: number | string, side?: 'l' | 'r'): [number, number] | null {
  if (b === 'esp32') {
    const l = ESP_L.indexOf(p), r = ESP_R.indexOf(p)
    if (side !== 'r' && l >= 0) return [BX + 8, BY + 22 + l * PSTEP]
    if (r >= 0) return [BX + BWD - 8, BY + 22 + r * PSTEP]
    return null
  }
  const t = UNO_T.indexOf(p as number), bo = UNO_B.indexOf(p)
  if (t >= 0) return [BX - 40 + 10 + t * 17, BY + 92]
  if (bo >= 0) return [BX - 40 + 40 + bo * 17, BY + 238]
  return null
}
/* ── execution animation helpers ── */
export type Anim = { ev: ExecEv; f: number }        // f: 0 → 1 progress of the packet
export const ANIM_MS = 1500
const KIND_COL: Record<ExecKind, string> = { boot: '#a78bfa', wifi: '#38bdf8', mqtt: '#38bdf8', read: '#22d3ee', act: '#ff7a1a', pub: '#4ade80', cmd: '#f472b6' }
/** point at fraction f along an orthogonal wire path made of M / H / V commands */
function pathAt(d: string, f: number): [number, number] {
  const pts: [number, number][] = []
  const tok = d.match(/[MHV]|-?\d+(\.\d+)?/g) || []
  let x = 0, y = 0
  for (let i = 0; i < tok.length; i++) {
    const c = tok[i]
    if (c === 'M') { x = +tok[++i]; y = +tok[++i]; pts.push([x, y]) } else if (c === 'H') { x = +tok[++i]; pts.push([x, y]) } else if (c === 'V') { y = +tok[++i]; pts.push([x, y]) }
  }
  const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]))
  let L = seg.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, f))
  for (let i = 0; i < seg.length; i++) {
    if (L <= seg[i] || i === seg.length - 1) { const t = seg[i] ? Math.min(1, L / seg[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t] }
    L -= seg[i]
  }
  return pts[0] || [0, 0]
}
/** firmware line that an event executes */
export function execLine(code: string[], ev: ExecEv | null | undefined): number {
  if (!ev?.code) return -1
  // rule events run in loop(), never in the MQTT callback (msg == …)
  const lastOf = (t: string) => { for (let i = code.length - 1; i >= 0; i--) if (code[i].includes(t) && !code[i].includes('msg ==')) return i; return -1 }
  // a rule with hysteresis has separate HIGH / LOW lines: point at the one that ran
  if (ev.last) { const exact = ev.tag ? lastOf(`${ev.code}, ${ev.tag})`) : -1; return exact >= 0 ? exact : lastOf(ev.code) }
  return code.findIndex(l => l.includes(ev.code!))
}
function Packet({ x, y, c, tag, ok }: { x: number; y: number; c: string; tag?: string; ok: boolean }) {
  const w = tag ? Math.max(30, tag.length * 6.2 + 12) : 0
  return (
    <g transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`} className="iot-pkt" style={{ pointerEvents: 'none' }}>
      <circle r={9} fill={c} opacity={0.22} /><circle r={5} fill={ok ? c : '#ef4444'} stroke="#fff" strokeWidth={1.4} />
      {tag && <g transform="translate(0,-17)"><rect x={-w / 2} y={-9} width={w} height={16} rx={5} fill="#0b1220" stroke={ok ? c : '#ef4444'} /><text y={3} textAnchor="middle" className="iot-pkt-t" fill={ok ? c : '#fca5a5'}>{tag}</text></g>}
    </g>
  )
}

const WIRE = ['#facc15', '#22d3ee', '#f472b6', '#4ade80', '#fb923c', '#a78bfa', '#38bdf8', '#f87171']

function DevGlyph({ d, s, on }: { d: IotDev; s: IotSim | null; on: boolean }) {
  const r = s?.read || {}
  switch (d.k) {
    case 'dht11': return <g><rect x={-26} y={-22} width={52} height={44} rx={4} fill="#3b82f6" stroke="#93c5fd" />{Array.from({ length: 20 }, (_, i) => <rect key={i} x={-20 + (i % 5) * 9} y={-16 + Math.floor(i / 5) * 9} width={5} height={5} rx={1} fill="#1e3a8a" />)}</g>
    case 'pir': return <g><rect x={-30} y={-6} width={60} height={30} rx={4} fill="#166534" stroke="#4ade80" /><circle cx={0} cy={-4} r={20} fill="#f1f5f9" stroke="#cbd5e1" /><path d="M-14 -4 Q0 -22 14 -4 M-17 4 Q0 -10 17 4 M-8 -12 L-8 10 M8 -12 L8 10" stroke="#cbd5e1" fill="none" />{(r.motion ?? 0) > 0 && <circle cx={0} cy={-4} r={25} fill="none" stroke="#fb923c" strokeWidth={2.5} className="iot-pulse" />}</g>
    case 'ldr': return <g><circle r={18} fill="#b45309" stroke="#fbbf24" /><circle r={13} fill="#fde68a" opacity={0.25 + 0.7 * ((r.light ?? 50) / 100)} /><path d="M-10 -6 H8 V-2 H-8 V2 H8 V6 H-10" stroke="#7c2d12" strokeWidth={2} fill="none" /></g>
    case 'soil': { const m = (r.soil ?? 50) / 100; return <g><rect x={-34} y={2} width={68} height={22} rx={3} fill="#78350f" /><rect x={-34} y={24 - 22 * m} width={68} height={22 * m} rx={3} fill="#0ea5e9" opacity={0.35} /><rect x={-14} y={-24} width={28} height={16} rx={2} fill="#1d4ed8" /><path d="M-8 -8 V20 M8 -8 V20" stroke="#fbbf24" strokeWidth={5} /></g> }
    case 'acs712': return <g><rect x={-30} y={-20} width={60} height={40} rx={4} fill="#b91c1c" stroke="#fca5a5" /><rect x={-26} y={-14} width={22} height={28} rx={2} fill="#2563eb" /><rect x={4} y={-6} width={18} height={12} rx={1} fill="#111827" /><text x={13} y={16} textAnchor="middle" className="iot-tiny">ACS712</text></g>
    case 'gps': return <g><rect x={-30} y={-22} width={60} height={44} rx={4} fill="#1e40af" stroke="#93c5fd" /><rect x={-17} y={-17} width={34} height={34} rx={3} fill="#d6b77a" /><rect x={-9} y={-9} width={18} height={18} fill="#a16207" />{s && s.t % 2 < 1 && <circle cx={24} cy={-16} r={3} fill="#4ade80" />}</g>
    case 'relay': {
      const load = d.load || 'Load'
      return (
        <g>
          <rect x={-34} y={-22} width={50} height={44} rx={4} fill="#1d4ed8" stroke="#93c5fd" /><rect x={-28} y={-16} width={30} height={26} rx={2} fill="#2563eb" stroke="#bfdbfe" /><text x={-13} y={0} textAnchor="middle" className="iot-tiny">SRD-05V</text>
          <circle cx={10} cy={14} r={3} fill={on ? '#ef4444' : '#450a0a'} />
          <g transform="translate(46,0)">
            {/bulb|light|lamp/i.test(load) ? <><circle cy={-6} r={14} fill={on ? '#fde047' : '#475569'} className={on ? 'iot-glow' : ''} /><rect x={-6} y={8} width={12} height={10} rx={2} fill="#94a3b8" /></>
              : /pump|water|valve/i.test(load) ? <><rect x={-14} y={-14} width={28} height={24} rx={6} fill={on ? '#0284c7' : '#334155'} /><path d="M0 14 q-5 7 0 10 q5 -3 0 -10" fill={on ? '#38bdf8' : '#475569'} /></>
                : /fan/i.test(load) ? <g className={on ? 'iot-spin' : ''}><circle r={4} fill="#e2e8f0" />{[0, 120, 240].map(a => <ellipse key={a} cx={0} cy={-9} rx={5} ry={9} fill={on ? '#38bdf8' : '#64748b'} transform={`rotate(${a})`} />)}</g>
                  : <><rect x={-12} y={-14} width={24} height={28} rx={4} fill={on ? '#f97316' : '#475569'} /><path d="M-5 -6 h10 M-5 0 h10 M-5 6 h10" stroke="#0f172a" /></>}
          </g>
        </g>
      )
    }
    case 'led': return <g><path d="M-10 6 V-6 A10 10 0 0 1 10 -6 V6 Z" fill={on ? d.color || '#ef4444' : '#334155'} stroke="#cbd5e1" className={on ? 'iot-glow' : ''} /><path d="M-4 6 V22 M4 6 V18" stroke="#cbd5e1" strokeWidth={2} /></g>
    case 'buzzer': return <g><circle r={18} fill="#111827" stroke="#64748b" /><circle r={4} fill="#334155" />{on && [24, 30].map(rr => <path key={rr} d={`M${rr * 0.7} ${-rr * 0.7} A${rr} ${rr} 0 0 1 ${rr * 0.7} ${rr * 0.7}`} stroke="#facc15" fill="none" strokeWidth={2} />)}</g>
    case 'oled': {
      const lines = s ? (Object.keys(r) as Sig[]).filter(k => k !== 'power').slice(0, 3).map(k => `${SIG_INFO[k].name.slice(0, 5)} ${Number.isFinite(r[k]!) ? (+r[k]!).toFixed(k === 'temp' ? 1 : 0) : '--'}${SIG_INFO[k].unit === '°C' ? 'C' : SIG_INFO[k].unit}`) : []
      return <g><rect x={-38} y={-26} width={76} height={52} rx={4} fill="#1e293b" stroke="#64748b" /><rect x={-32} y={-20} width={64} height={38} fill="#020617" />{lines.map((l, i) => <text key={i} x={-28} y={-8 + i * 11} className="iot-oled">{l}</text>)}</g>
    }
  }
}

function BoardView({ p, s, on, sel, onSel, wifi, anims = [] }: { p: IotParams; s: IotSim | null; on: Record<string, boolean>; sel: string | null; onSel: (id: string | null) => void; wifi: string; anims?: Anim[] }) {
  const left = p.devs.filter(d => DEVS[d.k].cat === 'sens'), right = p.devs.filter(d => DEVS[d.k].cat !== 'sens')
  const slots = (n: number) => Array.from({ length: n }, (_, i) => 70 + ((i + 0.5) * 290) / Math.max(n, 1))
  const pos: Record<string, [number, number, 'l' | 'r']> = {}
  slots(left.length).forEach((y, i) => { pos[left[i].id] = [150, y, 'l'] })
  slots(right.length).forEach((y, i) => { pos[right[i].id] = [760, y, 'r'] })
  const esp = p.board === 'esp32'
  const wires: { d: string; c: string; dash?: boolean; dev: string }[] = []
  let li = 0, ri = 0, k = 0
  for (const d of p.devs) {
    const [cx, cy, side] = pos[d.id]
    DEVS[d.k].pins.forEach((pd, j) => {
      const hp = headerXY(p.board, d.pins[pd.key], esp ? undefined : undefined)
      const sx = side === 'l' ? cx + 44 : cx - 44, sy = cy - 6 + j * 12
      const c = WIRE[k++ % WIRE.length]
      if (!hp) return
      const bad = !!pinProblem(p.board, pd.type, d.pins[pd.key], esp)
      if (esp) {
        const lane = side === 'l' ? 250 + (li++ % 8) * 12 : 630 - (ri++ % 8) * 12
        const toL = hp[0] < BX + BWD / 2
        const ex = toL ? hp[0] - 14 : hp[0] + 14
        // pins on the far header route over the top of the board
        if ((side === 'l') !== toL) { const yTop = BY - 14 - (k % 5) * 6; wires.push({ d: `M${sx} ${sy} H${lane} V${yTop} H${ex} V${hp[1]} H${hp[0]}`, c, dash: bad, dev: d.id }) }
        else wires.push({ d: `M${sx} ${sy} H${lane} V${hp[1]} H${hp[0]}`, c, dash: bad, dev: d.id })
      } else {
        const lane = side === 'l' ? 250 + (li++ % 8) * 12 : 640 - (ri++ % 8) * 12
        wires.push({ d: `M${sx} ${sy} H${lane} V${hp[1] + (hp[1] < BY + 150 ? -18 - (k % 4) * 5 : 18 + (k % 4) * 5)} H${hp[0]} V${hp[1]}`, c, dash: bad, dev: d.id })
      }
    })
  }
  return (
    <svg viewBox="0 -24 900 424" className="iot-board" onClick={() => onSel(null)} role="img" aria-label={`${esp ? 'ESP32' : 'Arduino Uno'} with ${p.devs.map(d => d.label).join(', ') || 'no devices'}`}>
      <defs><pattern id="iot-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(148,163,184,.12)" /></pattern></defs>
      <rect y={-24} width={900} height={424} fill="url(#iot-grid)" />
      {wires.map((w, i) => <path key={i} d={w.d} className="iot-wire" stroke={w.c} strokeDasharray={w.dash ? '6 5' : undefined} />)}
      {esp ? (
        <g>
          <rect x={BX} y={BY} width={BWD} height={BHT} rx={8} fill="#0f172a" stroke="#334155" strokeWidth={2} />
          <rect x={BX + 24} y={BY + 12} width={BWD - 48} height={92} rx={4} fill="#1e293b" stroke="#64748b" />
          <rect x={BX + 34} y={BY + 20} width={BWD - 68} height={60} rx={3} fill="#cbd5e1" stroke={anims.some(a => a.f < 0.6) ? '#ff7a1a' : 'none'} strokeWidth={3} className={anims.some(a => a.f < 0.6) ? 'iot-cpu' : ''} />
          <text x={BX + BWD / 2} y={BY + 56} textAnchor="middle" className="iot-chip">ESP32</text>
          <path d={`M${BX + 36} ${BY + 88} h10 v8 h10 v-8 h10 v8 h10 v-8 h10 v8 h10 v-8`} stroke="#facc15" fill="none" strokeWidth={1.5} />
          <rect x={BX + BWD / 2 - 12} y={BY + BHT - 14} width={24} height={14} rx={2} fill="#94a3b8" />
          <rect x={BX + 30} y={BY + 140} width={16} height={10} rx={2} fill="#475569" /><rect x={BX + BWD - 46} y={BY + 140} width={16} height={10} rx={2} fill="#475569" />
          <circle cx={BX + BWD / 2} cy={BY + 170} r={4} fill={s ? '#ef4444' : '#450a0a'} />
          {ESP_L.map((n, i) => <g key={`l${i}`}><rect x={BX + 4} y={BY + 18 + i * PSTEP} width={8} height={8} rx={1} fill={typeof n === 'number' && p.devs.some(d => Object.values(d.pins).includes(n)) ? '#facc15' : '#475569'} /><text x={BX + 16} y={BY + 25 + i * PSTEP} className="iot-pin">{typeof n === 'number' ? `D${n}` : n}</text></g>)}
          {ESP_R.map((n, i) => <g key={`r${i}`}><rect x={BX + BWD - 12} y={BY + 18 + i * PSTEP} width={8} height={8} rx={1} fill={typeof n === 'number' && p.devs.some(d => Object.values(d.pins).includes(n)) ? '#facc15' : '#475569'} /><text x={BX + BWD - 16} y={BY + 25 + i * PSTEP} textAnchor="end" className="iot-pin">{typeof n === 'number' ? (n === 1 ? 'TX0' : n === 3 ? 'RX0' : n === 17 ? 'TX2' : n === 16 ? 'RX2' : `D${n}`) : n}</text></g>)}
          <g transform={`translate(${BX + BWD / 2},${BY - 22})`} className={`iot-wifi is-${wifi}`}>
            {[18, 12, 6].map((rr, i) => <path key={i} d={`M${-rr} ${-rr * 0.2} A${rr * 1.3} ${rr * 1.3} 0 0 1 ${rr} ${-rr * 0.2}`} fill="none" strokeWidth={3} strokeLinecap="round" transform={`translate(0,${i * 4})`} />)}
            <circle cx={0} cy={8} r={2.5} />
          </g>
        </g>
      ) : (
        <g>
          <rect x={BX - 40} y={BY + 80} width={220} height={170} rx={10} fill="#0f766e" stroke="#115e59" strokeWidth={2} />
          <text x={BX + 70} y={BY + 175} textAnchor="middle" className="iot-chip iot-chip-w">UNO</text>
          {UNO_T.map((n, i) => <g key={n}><rect x={BX - 40 + 6 + i * 17} y={BY + 88} width={8} height={8} fill={p.devs.some(d => Object.values(d.pins).includes(n)) ? '#facc15' : '#1f2937'} /><text x={BX - 40 + 10 + i * 17} y={BY + 108} textAnchor="middle" className="iot-pin">{n}</text></g>)}
          {UNO_B.map((n, i) => <g key={i}><rect x={BX - 40 + 36 + i * 17} y={BY + 234} width={8} height={8} fill={typeof n === 'number' && p.devs.some(d => Object.values(d.pins).includes(n)) ? '#facc15' : '#1f2937'} /><text x={BX - 40 + 40 + i * 17} y={BY + 228} textAnchor="middle" className="iot-pin">{typeof n === 'number' ? `A${n - 14}` : n}</text></g>)}
          <g transform={`translate(${BX + 70},${BY + 40})`} className="iot-wifi is-none"><WifiOff size={26} x={-13} y={-13} /></g>
        </g>
      )}
      {p.devs.map(d => {
        const [cx, cy, side] = pos[d.id], def = DEVS[d.k]
        return (
          <g key={d.id} transform={`translate(${cx},${cy})`} className={`iot-dev ${sel === d.id ? 'is-sel' : ''}`} onClick={e => { e.stopPropagation(); onSel(d.id) }}>
            <rect x={-62} y={-38} width={124} height={76} rx={10} className="iot-dev-hit" />
            <g transform={side === 'l' ? 'translate(-8,6)' : 'translate(-14,6)'}><DevGlyph d={d} s={s} on={!!on[d.id]} /></g>
            <g transform="translate(0,-46)"><rect x={-56} y={-12} width={112} height={22} rx={7} className="iot-tag" /><text y={3} textAnchor="middle" className="iot-tag-t">{d.label}{d.k === 'relay' ? ` (${d.load})` : ''}</text></g>
            {def.pins.map((pd, j) => <circle key={pd.key} cx={side === 'l' ? 44 : -44} cy={-6 + j * 12} r={3} className="iot-term" />)}
          </g>
        )
      })}
      {esp && s && (() => {
        const host = p.net.proto === 'mqtt' ? (p.net.broker || 'broker') : 'ThingSpeak'
        const up = wifi === 'up', busy = anims.some(a => (a.ev.kind === 'pub' || a.ev.kind === 'cmd') && a.f < 1)
        return (
          <g transform={`translate(${CLX},${CLY})`} className={`iot-cloud ${up ? 'is-up' : ''} ${busy ? 'is-busy' : ''}`} style={{ pointerEvents: 'none' }}>
            <rect x={-62} y={-17} width={124} height={34} rx={10} />
            <Cloud size={20} x={-56} y={-10} />
            <text x={-32} y={-2} className="iot-cloud-t">{p.net.proto === 'mqtt' ? 'MQTT Broker' : 'Cloud (HTTP)'}</text>
            <text x={-32} y={10} className="iot-cloud-s">{host.length > 17 ? `${host.slice(0, 16)}…` : host}</text>
          </g>
        )
      })()}
      {esp && s && <path d={`M${WFX} ${WFY} Q${(WFX + CLX - 62) / 2} ${WFY - 26} ${CLX - 62} ${CLY}`} className={`iot-air ${wifi === 'up' ? 'is-up' : ''}`} />}
      {anims.map(a => {
        const c = KIND_COL[a.ev.kind]
        if ((a.ev.kind === 'read' || a.ev.kind === 'act') && a.ev.dev) {
          const w = wires.find(x => x.dev === a.ev.dev)
          if (!w) return null
          const [x, y] = pathAt(w.d, a.ev.kind === 'read' ? a.f : 1 - a.f)
          return <Packet key={a.ev.n} x={x} y={y} c={c} tag={a.ev.tag} ok={a.ev.ok} />
        }
        if ((a.ev.kind === 'pub' || a.ev.kind === 'cmd' || a.ev.kind === 'mqtt') && esp) {
          const f = a.ev.kind === 'cmd' ? 1 - a.f : a.f, x1 = CLX - 62, mx = (WFX + x1) / 2, my = WFY - 26
          const x = (1 - f) * (1 - f) * WFX + 2 * f * (1 - f) * mx + f * f * x1, y = (1 - f) * (1 - f) * WFY + 2 * f * (1 - f) * my + f * f * CLY
          return <Packet key={a.ev.n} x={x} y={y} c={c} tag={a.ev.tag || (a.ev.kind === 'mqtt' ? 'CONNECT' : undefined)} ok={a.ev.ok} />
        }
        if (a.ev.kind === 'boot' || a.ev.kind === 'wifi') return <circle key={a.ev.n} cx={BX + BWD / 2} cy={BY + BHT / 2} r={30 + a.f * 120} fill="none" stroke={a.ev.ok ? c : '#ef4444'} strokeWidth={2.5} opacity={1 - a.f} style={{ pointerEvents: 'none' }} />
        return null
      })}
    </svg>
  )
}

/* ─────────────────────────── the lab ─────────────────────────── */

const IotLab = forwardRef<IotHandle, Props>(({ initial, onChange, title, icon, actions, experimentId, onPick }, ref) => {
  const exp: IotExperiment = IOT_EXPERIMENTS.find(e => e.id === (experimentId || initial.exp)) || IOT_EXPERIMENTS[0]
  const [p, setP] = useState<IotParams>(() => clone(initial))
  const [hist, setHist] = useState<{ undo: IotParams[]; redo: IotParams[] }>({ undo: [], redo: [] })
  const [tab, setTab] = useState<Tab>('simulation')
  const [full, setFull] = useState(false)
  const [running, setRunning] = useState(false)
  const [, setFrame] = useState(0)
  const [rate, setRate] = useState(exp.id === 'iot-irrigation' || exp.id === 'iot-asset' ? 30 : 5)
  const [sel, setSel] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Record<string, boolean>>({ disp: true, svc: true })
  const [libOpen, setLibOpen] = useState(true)
  const [menu, setMenu] = useState(false)
  const [copied, setCopied] = useState('')
  const [cmd, setCmd] = useState('')
  const [netDirty, setNetDirty] = useState(false)
  const simRef = useRef<IotSim | null>(null)
  const timer = useRef(0)
  const menuRef = useRef<HTMLDivElement>(null)
  const serialRef = useRef<HTMLPreElement>(null)
  const rateRef = useRef(rate)
  rateRef.current = rate
  const s = simRef.current
  const esp = p.board === 'esp32'

  const emit = (next: IotParams) => onChange?.(next)
  /** change the setup; structural changes (devices, pins, board) power the node down */
  const change = (next: IotParams, structural = false) => {
    setHist(h => ({ undo: [...h.undo.slice(-59), p], redo: [] }))
    setP(next); emit(next)
    if (structural) stop(true)
    else if (simRef.current) simRef.current.p = next
  }
  const undo = () => { if (!hist.undo.length) return; const prev = hist.undo[hist.undo.length - 1]; setHist({ undo: hist.undo.slice(0, -1), redo: [...hist.redo, p] }); setP(prev); emit(prev); stop(true) }
  const redo = () => { if (!hist.redo.length) return; const nx = hist.redo[hist.redo.length - 1]; setHist({ undo: [...hist.undo, p], redo: hist.redo.slice(0, -1) }); setP(nx); emit(nx); stop(true) }

  /* execution view: new simulator events become packets that travel for ANIM_MS (staggered so read → act → publish play in order) */
  const animQ = useRef<{ ev: ExecEv; born: number }[]>([])
  const seenEv = useRef(0)
  const [kick, setKick] = useState(0)
  const [, setAnimT] = useState(0)
  const collect = () => {
    const x = simRef.current; if (!x) return
    const now = performance.now(), fresh = x.ev.filter(e => e.n > seenEv.current)
    if (fresh.length) {
      seenEv.current = fresh[fresh.length - 1].n
      const lastBorn = animQ.current.length ? animQ.current[animQ.current.length - 1].born : 0
      let at = Math.max(now, lastBorn + 380)
      // keep the backlog short when the simulation runs fast
      for (const e of fresh.slice(-6)) { animQ.current.push({ ev: e, born: at }); at += 380 }
      if (animQ.current.length > 14) animQ.current = animQ.current.slice(-14)
    }
    animQ.current = animQ.current.filter(a => now - a.born < ANIM_MS)
  }
  useEffect(() => {
    let id = 0
    const loop = () => { collect(); setAnimT(t => t + 1); if (timer.current || animQ.current.length) id = requestAnimationFrame(loop) }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [running, kick])
  const nowMs = performance.now()
  const anims: Anim[] = animQ.current.filter(a => a.born <= nowMs).map(a => ({ ev: a.ev, f: Math.min(1, (nowMs - a.born) / ANIM_MS) }))
  const curEv: ExecEv | null = anims.length ? anims[anims.length - 1].ev : (simRef.current?.ev[simRef.current.ev.length - 1] ?? null)
  /** run until the firmware does the next thing, then pause */
  const stepNext = () => {
    if (timer.current) stop()
    if (!simRef.current) { simRef.current = new IotSim(p); setNetDirty(false); seenEv.current = 0; animQ.current = [] }
    const x = simRef.current, n0 = x.evN
    for (let k = 0; k < 1200 && x.evN === n0; k++) x.advance(0.1)
    setFrame(f => f + 1); setKick(k => k + 1)
  }

  const tick = () => { const x = simRef.current; if (!x) return; x.advance(0.1 * rateRef.current); setFrame(f => f + 1) }
  const start = (fresh = false) => {
    window.clearInterval(timer.current)
    if (fresh || !simRef.current) { simRef.current = new IotSim(p); setNetDirty(false); seenEv.current = 0; animQ.current = [] }
    timer.current = window.setInterval(tick, 100)
    setRunning(true)
  }
  function stop(clear = false) { window.clearInterval(timer.current); timer.current = 0; setRunning(false); if (clear) { simRef.current = null; seenEv.current = 0; animQ.current = [] } setFrame(f => f + 1) }
  useEffect(() => () => window.clearInterval(timer.current), [])
  useEffect(() => { if (serialRef.current) serialRef.current.scrollTop = serialRef.current.scrollHeight }, [simRef.current?.log.length, simRef.current?.t])
  useEffect(() => {
    if (!menu) return
    const off = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    window.addEventListener('mousedown', off)
    return () => window.removeEventListener('mousedown', off)
  }, [menu])

  const code = useMemo(() => generateCode(p), [p])
  const codeLines = useMemo(() => code.split('\n'), [code])
  const execAt = s ? execLine(codeLines, curEv) : -1
  useEffect(() => {
    if (execAt < 0) return
    document.querySelectorAll<HTMLElement>('.iot-code').forEach(pre => {
      const row = pre.querySelector<HTMLElement>('.is-exec'); if (!row) return
      const top = row.offsetTop - pre.offsetTop
      if (top < pre.scrollTop + 20 || top > pre.scrollTop + pre.clientHeight - 40) pre.scrollTo({ top: top - pre.clientHeight / 2, behavior: 'smooth' })
    })
  }, [execAt])
  const G = goals(p, s)
  const allDone = G.length > 0 && G.every(g => g.done)
  const on = s?.on || {}
  const sigs = devSigs(p.devs)
  const wifiState = !esp ? 'none' : !s ? 'off' : s.wifi === 'up' ? (p.net.proto === 'mqtt' ? (s.mqtt === 'up' ? 'up' : 'half') : 'up') : s.wifi === 'fail' ? 'fail' : 'conn'
  const status = !s ? 'Not running' : !esp ? `Local only · ${clock(s.t)}` : s.wifi === 'fail' ? 'Wi-Fi failed' : p.net.proto === 'mqtt' && s.mqtt === 'fail' ? 'MQTT failed' : wifiState === 'up' ? `Online · ${clock(s.t)}` : 'Connecting…'

  /* ── editing ── */
  const addDev = (k: DevKind) => { const d = newDev(k, p.devs, p.board); change({ ...p, devs: [...p.devs, d] }, true); setSel(d.id) }
  const patchDev = (id: string, f: (d: IotDev) => IotDev, structural = false) => change({ ...p, devs: p.devs.map(d => (d.id === id ? f(d) : d)) }, structural)
  const removeDev = (id: string) => { change({ ...p, devs: p.devs.filter(d => d.id !== id) }, true); setSel(null) }
  const setNet = (k: keyof IotParams['net'], v: string | number) => { change({ ...p, net: { ...p.net, [k]: v } }); if (s) setNetDirty(true) }
  const setEnv = (k: keyof IotParams['env'], v: number | string) => change({ ...p, env: { ...p.env, [k]: v } })
  const setBoard = (b: Board) => {
    if (b === p.board) return
    const devs = p.devs.reduce<IotDev[]>((acc, d) => [...acc, { ...newDev(d.k, acc, b), id: d.id, label: d.label, load: d.load, color: d.color, ctl: d.ctl, rule: d.rule }], [])
    change({ ...p, board: b, devs }, true)
  }
  const libClick = (it: LibItem) => {
    if (it.dev) addDev(it.dev)
    else if (it.board) setBoard(it.board)
    else if (it.act === 'mqtt' || it.act === 'http') { setNet('proto', it.act) }
    else if (it.act === 'cloud') setTab('cloud')
  }
  const reference = () => { const r = exp.params(); change({ ...r, obs: p.obs }, true); setSel(null) }
  const clearBoard = () => { change({ ...p, devs: [] }, true); setSel(null) }
  const send = (payload: string) => { if (!simRef.current) return; simRef.current.command(payload); setFrame(f => f + 1) }
  const setObs = (k: string, v: string) => { const next = { ...p, obs: { ...(p.obs || {}), [k]: v } }; setP(next); emit(next) }

  /* ── observation rows ── */
  const rows = useMemo(() => {
    if (!s) return []
    const R: { q: string; v: number; show: string; unit: string }[] = []
    const avg = (k: Sig) => { const v = s.hist.map(h => h[k]).filter((x): x is number => x !== undefined && Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN }
    for (const k of sigs.filter(x => x !== 'motion')) { const a = avg(k); if (Number.isFinite(a)) R.push({ q: `Average ${SIG_INFO[k].name.toLowerCase()}`, v: a, unit: SIG_INFO[k].unit, show: `${a.toFixed(SIG_INFO[k].dec)} ${SIG_INFO[k].unit}` }) }
    if (esp) R.push({ q: 'Messages published', v: s.pubs, unit: '', show: String(s.pubs) })
    for (const d of p.devs.filter(isActuator)) { R.push({ q: `${d.k === 'relay' ? d.load : d.label} switched ON (times)`, v: s.switches[d.id] || 0, unit: '', show: String(s.switches[d.id] || 0) }); R.push({ q: `${d.k === 'relay' ? d.load : d.label} total ON time`, v: s.totalOn(d.id), unit: 's', show: `${Math.round(s.totalOn(d.id))} s` }) }
    if (p.devs.some(d => d.k === 'acs712')) R.push({ q: 'Energy used', v: s.energyWh, unit: 'Wh', show: `${s.energyWh.toFixed(1)} Wh` })
    if (p.devs.some(d => d.k === 'gps')) R.push({ q: 'Maximum distance from base', v: s.maxDist, unit: 'm', show: `${s.maxDist} m` }, { q: 'Geofence alerts', v: s.fenceAlerts, unit: '', show: String(s.fenceAlerts) })
    return R
  }, [s, s?.t, p]) // eslint-disable-line react-hooks/exhaustive-deps
  const pctErr = (want: number, got: string) => { const v = parseFloat(got); return got.trim() && isFinite(v) && want ? Math.abs((v - want) / want) * 100 : null }

  const summary = () => {
    const L = [`IoT node: ${esp ? 'ESP32' : 'Arduino Uno'} with ${p.devs.map(d => `${d.label} (${Object.values(d.pins).map(x => pinName(p.board, x)).join('/')})`).join(', ') || 'no devices'}.`]
    if (esp) L.push(`Network: Wi-Fi "${p.net.ssid}", ${p.net.proto === 'mqtt' ? `MQTT ${p.net.broker}:${p.net.port}, publish ${p.net.pubTopic}, subscribe ${p.net.subTopic}` : 'HTTP (ThingSpeak)'}, every ${p.net.interval} s.`)
    if (s) {
      L.push(`Simulated ${Math.round(s.t)} s: Wi-Fi ${s.wifi}${p.net.proto === 'mqtt' ? `, MQTT ${s.mqtt}` : ''}, ${s.pubs} messages published, ${s.reads} readings.`)
      L.push(...rows.map(r => `  ${r.q}: ${r.show}${p.obs?.[r.q] ? ` (observed ${p.obs[r.q]})` : ''}`))
      if (s.warns.length) L.push('Wiring warnings:', ...s.warns.map(w => `  ${w}`))
    }
    L.push('Checklist:', ...G.map(g => `  [${g.done ? 'x' : ' '}] ${g.text}`))
    return L.join('\n')
  }
  useImperativeHandle(ref, () => ({ getParams: () => p, resultSummary: summary }))

  const report = [
    `EXPERIMENT: ${exp.title}`, `Date: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    '', 'AIM', exp.aim, '', 'APPARATUS', exp.apparatus.join(', ') + ' (ECE Virtual Lab simulator)', '', 'THEORY', exp.theory,
    '', 'CIRCUIT', ...p.devs.map(d => `  ${d.label} (${DEVS[d.k].name}): ${DEVS[d.k].pins.map(pd => `${pd.label} → ${pinName(p.board, d.pins[pd.key])}`).join(', ')}${isActuator(d) ? ` · ${d.ctl === 'cloud' ? 'cloud controlled' : d.rule ? `ON when ${SIG_INFO[d.rule.src].name} ${d.rule.op} ${d.rule.th}` : ''}` : ''}`),
    '', 'PROCEDURE', ...exp.procedure.map((x, i) => `  ${i + 1}. ${x}`),
    '', 'PROGRAM (ESP32 firmware)', code.trimEnd(),
    '', 'OBSERVATIONS', s ? summary() : '  (Run the simulation to record observations.)',
    '', 'EXPECTED', ...exp.observe.map(o => `  • ${o}`),
    '', 'RESULT', allDone ? 'The IoT node read its sensors, controlled its outputs and published its data to the cloud as required.' : 'The setup was simulated; see the checklist above for the parts that are still incomplete.',
  ].join('\n')
  const copy = async (what: string, text: string) => { try { await navigator.clipboard.writeText(text); setCopied(what); window.setTimeout(() => setCopied(''), 1600) } catch { /* blocked */ } }
  const download = (name: string, text: string) => { const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url) }
  const slug = exp.short.replace(/[^\w]+/g, '_').toLowerCase()

  /* ── charts ── */
  const chartOf = (keys: Sig[], title: string, win = 60): ChartSpec | null => {
    if (!s || s.hist.length < 2) return null
    const H = s.hist.slice(-win), dt = H.length > 1 ? (H[H.length - 1].t - H[0].t) / (H.length - 1) : 1
    const lines = keys.filter(k => H.some(h => h[k] !== undefined)).map(k => ({ y: H.map(h => (Number.isFinite(h[k]!) ? h[k]! : 0)), x0: H[0].t, dx: dt || 1, color: SIG_COLOR[k], label: `${SIG_INFO[k].name}${SIG_INFO[k].unit ? ` (${SIG_INFO[k].unit})` : ''}` }))
    if (!lines.length) return null
    return { title, lines, xlabel: 'Time', ylabel: keys.length === 1 ? SIG_INFO[keys[0]].unit || 'value' : 'Value', xfmt: v => (H[H.length - 1].t - H[0].t < 240 ? clock(v) : clock(v).slice(0, 5)) }
  }
  const mainChart = sigs.includes('temp') ? chartOf(['temp', 'hum'], 'Temperature & Humidity (Live)') : sigs.length ? chartOf([sigs.find(x => x !== 'motion') || sigs[0]], `${SIG_INFO[sigs.find(x => x !== 'motion') || sigs[0]].name} (Live)`) : null

  const tileList: { key: string; label: string; value: string; icon: typeof Cpu; color: string; ok?: boolean }[] = [
    ...sigs.filter(k => k !== 'power' || !sigs.includes('current')).concat(sigs.includes('current') ? ['power'] as Sig[] : []).filter((k, i, a) => a.indexOf(k) === i).map(k => {
      const v = s?.read[k]
      return { key: k, label: SIG_INFO[k].name.replace(' from base', ''), icon: SIG_ICON[k], color: SIG_COLOR[k], value: v === undefined ? '—' : !Number.isFinite(v) ? 'Error' : k === 'motion' ? (v ? 'Detected' : 'None') : `${v.toFixed(SIG_INFO[k].dec)}${SIG_INFO[k].unit ? ` ${SIG_INFO[k].unit}` : ''}`, ok: k === 'motion' ? !!v : undefined }
    }),
    ...p.devs.filter(isActuator).map(d => ({ key: d.id, label: d.k === 'relay' ? d.load || 'Load' : d.label, icon: d.k === 'relay' ? Lightbulb : d.k === 'buzzer' ? Volume2 : Lightbulb, color: '#facc15', value: on[d.id] ? 'ON' : 'OFF', ok: !!on[d.id] })),
  ]
  const Tile = ({ t }: { t: (typeof tileList)[number] }) => { const Ic = t.icon; return <div className={`iot-tile ${t.ok ? 'is-on' : ''}`} style={{ ['--c' as string]: t.color }}><Ic size={24} /><span><small>{t.label}</small><b>{t.value}</b></span></div> }

  /* ── panels ── */
  const ql = q.trim().toLowerCase()
  const library = (
    <aside className="cw-lib dl-lib">
      <div className="cw-panel-h dl-panel-h"><span>Components Library</span><button onClick={() => setLibOpen(false)} title="Hide the library"><X size={15} /></button></div>
      <label className="cw-search"><Search size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search components…" /></label>
      <div className="cw-lib-list">
        {LIB.map(c => {
          const items = c.items.filter(it => !ql || it.name.toLowerCase().includes(ql) || it.desc.toLowerCase().includes(ql))
          if (!items.length) return null
          const open = ql ? true : !closed[c.id]
          return (
            <div key={c.id} className="cw-cat">
              <button className="cw-cat-h" onClick={() => setClosed(x => ({ ...x, [c.id]: open }))} aria-expanded={open}><span>{c.name}</span>{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
              {open && (
                <div className={`dl-tiles ${c.id === 'mcu' ? 'iot-tiles-2' : ''}`}>
                  {items.map(it => {
                    const Ic = it.icon
                    const used = it.board ? p.board === it.board : it.dev ? p.devs.some(d => d.k === it.dev) : it.act === 'mqtt' || it.act === 'http' ? esp && p.net.proto === it.act : it.act === 'wifi' ? esp : false
                    return <button key={it.id} className={`dl-tile ${used ? 'is-used' : ''}`} style={{ ['--c' as string]: c.color }} onClick={() => libClick(it)} title={it.desc}><Ic size={20} className="eb-ti" /><span>{it.name}</span></button>
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </aside>
  )

  const selDev = p.devs.find(d => d.id === sel)
  const used = new Map<number, string>()
  p.devs.forEach(d => Object.values(d.pins).forEach(v => used.set(v, d.label)))
  const inspector = selDev && (
    <div className="iot-insp" onClick={e => e.stopPropagation()}>
      <div className="iot-insp-h"><b>{selDev.label}</b><small>{DEVS[selDev.k].name}</small><button onClick={() => setSel(null)} aria-label="Close"><X size={14} /></button></div>
      <label className="cl-field"><span>Label</span><input className="eb-text" value={selDev.label} maxLength={16} onChange={e => patchDev(selDev.id, d => ({ ...d, label: e.target.value }))} /></label>
      {DEVS[selDev.k].pins.map(pd => {
        const cur = selDev.pins[pd.key], prob = pinProblem(p.board, pd.type, cur, esp)
        return (
          <label key={pd.key} className="cl-field"><span>{pd.label} pin</span>
            <select value={cur} onChange={e => patchDev(selDev.id, d => ({ ...d, pins: { ...d.pins, [pd.key]: +e.target.value } }), true)}>
              {boardPins(p.board).map(x => <option key={x} value={x}>{pinName(p.board, x)}{pinNote(p.board, x) ? ` · ${pinNote(p.board, x)}` : ''}{used.has(x) && used.get(x) !== selDev.label ? ` (${used.get(x)})` : ''}</option>)}
            </select>
            {prob && <small className="iot-bad">{prob}</small>}
          </label>
        )
      })}
      {selDev.k === 'relay' && <label className="cl-field"><span>Load</span><select value={selDev.load} onChange={e => patchDev(selDev.id, d => ({ ...d, load: e.target.value }))}>{LOADS.map(l => <option key={l}>{l}</option>)}</select></label>}
      {isActuator(selDev) && (
        <>
          <label className="cl-field"><span>Control</span><select value={selDev.ctl || 'auto'} onChange={e => patchDev(selDev.id, d => ({ ...d, ctl: e.target.value as 'auto' | 'cloud', rule: d.rule || { src: sigs[0] || 'temp', op: '>', th: 30 } }))}>
            <option value="auto">Automatic rule</option><option value="cloud">Cloud command ({cmdWord(selDev)}_ON / _OFF)</option></select></label>
          {(selDev.ctl !== 'cloud' || selDev.rule) && (
            <div className="iot-rule">
              <span>{selDev.ctl === 'cloud' ? 'Safety cut-off: OFF when' : 'Turn ON when'}</span>
              <select value={selDev.rule?.src || ''} onChange={e => patchDev(selDev.id, d => ({ ...d, rule: { ...(d.rule || { op: '>', th: 30 }), src: e.target.value as Sig } as IotDev['rule'] }))}>
                {!sigs.length && <option value="">(add a sensor)</option>}
                {sigs.map(k => <option key={k} value={k}>{SIG_INFO[k].name}</option>)}
              </select>
              {selDev.rule && selDev.rule.src !== 'motion' && <>
                <select value={selDev.rule.op} onChange={e => patchDev(selDev.id, d => ({ ...d, rule: { ...d.rule!, op: e.target.value as '>' | '<' } }))}><option value=">">&gt;</option><option value="<">&lt;</option></select>
                <input type="number" value={selDev.rule.th} onChange={e => patchDev(selDev.id, d => ({ ...d, rule: { ...d.rule!, th: +e.target.value } }))} /><em>{SIG_INFO[selDev.rule.src].unit}</em>
              </>}
              {selDev.rule && selDev.ctl !== 'cloud' && selDev.rule.src !== 'motion' && <label><span>OFF at (hysteresis)</span><input type="number" value={selDev.rule.off ?? ''} placeholder="same" onChange={e => patchDev(selDev.id, d => ({ ...d, rule: { ...d.rule!, off: e.target.value === '' ? undefined : +e.target.value } }))} /></label>}
              {selDev.rule && selDev.ctl !== 'cloud' && <label><span>Keep ON for</span><input type="number" min={0} value={selDev.rule.hold ?? 0} onChange={e => patchDev(selDev.id, d => ({ ...d, rule: { ...d.rule!, hold: Math.max(0, +e.target.value) } }))} /><em>s</em></label>}
              {selDev.ctl === 'cloud' && selDev.rule && <button className="cl-btn cl-btn-sm" onClick={() => patchDev(selDev.id, d => ({ ...d, rule: undefined }))}>No cut-off</button>}
            </div>
          )}
        </>
      )}
      <p className="cw-desc">{DEVS[selDev.k].desc}</p>
      <button className="cl-btn cl-btn-sm cw-del" onClick={() => removeDev(selDev.id)}><Trash2 size={13} /> Remove from board</button>
    </div>
  )

  const envBar = (
    <div className="iot-env">
      {sigs.includes('temp') && <label><span>Room temp <b>{p.env.temp} °C</b></span><input type="range" min={10} max={45} step={0.5} value={p.env.temp} onChange={e => setEnv('temp', +e.target.value)} /></label>}
      {sigs.includes('hum') && <label><span>Humidity <b>{p.env.hum} %</b></span><input type="range" min={20} max={95} value={p.env.hum} onChange={e => setEnv('hum', +e.target.value)} /></label>}
      {sigs.includes('light') && <label><span>Light <b>{p.env.light} %</b></span><input type="range" min={0} max={100} value={p.env.light} onChange={e => setEnv('light', +e.target.value)} /></label>}
      {sigs.includes('soil') && <label><span>Drying <b>{p.env.dry} %/min</b></span><input type="range" min={0.5} max={10} step={0.5} value={p.env.dry} onChange={e => setEnv('dry', +e.target.value)} /></label>}
      {sigs.includes('current') && <label><span>Appliance <b>{p.env.loadW} W</b></span><input type="range" min={50} max={3000} step={50} value={p.env.loadW} onChange={e => setEnv('loadW', +e.target.value)} /></label>}
      {sigs.includes('dist') && <label><span>Geofence <b>{p.env.fence} m</b></span><input type="range" min={100} max={1000} step={50} value={p.env.fence} onChange={e => setEnv('fence', +e.target.value)} /></label>}
      {sigs.includes('motion') && <div className="iot-env-b"><span>People</span><select value={p.env.motion} onChange={e => setEnv('motion', e.target.value)}><option value="auto">Walk in at random</option><option value="manual">Only when triggered</option></select><button className="cl-btn cl-btn-sm" disabled={!s} onClick={() => { simRef.current?.triggerMotion(); setFrame(f => f + 1) }}><Footprints size={13} /> Trigger motion</button></div>}
      <div className="iot-env-b"><span>Speed</span><select value={rate} onChange={e => setRate(+e.target.value)}>{RATES.map(r => <option key={r} value={r}>{r}×</option>)}</select></div>
    </div>
  )

  const STAGES: [string, string, ExecKind[]][] = [['Connect', 'Boot · Wi-Fi · MQTT', ['boot', 'wifi', 'mqtt']], ['Sense', 'read sensors', ['read']], ['Decide', 'if / rules', ['act']], ['Act', 'digitalWrite', ['act']], ['Publish', esp ? (p.net.proto === 'mqtt' ? 'client.publish' : 'HTTP') : 'Serial', ['pub']], ['Cloud', esp ? 'dashboard · commands' : 'not on Uno', ['pub', 'cmd']]]
  const live = (ks: ExecKind[]) => anims.some(a => ks.includes(a.ev.kind) && a.f < 1)
  // the steps just before the one being shown, newest first
  const recent = (s?.ev || []).filter(e => !curEv || e.n <= curEv.n).slice(-4).reverse()
  const execStrip = (
    <div className="iot-exec" aria-live="polite">
      <div className="iot-pipe">
        {STAGES.map(([n, sub, ks], i) => (
          <span key={n} className="iot-pipe-i">
            {i > 0 && <i className={`iot-pipe-arr ${live(ks) ? 'is-on' : ''}`}>→</i>}
            <b className={`iot-stg ${live(ks) ? 'is-on' : ''} ${curEv && ks.includes(curEv.kind) && !curEv.ok ? 'is-bad' : ''}`}>{n}<small>{sub}</small></b>
          </span>
        ))}
      </div>
      <div className={`iot-exec-now ${curEv && !curEv.ok ? 'is-bad' : ''}`}>
        {curEv ? <><em style={{ background: KIND_COL[curEv.kind] }} /><code>{clock(curEv.t)}</code><span>{curEv.text}</span></> : <span className="cm-muted">Press Run Simulation (or Step) to watch the firmware execute: each sensor read, rule decision, relay switch and publish is animated on the board and highlighted in the code.</span>}
      </div>
      {recent.length > 1 && <ul className="iot-exec-log">{recent.slice(1).map(e => <li key={e.n} className={e.ok ? '' : 'is-bad'}><em style={{ background: KIND_COL[e.kind] }} /><code>{clock(e.t)}</code>{e.text}</li>)}</ul>}
    </div>
  )

  const canvas = (
    <div className="cw-canvas iot-canvas">
      <div className="cw-canvas-h">
        <b><i className={`eb-dot ${running ? 'is-on' : ''}`} />Circuit Simulation – {exp.short} ({esp ? 'ESP32' : 'Arduino Uno'}{esp ? ' + IoT' : ''})</b>
        <div className="cw-toolbar" role="toolbar" aria-label="Circuit tools">
          <button className="cw-tool is-on" title="Select a device to edit it"><MousePointer2 size={15} /></button>
          <button className="cw-tool" onClick={() => selDev && removeDev(selDev.id)} disabled={!selDev} title="Remove the selected device"><Trash2 size={15} /></button>
          <i />
          <button className="cw-tool" onClick={undo} disabled={!hist.undo.length} title="Undo"><Undo2 size={15} /></button>
          <button className="cw-tool" onClick={redo} disabled={!hist.redo.length} title="Redo"><Redo2 size={15} /></button>
        </div>
        <div className="cw-canvas-acts">
          {!libOpen && <button className="cl-btn cl-btn-sm" onClick={() => setLibOpen(true)}><LayoutGrid size={13} /> Components</button>}
          <button className="cl-btn cl-btn-sm" onClick={reference} title="Wire the board as the experiment needs"><RotateCcw size={13} /> Reference wiring</button>
          <button className="cl-btn cl-btn-sm" onClick={clearBoard} title="Remove all devices and wire the board yourself"><Eraser size={13} /> Practice (clear)</button>
        </div>
      </div>
      <div className="iot-stage">
        <BoardView p={p} s={s} on={on} sel={sel} onSel={setSel} wifi={wifiState} anims={anims} />
        {inspector}
        {!p.devs.length && <div className="eb-empty">Add sensors and actuators from the Components Library, then click a device to set its pins and rules.</div>}
      </div>
      <div className="iot-runbar">
        <button className="cl-btn iot-run" onClick={() => (running ? undefined : start(!s))} disabled={running}><Play size={15} fill="currentColor" /> {s && !running ? 'Resume' : 'Run Simulation'}</button>
        <button className="cl-btn" onClick={() => stop()} disabled={!running}><Square size={14} fill="currentColor" /> Stop</button>
        <button className="cl-btn" onClick={() => start(true)}><RotateCcw size={14} /> Reset</button>
        <button className="cl-btn" onClick={stepNext} title="Run until the firmware does the next thing (read, decide, switch, publish), then pause"><StepForward size={14} /> Step</button>
        {netDirty && <span className="iot-hint"><Info size={13} /> Network settings changed: press Reset to reconnect</span>}
      </div>
      {execStrip}
      {envBar}
    </div>
  )

  const codePanel = (h: number | string, big = false) => (
    <div className={`iot-panel iot-codep ${big ? 'is-big' : ''}`}>
      <div className="iot-panel-h"><b>Code</b><span className="iot-lang">{esp ? 'ESP32' : 'Uno'} · Arduino (C/C++)</span>
        <button className="cw-tool" onClick={() => copy('code', code)} title="Copy">{copied === 'code' ? <CheckCircle2 size={14} /> : <Copy size={14} />}</button>
        <button className="cw-tool" onClick={() => download(`${slug}.ino`, code)} title="Download .ino"><Download size={14} /></button></div>
      <pre className="iot-code" style={{ height: h }}>{codeLines.map((l, i) => <div key={i} className={i === execAt ? `is-exec${curEv && !curEv.ok ? ' is-bad' : ''}` : ''}><i>{i === execAt ? '▶' : i + 1}</i><span>{highlight(l)}</span></div>)}</pre>
    </div>
  )
  const serialPanel = (h: number | string) => (
    <div className="iot-panel">
      <div className="iot-panel-h"><b>Serial Monitor</b><span className={`iot-conn is-${wifiState}`}><i />{!s ? 'Idle' : wifiState === 'up' ? `Connected (${esp ? 115200 : 9600} bps)` : wifiState === 'fail' ? 'Wi-Fi failed' : wifiState === 'none' ? `Running (9600 bps)` : 'Connecting…'}</span>
        <button className="cw-tool" onClick={() => { if (s) { s.log = []; setFrame(f => f + 1) } }} title="Clear"><Trash2 size={14} /></button>
        <button className="cw-tool" onClick={() => download(`${slug}-serial.txt`, s?.log.join('\n') || '')} disabled={!s} title="Save the log"><Download size={14} /></button></div>
      <pre className="iot-serial" ref={serialRef} style={{ height: h }}>{s ? s.log.join('\n') : 'Press Run Simulation: the Serial Monitor shows the node booting, connecting and publishing.'}</pre>
      {s?.warns.length ? <div className="iot-warns">{s.warns.map(w => <div key={w}><AlertTriangle size={13} /> {w}</div>)}</div> : null}
    </div>
  )
  const mqttPanel = (
    <div className="iot-panel iot-mqtt">
      <div className="iot-panel-h"><b><Settings2 size={14} /> {p.net.proto === 'mqtt' ? 'MQTT Settings' : 'Cloud (HTTP) Settings'}</b></div>
      {esp ? (
        <div className="iot-form">
          <label><span>Protocol</span><select value={p.net.proto} onChange={e => setNet('proto', e.target.value)}><option value="mqtt">MQTT</option><option value="http">HTTP (ThingSpeak)</option></select></label>
          {p.net.proto === 'mqtt' && <>
            <label><span>Broker URL</span><input value={p.net.broker} list="iot-brokers" onChange={e => setNet('broker', e.target.value)} /></label>
            <datalist id="iot-brokers">{BROKERS.map(b => <option key={b} value={b} />)}</datalist>
            <label className="iot-half"><span>Port</span><input type="number" value={p.net.port} onChange={e => setNet('port', +e.target.value)} /></label>
            <label><span>Topic (Publish)</span><input value={p.net.pubTopic} onChange={e => setNet('pubTopic', e.target.value)} /></label>
            <label><span>Topic (Subscribe)</span><input value={p.net.subTopic} onChange={e => setNet('subTopic', e.target.value)} /></label>
          </>}
          <label className="iot-half"><span>Publish every (s)</span><input type="number" min={1} max={600} value={p.net.interval} onChange={e => setNet('interval', Math.max(1, +e.target.value || 1))} /></label>
          <details className="iot-wifi-d"><summary>Wi-Fi: {p.net.ssid}</summary>
            <label><span>SSID</span><input value={p.net.ssid} onChange={e => setNet('ssid', e.target.value)} /></label>
            <label><span>Password</span><input type="password" value={p.net.pass} onChange={e => setNet('pass', e.target.value)} /></label>
            <small>Lab network: {LAB_SSID} / {LAB_PASS}. Do not type a real password here.</small>
          </details>
          <div className={`iot-conn is-${wifiState}`}><i />{!s ? 'Not running' : wifiState === 'up' ? 'Connected' : wifiState === 'half' ? 'Wi-Fi up · broker not connected' : wifiState === 'fail' ? 'Wi-Fi failed' : 'Connecting…'}</div>
        </div>
      ) : <p className="cm-muted">The Arduino Uno has no Wi-Fi, so nothing reaches the cloud. Pick the ESP32 in the Components Library for IoT.</p>}
    </div>
  )
  const resultPanel = (
    <div className="iot-panel iot-result">
      <div className="iot-panel-h"><b>Experiment Result</b></div>
      <div className={`iot-verdict ${allDone ? 'is-ok' : ''}`}>{allDone ? <><CheckCircle2 size={22} /> Simulation Successful!</> : s ? <><Activity size={18} /> In progress…</> : <><Circle size={18} /> Not run yet</>}</div>
      <ul className="iot-goals">{G.map(g => <li key={g.text} className={g.done ? 'is-done' : ''}>{g.done ? <CheckCircle2 size={15} /> : <Circle size={15} />}{g.text}</li>)}</ul>
    </div>
  )
  const dashPanel = (
    <div className="iot-panel iot-dash">
      <div className="iot-panel-h"><b><Activity size={14} /> Live IoT Dashboard ({esp ? p.net.proto.toUpperCase() : 'local'})</b><button className="cl-btn cl-btn-sm" onClick={() => setTab('cloud')}><LayoutDashboard size={13} /> Open</button></div>
      <div className="iot-tiles">{tileList.slice(0, 4).map(t => <Tile key={t.key} t={t} />)}{!tileList.length && <p className="cm-muted">Add sensors to see their readings here.</p>}</div>
      {mainChart ? <XYChart c={mainChart} height={150} /> : <div className="cw-none">The live chart fills in once the node is running.</div>}
    </div>
  )

  const msgLog = (
    <div className="iot-panel">
      <div className="iot-panel-h"><b><Radio size={14} /> Message log</b><span className="cm-muted">{s ? `${s.msgs.length} messages` : ''}</span></div>
      <div className="iot-msgs">
        {s && s.msgs.length ? [...s.msgs].reverse().slice(0, 60).map((m, i) => <div key={i} className={`is-${m.dir}`}><time>{clock(m.t)}</time><b>{m.dir === 'out' ? '↑ PUB' : '↓ SUB'}</b><span>{m.topic}</span><code>{m.payload}</code></div>) : <p className="cm-muted">No messages yet.</p>}
      </div>
    </div>
  )
  const mapPanel = s && p.devs.some(d => d.k === 'gps') && (
    <div className="iot-panel">
      <div className="iot-panel-h"><b><MapPin size={14} /> Asset location</b><span className="cm-muted">base ● · geofence {p.env.fence} m</span></div>
      {(() => {
        const W = 360, Hh = 260, sc = 0.16, cx = W / 2, cy = Hh / 2, cosL = Math.cos(12.9716 * Math.PI / 180)
        const xy = ([la, lo]: [number, number]) => [cx + (lo - 77.5946) * 111000 * cosL * sc, cy - (la - 12.9716) * 111000 * sc]
        const pts = s.path.map(xy)
        const last = pts[pts.length - 1]
        return <svg viewBox={`0 0 ${W} ${Hh}`} className="iot-map"><rect width={W} height={Hh} rx={8} fill="#0b1426" />{Array.from({ length: 8 }, (_, i) => <line key={i} x1={i * 50} x2={i * 50} y1={0} y2={Hh} stroke="#16233f" />)}{Array.from({ length: 6 }, (_, i) => <line key={i} y1={i * 50} y2={i * 50} x1={0} x2={W} stroke="#16233f" />)}
          <circle cx={cx} cy={cy} r={p.env.fence * sc} fill="rgba(74,222,128,.08)" stroke="#4ade80" strokeDasharray="5 4" /><circle cx={cx} cy={cy} r={5} fill="#4ade80" />
          {pts.length > 1 && <polyline points={pts.map(q2 => q2.join(',')).join(' ')} fill="none" stroke="#38bdf8" strokeWidth={2} />}
          {last && <circle cx={last[0]} cy={last[1]} r={7} fill={(s.read.dist ?? 0) > p.env.fence ? '#ef4444' : '#facc15'} stroke="#0b1426" strokeWidth={2} />}</svg>
      })()}
    </div>
  )
  const controls = p.devs.filter(isActuator)
  const cloudTab = (
    <div className="iot-cloud">
      <div className="iot-tiles iot-tiles-big">{tileList.map(t => <Tile key={t.key} t={t} />)}</div>
      <div className="iot-cloud-grid">
        <div className="iot-panel">
          <div className="iot-panel-h"><b>Remote control</b><span className="cm-muted">publishes to {p.net.subTopic || '(no topic)'}</span></div>
          {controls.length ? controls.map(d => (
            <div key={d.id} className="iot-ctl"><span>{d.k === 'relay' ? d.load : d.label}<small>{d.ctl === 'cloud' ? 'cloud controlled' : 'automatic (command overrides)'}</small></span>
              <b className={on[d.id] ? 'is-on' : ''}>{on[d.id] ? 'ON' : 'OFF'}</b>
              <button className="cl-btn cl-btn-sm" disabled={!s || !esp} onClick={() => send(`${cmdWord(d)}_ON`)}>{cmdWord(d)}_ON</button>
              <button className="cl-btn cl-btn-sm" disabled={!s || !esp} onClick={() => send(`${cmdWord(d)}_OFF`)}>{cmdWord(d)}_OFF</button></div>
          )) : <p className="cm-muted">Add a relay, LED or buzzer to control it from the cloud.</p>}
          <form className="iot-send" onSubmit={e => { e.preventDefault(); if (cmd.trim()) { send(cmd.trim()); setCmd('') } }}>
            <input value={cmd} onChange={e => setCmd(e.target.value)} placeholder="Publish a custom message, e.g. LIGHT_ON" disabled={!s || !esp} /><button className="cl-btn cl-btn-sm cl-btn-primary" disabled={!s || !esp}><Send size={13} /> Publish</button>
          </form>
          {!s && <p className="cm-muted">Run the simulation on the Simulation tab first.</p>}
        </div>
        {msgLog}
      </div>
      <div className="dl-charts">
        {sigs.filter(k => k !== 'power').map(k => { const c = chartOf([k], `${SIG_INFO[k].name}${SIG_INFO[k].unit ? ` (${SIG_INFO[k].unit})` : ''}`, 180); return c ? <XYChart key={k} c={c} height={170} /> : null })}
        {mapPanel}
      </div>
    </div>
  )

  return (
    <div className={`cl cm cw dl iot ${full ? 'is-full' : ''}`}>
      <div className="cl-head">
        <div className="cl-title">{icon}<h3>{title}</h3><span className={`cl-live ${running ? 'is-on' : ''} ${wifiState === 'fail' ? 'is-err' : ''}`}><i />{status}</span></div>
        <div className="cl-actions">{actions}<button className="cl-btn cl-btn-icon" onClick={() => setFull(f => !f)} title="Full screen">{full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button></div>
      </div>
      <div className="cw-body">
        <div className="cw-top">
          <div className="cw-expmenu" ref={menuRef}>
            <button className="cw-expbtn" onClick={() => setMenu(m => !m)} aria-expanded={menu}>Experiments <small>{IOT_EXPERIMENTS.length}</small><ChevronDown size={15} /></button>
            {menu && <div className="cw-menu" role="menu">{IOT_EXPERIMENTS.map(e => <button key={e.id} role="menuitem" className={e.id === exp.id ? 'is-on' : ''} onClick={() => { setMenu(false); if (e.id !== exp.id) onPick?.(e.id) }}><b>{e.title}</b><span>{e.level} · {e.minutes} min</span></button>)}</div>}
          </div>
          <div className="cw-chips">{IOT_EXPERIMENTS.map(e => <button key={e.id} className={`cw-chip ${e.id === exp.id ? 'is-on' : ''}`} onClick={() => e.id !== exp.id && onPick?.(e.id)} title={e.aim}>{e.short}</button>)}</div>
        </div>
        <div className="cm-tabs cw-tabs dl-tabs" role="tablist">
          {TABS.map(([t, l, Ic]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}><Ic size={15} />{l}</button>)}
        </div>

        {tab === 'simulation' && (
          <div className={`iot-grid ${libOpen ? '' : 'no-lib'}`}>
            {libOpen && library}
            {canvas}
            <div className="iot-right">{codePanel(250)}{serialPanel(150)}</div>
            <div className="iot-bottom">{dashPanel}{mqttPanel}{resultPanel}</div>
          </div>
        )}
        {tab === 'theory' && (
          <div className="cm-pane"><div className="cm-doc">
            <h4>{exp.title}</h4><h5>Aim</h5><p>{exp.aim}</p><h5>Theory</h5><p>{exp.theory}</p>
            <h5>The ESP32</h5><p>The ESP32 is a 3.3 V microcontroller (dual-core, 240 MHz) with built-in 2.4 GHz Wi-Fi and Bluetooth. It has a 12-bit ADC (0–4095) on two converters: ADC1 (GPIO32–39) and ADC2, which cannot be used while Wi-Fi is on. GPIO34–39 are input-only. I²C defaults to SDA GPIO21 / SCL GPIO22 and UART2 to RX GPIO16 / TX GPIO17.</p>
            <h5>IoT stack</h5><ul><li><b>Perception</b> — sensors and actuators wired to the node.</li><li><b>Network</b> — Wi-Fi to the access point, TCP/IP to the Internet.</li><li><b>Application</b> — MQTT (publish/subscribe through a broker, port 1883) or HTTP (request/response to a cloud API).</li><li><b>Cloud</b> — dashboards, storage, rules and remote control.</li></ul>
            <h5>Devices in this setup</h5><ul>{exp.params().devs.map(d => <li key={d.id}><b>{d.label}</b> — {DEVS[d.k].desc}</li>)}</ul>
          </div></div>
        )}
        {tab === 'procedure' && (
          <div className="cm-pane"><div className="cm-doc">
            <h5>Apparatus</h5><p>{exp.apparatus.join(' · ')} — simulated in the ECE Virtual Lab.</p>
            <h5>Wiring</h5><ul className="cw-steplist">{exp.params().devs.map(r => { const ok = p.devs.some(d => d.k === r.k && JSON.stringify(d.pins) === JSON.stringify(r.pins)); return <li key={r.id} className={ok ? 'is-done' : ''}>{ok ? <CheckCircle2 size={14} /> : <Circle size={14} />}Connect the {DEVS[r.k].name} {DEVS[r.k].pins.map(pd => `${pd.label} to ${pinName('esp32', r.pins[pd.key])}`).join(', ')}</li> })}</ul>
            <p className="cm-muted"><Info size={12} /> <b>Practice (clear)</b> removes every device so you can wire the node yourself; <b>Reference wiring</b> restores the experiment&apos;s setup.</p>
            <h5>Procedure</h5><ol>{exp.procedure.map((x, i) => <li key={i}>{x}</li>)}</ol>
            <h5>Expected observations</h5><ul>{exp.observe.map((x, i) => <li key={i}>{x}</li>)}</ul>
            <p className="cm-muted">Approx. {exp.minutes} min · {exp.level}</p>
          </div></div>
        )}
        {tab === 'code' && (
          <div className="cm-pane iot-codepage">
            <p className="cm-muted"><Info size={12} /> This firmware is generated from your setup (pins, rules, Wi-Fi and MQTT settings) and updates as you change it. Copy or download it and flash it to a real ESP32 with the Arduino IDE (libraries: PubSubClient, DHT sensor library{p.devs.some(d => d.k === 'oled') ? ', Adafruit SSD1306' : ''}{p.devs.some(d => d.k === 'gps') ? ', TinyGPSPlus' : ''}).</p>
            {codePanel('calc(100vh - 330px)', true)}
          </div>
        )}
        {tab === 'cloud' && <div className="cm-pane">{cloudTab}</div>}
        {tab === 'observation' && (
          <div className="cm-pane"><div className="cm-doc cw-obs">
            <h5>Observation table</h5>
            {rows.length ? (
              <>
                <p className="cm-muted">Read each value from the dashboard or the Serial Monitor and type it in the <b>Observed</b> column. The error is calculated against the simulated value.</p>
                <table className="er-table cw-obs-t">
                  <thead><tr><th>#</th><th>Quantity</th><th>Simulated</th><th>Observed</th><th>Error</th></tr></thead>
                  <tbody>{rows.map((r, i) => { const e = pctErr(r.v, p.obs?.[r.q] || ''); return <tr key={r.q}><td>{i + 1}</td><td>{r.q}</td><td>{r.show}</td><td><input value={p.obs?.[r.q] || ''} placeholder={r.unit || 'value'} onChange={ev => setObs(r.q, ev.target.value)} /></td><td className={e == null ? '' : e <= 5 ? 'is-ok' : 'is-bad'}>{e == null ? '—' : `${e.toFixed(1)} %`}</td></tr> })}</tbody>
                </table>
              </>
            ) : <p className="cm-muted">Run the simulation for a while: averages, message counts and switching times appear here.</p>}
            <h5>Checklist</h5><ul className="cm-check">{G.map(g => <li key={g.text}>{g.done ? <CheckCircle2 size={14} /> : <Circle size={14} />}{g.text}</li>)}</ul>
            <h5>Verify against</h5><ul className="cm-check">{exp.observe.map((x, i) => <li key={i}><CheckCircle2 size={14} />{x}</li>)}</ul>
          </div></div>
        )}
        {tab === 'report' && (
          <div className="cm-pane"><div className="cm-doc">
            <div className="cm-report-h"><h5>Lab report</h5>
              <div><button className="cl-btn cl-btn-sm" onClick={() => copy('report', report)}>{copied === 'report' ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied === 'report' ? 'Copied' : 'Copy'}</button>
                <button className="cl-btn cl-btn-sm" onClick={() => download(`${slug}-report.txt`, report)}><Download size={14} /> Download</button></div>
            </div>
            <pre className="cm-report">{report}</pre>
            <p className="cm-muted">Use <b>Submit Experiment</b> above to submit the setup, firmware and observations to your faculty.</p>
          </div></div>
        )}
      </div>
    </div>
  )
})
IotLab.displayName = 'IotLab'
export default IotLab
