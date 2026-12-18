/* Standard circuit diagrams for each test (drawn black on white so they print in the report). */
import type { TestId } from './engine'

const K = '#0f172a'
const L = (d: string, w = 1.6) => <path d={d} fill="none" stroke={K} strokeWidth={w} strokeLinejoin="round" />
const Dot = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="3" fill={K} />
const T = ({ x, y, s, a = 'middle', z = 11, w = 700, c = K }: { x: number; y: number; s: string; a?: 'start' | 'middle' | 'end'; z?: number; w?: number; c?: string }) => <text x={x} y={y} textAnchor={a} fontSize={z} fontWeight={w} fill={c} fontFamily="Segoe UI,system-ui,sans-serif">{s}</text>
/** meter on a horizontal line centred at x */
const MeterH = ({ x, y, l, r = 15 }: { x: number; y: number; l: string; r?: number }) => <g><circle cx={x} cy={y} r={r} fill="#fff" stroke={K} strokeWidth="1.6" /><T x={x} y={y + 4.5} s={l} z={13} w={800} /></g>
/** meter on a vertical line centred at y */
const MeterV = MeterH
/** wattmeter: current coil M→L on the line (x..x+60), pressure coil C,V hanging below */
const Watt = ({ x, y, l, up }: { x: number; y: number; l: string; up?: boolean }) => (
  <g>
    <rect x={x} y={y - 13} width="60" height="26" fill="#fff" stroke={K} strokeWidth="1.6" />
    <line x1={x + 6} y1={y} x2={x + 54} y2={y} stroke={K} strokeWidth="3.2" />
    <T x={x + 30} y={up ? y + 28 : y - 20} s={l} z={11} w={800} />
    <T x={x - 3} y={y - 5} s="M" a="end" z={9} /><T x={x + 63} y={y - 5} s="L" a="start" z={9} />
    {L(`M${x + 14} ${y + (up ? -13 : 13)}v${up ? -16 : 16}`)}{L(`M${x + 46} ${y + (up ? -13 : 13)}v${up ? -16 : 16}`)}
    <path d={`M${x + 22} ${y + (up ? -21 : 21)}h16`} stroke={K} strokeWidth="1.2" strokeDasharray="2 2" />
    <T x={x + 10} y={y + (up ? -32 : 40)} s="C" a="end" z={9} /><T x={x + 50} y={y + (up ? -32 : 40)} s="V" a="start" z={9} />
  </g>
)
const Fuse = ({ x, y }: { x: number; y: number }) => <rect x={x} y={y - 5} width="22" height="10" fill="#fff" stroke={K} strokeWidth="1.4" />
const SwitchBlade = ({ x, y }: { x: number; y: number }) => <g><Dot x={x} y={y} /><line x1={x} y1={y} x2={x + 22} y2={y - 12} stroke={K} strokeWidth="1.6" /><Dot x={x + 26} y={y} /></g>
const Resistor = ({ x, y, w = 60, vertical }: { x: number; y: number; w?: number; vertical?: boolean }) => {
  const n = 6, s = w / n
  const d = vertical ? `M${x} ${y}` + Array.from({ length: n }, (_, i) => `l${i % 2 ? -7 : 7} ${s / 2}l${i % 2 ? 7 : -7} ${s / 2}`).join('') : `M${x} ${y}` + Array.from({ length: n }, (_, i) => `l${s / 2} ${i % 2 ? 7 : -7}l${s / 2} ${i % 2 ? -7 : 7}`).join('')
  return <path d={d} fill="none" stroke={K} strokeWidth="1.6" />
}
const Arrow = ({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 7
  return <g><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={K} strokeWidth="1.4" /><path d={`M${x2} ${y2}L${x2 - h * Math.cos(a - 0.4)} ${y2 - h * Math.sin(a - 0.4)}L${x2 - h * Math.cos(a + 0.4)} ${y2 - h * Math.sin(a + 0.4)}Z`} fill={K} /></g>
}
const Coil = ({ x, y, n = 5, h = 14, vertical = true, side = 1 }: { x: number; y: number; n?: number; h?: number; vertical?: boolean; side?: number }) => {
  const d = vertical ? `M${x} ${y}` + Array.from({ length: n }, () => `a${h / 2} ${h / 2} 0 0 ${side > 0 ? 1 : 0} 0 ${h}`).join('') : `M${x} ${y}` + Array.from({ length: n }, () => `a${h / 2} ${h / 2} 0 0 1 ${h} 0`).join('')
  return <path d={d} fill="none" stroke={K} strokeWidth="1.8" />
}
const Variac3 = ({ x, y }: { x: number; y: number }) => (
  <g><rect x={x} y={y} width="70" height="230" fill="#fff" stroke={K} strokeWidth="1.4" strokeDasharray="5 3" />
    {[0, 1, 2].map(i => <g key={i}><Coil x={x + 22} y={y + 14 + i * 76} n={3} h={14} /><Arrow x1={x + 50} y1={y + 62 + i * 76} x2={x + 30} y2={y + 30 + i * 76} /></g>)}
    <T x={x + 35} y={y + 246} s="3-Φ autotransformer" z={10} /></g>
)
const Variac1 = ({ x, y, h = 200 }: { x: number; y: number; h?: number }) => (
  <g><rect x={x} y={y} width="56" height={h} fill="#fff" stroke={K} strokeWidth="1.4" strokeDasharray="5 3" /><Coil x={x + 20} y={y + h / 2 - 42} n={6} h={14} /><Arrow x1={x + 46} y1={y + h / 2 + 30} x2={x + 28} y2={y + h / 2 - 16} /><T x={x + 28} y={y + h + 16} s="1-Φ autotransformer" z={10} /></g>
)

function ImDiagram({ test }: { test: TestId }) {
  const yR = 80, yY = 180, yB = 280
  return (
    <svg viewBox="0 0 900 380" className="em-sch">
      <T x={30} y={30} s="3-Φ, 415 V, 50 Hz AC supply" a="start" z={11} />
      {[[yR, 'R'], [yY, 'Y'], [yB, 'B']].map(([y, l]) => <g key={l as string}><T x={22} y={(y as number) + 4} s={l as string} a="end" z={12} w={800} />{L(`M30 ${y}H60`)}<SwitchBlade x={60} y={y as number} />{L(`M86 ${y}H100`)}<Fuse x={100} y={y as number} />{L(`M122 ${y}H160`)}</g>)}
      <T x={88} y={yB + 30} s="TPST switch" z={10} /><T x={111} y={yB + 46} s="fuses" z={10} />
      <rect x="54" y={yR - 26} width="40" height={yB - yR + 42} fill="none" stroke={K} strokeWidth="1" strokeDasharray="3 3" />
      <Variac3 x={160} y={yR - 30} />
      {/* outputs */}
      {L(`M230 ${yR}H285`)}<MeterH x={300} y={yR} l="A" />{L(`M315 ${yR}H370`)}<Watt x={370} y={yR} l="W₁" />{L(`M430 ${yR}H700V140`)}
      {L(`M230 ${yY}H370`)}<Watt x={370} y={yY} l="W₂" />{L(`M430 ${yY}H700`)}
      {L(`M230 ${yB}H700V220`)}
      {/* pressure coils to line B */}
      {L(`M416 ${yR + 29}V${yR + 44}H470V${yB}`)}<Dot x={470} y={yB} />
      {L(`M416 ${yY + 29}V${yY + 44}H490V${yB}`)}<Dot x={490} y={yB} />
      {L(`M384 ${yR + 29}V${yR + 36}H352V${yR}`)}<Dot x={352} y={yR} />
      {L(`M384 ${yY + 29}V${yY + 36}H352V${yY}`)}<Dot x={352} y={yY} />
      <path d={`M466 ${yY}a4 4 0 0 1 8 0`} fill="#fff" stroke={K} strokeWidth="1.6" />
      {/* voltmeter R–Y */}
      {L(`M590 ${yR}V115`)}<MeterV x={590} y={130} l="V" />{L(`M590 145V${yY}`)}<Dot x={590} y={yR} /><Dot x={590} y={yY} />
      {/* motor */}
      <circle cx="700" cy="180" r="42" fill="#fff" stroke={K} strokeWidth="2" /><T x={700} y={178} s="3-Φ IM" z={12} w={800} /><T x={700} y={194} s="5 kW" z={10} w={600} />
      <T x={712} y={130} s="U" a="start" z={9} /><T x={652} y={172} s="V" a="end" z={9} /><T x={712} y={236} s="W" a="start" z={9} />
      {L('M742 180H780', 3)}
      {test === 'im-noload' ? <T x={815} y={184} s="(no load)" z={10} /> : <g><rect x="780" y="150" width="80" height="60" fill="#fff" stroke={K} strokeWidth="1.6" /><T x={820} y={176} s={test === 'im-blocked' ? 'Rotor' : 'Dynamo-'} z={10} /><T x={820} y={190} s={test === 'im-blocked' ? 'locked' : 'meter'} z={10} /></g>}
      <T x={450} y={360} s={`Two-wattmeter method · ${test === 'im-noload' ? 'No-load test' : test === 'im-blocked' ? 'Blocked-rotor test (reduced voltage)' : 'Load test'}`} z={11} w={600} c="#475569" />
    </svg>
  )
}

function DcDiagram({ test }: { test: TestId }) {
  const speed = test === 'dc-speed'
  return (
    <svg viewBox="0 0 900 380" className="em-sch">
      <T x={30} y={40} s="220 V DC supply" a="start" z={11} />
      <T x={22} y={84} s="+" a="end" z={15} w={800} /><T x={22} y={324} s="−" a="end" z={15} w={800} />
      {L('M30 80H56')}<SwitchBlade x={56} y={80} />{L('M82 80H96')}<Fuse x={96} y={80} />{L('M118 80H160')}
      {L('M30 320H56')}<SwitchBlade x={56} y={320} />{L('M82 320H96')}<Fuse x={96} y={320} />{L('M118 320H820')}
      <T x={78} y={350} s="DPST switch · fuses" z={10} />
      <MeterH x={175} y={80} l="A" />{L('M190 80H250')}
      {L('M220 80V185')}<Dot x={220} y={80} /><MeterV x={220} y={200} l="V" />{L('M220 215V320')}<Dot x={220} y={320} />
      {/* 3-point starter */}
      <rect x="250" y="40" width="150" height="100" fill="#fff" stroke={K} strokeWidth="1.6" />
      <T x={325} y={34} s="3-point starter" z={10} />
      {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={270 + i * 22} cy="66" r="3" fill={K} />)}
      <Resistor x={270} y={66} w={110} /><line x1="325" y1="118" x2="280" y2="70" stroke={K} strokeWidth="2.4" /><circle cx="325" cy="118" r="4" fill={K} />
      <rect x="350" y="102" width="28" height="18" fill="#fff" stroke={K} strokeWidth="1.2" /><T x={364} y={135} s="NVC" z={8} />
      <T x={256} y={94} s="L" a="start" z={11} w={800} /><T x={394} y={94} s="A" a="end" z={11} w={800} /><T x={300} y={135} s="F" z={11} w={800} />
      {L('M400 80H430')}
      {speed ? <g><Resistor x={430} y={80} w={70} /><Arrow x1={440} y1={98} x2={492} y2={62} /><T x={465} y={110} s="R_ext (armature)" z={9} />{L('M500 80H600V150')}</g> : L('M400 80H600V150')}
      {/* armature */}
      <circle cx="600" cy="190" r="36" fill="#fff" stroke={K} strokeWidth="2" /><T x={600} y={195} s="M" z={16} w={800} />
      <rect x="592" y="148" width="16" height="8" fill={K} /><rect x="592" y="224" width="16" height="8" fill={K} />
      <T x={612} y={146} s="A" a="start" z={9} /><T x={612} y={244} s="AA" a="start" z={9} />
      {L('M600 232V320')}<Dot x={600} y={320} />
      {speed && <g>{L('M600 110H690V160')}<Dot x={600} y={110} /><MeterV x={690} y={175} l="V" />{L('M690 190V320')}<Dot x={690} y={320} /><T x={712} y={180} s="V_a" a="start" z={10} /></g>}
      {/* brake drum */}
      {L('M636 190H660', 3)}
      {!speed && <g><circle cx="690" cy="190" r="26" fill="#fff" stroke={K} strokeWidth="1.6" /><path d="M664 190V120M716 190V120" stroke={K} strokeWidth="1.4" /><rect x="652" y="98" width="24" height="22" fill="#fff" stroke={K} /><rect x="704" y="98" width="24" height="22" fill="#fff" stroke={K} /><T x={664} y={93} s="S₁" z={10} /><T x={716} y={93} s="S₂" z={10} /><T x={690} y={238} s="brake drum" z={9} /></g>}
      {/* field circuit */}
      {L('M300 140V170H330')}<MeterH x={345} y={170} l="A" />{L('M360 170H390')}<T x={345} y={200} s="I_f" z={10} />
      <Resistor x={390} y={170} w={70} /><Arrow x1={398} y1={190} x2={452} y2={150} /><T x={425} y={208} s="field rheostat" z={9} />
      {L('M460 170H520V215')}
      <Coil x={520} y={215} n={5} h={14} />
      {L('M520 285V320')}<Dot x={520} y={320} />
      <T x={534} y={252} s="Z–ZZ" a="start" z={9} /><T x={534} y={266} s="shunt field" a="start" z={9} />
      <T x={450} y={368} s={speed ? 'Speed control: armature-resistance control and field (flux) control' : 'Brake test on a DC shunt motor'} z={11} w={600} c="#475569" />
    </svg>
  )
}

