/* ECE Virtual Labs → Signal Processing Lab: a practice workbench. The student picks an experiment, builds the
   signal chain (sources → DSP / sampling blocks → instruments) on the block-diagram canvas or loads the reference
   setup, sets the parameters and runs it. Results: time-domain signals, spectra, filter response, coefficients and
   measurements, plus an Observation table and a lab report. All maths runs in the browser (dsplab/engine.ts). */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import { diagnose } from './dsplab/diagnose'
import { LabIssues, issueLines } from './LabIssues'
import {
  Maximize2, Minimize2, AlertTriangle, Play, Loader2, Copy, Download, CheckCircle2, ChevronDown, ChevronRight, Search, RotateCcw, Eraser,
  Circle, ListChecks, Trash2, Info, X, Settings2, Monitor, BookOpen, ListOrdered, ClipboardList, FileText, LayoutGrid, Activity,
} from 'lucide-react'
import { fmtEng } from './circuit/model'
import type { DspParams, SignalHandle } from './SignalLab'
import { Field, PZPlot } from './LabKit'
import { ampSpectrum } from './dsp'
import Canvas, { DND_TYPE, type Sel } from './comm/Canvas'
import ParamInput from './comm/ParamInput'
import { defOf, catColor, newBlock, nextId, num, blockTitle, setupSteps, BW, BH, type Graph } from './comm/engine'
import { DDEFS, DCATS, simulate, analyse, filterMeasure, filterName, inputOf, rmsOf, drefFor, FILTER_KINDS, type DSim, type DSig } from './dsplab/engine'
import { XYChart, type ChartSpec, type ChLine, type ChStem } from './dsplab/Charts'
import type { CommExperiment } from './CommLab'

const CHIP: Record<string, string> = { 'fir-lowpass': 'FIR Filter Design', iir: 'IIR Filter Design', fft: 'FFT & Spectrum', sampling: 'Sampling & Reconstruction', conv: 'Convolution', corr: 'Correlation', windowing: 'Windowing', mavg: 'Moving Average', notch: '50 Hz Notch', quant: 'Quantization' }
const MODE_OF: Record<string, string> = { fir: 'filter', iir: 'iir', coef: 'iir', fft: 'fft', sampler: 'sampling', conv: 'conv', corr: 'corr', quant: 'quant', dwin: 'window' }
const THEORY: Record<string, string> = {
  filter: 'An FIR (finite impulse response) filter computes y[n] = Σ h[k] x[n − k]. The windowed-sinc method truncates the ideal (sinc) impulse response to N + 1 taps and multiplies it by a window to reduce ripple. FIR filters are always stable and have exactly linear phase (constant delay of N/2 samples). For a windowed-sinc design the cut-off frequency is the −6 dB point.',
  iir: 'An IIR (infinite impulse response) filter uses feedback: y[n] = Σ b[k] x[n − k] − Σ a[k] y[n − k]. The Butterworth response is maximally flat in the pass band and falls by 20N dB per decade. The analog prototype is converted to digital with the bilinear transform s = 2fs (z − 1)/(z + 1), with the cut-off pre-warped. It needs far fewer coefficients than an FIR filter, but the phase is non-linear and the poles must stay inside the unit circle for stability.',
  fft: 'The FFT computes the DFT X[k] = Σ x[n] e^(−j2πkn/N) in N log₂N operations. Bin k corresponds to f = k·fs/N, so the resolution is Δf = fs/N (longer records give finer resolution). A window reduces leakage when a tone is not exactly on a bin.',
  sampling: 'A band-limited signal can be recovered exactly from its samples if fs > 2·fmax (Nyquist–Shannon). Sampling creates copies of the spectrum at multiples of fs; an ideal low-pass filter (sinc interpolation) keeps only the baseband copy. If fs is too low the copies overlap and a frequency f appears at |f − k·fs| (aliasing).',
  conv: 'The output of an LTI system is the convolution of the input with the impulse response: y[n] = Σ x[k] h[n − k]. Graphically: flip h, shift it by n, multiply with x sample by sample and add. The output length is L + M − 1.',
  corr: 'Cross-correlation r_xy[l] = Σ x[n] y[n + l] measures how similar y is to x shifted by l samples. It peaks at the delay between them, which is how radar, sonar and GPS measure range. Signals with a sharp autocorrelation (PN sequences, chirps) give a narrow, unambiguous peak even in noise.',
  window: 'The FFT treats the record as one period of a periodic signal. If a tone does not fit a whole number of cycles, its energy leaks into other bins. Multiplying by a window w[n] tapers the ends: lower side lobes reduce leakage (so weak tones become visible) at the cost of a wider main lobe (less resolution).',
  quant: 'An ADC rounds each sample to one of 2^b levels with step Δ = 2A / 2^b. The quantization error is uniform in ±Δ/2 with RMS Δ/√12, giving a signal-to-quantization-noise ratio SQNR ≈ 6.02·b + 1.76 dB for a full-scale sine: every extra bit adds about 6 dB.',
}
const FORMULA: Record<string, string> = {
  filter: 'y[n] = Σ h[k] x[n − k],  h[k] = w[k] · 2(fc/fs) sinc(2fc(k − N/2)/fs)', iir: 'H(z) = g · Π (1 + b₁z⁻¹ + b₂z⁻²) / (1 + a₁z⁻¹ + a₂z⁻²)',
  fft: 'X[k] = Σ x[n] e^(−j2πkn/N),  f = k·fs/N,  Δf = fs/N', sampling: 'fs > 2fmax;  x(t) = Σ x[n] sinc((t − nTs)/Ts)', conv: 'y[n] = Σ x[k] h[n − k],  length L + M − 1',
  corr: 'rxy[l] = Σ x[n] y[n + l]', window: 'Xw[k] = DFT{ x[n] · w[n] }', quant: 'Δ = 2FS / 2ᵇ,  SQNR = 6.02b + 1.76 dB',
}
const C_IN = '#22d3ee', C_OUT = '#facc15', C_RESP = '#22d3ee', C_ALT = '#e879f9', C_OK = '#4ade80'
const gKey = (g: Graph) => JSON.stringify([g.fs, g.blocks.map(b => [b.id, b.kind, b.p]), g.wires.map(w => [w.from, w.to, w.port])])
const hz = (v: number) => fmtEng(v, 'Hz', 2)
const ms = (v: number) => String(+v.toPrecision(3))

