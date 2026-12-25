/* My Colleges → ECE Virtual Labs: the ECE Virtual Labs. Browser-based workspaces (circuit simulation,
   communication, signal processing, VLSI / digital logic), guided lab experiments, the student's assigned
   mini projects and their saved designs / submitted experiments. */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  Cpu, RadioTower, AudioWaveform, CircuitBoard, Cloud, Microchip, Layers, FlaskConical, History, BookOpen, Sparkles,
  Save, Send, FilePlus, X, Search, ListChecks, FileText, ArrowRight, ArrowLeft, Clock, CheckCircle2, Trash2, FolderOpen, Loader2, Lightbulb, AlertCircle, Lock, Maximize2, Minimize2, PanelsTopLeft, Dumbbell, Award, Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuthContext } from '@/context/useAuthContext'
import EceStyles from './EceStyles'
import EceModuleArt from './EceModuleArt'
import CircuitLab, { type LabHandle } from './circuit/CircuitLab'
import CommLab, { type CommExperiment } from './CommLab'
import DspLab from './DspLab'
import EmbeddedLab, { type EmbeddedHandle } from './EmbeddedLab'
import IotLab, { type IotHandle } from './IotLab'
import HdlLab, { type HdlHandle } from './HdlLab'
import { HDL_EXPERIMENTS, type HdlExperiment, type HdlParams } from './hdl/experiments'
import { IOT_EXPERIMENTS, type IotExperiment, type IotParams } from './iot/engine'
import { EMB_EXPERIMENTS, embParams, type EmbExperiment, type EmbeddedParams } from './embedded/experiments'
import { DEFAULT_COMM, DEFAULT_DSP, type SignalHandle, type SignalParams, type CommParams, type DspParams } from './SignalLab'
import { EXPERIMENTS, type Experiment } from './circuit/experiments'
import { emptyCircuit, type Circuit } from './circuit/model'
import { netlistText } from './circuit/netlist'

type LabId = 'circuit' | 'comm' | 'dsp' | 'embedded' | 'iot' | 'vlsi'
type SaveLab = 'circuit' | 'comm' | 'dsp' | 'vlsi' | 'embedded' | 'iot'
/* color = icon / accent, edge = the card's glowing border (as in the design) */
const LABS: { id: LabId; label: string; card: string; sub: string; Icon: typeof Cpu; color: string; edge: string; soon?: boolean }[] = [
  { id: 'circuit', label: 'Circuit Simulation', card: 'Circuit Simulation Lab', sub: 'Analog circuits, Diodes, Op-amps, 555', Icon: Cpu, color: '#fb923c', edge: '#f97316' },
  { id: 'comm', label: 'Communication Lab', card: 'Communication Lab', sub: 'Modulation, Demodulation, RF', Icon: RadioTower, color: '#38bdf8', edge: '#d946ef' },
  { id: 'dsp', label: 'Signal Processing', card: 'Signal Processing Lab', sub: 'Signal analysis, Filters, FFT', Icon: AudioWaveform, color: '#e879f9', edge: '#6366f1' },
  { id: 'embedded', label: 'Embedded Systems', card: 'Embedded Systems Lab', sub: 'Microcontroller, Arduino, Interfacing', Icon: CircuitBoard, color: '#4ade80', edge: '#22c55e' },
  { id: 'iot', label: 'IoT Lab', card: 'IoT Lab', sub: 'ESP32, sensors, MQTT & cloud', Icon: Cloud, color: '#38bdf8', edge: '#14b8a6' },
  { id: 'vlsi', label: 'VLSI / HDL Lab', card: 'VLSI / HDL Lab', sub: 'Verilog, simulation & synthesis', Icon: Microchip, color: '#c084fc', edge: '#a855f7' },
]
const PRACTICE_FLOW: { Icon: typeof Cpu; title: string; text: string }[] = [
  { Icon: ListChecks, title: 'Select Lab', text: 'Circuit / Communication / Signal / Embedded / VLSI' },
  { Icon: BookOpen, title: 'Pick a Setup', text: 'e.g. RC filter, AM modulation, FIR filter, counter' },
  { Icon: FlaskConical, title: 'Simulate & Analyze', text: 'Build the circuit or set parameters, run and observe' },
  { Icon: FileText, title: 'Check Results', text: 'Waveforms, readings and observations' },
  { Icon: Save, title: 'Save Practice', text: 'Keep your design in My Practice and try again any time' },
]
const labOf = (id: string) => LABS.find(l => l.id === id) || LABS[0]
const WS_TITLE: Record<SaveLab, string> = { circuit: 'Circuit Simulation Workspace', vlsi: 'VLSI / HDL Workspace', comm: 'Communication Lab Workspace', dsp: 'Signal Processing Workspace', embedded: 'Embedded Systems Workspace', iot: 'IoT Lab Workspace' }

