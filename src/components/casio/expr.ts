import Decimal from "decimal.js";
import {
  CalcError, D, type Dec, type Exact, type Num, type Rat, check, decToRat, exAdd, exAsRat, exDiv, exInv, exMul, exNeg, exPowInt,
  exRat, exSqrt, exToDec, fromEx, isReal, mathErr, num, rat, ratNum, ratToDec,
} from "./num";

/* ------------------------------------------------------------------ */
/* Input tree (Natural textbook display)                               */
/* ------------------------------------------------------------------ */
export type Tpl = "frac" | "mixed" | "sqrt" | "root" | "pow" | "log" | "e10" | "ee" | "abs" | "deriv" | "integ" | "sum" | "prod";
export type Node = { k: "t"; v: string } | { k: "tpl"; f: Tpl; s: Node[][] };
export const SLOTS: Record<Tpl, number> = { frac: 2, mixed: 3, sqrt: 1, root: 2, pow: 1, log: 2, e10: 1, ee: 1, abs: 1, deriv: 2, integ: 3, sum: 3, prod: 3 };
export const tok = (v: string): Node => ({ k: "t", v });
export const tpl = (f: Tpl): Node => ({ k: "tpl", f, s: Array.from({ length: SLOTS[f] }, () => []) });

/* ------------------------------------------------------------------ */
/* Values                                                              */
/* ------------------------------------------------------------------ */
export type Mat = { k: "m"; r: Num[][] };
export type Vec = { k: "v"; v: Num[] };
export type Val = Num | Mat | Vec;
export const isMat = (v: Val): v is Mat => (v as Mat).k === "m";
export const isVec = (v: Val): v is Vec => (v as Vec).k === "v";
export const isNum = (v: Val): v is Num => !isMat(v) && !isVec(v);

export type Angle = "deg" | "rad" | "gra";
export type Ctx = {
  angle: Angle;
  complex: boolean; // Complex mode: √(−1) etc. allowed
  base?: { radix: 2 | 8 | 10 | 16 } | null; // BASE-N mode
  vars: Record<string, Num>;
  ans: Val;
  mats: Record<string, Mat | null>;
  vcts: Record<string, Vec | null>;
  stat?: StatVars | null;
  /** set by Pol/Rec: values for display "r=…, θ=…" */
  pair?: [string, Num, string, Num] | null;
  deadline?: number;
};
export type StatVars = Record<string, () => Num> & { __xhat?: (y: Num) => Num[]; __yhat?: (x: Num) => Num };

/* ------------------------------------------------------------------ */
/* AST                                                                 */
/* ------------------------------------------------------------------ */
type Ast =
  | { t: "num"; v: Num }
  | { t: "var"; n: string }
  | { t: "bin"; op: string; a: Ast; b: Ast }
  | { t: "neg"; a: Ast }
  | { t: "post"; op: string; a: Ast }
  | { t: "fn"; f: string; args: Ast[] }
  | { t: "dms"; parts: Ast[] }
  | { t: "calc"; f: "deriv" | "integ" | "sum" | "prod"; args: Ast[] };

type PT = Node & { pos: number };

const FUNCS = new Set([
  "sin(", "cos(", "tan(", "asin(", "acos(", "atan(", "sinh(", "cosh(", "tanh(", "asinh(", "acosh(", "atanh(",
  "ln(", "log(", "√(", "∛(", "10^(", "e^(", "Abs(", "Pol(", "Rec(", "GCD(", "LCM(", "Int(", "Intg(", "RanInt#(", "Rnd(",
  "Conjg(", "Arg(", "ReP(", "ImP(", "det(", "Trn(", "Identity(", "Ref(", "Rref(", "Angle(", "UnitV(", "P(", "Q(", "R(",
  "Not(", "Neg(", "Sum(", "Mean(", "Min(", "Max(", "log_(", "d/dx(", "∫(", "Σ(", "Π(", "(",
]);
const OPERANDS = new Set(["A", "B", "C", "D", "E", "F", "x", "y", "M", "Ans", "π", "e", "i", "Ran#", "MatA", "MatB", "MatC", "MatD", "MatAns", "VctA", "VctB", "VctC", "VctD", "VctAns"]);
const POSTFIX = new Set(["²", "³", "⁻¹", "!", "%", "°", "ʳ", "ᵍ", "x̂", "x̂₁", "x̂₂", "ŷ", "▶t"]);
const isDigit = (v: string, hex: boolean) => /^[0-9.]$/.test(v) || (hex && /^[A-F]$/.test(v));

class Parser {
  i = 0;
  constructor(private t: PT[], private base: boolean) {}
  peek(): PT | undefined { return this.t[this.i]; }
  v(): string | undefined { const p = this.peek(); return p && p.k === "t" ? p.v : undefined; }
  err(): never { throw new CalcError("Syntax ERROR", this.peek()?.pos ?? this.t.length); }
  done() { return this.i >= this.t.length; }

