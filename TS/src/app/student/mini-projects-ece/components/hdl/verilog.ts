/* ECE Virtual Labs → VLSI / HDL Lab: a small Verilog-2001 subset that runs in the browser.
   lex → parse (modules, ports, wire/reg/integer, parameters, assign, always, initial, instances, gate primitives)
   → elaborate (flatten the hierarchy, compile every expression and statement into closures)
   → simulate (2-state, event driven: continuous assigns and combinational always blocks settle to a fixed point,
     edge-triggered blocks fire on posedge / negedge with non-blocking updates, testbench processes run as
     coroutines with #delays, @(event) and wait()). $display / $monitor / $time / $finish are supported.
   Unknown states: the run is repeated with other starting values for everything that was never set; a bit that differs
   between the runs is X. Registers that miss the clock period keep some old bits in those runs, so they become X too.
   The same elaboration also gives a synthesis estimate (cell counts → area, power, critical path). */

export class HdlError extends Error {
  line: number
  file: number
  constructor(msg: string, line = 0, file = 0) { super(msg); this.line = line; this.file = file }
}

/* ─────────────────────────── lexer ─────────────────────────── */

type Tok = { t: 'id' | 'num' | 'str' | 'op' | 'sys' | 'eof'; v: string; line: number; f: number; w?: number | null; val?: number; dc?: number; dec?: boolean }
const OPS3 = ['<<<', '>>>', '===', '!==']
const OPS2 = ['<=', '>=', '==', '!=', '&&', '||', '<<', '>>', '~&', '~|', '~^', '^~', '**', '+:', '-:']
const NUM = /^(\d[\d_]*)?\s*'\s*[sS]?([bBoOdDhH])\s*([0-9a-fA-FxXzZ?_]+)/

function lex(src: string, f: number): Tok[] {
  const out: Tok[] = []
  let i = 0, line = 1
  while (i < src.length) {
    const c = src[i]
    if (c === '\n') { line++; i++; continue }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue }
    if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; continue }
    if (src.startsWith('/*', i)) {
      const e = src.indexOf('*/', i + 2), end = e < 0 ? src.length : e + 2
      for (let j = i; j < end; j++) if (src[j] === '\n') line++
      i = end; continue
    }
    if (c === '`') { while (i < src.length && src[i] !== '\n') i++; continue } // `timescale, `include … (ignored)
    if (c === '"') {
      let j = i + 1, s = ''
      while (j < src.length && src[j] !== '"' && src[j] !== '\n') {
        if (src[j] === '\\' && j + 1 < src.length) { const n = src[j + 1]; s += n === 'n' ? '\n' : n === 't' ? '\t' : n; j += 2 } else s += src[j++]
      }
      if (src[j] !== '"') throw new HdlError('Unterminated string', line, f)
      out.push({ t: 'str', v: s, line, f }); i = j + 1; continue
    }
    if (/[0-9']/.test(c)) {
      const m = NUM.exec(src.slice(i, i + 120))
      if (m) {
        const base = { b: 2, o: 8, d: 10, h: 16 }[m[2].toLowerCase() as 'b' | 'o' | 'd' | 'h']
        const digits = m[3].replace(/_/g, '')
        const w = m[1] ? parseInt(m[1].replace(/_/g, ''), 10) : null
        let val = 0, dc = 0
        const bits = base === 2 ? 1 : base === 8 ? 3 : base === 16 ? 4 : 0
        if (bits) {
          for (const d of digits) {
            const isX = /[xXzZ?]/.test(d)
            val = val * 2 ** bits + (isX ? 0 : parseInt(d, base))
            dc = dc * 2 ** bits + (isX ? 2 ** bits - 1 : 0)
          }
        } else val = /[xXzZ?]/.test(digits) ? 0 : parseInt(digits, 10)
        if (w !== null && (w < 1 || w > 48)) throw new HdlError(`Number width ${w} is not supported (1–48 bits)`, line, f)
        if (w !== null) { val %= 2 ** w; dc %= 2 ** w }
        out.push({ t: 'num', v: m[0], line, f, w, val, dc })
        i += m[0].length; continue
      }
      const d = /^\d[\d_]*(\.\d+)?/.exec(src.slice(i, i + 40))
      if (d) { out.push({ t: 'num', v: d[0], line, f, w: null, val: parseFloat(d[0].replace(/_/g, '')), dc: 0, dec: true }); i += d[0].length; continue }
    }
    if (c === '$') {
      const m = /^\$[A-Za-z_]\w*/.exec(src.slice(i, i + 40))
      if (m) { out.push({ t: 'sys', v: m[0], line, f }); i += m[0].length; continue }
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][\w$]*/.exec(src.slice(i, i + 200))!
      out.push({ t: 'id', v: m[0], line, f }); i += m[0].length; continue
    }
    const o3 = src.slice(i, i + 3), o2 = src.slice(i, i + 2)
    if (OPS3.includes(o3)) { out.push({ t: 'op', v: o3, line, f }); i += 3; continue }
    if (OPS2.includes(o2)) { out.push({ t: 'op', v: o2, line, f }); i += 2; continue }
    if ('+-*/%&|^~!<>=?:;,.()[]{}#@'.includes(c)) { out.push({ t: 'op', v: c, line, f }); i++; continue }
    throw new HdlError(`Unexpected character '${c}'`, line, f)
  }
  out.push({ t: 'eof', v: '<end of file>', line, f })
  return out
}

/* ─────────────────────────── AST ─────────────────────────── */

export type Expr =
  | { k: 'num'; val: number; w: number; sized: boolean; dc: number; dec: boolean }
  | { k: 'str'; s: string }
  | { k: 'id'; n: string; line: number }
  | { k: 'bit'; n: string; i: Expr; line: number }
  | { k: 'part'; n: string; msb: Expr; lsb: Expr; line: number }
  | { k: 'cat'; parts: Expr[] }
  | { k: 'rep'; n: Expr; parts: Expr[] }
  | { k: 'un'; op: string; a: Expr }
  | { k: 'bin'; op: string; a: Expr; b: Expr }
  | { k: 'tern'; c: Expr; a: Expr; b: Expr }
  | { k: 'sys'; n: string; args: Expr[]; line: number }

export type Ev = { edge: 'pos' | 'neg' | 'any'; e: Expr }
export type Stmt =
  | { k: 'block'; body: Stmt[] }
  | { k: 'asg'; lhs: Expr; rhs: Expr; nb: boolean; line: number }
  | { k: 'if'; c: Expr; t: Stmt; e: Stmt | null }
  | { k: 'case'; kind: string; x: Expr; items: { m: Expr[] | null; s: Stmt }[]; line: number }
  | { k: 'for'; init: Stmt; c: Expr; step: Stmt; body: Stmt; line: number }
  | { k: 'while'; c: Expr; body: Stmt; line: number }
  | { k: 'repeat'; n: Expr; body: Stmt; line: number }
  | { k: 'forever'; body: Stmt; line: number }
  | { k: 'delay'; d: Expr; s: Stmt; line: number }
  | { k: 'event'; star: boolean; ev: Ev[]; s: Stmt; line: number }
  | { k: 'wait'; c: Expr; s: Stmt }
  | { k: 'sys'; n: string; args: Expr[]; line: number }
  | { k: 'nop' }

type Decl = { name: string; kind: 'wire' | 'reg' | 'integer'; dir?: 'input' | 'output' | 'inout'; msb: Expr | null; lsb: Expr | null; arr?: [Expr, Expr]; line: number; signed: boolean }
type Inst = { mod: string; name: string; params: { name?: string; e: Expr }[]; conns: { port?: string; e: Expr | null }[]; line: number }
export type Module = {
  name: string; file: number; line: number
  params: { name: string; e: Expr; local: boolean }[]
  ports: string[]
  decls: Map<string, Decl>
  order: string[]
  assigns: { lhs: Expr; rhs: Expr; line: number }[]
  always: { s: Stmt; line: number }[]
  initials: { s: Stmt; line: number }[]
  insts: Inst[]
  gates: { type: string; name: string; args: Expr[]; line: number }[]
  inits: { name: string; e: Expr; line: number }[]
}

const GATES = new Set(['and', 'or', 'nand', 'nor', 'xor', 'xnor', 'not', 'buf'])
const KEYWORDS = new Set(['module', 'endmodule', 'input', 'output', 'inout', 'wire', 'reg', 'logic', 'integer', 'parameter', 'localparam', 'assign', 'always', 'initial', 'begin', 'end',
  'if', 'else', 'case', 'casez', 'casex', 'endcase', 'default', 'for', 'while', 'repeat', 'forever', 'posedge', 'negedge', 'or', 'wait', 'function', 'task', 'generate', 'genvar', 'signed',
  'always_ff', 'always_comb', 'endfunction', 'endtask', 'endgenerate', ...GATES])

/* ─────────────────────────── parser ─────────────────────────── */

class Parser {
  i = 0
  constructor(public T: Tok[]) {}
  get p() { return this.T[this.i] }
  peek(n = 1) { return this.T[Math.min(this.i + n, this.T.length - 1)] }
  next() { return this.T[this.i++] }
  is(v: string) { const t = this.p; return (t.t === 'op' || t.t === 'id') && t.v === v }
  accept(v: string) { if (this.is(v)) { this.i++; return true } return false }
  err(msg: string, t = this.p): never { throw new HdlError(msg, t.line, t.f) }
  expect(v: string, what?: string) {
    if (!this.accept(v)) this.err(`Expected '${v}'${what ? ` ${what}` : ''} but found '${this.p.v}'`)
  }
  ident(what = 'a name') {
    const t = this.p
    if (t.t !== 'id' || KEYWORDS.has(t.v)) this.err(`Expected ${what} but found '${t.v}'`)
    this.i++
    return t.v
  }

  file(): Module[] {
    const mods: Module[] = []
    while (this.p.t !== 'eof') {
      if (!this.is('module')) this.err(`Expected 'module' but found '${this.p.v}'`)
      mods.push(this.module())
    }
    return mods
  }

  module(): Module {
    const start = this.next()
    const m: Module = { name: this.ident('the module name'), file: start.f, line: start.line, params: [], ports: [], decls: new Map(), order: [], assigns: [], always: [], initials: [], insts: [], gates: [], inits: [] }
    if (this.accept('#')) {
      this.expect('(')
      if (!this.is(')')) do {
        this.accept('parameter'); this.accept('integer'); this.skipRange()
        const n = this.ident('a parameter name'); this.expect('='); m.params.push({ name: n, e: this.expr(), local: false })
      } while (this.accept(','))
      this.expect(')')
    }
    if (this.accept('(')) {
      if (!this.is(')')) {
        if (this.is('input') || this.is('output') || this.is('inout')) {
          let dir: Decl['dir'] = 'input', kind: Decl['kind'] = 'wire', msb: Expr | null = null, lsb: Expr | null = null, signed = false
          do {
            if (this.is('input') || this.is('output') || this.is('inout')) {
              dir = this.next().v as Decl['dir']; kind = 'wire'; msb = lsb = null; signed = false
              if (this.accept('reg') || this.accept('logic')) kind = 'reg'; else if (this.accept('integer')) kind = 'integer'; else this.accept('wire')
              if (this.accept('signed')) signed = true
              if (this.is('[')) [msb, lsb] = this.range()
            }
            const t = this.p, n = this.ident('a port name')
            if (m.decls.has(n)) this.err(`Port '${n}' is declared twice`, t)
            m.decls.set(n, { name: n, kind, dir, msb, lsb, line: t.line, signed }); m.ports.push(n); m.order.push(n)
          } while (this.accept(','))
        } else {
          do { m.ports.push(this.ident('a port name')) } while (this.accept(','))
        }
      }
      this.expect(')')
    }
    this.expect(';', 'after the port list')
    while (!this.accept('endmodule')) {
      if (this.p.t === 'eof') this.err(`Missing 'endmodule' for module '${m.name}'`)
      this.item(m)
    }
    for (const p of m.ports) if (!m.decls.has(p)) throw new HdlError(`Port '${p}' of module '${m.name}' has no input/output declaration`, m.line, m.file)
    return m
  }

