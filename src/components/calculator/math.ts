/* LaTeX (as produced by the MathLive editor) → AST → compiled JS functions. */

export type Node =
  | { t: "num"; v: number }
  | { t: "var"; name: string }
  | { t: "neg"; a: Node }
  | { t: "bin"; op: "+" | "-" | "*" | "/" | "^"; a: Node; b: Node }
  | { t: "call"; name: string; args: Node[]; power?: Node; base?: Node }
  | { t: "fact"; a: Node }
  | { t: "point"; a: Node; b: Node }
  | { t: "list"; items: Node[] }
  | { t: "piece"; branches: { cond: Cond; val?: Node }[]; els?: Node; and: boolean };

export type Cond = { exprs: Node[]; ops: RelOp[] };

export type RelOp = "=" | "<" | ">" | "<=" | ">=" | "~";
export type Parsed = { lhs: Node; op?: RelOp; rhs?: Node };

const FUNCS = new Set([
  "sin", "cos", "tan", "sec", "csc", "cot", "arcsin", "arccos", "arctan", "asin", "acos", "atan",
  "sinh", "cosh", "tanh", "ln", "log", "exp", "sqrt", "cbrt", "nthroot", "abs", "floor", "ceil", "round",
  "min", "max", "mod", "sign", "lcm", "gcd", "mean", "median", "total", "length", "stdev",
]);
const AGGREGATE = new Set(["min", "max", "mean", "median", "total", "length", "stdev", "lcm", "gcd"]);
const TRIG = new Set(["sin", "cos", "tan", "sec", "csc", "cot"]);
const INV_TRIG = new Set(["arcsin", "arccos", "arctan", "asin", "acos", "atan"]);

type Tok =
  | { k: "num"; v: number }
  | { k: "id"; v: string }
  | { k: "fn"; v: string }
  | { k: "op"; v: string };

const CMD_OPS: Record<string, string> = {
  cdot: "*", times: "*", div: "/", le: "<=", leq: "<=", leqslant: "<=", ge: ">=", geq: ">=", geqslant: ">=",
  lt: "<", gt: ">", sim: "~", vert: "|", lvert: "|", rvert: "|", lbrace: "lb", rbrace: "rb", lbrack: "[", rbrack: "]", langle: "(", rangle: ")", ast: "*", colon: ":", mid: ":",
};
const SKIP = new Set(["left", "right", "mleft", "mright", "big", "Big", "bigl", "bigr", "Bigl", "Bigr", "displaystyle", "textstyle", "limits"]);

