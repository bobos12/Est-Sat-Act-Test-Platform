import Decimal from "decimal.js";

/* fx-991EX number core: 15-digit internal mantissa, 10-digit display,   */
/* exact fraction / √ / π tracking for Natural (MathO) results.          */

export const D = Decimal.clone({ precision: 15, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -999, toExpPos: 999 });
export type Dec = Decimal;
/** Higher precision for intermediate steps of numerical routines. */
export const DX = Decimal.clone({ precision: 24, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -999, toExpPos: 999 });

export class CalcError extends Error {
  constructor(public kind: "Math ERROR" | "Syntax ERROR" | "Stack ERROR" | "Argument ERROR" | "Dimension ERROR" | "Variable ERROR" | "Can't Solve" | "Time Out" | "Range ERROR" | "Memory ERROR", public pos?: number) {
    super(kind);
  }
}
export const mathErr = () => new CalcError("Math ERROR");

/* ------------------------------- rationals ------------------------------ */
export type Rat = { n: bigint; d: bigint };
const LIMIT = 10n ** 18n;
const babs = (a: bigint) => (a < 0n ? -a : a);
function gcd(a: bigint, b: bigint): bigint {
  a = babs(a); b = babs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
export function rat(n: bigint, d: bigint = 1n): Rat | null {
  if (d === 0n) return null;
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d) || 1n;
  n /= g; d /= g;
  if (babs(n) > LIMIT || d > LIMIT) return null;
  return { n, d };
}
const rAdd = (a: Rat, b: Rat) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
const rMul = (a: Rat, b: Rat) => rat(a.n * b.n, a.d * b.d);
const rDiv = (a: Rat, b: Rat) => (b.n === 0n ? null : rat(a.n * b.d, a.d * b.n));
const rNeg = (a: Rat): Rat => ({ n: -a.n, d: a.d });
const rIsZero = (a: Rat) => a.n === 0n;
export const ratToDec = (r: Rat) => new D(r.n.toString()).div(r.d.toString());

/** Exact decimal → rational (for literal input such as 0.125). */
export function decToRat(s: string): Rat | null {
  const m = /^(\d*)(?:\.(\d*))?(?:E([-+]?\d+))?$/.exec(s);
  if (!m) return null;
  const int = m[1] || "0", frac = m[2] || "";
  let e = m[3] ? parseInt(m[3], 10) : 0;
  const n = BigInt(int + frac);
  e -= frac.length;
  if (Math.abs(e) > 30) return null;
  return e >= 0 ? rat(n * 10n ** BigInt(e)) : rat(n, 10n ** BigInt(-e));
}

/* ------------------------------ exact forms ----------------------------- */
/** Σ cᵢ·√rᵢ (rᵢ square-free, r = 1 is the rational part), or c·π. */
export type Exact = { k: "s"; t: { c: Rat; r: bigint }[] } | { k: "p"; c: Rat };

