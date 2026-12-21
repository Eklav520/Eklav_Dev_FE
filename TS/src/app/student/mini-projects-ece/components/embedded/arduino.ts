/* ECE Virtual Labs → Embedded Systems Lab: a small Arduino (C / C++ subset) compiler and a simulated Arduino Uno.
   The sketch is parsed and type-checked, then turned into JavaScript generator functions: delay() yields, so the
   simulator runs the sketch against a virtual clock and can show the board, the serial monitor and pin timing.
   User identifiers are prefixed (v_ / f_) and only the runtime object `$` is reachable from the generated code. */

export type CType = 'i8' | 'u8' | 'char' | 'i16' | 'u16' | 'i32' | 'u32' | 'float' | 'bool' | 'String' | 'void'
type ET = 'int' | 'char' | 'float' | 'str' | 'bool' | 'void' | 'obj' | 'fn' | 'arr'

export class CompileError extends Error { constructor(msg: string, public line: number) { super(msg) } }
export class SimError extends Error { constructor(msg: string, public line = 0) { super(msg) } }

/* ─────────────────────────── lexer + preprocessor ─────────────────────────── */

type Tok = { k: 'num' | 'str' | 'chr' | 'id' | 'op' | 'eof'; v: string; line: number; n?: number; f?: boolean }
type Macro = { params: string[] | null; body: Tok[] }
const OPS3 = ['<<=', '>>=']
const OPS2 = ['++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '&&', '||', '==', '!=', '<=', '>=', '<<', '>>', '->', '::']
const OPS1 = '+-*/%&|^!~<>=?:;,.(){}[]'
const ESC: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', "'": "'", '"': '"', a: '\x07', b: '\b', f: '\f', v: '\v' }

function rawLex(src: string, onDirective?: (text: string, line: number) => void): Tok[] {
  const toks: Tok[] = []
  const n = src.length
  let i = 0, line = 1, bol = true
  const readEsc = (): string => {
    const e = src[i + 1]
    if (e === 'x') { const m = /^[0-9a-fA-F]{1,2}/.exec(src.slice(i + 2)); i += 2 + (m ? m[0].length : 0); return String.fromCharCode(m ? parseInt(m[0], 16) : 0) }
    i += 2
    return ESC[e] ?? e
  }
  while (i < n) {
    const c = src[i]
    if (c === '\n') { line++; i++; bol = true; continue }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v') { i++; continue }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue }
    if (c === '/' && src[i + 1] === '*') {
      const j = src.indexOf('*/', i + 2), end = j < 0 ? n : j + 2
      for (let k = i; k < end; k++) if (src[k] === '\n') line++
      i = end; continue
    }
    if (c === '#' && bol && onDirective) {
      let j = i + 1, text = ''
      const start = line
      while (j < n && src[j] !== '\n') {
        if (src[j] === '\\' && (src[j + 1] === '\n' || (src[j + 1] === '\r' && src[j + 2] === '\n'))) { j += src[j + 1] === '\r' ? 3 : 2; line++; text += ' '; continue }
        text += src[j]; j++
      }
      onDirective(text, start); i = j; continue
    }
    bol = false
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(0[xX][0-9a-fA-F]+|0[bB][01]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([uUlLfF]*)/.exec(src.slice(i, i + 80))!
      const txt = m[1]
      let v: number, f = false
      if (/^0[xX]/.test(txt)) v = parseInt(txt.slice(2), 16)
      else if (/^0[bB]/.test(txt)) v = parseInt(txt.slice(2), 2)
      else if (/[.eE]/.test(txt)) { v = parseFloat(txt); f = true }
      else if (/^0[0-7]+$/.test(txt)) v = parseInt(txt, 8)
      else v = parseInt(txt, 10)
      if (/[fF]/.test(m[2])) f = true
      toks.push({ k: 'num', v: txt, n: v, f, line }); i += m[0].length; continue
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 200))!
      toks.push({ k: 'id', v: m[0], line }); i += m[0].length; continue
    }
    if (c === '"') {
      let s = ''
      i++
      while (i < n && src[i] !== '"') {
        if (src[i] === '\n') throw new CompileError('missing terminating " character', line)
        if (src[i] === '\\') s += readEsc(); else s += src[i++]
      }
      if (i >= n) throw new CompileError('missing terminating " character', line)
      i++
      toks.push({ k: 'str', v: s, line }); continue
    }
    if (c === "'") {
      let s = ''
      i++
      while (i < n && src[i] !== "'") {
        if (src[i] === '\n') throw new CompileError("missing terminating ' character", line)
        if (src[i] === '\\') s += readEsc(); else s += src[i++]
      }
      i++
      if (!s.length) throw new CompileError('empty character constant', line)
      toks.push({ k: 'chr', v: s, n: s.charCodeAt(0), line }); continue
    }
    const three = src.slice(i, i + 3), two = src.slice(i, i + 2)
    if (OPS3.includes(three)) { toks.push({ k: 'op', v: three, line }); i += 3; continue }
    if (OPS2.includes(two)) { toks.push({ k: 'op', v: two, line }); i += 2; continue }
    if (OPS1.includes(c)) { toks.push({ k: 'op', v: c, line }); i++; continue }
    throw new CompileError(`stray '${c}' in program`, line)
  }
  return toks
}

function expand(toks: Tok[], macros: Map<string, Macro>, depth = 0): Tok[] {
  if (!macros.size) return toks
  const out: Tok[] = []
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]
    const m = t.k === 'id' ? macros.get(t.v) : undefined
    if (!m || depth > 16) { out.push(t); continue }
    if (m.params) {
      const nx = toks[i + 1]
      if (!nx || nx.k !== 'op' || nx.v !== '(') { out.push(t); continue }
      const args: Tok[][] = [[]]
      let d = 0, j = i + 2
      for (; j < toks.length; j++) {
        const o = toks[j].k === 'op' ? toks[j].v : ''
        if (o === '(') d++
        else if (o === ')') { if (d === 0) break; d-- }
        else if (o === ',' && d === 0) { args.push([]); continue }
        args[args.length - 1].push(toks[j])
      }
      const body = m.body.flatMap(b => { const k = b.k === 'id' ? m.params!.indexOf(b.v) : -1; return k >= 0 ? args[k] || [] : [b] }).map(b => ({ ...b, line: t.line }))
      out.push(...expand(body, macros, depth + 1))
      i = j
    } else out.push(...expand(m.body.map(b => ({ ...b, line: t.line })), macros, depth + 1))
  }
  return out
}

function lex(src: string): Tok[] {
  const macros = new Map<string, Macro>()
  const toks = rawLex(src.replace(/\r\n?/g, '\n'), (text, line) => {
    const m = /^\s*(\w+)\s*([\s\S]*)$/.exec(text)
    if (!m) return
    if (m[1] === 'define') {
      const d = /^([A-Za-z_]\w*)(\(([^)]*)\))?\s*([\s\S]*)$/.exec(m[2])
      if (!d) throw new CompileError('macro names must be identifiers', line)
      macros.set(d[1], { params: d[2] ? d[3].split(',').map(s => s.trim()).filter(Boolean) : null, body: rawLex(d[4]).map(t => ({ ...t, line })) })
    } else if (m[1] === 'undef') macros.delete(m[2].trim())
    else if (m[1] === 'include') {
      const lib = /[<"]([^>"]+)[>"]/.exec(m[2])?.[1] || ''
      if (lib && !KNOWN_LIBS.includes(lib.replace(/\.h$/, ''))) throw new CompileError(`${lib}: library not available in the simulator (supported: ${KNOWN_LIBS.map(l => l + '.h').join(', ')})`, line)
    }
    // #pragma, #ifdef … are ignored
  })
  const out = expand(toks, macros)
  out.push({ k: 'eof', v: '', line: out.length ? out[out.length - 1].line : 1 })
  return out
}
const KNOWN_LIBS = ['Arduino', 'LiquidCrystal', 'LiquidCrystal_I2C', 'Wire', 'Servo', 'SPI', 'math', 'avr/interrupt', 'avr/io', 'stdint', 'stdlib', 'string']

/* ─────────────────────────── parser ─────────────────────────── */

type TypeInfo = { ct: CType; cls?: string; konst: boolean; stat: boolean; ref: boolean }
type Node = { t: string; line: number; [k: string]: any }
const TYPE_WORDS = new Set(['void', 'bool', 'boolean', 'char', 'byte', 'int', 'short', 'long', 'unsigned', 'signed', 'float', 'double', 'word', 'String', 'size_t',
  'uint8_t', 'int8_t', 'uint16_t', 'int16_t', 'uint32_t', 'int32_t', 'uint64_t', 'int64_t'])
const QUALIFIERS = new Set(['const', 'static', 'volatile', 'register', 'inline', 'extern', 'constexpr', 'unsigned', 'signed'])
const CLASSES = new Set(['LiquidCrystal', 'LiquidCrystal_I2C', 'Servo'])
const PREC: Record<string, number> = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 }
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='])

function toCtype(words: string[]): CType {
  const w = new Set(words)
  if (w.has('float') || w.has('double')) return 'float'
  if (w.has('String')) return 'String'
  if (w.has('bool') || w.has('boolean')) return 'bool'
  if (w.has('void')) return 'void'
  if (w.has('byte') || w.has('uint8_t')) return 'u8'
  if (w.has('int8_t')) return 'i8'
  if (w.has('char')) return w.has('unsigned') ? 'u8' : 'char'
  if (w.has('uint16_t') || w.has('word')) return 'u16'
  if (w.has('int16_t') || w.has('short')) return w.has('unsigned') ? 'u16' : 'i16'
  if (w.has('long') || w.has('int32_t') || w.has('int64_t')) return w.has('unsigned') ? 'u32' : 'i32'
  if (w.has('uint32_t') || w.has('size_t') || w.has('uint64_t')) return 'u32'
  return w.has('unsigned') ? 'u16' : 'i16'
}

class Parser {
  i = 0
  enums = new Set<string>()
  constructor(private toks: Tok[]) {}
  peek(o = 0) { return this.toks[Math.min(this.i + o, this.toks.length - 1)] }
  next() { return this.toks[Math.min(this.i++, this.toks.length - 1)] }
  isOp(v: string, o = 0) { const t = this.peek(o); return t.k === 'op' && t.v === v }
  isKw(v: string, o = 0) { const t = this.peek(o); return t.k === 'id' && t.v === v }
  err(msg: string, t = this.peek()): never { throw new CompileError(msg, t.line) }
  expect(v: string) {
    const t = this.peek()
    if (t.k !== 'op' || t.v !== v) {
      const near = t.k === 'eof' ? 'end of input' : `'${t.k === 'str' ? '"' + t.v + '"' : t.v}'`
      const prev = this.toks[this.i - 1]
      // a missing ';' is reported on the line of the statement it ends, like the Arduino IDE
      this.err(`expected '${v}' before ${near}`, v === ';' && prev ? prev : t)
    }
    return this.next()
  }
  expectId() { const t = this.peek(); if (t.k !== 'id') this.err(`expected an identifier before '${t.v || 'end of input'}'`); return this.next() }
  isTypeWord(t: Tok) { return t.k === 'id' && (TYPE_WORDS.has(t.v) || QUALIFIERS.has(t.v) || CLASSES.has(t.v) || this.enums.has(t.v)) }
  isDeclStart(o = 0) {
    const t = this.peek(o)
    if (!this.isTypeWord(t)) return false
    // String(x) / int(x) / byte(x) at the start of a statement are expressions, not declarations
    if (TYPE_WORDS.has(t.v) && this.isOp('(', o + 1)) return false
    return true
  }

