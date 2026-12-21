/* ECE Virtual Labs → Communication Lab: a practice workbench. The student picks an experiment, builds the
   transmitter → channel → receiver setup from the Components Library on a block-diagram canvas (or loads the
   reference setup), sets the parameters and runs it. Results: time-domain waveforms, spectrum, constellation,
   measurements, an Observation table to fill in and a lab report. All maths runs in the browser (comm/engine.ts). */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import { diagnose } from './comm/diagnose'
import { LabIssues, issueLines } from './LabIssues'
import {
  Maximize2, Minimize2, AlertTriangle, Play, Loader2, Copy, Download, CheckCircle2, ChevronDown, ChevronRight, Search, RotateCcw, Eraser,
  Circle, ListChecks, Trash2, Info,
} from 'lucide-react'
import { fmtEng } from './circuit/model'
import { SpectrumChart, type CommParams, type SignalHandle, type Card } from './SignalLab'
import { WaveCard, Field } from './LabKit'
import Canvas, { DND_TYPE, type Sel } from './comm/Canvas'
import ParamInput from './comm/ParamInput'
import {
  CATS, DEFS, defOf, catColor, newBlock, nextId, num, blockTitle, simulate, recoveries, theory, iqPoints, spectrumOf, power, refFor, setupSteps,
  MOD_KINDS, BW, BH, type Graph, type Sim, type Block, type Recovery,
} from './comm/engine'
import { ANT_TYPES, antennaCompute, AntennaDiagram, PolarPlot, RectPattern } from './comm/antenna'

export type CommExperiment = { id: string; title: string; level: string; minutes: number; aim: string; apparatus: string[]; theory: string; procedure: string[]; observe: string[]; params: () => unknown }
export { antennaCompute }

/* short chip labels for the experiment bar */
const CHIP: Record<string, string> = { am: 'AM Modulation & Demodulation', fm: 'FM', pm: 'PM', ask: 'ASK', fsk: 'FSK', psk: 'PSK', qpsk: 'QPSK', multiplexing: 'Multiplexing', dsbsc: 'DSB-SC', pwm: 'PWM', antenna: 'Antenna' }

const THEORY: Record<string, string> = {
  am: 'In amplitude modulation the carrier amplitude follows the message: s(t) = Ac[1 + μ cos(2πfm t)] cos(2πfc t). The spectrum has the carrier and two sidebands at fc ± fm, so the bandwidth is 2fm. μ = (Vmax − Vmin) / (Vmax + Vmin); μ > 1 over-modulates and the envelope detector output distorts.',
  dsb: 'DSB-SC multiplies the message by the carrier, so the carrier itself is suppressed and all the power is in the two sidebands. The envelope no longer follows the message, so the receiver needs a coherent (synchronous) detector whose local oscillator has the same frequency and phase as the carrier.',
  fm: 'In frequency modulation the instantaneous frequency follows the message: fi = fc + Δf·m(t). The modulation index is β = Δf / fm and Carson’s rule gives the bandwidth ≈ 2(Δf + fm). FM trades bandwidth for noise immunity: its amplitude is constant.',
  pm: 'In phase modulation the carrier phase follows the message: s(t) = Ac cos(2πfc t + kp m(t)). PM and FM are closely related: PM by m(t) is FM by dm/dt, so the PM bandwidth grows with the message frequency.',
  ask: 'Amplitude shift keying (on-off keying) switches the carrier on for 1 and off for 0. It is simple and can be detected with an envelope detector, but it is sensitive to noise.',
  fsk: 'Frequency shift keying sends a mark frequency f₁ for 1 and a space frequency f₀ for 0. Its amplitude is constant, so it resists amplitude noise; it needs more bandwidth than ASK or PSK.',
  psk: 'Binary phase shift keying flips the carrier phase by 180° between 1 and 0. It needs coherent detection and has the best noise performance of the three binary keying schemes (constellation points at ±1).',
  qpsk: 'Quadrature PSK sends two bits per symbol on two carriers 90° apart (I and Q), so it needs half the bandwidth of BPSK for the same bit rate with the same bit-error rate. The constellation has four points at 45°, 135°, 225° and 315°.',
  pwm: 'In pulse width modulation the width of each pulse is proportional to the message sample. A comparator compares the message with a sawtooth; a low-pass filter recovers the message from the pulse train.',
  fdm: 'Frequency division multiplexing places each message on its own sub-carrier so that the channels share the medium side by side in frequency. Guard bands between channels let the receiver select one with a band-pass filter and recover it with a coherent detector.',
}
const FORMULA: Record<string, string> = {
  am: 's(t) = Ac [1 + μ m(t)] cos(2πfc t)', dsb: 's(t) = m(t) · Ac cos(2πfc t)', fm: 's(t) = Ac cos(2πfc t + 2πΔf ∫m(τ)dτ)', pm: 's(t) = Ac cos(2πfc t + kp m(t))',
  ask: 's(t) = b(t) · Ac cos(2πfc t)', fsk: 's(t) = Ac cos(2π f₁ t) for 1, Ac cos(2π f₀ t) for 0', psk: 's(t) = ±Ac cos(2πfc t)', qpsk: 's(t) = (Ac/√2)[I cos(2πfc t) − Q sin(2πfc t)],  I, Q = ±1',
  pwm: 'pulse width ∝ m(t)', fdm: 's(t) = Σ mk(t) · Ac cos(2π fck t)',
}
const C_MSG = '#22d3ee', C_MOD = '#facc15', C_RX = '#4ade80', C_CH = '#f472b6', C_B = '#e879f9'

/* key parameters shown when no block is selected */
const KEY_PARAMS: Record<string, string[]> = { msg: ['fm', 'Am'], carrier: ['fc', 'Ac'], data: ['bits', 'rate'], awgn: ['snr'] }

const gKey = (g: Graph) => JSON.stringify([g.blocks.map(b => [b.id, b.kind, b.p]), g.wires.map(w => [w.from, w.to, w.port])])

