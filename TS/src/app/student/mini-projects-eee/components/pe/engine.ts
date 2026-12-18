/* Power Electronics Lab engine. Every converter is simulated in the time domain with ideal switches
   (zero on-state drop, instant turn-on/off) until it reaches periodic steady state; all meter readings,
   waveforms, harmonics and device stresses come from the last simulated cycle. The load current is
   integrated exactly for each step (L di/dt = v − R i − E), so continuous and discontinuous conduction,
   extinction angles and freewheeling appear on their own, just as they would on an oscilloscope. */

export type PTopic = 'rect' | 'chop' | 'inv' | 'acvc' | 'dcdc' | 'cyclo' | 'drive'
export interface PCtl { k: string; label: string; unit: string; min: number; max: number; step: number; opts?: number[]; labels?: string[]; show?: (v: Record<string, number>) => boolean }
export interface PDef { id: string; topic: PTopic; name: string; kind: string; ctls: PCtl[]; init: Record<string, number>; sweep: { k: string; label: string; unit: string; lo: number; hi: number; n: number; span: number } }
export interface PReading { n: number; in: Record<string, number>; out: Record<string, number> }
export interface PDoc { v: Record<string, number>; rows: PReading[]; answers: Record<string, string>; revealed: string[] }

export const TOPIC_NAME: Record<PTopic, string> = { rect: 'Rectifiers', chop: 'Choppers', inv: 'Inverters', acvc: 'AC Voltage Controllers', dcdc: 'DC - DC Converters', cyclo: 'Cycloconverters', drive: 'DC Drives' }
export const TOPIC_SUB: Record<PTopic, string> = { rect: '(AC - DC)', chop: '(DC - DC)', inv: '(DC - AC)', acvc: '(AC - AC)', dcdc: '(Buck / Boost / Buck-Boost)', cyclo: '(AC - AC)', drive: '(Speed Control)' }
export const PTOPICS: PTopic[] = ['rect', 'chop', 'inv', 'acvc', 'dcdc', 'cyclo', 'drive']

const TAU = 2 * Math.PI, D2R = Math.PI / 180, R2D = 180 / Math.PI
const SQ2 = Math.SQRT2

/* ── controls ── */
const VS: PCtl = { k: 'Vs', label: 'Supply Voltage (V_rms)', unit: 'V', min: 50, max: 415, step: 1, opts: [110, 120, 230, 240] }
const FREQ: PCtl = { k: 'f', label: 'Frequency (f)', unit: 'Hz', min: 50, max: 60, step: 10, opts: [50, 60] }
const ALPHA: PCtl = { k: 'a', label: 'Firing Angle (α)', unit: '°', min: 0, max: 180, step: 1 }
const R: PCtl = { k: 'R', label: 'R', unit: 'Ω', min: 1, max: 500, step: 1 }
const L: PCtl = { k: 'L', label: 'L', unit: 'mH', min: 0, max: 500, step: 1 }
const E: PCtl = { k: 'E', label: 'Back EMF (E)', unit: 'V', min: -250, max: 250, step: 1 }
const loadCtl = (labels: string[]): PCtl => ({ k: 'load', label: 'Load Type', unit: '', min: 0, max: labels.length - 1, step: 1, opts: labels.map((_, i) => i), labels })
const hasL = (v: Record<string, number>) => v.load >= 1
const hasE = (v: Record<string, number>) => v.load === 2

export const PDEFS: Record<string, PDef> = {
  'pe-hw': {
    id: 'pe-hw', topic: 'rect', name: 'Half-Wave (1-φ)', kind: 'hw',
    ctls: [VS, FREQ, ALPHA, loadCtl(['R Load', 'R - L Load', 'R - L Load + Freewheeling Diode']), R, { ...L, show: hasL }],
    init: { Vs: 230, f: 50, a: 60, load: 1, R: 50, L: 100 },
    sweep: { k: 'a', label: 'Firing angle α', unit: '°', lo: 0, hi: 180, n: 18, span: 90 },
  },
  'pe-fw': {
    id: 'pe-fw', topic: 'rect', name: 'Full Converter (1-φ)', kind: 'fw',
    ctls: [VS, FREQ, ALPHA, loadCtl(['R Load', 'R - L Load', 'R - L - E Load (motor / battery)']), R, { ...L, show: hasL }, { ...E, show: hasE }],
    init: { Vs: 230, f: 50, a: 60, load: 1, R: 50, L: 500, E: 0 },
    sweep: { k: 'a', label: 'Firing angle α', unit: '°', lo: 0, hi: 180, n: 18, span: 90 },
  },
  'pe-semi': {
    id: 'pe-semi', topic: 'rect', name: 'Semi-Converter (1-φ)', kind: 'semi',
    ctls: [VS, FREQ, ALPHA, loadCtl(['R Load', 'R - L Load']), R, { ...L, show: hasL }],
    init: { Vs: 230, f: 50, a: 60, load: 1, R: 50, L: 200 },
    sweep: { k: 'a', label: 'Firing angle α', unit: '°', lo: 0, hi: 180, n: 18, span: 90 },
  },
  'pe-3ph': {
    id: 'pe-3ph', topic: 'rect', name: 'Full Converter (3-φ)', kind: '3ph',
    ctls: [{ ...VS, label: 'Line Voltage (V_L, rms)', opts: [208, 400, 415, 440], max: 480 }, FREQ, ALPHA, loadCtl(['R Load', 'R - L Load']), R, { ...L, show: hasL }],
    init: { Vs: 415, f: 50, a: 30, load: 1, R: 50, L: 100 },
    sweep: { k: 'a', label: 'Firing angle α', unit: '°', lo: 0, hi: 120, n: 12, span: 60 },
  },
  'pe-chop': {
    id: 'pe-chop', topic: 'chop', name: 'Step-Down Chopper (Type A)', kind: 'chop',
    ctls: [{ k: 'Vdc', label: 'DC Supply (V_dc)', unit: 'V', min: 12, max: 600, step: 1, opts: [24, 48, 110, 220] }, { k: 'D', label: 'Duty Ratio (D)', unit: '', min: 0, max: 1, step: 0.01 }, { k: 'fs', label: 'Chopping Frequency', unit: 'Hz', min: 100, max: 20000, step: 100, opts: [250, 500, 1000, 2000, 5000] }, loadCtl(['R Load', 'R - L Load', 'R - L - E Load (DC motor)']), R, { ...L, show: hasL }, { ...E, min: 0, max: 200, show: hasE }],
    init: { Vdc: 220, D: 0.5, fs: 1000, load: 1, R: 10, L: 20, E: 0 },
    sweep: { k: 'D', label: 'Duty ratio D', unit: '', lo: 0, hi: 1, n: 20, span: 0.5 },
  },
  'pe-inv': {
    id: 'pe-inv', topic: 'inv', name: 'Full-Bridge Inverter (1-φ)', kind: 'inv',
    ctls: [{ k: 'Vdc', label: 'DC Link (V_dc)', unit: 'V', min: 12, max: 600, step: 1, opts: [48, 110, 220, 300] }, { k: 'fo', label: 'Output Frequency', unit: 'Hz', min: 10, max: 200, step: 1 },
      { k: 'mode', label: 'Switching Scheme', unit: '', min: 0, max: 3, step: 1, opts: [0, 1, 2, 3], labels: ['Square wave (180°)', 'Quasi-square (pulse width)', 'Sinusoidal PWM — bipolar', 'Sinusoidal PWM — unipolar'] },
      { k: 'w', label: 'Pulse Width (2δ)', unit: '°', min: 10, max: 180, step: 1, show: v => v.mode === 1 },
      { k: 'ma', label: 'Modulation Index (m_a)', unit: '', min: 0.05, max: 1.2, step: 0.01, show: v => v.mode >= 2 },
      { k: 'mf', label: 'Frequency Ratio (m_f)', unit: '', min: 3, max: 41, step: 2, opts: [5, 9, 15, 21, 31, 41], show: v => v.mode >= 2 },
      { ...R, label: 'R' }, { ...L, label: 'L' }],
    init: { Vdc: 220, fo: 50, mode: 2, w: 120, ma: 0.8, mf: 15, R: 20, L: 50, load: 1 },
    sweep: { k: 'ma', label: 'Modulation index m_a', unit: '', lo: 0.1, hi: 1.2, n: 11, span: 0.5 },
  },
  'pe-acvc': {
    id: 'pe-acvc', topic: 'acvc', name: 'AC Voltage Controller (1-φ)', kind: 'acvc',
    ctls: [VS, FREQ, ALPHA, loadCtl(['R Load', 'R - L Load']), R, { ...L, show: hasL }, { k: 'gate', label: 'Gate Drive', unit: '', min: 0, max: 1, step: 1, opts: [0, 1], labels: ['Single pulse (10°)', 'Pulse train (α → 180°)'] }],
    init: { Vs: 230, f: 50, a: 60, load: 1, R: 50, L: 100, gate: 1 },
    sweep: { k: 'a', label: 'Firing angle α', unit: '°', lo: 0, hi: 180, n: 18, span: 90 },
  },
  'pe-buck': {
    id: 'pe-buck', topic: 'dcdc', name: 'Buck Converter', kind: 'buck',
    ctls: [{ k: 'Vin', label: 'Input Voltage (V_in)', unit: 'V', min: 5, max: 400, step: 1, opts: [12, 24, 48, 100] }, { k: 'D', label: 'Duty Ratio (D)', unit: '', min: 0.05, max: 0.95, step: 0.01 }, { k: 'fs', label: 'Switching Frequency', unit: 'kHz', min: 1, max: 200, step: 1, opts: [10, 20, 50, 100] }, { k: 'L', label: 'L', unit: 'µH', min: 10, max: 5000, step: 10 }, { k: 'C', label: 'C', unit: 'µF', min: 1, max: 2000, step: 1 }, { k: 'R', label: 'Load R', unit: 'Ω', min: 1, max: 500, step: 1 }, { k: 'rL', label: 'Inductor Resistance (r_L)', unit: 'Ω', min: 0, max: 2, step: 0.01 }],
    init: { Vin: 48, D: 0.5, fs: 20, L: 500, C: 100, R: 10, rL: 0.1, load: 1 },
    sweep: { k: 'D', label: 'Duty ratio D', unit: '', lo: 0.05, hi: 0.95, n: 18, span: 0.4 },
  },
  'pe-boost': {
    id: 'pe-boost', topic: 'dcdc', name: 'Boost Converter', kind: 'boost',
    ctls: [{ k: 'Vin', label: 'Input Voltage (V_in)', unit: 'V', min: 5, max: 400, step: 1, opts: [12, 24, 48, 100] }, { k: 'D', label: 'Duty Ratio (D)', unit: '', min: 0.05, max: 0.95, step: 0.01 }, { k: 'fs', label: 'Switching Frequency', unit: 'kHz', min: 1, max: 200, step: 1, opts: [10, 20, 50, 100] }, { k: 'L', label: 'L', unit: 'µH', min: 10, max: 5000, step: 10 }, { k: 'C', label: 'C', unit: 'µF', min: 1, max: 2000, step: 1 }, { k: 'R', label: 'Load R', unit: 'Ω', min: 1, max: 500, step: 1 }, { k: 'rL', label: 'Inductor Resistance (r_L)', unit: 'Ω', min: 0, max: 2, step: 0.01 }],
    init: { Vin: 24, D: 0.5, fs: 20, L: 500, C: 220, R: 50, rL: 0.1, load: 1 },
    sweep: { k: 'D', label: 'Duty ratio D', unit: '', lo: 0.05, hi: 0.9, n: 17, span: 0.4 },
  },
  'pe-bb': {
    id: 'pe-bb', topic: 'dcdc', name: 'Buck-Boost Converter', kind: 'bb',
    ctls: [{ k: 'Vin', label: 'Input Voltage (V_in)', unit: 'V', min: 5, max: 400, step: 1, opts: [12, 24, 48, 100] }, { k: 'D', label: 'Duty Ratio (D)', unit: '', min: 0.05, max: 0.95, step: 0.01 }, { k: 'fs', label: 'Switching Frequency', unit: 'kHz', min: 1, max: 200, step: 1, opts: [10, 20, 50, 100] }, { k: 'L', label: 'L', unit: 'µH', min: 10, max: 5000, step: 10 }, { k: 'C', label: 'C', unit: 'µF', min: 1, max: 2000, step: 1 }, { k: 'R', label: 'Load R', unit: 'Ω', min: 1, max: 500, step: 1 }, { k: 'rL', label: 'Inductor Resistance (r_L)', unit: 'Ω', min: 0, max: 2, step: 0.01 }],
    init: { Vin: 24, D: 0.4, fs: 20, L: 500, C: 220, R: 20, rL: 0.1, load: 1 },
    sweep: { k: 'D', label: 'Duty ratio D', unit: '', lo: 0.05, hi: 0.9, n: 17, span: 0.4 },
  },
  'pe-cyclo': {
    id: 'pe-cyclo', topic: 'cyclo', name: 'Step-Down Cycloconverter (1-φ)', kind: 'cyclo',
    ctls: [VS, FREQ, { k: 'N', label: 'Frequency Division (f_s / f_o)', unit: '', min: 2, max: 6, step: 1, opts: [2, 3, 4, 5, 6] }, ALPHA, R],
    init: { Vs: 230, f: 50, N: 3, a: 30, R: 50, load: 0 },
    sweep: { k: 'a', label: 'Firing angle α', unit: '°', lo: 0, hi: 180, n: 18, span: 90 },
  },
  'pe-drive': {
    id: 'pe-drive', topic: 'drive', name: 'Converter-Fed DC Motor', kind: 'drive',
    ctls: [VS, FREQ, { ...ALPHA, max: 90 }, { k: 'TL', label: 'Load Torque (T_L)', unit: 'N·m', min: 0, max: 15, step: 0.1 }, { k: 'La', label: 'Armature + Smoothing L', unit: 'mH', min: 5, max: 200, step: 1 }],
    init: { Vs: 230, f: 50, a: 30, TL: 6, La: 150, load: 2 },
    sweep: { k: 'a', label: 'Firing angle α', unit: '°', lo: 0, hi: 90, n: 9, span: 45 },
  },
}
export const PE_EXPS = Object.keys(PDEFS)
/* the quantity the student varies; for the inverter it depends on the switching scheme */
export function sweepOf(id: string, v: Record<string, number>): PDef['sweep'] {
  const d = PDEFS[id]
  if (d.kind === 'inv' && v.mode === 1) return { k: 'w', label: 'Pulse width 2δ', unit: '°', lo: 10, hi: 180, n: 17, span: 60 }
  if (d.kind === 'inv' && v.mode === 0) return { k: 'Vdc', label: 'DC link voltage', unit: 'V', lo: 48, hi: 300, n: 12, span: 100 }
  return d.sweep
}
const SWEEP_TITLE: Record<string, string> = { a: 'Firing Angle (α)', D: 'Duty Ratio (D)', ma: 'Modulation Index (m_a)', w: 'Pulse Width (2δ)', Vdc: 'DC Link Voltage' }
export const ctlsFor = (d: PDef, v: Record<string, number>) => d.ctls.filter(c => !c.show || c.show(v))

