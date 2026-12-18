/* ECE Virtual Labs → Embedded Systems Lab: a practice workbench. The student picks an experiment, wires devices to a
   simulated Arduino Uno from the Components Library (or loads the reference wiring), writes the sketch and runs it.
   Results: code + compiler output, Serial Monitor, logic analyzer, pin states and measurements, plus an Observation
   table and a lab report. The sketch is compiled and run in the browser (./embedded/arduino.ts). */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Maximize2, Minimize2, AlertTriangle, Play, Square, RotateCcw, Lightbulb, TrafficCone, Monitor, Thermometer, Cable, Timer, MousePointerClick, SunDim,
  Gauge, Hash, Palette, Music, RotateCw, Radar, Lamp, Copy, Download, CheckCircle2, Send, Trash2, Check, ChevronDown, ChevronRight, Cpu,
  Search, X, Settings2, BookOpen, ListOrdered, ClipboardList, FileText, ListChecks, Circle, Info, Eraser, LayoutGrid, Activity, Terminal, Table, ZoomIn, ZoomOut, Scan,
} from 'lucide-react'
import { compile, Uno, pinStats, pinName, PWM_PINS, type Dev, type Hardware, type Inputs, type Program } from './embedded/arduino'
import { EMB_EXPERIMENTS, DEFAULT_INPUTS, hardwareOf, type EmbExperiment, type EmbeddedParams } from './embedded/experiments'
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

/* ─────────────────────────── board drawing ─────────────────────────── */

const BX = 20, BY = 118, BW = 362, BH = 238
const H1 = ['SCL', 'SDA', 'AREF', 'GND', '13', '12', '~11', '~10', '~9', '8']
const H2 = ['7', '~6', '~5', '4', '~3', '2', 'TX 1', 'RX 0']
const P1 = ['IOREF', 'RESET', '3.3V', '5V', 'GND', 'GND', 'Vin']
const AN = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5']
const topX = (k: number) => BX + 112 + k * 13
const topX2 = (k: number) => BX + 252 + k * 13
const botX = (k: number) => BX + 150 + k * 13
const anX = (k: number) => BX + 262 + k * 13
const TOP_Y = BY + 15, BOT_Y = BY + BH - 15
/** header position of an Arduino pin */
const pinXY = (p: number): [number, number] => (p >= 14 ? [anX(p - 14), BOT_Y] : p >= 8 ? [topX(13 - p + 4), TOP_Y] : [topX2(7 - p), TOP_Y])

type Snap = { level: (p: number) => number; tone: { pin: number; f: number } | null; servo: (p: number) => number | null; lcd: { rows: string[]; on: boolean; light: boolean; begun: boolean } | null; l13: number; tx: boolean; rx: boolean; on: boolean }
const OFF: Snap = { level: () => 0, tone: null, servo: () => null, lcd: null, l13: 0, tx: false, rx: false, on: false }

type Placed = { d: Dev; x: number; w: number; bottom: boolean; pins: { pin: number; x: number; y: number }[] }
const DEV_W: Record<Dev['k'], number> = { led: 46, rgb: 56, traffic: 60, button: 58, pot: 64, lm35: 58, ldr: 58, buzzer: 64, servo: 112, lcd: 262, seg7: 76, sonar: 124 }
const DEV_TOP = 214, DEV_BOT = 352

function layout(devs: Dev[]): Placed[] {
  const total = devs.reduce((s, d) => s + DEV_W[d.k], 0)
  const span = 380
  const gap = devs.length > 1 ? Math.min(40, Math.max(10, (span - total) / (devs.length - 1))) : 0
  let x = 440 + Math.max(0, (span - total - gap * (devs.length - 1)) / 2)
  return devs.map(d => {
    const w = DEV_W[d.k]
    const cx = x + w / 2
    x += w + gap
    const bottom = d.k === 'pot' || d.k === 'lm35' || d.k === 'ldr'
    let pins: Placed['pins'] = []
    if (d.k === 'led' || d.k === 'button' || d.k === 'buzzer' || d.k === 'servo') pins = [{ pin: d.pin, x: cx, y: DEV_TOP }]
    else if (bottom) pins = [{ pin: (d as { pin: number }).pin, x: cx, y: DEV_BOT }]
    else if (d.k === 'rgb') pins = [{ pin: d.r, x: cx - 14, y: DEV_TOP }, { pin: d.g, x: cx, y: DEV_TOP }, { pin: d.b, x: cx + 14, y: DEV_TOP }]
    else if (d.k === 'traffic') pins = [{ pin: d.r, x: cx - 14, y: DEV_TOP }, { pin: d.y, x: cx, y: DEV_TOP }, { pin: d.g, x: cx + 14, y: DEV_TOP }]
    else if (d.k === 'lcd') pins = d.pins.map((p, k) => ({ pin: p, x: cx - 60 + k * 24, y: DEV_TOP }))
    else if (d.k === 'seg7') pins = d.pins.map((p, k) => ({ pin: p, x: cx - 27 + k * 9, y: DEV_TOP }))
    else if (d.k === 'sonar') pins = [{ pin: d.trig, x: cx - 8, y: DEV_TOP }, { pin: d.echo, x: cx + 8, y: DEV_TOP }]
    return { d, x: cx, w, bottom, pins }
  })
}

const Glow = ({ id, color }: { id: string; color: string }) => (
  <filter id={id} x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="5" /><feColorMatrix type="matrix" values={`0 0 0 0 ${parseInt(color.slice(1, 3), 16) / 255} 0 0 0 0 ${parseInt(color.slice(3, 5), 16) / 255} 0 0 0 0 ${parseInt(color.slice(5, 7), 16) / 255} 0 0 0 1 0`} /></filter>
)