  parseType(): TypeInfo {
    const words: string[] = []
    let cls: string | undefined, konst = false, stat = false, ref = false
    for (;;) {
      const t = this.peek()
      if (t.k !== 'id') break
      if (t.v === 'const' || t.v === 'constexpr') { konst = true; this.next(); continue }
      if (t.v === 'static') { stat = true; this.next(); continue }
      if (t.v === 'volatile' || t.v === 'register' || t.v === 'inline' || t.v === 'extern') { this.next(); continue }
      if (CLASSES.has(t.v) && !words.length && !cls) { cls = t.v; this.next(); continue }
      if (this.enums.has(t.v) && !words.length && !cls) { words.push('int'); this.next(); continue }
      if (TYPE_WORDS.has(t.v) || t.v === 'unsigned' || t.v === 'signed') { words.push(t.v); this.next(); continue }
      break
    }
    if (!words.length && !cls) this.err(`'${this.peek().v}' does not name a type`)
    let ct: CType = cls ? 'void' : toCtype(words)
    let ptr = false
    while (this.isOp('*')) { ptr = true; this.next(); if (this.isKw('const')) this.next() }
    if (this.isOp('&')) { ref = true; this.next() }
    if (ptr) {
      if (ct === 'char' || ct === 'u8') ct = 'String'
      else this.err('pointers are not supported in the simulator (use arrays instead)')
    }
    return { ct, cls, konst, stat, ref }
  }

  program(): Node[] {
    const out: Node[] = []
    while (this.peek().k !== 'eof') {
      if (this.isOp(';')) { this.next(); continue }
      const t = this.peek()
      if (t.k === 'id' && ['struct', 'class', 'typedef', 'union', 'template', 'namespace'].includes(t.v)) this.err(`'${t.v}' is not supported in the simulator`)
      if (t.k === 'id' && t.v === 'enum') { out.push(this.parseEnum()); continue }
      if (t.k === 'id' && !this.isTypeWord(t)) this.err(`'${t.v}' does not name a type`)
      const ty = this.parseType()
      const name = this.expectId()
      // `LiquidCrystal lcd(12, 11, …);` is an object with constructor arguments, not a function
      if (this.isOp('(') && !ty.cls) { out.push(this.parseFunc(ty, name)); continue }
      out.push(this.parseDeclRest(ty, name))
    }
    return out
  }

  parseEnum(): Node {
    const line = this.next().line
    if (this.peek().k === 'id') this.enums.add(this.next().v)
    this.expect('{')
    const items: { name: string; e?: Node }[] = []
    while (!this.isOp('}')) {
      const name = this.expectId().v
      let e: Node | undefined
      if (this.isOp('=')) { this.next(); e = this.tern() }
      items.push({ name, e })
      if (this.isOp(',')) this.next(); else break
    }
    this.expect('}'); this.expect(';')
    return { t: 'enum', line, items }
  }

  parseFunc(ret: TypeInfo, name: Tok): Node {
    this.expect('(')
    const params: { ty: TypeInfo; name: string; arr: boolean }[] = []
    if (this.isKw('void') && this.isOp(')', 1)) this.next()
    while (!this.isOp(')')) {
      const ty = this.parseType()
      const pn = this.peek().k === 'id' ? this.next().v : `_p${params.length}`
      let arr = false
      while (this.isOp('[')) { this.next(); while (!this.isOp(']')) this.next(); this.expect(']'); arr = true }
      if (this.isOp('=')) this.err('default arguments are not supported in the simulator')
      params.push({ ty, name: pn, arr })
      if (this.isOp(',')) this.next(); else break
    }
    this.expect(')')
    if (this.isOp(';')) { this.next(); return { t: 'proto', line: name.line, name: name.v, ret, params } }
    const body = this.block()
    return { t: 'func', line: name.line, name: name.v, ret, params, body }
  }

  parseDeclRest(ty: TypeInfo, first: Tok): Node {
    const items: Node[] = []
    let nameTok = first
    for (;;) {
      const dims: (Node | null)[] = []
      while (this.isOp('[')) { this.next(); dims.push(this.isOp(']') ? null : this.tern()); this.expect(']') }
      let init: Node | undefined, ctor: Node[] | undefined
      if (this.isOp('=')) { this.next(); init = this.isOp('{') ? this.initList() : this.assign() }
      else if (this.isOp('(')) { this.next(); ctor = []; while (!this.isOp(')')) { ctor.push(this.assign()); if (this.isOp(',')) this.next(); else break } this.expect(')') }
      else if (this.isOp('{')) init = this.initList()
      items.push({ t: 'item', line: nameTok.line, name: nameTok.v, dims, init, ctor })
      if (!this.isOp(',')) break
      this.next()
      while (this.isOp('*')) this.next()
      nameTok = this.expectId()
    }
    this.expect(';')
    return { t: 'decl', line: first.line, ty, items }
  }

  initList(): Node {
    const line = this.expect('{').line
    const items: Node[] = []
    while (!this.isOp('}')) {
      items.push(this.isOp('{') ? this.initList() : this.assign())
      if (this.isOp(',')) this.next(); else break
    }
    this.expect('}')
    return { t: 'init', line, items }
  }

  block(): Node {
    const line = this.expect('{').line
    const body: Node[] = []
    while (!this.isOp('}')) {
      if (this.peek().k === 'eof') this.err("expected '}' at end of input")
      body.push(this.stmt())
    }
    this.next()
    return { t: 'block', line, body }
  }

  stmt(): Node {
    const t = this.peek()
    const line = t.line
    if (t.k === 'op' && t.v === '{') return this.block()
    if (t.k === 'op' && t.v === ';') { this.next(); return { t: 'empty', line } }
    if (t.k === 'id') {
      switch (t.v) {
        case 'if': {
          this.next(); this.expect('('); const c = this.expr(); this.expect(')')
          const a = this.stmt()
          let b: Node | undefined
          if (this.isKw('else')) { this.next(); b = this.stmt() }
          return { t: 'if', line, c, a, b }
        }
        case 'while': { this.next(); this.expect('('); const c = this.expr(); this.expect(')'); return { t: 'while', line, c, body: this.stmt() } }
        case 'do': {
          this.next(); const body = this.stmt()
          if (!this.isKw('while')) this.err("expected 'while' after 'do' body")
          this.next(); this.expect('('); const c = this.expr(); this.expect(')'); this.expect(';')
          return { t: 'do', line, c, body }
        }
        case 'for': {
          this.next(); this.expect('(')
          let init: Node | undefined
          if (this.isOp(';')) this.next()
          else if (this.isDeclStart()) { const ty = this.parseType(); init = this.parseDeclRest(ty, this.expectId()) }
          else { init = { t: 'expr', line, e: this.expr() }; this.expect(';') }
          const c = this.isOp(';') ? undefined : this.expr()
          this.expect(';')
          const inc = this.isOp(')') ? undefined : this.expr()
          this.expect(')')
          return { t: 'for', line, init, c, inc, body: this.stmt() }
        }
        case 'switch': {
          this.next(); this.expect('('); const e = this.expr(); this.expect(')'); this.expect('{')
          const cases: { v: Node | null; body: Node[]; line: number }[] = []
          while (!this.isOp('}')) {
            if (this.isKw('case')) { const l = this.next().line; const v = this.tern(); this.expect(':'); cases.push({ v, body: [], line: l }) }
            else if (this.isKw('default')) { const l = this.next().line; this.expect(':'); cases.push({ v: null, body: [], line: l }) }
            else { if (!cases.length) this.err("statement before the first 'case' label"); cases[cases.length - 1].body.push(this.stmt()) }
          }
          this.next()
          return { t: 'switch', line, e, cases }
        }
        case 'break': this.next(); this.expect(';'); return { t: 'break', line }
        case 'continue': this.next(); this.expect(';'); return { t: 'continue', line }
        case 'return': { this.next(); const e = this.isOp(';') ? undefined : this.expr(); this.expect(';'); return { t: 'return', line, e } }
        case 'goto': this.err("'goto' is not supported in the simulator")
      }
      if (this.isDeclStart()) { const ty = this.parseType(); return this.parseDeclRest(ty, this.expectId()) }
    }
    const e = this.expr()
    this.expect(';')
    return { t: 'expr', line, e }
  }

  expr(): Node {
    let e = this.assign()
    while (this.isOp(',')) { const line = this.next().line; e = { t: 'comma', line, a: e, b: this.assign() } }
    return e
  }
  assign(): Node {
    const a = this.tern()
    const t = this.peek()
    if (t.k === 'op' && ASSIGN.has(t.v)) { this.next(); return { t: 'asg', line: t.line, op: t.v, a, b: this.assign() } }
    return a
  }
  tern(): Node {
    const c = this.bin(1)
    if (!this.isOp('?')) return c
    const line = this.next().line
    const a = this.assign(); this.expect(':')
    return { t: 'tern', line, c, a, b: this.assign() }
  }
  bin(min: number): Node {
    let a = this.unary()
    for (;;) {
      const t = this.peek()
      const p = t.k === 'op' ? PREC[t.v] : undefined
      if (p === undefined || p < min) return a
      this.next()
      a = { t: 'bin', line: t.line, op: t.v, a, b: this.bin(p + 1) }
    }
  }
  unary(): Node {
    const t = this.peek()
    if (t.k === 'op') {
      if (t.v === '++' || t.v === '--') { this.next(); return { t: 'pre', line: t.line, op: t.v, a: this.unary() } }
      if (t.v === '!' || t.v === '~' || t.v === '-' || t.v === '+') { this.next(); return { t: 'un', line: t.line, op: t.v, a: this.unary() } }
      if (t.v === '&' || t.v === '*') this.err('pointers are not supported in the simulator')
      if (t.v === '(' && this.isTypeWord(this.peek(1)) && !(TYPE_WORDS.has(this.peek(1).v) && this.isOp('(', 2))) {
        this.next(); const ty = this.parseType(); this.expect(')')
        return { t: 'cast', line: t.line, ty, a: this.unary() }
      }
    }
    if (t.k === 'id' && t.v === 'sizeof') {
      this.next()
      if (this.isOp('(') && this.isTypeWord(this.peek(1))) { this.next(); const ty = this.parseType(); this.expect(')'); return { t: 'sizeof', line: t.line, ty } }
      return { t: 'sizeof', line: t.line, a: this.unary() }
    }
    return this.postfix(this.primary())
  }
  postfix(e: Node): Node {
    for (;;) {
      const t = this.peek()
      if (t.k !== 'op') return e
      if (t.v === '(') {
        this.next()
        const args: Node[] = []
        while (!this.isOp(')')) { args.push(this.assign()); if (this.isOp(',')) this.next(); else break }
        this.expect(')')
        e = { t: 'call', line: t.line, f: e, args }
      } else if (t.v === '[') { this.next(); const i = this.expr(); this.expect(']'); e = { t: 'idx', line: t.line, a: e, i } }
      else if (t.v === '.' || t.v === '->') { this.next(); e = { t: 'mem', line: t.line, a: e, name: this.expectId().v } }
      else if (t.v === '++' || t.v === '--') { this.next(); e = { t: 'post', line: t.line, op: t.v, a: e } }
      else return e
    }
  }
  primary(): Node {
    const t = this.next()
    if (t.k === 'num') return { t: 'num', line: t.line, n: t.n, f: t.f }
    if (t.k === 'chr') return { t: 'chr', line: t.line, n: t.n }
    if (t.k === 'str') {
      let v = t.v
      while (this.peek().k === 'str') v += this.next().v
      return { t: 'str', line: t.line, v }
    }
    if (t.k === 'id') {
      // function-style casts: int(x), byte(x), float(x) …
      if (TYPE_WORDS.has(t.v) && t.v !== 'String' && this.isOp('(')) {
        this.next(); const a = this.expr(); this.expect(')')
        return { t: 'cast', line: t.line, ty: { ct: toCtype([t.v]), konst: false, stat: false, ref: false }, a }
      }
      return { t: 'id', line: t.line, name: t.v }
    }
    if (t.k === 'op' && t.v === '(') { const e = this.expr(); this.expect(')'); return e }
    if (t.k === 'eof') throw new CompileError('expected an expression at end of input', t.line)
    throw new CompileError(`expected an expression before '${t.v}'`, t.line)
  }
}