  expr(): Ast { return this.logic(); }
  logic(): Ast {
    let a = this.addsub();
    for (;;) {
      const v = this.v();
      if (v === "and" || v === "or" || v === "xor" || v === "xnor") { this.i++; a = { t: "bin", op: v, a, b: this.addsub() }; }
      else return a;
    }
  }
  addsub(): Ast {
    let a = this.muldiv();
    for (;;) {
      const v = this.v();
      if (v === "+" || v === "−") { this.i++; a = { t: "bin", op: v, a, b: this.muldiv() }; }
      else return a;
    }
  }
  muldiv(): Ast {
    let a = this.dot();
    for (;;) {
      const v = this.v();
      if (v === "×" || v === "÷") { this.i++; a = { t: "bin", op: v, a, b: this.dot() }; }
      else return a;
    }
  }
  dot(): Ast {
    let a = this.perm();
    while (this.v() === "·") { this.i++; a = { t: "bin", op: "·", a, b: this.perm() }; }
    return a;
  }
  perm(): Ast {
    let a = this.implied();
    for (;;) {
      const v = this.v();
      if (v === "nPr" || v === "nCr" || v === "∠") { this.i++; a = { t: "bin", op: v, a, b: this.implied() }; }
      else return a;
    }
  }
  startsOperand(): boolean {
    const p = this.peek();
    if (!p) return false;
    if (p.k === "tpl") return p.f !== "pow";
    const v = p.v;
    return isDigit(v, this.base) || OPERANDS.has(v) || FUNCS.has(v) || v === "neg" || v.startsWith("c:") || v.startsWith("stat:") || v.startsWith("cell:") || v.startsWith("range:") || /^[dhbo]$/.test(v);
  }
  implied(): Ast {
    let a = this.neg();
    while (this.startsOperand()) {
      if (this.v() === "neg") this.err();
      a = { t: "bin", op: "×i", a, b: this.neg() };
    }
    return a;
  }
  neg(): Ast {
    if (this.v() === "neg") { this.i++; return { t: "neg", a: this.neg() }; }
    return this.frac();
  }
  frac(): Ast {
    const a = this.pow();
    if (this.v() !== "⌟") return a;
    this.i++;
    const b = this.pow();
    if (this.v() !== "⌟") return { t: "bin", op: "÷f", a, b };
    this.i++;
    const c = this.pow();
    return { t: "bin", op: "+m", a, b: { t: "bin", op: "÷f", a: b, b: c } };
  }
  pow(): Ast {
    let a = this.post();
    for (;;) {
      const v = this.v();
      if (v === "^(" || v === "ˣ√(") {
        this.i++;
        const b = this.expr();
        this.close();
        a = v === "^(" ? { t: "bin", op: "^", a, b } : { t: "bin", op: "root", a: b, b: a };
        a = this.postOps(a);
      } else return a;
    }
  }
  close() {
    if (this.v() === ")") this.i++;
    else if (!this.done() && this.v() !== ":" && this.v() !== "=") this.err();
  }
  post(): Ast { return this.postOps(this.primary()); }
  postOps(a: Ast): Ast {
    for (;;) {
      const p = this.peek();
      if (!p) return a;
      if (p.k === "tpl" && p.f === "pow") {
        this.i++;
        a = { t: "bin", op: "^", a, b: sub(p.s[0], this.base) };
        continue;
      }
      if (p.k !== "t") return a;
      if (POSTFIX.has(p.v) || p.v.startsWith("conv:") || p.v.startsWith("eng:")) { this.i++; a = { t: "post", op: p.v, a }; continue; }
      if (p.v === "dms") {
        this.i++;
        const parts = [a];
        // a°b°c° — up to three parts
        while (parts.length < 3) {
          const save = this.i;
          const n = this.peek();
          if (!n || n.k !== "t" || !isDigit(n.v, false)) break;
          const b = this.primary();
          if (this.v() !== "dms") { this.i = save; break; }
          this.i++;
          parts.push(b);
        }
        a = { t: "dms", parts };
        continue;
      }
      return a;
    }
  }
  number(): Ast {
    let s = "";
    let radixPrefix: string | null = null;
    if (/^[dhbo]$/.test(this.v() ?? "")) { radixPrefix = this.v()!; this.i++; }
    while (this.v() !== undefined && isDigit(this.v()!, this.base || radixPrefix === "h")) { s += this.v(); this.i++; }
    if (this.base || radixPrefix) {
      if (s.includes(".")) this.err();
      return { t: "num", v: parseBase(s, radixPrefix) };
    }
    if (this.v() === "E") {
      this.i++;
      let e = "";
      if (this.v() === "neg" || this.v() === "−") { e = "-"; this.i++; }
      while (this.v() !== undefined && /^[0-9]$/.test(this.v()!)) { e += this.v(); this.i++; }
      if (e === "" || e === "-") this.err();
      s = (s || "1") + "E" + e;
    }
    if ((s.match(/\./g) ?? []).length > 1 || s === ".") this.err();
    const r = decToRat(s.replace(/^\./, "0."));
    const v = new D(s.replace("E", "e").replace(/^\./, "0."));
    return { t: "num", v: { re: v, im: new D(0), ex: r ? exRat(r) : null } };
  }
  args(): Ast[] {
    const out = [this.expr()];
    while (this.v() === ",") { this.i++; out.push(this.expr()); }
    this.close();
    return out;
  }
  primary(): Ast {
    const p = this.peek();
    if (!p) this.err();
    if (p.k === "tpl") {
      this.i++;
      const s = (k: number) => sub(p.s[k], this.base);
      switch (p.f) {
        case "frac": return { t: "bin", op: "÷f", a: s(0), b: s(1) };
        case "mixed": return { t: "bin", op: "+m", a: s(0), b: { t: "bin", op: "÷f", a: s(1), b: s(2) } };
        case "sqrt": return { t: "fn", f: "√(", args: [s(0)] };
        case "root": return { t: "bin", op: "root", a: s(0), b: s(1) };
        case "log": return { t: "fn", f: "logab", args: [s(0), s(1)] };
        case "e10": return { t: "fn", f: "10^(", args: [s(0)] };
        case "ee": return { t: "fn", f: "e^(", args: [s(0)] };
        case "abs": return { t: "fn", f: "Abs(", args: [s(0)] };
        case "deriv": return { t: "calc", f: "deriv", args: [s(0), s(1)] };
        case "integ": return { t: "calc", f: "integ", args: [s(0), s(1), s(2)] };
        case "sum": return { t: "calc", f: "sum", args: [s(0), s(1), s(2)] };
        case "prod": return { t: "calc", f: "prod", args: [s(0), s(1), s(2)] };
        default: this.err();
      }
    }
    const v = p.v;
    if (isDigit(v, this.base) || /^[dhbo]$/.test(v) || v === "E") return this.number();
    if (OPERANDS.has(v) || v.startsWith("c:") || v.startsWith("stat:") || v.startsWith("cell:") || v.startsWith("range:")) { this.i++; return { t: "var", n: v }; }
    if (v === "(") { this.i++; const e = this.expr(); this.close(); return e; }
    if (v === "d/dx(" || v === "∫(" || v === "Σ(" || v === "Π(") {
      this.i++;
      const a = this.args();
      const f = v === "d/dx(" ? "deriv" : v === "∫(" ? "integ" : v === "Σ(" ? "sum" : "prod";
      return { t: "calc", f, args: a };
    }
    if (FUNCS.has(v)) { this.i++; return { t: "fn", f: v, args: this.args() }; }
    this.err();
  }
}

function parseBase(s: string, prefix: string | null): Num {
  const radix = prefix === "h" ? 16 : prefix === "b" ? 2 : prefix === "o" ? 8 : prefix === "d" ? 10 : curRadix;
  if (!s) throw new CalcError("Syntax ERROR");
  const valid = radix === 16 ? /^[0-9A-F]+$/ : radix === 10 ? /^[0-9]+$/ : radix === 8 ? /^[0-7]+$/ : /^[01]+$/;
  if (!valid.test(s)) throw new CalcError("Syntax ERROR");
  let n = BigInt(radix === 16 ? "0x" + s : radix === 8 ? "0o" + s : radix === 2 ? "0b" + s : s);
  if (radix !== 10) n = BigInt.asIntN(32, n);
  return ratNum(n);
}
let curRadix: 2 | 8 | 10 | 16 = 10;

function sub(nodes: Node[], base: boolean): Ast {
  if (!nodes.length) throw new CalcError("Syntax ERROR");
  const p = new Parser(nodes.map((n, pos) => ({ ...n, pos })), base);
  const e = p.expr();
  if (!p.done()) p.err();
  return e;
}

/** Parse a top-level input; returns statements split on ":" plus an optional "=" equation. */
export function parse(nodes: Node[], ctx: Ctx): { stmts: Ast[]; eq?: [Ast, Ast] } {
  curRadix = ctx.base?.radix ?? 10;
  const base = !!ctx.base;
  const pts = nodes.map((n, pos) => ({ ...n, pos }));
  const p = new Parser(pts, base);
  const stmts: Ast[] = [];
  let eq: [Ast, Ast] | undefined;
  if (!pts.length) throw new CalcError("Syntax ERROR");
  for (;;) {
    const a = p.expr();
    if (p.v() === "=") {
      p.i++;
      eq = [a, p.expr()];
      stmts.push({ t: "bin", op: "−", a: eq[0], b: eq[1] });
    } else stmts.push(a);
    if (p.done()) break;
    if (p.v() === ":") { p.i++; if (p.done()) p.err(); continue; }
    p.err();
  }
  return { stmts, eq };
}

