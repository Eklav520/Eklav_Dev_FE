/* ECE Virtual Labs → Communication Lab workbench: block catalogue, signal-flow simulation, measurements and the
   reference setups of the experiments. A setup is a graph of blocks (sources, modulators, channel, demodulators,
   filters, operators, instruments) joined by wires; every wire carries a sampled signal plus what is known about it
   (carrier frequency, message frequency, bit stream …) so the receivers can work like real ones. */
import { spectrum, rng, gauss } from '../SignalLab'
import { fmtEng } from '../circuit/model'

/* ─────────────────────────── types ─────────────────────────── */

export type Side = 'l' | 't' | 'r' | 'b'
export type PortDef = { id: string; label: string; side: Side; optional?: boolean }
/** text params: binary bits by default, or a list of numbers (seq) */
export type ParamDef = { k: string; label: string; unit?: string; min: number; max: number; def: number | string; int?: boolean; opts?: [number, string][]; text?: boolean; seq?: boolean }
export type Cat = string
export type BlockDef = { kind: string; name: string; short: string; cat: Cat; sym: string; desc: string; ins: PortDef[]; out: boolean; params: ParamDef[] }
export type Block = { id: string; kind: string; x: number; y: number; p: Record<string, number | string> }
export type Wire = { id: string; from: string; to: string; port: string }
export type Graph = { blocks: Block[]; wires: Wire[]; /** Signal Processing Lab: system sampling rate */ fs?: number }

export type Meta = {
  fc?: number; ph?: number; Ac?: number; fm?: number; Am?: number; bits?: string; rate?: number; scheme?: string
  dev?: number; kp?: number; mu?: number; fp?: number; snr?: number; bitsOut?: string; iq?: [number, number][]; bps?: number
}
export type Sig = { v: number[]; meta: Meta }

export const BW = 128, BH = 68 // block size on the canvas

export type CatDef = { id: Cat; name: string; color: string }
export const CATS: CatDef[] = [
  { id: 'src', name: 'Signal Sources', color: '#22d3ee' },
  { id: 'mod', name: 'Modulators', color: '#facc15' },
  { id: 'demod', name: 'Demodulators', color: '#4ade80' },
  { id: 'chan', name: 'Channels', color: '#f472b6' },
  { id: 'filt', name: 'Filters', color: '#a78bfa' },
  { id: 'op', name: 'Operators', color: '#fb923c' },
  { id: 'inst', name: 'Analysis & Instruments', color: '#38bdf8' },
]

const IN = (id: string, label: string, side: Side = 'l', optional = false): PortDef => ({ id, label, side, optional })
const WAVES: [number, string][] = [[0, 'Sine'], [1, 'Square'], [2, 'Triangle']]
const AUTO = 'Filter cut-off (0 = auto)'