const SEG_PATHS = ['M8 4 h28 l-4 6 h-20 z', 'M38 6 v30 l-5 -3 v-24 z', 'M38 42 v30 l-5 -4 v-24 z', 'M8 76 h28 l-4 -6 h-20 z', 'M6 42 v30 l5 -4 v-24 z', 'M6 6 v30 l5 -3 v-24 z', 'M9 39 h26 l-4 4 h-18 z']

function DeviceView({ p, s, inputs, onPress }: { p: Placed; s: Snap; inputs: Inputs; onPress: (id: string, v: number) => void }) {
  const { d, x } = p
  const label = <text x={x} y={d.k === 'lcd' ? DEV_TOP + 104 : p.bottom ? DEV_TOP + 30 : DEV_TOP + 112} className="em-dev-l" textAnchor="middle">{d.label}</text>
  switch (d.k) {
    case 'led': {
      const lv = s.level(d.pin)
      return (
        <g>
          <rect x={x - 3} y={DEV_TOP} width={6} height={22} rx={2} fill="#d6c3a0" /><rect x={x - 3} y={DEV_TOP + 6} width={6} height={2} fill="#7c2d12" /><rect x={x - 3} y={DEV_TOP + 11} width={6} height={2} fill="#7c2d12" /><rect x={x - 3} y={DEV_TOP + 15} width={6} height={2} fill="#a16207" />
          <line x1={x} y1={DEV_TOP + 22} x2={x} y2={DEV_TOP + 34} className="em-leg" />
          {lv > 0 && <circle cx={x} cy={DEV_TOP + 46} r={16} fill={d.color} opacity={0.35 + 0.5 * lv} filter={`url(#glow-${d.id})`} />}
          <path d={`M${x - 10} ${DEV_TOP + 58} v-12 a10 10 0 0 1 20 0 v12 z`} fill={d.color} opacity={0.3 + 0.7 * lv} stroke={d.color} strokeWidth={1.2} />
          <rect x={x - 12} y={DEV_TOP + 57} width={24} height={4} rx={1} fill={d.color} opacity={0.5} />
          <line x1={x - 4} y1={DEV_TOP + 61} x2={x - 4} y2={DEV_TOP + 84} className="em-leg" /><line x1={x + 4} y1={DEV_TOP + 61} x2={x + 4} y2={DEV_TOP + 176} className="em-gnd" />
          <defs><Glow id={`glow-${d.id}`} color={d.color.length === 7 ? d.color : '#ffffff'} /></defs>
          {label}
        </g>
      )
    }
    case 'rgb': {
      const r = s.level(d.r), g = s.level(d.g), b = s.level(d.b)
      const col = `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`
      const any = Math.max(r, g, b)
      return (
        <g>
          {[-14, 0, 14].map((o, k) => <line key={k} x1={x + o} y1={DEV_TOP} x2={x + o * 0.4} y2={DEV_TOP + 30} stroke={['#ef4444', '#22c55e', '#3b82f6'][k]} strokeWidth={2} />)}
          {any > 0 && <circle cx={x} cy={DEV_TOP + 46} r={20} fill={col} opacity={0.55} filter="url(#glow-white)" />}
          <path d={`M${x - 13} ${DEV_TOP + 62} v-16 a13 13 0 0 1 26 0 v16 z`} fill={any > 0 ? col : '#e2e8f0'} opacity={any > 0 ? 0.95 : 0.35} stroke="#cbd5e1" />
          <line x1={x + 6} y1={DEV_TOP + 62} x2={x + 6} y2={DEV_TOP + 176} className="em-gnd" />
          {label}
        </g>
      )
    }
    case 'traffic': {
      const lv = [s.level(d.r), s.level(d.y), s.level(d.g)]
      const cols = ['#ef4444', '#facc15', '#22c55e']
      return (
        <g>
          {[-14, 0, 14].map((o, k) => <line key={k} x1={x + o} y1={DEV_TOP} x2={x + o} y2={DEV_TOP + 12} className="em-leg" />)}
          <rect x={x - 24} y={DEV_TOP + 12} width={48} height={118} rx={10} fill="#111827" stroke="#374151" />
          {cols.map((c, k) => (
            <g key={k}>
              {lv[k] > 0 && <circle cx={x} cy={DEV_TOP + 36 + k * 36} r={17} fill={c} opacity={0.6} filter={`url(#glow-tl${k})`} />}
              <circle cx={x} cy={DEV_TOP + 36 + k * 36} r={13} fill={c} opacity={0.18 + 0.82 * lv[k]} stroke="#000" />
              <defs><Glow id={`glow-tl${k}`} color={c} /></defs>
            </g>
          ))}
          <line x1={x} y1={DEV_TOP + 130} x2={x} y2={DEV_TOP + 176} className="em-gnd" />
          <text x={x} y={DEV_TOP + 148} className="em-dev-l" textAnchor="middle">{d.label}</text>
        </g>
      )
    }
    case 'button': {
      const on = (inputs[d.id] ?? 0) > 0
      const down = (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); onPress(d.id, 1) }
      return (
        <g className="em-btn" onPointerDown={down} onPointerUp={() => onPress(d.id, 0)} onPointerCancel={() => onPress(d.id, 0)} role="button" aria-label={`${d.label} (hold to press)`}>
          <line x1={x} y1={DEV_TOP} x2={x} y2={DEV_TOP + 26} className="em-leg" />
          <rect x={x - 19} y={DEV_TOP + 26} width={38} height={38} rx={4} fill="#1f2937" stroke="#4b5563" />
          {[[-15, 30], [11, 30], [-15, 56], [11, 56]].map(([dx, dy], k) => <circle key={k} cx={x + dx + 2} cy={DEV_TOP + dy} r={1.6} fill="#6b7280" />)}
          <circle cx={x} cy={DEV_TOP + 45} r={on ? 10 : 12} fill={on ? '#b91c1c' : '#ef4444'} stroke="#7f1d1d" strokeWidth={on ? 3 : 1} />
          <line x1={x} y1={DEV_TOP + 64} x2={x} y2={DEV_TOP + 176} className="em-gnd" />
          <text x={x} y={DEV_TOP + 84} className="em-dev-l" textAnchor="middle">{d.label}{on ? ' · pressed' : ''}</text>
        </g>
      )
    }
    case 'pot': {
      const v = inputs[d.id] ?? 512
      const ang = -135 + (v / 1023) * 270
      return (
        <g>
          <rect x={x - 22} y={DEV_BOT - 76} width={44} height={44} rx={5} fill="#1d4ed8" stroke="#1e3a8a" />
          <circle cx={x} cy={DEV_BOT - 54} r={14} fill="#e5e7eb" stroke="#9ca3af" />
          <line x1={x} y1={DEV_BOT - 54} x2={x + 12 * Math.sin((ang * Math.PI) / 180)} y2={DEV_BOT - 54 - 12 * Math.cos((ang * Math.PI) / 180)} stroke="#111827" strokeWidth={3} strokeLinecap="round" />
          {[-12, 0, 12].map((o, k) => <line key={k} x1={x + o} y1={DEV_BOT - 32} x2={x + o} y2={DEV_BOT} className={k === 1 ? 'em-leg' : 'em-leg dim'} />)}
          <text x={x} y={DEV_BOT - 84} className="em-dev-l" textAnchor="middle">{d.label} · {v}</text>
        </g>
      )
    }
    case 'lm35': {
      const v = inputs[d.id] ?? 25
      return (
        <g>
          <path d={`M${x - 14} ${DEV_BOT - 34} v-22 a14 12 0 0 1 28 0 v22 z`} fill="#111827" stroke="#4b5563" />
          <text x={x} y={DEV_BOT - 42} className="em-chip-t" textAnchor="middle">LM35</text>
          {[-8, 0, 8].map((o, k) => <line key={k} x1={x + o} y1={DEV_BOT - 34} x2={x + o} y2={DEV_BOT} className={k === 1 ? 'em-leg' : 'em-leg dim'} />)}
          <text x={x} y={DEV_BOT - 76} className="em-dev-l" textAnchor="middle">{d.label} · {v.toFixed(1)} °C</text>
        </g>
      )
    }
    case 'ldr': {
      const v = inputs[d.id] ?? 70
      return (
        <g>
          <circle cx={x} cy={DEV_BOT - 52} r={15} fill="#f59e0b" stroke="#b45309" />
          <path d={`M${x - 9} ${DEV_BOT - 58} h14 v4 h-14 v4 h14 v4 h-14`} fill="none" stroke="#7c2d12" strokeWidth={1.6} />
          <circle cx={x} cy={DEV_BOT - 52} r={22} fill="#fde68a" opacity={v / 400} />
          <line x1={x} y1={DEV_BOT - 37} x2={x} y2={DEV_BOT} className="em-leg" />
          <text x={x} y={DEV_BOT - 78} className="em-dev-l" textAnchor="middle">{d.label} · light {Math.round(v)} %</text>
        </g>
      )
    }
    case 'buzzer': {
      const on = s.tone && s.tone.pin === d.pin
      return (
        <g>
          <line x1={x} y1={DEV_TOP} x2={x} y2={DEV_TOP + 24} className="em-leg" />
          <circle cx={x} cy={DEV_TOP + 48} r={22} fill="#111827" stroke="#4b5563" />
          <circle cx={x} cy={DEV_TOP + 48} r={5} fill="#374151" />
          <text x={x + 10} y={DEV_TOP + 34} className="em-chip-t">+</text>
          {on && [0, 1, 2].map(k => <path key={k} d={`M${x + 28 + k * 7} ${DEV_TOP + 34 - k * 4} q8 ${14 + k * 4} 0 ${28 + k * 8}`} fill="none" stroke="#facc15" strokeWidth={1.8} opacity={1 - k * 0.25} />)}
          <line x1={x} y1={DEV_TOP + 70} x2={x} y2={DEV_TOP + 176} className="em-gnd" />
          <text x={x} y={DEV_TOP + 88} className="em-dev-l" textAnchor="middle">{d.label}{on ? ` · ${s.tone!.f} Hz` : ''}</text>
        </g>
      )
    }
    case 'servo': {
      const a = s.servo(d.pin) ?? 90
      const hx = x - 26, hy = DEV_TOP + 52
      const rad = ((180 - a) * Math.PI) / 180
      return (
        <g>
          <line x1={x} y1={DEV_TOP} x2={x} y2={DEV_TOP + 22} className="em-leg" />
          <rect x={x - 52} y={DEV_TOP + 28} width={104} height={48} rx={6} fill="#2563eb" stroke="#1e40af" />
          <rect x={x - 62} y={DEV_TOP + 44} width={124} height={14} rx={3} fill="#1d4ed8" stroke="#1e40af" />
          <text x={x + 18} y={DEV_TOP + 56} className="em-chip-t" textAnchor="middle">SG90</text>
          <circle cx={hx} cy={hy} r={10} fill="#f8fafc" />
          <path d={`M${hx} ${hy} L${hx + 34 * Math.cos(rad)} ${hy - 34 * Math.sin(rad)}`} stroke="#f8fafc" strokeWidth={8} strokeLinecap="round" />
          <circle cx={hx} cy={hy} r={3} fill="#94a3b8" />
          <text x={x} y={DEV_TOP + 98} className="em-dev-l" textAnchor="middle">{d.label} · {a}°</text>
        </g>
      )
    }
    case 'lcd': {
      const L = s.lcd
      const rows = L ? L.rows : ['', '']
      const lit = L ? L.on && L.light : false
      const w = 250, x0 = x - w / 2
      return (
        <g>
          {p.pins.map((q, k) => <line key={k} x1={q.x} y1={DEV_TOP} x2={q.x} y2={DEV_TOP + 14} className="em-leg" />)}
          <rect x={x0} y={DEV_TOP + 14} width={w} height={74} rx={4} fill="#15803d" stroke="#14532d" />
          <rect x={x0 + 12} y={DEV_TOP + 22} width={w - 24} height={58} rx={3} fill={lit ? '#a3e635' : '#4d7c0f'} stroke="#365314" />
          {[0, 1].map(r => Array.from({ length: 16 }, (_, c) => {
            const ch = rows[r]?.[c] ?? ' '
            const cx = x0 + 18 + c * 13.6, cy = DEV_TOP + 28 + r * 25
            const blank = !L?.begun && r === 0
            return (
              <g key={`${r}-${c}`}>
                <rect x={cx} y={cy} width={12} height={20} fill={blank ? '#1a2e05' : '#000'} opacity={blank ? 0.85 : 0.06} />
                {!blank && ch !== ' ' && <text x={cx + 6} y={cy + 15} className="em-lcd-c" textAnchor="middle">{ch}</text>}
              </g>
            )
          }))}
          {label}
        </g>
      )
    }
    case 'seg7': {
      const x0 = x - 22, y0 = DEV_TOP + 22
      return (
        <g>
          {p.pins.map((q, k) => <line key={k} x1={q.x} y1={DEV_TOP} x2={q.x} y2={DEV_TOP + 16} className="em-leg" />)}
          <rect x={x - 32} y={DEV_TOP + 14} width={64} height={96} rx={4} fill="#111827" stroke="#374151" />
          <g transform={`translate(${x0} ${y0}) skewX(-6)`}>
            {SEG_PATHS.map((dd, k) => <path key={k} d={dd} fill="#ef4444" opacity={s.level(d.pins[k]) > 0.5 ? 1 : 0.1} style={s.level(d.pins[k]) > 0.5 ? { filter: 'drop-shadow(0 0 3px #ef4444)' } : undefined} />)}
          </g>
          <line x1={x} y1={DEV_TOP + 110} x2={x} y2={DEV_TOP + 176} className="em-gnd" />
          <text x={x} y={DEV_TOP + 126} className="em-dev-l" textAnchor="middle">{d.label}</text>
        </g>
      )
    }
    case 'sonar': {
      const cm = inputs[d.id] ?? 100
      return (
        <g>
          {p.pins.map((q, k) => <line key={k} x1={q.x} y1={DEV_TOP} x2={q.x} y2={DEV_TOP + 16} className="em-leg" />)}
          <rect x={x - 58} y={DEV_TOP + 16} width={116} height={46} rx={4} fill="#1d4ed8" stroke="#1e3a8a" />
          {[-30, 30].map(o => <g key={o}><circle cx={x + o} cy={DEV_TOP + 39} r={17} fill="#d1d5db" stroke="#6b7280" /><circle cx={x + o} cy={DEV_TOP + 39} r={11} fill="#374151" /></g>)}
          <text x={x} y={DEV_TOP + 30} className="em-chip-t" textAnchor="middle">T  E</text>
          {[0, 1, 2].map(k => <path key={k} d={`M${x - 18 + k * 18} ${DEV_TOP + 70 + k * 7} q18 8 36 0`} fill="none" stroke="#38bdf8" strokeWidth={1.5} opacity={0.8 - k * 0.2} transform={`translate(${-18} 0)`} />)}
          <rect x={x - 40} y={DEV_TOP + 98 + Math.min(40, cm / 10)} width={80} height={10} rx={2} fill="#94a3b8" />
          <text x={x} y={DEV_TOP + 92} className="em-dev-l" textAnchor="middle">{d.label} · object at {Math.round(cm)} cm</text>
        </g>
      )
    }
  }
}

