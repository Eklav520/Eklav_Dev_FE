/* The bench used by the Control Systems, Power Systems and Measurements labs, and by the synchronous,
   single-phase and universal machine experiments. Same way of working as the other EEE labs: set up,
   run, read the meters, record readings, compare with theory, calculate, and print the record. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Activity, BookOpen, Calculator, CheckCircle2, ChevronDown, Circle, ClipboardList, Cpu, Download, Eye, FlaskConical, LineChart as GraphIcon, ListOrdered, MessageCircleQuestion, Play, Printer, RotateCcw, ShieldAlert, Square, Table2, Trash2, TriangleAlert, Zap } from 'lucide-react'
import type { EeeExperiment } from './experiments'
import { answerOk, type PCtl, type PDoc, type PReading } from './pe/engine'
import { PChart, sub } from './pe/Charts'
import { Slider } from './PeLab'
import HowItWorks from './HowItWorks'
import { howSteps } from './explain'
import { benchChecks, fmt, solveBench, type BenchDef, type Col } from './bench/core'
import { mxConfirm } from '../../mini-projects-mech/components/MxDialog'
import type { MachinesHandle } from './MachinesLab'

interface Props { exp: EeeExperiment; defs: BenchDef[]; labName: string; initial?: PDoc | null; studentName?: string; onDirty?: () => void; onGuide?: () => void; onSave?: () => void }
type Tab = 'sim' | 'graphs' | 'obs' | 'calc' | 'viva' | 'theory' | 'report'
const today = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
const optText = (c: PCtl, x: number) => (c.labels ? c.labels[c.opts!.indexOf(x)] ?? String(x) : `${x}${c.unit ? ` ${c.unit}` : ''}`)
const cell = (c: Col, r: PReading) => { const x = c.src === 'in' ? r.in[c.k] : r.out[c.k]; return c.labels ? c.labels[x] ?? '—' : fmt(x, c.dp) }
const colHead = (c: Col) => `${sub(c.label)}${c.unit ? ` (${c.unit})` : ''}`

const BenchLab = forwardRef<MachinesHandle, Props>(({ exp, defs, labName, initial, studentName, onDirty, onGuide, onSave }, ref) => {
  const def = defs.find(d => d.exp.id === exp.id)!
  const tol = def.tol ?? 3
  const [v, setV] = useState<Record<string, number>>(() => ({ ...def.init, ...(initial?.v || {}) }))
  const [rows, setRows] = useState<PReading[]>(() => initial?.rows || [])
  const [answers, setAnswers] = useState<Record<string, string>>(() => initial?.answers || {})
  const [revealed, setRevealed] = useState<string[]>(() => initial?.revealed || [])
  const [tab, setTab] = useState<Tab>('sim')
  const [on, setOn] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)
  const [openQ, setOpenQ] = useState<number | null>(0)
  const [cursor, setCursor] = useState<number | null>(null)

  const o = useMemo(() => solveBench(def, v), [def, v])
  const th = useMemo(() => def.theory(v, o), [def, v, o])
  const graphs = useMemo(() => def.graphs(v, rows, on), [def, v, rows, on])
  /* calculations use the last recorded reading, so the answer doesn't change while sliders move */
  const last = rows[rows.length - 1]
  const qs = useMemo(() => def.answers(last ? { ...v, ...last.in } : v, last ? solveBench(def, { ...v, ...last.in }) : o), [def, v, o, last])
  const right = (k: string) => { const a = qs.find(x => x.k === k); return !!a && answerOk(a, answers[k]) === true && !revealed.includes(k) }
  const ck = benchChecks(def, rows, qs, a => right(a.k))
  const done = ck.list.filter(c => c.ok).length
  const warns = def.warn?.(v, o) || []
  const ctls = def.ctls.filter(c => !c.show || c.show(v))
  const span = def.anim?.(v)

  /* the cursor sweeps the first graph while the bench is running */
  useEffect(() => {
    if (!on || !span) { setCursor(null); return }
    let raf = 0; const t0 = performance.now()
    const tick = (t: number) => { setCursor((((t - t0) / 5000) % 1) * span); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [on, span])

  const startState = useRef<string | null>(null)
  useEffect(() => {
    const now = JSON.stringify([v, rows, answers, revealed])
    if (startState.current === null) { startState.current = now; return }
    if (now !== startState.current) onDirty?.()
  }, [v, rows, answers, revealed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 2600); return () => clearTimeout(t) }, [flash])
  const set = (k: string, x: number) => setV(c => ({ ...c, [k]: x }))

  const record = () => {
    if (!on) return
    const n = rows.reduce((m, r) => Math.max(m, r.n), 0) + 1
    setRows(rs => [...rs, { n, in: { ...v }, out: { ...o } }])
    setFlash(`Reading #${n} recorded`)
  }
  const reset = async () => {
    if (!(await mxConfirm({ title: 'Reset this experiment?', message: 'The bench goes back to its starting settings and all recorded readings and answers are cleared.', confirmText: 'Reset', tone: 'warn' }))) return
    setOn(false); setV({ ...def.init }); setRows([]); setAnswers({}); setRevealed([])
  }

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const lines = [`${exp.title}: ${done}/${ck.list.length} objectives, ${rows.length} reading(s).`]
      if (ck.verdict?.ok) lines.push(ck.verdict.text)
      qs.forEach(a => lines.push(`${a.label}: ${fmt(a.value, 3)} ${a.unit}${right(a.k) ? ' ✓' : ''}`))
      const doc: PDoc = { v, rows, answers, revealed }
      return { data: JSON.stringify(doc), results: lines.slice(0, 8).join('\n'), done, total: ck.list.length }
    },
  }))

  const TABS: [Tab, string, JSX.Element][] = [['sim', 'Setup & Simulation', <Play size={13} key="s" />], ['graphs', 'Graphs', <GraphIcon size={13} key="g" />], ['obs', 'Results', <Table2 size={13} key="o" />]]
  const list = { margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.6, color: '#cbd5e1' } as const

  return (
    <div className="em-ws">
      <div className="em-exp-h">
        <h2><FlaskConical size={22} /> Experiment : <span>{exp.title}</span></h2>
        <div className="em-exp-acts">
          <button className={`em-hb${tab === 'theory' ? ' on' : ''}`} onClick={() => setTab('theory')}><BookOpen size={15} /> Theory</button>
          {onGuide && <button className="em-hb" onClick={onGuide}><ListOrdered size={15} /> Procedure</button>}
          <button className={`em-hb${tab === 'calc' ? ' on' : ''}`} onClick={() => setTab('calc')}><Calculator size={15} /> Calculations</button>
          <button className={`em-hb${tab === 'viva' ? ' on' : ''}`} onClick={() => setTab('viva')}><MessageCircleQuestion size={15} /> Viva</button>
          <button className={`em-hb${tab === 'report' ? ' on' : ''}`} onClick={() => setTab('report')}><Printer size={15} /> Report</button>
        </div>
      </div>
      <div className="em-tabs" role="tablist">
        {TABS.map(([k, l, ic]) => <button key={k} role="tab" aria-selected={tab === k} className={`em-tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{ic}{l}{k === 'obs' && rows.length > 0 && <small>{rows.length}</small>}</button>)}
      </div>

      {tab === 'sim' && (
        <div className="ec-body">
          <aside className="em-panel em-setup">
            <div className="em-ph">Experiment Setup</div>
            {ctls.map(c => c.opts
              ? <label key={c.k} className="em-f"><span>{sub(c.label)}</span><select value={v[c.k]} onChange={e => set(c.k, Number(e.target.value))}>{c.opts.map(x => <option key={x} value={x}>{optText(c, x)}</option>)}</select></label>
              : <Slider key={c.k} label={sub(c.label)} value={v[c.k]} min={c.min} max={c.max} step={c.step} unit={c.unit} onChange={x => set(c.k, x)} />)}
            {warns.slice(0, 2).map(w => <div key={w} className="em-msg warn"><TriangleAlert size={14} /><span>{w}</span></div>)}
            <div className="em-spacer" />
            <button className={`em-btn-run${on ? ' stop' : ''}`} onClick={() => setOn(x => !x)}>{on ? <><Square size={16} /> Stop Simulation</> : <><Play size={18} fill="currentColor" /> Run Simulation</>}</button>
            <div className="em-row2 rec">
              <button className="em-btn2 rec" onClick={record} disabled={!on} title={on ? 'Add the meter readings to the results table' : 'Run the simulation first'}><ClipboardList size={15} /> Record reading</button>
              <button className="em-btn2" onClick={() => setTab('obs')} title="Open the results table"><Eye size={15} /> {rows.length}</button>
            </div>
            <div className="em-row2">
              <button className="em-btn2" onClick={reset}><RotateCcw size={15} /> Reset</button>
              <button className="em-btn2" onClick={() => onSave?.()} disabled={!onSave}><Download size={15} /> Save Result</button>
            </div>
            {flash && <div className="em-msg info" role="status" style={{ borderColor: 'rgba(74,222,128,.5)', color: '#bbf7d0', background: 'rgba(20,83,45,.45)' }}><CheckCircle2 size={14} /> {flash}</div>}
          </aside>

          <section className="em-panel ec-sch-p" style={{ margin: 0 }}>
            <div className="em-rig-h"><div className="em-ph">Setup diagram <small>{def.name}</small></div><span className={`em-status ${on ? 'on' : ''}`}><i />{on ? 'Running' : 'Supply OFF'}</span></div>
            {def.diagram(v, o, on)}
          </section>

          <aside className="em-panel em-live">
            <div className="em-ph"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Activity size={18} color="#ff7a1a" /> Live Measurements</span></div>
            <div className="em-meas">
              {def.meters.map(m => <div key={m.k}><i className="ico">{m.ico}</i><span title={`${m.label} (${sub(m.sym)})`}>{m.label} ({sub(m.sym)})</span><b>{on ? fmt(o[m.k], m.dp) : '—'}<em>{m.unit}</em></b></div>)}
            </div>
            <HowItWorks steps={howSteps(exp.id, v, o)} on={on} />
          </aside>

          <div className="em-panel ec-g1"><div className="em-ph" style={{ fontSize: 14.5 }}>{sub(graphs[0].title)}</div><PChart g={graphs[0]} height={190} cursor={cursor} /><div className="em-chart-note">{!on && span ? 'Press Run Simulation to see the response.' : graphs[0].note ? sub(graphs[0].note) : ''}</div></div>
          <div className="em-panel ec-g2"><div className="em-ph" style={{ fontSize: 14.5 }}>{sub(graphs[1].title)}</div><PChart g={graphs[1]} height={190} />{graphs[1].note && <div className="em-chart-note">{sub(graphs[1].note)}</div>}</div>

          <aside className="em-panel em-res">
            <div className="em-ph">Performance Summary <small>{done}/{ck.list.length} objectives</small></div>
            <div className="em-chk pe-sum">{def.summary(v, o).map(([a, b]) => <div key={a} className={on ? 'ok' : ''}>{on ? <CheckCircle2 size={16} color="#22c55e" fill="rgba(34,197,94,.18)" /> : <Circle size={16} color="#475569" />}<span>{sub(a)} :</span><b>{on ? sub(b) : '—'}</b></div>)}</div>
            {ck.verdict ? <div className={`ec-verdict${ck.verdict.ok ? '' : ' bad'}`}>{ck.verdict.ok ? <CheckCircle2 size={20} /> : <ShieldAlert size={18} />}<span>{sub(ck.verdict.text)}</span></div>
              : on && <div className="ec-verdict"><CheckCircle2 size={20} /><span>{Number.isFinite(th.value) ? `Theory: ${sub(th.label)} = ${fmt(th.value, 3)} ${th.unit}` : sub(th.formula)}</span></div>}
          </aside>
        </div>
      )}

      {tab === 'graphs' && (
        <div className="em-page">
          {!on && span !== undefined && <div className="em-msg warn" style={{ margin: 0 }}><TriangleAlert size={14} /><span>The supply is off. Press Run Simulation on the Setup &amp; Simulation tab to see live waveforms.</span></div>}
          <div className="pe-scope">{graphs.map((g, i) => <div key={g.title} className="em-card"><h3 style={{ fontSize: 14 }}>{sub(g.title)}</h3><PChart g={g} height={220} cursor={i ? null : cursor} />{g.note && <div className="em-chart-note" style={{ marginTop: 4 }}>{sub(g.note)}</div>}</div>)}</div>
        </div>
      )}

      {tab === 'obs' && (
        <div className="em-page">
          <div className="em-card">
            <h3><Table2 size={16} /> Observation table</h3>
            <p className="sub">Readings are copied from the meters when you press <b>Record reading</b>. Change the {def.sweep.label.toLowerCase()} between readings. Orange columns are worked out from theory: {sub(th.formula)}.</p>
            {rows.length ? (
              <div className="em-scroll"><table className="em-tbl">
                <thead><tr><th>S.No</th>{def.cols.map(c => <th key={c.k} style={{ textTransform: 'none' }}>{colHead(c)}</th>)}<th /></tr></thead>
                <tbody>{rows.map((r, i) => (
                  <tr key={r.n}><td>{i + 1}</td>
                    {def.cols.map(c => <td key={c.k} className={c.derived ? 'd' : ''} style={c.k === 'err' && Number.isFinite(r.out.err) && r.out.err !== null ? { color: r.out.err <= tol ? '#4ade80' : '#fbbf24', fontWeight: 700 } : undefined}>{cell(c, r)}</td>)}
                    <td><button className="x" onClick={() => setRows(x => x.filter(y => y.n !== r.n))} title="Delete this reading" aria-label={`Delete reading ${i + 1}`}><Trash2 size={13} /></button></td></tr>
                ))}</tbody>
              </table></div>
            ) : <div className="em-empty">No readings yet. Run the simulation, set the {def.sweep.label.toLowerCase()} and press Record reading.</div>}
          </div>
          <div className="em-calc">
            <div className="em-card"><h3 style={{ fontSize: 14 }}>{sub(graphs[1].title)}</h3><PChart g={graphs[1]} height={230} /></div>
            <div className="em-card"><h3><CheckCircle2 size={16} /> Objectives <small style={{ color: '#94a3b8' }}>{done}/{ck.list.length}</small></h3>
              <div className="em-chk">{ck.list.map(c => <div key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? <CheckCircle2 size={15} color="#4ade80" /> : <Circle size={15} color="#475569" />}{sub(c.label)}</div>)}</div>
              {ck.verdict && <div className={`ec-verdict${ck.verdict.ok ? '' : ' bad'}`} style={{ marginTop: 10 }}>{ck.verdict.ok ? <CheckCircle2 size={20} /> : <ShieldAlert size={18} />}<span>{sub(ck.verdict.text)}</span></div>}
            </div>
          </div>
          {rows.length > 0 && <div><button className="em-btn2" style={{ display: 'inline-flex' }} onClick={async () => { if (await mxConfirm({ title: 'Clear all readings?', message: 'All recorded readings for this experiment will be deleted.', confirmText: 'Clear', tone: 'danger' })) setRows([]) }}><Trash2 size={14} /> Clear all readings</button></div>}
        </div>
      )}

      {tab === 'calc' && (
        <div className="em-page">
          <div className="em-card"><h3><Calculator size={16} /> Formulas</h3><div className="em-formulas">{exp.formulas.map(x => <span key={x}>{sub(x)}</span>)}</div></div>
          <div className="em-card">
            <h3>Work these out</h3><p className="sub">Use {last ? 'the settings of your last recorded reading' : 'the present settings'}, then compare with the measured values.</p>
            <div className="em-calc">{qs.map(a => {
              const ok = answerOk(a, answers[a.k]), rev = revealed.includes(a.k)
              return (
                <div key={a.k} className={`em-ans${ok === true ? ' ok' : ok === false ? ' bad' : ''}`}>
                  <div className="em-ans-h">{sub(a.label)}</div>
                  <div className="em-ans-in"><input value={answers[a.k] || ''} onChange={e => setAnswers(x => ({ ...x, [a.k]: e.target.value }))} placeholder="Your answer" inputMode="decimal" aria-label={a.label} /><em>{a.unit}</em></div>
                  {ok === true && <div className={`em-ans-st ${rev ? 'rev' : 'ok'}`}><CheckCircle2 size={13} /> {rev ? 'Correct (after viewing the solution)' : 'Correct'}</div>}
                  {ok === false && <div className="em-ans-st bad"><TriangleAlert size={13} /> Not quite — check the formula and units (±{(a.tol * 100).toFixed(0)} % allowed)</div>}
                  {rev ? <div className="em-steps">{a.steps.map(x => <div key={x}>{sub(x)}</div>)}</div>
                    : <button className="em-link" onClick={async () => { if (await mxConfirm({ title: 'Show the solution?', message: 'You can still type the answer, but the checklist only counts answers you work out before viewing the solution.', confirmText: 'Show solution', tone: 'info' })) setRevealed(r => [...r, a.k]) }}><Eye size={12} /> Show solution</button>}
                </div>
              )
            })}</div>
          </div>
        </div>
      )}

      {tab === 'viva' && (
        <div className="em-page"><div className="em-card">
          <h3><MessageCircleQuestion size={16} /> Viva questions</h3><p className="sub">Try to answer each question aloud before opening it.</p>
          <div className="em-viva">{exp.viva.map(([q, a], i) => (
            <div key={q} className={`em-q${openQ === i ? ' open' : ''}`}>
              <button onClick={() => setOpenQ(openQ === i ? null : i)} aria-expanded={openQ === i}><b>{i + 1}</b><span>{q}</span><ChevronDown size={16} /></button>
              {openQ === i && <p>{a}</p>}
            </div>
          ))}</div>
        </div></div>
      )}

      {tab === 'theory' && (
        <div className="em-page">
          <div className="em-card"><h3><BookOpen size={16} /> Aim</h3><p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#cbd5e1' }}>{exp.aim}</p></div>
          <div className="em-card"><h3><Zap size={16} /> Theory</h3><ul style={list}>{exp.theory.map(x => <li key={x}>{sub(x)}</li>)}</ul></div>
          <div className="em-card"><h3>Formulas</h3><div className="em-formulas">{exp.formulas.map(x => <span key={x}>{sub(x)}</span>)}</div></div>
          <div className="em-card"><h3><Cpu size={16} /> Apparatus</h3><div className="em-scroll"><table className="em-tbl"><thead><tr><th>S.No</th><th>Apparatus</th><th>Range</th><th>Type</th><th>Qty</th></tr></thead><tbody>{exp.apparatus.map((a, i) => <tr key={a[0]}><td>{i + 1}</td>{a.map((x, j) => <td key={j}>{x}</td>)}</tr>)}</tbody></table></div></div>
          <div className="em-card"><h3><ShieldAlert size={16} /> Precautions</h3><ul style={list}>{exp.precautions.map(x => <li key={x}>{x}</li>)}</ul></div>
          <div className="em-card"><p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>Simulation model: {sub(def.model)}</p></div>
        </div>
      )}

      {tab === 'report' && <Report def={def} v={v} o={o} rows={rows} answers={answers} revealed={revealed} qs={qs} ck={ck} labName={labName} studentName={studentName} />}
    </div>
  )
})
BenchLab.displayName = 'BenchLab'
export default BenchLab

function Report({ def, v, o, rows, answers, revealed, qs, ck, labName, studentName }: { def: BenchDef; v: Record<string, number>; o: Record<string, number>; rows: PReading[]; answers: Record<string, string>; revealed: string[]; qs: ReturnType<BenchDef['answers']>; ck: ReturnType<typeof benchChecks>; labName: string; studentName?: string }) {
  const ref = useRef<HTMLDivElement>(null), exp = def.exp
  const print = () => {
    const w = window.open('', '_blank', 'width=960,height=1000'); if (!w || !ref.current) return
    w.document.write(`<html><head><title>${exp.title}</title><style>body{font-family:Segoe UI,system-ui,sans-serif;color:#0f172a;padding:28px;line-height:1.5;font-size:13px}h1{font-size:21px;margin:0 0 4px}h3{font-size:14px;margin:18px 0 6px;color:#c2410c}table{border-collapse:collapse;width:100%;font-size:11.5px;margin:4px 0}td,th{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#f1f5f9}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}svg{max-width:100%;height:auto}.meta{color:#475569}.ec-sch{background:#0f1b31;border-radius:8px}.em-legend{display:flex;gap:10px;font-size:10px;flex-wrap:wrap}.em-legend i{display:inline-block;width:12px;height:3px;margin-right:4px;vertical-align:middle}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${ref.current.innerHTML}</body></html>`)
    w.document.close(); w.focus(); setTimeout(() => w.print(), 350)
  }
  return (
    <div className="mx-rep-wrap">
      <div className="mx-rep-acts"><button className="mx-btn" onClick={print}><Printer size={14} /> Print / save as PDF</button></div>
      <div className="mx-rep em-rep" ref={ref}>
        <h1>{exp.title}</h1>
        <p className="meta">{labName} · {studentName || 'Student'} · {today()}</p>
        <h3>Aim</h3><p>{exp.aim}</p>
        <h3>Apparatus required</h3>
        <table><thead><tr><th>S.No</th><th>Apparatus</th><th>Range</th><th>Type</th><th>Qty</th></tr></thead><tbody>{exp.apparatus.map((a, i) => <tr key={a[0]}><td>{i + 1}</td>{a.map((x, j) => <td key={j}>{x}</td>)}</tr>)}</tbody></table>
        <h3>Setup diagram</h3><div style={{ background: '#0f1b31', borderRadius: 8, padding: 6 }}>{def.diagram(v, o, false)}</div>
        <h3>Theory</h3><ul>{exp.theory.map(x => <li key={x}>{sub(x)}</li>)}</ul>
        <h3>Formulas</h3><ul>{exp.formulas.map(x => <li key={x}>{sub(x)}</li>)}</ul>
        <h3>Procedure</h3><ol>{exp.procedure.map(x => <li key={x}>{sub(x)}</li>)}</ol>
        <h3>Observation table</h3>
        {rows.length ? <table><thead><tr><th>S.No</th>{def.cols.map(c => <th key={c.k}>{colHead(c)}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={r.n}><td>{i + 1}</td>{def.cols.map(c => <td key={c.k}>{cell(c, r)}</td>)}</tr>)}</tbody></table> : <p>No readings recorded.</p>}
        <h3>Model calculations</h3>
        {qs.map(a => <div key={a.k} style={{ fontFamily: 'Consolas,monospace', fontSize: 11.5, background: '#f8fafc', padding: '6px 8px', borderRadius: 6, marginBottom: 6 }}><b>{sub(a.label)}</b>{a.steps.map(x => <div key={x}>{sub(x)}</div>)}{answers[a.k] && <div>Student&apos;s answer: {answers[a.k]} {a.unit} {answerOk(a, answers[a.k]) ? (revealed.includes(a.k) ? '(after solution)' : '✓') : '✗'}</div>}</div>)}
        <h3>Graphs</h3><div className="grid2">{def.graphs(v, rows, true).slice(0, 4).map(g => <div key={g.title}><b style={{ fontSize: 12 }}>{sub(g.title)}</b><PChart g={g} light height={200} /></div>)}</div>
        <h3>Result</h3>
        <div>{ck.list.map(c => <div key={c.label}>{c.ok ? '☑' : '☐'} {sub(c.label)}</div>)}</div>
        <p><b>{ck.verdict ? sub(ck.verdict.text) : 'Record the readings to complete the result.'}</b></p>
        <h3>Precautions</h3><ol>{exp.precautions.map(x => <li key={x}>{x}</li>)}</ol>
      </div>
    </div>
  )
}