export const DEFS: BlockDef[] = [
  // sources
  { kind: 'msg', name: 'Message Generator', short: 'Message\nm(t)', cat: 'src', sym: 'm(t)', desc: 'Low-frequency message (baseband) signal.', ins: [], out: true,
    params: [{ k: 'wave', label: 'Waveform', min: 0, max: 2, def: 0, opts: WAVES }, { k: 'fm', label: 'Message Frequency (fm)', unit: 'Hz', min: 10, max: 50e3, def: 1e3 }, { k: 'Am', label: 'Amplitude (Am)', unit: 'V', min: 0.05, max: 10, def: 1 }] },
  { kind: 'carrier', name: 'Sine / Carrier Generator', short: 'Carrier\nc(t)', cat: 'src', sym: 'c(t)', desc: 'High-frequency sine wave: the carrier, or the local oscillator of a coherent receiver.', ins: [], out: true,
    params: [{ k: 'fc', label: 'Carrier Frequency (fc)', unit: 'Hz', min: 1e3, max: 1e6, def: 100e3 }, { k: 'Ac', label: 'Amplitude (Ac)', unit: 'V', min: 0.1, max: 20, def: 2 }, { k: 'ph', label: 'Phase (°)', min: -360, max: 360, def: 0 }] },
  { kind: 'data', name: 'Data Generator', short: 'Data\nb(t)', cat: 'src', sym: 'b(t)', desc: 'Binary NRZ data stream (0 / 1) for digital modulation.', ins: [], out: true,
    params: [{ k: 'bits', label: 'Data bits', min: 0, max: 0, def: '1011001', text: true }, { k: 'rate', label: 'Bit Rate (Rb)', unit: 'bps', min: 100, max: 50e3, def: 2e3 }] },
  { kind: 'noise', name: 'Random Signal (Noise)', short: 'Random\nn(t)', cat: 'src', sym: 'n(t)', desc: 'Gaussian random signal, e.g. to add interference with an Adder.', ins: [], out: true,
    params: [{ k: 'sd', label: 'RMS value (σ)', unit: 'V', min: 0, max: 10, def: 0.3 }, { k: 'seed', label: 'Seed', min: 1, max: 999, def: 7, int: true }] },
  // modulators
  { kind: 'am', name: 'AM Modulator', short: 'AM\nModulator', cat: 'mod', sym: 's(t)', desc: 's(t) = Ac[1 + μ·m(t)/|m|max] cos(2πfc t). Carrier and two sidebands (DSB-LC).', ins: [IN('m', 'm(t)'), IN('c', 'c(t)', 't')], out: true,
    params: [{ k: 'mu', label: 'Modulation Index (μ)', min: 0, max: 2, def: 0.7 }] },
  { kind: 'dsb', name: 'DSB-SC Modulator', short: 'DSB-SC\nModulator', cat: 'mod', sym: 's(t)', desc: 'Balanced (product) modulator: s(t) = m(t)·c(t). The carrier is suppressed.', ins: [IN('m', 'm(t)'), IN('c', 'c(t)', 't')], out: true, params: [] },
  { kind: 'fm', name: 'FM Modulator', short: 'FM\nModulator', cat: 'mod', sym: 's(t)', desc: 'Instantaneous frequency fc + Δf·m(t)/|m|max (VCO).', ins: [IN('m', 'm(t)'), IN('c', 'c(t)', 't')], out: true,
    params: [{ k: 'dev', label: 'Frequency Deviation (Δf)', unit: 'Hz', min: 10, max: 300e3, def: 5e3 }] },
  { kind: 'pm', name: 'PM Modulator', short: 'PM\nModulator', cat: 'mod', sym: 's(t)', desc: 'Phase fc·t + Δφ·m(t)/|m|max.', ins: [IN('m', 'm(t)'), IN('c', 'c(t)', 't')], out: true,
    params: [{ k: 'kp', label: 'Phase Deviation (Δφ, rad)', min: 0, max: 6.28, def: 2 }] },
  { kind: 'ask', name: 'ASK Modulator', short: 'ASK\nModulator', cat: 'mod', sym: 's(t)', desc: 'On-off keying: carrier on for 1, off for 0.', ins: [IN('b', 'b(t)'), IN('c', 'c(t)', 't')], out: true, params: [] },
  { kind: 'fsk', name: 'FSK Modulator', short: 'FSK\nModulator', cat: 'mod', sym: 's(t)', desc: 'Mark f₁ = fc + Δf for 1, space f₀ = fc − Δf for 0.', ins: [IN('b', 'b(t)'), IN('c', 'c(t)', 't')], out: true,
    params: [{ k: 'dev', label: 'Frequency Shift (Δf)', unit: 'Hz', min: 100, max: 300e3, def: 8e3 }] },
  { kind: 'psk', name: 'BPSK Modulator', short: 'BPSK\nModulator', cat: 'mod', sym: 's(t)', desc: 'Carrier phase 0° for 1 and 180° for 0.', ins: [IN('b', 'b(t)'), IN('c', 'c(t)', 't')], out: true, params: [] },
  { kind: 'qpsk', name: 'QPSK Modulator', short: 'QPSK\nModulator', cat: 'mod', sym: 's(t)', desc: 'Two bits per symbol on the I and Q carriers: phases 45°, 135°, 225°, 315°.', ins: [IN('b', 'b(t)'), IN('c', 'c(t)', 't')], out: true, params: [] },
  { kind: 'pwm', name: 'PWM Modulator', short: 'PWM\nModulator', cat: 'mod', sym: 's(t)', desc: 'Compares m(t) with a sawtooth: pulse width follows the message.', ins: [IN('m', 'm(t)')], out: true,
    params: [{ k: 'fp', label: 'Pulse Frequency (fp)', unit: 'Hz', min: 500, max: 200e3, def: 20e3 }, { k: 'A', label: 'Pulse Amplitude', unit: 'V', min: 0.1, max: 20, def: 1 }] },
  // channel
  { kind: 'awgn', name: 'AWGN Channel', short: 'AWGN\nChannel', cat: 'chan', sym: 'r(t)', desc: 'Adds white Gaussian noise at the chosen signal-to-noise ratio and attenuates the signal.', ins: [IN('in', 'in')], out: true,
    params: [{ k: 'snr', label: 'SNR (dB)', min: -20, max: 100, def: 30 }, { k: 'gain', label: 'Channel Gain', min: 0.01, max: 1, def: 1 }] },
  // demodulators
  { kind: 'env', name: 'Envelope Detector', short: 'Envelope\nDetector', cat: 'demod', sym: 'm̂(t)', desc: 'Diode rectifier + RC low-pass + DC block. Works for AM with μ ≤ 1.', ins: [IN('in', 'in')], out: true,
    params: [{ k: 'cut', label: AUTO, unit: 'Hz', min: 0, max: 500e3, def: 0 }, { k: 'dc', label: 'Remove DC', min: 0, max: 1, def: 1, opts: [[1, 'Yes'], [0, 'No']] }] },
  { kind: 'coh', name: 'Coherent Detector', short: 'Coherent\nDetector', cat: 'demod', sym: 'm̂(t)', desc: 'Multiplies by a local carrier (same frequency and phase) and low-pass filters: DSB-SC, AM, FDM channels.', ins: [IN('in', 'in'), IN('c', 'LO', 't')], out: true,
    params: [{ k: 'cut', label: AUTO, unit: 'Hz', min: 0, max: 500e3, def: 0 }] },
  { kind: 'fmd', name: 'FM Discriminator', short: 'FM\nDiscriminator', cat: 'demod', sym: 'm̂(t)', desc: 'Output proportional to the instantaneous frequency deviation.', ins: [IN('in', 'in')], out: true, params: [] },
  { kind: 'pmd', name: 'Phase Detector', short: 'Phase\nDetector', cat: 'demod', sym: 'm̂(t)', desc: 'Output proportional to the carrier phase deviation (PM).', ins: [IN('in', 'in')], out: true, params: [] },
  { kind: 'askd', name: 'ASK Detector', short: 'ASK\nDetector', cat: 'demod', sym: 'b̂(t)', desc: 'Envelope detector + decision threshold at the middle of each bit.', ins: [IN('in', 'in')], out: true, params: [] },
  { kind: 'fskd', name: 'FSK Detector', short: 'FSK\nDetector', cat: 'demod', sym: 'b̂(t)', desc: 'Frequency discriminator + decision: above fc → 1, below → 0.', ins: [IN('in', 'in')], out: true, params: [] },
  { kind: 'pskd', name: 'BPSK Detector', short: 'BPSK\nDetector', cat: 'demod', sym: 'b̂(t)', desc: 'Coherent detection with a local carrier, decision on the sign.', ins: [IN('in', 'in'), IN('c', 'LO', 't')], out: true, params: [] },
  { kind: 'qpskd', name: 'QPSK Demodulator', short: 'QPSK\nDemod', cat: 'demod', sym: 'b̂(t)', desc: 'I / Q correlators with the local carrier and its 90° copy, two decisions per symbol.', ins: [IN('in', 'in'), IN('c', 'LO', 't')], out: true, params: [] },
  // filters
  { kind: 'lpf', name: 'Low-pass Filter', short: 'Low-pass\nFilter', cat: 'filt', sym: 'y(t)', desc: 'Butterworth low-pass filter.', ins: [IN('in', 'in')], out: true,
    params: [{ k: 'f', label: 'Cut-off Frequency', unit: 'Hz', min: 1, max: 1e6, def: 3e3 }, { k: 'order', label: 'Order', min: 2, max: 8, def: 4, opts: [[2, '2nd'], [4, '4th'], [6, '6th'], [8, '8th']] }] },
  { kind: 'hpf', name: 'High-pass Filter', short: 'High-pass\nFilter', cat: 'filt', sym: 'y(t)', desc: 'Butterworth high-pass filter.', ins: [IN('in', 'in')], out: true,
    params: [{ k: 'f', label: 'Cut-off Frequency', unit: 'Hz', min: 1, max: 1e6, def: 10e3 }, { k: 'order', label: 'Order', min: 2, max: 8, def: 4, opts: [[2, '2nd'], [4, '4th'], [6, '6th'], [8, '8th']] }] },
  { kind: 'bpf', name: 'Band-pass Filter', short: 'Band-pass\nFilter', cat: 'filt', sym: 'y(t)', desc: 'Selects a band around the centre frequency (e.g. one FDM channel).', ins: [IN('in', 'in')], out: true,
    params: [{ k: 'f', label: 'Centre Frequency (f₀)', unit: 'Hz', min: 10, max: 1e6, def: 30e3 }, { k: 'bw', label: 'Bandwidth', unit: 'Hz', min: 10, max: 1e6, def: 6e3 }] },
  // operators
  { kind: 'mix', name: 'Mixer (×)', short: 'Mixer\n×', cat: 'op', sym: 'x·y', desc: 'Multiplies two signals (product modulator / frequency converter).', ins: [IN('a', 'x'), IN('b', 'y', 't')], out: true, params: [] },
  { kind: 'add', name: 'Adder (Σ)', short: 'Adder\nΣ', cat: 'op', sym: 'Σ', desc: 'Adds up to three signals (e.g. FDM multiplexer, or signal + interference).', ins: [IN('a', '1', 'l', true), IN('b', '2', 'l', true), IN('c', '3', 'l', true)], out: true, params: [] },
  // instruments
  { kind: 'scope', name: 'Oscilloscope', short: 'Oscilloscope', cat: 'inst', sym: 'CH1 / CH2', desc: 'Shows up to two signals against time.', ins: [IN('a', 'CH1'), IN('b', 'CH2', 'l', true)], out: false, params: [] },
  { kind: 'spec', name: 'Spectrum Analyzer', short: 'Spectrum\nAnalyzer', cat: 'inst', sym: '|S(f)|', desc: 'Shows the amplitude spectrum of the signal.', ins: [IN('in', 'in')], out: false, params: [] },
  { kind: 'pwr', name: 'Power Meter', short: 'Power\nMeter', cat: 'inst', sym: 'P', desc: 'Average power (1 Ω load), RMS and peak value.', ins: [IN('in', 'in')], out: false, params: [] },
  { kind: 'const', name: 'Constellation Diagram', short: 'Constellation', cat: 'inst', sym: 'I / Q', desc: 'I / Q points of a digitally modulated signal (one per symbol).', ins: [IN('in', 'in')], out: false, params: [] },
]
/* block registry shared by the labs that use the block-diagram canvas (Communication, Signal Processing) */
const REG = new Map<string, BlockDef>()
const CAT_COLOR = new Map<string, string>()
export const registerKit = (defs: BlockDef[], cats: CatDef[]) => { defs.forEach(d => REG.set(d.kind, d)); cats.forEach(c => { if (!CAT_COLOR.has(c.id)) CAT_COLOR.set(c.id, c.color) }) }
registerKit(DEFS, CATS)
export const defOf = (kind: string) => REG.get(kind)!
export const catColor = (c: Cat) => CAT_COLOR.get(c) || '#94a3b8'
export const MOD_KINDS = ['am', 'dsb', 'fm', 'pm', 'ask', 'fsk', 'psk', 'qpsk', 'pwm']
export const DEMOD_KINDS = ['env', 'coh', 'fmd', 'pmd', 'askd', 'fskd', 'pskd', 'qpskd']
export const SCHEME_NAME: Record<string, string> = { am: 'AM (DSB-LC)', dsb: 'DSB-SC', fm: 'FM', pm: 'PM', ask: 'ASK (OOK)', fsk: 'BFSK', psk: 'BPSK', qpsk: 'QPSK', pwm: 'PWM', fdm: 'FDM (DSB-SC)' }

