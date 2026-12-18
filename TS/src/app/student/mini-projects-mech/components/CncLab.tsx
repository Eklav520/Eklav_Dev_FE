/* Manufacturing / CNC Lab — CNC turning centre. The process set-up generates an ISO G-code program
   (cnc/engine.ts); the program is simulated on a 2-axis lathe with live material removal. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Clock, Copy, Download, Box, Pause, Play, Printer, RotateCcw, Square, Waves, Wrench, Check } from 'lucide-react'
import type { MechExperiment } from './experiments'
import {
  type CncCfg, type CncDoc, type CncProgram, type CncRun, type OpKey, CNC_MATERIALS, MACHINE, OP_LABEL, TOOLS, SAMPLE,
  buildProgram, cncChecks, cncStarter, profileAt, toCncRun, toolAt,
} from './cnc/engine'
import { mxConfirm } from './MxDialog'

export interface CncHandle { snapshot(): { data: string; results: string; done: number; total: number } }
interface Props { exp: MechExperiment; initial?: CncDoc | null; studentName?: string; onDirty?: () => void; onGuide?: () => void }
type Tab = 'sim' | 'theory' | 'report'
type View = 'machine' | 'path' | 'process' | 'removal'

const f = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '—')
const mmss = (s: number) => { const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` }
const NumIn = ({ value, onChange, min, max, step = 1, unit, w }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string; w?: number }) => {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const commit = () => { const v = parseFloat(t); if (Number.isFinite(v)) { const c = Math.min(max, Math.max(min, Math.round(v / step) * step)); onChange(+c.toFixed(4)); setT(String(+c.toFixed(4))) } else setT(String(value)) }
  return <span className="mx-num" style={w ? { width: w } : undefined}><input value={t} onChange={e => setT(e.target.value)} onBlur={commit} onKeyDown={e => e.key === 'Enter' && commit()} inputMode="decimal" />{unit && <em>{unit}</em>}</span>
}
const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="cn-row"><span>{label}</span>{children}</div>

/* ═════════════ lathe view (side elevation, live material removal) ═════════════ */
function LatheView({ cfg, prog, t, spin }: { cfg: CncCfg; prog: CncProgram; t: number; spin: number }) {
  const D0 = cfg.stockD, R0 = D0 / 2
  const mat = CNC_MATERIALS[cfg.material]
  const prof = useMemo(() => profileAt(cfg, prog, t), [cfg, prog, t])
  const tool = toolAt(prog, t)
  const zMin = -cfg.stockL - 46, zMax = 58, rTop = R0 + 58, rBot = -(R0 + 40)
  const Y = (r: number) => -r
  const zOf = (i: number) => -cfg.stockL + (i + 0.5) * SAMPLE
  const zp = prog.zFace - cfg.partL
  // contiguous solid segments
  const segs: { a: number; b: number }[] = []
  let a = -1
  prof.r.forEach((r, i) => { if (r > 0.01 && a < 0) a = i; if ((r <= 0.01 || i === prof.r.length - 1) && a >= 0) { segs.push({ a, b: r > 0.01 ? i : i - 1 }); a = -1 } })
  const segPath = (s: { a: number; b: number }) => {
    const top: string[] = [], bot: string[] = []
    for (let i = s.a; i <= s.b; i++) { const z0 = zOf(i) - SAMPLE / 2, z1 = zOf(i) + SAMPLE / 2, r = prof.r[i]; top.push(`${z0.toFixed(2)},${Y(r).toFixed(2)} ${z1.toFixed(2)},${Y(r).toFixed(2)}`); bot.unshift(`${z1.toFixed(2)},${Y(-r).toFixed(2)} ${z0.toFixed(2)},${Y(-r).toFixed(2)}`) }
    return `M${top.join(' L')} L${bot.join(' L')} Z`
  }
  const dropped = (s: { a: number; b: number }) => prof.parted && zOf(s.a) > zp - 0.5
  const running = t > 0 && t < prog.total
  const mv = tool.mv
  const cutting = !!mv && (mv.kind === 'cut' || mv.kind === 'thread') && t > mv.t0 && t < mv.t1
  const tz = tool.z, tr = tool.x / 2
  const tl = TOOLS[(mv?.tool || 1) - 1]
  // chips / sparks
  const steel = cfg.material === 'ms' || cfg.material === 'ss304'
  const sparks = cutting && running ? Array.from({ length: steel ? 14 : 9 }, (_, i) => {
    const ang = (-0.2 + Math.random() * 1.5) * (i % 2 ? 1 : 0.8), len = 3 + Math.random() * (steel ? 11 : 6)
    return { x2: tz + Math.cos(ang) * len + 1, y2: Y(tr + Math.sin(ang) * len + 1), c: steel ? (i % 3 ? '#fbbf24' : '#fb923c') : (i % 2 ? '#e2e8f0' : '#cbd5e1') }
  }) : []
  // thread teeth
  const teeth: string[] = []
  if (prof.thread && prof.thread.depth > 0.01) {
    const th = prof.thread, p = cfg.pitch, rMaj = prog.dEnd / 2
    for (let z = th.z1; z > th.z0 + 1e-6; z -= p) {
      const zm = Math.max(th.z0, z - p / 2), ze = Math.max(th.z0, z - p)
      teeth.push(`M${z},${Y(rMaj)} L${zm},${Y(rMaj - th.depth)} L${ze},${Y(rMaj)}`, `M${z},${Y(-rMaj)} L${zm},${Y(-rMaj + th.depth)} L${ze},${Y(-rMaj)}`)
    }
  }
  const toolShape = () => {
    if (tl.kind === 'od') return (
      <g>
        <rect x={tz + 3} y={Y(tr + 46)} width={13} height={40} rx={1.5} fill="url(#cnHolder)" stroke="#0f172a" strokeWidth=".4" />
        <polygon points={`${tz},${Y(tr)} ${tz + 7},${Y(tr + 2.6)} ${tz + 9.5},${Y(tr + 10)} ${tz + 2.4},${Y(tr + 7.4)}`} fill="#facc15" stroke="#854d0e" strokeWidth=".4" />
        <circle cx={tz + 4.8} cy={Y(tr + 5)} r={1} fill="#713f12" />
      </g>
    )
    if (tl.kind === 'thread') return (
      <g>
        <rect x={tz - 5} y={Y(tr + 46)} width={11} height={38} rx={1.5} fill="url(#cnHolder)" stroke="#0f172a" strokeWidth=".4" />
        <polygon points={`${tz},${Y(tr)} ${tz + 2.3},${Y(tr + 4)} ${tz + 4},${Y(tr + 9)} ${tz - 4},${Y(tr + 9)} ${tz - 2.3},${Y(tr + 4)}`} fill="#a78bfa" stroke="#4c1d95" strokeWidth=".4" />
      </g>
    )
    return (
      <g>
        <rect x={tz - 7} y={Y(tr + 46)} width={14} height={26} rx={1.5} fill="url(#cnHolder)" stroke="#0f172a" strokeWidth=".4" />
        <rect x={tz - 3} y={Y(tr + 22)} width={3} height={22} fill={tl.kind === 'part' ? '#38bdf8' : '#22d3ee'} stroke="#0c4a6e" strokeWidth=".4" />
      </g>
    )
  }
  return (
    <svg className="cn-lathe" viewBox={`${zMin} ${Y(rTop)} ${zMax - zMin} ${rTop - rBot}`} preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="cnBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mat.color[2]} /><stop offset=".3" stopColor={mat.color[0]} /><stop offset=".55" stopColor={mat.color[1]} /><stop offset="1" stopColor={mat.color[2]} /></linearGradient>
        <linearGradient id="cnChuck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#475569" /><stop offset=".35" stopColor="#cbd5e1" /><stop offset=".6" stopColor="#64748b" /><stop offset="1" stopColor="#1e293b" /></linearGradient>
        <linearGradient id="cnHolder" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#334155" /><stop offset=".5" stopColor="#64748b" /><stop offset="1" stopColor="#1e293b" /></linearGradient>
        <pattern id="cnSpin" width="40" height="3.2" patternUnits="userSpaceOnUse" patternTransform={`translate(0 ${spin % 3.2})`}><rect width="40" height="1" fill="rgba(255,255,255,.22)" /></pattern>
      </defs>
      {/* bed and back wall */}
      <rect x={zMin} y={Y(rBot + 12)} width={zMax - zMin} height={12} fill="#1f2937" />
      <rect x={zMin} y={Y(rBot + 14)} width={zMax - zMin} height={2.2} fill="#475569" />
      {/* centre line */}
      <line x1={zMin + 8} x2={zMax - 4} y1={0} y2={0} stroke="#f59e0b" strokeWidth=".35" strokeDasharray="5 2 1 2" opacity=".7" />
      {/* spindle housing + chuck */}
      <rect x={zMin} y={Y(R0 + 30)} width={14} height={2 * R0 + 60} fill="#1e293b" stroke="#0f172a" />
      <rect x={zMin + 14} y={Y(R0 + 22)} width={26} height={2 * R0 + 44} rx={3} fill="url(#cnChuck)" stroke="#0f172a" strokeWidth=".5" />
      {[R0 + 4, -R0 - 4].map((r, i) => <rect key={i} x={zMin + 34} y={Y(r + (i ? 0 : 8)) } width={12} height={8} fill="#94a3b8" stroke="#0f172a" strokeWidth=".4" />)}
      {running && <rect x={zMin + 14} y={Y(R0 + 22)} width={26} height={2 * R0 + 44} fill="url(#cnSpin)" opacity=".5" />}
      {/* workpiece */}
      {segs.map((s, i) => {
        const d = segPath(s), drop = dropped(s)
        return (
          <g key={i} transform={drop ? `translate(8 22) rotate(2 ${zOf(s.a)} 0)` : undefined}>
            <path d={d} fill="url(#cnBar)" stroke={mat.color[2]} strokeWidth=".35" />
            {running && !drop && <path d={d} fill="url(#cnSpin)" />}
          </g>
        )
      })}
      {teeth.length > 0 && <path d={teeth.join(' ')} fill="none" stroke="#334155" strokeWidth=".45" />}
      {/* coolant */}
      {cfg.coolant && running && (
        <g>
          <path d={`M${tz + 20},${Y(tr + 36)} q -4 -2 -6 4`} stroke="#475569" strokeWidth="2.4" fill="none" />
          <line x1={tz + 14} y1={Y(tr + 32)} x2={tz + 1.5} y2={Y(tr + 1.5)} className="cn-coolant" />
        </g>
      )}
      {/* tool */}
      {mv && toolShape()}
      {sparks.map((s, i) => <line key={i} x1={tz} y1={Y(tr)} x2={s.x2} y2={s.y2} stroke={s.c} strokeWidth={steel ? 0.45 : 0.7} strokeLinecap="round" />)}
      {prof.parted && <text x={zp + 4} y={Y(R0 + 6)} className="cn-lbl">Part off ✓</text>}
    </svg>
  )
}

