/* Live circuit diagrams for the Electrical Circuits Lab. Every part is a two-terminal element drawn
   between two points; meters show their reading next to them while the simulation runs. */
import type { CCfg, CSol } from './engine'
import { resonance, trWindow } from './engine'

type P = [number, number]
type Kind = 'R' | 'Rv' | 'L' | 'C' | 'A' | 'V' | 'dc' | 'ac' | 'is' | 'swOn' | 'swOff' | 'short' | 'open'
const INK = '#e2e8f0', PART = '#ff8a3d', MUT = '#94a3b8', VAL = '#fde68a', WIRE = '#cbd5e1'

function Wire({ pts, on, dim }: { pts: P[]; on?: boolean; dim?: boolean }) {
  const d = 'M' + pts.map(p => p.join(' ')).join('L')
  return <g opacity={dim ? 0.4 : 1}><path d={d} fill="none" stroke={WIRE} strokeWidth="2.4" strokeLinejoin="round" />{on && <path d={d} fill="none" stroke="#fde047" strokeWidth="1.6" className="em-flow" opacity=".85" />}</g>
}
const Dot = ({ p, label, dx = 0, dy = -10 }: { p: P; label?: string; dx?: number; dy?: number }) => (
  <g><circle cx={p[0]} cy={p[1]} r="4.5" fill="#fbbf24" stroke="#0b1220" strokeWidth="1" />{label && <text x={p[0] + dx} y={p[1] + dy} textAnchor="middle" fill="#fff" fontSize="16" fontWeight="800">{label}</text>}</g>
)
const Gnd = ({ p }: { p: P }) => <g stroke={WIRE} strokeWidth="2"><line x1={p[0]} y1={p[1]} x2={p[0]} y2={p[1] + 10} /><line x1={p[0] - 12} y1={p[1] + 10} x2={p[0] + 12} y2={p[1] + 10} /><line x1={p[0] - 7} y1={p[1] + 15} x2={p[0] + 7} y2={p[1] + 15} /><line x1={p[0] - 3} y1={p[1] + 20} x2={p[0] + 3} y2={p[1] + 20} /></g>