/* ------------------------------------------------------------------ */
/* Arithmetic                                                          */
/* ------------------------------------------------------------------ */
const Z = () => new D(0);
const PI = () => D.acos(-1);
const real = (re: Dec, ex?: Exact | null): Num => ({ re, im: Z(), ex: ex ?? null });

export function add(a: Num, b: Num): Num {
  return check({ re: a.re.add(b.re), im: a.im.add(b.im), ex: isReal(a) && isReal(b) ? exAdd(a.ex, b.ex) : null });
}
export const negN = (a: Num): Num => ({ re: a.re.neg(), im: a.im.neg(), ex: exNeg(a.ex) });
export const sub2 = (a: Num, b: Num) => add(a, negN(b));
export function mul(a: Num, b: Num): Num {
  if (isReal(a) && isReal(b)) return check(real(a.re.mul(b.re), exMul(a.ex, b.ex)));
  return check({ re: a.re.mul(b.re).sub(a.im.mul(b.im)), im: a.re.mul(b.im).add(a.im.mul(b.re)) });
}
export function div(a: Num, b: Num): Num {
  if (b.re.isZero() && b.im.isZero()) throw mathErr();
  if (isReal(a) && isReal(b)) return check(real(a.re.div(b.re), exDiv(a.ex, b.ex)));
  const d = b.re.mul(b.re).add(b.im.mul(b.im));
  return check({ re: a.re.mul(b.re).add(a.im.mul(b.im)).div(d), im: a.im.mul(b.re).sub(a.re.mul(b.im)).div(d) });
}
const absC = (a: Num) => a.re.mul(a.re).add(a.im.mul(a.im)).sqrt();
const argC = (a: Num) => D.atan2(a.im, a.re);
const polar = (r: Dec, t: Dec): Num => check({ re: r.mul(D.cos(t)), im: r.mul(D.sin(t)) });
function lnC(a: Num): Num {
  if (a.re.isZero() && a.im.isZero()) throw mathErr();
  return { re: D.ln(absC(a)), im: argC(a) };
}
function expC(a: Num): Num {
  if (isReal(a)) return check(real(D.exp(a.re), a.re.isZero() ? exRat(rat(1n)) : null));
  return polar(D.exp(a.re), a.im);
}

function asRat(a: Num): Rat | null { return isReal(a) ? exAsRat(a.ex) : null; }

export function pow(a: Num, b: Num, ctx: Ctx): Num {
  if (isReal(a) && isReal(b)) {
    const br = asRat(b);
    if (a.re.isZero()) {
      if (b.re.isPositive() && !b.re.isZero()) return ratNum(0);
      throw mathErr();
    }
    if (b.re.isInteger() && b.re.abs().lte(1e6)) {
      const n = b.re.toNumber();
      const ex = Math.abs(n) <= 64 ? exPowInt(a.ex, n) : null;
      const v = a.re.pow(b.re);
      return check(real(ex ? exToDec(ex) : v, ex));
    }
    if (a.re.isNeg()) {
      // negative base with rational exponent p/q, q odd → real result
      if (br && br.d % 2n === 1n && br.d < 10n ** 6n) {
        const mag = a.re.neg().pow(b.re);
        return check(real(br.n % 2n === 0n ? mag : mag.neg()));
      }
      if (!ctx.complex) throw mathErr();
      return expC(mul(b, lnC(a)));
    }
    // exact: rational^(1/2) or (p/q)
    if (br && br.d === 2n) {
      const s = exSqrt(a.ex);
      const ex = s ? exPowInt(s, Number(br.n)) : null;
      if (ex) return check(real(exToDec(ex), ex));
    }
    return check(real(a.re.pow(b.re)));
  }
  if (!ctx.complex) throw mathErr();
  if (a.re.isZero() && a.im.isZero()) return ratNum(0);
  if (isReal(b) && b.re.isInteger() && b.re.abs().lte(64)) {
    let n = b.re.toNumber();
    let r: Num = ratNum(1), base = n < 0 ? div(ratNum(1), a) : a;
    n = Math.abs(n);
    while (n) { if (n & 1) r = mul(r, base); base = mul(base, base); n >>= 1; }
    return r;
  }
  return expC(mul(b, lnC(a)));
}
export function sqrtN(a: Num, ctx: Ctx): Num {
  if (isReal(a)) {
    if (a.re.isNeg()) {
      if (!ctx.complex) throw mathErr();
      const s = sqrtN(negN(a), ctx);
      return { re: Z(), im: s.re };
    }
    const ex = exSqrt(a.ex);
    return check(real(ex ? exToDec(ex) : a.re.sqrt(), ex));
  }
  const r = absC(a).sqrt();
  return polar(r, argC(a).div(2));
}

/* ------------------------------ trigonometry ---------------------------- */
// sin(k·15°) for k = 0…6 as exact forms
const s2 = 2n, s3 = 3n, s6 = 6n;
const R = (n: bigint, d: bigint): Rat => ({ n, d });
const SIN15: Exact[] = [
  { k: "s", t: [] },
  { k: "s", t: [{ c: R(-1n, 4n), r: s2 }, { c: R(1n, 4n), r: s6 }] },
  { k: "s", t: [{ c: R(1n, 2n), r: 1n }] },
  { k: "s", t: [{ c: R(1n, 2n), r: s2 }] },
  { k: "s", t: [{ c: R(1n, 2n), r: s3 }] },
  { k: "s", t: [{ c: R(1n, 4n), r: s2 }, { c: R(1n, 4n), r: s6 }] },
  { k: "s", t: [{ c: R(1n, 1n), r: 1n }] },
];
const TAN15: (Exact | null)[] = [
  { k: "s", t: [] },
  { k: "s", t: [{ c: R(2n, 1n), r: 1n }, { c: R(-1n, 1n), r: s3 }] },
  { k: "s", t: [{ c: R(1n, 3n), r: s3 }] },
  { k: "s", t: [{ c: R(1n, 1n), r: 1n }] },
  { k: "s", t: [{ c: R(1n, 1n), r: s3 }] },
  { k: "s", t: [{ c: R(2n, 1n), r: 1n }, { c: R(1n, 1n), r: s3 }] },
  null,
];
/** Angle in degrees as an exact rational, when known exactly. */
function degreesExact(a: Num, unit: Angle): Rat | null {
  if (!isReal(a) || !a.ex) return null;
  if (unit === "deg") return exAsRat(a.ex);
  if (unit === "gra") { const r = exAsRat(a.ex); return r && rat(r.n * 9n, r.d * 10n); }
  if (a.ex.k === "p") return rat(a.ex.c.n * 180n, a.ex.c.d);
  const r = exAsRat(a.ex);
  return r && r.n === 0n ? r : null;
}
export function toRad(a: Dec, unit: Angle): Dec {
  if (unit === "rad") return a;
  return unit === "deg" ? a.mul(PI()).div(180) : a.mul(PI()).div(200);
}
function fromRad(a: Dec, unit: Angle): Dec {
  if (unit === "rad") return a;
  return unit === "deg" ? a.mul(180).div(PI()) : a.mul(200).div(PI());
}
/** Casio rounds very small trig residues (sin 180° etc.) to zero. */
const snap = (x: Dec) => (x.abs().lt("1e-13") ? new D(0) : x);

