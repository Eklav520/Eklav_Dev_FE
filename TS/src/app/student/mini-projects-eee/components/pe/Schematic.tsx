/* Circuit diagrams for the Power Electronics Lab. Devices are drawn at a centre point and rotated; current
   paths animate while the simulation runs. Colours are inline so the diagram prints in the report. */
import type { Sim } from './engine'
import type { ExecState } from './exec'
import { MOTOR, PDEFS, type PTopic } from './engine'

const INK = '#e2e8f0', WIRE = '#cbd5e1', MUT = '#94a3b8', VAL = '#fde68a', SCR = '#f43f5e', DIO = '#38bdf8', SW = '#a78bfa', PART = '#fbbf24'
type P = [number, number]

function Wire({ d, on }: { d: string; on?: boolean }) {
  return <g><path d={d} fill="none" stroke={WIRE} strokeWidth="2.4" strokeLinejoin="round" />{on && <path d={d} fill="none" stroke="#fde047" strokeWidth="1.6" className="em-flow" opacity=".85" />}</g>
}
const Dot = ({ p }: { p: P }) => <circle cx={p[0]} cy={p[1]} r="4" fill="#fbbf24" stroke="#0b1220" />
const T = ({ x, y, c = '#fff', s = 13, w = 800, a = 'middle', children, mono }: { x: number; y: number; c?: string; s?: number; w?: number; a?: 'start' | 'middle' | 'end'; children: React.ReactNode; mono?: boolean }) =>
  <text x={x} y={y} fill={c} fontSize={s} fontWeight={w} textAnchor={a} fontFamily={mono ? 'ui-monospace,Consolas,monospace' : undefined}>{children}</text>

/* thyristor / diode pointing in direction `rot` (0 = anode left → cathode right, −90 = upward) between two
   leads of total length 2·len */