function Part({ k, a, b, name, value, read, side, on, dim }: { k: Kind; a: P; b: P; name?: string; value?: string; read?: string; side?: 'l' | 'r' | 't' | 'b'; on?: boolean; dim?: boolean }) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, vert = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0])
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
  const h = k === 'A' || k === 'V' ? 15 : k === 'dc' || k === 'ac' || k === 'is' ? 21 : k === 'C' ? 6 : k === 'swOn' || k === 'swOff' ? 18 : k === 'short' || k === 'open' ? 0 : 26
  const lead = len / 2 - h
  let body: JSX.Element | null = null
  if (k === 'R' || k === 'Rv') body = <g><path d="M-26 0L-22 -8L-14 8L-6 -8L2 8L10 -8L18 8L22 0L26 0" fill="none" stroke={PART} strokeWidth="2.6" strokeLinejoin="round" />{k === 'Rv' && <path d="M-18 14L18 -14M18 -14l-8 1M18 -14l-2 8" stroke={INK} strokeWidth="1.6" fill="none" />}</g>
  else if (k === 'L') body = <path d="M-26 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0" fill="none" stroke={PART} strokeWidth="2.6" />
  else if (k === 'C') body = <g stroke={PART} strokeWidth="3"><line x1="-6" y1="-14" x2="-6" y2="14" /><line x1="6" y1="-14" x2="6" y2="14" /></g>
  else if (k === 'A' || k === 'V') body = <circle r="15" fill="#0b1220" stroke={on ? '#fdba74' : '#64748b'} strokeWidth="2" />
  else if (k === 'dc' || k === 'ac' || k === 'is') body = <circle r="21" fill="#0b1220" stroke={INK} strokeWidth="2.2" />
  else if (k === 'swOn') body = <g stroke={INK} strokeWidth="2.4"><line x1="-18" y1="0" x2="18" y2="0" /><circle cx="-18" r="3" fill={INK} /><circle cx="18" r="3" fill={INK} /></g>
  else if (k === 'swOff') body = <g stroke={INK} strokeWidth="2.4"><line x1="-18" y1="0" x2="14" y2="-14" /><circle cx="-18" r="3" fill={INK} /><circle cx="18" r="3" fill="none" /></g>
  const flow = on && k !== 'open' && k !== 'swOff'
  const lab = side || (vert ? 'r' : 't')
  const lines: [string, string, number, number, string?][] = []
  if (name) lines.push([name, '#fff', 13.5, 800])
  if (value) lines.push([value, MUT, 12, 600])
  if (read && on) lines.push([read, VAL, 12.5, 800, 'ui-monospace,Consolas,monospace'])
  const clr = Math.max(h, k === 'C' ? 15 : 0), n = lines.length
  const lx = lab === 'r' ? mx + clr + 10 : lab === 'l' ? mx - clr - 10 : mx
  const y0 = lab === 't' ? my - clr - 8 - 15 * (n - 1) : lab === 'b' ? my + clr + 17 : my - 7.5 * (n - 1) + 4
  const anchor = lab === 'r' ? 'start' : lab === 'l' ? 'end' : 'middle'
  return (
    <g opacity={dim ? 0.4 : 1}>
      {k !== 'open' && <>
        <Wire pts={[a, [a[0] + ((b[0] - a[0]) * lead) / len, a[1] + ((b[1] - a[1]) * lead) / len]]} on={flow} />
        <Wire pts={[[b[0] - ((b[0] - a[0]) * lead) / len, b[1] - ((b[1] - a[1]) * lead) / len], b]} on={flow} />
      </>}
      {k === 'short' && <Wire pts={[a, b]} on={flow} />}
      {k === 'open' && <g><circle cx={a[0]} cy={a[1]} r="3.5" fill="none" stroke={WIRE} strokeWidth="2" /><circle cx={b[0]} cy={b[1]} r="3.5" fill="none" stroke={WIRE} strokeWidth="2" /></g>}
      <g transform={`translate(${mx} ${my}) rotate(${ang})`}>{body}</g>
      {(k === 'A' || k === 'V') && <text x={mx} y={my + 5.5} textAnchor="middle" fill={on ? '#fdba74' : INK} fontSize="15" fontWeight="800">{k}</text>}
      {k === 'dc' && <g fill={INK} fontWeight="800" textAnchor="middle"><text x={mx} y={my - 5} fontSize="15">+</text><text x={mx} y={my + 14} fontSize="17">−</text></g>}
      {k === 'ac' && <path d={`M${mx - 11} ${my}q5.5 -12 11 0t11 0`} fill="none" stroke={INK} strokeWidth="2.2" />}
      {k === 'is' && <path d={`M${mx} ${my + 11}V${my - 10}M${mx - 6} ${my - 3}L${mx} ${my - 11}L${mx + 6} ${my - 3}`} fill="none" stroke={INK} strokeWidth="2.2" />}
      {lines.map(([t, c, fs, fw, ff], i) => <text key={i} x={lx} y={y0 + i * 15} textAnchor={anchor} fill={c} fontSize={fs} fontWeight={fw} fontFamily={ff}>{t}</text>)}
    </g>
  )
}

const kv = (x: number) => (x < 1 ? `${+(x * 1000).toFixed(0)} Ω` : `${+x.toFixed(2)} kΩ`)
const rd = (s: CSol, k: string, unit: string, dp?: number) => { const m = s.m.find(x => x.k === k); return m && m.val !== null ? `${m.val.toFixed(dp ?? m.dp)} ${unit}` : '' }

