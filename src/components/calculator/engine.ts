/* Turns the expression list into scope values, plot items and per-row feedback. */
import { BUILTIN_CONST, evalAny, evaluate, fmt, freeVars, functionHeader, parseLatex, type Node, type Parsed, type Scope } from "./math";

export const COLORS = ["#c74440", "#2d70b3", "#388c46", "#6042a6", "#000000"];

type Base = { id: string; folderId?: string };
export type ExprRow = Base & { kind: "expr"; latex: string; color: string; hidden: boolean; slider?: { min: number; max: number; step: number } };
export type TableRow = Base & { kind: "table"; color: string; hidden: boolean; headers: [string, string]; cells: [string, string][] };
export type NoteRow = Base & { kind: "note"; text: string };
export type FolderRow = Base & { kind: "folder"; title: string; collapsed: boolean; hidden: boolean };
export type ImageRow = Base & { kind: "image"; name: string; src: string; cx: number; cy: number; w: number; h: number; opacity: number; hidden: boolean };
export type Row = ExprRow | TableRow | NoteRow | FolderRow | ImageRow;

export type Ineq = { dir: "above" | "below"; strict: boolean };
export type PlotItem =
  | { k: "fx"; rowId: string; color: string; f: (x: number) => number; ineq?: Ineq }
  | { k: "fy"; rowId: string; color: string; g: (y: number) => number; ineq?: Ineq }
  | { k: "implicit"; rowId: string; color: string; F: (x: number, y: number) => number; ineq?: { op: "<" | ">" | "<=" | ">=" } }
  | { k: "points"; rowId: string; color: string; pts: [number, number][] }
  | { k: "image"; rowId: string; color: string; src: string; cx: number; cy: number; w: number; h: number; opacity: number };

export type RowInfo = {
  error?: string;
  value?: string;
  slider?: { name: string; value: number };
  missing?: string[];
  regression?: { params: { name: string; value: number }[]; r2: number };
};

const isNum = (n: Node): n is { t: "num"; v: number } => n.t === "num";
const literal = (n: Node): number | null => (isNum(n) ? n.v : n.t === "neg" && isNum(n.a) ? -n.a.v : null);

function listVar(n: Node, scope: Scope): string | null {
  for (const v of freeVars(n)) if (Array.isArray(scope.vars[v])) return v;
  return null;
}

/** Evaluate n elementwise over every list variable it references. */
function evalElementwise(n: Node, scope: Scope, i: number, extra: Record<string, number> = {}) {
  const loc: Record<string, number> = { ...extra };
  for (const v of freeVars(n)) {
    const val = scope.vars[v];
    if (Array.isArray(val)) loc[v] = val[i];
  }
  return evaluate(n, scope, loc);
}

function lm(residuals: (p: number[]) => number[], p0: number[]): number[] {
  let p = [...p0];
  let lambda = 1e-3;
  const cost = (q: number[]) => residuals(q).reduce((s, r) => s + r * r, 0);
  let c = cost(p);
  for (let iter = 0; iter < 200; iter++) {
    const r = residuals(p);
    const J = p.map((_, j) => {
      const h = 1e-6 * Math.max(1, Math.abs(p[j]));
      const q = [...p];
      q[j] += h;
      const rq = residuals(q);
      return rq.map((v, i) => (v - r[i]) / h);
    });
    const n = p.length;
    const A = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => J[a].reduce((s, v, i) => s + v * J[b][i], 0)));
    const g = Array.from({ length: n }, (_, a) => J[a].reduce((s, v, i) => s + v * r[i], 0));
    let improved = false;
    for (let tries = 0; tries < 10; tries++) {
      const M = A.map((row, a) => row.map((v, b) => v + (a === b ? lambda * (v || 1) : 0)));
      const d = solve(M, g.map((v) => -v));
      if (!d) { lambda *= 10; continue; }
      const q = p.map((v, j) => v + d[j]);
      const cq = cost(q);
      if (isFinite(cq) && cq < c) {
        const done = Math.abs(c - cq) < 1e-14 * Math.max(1, c);
        p = q;
        c = cq;
        lambda = Math.max(lambda / 10, 1e-12);
        improved = true;
        if (done) return p;
        break;
      }
      lambda *= 10;
    }
    if (!improved) break;
  }
  return p;
}