  skipRange() { if (this.is('[')) this.range() }
  range(): [Expr, Expr] { this.expect('['); const a = this.expr(); this.expect(':'); const b = this.expr(); this.expect(']'); return [a, b] }

  declare(m: Module, d: Decl) {
    const old = m.decls.get(d.name)
    if (old) {
      // `output q; reg q;` or `input [3:0] a;` after a non-ANSI port list
      if (old.dir && d.dir) throw new HdlError(`'${d.name}' is declared twice`, d.line, m.file)
      if (!old.dir && !d.dir) throw new HdlError(`'${d.name}' is declared twice`, d.line, m.file)
      old.dir = old.dir || d.dir
      if (d.kind !== 'wire') old.kind = d.kind
      if (d.msb) { old.msb = d.msb; old.lsb = d.lsb }
      old.signed = old.signed || d.signed
      return
    }
    if (d.dir && !m.ports.includes(d.name)) throw new HdlError(`'${d.name}' is declared as ${d.dir} but is not in the port list`, d.line, m.file)
    m.decls.set(d.name, d); m.order.push(d.name)
  }

  item(m: Module) {
    const t = this.p
    const v = t.v
    if (t.t === 'id' && (v === 'input' || v === 'output' || v === 'inout' || v === 'wire' || v === 'reg' || v === 'logic' || v === 'integer')) {
      this.i++
      let dir: Decl['dir'] | undefined, kind: Decl['kind'] = v === 'reg' || v === 'logic' ? 'reg' : v === 'integer' ? 'integer' : 'wire'
      if (v === 'input' || v === 'output' || v === 'inout') { dir = v; if (this.accept('reg') || this.accept('logic')) kind = 'reg'; else this.accept('wire') }
      const signed = this.accept('signed')
      let msb: Expr | null = null, lsb: Expr | null = null
      if (this.is('[')) [msb, lsb] = this.range()
      do {
        const nt = this.p, n = this.ident('a signal name')
        const d: Decl = { name: n, kind, dir, msb, lsb, line: nt.line, signed: signed || kind === 'integer' }
        if (this.is('[')) { if (dir) this.err('Ports cannot be memories'); d.arr = this.range() }
        this.declare(m, d)
        if (this.accept('=')) {
          const e = this.expr()
          if (kind === 'wire') m.assigns.push({ lhs: { k: 'id', n, line: nt.line }, rhs: e, line: nt.line })
          else m.inits.push({ name: n, e, line: nt.line })
        }
      } while (this.accept(','))
      this.expect(';')
      return
    }
    if (v === 'parameter' || v === 'localparam') {
      this.i++; this.accept('integer'); this.skipRange()
      do { const n = this.ident('a parameter name'); this.expect('='); m.params.push({ name: n, e: this.expr(), local: v === 'localparam' }) } while (this.accept(','))
      this.expect(';'); return
    }
    if (v === 'genvar') { this.i++; do this.ident(); while (this.accept(',')); this.expect(';'); return }
    if (v === 'assign') {
      this.i++
      do { const lt = this.p, lhs = this.primary(); this.expect('=', 'in assign'); m.assigns.push({ lhs, rhs: this.expr(), line: lt.line }) } while (this.accept(','))
      this.expect(';'); return
    }
    if (v === 'always' || v === 'always_ff' || v === 'always_comb') {
      this.i++
      const s = v === 'always_comb' ? { k: 'event' as const, star: true, ev: [], s: this.stmt(), line: t.line } : this.stmt()
      m.always.push({ s, line: t.line }); return
    }
    if (v === 'initial') { this.i++; m.initials.push({ s: this.stmt(), line: t.line }); return }
    if (GATES.has(v)) {
      this.i++
      if (this.accept('#')) this.delayValue()
      do {
        let name = ''
        if (this.p.t === 'id' && !KEYWORDS.has(this.p.v)) name = this.next().v
        this.expect('(')
        const args: Expr[] = []
        do args.push(this.expr()); while (this.accept(','))
        this.expect(')')
        if (args.length < 2 || ((v === 'not' || v === 'buf') ? args.length !== 2 : args.length < 3)) this.err(`Gate '${v}' needs ${v === 'not' || v === 'buf' ? '(out, in)' : '(out, in1, in2, …)'}`, t)
        m.gates.push({ type: v, name, args, line: t.line })
      } while (this.accept(','))
      this.expect(';'); return
    }
    if (v === 'function' || v === 'task' || v === 'generate') this.err(`'${v}' is not supported by this simulator: write the logic with assign / always blocks or a separate module`)
    if (t.t === 'id' && !KEYWORDS.has(v)) {
      // module instantiation
      this.i++
      const params: Inst['params'] = []
      if (this.accept('#')) {
        this.expect('(')
        if (!this.is(')')) do {
          if (this.accept('.')) { const n = this.ident(); this.expect('('); params.push({ name: n, e: this.expr() }); this.expect(')') } else params.push({ e: this.expr() })
        } while (this.accept(','))
        this.expect(')')
      }
      do {
        const nt = this.p, name = this.ident('an instance name')
        this.expect('(', `after instance '${name}'`)
        const conns: Inst['conns'] = []
        if (!this.is(')')) do {
          if (this.accept('.')) { const port = this.ident('a port name'); this.expect('('); conns.push({ port, e: this.is(')') ? null : this.expr() }); this.expect(')') } else conns.push({ e: this.expr() })
        } while (this.accept(','))
        this.expect(')')
        m.insts.push({ mod: v, name, params, conns, line: nt.line })
      } while (this.accept(','))
      this.expect(';', 'after the instance'); return
    }
    this.err(`Unexpected '${v}' in module '${m.name}'`)
  }

  delayValue(): Expr {
    if (this.accept('(')) { const e = this.expr(); this.expect(')'); return e }
    const t = this.p
    if (t.t === 'num') { this.i++; return numExpr(t) }
    if (t.t === 'id') { this.i++; return { k: 'id', n: t.v, line: t.line } }
    return this.err(`Expected a delay value after '#'`)
  }

  stmtOrNull(): Stmt { if (this.accept(';')) return { k: 'nop' }; return this.stmt() }

  stmt(): Stmt {
    const t = this.p, v = t.v
    if (t.t === 'op' && v === ';') { this.i++; return { k: 'nop' } }
    if (t.t === 'id') {
      if (v === 'begin') {
        this.i++
        if (this.accept(':')) this.ident()
        const body: Stmt[] = []
        while (!this.accept('end')) {
          if (this.p.t === 'eof' || this.is('endmodule')) this.err(`Missing 'end' for the 'begin' on line ${t.line}`, t)
          if (this.is('integer') || this.is('reg')) this.err('Declare variables at module level, not inside begin … end')
          body.push(this.stmt())
        }
        return { k: 'block', body }
      }
      if (v === 'if') {
        this.i++; this.expect('('); const c = this.expr(); this.expect(')')
        const th = this.stmtOrNull()
        const el = this.accept('else') ? this.stmtOrNull() : null
        return { k: 'if', c, t: th, e: el }
      }
      if (v === 'case' || v === 'casez' || v === 'casex') {
        this.i++; this.expect('('); const x = this.expr(); this.expect(')')
        const items: { m: Expr[] | null; s: Stmt }[] = []
        while (!this.accept('endcase')) {
          if (this.p.t === 'eof' || this.is('endmodule')) this.err(`Missing 'endcase' for the case on line ${t.line}`, t)
          if (this.accept('default')) { this.accept(':'); items.push({ m: null, s: this.stmtOrNull() }); continue }
          const ms: Expr[] = []
          do ms.push(this.expr()); while (this.accept(','))
          this.expect(':', 'after the case item')
          items.push({ m: ms, s: this.stmtOrNull() })
        }
        return { k: 'case', kind: v, x, items, line: t.line }
      }
      if (v === 'for') {
        this.i++; this.expect('(')
        const init = this.simpleAsg(); this.expect(';')
        const c = this.expr(); this.expect(';')
        const step = this.simpleAsg(); this.expect(')')
        return { k: 'for', init, c, step, body: this.stmtOrNull(), line: t.line }
      }
      if (v === 'while') { this.i++; this.expect('('); const c = this.expr(); this.expect(')'); return { k: 'while', c, body: this.stmtOrNull(), line: t.line } }
      if (v === 'repeat') { this.i++; this.expect('('); const n = this.expr(); this.expect(')'); return { k: 'repeat', n, body: this.stmtOrNull(), line: t.line } }
      if (v === 'forever') { this.i++; return { k: 'forever', body: this.stmt(), line: t.line } }
      if (v === 'wait') { this.i++; this.expect('('); const c = this.expr(); this.expect(')'); return { k: 'wait', c, s: this.stmtOrNull() } }
      if (v === 'disable' || v === 'fork' || v === 'assign' || v === 'force') this.err(`'${v}' is not supported inside procedural blocks`)
    }
    if (t.t === 'op' && v === '#') { this.i++; const d = this.delayValue(); return { k: 'delay', d, s: this.stmtOrNull(), line: t.line } }
    if (t.t === 'op' && v === '@') {
      this.i++
      if (this.accept('*')) return { k: 'event', star: true, ev: [], s: this.stmtOrNull(), line: t.line }
      this.expect('(')
      if (this.accept('*')) { this.expect(')'); return { k: 'event', star: true, ev: [], s: this.stmtOrNull(), line: t.line } }
      const ev: Ev[] = []
      do {
        const edge = this.accept('posedge') ? 'pos' : this.accept('negedge') ? 'neg' : 'any'
        ev.push({ edge, e: this.expr() })
      } while (this.accept('or') || this.accept(','))
      this.expect(')', 'after the event list')
      return { k: 'event', star: false, ev, s: this.stmtOrNull(), line: t.line }
    }
    if (t.t === 'sys') {
      this.i++
      const args: Expr[] = []
      if (this.accept('(')) { if (!this.is(')')) do args.push(this.is(',') ? { k: 'str', s: '' } : this.expr()); while (this.accept(',')); this.expect(')') }
      this.expect(';', `after ${v}`)
      return { k: 'sys', n: v, args, line: t.line }
    }
    const s = this.simpleAsg()
    this.expect(';', 'after the statement')
    return s
  }

  simpleAsg(): Stmt {
    const t = this.p
    if (t.t !== 'id' && !(t.t === 'op' && t.v === '{')) this.err(`Unexpected '${t.v}': expected a statement`)
    if (t.t === 'id' && KEYWORDS.has(t.v)) this.err(`Unexpected '${t.v}' here`)
    const lhs = this.primary()
    let nb = false
    if (this.accept('<=')) nb = true
    else if (!this.accept('=')) {
      if (lhs.k === 'id' && this.is('(')) this.err(`Task / function calls are not supported ('${lhs.n}(…)')`)
      this.err(`Expected '=' or '<=' after '${t.v}' but found '${this.p.v}'`)
    }
    if (this.is('#')) this.err('Intra-assignment delays (a = #5 b) are not supported: write #5 a = b;')
    return { k: 'asg', lhs, rhs: this.expr(), nb, line: t.line }
  }

