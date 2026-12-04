import { type Node, type Tpl, type Val, isMat, isVec, tok } from "./expr";
import { CalcError, D, type Dec, type Exact, type Num, type NumFormat, type Rat, decToFrac, exAsRat, fmtReal, fracFits, isReal, surdFits, surdParts } from "./num";

export type OutOpts = {
  mathO: boolean; // Natural (fraction/√/π) output
  fmt: NumFormat;
  eng: boolean; // ENG notation (ENG key) or engineer symbols
  engShift?: number;
  mixed: boolean; // a b/c fraction result
  polar: boolean; // r∠θ complex result
  angle: "deg" | "rad" | "gra";
  forceDec?: boolean;
  forceFrac?: boolean;
  dms?: boolean;
  base?: 2 | 8 | 10 | 16 | null;
};

const chars = (s: string): Node[] => [...s].map((c) => tok(c === "-" ? "−r" : c));
const T = (f: Tpl, ...slots: Node[][]): Node => ({ k: "tpl", f, s: slots });

function intNodes(n: bigint): Node[] {
  return chars(n < 0n ? "-" + (-n).toString() : n.toString());
}
/** Exact rational in Natural display. */
function ratNodes(r: Rat, mixed: boolean, line: boolean): Node[] {
  if (r.d === 1n) return intNodes(r.n);
  const neg = r.n < 0n;
  const n = neg ? -r.n : r.n;
  const out: Node[] = neg ? [tok("−r")] : [];
  if (mixed && n > r.d) {
    const w = n / r.d, k = n % r.d;
    if (line) return [...out, ...chars(w.toString()), tok("⌟"), ...chars(k.toString()), tok("⌟"), ...chars(r.d.toString())];
    return [...out, T("mixed", chars(w.toString()), chars(k.toString()), chars(r.d.toString()))];
  }
  if (line) return [...out, ...chars(n.toString()), tok("⌟"), ...chars(r.d.toString())];
  return [...out, T("frac", chars(n.toString()), chars(r.d.toString()))];
}
function surdNodes(e: Exact & { k: "s" }): Node[] {
  const { den, terms } = surdParts(e);
  let ts = [...terms];
  // Casio puts a positive term first: (√6 − √2)/4, 2 − √3
  if (ts.length === 2 && ts[0].a < 0n && ts[1].a > 0n) ts = [ts[1], ts[0]];
  const allNeg = ts.every((t) => t.a < 0n);
  if (allNeg && den > 1n) ts = ts.map((t) => ({ a: -t.a, r: t.r }));
  const body: Node[] = [];
  ts.forEach((t, i) => {
    const neg = t.a < 0n;
    const a = neg ? -t.a : t.a;
    if (i > 0) body.push(tok(neg ? "−" : "+"));
    else if (neg) body.push(tok("−r"));
    if (t.r === 1n) body.push(...chars(a.toString()));
    else {
      if (a !== 1n) body.push(...chars(a.toString()));
      body.push(T("sqrt", chars(t.r.toString())));
    }
  });
  if (den === 1n) return body;
  return [...(allNeg ? [tok("−r")] : []), T("frac", body, chars(den.toString()))];
}
function piNodes(c: Rat, line: boolean): Node[] {
  const neg = c.n < 0n;
  const n = neg ? -c.n : c.n;
  const pre: Node[] = neg ? [tok("−r")] : [];
  const coef = n === 1n ? [] : chars(n.toString());
  if (c.d === 1n) return [...pre, ...coef, tok("π")];
  if (line) return [...pre, ...coef, tok("π"), tok("⌟"), ...chars(c.d.toString())];
  return [...pre, T("frac", [...coef, tok("π")], chars(c.d.toString()))];
}

function sciNodes(r: string | { mant: string; exp: number }, line: boolean): Node[] {
  if (typeof r === "string") return chars(r);
  const exp = chars(String(r.exp));
  if (line) return [...chars(r.mant), tok("E"), ...exp];
  return [...chars(r.mant), tok("×10"), T("pow", exp)];
}
export function decNodes(x: Dec, o: OutOpts): Node[] {
  return sciNodes(fmtReal(x, o.fmt, o.eng), !o.mathO);
}

