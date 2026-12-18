/* ECE Virtual Labs: shared signal maths (FFT, windows, FIR design, communication schemes), parameter types
   and the spectrum chart used by the Communication Lab (CommLab) and the Signal Processing Lab (DspLab). */
import { useWidth, nice, type Samples } from './circuit/Results'
import { fmtEng } from './circuit/model'
import type { Graph } from './comm/engine'

export type SignalKind = 'comm' | 'dsp'
export type CommParams = {
  scheme: string; fm: number; Am: number; fc: number; Ac: number; m: number; dev: number; bits: string; rate: number; noise: number
  /* multiplexing: channel to receive (1-3) · antenna: type, frequency, array elements, spacing (λ), progressive phase (°) */
  ch?: number; ant?: string; fant?: number; N?: number; d?: number; beta?: number
  /* workbench: the student's block diagram and the readings typed into the Observation table */
  graph?: Graph; obs?: Record<string, string>
}
export type DspMode = 'filter' | 'fft' | 'iir' | 'sampling' | 'conv' | 'corr' | 'window' | 'quant'
export type DspParams = {
  comps: { wave: string; f: number; a: number; ph: number }[]; noise: number; fs: number; filter: string; cutoff: number; cutoff2: number; taps: number
  /* which Signal Processing experiment the parameters drive (absent = FIR filter, the original lab) */
  mode?: DspMode; win?: string; nfft?: number; order?: number; iirType?: string; recon?: string
  xseq?: string; hseq?: string; sig?: string; delay?: number; auto?: boolean; bits?: number
  /* workbench: the student's block diagram and Observation-table readings */
  graph?: Graph; obs?: Record<string, string>
}
export type SignalParams = CommParams | DspParams
export type SignalHandle = { getParams: () => SignalParams; resultSummary: () => string }

export const DEFAULT_COMM: CommParams = { scheme: 'am', fm: 1e3, Am: 1, fc: 20e3, Ac: 2, m: 0.5, dev: 5e3, bits: '1011001', rate: 2e3, noise: 0 }
export const DEFAULT_DSP: DspParams = { comps: [{ wave: 'sine', f: 50, a: 1, ph: 0 }, { wave: 'sine', f: 400, a: 0.4, ph: 0 }], noise: 0.1, fs: 2000, filter: 'lowpass', cutoff: 150, cutoff2: 600, taps: 51 }


