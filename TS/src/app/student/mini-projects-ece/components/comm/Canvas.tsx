/* Communication Lab workbench: the block-diagram canvas. Blocks are dragged in from the Components Library, moved,
   selected (click, Shift+click, marquee) and wired from an output port to an input port (drag, or click then
   click). The view pans and zooms (Ctrl + wheel). Pure SVG in world coordinates. */
import { useEffect, useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react'
import { MousePointer2, Hand, Spline, Trash2, Undo2, Redo2, ZoomIn, ZoomOut, Scan } from 'lucide-react'
import { Glyph } from '../LabKit'
import { BW, BH, defOf, catColor, portPos, newBlock, nextId, type Graph, type Block, type Side } from './engine'

export type Sel = { blocks: string[]; wire: string | null }
type Tool = 'select' | 'pan' | 'wire'
type Drag =
  | { t: 'move'; x0: number; y0: number; orig: Record<string, [number, number]>; moved: boolean }
  | { t: 'pan'; cx: number; cy: number; vx: number; vy: number }
  | { t: 'marquee'; add: boolean }
  | { t: 'wire'; cx: number; cy: number }

export const DND_TYPE = 'application/x-comm-block'
const snap = (v: number) => Math.round(v / 10) * 10

const wirePath = (x1: number, y1: number, x2: number, y2: number, side: Side) => {
  const dx = Math.max(36, Math.abs(x2 - x1) / 2)
  if (side === 't') { const dy = Math.max(30, Math.abs(y2 - y1) / 2); return `M${x1} ${y1} C${x1 + dx} ${y1} ${x2} ${y2 - dy} ${x2} ${y2}` }
  return `M${x1} ${y1} C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`
}

type Props = {
  g: Graph; onChange: (g: Graph) => void; checkpoint: () => void; sig: Record<string, { v: number[] }>; errBlocks: Record<string, string>
  /** callouts drawn above blocks (e.g. filter coefficients): title and one line of text */
  notes?: Record<string, [string, string]>
  sel: Sel; setSel: (s: Sel) => void; readOnly?: boolean; title: string; right?: ReactNode; fitKey: number
  onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean
}

const Canvas = ({ g, onChange, checkpoint, sig, notes, errBlocks, sel, setSel, readOnly, title, right, fitKey, onUndo, onRedo, canUndo, canRedo }: Props) => {
  // the stage fills the canvas panel: measure both width and height
  const wrapRef = useRef<HTMLDivElement>(null)
  const [[W, H], setSize] = useState<[number, number]>([800, 400])
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize([Math.max(200, Math.floor(el.clientWidth)), Math.max(260, Math.floor(el.clientHeight))]))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const userView = useRef(false) // stop auto-fitting once the student pans or zooms
  const svgRef = useRef<SVGSVGElement>(null)
  const [view, setView] = useState({ x: 0, y: 0, k: 1 })
  const [tool, setTool] = useState<Tool>('select')
  const drag = useRef<Drag | null>(null)
  const [draft, setDraft] = useState<{ from: string; x: number; y: number } | null>(null)
  const [box, setBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [hoverPort, setHoverPort] = useState<string | null>(null)

  const fit = () => {
    if (!g.blocks.length || W < 50) { setView({ x: -20, y: -20, k: 1 }); return }
    const xs = g.blocks.map(b => b.x), ys = g.blocks.map(b => (notes?.[b.id] ? b.y - 76 : b.y))
    const x0 = Math.min(...xs) - 30, y0 = Math.min(...ys) - 30, x1 = Math.max(...xs) + BW + 40, y1 = Math.max(...ys) + BH + 40
    const k = Math.min(1.25, W / (x1 - x0), H / (y1 - y0))
    setView({ k, x: x0 - (W / k - (x1 - x0)) / 2, y: y0 - (H / k - (y1 - y0)) / 2 })
  }
  useEffect(() => { userView.current = false; fit() }, [fitKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const noteKey = Object.keys(notes || {}).join()
  useEffect(() => { if (!userView.current) fit() }, [W, H, noteKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Ctrl + wheel zooms around the pointer (native listener: React's wheel handler is passive)
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      userView.current = true
      const r = el.getBoundingClientRect()
      setView(v => {
        const k = Math.min(2.5, Math.max(0.3, v.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)))
        const wx = (e.clientX - r.left) / v.k + v.x, wy = (e.clientY - r.top) / v.k + v.y
        return { k, x: wx - (e.clientX - r.left) / k, y: wy - (e.clientY - r.top) / k }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const world = (cx: number, cy: number): [number, number] => {
    const r = svgRef.current!.getBoundingClientRect()
    return [(cx - r.left) / view.k + view.x, (cy - r.top) / view.k + view.y]
  }
  const zoom = (f: number) => { userView.current = true; setView(v => { const k = Math.min(2.5, Math.max(0.3, v.k * f)); const cx = v.x + W / v.k / 2, cy = v.y + H / v.k / 2; return { k, x: cx - W / k / 2, y: cy - H / k / 2 } }) }

  const deleteSel = () => {
    if (readOnly) return
    if (sel.wire) { checkpoint(); onChange({ ...g, wires: g.wires.filter(w => w.id !== sel.wire) }); setSel({ blocks: [], wire: null }); return }
    if (!sel.blocks.length) return
    checkpoint()
    onChange({ blocks: g.blocks.filter(b => !sel.blocks.includes(b.id)), wires: g.wires.filter(w => !sel.blocks.includes(w.from) && !sel.blocks.includes(w.to)) })
    setSel({ blocks: [], wire: null })
  }
  const connect = (from: string, to: string, port: string) => {
    if (from === to) return
    checkpoint()
    let i = 1
    while (g.wires.some(w => w.id === `w${i}`)) i++
    onChange({ ...g, wires: [...g.wires.filter(w => !(w.to === to && w.port === port)), { id: `w${i}`, from, to, port }] })
  }

  /* ── pointer handling ── */
  const onBgDown = (e: RPE<SVGSVGElement>) => {
    svgRef.current?.parentElement?.focus()
    if (draft) { setDraft(null); drag.current = null; return }
    if (tool === 'pan' || e.button === 1) { userView.current = true; drag.current = { t: 'pan', cx: e.clientX, cy: e.clientY, vx: view.x, vy: view.y }; svgRef.current?.setPointerCapture(e.pointerId); return }
    const [x, y] = world(e.clientX, e.clientY)
    drag.current = { t: 'marquee', add: e.shiftKey }
    setBox({ x0: x, y0: y, x1: x, y1: y })
    if (!e.shiftKey) setSel({ blocks: [], wire: null })
    svgRef.current?.setPointerCapture(e.pointerId)
  }
  const onBlockDown = (e: RPE, b: Block) => {
    e.stopPropagation()
    svgRef.current?.parentElement?.focus()
    if (draft) { setDraft(null); return }
    if (tool === 'pan') { drag.current = { t: 'pan', cx: e.clientX, cy: e.clientY, vx: view.x, vy: view.y }; svgRef.current?.setPointerCapture(e.pointerId); return }
    let ids = sel.blocks
    if (e.shiftKey) ids = ids.includes(b.id) ? ids.filter(i => i !== b.id) : [...ids, b.id]
    else if (!ids.includes(b.id)) ids = [b.id]
    setSel({ blocks: ids, wire: null })
    if (readOnly) return
    const [x, y] = world(e.clientX, e.clientY)
    const orig: Record<string, [number, number]> = {}
    g.blocks.filter(q => ids.includes(q.id)).forEach(q => { orig[q.id] = [q.x, q.y] })
    drag.current = { t: 'move', x0: x, y0: y, orig, moved: false }
    svgRef.current?.setPointerCapture(e.pointerId)
  }
  const onOutDown = (e: RPE, b: Block) => {
    e.stopPropagation()
    if (readOnly) return
    const [x, y] = world(e.clientX, e.clientY)
    setDraft({ from: b.id, x, y })
    drag.current = { t: 'wire', cx: e.clientX, cy: e.clientY }
  }
  const onInDown = (e: RPE, b: Block, port: string) => {
    e.stopPropagation()
    if (readOnly) return
    if (draft) { connect(draft.from, b.id, port); setDraft(null); drag.current = null; return }
    // pick up an existing wire from this input to re-route it
    const w = g.wires.find(q => q.to === b.id && q.port === port)
    if (!w) return
    checkpoint()
    onChange({ ...g, wires: g.wires.filter(q => q.id !== w.id) })
    const [x, y] = world(e.clientX, e.clientY)
    setDraft({ from: w.from, x, y })
    drag.current = { t: 'wire', cx: e.clientX, cy: e.clientY }
  }
  const onInUp = (e: RPE, b: Block, port: string) => {
    if (!draft) return
    e.stopPropagation()
    connect(draft.from, b.id, port)
    setDraft(null); drag.current = null
  }
  const onMove = (e: RPE<SVGSVGElement>) => {
    const d = drag.current
    if (draft) { const [x, y] = world(e.clientX, e.clientY); setDraft({ ...draft, x, y }) }
    if (!d) return
    if (d.t === 'pan') setView(v => ({ ...v, x: d.vx - (e.clientX - d.cx) / v.k, y: d.vy - (e.clientY - d.cy) / v.k }))
    else if (d.t === 'marquee') { const [x, y] = world(e.clientX, e.clientY); setBox(bx => (bx ? { ...bx, x1: x, y1: y } : bx)) }
    else if (d.t === 'move') {
      const [x, y] = world(e.clientX, e.clientY)
      const dx = snap(x - d.x0), dy = snap(y - d.y0)
      if (!d.moved && (dx || dy)) { checkpoint(); d.moved = true }
      if (d.moved) onChange({ ...g, blocks: g.blocks.map(b => (d.orig[b.id] ? { ...b, x: d.orig[b.id][0] + dx, y: d.orig[b.id][1] + dy } : b)) })
    }
  }
  const onUp = (e: RPE<SVGSVGElement>) => {
    const d = drag.current
    drag.current = null
    if (d?.t === 'wire' && draft && Math.hypot(e.clientX - d.cx, e.clientY - d.cy) > 6) setDraft(null) // released on nothing (a click keeps the wire for click-click)
    if (d?.t === 'marquee' && box) {
      const x0 = Math.min(box.x0, box.x1), x1 = Math.max(box.x0, box.x1), y0 = Math.min(box.y0, box.y1), y1 = Math.max(box.y0, box.y1)
      if (x1 - x0 > 4 || y1 - y0 > 4) {
        const hit = g.blocks.filter(b => b.x < x1 && b.x + BW > x0 && b.y < y1 && b.y + BH > y0).map(b => b.id)
        setSel({ blocks: d.add ? [...new Set([...sel.blocks, ...hit])] : hit, wire: null })
      }
      setBox(null)
    }
  }
  const onKey = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel() }
    else if (e.key === 'Escape') { setDraft(null); setSel({ blocks: [], wire: null }) }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) onRedo(); else onUndo() }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); onRedo() }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); setSel({ blocks: g.blocks.map(b => b.id), wire: null }) }
    else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'v') setTool('select')
    else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'h') setTool('pan')
    else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'w') setTool('wire')
  }
  const onDrop = (e: React.DragEvent) => {
    const kind = e.dataTransfer.getData(DND_TYPE)
    if (!kind || readOnly) return
    e.preventDefault()
    const [x, y] = world(e.clientX, e.clientY)
    checkpoint()
    const b = newBlock(kind, snap(x - BW / 2), snap(y - BH / 2), nextId(g, kind))
    onChange({ ...g, blocks: [...g.blocks, b] })
    setSel({ blocks: [b.id], wire: null })
  }

  const byId = new Map(g.blocks.map(b => [b.id, b]))
  const vb = `${view.x} ${view.y} ${W / view.k} ${H / view.k}`
  const T = (Ic: typeof Hand, t: Tool, label: string) => <button className={`cw-tool ${tool === t ? 'is-on' : ''}`} onClick={() => setTool(t)} title={label} aria-pressed={tool === t}><Ic size={15} /></button>

  return (
    <div className="cw-canvas">
      <div className="cw-canvas-h">
        <b>{title}</b>
        <div className="cw-toolbar" role="toolbar" aria-label="Canvas tools">
          {T(MousePointer2, 'select', 'Select and move (V) · drag on empty space to box-select')}
          {T(Spline, 'wire', 'Wire (W): drag from an output port (right) to an input port')}
          {T(Hand, 'pan', 'Pan (H) · or drag with the middle mouse button')}
          <i />
          <button className="cw-tool" onClick={deleteSel} disabled={readOnly || (!sel.blocks.length && !sel.wire)} title="Delete selection (Del)"><Trash2 size={15} /></button>
          <button className="cw-tool" onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)"><Undo2 size={15} /></button>
          <button className="cw-tool" onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Y)"><Redo2 size={15} /></button>
          <i />
          <button className="cw-tool" onClick={() => zoom(1 / 1.2)} title="Zoom out"><ZoomOut size={15} /></button>
          <span className="cw-zoom">{Math.round(view.k * 100)}%</span>
          <button className="cw-tool" onClick={() => zoom(1.2)} title="Zoom in (Ctrl + wheel)"><ZoomIn size={15} /></button>
          <button className="cw-tool" onClick={() => { userView.current = false; fit() }} title="Fit to view"><Scan size={15} /></button>
        </div>
        {right}
      </div>
      <div ref={wrapRef} className={`cw-stage tool-${tool} ${draft ? 'is-wiring' : ''}`} tabIndex={0} onKeyDown={onKey}
        onDragOver={e => { if (e.dataTransfer.types.includes(DND_TYPE)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } }} onDrop={onDrop}>
        <svg ref={svgRef} width={W} height={H} viewBox={vb} onPointerDown={onBgDown} onPointerMove={onMove} onPointerUp={onUp} role="application" aria-label="Block diagram canvas">
          <defs>
            <pattern id="cw-dots" width={20} height={20} patternUnits="userSpaceOnUse"><circle cx={1} cy={1} r={1} fill="#1e2b47" /></pattern>
            <marker id="cw-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="context-stroke" /></marker>
          </defs>
          <rect x={view.x - 4000} y={view.y - 4000} width={8000 + W / view.k} height={8000 + H / view.k} fill="url(#cw-dots)" />
          {g.wires.map(w => {
            const a = byId.get(w.from), b = byId.get(w.to)
            if (!a || !b) return null
            const [x1, y1] = portPos(a, null), [x2, y2] = portPos(b, w.port)
            const side = defOf(b.kind).ins.find(p => p.id === w.port)?.side || 'l'
            const d = wirePath(x1, y1, x2, y2, side), on = sel.wire === w.id
            return (
              <g key={w.id} className={`cw-wire ${on ? 'is-sel' : ''}`} onPointerDown={e => { e.stopPropagation(); if (draft) { setDraft(null); return } setSel({ blocks: [], wire: w.id }); svgRef.current?.parentElement?.focus() }}>
                <path d={d} className="cw-wire-hit" />
                <path d={d} className="cw-wire-line" style={{ stroke: on ? '#fb923c' : catColor(defOf(a.kind).cat) }} markerEnd="url(#cw-arr)" />
              </g>
            )
          })}
          {g.blocks.map(b => {
            const d = defOf(b.kind), color = catColor(d.cat), isSel = sel.blocks.includes(b.id), err = errBlocks[b.id]
            const lines = d.short.split('\n'), s = sig[b.id]
            const src = d.cat === 'src'
            return (
              <g key={b.id} transform={`translate(${b.x},${b.y})`} className={`cw-b cat-${d.cat} ${isSel ? 'is-sel' : ''} ${err ? 'is-err' : ''}`} style={{ ['--c' as string]: color }} onPointerDown={e => onBlockDown(e, b)}>
                <title>{err || `${d.name}: ${d.desc}`}</title>
                <rect width={BW} height={BH} rx={10} className="cw-b-bg" />
                <rect width={BW - 20} height={3} rx={1.5} x={10} className="cw-b-bar" />
                {src ? (
                  <>
                    <text x={BW / 2} y={18} textAnchor="middle" className="cw-b-t">{lines.join(' ')}</text>
                    <rect x={10} y={25} width={BW - 20} height={34} rx={5} className="cw-b-glyph" />
                    {s ? <Glyph v={s.v.slice(0, Math.max(2, Math.floor(s.v.length * (b.kind === 'carrier' ? 0.12 : 1))))} x={14} y={29} w={BW - 28} h={26} color={color} /> : <path d={`M14 42 ${Array.from({ length: 25 }, (_, i) => `L${14 + i * 4} ${42 - 10 * Math.sin(i / 2)}`).join(' ')}`} className="cw-b-idle" />}
                  </>
                ) : (
                  <text x={BW / 2} y={BH / 2 - (lines.length - 1) * 8 + 5} textAnchor="middle" className="cw-b-t">{lines.map((l, i) => <tspan key={i} x={BW / 2} dy={i ? 16 : 0}>{l}</tspan>)}</text>
                )}
                {d.out && <text x={BW / 2} y={BH + 15} textAnchor="middle" className="cw-b-sym">{d.sym}</text>}
                {err && <g transform={`translate(${BW - 4},4)`}><circle r={8} className="cw-b-errdot" /><text y={4} textAnchor="middle" className="cw-b-errt">!</text></g>}
                {d.ins.map(p => {
                  const [px, py] = portPos({ ...b, x: 0, y: 0 }, p.id), key = `${b.id}:${p.id}`, used = g.wires.some(w => w.to === b.id && w.port === p.id)
                  return (
                    <g key={p.id} className={`cw-port is-in ${used ? 'is-used' : ''} ${hoverPort === key && draft ? 'is-hot' : ''}`} onPointerDown={e => onInDown(e, b, p.id)} onPointerUp={e => onInUp(e, b, p.id)} onPointerEnter={() => setHoverPort(key)} onPointerLeave={() => setHoverPort(null)}>
                      <circle cx={px} cy={py} r={11} className="cw-port-hit" />
                      <circle cx={px} cy={py} r={5} className="cw-port-dot" />
                      {d.ins.length > 1 && <text x={p.side === 't' ? px + 9 : px - 7} y={p.side === 't' ? py - 7 : py - 7} textAnchor={p.side === 't' ? 'start' : 'end'} className="cw-port-l">{p.label}</text>}
                      <title>{p.label}{p.optional ? ' (optional)' : ''}</title>
                    </g>
                  )
                })}
                {d.out && (
                  <g className="cw-port is-out" onPointerDown={e => onOutDown(e, b)}>
                    <circle cx={BW} cy={BH / 2} r={11} className="cw-port-hit" />
                    <circle cx={BW} cy={BH / 2} r={5} className="cw-port-dot" />
                    <title>Output {d.sym}: drag to an input</title>
                  </g>
                )}
              </g>
            )
          })}
          {notes && Object.entries(notes).map(([id, [t1, t2]]) => {
            const b = byId.get(id)
            if (!b) return null
            const w = Math.max(170, Math.min(300, t2.length * 6.4 + 20)), x = b.x + BW / 2 - w / 2, y = b.y - 70
            return (
              <g key={`n-${id}`} className="cw-note">
                <line x1={b.x + BW / 2} x2={b.x + BW / 2} y1={y + 44} y2={b.y - 2} className="cw-note-l" />
                <rect x={x} y={y} width={w} height={44} rx={8} className="cw-note-bg" />
                <text x={x + w / 2} y={y + 18} textAnchor="middle" className="cw-note-t">{t1}</text>
                <text x={x + w / 2} y={y + 34} textAnchor="middle" className="cw-note-s">{t2}</text>
              </g>
            )
          })}
          {draft && byId.get(draft.from) && (() => { const [x1, y1] = portPos(byId.get(draft.from)!, null); return <path d={wirePath(x1, y1, draft.x, draft.y, 'l')} className="cw-wire-draft" /> })()}
          {box && <rect x={Math.min(box.x0, box.x1)} y={Math.min(box.y0, box.y1)} width={Math.abs(box.x1 - box.x0)} height={Math.abs(box.y1 - box.y0)} className="cw-marquee" />}
        </svg>
        {!g.blocks.length && <div className="cw-empty"><b>Build your setup</b><span>Drag blocks from the Components Library onto this canvas (or click one to add it), then drag from an output port ● to an input port to wire them.</span></div>}
        {draft && <div className="cw-hint">Click an input port to connect · Esc to cancel</div>}
      </div>
    </div>
  )
}
export default Canvas
