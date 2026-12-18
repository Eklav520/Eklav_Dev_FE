/* ECE Virtual Labs → Signal Processing Lab maths: FIR / IIR filters, FFT, sampling & reconstruction,
   convolution, correlation, windowing and quantization. Each mode returns what the lab draws plus a summary,
   warnings and equivalent Python / MATLAB code. Runs in the browser. */
import { fmtEng } from './circuit/model'
import { fft, rng, gauss, wave, winAt, firTaps, type Card, type DspParams, type DspMode } from './SignalLab'

export type XFmt = 'Hz' | 'n' | 'lag' | 's' | 'V'
export type Plot =
  | { kind: 'wave'; card: Card; span?: number; unit?: string }
  | { kind: 'spec'; title: string; series: { label: string; color: string; f: number[]; a: number[] }[]; fmax: number; fmin?: number; marks?: { f: number; label: string }[] }
  | { kind: 'line'; title: string; x: number[]; series: { label: string; color: string; y: number[]; width?: number }[]; xfmt: XFmt; yunit?: string; ymin?: number; ymax?: number; xmarks?: { x: number; label: string }[]; ymarks?: { y: number; label: string }[]; xlabel?: string }
  | { kind: 'stem'; title: string; series: { label: string; color: string; x: number[]; y: number[]; hollow?: boolean }[]; xmin: number; xmax: number; xfmt?: XFmt; xmarks?: { x: number; label: string }[]; xlabel?: string; ints?: boolean }
  | { kind: 'pz'; title: string; poles: [number, number][]; zeros: [number, number][] }
  | { kind: 'table'; title: string; head: string[]; rows: string[][] }
export type DOut = {
  diagram: { inp: string; blocks: [string, string][]; out: string; inV?: number[]; outV?: number[] }
  top: Plot[]; row2: Plot[]; extra: Plot[]
  summary: [string, string][]; warn: string[]; formula: string; code: { py: string; m: string }
  conv?: { x: number[]; h: number[]; y: number[] }
}

const IN = '#38bdf8', OUT = '#facc15', ALT = '#e040fb', OK = '#4ade80'
export const WIN_NAMES: Record<string, string> = { rect: 'Rectangular', hann: 'Hann', hamming: 'Hamming', blackman: 'Blackman' }
const WIN_PY: Record<string, string> = { rect: 'np.ones(N)', hann: 'np.hanning(N)', hamming: 'np.hamming(N)', blackman: 'np.blackman(N)' }
const WIN_M: Record<string, string> = { rect: 'rectwin(N)', hann: 'hann(N)', hamming: 'hamming(N)', blackman: 'blackman(N)' }
export const FILTER_NAMES: Record<string, string> = { lowpass: 'Low Pass', highpass: 'High Pass', bandpass: 'Band Pass', bandstop: 'Band Stop', mavg: 'Moving Average' }

const db = (a: number) => 20 * Math.log10(Math.max(a, 1e-12))
const num = (v: number) => String(+v.toPrecision(6))
const rms = (a: number[]) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / (a.length || 1))

/* ── input signal ── */
const sigAt = (p: DspParams, t: number) => p.comps.reduce((s, c) => s + c.a * wave(c.wave, c.f * t + c.ph), 0)
const sampleInput = (p: DspParams, n: number, seed = 3) => { const r = rng(seed); return Array.from({ length: n }, (_, i) => sigAt(p, i / p.fs) + (p.noise ? p.noise * gauss(r) : 0)) }
const pyWave = (w: string, f: number) => (w === 'square' ? `signal.square(2*np.pi*${num(f)}*t)` : w === 'triangle' ? `signal.sawtooth(2*np.pi*${num(f)}*t, 0.5)` : w === 'sawtooth' ? `signal.sawtooth(2*np.pi*${num(f)}*t)` : `np.sin(2*np.pi*${num(f)}*t)`)
const mWave = (w: string, f: number) => (w === 'square' ? `square(2*pi*${num(f)}*t)` : w === 'triangle' ? `sawtooth(2*pi*${num(f)}*t, 0.5)` : w === 'sawtooth' ? `sawtooth(2*pi*${num(f)}*t)` : `sin(2*pi*${num(f)}*t)`)
const pyInput = (p: DspParams, n: number) => [
  `fs = ${num(p.fs)}                      # sampling rate (Hz)`,
  `t = np.arange(${n}) / fs`,
  `x = ${p.comps.map(c => `${num(c.a)}*${pyWave(c.wave, c.f)}`).join(' + ') || '0*t'}`,
  ...(p.noise ? [`x = x + ${num(p.noise)}*np.random.randn(len(t))   # noise`] : []),
].join('\n')
const mInput = (p: DspParams, n: number) => [
  `fs = ${num(p.fs)};                     % sampling rate (Hz)`,
  `t = (0:${n - 1}) / fs;`,
  `x = ${p.comps.map(c => `${num(c.a)}*${mWave(c.wave, c.f)}`).join(' + ') || '0*t'};`,
  ...(p.noise ? [`x = x + ${num(p.noise)}*randn(size(t));   % noise`] : []),
].join('\n')
const inputLen = (p: DspParams) => {
  const fmin = Math.max(1, Math.min(...p.comps.map(c => c.f)))
  return Math.max(64, Math.min(4096, Math.round(Math.max(6 / fmin, 256 / p.fs) * p.fs)))
}

/* ── complex helpers ── */
type C = [number, number]
const cmul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
const cdiv = (a: C, b: C): C => { const d = b[0] * b[0] + b[1] * b[1] || 1e-300; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] }
const cabs = (a: C) => Math.hypot(a[0], a[1])

/** frequency response of an FIR h at nf points 0…fs/2 */
export const firResponse = (h: number[], fs: number, nf = 512) => {
  const f: number[] = [], mag: number[] = [], ph: number[] = []
  let prev = 0, off = 0
  for (let i = 0; i <= nf; i++) {
    const fi = (i * fs) / 2 / nf
    let re = 0, im = 0
    for (let k = 0; k < h.length; k++) { const w = (2 * Math.PI * fi * k) / fs; re += h[k] * Math.cos(w); im -= h[k] * Math.sin(w) }
    let a = Math.atan2(im, re)
    if (i) { while (a + off - prev > Math.PI) off -= 2 * Math.PI; while (a + off - prev < -Math.PI) off += 2 * Math.PI }
    prev = a + off
    f.push(fi); mag.push(Math.hypot(re, im)); ph.push(((a + off) * 180) / Math.PI)
  }
  return { f, mag, ph }
}
export const crossings = (f: number[], mag: number[], level = Math.SQRT1_2) => {
  const out: number[] = []
  for (let i = 1; i < f.length; i++) {
    const a = mag[i - 1] - level, b = mag[i] - level
    if (a === 0 || a * b < 0) out.push(f[i - 1] + ((f[i] - f[i - 1]) * (mag[i - 1] - level)) / (mag[i - 1] - mag[i] || 1))
  }
  return out
}
const dB1 = (v: number) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)
const gainAt = (resp: (f: number) => number, p: DspParams) => p.comps.map(c => [`Gain at ${fmtEng(c.f, 'Hz')}`, `${dB1(db(resp(c.f)))} dB`] as [string, string])

