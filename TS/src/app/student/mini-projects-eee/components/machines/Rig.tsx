/* The "Virtual Lab Setup" picture: supply panel, digital meters, the machine and its load.
   Meter values and the rotation come from the solved bench; nothing here is decorative-only data. */
import { MACHINE_OF, MAX, METERS, type MachCfg } from './engine'

interface Props { cfg: MachCfg; on: boolean; vals: Record<string, number>; speed: number; tripped: boolean; starter: number }
const fmt = (v: number, dp: number) => (Number.isFinite(v) ? v.toFixed(dp) : '—')

function MeterBox({ x, sym, unit, value, dp, on }: { x: number; sym: string; unit: string; value: number; dp: number; on: boolean }) {
  const neg = on && value < -1e-9
  return (
    <g transform={`translate(${x} 6)`}>
      <rect x="-1" y="-1" width="98" height="60" rx="7" fill="#cbd5e1" opacity={on ? 0.95 : 0.55} />
      <rect x="2" y="2" width="92" height="54" rx="5" fill="#0b1220" />
      <text x="48" y="17" textAnchor="middle" fill="#f1f5f9" fontSize="11" fontWeight="800">{sym}{unit ? ` (${unit})` : ''}</text>
      <rect x="7" y="23" width="82" height="27" rx="3" fill={on ? '#1a1206' : '#0f172a'} stroke={on ? 'rgba(251,146,60,.35)' : 'none'} />
      <text x="84" y="42.5" textAnchor="end" fill={neg ? '#fca5a5' : on ? '#fdba74' : '#334155'} fontSize="16" fontWeight="800" fontFamily="ui-monospace,Consolas,monospace" style={on ? { filter: 'drop-shadow(0 0 3px rgba(251,146,60,.6))' } : undefined}>{on ? fmt(value, dp) : '- - -'}</text>
      <line x1="48" y1="59" x2="48" y2="66" stroke="#94a3b8" strokeWidth="1.5" />
      <circle cx="48" cy="66" r="2.2" fill="#94a3b8" />
    </g>
  )
}

