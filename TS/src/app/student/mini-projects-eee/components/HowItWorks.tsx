/* Running commentary beside the moving picture, under the live measurements. While the simulation runs it says what is
   happening and why, with the live values, and a soft light falls on the part it speaks about. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Activity, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { sub } from './pe/Charts'
import type { HowStep } from './explain'

const STEP_MS = 7000
export default function HowItWorks({ steps, on }: { steps: HowStep[]; on: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const [svg, setSvg] = useState<SVGSVGElement | null>(null)
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(false)
  const n = steps.length
  /* the diagram may be replaced by another one (for example when the test changes), so look it up again */
  useEffect(() => { const el = root.current?.closest('.ec-body, .em-body')?.querySelector<SVGSVGElement>('svg.ec-sch, svg.em-rig-svg') || null; if (el !== svg) setSvg(el) })
  useEffect(() => { setI(0); setPlay(on) }, [on])
  useEffect(() => {
    if (!on || !play) return
    const t = setTimeout(() => { setI((i + 1) % n) }, STEP_MS)
    return () => clearTimeout(t)
  }, [on, play, i, n])
  const vb = useMemo(() => svg?.getAttribute('viewBox')?.split(/\s+/).map(Number), [svg])
  if (!n) return null
  if (!on) return <div ref={root} className="hw off"><Activity size={16} /><span>Press <b>Run Simulation</b> and watch the current flow.</span></div>
  const k = Math.min(i, n - 1), st = steps[k], frac = (k + 1) / n
  const go = (x: number) => { setPlay(false); setI((x + n) % n) }
  const [x, y, w, h] = st.box
  return (
    <div ref={root} className="hw">
      {svg && vb && createPortal(
        <g pointerEvents="none" className="hw-glow" key={k}>
          <rect x={x + 8} y={y + 8} width={Math.max(8, w - 16)} height={Math.max(8, h - 16)} rx="26" fill="#ffb46b" />
        </g>, svg)}
      <div className="hw-t"><Activity size={17} /> What is happening
        <button onClick={() => go(k - 1)} title="Before" aria-label="Previous explanation"><ChevronLeft size={17} /></button>
        <button onClick={() => setPlay(p => !p)} title={play ? 'Pause' : 'Play'} aria-label={play ? 'Pause' : 'Play'}>{play ? <Pause size={14} /> : <Play size={14} fill="currentColor" />}</button>
        <button onClick={() => go(k + 1)} title="Next" aria-label="Next explanation"><ChevronRight size={17} /></button></div>
      <div className="hw-line"><i style={{ width: `${frac * 100}%` }} /></div>
      <div className="hw-say" key={k} aria-live="polite"><b>{sub(st.t)}</b><p>{sub(st.d)}</p></div>
      <small className="hw-key"><i />Current, shown in slow motion</small>
    </div>
  )
}
