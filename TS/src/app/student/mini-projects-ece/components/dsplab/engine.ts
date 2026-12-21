/* ECE Virtual Labs → Signal Processing Lab workbench: DSP block catalogue, discrete-time signal-flow simulation,
   filter analysis, measurements and the reference setups. Uses the shared block-diagram canvas (comm/engine registry). */
import { firTaps, winAt, rng, gauss } from '../SignalLab'
import { fmtEng } from '../circuit/model'
import { butterworth, firResponse, ampSpectrum, findPeaks, template, FILTER_NAMES, WIN_NAMES } from '../dsp'
import { registerKit, defOf, newBlock, num, blockTitle, type BlockDef, type CatDef, type Graph, type Block, type Side, type PortDef } from '../comm/engine'

/* ─────────────────────────── catalogue ─────────────────────────── */

export const DCATS: CatDef[] = [
  { id: 'src', name: 'Signal Sources', color: '#22d3ee' },
  { id: 'dsp', name: 'DSP Blocks', color: '#c084fc' },
  { id: 'xf', name: 'Transform Blocks', color: '#f472b6' },
  { id: 'op', name: 'Signal Operations', color: '#fb923c' },
  { id: 'smp', name: 'Sampling Blocks', color: '#4ade80' },
  { id: 'inst', name: 'Analysis & Instruments', color: '#38bdf8' },
]
const IN = (id: string, label: string, side: Side = 'l', optional = false): PortDef => ({ id, label, side, optional })
const FTYPES: [number, string][] = [[0, 'Low Pass'], [1, 'High Pass'], [2, 'Band Pass'], [3, 'Band Stop'], [4, 'Moving Average']]
export const FTYPE_KEY = ['lowpass', 'highpass', 'bandpass', 'bandstop', 'mavg']
const WINS: [number, string][] = [[0, 'Hamming'], [1, 'Hann'], [2, 'Blackman'], [3, 'Rectangular']]
export const WIN_KEY = ['hamming', 'hann', 'blackman', 'rect']
const PATTERNS: [number, string][] = [[0, 'PN sequence (63)'], [1, 'Chirp (64)'], [2, 'Rectangular pulse (20)'], [3, 'Sine burst (64)']]
const PAT_KEY = ['random', 'chirp', 'pulse', 'sine']