  /* expressions */
  expr(): Expr {
    const c = this.binary(0)
    if (this.accept('?')) { const a = this.expr(); this.expect(':', 'in the ?: expression'); const b = this.expr(); return { k: 'tern', c, a, b } }
    return c
  }
  static LV: string[][] = [['||'], ['&&'], ['|'], ['^', '~^', '^~'], ['&'], ['==', '!=', '===', '!=='], ['<', '<=', '>', '>='], ['<<', '>>', '<<<', '>>>'], ['+', '-'], ['*', '/', '%'], ['**']]
  binary(lv: number): Expr {
    if (lv >= Parser.LV.length) return this.unary()
    let a = this.binary(lv + 1)
    for (;;) {
      const t = this.p
      if (t.t !== 'op' || !Parser.LV[lv].includes(t.v)) return a
      this.i++
      const b = this.binary(lv + 1)
      a = { k: 'bin', op: t.v === '===' ? '==' : t.v === '!==' ? '!=' : t.v === '^~' ? '~^' : t.v === '<<<' ? '<<' : t.v, a, b }
    }
  }
  unary(): Expr {
    const t = this.p
    if (t.t === 'op' && ['!', '~', '-', '+', '&', '|', '^', '~&', '~|', '~^'].includes(t.v)) { this.i++; return { k: 'un', op: t.v, a: this.unary() } }
    return this.primary()
  }
  primary(): Expr {
    const t = this.p
    if (t.t === 'num') { this.i++; return numExpr(t) }
    if (t.t === 'str') { this.i++; return { k: 'str', s: t.v } }
    if (t.t === 'sys') {
      this.i++
      const args: Expr[] = []
      if (this.accept('(')) { if (!this.is(')')) do args.push(this.expr()); while (this.accept(',')); this.expect(')') }
      return { k: 'sys', n: t.v, args, line: t.line }
    }
    if (t.t === 'op' && t.v === '(') { this.i++; const e = this.expr(); this.expect(')'); return e }
    if (t.t === 'op' && t.v === '{') {
      this.i++
      const first = this.expr()
      if (this.accept('{')) {
        const parts: Expr[] = []
        do parts.push(this.expr()); while (this.accept(','))
        this.expect('}'); this.expect('}')
        return { k: 'rep', n: first, parts }
      }
      const parts = [first]
      while (this.accept(',')) parts.push(this.expr())
      this.expect('}', 'to close the concatenation')
      return { k: 'cat', parts }
    }
    if (t.t === 'id' && !KEYWORDS.has(t.v)) {
      this.i++
      let e: Expr = { k: 'id', n: t.v, line: t.line }
      if (this.accept('.')) this.err('Hierarchical names (a.b) are not supported: bring the signal out through a port', t)
      if (this.accept('[')) {
        const a = this.expr()
        if (this.accept(':')) { const b = this.expr(); this.expect(']'); e = { k: 'part', n: t.v, msb: a, lsb: b, line: t.line } }
        else if (this.is('+:') || this.is('-:')) this.err('Indexed part-selects (+: / -:) are not supported')
        else { this.expect(']'); e = { k: 'bit', n: t.v, i: a, line: t.line } }
        if (this.is('[')) this.err('Selecting a bit of a memory word (mem[i][j]) is not supported: copy the word to a reg first')
      }
      return e
    }
    return this.err(t.t === 'eof' ? 'Unexpected end of file' : `Unexpected '${t.v}' in expression`)
  }
}