/* DC motor used in the drive experiment: 220 V, 1500 rpm, 1.5 kW separately excited */
export const MOTOR = { Ra: 1.5, Kphi: 1.25, B: 0, Vr: 220, Ir: 8.5, Nr: 1500 }

/* ── simulation ── */
export interface Wave { t: number[]; vs?: number[]; vo: number[]; io: number[]; is?: number[]; g1?: number[]; g2?: number[]; ref?: number[]; car?: number[]; iL?: number[]; vsb?: number[]; vsc?: number[] }
export interface Sim { w: Wave; out: Record<string, number>; mode: 'continuous' | 'discontinuous'; T: number; warn: string[]; harm?: { n: number; v: number; i: number }[]; dev: Device[] }
export interface Device { name: string; Vpk: number; Iavg: number; Irms: number; Ipk: number }

const cache = new Map<string, Sim>()
const remember = (key: string, f: () => Sim) => {
  const hit = cache.get(key); if (hit) return hit
  const s = f(); if (cache.size > 400) cache.delete(cache.keys().next().value as string); cache.set(key, s); return s
}
/* exact RL(E) step for a constant applied voltage */
const stepI = (i: number, v: number, E: number, Rr: number, Lh: number, dt: number) => {
  if (Lh <= 1e-9) return (v - E) / Rr
  const iss = (v - E) / Rr
  return iss + (i - iss) * Math.exp((-Rr * dt) / Lh)
}
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / (a.length || 1)
const rms = (a: number[]) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / (a.length || 1))
/* Fourier component n of a uniformly sampled period: rms amplitude and phase (rad) */
const fourier = (a: number[], n: number) => {
  let c = 0, s = 0; const N = a.length
  for (let k = 0; k < N; k++) { const th = (TAU * n * k) / N; c += a[k] * Math.cos(th); s += a[k] * Math.sin(th) }
  c *= 2 / N; s *= 2 / N
  return { rms: Math.hypot(c, s) / SQ2, ph: Math.atan2(c, s) }
}
const thd = (a: number[], _n = 0) => {
  const f1 = fourier(a, 1).rms; if (f1 < 1e-9) return NaN
  const tot = rms(a), dc = mean(a)
  return (Math.sqrt(Math.max(0, tot * tot - dc * dc - f1 * f1)) / f1) * 100
}

/* gate pulse width used for the line-commutated converters (narrow pulse, as from a UJT/ramp firing card) */
const PW = 10 * D2R

function simRect(kind: string, v: Record<string, number>): Sim {
  const three = kind === '3ph', drive = kind === 'drive'
  const f = v.f, w = TAU * f, T = 1 / f
  const Vm = three ? SQ2 * v.Vs : SQ2 * v.Vs
  const Rr = drive ? MOTOR.Ra : v.R, Lh = drive ? v.La / 1000 : v.load >= 1 ? v.L / 1000 : 0
  const fd = kind === 'hw' && v.load === 2
  const Eb = drive ? v.E ?? 0 : kind === 'fw' && v.load === 2 ? v.E : 0
  const a = v.a * D2R
  const N = three ? 1440 : drive ? 360 : 1080, dt = T / N
  /* state: s = 0 off, +1 positive pair, −1 negative pair, 2 freewheel (diode / semi-converter), 3-φ: 10 + pair index */
  let s = 0, i = 0
  const vsArr: number[] = [], voArr: number[] = [], ioArr: number[] = [], isArr: number[] = [], g1: number[] = [], g2: number[] = [], vb: number[] = [], vc: number[] = []
  let prevAvg = NaN, cycles = 0
  const maxCyc = 400
  let lastCycle: { vs: number[]; vo: number[]; io: number[]; is: number[]; g1: number[]; g2: number[]; vb: number[]; vc: number[] } | null = null
  /* drives use a pulse train (α → 180°) so the SCRs fire as soon as the supply exceeds the back EMF */
  const inPulse = (th: number, at: number) => { const d = ((th - at) % TAU + TAU) % TAU; return d < (drive ? Math.PI - (at % Math.PI) - 1e-6 : PW) }
  const ul = (th: number, j: number) => Vm * Math.sin(th + Math.PI / 6 - (j * Math.PI) / 3) // line voltage j (ab, ac, bc, ba, ca, cb)
  while (cycles < maxCyc) {
    vsArr.length = voArr.length = ioArr.length = isArr.length = g1.length = g2.length = vb.length = vc.length = 0
    for (let k = 0; k < N; k++) {
      const th = (k + 0.5) * dt * w
      let vo = 0, isv = 0, gp = 0, gn = 0
      if (!three) {
        const vs = Vm * Math.sin(th)
        gp = inPulse(th, a) ? 1 : 0
        gn = kind !== 'hw' && inPulse(th, Math.PI + a) ? 1 : 0
        /* turn-on: device forward-biased while its gate pulse is present */
        /* forward bias: against the conducting pair (continuous current) or against E (current zero) */
        if (gp && s !== 1 && (s === -1 ? vs > 0 : s === 2 ? vs > 0 : vs - Eb > 0)) s = 1
        if (gn && s !== -1 && (s === 1 ? vs < 0 : s === 2 ? vs < 0 : -vs - Eb > 0)) s = -1
        /* natural freewheeling */
        if ((kind === 'semi' || fd) && s === 1 && vs < 0) s = 2
        if (kind === 'semi' && s === -1 && vs > 0) s = 2
        vo = s === 1 ? vs : s === -1 ? -vs : s === 2 ? 0 : Eb
        if (s === 0 && Lh <= 1e-9) vo = Eb
        const ni = s === 0 ? 0 : stepI(i, vo, Eb, Rr, Lh, dt)
        if (s !== 0 && ni <= 0) { i = 0; s = 0; vo = Eb } else i = ni
        if (s === 0) i = 0
        isv = s === 1 ? i : s === -1 ? -i : 0
        vsArr.push(vs)
      } else {
        /* six pulses: pair j is fired at 30° + 60°·j + α (double-pulse firing) */
        let fire = -1
        for (let j = 0; j < 6; j++) if (inPulse(th, Math.PI / 6 + (j * Math.PI) / 3 + a)) fire = j
        gp = fire >= 0 ? 1 : 0
        if (fire >= 0 && s - 10 !== fire && (s >= 10 ? ul(th, fire) > ul(th, s - 10) : ul(th, fire) - Eb > 0)) s = 10 + fire
        vo = s >= 10 ? ul(th, s - 10) : Eb
        const ni = s >= 10 ? stepI(i, vo, Eb, Rr, Lh, dt) : 0
        if (s >= 10 && ni <= 0) { i = 0; s = 0; vo = Eb } else i = ni
        if (s === 0) i = 0
        const j = s - 10
        isv = s >= 10 ? (j === 0 || j === 1 ? i : j === 3 || j === 4 ? -i : 0) : 0
        const Vp = Vm / Math.sqrt(3)
        vsArr.push(Vp * Math.sin(th)); vb.push(Vp * Math.sin(th - TAU / 3)); vc.push(Vp * Math.sin(th + TAU / 3))
      }
      voArr.push(vo); ioArr.push(i); isArr.push(isv); g1.push(gp); g2.push(gn)
    }
    cycles++
    const avg = mean(ioArr)
    if (cycles > 3 && Math.abs(avg - prevAvg) <= 1e-5 * Math.max(1e-3, Math.abs(avg))) break
    prevAvg = avg
  }
  lastCycle = { vs: [...vsArr], vo: [...voArr], io: [...ioArr], is: [...isArr], g1: [...g1], g2: [...g2], vb: [...vb], vc: [...vc] }
  const lc = lastCycle
  const Vo = mean(lc.vo), Io = mean(lc.io), Vor = rms(lc.vo), Ior = rms(lc.io), Isr = rms(lc.is)
  const Pload = mean(lc.vo.map((x, k) => x * lc.io[k]))
  const Pr = Pload - Eb * Io /* power in the resistance */
  const disc = lc.io.some(x => x <= 1e-9)
  /* extinction angle: first zero of current after firing, measured from the supply zero crossing */
  let beta = NaN
  if (!three && disc) {
    const k0 = Math.floor(a / (w * dt))
    for (let q = 1; q < N; q++) { const k = (k0 + q) % N; if (lc.io[k] <= 1e-9 && lc.io[(k - 1 + N) % N] > 1e-9) { beta = (k0 + q) * dt * w * R2D; break } }
  }
  if (!three && !disc) beta = (kind === 'hw' ? 360 + v.a : 180 + v.a)
  const s1 = fourier(lc.is, 1), v1 = fourier(lc.vs, 1)
  const disp = Math.cos(v1.ph - s1.ph)
  const Vsrms = three ? v.Vs / Math.sqrt(3) : v.Vs
  const Pin = mean(lc.vs.map((x, k) => x * lc.is[k])) * (three ? 3 : 1)
  const S = three ? Math.sqrt(3) * v.Vs * Isr : Vsrms * Isr
  const out: Record<string, number> = {
    Vo, Io, Vorms: Vor, Iorms: Ior, Isrms: Isr, Is1: s1.rms, Pdc: Vo * Io, Pin: three ? Pload : Pin, Pload, Pr,
    eta: Pload > 1e-9 ? (Vo * Io / Pload) * 100 : NaN, pf: S > 1e-9 ? (three ? Pload : Pin) / S : NaN, dpf: s1.rms > 1e-6 ? disp : NaN,
    FF: Math.abs(Vo) > 1e-6 ? Vor / Math.abs(Vo) : NaN, RF: Math.abs(Vo) > 1e-6 ? Math.sqrt(Math.max(0, (Vor / Vo) ** 2 - 1)) : NaN,
    thdI: thd(lc.is), beta, cont: disc ? 0 : 1, Ipk: Math.max(...lc.io), Imin: Math.min(...lc.io),
    cond: !three && Number.isFinite(beta) ? beta - v.a : NaN,
  }
  if (drive) {
    out.Ia = Io; out.Te = MOTOR.Kphi * Io
  }
  /* device stress */
  const dev: Device[] = []
  const devI = (mask: (k: number) => boolean) => { const arr = lc.io.map((x, k) => (mask(k) ? x : 0)); return { Iavg: mean(arr), Irms: rms(arr), Ipk: Math.max(0, ...arr) } }
  /* recover the conduction state from is / vo for stress */
  if (!three) {
    const pos = (k: number) => lc.is[k] > 1e-9, neg = (k: number) => lc.is[k] < -1e-9
    const piv = Vm + Math.max(0, Eb)
    if (kind === 'hw') { dev.push({ name: 'Thyristor T₁', Vpk: Vm, ...devI(pos) }); if (fd) dev.push({ name: 'Freewheeling diode D_F', Vpk: Vm, ...devI(k => !pos(k) && lc.io[k] > 1e-9) }) }
    else if (kind === 'semi') { dev.push({ name: 'Thyristors T₁, T₃ (each)', Vpk: Vm, ...devI(k => pos(k) || (!neg(k) && lc.io[k] > 1e-9 && lc.vs[k] < 0)) }); dev.push({ name: 'Diodes D₂, D₄ (each)', Vpk: Vm, ...devI(pos) }) }
    else dev.push({ name: kind === 'drive' ? 'Thyristors T₁–T₄ (each)' : 'Thyristors T₁–T₄ (each)', Vpk: piv, ...devI(pos) })
  } else {
    const on = (k: number) => lc.io[k] > 1e-9 && (lc.is[k] > 1e-9)
    dev.push({ name: 'Thyristors T₁–T₆ (each)', Vpk: Vm, ...devI(on) })
  }
  const warn: string[] = []
  if (Vo * Io < -1e-3) warn.push('Inverting mode: average output voltage is negative — power flows from the load (E) back to the AC supply.')
  if ((kind === 'fw' || drive) && Eb > 0 && Io < 1e-6 && v.a < Math.asin(Math.min(1, Eb / Vm)) * R2D) warn.push(`The SCRs cannot turn on: at α = ${v.a}° the supply is below E. Use α ≥ ${(Math.asin(Math.min(1, Eb / Vm)) * R2D).toFixed(0)}°.`)
  if (!three && kind === 'hw' && v.load === 1 && Vo < 0.05 * Vm) warn.push('With a large inductance and no freewheeling diode the output voltage swings negative and the average output collapses. Add the freewheeling diode.')
  return { w: { t: lc.vo.map((_, k) => (k + 0.5) * dt), vs: lc.vs, vo: lc.vo, io: lc.io, is: lc.is, g1: lc.g1, g2: lc.g2, vsb: three ? lc.vb : undefined, vsc: three ? lc.vc : undefined }, out, mode: disc ? 'discontinuous' : 'continuous', T, warn, dev }
}

