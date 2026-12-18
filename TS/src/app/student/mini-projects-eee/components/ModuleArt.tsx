/* Illustrations for the EEE lab cards (Power Electronics, Control Systems, Power Systems,
   Measurements). Drawn in a 200 × 110 box; the backdrop overflows so the card art area is filled. */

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

/* AC in → thyristor module on a heatsink → controlled DC out */
export function PeArt() {
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="pe" glow="#ff7a1a" at={[100, 70]} />
      <defs>
        <linearGradient id="peBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#475569" /><stop offset="1" stopColor="#1e293b" /></linearGradient>
        <linearGradient id="peSink" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#64748b" /><stop offset=".5" stopColor="#cbd5e1" /><stop offset="1" stopColor="#64748b" /></linearGradient>
        <linearGradient id="peCu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fdba74" /><stop offset="1" stopColor="#c2410c" /></linearGradient>
        <filter id="peGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" /></filter>
      </defs>
      {/* heatsink */}
      {Array.from({ length: 11 }, (_, i) => <rect key={i} x={60 + i * 7.6} y="70" width="3.6" height="26" rx="1" fill="url(#peSink)" />)}
      <rect x="57" y="66" width="86" height="6" rx="1.5" fill="#94a3b8" />
      {/* module */}
      <rect x="62" y="34" width="76" height="33" rx="4" fill="url(#peBody)" stroke="#94a3b8" strokeOpacity=".5" />
      <rect x="66" y="38" width="68" height="7" rx="2" fill="#0f172a" opacity=".7" />
      <text x="100" y="43.5" textAnchor="middle" fill="#fdba74" fontSize="5.5" fontWeight="800" letterSpacing=".6">THYRISTOR BRIDGE</text>
      {[76, 100, 124].map(x => <g key={x}><rect x={x - 7} y="24" width="14" height="12" rx="2" fill="url(#peCu)" /><circle cx={x} cy="30" r="3.4" fill="#e2e8f0" stroke="#475569" /><path d={`M${x - 2} 30h4M${x} 28v4`} stroke="#475569" strokeWidth=".9" /></g>)}
      {[0, 1, 2, 3].map(i => <rect key={i} x={70 + i * 17} y="50" width="10" height="10" rx="1.5" fill="#0b1220" stroke="#334155" />)}
      <circle cx="132" cy="61" r="1.6" fill="#22c55e" style={{ filter: 'drop-shadow(0 0 2px #22c55e)' }} />
      {/* AC in */}
      <path d="M8 52q6.5-18 13 0t13 0 13 0" fill="none" stroke="#38bdf8" strokeWidth="2.2" />
      <path d="M8 52q6.5-18 13 0t13 0 13 0" fill="none" stroke="#38bdf8" strokeWidth="4" opacity=".35" filter="url(#peGlow)" />
      <text x="27" y="74" textAnchor="middle" fill="#7dd3fc" fontSize="7" fontWeight="800">AC</text>
      {/* DC out: phase-controlled half waves */}
      <path d="M152 60h3.5l1.2-10q2.3 -7 4.8 0l2 10h3.5l1.2-10q2.3 -7 4.8 0l2 10h3.5l1.2-10q2.3 -7 4.8 0l2 10" fill="none" stroke="#ff8a3d" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M152 60h3.5l1.2-10q2.3 -7 4.8 0l2 10h3.5l1.2-10q2.3 -7 4.8 0l2 10h3.5l1.2-10q2.3 -7 4.8 0l2 10" fill="none" stroke="#ff8a3d" strokeWidth="4.2" opacity=".35" filter="url(#peGlow)" />
      <text x="172" y="74" textAnchor="middle" fill="#fdba74" fontSize="7" fontWeight="800">DC</text>
      <path d="M46 46h12M144 46h8" stroke="#64748b" strokeWidth="1.2" strokeDasharray="2 2" />
    </svg>
  )
}