/** amplitude spectrum with a window (single-sided, volts) */
export const ampSpectrum = (x: number[], fs: number, win: string, pad = 1) => {
  const N = x.length
  let M = 1
  while (M < N * pad) M <<= 1
  const re = new Float64Array(M), im = new Float64Array(M)
  let sw = 0
  for (let i = 0; i < N; i++) { const w = winAt(win, i, N); sw += w; re[i] = x[i] * w }
  fft(re, im)
  const f: number[] = [], a: number[] = []
  for (let k = 0; k <= M / 2; k++) { f.push((k * fs) / M); a.push(((k === 0 ? 1 : 2) * Math.hypot(re[k], im[k])) / (sw || 1)) }
  return { f, a }
}

/* ─────────────────────────── FIR filter (incl. moving average) ─────────────────────────── */

const firMode = (p: DspParams): DOut => {
  const warn: string[] = []
  const mavg = p.filter === 'mavg'
  let taps = Math.max(2, Math.round(p.taps))
  if (!mavg && (p.filter === 'highpass' || p.filter === 'bandstop') && taps % 2 === 0) { taps += 1; warn.push(`A linear-phase ${FILTER_NAMES[p.filter].toLowerCase()} FIR needs an even order: order ${taps - 2} was raised to ${taps - 1}.`) }
  const win = p.win || 'hamming'
  const c1 = Math.min(p.cutoff, p.fs / 2 - 1), c2 = Math.min(Math.max(p.cutoff2, c1 + 1), p.fs / 2 - 1)
  const h = mavg ? Array(taps).fill(1 / taps) : firTaps(p.filter, c1, c2, p.fs, taps, win)
  const n = inputLen(p)
  const x = sampleInput(p, n)
  const y = x.map((_, i) => { let s = 0; for (let k = 0; k < h.length && k <= i; k++) s += h[k] * x[i - k]; return s })
  const R = firResponse(h, p.fs)
  const magAt = (f: number) => { let re = 0, im = 0; h.forEach((v, k) => { re += v * Math.cos((2 * Math.PI * f * k) / p.fs); im -= v * Math.sin((2 * Math.PI * f * k) / p.fs) }); return Math.hypot(re, im) }
  const cr = crossings(R.f, R.mag)
  const si = ampSpectrum(x, p.fs, 'hann'), so = ampSpectrum(y.slice(taps), p.fs, 'hann')
  const name = mavg ? 'Moving Average' : `FIR ${FILTER_NAMES[p.filter] || p.filter}`
  const cuts = mavg ? [] : p.filter.startsWith('band') ? [c1, c2] : [c1]
  const summary: [string, string][] = [
    ['Filter', `${name}${mavg ? '' : ` · ${WIN_NAMES[win]} window`}`], ['Order N / taps', `${taps - 1} / ${taps}`],
    ...(mavg ? [['First null fs / M', fmtEng(p.fs / taps, 'Hz')] as [string, string]] : [[cuts.length > 1 ? 'Cut-offs (−6 dB points)' : 'Cut-off (−6 dB point)', cuts.map(c => fmtEng(c, 'Hz')).join(' – ')] as [string, string]]),
    ['−3 dB measured at', cr.length ? cr.slice(0, 3).map(v => fmtEng(v, 'Hz')).join(', ') : '—'],
    ...gainAt(magAt, p),
    ['Group delay (N/2)', `${((taps - 1) / 2).toFixed(1)} samples (${fmtEng((taps - 1) / 2 / p.fs, 's')})`],
    ['Input / output RMS', `${fmtEng(rms(x), 'V')} / ${fmtEng(rms(y.slice(taps)), 'V')}`],
  ]
  if (mavg && p.noise) summary.push(['Noise reduction (theory √M)', `${Math.sqrt(taps).toFixed(2)} ×`])
  if (p.comps.some(c => c.f >= p.fs / 2)) warn.push('An input component is at or above fs/2 and aliases; raise the sampling rate.')
  const py = [
    'import numpy as np', 'from scipy import signal', 'import matplotlib.pyplot as plt', '', pyInput(p, n), '',
    mavg ? `h = np.ones(${taps}) / ${taps}                 # moving average, M = ${taps}`
      : `h = signal.firwin(${taps}, ${cuts.length > 1 ? `[${num(c1)}, ${num(c2)}]` : num(c1)}, window='${win === 'rect' ? 'boxcar' : win}'${p.filter === 'highpass' ? ", pass_zero='highpass'" : p.filter === 'bandpass' ? ", pass_zero='bandpass'" : p.filter === 'bandstop' ? ", pass_zero='bandstop'" : ''}, fs=fs)   # order ${taps - 1}`,
    'y = signal.lfilter(h, 1, x)', '', 'w, H = signal.freqz(h, worN=1024, fs=fs)',
    "plt.subplot(2, 1, 1); plt.plot(t, x, t, y); plt.xlabel('t (s)'); plt.legend(['x[n]', 'y[n]'])",
    "plt.subplot(2, 1, 2); plt.plot(w, 20*np.log10(np.abs(H))); plt.xlabel('f (Hz)'); plt.ylabel('|H| (dB)')", 'plt.show()',
  ].join('\n')
  const mtype = { lowpass: 'low', highpass: 'high', bandpass: 'bandpass', bandstop: 'stop' }[p.filter] || 'low'
  const m = [
    mInput(p, n), '',
    mavg ? `h = ones(1, ${taps}) / ${taps};            % moving average, M = ${taps}`
      : `h = fir1(${taps - 1}, ${cuts.length > 1 ? `[${num(c1)} ${num(c2)}]` : num(c1)}/(fs/2), '${mtype}', ${WIN_M[win].replace('N', String(taps))});   % order ${taps - 1}`,
    'y = filter(h, 1, x);', '',
    "subplot(2,1,1); plot(t, x, t, y); xlabel('t (s)'); legend('x[n]', 'y[n]');",
    'subplot(2,1,2); [H, f] = freqz(h, 1, 1024, fs); plot(f, 20*log10(abs(H)));', "xlabel('f (Hz)'); ylabel('|H| (dB)');",
  ].join('\n')
  return {
    diagram: { inp: 'x[n]', blocks: [[mavg ? 'Moving Average' : 'FIR Filter', mavg ? `M = ${taps}` : '(h[n])']], out: 'y[n]', inV: x, outV: y },
    top: [{ kind: 'wave', card: { title: 'Input Signal x[n]', traces: [{ values: x, color: IN }] }, span: n / p.fs }, { kind: 'wave', card: { title: 'Filtered Signal y[n]', traces: [{ values: y, color: OUT }] }, span: n / p.fs }],
    row2: [
      { kind: 'line', title: 'Frequency response |H(f)|', x: R.f, series: [{ label: '|H| dB', color: OK, y: R.mag.map(db) }], xfmt: 'Hz', yunit: 'dB', ymin: -100, ymax: 5, xmarks: cuts.map((c, i) => ({ x: c, label: cuts.length > 1 ? `fc${i + 1}` : 'fc' })), ymarks: [{ y: -3, label: '−3 dB' }], xlabel: 'Frequency' },
      { kind: 'spec', title: 'Spectrum: input vs output', series: [{ label: 'Input |X(f)|', color: IN, ...si }, { label: 'Output |Y(f)|', color: OUT, ...so }], fmax: p.fs / 2, marks: cuts.map((c, i) => ({ f: c, label: cuts.length > 1 ? `fc${i + 1}` : 'fc' })) },
    ],
    extra: [
      { kind: 'stem', title: 'Impulse response h[n]', series: [{ label: 'h[n]', color: OK, x: h.map((_, i) => i), y: h }], xmin: 0, xmax: h.length - 1, xlabel: 'n' },
      { kind: 'line', title: 'Phase response (unwrapped)', x: R.f, series: [{ label: 'phase', color: ALT, y: R.ph }], xfmt: 'Hz', yunit: '°', xlabel: 'Frequency' },
    ],
    summary, warn,
    formula: mavg ? 'y[n] = (1/M) Σ x[n − k],  k = 0 … M−1' : `y[n] = Σ h[k] x[n − k],  h = windowed sinc (${WIN_NAMES[win]})`,
    code: { py, m },
  }
}