/* port position relative to the block's top-left corner */
export const portPos = (b: Block, port: string | null): [number, number] => {
  const d = defOf(b.kind)
  if (port == null) return [b.x + BW, b.y + BH / 2]
  const p = d.ins.find(q => q.id === port)
  if (!p) return [b.x, b.y + BH / 2]
  const same = d.ins.filter(q => q.side === p.side), k = same.indexOf(p), n = same.length
  if (p.side === 't') return [b.x + (BW * (k + 1)) / (n + 1), b.y]
  if (p.side === 'b') return [b.x + (BW * (k + 1)) / (n + 1), b.y + BH]
  return [b.x, b.y + (BH * (k + 1)) / (n + 1)]
}

export const newBlock = (kind: string, x: number, y: number, id: string, p: Record<string, number | string> = {}): Block => {
  const d = defOf(kind)
  const dp: Record<string, number | string> = {}
  d.params.forEach(q => { dp[q.k] = q.def })
  return { id, kind, x, y, p: { ...dp, ...p } }
}
export const nextId = (g: Graph, kind: string) => { let i = 1; while (g.blocks.some(b => b.id === `${kind}${i}`)) i++; return `${kind}${i}` }
export const num = (b: Block, k: string) => { const v = Number(b.p[k]); return isFinite(v) ? v : Number(defOf(b.kind).params.find(q => q.k === k)?.def) || 0 }
export const blockTitle = (g: Graph, b: Block) => {
  const d = defOf(b.kind), same = g.blocks.filter(x => x.kind === b.kind)
  return same.length > 1 ? `${d.name} ${same.indexOf(b) + 1}` : d.name
}

/* ─────────────────────────── DSP helpers ─────────────────────────── */

const biquad = (x: number[], type: 'lp' | 'hp' | 'bp', f0: number, fs: number, Q: number) => {
  const w = (2 * Math.PI * Math.min(f0, fs * 0.45)) / fs, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * Q)
  let b0: number, b1: number, b2: number
  if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2 } else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2 } else { b0 = al; b1 = 0; b2 = -al }
  const a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al
  const y = new Array<number>(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v
  }
  return y
}
/** Butterworth low / high pass of even order */
const butter = (x: number[], type: 'lp' | 'hp', f: number, fs: number, order = 4) => {
  let y = x
  const N = Math.max(2, Math.round(order / 2) * 2)
  for (let k = 1; k <= N / 2; k++) y = biquad(y, type, f, fs, 1 / (2 * Math.cos(((2 * k - 1) * Math.PI) / (2 * N))))
  return y
}
const lpf = (x: number[], f: number, fs: number) => butter(x, 'lp', f, fs, 4)
const bandpass = (x: number[], f0: number, bw: number, fs: number) => biquad(biquad(x, 'bp', f0, fs, (0.64 * f0) / bw), 'bp', f0, fs, (0.64 * f0) / bw)
const peakAbs = (v: number[]) => { let m = 0; for (const q of v) if (Math.abs(q) > m) m = Math.abs(q); return m || 1 }
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1)
export const power = (v: number[]) => v.reduce((a, b) => a + b * b, 0) / (v.length || 1)
const waveAt = (w: number, ph: number) => { const p = ph - Math.floor(ph); return w === 1 ? (p < 0.5 ? 1 : -1) : w === 2 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : Math.cos(2 * Math.PI * ph) }

/** instantaneous phase (unwrapped) and frequency of a band-pass signal around fc by quadrature mixing */
const quadrature = (x: number[], fc: number, ph: number, fs: number, cut: number) => {
  const dt = 1 / fs
  const I = lpf(x.map((v, i) => v * Math.cos(2 * Math.PI * fc * i * dt + ph)), cut, fs)
  const Q = lpf(x.map((v, i) => -v * Math.sin(2 * Math.PI * fc * i * dt + ph)), cut, fs)
  const phase: number[] = [], freq: number[] = []
  let prev = 0, acc = 0
  for (let i = 0; i < x.length; i++) {
    const p = Math.atan2(Q[i], I[i])
    let d = p - prev
    while (d > Math.PI) d -= 2 * Math.PI
    while (d < -Math.PI) d += 2 * Math.PI
    prev = p; acc += i ? d : p
    phase.push(acc); freq.push(i ? d / (2 * Math.PI * dt) : 0)
  }
  return { I, Q, phase, freq }
}
/** decide one bit per period from a soft signal: value at 60 % of each bit, above the threshold = 1 */
const decide = (soft: number[], rate: number, fs: number, nbits: number, th: number) => {
  let s = ''
  for (let k = 0; k < nbits; k++) { const i = Math.min(soft.length - 1, Math.round(((k + 0.6) / rate) * fs)); s += soft[i] > th ? '1' : '0' }
  return s
}
const nrz = (bits: string, rate: number, fs: number, n: number) => Array.from({ length: n }, (_, i) => Number(bits[Math.min(bits.length - 1, Math.floor((i / fs) * rate))] || 0))

