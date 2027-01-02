/* Drawing parts for the bench diagrams (720 × 290). Colours are inline so the report prints correctly. */
import type { ReactNode } from 'react'
import { sub } from '../pe/Charts'
import { CapBody, Case, CoilBody, DialMeter, Flow, RealDefs, ResBody, Scope, Supply } from './real'
import { MotorFace, type MotorKind } from './motor'

const WIRE = '#cbd5e1', TXT = '#e2e8f0', DIM = '#94a3b8'
export const Board = ({ label, children }: { label: string; children: ReactNode }) => <svg viewBox="0 0 720 290" className="ec-sch" role="img" aria-label={label}><RealDefs />{children}</svg>
export const Wire = ({ d, on, c = WIRE, dash }: { d: string; on?: boolean; c?: string; dash?: boolean }) => <g fill="none" strokeLinejoin="round"><path d={d} stroke="#020617" strokeWidth="4.6" opacity=".55" /><path d={d} stroke={c} strokeWidth="2.8" strokeDasharray={dash ? '5 4' : undefined} />{on && <Flow d={d} />}</g>
export const T = ({ x, y, children, c = TXT, s = 13, a = 'middle', b = true }: { x: number; y: number; children: string; c?: string; s?: number; a?: 'start' | 'middle' | 'end'; b?: boolean }) => <text x={x} y={y} stroke="#0c1830" strokeWidth="3.5" paintOrder="stroke" strokeLinejoin="round" fill={c} fontSize={s} fontWeight={b ? 700 : 500} textAnchor={a}>{sub(children)}</text>
export const Dot = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="4.2" fill="url(#rlSilver)" stroke="#0b1220" strokeWidth=".8" />
/** arrow head pointing right (or rotated by deg) with its tip at x, y */
export const Tip = ({ x, y, deg = 0, c = WIRE }: { x: number; y: number; deg?: number; c?: string }) => <path d="M0 0L-10 -5V5Z" transform={`translate(${x} ${y}) rotate(${deg})`} fill={c} />
/** block with up to three lines of text, centred on x, y */
export function Blk({ x, y, w, h = 56, lines, c = '#38bdf8', fill }: { x: number; y: number; w: number; h?: number; lines: string[]; c?: string; fill?: string }) {
  return <g><g transform={`translate(${x} ${y})`}><Case w={w} h={h} c={c} fill={fill} /></g>{lines.map((l, i) => <T key={l + i} x={x} y={y + 5.5 + (i - (lines.length - 1) / 2) * 17} s={i ? 12 : 13.5} c={i ? '#b6c3d9' : '#fff'}>{l}</T>)}</g>
}
export const Sum = ({ x, y }: { x: number; y: number }) => <g><circle cx={x} cy={y} r="14" fill="#0f2440" stroke={WIRE} strokeWidth="1.8" /><path d={`M${x - 9} ${y - 9}L${x + 9} ${y + 9}M${x + 9} ${y - 9}L${x - 9} ${y + 9}`} stroke={WIRE} strokeWidth="1.3" /><T x={x - 22} y={y - 8} s={14}>+</T><T x={x - 10} y={y + 29} s={16}>−</T></g>
const at = (x: number, y: number, v?: boolean) => `translate(${x} ${y})${v ? ' rotate(90)' : ''}`
/* two-terminal parts, 60 long, centred on x, y; v = vertical. Each masks the wire behind it. */
const Part = ({ x, y, v, label, val, children }: { x: number; y: number; v?: boolean; label?: string; val?: string; children: ReactNode }) => (
  <g><g transform={at(x, y, v)}><rect x="-30" y="-9" width="60" height="18" fill="#0d1a33" />{children}</g>
    {label && <T x={v ? x + 18 : x} y={v ? y - 2 : y - 17} a={v ? 'start' : 'middle'} c="#fdba74">{label}</T>}
    {val && <T x={v ? x + 18 : x} y={v ? y + 14 : y + 27} a={v ? 'start' : 'middle'} s={12} c={DIM}>{val}</T>}</g>
)
type P = { x: number; y: number; v?: boolean; label?: string; val?: string }
export const Res = (p: P) => <Part {...p}><ResBody text={p.val} /></Part>
export const Var = (p: P) => <><Res {...p} /><g transform={at(p.x, p.y)}><path d="M-16 15L15 -14" stroke="#fde047" strokeWidth="1.8" /><path d="M18 -17l-9 2 6 6z" fill="#fde047" /></g></>
export const Ind = (p: P) => <Part {...p}><CoilBody /></Part>
export const Cap = (p: P) => <Part {...p}><CapBody /></Part>
/** panel meter (or oscilloscope); zero = needle rests in the middle, as in a galvanometer */
export const Meter = ({ x, y, t, val, below = true, zero, read }: { x: number; y: number; t: string; val?: string; c?: string; below?: boolean; zero?: boolean; read?: string }) => <g><g transform={`translate(${x} ${y})`}>{t === 'CRO' ? <Scope on /> : <DialMeter t={t} val={read ?? val} centre={zero} />}</g>{val && <T x={x} y={below ? y + 35 : y - 25} s={12.5} c="#fde68a">{val}</T>}</g>
export const Src = ({ x, y, ac, label, val }: { x: number; y: number; ac?: boolean; label?: string; val?: string }) => <g><g transform={`translate(${x} ${y})`}><Supply kind={ac ? 'ac' : 'dc'} /></g>{label && <T x={x} y={y - 30} c="#fdba74">{label}</T>}{val && <T x={x} y={y + 38} s={12} c={DIM}>{val}</T>}</g>
export const Ground = ({ x, y }: { x: number; y: number }) => <path d={`M${x} ${y}V${y + 8}M${x - 12} ${y + 8}H${x + 12}M${x - 7} ${y + 13}H${x + 7}M${x - 3} ${y + 18}H${x + 3}`} stroke={WIRE} strokeWidth="2" fill="none" />
/** machine seen from the shaft end; the rotor turns while the bench is on */
export const Motor = ({ x, y, r = 40, label, spin, period = 1.2, kind = 'im' }: { x: number; y: number; r?: number; label: string; spin: boolean; period?: number; kind?: MotorKind }) => (
  <g><path d={`M${x - r * 0.8} ${y + r * 1.1}L${x - r * 0.55} ${y + r * 0.6}H${x + r * 0.55}L${x + r * 0.8} ${y + r * 1.1}Z`} fill="#16213a" stroke="#0b1220" />
    <g transform={`translate(${x} ${y}) scale(${r / 100})`}><MotorFace kind={kind} rpm={spin ? 1500 / period : 0} field={spin ? (1500 / period) * (kind === 'im' ? 1.05 : 1) : 0} live={spin} /></g>
    <T x={x} y={y + r + 20}>{label}</T></g>
)