export const exRat = (r: Rat | null): Exact | null => (r ? { k: "s", t: r.n === 0n ? [] : [{ c: r, r: 1n }] } : null);
export function exAsRat(e: Exact | null | undefined): Rat | null {
  if (!e) return null;
  if (e.k === "p") return e.c.n === 0n ? { n: 0n, d: 1n } : null;
  if (e.t.length === 0) return { n: 0n, d: 1n };
  if (e.t.length === 1 && e.t[0].r === 1n) return e.t[0].c;
  return null;
}
function normS(t: { c: Rat; r: bigint }[]): Exact | null {
  const m = new Map<bigint, Rat>();
  for (const x of t) {
    const p = m.get(x.r);
    const s = p ? rAdd(p, x.c) : x.c;
    if (!s) return null;
    m.set(x.r, s);
  }
  const out = [...m.entries()].filter(([, c]) => !rIsZero(c)).map(([r, c]) => ({ c, r })).sort((a, b) => (a.r < b.r ? -1 : 1));
  if (out.length > 2) return null;
  return { k: "s", t: out };
}
/** Split n = a²·b with b square-free (n < 10^12 or so). */
function sqf(n: bigint): [bigint, bigint] | null {
  if (n > 10n ** 12n) return null;
  let a = 1n, b = n;
  for (let p = 2n; p * p <= b; p++) {
    while (b % (p * p) === 0n) { b /= p * p; a *= p; }
  }
  return [a, b];
}
export function exAdd(a: Exact | null | undefined, b: Exact | null | undefined): Exact | null {
  if (!a || !b) return null;
  if (a.k === "p" || b.k === "p") {
    const za = exAsRat(a), zb = exAsRat(b);
    if (a.k === "p" && b.k === "p") { const c = rAdd(a.c, b.c); return c ? { k: "p", c } : null; }
    if (za && za.n === 0n) return b;
    if (zb && zb.n === 0n) return a;
    return null;
  }
  return normS([...a.t, ...b.t]);
}
export const exNeg = (a: Exact | null | undefined): Exact | null =>
  !a ? null : a.k === "p" ? { k: "p", c: rNeg(a.c) } : { k: "s", t: a.t.map((x) => ({ c: rNeg(x.c), r: x.r })) };
export function exMul(a: Exact | null | undefined, b: Exact | null | undefined): Exact | null {
  if (!a || !b) return null;
  if (a.k === "p" || b.k === "p") {
    if (a.k === "p" && b.k === "p") return null;
    const p = a.k === "p" ? a : (b as { k: "p"; c: Rat });
    const q = exAsRat(a.k === "p" ? b : a);
    if (!q) return null;
    const c = rMul(p.c, q);
    return c ? { k: "p", c } : null;
  }
  const t: { c: Rat; r: bigint }[] = [];
  for (const x of a.t) for (const y of b.t) {
    const s = sqf(x.r * y.r);
    if (!s) return null;
    const c = rMul(x.c, y.c);
    const c2 = c && rMul(c, { n: s[0], d: 1n });
    if (!c2) return null;
    t.push({ c: c2, r: s[1] });
  }
  return normS(t);
}
export function exInv(a: Exact | null | undefined): Exact | null {
  if (!a) return null;
  if (a.k === "p") return null;
  if (a.t.length === 0) return null;
  if (a.t.length === 1) {
    const { c, r } = a.t[0];
    // 1/(c√r) = √r/(c·r)
    const k = rMul(c, { n: r, d: 1n });
    const inv = k && rDiv({ n: 1n, d: 1n }, k);
    return inv ? { k: "s", t: [{ c: inv, r }] } : null;
  }
  // (x + y) · (x − y) = x² − y² is rational for two terms
  const conj: Exact = { k: "s", t: [a.t[0], { c: rNeg(a.t[1].c), r: a.t[1].r }] };
  const den = exAsRat(exMul(a, conj));
  if (!den || den.n === 0n) return null;
  const inv = rDiv({ n: 1n, d: 1n }, den);
  return inv ? exMul(conj, exRat(inv)) : null;
}
export const exDiv = (a: Exact | null | undefined, b: Exact | null | undefined) => exMul(a, exInv(b));
export function exSqrt(a: Exact | null | undefined): Exact | null {
  const q = exAsRat(a);
  if (!q || q.n < 0n) return null;
  // √(n/d) = √(n·d)/d
  const s = sqf(q.n * q.d);
  if (!s) return null;
  const c = rat(s[0], q.d);
  return c ? (q.n === 0n ? { k: "s", t: [] } : { k: "s", t: [{ c, r: s[1] }] }) : null;
}
export function exPowInt(a: Exact | null | undefined, n: number): Exact | null {
  if (!a || !Number.isInteger(n) || Math.abs(n) > 64) return null;
  if (n === 0) return exRat({ n: 1n, d: 1n });
  let base = n < 0 ? exInv(a) : a;
  let out: Exact | null = exRat({ n: 1n, d: 1n });
  let k = Math.abs(n);
  while (k > 0 && out && base) {
    if (k & 1) out = exMul(out, base);
    k >>= 1;
    if (k) base = exMul(base, base);
  }
  return out;
}
export function exToDec(e: Exact): Dec {
  if (e.k === "p") return ratToDec(e.c).mul(D.acos(-1));
  let s = new D(0);
  for (const x of e.t) s = s.add(ratToDec(x.c).mul(x.r === 1n ? 1 : new D(x.r.toString()).sqrt()));
  return s;
}