/* ═════════════ tool-path plot (upper half section) ═════════════ */
function PathView({ cfg, prog, t, small }: { cfg: CncCfg; prog: CncProgram; t: number; small?: boolean }) {
  const R0 = cfg.stockD / 2
  const zMin = -cfg.stockL - 4, zMax = 8, rMax = R0 + 8
  const fin = useMemo(() => profileAt(cfg, prog, prog.total + 1), [cfg, prog])
  const tool = toolAt(prog, t)
  const pts = fin.r.map((r, i) => `${(-cfg.stockL + (i + 0.5) * SAMPLE).toFixed(2)},${(-r).toFixed(2)}`)
  const done = prog.moves.filter(m => m.t1 <= t)
  const clamp = (x: number) => Math.min(rMax, Math.max(-0.5, x / 2))
  const seg = (m: CncProgram['moves'][number], k: string, cls: string) => <line key={k} x1={Math.max(zMin, Math.min(zMax, m.z0))} y1={-clamp(m.x0)} x2={Math.max(zMin, Math.min(zMax, m.z1))} y2={-clamp(m.x1)} className={cls} />
  return (
    <svg className={`cn-path${small ? ' sm' : ''}`} viewBox={`${zMin} ${-rMax - 2} ${zMax - zMin} ${rMax + 6}`} preserveAspectRatio="xMidYMid meet">
      <rect x={-cfg.stockL} y={-R0} width={cfg.stockL} height={R0} className="stock" />
      <polyline points={`${-cfg.stockL},0 ${pts.join(' ')} 0,0`} className="part" />
      <line x1={zMin} x2={zMax} y1={0} y2={0} className="axis" />
      {prog.moves.filter(m => m.kind === 'rapid' || m.kind === 'cut' || m.kind === 'thread').map((m, i) => seg(m, 'a' + i, `${m.kind} ghost`))}
      {done.filter(m => m.kind === 'rapid' || m.kind === 'cut' || m.kind === 'thread').map((m, i) => seg(m, 'd' + i, m.kind))}
      {t > 0 && <circle cx={Math.max(zMin, Math.min(zMax, tool.z))} cy={-clamp(tool.x)} r={small ? 1.4 : 1} className="tip" />}
      {!small && <text x={zMin + 1} y={-rMax + 1} className="lbl">X (radius) ↑ · Z →</text>}
    </svg>
  )
}