/* ─────────────────────────── IIR Butterworth ─────────────────────────── */

export const butterworth = (order: number, fc: number, fs: number, type: string) => {
  const n = Math.max(1, Math.min(10, Math.round(order)))
  const Wc = 2 * fs * Math.tan((Math.PI * Math.min(fc, fs / 2 * 0.999)) / fs) // pre-warped
  const poles: C[] = []
  for (let k = 1; k <= n; k++) {
    const th = (Math.PI * (2 * k + n - 1)) / (2 * n)
    const s: C = [Wc * Math.cos(th), Wc * Math.sin(th)]
    poles.push(cdiv([2 * fs + s[0], s[1]], [2 * fs - s[0], -s[1]])) // bilinear transform
  }
  const zr = type === 'highpass' ? 1 : -1
  const sections: { b: number[]; a: number[] }[] = []
  for (const p of poles) {
    if (p[1] > 1e-9) sections.push({ b: [1, -2 * zr, 1], a: [1, -2 * p[0], p[0] * p[0] + p[1] * p[1]] })
    else if (Math.abs(p[1]) <= 1e-9) sections.push({ b: [1, -zr, 0], a: [1, -p[0], 0] })
  }
  const evalAt = (z: C) => sections.reduce<C>((acc, s) => {
    const zi = cdiv([1, 0], z), zi2 = cmul(zi, zi)
    const nu: C = [s.b[0] + s.b[1] * zi[0] + s.b[2] * zi2[0], s.b[1] * zi[1] + s.b[2] * zi2[1]]
    const de: C = [s.a[0] + s.a[1] * zi[0] + s.a[2] * zi2[0], s.a[1] * zi[1] + s.a[2] * zi2[1]]
    return cmul(acc, cdiv(nu, de))
  }, [1, 0])
  const g = 1 / (cabs(evalAt([type === 'highpass' ? -1 : 1, 0])) || 1)
  const H = (f: number) => { const w = (2 * Math.PI * f) / fs; const v = evalAt([Math.cos(w), Math.sin(w)]); return [v[0] * g, v[1] * g] as C }
  const run = (x: number[]) => {
    let y = x.map(v => v * g)
    for (const s of sections) {
      let s1 = 0, s2 = 0
      y = y.map(v => { const o = s.b[0] * v + s1; s1 = s.b[1] * v - s.a[1] * o + s2; s2 = s.b[2] * v - s.a[2] * o; return o })
    }
    return y
  }
  return { n, poles: poles.map(p => [p[0], p[1]] as [number, number]), zeros: Array.from({ length: n }, () => [zr, 0] as [number, number]), sections, g, H, run }
}

const iirMode = (p: DspParams): DOut => {
  const type = p.iirType === 'highpass' ? 'highpass' : 'lowpass'
  const fc = Math.min(p.cutoff, p.fs / 2 - 1)
  const B = butterworth(p.order ?? 4, fc, p.fs, type)
  const n = inputLen(p)
  const x = sampleInput(p, n), y = B.run(x)
  const f: number[] = [], mag: number[] = [], ph: number[] = []
  let prev = 0, off = 0
  for (let i = 0; i <= 512; i++) {
    const fi = (i * p.fs) / 2 / 512, h = B.H(fi)
    let a = Math.atan2(h[1], h[0])
    if (i) { while (a + off - prev > Math.PI) off -= 2 * Math.PI; while (a + off - prev < -Math.PI) off += 2 * Math.PI }
    prev = a + off
    f.push(fi); mag.push(cabs(h)); ph.push(((a + off) * 180) / Math.PI)
  }
  const cr = crossings(f, mag)
  const pmax = Math.max(...B.poles.map(q => Math.hypot(q[0], q[1])))
  const warn: string[] = []
  if (pmax >= 1) warn.push('A pole is on or outside the unit circle: the filter is unstable.')
  else if (pmax > 0.995) warn.push('Poles are very close to the unit circle: the filter rings for a long time and is sensitive to rounding.')
  const si = ampSpectrum(x, p.fs, 'hann'), so = ampSpectrum(y.slice(Math.floor(n / 4)), p.fs, 'hann')
  const summary: [string, string][] = [
    ['Filter', `Butterworth ${type === 'highpass' ? 'High Pass' : 'Low Pass'} (bilinear, pre-warped)`], ['Order', String(B.n)], ['Cut-off fc', fmtEng(fc, 'Hz')],
    ['−3 dB measured at', cr.length ? cr.map(v => fmtEng(v, 'Hz')).join(', ') : '—'],
    ...gainAt(fq => cabs(B.H(fq)), p),
    [`Attenuation at ${type === 'highpass' ? 'fc / 2' : '2 fc'}`, `${db(cabs(B.H(type === 'highpass' ? fc / 2 : Math.min(2 * fc, p.fs / 2 * 0.999)))).toFixed(1)} dB (theory ≈ −${(6.02 * B.n).toFixed(0)} dB/octave)`],
    ['Largest pole radius', `${pmax.toFixed(4)} (${pmax < 1 ? 'stable' : 'unstable'})`],
    ['Coefficients', `${B.sections.length} second-order section${B.sections.length > 1 ? 's' : ''} · ${2 * B.n + 1} multiplies vs ${B.n * 8}+ taps for a similar FIR`],
  ]
  const py = [
    'import numpy as np', 'from scipy import signal', 'import matplotlib.pyplot as plt', '', pyInput(p, n), '',
    `sos = signal.butter(${B.n}, ${num(fc)}, btype='${type === 'highpass' ? 'high' : 'low'}', fs=fs, output='sos')`, 'y = signal.sosfilt(sos, x)', '',
    'w, H = signal.sosfreqz(sos, worN=1024, fs=fs)', `z, p, k = signal.butter(${B.n}, ${num(fc)}, btype='${type === 'highpass' ? 'high' : 'low'}', fs=fs, output='zpk')`,
    "plt.subplot(2, 1, 1); plt.plot(t, x, t, y); plt.legend(['x[n]', 'y[n]'])",
    "plt.subplot(2, 1, 2); plt.plot(w, 20*np.log10(np.abs(H))); plt.ylabel('|H| (dB)')", 'print("poles:", p)', 'plt.show()',
  ].join('\n')
  const m = [
    mInput(p, n), '', `[b, a] = butter(${B.n}, ${num(fc)}/(fs/2), '${type === 'highpass' ? 'high' : 'low'}');`, 'y = filter(b, a, x);', '',
    "subplot(2,1,1); plot(t, x, t, y); legend('x[n]', 'y[n]');", 'subplot(2,1,2); [H, f] = freqz(b, a, 1024, fs); plot(f, 20*log10(abs(H)));', 'figure; zplane(b, a);',
  ].join('\n')
  return {
    diagram: { inp: 'x[n]', blocks: [['IIR Filter', `Butterworth N = ${B.n}`]], out: 'y[n]', inV: x, outV: y },
    top: [{ kind: 'wave', card: { title: 'Input Signal x[n]', traces: [{ values: x, color: IN }] }, span: n / p.fs }, { kind: 'wave', card: { title: 'Filtered Signal y[n]', traces: [{ values: y, color: OUT }] }, span: n / p.fs }],
    row2: [
      { kind: 'line', title: 'Magnitude response |H(f)|', x: f, series: [{ label: '|H| dB', color: OK, y: mag.map(db) }], xfmt: 'Hz', yunit: 'dB', ymin: -100, ymax: 5, xmarks: [{ x: fc, label: 'fc' }], ymarks: [{ y: -3, label: '−3 dB' }], xlabel: 'Frequency' },
      { kind: 'pz', title: 'Pole–zero plot', poles: B.poles, zeros: B.zeros },
    ],
    extra: [
      { kind: 'line', title: 'Phase response (unwrapped)', x: f, series: [{ label: 'phase', color: ALT, y: ph }], xfmt: 'Hz', yunit: '°', xlabel: 'Frequency' },
      { kind: 'spec', title: 'Spectrum: input vs output', series: [{ label: 'Input |X(f)|', color: IN, ...si }, { label: 'Output |Y(f)|', color: OUT, ...so }], fmax: p.fs / 2, marks: [{ f: fc, label: 'fc' }] },
      { kind: 'table', title: 'Second-order sections (b0 b1 b2 / a0 a1 a2)', head: ['Section', 'b', 'a'], rows: B.sections.map((s, i) => [String(i + 1), s.b.map(v => v.toFixed(4)).join('  '), s.a.map(v => v.toFixed(4)).join('  ')]).concat([['gain', B.g.toExponential(4), '']]) },
    ],
    summary, warn, formula: '|H(jΩ)|² = 1 / (1 + (Ω/Ωc)^(2N)),  s = 2fs (z − 1)/(z + 1)', code: { py, m },
  }
}