/** Is this real result shown exactly (fraction, √ or π form)? */
export function exactShown(v: Num, o: OutOpts): boolean {
  if (o.forceDec || !v.ex) return false;
  if (!o.mathO && !o.forceFrac) {
    // Line output still shows fractions (a⌟b) but not √/π
    const r = exAsRat(v.ex);
    return !!r && r.d !== 1n && fracFits(r, o.mixed);
  }
  const r = exAsRat(v.ex);
  if (r) return fracFits(r, o.mixed);
  return surdFits(v.ex);
}
export function realNodes(v: Num, o: OutOpts): Node[] {
  if (o.dms) return dmsNodes(v.re);
  if (o.forceFrac && !v.ex) {
    const r = decToFrac(v.re);
    if (r && fracFits(r, o.mixed)) return ratNodes(r, o.mixed, !o.mathO);
  }
  if (exactShown(v, o)) {
    const e = v.ex!;
    const r = exAsRat(e);
    if (r) return ratNodes(r, o.mixed, !o.mathO);
    if (e.k === "p") return piNodes(e.c, !o.mathO);
    return surdNodes(e);
  }
  return decNodes(v.re, o);
}
function dmsNodes(x: Dec): Node[] {
  const neg = x.isNeg();
  const a = x.abs();
  if (a.gte("1e7")) return chars(fmtReal(x, { kind: "norm", n: 1 }) as string);
  let d = a.floor();
  const rest = a.sub(d).mul(60);
  let m = rest.floor();
  let s = rest.sub(m).mul(60);
  // round seconds to fit 10 digits
  const sd = Math.max(0, 10 - d.toFixed(0).length - 4);
  s = s.toDecimalPlaces(sd);
  if (s.gte(60)) { s = s.sub(60); m = m.add(1); }
  if (m.gte(60)) { m = m.sub(60); d = d.add(1); }
  const sStr = s.isInteger() ? s.toFixed(0) : s.toFixed(sd).replace(/0+$/, "");
  return [...chars((neg ? "-" : "") + d.toFixed(0)), tok("°"), ...chars(m.toFixed(0)), tok("′"), ...chars(sStr), tok("″")];
}

export function numNodes(v: Num, o: OutOpts): Node[] {
  if (o.base && o.base !== 10) return baseNodes(v.re, o.base);
  if (o.base === 10) return chars(v.re.toFixed(0));
  if (isReal(v)) return realNodes(v, o);
  const re: Num = { re: v.re, im: new D(0), ex: null };
  if (o.polar) {
    const r = v.re.mul(v.re).add(v.im.mul(v.im)).sqrt();
    let t = D.atan2(v.im, v.re);
    if (o.angle === "deg") t = t.mul(180).div(D.acos(-1));
    else if (o.angle === "gra") t = t.mul(200).div(D.acos(-1));
    return [...realNodes({ re: r, im: new D(0), ex: v.ex }, o), tok("∠"), ...realNodes({ re: t, im: new D(0) }, o)];
  }
  const out: Node[] = [];
  if (!v.re.isZero()) out.push(...realNodes({ ...re, ex: v.ex && isReal(v) ? v.ex : guessEx(v.re, o) }, o));
  const im = v.im;
  const imAbs = im.abs();
  const imN = realNodes({ re: imAbs, im: new D(0), ex: guessEx(imAbs, o) }, o);
  const oneI = imAbs.eq(1);
  if (out.length) out.push(tok(im.isNeg() ? "−" : "+"));
  else if (im.isNeg()) out.push(tok("−r"));
  if (!oneI) out.push(...imN);
  out.push(tok("i"));
  return out;
}
/** Complex parts lose exact tracking; recover simple fractions for display. */
function guessEx(x: Dec, o: OutOpts): Exact | null {
  if (!o.mathO) return null;
  const r = decToFrac(x);
  if (r && r.d < 1000n) return { k: "s", t: r.n === 0n ? [] : [{ c: r, r: 1n }] };
  // a√b/c with small b
  for (const b of [2n, 3n, 5n, 6n, 7n]) {
    const q = decToFrac(x.div(new D(b.toString()).sqrt()));
    if (q && q.d < 100n && q.n !== 0n && (q.n < 0n ? -q.n : q.n) < 100n) return { k: "s", t: [{ c: q, r: b }] };
  }
  return null;
}

export function baseNodes(x: Dec, radix: 2 | 8 | 16): Node[] {
  let n = BigInt(x.trunc().toFixed(0));
  // fx-991ES PLUS: binary is 16-bit (−32768…32767), octal/hex are 32-bit
  if (radix === 2 && (n > 32767n || n < -32768n)) throw new CalcError("Math ERROR");
  n = BigInt.asUintN(radix === 2 ? 16 : 32, n);
  const pad = radix === 16 ? 8 : radix === 8 ? 11 : 16;
  return chars(n.toString(radix).toUpperCase().padStart(pad, "0"));
}

/** Short decimal string used inside grids (matrix cells, tables, stat editor). */
export function cellStr(v: Num, width = 6): string {
  if (!isReal(v)) return "Cmplx";
  const x = v.re;
  const a = x.abs();
  if (x.isZero()) return "0";
  const s = (sig: number) => {
    const r = x.toSignificantDigits(sig);
    if (a.gte(10 ** width) || a.lt("1e-3")) {
      const [m, e] = r.toExponential(Math.max(0, Math.min(sig, width - 3) - 1)).split("e");
      return `${m.replace(/\.?0+$/, "")}ᴇ${e.replace("+", "")}`;
    }
    return r.toFixed();
  };
  for (let sig = 10; sig > 0; sig--) {
    const t = s(sig);
    if (t.replace("-", "").length <= width) return t;
  }
  return s(1);
}

export function valLines(v: Val, o: OutOpts): { kind: "num"; nodes: Node[] } | { kind: "mat"; rows: Num[][] } | { kind: "vec"; v: Num[] } {
  if (isMat(v)) return { kind: "mat", rows: v.r };
  if (isVec(v)) return { kind: "vec", v: v.v };
  return { kind: "num", nodes: numNodes(v, o) };
}