/* ═════════════ G-code listing ═════════════ */
function GLine({ s }: { s: string }) {
  const [codeAll, ...cm] = s.split(';')
  const pi = codeAll.indexOf('(')
  const code = pi >= 0 ? codeAll.slice(0, pi) : codeAll, paren = pi >= 0 ? codeAll.slice(pi) : ''
  const parts = code.split(/(\s+)/).map((w, i) => {
    const c = /^N\d+/.test(w) ? 'n' : /^G\d/.test(w) ? 'g' : /^M\d/.test(w) ? 'm' : /^T\d/.test(w) ? 't' : /^[XZUW]-?[\d.]/.test(w) ? 'xz' : /^[FSP]-?[\d.]/.test(w) ? 'fs' : ''
    return <span key={i} className={c}>{w}</span>
  })
  return <>{parts}{paren && <span className="cm">{paren}</span>}{cm.length > 0 && <span className="cm">;{cm.join(';')}</span>}</>
}
function GCodeList({ lines, cur, tall }: { lines: string[]; cur: number; tall?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('.on'); const b = box.current
    if (el && b) { const top = el.offsetTop - b.clientHeight / 2; b.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }) }
  }, [cur])
  return (
    <div ref={box} className={`cn-gcode${tall ? ' tall' : ''}`}>
      {lines.map((l, i) => <div key={i} className={i === cur ? 'on' : i < cur ? 'past' : ''}><em>{i + 1}</em><code><GLine s={l} /></code></div>)}
    </div>
  )
}