/* small glyphs for the library tiles */
const sinePts = (amp: number, cyc: number, jitter = 0) => Array.from({ length: 29 }, (_, i) => `${2 + i},${10 - amp * Math.sin((i / 28) * cyc * 2 * Math.PI) + (jitter ? jitter * Math.sin(i * 7.3) * Math.cos(i * 3.1) : 0)}`).join(' ')
const TileIcon = ({ kind }: { kind: string }) => {
  const k = kind
  const P = (d: string) => <path d={d} />
  const T = (t: string, s = 13) => <text x={16} y={15} textAnchor="middle" fontSize={s} className="dl-ti-t">{t}</text>
  const stems = (hs: number[]) => <>{hs.map((h, i) => <g key={i}><line x1={4 + i * 4} x2={4 + i * 4} y1={14} y2={14 - h} /><circle cx={4 + i * 4} cy={14 - h} r={1.3} /></g>)}<line x1={2} x2={30} y1={14} y2={14} /></>
  return (
    <svg viewBox="0 0 32 20" className="dl-ti">
      {k === 'dtest' && <polyline points={sinePts(6, 2, 1.6)} />}
      {k === 'dsine' && <polyline points={sinePts(7, 1.5)} />}
      {k === 'dsquare' && P('M2 15 H8 V5 H15 V15 H22 V5 H29 V15')}
      {k === 'dnoise' && <polyline points="2,10 4,6 6,13 8,8 10,15 12,4 14,11 16,7 18,14 20,5 22,12 24,9 26,15 28,6 30,10" />}
      {k === 'dseq' && stems([4, 8, 11, 4, 0, 0, 0])}
      {k === 'dpat' && P('M2 14 V6 H6 V14 H10 V6 H12 V14 H18 V6 H20 V14 H24 V6 H30')}
      {k === 'fir' && P('M2 15 L9 15 L11 13 L13 16 L16 3 L19 16 L21 13 L23 15 L30 15')}
      {(k === 'iir' || k === 'coef') && <polyline points={Array.from({ length: 29 }, (_, i) => `${2 + i},${10 - 8 * Math.exp(-i / 9) * Math.cos(i / 2)}`).join(' ')} />}
      {(k === 'fft' || k === 'dspec') && <>{[3, 6, 14, 7, 4, 11, 5, 3].map((h, i) => <rect key={i} x={3 + i * 3.4} y={17 - h} width={2.2} height={h} className="dl-ti-bar" />)}</>}
      {k === 'dwin' && <polyline points={Array.from({ length: 29 }, (_, i) => `${2 + i},${17 - 14 * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 28))}`).join(' ')} />}
      {k === 'conv' && T('x∗h', 11)}
      {k === 'corr' && P('M2 15 L10 14 L13 12 L16 2 L19 12 L22 14 L30 15')}
      {k === 'dadd' && T('Σ', 16)}
      {k === 'dmul' && T('×', 16)}
      {k === 'dgain' && P('M8 3 L26 10 L8 17 Z')}
      {k === 'ddelay' && <><rect x={7} y={2} width={18} height={16} rx={3} />{T('z⁻ᴰ', 10)}</>}
      {k === 'sampler' && <>{[3, 8, 11, 8, 3, -3].map((h, i) => <g key={i}><line x1={4 + i * 5} x2={4 + i * 5} y1={11} y2={11 - h} /><circle cx={4 + i * 5} cy={11 - h} r={1.4} /></g>)}</>}
      {(k === 'recon' || k === 'quant') && P(k === 'recon' ? 'M2 15 H7 V10 H12 V5 H17 V4 H22 V8 H27 V13 H30' : 'M2 17 H7 V14 H12 V11 H17 V8 H22 V5 H27 V2 H30')}
      {k === 'dscope' && <><rect x={3} y={2} width={26} height={16} rx={2} /><polyline points={Array.from({ length: 23 }, (_, i) => `${5 + i},${10 - 4 * Math.sin((i / 22) * 4 * Math.PI)}`).join(' ')} /></>}
      {k === 'dlog' && <><ellipse cx={16} cy={5} rx={8} ry={3} /><path d="M8 5 V15 A8 3 0 0 0 24 15 V5" /></>}
    </svg>
  )
}

/* signal → chart series */
type Part = { s: DSig; color: string; label?: string; dim?: boolean }
const toChart = (title: string, parts: Part[], o: Partial<ChartSpec> = {}): ChartSpec => {
  const lines: ChLine[] = [], stems: ChStem[] = []
  const first = parts[0]?.s
  for (const { s, color, label, dim } of parts) {
    if (s.spec) lines.push({ y: s.spec.a, x0: 0, dx: s.spec.f[1] - s.spec.f[0], color, label, dim })
    else if (s.seq) stems.push({ x: s.v.map((_, i) => i + (s.n0 || 0)), y: s.v, color, label })
    else if (s.disc) stems.push({ x: s.v.map((_, i) => (i / s.fs) * 1e3), y: s.v, color, label })
    else lines.push({ y: s.v, x0: 0, dx: 1e3 / s.fs, color, label, dim })
  }
  const spec = !!first?.spec, seq = !!first?.seq
  return { title, lines, stems, xlabel: spec ? 'Frequency' : seq ? 'n' : 'Time (ms)', ylabel: spec ? '|X(f)|' : 'Amplitude', xfmt: spec ? hz : seq ? (v: number) => String(Math.round(v)) : ms, ...o }
}
const specOf = (s: DSig): DSig => { if (s.spec) return s; const sp = ampSpectrum(s.v, s.fs, 'hann'); return { v: sp.a, fs: s.fs, spec: sp } }

/* ─────────────────────────── the lab ─────────────────────────── */

type Props = {
  initial: DspParams; onChange?: (p: DspParams) => void; title: string; icon?: ReactNode; actions?: ReactNode; readOnly?: boolean
  experiments: CommExperiment[]; experimentId?: string; onPick?: (id: string) => void
}
type Tab = 'simulation' | 'theory' | 'procedure' | 'observation' | 'report'
type RTab = 'time' | 'freq' | 'resp' | 'coef' | 'meas'
const TABS: [Tab, string, typeof Monitor][] = [['simulation', 'Simulation', Monitor], ['theory', 'Theory', BookOpen], ['procedure', 'Procedure', ListOrdered], ['observation', 'Observation', ClipboardList], ['report', 'Report', FileText]]
const RTABS: [RTab, string][] = [['time', 'Time Domain'], ['freq', 'Frequency Domain'], ['resp', 'Filter Response'], ['coef', 'Coefficients'], ['meas', 'Measurements']]

