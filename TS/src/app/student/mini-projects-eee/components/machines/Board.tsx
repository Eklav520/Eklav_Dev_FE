/* Connections tab: click a terminal, then another, to run a wire. Click a wire to remove it.
   "Check connections" compares the wiring with the required nets. */
import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Eraser, Lightbulb, Wand2, XCircle, ShieldCheck } from 'lucide-react'
import { checkWires, type Board, type Part, type Term, type WireCheck } from './circuits'

const COLORS = ['#ef4444', '#facc15', '#3b82f6', '#e2e8f0', '#22c55e', '#a855f7']
const termColor = (t: Term) => (/^(\+|R|P|M)$/.test(t.label) ? '#ef4444' : /^(−|N)$/.test(t.label) ? '#0f172a' : t.label === 'Y' ? '#facc15' : t.label === 'B' ? '#3b82f6' : '#64748b')

function PartArt({ p }: { p: Part }) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2
  const top = p.terms.some(t => t.side === 't'), dy = top && p.h < 100 ? p.h - 34 : 0 // titles go to the bottom when terminals are on top
  const head = (fill: string) => (
    <>
      <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="10" fill={fill} stroke="#475569" strokeWidth="1.2" />
      <text x={cx} y={p.y + 16 + dy} textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800">{p.label}</text>
      <text x={cx} y={p.y + 29 + dy} textAnchor="middle" fill="#94a3b8" fontSize="9">{p.sub}</text>
    </>
  )
  const my = dy ? p.y + 30 : p.y + 52 // meter face position
  if (p.kind === 'ammeter' || p.kind === 'voltmeter') return (
    <g>{head('#1e293b')}<circle cx={cx} cy={my} r="14" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" /><text x={cx} y={my + 5} textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">{p.kind === 'ammeter' ? 'A' : 'V'}</text></g>
  )
  if (p.kind === 'wattmeter') return (
    <g>{head('#1e293b')}<rect x={cx - 34} y={dy ? p.y + 16 : p.y + 38} width="68" height="24" rx="5" fill="#f8fafc" /><text x={cx} y={dy ? p.y + 33 : p.y + 55} textAnchor="middle" fill="#0f172a" fontSize="13" fontWeight="900">W</text></g>
  )
  if (p.kind === 'src3' || p.kind === 'src1' || p.kind === 'srcdc') return (
    <g>{head('#334155')}<circle cx={cx - 10} cy={cy + 30} r="22" fill="#1e293b" stroke="#64748b" /><path d={p.kind === 'srcdc' ? `M${cx - 22} ${cy + 30}h24M${cx - 10} ${cy + 22}v16` : `M${cx - 26} ${cy + 30}q8 -14 16 0t16 0`} fill="none" stroke="#fdba74" strokeWidth="2.2" /></g>
  )
  if (p.kind === 'motor3' || p.kind === 'dcmotor') return (
    <g>{head(p.kind === 'motor3' ? '#1e3a8a' : '#3f3f46')}<circle cx={cx + 6} cy={cy + 16} r="44" fill={p.kind === 'motor3' ? '#2563eb' : '#52525b'} stroke="#0f172a" strokeWidth="2" /><text x={cx + 6} y={cy + 22} textAnchor="middle" fill="#fff" fontSize="18" fontWeight="900">M</text><text x={cx + 6} y={cy + 40} textAnchor="middle" fill="#e2e8f0" fontSize="10">{p.kind === 'motor3' ? '3 ~' : 'DC'}</text>
      {p.kind === 'dcmotor' && <><text x={p.x + 26} y={p.y + 62} fill="#94a3b8" fontSize="8">armature</text><text x={p.x + 26} y={p.y + 162} fill="#94a3b8" fontSize="8">shunt field</text></>}</g>
  )
  if (p.kind === 'starter') return (
    <g>{head('#3f3f46')}{Array.from({ length: 6 }, (_, i) => <circle key={i} cx={p.x + 40 + i * 18} cy={p.y + 50} r="4" fill="#fbbf24" />)}<line x1={cx} y1={p.y + 76} x2={p.x + 44} y2={p.y + 50} stroke="#e2e8f0" strokeWidth="3" /><text x={p.x + p.w - 10} y={p.y + 72} textAnchor="end" fill="#94a3b8" fontSize="8">NVC · OLR</text></g>
  )
  if (p.kind === 'rheostat') return (
    <g>{head('#3f3f46')}<path d={`M${p.x + 22} ${dy ? p.y + 26 : p.y + 54}` + Array.from({ length: 8 }, (_, i) => `l6 ${i % 2 ? 8 : -8}l6 ${i % 2 ? -8 : 8}`).join('')} fill="none" stroke="#e2e8f0" strokeWidth="1.8" /><line x1={p.x + 30} y1={dy ? p.y + 38 : p.y + 68} x2={p.x + p.w - 40} y2={dy ? p.y + 12 : p.y + 40} stroke="#fb923c" strokeWidth="2" /></g>
  )
  if (p.kind === 'tf') return (
    <g>{head('#334155')}<rect x={cx - 46} y={p.y + 44} width="92" height="130" rx="4" fill="none" stroke="#94a3b8" strokeWidth="6" />
      {Array.from({ length: 6 }, (_, i) => <g key={i}><path d={`M${cx - 52} ${p.y + 62 + i * 16}a8 7 0 0 1 12 0`} fill="none" stroke="#fb923c" strokeWidth="3" /><path d={`M${cx + 40} ${p.y + 62 + i * 16}a8 7 0 0 1 12 0`} fill="none" stroke="#fb923c" strokeWidth="3" /></g>)}
      <text x={p.x + 8} y={p.y + p.h - 8} fill="#94a3b8" fontSize="9">{p.terms.some(t => t.side === 'l' && t.label === 'A') ? 'HV' : 'LV'}</text><text x={p.x + p.w - 8} y={p.y + p.h - 8} textAnchor="end" fill="#94a3b8" fontSize="9">{p.terms.some(t => t.side === 'r' && t.label === 'a') ? 'LV' : 'HV'}</text></g>
  )
  return ( // load bank
    <g>{head('#3f3f46')}{Array.from({ length: 6 }, (_, i) => <circle key={i} cx={p.x + 34 + (i % 3) * 36} cy={p.y + 62 + Math.floor(i / 3) * 34} r="11" fill="#fde047" opacity=".75" stroke="#a16207" />)}</g>
  )
}