/* ═════════════ component ═════════════ */
const CncLab = forwardRef<CncHandle, Props>(({ exp, initial, studentName, onDirty, onGuide }, ref) => {
  const [cfg, setCfgRaw] = useState<CncCfg>(() => initial?.cfg ? { ...cncStarter(exp.id), ...initial.cfg, ops: { ...cncStarter(exp.id).ops, ...initial.cfg.ops } } : cncStarter(exp.id))
  const [runs, setRuns] = useState<CncRun[]>(() => initial?.runs || [])
  const [tab, setTab] = useState<Tab>('sim')
  const [side, setSide] = useState<'setup' | 'gcode'>('setup')
  const [view, setView] = useState<View>('machine')
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [spin, setSpin] = useState(0)
  const [copied, setCopied] = useState(false)
  const [completedKey, setCompletedKey] = useState<string | null>(null)
  const prog = useMemo(() => buildProgram(cfg, exp.title), [cfg, exp.title])
  const key = JSON.stringify(cfg)
  const done = completedKey === key
  const checks = useMemo(() => cncChecks(exp.id, cfg, prog, done, runs), [exp.id, cfg, prog, done, runs])
  const nDone = checks.filter(c => c.ok).length
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } onDirty?.() }, [cfg, runs]) // eslint-disable-line react-hooks/exhaustive-deps
  const setCfg = (fn: (c: CncCfg) => CncCfg) => { setCfgRaw(fn); setPlaying(false); setT(0) }
  const set = <K extends keyof CncCfg>(k: K, v: CncCfg[K]) => setCfg(c => ({ ...c, [k]: v }))
  const setOp = (k: OpKey, v: boolean) => setCfg(c => ({ ...c, ops: { ...c.ops, [k]: v, ...(k === 'turning' && !v ? { step: false } : {}) } }))

  // playback: the whole program plays in ~30 s at 1×
  const tRef = useRef(t); tRef.current = t
  useEffect(() => {
    if (!playing) return
    let raf = 0, last = performance.now()
    const scale = Math.max(1, prog.total / 30)
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const nt = Math.min(prog.total, tRef.current + dt * speed * scale)
      setT(nt); setSpin(s => s + dt * 9)
      if (nt >= prog.total) {
        setPlaying(false)
        if (completedKey !== key) { setCompletedKey(key); setRuns(rs => [...rs, toCncRun((rs[rs.length - 1]?.n || 0) + 1, cfg, prog)].slice(-30)) }
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, prog]) // eslint-disable-line react-hooks/exhaustive-deps

  const play = () => { if (prog.errors.length) return; if (t >= prog.total) setT(0); setPlaying(p => !p) }
  const stop = () => { setPlaying(false); setT(0) }
  const reset = async () => {
    if (!(await mxConfirm({ title: 'Reset this experiment?', message: 'The process set-up goes back to the starting values and all recorded runs are cleared.', confirmText: 'Reset', tone: 'warn' }))) return
    setCfgRaw(cncStarter(exp.id)); setRuns([]); setT(0); setPlaying(false); setCompletedKey(null)
  }
  const copy = () => { navigator.clipboard?.writeText(prog.lines.join('\n')).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }) }
  const download = () => {
    const blob = new Blob(['%\nO1001\n' + prog.lines.join('\n') + '\n%\n'], { type: 'text/plain' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${exp.id}.nc`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const ops = (Object.keys(cfg.ops) as OpKey[]).filter(k => cfg.ops[k]).map(k => OP_LABEL[k]).join(', ')
      const lines = [
        `${exp.title}: ${nDone}/${checks.length} checks passed, ${runs.length} completed run(s).`,
        `${CNC_MATERIALS[cfg.material].label} Ø${cfg.stockD} bar; ${ops || 'no operations'}; ${cfg.rpm} rpm, f ${cfg.feed} mm/rev, ap ${cfg.doc} mm${cfg.finish ? `, finish f ${cfg.finishFeed}` : ''}.`,
        prog.errors.length ? `Set-up errors: ${prog.errors.join(' ')}` : `Time ${mmss(prog.total)}, Vc ${f(prog.vc, 0)} m/min, removed ${f(prog.volume, 1)} cm³, Ra ${f(prog.ra)} µm, tool wear ${f(prog.wear, 1)} %, power ${f(prog.power)} kW.`,
      ]
      return { data: JSON.stringify({ cfg, runs } satisfies CncDoc), results: lines.join('\n'), done: nDone, total: checks.length }
    },
  }), [cfg, runs, prog, checks, nDone, exp.title])

  const cur = toolAt(prog, t)
  const curLine = t > 0 ? (cur.mv?.line ?? -1) : -1
  const m = CNC_MATERIALS[cfg.material]
  const vcOk = prog.vc >= m.vc[0] && prog.vc <= m.vc[1]
  const status = prog.errors.length ? { k: 'err', t: 'Fix the set-up' } : playing ? { k: 'run', t: cur.mv?.op != null && cur.mv.op >= 0 ? prog.ops[cur.mv.op]?.label || 'Running' : 'Running' } : t >= prog.total && t > 0 ? { k: 'ok', t: 'Program complete' } : t > 0 ? { k: 'pause', t: 'Paused' } : { k: 'idle', t: 'Ready' }
  const VIEWS: [View, string][] = [['machine', 'Machine Simulation'], ['path', 'Tool Path'], ['process', 'Process Sheet'], ['removal', 'Material Removal']]
  const TABS: [Tab, string][] = [['sim', 'Workspace'], ['theory', 'Theory'], ['report', 'Report']]
  const OPS: OpKey[] = ['facing', 'turning', 'step', 'chamfer', 'grooving', 'threading', 'parting']

  return (
    <div className="mx-ws">
      <div className="mx-ws-top">
        <div className="mx-tabs">{TABS.map(([k, l]) => <button key={k} className={`mx-tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{l}</button>)}</div>
        <div className="mx-acts">
          <button className="mx-btn ghost" onClick={reset}><RotateCcw size={14} /> Reset</button>
          <button className="mx-btn" onClick={play} disabled={!!prog.errors.length}>{playing ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Run Simulation</>}</button>
          {onGuide && <button className="mx-btn guide" onClick={onGuide}><BookOpen size={14} /> Guide</button>}
        </div>
      </div>

      {tab === 'sim' && (
        <div className="cn-body">
          {/* ── left: process set-up / G-code editor ── */}
          <aside className="tl-side">
            <div className="tl-seg">
              <button className={side === 'setup' ? 'on' : ''} onClick={() => setSide('setup')}>Process Setup</button>
              <button className={side === 'gcode' ? 'on' : ''} onClick={() => setSide('gcode')}>G-Code Editor</button>
            </div>
            {side === 'setup' ? (
              <div className="tl-form">
                <label className="tl-f"><span>Machine</span><select className="mx-in" value="lathe" onChange={() => undefined}><option value="lathe">CNC Turning (Lathe)</option><option value="mill" disabled>CNC Milling (coming soon)</option></select></label>
                <label className="tl-f"><span>Material</span><select className="mx-in" value={cfg.material} onChange={e => set('material', e.target.value as CncCfg['material'])}>{Object.entries(CNC_MATERIALS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
                <Row label="Bar Ø × overhang"><span className="cn-pair"><NumIn value={cfg.stockD} min={10} max={80} unit="Ø" w={70} onChange={v => set('stockD', v)} /><NumIn value={cfg.stockL} min={30} max={200} unit="mm" w={78} onChange={v => set('stockL', v)} /></span></Row>

                <div className="cn-h">Operation</div>
                <div className="cn-ops">{OPS.map(k => <label key={k} className={cfg.ops[k] ? 'on' : ''}><input type="checkbox" checked={cfg.ops[k]} disabled={k === 'step' && !cfg.ops.turning} onChange={e => setOp(k, e.target.checked)} />{OP_LABEL[k]}</label>)}</div>
                <div className="cn-dims">
                  {cfg.ops.facing && <Row label="Facing depth"><NumIn value={cfg.faceDepth} min={0.2} max={5} step={0.1} unit="mm" onChange={v => set('faceDepth', v)} /></Row>}
                  {cfg.ops.turning && <Row label="Turn Ø × length"><span className="cn-pair"><NumIn value={cfg.turnD} min={4} max={80} step={0.5} unit="Ø" w={70} onChange={v => set('turnD', v)} /><NumIn value={cfg.turnL} min={2} max={190} unit="mm" w={78} onChange={v => set('turnL', v)} /></span></Row>}
                  {cfg.ops.step && <Row label="Step Ø × length"><span className="cn-pair"><NumIn value={cfg.stepD} min={4} max={80} step={0.5} unit="Ø" w={70} onChange={v => set('stepD', v)} /><NumIn value={cfg.stepL} min={2} max={190} unit="mm" w={78} onChange={v => set('stepL', v)} /></span></Row>}
                  {cfg.ops.chamfer && <Row label="Chamfer (45°)"><NumIn value={cfg.chamfer} min={0.2} max={5} step={0.1} unit="mm" onChange={v => set('chamfer', v)} /></Row>}
                  {cfg.ops.grooving && <>
                    <Row label="Groove at (from face)"><NumIn value={cfg.grooveZ} min={2} max={190} step={0.5} unit="mm" onChange={v => set('grooveZ', v)} /></Row>
                    <Row label="Groove width × bottom Ø"><span className="cn-pair"><NumIn value={cfg.grooveW} min={3} max={20} step={0.5} unit="w" w={70} onChange={v => set('grooveW', v)} /><NumIn value={cfg.grooveD} min={2} max={80} step={0.5} unit="Ø" w={78} onChange={v => set('grooveD', v)} /></span></Row>
                  </>}
                  {cfg.ops.threading && <Row label="Thread length × pitch"><span className="cn-pair"><NumIn value={cfg.threadL} min={3} max={100} unit="mm" w={74} onChange={v => set('threadL', v)} /><NumIn value={cfg.pitch} min={0.5} max={4} step={0.25} unit="P" w={74} onChange={v => set('pitch', v)} /></span></Row>}
                  {cfg.ops.parting && <Row label="Part length"><NumIn value={cfg.partL} min={5} max={190} unit="mm" onChange={v => set('partL', v)} /></Row>}
                </div>

                <div className="cn-h">Cutting Parameters</div>
                <Row label="Spindle Speed"><NumIn value={cfg.rpm} min={50} max={6000} step={10} unit="rpm" onChange={v => set('rpm', v)} /></Row>
                <Row label="Feed Rate"><NumIn value={cfg.feed} min={0.02} max={0.8} step={0.01} unit="mm/rev" onChange={v => set('feed', v)} /></Row>
                <Row label="Depth of Cut"><NumIn value={cfg.doc} min={0.1} max={6} step={0.1} unit="mm" onChange={v => set('doc', v)} /></Row>
                <label className="cn-chk"><input type="checkbox" checked={cfg.finish} onChange={e => set('finish', e.target.checked)} /> Finishing pass (0.3 mm)</label>
                {cfg.finish && <Row label="Finishing feed"><NumIn value={cfg.finishFeed} min={0.02} max={0.4} step={0.01} unit="mm/rev" onChange={v => set('finishFeed', v)} /></Row>}
                <label className="cn-chk"><input type="checkbox" checked={cfg.coolant} onChange={e => set('coolant', e.target.checked)} /> Coolant (M08)</label>
                <div className={`cn-vc${vcOk ? ' ok' : ''}`}>Cutting speed <b>{f(prog.vc, 0)} m/min</b><small>recommended {m.vc[0]}–{m.vc[1]}</small></div>
              </div>
            ) : (
              <div className="cn-editor">
                <div className="cn-editor-acts">
                  <span>{prog.lines.length} blocks · ISO / Fanuc</span>
                  <button onClick={copy} title="Copy program">{copied ? <Check size={13} /> : <Copy size={13} />}</button>
                  <button onClick={download} title="Download .nc file"><Download size={13} /></button>
                </div>
                <GCodeList lines={prog.lines} cur={curLine} tall />
                <p className="mx-muted">The program is generated from the Process Setup — change the set-up to change the code.</p>
              </div>
            )}
            {!!prog.errors.length && <div className="tl-err">{prog.errors.map(e => <div key={e}>⚠ {e}</div>)}</div>}
            <button className="tl-run" onClick={play} disabled={!!prog.errors.length}>{playing ? <><Pause size={15} /> Pause</> : <><Play size={15} /> {t > 0 && t < prog.total ? 'Resume' : 'Run Simulation'}</>}</button>
          </aside>

          {/* ── centre ── */}
          <section className="tl-main">
            <div className="tl-vtabs">{VIEWS.map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}</div>
            <div className="tl-view cn-view">
              {prog.errors.length ? <div className="tl-hint bad">⚠ {prog.errors[0]}</div> : <>
                {view === 'machine' && <>
                  <LatheView cfg={cfg} prog={prog} t={t} spin={spin} />
                  <div className="cn-dro">
                    <span><em>X</em>{f(cur.x, 3)}</span><span><em>Z</em>{f(cur.z, 3)}</span>
                    <span><em>T</em>0{cur.mv?.tool || 1}</span><span><em>S</em>{t > 0 && t < prog.total ? cfg.rpm : 0}</span><span><em>F</em>{cur.mv?.feed ?? '—'}</span>
                  </div>
                </>}
                {view === 'path' && <div className="cn-pathbox"><PathView cfg={cfg} prog={prog} t={t} /><div className="cn-path-lg"><span className="r" /> Rapid (G00) <span className="c" /> Feed (G01) <span className="th" /> Thread (G92) <span className="p" /> Finished profile</div></div>}
                {view === 'process' && <ProcessSheet prog={prog} cfg={cfg} />}
                {view === 'removal' && <RemovalView cfg={cfg} prog={prog} t={t} />}
              </>}
            </div>
            <div className="cn-deck">
              <button className="go" onClick={play} disabled={!!prog.errors.length}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>
              <button className="sq" onClick={() => setPlaying(false)} title="Pause" disabled={!playing}><Pause size={12} /></button>
              <button className="sq" onClick={stop} title="Stop and rewind"><Square size={11} /></button>
              <input type="range" className="cn-scrub" min={0} max={Math.max(0.01, prog.total)} step={0.01} value={Math.min(t, prog.total)} onChange={e => { setPlaying(false); setT(+e.target.value) }} style={{ ['--p' as string]: `${prog.total ? (t / prog.total) * 100 : 0}%` }} disabled={!!prog.errors.length} />
              <span className="mx-clock"><b>{mmss(t)}</b> / {mmss(prog.total)}</span>
              <div className="mx-seg">{[0.5, 1, 2, 4, 8].map(v => <button key={v} className={speed === v ? 'on' : ''} onClick={() => setSpeed(v)}>{v}×</button>)}</div>
              <span className={`mx-status ${status.k}`}><i />{status.t}</span>
            </div>
            {!!prog.warnings.length && <div className="tl-warn">{prog.warnings.map(w => <div key={w}>⚠ {w}</div>)}</div>}
          </section>

          {/* ── right: tool path + results ── */}
          <aside className="tl-side right">
            <div className="tl-card">
              <div className="tl-card-h">Tool Path (Top View)</div>
              {prog.errors.length ? <div className="tl-empty">—</div> : <PathView cfg={cfg} prog={prog} t={t} small />}
            </div>
            <div className="tl-ph">Machining Results</div>
            <div className="tl-kpis">
              <div className="tl-kpi" style={{ ['--c' as string]: '#f97316' }}><Clock size={18} /><div><small>Machining Time</small><b>{prog.errors.length ? '—' : `${Math.floor(prog.total / 60)} min ${Math.round(prog.total % 60)} s`}</b></div></div>
              <div className="tl-kpi" style={{ ['--c' as string]: '#facc15' }}><Box size={18} /><div><small>Material Removal</small><b>{prog.errors.length ? '—' : <>{f(prog.volume, 1)} <em>cm³</em></>}</b></div></div>
              <div className="tl-kpi" style={{ ['--c' as string]: '#38bdf8' }}><Waves size={18} /><div><small>Surface Finish (Ra)</small><b>{prog.errors.length ? '—' : <>{f(prog.ra)} <em>µm</em></>}</b></div></div>
              <div className="tl-kpi" style={{ ['--c' as string]: prog.wear > 25 ? '#ef4444' : '#22c55e' }}><Wrench size={18} /><div><small>Tool Wear</small><b>{prog.errors.length ? '—' : <>{f(prog.wear, 1)} <em>%</em></>}</b></div></div>
            </div>
            <div className="mx-res">
              <div><span>Cutting speed V<sub>c</sub></span><b className={vcOk ? '' : 'bad'}>{f(prog.vc, 0)} m/min</b></div>
              <div><span>Spindle power (max)</span><b className={prog.power > MACHINE.kW ? 'bad' : ''}>{f(prog.power)} / {MACHINE.kW} kW</b></div>
              <div><span>Cutting force (max)</span><b>{f(prog.force, 0)} N</b></div>
              <div><span>Tool life at V<sub>c</sub> (Taylor)</span><b>{prog.toolLife > 999 ? '> 999' : f(prog.toolLife, 1)} min</b></div>
              <div><span>Chip mass removed</span><b>{f(prog.mass, 0)} g</b></div>
            </div>
            <div className="mx-chk">
              <div className="mx-sub">Experiment checklist <em>{nDone}/{checks.length}</em></div>
              {checks.map(c => <div key={c.label} className={c.ok ? 'ok' : ''}><i>{c.ok ? '✓' : ''}</i>{c.label}</div>)}
            </div>
          </aside>

          {/* ── G-code preview ── */}
          <aside className="cn-gside">
            <div className="tl-card-h">G-Code (Preview) <button onClick={copy} title="Copy program">{copied ? <Check size={12} /> : <Copy size={12} />}</button></div>
            <GCodeList lines={prog.lines} cur={curLine} />
          </aside>
        </div>
      )}

      {tab === 'theory' && (
        <div className="mx-rep">
          <h1>{exp.title}</h1>
          <h2>Aim</h2><p>{exp.aim}</p>
          <h2>Theory</h2><ul>{exp.theory.map(x => <li key={x}>{x}</li>)}</ul>
          <h2>Key formulas</h2>
          <ul>
            <li>Cutting speed V<sub>c</sub> = π D N / 1000 (m/min); spindle speed N = 1000 V<sub>c</sub> / (π D).</li>
            <li>Machining time per pass t = L / (f N) min; number of passes = ⌈radial stock / a<sub>p</sub>⌉.</li>
            <li>Material removal rate MRR = V<sub>c</sub> · a<sub>p</sub> · f (cm³/min).</li>
            <li>Cutting force F<sub>c</sub> = k<sub>c</sub> · a<sub>p</sub> · f, with k<sub>c</sub> = k<sub>c1</sub> · h<sup>−m<sub>c</sub></sup>; power P = F<sub>c</sub> V<sub>c</sub> / 60 000 kW.</li>
            <li>Surface finish R<sub>a</sub> ≈ f² / (32 r<sub>ε</sub>) (r<sub>ε</sub> = 0.8 mm nose radius).</li>
            <li>Taylor tool life V T<sup>n</sup> = C; wear for a part = Σ t<sub>cut</sub> / T.</li>
          </ul>
          <h2>G-codes used</h2>
          <table><tbody>
            <tr><td>G00 / G01</td><td>Rapid move / linear feed move</td><td>G04</td><td>Dwell</td></tr>
            <tr><td>G21 / G90</td><td>Millimetres / absolute coordinates</td><td>G92</td><td>Threading cycle</td></tr>
            <tr><td>G97 / G99</td><td>Constant rpm / feed per revolution</td><td>M03 / M05</td><td>Spindle on (CW) / off</td></tr>
            <tr><td>M08 / M09</td><td>Coolant on / off</td><td>T0101</td><td>Tool 1 with offset 1</td></tr>
          </tbody></table>
          <h2>Machine</h2>
          <p>2-axis CNC lathe, {MACHINE.kW} kW spindle, maximum {MACHINE.maxRpm} rpm, rapid traverse {MACHINE.rapid / 1000} m/min, tool change {MACHINE.toolChange} s. X values in the program are diameters.</p>
          <h2>Procedure</h2><ol>{exp.procedure.map(x => <li key={x}>{x}</li>)}</ol>
        </div>
      )}

      {tab === 'report' && <CncReport exp={exp} cfg={cfg} prog={prog} runs={runs} checks={checks} studentName={studentName} />}
    </div>
  )
})
CncLab.displayName = 'CncLab'
export default CncLab

