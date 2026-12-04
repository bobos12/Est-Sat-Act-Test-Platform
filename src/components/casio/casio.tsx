"use client";

import { Fragment, useEffect, useMemo, useReducer, useRef } from "react";
import { cn } from "@/lib/utils";
import type { Node } from "./expr";
import type { Cursor } from "./editor";
import { Casio, MODES, type Screen } from "./machine";
import { cellStr } from "./display";

/* ------------------------------------------------------------------ */
/* LCD expression renderer (Natural Textbook Display)                  */
/* ------------------------------------------------------------------ */
const NAMES: Record<string, string> = {
  neg: "−", "−r": "−", "−": "−", asin: "sin⁻¹", acos: "cos⁻¹", atan: "tan⁻¹", asinh: "sinh⁻¹", acosh: "cosh⁻¹", atanh: "tanh⁻¹",
  "asin(": "sin⁻¹(", "acos(": "cos⁻¹(", "atan(": "tan⁻¹(", "asinh(": "sinh⁻¹(", "acosh(": "cosh⁻¹(", "atanh(": "tanh⁻¹(",
  dms: "°", nPr: "P", nCr: "C", E: "ᴇ", "log_(": "log(", "×10": "×10", "^(": "^(", "ˣ√(": "ˣ√(", "·": "•",
  "x̂₁": "x̂₁", "x̂₂": "x̂₂",
};
function label(v: string): string {
  if (v.startsWith("c:")) return v.split(":")[1];
  if (v.startsWith("conv:")) return v.split(":")[3] ?? "";
  if (v.startsWith("eng:")) return v.split(":")[2];
  if (v.startsWith("stat:")) return v.slice(5);
  if (v.startsWith("cell:")) return v.slice(5);
  if (v.startsWith("range:")) return v.slice(6);
  return NAMES[v] ?? v;
}
const ITALIC = new Set(["x", "y", "A", "B", "C", "D", "E", "F", "M", "i", "e", "π"]);

function Caret() {
  return <span className="casio-caret" aria-hidden />;
}
function Slot({ nodes, cur, path, small }: { nodes: Node[]; cur?: Cursor | null; path: [number, number][]; small?: boolean }) {
  const here = cur && cur.path.length === path.length && cur.path.every((p, i) => p[0] === path[i][0] && p[1] === path[i][1]);
  const out: React.ReactNode[] = [];
  nodes.forEach((n, i) => {
    if (here && cur!.pos === i) out.push(<Caret key={`c${i}`} />);
    out.push(<NodeView key={i} n={n} idx={i} cur={cur} path={path} />);
  });
  if (here && cur!.pos === nodes.length) out.push(<Caret key="ce" />);
  if (!nodes.length) return <span className={cn("casio-slot casio-empty", small && "casio-small")}>{out}</span>;
  return <span className={cn("casio-slot", small && "casio-small")}>{out}</span>;
}
function NodeView({ n, idx, cur, path }: { n: Node; idx: number; cur?: Cursor | null; path: [number, number][] }) {
  if (n.k === "t") {
    const l = label(n.v);
    return <span className={cn(ITALIC.has(n.v) && "casio-var", n.v === "neg" && "casio-neg")}>{l}</span>;
  }
  const S = (k: number, small?: boolean) => <Slot nodes={n.s[k]} cur={cur} path={[...path, [idx, k]]} small={small} />;
  switch (n.f) {
    case "frac":
      return <span className="casio-frac"><span>{S(0)}</span><span className="casio-bar" /><span>{S(1)}</span></span>;
    case "mixed":
      return <span className="casio-row">{S(0)}<span className="casio-frac"><span>{S(1)}</span><span className="casio-bar" /><span>{S(2)}</span></span></span>;
    case "sqrt":
      return <span className="casio-row"><span className="casio-rad">√</span><span className="casio-under">{S(0)}</span></span>;
    case "root":
      return <span className="casio-row"><sup className="casio-idx">{S(0, true)}</sup><span className="casio-rad">√</span><span className="casio-under">{S(1)}</span></span>;
    case "pow":
      return <sup className="casio-sup">{S(0, true)}</sup>;
    case "log":
      return <span className="casio-row">log<sub className="casio-sub">{S(0, true)}</sub>({S(1)})</span>;
    case "e10":
      return <span className="casio-row">10<sup className="casio-sup">{S(0, true)}</sup></span>;
    case "ee":
      return <span className="casio-row"><i>e</i><sup className="casio-sup">{S(0, true)}</sup></span>;
    case "abs":
      return <span className="casio-row">|{S(0)}|</span>;
    case "deriv":
      return <span className="casio-row"><span className="casio-frac casio-small"><span>d</span><span className="casio-bar" /><span>d<i>x</i></span></span>({S(0)})<span className="casio-evalbar"><sub className="casio-sub"><i>x</i>={S(1, true)}</sub></span></span>;
    case "integ":
      return <span className="casio-row"><span className="casio-bigop"><span className="casio-lim">{S(2, true)}</span><span className="casio-sym">∫</span><span className="casio-lim">{S(1, true)}</span></span>{S(0)}d<i>x</i></span>;
    case "sum":
    case "prod":
      return <span className="casio-row"><span className="casio-bigop"><span className="casio-lim">{S(2, true)}</span><span className="casio-sym">{n.f === "sum" ? "Σ" : "Π"}</span><span className="casio-lim"><i>x</i>={S(1, true)}</span></span>({S(0)})</span>;
  }
}
export function Expr({ nodes, cur }: { nodes: Node[]; cur?: Cursor | null }) {
  return <span className="casio-expr"><Slot nodes={nodes} cur={cur ?? null} path={[]} /></span>;
}