/* ── maths ── */
export const fft = (re: Float64Array, im: Float64Array) => {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a)
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k]
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t
      }
    }
  }
}
/** single-sided amplitude spectrum (Hann window), up to fs/2 */
export const spectrum = (x: number[], fs: number) => {
  let n = 1
  while (n < x.length) n <<= 1
  n = Math.min(n, 16384)
  const re = new Float64Array(n), im = new Float64Array(n)
  const L = Math.min(x.length, n)
  for (let i = 0; i < L; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (L - 1)))
  fft(re, im)
  const f: number[] = [], a: number[] = []
  for (let k = 0; k <= n / 2; k++) { f.push((k * fs) / n); a.push((Math.hypot(re[k], im[k]) * 4) / L) }
  return { f, a }
}
// light-weight seeded noise so the picture doesn't flicker between renders
export const rng = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
export const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r())
export const wave = (w: string, ph: number) => {
  const p = ph - Math.floor(ph)
  return w === 'square' ? (p < 0.5 ? 1 : -1) : w === 'triangle' ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : w === 'sawtooth' ? 2 * p - 1 : Math.sin(2 * Math.PI * ph)
}
// one-pole low-pass (envelope / demodulator smoothing)
const lowpass = (x: number[], fc: number, fs: number) => {
  const a = 1 - Math.exp((-2 * Math.PI * fc) / fs)
  let y = 0
  return x.map(v => (y += a * (v - y)))
}
/** window value w[i] of length L (symmetric, like numpy / MATLAB) */
export const winAt = (type: string, i: number, L: number) => {
  if (L < 2) return 1
  const c = (2 * Math.PI * i) / (L - 1)
  return type === 'rect' ? 1 : type === 'hann' ? 0.5 - 0.5 * Math.cos(c) : type === 'blackman' ? 0.42 - 0.5 * Math.cos(c) + 0.08 * Math.cos(2 * c) : 0.54 - 0.46 * Math.cos(c)
}
/** windowed-sinc FIR (default Hamming), scaled like scipy.firwin: unity gain in the pass band */
export const firTaps = (type: string, fc: number, fc2: number, fs: number, n: number, win = 'hamming') => {
  const m = n - 1, h: number[] = []
  const sinc = (x: number) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x))
  for (let i = 0; i < n; i++) {
    const k = i - m / 2
    const lp = (f: number) => ((2 * f) / fs) * sinc((2 * f * k) / fs)
    let v = type === 'lowpass' ? lp(fc) : type === 'highpass' ? sinc(k) - lp(fc) : type === 'bandpass' ? lp(fc2) - lp(fc) : sinc(k) - (lp(fc2) - lp(fc))
    v *= winAt(win, i, n)
    h.push(v)
  }
  const f0 = type === 'highpass' ? fs / 2 : type === 'bandpass' ? (fc + fc2) / 2 : 0
  let re = 0, im = 0
  h.forEach((v, k) => { re += v * Math.cos((2 * Math.PI * f0 * k) / fs); im -= v * Math.sin((2 * Math.PI * f0 * k) / fs) })
  const g = Math.hypot(re, im) || 1
  return h.map(v => v / g)
}
export const convolve = (x: number[], h: number[]) => {
  const d = Math.floor(h.length / 2)
  return x.map((_, i) => { let s = 0; for (let k = 0; k < h.length; k++) { const j = i + d - k; if (j >= 0 && j < x.length) s += h[k] * x[j] } return s })
}

/* ─────────────────────────── spectrum chart ─────────────────────────── */

export const SpectrumChart = ({ series, fmax, fmin = 0, marks = [], height = 190 }: { series: { label: string; color: string; f: number[]; a: number[] }[]; fmax: number; fmin?: number; marks?: { f: number; label: string }[]; height?: number }) => {
  const [ref, W] = useWidth<HTMLDivElement>()
  const H = height, L = 44, R = 14, T = 10, B = 30
  const pw = W - L - R, ph = H - T - B
  const inR = (f: number) => f >= fmin && f <= fmax
  const top = nice(Math.max(1e-6, ...series.flatMap(s => s.a.filter((_, i) => inR(s.f[i])))) * 1.1)
  const xOf = (f: number) => L + ((f - fmin) / (fmax - fmin || 1)) * pw, yOf = (a: number) => T + ph - (a / top) * ph
  const ticks = Array.from({ length: 6 }, (_, i) => fmin + ((fmax - fmin) * i) / 5)
  return (
    <div ref={ref}>
      <svg width={W} height={H} role="img" aria-label="Amplitude spectrum">
        <rect x={L} y={T} width={pw} height={ph} className="er-screen" />
        {ticks.map((f, i) => <g key={i}><line x1={xOf(f)} x2={xOf(f)} y1={T} y2={T + ph} className="er-grid" /><text x={xOf(f)} y={H - 14} className="er-ax" textAnchor="middle">{fmtEng(f, 'Hz', 2)}</text></g>)}
        {[0, 0.5, 1].map(v => <g key={v}><line x1={L} x2={L + pw} y1={yOf(v * top)} y2={yOf(v * top)} className="er-grid" /><text x={L - 6} y={yOf(v * top)} className="er-ax" textAnchor="end" dominantBaseline="central">{+(v * top).toPrecision(2)}</text></g>)}
        {marks.filter(m => inR(m.f)).map(m => <g key={m.label}><line x1={xOf(m.f)} x2={xOf(m.f)} y1={T} y2={T + ph} className="er-mark" /><text x={xOf(m.f) + 4} y={T + 10} className="er-ax">{m.label}</text></g>)}
        {series.map(s => {
          let d = ''
          s.f.forEach((f, i) => { if (inR(f)) d += `${d ? 'L' : 'M'}${xOf(f).toFixed(1)} ${yOf(s.a[i]).toFixed(1)}` })
          return <path key={s.label} d={d} className="er-trace" style={{ stroke: s.color }} />
        })}
        <text x={L + pw / 2} y={H - 2} className="er-ax er-ax-title" textAnchor="middle">Frequency</text>
      </svg>
      {series.length > 1 && <div className="er-bode-foot">{series.map(s => <span key={s.label} className="er-chip"><i style={{ background: s.color }} />{s.label}</span>)}</div>}
    </div>
  )
}

