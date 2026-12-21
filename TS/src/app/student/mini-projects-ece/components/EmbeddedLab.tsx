/* ECE Virtual Labs → Embedded Systems Lab: a practice workbench. The student picks an experiment, wires devices to a
   simulated Arduino Uno on a breadboard (or loads the reference wiring), writes the sketch and runs it. The wiring is
   solved electrically (./embedded/electrics.ts), so wrong connections behave, and break parts, like on a real bench.
   Results: code + compiler output, Serial Monitor, logic analyzer, pin states and measurements, plus an Observation
   table and a lab report. The sketch is compiled and run in the browser (./embedded/arduino.ts). */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Maximize2, Minimize2, AlertTriangle, Play, Square, RotateCcw, Lightbulb, TrafficCone, Monitor, Thermometer, Cable, Timer, MousePointerClick, SunDim,
  Gauge, Hash, Palette, Music, RotateCw, Radar, Lamp, Copy, Download, CheckCircle2, Send, Trash2, Check, ChevronDown, ChevronRight, Cpu,
  Search, X, Minus, Battery, Undo2, Settings2, BookOpen, ListOrdered, ClipboardList, FileText, ListChecks, Circle, Info, Eraser, LayoutGrid, Activity, Terminal, Table, ZoomIn, ZoomOut, Scan,
} from 'lucide-react'
import { compile, Uno, pinStats, pinName, PWM_PINS, type Dev, type Hardware, type Inputs, type Program } from './embedded/arduino'
import { EMB_EXPERIMENTS, DEFAULT_INPUTS, hardwareOf, type EmbExperiment, type EmbeddedParams } from './embedded/experiments'
import { autoWire, devsOf, emptyBench, placementError, pruneWires, SPEC, type Bench, type BKind, type BPart } from './embedded/bench'
import { BenchView, connectionsOf } from './embedded/BenchView'
import { BoardMonitor, BoardSim } from './embedded/electrics'
import type { Fault } from './circuit/damage'
import { FaultPanel } from './circuit/FaultPanel'
import { fmtEng } from './circuit/model'
import { useWidth } from './circuit/Results'

export type EmbeddedHandle = { getParams: () => EmbeddedParams; resultSummary: () => string }
type Props = {
  initial: EmbeddedParams
  onChange?: (p: EmbeddedParams) => void
  title: string
  icon?: ReactNode
  actions?: ReactNode
  experimentId?: string
  onPick?: (id: string) => void
}

const EXP_ICON: Record<string, typeof Lightbulb> = {
  'emb-blink': Lightbulb, 'emb-traffic': TrafficCone, 'emb-lcd': Monitor, 'emb-sensor': Thermometer, 'emb-uart': Cable, 'emb-interrupt': Timer,
  'emb-button': MousePointerClick, 'emb-pwm': SunDim, 'emb-adc': Gauge, 'emb-7seg': Hash, 'emb-rgb': Palette, 'emb-buzzer': Music, 'emb-servo': RotateCw,
  'emb-ultrasonic': Radar, 'emb-ldr': Lamp,
}
const WIRE = ['#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ef4444', '#06b6d4', '#eab308', '#ec4899', '#14b8a6', '#f97316']
const SPEEDS = [0.25, 0.5, 1, 2, 5]
const fmtT = (us: number) => (us < 60e6 ? `${(us / 1e6).toFixed(1)} s` : `${Math.floor(us / 60e6)} min ${Math.floor((us % 60e6) / 1e6)} s`)

/* ─────────────────────────── code editor ─────────────────────────── */

const KW = new Set(['if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return', 'const', 'static', 'volatile', 'sizeof', 'true', 'false', 'enum', 'unsigned', 'signed'])
const TY = new Set(['void', 'int', 'long', 'short', 'char', 'byte', 'bool', 'boolean', 'float', 'double', 'word', 'String', 'size_t', 'uint8_t', 'int8_t', 'uint16_t', 'int16_t', 'uint32_t', 'int32_t', 'LiquidCrystal', 'LiquidCrystal_I2C', 'Servo'])
const FN = new Set(['setup', 'loop', 'pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'delay', 'delayMicroseconds', 'millis', 'micros', 'map', 'constrain', 'min', 'max', 'abs',
  'tone', 'noTone', 'pulseIn', 'attachInterrupt', 'detachInterrupt', 'digitalPinToInterrupt', 'random', 'randomSeed', 'Serial', 'begin', 'print', 'println', 'available', 'read', 'write',
  'readStringUntil', 'readString', 'parseInt', 'setCursor', 'clear', 'attach', 'sqrt', 'pow', 'sin', 'cos', 'F'])