/* ------------------------------------------------------------------ */
/* LCD screens                                                          */
/* ------------------------------------------------------------------ */
function Indicators({ m }: { m: Casio }) {
  const f = m.setup.fmt;
  const ang = { deg: "D", rad: "R", gra: "G" }[m.setup.angle];
  const modeTag: Record<string, string> = { CMPLX: "CMPLX", BASE: { 2: "Bin", 8: "Oct", 10: "Dec", 16: "Hex" }[m.radix], MAT: "MAT", VCT: "VCT", STAT: "STAT", DIST: "DIST", SHEET: "", TABLE: "TABLE", EQN: "EQN", INEQ: "INEQ", RATIO: "" } as Record<string, string>;
  const memory = !m.vars.M.re.isZero() || !m.vars.M.im.isZero();
  return (
    <div className="flex h-[14px] items-center gap-[6px] text-[9px] font-bold leading-none tracking-tight">
      <span className={cn("w-3 text-center", m.shift ? "bg-[#1b1f18] text-[#c9d2c2]" : "opacity-0")}>S</span>
      <span className={cn("w-3 text-center", m.alpha ? "bg-[#1b1f18] text-[#c9d2c2]" : "opacity-0")}>A</span>
      <span className={memory ? "" : "opacity-0"}>M</span>
      <span className={m.sto ? "" : "opacity-0"}>STO</span>
      <span>{modeTag[m.mode] ?? ""}</span>
      <span className="ml-auto">{m.mode === "BASE" ? "" : ang}</span>
      {f.kind !== "norm" ? <span>{f.kind === "fix" ? "FIX" : "SCI"}</span> : null}
      <span>{m.setup.io.startsWith("M") ? "Math▲" : ""}</span>
    </div>
  );
}

