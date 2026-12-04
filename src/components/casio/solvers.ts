import { add, div, erfc, mul, negN, sqrtN, sub2, type Ctx } from "./expr";
import { CalcError, D, type Num, decToFrac, exRat, fromEx, isReal, mathErr, num, ratNum } from "./num";

const realCtx: Ctx = { angle: "deg", complex: true, vars: {}, ans: ratNum(0), mats: {}, vcts: {} };
const isZero = (a: Num) => a.re.isZero() && a.im.isZero();

/* ------------------------- simultaneous equations ------------------------- */
export function simul(rows: Num[][]): Num[] | "No Solution" | "Infinite Solution" {
  const n = rows.length;
  const m = rows.map((r) => [...r]);
  let rank = 0;
  const where: number[] = Array(n).fill(-1);
  for (let col = 0, row = 0; col < n && row < n; col++) {
    let piv = -1;
    for (let k = row; k < n; k++) if (!isZero(m[k][col]) && (piv < 0 || m[k][col].re.abs().gt(m[piv][col].re.abs()))) piv = k;
    if (piv < 0) continue;
    [m[piv], m[row]] = [m[row], m[piv]];
    const p = m[row][col];
    m[row] = m[row].map((x) => div(x, p));
    for (let k = 0; k < n; k++) {
      if (k === row || isZero(m[k][col])) continue;
      const f = m[k][col];
      m[k] = m[k].map((x, j) => sub2(x, mul(f, m[row][j])));
    }
    where[col] = row;
    row++;
    rank++;
  }
  const tiny = (x: Num) => x.re.abs().lt("1e-12") && x.im.abs().lt("1e-12");
  if (rank < n) {
    for (let k = rank; k < n; k++) if (!tiny(m[k][n])) return "No Solution";
    return "Infinite Solution";
  }
  return where.map((r) => m[r][n]);
}