/* signal-lab experiments (the circuit / logic ones are in circuit/experiments.ts) */
type SigExperiment = Omit<Experiment, 'lab' | 'circuit'> & { lab: 'comm' | 'dsp'; params: () => SignalParams }
const SIGNAL_EXPERIMENTS: SigExperiment[] = [
  {
    id: 'am', lab: 'comm', title: 'AM Modulation & Demodulation', level: 'Basic', minutes: 20,
    aim: 'Build an AM transmitter and an envelope-detector receiver, measure the modulation index and recover the message.',
    apparatus: ['Message generator 1 kHz', 'Carrier generator 100 kHz', 'AM modulator', 'AWGN channel', 'Envelope detector', 'Oscilloscope', 'Spectrum analyzer'],
    theory: 'In AM the carrier amplitude follows the message: s(t) = Ac[1 + μ cos(2πfm t)] cos(2πfc t). The spectrum has the carrier and two sidebands at fc ± fm. μ = (Vmax − Vmin) / (Vmax + Vmin).',
    procedure: ['Build the setup: Message Generator → AM Modulator (m), Carrier Generator → AM Modulator (c), AM Modulator → AWGN Channel → Envelope Detector → Oscilloscope. Add a Spectrum Analyzer on the AM signal.', 'Set fm = 1 kHz, fc = 100 kHz, μ = 0.7 and press Run Simulation.', 'Read Vmax and Vmin of the AM signal and calculate μ = (Vmax − Vmin) / (Vmax + Vmin); enter it in the Observation table.', 'Read the carrier and the two sidebands in the Frequency Domain tab.', 'Set μ = 1.0 and then 1.3 (over-modulation) and watch the recovered message distort; lower the channel SNR to 10 dB and observe the noise.'],
    observe: ['Vmax = 3.4 V and Vmin = 0.6 V for Ac = 2 V, μ = 0.7', 'Sidebands at 99 kHz and 101 kHz', 'Efficiency η = μ² / (2 + μ²) = 19.7 % at μ = 0.7'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'am', fc: 100e3, m: 0.7 }),
  },
  {
    id: 'fm', lab: 'comm', title: 'Frequency Modulation', level: 'Intermediate', minutes: 20,
    aim: 'Build an FM transmitter and discriminator receiver; study the modulation index and the bandwidth (Carson’s rule).',
    apparatus: ['Message generator 1 kHz', 'Carrier generator 20 kHz', 'FM modulator (Δf = 5 kHz)', 'AWGN channel', 'FM discriminator', 'Spectrum analyzer'],
    theory: 'In FM the carrier frequency varies with the message: fi = fc + Δf cos(2πfm t). β = Δf / fm; Carson’s bandwidth ≈ 2(Δf + fm).',
    procedure: ['Build: Message → FM Modulator (m), Carrier → FM Modulator (c), FM Modulator → AWGN Channel → FM Discriminator → Oscilloscope; Spectrum Analyzer on the FM signal.', 'Run and observe the compressed / stretched carrier cycles in the FM signal.', 'Change Δf from 1 kHz to 10 kHz and note β and the spread of the spectrum.', 'Compare narrow-band (β < 0.5) and wide-band FM; lower the SNR and compare the noise with AM.'],
    observe: ['β = 5 for Δf = 5 kHz', 'Carson bandwidth = 12 kHz'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'fm', dev: 5e3 }),
  },
  {
    id: 'pm', lab: 'comm', title: 'Phase Modulation', level: 'Intermediate', minutes: 15,
    aim: 'Build a PM transmitter and phase-detector receiver, measure the bandwidth and compare it with FM.',
    apparatus: ['Message generator 1 kHz', 'Carrier generator 20 kHz', 'PM modulator (Δφ = 2 rad)', 'AWGN channel', 'Phase detector'],
    theory: 's(t) = Ac cos(2πfc t + kp m(t)). The phase deviation is Δφ = kp·Am and the equivalent frequency deviation is Δφ·fm, so the PM bandwidth grows with the message frequency.',
    procedure: ['Build: Message → PM Modulator (m), Carrier → PM Modulator (c), PM Modulator → AWGN Channel → Phase Detector → Oscilloscope.', 'Run with Δφ = 2 rad and look at the PM signal and its spectrum.', 'Change fm from 1 kHz to 2 kHz: the bandwidth doubles (unlike FM, where it depends mainly on Δf).'],
    observe: ['Equivalent frequency deviation Δφ·fm = 2 kHz', 'Bandwidth ≈ 2(Δφ + 1)fm = 6 kHz'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'pm', m: 2 }),
  },
  {
    id: 'ask', lab: 'comm', title: 'Amplitude Shift Keying (ASK)', level: 'Basic', minutes: 15,
    aim: 'Transmit a bit stream with on-off keying and detect it with an envelope detector and a decision threshold.',
    apparatus: ['Data generator 1011001 at 2 kbps', 'Carrier generator 20 kHz', 'ASK modulator', 'AWGN channel', 'ASK detector', 'Constellation diagram'],
    theory: 'ASK switches the carrier on for 1 and off for 0: s(t) = b(t)·Ac cos(2πfc t). The receiver rectifies and low-pass filters the signal and compares it with a threshold in the middle of each bit.',
    procedure: ['Build: Data Generator → ASK Modulator (b), Carrier → ASK Modulator (c), ASK Modulator → AWGN Channel → ASK Detector → Oscilloscope; Constellation Diagram on the channel output.', 'Run and compare the sent and recovered bits.', 'Lower the SNR step by step (20, 10, 5, 0 dB) and note when bit errors appear.', 'Change the bits and the bit rate.'],
    observe: ['Recovered bits 1011001 with no errors at 20 dB SNR', 'Constellation points at 0 and 1 on the I axis'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'ask' }),
  },
  {
    id: 'fsk', lab: 'comm', title: 'Frequency Shift Keying (FSK)', level: 'Intermediate', minutes: 15,
    aim: 'Transmit a bit stream with two frequencies (mark and space) and detect it with a frequency discriminator.',
    apparatus: ['Data generator 1011001 at 2 kbps', 'Carrier generator 20 kHz', 'FSK modulator (Δf = 8 kHz)', 'AWGN channel', 'FSK detector'],
    theory: 'FSK sends f₁ = fc + Δf for 1 and f₀ = fc − Δf for 0. Its amplitude is constant; the receiver decides from the instantaneous frequency.',
    procedure: ['Build: Data Generator → FSK Modulator (b), Carrier → FSK Modulator (c), FSK Modulator → AWGN Channel → FSK Detector → Oscilloscope.', 'Run and look at the two frequencies in the FSK signal and in its spectrum.', 'Lower the SNR and compare the bit errors with ASK at the same SNR.'],
    observe: ['Mark / space frequencies 28 kHz / 12 kHz', 'Recovered bits 1011001'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'fsk' }),
  },
  {
    id: 'psk', lab: 'comm', title: 'Binary Phase Shift Keying (BPSK)', level: 'Intermediate', minutes: 15,
    aim: 'Transmit a bit stream with BPSK and detect it coherently; observe the constellation.',
    apparatus: ['Data generator 1011001 at 2 kbps', 'Carrier generator 20 kHz', 'BPSK modulator', 'AWGN channel', 'BPSK detector (local oscillator)', 'Constellation diagram'],
    theory: 'BPSK flips the carrier phase by 180° between 1 and 0: s(t) = ±Ac cos(2πfc t). The coherent receiver multiplies by the local carrier, filters and decides on the sign.',
    procedure: ['Build: Data → BPSK Modulator (b), Carrier → BPSK Modulator (c), BPSK Modulator → AWGN Channel → BPSK Detector; connect the Carrier also to the detector LO input.', 'Run and look at the phase reversals and the two constellation points at ±1.', 'Lower the SNR to 0 dB and watch the points spread; compare the errors with ASK.', 'Set the carrier phase to 180° for the LO only (use a second Carrier Generator) and see the bits invert.'],
    observe: ['Phase reversal at every bit change', 'Constellation points at +1 and −1'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'bpsk' }),
  },
  {
    id: 'qpsk', lab: 'comm', title: 'QPSK Modulation & Demodulation', level: 'Advanced', minutes: 20,
    aim: 'Send two bits per symbol with QPSK, recover them with I / Q correlators and study the four-point constellation.',
    apparatus: ['Data generator 10110010 at 2 kbps', 'Carrier generator 20 kHz', 'QPSK modulator', 'AWGN channel', 'QPSK demodulator', 'Constellation diagram'],
    theory: 'QPSK maps each pair of bits to one of four phases (45°, 135°, 225°, 315°) on the I and Q carriers. The symbol rate is half the bit rate, so it needs half the bandwidth of BPSK.',
    procedure: ['Build: Data → QPSK Modulator (b), Carrier → QPSK Modulator (c), QPSK Modulator → AWGN Channel → QPSK Demodulator; Carrier → demodulator LO; Constellation Diagram on the channel output.', 'Run and identify the four constellation points and the bit pair of each.', 'Lower the SNR and note when points cross the I or Q axis (symbol errors).'],
    observe: ['Four points at (±0.71, ±0.71)', 'Symbol rate 1 kBd for 2 kbps'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'qpsk' }),
  },
  {
    id: 'multiplexing', lab: 'comm', title: 'Frequency Division Multiplexing', level: 'Advanced', minutes: 25,
    aim: 'Send three messages over one channel with FDM and recover channel 2 with a band-pass filter and a coherent detector.',
    apparatus: ['Messages 1 kHz, 1.6 kHz, 2.3 kHz', 'Sub-carriers 20 / 30 / 40 kHz', '3 DSB-SC modulators', 'Adder', 'Band-pass filter', 'Coherent detector'],
    theory: 'FDM gives every message its own band (sub-carrier) with guard bands in between. The receiver selects one channel with a band-pass filter and brings it down to baseband with a coherent detector.',
    procedure: ['Build three transmitters (Message k → DSB-SC Modulator k ← Carrier k) and add their outputs with an Adder.', 'Adder → AWGN Channel → Band-pass Filter (30 kHz, 6 kHz wide) → Coherent Detector (LO = Carrier 2) → Oscilloscope.', 'Run: find the three channels in the spectrum and note the guard bands; check that channel 2 (1.6 kHz) is recovered.', 'Retune the band-pass filter and the LO to 20 kHz or 40 kHz to receive another channel; move the carriers closer and see the channels overlap.'],
    observe: ['Channels centred at 20, 30 and 40 kHz', 'Recovered message matches message 2 (1.6 kHz)'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'fdm', fm: 1e3, fc: 20e3, dev: 10e3, rate: 8e3, ch: 2 }),
  },
  {
    id: 'dsbsc', lab: 'comm', title: 'DSB-SC & Coherent Detection', level: 'Intermediate', minutes: 15,
    aim: 'Generate a double-sideband suppressed-carrier signal and recover the message with a coherent detector.',
    apparatus: ['Message 1 kHz', 'Carrier 20 kHz', 'DSB-SC (balanced) modulator', 'Coherent detector'],
    theory: 's(t) = m(t)·Ac cos(2πfc t). The carrier is suppressed, so the spectrum has only the two sidebands at fc ± fm. The envelope no longer follows the message, so a synchronous (coherent) detector is needed.',
    procedure: ['Build: Message → DSB-SC Modulator (m), Carrier → DSB-SC Modulator (c), DSB-SC Modulator → AWGN Channel → Coherent Detector, with the Carrier also on the detector LO input.', 'Run and compare the DSB-SC signal with AM: note the phase reversals where m(t) crosses zero, and no carrier in the spectrum.', 'Replace the coherent detector with an Envelope Detector and see that it fails.', 'Use a second Carrier Generator with 60° or 90° phase as the LO and watch the output shrink by cos(Δφ).'],
    observe: ['Sidebands at 19 kHz and 21 kHz, no carrier', 'Output ∝ cos(Δφ): zero at 90° phase error'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'dsbsc' }),
  },
  {
    id: 'pwm', lab: 'comm', title: 'Pulse Width Modulation', level: 'Basic', minutes: 15,
    aim: 'Generate a PWM signal from a sine message and recover it with a low-pass filter.',
    apparatus: ['Message 1 kHz', 'PWM modulator 20 kHz', 'Low-pass filter 2 kHz'],
    theory: 'A comparator compares the message with a sawtooth ramp: the output is high while the ramp is below the message, so the pulse width follows m(t). The average (low-pass filtered) value of the pulse train reproduces the message.',
    procedure: ['Build: Message → PWM Modulator → AWGN Channel → Low-pass Filter → Oscilloscope.', 'Run and watch the pulse width grow and shrink with the message.', 'Increase the pulse frequency: the recovered message becomes smoother; reduce it to 3 kHz and note the distortion.'],
    observe: ['Pulse width varies between about 5 % and 95 % of the period', 'The recovered output follows the 1 kHz message'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'pwm' }),
  },
  {
    id: 'antenna', lab: 'comm', title: 'Antenna Radiation Pattern', level: 'Intermediate', minutes: 20,
    aim: 'Plot and compare the radiation patterns of dipoles and a linear array; measure directivity, beam width and nulls.',
    apparatus: ['Half-wave dipole at 300 MHz', 'Short and full-wave dipoles', '4-element linear array'],
    theory: 'A half-wave dipole radiates most at right angles to its axis (θ = 90°) and nothing along the axis. An array multiplies the element pattern by the array factor; changing the progressive phase β steers the beam.',
    procedure: ['Run the half-wave dipole: read the directivity (≈ 2.15 dBi) and the half-power beam width (≈ 78°).', 'Compare the short dipole and the full-wave dipole.', 'Choose a uniform linear array with N = 4, d = 0.5 λ: note the narrower beam and the side lobes.', 'Set d = 0.25 λ and β = −90° (end-fire) and watch the beam swing to the axis; then try a broadside array with d = 1 λ to see grating lobes.'],
    observe: ['Half-wave dipole: D = 1.64 (2.15 dBi), HPBW ≈ 78°', 'Short dipole: D = 1.5 (1.76 dBi), HPBW = 90°', '4-element broadside array (d = λ/2): first side lobe ≈ −11.3 dB'],
    params: () => ({ ...DEFAULT_COMM, scheme: 'antenna', ant: 'half', fant: 300e6, N: 4, d: 0.5, beta: 0 }),
  },
  {
    id: 'fir-lowpass', lab: 'dsp', title: 'FIR Filter Design', level: 'Intermediate', minutes: 20,
    aim: 'Design a windowed-sinc FIR low-pass filter that keeps a 300 Hz signal and removes a 2.5 kHz tone and noise.',
    apparatus: ['300 Hz + 2.5 kHz signal with noise', 'fs = 8 kHz', 'FIR low-pass, order 20, Hamming window'],
    theory: 'An FIR filter is y[n] = Σ h[k] x[n − k]. The windowed-sinc design gives a low-pass with cut-off fc; a higher order gives a sharper transition but more delay ((N/2) samples).',
    procedure: ["Build: Input Signal x[n] → FIR Filter → Oscilloscope (CH1); Input Signal → Oscilloscope (CH2); FIR Filter → Spectrum Analyzer.", "Set Filter Type = Low Pass, Order N = 20, fc = 1 kHz, fs = 8 kHz and press Run Simulation.", "Compare the input and filtered signals; read |H(f)| in the Filter Response tab and h[n] in the Coefficients tab.", "Change the order (10, 20, 60) and the window (Rectangular, Blackman) and note the transition width and the stop-band attenuation.", "Change the filter type to High Pass: now the 300 Hz tone is removed."],
    observe: ['Gain ≈ 0 dB at 300 Hz and ≈ −52 dB at 2.5 kHz', 'Group delay = N/2 = 10 samples (1.25 ms)', 'The cut-off of a windowed-sinc FIR is its −6 dB point (−3 dB ≈ 840 Hz)'],
    params: () => ({ ...DEFAULT_DSP, mode: 'filter', comps: [{ wave: 'sine', f: 300, a: 1, ph: 0 }, { wave: 'sine', f: 2500, a: 0.5, ph: 0 }], noise: 0.2, fs: 8000, filter: 'lowpass', cutoff: 1000, cutoff2: 2000, taps: 21, win: 'hamming' }),
  },
  {
    id: 'iir', lab: 'dsp', title: 'IIR Filter Design', level: 'Intermediate', minutes: 20,
    aim: 'Design a Butterworth IIR low-pass filter with the bilinear transform and study its poles and zeros.',
    apparatus: ['300 Hz + 2.5 kHz signal with noise', 'fs = 8 kHz', 'Butterworth, order 4, fc = 1 kHz'],
    theory: 'A Butterworth filter has a maximally flat pass band and falls by 20N dB per decade. With feedback, an order-4 IIR filter needs only 9 multiplies per sample, far fewer than an FIR with the same sharpness.',
    procedure: ["Build: Input Signal x[n] → IIR Filter → Oscilloscope; IIR Filter → Spectrum Analyzer.", "Set Low Pass, order 4, fc = 1 kHz and run; read the −3 dB point and the attenuation at 2.5 kHz.", "Look at the pole–zero plot in the Filter Response tab: all poles are inside the unit circle (stable).", "Increase the order to 8: the poles move towards the unit circle and the roll-off gets steeper; compare the phase with the linear phase of the FIR filter."],
    observe: ['−3 dB at exactly 1 kHz', 'Attenuation at 2.5 kHz ≈ 44.6 dB', 'Largest pole radius ≈ 0.758 (stable)'],
    params: () => ({ ...DEFAULT_DSP, mode: 'iir', comps: [{ wave: 'sine', f: 300, a: 1, ph: 0 }, { wave: 'sine', f: 2500, a: 0.5, ph: 0 }], noise: 0.2, fs: 8000, cutoff: 1000, order: 4, iirType: 'lowpass' }),
  },
  {
    id: 'fft', lab: 'dsp', title: 'FFT & Spectrum Analysis', level: 'Basic', minutes: 15,
    aim: 'Find the frequency and amplitude of each component of a noisy signal with the FFT.',
    apparatus: ['50 Hz (1 V) + 120 Hz (0.5 V) + noise', 'fs = 1024 Hz', 'N = 1024, Hann window'],
    theory: 'The FFT splits a record of N samples into N/2 + 1 frequency bins spaced Δf = fs/N apart. Each tone appears as a peak at its frequency; its height gives the amplitude (after correcting for the window).',
    procedure: ["Build: Input Signal x[n] → FFT → Spectrum Analyzer (add an Oscilloscope on the input to see the time signal).", "Set fs = 1024 Hz, N = 1024, Hann window and run; read the two peaks in the Measurements tab.", "Reduce N to 128 and see the resolution Δf = fs/N get coarser.", "Set tone 1 = 120 Hz and tone 2 = 125 Hz and compare N = 128 (the peaks merge) with N = 1024 (both are resolved)."],
    observe: ['Peaks at 50 Hz (≈ 1 V) and 120 Hz (≈ 0.5 V)', 'Δf = fs / N = 1 Hz'],
    params: () => ({ ...DEFAULT_DSP, mode: 'fft', comps: [{ wave: 'sine', f: 50, a: 1, ph: 0 }, { wave: 'sine', f: 120, a: 0.5, ph: 0 }], noise: 0.05, fs: 1024, nfft: 1024, win: 'hann' }),
  },
  {
    id: 'sampling', lab: 'dsp', title: 'Sampling & Reconstruction', level: 'Basic', minutes: 15,
    aim: 'Verify the Nyquist sampling theorem, reconstruct the signal from its samples and observe aliasing.',
    apparatus: ['100 Hz sine', 'Variable sampling rate', 'Ideal (sinc) reconstruction filter'],
    theory: 'A signal can be recovered from its samples if fs > 2 fmax. Below that, a frequency f appears as an alias at |f − k fs|.',
    procedure: ["Build: Sine Generator → Sampler (ADC) → Reconstruction (DAC) → Oscilloscope CH1, and the Sine Generator → Oscilloscope CH2.", "Run with a 100 Hz sine and fs = 1 kHz: the reconstruction matches x(t) (error below 1 %).", "Lower the Sampler fs to 250 Hz, then 150 Hz and 90 Hz; read the alias frequency in the chips and Measurements.", "Change the reconstruction to zero-order hold and linear, and compare with sinc."],
    observe: ['At fs = 1 kHz the reconstruction error is below 1 %', 'At fs = 150 Hz the 100 Hz tone appears at 50 Hz'],
    params: () => ({ ...DEFAULT_DSP, mode: 'sampling', comps: [{ wave: 'sine', f: 100, a: 1, ph: 0 }], noise: 0, fs: 1000, filter: 'none', recon: 'sinc' }),
  },
  {
    id: 'conv', lab: 'dsp', title: 'Convolution', level: 'Basic', minutes: 15,
    aim: 'Compute the linear convolution of two sequences step by step and verify it.',
    apparatus: ['x[n] = [1, 2, 3, 1]', 'h[n] = [1, 1, 1]'],
    theory: 'y[n] = Σ x[k] h[n − k]: flip h, shift it by n, multiply sample by sample with x and add. The result has L + M − 1 samples and Σy = Σx · Σh.',
    procedure: ["Build: Sequence x[n] → Convolution (x), Sequence h[n] → Convolution (h), Convolution → Data Logger.", "Enter x = 1, 2, 3, 1 and h = 1, 1, 1 and run; read y[n] in the Measurements tab.", "Work out y[n] by hand (flip h, shift, multiply and add) and compare with the stem plot.", "Try h = 1 (an impulse: y = x) and h = 1, −1 (a difference / edge detector)."],
    observe: ['y[n] = [1, 3, 6, 6, 4, 1]', 'Length 6 = 4 + 3 − 1', 'Σy = 21 = 7 × 3'],
    params: () => ({ ...DEFAULT_DSP, mode: 'conv', xseq: '1, 2, 3, 1', hseq: '1, 1, 1' }),
  },
  {
    id: 'corr', lab: 'dsp', title: 'Correlation', level: 'Intermediate', minutes: 20,
    aim: 'Measure the delay of a noisy echo with cross-correlation, as in radar and sonar.',
    apparatus: ['63-chip PN sequence', 'Delay 40 samples', 'Gaussian noise σ = 1'],
    theory: 'The cross-correlation r_xy[l] = Σ x[n] y[n + l] peaks at the delay between the transmitted and received signals. Signals with a sharp autocorrelation (PN sequences, chirps) give an unambiguous peak even when the echo is buried in noise.',
    procedure: ["Build: Test Pattern → Delay (40) → Adder ← Noise Generator; Test Pattern → Correlation (x), Adder → Correlation (y).", "Run: the echo is hidden in the noisy y[n] but the correlation peak is at lag 40.", "Change the pattern to the pulse and the sine burst and compare the peaks.", "Increase the noise σ to 2 and 3 until the peak is lost; connect the pattern to both inputs for autocorrelation."],
    observe: ['Peak at lag 40 = the true delay', 'The sine burst gives several almost equal peaks (ambiguity)'],
    params: () => ({ ...DEFAULT_DSP, mode: 'corr', sig: 'random', delay: 40, noise: 1, auto: false }),
  },
  {
    id: 'windowing', lab: 'dsp', title: 'Windowing & Spectral Leakage', level: 'Intermediate', minutes: 20,
    aim: 'Observe spectral leakage and compare rectangular, Hann, Hamming and Blackman windows.',
    apparatus: ['102 Hz tone (1 V) + 140 Hz tone (−40 dB)', 'fs = 1024 Hz, N = 256 (Δf = 4 Hz)'],
    theory: 'A tone that falls between bins (102 Hz = bin 25.5) leaks into the whole spectrum. Windows lower the side lobes so a weak nearby tone becomes visible, at the cost of a wider main lobe.',
    procedure: ["Build: Input Signal (102 Hz at 1 V, 140 Hz at 0.01 V, no noise) → FFT (N = 256) → Spectrum Analyzer; fs = 1024 Hz.", "Run with the Rectangular window: the weak 140 Hz tone is hidden by leakage.", "Switch the FFT window to Hann, Hamming and Blackman and find the 140 Hz tone.", "Change the main tone to 100 Hz (exactly on a bin): the leakage disappears even without a window."],
    observe: ['The −40 dB tone is hidden with the rectangular window', 'It is visible with Hann, Hamming and Blackman'],
    params: () => ({ ...DEFAULT_DSP, mode: 'window', comps: [{ wave: 'sine', f: 102, a: 1, ph: 0 }, { wave: 'sine', f: 140, a: 0.01, ph: 0 }], noise: 0, fs: 1024, nfft: 256, win: 'hann' }),
  },
  {
    id: 'mavg', lab: 'dsp', title: 'Moving Average Filter', level: 'Basic', minutes: 15,
    aim: 'Smooth a noisy square wave with a moving-average filter and study its frequency response.',
    apparatus: ['5 Hz square wave + noise σ = 0.3 V', 'fs = 500 Hz', 'Moving average, M = 9'],
    theory: 'y[n] = (1/M) Σ x[n − k]. Averaging M samples reduces white noise by √M, but also rounds the edges. Its response is a sinc-like curve with nulls at multiples of fs/M.',
    procedure: ["Build: Square Generator + Noise Generator → Adder → FIR Filter (Moving Average) → Oscilloscope; Adder → Oscilloscope CH2.", "Run with M = 9 (order 8) and compare the noisy input with the smoothed output.", "Change the order to 2, 8 and 24: more smoothing, slower edges.", "Read the first null fs/M in the Filter Response tab."],
    observe: ['Noise reduced by ≈ √9 = 3 ×', 'First null at fs / M = 55.6 Hz; −3 dB ≈ 24.7 Hz'],
    params: () => ({ ...DEFAULT_DSP, mode: 'filter', comps: [{ wave: 'square', f: 5, a: 1, ph: 0 }], noise: 0.3, fs: 500, filter: 'mavg', taps: 9 }),
  },
  {
    id: 'notch', lab: 'dsp', title: 'Removing 50 Hz Mains Hum', level: 'Advanced', minutes: 20,
    aim: 'Remove 50 Hz interference from a 5 Hz biomedical-like signal with a band-stop filter.',
    apparatus: ['5 Hz signal + 50 Hz hum', 'fs = 500 Hz', 'FIR band-stop 40–60 Hz, order 100'],
    theory: 'A band-stop (notch) filter rejects a narrow range around the interference while passing the wanted signal.',
    procedure: ["Build: Input Signal (5 Hz signal + 50 Hz hum) → FIR Filter (Band Stop 40–60 Hz, order 100) → Oscilloscope and Spectrum Analyzer; fs = 500 Hz.", "Run and compare the spectra before and after the filter.", "Reduce the order to 30 and see the notch become shallower; adjust the stop band."],
    observe: ['The 50 Hz component is attenuated by ≈ 48 dB', 'The 5 Hz signal passes at 0 dB'],
    params: () => ({ ...DEFAULT_DSP, mode: 'filter', comps: [{ wave: 'sine', f: 5, a: 1, ph: 0 }, { wave: 'sine', f: 50, a: 0.5, ph: 0 }], noise: 0.05, fs: 500, filter: 'bandstop', cutoff: 40, cutoff2: 60, taps: 101, win: 'hamming' }),
  },
  {
    id: 'quant', lab: 'dsp', title: 'Quantization & SQNR', level: 'Basic', minutes: 15,
    aim: 'Quantize a sine wave with a b-bit ADC and verify SQNR ≈ 6.02 b + 1.76 dB.',
    apparatus: ['47 Hz sine, ±1 V full scale', 'fs = 5 kHz', 'Uniform quantizer, 4 bits'],
    theory: 'With 2^b levels the step is Δ = 2A / 2^b and the error is uniform in ±Δ/2 (RMS Δ/√12), so every extra bit improves the SQNR by about 6 dB.',
    procedure: ["Build: Sine Generator (47 Hz, 1 V) → Quantizer → Oscilloscope CH1, Sine Generator → Oscilloscope CH2; fs = 5 kHz.", "Run with 4 bits: note the step Δ, the error and the SQNR.", "Repeat for 2, 8 and 12 bits and plot SQNR against b (≈ 6 dB per bit)."],
    observe: ['4 bits: Δ = 0.125 V, SQNR ≈ 25.8 dB (theory)', '8 bits: SQNR ≈ 49.9 dB'],
    params: () => ({ ...DEFAULT_DSP, mode: 'quant', comps: [{ wave: 'sine', f: 47, a: 1, ph: 0 }], noise: 0, fs: 5000, bits: 4 }),
  },
]
type AnyExperiment = Experiment | SigExperiment | EmbExperiment | IotExperiment | HdlExperiment
// the old gate-level VLSI experiments stay loadable for saved designs but are replaced in the list by the HDL lab
const ALL_EXPERIMENTS: AnyExperiment[] = [...EXPERIMENTS.filter(e => e.lab !== 'vlsi'), ...SIGNAL_EXPERIMENTS, ...EMB_EXPERIMENTS, ...IOT_EXPERIMENTS, ...HDL_EXPERIMENTS]
const findExperiment = (id?: string): AnyExperiment | undefined => (id ? ALL_EXPERIMENTS.find(e => e.id === id) ?? EXPERIMENTS.find(e => e.id === id) : undefined)
const isHdl = (d: unknown) => (d as HdlParams | null)?.kind === 'hdl'
const expLab = (e: AnyExperiment): SaveLab => (e.lab === 'circuit' ? 'circuit' : e.lab)