/* ─────────────────────────── code generator ─────────────────────────── */

type Var = { js: string; ct: CType; dims: number; lens: number[]; cls?: string; konst?: boolean; cv?: number; slen?: number }
type R = { c: string; t: ET; v?: Var; lv?: string; cls?: string }
type FnSig = { name: string; ret: CType; params: { ty: TypeInfo; name: string; arr: boolean }[]; defined: boolean; line: number }

const SIZE: Record<CType, number> = { i8: 1, u8: 1, char: 1, bool: 1, i16: 2, u16: 2, i32: 4, u32: 4, float: 4, String: 6, void: 1 }
const etOf = (ct: CType): ET => (ct === 'float' ? 'float' : ct === 'String' ? 'str' : ct === 'char' ? 'char' : ct === 'bool' ? 'bool' : ct === 'void' ? 'void' : 'int')
const num = (v: number, t: ET = 'int'): R => ({ c: String(v), t })
const CONSTS: Record<string, R> = {
  HIGH: num(1), LOW: num(0), INPUT: num(0), OUTPUT: num(1), INPUT_PULLUP: num(2), LED_BUILTIN: num(13), true: num(1, 'bool'), false: num(0, 'bool'),
  A0: num(14), A1: num(15), A2: num(16), A3: num(17), A4: num(18), A5: num(19), DEC: num(10), HEX: num(16), OCT: num(8), BIN: num(2),
  CHANGE: num(1), FALLING: num(2), RISING: num(3), PI: num(Math.PI, 'float'), TWO_PI: num(2 * Math.PI, 'float'), HALF_PI: num(Math.PI / 2, 'float'),
  DEG_TO_RAD: num(Math.PI / 180, 'float'), RAD_TO_DEG: num(180 / Math.PI, 'float'), NULL: num(0), LSBFIRST: num(0), MSBFIRST: num(1),
  NOT_AN_INTERRUPT: num(-1), DEFAULT: num(1), EXTERNAL: num(0), INTERNAL: num(3),
}
/* builtin → [min args, max args, return type]; 'num' = float if any argument is float */
const BUILTIN: Record<string, [number, number, ET | 'num']> = {
  pinMode: [2, 2, 'void'], digitalWrite: [2, 2, 'void'], digitalRead: [1, 1, 'int'], analogRead: [1, 1, 'int'], analogWrite: [2, 2, 'void'], analogReference: [1, 1, 'void'],
  millis: [0, 0, 'int'], micros: [0, 0, 'int'], map: [5, 5, 'int'], constrain: [3, 3, 'num'], min: [2, 2, 'num'], max: [2, 2, 'num'], abs: [1, 1, 'num'], sq: [1, 1, 'num'],
  sqrt: [1, 1, 'float'], pow: [2, 2, 'float'], sin: [1, 1, 'float'], cos: [1, 1, 'float'], tan: [1, 1, 'float'], atan: [1, 1, 'float'], atan2: [2, 2, 'float'],
  exp: [1, 1, 'float'], log: [1, 1, 'float'], log10: [1, 1, 'float'], fabs: [1, 1, 'float'], floor: [1, 1, 'float'], ceil: [1, 1, 'float'], round: [1, 1, 'int'],
  random: [1, 2, 'int'], randomSeed: [1, 1, 'void'], tone: [2, 3, 'void'], noTone: [1, 1, 'void'], pulseIn: [2, 3, 'int'],
  attachInterrupt: [3, 3, 'void'], detachInterrupt: [1, 1, 'void'], digitalPinToInterrupt: [1, 1, 'int'], interrupts: [0, 0, 'void'], noInterrupts: [0, 0, 'void'],
  bitRead: [2, 2, 'int'], bit: [1, 1, 'int'], highByte: [1, 1, 'int'], lowByte: [1, 1, 'int'],
  isDigit: [1, 1, 'bool'], isAlpha: [1, 1, 'bool'], isAlphaNumeric: [1, 1, 'bool'], isSpace: [1, 1, 'bool'], isUpperCase: [1, 1, 'bool'], isLowerCase: [1, 1, 'bool'],
  shiftOut: [4, 4, 'void'],
}
const BIT_MUT: Record<string, number> = { bitSet: 2, bitClear: 2, bitWrite: 3 }
const CLASS_METHODS: Record<string, Record<string, ET>> = {
  Serial: { begin: 'void', end: 'void', print: 'int', println: 'int', write: 'int', available: 'int', availableForWrite: 'int', read: 'int', peek: 'int', flush: 'void',
    readString: 'str', readStringUntil: 'str', parseInt: 'int', parseFloat: 'float', setTimeout: 'void' },
  LCD: { begin: 'void', init: 'void', backlight: 'void', noBacklight: 'void', print: 'int', write: 'int', setCursor: 'void', clear: 'void', home: 'void', display: 'void',
    noDisplay: 'void', cursor: 'void', noCursor: 'void', blink: 'void', noBlink: 'void', scrollDisplayLeft: 'void', scrollDisplayRight: 'void', leftToRight: 'void',
    rightToLeft: 'void', autoscroll: 'void', noAutoscroll: 'void', createChar: 'void' },
  Servo: { attach: 'int', detach: 'void', write: 'void', writeMicroseconds: 'void', read: 'int', attached: 'bool' },
}
const clsKey = (c: string) => (c.startsWith('LiquidCrystal') ? 'LCD' : c)
/* String methods: return type, or 'mut' for methods that change the string in place */
const STRING_METHODS: Record<string, ET | 'mut'> = {
  length: 'int', toInt: 'int', toFloat: 'float', charAt: 'char', indexOf: 'int', lastIndexOf: 'int', substring: 'str', equals: 'bool', equalsIgnoreCase: 'bool',
  startsWith: 'bool', endsWith: 'bool', c_str: 'str', compareTo: 'int', isEmpty: 'bool',
  trim: 'mut', toUpperCase: 'mut', toLowerCase: 'mut', replace: 'mut', remove: 'mut', concat: 'mut', setCharAt: 'mut',
}

class Gen {
  scopes: Map<string, Var>[] = [new Map()]
  funcs = new Map<string, FnSig>()
  hoist: string[] = []
  tmp = 0
  uid = 0
  inGlobal = false
  called = new Map<string, number>()
  fnRet: CType = 'void'

  lookup(name: string) { for (let k = this.scopes.length - 1; k >= 0; k--) { const v = this.scopes[k].get(name); if (v) return v } return undefined }
  declare(name: string, v: Var, line: number) {
    const top = this.scopes[this.scopes.length - 1]
    if (top.has(name)) throw new CompileError(`redeclaration of '${name}'`, line)
    top.set(name, v)
  }
  t() { return `$t${this.tmp++}` }

  conv(ct: CType, r: R, line: number): string {
    if (r.t === 'arr' || r.t === 'obj' || r.t === 'fn') throw new CompileError(`cannot convert ${r.t === 'arr' ? 'an array' : r.t === 'fn' ? 'a function' : 'an object'} to '${CT_NAME[ct]}'`, line)
    if (r.t === 'void') throw new CompileError('void value not ignored as it ought to be', line)
    if (ct === 'String') return r.t === 'str' ? r.c : `$.toStr(${r.c},"${r.t}")`
    if (r.t === 'str') {
      if (ct === 'char' && /^"(.|\\.)"$/.test(r.c)) return String(JSON.parse(r.c).charCodeAt(0))
      throw new CompileError(`invalid conversion from 'String' to '${CT_NAME[ct]}'`, line)
    }
    if (ct === 'float') return r.c
    if (ct === 'bool') return `(${r.c}?1:0)`
    if (ct === 'void') throw new CompileError('variable or field declared void', line)
    return `$.${ct}(${r.c})`
  }
  str(r: R, line: number) {
    if (r.t === 'str') return r.c
    if (r.t === 'arr' || r.t === 'obj' || r.t === 'fn' || r.t === 'void') throw new CompileError('invalid operands to binary +', line)
    return `$.toStr(${r.c},"${r.t}")`
  }
  numeric(r: R, line: number, what: string) {
    if (r.t === 'arr' || r.t === 'obj' || r.t === 'fn' || r.t === 'void' || r.t === 'str') throw new CompileError(`invalid operand${r.t === 'str' ? " of type 'String'" : ''} to ${what}`, line)
  }