function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-300) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

export function analyze(allRows: Row[], degrees: boolean) {
  const scope: Scope = { vars: {}, funcs: {}, degrees };
  const hiddenFolders = new Set(allRows.filter((r) => r.kind === "folder" && r.hidden).map((r) => r.id));
  const plots0: PlotItem[] = [];
  for (const r of allRows) {
    if (r.kind === "image" && !r.hidden && !(r.folderId && hiddenFolders.has(r.folderId)) && r.src)
      plots0.push({ k: "image", rowId: r.id, color: "#000", src: r.src, cx: r.cx, cy: r.cy, w: r.w, h: r.h, opacity: r.opacity });
  }
  const rows = allRows
    .filter((r): r is ExprRow | TableRow => r.kind === "expr" || r.kind === "table")
    .map((r) => (r.folderId && hiddenFolders.has(r.folderId) ? { ...r, hidden: true } : r));
  const info: Record<string, RowInfo> = {};
  const plots: PlotItem[] = plots0;

  // 1. tables → list variables
  for (const r of rows) {
    if (r.kind !== "table") continue;
    r.headers.forEach((h, c) => {
      const name = headerName(h);
      if (!name) return;
      const vals = r.cells.map((row) => parseFloat(row[c])).filter((_, i) => r.cells[i][c].trim() !== "");
      scope.vars[name] = r.cells.map((row) => (row[c].trim() === "" ? NaN : parseFloat(row[c].replace("−", "-"))));
      void vals;
    });
  }

  // 2. parse, knowing which names are user functions
  const userFns = new Set<string>();
  for (const r of rows) if (r.kind === "expr") { const h = functionHeader(r.latex); if (h) userFns.add(h.name); }
  const parsed: Record<string, Parsed | Error> = {};
  for (const r of rows) {
    if (r.kind !== "expr" || !r.latex.trim()) continue;
    try {
      parsed[r.id] = parseLatex(r.latex, userFns);
    } catch (e) {
      parsed[r.id] = e as Error;
    }
  }

  // 3. definitions (constants & functions), resolved over several passes
  type Def = { id: string; name: string; body: Node; params?: string[] };
  const defs: Def[] = [];
  const definedBy: Record<string, string> = {};
  for (const r of rows) {
    const p = parsed[r.id];
    if (!p || p instanceof Error || p.op !== "=" || !p.rhs) continue;
    if (p.lhs.t === "call" && userFns.has(p.lhs.name) && p.lhs.args.every((a) => a.t === "var")) {
      const params = p.lhs.args.map((a) => (a as { name: string }).name);
      defs.push({ id: r.id, name: p.lhs.name, body: p.rhs, params });
      continue;
    }
    if (p.lhs.t === "var" && p.lhs.name !== "x" && p.lhs.name !== "y" && !(p.lhs.name in BUILTIN_CONST)) {
      const fv = freeVars(p.rhs);
      if (fv.has("x") || fv.has("y") || fv.has(p.lhs.name)) continue;
      if (definedBy[p.lhs.name]) {
        info[r.id] = { error: `You've defined '${pretty(p.lhs.name)}' in more than one place.` };
        info[definedBy[p.lhs.name]] = { error: `You've defined '${pretty(p.lhs.name)}' in more than one place.` };
        continue;
      }
      definedBy[p.lhs.name] = r.id;
      defs.push({ id: r.id, name: p.lhs.name, body: p.rhs });
    }
  }
  for (const d of defs) if (d.params) scope.funcs[d.name] = { params: d.params, body: d.body };

  // regressions run after constants they might use; define their parameters too
  for (let pass = 0; pass < defs.length + 1; pass++) {
    let changed = false;
    for (const d of defs) {
      if (d.params || d.name in scope.vars || info[d.id]?.error) continue;
      const missing = [...freeVars(d.body)].filter((v) => !known(v, scope));
      if (missing.length) continue;
      const v = evalAny(d.body, scope);
      scope.vars[d.name] = v;
      changed = true;
    }
    if (!changed) break;
  }

  // 4. regressions
  for (const r of rows) {
    const p = parsed[r.id];
    if (!p || p instanceof Error || p.op !== "~" || !p.rhs) continue;
    const lv = listVar(p.lhs, scope) ?? listVar(p.rhs, scope);
    if (!lv) { info[r.id] = { error: "Regressions need data from a table, like y₁ ~ mx₁ + b." }; continue; }
    const n = (scope.vars[lv] as number[]).length;
    const fvAll = new Set([...freeVars(p.lhs), ...freeVars(p.rhs)]);
    const params = [...fvAll].filter((v) => !known(v, scope));
    if (!params.length) { info[r.id] = { error: "Add a parameter to fit, like m or b." }; continue; }
    const idx = Array.from({ length: n }, (_, i) => i).filter((i) => {
      const a = evalElementwise(p.lhs, scope, i, Object.fromEntries(params.map((q) => [q, 1])));
      const b = evalElementwise(p.rhs!, scope, i, Object.fromEntries(params.map((q) => [q, 1])));
      return isFinite(a) && isFinite(b);
    });
    if (idx.length < params.length) { info[r.id] = { error: "Not enough data points." }; continue; }
    const res = (q: number[]) => {
      const loc = Object.fromEntries(params.map((name, j) => [name, q[j]]));
      return idx.map((i) => evalElementwise(p.lhs, scope, i, loc) - evalElementwise(p.rhs!, scope, i, loc));
    };
    const cost = (q: number[]) => { const v = res(q).reduce((t, x) => t + x * x, 0); return isFinite(v) ? v : Infinity; };
    let best = params.map(() => 1);
    let bestCost = Infinity;
    for (const start of [1, 0.5, 2, -1, 0.1, 10]) {
      for (const lead of [start, 1]) {
        const cand = lm(res, params.map((_, j) => (j === 0 ? lead : start)));
        const c = cost(cand);
        if (c < bestCost) { bestCost = c; best = cand; }
      }
    }
    const loc = Object.fromEntries(params.map((name, j) => [name, best[j]]));
    const ys = idx.map((i) => evalElementwise(p.lhs, scope, i, loc));
    const mean = ys.reduce((s, v) => s + v, 0) / ys.length;
    const ssr = res(best).reduce((s, v) => s + v * v, 0);
    const sst = ys.reduce((s, v) => s + (v - mean) ** 2, 0);
    params.forEach((name, j) => (scope.vars[name] = best[j]));
    info[r.id] = { regression: { params: params.map((name, j) => ({ name, value: best[j] })), r2: sst ? 1 - ssr / sst : 1 } };
    const row = r as ExprRow;
    // plot the fitted model with the table's column variable replaced by x
    const xList = listVar(p.rhs, scope);
    if (!row.hidden && xList && p.lhs.t === "var") {
      const body = p.rhs;
      plots.push({ k: "fx", rowId: r.id, color: row.color, f: (x) => evaluate(body, scope, { [xList]: x }) });
    }
  }

  // 5. everything else
  for (const r of rows) {
    if (r.kind === "table") {
      const xs = scope.vars[headerName(r.headers[0]) ?? ""];
      const ys = scope.vars[headerName(r.headers[1]) ?? ""];
      if (!r.hidden && Array.isArray(xs) && Array.isArray(ys)) {
        const pts = xs.map((x, i) => [x, ys[i]] as [number, number]).filter(([a, b]) => isFinite(a) && isFinite(b));
        plots.push({ k: "points", rowId: r.id, color: r.color, pts });
      }
      continue;
    }
    const p = parsed[r.id];
    if (!p) continue;
    if (p instanceof Error) {
      info[r.id] = p.message === "Incomplete" || p.message === "Empty" ? {} : { error: friendly(p.message) };
      continue;
    }
    if (info[r.id]?.error || info[r.id]?.regression || p.op === "~") continue;
    const color = r.color;
    const show = !r.hidden;

    // function definition
    if (p.op === "=" && p.lhs.t === "call" && scope.funcs[p.lhs.name]) {
      const fn = scope.funcs[p.lhs.name];
      const missing = [...freeVars(fn.body)].filter((v) => !known(v, scope) && !fn.params.includes(v));
      if (missing.length) { info[r.id] = missingInfo(missing); continue; }
      if (fn.params.length === 1 && show) {
        const name = p.lhs.name;
        plots.push({ k: "fx", rowId: r.id, color, f: (x) => evaluate({ t: "call", name, args: [{ t: "num", v: x }] }, scope) });
      }
      continue;
    }
    // constant definition
    const def = defs.find((d) => d.id === r.id && !d.params);
    if (def) {
      if (def.name in scope.vars) {
        const v = scope.vars[def.name];
        const lit = literal(def.body);
        info[r.id] = lit != null ? { slider: { name: def.name, value: lit } } : { value: Array.isArray(v) ? `[${v.map((q) => fmt(q)).join(", ")}]` : fmt(v) };
      } else {
        info[r.id] = missingInfo([...freeVars(def.body)].filter((v) => !known(v, scope)));
      }
      continue;
    }

    const sides = p.rhs ? [p.lhs, p.rhs] : [p.lhs];
    const fv = new Set(sides.flatMap((s) => [...freeVars(s)]));
    const missing = [...fv].filter((v) => v !== "x" && v !== "y" && !known(v, scope));
    if (missing.length) { info[r.id] = missingInfo(missing); continue; }
    const hasX = fv.has("x");
    const hasY = fv.has("y");

    if (!p.op) {
      if (p.lhs.t === "list" && p.lhs.items.length && p.lhs.items.every((q) => q.t === "point")) {
        const pts = p.lhs.items.map((q) => q.t === "point" ? ([evaluate(q.a, scope), evaluate(q.b, scope)] as [number, number]) : ([NaN, NaN] as [number, number]));
        if (show) plots.push({ k: "points", rowId: r.id, color, pts });
        continue;
      }
      if (p.lhs.t === "point") {
        const pt = p.lhs;
        const xs = evalAny(pt.a, scope);
        const ys = evalAny(pt.b, scope);
        const ax = Array.isArray(xs) ? xs : [xs];
        const ay = Array.isArray(ys) ? ys : [ys];
        const n = Math.max(ax.length, ay.length);
        const pts = Array.from({ length: n }, (_, i) => [ax[ax.length === 1 ? 0 : i], ay[ay.length === 1 ? 0 : i]] as [number, number]);
        if (show) plots.push({ k: "points", rowId: r.id, color, pts });
        continue;
      }
      if (!hasX && !hasY) {
        const v = evalAny(p.lhs, scope);
        info[r.id] = { value: Array.isArray(v) ? `[${v.map((q) => fmt(q)).join(", ")}]` : fmt(v) };
        continue;
      }
      if (hasY && !hasX) { info[r.id] = { error: "Try adding 'x=' to the beginning of this equation." }; continue; }
      if (hasY) { info[r.id] = { error: "Try adding '=0' to the end of this equation." }; continue; }
      if (show) pushFx(plots, r.id, color, p.lhs, scope);
      continue;
    }

    const rhs = p.rhs!;
    const isVar = (n: Node, name: string) => n.t === "var" && n.name === name;
    const flip = { "<": ">", ">": "<", "<=": ">=", ">=": "<=", "=": "=" } as const;
    const op = p.op as "=" | "<" | ">" | "<=" | ">=";
    const ineqOf = (o: typeof op): Ineq | undefined => (o === "=" ? undefined : { dir: o.startsWith(">") ? "above" : "below", strict: o.length === 1 });

    if (!hasX && !hasY) {
      const a = evaluate(p.lhs, scope);
      const b = evaluate(rhs, scope);
      info[r.id] = { value: op === "=" ? (Math.abs(a - b) < 1e-9 ? "true" : "false") : String(op === "<" ? a < b : op === ">" ? a > b : op === "<=" ? a <= b : a >= b) };
      continue;
    }
    if (!show) continue;
    if (isVar(p.lhs, "y") && !freeVars(rhs).has("y")) { pushFx(plots, r.id, color, rhs, scope, ineqOf(op)); continue; }
    if (isVar(rhs, "y") && !freeVars(p.lhs).has("y")) { pushFx(plots, r.id, color, p.lhs, scope, ineqOf(flip[op])); continue; }
    if (isVar(p.lhs, "x") && !freeVars(rhs).has("x")) { plots.push({ k: "fy", rowId: r.id, color, g: (y) => evaluate(rhs, scope, { y }), ineq: ineqOf(op) }); continue; }
    if (isVar(rhs, "x") && !freeVars(p.lhs).has("x")) { const l = p.lhs; plots.push({ k: "fy", rowId: r.id, color, g: (y) => evaluate(l, scope, { y }), ineq: ineqOf(flip[op]) }); continue; }
    const l = p.lhs;
    plots.push({
      k: "implicit",
      rowId: r.id,
      color,
      F: (x, y) => evaluate(l, scope, { x, y }) - evaluate(rhs, scope, { x, y }),
      ineq: op === "=" ? undefined : { op },
    });
  }

  return { info, plots, scope };
}

