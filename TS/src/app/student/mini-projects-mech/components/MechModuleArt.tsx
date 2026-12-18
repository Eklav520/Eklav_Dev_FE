import type { ReactNode } from 'react'
import { gearOutline } from './cad/geom'

/* Illustrations for the Mechanical lab cards, in the same style as the ECE / EEE lab cards:
   dark grid backdrop with a soft coloured glow, drawn in a 200 × 110 box. */

const gearD = (m: number, z: number) => { const { pts } = gearOutline(m, z, 20, 2); return 'M' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L') + 'Z' }

function Backdrop({ id, glow, at = [100, 60] }: { id: string; glow: string; at?: [number, number] }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}G`} cx={at[0]} cy={at[1]} r="120" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={glow} stopOpacity=".28" /><stop offset="1" stopColor={glow} stopOpacity="0" /></radialGradient>
        <pattern id={`${id}P`} width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#94a3b8" strokeOpacity=".07" strokeWidth=".6" /></pattern>
      </defs>
      <rect x="-300" y="-60" width="800" height="230" fill="#0b1324" />
      <rect x="-300" y="-60" width="800" height="230" fill={`url(#${id}P)`} />
      <rect x="-300" y="-60" width="800" height="230" fill={`url(#${id}G)`} />
    </>
  )
}
const T = ({ x, y, c = '#cbd5e1', s = 6, w = 700, a = 'middle', children }: { x: number; y: number; c?: string; s?: number; w?: number; a?: 'start' | 'middle' | 'end'; children: ReactNode }) =>
  <text x={x} y={y} fill={c} fontSize={s} fontWeight={w} textAnchor={a} fontFamily="ui-sans-serif,system-ui,sans-serif">{children}</text>

/* shaded isometric bracket with dimensions, axis triad and a CAD toolbar */
function CadArt() {
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="mcad" glow="#3b82f6" at={[100, 62]} />
      <defs>
        <linearGradient id="mcadT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2e8f0" /><stop offset="1" stopColor="#cbd5e1" /></linearGradient>
        <linearGradient id="mcadL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#64748b" /><stop offset="1" stopColor="#94a3b8" /></linearGradient>
        <linearGradient id="mcadR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#94a3b8" /><stop offset="1" stopColor="#b6c2d1" /></linearGradient>
      </defs>
      {/* toolbar */}
      <rect x="8" y="10" width="14" height="70" rx="3" fill="#111c33" stroke="#1e3a8a" />
      {[0, 1, 2, 3, 4].map(i => <rect key={i} x="11" y={14 + i * 13} width="8" height="8" rx="1.5" fill={i === 1 ? '#3b82f6' : '#1e293b'} stroke="#334155" strokeWidth=".6" />)}
      {/* base plate */}
      <path d="M52 76l44-22 58 29-44 22z" fill="url(#mcadT)" stroke="#0f172a" strokeWidth=".8" />
      <path d="M52 76v8l58 29v-8z" fill="url(#mcadL)" stroke="#0f172a" strokeWidth=".8" />
      <path d="M110 105v8l44-22v-8z" fill="url(#mcadR)" stroke="#0f172a" strokeWidth=".8" />
      {/* holes in base */}
      <ellipse cx="128" cy="85" rx="5" ry="2.6" fill="#334155" /><ellipse cx="80" cy="78" rx="5" ry="2.6" fill="#334155" />
      {/* upright */}
      <path d="M80 64V30l30 15v34z" fill="url(#mcadL)" stroke="#0f172a" strokeWidth=".8" />
      <path d="M110 45v34l9-4.5v-34z" fill="url(#mcadR)" stroke="#0f172a" strokeWidth=".8" />
      <path d="M80 30l9-4.5 30 15-9 4.5z" fill="url(#mcadT)" stroke="#0f172a" strokeWidth=".8" />
      <ellipse cx="95" cy="50" rx="6.5" ry="8" fill="#1e293b" stroke="#0f172a" />
      {/* edge highlight */}
      <path d="M80 30l30 15 9-4.5" fill="none" stroke="#60a5fa" strokeWidth="1.2" style={{ filter: 'drop-shadow(0 0 2px #3b82f6)' }} />
      {/* dimensions */}
      <g stroke="#93c5fd" strokeWidth=".8" fill="none">
        <path d="M156 88l14-7M154 84l4 8M168 77l4 8" />
        <path d="M122 38l16 8M80 26v-8M110 41v-8M80 20l30 15" strokeDasharray="0" />
      </g>
      <T x={172} y={76} c="#93c5fd" s={6}>48.00</T>
      <T x={101} y={22} c="#93c5fd" s={6}>Ø12</T>
      {/* axis triad */}
      <g strokeWidth="1.4" strokeLinecap="round"><path d="M176 30v-12" stroke="#22c55e" /><path d="M176 30l10 5" stroke="#ef4444" /><path d="M176 30l-10 5" stroke="#3b82f6" /></g>
      <T x={176} y={14} c="#22c55e" s={5}>Z</T><T x={190} y={38} c="#ef4444" s={5}>X</T><T x={162} y={38} c="#60a5fa" s={5}>Y</T>
    </svg>
  )
}