function trig(f: "sin" | "cos" | "tan", a: Num, ctx: Ctx): Num {
  if (!isReal(a)) {
    if (!ctx.complex) throw mathErr();
    throw new CalcError("Math ERROR");
  }
  if (a.re.abs().gte(f === "tan" ? "1e10" : "1e10") && ctx.angle === "deg") throw mathErr();
  const deg = degreesExact(a, ctx.angle);
  if (deg && deg.d === 1n && deg.n % 15n === 0n) {
    let k = Number(((deg.n % 360n) + 360n) % 360n) / 15; // 0..23
    if (f === "cos") k = (k + 6) % 24;
    if (f === "sin" || f === "cos") {
      const quad = Math.floor(k / 6), r = k % 6;
      const idx = quad % 2 === 0 ? r : 6 - r;
      const sign = quad >= 2 ? -1 : 1;
      const ex = sign < 0 ? exNeg(SIN15[idx]) : SIN15[idx];
      return real(exToDec(ex!), ex);
    }
    const m = k % 12;
    if (m === 6) throw mathErr();
    const ex = m <= 6 ? TAN15[m] : exNeg(TAN15[12 - m]);
    return real(exToDec(ex!), ex);
  }
  const r = toRad(a.re, ctx.angle);
  const v = f === "sin" ? D.sin(r) : f === "cos" ? D.cos(r) : D.tan(r);
  if (f === "tan" && D.cos(r).abs().lt("1e-14")) throw mathErr();
  return check(real(snap(v)));
}
function sameEx(a: Exact | null | undefined, b: Exact): boolean {
  if (!a || a.k !== "s" || b.k !== "s" || a.t.length !== b.t.length) return false;
  return a.t.every((x, i) => x.r === b.t[i].r && x.c.n === b.t[i].c.n && x.c.d === b.t[i].c.d);
}
function angleOut(deg: Rat, ctx: Ctx): Num {
  if (ctx.angle === "deg") return fromEx(exRat(deg));
  if (ctx.angle === "gra") return fromEx(exRat(rat(deg.n * 10n, deg.d * 9n)));
  const c = rat(deg.n, deg.d * 180n);
  return c ? fromEx({ k: "p", c }) : ratNum(0);
}
function atrig(f: "asin" | "acos" | "atan", a: Num, ctx: Ctx): Num {
  if (!isReal(a)) throw mathErr();
  if (f !== "atan" && a.re.abs().gt(1)) throw mathErr();
  if (a.ex) {
    for (let k = -6; k <= 6; k++) {
      const t = f === "atan" ? (k === 6 || k === -6 ? null : k >= 0 ? TAN15[k] : exNeg(TAN15[-k])) : k >= 0 ? SIN15[k] : exNeg(SIN15[-k]);
      if (t && sameEx(a.ex, t) || (t && t.k === "s" && t.t.length === 0 && a.re.isZero())) {
        const deg = BigInt(k * 15);
        return angleOut({ n: f === "acos" ? 90n - deg : deg, d: 1n }, ctx);
      }
    }
  }
  const v = f === "asin" ? D.asin(a.re) : f === "acos" ? D.acos(a.re) : D.atan(a.re);
  return check(real(fromRad(v, ctx.angle)));
}

/* --------------------------- integer helpers --------------------------- */
function intArg(a: Num): bigint {
  if (!isReal(a) || !a.re.isInteger()) throw mathErr();
  return BigInt(a.re.toFixed(0));
}
function factorial(a: Num): Num {
  const n = intArg(a);
  if (n < 0n || n > 69n) throw mathErr();
  let r = 1n;
  for (let k = 2n; k <= n; k++) r *= k;
  return check({ re: new D(r.toString()), im: Z(), ex: r < 10n ** 18n ? exRat(rat(r)) : null });
}
function perm(nA: Num, rA: Num, comb: boolean): Num {
  const n = intArg(nA), r = intArg(rA);
  if (n < 0n || r < 0n || r > n || n >= 10n ** 10n) throw mathErr();
  let p = 1n;
  for (let k = 0n; k < r; k++) p *= n - k;
  if (comb) { let f = 1n; for (let k = 2n; k <= r; k++) f *= k; p /= f; }
  return check({ re: new D(p.toString()), im: Z(), ex: p < 10n ** 18n ? exRat(rat(p)) : null });
}
const bgcd = (a: bigint, b: bigint): bigint => (b ? bgcd(b, a % b) : a < 0n ? -a : a);

/* ------------------------------------------------------------------ */
/* Evaluation                                                          */
/* ------------------------------------------------------------------ */
export function evaluate(nodes: Node[], ctx: Ctx): Val {
  const { stmts } = parse(nodes, ctx);
  let last: Val = ctx.ans;
  for (const s of stmts) { last = ev(s, ctx); ctx.ans = last; }
  return last;
}
export function evalAst(a: Ast, ctx: Ctx) { return ev(a, ctx); }

function N(v: Val): Num {
  if (!isNum(v)) throw new CalcError("Math ERROR");
  return v;
}
function ev(a: Ast, ctx: Ctx): Val {
  if (ctx.deadline && Date.now() > ctx.deadline) throw new CalcError("Time Out");
  switch (a.t) {
    case "num": return a.v;
    case "var": return variable(a.n, ctx);
    case "neg": {
      const v = ev(a.a, ctx);
      if (isMat(v)) return { k: "m", r: v.r.map((row) => row.map(negN)) };
      if (isVec(v)) return { k: "v", v: v.v.map(negN) };
      return baseWrap(negN(v), ctx);
    }
    case "dms": {
      let s = ratNum(0);
      a.parts.forEach((p, i) => { s = add(s, div(N(ev(p, ctx)), ratNum([1, 60, 3600][i]))); });
      // a°b°c° entered in Rad/Gra is converted from degrees
      return s;
    }
    case "post": return postfix(a.op, ev(a.a, ctx), ctx);
    case "bin": return binary(a.op, a.a, a.b, ctx);
    case "fn": return fn(a.f, a.args, ctx);
    case "calc": return calculus(a.f, a.args, ctx);
  }
}

function variable(n: string, ctx: Ctx): Val {
  if (n === "π") return fromEx({ k: "p", c: { n: 1n, d: 1n } });
  if (n === "e") return { re: D.exp(1), im: Z(), ex: null };
  if (n === "i") { if (!ctx.complex) throw new CalcError("Syntax ERROR"); return num(0, 1); }
  if (n === "Ans") return ctx.ans;
  if (n === "Ran#") { const r = Math.floor(Math.random() * 1000); return fromEx(exRat(rat(BigInt(r), 1000n))); }
  if (n.startsWith("Mat")) { const m = ctx.mats[n.slice(3)]; if (!m) throw new CalcError("Variable ERROR"); return m; }
  if (n.startsWith("Vct")) { const m = ctx.vcts[n.slice(3)]; if (!m) throw new CalcError("Variable ERROR"); return m; }
  if (n.startsWith("cell:")) { const c = ctx.vars[n]; if (c === undefined) return ratNum(0); if ((c as unknown as { err?: boolean }).err) throw mathErr(); return c; }
  if (n.startsWith("range:")) {
    const m = /^range:([A-E])(\d+):([A-E])(\d+)$/.exec(n);
    if (!m) throw new CalcError("Syntax ERROR");
    const [c1, c2] = [m[1].charCodeAt(0), m[3].charCodeAt(0)].sort((a, b) => a - b);
    const [r1, r2] = [+m[2], +m[4]].sort((a, b) => a - b);
    const out: Num[] = [];
    for (let c = c1; c <= c2; c++) for (let r = r1; r <= r2; r++) { const v = ctx.vars[`cell:${String.fromCharCode(c)}${r}`]; if (v) out.push(v); }
    return { k: "v", v: out };
  }
  if (n.startsWith("c:")) { const [, val] = n.split(":").slice(1); return { re: new D(val), im: Z(), ex: null }; }
  if (n.startsWith("stat:")) {
    const k = n.slice(5);
    const f = ctx.stat?.[k];
    if (!f) throw mathErr();
    return f();
  }
  return ctx.vars[n] ?? ratNum(0);
}