/* ─────────────────────────── FFT & spectrum ─────────────────────────── */

export const findPeaks = (f: number[], a: number[], maxN = 6) => {
  const L = a.map(db)
  const sorted = [...L].sort((x, y) => x - y), floor = sorted[Math.floor(sorted.length / 2)], top = Math.max(...L)
  const pk: { f: number; a: number }[] = []
  for (let k = 1; k < a.length - 1; k++) {
    if (L[k] > L[k - 1] && L[k] >= L[k + 1] && L[k] > top - 60 && L[k] > floor + 15) {
      const al = L[k - 1], be = L[k], ga = L[k + 1], den = al - 2 * be + ga
      const d = den ? (0.5 * (al - ga)) / den : 0
      pk.push({ f: f[k] + d * (f[1] - f[0]), a: Math.pow(10, (be - 0.25 * (al - ga) * d) / 20) })
    }
  }
  return { peaks: pk.sort((x, y) => y.a - x.a).slice(0, maxN), floor }
}

const fftMode = (p: DspParams): DOut => {
  const N = Math.max(16, Math.min(8192, p.nfft || 1024)), win = p.win || 'hann'
  const x = sampleInput(p, N)
  const S = ampSpectrum(x, p.fs, win)
  const { peaks, floor } = findPeaks(S.f, S.a)
  const df = p.fs / N
  const warn: string[] = []
  if (p.comps.some(c => c.f >= p.fs / 2)) warn.push('A component is at or above fs/2: it aliases to a lower frequency.')
  const close = p.comps.some((c, i) => p.comps.some((d, j) => j > i && Math.abs(c.f - d.f) < 2 * df))
  if (close) warn.push(`Two components are closer than 2Δf (${fmtEng(2 * df, 'Hz')}): increase N to resolve them.`)
  const summary: [string, string][] = [
    ['FFT size N', String(N)], ['Window', WIN_NAMES[win]], ['Resolution Δf = fs / N', fmtEng(df, 'Hz')], ['Record length N / fs', fmtEng(N / p.fs, 's')],
    ...peaks.slice(0, 4).map((q, i) => [`Peak ${i + 1}`, `${fmtEng(q.f, 'Hz', 4)} · ${fmtEng(q.a, 'V')}`] as [string, string]),
    ['Noise floor (median)', `${floor.toFixed(1)} dBV`],
  ]
  const py = [
    'import numpy as np', 'from scipy import signal', 'import matplotlib.pyplot as plt', '', `N = ${N}`, pyInput(p, N).replace(`np.arange(${N})`, 'np.arange(N)'), '',
    `w = ${WIN_PY[win]}`, 'X = np.fft.rfft(x * w)', 'A = 2 * np.abs(X) / np.sum(w)          # amplitude (V)', 'f = np.fft.rfftfreq(N, 1/fs)', '',
    "plt.plot(f, 20*np.log10(A + 1e-12)); plt.xlabel('f (Hz)'); plt.ylabel('dBV'); plt.show()", 'k = np.argmax(A[1:]) + 1', 'print("strongest peak:", f[k], "Hz", A[k], "V")',
  ].join('\n')
  const m = [
    `N = ${N};`, mInput(p, N).replace(`(0:${N - 1})`, '(0:N-1)'), '', `w = ${WIN_M[win]};`, 'X = fft(x(:) .* w);', 'A = 2*abs(X(1:N/2+1)) / sum(w);        % amplitude (V)', 'f = (0:N/2) * fs / N;', '',
    "plot(f, 20*log10(A + 1e-12)); xlabel('f (Hz)'); ylabel('dBV');", '[~, k] = max(A(2:end)); fprintf("peak %.2f Hz, %.3f V\\n", f(k+1), A(k+1));',
  ].join('\n')
  return {
    diagram: { inp: 'x[n]', blocks: [['Window', WIN_NAMES[win]], ['FFT', `N = ${N}`]], out: 'X[k]', inV: x, outV: S.a.slice(0, Math.min(S.a.length, 400)) },
    top: [
      { kind: 'wave', card: { title: 'Input Signal x[n]', traces: [{ values: x, color: IN }] }, span: N / p.fs },
      { kind: 'spec', title: 'Magnitude spectrum |X(f)|', series: [{ label: '|X|', color: OUT, ...S }], fmax: p.fs / 2, marks: peaks.slice(0, 3).map((q, i) => ({ f: q.f, label: `P${i + 1}` })) },
    ],
    row2: [{ kind: 'line', title: 'Spectrum in dB', x: S.f, series: [{ label: 'dBV', color: OUT, y: S.a.map(db) }], xfmt: 'Hz', yunit: 'dBV', ymin: Math.max(-140, Math.floor(floor - 20)), ymax: Math.ceil(db(Math.max(...S.a)) + 6), xlabel: 'Frequency' }],
    extra: [{ kind: 'table', title: 'Detected peaks (parabolic interpolation)', head: ['#', 'Frequency', 'Amplitude', 'Level'], rows: peaks.map((q, i) => [String(i + 1), fmtEng(q.f, 'Hz', 4), fmtEng(q.a, 'V'), `${db(q.a).toFixed(1)} dBV`]) }],
    summary, warn, formula: 'X[k] = Σ x[n] w[n] e^(−j2πkn/N),  f_k = k · fs / N', code: { py, m },
  }
}