function numExpr(t: Tok): Expr {
  return { k: 'num', val: t.val!, w: t.w ?? 32, sized: t.w != null, dc: t.dc || 0, dec: !!t.dec || !/'/.test(t.v) }
}

/* ─────────────────────────── elaboration ─────────────────────────── */

export type Sig = { id: number; name: string; w: number; msb: number; lsb: number; val: number; kind: 'wire' | 'reg' | 'integer'; dir?: 'input' | 'output' | 'inout'; signed: boolean; mem?: number[]; memLo?: number; /** has been given a value */ set?: boolean; scope: string; line: number; file: number }
type Wait = { k: 'delay'; t: number } | { k: 'event'; fns: (() => number)[]; edges: Ev['edge'][]; olds: number[] } | { k: 'wait'; c: () => number } | { k: 'halt' }
type Run = () => Generator<Wait, void, void>
type LV = { w: number; sigs: Sig[]; set: (v: number, idx?: number) => void; idx?: () => number }
type Scope = { prefix: string; mod: Module; params: Map<string, number>; synth: boolean }

const P2 = Array.from({ length: 54 }, (_, i) => 2 ** i)
const mask = (v: number, w: number) => { if (w >= 53) return v; const p = P2[w]; v %= p; return v < 0 ? v + p : v }
const toSigned = (v: number, w: number) => (w > 0 && w < 53 && v >= P2[w - 1] ? v - P2[w] : v)
function mulMod(a: number, b: number, w: number) {
  const r = a * b
  if (r < 2 ** 52) return mask(r, w)
  const hi = Math.floor(b / 65536), lo = b % 65536
  return mask(mask(mask(a * hi, w) * 65536, w) + mask(a * lo, w), w)
}

/* standard-cell library, 180 nm reference (area µm², delay ns, dynamic power µW at 100 MHz) */
export type Cell = 'INV' | 'AND2' | 'OR2' | 'NAND2' | 'NOR2' | 'XOR2' | 'XNOR2' | 'MUX2' | 'HA' | 'FA' | 'DFF' | 'DFFR'
export const CELLS: Record<Cell, { area: number; d: number; p: number; name: string }> = {
  INV: { area: 6.65, d: 0.05, p: 1.1, name: 'Inverter' }, NAND2: { area: 6.65, d: 0.07, p: 1.3, name: '2-input NAND' }, NOR2: { area: 6.65, d: 0.09, p: 1.4, name: '2-input NOR' },
  AND2: { area: 9.98, d: 0.13, p: 1.9, name: '2-input AND' }, OR2: { area: 9.98, d: 0.14, p: 2.0, name: '2-input OR' }, XOR2: { area: 19.96, d: 0.19, p: 3.4, name: '2-input XOR' },
  XNOR2: { area: 19.96, d: 0.19, p: 3.4, name: '2-input XNOR' }, MUX2: { area: 19.96, d: 0.21, p: 3.6, name: '2:1 multiplexer' }, HA: { area: 26.6, d: 0.2, p: 4.6, name: 'Half adder' },
  FA: { area: 53.2, d: 0.27, p: 9.2, name: 'Full adder' }, DFF: { area: 59.9, d: 0.32, p: 14.5, name: 'D flip-flop' }, DFFR: { area: 66.5, d: 0.34, p: 15.6, name: 'D flip-flop with reset' },
}
const T_SETUP = 0.11

type Arc = { to: Sig[]; from: Sig[]; d: number; what: string }
export class Collector {
  cells: Partial<Record<Cell, number>> = {}
  arcs: Arc[] = []
  regs = new Map<number, { sig: Sig; reset: boolean }>()
  latches = new Set<string>()
  notes = new Set<string>()
  add(c: Cell, n = 1) { if (n > 0) this.cells[c] = (this.cells[c] || 0) + n }
}

class Elab {
  sigs: Sig[] = []
  byName = new Map<string, Sig>()
  assigns: { run: () => void; line: number }[] = []
  comb: { run: Run; line: number; file: number }[] = []
  seq: { run: Run; fns: (() => number)[]; edges: Ev['edge'][]; olds: number[]; line: number; file: number; ran?: boolean }[] = []
  procs: { make: Run; loop: boolean; line: number; file: number }[] = []
  inits: (() => void)[] = []
  warnings: string[] = []
  sim!: Simulator
  // synthesis bookkeeping while compiling
  col: Collector | null = null
  reads: Set<Sig> | null = null
  depth = 0
  /** width the synthesized logic really needs (an assignment target trims wider expressions) */
  cap = Infinity

  constructor(public mods: Map<string, Module>) {}

  err(msg: string, line: number, sc: Scope): never { throw new HdlError(msg, line, sc.mod.file) }

  constEval(e: Expr, sc: Scope): number {
    const s = this.compileExpr(e, sc, 0, true)
    return s.f()
  }

  instantiate(mod: Module, prefix: string, overrides: Map<string, number>, synth: boolean, depth = 0): Scope {
    if (depth > 12) throw new HdlError(`Module '${mod.name}' instantiates itself (recursive hierarchy)`, mod.line, mod.file)
    const sc: Scope = { prefix, mod, params: new Map(), synth }
    for (const p of mod.params) sc.params.set(p.name, !p.local && overrides.has(p.name) ? overrides.get(p.name)! : this.constEval(p.e, sc))
    for (const n of mod.order) {
      const d = mod.decls.get(n)!
      const msb = d.msb ? this.constEval(d.msb, sc) : d.kind === 'integer' ? 31 : 0
      const lsb = d.lsb ? this.constEval(d.lsb, sc) : 0
      const w = Math.abs(msb - lsb) + 1
      if (w > 48) this.err(`'${n}' is ${w} bits wide: this simulator supports up to 48 bits`, d.line, sc)
      const sig: Sig = { id: this.sigs.length, name: prefix + n, w, msb, lsb, val: 0, kind: d.kind, dir: d.dir, signed: d.signed, scope: prefix, line: d.line, file: mod.file }
      if (d.arr) {
        const a = this.constEval(d.arr[0], sc), b = this.constEval(d.arr[1], sc)
        const size = Math.abs(a - b) + 1
        if (size > 65536) this.err(`Memory '${n}' is too large (${size} words)`, d.line, sc)
        sig.mem = new Array(size).fill(0); sig.memLo = Math.min(a, b)
      }
      this.sigs.push(sig); this.byName.set(sig.name, sig)
    }
    for (const it of mod.inits) {
      const lv = this.compileLV({ k: 'id', n: it.name, line: it.line }, sc), r = this.compileExpr(it.e, sc, lv.w)
      this.inits.push(() => lv.set(r.f()))
    }
    for (const a of mod.assigns) this.contAssign(a.lhs, a.rhs, a.line, sc, 'assign')
    for (const g of mod.gates) this.gate(g, sc)
    for (const inst of mod.insts) this.inst(inst, sc, depth)
    for (const a of mod.always) this.always(a.s, a.line, sc)
    for (const it of mod.initials) {
      if (sc.synth) { this.col?.notes.add('initial blocks are ignored by synthesis (simulation only)'); continue }
      this.procs.push({ make: this.compileStmt(it.s, sc), loop: false, line: it.line, file: mod.file })
    }
    return sc
  }

  contAssign(lhs: Expr, rhs: Expr, line: number, sc: Scope, what: string) {
    const lv = this.compileLV(lhs, sc)
    this.reads = new Set()
    const r = this.withCap(lv.w, () => this.compileExpr(rhs, sc, Math.max(lv.w, this.width(rhs, sc))))
    if (sc.synth && this.col) this.col.arcs.push({ to: lv.sigs, from: [...this.reads], d: r.d, what })
    this.reads = null
    for (const s of lv.sigs) if (s.kind === 'reg' && what === 'assign') this.err(`'${lhs.k === 'id' ? lhs.n : s.name}' is a reg: drive it from an always block, or declare it as a wire to use assign`, line, sc)
    this.assigns.push({ run: () => lv.set(r.f()), line })
  }

  gate(g: Module['gates'][number], sc: Scope) {
    const [out, ...ins] = g.args
    const op = { and: '&', nand: '&', or: '|', nor: '|', xor: '^', xnor: '^', not: '~', buf: '' }[g.type as 'and']
    let e: Expr = ins[0]
    if (g.type === 'not') e = { k: 'un', op: '~', a: ins[0] }
    else if (g.type !== 'buf') { for (const x of ins.slice(1)) e = { k: 'bin', op, a: e, b: x }; if (g.type === 'nand' || g.type === 'nor' || g.type === 'xnor') e = { k: 'un', op: '~', a: e } }
    const save = this.col
    if (save && sc.synth) {
      const n = ins.length - 1
      const cell: Cell = ({ and: 'AND2', nand: 'NAND2', or: 'OR2', nor: 'NOR2', xor: 'XOR2', xnor: 'XNOR2', not: 'INV', buf: 'INV' } as Record<string, Cell>)[g.type]
      save.add(cell, g.type === 'not' || g.type === 'buf' ? 1 : n)
      this.col = null // the gate is counted as one cell, not re-derived from the expression
      this.reads = new Set()
      const lv = this.compileLV(out, sc)
      const r = this.compileExpr(e, sc, lv.w)
      save.arcs.push({ to: lv.sigs, from: [...this.reads], d: CELLS[cell].d * Math.max(1, Math.ceil(Math.log2(Math.max(2, ins.length)))), what: `${g.type} gate` })
      this.reads = null
      this.col = save
      this.assigns.push({ run: () => lv.set(r.f()), line: g.line })
      return
    }
    this.contAssign(out, e, g.line, sc, `${g.type} gate`)
  }

  inst(inst: Inst, sc: Scope, depth: number) {
    const m = this.mods.get(inst.mod)
    if (!m) this.err(`Unknown module '${inst.mod}' (instance '${inst.name}'). Check the spelling or add the module`, inst.line, sc)
    const ov = new Map<string, number>()
    const pub = m.params.filter(p => !p.local)
    inst.params.forEach((p, i) => {
      const name = p.name ?? pub[i]?.name
      if (!name || !m.params.some(q => q.name === name)) this.err(`Module '${m.name}' has no parameter ${p.name ? `'${p.name}'` : `#${i + 1}`}`, inst.line, sc)
      ov.set(name, this.constEval(p.e, sc))
    })
    const prefix = `${sc.prefix}${inst.name}.`
    if (this.byName.has(`${sc.prefix}${inst.name}`)) this.err(`Instance name '${inst.name}' is already used by a signal`, inst.line, sc)
    const csc = this.instantiate(m, prefix, ov, sc.synth, depth + 1)
    const named = inst.conns.some(c => c.port)
    if (named && inst.conns.some(c => !c.port)) this.err('Do not mix named (.a(x)) and ordered connections', inst.line, sc)
    if (!named && inst.conns.length > m.ports.length) this.err(`Module '${m.name}' has ${m.ports.length} ports but ${inst.conns.length} connections were given`, inst.line, sc)
    inst.conns.forEach((c, i) => {
      const port = c.port ?? m.ports[i]
      const d = m.decls.get(port)
      if (!d || !d.dir) this.err(`Module '${m.name}' has no port '${port}'`, inst.line, sc)
      if (!c.e) return
      const child: Expr = { k: 'id', n: port, line: inst.line }
      if (d.dir === 'input') {
        const lv = this.compileLV(child, csc)
        this.reads = new Set()
        const r = this.compileExpr(c.e, sc, Math.max(lv.w, this.width(c.e, sc)))
        if (sc.synth && this.col) this.col.arcs.push({ to: lv.sigs, from: [...this.reads], d: 0, what: 'port' })
        this.reads = null
        this.assigns.push({ run: () => lv.set(r.f()), line: inst.line })
      } else {
        const lv = this.compileLV(c.e, sc)
        for (const s of lv.sigs) if (s.kind === 'reg' && !s.dir) this.err(`Output port '${port}' of '${inst.name}' must connect to a wire, not the reg '${s.name}'`, inst.line, sc)
        this.reads = new Set()
        const r = this.compileExpr(child, csc, lv.w)
        if (sc.synth && this.col) this.col.arcs.push({ to: lv.sigs, from: [...this.reads], d: 0, what: 'port' })
        this.reads = null
        this.assigns.push({ run: () => lv.set(r.f()), line: inst.line })
      }
    })
  }

  always(s: Stmt, line: number, sc: Scope) {
    if (s.k === 'event' && (s.star || s.ev.every(e => e.edge === 'any'))) {
      // combinational block
      if (sc.synth && this.col) this.synthBlock(s.s, sc, false, false)
      this.comb.push({ run: this.compileStmt(s.s, sc), line, file: sc.mod.file })
      return
    }
    if (s.k === 'event' && !sc.synth && hasTiming(s.s)) {
      // testbench block such as always @(posedge clk) begin #1 … end runs as a process
      this.procs.push({ make: this.compileStmt(s, sc), loop: true, line, file: sc.mod.file })
      return
    }
    if (s.k === 'event') {
      if (s.ev.some(e => e.edge === 'any')) this.err('Do not mix posedge/negedge with plain signals in one sensitivity list', line, sc)
      const fns = s.ev.map(e => this.compileExpr(e.e, sc, 0).f)
      if (sc.synth && this.col) this.synthBlock(s.s, sc, true, s.ev.length > 1)
      this.seq.push({ run: this.compileStmt(s.s, sc), fns, edges: s.ev.map(e => e.edge), olds: fns.map(() => 0), line, file: sc.mod.file })
      return
    }
    if (sc.synth) { this.col?.notes.add('always blocks with # delays are simulation-only and were ignored by synthesis'); return }
    this.procs.push({ make: this.compileStmt(s, sc), loop: true, line, file: sc.mod.file })
  }

  /* synthesis walk of an always block: muxes for conditions, registers for clocked targets */
  synthBlock(s: Stmt, sc: Scope, clocked: boolean, reset: boolean) {
    const col = this.col!
    const assigned = new Set<Sig>()
    const walk = (st: Stmt, conds: Set<Sig>, depth: number, condD: number) => {
      switch (st.k) {
        case 'block': st.body.forEach(b => walk(b, conds, depth, condD)); break
        case 'asg': {
          const lv = this.compileLV(st.lhs, sc, true)
          this.reads = new Set(conds)
          const r = this.withCap(lv.w, () => this.compileExpr(st.rhs, sc, Math.max(lv.w, this.width(st.rhs, sc)), false, true))
          const from = [...this.reads]
          this.reads = null
          col.add('MUX2', depth ? lv.w : 0)
          col.arcs.push({ to: lv.sigs, from, d: r.d + condD + (depth ? CELLS.MUX2.d : 0), what: clocked ? 'register input' : 'always @(*)' })
          lv.sigs.forEach(x => assigned.add(x))
          break
        }
        case 'if': {
          this.reads = new Set()
          const c = this.compileExpr(st.c, sc, 0, false, true)
          const cs = new Set([...conds, ...this.reads])
          this.reads = null
          walk(st.t, cs, depth + 1, condD + c.d)
          if (st.e) walk(st.e, cs, depth + 1, condD + c.d)
          break
        }
        case 'case': {
          this.reads = new Set()
          const xw = this.width(st.x, sc)
          this.compileExpr(st.x, sc, 0, false, true)
          const cs = new Set([...conds, ...this.reads])
          this.reads = null
          const n = st.items.length
          col.add('AND2', Math.max(0, (n - 1) * Math.ceil(xw / 2)))
          const dd = Math.ceil(Math.log2(Math.max(2, n))) * CELLS.MUX2.d
          st.items.forEach(it => walk(it.s, cs, depth + 1, condD + dd))
          break
        }
        case 'for': case 'while': case 'repeat':
          col.notes.add('loops are counted once: synthesis unrolls them, so real cell counts may be higher')
          walk(st.body, conds, depth, condD); break
        case 'event': case 'delay': case 'wait': case 'forever':
          this.err('Timing controls (#, @, wait) are not synthesizable inside a design module', 'line' in st ? st.line : 0, sc)
          break
        default: break
      }
    }
    // async reset: the top-level `if (rst) … else …` maps onto reset flip-flops, not multiplexers
    const body = s.k === 'block' && s.body.length === 1 ? s.body[0] : s
    if (clocked && reset && body.k === 'if') {
      const regsOf = (st: Stmt) => { if (st.k === 'asg') this.compileLV(st.lhs, sc, true).sigs.forEach(x => assigned.add(x)); if (st.k === 'block') st.body.forEach(regsOf) }
      regsOf(body.t)
      if (body.e) walk(body.e, new Set(), 0, 0)
    } else walk(s, new Set(), 0, 0)
    if (clocked) for (const x of assigned) { if (!col.regs.has(x.id)) col.regs.set(x.id, { sig: x, reset }) }
    else {
      // incomplete assignment in a combinational block infers a latch
      const always = new Set<Sig>()
      const full = (st: Stmt): Set<Sig> => {
        if (st.k === 'asg') return new Set(this.compileLV(st.lhs, sc, true).sigs)
        if (st.k === 'block') { const r = new Set<Sig>(); st.body.forEach(b => full(b).forEach(x => r.add(x))); return r }
        if (st.k === 'if') { if (!st.e) return new Set(); const a = full(st.t), b = full(st.e); return new Set([...a].filter(x => b.has(x))) }
        if (st.k === 'case') {
          if (!st.items.some(i => !i.m)) return new Set()
          const sets = st.items.map(i => full(i.s))
          return new Set([...sets[0]].filter(x => sets.every(q => q.has(x))))
        }
        return new Set()
      }
      full(s).forEach(x => always.add(x))
      for (const x of assigned) if (!always.has(x)) col.latches.add(x.name)
    }
  }

  find(n: string, line: number, sc: Scope): Sig {
    const s = this.byName.get(sc.prefix + n)
    if (!s) this.err(sc.params.has(n) ? `'${n}' is a parameter and cannot be assigned` : `'${n}' is not declared`, line, sc)
    return s
  }
  bitPos(s: Sig, i: number) { return s.msb >= s.lsb ? i - s.lsb : s.lsb - i }

  compileLV(e: Expr, sc: Scope, dry = false): LV {
    const el = this
    const write = (s: Sig, v: number) => { s.set = true; if (s.val !== v) { s.val = v; el.sim?.touch() } }
    if (e.k === 'id') {
      const s = this.find(e.n, e.line, sc)
      if (s.mem) this.err(`'${e.n}' is a memory: write one word at a time (${e.n}[addr] = …)`, e.line, sc)
      return { w: s.w, sigs: [s], set: v => write(s, mask(v, s.w)) }
    }
    if (e.k === 'bit') {
      const s = this.find(e.n, e.line, sc)
      const ix = this.compileExpr(e.i, sc, 0)
      if (!dry && sc.synth && this.col && this.reads) ix.reads.forEach(r => this.reads!.add(r))
      if (s.mem) {
        const lo = s.memLo!, mem = s.mem
        return { w: s.w, sigs: [s], idx: ix.f, set: (v, idx) => { s.set = true; const a = (idx ?? ix.f()) - lo; if (a >= 0 && a < mem.length) { const nv = mask(v, s.w); if (mem[a] !== nv) { mem[a] = nv; el.sim?.touch() } } } }
      }
      return {
        w: 1, sigs: [s], idx: ix.f,
        set: (v, idx) => {
          const p = el.bitPos(s, idx ?? ix.f())
          if (p < 0 || p >= s.w) return
          s.set = true
          const bit = P2[p], cur = Math.floor(s.val / bit) % 2, nb = v % 2
          if (cur !== nb) write(s, s.val + (nb ? bit : -bit))
        },
      }
    }
    if (e.k === 'part') {
      const s = this.find(e.n, e.line, sc)
      const a = this.constEval(e.msb, sc), b = this.constEval(e.lsb, sc)
      const pa = this.bitPos(s, a), pb = this.bitPos(s, b)
      const lo = Math.min(pa, pb), w = Math.abs(pa - pb) + 1
      if (lo < 0 || lo + w > s.w) this.err(`${e.n}[${a}:${b}] is outside the declared range`, e.line, sc)
      return { w, sigs: [s], set: v => { const old = Math.floor(s.val / P2[lo]) % P2[w]; write(s, s.val + (mask(v, w) - old) * P2[lo]) } }
    }
    if (e.k === 'cat') {
      const parts = e.parts.map(p => this.compileLV(p, sc, dry))
      const w = parts.reduce((a, p) => a + p.w, 0)
      return {
        w, sigs: parts.flatMap(p => p.sigs),
        set: v => { let x = mask(v, w); for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; parts[i].set(x % P2[p.w]); x = Math.floor(x / P2[p.w]) } },
      }
    }
    return this.err('This expression cannot be assigned to (expected a signal, a bit/part select or {a, b})', 'line' in e ? (e as { line: number }).line : 0, sc)
  }

  /** width for cell counting: constants only need the bits of their value */
  cellW(e: Expr, sc: Scope): number {
    const bits = (v: number) => Math.max(1, Math.ceil(Math.log2(Math.abs(v) + 1)))
    if (e.k === 'num') return bits(e.val)
    if (e.k === 'id' && sc.params.has(e.n) && !this.byName.has(sc.prefix + e.n)) return bits(sc.params.get(e.n)!)
    return Math.min(this.width(e, sc), this.cap)
  }
  withCap<T>(c: number, f: () => T): T { const old = this.cap; this.cap = c; try { return f() } finally { this.cap = old } }

  /** self-determined width */
  width(e: Expr, sc: Scope): number {
    switch (e.k) {
      case 'num': return e.w
      case 'str': return Math.min(48, e.s.length * 8 || 8)
      case 'id': { const s = this.byName.get(sc.prefix + e.n); if (s) return s.w; if (sc.params.has(e.n)) return 32; return this.err(`'${e.n}' is not declared`, e.line, sc) }
      case 'bit': { const s = this.find(e.n, e.line, sc); return s.mem ? s.w : 1 }
      case 'part': return Math.abs(this.constEval(e.msb, sc) - this.constEval(e.lsb, sc)) + 1
      case 'cat': return e.parts.reduce((a, p) => a + this.width(p, sc), 0)
      case 'rep': return this.constEval(e.n, sc) * e.parts.reduce((a, p) => a + this.width(p, sc), 0)
      case 'un': return ['!', '&', '|', '^', '~&', '~|', '~^'].includes(e.op) ? 1 : this.width(e.a, sc)
      case 'bin':
        if (['==', '!=', '<', '<=', '>', '>=', '&&', '||'].includes(e.op)) return 1
        if (['<<', '>>', '>>>', '**'].includes(e.op)) return this.width(e.a, sc)
        return Math.max(this.width(e.a, sc), this.width(e.b, sc))
      case 'tern': return Math.max(this.width(e.a, sc), this.width(e.b, sc))
      case 'sys': return e.n === '$time' || e.n === '$random' || e.n === '$urandom' || e.n === '$urandom_range' || e.n === '$clog2' ? 32 : e.args[0] ? this.width(e.args[0], sc) : 32
    }
  }
  signed(e: Expr, sc: Scope): boolean {
    switch (e.k) {
      case 'num': return e.dec
      case 'id': { const s = this.byName.get(sc.prefix + e.n); return s ? s.signed : true }
      case 'un': return e.op === '-' || e.op === '~' || e.op === '+' ? this.signed(e.a, sc) : false
      case 'bin': return ['+', '-', '*', '/', '%', '&', '|', '^'].includes(e.op) ? this.signed(e.a, sc) && this.signed(e.b, sc) : false
      case 'tern': return this.signed(e.a, sc) && this.signed(e.b, sc)
      case 'sys': return e.n === '$signed' || e.n === '$random'
      default: return false
    }
  }

  /** compile an expression evaluated at context width cw (0 = self-determined) → value function, plus synthesis delay */
  compileExpr(e: Expr, sc: Scope, cw: number, constOnly = false, dry = false): { f: () => number; w: number; d: number; reads: Sig[] } {
    const col = sc.synth && !dry && !constOnly ? this.col : null
    const reads: Sig[] = []
    const C = (x: Expr, w: number) => { const r = this.compileExpr(x, sc, w, constOnly, dry); reads.push(...r.reads); return r }
    const self = this.width(e, sc)
    const W = Math.max(cw, self)
    const done = (f: () => number, d = 0) => { if (this.reads) reads.forEach(r => this.reads!.add(r)); return { f, w: self, d, reads } }
    switch (e.k) {
      case 'num': { const v = e.val; if (e.dc && !constOnly) return done(() => bitw(v, bitw(this.sim?.pattern(self) ?? 0, e.dc, self, 0), self, 1)); return done(() => v) }
      case 'str': { let v = 0; for (const ch of e.s.slice(-6)) v = v * 256 + (ch.charCodeAt(0) & 255); return done(() => v) }
      case 'id': {
        if (sc.params.has(e.n) && !this.byName.has(sc.prefix + e.n)) { const v = sc.params.get(e.n)!; return done(() => v) }
        if (constOnly) this.err(`'${e.n}' is not a constant (use a parameter)`, e.line, sc)
        const s = this.find(e.n, e.line, sc)
        if (s.mem) this.err(`'${e.n}' is a memory: read one word at a time (${e.n}[addr])`, e.line, sc)
        reads.push(s)
        return done(() => s.val)
      }
      case 'bit': {
        if (constOnly) this.err(`'${e.n}' is not a constant`, e.line, sc)
        const s = this.find(e.n, e.line, sc)
        const ix = C(e.i, 0)
        reads.push(s)
        if (s.mem) {
          const mem = s.mem, lo = s.memLo!
          col?.add('MUX2', s.w * Math.max(0, mem.length - 1))
          return done(() => { const a = ix.f() - lo; return a >= 0 && a < mem.length ? mem[a] : 0 }, Math.ceil(Math.log2(Math.max(2, mem.length))) * CELLS.MUX2.d)
        }
        const isConst = e.i.k === 'num' || (e.i.k === 'id' && sc.params.has(e.i.n))
        if (!isConst) col?.add('MUX2', s.w - 1)
        return done(() => { const p = this.bitPos(s, ix.f()); return p < 0 || p >= s.w ? 0 : Math.floor(s.val / P2[p]) % 2 }, isConst ? 0 : Math.ceil(Math.log2(Math.max(2, s.w))) * CELLS.MUX2.d)
      }
      case 'part': {
        if (constOnly) this.err(`'${e.n}' is not a constant`, e.line, sc)
        const s = this.find(e.n, e.line, sc)
        const a = this.constEval(e.msb, sc), b = this.constEval(e.lsb, sc)
        const pa = this.bitPos(s, a), pb = this.bitPos(s, b)
        const lo = Math.min(pa, pb), w = Math.abs(pa - pb) + 1
        if (lo < 0 || lo + w > s.w) this.err(`${e.n}[${a}:${b}] is outside the declared range [${s.msb}:${s.lsb}]`, e.line, sc)
        reads.push(s)
        return done(() => Math.floor(s.val / P2[lo]) % P2[w])
      }
      case 'cat': case 'rep': {
        const parts = e.parts.map(p => C(p, 0))
        const n = e.k === 'rep' ? this.constEval(e.n, sc) : 1
        if (n < 1 || n > 48) this.err(`Replication count ${n} is not supported`, 0, sc)
        const d = Math.max(0, ...parts.map(p => p.d))
        return done(() => {
          let v = 0
          for (let r = 0; r < n; r++) for (const p of parts) v = v * P2[p.w] + mask(p.f(), p.w)
          return v
        }, d)
      }
      case 'un': {
        const red = ['&', '|', '^', '~&', '~|', '~^', '!'].includes(e.op)
        const a = C(e.a, red ? 0 : W)
        const aw = a.w
        const lg = Math.ceil(Math.log2(Math.max(2, aw)))
        switch (e.op) {
          case '~': col?.add('INV', Math.min(W, this.cap)); return done(() => mask(P2[W] - 1 - mask(a.f(), W), W), a.d + CELLS.INV.d)
          case '-': col?.add('INV', Math.min(W, this.cap)); col?.add('HA', Math.min(W, this.cap)); return done(() => mask(-a.f(), W), a.d + W * CELLS.HA.d)
          case '+': return done(a.f, a.d)
          case '!': col?.add('OR2', aw - 1); col?.add('INV'); return done(() => (a.f() === 0 ? 1 : 0), a.d + lg * CELLS.OR2.d)
          case '&': col?.add('AND2', aw - 1); return done(() => (mask(a.f(), aw) === P2[aw] - 1 ? 1 : 0), a.d + lg * CELLS.AND2.d)
          case '~&': col?.add('NAND2', aw - 1); return done(() => (mask(a.f(), aw) === P2[aw] - 1 ? 0 : 1), a.d + lg * CELLS.AND2.d)
          case '|': col?.add('OR2', aw - 1); return done(() => (a.f() ? 1 : 0), a.d + lg * CELLS.OR2.d)
          case '~|': col?.add('NOR2', aw - 1); return done(() => (a.f() ? 0 : 1), a.d + lg * CELLS.OR2.d)
          case '^': case '~^': {
            col?.add('XOR2', aw - 1)
            const inv = e.op === '~^'
            return done(() => { let v = a.f(), p = 0; while (v) { p ^= v % 2; v = Math.floor(v / 2) } return inv ? 1 - p : p }, a.d + lg * CELLS.XOR2.d)
          }
        }
        return this.err(`Unsupported operator '${e.op}'`, 0, sc)
      }
      case 'bin': {
        const op = e.op
        if (op === '&&' || op === '||') {
          const a = this.withCap(Infinity, () => C(e.a, 0)), b = this.withCap(Infinity, () => C(e.b, 0))
          col?.add(op === '&&' ? 'AND2' : 'OR2'); col?.add('OR2', Math.max(0, this.cellW(e.a, sc) - 1) + Math.max(0, this.cellW(e.b, sc) - 1))
          const d = Math.max(a.d, b.d) + CELLS.AND2.d
          return done(op === '&&' ? () => (a.f() && b.f() ? 1 : 0) : () => (a.f() || b.f() ? 1 : 0), d)
        }
        if (['==', '!=', '<', '<=', '>', '>='].includes(op)) {
          const ow = Math.max(this.width(e.a, sc), this.width(e.b, sc))
          const cwc = this.withCap(Infinity, () => Math.max(this.cellW(e.a, sc), this.cellW(e.b, sc)))
          const a = this.withCap(cwc, () => C(e.a, ow)), b = this.withCap(cwc, () => C(e.b, ow))
          const sg = this.signed(e.a, sc) && this.signed(e.b, sc)
          const fa = sg ? () => toSigned(mask(a.f(), ow), ow) : () => mask(a.f(), ow)
          const fb = sg ? () => toSigned(mask(b.f(), ow), ow) : () => mask(b.f(), ow)
          const isK = (x: Expr) => x.k === 'num' || (x.k === 'id' && sc.params.has(x.n) && !this.byName.has(sc.prefix + x.n))
          const oneConst = isK(e.a) || isK(e.b)
          const lg = Math.ceil(Math.log2(Math.max(2, cwc)))
          let d = Math.max(a.d, b.d)
          if (op === '==' || op === '!=') { if (!oneConst) col?.add(op === '==' ? 'XNOR2' : 'XOR2', cwc); col?.add(op === '==' ? 'AND2' : 'OR2', cwc - 1); if (oneConst) col?.add('INV', 1); d += (oneConst ? 0 : CELLS.XOR2.d) + lg * CELLS.AND2.d }
          else { col?.add('FA', cwc); col?.add('INV', cwc); d += cwc * CELLS.FA.d * 0.6 }
          const F = { '==': () => (fa() === fb() ? 1 : 0), '!=': () => (fa() !== fb() ? 1 : 0), '<': () => (fa() < fb() ? 1 : 0), '<=': () => (fa() <= fb() ? 1 : 0), '>': () => (fa() > fb() ? 1 : 0), '>=': () => (fa() >= fb() ? 1 : 0) }[op as '==']
          return done(F, d)
        }
        if (op === '<<' || op === '>>' || op === '>>>') {
          const a = C(e.a, W), b = C(e.b, 0)
          const constSh = e.b.k === 'num' || (e.b.k === 'id' && sc.params.has(e.b.n))
          if (!constSh) col?.add('MUX2', Math.min(W, this.cap) * Math.ceil(Math.log2(Math.max(2, Math.min(W, this.cap)))))
          const d = a.d + (constSh ? 0 : Math.ceil(Math.log2(Math.max(2, W))) * CELLS.MUX2.d)
          if (op === '<<') return done(() => { const s = b.f(); return s >= W ? 0 : mask(mask(a.f(), W) * P2[s], W) }, d)
          const arith = op === '>>>' && this.signed(e.a, sc)
          return done(() => {
            const s = b.f(), v = mask(a.f(), W)
            if (arith) { const sv = toSigned(v, W); return mask(Math.floor(sv / P2[Math.min(s, 52)]), W) }
            return s >= W ? 0 : Math.floor(v / P2[s])
          }, d)
        }
        if (op === '**') {
          const a = C(e.a, W), b = C(e.b, 0)
          return done(() => { let r = 1; const x = a.f(); for (let n = b.f(); n > 0 && n < 64; n--) r = mulMod(r, x, W); return r })
        }
        const a = C(e.a, W), b = C(e.b, W)
        const wa = this.cellW(e.a, sc), wb = this.cellW(e.b, sc)
        const nb = Math.min(W, this.cap, Math.max(wa, wb))
        const d0 = Math.max(a.d, b.d)
        switch (op) {
          case '+': {
            // a 1-bit operand on a sum is the carry-in of that adder; a constant 1 makes an incrementer
            const carryIn = (this.width(e.a, sc) === 1 && e.b.k === 'bin' && e.b.op === '+') || (this.width(e.b, sc) === 1 && e.a.k === 'bin' && e.a.op === '+')
            const inc = (e.b.k === 'num' && e.b.val === 1) || (e.a.k === 'num' && e.a.val === 1)
            if (!carryIn) { if (inc) col?.add('HA', nb); else { col?.add('HA'); col?.add('FA', nb - 1) } }
            return done(() => mask(a.f() + b.f(), W), carryIn ? d0 + CELLS.FA.d : d0 + nb * (inc ? CELLS.HA.d : CELLS.FA.d) * 0.85 + CELLS.XOR2.d)
          }
          case '-': col?.add('FA', nb); col?.add('INV', nb); return done(() => mask(a.f() - b.f(), W), d0 + nb * CELLS.FA.d * 0.85 + CELLS.INV.d)
          case '*': col?.add('AND2', wa * wb); col?.add('FA', Math.max(0, (Math.min(wa, wb) - 1) * Math.max(wa, wb))); return done(() => mulMod(mask(a.f(), W), mask(b.f(), W), W), d0 + (wa + wb) * CELLS.FA.d)
          case '/': case '%': {
            col?.add('FA', nb * nb); col?.add('MUX2', nb * nb); col?.notes.add('division / modulo synthesizes into a large array divider')
            const sg = this.signed(e.a, sc) && this.signed(e.b, sc)
            return done(() => {
              let x = mask(a.f(), W), y = mask(b.f(), W)
              if (sg) { x = toSigned(x, W); y = toSigned(y, W) }
              if (y === 0) return 0
              return mask(op === '/' ? Math.trunc(x / y) : x % y, W)
            }, d0 + nb * nb * CELLS.FA.d * 0.5)
          }
          case '&': col?.add('AND2', nb); return done(() => bitw(a.f(), b.f(), W, 0), d0 + CELLS.AND2.d)
          case '|': col?.add('OR2', nb); return done(() => bitw(a.f(), b.f(), W, 1), d0 + CELLS.OR2.d)
          case '^': col?.add('XOR2', nb); return done(() => bitw(a.f(), b.f(), W, 2), d0 + CELLS.XOR2.d)
          case '~^': col?.add('XNOR2', nb); return done(() => mask(P2[W] - 1 - bitw(a.f(), b.f(), W, 2), W), d0 + CELLS.XOR2.d)
        }
        return this.err(`Unsupported operator '${op}'`, 0, sc)
      }
      case 'tern': {
        const c = this.withCap(Infinity, () => C(e.c, 0)), a = C(e.a, W), b = C(e.b, W)
        col?.add('MUX2', Math.min(W, this.cap, Math.max(this.cellW(e.a, sc), this.cellW(e.b, sc))))
        return done(() => (c.f() ? a.f() : b.f()), Math.max(c.d, a.d, b.d) + CELLS.MUX2.d)
      }
      case 'sys': {
        const n = e.n
        if (n === '$signed' || n === '$unsigned') { if (!e.args[0]) this.err(`${n} needs an argument`, e.line, sc); const a = C(e.args[0], W); return done(a.f, a.d) }
        if (n === '$clog2') { const a = C(e.args[0], 0); return done(() => { const v = a.f(); return v <= 1 ? 0 : Math.ceil(Math.log2(v)) }) }
        if (constOnly) this.err(`${n} is not a constant`, e.line, sc)
        if (sc.synth) this.err(`${n} cannot be used inside a design module (testbench only)`, e.line, sc)
        if (n === '$time' || n === '$stime' || n === '$realtime') return done(() => this.sim.time)
        if (n === '$random' || n === '$urandom') return done(() => this.sim.random())
        if (n === '$urandom_range') {
          const hi = C(e.args[0], 0), lo = e.args[1] ? C(e.args[1], 0) : null
          return done(() => { const a = hi.f(), b = lo ? lo.f() : 0; const L = Math.min(a, b), H = Math.max(a, b); return L + (this.sim.random() % (H - L + 1)) })
        }
        return this.err(`System function ${n} is not supported`, e.line, sc)
      }
    }
  }

  /* statements → generator closures */
  compileStmt(s: Stmt, sc: Scope): Run {
    const el = this
    switch (s.k) {
      case 'nop': return function* () { /* nothing */ }
      case 'block': { const rs = s.body.map(b => this.compileStmt(b, sc)); return function* () { for (const r of rs) yield* r() } }
      case 'asg': {
        const lv = this.compileLV(s.lhs, sc)
        const r = this.withCap(lv.w, () => this.compileExpr(s.rhs, sc, Math.max(lv.w, this.width(s.rhs, sc))))
        if (s.nb) return function* () { el.sim.nba.push({ lv, v: r.f(), idx: lv.idx?.(), safe: !r.reads.length }) }
        return function* () { lv.set(r.f()) }
      }
      case 'if': {
        const c = this.withCap(Infinity, () => this.compileExpr(s.c, sc, 0)).f, t = this.compileStmt(s.t, sc), e = s.e ? this.compileStmt(s.e, sc) : null
        return function* () { if (c()) yield* t(); else if (e) yield* e() }
      }
      case 'case': {
        const xw = Math.max(this.width(s.x, sc), ...s.items.flatMap(i => (i.m || []).map(m => this.width(m, sc))))
        const x = this.compileExpr(s.x, sc, xw).f
        const wild = s.kind !== 'case'
        const items = s.items.map(it => ({
          ms: it.m ? it.m.map(m => ({ f: this.compileExpr(m, sc, xw).f, dc: wild && m.k === 'num' ? m.dc : 0 })) : null,
          run: this.compileStmt(it.s, sc),
        }))
        const def = items.find(i => !i.ms)
        return function* () {
          const v = mask(x(), xw)
          for (const it of items) {
            if (!it.ms) continue
            for (const m of it.ms) {
              const mv = mask(m.f(), xw)
              if (m.dc ? (v - bitw(v, m.dc, xw, 0)) === (mv - bitw(mv, m.dc, xw, 0)) : v === mv) { yield* it.run(); return }
            }
          }
          if (def) yield* def.run()
        }
      }
      case 'for': case 'while': case 'repeat': {
        const init = s.k === 'for' ? this.compileStmt(s.init, sc) : null
        const step = s.k === 'for' ? this.compileStmt(s.step, sc) : null
        const c = s.k === 'repeat' ? null : this.compileExpr(s.c, sc, 0).f
        const n = s.k === 'repeat' ? this.compileExpr(s.n, sc, 0).f : null
        const body = this.compileStmt(s.body, sc)
        const line = s.line, file = sc.mod.file
        return function* () {
          let guard = 0
          if (n) { for (let i = n(); i > 0; i--) { yield* body(); if (++guard > 1e6) throw new HdlError('repeat loop runs too long', line, file) } return }
          if (init) yield* init()
          while (c!()) {
            yield* body()
            if (step) yield* step()
            if (++guard > 1e6) throw new HdlError('Loop never ends (more than 1,000,000 iterations): check its condition', line, file)
          }
        }
      }
      case 'forever': {
        const body = this.compileStmt(s.body, sc), line = s.line, file = sc.mod.file
        return function* () {
          for (;;) {
            const t0 = el.sim.time, k0 = el.sim.waits
            yield* body()
            if (el.sim.time === t0 && el.sim.waits === k0) throw new HdlError('forever loop without a delay or event: it would hang the simulator', line, file)
          }
        }
      }
      case 'delay': {
        const d = this.compileExpr(s.d, sc, 0).f, then = this.compileStmt(s.s, sc)
        return function* () { yield { k: 'delay', t: Math.max(0, d()) }; yield* then() }
      }
      case 'event': {
        if (s.star) this.err('@(*) can only start an always block', s.line, sc)
        const fns = s.ev.map(e => this.compileExpr(e.e, sc, 0).f), edges = s.ev.map(e => e.edge), then = this.compileStmt(s.s, sc)
        return function* () { yield { k: 'event', fns, edges, olds: fns.map(f => f()) }; yield* then() }
      }
      case 'wait': {
        const c = this.compileExpr(s.c, sc, 0).f, then = this.compileStmt(s.s, sc)
        return function* () { if (!c()) yield { k: 'wait', c }; yield* then() }
      }
      case 'sys': return this.compileSys(s, sc)
    }
  }

  compileSys(s: Extract<Stmt, { k: 'sys' }>, sc: Scope): Run {
    const el = this
    const n = s.n
    if (sc.synth && !['$display', '$write', '$strobe', '$monitor'].includes(n)) this.err(`${n} is a testbench task and cannot be used in a design module`, s.line, sc)
    if (['$display', '$write', '$strobe', '$monitor', '$error', '$info', '$warning', '$fatal'].includes(n)) {
      const args = (n === '$fatal' && s.args[0] && s.args[0].k === 'num' ? s.args.slice(1) : s.args).map(a => (a.k === 'str' ? { str: a.s } : { str: null as string | null, ...this.compileExpr(a, sc, 0), signed: this.signed(a, sc) }))
      const fmt = () => format(args, sc.prefix)
      if (n === '$monitor') return function* () { el.sim.monitor = { fmt, last: null } }
      const nl = n !== '$write'
      const pre = n === '$error' ? 'ERROR: ' : n === '$warning' ? 'WARNING: ' : n === '$fatal' ? 'FATAL: ' : ''
      return function* () { el.sim.print(pre + fmt(), nl); if (n === '$fatal') { el.sim.finish(); yield { k: 'halt' } } }
    }
    if (n === '$finish' || n === '$stop') return function* () { el.sim.finish(); yield { k: 'halt' } }
    if (['$dumpfile', '$dumpvars', '$dumpon', '$dumpoff', '$timeformat', '$monitoron', '$monitoroff', '$printtimescale'].includes(n)) return function* () { /* waveform is always recorded */ }
    if (n === '$readmemh' || n === '$readmemb') this.err(`${n} needs a file: initialise the memory in an initial block instead`, s.line, sc)
    return this.err(`System task ${n} is not supported`, s.line, sc)
  }
}

function hasTiming(s: Stmt): boolean {
  switch (s.k) {
    case 'delay': case 'event': case 'wait': return true
    case 'block': return s.body.some(hasTiming)
    case 'if': return hasTiming(s.t) || (!!s.e && hasTiming(s.e))
    case 'case': return s.items.some(i => hasTiming(i.s))
    case 'for': case 'while': case 'repeat': case 'forever': return hasTiming(s.body)
    default: return false
  }
}

function bitw(a: number, b: number, w: number, op: 0 | 1 | 2) {
  // bitwise and / or / xor on up to 48-bit values (JS bit ops are 32-bit)
  a = mask(a, w); b = mask(b, w)
  const ah = Math.floor(a / 4294967296), al = a % 4294967296, bh = Math.floor(b / 4294967296), bl = b % 4294967296
  const f = (x: number, y: number) => (op === 0 ? (x & y) : op === 1 ? (x | y) : (x ^ y)) >>> 0
  return f(ah, bh) * 4294967296 + f(al, bl)
}

type FArg = { str: string | null; f?: () => number; w?: number; signed?: boolean }
function radix(v: number, w: number, base: number, pad: boolean) {
  let s = mask(v, w).toString(base)
  if (pad) { const n = Math.ceil(w / Math.log2(base)); s = s.padStart(n, '0') }
  return s
}
function fmtVal(a: FArg, spec: string, width: string, scope: string): string {
  const v = a.f ? a.f() : 0, w = a.w || 32
  const zero = width === '0'
  switch (spec) {
    case 'd': case 'D': case 'i': {
      const s = String(a.signed ? toSigned(mask(v, w), w) : mask(v, w))
      if (width && !zero) return s.padStart(+width)
      return zero ? s : s.padStart(String(P2[Math.min(w, 52)] - 1).length + (a.signed ? 1 : 0))
    }
    case 'b': case 'B': return radix(v, w, 2, !zero)
    case 'h': case 'x': return radix(v, w, 16, !zero)
    case 'H': case 'X': return radix(v, w, 16, !zero).toUpperCase()
    case 'o': case 'O': return radix(v, w, 8, !zero)
    case 'c': return String.fromCharCode(v & 255)
    case 's': { if (a.str !== null) return a.str; let x = mask(v, w), s = ''; while (x) { s = String.fromCharCode(x % 256) + s; x = Math.floor(x / 256) } return s }
    case 't': case 'T': return String(v).padStart(zero ? 0 : width ? +width : 1)
    case 'm': case 'M': return scope.replace(/\.$/, '') || 'top'
    case 'f': case 'e': case 'g': return String(v)
    default: return `%${spec}`
  }
}
function format(args: FArg[], scope: string): string {
  if (!args.length) return ''
  let out = '', i = 0
  while (i < args.length) {
    const a = args[i]
    if (a.str !== null) {
      i++
      out += a.str.replace(/%(\d*)([a-zA-Z%])/g, (_m, wd: string, sp: string) => {
        if (sp === '%') return '%'
        if (sp === 'm' || sp === 'M') return fmtVal({ str: null }, 'm', wd, scope)
        const nx = args[i]
        if (!nx) return `%${sp}`
        i++
        return fmtVal(nx, sp, wd, scope)
      })
    } else { out += fmtVal(a, 'd', '', scope); i++ }
  }
  return out
}

/* ─────────────────────────── simulator ─────────────────────────── */

/** x: for each value, a mask of the bits that are unknown */
export type Trace = { name: string; w: number; t: number[]; v: number[]; x?: number[]; dut: boolean; dir?: string; int: boolean }
type Proc = { gen: Generator<Wait, void, void>; make: Run; loop: boolean; line: number; file: number; id: number }

export class Simulator {
  time = 0
  out: string[] = []
  nba: { lv: LV; v: number; idx?: number; safe?: boolean }[] = []
  monitor: { fmt: () => string; last: string | null } | null = null
  waits = 0
  finished = false
  limited = false
  private dirty = false
  private seed = 0x2545f491
  private queue: { t: number; p: Proc; seq: number }[] = []
  private waiters: { p: Proc; w: Wait }[] = []
  private seqNo = 0
  traces: Trace[] = []
  private tr: { s: Sig; tr: Trace }[] = []
  steps = 0

  private lfsr = 0x1b873593
  /** variant 0 starts from zeros, 1 from ones, others from random bits; late: registers that miss the clock period */
  constructor(public el: Elab, public dutPrefix: string, private variant = 0, private late: Set<string> = new Set()) { el.sim = this; this.lfsr = (this.lfsr * (variant + 1)) >>> 0 || 1 }
  /** starting bits for something that nothing has set */
  pattern(w: number): number {
    if (this.variant === 0) return 0
    if (this.variant === 1) return P2[w] - 1
    let v = 0
    for (let k = 0; k < w; k++) { let x = this.lfsr; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.lfsr = x >>> 0; v = v * 2 + ((this.lfsr >>> 7) & 1) }
    return v
  }
  touch() { this.dirty = true }
  random() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x >>> 0; return this.seed }
  print(s: string, nl = true) {
    if (this.out.length > 4000) { if (this.out.length === 4001) this.out.push('… output truncated'); return }
    if (!nl && this.out.length) { this.pending += s; return }
    this.out.push(this.pending + s); this.pending = ''
  }
  pending = ''
  finish() { this.finished = true }

  runSync(r: Run, line: number, file: number) {
    const g = r()
    const x = g.next()
    if (!x.done) {
      if (x.value.k === 'halt') return
      throw new HdlError('Delays (#), @ and wait() are not allowed inside an always @(…) block of the design', line, file)
    }
  }

  settle() {
    const S = this.el.sigs
    const snap = new Float64Array(S.length)
    for (let pass = 0; pass < 400; pass++) {
      for (let i = 0; i < S.length; i++) snap[i] = S[i].val
      this.dirty = false
      for (const a of this.el.assigns) a.run()
      for (const c of this.el.comb) this.runSync(c.run, c.line, c.file)
      if (this.nba.length) this.applyNba()
      let same = true
      for (let i = 0; i < S.length; i++) if (snap[i] !== S[i].val) { same = false; break }
      if (same) return
    }
    throw new HdlError('Combinational loop: the outputs never settle. Look for a signal that depends on itself without a clock (e.g. assign a = ~a).')
  }

  applyNba() {
    const q = this.nba
    this.nba = []
    for (const n of q) {
      // a new value that arrives after the clock edge is only partly caught (clearing a register is the short path)
      const late = this.variant && this.late.size && !n.safe && n.v !== 0 ? n.lv.sigs.filter(s => !s.mem && this.late.has(s.name)) : []
      const old = late.map(s => s.val)
      n.lv.set(n.v, n.idx)
      late.forEach((s, k) => { const d = bitw(s.val, old[k], s.w, 2); if (d) s.val = bitw(s.val, bitw(d, this.pattern(s.w), s.w, 0), s.w, 2) })
    }
  }

  static fire(old: number, nv: number, edge: Ev['edge']) {
    if (edge === 'any') return old !== nv
    const o = old % 2, n = nv % 2
    return edge === 'pos' ? o === 0 && n === 1 : o === 1 && n === 0
  }

  propagate() {
    for (let iter = 0; ; iter++) {
      if (iter > 5000) throw new HdlError('The design keeps switching without time advancing (oscillation)')
      this.settle()
      const run: typeof this.el.seq = []
      for (const b of this.el.seq) {
        let hit = false
        for (let i = 0; i < b.fns.length; i++) { const nv = b.fns[i](); if (Simulator.fire(b.olds[i], nv, b.edges[i])) hit = true; b.olds[i] = nv }
        if (hit) run.push(b)
      }
      const wake: Proc[] = []
      this.waiters = this.waiters.filter(w => {
        if (w.w.k === 'event') {
          let hit = false
          const ev = w.w
          for (let i = 0; i < ev.fns.length; i++) { const nv = ev.fns[i](); if (Simulator.fire(ev.olds[i], nv, ev.edges[i])) hit = true; ev.olds[i] = nv }
          if (hit) { wake.push(w.p); return false }
        } else if (w.w.k === 'wait' && w.w.c()) { wake.push(w.p); return false }
        return true
      })
      if (!run.length && !wake.length && !this.nba.length) return
      for (const b of run) { b.ran = true; this.runSync(b.run, b.line, b.file) }
      for (const p of wake) this.resume(p)
      this.applyNba()
    }
  }

  resume(p: Proc) {
    for (let guard = 0; ; guard++) {
      if (++this.steps > 3e6) throw new HdlError('Simulation is too long (over 3 million steps): add $finish to the testbench', p.line, p.file)
      const r = p.gen.next()
      if (r.done) {
        if (!p.loop || this.finished) return
        if (guard > 0 && guard > 100000) throw new HdlError('always block without a delay runs forever', p.line, p.file)
        p.gen = p.make()
        const first = p.gen.next()
        if (first.done) throw new HdlError('This always block has no delay or event control: it would hang the simulator (add #delay or @(…))', p.line, p.file)
        this.handle(p, first.value)
        return
      }
      this.handle(p, r.value)
      return
    }
  }

  private handle(p: Proc, w: Wait) {
    this.waits++
    if (w.k === 'halt') return
    if (w.k === 'delay') { this.queue.push({ t: this.time + w.t, p, seq: this.seqNo++ }); return }
    this.waiters.push({ p, w })
  }

  record() {
    for (const x of this.tr) {
      const v = x.s.val, T = x.tr
      if (T.v.length && T.v[T.v.length - 1] === v) continue
      if (T.t.length && T.t[T.t.length - 1] === this.time) { T.v[T.v.length - 1] = v; if (T.v.length > 1 && T.v[T.v.length - 2] === v) { T.v.pop(); T.t.pop() } continue }
      if (T.t.length < 40000) { T.t.push(this.time); T.v.push(v) }
    }
  }

  flushMonitor() {
    if (!this.monitor) return
    const s = this.monitor.fmt()
    if (s !== this.monitor.last) { this.monitor.last = s; this.print(s) }
  }

  run(maxTime: number) {
    const el = this.el
    // trace every non-memory signal of the top module and of the design under test
    for (const s of el.sigs) {
      if (s.mem) continue
      const top = !s.scope
      const dut = !!this.dutPrefix && s.scope === this.dutPrefix
      if (!top && !dut) continue
      const tr: Trace = { name: s.name, w: s.w, t: [], v: [], dut: dut && !top, dir: s.dir, int: s.kind === 'integer' }
      this.traces.push(tr); this.tr.push({ s, tr })
    }
    for (const i of el.inits) i()
    if (this.variant) {
      const before = el.seq.map(b => b.fns.map(f => f()))
      for (const s of el.sigs) if (!s.set) { if (s.mem) s.mem = Object.assign(s.mem, s.mem.map(() => this.pattern(s.w))); else s.val = this.pattern(s.w) }
      // an unknown starting level is not a clock edge
      el.seq.forEach((b, i) => { b.olds = b.fns.map((f, k) => { const v = f(); return v === before[i][k] ? 0 : v }) })
    }
    el.procs.forEach((p, id) => this.queue.push({ t: 0, p: { gen: p.make(), make: p.make, loop: p.loop, line: p.line, file: p.file, id }, seq: this.seqNo++ }))
    this.propagate()
    for (const b of el.seq) b.olds = b.fns.map(f => f())
    this.record()
    let first = true
    while (!this.finished) {
      if (!this.queue.length) break
      let t = Infinity
      for (const q of this.queue) if (q.t < t) t = q.t
      if (t > maxTime) { this.limited = true; this.time = maxTime; break }
      this.time = t
      const ready = this.queue.filter(q => q.t === t).sort((a, b) => a.seq - b.seq)
      this.queue = this.queue.filter(q => q.t !== t)
      for (const r of ready) { if (this.finished) break; this.resume(r.p) }
      this.propagate()
      if (first) {
        // an asynchronous reset that is active from the start acts at once (X → 0 counts as an edge)
        first = false
        const now = el.seq.filter(b => b.fns.length > 1 && !b.ran && b.fns.some((f, k) => f() % 2 === (b.edges[k] === 'pos' ? 1 : 0)))
        for (const b of now) this.runSync(b.run, b.line, b.file)
        this.applyNba()
        this.propagate()
      }
      this.flushMonitor()
      this.record()
    }
    if (this.pending) { this.out.push(this.pending); this.pending = '' }
  }
}