const DspLab = forwardRef<SignalHandle, Props>(({ initial, onChange, title, icon, actions, readOnly, experiments, experimentId, onPick }, ref) => {
  const exp = experiments.find(e => e.id === experimentId)
  const refInfo = useMemo(() => drefFor(experimentId, initial.mode || 'filter'), [experimentId, initial.mode])
  const [g, setG] = useState<Graph>(() => (initial.graph?.blocks ? { fs: 8000, ...initial.graph } : refInfo.graph))
  const [hist, setHist] = useState<{ undo: Graph[]; redo: Graph[] }>({ undo: [], redo: [] })
  const [sel, setSel] = useState<Sel>({ blocks: [], wire: null })
  const [res, setRes] = useState<{ g: Graph; sim: DSim } | null>(null)
  const [obs, setObs] = useState<Record<string, string>>(initial.obs || {})
  const [tab, setTab] = useState<Tab>('simulation')
  const [rtab, setRtab] = useState<RTab>('time')
  const [full, setFull] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fitKey, setFitKey] = useState(0)
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const [libOpen, setLibOpen] = useState(true)
  const [menu, setMenu] = useState(false)
  const [stepsOpen, setStepsOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const gRef = useRef(g)
  gRef.current = g

  const checkpoint = () => setHist(h => ({ undo: [...h.undo.slice(-59), gRef.current], redo: [] }))
  const undo = () => { if (!hist.undo.length || readOnly) return; const prev = hist.undo[hist.undo.length - 1]; setHist({ undo: hist.undo.slice(0, -1), redo: [...hist.redo, g] }); setG(prev) }
  const redo = () => { if (!hist.redo.length || readOnly) return; const nx = hist.redo[hist.redo.length - 1]; setHist({ undo: [...hist.undo, g], redo: hist.redo.slice(0, -1) }); setG(nx) }
  const edit = (next: Graph) => { if (!readOnly) setG({ ...next, fs: gRef.current.fs }) }

  const modeOf = (gr: Graph, s: DSim | null) => { const m = analyse(gr, s).main; return (m && MODE_OF[m.kind]) || initial.mode || 'filter' }
  const params = (graph = g, o = obs): DspParams => ({ ...initial, mode: modeOf(graph, res?.sim || null) as DspParams['mode'], graph, obs: o })
  const run = (graph = gRef.current, notify = true) => {
    setBusy(true)
    window.setTimeout(() => {
      const s = simulate(graph)
      setRes({ g: graph, sim: s })
      setBusy(false)
      if (!readOnly && notify) onChange?.({ ...initial, mode: modeOf(graph, s) as DspParams['mode'], graph, obs })
    }, 60)
  }
  // the first run only shows the results: it doesn't make the design unsaved
  useEffect(() => { run(g, false) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!menu) return
    const off = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    window.addEventListener('mousedown', off)
    return () => window.removeEventListener('mousedown', off)
  }, [menu])

  const sim = res?.sim
  const stale = !res || gKey(res.g) !== gKey(g)
  const diag = useMemo(() => (res ? diagnose(res.g, res.sim, !!experimentId && refInfo.graph.blocks.some(b => b.kind === 'fft' && num(b, 'win') === 3)) : { issues: [], notes: [] }), [res, experimentId, refInfo])
  const errBlocks = useMemo(() => { const m: Record<string, string> = {}; (sim?.errors || []).forEach(e => { if (e.block && !m[e.block]) m[e.block] = e.msg }); return m }, [sim])
  const an = useMemo(() => (res ? analyse(res.g, res.sim) : { rows: [], chips: [] as [string, string][], main: undefined }), [res])
  const steps = useMemo(() => setupSteps(refInfo.graph, g), [refInfo, g])
  const mode = (an.main && MODE_OF[an.main.kind]) || initial.mode || 'filter'
  const theoryText = exp?.theory || THEORY[mode] || ''
  const formula = FORMULA[mode]
  const expTitle = exp?.title || 'Signal processing setup'

  /* ── editing ── */
  const setParam = (id: string, k: string, v: number | string) => { if (readOnly) return; checkpoint(); setG(x => ({ ...x, blocks: x.blocks.map(b => (b.id === id ? { ...b, p: { ...b.p, [k]: v } } : b)) })) }
  const setFs = (v: number) => { if (readOnly) return; checkpoint(); setG(x => ({ ...x, fs: v })) }
  const addBlock = (kind: string) => {
    if (readOnly) return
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
  const loadReference = () => { if (readOnly) return; checkpoint(); const r = drefFor(experimentId, initial.mode).graph; setG(r); setSel({ blocks: [], wire: null }); setFitKey(k => k + 1); run(r) }
  const clearAll = () => { if (readOnly) return; checkpoint(); setG({ blocks: [], wires: [], fs: g.fs }); setSel({ blocks: [], wire: null }); setFitKey(k => k + 1) }
  const deleteSelected = () => { if (readOnly || !sel.blocks.length) return; checkpoint(); setG({ ...g, blocks: g.blocks.filter(b => !sel.blocks.includes(b.id)), wires: g.wires.filter(w => !sel.blocks.includes(w.from) && !sel.blocks.includes(w.to)) }); setSel({ blocks: [], wire: null }) }
  const setObservation = (k: string, v: string) => { const o = { ...obs, [k]: v }; setObs(o); if (!readOnly) onChange?.(params(g, o)) }

  /* ── results ── */
  const sigTitle = (gr: Graph, id: string) => { const b = gr.blocks.find(x => x.id === id); return b ? blockTitle(gr, b) : id }
  const notes = useMemo(() => {
    const m: Record<string, [string, string]> = {}
    if (!res || stale) return m
    for (const [id, fi] of Object.entries(res.sim.filters)) {
      const f = (v: number) => (Math.abs(v) < 5e-4 ? '0' : v.toFixed(3))
      if (fi.kind === 'fir' && fi.h) { const h = fi.h; m[id] = ['Filter Coefficients h[n]', h.length > 7 ? `h[n] = [${h.slice(0, 3).map(f).join(', ')}, …, ${h.slice(-3).map(f).join(', ')}]` : `h[n] = [${h.map(f).join(', ')}]`] }
      else if (fi.coef) { const r = Math.max(0, ...(fi.poles || []).map(p => Math.hypot(p[0], p[1]))); m[id] = [r < 1 - 1e-6 ? 'Stable' : 'UNSTABLE', `largest pole radius ${r.toFixed(3)}`] }
      else m[id] = [`Butterworth IIR · order ${fi.order}`, `${fi.order} poles inside |z| = 1 · fc = ${hz(fi.fc)}`]
    }
    return m
  }, [res, stale])

  const charts = useMemo((): ChartSpec[] => {
    if (!res) return []
    const { g: gr, sim: s } = res, mb = an.main, out: ChartSpec[] = [], shown = new Set<string>()
    const S = (id?: string) => (id ? s.sig[id] : undefined)
    if (mb) {
      const xin = inputOf(gr, mb.id, mb.kind === 'conv' || mb.kind === 'corr' ? 'x' : 'in'), xs = S(xin), ys = S(mb.id)
      if (['fir', 'iir', 'coef', 'dwin', 'quant'].includes(mb.kind) && xs && ys) {
        out.push(toChart('Input Signal x[n]', [{ s: xs, color: C_IN }])); shown.add(xin!)
        out.push(toChart(mb.kind === 'quant' ? 'Quantized Signal xq[n]' : mb.kind === 'dwin' ? 'Windowed Signal x[n]·w[n]' : 'Filtered Signal y[n]', mb.kind === 'quant' ? [{ s: xs, color: '#64748b', label: 'x[n]', dim: true }, { s: ys, color: C_OUT, label: 'xq[n]' }] : [{ s: ys, color: C_OUT }])); shown.add(mb.id)
        const fi = s.filters[mb.id]
        if (fi) {
          const m = filterMeasure(fi), df = fi.resp.f[1] - fi.resp.f[0]
          out.push({ title: 'Frequency Response |H(f)|', lines: [{ y: fi.resp.mag, x0: 0, dx: df, color: C_RESP }], xlabel: 'Frequency', ylabel: '|H(f)|', xfmt: hz, ymin: 0, ymax: Math.max(1.05, ...fi.resp.mag) * 1.02,
            ...(fi.type !== 'mavg' && fi.type !== 'custom' ? { dot: { x: fi.fc, y: m.magAt(fi.fc), label: `fc = ${hz(fi.fc)}` }, xmarks: fi.fc2 ? [{ x: fi.fc2, label: 'fc2' }] : [] } : {}) })
        }
        if (mb.kind === 'quant') out.push(toChart('Quantization error e[n] = xq[n] − x[n]', [{ s: { ...ys, v: ys.v.map((v, i) => v - xs.v[i]) }, color: C_ALT }]))
      } else if (mb.kind === 'fft' && xs && ys) {
        out.push(toChart('Input Signal x[n]', [{ s: xs, color: C_IN }])); shown.add(xin!)
        out.push(toChart(`FFT |X[k]| (N = ${num(mb, 'N')})`, [{ s: ys, color: C_OUT }])); shown.add(mb.id)
      } else if (mb.kind === 'sampler' && xs && ys) {
        out.push(toChart('Input Signal x(t)', [{ s: xs, color: C_IN }])); shown.add(xin!)
        out.push(toChart(`Sampled x[n] = x(nTs), fs = ${hz(ys.fs)}`, [{ s: xs, color: '#64748b', dim: true }, { s: ys, color: C_OUT, label: 'x[n]' }])); shown.add(mb.id)
        const rc = gr.blocks.find(b => b.kind === 'recon' && s.sig[b.id] && inputOf(gr, b.id) === mb.id)
        if (rc) { out.push(toChart('Reconstructed x̂(t)', [{ s: xs, color: '#64748b', label: 'x(t)', dim: true }, { s: s.sig[rc.id], color: C_OK, label: 'x̂(t)' }])); shown.add(rc.id) }
      } else if ((mb.kind === 'conv' || mb.kind === 'corr') && ys) {
        const p2 = inputOf(gr, mb.id, mb.kind === 'conv' ? 'h' : 'y')
        if (xs) { out.push(toChart(mb.kind === 'conv' ? 'Input x[n]' : 'Reference x[n]', [{ s: xs, color: C_IN }])); shown.add(xin!) }
        const s2 = S(p2)
        if (s2) { out.push(toChart(mb.kind === 'conv' ? 'Impulse response h[n]' : 'Received y[n]', [{ s: s2, color: C_ALT }])); shown.add(p2!) }
        out.push(toChart(mb.kind === 'conv' ? 'Output y[n] = x[n] ∗ h[n]' : 'Cross-correlation rxy[l]', [{ s: ys, color: C_OUT }], mb.kind === 'corr' ? { xlabel: 'Lag l' } : {})); shown.add(mb.id)
      }
    } else gr.blocks.filter(b => defOf(b.kind).cat === 'src' && s.sig[b.id]).slice(0, 3).forEach(b => { out.push(toChart(blockTitle(gr, b), [{ s: s.sig[b.id], color: C_IN }])); shown.add(b.id) })
    gr.blocks.filter(b => b.kind === 'dscope').forEach(b => {
      const ids = ['a', 'b'].map(p => inputOf(gr, b.id, p)).filter((x): x is string => !!x && !!s.sig[x])
      if (!ids.length || ids.every(i => shown.has(i))) return
      out.push(toChart(blockTitle(gr, b), ids.map((id, i) => ({ s: s.sig[id], color: i ? C_IN : C_OUT, label: `CH${i + 1}` }))))
    })
    return out
  }, [res, an.main])

  const spectra = useMemo((): ChartSpec[] => {
    if (!res) return []
    const { g: gr, sim: s } = res, out: ChartSpec[] = [], mb = an.main
    if (mb && FILTER_KINDS.includes(mb.kind)) {
      const xin = inputOf(gr, mb.id), xs = xin ? s.sig[xin] : undefined, ys = s.sig[mb.id]
      if (xs && ys) out.push(toChart('Spectrum: input vs output', [{ s: specOf(xs), color: C_IN, label: 'Input |X(f)|' }, { s: specOf(ys), color: C_OUT, label: 'Output |Y(f)|' }], { xmarks: [{ x: s.filters[mb.id].fc, label: 'fc' }] }))
    }
    gr.blocks.filter(b => b.kind === 'dspec').forEach(b => {
      const from = inputOf(gr, b.id)
      if (from && s.sig[from]) out.push(toChart(`${blockTitle(gr, b)} — input: ${sigTitle(gr, from)}`, [{ s: specOf(s.sig[from]), color: C_OUT }]))
    })
    if (mb?.kind === 'fft' && !gr.blocks.some(b => b.kind === 'dspec')) out.push(toChart('FFT |X[k]|', [{ s: s.sig[mb.id], color: C_OUT }]))
    return out
  }, [res, an.main]) // eslint-disable-line react-hooks/exhaustive-deps

  const filters = res ? Object.values(res.sim.filters) : []
  const loggers = useMemo(() => {
    if (!res) return []
    const { g: gr, sim: s } = res
    return gr.blocks.filter(b => b.kind === 'dlog').map(b => { const from = inputOf(gr, b.id); return from && s.sig[from] ? { title: `${blockTitle(gr, b)} — ${sigTitle(gr, from)}`, s: s.sig[from] } : null }).filter((x): x is { title: string; s: DSig } => !!x)
  }, [res]) // eslint-disable-line react-hooks/exhaustive-deps

  const exportCsv = () => {
    if (!res) return
    type Col = { name: string; y: number[]; at: (i: number) => number }
    const cols: Col[] = charts.flatMap(c => [
      ...(c.lines || []).filter(l => !l.dim).map(l => ({ name: `${c.title}${l.label ? ` ${l.label}` : ''}`, y: l.y, at: (i: number) => l.x0 + l.dx * i })),
      ...(c.stems || []).map(st => ({ name: `${c.title}${st.label ? ` ${st.label}` : ''}`, y: st.y, at: (i: number) => st.x[i] })),
    ])
    const L = Math.max(0, ...cols.map(c => c.y.length))
    const clean = (s: string) => s.replace(/[,·]/g, ' ')
    const lines = [cols.map(c => `${clean(c.name)} x,${clean(c.name)} y`).join(',')]
    for (let i = 0; i < L; i++) lines.push(cols.map(c => (i < c.y.length ? `${+c.at(i).toPrecision(8)},${+c.y[i].toPrecision(8)}` : ',')).join(','))
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a'); a.href = url; a.download = `${(exp?.title || 'signal-processing').replace(/[^\w]+/g, '-').toLowerCase()}-signals.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  /* ── report ── */
  const pctErr = (want: number, got: string) => { const v = parseFloat(got); return got.trim() && isFinite(v) && want ? Math.abs((v - want) / want) * 100 : null }
  const paramText = (b: { kind: string; p: Record<string, number | string> }) => defOf(b.kind).params.map(d => `${d.label.replace(/ \(.*\)$/, '')} = ${d.text ? b.p[d.k] : d.opts ? d.opts.find(o => o[0] === Number(b.p[d.k]))?.[1] : d.unit ? fmtEng(Number(b.p[d.k]), d.unit) : b.p[d.k]}`).join(', ')
  const report = (() => {
    const gr = res?.g || g
    const L: string[] = [
      `EXPERIMENT: ${expTitle}`, `Date: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      '', 'AIM', exp?.aim || 'To study a signal processing system.', ...(exp ? ['', 'APPARATUS', exp.apparatus.join(', ') + ' (ECE Virtual Lab simulator)'] : []),
      '', 'THEORY', theoryText, ...(formula ? [`Formula: ${formula}`] : []),
      '', 'SETUP (block diagram)', `  System sampling frequency fs = ${fmtEng(gr.fs || 8000, 'Hz')}`, ...gr.blocks.map(b => `  ${blockTitle(gr, b)}${defOf(b.kind).params.length ? ': ' + paramText(b) : ''}`), '  Connections:',
      ...gr.wires.map(w => { const a = gr.blocks.find(b => b.id === w.from), b = gr.blocks.find(x => x.id === w.to); return a && b ? `    ${blockTitle(gr, a)} → ${blockTitle(gr, b)}${defOf(b.kind).ins.length > 1 ? ` (${defOf(b.kind).ins.find(p => p.id === w.port)?.label})` : ''}` : '' }).filter(Boolean),
    ]
    if (an.chips.length) L.push('', 'RESULTS', ...an.chips.map(([k, v]) => `  ${k}: ${v}`))
    if (an.rows.length) L.push('', 'OBSERVATION TABLE', ...an.rows.map(r => { const e = pctErr(r.v, obs[r.q] || ''); return `  ${r.q}: theoretical ${r.show}${obs[r.q] ? ` · observed ${obs[r.q]}${e != null ? ` (error ${e.toFixed(1)} %)` : ''}` : ''}` }))
    for (const fi of filters) if (fi.h) L.push('', `FILTER COEFFICIENTS (${filterName(fi)}, ${fi.h.length} taps)`, `  h[n] = [${fi.h.map(v => +v.toFixed(5)).join(', ')}]`)
    if (sim?.errors.length) L.push('', 'SETUP PROBLEMS', ...sim.errors.map(e => `  ${e.msg}`))
    if (diag.issues.length) L.push('', 'PROBLEMS FOUND', ...issueLines(diag.issues))
    if (diag.notes.length) L.push('', 'NOTES', ...diag.notes.map(w => `  ${w}`))
    if (exp?.observe.length) L.push('', 'EXPECTED', ...exp.observe.map(o => `  • ${o}`))
    L.push('', 'RESULT', an.main ? `The ${defOf(an.main.kind).name.toLowerCase()} setup was built and simulated; the measured values are tabulated above.` : 'The setup was simulated.')
    return L.join('\n')
  })()
  useImperativeHandle(ref, () => ({ getParams: () => params(), resultSummary: () => [...an.chips.map(([k, v]) => `${k}: ${v}`), ...an.rows.map(r => `${r.q}: ${r.show}${obs[r.q] ? ` (observed ${obs[r.q]})` : ''}`), ...(diag.issues.length ? ['Problems found:', ...issueLines(diag.issues)] : [])].join('\n') }))
  const copyReport = async () => { try { await navigator.clipboard.writeText(report); setCopied(true); window.setTimeout(() => setCopied(false), 1600) } catch { /* clipboard blocked */ } }
  const downloadReport = () => {
    const url = URL.createObjectURL(new Blob([report], { type: 'text/plain' }))
    const a = document.createElement('a'); a.href = url; a.download = `${(exp?.title || 'signal-processing').replace(/[^\w]+/g, '-').toLowerCase()}-report.txt`; a.click()
    URL.revokeObjectURL(url)
  }

  /* ── panels ── */
  const selBlock = sel.blocks.length === 1 ? g.blocks.find(b => b.id === sel.blocks[0]) : undefined
  const mainNow = useMemo(() => { for (const k of ['fir', 'iir', 'coef', 'fft', 'sampler', 'quant', 'conv', 'corr', 'dwin']) { const b = g.blocks.find(x => x.kind === k); if (b) return b } return undefined }, [g])
  const ql = q.trim().toLowerCase()
  const library = (
    <aside className="cw-lib dl-lib">
      <div className="cw-panel-h dl-panel-h"><span>Components Library</span><button onClick={() => setLibOpen(false)} title="Hide the library"><X size={15} /></button></div>
      <label className="cw-search"><Search size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search components…" /></label>
      <div className="cw-lib-list">
        {DCATS.map(c => {
          const items = DDEFS.filter(d => d.cat === c.id && (!ql || d.name.toLowerCase().includes(ql) || d.desc.toLowerCase().includes(ql)))
          if (!items.length) return null
          const open = ql ? true : !closed[c.id]
          return (
            <div key={c.id} className="cw-cat">
              <button className="cw-cat-h" onClick={() => setClosed(x => ({ ...x, [c.id]: open }))} aria-expanded={open}><span>{c.name}</span>{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
              {open && (
                <div className="dl-tiles">
                  {items.map(d => (
                    <button key={d.kind} className="dl-tile" style={{ ['--c' as string]: catColor(d.cat) }} draggable={!readOnly} disabled={readOnly}
                      onDragStart={e => { e.dataTransfer.setData(DND_TYPE, d.kind); e.dataTransfer.effectAllowed = 'copy' }} onClick={() => addBlock(d.kind)} title={`${d.desc}\nDrag onto the canvas, or click to add.`}>
                      <TileIcon kind={d.kind} /><span>{d.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </aside>
  )

  const keyBlocks = mainNow ? [mainNow] : g.blocks.filter(b => defOf(b.kind).cat === 'src').slice(0, 2)
  const hideKey = (kind: string, k: string, ft: number) => kind === 'fir' && ((k === 'fc2' && ft < 2) || ((k === 'win' || k === 'fc') && ft === 4))
  const paramsPanel = (
    <aside className="cw-params">
      <div className="cw-panel-h dl-panel-h"><span><Settings2 size={15} /> Parameters</span></div>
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
            {keyBlocks.map(b => (
              <div key={b.id} className="cw-pgroup">
                {keyBlocks.length > 1 && <button className="cw-pgroup-h" onClick={() => setSel({ blocks: [b.id], wire: null })} style={{ ['--c' as string]: catColor(defOf(b.kind).cat) }}><i />{blockTitle(g, b)}</button>}
                {defOf(b.kind).params.filter(d => !hideKey(b.kind, d.k, Number(b.p.ftype))).map(d => <ParamInput key={d.k} d={d} b={b} onSet={(k, v) => setParam(b.id, k, v)} disabled={readOnly} run={() => run()} />)}
              </div>
            ))}
            {!g.blocks.length && <p className="cm-muted">Add blocks to the canvas; click a block to edit all its settings.</p>}
          </>
        )}
        <Field label={mainNow?.kind === 'sampler' ? 'Simulation rate (analog time base)' : 'Sampling Frequency (fs)'} value={g.fs || 8000} unit="Hz" min={1} max={2e6} onChange={setFs} onEnter={() => run()} disabled={readOnly} />
        <button className={`cm-run ${stale ? 'is-stale' : ''}`} onClick={() => run()} disabled={busy || readOnly}>{busy ? <Loader2 size={16} className="spin" /> : <Play size={16} fill="currentColor" />} Run Simulation</button>
        <div className="cw-steps">
          <button className="cw-steps-h" onClick={() => setStepsOpen(o => !o)}><ListChecks size={14} /> Setup checklist <small>{steps.filter(s => s.done).length}/{steps.length}</small>{stepsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
          {stepsOpen && <ul>{steps.map((s, i) => <li key={i} className={s.done ? 'is-done' : ''}>{s.done ? <CheckCircle2 size={13} /> : <Circle size={13} />}{s.text}</li>)}</ul>}
        </div>
      </div>
    </aside>
  )

  const statRow = (label: string, s?: DSig) => (s && !s.spec ? <tr key={label}><td>{label}</td><td>RMS {fmtEng(rmsOf(s.v), 'V')} · peak {fmtEng(Math.max(...s.v.map(Math.abs)), 'V')} · {s.v.length} samples{s.seq ? '' : ` at ${hz(s.fs)}`}</td></tr> : null)
  const hl = an.chips.length > 4
  const resultsPanel = (
    <section className="cw-results">
      <div className="cw-results-h">
        <b><Activity size={15} /> Simulation Results</b>
        <div className="cw-rtabs dl-rtabs" role="tablist">
          {RTABS.map(([k, l]) => <button key={k} role="tab" aria-selected={rtab === k} className={rtab === k ? 'is-on' : ''} onClick={() => setRtab(k)}>{l}</button>)}
        </div>
        <button className="cl-btn cl-btn-sm" onClick={exportCsv} disabled={!charts.length} title="Download the signals as CSV"><Download size={14} /> Export</button>
      </div>
      {stale && res && <div className="cm-stale"><AlertTriangle size={14} /> The setup changed: press <b>Run Simulation</b> to update the results.</div>}
      {sim?.errors.length ? <div className="cw-errs">{sim.errors.map((e, i) => <div key={i} className="cl-msg is-err"><AlertTriangle size={14} /><div>{e.msg}</div></div>)}</div> : null}
      {!stale && <LabIssues issues={diag.issues} />}
      {rtab === 'time' && (charts.length ? <div className="dl-charts">{charts.map((c, i) => <XYChart key={i} c={c} />)}</div> : <div className="cw-none">{res ? 'No signals yet: complete the setup and run it.' : 'Press Run Simulation.'}</div>)}
      {rtab === 'freq' && (spectra.length ? <div className="dl-charts dl-charts-2">{spectra.map((c, i) => <XYChart key={i} c={c} height={210} />)}</div> : <div className="cw-none">Connect a Spectrum Analyzer (or an FFT) to the signal you want to see.</div>)}
      {rtab === 'resp' && (filters.length ? (
        <div className="dl-charts">
          {filters.flatMap(fi => {
            const df = fi.resp.f[1] - fi.resp.f[0], cuts = fi.type === 'mavg' || fi.type === 'custom' ? [] : [fi.fc, ...(fi.fc2 ? [fi.fc2] : [])]
            const rmax = fi.poles?.length ? Math.max(...fi.poles.map(p => Math.hypot(p[0], p[1]))) : 0
            const list = [
              <XYChart key={`${fi.id}m`} c={{ title: `${filterName(fi)} · |H(f)| in dB`, lines: [{ y: fi.resp.mag.map(v => Math.max(-100, 20 * Math.log10(Math.max(v, 1e-6)))), x0: 0, dx: df, color: C_OK }], xlabel: 'Frequency', ylabel: 'dB', xfmt: hz, ymin: -100, ymax: 5, ymarks: [{ y: -3, label: '−3 dB' }], xmarks: cuts.map((c, i) => ({ x: c, label: cuts.length > 1 ? `fc${i + 1}` : 'fc' })) }} />,
              <XYChart key={`${fi.id}p`} c={{ title: `Phase response${fi.kind === 'fir' ? ' (linear phase)' : ''}`, lines: [{ y: fi.resp.ph, x0: 0, dx: df, color: C_ALT }], xlabel: 'Frequency', ylabel: 'Phase (°)', xfmt: hz }} />,
            ]
            if (fi.kind === 'iir' && fi.poles) list.push(<div key={`${fi.id}z`} className="dl-chart dl-pz"><div className="dl-chart-h"><b>Pole–zero plot (z-plane)</b></div><PZPlot poles={fi.poles} zeros={fi.zeros || []} /><small>Largest pole radius {rmax.toFixed(3)} · {rmax < 1 ? 'stable' : 'UNSTABLE'}</small></div>)
            return list
          })}
        </div>
      ) : <div className="cw-none">Add an FIR or IIR filter to see its frequency response.</div>)}
      {rtab === 'coef' && (filters.length ? (
        <div className="dl-coefs">
          {filters.map(fi => fi.h ? (
            <div key={fi.id} className="dl-coef">
              <XYChart c={{ title: `Impulse response h[n] · ${filterName(fi)} · ${fi.h.length} taps`, stems: [{ x: fi.h.map((_, i) => i), y: fi.h, color: C_OK }], xlabel: 'n', ylabel: 'h[n]', xfmt: v => String(Math.round(v)) }} />
              <div className="dl-coef-grid">{fi.h.map((v, i) => <span key={i}><i>h[{i}]</i>{(Math.abs(v) < 5e-6 ? 0 : v).toFixed(5)}</span>)}</div>
              <p className="cm-muted">The coefficients are symmetric (h[n] = h[N − n]), so the filter has linear phase and a constant delay of N/2 = {fi.order / 2} samples.</p>
            </div>
          ) : fi.coef ? (
            <div key={fi.id} className="dl-coef">
              <div className="dl-chart-h"><b>{filterName(fi)}</b></div>
              <div className="dl-coef-grid">{fi.coef.b.map((v, i) => <span key={`b${i}`}><i>b[{i}]</i>{+v.toFixed(5)}</span>)}{fi.coef.a.map((v, i) => <span key={`a${i}`}><i>a[{i}]</i>{+v.toFixed(5)}</span>)}</div>
              <p className="cm-muted">y[n] = Σ b[k] x[n − k] − Σ a[k] y[n − k], with a[0] scaled to 1.</p>
            </div>
          ) : (
            <div key={fi.id} className="dl-coef">
              <div className="dl-chart-h"><b>{filterName(fi)} · second-order sections (gain g = {(fi.g ?? 1).toExponential(4)})</b></div>
              <table className="er-table"><thead><tr><th>Section</th><th>b₀</th><th>b₁</th><th>b₂</th><th>a₁</th><th>a₂</th></tr></thead>
                <tbody>{(fi.sections || []).map((s2, i) => <tr key={i}><td>{i + 1}</td>{[...s2.b, s2.a[1], s2.a[2]].map((v, j) => <td key={j}>{v.toFixed(6)}</td>)}</tr>)}</tbody></table>
              <p className="cm-muted">H(z) = g · Π (b₀ + b₁z⁻¹ + b₂z⁻²) / (1 + a₁z⁻¹ + a₂z⁻²)</p>
            </div>
          ))}
        </div>
      ) : <div className="cw-none">Add an FIR or IIR filter to see its coefficients.</div>)}
      {rtab === 'meas' && res && (
        <div className="cw-meas">
          <table className="er-table er-meters"><tbody>
            {an.rows.map(r => <tr key={r.q}><td>{r.q}</td><td>{r.show}</td></tr>)}
            {an.main && statRow('Input signal', res.sim.sig[inputOf(res.g, an.main.id, an.main.kind === 'conv' || an.main.kind === 'corr' ? 'x' : 'in') || ''])}
            {an.main && statRow(`${defOf(an.main.kind).name} output`, res.sim.sig[an.main.id])}
            <tr><td>Simulation</td><td>fs = {hz(res.sim.fs)} · {res.sim.n} samples ({fmtEng(res.sim.n / res.sim.fs, 's')})</td></tr>
          </tbody></table>
          {loggers.map(l => (
            <div key={l.title} className="dl-log"><div className="dl-chart-h"><b>{l.title}</b><span className="cm-muted">first {Math.min(48, l.s.v.length)} of {l.s.v.length} samples</span></div>
              <div className="dl-coef-grid">{l.s.v.slice(0, 48).map((v, i) => <span key={i}><i>[{i + (l.s.seq ? l.s.n0 || 0 : 0)}]</i>{+v.toFixed(4)}</span>)}</div></div>
          ))}
        </div>
      )}
      {diag.notes.map(w => <div key={w} className="cl-msg"><AlertTriangle size={14} /><div>{w}</div></div>)}
      {an.chips.length > 0 && (
        <div className="dl-info">
          {an.chips.map(([k, v], i) => { const on = hl && i === an.chips.length - 1; return <div key={k} className={on ? 'is-hl' : ''}>{on ? <CheckCircle2 size={22} /> : <Activity size={18} />}<span><small>{k}</small><b>{v}</b></span></div> })}
        </div>
      )}
    </section>
  )

  const live = !stale && !sim?.errors.length
  return (
    <div className={`cl cm cw dl ${full ? 'is-full' : ''}`}>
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
                {experiments.map(e => <button key={e.id} role="menuitem" className={e.id === experimentId ? 'is-on' : ''} onClick={() => { setMenu(false); if (e.id !== experimentId) onPick?.(e.id) }}><b>{e.title}</b><span>{e.level} · {e.minutes} min</span></button>)}
              </div>
            )}
          </div>
          <div className="cw-chips">
            {experiments.map(e => <button key={e.id} className={`cw-chip ${e.id === experimentId ? 'is-on' : ''}`} onClick={() => e.id !== experimentId && onPick?.(e.id)} title={e.title}>{CHIP[e.id] || e.title}</button>)}
          </div>
        </div>
        <div className="cm-tabs cw-tabs dl-tabs" role="tablist">
          {TABS.map(([t, l, Ic]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}><Ic size={15} />{l}</button>)}
        </div>

        {tab === 'simulation' && (
          <div className={`cw-grid ${libOpen ? '' : 'no-lib'}`}>
            {libOpen && library}
            <Canvas g={g} onChange={edit} checkpoint={checkpoint} sig={res?.sim.sig || {}} notes={notes} errBlocks={stale ? {} : errBlocks} sel={sel} setSel={setSel} readOnly={readOnly}
              title={`${CHIP[experimentId || ''] || expTitle} Setup`} fitKey={fitKey} onUndo={undo} onRedo={redo} canUndo={!!hist.undo.length && !readOnly} canRedo={!!hist.redo.length && !readOnly}
              right={(
                <div className="cw-canvas-acts">
                  {!libOpen && <button className="cl-btn cl-btn-sm" onClick={() => setLibOpen(true)}><LayoutGrid size={13} /> Components</button>}
                  {!readOnly && <button className="cl-btn cl-btn-sm" onClick={loadReference} title="Replace the canvas with the reference setup of this experiment"><RotateCcw size={13} /> Reference setup</button>}
                  {!readOnly && <button className="cl-btn cl-btn-sm" onClick={clearAll} title="Empty the canvas and build the setup yourself"><Eraser size={13} /> Practice (clear)</button>}
                </div>
              )} />
            {paramsPanel}
            {resultsPanel}
          </div>
        )}
        {tab === 'theory' && (
          <div className="cm-pane"><div className="cm-doc">
            <h4>{expTitle}</h4>
            {exp && <><h5>Aim</h5><p>{exp.aim}</p></>}
            <h5>Theory</h5><p>{theoryText}</p>
            {THEORY[mode] && THEORY[mode] !== theoryText && <p>{THEORY[mode]}</p>}
            {formula && <><h5>Key equation</h5><div className="sl-formula">{formula}</div></>}
            <h5>Blocks in this setup</h5><ul>{[...new Set(refInfo.graph.blocks.map(b => b.kind))].map(k => <li key={k}><b>{defOf(k).name}</b> — {defOf(k).desc}</li>)}</ul>
          </div></div>
        )}
        {tab === 'procedure' && (
          <div className="cm-pane"><div className="cm-doc">
            {exp ? (
              <>
                <h5>Apparatus</h5><p>{exp.apparatus.join(' · ')} — simulated in the ECE Virtual Lab.</p>
                <h5>Build the setup</h5>
                <ul className="cw-steplist">{steps.map((s, i) => <li key={i} className={s.done ? 'is-done' : ''}>{s.done ? <CheckCircle2 size={14} /> : <Circle size={14} />}{s.text}</li>)}</ul>
                <p className="cm-muted"><Info size={12} /> On the Simulation tab, <b>Practice (clear)</b> empties the canvas so you can build it yourself; <b>Reference setup</b> loads the complete diagram.</p>
                <h5>Procedure</h5><ol>{exp.procedure.map((x, i) => <li key={i}>{x}</li>)}</ol>
                <h5>Expected observations</h5><ul>{exp.observe.map((x, i) => <li key={i}>{x}</li>)}</ul>
                <p className="cm-muted">Approx. {exp.minutes} min · {exp.level}</p>
              </>
            ) : <p className="cm-muted">Pick an experiment to see its procedure.</p>}
          </div></div>
        )}
        {tab === 'observation' && (
          <div className="cm-pane"><div className="cm-doc cw-obs">
            <h5>Observation table</h5>
            {an.rows.length ? (
              <>
                <p className="cm-muted">Read each value from the charts or the Measurements tab and type it in the <b>Observed</b> column (plain numbers in the unit shown, e.g. 1000 for 1 kHz). The error is calculated against the theoretical value.</p>
                <table className="er-table cw-obs-t">
                  <thead><tr><th>#</th><th>Quantity</th><th>Theoretical</th><th>Observed</th><th>Error</th></tr></thead>
                  <tbody>{an.rows.map((r, i) => {
                    const e = pctErr(r.v, obs[r.q] || '')
                    return <tr key={r.q}><td>{i + 1}</td><td>{r.q}</td><td>{r.show}</td><td><input value={obs[r.q] || ''} disabled={readOnly} placeholder={r.unit === 'smp' ? 'samples' : r.unit || 'value'} onChange={ev => setObservation(r.q, ev.target.value)} /></td><td className={e == null ? '' : e <= 5 ? 'is-ok' : 'is-bad'}>{e == null ? '—' : `${e.toFixed(1)} %`}</td></tr>
                  })}</tbody>
                </table>
              </>
            ) : <p className="cm-muted">Run a setup with a filter, FFT, sampler, quantizer, convolution or correlation block to get the observation table.</p>}
            {exp?.observe.length ? <><h5>Verify against</h5><ul className="cm-check">{exp.observe.map((x, i) => <li key={i}><CheckCircle2 size={14} />{x}</li>)}</ul></> : null}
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
DspLab.displayName = 'DspLab'
export default DspLab