/* ─────────────────────────── simulation ─────────────────────────── */

export type Issue = { block?: string; msg: string }
export type Sim = { t: number[]; fs: number; dur: number; sig: Record<string, Sig>; errors: Issue[]; warn: string[] }

const needCarrier = (c: Sig | undefined) => c && c.meta.fc != null

export const simulate = (g: Graph): Sim => {
  const errors: Issue[] = [], warn: string[] = []
  const srcs = g.blocks.filter(b => defOf(b.kind).cat === 'src')
  const fail = (msg: string): Sim => ({ t: [], fs: 1, dur: 0, sig: {}, errors: [{ msg }], warn })
  if (!g.blocks.length) return fail('The canvas is empty: drag blocks from the Components Library, or press Load reference setup.')
  if (!srcs.length) return fail('Add a signal source (Message, Carrier or Data Generator).')
  // sampling rate and window from the fastest / slowest signals in the setup
  let fmax = 1e3, fp = 0
  for (const b of g.blocks) {
    if (b.kind === 'carrier') fmax = Math.max(fmax, num(b, 'fc'))
    if (b.kind === 'msg') fmax = Math.max(fmax, num(b, 'fm') * (num(b, 'wave') ? 8 : 1))
    if (b.kind === 'data') fmax = Math.max(fmax, num(b, 'rate') * 4)
    if (b.kind === 'pwm') fp = Math.max(fp, num(b, 'fp'))
  }
  const carriers = g.blocks.filter(b => b.kind === 'carrier').map(b => num(b, 'fc'))
  for (const b of g.blocks) if (b.kind === 'fm' || b.kind === 'fsk') fmax = Math.max(fmax, Math.max(0, ...carriers) + num(b, 'dev'))
  const fs = Math.max(20 * fmax, 200e3, fp * 100)
  const msgs = g.blocks.filter(b => b.kind === 'msg').map(b => num(b, 'fm')), datas = g.blocks.filter(b => b.kind === 'data')
  let dur = datas.length
    ? Math.max(...datas.map(b => { const n = String(b.p.bits || '0').length; return (n + (n % 2)) / num(b, 'rate') }))
    : (g.blocks.some(b => b.kind === 'pwm') ? 4 : 3) / Math.min(...(msgs.length ? msgs : [1e3]))
  const NMAX = 60000
  if (dur * fs > NMAX) { dur = NMAX / fs; warn.push(`Only the first ${fmtEng(dur, 's')} is simulated: the carrier is very fast compared with the message.`) }
  const n = Math.max(400, Math.ceil(dur * fs)), dt = 1 / fs
  const t = Array.from({ length: n }, (_, i) => i * dt)

  const byId = new Map(g.blocks.map(b => [b.id, b]))
  const sig: Record<string, Sig> = {}
  const state = new Map<string, 'busy' | 'done'>()
  const inputOf = (b: Block, port: string) => { const w = g.wires.find(x => x.to === b.id && x.port === port); return w ? { w, s: eval_(w.from) } : undefined }

  const eval_ = (id: string): Sig | undefined => {
    if (state.get(id) === 'done') return sig[id]
    if (state.get(id) === 'busy') { errors.push({ block: id, msg: 'Feedback loop: a signal path returns to this block.' }); return undefined }
    const b = byId.get(id)
    if (!b) return undefined
    state.set(id, 'busy')
    const out = run(b)
    state.set(id, 'done')
    if (out) sig[id] = out
    return out
  }

  const run = (b: Block): Sig | undefined => {
    const d = defOf(b.kind)
    const ins: Record<string, Sig | undefined> = {}
    let missing = false, upstreamFailed = false
    for (const p of d.ins) {
      const r = inputOf(b, p.id)
      if (!r) { if (!p.optional) { errors.push({ block: b.id, msg: `${d.name}: connect the ${p.label} input.` }); missing = true } continue }
      if (!r.s) upstreamFailed = true
      ins[p.id] = r.s
    }
    if (b.kind === 'add' && !d.ins.some(p => ins[p.id])) { if (!upstreamFailed) errors.push({ block: b.id, msg: 'Adder: connect at least one input.' }); return undefined }
    if (missing || upstreamFailed) return undefined
    const err = (msg: string) => { errors.push({ block: b.id, msg: `${d.name}: ${msg}` }); return undefined }
    const m = ins.m, c = ins.c, bb = ins.b, x = ins.in
    switch (b.kind) {
      case 'msg': { const fm = num(b, 'fm'), Am = num(b, 'Am'), w = num(b, 'wave'); return { v: t.map(ti => Am * waveAt(w, fm * ti)), meta: { fm, Am } } }
      case 'carrier': { const fc = num(b, 'fc'), Ac = num(b, 'Ac'), ph = (num(b, 'ph') * Math.PI) / 180; return { v: t.map(ti => Ac * Math.cos(2 * Math.PI * fc * ti + ph)), meta: { fc, Ac, ph } } }
      case 'data': {
        const bits = String(b.p.bits || '0').replace(/[^01]/g, '') || '0', rate = num(b, 'rate')
        return { v: nrz(bits, rate, fs, n), meta: { bits, rate } }
      }
      case 'noise': { const r = rng(num(b, 'seed') || 7), sd = num(b, 'sd'); return { v: t.map(() => sd * gauss(r)), meta: {} } }
      case 'am': case 'dsb': case 'fm': case 'pm': {
        if (!needCarrier(c)) return err('the c(t) input must come from a Carrier Generator.')
        const fc = c!.meta.fc!, Ac = c!.meta.Ac ?? peakAbs(c!.v), ph = c!.meta.ph || 0, pk = peakAbs(m!.v)
        const base: Meta = { fc, Ac, ph, fm: m!.meta.fm, Am: m!.meta.Am ?? pk, scheme: b.kind }
        if (b.kind === 'am') { const mu = num(b, 'mu'); if (mu > 1) warn.push(`Over-modulation (μ = ${mu}): the envelope crosses zero, so an envelope detector distorts.`); return { v: c!.v.map((cv, i) => cv * (1 + (mu * m!.v[i]) / pk)), meta: { ...base, mu } } }
        if (b.kind === 'dsb') return { v: c!.v.map((cv, i) => cv * m!.v[i]), meta: base }
        if (b.kind === 'pm') { const kp = num(b, 'kp'); return { v: t.map((ti, i) => Ac * Math.cos(2 * Math.PI * fc * ti + ph + (kp * m!.v[i]) / pk)), meta: { ...base, kp } } }
        const dev = num(b, 'dev')
        let phase = ph
        return { v: t.map((_, i) => { const y = Ac * Math.cos(phase); phase += 2 * Math.PI * (fc + (dev * m!.v[i]) / pk) * dt; return y }), meta: { ...base, dev } }
      }
      case 'ask': case 'fsk': case 'psk': case 'qpsk': {
        if (!needCarrier(c)) return err('the c(t) input must come from a Carrier Generator.')
        if (!bb!.meta.bits) return err('the b(t) input must come from a Data Generator.')
        const fc = c!.meta.fc!, Ac = c!.meta.Ac ?? peakAbs(c!.v), ph = c!.meta.ph || 0, rate = bb!.meta.rate!, bits = bb!.meta.bits!
        const base: Meta = { fc, Ac, ph, rate, bits, scheme: b.kind, bps: b.kind === 'qpsk' ? 2 : 1 }
        const bit = bb!.v
        if (b.kind === 'ask') return { v: c!.v.map((cv, i) => (bit[i] > 0.5 ? cv : 0)), meta: base }
        if (b.kind === 'psk') return { v: c!.v.map((cv, i) => (bit[i] > 0.5 ? cv : -cv)), meta: base }
        if (b.kind === 'fsk') {
          const dev = num(b, 'dev')
          if (dev >= fc) return err('the frequency shift must be smaller than the carrier frequency.')
          let phase = ph
          return { v: t.map((_, i) => { const y = Ac * Math.cos(phase); phase += 2 * Math.PI * (bit[i] > 0.5 ? fc + dev : fc - dev) * dt; return y }), meta: { ...base, dev } }
        }
        const padded = bits.length % 2 ? bits + '0' : bits
        if (padded !== bits) warn.push('QPSK sends two bits per symbol: a 0 was added to make the number of bits even.')
        const v = t.map(ti => {
          const k = Math.min(padded.length / 2 - 1, Math.floor((ti * rate) / 2))
          const I = padded[2 * k] === '1' ? 1 : -1, Q = padded[2 * k + 1] === '1' ? 1 : -1
          return (Ac / Math.SQRT2) * (I * Math.cos(2 * Math.PI * fc * ti + ph) - Q * Math.sin(2 * Math.PI * fc * ti + ph))
        })
        return { v, meta: { ...base, bits: padded } }
      }
      case 'pwm': {
        const f = num(b, 'fp'), A = num(b, 'A'), pk = peakAbs(m!.v)
        if (m!.meta.fm && f < 5 * m!.meta.fm) warn.push('Use a pulse frequency well above the message frequency (at least 5×).')
        return { v: t.map((ti, i) => ((ti * f) % 1 < 0.5 + (0.45 * m!.v[i]) / pk ? A : 0)), meta: { fm: m!.meta.fm, Am: m!.meta.Am, fp: f, scheme: 'pwm' } }
      }
      case 'awgn': {
        const snr = num(b, 'snr'), gain = num(b, 'gain'), P = power(x!.v) * gain * gain
        const sd = Math.sqrt(P / Math.pow(10, snr / 10)), r = rng(11)
        return { v: x!.v.map(v => gain * v + sd * gauss(r)), meta: { ...x!.meta, Ac: x!.meta.Ac != null ? x!.meta.Ac * gain : undefined, snr } }
      }
      case 'env': {
        const fm = x!.meta.fm, fc = x!.meta.fc
        let cut = num(b, 'cut') || (fm ? 3 * fm : x!.meta.rate ? 2 * x!.meta.rate : fc ? fc / 20 : 2e3)
        if (fc && cut >= fc / 2) { warn.push('Envelope detector: the filter cut-off must be well below the carrier frequency.'); cut = Math.min(cut, fc / 4) }
        if (x!.meta.scheme && x!.meta.scheme !== 'am' && x!.meta.scheme !== 'ask') warn.push(`An envelope detector cannot recover ${SCHEME_NAME[x!.meta.scheme] || x!.meta.scheme}: its message is not in the envelope.`)
        let y = lpf(x!.v.map(Math.abs), cut, fs).map(v => (v * Math.PI) / 2)
        if (num(b, 'dc')) { const mu = mean(y.slice(Math.floor(n * 0.15))); y = y.map(v => v - mu) }
        return { v: y, meta: { fm, Am: x!.meta.Am } }
      }
      case 'coh': {
        if (!needCarrier(c)) return err('the LO input must come from a Carrier Generator (local oscillator).')
        const fm = x!.meta.fm, A = c!.meta.Ac ?? peakAbs(c!.v)
        if (x!.meta.fc != null && Math.abs(x!.meta.fc - c!.meta.fc!) > 1) warn.push(`Coherent detector: the local oscillator (${fmtEng(c!.meta.fc!, 'Hz')}) differs from the received carrier (${fmtEng(x!.meta.fc, 'Hz')}).`)
        const dph = Math.abs(((((c!.meta.ph || 0) - (x!.meta.ph || 0)) * 180) / Math.PI + 540) % 360 - 180)
        if (x!.meta.fc != null && dph > 20) warn.push(`Coherent detector: the local oscillator is ${dph.toFixed(0)}° out of phase, so the output is reduced by cos(${dph.toFixed(0)}°) = ${Math.cos((dph * Math.PI) / 180).toFixed(2)}.`)
        const cut = num(b, 'cut') || (fm ? 3 * fm : c!.meta.fc! / 5)
        let y = lpf(x!.v.map((v, i) => (2 * v * c!.v[i]) / (A * A)), cut, fs)
        if (x!.meta.scheme === 'am') { const mu = mean(y.slice(Math.floor(n * 0.15))); y = y.map(v => v - mu) }
        return { v: y, meta: { fm, Am: x!.meta.Am } }
      }
      case 'fmd': case 'pmd': case 'fskd': {
        const fc = x!.meta.fc
        if (fc == null) return err('the input must be a modulated signal (its carrier frequency is unknown).')
        const q = quadrature(x!.v, fc, x!.meta.ph || 0, fs, fc / 2)
        if (b.kind === 'fskd') {
          if (!x!.meta.bits) return err('the input must be an FSK signal from a Data Generator.')
          const soft = lpf(q.freq, x!.meta.rate! * 2, fs)
          const out = decide(soft, x!.meta.rate!, fs, x!.meta.bits.length, 0)
          return { v: nrz(out, x!.meta.rate!, fs, n), meta: { bitsOut: out, rate: x!.meta.rate, bits: x!.meta.bits } }
        }
        if (b.kind === 'fmd') {
          if (x!.meta.scheme && !['fm', 'pm'].includes(x!.meta.scheme)) warn.push(`An FM discriminator cannot recover ${SCHEME_NAME[x!.meta.scheme] || x!.meta.scheme}.`)
          const k = x!.meta.dev && x!.meta.Am ? x!.meta.Am / x!.meta.dev : 1e-3
          return { v: lpf(q.freq, (x!.meta.fm || 1e3) * 4, fs).map(v => v * k), meta: { fm: x!.meta.fm, Am: x!.meta.Am } }
        }
        if (x!.meta.scheme && !['fm', 'pm'].includes(x!.meta.scheme)) warn.push(`A phase detector cannot recover ${SCHEME_NAME[x!.meta.scheme] || x!.meta.scheme}.`)
        const ph = lpf(q.phase, (x!.meta.fm || 1e3) * 4, fs), mu = mean(ph.slice(Math.floor(n * 0.15)))
        const k = x!.meta.kp && x!.meta.Am ? x!.meta.Am / x!.meta.kp : 1
        return { v: ph.map(v => (v - mu) * k), meta: { fm: x!.meta.fm, Am: x!.meta.Am } }
      }
      case 'askd': {
        if (!x!.meta.bits) return err('the input must be an ASK signal from a Data Generator.')
        const rate = x!.meta.rate!, env = lpf(x!.v.map(Math.abs), rate * 2, fs)
        const s = env.slice(Math.floor(fs / rate / 2)), th = (Math.max(...s) + Math.min(...s)) / 2
        const out = decide(env, rate, fs, x!.meta.bits.length, th)
        return { v: nrz(out, rate, fs, n), meta: { bitsOut: out, rate, bits: x!.meta.bits } }
      }
      case 'pskd': case 'qpskd': {
        if (!needCarrier(c)) return err('the LO input must come from a Carrier Generator (local oscillator).')
        if (!x!.meta.bits) return err(`the input must be a ${b.kind === 'pskd' ? 'BPSK' : 'QPSK'} signal from a Data Generator.`)
        const rate = x!.meta.rate!, fc = c!.meta.fc!, ph = c!.meta.ph || 0, A = c!.meta.Ac ?? peakAbs(c!.v)
        if (b.kind === 'pskd') {
          const soft = lpf(x!.v.map((v, i) => (2 * v * c!.v[i]) / (A * A)), rate * 2, fs)
          const out = decide(soft, rate, fs, x!.meta.bits.length, 0)
          return { v: nrz(out, rate, fs, n), meta: { bitsOut: out, rate, bits: x!.meta.bits } }
        }
        const sr = rate / 2, I = lpf(x!.v.map((v, i) => 2 * v * Math.cos(2 * Math.PI * fc * t[i] + ph)), sr * 2, fs), Q = lpf(x!.v.map((v, i) => -2 * v * Math.sin(2 * Math.PI * fc * t[i] + ph)), sr * 2, fs)
        let out = ''
        for (let k = 0; k < x!.meta.bits.length / 2; k++) { const i = Math.min(n - 1, Math.round(((k + 0.6) / sr) * fs)); out += (I[i] > 0 ? '1' : '0') + (Q[i] > 0 ? '1' : '0') }
        return { v: nrz(out, rate, fs, n), meta: { bitsOut: out, rate, bits: x!.meta.bits } }
      }
      case 'lpf': return { v: butter(x!.v, 'lp', num(b, 'f'), fs, num(b, 'order')), meta: { ...x!.meta } }
      case 'hpf': return { v: butter(x!.v, 'hp', num(b, 'f'), fs, num(b, 'order')), meta: { ...x!.meta } }
      case 'bpf': return { v: bandpass(x!.v, num(b, 'f'), num(b, 'bw'), fs), meta: { ...x!.meta, fc: x!.meta.fc != null || x!.meta.scheme ? num(b, 'f') : x!.meta.fc } }
      case 'mix': { const a = ins.a!, y = ins.b!; return { v: a.v.map((v, i) => v * y.v[i]), meta: { fm: a.meta.fm ?? y.meta.fm, Am: a.meta.Am ?? y.meta.Am } } }
      case 'add': {
        const list = [ins.a, ins.b, ins.c].filter(Boolean) as Sig[]
        const v = t.map((_, i) => list.reduce((s, q) => s + q.v[i], 0))
        return { v, meta: list.length === 1 ? { ...list[0].meta } : { scheme: list.every(q => q.meta.scheme === 'dsb') ? 'fdm' : undefined } }
      }
      default: return undefined // instruments have no output
    }
  }
  for (const b of g.blocks) eval_(b.id)
  // instruments: check their inputs too (they have no output)
  return { t, fs, dur, sig, errors, warn: [...new Set(warn)] }
}