export default function CircuitSchematic({ id, cfg, sol, on }: { id: string; cfg: CCfg; sol: CSol; on: boolean }) {
  const v = cfg.v
  const box = (children: JSX.Element, h = 300) => <svg viewBox={`0 0 760 ${h}`} className="ec-sch" role="img" aria-label="Circuit diagram">{children}</svg>

  if (id === 'ck-kvl') return box(<g transform="translate(0 22)">
    <Part k="dc" a={[70, 80]} b={[70, 250]} name="V_s" value={`${v.Vs} V`} side="l" on={on} />
    <Wire pts={[[70, 80], [70, 50], [120, 50]]} on={on} />
    <Part k="A" a={[120, 50]} b={[190, 50]} name="A₁" read={rd(sol, 'I1', 'mA')} on={on} />
    <Part k="R" a={[190, 50]} b={[330, 50]} name="R₁" value={kv(v.R1)} on={on} />
    <Wire pts={[[330, 50], [600, 50]]} on={on} /><Dot p={[400, 50]} label="N" dy={-12} />
    <Part k="A" a={[400, 50]} b={[400, 120]} name="A₂" read={rd(sol, 'I2', 'mA')} side="l" on={on} />
    <Part k="R" a={[400, 120]} b={[400, 250]} name="R₂" value={kv(v.R2)} side="l" on={on} />
    <Part k="A" a={[600, 50]} b={[600, 120]} name="A₃" read={rd(sol, 'I3', 'mA')} on={on} />
    <Part k="R" a={[600, 120]} b={[600, 250]} name="R₃" value={kv(v.R3)} on={on} />
    <Wire pts={[[600, 250], [600, 270], [70, 270], [70, 250]]} on={on} /><Wire pts={[[400, 250], [400, 270]]} on={on} /><Dot p={[400, 270]} />
    <g opacity=".9"><path d="M190 50V110H246M274 110H330V50" fill="none" stroke={MUT} strokeWidth="1.4" strokeDasharray="4 3" /><circle cx="260" cy="110" r="13" fill="#0b1220" stroke={on ? '#fdba74' : '#64748b'} strokeWidth="1.8" /><text x="260" y="115" textAnchor="middle" fill={on ? '#fdba74' : INK} fontSize="13" fontWeight="800">V</text>{on && <text x="260" y="142" textAnchor="middle" fill={VAL} fontSize="12" fontWeight="800" fontFamily="ui-monospace,Consolas,monospace">V₁ {rd(sol, 'V1', 'V')}</text>}</g>
    <g opacity=".9"><path d="M400 90H490V170M490 214V262H400" fill="none" stroke={MUT} strokeWidth="1.4" strokeDasharray="4 3" /><circle cx="490" cy="192" r="13" fill="#0b1220" stroke={on ? '#fdba74' : '#64748b'} strokeWidth="1.8" /><text x="490" y="197" textAnchor="middle" fill={on ? '#fdba74' : INK} fontSize="13" fontWeight="800">V</text>{on && <text x="508" y="196" fill={VAL} fontSize="12" fontWeight="800" fontFamily="ui-monospace,Consolas,monospace">V₂ {rd(sol, 'V2', 'V')}</text>}</g>
  </g>)

  if (id === 'ck-thevenin' || id === 'ck-norton') {
    const orig = cfg.mode === 'orig', th = id === 'ck-thevenin', o = on && orig, e = on && !orig
    const ld = orig ? v.load : 0
    return box(<g>
      <g opacity={orig ? 1 : 0.45}>
        <Part k="dc" a={[60, 90]} b={[60, 240]} name="V_s" value={`${v.Vs} V`} side="l" on={o} />
        <Wire pts={[[60, 90], [60, 60], [110, 60]]} on={o} />
        <Part k="R" a={[110, 60]} b={[230, 60]} name="R₁" value={kv(v.R1)} on={o} />
        <Wire pts={[[230, 60], [300, 60]]} on={o} /><Dot p={[300, 60]} label="A" dy={-12} />
        <Part k="R" a={[300, 60]} b={[300, 270]} name="R₂" value={kv(v.R2)} side="l" on={o} />
        <Wire pts={[[300, 60], [400, 60]]} on={o && ld !== 1} />
        {ld === 0 && <><Part k="A" a={[400, 60]} b={[400, 120]} name="A" read={rd(sol, 'IL', 'mA', 3)} on={o} /><Part k="R" a={[400, 120]} b={[400, 270]} name="R₃" value={`${kv(v.R3)} (Load)`} on={o} /></>}
        {ld === 1 && <><Part k="open" a={[400, 60]} b={[400, 270]} /><text x="410" y="170" fill={VAL} fontSize="12" fontWeight="800">open — V_AB = {o ? rd(sol, 'VAB', 'V', 3) : '?'}</text></>}
        {ld === 2 && <><Part k="A" a={[400, 60]} b={[400, 160]} name="A" read={rd(sol, 'IL', 'mA', 3)} on={o} /><Wire pts={[[400, 160], [400, 270]]} on={o} /><text x="410" y="220" fill="#fca5a5" fontSize="12" fontWeight="800">short</text></>}
        <Wire pts={[[400, 270], [60, 270], [60, 240]]} on={o} /><Dot p={[300, 270]} label="B" dy={24} /><Gnd p={[180, 270]} />
      </g>
      <text x="482" y="170" textAnchor="middle" fill={MUT} fontSize="22" fontWeight="800">↔</text>
      <g opacity={orig ? 0.45 : 1}>
        <rect x="506" y="32" width="248" height="256" rx="10" fill="none" stroke={orig ? '#64748b' : '#fdba74'} strokeWidth="1.6" strokeDasharray="6 5" />
        <text x="630" y="22" textAnchor="middle" fill="#fdba74" fontSize="14" fontWeight="800">{th ? 'Thevenin' : 'Norton'} Equivalent</text>
        {th ? <>
          <Part k="dc" a={[540, 120]} b={[540, 230]} name="V_th" value={`${v.Vt.toFixed(2)} V`} side="r" on={e} />
          <Wire pts={[[540, 120], [540, 70], [568, 70]]} on={e} />
          <Part k="R" a={[568, 70]} b={[642, 70]} name="R_th" value={kv(v.Rt || 1e-6)} side="b" on={e} />
        </> : <>
          <Part k="is" a={[540, 230]} b={[540, 120]} name="I_N" value={`${v.In.toFixed(2)} mA`} side="r" on={e} />
          <Wire pts={[[540, 120], [540, 70], [642, 70]]} on={e} /><Dot p={[612, 70]} />
          <Part k="R" a={[612, 70]} b={[612, 262]} name="R_N" value={kv(v.Rn || 1e-6)} side="r" on={e} /><Dot p={[612, 262]} />
        </>}
        <Part k="A" a={[642, 70]} b={[700, 70]} on={e} />
        <Part k="R" a={[700, 70]} b={[700, 262]} name="R_L" side="r" on={e} />
        <Wire pts={[[700, 262], [540, 262], [540, 230]]} on={e} />
        {e && <text x="630" y="280" textAnchor="middle" fill={VAL} fontSize="12" fontWeight="800" fontFamily="ui-monospace,Consolas,monospace">I_L = {rd(sol, 'IL', 'mA', 3)}</text>}
      </g>
    </g>)
  }

  if (id === 'ck-super') {
    const a = cfg.mode !== 'v2', b = cfg.mode !== 'v1'
    return box(<g>
      <Part k={a ? 'dc' : 'short'} a={[80, 90]} b={[80, 250]} name="V₁" value={a ? `${v.V1} V` : 'shorted'} side="l" on={on} />
      <Wire pts={[[80, 90], [80, 60], [130, 60]]} on={on} />
      <Part k="R" a={[130, 60]} b={[260, 60]} name="R₁" value={kv(v.R1)} on={on} />
      <Wire pts={[[260, 60], [380, 60]]} on={on} /><Dot p={[380, 60]} label="N" dy={-12} />
      <Part k="A" a={[380, 60]} b={[380, 125]} name="A₃" read={rd(sol, 'I3', 'mA', 3)} on={on} />
      <Part k="R" a={[380, 125]} b={[380, 260]} name="R₃" value={kv(v.R3)} read={`V₃ ${rd(sol, 'V3', 'V', 3)}`} on={on} />
      <Wire pts={[[380, 60], [500, 60]]} on={on} />
      <Part k="R" a={[500, 60]} b={[630, 60]} name="R₂" value={kv(v.R2)} on={on} />
      <Wire pts={[[630, 60], [680, 60], [680, 90]]} on={on} />
      <Part k={b ? 'dc' : 'short'} a={[680, 90]} b={[680, 250]} name="V₂" value={b ? `${v.V2} V` : 'shorted'} side="r" on={on} />
      <Wire pts={[[680, 250], [680, 275], [80, 275], [80, 250]]} on={on} /><Wire pts={[[380, 260], [380, 275]]} on={on} /><Dot p={[380, 275]} />
      <text x="230" y="150" fill={MUT} fontSize="12">I₁ {on ? rd(sol, 'I1', 'mA', 3) : ''}</text><text x="520" y="150" fill={MUT} fontSize="12">I₂ {on ? rd(sol, 'I2', 'mA', 3) : ''}</text>
    </g>)
  }

  if (id === 'ck-mpt') return box(<g>
    <rect x="28" y="30" width="270" height="250" rx="10" fill="rgba(148,163,184,.05)" stroke="#64748b" strokeDasharray="6 5" /><text x="163" y="272" textAnchor="middle" fill={MUT} fontSize="12" fontWeight="700">Source with internal resistance</text>
    <Part k="dc" a={[80, 90]} b={[80, 230]} name="V_s" value={`${v.Vs} V`} side="r" on={on} />
    <Wire pts={[[80, 90], [80, 60], [130, 60]]} on={on} />
    <Part k="R" a={[130, 60]} b={[260, 60]} name="R_s" value={kv(v.Rs)} on={on} />
    <Wire pts={[[260, 60], [340, 60]]} on={on} /><Dot p={[340, 60]} label="A" dy={-12} />
    <Part k="A" a={[340, 60]} b={[470, 60]} name="A" read={rd(sol, 'IL', 'mA', 3)} side="b" on={on} />
    <Wire pts={[[470, 60], [560, 60], [560, 100]]} on={on} />
    <Part k="Rv" a={[560, 100]} b={[560, 230]} name="R_L" value={`${v.RL.toFixed(1)} kΩ`} on={on} />
    <Wire pts={[[560, 230], [560, 255], [80, 255], [80, 230]]} on={on} /><Dot p={[340, 255]} label="B" dy={24} />
    <path d="M560 80H680V140M680 180V245H560" fill="none" stroke={MUT} strokeWidth="1.4" strokeDasharray="4 3" />
    <Part k="V" a={[680, 140]} b={[680, 180]} name="V" read={rd(sol, 'VL', 'V', 3)} side="b" on={on} />
    {on && <text x="600" y="290" fill={VAL} fontSize="13" fontWeight="800" textAnchor="middle" fontFamily="ui-monospace,Consolas,monospace">P_L = {rd(sol, 'PL', 'mW', 3)}</text>}
  </g>)

  if (id === 'ck-rlc' || (id === 'ck-res' && cfg.mode === 'series')) {
    const res = id === 'ck-res'
    return box(<g>
      <Part k="ac" a={[70, 100]} b={[70, 230]} name={res ? 'Signal gen.' : 'V'} value={`${v.V} V, ${v.f} Hz`} side="r" on={on} />
      <Wire pts={[[70, 100], [70, 60], [110, 60]]} on={on} />
      <Part k="A" a={[110, 60]} b={[180, 60]} name="A" read={rd(sol, 'I', 'mA')} on={on} />
      <Part k="R" a={[180, 60]} b={[320, 60]} name="R" value={`${v.R} Ω`} read={res ? undefined : `V_R ${rd(sol, 'VR', 'V')}`} on={on} />
      <Part k="L" a={[320, 60]} b={[480, 60]} name="L" value={`${v.L} mH`} read={res ? undefined : `V_L ${rd(sol, 'VL', 'V')}`} on={on} />
      <Part k="C" a={[480, 60]} b={[620, 60]} name="C" value={`${v.C} µF`} read={res ? undefined : `V_C ${rd(sol, 'VC', 'V')}`} on={on} />
      <Wire pts={[[620, 60], [680, 60], [680, 260], [70, 260], [70, 230]]} on={on} />
      {res && <text x="400" y="200" textAnchor="middle" fill={MUT} fontSize="13">f₀ = 1/(2π√LC) = <tspan fill="#fdba74" fontWeight="800">{resonance(v, 'series').f0.toFixed(1)} Hz</tspan></text>}
      {!res && on && <text x="400" y="200" textAnchor="middle" fill={MUT} fontSize="13">Z = {rd(sol, 'Z', 'Ω')}  ·  φ = {rd(sol, 'phi', '°')}</text>}
    </g>)
  }

  if (id === 'ck-res') return box(<g>
    <Part k="ac" a={[70, 100]} b={[70, 230]} name="Signal gen." value={`${v.V} V, ${v.f} Hz`} side="r" on={on} />
    <Wire pts={[[70, 100], [70, 60], [180, 60]]} on={on} />
    <Part k="A" a={[180, 60]} b={[270, 60]} name="A" read={rd(sol, 'I', 'mA')} on={on} />
    <Wire pts={[[270, 60], [620, 60]]} on={on} /><Dot p={[350, 60]} /><Dot p={[480, 60]} />
    <Part k="R" a={[350, 60]} b={[350, 260]} name="R" value={`${v.R} Ω`} on={on} />
    <Part k="L" a={[480, 60]} b={[480, 260]} name="L" value={`${v.L} mH`} on={on} />
    <Part k="C" a={[620, 60]} b={[620, 260]} name="C" value={`${v.C} µF`} on={on} />
    <Wire pts={[[620, 260], [70, 260], [70, 230]]} on={on} /><Dot p={[350, 260]} /><Dot p={[480, 260]} />
    <text x="400" y="292" textAnchor="middle" fill={MUT} fontSize="13">f₀ = <tspan fill="#fdba74" fontWeight="800">{resonance(v, 'parallel').f0.toFixed(1)} Hz</tspan> — current is minimum at resonance</text>
  </g>)

  if (id === 'ck-acpower') return box(<g>
    <Part k="ac" a={[60, 100]} b={[60, 230]} name="230 V" value="50 Hz" side="r" on={on} />
    <Wire pts={[[60, 100], [60, 60], [100, 60]]} on={on} />
    <Part k="A" a={[100, 60]} b={[170, 60]} name="A" read={rd(sol, 'I', 'A', 3)} on={on} />
    <rect x="190" y="40" width="70" height="40" rx="6" fill="#0b1220" stroke={on ? '#fdba74' : '#64748b'} strokeWidth="2" /><text x="225" y="66" textAnchor="middle" fill={on ? '#fdba74' : INK} fontSize="15" fontWeight="800">W</text>
    {on && <text x="225" y="30" textAnchor="middle" fill={VAL} fontSize="12" fontWeight="800" fontFamily="ui-monospace,Consolas,monospace">{rd(sol, 'P', 'W', 1)}</text>}
    <Wire pts={[[170, 60], [190, 60]]} on={on} /><Wire pts={[[260, 60], [560, 60]]} on={on} /><Dot p={[400, 60]} />
    <Part k={v.C > 0 ? 'swOn' : 'swOff'} a={[400, 60]} b={[400, 120]} side="l" name={v.C > 0 ? '' : 'C off'} on={on && v.C > 0} />
    <Part k="C" a={[400, 120]} b={[400, 250]} name="C" value={`${v.C} µF`} read={`I_C ${rd(sol, 'IC', 'A', 3)}`} side="l" on={on && v.C > 0} dim={v.C === 0} />
    <Part k="R" a={[560, 60]} b={[560, 150]} name="R" value={`${v.R} Ω`} on={on} />
    <Part k="L" a={[560, 150]} b={[560, 250]} name="L" value={`${v.L} mH`} read={`I_L ${rd(sol, 'IL', 'A', 3)}`} on={on} />
    <Wire pts={[[560, 250], [560, 270], [60, 270], [60, 230]]} on={on} /><Wire pts={[[400, 250], [400, 270]]} on={on && v.C > 0} />
    <text x="560" y="292" textAnchor="middle" fill={MUT} fontSize="12" fontWeight="700">Inductive load (R-L)</text>
    {on && <text x="225" y="160" textAnchor="middle" fill={MUT} fontSize="13">pf = <tspan fill="#fdba74" fontWeight="800">{rd(sol, 'pf', '', 3)}</tspan></text>}
  </g>)

  /* transient */
  const m = cfg.mode, T = trWindow(v, m)
  return box(<g>
    <Part k="dc" a={[70, 100]} b={[70, 230]} name="V_s" value={`${v.Vs} V`} side="r" on={on} />
    <Wire pts={[[70, 100], [70, 60], [120, 60]]} on={on} />
    <Part k={on ? 'swOn' : 'swOff'} a={[120, 60]} b={[200, 60]} name="S" value={on ? 'closed at t = 0' : 'open'} on={on} />
    <Part k="R" a={[200, 60]} b={[340, 60]} name="R" value={`${v.R} Ω`} read={`v_R ${rd(sol, 'vr', 'V', 3)}`} on={on} />
    {m === 'rlc' ? <>
      <Part k="L" a={[340, 60]} b={[500, 60]} name="L" value={`${v.L} mH`} on={on} />
      <Wire pts={[[500, 60], [600, 60]]} on={on} />
      <Part k="C" a={[600, 60]} b={[600, 260]} name="C" value={`${v.C} µF`} read={`v_C ${rd(sol, 'vc', 'V', 3)}`} on={on} />
    </> : <>
      <Wire pts={[[340, 60], [600, 60]]} on={on} />
      <Part k={m === 'rc' ? 'C' : 'L'} a={[600, 60]} b={[600, 260]} name={m === 'rc' ? 'C' : 'L'} value={m === 'rc' ? `${v.C} µF` : `${v.L} mH`} read={`${m === 'rc' ? 'v_C' : 'v_L'} ${rd(sol, 'vc', 'V', 3)}`} on={on} />
    </>}
    <Wire pts={[[600, 260], [70, 260], [70, 230]]} on={on} />
    <text x="330" y="200" textAnchor="middle" fill={MUT} fontSize="13">{on ? <>t = <tspan fill="#fdba74" fontWeight="800">{v.t.toFixed(1)} ms</tspan> · i = <tspan fill="#fdba74" fontWeight="800">{rd(sol, 'i', 'mA', 3)}</tspan></> : `Close S to apply the step (window ≈ ${T.toFixed(T < 10 ? 2 : 0)} ms)`}</text>
  </g>)
}