function BoardView({ hw, s, inputs, onPress, sel, onSel }: { hw: Hardware; s: Snap; inputs: Inputs; onPress: (id: string, v: number) => void; sel?: string | null; onSel?: (id: string | null) => void }) {
  const placed = useMemo(() => layout(hw.devs), [hw])
  const VW = Math.max(860, Math.ceil(Math.max(0, ...placed.map(p => p.x + p.w / 2)) + 26))
  const tops = placed.flatMap(p => p.pins.filter(q => q.pin < 14).map(q => ({ ...q, dev: p.d.id })))
  const bots = placed.flatMap(p => p.pins.filter(q => q.pin >= 14).map(q => ({ ...q, dev: p.d.id })))
  const orderTop = [...tops].sort((a, b) => pinXY(a.pin)[0] - pinXY(b.pin)[0])
  const pinUsed = new Set(placed.flatMap(p => p.pins.map(q => q.pin)))
  return (
    <svg viewBox={`0 0 ${VW} 446`} className="em-board" onClick={() => onSel?.(null)} role="img" aria-label={`Arduino Uno wired to: ${hw.devs.map(d => d.label).join(', ')}`}>
      <defs>
        <linearGradient id="em-pcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f8b96" /><stop offset="1" stopColor="#0a6670" /></linearGradient>
        <pattern id="em-holes" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="4.5" y="4.5" width="3" height="3" rx=".6" fill="#9ca3af" /></pattern>
        <Glow id="glow-white" color="#ffffff" />
        <Glow id="glow-l13" color="#fb923c" />
      </defs>

      {/* breadboard */}
      <rect x={420} y={192} width={VW - 434} height={206} rx={8} fill="#e5e7eb" stroke="#cbd5e1" />
      <line x1={432} y1={202} x2={VW - 26} y2={202} stroke="#ef4444" strokeWidth={1.4} /><line x1={432} y1={212} x2={VW - 26} y2={212} stroke="#3b82f6" strokeWidth={1.4} />
      <line x1={432} y1={380} x2={VW - 26} y2={380} stroke="#ef4444" strokeWidth={1.4} /><line x1={432} y1={390} x2={VW - 26} y2={390} stroke="#3b82f6" strokeWidth={1.4} />
      <rect x={430} y={222} width={VW - 452} height={64} fill="url(#em-holes)" />
      <rect x={430} y={304} width={VW - 452} height={64} fill="url(#em-holes)" />
      <rect x={430} y={289} width={VW - 452} height={12} fill="#d1d5db" />

      {/* Arduino Uno */}
      <rect x={BX - 14} y={BY + 34} width={50} height={44} rx={3} fill="#cbd5e1" stroke="#94a3b8" />
      <rect x={BX - 10} y={BY + BH - 76} width={42} height={40} rx={3} fill="#111827" />
      <rect x={BX} y={BY} width={BW} height={BH} rx={10} fill="url(#em-pcb)" stroke="#0b5560" strokeWidth={2} />
      {[[BX + 14, BY + 12], [BX + BW - 14, BY + 12], [BX + 14, BY + BH - 12], [BX + BW - 14, BY + BH - 12]].map(([cx, cy], k) => <circle key={k} cx={cx} cy={cy} r={5} fill="#0b1220" stroke="#d1d5db" />)}
      <rect x={topX(0) - 6} y={BY + 8} width={10 * 13 + 1} height={14} rx={2} fill="#111" />
      <rect x={topX2(0) - 6} y={BY + 8} width={8 * 13 + 1} height={14} rx={2} fill="#111" />
      <rect x={botX(0) - 6} y={BY + BH - 22} width={7 * 13 + 1} height={14} rx={2} fill="#111" />
      <rect x={anX(0) - 6} y={BY + BH - 22} width={6 * 13 + 1} height={14} rx={2} fill="#111" />
      {H1.map((n, k) => <g key={n}><rect x={topX(k) - 2.5} y={TOP_Y - 2.5} width={5} height={5} fill={pinUsed.has(13 - k + 4) && k >= 4 ? '#facc15' : '#4b5563'} /><text x={topX(k)} y={BY + 30} className="em-pin-t" transform={`rotate(-90 ${topX(k)} ${BY + 30})`} textAnchor="end">{n}</text></g>)}
      {H2.map((n, k) => <g key={n}><rect x={topX2(k) - 2.5} y={TOP_Y - 2.5} width={5} height={5} fill={pinUsed.has(7 - k) ? '#facc15' : '#4b5563'} /><text x={topX2(k)} y={BY + 30} className="em-pin-t" transform={`rotate(-90 ${topX2(k)} ${BY + 30})`} textAnchor="end">{n}</text></g>)}
      {P1.map((n, k) => <g key={k}><rect x={botX(k) - 2.5} y={BOT_Y - 2.5} width={5} height={5} fill="#4b5563" /><text x={botX(k)} y={BY + BH - 28} className="em-pin-t" transform={`rotate(-90 ${botX(k)} ${BY + BH - 28})`}>{n}</text></g>)}
      {AN.map((n, k) => <g key={n}><rect x={anX(k) - 2.5} y={BOT_Y - 2.5} width={5} height={5} fill={pinUsed.has(14 + k) ? '#facc15' : '#4b5563'} /><text x={anX(k)} y={BY + BH - 28} className="em-pin-t" transform={`rotate(-90 ${anX(k)} ${BY + BH - 28})`}>{n}</text></g>)}
      <text x={topX(0) + 60} y={BY + 66} className="em-pcb-t">DIGITAL (PWM ~)</text>
      <text x={anX(0) + 6} y={BY + BH - 64} className="em-pcb-t">ANALOG IN</text>
      <text x={botX(0) + 10} y={BY + BH - 64} className="em-pcb-t">POWER</text>
      {/* chip, crystal, logo */}
      <rect x={BX + 170} y={BY + 150} width={150} height={28} rx={3} fill="#111827" />
      {Array.from({ length: 14 }, (_, k) => <g key={k}><rect x={BX + 175 + k * 10.4} y={BY + 146} width={4} height={4} fill="#9ca3af" /><rect x={BX + 175 + k * 10.4} y={BY + 178} width={4} height={4} fill="#9ca3af" /></g>)}
      <text x={BX + 245} y={BY + 168} className="em-chip-t" textAnchor="middle">ATMEGA328P</text>
      <rect x={BX + 120} y={BY + 140} width={26} height={11} rx={5} fill="#d1d5db" />
      <text x={BX + 230} y={BY + 112} className="em-logo" textAnchor="middle">∞ UNO</text>
      <text x={BX + 230} y={BY + 128} className="em-logo-s" textAnchor="middle">ARDUINO</text>
      <circle cx={BX + 64} cy={BY + 26} r={7} fill="#f8fafc" stroke="#94a3b8" /><circle cx={BX + 64} cy={BY + 26} r={3.5} fill="#ef4444" />
      {/* on-board LEDs */}
      {s.l13 > 0 && <circle cx={BX + 92} cy={BY + 54} r={8} fill="#fb923c" opacity={0.75} filter="url(#glow-l13)" />}
      <rect x={BX + 88} y={BY + 51} width={8} height={5} rx={1} fill={s.l13 > 0 ? '#fdba74' : '#7c2d12'} /><text x={BX + 100} y={BY + 56} className="em-pcb-t">L</text>
      <rect x={BX + 88} y={BY + 63} width={8} height={5} rx={1} fill={s.tx ? '#fde047' : '#713f12'} /><text x={BX + 100} y={BY + 68} className="em-pcb-t">TX</text>
      <rect x={BX + 88} y={BY + 75} width={8} height={5} rx={1} fill={s.rx ? '#fde047' : '#713f12'} /><text x={BX + 100} y={BY + 80} className="em-pcb-t">RX</text>
      <rect x={BX + 316} y={BY + 72} width={8} height={5} rx={1} fill={s.on ? '#4ade80' : '#14532d'} /><text x={BX + 328} y={BY + 77} className="em-pcb-t">ON</text>

      {/* power: 5 V and GND to the breadboard rails */}
      <path d={`M${botX(3)} ${BOT_Y} V432 H${VW - 18} V380`} className="em-wire" stroke="#ef4444" />
      <path d={`M${botX(4)} ${BOT_Y} V438 H${VW - 12} V390`} className="em-wire" stroke="#111827" />
      <path d={`M${topX(3)} ${TOP_Y} V24 H${VW - 8} V212`} className="em-wire" stroke="#111827" />

      {/* signal wires */}
      {orderTop.map((q, k) => {
        const [px, py] = pinXY(q.pin)
        const lane = 34 + (k + 1) * (150 / (orderTop.length + 1)) * 0.62
        return <path key={`t${k}`} d={`M${px} ${py} V${lane} H${q.x} V${q.y}`} className="em-wire" stroke={WIRE[k % WIRE.length]} />
      })}
      {bots.map((q, k) => {
        const [px, py] = pinXY(q.pin)
        const lane = 408 + k * 7
        return <path key={`b${k}`} d={`M${px} ${py} V${lane} H${q.x} V${q.y}`} className="em-wire" stroke={WIRE[(k + 5) % WIRE.length]} />
      })}
      {placed.map(p => <g key={p.d.id} className={`eb-devg ${sel === p.d.id ? 'is-sel' : ''}`} onClick={e => { e.stopPropagation(); onSel?.(p.d.id) }}><DeviceView p={p} s={s} inputs={inputs} onPress={onPress} /></g>)}
      {[...tops, ...bots].map((q, k) => <circle key={`d${k}`} cx={q.x} cy={q.y} r={2.6} fill="#f8fafc" stroke="#334155" />)}
    </svg>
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

type LibItem = { k: Dev['k'] | 'uno' | 'serial' | 'logic' | 'pins'; name: string; icon: typeof Lightbulb; desc: string }
const LIB: { id: string; name: string; color: string; items: LibItem[] }[] = [
  { id: 'mcu', name: 'Microcontroller', color: '#22d3ee', items: [{ k: 'uno', name: 'Arduino Uno', icon: Cpu, desc: 'ATmega328P board, 16 MHz, 14 digital pins (6 PWM) and 6 analog inputs. Always on the canvas.' }] },
  { id: 'out', name: 'Output Devices', color: '#facc15', items: [
    { k: 'led', name: 'LED', icon: Lightbulb, desc: 'LED with a 220 Ω series resistor on a digital pin.' },
    { k: 'rgb', name: 'RGB LED', icon: Palette, desc: 'Common-cathode RGB LED on three PWM pins.' },
    { k: 'traffic', name: 'Traffic Light', icon: TrafficCone, desc: 'Red, yellow and green lamps on three pins.' },
    { k: 'buzzer', name: 'Buzzer', icon: Music, desc: 'Piezo buzzer driven with tone().' },
    { k: 'servo', name: 'Servo Motor', icon: RotateCw, desc: 'Hobby servo (0–180°) on a PWM pin, driven with the Servo library.' },
  ] },
  { id: 'disp', name: 'Displays', color: '#a78bfa', items: [
    { k: 'lcd', name: 'LCD 16×2', icon: Monitor, desc: 'HD44780 16×2 LCD in 4-bit mode (RS, E, D4–D7).' },
    { k: 'seg7', name: '7-Segment', icon: Hash, desc: 'Common-cathode 7-segment display, segments a–g.' },
  ] },
  { id: 'in', name: 'Input Devices', color: '#4ade80', items: [
    { k: 'button', name: 'Push Button', icon: MousePointerClick, desc: 'Push button to GND (use INPUT_PULLUP).' },
    { k: 'pot', name: 'Potentiometer', icon: Gauge, desc: '10 kΩ potentiometer on an analog input (0–1023).' },
    { k: 'lm35', name: 'LM35 Temp', icon: Thermometer, desc: 'LM35 temperature sensor: 10 mV per °C.' },
    { k: 'ldr', name: 'LDR', icon: SunDim, desc: 'Light-dependent resistor in a divider on an analog input.' },
    { k: 'sonar', name: 'Ultrasonic', icon: Radar, desc: 'HC-SR04 ultrasonic distance sensor (Trig / Echo).' },
  ] },
  { id: 'inst', name: 'Instruments', color: '#38bdf8', items: [
    { k: 'serial', name: 'Serial Monitor', icon: Terminal, desc: 'Shows Serial.print() output and sends text to the board.' },
    { k: 'logic', name: 'Logic Analyzer', icon: Activity, desc: 'Timing diagram of every pin that changes.' },
    { k: 'pins', name: 'Pin States', icon: Table, desc: 'Mode and level of every pin in use.' },
  ] },
]
const DEV_NAME: Record<Dev['k'], string> = { led: 'LED', rgb: 'RGB LED', traffic: 'traffic light', button: 'push button', pot: 'potentiometer', lm35: 'LM35 sensor', ldr: 'LDR', buzzer: 'buzzer', servo: 'servo motor', lcd: 'LCD 16×2', seg7: '7-segment display', sonar: 'HC-SR04 sensor' }
const LED_COLORS: [string, string][] = [['#ef4444', 'Red'], ['#22c55e', 'Green'], ['#facc15', 'Yellow'], ['#3b82f6', 'Blue'], ['#f97316', 'Orange'], ['#f8fafc', 'White']]
const DIG = [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]
const PWM_PREF = [9, 10, 11, 6, 5, 3]
const ANA = [14, 15, 16, 17, 18, 19]
const ALL_PINS = [...Array.from({ length: 14 }, (_, p) => p), ...ANA]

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
function newDev(k: Dev['k'], devs: Dev[]): Dev {
  const used = new Set(devs.flatMap(devPins))
  const take = (pref: number[], n = 1) => { const out: number[] = []; for (const p of [...pref, ...DIG]) if (!used.has(p) && !out.includes(p)) { out.push(p); used.add(p); if (out.length === n) break } while (out.length < n) out.push(pref[out.length % pref.length]); return out }
  const nOf = devs.filter(d => d.k === k).length + 1
  let id = `${k}${nOf}`
  for (let i = nOf; devs.some(d => d.id === id); i++) id = `${k}${i + 1}`
  const suffix = nOf > 1 ? ` ${nOf}` : ''
  switch (k) {
    case 'led': return { k, id, pin: take(DIG)[0], color: LED_COLORS[(nOf - 1) % LED_COLORS.length][0], label: `LED${nOf}` }
    case 'rgb': { const [r, g, b] = take(PWM_PREF, 3); return { k, id, r, g, b, label: `RGB LED${suffix}` } }
    case 'traffic': { const [r, y, g] = take([12, 11, 10], 3); return { k, id, r, y, g, label: `Traffic light${suffix}` } }
    case 'button': return { k, id, pin: take([2, 3, 7, 4])[0], pull: 'up', label: `SW${nOf}` }
    case 'pot': return { k, id, pin: take(ANA)[0], label: `POT 10k${suffix}` }
    case 'lm35': return { k, id, pin: take(ANA)[0], label: `LM35${suffix}` }
    case 'ldr': return { k, id, pin: take(ANA)[0], label: `LDR${suffix}` }
    case 'buzzer': return { k, id, pin: take([8, 7, 6])[0], label: `Buzzer${suffix}` }
    case 'servo': return { k, id, pin: take(PWM_PREF)[0], label: `Servo${suffix}` }
    case 'lcd': return { k, id, pins: take([12, 11, 5, 4, 3, 2], 6), label: `LCD 16×2${suffix}` }
    case 'seg7': return { k, id, pins: take([2, 3, 4, 5, 6, 7, 8], 7), label: `7-segment${suffix}` }
    case 'sonar': { const [trig, echo] = take([9, 10], 2); return { k, id, trig, echo, label: `HC-SR04${suffix}` } }
  }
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
  const [devs, setDevs] = useState<Dev[]>(() => initial.devs || hardwareOf(initial.hw).devs)
  const hw: Hardware = useMemo(() => ({ id: `${hwId}|${JSON.stringify(devs)}`, name: exp?.title || 'Arduino Uno', devs }), [hwId, devs, exp])
  const [inputs, setInputs] = useState<Inputs>(() => ({ ...DEFAULT_INPUTS(initial.devs || hardwareOf(initial.hw).devs), ...(initial.inputs || {}) }))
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

  const state = { kind: 'embedded' as const, hw: hwId, code, inputs, devs, obs }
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
      if (now - lastDraw > 33 || s.done) { lastDraw = now; setFrame(f => f + 1) }
      if (s.done) { setRunning(false); rafRef.current = 0; return }
      rafRef.current = requestAnimationFrame(frame)
    }
    rafRef.current = requestAnimationFrame(frame)
  }, [])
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
    const prog = build()
    if (!prog) { setRunning(false); return }
    const s = simRef.current
    if (fresh || !s || s.done || progRef.current?.code !== code || s.hw.id !== hw.id) {
      const nu = new Uno(hw, inputs)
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
  const changeDevs = (next: Dev[], ni = inputs) => {
    stopLoop(); setRunning(false); simRef.current = null
    setDevs(next); setInputs(ni)
    emit({ devs: next, inputs: ni })
  }
  const addDev = (k: Dev['k']) => { const d = newDev(k, devs); changeDevs([...devs, d], { ...inputs, ...DEFAULT_INPUTS([d]) }); setSel(d.id) }
  const removeDev = (id: string) => { changeDevs(devs.filter(d => d.id !== id)); setSel(null) }
  const patchDev = (id: string, patch: (d: Dev) => Dev) => changeDevs(devs.map(d => (d.id === id ? patch(d) : d)))
  const setDevPin = (id: string, key: string | number, p: number) => patchDev(id, d => (typeof key === 'number' && 'pins' in d ? { ...d, pins: d.pins.map((x, i) => (i === key ? p : x)) } : ({ ...d, [key]: p } as Dev)))
  const loadReference = () => { changeDevs(refDevs, { ...DEFAULT_INPUTS(refDevs), ...inputs }); setSel(null); setZoom(1) }
  const clearBoard = () => { changeDevs([]); setSel(null) }
  const libClick = (it: LibItem) => { if (it.k === 'serial' || it.k === 'logic' || it.k === 'pins') setRtab(it.k); else if (it.k !== 'uno') addDev(it.k) }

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

  const snap: Snap = u ? {
    level: p => u.level(p),
    tone: u.toneAt(),
    servo: p => u.servos.find(s => s.pin === p)?.angle ?? null,
    lcd: u.lcds[0] ? { rows: u.lcds[0].text(), on: u.lcds[0].on, light: u.lcds[0].light, begun: u.lcds[0].begun } : null,
    l13: u.level(13), tx: u.us - u.txAt < 60000, rx: u.us - u.rxAt < 60000, on: true,
  } : OFF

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
    ...devs.filter(d => d.k === 'pot' || d.k === 'lm35' || d.k === 'ldr').map(d => { const p = (d as { pin: number }).pin, a = u.adc(p); return { q: `${pinName(p)} (${d.label}) ADC reading`, v: a, unit: '', show: String(a) } }),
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
    if (u.warns.length) lines.push('Warnings:', ...u.warns.map(w => `  ${w}`))
    return lines.join('\n')
  }
  useImperativeHandle(ref, () => ({ getParams: () => state, resultSummary: summary }))

  const report = [
    `EXPERIMENT: ${exp?.title || 'Embedded systems (Arduino)'}`, `Date: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    '', 'AIM', exp?.aim || 'To program and test an Arduino Uno sketch.',
    ...(exp ? ['', 'APPARATUS', exp.apparatus.join(', ') + ' (ECE Virtual Lab simulator)', '', 'THEORY', exp.theory, '', 'PROCEDURE', ...exp.procedure.map((p, i) => `  ${i + 1}. ${p}`)] : []),
    '', 'CIRCUIT (connections to the Arduino Uno)', ...(devs.length ? devs.map(d => `  ${d.label} (${DEV_NAME[d.k]}): ${pinFields(d).map(f => `${f.label.replace(/ pin$/, '')} → ${pinName(typeof f.key === 'number' ? (d as { pins: number[] }).pins[f.key] : (d as unknown as Record<string, number>)[f.key])}`).join(', ')}`) : ['  (no external devices)']),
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
  devs.forEach(d => devPins(d).forEach(p => pinUse.set(p, [...(pinUse.get(p) || []), d.label])))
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
                    const Ic = it.icon, onBoard = it.k !== 'uno' && devs.some(d => d.k === it.k)
                    return (
                      <button key={it.k} className={`dl-tile ${it.k === 'uno' || onBoard ? 'is-used' : ''}`} style={{ ['--c' as string]: c.color }} onClick={() => libClick(it)}
                        title={`${it.desc}\n${it.k === 'uno' ? '' : c.id === 'inst' ? 'Click to open it in the results.' : 'Click to add it to the board.'}`}>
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

  const selDev = devs.find(d => d.id === sel)
  const pinOpts = (analog?: boolean) => (analog ? ANA : ALL_PINS).map(p => <option key={p} value={p}>{pinName(p)}{PWM_PINS.includes(p) ? ' ~PWM' : ''}{p === 0 || p === 1 ? ' (serial)' : ''}</option>)
  const paramsPanel = (
    <aside className="cw-params">
      <div className="cw-panel-h dl-panel-h"><span><Settings2 size={15} /> Parameters</span></div>
      <div className="cw-params-body">
        {selDev ? (
          <>
            <div className="cw-selhead" style={{ ['--c' as string]: LIB.find(c => c.items.some(i => i.k === selDev.k))?.color }}><i /><b>{selDev.label}</b><button onClick={() => setSel(null)} title="Back to the simulation settings">All</button></div>
            <p className="cw-desc">{LIB.flatMap(c => c.items).find(i => i.k === selDev.k)?.desc}</p>
            <label className="cl-field"><span>Label</span><input className="eb-text" value={selDev.label} maxLength={14} onChange={e => patchDev(selDev.id, d => ({ ...d, label: e.target.value }))} /></label>
            {pinFields(selDev).map(f => {
              const cur = typeof f.key === 'number' ? (selDev as { pins: number[] }).pins[f.key] : (selDev as unknown as Record<string, number>)[f.key]
              return <label key={String(f.key)} className="cl-field"><span>{f.label}</span><select value={cur} onChange={e => setDevPin(selDev.id, f.key, +e.target.value)}>{pinOpts(f.analog)}</select></label>
            })}
            {selDev.k === 'led' && <label className="cl-field"><span>Colour</span><select value={selDev.color} onChange={e => patchDev(selDev.id, d => ({ ...d, color: e.target.value } as Dev))}>{LED_COLORS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>}
            {selDev.k === 'button' && <label className="cl-field"><span>Wiring</span><select value={selDev.pull} onChange={e => patchDev(selDev.id, d => ({ ...d, pull: e.target.value } as Dev))}><option value="up">To GND (INPUT_PULLUP)</option><option value="down">To 5 V (pull-down)</option></select></label>}
            <button className="cl-btn cl-btn-sm cw-del" onClick={() => removeDev(selDev.id)}><Trash2 size={13} /> Remove from board</button>
          </>
        ) : (
          <>
            {inputsPanel}
            <label className="cl-field"><span>Simulation speed</span><select value={speed} onChange={e => setSpeed(+e.target.value)}>{SPEEDS.map(s => <option key={s} value={s}>{s}× real time</option>)}</select></label>
            <label className="cl-field"><span>Logic analyzer window</span><select value={win} onChange={e => setWin(+e.target.value)}>{[1, 2, 5, 10, 20].map(s => <option key={s} value={s}>last {s} s</option>)}</select></label>
            {devs.some(d => d.k === 'buzzer') && <label className="eb-check"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> Play the buzzer sound</label>}
            {!devs.length && <p className="cm-muted">The board is empty: add devices from the library, then click one to set its pins.</p>}
          </>
        )}
        {clashes.length > 0 && <div className="cl-msg"><AlertTriangle size={14} /><div>{clashes.map(([p, l]) => `${pinName(p)} is shared by ${l.join(' and ')}`).join('; ')}.</div></div>}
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
          <button className="cw-tool" onClick={() => selDev && removeDev(selDev.id)} disabled={!selDev} title="Remove the selected device"><Trash2 size={15} /></button>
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
          <BoardView hw={hw} s={snap} inputs={inputs} onPress={press} sel={sel} onSel={setSel} />
        </div>
        {!devs.length && <div className="eb-empty">Add LEDs, sensors or displays from the Components Library. Click a device on the board to change its pins.</div>}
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
    <div className={`cl cm cw dl eb ${full ? 'is-full' : ''}`}>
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
                <p className="cm-muted"><Info size={12} /> On the Simulation tab, <b>Practice (clear)</b> removes every device so you can wire the board yourself; <b>Reference wiring</b> puts the experiment&apos;s devices back.</p>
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