/* ═════════════ process sheet & material removal ═════════════ */
function ProcessSheet({ prog, cfg }: { prog: CncProgram; cfg: CncCfg }) {
  const max = Math.max(1, ...prog.ops.map(o => o.time))
  return (
    <div className="cn-sheet">
      <table>
        <thead><tr><th>#</th><th>Operation</th><th>Tool</th><th>N (rpm)</th><th>V<sub>c</sub> (m/min)</th><th>f (mm/rev)</th><th>a<sub>p</sub> (mm)</th><th>Passes</th><th>MRR (cm³/min)</th><th>Power (kW)</th><th>Time</th></tr></thead>
        <tbody>{prog.ops.map((o, i) => (
          <tr key={i}><td>{i + 1}</td><td><b>{o.label}</b></td><td>T0{o.tool}</td><td>{cfg.rpm}</td><td>{f(o.vc, 0)}</td><td>{o.f}</td><td>{f(o.ap)}</td><td>{o.passes}</td><td>{f(o.mrr, 1)}</td><td className={o.power > MACHINE.kW ? 'bad' : ''}>{f(o.power)}</td>
            <td><span className="cn-tbar"><i style={{ width: `${(o.time / max) * 100}%` }} /></span>{mmss(o.time)}</td></tr>
        ))}</tbody>
        <tfoot><tr><td colSpan={10}>Total incl. rapids &amp; tool changes</td><td><b>{mmss(prog.total)}</b></td></tr></tfoot>
      </table>
    </div>
  )
}
function RemovalView({ cfg, prog, t }: { cfg: CncCfg; prog: CncProgram; t: number }) {
  const curve = useMemo(() => {
    const out: [number, number][] = []
    const R2 = (cfg.stockD / 2) ** 2
    for (let i = 0; i <= 48; i++) {
      const tt = (i / 48) * prog.total, p = profileAt(cfg, prog, tt)
      let v = 0; for (const r of p.r) v += Math.PI * (R2 - r * r) * SAMPLE
      out.push([tt, v / 1000])
    }
    return out
  }, [cfg, prog])
  const Wd = 520, Ht = 210, pad = { l: 44, r: 12, t: 14, b: 30 }
  const vMax = Math.max(1e-6, ...curve.map(c => c[1])) * 1.1, T = Math.max(1, prog.total)
  const X = (x: number) => pad.l + (x / T) * (Wd - pad.l - pad.r), Y = (v: number) => Ht - pad.b - (v / vMax) * (Ht - pad.t - pad.b)
  const bMax = Math.max(1e-6, ...prog.ops.map(o => o.vol))
  return (
    <div className="cn-removal">
      <div className="mx-card">
        <div className="mx-sub">Cumulative material removed</div>
        <svg className="tl-chart wide" viewBox={`0 0 ${Wd} ${Ht}`}>
          {[0, 0.5, 1].map(k => <g key={k}><line x1={pad.l} x2={Wd - pad.r} y1={Y(vMax * k / 1.1)} y2={Y(vMax * k / 1.1)} className="gl" /><text x={pad.l - 5} y={Y(vMax * k / 1.1) + 3} textAnchor="end" className="tk">{(vMax * k / 1.1).toFixed(1)}</text></g>)}
          {[0, 0.5, 1].map(k => <text key={k} x={X(T * k)} y={Ht - pad.b + 13} textAnchor="middle" className="tk">{mmss(T * k)}</text>)}
          <text x={Wd / 2} y={Ht - 3} textAnchor="middle" className="ax">Program time</text>
          <text x={10} y={(Ht - pad.b) / 2} textAnchor="middle" className="ax" transform={`rotate(-90 10 ${(Ht - pad.b) / 2})`}>cm³</text>
          <polygon points={`${X(0)},${Y(0)} ${curve.map(c => `${X(c[0])},${Y(c[1])}`).join(' ')} ${X(T)},${Y(0)}`} fill="rgba(255,122,26,.15)" />
          <polyline points={curve.map(c => `${X(c[0])},${Y(c[1])}`).join(' ')} fill="none" stroke="#ff7a1a" strokeWidth="2" />
          <line x1={X(Math.min(t, T))} x2={X(Math.min(t, T))} y1={pad.t} y2={Ht - pad.b} stroke="#38bdf8" strokeDasharray="3 3" />
        </svg>
      </div>
      <div className="mx-card">
        <div className="mx-sub">Removed per operation (cm³)</div>
        <div className="cn-bars">{prog.ops.map((o, i) => <div key={i}><span>{o.label}</span><i style={{ width: `${(o.vol / bMax) * 100}%` }} /><b>{f(o.vol, 1)}</b></div>)}</div>
        <p className="mx-muted">Total {f(prog.volume, 1)} cm³ ≈ {f(prog.mass, 0)} g of {CNC_MATERIALS[cfg.material].label.split(' (')[0].toLowerCase()} chips.</p>
      </div>
    </div>
  )
}