/* ─────────────────────────── analysis ─────────────────────────── */

/** Pearson correlation of rec against ref, best over small delays (filters delay the output) */
export const matchScore = (rec: number[], ref: number[], fs: number, maxDelay: number) => {
  const n = Math.min(rec.length, ref.length), step = Math.max(1, Math.floor(n / 1500)), s0 = Math.floor(n * 0.15)
  const L = Math.min(Math.floor(maxDelay * fs / step), Math.floor((n - s0) / step / 3))
  let best = 0
  for (let lag = 0; lag <= L; lag++) {
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, k = 0
    for (let i = s0; i + lag * step < n; i += step) { const a = rec[i + lag * step], b = ref[i]; sx += a; sy += b; sxx += a * a; syy += b * b; sxy += a * b; k++ }
    const cov = sxy - (sx * sy) / k, va = sxx - (sx * sx) / k, vb = syy - (sy * sy) / k
    const r = va > 1e-18 && vb > 1e-18 ? cov / Math.sqrt(va * vb) : 0
    if (Math.abs(r) > Math.abs(best)) best = r
  }
  return best
}

export type Recovery = { block: string; title: string; kind: 'analog' | 'digital'; source?: string; sourceTitle?: string; score?: number; inverted?: boolean; sent?: string; got?: string; errors?: number }

