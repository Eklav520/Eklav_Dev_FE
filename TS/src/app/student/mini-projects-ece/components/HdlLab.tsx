/* ECE Virtual Labs → VLSI / HDL Lab: a Verilog workbench. The student edits the design and its testbench, compiles,
   simulates (waveform + testbench output) and synthesizes it to a standard-cell estimate (cells, area, power, timing)
   for a chosen technology node. Components Library items are Verilog templates. Tabs: theory, procedure,
   testbench, synthesis, layout (floorplan + ASIC flow) and the report. Engine in ./hdl/verilog.ts. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Maximize2, Minimize2, AlertTriangle, Play, RotateCcw, Copy, Download, CheckCircle2, ChevronDown, ChevronRight, Search, X, Undo2, Redo2, Circle, Info,
  MonitorPlay, BookOpen, ListOrdered, FlaskConical, Cpu, Grid3x3, FileText, Hammer, ZoomIn, ZoomOut, Scan, MousePointer2, Activity, Terminal, Clock, RefreshCw,
  Repeat, ListChecks, Database, MemoryStick, Rows3, Calculator, Sigma, Split, Equal, Binary, Plus, Minus, LayoutGrid, Gauge, Zap, Ruler, Timer, Layers, Eye,
} from 'lucide-react'
import { CodeEditor } from './EmbeddedLab'
import { useWidth } from './circuit/Results'
import { LabIssues, issueLines, type LabIssue } from './LabIssues'
import { simulate, synthesize, parseFiles, HdlError, CELLS, TECHS, type SimResult, type SynthResult, type Trace, type Port, type Tech, type Cell } from './hdl/verilog'
import { HDL_EXPERIMENTS, type HdlParams, type HdlExperiment } from './hdl/experiments'

export type HdlHandle = { getParams: () => HdlParams; resultSummary: () => string }
type Props = { initial: HdlParams; onChange?: (p: HdlParams) => void; title: string; icon?: ReactNode; actions?: ReactNode; experimentId?: string; onPick?: (id: string) => void }
type Tab = 'design' | 'theory' | 'procedure' | 'testbench' | 'synthesis' | 'layout' | 'report'
const TABS: [Tab, string, typeof Cpu][] = [['design', 'Design & Simulate', MonitorPlay], ['theory', 'Theory', BookOpen], ['procedure', 'Procedure', ListOrdered], ['testbench', 'Testbench', FlaskConical], ['synthesis', 'Synthesis (VLSI)', Cpu], ['layout', 'Layout (Optional)', Grid3x3], ['report', 'Report', FileText]]
type Radix = 'hex' | 'dec' | 'bin'
type Err = { msg: string; line: number; file: number }
const SCALES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]

/* ─────────────────────────── syntax highlighting ─────────────────────────── */