export function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const s = src;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c) || c === "&") { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const raw = s.slice(i, j);
      if (raw === ".") throw new Error("Unexpected '.'");
      out.push({ k: "num", v: parseFloat(raw) });
      i = j;
      continue;
    }
    if (c === "\\") {
      let j = i + 1;
      if (/[a-zA-Z]/.test(s[j] ?? "")) {
        while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
        const cmd = s.slice(i + 1, j);
        i = j;
        if (SKIP.has(cmd)) continue;
        if (cmd === "placeholder") throw new Error("Incomplete");
        if (cmd === "operatorname" || cmd === "mathrm" || cmd === "text" || cmd === "mathit" || cmd === "operatorname*") {
          while (s[i] === " ") i++;
          if (s[i] === "{") {
            const end = s.indexOf("}", i);
            const name = s.slice(i + 1, end).replace(/\s/g, "");
            i = end + 1;
            if (FUNCS.has(name)) out.push({ k: "fn", v: name });
            else for (const ch of name) out.push({ k: "id", v: ch });
          }
          continue;
        }
        if (cmd in CMD_OPS) { out.push({ k: "op", v: CMD_OPS[cmd] }); continue; }
        if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac") { out.push({ k: "op", v: "frac" }); continue; }
        if (cmd === "sqrt") { out.push({ k: "op", v: "sqrt" }); continue; }
        if (cmd === "pi") { out.push({ k: "id", v: "pi" }); continue; }
        if (cmd === "theta") { out.push({ k: "id", v: "theta" }); continue; }
        if (cmd === "exponentialE") { out.push({ k: "id", v: "e" }); continue; }
        if (cmd === "infty") { out.push({ k: "num", v: Infinity }); continue; }
        if (cmd === "circ" || cmd === "degree") { out.push({ k: "op", v: "deg" }); continue; }
        if (FUNCS.has(cmd)) { out.push({ k: "fn", v: cmd }); continue; }
        if (/^[a-zA-Z]+$/.test(cmd) && cmd.length > 1) { out.push({ k: "id", v: cmd }); continue; }
        throw new Error(`Unknown \\${cmd}`);
      }
      // \, \; \! \  \{ \}
      const nx = s[j];
      i = j + 1;
      if (nx === "{" || nx === "}") out.push({ k: "op", v: nx === "{" ? "lb" : "rb" });
      continue;
    }
    if (/[a-zA-Z]/.test(c)) {
      // Plain-letter function names (typed without MathLive's shortcut conversion).
      let matched = "";
      for (const f of FUNCS) if (f.length > matched.length && s.startsWith(f, i) && !/[a-zA-Z]/.test(s[i + f.length] ?? "")) matched = f;
      if (matched) { out.push({ k: "fn", v: matched }); i += matched.length; continue; }
      if (s.startsWith("pi", i)) { out.push({ k: "id", v: "pi" }); i += 2; continue; }
      out.push({ k: "id", v: c });
      i++;
      continue;
    }
    if (c === "≤") { out.push({ k: "op", v: "<=" }); i++; continue; }
    if (c === "≥") { out.push({ k: "op", v: ">=" }); i++; continue; }
    if (c === "π") { out.push({ k: "id", v: "pi" }); i++; continue; }
    if (c === "<" || c === ">") {
      if (s[i + 1] === "=") { out.push({ k: "op", v: c + "=" }); i += 2; continue; }
      out.push({ k: "op", v: c }); i++; continue;
    }
    if ("+-*/^_()[]{}|,=!~:".includes(c)) { out.push({ k: "op", v: c === "−" ? "-" : c }); i++; continue; }
    if (c === "−") { out.push({ k: "op", v: "-" }); i++; continue; }
    if (c === "×" || c === "·") { out.push({ k: "op", v: "*" }); i++; continue; }
    if (c === "÷") { out.push({ k: "op", v: "/" }); i++; continue; }
    throw new Error(`Unexpected '${c}'`);
  }
  return out;
}

class P {
  i = 0;
  abs = 0;
  constructor(private toks: Tok[], private userFns: Set<string> = new Set()) {}
  peek(o = 0) { return this.toks[this.i + o]; }
  isOp(v: string, o = 0) { const t = this.peek(o); return !!t && t.k === "op" && t.v === v; }
  eat(v: string) {
    if (!this.isOp(v)) throw new Error(`Expected '${v}'`);
    this.i++;
  }
  done() { return this.i >= this.toks.length; }