/** for every receiver output that is not processed further: which source it recovers and how well */
export const recoveries = (g: Graph, sim: Sim): Recovery[] => {
  const processing = (id: string) => g.wires.some(w => w.from === id && defOf(g.blocks.find(b => b.id === w.to)?.kind || 'scope').cat !== 'inst')
  const outs = g.blocks.filter(b => (DEMOD_KINDS.includes(b.kind) || ['lpf', 'hpf', 'bpf'].includes(b.kind)) && sim.sig[b.id] && !processing(b.id))
  const msgs = g.blocks.filter(b => b.kind === 'msg' && sim.sig[b.id]), datas = g.blocks.filter(b => b.kind === 'data' && sim.sig[b.id])
  const res: Recovery[] = []
  for (const b of outs) {
    const s = sim.sig[b.id], title = blockTitle(g, b)
    if (s.meta.bitsOut != null) {
      const sent = s.meta.bits || '', got = s.meta.bitsOut
      let e = 0
      for (let i = 0; i < sent.length; i++) if (sent[i] !== got[i]) e++
      const src = datas.find(d => String(d.p.bits).replace(/[^01]/g, '') === sent.slice(0, String(d.p.bits).length)) || datas[0]
      res.push({ block: b.id, title, kind: 'digital', source: src?.id, sourceTitle: src ? blockTitle(g, src) : undefined, sent, got, errors: e })
      continue
    }
    if (!msgs.length) continue
    let best: { id: string; r: number } | null = null
    for (const m of msgs) {
      const r = matchScore(s.v, sim.sig[m.id].v, sim.fs, 0.35 / (num(m, 'fm') || 1e3))
      if (!best || Math.abs(r) > Math.abs(best.r)) best = { id: m.id, r }
    }
    if (best) { const m = g.blocks.find(x => x.id === best!.id)!; res.push({ block: b.id, title, kind: 'analog', source: m.id, sourceTitle: blockTitle(g, m), score: Math.abs(best.r), inverted: best.r < 0 }) }
  }
  return res
}

/** occupied band of a spectrum: where the amplitude is above 3 % of the peak, with a margin */
export const specWindow = (f: number[], a: number[]) => {
  const pk = Math.max(...a.slice(1)) || 1
  let lo = -1, hi = -1
  for (let i = 1; i < a.length; i++) if (a[i] > pk * 0.03) { if (lo < 0) lo = i; hi = i }
  if (lo < 0) return { fmin: 0, fmax: f[f.length - 1] }
  const span = Math.max(f[hi] - f[lo], f[Math.min(f.length - 1, 8)] * 4)
  return { fmin: Math.max(0, f[lo] - span * 0.35), fmax: Math.min(f[f.length - 1], f[hi] + span * 0.35) }
}
export const spectrumOf = (s: Sig, fs: number) => { const sp = spectrum(s.v, fs); return { ...sp, ...specWindow(sp.f, sp.a) } }

