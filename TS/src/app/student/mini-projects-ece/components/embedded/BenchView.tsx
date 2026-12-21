/* ECE Virtual Labs → Embedded Systems Lab: the workbench. Draws the Arduino Uno, the breadboard, the parts plugged into
   it and the jumper wires, and lets the student place and move parts and draw wires between any two terminals. */
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DamageMark } from '../circuit/FaultPanel'
import type { Fault } from '../circuit/damage'
import { fmtEng } from '../circuit/model'
import { pinName, type Inputs, type Uno } from './arduino'
import { BLACK, hole, isHole, LCD_PIN, pinsAt, placementError, pruneWires, RED, ROW, rowName, SPEC, stripOf, WIRE_COLORS, type Bench, type BPart } from './bench'
import type { BoardSim } from './electrics'

/* ── geometry ── */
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
/** one grid unit, and the position of hole (0, 0) */
const P = 14, OX = 446, OY = 178
type Pt = [number, number]
const gx = (x: number) => OX + x * P, gy = (y: number) => OY + y * P

const UNO: Record<string, Pt> = {
  'u:3V3': [botX(2), BOT_Y], 'u:5V': [botX(3), BOT_Y], 'u:GND1': [botX(4), BOT_Y], 'u:GND2': [botX(5), BOT_Y], 'u:GND3': [topX(3), TOP_Y],
}
for (let p = 0; p < 20; p++) UNO[`u:${p}`] = p >= 14 ? [anX(p - 14), BOT_Y] : p >= 8 ? [topX(13 - p + 4), TOP_Y] : [topX2(7 - p), TOP_Y]

const ptOf = (b: Bench, t: string): Pt | null => {
  if (t in UNO) return UNO[t]
  const [k, i, j] = t.split(':')
  if (k === 'h') return [gx(+i), gy(+j)]
  const p = b.parts.find(q => q.id === i), at = p && pinsAt(p)[+j]
  return at ? [gx(at[0]), gy(at[1])] : null
}
/** modules that hang from their pins; the others stand above them */
const HANGS = new Set(['traffic', 'servo', 'motor', 'battery'])
const bendOf = (b: Bench, t: string): number => {
  if (t in UNO) return UNO[t][1] === TOP_Y ? -1 : 1
  const [k, i, j] = t.split(':')
  if (k === 'h') return +j <= 7 ? -1 : 1
  return HANGS.has(b.parts.find(q => q.id === i)?.k || '') ? -1 : 1
}
const wirePath = (b: Bench, a: string, c: string): string => {
  const p = ptOf(b, a), q = ptOf(b, c)
  if (!p || !q) return ''
  const d = Math.hypot(p[0] - q[0], p[1] - q[1])
  if (d < 5 * P || (a[0] === 'h' && c[0] === 'h' && p[0] === q[0])) return `M${p[0]} ${p[1]} L${q[0]} ${q[1]}`
  const s = Math.min(70, d * 0.3)
  return `M${p[0]} ${p[1]} C${p[0]} ${p[1] + s * bendOf(b, a)} ${q[0]} ${q[1] + s * bendOf(b, c)} ${q[0]} ${q[1]}`
}

/** the outline of a part on the canvas (for clicks and damage marks) */
const boxOf = (p: BPart): [number, number, number, number] => {
  const pts = pinsAt(p).map(([x, y]) => [gx(x), gy(y)])
  const x0 = Math.min(...pts.map(q => q[0])), x1 = Math.max(...pts.map(q => q[0])), y0 = Math.min(...pts.map(q => q[1])), y1 = Math.max(...pts.map(q => q[1]))
  const cx = (x0 + x1) / 2
  switch (p.k) {
    case 'resistor': return [x0 - 5, y0 - 5, x1 + 5, y1 + 5]
    case 'led': return [cx - 12, y0 - 40, cx + 12, y1]
    case 'rgb': return [cx - 22, y0 - 46, cx + 22, y1]
    case 'button': return [x0 - 6, y0 - 2, x1 + 6, y1 + 2]
    case 'pot': return [x0 - 4, y0 - 60, x1 + 4, y1]
    case 'lm35': return [cx - 17, y0 - 42, cx + 17, y1]
    case 'ldr': return [cx - 16, y0 - 40, cx + 16, y1]
    case 'buzzer': return [cx - 21, y0 - 46, cx + 21, y1]
    case 'lcd': return [x0 - 20, y0 - 88, x1 + 20, y1]
    case 'sonar': return [cx - 58, y0 - 60, cx + 58, y1]
    case 'seg7': return [x0 - 6, y0 + 6, x1 + 6, y1 - 6]
    case 'traffic': return [cx - 24, y0, cx + 24, y1 + 84]
    case 'servo': return [cx - 62, y0, cx + 62, y1 + 66]
    case 'motor': return [cx - 24, y0, cx + 24, y1 + 58]
    case 'battery': return [cx - 24, y0, cx + 24, y1 + 74]
  }
}

/* ── static drawings ── */
const Glow = ({ id }: { id: string }) => <filter id={id} x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="5" /></filter>