  relation(): Parsed {
    const lhs = this.expr();
    const t = this.peek();
    if (t && t.k === "op" && ["=", "<", ">", "<=", ">=", "~"].includes(t.v)) {
      this.i++;
      const rhs = this.expr();
      if (!this.done()) throw new Error("Unexpected input");
      return { lhs, op: t.v as RelOp, rhs };
    }
    if (!this.done()) throw new Error("Unexpected input");
    return { lhs };
  }
  expr(): Node {
    let a = this.term();
    for (;;) {
      if (this.isOp("+")) { this.i++; a = { t: "bin", op: "+", a, b: this.term() }; }
      else if (this.isOp("-")) { this.i++; a = { t: "bin", op: "-", a, b: this.term() }; }
      else return a;
    }
  }
  startsPrimary() {
    const t = this.peek();
    if (!t) return false;
    if (t.k !== "op") return true;
    if (t.v === "|") return this.abs === 0;
    return ["(", "[", "{", "lb", "frac", "sqrt"].includes(t.v);
  }
  term(): Node {
    let a = this.unary();
    for (;;) {
      if (this.isOp("*")) { this.i++; a = { t: "bin", op: "*", a, b: this.unary() }; }
      else if (this.isOp("/")) { this.i++; a = { t: "bin", op: "/", a, b: this.unary() }; }
      else if (this.startsPrimary()) a = { t: "bin", op: "*", a, b: this.power() };
      else return a;
    }
  }
  unary(): Node {
    if (this.isOp("-")) { this.i++; return { t: "neg", a: this.unary() }; }
    if (this.isOp("+")) { this.i++; return this.unary(); }
    return this.power();
  }
  power(): Node {
    const base = this.postfix();
    if (this.isOp("^")) {
      this.i++;
      if (this.isOp("(") || this.isOp("{")) {
        const close = this.isOp("{") ? "}" : ")";
        this.i++;
        if (this.isOp("deg")) { this.i++; this.eat(close); return { t: "bin", op: "*", a: base, b: { t: "var", name: "__deg" } }; }
        const e = this.expr();
        this.eat(close);
        return this.postfixOps({ t: "bin", op: "^", a: base, b: e });
      }
      return { t: "bin", op: "^", a: base, b: this.unary() };
    }
    return base;
  }
  postfixOps(a: Node): Node {
    while (this.isOp("!")) { this.i++; a = { t: "fact", a }; }
    return a;
  }
  postfix(): Node { return this.postfixOps(this.primary()); }
  group(): Node {
    if (this.isOp("{")) { this.i++; const e = this.expr(); this.eat("}"); return e; }
    // single-token argument (e.g. \frac12)
    const t = this.peek();
    if (t?.k === "num") { this.i++; return { t: "num", v: t.v }; }
    return this.primary();
  }
  subscript(): string {
    // returns the raw subscript name for x_1, a_{12}, log_{2}
    this.eat("_");
    if (this.isOp("{")) {
      this.i++;
      let s = "";
      while (!this.isOp("}")) {
        const t = this.peek();
        if (!t) throw new Error("Expected '}'");
        s += t.k === "num" ? String(t.v) : t.v;
        this.i++;
      }
      this.i++;
      return s;
    }
    const t = this.peek();
    if (!t) throw new Error("Incomplete");
    this.i++;
    return t.k === "num" ? String(t.v)[0] : t.v;
  }
  primary(): Node {
    const t = this.peek();
    if (!t) throw new Error("Incomplete");
    if (t.k === "num") { this.i++; return { t: "num", v: t.v }; }
    if (t.k === "id") {
      this.i++;
      let name = t.v;
      if (this.isOp("_")) name += "_" + this.subscript();
      if (this.userFns.has(name) && this.isOp("(")) {
        this.i++;
        const saved = this.abs;
        this.abs = 0;
        const args = [this.expr()];
        while (this.isOp(",")) { this.i++; args.push(this.expr()); }
        this.eat(")");
        this.abs = saved;
        return { t: "call", name, args };
      }
      return { t: "var", name };
    }
    if (t.k === "fn") return this.func(t.v);
    if (t.v === "(" || t.v === "[" || t.v === "{") {
      const close = t.v === "(" ? ")" : t.v === "[" ? "]" : "}";
      this.i++;
      const saved = this.abs;
      this.abs = 0;
      if (t.v === "[" && this.isOp("]")) { this.i++; this.abs = saved; return { t: "list", items: [] }; }
      const items = [this.expr()];
      while (this.isOp(",")) { this.i++; items.push(this.expr()); }
      this.eat(close);
      this.abs = saved;
      if (t.v === "[") return { t: "list", items };
      if (items.length === 2) return { t: "point", a: items[0], b: items[1] };
      if (items.length !== 1) throw new Error("Too many values");
      return items[0];
    }
    if (t.v === "lb") return this.piecewise();
    if (t.v === "|") {
      this.i++;
      this.abs++;
      const e = this.expr();
      this.abs--;
      this.eat("|");
      return { t: "call", name: "abs", args: [e] };
    }
    if (t.v === "frac") {
      this.i++;
      const a = this.group();
      const b = this.group();
      return { t: "bin", op: "/", a, b };
    }
    if (t.v === "sqrt") {
      this.i++;
      if (this.isOp("[")) {
        this.i++;
        const n = this.expr();
        this.eat("]");
        return { t: "call", name: "nthroot", args: [this.group(), n] };
      }
      return { t: "call", name: "sqrt", args: [this.group()] };
    }
    throw new Error(`Unexpected '${t.v}'`);
  }
  piecewise(): Node {
    this.eat("lb");
    const saved = this.abs;
    this.abs = 0;
    const branches: { cond: Cond; val?: Node }[] = [];
    let els: Node | undefined;
    if (this.isOp("rb")) { this.i++; this.abs = saved; return { t: "num", v: 1 }; }
    for (;;) {
      const first = this.expr();
      const ops: RelOp[] = [];
      const exprs = [first];
      for (;;) {
        const t = this.peek();
        if (t && t.k === "op" && ["<", ">", "<=", ">=", "="].includes(t.v)) {
          this.i++;
          ops.push(t.v as RelOp);
          exprs.push(this.expr());
        } else break;
      }
      if (ops.length) {
        let val: Node | undefined;
        if (this.isOp(":")) { this.i++; val = this.expr(); }
        branches.push({ cond: { exprs, ops }, val });
      } else {
        if (els) throw new Error("Unexpected input");
        els = first;
      }
      if (this.isOp(",")) { this.i++; continue; }
      break;
    }
    this.eat("rb");
    this.abs = saved;
    return { t: "piece", branches, els, and: !els && branches.every((b) => !b.val) };
  }
  func(name: string): Node {
    this.i++;
    let base: Node | undefined;
    let power: Node | undefined;
    if (this.isOp("_")) {
      const sub = this.subscript();
      base = { t: "num", v: parseFloat(sub) };
      if (isNaN(base.v)) base = { t: "var", name: sub };
    }
    if (this.isOp("^")) {
      this.i++;
      power = this.group();
    }
    let args: Node[];
    if (this.isOp("(")) {
      this.i++;
      const saved = this.abs;
      this.abs = 0;
      args = [this.expr()];
      while (this.isOp(",")) { this.i++; args.push(this.expr()); }
      this.eat(")");
      this.abs = saved;
      if (args.length === 1 && args[0].t === "list" && !["min", "max", "mean", "median", "total", "length", "stdev", "lcm", "gcd"].includes(name)) {
        /* keep */
      }
    } else {
      // sin 2x, ln x : implicit product of the following simple factors
      let a = this.power();
      while (this.peek() && (this.peek()!.k === "num" || this.peek()!.k === "id")) a = { t: "bin", op: "*", a, b: this.power() };
      args = [a];
    }
    return { t: "call", name, args, power, base };
  }
}