/** I / Q point per symbol of a digitally modulated signal (correlation over the middle of each symbol) */
export const iqPoints = (s: Sig, fs: number): [number, number][] => {
  const m = s.meta
  if (m.fc == null || !m.rate || !m.bits) return []
  const bps = m.bps || 1, sr = m.rate / bps, ns = Math.floor(m.bits.length / bps), pts: [number, number][] = []
  const A = m.Ac || 1
  for (let k = 0; k < ns; k++) {
    const a = Math.floor(((k + 0.1) / sr) * fs), b = Math.min(s.v.length, Math.floor(((k + 0.9) / sr) * fs))
    let I = 0, Q = 0
    for (let i = a; i < b; i++) { const w = 2 * Math.PI * m.fc * (i / fs) + (m.ph || 0); I += s.v[i] * Math.cos(w); Q -= s.v[i] * Math.sin(w) }
    const L = Math.max(1, b - a)
    pts.push([(2 * I) / L / A, (2 * Q) / L / A])
  }
  return pts
}

/** measured AM envelope extremes (Vmax, Vmin) from the local peaks of the modulated wave */
export const envelopeExtremes = (v: number[]) => {
  const peaks: number[] = []
  const s0 = Math.floor(v.length * 0.05)
  for (let i = Math.max(1, s0); i < v.length - 1; i++) if (v[i] > v[i - 1] && v[i] >= v[i + 1] && v[i] > 0) peaks.push(v[i])
  if (!peaks.length) return { vmax: 0, vmin: 0 }
  return { vmax: Math.max(...peaks), vmin: Math.max(0, Math.min(...peaks)) }
}

/** theory for the first modulator of the setup: rows of [quantity, value, unit, number] for the Observation table */
export type ObsRow = { q: string; v: number; unit: string; show: string }
export const theory = (g: Graph, sim: Sim | null): { scheme: string; info: [string, string][]; rows: ObsRow[] } => {
  const mod = g.blocks.find(b => MOD_KINDS.includes(b.kind) && sim?.sig[b.id])
  const rows: ObsRow[] = [], info: [string, string][] = []
  const row = (q: string, v: number, unit = '') => rows.push({ q, v, unit, show: unit === '%' ? `${v.toFixed(1)} %` : unit ? fmtEng(v, unit, 3) : +v.toFixed(3) + '' })
  if (!mod || !sim) return { scheme: '', info, rows }
  const m = sim.sig[mod.id].meta
  const fdm = g.blocks.filter(b => b.kind === 'dsb').length > 1 && g.blocks.some(b => b.kind === 'add')
  const scheme = fdm ? 'fdm' : mod.kind
  const fm = m.fm || 0, fc = m.fc || 0
  if (fm) info.push(['fm', fmtEng(fm, 'Hz')])
  if (fc) info.push(['fc', fmtEng(fc, 'Hz')])
  if (m.rate) info.push(['Rb', fmtEng(m.rate, 'bps')])
  if (scheme === 'am') {
    const mu = m.mu ?? 0, Ac = m.Ac ?? 1
    info.push(['μ', String(mu)])
    const ex = envelopeExtremes(sim.sig[mod.id].v)
    row('Vmax (measured on s(t))', ex.vmax, 'V'); row('Vmin (measured on s(t))', ex.vmin, 'V')
    row('Modulation index μ = (Vmax − Vmin)/(Vmax + Vmin)', (Ac * (1 + mu) - Ac * Math.abs(1 - mu)) / (Ac * (1 + mu) + Ac * Math.abs(1 - mu)))
    row('Lower sideband fc − fm', fc - fm, 'Hz'); row('Upper sideband fc + fm', fc + fm, 'Hz'); row('Bandwidth 2fm', 2 * fm, 'Hz')
    row('Total power Pt / Pc = 1 + μ²/2', 1 + (mu * mu) / 2); row('Efficiency η = μ²/(2 + μ²)', (100 * mu * mu) / (2 + mu * mu), '%')
  } else if (scheme === 'dsb') {
    row('Lower sideband fc − fm', fc - fm, 'Hz'); row('Upper sideband fc + fm', fc + fm, 'Hz'); row('Bandwidth 2fm', 2 * fm, 'Hz'); row('Power in the carrier', 0, '%')
  } else if (scheme === 'fm') {
    const dev = m.dev || 0, beta = fm ? dev / fm : 0
    info.push(['β', beta.toFixed(2)])
    row('Frequency deviation Δf', dev, 'Hz'); row('Modulation index β = Δf / fm', beta); row('Maximum frequency fc + Δf', fc + dev, 'Hz'); row('Minimum frequency fc − Δf', fc - dev, 'Hz'); row('Carson bandwidth 2(Δf + fm)', 2 * (dev + fm), 'Hz')
  } else if (scheme === 'pm') {
    const kp = m.kp || 0
    info.push(['Δφ', `${kp} rad`])
    row('Phase deviation Δφ (rad)', kp); row('Equivalent frequency deviation Δφ·fm', kp * fm, 'Hz'); row('Bandwidth 2(Δφ + 1)fm', 2 * (kp + 1) * fm, 'Hz')
  } else if (['ask', 'fsk', 'psk', 'qpsk'].includes(scheme)) {
    const rb = m.rate || 1
    row('Bit rate Rb', rb, 'bps'); row('Bit duration Tb = 1/Rb', 1 / rb, 's')
    if (scheme === 'qpsk') { row('Symbol rate Rs = Rb/2', rb / 2, 'Bd'); row('Bandwidth ≈ Rb (null-to-null)', rb, 'Hz') }
    else if (scheme === 'fsk') { const dev = m.dev || 0; row('Mark frequency f₁ = fc + Δf', fc + dev, 'Hz'); row('Space frequency f₀ = fc − Δf', fc - dev, 'Hz'); row('Bandwidth ≈ 2Δf + 2Rb', 2 * dev + 2 * rb, 'Hz') }
    else row('Bandwidth ≈ 2Rb (null-to-null)', 2 * rb, 'Hz')
  } else if (scheme === 'pwm') {
    row('Pulse frequency fp', m.fp || 0, 'Hz'); row('Pulse period Tp', 1 / (m.fp || 1), 's'); row('Minimum width (duty)', 5, '%'); row('Maximum width (duty)', 95, '%')
  } else if (scheme === 'fdm') {
    const cs = g.blocks.filter(b => b.kind === 'carrier').map(b => num(b, 'fc')).sort((a, b) => a - b)
    const ms = g.blocks.filter(b => b.kind === 'msg').map(b => num(b, 'fm'))
    row('Number of channels', g.blocks.filter(b => b.kind === 'dsb').length)
    cs.forEach((f, i) => row(`Sub-carrier ${i + 1}`, f, 'Hz'))
    if (cs.length > 1 && ms.length) row('Total band occupied', cs[cs.length - 1] - cs[0] + 2 * Math.max(...ms), 'Hz')
  }
  return { scheme, info: [...info, ['Modulation Type', SCHEME_NAME[scheme] || scheme]], rows }
}