const CONST = new Set(['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'RISING', 'FALLING', 'CHANGE', 'HEX', 'BIN', 'DEC', 'PI'])
const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|^[ \t]*#[^\n]*|\b\d+\.?\d*(?:[eE][+-]?\d+)?[uUlLfF]*\b|\b0[xX][0-9a-fA-F]+\b|\b[A-Za-z_]\w*\b)/gm

export function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0, k = 0
  for (const m of code.matchAll(TOKEN)) {
    const s = m[0], at = m.index!
    if (at > last) out.push(code.slice(last, at))
    let cls = ''
    if (s.startsWith('//') || s.startsWith('/*')) cls = 'hc'
    else if (s[0] === '"' || s[0] === "'") cls = 'hs'
    else if (s.trimStart().startsWith('#')) cls = 'hp'
    else if (/^\d|^0[xX]/.test(s)) cls = 'hn'
    else if (TY.has(s)) cls = 'ht'
    else if (KW.has(s)) cls = 'hk'
    else if (CONST.has(s)) cls = 'hx'
    else if (FN.has(s)) cls = 'hf'
    out.push(cls ? <span key={k++} className={cls}>{s}</span> : s)
    last = at + s.length
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

export const CodeEditor = ({ value, onChange, errLine, height, hl = highlight, label = 'Arduino code', readOnly = false, edRef }: {
  value: string; onChange: (v: string) => void; errLine?: number; height: number | string
  hl?: (code: string) => ReactNode[]; label?: string; readOnly?: boolean; edRef?: React.MutableRefObject<HTMLTextAreaElement | null>
}) => {
  const ta = useRef<HTMLTextAreaElement>(null)
  const pre = useRef<HTMLPreElement>(null)
  const gut = useRef<HTMLDivElement>(null)
  const lines = value.split('\n').length
  const sync = () => {
    if (!ta.current) return
    if (pre.current) { pre.current.scrollTop = ta.current.scrollTop; pre.current.scrollLeft = ta.current.scrollLeft }
    if (gut.current) gut.current.scrollTop = ta.current.scrollTop
  }
  const edit = (next: string, caret: number) => {
    onChange(next)
    requestAnimationFrame(() => { if (ta.current) { ta.current.selectionStart = ta.current.selectionEnd = caret; sync() } })
  }
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget
    const { selectionStart: a, selectionEnd: b } = el
    if (e.key === 'Tab') {
      e.preventDefault()
      edit(value.slice(0, a) + '  ' + value.slice(b), a + 2)
    } else if (e.key === 'Enter') {
      const lineStart = value.lastIndexOf('\n', a - 1) + 1
      const indent = /^[ \t]*/.exec(value.slice(lineStart, a))![0]
      const extra = /\{\s*$/.test(value.slice(lineStart, a)) ? '  ' : ''
      e.preventDefault()
      const ins = '\n' + indent + extra
      edit(value.slice(0, a) + ins + value.slice(b), a + ins.length)
    } else if (e.key === '}') {
      const lineStart = value.lastIndexOf('\n', a - 1) + 1
      const before = value.slice(lineStart, a)
      if (/^[ \t]+$/.test(before) && a === b) {
        e.preventDefault()
        const ni = before.slice(0, Math.max(0, before.length - 2))
        edit(value.slice(0, lineStart) + ni + '}' + value.slice(b), lineStart + ni.length + 1)
      }
    }
  }
  const body = useMemo(() => hl(value), [value, hl])
  useEffect(() => { if (edRef) edRef.current = ta.current })
  return (
    <div className="em-ed" style={{ height }}>
      <div className="em-ed-gut" ref={gut} aria-hidden>
        {Array.from({ length: lines }, (_, i) => <span key={i} className={errLine === i + 1 ? 'is-err' : ''}>{i + 1}</span>)}
        <span>&nbsp;</span>
      </div>
      <div className="em-ed-wrap">
        {errLine ? <div className="em-ed-errline" style={{ top: `calc(${errLine - 1} * var(--lh) + 10px)` }} /> : null}
        <pre className="em-ed-pre" ref={pre} aria-hidden>{body}{'\n\n'}</pre>
        <textarea ref={ta} className="em-ed-ta" value={value} spellCheck={false} wrap="off" autoCapitalize="off" autoCorrect="off" aria-label={label} readOnly={readOnly}
          onChange={e => onChange(e.target.value)} onScroll={sync} onKeyDown={e => { if (!readOnly) onKey(e) }} />
      </div>
    </div>
  )
}

/* ─────────────────────────── logic analyzer ─────────────────────────── */

function Analyzer({ u, hw, win }: { u: Uno | null; hw: Hardware; win: number }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const now = u?.us ?? 0
  const t0 = Math.max(0, now - win * 1e6)
  const devOf = (p: number) => hw.devs.find(d => ('pin' in d && d.pin === p) || ('pins' in d && d.pins.includes(p)) || (d.k === 'rgb' && [d.r, d.g, d.b].includes(p)) || (d.k === 'traffic' && [d.r, d.y, d.g].includes(p)) || (d.k === 'sonar' && [d.trig, d.echo].includes(p)))
  const pins = u ? u.hist.map((h, p) => (h.length ? p : -1)).filter(p => p >= 0) : []
  const L = 112, R = 12, rowH = 34
  const pw = Math.max(100, W - L - R)
  const H = 26 + pins.length * rowH
  const xOf = (t: number) => L + ((t - t0) / (win * 1e6)) * pw
  if (!u) return <div ref={ref} className="er-empty er-empty-static">Run the simulation to record the pin signals.</div>
  if (!pins.length) return <div ref={ref} className="er-empty er-empty-static">No pin has changed yet. Pins appear here when the sketch writes to them or an input changes.</div>
  const ticks = Array.from({ length: 6 }, (_, k) => t0 + (k / 5) * win * 1e6)
  return (
    <div ref={ref} className="em-an">
      <svg width={W} height={H} role="img" aria-label="Logic analyzer">
        {ticks.map((t, k) => <g key={k}><line x1={xOf(t)} x2={xOf(t)} y1={4} y2={H - 18} className="er-grid" /><text x={xOf(t)} y={H - 4} className="er-ax" textAnchor="middle">{(t / 1e6).toFixed(win < 2 ? 2 : 1)} s</text></g>)}
        {pins.map((p, r) => {
          const h = u.hist[p]
          const y0 = 8 + r * rowH, yh = y0 + 4, yl = y0 + rowH - 8
          const yOf = (v: number) => yl - v * (yl - yh)
          let v = 0
          for (const e of h) { if (e.t <= t0) v = e.v; else break }
          let d = `M${L} ${yOf(v)}`
          let pwm = false
          for (const e of h) {
            if (e.t <= t0) continue
            const x = Math.min(L + pw, xOf(e.t))
            d += ` H${x.toFixed(1)} V${yOf(e.v).toFixed(1)}`
            if (e.v > 0 && e.v < 1) pwm = true
          }
          d += ` H${L + pw}`
          const dev = devOf(p)
          const color = WIRE[r % WIRE.length]
          return (
            <g key={p}>
              <text x={8} y={y0 + rowH / 2} className="em-an-l" dominantBaseline="central">{pinName(p)}{PWM_PINS.includes(p) ? '~' : ''}</text>
              <text x={44} y={y0 + rowH / 2} className="em-an-d" dominantBaseline="central">{dev ? dev.label.slice(0, 11) : u.pinMode(p).toLowerCase()}</text>
              <line x1={L} x2={L + pw} y1={yl} y2={yl} className="er-grid" />
              <path d={d} fill="none" stroke={color} strokeWidth={1.8} />
              {pwm && <path d={`${d} V${yl} H${L} Z`} fill={color} opacity={0.12} />}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/* ─────────────────────────── devices library ─────────────────────────── */

type LibItem = { k: BKind | 'uno' | 'serial' | 'logic' | 'pins'; name: string; icon: typeof Lightbulb; desc: string }
const LIB: { id: string; name: string; color: string; items: LibItem[] }[] = [
  { id: 'mcu', name: 'Microcontroller', color: '#22d3ee', items: [{ k: 'uno', name: 'Arduino Uno', icon: Cpu, desc: 'ATmega328P board, 16 MHz, 14 digital pins (6 PWM) and 6 analog inputs. Always on the canvas.' }] },
  { id: 'out', name: 'Output Devices', color: '#facc15', items: [
    { k: 'led', name: 'LED', icon: Lightbulb, desc: 'Light-emitting diode. The long leg (A, +) goes to the pin through a 220 Ω resistor, the short leg (K) to GND.' },
    { k: 'rgb', name: 'RGB LED', icon: Palette, desc: 'Common-cathode RGB LED: R, G and B to PWM pins, each through a 220 Ω resistor, and K to GND.' },
    { k: 'traffic', name: 'Traffic Light', icon: TrafficCone, desc: 'Module with red, yellow and green lamps and built-in resistors: R, Y, G and GND.' },
    { k: 'buzzer', name: 'Buzzer', icon: Music, desc: 'Piezo buzzer driven with tone().' },
    { k: 'servo', name: 'Servo Motor', icon: RotateCw, desc: 'Hobby servo (0–180°): V+ to 5 V, GND to GND and SIG to a PWM pin. Driven with the Servo library.' },
    { k: 'motor', name: 'DC Motor', icon: Settings2, desc: 'Small 6 V DC motor. It needs far more current than an Arduino pin can give.' },
  ] },
  { id: 'disp', name: 'Displays', color: '#a78bfa', items: [
    { k: 'lcd', name: 'LCD 16×2', icon: Monitor, desc: 'HD44780 16×2 LCD in 4-bit mode: RS, E and D4–D7 to the Arduino, VSS, VO and RW to GND, VDD to 5 V, backlight A to 5 V and K to GND.' },
    { k: 'seg7', name: '7-Segment', icon: Hash, desc: 'Common-cathode 7-segment display: a 220 Ω resistor for each segment, COM to GND.' },
  ] },
  { id: 'in', name: 'Input Devices', color: '#4ade80', items: [
    { k: 'button', name: 'Push Button', icon: MousePointerClick, desc: 'Push button. Put it across the gap: pressing joins its left side to its right side. Wire it to GND and use INPUT_PULLUP.' },
    { k: 'pot', name: 'Potentiometer', icon: Gauge, desc: '10 kΩ potentiometer: outer pins to GND and 5 V, wiper (W) to an analog input.' },
    { k: 'lm35', name: 'LM35 Temp', icon: Thermometer, desc: 'LM35 temperature sensor, 10 mV per °C: VCC, OUT, GND.' },
    { k: 'ldr', name: 'LDR', icon: SunDim, desc: 'Light-dependent resistor. Use it with a 10 kΩ resistor as a voltage divider on an analog input.' },
    { k: 'sonar', name: 'Ultrasonic', icon: Radar, desc: 'HC-SR04 ultrasonic distance sensor: VCC, TRIG, ECHO, GND.' },
  ] },
  { id: 'pass', name: 'Resistors & Power', color: '#fb923c', items: [
    { k: 'resistor', name: 'Resistor', icon: Minus, desc: 'Limits current. Use 220 Ω for LEDs and 10 kΩ for pull-ups and dividers. ¼ W.' },
    { k: 'battery', name: '9 V Battery', icon: Battery, desc: 'Separate 9 V supply. Never connect its + to an Arduino pin or to the 5 V rail.' },
  ] },
  { id: 'inst', name: 'Instruments', color: '#38bdf8', items: [
    { k: 'serial', name: 'Serial Monitor', icon: Terminal, desc: 'Shows Serial.print() output and sends text to the board.' },
    { k: 'logic', name: 'Logic Analyzer', icon: Activity, desc: 'Timing diagram of every pin that changes.' },
    { k: 'pins', name: 'Pin States', icon: Table, desc: 'Mode and level of every pin in use.' },
  ] },
]
const DEV_NAME: Record<Dev['k'], string> = { led: 'LED', rgb: 'RGB LED', traffic: 'traffic light', button: 'push button', pot: 'potentiometer', lm35: 'LM35 sensor', ldr: 'LDR', buzzer: 'buzzer', servo: 'servo motor', lcd: 'LCD 16×2', seg7: '7-segment display', sonar: 'HC-SR04 sensor' }
const LED_COLORS: [string, string][] = [['#ef4444', 'Red'], ['#22c55e', 'Green'], ['#facc15', 'Yellow'], ['#3b82f6', 'Blue'], ['#f97316', 'Orange'], ['#f8fafc', 'White']]
const devPins = (d: Dev): number[] => ('pins' in d ? d.pins : d.k === 'rgb' ? [d.r, d.g, d.b] : d.k === 'traffic' ? [d.r, d.y, d.g] : d.k === 'sonar' ? [d.trig, d.echo] : [d.pin])
type PinField = { label: string; key: string | number; analog?: boolean }
const pinFields = (d: Dev): PinField[] => {
  switch (d.k) {
    case 'rgb': return [{ label: 'Red pin', key: 'r' }, { label: 'Green pin', key: 'g' }, { label: 'Blue pin', key: 'b' }]
    case 'traffic': return [{ label: 'Red lamp', key: 'r' }, { label: 'Yellow lamp', key: 'y' }, { label: 'Green lamp', key: 'g' }]
    case 'sonar': return [{ label: 'Trig pin', key: 'trig' }, { label: 'Echo pin', key: 'echo' }]
    case 'lcd': return ['RS', 'E', 'D4', 'D5', 'D6', 'D7'].map((l, i) => ({ label: `${l} pin`, key: i }))
    case 'seg7': return 'abcdefg'.split('').map((l, i) => ({ label: `Segment ${l}`, key: i }))
    case 'pot': case 'lm35': case 'ldr': return [{ label: 'Analog pin', key: 'pin', analog: true }]
    default: return [{ label: 'Pin', key: 'pin' }]
  }
}
const PART_LABEL: Record<BKind, string> = { led: 'LED', rgb: 'RGB', traffic: 'Traffic light', button: 'SW', pot: 'POT', lm35: 'LM35', ldr: 'LDR', buzzer: 'Buzzer', servo: 'Servo', lcd: 'LCD 16×2', seg7: '7-segment', sonar: 'HC-SR04', resistor: 'R', motor: 'M', battery: 'BAT' }
const OHMS = [100, 220, 330, 470, 1000, 2200, 4700, 10000, 47000, 100000]
const newPart = (k: BKind, b: Bench): BPart => {
  let n = b.parts.filter(p => p.k === k).length + 1
  const id = () => (k === 'resistor' ? `R${n}` : `${k}${n}`)
  while (b.parts.some(p => p.id === id())) n++
  const numbered = ['led', 'button', 'resistor', 'motor', 'battery'].includes(k)
  return { id: id(), k, x: 0, y: 0, label: `${PART_LABEL[k]}${numbered ? n : n > 1 ? ` ${n}` : ''}`, ...(k === 'led' ? { color: LED_COLORS[(n - 1) % LED_COLORS.length][0] } : {}), ...(k === 'resistor' ? { ohms: 220, rot: 1 } : {}) }
}
const pinList = (d: Dev) => devPins(d).map(pinName).join(', ')
const samePins = (a: Dev, b: Dev) => a.k === b.k && devPins(a).join() === devPins(b).join()

/* ─────────────────────────── the lab ─────────────────────────── */

type Tab = 'simulation' | 'theory' | 'procedure' | 'observation' | 'report'
type RTab = 'code' | 'serial' | 'logic' | 'pins' | 'meas'
const TABS: [Tab, string, typeof Monitor][] = [['simulation', 'Simulation', Monitor], ['theory', 'Theory', BookOpen], ['procedure', 'Procedure', ListOrdered], ['observation', 'Observation', ClipboardList], ['report', 'Report', FileText]]
const RTABS: [RTab, string][] = [['code', 'Code'], ['serial', 'Serial Monitor'], ['logic', 'Logic Analyzer'], ['pins', 'Pin States'], ['meas', 'Measurements']]
const ZOOMS = [1, 1.25, 1.5, 2]
type ObsRow = { q: string; v: number; show: string; unit: string }

const EmbeddedLab = forwardRef<EmbeddedHandle, Props>(({ initial, onChange, title, icon, actions, experimentId, onPick }, ref) => {
  const exp: EmbExperiment | undefined = EMB_EXPERIMENTS.find(e => e.id === experimentId)
  const hwId = initial.hw
  const refDevs = useMemo(() => hardwareOf(hwId).devs, [hwId])
  const [code, setCode] = useState(initial.code)
  const [bench, setBench] = useState<Bench>(() => (initial.bench?.parts ? initial.bench : autoWire(initial.devs || hardwareOf(initial.hw).devs)))
  const devs = useMemo(() => devsOf(bench), [bench])
  const hw: Hardware = useMemo(() => ({ id: `${hwId}|${JSON.stringify(bench)}`, name: exp?.title || 'Arduino Uno', devs }), [hwId, bench, devs, exp])
  const [inputs, setInputs] = useState<Inputs>(() => ({ ...DEFAULT_INPUTS(devs), ...(initial.inputs || {}) }))
  const [obs, setObs] = useState<Record<string, string>>(initial.obs || {})
  const [tab, setTab] = useState<Tab>('simulation')
  const [rtab, setRtab] = useState<RTab>('code')
  const [full, setFull] = useState(false)
  const [running, setRunning] = useState(false)
  const [, setFrame] = useState(0)
  const [cerr, setCerr] = useState<{ msg: string; line: number } | null>(null)
  const [built, setBuilt] = useState<{ code: string; bytes: number; globals: number } | null>(null)
  const [speed, setSpeed] = useState(1)
  const [win, setWin] = useState(5)
  const [sound, setSound] = useState(false)
  const [lineEnd, setLineEnd] = useState<'\n' | '' | '\r\n'>('\n')
  const [sendText, setSendText] = useState('')
  const [autoScroll, setAutoScroll] = useState(true)
  const [copied, setCopied] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const [libOpen, setLibOpen] = useState(true)
  const [menu, setMenu] = useState(false)
  const [stepsOpen, setStepsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const simRef = useRef<Uno | null>(null)
  const progRef = useRef<{ prog: Program; code: string } | null>(null)
  const rafRef = useRef(0)
  const audioRef = useRef<{ ctx: AudioContext; osc: OscillatorNode | null; gain: GainNode } | null>(null)
  const serialRef = useRef<HTMLPreElement>(null)
  const u = simRef.current
  const [placing, setPlacing] = useState<BPart | null>(null)
  const [say, setSay] = useState('')
  const past = useRef<Bench[]>([])
  const rootRef = useRef<HTMLDivElement>(null)
  /* failed parts stay failed until they are replaced */
  const [damage, setDamage] = useState<Record<string, Fault>>({})
  const damageRef = useRef(damage)
  const boardRef = useRef<BoardSim | null>(null)
  if (!boardRef.current) boardRef.current = new BoardSim(bench, new Set())
  const monitorRef = useRef<BoardMonitor | null>(null)
  const faultRef = useRef<HTMLDivElement>(null)
  const hurt = Object.keys(damage).length
  useEffect(() => { if (hurt) faultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [hurt])
  const noticesRef = useRef(new Set<string>())
  const rebuildBoard = (b: Bench, d: Record<string, Fault>) => {
    damageRef.current = d; setDamage(d)
    const board = new BoardSim(b, new Set(Object.keys(d)))
    boardRef.current = board; monitorRef.current = new BoardMonitor(board)
    return board
  }
  useEffect(() => { if (!say) return; const t = window.setTimeout(() => setSay(''), 5000); return () => window.clearTimeout(t) }, [say])

  const state = { kind: 'embedded' as const, hw: hwId, code, inputs, devs, bench, obs }
  const emit = (patch: Partial<EmbeddedParams>) => onChange?.({ ...state, ...patch })

  const stopLoop = () => { cancelAnimationFrame(rafRef.current); rafRef.current = 0 }
  const speedRef = useRef(speed)
  useEffect(() => { speedRef.current = speed }, [speed])
  const loop = useCallback(() => {
    let last = performance.now(), lastDraw = 0
    const frame = (now: number) => {
      const s = simRef.current
      if (!s) return
      const dt = Math.min(100, now - last)
      last = now
      s.advance(s.us + dt * 1000 * speedRef.current)
      const board = boardRef.current!
      const faults = monitorRef.current?.advance(s, dt / 1000) || []
      if (faults.length) {
        s.bus = rebuildBoard(board.bench, { ...damageRef.current, ...Object.fromEntries(faults.map(f => [f.id, f])) })
        // without its 5 V supply the whole Arduino is off
        if (damageRef.current['uno:5V']) { simRef.current = null; rafRef.current = 0; setRunning(false); return }
      }
      if (now - lastDraw > 33 || s.done) { lastDraw = now; boardRef.current!.notices(s).forEach(n => noticesRef.current.add(n)); setFrame(f => f + 1) }
      if (s.done) { setRunning(false); rafRef.current = 0; return }
      rafRef.current = requestAnimationFrame(frame)
    }
    rafRef.current = requestAnimationFrame(frame)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { stopLoop(); audioRef.current?.ctx.close().catch(() => undefined) }, [])
  useEffect(() => {
    if (!menu) return
    const off = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    window.addEventListener('mousedown', off)
    return () => window.removeEventListener('mousedown', off)
  }, [menu])

  const build = (): Program | null => {
    if (progRef.current && progRef.current.code === code) return progRef.current.prog
    const r = compile(code)
    if (!r.ok) { setCerr({ msg: r.error, line: r.line }); setBuilt(null); setRtab('code'); return null }
    setCerr(null)
    setBuilt({ code, bytes: r.bytes, globals: r.globals })
    progRef.current = { prog: r.prog, code }
    return r.prog
  }
  const start = (fresh: boolean) => {
    stopLoop()
    if (damageRef.current['uno:5V']) { setRunning(false); setSay('The Arduino has no power. Correct the wiring, then press Repair & Retry.'); return }
    const prog = build()
    if (!prog) { setRunning(false); return }
    const s = simRef.current
    if (fresh || !s || s.done || progRef.current?.code !== code || s.hw.id !== hw.id) {
      monitorRef.current = new BoardMonitor(boardRef.current!)
      noticesRef.current.clear()
      const nu = new Uno(hw, inputs, boardRef.current!)
      nu.start(prog)
      simRef.current = nu
    }
    setRunning(true)
    loop()
  }
  const runToggle = () => { if (running) { stopLoop(); setRunning(false); setFrame(f => f + 1) } else start(!simRef.current || progRef.current?.code !== code) }
  const reset = () => { if (running || simRef.current) start(true) }
  const verify = () => { progRef.current = null; build() }

  const press = (id: string, v: number) => { setInputs(x => ({ ...x, [id]: v })); simRef.current?.setInput(id, v); setFrame(f => f + 1) }
  const setInput = (id: string, v: number) => { const next = { ...inputs, [id]: v }; setInputs(next); simRef.current?.setInput(id, v); emit({ inputs: next }) }
  const editCode = (v: string) => { setCode(v); if (cerr) setCerr(null); emit({ code: v }) }

  /* ── board editing (any change powers the board down) ── */
  const changeBench = (next: Bench, keep = true) => {
    stopLoop(); setRunning(false); simRef.current = null
    if (keep) past.current = [...past.current.slice(-60), bench]
    // a part that was taken off the board takes its damage with it
    const left = Object.fromEntries(Object.entries(damageRef.current).filter(([id]) => /^(pin|uno):/.test(id) || next.parts.some(p => p.id === id)))
    rebuildBoard(next, left)
    noticesRef.current.clear()
    const nd = devsOf(next), ni = { ...DEFAULT_INPUTS(nd), ...inputs }
    setBench(next); setInputs(ni)
    emit({ bench: next, devs: nd, inputs: ni })
  }
  const undo = () => { const b = past.current.pop(); if (b) { changeBench(b, false); setSel(null) } }
  const removeSel = () => {
    if (!sel) return
    if (sel.startsWith('wire:')) changeBench({ ...bench, wires: bench.wires.filter(w => `wire:${w.id}` !== sel) })
    else changeBench(pruneWires({ ...bench, parts: bench.parts.filter(p => p.id !== sel) }))
    setSel(null)
  }
  const patchPart = (id: string, patch: Partial<BPart>) => changeBench({ ...bench, parts: bench.parts.map(p => (p.id === id ? { ...p, ...patch } : p)) })
  const rotate = () => {
    if (placing) { if (SPEC[placing.k].rotates) setPlacing({ ...placing, rot: ((placing.rot || 0) + 1) % 4 }); return }
    const p = bench.parts.find(q => q.id === sel)
    if (!p || !SPEC[p.k].rotates) return
    const next = { ...p, rot: ((p.rot || 0) + 1) % 4 }, bad = placementError(bench, next)
    if (bad) setSay(`${p.label} does not fit when it is turned here. Move it first.`)
    else changeBench(pruneWires({ ...bench, parts: bench.parts.map(q => (q.id === p.id ? next : q)) }))
  }
  const loadReference = () => { changeBench(autoWire(refDevs)); setSel(null); setPlacing(null); setZoom(1) }
  const clearBoard = () => { changeBench(emptyBench()); setSel(null); setPlacing(null) }
  /** fit a new part in place of a failed one (all of them, and run again, without an id); the wiring stays as it is */
  const repair = (id?: string) => {
    stopLoop(); setRunning(false); simRef.current = null
    const left = { ...damageRef.current }
    if (id) delete left[id]
    rebuildBoard(bench, id ? left : {})
    if (!id) start(true)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable)) return
      if (tab !== 'simulation' || !rootRef.current?.isConnected) return
      const k = e.key.toLowerCase()
      if (k === 'escape') { setPlacing(null); return }
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); return }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (k === 'r') rotate()
      else if ((k === 'delete' || k === 'backspace') && sel) { e.preventDefault(); removeSel() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const libClick = (it: LibItem) => { if (it.k === 'serial' || it.k === 'logic' || it.k === 'pins') setRtab(it.k); else if (it.k !== 'uno') setPlacing(placing?.k === it.k ? null : newPart(it.k, bench)) }

  // buzzer sound (off by default)
  const toneNow = u && running ? u.toneAt() : null
  useEffect(() => {
    if (!sound || !toneNow) { if (audioRef.current?.osc) { audioRef.current.osc.stop(); audioRef.current.osc = null } return }
    if (!audioRef.current) { const ctx = new AudioContext(); const gain = ctx.createGain(); gain.gain.value = 0.05; gain.connect(ctx.destination); audioRef.current = { ctx, osc: null, gain } }
    const a = audioRef.current
    if (!a.osc) { a.osc = a.ctx.createOscillator(); a.osc.type = 'square'; a.osc.connect(a.gain); a.osc.start() }
    a.osc.frequency.value = toneNow.f
  }, [sound, toneNow?.f, !!toneNow]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (autoScroll && serialRef.current) serialRef.current.scrollTop = serialRef.current.scrollHeight })

  const devOfPin = (p: number) => devs.find(d => devPins(d).includes(p))
  const devLabel = (p: number) => devOfPin(p)?.label
  const stats = u ? u.hist.map((h, p) => { const s = pinStats(h, u.us); return s ? { ...s, pin: p } : null }).filter((x): x is NonNullable<typeof x> => !!x) : []
  const serialLines = u ? u.serialText.split('\n') : []
  const timed = stats.filter(s => s.period)
  const measures = timed.map(s => `${pinName(s.pin)}${devLabel(s.pin) ? ` (${devLabel(s.pin)})` : ''}: period ${(s.period! / 1e6).toFixed(3)} s, frequency ${(1e6 / s.period!).toFixed(3)} Hz, duty ${(s.duty! * 100).toFixed(1)} %`)
  const rows: ObsRow[] = u ? [
    ...timed.flatMap(s => {
      const n = `${pinName(s.pin)}${devLabel(s.pin) ? ` (${devLabel(s.pin)})` : ''}`
      return [{ q: `${n} period`, v: s.period! / 1e6, unit: 's', show: `${(s.period! / 1e6).toFixed(3)} s` }, { q: `${n} duty cycle`, v: s.duty! * 100, unit: '%', show: `${(s.duty! * 100).toFixed(1)} %` }]
    }),
    ...devs.filter(d => (d.k === 'pot' || d.k === 'lm35' || d.k === 'ldr') && d.pin >= 14).map(d => { const p = (d as { pin: number }).pin, a = u.adc(p); return { q: `${pinName(p)} (${d.label}) ADC reading`, v: a, unit: '', show: String(a) } }),
    ...u.servos.map(s => ({ q: `Servo on ${pinName(s.pin)} angle`, v: s.angle, unit: '°', show: `${s.angle}°` })),
  ] : []
  const pctErr = (want: number, got: string) => { const v = parseFloat(got); return got.trim() && isFinite(v) && want ? Math.abs((v - want) / want) * 100 : null }
  const setObservation = (k: string, v: string) => { const o = { ...obs, [k]: v }; setObs(o); emit({ obs: o }) }

  const summary = (): string => {
    if (!u) return ''
    const lines = [`Simulated for ${fmtT(u.us)} on an Arduino Uno with: ${devs.map(d => `${d.label} (${pinList(d)})`).join(', ') || 'no external devices'}.`]
    if (u.error) lines.push(`Runtime error (line ${u.error.line}): ${u.error.msg}`)
    if (measures.length) lines.push('Pin timing:', ...measures.map(m => `  ${m}`))
    const lcd = u.lcds[0]
    if (lcd) lines.push('LCD:', ...lcd.text().map((r, k) => `  row ${k}: "${r}"`))
    u.servos.forEach(s => lines.push(`Servo on ${pinName(s.pin)}: ${s.angle}°`))
    const tail = serialLines.filter(l => l.trim()).slice(-12)
    if (tail.length) lines.push(`Serial monitor (last ${tail.length} lines):`, ...tail.map(l => `  ${l}`))
    const ins = devs.filter(d => d.id in inputs && d.k !== 'button').map(d => `${d.label} = ${inputs[d.id]}${d.k === 'lm35' ? ' °C' : d.k === 'ldr' ? ' % light' : d.k === 'sonar' ? ' cm' : ''}`)
    if (ins.length) lines.push(`Inputs: ${ins.join(', ')}`)
    const obsd = rows.filter(r => obs[r.q])
    if (obsd.length) lines.push('Observed by the student:', ...obsd.map(r => `  ${r.q}: ${obs[r.q]} (simulated ${r.show})`))
    const warned = [...u.warns, ...noticesRef.current]
    if (warned.length) lines.push('Warnings:', ...warned.map(w => `  ${w}`))
    const broken = Object.values(damage)
    if (broken.length) lines.push('Damage:', ...broken.map(f => `  ${f.name} (${f.label}): ${f.fault}, ${f.measured} (limit ${f.limit}). ${f.cause}`))
    return lines.join('\n')
  }
  useImperativeHandle(ref, () => ({ getParams: () => state, resultSummary: summary }))

  const report = [
    `EXPERIMENT: ${exp?.title || 'Embedded systems (Arduino)'}`, `Date: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    '', 'AIM', exp?.aim || 'To program and test an Arduino Uno sketch.',
    ...(exp ? ['', 'APPARATUS', exp.apparatus.join(', ') + ' (ECE Virtual Lab simulator)', '', 'THEORY', exp.theory, '', 'PROCEDURE', ...exp.procedure.map((p, i) => `  ${i + 1}. ${p}`)] : []),
    '', 'CIRCUIT (connections to the Arduino Uno)', ...(devs.length ? devs.map(d => `  ${d.label} (${DEV_NAME[d.k]}): ${pinFields(d).map(f => `${f.label.replace(/ pin$/, '')} → ${pinName(typeof f.key === 'number' ? (d as { pins: number[] }).pins[f.key] : (d as unknown as Record<string, number>)[f.key])}`).join(', ')}`) : ['  (no external devices)']),
    ...(bench.parts.some(p => p.k === 'resistor') ? [`  Resistors: ${bench.parts.filter(p => p.k === 'resistor').map(p => `${p.label} ${fmtEng(p.ohms || 220, 'Ω')}`).join(', ')}`] : []),
    '', 'PROGRAM', code.trimEnd(),
    '', 'OBSERVATIONS', u ? summary() : '  (Run the simulation to record observations.)',
    ...(exp?.observe.length ? ['', 'EXPECTED', ...exp.observe.map(o => `  • ${o}`)] : []),
    '', 'RESULT', 'The program was compiled and run on the simulated Arduino Uno and the observations above were compared with the expected values.',
  ].join('\n')
  const copy = async (what: string, text: string) => { try { await navigator.clipboard.writeText(text); setCopied(what); window.setTimeout(() => setCopied(''), 1600) } catch { /* blocked */ } }
  const download = (name: string, text: string, type = 'text/plain') => {
    const url = URL.createObjectURL(new Blob([text], { type }))
    const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url)
  }
  const slug = (exp?.short || 'sketch').replace(/[^\w]+/g, '_').toLowerCase()
  const exportNow = () => {
    if (rtab === 'code') download(`${slug}.ino`, code)
    else if (rtab === 'serial') download(`${slug}-serial-log.txt`, u?.serialText || '')
    else download(`${slug}-measurements.csv`, ['Pin,Connected to,Period (s),Frequency (Hz),Duty (%),Edges', ...stats.map(s => `${pinName(s.pin)},${devLabel(s.pin) || ''},${s.period ? (s.period / 1e6).toFixed(4) : ''},${s.period ? (1e6 / s.period).toFixed(4) : ''},${s.duty != null ? (s.duty * 100).toFixed(2) : ''},${s.edges}`)].join('\n'), 'text/csv')
  }
  const send = () => { if (!simRef.current || !running) return; simRef.current.sendSerial(sendText + lineEnd); setSendText(''); setFrame(f => f + 1) }

  const err = cerr || (u?.error ? { msg: `Runtime error: ${u.error.msg}`, line: u.error.line } : null)
  const status = cerr ? 'Compile error' : u?.error ? 'Runtime error' : running ? `Running · ${fmtT(u?.us ?? 0)}` : u ? `Stopped · ${fmtT(u.us)}` : 'Not running'
  const inputDevs = devs.filter(d => d.k === 'pot' || d.k === 'lm35' || d.k === 'ldr' || d.k === 'sonar' || d.k === 'button')
  const pinUse = new Map<number, string[]>()
  devs.forEach(d => devPins(d).filter(p => p >= 0).forEach(p => pinUse.set(p, [...(pinUse.get(p) || []), d.label])))
  const clashes = [...pinUse].filter(([, l]) => l.length > 1)
  const steps = [
    ...refDevs.map(r => ({ text: `Connect ${/^[aeiou]/i.test(DEV_NAME[r.k]) ? 'an' : 'a'} ${DEV_NAME[r.k]} to ${pinList(r)}`, done: devs.some(d => samePins(d, r)) })),
    { text: 'Write the sketch and press Run Simulation', done: !!u && !err },
  ]

  const runBtn = <button className={`cm-run ${running ? 'eb-stop' : ''}`} onClick={runToggle}>{running ? <><Square size={15} fill="currentColor" /> Stop</> : <><Play size={16} fill="currentColor" /> {u && !u.done && progRef.current?.code === code ? 'Resume' : 'Run Simulation'}</>}</button>
  const errBox = err && (
    <div className="em-err" role="alert">
      <AlertTriangle size={15} />
      <div><b>{cerr ? 'Compilation error' : 'Simulation stopped'}{err.line ? ` · line ${err.line}` : ''}</b><span>{err.msg}</span></div>
    </div>
  )
  const inputsPanel = inputDevs.length > 0 && (
    <div className="eb-inputs">
      <div className="eb-sub">Inputs</div>
      {inputDevs.map(d => {
        if (d.k === 'button') {
          const on = (inputs[d.id] ?? 0) > 0
          return (
            <div key={d.id} className="eb-in">
              <span>{d.label} ({pinName(d.pin)})</span>
              <button className={`cl-btn cl-btn-sm em-hold ${on ? 'is-on' : ''}`} onPointerDown={e => { e.preventDefault(); press(d.id, 1) }} onPointerUp={() => press(d.id, 0)} onPointerLeave={() => on && press(d.id, 0)}
                onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && !on) press(d.id, 1) }} onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') press(d.id, 0) }}>{on ? 'Pressed' : 'Press (hold)'}</button>
            </div>
          )
        }
        const cfg = d.k === 'pot' ? { min: 0, max: 1023, step: 1, unit: '', name: 'Knob (ADC)' } : d.k === 'lm35' ? { min: -10, max: 100, step: 0.5, unit: ' °C', name: 'Temperature' } : d.k === 'ldr' ? { min: 0, max: 100, step: 1, unit: ' %', name: 'Light level' } : { min: 2, max: 300, step: 1, unit: ' cm', name: 'Distance' }
        const v = inputs[d.id] ?? cfg.min
        return (
          <label key={d.id} className="eb-in eb-in-r">
            <span>{d.label} · {cfg.name}<b>{v}{cfg.unit}</b></span>
            <input type="range" min={cfg.min} max={cfg.max} step={cfg.step} value={v} onChange={e => setInput(d.id, +e.target.value)} aria-label={`${d.label} ${cfg.name}`} />
          </label>
        )
      })}
    </div>
  )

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
                <div className="dl-tiles">
                  {items.map(it => {
                    const Ic = it.icon, onBoard = placing ? placing.k === it.k : bench.parts.some(p => p.k === it.k)
                    return (
                      <button key={it.k} className={`dl-tile ${it.k === 'uno' || onBoard ? 'is-used' : ''}`} style={{ ['--c' as string]: c.color }} onClick={() => libClick(it)}
                        title={`${it.desc}\n${it.k === 'uno' ? '' : c.id === 'inst' ? 'Click to open it in the results.' : 'Click, then click the breadboard to place it.'}`}>
                        <Ic size={20} className="eb-ti" /><span>{it.name}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </aside>
  )

  const selPart = bench.parts.find(p => p.id === sel)
  const selWire = bench.wires.find(w => `wire:${w.id}` === sel)
  const paramsPanel = (
    <aside className="cw-params">
      <div className="cw-panel-h dl-panel-h"><span><Settings2 size={15} /> Parameters</span></div>
      <div className="cw-params-body">
        {selPart ? (
          <>
            <div className="cw-selhead" style={{ ['--c' as string]: LIB.find(c => c.items.some(i => i.k === selPart.k))?.color }}><i /><b>{selPart.label}</b><button onClick={() => setSel(null)} title="Back to the simulation settings">All</button></div>
            <p className="cw-desc">{LIB.flatMap(c => c.items).find(i => i.k === selPart.k)?.desc}</p>
            <label className="cl-field"><span>Label</span><input className="eb-text" value={selPart.label} maxLength={14} onChange={e => patchPart(selPart.id, { label: e.target.value })} /></label>
            {selPart.k === 'resistor' && <label className="cl-field"><span>Resistance</span><select value={selPart.ohms} onChange={e => patchPart(selPart.id, { ohms: +e.target.value })}>{OHMS.map(o => <option key={o} value={o}>{fmtEng(o, 'Ω')}</option>)}</select></label>}
            {selPart.k === 'led' && <label className="cl-field"><span>Colour</span><select value={selPart.color} onChange={e => patchPart(selPart.id, { color: e.target.value })}>{LED_COLORS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>}
            <table className="er-table bb-conn"><thead><tr><th>Pin</th><th>Connected to</th></tr></thead><tbody>
              {connectionsOf(bench, boardRef.current, selPart).map((c, i) => <tr key={i} className={c.to === 'nothing' ? 'is-open' : ''}><td>{c.pin}</td><td>{c.to}</td></tr>)}
            </tbody></table>
            <div className="eb-runrow">
              {SPEC[selPart.k].rotates && <button className="cl-btn cl-btn-sm" onClick={rotate}><RotateCw size={13} /> Rotate</button>}
              <button className="cl-btn cl-btn-sm cl-btn-danger" onClick={removeSel}><Trash2 size={13} /> Remove</button>
            </div>
          </>
        ) : selWire ? (
          <>
            <div className="cw-selhead" style={{ ['--c' as string]: selWire.color }}><i /><b>Jumper wire</b><button onClick={() => setSel(null)} title="Back to the simulation settings">All</button></div>
            <div className="eb-runrow"><button className="cl-btn cl-btn-sm cl-btn-danger" onClick={removeSel}><Trash2 size={13} /> Remove wire</button></div>
          </>
        ) : (
          <>
            {inputsPanel}
            <label className="cl-field"><span>Simulation speed</span><select value={speed} onChange={e => setSpeed(+e.target.value)}>{SPEEDS.map(s => <option key={s} value={s}>{s}× real time</option>)}</select></label>
            <label className="cl-field"><span>Logic analyzer window</span><select value={win} onChange={e => setWin(+e.target.value)}>{[1, 2, 5, 10, 20].map(s => <option key={s} value={s}>last {s} s</option>)}</select></label>
            {devs.some(d => d.k === 'buzzer') && <label className="eb-check"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> Play the buzzer sound</label>}
            {!bench.parts.length && <p className="cm-muted">The board is empty: pick parts from the library, place them on the breadboard and join them with wires.</p>}
          </>
        )}
        {clashes.length > 0 && <div className="cl-msg"><AlertTriangle size={14} /><div>{clashes.map(([p, l]) => `${pinName(p)} is shared by ${l.join(' and ')}`).join('; ')}.</div></div>}
        {noticesRef.current.size > 0 && <div className="cl-msg"><AlertTriangle size={14} /><div>{[...noticesRef.current].map(n => <div key={n}>{n}</div>)}</div></div>}
        {runBtn}
        <div className="eb-runrow">
          {running && progRef.current && progRef.current.code !== code
            ? <button className="cl-btn cl-btn-sm cl-btn-primary" onClick={() => start(true)} title="Compile the edited code and restart the board"><Check size={14} /> Upload changes</button>
            : <button className="cl-btn cl-btn-sm" onClick={reset} disabled={!u} title="Restart the sketch from setup()"><RotateCcw size={14} /> Reset board</button>}
          <button className="cl-btn cl-btn-sm" onClick={() => { verify(); setRtab('code') }} title="Compile without running"><Check size={14} /> Verify</button>
        </div>
        <div className="cw-steps">
          <button className="cw-steps-h" onClick={() => setStepsOpen(o => !o)}><ListChecks size={14} /> Setup checklist <small>{steps.filter(s => s.done).length}/{steps.length}</small>{stepsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
          {stepsOpen && <ul>{steps.map((s, i) => <li key={i} className={s.done ? 'is-done' : ''}>{s.done ? <CheckCircle2 size={13} /> : <Circle size={13} />}{s.text}</li>)}</ul>}
        </div>
      </div>
    </aside>
  )

  const zi = ZOOMS.indexOf(zoom)
  const canvas = (
    <div className="cw-canvas">
      <div className="cw-canvas-h">
        <b><i className={`eb-dot ${running ? 'is-on' : ''}`} />{exp?.short || 'Arduino'} Setup</b>
        <div className="cw-toolbar" role="toolbar" aria-label="Board tools">
          <button className="cw-tool" onClick={runToggle} title={running ? 'Stop' : 'Run'}>{running ? <Square size={14} /> : <Play size={15} />}</button>
          <button className="cw-tool" onClick={reset} disabled={!u} title="Reset the board"><RotateCcw size={15} /></button>
          <button className="cw-tool" onClick={rotate} disabled={!(selPart && SPEC[selPart.k].rotates) && !placing} title="Rotate (R)"><RotateCw size={15} /></button>
          <button className="cw-tool" onClick={removeSel} disabled={!sel} title="Remove the selected part or wire (Del)"><Trash2 size={15} /></button>
          <button className="cw-tool" onClick={undo} disabled={!past.current.length} title="Undo (Ctrl+Z)"><Undo2 size={15} /></button>
          <i />
          <button className="cw-tool" onClick={() => setZoom(ZOOMS[Math.max(0, zi - 1)])} disabled={zi <= 0} title="Zoom out"><ZoomOut size={15} /></button>
          <span className="cw-zoom">{Math.round(zoom * 100)}%</span>
          <button className="cw-tool" onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, zi + 1)])} disabled={zi >= ZOOMS.length - 1} title="Zoom in"><ZoomIn size={15} /></button>
          <button className="cw-tool" onClick={() => setZoom(1)} title="Fit to view"><Scan size={15} /></button>
        </div>
        <div className="cw-canvas-acts">
          {!libOpen && <button className="cl-btn cl-btn-sm" onClick={() => setLibOpen(true)}><LayoutGrid size={13} /> Components</button>}
          <button className="cl-btn cl-btn-sm" onClick={loadReference} title="Wire the board exactly as the experiment needs"><RotateCcw size={13} /> Reference wiring</button>
          <button className="cl-btn cl-btn-sm" onClick={clearBoard} title="Remove all devices and wire the board yourself"><Eraser size={13} /> Practice (clear)</button>
        </div>
      </div>
      <div className="eb-stage">
        <div className="eb-zoom" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
          <BenchView bench={bench} board={boardRef.current} u={u} running={running} inputs={inputs} faults={damage} heat={id => monitorRef.current?.heat(id) ?? 0}
            sel={sel} onSel={setSel} placing={placing} onPlaced={() => setPlacing(null)} onCommit={changeBench} onPress={press} onSay={setSay} />
        </div>
        {say ? <div className="eb-empty is-warn" role="status">{say}</div> : !bench.parts.length && !placing && <div className="eb-empty">Pick a part from the Components Library and click the breadboard to place it. Click a hole or an Arduino pin, then another one, to add a wire.</div>}
      </div>
    </div>
  )

  const pinRows = Array.from({ length: 20 }, (_, p) => p).filter(p => (u && (u.mode[p] || u.hist[p].length)) || devLabel(p))
  const lead = timed.find(s => devOfPin(s.pin)) || timed[0]
  const chips: [string, string][] = [
    ['Board', 'Arduino Uno'],
    ['Devices', devs.length ? `${devs.length} on ${pinUse.size} pin${pinUse.size === 1 ? '' : 's'}` : 'none'],
    ['Sim time', u ? fmtT(u.us) : '—'],
    ...(lead ? [[`${pinName(lead.pin)} frequency`, `${(1e6 / lead.period!).toFixed(3)} Hz`], [`${pinName(lead.pin)} duty`, `${(lead.duty! * 100).toFixed(1)} %`]] as [string, string][]
      : [['Flash used', built ? `${built.bytes.toLocaleString()} B (${Math.round((built.bytes / 32256) * 100)} %)` : '—']] as [string, string][]),
  ]
  const okChip = !err && !!u
  const resultsPanel = (
    <section className="cw-results">
      <div ref={faultRef}><FaultPanel faults={Object.values(damage)} onRepair={repair} /></div>
      <div className="cw-results-h">
        <b><Activity size={15} /> Simulation Results</b>
        <div className="cw-rtabs dl-rtabs" role="tablist">
          {RTABS.map(([k, l]) => <button key={k} role="tab" aria-selected={rtab === k} className={rtab === k ? 'is-on' : ''} onClick={() => setRtab(k)}>{l}{k === 'serial' && u && u.Serial.baud ? <small className="em-tab-n">{serialLines.length - 1}</small> : null}</button>)}
        </div>
        <button className="cl-btn cl-btn-sm" onClick={exportNow} title={rtab === 'code' ? 'Download the sketch (.ino)' : rtab === 'serial' ? 'Download the serial log' : 'Download the pin measurements (CSV)'}><Download size={14} /> Export</button>
      </div>
      {rtab !== 'code' && errBox}
      {rtab === 'code' && (
        <div className="eb-code">
          <div className="em-codebar">
            <button className="cl-btn cl-btn-sm" onClick={verify} title="Compile without running"><Check size={14} /> Verify</button>
            <button className="cl-btn cl-btn-sm cl-btn-run" onClick={() => start(true)}><Play size={14} /> Upload &amp; Run</button>
            <span className="em-grow" />
            {exp && code !== exp.code && <button className="cl-btn cl-btn-sm" onClick={() => { if (window.confirm('Replace your code with the original example?')) editCode(exp.code) }}><RotateCcw size={14} /> Restore example</button>}
            <button className="cl-btn cl-btn-sm" onClick={() => copy('code', code)}>{copied === 'code' ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied === 'code' ? 'Copied' : 'Copy'}</button>
          </div>
          <CodeEditor value={code} onChange={editCode} errLine={err?.line} height={380} />
          <div className={`em-console ${err ? 'is-err' : ''}`}>
            {cerr ? <><b>Compilation error{cerr.line ? ` (line ${cerr.line})` : ''}:</b> {cerr.msg}</>
              : u?.error ? <><b>Runtime error (line {u.error.line}):</b> {u.error.msg}</>
                : built && built.code === code ? <>Done compiling. Sketch uses about {built.bytes.toLocaleString()} bytes ({Math.round((built.bytes / 32256) * 100)}%) of program storage space; global variables use about {built.globals} bytes of dynamic memory.</>
                  : <>Press <b>Verify</b> to compile, or <b>Run Simulation</b> to run the sketch on the simulated Uno. Supported: the Arduino core, Serial, String, LiquidCrystal and Servo.</>}
            {u?.warns.map(w => <div key={w} className="em-warn"><AlertTriangle size={13} /> {w}</div>)}
          </div>
        </div>
      )}
      {rtab === 'serial' && (
        <div className="em-serialpage">
          <div className="em-codebar">
            <span className="em-clock">{u?.Serial.baud ? `${u.Serial.baud} baud` : 'Serial.begin() not called yet'}</span>
            <span className="em-grow" />
            <label className="em-check"><input type="checkbox" checked={autoScroll} onChange={e => setAutoScroll(e.target.checked)} /> Autoscroll</label>
            <button className="cl-btn cl-btn-sm" onClick={() => { if (u) { u.serialText = ''; setFrame(f => f + 1) } }}><Trash2 size={14} /> Clear</button>
          </div>
          <form className="em-send" onSubmit={e => { e.preventDefault(); send() }}>
            <input value={sendText} onChange={e => setSendText(e.target.value)} placeholder={running ? 'Type a message and press Enter to send it to the Arduino' : 'Run the simulation to send data'} disabled={!running} aria-label="Serial input" />
            <select value={lineEnd} onChange={e => setLineEnd(e.target.value as '\n' | '' | '\r\n')} aria-label="Line ending"><option value="">No line ending</option><option value={'\n'}>Newline</option><option value={'\r\n'}>Both NL &amp; CR</option></select>
            <button className="cl-btn cl-btn-primary" type="submit" disabled={!running}><Send size={14} /> Send</button>
          </form>
          <pre className="em-serial eb-serial" ref={serialRef}>{u?.serialText || (u ? '' : 'The Serial Monitor shows what the sketch prints with Serial.print() / Serial.println().')}</pre>
        </div>
      )}
      {rtab === 'logic' && <div className="cm-box"><div className="cm-box-h"><b>Logic analyzer</b><span className="cm-muted">digital pins, last {win} s (PWM shown as level)</span><span className="em-grow" /><span className="em-clock">{u ? <>t = {fmtT(u.us)} · loop() × {u.loops.toLocaleString()}</> : 'Not running'}</span></div><Analyzer u={u} hw={hw} win={win} /></div>}
      {rtab === 'pins' && (
        <table className="er-table em-pins">
          <thead><tr><th>Pin</th><th>Mode</th><th>Level</th><th>Connected to</th></tr></thead>
          <tbody>
            {pinRows.map(p => {
              const lv = u ? (u.mode[p] === 1 ? u.level(p) : p >= 14 ? -1 : u.readLevel(p)) : 0
              return <tr key={p}><td>{pinName(p)}{PWM_PINS.includes(p) ? '~' : ''}</td><td>{u ? u.pinMode(p) : '—'}</td>
                <td>{!u ? '—' : p >= 14 && u.mode[p] !== 1 ? `${u.adc(p)} (ADC)` : lv > 0 && lv < 1 ? `PWM ${Math.round(lv * 255)} (${Math.round(lv * 100)} %)` : lv ? <span className="em-hi">HIGH</span> : 'LOW'}</td>
                <td>{devLabel(p) || '—'}</td></tr>
            })}
            {!pinRows.length && <tr><td colSpan={4} className="cm-muted">No pins in use yet.</td></tr>}
          </tbody>
        </table>
      )}
      {rtab === 'meas' && (
        <div className="cw-meas">
          {measures.length ? <ul className="em-meas">{measures.map(m => <li key={m}>{m}</li>)}</ul> : <p className="cm-muted">Period and duty cycle appear here once a pin has switched a few times.</p>}
          {u && u.lcds[0] && <><div className="cm-box-h" style={{ marginTop: 10 }}><b>LCD</b></div><pre className="em-lcdtxt">{u.lcds[0].text().join('\n')}</pre></>}
          {u && u.servos.map(s => <p key={s.pin} className="cm-muted">Servo on {pinName(s.pin)}: {s.angle}°</p>)}
          {u?.warns.map(w => <div key={w} className="em-warn"><AlertTriangle size={13} /> {w}</div>)}
        </div>
      )}
      <div className="dl-info">
        {chips.map(([k, v]) => <div key={k}><Activity size={18} /><span><small>{k}</small><b>{v}</b></span></div>)}
        <div className={okChip ? 'is-hl' : ''}>{okChip ? <CheckCircle2 size={22} /> : <AlertTriangle size={20} />}<span><small>Status</small><b>{cerr ? 'Compile error' : u?.error ? 'Runtime error' : u ? (running ? 'Running ✓' : 'Ran OK') : 'Not run yet'}</b></span></div>
      </div>
    </section>
  )

  return (
    <div ref={rootRef} className={`cl cm cw dl eb ${full ? 'is-full' : ''}`}>
      <div className="cl-head">
        <div className="cl-title">{icon}<h3>{title}</h3><span className={`cl-live ${running ? 'is-on' : ''} ${err ? 'is-err' : ''}`}><i />{status}</span></div>
        <div className="cl-actions">{actions}<button className="cl-btn cl-btn-icon" onClick={() => setFull(f => !f)} title="Full screen">{full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button></div>
      </div>
      <div className="cw-body">
        <div className="cw-top">
          <div className="cw-expmenu" ref={menuRef}>
            <button className="cw-expbtn" onClick={() => setMenu(m => !m)} aria-expanded={menu}>Experiments <small>{EMB_EXPERIMENTS.length}</small><ChevronDown size={15} /></button>
            {menu && (
              <div className="cw-menu" role="menu">
                {EMB_EXPERIMENTS.map(e => <button key={e.id} role="menuitem" className={e.id === experimentId ? 'is-on' : ''} onClick={() => { setMenu(false); if (e.id !== experimentId) onPick?.(e.id) }}><b>{e.title}</b><span>{e.level} · {e.minutes} min</span></button>)}
              </div>
            )}
          </div>
          <div className="cw-chips">
            {EMB_EXPERIMENTS.map(e => { const Ic = EXP_ICON[e.id] || Cpu; return <button key={e.id} className={`cw-chip ${e.id === experimentId ? 'is-on' : ''}`} onClick={() => e.id !== experimentId && onPick?.(e.id)} title={e.aim}><Ic size={13} /> {e.short.replace(' (Arduino)', '')}</button> })}
          </div>
        </div>
        <div className="cm-tabs cw-tabs dl-tabs" role="tablist">
          {TABS.map(([t, l, Ic]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}><Ic size={15} />{l}</button>)}
        </div>

        {tab === 'simulation' && (
          <div className={`cw-grid ${libOpen ? '' : 'no-lib'}`}>
            {libOpen && library}
            {canvas}
            {paramsPanel}
            {resultsPanel}
          </div>
        )}
        {tab === 'theory' && (
          <div className="cm-pane"><div className="cm-doc">
            <h4>{exp?.title || 'Embedded systems'}</h4>
            {exp && <><h5>Aim</h5><p>{exp.aim}</p><h5>Theory</h5><p>{exp.theory}</p></>}
            <h5>The Arduino Uno</h5>
            <p>The Uno is built around the ATmega328P (16 MHz, 32 KB flash, 2 KB RAM). Pins D0–D13 are digital I/O (D0/D1 are the serial port; D3, D5, D6, D9, D10 and D11 support PWM with analogWrite()), and A0–A5 are 10-bit analog inputs (0–1023 for 0–5 V). setup() runs once after reset, then loop() repeats for ever.</p>
            <h5>Devices in this setup</h5>
            <ul>{refDevs.map(d => <li key={d.id}><b>{d.label}</b> ({DEV_NAME[d.k]}) — {pinList(d)}</li>)}</ul>
          </div></div>
        )}
        {tab === 'procedure' && (
          <div className="cm-pane"><div className="cm-doc">
            {exp ? (
              <>
                <h5>Apparatus</h5><p>{exp.apparatus.join(' · ')} — simulated in the ECE Virtual Lab.</p>
                <h5>Wire the board</h5>
                <ul className="cw-steplist">{steps.map((s, i) => <li key={i} className={s.done ? 'is-done' : ''}>{s.done ? <CheckCircle2 size={14} /> : <Circle size={14} />}{s.text}</li>)}</ul>
                <p className="cm-muted"><Info size={12} /> On the Simulation tab, <b>Practice (clear)</b> empties the breadboard so you can wire the board yourself; <b>Reference wiring</b> wires the experiment for you. A wrong connection can burn a part: read the fault, correct the wiring and press <b>Repair &amp; Retry</b>.</p>
                <h5>Procedure</h5><ol>{exp.procedure.map((x, i) => <li key={i}>{x}</li>)}</ol>
                <h5>Expected observations</h5><ul>{exp.observe.map((x, i) => <li key={i}>{x}</li>)}</ul>
                <p className="cm-muted">Approx. {exp.minutes} min · {exp.level}</p>
              </>
            ) : <p className="cm-muted">Pick an experiment to see its procedure.</p>}
          </div></div>
        )}
        {tab === 'observation' && (
          <div className="cm-pane"><div className="cm-doc cw-obs">
            <h5>Observation table</h5>
            {rows.length ? (
              <>
                <p className="cm-muted">Read each value from the board, the Logic Analyzer or the Serial Monitor and type it in the <b>Observed</b> column. The error is calculated against the simulated value.</p>
                <table className="er-table cw-obs-t">
                  <thead><tr><th>#</th><th>Quantity</th><th>Simulated</th><th>Observed</th><th>Error</th></tr></thead>
                  <tbody>{rows.map((r, i) => {
                    const e = pctErr(r.v, obs[r.q] || '')
                    return <tr key={r.q}><td>{i + 1}</td><td>{r.q}</td><td>{r.show}</td><td><input value={obs[r.q] || ''} placeholder={r.unit || 'value'} onChange={ev => setObservation(r.q, ev.target.value)} /></td><td className={e == null ? '' : e <= 5 ? 'is-ok' : 'is-bad'}>{e == null ? '—' : `${e.toFixed(1)} %`}</td></tr>
                  })}</tbody>
                </table>
              </>
            ) : <p className="cm-muted">Run the simulation for a few seconds: pin timings, ADC readings and servo angles appear here as soon as they are measured.</p>}
            {exp?.observe.length ? <><h5>Verify against</h5><ul className="cm-check">{exp.observe.map((x, i) => <li key={i}><CheckCircle2 size={14} />{x}</li>)}</ul></> : null}
          </div></div>
        )}
        {tab === 'report' && (
          <div className="cm-pane"><div className="cm-doc">
            <div className="cm-report-h"><h5>Lab report</h5>
              <div><button className="cl-btn cl-btn-sm" onClick={() => copy('report', report)}>{copied === 'report' ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied === 'report' ? 'Copied' : 'Copy'}</button>
                <button className="cl-btn cl-btn-sm" onClick={() => download(`${(exp?.short || 'embedded').replace(/[^\w]+/g, '-').toLowerCase()}-report.txt`, report)}><Download size={14} /> Download</button></div>
            </div>
            <pre className="cm-report">{report}</pre>
            <p className="cm-muted">Use <b>Submit Experiment</b> above to submit the program and these observations to your faculty.</p>
          </div></div>
        )}
      </div>
    </div>
  )
})
EmbeddedLab.displayName = 'EmbeddedLab'
export default EmbeddedLab