export function parseLatex(latex: string, userFns?: Set<string>): Parsed {
  const toks = tokenize(latex);
  if (!toks.length) throw new Error("Empty");
  return new P(toks, userFns).relation();
}

/** Detects `f(x)=…` / `g(a,b)=…` on the left of an equals sign. */
export function functionHeader(latex: string): { name: string; params: string[] } | null {
  try {
    const toks = tokenize(latex);
    const eq = toks.findIndex((t) => t.k === "op" && t.v === "=");
    if (eq < 4) return null;
    const [n, open] = toks;
    if (n.k !== "id" || n.v === "x" || n.v === "y" || open.k !== "op" || open.v !== "(") return null;
    const close = toks[eq - 1];
    if (close.k !== "op" || close.v !== ")") return null;
    const params: string[] = [];
    for (let i = 2; i < eq - 1; i++) {
      const t = toks[i];
      if ((i - 2) % 2 === 0) { if (t.k !== "id") return null; params.push(t.v); }
      else if (!(t.k === "op" && t.v === ",")) return null;
    }
    return params.length ? { name: n.v, params } : null;
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- */
/* Free variables                                                   */
/* ---------------------------------------------------------------- */
export function freeVars(n: Node, out = new Set<string>()): Set<string> {
  switch (n.t) {
    case "var": out.add(n.name); break;
    case "neg": case "fact": freeVars(n.a, out); break;
    case "bin": case "point": freeVars(n.a, out); freeVars(n.b, out); break;
    case "call":
      n.args.forEach((a) => freeVars(a, out));
      if (n.power) freeVars(n.power, out);
      if (n.base) freeVars(n.base, out);
      if (!FUNCS.has(n.name)) out.add(`${n.name}()`);
      break;
    case "list": n.items.forEach((a) => freeVars(a, out)); break;
    case "piece":
      n.branches.forEach((b) => { b.cond.exprs.forEach((e) => freeVars(e, out)); if (b.val) freeVars(b.val, out); });
      if (n.els) freeVars(n.els, out);
      break;
  }
  return out;
}

/* ---------------------------------------------------------------- */
/* Evaluation                                                       */
/* ---------------------------------------------------------------- */
export type Scope = {
  vars: Record<string, number | number[]>;
  funcs: Record<string, { params: string[]; body: Node }>;
  degrees: boolean;
};

export const BUILTIN_CONST: Record<string, number> = { pi: Math.PI, e: Math.E, __deg: Math.PI / 180 };

function gamma(z: number): number {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  z -= 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
}
const fact = (n: number) => (Number.isInteger(n) && n >= 0 && n < 171 ? (() => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; })() : gamma(n + 1));
const gcd2 = (a: number, b: number): number => (b ? gcd2(b, a % b) : Math.abs(a));

function powReal(a: number, b: number) {
  if (a < 0 && !Number.isInteger(b)) {
    // odd-root of negative numbers, e.g. x^(1/3)
    for (const d of [3, 5, 7, 9]) {
      const n = b * d;
      if (Math.abs(n - Math.round(n)) < 1e-9) {
        const r = -Math.pow(-a, 1 / d);
        return Math.pow(r, Math.round(n));
      }
    }
    return NaN;
  }
  return Math.pow(a, b);
}

const asList = (v: number | number[]) => (Array.isArray(v) ? v : [v]);

function binop(op: string, a: number, b: number) {
  switch (op) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/": return a / b;
    case "^": return powReal(a, b);
  }
  return NaN;
}