/* -------------------------------- numbers ------------------------------- */
/** A scalar: complex with Decimal parts; ex = exact form of the real part (when im = 0). */
export type Num = { re: Dec; im: Dec; ex?: Exact | null };
export const num = (re: Dec | number | string, im: Dec | number | string = 0, ex?: Exact | null): Num => ({ re: new D(re), im: new D(im), ex: ex ?? null });
export const fromEx = (ex: Exact | null): Num => (ex ? { re: exToDec(ex), im: new D(0), ex } : num(0));
export const ratNum = (n: bigint | number, d: bigint | number = 1) => fromEx(exRat(rat(BigInt(n), BigInt(d))));
export const isReal = (a: Num) => a.im.isZero();
export const ZERO = () => ratNum(0);
export const ONE = () => ratNum(1);

/** |x| ≥ 10¹⁰⁰ is a Math ERROR on the fx-991EX. */
export function check(a: Num): Num {
  const bad = (x: Dec) => !x.isFinite() || x.abs().gte("1e100");
  if (bad(a.re) || bad(a.im)) throw mathErr();
  // underflow → 0
  const re = a.re.abs().lt("1e-99") ? new D(0) : a.re;
  const im = a.im.abs().lt("1e-99") ? new D(0) : a.im;
  return { re, im, ex: im.isZero() ? a.ex : null };
}

/* ------------------------------ formatting ------------------------------ */
export type NumFormat = { kind: "norm"; n: 1 | 2 } | { kind: "fix"; n: number } | { kind: "sci"; n: number };

/** Round x to `sig` significant digits (half-up), returning mantissa digits and exponent. */
function sigDigits(x: Dec, sig: number): { neg: boolean; digits: string; exp: number } {
  const neg = x.isNeg();
  const a = x.abs();
  if (a.isZero()) return { neg: false, digits: "0".repeat(sig), exp: 0 };
  const s = a.toExponential(sig - 1, Decimal.ROUND_HALF_UP);
  const [m, e] = s.split("e");
  return { neg, digits: m.replace(".", ""), exp: parseInt(e, 10) };
}

export type Sci = { mant: string; exp: number };
/** Display string for a real number, or {mant, exp} when it needs ×10ⁿ. */
export function fmtReal(x: Dec, f: NumFormat, eng = false): string | Sci {
  if (x.isZero()) {
    if (f.kind === "fix") return f.n ? "0." + "0".repeat(f.n) : "0";
    if (f.kind === "sci") return { mant: f.n === 1 ? "0" : "0." + "0".repeat((f.n || 10) - 1), exp: 0 };
    return "0";
  }
  if (eng) return engFmt(x, f);
  if (f.kind === "sci") {
    const sig = f.n || 10;
    const { neg, digits, exp } = sigDigits(x, sig);
    const mant = (neg ? "-" : "") + digits[0] + (sig > 1 ? "." + digits.slice(1) : "");
    return { mant, exp };
  }
  if (f.kind === "fix") {
    const r = x.toDecimalPlaces(f.n, Decimal.ROUND_HALF_UP);
    const a = r.abs();
    if (a.gte("1e10") || (a.isZero() && !x.isZero() && false)) return fmtReal(x, { kind: "norm", n: 1 });
    const s = r.toFixed(f.n);
    return s === "-0" || /^-0\.0*$/.test(s) ? s.slice(1) : s;
  }
  const { neg, digits, exp } = sigDigits(x, 10);
  const small = f.n === 1 ? -3 : -10; // Norm1: |x| < 10⁻², Norm2: |x| < 10⁻⁹
  if (exp >= 10 || exp < small + 1) {
    const d = digits.replace(/0+$/, "");
    const mant = (neg ? "-" : "") + d[0] + (d.length > 1 ? "." + d.slice(1) : "");
    return { mant, exp };
  }
  // plain decimal with up to 10 significant digits
  const v = new D((neg ? "-" : "") + digits[0] + "." + digits.slice(1) + "e" + exp);
  let s = v.toFixed(Math.max(0, 9 - exp));
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s;
}
function engFmt(x: Dec, f: NumFormat): Sci {
  const sig = f.kind === "sci" ? f.n || 10 : 10;
  const { neg, digits, exp } = sigDigits(x, sig);
  const e3 = Math.floor(exp / 3) * 3;
  const intLen = exp - e3 + 1;
  const d = digits.padEnd(intLen, "0");
  let mant = d.slice(0, intLen) + (d.length > intLen ? "." + d.slice(intLen) : "");
  if (f.kind !== "sci") mant = mant.includes(".") ? mant.replace(/0+$/, "").replace(/\.$/, "") : mant;
  if (f.kind === "fix") {
    const v = new D(mant).toFixed(f.n);
    mant = v;
  }
  return { mant: (neg ? "-" : "") + mant, exp: e3 };
}