function Spokes({ cx, cy, r, speed }: { cx: number; cy: number; r: number; speed: number }) {
  const dur = speed > 1 ? Math.max(0.12, 480 / speed) : 0
  return (
    <g className={dur ? 'em-spin' : ''} style={dur ? { animationDuration: `${dur}s` } : undefined}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(226,232,240,.25)" strokeWidth="1" />
      {[0, 60, 120].map(a => <line key={a} x1={cx - r * Math.cos((a * Math.PI) / 180)} y1={cy - r * Math.sin((a * Math.PI) / 180)} x2={cx + r * Math.cos((a * Math.PI) / 180)} y2={cy + r * Math.sin((a * Math.PI) / 180)} stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round" opacity=".75" />)}
      <circle cx={cx + r * 0.72} cy={cy} r="2.6" fill="#ff8a3d" />
      <circle cx={cx} cy={cy} r={r * 0.2} fill="#334155" stroke="#e2e8f0" strokeWidth="1" />
    </g>
  )
}

function Dial({ x, y, value, max, label, on }: { x: number; y: number; value: number; max: number; label: string; on: boolean }) {
  const a = -135 + (Math.min(max, Math.max(0, value)) / max) * 270
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="27" fill="#1e293b" stroke="#475569" strokeWidth="2" />
      {Array.from({ length: 10 }, (_, i) => { const t = ((-135 + i * 30) * Math.PI) / 180; return <line key={i} x1={Math.sin(t) * 21} y1={-Math.cos(t) * 21} x2={Math.sin(t) * 25} y2={-Math.cos(t) * 25} stroke="#64748b" strokeWidth="1.2" /> })}
      <g transform={`rotate(${a})`}><line x1="0" y1="4" x2="0" y2="-20" stroke={on ? '#ff8a3d' : '#94a3b8'} strokeWidth="3" strokeLinecap="round" /></g>
      <circle r="7" fill="#0f172a" stroke="#94a3b8" />
      <text y="42" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="700">{label}</text>
    </g>
  )
}

export default function Rig({ cfg, on, vals, speed, tripped, starter }: Props) {
  const m = MACHINE_OF[cfg.test]
  const meters = METERS[cfg.test].slice(0, 6)
  const span = 590, x0 = 150, step = meters.length > 1 ? (span - 96) / (meters.length - 1) : 0
  const live = on && !tripped
  const wire = (d: string, color: string, k: string) => (
    <g key={k}>
      <path d={d} fill="none" stroke={color} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
      {live && <path d={d} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.4" className="em-flow" />}
    </g>
  )
  const lamp = <circle cx="122" cy="108" r="5" fill={tripped ? '#ef4444' : on ? '#22c55e' : '#475569'} style={on || tripped ? { filter: `drop-shadow(0 0 5px ${tripped ? '#ef4444' : '#22c55e'})` } : undefined} />

  return (
    <svg viewBox="0 0 760 340" className="em-rig-svg" role="img" aria-label="Virtual lab bench">
      <defs>
        <linearGradient id="emBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#60a5fa" /><stop offset=".45" stopColor="#1d4ed8" /><stop offset="1" stopColor="#1e3a8a" /></linearGradient>
        <linearGradient id="emSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2e8f0" /><stop offset=".5" stopColor="#94a3b8" /><stop offset="1" stopColor="#475569" /></linearGradient>
        <linearGradient id="emDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#64748b" /><stop offset=".5" stopColor="#334155" /><stop offset="1" stopColor="#1e293b" /></linearGradient>
        <linearGradient id="emGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fde047" /><stop offset=".5" stopColor="#eab308" /><stop offset="1" stopColor="#a16207" /></linearGradient>
        <linearGradient id="emCopper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9a3412" /><stop offset=".5" stopColor="#fb923c" /><stop offset="1" stopColor="#9a3412" /></linearGradient>
        <radialGradient id="emLamp"><stop offset="0" stopColor="#fef9c3" /><stop offset=".5" stopColor="#fde047" /><stop offset="1" stopColor="#ca8a04" /></radialGradient>
      </defs>
      {/* bench */}
      <path d="M14 318h732l-14 16H28z" fill="#1e293b" /><rect x="14" y="306" width="732" height="13" rx="3" fill="#334155" />

      {/* ── supply panel ── */}
      <g>
        <rect x="18" y="92" width="118" height="210" rx="9" fill="url(#emDark)" stroke="#94a3b8" strokeOpacity=".4" />
        <text x="77" y="286" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontWeight="800">{m === 'im' ? '3-Φ AC Supply' : m === 'dc' ? 'DC Supply' : '1-Φ AC Supply'}</text>
        <text x="77" y="297" textAnchor="middle" fill="#94a3b8" fontSize="8">{m === 'im' ? `415 V, ${cfg.freq} Hz` : m === 'dc' ? '220 V DC' : '230 V, 50 Hz'}</text>
        {lamp}
        {(m === 'im' ? [['R', '#ef4444', 45], ['Y', '#facc15', 77], ['B', '#3b82f6', 109]] : m === 'dc' ? [['+', '#ef4444', 58], ['−', '#e2e8f0', 96]] : [['P', '#ef4444', 58], ['N', '#e2e8f0', 96]]).map(([l, c, x]) => (
          <g key={l as string}><text x={x as number} y="140" textAnchor="middle" fill={c as string} fontSize="9" fontWeight="800">{l}</text><circle cx={x as number} cy="124" r="7.5" fill="#0f172a" stroke={c as string} strokeWidth="2.6" /><circle cx={x as number} cy="124" r="2.4" fill={c as string} /></g>
        ))}
        {m === 'dc'
          ? <g><rect x="44" y="176" width="66" height="34" rx="5" fill="#0f172a" stroke="#475569" /><rect x="51" y="183" width="52" height="20" rx="3" fill={on ? '#16a34a' : '#7f1d1d'} /><text x="77" y="197" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="800">{on ? 'ON' : 'OFF'}</text><text x="77" y="224" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="700">DPST switch</text>
            <text x="77" y="250" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="800">{cfg.vSet} V</text></g>
          : <Dial x={77} y={196} value={cfg.vSet} max={MAX[m].v} on={on} label={`Autotransformer ${cfg.vSet} V`} />}
      </g>

      {/* ── meters ── */}
      {meters.map((mt, i) => <MeterBox key={mt.k} x={x0 + i * step} sym={mt.sym} unit={mt.unit} value={vals[mt.k] ?? 0} dp={mt.dp} on={live} />)}

      {m === 'im' && <ImBench cfg={cfg} speed={speed} wire={wire} live={live} vals={vals} />}
      {m === 'dc' && <DcBench cfg={cfg} speed={speed} wire={wire} live={live} vals={vals} starter={starter} />}
      {m === 'tf' && <TfBench cfg={cfg} wire={wire} live={live} vals={vals} />}

      {tripped && <g><rect x="230" y="140" width="300" height="34" rx="8" fill="rgba(127,29,29,.92)" stroke="#f87171" /><text x="380" y="161" textAnchor="middle" fill="#fee2e2" fontSize="12" fontWeight="800">⚠ PROTECTION TRIPPED — supply is off</text></g>}
    </svg>
  )
}

type WireFn = (d: string, color: string, k: string) => JSX.Element

function ImBench({ cfg, speed, wire, live, vals }: { cfg: MachCfg; speed: number; wire: WireFn; live: boolean; vals: Record<string, number> }) {
  const blocked = cfg.test === 'im-blocked', noload = cfg.test === 'im-noload'
  return (
    <g>
      {wire('M45 117V74H372V170', '#ef4444', 'r')}
      {wire('M77 117V80H384V170', '#facc15', 'y')}
      {wire('M109 117V86H396V170', '#3b82f6', 'b')}
      {/* motor */}
      <rect x="352" y="160" width="58" height="26" rx="4" fill="url(#emBlue)" stroke="#0f172a" />
      <path d="M306 196h26v86h-26a10 10 0 0 1-10-10v-66a10 10 0 0 1 10-10z" fill="#1e3a8a" stroke="#0f172a" />
      {[0, 1, 2, 3, 4, 5].map(i => <line key={i} x1="300" x2="330" y1={206 + i * 12} y2={206 + i * 12} stroke="#0b1220" strokeWidth="2" opacity=".6" />)}
      <rect x="330" y="184" width="176" height="110" rx="16" fill="url(#emBlue)" stroke="#0f172a" strokeWidth="1.5" />
      {Array.from({ length: 13 }, (_, i) => <line key={i} x1={344 + i * 12.5} x2={344 + i * 12.5} y1="188" y2="290" stroke="#0b1d4d" strokeWidth="2.4" opacity=".55" />)}
      <rect x="360" y="294" width="20" height="12" fill="#1e293b" /><rect x="460" y="294" width="20" height="12" fill="#1e293b" />
      <text x="418" y="246" textAnchor="middle" fill="#dbeafe" fontSize="10" fontWeight="800" opacity=".9">3-Φ IM</text>
      {/* shaft + coupling */}
      <rect x="506" y="232" width={noload ? 34 : 44} height="14" fill="url(#emSteel)" />
      <rect x={noload ? 538 : 548} y="221" width="22" height="36" rx="4" fill="url(#emGold)" stroke="#713f12" />
      {noload && <text x="560" y="214" textAnchor="middle" fill="#fde68a" fontSize="8.5" fontWeight="800">Uncoupled</text>}
      <Spokes cx={noload ? 549 : 559} cy={239} r={14} speed={speed} />
      {/* dynamometer */}
      <rect x="586" y="178" width="140" height="128" rx="10" fill="url(#emSteel)" stroke="#0f172a" />
      <rect x="586" y="178" width="140" height="22" rx="10" fill="#334155" />
      <text x="656" y="193" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontWeight="800">Dynamometer Load</text>
      <circle cx="640" cy="250" r="38" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
      <Spokes cx={640} cy={250} r={32} speed={speed} />
      <rect x="684" y="216" width="36" height="22" rx="3" fill="#0b1220" /><text x="702" y="231" textAnchor="middle" fill={live ? '#86efac' : '#334155'} fontSize="10" fontWeight="800" fontFamily="ui-monospace,monospace">{live ? (vals.T ?? 0).toFixed(1) : '--'}</text>
      <text x="702" y="250" textAnchor="middle" fill="#334155" fontSize="8" fontWeight="800">N·m</text>
      {blocked && <g><rect x="540" y="212" width="40" height="54" rx="5" fill="none" stroke="#ef4444" strokeWidth="3" strokeDasharray="5 3" /><text x="560" y="280" textAnchor="middle" fill="#fca5a5" fontSize="9" fontWeight="800">ROTOR LOCKED</text></g>}
      <text x="418" y="322" textAnchor="middle" fill="#94a3b8" fontSize="9" fontWeight="700">{live ? `${speed.toFixed(0)} rpm` : 'stopped'}</text>
    </g>
  )
}

function DcBench({ cfg, speed, wire, live, vals, starter }: { cfg: MachCfg; speed: number; wire: WireFn; live: boolean; vals: Record<string, number>; starter: number }) {
  const handle = -60 + starter * 120
  return (
    <g>
      {wire('M58 117V74H186V196', '#ef4444', 'p')}
      {wire('M96 131V150H146V300H392V286', '#94a3b8', 'n')}
      {wire('M226 214H346V88H392V170', '#ef4444', 'a')}
      {/* starter */}
      <rect x="156" y="192" width="100" height="96" rx="8" fill="url(#emDark)" stroke="#94a3b8" strokeOpacity=".4" />
      <text x="206" y="207" textAnchor="middle" fill="#e2e8f0" fontSize="8.5" fontWeight="800">3-Point Starter</text>
      {Array.from({ length: 6 }, (_, i) => { const t = ((-60 + i * 24) * Math.PI) / 180; return <circle key={i} cx={206 + Math.sin(t) * 34} cy={268 - Math.cos(t) * 34} r="3.2" fill="#fbbf24" /> })}
      <g transform={`rotate(${handle} 206 268)`}><line x1="206" y1="268" x2="206" y2="230" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" /><circle cx="206" cy="230" r="4" fill="#ef4444" /></g>
      <circle cx="206" cy="268" r="5" fill="#94a3b8" />
      <text x="206" y="282" textAnchor="middle" fill="#94a3b8" fontSize="7.5">{starter >= 1 ? 'ON (held by NVC)' : starter > 0 ? 'starting…' : 'OFF'}</text>
      {/* field rheostat */}
      <rect x="236" y="112" width="96" height="28" rx="5" fill="#3f3f46" stroke="#71717a" />
      {Array.from({ length: 14 }, (_, i) => <line key={i} x1={242 + i * 6} x2={242 + i * 6} y1="117" y2="135" stroke="#a1a1aa" strokeWidth="1.5" />)}
      <rect x={240 + (cfg.fieldR / 300) * 80} y="106" width="8" height="40" rx="2" fill="#ff8a3d" />
      <text x="284" y="158" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="700">Field rheostat {cfg.fieldR} Ω</text>
      {cfg.test === 'dc-speed' && <text x="284" y="172" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="700">Armature rheostat {cfg.armR} Ω</text>}
      {/* motor */}
      <rect x="370" y="166" width="44" height="22" rx="4" fill="#475569" stroke="#0f172a" />
      <rect x="340" y="186" width="160" height="104" rx="14" fill="url(#emDark)" stroke="#0f172a" strokeWidth="1.5" />
      <rect x="352" y="196" width="136" height="84" rx="10" fill="none" stroke="#94a3b8" strokeOpacity=".35" />
      <text x="420" y="242" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="800">DC SHUNT</text>
      <rect x="360" y="290" width="20" height="16" fill="#1e293b" /><rect x="460" y="290" width="20" height="16" fill="#1e293b" />
      <rect x="500" y="232" width="34" height="14" fill="url(#emSteel)" />
      {/* brake drum + belt + spring balances */}
      <line x1="530" y1="60" x2="700" y2="60" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
      <line x1="540" y1="60" x2="540" y2="306" stroke="#475569" strokeWidth="5" /><line x1="690" y1="60" x2="690" y2="306" stroke="#475569" strokeWidth="5" />
      {[[572, 'S₁', vals.S1], [656, 'S₂', vals.S2]].map(([x, l, v]) => (
        <g key={l as string}>
          <line x1={x as number} y1="62" x2={x as number} y2="76" stroke="#94a3b8" strokeWidth="2" />
          <rect x={(x as number) - 22} y="76" width="44" height="58" rx="6" fill="#e2e8f0" stroke="#475569" />
          <circle cx={x as number} cy="100" r="15" fill="#fff" stroke="#334155" />
          <g transform={`rotate(${-120 + Math.min(240, ((live ? (v as number) || 0 : 0) / 25) * 240)} ${x} 100)`}><line x1={x as number} y1="100" x2={x as number} y2="88" stroke="#dc2626" strokeWidth="2" /></g>
          <text x={x as number} y="128" textAnchor="middle" fill="#0f172a" fontSize="8.5" fontWeight="800">{l} {live ? ((v as number) || 0).toFixed(1) : '0.0'} kg</text>
          <line x1={x as number} y1="134" x2={x as number} y2="196" stroke="#a16207" strokeWidth="3" />
        </g>
      ))}
      <circle cx="614" cy="239" r="44" fill="url(#emSteel)" stroke="#0f172a" strokeWidth="2" />
      <path d="M572 196V239A42 42 0 0 0 656 239V196" fill="none" stroke="#a16207" strokeWidth="4" />
      <Spokes cx={614} cy={239} r={30} speed={speed} />
      <text x="614" y="300" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="700">Brake drum r = 0.15 m</text>
      <text x="420" y="322" textAnchor="middle" fill="#94a3b8" fontSize="9" fontWeight="700">{live ? `${speed.toFixed(0)} rpm` : 'stopped'}</text>
    </g>
  )
}

function TfBench({ cfg, wire, live, vals }: { cfg: MachCfg; wire: WireFn; live: boolean; vals: Record<string, number> }) {
  const oc = cfg.test === 'tf-oc', sc = cfg.test === 'tf-sc', load = cfg.test === 'tf-load'
  const lit = load ? Math.round((cfg.loadKw / 2.4) * 8) : 0
  const glow = live ? Math.min(1, (vals.I2 || 0) / 17) : 0
  const hvLeft = !oc
  return (
    <g>
      {wire('M58 117V74H330V190', '#ef4444', 'p')}
      {wire('M96 131V150H300V250H330', '#94a3b8', 'n')}
      {/* core + windings */}
      <rect x="330" y="150" width="170" height="146" rx="4" fill="url(#emSteel)" stroke="#0f172a" />
      <rect x="366" y="180" width="98" height="86" fill="#0d1830" stroke="#0f172a" />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1="330" x2="500" y1={154 + i * 16} y2={154 + i * 16} stroke="#475569" strokeWidth=".6" opacity=".6" />)}
      <rect x="338" y="168" width="44" height="110" rx="8" fill="url(#emCopper)" stroke="#7c2d12" />
      <rect x="448" y="168" width="44" height="110" rx="8" fill={hvLeft ? '#b45309' : 'url(#emCopper)'} stroke="#7c2d12" />
      {Array.from({ length: 10 }, (_, i) => <g key={i}><line x1="340" x2="380" y1={174 + i * 10.5} y2={174 + i * 10.5} stroke="#7c2d12" strokeWidth="1" /><line x1="450" x2="490" y1={174 + i * 10.5} y2={174 + i * 10.5} stroke="#7c2d12" strokeWidth="1" /></g>)}
      <text x="360" y="292" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="800">{hvLeft ? 'HV 230 V' : 'LV 115 V'}</text>
      <text x="470" y="292" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="800">{hvLeft ? 'LV 115 V' : 'HV 230 V'}</text>
      <text x="415" y="142" textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontWeight="800">1-Φ Transformer · 2 kVA</text>
      {/* secondary side */}
      {sc && <g><path d="M500 196H540V256H500" fill="none" stroke="#f59e0b" strokeWidth="7" strokeLinejoin="round" /><text x="575" y="230" fill="#fde68a" fontSize="9.5" fontWeight="800">LV shorted</text></g>}
      {oc && <g><circle cx="508" cy="196" r="4" fill="#e2e8f0" /><circle cx="508" cy="256" r="4" fill="#e2e8f0" /><path d="M508 196H560V140" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3" /><path d="M508 256H600V140" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3" /><text x="600" y="232" fill="#94a3b8" fontSize="9.5" fontWeight="800">HV open · voltmeter only</text></g>}
      {load && <g>
        {wire('M500 196H560', '#ef4444', 's1')}
        {wire('M500 256H560', '#94a3b8', 's2')}
        <rect x="560" y="160" width="170" height="130" rx="9" fill="url(#emDark)" stroke="#94a3b8" strokeOpacity=".4" />
        <text x="645" y="177" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontWeight="800">Load Bank · {cfg.loadPf === 1 ? 'Resistive' : 'R-L, 0.8 pf'}</text>
        {Array.from({ length: 8 }, (_, i) => { const cx = 588 + (i % 4) * 38, cy = 208 + Math.floor(i / 4) * 44, onL = live && i < lit; return <g key={i}><circle cx={cx} cy={cy} r="13" fill={onL ? 'url(#emLamp)' : '#334155'} opacity={onL ? 0.55 + glow * 0.45 : 1} className={onL ? 'em-glow' : ''} /><circle cx={cx} cy={cy} r="13" fill="none" stroke="#64748b" /><rect x={cx - 5} y={cy + 12} width="10" height="6" fill="#64748b" /></g> })}
        <text x="645" y="282" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="700">{cfg.loadKw.toFixed(1)} kW switched on</text>
      </g>}
    </g>
  )
}