export function evaluate(n: Node, scope: Scope, local: Record<string, number> = {}, depth = 0): number {
  const v = evalAny(n, scope, local, depth);
  return Array.isArray(v) ? NaN : v;
}

export function evalAny(n: Node, scope: Scope, local: Record<string, number> = {}, depth = 0): number | number[] {
  if (depth > 64) return NaN;
  const ev = (m: Node) => evaluate(m, scope, local, depth);
  switch (n.t) {
    case "num": return n.v;
    case "var": {
      if (n.name in local) return local[n.name];
      if (n.name in scope.vars) return scope.vars[n.name];
      if (n.name in BUILTIN_CONST) return BUILTIN_CONST[n.name];
      return NaN;
    }
    case "fact": return fact(ev(n.a));
    case "bin": {
      const A = evalAny(n.a, scope, local, depth);
      const B = evalAny(n.b, scope, local, depth);
      if (Array.isArray(A) || Array.isArray(B)) {
        const len = Math.min(Array.isArray(A) ? A.length : Infinity, Array.isArray(B) ? B.length : Infinity);
        return Array.from({ length: len }, (_, i) => binop(n.op, Array.isArray(A) ? A[i] : A, Array.isArray(B) ? B[i] : B));
      }
      return binop(n.op, A, B);
    }
    case "piece": {
      const test = (c: Cond) => {
        const vals = c.exprs.map(ev);
        return c.ops.every((op, i) => {
          const a = vals[i], b = vals[i + 1];
          return op === "<" ? a < b : op === ">" ? a > b : op === "<=" ? a <= b : op === ">=" ? a >= b : Math.abs(a - b) < 1e-9;
        });
      };
      if (n.and) return n.branches.every((b) => test(b.cond)) ? 1 : NaN;
      for (const b of n.branches) if (test(b.cond)) return b.val ? ev(b.val) : 1;
      return n.els ? ev(n.els) : NaN;
    }
    case "neg": {
      const a = evalAny(n.a, scope, local, depth);
      return Array.isArray(a) ? a.map((v) => -v) : -a;
    }
    case "point": return NaN;
    case "list": return n.items.map(ev);
    case "call": {
      const user = scope.funcs[n.name];
      if (n.args.length === 1 && !AGGREGATE.has(n.name)) {
        const arg = evalAny(n.args[0], scope, local, depth);
        if (Array.isArray(arg)) return arg.map((v) => evaluate({ ...n, args: [{ t: "num", v }] }, scope, local, depth));
      }
      let r: number;
      if (user) {
        const loc: Record<string, number> = {};
        user.params.forEach((p, i) => (loc[p] = n.args[i] ? ev(n.args[i]) : NaN));
        r = evaluate(user.body, scope, loc, depth + 1);
      } else {
        const listArg = n.args.length === 1 ? asList(evalAny(n.args[0], scope, local, depth)) : n.args.map(ev);
        const x = listArg[0];
        const deg = scope.degrees ? Math.PI / 180 : 1;
        switch (n.name) {
          case "sin": r = Math.sin(x * deg); break;
          case "cos": r = Math.cos(x * deg); break;
          case "tan": r = Math.tan(x * deg); break;
          case "sec": r = 1 / Math.cos(x * deg); break;
          case "csc": r = 1 / Math.sin(x * deg); break;
          case "cot": r = 1 / Math.tan(x * deg); break;
          case "arcsin": case "asin": r = Math.asin(x) / deg; break;
          case "arccos": case "acos": r = Math.acos(x) / deg; break;
          case "arctan": case "atan": r = Math.atan(x) / deg; break;
          case "sinh": r = Math.sinh(x); break;
          case "cosh": r = Math.cosh(x); break;
          case "tanh": r = Math.tanh(x); break;
          case "ln": r = Math.log(x); break;
          case "log": r = n.base ? Math.log(x) / Math.log(ev(n.base)) : Math.log10(x); break;
          case "exp": r = Math.exp(x); break;
          case "sqrt": r = Math.sqrt(x); break;
          case "cbrt": r = Math.cbrt(x); break;
          case "nthroot": { const k = listArg[1]; r = x < 0 && k % 2 === 1 ? -Math.pow(-x, 1 / k) : Math.pow(x, 1 / k); break; }
          case "abs": r = Math.abs(x); break;
          case "floor": r = Math.floor(x); break;
          case "ceil": r = Math.ceil(x); break;
          case "round": r = Math.round(x); break;
          case "sign": r = Math.sign(x); break;
          case "mod": r = ((x % listArg[1]) + listArg[1]) % listArg[1]; break;
          case "min": r = Math.min(...listArg); break;
          case "max": r = Math.max(...listArg); break;
          case "total": r = listArg.reduce((s, q) => s + q, 0); break;
          case "length": r = listArg.length; break;
          case "mean": r = listArg.reduce((s, q) => s + q, 0) / listArg.length; break;
          case "median": { const s = [...listArg].sort((p, q) => p - q); const m = s.length >> 1; r = s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; break; }
          case "stdev": { const m = listArg.reduce((s, q) => s + q, 0) / listArg.length; r = Math.sqrt(listArg.reduce((s, q) => s + (q - m) ** 2, 0) / (listArg.length - 1)); break; }
          case "gcd": r = listArg.reduce((p, q) => gcd2(p, q)); break;
          case "lcm": r = listArg.reduce((p, q) => Math.abs(p * q) / gcd2(p, q)); break;
          default: return NaN;
        }
      }
      if (n.power) {
        const p = ev(n.power);
        // sin^{-1} means arcsin
        if (p === -1 && (TRIG.has(n.name))) {
          const deg = scope.degrees ? Math.PI / 180 : 1;
          const x = ev(n.args[0]);
          return n.name === "sin" ? Math.asin(x) / deg : n.name === "cos" ? Math.acos(x) / deg : n.name === "tan" ? Math.atan(x) / deg : NaN;
        }
        r = powReal(r, p);
      }
      return r;
    }
  }
}
void INV_TRIG;