const V_KW = new Set(['module', 'endmodule', 'input', 'output', 'inout', 'assign', 'always', 'initial', 'begin', 'end', 'if', 'else', 'case', 'casez', 'casex', 'endcase', 'default', 'for', 'while', 'repeat', 'forever', 'posedge', 'negedge', 'or', 'parameter', 'localparam', 'signed', 'wait', 'always_ff', 'always_comb'])
const V_TY = new Set(['wire', 'reg', 'integer', 'logic', 'genvar'])
const V_GATE = new Set(['and', 'nand', 'nor', 'xor', 'xnor', 'not', 'buf'])
const V_TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|`\w+[^\n]*|(?:\b\d[\d_]*)?'[sS]?[bBoOdDhH][0-9a-fA-FxXzZ_?]+|\b\d[\d_]*(?:\.\d+)?\b|\$\w+|\b[A-Za-z_]\w*\b)/g
export function vhl(code: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0, k = 0
  for (const m of code.matchAll(V_TOKEN)) {
    const s = m[0], at = m.index!
    if (at > last) out.push(code.slice(last, at))
    let cls = ''
    if (s.startsWith('//') || s.startsWith('/*')) cls = 'hc'
    else if (s[0] === '"') cls = 'hs'
    else if (s[0] === '`') cls = 'hp'
    else if (/^[\d']/.test(s)) cls = 'hn'
    else if (s[0] === '$') cls = 'hf'
    else if (V_TY.has(s)) cls = 'ht'
    else if (V_KW.has(s)) cls = 'hk'
    else if (V_GATE.has(s)) cls = 'hx'
    out.push(cls ? <span key={k++} className={cls}>{s}</span> : s)
    last = at + s.length
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}
const H_KW = new Set(['library', 'use', 'entity', 'is', 'port', 'in', 'out', 'inout', 'end', 'architecture', 'of', 'begin', 'signal', 'process', 'if', 'then', 'elsif', 'else', 'case', 'when', 'others', 'select', 'with', 'downto', 'to', 'generic', 'variable', 'constant', 'type', 'and', 'or', 'xor', 'not', 'all'])
const H_TY = new Set(['std_logic', 'std_logic_vector', 'unsigned', 'signed', 'integer', 'boolean'])
const H_TOKEN = /(--[^\n]*|"[^"\n]*"|'[01]'|\b\d+\b|\b[A-Za-z_]\w*\b)/g
function vhdlHl(code: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0, k = 0
  for (const m of code.matchAll(H_TOKEN)) {
    const s = m[0], at = m.index!
    if (at > last) out.push(code.slice(last, at))
    const lw = s.toLowerCase()
    const cls = s.startsWith('--') ? 'hc' : s[0] === '"' || s[0] === "'" ? 'hn' : /^\d/.test(s) ? 'hn' : H_TY.has(lw) ? 'ht' : H_KW.has(lw) ? 'hk' : /^(rising_edge|falling_edge|resize|shift_left|shift_right|std_logic_vector|to_unsigned)$/.test(lw) ? 'hf' : ''
    out.push(cls ? <span key={k++} className={cls}>{s}</span> : s)
    last = at + s.length
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

/* ─────────────────────────── components library ─────────────────────────── */

type Snip = { id: string; name: string; glyph: ReactNode; desc: string; code: string; mod?: string }
const G = ({ d, bubble, extra }: { d: string; bubble?: boolean; extra?: string }) => (
  <svg viewBox="0 0 28 24" width={26} height={22} className="hd-gate" aria-hidden>
    <path d="M1 8h5M1 16h5" />{extra && <path d={extra} />}<path d={d} /><path d={bubble ? 'M24 12h3' : 'M21 12h6'} />{bubble && <circle cx={22.3} cy={12} r={1.8} />}
  </svg>
)
const AND_D = 'M6 4h7a8 8 0 0 1 0 16H6z', OR_D = 'M5 4c3 3 3 13 0 16 7 0 12-2 16-8-4-6-9-8-16-8z'
const FFG = ({ t }: { t: string }) => <svg viewBox="0 0 28 24" width={26} height={22} className="hd-gate" aria-hidden><rect x={6} y={3} width={16} height={18} rx={2} /><path d="M6 15l3 2-3 2" /><text x={14} y={12.5} textAnchor="middle">{t}</text></svg>
const ic = (I: typeof Cpu) => <I size={20} />
const mod = (name: string, body: string) => `\n${body.trim()}\n`.replace('MODNAME', name)

const LIB: { id: string; name: string; color: string; items: Snip[] }[] = [
  { id: 'gates', name: 'Logic Gates', color: '#38bdf8', items: [
    { id: 'and', name: 'AND', glyph: <G d={AND_D} />, desc: 'y = a · b. Output is 1 only when every input is 1.', mod: 'and_gate', code: mod('and_gate', 'module MODNAME (input a, input b, output y);\n  assign y = a & b;\nendmodule') },
    { id: 'or', name: 'OR', glyph: <G d={OR_D} />, desc: 'y = a + b. Output is 1 when any input is 1.', mod: 'or_gate', code: mod('or_gate', 'module MODNAME (input a, input b, output y);\n  assign y = a | b;\nendmodule') },
    { id: 'not', name: 'NOT', glyph: <G d="M6 4l13 8-13 8z" bubble />, desc: 'y = a\'. The inverter.', mod: 'not_gate', code: mod('not_gate', 'module MODNAME (input a, output y);\n  assign y = ~a;\nendmodule') },
    { id: 'nand', name: 'NAND', glyph: <G d={AND_D} bubble />, desc: 'y = (a · b)\'. A universal gate: any logic can be built from NANDs.', mod: 'nand_gate', code: mod('nand_gate', 'module MODNAME (input a, input b, output y);\n  nand g1 (y, a, b);   // gate primitive: (output, inputs…)\nendmodule') },
    { id: 'nor', name: 'NOR', glyph: <G d={OR_D} bubble />, desc: 'y = (a + b)\'. Also a universal gate.', mod: 'nor_gate', code: mod('nor_gate', 'module MODNAME (input a, input b, output y);\n  nor g1 (y, a, b);\nendmodule') },
    { id: 'xor', name: 'XOR', glyph: <G d={OR_D} extra="M2 4c3 3 3 13 0 16" />, desc: 'y = a ⊕ b. 1 when the inputs differ; the sum bit of an adder.', mod: 'xor_gate', code: mod('xor_gate', 'module MODNAME (input a, input b, output y);\n  assign y = a ^ b;\nendmodule') },
  ] },
  { id: 'seq', name: 'Sequential Circuits', color: '#4ade80', items: [
    { id: 'dff', name: 'D-FF', glyph: <FFG t="D" />, desc: 'D flip-flop with asynchronous reset: q takes d on each rising clock edge.', mod: 'd_ff', code: mod('d_ff', 'module MODNAME (input clk, input rst, input d, output reg q);\n  always @(posedge clk or posedge rst)\n    if (rst) q <= 1\'b0;\n    else     q <= d;\nendmodule') },
    { id: 'jkff', name: 'JK-FF', glyph: <FFG t="JK" />, desc: 'JK flip-flop: 00 hold, 01 reset, 10 set, 11 toggle.', mod: 'jk_ff', code: mod('jk_ff', 'module MODNAME (input clk, input rst, input j, input k, output reg q);\n  always @(posedge clk or posedge rst)\n    if (rst) q <= 1\'b0;\n    else case ({j, k})\n      2\'b01: q <= 1\'b0;\n      2\'b10: q <= 1\'b1;\n      2\'b11: q <= ~q;\n      default: q <= q;\n    endcase\nendmodule') },
    { id: 'tff', name: 'T-FF', glyph: <FFG t="T" />, desc: 'T flip-flop: toggles on each rising edge while t = 1.', mod: 't_ff', code: mod('t_ff', 'module MODNAME (input clk, input rst, input t, output reg q);\n  always @(posedge clk or posedge rst)\n    if (rst)    q <= 1\'b0;\n    else if (t) q <= ~q;\nendmodule') },
  ] },
  { id: 'comb', name: 'Combinational Blocks', color: '#a78bfa', items: [
    { id: 'mux2', name: 'MUX 2:1', glyph: ic(Split), desc: '2-to-1 multiplexer with the ?: operator.', mod: 'mux2', code: mod('mux2', 'module MODNAME #(parameter W = 1) (input [W-1:0] a, input [W-1:0] b, input s, output [W-1:0] y);\n  assign y = s ? b : a;\nendmodule') },
    { id: 'dec', name: 'Decoder 2:4', glyph: ic(Binary), desc: '2-to-4 decoder with enable: one output goes high.', mod: 'decoder2to4', code: mod('decoder2to4', 'module MODNAME (input en, input [1:0] a, output [3:0] y);\n  assign y = en ? (4\'b0001 << a) : 4\'b0000;\nendmodule') },
    { id: 'enc', name: 'Priority Encoder', glyph: ic(ListChecks), desc: '4-to-2 priority encoder: the highest set input wins; valid = any input set.', mod: 'prio_enc4', code: mod('prio_enc4', 'module MODNAME (input [3:0] d, output reg [1:0] y, output valid);\n  assign valid = |d;\n  always @(*) begin\n    casez (d)\n      4\'b1???: y = 2\'d3;\n      4\'b01??: y = 2\'d2;\n      4\'b001?: y = 2\'d1;\n      default: y = 2\'d0;\n    endcase\n  end\nendmodule') },
    { id: 'cmp', name: 'Comparator', glyph: ic(Equal), desc: 'n-bit magnitude comparator: a > b, a = b, a < b.', mod: 'comparator', code: mod('comparator', 'module MODNAME #(parameter W = 4) (input [W-1:0] a, input [W-1:0] b, output gt, output eq, output lt);\n  assign gt = a > b;\n  assign eq = a == b;\n  assign lt = a < b;\nendmodule') },
  ] },
  { id: 'arith', name: 'Arithmetic Blocks', color: '#fbbf24', items: [
    { id: 'ha', name: 'Half Adder', glyph: ic(Plus), desc: 'sum = a ⊕ b, carry = a · b.', mod: 'half_adder', code: mod('half_adder', 'module MODNAME (input a, input b, output sum, output carry);\n  assign sum   = a ^ b;\n  assign carry = a & b;\nendmodule') },
    { id: 'fa', name: 'Full Adder', glyph: ic(Sigma), desc: 'sum = a ⊕ b ⊕ cin, cout = ab + cin(a ⊕ b). The building block of ripple-carry adders.', mod: 'full_adder', code: mod('full_adder', 'module MODNAME (input a, input b, input cin, output sum, output cout);\n  assign sum  = a ^ b ^ cin;\n  assign cout = (a & b) | (cin & (a ^ b));\nendmodule') },
    { id: 'sub', name: 'Subtractor', glyph: ic(Minus), desc: 'n-bit subtractor: diff = a − b, borrow out = 1 when a < b.', mod: 'subtractor', code: mod('subtractor', 'module MODNAME #(parameter W = 4) (input [W-1:0] a, input [W-1:0] b, output [W-1:0] diff, output borrow);\n  assign {borrow, diff} = a - b;\nendmodule') },
    { id: 'mul', name: 'Multiplier', glyph: ic(Calculator), desc: 'n × n unsigned multiplier: the product needs 2n bits.', mod: 'multiplier', code: mod('multiplier', 'module MODNAME #(parameter W = 4) (input [W-1:0] a, input [W-1:0] b, output [2*W-1:0] p);\n  assign p = a * b;\nendmodule') },
  ] },
  { id: 'mem', name: 'Memories', color: '#f472b6', items: [
    { id: 'reg', name: 'Register', glyph: ic(Rows3), desc: 'n-bit register with load enable.', mod: 'register_n', code: mod('register_n', 'module MODNAME #(parameter W = 8) (input clk, input rst, input load, input [W-1:0] d, output reg [W-1:0] q);\n  always @(posedge clk or posedge rst)\n    if (rst)       q <= 0;\n    else if (load) q <= d;\nendmodule') },
    { id: 'shift', name: 'Shift Register', glyph: ic(Repeat), desc: 'Serial-in parallel-out shift register.', mod: 'shift_reg', code: mod('shift_reg', 'module MODNAME #(parameter W = 4) (input clk, input rst, input din, output reg [W-1:0] q);\n  always @(posedge clk or posedge rst)\n    if (rst) q <= 0;\n    else     q <= {q[W-2:0], din};\nendmodule') },
    { id: 'ram', name: 'RAM 16×8', glyph: ic(MemoryStick), desc: 'Synchronous-write, asynchronous-read RAM (16 words × 8 bits).', mod: 'ram16x8', code: mod('ram16x8', 'module MODNAME (input clk, input we, input [3:0] addr, input [7:0] din, output [7:0] dout);\n  reg [7:0] mem [0:15];\n  always @(posedge clk)\n    if (we) mem[addr] <= din;\n  assign dout = mem[addr];\nendmodule') },
    { id: 'rom', name: 'ROM', glyph: ic(Database), desc: 'A lookup table written as a case statement (squares of 0–7).', mod: 'rom_squares', code: mod('rom_squares', 'module MODNAME (input [2:0] addr, output reg [5:0] data);\n  always @(*)\n    case (addr)\n      3\'d0: data = 6\'d0;   3\'d1: data = 6\'d1;\n      3\'d2: data = 6\'d4;   3\'d3: data = 6\'d9;\n      3\'d4: data = 6\'d16;  3\'d5: data = 6\'d25;\n      3\'d6: data = 6\'d36;  default: data = 6\'d49;\n    endcase\nendmodule') },
  ] },
  { id: 'tb', name: 'I/O & Testbench', color: '#22d3ee', items: [
    { id: 'clk', name: 'Clock', glyph: ic(Clock), desc: 'Clock generator for a testbench (10 ns period = 100 MHz). Declare reg clk = 0; first.', code: '  always #5 clk = ~clk;        // 100 MHz clock\n' },
    { id: 'rst', name: 'Reset', glyph: ic(RefreshCw), desc: 'Hold reset for two clock periods, then release it (inside an initial block).', code: '    rst = 1;\n    #20 rst = 0;                // release reset after 20 ns\n' },
    { id: 'stim', name: 'Stimulus Loop', glyph: ic(Repeat), desc: 'Apply every input combination (inside an initial block; declare integer i).', code: '    for (i = 0; i < 16; i = i + 1) begin\n      {a, b} = i;               // drive the inputs\n      #10;                      // wait for the outputs\n    end\n' },
    { id: 'mon', name: '$monitor', glyph: ic(Eye), desc: 'Print a line every time a listed signal changes (inside an initial block).', code: '    $monitor("t=%0t a=%b b=%b y=%b", $time, a, b, y);\n' },
    { id: 'chk', name: 'Self-check', glyph: ic(CheckCircle2), desc: 'Compare an output with the expected value and print PASS or FAIL.', code: '    if (y === expected) $display("PASS: y=%b", y);\n    else                $display("FAIL: y=%b, expected %b", y, expected);\n' },
  ] },
]

/* ─────────────────────────── helpers ─────────────────────────── */

const valueAt = (tr: Trace | undefined, t: number) => {
  if (!tr || !tr.t.length) return null
  let lo = 0, hi = tr.t.length - 1
  if (t < tr.t[0]) return tr.v[0]
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (tr.t[mid] <= t) lo = mid; else hi = mid - 1 }
  return tr.v[lo]
}
/** mask of the unknown bits at time t */
const xAt = (tr: Trace | undefined, t: number) => (tr?.x?.length ? valueAt({ ...tr, v: tr.x }, t) || 0 : 0)
const fmtV = (v: number | null, w: number, rx: Radix, full = false, x = 0) => {
  if (v === null) return '—'
  if (x) {
    if (w === 1 || rx === 'dec') return 'X'
    const n = rx === 'bin' ? 1 : 4, digit = (a: number, k: number) => Math.floor(a / 2 ** (k * n)) % 2 ** n
    return Array.from({ length: Math.ceil(w / n) }, (_, i) => Math.ceil(w / n) - 1 - i).map(k => (digit(x, k) ? 'X' : digit(v, k).toString(16).toUpperCase())).join('')
  }
  if (w === 1) return String(v)
  if (rx === 'dec') return String(v)
  if (rx === 'bin') return v.toString(2).padStart(w, '0')
  const h = v.toString(16).toUpperCase().padStart(Math.ceil(w / 4), '0')
  return full ? `${w}'h${h}` : h
}
const portLabel = (p: Port) => (p.w > 1 ? `${p.name}[${p.msb}:${p.lsb}]` : p.name)
const errOf = (x: unknown): Err => (x instanceof HdlError ? { msg: x.message, line: x.line, file: x.file } : { msg: String((x as Error)?.message || x), line: 0, file: 0 })
const fmtNum = (v: number, d = 2) => (Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(d))

/* ─────────────────────────── circuit view ─────────────────────────── */

function CircuitView({ exp, ports, insts, values, unknown, zoom }: { unknown: (p: Port) => number; exp: HdlExperiment; ports: Port[]; insts: { name: string; mod: string }[]; values: (p: Port) => number | null; zoom: number }) {
  const ins = ports.filter(p => p.dir !== 'output'), outs = ports.filter(p => p.dir === 'output')
  const n = Math.max(ins.length, outs.length, 2)
  const step = 46, BW = 190, top = 30
  const BH = n * step + 30, W = 640, bx = (W - BW) / 2, H = BH + top + (insts.length ? 70 : 30)
  const yOf = (i: number, cnt: number) => top + 15 + (BH - 30) * ((i + 0.5) / cnt)
  const shape = exp.symbol === 'MUX' ? `M${bx},${top} L${bx + BW},${top + 28} L${bx + BW},${top + BH - 28} L${bx},${top + BH} Z`
    : exp.symbol === 'ALU' ? `M${bx},${top} L${bx + BW},${top + 34} L${bx + BW},${top + BH - 34} L${bx},${top + BH} L${bx},${top + BH / 2 + 22} L${bx + 26},${top + BH / 2} L${bx},${top + BH / 2 - 22} Z`
    : null
  const vw = W / zoom, vh = H / zoom
  return (
    <svg className="hd-circ" viewBox={`${(W - vw) / 2} ${(H - vh) / 2} ${vw} ${vh}`} role="img" aria-label={`Block diagram of ${exp.module}`}>
      <defs>
        <marker id="hd-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#38bdf8" /></marker>
        <linearGradient id="hd-box" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1e3a8a" stopOpacity=".55" /><stop offset="1" stopColor="#0f172a" stopOpacity=".9" /></linearGradient>
      </defs>
      {shape ? <path d={shape} className="hd-box" /> : <rect x={bx} y={top} width={BW} height={BH} rx={14} className="hd-box" />}
      <text x={W / 2} y={top + BH / 2 - (exp.symbol.length > 1 ? 4 : 0)} className={`hd-sym ${exp.symbol.length > 1 ? 'is-word' : ''}`} textAnchor="middle" dominantBaseline="middle">{exp.symbol}</text>
      <text x={W / 2} y={top + BH / 2 + 30} className="hd-bname" textAnchor="middle">{exp.module}</text>
      {ins.map((p, i) => {
        const y = yOf(i, ins.length), v = values(p), clk = /^clk|clock$/i.test(p.name)
        return (
          <g key={p.name}>
            <line x1={40} x2={bx - 2} y1={y} y2={y} className={`hd-wire ${p.w > 1 ? 'is-bus' : ''}`} markerEnd="url(#hd-arr)" />
            {p.w > 1 && <path d={`M${bx - 70},${y + 6} l8,-12`} className="hd-slash" />}
            {clk && <path d={`M${bx},${y - 7} l10,7 l-10,7`} className="hd-clk" />}
            <text x={42} y={y - 8} className="hd-port">{portLabel(p)}</text>
            {v !== null && <text x={42} y={y + 17} className="hd-pv">{fmtV(v, p.w, 'bin', false, unknown(p))}{p.w > 1 && !unknown(p) ? ` (${v})` : ''}</text>}
          </g>
        )
      })}
      {outs.map((p, i) => {
        const y = yOf(i, outs.length), v = values(p)
        return (
          <g key={p.name}>
            <line x1={bx + BW + 2} x2={W - 40} y1={y} y2={y} className={`hd-wire ${p.w > 1 ? 'is-bus' : ''}`} markerEnd="url(#hd-arr)" />
            {p.w > 1 && <path d={`M${bx + BW + 60},${y + 6} l8,-12`} className="hd-slash" />}
            <text x={W - 42} y={y - 8} className="hd-port" textAnchor="end">{portLabel(p)}</text>
            {v !== null && <text x={W - 42} y={y + 17} className="hd-pv" textAnchor="end">{fmtV(v, p.w, 'bin', false, unknown(p))}{p.w > 1 && !unknown(p) ? ` (${v})` : ''}</text>}
          </g>
        )
      })}
      {insts.length > 0 && (
        <g>
          <text x={W / 2} y={top + BH + 26} className="hd-port" textAnchor="middle">Inside: {insts.length} instance{insts.length > 1 ? 's' : ''}</text>
          {insts.slice(0, 6).map((it, i, a) => { const w = 92, x = W / 2 - (a.length * (w + 8)) / 2 + i * (w + 8); return <g key={it.name}><rect x={x} y={top + BH + 36} width={w} height={26} rx={6} className="hd-inst" /><text x={x + w / 2} y={top + BH + 53} textAnchor="middle" className="hd-inst-t">{it.name}: {it.mod}</text></g> })}
        </g>
      )}
      {!ports.length && <text x={W / 2} y={H - 8} className="hd-port" textAnchor="middle">No ports found: check the module header</text>}
    </svg>
  )
}

/* ─────────────────────────── waveform ─────────────────────────── */

function Waveform({ rows, end, cursor, setCursor, radix, scale, t0, height }: { rows: Trace[]; end: number; cursor: number; setCursor: (t: number) => void; radix: Radix; scale: number; t0: number; height?: number }) {
  const [ref, Wd] = useWidth<HTMLDivElement>()
  const NAMEW = 168, RH = 26, AX = 22
  const W = Math.max(200, Wd - NAMEW)
  const span = scale * 10
  const x = (t: number) => ((t - t0) / span) * W
  const H = AX + rows.length * RH + 6
  const drag = useRef(false)
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const t = t0 + ((e.clientX - r.left) / r.width) * span
    setCursor(Math.max(0, Math.min(end, Math.round(t))))
  }
  const tEnd = Math.min(end, t0 + span)
  return (
    <div className="hd-wave" ref={ref} style={height ? { maxHeight: height } : undefined}>
      <div className="hd-wave-names" style={{ width: NAMEW }}>
        <div className="hd-wave-nh"><span>Signal</span><span>@ {cursor} ns</span></div>
        {rows.map(r => <div key={r.name} className={`hd-wave-n ${r.dut ? 'is-int' : ''}`} style={{ height: RH }} title={r.name}><span>{r.name}{r.w > 1 ? <small>[{r.w - 1}:0]</small> : null}</span><b>{fmtV(valueAt(r, cursor), r.w, radix, false, xAt(r, cursor))}</b></div>)}
      </div>
      <svg width={W} height={H} className="hd-wave-svg" onPointerDown={e => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); pick(e) }} onPointerMove={e => drag.current && pick(e)} onPointerUp={() => { drag.current = false }}>
        {Array.from({ length: 11 }, (_, i) => { const xx = (i / 10) * W; return <g key={i}><line x1={xx} x2={xx} y1={AX - 4} y2={H} className="hd-gl" /><text x={Math.min(W - 2, Math.max(2, xx))} y={12} className="hd-axis" textAnchor={i === 0 ? 'start' : i === 10 ? 'end' : 'middle'}>{t0 + i * scale}</text></g> })}
        {rows.map((r, ri) => {
          const y0 = AX + ri * RH + 5, y1 = y0 + RH - 10
          const segs: { a: number; b: number; v: number; x: number }[] = []
          for (let i = 0; i < r.t.length; i++) {
            const a = r.t[i], b = i + 1 < r.t.length ? r.t[i + 1] : end
            if (b < t0 || a > tEnd) continue
            segs.push({ a: Math.max(a, t0), b: Math.min(b, tEnd), v: r.v[i], x: r.x?.[i] || 0 })
          }
          if (r.w === 1) {
            let d = ''
            segs.forEach((s, i) => { if (s.x) return; const yy = s.v ? y0 : y1; d += `${i && !segs[i - 1].x ? 'L' : 'M'}${x(s.a)},${yy}L${x(s.b)},${yy}` })
            return (
              <g key={r.name}>
                {segs.map((s, i) => s.x ? <g key={i} className="hd-x"><rect x={x(s.a)} y={y0} width={Math.max(1, x(s.b) - x(s.a))} height={y1 - y0} />{x(s.b) - x(s.a) > 14 && <text x={(x(s.a) + x(s.b)) / 2} y={(y0 + y1) / 2 + 4} textAnchor="middle">X</text>}</g> : null)}
                <path d={d} className={`hd-w1 ${r.dut ? 'is-int' : ''}`} />
              </g>
            )
          }
          return (
            <g key={r.name} className={`hd-wb ${r.dut ? 'is-int' : ''}`}>
              {segs.map((s, i) => {
                const xa = x(s.a), xb = x(s.b), k = Math.min(4, (xb - xa) / 2), ym = (y0 + y1) / 2
                const label = fmtV(s.v, r.w, radix, false, s.x)
                return <g key={i} className={s.x ? 'hd-x' : ''}><path d={`M${xa},${ym}L${xa + k},${y0}L${xb - k},${y0}L${xb},${ym}L${xb - k},${y1}L${xa + k},${y1}Z`} />{xb - xa > label.length * 6.6 + 8 && <text x={(xa + xb) / 2} y={ym + 4} textAnchor="middle">{label}</text>}</g>
              })}
            </g>
          )
        })}
        {cursor >= t0 && cursor <= t0 + span && <g><line x1={x(cursor)} x2={x(cursor)} y1={AX - 6} y2={H} className="hd-cur" /><rect x={Math.min(W - 52, Math.max(0, x(cursor) - 26))} y={AX - 8} width={52} height={14} rx={4} className="hd-cur-tag" /><text x={Math.min(W - 26, Math.max(26, x(cursor)))} y={AX + 2} textAnchor="middle" className="hd-cur-t">{cursor} ns</text></g>}
      </svg>
    </div>
  )
}