/* ─────────────────────────── sampling & reconstruction ─────────────────────────── */

const samplingMode = (p: DspParams): DOut => {
  const fs = p.fs, T = 1 / fs
  const comps = p.comps.map(c => ({ ...c, wave: 'sine' }))
  const fmin = Math.max(0.1, Math.min(...comps.map(c => c.f))), fmax = Math.max(...comps.map(c => c.f))
  const analog = (t: number) => comps.reduce((s, c) => s + c.a * Math.sin(2 * Math.PI * (c.f * t + c.ph)), 0)
  const dur = Math.min(3 / fmin, 120 * T)
  const G = 1200
  const tg = Array.from({ length: G }, (_, i) => (i * dur) / (G - 1))
  const Ns = Math.floor(dur * fs) + 1
  const r = rng(5)
  const xs = Array.from({ length: Ns }, (_, i) => analog(i * T) + (p.noise ? p.noise * gauss(r) : 0))
  const xa = tg.map(analog)
  const dots = tg.map(() => NaN)
  for (let i = 0; i < Ns; i++) { const g = Math.round(((i * T) / dur) * (G - 1)); if (g < G) dots[g] = xs[i] }
  const sinc = (v: number) => (Math.abs(v) < 1e-12 ? 1 : Math.sin(Math.PI * v) / (Math.PI * v))
  const zoh = p.recon === 'zoh'
  const xr = tg.map(t => {
    if (zoh) return xs[Math.min(Ns - 1, Math.floor(t / T + 1e-9))]
    let s = 0
    for (let n = -60; n < Ns + 60; n++) s += (n >= 0 && n < Ns ? xs[n] : analog(n * T)) * sinc((t - n * T) / T)
    return s
  })
  const a0 = Math.floor(G * 0.2), a1 = Math.floor(G * 0.8)
  const err = rms(xr.slice(a0, a1).map((v, i) => v - xa[a0 + i])) / (rms(xa.slice(a0, a1)) || 1)
  const alias = (f: number) => Math.abs(f - fs * Math.round(f / fs))
  const warn: string[] = []
  const rows: [string, string][] = comps.map(c => [`${fmtEng(c.f, 'Hz')} component`, c.f < fs / 2 ? 'below fs/2: recovered' : `ALIASES to ${fmtEng(alias(c.f), 'Hz')}`])
  comps.filter(c => c.f >= fs / 2).forEach(c => warn.push(`Aliasing: ${fmtEng(c.f, 'Hz')} is above fs/2 = ${fmtEng(fs / 2, 'Hz')} and appears at ${fmtEng(alias(c.f), 'Hz')}. Sample at more than ${fmtEng(2 * c.f, 'Hz')}.`))
  const xmaxF = Math.max(3.2 * fs, 1.2 * fmax)
  const orig = { x: comps.map(c => c.f), y: comps.map(c => c.a) }
  const rep: { x: number[]; y: number[] } = { x: [], y: [] }
  for (const c of comps) for (let k = 1; k <= 4; k++) for (const fi of [k * fs - c.f, k * fs + c.f]) if (fi > 0 && fi <= xmaxF && Math.abs(fi - c.f) > 1e-9) { rep.x.push(fi); rep.y.push(c.a) }
  const al = { x: comps.filter(c => c.f >= fs / 2).map(c => alias(c.f)), y: comps.filter(c => c.f >= fs / 2).map(c => c.a) }
  const summary: [string, string][] = [
    ['Sampling rate fs', fmtEng(fs, 'Hz')], ['Nyquist frequency fs/2', fmtEng(fs / 2, 'Hz')], ['Highest component', fmtEng(fmax, 'Hz')], ['Minimum fs (2 fmax)', fmtEng(2 * fmax, 'Hz')],
    ...rows, ['Reconstruction', zoh ? 'Zero-order hold (staircase)' : 'Ideal sinc interpolation'], ['Reconstruction error (RMS)', `${(100 * err).toFixed(1)} %`],
  ]
  const py = [
    'import numpy as np', 'import matplotlib.pyplot as plt', '', `fs = ${num(fs)}; Ts = 1/fs`,
    `x_t = lambda t: ${comps.map(c => `${num(c.a)}*np.sin(2*np.pi*${num(c.f)}*t)`).join(' + ')}`, `t = np.linspace(0, ${num(dur)}, 1200)   # "analog" time`,
    'n = np.arange(int(t[-1]/Ts) + 1); xs = x_t(n*Ts)      # samples', '',
    zoh ? 'xr = xs[np.minimum((t/Ts).astype(int), len(xs)-1)]     # zero-order hold' : 'xr = np.array([np.sum(xs * np.sinc((ti - n*Ts)/Ts)) for ti in t])   # sinc interpolation', '',
    "plt.plot(t, x_t(t), label='x(t)'); plt.stem(n*Ts, xs, 'C1', label='x[n]'); plt.plot(t, xr, 'C2--', label='reconstructed')", 'plt.legend(); plt.show()',
  ].join('\n')
  const m = [
    `fs = ${num(fs)}; Ts = 1/fs;`, `xt = @(t) ${comps.map(c => `${num(c.a)}*sin(2*pi*${num(c.f)}*t)`).join(' + ')};`, `t = linspace(0, ${num(dur)}, 1200);`,
    'n = 0:floor(t(end)/Ts); xs = xt(n*Ts);', '',
    zoh ? 'xr = xs(min(floor(t/Ts)+1, numel(xs)));          % zero-order hold' : "xr = xs * sinc((t - n.'*Ts)/Ts);                 % sinc interpolation", '',
    "plot(t, xt(t)); hold on; stem(n*Ts, xs); plot(t, xr, '--'); legend('x(t)', 'x[n]', 'reconstructed');",
  ].join('\n')
  return {
    diagram: { inp: 'x(t)', blocks: [['Sampler', `fs = ${fmtEng(fs, 'Hz')}`], [zoh ? 'Zero-order Hold' : 'Ideal LPF', zoh ? 'staircase' : 'sinc interpolation']], out: 'x̂(t)', inV: xa, outV: xr },
    top: [
      { kind: 'wave', card: { title: 'x(t) and samples x[n]', traces: [{ values: xa, color: IN, label: 'x(t)' }, { values: dots, color: OUT, label: 'x[n]', dots: true }] }, span: dur },
      { kind: 'wave', card: { title: 'Reconstructed x̂(t)', traces: [{ values: xa, color: '#64748b', label: 'x(t)', dim: true }, { values: xr, color: OK, label: 'x̂(t)' }] }, span: dur },
    ],
    row2: [{ kind: 'stem', title: 'Spectrum of the sampled signal (replicas at k·fs ± f)', series: [{ label: 'x(t)', color: IN, ...orig }, { label: 'replicas', color: '#64748b', hollow: true, ...rep }, ...(al.x.length ? [{ label: 'alias seen', color: '#ef4444', ...al }] : [])], xmin: 0, xmax: xmaxF, xfmt: 'Hz', ints: false, xmarks: [{ x: fs / 2, label: 'fs/2' }, { x: fs, label: 'fs' }, { x: 2 * fs, label: '2fs' }], xlabel: 'Frequency' }],
    extra: [], summary, warn, formula: 'x[n] = x(nTs);  x̂(t) = Σ x[n] sinc((t − nTs)/Ts)  (fs > 2 fmax)', code: { py, m },
  }
}