/** Compile to a fast closure f(x, y). */
export function compile(n: Node, scope: Scope, xName = "x", yName = "y"): (x: number, y: number) => number {
  const loc: Record<string, number> = {};
  return (x, y) => {
    loc[xName] = x;
    loc[yName] = y;
    return evaluate(n, scope, loc);
  };
}

export function containsVar(n: Node, name: string): boolean {
  return freeVars(n).has(name);
}

/* ---------------------------------------------------------------- */
/* Number display (Desmos-style)                                    */
/* ---------------------------------------------------------------- */
export function fmt(v: number, sig = 12): string {
  if (!isFinite(v)) return isNaN(v) ? "undefined" : v > 0 ? "∞" : "−∞";
  if (Math.abs(v) < 1e-14) return "0";
  const a = Math.abs(v);
  if (a >= 1e12 || a < 1e-6) {
    const [m, e] = v.toExponential(Math.min(sig, 10) - 1).split("e");
    return `${trim(m)} × 10^${parseInt(e)}`.replace("-", "−");
  }
  const r = parseFloat(v.toPrecision(sig));
  return trim(r.toFixed(Math.max(0, sig - Math.max(1, Math.floor(Math.log10(a)) + 1)))).replace("-", "−");
}
function trim(s: string) {
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}
/** Shorter coordinate format used in point labels. */
export function fmtCoord(v: number): string {
  if (Math.abs(v) < 1e-9) return "0";
  const r = Math.round(v);
  if (Math.abs(v - r) < 1e-7) return String(r).replace("-", "−");
  const a = Math.abs(v);
  if (a >= 1e6 || a < 1e-3) return fmt(v, 3);
  return trim(v.toFixed(3)).replace("-", "−");
}