function CncReport({ exp, cfg, prog, runs, checks, studentName }: { exp: MechExperiment; cfg: CncCfg; prog: CncProgram; runs: CncRun[]; checks: { label: string; ok: boolean }[]; studentName?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const print = () => {
    const w = window.open('', '_blank', 'width=900,height=1000'); if (!w || !ref.current) return
    w.document.write(`<html><head><title>${exp.title}</title><style>body{font-family:Segoe UI,system-ui,sans-serif;color:#0f172a;padding:28px;line-height:1.5}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:20px 0 6px;color:#c2410c}table{border-collapse:collapse;width:100%;font-size:12.5px}td,th{border:1px solid #cbd5e1;padding:5px 8px;text-align:left}th{background:#f1f5f9}pre{font-size:11px;background:#f8fafc;border:1px solid #e2e8f0;padding:8px;white-space:pre-wrap}</style></head><body>${ref.current.innerHTML}</body></html>`)
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300)
  }
  const m = CNC_MATERIALS[cfg.material]
  return (
    <div className="mx-rep-wrap">
      <div className="mx-rep-acts"><button className="mx-btn" onClick={print}><Printer size={14} /> Print / save as PDF</button></div>
      <div className="mx-rep" ref={ref}>
        <h1>{exp.title}</h1>
        <p className="meta">Manufacturing / CNC Lab · {studentName || 'Student'} · {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
        <h2>Aim</h2><p>{exp.aim}</p>
        <h2>Set-up</h2>
        <p>CNC lathe ({MACHINE.kW} kW). Work material {m.label}, bar Ø{cfg.stockD} with {cfg.stockL} mm overhang. Spindle {cfg.rpm} rpm, feed {cfg.feed} mm/rev, depth of cut {cfg.doc} mm{cfg.finish ? `, finishing pass at ${cfg.finishFeed} mm/rev` : ''}{cfg.coolant ? ', flood coolant' : ', dry'}.</p>
        {prog.errors.length ? <p>⚠ {prog.errors.join(' ')}</p> : <>
          <h2>Process sheet</h2>
          <table><thead><tr><th>#</th><th>Operation</th><th>Tool</th><th>Vc (m/min)</th><th>f (mm/rev)</th><th>ap (mm)</th><th>Passes</th><th>Power (kW)</th><th>Time (s)</th><th>Removed (cm³)</th></tr></thead>
            <tbody>{prog.ops.map((o, i) => <tr key={i}><td>{i + 1}</td><td>{o.label}</td><td>T0{o.tool}</td><td>{f(o.vc, 0)}</td><td>{o.f}</td><td>{f(o.ap)}</td><td>{o.passes}</td><td>{f(o.power)}</td><td>{f(o.time, 1)}</td><td>{f(o.vol, 2)}</td></tr>)}</tbody></table>
          <h2>Calculations</h2>
          <p>V<sub>c</sub> = π × {cfg.stockD} × {cfg.rpm} / 1000 = {f(prog.vc, 1)} m/min (recommended {m.vc[0]}–{m.vc[1]}).</p>
          <p>R<sub>a</sub> = f² / (32 r) = {cfg.finish && cfg.ops.turning ? cfg.finishFeed : cfg.feed}² / (32 × {MACHINE.nose}) × 1000 = {f(prog.ra)} µm.</p>
          <p>Tool life T = (C / V<sub>c</sub>)<sup>1/n</sup> = ({m.C} / {f(prog.vc, 0)})<sup>1/{m.n}</sup> = {prog.toolLife > 999 ? '> 999' : f(prog.toolLife, 1)} min; wear for this part {f(prog.wear, 1)} %.</p>
          <p>Total machining time {mmss(prog.total)}; material removed {f(prog.volume, 2)} cm³ ({f(prog.mass, 0)} g).</p>
        </>}
        {runs.length > 0 && <>
          <h2>Completed runs</h2>
          <table><thead><tr><th>Run</th><th>Material</th><th>N (rpm)</th><th>f / finish f</th><th>ap</th><th>Vc</th><th>Time</th><th>Ra (µm)</th><th>Wear (%)</th><th>Power (kW)</th></tr></thead>
            <tbody>{runs.map(r => <tr key={r.n}><td>{r.n}</td><td>{CNC_MATERIALS[r.material].label.split(' (')[0]}</td><td>{r.rpm}</td><td>{r.feed}{r.finish ? ` / ${r.finishFeed}` : ''}</td><td>{r.doc}</td><td>{f(r.vc, 0)}</td><td>{mmss(r.time)}</td><td>{f(r.ra)}</td><td>{f(r.wear, 1)}</td><td>{f(r.power)}</td></tr>)}</tbody></table>
        </>}
        <h2>Part program</h2>
        <pre>{prog.lines.join('\n')}</pre>
        <h2>Result</h2>
        <div>{checks.map(c => <div key={c.label}>{c.ok ? '☑' : '☐'} {c.label}</div>)}</div>
        <p>{checks.every(c => c.ok) ? 'All the objectives of the experiment were met.' : `${checks.filter(c => c.ok).length} of ${checks.length} objectives are complete.`}</p>
      </div>
    </div>
  )
}