export const DDEFS: BlockDef[] = [
  { kind: 'dtest', name: 'Input Signal', short: 'Input Signal\nx[n]', cat: 'src', sym: 'x[n]', desc: 'Two sine tones plus white noise: the usual test input for filters and the FFT.', ins: [], out: true,
    params: [{ k: 'f1', label: 'Tone 1 frequency', unit: 'Hz', min: 0.1, max: 1e6, def: 300 }, { k: 'a1', label: 'Tone 1 amplitude', unit: 'V', min: 0, max: 10, def: 1 },
      { k: 'f2', label: 'Tone 2 frequency', unit: 'Hz', min: 0.1, max: 1e6, def: 2500 }, { k: 'a2', label: 'Tone 2 amplitude', unit: 'V', min: 0, max: 10, def: 0.5 },
      { k: 'noise', label: 'Noise (σ)', unit: 'V', min: 0, max: 5, def: 0.2 }] },
  { kind: 'dsine', name: 'Sine Generator', short: 'Sine\nGenerator', cat: 'src', sym: 'x(t)', desc: 'A sin(2πft + φ).', ins: [], out: true,
    params: [{ k: 'f', label: 'Frequency', unit: 'Hz', min: 0.1, max: 1e6, def: 100 }, { k: 'A', label: 'Amplitude', unit: 'V', min: 0, max: 10, def: 1 }, { k: 'ph', label: 'Phase (°)', min: -360, max: 360, def: 0 }] },
  { kind: 'dsquare', name: 'Square Generator', short: 'Square\nGenerator', cat: 'src', sym: 'x(t)', desc: 'Square wave ±A with a set duty cycle.', ins: [], out: true,
    params: [{ k: 'f', label: 'Frequency', unit: 'Hz', min: 0.1, max: 1e6, def: 5 }, { k: 'A', label: 'Amplitude', unit: 'V', min: 0, max: 10, def: 1 }, { k: 'duty', label: 'Duty cycle (%)', min: 1, max: 99, def: 50 }] },
  { kind: 'dnoise', name: 'Noise Generator', short: 'Noise\nGenerator', cat: 'src', sym: 'w[n]', desc: 'White Gaussian noise.', ins: [], out: true,
    params: [{ k: 'sd', label: 'RMS value (σ)', unit: 'V', min: 0, max: 10, def: 0.3 }, { k: 'seed', label: 'Seed', min: 1, max: 999, def: 5, int: true }] },
  { kind: 'dseq', name: 'Sequence x[n]', short: 'Sequence\nx[n]', cat: 'src', sym: 'x[n]', desc: 'A short discrete sequence typed by hand (up to 16 values, starting at n = 0).', ins: [], out: true,
    params: [{ k: 'vals', label: 'Values', min: 0, max: 0, def: '1, 2, 3, 1', text: true, seq: true }] },
  { kind: 'dpat', name: 'Test Pattern', short: 'Test\nPattern', cat: 'src', sym: 's[n]', desc: 'PN sequence, chirp, pulse or sine burst in a 256-sample frame (for correlation).', ins: [], out: true,
    params: [{ k: 'pat', label: 'Pattern', min: 0, max: 3, def: 0, opts: PATTERNS }] },
  // DSP blocks
  { kind: 'fir', name: 'FIR Filter', short: 'FIR Filter\nh[n]', cat: 'dsp', sym: 'y[n]', desc: 'Windowed-sinc FIR filter (linear phase) or moving average.', ins: [IN('in', 'x')], out: true,
    params: [{ k: 'ftype', label: 'Filter Type', min: 0, max: 4, def: 0, opts: FTYPES }, { k: 'order', label: 'Filter Order (N)', min: 1, max: 400, def: 20, int: true },
      { k: 'fc', label: 'Cutoff Frequency (fc)', unit: 'Hz', min: 0.1, max: 1e6, def: 1e3 }, { k: 'fc2', label: 'Upper Cutoff (band filters)', unit: 'Hz', min: 0.1, max: 1e6, def: 2e3 },
      { k: 'win', label: 'Window', min: 0, max: 3, def: 0, opts: WINS }] },
  { kind: 'iir', name: 'IIR Filter', short: 'IIR Filter\nButterworth', cat: 'dsp', sym: 'y[n]', desc: 'Butterworth IIR filter by the bilinear transform (cascaded second-order sections).', ins: [IN('in', 'x')], out: true,
    params: [{ k: 'ftype', label: 'Filter Type', min: 0, max: 1, def: 0, opts: [[0, 'Low Pass'], [1, 'High Pass']] }, { k: 'order', label: 'Filter Order (N)', min: 1, max: 10, def: 4, int: true },
      { k: 'fc', label: 'Cutoff Frequency (fc)', unit: 'Hz', min: 0.1, max: 1e6, def: 1e3 }] },
  { kind: 'coef', name: 'Custom Filter (b, a)', short: 'Custom Filter\nb, a', cat: 'dsp', sym: 'y[n]', desc: 'Your own difference equation: a₀y[n] = Σ b[k] x[n−k] − Σ a[k] y[n−k]. Wrong feedback coefficients make it unstable.', ins: [IN('in', 'x')], out: true,
    params: [{ k: 'b', label: 'Numerator b₀, b₁, …', min: 0, max: 0, def: '0.2', text: true, seq: true }, { k: 'a', label: 'Denominator a₀, a₁, …', min: 0, max: 0, def: '1, -0.8', text: true, seq: true }] },
  { kind: 'fft', name: 'FFT', short: 'FFT\nX[k]', cat: 'dsp', sym: '|X[k]|', desc: 'Windowed N-point FFT: amplitude spectrum of the first N samples.', ins: [IN('in', 'x')], out: true,
    params: [{ k: 'N', label: 'FFT length (N)', min: 16, max: 8192, def: 1024, opts: [[64, '64'], [128, '128'], [256, '256'], [512, '512'], [1024, '1024'], [2048, '2048'], [4096, '4096'], [8192, '8192']] },
      { k: 'win', label: 'Window', min: 0, max: 3, def: 1, opts: WINS }] },
  // transforms
  { kind: 'dwin', name: 'Window', short: 'Window\nw[n]', cat: 'xf', sym: 'x·w', desc: 'Multiplies the signal by a window function (reduces spectral leakage).', ins: [IN('in', 'x')], out: true,
    params: [{ k: 'win', label: 'Window', min: 0, max: 3, def: 1, opts: WINS }] },
  { kind: 'conv', name: 'Convolution', short: 'Convolution\nx ∗ h', cat: 'xf', sym: 'y[n]', desc: 'Linear convolution y[n] = Σ x[k] h[n − k] (length L + M − 1).', ins: [IN('x', 'x'), IN('h', 'h', 't')], out: true, params: [] },
  { kind: 'corr', name: 'Correlation', short: 'Correlation\nrxy[l]', cat: 'xf', sym: 'r[l]', desc: 'Cross-correlation rxy[l] = Σ x[n] y[n + l]; connect the same signal to both for auto-correlation.', ins: [IN('x', 'x'), IN('y', 'y', 't')], out: true, params: [] },
  // operations
  { kind: 'dadd', name: 'Adder', short: 'Adder\nΣ', cat: 'op', sym: 'Σ', desc: 'Adds up to three signals.', ins: [IN('a', '1', 'l', true), IN('b', '2', 'l', true), IN('c', '3', 'l', true)], out: true, params: [] },
  { kind: 'dmul', name: 'Multiplier', short: 'Multiplier\n×', cat: 'op', sym: 'x·y', desc: 'Multiplies two signals sample by sample.', ins: [IN('a', 'x'), IN('b', 'y', 't')], out: true, params: [] },
  { kind: 'dgain', name: 'Gain', short: 'Gain\nk', cat: 'op', sym: 'k·x', desc: 'Scales the signal.', ins: [IN('in', 'x')], out: true, params: [{ k: 'k', label: 'Gain (k)', min: -100, max: 100, def: 2 }] },
  { kind: 'ddelay', name: 'Delay', short: 'Delay\nz⁻ᴰ', cat: 'op', sym: 'x[n−D]', desc: 'Delays the signal by D samples.', ins: [IN('in', 'x')], out: true, params: [{ k: 'D', label: 'Delay (D samples)', min: 0, max: 4096, def: 40, int: true }] },
  // sampling
  { kind: 'sampler', name: 'Sampler (ADC)', short: 'Sampler\nfs', cat: 'smp', sym: 'x[n]', desc: 'Ideal sampler: takes x(nTs) at the sampling rate fs.', ins: [IN('in', 'x(t)')], out: true,
    params: [{ k: 'fs', label: 'Sampling Frequency (fs)', unit: 'Hz', min: 1, max: 1e6, def: 1e3 }] },
  { kind: 'recon', name: 'Reconstruction (DAC)', short: 'Reconstruction\nDAC', cat: 'smp', sym: 'x̂(t)', desc: 'Rebuilds a continuous signal from samples: zero-order hold, linear or ideal sinc interpolation.', ins: [IN('in', 'x[n]')], out: true,
    params: [{ k: 'method', label: 'Method', min: 0, max: 2, def: 2, opts: [[0, 'Zero-order hold'], [1, 'Linear (first-order hold)'], [2, 'Sinc (ideal low-pass)']] }] },
  { kind: 'quant', name: 'Quantizer', short: 'Quantizer\nb bits', cat: 'smp', sym: 'xq[n]', desc: 'Uniform mid-rise quantizer over ±full scale.', ins: [IN('in', 'x')], out: true,
    params: [{ k: 'bits', label: 'Bits (b)', min: 1, max: 16, def: 4, int: true }, { k: 'fsr', label: 'Full scale (±)', unit: 'V', min: 0.01, max: 100, def: 1 }] },
  // instruments
  { kind: 'dscope', name: 'Oscilloscope', short: 'Oscilloscope', cat: 'inst', sym: 'CH1 / CH2', desc: 'Shows up to two signals against time.', ins: [IN('a', 'CH1'), IN('b', 'CH2', 'l', true)], out: false, params: [] },
  { kind: 'dspec', name: 'Spectrum Analyzer', short: 'Spectrum\nAnalyzer', cat: 'inst', sym: '|X(f)|', desc: 'Amplitude spectrum of the input (Hann window).', ins: [IN('in', 'in')], out: false, params: [] },
  { kind: 'dlog', name: 'Data Logger', short: 'Data\nLogger', cat: 'inst', sym: 'table', desc: 'Records the samples and their statistics (Measurements tab).', ins: [IN('in', 'in')], out: false, params: [] },
]
registerKit(DDEFS, DCATS)
export const FILTER_KINDS = ['fir', 'iir', 'coef']
export const MAIN_KINDS = ['fir', 'iir', 'coef', 'fft', 'sampler', 'quant', 'conv', 'corr', 'dwin']