const UnoBoard = memo(({ used, l13, tx, rx, on }: { used: string; l13: number; tx: boolean; rx: boolean; on: boolean }) => {
  const pinUsed = { has: (p: number) => used.includes(`,${p},`) }
  return (
    <g>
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
      {l13 > 0 && <circle cx={BX + 92} cy={BY + 54} r={8} fill="#fb923c" opacity={0.75} filter="url(#bb-glow)" />}
      <rect x={BX + 88} y={BY + 51} width={8} height={5} rx={1} fill={l13 > 0 ? '#fdba74' : '#7c2d12'} /><text x={BX + 100} y={BY + 56} className="em-pcb-t">L</text>
      <rect x={BX + 88} y={BY + 63} width={8} height={5} rx={1} fill={tx ? '#fde047' : '#713f12'} /><text x={BX + 100} y={BY + 68} className="em-pcb-t">TX</text>
      <rect x={BX + 88} y={BY + 75} width={8} height={5} rx={1} fill={rx ? '#fde047' : '#713f12'} /><text x={BX + 100} y={BY + 80} className="em-pcb-t">RX</text>
      <rect x={BX + 316} y={BY + 72} width={8} height={5} rx={1} fill={on ? '#4ade80' : '#14532d'} /><text x={BX + 328} y={BY + 77} className="em-pcb-t">ON</text>
    </g>
  )
})
UnoBoard.displayName = 'UnoBoard'

const Board = memo(({ cols }: { cols: number }) => {
  const x0 = gx(0) - 14, w = (cols - 1) * P + 28
  const line = (y: number, c: string) => <line x1={x0 + 6} y1={y} x2={x0 + w - 6} y2={y} stroke={c} strokeWidth={1.3} />
  return (
    <g>
      <rect x={x0} y={gy(0) - 14} width={w} height={17 * P + 28} rx={8} fill="#e5e7eb" stroke="#cbd5e1" />
      {line(gy(0) - 8, RED)}{line(gy(1) + 8, '#3b82f6')}{line(gy(16) - 8, RED)}{line(gy(17) + 8, '#3b82f6')}
      <rect x={x0} y={gy(7) + 12} width={w} height={P * 3 - 24} fill="#cbd5e1" />
      {Object.entries(ROW).flatMap(([r, y]) => Array.from({ length: cols }, (_, x) => <rect key={`${r}${x}`} x={gx(x) - 2.4} y={gy(y) - 2.4} width={4.8} height={4.8} rx={1} fill="#6b7280" />))}
      {Object.entries(ROW).map(([r, y]) => (r.length === 1 ? <text key={r} x={x0 + 2.5} y={gy(y) + 2.5} className="bb-t">{r}</text> : <text key={r} x={x0 + 2} y={gy(y) + 3} className={`bb-t ${r[1] === '+' ? 'is-p' : 'is-n'}`}>{r[1] === '+' ? '+' : '−'}</text>))}
      {Array.from({ length: cols }, (_, x) => ((x + 1) % 5 === 0 || x === 0 ? <text key={x} x={gx(x)} y={gy(2) + 3} className="bb-t" textAnchor="middle">{x + 1}</text> : null))}
    </g>
  )
})
Board.displayName = 'Board'

const SEG_PATHS = ['M8 4 h28 l-4 6 h-20 z', 'M38 6 v30 l-5 -3 v-24 z', 'M38 42 v30 l-5 -4 v-24 z', 'M8 76 h28 l-4 -6 h-20 z', 'M6 42 v30 l5 -4 v-24 z', 'M6 6 v30 l5 -3 v-24 z', 'M9 39 h26 l-4 4 h-18 z']
const BAND = ['#111827', '#7c2d12', '#dc2626', '#f97316', '#facc15', '#16a34a', '#2563eb', '#7c3aed', '#6b7280', '#f8fafc']
const bandsOf = (ohms: number) => { const e = Math.max(0, Math.floor(Math.log10(ohms)) - 1), n = Math.round(ohms / 10 ** e); return [BAND[Math.floor(n / 10) % 10], BAND[n % 10], BAND[e % 10]] }

/** what a part shows right now */
type Look = { lit: (sub?: string) => number; ok: boolean; sound: number; angle: number; spin: number; lcd: { rows: string[]; lit: boolean; blank: boolean } | null }