/* ─────────────────────────── public API ─────────────────────────── */

export type Port = { name: string; dir: 'input' | 'output' | 'inout'; w: number; msb: number; lsb: number }
export type ModInfo = { name: string; ports: Port[]; insts: { name: string; mod: string }[]; file: number; line: number }
export type ParseResult = { mods: Map<string, Module>; info: ModInfo[] }

export function parseFiles(files: string[]): ParseResult {
  const mods = new Map<string, Module>()
  files.forEach((src, f) => {
    for (const m of new Parser(lex(src, f)).file()) {
      if (mods.has(m.name)) throw new HdlError(`Module '${m.name}' is defined twice`, m.line, f)
      mods.set(m.name, m)
    }
  })
  const info: ModInfo[] = []
  for (const m of mods.values()) {
    const el = new Elab(mods)
    let ports: Port[] = []
    try {
      el.instantiate(m, '', new Map(), false)
      ports = m.ports.map(n => { const s = el.byName.get(n)!; return { name: n, dir: s.dir!, w: s.w, msb: s.msb, lsb: s.lsb } })
    } catch { ports = m.ports.map(n => ({ name: n, dir: m.decls.get(n)?.dir || 'input', w: 1, msb: 0, lsb: 0 })) }
    info.push({ name: m.name, ports, insts: m.insts.map(i => ({ name: i.name, mod: i.mod })), file: m.file, line: m.line })
  }
  return { mods, info }
}

