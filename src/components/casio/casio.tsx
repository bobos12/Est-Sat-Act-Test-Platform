"use client";

import { Fragment, useEffect, useMemo, useReducer, useRef } from "react";
import { cn } from "@/lib/utils";
import type { Node } from "./expr";
import type { Cursor } from "./editor";
import { Casio, type Screen } from "./machine";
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
  if (v.startsWith("stat:")) return STAT_LABEL[v.slice(5)] ?? v.slice(5);
  if (v.startsWith("cell:")) return v.slice(5);
  if (v.startsWith("range:")) return v.slice(6);
  if (v === "x") return "X";
  if (v === "y") return "Y";
  return NAMES[v] ?? v;
}
const ITALIC = new Set(["i", "e", "π"]);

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
/* LCD screens (fx-991ES PLUS)                                         */
/* ------------------------------------------------------------------ */
const INK = "#1d2418";
const STAT_LABEL: Record<string, string> = { "σx": "xσn", sx: "xσn-1", "σy": "yσn", sy: "yσn-1", "min(x)": "minX", "max(x)": "maxX", "min(y)": "minY", "max(y)": "maxY", "Q₁": "Q1", Med: "med", "Q₃": "Q3", a: "A", b: "B", c: "C" };

function Indicators({ m, up, down }: { m: Casio; up?: boolean; down?: boolean }) {
  const f = m.setup.fmt;
  const memory = !m.vars.M.re.isZero() || !m.vars.M.im.isZero();
  const on = (b: boolean) => (b ? "" : "opacity-0");
  const icons: [string, boolean][] = [
    ["S", m.shift], ["A", m.alpha], ["M", memory], ["STO", m.sto], ["RCL", m.rcl], ["STAT", m.mode === "STAT"], ["CMPLX", m.mode === "CMPLX"],
    ["MAT", m.mode === "MAT"], ["VCT", m.mode === "VCT"], ["D", m.setup.angle === "deg" && m.mode !== "BASE"], ["R", m.setup.angle === "rad" && m.mode !== "BASE"],
    ["G", m.setup.angle === "gra" && m.mode !== "BASE"], ["FIX", f.kind === "fix"], ["SCI", f.kind === "sci"], ["Math", m.mathIn], ["▼", !!down], ["▲", !!up],
  ];
  return (
    <div className="flex h-[11px] items-center justify-between text-[7.5px] font-bold leading-none" style={{ color: INK }}>
      {icons.map(([t, b]) => <span key={t} className={cn(on(b), (t === "S" || t === "A") && b && "rounded-[1px] px-[1px]")}>{t}</span>)}
    </div>
  );
}

function CalcScreen({ m }: { m: Casio }) {
  if (m.error) {
    return (
      <div className="flex h-full flex-col justify-center px-1">
        <div className="text-center text-[16px]">{m.error.kind}</div>
        <div className="mt-2 text-[12px]">[AC] :Cancel</div>
        <div className="text-[12px]">[◀][▶]:Goto</div>
      </div>
    );
  }
  const res = m.result;
  const radix = m.mode === "BASE" ? { 2: "Bin", 8: "Oct", 10: "Dec", 16: "Hex" }[m.radix] : null;
  return (
    <div className="flex h-full flex-col">
      <div className="casio-input min-h-[30px] overflow-hidden text-[18px]">
        {m.code ? <span>{m.code.kind} {m.code.digits}<span className="casio-caret" /></span> : <Expr nodes={m.ed.nodes} cur={res ? null : m.ed.cur} />}
      </div>
      <div className="mt-auto flex flex-col items-end text-[22px] leading-[26px]">
        {res?.map((l, i) => (
          <div key={i} className="flex w-full items-baseline justify-end gap-1">
            {l.label ? <span className="mr-auto text-[18px]">{l.label}</span> : null}
            {l.nodes ? <Expr nodes={l.nodes} /> : <span>{l.text}</span>}
          </div>
        ))}
      </div>
      {radix ? <div className="absolute bottom-0.5 left-2 text-[11px]">{radix}</div> : null}
    </div>
  );
}