/* ─────────────────────────── convolution ─────────────────────────── */

export const parseSeq = (s: string | undefined, fb: number[]) => {
  const v = String(s ?? '').split(/[\s,;]+/).filter(Boolean).map(Number).filter(isFinite).slice(0, 16)
  return v.length ? v : fb
}
const convMode = (p: DspParams): DOut => {
  const x = parseSeq(p.xseq, [1, 2, 3, 1]), h = parseSeq(p.hseq, [1, 1, 1])
  const y = Array.from({ length: x.length + h.length - 1 }, (_, n) => { let s = 0; for (let k = 0; k < x.length; k++) if (n - k >= 0 && n - k < h.length) s += x[k] * h[n - k]; return s })
  const sx = x.reduce((a, b) => a + b, 0), sh = h.reduce((a, b) => a + b, 0)
  const summary: [string, string][] = [
    ['x[n]', `[${x.join(', ')}]  (L = ${x.length})`], ['h[n]', `[${h.join(', ')}]  (M = ${h.length})`], ['y[n] = x[n] ∗ h[n]', `[${y.map(v => +v.toFixed(4)).join(', ')}]`],
    ['Length of y', `L + M − 1 = ${y.length}`], ['Check Σy = Σx · Σh', `${+y.reduce((a, b) => a + b, 0).toFixed(4)} = ${+sx.toFixed(4)} × ${+sh.toFixed(4)}`],
  ]
  const py = ['import numpy as np', 'import matplotlib.pyplot as plt', '', `x = np.array([${x.join(', ')}])`, `h = np.array([${h.join(', ')}])`, 'y = np.convolve(x, h)', 'print("y =", y)', '', 'plt.stem(np.arange(len(y)), y); plt.xlabel("n"); plt.ylabel("y[n]"); plt.show()'].join('\n')
  const m = [`x = [${x.join(' ')}];`, `h = [${h.join(' ')}];`, 'y = conv(x, h)', '', "stem(0:length(y)-1, y); xlabel('n'); ylabel('y[n]');"].join('\n')
  return {
    diagram: { inp: 'x[n]', blocks: [['LTI System', 'h[n]']], out: 'y[n]', inV: x, outV: y },
    top: [], row2: [], extra: [], summary, warn: [], formula: 'y[n] = Σ x[k] h[n − k]', code: { py, m }, conv: { x, h, y },
  }
}

/* ─────────────────────────── correlation ─────────────────────────── */

const CORR_SIGS: Record<string, string> = { random: 'PN sequence (63)', chirp: 'Chirp (64)', pulse: 'Rectangular pulse (20)', sine: 'Sine burst (64)' }
export const template = (sig: string) => {
  if (sig === 'pulse') return Array(20).fill(1)
  if (sig === 'chirp') return Array.from({ length: 64 }, (_, n) => Math.sin(2 * Math.PI * (0.02 * n + (0.5 * (0.3 - 0.02) * n * n) / 64)))
  if (sig === 'sine') return Array.from({ length: 64 }, (_, n) => Math.sin((2 * Math.PI * n) / 16))
  let reg = 0b100001 // 6-bit LFSR, x^6 + x^5 + 1 → 63-chip m-sequence
  return Array.from({ length: 63 }, () => { const b = ((reg >> 5) ^ (reg >> 4)) & 1; reg = ((reg << 1) | b) & 63; return b ? 1 : -1 })
}
const corrMode = (p: DspParams): DOut => {
  const N = 256, sig = p.sig || 'random', tpl = template(sig)
  const D = Math.max(0, Math.min(N - tpl.length, Math.round(p.delay ?? 40)))
  const auto = !!p.auto
  const r = rng(11)
  const x = Array.from({ length: N }, (_, n) => (n < tpl.length ? tpl[n] : 0))
  const y = Array.from({ length: N }, (_, n) => (auto ? x[n] : n - D >= 0 && n - D < tpl.length ? tpl[n - D] : 0) + (p.noise ? p.noise * gauss(r) : 0))
  const lags: number[] = [], rv: number[] = []
  for (let l = -(N - 1); l <= N - 1; l++) { let s = 0; for (let n = 0; n < N; n++) { const j = n + l; if (j >= 0 && j < N) s += x[n] * y[j] } lags.push(l); rv.push(s) }
  let im = 0
  rv.forEach((v, i) => { if (v > rv[im]) im = i })
  const est = lags[im]
  const px = tpl.reduce((a, b) => a + b * b, 0) / tpl.length
  const side = Math.max(...rv.filter((_, i) => Math.abs(lags[i] - est) > Math.max(3, sig === 'pulse' ? 20 : 2)).map(Math.abs))
  const summary: [string, string][] = [
    ['Signal', CORR_SIGS[sig]], ['Mode', auto ? 'Autocorrelation r_xx[l]' : 'Cross-correlation r_xy[l]'],
    ...(auto ? [] : [['True delay D', `${D} samples`] as [string, string]]), ['Peak at lag', `${est}`], ...(auto ? [] : [['Delay detected', est === D ? 'Yes ✓' : `No (error ${est - D} samples)`] as [string, string]]),
    ['Peak value', rv[im].toFixed(2)], ['Peak-to-side-lobe ratio', `${db(rv[im] / (side || 1e-9)).toFixed(1)} dB`],
    ...(p.noise ? [['SNR per sample', `${(10 * Math.log10(px / (p.noise * p.noise))).toFixed(1)} dB`] as [string, string]] : []),
  ]
  const warn = !auto && est !== D ? ['The correlation peak is not at the true delay: the noise is too strong for this signal. Try the PN sequence or the chirp, or reduce the noise.'] : []
  const py = [
    'import numpy as np', 'import matplotlib.pyplot as plt', '', `N, D = ${N}, ${D}`,
    sig === 'random' ? 'x0 = np.sign(np.random.randn(63))            # PN-like sequence' : sig === 'chirp' ? 'n = np.arange(64); x0 = np.sin(2*np.pi*(0.02*n + 0.5*0.28*n**2/64))' : sig === 'pulse' ? 'x0 = np.ones(20)' : 'x0 = np.sin(2*np.pi*np.arange(64)/16)',
    'x = np.zeros(N); x[:len(x0)] = x0', auto ? 'y = x.copy()' : 'y = np.zeros(N); y[D:D+len(x0)] = x0', ...(p.noise ? [`y = y + ${num(p.noise)}*np.random.randn(N)`] : []), '',
    "r = np.correlate(y, x, mode='full')", 'lags = np.arange(-(N-1), N)', 'print("estimated delay:", lags[np.argmax(r)])', 'plt.plot(lags, r); plt.xlabel("lag"); plt.show()',
  ].join('\n')
  const m = [
    `N = ${N}; D = ${D};`,
    sig === 'random' ? 'x0 = sign(randn(1, 63));' : sig === 'chirp' ? 'n = 0:63; x0 = sin(2*pi*(0.02*n + 0.5*0.28*n.^2/64));' : sig === 'pulse' ? 'x0 = ones(1, 20);' : 'x0 = sin(2*pi*(0:63)/16);',
    'x = zeros(1, N); x(1:numel(x0)) = x0;', auto ? 'y = x;' : 'y = zeros(1, N); y(D+1:D+numel(x0)) = x0;', ...(p.noise ? [`y = y + ${num(p.noise)}*randn(1, N);`] : []), '',
    '[r, lags] = xcorr(y, x);', '[~, i] = max(r); fprintf("estimated delay: %d\\n", lags(i));', "plot(lags, r); xlabel('lag');",
  ].join('\n')
  return {
    diagram: { inp: auto ? 'x[n]' : 'x[n], y[n]', blocks: [['Correlator', auto ? 'Σ x[n] x[n+l]' : 'Σ x[n] y[n+l]']], out: auto ? 'r_xx[l]' : 'r_xy[l]', inV: y, outV: rv },
    top: [{ kind: 'wave', card: { title: 'Transmitted x[n]', traces: [{ values: x, color: IN }] } }, { kind: 'wave', card: { title: auto ? 'x[n] (+ noise)' : `Received y[n] (delay ${D}, noise σ = ${p.noise})`, traces: [{ values: y, color: OUT }] } }],
    row2: [{ kind: 'line', title: auto ? 'Autocorrelation r_xx[l]' : 'Cross-correlation r_xy[l]', x: lags, series: [{ label: 'r', color: OK, y: rv }], xfmt: 'lag', xmarks: [{ x: est, label: `peak ${est}` }, ...(!auto && est !== D ? [{ x: D, label: `true ${D}` }] : [])], xlabel: 'Lag l (samples)' }],
    extra: [], summary, warn, formula: auto ? 'r_xx[l] = Σ x[n] x[n + l]' : 'r_xy[l] = Σ x[n] y[n + l]  →  peak at l = D', code: { py, m },
  }
}