function simChop(v: Record<string, number>): Sim {
  const Ts = 1 / v.fs, N = 400, dt = Ts / N, D = v.D
  const Rr = v.R, Lh = v.load >= 1 ? v.L / 1000 : 0, Eb = v.load === 2 ? v.E : 0
  let i = Math.max(0, (D * v.Vdc - Eb) / Rr)
  const vo: number[] = [], io: number[] = [], g: number[] = [], isw: number[] = []
  let prev = NaN
  for (let c = 0; c < 3000; c++) {
    vo.length = io.length = g.length = isw.length = 0
    for (let k = 0; k < N; k++) {
      const on = (k + 0.5) / N < D
      let vv: number
      if (on) { vv = v.Vdc; i = stepI(i, vv, Eb, Rr, Lh, dt); if (i < 0) i = 0 }
      else if (i > 1e-12 && Lh > 0) { vv = 0; i = stepI(i, 0, Eb, Rr, Lh, dt); if (i <= 0) { i = 0; vv = Eb } }
      else { i = 0; vv = Eb }
      if (!on && Lh <= 0) { vv = Eb; i = 0 }
      vo.push(vv); io.push(i); g.push(on ? 1 : 0); isw.push(on ? i : 0)
    }
    const a = mean(io)
    if (c > 2 && Math.abs(a - prev) < 1e-6 * Math.max(1e-3, a)) break
    prev = a
  }
  const Vo = mean(vo), Io = mean(io), disc = io.some(x => x <= 1e-9)
  const Iin = mean(isw), Pin = v.Vdc * Iin
  const fwk = io.filter((x, k) => !g[k] && x > 1e-9).length / N
  const out: Record<string, number> = {
    Vo, Io, Vorms: rms(vo), Iorms: rms(io), Iin, Pin, Pload: mean(vo.map((x, k) => x * io[k])), Imax: Math.max(...io), Imin: Math.min(...io), dI: Math.max(...io) - Math.min(...io),
    cont: disc ? 0 : 1, fw: fwk, Pdc: Vo * Io, eta: NaN, RF: Vo > 1e-6 ? Math.sqrt(Math.max(0, (rms(vo) / Vo) ** 2 - 1)) : NaN,
  }
  out.eta = out.Pload > 1e-9 ? (Vo * Io / out.Pload) * 100 : NaN
  const dev: Device[] = [
    { name: 'Switch (IGBT / MOSFET)', Vpk: v.Vdc, Iavg: Iin, Irms: rms(isw), Ipk: Math.max(0, ...isw) },
    { name: 'Freewheeling diode D_F', Vpk: v.Vdc, Iavg: mean(io.map((x, k) => (g[k] ? 0 : x))), Irms: rms(io.map((x, k) => (g[k] ? 0 : x))), Ipk: Math.max(0, ...io.map((x, k) => (g[k] ? 0 : x))) },
  ]
  const warn: string[] = []
  if (Lh > 0 && disc) warn.push('Load current falls to zero every cycle (discontinuous conduction): increase L or the chopping frequency.')
  if (v.load === 2 && D * v.Vdc < Eb) warn.push('D·V_dc is below the back EMF, so almost no current flows into the motor.')
  return { w: { t: vo.map((_, k) => (k + 0.5) * dt), vo, io, g1: g, is: isw }, out, mode: disc ? 'discontinuous' : 'continuous', T: Ts, warn, dev }
}

/* inverter output voltage at angle th (rad) for the chosen switching scheme */
function invV(v: Record<string, number>, th: number) {
  const x = ((th % TAU) + TAU) % TAU
  if (v.mode === 0) return x < Math.PI ? v.Vdc : -v.Vdc
  if (v.mode === 1) { const hw = (v.w * D2R) / 2, c1 = Math.PI / 2, c2 = 1.5 * Math.PI; return Math.abs(x - c1) < hw ? v.Vdc : Math.abs(x - c2) < hw ? -v.Vdc : 0 }
  const ref = v.ma * Math.sin(x)
  const ph = (x * v.mf) / TAU, fr = ph - Math.floor(ph), car = fr < 0.5 ? 4 * fr - 1 : 3 - 4 * fr /* triangle −1..1 */
  if (v.mode === 2) return ref > car ? v.Vdc : -v.Vdc
  return v.Vdc * ((ref > car ? 1 : 0) - (-ref > car ? 1 : 0)) /* unipolar: leg A follows +ref, leg B follows −ref */
}
const carrier = (v: Record<string, number>, th: number) => { const ph = (th * v.mf) / TAU, fr = ph - Math.floor(ph); return fr < 0.5 ? 4 * fr - 1 : 3 - 4 * fr }

function simInv(v: Record<string, number>): Sim {
  const T = 1 / v.fo, N = v.mode >= 2 ? Math.max(2400, v.mf * 120) : 1440, dt = T / N, w = TAU * v.fo
  const Rr = v.R, Lh = v.L / 1000
  let i = 0
  const vo: number[] = [], io: number[] = [], ref: number[] = [], car: number[] = []
  let prev = NaN
  for (let c = 0; c < 400; c++) {
    vo.length = io.length = ref.length = car.length = 0
    for (let k = 0; k < N; k++) {
      const th = (k + 0.5) * dt * w, vv = invV(v, th)
      i = stepI(i, vv, 0, Rr, Lh, dt)
      vo.push(vv); io.push(i); ref.push(v.ma * Math.sin(th)); car.push(carrier(v, th))
    }
    const a = rms(io)
    if (c > 2 && Math.abs(a - prev) < 1e-6 * Math.max(1e-3, a)) break
    prev = a
  }
  const V1 = fourier(vo, 1), I1 = fourier(io, 1)
  const Po = mean(vo.map((x, k) => x * io[k]))
  const harm: { n: number; v: number; i: number }[] = []
  const nmax = v.mode >= 2 ? Math.min(2 * v.mf + 7, 95) : 25
  for (let n = 1; n <= nmax; n++) { const hv = fourier(vo, n).rms; const hi = fourier(io, n).rms; harm.push({ n, v: (hv / (V1.rms || 1)) * 100, i: (hi / (I1.rms || 1)) * 100 }) }
  const out: Record<string, number> = {
    Vorms: rms(vo), Vo1: V1.rms, Iorms: rms(io), Io1: I1.rms, thdV: thd(vo, 0), thdI: thd(io, 0), Po, Idc: Po / v.Vdc, Pin: Po, pf: Po / (rms(vo) * rms(io) || 1),
    phi: (V1.ph - I1.ph) * R2D, Ipk: Math.max(...io), Vo: mean(vo),
  }
  /* switch S1 carries positive current while S1 is gated and io>0; diode D1 when gated & io<0 (bipolar/square approx) */
  const s1 = io.map((x, k) => (vo[k] > 0 && x > 0 ? x : 0)), d1 = io.map((x, k) => (vo[k] > 0 && x < 0 ? -x : 0))
  const dev: Device[] = [
    { name: 'Switches S₁–S₄ (each, IGBT)', Vpk: v.Vdc, Iavg: mean(s1), Irms: rms(s1), Ipk: Math.max(0, ...s1) },
    { name: 'Feedback diodes D₁–D₄ (each)', Vpk: v.Vdc, Iavg: mean(d1), Irms: rms(d1), Ipk: Math.max(0, ...d1) },
  ]
  const warn: string[] = []
  if (v.mode >= 2 && v.ma > 1) warn.push(`m_a = ${v.ma} > 1: over-modulation. The fundamental is no longer proportional to m_a and low-order harmonics appear.`)
  return { w: { t: vo.map((_, k) => (k + 0.5) * dt), vo, io, ref: v.mode >= 2 ? ref : undefined, car: v.mode >= 2 ? car : undefined }, out, mode: 'continuous', T, warn, harm, dev }
}