  constEval(n: Node): number {
    switch (n.t) {
      case 'num': case 'chr': return n.n
      case 'id': { const v = this.lookup(n.name); if (v?.cv !== undefined) return v.cv; const c = CONSTS[n.name]; if (c) return +c.c; break }
      case 'un': { const a = this.constEval(n.a); return n.op === '-' ? -a : n.op === '~' ? ~a : n.op === '!' ? +!a : a }
      case 'bin': {
        const a = this.constEval(n.a), b = this.constEval(n.b)
        switch (n.op) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return Math.trunc(a / b); case '%': return a % b; case '<<': return a << b; case '>>': return a >> b; case '|': return a | b; case '&': return a & b; case '^': return a ^ b }
        break
      }
      case 'sizeof': return +this.sizeofExpr(n).c
      case 'cast': return this.constEval(n.a)
    }
    throw new CompileError('array size must be a constant', n.line)
  }

  sizeofExpr(n: Node): R {
    if (n.ty) return num(SIZE[(n.ty as TypeInfo).ct] || 2)
    const a: Node = n.a
    if (a.t === 'id') {
      const v = this.lookup(a.name)
      if (v) {
        if (v.dims) return num(v.lens.reduce((x, y) => x * y, 1) * SIZE[v.ct])
        if (v.slen !== undefined) return num(v.slen + 1)
        return num(SIZE[v.ct])
      }
    }
    if (a.t === 'idx') {
      let base: Node = a, k = 0
      while (base.t === 'idx') { base = base.a; k++ }
      const v = base.t === 'id' ? this.lookup(base.name) : undefined
      if (v && v.dims >= k) return num(v.lens.slice(k).reduce((x, y) => x * y, 1) * SIZE[v.ct])
    }
    const r = this.expr(a)
    return num(r.t === 'float' ? 4 : r.t === 'char' || r.t === 'bool' ? 1 : r.t === 'str' ? 6 : 2)
  }

  /* assignable location: setup code (temps), the JS reference and the C type */
  lval(n: Node, what: string): { pre: string; ref: string; ct: CType } {
    if (n.t === 'id') {
      const v = this.lookup(n.name)
      if (!v) { this.expr(n); throw new CompileError(`lvalue required as ${what}`, n.line) }
      if (v.konst) throw new CompileError(`assignment of read-only variable '${n.name}'`, n.line)
      if (v.dims) throw new CompileError(`invalid array assignment to '${n.name}'`, n.line)
      if (v.cls) throw new CompileError(`cannot assign to object '${n.name}'`, n.line)
      return { pre: '', ref: v.js, ct: v.ct }
    }
    if (n.t === 'idx') {
      const base = this.expr(n.a)
      if (base.t === 'str') throw new CompileError('changing single characters of a String is not supported; use setCharAt()', n.line)
      if (base.t !== 'arr' || !base.v) throw new CompileError('subscripted value is not an array', n.line)
      if (base.v.konst) throw new CompileError('assignment of read-only location', n.line)
      if (base.v.dims > 1) throw new CompileError('invalid array assignment', n.line)
      const ix = this.expr(n.i); this.numeric(ix, n.line, 'array subscript')
      const ta = this.t(), ti = this.t()
      return { pre: `${ta}=${base.c},${ti}=$.ck(${ta},${ix.c}),`, ref: `${ta}[${ti}]`, ct: base.v.ct }
    }
    throw new CompileError(`lvalue required as ${what}`, n.line)
  }

  binop(op: string, a: R, b: R, line: number): R {
    if (op === '&&' || op === '||') return { c: `+(!!(${a.c})${op}!!(${b.c}))`, t: 'bool' }
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
      if (a.t === 'str' || b.t === 'str') {
        const jo = op === '==' ? '===' : op === '!=' ? '!==' : op
        return { c: `+(${this.str(a, line)}${jo}${this.str(b, line)})`, t: 'bool' }
      }
      this.numeric(a, line, `'${op}'`); this.numeric(b, line, `'${op}'`)
      return { c: `+(${a.c}${op === '==' ? '===' : op === '!=' ? '!==' : op}${b.c})`, t: 'bool' }
    }
    if (op === '+' && (a.t === 'str' || b.t === 'str')) return { c: `(${this.str(a, line)}+${this.str(b, line)})`, t: 'str' }
    this.numeric(a, line, `binary '${op}'`); this.numeric(b, line, `binary '${op}'`)
    const fl = a.t === 'float' || b.t === 'float'
    if (['%', '&', '|', '^', '<<', '>>'].includes(op) && fl) throw new CompileError(`invalid operands of types 'float' to binary '${op}'`, line)
    if (op === '/') return fl ? { c: `(${a.c}/${b.c})`, t: 'float' } : { c: `$.idiv(${a.c},${b.c})`, t: 'int' }
    if (op === '%') return { c: `$.imod(${a.c},${b.c})`, t: 'int' }
    return { c: `(${a.c}${op}${b.c})`, t: fl ? 'float' : 'int' }
  }

  assign(op: string, a: Node, b: Node, line: number): R {
    const L = this.lval(a, 'left operand of assignment')
    const rv = this.expr(b)
    let val: R = rv
    if (op !== '=') {
      if (L.ct === 'String' && op !== '+=') throw new CompileError(`invalid operator '${op}' for String`, line)
      val = this.binop(op.slice(0, -1), { c: L.ref, t: etOf(L.ct) }, rv, line)
    }
    return { c: `(${L.pre}${L.ref}=${this.conv(L.ct, val, line)})`, t: etOf(L.ct) }
  }

  incdec(n: Node, post: boolean): R {
    const L = this.lval(n.a, n.op === '++' ? 'increment operand' : 'decrement operand')
    if (L.ct === 'String') throw new CompileError(`invalid operand to '${n.op}'`, n.line)
    const nv = this.conv(L.ct, { c: `${L.ref}${n.op === '++' ? '+' : '-'}1`, t: etOf(L.ct) }, n.line)
    if (!post) return { c: `(${L.pre}${L.ref}=${nv})`, t: etOf(L.ct) }
    const tv = this.t()
    return { c: `(${L.pre}${tv}=${L.ref},${L.ref}=${nv},${tv})`, t: etOf(L.ct) }
  }

  call(n: Node): R {
    const f: Node = n.f
    const line = n.line
    if (f.t === 'mem') return this.method(f, n.args, line)
    if (f.t !== 'id') throw new CompileError('expression cannot be used as a function', line)
    const name: string = f.name
    if (this.lookup(name)) throw new CompileError(`'${name}' cannot be used as a function`, line)
    const sig = this.funcs.get(name)
    if (sig) {
      if (this.inGlobal) throw new CompileError(`'${name}()' cannot be called in a global initializer in the simulator; call it from setup()`, line)
      if (n.args.length !== sig.params.length) throw new CompileError(`too ${n.args.length < sig.params.length ? 'few' : 'many'} arguments to function '${name}'`, line)
      const args = n.args.map((a: Node, k: number) => {
        const r = this.expr(a), p = sig.params[k]
        if (p.arr) { if (r.t !== 'arr' && r.t !== 'str') throw new CompileError(`argument ${k + 1} of '${name}' must be an array`, a.line); return r.c }
        if (p.ty.cls) { if (r.t !== 'obj') throw new CompileError(`argument ${k + 1} of '${name}' must be a ${p.ty.cls}`, a.line); return r.c }
        return this.conv(p.ty.ct, r, a.line)
      })
      this.called.set(name, this.called.get(name) ?? line)
      return { c: `(yield* f_${name}(${args.join(',')}))`, t: etOf(sig.ret) }
    }
    if (name === 'delay' || name === 'delayMicroseconds') {
      if (n.args.length !== 1) throw new CompileError(`'${name}' takes 1 argument`, line)
      if (this.inGlobal) throw new CompileError(`'${name}()' cannot be called in a global initializer`, line)
      const a = this.expr(n.args[0]); this.numeric(a, line, name)
      return { c: `(yield $.${name === 'delay' ? 'dly' : 'dlyu'}(${a.c}))`, t: 'void' }
    }
    if (name === 'F') {
      if (n.args.length !== 1) throw new CompileError("'F()' takes 1 argument", line)
      return this.expr(n.args[0])
    }
    if (name === 'String') {
      if (n.args.length < 1 || n.args.length > 2) throw new CompileError("'String()' takes 1 or 2 arguments", line)
      const a = this.expr(n.args[0])
      if (a.t === 'arr' || a.t === 'obj' || a.t === 'fn' || a.t === 'void') throw new CompileError('invalid argument to String()', line)
      const d = n.args[1] ? this.expr(n.args[1]).c : 'undefined'
      return { c: `$.toStr(${a.c},"${a.t}",${d})`, t: 'str' }
    }
    if (name in BIT_MUT) {
      if (n.args.length !== BIT_MUT[name]) throw new CompileError(`'${name}' takes ${BIT_MUT[name]} arguments`, line)
      const L = this.lval(n.args[0], `first argument of ${name}`)
      const rest = n.args.slice(1).map((a: Node) => this.expr(a).c)
      return { c: `(${L.pre}${L.ref}=${this.conv(L.ct, { c: `$.b.${name}(${L.ref},${rest.join(',')})`, t: 'int' }, line)})`, t: 'int' }
    }
    const b = BUILTIN[name]
    if (!b) throw new CompileError(`'${name}' was not declared in this scope`, line)
    if (n.args.length < b[0] || n.args.length > b[1]) throw new CompileError(`wrong number of arguments to '${name}' (expected ${b[0] === b[1] ? b[0] : `${b[0]} or ${b[1]}`})`, line)
    const args: R[] = n.args.map((a: Node) => this.expr(a))
    args.forEach((a, k) => { if (!(name === 'attachInterrupt' && k === 1)) this.numeric(a, line, `'${name}'`) })
    if (name === 'attachInterrupt' && args[1].t !== 'fn') throw new CompileError('the second argument of attachInterrupt must be the name of a function', line)
    const ret: ET = b[2] === 'num' ? (args.some(a => a.t === 'float') ? 'float' : 'int') : b[2]
    return { c: `$.b.${name}(${args.map(a => a.c).join(',')})`, t: ret }
  }

  method(f: Node, argn: Node[], line: number): R {
    const recv = this.expr(f.a)
    const args = argn.map(a => this.expr(a))
    args.forEach(a => { if (a.t === 'fn' || a.t === 'void') throw new CompileError('invalid argument', line) })
    const al = `[${args.map(a => a.c).join(',')}]`, tl = JSON.stringify(args.map(a => a.t))
    if (recv.t === 'obj') {
      const ms = CLASS_METHODS[clsKey(recv.cls!)]
      if (!ms || !(f.name in ms)) throw new CompileError(`'class ${recv.cls}' has no member named '${f.name}'`, line)
      return { c: `$.mc(${recv.c},"${f.name}",${al},${tl})`, t: ms[f.name] }
    }
    if (recv.t === 'str') {
      const m = STRING_METHODS[f.name]
      if (!m) throw new CompileError(`'class String' has no member named '${f.name}'`, line)
      const call = `$.sm(${recv.c},"${f.name}",${al},${tl})`
      if (m === 'mut') {
        if (!recv.lv) throw new CompileError(`'${f.name}()' changes the String, so it must be called on a String variable`, line)
        return { c: `(${recv.lv}=${call},0)`, t: 'void' }
      }
      return { c: call, t: m }
    }
    throw new CompileError(`request for member '${f.name}', which is of non-class type`, line)
  }

  expr(n: Node): R {
    switch (n.t) {
      case 'num': return { c: String(n.n), t: n.f ? 'float' : 'int' }
      case 'chr': return { c: String(n.n), t: 'char' }
      case 'str': return { c: JSON.stringify(n.v), t: 'str' }
      case 'id': {
        const v = this.lookup(n.name)
        if (v) {
          if (v.cls) return { c: v.js, t: 'obj', cls: v.cls, v }
          if (v.dims) return { c: v.js, t: 'arr', v }
          return { c: v.js, t: etOf(v.ct), v, lv: v.konst ? undefined : v.js }
        }
        if (this.funcs.has(n.name)) { this.called.set(n.name, this.called.get(n.name) ?? n.line); return { c: `f_${n.name}`, t: 'fn' } }
        if (n.name in CONSTS) return CONSTS[n.name]
        if (/^B[01]{1,8}$/.test(n.name)) return num(parseInt(n.name.slice(1), 2))
        if (n.name === 'Serial') return { c: '$.Serial', t: 'obj', cls: 'Serial' }
        if (n.name in BUILTIN || n.name === 'delay') throw new CompileError(`'${n.name}' is a function: call it with ( )`, n.line)
        throw new CompileError(`'${n.name}' was not declared in this scope`, n.line)
      }
      case 'bin': return this.binop(n.op, this.expr(n.a), this.expr(n.b), n.line)
      case 'un': {
        const a = this.expr(n.a)
        if (n.op === '!') { if (a.t === 'str') throw new CompileError("no match for 'operator!' on a String", n.line); return { c: `+!(${a.c})`, t: 'bool' } }
        this.numeric(a, n.line, `unary '${n.op}'`)
        if (n.op === '~') { if (a.t === 'float') throw new CompileError("wrong type argument to bit-complement", n.line); return { c: `(~${a.c})`, t: 'int' } }
        if (n.op === '-') return { c: `(-${a.c})`, t: a.t === 'float' ? 'float' : 'int' }
        return { c: a.c, t: a.t === 'float' ? 'float' : 'int' }
      }
      case 'pre': return this.incdec(n, false)
      case 'post': return this.incdec(n, true)
      case 'asg': return this.assign(n.op, n.a, n.b, n.line)
      case 'tern': {
        const c = this.expr(n.c), a = this.expr(n.a), b = this.expr(n.b)
        if (a.t === 'str' || b.t === 'str') return { c: `(${c.c}?${this.str(a, n.line)}:${this.str(b, n.line)})`, t: 'str' }
        return { c: `(${c.c}?${a.c}:${b.c})`, t: a.t === 'float' || b.t === 'float' ? 'float' : a.t === b.t ? a.t : 'int' }
      }
      case 'comma': { const a = this.expr(n.a), b = this.expr(n.b); return { c: `(${a.c},${b.c})`, t: b.t } }
      case 'call': return this.call(n)
      case 'idx': {
        const base = this.expr(n.a), ix = this.expr(n.i)
        this.numeric(ix, n.line, 'array subscript')
        if (base.t === 'str') return { c: `$.sx(${base.c},${ix.c})`, t: 'char' }
        if (base.t !== 'arr' || !base.v) throw new CompileError('subscripted value is neither an array nor a String', n.line)
        const v = base.v
        const c = `$.ix(${base.c},${ix.c})`
        if (v.dims > 1) return { c, t: 'arr', v: { ...v, dims: v.dims - 1, lens: v.lens.slice(1) } }
        return { c, t: etOf(v.ct) }
      }
      case 'mem': throw new CompileError(`'${n.name}' is not a function: member variables are not supported`, n.line)
      case 'cast': {
        const a = this.expr(n.a), ct: CType = (n.ty as TypeInfo).ct
        if ((n.ty as TypeInfo).cls) throw new CompileError('invalid cast', n.line)
        return { c: this.conv(ct, a, n.line), t: etOf(ct) }
      }
      case 'sizeof': return this.sizeofExpr(n)
      case 'init': throw new CompileError('unexpected { … } initializer here', n.line)
    }
    throw new CompileError(`unsupported expression '${n.t}'`, n.line)
  }

  /* array initializer → nested JS array literal with converted elements */
  initArr(init: Node, ct: CType, lens: number[], line: number): string {
    if (init.t === 'str' && (ct === 'char' || ct === 'u8')) return `$.strArr(${JSON.stringify(init.v)},${lens[0] || 0})`
    if (init.t !== 'init') throw new CompileError('array must be initialized with a brace-enclosed initializer', line)
    if (lens.length > 1) return `[${init.items.map((x: Node) => this.initArr(x, ct, lens.slice(1), line)).join(',')}]`
    return `[${init.items.map((x: Node) => { if (x.t === 'init') throw new CompileError('too many braces around initializer', line); return this.conv(ct, this.expr(x), x.line) }).join(',')}]`
  }

  decl(d: Node, global: boolean): string {
    const ty: TypeInfo = d.ty
    const parts: string[] = []
    for (const it of d.items as Node[]) {
      const name: string = it.name
      if (CONSTS[name] || BUILTIN[name] || name === 'Serial') throw new CompileError(`'${name}' is a reserved Arduino name`, it.line)
      const statLocal = ty.stat && !global
      const js = statLocal ? `s${this.uid++}_${name}` : `v_${name}`
      let code: string
      const v: Var = { js, ct: ty.ct, dims: 0, lens: [], konst: ty.konst }
      if (ty.cls) {
        v.cls = ty.cls
        if (it.dims.length) throw new CompileError('arrays of objects are not supported in the simulator', it.line)
        const args = (it.ctor || []).map((a: Node) => { const r = this.expr(a); this.numeric(r, a.line, `the ${ty.cls} constructor`); return r.c })
        code = `$.mk("${ty.cls}",[${args.join(',')}])`
      } else if (it.dims.length) {
        if (ty.ct === 'void') throw new CompileError(`declaration of '${name}' as array of void`, it.line)
        const strInit = it.init?.t === 'str' && (ty.ct === 'char' || ty.ct === 'u8') && it.dims.length === 1
        // char names[][10] = {"Red", "Green"} → an array of Strings
        if ((ty.ct === 'char' || ty.ct === 'u8') && it.dims.length === 2 && it.init?.t === 'init' && it.init.items.every((x: Node) => x.t === 'str')) {
          const n0 = it.dims[0] ? this.constEval(it.dims[0]) : it.init.items.length
          v.ct = 'String'; v.dims = 1; v.lens = [n0]
          code = `$.fit([${it.init.items.map((x: Node) => JSON.stringify(x.v)).join(',')}],[${n0}],"")`
          this.declare(name, v, it.line)
          if (statLocal) this.hoist.push(`let ${js}=${code};`); else parts.push(`${js}=${code}`)
          continue
        }
        const lens: number[] = it.dims.map((x: Node | null, k: number) => {
          if (x) { const n = this.constEval(x); if (!(n > 0)) throw new CompileError(`size of array '${name}' is not positive`, it.line); return n }
          if (k > 0) throw new CompileError(`array '${name}' needs a size for dimension ${k + 1}`, it.line)
          if (!it.init) throw new CompileError(`storage size of '${name}' isn't known`, it.line)
          return strInit ? it.init.v.length + 1 : it.init.t === 'init' ? it.init.items.length : 0
        })
        if (strInit) {
          // char msg[] = "hello" behaves like a String in the simulator
          v.ct = 'String'; v.slen = lens[0] - 1
          code = JSON.stringify(it.init.v)
        } else {
          v.dims = lens.length; v.lens = lens
          code = it.init ? `$.fit(${this.initArr(it.init, ty.ct, lens, it.line)},${JSON.stringify(lens)},${ty.ct === 'String' ? '""' : 0})` : `$.arr(${JSON.stringify(lens)},${ty.ct === 'String' ? '""' : 0})`
        }
      } else {
        if (ty.ct === 'void') throw new CompileError(`variable or field '${name}' declared void`, it.line)
        if (it.init?.t === 'init') {
          if (it.init.items.length !== 1) throw new CompileError(`scalar '${name}' initialized with a list`, it.line)
          it.init = it.init.items[0]
        }
        const init = it.init ? this.expr(it.init) : undefined
        code = init ? this.conv(ty.ct, init, it.line) : ty.ct === 'String' ? '""' : '0'
        if (init && ty.ct === 'String' && init.t === 'str' && it.init.t === 'str') v.slen = it.init.v.length
        if (ty.konst && it.init && ty.ct !== 'String') { try { v.cv = this.constEval(it.init) } catch { /* not a constant */ } }
        if (it.ctor) {
          if (it.ctor.length !== 1) throw new CompileError(`bad initializer for '${name}'`, it.line)
          code = this.conv(ty.ct, this.expr(it.ctor[0]), it.line)
        }
      }
      this.declare(name, v, it.line)
      if (statLocal) this.hoist.push(`let ${js}=${code};`)
      else parts.push(`${js}=${code}`)
    }
    return parts.length ? `let ${parts.join(',')}` : ''
  }

  sub(s: Node): string {
    if (s.t === 'block') return this.stmt(s)
    this.scopes.push(new Map())
    const c = `{${this.stmt(s)}}`
    this.scopes.pop()
    return c
  }

  stmt(s: Node): string {
    const L = `$.L=${s.line};`
    switch (s.t) {
      case 'block': {
        this.scopes.push(new Map())
        const c = s.body.map((x: Node) => this.stmt(x)).join('\n')
        this.scopes.pop()
        return `{${c}}`
      }
      case 'empty': return ';'
      case 'decl': { const c = this.decl(s, false); return c ? `${L}${c};` : '' }
      case 'enum': throw new CompileError('enums must be declared outside functions', s.line)
      case 'expr': return `${L}${this.expr(s.e).c};`
      case 'if': return `${L}if(${this.cond(s.c)})${this.sub(s.a)}${s.b ? `else ${this.sub(s.b)}` : ''}`
      case 'while': return `${L}while(${this.cond(s.c)}){if($.step())yield 0;${this.sub(s.body)}}`
      case 'do': return `${L}do{if($.step())yield 0;${this.sub(s.body)}}while(${this.cond(s.c)});`
      case 'for': {
        this.scopes.push(new Map())
        const init = s.init ? (s.init.t === 'decl' ? this.decl(s.init, false) : this.expr(s.init.e).c) : ''
        const c = s.c ? this.cond(s.c) : ''
        const inc = s.inc ? this.expr(s.inc).c : ''
        const body = this.sub(s.body)
        this.scopes.pop()
        return `${L}for(${init};${c};${inc}){if($.step())yield 0;${body}}`
      }
      case 'switch': {
        const e = this.expr(s.e); this.numeric(e, s.line, 'switch')
        this.scopes.push(new Map())
        const cases = s.cases.map((k: { v: Node | null; body: Node[]; line: number }) => {
          const head = k.v ? `case ${this.constEval(k.v)}:` : 'default:'
          return head + k.body.map(x => this.stmt(x)).join('\n')
        }).join('\n')
        this.scopes.pop()
        return `${L}switch(${e.c}){${cases}}`
      }
      case 'break': return 'break;'
      case 'continue': return 'continue;'
      case 'return': {
        if (!s.e) return 'return;'
        if (this.fnRet === 'void') { const r = this.expr(s.e); if (r.t !== 'void') throw new CompileError("return-statement with a value, in function returning 'void'", s.line); return `${L}${r.c};return;` }
        return `${L}return ${this.conv(this.fnRet, this.expr(s.e), s.line)};`
      }
    }
    throw new CompileError(`unsupported statement '${s.t}'`, s.line)
  }
  cond(n: Node) { const r = this.expr(n); if (r.t === 'void') throw new CompileError('could not convert a void value to bool', n.line); return r.t === 'str' ? `(${r.c}).length` : r.c }

  func(f: Node): string {
    this.scopes.push(new Map())
    this.fnRet = (f.ret as TypeInfo).ct
    const ps: string[] = [], convs: string[] = []
    for (const p of f.params as FnSig['params']) {
      const js = `v_${p.name}`
      ps.push(js)
      if (p.arr) this.declare(p.name, { js, ct: p.ty.ct, dims: 1, lens: [0] }, f.line)
      else if (p.ty.cls) this.declare(p.name, { js, ct: 'void', dims: 0, lens: [], cls: p.ty.cls }, f.line)
      else { this.declare(p.name, { js, ct: p.ty.ct, dims: 0, lens: [], konst: p.ty.konst }, f.line); convs.push(`${js}=${this.conv(p.ty.ct, { c: js, t: etOf(p.ty.ct) }, f.line)};`) }
    }
    const body = (f.body.body as Node[]).map(x => this.stmt(x)).join('\n')
    this.scopes.pop()
    return `function* f_${f.name}(${ps.join(',')}){${convs.join('')}if($.step())yield 0;\n${body}\n}`
  }

  program(ast: Node[]): string {
    for (const n of ast) {
      if (n.t !== 'func' && n.t !== 'proto') continue
      const prev = this.funcs.get(n.name)
      if (prev && prev.defined && n.t === 'func') throw new CompileError(`redefinition of '${n.name}()' (overloaded functions are not supported in the simulator)`, n.line)
      if (prev && prev.params.length !== n.params.length) throw new CompileError(`conflicting declaration of '${n.name}()'`, n.line)
      if (BUILTIN[n.name] || n.name === 'delay' || n.name === 'String') throw new CompileError(`'${n.name}' is an Arduino function and cannot be redefined`, n.line)
      this.funcs.set(n.name, { name: n.name, ret: (n.ret as TypeInfo).ct, params: n.params, defined: (prev?.defined ?? false) || n.t === 'func', line: n.line })
    }
    if (!this.funcs.get('setup')?.defined) throw new CompileError("undefined reference to 'setup': every sketch needs a void setup() function", 1)
    if (!this.funcs.get('loop')?.defined) throw new CompileError("undefined reference to 'loop': every sketch needs a void loop() function", 1)
    const out: string[] = []
    for (const n of ast) {
      if (n.t === 'decl') { this.inGlobal = true; const c = this.decl(n, true); this.inGlobal = false; if (c) out.push(`$.L=${n.line};${c};`) }
      else if (n.t === 'enum') {
        let k = 0
        for (const it of n.items as { name: string; e?: Node }[]) {
          if (it.e) k = this.constEval(it.e)
          this.declare(it.name, { js: `v_${it.name}`, ct: 'i16', dims: 0, lens: [], konst: true, cv: k }, n.line)
          out.push(`const v_${it.name}=${k};`)
          k++
        }
      }
    }
    for (const n of ast) if (n.t === 'func') out.push(this.func(n))
    for (const [name, line] of this.called) if (!this.funcs.get(name)?.defined) throw new CompileError(`undefined reference to '${name}()'`, line)
    const temps = this.tmp ? `let ${Array.from({ length: this.tmp }, (_, k) => `$t${k}`).join(',')};` : ''
    return `"use strict";${temps}\n${this.hoist.join('\n')}\n${out.join('\n')}\nreturn {setup:f_setup,loop:f_loop};`
  }
}
const CT_NAME: Record<CType, string> = { i8: 'int8_t', u8: 'byte', char: 'char', i16: 'int', u16: 'unsigned int', i32: 'long', u32: 'unsigned long', float: 'float', bool: 'bool', String: 'String', void: 'void' }

