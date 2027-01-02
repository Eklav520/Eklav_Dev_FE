/* Lab equipment drawn the way it looks on the bench, and the current moving through the wires.
   Shared by the circuit diagrams and the guided benches. Parts are centred on 0, 0 and lie along the x axis. */
const num = (t?: string) => { const m = t?.replace('−', '-').match(/(-?[\d.]+)\s*([kMmµ])?/); return m ? parseFloat(m[1]) * ({ k: 1e3, M: 1e6, m: 1e-3, µ: 1e-6 }[m[2] || ''] ?? 1) : NaN }

export const RealDefs = () => (
  <defs>
    <linearGradient id="rlMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b4a63" /><stop offset=".5" stopColor="#243049" /><stop offset="1" stopColor="#172036" /></linearGradient>
    <linearGradient id="rlSilver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f1f5f9" /><stop offset=".5" stopColor="#94a3b8" /><stop offset="1" stopColor="#475569" /></linearGradient>
    <linearGradient id="rlClay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f5deb3" /><stop offset=".45" stopColor="#d6b07a" /><stop offset="1" stopColor="#8f6a3c" /></linearGradient>
    <linearGradient id="rlCopper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffc38f" /><stop offset=".4" stopColor="#d9773a" /><stop offset="1" stopColor="#7c3410" /></linearGradient>
    <linearGradient id="rlCan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cb8ff" /><stop offset=".4" stopColor="#1f5fbf" /><stop offset="1" stopColor="#0c2a5e" /></linearGradient>
    <linearGradient id="rlBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b9df5" /><stop offset=".5" stopColor="#1d4fb8" /><stop offset="1" stopColor="#14306e" /></linearGradient>
    <radialGradient id="rlDial" cx=".5" cy=".35" r=".75"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d5dce6" /></radialGradient>
    <radialGradient id="rlDot"><stop offset="0" stopColor="#fff9d6" /><stop offset=".35" stopColor="#fde047" /><stop offset="1" stopColor="#fde047" stopOpacity="0" /></radialGradient>
  </defs>
)

/* ── moving current ── */
/** the separate runs of a path made of straight lines (M, L, H, V, Z), each with its length */
function runs(d: string): { d: string; len: number }[] {
  const out: { d: string; len: number }[] = []
  let x = 0, y = 0, sx = 0, sy = 0
  for (const [, c, a] of d.matchAll(/([MLHVZ])([^MLHVZ]*)/g)) {
    const n = (a.match(/-?[\d.]+/g) || []).map(Number), go = (nx: number, ny: number) => { const r = out[out.length - 1]; r.len += Math.hypot(nx - x, ny - y); r.d += `L${nx} ${ny}`; x = nx; y = ny }
    if (c === 'M') { x = sx = n[0]; y = sy = n[1]; out.push({ d: `M${x} ${y}`, len: 0 }); for (let i = 2; i < n.length; i += 2) go(n[i], n[i + 1]) }
    else if (c === 'L') for (let i = 0; i < n.length; i += 2) go(n[i], n[i + 1])
    else if (c === 'H') n.forEach(v => go(v, y))
    else if (c === 'V') n.forEach(v => go(x, v))
    else go(sx, sy)
  }
  return out.filter(r => r.len > 4)
}
/** When the supply comes on, the wire lights up from its start to its end; then glowing charges travel along it, at the same speed everywhere. */
export const Flow = ({ d, gap = 44, speed = 52 }: { d: string; gap?: number; speed?: number }) => (
  <g className="rl-flow">{runs(d).map((r, k) => { const n = Math.max(1, Math.round(r.len / gap)), dur = r.len / speed; return <g key={r.d + k}>
    <path d={r.d} pathLength={1} className="rl-live" />
    <g className="rl-dots">{Array.from({ length: n }, (_, i) => (
      <circle key={i} r="5.5" fill="url(#rlDot)"><animateMotion path={r.d} dur={`${dur.toFixed(2)}s`} begin={`${(-dur * i / n).toFixed(2)}s`} repeatCount="indefinite" /></circle>))}</g></g> })}</g>
)