/* ------------------------------ polynomials ------------------------------ */
type Root = Num;
function evalPoly(c: Num[], x: Num): Num {
  let r = ratNum(0);
  for (const k of c) r = add(mul(r, x), k);
  return r;
}
function quadratic(a: Num, b: Num, c: Num): Root[] {
  const disc = sub2(mul(b, b), mul(ratNum(4), mul(a, c)));
  const twoA = mul(ratNum(2), a);
  if (disc.re.gte(0) && isReal(disc)) {
    const s = sqrtN(disc, realCtx);
    return [div(add(negN(b), s), twoA), div(sub2(negN(b), s), twoA)].sort((p, q) => (a.re.isPos() ? q.re.cmp(p.re) : q.re.cmp(p.re)));
  }
  const re = div(negN(b), twoA);
  const im = div(sqrtN(negN(disc), realCtx), twoA);
  const imAbs = im.re.abs();
  return [
    { re: re.re, im: imAbs, ex: re.ex },
    { re: re.re, im: imAbs.neg(), ex: re.ex },
  ];
}
/** Numerical roots (Durand–Kerner, then Newton polish in 15-digit arithmetic). */
function numericRoots(c: Num[]): Root[] {
  const n = c.length - 1;
  const a0 = c[0];
  const cs = c.map((x) => div(x, a0));
  type C = [number, number];
  const cf: C[] = cs.map((x) => [x.re.toNumber(), x.im.toNumber()]);
  const cm = (p: C, q: C): C => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
  const cdv = (p: C, q: C): C => { const d = q[0] * q[0] + q[1] * q[1]; return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d]; };
  const ev = (x: C): C => cf.reduce<C>((r, k) => { const t = cm(r, x); return [t[0] + k[0], t[1] + k[1]]; }, [0, 0]);
  let z: C[] = Array.from({ length: n }, (_, k) => { const t = (2 * Math.PI * k) / n + 0.4; return [Math.cos(t) * 1.3, Math.sin(t) * 1.3]; });
  for (let it = 0; it < 800; it++) {
    let delta = 0;
    z = z.map((zi, i) => {
      let den: C = [1, 0];
      z.forEach((zj, j) => { if (i !== j) den = cm(den, [zi[0] - zj[0], zi[1] - zj[1]]); });
      const step = cdv(ev(zi), den);
      delta = Math.max(delta, Math.hypot(step[0], step[1]));
      return [zi[0] - step[0], zi[1] - step[1]];
    });
    if (delta < 1e-15) break;
  }
  return z.map(([re, im]) => {
    let x = num(re, Math.abs(im) < 1e-9 * Math.max(1, Math.abs(re)) ? 0 : im);
    // Newton polish
    for (let k = 0; k < 6; k++) {
      const f = evalPoly(cs, x);
      const d = evalPoly(cs.slice(0, -1).map((v, i) => mul(v, ratNum(n - i))), x);
      if (isZero(d)) break;
      x = sub2(x, div(f, d));
      if (x.im.abs().lt("1e-13")) x = { re: x.re, im: new D(0) };
    }
    const clean = (v: InstanceType<typeof D>) => (v.abs().lt("1e-12") ? new D(0) : v.toSignificantDigits(13));
    return { re: clean(x.re), im: clean(x.im), ex: null };
  });
}
/** Roots of a polynomial (descending coefficients, degree 2–4), exact when possible. */
export function polyRoots(c: Num[]): Root[] {
  if (isZero(c[0])) throw mathErr();
  if (c.length === 3) return quadratic(c[0], c[1], c[2]);
  // rational roots found numerically are verified exactly and deflated
  const approx = numericRoots(c);
  for (const r of approx) {
    if (!r.im.isZero()) continue;
    const q = decToFrac(r.re);
    if (!q || q.d > 10000n) continue;
    const x = fromEx(exRat(q));
    const f = evalPoly(c, x);
    if (f.ex && f.re.isZero()) {
      // synthetic division
      const out: Num[] = [c[0]];
      for (let i = 1; i < c.length - 1; i++) out.push(add(c[i], mul(out[i - 1], x)));
      return sortRoots([x, ...polyRoots(out)]);
    }
  }
  return sortRoots(approx);
}
function sortRoots(rs: Root[]): Root[] {
  const real = rs.filter((r) => r.im.isZero()).sort((a, b) => b.re.cmp(a.re));
  const cplx = rs.filter((r) => !r.im.isZero()).sort((a, b) => b.re.cmp(a.re) || b.im.cmp(a.im));
  return [...real, ...cplx];
}
export function quadExtremum(a: Num, b: Num, c: Num): { x: Num; y: Num; max: boolean } {
  const x = div(negN(b), mul(ratNum(2), a));
  const y = add(c, div(mul(b, b), mul(ratNum(-4), a)));
  return { x, y, max: a.re.isNeg() };
}

/* ------------------------------ inequalities ----------------------------- */
export type IneqPiece = { lo: Num | null; loIncl: boolean; hi: Num | null; hiIncl: boolean } | { point: Num } | { neq: Num };
export function inequality(c: Num[], op: ">" | "<" | "≥" | "≤"): IneqPiece[] | "All Real Numbers" | "No Solution" {
  const roots = polyRoots(c).filter((r) => r.im.isZero());
  // unique roots ascending
  const xs: Num[] = [];
  for (const r of [...roots].sort((a, b) => a.re.cmp(b.re))) if (!xs.length || r.re.sub(xs[xs.length - 1].re).abs().gt("1e-10")) xs.push(r);
  const sign = (x: InstanceType<typeof D>) => evalPoly(c, { re: x, im: new D(0) }).re;
  const want = (v: InstanceType<typeof D>) => (op === ">" || op === "≥" ? v.gt(0) : v.lt(0));
  const incl = op === "≥" || op === "≤";
  // test intervals
  const pts = xs.map((x) => x.re);
  const tests: InstanceType<typeof D>[] = [];
  if (!pts.length) tests.push(new D(0));
  else {
    tests.push(pts[0].sub(1));
    for (let i = 0; i < pts.length - 1; i++) tests.push(pts[i].add(pts[i + 1]).div(2));
    tests.push(pts[pts.length - 1].add(1));
  }
  const good = tests.map((t) => want(sign(t)));
  if (!pts.length) return good[0] ? "All Real Numbers" : "No Solution";
  if (good.every(Boolean)) return incl ? "All Real Numbers" : pts.length === 1 ? [{ neq: xs[0] }] : mergeNeq(xs);
  const out: IneqPiece[] = [];
  const k = xs.length;
  let i = 0;
  while (i <= k) {
    if (good[i]) {
      let j = i;
      if (incl) while (j < k && good[j + 1]) j++;
      out.push({ lo: i === 0 ? null : xs[i - 1], loIncl: incl, hi: j < k ? xs[j] : null, hiIncl: incl });
      i = j + 1;
    } else {
      if (incl && i < k && !good[i + 1]) out.push({ point: xs[i] });
      i++;
    }
  }
  if (!out.length) return "No Solution";
  return out;
}
function mergeNeq(xs: Num[]): IneqPiece[] { return xs.map((x) => ({ neq: x })); }