/* closed-loop block diagram with a step response underneath */
export function ControlArt() {
  const blk = (x: number, label: string, c: string, w = 30) => (
    <g>
      <rect x={x} y="22" width={w} height="20" rx="4" fill="#0f1b31" stroke={c} strokeWidth="1.6" style={{ filter: `drop-shadow(0 0 4px ${c}66)` }} />
      <text x={x + w / 2} y="35.5" textAnchor="middle" fill="#fff" fontSize="8.5" fontWeight="800" fontStyle="italic">{label}</text>
    </g>
  )
  const ar = (x: number, y: number) => <path d={`M${x - 4} ${y - 2.5}L${x} ${y}L${x - 4} ${y + 2.5}`} fill="#cbd5e1" />
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="ct" glow="#38bdf8" at={[100, 40]} />
      <g stroke="#cbd5e1" strokeWidth="1.2" fill="none">
        <path d="M14 32H40M50 32H64M94 32H108M138 32H186M162 32V58H120M90 58H45V37" />
      </g>
      {ar(40, 32)}{ar(64, 32)}{ar(108, 32)}{ar(186, 32)}
      <path d="M42.5 40.5L45 36.5L47.5 40.5" fill="#cbd5e1" />
      <circle cx="45" cy="32" r="5" fill="#0f1b31" stroke="#cbd5e1" strokeWidth="1.4" /><path d="M41.5 28.5l7 7M48.5 28.5l-7 7" stroke="#cbd5e1" strokeWidth=".9" />
      <text x="37" y="27" fill="#4ade80" fontSize="7" fontWeight="800">+</text><text x="48" y="46" fill="#f87171" fontSize="8" fontWeight="800">−</text>
      {blk(64, 'C(s)', '#ff8a3d')}{blk(108, 'G(s)', '#38bdf8')}
      <rect x="90" y="50" width="30" height="16" rx="4" fill="#0f1b31" stroke="#a78bfa" strokeWidth="1.4" /><text x="105" y="61" textAnchor="middle" fill="#fff" fontSize="7.5" fontWeight="800" fontStyle="italic">H(s)</text>
      <text x="14" y="27" fill="#94a3b8" fontSize="7" fontStyle="italic">R(s)</text><text x="172" y="27" fill="#94a3b8" fontSize="7" fontStyle="italic">Y(s)</text>
      {/* step response */}
      <path d="M22 101H186M22 101V72" stroke="#475569" strokeWidth=".8" />
      <path d="M22 80H186" stroke="#94a3b8" strokeWidth=".8" strokeDasharray="3 2" />
      <path d="M22 101C40 101 44 72 58 72S74 84 84 82S100 78 110 79.5S130 80.5 186 80" fill="none" stroke="#4ade80" strokeWidth="3.6" opacity=".25" />
      <path d="M22 101C40 101 44 72 58 72S74 84 84 82S100 78 110 79.5S130 80.5 186 80" fill="none" stroke="#4ade80" strokeWidth="1.8" />
      <circle cx="58" cy="72" r="1.8" fill="#fde047" /><text x="62" y="70" fill="#fde047" fontSize="6" fontWeight="700">Mp</text>
    </svg>
  )
}