export type Program = { factory: ($: Uno) => { setup: () => Generator<number, any, any>; loop: () => Generator<number, any, any> }; js: string }
export type CompileResult = { ok: true; prog: Program; bytes: number; globals: number } | { ok: false; error: string; line: number }

export function compile(src: string): CompileResult {
  try {
    const p = new Parser(lex(src))
    const ast = p.program()
    const g = new Gen()
    const js = g.program(ast)
    // eslint-disable-next-line no-new-func
    const factory = new Function('$', js) as Program['factory']
    // rough sizes so the output looks like the Arduino IDE's summary
    const globals = ast.filter(n => n.t === 'decl').reduce((s, n) => s + (n.items as Node[]).length * 4, 0) + 200
    const bytes = 444 + Math.round(js.length * 0.9)
    return { ok: true, prog: { factory, js }, bytes, globals }
  } catch (e) {
    if (e instanceof CompileError) return { ok: false, error: e.message, line: e.line }
    return { ok: false, error: `internal compiler error: ${(e as Error).message}`, line: 0 }
  }
}

/* ─────────────────────────── the board ─────────────────────────── */

export type Dev =
  | { k: 'led'; id: string; pin: number; color: string; label: string }
  | { k: 'rgb'; id: string; r: number; g: number; b: number; label: string }
  | { k: 'traffic'; id: string; r: number; y: number; g: number; label: string }
  | { k: 'button'; id: string; pin: number; pull: 'up' | 'down'; label: string }
  | { k: 'pot'; id: string; pin: number; label: string }
  | { k: 'lm35'; id: string; pin: number; label: string }
  | { k: 'ldr'; id: string; pin: number; label: string }
  | { k: 'buzzer'; id: string; pin: number; label: string }
  | { k: 'servo'; id: string; pin: number; label: string }
  | { k: 'lcd'; id: string; pins: number[]; label: string }
  | { k: 'seg7'; id: string; pins: number[]; label: string }
  | { k: 'sonar'; id: string; trig: number; echo: number; label: string }
