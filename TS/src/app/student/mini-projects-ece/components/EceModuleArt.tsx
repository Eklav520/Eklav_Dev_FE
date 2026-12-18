import type { ReactNode } from 'react'

/* Illustrations for the ECE lab cards, in the same style as the EEE lab cards.
   Drawn in a 200 × 110 box; the backdrop overflows so the card art area is filled. */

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

/* op-amp with feedback resistor, input sine and amplified output on a probe */
export function CircuitArt() {
  return (
    <svg viewBox="0 0 200 110" aria-hidden>
      <Backdrop id="eca" glow="#f97316" at={[100, 58]} />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* input sine */}
        <path d="M14 58q5-12 10 0t10 0" stroke="#38bdf8" strokeWidth="2" />
        <path d="M34 58h14" stroke="#e2e8f0" strokeWidth="1.4" />
        {/* Rin */}
        <path d="M48 58l3-5 4 10 4-10 4 10 4-10 3 5" stroke="#fb923c" strokeWidth="1.8" />
        <path d="M70 58h14" stroke="#e2e8f0" strokeWidth="1.4" />
        {/* feedback */}
        <path d="M78 58V30h16" stroke="#e2e8f0" strokeWidth="1.4" />
        <path d="M94 30l3-5 4 10 4-10 4 10 4-10 3 5" stroke="#fb923c" strokeWidth="1.8" />
        <path d="M120 30h18v34" stroke="#e2e8f0" strokeWidth="1.4" />
        {/* op-amp */}
        <path d="M84 46v36l34-18z" fill="#1e293b" stroke="#f97316" strokeWidth="2" style={{ filter: 'drop-shadow(0 0 4px #f97316)' }} />
        <path d="M118 64h36" stroke="#e2e8f0" strokeWidth="1.4" />
        <path d="M84 74h-8v10" stroke="#e2e8f0" strokeWidth="1.4" />
        <path d="M71 84h10M73.5 87h5M75.5 90h1" stroke="#94a3b8" strokeWidth="1.3" />
        {/* output sine (bigger) */}
        <path d="M156 64q5-24 10 0t10 0 10 0" stroke="#22c55e" strokeWidth="2.2" style={{ filter: 'drop-shadow(0 0 3px #22c55e)' }} />
      </g>
      <T x={89} y={60} c="#fdba74" s={7}>−</T><T x={89} y={73} c="#fdba74" s={7}>+</T>
      <T x={59} y={73} c="#fdba74" s={5.5}>R₁</T><T x={108} y={20} c="#fdba74" s={5.5}>Rf</T>
      <T x={24} y={78} c="#38bdf8" s={5.5}>Vᵢₙ</T><T x={170} y={90} c="#22c55e" s={5.5}>V₀</T>
      {[[78, 58], [138, 64]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2" fill="#fbbf24" />)}
    </svg>
  )
}

/* transmitting tower radiating an AM-modulated wave to a receiver dish */
export function CommArt() {
  const am = Array.from({ length: 61 }, (_, i) => {
    const x = 70 + i * 1.2, env = 7 + 4 * Math.sin(i / 60 * Math.PI * 2)
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${(48 + env * Math.sin(i * 1.15)).toFixed(1)}`
  }).join('')
  return (
    <svg viewBox="0 0 200 110" aria-hidden>
      <Backdrop id="ecc" glow="#d946ef" at={[100, 50]} />
      {/* tower */}
      <g fill="none" stroke="#94a3b8" strokeWidth="1.2">
        <path d="M30 98L44 28 58 98M35 74h18M38 58h12M41 42h6M35 74l15 24M53 74 38 98M38 58l12 16M50 58 38 74" />
      </g>
      <circle cx="44" cy="25" r="3" fill="#f0abfc" style={{ filter: 'drop-shadow(0 0 4px #d946ef)' }} />
      {[10, 17, 24].map((r, i) => <path key={r} d={`M${44 + r * .7} ${25 - r * .7}a${r} ${r} 0 0 1 0 ${r * 1.4}`} fill="none" stroke="#e879f9" strokeOpacity={1 - i * .25} strokeWidth="1.6" />)}
      {/* modulated wave */}
      <path d={am} fill="none" stroke="#38bdf8" strokeWidth="1.6" style={{ filter: 'drop-shadow(0 0 2px #38bdf8)' }} />
      <path d="M70 41q18-8 36 0t36 0" fill="none" stroke="#f0abfc" strokeDasharray="2 2" strokeWidth=".9" />
      <path d="M70 55q18 8 36 0t36 0" fill="none" stroke="#f0abfc" strokeDasharray="2 2" strokeWidth=".9" />
      {/* receiver dish */}
      <path d="M160 40a22 22 0 0 0 16 34z" fill="#334155" stroke="#cbd5e1" strokeWidth="1.2" />
      <path d="M168 57l-10-8" stroke="#cbd5e1" strokeWidth="1.2" /><circle cx="157" cy="48" r="2" fill="#fbbf24" />
      <path d="M170 66l6 30M164 96h18" stroke="#94a3b8" strokeWidth="1.6" />
      <T x={106} y={78} c="#cbd5e1" s={6}>AM · FM · PSK</T>
    </svg>
  )
}

/* noisy time signal → FFT block → spectrum bars */
export function DspArt() {
  const sig = Array.from({ length: 50 }, (_, i) => {
    const x = 10 + i * 1.3, y = 55 - 11 * Math.sin(i * .5) - 5 * Math.sin(i * 1.7 + 1)
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join('')
  const bars = [6, 34, 9, 4, 18, 5, 3, 2, 4, 2]
  return (
    <svg viewBox="0 0 200 110" aria-hidden>
      <Backdrop id="ecd" glow="#8b5cf6" at={[100, 60]} />
      <path d="M10 82h64M10 82V28" stroke="#475569" strokeWidth="1" />
      <path d={sig} fill="none" stroke="#e879f9" strokeWidth="1.8" style={{ filter: 'drop-shadow(0 0 2px #e879f9)' }} />
      <T x={42} y={94} c="#94a3b8" s={5.5} w={600}>x(t)</T>
      {/* FFT block */}
      <path d="M78 55h10" stroke="#cbd5e1" strokeWidth="1.3" /><path d="M86 52l3 3-3 3" fill="none" stroke="#cbd5e1" strokeWidth="1.3" />
      <rect x="90" y="41" width="28" height="28" rx="5" fill="#1e1b4b" stroke="#8b5cf6" strokeWidth="1.8" style={{ filter: 'drop-shadow(0 0 5px #8b5cf6)' }} />
      <T x={104} y={58} c="#ddd6fe" s={8} w={800}>FFT</T>
      <path d="M118 55h10" stroke="#cbd5e1" strokeWidth="1.3" /><path d="M126 52l3 3-3 3" fill="none" stroke="#cbd5e1" strokeWidth="1.3" />
      {/* spectrum */}
      <path d="M132 82h60M132 82V28" stroke="#475569" strokeWidth="1" />
      {bars.map((h, i) => <rect key={i} x={135 + i * 5.6} y={82 - h * 1.4} width="3.6" height={h * 1.4} rx="1" fill={h > 15 ? '#a78bfa' : '#6366f1'} opacity={h > 15 ? 1 : .75} />)}
      <T x={162} y={94} c="#94a3b8" s={5.5} w={600}>|X(f)|</T>
    </svg>
  )
}

/* microcontroller board wired to an LED and a push button */
export function EmbeddedArt() {
  return (
    <svg viewBox="0 0 200 110" aria-hidden>
      <Backdrop id="ece" glow="#22c55e" at={[95, 60]} />
      <defs><linearGradient id="eceB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0e7490" /><stop offset="1" stopColor="#155e75" /></linearGradient></defs>
      {/* board */}
      <rect x="34" y="26" width="104" height="66" rx="5" fill="url(#eceB)" stroke="#67e8f9" strokeOpacity=".6" />
      {Array.from({ length: 14 }, (_, i) => <rect key={i} x={44 + i * 6.4} y="29" width="4" height="5" rx=".6" fill="#0f172a" />)}
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={50 + i * 6.4} y="84" width="4" height="5" rx=".6" fill="#0f172a" />)}
      <rect x="22" y="42" width="18" height="14" rx="2" fill="#94a3b8" /><rect x="24" y="64" width="14" height="14" rx="2" fill="#1f2937" />
      {/* MCU */}
      <rect x="70" y="48" width="44" height="22" rx="2" fill="#111827" stroke="#334155" />
      {Array.from({ length: 8 }, (_, i) => <g key={i}><rect x={73 + i * 5.2} y="45" width="2" height="3" fill="#cbd5e1" /><rect x={73 + i * 5.2} y="70" width="2" height="3" fill="#cbd5e1" /></g>)}
      <T x={92} y={61} c="#e2e8f0" s={5.5} w={800}>ATmega328P</T>
      <circle cx="128" cy="40" r="2" fill="#22c55e" style={{ filter: 'drop-shadow(0 0 3px #22c55e)' }} />
      <circle cx="128" cy="48" r="2" fill="#f59e0b" />
      {/* wires → LED + button */}
      <path d="M95 31C120 6 150 6 162 30" fill="none" stroke="#ef4444" strokeWidth="1.6" />
      <path d="M108 31C130 16 166 22 172 54" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
      <path d="M158 30h8l-4 10z" fill="#4ade80" style={{ filter: 'drop-shadow(0 0 6px #22c55e)' }} />
      <circle cx="162" cy="31" r="9" fill="#4ade80" opacity=".18" />
      <path d="M160 40v8M164 40v8" stroke="#cbd5e1" strokeWidth="1" />
      <rect x="164" y="54" width="16" height="16" rx="2" fill="#334155" stroke="#94a3b8" /><circle cx="172" cy="62" r="4.5" fill="#1f2937" stroke="#64748b" />
    </svg>
  )
}

/* sensor node publishing to the cloud, phone dashboard reading back */
export function IotArt() {
  return (
    <svg viewBox="0 0 200 110" aria-hidden>
      <Backdrop id="eci" glow="#14b8a6" at={[100, 40]} />
      {/* cloud */}
      <path d="M78 42a12 12 0 0 1 4-23 16 16 0 0 1 30-4 13 13 0 0 1 14 15 10 10 0 0 1-2 12z" fill="#0f2f3a" stroke="#2dd4bf" strokeWidth="1.8" style={{ filter: 'drop-shadow(0 0 5px #14b8a6)' }} />
      <T x={101} y={33} c="#99f6e4" s={6.5} w={800}>MQTT</T>
      {/* links */}
      <path d="M58 70Q66 48 82 44" fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="3 2.5" />
      <path d="M142 70Q134 48 120 44" fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="3 2.5" />
      <circle cx="68" cy="52" r="1.8" fill="#fbbf24" /><circle cx="132" cy="52" r="1.8" fill="#fbbf24" />
      {/* ESP32 node */}
      <rect x="26" y="68" width="46" height="26" rx="3" fill="#1e293b" stroke="#94a3b8" />
      <rect x="40" y="72" width="22" height="16" rx="1.5" fill="#cbd5e1" /><T x={51} y={82} c="#0f172a" s={4.6} w={800}>ESP32</T>
      <path d="M30 74h6M30 78h6M30 82h6" stroke="#475569" strokeWidth="1.4" />
      <circle cx="18" cy="80" r="6" fill="#1f2937" stroke="#f97316" /><path d="M18 76v6" stroke="#f97316" strokeWidth="1.6" /><circle cx="18" cy="83" r="1.8" fill="#f97316" />
      <T x={18} y={95} c="#94a3b8" s={4.6} w={600}>Temp</T>
      {/* phone */}
      <rect x="132" y="62" width="26" height="40" rx="4" fill="#0f172a" stroke="#94a3b8" />
      <rect x="135" y="67" width="20" height="28" rx="1.5" fill="#0b3b3a" />
      <T x={145} y={77} c="#5eead4" s={6.5} w={800}>27°C</T>
      <path d="M137 90l4-4 4 2 4-5 4 3" fill="none" stroke="#38bdf8" strokeWidth="1.1" />
      {/* wifi */}
      {[5, 9, 13].map(r => <path key={r} d={`M${172 - r * .7} ${76 - r * .7}a${r} ${r} 0 0 1 ${r * 1.4} 0`} fill="none" stroke="#2dd4bf" strokeWidth="1.4" strokeOpacity=".8" />)}
      <circle cx="172" cy="76" r="1.6" fill="#2dd4bf" />
    </svg>
  )
}

/* Verilog snippet compiled onto a chip die with a timing waveform */
export function VlsiArt() {
  return (
    <svg viewBox="0 0 200 110" aria-hidden>
      <Backdrop id="ecv" glow="#a855f7" at={[130, 55]} />
      {/* code panel */}
      <rect x="10" y="18" width="78" height="56" rx="5" fill="#111827" stroke="#334155" />
      <circle cx="17" cy="24" r="1.6" fill="#ef4444" /><circle cx="22" cy="24" r="1.6" fill="#f59e0b" /><circle cx="27" cy="24" r="1.6" fill="#22c55e" />
      <text fontFamily="ui-monospace,Consolas,monospace" fontSize="5.4" fontWeight="600">
        <tspan x="15" y="36" fill="#c084fc">module</tspan><tspan fill="#e2e8f0"> counter(</tspan>
        <tspan x="15" y="44" fill="#38bdf8">  input</tspan><tspan fill="#e2e8f0"> clk, rst,</tspan>
        <tspan x="15" y="52" fill="#38bdf8">  output reg</tspan><tspan fill="#e2e8f0"> [3:0] q);</tspan>
        <tspan x="15" y="60" fill="#c084fc">always</tspan><tspan fill="#e2e8f0"> @(</tspan><tspan fill="#fbbf24">posedge</tspan><tspan fill="#e2e8f0"> clk)</tspan>
        <tspan x="15" y="68" fill="#e2e8f0">  q &lt;= q + 1;</tspan>
      </text>
      <path d="M92 46h12" stroke="#cbd5e1" strokeWidth="1.3" /><path d="M102 43l3 3-3 3" fill="none" stroke="#cbd5e1" strokeWidth="1.3" />
      {/* chip */}
      {Array.from({ length: 7 }, (_, i) => <g key={i} fill="#cbd5e1">
        <rect x={121 + i * 7} y="14" width="3" height="7" rx=".6" /><rect x={121 + i * 7} y="71" width="3" height="7" rx=".6" />
        <rect x="108" y={27 + i * 7} width="7" height="3" rx=".6" /><rect x="171" y={27 + i * 7} width="7" height="3" rx=".6" /></g>)}
      <rect x="114" y="20" width="58" height="52" rx="4" fill="#1e1033" stroke="#a855f7" strokeWidth="1.8" style={{ filter: 'drop-shadow(0 0 6px #a855f7)' }} />
      <rect x="122" y="28" width="42" height="36" rx="2" fill="none" stroke="#c084fc" strokeOpacity=".5" />
      <path d="M126 34h14v8h10v-6h10M126 46h8v10h22M142 50h8v8" fill="none" stroke="#c084fc" strokeOpacity=".7" strokeWidth=".9" />
      {/* timing waveform */}
      <path d="M14 92h6v-7h6v7h6v-7h6v7h6v-7h6v7h6v-7h6v7h6" fill="none" stroke="#22c55e" strokeWidth="1.4" />
      <T x={92} y={91} c="#94a3b8" s={5} a="start">clk</T>
      <path d="M110 92h10l2-7h20l2 7h20l2-7h20" fill="none" stroke="#fbbf24" strokeWidth="1.3" />
      <T x={131} y={98} c="#fbbf24" s={4.6}>q=1</T><T x={154} y={98} c="#fbbf24" s={4.6}>q=2</T>
    </svg>
  )
}

export default function EceModuleArt({ kind }: { kind: string }) {
  switch (kind) {
    case 'circuit': return <CircuitArt />
    case 'comm': return <CommArt />
    case 'dsp': return <DspArt />
    case 'embedded': return <EmbeddedArt />
    case 'iot': return <IotArt />
    default: return <VlsiArt />
  }
}