function simAcvc(v: Record<string, number>): Sim {
  const f = v.f, w = TAU * f, T = 1 / f, N = 1440, dt = T / N, Vm = SQ2 * v.Vs
  const Rr = v.R, Lh = v.load >= 1 ? v.L / 1000 : 0, a = v.a * D2R
  const win = (th: number, at: number) => { const d = ((th - at) % TAU + TAU) % TAU; return v.gate ? d < Math.PI - (at % Math.PI) + 1e-9 && d < Math.PI : d < PW }
  let s = 0, i = 0
  const vs: number[] = [], vo: number[] = [], io: number[] = [], g1: number[] = [], g2: number[] = []
  let prev = NaN
  for (let c = 0; c < 400; c++) {
    vs.length = vo.length = io.length = g1.length = g2.length = 0
    for (let k = 0; k < N; k++) {
      const th = (k + 0.5) * dt * w, x = Vm * Math.sin(th)
      const p = win(th, a) ? 1 : 0, n = win(th, Math.PI + a) ? 1 : 0
      if (p && s === 0 && x > 0) s = 1
      if (n && s === 0 && x < 0) s = -1
      let vv = s ? x : 0
      if (s) { const ni = stepI(i, vv, 0, Rr, Lh, dt); if (s * ni <= 0) { i = 0; s = 0; vv = 0 } else i = ni }
      if (!s) i = 0
      vs.push(x); vo.push(vv); io.push(i); g1.push(p); g2.push(n)
    }
    const a2 = rms(io)
    if (c > 3 && Math.abs(a2 - prev) < 1e-6 * Math.max(1e-3, a2)) break
    prev = a2
  }
  const Vor = rms(vo), Ior = rms(io), Po = mean(vo.map((x, k) => x * io[k]))
  let beta = NaN
  const k0 = Math.floor(a / (w * dt))
  for (let q = 1; q < N; q++) { const k = (k0 + q) % N; if (Math.abs(io[k]) <= 1e-9 && io[(k - 1 + N) % N] > 1e-9) { beta = (k0 + q) * dt * w * R2D; break } }
  const phi = Math.atan2(w * Lh, Rr) * R2D
  const full = io.every(x => Math.abs(x) > 1e-9)
  if (full) beta = v.a + 180
  const out: Record<string, number> = {
    Vorms: Vor, Iorms: Ior, Isrms: Ior, Po, Pin: Po, pf: Po / (v.Vs * Ior || 1), beta, cond: Number.isFinite(beta) ? beta - v.a : NaN, phi, Vo: mean(vo), Io: mean(io),
    Vo1: fourier(vo, 1).rms, thdV: thd(vo), thdI: thd(io), Ipk: Math.max(...io.map(Math.abs)),
  }
  const t1 = io.map(x => (x > 0 ? x : 0))
  const dev: Device[] = [{ name: 'Thyristors T₁, T₂ (each)', Vpk: Vm, Iavg: mean(t1), Irms: rms(t1), Ipk: Math.max(0, ...t1) }]
  const warn: string[] = []
  if (Math.abs(out.Vo) > 0.05 * Vor && Vor > 1) warn.push(`α (${v.a}°) is below the load angle φ (${phi.toFixed(1)}°) and a single narrow gate pulse is used: T₂ is still conducting when T₁ is fired, so only one SCR works and the load sees a DC component. Use a pulse train or α ≥ φ.`)
  else if (v.load >= 1 && v.a < phi && v.gate) warn.push(`α < φ (${phi.toFixed(1)}°): with a pulse train the SCRs conduct continuously and the output is the full supply voltage — control is lost below α = φ.`)
  return { w: { t: vo.map((_, k) => (k + 0.5) * dt), vs, vo, io, is: io, g1, g2 }, out, mode: full ? 'continuous' : 'discontinuous', T, warn, dev }
}

function simDcdc(kind: string, v: Record<string, number>): Sim {
  const Ts = 1 / (v.fs * 1000), N = 400, dt = Ts / N, D = v.D
  const Lh = v.L * 1e-6, C = v.C * 1e-6, Rr = v.R, rL = v.rL, Vin = v.Vin
  /* ideal steady state as the starting point */
  const M = kind === 'buck' ? D : kind === 'boost' ? 1 / (1 - D) : D / (1 - D)
  let vc = M * Vin, iL = kind === 'buck' ? vc / Rr : vc / Rr / (1 - D)
  const iLa: number[] = [], vo: number[] = [], g: number[] = [], iin: number[] = [], idd: number[] = []
  let prev = NaN
  const sub = 1, h = dt / sub
  for (let c = 0; c < 6000; c++) {
    iLa.length = vo.length = g.length = iin.length = idd.length = 0
    for (let k = 0; k < N; k++) {
      const on = (k + 0.5) / N < D
      let ii = 0, id = 0
      for (let q = 0; q < sub; q++) {
        let vL: number, iC: number
        if (kind === 'buck') {
          vL = (on ? Vin : 0) - vc - rL * iL
          if (!on && iL <= 0 && vL < 0) { iL = 0; vL = 0 }
          iL = Math.max(on ? -1e9 : 0, iL + (vL / Lh) * h)
          iC = iL - vc / Rr
          ii = on ? iL : 0; id = on ? 0 : iL
        } else if (kind === 'boost') {
          vL = on ? Vin - rL * iL : Vin - vc - rL * iL
          iL = iL + (vL / Lh) * h
          if (!on && iL < 0) iL = 0
          iC = (on ? 0 : iL) - vc / Rr
          ii = iL; id = on ? 0 : iL
        } else {
          /* inverting buck-boost: vc is the magnitude of the (negative) output */
          vL = on ? Vin - rL * iL : -vc - rL * iL
          iL = iL + (vL / Lh) * h
          if (!on && iL < 0) iL = 0
          iC = (on ? 0 : iL) - vc / Rr
          ii = on ? iL : 0; id = on ? 0 : iL
        }
        vc += (iC / C) * h
      }
      iLa.push(iL); vo.push(kind === 'bb' ? -vc : vc); g.push(on ? 1 : 0); iin.push(ii); idd.push(id)
    }
    const a = mean(vo)
    if (c > 20 && Math.abs(a - prev) < 1e-6 * Math.max(1e-3, Math.abs(a))) break
    prev = a
  }
  const Vo = mean(vo), IL = mean(iLa), Iin = mean(iin), Pin = Vin * Iin, Po = mean(vo.map(x => (x * x) / Rr))
  const disc = iLa.some(x => x <= 1e-9)
  const out: Record<string, number> = {
    Vo, Io: Vo / Rr, IL, dIL: Math.max(...iLa) - Math.min(...iLa), dVo: Math.max(...vo) - Math.min(...vo), ILmax: Math.max(...iLa), ILmin: Math.min(...iLa),
    Iin, Pin, Po, eta: Pin > 1e-9 ? (Po / Pin) * 100 : NaN, gain: Vo / Vin, cont: disc ? 0 : 1,
  }
  out.ripple = Math.abs(Vo) > 1e-9 ? (out.dVo / Math.abs(Vo)) * 100 : NaN
  const vsw = kind === 'buck' ? Vin : kind === 'boost' ? Math.abs(Vo) : Vin + Math.abs(Vo)
  const dev: Device[] = [
    { name: 'Switch (MOSFET)', Vpk: vsw, Iavg: mean(iLa.map((x, k) => (g[k] ? x : 0))), Irms: rms(iLa.map((x, k) => (g[k] ? x : 0))), Ipk: Math.max(0, ...iLa.map((x, k) => (g[k] ? x : 0))) },
    { name: 'Diode', Vpk: vsw, Iavg: mean(idd), Irms: rms(idd), Ipk: Math.max(0, ...idd) },
    { name: 'Inductor L', Vpk: Math.max(Vin, Math.abs(Vo)), Iavg: IL, Irms: rms(iLa), Ipk: Math.max(...iLa) },
  ]
  const warn: string[] = []
  if (disc) warn.push(`Discontinuous conduction (DCM): the inductor current reaches zero. L must exceed L_crit ≈ ${(critL(kind, v) * 1e6).toFixed(0)} µH for continuous conduction.`)
  if (kind !== 'buck' && D > 0.8) warn.push('At high duty ratio the inductor resistance limits the gain and the efficiency drops sharply.')
  if (out.ripple > 5) warn.push(`Output ripple is ${out.ripple.toFixed(1)} % — increase C or the switching frequency.`)
  return { w: { t: vo.map((_, k) => (k + 0.5) * dt), vo, io: iLa, iL: iLa, g1: g, is: iin }, out, mode: disc ? 'discontinuous' : 'continuous', T: Ts, warn, dev }
}
export function critL(kind: string, v: Record<string, number>) {
  const Ts = 1 / (v.fs * 1000), D = v.D, Rr = v.R
  return kind === 'buck' ? ((1 - D) * Rr * Ts) / 2 : ((1 - D) ** 2 * D * Rr * Ts) / 2
}

function simCyclo(v: Record<string, number>): Sim {
  const f = v.f, w = TAU * f, Nd = v.N, To = Nd / f, N = 720 * Nd, dt = To / N, Vm = SQ2 * v.Vs, a = v.a * D2R
  const vs: number[] = [], vo: number[] = [], io: number[] = [], g1: number[] = [], g2: number[] = []
  for (let k = 0; k < N; k++) {
    const t = (k + 0.5) * dt, th = w * t, x = Vm * Math.sin(th)
    const posGroup = t < To / 2
    const half = ((th % Math.PI) + Math.PI) % Math.PI
    const cond = half >= a
    const mag = cond ? Math.abs(x) : 0
    const vv = posGroup ? mag : -mag
    const gate = half >= a && half < a + PW ? 1 : 0
    vs.push(x); vo.push(vv); io.push(vv / v.R); g1.push(posGroup ? gate : 0); g2.push(posGroup ? 0 : gate)
  }
  const V1 = fourier(vo, 1)
  const out: Record<string, number> = { fo: f / Nd, Vorms: rms(vo), Vo1: V1.rms, Iorms: rms(io), Po: mean(vo.map(x => (x * x) / v.R)), thdV: thd(vo), Vo: mean(vo), Isrms: rms(io) }
  out.pf = out.Po / (v.Vs * out.Isrms || 1)
  const harm: { n: number; v: number; i: number }[] = []
  for (let n = 1; n <= Math.min(4 * Nd + 3, 40); n++) { const hv = fourier(vo, n).rms; harm.push({ n, v: (hv / (V1.rms || 1)) * 100, i: (hv / (V1.rms || 1)) * 100 }) }
  const pos = io.map(x => (x > 0 ? x : 0))
  const dev: Device[] = [{ name: 'Thyristors, P and N bridges (each)', Vpk: Vm, Iavg: mean(pos) / 2, Irms: rms(pos) / SQ2, Ipk: Math.max(...pos) }]
  return { w: { t: vo.map((_, k) => (k + 0.5) * dt), vs, vo, io, g1, g2 }, out, mode: 'continuous', T: To, warn: [], harm, dev }
}