function CalcScreen({ m }: { m: Casio }) {
  if (m.error) {
    return (
      <div className="flex h-full flex-col justify-center gap-1 px-1">
        <div className="text-center text-[15px] font-semibold">{m.error.kind}</div>
        <div className="mt-2 text-[11px]">[AC] :Cancel</div>
        <div className="text-[11px]">[◀][▶]:Goto</div>
      </div>
    );
  }
  const res = m.result;
  return (
    <div className="flex h-full flex-col">
      <div className="casio-input min-h-[34px] overflow-hidden text-[17px]">
        <Expr nodes={m.ed.nodes} cur={res ? null : m.ed.cur} />
      </div>
      <div className="mt-auto flex flex-col items-end gap-0.5 text-[19px]">
        {res?.map((l, i) => (
          <div key={i} className="flex w-full items-baseline justify-end gap-1">
            {l.label ? <span className="mr-auto text-[15px]">{l.label}</span> : null}
            {l.nodes ? <Expr nodes={l.nodes} /> : <span>{l.text}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function MenuScreen({ s }: { s: Extract<Screen, { t: "menu" }> }) {
  const row = Math.floor(s.sel / 4);
  const start = Math.min(Math.max(0, row - 1), 1) * 4;
  return (
    <div className="grid h-full grid-cols-4 gap-1 pt-0.5">
      {MODES.slice(start, start + 8).map((md, i) => (
        <div key={md.id} className={cn("flex flex-col items-center justify-center rounded-[2px] border border-[#1b1f18]/40 px-0.5", start + i === s.sel && "bg-[#1b1f18] text-[#c9d2c2]")}>
          <span className="whitespace-pre text-center text-[11px] font-bold leading-[11px]">{md.icon}</span>
          <span className="mt-0.5 text-[8px] leading-none">{md.key}:{md.label}</span>
        </div>
      ))}
    </div>
  );
}

function ListScreen({ s }: { s: Extract<Screen, { t: "list" }> }) {
  const per = s.cols === 2 ? 8 : 4;
  const items = s.items.slice(s.page * per, s.page * per + per);
  const pages = Math.ceil(s.items.length / per);
  return (
    <div className="flex h-full flex-col">
      {s.title ? <div className="truncate text-[12px] font-semibold leading-[16px]">{s.title}</div> : null}
      <div className={cn("grid flex-1 content-start gap-x-2", s.cols === 2 ? "grid-cols-2" : "grid-cols-1")}>
        {items.map((it, i) => (
          <div key={i} className={cn("truncate px-0.5 text-[13px] leading-[19px]", s.page * per + i === s.sel && "bg-[#1b1f18] text-[#c9d2c2]")}>
            {i + 1}:{it.label}
          </div>
        ))}
      </div>
      {pages > 1 ? <div className="text-right text-[9px] leading-none">{s.page > 0 ? "▲" : ""}{s.page < pages - 1 ? "▼" : ""}</div> : null}
    </div>
  );
}

function GridScreen({ m, s }: { m: Casio; s: Extract<Screen, { t: "grid" }> }) {
  const g = s.g;
  const visible = g.vertical ? 4 : 3;
  const [sr, sc] = g.sel;
  const top = Math.max(0, Math.min(sr - visible + 1, Math.max(0, (g.canGrow ? g.rows + 1 : g.rows) - visible)));
  const colStart = g.cols.length > 4 ? Math.max(0, Math.min(sc - 2, g.cols.length - 4)) : 0;
  const cols = g.cols.slice(colStart, colStart + 4);
  const rows = Array.from({ length: Math.min(visible, (g.canGrow ? g.rows + 1 : g.rows) - top) }, (_, i) => top + i);
  const footer = m.gridEd ? <Expr nodes={m.gridEd.nodes} cur={m.gridEd.cur} /> : g.footer ? (() => { const f = g.footer!(); return f ? <Expr nodes={f} /> : null; })() : null;
  if (g.vertical) {
    return (
      <div className="flex h-full flex-col">
        {g.title ? <div className="truncate text-[11px] font-semibold leading-[14px]">{g.title}</div> : null}
        <div className="flex-1">
          {rows.map((r) => (
            <div key={r} className="flex justify-between text-[13px] leading-[18px]">
              <span>{g.rowLabels?.[r]}</span>
              <span className={cn("min-w-[70px] px-0.5 text-right", r === sr && !m.gridEd && "bg-[#1b1f18] text-[#c9d2c2]")}>{r === sr && m.gridEd ? <Expr nodes={m.gridEd.nodes} cur={m.gridEd.cur} /> : g.cell(r, 0)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col">
      {g.title ? <div className="truncate text-[10px] font-semibold leading-[12px]">{g.title}</div> : null}
      <table className="w-full table-fixed border-collapse text-[11px] leading-[15px]">
        <thead>
          <tr>
            <th className="w-[16px]" />
            {cols.map((c) => <th key={c} className="border-b border-[#1b1f18]/60 text-center font-semibold">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <td className="pr-0.5 text-right text-[9px]">{r + 1}</td>
              {cols.map((_, ci) => {
                const c = colStart + ci;
                const on = r === sr && c === sc;
                const ex = g.cellNodes?.(r, c);
                return <td key={c} className={cn("truncate border-l border-[#1b1f18]/30 px-0.5 text-right", ex && "text-[13px] leading-[13px]", on && "bg-[#1b1f18] text-[#c9d2c2]")}>{ex ? <Expr nodes={ex} /> : g.cell(r, c)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-auto flex min-h-[20px] items-end justify-end overflow-hidden border-t border-[#1b1f18]/30 text-[15px]">{footer}</div>
    </div>
  );
}

function OutScreen({ s }: { s: Extract<Screen, { t: "out" }> }) {
  const top = Math.max(0, Math.min(s.sel, s.lines.length - 3));
  const lines = s.lines.slice(top, top + 3);
  return (
    <div className="flex h-full flex-col justify-start gap-1">
      {lines.map((l, i) => (
        <div key={i} className={cn("flex items-baseline gap-1 text-[16px]", top + i === s.sel && s.lines.length > 1 && "underline decoration-1 underline-offset-2")}>
          {l.label ? <span className="shrink-0 text-[14px]">{l.label}</span> : null}
          <span className="ml-auto">{l.nodes ? <Expr nodes={l.nodes} /> : l.text}</span>
        </div>
      ))}
      {s.lines.length > 3 ? <div className="mt-auto text-right text-[9px]">{top > 0 ? "▲" : ""}{top + 3 < s.lines.length ? "▼" : ""}</div> : null}
    </div>
  );
}

function PromptScreen({ m, s }: { m: Casio; s: Extract<Screen, { t: "prompt" }> }) {
  const ed = m.promptInput;
  return (
    <div className="flex h-full flex-col">
      <div className="text-[15px]">{s.raw ? null : <span>{s.label}{s.label.startsWith("Solve") ? "" : "?"}</span>}</div>
      <div className="flex items-baseline gap-1 text-[17px]">
        {s.raw ? <span className="shrink-0">{s.label}</span> : null}
        {ed ? <Expr nodes={ed.nodes} cur={ed.cur} /> : <span className="ml-auto"><Expr nodes={s.value} /></span>}
      </div>
    </div>
  );
}

function Lcd({ m }: { m: Casio }) {
  const s = m.screen;
  let body: React.ReactNode;
  if (m.error) body = <CalcScreen m={m} />;
  else if (s.t === "calc") body = <CalcScreen m={m} />;
  else if (s.t === "menu") body = <MenuScreen s={s} />;
  else if (s.t === "list") body = <ListScreen s={s} />;
  else if (s.t === "grid") body = <GridScreen m={m} s={s} />;
  else if (s.t === "out") body = <OutScreen s={s} />;
  else if (s.t === "prompt") body = <PromptScreen m={m} s={s} />;
  else body = <div className="flex h-full flex-col justify-center text-center text-[14px]">{s.lines.map((l, i) => <div key={i}>{l || " "}</div>)}</div>;
  return (
    <div className="casio-lcd rounded-[4px] bg-[#c9d2c2] px-2 pb-1.5 pt-0.5 text-[#1b1f18] shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)]">
      <Indicators m={m} />
      <div className="h-[104px] overflow-hidden">{body}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Keypad                                                              */
/* ------------------------------------------------------------------ */
type K = { id: string; main: React.ReactNode; s?: string; a?: string; kind?: "fn" | "num" | "op" | "del" };
const FN_ROWS: K[][] = [
  [{ id: "OPTN", main: "OPTN" }, { id: "CALC", main: "CALC", s: "SOLVE", a: "=" }, { id: "INT", main: "∫▫", s: "d/dx", a: ":" }, { id: "X", main: <i>x</i>, s: "Σ" }],
  [{ id: "FRAC", main: "▫⁄▫", s: "▫▫⁄▫" }, { id: "SQRT", main: "√▫", s: "∛▫" }, { id: "SQ", main: <>x²</>, s: "x³" }, { id: "POW", main: <>x<sup>▫</sup></>, s: "▫√▫" }, { id: "LOG", main: <>log<sub>▫</sub>▫</>, s: "10▫" }, { id: "LN", main: "ln", s: "e▫" }],
  [{ id: "NEG", main: "(−)", s: "∠", a: "A" }, { id: "DMS", main: "°′″", s: "FACT", a: "B" }, { id: "INV", main: <>x⁻¹</>, s: "x!", a: "C" }, { id: "SIN", main: "sin", s: "sin⁻¹", a: "D" }, { id: "COS", main: "cos", s: "cos⁻¹", a: "E" }, { id: "TAN", main: "tan", s: "tan⁻¹", a: "F" }],
  [{ id: "STO", main: "STO", s: "RECALL" }, { id: "ENG", main: "ENG", s: "←", a: "i" }, { id: "LP", main: "(", s: "%", a: "x" }, { id: "RP", main: ")", s: ",", a: "y" }, { id: "SD", main: "S⇔D", s: "a b/c⇔d/c" }, { id: "MPLUS", main: "M+", s: "M−", a: "M" }],
];
const NUM_ROWS: K[][] = [
  [{ id: "7", main: "7", s: "CONST", kind: "num" }, { id: "8", main: "8", s: "CONV", kind: "num" }, { id: "9", main: "9", s: "RESET", kind: "num" }, { id: "DEL", main: "DEL", s: "INS", kind: "del" }, { id: "AC", main: "AC", s: "OFF", kind: "del" }],
  [{ id: "4", main: "4", kind: "num" }, { id: "5", main: "5", kind: "num" }, { id: "6", main: "6", kind: "num" }, { id: "MUL", main: "×", s: "nPr", kind: "op" }, { id: "DIV", main: "÷", s: "nCr", kind: "op" }],
  [{ id: "1", main: "1", kind: "num" }, { id: "2", main: "2", kind: "num" }, { id: "3", main: "3", kind: "num" }, { id: "ADD", main: "+", s: "Pol", kind: "op" }, { id: "SUB", main: "−", s: "Rec", kind: "op" }],
  [{ id: "0", main: "0", s: "Rnd", kind: "num" }, { id: "DOT", main: ".", s: "Ran#", a: "RanInt", kind: "num" }, { id: "EXP10", main: <>×10<sup>x</sup></>, s: "π", a: "e", kind: "num" }, { id: "ANS", main: "Ans", kind: "num" }, { id: "EQ", main: "=", s: "≈", kind: "num" }],
];

function Key({ k, onPress, wide }: { k: K; onPress: (id: string) => void; wide?: boolean }) {
  const num = k.kind === "num" || k.kind === "op";
  return (
    <div className="flex flex-col items-center">
      <div className="flex h-[11px] w-full items-end justify-between gap-0.5 px-0.5 text-[7.5px] font-semibold leading-none">
        <span className="truncate text-[#e9b949]">{k.s ?? ""}</span>
        <span className="text-[#ff6b6b]">{k.a ?? ""}</span>
      </div>
      <button
        type="button"
        onPointerDown={(e) => { e.preventDefault(); onPress(k.id); }}
        className={cn(
          "flex w-full select-none items-center justify-center rounded-[6px] font-semibold shadow-[0_2px_0_rgba(0,0,0,0.55)] transition active:translate-y-[1px] active:shadow-none",
          num ? "h-[30px] text-[15px]" : "h-[22px] text-[11px]",
          k.kind === "num" && "bg-[#e8e9ec] text-[#16181d]",
          k.kind === "op" && "bg-[#e8e9ec] text-[#16181d]",
          k.kind === "del" && "bg-[#3a8fd8] text-white",
          !k.kind && "bg-[#2b2f37] text-white",
          wide && "px-1",
        )}
      >
        {k.main}
      </button>
    </div>
  );
}

const KEYMAP: Record<string, string> = {
  "0": "0", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9", ".": "DOT", "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV",
  "(": "LP", ")": "RP", "^": "POW", Enter: "EQ", "=": "EQ", Backspace: "DEL", Delete: "DEL", Escape: "AC", ArrowLeft: "LEFT", ArrowRight: "RIGHT", ArrowUp: "UP", ArrowDown: "DOWN",
  x: "X", "!": "FACTORIAL",
};

export function CasioCalculator({ machine }: { machine?: Casio }) {
  const m = useMemo(() => machine ?? new Casio(), [machine]);
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => m.subscribe(rerender), [m]);
  const root = useRef<HTMLDivElement>(null);
  const press = useMemo(() => (id: string) => m.press(id), [m]);

  // Physical keyboard while the calculator has focus
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const id = KEYMAP[e.key];
      if (!id) return;
      e.preventDefault();
      if (id === "FACTORIAL") { m.press("SHIFT"); m.press("INV"); return; }
      m.press(id);
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [m]);

  return (
    <div ref={root} tabIndex={0} className="casio flex h-full flex-col overflow-auto bg-gradient-to-b from-[#3d4350] to-[#252932] p-3 outline-none" aria-label="Casio fx-991EX scientific calculator">
      <div className="mb-1 flex items-baseline justify-between px-0.5 text-white/85">
        <span className="text-[11px] font-bold tracking-[0.14em]">CASIO</span>
        <span className="text-[10px] font-semibold italic tracking-wide">fx-991EX <span className="not-italic text-white/60">CLASSWIZ</span></span>
      </div>
      <Lcd m={m} />

      {/* Top control area: SHIFT / ALPHA, cursor pad, MENU / ON */}
      <div className="mt-2.5 grid grid-cols-[1fr_1fr_2.2fr_1fr_1fr] items-center gap-x-1.5">
        <div className="flex flex-col gap-1.5">
          <Key k={{ id: "SHIFT", main: "SHIFT" }} onPress={press} />
          <Key k={{ id: "OPTN", main: "OPTN" }} onPress={press} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Key k={{ id: "ALPHA", main: "ALPHA" }} onPress={press} />
          <Key k={{ id: "CALC", main: "CALC", s: "SOLVE", a: "=" }} onPress={press} />
        </div>
        <div className="relative mx-auto mt-2 h-[78px] w-[78px] rounded-full bg-[#1c1f25] shadow-[inset_0_1px_3px_rgba(255,255,255,0.15),0_2px_0_rgba(0,0,0,0.5)]">
          {([["UP", "▲", "left-1/2 top-1 -translate-x-1/2"], ["DOWN", "▼", "bottom-1 left-1/2 -translate-x-1/2"], ["LEFT", "◀", "left-1 top-1/2 -translate-y-1/2"], ["RIGHT", "▶", "right-1 top-1/2 -translate-y-1/2"]] as const).map(([id, g, pos]) => (
            <button key={id} type="button" aria-label={id.toLowerCase()} onPointerDown={(e) => { e.preventDefault(); press(id); }} className={cn("absolute flex h-6 w-6 items-center justify-center rounded text-[10px] text-white/90 active:bg-white/15", pos)}>{g}</button>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Key k={{ id: "MENU", main: "MENU", s: "SETUP" }} onPress={press} />
          <Key k={{ id: "INT", main: "∫▫", s: "d/dx", a: ":" }} onPress={press} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Key k={{ id: "ON", main: "ON" }} onPress={press} />
          <Key k={{ id: "X", main: <i>x</i>, s: "Σ" }} onPress={press} />
        </div>
      </div>

      <div className="mt-1 grid grid-cols-6 gap-x-1.5 gap-y-0.5">
        {FN_ROWS.slice(1).flat().map((k) => <Key key={k.id} k={k} onPress={press} />)}
      </div>
      <div className="mt-2 grid grid-cols-5 gap-x-2 gap-y-1">
        {NUM_ROWS.flat().map((k) => <Fragment key={k.id}><Key k={k} onPress={press} /></Fragment>)}
      </div>
    </div>
  );
}

export { Casio, cellStr };