/* ── two-terminal parts, 60 long ── */
const BAND = ['#111827', '#7c3f12', '#dc2626', '#f97316', '#facc15', '#16a34a', '#2563eb', '#7c3aed', '#9ca3af', '#f8fafc']
const Lead = () => <path d="M-30 0H30" stroke="#cbd5e1" strokeWidth="2.6" />
/** carbon resistor; the bands follow the colour code of its value */
export function ResBody({ text }: { text?: string }) {
  const v = num(text); let b = ['#7c3f12', '#111827', '#dc2626']
  if (v >= 1) { const e = Math.floor(Math.log10(v) + 1e-9), two = Math.round(v / 10 ** (e - 1)); b = [BAND[Math.floor(two / 10) % 10], BAND[two % 10], e < 1 ? '#d4a017' : BAND[Math.min(9, e - 1)]] }
  return <g><Lead /><rect x="-22" y="-8.5" width="11" height="17" rx="6" fill="url(#rlClay)" /><rect x="11" y="-8.5" width="11" height="17" rx="6" fill="url(#rlClay)" /><rect x="-16" y="-6.5" width="32" height="13" fill="url(#rlClay)" />
    {b.map((c, i) => <rect key={i} x={-12 + i * 7} y="-6.5" width="3.6" height="13" fill={c} />)}<rect x="12.5" y="-8" width="3.2" height="16" fill="#d4a017" /><rect x="-18" y="-5.6" width="36" height="2" rx="1" fill="#fff" opacity=".45" /></g>
}
/** copper coil on an iron core */
export const CoilBody = () => <g><Lead /><rect x="-25" y="-4" width="50" height="8" rx="2" fill="#475569" stroke="#1e293b" />{Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${-21 + i * 4.5} 8q-3.4 -8 1.6 -16`} fill="none" stroke="url(#rlCopper)" strokeWidth="3.8" strokeLinecap="round" />)}{Array.from({ length: 10 }, (_, i) => <circle key={`h${i}`} cx={-20.6 + i * 4.5} cy="-4.5" r="1" fill="#ffe3c7" opacity=".8" />)}</g>
/** can-type capacitor */
export const CapBody = () => <g><Lead /><rect x="-17" y="-10" width="34" height="20" rx="4.5" fill="url(#rlCan)" stroke="#0b1f45" /><rect x="7" y="-10" width="6" height="20" fill="#cfe2ff" /><path d="M8.5 0H11.5" stroke="#0c2a5e" strokeWidth="1.8" /><rect x="-17" y="-10" width="4" height="20" rx="2" fill="url(#rlSilver)" /><rect x="-12" y="-8" width="18" height="2.4" rx="1.2" fill="#fff" opacity=".4" /></g>

/* ── instruments ── */
/** moving-needle panel meter; centre = zero in the middle. The needle follows the reading (the range changes by itself). */
export function DialMeter({ r = 19, t, val, on, centre }: { r?: number; t: string; val?: string; on?: boolean; centre?: boolean }) {
  const x = on === false ? NaN : num(val), a = Math.abs(x)
  const p = !Number.isFinite(x) || a < 1e-12 ? 0 : centre ? Math.sign(x) * Math.min(1, Math.log10(1 + Math.abs(parseFloat((val || '').replace('−', '-')))) / 3.2) : a / 10 ** Math.ceil(Math.log10(a) - 1e-9)
  const deg = centre ? p * 52 : -52 + Math.max(0, p) * 104
  const pt = (d: number, k: number) => `${(Math.sin((d * Math.PI) / 180) * r * k).toFixed(1)} ${(-Math.cos((d * Math.PI) / 180) * r * k + r * 0.22).toFixed(1)}`
  return <g><circle r={r} fill="url(#rlSilver)" stroke="#0b1220" strokeWidth="1" /><circle r={r * 0.84} fill="url(#rlDial)" stroke="#334155" strokeWidth=".8" />
    <path d={`M${pt(-52, 0.82)}A${r * 0.82} ${r * 0.82} 0 0 1 ${pt(52, 0.82)}`} fill="none" stroke="#334155" strokeWidth="1" />
    {[-52, -26, 0, 26, 52].map(d => <path key={d} d={`M${pt(d, 0.82)}L${pt(d, 0.66)}`} stroke="#334155" strokeWidth="1" />)}
    <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: `0px ${r * 0.22}px`, transition: 'transform .7s cubic-bezier(.3,1.3,.5,1)' }}><path d={`M0 ${r * 0.22}V${-r * 0.5}`} stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" /></g>
    <circle cy={r * 0.22} r={r * 0.1} fill="#1e293b" /><text y={r * 0.68} textAnchor="middle" fontSize={r * 0.48} fontWeight="800" fill="#0f172a">{t}</text></g>
}
export const Scope = ({ on }: { on?: boolean }) => <g><rect x="-27" y="-19" width="54" height="38" rx="5" fill="url(#rlMetal)" stroke="#94a3b8" /><rect x="-22" y="-14" width="31" height="24" rx="2.5" fill="#04241a" stroke="#0f172a" /><path d="M-22 -2H9M-6.5 -14V10" stroke="#14532d" strokeWidth=".8" />
  <path d="M-20 -2q3.5 -13 7 0t7 0t7 0t6 0" fill="none" stroke={on ? '#4ade80' : '#166534'} strokeWidth="1.6" />{[-9, 0, 9].map(y => <circle key={y} cx="18" cy={y} r="3.2" fill="url(#rlSilver)" stroke="#0f172a" strokeWidth=".6" />)}<text x="-6" y="16.5" fontSize="6.5" textAnchor="middle" fontWeight="800" fill="#cbd5e1">CRO</text></g>
/** bench supply: + terminal at the top, − at the bottom */
export const Supply = ({ kind }: { kind: 'dc' | 'ac' | 'is' }) => <g><rect x="-25" y="-21" width="50" height="42" rx="5" fill="url(#rlMetal)" stroke="#94a3b8" /><rect x="-20" y="-11" width="25" height="17" rx="2.5" fill="#03150e" stroke="#0f172a" />
  {kind === 'ac' ? <path d="M-17 -2.5q5 -11 9.5 0t9.5 0" fill="none" stroke="#4ade80" strokeWidth="1.8" /> : kind === 'is' ? <path d="M-7.5 4V-8M-11 -4L-7.5 -8.5L-4 -4" fill="none" stroke="#4ade80" strokeWidth="1.8" /> : <text x="-7.5" y="2" textAnchor="middle" fontSize="11" fontWeight="800" fill="#4ade80" fontFamily="ui-monospace,Consolas,monospace">DC</text>}
  <circle cx="14.5" cy="-3" r="5.6" fill="url(#rlSilver)" stroke="#0f172a" strokeWidth=".8" /><path d="M14.5 -3L17.5 -7" stroke="#0f172a" strokeWidth="1.5" /><circle cx="14.5" cy="10" r="2" fill="#22c55e" />
  <circle cy="-20" r="4" fill="#dc2626" stroke="#450a0a" /><circle cy="20" r="4" fill="#111827" stroke="#64748b" /></g>
/** metal instrument case */
export const Case = ({ w, h, c, fill }: { w: number; h: number; c: string; fill?: string }) => <g><rect x={-w / 2} y={-h / 2 + 2} width={w} height={h} rx="7" fill="#000" opacity=".35" /><rect x={-w / 2} y={-h / 2} width={w} height={h} rx="7" fill={fill || 'url(#rlMetal)'} stroke="#64748b" strokeWidth="1.2" /><rect x={-w / 2 + 1} y={-h / 2 + 1} width={w - 2} height="3.4" rx="1.7" fill={c} opacity=".9" />
  {w >= 90 && h >= 40 && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => <circle key={`${a}${b}`} cx={a * (w / 2 - 6)} cy={b * (h / 2 - 6) + (b < 0 ? 3 : 0)} r="1.9" fill="url(#rlSilver)" />)}</g>
/** decade resistance box with its row of knobs */
export const Decade = ({ w, h, c, angle = 0 }: { w: number; h: number; c: string; angle?: number }) => <g><Case w={w} h={h} c={c} />{[-36, -12, 12, 36].map((x, i) => <g key={x} transform={`translate(${x} ${h / 2 - 13})`}><circle r="8" fill="#0b1220" stroke="#94a3b8" strokeWidth="1" /><path d="M0 0V-6" stroke="#f8fafc" strokeWidth="1.8" strokeLinecap="round" transform={`rotate(${(angle * (i + 1) * 37) % 300 - 150})`} /></g>)}</g>