/* sunset transmission corridor */
function Lattice({ x, base, h, o = 1 }: { x: number; base: number; h: number; o?: number }) {
  const w = h * 0.2, top = base - h, waist = base - h * 0.62, arm = h * 0.3
  return (
    <g opacity={o} stroke="#05070d" fill="none" strokeLinejoin="round" strokeWidth={Math.max(1, h / 45)}>
      <path d={`M${x - w} ${base}L${x - w * 0.28} ${waist}L${x - w * 0.18} ${top + h * 0.08}L${x} ${top}L${x + w * 0.18} ${top + h * 0.08}L${x + w * 0.28} ${waist}L${x + w} ${base}`} />
      {[0.15, 0.32, 0.5].map(t => { const y = base - h * t, hw = w - (w - w * 0.28) * (t / 0.38); return <path key={t} d={`M${x - hw} ${y}L${x + hw * 0.85} ${y - h * 0.16}M${x + hw} ${y}L${x - hw * 0.85} ${y - h * 0.16}M${x - hw} ${y}H${x + hw}`} strokeWidth={Math.max(0.6, h / 90)} /> })}
      <path d={`M${x - arm} ${top + h * 0.2}H${x + arm}M${x - arm * 0.75} ${top + h * 0.36}H${x + arm * 0.75}M${x - arm} ${top + h * 0.2}L${x - w * 0.22} ${top + h * 0.3}M${x + arm} ${top + h * 0.2}L${x + w * 0.22} ${top + h * 0.3}`} />
    </g>
  )
}
export function PowerArt() {
  const towers: [number, number][] = [[18, 46], [76, 70], [150, 92], [196, 60]]
  const tip = (x: number, h: number, dy: number, dx: number): [number, number] => [x + dx * h * 0.3, 104 - h + h * dy]
  const span = (a: [number, number], b: [number, number]) => `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2} ${Math.max(a[1], b[1]) + 9} ${b[0]} ${b[1]}`
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <defs>
        <linearGradient id="pwSky" x1="0" y1="-60" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#0b1324" /><stop offset=".45" stopColor="#1e1b4b" /><stop offset=".68" stopColor="#9a3412" /><stop offset=".8" stopColor="#f97316" /><stop offset="1" stopColor="#7c2d12" /></linearGradient>
        <radialGradient id="pwSun" cx="112" cy="100" r="46" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fef3c7" /><stop offset=".25" stopColor="#fdba74" stopOpacity=".9" /><stop offset="1" stopColor="#f97316" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x="-300" y="-60" width="800" height="230" fill="url(#pwSky)" />
      <circle cx="112" cy="100" r="46" fill="url(#pwSun)" />
      {[[30, 18], [150, 12], [176, 30], [60, 8]].map(([x, y]) => <circle key={x} cx={x} cy={y} r=".7" fill="#fff" opacity=".7" />)}
      {towers.slice(0, -1).map((t, i) => { const n = towers[i + 1]; return [-1, 0, 1].map(d => <path key={`${i}${d}`} d={span(tip(t[0], t[1], d === 0 ? 0.36 : 0.2, d * (d === 0 ? 0 : 1)), tip(n[0], n[1], d === 0 ? 0.36 : 0.2, d))} fill="none" stroke="#0b0f19" strokeWidth=".8" />) })}
      {towers.map(([x, h]) => <Lattice key={x} x={x} base={104} h={h} />)}
      <path d="M-300 104Q-40 98 60 103T200 101T500 104V170H-300Z" fill="#05070d" />
    </svg>
  )
}