/* ─────────────────────────── signals ─────────────────────────── */

/** v: samples at rate fs starting at index n0 (sequences and correlation lags); disc = draw as stems; spec = an amplitude spectrum */
export type DSig = { v: number[]; fs: number; n0?: number; disc?: boolean; seq?: boolean; spec?: { f: number[]; a: number[] } }
export type FilterInfo = { id: string; kind: 'fir' | 'iir'; type: string; order: number; fc: number; fc2?: number; win?: string; fs: number; h?: number[]; sections?: { b: number[]; a: number[] }[]; coef?: { b: number[]; a: number[] }; g?: number; poles?: [number, number][]; zeros?: [number, number][]; resp: { f: number[]; mag: number[]; ph: number[] } }
export type DSim = { fs: number; n: number; sig: Record<string, DSig>; filters: Record<string, FilterInfo>; errors: { block?: string; msg: string }[]; warn: string[]; quant: Record<string, { sqnr: number; step: number }> }

const db = (a: number) => 20 * Math.log10(Math.max(a, 1e-12))
export const rmsOf = (a: number[]) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / (a.length || 1))
const sinc = (x: number) => (Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x))
const parseVals = (s: string) => { const v = String(s ?? '').split(/[\s,;]+/).filter(Boolean).map(Number).filter(isFinite).slice(0, 16); return v.length ? v : [1] }

const iirResp = (H: (f: number) => [number, number], fs: number, nf = 512) => {
  const f: number[] = [], mag: number[] = [], ph: number[] = []
  let prev = 0, off = 0
  for (let i = 0; i <= nf; i++) {
    const fi = (i * fs) / 2 / nf, [re, im] = H(fi)
    const a = Math.atan2(im, re)
    if (i) { while (a + off - prev > Math.PI) off -= 2 * Math.PI; while (a + off - prev < -Math.PI) off += 2 * Math.PI }
    prev = a + off
    f.push(fi); mag.push(Math.hypot(re, im)); ph.push(((a + off) * 180) / Math.PI)
  }
  return { f, mag, ph }
}

/** roots of c[0]zⁿ + c[1]zⁿ⁻¹ + … (Durand–Kerner) */
const rootsOf = (c0: number[]): [number, number][] => {
  const c = c0.slice(Math.max(0, c0.findIndex(v => v !== 0))).map((v, _, a) => v / a[0]), n = c.length - 1
  let z = Array.from({ length: n }, (_, k): [number, number] => { const a = (2 * Math.PI * k) / n + 0.4; return [0.9 * Math.cos(a), 0.9 * Math.sin(a)] })
  const mul = (p: [number, number], q: [number, number]): [number, number] => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]]
  for (let it = 0; it < 400; it++) {
    let move = 0
    z = z.map((x, i) => {
      let f: [number, number] = [1, 0], d: [number, number] = [1, 0]
      for (let k = 1; k <= n; k++) { f = mul(f, x); f = [f[0] + c[k], f[1]] }
      z.forEach((y, j) => { if (j !== i) d = mul(d, [x[0] - y[0], x[1] - y[1]]) })
      const m = d[0] * d[0] + d[1] * d[1] || 1e-30, s: [number, number] = [(f[0] * d[0] + f[1] * d[1]) / m, (f[1] * d[0] - f[0] * d[1]) / m]
      move = Math.max(move, Math.hypot(s[0], s[1]))
      return [x[0] - s[0], x[1] - s[1]]
    })
    if (move < 1e-12) break
  }
  return z
}
/** the largest number a fixed-point accumulator holds here: an unstable filter overflows at this value */
const OVERFLOW = 1e6