/* ─────────────────────────── reference setups ─────────────────────────── */

type R = [string, string, number, number, Record<string, number | string>?]
const build = (bs: R[], ws: [string, string, string?][]): Graph => ({
  blocks: bs.map(([id, kind, x, y, p]) => newBlock(kind, x, y, id, p)),
  wires: ws.map(([from, to, port], i) => ({ id: `w${i + 1}`, from, to, port: port || 'in' })),
})
const analog = (mod: string, demod: string, fc: number, mp: Record<string, number | string>, coherentLO = false, extra: R[] = []) => build(
  [['m', 'msg', 30, 150, { fm: 1e3, Am: 1 }], ['c', 'carrier', 220, 20, { fc, Ac: 2 }], ['mod', mod, 220, 150, mp], ['ch', 'awgn', 410, 150, { snr: 30 }],
    ['dm', demod, 600, 150], ['sc', 'scope', 800, 150], ['sp', 'spec', 410, 290], ...extra],
  [['m', 'mod', 'm'], ['c', 'mod', 'c'], ['mod', 'ch'], ['ch', 'dm'], ['dm', 'sc', 'a'], ['mod', 'sp'], ...(coherentLO ? [['c', 'dm', 'c'] as [string, string, string]] : [])],
)
const digital = (mod: string, demod: string, mp: Record<string, number | string> = {}, bits = '1011001', coherentLO = false) => build(
  [['d', 'data', 30, 150, { bits, rate: 2e3 }], ['c', 'carrier', 220, 20, { fc: 20e3, Ac: 1 }], ['mod', mod, 220, 150, mp], ['ch', 'awgn', 410, 150, { snr: 20 }],
    ['dm', demod, 600, 150], ['sc', 'scope', 800, 150], ['cs', 'const', 410, 290]],
  [['d', 'mod', 'b'], ['c', 'mod', 'c'], ['mod', 'ch'], ['ch', 'dm'], ['dm', 'sc', 'a'], ['ch', 'cs'], ...(coherentLO ? [['c', 'dm', 'c'] as [string, string, string]] : [])],
)

export const REFERENCE: Record<string, () => Graph> = {
  am: () => analog('am', 'env', 100e3, { mu: 0.7 }),
  fm: () => analog('fm', 'fmd', 20e3, { dev: 5e3 }),
  pm: () => analog('pm', 'pmd', 20e3, { kp: 2 }),
  dsbsc: () => analog('dsb', 'coh', 20e3, {}, true),
  ask: () => digital('ask', 'askd'),
  fsk: () => digital('fsk', 'fskd', { dev: 8e3 }),
  psk: () => digital('psk', 'pskd', {}, '1011001', true),
  qpsk: () => digital('qpsk', 'qpskd', {}, '10110010', true),
  pwm: () => build(
    [['m', 'msg', 30, 150, { fm: 1e3, Am: 1 }], ['mod', 'pwm', 220, 150, { fp: 20e3 }], ['ch', 'awgn', 410, 150, { snr: 40 }], ['dm', 'lpf', 600, 150, { f: 2e3, order: 4 }], ['sc', 'scope', 800, 150], ['sp', 'spec', 410, 290]],
    [['m', 'mod', 'm'], ['mod', 'ch'], ['ch', 'dm'], ['dm', 'sc', 'a'], ['mod', 'sp']]),
  multiplexing: () => build(
    [['m1', 'msg', 20, 20, { fm: 1e3 }], ['m2', 'msg', 20, 160, { fm: 1.6e3 }], ['m3', 'msg', 20, 300, { fm: 2.3e3 }],
      ['c1', 'carrier', 190, 90, { fc: 20e3, Ac: 1 }], ['c2', 'carrier', 190, 230, { fc: 30e3, Ac: 1 }], ['c3', 'carrier', 190, 370, { fc: 40e3, Ac: 1 }],
      ['d1', 'dsb', 370, 20], ['d2', 'dsb', 370, 160], ['d3', 'dsb', 370, 300],
      ['sum', 'add', 550, 160], ['ch', 'awgn', 720, 160, { snr: 35 }], ['bp', 'bpf', 890, 160, { f: 30e3, bw: 6e3 }], ['dm', 'coh', 1060, 160], ['sc', 'scope', 1230, 160], ['sp', 'spec', 720, 300]],
    [['m1', 'd1', 'm'], ['m2', 'd2', 'm'], ['m3', 'd3', 'm'], ['c1', 'd1', 'c'], ['c2', 'd2', 'c'], ['c3', 'd3', 'c'], ['d1', 'sum', 'a'], ['d2', 'sum', 'b'], ['d3', 'sum', 'c'],
      ['sum', 'ch'], ['ch', 'bp'], ['bp', 'dm'], ['c2', 'dm', 'c'], ['dm', 'sc', 'a'], ['sum', 'sp']]),
}
/** older saved designs used a scheme name instead of an experiment id */
export const refFor = (id?: string, scheme?: string) => {
  const map: Record<string, string> = { 'digital-mod': 'ask', bpsk: 'psk', fdm: 'multiplexing', tdm: 'multiplexing', dsbsc: 'dsbsc' }
  const k = (id && (REFERENCE[id] ? id : map[id])) || (scheme && (REFERENCE[scheme] ? scheme : map[scheme])) || 'am'
  return { key: k, graph: (REFERENCE[k] || REFERENCE.am)() }
}

/** the setup steps of a reference graph, and whether the student's graph already has each of them */
export type Step = { text: string; done: boolean }
export const setupSteps = (ref: Graph, g: Graph): Step[] => {
  const steps: Step[] = []
  const kinds = [...new Set(ref.blocks.map(b => b.kind))]
  for (const k of kinds) {
    const need = ref.blocks.filter(b => b.kind === k).length, have = g.blocks.filter(b => b.kind === k).length
    const nm = defOf(k).name, art = /^[AEIOU]/.test(nm) || /^[FHLMNRSX][A-Z]/.test(nm) ? 'an' : 'a'
    steps.push({ text: `Place ${need > 1 ? `${need} × ` : `${art} `}${nm}`, done: have >= need })
  }
  const seen = new Set<string>()
  for (const w of ref.wires) {
    const a = ref.blocks.find(b => b.id === w.from)!, b = ref.blocks.find(x => x.id === w.to)!
    const key = `${a.kind}>${b.kind}:${w.port}`
    if (seen.has(key)) continue
    seen.add(key)
    const port = defOf(b.kind).ins.find(p => p.id === w.port)
    const done = g.wires.some(x => x.port === w.port && g.blocks.find(q => q.id === x.from)?.kind === a.kind && g.blocks.find(q => q.id === x.to)?.kind === b.kind)
    steps.push({ text: `Wire ${defOf(a.kind).name} → ${defOf(b.kind).name}${defOf(b.kind).ins.length > 1 ? ` (${port?.label})` : ''}`, done })
  }
  return steps
}