/* ─────────────────────────── bars & floorplan ─────────────────────────── */

const GROUP: Record<Cell, { g: string; c: string }> = {
  INV: { g: 'Logic gates', c: '#38bdf8' }, AND2: { g: 'Logic gates', c: '#38bdf8' }, OR2: { g: 'Logic gates', c: '#38bdf8' }, NAND2: { g: 'Logic gates', c: '#38bdf8' }, NOR2: { g: 'Logic gates', c: '#38bdf8' },
  XOR2: { g: 'Logic gates', c: '#38bdf8' }, XNOR2: { g: 'Logic gates', c: '#38bdf8' }, MUX2: { g: 'Multiplexers', c: '#a78bfa' }, HA: { g: 'Adders', c: '#fbbf24' }, FA: { g: 'Adders', c: '#fbbf24' },
  DFF: { g: 'Flip-flops', c: '#4ade80' }, DFFR: { g: 'Flip-flops', c: '#4ade80' },
}
function Bars({ s, metric }: { s: SynthResult; metric: 'area' | 'power' }) {
  const rows = [...s.cells].sort((a, b) => b[metric] - a[metric])
  const max = Math.max(...rows.map(r => r[metric]), 1e-9)
  const unit = metric === 'area' ? 'µm²' : 'µW'
  return (
    <div className="hd-bars" role="table" aria-label={metric === 'area' ? 'Area by cell type' : 'Power by cell type'}>
      {rows.map(r => {
        const v = metric === 'area' ? r.area : r.power
        return (
          <div key={r.cell} className="hd-bar" role="row" title={`${CELLS[r.cell].name}: ${r.n} cells, ${r.area.toFixed(1)} µm², ${r.power.toFixed(2)} µW`}>
            <span role="cell">{r.cell}<small>×{r.n}</small></span>
            <i role="cell"><b style={{ width: `${Math.max(1.5, (v / max) * 100)}%`, background: metric === 'area' ? '#38bdf8' : '#f472b6' }} /></i>
            <em role="cell">{fmtNum(v, v < 10 ? 2 : 1)} {unit}</em>
          </div>
        )
      })}
      {!rows.length && <p className="cm-muted">No cells: the design has no logic yet.</p>}
    </div>
  )
}
function Floorplan({ s }: { s: SynthResult }) {
  const T = TECHS[s.tech], rowH = T.row
  const core = Math.max(s.area / 0.7, rowH * rowH * 16)
  const side = Math.sqrt(core), rows = Math.max(2, Math.floor(side / rowH)), cw = core / (rows * rowH)
  const margin = side * 0.16, dieW = cw + 2 * margin, dieH = rows * rowH + 2 * margin
  // deterministic interleave of the cells so the rows look placed rather than sorted
  const list: Cell[] = []
  const pool = s.cells.map(c => ({ cell: c.cell, n: c.n }))
  let k = 0
  while (pool.some(p => p.n > 0) && list.length < 4000) { const p = pool[k % pool.length]; if (p.n > 0) { list.push(p.cell); p.n-- } k++ }
  const rects: { x: number; y: number; w: number; c: string }[] = []
  let r = 0, xx = 0
  for (const c of list) {
    const w = (CELLS[c].area * T.a) / rowH
    if (xx + w > cw) { r++; xx = 0 }
    if (r >= rows) break
    rects.push({ x: margin + xx, y: margin + r * rowH, w, c: GROUP[c].c }); xx += w + w * 0.18
  }
  const pins = s.ports
  const sc = 520 / Math.max(dieW, dieH)
  const inP = pins.filter(p => p.dir !== 'output'), outP = pins.filter(p => p.dir === 'output')
  return (
    <svg className="hd-fp" viewBox={`-60 -18 ${dieW * sc + 120} ${dieH * sc + 36}`} role="img" aria-label="Floorplan">
      <rect x={0} y={0} width={dieW * sc} height={dieH * sc} className="hd-die" />
      <rect x={margin * sc} y={margin * sc} width={cw * sc} height={rows * rowH * sc} className="hd-core" />
      {Array.from({ length: rows + 1 }, (_, i) => <line key={i} x1={margin * sc} x2={(margin + cw) * sc} y1={(margin + i * rowH) * sc} y2={(margin + i * rowH) * sc} className="hd-rowline" />)}
      {rects.map((q, i) => <rect key={i} x={q.x * sc} y={q.y * sc + 1} width={Math.max(0.8, q.w * sc)} height={Math.max(1, rowH * sc - 2)} fill={q.c} opacity={0.8} />)}
      {inP.map((p, i) => { const y = ((i + 1) / (inP.length + 1)) * dieH * sc; return <g key={p.name}><rect x={-6} y={y - 4} width={10} height={8} className="hd-pin" /><text x={-9} y={y + 3} textAnchor="end" className="hd-fp-t">{portLabel(p)}</text></g> })}
      {outP.map((p, i) => { const y = ((i + 1) / (outP.length + 1)) * dieH * sc; return <g key={p.name}><rect x={dieW * sc - 4} y={y - 4} width={10} height={8} className="hd-pin" /><text x={dieW * sc + 9} y={y + 3} className="hd-fp-t">{portLabel(p)}</text></g> })}
    </svg>
  )
}
const fpStats = (s: SynthResult) => { const T = TECHS[s.tech]; const core = Math.max(s.area / 0.7, T.row * T.row * 16); const side = Math.sqrt(core); const rows = Math.max(2, Math.floor(side / T.row)); const cw = core / (rows * T.row); const m = side * 0.16; return { core, rows, dieW: cw + 2 * m, dieH: rows * T.row + 2 * m } }