/* ------------------------------- statistics ------------------------------ */
export type StatType = "1" | "lin" | "quad" | "ln" | "exp" | "abx" | "pow" | "inv";
export const STAT_TYPES: { id: StatType; label: string }[] = [
  { id: "1", label: "1-Variable" },
  { id: "lin", label: "y=a+bx" },
  { id: "quad", label: "y=a+bx+cx²" },
  { id: "ln", label: "y=a+b·ln(x)" },
  { id: "exp", label: "y=a·e^(bx)" },
  { id: "abx", label: "y=a·b^x" },
  { id: "pow", label: "y=a·x^b" },
  { id: "inv", label: "y=a+b/x" },
];
type Dd = InstanceType<typeof D>;
export function statCompute(type: StatType, xs: Dd[], ys: Dd[], fs: Dd[]) {
  const n = fs.reduce((s, f) => s.add(f), new D(0));
  if (n.isZero()) throw mathErr();
  const sum = (g: (i: number) => Dd) => xs.reduce((s, _, i) => s.add(g(i).mul(fs[i])), new D(0));
  const Sx = sum((i) => xs[i]), Sx2 = sum((i) => xs[i].pow(2));
  const v: Record<string, Dd> = { n, "Σx": Sx, "Σx²": Sx2 };
  v["x̄"] = Sx.div(n);
  v["σ²x"] = Sx2.div(n).sub(v["x̄"].pow(2)).abs();
  v["σx"] = v["σ²x"].sqrt();
  if (n.gt(1)) { v["s²x"] = v["σ²x"].mul(n).div(n.sub(1)); v["sx"] = v["s²x"].sqrt(); }
  v["min(x)"] = D.min(...xs); v["max(x)"] = D.max(...xs);
  if (type === "1") {
    const q = quartiles(xs, fs);
    Object.assign(v, q);
    return v;
  }
  const Sy = sum((i) => ys[i]), Sy2 = sum((i) => ys[i].pow(2)), Sxy = sum((i) => xs[i].mul(ys[i]));
  Object.assign(v, { "Σy": Sy, "Σy²": Sy2, "Σxy": Sxy, "Σx³": sum((i) => xs[i].pow(3)), "Σx²y": sum((i) => xs[i].pow(2).mul(ys[i])), "Σx⁴": sum((i) => xs[i].pow(4)) });
  v["ȳ"] = Sy.div(n);
  v["σ²y"] = Sy2.div(n).sub(v["ȳ"].pow(2)).abs();
  v["σy"] = v["σ²y"].sqrt();
  if (n.gt(1)) { v["s²y"] = v["σ²y"].mul(n).div(n.sub(1)); v["sy"] = v["s²y"].sqrt(); }
  v["min(y)"] = D.min(...ys); v["max(y)"] = D.max(...ys);
  // regression on transformed data
  const tx = (x: Dd) => (type === "ln" || type === "pow" ? (x.lte(0) ? (() => { throw mathErr(); })() : D.ln(x)) : type === "inv" ? (x.isZero() ? (() => { throw mathErr(); })() : new D(1).div(x)) : x);
  const ty = (y: Dd) => (type === "exp" || type === "abx" || type === "pow" ? (y.lte(0) ? (() => { throw mathErr(); })() : D.ln(y)) : y);
  if (type === "quad") {
    const S = (p: number, q: number) => sum((i) => xs[i].pow(p).mul(ys[i].pow(q)));
    const Sxx = S(2, 0).sub(S(1, 0).pow(2).div(n));
    const Sxy2 = S(1, 1).sub(S(1, 0).mul(S(0, 1)).div(n));
    const Sxx2 = S(3, 0).sub(S(1, 0).mul(S(2, 0)).div(n));
    const Sx2x2 = S(4, 0).sub(S(2, 0).pow(2).div(n));
    const Sx2y = S(2, 1).sub(S(2, 0).mul(S(0, 1)).div(n));
    const den = Sxx.mul(Sx2x2).sub(Sxx2.pow(2));
    if (den.isZero()) throw mathErr();
    const B = Sxy2.mul(Sx2x2).sub(Sx2y.mul(Sxx2)).div(den);
    const C = Sx2y.mul(Sxx).sub(Sxy2.mul(Sxx2)).div(den);
    const A = S(0, 1).sub(B.mul(S(1, 0))).sub(C.mul(S(2, 0))).div(n);
    Object.assign(v, { a: A, b: B, c: C });
    return v;
  }
  const X = xs.map(tx), Y = ys.map(ty);
  const s = (g: (i: number) => Dd) => X.reduce((acc, _, i) => acc.add(g(i).mul(fs[i])), new D(0));
  const sx = s((i) => X[i]), sy = s((i) => Y[i]), sxx = s((i) => X[i].pow(2)), syy = s((i) => Y[i].pow(2)), sxy = s((i) => X[i].mul(Y[i]));
  const den = n.mul(sxx).sub(sx.pow(2));
  if (den.isZero()) throw mathErr();
  const b = n.mul(sxy).sub(sx.mul(sy)).div(den);
  let a = sy.sub(b.mul(sx)).div(n);
  const rden = den.mul(n.mul(syy).sub(sy.pow(2))).sqrt();
  const r = rden.isZero() ? (() => { throw mathErr(); })() : n.mul(sxy).sub(sx.mul(sy)).div(rden);
  let bb = b;
  if (type === "exp" || type === "pow") a = D.exp(a);
  if (type === "abx") { a = D.exp(a); bb = D.exp(b); }
  Object.assign(v, { a, b: bb, r });
  return v;
}
function quartiles(xs: Dd[], fs: Dd[]) {
  // expand by integer frequency (Casio requires integer frequencies for quartiles)
  const pairs = xs.map((x, i) => [x, fs[i]] as const).sort((p, q) => p[0].cmp(q[0]));
  const n = fs.reduce((s, f) => s.add(f), new D(0));
  const at = (k: Dd): Dd => {
    // value at 1-based position k (k may be x.5 → mean of neighbours)
    const get = (pos: Dd) => { let c = new D(0); for (const [x, f] of pairs) { c = c.add(f); if (c.gte(pos)) return x; } return pairs[pairs.length - 1][0]; };
    if (k.isInteger()) return get(k);
    return get(k.floor()).add(get(k.ceil())).div(2);
  };
  const med = at(n.add(1).div(2));
  const half = n.div(2).floor();
  const q1 = at(half.add(1).div(2));
  const q3 = at(n.sub(half).add(half.add(1).div(2)));
  if (n.eq(1)) return { "Q₁": med, Med: med, "Q₃": med };
  return { "Q₁": q1, Med: med, "Q₃": q3 };
}
/** ŷ / x̂ for a regression type. */
export function estimate(type: StatType, v: Record<string, Dd>) {
  const a = v.a, b = v.b, c = v.c;
  const yhat = (x: Dd): Dd => {
    switch (type) {
      case "lin": return a.add(b.mul(x));
      case "quad": return a.add(b.mul(x)).add(c.mul(x.pow(2)));
      case "ln": return a.add(b.mul(D.ln(x)));
      case "exp": return a.mul(D.exp(b.mul(x)));
      case "abx": return a.mul(b.pow(x));
      case "pow": return a.mul(x.pow(b));
      case "inv": return a.add(b.div(x));
      default: throw mathErr();
    }
  };
  const xhat = (y: Dd): Dd[] => {
    switch (type) {
      case "lin": return [y.sub(a).div(b)];
      case "quad": {
        const disc = b.pow(2).sub(c.mul(4).mul(a.sub(y)));
        if (disc.isNeg()) throw mathErr();
        const s = disc.sqrt();
        return [b.neg().add(s).div(c.mul(2)), b.neg().sub(s).div(c.mul(2))];
      }
      case "ln": return [D.exp(y.sub(a).div(b))];
      case "exp": return [D.ln(y.div(a)).div(b)];
      case "abx": return [D.ln(y.div(a)).div(D.ln(b))];
      case "pow": return [y.div(a).pow(new D(1).div(b))];
      case "inv": return [b.div(y.sub(a))];
      default: throw mathErr();
    }
  };
  return { yhat, xhat };
}