function Dev({ c, rot = -90, kind, name, sub, gate = 'r', len = 40, glow, fire, dim, labelSide = 'r' }: { c: P; rot?: number; kind: 'scr' | 'd'; name?: string; sub?: string; gate?: 'r' | 'l'; len?: number; glow?: boolean; fire?: boolean; dim?: boolean; labelSide?: 'r' | 'l' | 't' | 'b' }) {
  const col = kind === 'scr' ? SCR : DIO
  const vert = Math.abs(rot % 180) === 90
  const lx = labelSide === 'r' ? c[0] + 22 : labelSide === 'l' ? c[0] - 22 : c[0], ly = labelSide === 't' ? c[1] - 24 : labelSide === 'b' ? c[1] + 34 : c[1] - 2
  const an = labelSide === 'r' ? 'start' : labelSide === 'l' ? 'end' : 'middle'
  return (
    <g>
      <g transform={`translate(${c[0]} ${c[1]}) rotate(${rot})`}>
        <line x1={-len} y1="0" x2="-13" y2="0" stroke={WIRE} strokeWidth="2.4" /><line x1="13" y1="0" x2={len} y2="0" stroke={WIRE} strokeWidth="2.4" />
        {glow && <path d="M-13 -14L13 0L-13 14Z" fill={col} opacity=".55" filter="url(#peGlow)" />}
        <g opacity={dim ? 0.38 : 1}>
          <path d="M-13 -14L13 0L-13 14Z" fill={col} stroke={glow ? '#fff' : col} strokeWidth={glow ? 2 : 1.5} strokeLinejoin="round" />
          <line x1="13" y1="-15" x2="13" y2="15" stroke={col} strokeWidth="3" />
        </g>
        {kind === 'scr' && <path d={gate === 'r' ? 'M8 4L18 18L26 18' : 'M8 -4L18 -18L26 -18'} fill="none" stroke={fire ? '#fde047' : col} strokeWidth={fire ? 3 : 2} opacity={dim && !fire ? 0.38 : 1} style={fire ? { filter: 'drop-shadow(0 0 4px #fde047)' } : undefined} />}
        {kind === 'scr' && fire && <path d={gate === 'r' ? 'M30 10l-5 8h4l-3 7 7-9h-4l3-6z' : 'M30 -26l-5 8h4l-3 7 7-9h-4l3-6z'} fill="#fde047" />}
      </g>
      {name && <T x={lx} y={ly} a={an} s={13}>{name}</T>}
      {sub && <T x={lx} y={ly + 15} a={an} s={11} c={MUT} w={700}>{sub}</T>}
      {!vert && null}
    </g>
  )
}
/* IGBT (or MOSFET) with optional anti-parallel diode; collector at the top for rot = 0 */
function Igbt({ c, name, diode, rot = 0, len = 40, glow, fire, dim }: { c: P; name?: string; diode?: boolean; rot?: number; len?: number; glow?: boolean; fire?: boolean; dim?: boolean }) {
  return (
    <g>
      <g transform={`translate(${c[0]} ${c[1]}) rotate(${rot})`}>
        <path d={`M0 ${-len}V-16L-8 -9M0 ${len}V16L-8 9`} fill="none" stroke={WIRE} strokeWidth="2.4" />
        {glow && <rect x="-18" y="-18" width="20" height="36" fill={SW} opacity=".55" filter="url(#peGlow)" />}
        <g opacity={dim ? 0.38 : 1}>
          <line x1="-9" y1="-14" x2="-9" y2="14" stroke={glow ? '#fff' : SW} strokeWidth="3" />
          <line x1="-15" y1="-12" x2="-15" y2="12" stroke={SW} strokeWidth="2.4" />
          <path d="M-8 9L0 16M-4 15.5L0 16L-1.5 11.5" stroke={SW} strokeWidth="2" fill="none" />
        </g>
        <path d="M-15 0H-26" stroke={fire ? '#fde047' : SW} strokeWidth={fire ? 3 : 2.2} style={fire ? { filter: 'drop-shadow(0 0 4px #fde047)' } : undefined} />
        {fire && <path d="M-30 -14l-5 8h4l-3 7 7-9h-4l3-6z" fill="#fde047" />}
        {diode && <g><path d={`M0 -24H18V24H0`} fill="none" stroke={WIRE} strokeWidth="1.8" /><path d="M11 8L25 8L18 -6Z" fill={DIO} stroke={DIO} /><line x1="10" y1="-7" x2="26" y2="-7" stroke={DIO} strokeWidth="2.4" /></g>}
      </g>
      {name && <T x={c[0] + (diode ? 34 : 14)} y={c[1] + 4} a="start" s={13}>{name}</T>}
    </g>
  )
}
/* two-terminal passive / source between a and b */
function Part({ k, a, b, name, value, side = 'r', on }: { k: 'R' | 'L' | 'C' | 'E' | 'ac' | 'dc' | 'M'; a: P; b: P; name?: string; value?: string; side?: 'r' | 'l' | 't' | 'b'; on?: boolean }) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
  const h = k === 'ac' || k === 'dc' || k === 'M' ? 22 : k === 'C' || k === 'E' ? 7 : 26
  const lead = len / 2 - h
  let body: JSX.Element
  if (k === 'R') body = <path d="M-26 0L-22 -8L-14 8L-6 -8L2 8L10 -8L18 8L22 0L26 0" fill="none" stroke={PART} strokeWidth="2.6" strokeLinejoin="round" />
  else if (k === 'L') body = <path d="M-26 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0" fill="none" stroke={PART} strokeWidth="2.6" />
  else if (k === 'C') body = <g stroke={PART} strokeWidth="3"><line x1="-7" y1="-15" x2="-7" y2="15" /><line x1="7" y1="-15" x2="7" y2="15" /></g>
  else if (k === 'E') body = <g stroke={PART} strokeWidth="3"><line x1="-7" y1="-16" x2="-7" y2="16" /><line x1="7" y1="-9" x2="7" y2="9" strokeWidth="4" /></g>
  else body = <circle r="22" fill="#0b1220" stroke={INK} strokeWidth="2.2" />
  const lx = side === 'r' ? mx + h + 12 : side === 'l' ? mx - h - 12 : mx
  const ly = side === 't' ? my - h - 22 : side === 'b' ? my + h + 18 : my - (value ? 3 : -5)
  const an = side === 'r' ? 'start' : side === 'l' ? 'end' : 'middle'
  return (
    <g>
      <Wire d={`M${a[0]} ${a[1]}L${a[0] + ((b[0] - a[0]) * lead) / len} ${a[1] + ((b[1] - a[1]) * lead) / len}`} on={on} />
      <Wire d={`M${b[0] - ((b[0] - a[0]) * lead) / len} ${b[1] - ((b[1] - a[1]) * lead) / len}L${b[0]} ${b[1]}`} on={on} />
      <g transform={`translate(${mx} ${my}) rotate(${ang})`}>{body}</g>
      {k === 'ac' && <path d={`M${mx - 12} ${my}q6 -13 12 0t12 0`} fill="none" stroke={INK} strokeWidth="2.2" />}
      {k === 'dc' && <g fill={INK} fontWeight="800" textAnchor="middle"><text x={mx} y={my - 4} fontSize="15">+</text><text x={mx} y={my + 15} fontSize="17">−</text></g>}
      {k === 'M' && <text x={mx} y={my + 6} textAnchor="middle" fill={INK} fontSize="17" fontWeight="800">M</text>}
      {name && <T x={lx} y={ly} a={an}>{name}</T>}
      {value && <T x={lx} y={ly + 15} a={an} s={11.5} c={MUT} w={700}>{value}</T>}
    </g>
  )
}
const Vo = ({ x, y1, y2, label = 'V₀', read }: { x: number; y1: number; y2: number; label?: string; read?: string }) => (
  <g>
    <defs><marker id="peArr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={INK} /></marker></defs>
    <line x1={x} y1={y1 + 8} x2={x} y2={y2 - 8} stroke={INK} strokeWidth="1.6" markerStart="url(#peArr)" markerEnd="url(#peArr)" />
    <rect x={x - (read ? 40 : 16)} y={(y1 + y2) / 2 - 13} width={read ? 80 : 32} height={read ? 44 : 22} rx="5" fill="#0e1a30" />
    <T x={x} y={(y1 + y2) / 2 + 4} s={15}>{label}</T>
    {read && <T x={x} y={(y1 + y2) / 2 + 24} s={11.5} c={VAL} mono>{read}</T>}
  </g>
)
const Card = ({ x, y, w = 150, title, lines }: { x: number; y: number; w?: number; title: string; lines: string[] }) => (
  <g>
    <rect x={x} y={y} width={w} height={34 + lines.length * 16} rx="8" fill="rgba(15,27,49,.9)" stroke="rgba(148,163,184,.35)" />
    <T x={x + 10} y={y + 20} a="start" s={12} c="#fdba74">{title}</T>
    {lines.map((l, i) => <T key={l} x={x + 10} y={y + 38 + i * 16} a="start" s={11.5} c={INK} w={600}>{l}</T>)}
  </g>
)
const Tag = ({ p, t, dir = 'l' }: { p: P; t: string; dir?: 'l' | 'r' }) => (
  <g>
    <path d={dir === 'l' ? `M${p[0]} ${p[1]}l-10 -9h-18v18h18z` : `M${p[0]} ${p[1]}l10 -9h18v18h-18z`} fill="#1e293b" stroke="#fb923c" strokeWidth="1.6" />
    <T x={dir === 'l' ? p[0] - 18 : p[0] + 19} y={p[1] + 4.5} s={12} c="#fdba74">{t}</T>
  </g>
)