function TfDiagram({ test }: { test: TestId }) {
  const yT = 80, yB = 290
  const supply = (
    <g>
      <T x={26} y={40} s={test === 'tf-load' ? '1-Φ, 230 V, 50 Hz' : '1-Φ, 230 V, 50 Hz AC'} a="start" z={11} />
      <T x={20} y={yT + 4} s="P" a="end" z={12} w={800} /><T x={20} y={yB + 4} s="N" a="end" z={12} w={800} />
      {L(`M26 ${yT}H50`)}<SwitchBlade x={50} y={yT} />{L(`M76 ${yT}H88`)}<Fuse x={88} y={yT} />{L(`M110 ${yT}H140V120`)}
      {L(`M26 ${yB}H50`)}<SwitchBlade x={50} y={yB} />{L(`M76 ${yB}H140V250`)}
      <Variac1 x={120} y={110} h={140} />
    </g>
  )
  const meters = (vl: string, wl: string) => (
    <g>
      {L(`M176 160H200V${yT}H215`)}<MeterH x={230} y={yT} l="A" />{L(`M245 ${yT}H290`)}<Watt x={290} y={yT} l={wl} />{L(`M350 ${yT}H470`)}
      {L(`M304 ${yT + 29}V${yT + 36}H274V${yT}`)}<Dot x={274} y={yT} />
      {L(`M336 ${yT + 29}V${yB}`)}<Dot x={336} y={yB} />
      {L(`M176 220H200V${yB}H470`)}
      {L(`M410 ${yT}V170`)}<Dot x={410} y={yT} /><MeterV x={410} y={185} l="V" />{L(`M410 200V${yB}`)}<Dot x={410} y={yB} /><T x={432} y={190} s={vl} a="start" z={10} />
    </g>
  )
  const core = (lLabel: string, rLabel: string) => (
    <g>
      {L(`M470 ${yT}V140`)}<Coil x={470} y={140} n={5} h={14} />{L(`M470 210V${yB}`)}
      <line x1="492" y1="128" x2="492" y2="222" stroke={K} strokeWidth="2" /><line x1="500" y1="128" x2="500" y2="222" stroke={K} strokeWidth="2" />
      <Coil x={522} y={140} n={5} h={14} side={-1} />
      <T x={458} y={130} s={lLabel} a="end" z={10} /><T x={536} y={130} s={rLabel} a="start" z={10} />
    </g>
  )
  if (test === 'tf-oc') return (
    <svg viewBox="0 0 900 380" className="em-sch">
      {supply}{meters('V₀', 'W (LPF)')}{core('LV 115 V', 'HV 230 V')}
      {L(`M522 140V${yT}H640V170`)}<MeterV x={640} y={185} l="V" />{L(`M640 200V${yB}H522V210`)}<T x={662} y={190} s="V_HV (open)" a="start" z={10} />
      <T x={450} y={360} s="Open-circuit test: LV energised at rated voltage, HV open" z={11} w={600} c="#475569" />
    </svg>
  )
  if (test === 'tf-sc') return (
    <svg viewBox="0 0 900 380" className="em-sch">
      {supply}{meters('V_sc', 'W (UPF)')}{core('HV 230 V', 'LV 115 V')}
      {L(`M522 140V${yT}H600V${yB}H522V210`, 3.2)}<T x={612} y={190} s="LV short-circuited" a="start" z={10} />
      <T x={450} y={360} s="Short-circuit test: HV energised at reduced voltage, LV shorted" z={11} w={600} c="#475569" />
    </svg>
  )
  return (
    <svg viewBox="0 0 900 380" className="em-sch">
      {supply}{meters('V₁', 'W₁')}{core('HV', 'LV')}
      {L(`M522 140V${yT}H545`)}<MeterH x={560} y={yT} l="A" />{L(`M575 ${yT}H610`)}<Watt x={610} y={yT} l="W₂" />{L(`M670 ${yT}H800V160`)}
      {L(`M624 ${yT + 29}V${yT + 36}H594V${yT}`)}<Dot x={594} y={yT} />
      {L(`M656 ${yT + 29}V${yB}`)}<Dot x={656} y={yB} />
      {L(`M522 210V${yB}H800V220`)}
      {L(`M720 ${yT}V170`)}<Dot x={720} y={yT} /><MeterV x={720} y={185} l="V" />{L(`M720 200V${yB}`)}<Dot x={720} y={yB} /><T x={742} y={190} s="V₂" a="start" z={10} />
      <Resistor x={800} y={160} w={60} vertical /><Arrow x1={782} y1={222} x2={818} y2={166} /><T x={820} y={240} s="load" a="start" z={10} />
      <T x={450} y={360} s="Direct load test on a single-phase transformer" z={11} w={600} c="#475569" />
    </svg>
  )
}

export default function Schematic({ test }: { test: TestId }) {
  if (test.startsWith('im-')) return <ImDiagram test={test} />
  if (test.startsWith('dc-')) return <DcDiagram test={test} />
  return <TfDiagram test={test} />
}