type Design = { _id: string; lab: SaveLab; name: string; experimentId: string; status: 'draft' | 'submitted'; submittedAt: string | null; updatedAt: string; hasResults?: boolean }
type Doc = { data: Circuit | SignalParams | EmbeddedParams | IotParams | HdlParams; designId?: string; name?: string; experimentId?: string; dirty?: boolean; status?: 'draft' | 'submitted' }

const COMM_EXPERIMENTS = SIGNAL_EXPERIMENTS.filter(e => e.lab === 'comm') as unknown as CommExperiment[]
const DSP_EXPERIMENTS = SIGNAL_EXPERIMENTS.filter(e => e.lab === 'dsp') as unknown as CommExperiment[]
const freshDoc = (lab: SaveLab): Doc => {
  // the Communication Lab opens on AM, the Signal Processing Lab on FIR filter design
  const first = lab === 'comm' ? SIGNAL_EXPERIMENTS[0] : lab === 'dsp' ? SIGNAL_EXPERIMENTS.find(e => e.id === 'fir-lowpass') : undefined
  if (first) return { data: first.params(), experimentId: first.id, name: first.title }
  if (lab === 'embedded') { const e = EMB_EXPERIMENTS[0]; return { data: embParams(e), experimentId: e.id, name: e.title } }
  if (lab === 'iot') { const e = IOT_EXPERIMENTS[0]; return { data: e.params(), experimentId: e.id, name: e.title } }
  if (lab === 'vlsi') { const e = HDL_EXPERIMENTS[0]; return { data: e.params(), experimentId: e.id, name: e.title } }
  return { data: lab === 'circuit' ? emptyCircuit('analog') : emptyCircuit('digital') }
}
/** the experiment's blocks / parts / devices removed, so the student builds the setup (HDL keeps its starting code) */
const emptyData = (l: SaveLab, d: any): Doc['data'] =>
  l === 'circuit' ? emptyCircuit('analog') : l === 'vlsi' && !isHdl(d) ? emptyCircuit('digital')
    : l === 'comm' || l === 'dsp' ? { ...d, graph: { blocks: [], wires: [], ...(l === 'dsp' ? { fs: d.graph?.fs ?? 8000 } : {}) }, obs: {} }
      : l === 'iot' || l === 'embedded' ? { ...d, devs: [], obs: {} } : d