export const simulate = (g: Graph): DSim => {
  const fs = g.fs || 8000
  const errors: DSim['errors'] = [], warn: string[] = []
  const filters: Record<string, FilterInfo> = {}, quant: DSim['quant'] = {}
  const out = (msg: string): DSim => ({ fs, n: 0, sig: {}, filters, errors: [{ msg }], warn, quant })
  if (!g.blocks.length) return out('The canvas is empty: drag blocks from the Components Library, or press Reference setup.')
  if (!g.blocks.some(b => defOf(b.kind)?.cat === 'src')) return out('Add a signal source (Input Signal, Sine, Square, Noise, Sequence or Test Pattern).')
  // record length: six periods of the slowest tone (at least 256 samples), and at least the FFT length
  const freqs: number[] = []
  for (const b of g.blocks) {
    if (b.kind === 'dtest') { if (num(b, 'a1')) freqs.push(num(b, 'f1')); if (num(b, 'a2')) freqs.push(num(b, 'f2')) }
    if (b.kind === 'dsine' || b.kind === 'dsquare') freqs.push(num(b, 'f'))
  }
  for (const f of freqs) if (f >= fs / 2) warn.push(`A ${fmtEng(f, 'Hz')} component is at or above fs/2 = ${fmtEng(fs / 2, 'Hz')}: it aliases. Raise the sampling frequency.`)
  let n = freqs.length ? Math.ceil((fs * 6) / Math.min(...freqs)) : 512
  for (const b of g.blocks) if (b.kind === 'fft') n = Math.max(n, num(b, 'N'))
  if (n > 16384) { n = 16384; warn.push(`The record is limited to 16384 samples (${fmtEng(n / fs, 's')}).`) }
  n = Math.max(256, n)
  const t = (i: number) => i / fs

  const byId = new Map(g.blocks.map(b => [b.id, b]))
  const sig: Record<string, DSig> = {}
  const state = new Map<string, 1 | 2>()
  const inp = (b: Block, port: string) => { const w = g.wires.find(x => x.to === b.id && x.port === port); return w ? { s: ev(w.from) } : undefined }
  const ev = (id: string): DSig | undefined => {
    if (state.get(id) === 2) return sig[id]
    if (state.get(id) === 1) { errors.push({ block: id, msg: 'Feedback loop: a signal path returns to this block.' }); return undefined }
    const b = byId.get(id)
    if (!b) return undefined
    state.set(id, 1)
    const o = run(b)
    state.set(id, 2)
    if (o) sig[id] = o
    return o
  }
  const run = (b: Block): DSig | undefined => {
    const d = defOf(b.kind)
    const ins: Record<string, DSig | undefined> = {}
    let missing = false, failed = false
    for (const p of d.ins) {
      const r = inp(b, p.id)
      if (!r) { if (!p.optional) { errors.push({ block: b.id, msg: `${d.name}: connect the ${p.label} input.` }); missing = true } continue }
      if (!r.s) failed = true
      ins[p.id] = r.s
    }
    if (b.kind === 'dadd' && !d.ins.some(p => ins[p.id])) { if (!failed) errors.push({ block: b.id, msg: 'Adder: connect at least one input.' }); return undefined }
    if (missing || failed) return undefined
    const err = (m: string) => { errors.push({ block: b.id, msg: `${d.name}: ${m}` }); return undefined }
    const x = ins.in
    if (x?.spec && b.kind !== 'dscope' && b.kind !== 'dspec' && b.kind !== 'dlog') return err('its input is a spectrum (FFT output); connect a time signal.')
    switch (b.kind) {
      case 'dtest': {
        const r = rng(3), f1 = num(b, 'f1'), a1 = num(b, 'a1'), f2 = num(b, 'f2'), a2 = num(b, 'a2'), sd = num(b, 'noise')
        return { v: Array.from({ length: n }, (_, i) => a1 * Math.sin(2 * Math.PI * f1 * t(i)) + a2 * Math.sin(2 * Math.PI * f2 * t(i)) + (sd ? sd * gauss(r) : 0)), fs }
      }
      case 'dsine': { const f = num(b, 'f'), A = num(b, 'A'), ph = (num(b, 'ph') * Math.PI) / 180; return { v: Array.from({ length: n }, (_, i) => A * Math.sin(2 * Math.PI * f * t(i) + ph)), fs } }
      case 'dsquare': { const f = num(b, 'f'), A = num(b, 'A'), du = num(b, 'duty') / 100; return { v: Array.from({ length: n }, (_, i) => { const p = (f * t(i)) % 1; return p < du ? A : -A }), fs } }
      case 'dnoise': { const r = rng(num(b, 'seed') || 5), sd = num(b, 'sd'); return { v: Array.from({ length: n }, () => sd * gauss(r)), fs } }
      case 'dseq': return { v: parseVals(String(b.p.vals)), fs, n0: 0, seq: true, disc: true }
      case 'dpat': { const tp = template(PAT_KEY[num(b, 'pat')] || 'random'); return { v: Array.from({ length: 256 }, (_, i) => tp[i] ?? 0), fs, n0: 0, seq: true, disc: true } }
      case 'fir': {
        const type = FTYPE_KEY[num(b, 'ftype')] || 'lowpass', mavg = type === 'mavg'
        let taps = Math.max(2, Math.round(num(b, 'order')) + 1)
        if (!mavg && (type === 'highpass' || type === 'bandstop') && taps % 2 === 0) { taps += 1; warn.push(`FIR ${FILTER_NAMES[type]}: a linear-phase filter of this type needs an even order, so the order was raised to ${taps - 1}.`) }
        const win = WIN_KEY[num(b, 'win')] || 'hamming'
        const f1 = Math.min(num(b, 'fc'), x!.fs / 2 - 1), f2 = Math.min(Math.max(num(b, 'fc2'), f1 + 1), x!.fs / 2 - 1)
        if (!mavg && num(b, 'fc') >= x!.fs / 2) warn.push(`FIR filter: the cut-off must be below fs/2 = ${fmtEng(x!.fs / 2, 'Hz')}.`)
        const h = mavg ? Array(taps).fill(1 / taps) : firTaps(type, f1, f2, x!.fs, taps, win)
        filters[b.id] = { id: b.id, kind: 'fir', type, order: taps - 1, fc: f1, fc2: type.startsWith('band') ? f2 : undefined, win: mavg ? undefined : win, fs: x!.fs, h, resp: firResponse(h, x!.fs) }
        const v = x!.v.map((_, i) => { let s = 0; for (let k = 0; k < h.length && k <= i; k++) s += h[k] * x!.v[i - k]; return s })
        return { ...x!, v }
      }
      case 'iir': {
        const type = num(b, 'ftype') ? 'highpass' : 'lowpass', fc = Math.min(num(b, 'fc'), x!.fs / 2 * 0.98)
        if (num(b, 'fc') >= x!.fs / 2) warn.push(`IIR filter: the cut-off must be below fs/2 = ${fmtEng(x!.fs / 2, 'Hz')}.`)
        const bw = butterworth(num(b, 'order'), fc, x!.fs, type)
        filters[b.id] = { id: b.id, kind: 'iir', type, order: bw.n, fc, fs: x!.fs, sections: bw.sections, g: bw.g, poles: bw.poles, zeros: bw.zeros, resp: iirResp(bw.H, x!.fs) }
        return { ...x!, v: bw.run(x!.v) }
      }
      case 'coef': {
        const a0 = parseVals(String(b.p.a)), b0 = parseVals(String(b.p.b))
        if (!a0[0]) return err('a₀ must not be 0.')
        const B = b0.map(v => v / a0[0]), A = a0.map(v => v / a0[0]), y: number[] = []
        x!.v.forEach((_, i) => {
          let s = 0
          for (let k = 0; k < B.length && k <= i; k++) s += B[k] * x!.v[i - k]
          for (let k = 1; k < A.length && k <= i; k++) s -= A[k] * y[i - k]
          y.push(Math.max(-OVERFLOW, Math.min(OVERFLOW, s)))
        })
        const poly = (c: number[], w: number): [number, number] => c.reduce<[number, number]>((r, v, k) => [r[0] + v * Math.cos(k * w), r[1] - v * Math.sin(k * w)], [0, 0])
        const H = (f: number): [number, number] => { const w = (2 * Math.PI * f) / x!.fs, p = poly(B, w), q = poly(A, w), m = q[0] ** 2 + q[1] ** 2 || 1e-30; return [(p[0] * q[0] + p[1] * q[1]) / m, (p[1] * q[0] - p[0] * q[1]) / m] }
        filters[b.id] = { id: b.id, kind: 'iir', type: 'custom', order: Math.max(A.length, B.length) - 1, fc: 0, fs: x!.fs, poles: rootsOf(A), zeros: B.some(v => v) ? rootsOf(B) : [], coef: { b: B, a: A }, resp: iirResp(H, x!.fs) }
        return { ...x!, v: y }
      }
      case 'fft': {
        const N = num(b, 'N'), win = WIN_KEY[num(b, 'win')] || 'hann'
        if (x!.v.length < N) warn.push(`FFT: only ${x!.v.length} samples are available for N = ${N}; the rest is zero-padded.`)
        const xs = x!.v.slice(0, N).concat(Array(Math.max(0, N - x!.v.length)).fill(0))
        const sp = ampSpectrum(xs, x!.fs, win)
        return { v: sp.a, fs: x!.fs, spec: sp }
      }
      case 'dwin': { const w = WIN_KEY[num(b, 'win')] || 'hann', L = x!.v.length; return { ...x!, v: x!.v.map((v, i) => v * winAt(w, i, L)) } }
      case 'conv': {
        const a = ins.x!, h = ins.h!
        if (a.v.length * h.v.length > 4e7) return err('the signals are too long to convolve here; use short sequences.')
        const L = a.v.length + h.v.length - 1, v = new Array(L).fill(0)
        for (let i = 0; i < a.v.length; i++) for (let k = 0; k < h.v.length; k++) v[i + k] += a.v[i] * h.v[k]
        return { v, fs: a.fs, n0: (a.n0 ?? 0) + (h.n0 ?? 0), seq: true, disc: a.disc || h.disc || L <= 64 }
      }
      case 'corr': {
        const a = ins.x!, y = ins.y!, N = Math.max(a.v.length, y.v.length)
        if (N * N > 4e7) return err('the signals are too long to correlate here (use up to about 6000 samples).')
        const v: number[] = []
        for (let l = -(N - 1); l <= N - 1; l++) { let s = 0; for (let i = 0; i < a.v.length; i++) { const j = i + l; if (j >= 0 && j < y.v.length) s += a.v[i] * y.v[j] } v.push(s) }
        return { v, fs: a.fs, n0: -(N - 1), seq: true }
      }
      case 'dadd': {
        const list = [ins.a, ins.b, ins.c].filter(Boolean) as DSig[]
        if (list.some(s => s.fs !== list[0].fs)) return err('all inputs must have the same sampling rate.')
        const L = Math.max(...list.map(s => s.v.length))
        return { ...list[0], v: Array.from({ length: L }, (_, i) => list.reduce((s, q) => s + (q.v[i] ?? 0), 0)) }
      }
      case 'dmul': { const a = ins.a!, c = ins.b!; if (a.fs !== c.fs) return err('both inputs must have the same sampling rate.'); return { ...a, v: a.v.map((v, i) => v * (c.v[i] ?? 0)) } }
      case 'dgain': { const k = num(b, 'k'); return { ...x!, v: x!.v.map(v => v * k) } }
      case 'ddelay': { const D = Math.round(num(b, 'D')); return { ...x!, v: x!.v.map((_, i) => (i - D >= 0 ? x!.v[i - D] : 0)) } }
      case 'sampler': {
        if (x!.seq) return err('connect a continuous-time signal (a source), not a sequence.')
        const f2 = num(b, 'fs')
        if (f2 > x!.fs) return err(`the sampling rate must be below the simulation rate (${fmtEng(x!.fs, 'Hz')}).`)
        const m = Math.floor(((x!.v.length - 1) / x!.fs) * f2) + 1
        const v = Array.from({ length: m }, (_, k) => { const p = (k * x!.fs) / f2, i = Math.floor(p), u = p - i; return x!.v[i] * (1 - u) + (x!.v[i + 1] ?? x!.v[i]) * u })
        return { v, fs: f2, disc: true }
      }
      case 'recon': {
        if (!x!.disc || x!.seq) return err('connect the output of a Sampler.')
        const method = num(b, 'method'), L = Math.round((x!.v.length / x!.fs) * fs), Ts = 1 / x!.fs
        const v = Array.from({ length: L }, (_, i) => {
          const tt = i / fs, k = tt / Ts, k0 = Math.floor(k)
          if (method === 0) return x!.v[Math.min(k0, x!.v.length - 1)]
          if (method === 1) { const u = k - k0; return (x!.v[k0] ?? 0) * (1 - u) + (x!.v[k0 + 1] ?? x!.v[k0] ?? 0) * u }
          let s = 0
          for (let j = Math.max(0, k0 - 40); j < Math.min(x!.v.length, k0 + 41); j++) s += x!.v[j] * sinc(k - j)
          return s
        })
        return { v, fs }
      }
      case 'quant': {
        const bits = Math.round(num(b, 'bits')), F = num(b, 'fsr'), Lv = 2 ** bits, step = (2 * F) / Lv
        let clip = false
        const v = x!.v.map(s => { let q = Math.floor(s / step) * step + step / 2; if (q > F - step / 2) { q = F - step / 2; if (s > F) clip = true } if (q < -F + step / 2) { q = -F + step / 2; if (s < -F) clip = true } return q })
        if (clip) warn.push('Quantizer: the input exceeds the full-scale range and is clipped; raise the full scale.')
        const e = v.map((q, i) => q - x!.v[i]), ps = rmsOf(x!.v) ** 2, pe = rmsOf(e) ** 2
        quant[b.id] = { sqnr: 10 * Math.log10(ps / (pe || 1e-30)), step }
        return { ...x!, v }
      }
      default: return undefined
    }
  }
  for (const b of g.blocks) ev(b.id)
  return { fs, n, sig, filters, errors, warn: [...new Set(warn)], quant }
}