/* ─────────────────────────── small views ─────────────────────────── */

const ConstPlot = ({ pts, ideal }: { pts: [number, number][]; ideal: [number, number][] }) => {
  const S = 260, c = S / 2
  const lim = Math.max(1.3, ...pts.map(p => Math.max(Math.abs(p[0]), Math.abs(p[1])))) * 1.05
  const X = (v: number) => c + (v / lim) * (c - 12), Y = (v: number) => c - (v / lim) * (c - 12)
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="cw-const" role="img" aria-label="Constellation diagram">
      <rect x={0} y={0} width={S} height={S} rx={10} className="cw-const-bg" />
      {[-1, -0.5, 0.5, 1].map(v => <g key={v}><line x1={X(v)} x2={X(v)} y1={8} y2={S - 8} className="cm-grid" /><line y1={Y(v)} y2={Y(v)} x1={8} x2={S - 8} className="cm-grid" /></g>)}
      <line x1={8} x2={S - 8} y1={c} y2={c} className="cw-const-ax" /><line y1={8} y2={S - 8} x1={c} x2={c} className="cw-const-ax" />
      <text x={S - 12} y={c - 6} textAnchor="end" className="cm-pol-t">I</text><text x={c + 6} y={18} className="cm-pol-t">Q</text>
      {ideal.map((p, i) => <circle key={`i${i}`} cx={X(p[0])} cy={Y(p[1])} r={9} className="cw-const-ideal" />)}
      {pts.map((p, i) => <circle key={i} cx={X(p[0])} cy={Y(p[1])} r={3.6} className="cw-const-pt" />)}
    </svg>
  )
}

/* ─────────────────────────── the lab ─────────────────────────── */

type Props = {
  initial: CommParams; onChange?: (p: CommParams) => void; title: string; icon?: ReactNode; actions?: ReactNode; readOnly?: boolean
  experiments: CommExperiment[]; experimentId?: string; onPick?: (id: string) => void
}
type Tab = 'simulation' | 'theory' | 'procedure' | 'observation' | 'report'
type RTab = 'time' | 'freq' | 'const' | 'meas'