function PartBody({ p, look, input, dead }: { p: BPart; look: Look; input: number; dead: boolean }) {
  const pts = pinsAt(p).map(([x, y]): Pt => [gx(x), gy(y)])
  const [x0, y0] = pts[0], [x1, y1] = pts[pts.length - 1]
  const x = (Math.min(...pts.map(q => q[0])) + Math.max(...pts.map(q => q[0]))) / 2
  const y = Math.min(...pts.map(q => q[1]))
  const legs = (to: number, spread = 1) => pts.map(([a, b], k) => <path key={k} d={`M${a} ${b} L${x + (a - x) * spread} ${to}`} className="em-leg" />)
  const names = (dy: number) => pts.map(([a, b], k) => <text key={`n${k}`} x={a} y={b + dy} className="bb-pn" textAnchor="middle">{SPEC[p.k].pins[k].n.replace(/ .*/, '')}</text>)
  switch (p.k) {
    case 'resistor': {
      const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, L = Math.hypot(x1 - x0, y1 - y0)
      return (
        <g transform={`translate(${x0} ${y0}) rotate(${ang})`}>
          <line x1={0} y1={0} x2={L} y2={0} className="em-leg" />
          <rect x={L / 2 - 13} y={-4.5} width={26} height={9} rx={4} fill={dead ? '#292524' : '#d6c3a0'} stroke="#a8946c" strokeWidth={0.6} />
          {!dead && bandsOf(p.ohms || 220).map((c, k) => <rect key={k} x={L / 2 - 8 + k * 5} y={-4.5} width={2.4} height={9} fill={c} />)}
          {!dead && <rect x={L / 2 + 9} y={-4.5} width={2} height={9} fill="#a16207" />}
        </g>
      )
    }
    case 'led': {
      const c = dead ? '#292524' : p.color || RED, on = look.lit()
      return (
        <g>
          <path d={`M${x0} ${y0} L${x - 3} ${y - 14}`} className="em-leg" /><path d={`M${x1} ${y1} L${x + 3} ${y - 14}`} className="em-leg" />
          {on > 0.02 && <circle cx={x} cy={y - 26} r={13 + 7 * on} fill={c} opacity={0.3 + 0.55 * on} filter="url(#bb-glow)" />}
          <path d={`M${x - 9} ${y - 14} v-13 a9 9 0 0 1 18 0 v13 z`} fill={c} opacity={dead ? 1 : 0.45 + 0.55 * on} stroke={c} />
          {on > 0.02 && <ellipse cx={x} cy={y - 26} rx={4} ry={6} fill="#fff" opacity={0.75 * on} />}
          <rect x={x - 11} y={y - 15} width={22} height={3.5} rx={1} fill={c} />
          <text x={x0 + (x0 <= x1 ? -6 : 6)} y={y0 - 4} className="bb-pn is-a" textAnchor="middle">+</text>
        </g>
      )
    }
    case 'rgb': {
      const v = ['r', 'g', 'b'].map(k => look.lit(k)), any = Math.max(...v)
      const col = `rgb(${v.map(q => Math.round(q * 255)).join()})`
      return (
        <g>
          {legs(y - 16, 0.4)}
          {any > 0.02 && <circle cx={x} cy={y - 32} r={21} fill={col} opacity={0.6} filter="url(#bb-glow)" />}
          <path d={`M${x - 13} ${y - 16} v-15 a13 13 0 0 1 26 0 v15 z`} fill={dead ? '#292524' : any > 0.02 ? col : '#e2e8f0'} opacity={any > 0.02 || dead ? 0.95 : 0.75} stroke="#94a3b8" />
          <text x={x} y={y - 24} className="bb-pn" textAnchor="middle">RGB</text>
        </g>
      )
    }
    case 'button': {
      const cy = (y0 + y1) / 2, on = input > 0
      return (
        <g className="em-btn">
          {pts.map(([a, b], k) => <line key={k} x1={a} y1={b} x2={a} y2={cy} className="em-leg" />)}
          <rect x={x - 18} y={cy - 16} width={36} height={32} rx={4} fill="#1f2937" stroke="#4b5563" />
          <circle cx={x} cy={cy} r={on ? 9.5 : 11.5} fill={on ? '#b91c1c' : RED} stroke="#7f1d1d" strokeWidth={on ? 3 : 1} />
        </g>
      )
    }
    case 'pot': {
      const a = ((-135 + (input / 1023) * 270) * Math.PI) / 180
      return (
        <g>
          {legs(y - 14)}
          <rect x={x - 25} y={y - 58} width={50} height={46} rx={5} fill={dead ? '#292524' : '#1d4ed8'} stroke="#1e3a8a" />
          <circle cx={x} cy={y - 35} r={15} fill="#e5e7eb" stroke="#9ca3af" />
          <line x1={x} y1={y - 35} x2={x + 12 * Math.sin(a)} y2={y - 35 - 12 * Math.cos(a)} stroke="#111827" strokeWidth={3} strokeLinecap="round" />
        </g>
      )
    }
    case 'lm35': return (
      <g>{legs(y - 13)}<path d={`M${x - 16} ${y - 12} v-16 a16 13 0 0 1 32 0 v16 z`} fill="#111827" stroke="#4b5563" /><text x={x} y={y - 21} className="em-chip-t" textAnchor="middle">LM35</text></g>
    )
    case 'ldr': return (
      <g>
        <path d={`M${x0} ${y0} L${x - 5} ${y - 12} M${x1} ${y1} L${x + 5} ${y - 12}`} className="em-leg" />
        <circle cx={x} cy={y - 24} r={20} fill="#fde68a" opacity={input / 350} />
        <circle cx={x} cy={y - 24} r={14} fill={dead ? '#292524' : '#f59e0b'} stroke="#b45309" />
        <path d={`M${x - 8} ${y - 30} h14 v4 h-14 v4 h14 v4 h-14`} fill="none" stroke="#7c2d12" strokeWidth={1.6} />
      </g>
    )
    case 'buzzer': return (
      <g>
        <path d={`M${x0} ${y0} L${x - 9} ${y - 10} M${x1} ${y1} L${x + 9} ${y - 10}`} className="em-leg" />
        <circle cx={x} cy={y - 26} r={20} fill={dead ? '#292524' : '#111827'} stroke="#4b5563" /><circle cx={x} cy={y - 26} r={4.5} fill="#4b5563" />
        <text x={x0} y={y0 - 5} className="bb-pn is-a" textAnchor="middle">+</text>
        {look.sound > 0 && [0, 1, 2].map(k => <path key={k} d={`M${x + 25 + k * 7} ${y - 39 - k * 4} q8 ${13 + k * 4} 0 ${26 + k * 8}`} fill="none" stroke="#f59e0b" strokeWidth={2} opacity={1 - k * 0.25} />)}
      </g>
    )
    case 'seg7': return (
      <g>
        <rect x={x - 34} y={y + 5} width={68} height={P * 6 - 10} rx={4} fill={dead ? '#292524' : '#111827'} stroke="#374151" />
        <g transform={`translate(${x - 19} ${y + 11}) scale(.86 .78) skewX(-5)`}>
          {SEG_PATHS.map((d, k) => { const v = Math.min(1, look.lit(String(k)) * 1.6); return <path key={k} d={d} fill={RED} opacity={0.12 + 0.88 * v} style={v > 0.3 ? { filter: `drop-shadow(0 0 3px ${RED})` } : undefined} /> })}
        </g>
      </g>
    )
    case 'lcd': {
      const L = look.lcd, w = 250, bx = x - w / 2, by = y - 88
      return (
        <g>
          <rect x={bx} y={by} width={w} height={94} rx={4} fill={dead ? '#292524' : '#15803d'} stroke="#14532d" />
          {names(-6)}
          <rect x={bx + 12} y={by + 8} width={w - 24} height={58} rx={3} fill={L?.lit ? '#a3e635' : '#4d7c0f'} stroke="#365314" />
          {[0, 1].map(r => Array.from({ length: 16 }, (_, c) => {
            const ch = L && !L.blank ? L.rows[r]?.[c] ?? ' ' : ' ', cx = bx + 18 + c * 13.6, cy = by + 14 + r * 25
            const block = !!L?.blank && r === 0
            return (
              <g key={`${r}-${c}`}>
                <rect x={cx} y={cy} width={12} height={20} fill={block ? '#1a2e05' : '#000'} opacity={block ? 0.85 : 0.06} />
                {ch !== ' ' && <text x={cx + 6} y={cy + 15} className="em-lcd-c" textAnchor="middle">{ch}</text>}
              </g>
            )
          }))}
        </g>
      )
    }
    case 'sonar': return (
      <g>
        {legs(y - 10)}
        <rect x={x - 58} y={y - 60} width={116} height={50} rx={4} fill={dead ? '#292524' : '#1d4ed8'} stroke="#1e3a8a" />
        {[-32, 32].map(o => <g key={o}><circle cx={x + o} cy={y - 38} r={17} fill="#d1d5db" stroke="#6b7280" /><circle cx={x + o} cy={y - 38} r={11} fill="#374151" /></g>)}
        {pts.map(([a], k) => <text key={k} x={a} y={y - 13} className="bb-pn" textAnchor="middle">{'VTEG'[k]}</text>)}
        <text x={x} y={y - 46} className="em-chip-t" textAnchor="middle">SR04</text>
      </g>
    )
    case 'traffic': return (
      <g>
        {legs(y + 10)}
        <rect x={x - 24} y={y + 8} width={48} height={76} rx={8} fill="#111827" stroke="#374151" />
        {names(16)}
        {[RED, '#facc15', '#22c55e'].map((c, k) => (
          <g key={c}>
            {look.lit(String(k)) > 0.02 && <circle cx={x} cy={y + 30 + k * 21} r={13} fill={c} opacity={0.65} filter="url(#bb-glow)" />}
            <circle cx={x} cy={y + 30 + k * 21} r={8.5} fill={dead ? '#292524' : c} opacity={dead ? 1 : 0.2 + 0.8 * Math.min(1, look.lit(String(k)) * 1.5)} stroke="#000" />
          </g>
        ))}
      </g>
    )
    case 'servo': {
      const hx = x - 26, hy = y + 40, r = ((180 - look.angle) * Math.PI) / 180
      return (
        <g>
          {pts.map(([a, b], k) => <path key={k} d={`M${a} ${b} V${y + 20}`} stroke={['#7c2d12', RED, '#f97316'][k]} strokeWidth={2.4} />)}
          <rect x={x - 62} y={y + 34} width={124} height={13} rx={3} fill={dead ? '#292524' : '#1d4ed8'} stroke="#1e40af" />
          <rect x={x - 52} y={y + 18} width={104} height={48} rx={6} fill={dead ? '#292524' : '#2563eb'} stroke="#1e40af" />
          {pts.map(([a], k) => <text key={k} x={a} y={y + 27} className="bb-pn is-l" textAnchor="middle">{['G', 'V', 'S'][k]}</text>)}
          <text x={x + 28} y={y + 46} className="em-chip-t" textAnchor="middle">SG90</text>
          <circle cx={hx} cy={hy} r={10} fill="#f8fafc" />
          <path d={`M${hx} ${hy} L${hx + 32 * Math.cos(r)} ${hy - 32 * Math.sin(r)}`} stroke="#f8fafc" strokeWidth={7} strokeLinecap="round" /><circle cx={hx} cy={hy} r={3} fill="#94a3b8" />
        </g>
      )
    }
    case 'motor': return (
      <g>
        <path d={`M${x0} ${y0} L${x - 10} ${y + 16}`} stroke={RED} strokeWidth={2.2} /><path d={`M${x1} ${y1} L${x + 10} ${y + 16}`} stroke="#94a3b8" strokeWidth={2.2} />
        <circle cx={x} cy={y + 35} r={22} fill={dead ? '#292524' : '#94a3b8'} stroke="#475569" strokeWidth={2} />
        <g transform={`translate(${x} ${y + 35})`}><g className={Math.abs(look.spin) > 0.05 ? 'bb-spin' : ''} style={{ animationDuration: `${Math.max(0.15, 0.9 - Math.abs(look.spin) * 0.7)}s`, animationDirection: look.spin < 0 ? 'reverse' : undefined }}>
          <path d="M0 0 L0 -17 A6 6 0 0 1 9 -12 Z M0 0 L15 8 A6 6 0 0 1 6 15 Z M0 0 L-15 8 A6 6 0 0 1 -14 -3 Z" fill="#f97316" /></g><circle r={3.5} fill="#1f2937" /></g>
        <text x={x0 - 7} y={y0 + 4} className="bb-pn is-l" textAnchor="middle">+</text>
      </g>
    )
    case 'battery': return (
      <g>
        <path d={`M${x0} ${y0} V${y + 12}`} stroke={RED} strokeWidth={2.4} /><path d={`M${x1} ${y1} V${y + 12}`} stroke="#94a3b8" strokeWidth={2.4} />
        <rect x={x - 21} y={y + 11} width={42} height={62} rx={4} fill={dead ? '#292524' : '#1f2937'} stroke="#64748b" /><rect x={x - 21} y={y + 11} width={42} height={18} rx={4} fill={dead ? '#292524' : '#d97706'} />
        <text x={x} y={y + 53} className="bb-9v" textAnchor="middle">9 V</text>
        <text x={x0} y={y + 24} className="bb-pn is-l" textAnchor="middle">+</text><text x={x1} y={y + 24} className="bb-pn is-l" textAnchor="middle">−</text>
      </g>
    )
  }
}