export type Wave = { values: number[]; color: string; label?: string; dim?: boolean; /** draw as sample stems (NaN entries skipped) */ dots?: boolean }
export type Card = { title: string; traces: Wave[]; /** show only this leading fraction of the window (zoom on a dense carrier) */ frac?: number }
export type Out = {
  time: Samples; spec: { label: string; color: string; f: number[]; a: number[] }[]; fmax: number; fmin?: number; marks: { f: number; label: string }[]
  summary: [string, string][]; warn: string[]; formula?: string
  /** the three "Waveforms" cards of the Communication Lab and the receiver output card */
  cards?: Card[]; rx?: Card
}

/* ─────────────────────────── communication maths ─────────────────────────── */

export const MOD_NAME: Record<string, string> = { am: 'AM', dsbsc: 'DSB-SC', fm: 'FM', pm: 'PM', ask: 'ASK', fsk: 'FSK', bpsk: 'BPSK', pwm: 'PWM', fdm: 'FDM', tdm: 'TDM' }
const C_MSG = '#22d3ee', C_CAR = '#e040fb', C_MOD = '#facc15', C_RX = '#4ade80', C_CH = ['#22d3ee', '#a78bfa', '#fb923c']

export const commCompute = (p: CommParams): Out => {
  const s = p.scheme
  const digital = ['ask', 'fsk', 'bpsk'].includes(s)
  const mux = s === 'fdm' || s === 'tdm'
  const ch = Math.min(3, Math.max(1, Math.round(p.ch || 1))) - 1
  const fms = [p.fm, p.fm * 1.6, p.fm * 2.3] // the three multiplexed messages
  const fcs = [0, 1, 2].map(k => p.fc + k * p.dev) // FDM sub-carriers
  const ftop = s === 'fdm' ? fcs[2] + fms[2] : s === 'fm' ? p.fc + p.dev : s === 'fsk' ? p.fc * 1.5 : s === 'tdm' ? 3 * p.rate : p.fc
  const fs = Math.max(20 * ftop, 200e3)
  const bits = p.bits || '0'
  const warn: string[] = []
  let dur = digital ? bits.length / p.rate : s === 'pwm' ? 4 / p.fm : 3 / p.fm
  const NMAX = 60000
  if (dur * fs > NMAX) { dur = NMAX / fs; warn.push(`Only the first ${fmtEng(dur, 's')} is shown: the carrier is very fast compared with the message.`) }
  const n = Math.max(400, Math.ceil(dur * fs))
  const dt = dur / n
  const r = rng()
  const t: number[] = [], msg: number[] = [], car: number[] = [], mod: number[] = []
  const chMsg: number[][] = [[], [], []], chMod: number[] = [], pulses: number[] = []
  let phase = 0
  for (let i = 0; i < n; i++) {
    const ti = i * dt
    t.push(ti)
    const bit = digital ? Number(bits[Math.min(bits.length - 1, Math.floor(ti * p.rate))]) : 0
    const mt = digital ? bit : s === 'pwm' ? Math.sin(2 * Math.PI * p.fm * ti) : p.Am * Math.cos(2 * Math.PI * p.fm * ti)
    let cw = p.Ac * Math.cos(2 * Math.PI * p.fc * ti)
    let y = 0
    switch (s) {
      case 'am': y = p.Ac * (1 + p.m * Math.cos(2 * Math.PI * p.fm * ti)) * Math.cos(2 * Math.PI * p.fc * ti); break
      case 'dsbsc': y = mt * cw; break
      case 'fm': phase += 2 * Math.PI * (p.fc + p.dev * Math.cos(2 * Math.PI * p.fm * ti)) * dt; y = p.Ac * Math.cos(phase); break
      case 'pm': y = p.Ac * Math.cos(2 * Math.PI * p.fc * ti + p.m * Math.cos(2 * Math.PI * p.fm * ti)); break
      case 'ask': y = bit * cw; break
      case 'fsk': phase += 2 * Math.PI * (bit ? p.fc * 1.5 : p.fc * 0.75) * dt; y = p.Ac * Math.cos(phase); break
      case 'bpsk': y = (bit ? 1 : -1) * cw; break
      case 'pwm': { const saw = (ti * p.fc) % 1; cw = p.Ac * saw; y = saw < 0.5 + 0.45 * mt ? p.Ac : 0; break }
      case 'fdm': {
        for (let k = 0; k < 3; k++) {
          const mk = p.Am * Math.cos(2 * Math.PI * fms[k] * ti)
          chMsg[k].push(mk)
          const yk = mk * p.Ac * Math.cos(2 * Math.PI * fcs[k] * ti)
          if (k === ch) chMod.push(yk)
          y += yk
        }
        cw = p.Ac * Math.cos(2 * Math.PI * fcs[ch] * ti)
        break
      }
      case 'tdm': {
        const fr = ti * p.rate, fi = Math.floor(fr), pos = (fr - fi) * 3, k = Math.min(2, Math.floor(pos)), u = pos - k
        for (let j = 0; j < 3; j++) chMsg[j].push(p.Am * Math.cos(2 * Math.PI * fms[j] * ti))
        const on = u < 0.7
        pulses.push(on ? (k === ch ? 1 : 0.5) : 0)
        y = on ? p.Am * Math.cos(2 * Math.PI * fms[k] * ((fi + k / 3) / p.rate)) : 0
        cw = on ? 1 : 0
        break
      }
    }
    msg.push(mux ? chMsg[ch][i] : mt)
    car.push(cw)
    mod.push(y + (p.noise ? p.noise * (mux ? p.Am : p.Ac) * 0.3 * gauss(r) : 0))
  }
  // demodulation
  let demod: number[] = []
  const lpf = (x: number[], f: number) => lowpass(lowpass(x, f, fs), f, fs)
  if (s === 'am' || s === 'ask') demod = lpf(mod.map(Math.abs), digital ? p.rate * 2 : p.fm * 3).map(v => (v * Math.PI) / 2)
  else if (s === 'dsbsc' || s === 'bpsk') demod = lpf(mod.map((v, i) => (2 * v * Math.cos(2 * Math.PI * p.fc * t[i])) / (p.Ac || 1)), digital ? p.rate * 2 : p.fm * 3)
  else if (s === 'fm' || s === 'fsk' || s === 'pm') {
    // instantaneous frequency from the analytic phase (quadrature mixing)
    const I = lpf(mod.map((v, i) => v * Math.cos(2 * Math.PI * p.fc * t[i])), p.fc / 2), Q = lpf(mod.map((v, i) => -v * Math.sin(2 * Math.PI * p.fc * t[i])), p.fc / 2)
    let prev = 0
    const fi = I.map((iv, i) => { const ph = Math.atan2(Q[i], iv); let dph = ph - prev; prev = ph; while (dph > Math.PI) dph -= 2 * Math.PI; while (dph < -Math.PI) dph += 2 * Math.PI; return dph / (2 * Math.PI * dt) })
    demod = lpf(fi, digital ? p.rate * 2 : p.fm * 4)
    if (s === 'pm') demod = lpf(I.map((iv, i) => Math.atan2(Q[i], iv)), p.fm * 4)
  } else if (s === 'pwm') demod = lpf(mod, p.fm * 2)
  else if (s === 'fdm') {
    // coherent detection + 4-pole low-pass at 3 fm (gain at fm corrected so the recovered amplitude matches)
    const fcut = fms[ch] * 3, g = (1 + (fms[ch] / fcut) ** 2) ** 2
    demod = lpf(lpf(mod.map((v, i) => (2 * v * Math.cos(2 * Math.PI * fcs[ch] * t[i])) / (p.Ac || 1)), fcut), fcut).map(v => v * g)
  }
  else if (s === 'tdm') {
    // de-commutate: hold the last pulse of the selected slot, then reconstruct with a low-pass filter
    let held = 0
    const st = mod.map((v, i) => { const fr = t[i] * p.rate, pos = (fr - Math.floor(fr)) * 3; if (Math.floor(pos) === ch && pos - ch < 0.7) held = v; return held })
    demod = lpf(st, fms[ch] * 2).map(v => v * 1.25) // 2-pole gain at fm is 1 / 1.25
  }
  const skip = Math.floor(n * 0.08)
  demod = demod.map((v, i) => (i < skip ? demod[skip] : v))
  const NAME = MOD_NAME[s] || s.toUpperCase()
  const time: Samples = mux
    ? { t, traces: [0, 1, 2].map(k => ({ label: `Channel ${k + 1} m${k + 1}(t)`, color: C_CH[k], values: chMsg[k] })).concat([{ label: `${NAME} signal`, color: C_MOD, values: mod }, { label: `Recovered channel ${ch + 1}`, color: C_RX, values: demod }]) }
    : {
      t,
      traces: [
        { label: digital ? 'Data bits' : 'Message m(t)', color: C_MSG, values: msg },
        { label: s === 'pwm' ? 'Ramp (sawtooth)' : 'Carrier c(t)', color: C_CAR, values: car },
        { label: `${NAME} signal s(t)`, color: C_MOD, values: mod },
        { label: 'Demodulated', color: C_RX, values: demod },
      ],
    }
  const cards: Card[] = s === 'fdm'
    ? [{ title: 'Messages m1, m2, m3', traces: [0, 1, 2].map(k => ({ values: chMsg[k], color: C_CH[k], label: `m${k + 1}` })) },
      { title: `Channel ${ch + 1} on ${fmtEng(fcs[ch], 'Hz')}`, traces: [{ values: chMod, color: C_CAR }] },
      { title: 'FDM signal s(t)', traces: [{ values: mod, color: C_MOD }] }]
    : s === 'tdm'
      ? [{ title: 'Messages m1, m2, m3', traces: [0, 1, 2].map(k => ({ values: chMsg[k], color: C_CH[k], label: `m${k + 1}` })) },
        { title: `Sampling pulses (slot ${ch + 1} bright)`, traces: [{ values: pulses, color: C_CAR }] },
        { title: 'TDM-PAM signal s(t)', traces: [{ values: mod, color: C_MOD }] }]
      : [{ title: digital ? 'Data b(t)' : 'Message m(t)', traces: [{ values: msg, color: C_MSG }] },
        { title: (s === 'pwm' ? 'Ramp (sawtooth)' : 'Carrier c(t)') + (p.fc * dur > 30 ? ' · zoomed' : ''), traces: [{ values: car, color: C_CAR }], frac: p.fc * dur > 30 ? 24 / (p.fc * dur) : undefined },
        { title: `${NAME} Signal s(t)`, traces: [{ values: mod, color: C_MOD }] }]
  // reference for the receiver card: the original message scaled to the recovered signal's mean and spread (shape comparison)
  const ref0 = mux ? chMsg[ch] : msg
  const st = (x: number[]) => { const a = x.slice(skip); const mu = a.reduce((q, v) => q + v, 0) / (a.length || 1); return [mu, Math.sqrt(a.reduce((q, v) => q + (v - mu) ** 2, 0) / (a.length || 1))] }
  const [mr, sr] = st(ref0), [md, sd] = st(demod)
  const refScaled = sr > 1e-12 ? ref0.map(v => md + ((v - mr) / sr) * sd) : ref0
  const rx: Card = { title: mux ? `Recovered channel ${ch + 1}` : 'Demodulated m̂(t)', traces: [{ values: refScaled, color: '#64748b', label: 'original (scaled)', dim: true }, { values: demod, color: C_RX, label: 'recovered' }] }

  const sp = spectrum(mod, fs)
  const bw = s === 'fm' ? 2 * (p.dev + p.fm) : s === 'pm' ? 2 * (p.m + 1) * p.fm : digital ? (s === 'fsk' ? p.fc * 0.75 + 2 * p.rate : 2 * p.rate) : s === 'pwm' ? NaN : 2 * p.fm
  const summary: [string, string][] = []
  if (s === 'am') {
    summary.push(['Modulation index m', p.m.toFixed(2)], ['Sidebands', `${fmtEng(p.fc - p.fm, 'Hz')} and ${fmtEng(p.fc + p.fm, 'Hz')}`], ['Bandwidth (2fm)', fmtEng(bw, 'Hz')],
      ['Total power Pt = Pc(1 + m²/2)', `${(1 + (p.m * p.m) / 2).toFixed(3)} × Pc`], ['Power efficiency η', `${((100 * p.m * p.m) / (2 + p.m * p.m)).toFixed(1)} %`],
      ['Vmax / Vmin', `${fmtEng(p.Ac * (1 + p.m), 'V')} / ${fmtEng(p.Ac * (1 - p.m), 'V')}`])
    if (p.m > 1) warn.push('Over-modulation (m > 1): the envelope crosses zero and the envelope detector output is distorted.')
  } else if (s === 'fm') {
    const beta = p.dev / p.fm
    summary.push(['Modulation index β = Δf / fm', beta.toFixed(2)], ['Frequency swing', `${fmtEng(p.fc - p.dev, 'Hz')} … ${fmtEng(p.fc + p.dev, 'Hz')}`], ['Carson bandwidth 2(Δf + fm)', fmtEng(bw, 'Hz')], ['Type', beta < 0.5 ? 'Narrow-band FM' : 'Wide-band FM'])
  } else if (s === 'pm') summary.push(['Phase deviation Δφ', `${p.m.toFixed(2)} rad`], ['Equivalent frequency deviation', fmtEng(p.m * p.fm, 'Hz')], ['Approx. bandwidth 2(Δφ + 1)fm', fmtEng(bw, 'Hz')])
  else if (s === 'dsbsc') summary.push(['Sidebands', `${fmtEng(p.fc - p.fm, 'Hz')} and ${fmtEng(p.fc + p.fm, 'Hz')}`], ['Bandwidth (2fm)', fmtEng(bw, 'Hz')], ['Carrier', 'Suppressed (100 % power in sidebands)'])
  else if (digital) summary.push(['Bits', bits], ['Bit rate', fmtEng(p.rate, 'bps')], ['Bit duration', fmtEng(1 / p.rate, 's')], ['Approx. bandwidth', fmtEng(bw, 'Hz')], ...(s === 'fsk' ? [['Mark / space', `${fmtEng(p.fc * 1.5, 'Hz')} / ${fmtEng(p.fc * 0.75, 'Hz')}`] as [string, string]] : []))
  else if (s === 'fdm') {
    const lo = fcs[0] - fms[0], hi = fcs[2] + fms[2]
    const guard = Math.min(p.dev - fms[0] - fms[1], p.dev - fms[1] - fms[2])
    summary.push(['Channels', '3'], ['Messages', fms.map(f => fmtEng(f, 'Hz')).join(' · ')], ['Sub-carriers', fcs.map(f => fmtEng(f, 'Hz')).join(' · ')],
      ['Channel bandwidths (2fm)', fms.map(f => fmtEng(2 * f, 'Hz')).join(' · ')], ['Smallest guard band', fmtEng(guard, 'Hz')], ['Total band occupied', `${fmtEng(lo, 'Hz')} … ${fmtEng(hi, 'Hz')} (${fmtEng(hi - lo, 'Hz')})`], ['Receiving', `Channel ${ch + 1}`])
    if (guard <= 0) warn.push('The channels overlap (no guard band): increase the channel spacing so the receiver can separate them.')
  } else if (s === 'tdm') {
    summary.push(['Channels', '3'], ['Messages', fms.map(f => fmtEng(f, 'Hz')).join(' · ')], ['Sampling rate per channel', fmtEng(p.rate, 'Hz')], ['Frame period Tf', fmtEng(1 / p.rate, 's')],
      ['Slot width', fmtEng(1 / p.rate / 3, 's')], ['Pulse rate (3 × fs)', fmtEng(3 * p.rate, 'Hz')], ['Nyquist rate needed', fmtEng(2 * fms[2], 'Hz')], ['Receiving', `Channel ${ch + 1}`])
    if (p.rate < 2 * fms[2]) warn.push(`Aliasing: channel 3 (${fmtEng(fms[2], 'Hz')}) needs at least ${fmtEng(2 * fms[2], 'Hz')} sampling per channel (Nyquist).`)
  } else summary.push(['Pulse rate', fmtEng(p.fc, 'Hz')], ['Message', fmtEng(p.fm, 'Hz')], ['Recovery', 'Low-pass filter of the pulse train'])
  if (!digital && !mux && p.fc < 5 * p.fm && s !== 'pwm') warn.push('The carrier should be much higher than the message frequency (fc ≫ fm).')
  if (s === 'pwm' && p.fc < 5 * p.fm) warn.push('Use a pulse frequency well above the message frequency (at least 5×).')
  const formula = ({
    am: 's(t) = Ac [1 + m cos(2πfm t)] cos(2πfc t)', dsbsc: 's(t) = m(t) · Ac cos(2πfc t)', fm: 's(t) = Ac cos(2πfc t + β sin(2πfm t))', pm: 's(t) = Ac cos(2πfc t + kp m(t))',
    ask: 's(t) = b(t) · Ac cos(2πfc t)', fsk: 's(t) = Ac cos(2π f₁ t) for 1, Ac cos(2π f₀ t) for 0', bpsk: 's(t) = ±Ac cos(2πfc t)', pwm: 'pulse width ∝ m(t)',
    fdm: 's(t) = Σ mk(t) · Ac cos(2π fck t),  fck = fc + (k − 1)Δ', tdm: 'frame = [m1(nTs) | m2(nTs) | m3(nTs)],  Ts = 1 / fs',
  } as Record<string, string>)[s]
  // spectrum window: centred on the occupied band
  let fmin = 0, fmax = Math.min(fs / 2, p.fc * 2 + 4 * (digital ? p.rate : p.fm))
  const around = (c: number, half: number) => { fmin = Math.max(0, c - half); fmax = Math.min(fs / 2, c + half) }
  if (s === 'am' || s === 'dsbsc') around(p.fc, Math.max(5 * p.fm, p.fc * 0.04))
  else if (s === 'fm') around(p.fc, (p.dev + 3 * p.fm) * 1.4)
  else if (s === 'pm') around(p.fc, (p.m + 3) * p.fm * 1.4)
  else if (s === 'ask' || s === 'bpsk') around(p.fc, 6 * p.rate)
  else if (s === 'fsk') around(p.fc * 1.125, p.fc * 0.375 + 6 * p.rate)
  else if (s === 'fdm') { fmin = Math.max(0, fcs[0] - p.dev); fmax = Math.min(fs / 2, fcs[2] + p.dev) }
  else if (s === 'tdm') { fmin = 0; fmax = Math.min(fs / 2, 6 * p.rate) }
  else if (s === 'pwm') { fmin = 0; fmax = Math.min(fs / 2, 3 * p.fc) }
  const marks = s === 'fdm' ? fcs.map((f, k) => ({ f, label: `fc${k + 1}` })) : s === 'tdm' ? [{ f: p.rate, label: 'fs' }] : [{ f: p.fc, label: 'fc' }]
  return { time, spec: [{ label: 'Modulated', color: '#22d3ee', ...sp }], fmin, fmax, marks, summary, warn, formula, cards, rx }
}