/* converter-fed DC motor: find the speed at which the developed torque balances the load */
function simDrive(v: Record<string, number>): Sim {
  const run = (E: number) => simRect('drive', { ...v, E })
  const g = (om: number) => { const s = run(MOTOR.Kphi * om); return MOTOR.Kphi * s.out.Io - v.TL - MOTOR.B * om }
  const omMax = (SQ2 * v.Vs) / MOTOR.Kphi
  let lo = 0, hi = omMax, stalled = false
  if (g(0) <= 0) stalled = true
  else for (let it = 0; it < 22; it++) { const m = (lo + hi) / 2; if (g(m) > 0) lo = m; else hi = m }
  const om = stalled ? 0 : (lo + hi) / 2
  const s = run(MOTOR.Kphi * om)
  const N = (om * 60) / TAU
  s.out = { ...s.out, N, om, Eb: MOTOR.Kphi * om, Te: MOTOR.Kphi * s.out.Io, Pm: MOTOR.Kphi * s.out.Io * om, Ia: s.out.Io, eta: s.out.Pin > 1e-6 ? ((MOTOR.Kphi * s.out.Io * om) / s.out.Pin) * 100 : NaN }
  const warn = s.warn.filter(x => !x.startsWith('The SCRs'))
  if (stalled) warn.push(`The motor cannot start: at α = ${v.a}° the developed torque is below T_L = ${v.TL} N·m. Reduce α or the load.`)
  if (s.out.Ia > MOTOR.Ir * 1.2) warn.push(`Armature current ${s.out.Ia.toFixed(1)} A exceeds the rated ${MOTOR.Ir} A by more than 20 %.`)
  if (s.mode === 'discontinuous') warn.push('Armature current is discontinuous: the speed regulation becomes poor. Increase the smoothing inductance.')
  return { ...s, warn }
}

export function simulate(id: string, v: Record<string, number>): Sim {
  const d = PDEFS[id]
  const key = id + JSON.stringify(ctlsFor(d, v).map(c => v[c.k])) + (d.kind === 'drive' ? v.La : '')
  return remember(key, () => {
    switch (d.kind) {
      case 'hw': case 'fw': case 'semi': case '3ph': return simRect(d.kind, v)
      case 'chop': return simChop(v)
      case 'inv': return simInv(v)
      case 'acvc': return simAcvc(v)
      case 'buck': case 'boost': case 'bb': return simDcdc(d.kind, v)
      case 'cyclo': return simCyclo(v)
      default: return simDrive(v)
    }
  })
}

/* ── theory ── */
export interface Theo { value: number | null; formula: string; key: string; label: string; unit: string }
export function theory(id: string, v: Record<string, number>, out: Record<string, number>): Theo {
  const d = PDEFS[id], a = v.a * D2R, Vm = SQ2 * v.Vs, k = d.kind
  const cosb = Number.isFinite(out.beta) ? Math.cos(out.beta * D2R) : NaN
  if (k === 'hw') {
    if (v.load === 0) return { value: (Vm / TAU) * (1 + Math.cos(a)), formula: 'V_o = (V_m / 2π)(1 + cos α)', key: 'Vo', label: 'V₀', unit: 'V' }
    if (v.load === 2) return { value: (Vm / TAU) * (1 + Math.cos(a)), formula: 'V_o = (V_m / 2π)(1 + cos α)  (freewheeling)', key: 'Vo', label: 'V₀', unit: 'V' }
    return { value: Number.isFinite(cosb) ? (Vm / TAU) * (Math.cos(a) - cosb) : null, formula: 'V_o = (V_m / 2π)(cos α − cos β)', key: 'Vo', label: 'V₀', unit: 'V' }
  }
  if (k === 'fw') {
    if (v.load === 0) return { value: (Vm / Math.PI) * (1 + Math.cos(a)), formula: 'V_o = (V_m / π)(1 + cos α)', key: 'Vo', label: 'V₀', unit: 'V' }
    if (out.cont) return { value: ((2 * Vm) / Math.PI) * Math.cos(a), formula: 'V_o = (2V_m / π) cos α  (continuous)', key: 'Vo', label: 'V₀', unit: 'V' }
    const E0 = v.load === 2 ? v.E : 0
    return { value: Number.isFinite(cosb) ? (Vm / Math.PI) * (Math.cos(a) - cosb) + (E0 * (Math.PI - (out.beta - v.a) * D2R)) / Math.PI : null, formula: 'V_o = (V_m / π)(cos α − cos β) + E(π − β + α)/π', key: 'Vo', label: 'V₀', unit: 'V' }
  }
  if (k === 'semi') return { value: (Vm / Math.PI) * (1 + Math.cos(a)), formula: 'V_o = (V_m / π)(1 + cos α)', key: 'Vo', label: 'V₀', unit: 'V' }
  if (k === '3ph') {
    const VmL = SQ2 * v.Vs
    if (out.cont) return { value: ((3 * VmL) / Math.PI) * Math.cos(a), formula: 'V_o = (3V_mL / π) cos α = 1.35 V_L cos α', key: 'Vo', label: 'V₀', unit: 'V' }
    if (v.load === 0) return { value: ((3 * VmL) / Math.PI) * (1 + Math.cos(a + Math.PI / 3)), formula: 'V_o = (3V_mL / π)[1 + cos(α + 60°)]  (α > 60°, R load)', key: 'Vo', label: 'V₀', unit: 'V' }
    return { value: null, formula: 'Discontinuous conduction — no closed-form formula', key: 'Vo', label: 'V₀', unit: 'V' }
  }
  if (k === 'chop') {
    if (out.cont || v.load === 0) return { value: v.D * v.Vdc + (v.load === 0 ? 0 : 0), formula: 'V_o = D · V_dc', key: 'Vo', label: 'V₀', unit: 'V' }
    const Eb = v.load === 2 ? v.E : 0
    return { value: v.D * v.Vdc + (1 - v.D - out.fw) * Eb, formula: 'V_o = D·V_dc + (1 − D − t_x/T)·E  (discontinuous)', key: 'Vo', label: 'V₀', unit: 'V' }
  }
  if (k === 'inv') {
    const val = v.mode === 0 ? (4 * v.Vdc) / (Math.PI * SQ2) : v.mode === 1 ? ((4 * v.Vdc) / (Math.PI * SQ2)) * Math.sin((v.w * D2R) / 2) : v.ma <= 1 ? (v.ma * v.Vdc) / SQ2 : null
    const fm = v.mode === 0 ? 'V_o1 = 4V_dc / (π√2) = 0.9 V_dc' : v.mode === 1 ? 'V_o1 = 0.9 V_dc · sin(2δ / 2)' : 'V_o1 = m_a · V_dc / √2  (m_a ≤ 1)'
    return { value: val, formula: fm, key: 'Vo1', label: 'V₀₁ (fundamental, rms)', unit: 'V' }
  }
  if (k === 'acvc') {
    if (v.load === 0) return { value: v.Vs * Math.sqrt((Math.PI - a + Math.sin(2 * a) / 2) / Math.PI), formula: 'V_o = V_s √[(π − α + sin 2α / 2) / π]', key: 'Vorms', label: 'V₀ (rms)', unit: 'V' }
    if (out.cond >= 179.9) return { value: v.Vs, formula: 'α ≤ φ: full conduction, V_o = V_s', key: 'Vorms', label: 'V₀ (rms)', unit: 'V' }
    const b = out.beta * D2R
    return { value: Number.isFinite(b) && Math.abs(out.Vo) < 0.05 * out.Vorms ? v.Vs * Math.sqrt((b - a + (Math.sin(2 * a) - Math.sin(2 * b)) / 2) / Math.PI) : null, formula: 'V_o = V_s √[(β − α + (sin 2α − sin 2β)/2) / π]', key: 'Vorms', label: 'V₀ (rms)', unit: 'V' }
  }
  if (k === 'buck' || k === 'boost' || k === 'bb') {
    const D = v.D, Rr = v.R, rL = v.rL
    if (!out.cont) {
      const K = (2 * v.L * 1e-6 * v.fs * 1000) / Rr
      const M = k === 'buck' ? 2 / (1 + Math.sqrt(1 + (4 * K) / (D * D))) : k === 'boost' ? (1 + Math.sqrt(1 + (4 * D * D) / K)) / 2 : D / Math.sqrt(K)
      return { value: (k === 'bb' ? -1 : 1) * M * v.Vin, formula: k === 'buck' ? 'DCM: V_o/V_in = 2 / (1 + √(1 + 4K/D²)),  K = 2L/(RT)' : k === 'boost' ? 'DCM: V_o/V_in = (1 + √(1 + 4D²/K)) / 2,  K = 2L/(RT)' : 'DCM: V_o/V_in = −D / √K,  K = 2L/(RT)', key: 'Vo', label: 'V₀', unit: 'V' }
    }
    const val = k === 'buck' ? (D * v.Vin * Rr) / (Rr + rL) : k === 'boost' ? v.Vin / (1 - D) / (1 + rL / (Rr * (1 - D) ** 2)) : (-D / (1 - D)) * v.Vin / (1 + rL / (Rr * (1 - D) ** 2))
    return { value: val, formula: k === 'buck' ? 'V_o = D·V_in · R/(R + r_L)' : k === 'boost' ? 'V_o = V_in/(1 − D) · 1/[1 + r_L/(R(1 − D)²)]' : 'V_o = −D/(1 − D) V_in · 1/[1 + r_L/(R(1 − D)²)]', key: 'Vo', label: 'V₀', unit: 'V' }
  }
  if (k === 'cyclo') return { value: v.Vs * Math.sqrt((Math.PI - a + Math.sin(2 * a) / 2) / Math.PI), formula: 'V_o = V_s √[(π − α + sin 2α / 2) / π]', key: 'Vorms', label: 'V₀ (rms)', unit: 'V' }
  /* drive */
  return { value: out.cont ? ((2 * Vm) / Math.PI) * Math.cos(a) : null, formula: 'V_o = (2V_m / π) cos α  (continuous armature current)', key: 'Vo', label: 'V₀', unit: 'V' }
}
/* ideal-curve formula for the sweep chart (null where no closed form) */
export function idealCurve(id: string, v: Record<string, number>, x: number): number | null {
  const k = PDEFS[id].kind, Vm = SQ2 * v.Vs, a = x * D2R
  switch (k) {
    case 'hw': return (Vm / TAU) * (1 + Math.cos(a))
    case 'fw': return v.load === 0 ? (Vm / Math.PI) * (1 + Math.cos(a)) : ((2 * Vm) / Math.PI) * Math.cos(a)
    case 'semi': return (Vm / Math.PI) * (1 + Math.cos(a))
    case '3ph': return x <= 60 || v.load ? ((3 * Vm) / Math.PI) * Math.cos(a) : ((3 * Vm) / Math.PI) * (1 + Math.cos(a + Math.PI / 3))
    case 'chop': return v.D * v.Vdc
    case 'inv': return v.mode >= 2 ? (Math.min(v.ma, 1) * v.Vdc) / SQ2 : v.mode === 1 ? ((4 * v.Vdc) / (Math.PI * SQ2)) * Math.sin((v.w * D2R) / 2) : (4 * v.Vdc) / (Math.PI * SQ2)
    case 'acvc': case 'cyclo': return v.Vs * Math.sqrt((Math.PI - a + Math.sin(2 * a) / 2) / Math.PI)
    case 'buck': return v.D * v.Vin
    case 'boost': return v.D < 0.98 ? v.Vin / (1 - v.D) : null
    case 'bb': return v.D < 0.98 ? (-v.D / (1 - v.D)) * v.Vin : null
    case 'drive': return ((2 * Vm) / Math.PI) * Math.cos(a)
  }
  return null
}