const f1 = (x: number | undefined, d = 1) => (x !== undefined && Number.isFinite(x) ? x.toFixed(d) : '—')

export default function PeSchematic({ id, v, sim, on, at }: { id: string; v: Record<string, number>; sim: Sim; on: boolean; at?: ExecState | null }) {
  const k = PDEFS[id].kind, o = sim.out
  /* with `at` (cycle playback) only the devices conducting at that instant light up */
  const st = (n: string) => {
    if (!on) return { glow: false }
    if (!at) return { glow: true }
    const lit = at.on.has(n) || (n.startsWith('S') && at.on.has('D' + n.slice(1)))
    return { glow: lit, fire: at.gate.has(n), dim: !lit }
  }
  const won = on && (!at || at.flow)
  const box = (children: JSX.Element) => (
    <svg viewBox="0 0 760 300" className="ec-sch" role="img" aria-label="Circuit diagram">
      <defs><filter id="peGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4" /></filter></defs>
      {children}
    </svg>
  )
  const RL = (x: number, top: number, bot: number, opts: { L?: boolean; E?: boolean; M?: boolean }) => {
    const n = 1 + (opts.L ? 1 : 0) + (opts.E || opts.M ? 1 : 0), seg = (bot - top) / n
    const out: JSX.Element[] = []
    let y = top
    out.push(<Part key="R" k="R" a={[x, y]} b={[x, y + seg]} name={opts.M ? 'R_a' : 'R'} value={opts.M ? `${MOTOR.Ra} Ω` : `${v.R} Ω`} on={won} />); y += seg
    if (opts.L) { out.push(<Part key="L" k="L" a={[x, y]} b={[x, y + seg]} name="L" value={`${opts.M ? v.La : v.L} mH`} on={won} />); y += seg }
    if (opts.M) out.push(<g key="M"><Part k="M" a={[x, y]} b={[x, y + seg]} name="DC Motor" value={on ? `E_b = ${f1(o.Eb)} V` : 'Separately excited'} on={won} /><path d={`M${x - 60} ${y + seg / 2 - 18}a5 5 0 0 1 0 10a5 5 0 0 1 0 10a5 5 0 0 1 0 10a5 5 0 0 1 0 10`} fill="none" stroke={PART} strokeWidth="2.2" /><T x={x - 72} y={y + seg / 2 + 4} a="end" s={11} c={MUT} w={700}>Field</T></g>)
    else if (opts.E) out.push(<Part key="E" k="E" a={[x, y]} b={[x, y + seg]} name="E" value={`${v.E} V`} on={won} />)
    return out
  }

  /* ── single-phase bridge (full converter, semi-converter, DC drive) ── */
  if (k === 'fw' || k === 'semi' || k === 'drive') {
    const semi = k === 'semi', drive = k === 'drive'
    const xl = 240, xr = 440, yt = 50, yb = 262, ym = 156, xL = 640
    return box(<g>
      <Card x={14} y={20} title="Firing Circuit" lines={[`α = ${v.a}°`, semi ? 'Pulses → T₁, T₃' : 'Pulses → T₁ … T₄', `Sync: ${v.f} Hz supply`]} />
      <Card x={14} y={150} title={drive ? 'Motor' : 'Supply'} lines={drive ? ['220 V, 1500 rpm', `R_a ${MOTOR.Ra} Ω, Kφ ${MOTOR.Kphi}`, `T_L = ${v.TL} N·m`] : [`V_s = ${v.Vs} V rms`, `V_m = ${(Math.SQRT2 * v.Vs).toFixed(1)} V`, `f = ${v.f} Hz`]} />
      <Wire d={`M${xl} ${yt}H${xL}`} on={won} /><Wire d={`M${xl} ${yb}H${xL}`} on={won} />
      <Wire d={`M${xl} ${ym}H${340 - 22}M${340 + 22} ${ym}H${xr}`} on={won} />
      <Part k="ac" a={[318, ym]} b={[362, ym]} />
      <T x={340} y={ym + 42} s={12}>AC Supply</T><T x={340} y={ym + 57} s={11} c={MUT} w={700}>{v.Vs} V, {v.f} Hz</T>
      <Dev c={[xl, (yt + ym) / 2]} kind="scr" name="T₁" {...st('T₁')} labelSide="l" len={53} />
      <Dev c={[xr, (yt + ym) / 2]} kind="scr" name="T₃" {...st('T₃')} len={53} />
      <Dev c={[xl, (ym + yb) / 2]} kind={semi ? 'd' : 'scr'} name={semi ? 'D₄' : 'T₄'} {...st(semi ? 'D₄' : 'T₄')} labelSide="l" len={53} />
      <Dev c={[xr, (ym + yb) / 2]} kind={semi ? 'd' : 'scr'} name={semi ? 'D₂' : 'T₂'} {...st(semi ? 'D₂' : 'T₂')} len={53} />
      <Dot p={[xl, ym]} /><Dot p={[xr, ym]} /><Dot p={[xl, yt]} /><Dot p={[xl, yb]} />
      <Vo x={drive ? 525 : 560} y1={yt} y2={yb} label={drive ? 'Vₐ' : 'V₀'} read={on ? `${f1(o.Vo)} V` : undefined} />
      {RL(xL, yt, yb, drive ? { L: true, M: true } : { L: v.load >= 1, E: k === 'fw' && v.load === 2 })}
      {on && <T x={xL + 14} y={yb + 26} a="start" s={11.5} c={VAL} mono>I₀ = {f1(o.Io, 2)} A</T>}
    </g>)
  }
  /* ── half-wave ── */
  if (k === 'hw') {
    const yt = 60, yb = 250, xs = 230, xL = 600
    return box(<g>
      <Card x={14} y={20} title="Firing Circuit" lines={[`α = ${v.a}°`, 'Pulse → T₁', `Sync: ${v.f} Hz`]} />
      <Part k="ac" a={[xs, yt]} b={[xs, yb]} name="AC Supply" value={`${v.Vs} V, ${v.f} Hz`} side="l" on={won} />
      <Wire d={`M${xs} ${yt}H330`} on={won} /><Dev c={[370, yt]} rot={0} kind="scr" name="T₁" labelSide="t" {...st('T₁')} />
      <Wire d={`M410 ${yt}H${xL}`} on={won} /><Wire d={`M${xs} ${yb}H${xL}`} on={won} />
      {v.load === 2 && <><Dev c={[470, (yt + yb) / 2]} kind="d" name="D_F" sub="Freewheeling" {...st('D_F')} len={95} labelSide="l" /><Dot p={[470, yt]} /><Dot p={[470, yb]} /></>}
      <Vo x={530} y1={yt} y2={yb} read={on ? `${f1(o.Vo)} V` : undefined} />
      {RL(xL, yt, yb, { L: v.load >= 1 })}
      {on && <T x={xL + 14} y={yb + 26} a="start" s={11.5} c={VAL} mono>I₀ = {f1(o.Io, 2)} A</T>}
    </g>)
  }
  /* ── three-phase bridge (net labels a, b, c) ── */
  if (k === '3ph') {
    const yt = 40, yb = 268, ym = 154, xs = [300, 400, 500], xL = 650
    return box(<g>
      <g>
        {[0, 1, 2].map(i => { const y = 70 + i * 85; return <g key={i}><Part k="ac" a={[60, y]} b={[150, y]} /><Wire d={`M150 ${y}H170`} /><Tag p={[200, y]} t={'abc'[i]} dir="l" /><T x={105} y={y - 30} s={12}>{`v_${'abc'[i]}n`}</T></g> })}
        <Wire d="M60 70V240" /><Dot p={[60, 155]} /><T x={48} y={159} a="end" s={12}>n</T>
        <T x={105} y={288} s={11.5} c={MUT} w={700}>{v.Vs} V (line), {v.f} Hz</T>
      </g>
      <Wire d={`M${xs[0]} ${yt}H${xL}`} on={won} /><Wire d={`M${xs[0]} ${yb}H${xL}`} on={won} />
      {xs.map((x, i) => <g key={x}>
        <Dev c={[x, (yt + ym) / 2]} kind="scr" name={['T₁', 'T₃', 'T₅'][i]} {...st(['T₁', 'T₃', 'T₅'][i])} len={57} />
        <Dev c={[x, (ym + yb) / 2]} kind="scr" name={['T₄', 'T₆', 'T₂'][i]} {...st(['T₄', 'T₆', 'T₂'][i])} len={57} />
        <Wire d={`M${x} ${ym}H${x - 22}`} /><Tag p={[x - 22, ym]} t={'abc'[i]} dir="l" /><Dot p={[x, ym]} />
      </g>)}
      <Vo x={575} y1={yt} y2={yb} read={on ? `${f1(o.Vo)} V` : undefined} />
      {RL(xL, yt, yb, { L: v.load >= 1 })}
    </g>)
  }
  /* ── chopper ── */
  if (k === 'chop') {
    const yt = 60, yb = 250, xL = 620
    return box(<g>
      <Card x={14} y={20} title="PWM Controller" lines={[`D = ${v.D}`, `f = ${v.fs} Hz`, `T_on = ${((v.D / v.fs) * 1000).toFixed(2)} ms`]} />
      <Part k="dc" a={[200, yt]} b={[200, yb]} name="V_dc" value={`${v.Vdc} V`} side="l" on={won} />
      <Wire d={`M200 ${yt}H${300}`} on={won} />
      <Igbt c={[340, yt]} rot={90} len={40} {...st('S')} /><T x={340} y={yt - 30} s={13}>S (IGBT)</T>
      <Wire d={`M380 ${yt}H${xL}`} on={won} /><Wire d={`M200 ${yb}H${xL}`} on={won} />
      <Dev c={[450, (yt + yb) / 2]} kind="d" name="D_F" sub="Freewheeling" {...st('D_F')} len={95} labelSide="l" /><Dot p={[450, yt]} /><Dot p={[450, yb]} />
      <Vo x={540} y1={yt} y2={yb} read={on ? `${f1(o.Vo)} V` : undefined} />
      {RL(xL, yt, yb, { L: v.load >= 1, E: v.load === 2 })}
      {on && <T x={xL + 14} y={yb + 26} a="start" s={11.5} c={VAL} mono>I₀ = {f1(o.Io, 2)} A</T>}
    </g>)
  }
  /* ── H-bridge inverter ── */
  if (k === 'inv') {
    const yt = 40, yb = 268, ym = 154, xa = 300, xb = 560
    return box(<g>
      <Card x={14} y={20} w={170} title="Gate Driver" lines={[['Square wave', `Quasi-square 2δ=${v.w}°`, 'SPWM bipolar', 'SPWM unipolar'][v.mode], v.mode >= 2 ? `m_a = ${v.ma}, m_f = ${v.mf}` : `f₀ = ${v.fo} Hz`, 'Dead time 2 µs']} />
      <Part k="dc" a={[200, yt + 40]} b={[200, yb - 40]} name="V_dc" value={`${v.Vdc} V`} side="l" />
      <Wire d={`M200 ${yt + 40}V${yt}H${xb}M200 ${yb - 40}V${yb}H${xb}`} on={won} />
      <Part k="C" a={[250, yt]} b={[250, yb]} />
      <Dot p={[250, yt]} /><Dot p={[250, yb]} /><T x={266} y={ym + 4} a="start" s={12}>C_dc</T>
      <Igbt c={[xa, (yt + ym) / 2]} name="S₁" diode len={57} {...st('S₁')} />
      <Igbt c={[xa, (ym + yb) / 2]} name="S₄" diode len={57} {...st('S₄')} />
      <Igbt c={[xb, (yt + ym) / 2]} name="S₃" diode len={57} {...st('S₃')} />
      <Igbt c={[xb, (ym + yb) / 2]} name="S₂" diode len={57} {...st('S₂')} />
      <Dot p={[xa, ym]} /><Dot p={[xb, ym]} />
      <Part k="R" a={[xa, ym]} b={[430, ym]} name="R" value={`${v.R} Ω`} side="t" on={won} />
      <Part k="L" a={[430, ym]} b={[xb, ym]} name="L" value={`${v.L} mH`} side="t" on={won} />
      <T x={430} y={ym + 34} s={14}>v₀ →</T>
      {on && <T x={430} y={ym + 52} s={11.5} c={VAL} mono>{f1(o.Vorms)} V rms · {f1(o.Iorms, 2)} A</T>}
      <T x={xa - 4} y={ym + 22} a="end" s={12} c="#fdba74">A</T><T x={xb + 4} y={ym + 22} a="start" s={12} c="#fdba74">B</T>
    </g>)
  }
  /* ── AC voltage controller ── */
  if (k === 'acvc') {
    const yt = 70, yb = 250, xs = 200, xL = 620
    return box(<g>
      <Card x={14} y={20} title="Firing Circuit" lines={[`α = ${v.a}°`, v.gate ? 'Pulse train α → 180°' : 'Single 10° pulse', 'T₁ at α, T₂ at 180° + α']} />
      <Part k="ac" a={[xs, yt]} b={[xs, yb]} name="AC Supply" value={`${v.Vs} V, ${v.f} Hz`} side="l" on={won} />
      <Wire d={`M${xs} ${yt}H300M300 ${yt - 30}V${yt + 30}M440 ${yt - 30}V${yt + 30}`} on={won} />
      <Dot p={[300, yt]} /><Dot p={[440, yt]} />
      <Dev c={[370, yt - 30]} rot={0} kind="scr" name="T₁" labelSide="t" len={70} {...st('T₁')} />
      <Dev c={[370, yt + 30]} rot={180} kind="scr" name="T₂" labelSide="b" gate="l" len={70} {...st('T₂')} />
      <Wire d={`M440 ${yt}H${xL}`} on={won} /><Wire d={`M${xs} ${yb}H${xL}`} on={won} />
      <Vo x={530} y1={yt} y2={yb} label="v₀" read={on ? `${f1(o.Vorms)} V rms` : undefined} />
      {RL(xL, yt, yb, { L: v.load >= 1 })}
      {on && <T x={xL + 14} y={yb + 26} a="start" s={11.5} c={VAL} mono>I₀ = {f1(o.Iorms, 2)} A rms</T>}
    </g>)
  }
  /* ── DC-DC converters ── */
  if (k === 'buck' || k === 'boost' || k === 'bb') {
    const yt = 70, yb = 250, xin = 120, xC = 490, xR = 650
    const Lpart = (a: P, b: P, side: 'r' | 't' = 't') => <Part k="L" a={a} b={b} name="L" value={`${v.L} µH`} side={side} on={won} />
    const common = <>
      <Part k="dc" a={[xin, yt]} b={[xin, yb]} name="V_in" value={`${v.Vin} V`} side="l" on={won} />
      <Part k="C" a={[xC, yt]} b={[xC, yb]} name="C" value={`${v.C} µF`} />
      <Part k="R" a={[xR, yt]} b={[xR, yb]} name="R" value={`${v.R} Ω`} on={won} />
      <Wire d={`M${xin} ${yb}H${xR}`} on={won} /><Dot p={[xC, yt]} /><Dot p={[xC, yb]} />
      <Card x={14} y={6} w={128} title="PWM" lines={[`D = ${v.D}, ${v.fs} kHz`]} />
    </>
    if (k === 'buck') return box(<g>{common}
      <Wire d={`M${xin} ${yt}H180`} on={won} /><Igbt c={[220, yt]} rot={90} {...st('S')} /><T x={220} y={yt - 30} s={12.5}>S</T>
      <Wire d={`M260 ${yt}H300`} on={won} /><Dot p={[300, yt]} />
      <Dev c={[300, (yt + yb) / 2]} kind="d" name="D" len={90} {...st('D')} />
      {Lpart([300, yt], [440, yt])}<Wire d={`M440 ${yt}H${xR}`} on={won} />
      <Vo x={585} y1={yt} y2={yb} read={on ? `${f1(o.Vo, 2)} V` : undefined} />
    </g>)
    if (k === 'boost') return box(<g>{common}
      <Wire d={`M${xin} ${yt}H170`} on={won} />{Lpart([170, yt], [300, yt])}<Dot p={[320, yt]} /><Wire d={`M300 ${yt}H360`} on={won} />
      <Igbt c={[320, (yt + yb) / 2]} len={90} {...st('S')} /><T x={284} y={(yt + yb) / 2 + 4} a="end" s={12.5}>S</T>
      <Dev c={[400, yt]} rot={0} kind="d" name="D" labelSide="t" {...st('D')} />
      <Wire d={`M440 ${yt}H${xR}`} on={won} />
      <Vo x={585} y1={yt} y2={yb} read={on ? `${f1(o.Vo, 2)} V` : undefined} />
    </g>)
    return box(<g>{common}
      <Wire d={`M${xin} ${yt}H170`} on={won} /><Igbt c={[210, yt]} rot={90} {...st('S')} /><T x={210} y={yt - 30} s={12.5}>S</T>
      <Wire d={`M250 ${yt}H330`} on={won} /><Dot p={[330, yt]} />
      {Lpart([330, yt], [330, yb], 'r')}
      <Dev c={[420, yt]} rot={180} kind="d" name="D" labelSide="t" {...st('D')} />
      <Wire d={`M460 ${yt}H${xR}`} on={won} />
      <T x={xR + 30} y={yt + 4} s={16} c="#fca5a5">−</T><T x={xR + 30} y={yb + 4} s={16} c="#86efac">+</T>
      <Vo x={585} y1={yt} y2={yb} read={on ? `${f1(o.Vo, 2)} V` : undefined} />
    </g>)
  }
  /* ── cycloconverter ── */
  const yt = 60, yb = 250, xL = 640
  const Group = ({ y, name, dir }: { y: number; name: string; dir: 1 | -1 }) => {
    const gs = st(dir > 0 ? 'P' : 'N')
    return (
    <g opacity={gs.dim ? 0.5 : 1}>
      {gs.glow && <rect x="296" y={y - 38} width="198" height="76" rx="12" fill={dir > 0 ? '#fb923c' : '#38bdf8'} opacity=".35" filter="url(#peGlow)" />}
      <rect x="300" y={y - 34} width="190" height="68" rx="10" fill="rgba(30,41,59,.85)" stroke={gs.glow ? '#fff' : dir > 0 ? '#fb923c' : '#38bdf8'} strokeWidth={gs.glow ? 2.4 : 1.8} />
      <T x={395} y={y - 12} s={13} c={dir > 0 ? '#fdba74' : '#7dd3fc'}>{name}</T>
      {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(${338 + i * 38} ${y + 12}) rotate(${dir > 0 ? 0 : 180}) scale(.55)`}><path d="M-13 -14L13 0L-13 14Z" fill={SCR} /><line x1="13" y1="-15" x2="13" y2="15" stroke={SCR} strokeWidth="3" /></g>)}
      {gs.fire && <T x={478} y={y - 12} a="end" s={11} c="#fde047">⚡ gated</T>}
    </g>
    )
  }
  return box(<g>
    <Card x={14} y={20} title="Group Selection" lines={[`f₀ = f / ${v.N} = ${(v.f / v.N).toFixed(2)} Hz`, `α = ${v.a}°`, 'P → N blanking']} />
    <Part k="ac" a={[210, yt + 20]} b={[210, yb - 20]} name="AC Supply" value={`${v.Vs} V, ${v.f} Hz`} side="l" on={won} />
    <Wire d={`M210 ${yt + 20}V${yt}H300M210 ${yb - 20}V${yb}H300`} on={won} />
    <Wire d={`M270 ${yt}V${yt + 40}H300M270 ${yb}V${yb - 40}H300`} />
    <Group y={yt + 34} name="P-converter (+ half)" dir={1} />
    <Group y={yb - 34} name="N-converter (− half)" dir={-1} />
    <Wire d={`M490 ${yt + 34}H520V${yt}H${xL}M490 ${yb - 34}H520V${yb}H${xL}`} on={won} />
    <Vo x={570} y1={yt} y2={yb} label="v₀" read={on ? `${f1(o.Vorms)} V rms` : undefined} />
    {RL(xL, yt, yb, {})}
    {on && <T x={xL + 14} y={yb + 26} a="start" s={11.5} c={VAL} mono>f₀ = {f1(o.fo, 2)} Hz</T>}
  </g>)
}

/* topic icons for the converter-family tiles */
export function PeTopicIcon({ t }: { t: PTopic }) {
  const s = { fill: 'none', stroke: '#fff', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const d = (x: number, y: number, r = 0, sc = 0.6) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(${sc})`}><path d="M-12 -12L12 0L-12 12Z" fill="#fff" /><line x1="12" y1="-13" x2="12" y2="13" stroke="#fff" strokeWidth="3.4" /></g>
  return (
    <svg viewBox="0 0 92 30" className="ec-ticon" aria-hidden>
      {t === 'rect' && <g><path d="M46 3L60 15L46 27L32 15Z" {...s} />{d(39, 9, -45)}{d(53, 9, 45)}{d(39, 21, 45)}{d(53, 21, -45)}<path d="M16 15H30M62 15H76" {...s} /></g>}
      {t === 'chop' && <g><path d="M8 15H34M34 6V24M40 9V21M40 10L52 4M40 20L52 26M52 26V15M56 15H84" {...s} /><path d="M37 15H31" {...s} /></g>}
      {t === 'inv' && <g><rect x="22" y="3" width="48" height="24" rx="2" {...s} />{d(34, 10, -90, 0.5)}{d(58, 10, -90, 0.5)}{d(34, 21, -90, 0.5)}{d(58, 21, -90, 0.5)}<path d="M4 15H20M72 15c4-9 8-9 12 0" {...s} /></g>}
      {t === 'acvc' && <g><path d="M6 15H30M62 15H86M30 6V24M62 6V24" {...s} />{d(46, 9, 0, 0.62)}{d(46, 21, 180, 0.62)}<path d="M30 9H34M58 9H62M30 21H34M58 21H62" {...s} /></g>}
      {t === 'dcdc' && <g><path d="M4 22l6-5M8 20l2-3l1 4" {...s} /><path d="M14 10a4 4 0 0 1 8 0a4 4 0 0 1 8 0a4 4 0 0 1 8 0M42 10H50" {...s} />{d(58, 10, 0, 0.55)}<path d="M66 10H72M76 6V14M80 10H88M84 6V14" {...s} /></g>}
      {t === 'cyclo' && <g><path d="M8 13c6-16 12-16 18 0s12 16 18 0" {...s} /><path d="M50 22H82M76 17L82 22L76 27" {...s} /><path d="M56 8c6-6 12-6 18 0" {...s} /></g>}
      {t === 'drive' && <g><circle cx="46" cy="15" r="11" {...s} /><text x="46" y="20" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="800">M</text><path d="M8 15H35M57 15H82M76 9L82 15L76 21" {...s} /></g>}
    </svg>
  )
}
