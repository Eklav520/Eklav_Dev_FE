/* ECE Virtual Labs: how damage looks — the mark on a failed part and the panel that explains the fault. Shared by the
   Circuit Simulation Lab and the breadboard of the Embedded Systems Lab. */
import type { CSSProperties } from 'react'
import { AlertTriangle, CheckCircle2, RotateCcw, Wrench } from 'lucide-react'
import type { Fault } from './damage'

/** glass splinters of a burst bulb: direction in degrees, distance, size */
const SHARDS = [[-168, 34, 5], [-140, 42, 4], [-112, 36, 6], [-84, 46, 4], [-58, 38, 5], [-30, 44, 4], [-8, 33, 6], [24, 38, 4], [62, 30, 5], [118, 32, 4], [154, 37, 5]]
const Burst = ({ cx, cy }: { cx: number; cy: number }) => (
  <g>
    <circle cx={cx} cy={cy} r={17} className="cl-glass-hole" />
    {/* what is left of the glass, and the broken filament */}
    <path d={`M${cx - 15} ${cy + 1} L${cx - 12} ${cy - 4} L${cx - 9} ${cy + 3} L${cx - 5} ${cy - 1} L${cx - 1} ${cy + 5} L${cx + 4} ${cy} L${cx + 8} ${cy + 4} L${cx + 11} ${cy - 5} L${cx + 15} ${cy + 1} A15 15 0 0 1 ${cx - 15} ${cy + 1} Z`} className="cl-glass" />
    <path d={`M${cx - 15} ${cy} L${cx - 6} ${cy + 7} L${cx - 4} ${cy + 2} M${cx + 15} ${cy} L${cx + 6} ${cy + 8} L${cx + 5} ${cy + 3}`} className="cl-filament" />
    {SHARDS.map(([a, d, s], k) => {
      const r = (a * Math.PI) / 180
      return <path key={k} d={`M0 ${-s} L${s * 0.7} ${s * 0.6} L${-s * 0.6} ${s * 0.4} Z`} className="cl-shard"
        style={{ '--x': `${cx + d * Math.cos(r)}px`, '--y': `${cy + d * Math.sin(r) + 8}px`, '--x0': `${cx}px`, '--y0': `${cy}px`, '--r': `${a * 3}deg` } as CSSProperties} />
    })}
  </g>
)

/** Drawn over a part (box = x0, y0, x1, y1): a glow while it overheats, then a flash, scorch marks and smoke once it has
    failed. A bulb (glass) bursts. */
export const DamageMark = ({ box: [x0, y0, x1, y1], heat, fault, glass }: { box: [number, number, number, number]; heat: number; fault?: Fault; glass?: boolean }) => {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  if (!fault) return heat > 0.05 ? <circle cx={cx} cy={cy} r={18 + 10 * heat} className="cl-heat" opacity={0.25 + 0.6 * heat} /> : null
  const tripped = fault.tag === 'TRIPPED'
  const tag = glass ? 'BURST' : fault.tag, w = tag.length * 6.6 + 14
  return (
    <g className="cl-burnt" pointerEvents="none">
      {!tripped && <>
        {glass ? <Burst cx={cx} cy={cy} /> : <><circle cx={cx} cy={cy} r={17} className="cl-scorch" />
        <path d={`M${cx - 8} ${cy - 7} L${cx - 1} ${cy - 1} L${cx - 4} ${cy + 3} L${cx + 7} ${cy + 9} M${cx + 8} ${cy - 8} L${cx + 1} ${cy} L${cx + 3} ${cy + 3}`} className="cl-crack" /></>}
        {[0, 1, 2, 3].map(k => <circle key={k} cx={cx + (k % 2 ? 4 : -4)} cy={cy - 12} r={6} className="cl-smoke" style={{ animationDelay: `${k * 0.6}s` }} />)}
        <circle cx={cx} cy={cy} r={26} className="cl-flash" />
      </>}
      <rect x={cx - w / 2} y={y1 + 6} width={w} height={17} rx={8.5} className="cl-burnt-tag" />
      <text x={cx} y={y1 + 18} textAnchor="middle" className="cl-burnt-text">{tag}</text>
    </g>
  )
}

const action = (f: Fault) => (f.tag === 'TRIPPED' ? `Reset ${f.name}` : f.tag === 'FUSE BLOWN' ? `Replace fuse of ${f.name}` : f.label === 'Arduino Uno' ? 'Replace the Arduino' : `Replace ${f.name}`)

/** onRepair(id) replaces one part; onRepair() replaces everything and runs again. */
export const FaultPanel = ({ faults, onRepair }: { faults: Fault[]; onRepair: (id?: string) => void }) => {
  if (!faults.length) return null
  return (
    <div className="cl-dmg" role="alert">
      <div className="cl-dmg-h">
        <AlertTriangle size={17} />
        <b>{faults.every(f => f.tag === 'TRIPPED') ? 'Supply protection tripped' : 'Component damage detected'}</b>
        <button className="cl-btn cl-btn-sm cl-btn-primary" onClick={() => onRepair()} title="Replace every failed part and run again. If the wiring is still wrong, it will fail again."><Wrench size={13} /> Repair &amp; Retry</button>
      </div>
      {faults.map(f => (
        <div key={f.id} className="cl-dmg-row">
          <dl>
            <dt>Component</dt><dd>{f.name} ({f.label})</dd>
            <dt>Fault</dt><dd>{f.fault}</dd>
            <dt>Cause</dt><dd>{f.cause}</dd>
            <dt>Measured</dt><dd>{f.measured} <small>(limit {f.limit})</small></dd>
            <dt>Result</dt><dd>{f.result}</dd>
          </dl>
          <div className="cl-dmg-fix">
            <b><CheckCircle2 size={15} /> How to fix</b>
            <ol>{f.fix.map(x => <li key={x}>{x}</li>)}</ol>
            <button className="cl-btn cl-btn-sm" onClick={() => onRepair(f.id)}><RotateCcw size={13} /> {action(f)}</button>
          </div>
        </div>
      ))}
    </div>
  )
}