/** the top module of a file set: the one nobody instantiates (prefer one in `prefer` file) */
export function topOf(r: ParseResult, prefer?: number): string | null {
  const used = new Set(r.info.flatMap(i => i.insts.map(x => x.mod)))
  const tops = r.info.filter(i => !used.has(i.name))
  if (!tops.length) return null
  return (prefer !== undefined ? tops.filter(t => t.file === prefer).pop() : undefined)?.name ?? tops[tops.length - 1].name
}

export type SimResult = { out: string[]; traces: Trace[]; end: number; finished: boolean; limited: boolean; top: string; dut: string | null; dutInst: string | null
  /** signals that were never given a value */
  unset: string[]
  /** registers that missed the clock period in this run */
  late: string[]
}

/** Bits that differ between runs are unknown. */
const mergeTraces = (runs: Trace[][]): Trace[] => runs[0].map((base, i) => {
  const all = runs.map(r => r[i]).filter(Boolean)
  if (!base.t.length) return base
  const times = [...new Set(all.flatMap(t => t.t))].sort((a, b) => a - b), at = all.map(() => 0)
  const out: Trace = { ...base, t: [], v: [], x: [] }
  for (const t of times) {
    const vals = all.map((tr, k) => { while (at[k] + 1 < tr.t.length && tr.t[at[k] + 1] <= t) at[k]++; return tr.v[at[k]] })
    const x = vals.reduce((m, v) => (v === vals[0] ? m : bitw(m, bitw(v, vals[0], base.w, 2), base.w, 1)), 0)
    const v = x ? bitw(vals[0], P2[base.w] - 1 - x, base.w, 0) : vals[0], n = out.t.length - 1
    if (n >= 0 && out.v[n] === v && out.x![n] === x) continue
    out.t.push(t); out.v.push(v); out.x!.push(x)
  }
  return out
})