const captionOf = (p: BPart, input: number, look: Look): string => {
  switch (p.k) {
    case 'resistor': return `${p.label} ${fmtEng(p.ohms || 220, 'Ω')}`
    case 'button': return `${p.label}${input > 0 ? ' · pressed' : ''}`
    case 'pot': return `${p.label} · ${Math.round((input / 1023) * 100)} %`
    case 'lm35': return `${p.label} · ${input.toFixed(1)} °C`
    case 'ldr': return `${p.label} · light ${Math.round(input)} %`
    case 'sonar': return `${p.label} · ${Math.round(input)} cm`
    case 'servo': return `${p.label} · ${look.angle}°`
    case 'buzzer': return `${p.label}${look.sound ? ` · ${look.sound} Hz` : ''}`
    default: return p.label
  }
}
const INPUT0: Partial<Record<BPart['k'], number>> = { pot: 512, lm35: 25, ldr: 70, sonar: 100 }

/* ── the workbench ── */
type Props = {
  bench: Bench; board: BoardSim; u: Uno | null; running: boolean; inputs: Inputs
  faults: Record<string, Fault>; heat: (id: string) => number
  /** a part id, or `wire:id` */
  sel: string | null; onSel: (id: string | null) => void
  /** the part that is being placed (it follows the pointer until a click drops it) */
  placing: BPart | null; onPlaced: () => void
  onCommit: (b: Bench) => void; onPress: (id: string, v: number) => void; onSay: (text: string) => void
}