function baseWrap(v: Num, ctx: Ctx): Num {
  if (!ctx.base) return v;
  if (!v.re.isInteger()) v = { re: v.re.trunc(), im: Z(), ex: null };
  const b = BigInt(v.re.toFixed(0));
  const lim = ctx.base.radix === 10 ? 2147483648n : 0n;
  if (ctx.base.radix === 10) {
    if (b >= lim || b < -lim) throw mathErr();
    return ratNum(b);
  }
  if (b >= 4294967296n || b < -2147483648n) throw mathErr();
  return ratNum(BigInt.asIntN(32, b));
}

function postfix(op: string, v: Val, ctx: Ctx): Val {
  if (op === "⁻¹" && isMat(v)) return matInv(v);
  if ((op === "²" || op === "³") && isMat(v)) return matPow(v, op === "²" ? 2 : 3);
  if (op === "x̂" || op === "x̂₁" || op === "x̂₂") {
    const xs = ctx.stat?.__xhat?.(N(v));
    if (!xs) throw mathErr();
    return xs[op === "x̂₂" ? 1 : 0] ?? (() => { throw mathErr(); })();
  }
  if (op === "ŷ") { const f = ctx.stat?.__yhat; if (!f) throw mathErr(); return f(N(v)); }
  const a = N(v);
  switch (op) {
    case "²": return pow(a, ratNum(2), ctx);
    case "³": return pow(a, ratNum(3), ctx);
    case "⁻¹": return div(ratNum(1), a);
    case "!": return factorial(a);
    case "%": return div(a, ratNum(100));
    case "°": return angleConv(a, "deg", ctx);
    case "ʳ": return angleConv(a, "rad", ctx);
    case "ᵍ": return angleConv(a, "gra", ctx);
    case "▶t": { const f = ctx.stat?.["__t"]; if (!f) throw mathErr(); return div(sub2(a, ctx.stat!["x̄"]()), ctx.stat!["σx"]()); }
  }
  if (op.startsWith("eng:")) return mul(a, fromEx(exRat(decToRat("1E" + op.slice(4)))));
  if (op.startsWith("conv:")) {
    const [, mul1, off] = op.split(":");
    return check(real(a.re.mul(new D(mul1)).add(new D(off || 0))));
  }
  throw new CalcError("Syntax ERROR");
}
function angleConv(a: Num, from: Angle, ctx: Ctx): Num {
  if (from === ctx.angle) return a;
  const toDeg: Record<Angle, Num> = { deg: ratNum(1), rad: div(ratNum(180), N(variable("π", ctx))), gra: ratNum(9, 10) };
  const deg = mul(a, toDeg[from]);
  return div(deg, toDeg[ctx.angle]);
}

function binary(op: string, aA: Ast, bA: Ast, ctx: Ctx): Val {
  const a = ev(aA, ctx), b = ev(bA, ctx);
  if (!isNum(a) || !isNum(b)) return matBinary(op, a, b);
  let r: Num;
  switch (op) {
    case "+": case "+m": r = add(a, b); break;
    case "−": r = sub2(a, b); break;
    case "×": case "×i": r = mul(a, b); break;
    case "÷": case "÷f": if (ctx.base) { if (b.re.isZero()) throw mathErr(); r = { re: a.re.div(b.re).trunc(), im: Z(), ex: null }; } else r = div(a, b); break;
    case "^": r = pow(a, b, ctx); break;
    case "root": {
      // ˣ√: index a, radicand b
      if (a.re.isZero()) throw mathErr();
      if (isReal(a) && a.re.eq(2)) r = sqrtN(b, ctx);
      else if (isReal(a) && a.re.isInteger() && a.re.abs().lte(64) && isReal(b) && b.ex) {
        // try exact integer root
        const k = a.re.toNumber();
        const guess = b.re.abs().pow(new D(1).div(Math.abs(k))).toDecimalPlaces(10);
        const g = guess.round();
        const back = exPowInt(exRat(rat(BigInt(g.toFixed(0)))), Math.abs(k));
        if (b.re.isNeg() && k % 2 === 0) throw mathErr();
        if (back && sameEx(back, b.re.isNeg() ? exNeg(b.ex)! : b.ex)) {
          let x = ratNum(BigInt(g.toFixed(0)) * (b.re.isNeg() ? -1n : 1n));
          if (k < 0) x = div(ratNum(1), x);
          r = x;
        } else r = pow(b, div(ratNum(1), a), ctx);
      } else r = pow(b, div(ratNum(1), a), ctx);
      break;
    }
    case "nPr": r = perm(a, b, false); break;
    case "nCr": r = perm(a, b, true); break;
    case "∠": {
      if (!ctx.complex) throw new CalcError("Syntax ERROR");
      const t = toRad(a.re.mul(0).add(b.re), ctx.angle);
      r = polar(a.re, t);
      if (a.re.isZero()) r = ratNum(0);
      r = { re: snapRel(r.re, a.re), im: snapRel(r.im, a.re) };
      break;
    }
    case "and": case "or": case "xor": case "xnor": {
      const x = BigInt(a.re.toFixed(0)), y = BigInt(b.re.toFixed(0));
      let z = op === "and" ? x & y : op === "or" ? x | y : x ^ y;
      if (op === "xnor") z = ~z;
      r = ratNum(BigInt.asIntN(32, z));
      break;
    }
    default: throw new CalcError("Syntax ERROR");
  }
  return baseWrap(r, ctx);
}
const snapRel = (x: Dec, scale: Dec) => (x.abs().lt(scale.abs().mul("1e-13")) ? new D(0) : x);