const CommLab = forwardRef<SignalHandle, Props>(({ initial, onChange, title, icon, actions, readOnly, experiments, experimentId, onPick }, ref) => {
  const exp = experiments.find(e => e.id === experimentId)
  const isAnt = experimentId === 'antenna' || initial.scheme === 'antenna'
  const refInfo = useMemo(() => refFor(experimentId, initial.scheme), [experimentId, initial.scheme])
  const [g, setG] = useState<Graph>(() => (initial.graph?.blocks ? initial.graph : refInfo.graph))
  const [hist, setHist] = useState<{ undo: Graph[]; redo: Graph[] }>({ undo: [], redo: [] })
  const [sel, setSel] = useState<Sel>({ blocks: [], wire: null })
  const [res, setRes] = useState<{ g: Graph; sim: Sim } | null>(null)
  const [obs, setObs] = useState<Record<string, string>>(initial.obs || {})
  const [tab, setTab] = useState<Tab>('simulation')
  const [rtab, setRtab] = useState<RTab>('time')
  const [full, setFull] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fitKey, setFitKey] = useState(0)
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const [menu, setMenu] = useState(false)
  const [stepsOpen, setStepsOpen] = useState(true)
  const [copied, setCopied] = useState(false)
  // the antenna study keeps a parameter form (no block diagram)
  const [ap, setAp] = useState<CommParams>(initial)
  const [aq, setAq] = useState<CommParams>(initial)
  const [db, setDb] = useState(true)
  const menuRef = useRef<HTMLDivElement>(null)

  const gRef = useRef(g)
  gRef.current = g
  const checkpoint = () => setHist(h => ({ undo: [...h.undo.slice(-59), gRef.current], redo: [] }))
  const undo = () => { if (!hist.undo.length || readOnly) return; const prev = hist.undo[hist.undo.length - 1]; setHist({ undo: hist.undo.slice(0, -1), redo: [...hist.redo, g] }); setG(prev) }
  const redo = () => { if (!hist.redo.length || readOnly) return; const nx = hist.redo[hist.redo.length - 1]; setHist({ undo: [...hist.undo, g], redo: hist.redo.slice(0, -1) }); setG(nx) }
  const edit = (next: Graph) => { if (!readOnly) setG(next) }

  const params = (graph = g, o = obs): CommParams => {
    if (isAnt) return { ...ap, scheme: 'antenna' }
    const sc = res ? theory(graph, res.sim).scheme : ''
    return { ...initial, scheme: sc || refInfo.key, graph, obs: o }
  }
  const run = (graph = gRef.current, notify = true) => {
    if (isAnt) { if (readOnly) return; setBusy(true); window.setTimeout(() => { setAp(aq); onChange?.({ ...aq, scheme: 'antenna' }); setBusy(false) }, 100); return }
    setBusy(true)
    window.setTimeout(() => {
      const s = simulate(graph)
      setRes({ g: graph, sim: s })
      setBusy(false)
      if (!readOnly && notify) onChange?.({ ...initial, scheme: theory(graph, s).scheme || refInfo.key, graph, obs })
    }, 60)
  }
  // the first run only shows the results: it doesn't make the design unsaved
  useEffect(() => { if (!isAnt) run(g, false) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!menu) return
    const off = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    window.addEventListener('mousedown', off)
    return () => window.removeEventListener('mousedown', off)
  }, [menu])

  const sim = res?.sim
  const stale = !isAnt && (!res || gKey(res.g) !== gKey(g))
  const antStale = isAnt && JSON.stringify(ap) !== JSON.stringify(aq)
  const diag = useMemo(() => (res ? diagnose(res.g, res.sim) : { issues: [], notes: [] }), [res])
  const errBlocks = useMemo(() => { const m: Record<string, string> = {}; (sim?.errors || []).forEach(e => { if (e.block && !m[e.block]) m[e.block] = e.msg }); return m }, [sim])
  const recs = useMemo(() => (res ? recoveries(res.g, res.sim) : []), [res])
  const th = useMemo(() => (res ? theory(res.g, res.sim) : { scheme: '', info: [] as [string, string][], rows: [] }), [res])
  const steps = useMemo(() => setupSteps(refInfo.graph, g), [refInfo, g])
  const ant = useMemo(() => (isAnt ? antennaCompute(ap) : null), [isAnt, ap])
  const scheme = th.scheme || (refInfo.key === 'dsbsc' ? 'dsb' : refInfo.key === 'multiplexing' ? 'fdm' : refInfo.key)
  const theoryText = exp?.theory || THEORY[scheme] || ''
  const formula = FORMULA[scheme]
  const expTitle = exp?.title || 'Communication setup'

  /* ── editing ── */
  const setParam = (id: string, k: string, v: number | string) => { if (readOnly) return; checkpoint(); setG(x => ({ ...x, blocks: x.blocks.map(b => (b.id === id ? { ...b, p: { ...b.p, [k]: v } } : b)) })) }
  const addBlock = (kind: string) => {
    if (readOnly) return
    // first free grid slot, left to right, top to bottom
    let x = 30, y = 20
    outer: for (let row = 0; row < 8; row++) for (let col = 0; col < 7; col++) {
      x = 30 + col * 190; y = 20 + row * 135
      if (!g.blocks.some(b => Math.abs(b.x - x) < BW + 20 && Math.abs(b.y - y) < BH + 30)) break outer
    }
    checkpoint()
    const b = newBlock(kind, x, y, nextId(g, kind))
    setG({ ...g, blocks: [...g.blocks, b] })
    setSel({ blocks: [b.id], wire: null })
    if (!g.blocks.length) setFitKey(k => k + 1)
  }
  const loadReference = () => { if (readOnly) return; checkpoint(); const r = refFor(experimentId, initial.scheme).graph; setG(r); setSel({ blocks: [], wire: null }); setFitKey(k => k + 1); run(r) }
  const clearAll = () => { if (readOnly) return; checkpoint(); setG({ blocks: [], wires: [] }); setSel({ blocks: [], wire: null }); setFitKey(k => k + 1) }
  const deleteSelected = () => { if (readOnly || !sel.blocks.length) return; checkpoint(); setG({ blocks: g.blocks.filter(b => !sel.blocks.includes(b.id)), wires: g.wires.filter(w => !sel.blocks.includes(w.from) && !sel.blocks.includes(w.to)) }); setSel({ blocks: [], wire: null }) }
  const setObservation = (k: string, v: string) => { const o = { ...obs, [k]: v }; setObs(o); if (!readOnly) onChange?.(params(g, o)) }

  /* ── results ── */
  const sigTitle = (gr: Graph, id: string) => { const b = gr.blocks.find(x => x.id === id); return b ? `${blockTitle(gr, b)} · ${defOf(b.kind).sym}` : id }
  const cards = useMemo((): Card[] => {
    if (!res) return []
    const { g: gr, sim: s } = res
    const out: Card[] = [], shown = new Set<string>()
    const add = (id: string, title: string, color: string) => { if (!s.sig[id] || shown.has(id)) return; shown.add(id); out.push({ title, traces: [{ values: s.sig[id].v, color }] }) }
    gr.blocks.filter(b => b.kind === 'msg' || b.kind === 'data').slice(0, 3).forEach(b => add(b.id, `${blockTitle(gr, b)} ${defOf(b.kind).sym}`, b.kind === 'data' ? C_B : C_MSG))
    const adder = gr.blocks.find(b => b.kind === 'add' && s.sig[b.id])
    const mod = gr.blocks.find(b => MOD_KINDS.includes(b.kind) && s.sig[b.id])
    if (adder && th.scheme === 'fdm') add(adder.id, 'FDM Signal s(t)', C_MOD)
    else if (mod) add(mod.id, `${defOf(mod.kind).name.replace(' Modulator', '')} Signal s(t)`, C_MOD)
    gr.blocks.filter(b => b.kind === 'awgn').slice(0, 1).forEach(b => add(b.id, `Received r(t) · SNR ${num(b, 'snr')} dB`, C_CH))
    for (const r of recs) {
      const rs = s.sig[r.block]
      if (!rs || shown.has(r.block)) continue
      shown.add(r.block)
      if (r.kind === 'digital') {
        const src = r.source ? s.sig[r.source] : undefined
        out.push({ title: `Recovered b̂(t) · ${r.errors} error${r.errors === 1 ? '' : 's'}`, traces: [...(src ? [{ values: src.v.map(v => v * 0.92 + 0.04), color: '#64748b', label: 'sent', dim: true }] : []), { values: rs.v, color: C_RX, label: 'recovered' }] })
      } else {
        const ref0 = r.source ? s.sig[r.source].v : null
        const st = (x: number[]) => { const a = x.slice(Math.floor(x.length * 0.15)); const mu = a.reduce((q2, v) => q2 + v, 0) / (a.length || 1); return [mu, Math.sqrt(a.reduce((q2, v) => q2 + (v - mu) ** 2, 0) / (a.length || 1))] }
        let refScaled: number[] | null = null
        if (ref0) { const [mr, sr] = st(ref0), [md, sd] = st(rs.v); refScaled = sr > 1e-12 ? ref0.map(v => md + (((r.inverted ? -1 : 1) * (v - mr)) / sr) * sd) : null }
        out.push({ title: `Recovered m̂(t) · ${((r.score || 0) * 100).toFixed(1)} %`, traces: [...(refScaled ? [{ values: refScaled, color: '#64748b', label: 'original', dim: true }] : []), { values: rs.v, color: C_RX, label: 'recovered' }] })
      }
    }
    gr.blocks.filter(b => b.kind === 'scope').forEach(b => {
      const ws = gr.wires.filter(w => w.to === b.id)
      const ids = ['a', 'b'].map(p => ws.find(w => w.port === p)?.from).filter((x): x is string => !!x && !!s.sig[x])
      if (!ids.length || (ids.length === 1 && shown.has(ids[0]))) return
      out.push({ title: blockTitle(gr, b), traces: ids.map((id, i) => ({ values: s.sig[id].v, color: i ? C_MSG : C_MOD, label: `CH${i + 1}` })) })
    })
    return out
  }, [res, recs, th.scheme])

  const spectra = useMemo(() => {
    if (!res) return []
    const { g: gr, sim: s } = res
    const ids = gr.blocks.filter(b => b.kind === 'spec').map(b => ({ b, from: gr.wires.find(w => w.to === b.id)?.from })).filter(x => x.from && s.sig[x.from])
    const list = ids.length
      ? ids.map(x => ({ title: `${blockTitle(gr, x.b)} — input: ${sigTitle(gr, x.from!)}`, id: x.from! }))
      : (() => { const m = gr.blocks.find(b => MOD_KINDS.includes(b.kind) && s.sig[b.id]); return m ? [{ title: `Spectrum of ${sigTitle(gr, m.id)}`, id: m.id }] : [] })()
    return list.map(x => {
      const sg = s.sig[x.id], sp = spectrumOf(sg, s.fs)
      const fmax = sg.meta.fp ? Math.min(sp.fmax, sg.meta.fp * 3.2) : sp.fmax
      const marks = sg.meta.fc != null ? [{ f: sg.meta.fc, label: 'fc' }] : sg.meta.fp ? [{ f: sg.meta.fp, label: 'fp' }] : []
      return { title: x.title, series: [{ label: 'Amplitude', color: '#22d3ee', f: sp.f, a: sp.a }], fmin: sp.fmin, fmax, marks }
    })
  }, [res]) // eslint-disable-line react-hooks/exhaustive-deps

  const constel = useMemo(() => {
    if (!res) return null
    const { g: gr, sim: s } = res
    const inst = gr.blocks.find(b => b.kind === 'const')
    const from = inst ? gr.wires.find(w => w.to === inst.id)?.from : undefined
    const cand = from && s.sig[from] ? from : gr.blocks.find(b => ['ask', 'psk', 'qpsk'].includes(b.kind) && s.sig[b.id])?.id
    if (!cand) return null
    const sg = s.sig[cand]
    if (!sg.meta.bits || !['ask', 'psk', 'qpsk'].includes(sg.meta.scheme || '')) return { id: cand, pts: [] as [number, number][], ideal: [] as [number, number][], note: sg.meta.scheme === 'fsk' ? 'FSK is detected non-coherently, so it has no fixed constellation: use ASK, PSK or QPSK.' : 'Connect a digitally modulated signal (ASK, PSK or QPSK) to the Constellation Diagram.' }
    const sc = sg.meta.scheme!
    const ideal: [number, number][] = sc === 'ask' ? [[0, 0], [1, 0]] : sc === 'psk' ? [[1, 0], [-1, 0]] : [[0.707, 0.707], [-0.707, 0.707], [-0.707, -0.707], [0.707, -0.707]]
    return { id: cand, pts: iqPoints(sg, s.fs), ideal, note: '' }
  }, [res])

  const meters = useMemo(() => {
    if (!res) return []
    const { g: gr, sim: s } = res
    const out: { title: string; P: number; rms: number; pk: number }[] = []
    gr.blocks.filter(b => b.kind === 'pwr').forEach(b => {
      const from = gr.wires.find(w => w.to === b.id)?.from
      if (!from || !s.sig[from]) return
      const v = s.sig[from].v, P = power(v)
      let pk = 0
      for (const x of v) if (Math.abs(x) > pk) pk = Math.abs(x)
      out.push({ title: `${blockTitle(gr, b)} — ${sigTitle(gr, from)}`, P, rms: Math.sqrt(P), pk })
    })
    return out
  }, [res]) // eslint-disable-line react-hooks/exhaustive-deps

  const recLine = (r: Recovery) => r.kind === 'digital'
    ? `${r.title}: ${r.got} (sent ${r.sent}) · ${r.errors} error${r.errors === 1 ? '' : 's'} · BER ${((r.errors || 0) / Math.max(1, (r.sent || '').length)).toFixed(3)}`
    : `${r.title}: recovers ${r.sourceTitle} with ${((r.score || 0) * 100).toFixed(1)} % match${r.inverted ? ' (inverted)' : ''}`
  const verdict = recs.length ? (recs.every(r => (r.kind === 'digital' ? r.errors === 0 : (r.score || 0) > 0.95)) ? 'ok' : 'poor') : 'none'

  const exportCsv = () => {
    if (!res || !cards.length) return
    const n = res.sim.t.length, step = Math.max(1, Math.floor(n / 4000))
    const cols = cards.flatMap(c => c.traces.filter(t => !t.dim).map(t => ({ name: `${c.title}${t.label ? ` ${t.label}` : ''}`.replace(/[,·]/g, ' ').replace(/\s+/g, ' '), v: t.values })))
    const lines = [['time_s', ...cols.map(c => c.name)].join(',')]
    for (let i = 0; i < n; i += step) lines.push([res.sim.t[i].toExponential(5), ...cols.map(c => (c.v[i] ?? 0).toFixed(5))].join(','))
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a'); a.href = url; a.download = `${(exp?.title || 'communication-lab').replace(/[^\w]+/g, '-').toLowerCase()}-signals.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  /* ── report ── */
  const obsRows = th.rows
  const pctErr = (want: number, got: string) => { const v = parseFloat(got); return got.trim() && isFinite(v) && want ? Math.abs((v - want) / want) * 100 : null }
  const paramText = (b: Block) => defOf(b.kind).params.map(d => `${d.label.replace(/ \(.*\)$/, '')} = ${d.text ? b.p[d.k] : d.opts ? d.opts.find(o => o[0] === num(b, d.k))?.[1] : d.unit ? fmtEng(num(b, d.k), d.unit) : num(b, d.k)}`).join(', ')
  const report = (() => {
    const L: string[] = [
      `EXPERIMENT: ${expTitle}`, `Date: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      '', 'AIM', exp?.aim || 'To study a communication system.',
      ...(exp ? ['', 'APPARATUS', exp.apparatus.join(', ') + ' (ECE Virtual Lab simulator)'] : []),
      '', 'THEORY', theoryText, ...(formula ? [`Formula: ${formula}`] : []),
    ]
    if (isAnt) {
      if (ant) L.push('', 'OBSERVATIONS', ...ant.summary.map(([k, v]) => `  ${k}: ${v}`), ...ant.warn.map(w => `  Note: ${w}`), '', 'RESULT', 'The radiation pattern was plotted and its directivity, beam width and nulls were measured.')
      return L.join('\n')
    }
    const gr = res?.g || g
    L.push('', 'SETUP (block diagram)', ...gr.blocks.map(b => `  ${blockTitle(gr, b)}${defOf(b.kind).params.length ? ': ' + paramText(b) : ''}`), '  Connections:',
      ...gr.wires.map(w => { const a = gr.blocks.find(b => b.id === w.from), b = gr.blocks.find(x => x.id === w.to); return a && b ? `    ${blockTitle(gr, a)} → ${blockTitle(gr, b)}${defOf(b.kind).ins.length > 1 ? ` (${defOf(b.kind).ins.find(p => p.id === w.port)?.label})` : ''}` : '' }).filter(Boolean))
    if (obsRows.length) L.push('', 'OBSERVATION TABLE', ...obsRows.map(r => { const e = pctErr(r.v, obs[r.q] || ''); return `  ${r.q}: theoretical ${r.show}${obs[r.q] ? ` · observed ${obs[r.q]}${e != null ? ` (error ${e.toFixed(1)} %)` : ''}` : ''}` }))
    if (meters.length) L.push('', 'POWER MEASUREMENTS', ...meters.map(m => `  ${m.title}: P = ${fmtEng(m.P, 'W')} (1 Ω), RMS ${fmtEng(m.rms, 'V')}, peak ${fmtEng(m.pk, 'V')}`))
    if (recs.length) L.push('', 'RECEIVER OUTPUT', ...recs.map(r => `  ${recLine(r)}`))
    if (sim?.errors.length) L.push('', 'SETUP PROBLEMS', ...sim.errors.map(e => `  ${e.msg}`))
    if (diag.issues.length) L.push('', 'PROBLEMS FOUND', ...issueLines(diag.issues))
    if (diag.notes.length) L.push('', 'NOTES', ...diag.notes.map(w => `  ${w}`))
    if (exp?.observe.length) L.push('', 'EXPECTED', ...exp.observe.map(o => `  • ${o}`))
    const type = th.info.find(i => i[0] === 'Modulation Type')?.[1] || ''
    L.push('', 'RESULT', verdict === 'ok' ? `The ${type} system was built and simulated; the receiver recovered the transmitted ${recs[0]?.kind === 'digital' ? 'bits without error' : 'message'}. The measured values are tabulated above.` : 'The setup was simulated; see the receiver output above.')
    return L.join('\n')
  })()
  useImperativeHandle(ref, () => ({
    getParams: () => params(),
    resultSummary: () => (isAnt && ant ? ant.summary.map(r => `${r[0]}: ${r[1]}`).join('\n')
      : [...th.info.map(([k, v]) => `${k}: ${v}`), ...th.rows.map(r => `${r.q}: ${r.show}${obs[r.q] ? ` (observed ${obs[r.q]})` : ''}`), ...recs.map(recLine), ...(diag.issues.length ? ['Problems found:', ...issueLines(diag.issues)] : [])].join('\n')),
  }))

  const copyReport = async () => { try { await navigator.clipboard.writeText(report); setCopied(true); window.setTimeout(() => setCopied(false), 1600) } catch { /* clipboard blocked */ } }
  const downloadReport = () => {
    const url = URL.createObjectURL(new Blob([report], { type: 'text/plain' }))
    const a = document.createElement('a'); a.href = url; a.download = `${(exp?.title || 'communication-lab').replace(/[^\w]+/g, '-').toLowerCase()}-report.txt`; a.click()
    URL.revokeObjectURL(url)
  }

  /* ── panels ── */
  const selBlock = sel.blocks.length === 1 ? g.blocks.find(b => b.id === sel.blocks[0]) : undefined
  const ql = q.trim().toLowerCase()
  const library = (
    <aside className="cw-lib">
      <div className="cw-panel-h">Components Library</div>
      <label className="cw-search"><Search size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search components…" /></label>
      <div className="cw-lib-list">
        {CATS.map(c => {
          const items = DEFS.filter(d => d.cat === c.id && (!ql || d.name.toLowerCase().includes(ql) || d.desc.toLowerCase().includes(ql)))
          if (!items.length) return null
          const open = ql ? true : !closed[c.id]
          return (
            <div key={c.id} className="cw-cat">
              <button className="cw-cat-h" onClick={() => setClosed(x => ({ ...x, [c.id]: open }))} aria-expanded={open}>{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<span>{c.name}</span><small>{items.length}</small></button>
              {open && items.map(d => (
                <button key={d.kind} className="cw-item" style={{ ['--c' as string]: catColor(d.cat) }} draggable={!readOnly} disabled={readOnly}
                  onDragStart={e => { e.dataTransfer.setData(DND_TYPE, d.kind); e.dataTransfer.effectAllowed = 'copy' }} onClick={() => addBlock(d.kind)} title={`${d.desc}\nDrag onto the canvas, or click to add.`}>
                  <i /><span>{d.name}</span>
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </aside>
  )

  const paramsPanel = (
    <aside className="cw-params">
      <div className="cw-panel-h">Parameters</div>
      <div className="cw-params-body">
        {selBlock ? (
          <>
            <div className="cw-selhead" style={{ ['--c' as string]: catColor(defOf(selBlock.kind).cat) }}><i /><b>{blockTitle(g, selBlock)}</b><button onClick={() => setSel({ blocks: [], wire: null })} title="Back to the key parameters">All</button></div>
            <p className="cw-desc">{defOf(selBlock.kind).desc}</p>
            {defOf(selBlock.kind).params.map(d => <ParamInput key={d.k} d={d} b={selBlock} onSet={(k, v) => setParam(selBlock.id, k, v)} disabled={readOnly} run={() => run()} />)}
            {!defOf(selBlock.kind).params.length && <p className="cm-muted">This block has no settings.</p>}
            {errBlocks[selBlock.id] && !stale && <div className="cl-msg"><AlertTriangle size={14} /><div>{errBlocks[selBlock.id]}</div></div>}
            {!readOnly && <button className="cl-btn cl-btn-sm cw-del" onClick={deleteSelected}><Trash2 size={13} /> Delete block</button>}
          </>
        ) : (
          <>
            {g.blocks.filter(b => KEY_PARAMS[b.kind] || (MOD_KINDS.includes(b.kind) && defOf(b.kind).params.length)).map(b => {
              const keys = KEY_PARAMS[b.kind] || defOf(b.kind).params.map(d => d.k)
              return (
                <div key={b.id} className="cw-pgroup">
                  <button className="cw-pgroup-h" onClick={() => setSel({ blocks: [b.id], wire: null })} style={{ ['--c' as string]: catColor(defOf(b.kind).cat) }} title="Show all settings of this block"><i />{blockTitle(g, b)}</button>
                  {defOf(b.kind).params.filter(d => keys.includes(d.k)).map(d => <ParamInput key={d.k} d={d} b={b} onSet={(k, v) => setParam(b.id, k, v)} disabled={readOnly} run={() => run()} />)}
                </div>
              )
            })}
            {!g.blocks.length && <p className="cm-muted">Add blocks to the canvas; click a block to edit all its settings.</p>}
          </>
        )}
        <button className={`cm-run ${stale ? 'is-stale' : ''}`} onClick={() => run()} disabled={busy || readOnly}>{busy ? <Loader2 size={16} className="spin" /> : <Play size={16} fill="currentColor" />} Run Simulation</button>
        <div className="cw-steps">
          <button className="cw-steps-h" onClick={() => setStepsOpen(o => !o)}><ListChecks size={14} /> Setup checklist <small>{steps.filter(s => s.done).length}/{steps.length}</small>{stepsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
          {stepsOpen && <ul>{steps.map((s, i) => <li key={i} className={s.done ? 'is-done' : ''}>{s.done ? <CheckCircle2 size={13} /> : <Circle size={13} />}{s.text}</li>)}</ul>}
        </div>
      </div>
    </aside>
  )

  const resultsPanel = (
    <section className="cw-results">
      <div className="cw-results-h">
        <b>Simulation Results</b>
        <div className="cw-rtabs" role="tablist">
          {([['time', 'Time Domain'], ['freq', 'Frequency Domain'], ['const', 'Constellation'], ['meas', 'Measurements']] as [RTab, string][]).map(([k, l]) => <button key={k} role="tab" aria-selected={rtab === k} className={rtab === k ? 'is-on' : ''} onClick={() => setRtab(k)}>{l}</button>)}
        </div>
        <button className="cl-btn cl-btn-sm" onClick={exportCsv} disabled={!cards.length} title="Download the signals as CSV"><Download size={14} /> Export</button>
      </div>
      {stale && res && <div className="cm-stale"><AlertTriangle size={14} /> The setup changed: press <b>Run Simulation</b> to update the results.</div>}
      {sim?.errors.length ? <div className="cw-errs">{sim.errors.map((e, i) => <div key={i} className="cl-msg is-err"><AlertTriangle size={14} /><div>{e.msg}</div></div>)}</div> : null}
      {!stale && <LabIssues issues={diag.issues} />}
      {rtab === 'time' && (cards.length
        ? <div className="cw-cards">{cards.map((c, i) => <WaveCard key={i} card={c} span={sim?.dur} height={112} />)}</div>
        : <div className="cw-none">{res ? 'No signals yet: complete the setup and run it.' : 'Press Run Simulation.'}</div>)}
      {rtab === 'freq' && (spectra.length
        ? <div className="cw-specs">{spectra.map((s, i) => <div key={i} className="cm-card"><div className="cm-card-h"><b>{s.title}</b></div><SpectrumChart series={s.series} fmin={s.fmin} fmax={s.fmax} marks={s.marks} height={200} /></div>)}</div>
        : <div className="cw-none">Add a modulator, or connect a Spectrum Analyzer to the signal you want to see.</div>)}
      {rtab === 'const' && (constel && constel.pts.length
        ? <div className="cw-constwrap"><ConstPlot pts={constel.pts} ideal={constel.ideal} /><div className="cw-constinfo"><b>{sigTitle(res!.g, constel.id)}</b><span>{constel.pts.length} symbols · rings = ideal points, dots = received symbols</span><span>Lower the channel SNR to see the points spread; when they cross a decision boundary (the I or Q axis), bit errors appear.</span></div></div>
        : <div className="cw-none">{constel?.note || 'The constellation diagram applies to digital modulation (ASK, PSK, QPSK). Add a Constellation Diagram after the channel.'}</div>)}
      {rtab === 'meas' && (
        <div className="cw-meas">
          <table className="er-table er-meters"><tbody>
            {th.rows.map(r => <tr key={r.q}><td>{r.q}</td><td>{r.show}</td></tr>)}
            {meters.map(m => <tr key={m.title}><td>{m.title}</td><td>P = {fmtEng(m.P, 'W')} · RMS {fmtEng(m.rms, 'V')} · peak {fmtEng(m.pk, 'V')}</td></tr>)}
            {recs.map(r => <tr key={r.block}><td>{r.title}</td><td>{r.kind === 'digital' ? `${r.got} · ${r.errors} error${r.errors === 1 ? '' : 's'}` : `${((r.score || 0) * 100).toFixed(1)} % match with ${r.sourceTitle}${r.inverted ? ' (inverted)' : ''}`}</td></tr>)}
            {sim && sim.t.length > 0 && <tr><td>Simulation</td><td>fs = {fmtEng(sim.fs, 'Hz')} · window {fmtEng(sim.dur, 's')}</td></tr>}
          </tbody></table>
        </div>
      )}
      {diag.notes.map(w => <div key={w} className="cl-msg"><AlertTriangle size={14} /><div>{w}</div></div>)}
      {th.info.length > 0 && (
        <div className="cw-info">
          {th.info.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
          {verdict !== 'none' && <div className={`cw-verdict ${verdict === 'ok' ? 'is-ok' : 'is-bad'}`}>{verdict === 'ok' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}<b>{verdict === 'ok' ? (recs[0]?.kind === 'digital' ? 'Bits recovered' : 'Message recovered') : 'Recovery is poor'}</b></div>}
        </div>
      )}
    </section>
  )

  const antennaView = ant && (
    <div className="cw-ant">
      <div className="cw-ant-main">
        <div className="cm-box"><AntennaDiagram p={ap} /></div>
        <div className="cm-box">
          <div className="cm-box-h"><b>Radiation pattern</b><div className="cm-seg"><button className={db ? 'is-on' : ''} onClick={() => setDb(true)}>dB</button><button className={!db ? 'is-on' : ''} onClick={() => setDb(false)}>Linear</button></div></div>
          <div className="cm-ant">
            <div className="cm-card"><div className="cm-card-h"><b>Polar pattern (E-plane)</b></div><PolarPlot a={ant} db={db} /></div>
            <div className="cm-card"><div className="cm-card-h"><b>Pattern vs angle</b></div><RectPattern a={ant} /></div>
          </div>
        </div>
        <div className="cm-box"><table className="er-table er-meters"><tbody>{ant.summary.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table></div>
        {ant.warn.map(w => <div key={w} className="cl-msg"><AlertTriangle size={14} /><div>{w}</div></div>)}
      </div>
      <aside className="cw-params">
        <div className="cw-panel-h">Parameters</div>
        <div className="cw-params-body">
          <label className="cm-field"><span>Antenna type</span>
            <select value={aq.ant || 'half'} disabled={readOnly} onChange={e => setAq(x => ({ ...x, ant: e.target.value }))}>{ANT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          <Field label="Frequency (f)" value={aq.fant || 300e6} unit="Hz" min={1e6} max={100e9} onChange={v => setAq(x => ({ ...x, fant: v }))} onEnter={() => run()} disabled={readOnly} />
          {(aq.ant || 'half') === 'array' && (
            <>
              <Field label="Number of elements (N)" value={aq.N ?? 4} min={2} max={16} int onChange={v => setAq(x => ({ ...x, N: v }))} onEnter={() => run()} disabled={readOnly} />
              <Field label="Element spacing (d / λ)" value={aq.d ?? 0.5} min={0.05} max={2} onChange={v => setAq(x => ({ ...x, d: v }))} onEnter={() => run()} disabled={readOnly} />
              <Field label="Progressive phase β (°)" value={aq.beta ?? 0} min={-360} max={360} onChange={v => setAq(x => ({ ...x, beta: v }))} onEnter={() => run()} disabled={readOnly} />
            </>
          )}
          <button className={`cm-run ${antStale ? 'is-stale' : ''}`} onClick={() => run()} disabled={readOnly || busy}>{busy ? <Loader2 size={16} className="spin" /> : <Play size={16} fill="currentColor" />} Run Simulation</button>
        </div>
      </aside>
    </div>
  )

  const live = isAnt ? !antStale : !stale && !sim?.errors.length
  return (
    <div className={`cl cm cw ${full ? 'is-full' : ''}`}>
      <div className="cl-head">
        <div className="cl-title">{icon}<h3>{title}</h3><span className={`cl-live ${live ? 'is-on' : ''}`}><i />{live ? 'Simulated' : !stale && sim?.errors.length ? 'Setup incomplete' : 'Setup changed'}</span></div>
        <div className="cl-actions">{actions}<button className="cl-btn cl-btn-icon" onClick={() => setFull(f => !f)} title="Full screen">{full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button></div>
      </div>
      <div className="cw-body">
        <div className="cw-top">
          <div className="cw-expmenu" ref={menuRef}>
            <button className="cw-expbtn" onClick={() => setMenu(m => !m)} aria-expanded={menu}>Experiments <small>{experiments.length}</small><ChevronDown size={15} /></button>
            {menu && (
              <div className="cw-menu" role="menu">
                {experiments.map(e => (
                  <button key={e.id} role="menuitem" className={e.id === experimentId ? 'is-on' : ''} onClick={() => { setMenu(false); if (e.id !== experimentId) onPick?.(e.id) }}>
                    <b>{e.title}</b><span>{e.level} · {e.minutes} min</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="cw-chips">
            {experiments.map(e => <button key={e.id} className={`cw-chip ${e.id === experimentId ? 'is-on' : ''}`} onClick={() => e.id !== experimentId && onPick?.(e.id)} title={e.title}>{CHIP[e.id] || e.title}</button>)}
          </div>
        </div>
        <div className="cm-tabs cw-tabs" role="tablist">
          {(['simulation', 'theory', 'procedure', 'observation', 'report'] as Tab[]).map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
        </div>

        {tab === 'simulation' && (isAnt ? antennaView : (
          <div className="cw-grid">
            {library}
            <Canvas g={g} onChange={edit} checkpoint={checkpoint} sig={res?.sim.sig || {}} errBlocks={stale ? {} : errBlocks} sel={sel} setSel={setSel} readOnly={readOnly}
              title={`${expTitle} Setup`} fitKey={fitKey} onUndo={undo} onRedo={redo} canUndo={!!hist.undo.length && !readOnly} canRedo={!!hist.redo.length && !readOnly}
              right={!readOnly && (
                <div className="cw-canvas-acts">
                  <button className="cl-btn cl-btn-sm" onClick={loadReference} title="Replace the canvas with the reference setup of this experiment"><RotateCcw size={13} /> Reference setup</button>
                  <button className="cl-btn cl-btn-sm" onClick={clearAll} title="Empty the canvas and build the setup yourself"><Eraser size={13} /> Practice (clear)</button>
                </div>
              )} />
            {paramsPanel}
            {resultsPanel}
          </div>
        ))}

        {tab === 'theory' && (
          <div className="cm-pane"><div className="cm-doc">
            <h4>{expTitle}</h4>
            {exp && <><h5>Aim</h5><p>{exp.aim}</p></>}
            <h5>Theory</h5><p>{theoryText}</p>
            {!isAnt && THEORY[scheme] && THEORY[scheme] !== theoryText && <p>{THEORY[scheme]}</p>}
            {formula && <><h5>Key equation</h5><div className="sl-formula">{formula}</div></>}
            {!isAnt && <><h5>Blocks in this setup</h5><ul>{[...new Set(refInfo.graph.blocks.map(b => b.kind))].map(k => <li key={k}><b>{defOf(k).name}</b> — {defOf(k).desc}</li>)}</ul></>}
          </div></div>
        )}
        {tab === 'procedure' && (
          <div className="cm-pane"><div className="cm-doc">
            {exp ? (
              <>
                <h5>Apparatus</h5><p>{exp.apparatus.join(' · ')} — simulated in the ECE Virtual Lab.</p>
                {!isAnt && (
                  <>
                    <h5>Build the setup</h5>
                    <ul className="cw-steplist">{steps.map((s, i) => <li key={i} className={s.done ? 'is-done' : ''}>{s.done ? <CheckCircle2 size={14} /> : <Circle size={14} />}{s.text}</li>)}</ul>
                    <p className="cm-muted"><Info size={12} /> On the Simulation tab, <b>Practice (clear)</b> empties the canvas so you can build it yourself; <b>Reference setup</b> loads the complete diagram.</p>
                  </>
                )}
                <h5>Procedure</h5><ol>{exp.procedure.map((x, i) => <li key={i}>{x}</li>)}</ol>
                <h5>Expected observations</h5><ul>{exp.observe.map((x, i) => <li key={i}>{x}</li>)}</ul>
                <p className="cm-muted">Approx. {exp.minutes} min · {exp.level}</p>
              </>
            ) : <p className="cm-muted">Pick an experiment to see its procedure.</p>}
          </div></div>
        )}
        {tab === 'observation' && (
          <div className="cm-pane"><div className="cm-doc cw-obs">
            {isAnt && ant ? (
              <><h5>Observations</h5><table className="er-table er-meters"><tbody>{ant.summary.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table></>
            ) : (
              <>
                <h5>Observation table</h5>
                {obsRows.length ? (
                  <>
                    <p className="cm-muted">Read each value from the waveforms, the spectrum or the Measurements tab and type it in the <b>Observed</b> column (plain numbers in the unit shown, e.g. 99000 for 99 kHz). The error is calculated against the theoretical value.</p>
                    <table className="er-table cw-obs-t">
                      <thead><tr><th>#</th><th>Quantity</th><th>Theoretical</th><th>Observed</th><th>Error</th></tr></thead>
                      <tbody>{obsRows.map((r, i) => {
                        const e = pctErr(r.v, obs[r.q] || '')
                        return (
                          <tr key={r.q}><td>{i + 1}</td><td>{r.q}</td><td>{r.show}</td>
                            <td><input value={obs[r.q] || ''} disabled={readOnly} placeholder={r.unit === '%' ? '%' : r.unit || 'value'} onChange={ev => setObservation(r.q, ev.target.value)} /></td>
                            <td className={e == null ? '' : e <= 5 ? 'is-ok' : 'is-bad'}>{e == null ? '—' : `${e.toFixed(1)} %`}</td></tr>
                        )
                      })}</tbody>
                    </table>
                  </>
                ) : <p className="cm-muted">Run a setup with a modulator to get the observation table.</p>}
                {recs.length > 0 && <><h5>Receiver output</h5><ul className="cm-check">{recs.map(r => <li key={r.block}>{(r.kind === 'digital' ? r.errors === 0 : (r.score || 0) > 0.95) ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} className="cw-warnic" />}{recLine(r)}</li>)}</ul></>}
                {exp?.observe.length ? <><h5>Verify against</h5><ul className="cm-check">{exp.observe.map((x, i) => <li key={i}><CheckCircle2 size={14} />{x}</li>)}</ul></> : null}
              </>
            )}
          </div></div>
        )}
        {tab === 'report' && (
          <div className="cm-pane"><div className="cm-doc">
            <div className="cm-report-h"><h5>Lab report</h5>
              <div><button className="cl-btn cl-btn-sm" onClick={copyReport}>{copied ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}</button>
                <button className="cl-btn cl-btn-sm" onClick={downloadReport}><Download size={14} /> Download</button></div>
            </div>
            <pre className="cm-report">{report}</pre>
            <p className="cm-muted">Use <b>Submit Experiment</b> above to submit the setup, observations and results to your faculty.</p>
          </div></div>
        )}
      </div>
    </div>
  )
})
CommLab.displayName = 'CommLab'
export default CommLab