export const digitLen = (b: bigint) => babs(b).toString().length;
/** Fraction fits the 10-digit LCD rule (numerator + denominator + separator ≤ 10). */
export function fracFits(r: Rat, mixed: boolean): boolean {
  if (r.d === 1n) return digitLen(r.n) <= 10;
  if (mixed && babs(r.n) > r.d) {
    const w = babs(r.n) / r.d, n = babs(r.n) % r.d;
    return digitLen(w) + digitLen(n) + digitLen(r.d) + 2 <= 10;
  }
  return digitLen(r.n) + digitLen(r.d) + 1 <= 10;
}
/** √ form ranges: (a√b ± d√e)/c, a,d < 100, b,e < 1000, c < 100. */
export function surdFits(e: Exact): boolean {
  if (e.k === "p") return fracFits(e.c, false) && babs(e.c.n) < 10n ** 6n;
  if (e.t.length <= 1 && (e.t.length === 0 || e.t[0].r === 1n)) return true; // rational: checked by fracFits
  let den = 1n;
  for (const x of e.t) den = (den * x.c.d) / gcd(den, x.c.d);
  if (den >= 100n) return false;
  for (const x of e.t) {
    const a = babs((x.c.n * den) / x.c.d);
    if (x.r === 1n ? a >= 10n ** 6n : a >= 100n) return false;
    if (x.r >= 1000n) return false;
  }
  return true;
}
/** Common denominator & integer coefficients of a √ form. */
export function surdParts(e: Exact & { k: "s" }) {
  let den = 1n;
  for (const x of e.t) den = (den * x.c.d) / gcd(den, x.c.d);
  return { den, terms: e.t.map((x) => ({ a: (x.c.n * den) / x.c.d, r: x.r })) };
}

/** Best rational approximation of a decimal (used for S⇔D on decimal results and Ratio etc.). */
export function decToFrac(x: Dec): Rat | null {
  if (x.isInteger()) return x.abs().lt("1e18") ? rat(BigInt(x.toFixed(0))) : null;
  const neg = x.isNeg();
  let v = new DX(x.abs().toString());
  let [h0, h1, k0, k1] = [0n, 1n, 1n, 0n];
  for (let i = 0; i < 40; i++) {
    const a = BigInt(v.floor().toFixed(0));
    [h0, h1] = [h1, a * h1 + h0];
    [k0, k1] = [k1, a * k1 + k0];
    if (k1 > 10n ** 10n) return null;
    const approx = new D(h1.toString()).div(k1.toString());
    if (approx.sub(x.abs()).abs().lte(x.abs().mul("1e-13"))) return rat(neg ? -h1 : h1, k1);
    const fr = v.sub(v.floor());
    if (fr.isZero()) break;
    v = new DX(1).div(fr);
  }
  return null;
}