function fn(f: string, args: Ast[], ctx: Ctx): Val {
  const vals = args.map((x) => ev(x, ctx));
  const need = (k: number) => { if (vals.length !== k) throw new CalcError("Syntax ERROR"); };
  const A = () => N(vals[0]);
  // matrix / vector functions
  if (f === "det(") { need(1); const m = vals[0]; if (!isMat(m)) throw mathErr(); return det(m); }
  if (f === "Trn(") { need(1); const m = vals[0]; if (!isMat(m)) throw mathErr(); return { k: "m", r: m.r[0].map((_, j) => m.r.map((row) => row[j])) }; }
  if (f === "Identity(") { need(1); const n = Number(intArg(A())); if (n < 1 || n > 4) throw new CalcError("Argument ERROR"); return { k: "m", r: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => ratNum(i === j ? 1 : 0))) }; }
  if (f === "Ref(" || f === "Rref(") { need(1); const m = vals[0]; if (!isMat(m)) throw mathErr(); return rowEchelon(m, f === "Rref("); }
  if (f === "UnitV(") { need(1); const v = vals[0]; if (!isVec(v)) throw mathErr(); const n = vecNorm(v); if (n.re.isZero()) throw mathErr(); return { k: "v", v: v.v.map((x) => div(x, n)) }; }
  if (f === "Angle(") {
    need(2); const [u, v] = vals; if (!isVec(u) || !isVec(v) || u.v.length !== v.v.length) throw new CalcError("Dimension ERROR");
    const c = div(vecDot(u, v), mul(vecNorm(u), vecNorm(v)));
    return atrig("acos", { re: D.max(-1, D.min(1, c.re)), im: Z(), ex: c.ex }, ctx);
  }
  if (f === "Abs(" && vals.length === 1 && isVec(vals[0])) return vecNorm(vals[0]);
  if (f === "Sum(" || f === "Mean(" || f === "Min(" || f === "Max(") {
    need(1); const v = vals[0]; if (!isVec(v)) throw new CalcError("Syntax ERROR");
    if (!v.v.length) { if (f === "Sum(") return ratNum(0); throw mathErr(); }
    if (f === "Min(" || f === "Max(") return v.v.reduce((a, b) => ((f === "Min(" ? b.re.lt(a.re) : b.re.gt(a.re)) ? b : a));
    const s = v.v.reduce((a, b) => add(a, b), ratNum(0));
    return f === "Sum(" ? s : div(s, ratNum(v.v.length));
  }
  if (f === "log_(") { need(2); return logab(N(vals[0]), N(vals[1]), ctx); }
  switch (f) {
    case "(": need(1); return vals[0];
    case "sin(": need(1); return trig("sin", A(), ctx);
    case "cos(": need(1); return trig("cos", A(), ctx);
    case "tan(": need(1); return trig("tan", A(), ctx);
    case "asin(": need(1); return atrig("asin", A(), ctx);
    case "acos(": need(1); return atrig("acos", A(), ctx);
    case "atan(": need(1); return atrig("atan", A(), ctx);
    case "sinh(": need(1); return check(real(D.sinh(A().re)));
    case "cosh(": need(1); return check(real(D.cosh(A().re)));
    case "tanh(": need(1); return check(real(D.tanh(A().re)));
    case "asinh(": need(1); return check(real(D.asinh(A().re)));
    case "acosh(": { need(1); if (A().re.lt(1)) throw mathErr(); return check(real(D.acosh(A().re))); }
    case "atanh(": { need(1); if (A().re.abs().gte(1)) throw mathErr(); return check(real(D.atanh(A().re))); }
    case "ln(": {
      need(1); const a = A();
      if (!isReal(a) || a.re.lte(0)) { if (!ctx.complex || (a.re.isZero() && a.im.isZero())) throw mathErr(); return lnC(a); }
      const one = asRat(a); if (one && one.n === 1n && one.d === 1n) return ratNum(0);
      return check(real(D.ln(a.re)));
    }
    case "log(": {
      if (vals.length === 2) return logab(N(vals[0]), N(vals[1]), ctx);
      need(1); const a = A();
      if (!isReal(a) || a.re.lte(0)) { if (!ctx.complex || (a.re.isZero() && a.im.isZero())) throw mathErr(); return div(lnC(a), real(D.ln(10))); }
      return logab(ratNum(10), a, ctx);
    }
    case "logab": return logab(N(vals[0]), N(vals[1]), ctx);
    case "√(": need(1); return sqrtN(A(), ctx);
    case "∛(": need(1); return binary("root", { t: "num", v: ratNum(3) }, { t: "num", v: A() }, ctx);
    case "10^(": need(1); return pow(ratNum(10), A(), ctx);
    case "e^(": need(1); { const a = A(); return isReal(a) ? check(real(D.exp(a.re), a.re.isZero() ? exRat(rat(1n)) : null)) : ctx.complex ? expC(a) : (() => { throw mathErr(); })(); }
    case "Abs(": {
      need(1); const a = A();
      if (!isReal(a)) return check(real(absC(a)));
      return a.re.isNeg() ? negN(a) : a;
    }
    case "Pol(": {
      need(2); const x = N(vals[0]), y = N(vals[1]);
      if (x.re.isZero() && y.re.isZero()) throw mathErr();
      const r = sqrtN(add(mul(x, x), mul(y, y)), ctx);
      let t: Num;
      if (x.re.isZero()) t = angleOut({ n: y.re.isPos() ? 90n : -90n, d: 1n }, ctx);
      else {
        t = atrig("atan", div(y, x), ctx);
        if (x.re.isNeg()) t = add(t, angleOut({ n: y.re.isNeg() ? -180n : 180n, d: 1n }, ctx));
      }
      ctx.vars.x = r; ctx.vars.y = t;
      ctx.pair = ["r", r, "θ", t];
      return r;
    }
    case "Rec(": {
      need(2); const r = N(vals[0]), t = N(vals[1]);
      const x = mul(r, trig("cos", t, ctx)), y = mul(r, trig("sin", t, ctx));
      ctx.vars.x = x; ctx.vars.y = y;
      ctx.pair = ["x", x, "y", y];
      return x;
    }
    case "GCD(": case "LCM(": {
      need(2); const a = intArg(N(vals[0])), b = intArg(N(vals[1]));
      if (a === 0n && b === 0n && f === "GCD(") throw mathErr();
      const g = bgcd(a, b);
      return ratNum(f === "GCD(" ? g : g === 0n ? 0n : (a < 0n ? -a : a) / g * (b < 0n ? -b : b));
    }
    case "Int(": need(1); { const a = A(); return { re: a.re.trunc(), im: Z(), ex: exRat(rat(BigInt(a.re.trunc().toFixed(0)))) }; }
    case "Intg(": need(1); { const a = A(); return { re: a.re.floor(), im: Z(), ex: exRat(rat(BigInt(a.re.floor().toFixed(0)))) }; }
    case "RanInt#(": {
      need(2); const a = intArg(N(vals[0])), b = intArg(N(vals[1]));
      if (a >= b) throw mathErr();
      return ratNum(a + BigInt(Math.floor(Math.random() * Number(b - a + 1n))));
    }
    case "Rnd(": need(1); return rndFn ? rndFn(A()) : A();
    case "Conjg(": need(1); return { re: A().re, im: A().im.neg(), ex: A().ex };
    case "Arg(": need(1); { const a = A(); if (a.re.isZero() && a.im.isZero()) throw mathErr(); const r = D.atan2(a.im, a.re); return check(real(fromRad(r, ctx.angle))); }
    case "ReP(": need(1); return { re: A().re, im: Z(), ex: A().ex };
    case "ImP(": need(1); return real(A().im);
    case "Not(": need(1); return ratNum(BigInt.asIntN(32, ~intArg(A())));
    case "Neg(": need(1); return ratNum(BigInt.asIntN(32, -intArg(A())));
    case "P(": case "Q(": case "R(": {
      need(1); const s = ctx.stat; if (!s) throw mathErr();
      const t = N(vals[0]).re.toNumber();
      const p = stdNormCdf(t);
      return real(new D(f === "P(" ? p : f === "R(" ? 1 - p : p - 0.5));
    }
  }
  throw new CalcError("Syntax ERROR");
}
export let rndFn: ((a: Num) => Num) | null = null;
export const setRnd = (f: (a: Num) => Num) => { rndFn = f; };