export type Hardware = { id: string; name: string; devs: Dev[] }
export type Inputs = Record<string, number>

export const PWM_PINS = [3, 5, 6, 9, 10, 11]
export const pinName = (p: number) => (p < 0 ? 'not connected' : p >= 14 ? `A${p - 14}` : `D${p}`)
const MODE_NAME = ['INPUT', 'OUTPUT', 'INPUT_PULLUP']
export type PinEvent = { t: number; v: number }

class SerialPort {
  baud = 0
  rx: number[] = []
  constructor(private u: Uno) {}
  begin(a: number[]) { this.baud = a[0] || 9600 }
  end() { this.baud = 0 }
  print(a: any[], t: string[]) { if (!a.length) return 0; const s = fmt(a[0], t[0], a[1]); this.u.out(s); return s.length }
  println(a: any[], t: string[]) { const s = (a.length ? fmt(a[0], t[0], a[1]) : '') + '\n'; this.u.out(s); return s.length + 1 }
  write(a: any[], t: string[]) { const s = t[0] === 'str' ? String(a[0]) : String.fromCharCode(a[0] & 255); this.u.out(s); return s.length }
  available() { return this.rx.length }
  availableForWrite() { return 63 }
  read() { return this.rx.length ? this.rx.shift()! : -1 }
  peek() { return this.rx.length ? this.rx[0] : -1 }
  flush() { /* nothing buffered */ }
  setTimeout() { /* reads never block in the simulator */ }
  readString() { const s = String.fromCharCode(...this.rx); this.rx = []; return s }
  readStringUntil(a: number[]) { const k = this.rx.indexOf(a[0]); const part = k < 0 ? this.rx.splice(0) : this.rx.splice(0, k + 1).slice(0, -1); return String.fromCharCode(...part) }
  parseInt() {
    while (this.rx.length && !(/[-0-9]/.test(String.fromCharCode(this.rx[0])))) this.rx.shift()
    let s = ''
    if (this.rx[0] === 45) s += String.fromCharCode(this.rx.shift()!)
    while (this.rx.length && /[0-9]/.test(String.fromCharCode(this.rx[0]))) s += String.fromCharCode(this.rx.shift()!)
    return parseInt(s, 10) || 0
  }
  parseFloat() {
    while (this.rx.length && !(/[-0-9.]/.test(String.fromCharCode(this.rx[0])))) this.rx.shift()
    let s = ''
    while (this.rx.length && /[-0-9.]/.test(String.fromCharCode(this.rx[0]))) s += String.fromCharCode(this.rx.shift()!)
    return parseFloat(s) || 0
  }
}

export class LCD {
  cols = 16
  rows = 2
  buf: string[] = [' '.repeat(40), ' '.repeat(40)]
  cx = 0
  cy = 0
  on = true
  light = true
  cursorOn = false
  begun = false
  offset = 0
  constructor(public args: number[], public i2c: boolean) {}
  begin(a: number[]) { this.cols = a[0] || 16; this.rows = Math.min(4, a[1] || 2); this.buf = Array.from({ length: this.rows }, () => ' '.repeat(40)); this.begun = true; this.cx = this.cy = 0 }
  init() { this.begun = true }
  backlight() { this.light = true }
  noBacklight() { this.light = false }
  put(s: string) {
    for (const ch of s) {
      if (this.cy >= this.rows || this.cx >= 40) { this.cx++; continue }
      const row = this.buf[this.cy]
      this.buf[this.cy] = row.slice(0, this.cx) + (ch.charCodeAt(0) < 32 ? ' ' : ch) + row.slice(this.cx + 1)
      this.cx++
    }
  }
  print(a: any[], t: string[]) { if (!a.length) return 0; const s = fmt(a[0], t[0], a[1]); this.put(s); return s.length }
  write(a: any[], t: string[]) { const s = t[0] === 'str' ? String(a[0]) : String.fromCharCode(a[0] & 255); this.put(s); return 1 }
  setCursor(a: number[]) { this.cx = Math.max(0, Math.trunc(a[0])); this.cy = Math.max(0, Math.trunc(a[1])) }
  clear() { this.buf = this.buf.map(() => ' '.repeat(40)); this.cx = this.cy = 0; this.offset = 0 }
  home() { this.cx = this.cy = 0; this.offset = 0 }
  display() { this.on = true }
  noDisplay() { this.on = false }
  cursor() { this.cursorOn = true }
  noCursor() { this.cursorOn = false }
  blink() { this.cursorOn = true }
  noBlink() { /* the cursor block does not blink here */ }
  scrollDisplayLeft() { this.offset = (this.offset + 1) % 40 }
  scrollDisplayRight() { this.offset = (this.offset + 39) % 40 }
  leftToRight() { /* default */ }
  rightToLeft() { /* not modelled */ }
  autoscroll() { /* not modelled */ }
  noAutoscroll() { /* default */ }
  createChar() { /* custom characters are shown as blanks */ }
  text() { return this.buf.map(r => (r + r).slice(this.offset, this.offset + this.cols)) }
}

