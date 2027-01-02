/* "Design your own": a free circuit sheet inside every EEE lab. The student places parts, wires and a ground,
   runs the circuit, and can put a fault into it to see how the same circuit behaves when something is wrong.
   The sheet, the live simulation and the scope are the ones of the ECE circuit lab. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Circle as Dot, ClipboardList, FilePlus2, PenTool, RotateCcw, ShieldAlert, Trash2, TriangleAlert, Undo2 } from 'lucide-react'
import EceStyles from '../../../mini-projects-ece/components/EceStyles'
import CircuitLab, { type LabHandle } from '../../../mini-projects-ece/components/circuit/CircuitLab'
import { emptyCircuit, type Circuit } from '../../../mini-projects-ece/components/circuit/model'
import { mxConfirm } from '../../../mini-projects-mech/components/MxDialog'
import type { EeeLab } from '../experiments'
import type { MachinesHandle } from '../MachinesLab'
import { FAULTS, STARTERS, checkCircuit, withFault, type FaultId, type Starter } from './model'

interface Test { n: number; ok: boolean; name: string; result: string; why: string; readings: string }
export interface DesignDoc { circuit: Circuit; base?: Circuit | null; fault?: FaultId | null; log?: Test[] }
interface Props { lab: EeeLab; initial?: DesignDoc | null; onDirty?: () => void }

const DesignLab = forwardRef<MachinesHandle, Props>(({ lab, initial, onDirty }, ref) => {
  const cl = useRef<LabHandle>(null)
  const starters = STARTERS[lab]
  const [sheet, setSheet] = useState(() => ({ key: 0, circuit: initial?.circuit || starters[0].make(), run: false }))
  const [circuit, setCircuit] = useState<Circuit>(sheet.circuit)
  const [from, setFrom] = useState<string>(initial?.circuit ? '' : starters[0].id)
  const [changed, setChanged] = useState(!!initial?.circuit)
  /* the working circuit that was on the sheet before a fault was put in */
  const [base, setBase] = useState<Circuit | null>(initial?.base || null)
  const [fault, setFault] = useState<FaultId | null>(initial?.fault || null)
  const [log, setLog] = useState<Test[]>(initial?.log || [])
  const [check, setCheck] = useState(() => checkCircuit(sheet.circuit))

  useEffect(() => { const t = setTimeout(() => setCheck(checkCircuit(circuit)), 250); return () => clearTimeout(t) }, [circuit])
  const load = (c: Circuit, run: boolean) => { setSheet(s => ({ key: s.key + 1, circuit: c, run })); setCircuit(c); setCheck(checkCircuit(c)) }
  useEffect(() => { if (!sheet.run) return; const t = setTimeout(() => cl.current?.run(), 120); return () => clearTimeout(t) }, [sheet])

  const replace = async () => !changed || !circuit.parts.length || mxConfirm({ title: 'Replace your circuit?', message: 'The circuit on the sheet will be removed. Save it first if you want to keep it.', confirmText: 'Replace it', cancelText: 'Keep mine', tone: 'warn' })
  const open = async (s: Starter | null) => {
    if (!(await replace())) return
    load(s ? s.make() : emptyCircuit('analog'), false); setFrom(s ? s.id : 'blank'); setChanged(false); setBase(null); setFault(null)
  }
  const inject = (id: FaultId) => {
    const ok = base || circuit, c = withFault(ok, id)
    if (!c) return
    setBase(ok); setFault(id); load(c, true); onDirty?.()
  }
  const restore = () => { if (!base) return; load(base, true); setBase(null); setFault(null); onDirty?.() }

  const good = base || circuit
  const can = useMemo(() => new Set(FAULTS.filter(f => withFault(good, f.id)).map(f => f.id)), [good])
  const fname = FAULTS.find(f => f.id === fault)?.name
  const odd = !!fault && check.ok
  const title = odd ? 'It still runs, but not as designed' : check.title
  const why = odd ? (fault === 'over' ? 'No part is overloaded yet, but every voltage and current is ten times higher than planned.' : 'The part that was turned round changes the result. Compare the meters and the scope with the working circuit.') : check.why
  const bad = !check.ok || odd

  const record = () => {
    if (check.empty) return
    setLog(l => [...l, { n: l.reduce((m, x) => Math.max(m, x.n), 0) + 1, ok: !bad, name: fname ? `Fault: ${fname}` : 'My circuit', result: title, why, readings: check.readings.join(', ') }]); onDirty?.()
  }
  const goals = [
    { label: 'Supply, load and ground in place', ok: good.parts.some(p => ['dc', 'ac', 'isrc'].includes(p.type)) && good.parts.some(p => p.type === 'ground') && good.parts.length > 2 },
    { label: 'Record a working test', ok: log.some(x => x.ok) },
    { label: 'Record a faulty test', ok: log.some(x => !x.ok) },
  ]
  const done = goals.filter(g => g.ok).length
  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const doc: DesignDoc = { circuit: cl.current?.getCircuit() || circuit, base, fault, log }
      const lines = [`Own design: ${good.parts.length} parts, ${done}/${goals.length} objectives, ${log.length} test(s).`, ...log.slice(-6).map(x => `${x.ok ? 'Works' : 'Faulty'} – ${x.name}: ${x.result}${x.readings ? ` (${x.readings})` : ''}`)]
      return { data: JSON.stringify(doc), results: lines.join('\n'), done, total: goals.length }
    },
  }))

  return (
    <div className="em-design">
      <EceStyles />
      <div className="ed-bar">
        <div><span className="ed-l">Start from</span>
          <button className={`ed-chip${from === 'blank' ? ' on' : ''}`} onClick={() => open(null)}><FilePlus2 size={14} /> Blank sheet</button>
          {starters.map(s => <button key={s.id} className={`ed-chip${from === s.id ? ' on' : ''}`} title={s.aim} onClick={() => open(s)}>{s.name}</button>)}</div>
        <div><span className="ed-l">Try a fault</span>
          {FAULTS.map(x => <button key={x.id} className={`ed-chip bad${fault === x.id ? ' on' : ''}`} disabled={!can.has(x.id)} title={can.has(x.id) ? x.tip : 'This fault does not fit this circuit'} onClick={() => inject(x.id)}>{x.name}</button>)}
          {base && <button className="ed-chip good" onClick={restore}><Undo2 size={14} /> Back to working circuit</button>}</div>
      </div>

      <div className={`ed-check ${check.empty ? 'none' : bad ? 'bad' : 'ok'}`} role="status">
        {check.empty ? <PenTool size={20} /> : bad ? <ShieldAlert size={20} /> : <CheckCircle2 size={20} />}
        <div className="ed-msg"><b>{title}</b> <span>{why}</span>
          {!check.ok && check.fix.length > 0 && <em>How to fix: {check.fix.join(' ')}</em>}</div>
        <ul>{check.items.map(i => <li key={i.k} className={i.ok === null ? '' : i.ok ? 'ok' : 'no'}>{i.ok === null ? <Dot size={13} /> : i.ok ? <CheckCircle2 size={13} /> : <TriangleAlert size={13} />} {i.label}</li>)}</ul>
        <button className="em-hb or" onClick={record} disabled={check.empty}><ClipboardList size={14} /> Record this test</button>
      </div>

      <CircuitLab key={sheet.key} ref={cl} kit="analog" initial={sheet.circuit} title="Design your own circuit" icon={<PenTool size={18} color="#ff9a4d" />}
        onChange={c => { setCircuit(c); setChanged(true); setFault(null); onDirty?.() }} />

      <div className="ed-log">
        <div className="ed-goals"><b>Test log</b>{goals.map(g => <span key={g.label} className={g.ok ? 'ok' : ''}>{g.ok ? <CheckCircle2 size={14} /> : <Dot size={14} />} {g.label}</span>)}
          {log.length > 0 && <button className="em-hb sm" onClick={async () => { if (await mxConfirm({ title: 'Clear the test log?', message: 'All recorded tests of this design are removed.', confirmText: 'Clear', tone: 'warn' })) { setLog([]); onDirty?.() } }}><RotateCcw size={13} /> Clear</button>}</div>
        {log.length > 0 && <div className="em-scroll"><table className="em-tbl"><thead><tr><th>#</th><th>Test</th><th>Result</th><th>What happened</th><th>Meters</th><th /></tr></thead>
          <tbody>{log.map(x => <tr key={x.n}><td>{x.n}</td><td>{x.name}</td><td><span className={`ed-tag ${x.ok ? 'ok' : 'bad'}`}>{x.ok ? 'Works' : 'Faulty'}</span></td><td>{x.ok ? x.why : `${x.result}. ${x.why}`}</td><td>{x.readings || '—'}</td>
            <td className="r"><button className="x" title="Delete this test" onClick={() => { setLog(l => l.filter(q => q.n !== x.n)); onDirty?.() }}><Trash2 size={14} /></button></td></tr>)}</tbody></table></div>}
      </div>
    </div>
  )
})
DesignLab.displayName = 'DesignLab'
export default DesignLab