/* ── meters ── */
export interface Meter { k: string; label: string; sym: string; unit: string; dp: number; ico: string }
const m = (k: string, label: string, sym: string, unit: string, dp: number, ico: string): Meter => ({ k, label, sym, unit, dp, ico })
export function meters(id: string): Meter[] {
  const k = PDEFS[id].kind
  if (k === 'hw' || k === 'fw' || k === 'semi' || k === '3ph') return [m('Vo', 'Output DC Voltage', 'V₀', 'V', 1, 'V'), m('Io', 'Load Current', 'I₀', 'A', 2, 'A'), m('Isrms', 'Input RMS Current', 'I_s', 'A', 2, 'A'), m('Pdc', 'Output Power', 'P₀', 'W', 1, 'P'), m('Pin', 'Input Power', 'P_in', 'W', 1, 'P'), m('eta', 'Efficiency', 'η', '%', 1, '%'), m('pf', 'Power Factor', 'cos φ', '', 3, 'φ')]
  if (k === 'chop') return [m('Vo', 'Output DC Voltage', 'V₀', 'V', 1, 'V'), m('Io', 'Load Current', 'I₀', 'A', 2, 'A'), m('Iin', 'Input Current', 'I_in', 'A', 2, 'A'), m('dI', 'Current Ripple', 'ΔI', 'A', 3, 'A'), m('Pin', 'Input Power', 'P_in', 'W', 1, 'P'), m('Imax', 'Peak Current', 'I_max', 'A', 2, 'A'), m('RF', 'Voltage Ripple Factor', 'RF', '', 3, '%')]
  if (k === 'inv') return [m('Vorms', 'Output RMS Voltage', 'V₀', 'V', 1, 'V'), m('Vo1', 'Fundamental Voltage', 'V₀₁', 'V', 1, 'V'), m('Iorms', 'Load Current', 'I₀', 'A', 2, 'A'), m('thdV', 'Voltage THD', 'THD_v', '%', 1, '%'), m('thdI', 'Current THD', 'THD_i', '%', 2, '%'), m('Po', 'Output Power', 'P₀', 'W', 1, 'P'), m('Idc', 'DC Input Current', 'I_dc', 'A', 2, 'A')]
  if (k === 'acvc') return [m('Vorms', 'Output RMS Voltage', 'V₀', 'V', 1, 'V'), m('Iorms', 'Load Current', 'I₀', 'A', 2, 'A'), m('Po', 'Output Power', 'P₀', 'W', 1, 'P'), m('pf', 'Input Power Factor', 'PF', '', 3, 'φ'), m('beta', 'Extinction Angle', 'β', '°', 1, 'φ'), m('cond', 'Conduction Angle', 'γ', '°', 1, 'φ'), m('thdV', 'Output Voltage THD', 'THD', '%', 1, '%')]
  if (k === 'buck' || k === 'boost' || k === 'bb') return [m('Vo', 'Output Voltage', 'V₀', 'V', 2, 'V'), m('Io', 'Load Current', 'I₀', 'A', 3, 'A'), m('IL', 'Inductor Current', 'I_L', 'A', 3, 'A'), m('dIL', 'Inductor Ripple', 'ΔI_L', 'A', 3, 'A'), m('dVo', 'Output Ripple', 'ΔV₀', 'V', 3, 'V'), m('Pin', 'Input Power', 'P_in', 'W', 2, 'P'), m('eta', 'Efficiency', 'η', '%', 1, '%')]
  if (k === 'cyclo') return [m('fo', 'Output Frequency', 'f₀', 'Hz', 2, 'f'), m('Vorms', 'Output RMS Voltage', 'V₀', 'V', 1, 'V'), m('Vo1', 'Fundamental at f₀', 'V₀₁', 'V', 1, 'V'), m('Iorms', 'Load Current', 'I₀', 'A', 2, 'A'), m('Po', 'Output Power', 'P₀', 'W', 1, 'P'), m('pf', 'Input Power Factor', 'PF', '', 3, 'φ'), m('thdV', 'Output Voltage THD', 'THD', '%', 1, '%')]
  return [m('N', 'Motor Speed', 'N', 'rpm', 0, 'N'), m('Vo', 'Armature Voltage', 'V_a', 'V', 1, 'V'), m('Ia', 'Armature Current', 'I_a', 'A', 2, 'A'), m('Eb', 'Back EMF', 'E_b', 'V', 1, 'V'), m('Te', 'Developed Torque', 'T_e', 'N·m', 2, 'T'), m('Pin', 'Input Power', 'P_in', 'W', 1, 'P'), m('pf', 'Input Power Factor', 'PF', '', 3, 'φ')]
}

/* ── readings / observation table ── */
export interface Col { k: string; label: string; unit: string; dp: number; src: 'in' | 'out'; derived?: boolean }
const ci = (k: string, label: string, unit: string, dp = 1): Col => ({ k, label, unit, dp, src: 'in' })
const co = (k: string, label: string, unit: string, dp = 2, derived = false): Col => ({ k, label, unit, dp, src: 'out', derived })
export function columns(id: string): Col[] {
  const k = PDEFS[id].kind
  if (k === 'hw' || k === 'fw' || k === 'semi' || k === '3ph') return [ci('a', 'α', '°', 0), co('Vo', 'V₀', 'V', 1), co('Io', 'I₀', 'A', 2), co('Isrms', 'I_s', 'A', 2), co('pf', 'PF', '', 3), co('beta', 'β', '°', 0), co('th', 'V₀ (theory)', 'V', 1, true), co('err', 'Error', '%', 2, true)]
  if (k === 'chop') return [ci('D', 'D', '', 2), co('Vo', 'V₀', 'V', 1), co('Io', 'I₀', 'A', 2), co('Imax', 'I_max', 'A', 2), co('Imin', 'I_min', 'A', 2), co('th', 'V₀ (theory)', 'V', 1, true), co('err', 'Error', '%', 2, true)]
  if (k === 'inv') return [ci('ma', 'm_a', '', 2), co('Vorms', 'V₀ rms', 'V', 1), co('Vo1', 'V₀₁', 'V', 1), co('thdV', 'THD_v', '%', 1), co('Iorms', 'I₀', 'A', 2), co('th', 'V₀₁ (theory)', 'V', 1, true), co('err', 'Error', '%', 2, true)]
  if (k === 'acvc') return [ci('a', 'α', '°', 0), co('Vorms', 'V₀ rms', 'V', 1), co('Iorms', 'I₀', 'A', 2), co('Po', 'P₀', 'W', 1), co('pf', 'PF', '', 3), co('beta', 'β', '°', 0), co('th', 'V₀ (theory)', 'V', 1, true), co('err', 'Error', '%', 2, true)]
  if (k === 'buck' || k === 'boost' || k === 'bb') return [ci('D', 'D', '', 2), co('Vo', 'V₀', 'V', 2), co('IL', 'I_L', 'A', 3), co('dIL', 'ΔI_L', 'A', 3), co('dVo', 'ΔV₀', 'V', 3), co('eta', 'η', '%', 1), co('th', 'V₀ (theory)', 'V', 2, true), co('err', 'Error', '%', 2, true)]
  if (k === 'cyclo') return [ci('a', 'α', '°', 0), ci('N', 'f_s/f₀', '', 0), co('fo', 'f₀', 'Hz', 2), co('Vorms', 'V₀ rms', 'V', 1), co('Vo1', 'V₀₁', 'V', 1), co('Iorms', 'I₀', 'A', 2), co('th', 'V₀ (theory)', 'V', 1, true), co('err', 'Error', '%', 2, true)]
  return [ci('a', 'α', '°', 0), ci('TL', 'T_L', 'N·m', 1), co('Vo', 'V_a', 'V', 1), co('Ia', 'I_a', 'A', 2), co('N', 'N', 'rpm', 0), co('Eb', 'E_b', 'V', 1), co('th', 'V_a (theory)', 'V', 1, true), co('err', 'Error', '%', 2, true)]
}
export function takeReading(n: number, id: string, v: Record<string, number>): PReading {
  const s = simulate(id, v), th = theory(id, v, s.out)
  const meas = s.out[th.key]
  const out: Record<string, number> = { ...s.out, th: th.value ?? NaN, err: th.value !== null && Math.abs(th.value) > 1e-6 ? (Math.abs(meas - th.value) / Math.abs(th.value)) * 100 : NaN }
  return { n, in: { ...v }, out }
}

/* ── graphs ── */
export interface Series { label: string; color: string; pts: [number, number][]; dashed?: boolean; dots?: boolean }
export interface Graph { title: string; x: string; y: string; series: Series[]; note?: string; steps?: boolean }
export const CY = '#38bdf8', YE = '#facc15', MA = '#e879f9', OR = '#ff8a3d', GR = '#4ade80', VI = '#a78bfa', BL = '#3b82f6'
const thin = (n: number, max: number) => Math.max(1, Math.ceil(n / max))

/* the waveform shown on the simulation tab: two periods of the supply (or switching) waveform */
export function waveGraph(id: string, v: Record<string, number>, on: boolean, which: 'main' | 'cur' | 'gate' = 'main'): Graph {
  const d = PDEFS[id], s = simulate(id, v), w = s.w, k = d.kind
  const per = k === 'cyclo' ? 1 : 2, n = w.t.length, step = thin(n * per, 900)
  const tms = (j: number, rep: number) => ((rep * s.T + w.t[j]) * 1000)
  const unitT = s.T < 2e-3 ? 'µs' : 'ms', sc = s.T < 2e-3 ? 1000 : 1
  const rep = (arr: number[] | undefined, scale = 1, off = 0): [number, number][] => {
    if (!arr || !on) return []
    const out: [number, number][] = []
    for (let r = 0; r < per; r++) for (let j = 0; j < n; j += step) out.push([+(tms(j, r) * sc).toFixed(4), arr[j] * scale + off])
    return out
  }
  const xl = `Time (${unitT})`
  if (which === 'cur') {
    const ser: Series[] = []
    if (k === 'buck' || k === 'boost' || k === 'bb') ser.push({ label: 'i_L (inductor)', color: OR, pts: rep(w.iL) }, { label: 'i_in (input)', color: CY, pts: rep(w.is), dashed: true })
    else { ser.push({ label: k === 'drive' ? 'i_a (armature)' : 'i₀ (load)', color: OR, pts: rep(w.io) }); if (w.is && k !== 'chop') ser.push({ label: k === '3ph' ? 'i_a (supply, phase a)' : 'i_s (supply)', color: CY, pts: rep(w.is), dashed: k === 'acvc' }); if (k === 'chop') ser.push({ label: 'i_sw (switch)', color: CY, pts: rep(w.is), dashed: true }) }
    return { title: 'Current Waveforms', x: xl, y: 'Current (A)', series: ser }
  }
  if (which === 'gate') {
    if (w.ref && w.car) return { title: 'Carrier & Reference (SPWM)', x: xl, y: 'Per unit', series: [{ label: 'Carrier (triangle)', color: VI, pts: rep(w.car) }, { label: 'Reference m_a·sin ωt', color: YE, pts: rep(w.ref) }, ...(v.mode === 3 ? [{ label: '−Reference', color: GR, pts: rep(w.ref, -1), dashed: true }] : [])] }
    const gs: Series[] = [{ label: k === 'chop' || k === 'buck' || k === 'boost' || k === 'bb' ? 'Gate (switch)' : k === 'cyclo' ? 'Gate (P group)' : k === 'hw' ? 'Gate (T₁)' : k === '3ph' ? 'Gate pulses (T₁–T₆)' : 'Gate (T₁, T₂)', color: MA, pts: rep(w.g1, 1, 1.4) }]
    if (w.g2 && w.g2.some(x => x)) gs.push({ label: k === 'cyclo' ? 'Gate (N group)' : k === 'acvc' ? 'Gate (T₂)' : 'Gate (T₃, T₄)', color: CY, pts: rep(w.g2) })
    return { title: 'Gate Signals', x: xl, y: 'Logic level', series: gs, steps: true }
  }
  /* main voltage chart */
  const ser: Series[] = []
  const vmax = Math.max(...w.vo.map(Math.abs), ...(w.vs || []).map(Math.abs), 1)
  if (k === '3ph') ser.push({ label: 'v_an', color: CY, pts: rep(w.vs) }, { label: 'v_bn', color: '#22d3ee', pts: rep(w.vsb), dashed: true }, { label: 'v_cn', color: '#0ea5e9', pts: rep(w.vsc), dashed: true })
  else if (w.vs) ser.push({ label: 'V_s (AC Input)', color: CY, pts: rep(w.vs) })
  ser.push({ label: k === 'drive' ? 'V_a (armature)' : 'V₀ (Output)', color: YE, pts: rep(w.vo) })
  if (k === 'inv') { const f1 = fourier(w.vo, 1); ser.push({ label: 'Fundamental v₀₁', color: OR, dashed: true, pts: on ? rep(w.t.map(t => f1.rms * SQ2 * Math.sin(TAU * t / s.T + f1.ph))) : [] }) }
  if (w.g1 && k !== 'inv') {
    const dc = k === 'chop' || k === 'buck' || k === 'boost' || k === 'bb'
    const gsc = vmax * (dc ? 0.3 : 0.22), off = k === 'bb' ? vmax * 0.15 : dc ? -vmax * 0.45 : -vmax * 1.12
    ser.push({ label: dc ? 'Gate Pulse' : k === '3ph' ? 'Gate Pulses (T₁–T₆)' : k === 'hw' ? 'Gate Pulse (T₁)' : k === 'cyclo' ? 'Gate Pulses (P, N)' : k === 'acvc' ? 'Gate Pulses (T₁, T₂)' : 'Gate Pulses (T₁–T₄)', color: MA, pts: rep(w.g1.map((x, j) => Math.max(x, w.g2?.[j] || 0)), gsc, off) })
  }
  return { title: 'Input & Output Waveforms', x: xl, y: 'Voltage (V)', series: ser }
}

