/* ECE Virtual Labs → Signal Processing Lab: explains aliasing, clipping, unstable filters and badly set FFTs. */
import { blockTitle, num, type Graph } from '../comm/engine'
import { fmtEng } from '../circuit/model'
import { explain, type LabIssue } from '../LabIssues'
import { WIN_KEY, type DSim } from './engine'

const RULES: [RegExp, string, string[]][] = [
  [/it aliases/, 'Aliasing', ['Raise the sampling frequency above twice the highest signal frequency.', 'Or lower the signal frequency.']],
  [/clipped/, 'Clipping', ['Raise the full scale of the quantizer above the peak of the signal.', 'Or put a Gain block below 1 in front of it.']],
  [/cut-off must be below fs\/2/, 'Impossible cut-off frequency', ['Choose a cut-off below half of the sampling frequency.', 'Or raise the sampling frequency.']],
  [/zero-padded/, 'FFT longer than the signal', ['Choose a smaller FFT length N.', 'Zero-padding draws a smoother curve but does not separate close frequencies.']],
]
/** main-lobe width of each window, in FFT bins */
const LOBE: Record<string, number> = { rect: 2, hann: 4, hamming: 4, blackman: 6 }

/** leakOk: the experiment is about spectral leakage, so it is shown on purpose */
export const diagnose = (g: Graph, sim: DSim | null, leakOk = false): { issues: LabIssue[]; notes: string[] } => {
  if (!sim || !sim.n) return { issues: [], notes: sim?.warn || [] }
  const { issues, notes } = explain(sim.warn, RULES)
  const hz = (v: number) => fmtEng(v, 'Hz')
  /** tones that reach a block (filters are not followed: what they remove is their purpose) */
  const tonesInto = (id: string, seen = new Set<string>()): number[] => g.wires.filter(w => w.to === id).flatMap(w => {
    const b = g.blocks.find(x => x.id === w.from)
    if (!b || seen.has(b.id)) return []
    seen.add(b.id)
    if (b.kind === 'dsine' || b.kind === 'dsquare') return num(b, 'A') ? [num(b, 'f')] : []
    if (b.kind === 'dtest') return [...(num(b, 'a1') ? [num(b, 'f1')] : []), ...(num(b, 'a2') ? [num(b, 'f2')] : [])]
    return ['fir', 'iir', 'coef', 'dmul', 'conv', 'corr', 'fft', 'sampler'].includes(b.kind) ? [] : tonesInto(b.id, seen)
  })
  for (const b of g.blocks) {
    if (!sim.sig[b.id]) continue
    const where = blockTitle(g, b)
    if (b.kind === 'sampler') {
      const fs = num(b, 'fs')
      for (const f of tonesInto(b.id)) if (fs <= 2 * f) {
        const alias = Math.abs(f - Math.round(f / fs) * fs)
        issues.push({ title: 'Aliasing', block: where, cause: `A ${hz(f)} signal is sampled at only ${hz(fs)}. The Nyquist rate is ${hz(2 * f)}.`, effect: alias < 1e-6 * fs ? 'Every sample falls on the same point of the wave, so the signal looks constant.' : `The samples look like a ${hz(alias)} signal, and no filter can undo this afterwards.`, fix: [`Raise the sampling frequency above ${hz(2 * f)} (${hz(5 * f)} gives a comfortable margin).`, 'Or remove the high frequencies with a low-pass (anti-aliasing) filter before the sampler.'] })
      }
    }
    if (b.kind === 'coef') {
      const r = Math.max(0, ...(sim.filters[b.id]?.poles || []).map(p => Math.hypot(p[0], p[1])))
      if (r > 1 - 1e-6) issues.push({ title: r > 1 + 1e-6 ? 'Unstable filter' : 'Filter on the edge of stability', block: where, cause: `A pole lies ${r > 1 + 1e-6 ? 'outside' : 'on'} the unit circle: |p| = ${r.toFixed(3)}.`, effect: r > 1 + 1e-6 ? 'Every output is fed back larger than before, so the output grows without limit until it overflows.' : 'The output never dies away: it keeps ringing or adding up.', fix: ['Reduce the feedback coefficients a₁, a₂ … until every pole is inside the unit circle.', 'For one feedback term this means |a₁| < 1. Check the sign: a = 1, −0.8 means y[n] = x[n] + 0.8 y[n−1].'] })
    }
    if (b.kind === 'fft') {
      const src = g.wires.find(w => w.to === b.id)?.from, x = src ? sim.sig[src] : undefined
      if (!x) continue
      const N = num(b, 'N'), win = WIN_KEY[num(b, 'win')] || 'hann', df = x.fs / N
      const tones = [...new Set(tonesInto(b.id))].filter(f => f < x.fs / 2).sort((p, q) => p - q)
      for (let i = 1; i < tones.length; i++) if (tones[i] - tones[i - 1] < LOBE[win] * df) {
        const need = Math.ceil((LOBE[win] * x.fs) / (tones[i] - tones[i - 1]))
        issues.push({ title: 'FFT cannot separate the tones', block: where, cause: `${hz(tones[i - 1])} and ${hz(tones[i])} are closer than the resolution of this FFT (${LOBE[win]} bins × ${hz(df)}).`, effect: 'The two peaks merge into one, so the frequency reading is wrong.', fix: [`Use a longer FFT: N = ${2 ** Math.ceil(Math.log2(need))} or more.`, 'Or a window with a narrower main lobe.'] })
      }
      const leak = win === 'rect' && !leakOk ? tones.filter(f => { const k = f / df; return Math.abs(k - Math.round(k)) > 0.05 }) : []
      if (leak.length) issues.push({ title: 'Spectral leakage', block: where, cause: `The FFT record does not hold a whole number of cycles of ${leak.map(hz).join(' and ')}, and the rectangular window cuts it off sharply.`, effect: 'The energy of the tone spreads over many bins and the peak reads too low.', fix: ['Choose a Hann, Hamming or Blackman window.', 'Or choose N and fs so that f × N ÷ fs is a whole number.'] })
    }
  }
  return { issues, notes }
}