/** The testbench output with unknown digits as x. When runs disagree about a check, the check failed. */
const mergeOutput = (runs: string[][]): string[] => {
  const fails = (s: string) => /FAIL|ERROR|FATAL/.test(s)
  if (runs.some(r => r.length !== runs[0].length)) return runs.find(r => r.some(fails)) || runs[0]
  return runs[0].map((line, i) => {
    const all = runs.map(r => r[i])
    if (all.every(s => s === line)) return line
    const parts = all.map(s => s.split(/([\s=:,;()[\]|]+)/))
    if (parts.some(p => p.length !== parts[0].length)) return all.find(fails) || line
    return parts[0].map((tok, k) => {
      const v = parts.map(p => p[k])
      if (v.every(s => s === tok) || k % 2) return tok
      if (v.some(fails)) return v.find(fails)!
      if (v.every(s => s.length === tok.length && /^[0-9a-fA-F]+$/.test(s))) return [...tok].map((c, j) => (v.every(s => s[j] === c) ? c : 'x')).join('')
      return 'x'
    }).join('')
  })
}

/** simulate the testbench (file 1) with the design (file 0); late: registers of the design that miss the clock period */
export function simulate(design: string, tb: string, maxTime = 100000, late: string[] = []): SimResult {
  const r = parseFiles([design, tb])
  const top = topOf(r, 1)
  if (!top) throw new HdlError('No top-level module found')
  const topMod = r.mods.get(top)!
  if (topMod.file !== 1) throw new HdlError('The testbench must contain the top module (the one that instantiates your design)', 1, 1)
  const inst = topMod.insts.find(i => r.mods.get(i.mod)?.file === 0)
  const prefix = inst ? `${inst.name}.` : ''
  const go = (variant: number) => {
    const el = new Elab(r.mods)
    el.sim = new Simulator(el, prefix, variant, new Set(late.map(n => prefix + n)))
    el.instantiate(topMod, '', new Map(), false)
    el.sim.run(maxTime)
    return el.sim
  }
  const t0 = performance.now(), sim = go(0), runs = [sim]
  if (maxTime > 0) for (let k = 1; k < 5 && performance.now() - t0 < 2500; k++) {
    // a run that only fails for other starting values says nothing new about the design
    try { runs.push(go(k)) } catch (e) { if (!(e instanceof HdlError)) throw e }
  }
  const unset = sim.el.sigs.filter(s => !s.set && !s.mem && s.kind !== 'integer').map(s => s.name)
  return { out: mergeOutput(runs.map(s => s.out)), traces: mergeTraces(runs.map(s => s.traces)), unset, late, end: sim.time, finished: sim.finished, limited: sim.limited, top, dut: inst?.mod ?? null, dutInst: inst?.name ?? null }
}

