/* Motors drawn cut open, so the student sees what makes them run: current in the windings, the magnetic
   field, and the rotor that the field turns. The rotation follows the simulated speed, in slow motion. */
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** degrees on the screen per second for each rpm: 1500 rpm is shown as about one turn in 1.7 s */
const SLOW = 0.144
/** calls draw(angle) on every frame while something turns; speed changes never make the picture jump */
function useTurn(rpm: number, draw: (deg: number) => void) {
  const sp = useRef(rpm), a = useRef(0), fn = useRef(draw)
  sp.current = Number.isFinite(rpm) ? rpm : 0; fn.current = draw
  const moving = Math.abs(sp.current) > 1
  useEffect(() => {
    fn.current(a.current)
    if (!moving || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0, last = performance.now()
    const tick = (t: number) => { a.current = (a.current + sp.current * SLOW * Math.min(0.1, (t - last) / 1000)) % 360; last = t; fn.current(a.current); id = requestAnimationFrame(tick) }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [moving])
}
/** turns its content about 0, 0 */
export function Turn({ rpm, children }: { rpm: number; children: ReactNode }) {
  const g = useRef<SVGGElement>(null)
  useTurn(rpm, d => g.current?.setAttribute('transform', `rotate(${d.toFixed(2)})`))
  return <g ref={g}>{children}</g>
}
/** a round bar seen from the side: marks on its surface travel across it as it turns */
export function Roller({ x, y, w, h, rpm, fill, mark = '#1e293b', n = 3 }: { x: number; y: number; w: number; h: number; rpm: number; fill: string; mark?: string; n?: number }) {
  const g = useRef<SVGGElement>(null)
  useTurn(rpm, d => { [...(g.current?.children || [])].forEach((e, i) => { const a = ((d + (i * 360) / n) * Math.PI) / 180, c = Math.cos(a); e.setAttribute('y', (Math.sin(a) * h * 0.47 - c).toFixed(2)); e.setAttribute('height', Math.max(0, c * 2.4).toFixed(2)); e.setAttribute('opacity', c > 0 ? (0.25 + c * 0.55).toFixed(2) : '0') }) })
  return <g transform={`translate(${x} ${y})`}><rect y={-h / 2} width={w} height={h} rx={Math.min(3, h / 6)} fill={fill} stroke="#0f172a" strokeWidth=".8" /><g ref={g}>{Array.from({ length: n }, (_, i) => <rect key={i} width={w} height="0" fill={mark} />)}</g></g>
}

const pol = (deg: number, r: number): [number, number] => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r]
const p2 = (deg: number, r: number) => pol(deg, r).map(v => v.toFixed(1)).join(' ')
const PH = ['#ef4444', '#facc15', '#3b82f6']

export type MotorKind = 'im' | 'sync' | 'dc'
/** the open end of a motor, radius 100, centred on 0, 0.
    im: three-phase (or single-phase) stator and cage rotor · sync: same stator, magnet-pole rotor · dc: field poles, armature, commutator and brushes */
export function MotorFace({ kind, rpm, field = rpm, live }: { kind: MotorKind; rpm: number; field?: number; live: boolean }) {
  const id = useId().replace(/[^\w-]/g, '')
  return <g>
    <defs>
      <radialGradient id={`${id}n`}><stop offset="0" stopColor="#ff5a4d" stopOpacity=".95" /><stop offset="1" stopColor="#ff5a4d" stopOpacity="0" /></radialGradient>
      <radialGradient id={`${id}s`}><stop offset="0" stopColor="#4da3ff" stopOpacity=".95" /><stop offset="1" stopColor="#4da3ff" stopOpacity="0" /></radialGradient>
      <radialGradient id={`${id}i`} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#a9b6c8" /><stop offset=".6" stopColor="#66758c" /><stop offset="1" stopColor="#3a475b" /></radialGradient>
      <clipPath id={`${id}c`}><circle r="89" /></clipPath>
    </defs>
    <circle r="100" fill="url(#rlBlue)" stroke="#0b1d4d" strokeWidth="2" /><circle r="90" fill="#0b1324" stroke="#0b1d4d" />
    {[45, 135, 225, 315].map(d => { const [x, y] = pol(d, 95); return <circle key={d} cx={x} cy={y} r="3.4" fill="url(#rlSilver)" stroke="#0f172a" strokeWidth=".6" /> })}
    {kind === 'dc' ? <>
      <circle r="84" fill="none" stroke={`url(#${id}i)`} strokeWidth="11" />
      {/* field poles with their coils */}
      {[0, 180].map(d => <g key={d} transform={`rotate(${d})`}><path d="M-80 -17H-64V-32Q-50 -19 -50 0Q-50 19 -64 32V17H-80Z" fill={`url(#${id}i)`} stroke="#1e293b" /><g className={live ? 'mt-hot' : ''}>{[-1, 1].map(k => <rect key={k} x="-79" y={k < 0 ? -31 : 18} width="14" height="13" rx="3" fill="url(#rlCopper)" stroke="#7c2d12" />)}</g></g>)}
      <text x="-71" y="4.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#7f1d1d">N</text><text x="71" y="4.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1e3a8a">S</text>
      <Turn rpm={rpm}>
        <circle r="46" fill={`url(#${id}i)`} stroke="#1e293b" />
        {Array.from({ length: 12 }, (_, i) => <g key={i} transform={`rotate(${i * 30})`}><rect x="33" y="-4.6" width="12.5" height="9.2" rx="2" fill="#1e293b" /><circle cx="40" r="3.7" fill={i ? 'url(#rlCopper)' : '#fff'} className={live ? 'mt-hot' : ''} /><path d="M34 0H20" stroke="#d9773a" strokeWidth="1.6" /></g>)}
        <circle r="19" fill="#c77b3b" stroke="#7c2d12" />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${p2(i * 30 + 15, 9)}L${p2(i * 30 + 15, 19)}`} stroke="#3b1a08" strokeWidth="1.6" />)}
        <circle r="8.5" fill="url(#rlSilver)" stroke="#0f172a" /><rect x="-1.6" y="-8.5" width="3.2" height="5" fill="#0f172a" />
      </Turn>
      {/* carbon brushes and their leads */}
      {[-1, 1].map(k => <g key={k}><path d={`M0 ${k * 90}V${k * 30}`} stroke="#d9773a" strokeWidth="3" /><rect x="-5" y={k < 0 ? -31 : 19} width="10" height="12" rx="1.5" fill="#111827" stroke="#94a3b8" strokeWidth=".8" />{live && <circle cy={k * 19.5} r="2.4" fill="#fff3b0" className="mt-spark" />}</g>)}
      {live && <g className="mt-in"><path d="M-50 -15H50M-50 0H50M-50 15H50" fill="none" stroke="#67e8f9" strokeWidth="2" strokeDasharray="5 9" className="mt-flux" opacity=".75" />
        {/* the force on the armature: up on the N side, down on the S side */}
        {[1, -1].map(k => <path key={k} transform={`scale(${k})`} d="M-54 24V-22M-60 -13L-54 -24L-48 -13" fill="none" stroke="#4ade80" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />)}</g>}
    </> : <>
      {/* stator iron with 24 slots, two per phase in every pole */}
      <circle r="71" fill="none" stroke={`url(#${id}i)`} strokeWidth="36" />
      {Array.from({ length: 24 }, (_, i) => <g key={i} transform={`rotate(${i * 15 + 7.5})`}><rect x="54" y="-4.9" width="20" height="9.8" rx="3" fill="#111c31" /><g className={live ? 'mt-ac' : ''} style={live ? { animationDelay: `${-(Math.floor(i / 2) % 3) * 0.37}s`, color: PH[Math.floor(i / 2) % 3] } : undefined}>{[58.5, 69].map(x => <circle key={x} cx={x} r="4.1" fill={PH[Math.floor(i / 2) % 3]} stroke="#0b1324" strokeWidth=".7" />)}</g></g>)}
      <circle r="53" fill="#0b1324" />
      {live && <g className="mt-in" clipPath={`url(#${id}c)`}><Turn rpm={field}>{[0, 90, 180, 270].map((d, i) => <g key={d} transform={`rotate(${d})`}><ellipse cx="64" rx="27" ry="31" fill={`url(#${id}${i % 2 ? 's' : 'n'})`} /><text x="82" y="0" transform="rotate(90 82 0)" textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="800" fill="#fff">{i % 2 ? 'S' : 'N'}</text></g>)}</Turn></g>}
      <Turn rpm={rpm}>
        {kind === 'im' ? <><circle r="50" fill={`url(#${id}i)`} stroke="#1e293b" />{Array.from({ length: 16 }, (_, i) => <circle key={i} cx={pol(i * 22.5, 42.5)[0]} cy={pol(i * 22.5, 42.5)[1]} r="4.6" fill={i ? '#f1b27a' : '#fff'} stroke="#7c2d12" className={live ? 'mt-hot' : ''} />)}<circle r="34" fill="none" stroke="#334155" strokeWidth="1.5" />{[0, 90, 180, 270].map(d => <circle key={d} cx={pol(d + 45, 24)[0]} cy={pol(d + 45, 24)[1]} r="5" fill="#1e293b" />)}</>
          : [0, 90, 180, 270].map((d, i) => <g key={d} transform={`rotate(${d})`}><path d="M8 -9H32V-20Q48 -14 50 0Q48 14 32 20V9H8Z" fill={i % 2 ? '#3b82f6' : '#ef4444'} stroke="#0f172a" />{[-1, 1].map(k => <rect key={k} x="17" y={k < 0 ? -17 : 9} width="14" height="8" rx="2" fill="url(#rlCopper)" stroke="#7c2d12" />)}<text x="40" y="0" transform="rotate(90 40 0)" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="800" fill="#fff">{i % 2 ? 'N' : 'S'}</text></g>)}
        <circle r="13" fill="url(#rlSilver)" stroke="#0f172a" /><rect x="-2" y="-13" width="4" height="7" fill="#0f172a" />
      </Turn>
    </>}
  </g>
}

/** the whole machine: open end towards the student, finned body going back to the right, feet on the bench */
export function OpenMotor({ cx, cy, r, back, floor, label, c = 'blue', ...face }: { cx: number; cy: number; r: number; back: number; floor: number; label: string; c?: 'blue' | 'grey'; kind: MotorKind; rpm: number; field?: number; live: boolean }) {
  const fill = c === 'blue' ? 'url(#rlBlue)' : 'url(#rlMetal)', e = 20, R = r * 0.97
  return <g>
    <path d={`M${cx - r * 0.7} ${floor}V${floor - 9}H${cx - r * 0.5}L${cx - r * 0.42} ${cy + r * 0.8}H${cx + r * 0.42}L${cx + r * 0.5} ${floor - 9}H${cx + r * 0.7}V${floor}Z`} fill="#16213a" stroke="#0b1220" />
    <rect x={back - 62} y={cy + R - 6} width="44" height={floor - cy - R + 6} fill="#16213a" stroke="#0b1220" />
    <path d={`M${cx} ${cy - R}H${back - e}A${e} ${R} 0 0 1 ${back - e} ${cy + R}H${cx}Z`} fill={fill} stroke="#0b1220" strokeWidth="1.4" />
    {Array.from({ length: 11 }, (_, i) => { const k = Math.sin(((i - 5) / 5.4) * (Math.PI / 2)); return <path key={i} d={`M${cx} ${cy + R * k}H${back - e - 6 + e * Math.sqrt(1 - k * k)}`} stroke="#050b1c" strokeWidth="2" opacity=".45" /> })}
    {back - e - cx - r > 62 && <g><rect x={cx + r + 12} y={cy - 15} width={back - e - cx - r - 20} height="30" rx="3" fill="url(#rlSilver)" stroke="#0f172a" /><text x={(cx + r + back - e - 8) / 2 + 2} y={cy + 4.5} textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0f172a">{label}</text></g>}
    <g transform={`translate(${cx} ${cy}) scale(${r / 100})`}><MotorFace {...face} /></g>
  </g>
}