const sweepVals = (sw: PDef['sweep']) => Array.from({ length: sw.n + 1 }, (_, i) => +(sw.lo + ((sw.hi - sw.lo) * i) / sw.n).toFixed(4))
export function curveGraph(id: string, v: Record<string, number>, rows: PReading[]): Graph {
  const d = PDEFS[id], k = d.kind, sw = sweepOf(id, v), sk = sw.k
  const th0 = theory(id, v, simulate(id, v).out)
  const key = k === 'drive' ? 'N' : th0.key
  const sim = sweepVals(sw).map(x => { const s = simulate(id, { ...v, [sk]: x }); return [x, s.out[key]] as [number, number] }).filter(p => Number.isFinite(p[1]))
  const ideal = k === 'drive' ? [] : sweepVals(sw).map(x => [x, idealCurve(id, { ...v, [sk]: x }, x)] as [number, number | null]).filter((p): p is [number, number] => p[1] !== null && Number.isFinite(p[1]))
  const same = (r: PReading) => ctlsFor(d, v).every(c => c.k === sk || c.k === 'TL' || Math.abs((r.in[c.k] ?? 0) - (v[c.k] ?? 0)) < 1e-9)
  const dots = rows.filter(same).map(r => [r.in[sk], r.out[key]] as [number, number])
  const ylab = k === 'drive' ? 'N (rpm)' : `${th0.label} (${th0.unit})`
  const title = `${k === 'drive' ? 'Speed' : th0.label.split(' (')[0]} vs ${SWEEP_TITLE[sk]}`
  const series: Series[] = [{ label: 'Simulated', color: OR, pts: sim }]
  if (ideal.length) series.push({ label: k === 'buck' || k === 'boost' || k === 'bb' ? 'Ideal (r_L = 0)' : k === 'fw' && v.load ? 'Ideal (continuous)' : 'Formula', color: GR, pts: ideal, dashed: true })
  if (dots.length) series.push({ label: 'Your readings', color: CY, pts: dots, dots: true })
  return { title, x: `${sw.label}${sw.unit ? ` (${sw.unit})` : ''}`, y: ylab, series }
}
/* drive: torque–speed lines at the present α and two others */
export function torqueSpeed(v: Record<string, number>): Graph {
  const al = [...new Set([v.a, 30, 60].map(x => Math.min(90, x)))].sort((a, b) => a - b)
  const cols = [OR, CY, GR, VI]
  return {
    title: 'Speed – Torque Characteristics', x: 'Load torque T_L (N·m)', y: 'Speed N (rpm)',
    series: al.map((a, i) => ({ label: `α = ${a}°`, color: cols[i], dashed: a !== v.a, pts: [0.5, 2, 4, 6, 8, 10, 12].map(T => { const s = simulate('pe-drive', { ...v, a, TL: T }); return [T, s.out.N] as [number, number] }) })),
  }
}