export function BenchView({ bench, board, u, running, inputs, faults, heat, sel, onSel, placing, onPlaced, onCommit, onPress, onSay }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const [at, setAt] = useState<Pt | null>(null)
  const [t, setT] = useState<string | null>(null)
  const [from, setFrom] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; x: number; y: number } | null>(null)
  const pressed = useRef<string | null>(null)
  const draft = useMemo(() => (drag ? { ...bench, parts: bench.parts.map(p => (p.id === drag.id ? { ...p, x: drag.x, y: drag.y } : p)) } : bench), [bench, drag])
  const VW = gx(bench.cols - 1) + 34
  // show just the area in use, and all of it while a module that stands beside the board is being placed
  const beside = !!placing && (HANGS.has(placing.k) || placing.k === 'lcd' || placing.k === 'sonar')
  const boxes = bench.parts.map(boxOf)
  const top = Math.min(92, beside ? 20 : 92, ...boxes.map(b => b[1] - 18)), bottom = Math.max(456, beside ? 572 : 456, ...boxes.map(b => b[3] + 24))
  const left = Math.min(0, ...boxes.map(b => b[0] - 10)), right = Math.max(VW, ...boxes.map(b => b[2] + 10))

  useEffect(() => {
    if (!from) return
    const off = (e: KeyboardEvent) => { if (e.key === 'Escape') setFrom(null) }
    window.addEventListener('keydown', off)
    return () => window.removeEventListener('keydown', off)
  }, [from])
  useEffect(() => { if (placing) setFrom(null) }, [placing])

  const local = (e: { clientX: number; clientY: number }): Pt => {
    const m = svg.current!.getScreenCTM()!.inverse()
    return [e.clientX * m.a + m.e, e.clientY * m.d + m.f]
  }
  const grid = ([x, y]: Pt): Pt => [(x - OX) / P, (y - OY) / P]
  /** the terminal under the pointer: an Arduino pin, a pin of a part beside the board, or a hole (unless a part covers it) */
  const terminalAt = (pt: Pt, over: EventTarget | null): string | null => {
    let best: string | null = null, bd = 7.5
    const see = (t: string, x: number, y: number) => { const d = Math.hypot(x - pt[0], y - pt[1]); if (d < bd) { bd = d; best = t } }
    Object.entries(UNO).forEach(([t, [x, y]]) => see(t, x, y))
    bench.parts.forEach(p => pinsAt(p).forEach(([x, y], k) => { if (!isHole(bench.cols, x, y)) see(`p:${p.id}:${k}`, gx(x), gy(y)) }))
    const [x, y] = grid(pt).map(Math.round)
    if (isHole(bench.cols, x, y) && !(over as Element | null)?.closest?.('[data-part]')) see(hole(x, y), gx(x), gy(y))
    return best
  }
  const legIn = (t: string) => bench.parts.some(p => pinsAt(p).some(([x, y]) => hole(x, y) === t))
  const wireIn = (t: string) => t[0] === 'h' && bench.wires.some(w => w.a === t || w.b === t)

  const connect = (a: string, b: string) => {
    if (a === b) return
    if (legIn(b) || wireIn(b)) { onSay('That hole is already in use. Use another hole of the same column: the five holes are joined.'); return }
    setFrom(null)
    if (bench.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return
    const isGnd = (t: string) => t.startsWith('u:GND') || /:(1|17)$/.test(t[0] === 'h' ? t : ''), isPlus = (t: string) => t === 'u:5V' || t === 'u:3V3' || /:(0|16)$/.test(t[0] === 'h' ? t : '')
    const color = isGnd(a) || isGnd(b) ? BLACK : isPlus(a) || isPlus(b) ? RED : WIRE_COLORS[bench.wires.length % WIRE_COLORS.length]
    let n = bench.wires.length + 1
    while (bench.wires.some(w => w.id === `w${n}`)) n++
    onCommit({ ...bench, wires: [...bench.wires, { id: `w${n}`, a, b, color }] })
  }

  const ghost = (pt: Pt): BPart | null => {
    if (!placing) return null
    const [x, y] = grid(pt)
    return { ...placing, x: Math.round(x), y: Math.round(y) }
  }

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    const pt = local(e)
    if (placing) {
      const p = ghost(pt)!
      const bad = placementError(bench, p)
      if (bad) { onSay(bad); return }
      onCommit({ ...bench, parts: [...bench.parts, p] }); onSel(p.id); onPlaced()
      return
    }
    const t = terminalAt(pt, e.target)
    if (from) { if (t) connect(from, t); else setFrom(null); return }
    if (t && !legIn(t) && !wireIn(t)) { setFrom(t); onSel(null); return }
    const part = [...bench.parts].reverse().find(p => { const [x0, y0, x1, y1] = boxOf(p); return pt[0] >= x0 && pt[0] <= x1 && pt[1] >= y0 && pt[1] <= y1 })
    const wire = (e.target as Element).closest<SVGElement>('[data-wire]')?.dataset.wire || (t ? bench.wires.find(w => w.a === t || w.b === t)?.id : undefined)
    if (wire && !(part && running)) { onSel(`wire:${wire}`); return }
    if (!part) { onSel(null); return }
    onSel(part.id)
    svg.current?.setPointerCapture?.(e.pointerId)
    if (part.k === 'button' && running) { pressed.current = part.id; onPress(part.id, 1); return }
    const [x, y] = grid(pt)
    setDrag({ id: part.id, dx: x - part.x, dy: y - part.y, x: part.x, y: part.y })
  }
  const move = (e: React.PointerEvent) => {
    const pt = local(e)
    setAt(pt); setT(drag ? null : terminalAt(pt, e.target))
    if (drag) { const [x, y] = grid(pt); const nx = Math.round(x - drag.dx), ny = Math.round(y - drag.dy); if (nx !== drag.x || ny !== drag.y) setDrag({ ...drag, x: nx, y: ny }) }
  }
  const release = () => { if (pressed.current) { onPress(pressed.current, 0); pressed.current = null } }
  const up = (e: React.PointerEvent) => {
    release()
    if (from) { const t = terminalAt(local(e), e.target); if (t && t !== from) connect(from, t); return }
    if (!drag) return
    const p = bench.parts.find(q => q.id === drag.id)
    setDrag(null)
    if (!p || (p.x === drag.x && p.y === drag.y)) return
    const next = { ...p, x: drag.x, y: drag.y }
    const bad = placementError(bench, next)
    if (bad) onSay(bad)
    else onCommit(pruneWires({ ...bench, parts: bench.parts.map(q => (q.id === p.id ? next : q)) }))
  }

  /* live state of the parts */
  const phases = u ? board.phases(u) : []
  const lookOf = (p: BPart): Look => {
    const amps = (el: string) => phases.reduce((a, { w, s }) => a + w * Math.max(-1, Math.min(1, s.i(el) / 0.012)), 0)
    const ok = phases.some(({ s }) => s.ok.has(p.id)), dead = !!faults[p.id]
    const tone = u?.toneAt(), net = (k: number) => board.nets.pin(p, k)
    const lcd = u && ok && !dead && p.k === 'lcd' ? board.lcdOf(u, p) : undefined
    return {
      lit: sub => Math.max(0, amps(sub ? `${p.id}.${sub}` : p.id)), ok, spin: p.k === 'motor' ? phases.reduce((a, { w, s }) => a + w * Math.max(-1, Math.min(1, s.i(p.id) / 0.25)), 0) : 0,
      sound: tone && p.k === 'buzzer' && !dead && phases.some(({ s }) => Math.abs(s.v(net(0)) - s.v(net(1))) > 1.5) ? tone.f : 0,
      angle: (ok && !dead && u?.servos.find(s => board.unoNode[s.pin] === net(2))?.angle) || (ok && !dead && u?.servos.some(s => board.unoNode[s.pin] === net(2)) ? 0 : 90),
      lcd: u && ok && !dead && p.k === 'lcd' && phases[0].s.v(net(2)) < 1.5
        ? { rows: lcd?.on ? lcd.text() : [], blank: !lcd?.begun || !!board.lcdProblem(u, p), lit: (lcd?.light ?? true) && phases[0].s.v(net(14)) - phases[0].s.v(net(15)) > 3 }
        : null,
    }
  }

  const strip = t?.[0] === 'h' && !placing ? (() => { const [, x, y] = t.split(':').map(Number); return { x, y, id: stripOf(x, y) } })() : null
  const g = at && placing ? ghost(at) : null
  const used = `,${bench.wires.flatMap(w => [w.a, w.b]).filter(q => q.startsWith('u:')).map(q => q.slice(2)).join(',')},`
  const [mx, my] = at || [0, 0]
  const tipPart = t?.startsWith('p:') ? bench.parts.find(p => p.id === t.split(':')[1]) : undefined
  const hint = placing ? <>Click to place the <b>{SPEC[placing.k].name}</b> · <kbd>Esc</kbd> cancel</>
    : from ? <>Now click the hole or pin to connect to · <kbd>Esc</kbd> cancel</>
      : strip ? (strip.id[0] === 'r' ? <>Power rail <b>{rowName(strip.y)?.[1] === '+' ? '+' : '−'}</b>: every hole of this row is joined</> : <>Column <b>{strip.x + 1}</b>, row <b>{rowName(strip.y)}</b>: the five highlighted holes are joined</>)
        : t?.startsWith('u:') ? <>Arduino pin <b>{/^u:\d/.test(t) ? pinName(+t.slice(2)) : t.slice(2).replace('3V3', '3.3V').replace(/^GND\d/, 'GND')}</b></>
          : t ? <>{tipPart?.label} pin <b>{tipPart && SPEC[tipPart.k].pins[+t.split(':')[2]].n}</b></>
            : <>Click a hole or pin, then another one, to add a wire · drag a part to move it</>

  const partG = (p: BPart, extra?: ReactNode) => {
    const look = lookOf(p), input = inputs[p.id] ?? INPUT0[p.k] ?? 0, [x0, y0, x1, y1] = boxOf(p)
    const side = p.k === 'resistor' && (p.rot || 0) % 2 === 1
    return (
      <g key={p.id} className={`eb-devg ${sel === p.id ? 'is-sel' : ''}`} data-part={p.id}>
        <PartBody p={p} look={look} input={input} dead={!!faults[p.id]} />
        {extra}
        {side ? <text x={x1 + 1} y={(y0 + y1) / 2 + 3} className="bb-l is-r">{captionOf(p, input, look)}</text>
          : <text x={(x0 + x1) / 2} y={HANGS.has(p.k) ? y1 + 13 : y0 - 5} className="bb-l" textAnchor="middle">{captionOf(p, input, look)}</text>}
      </g>
    )
  }

  return (
    <>
      <svg ref={svg} viewBox={`${left} ${top} ${right - left} ${bottom - top}`} className={`em-board bb ${placing ? 'is-placing' : from || t ? 'is-wiring' : ''}`} role="img"
        aria-label={`Breadboard with ${bench.parts.map(p => p.label).join(', ') || 'no parts'} and ${bench.wires.length} wires`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { release(); setDrag(null) }} onPointerLeave={() => { if (!drag) { setAt(null); setT(null) } }}>
        <defs>
          <linearGradient id="em-pcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f8b96" /><stop offset="1" stopColor="#0a6670" /></linearGradient>
          <Glow id="bb-glow" />
        </defs>
        <Board cols={bench.cols} />
        <UnoBoard used={used} l13={u && !faults['pin:13'] ? u.level(13) : 0} tx={!!u && u.us - u.txAt < 60000} rx={!!u && u.us - u.rxAt < 60000} on={!!u} />
        {strip && (strip.id[0] === 'r'
          ? <rect x={gx(0) - 6} y={gy(strip.y) - 6} width={(bench.cols - 1) * P + 12} height={12} rx={4} className="bb-strip" />
          : <rect x={gx(strip.x) - 6} y={gy(strip.y <= 7 ? 3 : 10) - 6} width={12} height={P * 4 + 12} rx={4} className="bb-strip" />)}
        {draft.parts.map(p => partG(p))}
        {draft.wires.map(w => {
          const d = wirePath(draft, w.a, w.b), a = ptOf(draft, w.a), b = ptOf(draft, w.b)
          return (
            <g key={w.id} data-wire={w.id} className={`bb-wire ${sel === `wire:${w.id}` ? 'is-sel' : ''}`}>
              <path d={d} className="bb-edge" /><path d={d} stroke={w.color} />
              {[a, b].map((q, k) => q && <circle key={k} cx={q[0]} cy={q[1]} r={3} fill={w.color} stroke="#94a3b8" strokeWidth={0.8} />)}
            </g>
          )
        })}
        {draft.parts.map(p => <DamageMark key={p.id} box={boxOf(p)} heat={heat(p.id)} fault={faults[p.id]} />)}
        {Array.from({ length: 20 }, (_, p) => { const [x, y] = UNO[`u:${p}`]; return <DamageMark key={p} box={[x - 6, y - 6, x + 6, y + 6]} heat={heat(`pin:${p}`)} fault={faults[`pin:${p}`]} /> })}
        {(['5V', '3V3'] as const).map(k => { const [x, y] = UNO[`u:${k}`]; return <DamageMark key={k} box={[x - 6, y - 6, x + 6, y + 6]} heat={heat(`uno:${k}`)} fault={faults[`uno:${k}`]} /> })}
        {t && !placing && !legIn(t) && ptOf(bench, t) && (() => { const q = ptOf(bench, t)!; return <circle cx={q[0]} cy={q[1]} r={5.5} className="bb-term" /> })()}
        {from && at && (() => { const q = ptOf(bench, from)!; return <><circle cx={q[0]} cy={q[1]} r={5.5} className="bb-term is-from" /><line x1={q[0]} y1={q[1]} x2={mx} y2={my} className="bb-draft" /></> })()}
        {g && <g opacity={placementError(bench, g) ? 0.35 : 0.8} pointerEvents="none"><PartBody p={g} look={lookOf(g)} input={INPUT0[g.k] ?? 0} dead={false} />{pinsAt(g).map(([x, y], k) => <circle key={k} cx={gx(x)} cy={gy(y)} r={4} className={`bb-foot ${placementError(bench, g) ? 'is-bad' : ''}`} />)}</g>}
      </svg>
      <div className="bb-hint">{hint}</div>
    </>
  )
}

/** names of what each pin of a part is joined to, for the details panel */
export const connectionsOf = (bench: Bench, board: BoardSim, p: BPart): { pin: string; to: string }[] => {
  const N = board.nets
  return SPEC[p.k].pins.flatMap((s, k) => {
    if ((p.k === 'button' && k > 1) || (p.k === 'seg7' && k === 7) || (p.k === 'lcd' && k > 5 && !LCD_PIN.includes(k) && k < 14)) return []
    const n = N.pin(p, k), to: string[] = []
    if (n === 'gnd') to.push('GND')
    else if (n === '5v') to.push('5 V')
    else if (n === '3v3') to.push('3.3 V')
    board.unoNode.forEach((m, i) => { if (m === n) to.push(pinName(i)) })
    if (!to.length) bench.parts.forEach(q => { if (q.id !== p.id && SPEC[q.k].pins.some((_, j) => N.pin(q, j) === n)) to.push(q.label) })
    return [{ pin: p.k === 'button' ? s.n[0] : s.n, to: to.join(', ') || 'nothing' }]
  })
}