function logab(b: Num, x: Num, ctx: Ctx): Num {
  if (!isReal(b) || !isReal(x) || b.re.lte(0) || x.re.lte(0) || b.re.eq(1)) {
    if (ctx.complex && !(x.re.isZero() && x.im.isZero())) return div(lnC(x), lnC(b));
    throw mathErr();
  }
  const v = D.ln(x.re).div(D.ln(b.re));
  // exact integer result (log₂8 = 3, log 1000 = 3, log₂(1/4) = −2)
  const n = v.round();
  if (v.sub(n).abs().lt("1e-12") && n.abs().lte(64) && b.ex && x.ex) {
    const back = exPowInt(b.ex, n.toNumber());
    if (back && sameEx(back, x.ex)) return ratNum(BigInt(n.toFixed(0)));
  }
  return check(real(v));
}

/* -------------------------- calculus routines -------------------------- */
function withX(ctx: Ctx, x: Num, f: () => Val): Num {
  const old = ctx.vars.x;
  ctx.vars.x = x;
  try { return N(f()); } finally { ctx.vars.x = old ?? ratNum(0); }
}
function calculus(f: "deriv" | "integ" | "sum" | "prod", args: Ast[], ctx: Ctx): Num {
  const body = args[0];
  const F = (x: Dec) => withX(ctx, real(x), () => ev(body, ctx)).re;
  if (f === "deriv") {
    if (args.length < 2 || args.length > 3) throw new CalcError("Syntax ERROR");
    const a = N(ev(args[1], ctx)).re;
    // Richardson-extrapolated central difference
    let h = a.isZero() ? new D("1e-3") : a.abs().mul("1e-3");
    let prev: Dec | null = null;
    let best = new D(0);
    const tab: Dec[][] = [];
    for (let i = 0; i < 6; i++) {
      const d = F(a.add(h)).sub(F(a.sub(h))).div(h.mul(2));
      tab.push([d]);
      for (let j = 1; j <= i; j++) {
        const k = new D(4).pow(j);
        tab[i][j] = tab[i][j - 1].mul(k).sub(tab[i - 1][j - 1]).div(k.sub(1));
      }
      best = tab[i][i];
      if (prev && best.sub(prev).abs().lte(best.abs().mul("1e-11").add("1e-13"))) break;
      prev = best;
      h = h.div(2);
    }
    return check(real(snap(best.toSignificantDigits(12))));
  }
  if (f === "integ") {
    if (args.length < 3) throw new CalcError("Syntax ERROR");
    const a = N(ev(args[1], ctx)).re, b = N(ev(args[2], ctx)).re;
    if (a.eq(b)) return ratNum(0);
    const r = gaussKronrod(F, a, b, ctx, 0);
    return check(real(snap(r.toSignificantDigits(12))));
  }
  const a = N(ev(args[1], ctx)), b = N(ev(args[2], ctx));
  if (!a.re.isInteger() || !b.re.isInteger() || a.re.gt(b.re)) throw mathErr();
  let acc = f === "sum" ? ratNum(0) : ratNum(1);
  for (let k = a.re.toNumber(); k <= b.re.toNumber(); k++) {
    const v = withX(ctx, ratNum(k), () => ev(body, ctx));
    acc = f === "sum" ? add(acc, v) : mul(acc, v);
    if (ctx.deadline && Date.now() > ctx.deadline) throw new CalcError("Time Out");
  }
  return acc;
}
const GK_X = ["0.991455371120812639206854697526329", "0.949107912342758524526189684047851", "0.864864423359769072789712788640926", "0.741531185599394439863864773280788", "0.586087235467691130294144845693013", "0.405845151377397166906606412076961", "0.207784955007898467600689403773245", "0"];
const GK_WK = ["0.022935322010529224963732008058970", "0.063092092629978553290700663189204", "0.104790010322250183839876322541518", "0.140653259715525918745189590510238", "0.169004726639267902826583426598550", "0.190350578064785409913256402421014", "0.204432940075298892414161999234649", "0.209482141084727828012999174891714"];
const GK_WG = ["0.129484966168869693270611432679082", "0.279705391489276667901467771423780", "0.381830050505118944950369775488975", "0.417959183673469387755102040816327"];
function gaussKronrod(F: (x: Dec) => Dec, a: Dec, b: Dec, ctx: Ctx, depth: number): Dec {
  const c = a.add(b).div(2), h = b.sub(a).div(2);
  let k = new D(0), g = new D(0);
  for (let i = 0; i < 8; i++) {
    const x = new D(GK_X[i]).mul(h);
    const f1 = F(c.add(x)), f2 = i === 7 ? new D(0) : F(c.sub(x));
    const s = i === 7 ? f1 : f1.add(f2);
    k = k.add(s.mul(GK_WK[i]));
    if (i % 2 === 1) g = g.add(s.mul(GK_WG[(i - 1) / 2]));
    if (i === 7) g = g.add(f1.mul(GK_WG[3]));
  }
  k = k.mul(h); g = g.mul(h);
  if (ctx.deadline && Date.now() > ctx.deadline) throw new CalcError("Time Out");
  if (k.sub(g).abs().lte(k.abs().mul("1e-12").add("1e-14")) || depth > 12) return k;
  return gaussKronrod(F, a, c, ctx, depth + 1).add(gaussKronrod(F, c, b, ctx, depth + 1));
}

/* --------------------------- SOLVE (Newton) --------------------------- */
export function solve(nodes: Node[], ctx: Ctx, varName: string, guess: Num): { x: Num; lr: Num } {
  const { stmts, eq } = parse(nodes, ctx);
  const body = eq ? stmts[stmts.length - 1] : stmts[stmts.length - 1];
  const F = (x: Dec) => {
    const old = ctx.vars[varName];
    ctx.vars[varName] = real(x);
    try { return N(ev(body, ctx)).re; } finally { ctx.vars[varName] = old ?? ratNum(0); }
  };
  let x = guess.re;
  for (let it = 0; it < 150; it++) {
    if (ctx.deadline && Date.now() > ctx.deadline) throw new CalcError("Can't Solve");
    let fx: Dec;
    try { fx = F(x); } catch { x = x.add(0.5); continue; }
    if (fx.isZero()) break;
    const h = x.isZero() ? new D("1e-6") : x.abs().mul("1e-6");
    const d = F(x.add(h)).sub(F(x.sub(h))).div(h.mul(2));
    if (d.isZero()) { x = x.add(h.mul(1000)); continue; }
    const nx = x.sub(fx.div(d));
    if (nx.sub(x).abs().lte(nx.abs().mul("1e-13").add("1e-15"))) { x = nx; break; }
    x = nx;
    if (it === 149) throw new CalcError("Can't Solve");
  }
  const lr = F(x);
  const xr = x.toSignificantDigits(12);
  const ex = decToRat(xr.toFixed()) ;
  const short = ex && ex.d < 10n ** 6n ? exRat(ex) : null;
  return { x: real(xr, short), lr: real(snap(lr)) };
}