/** y = body, one curve per list element when the body is list-valued (e.g. y = [1,2,3]x). */
function pushFx(plots: PlotItem[], rowId: string, color: string, body: Node, scope: Scope, ineq?: Ineq) {
  let n = 0;
  for (const x of [0.123, -1.7, 2.9]) {
    const v = evalAny(body, scope, { x });
    if (Array.isArray(v)) { n = v.length; break; }
  }
  if (!n) { plots.push({ k: "fx", rowId, color, f: (x) => evaluate(body, scope, { x }), ineq }); return; }
  for (let i = 0; i < Math.min(n, 50); i++)
    plots.push({ k: "fx", rowId, color, ineq, f: (x) => { const v = evalAny(body, scope, { x }); return Array.isArray(v) ? v[i] ?? NaN : v; } });
}

function known(v: string, scope: Scope) {
  return v in scope.vars || v in BUILTIN_CONST || (v.endsWith("()") && v.slice(0, -2) in scope.funcs);
}
function missingInfo(missing: string[]): RowInfo {
  const vars = missing.filter((m) => !m.endsWith("()") && m !== "x" && m !== "y");
  const fns = missing.filter((m) => m.endsWith("()"));
  if (fns.length) return { error: `Function '${fns[0].slice(0, -2)}' is not defined.` };
  return { error: `Too many variables. Try defining '${pretty(vars[0])}'.`, missing: vars };
}
function friendly(msg: string) {
  if (msg.startsWith("Expected")) return "You have an unmatched bracket or missing value.";
  if (msg.startsWith("Unknown")) return `We don't support ${msg.slice(8)}.`;
  return "Sorry, I don't understand this.";
}
export function pretty(name: string) {
  if (name === "theta") return "θ";
  const [b, sub] = name.split("_");
  return sub ? `${b}${sub.replace(/[0-9]/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[+d])}` : b;
}
export function headerName(latex: string): string | null {
  const m = latex.replace(/\s/g, "").match(/^([a-zA-Z])(?:_\{?([a-zA-Z0-9]+)\}?)?$/);
  if (!m) return null;
  return m[2] ? `${m[1]}_${m[2]}` : m[1];
}