/* ─────────────────────────── windowing & leakage ─────────────────────────── */

const WIN_THEORY: Record<string, [string, string]> = { rect: ['−13 dB', '2 bins'], hann: ['−31 dB', '4 bins'], hamming: ['−43 dB', '4 bins'], blackman: ['−58 dB', '6 bins'] }
const WIN_COLORS: Record<string, string> = { rect: '#ef4444', hann: '#38bdf8', hamming: '#facc15', blackman: '#4ade80' }
const windowMode = (p: DspParams): DOut => {
  const N = Math.max(32, Math.min(4096, p.nfft || 256)), sel = p.win || 'hann'
  const x = sampleInput(p, N)
  const df = p.fs / N
  const specs = Object.keys(WIN_NAMES).map(w => ({ w, ...ampSpectrum(x, p.fs, w, 8) }))
  const f = specs[0].f
  const weak = p.comps.length > 1 ? p.comps.reduce((m, c) => (c.a < m.a ? c : m), p.comps[0]) : null
  // the weak tone is "visible" when it raises the spectrum near its frequency by > 6 dB over the same signal without it
  const without = weak ? sampleInput({ ...p, comps: p.comps.filter(c => c !== weak) }, N) : null
  const visible = (a: number[], w: string) => {
    if (!weak || !without) return '—'
    const b = ampSpectrum(without, p.fs, w, 8).a
    const i0 = Math.round(weak.f / (f[1] - f[0])), span = Math.round((0.75 * df) / (f[1] - f[0]))
    let pa = 0, pb = 0
    for (let i = Math.max(0, i0 - span); i <= Math.min(a.length - 1, i0 + span); i++) { pa = Math.max(pa, a[i]); pb = Math.max(pb, b[i]) }
    return db(pa) - db(pb) > 6 ? 'visible ✓' : 'hidden by leakage'
  }
  const w = Array.from({ length: N }, (_, i) => winAt(sel, i, N))
  const main = p.comps[0]
  const summary: [string, string][] = [
    ['N / Δf', `${N} / ${fmtEng(df, 'Hz')}`], ...(main ? [['Main tone bin f / Δf', (main.f / df).toFixed(2) + (Math.abs(main.f / df - Math.round(main.f / df)) > 0.01 ? ' (between bins → leakage)' : ' (on a bin)')] as [string, string]] : []),
    ['Selected window', WIN_NAMES[sel]], ['Side-lobe level (theory)', WIN_THEORY[sel][0]], ['Main-lobe width', WIN_THEORY[sel][1]],
    ...(weak ? [[`Weak tone ${fmtEng(weak.f, 'Hz')} (${db(weak.a / (main?.a || 1)).toFixed(0)} dB)`, visible(specs.find(s => s.w === sel)!.a, sel)] as [string, string]] : []),
  ]
  const py = [
    'import numpy as np', 'import matplotlib.pyplot as plt', '', `N = ${N}`, pyInput(p, N).replace(`np.arange(${N})`, 'np.arange(N)'), '',
    "for name, w in [('rect', np.ones(N)), ('hann', np.hanning(N)), ('hamming', np.hamming(N)), ('blackman', np.blackman(N))]:",
    '    X = np.fft.rfft(x * w, 8*N)                 # zero-padded to show the lobes', '    f = np.fft.rfftfreq(8*N, 1/fs)', '    plt.plot(f, 20*np.log10(2*np.abs(X)/np.sum(w) + 1e-12), label=name)', "plt.legend(); plt.ylim(-120, 5); plt.xlabel('f (Hz)'); plt.show()",
  ].join('\n')
  const m = [
    `N = ${N};`, mInput(p, N).replace(`(0:${N - 1})`, '(0:N-1)'), 'x = x(:);', "wins = {rectwin(N), hann(N), hamming(N), blackman(N)}; names = {'rect','hann','hamming','blackman'};", 'f = (0:4*N) * fs / (8*N);', 'hold on;',
    'for k = 1:4', '  w = wins{k}; X = fft(x .* w, 8*N);', '  plot(f, 20*log10(2*abs(X(1:4*N+1))/sum(w) + 1e-12));', 'end', "legend(names); ylim([-120 5]); xlabel('f (Hz)');",
  ].join('\n')
  return {
    diagram: { inp: 'x[n]', blocks: [['× Window', WIN_NAMES[sel]], ['FFT', `N = ${N} (×8 pad)`]], out: 'X[k]', inV: x, outV: specs.find(s => s.w === sel)!.a.map(db).slice(0, 600) },
    top: [
      { kind: 'wave', card: { title: `Window w[n] (${WIN_NAMES[sel]})`, traces: [{ values: w, color: WIN_COLORS[sel] }] }, unit: '' },
      { kind: 'wave', card: { title: 'Windowed signal x[n]·w[n]', traces: [{ values: x.map((v, i) => v * w[i]), color: OUT }] }, span: N / p.fs },
    ],
    row2: [{ kind: 'line', title: 'Spectrum with each window (dB)', x: f, series: specs.map(s => ({ label: WIN_NAMES[s.w], color: WIN_COLORS[s.w], y: s.a.map(db), width: s.w === sel ? 2.4 : 1.1 })), xfmt: 'Hz', yunit: 'dBV', ymin: -120, ymax: 6, xmarks: p.comps.map((c, i) => ({ x: c.f, label: `f${i + 1}` })), xlabel: 'Frequency' }],
    extra: [{ kind: 'table', title: 'Window comparison', head: ['Window', 'Side lobe', 'Main lobe', weak ? `Weak tone (${fmtEng(weak.f, 'Hz')})` : 'Weak tone'], rows: specs.map(s => [WIN_NAMES[s.w], WIN_THEORY[s.w][0], WIN_THEORY[s.w][1], visible(s.a, s.w)]) }],
    summary, warn: [], formula: 'X(f) = X_ideal(f) ⊛ W(f)  →  narrow main lobe vs low side lobes', code: { py, m },
  }
}