const ctrl = (t: Term, d = 70): [number, number] => [t.x + (t.side === 'l' ? -d : t.side === 'r' ? d : 0), t.y + (t.side === 't' ? -d : t.side === 'b' ? d : 0)]

interface Props { board: Board; wires: [string, string][]; onWires: (w: [string, string][]) => void; verified: 'self' | 'auto' | null; onVerified: (v: 'self' | 'auto' | null) => void; title: string }
export default function WiringBoard({ board, wires, onWires, verified, onVerified, title }: Props) {
  const [sel, setSel] = useState<string | null>(null)
  const [color, setColor] = useState(0)
  const [result, setResult] = useState<WireCheck | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const terms = useMemo(() => new Map(board.parts.flatMap(p => p.terms.map(t => [t.id, { t, p }] as const))), [board])
  const wireColor = useMemo(() => new Map<string, string>(), [])
  const nameOf = (id: string) => { const e = terms.get(id); return e ? `${e.p.label} ${e.t.label}` : id }
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(null) }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])

  const change = (w: [string, string][]) => { onWires(w); setResult(null); setHint(null); if (verified) onVerified(null) }
  const clickTerm = (id: string) => {
    if (!sel) { setSel(id); return }
    if (sel === id) { setSel(null); return }
    const exists = wires.some(([a, b]) => (a === sel && b === id) || (a === id && b === sel))
    if (!exists) { wireColor.set(`${sel}|${id}`, COLORS[color]); change([...wires, [sel, id]]) }
    setSel(null)
  }
  const check = () => {
    const r = checkWires(board, wires); setResult(r); setHint(null)
    if (r.ok) onVerified(verified === 'auto' ? 'auto' : 'self')
  }
  const auto = () => {
    const w: [string, string][] = board.nets.flatMap(n => n.slice(1).map((t, i) => [n[i], t] as [string, string]))
    onWires(w); setResult(checkWires(board, w)); setHint(null); onVerified('auto')
  }
  const showHint = () => {
    const r = checkWires(board, wires)
    if (r.wrong.length) { setHint(`Remove the wire from ${nameOf(r.wrong[0][0])} to ${nameOf(r.wrong[0][1])} — it joins two points that must stay separate.`); return }
    const net = board.nets.find(n => !r.complete.includes(n))
    if (!net) { setHint('All connections are made — press Check connections.'); return }
    setHint(`These terminals must all be joined together: ${net.map(nameOf).join(' · ')}.`)
  }
  const wrongSet = new Set((result?.wrong || []).map(([a, b]) => `${a}|${b}`))
  const colorOf = (a: string, b: string, i: number) => wireColor.get(`${a}|${b}`) || COLORS[i % COLORS.length]

  return (
    <div className="em-board-wrap">
      <div className="em-panel" style={{ padding: 10 }}>
        <div className="em-ph" style={{ padding: '0 4px 4px' }}>{title}<small>{wires.length} wire{wires.length === 1 ? '' : 's'} · {sel ? `from ${nameOf(sel)} → pick the other end` : 'click two terminals to connect them'}</small></div>
        <svg viewBox="0 0 1000 560" className="em-board">
          <defs><pattern id="emGrid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(148,163,184,.13)" /></pattern></defs>
          <rect width="1000" height="560" fill="url(#emGrid)" />
          {board.parts.map(p => <PartArt key={p.id} p={p} />)}
          {wires.map(([a, b], i) => {
            const A = terms.get(a)?.t, B = terms.get(b)?.t; if (!A || !B) return null
            const c1 = ctrl(A), c2 = ctrl(B), bad = wrongSet.has(`${a}|${b}`)
            return (
              <g key={`${a}|${b}`} className="wire" onClick={() => change(wires.filter((_, j) => j !== i))}>
                <path d={`M${A.x} ${A.y}C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${B.x} ${B.y}`} fill="none" stroke="transparent" strokeWidth="12" />
                <path d={`M${A.x} ${A.y}C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${B.x} ${B.y}`} fill="none" stroke={bad ? '#f87171' : colorOf(a, b, i)} strokeWidth="3.4" strokeDasharray={bad ? '7 5' : undefined} strokeLinecap="round" opacity=".95" style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.5))' }} />
                <title>Click to remove this wire</title>
              </g>
            )
          })}
          {board.parts.flatMap(p => p.terms).map(t => {
            const used = wires.some(w => w.includes(t.id)), on = sel === t.id
            const lx = t.x + (t.side === 'l' ? -13 : t.side === 'r' ? 13 : 0), ly = t.y + (t.side === 't' ? -12 : t.side === 'b' ? 20 : 4)
            return (
              <g key={t.id} className="term" onClick={() => clickTerm(t.id)}>
                <circle cx={t.x} cy={t.y} r="13" fill="transparent" />
                <circle className="ring" cx={t.x} cy={t.y} r={on ? 10 : 8} fill={on ? '#ff7a1a' : '#0f172a'} stroke={on ? '#fff' : termColor(t) === '#0f172a' ? '#cbd5e1' : termColor(t)} strokeWidth="2.6" />
                <circle cx={t.x} cy={t.y} r="3" fill={used ? '#e2e8f0' : '#475569'} />
                <text x={lx} y={ly} textAnchor={t.side === 'l' ? 'end' : t.side === 'r' ? 'start' : 'middle'} fill="#e2e8f0" fontSize="11" fontWeight="800">{t.label}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="em-panel">
        <div className="em-ph">Wiring</div>
        {verified === 'self' && <div className="em-msg info" style={{ borderColor: 'rgba(74,222,128,.5)', color: '#bbf7d0', background: 'rgba(20,83,45,.45)' }}><ShieldCheck size={15} /> Connections verified — you wired this circuit yourself. You can switch on the supply.</div>}
        {verified === 'auto' && <div className="em-msg warn"><Wand2 size={15} /> Auto-wired. The bench works, but the checklist item for wiring it yourself stays open. Clear and wire it yourself to complete it.</div>}
        {result && !result.ok && <div className="em-msg err"><XCircle size={15} /><span>{result.wrong.length ? `${result.wrong.length} wrong wire${result.wrong.length > 1 ? 's' : ''} (shown dashed red) — ` : ''}{result.missing ? `${result.total - result.missing} of ${result.total} connection groups complete.` : 'All groups are joined, but a wrong wire shorts two of them.'}</span></div>}
        {hint && <div className="em-msg info"><Lightbulb size={15} /> {hint}</div>}
        <div className="em-ph" style={{ fontSize: 12 }}>Wire colour</div>
        <div className="em-swatch">{COLORS.map((c, i) => <button key={c} className={color === i ? 'on' : ''} style={{ background: c }} onClick={() => setColor(i)} aria-label={`Wire colour ${i + 1}`} />)}</div>
        <button className="em-btn-run" style={{ padding: 10, fontSize: 13 }} onClick={check} disabled={!wires.length}><CheckCircle2 size={15} /> Check connections</button>
        <div className="em-row2">
          <button className="em-btn2" onClick={showHint}><Lightbulb size={14} /> Hint</button>
          <button className="em-btn2" onClick={() => { change([]); setSel(null) }} disabled={!wires.length}><Eraser size={14} /> Clear</button>
        </div>
        <button className="em-btn2" onClick={auto}><Wand2 size={14} /> Auto-wire (see the answer)</button>
        <ul className="em-side-list" style={{ paddingLeft: 0, marginTop: 6 }}>
          <li>Ammeters go <b>in series</b> with the line; voltmeters go <b>across</b> two points.</li>
          <li>Wattmeter: the current coil (M → L) is in series; the pressure coil (C, V) is across the supply. Join C to M.</li>
          <li>Terminals that are already joined count as one point, so any tidy wiring of the same circuit is accepted.</li>
          <li>Click a wire to remove it. Press Esc to cancel a half-made wire.</li>
        </ul>
      </div>
    </div>
  )
}