/* ── calculations ── */
export interface PAnswer { k: string; label: string; unit: string; value: number; tol: number; steps: string[] }
const fx = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '—')
export function answerOk(a: PAnswer, s: string | undefined) {
  if (s === undefined || s.trim() === '') return null
  const x = parseFloat(s.replace(/[^0-9eE+\-.]/g, ''))
  if (!Number.isFinite(x)) return false
  return Math.abs(x - a.value) <= Math.max(a.tol * Math.abs(a.value), 0.02)
}
export function calcBasis(_id: string, v: Record<string, number>, rows: PReading[]) { const r = rows[rows.length - 1]; return r ? { ...v, ...r.in } : v }
export function calcs(id: string, v0: Record<string, number>, rows: PReading[]): { basis: string; answers: PAnswer[] } {
  const v = calcBasis(id, v0, rows), d = PDEFS[id], k = d.kind, s = simulate(id, v), o = s.out
  const Vm = SQ2 * v.Vs, a = v.a * D2R
  const ans: PAnswer[] = []
  let basis = ''
  if (k === 'hw' || k === 'fw' || k === 'semi' || k === '3ph') {
    basis = `${k === '3ph' ? 'V_L' : 'V_s'} = ${v.Vs} V, α = ${v.a}°, ${['R', 'R-L', k === 'hw' ? 'R-L + FD' : 'R-L-E'][v.load]} load, R = ${v.R} Ω${v.load ? `, L = ${v.L} mH` : ''}${v.load === 2 && k === 'fw' ? `, E = ${v.E} V` : ''} — ${s.mode} conduction`
    const th = theory(id, v, o)
    const cont = k === '3ph' ? (3 * Vm) / Math.PI : (2 * Vm) / Math.PI
    if (th.value !== null) ans.push({ k: 'Vo', label: 'Average output voltage V₀', unit: 'V', value: th.value, tol: 0.03, steps: [
      `V_m = √2 × ${v.Vs} = ${fx(Vm)} V`, th.formula,
      ...(k === 'fw' && !o.cont && v.load ? [`β (from the scope) = ${fx(o.beta, 1)}°`] : k === 'hw' && v.load === 1 ? [`β (from the scope) = ${fx(o.beta, 1)}°`] : []),
      `V₀ = ${fx(th.value)} V` + (k === '3ph' || (k === 'fw' && o.cont && v.load) ? `   (${fx(cont)} × cos ${v.a}°)` : ''),
    ] })
    const Eb = k === 'fw' && v.load === 2 ? v.E : 0
    ans.push({ k: 'Io', label: 'Average load current I₀', unit: 'A', value: (o.Vo - Eb) / v.R, tol: 0.03, steps: [`The inductor has no average voltage, so V₀ = I₀R + E`, `I₀ = (V₀ − E) / R = (${fx(o.Vo)} − ${Eb}) / ${v.R}`, `I₀ = ${fx((o.Vo - Eb) / v.R, 3)} A`] })
    if (k === 'fw' && o.cont && v.load) ans.push({ k: 'pf', label: 'Input power factor (continuous, ripple-free I₀)', unit: '', value: (2 * SQ2 / Math.PI) * Math.cos(a), tol: 0.03, steps: ['Square-wave supply current: PF = (2√2 / π) cos α = 0.9 cos α', `PF = 0.9 × cos ${v.a}° = ${fx(0.9003 * Math.cos(a), 3)}`, `(simulated PF = ${fx(o.pf, 3)}; the small difference is the load-current ripple)`] })
    else ans.push({ k: 'Pdc', label: 'DC output power P₀ = V₀ I₀', unit: 'W', value: o.Vo * o.Io, tol: 0.03, steps: [`P₀ = V₀ × I₀ = ${fx(o.Vo)} × ${fx(o.Io, 3)}`, `P₀ = ${fx(o.Vo * o.Io, 1)} W`] })
  } else if (k === 'chop') {
    basis = `V_dc = ${v.Vdc} V, D = ${v.D}, f = ${v.fs} Hz, R = ${v.R} Ω${v.load ? `, L = ${v.L} mH` : ''}${v.load === 2 ? `, E = ${v.E} V` : ''}`
    const Eb = v.load === 2 ? v.E : 0
    ans.push({ k: 'Vo', label: 'Average output voltage V₀', unit: 'V', value: v.D * v.Vdc, tol: 0.03, steps: ['V₀ = D × V_dc (continuous current)', `V₀ = ${v.D} × ${v.Vdc} = ${fx(v.D * v.Vdc)} V`] })
    ans.push({ k: 'Io', label: 'Average load current I₀', unit: 'A', value: (o.Vo - Eb) / v.R, tol: 0.03, steps: ['I₀ = (V₀ − E) / R', `I₀ = (${fx(o.Vo)} − ${Eb}) / ${v.R} = ${fx((o.Vo - Eb) / v.R, 3)} A`] })
    if (v.load >= 1) {
      const Ts = 1 / v.fs, tau = v.L / 1000 / v.R
      const r = (1 - Math.exp((-v.D * Ts) / tau)) * (1 - Math.exp((-(1 - v.D) * Ts) / tau)) / (1 - Math.exp(-Ts / tau))
      ans.push({ k: 'dI', label: 'Peak-to-peak current ripple ΔI', unit: 'A', value: (v.Vdc / v.R) * r, tol: 0.04, steps: [`τ = L/R = ${fx(tau * 1000, 3)} ms, T = ${fx(Ts * 1000, 3)} ms`, 'ΔI = (V_dc/R) · (1 − e^(−DT/τ))(1 − e^(−(1−D)T/τ)) / (1 − e^(−T/τ))', `ΔI = ${fx((v.Vdc / v.R) * r, 3)} A   (≈ V_dc·D(1−D)/(L f) = ${fx((v.Vdc * v.D * (1 - v.D)) / ((v.L / 1000) * v.fs), 3)} A when τ ≫ T)`] })
    }
  } else if (k === 'inv') {
    basis = `V_dc = ${v.Vdc} V, f₀ = ${v.fo} Hz, ${['square wave', `quasi-square, 2δ = ${v.w}°`, `bipolar SPWM, m_a = ${v.ma}, m_f = ${v.mf}`, `unipolar SPWM, m_a = ${v.ma}, m_f = ${v.mf}`][v.mode]}, R = ${v.R} Ω, L = ${v.L} mH`
    const th = theory(id, v, o)
    if (th.value !== null) ans.push({ k: 'Vo1', label: 'Fundamental output voltage V₀₁ (rms)', unit: 'V', value: th.value, tol: 0.03, steps: [th.formula, `V₀₁ = ${fx(th.value)} V`] })
    const Z1 = Math.hypot(v.R, TAU * v.fo * v.L / 1000)
    ans.push({ k: 'Z1', label: 'Load impedance at the fundamental Z₁', unit: 'Ω', value: Z1, tol: 0.02, steps: [`X_L = 2π f₀ L = 2π × ${v.fo} × ${v.L / 1000} = ${fx(TAU * v.fo * v.L / 1000)} Ω`, `Z₁ = √(R² + X_L²) = ${fx(Z1)} Ω`] })
    ans.push({ k: 'Io1', label: 'Fundamental load current I₀₁', unit: 'A', value: o.Vo1 / Z1, tol: 0.03, steps: [`I₀₁ = V₀₁ / Z₁ = ${fx(o.Vo1)} / ${fx(Z1)}`, `I₀₁ = ${fx(o.Vo1 / Z1, 3)} A`] })
  } else if (k === 'acvc') {
    basis = `V_s = ${v.Vs} V, α = ${v.a}°, ${v.load ? `R-L load, R = ${v.R} Ω, L = ${v.L} mH` : `R load, R = ${v.R} Ω`}`
    const th = theory(id, v, o)
    if (th.value !== null) ans.push({ k: 'Vorms', label: 'RMS output voltage V₀', unit: 'V', value: th.value, tol: 0.03, steps: [th.formula, ...(v.load ? [`β (from the scope) = ${fx(o.beta, 1)}°`] : []), `V₀ = ${fx(th.value)} V`] })
    ans.push({ k: 'Po', label: 'Load power P₀ = I₀² R', unit: 'W', value: o.Iorms ** 2 * v.R, tol: 0.03, steps: [`P₀ = I₀² R = ${fx(o.Iorms, 3)}² × ${v.R}`, `P₀ = ${fx(o.Iorms ** 2 * v.R, 1)} W`] })
    ans.push({ k: 'pf', label: 'Input power factor PF = P₀ / (V_s I₀)', unit: '', value: o.Po / (v.Vs * o.Iorms || 1), tol: 0.03, steps: [`PF = ${fx(o.Po, 1)} / (${v.Vs} × ${fx(o.Iorms, 3)})`, `PF = ${fx(o.Po / (v.Vs * o.Iorms || 1), 3)}`] })
  } else if (k === 'buck' || k === 'boost' || k === 'bb') {
    basis = `V_in = ${v.Vin} V, D = ${v.D}, f_s = ${v.fs} kHz, L = ${v.L} µH, C = ${v.C} µF, R = ${v.R} Ω — ${o.cont ? 'CCM' : 'DCM'}`
    const D = v.D, Ts = 1 / (v.fs * 1000), Lh = v.L * 1e-6, C = v.C * 1e-6
    const Vi = k === 'buck' ? D * v.Vin : k === 'boost' ? v.Vin / (1 - D) : (D / (1 - D)) * v.Vin
    ans.push({ k: 'Vo', label: 'Ideal output voltage |V₀| (CCM)', unit: 'V', value: Vi, tol: 0.02, steps: [k === 'buck' ? 'V₀ = D · V_in' : k === 'boost' ? 'V₀ = V_in / (1 − D)' : '|V₀| = D / (1 − D) · V_in', `|V₀| = ${fx(Vi)} V`, `(measured ${fx(Math.abs(o.Vo))} V — the difference is r_L${o.cont ? '' : ' and discontinuous conduction'})`] })
    const dIL = k === 'buck' ? ((v.Vin - Vi) * D * Ts) / Lh : (v.Vin * D * Ts) / Lh
    ans.push({ k: 'dIL', label: 'Inductor ripple ΔI_L (CCM)', unit: 'A', value: dIL, tol: 0.05, steps: [k === 'buck' ? 'ΔI_L = (V_in − V₀) D T / L' : 'ΔI_L = V_in D T / L', `ΔI_L = ${fx(dIL, 3)} A`] })
    const dV = k === 'buck' ? (dIL * Ts) / (8 * C) : (Vi / v.R) * D * Ts / C
    ans.push({ k: 'dVo', label: 'Output ripple ΔV₀', unit: 'V', value: dV, tol: 0.08, steps: [k === 'buck' ? 'ΔV₀ = ΔI_L T / (8C)' : 'ΔV₀ = I₀ D T / C', `ΔV₀ = ${fx(dV, 4)} V`] })
    ans.push({ k: 'Lc', label: 'Critical inductance L_crit', unit: 'µH', value: critL(k, v) * 1e6, tol: 0.03, steps: [k === 'buck' ? 'L_crit = (1 − D) R T / 2' : 'L_crit = D (1 − D)² R T / 2', `L_crit = ${fx(critL(k, v) * 1e6, 1)} µH  (L = ${v.L} µH → ${v.L * 1e-6 > critL(k, v) ? 'CCM' : 'DCM'})`] })
  } else if (k === 'cyclo') {
    basis = `V_s = ${v.Vs} V, f_s = ${v.f} Hz, f_s/f₀ = ${v.N}, α = ${v.a}°, R = ${v.R} Ω`
    ans.push({ k: 'fo', label: 'Output frequency f₀', unit: 'Hz', value: v.f / v.N, tol: 0.01, steps: [`f₀ = f_s / ${v.N} = ${fx(v.f / v.N)} Hz`] })
    const th = theory(id, v, o)
    ans.push({ k: 'Vorms', label: 'RMS output voltage V₀', unit: 'V', value: th.value!, tol: 0.03, steps: [th.formula, `V₀ = ${fx(th.value!)} V`] })
    ans.push({ k: 'Io', label: 'RMS load current I₀', unit: 'A', value: th.value! / v.R, tol: 0.03, steps: [`I₀ = V₀ / R = ${fx(th.value!)} / ${v.R} = ${fx(th.value! / v.R, 3)} A`] })
  } else {
    basis = `V_s = ${v.Vs} V, α = ${v.a}°, T_L = ${v.TL} N·m; motor R_a = ${MOTOR.Ra} Ω, Kφ = ${MOTOR.Kphi} V·s/rad, L = ${v.La} mH — ${s.mode} current`
    const Va = ((2 * Vm) / Math.PI) * Math.cos(a)
    ans.push({ k: 'Vo', label: 'Average armature voltage V_a', unit: 'V', value: Va, tol: 0.03, steps: ['V_a = (2V_m / π) cos α', `V_a = (2 × ${fx(Vm)} / π) × cos ${v.a}° = ${fx(Va)} V`, ...(o.cont ? [] : ['(measured value is higher: the current is discontinuous)'])] })
    const Ia = v.TL / MOTOR.Kphi
    ans.push({ k: 'Ia', label: 'Armature current I_a = T / Kφ', unit: 'A', value: Ia, tol: 0.04, steps: [`T_e = Kφ I_a balances T_L (+ small friction)`, `I_a ≈ ${v.TL} / ${MOTOR.Kphi} = ${fx(Ia, 3)} A`] })
    const N = ((Va - Ia * MOTOR.Ra) / MOTOR.Kphi) * 60 / TAU
    ans.push({ k: 'N', label: 'Motor speed N', unit: 'rpm', value: N, tol: 0.04, steps: ['E_b = V_a − I_a R_a,  ω = E_b / Kφ,  N = 60ω / 2π', `E_b = ${fx(Va)} − ${fx(Ia, 3)} × ${MOTOR.Ra} = ${fx(Va - Ia * MOTOR.Ra)} V`, `N = ${fx(N, 0)} rpm`] })
  }
  return { basis, answers: ans }
}

/* ── objectives ── */
export interface PCheck { label: string; ok: boolean }
export function pchecks(id: string, v: Record<string, number>, rows: PReading[], answers: Record<string, string>, revealed: string[]): { list: PCheck[]; verdict: { ok: boolean; text: string } | null } {
  const d = PDEFS[id], k = d.kind, sw = sweepOf(id, v), sk = sw.k, cs = calcs(id, v, rows)
  const xs = rows.map(r => r.in[sk]), span = xs.length ? Math.max(...xs) - Math.min(...xs) : 0
  const comp = rows.filter(r => Number.isFinite(r.out.err))
  const good = comp.filter(r => r.out.err <= 3)
  const u = sw.unit === '°' ? '°' : sw.unit === 'V' ? ' V' : ''
  const list: PCheck[] = [
    { label: `Record at least 5 readings`, ok: rows.length >= 5 },
    { label: `Vary the ${sw.label.toLowerCase()} over at least ${sw.span}${u}`, ok: span >= sw.span - 1e-9 },
    { label: 'Measured values agree with theory (±3 %) for 3 readings', ok: good.length >= 3 },
  ]
  if (k === 'fw' || k === 'hw') list.push({ label: k === 'fw' ? 'Observe continuous and discontinuous conduction (R-L load)' : 'Compare R-L with and without the freewheeling diode', ok: k === 'fw' ? rows.some(r => r.in.load >= 1 && r.out.cont === 1) && rows.some(r => r.in.load >= 1 && r.out.cont === 0) : rows.some(r => r.in.load === 1) && rows.some(r => r.in.load === 2) })
  if (k === 'inv') list.push({ label: 'Compare at least two switching schemes', ok: new Set(rows.map(r => r.in.mode)).size >= 2 })
  if (k === 'drive') list.push({ label: 'Record readings at two load torques', ok: new Set(rows.map(r => r.in.TL)).size >= 2 })
  if (k === 'acvc') list.push({ label: 'Record a reading with α below and above the load angle φ', ok: rows.some(r => r.in.load >= 1 && r.in.a < r.out.phi) && rows.some(r => r.in.load >= 1 && r.in.a > r.out.phi) })
  cs.answers.slice(0, 2).forEach(a => list.push({ label: `Calculate ${a.label.split('(')[0].replace(/ —.*/, '').trim()}`, ok: answerOk(a, answers[a.k]) === true && !revealed.includes(a.k) }))
  let verdict: { ok: boolean; text: string } | null = null
  if (good.length >= 3) {
    const worst = Math.max(...good.map(r => r.out.err))
    const lo = Math.min(...good.map(r => r.in[sk])), hi = Math.max(...good.map(r => r.in[sk]))
    const range = `${sw.label.split(' ').slice(-1)[0]} = ${lo}${u} – ${hi}${u}`
    const what: Record<string, string> = {
      hw: 'Half-wave controlled rectifier verified', fw: 'Full-converter output V₀ verified', semi: 'Semi-converter output V₀ = (V_m/π)(1 + cos α) verified', '3ph': 'Three-phase bridge output V₀ = 1.35 V_L cos α verified',
      chop: 'Chopper output V₀ = D·V_dc verified', inv: 'Inverter fundamental voltage verified', acvc: 'AC voltage controller rms output verified', buck: 'Buck converter gain verified', boost: 'Boost converter gain verified', bb: 'Buck-boost converter gain verified', cyclo: 'Cycloconverter rms output verified', drive: 'Converter-fed motor armature voltage verified',
    }
    verdict = { ok: true, text: `${what[k]}: measured and theoretical values agree within ${worst.toFixed(2)} % over ${range}.` }
  } else if (comp.length && comp.length - good.length >= 2) verdict = { ok: false, text: 'Some readings differ from the formula by more than 3 % — check which conduction mode the formula assumes.' }
  return { list, verdict }
}

/* ── component ratings ── */
const SCR_V = [200, 400, 600, 800, 1000, 1200, 1600], SCR_I = [4, 6, 10, 16, 25, 40, 63, 100, 160, 250]
export function rating(d: Device) {
  const Vr = SCR_V.find(x => x >= 2 * d.Vpk) ?? Math.ceil((2 * d.Vpk) / 100) * 100
  const Ir = SCR_I.find(x => x >= 1.5 * d.Irms) ?? Math.ceil(1.5 * d.Irms)
  return `${Vr} V / ${Ir} A`
}