export class ServoObj {
  pin = -1
  angle = 90
  constructor(private u: Uno) {}
  attach(a: number[]) { this.u.pinOk(a[0]); this.pin = a[0]; this.u.mode[a[0]] = 1; this.u.rev++; this.u.servos.push(this); this.u.record(this.pin, this.angle / 180); return 1 }
  detach() { this.u.servos = this.u.servos.filter(s => s !== this); this.pin = -1 }
  write(a: number[]) {
    let v = Math.trunc(a[0])
    if (v >= 544) v = Math.round(((v - 544) / (2400 - 544)) * 180)
    this.angle = Math.max(0, Math.min(180, v))
    if (this.pin >= 0) this.u.record(this.pin, this.angle / 180)
  }
  writeMicroseconds(a: number[]) { this.write([Math.max(544, a[0])]) }
  read() { return this.angle }
  attached() { return this.pin >= 0 ? 1 : 0 }
}

/* Arduino's print formatting: 2 decimals for floats, bases for integers, characters for char */
export function fmt(v: any, t: string, d?: number): string {
  if (t === 'str') return String(v)
  if (typeof v !== 'number') return String(v)
  if (t === 'char' && d === undefined) return String.fromCharCode(v & 255)
  if (t === 'float') {
    if (Number.isNaN(v)) return 'nan'
    if (!Number.isFinite(v)) return v > 0 ? 'inf' : '-inf'
    const dd = d === undefined ? 2 : Math.max(0, Math.min(10, Math.trunc(d)))
    return v.toFixed(dd)
  }
  if (t === 'bool' && d === undefined) return v ? '1' : '0'
  if (d === undefined || d === 10) return String(Math.trunc(v))
  if (d >= 2 && d <= 36) return (v < 0 ? v >>> 0 : Math.trunc(v)).toString(d).toUpperCase()
  return String(Math.trunc(v))
}