/* ─────────────────────────── the lab ─────────────────────────── */

const HdlLab = forwardRef<HdlHandle, Props>(({ initial, onChange, title, icon, actions, experimentId, onPick }, ref) => {
  const exp: HdlExperiment = HDL_EXPERIMENTS.find(e => e.id === (experimentId || initial.exp)) || HDL_EXPERIMENTS[0]
  const [p, setP] = useState<HdlParams>(() => ({ ...initial }))
  const [hist, setHist] = useState<{ undo: HdlParams[]; redo: HdlParams[] }>({ undo: [], redo: [] })
  const lastPush = useRef(0)
  const [tab, setTab] = useState<Tab>('design')
  const [full, setFull] = useState(false)
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const [file, setFile] = useState<0 | 1>(0)
  const [lang, setLang] = useState<'verilog' | 'vhdl'>('verilog')
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Record<string, boolean>>({ comb: true, arith: true, mem: true, tb: true })
  const [libOpen, setLibOpen] = useState(true)
  const [pick, setPick] = useState<Snip | null>(null)
  const [toast, setToast] = useState('')
  const [copied, setCopied] = useState('')
  const [compiled, setCompiled] = useState<{ code: string; err: Err | null; mods: number; warns: string[] } | null>(null)
  const [sim, setSim] = useState<{ code: string; res: SimResult | null; err: Err | null; ms: number } | null>(null)
  const [cursor, setCursor] = useState(0)
  const [radix, setRadix] = useState<Radix>('hex')
  const [scale, setScale] = useState(50)
  const [t0, setT0] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [metric, setMetric] = useState<'area' | 'power'>('area')
  const edRef = useRef<HTMLTextAreaElement | null>(null)
  const code = `${p.design}\u0000${p.tb}`
  const slug = exp.module

  useEffect(() => {
    if (!menu) return
    const off = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    window.addEventListener('mousedown', off)
    return () => window.removeEventListener('mousedown', off)
  }, [menu])
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(''), 2600); return () => window.clearTimeout(t) }, [toast])

  const change = (next: HdlParams, coalesce = false) => {
    const now = Date.now()
    if (!(coalesce && now - lastPush.current < 900)) setHist(h => ({ undo: [...h.undo.slice(-80), p], redo: [] }))
    lastPush.current = now
    setP(next); onChange?.(next)
  }
  const setCode = (f: 0 | 1, v: string) => change(f === 0 ? { ...p, design: v } : { ...p, tb: v }, true)
  const undo = () => { if (!hist.undo.length) return; const prev = hist.undo[hist.undo.length - 1]; setHist({ undo: hist.undo.slice(0, -1), redo: [...hist.redo, p] }); setP(prev); onChange?.(prev); lastPush.current = 0 }
  const redo = () => { if (!hist.redo.length) return; const nx = hist.redo[hist.redo.length - 1]; setHist({ undo: [...hist.undo, p], redo: hist.redo.slice(0, -1) }); setP(nx); onChange?.(nx); lastPush.current = 0 }

  /* live parse of the design for the circuit view */
  const parsed = useMemo(() => {
    try {
      const r = parseFiles([p.design])
      const m = r.info.find(i => i.name === exp.module) || r.info.filter(i => !r.info.some(o => o.insts.some(x => x.mod === i.name))).pop() || r.info[0]
      return { ok: true as const, mod: m, err: null }
    } catch (x) { return { ok: false as const, mod: null, err: errOf(x) } }
  }, [p.design, exp.module])
  const modName = parsed.mod?.name || exp.module

  const synth = useMemo(() => {
    try { return { s: synthesize(p.design, p.tech, p.clock, modName), err: null as Err | null } } catch (x) { return { s: null, err: errOf(x) } }
  }, [p.design, p.tech, p.clock, modName])
  const S = synth.s

  /* compile / run */
  const compile = (): boolean => {
    const warns: string[] = []
    let err: Err | null = null, mods = 0
    try {
      const r = parseFiles([p.design, p.tb]); mods = r.mods.size
      simulate(p.design, p.tb, 0)
      if (synth.err) err = synth.err
      else if (S) { warns.push(...S.latches.map(l => `latch inferred for '${l}': assign it in every branch of the always @(*) block`)); warns.push(...S.notes) }
    } catch (x) { err = errOf(x) }
    setCompiled({ code, err, mods, warns })
    if (err) { setFile(err.file === 1 ? 1 : 0) }
    return !err
  }
  const run = () => {
    if (!compile()) { setSim({ code, res: null, err: null, ms: 0 }); return }
    const t = performance.now()
    try {
      const res = simulate(p.design, p.tb, 200000, S && !p.ideal ? S.late : [])
      setSim({ code, res, err: null, ms: performance.now() - t })
      const end = res.end
      const sc = SCALES.find(s => s * 10 >= end) || SCALES[SCALES.length - 1]
      setScale(sc); setT0(0); setCursor(end)
    } catch (x) { const e = errOf(x); setSim({ code, res: null, err: e, ms: 0 }); setFile(e.file === 1 ? 1 : 0) }
  }
  const reset = () => { const fresh = exp.params(); change({ ...fresh, tech: p.tech, clock: p.clock, obs: p.obs }); setCompiled(null); setSim(null); setCursor(0); setToast('Design and testbench restored to the experiment template') }

  const res = sim?.res || null
  const stale = !!sim && sim.code !== code
  const compileOk = !!compiled && !compiled.err && compiled.code === code
  const lines = res?.out || []
  const pass = lines.filter(l => /\bPASS\b/.test(l)).length
  const fail = lines.filter(l => /\bFAIL(ED)?\b/.test(l)).length
  const summaryLine = lines.find(l => /All test cases passed|test cases FAILED/.test(l))
  const tested = !!res && !stale && res.finished
  const verified = tested && pass > 0 && fail === 0
  const timingMet = !!S && S.slack >= 0
  const issues = useMemo((): LabIssue[] => {
    if (!res || stale) return []
    const out: LabIssue[] = [], ns = (v: number) => `${v.toFixed(2)} ns`
    const list = (a: string[]) => a.slice(0, 4).join(', ') + (a.length > 4 ? ` and ${a.length - 4} more` : '')
    const short = (n: string) => (res.dutInst && n.startsWith(`${res.dutInst}.`) ? n.slice(res.dutInst.length + 1) : n)
    if (res.late.length && S) out.push({
      title: 'Timing violation', block: list(res.late), cause: `The longest path needs ${ns(S.crit)}, but at ${S.clock} MHz the clock period is only ${ns(1000 / S.clock)}. New data reaches the flip-flop after the clock edge.`,
      effect: 'These registers catch a mix of old and new bits, so they turn to X in the waveform.',
      fix: [`Lower the clock target to ${Math.floor(S.fmax)} MHz or less.`, 'Or split the long logic path with a pipeline register, or choose a faster technology.'],
    })
    const undriven = res.unset.filter(n => !n.slice((res.dutInst || '').length + 1).includes('.') || !res.dutInst)
    if (undriven.length) out.push({
      title: 'Signal without a value', block: list(undriven), cause: 'Nothing gave this signal a value during the simulation: an input is not connected, a driver is missing, or its clock never ticks.',
      effect: 'It stays unknown (X), and X spreads to everything that depends on it.',
      fix: ['Connect it in the module instance, for example .a(a), and give it a value in the testbench.', 'If it is a register, check that its clock toggles in the testbench.'],
    })
    const still = res.traces.filter(t => t.dut && t.dir === 'input' && /cl(oc)?k/i.test(t.name) && t.v.length < 2 && !res.unset.includes(t.name)).map(t => short(t.name))
    if (S?.regs && still.length) out.push({
      title: 'Clock never ticks', block: list(still), cause: 'The clock input of the design stays at one level for the whole simulation.', effect: 'No rising edge arrives, so the registers never store new data.',
      fix: ['Generate a clock in the testbench: initial clk = 0; always #5 clk = ~clk;', 'Check that it is connected to the clock port of the module.'],
    })
    // unknown long after the start, although the signal is written
    const stuck = res.traces.filter(t => t.dut && t.dir !== 'input' && t.x?.length && t.x[t.x.length - 1] && !res.unset.includes(t.name)).map(t => short(t.name))
    if (stuck.length && !undriven.length && !res.late.length) out.push({
      title: 'Unknown state X', block: list(stuck), cause: 'The register never gets a known starting value, so its next value is calculated from an unknown one.',
      effect: 'Real flip-flops power up as 0 or 1 at random. The outputs stay X and the testbench checks fail.',
      fix: ['Add a reset to the always block, for example: if (!rst_n) q <= 0; else …', 'Apply the reset at the start of the testbench.'],
    })
    return out
  }, [res, stale, S])
  const G = [
    { text: 'Verilog code compiled', done: compileOk },
    { text: 'Simulated with the testbench', done: tested },
    { text: 'Functionality verified with testbench', done: verified },
    { text: 'Synthesis results generated (Area, Power, Timing)', done: compileOk && !!S },
    { text: `Timing met at ${p.clock} MHz (slack ≥ 0)`, done: compileOk && timingMet },
  ]
  const allDone = G.every(g => g.done)
  G.push({ text: 'Ready to submit experiment report', done: allDone })
  const status = compiled?.err && compiled.code === code ? 'Compile error' : sim?.err && !stale ? 'Simulation error' : res && !stale ? `Simulated · ${res.end} ns` : stale ? 'Code changed' : 'Not simulated'
  const errNow: Err | null = compiled?.err && compiled.code === code ? compiled.err : sim?.err && !stale ? sim.err : null
  const errLine = (f: 0 | 1) => (errNow && errNow.file === f && errNow.line ? errNow.line : undefined)

  /* waveform rows */
  const waveRows = useMemo(() => {
    if (!res) return []
    const top = res.traces.filter(t => !t.dut && !t.int && t.v.length > 0)
    const internal = res.traces.filter(t => t.dut && !t.dir && !t.int)
    return [...top, ...internal].slice(0, 16)
  }, [res])
  const dutTrace = (pt: Port) => (res && res.dutInst && res.dut === modName ? res.traces.find(t => t.name === `${res.dutInst}.${pt.name}`) : undefined)
  const portValue = (pt: Port) => (res && !stale ? valueAt(dutTrace(pt), cursor) : null)

  /* library */
  const insert = (sn: Snip) => {
    if (lang === 'vhdl') setLang('verilog')
    if (sn.mod) {
      if (new RegExp(`\\bmodule\\s+${sn.mod}\\b`).test(p.design)) { setToast(`'${sn.mod}' is already in your design`); return }
      change({ ...p, design: p.design.replace(/\s*$/, '\n') + sn.code })
      setFile(0); setToast(`Added module ${sn.mod} at the end of ${exp.file}`); return
    }
    const f: 0 | 1 = 1
    const text = p.tb
    const ta = edRef.current
    let at = file === f && ta && document.activeElement === ta ? ta.selectionStart : -1
    if (at < 0) { const m = text.lastIndexOf('endmodule'); const init = text.lastIndexOf('$finish'); at = init > 0 ? text.lastIndexOf('\n', init) + 1 : m >= 0 ? m : text.length }
    change({ ...p, tb: text.slice(0, at) + sn.code + text.slice(at) })
    setFile(1); setToast('Inserted into the testbench: rename the signals to match yours')
  }

  /* outputs */
  const copy = async (what: string, text: string) => { try { await navigator.clipboard.writeText(text); setCopied(what); window.setTimeout(() => setCopied(''), 1600) } catch { /* blocked */ } }
  const download = (name: string, text: string) => { const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url) }
  const tbName = (/module\s+(\w+)/.exec(p.tb)?.[1] || `tb_${slug}`) + '.v'

  const techCompare = useMemo(() => (['180', '90', '45'] as Tech[]).map(t => { try { return synthesize(p.design, t, p.clock, modName) } catch { return null } }), [p.design, p.clock, modName])

  const summary = () => {
    const L = [`Experiment: ${exp.title}. Design module ${modName} (${exp.file}).`]
    if (parsed.mod) L.push(`Ports: ${parsed.mod.ports.map(x => `${x.dir} ${portLabel(x)}`).join(', ')}.`)
    L.push(compiled ? (compiled.err ? `Compile error: ${compiled.err.msg} (line ${compiled.err.line}, ${compiled.err.file ? 'testbench' : 'design'})` : 'Compiled without errors.') : 'Not compiled yet.')
    if (sim?.err) L.push(`Simulation error: ${sim.err.msg}`)
    if (res) L.push(`Simulation ran to ${res.end} ns${stale ? ' (code changed since)' : ''}: ${pass} PASS, ${fail} FAIL.`, 'Testbench output:', ...lines.slice(0, 40).map(l => `  ${l}`))
    if (S) L.push(`Synthesis (${TECHS[S.tech].name}, ${S.clock} MHz target): ${S.count} cells (${S.cells.map(c => `${c.cell}×${c.n}`).join(', ')}), area ${S.area.toFixed(1)} µm², power ${S.power.toFixed(3)} mW, worst delay ${S.crit.toFixed(2)} ns, fmax ${S.fmax.toFixed(0)} MHz, slack ${S.slack.toFixed(2)} ns.${S.latches.length ? ` Latches: ${S.latches.join(', ')}.` : ''}`)
    if (issues.length) L.push('Problems:', ...issueLines(issues))
    L.push('Checklist:', ...G.map(g => `  [${g.done ? 'x' : ' '}] ${g.text}`))
    return L.join('\n')
  }
  useImperativeHandle(ref, () => ({ getParams: () => p, resultSummary: summary }))

  const report = [
    `EXPERIMENT: ${exp.title}`, `Date: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    '', 'AIM', exp.aim, '', 'APPARATUS', exp.apparatus.join(', ') + ' (ECE Virtual Lab)', '', 'THEORY', exp.theory,
    '', 'PROCEDURE', ...exp.procedure.map((x, i) => `  ${i + 1}. ${x}`),
    '', `DESIGN (${exp.file})`, p.design.trimEnd(), '', `TESTBENCH (${tbName})`, p.tb.trimEnd(),
    '', 'SIMULATION OUTPUT', ...(res && !stale ? lines.map(l => `  ${l}`) : ['  (Run the simulation to record the output.)']),
    '', 'SYNTHESIS RESULTS', ...(S ? [`  Target technology : ${TECHS[S.tech].name} (${TECHS[S.tech].vdd} V)`, `  Clock target      : ${S.clock} MHz (period ${(1000 / S.clock).toFixed(2)} ns)`, `  Cell count        : ${S.count}`, `  Area              : ${S.area.toFixed(1)} µm²`, `  Power (estimate)  : ${S.power.toFixed(3)} mW`, `  Worst delay       : ${S.crit.toFixed(2)} ns (${S.path.from} → ${S.path.to})`, `  Max frequency     : ${S.fmax.toFixed(0)} MHz`, `  Slack             : ${S.slack.toFixed(2)} ns ${S.slack >= 0 ? '(met)' : '(VIOLATED)'}`, '  Cells:', ...S.cells.map(c => `    ${c.cell.padEnd(5)} ×${String(c.n).padStart(4)}   ${c.area.toFixed(1)} µm²`)] : ['  (Fix the design to synthesize it.)']),
    '', 'EXPECTED', ...exp.observe.map(o => `  • ${o}`),
    '', 'RESULT', allDone ? `The ${modName} design was simulated and verified with its self-checking testbench (${pass} checks passed) and synthesized to ${S?.count} standard cells.` : 'The experiment is incomplete; see the checklist.',
  ].join('\n')

  /* ── panels ── */
  const ql = q.trim().toLowerCase()
  const library = (
    <aside className="cw-lib dl-lib hd-lib">
      <div className="cw-panel-h dl-panel-h"><span>Components Library</span><button onClick={() => setLibOpen(false)} title="Hide the library"><X size={15} /></button></div>
      <label className="cw-search"><Search size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search components…" /></label>
      <div className="cw-lib-list">
        {LIB.map(c => {
          const items = c.items.filter(it => !ql || it.name.toLowerCase().includes(ql) || it.desc.toLowerCase().includes(ql))
          if (!items.length) return null
          const open = ql ? true : !closed[c.id]
          return (
            <div key={c.id} className="cw-cat">
              <button className="cw-cat-h" onClick={() => setClosed(x => ({ ...x, [c.id]: open }))} aria-expanded={open}><span>{c.name}</span>{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
              {open && (
                <div className="dl-tiles">
                  {items.map(it => {
                    const used = it.mod ? new RegExp(`\\bmodule\\s+${it.mod}\\b`).test(p.design) : false
                    return <button key={it.id} className={`dl-tile hd-tile ${used ? 'is-used' : ''} ${pick?.id === it.id ? 'is-sel' : ''}`} style={{ ['--c' as string]: c.color }} onClick={() => setPick(it)} title={it.desc}><span className="eb-ti">{it.glyph}</span><span>{it.name}</span></button>
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="hd-langsw" role="radiogroup" aria-label="Language">
        <button role="radio" aria-checked={lang === 'verilog'} className={lang === 'verilog' ? 'is-on' : ''} onClick={() => setLang('verilog')}>Verilog</button>
        <button role="radio" aria-checked={lang === 'vhdl'} className={lang === 'vhdl' ? 'is-on' : ''} onClick={() => setLang('vhdl')}>VHDL</button>
      </div>
    </aside>
  )

  const preview = pick && (
    <div className="hd-pick" onClick={e => e.stopPropagation()}>
      <div className="iot-insp-h"><b>{pick.name}</b><small>{pick.mod ? `module ${pick.mod}` : 'testbench snippet'}</small><button onClick={() => setPick(null)} aria-label="Close"><X size={14} /></button></div>
      <p className="cw-desc">{pick.desc}</p>
      <pre className="hd-snip">{vhl(pick.code.replace(/^\n/, ''))}</pre>
      <div className="hd-pick-a">
        <button className="cl-btn cl-btn-sm cl-btn-primary" onClick={() => { insert(pick); setPick(null) }}><Plus size={13} /> {pick.mod ? 'Add to design' : 'Insert into testbench'}</button>
        <button className="cl-btn cl-btn-sm" onClick={() => copy('snip', pick.code.trim())}>{copied === 'snip' ? <CheckCircle2 size={13} /> : <Copy size={13} />} Copy</button>
      </div>
      {pick.mod && <p className="cm-muted"><Info size={12} /> The module is added after your design. Instantiate it inside {exp.module} to use it.</p>}
    </div>
  )

  const circuit = (
    <div className="cw-canvas hd-circp">
      <div className="cw-canvas-h">
        <b><i className={`eb-dot ${res && !stale ? 'is-on' : ''}`} />Circuit View – {exp.short.replace(/\s*\(.*\)$/, '')} (RTL)</b>
        <div className="cw-toolbar" role="toolbar" aria-label="View tools">
          <button className="cw-tool is-on" title="Select"><MousePointer2 size={15} /></button>
          <i />
          <button className="cw-tool" onClick={undo} disabled={!hist.undo.length} title="Undo code change"><Undo2 size={15} /></button>
          <button className="cw-tool" onClick={redo} disabled={!hist.redo.length} title="Redo"><Redo2 size={15} /></button>
          <i />
          <button className="cw-tool" onClick={() => setZoom(z => Math.min(2.5, z * 1.25))} title="Zoom in"><ZoomIn size={15} /></button>
          <button className="cw-tool" onClick={() => setZoom(z => Math.max(0.6, z / 1.25))} title="Zoom out"><ZoomOut size={15} /></button>
          <button className="cw-tool" onClick={() => setZoom(1)} title="Fit"><Scan size={15} /></button>
        </div>
        {!libOpen && <button className="cl-btn cl-btn-sm" onClick={() => setLibOpen(true)}><LayoutGrid size={13} /> Components</button>}
      </div>
      <div className="hd-stage" onClick={() => setPick(null)}>
        {parsed.mod ? <CircuitView exp={exp} ports={parsed.mod.ports} insts={parsed.mod.insts} values={portValue} unknown={pt => (res && !stale ? xAt(dutTrace(pt), cursor) : 0)} zoom={zoom} /> : <div className="cw-none">{parsed.err ? `Cannot draw the circuit: ${parsed.err.msg} (line ${parsed.err.line})` : 'Write a module to see its block diagram.'}</div>}
        {preview}
        {res && !stale && <span className="hd-stage-t">Values at {cursor} ns</span>}
      </div>
      <div className="iot-runbar hd-runbar">
        <button className="cl-btn iot-run" onClick={run}><Play size={15} fill="currentColor" /> Run Simulation</button>
        <button className="cl-btn" onClick={compile}><Hammer size={14} /> Compile</button>
        <button className="cl-btn" onClick={reset} title="Restore the experiment's design and testbench"><RotateCcw size={14} /> Reset</button>
        <button className="cl-btn" onClick={() => download(exp.file, p.design)}><Download size={14} /> Download</button>
      </div>
    </div>
  )

  const consoleMsg = compiled && compiled.code === code ? (
    <div className={`hd-msg ${compiled.err ? 'is-err' : compiled.warns.length ? 'is-warn' : 'is-ok'}`}>
      {compiled.err ? <><AlertTriangle size={14} /><span><b>{compiled.err.file ? tbName : exp.file}{compiled.err.line ? `:${compiled.err.line}` : ''}</b> {compiled.err.msg}</span></>
        : <><CheckCircle2 size={14} /><span>Compiled {compiled.mods} module{compiled.mods > 1 ? 's' : ''}: 0 errors, {compiled.warns.length} warning{compiled.warns.length === 1 ? '' : 's'}{compiled.warns.length ? ` — ${compiled.warns[0]}` : ''}</span></>}
    </div>
  ) : sim?.err && !stale ? <div className="hd-msg is-err"><AlertTriangle size={14} /><span><b>{sim.err.file ? tbName : exp.file}{sim.err.line ? `:${sim.err.line}` : ''}</b> {sim.err.msg}</span></div> : null

  const codePanel = (h: number | string, onlyFile?: 0 | 1) => {
    const f = onlyFile ?? file
    const vh = lang === 'vhdl' && f === 0
    return (
      <div className="iot-panel hd-codep">
        <div className="iot-panel-h">
          {onlyFile === undefined ? (
            <div className="hd-ftabs" role="tablist">
              <button role="tab" aria-selected={file === 0} className={file === 0 ? 'is-on' : ''} onClick={() => setFile(0)}>{lang === 'vhdl' ? exp.file.replace(/\.v$/, '.vhd') : exp.file}</button>
              <button role="tab" aria-selected={file === 1} className={file === 1 ? 'is-on' : ''} onClick={() => setFile(1)}>{tbName}</button>
            </div>
          ) : <b>{f === 0 ? exp.file : tbName}</b>}
          <select className="hd-lang" value={lang} onChange={e => setLang(e.target.value as 'verilog' | 'vhdl')} aria-label="Language"><option value="verilog">Verilog</option><option value="vhdl">VHDL (reference)</option></select>
          <button className="cw-tool" onClick={() => copy('code', vh ? exp.vhdl : f === 0 ? p.design : p.tb)} title="Copy">{copied === 'code' ? <CheckCircle2 size={14} /> : <Copy size={14} />}</button>
          <button className="cw-tool" onClick={() => (vh ? download(exp.file.replace(/\.v$/, '.vhd'), exp.vhdl) : download(f === 0 ? exp.file : tbName, f === 0 ? p.design : p.tb))} title="Download"><Download size={14} /></button>
        </div>
        {vh ? (
          <>
            <div className="hd-vhdl-note"><Info size={12} /> VHDL equivalent of the experiment design (read-only). The simulator runs the Verilog file.</div>
            <CodeEditor key="vhd" value={exp.vhdl} onChange={() => undefined} height={h} hl={vhdlHl} label="VHDL reference code" readOnly />
          </>
        ) : <CodeEditor key={`f${f}`} value={f === 0 ? p.design : p.tb} onChange={v => setCode(f, v)} errLine={errLine(f)} height={h} hl={vhl} label={f === 0 ? 'Verilog design code' : 'Verilog testbench code'} edRef={edRef} />}
        {consoleMsg}
      </div>
    )
  }

  const zoomWave = (dir: 1 | -1) => {
    const i = SCALES.indexOf(scale), ni = Math.max(0, Math.min(SCALES.length - 1, i - dir))
    const ns = SCALES[ni]
    setScale(ns); setT0(t => Math.max(0, Math.min(Math.max(0, (res?.end || 0) - ns * 10), Math.round(cursor - ns * 5))) || 0)
  }
  const wavePanel = (h?: number) => (
    <div className="iot-panel hd-wavep">
      <div className="iot-panel-h"><b><Activity size={14} /> Simulation Waveform</b>
        <label className="hd-sel"><span>Radix</span><select value={radix} onChange={e => setRadix(e.target.value as Radix)}><option value="hex">Hex</option><option value="dec">Decimal</option><option value="bin">Binary</option></select></label>
        <label className="hd-sel"><span>Time scale</span><select value={scale} onChange={e => { setScale(+e.target.value); setT0(0) }}>{SCALES.map(s => <option key={s} value={s}>{s >= 1000 ? `${s / 1000} µs` : `${s} ns`}/div</option>)}</select></label>
        <div className="cw-toolbar">
          <button className="cw-tool" onClick={() => zoomWave(1)} title="Zoom in" disabled={!res}><ZoomIn size={14} /></button>
          <button className="cw-tool" onClick={() => zoomWave(-1)} title="Zoom out" disabled={!res}><ZoomOut size={14} /></button>
          <button className="cw-tool" onClick={() => { if (res) { setScale(SCALES.find(s => s * 10 >= res.end) || 5000); setT0(0) } }} title="Fit" disabled={!res}><Scan size={14} /></button>
        </div>
      </div>
      <LabIssues issues={issues} />
      {res && waveRows.length ? (
        <>
          <Waveform rows={waveRows} end={res.end} cursor={cursor} setCursor={setCursor} radix={radix} scale={scale} t0={t0} height={h} />
          {res.end > scale * 10 && <input className="hd-pan" type="range" min={0} max={Math.max(0, res.end - scale * 10)} step={scale / 5} value={t0} onChange={e => setT0(+e.target.value)} aria-label="Scroll the waveform in time" />}
          {stale && <div className="hd-stale"><Info size={12} /> The code changed after this run: press Run Simulation again.</div>}
        </>
      ) : <div className="cw-none">{sim?.err ? 'The simulation stopped with an error (see the code panel).' : 'Press Run Simulation to see the waveforms. Click on the waveform to move the cursor.'}</div>}
    </div>
  )

  const techSel = (
    <div className="iot-form hd-synth-f">
      <label className="iot-half"><span>Target technology</span><select value={p.tech} onChange={e => change({ ...p, tech: e.target.value as Tech })}>{(Object.keys(TECHS) as Tech[]).map(t => <option key={t} value={t}>{TECHS[t].name}</option>)}</select></label>
      <label className="iot-half"><span>Clock target (MHz)</span><input type="number" min={1} max={5000} value={p.clock} onChange={e => change({ ...p, clock: Math.max(1, Math.min(5000, +e.target.value || 1)) }, true)} /></label>
      <label className="hd-late" title="Registers that miss the clock period turn to X in the simulation"><input type="checkbox" checked={!p.ideal} onChange={e => change({ ...p, ideal: !e.target.checked }, true)} /> Show timing violations in the waveform</label>
    </div>
  )
  const synthRows = S ? [
    ['Cell Count', String(S.count)],
    ['Area', `${fmtNum(S.area, 1)} µm²`],
    ['Power (Est.)', `${S.power < 0.01 ? (S.power * 1000).toFixed(1) + ' µW' : S.power.toFixed(3) + ' mW'}`],
    ['Timing (Worst)', `${S.crit.toFixed(2)} ns`],
    ['Max Frequency', `${S.fmax >= 1000 ? (S.fmax / 1000).toFixed(2) + ' GHz' : S.fmax.toFixed(0) + ' MHz'}`],
  ] : []
  const synthPanel = (
    <div className="iot-panel hd-synthp">
      <div className="iot-panel-h"><b><Cpu size={14} /> Synthesis (VLSI) Results</b><button className="cl-btn cl-btn-sm" onClick={() => setTab('synthesis')}>Details</button></div>
      {techSel}
      {S ? (
        <>
          <table className="hd-kv"><tbody>{synthRows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
            <tr><th>Slack @ {p.clock} MHz</th><td className={S.slack >= 0 ? 'is-ok' : 'is-bad'}>{S.slack >= 0 ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />} {S.slack.toFixed(2)} ns</td></tr></tbody></table>
          {S.latches.length > 0 && <div className="hd-msg is-warn"><AlertTriangle size={13} /><span>Latch inferred: {S.latches.join(', ')}</span></div>}
        </>
      ) : <div className="hd-msg is-err"><AlertTriangle size={13} /><span>{synth.err?.msg || 'Cannot synthesize'}</span></div>}
    </div>
  )
  const outPanel = (h: number | string) => (
    <div className="iot-panel hd-outp">
      <div className="iot-panel-h"><b><Terminal size={14} /> Testbench Output</b>
        {res && !stale && <span className={`hd-pill ${fail ? 'is-bad' : 'is-ok'}`}>{fail ? `${fail} failed` : `${pass} passed`}</span>}
        <button className="cw-tool" onClick={() => download(`${slug}_sim.log`, lines.join('\n'))} disabled={!res} title="Save the log"><Download size={14} /></button></div>
      <div className="hd-out" style={{ height: h }}>
        {sim?.err ? <div className="is-fail">ERROR: {sim.err.msg}{sim.err.line ? ` (${sim.err.file ? tbName : exp.file} line ${sim.err.line})` : ''}</div>
          : res ? (
            <>
              {res.finished && !fail && <div className="is-head"><CheckCircle2 size={14} /> Simulation Completed Successfully!</div>}
              {lines.map((l, i) => <div key={i} className={/\bFAIL/.test(l) || /^ERROR|^FATAL/.test(l) ? 'is-fail' : /All test cases passed/.test(l) ? 'is-sum' : /\bPASS\b/.test(l) ? 'is-pass' : /^INFO/.test(l) ? 'is-info' : ''}>{l}</div>)}
              {!lines.length && <div className="is-info">(The testbench printed nothing: add $display statements.)</div>}
              <div className="is-dim">{res.limited ? `Stopped at the ${res.end} ns time limit (no $finish).` : `$finish at ${res.end} ns`} · {sim!.ms.toFixed(0)} ms</div>
            </>
          ) : <div className="is-dim">Run the simulation: $display output from the testbench appears here.</div>}
      </div>
    </div>
  )
  const chartPanel = (
    <div className="iot-panel hd-chartp">
      <div className="iot-panel-h"><b><Gauge size={14} /> Area &amp; Power</b>
        <div className="hd-seg" role="radiogroup" aria-label="Metric"><button role="radio" aria-checked={metric === 'area'} className={metric === 'area' ? 'is-on' : ''} onClick={() => setMetric('area')}>Area</button><button role="radio" aria-checked={metric === 'power'} className={metric === 'power' ? 'is-on' : ''} onClick={() => setMetric('power')}>Power</button></div></div>
      {S ? <><Bars s={S} metric={metric} /><p className="hd-foot">{metric === 'area' ? `Total ${fmtNum(S.area, 1)} µm² · ${TECHS[p.tech].name}` : `Total ${(S.power * 1000).toFixed(1)} µW at ${p.clock} MHz (incl. ${(S.leak * 1000).toFixed(2)} µW leakage)`}</p></> : <div className="cw-none">Fix the design to see the chart.</div>}
    </div>
  )
  const resultPanel = (
    <div className="iot-panel iot-result">
      <div className="iot-panel-h"><b>Experiment Result</b></div>
      <div className={`iot-verdict ${allDone ? 'is-ok' : ''}`}>{allDone ? <><CheckCircle2 size={22} /> Simulation &amp; Synthesis Successful!</> : errNow ? <><AlertTriangle size={18} /> Fix the error and run again</> : res ? <><Activity size={18} /> In progress…</> : <><Circle size={18} /> Not run yet</>}</div>
      <ul className="iot-goals">{G.map(g => <li key={g.text} className={g.done ? 'is-done' : ''}>{g.done ? <CheckCircle2 size={15} /> : <Circle size={15} />}{g.text}</li>)}</ul>
    </div>
  )

  /* ── synthesis & layout tabs ── */
  const synthTab = (
    <div className="hd-tabpage">
      <div className="hd-row2">
        <div className="iot-panel">
          <div className="iot-panel-h"><b><Cpu size={14} /> Synthesis settings</b></div>
          {techSel}
          {S && <div className="iot-tiles hd-tiles">
            {[['Cells', String(S.count), Layers, '#38bdf8'], ['Area', `${fmtNum(S.area, 1)} µm²`, Ruler, '#fbbf24'], ['Power', `${(S.power * 1000).toFixed(1)} µW`, Zap, '#f472b6'], ['Worst delay', `${S.crit.toFixed(2)} ns`, Timer, '#a78bfa'], ['Max freq.', `${S.fmax.toFixed(0)} MHz`, Gauge, '#4ade80'], ['Flip-flops', String(S.regs), Rows3, '#22d3ee']].map(([l, v, I, c]) => { const Ic = I as typeof Cpu; return <div key={l as string} className="iot-tile" style={{ ['--c' as string]: c as string }}><Ic size={22} /><span><small>{l as string}</small><b>{v as string}</b></span></div> })}
          </div>}
          {S && (
            <div className={`hd-path ${S.slack >= 0 ? 'is-ok' : 'is-bad'}`}>
              <b>Critical path ({S.path.what}):</b> {S.path.from} → {S.path.to} = {S.crit.toFixed(2)} ns.
              {' '}Clock period at {p.clock} MHz is {(1000 / p.clock).toFixed(2)} ns, so the slack is <b>{S.slack.toFixed(2)} ns</b> — timing {S.slack >= 0 ? 'met' : 'VIOLATED: lower the clock, use a faster node or pipeline the logic'}.
            </div>
          )}
          {S && (S.latches.length > 0 || S.notes.length > 0) && <ul className="hd-notes">{S.latches.map(l => <li key={l} className="is-warn"><AlertTriangle size={13} /> Latch inferred for <code>{l}</code>: give it a value in every branch (or a default) of the always @(*) block.</li>)}{S.notes.map(n => <li key={n}><Info size={13} /> {n}</li>)}</ul>}
          {!S && <div className="hd-msg is-err"><AlertTriangle size={13} /><span>{synth.err?.msg}</span></div>}
        </div>
        <div className="iot-panel">
          <div className="iot-panel-h"><b><Gauge size={14} /> Area &amp; Power by cell</b><div className="hd-seg"><button className={metric === 'area' ? 'is-on' : ''} onClick={() => setMetric('area')}>Area</button><button className={metric === 'power' ? 'is-on' : ''} onClick={() => setMetric('power')}>Power</button></div></div>
          {S && <Bars s={S} metric={metric} />}
        </div>
      </div>
      {S && (
        <div className="hd-row2">
          <div className="iot-panel">
            <div className="iot-panel-h"><b>Cell report</b><span className="cm-muted">{TECHS[S.tech].name} standard cells</span></div>
            <table className="er-table hd-table"><thead><tr><th>Cell</th><th>Function</th><th>Count</th><th>Area (µm²)</th><th>Power (µW)</th></tr></thead>
              <tbody>{S.cells.map(c => <tr key={c.cell}><td><code>{c.cell}</code></td><td>{CELLS[c.cell].name}</td><td>{c.n}</td><td>{c.area.toFixed(1)}</td><td>{c.power.toFixed(2)}</td></tr>)}
                <tr className="is-total"><td colSpan={2}>Total</td><td>{S.count}</td><td>{S.area.toFixed(1)}</td><td>{(S.power * 1000).toFixed(2)}</td></tr></tbody></table>
          </div>
          <div className="iot-panel">
            <div className="iot-panel-h"><b>Technology comparison</b><span className="cm-muted">same design, {p.clock} MHz</span></div>
            <table className="er-table hd-table"><thead><tr><th>Node</th><th>VDD</th><th>Area (µm²)</th><th>Power (µW)</th><th>Delay (ns)</th><th>fmax (MHz)</th><th>Timing</th></tr></thead>
              <tbody>{techCompare.map((t, i) => t && <tr key={i} className={t.tech === p.tech ? 'is-sel' : ''}><td>{TECHS[t.tech].name}</td><td>{TECHS[t.tech].vdd} V</td><td>{t.area.toFixed(1)}</td><td>{(t.power * 1000).toFixed(1)}</td><td>{t.crit.toFixed(2)}</td><td>{t.fmax.toFixed(0)}</td><td className={t.slack >= 0 ? 'is-ok' : 'is-bad'}>{t.slack >= 0 ? 'met' : 'violated'}</td></tr>)}</tbody></table>
            <p className="cm-muted"><Info size={12} /> Estimates from a generic standard-cell model (cells counted from your RTL, 35 % switching activity), not a sign-off tool. Use them to compare designs and nodes.</p>
          </div>
        </div>
      )}
    </div>
  )
  const fp = S ? fpStats(S) : null
  const flow = [
    { k: 'RTL design', d: `${exp.file}: module ${modName}`, ok: !!parsed.mod },
    { k: 'Functional simulation', d: verified ? `${pass} checks passed` : 'run the testbench', ok: verified },
    { k: 'Logic synthesis', d: S ? `${S.count} cells, ${TECHS[S.tech].name}` : '—', ok: compileOk && !!S },
    { k: 'Static timing analysis', d: S ? `slack ${S.slack.toFixed(2)} ns @ ${p.clock} MHz` : '—', ok: compileOk && timingMet },
    { k: 'Floorplan', d: fp ? `die ${fp.dieW.toFixed(0)} × ${fp.dieH.toFixed(0)} µm, 70 % utilisation` : '—', ok: compileOk && !!S },
    { k: 'Placement', d: fp ? `${S!.count} cells in ${fp.rows} rows` : '—', ok: compileOk && !!S },
    { k: 'Clock tree synthesis', d: S && S.regs ? `clock to ${S.regs} flip-flops` : 'no flip-flops (combinational)', ok: compileOk && !!S },
    { k: 'Routing & sign-off (DRC/LVS)', d: 'done by the foundry tools, not simulated here', ok: false },
    { k: 'GDSII tape-out', d: 'final layout file sent to the foundry', ok: false },
  ]
  const layoutTab = (
    <div className="hd-tabpage">
      <div className="hd-row2 hd-row-fp">
        <div className="iot-panel">
          <div className="iot-panel-h"><b><Grid3x3 size={14} /> Floorplan – {modName}</b><span className="cm-muted">{S ? TECHS[S.tech].name : ''}</span></div>
          {S ? <>
            <Floorplan s={S} />
            <div className="hd-legend">{[['Logic gates', '#38bdf8'], ['Multiplexers', '#a78bfa'], ['Adders', '#fbbf24'], ['Flip-flops', '#4ade80']].map(([l, c]) => <span key={l}><i style={{ background: c }} />{l}</span>)}<span><i className="is-pin" />I/O pins</span></div>
          </> : <div className="cw-none">Fix the design to see the floorplan.</div>}
        </div>
        <div className="iot-panel">
          <div className="iot-panel-h"><b><Layers size={14} /> ASIC design flow</b></div>
          <ol className="hd-flow">{flow.map((f, i) => <li key={f.k} className={f.ok ? 'is-done' : ''}><span>{f.ok ? <CheckCircle2 size={15} /> : <i>{i + 1}</i>}</span><div><b>{f.k}</b><small>{f.d}</small></div></li>)}</ol>
          {fp && S && <table className="hd-kv"><tbody>
            <tr><th>Core area</th><td>{fp.core.toFixed(0)} µm²</td></tr><tr><th>Die size</th><td>{fp.dieW.toFixed(1)} × {fp.dieH.toFixed(1)} µm</td></tr>
            <tr><th>Cell rows</th><td>{fp.rows} (row height {TECHS[S.tech].row} µm)</td></tr><tr><th>Utilisation</th><td>70 %</td></tr></tbody></table>}
          <p className="cm-muted"><Info size={12} /> An illustrative placement built from the synthesis cell counts; the real layout comes from place-and-route tools.</p>
        </div>
      </div>
    </div>
  )

  return (
    <div className={`cl cm cw dl iot hd ${full ? 'is-full' : ''}`}>
      <div className="cl-head">
        <div className="cl-title">{icon}<h3>{title}</h3><span className={`cl-live ${res && !stale ? 'is-on' : ''} ${errNow ? 'is-err' : ''}`}><i />{status}</span></div>
        <div className="cl-actions">{actions}<button className="cl-btn cl-btn-icon" onClick={() => setFull(f => !f)} title="Full screen">{full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button></div>
      </div>
      <div className="cw-body">
        <div className="cw-top">
          <div className="cw-expmenu" ref={menuRef}>
            <button className="cw-expbtn" onClick={() => setMenu(m => !m)} aria-expanded={menu}>Experiments <small>{HDL_EXPERIMENTS.length}</small><ChevronDown size={15} /></button>
            {menu && <div className="cw-menu" role="menu">{HDL_EXPERIMENTS.map(e => <button key={e.id} role="menuitem" className={e.id === exp.id ? 'is-on' : ''} onClick={() => { setMenu(false); if (e.id !== exp.id) onPick?.(e.id) }}><b>{e.title}</b><span>{e.level} · {e.minutes} min</span></button>)}</div>}
          </div>
          <div className="cw-chips">{HDL_EXPERIMENTS.map(e => <button key={e.id} className={`cw-chip ${e.id === exp.id ? 'is-on' : ''}`} onClick={() => e.id !== exp.id && onPick?.(e.id)} title={e.aim}>{e.short}</button>)}</div>
        </div>
        <div className="cm-tabs cw-tabs dl-tabs" role="tablist">
          {TABS.map(([t, l, Ic]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}><Ic size={15} />{l}</button>)}
        </div>

        {tab === 'design' && (
          <div className={`hd-grid ${libOpen ? '' : 'no-lib'}`}>
            {libOpen && library}
            {circuit}
            <div className="hd-code">{codePanel(300)}</div>
            <div className="hd-mid">{wavePanel(260)}{synthPanel}</div>
            <div className="iot-bottom hd-bottom">{outPanel(180)}{chartPanel}{resultPanel}</div>
          </div>
        )}
        {tab === 'theory' && (
          <div className="cm-pane"><div className="cm-doc">
            <h4>{exp.title}</h4><h5>Aim</h5><p>{exp.aim}</p><h5>Theory</h5><p>{exp.theory}</p>
            <h5>Verilog in brief</h5>
            <ul>
              <li><b>module … endmodule</b> describes a block; its ports are <code>input</code>, <code>output</code> (and <code>inout</code>), with widths such as <code>[3:0]</code>.</li>
              <li><b>wire</b> is a connection driven by <code>assign</code> or a module output; <b>reg</b> holds a value written inside an <code>always</code> or <code>initial</code> block.</li>
              <li><b>always @(*)</b> describes combinational logic (use blocking <code>=</code> and assign every output in every branch, or a latch is inferred).</li>
              <li><b>always @(posedge clk)</b> describes flip-flops (use non-blocking <code>&lt;=</code> so all registers update together).</li>
              <li>A <b>testbench</b> is a module without ports: it instantiates the design, drives the inputs with <code>#delays</code>, and checks the outputs with <code>$display</code>.</li>
            </ul>
            <h5>VHDL equivalent</h5>
            <pre className="hd-snip hd-snip-big">{vhdlHl(exp.vhdl)}</pre>
          </div></div>
        )}
        {tab === 'procedure' && (
          <div className="cm-pane"><div className="cm-doc">
            <h5>Apparatus</h5><p>{exp.apparatus.join(' · ')} — in the ECE Virtual Lab.</p>
            <h5>Procedure</h5><ol>{exp.procedure.map((x, i) => <li key={i}>{x}</li>)}</ol>
            <h5>Expected observations</h5><ul>{exp.observe.map((x, i) => <li key={i}>{x}</li>)}</ul>
            <h5>Checklist</h5><ul className="cm-check">{G.map(g => <li key={g.text}>{g.done ? <CheckCircle2 size={14} /> : <Circle size={14} />}{g.text}</li>)}</ul>
            <p className="cm-muted">Approx. {exp.minutes} min · {exp.level}</p>
          </div></div>
        )}
        {tab === 'testbench' && (
          <div className="hd-tabpage">
            <div className="hd-row2 hd-row-tb">
              <div className="hd-tbcol">
                {codePanel('calc(100vh - 560px)', 1)}
                <div className="iot-runbar hd-runbar"><button className="cl-btn iot-run" onClick={run}><Play size={15} fill="currentColor" /> Run Simulation</button><button className="cl-btn" onClick={compile}><Hammer size={14} /> Compile</button></div>
              </div>
              {outPanel('calc(100vh - 520px)')}
            </div>
            {wavePanel()}
          </div>
        )}
        {tab === 'synthesis' && synthTab}
        {tab === 'layout' && layoutTab}
        {tab === 'report' && (
          <div className="cm-pane"><div className="cm-doc">
            <div className="cm-report-h"><h5>Lab report</h5>
              <div><button className="cl-btn cl-btn-sm" onClick={() => copy('report', report)}>{copied === 'report' ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied === 'report' ? 'Copied' : 'Copy'}</button>
                <button className="cl-btn cl-btn-sm" onClick={() => download(`${slug}-report.txt`, report)}><Download size={14} /> Download</button></div>
            </div>
            <pre className="cm-report">{report}</pre>
            <p className="cm-muted">Use <b>Submit Experiment</b> above to submit the design, testbench and results to your faculty.</p>
          </div></div>
        )}
      </div>
      {toast && <div className="hd-toast" role="status"><Info size={14} /> {toast}</div>}
    </div>
  )
})
HdlLab.displayName = 'HdlLab'
export default HdlLab