/* ─────────────────────────── analysis ─────────────────────────── */

export const WIN_ATTEN: Record<string, number> = { rect: 21, hann: 44, hamming: 53, blackman: 74 }
export const WIN_TRANS: Record<string, number> = { rect: 0.9, hann: 3.1, hamming: 3.3, blackman: 5.5 }

/** measured −3 dB points, stopband attenuation and passband ripple of a filter response */
export const filterMeasure = (fi: FilterInfo) => {
  const { f, mag } = fi.resp
  const c3: number[] = [], c6: number[] = []
  for (let i = 1; i < f.length; i++) for (const [lv, arr] of [[Math.SQRT1_2, c3], [0.5, c6]] as [number, number[]][]) {
    const a = mag[i - 1] - lv, b2 = mag[i] - lv
    if (a * b2 < 0) arr.push(f[i - 1] + ((f[i] - f[i - 1]) * a) / (a - b2))
  }
  const tw = fi.kind === 'fir' && fi.win ? (WIN_TRANS[fi.win] * fi.fs) / (fi.order + 1) : fi.fc
  let stop: number[] = []
  if (fi.type === 'lowpass') stop = mag.filter((_, i) => f[i] >= fi.fc + tw)
  else if (fi.type === 'highpass') stop = mag.filter((_, i) => f[i] <= fi.fc - tw)
  else if (fi.type === 'bandpass') stop = mag.filter((_, i) => f[i] <= fi.fc - tw || f[i] >= (fi.fc2 || fi.fc) + tw)
  else if (fi.type === 'bandstop') { const c = (fi.fc + (fi.fc2 || fi.fc)) / 2, w = ((fi.fc2 || fi.fc) - fi.fc) / 4; stop = mag.filter((_, i) => f[i] >= c - w && f[i] <= c + w) }
  const atten = stop.length ? -db(Math.max(...stop)) : NaN
  const magAt = (fq: number) => { const i = Math.min(f.length - 1, Math.max(0, Math.round((fq / (fi.fs / 2)) * (f.length - 1)))); return mag[i] }
  return { c3, c6, atten, tw, magAt }
}