function prng(seed: number) {
  let s = seed >>> 0 || 1
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** The breadboard, as the running sketch sees it. */
export type Bus = { volts: (u: Uno, p: number) => number; isFloating: (u: Uno, p: number) => boolean; noisy: (p: number) => boolean; sonarOn: (u: Uno, p: number) => string | null }

export class Uno {
  us = 0
  L = 0
  n = 0
  lim = 1e9
  T = 0
  mode: number[] = Array(20).fill(0)
  outv: number[] = Array(20).fill(0)
  pwm: (number | null)[] = Array(20).fill(null)
  hist: PinEvent[][] = Array.from({ length: 20 }, () => [])
  serialText = ''
  txAt = -1e12
  rxAt = -1e12
  lcds: LCD[] = []
  servos: ServoObj[] = []
  toneS: { pin: number; f: number; end: number } | null = null
  isr: ({ fn: () => Generator<number, any, any>; mode: number } | null)[] = [null, null]
  intsOn = true
  warns: string[] = []
  loops = 0
  rand = prng(1)
  Serial: SerialPort
  b: Record<string, (...a: any[]) => any>
  wake = 0
  /** goes up whenever a pin or an input changes, so the breadboard knows when to work out its voltages again */
  rev = 0
  private seen: { rev: number; bus?: Bus; lv: number[] } = { rev: -1, lv: [] }
  done = false
  error: { msg: string; line: number } | null = null
  gen: Generator<number, any, any> | null = null
  inIsr = false

  constructor(public hw: Hardware, public inputs: Inputs, public bus?: Bus) {
    this.Serial = new SerialPort(this)
    const u = this
    this.b = {
      pinMode(p, m) { u.pinOk(p); if (m !== 0 && m !== 1 && m !== 2) throw new SimError(`invalid pin mode ${m}`, u.L); if (u.mode[p] !== m) u.rev++; u.mode[p] = m; if (m === 1) u.record(p, u.level(p)) },
      digitalWrite(p, v) {
        u.pinOk(p)
        if (u.mode[p] !== 1) {
          u.warn(`${pinName(p)} is written with digitalWrite() but was not set as OUTPUT — call pinMode(${p}, OUTPUT) in setup()`)
          if (u.mode[p] === 0 && v) { u.mode[p] = 2; u.rev++ }
          return
        }
        if (u.pwm[p] !== null || u.outv[p] !== (v ? 1 : 0)) u.rev++
        u.pwm[p] = null; u.outv[p] = v ? 1 : 0; u.record(p, u.outv[p])
      },
      digitalRead(p) { u.pinOk(p); return u.readLevel(p) },
      analogRead(p) {
        if (p < 14) p += 14
        if (p < 14 || p > 19) throw new SimError(`analogRead(${p}): use A0–A5`, u.L)
        u.us += 100
        return u.adc(p)
      },
      analogWrite(p, v) {
        u.pinOk(p)
        v = Math.max(0, Math.min(255, Math.trunc(v)))
        u.mode[p] = 1
        u.rev++
        if (!PWM_PINS.includes(p)) { u.warn(`${pinName(p)} has no PWM: analogWrite() only gives full on / off there. Use pin 3, 5, 6, 9, 10 or 11.`); u.pwm[p] = null; u.outv[p] = v >= 128 ? 1 : 0; u.record(p, u.outv[p]); return }
        u.pwm[p] = v; u.outv[p] = v > 0 ? 1 : 0; u.record(p, v / 255)
      },
      analogReference() { /* fixed 5 V reference */ },
      millis() { return Math.floor(u.us / 1000) >>> 0 },
      micros() { return Math.floor(u.us) >>> 0 },
      map(x, a, b, c, d) { if (b === a) throw new SimError('map(): the input range is zero (division by zero)', u.L); return Math.trunc(((Math.trunc(x) - a) * (d - c)) / (b - a)) + c },
      constrain(x, a, b) { return x < a ? a : x > b ? b : x },
      min(a, b) { return a < b ? a : b },
      max(a, b) { return a > b ? a : b },
      abs(a) { return a < 0 ? -a : a },
      sq(a) { return a * a },
      sqrt: Math.sqrt, pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan, atan2: Math.atan2, exp: Math.exp, log: Math.log, log10: Math.log10,
      fabs: Math.abs, floor: Math.floor, ceil: Math.ceil,
      round(a) { return a < 0 ? -Math.round(-a) : Math.round(a) },
      random(a, b) { const lo = b === undefined ? 0 : a, hi = b === undefined ? a : b; return hi <= lo ? lo : lo + Math.floor(u.rand() * (hi - lo)) },
      randomSeed(s) { u.rand = prng(Math.trunc(s) || 1) },
      tone(p, f, d) {
        u.pinOk(p)
        if (u.toneS && u.toneS.pin !== p && u.toneS.end > u.us) return
        u.mode[p] = 1
        u.rev++
        u.toneS = { pin: p, f: Math.max(31, Math.trunc(f)), end: d === undefined ? Infinity : u.us + d * 1000 }
        u.record(p, 0.5)
      },
      noTone(p) { if (u.toneS?.pin === p) { u.toneS = null; u.record(p, 0) } },
      pulseIn(p, state, timeout) {
        u.pinOk(p)
        const t = timeout === undefined ? 1000000 : timeout
        const wired = u.bus?.sonarOn(u, p)
        const s = u.hw.devs.find(d => d.k === 'sonar' && (u.bus ? d.id === wired : d.echo === p)) as Extract<Dev, { k: 'sonar' }> | undefined
        if (s && state === 1) {
          const cm = Math.max(2, Math.min(400, u.inputs[s.id] ?? 100))
          const us = cm * 58.3
          if (us > t) { u.us += t; return 0 }
          u.us += us + 400
          return Math.round(us)
        }
        u.us += t
        return 0
      },
      attachInterrupt(n, fn, m) {
        if (n !== 0 && n !== 1) { u.warn(`attachInterrupt(${n}, …): the Uno only has interrupts 0 (pin 2) and 1 (pin 3). Use digitalPinToInterrupt(2).`); return }
        u.isr[n] = { fn: fn as unknown as () => Generator<number, any, any>, mode: m }
      },
      detachInterrupt(n) { if (n === 0 || n === 1) u.isr[n] = null },
      digitalPinToInterrupt(p) { return p === 2 ? 0 : p === 3 ? 1 : -1 },
      interrupts() { u.intsOn = true },
      noInterrupts() { u.intsOn = false },
      bitRead(x, n) { return (x >> n) & 1 },
      bitSet(x, n) { return x | (1 << n) },
      bitClear(x, n) { return x & ~(1 << n) },
      bitWrite(x, n, b) { return b ? x | (1 << n) : x & ~(1 << n) },
      bit(n) { return 1 << n },
      highByte(x) { return (x >> 8) & 255 },
      lowByte(x) { return x & 255 },
      isDigit(c) { return +(c >= 48 && c <= 57) },
      isAlpha(c) { return +((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) },
      isAlphaNumeric(c) { return +((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) },
      isSpace(c) { return +(c === 32 || (c >= 9 && c <= 13)) },
      isUpperCase(c) { return +(c >= 65 && c <= 90) },
      isLowerCase(c) { return +(c >= 97 && c <= 122) },
      shiftOut() { /* not modelled */ },
    }
  }

  /* runtime helpers used by the generated code */
  step() { this.us += 1; return ++this.n >= this.lim || this.us >= this.T }
  dly(ms: number) { return Math.max(0, ms) * 1000 }
  dlyu(us: number) { return Math.max(0, us) }
  i8(x: number) { return (Math.trunc(x) << 24) >> 24 }
  u8(x: number) { return Math.trunc(x) & 255 }
  char(x: number) { return (Math.trunc(x) << 24) >> 24 }
  i16(x: number) { return (Math.trunc(x) << 16) >> 16 }
  u16(x: number) { return Math.trunc(x) & 0xffff }
  i32(x: number) { return Math.trunc(x) | 0 }
  u32(x: number) { return Math.trunc(x) >>> 0 }
  idiv(a: number, b: number) { if (b === 0) throw new SimError('division by zero', this.L); return Math.trunc(a / b) }
  imod(a: number, b: number) { if (b === 0) throw new SimError('modulo by zero', this.L); return Math.trunc(a) % Math.trunc(b) }
  toStr(v: any, t: string, d?: number) { return fmt(v, t, d) }
  ix(a: any[], i: number) { if (!(i >= 0 && i < a.length)) throw new SimError(`array index ${i} is out of range (the array has ${a.length} elements)`, this.L); return a[i] }
  ck(a: any[], i: number) { if (!(i >= 0 && i < a.length)) throw new SimError(`array index ${i} is out of range (the array has ${a.length} elements)`, this.L); return i }
  sx(s: string, i: number) { return i >= 0 && i < s.length ? s.charCodeAt(i) : 0 }
  strArr(s: string, n: number) { const a = Array.from(s, c => c.charCodeAt(0)); while (a.length < Math.max(n, s.length + 1)) a.push(0); return a }
  arr(lens: number[], fill: any): any[] { return lens.length === 1 ? Array(lens[0]).fill(fill) : Array.from({ length: lens[0] }, () => this.arr(lens.slice(1), fill)) }
  fit(a: any[], lens: number[], fill: any): any[] {
    if (a.length > lens[0]) throw new SimError(`too many initializers (${a.length}) for an array of ${lens[0]}`, this.L)
    const out = lens.length > 1 ? a.map(x => this.fit(x, lens.slice(1), fill)) : a.slice()
    while (out.length < lens[0]) out.push(lens.length > 1 ? this.arr(lens.slice(1), fill) : fill)
    return out
  }
  mk(cls: string, args: number[]) {
    if (cls === 'Servo') return new ServoObj(this)
    const l = new LCD(args, cls === 'LiquidCrystal_I2C')
    if (cls === 'LiquidCrystal_I2C') { l.cols = args[1] || 16; l.rows = args[2] || 2 }
    this.lcds.push(l)
    return l
  }
  mc(o: any, m: string, a: any[], t: string[]) { return o[m](a, t) }
  sm(s: string, m: string, a: any[], t: string[]): any {
    const S = (x: any, k: number) => (t[k] === 'str' ? String(x) : t[k] === 'char' ? String.fromCharCode(x) : String(x))
    switch (m) {
      case 'length': return s.length
      case 'toInt': return parseInt(s, 10) || 0
      case 'toFloat': return parseFloat(s) || 0
      case 'charAt': return this.sx(s, a[0])
      case 'indexOf': return s.indexOf(S(a[0], 0), a[1] ?? 0)
      case 'lastIndexOf': return s.lastIndexOf(S(a[0], 0))
      case 'substring': return s.substring(a[0], a[1] ?? s.length)
      case 'equals': return +(s === S(a[0], 0))
      case 'equalsIgnoreCase': return +(s.toLowerCase() === S(a[0], 0).toLowerCase())
      case 'startsWith': return +s.startsWith(S(a[0], 0))
      case 'endsWith': return +s.endsWith(S(a[0], 0))
      case 'compareTo': { const o = S(a[0], 0); return s < o ? -1 : s > o ? 1 : 0 }
      case 'isEmpty': return +(s.length === 0)
      case 'c_str': return s
      case 'trim': return s.trim()
      case 'toUpperCase': return s.toUpperCase()
      case 'toLowerCase': return s.toLowerCase()
      case 'replace': return s.split(S(a[0], 0)).join(S(a[1], 1))
      case 'remove': return s.slice(0, a[0]) + (a[1] === undefined ? '' : s.slice(a[0] + a[1]))
      case 'concat': return s + fmt(a[0], t[0])
      case 'setCharAt': return a[0] >= 0 && a[0] < s.length ? s.slice(0, a[0]) + String.fromCharCode(a[1]) + s.slice(a[0] + 1) : s
    }
    return 0
  }

  /* pins */
  pinOk(p: number) { if (!Number.isInteger(p) || p < 0 || p > 19) throw new SimError(`invalid pin number ${p} (the Uno has pins 0–13 and A0–A5)`, this.L) }
  warn(w: string) { if (!this.warns.includes(w)) this.warns.push(w) }
  record(p: number, v: number) {
    const h = this.hist[p]
    if (h.length && h[h.length - 1].v === v) return
    h.push({ t: this.us, v })
    if (h.length > 6000) h.splice(0, 1000)
  }
  /** what an output pin drives: 0 … 1 (PWM duty) */
  level(p: number) { return this.mode[p] === 1 ? (this.pwm[p] !== null ? (this.pwm[p] as number) / 255 : this.outv[p]) : 0 }
  readLevel(p: number): number {
    if (this.mode[p] === 1) return this.outv[p]
    if (this.bus) {
      // sketches poll their inputs thousands of times between two changes on the board
      if (this.seen.rev !== this.rev || this.seen.bus !== this.bus || this.toneS) this.seen = { rev: this.rev, bus: this.bus, lv: [] }
      const lv = (this.seen.lv[p] ??= this.bus.isFloating(this, p) ? -1 : this.bus.volts(this, p) > 2.5 ? 1 : 0)
      if (lv >= 0) return lv
      this.warn(`${pinName(p)} is floating: nothing on the board sets it HIGH or LOW, so it reads at random. Check its wire, or use pinMode(${p}, INPUT_PULLUP) for a button to GND.`)
      return this.rand() < 0.5 ? 0 : 1
    }
    const btn = this.hw.devs.find(d => d.k === 'button' && d.pin === p) as Extract<Dev, { k: 'button' }> | undefined
    if (btn) {
      const pressed = (this.inputs[btn.id] ?? 0) > 0
      if (btn.pull === 'down') return pressed ? 1 : 0
      if (pressed) return 0
      if (this.mode[p] === 2) return 1
      this.warn(`${pinName(p)} is floating when the button is not pressed: the button connects it to GND, so use pinMode(${p}, INPUT_PULLUP).`)
      return this.rand() < 0.5 ? 0 : 1
    }
    return this.mode[p] === 2 ? 1 : 0
  }
  adc(p: number): number {
    if (this.bus) {
      if (this.bus.isFloating(this, p)) return Math.floor(300 + this.rand() * 300)
      return Math.max(0, Math.min(1023, Math.round((this.bus.volts(this, p) / 5) * 1023) + (this.bus.noisy(p) ? Math.round((this.rand() - 0.5) * 2) : 0)))
    }
    const d = this.hw.devs.find(x => (x.k === 'pot' || x.k === 'lm35' || x.k === 'ldr') && x.pin === p)
    const noise = () => Math.round((this.rand() - 0.5) * 2)
    if (!d) return Math.floor(300 + this.rand() * 300)
    const v = this.inputs[d.id] ?? 0
    if (d.k === 'pot') return Math.max(0, Math.min(1023, Math.round(v)))
    if (d.k === 'lm35') return Math.max(0, Math.min(1023, Math.round(((v * 0.01) / 5) * 1023) + noise()))
    // LDR (to 5 V) with 10 kΩ to GND: R = 200 kΩ in the dark … 2 kΩ in bright light
    const r = 200000 * Math.pow(10, (-2 * Math.max(0, Math.min(100, v))) / 100)
    return Math.max(0, Math.min(1023, Math.round((1023 * 10000) / (10000 + r)) + noise()))
  }
  out(s: string) {
    this.serialText += s
    if (this.serialText.length > 30000) this.serialText = this.serialText.slice(-24000)
    this.txAt = this.us
    this.us += s.length * (this.Serial.baud ? 10e6 / this.Serial.baud : 1000) * 0.02
  }
  sendSerial(s: string) { for (const ch of s) this.Serial.rx.push(ch.charCodeAt(0) & 255); this.rxAt = this.us }

  /** change an input (button / slider) and fire a pin-change interrupt if one is attached */
  setInput(id: string, v: number) {
    const dev = this.hw.devs.find(d => d.id === id)
    const pin = dev?.k === 'button' ? dev.pin : -1
    const before = pin >= 0 && this.mode[pin] !== 1 ? this.readLevelQuiet(pin) : -1
    this.inputs = { ...this.inputs, [id]: v }
    this.rev++
    if (pin < 0) return
    const after = this.mode[pin] !== 1 ? this.readLevelQuiet(pin) : -1
    this.record(pin, after < 0 ? (v > 0 ? 1 : 0) : after)
    const isr = this.isr[pin === 2 ? 0 : pin === 3 ? 1 : 9]
    if (!isr || !this.intsOn || before < 0 || after === before || !this.gen || this.done) return
    const fire = isr.mode === 1 || (isr.mode === 3 && after === 1) || (isr.mode === 2 && after === 0) || (isr.mode === 0 && after === 0)
    if (!fire) return
    this.inIsr = true
    try {
      const g = isr.fn()
      const lim = this.lim
      this.lim = Infinity
      const T = this.T
      this.T = Infinity
      let k = 0
      while (!g.next().done) if (++k > 100000) throw new SimError('the interrupt service routine never returns', this.L)
      this.lim = lim; this.T = T
    } catch (e) { this.fail(e) } finally { this.inIsr = false }
  }
  private readLevelQuiet(p: number) { const w = this.warns.length; const r = this.readLevel(p); this.warns.length = w; return r }

  start(prog: Program) {
    try {
      const m = prog.factory(this)
      const u = this
      this.gen = (function* () { yield* m.setup(); for (;;) { yield* m.loop(); u.loops++; if (u.step()) yield 0 } })()
    } catch (e) { this.fail(e) }
  }
  fail(e: unknown) {
    this.done = true
    if (e instanceof SimError) this.error = { msg: e.message, line: e.line || this.L }
    else if (e instanceof RangeError) this.error = { msg: 'stack overflow (a function keeps calling itself)', line: this.L }
    else this.error = { msg: `runtime error: ${(e as Error)?.message || e}`, line: this.L }
  }
  /** run the sketch until the virtual clock reaches `toUs` (or a step budget is used up) */
  advance(toUs: number, budget = 300000) {
    if (!this.gen || this.done) { this.us = Math.max(this.us, toUs); return }
    this.T = toUs
    this.lim = this.n + budget
    try {
      for (;;) {
        if (this.wake > this.us) {
          // sleeping in delay(): jump the clock, or stop here if the delay ends after this frame
          if (this.wake > toUs) { this.us = toUs; break }
          this.us = this.wake
        }
        const r = this.gen.next()
        if (r.done) { this.done = true; break }
        if (r.value > 0) { this.wake = this.us + r.value; continue }
        if (this.n >= this.lim || this.us >= toUs) break
      }
    } catch (e) { this.fail(e) }
    if (this.toneS && this.toneS.end <= this.us) { const p = this.toneS.pin, end = this.toneS.end; this.toneS = null; const h = this.hist[p]; if (h.length && h[h.length - 1].v !== 0) h.push({ t: end, v: 0 }) }
  }

  /* snapshot helpers for the UI */
  pinMode(p: number) { return MODE_NAME[this.mode[p]] }
  toneAt() { return this.toneS && this.toneS.end > this.us ? this.toneS : null }
}

/* ─────────────────────────── measurements ─────────────────────────── */

export type PinStat = { pin: number; edges: number; period?: number; duty?: number; high?: number; last: number }
/** period / duty of a pin from its recorded edges (µs) */
export function pinStats(h: PinEvent[], now: number): PinStat | null {
  if (!h.length) return null
  const rises: number[] = []
  let highT = 0, lastT = h[0].t
  for (let i = 1; i < h.length; i++) {
    if (h[i - 1].v < 0.5 && h[i].v >= 0.5) rises.push(h[i].t)
  }
  const out: PinStat = { pin: 0, edges: h.length - 1, last: h[h.length - 1].v }
  if (rises.length >= 2) {
    const k = Math.min(rises.length - 1, 8)
    const per = (rises[rises.length - 1] - rises[rises.length - 1 - k]) / k
    const from = rises[rises.length - 1 - k], to = rises[rises.length - 1]
    let v = 0
    lastT = from
    for (const e of h) {
      if (e.t <= from) { v = e.v; continue }
      if (e.t > to) break
      if (v >= 0.5) highT += e.t - lastT
      lastT = e.t; v = e.v
    }
    if (v >= 0.5) highT += to - lastT
    out.period = per
    out.duty = highT / (to - from)
    out.high = per * out.duty
  }
  void now
  return out
}