/* digital storage oscilloscope with two live traces */
export function MeasureArt() {
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="ms" glow="#22c55e" at={[90, 50]} />
      <defs>
        <linearGradient id="msBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2e8f0" /><stop offset="1" stopColor="#94a3b8" /></linearGradient>
        <linearGradient id="msScr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#052e1a" /><stop offset="1" stopColor="#020617" /></linearGradient>
        <pattern id="msGrid" width="9.5" height="8" patternUnits="userSpaceOnUse" x="40" y="26"><path d="M9.5 0H0V8" fill="none" stroke="#22c55e" strokeOpacity=".22" strokeWidth=".5" /></pattern>
        <filter id="msGlow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="1.2" /></filter>
      </defs>
      <rect x="30" y="16" width="140" height="80" rx="7" fill="url(#msBody)" stroke="#475569" />
      <rect x="34" y="20" width="132" height="72" rx="5" fill="#1e293b" />
      <rect x="40" y="26" width="76" height="48" rx="2" fill="url(#msScr)" />
      <rect x="40" y="26" width="76" height="48" fill="url(#msGrid)" />
      <path d="M40 50H116M78 26V74" stroke="#22c55e" strokeOpacity=".35" strokeWidth=".6" />
      <path d="M40 50q4.75-18 9.5 0t9.5 0 9.5 0 9.5 0 9.5 0 9.5 0 9.5 0 9.5 0" fill="none" stroke="#fde047" strokeWidth="3" opacity=".45" filter="url(#msGlow)" />
      <path d="M40 50q4.75-18 9.5 0t9.5 0 9.5 0 9.5 0 9.5 0 9.5 0 9.5 0 9.5 0" fill="none" stroke="#fde047" strokeWidth="1.3" />
      <path d="M40 62h7v-14h12v14h12v-14h12v14h12v-14h12v14h7" fill="none" stroke="#22d3ee" strokeWidth="2.6" opacity=".4" filter="url(#msGlow)" />
      <path d="M40 62h7v-14h12v14h12v-14h12v14h12v-14h12v14h7" fill="none" stroke="#22d3ee" strokeWidth="1.1" />
      <text x="43" y="32" fill="#fde047" fontSize="4.5" fontWeight="800">CH1 2V</text><text x="64" y="32" fill="#22d3ee" fontSize="4.5" fontWeight="800">CH2 5V</text><text x="113" y="32" textAnchor="end" fill="#86efac" fontSize="4.5" fontWeight="800">50 Hz</text>
      {/* controls */}
      {[[132, 34, '#fde047'], [152, 34, '#22d3ee']].map(([x, y, c]) => <g key={x as number}><circle cx={x as number} cy={y as number} r="7" fill="#334155" stroke="#0f172a" /><circle cx={x as number} cy={y as number} r="4.4" fill="#475569" /><line x1={x as number} y1={(y as number) - 4} x2={x as number} y2={(y as number) - 1} stroke={c as string} strokeWidth="1.4" /></g>)}
      <circle cx="142" cy="56" r="8.5" fill="#334155" stroke="#0f172a" /><circle cx="142" cy="56" r="5.5" fill="#64748b" /><line x1="142" y1="56" x2="146" y2="52" stroke="#ff8a3d" strokeWidth="1.5" />
      {[0, 1, 2, 3].map(i => <rect key={i} x={124 + i * 9} y="70" width="7" height="4" rx="1" fill={i === 0 ? '#ff8a3d' : '#64748b'} />)}
      {[48, 66, 84].map((x, i) => <g key={x}><circle cx={x} cy="83" r="3.6" fill="#cbd5e1" stroke="#475569" /><circle cx={x} cy="83" r="1.4" fill="#1e293b" />{i < 2 && <path d={`M${x} 86.5C${x} 100 ${x + 30} 98 ${x + 40 + i * 10} 112`} fill="none" stroke={i === 0 ? '#fde047' : '#22d3ee'} strokeWidth="1.6" />}</g>)}
      <rect x="104" y="80" width="14" height="5" rx="1" fill="#0f172a" /><circle cx="160" cy="83" r="2" fill="#22c55e" style={{ filter: 'drop-shadow(0 0 2px #22c55e)' }} />
    </svg>
  )
}