export const filterName = (fi: FilterInfo) => fi.type === 'custom' ? 'Custom filter (b, a)' : `${fi.kind.toUpperCase()} (${FILTER_NAMES[fi.type] || fi.type})`

/** the block a setup is about: the first filter / FFT / sampler … that has run */
export const mainBlock = (g: Graph, s: DSim | null) => {
  if (!s) return undefined
  for (const k of MAIN_KINDS) { const b = g.blocks.find(x => x.kind === k && s.sig[x.id]); if (b) return b }
  return undefined
}
export const inputOf = (g: Graph, id: string, port = 'in') => g.wires.find(w => w.to === id && w.port === port)?.from

export type Row = { q: string; v: number; unit: string; show: string }
export const analyse = (g: Graph, s: DSim | null) => {
  const rows: Row[] = [], chips: [string, string][] = []
  const row = (q: string, v: number, unit = '') => rows.push({ q, v, unit, show: !isFinite(v) ? '—' : unit === 'dB' ? `${v.toFixed(1)} dB` : unit === '%' ? `${v.toFixed(1)} %` : unit === 'smp' ? `${+v.toFixed(2)} samples` : unit ? fmtEng(v, unit, 3) : String(+v.toFixed(4)) })
  const mb = mainBlock(g, s)
  if (!mb || !s) return { rows, chips, main: mb }
  const fsx = s.sig[inputOf(g, mb.id, mb.kind === 'conv' || mb.kind === 'corr' ? 'x' : 'in') || '']?.fs ?? s.fs
  const tones: number[] = []
  const src = g.blocks.find(b => b.kind === 'dtest')
  if (src) { if (num(src, 'a1')) tones.push(num(src, 'f1')); if (num(src, 'a2')) tones.push(num(src, 'f2')) }
  if (mb.kind === 'coef') {
    const fi = s.filters[mb.id], r = Math.max(0, ...(fi.poles || []).map(p => Math.hypot(p[0], p[1])))
    const peak = s.sig[mb.id].v.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    chips.push(['Filter Type', filterName(fi)], ['Order (N)', String(fi.order)], ['Largest pole radius', r.toFixed(3)], ['Stability', r < 1 - 1e-6 ? 'Stable' : 'UNSTABLE'])
    row('Largest pole radius |p|', r); row('Gain at 0 Hz', db(fi.resp.mag[0]), 'dB'); row('Peak output', peak, 'V')
    tones.forEach(f => row(`Gain at ${fmtEng(f, 'Hz')}`, db(filterMeasure(fi).magAt(f)), 'dB'))
  } else if (mb.kind === 'fir' || mb.kind === 'iir') {
    const fi = s.filters[mb.id], m = filterMeasure(fi)
    chips.push(['Filter Type', filterName(fi)], ['Order (N)', String(fi.order)], ['Cutoff (fc)', fi.type.startsWith('band') ? `${fmtEng(fi.fc, 'Hz')} – ${fmtEng(fi.fc2 || 0, 'Hz')}` : fi.type === 'mavg' ? `M = ${fi.order + 1}` : fmtEng(fi.fc, 'Hz')], ['Sampling (fs)', fmtEng(fi.fs, 'Hz')])
    if (isFinite(m.atten)) chips.push(['Attenuation (Stopband)', `${m.atten > 40 ? '> 40' : m.atten.toFixed(0)} dB${m.atten > 40 ? ` (${m.atten.toFixed(0)})` : ''}`])
    if (fi.kind === 'fir') {
      row('Number of taps (N + 1)', fi.order + 1)
      if (fi.type !== 'mavg') {
        row(`Cut-off fc (−6 dB point${fi.type.startsWith('band') ? ', lower' : ''})`, fi.fc, 'Hz')
        row('Transition width ≈ k·fs/(N+1)', m.tw, 'Hz')
        row(`Stopband attenuation (${WIN_NAMES[fi.win || 'hamming']} ≈ ${WIN_ATTEN[fi.win || 'hamming']} dB)`, m.atten, 'dB')
      } else row('First null fs/M', fi.fs / (fi.order + 1), 'Hz')
      row('Group delay N/2', fi.order / 2, 'smp')
    } else {
      row('−3 dB cut-off', fi.fc, 'Hz'); row('Roll-off 20N dB/decade', 20 * fi.order, 'dB')
      row('Attenuation at 2fc (lowpass) = 10 log(1 + 2^2N)', 10 * Math.log10(1 + 2 ** (2 * fi.order)), 'dB'); row('Number of poles', fi.order)
    }
    tones.forEach(f => row(`Gain at ${fmtEng(f, 'Hz')}`, db(m.magAt(f)), 'dB'))
  } else if (mb.kind === 'fft') {
    const sp = s.sig[mb.id].spec!, N = num(mb, 'N'), win = WIN_KEY[num(mb, 'win')]
    const { peaks } = findPeaks(sp.f, sp.a, 4)
    chips.push(['FFT length (N)', String(N)], ['Window', WIN_NAMES[win]], ['Resolution Δf', fmtEng(fsx / N, 'Hz')], ['Sampling (fs)', fmtEng(fsx, 'Hz')])
    if (peaks[0]) chips.push(['Strongest peak', `${fmtEng(peaks[0].f, 'Hz')} · ${fmtEng(peaks[0].a, 'V')}`])
    row('Frequency resolution Δf = fs/N', fsx / N, 'Hz'); row('Record length N/fs', N / fsx, 's')
    peaks.slice().sort((a, b) => a.f - b.f).forEach((p, i) => { row(`Peak ${i + 1} frequency`, p.f, 'Hz'); row(`Peak ${i + 1} amplitude`, p.a, 'V') })
  } else if (mb.kind === 'sampler') {
    const f2 = num(mb, 'fs'), srcB = g.blocks.find(b => b.kind === 'dsine' || b.kind === 'dsquare' || b.kind === 'dtest')
    const f0 = srcB ? (srcB.kind === 'dtest' ? Math.max(num(srcB, 'f1'), num(srcB, 'f2')) : num(srcB, 'f')) : 0
    const alias = Math.abs(f0 - Math.round(f0 / f2) * f2)
    chips.push(['Signal frequency', fmtEng(f0, 'Hz')], ['Sampling (fs)', fmtEng(f2, 'Hz')], ['Nyquist rate 2fmax', fmtEng(2 * f0, 'Hz')], ['Status', f2 > 2 * f0 ? 'No aliasing' : `Aliasing → ${fmtEng(alias, 'Hz')}`])
    row('Nyquist rate 2fmax', 2 * f0, 'Hz'); row('Sampling interval Ts = 1/fs', 1 / f2, 's'); row('Samples per period fs/f', f2 / (f0 || 1)); row('Apparent (alias) frequency', alias, 'Hz')
    const rc = g.blocks.find(b => b.kind === 'recon' && s.sig[b.id])
    if (rc && srcB && s.sig[srcB.id]) {
      const a = s.sig[srcB.id].v, r = s.sig[rc.id].v, L = Math.min(a.length, r.length), i0 = Math.floor(L * 0.15), i1 = Math.floor(L * 0.85)
      const e = rmsOf(a.slice(i0, i1).map((v, i) => v - r[i0 + i])) / (rmsOf(a.slice(i0, i1)) || 1)
      row('Reconstruction error (RMS, % of signal)', e * 100, '%')
    }
  } else if (mb.kind === 'quant') {
    const bits = num(mb, 'bits'), q = s.quant[mb.id]
    chips.push(['Bits (b)', String(bits)], ['Levels 2ᵇ', String(2 ** bits)], ['Step Δ', fmtEng(q.step, 'V')], ['SQNR (theory)', `${(6.02 * bits + 1.76).toFixed(1)} dB`], ['SQNR (measured)', `${q.sqnr.toFixed(1)} dB`])
    row('Number of levels 2ᵇ', 2 ** bits); row('Step size Δ = 2FS/2ᵇ', q.step, 'V'); row('Max error Δ/2', q.step / 2, 'V'); row('SQNR = 6.02b + 1.76 (full-scale sine)', 6.02 * bits + 1.76, 'dB'); row('SQNR measured', q.sqnr, 'dB')
  } else if (mb.kind === 'conv') {
    const y = s.sig[mb.id].v, xa = s.sig[inputOf(g, mb.id, 'x') || '']?.v || [], ha = s.sig[inputOf(g, mb.id, 'h') || '']?.v || []
    chips.push(['Length of x (L)', String(xa.length)], ['Length of h (M)', String(ha.length)], ['Length of y (L + M − 1)', String(y.length)], ['Σy = Σx·Σh', `${+y.reduce((a, b) => a + b, 0).toFixed(3)}`])
    row('Length of y = L + M − 1', y.length)
    y.slice(0, 12).forEach((v, i) => row(`y[${i + (s.sig[mb.id].n0 || 0)}]`, v))
  } else if (mb.kind === 'corr') {
    const r = s.sig[mb.id], k = r.v.reduce((bi, v, i, a) => (v > a[bi] ? i : bi), 0), lag = k + (r.n0 || 0)
    const D = g.blocks.find(b => b.kind === 'ddelay')
    chips.push(['Peak lag', `${lag} samples`], ['Peak value', (+r.v[k].toFixed(2)).toString()], ['Estimated delay', fmtEng(lag / r.fs, 's')], ...(D ? [['Actual delay', `${num(D, 'D')} samples`] as [string, string]] : []))
    row('Lag of the correlation peak', lag, 'smp'); row('Peak value (≈ signal energy)', r.v[k]); if (D) row('Delay set in the Delay block', num(D, 'D'), 'smp')
  } else if (mb.kind === 'dwin') {
    const w = WIN_KEY[num(mb, 'win')]
    chips.push(['Window', WIN_NAMES[w]], ['Side-lobe level', `−${{ rect: 13, hann: 31, hamming: 43, blackman: 58 }[w]} dB`], ['Sampling (fs)', fmtEng(fsx, 'Hz')])
    row('Highest side lobe (theory)', -({ rect: 13, hann: 31, hamming: 43, blackman: 58 } as Record<string, number>)[w], 'dB')
  }
  return { rows, chips, main: mb }
}