/* --------------------------- matrices/vectors -------------------------- */
function matBinary(op: string, a: Val, b: Val): Val {
  if (isMat(a) && isMat(b)) {
    if (op === "+" || op === "−") {
      if (a.r.length !== b.r.length || a.r[0].length !== b.r[0].length) throw new CalcError("Dimension ERROR");
      return { k: "m", r: a.r.map((row, i) => row.map((x, j) => (op === "+" ? add(x, b.r[i][j]) : sub2(x, b.r[i][j])))) };
    }
    if (op === "×" || op === "×i") {
      if (a.r[0].length !== b.r.length) throw new CalcError("Dimension ERROR");
      return { k: "m", r: a.r.map((row) => b.r[0].map((_, j) => row.reduce((s, x, k) => add(s, mul(x, b.r[k][j])), ratNum(0)))) };
    }
    if (op === "÷") return matBinary("×", a, matInv(b));
  }
  if (isVec(a) && isVec(b)) {
    if (a.v.length !== b.v.length) throw new CalcError("Dimension ERROR");
    if (op === "+" || op === "−") return { k: "v", v: a.v.map((x, i) => (op === "+" ? add(x, b.v[i]) : sub2(x, b.v[i]))) };
    if (op === "·") return vecDot(a, b);
    if (op === "×" || op === "×i") {
      if (a.v.length !== 3) throw new CalcError("Dimension ERROR");
      const [x1, y1, z1] = a.v, [x2, y2, z2] = b.v;
      return { k: "v", v: [sub2(mul(y1, z2), mul(z1, y2)), sub2(mul(z1, x2), mul(x1, z2)), sub2(mul(x1, y2), mul(y1, x2))] };
    }
  }
  if (isNum(a) && (op === "×" || op === "×i")) {
    if (isMat(b)) return { k: "m", r: b.r.map((row) => row.map((x) => mul(a, x))) };
    if (isVec(b)) return { k: "v", v: b.v.map((x) => mul(a, x)) };
  }
  if (isNum(b) && (op === "×" || op === "×i" || op === "÷")) {
    const f = (x: Num) => (op === "÷" ? div(x, b) : mul(x, b));
    if (isMat(a)) return { k: "m", r: a.r.map((row) => row.map(f)) };
    if (isVec(a)) return { k: "v", v: a.v.map(f) };
  }
  if (isMat(a) && isVec(b) && (op === "×" || op === "×i")) {
    if (a.r[0].length !== b.v.length) throw new CalcError("Dimension ERROR");
    return { k: "v", v: a.r.map((row) => row.reduce((s, x, k) => add(s, mul(x, b.v[k])), ratNum(0))) };
  }
  if (isMat(a) && op === "^" && isNum(b)) return matPow(a, Number(intArg(b)));
  throw new CalcError("Dimension ERROR");
}
const vecDot = (a: Vec, b: Vec) => a.v.reduce((s, x, i) => add(s, mul(x, b.v[i])), ratNum(0));
const vecNorm = (a: Vec) => sqrtN(vecDot(a, a), { angle: "deg", complex: false, vars: {}, ans: ratNum(0), mats: {}, vcts: {} });
function det(m: Mat): Num {
  const n = m.r.length;
  if (n !== m.r[0].length) throw new CalcError("Dimension ERROR");
  if (n === 1) return m.r[0][0];
  if (n === 2) return sub2(mul(m.r[0][0], m.r[1][1]), mul(m.r[0][1], m.r[1][0]));
  let s = ratNum(0);
  for (let j = 0; j < n; j++) {
    const minor: Mat = { k: "m", r: m.r.slice(1).map((row) => row.filter((_, k) => k !== j)) };
    const t = mul(m.r[0][j], det(minor));
    s = j % 2 ? sub2(s, t) : add(s, t);
  }
  return s;
}
function matInv(m: Mat): Mat {
  const n = m.r.length;
  if (n !== m.r[0].length) throw new CalcError("Dimension ERROR");
  const d = det(m);
  if (d.re.isZero() && d.im.isZero()) throw mathErr();
  const aug = m.r.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => ratNum(i === j ? 1 : 0))]);
  const r = gauss(aug, true);
  return { k: "m", r: r.map((row) => row.slice(n)) };
}
function matPow(m: Mat, k: number): Mat {
  if (m.r.length !== m.r[0].length) throw new CalcError("Dimension ERROR");
  if (k < 0) { m = matInv(m); k = -k; }
  if (k > 64) throw mathErr();
  let r: Mat = { k: "m", r: m.r.map((row, i) => row.map((_, j) => ratNum(i === j ? 1 : 0))) };
  for (let i = 0; i < k; i++) r = matBinary("×", r, m) as Mat;
  return r;
}
function gauss(rows: Num[][], reduced: boolean): Num[][] {
  const m = rows.map((r) => [...r]);
  const R = m.length, C = m[0].length;
  let lead = 0;
  for (let r = 0; r < R && lead < C; r++) {
    let i = r;
    // partial pivot: largest |value|
    let best = -1;
    for (let k = r; k < R; k++) { const v = absC(m[k][lead]); if (!v.isZero() && (best < 0 || v.gt(absC(m[best][lead])))) best = k; }
    if (best < 0) { lead++; r--; continue; }
    i = best;
    [m[i], m[r]] = [m[r], m[i]];
    const p = m[r][lead];
    m[r] = m[r].map((x) => div(x, p));
    for (let k = 0; k < R; k++) {
      if (k === r || (!reduced && k < r)) continue;
      const f = m[k][lead];
      m[k] = m[k].map((x, j) => sub2(x, mul(f, m[r][j])));
    }
    lead++;
  }
  return m.map((row) => row.map((x) => (x.re.abs().lt("1e-13") && x.im.abs().lt("1e-13") ? ratNum(0) : x)));
}
function rowEchelon(m: Mat, reduced: boolean): Mat { return { k: "m", r: gauss(m.r, reduced) }; }
export { gauss as gaussElim, det as matDet };

/* ------------------------------ statistics ----------------------------- */
export function stdNormCdf(x: number): number {
  // Abramowitz–Stegun 7.1.26 is not precise enough; use erfc via continued fraction / series
  return 0.5 * erfc(-x / Math.SQRT2);
}
export function erfc(x: number): number {
  const z = Math.abs(x);
  let r: number;
  if (z < 3) {
    // series for erf
    let sum = z, term = z;
    for (let n = 1; n < 200; n++) {
      term *= -z * z / n;
      const t = term / (2 * n + 1);
      sum += t;
      if (Math.abs(t) < 1e-17 * Math.abs(sum)) break;
    }
    r = 1 - (2 / Math.sqrt(Math.PI)) * sum;
  } else {
    // continued fraction (Lentz)
    let f = z, C = z, Dd = 0;
    for (let n = 1; n < 300; n++) {
      const an = n / 2;
      Dd = z + an * Dd; Dd = 1 / Dd;
      C = z + an / C;
      const delta = C * Dd;
      f *= delta;
      if (Math.abs(delta - 1) < 1e-16) break;
    }
    r = Math.exp(-z * z) / Math.sqrt(Math.PI) / f;
  }
  return x < 0 ? 2 - r : r;
}
export const _ = { Decimal, ratToDec, exInv };