function ListScreen({ s }: { s: Extract<Screen, { t: "list" }> }) {
  const per = s.cols === 2 ? 8 : 4;
  const items = s.zero ? [] : s.items.slice(s.page * per, s.page * per + per);
  return (
    <div className="flex h-full flex-col text-[15px] leading-[19px]">
      {s.title ? <div className="truncate">{s.title}</div> : null}
      <div className={cn("grid content-start gap-x-2", s.cols === 2 ? "grid-cols-2" : "grid-cols-1")}>
        {items.map((it, i) => <div key={i} className="truncate">{it.label ? `${i + 1}:${it.label}` : "\u00a0"}</div>)}
      </div>
    </div>
  );
}

function GridScreen({ m, s }: { m: Casio; s: Extract<Screen, { t: "grid" }> }) {
  const g = s.g;
  const visible = 3;
  const [sr, sc] = g.sel;
  const total = g.canGrow ? g.rows + 1 : g.rows;
  const top = Math.max(0, Math.min(sr - visible + 1, Math.max(0, total - visible)));
  const colStart = g.cols.length > 3 ? Math.max(0, Math.min(sc - 1, g.cols.length - 3)) : 0;
  const cols = g.cols.slice(colStart, colStart + 3);
  const rows = Array.from({ length: Math.min(visible, total - top) }, (_, i) => top + i);
  const footer = m.gridEd ? <Expr nodes={m.gridEd.nodes} cur={m.gridEd.cur} /> : g.footer ? (() => { const f = g.footer!(); return f ? <Expr nodes={f} /> : null; })() : null;
  return (
    <div className="flex h-full flex-col">
      <table className="w-full table-fixed border-collapse text-[13px] leading-[16px]">
        <thead>
          <tr>
            <th className="w-[14px]" />
            {cols.map((c) => <th key={c} className="text-center font-normal">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <td className="text-left text-[11px]">{r + 1}</td>
              {cols.map((_, ci) => {
                const c = colStart + ci;
                const on = r === sr && c === sc && !m.gridEd;
                const ex = g.cellNodes?.(r, c);
                return <td key={c} className={cn("truncate px-0.5 text-right", ex && "text-[12px] leading-[12px]", on && "casio-inv")}>{ex ? <Expr nodes={ex} /> : g.cell(r, c)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-auto flex min-h-[20px] items-end justify-end overflow-hidden text-[17px]">{footer}</div>
    </div>
  );
}

function OutScreen({ s }: { s: Extract<Screen, { t: "out" }> }) {
  const l = s.lines[s.sel];
  return (
    <div className="flex h-full flex-col">
      <div className="text-[17px]">{l.label}</div>
      <div className="mt-auto self-end text-[22px] leading-[26px]">{l.nodes ? <Expr nodes={l.nodes} /> : l.text}</div>
    </div>
  );
}

function PromptScreen({ m, s }: { m: Casio; s: Extract<Screen, { t: "prompt" }> }) {
  const ed = m.promptInput;
  const label = s.label === "x" ? "X" : s.label === "y" ? "Y" : s.label;
  if (s.raw) {
    return (
      <div className="flex h-full text-[18px]">
        <span className="shrink-0">{label}</span>
        {ed ? <Expr nodes={ed.nodes} cur={ed.cur} /> : null}
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col">
      <div className="text-[17px]">{label.startsWith("Solve") ? label : `${label}?`}</div>
      {ed ? <div className="text-[18px]"><Expr nodes={ed.nodes} cur={ed.cur} /></div> : null}
      <div className="mt-auto self-end text-[22px] leading-[26px]">{ed ? null : <Expr nodes={s.value} />}</div>
    </div>
  );
}

function Lcd({ m }: { m: Casio }) {
  const s = m.screen;
  let body: React.ReactNode;
  let up = false, down = false;
  if (m.error || s.t === "calc" || s.t === "menu") body = <CalcScreen m={m} />;
  else if (s.t === "list") { body = <ListScreen s={s} />; const per = s.cols === 2 ? 8 : 4; up = s.page > 0; down = !s.zero && (s.page + 1) * per < s.items.length; }
  else if (s.t === "grid") body = <GridScreen m={m} s={s} />;
  else if (s.t === "out") { body = <OutScreen s={s} />; up = s.sel > 0; down = s.sel < s.lines.length - 1; }
  else if (s.t === "prompt") body = <PromptScreen m={m} s={s} />;
  else body = <div className="flex h-full flex-col justify-center text-[14px] leading-[17px]">{s.lines.map((l, i) => <div key={i}>{l || "\u00a0"}</div>)}</div>;
  if (s.t === "calc" && !m.result && m.hist.length) up = true;
  return (
    <div className="rounded-[3px] bg-[#0b0c0c] p-[7px] shadow-[inset_0_0_0_1px_#2b2d2f]">
      <div className="casio-lcd relative rounded-[2px] px-[7px] pb-1 pt-[3px] shadow-[inset_0_1px_4px_rgba(0,0,0,0.45)]" style={{ color: INK, background: "linear-gradient(100deg,#b9c58b 0%,#adc092 45%,#93b4a6 100%)" }}>
        <Indicators m={m} up={up} down={down} />
        <div className="relative h-[96px] overflow-hidden">{body}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Keypad (fx-991ES PLUS 2nd edition)                                  */
/* ------------------------------------------------------------------ */
type K = { id: string; main: React.ReactNode; s?: React.ReactNode; a?: string; b?: string };
const GOLD = "#d9c27a", RED = "#e0605a", BLUE = "#6f9fe0";

function Labels({ k }: { k: K }) {
  return (
    <div className="flex h-[12px] w-full items-end justify-center gap-1 whitespace-nowrap text-[8px] font-semibold leading-none">
      {k.s ? <span style={{ color: GOLD }}>{k.s}</span> : null}
      {k.a ? <span style={{ color: RED }}>{k.a}</span> : null}
      {k.b ? <span style={{ color: BLUE }}>{k.b}</span> : null}
    </div>
  );
}
function FnKey({ k, onPress }: { k: K; onPress: (id: string) => void }) {
  return (
    <div className="flex flex-col items-center">
      <Labels k={k} />
      <button type="button" onPointerDown={(e) => { e.preventDefault(); onPress(k.id); }}
        className="mt-[1px] flex h-[24px] w-full select-none items-center justify-center rounded-[7px] bg-gradient-to-b from-[#2a2b2d] to-[#121314] text-[14px] text-white shadow-[0_2px_0_#000,inset_0_1px_0_rgba(255,255,255,0.12)] active:translate-y-[1px] active:shadow-none">
        {k.main}
      </button>
    </div>
  );
}
function NumKey({ k, onPress, green }: { k: K; onPress: (id: string) => void; green?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <Labels k={k} />
      <button type="button" onPointerDown={(e) => { e.preventDefault(); onPress(k.id); }}
        className={cn(
          "mt-[1px] flex h-[34px] w-full select-none items-center justify-center rounded-[7px] text-[22px] text-white shadow-[0_3px_0_#000,inset_0_1px_0_rgba(255,255,255,0.18)] active:translate-y-[1px] active:shadow-none",
          green ? "bg-gradient-to-b from-[#9ccf4a] to-[#78b02e] text-[17px]" : "bg-gradient-to-b from-[#5c5f63] to-[#45474a]",
        )}>
        {k.main}
      </button>
    </div>
  );
}
function RoundKey({ id, label, onPress, light }: { id: string; label: React.ReactNode; onPress: (id: string) => void; light?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <div className="flex h-[12px] items-end text-[8.5px] font-semibold leading-none">{label}</div>
      <button type="button" aria-label={id} onPointerDown={(e) => { e.preventDefault(); onPress(id); }}
        className={cn("mt-1 h-[30px] w-[30px] rounded-full shadow-[0_2px_3px_rgba(0,0,0,0.7)] active:translate-y-[1px]",
          light ? "bg-[radial-gradient(circle_at_35%_30%,#f4f5f7,#b9bcc2_70%)]" : "bg-[radial-gradient(circle_at_35%_30%,#d9dbde,#7d8187_72%)]")} />
    </div>
  );
}
function Pad({ onPress }: { onPress: (id: string) => void }) {
  const silver = "bg-[radial-gradient(circle_at_40%_30%,#dcdee1,#8a8e94_75%)] shadow-[0_2px_2px_rgba(0,0,0,0.7)] active:translate-y-[1px]";
  const k = (id: string, cls: string) => <button key={id} type="button" aria-label={id.toLowerCase()} onPointerDown={(e) => { e.preventDefault(); onPress(id); }} className={cn("absolute", silver, cls)} />;
  return (
    <div className="relative mx-auto h-[92px] w-[118px]">
      <div className="absolute left-1/2 top-1/2 h-[64px] w-[96px] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[#141516] shadow-[inset_0_1px_3px_rgba(255,255,255,0.08)]" />
      {k("UP", "left-1/2 top-[2px] h-[30px] w-[26px] -translate-x-1/2 rounded-[10px_10px_6px_6px]")}
      {k("DOWN", "bottom-[2px] left-1/2 h-[30px] w-[26px] -translate-x-1/2 rounded-[6px_6px_10px_10px]")}
      {k("LEFT", "left-[2px] top-1/2 h-[26px] w-[38px] -translate-y-1/2 rounded-[10px_6px_6px_10px]")}
      {k("RIGHT", "right-[2px] top-1/2 h-[26px] w-[38px] -translate-y-1/2 rounded-[6px_10px_10px_6px]")}
    </div>
  );
}

const sq = <span className="inline-block h-[7px] w-[6px] border border-current align-middle" />;
const fsq = <span className="inline-block h-[7px] w-[6px] bg-current align-middle" />;
const FN: K[][] = [
  [
    { id: "FRAC", main: <span className="flex flex-col items-center leading-[6px]">{fsq}<span className="my-[1px] h-[1.5px] w-[10px] bg-current" />{sq}</span>, s: <>{fsq}{sq}/{sq}</> },
    { id: "SQRT", main: <>√{fsq}</>, s: <>∛{fsq}</> },
    { id: "SQ", main: <i className="font-serif">x²</i>, s: <i>x³</i>, b: "DEC" },
    { id: "POW", main: <i className="font-serif">x<sup className="not-italic">{fsq}</sup></i>, s: <>{fsq}√{sq}</>, b: "HEX" },
    { id: "LOG", main: "log", s: <>10<sup>{fsq}</sup></>, b: "BIN" },
    { id: "LN", main: "ln", s: <><i>e</i><sup>{fsq}</sup></>, b: "OCT" },
  ],
  [
    { id: "NEG", main: "(−)", s: "∠", a: "A" },
    { id: "DMS", main: "°′″", s: "FACT", a: "B" },
    { id: "HYP", main: "hyp", s: "Abs", a: "C" },
    { id: "SIN", main: "sin", s: "sin⁻¹", a: "D" },
    { id: "COS", main: "cos", s: "cos⁻¹", a: "E" },
    { id: "TAN", main: "tan", s: "tan⁻¹", a: "F" },
  ],
  [
    { id: "RCL", main: "RCL", s: "STO" },
    { id: "ENG", main: "ENG", s: "←", a: "i" },
    { id: "LP", main: "(", s: "%", a: "X" },
    { id: "RP", main: ")", s: ",", a: "Y" },
    { id: "SD", main: "S⇔D", s: <>a<sup>b</sup>/<sub>c</sub>⇔<sup>d</sup>/<sub>c</sub></> },
    { id: "MPLUS", main: "M+", s: "M−", a: "M" },
  ],
];
const NUM: K[][] = [
  [{ id: "7", main: "7", s: "CONST" }, { id: "8", main: "8", s: "CONV" }, { id: "9", main: "9", s: "CLR" }, { id: "DEL", main: "DEL", s: "INS" }, { id: "AC", main: "AC", s: "OFF" }],
  [{ id: "4", main: "4", s: "MATRIX" }, { id: "5", main: "5", s: "VECTOR" }, { id: "6", main: "6" }, { id: "MUL", main: "×", s: "nPr" }, { id: "DIV", main: "÷", s: "nCr" }],
  [{ id: "1", main: "1", s: "STAT" }, { id: "2", main: "2", s: "CMPLX" }, { id: "3", main: "3", s: "BASE" }, { id: "ADD", main: "+", s: "Pol" }, { id: "SUB", main: "−", s: "Rec" }],
  [{ id: "0", main: "0", s: "Rnd" }, { id: "DOT", main: "•", s: "Ran#", a: "RanInt" }, { id: "EXP10", main: <span className="text-[17px]">×10<sup><i>x</i></sup></span>, s: "π", a: "e" }, { id: "ANS", main: <span className="text-[19px]">Ans</span>, s: "DRG▶" }, { id: "EQ", main: "=" }],
];

const KEYMAP: Record<string, string> = {
  "0": "0", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9", ".": "DOT", "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV",
  "(": "LP", ")": "RP", "^": "POW", Enter: "EQ", "=": "EQ", Backspace: "DEL", Delete: "DEL", Escape: "AC", ArrowLeft: "LEFT", ArrowRight: "RIGHT", ArrowUp: "UP", ArrowDown: "DOWN",
};

export function CasioCalculator({ machine }: { machine?: Casio }) {
  const m = useMemo(() => machine ?? new Casio(), [machine]);
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => m.subscribe(rerender), [m]);
  const root = useRef<HTMLDivElement>(null);
  const press = useMemo(() => (id: string) => m.press(id), [m]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "x" || e.key === "X") { e.preventDefault(); m.press("ALPHA"); m.press("LP"); return; }
      const id = KEYMAP[e.key];
      if (!id) return;
      e.preventDefault();
      m.press(id);
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [m]);

  return (
    <div ref={root} tabIndex={0} className="casio flex h-full flex-col overflow-auto rounded-[14px] bg-[linear-gradient(180deg,#1b1c1e_0%,#0d0e0f_100%)] px-3 pb-3 pt-2.5 outline-none" aria-label="Casio fx-991ES PLUS scientific calculator">
      {/* brand + solar panel */}
      <div className="mb-2 flex items-start justify-between">
        <div className="pl-1">
          <div className="bg-gradient-to-b from-[#f2f2f2] to-[#9c9fa4] bg-clip-text text-[19px] font-black tracking-[0.06em] text-transparent">CASIO</div>
          <div className="text-[10.5px] font-bold leading-tight text-white/90">fx-991ES PLUS</div>
          <div className="text-[8.5px] font-bold italic tracking-[0.08em] text-white/85">NATURAL-V.P.A.M.</div>
        </div>
        <div className="flex flex-col items-end">
          <div className="h-[30px] w-[118px] rounded-[2px] bg-gradient-to-br from-[#2b2018] to-[#120d0a] shadow-[inset_0_0_0_1px_#3a3a3a]" />
          <div className="mt-0.5 text-[8px] font-semibold text-white/45">2nd edition</div>
        </div>
      </div>
      <Lcd m={m} />

      {/* SHIFT ALPHA [pad] MODE ON / CALC ∫ [pad] x⁻¹ log■□ */}
      <div className="mt-2 grid grid-cols-[1fr_1fr_1.45fr_1fr_1fr] items-start gap-x-2">
        <div className="col-span-2 grid grid-cols-2 gap-x-2">
          <RoundKey id="SHIFT" label={<span style={{ color: GOLD }}>SHIFT</span>} onPress={press} />
          <RoundKey id="ALPHA" label={<span style={{ color: RED }}>ALPHA</span>} onPress={press} />
          <FnKey k={{ id: "CALC", main: "CALC", s: "SOLVE", a: "=" }} onPress={press} />
          <FnKey k={{ id: "INT", main: <>∫<sub className="text-[8px]">{sq}</sub>{fsq}</>, s: <>d/dx{fsq}</>, a: ":" }} onPress={press} />
        </div>
        <div className="row-span-1 pt-1"><Pad onPress={press} /></div>
        <div className="col-span-2 grid grid-cols-2 gap-x-2">
          <RoundKey id="MODE" label={<span className="text-white/90">MODE <span style={{ color: GOLD }}>SETUP</span></span>} onPress={press} />
          <RoundKey id="ON" label="" onPress={press} light />
          <FnKey k={{ id: "INV", main: <i className="font-serif">x⁻¹</i>, s: <i>x!</i> }} onPress={press} />
          <FnKey k={{ id: "LOGAB", main: <>log<sub className="text-[8px]">{fsq}</sub>{sq}</>, s: "Σ" }} onPress={press} />
        </div>
      </div>

      <div className="mt-1 grid grid-cols-6 gap-x-2 gap-y-0.5">
        {FN.flat().map((k) => <FnKey key={k.id} k={k} onPress={press} />)}
      </div>
      <div className="mt-2 grid grid-cols-5 gap-x-2.5 gap-y-1">
        {NUM.flat().map((k) => <Fragment key={k.id}><NumKey k={k} onPress={press} green={k.id === "DEL" || k.id === "AC"} /></Fragment>)}
      </div>
    </div>
  );
}

export { Casio, cellStr, STAT_LABEL };