/* electric motor coupled to a meshing gear pair, with an RPM readout */
function SimArt() {
  const m = 2.1, z1 = 26, z2 = 15, c1x = 104, cy = 56, c2x = c1x + (m * (z1 + z2)) / 2
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="msim" glow="#f97316" at={[120, 58]} />
      <defs>
        <linearGradient id="msimM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#60a5fa" /><stop offset=".5" stopColor="#2563eb" /><stop offset="1" stopColor="#1e3a8a" /></linearGradient>
        <radialGradient id="msimG1" cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#e2e8f0" /><stop offset="1" stopColor="#64748b" /></radialGradient>
        <radialGradient id="msimG2" cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#fed7aa" /><stop offset="1" stopColor="#c2410c" /></radialGradient>
      </defs>
      {/* bedplate */}
      <rect x="8" y="88" width="184" height="5" rx="1.5" fill="#475569" /><rect x="12" y="93" width="176" height="3" fill="#1e293b" />
      {/* motor */}
      <rect x="14" y="40" width="40" height="34" rx="6" fill="url(#msimM)" stroke="#1e3a8a" />
      {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${18 + i * 5} 41v32`} stroke="#1e40af" strokeWidth="1.2" />)}
      <rect x="10" y="44" width="6" height="26" rx="2" fill="#1e3a8a" />
      <rect x="24" y="33" width="16" height="8" rx="1.5" fill="#1e40af" stroke="#60a5fa" strokeWidth=".6" />
      <path d="M22 74l-4 14M46 74l4 14" stroke="#334155" strokeWidth="3" />
      {/* shaft + coupling */}
      <rect x="54" y="54" width="44" height="4" fill="#94a3b8" />
      <rect x="66" y="49" width="10" height="14" rx="2" fill="#f59e0b" />
      {/* gears */}
      <g className="spin-a" style={{ transformOrigin: `${c1x}px ${cy}px` }}>
        <path transform={`translate(${c1x} ${cy})`} d={gearD(m, z1)} fill="url(#msimG1)" stroke="#1f2937" strokeWidth=".6" />
        <circle cx={c1x} cy={cy} r="10" fill="none" stroke="#475569" strokeWidth="1.2" />
        <circle cx={c1x} cy={cy} r="4" fill="#0f172a" />
      </g>
      <g className="spin-b2" style={{ transformOrigin: `${c2x}px ${cy}px`, animationDuration: `${(14 * z2) / z1}s` }}>
        <path transform={`translate(${c2x} ${cy}) rotate(${180 / z2})`} d={gearD(m, z2)} fill="url(#msimG2)" stroke="#7c2d12" strokeWidth=".6" />
        <circle cx={c2x} cy={cy} r="3.2" fill="#0f172a" />
      </g>
      {/* readout */}
      <rect x="160" y="14" width="34" height="22" rx="3" fill="#0f172a" stroke="#334155" />
      <T x={177} y={24} c="#fb923c" s={7} w={800}>2483</T><T x={177} y={32} c="#94a3b8" s={4.5} w={600}>rpm out</T>
    </svg>
  )
}

/* finned heat sink coloured by temperature, airflow streamlines and a colour scale */
function ThermalArt() {
  const fins = 7
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="mth" glow="#ef4444" at={[95, 70]} />
      <defs>
        <linearGradient id="mthF" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#dc2626" /><stop offset=".3" stopColor="#f97316" /><stop offset=".55" stopColor="#facc15" /><stop offset=".8" stopColor="#22d3ee" /><stop offset="1" stopColor="#2563eb" /></linearGradient>
        <linearGradient id="mthS" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#dc2626" /><stop offset=".25" stopColor="#f97316" /><stop offset=".5" stopColor="#facc15" /><stop offset=".75" stopColor="#22d3ee" /><stop offset="1" stopColor="#2563eb" /></linearGradient>
      </defs>
      {/* streamlines */}
      {[0, 1, 2, 3, 4].map(i => (
        <g key={i}>
          <path d={`M8 ${24 + i * 12}C40 ${22 + i * 12} 50 ${i < 3 ? 14 + i * 9 : 26 + i * 12} 90 ${i < 3 ? 14 + i * 9 : 24 + i * 12}S140 ${24 + i * 12} 168 ${24 + i * 12}`} fill="none" stroke="#7dd3fc" strokeOpacity=".55" strokeWidth=".9" strokeDasharray="5 3" />
          <path d={`M164 ${21 + i * 12}l5 3-5 3`} fill="none" stroke="#7dd3fc" strokeOpacity=".7" strokeWidth=".9" />
        </g>
      ))}
      {/* heat source + base */}
      <rect x="50" y="88" width="84" height="7" rx="1.5" fill="#7f1d1d" stroke="#ef4444" strokeWidth=".8" style={{ filter: 'drop-shadow(0 0 4px #ef4444)' }} />
      <rect x="46" y="80" width="92" height="9" rx="1.5" fill="#dc2626" />
      {Array.from({ length: fins }, (_, i) => <rect key={i} x={50 + i * 12.6} y="38" width="6" height="43" rx="1.2" fill="url(#mthF)" />)}
      <T x={92} y={104} c="#fca5a5" s={5.5}>Q = 40 W</T>
      {/* colour scale */}
      <rect x="180" y="20" width="6" height="64" rx="1.5" fill="url(#mthS)" />
      <T x={183} y={16} c="#cbd5e1" s={4.6} w={600}>°C</T>
      <T x={178} y={24} c="#93c5fd" s={4.6} w={600} a="end">28</T><T x={178} y={86} c="#fca5a5" s={4.6} w={600} a="end">85</T>
    </svg>
  )
}

/* CNC lathe: chuck holding a turned bar, tool insert cutting with chips and a G-code panel */
function CncArt() {
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="mcnc" glow="#f59e0b" at={[110, 58]} />
      <defs>
        <linearGradient id="mcncC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#94a3b8" /><stop offset=".5" stopColor="#e2e8f0" /><stop offset="1" stopColor="#475569" /></linearGradient>
        <linearGradient id="mcncW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cbd5e1" /><stop offset=".45" stopColor="#f8fafc" /><stop offset="1" stopColor="#64748b" /></linearGradient>
      </defs>
      {/* bed */}
      <rect x="6" y="86" width="150" height="6" rx="1.5" fill="#334155" />
      {/* chuck */}
      <rect x="14" y="30" width="26" height="52" rx="4" fill="url(#mcncC)" stroke="#1e293b" />
      <rect x="38" y="38" width="8" height="12" rx="1" fill="#475569" /><rect x="38" y="62" width="8" height="12" rx="1" fill="#475569" />
      {/* turned workpiece: larger stock, then the machined step */}
      <rect x="46" y="44" width="40" height="24" fill="url(#mcncW)" stroke="#475569" strokeWidth=".6" />
      <rect x="86" y="48" width="34" height="16" fill="url(#mcncW)" stroke="#475569" strokeWidth=".6" />
      <path d="M120 48l4 4v8l-4 4z" fill="url(#mcncW)" stroke="#475569" strokeWidth=".6" />
      {[52, 60, 68, 76].map(x => <path key={x} d={`M${x} 44v24`} stroke="#94a3b8" strokeOpacity=".5" strokeWidth=".5" />)}
      {/* tool */}
      <path d="M98 64l6 0-3 5z" fill="#fbbf24" stroke="#92400e" strokeWidth=".6" />
      <rect x="96" y="69" width="10" height="17" rx="1" fill="#57534e" stroke="#1c1917" />
      {/* chips / sparks */}
      {[[104, 72, 114, 78], [102, 70, 110, 82], [99, 70, 96, 82], [104, 68, 116, 70]].map(([a, b, c, d], i) =>
        <path key={i} d={`M${a} ${b}Q${(a + c) / 2 + 3} ${b} ${c} ${d}`} fill="none" stroke="#fb923c" strokeWidth="1.1" style={{ filter: 'drop-shadow(0 0 2px #f97316)' }} />)}
      {/* rotation arrow */}
      <path d="M58 38a10 4 0 1 1 18 0" fill="none" stroke="#38bdf8" strokeWidth="1.2" /><path d="M74 35l2 3-3.5 1" fill="none" stroke="#38bdf8" strokeWidth="1.2" />
      {/* G-code panel */}
      <rect x="136" y="12" width="58" height="56" rx="4" fill="#0f172a" stroke="#334155" />
      <text fontFamily="ui-monospace,Consolas,monospace" fontSize="5.2" fontWeight="600">
        <tspan x="141" y="23" fill="#64748b">N10</tspan><tspan fill="#fbbf24"> G97 S1200 M3</tspan>
        <tspan x="141" y="32" fill="#64748b">N20</tspan><tspan fill="#e2e8f0"> G00 X42 Z2</tspan>
        <tspan x="141" y="41" fill="#64748b">N30</tspan><tspan fill="#e2e8f0"> G01 Z-30</tspan>
        <tspan x="141" y="50" fill="#64748b">N40</tspan><tspan fill="#e2e8f0"> X32 F0.2</tspan>
        <tspan x="141" y="59" fill="#64748b">N50</tspan><tspan fill="#e2e8f0"> G28 U0 W0</tspan>
      </text>
      <rect x="138" y="35.5" width="54" height="7.5" rx="1" fill="#f97316" opacity=".18" />
    </svg>
  )
}

export default function MechModuleArt({ kind }: { kind: 'cad' | 'sim' | 'thermal' | 'cnc' }) {
  if (kind === 'cad') return <CadArt />
  if (kind === 'sim') return <SimArt />
  if (kind === 'thermal') return <ThermalArt />
  return <CncArt />
}