/** in ECE Virtual Labs (practice) the guide does not talk about submitting */
const practiceText = (p: string) => p.replace(/[;,.]? ?Submit Experiment sends it to your faculty\.?/, '.').replace(/ and submit the experiment with its report\./, '.').replace(/,? open the Report tab and submit the experiment\./, ', open the Report tab to see your lab report.').replace(/\.\.$/, '.')
const fmtDate = (d: string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

const GUIDE: Record<SaveLab | 'vlsiOld', { title: string; points: string[] }> = {
  circuit: { title: 'Circuit Simulation', points: ['Drag a component from the left panel onto the grid (or click it, then click the grid). Hold Shift to place several.', 'Draw wires from pin to pin: click a pin, click to add bends, click another pin or wire to finish. Double-click ends a wire anywhere; Esc cancels.', 'Select a part to edit its values (type 4.7k, 10u, 100n …). R rotates, F mirrors, Del deletes, Ctrl+D duplicates, Ctrl+Z / Ctrl+Y undo / redo.', 'Every circuit needs a Ground. Add Scope Probes to the wires you want to see on the oscilloscope.', 'Press Run. Hover over parts and wires to read voltages and currents; click switches and buttons to operate them while it runs.', 'Measurements gives max / min / Vpp / RMS / frequency, gain and phase between probes. Bode plots the frequency response.'] },
  vlsi: { title: 'VLSI / HDL Lab', points: ['Pick an experiment from the chips (4-bit adder, MUX, flip-flops, counter, FSM, ALU, ASIC flow): each loads its Verilog design and a self-checking testbench.', 'Edit the design in the code panel (switch between the design and testbench files with the tabs). Compile checks the syntax and connections; errors point to the file and line.', 'Run Simulation runs the testbench: the Testbench Output shows $display lines with PASS / FAIL, and the waveform shows every signal. Click on the waveform to move the cursor; the Circuit View shows the port values at the cursor.', 'Synthesis estimates the standard cells, area, power and worst-case delay for the chosen technology node and clock target; the Synthesis and Layout tabs show the cell report, technology comparison, floorplan and ASIC flow.', 'The Components Library has Verilog templates (gates, flip-flops, adders, memories) and testbench snippets: click one to preview it, then add it. The Verilog / VHDL switch shows the equivalent VHDL.', 'When every item of the Experiment Result is ticked, open the Report tab and submit the experiment.'] },
  vlsiOld: { title: 'VLSI / Digital Logic', points: ['Build circuits from Input Switches, Clocks, logic gates, flip-flops and Output LEDs.', 'Wires show their logic level while running: green = 1, grey = 0.', 'Click switches to change inputs. Timing shows clocks, inputs, probes and LEDs over time.', 'Truth Table lists every input combination automatically for circuits without flip-flops (up to 6 inputs).', 'Every gate input must be driven; two outputs on one wire is a short circuit.'] },
  comm: { title: 'Communication Lab', points: ['Pick an experiment from the Experiments menu or the chips at the top (AM, FM, PM, ASK, FSK, PSK, QPSK, multiplexing …).', 'Build the setup on the canvas: drag blocks from the Components Library (or click one), then drag from an output port ● to an input port to wire them. Del deletes, Ctrl+Z / Ctrl+Y undo / redo, Ctrl + wheel zooms.', 'Practice (clear) starts from an empty canvas and the Setup checklist ticks off each block and wire; Reference setup loads the complete diagram.', 'Set the values in the Parameters panel (click a block for all its settings; type 1k, 100k …) and press Run Simulation.', 'Simulation Results: time-domain waveforms, spectrum, constellation (digital schemes) and measurements; the receiver output is compared with the message automatically.', 'Fill in the Observation table; the Report tab builds a lab report with your setup. Save keeps your design; Submit Experiment sends it to your faculty.'] },
  dsp: { title: 'Signal Processing', points: ['Pick an experiment from the Experiments menu or the chips at the top (FIR, IIR, FFT, sampling, convolution, correlation …).', 'Build the setup on the canvas: drag blocks from the Components Library (or click one), then drag from an output port ● to an input port to wire them. Del deletes, Ctrl+Z / Ctrl+Y undo / redo, Ctrl + wheel zooms.', 'Practice (clear) starts from an empty canvas and the Setup checklist ticks off each block and wire; Reference setup loads the complete diagram.', 'Set the values in the Parameters panel (click a block for all its settings; type 1k, 2.5k …), set the sampling frequency fs and press Run Simulation.', 'Simulation Results: time-domain signals, spectra, the filter response (|H(f)|, phase, pole–zero plot), the coefficients and the measurements.', 'Fill in the Observation table; the Report tab builds a lab report with your setup. Save keeps your design; Submit Experiment sends it to your faculty.'] },
  embedded: { title: 'Embedded Systems', points: ['Pick an experiment from the chips (or the Experiments menu): each one loads its wiring on the Arduino Uno and a starter sketch.', 'Add devices from the Components Library and click a device on the board to change its pins; Practice (clear) empties the board so you can wire it yourself, Reference wiring restores it.', 'Edit the sketch in the Code tab of Simulation Results. Verify compiles it; Run Simulation runs it on the simulated Uno. Compiler errors point to the line, like the Arduino IDE.', 'Use the Inputs in the Parameters panel (sliders, hold-to-press buttons) while the sketch runs; the Serial Monitor, Logic Analyzer, Pin States and Measurements tabs show what the sketch does.', 'Fill the Observation table, then the Report tab builds a lab report with your circuit, program and observations; Submit Experiment sends it to your faculty.'] },
  iot: { title: 'IoT Lab', points: ['Pick an experiment from the chips: each one loads an ESP32 wired to its sensors and actuators, with Wi-Fi and MQTT settings.', 'Add sensors, actuators and displays from the Components Library; click a device on the board to change its pins, its load and its automation rule. Pin problems (input-only pins, ADC2 with Wi-Fi) are flagged.', 'Run Simulation boots the node: the Serial Monitor shows Wi-Fi and MQTT connecting and every reading and publish. Use the sliders under the board to change the environment.', 'The Live IoT Dashboard and the Cloud Dashboard tab show the published data; send commands (e.g. LIGHT_ON) to the subscribed topic to control outputs remotely.', 'The Code tab has the ESP32 firmware generated from your setup, ready to flash on real hardware. Fill the Observation table and submit the experiment with its report.'] },
}

/* ─────────────────────────── page ─────────────────────────── */

/** practice: My Colleges → ECE Virtual Labs (free practice, saved for the student only).
    experiments: Intern Projects → Intern Project ECE (each experiment built from an empty canvas and submitted for evaluation). */
const EceVirtualLabs = ({ mode = 'practice' }: { mode?: 'practice' | 'experiments' }) => {
  const exp = mode === 'experiments'
  const { user } = useAuthContext()
  const token = user?.token
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const api = useCallback((path: string, init: RequestInit = {}) =>
    fetch(`${baseURL}/api/institute/ece-labs${path}`, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers || {}) } })
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || j.success === false) throw new Error(j.message || 'Something went wrong'); return j }), [baseURL, token])

  const [tab, setTab] = useState<'workspaces' | 'experiments' | 'activities'>(exp ? 'experiments' : 'workspaces')
  const [lab, setLab] = useState<SaveLab>('circuit')
  const [docs, setDocs] = useState<Record<SaveLab, Doc>>(() => ({ circuit: freshDoc('circuit'), vlsi: freshDoc('vlsi'), comm: freshDoc('comm'), dsp: freshDoc('dsp'), embedded: freshDoc('embedded'), iot: freshDoc('iot') }))
  const [wsKey, setWsKey] = useState(0)
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [nameAsk, setNameAsk] = useState<null | { submit: boolean }>(null)
  const [nameVal, setNameVal] = useState('')
  const [guide, setGuide] = useState(false)
  const [ai, setAi] = useState(false)
  const [designs, setDesigns] = useState<Design[] | null>(null)
  const [expFilter, setExpFilter] = useState<'all' | SaveLab>('all')
  const [expQuery, setExpQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'wip' | 'done'>('all')
  /** Intern Project ECE: each experiment's AI picture (saved in the DB) and how many students submitted it */
  const [catalog, setCatalog] = useState<Record<string, { image: string; imagePending: boolean; completed: number }>>({})
  const catalogPolls = useRef(0)
  const [briefOpen, setBriefOpen] = useState(false)
  const [labOpen, setLabOpen] = useState(false)
  const [isFull, setIsFull] = useState(false)
  /** bigger practice area: the result panels are hidden */
  const [focus, setFocus] = useState(false)
  /** a lab opens on the whole screen, where the browser allows it; Esc stays free for the lab (hold it to leave) */
  const goFull = () => {
    if (document.fullscreenElement || !document.documentElement.requestFullscreen) return
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => (navigator as unknown as { keyboard?: { lock?: (k: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape'])).catch(() => undefined)
  }
  const circuitRef = useRef<LabHandle>(null)
  const signalRef = useRef<SignalHandle>(null)
  const embRef = useRef<EmbeddedHandle>(null)
  const iotRef = useRef<IotHandle>(null)
  const hdlRef = useRef<HdlHandle>(null)

  const say = (ok: boolean, text: string) => { setFlash({ ok, text }); window.setTimeout(() => setFlash(f => (f?.text === text ? null : f)), 3200) }
  const doc = docs[lab]
  const experiment = findExperiment(doc.experimentId)
  const hdl = lab === 'vlsi' && isHdl(doc.data)

  const loadDesigns = useCallback(() => { api(`/designs?kind=${exp ? 'experiment' : 'practice'}`).then(j => setDesigns(j.data || [])).catch(e => { setDesigns([]); say(false, e.message) }) }, [api])
  const loadCatalog = useCallback(() => {
    const items = ALL_EXPERIMENTS.map(e => ({ id: e.id, title: e.title, lab: labOf(expLab(e)).label, aim: e.aim }))
    return api('/catalog', { method: 'POST', body: JSON.stringify({ items }) }).then(j => setCatalog(j.data || {})).catch(() => setCatalog(c => ({ ...c })))
  }, [api])
  useEffect(() => { if (token && exp) loadCatalog() }, [token, exp, loadCatalog])
  // pictures still being made: look again every 15 s, for at most 10 minutes
  const imagesPending = Object.values(catalog).some(c => c.imagePending)
  useEffect(() => {
    if (!exp || !imagesPending || labOpen || catalogPolls.current >= 40) return
    const t = window.setTimeout(() => { catalogPolls.current++; loadCatalog() }, 15000)
    return () => window.clearTimeout(t)
  }, [catalog, imagesPending, labOpen, exp, loadCatalog])
  useEffect(() => { if (token && (tab === 'activities' || designs === null)) loadDesigns() }, [tab, token]) // eslint-disable-line react-hooks/exhaustive-deps

  const setDoc = (l: SaveLab, d: Doc) => setDocs(x => ({ ...x, [l]: d }))
  const confirmLeave = (l: SaveLab) => !docs[l].dirty || window.confirm('Your current design has unsaved changes. Discard them?')
  const openDoc = (l: SaveLab, d: Doc) => { setLab(l); setDoc(l, d); setWsKey(k => k + 1); setBriefOpen(false); setLabOpen(true); goFull() }
  const openLab = (l: SaveLab) => { if (l !== lab) { setLab(l); setBriefOpen(false) } setWsKey(k => k + 1); setLabOpen(true); goFull() }
  useEffect(() => {
    if (!labOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev; if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined) }
  }, [labOpen])
  useEffect(() => {
    const on = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  const startExperiment = (e: AnyExperiment) => {
    const l = expLab(e)
    const data = 'circuit' in e ? e.circuit() : 'params' in e ? e.params() : embParams(e)
    if (exp) {
      // Intern Project ECE: continue the student's own attempt, or start it on an empty canvas
      const mine = (designs || []).find(d => d.experimentId === e.id)
      if (mine) { openDesign(mine); return }
      if (!confirmLeave(l)) return
      openDoc(l, { data: emptyData(l, data), experimentId: e.id, name: e.title })
      say(true, `Build the ${e.title} setup yourself from the procedure, run it, fill the observations and press Submit Experiment.`)
      return
    }
    if (!confirmLeave(l)) return
    openDoc(l, { data, experimentId: e.id, name: e.title })
  }
  /** New: an unsaved design for the experiment that is open (or the lab's first one) with an empty canvas, so the
      student builds the setup; Reference setup / Reference wiring loads the experiment's wiring again */
  const newDesign = () => {
    if (!confirmLeave(lab)) return
    const cur = experiment && expLab(experiment) === lab ? experiment : undefined
    const base: Doc = cur ? { data: 'circuit' in cur ? cur.circuit() : 'params' in cur ? cur.params() : embParams(cur), experimentId: cur.id, name: cur.title } : freshDoc(lab)
    const d = base.data as any
    let data: Doc['data'] = base.data, msg = 'New design started on an empty canvas.'
    if ((lab === 'circuit' || (lab === 'vlsi' && !isHdl(d))) && exp && cur) { data = emptyData(lab, d); msg = `New attempt for ${base.name}: the canvas is empty. Build the circuit from the procedure.` }
    else if (lab === 'circuit' || (lab === 'vlsi' && !isHdl(d))) { data = lab === 'circuit' ? emptyCircuit('analog') : emptyCircuit('digital'); base.experimentId = undefined; base.name = undefined; msg = 'New design started: empty canvas (free design). Pick an experiment above to load a ready-wired circuit.' }
    else if (lab === 'comm' || lab === 'dsp') { data = { ...d, graph: { blocks: [], wires: [], ...(lab === 'dsp' ? { fs: d.graph?.fs ?? 8000 } : {}) }, obs: {} }; msg = `New design for ${base.name}: the canvas is empty. Build the setup from the Components Library, or press Reference setup.` }
    else if (lab === 'iot' || lab === 'embedded') { data = { ...d, devs: [], obs: {} }; msg = `New design for ${base.name}: the board is empty. Add the devices yourself, or press Reference wiring.` }
    else msg = `New design for ${base.name}: the design and testbench are back to the starting code.`
    openDoc(lab, { ...base, data })
    say(true, msg)
  }
  const openDesign = async (d: Design) => {
    if (!confirmLeave(d.lab)) return
    try {
      const j = await api(`/designs/${d._id}`)
      openDoc(d.lab, { data: JSON.parse(j.design.data || '{}'), designId: d._id, name: d.name, experimentId: d.experimentId, status: d.status })
    } catch (e: any) { say(false, e.message) }
  }
  const removeDesign = async (d: Design) => {
    if (!window.confirm(`Delete “${d.name}”? This can't be undone.`)) return
    try { await api(`/designs/${d._id}`, { method: 'DELETE' }); setDesigns(x => (x || []).filter(y => y._id !== d._id)); if (docs[d.lab].designId === d._id) setDoc(d.lab, { ...docs[d.lab], designId: undefined }); say(true, 'Design deleted') } catch (e: any) { say(false, e.message) }
  }

  const currentData = (): Doc['data'] => (hdl ? hdlRef.current?.getParams() ?? doc.data : lab === 'circuit' || lab === 'vlsi' ? circuitRef.current?.getCircuit() ?? doc.data : lab === 'embedded' ? embRef.current?.getParams() ?? doc.data : lab === 'iot' ? iotRef.current?.getParams() ?? doc.data : signalRef.current?.getParams() ?? doc.data)
  const currentResults = () => (hdl ? hdlRef.current?.resultSummary() ?? '' : lab === 'circuit' || lab === 'vlsi' ? circuitRef.current?.resultSummary() ?? '' : lab === 'embedded' ? embRef.current?.resultSummary() ?? '' : lab === 'iot' ? iotRef.current?.resultSummary() ?? '' : signalRef.current?.resultSummary() ?? '')

  const save = async (submit = false, name?: string) => {
    const data = currentData()
    if (hdl && !(data as HdlParams).design.trim()) { say(false, 'Write the Verilog design before saving.'); return }
    if ((lab === 'circuit' || (lab === 'vlsi' && !hdl)) && !(data as Circuit).parts.length) { say(false, 'Add some components before saving.'); return }
    const results = currentResults()
    if (submit && !exp) return
    if (submit && !results) { say(false, 'Run the simulation first so your observations are recorded with the submission.'); return }
    const nm = name ?? doc.name
    if (!doc.designId && !name) { setNameVal(nm || (experiment ? experiment.title : `${labOf(lab).label} design`)); setNameAsk({ submit }); return }
    setSaving(true)
    try {
      const body = { lab, name: nm || 'Untitled design', experimentId: doc.experimentId || '', kind: exp ? 'experiment' : 'practice', data: JSON.stringify(data), ...(submit ? { results, status: 'submitted' } : results ? { results } : {}) }
      const j = doc.designId ? await api(`/designs/${doc.designId}`, { method: 'PUT', body: JSON.stringify(body) }) : await api('/designs', { method: 'POST', body: JSON.stringify(body) })
      setDoc(lab, { ...doc, data, designId: j.design._id, name: j.design.name, dirty: false, status: j.design.status })
      say(true, submit ? 'Experiment submitted with your observations.' : 'Design saved')
      loadDesigns()
    } catch (e: any) { say(false, e.message) } finally { setSaving(false) }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && labOpen) { e.preventDefault(); save() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const L = labOf(lab)
  // the other labs have the brief in their Theory and Procedure tabs
  const hasBrief = !!experiment && (lab === 'circuit' || (lab === 'vlsi' && !hdl))
  const actions = (
    <>
      {hasBrief && <button className={`cl-btn ece-briefbtn ${briefOpen ? 'is-on' : ''}`} onClick={() => setBriefOpen(o => !o)} aria-pressed={briefOpen} title="Aim, procedure, expected observations and theory"><FileText size={15} /> Brief</button>}
      <button className="cl-btn" onClick={newDesign} title="Start a new, unsaved design on an empty canvas (your saved work is kept)"><FilePlus size={15} /> New</button>
      <button className="cl-btn" onClick={() => setGuide(true)}><BookOpen size={15} /> Guidelines</button>
      <button className="cl-btn cl-btn-ai" onClick={() => setAi(true)}><Sparkles size={15} /> AI Assistant</button>
      <button className="cl-btn" onClick={() => save()} disabled={saving} title="Save (Ctrl+S)">{saving ? <Loader2 size={15} className="spin" /> : <Save size={15} />} Save{doc.dirty ? ' *' : ''}</button>
      {exp && <button className="cl-btn cl-btn-primary" onClick={() => save(true)} disabled={saving} title="Save with your results as a submitted experiment"><Send size={15} /> Submit Experiment</button>}
      <button className={`cl-btn ece-focus ${focus ? 'is-on' : ''}`} onClick={() => setFocus(f => !f)} aria-pressed={focus} title={focus ? 'Show the result panels again' : 'Hide the result panels and use the space for practice'}><PanelsTopLeft size={15} /> <span>{focus ? 'Show results' : 'Bigger practice area'}</span></button>
      <button className="cl-btn cl-btn-icon" onClick={() => (isFull ? document.exitFullscreen().catch(() => undefined) : goFull())} title={isFull ? 'Leave full screen (hold Esc)' : 'Use the whole screen'} aria-label={isFull ? 'Leave full screen' : 'Use the whole screen'}>{isFull ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
      <button className="cl-btn cl-btn-icon ece-labwin-x" onClick={() => setLabOpen(false)} title="Close lab" aria-label="Close lab"><X size={17} /></button>
    </>
  )
  const icon = (
    <>
      <button className="cl-btn ece-back" onClick={() => setLabOpen(false)} title="Back to all labs"><ArrowLeft size={15} /> All Labs</button>
      <span className="ece-ws-ico" style={{ color: L.color, background: `${L.color}1c`, borderColor: `${L.color}55` }}><L.Icon size={20} strokeWidth={1.9} /></span>
    </>
  )
  const title = `${WS_TITLE[lab]}${doc.name ? ` · ${doc.name}` : ''}`

  const stats = useMemo(() => {
    const ds = designs || []
    return { total: ds.length, submitted: ds.filter(d => d.status === 'submitted').length, practised: new Set(ds.map(d => d.experimentId).filter(Boolean)).size, labs: new Set(ds.map(d => d.lab)).size, last: ds[0]?.updatedAt }
  }, [designs])

  const filteredExps: AnyExperiment[] = ALL_EXPERIMENTS.filter(e => (expFilter === 'all' || expLab(e) === expFilter) && (!expQuery.trim() || `${e.title} ${e.aim}`.toLowerCase().includes(expQuery.trim().toLowerCase())))
  const submittedIds = new Set((designs || []).filter(d => d.status === 'submitted').map(d => d.experimentId))
  const startedIds = new Set((designs || []).map(d => d.experimentId).filter(Boolean))
  const shownExps = filteredExps.filter(e => statusFilter === 'all' || (statusFilter === 'done' ? submittedIds.has(e.id) : statusFilter === 'wip' ? startedIds.has(e.id) && !submittedIds.has(e.id) : !startedIds.has(e.id)))
  const allExpLabs = new Set(ALL_EXPERIMENTS.map(expLab))
  const tabs = (exp
    ? [['experiments', 'Experiments', FlaskConical], ['activities', 'My Submissions', History]]
    : [['workspaces', 'Workspaces', Layers], ['activities', 'My Practice', History]]) as [typeof tab, string, typeof Layers][]

  return (
    <div className="ece">
      <EceStyles />
      <div className="ece-hero">
        <HeroTraces />
        <div className="ece-hero-txt">
          {exp ? <h1>Intern Project <span>–</span> <em>ECE</em></h1> : <h1><em>ECE</em> <span>–</span> Virtual Labs</h1>}
          <div className="ece-hero-tag">{(exp ? ['Build', 'Simulate', 'Submit', 'Get Evaluated'] : ['Simulate', 'Practice', 'Analyze', 'Learn']).map((w, i) => <span key={w}>{i > 0 && <i />}{w}</span>)}</div>
          <p>{exp ? 'Do each ECE experiment yourself: build the setup on an empty canvas, run it, record your observations and submit it for evaluation.' : 'Practise ECE experiments freely: load the reference setup or build it yourself, simulate and learn. Your practice is saved only for you.'}</p>
          <div className="ece-hero-stats">
            {exp ? <>
              <span><b>{ALL_EXPERIMENTS.length}</b> experiments</span>
              <span><b>{submittedIds.size}</b> submitted</span>
              <span><b>{Math.max(0, startedIds.size - submittedIds.size)}</b> in progress</span>
            </> : <>
              <span><b>{LABS.length}</b> virtual labs</span>
              <span>Practice as often as you like</span>
              <span>Runs in your browser · no installs</span>
            </>}
          </div>
        </div>
        <HeroArt />
      </div>

      <div className="ece-tabs" role="tablist" style={{ ["--tabs" as string]: tabs.length } as CSSProperties}>
        {tabs.map(([k, l, Ic]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`ece-tab ${tab === k ? 'is-on' : ''}`} onClick={() => setTab(k)}>
            <Ic size={17} /> {l}{k === 'experiments' && <small>{ALL_EXPERIMENTS.length}</small>}{k === 'activities' && designs?.length ? <small>{designs.length}</small> : null}
          </button>
        ))}
      </div>

      <div className={`ece-mode-note ${exp ? 'is-exp' : ''}`}>
        {exp ? <Award size={18} /> : <Dumbbell size={18} />}
        <span>{exp
          ? <><b>Experiments for evaluation.</b> Each experiment starts on an empty canvas — build it from the procedure, run it and press <b>Submit Experiment</b>. Your submissions are listed under My Submissions.</>
          : <><b>Lab practice.</b> Try any experiment as often as you like; nothing here is submitted or graded.</>}</span>
        {exp
          ? <Link to="/student/mini-projects-ece" className="ece-mode-link">Want to practise first? ECE Virtual Labs <ArrowRight size={14} /></Link>
          : <Link to="/student/intern-projects-ece" className="ece-mode-link">Submit for evaluation: Intern Project ECE <ArrowRight size={14} /></Link>}
      </div>

      {tab === 'workspaces' && (
        <>
          <div className="ece-cards">
            {LABS.map(l => {
              const exps = ALL_EXPERIMENTS.filter(e => expLab(e) === l.id)
              return (
                <button key={l.id} className={`ece-card${l.soon ? ' is-soon' : ''}`} style={{ '--edge': l.edge } as CSSProperties}
                  title={l.soon ? `${l.card} — coming soon` : `Open the ${l.card}`}
                  onClick={() => { if (l.soon) { say(true, `${l.card} is coming soon.`); return } openLab(l.id as SaveLab) }}>
                  <span className="ece-card-art"><EceModuleArt kind={l.id} />{l.soon && <span className="ece-card-soon"><Lock size={10} /> Soon</span>}</span>
                  <b>{l.card}</b><small>{l.sub}</small>
                  {l.soon ? <span className="ece-card-cta soon"><Lock size={12} /> Coming soon</span>
                    : <span className="ece-card-cta">{exps.length} practice setups<i>Open Lab <ArrowRight size={13} /></i></span>}
                </button>
              )
            })}
          </div>
          <div className="ece-flow">
            <div className="ece-flow-head"><ListChecks size={26} /><b>How It Works –<br />Student Flow</b></div>
            <ol className="ece-flow-steps">
              {PRACTICE_FLOW.map((f, i) => (
                <li key={f.title}>
                  <span className="ece-flow-n">{i + 1}</span>
                  <f.Icon size={28} strokeWidth={1.6} className="ece-flow-ico" />
                  <div><b>{f.title}</b><span>{f.text}</span></div>
                  {i < PRACTICE_FLOW.length - 1 && <ArrowRight size={16} className="ece-flow-arrow" />}
                </li>
              ))}
            </ol>
          </div>
        </>
      )}

      {labOpen && (
        <div className={`ece-labwin ${focus ? 'is-focus' : ''}`} role="dialog" aria-modal="true" aria-label={WS_TITLE[lab]}>
          <div className="ece-labwin-body">
            {hasBrief && briefOpen && experiment && (
              <aside className="ece-side" aria-label="Experiment brief">
                <div className="ece-side-h"><FlaskConical size={16} /><b>{experiment.title}</b><button className="cl-x" onClick={() => setBriefOpen(false)} aria-label="Close the brief" title="Close the brief"><X size={16} /></button></div>
                <div className="ece-side-b">
                  <div className="ece-side-p"><span className={`ece-pill ${experiment.level.toLowerCase()}`}>{experiment.level}</span><span>{experiment.minutes} min</span>{doc.status === 'submitted' && <span className="ece-pill ok"><CheckCircle2 size={11} /> Submitted</span>}</div>
                  <h5>Aim</h5><p>{experiment.aim}</p>
                  <h5>Procedure</h5><ol>{experiment.procedure.map((p, i) => <li key={i}>{p}</li>)}</ol>
                  <h5>Expected observations</h5><ul>{experiment.observe.map((p, i) => <li key={i}>{p}</li>)}</ul>
                  <h5>Theory</h5><p>{experiment.theory}</p>
                  <h5>Apparatus</h5><p>{experiment.apparatus.join(' · ')}</p>
                </div>
              </aside>
            )}
            {hdl ? (
              <HdlLab key={`${lab}-${wsKey}`} ref={hdlRef} initial={doc.data as HdlParams} experimentId={doc.experimentId}
                onPick={id => { const e = ALL_EXPERIMENTS.find(x => x.id === id); if (e) startExperiment(e) }}
                onChange={p => setDocs(x => ({ ...x, [lab]: { ...x[lab], data: p, dirty: true } }))} title={title} icon={icon} actions={actions} />
            ) : lab === 'circuit' || lab === 'vlsi' ? (
              <CircuitLab key={`${lab}-${wsKey}`} ref={circuitRef} kit={lab === 'vlsi' ? 'digital' : 'analog'} initial={doc.data as Circuit}
                experiments={EXPERIMENTS.filter(e => e.lab === lab)} experimentId={doc.experimentId}
                onPick={id => { const e = EXPERIMENTS.find(x => x.id === id); if (e) startExperiment(e) }}
                onChange={c => setDocs(x => ({ ...x, [lab]: { ...x[lab], data: c, dirty: true } }))} title={title} icon={icon} actions={actions} />
            ) : lab === 'comm' ? (
              <CommLab key={`${lab}-${wsKey}`} ref={signalRef} initial={doc.data as CommParams} experiments={COMM_EXPERIMENTS} experimentId={doc.experimentId}
                onPick={id => { const e = ALL_EXPERIMENTS.find(x => x.id === id); if (e) startExperiment(e) }}
                onChange={p => setDocs(x => ({ ...x, [lab]: { ...x[lab], data: p, dirty: true } }))} title={title} icon={icon} actions={actions} />
            ) : lab === 'iot' ? (
              <IotLab key={`${lab}-${wsKey}`} ref={iotRef} initial={doc.data as IotParams} experimentId={doc.experimentId}
                onPick={id => { const e = ALL_EXPERIMENTS.find(x => x.id === id); if (e) startExperiment(e) }}
                onChange={p => setDocs(x => ({ ...x, [lab]: { ...x[lab], data: p, dirty: true } }))} title={title} icon={icon} actions={actions} />
            ) : lab === 'embedded' ? (
              <EmbeddedLab key={`${lab}-${wsKey}`} ref={embRef} initial={doc.data as EmbeddedParams} experimentId={doc.experimentId}
                onPick={id => { const e = ALL_EXPERIMENTS.find(x => x.id === id); if (e) startExperiment(e) }}
                onChange={p => setDocs(x => ({ ...x, [lab]: { ...x[lab], data: p, dirty: true } }))} title={title} icon={icon} actions={actions} />
            ) : (
              <DspLab key={`${lab}-${wsKey}`} ref={signalRef} initial={doc.data as DspParams} experiments={DSP_EXPERIMENTS} experimentId={doc.experimentId}
                onPick={id => { const e = ALL_EXPERIMENTS.find(x => x.id === id); if (e) startExperiment(e) }}
                onChange={p => setDocs(x => ({ ...x, [lab]: { ...x[lab], data: p, dirty: true } }))} title={title} icon={icon} actions={actions} />
            )}
          </div>
        </div>
      )}

      {tab === 'experiments' && (
        <>
          <div className="ece-filter">
            {([['all', 'All'], ['circuit', 'Circuit Simulation'], ['comm', 'Communication'], ['dsp', 'Signal Processing'], ['embedded', 'Embedded Systems'], ['iot', 'IoT'], ['vlsi', 'VLSI / HDL']] as const).filter(([k]) => k === 'all' || allExpLabs.has(k)).map(([k, l]) => (
              <button key={k} className={`ece-chip ${expFilter === k ? 'is-on' : ''}`} onClick={() => setExpFilter(k)}>{l}</button>
            ))}
            <label className="ece-search"><Search size={14} /><input value={expQuery} onChange={e => setExpQuery(e.target.value)} placeholder="Search experiments…" /></label>
          </div>
          <div className="ece-ip-head">
            <b>All Experiments</b><small>{shownExps.length}</small>
            <select className="ece-ip-status" value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="Filter by status">
              <option value="all">All statuses</option><option value="new">Not started</option><option value="wip">In progress</option><option value="done">Submitted</option>
            </select>
          </div>
          <div className="ece-ip-list">
            {shownExps.map(e => {
              const l = labOf(expLab(e))
              const info = catalog[e.id]
              const st = submittedIds.has(e.id) ? 'done' : startedIds.has(e.id) ? 'wip' : 'new'
              return (
                <div key={e.id} className="ece-ip-card" role="button" tabIndex={0} onClick={() => startExperiment(e)} onKeyDown={k => { if (k.key === 'Enter') startExperiment(e) }}>
                  <ExpThumb src={info?.image ? `${baseURL}${info.image}` : ''} pending={!!info?.imagePending} color={l.color} Icon={l.Icon} />
                  <div className="ece-ip-main">
                    <h4>{e.title}</h4>
                    <div className="ece-ip-tags">
                      <span className="ece-ip-tag" style={{ color: l.color, background: `${l.color}1c`, borderColor: `${l.color}44` }}>{l.label}</span>
                      <span className={`ece-pill ${e.level.toLowerCase()}`}>{e.level}</span>
                    </div>
                    <p>{e.aim}</p>
                    <div className="ece-ip-done"><Users size={13} /> {info?.completed ? <><b>{info.completed}</b> {info.completed === 1 ? 'student' : 'students'} submitted</> : 'No one has submitted this yet'}</div>
                  </div>
                  <div className="ece-ip-col"><Clock size={16} /><div><small>Duration</small><b>{e.minutes} min</b></div></div>
                  <div className="ece-ip-col"><Award size={16} /><div><small>Status</small>
                    <b className={`ece-ip-st is-${st}`}>{st === 'done' ? 'Submitted' : st === 'wip' ? 'In progress' : 'Not started'}</b></div></div>
                  <div className="ece-ip-act">
                    <button className={`ece-btn ${st === 'done' ? '' : 'ece-btn-primary'}`} onClick={k => { k.stopPropagation(); startExperiment(e) }}>
                      {st === 'done' ? 'View Experiment' : st === 'wip' ? 'Continue' : 'Start Experiment'} <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
            {!shownExps.length && <div className="ece-empty"><Search size={26} /><b>No experiments match</b>Try another search or status.</div>}
          </div>
        </>
      )}


      {tab === 'activities' && (
        <>
          <div className="ece-stats">
            <div className="ece-stat"><small>{exp ? 'Experiments started' : 'Saved designs'}</small><b>{stats.total}</b></div>
            <div className="ece-stat"><small>{exp ? 'Experiments submitted' : 'Experiments practised'}</small><b>{exp ? stats.submitted : stats.practised}</b></div>
            <div className="ece-stat"><small>Labs used</small><b>{stats.labs}</b></div>
            <div className="ece-stat"><small>Last activity</small><b style={{ fontSize: 16 }}>{stats.last ? fmtDate(stats.last) : '—'}</b></div>
          </div>
          {designs === null ? <div className="ece-empty"><Loader2 size={24} className="spin" /></div> : !designs.length ? (
            <div className="ece-empty"><FolderOpen size={30} />{exp ? <><b>No experiments yet</b>Open the Experiments tab, start one and press Save or Submit Experiment.</> : <><b>No saved practice yet</b>Open a workspace or a Lab Experiment and press Save to keep your design.</>}</div>
          ) : (
            <div className="ece-list">
              <div className="ece-row head"><span /><span>Design</span><span>Lab</span><span>Updated</span><span>Status</span><span /></div>
              {designs.map(d => {
                const l = labOf(d.lab)
                const ex = ALL_EXPERIMENTS.find(e => e.id === d.experimentId)
                return (
                  <div key={d._id} className="ece-row">
                    <span className="ece-row-ico" style={{ color: l.color, background: `${l.color}1a` }}><l.Icon size={18} /></span>
                    <span><b>{d.name}</b><small>{ex ? `Experiment: ${ex.title}` : 'Own design'}</small></span>
                    <span>{l.label}</span>
                    <span>{fmtDate(d.updatedAt)}</span>
                    <span>{d.status === 'submitted' ? <span className="ece-pill ok"><CheckCircle2 size={11} /> Submitted</span> : <span className="ece-pill">Draft</span>}</span>
                    <span className="ece-row-act">
                      <button className="ece-btn ece-btn-sm" onClick={() => openDesign(d)}><FolderOpen size={14} /> Open</button>
                      <button className="ece-btn ece-btn-sm" onClick={() => removeDesign(d)} aria-label={`Delete ${d.name}`}><Trash2 size={14} /></button>
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* ── name dialog ── */}
      {nameAsk && (
        <div className="ece-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) setNameAsk(null) }}>
          <div className="ece-modal" role="dialog" aria-modal="true">
            <div className="ece-modal-h"><Save size={18} style={{ color: '#fb923c' }} /><h4>{nameAsk.submit ? 'Submit experiment' : 'Save design'}</h4><button className="cl-x" onClick={() => setNameAsk(null)} aria-label="Close"><X size={16} /></button></div>
            <div className="ece-modal-b">
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Name</label>
              <input className="ece-input" autoFocus value={nameVal} maxLength={120} onChange={e => setNameVal(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && nameVal.trim()) { const s = nameAsk.submit; setNameAsk(null); save(s, nameVal.trim()) } }} />
              {nameAsk.submit && <p style={{ marginTop: 10, marginBottom: 0 }}>Your design and the latest simulation results (measurements / truth table) are saved as your observations. You can still open and change it later.</p>}
            </div>
            <div className="ece-modal-f">
              <button className="ece-btn" onClick={() => setNameAsk(null)}>Cancel</button>
              <button className="ece-btn ece-btn-primary" disabled={!nameVal.trim()} onClick={() => { const s = nameAsk.submit; setNameAsk(null); save(s, nameVal.trim()) }}>{nameAsk.submit ? <><Send size={14} /> Submit</> : <><Save size={14} /> Save</>}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── guidelines ── */}
      {guide && (
        <div className="ece-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) setGuide(false) }}>
          <div className="ece-modal wide" role="dialog" aria-modal="true">
            <div className="ece-modal-h"><BookOpen size={18} style={{ color: '#fb923c' }} /><h4>Guidelines · {GUIDE[lab === 'vlsi' && !hdl ? 'vlsiOld' : lab].title}</h4><button className="cl-x" onClick={() => setGuide(false)} aria-label="Close"><X size={16} /></button></div>
            <div className="ece-modal-b">
              <h5>How to use this workspace</h5>
              <ul>{GUIDE[lab === 'vlsi' && !hdl ? 'vlsiOld' : lab].points.map((p, i) => <li key={i}>{exp ? p : practiceText(p)}</li>)}</ul>
              <h5>Lab rules</h5>
              <ul>
                <li>Save your work often (Ctrl+S). Saved work is in {exp ? 'My Submissions' : 'My Practice'}.</li>
                {exp
                  ? <li>Build the setup yourself from the procedure, compare your readings with the expected observations and press Submit Experiment — your measurements are recorded with the design.</li>
                  : <li>This is practice: nothing is submitted. To submit an experiment for evaluation, do it in Intern Projects → Intern Project ECE.</li>}
                <li>The simulator models real parts closely (diode drops, transistor gain, op-amp saturation), so results match the theory within a few percent.</li>
                <li>Use the AI Assistant to understand a concept or debug your circuit; write your lab record and viva answers in your own words.</li>
              </ul>
            </div>
            <div className="ece-modal-f"><button className="ece-btn ece-btn-primary" onClick={() => setGuide(false)}>Got it</button></div>
          </div>
        </div>
      )}

      {ai && <Assistant lab={lab} experiment={experiment?.title} context={() => {
        const d = currentData()
        const res = currentResults()
        const body = isHdl(d) ? `Verilog design:\n${(d as HdlParams).design}\nTestbench:\n${(d as HdlParams).tb}\nSynthesis target: ${(d as HdlParams).tech} nm, ${(d as HdlParams).clock} MHz` : lab === 'circuit' || lab === 'vlsi' ? netlistText(d as Circuit, doc.name || WS_TITLE[lab]) : lab === 'embedded' ? `Arduino Uno sketch (wiring: ${(d as EmbeddedParams).hw}):\n${(d as EmbeddedParams).code}` : lab === 'iot' ? `IoT node setup: ${JSON.stringify({ ...(d as IotParams), net: { ...(d as IotParams).net, pass: '***' } })}` : `Settings: ${JSON.stringify(d)}`
        return `${body}${res ? `\nLatest results:\n${res}` : '\n(The simulation has not been run yet.)'}`
      }} api={api} onClose={() => setAi(false)} />}

      {flash && <div className={`ece-flash ${flash.ok ? 'ok' : 'err'}`}>{flash.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}{flash.text}</div>}
      <style>{'.ece .spin,.ece-drawer .spin{animation:cl-spin 1s linear infinite}'}</style>
    </div>
  )
}
export default EceVirtualLabs

/* Intern Project ECE card picture: the AI photo from the DB, or the lab icon (pulsing while the photo is being made) */
const ExpThumb = ({ src, pending, color, Icon }: { src: string; pending: boolean; color: string; Icon: typeof Cpu }) => {
  const [broken, setBroken] = useState(false)
  if (src && !broken) return <img className="ece-ip-img" src={src} alt="" width={132} height={99} loading="lazy" decoding="async" crossOrigin="anonymous" onError={() => setBroken(true)} />
  return <span className={`ece-ip-img is-icon${pending ? ' is-pending' : ''}`} style={{ color, background: `${color}1a` }}><Icon size={30} /></span>
}

/* ─────────────────────────── AI assistant drawer ─────────────────────────── */

const SUGGEST: Record<SaveLab, string[]> = {
  circuit: ['Explain how my circuit works', 'Why is my output not what I expect?', 'Check my circuit for wiring mistakes', 'Give me 5 viva questions on this experiment'],
  vlsi: ['Explain my Verilog design', 'Why does my testbench fail?', 'How can I reduce the area or the delay?', 'Give me 5 viva questions on this experiment'],
  comm: ['Explain this modulation scheme', 'How do I calculate the bandwidth?', 'Compare AM and FM for noise', 'Give me 5 viva questions'],
  dsp: ['Explain aliasing with my settings', 'How many taps should my filter have?', 'FIR vs IIR filters?', 'Give me 5 viva questions'],
  embedded: ['Explain my Arduino sketch line by line', 'Why does my code not compile?', 'How do I use millis() instead of delay()?', 'Give me 5 viva questions'],
  iot: ['Explain how MQTT publish/subscribe works here', 'Why does my ESP32 not connect?', 'Why can I not read an ADC2 pin with Wi-Fi on?', 'Give me 5 viva questions'],
}

const Assistant = ({ lab, experiment, context, api, onClose }: { lab: SaveLab; experiment?: string; context: () => string; api: (p: string, i?: RequestInit) => Promise<any>; onClose: () => void }) => {
  const [msgs, setMsgs] = useState<{ role: 'user' | 'assistant'; content: string }[]>([])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState<number | null>(null)
  const chatRef = useRef<HTMLDivElement>(null)
  useEffect(() => { chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' }) }, [msgs, busy])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  const ask = async (text: string) => {
    const question = text.trim()
    if (!question || busy) return
    const history = msgs.slice(-6)
    setMsgs(m => [...m, { role: 'user', content: question }]); setQ(''); setBusy(true)
    try {
      const j = await api('/assistant', { method: 'POST', body: JSON.stringify({ lab, experiment, context: context(), question, history }) })
      setMsgs(m => [...m, { role: 'assistant', content: j.answer || 'Sorry, I could not answer that.' }]); setLeft(j.left)
    } catch (e: any) { setMsgs(m => [...m, { role: 'assistant', content: `⚠ ${e.message}` }]) } finally { setBusy(false) }
  }
  return (
    <div className="ece-drawer" role="dialog" aria-label="AI Assistant">
      <div className="ece-modal-h"><Sparkles size={18} style={{ color: '#a78bfa' }} /><h4>AI Lab Assistant</h4><button className="cl-x" onClick={onClose} aria-label="Close"><X size={16} /></button></div>
      <div className="ece-chat" ref={chatRef}>
        {!msgs.length && (
          <>
            <div className="ece-msg ai">Hi! I can see your current {lab === 'circuit' ? 'circuit' : lab === 'vlsi' ? 'Verilog design' : 'lab settings'} and its latest results. Ask me about a concept, a formula or why your circuit behaves the way it does.</div>
            <div className="ece-sugg">{SUGGEST[lab].map(s => <button key={s} onClick={() => ask(s)}><Lightbulb size={11} style={{ verticalAlign: -1, marginRight: 4 }} />{s}</button>)}</div>
          </>
        )}
        {msgs.map((m, i) => <div key={i} className={`ece-msg ${m.role === 'user' ? 'user' : 'ai'}`}>{m.content}</div>)}
        {busy && <div className="ece-msg ai"><Loader2 size={14} className="spin" style={{ verticalAlign: -2 }} /> Thinking…</div>}
      </div>
      {left != null && <div style={{ padding: '0 14px 4px', fontSize: 11.5, color: '#8ea0bf' }}>{left} questions left today</div>}
      <div className="ece-ask">
        <textarea rows={2} value={q} placeholder="Ask about your circuit…" onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(q) } }} />
        <button className="cl-btn cl-btn-ai" onClick={() => ask(q)} disabled={busy || !q.trim()} aria-label="Send"><Send size={15} /></button>
      </div>
    </div>
  )
}

/* hero banner: faint PCB traces behind the text and a lab bench (oscilloscope + board) on the right */
const HeroTraces = () => (
  <svg className="ece-hero-bg" viewBox="0 0 1200 170" preserveAspectRatio="xMidYMid slice" aria-hidden>
    <g fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity=".16">
      <path d="M0 30 H180 L210 60 H420 L450 30 H620" /><path d="M0 140 H120 L150 110 H360 L390 140 H560" />
      <path d="M520 0 V40 L550 70 H760" /><path d="M640 170 V130 L670 100 H880" /><path d="M300 0 V18 L320 38" />
    </g>
    <g fill="#38bdf8" fillOpacity=".35">{[[180, 30], [420, 60], [620, 30], [120, 140], [360, 110], [560, 140], [760, 70], [880, 100], [320, 38]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={3} />)}</g>
  </svg>
)
const HeroArt = () => {
  const sine = Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${178 + i * 2.1},${72 - 22 * Math.sin((i / 60) * Math.PI * 4)}`).join('')
  const sq = 'M178 112 H199 V98 H220 V112 H241 V98 H262 V112 H283 V98 H304'
  return (
    <svg className="ece-hero-art" viewBox="0 0 430 160" aria-hidden>
      <defs>
        <linearGradient id="eh-body" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#334155" /><stop offset="1" stopColor="#111827" /></linearGradient>
        <linearGradient id="eh-pcb" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#0f3b3a" /><stop offset="1" stopColor="#0a2224" /></linearGradient>
        <radialGradient id="eh-floor" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#38bdf8" stopOpacity=".35" /><stop offset="1" stopColor="#38bdf8" stopOpacity="0" /></radialGradient>
        <filter id="eh-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <ellipse cx="230" cy="150" rx="210" ry="14" fill="url(#eh-floor)" />
      {/* oscilloscope */}
      <rect x="160" y="14" width="250" height="132" rx="12" fill="url(#eh-body)" stroke="#475569" />
      <rect x="170" y="24" width="150" height="104" rx="6" fill="#04141a" stroke="#0e7490" strokeOpacity=".7" />
      <g stroke="#155e75" strokeOpacity=".55" strokeWidth=".7">
        {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={178 + i * 15.75} x2={178 + i * 15.75} y1="30" y2="122" />)}
        {Array.from({ length: 7 }, (_, i) => <line key={`h${i}`} x1="178" x2="304" y1={30 + i * 15.3} y2={30 + i * 15.3} />)}
      </g>
      <path d={sine} fill="none" stroke="#4ade80" strokeWidth="2" filter="url(#eh-glow)" />
      <path d={sq} fill="none" stroke="#facc15" strokeWidth="1.6" filter="url(#eh-glow)" />
      <text x="176" y="40" fill="#67e8f9" fontSize="7" fontFamily="ui-monospace,monospace">CH1 1.00 V  1 kHz</text>
      {[[340, 40, '#fb923c'], [372, 40, '#38bdf8'], [340, 74, '#94a3b8'], [372, 74, '#94a3b8']].map(([x, y, c]) => <g key={`${x}-${y}`}><circle cx={x as number} cy={y as number} r="10" fill="#0f172a" stroke={c as string} strokeWidth="2" /><line x1={x as number} y1={y as number} x2={(x as number) + 5} y2={(y as number) - 6} stroke={c as string} strokeWidth="2" strokeLinecap="round" /></g>)}
      {[0, 1, 2, 3].map(i => <rect key={i} x={333 + i * 16} y="100" width="11" height="7" rx="2" fill={['#22c55e', '#facc15', '#38bdf8', '#ef4444'][i]} opacity=".85" />)}
      {[0, 1].map(i => <circle key={i} cx={345 + i * 24} cy="126" r="4.5" fill="#0f172a" stroke="#64748b" />)}
      {/* probe cable */}
      <path d="M345 130 C330 165 150 160 110 118" fill="none" stroke="#38bdf8" strokeWidth="2" strokeOpacity=".8" />
      {/* board with a chip */}
      <g transform="translate(14 74) rotate(-4)">
        <rect width="132" height="66" rx="7" fill="url(#eh-pcb)" stroke="#14b8a6" strokeOpacity=".6" />
        <g fill="none" stroke="#2dd4bf" strokeOpacity=".55" strokeWidth="1.2"><path d="M10 14 H44 L52 22" /><path d="M10 52 H40 L48 44" /><path d="M86 22 L94 14 H122" /><path d="M86 44 L94 52 H122" /></g>
        <rect x="48" y="16" width="38" height="34" rx="3" fill="#0b0f19" stroke="#475569" />
        {Array.from({ length: 5 }, (_, i) => <g key={i}><rect x={52 + i * 7} y="11" width="3" height="5" fill="#cbd5e1" /><rect x={52 + i * 7} y="50" width="3" height="5" fill="#cbd5e1" /></g>)}
        <text x="67" y="36" fill="#94a3b8" fontSize="7" textAnchor="middle" fontFamily="ui-monospace,monospace">ECE</text>
        <circle cx="16" cy="33" r="4" fill="#ef4444" filter="url(#eh-glow)" /><circle cx="116" cy="33" r="4" fill="#22c55e" filter="url(#eh-glow)" />
      </g>
    </svg>
  )
}