/* ----------------------------- distributions ----------------------------- */
const SQ2PI = Math.sqrt(2 * Math.PI);
export const normPD = (x: number, s: number, m: number) => { if (s <= 0) throw mathErr(); return Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * SQ2PI); };
export const Phi = (z: number) => 0.5 * erfc(-z / Math.SQRT2);
export function normCD(lo: number, hi: number, s: number, m: number) {
  if (s <= 0) throw mathErr();
  const zl = (lo - m) / s, zu = (hi - m) / s;
  // use the tail on the far side for precision
  const p = zl >= 0 ? 0.5 * erfc(zl / Math.SQRT2) - 0.5 * erfc(zu / Math.SQRT2) : Phi(zu) - Phi(zl);
  return { p, zl, zu };
}
export function invNorm(area: number, s: number, m: number) {
  if (s <= 0 || area <= 0 || area >= 1) throw mathErr();
  // Acklam's approximation + Newton refinement
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const p = area;
  let x: number;
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else if (p <= 1 - 0.02425) { const q = p - 0.5, r = q * q; x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  else { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  for (let i = 0; i < 3; i++) { const e = Phi(x) - p; x -= e / (Math.exp(-x * x / 2) / SQ2PI); }
  return x * s + m;
}
function lnFact(n: number) { let s = 0; for (let k = 2; k <= n; k++) s += Math.log(k); return s; }
function intCheck(x: number, lo: number, hi: number) { if (!Number.isInteger(x) || x < lo || x > hi) throw mathErr(); }
export function binomPD(x: number, N: number, p: number) {
  intCheck(N, 0, 100000); if (p < 0 || p > 1) throw mathErr();
  if (!Number.isInteger(x) || x < 0 || x > N) throw mathErr();
  if (p === 0) return x === 0 ? 1 : 0;
  if (p === 1) return x === N ? 1 : 0;
  return Math.exp(lnFact(N) - lnFact(x) - lnFact(N - x) + x * Math.log(p) + (N - x) * Math.log(1 - p));
}
export function binomCD(x: number, N: number, p: number) {
  intCheck(N, 0, 100000); if (p < 0 || p > 1) throw mathErr();
  if (!Number.isInteger(x) || x < 0) throw mathErr();
  let s = 0; for (let k = 0; k <= Math.min(x, N); k++) s += binomPD(k, N, p);
  return Math.min(1, s);
}
export function poisPD(x: number, l: number) {
  if (l <= 0 || l > 1e8) throw mathErr();
  if (!Number.isInteger(x) || x < 0) throw mathErr();
  return Math.exp(-l + x * Math.log(l) - lnFact(x));
}
export function poisCD(x: number, l: number) {
  if (!Number.isInteger(x) || x < 0) throw mathErr();
  let s = 0; for (let k = 0; k <= x; k++) s += poisPD(k, l);
  return Math.min(1, s);
}
export const toNum = (x: number) => { if (!Number.isFinite(x)) throw new CalcError("Math ERROR"); return num(new D(x).toSignificantDigits(15)); };