/* small icons for the topic tiles */
export function TopicIcon({ t }: { t: string }) {
  const s = { fill: 'none', stroke: '#fff', strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg viewBox="0 0 120 40" className="ec-ticon" aria-hidden>
      {t === 'dc' && <path {...s} d="M8 20H30L35 10L43 30L51 10L59 30L67 10L72 20H90M90 12V28M98 16V24M98 20H112" />}
      {t === 'thm' && <g {...s}><path d="M60 4L80 20L60 36L40 20Z" /><path d="M8 20H40M80 20H112" /><circle cx="60" cy="4" r="2.5" fill="#fff" /><circle cx="60" cy="36" r="2.5" fill="#fff" /></g>}
      {t === 'rlc' && <path {...s} d="M4 20H14L18 12L24 28L30 12L36 28L40 20H46a5 5 0 0 1 10 0a5 5 0 0 1 10 0a5 5 0 0 1 10 0H92M92 8V32M100 8V32M100 20H116" />}
      {t === 'ac' && <g {...s}><circle cx="60" cy="20" r="17" /><path d="M48 20q6 -12 12 0t12 0" /></g>}
      {t === 'res' && <path {...s} d="M10 36H40Q52 36 56 8Q60 0 64 8Q68 36 80 36H110" />}
      {t === 'tr' && <path {...s} d="M8 34H34V8H86V34H112" />}
    </svg>
  )
}