/* ─────────────────────────── reference setups ─────────────────────────── */

type R = [string, string, number, number, Record<string, number | string>?]
const build = (fs: number, bs: R[], ws: [string, string, string?][]): Graph => ({
  fs, blocks: bs.map(([id, kind, x, y, p]) => newBlock(kind, x, y, id, p)),
  wires: ws.map(([from, to, port], i) => ({ id: `w${i + 1}`, from, to, port: port || 'in' })),
})
const filterChain = (fs: number, src: Record<string, number>, kind: string, fp: Record<string, number>) => build(fs,
  [['x', 'dtest', 30, 130, src], ['f', kind, 230, 130, fp], ['sp', 'dspec', 430, 130], ['sc', 'dscope', 430, 270]],
  [['x', 'f'], ['f', 'sc', 'a'], ['x', 'sc', 'b'], ['f', 'sp']])

export const DREFERENCE: Record<string, () => Graph> = {
  'fir-lowpass': () => filterChain(8000, { f1: 300, a1: 1, f2: 2500, a2: 0.5, noise: 0.2 }, 'fir', { ftype: 0, order: 20, fc: 1000, win: 0 }),
  iir: () => filterChain(8000, { f1: 300, a1: 1, f2: 2500, a2: 0.5, noise: 0.2 }, 'iir', { ftype: 0, order: 4, fc: 1000 }),
  fft: () => build(1024, [['x', 'dtest', 30, 130, { f1: 50, a1: 1, f2: 120, a2: 0.5, noise: 0.05 }], ['f', 'fft', 230, 130, { N: 1024, win: 1 }], ['sp', 'dspec', 430, 130], ['sc', 'dscope', 230, 270]],
    [['x', 'f'], ['f', 'sp'], ['x', 'sc', 'a']]),
  sampling: () => build(20000, [['x', 'dsine', 30, 130, { f: 100, A: 1 }], ['s', 'sampler', 230, 130, { fs: 1000 }], ['r', 'recon', 430, 130, { method: 2 }], ['sc', 'dscope', 630, 130]],
    [['x', 's'], ['s', 'r'], ['r', 'sc', 'a'], ['x', 'sc', 'b']]),
  conv: () => build(1000, [['x', 'dseq', 30, 90, { vals: '1, 2, 3, 1' }], ['h', 'dseq', 230, -20, { vals: '1, 1, 1' }], ['c', 'conv', 230, 130], ['lg', 'dlog', 430, 130]],
    [['x', 'c', 'x'], ['h', 'c', 'h'], ['c', 'lg']]),
  corr: () => build(1000, [['s', 'dpat', 30, 60, { pat: 0 }], ['d', 'ddelay', 210, 140, { D: 40 }], ['w', 'dnoise', 210, 260, { sd: 1 }], ['a', 'dadd', 390, 140], ['c', 'corr', 570, 140], ['lg', 'dlog', 750, 140]],
    [['s', 'd'], ['d', 'a', 'a'], ['w', 'a', 'b'], ['s', 'c', 'x'], ['a', 'c', 'y'], ['c', 'lg']]),
  windowing: () => build(1024, [['x', 'dtest', 30, 130, { f1: 102, a1: 1, f2: 140, a2: 0.01, noise: 0 }], ['f', 'fft', 230, 130, { N: 256, win: 3 }], ['sp', 'dspec', 430, 130]], [['x', 'f'], ['f', 'sp']]),
  mavg: () => build(500, [['q', 'dsquare', 30, 60, { f: 5, A: 1 }], ['w', 'dnoise', 30, 200, { sd: 0.3 }], ['a', 'dadd', 210, 130], ['f', 'fir', 390, 130, { ftype: 4, order: 8 }], ['sc', 'dscope', 570, 130]],
    [['q', 'a', 'a'], ['w', 'a', 'b'], ['a', 'f'], ['f', 'sc', 'a'], ['a', 'sc', 'b']]),
  notch: () => filterChain(500, { f1: 5, a1: 1, f2: 50, a2: 0.5, noise: 0.05 }, 'fir', { ftype: 3, order: 100, fc: 40, fc2: 60, win: 0 }),
  quant: () => build(5000, [['x', 'dsine', 30, 130, { f: 47, A: 1 }], ['q', 'quant', 230, 130, { bits: 4, fsr: 1 }], ['sc', 'dscope', 430, 130], ['sp', 'dspec', 430, 270]],
    [['x', 'q'], ['q', 'sc', 'a'], ['x', 'sc', 'b'], ['q', 'sp']]),
}
export const drefFor = (id?: string, mode?: string) => {
  const byMode: Record<string, string> = { filter: 'fir-lowpass', iir: 'iir', fft: 'fft', sampling: 'sampling', conv: 'conv', corr: 'corr', window: 'windowing', quant: 'quant' }
  const k = (id && DREFERENCE[id] ? id : undefined) || (mode && byMode[mode]) || 'fir-lowpass'
  return { key: k, graph: DREFERENCE[k]() }
}
export { blockTitle }
