/* Electrical Circuits Lab — DC circuits, network theorems, RLC, AC power, resonance and transients.
   The student sets the circuit, runs it, records meter readings, verifies the law or theorem from their
   own readings and works out the calculations. All values come from circuits/engine.ts. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { BookOpen, Calculator, CheckCircle2, ChevronDown, Circle, ClipboardList, Cpu, Download, Eye, FlaskConical, Gauge, LineChart as LineIcon, ListOrdered, MessageCircleQuestion, Play, Printer, RotateCcw, ShieldAlert, Square, Table2, Trash2, TriangleAlert, Wand2, Zap } from 'lucide-react'
import { EEE_EXPERIMENTS, type EeeExperiment } from './experiments'
import { CDEFS, LOAD_SHORT, TOPIC_NAME, TOPIC_SUB, answerOk, calcs, cchecks, cgraphs, columns, ctlsFor, measuredEquiv, solve, takeReading, trWindow, type CCfg, type CircDoc, type CReading, type CTopic, type Ctl } from './circuits/engine'
import CircuitSchematic, { TopicIcon } from './circuits/Schematic'
import { CChart } from './circuits/Charts'
import { mxConfirm } from '../../mini-projects-mech/components/MxDialog'
import type { MachinesHandle } from './MachinesLab'

interface Props { exp: EeeExperiment; initial?: CircDoc | null; studentName?: string; onDirty?: () => void; onGuide?: () => void; onSave?: () => void; onSwitchExp?: (id: string) => void }
type Tab = 'sim' | 'obs' | 'graph' | 'calc' | 'viva' | 'theory' | 'report'
const TOPICS: CTopic[] = ['dc', 'thm', 'rlc', 'ac', 'res', 'tr']
const f = (n: number | null | undefined, d = 2) => (n !== null && n !== undefined && Number.isFinite(n) ? n.toFixed(d) : '—')
const today = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
const fmtOpt = (c: Ctl, x: number) => (c.labels ? c.labels[c.opts!.indexOf(x)] : c.unit === 'kΩ' ? (x < 1 ? `${+(x * 1000).toFixed(0)} Ω` : `${x} kΩ`) : `${x} ${c.unit}`)

function Slider({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void }) {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const commit = () => { const v = parseFloat(t); if (Number.isFinite(v)) onChange(+Math.min(max, Math.max(min, Math.round(v / step) * step)).toFixed(6)); else setT(String(value)) }
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0
  return (
    <div className="em-slider">
      <span className="em-slider-l">{label}</span>
      <div className="em-slider-row">
        <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+parseFloat(e.target.value).toFixed(6))} aria-label={label} style={{ '--p': `${Math.min(100, pct)}%` } as React.CSSProperties} />
        <span className="em-val"><input value={t} onChange={e => setT(e.target.value)} onBlur={commit} onKeyDown={e => e.key === 'Enter' && commit()} inputMode="decimal" aria-label={`${label} value`} /><em>{unit}</em></span>
      </div>
    </div>
  )
}

const CircuitsLab = forwardRef<MachinesHandle, Props>(({ exp, initial, studentName, onDirty, onGuide, onSave, onSwitchExp }, ref) => {
  const def = CDEFS[exp.id]
  const [cfg, setCfg] = useState<CCfg>(() => (initial?.cfg ? { mode: initial.cfg.mode, v: { ...def.init.v, ...initial.cfg.v } } : { mode: def.init.mode, v: { ...def.init.v } }))
  const [rows, setRows] = useState<CReading[]>(() => initial?.rows || [])
  const [answers, setAnswers] = useState<Record<string, string>>(() => initial?.answers || {})
  const [revealed, setRevealed] = useState<string[]>(() => initial?.revealed || [])
  const [tab, setTab] = useState<Tab>('sim')
  const [on, setOn] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)
  const [openQ, setOpenQ] = useState<number | null>(0)

  const sol = useMemo(() => solve(exp.id, cfg, rows), [exp.id, cfg, rows])
  const gr = useMemo(() => cgraphs(exp.id, cfg, rows, on), [exp.id, cfg, rows, on])
  const cs = useMemo(() => calcs(exp.id, cfg, rows), [exp.id, cfg, rows])
  const ck = useMemo(() => cchecks(exp.id, cfg, rows, answers, revealed), [exp.id, cfg, rows, answers, revealed])
  const done = ck.list.filter(c => c.ok).length
  const topicExps = EEE_EXPERIMENTS.filter(e => e.lab === 'circuits' && CDEFS[e.id]?.topic === def.topic)

  /* mark unsaved only when the work really differs from what was opened (safe under StrictMode double effects) */
  const startState = useRef<string | null>(null)
  useEffect(() => {
    const now = JSON.stringify([cfg, rows, answers, revealed])
    if (startState.current === null) { startState.current = now; return }
    if (now !== startState.current) onDirty?.()
  }, [cfg, rows, answers, revealed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 2600); return () => clearTimeout(t) }, [flash])
  const set = (k: string, x: number) => setCfg(c => ({ ...c, v: { ...c.v, [k]: x } }))
  const setMode = (m: string) => setCfg(c => ({ mode: m, v: { ...c.v, ...(exp.id === 'ck-trans' ? { t: 0 } : {}) } }))

  const record = () => {
    if (!on) return
    const n = rows.reduce((m, r) => Math.max(m, r.n), 0) + 1
    setRows(rs => [...rs, takeReading(n, exp.id, cfg, rs)])
    setFlash(`Reading #${n} recorded`)
  }
  const reset = async () => {
    if (!(await mxConfirm({ title: 'Reset this experiment?', message: 'The circuit goes back to its starting values and all recorded readings and answers are cleared.', confirmText: 'Reset', tone: 'warn' }))) return
    setOn(false); setCfg({ mode: def.init.mode, v: { ...def.init.v } }); setRows([]); setAnswers({}); setRevealed([])
  }
  const me = exp.id === 'ck-thevenin' || exp.id === 'ck-norton' ? measuredEquiv(rows) : null
  const useMeasured = () => {
    if (!me || me.R === null) return
    if (exp.id === 'ck-thevenin') setCfg(c => ({ ...c, v: { ...c.v, Vt: +me.Voc!.toFixed(2), Rt: +me.R!.toFixed(2) } }))
    else setCfg(c => ({ ...c, v: { ...c.v, In: +me.Isc!.toFixed(2), Rn: +me.R!.toFixed(2) } }))
    setFlash('Equivalent set from your measured values')
  }

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const lines = [`${exp.title}: ${done}/${ck.list.length} objectives, ${rows.length} reading(s).`]
      if (ck.verdict?.ok) lines.push(ck.verdict.text)
      cs.answers.forEach(a => lines.push(`${a.label}: ${f(a.value, 3)} ${a.unit}${answerOk(a, answers[a.k]) && !revealed.includes(a.k) ? ' ✓' : ''}`))
      const doc: CircDoc = { cfg, rows, answers, revealed }
      return { data: JSON.stringify(doc), results: lines.slice(0, 8).join('\n'), done, total: ck.list.length }
    },
  }), [cfg, rows, answers, revealed, ck, cs, done, exp.title])

  const ctls = ctlsFor(def, cfg.mode)
  const icon = (u: string) => <i className="ico">{u === 'V' ? 'V' : u === 'mA' || u === 'A' ? 'A' : u.includes('Ω') ? 'Ω' : u === 'W' || u === 'mW' || u === 'VA' || u === 'VAR' ? 'P' : u === '°' ? 'φ' : u === '%' ? '%' : u === 'Hz' ? 'f' : u === 'ms' ? 't' : <Gauge size={12} />}</i>
  const cols = columns(exp.id)
  const TABS: [Tab, string, JSX.Element][] = [['sim', 'Circuit Simulation', <Play size={13} key="s" />], ['obs', 'Tabular Data', <Table2 size={13} key="o" />], ['graph', 'Graph & Analysis', <LineIcon size={13} key="g" />], ['calc', 'Calculations', <Calculator size={13} key="c" />]]

  return (
    <div className="em-ws">
      {/* topic tiles */}
      <div className="ec-topics">
        {TOPICS.map(t => (
          <button key={t} className={`ec-topic${def.topic === t ? ' on' : ''}`} onClick={() => { if (t !== def.topic) { const e = EEE_EXPERIMENTS.find(x => x.lab === 'circuits' && CDEFS[x.id]?.topic === t); if (e) onSwitchExp?.(e.id) } }}>
            <TopicIcon t={t} /><b>{TOPIC_NAME[t]}</b><small>({TOPIC_SUB[t]})</small>
          </button>
        ))}
      </div>

      <div className="em-exp-h">
        <h2><FlaskConical size={22} /> Experiment : <span>{exp.title}</span></h2>
        <div className="em-exp-acts">
          <button className={`em-hb${tab === 'theory' ? ' on' : ''}`} onClick={() => setTab('theory')}><BookOpen size={15} /> Theory</button>
          {onGuide && <button className="em-hb" onClick={onGuide}><ListOrdered size={15} /> Procedure</button>}
          <button className={`em-hb${tab === 'obs' ? ' on' : ''}`} onClick={() => setTab('obs')}><ClipboardList size={15} /> Observation</button>
          <button className={`em-hb${tab === 'viva' ? ' on' : ''}`} onClick={() => setTab('viva')}><MessageCircleQuestion size={15} /> Viva</button>
          <button className={`em-hb${tab === 'report' ? ' on' : ''}`} onClick={() => setTab('report')}><Printer size={15} /> Report</button>
        </div>
      </div>
      {topicExps.length > 1 && (
        <div className="ec-exps">{topicExps.map(e => <button key={e.id} className={e.id === exp.id ? 'on' : ''} onClick={() => e.id !== exp.id && onSwitchExp?.(e.id)}>{CDEFS[e.id].name}</button>)}</div>
      )}

      <div className="em-tabs" role="tablist">
        {TABS.map(([k, l, ic]) => <button key={k} role="tab" aria-selected={tab === k} className={`em-tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{ic}{l}{k === 'obs' && rows.length > 0 && <small>{rows.length}</small>}</button>)}
      </div>

      {tab === 'sim' && (
        <div className="ec-body">
          <aside className="em-panel em-setup">
            <div className="em-ph">Experiment Setup</div>
            {ctls.filter(c => c.k !== 'load').map(c => c.opts
              ? <label key={c.k} className="em-f"><span>{c.label}</span><select value={cfg.v[c.k]} onChange={e => set(c.k, Number(e.target.value))}>{(c.opts.includes(cfg.v[c.k]) ? c.opts : [...c.opts, cfg.v[c.k]].sort((a, b) => a - b)).map(o => <option key={o} value={o}>{fmtOpt(c, o)}</option>)}</select></label>
              : c.k === 't'
                ? (() => { const T = trWindow(cfg.v, cfg.mode), st = +(T / 400).toPrecision(1); return <Slider key={c.k} label={c.label} value={Math.min(cfg.v.t, +T.toFixed(4))} min={0} max={+T.toFixed(4)} step={st} unit={c.unit} onChange={x => set('t', x)} /> })()
                : <Slider key={c.k} label={c.label} value={cfg.v[c.k]} min={c.min} max={c.max} step={c.step} unit={c.unit} onChange={x => set(c.k, x)} />)}
            {def.modes && <>
              <div className="em-sub">{def.modeLabel}</div>
              <div className="ec-radios">{def.modes.map(([k, l]) => <label key={k} className={cfg.mode === k ? 'on' : ''}><input type="radio" checked={cfg.mode === k} onChange={() => setMode(k)} /> {l}</label>)}</div>
            </>}
            {ctls.some(c => c.k === 'load') && <>
              <div className="em-sub">Load terminals A–B</div>
              <div className="ec-radios">{[0, 1, 2].map(k => <label key={k} className={cfg.v.load === k ? 'on' : ''}><input type="radio" checked={cfg.v.load === k} onChange={() => set('load', k)} /> {CDEFS[exp.id].ctls.find(c => c.k === 'load')!.labels![k]}</label>)}</div>
            </>}
            {me && cfg.mode === 'equiv' && (
              <div className={`em-msg ${me.R !== null ? 'info' : 'warn'}`}><Wand2 size={14} /><span>{me.R !== null ? <>Measured: V_oc {f(me.Voc, 3)} V, I_sc {f(me.Isc, 3)} mA, R = {f(me.R, 3)} kΩ</> : 'First record the open-circuit voltage and the short-circuit current in the original circuit.'}</span>{me.R !== null && <button onClick={useMeasured}>Use</button>}</div>
            )}
            {sol.warn.slice(0, 2).map(w => <div key={w} className="em-msg warn"><TriangleAlert size={14} /><span>{w}</span></div>)}
            <div className="em-spacer" />
            <button className={`em-btn-run${on ? ' stop' : ''}`} onClick={() => setOn(o => !o)}>{on ? <><Square size={16} /> Stop Simulation</> : <><Play size={18} fill="currentColor" /> Run Simulation</>}</button>
            <div className="em-row2 rec">
              <button className="em-btn2 rec" onClick={record} disabled={!on} title={on ? 'Add the meter readings to the table' : 'Run the simulation first'}><ClipboardList size={15} /> Record reading</button>
              <button className="em-btn2" onClick={() => setTab('obs')} title="Open the observation table"><Eye size={15} /> {rows.length}</button>
            </div>
            <div className="em-row2">
              <button className="em-btn2" onClick={reset}><RotateCcw size={15} /> Reset</button>
              <button className="em-btn2" onClick={() => onSave?.()} disabled={!onSave}><Download size={15} /> Save Result</button>
            </div>
            {flash && <div className="em-msg info" style={{ borderColor: 'rgba(74,222,128,.5)', color: '#bbf7d0', background: 'rgba(20,83,45,.45)' }}><CheckCircle2 size={14} /> {flash}</div>}
          </aside>

          <section className="em-panel ec-sch-p" style={{ margin: 0 }}>
            <div className="em-rig-h"><div className="em-ph">Circuit <small>{def.modes ? def.modes.find(m => m[0] === cfg.mode)?.[1] : TOPIC_NAME[def.topic]}</small></div><span className={`em-status ${on ? 'on' : ''}`}><i />{on ? 'Running' : 'Supply OFF'}</span></div>
            <CircuitSchematic id={exp.id} cfg={cfg} sol={sol} on={on} />
          </section>

          <aside className="em-panel em-live">
            <div className="em-ph"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Gauge size={18} color="#ff7a1a" /> Live Measurements</span></div>
            <div className="em-meas">
              {sol.m.filter(m => !m.calc).map(m => <div key={m.k}>{icon(m.unit)}<span>{m.label} ({m.sym})</span><b>{on && m.val !== null ? f(m.val, m.dp) : '—'}<em>{m.unit}</em></b></div>)}
              {sol.m.some(m => m.calc) && <div className="sep">Derived</div>}
              {sol.m.filter(m => m.calc).map(m => <div key={m.k}>{icon(m.unit)}<span>{m.label}</span><b>{(on || m.k === 'Voc' || m.k === 'Isc' || m.k === 'Req') && m.val !== null ? f(m.val, m.dp) : '—'}<em>{m.unit}</em></b></div>)}
            </div>
          </aside>

          {gr.slice(0, 2).map((g, i) => (
            <div key={g.title} className={`em-panel ec-g${i + 1}`}><div className="em-ph" style={{ fontSize: 14.5 }}>{g.title}</div><CChart g={g} height={180} />{g.note && <div className="em-chart-note">{g.note}</div>}</div>
          ))}

          <aside className="em-panel em-res">
            <div className="em-ph">Result &amp; Conclusion <small>{done}/{ck.list.length}</small></div>
            <div className="em-chk">{ck.list.map(c => <div key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? <CheckCircle2 size={16} color="#22c55e" fill="rgba(34,197,94,.18)" /> : <Circle size={16} color="#475569" />}{c.label}</div>)}</div>
            {ck.verdict && <div className={`ec-verdict${ck.verdict.ok ? '' : ' bad'}`}>{ck.verdict.ok ? <CheckCircle2 size={22} /> : <ShieldAlert size={20} />}<span>{ck.verdict.text}</span></div>}
          </aside>
        </div>
      )}

      {tab === 'obs' && (
        <div className="em-page">
          <div className="em-card">
            <h3><Table2 size={16} /> Observation table</h3>
            <p className="sub">Readings are copied from the meters when you press <b>Record reading</b> on the Circuit Simulation tab. Orange columns are derived from the meter readings.</p>
            {rows.length ? (
              <div className="em-scroll"><table className="em-tbl">
                <thead><tr><th>S.No</th>{def.modes && <th>{def.modeLabel}</th>}{cols.map(c => <th key={c.k}>{c.label}{c.unit ? ` (${c.unit})` : ''}</th>)}<th /></tr></thead>
                <tbody>{rows.map((r, i) => (
                  <tr key={r.n}>
                    <td>{i + 1}</td>
                    {def.modes && <td>{def.modes.find(m => m[0] === r.mode)?.[1]}</td>}
                    {cols.map(c => <td key={c.k} className={c.src === 'out' && ['sumV', 'sumI', 'PL', 'eta', 'Z', 'phi', 'Q', 'S', 'pf'].includes(c.k) ? 'd' : ''}>{c.k === 'load' ? LOAD_SHORT[r.in.load] : f(c.src === 'in' ? r.in[c.k] : r.out[c.k], c.dp)}</td>)}
                    <td><button className="x" onClick={() => setRows(x => x.filter(y => y.n !== r.n))} title="Delete this reading"><Trash2 size={13} /></button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            ) : <div className="em-empty">No readings yet. Run the simulation and press Record reading.</div>}
          </div>
          {rows.length > 0 && <div><button className="em-btn2" style={{ display: 'inline-flex' }} onClick={async () => { if (await mxConfirm({ title: 'Clear all readings?', message: 'All recorded readings for this experiment will be deleted.', confirmText: 'Clear', tone: 'danger' })) setRows([]) }}><Trash2 size={14} /> Clear all readings</button></div>}
        </div>
      )}

      {tab === 'graph' && (
        <div className="em-page">
          <div className="em-calc">{cgraphs(exp.id, cfg, rows, true).map(g => <div key={g.title} className="em-card"><h3 style={{ fontSize: 14 }}>{g.title}</h3><CChart g={g} height={230} />{g.note && <div className="em-chart-note">{g.note}</div>}</div>)}</div>
          <div className="em-card"><h3><CheckCircle2 size={16} /> Analysis</h3>
            <div className="em-chk">{ck.list.map(c => <div key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? <CheckCircle2 size={15} color="#4ade80" /> : <Circle size={15} color="#475569" />}{c.label}</div>)}</div>
            {ck.verdict && <div className={`ec-verdict${ck.verdict.ok ? '' : ' bad'}`} style={{ marginTop: 10 }}>{ck.verdict.ok ? <CheckCircle2 size={20} /> : <ShieldAlert size={18} />}<span>{ck.verdict.text}</span></div>}
          </div>
        </div>
      )}

      {tab === 'calc' && (
        <div className="em-page">
          <div className="em-card"><h3><Calculator size={16} /> Formulas</h3><div className="em-formulas">{exp.formulas.map(x => <span key={x}>{x}</span>)}</div></div>
          <div className="em-card">
            <h3>Theoretical values</h3><p className="sub">Based on {rows.length ? 'your last recorded reading' : 'the current circuit'}: {cs.basis}. Compare them with your measured values.</p>
            <div className="em-calc">{cs.answers.map(a => {
              const ok = answerOk(a, answers[a.k]), rev = revealed.includes(a.k)
              return (
                <div key={a.k} className={`em-ans${ok === true ? ' ok' : ok === false ? ' bad' : ''}`}>
                  <div className="em-ans-h">{a.label}</div>
                  <div className="em-ans-in"><input value={answers[a.k] || ''} onChange={e => setAnswers(x => ({ ...x, [a.k]: e.target.value }))} placeholder="Your answer" inputMode="decimal" aria-label={a.label} /><em>{a.unit}</em></div>
                  {ok === true && <div className={`em-ans-st ${rev ? 'rev' : 'ok'}`}><CheckCircle2 size={13} /> {rev ? 'Correct (after viewing the solution)' : 'Correct'}</div>}
                  {ok === false && <div className="em-ans-st bad"><TriangleAlert size={13} /> Not quite — check the formula and units (±{(a.tol * 100).toFixed(0)} % allowed)</div>}
                  {rev ? <div className="em-steps">{a.steps.map(x => <div key={x}>{x}</div>)}</div>
                    : <button className="em-link" onClick={async () => { if (await mxConfirm({ title: 'Show the solution?', message: 'You can still type the answer, but the checklist only counts answers you work out before viewing the solution.', confirmText: 'Show solution', tone: 'info' })) setRevealed(r => [...r, a.k]) }}><Eye size={12} /> Show solution</button>}
                </div>
              )
            })}</div>
          </div>
        </div>
      )}

      {tab === 'viva' && (
        <div className="em-page">
          <div className="em-card">
            <h3><MessageCircleQuestion size={16} /> Viva questions</h3>
            <p className="sub">Try to answer each question aloud before opening it.</p>
            <div className="em-viva">{exp.viva.map(([q, a], i) => (
              <div key={q} className={`em-q${openQ === i ? ' open' : ''}`}>
                <button onClick={() => setOpenQ(openQ === i ? null : i)} aria-expanded={openQ === i}><b>{i + 1}</b><span>{q}</span><ChevronDown size={16} /></button>
                {openQ === i && <p>{a}</p>}
              </div>
            ))}</div>
          </div>
        </div>
      )}

      {tab === 'theory' && (
        <div className="em-page">
          <div className="em-card"><h3><BookOpen size={16} /> Aim</h3><p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#cbd5e1' }}>{exp.aim}</p></div>
          <div className="em-card"><h3><Zap size={16} /> Theory</h3><ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.6, color: '#cbd5e1' }}>{exp.theory.map(x => <li key={x}>{x}</li>)}</ul></div>
          <div className="em-card"><h3>Formulas</h3><div className="em-formulas">{exp.formulas.map(x => <span key={x}>{x}</span>)}</div></div>
          <div className="em-card"><h3><Cpu size={16} /> Apparatus</h3><Apparatus exp={exp} /></div>
          <div className="em-card"><h3><ShieldAlert size={16} /> Precautions</h3><ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7, color: '#cbd5e1' }}>{exp.precautions.map(x => <li key={x}>{x}</li>)}</ul></div>
        </div>
      )}

      {tab === 'report' && <Report exp={exp} cfg={cfg} rows={rows} answers={answers} revealed={revealed} studentName={studentName} />}
    </div>
  )
})
CircuitsLab.displayName = 'CircuitsLab'
export default CircuitsLab

function Apparatus({ exp }: { exp: EeeExperiment }) {
  return <table className="em-tbl"><thead><tr><th>S.No</th><th>Apparatus</th><th>Range</th><th>Type</th><th>Qty</th></tr></thead><tbody>{exp.apparatus.map((a, i) => <tr key={a[0] + i}><td>{i + 1}</td><td>{a[0]}</td><td>{a[1]}</td><td>{a[2]}</td><td>{a[3]}</td></tr>)}</tbody></table>
}

function Report({ exp, cfg, rows, answers, revealed, studentName }: { exp: EeeExperiment; cfg: CCfg; rows: CReading[]; answers: Record<string, string>; revealed: string[]; studentName?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const def = CDEFS[exp.id], cols = columns(exp.id), cs = calcs(exp.id, cfg, rows), ck = cchecks(exp.id, cfg, rows, answers, revealed), gr = cgraphs(exp.id, cfg, rows, true)
  const sol = solve(exp.id, cfg, rows)
  const print = () => {
    const w = window.open('', '_blank', 'width=960,height=1000'); if (!w || !ref.current) return
    w.document.write(`<html><head><title>${exp.title}</title><style>body{font-family:Segoe UI,system-ui,sans-serif;color:#0f172a;padding:28px;line-height:1.5;font-size:13px}h1{font-size:21px;margin:0 0 4px}h3{font-size:14px;margin:18px 0 6px;color:#c2410c}table{border-collapse:collapse;width:100%;font-size:11.5px;margin:4px 0}td,th{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#f1f5f9}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}svg{max-width:100%;height:auto}.meta{color:#475569}.ec-sch{background:#0f1b31;border-radius:8px}</style></head><body>${ref.current.innerHTML}</body></html>`)
    w.document.close(); w.focus(); setTimeout(() => w.print(), 350)
  }
  return (
    <div className="mx-rep-wrap">
      <div className="mx-rep-acts"><button className="mx-btn" onClick={print}><Printer size={14} /> Print / save as PDF</button></div>
      <div className="mx-rep em-rep" ref={ref}>
        <h1>{exp.title}</h1>
        <p className="meta">Electrical Circuits Lab · {studentName || 'Student'} · {today()}</p>
        <h3>Aim</h3><p>{exp.aim}</p>
        <h3>Apparatus required</h3>
        <table><thead><tr><th>S.No</th><th>Apparatus</th><th>Range</th><th>Type</th><th>Qty</th></tr></thead><tbody>{exp.apparatus.map((a, i) => <tr key={a[0] + i}><td>{i + 1}</td><td>{a[0]}</td><td>{a[1]}</td><td>{a[2]}</td><td>{a[3]}</td></tr>)}</tbody></table>
        <h3>Circuit diagram</h3>
        <div style={{ background: '#0f1b31', borderRadius: 8, padding: 6 }}><CircuitSchematic id={exp.id} cfg={cfg} sol={sol} on={false} /></div>
        <h3>Theory</h3><ul>{exp.theory.map(x => <li key={x}>{x}</li>)}</ul>
        <h3>Formulas</h3><ul>{exp.formulas.map(x => <li key={x}>{x}</li>)}</ul>
        <h3>Procedure</h3><ol>{exp.procedure.map(x => <li key={x}>{x}</li>)}</ol>
        <h3>Observation table</h3>
        {rows.length ? <table><thead><tr><th>S.No</th>{def.modes && <th>{def.modeLabel}</th>}{cols.map(c => <th key={c.k}>{c.label}{c.unit ? ` (${c.unit})` : ''}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.n}><td>{i + 1}</td>{def.modes && <td>{def.modes.find(m => m[0] === r.mode)?.[1]}</td>}{cols.map(c => <td key={c.k}>{c.k === 'load' ? LOAD_SHORT[r.in.load] : f(c.src === 'in' ? r.in[c.k] : r.out[c.k], c.dp)}</td>)}</tr>)}</tbody></table>
          : <p>No readings recorded.</p>}
        <h3>Model calculations</h3>
        <p>{cs.basis}</p>
        {cs.answers.map(a => <div key={a.k} style={{ fontFamily: 'Consolas,monospace', fontSize: 11.5, background: '#f8fafc', padding: '6px 8px', borderRadius: 6, marginBottom: 6 }}><b>{a.label}</b>{a.steps.map(x => <div key={x}>{x}</div>)}{answers[a.k] && <div>Student's answer: {answers[a.k]} {a.unit} {answerOk(a, answers[a.k]) ? (revealed.includes(a.k) ? '(after solution)' : '✓') : '✗'}</div>}</div>)}
        <h3>Graphs</h3><div className="grid2">{gr.map(g => <div key={g.title}><b style={{ fontSize: 12 }}>{g.title}</b><CChart g={g} light height={200} /></div>)}</div>
        <h3>Result</h3>
        <div>{ck.list.map(c => <div key={c.label}>{c.ok ? '☑' : '☐'} {c.label}</div>)}</div>
        <p><b>{ck.verdict?.text || 'Record the readings to complete the result.'}</b></p>
        <h3>Precautions</h3><ol>{exp.precautions.map(x => <li key={x}>{x}</li>)}</ol>
      </div>
    </div>
  )
}