/* ─────────────────────────── synthesis estimate ─────────────────────────── */

export type Tech = '180' | '90' | '45'
export const TECHS: Record<Tech, { name: string; vdd: number; a: number; d: number; p: number; row: number }> = {
  '180': { name: 'TSMC 180 nm', vdd: 1.8, a: 1, d: 1, p: 1, row: 5.04 },
  '90': { name: 'TSMC 90 nm', vdd: 1.2, a: 0.26, d: 0.45, p: 0.32, row: 2.52 },
  '45': { name: 'TSMC 45 nm', vdd: 1.0, a: 0.072, d: 0.24, p: 0.12, row: 1.4 },
}
export type SynthResult = {
  module: string; tech: Tech; clock: number
  /** registers whose data arrives after the clock period */
  late: string[]
  cells: { cell: Cell; n: number; area: number; power: number }[]
  count: number; area: number; power: number; leak: number; crit: number; fmax: number; slack: number
  path: { from: string; to: string; what: string }; regs: number; latches: string[]; notes: string[]; ports: Port[]
}

export function synthesize(design: string, tech: Tech, clockMHz: number, module?: string): SynthResult {
  const r = parseFiles([design])
  const top = module && r.mods.has(module) ? module : topOf(r, 0)
  if (!top) throw new HdlError('No module to synthesize')
  const m = r.mods.get(top)!
  const el = new Elab(r.mods)
  el.sim = new Simulator(el, '')
  const col = new Collector()
  el.col = col
  el.instantiate(m, '', new Map(), true)
  for (const { sig, reset } of col.regs.values()) col.add(reset ? 'DFFR' : 'DFF', sig.w)
  const T = TECHS[tech]
  const cells = (Object.keys(col.cells) as Cell[]).filter(c => col.cells[c]! > 0).map(c => ({ cell: c, n: col.cells[c]!, area: col.cells[c]! * CELLS[c].area * T.a, power: col.cells[c]! * CELLS[c].p * T.p * (clockMHz / 100) * (c === 'DFF' || c === 'DFFR' ? 1 : 0.35) }))
  const count = cells.reduce((a, c) => a + c.n, 0)
  const area = cells.reduce((a, c) => a + c.area, 0)
  const dyn = cells.reduce((a, c) => a + c.power, 0) / 1000
  const leak = (area * (tech === '180' ? 0.0004 : tech === '90' ? 0.004 : 0.02)) / 1000
  // static timing: arrival times through the combinational arcs
  const isReg = (s: Sig) => col.regs.has(s.id)
  const arr = new Map<number, number>()
  const via = new Map<number, { from: string; what: string }>()
  const tq = CELLS.DFF.d * T.d
  for (const s of el.sigs) arr.set(s.id, isReg(s) ? tq : 0)
  for (let it = 0; it < 60; it++) {
    let ch = false
    for (const a of col.arcs) {
      let best = 0, src = ''
      for (const f of a.from) { const v = arr.get(f.id) ?? 0; if (v >= best) { best = v; src = f.name } }
      const v = best + a.d * T.d
      for (const t of a.to) {
        if (isReg(t) && a.what === 'register input') continue
        if ((arr.get(t.id) ?? 0) < v - 1e-9) { arr.set(t.id, v); via.set(t.id, { from: via.get(sigByName(el, src)?.id ?? -1)?.from ?? src, what: a.what }); ch = true }
      }
    }
    if (!ch) break
  }
  const late = new Set<string>()
  let crit = 0, path = { from: '—', to: '—', what: '' }
  for (const a of col.arcs) {
    let best = 0, src = ''
    for (const f of a.from) { const v = arr.get(f.id) ?? 0; if (v >= best) { best = v; src = f.name } }
    for (const t of a.to) {
      const end = isReg(t) && a.what === 'register input' ? best + a.d * T.d + T_SETUP * T.d : null
      if (end !== null && end > 1000 / clockMHz) late.add(t.name)
      if (end !== null && end > crit) { crit = end; path = { from: via.get(sigByName(el, src)?.id ?? -1)?.from ?? (src || 'clock'), to: `${t.name} (D input)`, what: 'register to register' } }
    }
  }
  for (const s of el.sigs) if (s.dir === 'output' && !s.scope) {
    const v = arr.get(s.id) ?? 0
    if (v > crit) { crit = v; path = { from: via.get(s.id)?.from ?? s.name, to: s.name, what: isReg(s) ? 'clock to output' : 'input to output' } }
  }
  crit = Math.max(crit, 0.05 * T.d)
  const ports = m.ports.map(n => { const s = el.byName.get(n)!; return { name: n, dir: s.dir!, w: s.w, msb: s.msb, lsb: s.lsb } })
  return {
    module: top, tech, clock: clockMHz, late: [...late], cells, count, area, power: dyn + leak, leak, crit, fmax: 1000 / crit, slack: 1000 / clockMHz - crit, path,
    regs: [...col.regs.values()].reduce((a, r) => a + r.sig.w, 0), latches: [...col.latches], notes: [...col.notes], ports,
  }
}
function sigByName(el: Elab, n: string) { return el.byName.get(n) }
