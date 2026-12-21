/* ECE Virtual Labs → Communication Lab: works out why a received signal is distorted, wrong or lost. */
import { fmtEng } from '../circuit/model'
import { explain, type LabIssue } from '../LabIssues'
import { blockTitle, num, power, recoveries, type Block, type Graph, type Sim } from './engine'

const RULES: [RegExp, string, string[]][] = [
  [/^Over-modulation/, 'Over-modulation', ['Lower the modulation index μ to 1 or less.', 'Or use a Coherent Detector instead of an envelope detector.']],
  [/^Envelope detector: the filter cut-off/, 'Carrier ripple in the output', ['Set the cut-off above the message frequency but far below the carrier (0 = automatic).']],
  [/cannot recover/, 'Wrong type of detector', ['Use the detector that matches the modulator: envelope for AM, coherent for DSB-SC, FM discriminator for FM, phase detector for PM.']],
  [/^Coherent detector: the local oscillator .*differs/, 'Wrong carrier frequency at the receiver', ['Set the local oscillator to exactly the same frequency as the transmitter carrier.']],
  [/out of phase/, 'Local oscillator out of phase', ['Set the phase of the local oscillator equal to that of the transmitter carrier.']],
  [/pulse frequency/, 'Pulse frequency too low', ['Raise the pulse frequency to at least 5 times the message frequency.']],
]

export const diagnose = (g: Graph, sim: Sim | null): { issues: LabIssue[]; notes: string[] } => {
  if (!sim || !sim.t.length) return { issues: [], notes: sim?.warn || [] }
  const { issues, notes } = explain(sim.warn, RULES)
  const add = (b: Block, title: string, cause: string, effect: string, ...fix: string[]) => issues.push({ title, block: blockTitle(g, b), cause, effect, fix })
  const from = (b: Block, port = 'in') => { const w = g.wires.find(x => x.to === b.id && (x.port === port || port === '*')); return w ? sim.sig[w.from] : undefined }
  const hz = (v: number) => fmtEng(v, 'Hz')
  const recs = recoveries(g, sim)
  const bad = recs.filter(r => (r.kind === 'digital' ? (r.errors || 0) > 0 : (r.score || 0) < 0.95))
  const quality = bad.map(r => (r.kind === 'digital' ? `${r.errors} of ${(r.sent || '').length} bits are received wrongly.` : `The output matches the message by only ${((r.score || 0) * 100).toFixed(0)} %.`)).join(' ')
  // the first part of the record is the settling time of the filters
  const steady = (v: number[]) => power(v.slice(Math.floor(v.length * 0.2)))

  for (const b of g.blocks) {
    const y = sim.sig[b.id]
    if (!y) continue
    if (b.kind === 'lpf' || b.kind === 'hpf' || b.kind === 'bpf') {
      const x = from(b, '*')
      if (!x) continue
      const f0 = x.meta.scheme && x.meta.fc ? x.meta.fc : x.meta.fm ?? x.meta.fc
      if (!f0) continue
      const f = num(b, 'f'), bw = b.kind === 'bpf' ? num(b, 'bw') : 0
      const outside = b.kind === 'lpf' ? f0 > f : b.kind === 'hpf' ? f0 < f : Math.abs(f0 - f) > bw / 2
      const px = steady(x.v), kept = px > 1e-15 ? steady(y.v) / px : 1
      if (outside && kept < 0.25) add(b, 'Signal lost in the filter', `The signal is at ${hz(f0)}, but this filter only passes ${b.kind === 'lpf' ? `below ${hz(f)}` : b.kind === 'hpf' ? `above ${hz(f)}` : `${hz(Math.max(0, f - bw / 2))} to ${hz(f + bw / 2)}`}.`,
        `Only ${(kept * 100).toFixed(kept < 0.01 ? 2 : 0)} % of the signal power gets through.`,
        b.kind === 'lpf' ? `Raise the cut-off above ${hz(f0)}.` : b.kind === 'hpf' ? `Lower the cut-off below ${hz(f0)}.` : `Set the centre frequency to ${hz(f0)}.`, 'Check that a modulated signal is filtered around its carrier, and a message with a low-pass filter.')
    }
    if ((b.kind === 'env' || b.kind === 'coh') && y.meta.fm) {
      const cut = num(b, 'cut')
      if (cut && cut < y.meta.fm) add(b, 'Message removed by the detector filter', `The filter cut-off (${hz(cut)}) is below the message frequency (${hz(y.meta.fm)}).`, 'The recovered message is very small and delayed.', 'Set the cut-off to about 3 times the message frequency, or 0 for automatic.')
    }
    if (b.kind === 'awgn') {
      const snr = num(b, 'snr')
      if (snr < 12 && bad.length) add(b, 'Too much noise in the channel', `The signal-to-noise ratio is only ${snr} dB.`, quality, 'Raise the SNR (more transmit power, less noise) to 15 dB or more.', 'Or use a modulation that resists noise better, such as FM or BPSK.')
    }
    if (['am', 'dsb', 'fm', 'pm'].includes(b.kind) && y.meta.fc && y.meta.fm && y.meta.fc < 5 * y.meta.fm)
      add(b, 'Carrier frequency too low', `The carrier (${hz(y.meta.fc)}) is less than 5 times the message frequency (${hz(y.meta.fm)}).`, bad.length ? `The sidebands overlap the message band. ${quality}` : 'The sidebands come close to the message band.', `Raise the carrier to ${hz(10 * y.meta.fm)} or more.`)
    if (['ask', 'fsk', 'psk', 'qpsk'].includes(b.kind) && y.meta.fc && y.meta.rate && y.meta.fc < 2 * y.meta.rate)
      add(b, 'Carrier frequency too low', `One bit lasts for less than two cycles of the carrier (${hz(y.meta.fc)} at ${fmtEng(y.meta.rate, 'bit/s')}).`, quality || 'Bits are hard to tell apart.', 'Raise the carrier frequency, or lower the bit rate.')
    if (b.kind === 'fm' && y.meta.fc && num(b, 'dev') > y.meta.fc / 2)
      add(b, 'Frequency deviation too large', `The deviation (${hz(num(b, 'dev'))}) is more than half of the carrier frequency (${hz(y.meta.fc)}).`, quality || 'The instantaneous frequency comes close to zero.', 'Lower the frequency deviation, or raise the carrier frequency.')
    if (b.kind === 'fsk' && y.meta.rate && num(b, 'dev') < y.meta.rate / 4 && bad.length)
      add(b, 'FSK tones too close', `The deviation (${hz(num(b, 'dev'))}) is small compared with the bit rate (${fmtEng(y.meta.rate, 'bit/s')}).`, quality, 'Raise the deviation to at least half of the bit rate.')
  }
  if (bad.length && !issues.length && !sim.errors.length) issues.push({ title: 'Poor recovery', cause: 'The receiver output does not match what was sent.', effect: quality, fix: ['Compare your setup and parameters with the reference setup of this experiment.'] })
  return { issues, notes }
}