/* RLC circuit with meters on a breadboard grid */
export function CircuitsArt() {
  const glow = (d: string, c: string, w = 1.8) => <g><path d={d} fill="none" stroke={c} strokeWidth={w + 2.6} opacity=".28" filter="url(#ccGlow)" /><path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" /></g>
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="cc" glow="#ff7a1a" at={[110, 55]} />
      <defs><filter id="ccGlow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="1.4" /></filter></defs>
      {glow('M40 34V20H62', '#cbd5e1', 1.4)}
      {glow('M62 20l3-6 5 12 5-12 5 12 5-12 3 6', '#ff8a3d', 2)}
      {glow('M88 20H104', '#cbd5e1', 1.4)}
      {glow('M104 20a5 5 0 0 1 10 0a5 5 0 0 1 10 0a5 5 0 0 1 10 0', '#4ade80', 2)}
      {glow('M134 20H160V44', '#cbd5e1', 1.4)}
      {glow('M152 44H168M152 50H168', '#38bdf8', 2.4)}
      {glow('M160 50V90H40V62', '#cbd5e1', 1.4)}
      <circle cx="40" cy="48" r="14" fill="#0b1324" stroke="#e2e8f0" strokeWidth="1.8" /><path d="M32 48q4-9 8 0t8 0" fill="none" stroke="#e2e8f0" strokeWidth="1.8" />
      <circle cx="100" cy="90" r="9" fill="#0b1324" stroke="#fdba74" strokeWidth="1.6" /><text x="100" y="93.5" textAnchor="middle" fill="#fdba74" fontSize="10" fontWeight="800">A</text>
      <path d="M134 20V62M134 82V90" stroke="#94a3b8" strokeWidth=".9" strokeDasharray="2.5 2" /><circle cx="134" cy="72" r="9" fill="#0b1324" stroke="#fdba74" strokeWidth="1.6" /><text x="134" y="75.5" textAnchor="middle" fill="#fdba74" fontSize="10" fontWeight="800">V</text>
      {[[40, 20], [160, 20], [160, 90], [134, 20], [134, 90]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.2" fill="#fbbf24" />)}
      <text x="75" y="35" textAnchor="middle" fill="#fdba74" fontSize="7" fontWeight="800">R</text><text x="119" y="35" textAnchor="middle" fill="#86efac" fontSize="7" fontWeight="800">L</text><text x="176" y="50" fill="#7dd3fc" fontSize="7" fontWeight="800">C</text>
    </svg>
  )
}

/* induction motor coupled to a load on a bedplate */
export function MachinesArt() {
  return (
    <svg viewBox="0 0 200 110" className="mx-mod-art" aria-hidden>
      <Backdrop id="mc" glow="#3b82f6" at={[90, 60]} />
      <defs>
        <linearGradient id="mcBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#93c5fd" /><stop offset=".35" stopColor="#2563eb" /><stop offset="1" stopColor="#1e3a8a" /></linearGradient>
        <linearGradient id="mcSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f1f5f9" /><stop offset=".5" stopColor="#94a3b8" /><stop offset="1" stopColor="#475569" /></linearGradient>
        <linearGradient id="mcGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fde047" /><stop offset="1" stopColor="#a16207" /></linearGradient>
        <linearGradient id="mcGrey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cbd5e1" /><stop offset="1" stopColor="#475569" /></linearGradient>
      </defs>
      <rect x="14" y="88" width="172" height="7" rx="2" fill="url(#mcSteel)" /><rect x="18" y="95" width="164" height="4" fill="#1e293b" />
      {/* motor */}
      <path d="M26 42h10v40H26a6 6 0 0 1-6-6V48a6 6 0 0 1 6-6z" fill="#1e3a8a" stroke="#0b1220" />
      <rect x="34" y="36" width="70" height="52" rx="9" fill="url(#mcBlue)" stroke="#0b1220" />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={41 + i * 7.4} x2={41 + i * 7.4} y1="39" y2="85" stroke="#0b1d4d" strokeWidth="2" opacity=".5" />)}
      <rect x="52" y="27" width="26" height="11" rx="2" fill="url(#mcBlue)" stroke="#0b1220" /><circle cx="59" cy="32.5" r="1.6" fill="#e2e8f0" /><circle cx="65" cy="32.5" r="1.6" fill="#e2e8f0" /><circle cx="71" cy="32.5" r="1.6" fill="#e2e8f0" />
      <rect x="40" y="86" width="10" height="4" fill="#0f172a" /><rect x="88" y="86" width="10" height="4" fill="#0f172a" />
      {/* shaft + coupling */}
      <rect x="104" y="57" width="22" height="9" fill="url(#mcSteel)" />
      <rect x="116" y="49" width="12" height="25" rx="2.5" fill="url(#mcGold)" stroke="#713f12" />
      <rect x="128" y="57" width="10" height="9" fill="url(#mcSteel)" />
      {/* load / dynamometer */}
      <rect x="138" y="40" width="42" height="48" rx="6" fill="url(#mcGrey)" stroke="#0f172a" />
      <circle cx="159" cy="62" r="15" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.4" />
      {[0, 60, 120].map(a => <line key={a} x1={159 - 12 * Math.cos((a * Math.PI) / 180)} y1={62 - 12 * Math.sin((a * Math.PI) / 180)} x2={159 + 12 * Math.cos((a * Math.PI) / 180)} y2={62 + 12 * Math.sin((a * Math.PI) / 180)} stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" opacity=".8" />)}
      <circle cx="159" cy="62" r="3" fill="#ff8a3d" />
      <path d="M60 14q8 -6 16 0" fill="none" stroke="#fde047" strokeWidth="1.4" opacity=".8" /><path d="M56 10q12 -9 24 0" fill="none" stroke="#fde047" strokeWidth="1.2" opacity=".45" />
    </svg>
  )
}