/* ─────────────────────────── quantization ─────────────────────────── */

const quantMode = (p: DspParams): DOut => {
  const b = Math.max(1, Math.min(16, Math.round(p.bits ?? 4)))
  const c = p.comps[0] || { wave: 'sine', f: 47, a: 1, ph: 0 }
  const A = Math.max(1e-6, c.a), D = (2 * A) / 2 ** b
  const N = 4096
  const x = Array.from({ length: N }, (_, n) => A * Math.sin(2 * Math.PI * c.f * n / p.fs))
  const q = (v: number) => Math.max(-A + D / 2, Math.min(A - D / 2, D * (Math.floor(v / D) + 0.5)))
  const xq = x.map(q), e = xq.map((v, i) => v - x[i])
  const sqnr = 10 * Math.log10(rms(x) ** 2 / (rms(e) ** 2 || 1e-30))
  const show = Math.min(N, Math.max(32, Math.round((3 * p.fs) / c.f)))
  const S = ampSpectrum(xq, p.fs, 'hann')
  const bins = 21, hist = Array(bins).fill(0)
  e.forEach(v => { const k = Math.min(bins - 1, Math.max(0, Math.floor(((v + D / 2) / D) * bins))); hist[k]++ })
  const summary: [string, string][] = [
    ['Bits b / levels 2^b', `${b} / ${2 ** b}`], ['Full scale', `±${fmtEng(A, 'V')}`], ['Step size Δ = 2A / 2^b', fmtEng(D, 'V')],
    ['Max |error|', `${fmtEng(Math.max(...e.map(Math.abs)), 'V')} (≤ Δ/2 = ${fmtEng(D / 2, 'V')})`], ['Error RMS (theory Δ/√12)', `${fmtEng(rms(e), 'V')} (${fmtEng(D / Math.sqrt(12), 'V')})`],
    ['SQNR measured', `${sqnr.toFixed(2)} dB`], ['SQNR theory 6.02b + 1.76', `${(6.02 * b + 1.76).toFixed(2)} dB`],
  ]
  const warn = p.fs < 2 * c.f ? ['The sampling rate is below 2f: the tone aliases.'] : []
  const py = [
    'import numpy as np', 'import matplotlib.pyplot as plt', '', `fs, f, A, b = ${num(p.fs)}, ${num(c.f)}, ${num(A)}, ${b}`, 'n = np.arange(4096); x = A*np.sin(2*np.pi*f*n/fs)', '',
    'D = 2*A / 2**b                                  # step size', 'xq = np.clip(D*(np.floor(x/D) + 0.5), -A + D/2, A - D/2)', 'e = xq - x', 'sqnr = 10*np.log10(np.mean(x**2) / np.mean(e**2))',
    'print(f"SQNR = {sqnr:.2f} dB  (theory {6.02*b + 1.76:.2f} dB)")', `plt.step(n[:${show}], xq[:${show}]); plt.plot(n[:${show}], x[:${show}]); plt.show()`,
  ].join('\n')
  const m = [
    `fs = ${num(p.fs)}; f = ${num(c.f)}; A = ${num(A)}; b = ${b};`, 'n = 0:4095; x = A*sin(2*pi*f*n/fs);', '', 'D = 2*A / 2^b;                                 % step size',
    'xq = min(max(D*(floor(x/D) + 0.5), -A + D/2), A - D/2);', 'e = xq - x;', 'sqnr = 10*log10(mean(x.^2) / mean(e.^2));', 'fprintf("SQNR = %.2f dB (theory %.2f dB)\\n", sqnr, 6.02*b + 1.76);',
    `stairs(n(1:${show}), xq(1:${show})); hold on; plot(n(1:${show}), x(1:${show}));`,
  ].join('\n')
  return {
    diagram: { inp: 'x(t)', blocks: [['Sampler', `fs = ${fmtEng(p.fs, 'Hz')}`], ['Quantizer', `${b} bits`]], out: 'x_q[n]', inV: x.slice(0, show), outV: xq.slice(0, show) },
    top: [
      { kind: 'wave', card: { title: `x[n] and quantized x_q[n] (${b} bits)`, traces: [{ values: x.slice(0, show), color: '#64748b', label: 'x[n]', dim: true }, { values: xq.slice(0, show), color: OUT, label: 'x_q[n]' }] }, span: show / p.fs },
      { kind: 'wave', card: { title: 'Quantization error e[n] = x_q − x', traces: [{ values: e.slice(0, show), color: '#ef4444' }] }, span: show / p.fs },
    ],
    row2: [
      { kind: 'line', title: 'Spectrum of x_q[n] (dB)', x: S.f, series: [{ label: 'dBV', color: OUT, y: S.a.map(db) }], xfmt: 'Hz', yunit: 'dBV', ymin: -140, ymax: Math.ceil(db(A) + 6), xmarks: [{ x: c.f, label: 'f' }], xlabel: 'Frequency' },
      { kind: 'stem', title: 'Error histogram (uniform in ±Δ/2)', series: [{ label: 'count', color: '#ef4444', x: hist.map((_, k) => -D / 2 + ((k + 0.5) * D) / bins), y: hist }], xmin: -D / 2, xmax: D / 2, xfmt: 'V', ints: false, xlabel: 'e (V)' },
    ],
    extra: [], summary, warn, formula: 'x_q = Δ(⌊x/Δ⌋ + ½),  Δ = 2A/2^b,  SQNR ≈ 6.02 b + 1.76 dB', code: { py, m },
  }
}

export const DSP_MODES: { v: DspMode; l: string }[] = [
  { v: 'filter', l: 'FIR filter' }, { v: 'iir', l: 'IIR filter (Butterworth)' }, { v: 'fft', l: 'FFT / spectrum' }, { v: 'sampling', l: 'Sampling & reconstruction' },
  { v: 'conv', l: 'Convolution' }, { v: 'corr', l: 'Correlation' }, { v: 'window', l: 'Windowing' }, { v: 'quant', l: 'Quantization' },
]
export const dspCompute = (p: DspParams): DOut => {
  switch (p.mode || 'filter') {
    case 'iir': return iirMode(p)
    case 'fft': return fftMode(p)
    case 'sampling': return samplingMode(p)
    case 'conv': return convMode(p)
    case 'corr': return corrMode(p)
    case 'window': return windowMode(p)
    case 'quant': return quantMode(p)
    default: return firMode(p)
  }
}
export { CORR_SIGS }
