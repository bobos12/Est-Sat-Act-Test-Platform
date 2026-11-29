"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analyze, COLORS, pretty, type ExprRow, type FolderRow, type ImageRow, type Row, type TableRow } from "./engine";
import { Graph, GraphButton, type View } from "./graph";
import { fmt } from "./math";

/* ------------------------------------------------------------------ */
/* MathLive field (loaded on demand, client only)                      */
/* ------------------------------------------------------------------ */
type MF = HTMLElement & {
  value: string;
  setValue(v: string, o?: { silenceNotifications?: boolean }): void;
  insert(s: string, o?: Record<string, unknown>): boolean;
  executeCommand(c: unknown): boolean;
  focus(): void;
  hasFocus(): boolean;
  smartFence: boolean;
  smartSuperscript: boolean;
  inlineShortcuts: Record<string, string>;
  mathVirtualKeyboardPolicy: string;
  menuItems: unknown[];
  scriptDepth: unknown;
  removeExtraneousParentheses: boolean;
};
type MFCtor = { new (): MF; fontsDirectory: string | null; soundsDirectory: string | null };

const SHORTCUTS: Record<string, string> = {
  pi: "\\pi", theta: "\\theta", sqrt: "\\sqrt{#?}", cbrt: "\\sqrt[3]{#?}", nthroot: "\\sqrt[#?]{#?}",
  sin: "\\sin", cos: "\\cos", tan: "\\tan", sec: "\\sec", csc: "\\csc", cot: "\\cot",
  arcsin: "\\arcsin", arccos: "\\arccos", arctan: "\\arctan", ln: "\\ln", log: "\\log", exp: "\\exp",
  abs: "\\operatorname{abs}", floor: "\\operatorname{floor}", ceil: "\\operatorname{ceil}", round: "\\operatorname{round}",
  mean: "\\operatorname{mean}", median: "\\operatorname{median}", stdev: "\\operatorname{stdev}", total: "\\operatorname{total}",
  min: "\\min", max: "\\max", mod: "\\operatorname{mod}", lcm: "\\operatorname{lcm}", gcd: "\\gcd",
  "<=": "\\le", ">=": "\\ge", "*": "\\cdot", "~": "\\sim",
};

let mfPromise: Promise<MFCtor> | null = null;
function loadMathLive() {
  mfPromise ??= import("mathlive").then((m) => {
    const C = m.MathfieldElement as unknown as MFCtor;
    C.fontsDirectory = "/mathlive/fonts";
    C.soundsDirectory = null;
    return C;
  });
  return mfPromise;
}

let activeField: MF | null = null;

type Atom = { type?: string; parentBranch?: string; parent?: unknown };
/** Like Desmos: typing an operator at the end of a non-empty exponent or subscript leaves it first. */
function exitExponent(f: MF) {
  try {
    const model = (f as unknown as { _mathfield?: { model?: { at(i: number): Atom | undefined } } })._mathfield?.model;
    const pos = (f as unknown as { position: number }).position;
    const here = model?.at(pos);
    if (!here || (here.parentBranch !== "superscript" && here.parentBranch !== "subscript") || here.type === "first") return;
    const next = model?.at(pos + 1);
    if (next && next.parentBranch === here.parentBranch && next.parent === here.parent) return;
    f.executeCommand("moveAfterParent");
  } catch {
    /* internal API changed: keep MathLive's default */
  }
}

function MathInput({
  value,
  onChange,
  onEnter,
  onBackspaceEmpty,
  onFocus,
  onBlur,
  autoFocus,
  className,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  onBackspaceEmpty?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  className?: string;
  placeholder?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const mf = useRef<MF | null>(null);
  const cbs = useRef({ onChange, onEnter, onBackspaceEmpty, onFocus, onBlur });
  useEffect(() => {
    cbs.current = { onChange, onEnter, onBackspaceEmpty, onFocus, onBlur };
  });
  const initial = useRef(value);

  useEffect(() => {
    let dead = false;
    loadMathLive().then((C) => {
      if (dead || !host.current) return;
      const f = new C();
      f.setAttribute("math-virtual-keyboard-policy", "manual");
      if (placeholder) f.setAttribute("placeholder", placeholder);
      f.className = "calc-mf";
      host.current.appendChild(f);
      f.smartFence = true;
      f.smartSuperscript = false;
      f.removeExtraneousParentheses = false;
      f.inlineShortcuts = SHORTCUTS;
      f.mathVirtualKeyboardPolicy = "manual";
      try { f.menuItems = []; } catch { /* older versions */ }
      f.setValue(initial.current, { silenceNotifications: true });
      f.addEventListener("input", () => cbs.current.onChange(f.value));
      f.addEventListener("focus", () => { activeField = f; cbs.current.onFocus?.(); });
      f.addEventListener("blur", () => cbs.current.onBlur?.());
      f.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); cbs.current.onEnter?.(); }
        else if (e.key === "Backspace" && f.value === "") { e.preventDefault(); cbs.current.onBackspaceEmpty?.(); }
        else if ("+-=<>~*/{".includes(e.key) && e.key.length === 1) exitExponent(f);
      }, { capture: true });
      mf.current = f;
      if (autoFocus) requestAnimationFrame(() => f.focus());
    });
    return () => {
      dead = true;
      if (mf.current && activeField === mf.current) activeField = null;
      mf.current?.remove();
      mf.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- created once per row
  }, []);

  useEffect(() => {
    const f = mf.current;
    if (f && f.value !== value) f.setValue(value, { silenceNotifications: true });
  }, [value]);

  useEffect(() => {
    if (autoFocus) mf.current?.focus();
  }, [autoFocus]);

  return <div ref={host} className={className} />;
}

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */
type CalcState = { rows: Row[]; view: View | null; degrees: boolean; grid: boolean; colorIdx: number };
let uidN = 0;
const uid = () => `r${++uidN}${Math.random().toString(36).slice(2, 7)}`;
const blank = (color: string): ExprRow => ({ id: uid(), kind: "expr", latex: "", color, hidden: false });
const isBlank = (r: Row) => r.kind === "expr" && r.latex.trim() === "";

function withTrailingBlank(s: CalcState): CalcState {
  const last = s.rows[s.rows.length - 1];
  if (last && isBlank(last)) return s;
  return { ...s, rows: [...s.rows, blank(COLORS[s.colorIdx % COLORS.length])] };
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */
export function GraphingCalculator({ storageKey }: { storageKey: string }) {
  const [state, setStateRaw] = useState<CalcState>(() => ({ rows: [{ id: "first", kind: "expr", latex: "", color: COLORS[0], hidden: false }], view: null, degrees: false, grid: true, colorIdx: 0 }));
  const [loaded, setLoaded] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [keypad, setKeypad] = useState<"none" | "main" | "abc" | "func">("none");
  const [listOpen, setListOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [graphSize, setGraphSize] = useState({ w: 0, h: 0 });
  const graphWrap = useRef<HTMLDivElement>(null);
  const past = useRef<CalcState[]>([]);
  const future = useRef<CalcState[]>([]);
  const lastPush = useRef(0);
  const [counts, setCounts] = useState({ u: 0, r: 0 });
  const stateRef = useRef(state);
  const syncCounts = () => setCounts({ u: past.current.length, r: future.current.length });

  // restore
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const s = withTrailingBlank(JSON.parse(raw));
        stateRef.current = s;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage after mount
        setStateRaw(s);
      }
    } catch { /* ignore */ }
    setLoaded(true);
  }, [storageKey]);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(storageKey, JSON.stringify({ ...state, rows: state.rows.filter((r) => !isBlank(r)) })); } catch { /* ignore */ }
    }, 300);
    return () => clearTimeout(t);
  }, [state, loaded, storageKey]);

  const setState = useCallback((fn: (s: CalcState) => CalcState, history = true) => {
    const s = stateRef.current;
    const next = withTrailingBlank(fn(s));
    if (history) {
      const now = Date.now();
      if (now - lastPush.current > 700) {
        past.current.push(s);
        if (past.current.length > 100) past.current.shift();
        future.current = [];
      }
      lastPush.current = now;
      setCounts({ u: past.current.length, r: 0 });
    }
    stateRef.current = next;
    setStateRaw(next);
  }, []);
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(stateRef.current);
    stateRef.current = prev;
    setStateRaw(prev);
    lastPush.current = 0;
    syncCounts();
  };
  const redo = () => {
    const nx = future.current.pop();
    if (!nx) return;
    past.current.push(stateRef.current);
    stateRef.current = nx;
    setStateRaw(nx);
    lastPush.current = 0;
    syncCounts();
  };

  // graph size → home view (x from −10 to 10 across the width)
  useEffect(() => {
    const el = graphWrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setGraphSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const homeView = useMemo<View>(() => ({ cx: 0, cy: 0, ppu: Math.max(graphSize.w, 200) / 20 }), [graphSize.w]);
  const view = state.view ?? homeView;
  const setView = useCallback((v: View) => setState((s) => ({ ...s, view: v }), false), [setState]);

  const { info, plots } = useMemo(() => analyze(state.rows, state.degrees), [state.rows, state.degrees]);
  const dataKey = useMemo(() => state.rows.map((r) => (r.kind === "expr" ? r.latex : r.kind === "table" ? JSON.stringify(r.cells) : r.id)).join("|"), [state.rows]);

  // ---------- row operations ----------
  const updateRow = (id: string, patch: Record<string, unknown>) =>
    setState((s) => ({ ...s, rows: s.rows.map((r) => (r.id === id ? ({ ...r, ...patch } as Row) : r)) }));
  const setLatex = (id: string, latex: string) =>
    setState((s) => {
      const idx = s.rows.findIndex((r) => r.id === id);
      const wasBlank = idx >= 0 && isBlank(s.rows[idx]);
      const fresh = wasBlank && !!latex;
      const rows = s.rows.map((r) => (r.id === id ? { ...(r as ExprRow), latex, ...(fresh ? { color: COLORS[s.colorIdx % COLORS.length] } : {}) } : r));
      return { ...s, rows, colorIdx: fresh ? s.colorIdx + 1 : s.colorIdx };
    });
  const insertAfter = (id: string | null, row: Row) => {
    setState((s) => {
      const idx = id ? s.rows.findIndex((r) => r.id === id) : s.rows.length - 1;
      const rows = [...s.rows];
      rows.splice(idx + 1, 0, row);
      return { ...s, rows, colorIdx: isBlank(row) ? s.colorIdx : s.colorIdx + 1 };
    });
    setFocusId(row.id);
  };
  const removeRow = (id: string, focusPrev = false) => {
    const idx = state.rows.findIndex((r) => r.id === id);
    if (focusPrev && idx > 0) setFocusId(state.rows[idx - 1].id);
    setState((s) => ({ ...s, rows: s.rows.filter((r) => r.id !== id).map((r) => (r.folderId === id ? { ...r, folderId: undefined } : r)) }));
  };
  /** Insert a new item after the focused row (inside its folder), or at the end of the list. */
  const addItem = (row: Row) => {
    const f = state.rows.find((r) => r.id === focusId) ?? state.rows.find((r) => r.id === selected);
    const anchor = f && !isBlank(f) ? f : state.rows.length > 1 ? state.rows[state.rows.length - 2] : null;
    if (anchor && row.kind !== "folder") row.folderId = anchor.kind === "folder" ? anchor.id : anchor.folderId;
    let afterId = anchor?.id ?? null;
    if (anchor?.kind === "folder") {
      const kids = state.rows.filter((r) => r.folderId === anchor.id);
      if (kids.length) afterId = kids[kids.length - 1].id;
    }
    if (!anchor) {
      setState((s) => ({ ...s, rows: [row, ...s.rows], colorIdx: s.colorIdx + 1 }));
      setFocusId(row.id);
    } else insertAfter(afterId, row);
  };
  const imageInput = useRef<HTMLInputElement>(null);
  const onImageFile = async (file: File) => {
    const url = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(file); });
    const im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = url; });
    const max = 1000;
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(im.naturalWidth * k));
    cv.height = Math.max(1, Math.round(im.naturalHeight * k));
    cv.getContext("2d")!.drawImage(im, 0, 0, cv.width, cv.height);
    const src = file.type === "image/png" ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", 0.85);
    const w = 10;
    const row: ImageRow = { id: uid(), kind: "image", name: file.name.replace(/\.[^.]+$/, ""), src, cx: view.cx, cy: view.cy, w, h: (w * cv.height) / cv.width, opacity: 1, hidden: false };
    addItem(row);
  };

  // ---------- drag to reorder (from the row gutter) ----------
  const listRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; y: number; before: string | null; out: boolean } | null>(null);
  const startDrag = (id: string) => (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button") || e.button !== 0) return;
    const y0 = e.clientY;
    let active = false;
    let cur: { id: string; y: number; before: string | null; out: boolean } | null = null;
    const move = (ev: PointerEvent) => {
      if (!active && Math.abs(ev.clientY - y0) < 6) return;
      active = true;
      const els = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
      let before: string | null = null;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) { before = el.dataset.row!; break; }
      }
      const lx = listRef.current?.getBoundingClientRect().left ?? 0;
      cur = { id, y: ev.clientY, before, out: ev.clientX - lx < 24 };
      setDrag(cur);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.userSelect = "";
      if (active && cur) moveRow(cur.id, cur.before, cur.out);
      setDrag(null);
    };
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const moveRow = (id: string, beforeId: string | null, out: boolean) =>
    setState((s) => {
      const moving = s.rows.find((r) => r.id === id);
      if (!moving || beforeId === id) return s;
      const block = s.rows.filter((r) => r.id === id || (moving.kind === "folder" && r.folderId === id));
      if (beforeId && block.some((r) => r.id === beforeId)) return s;
      const rest = s.rows.filter((r) => !block.includes(r));
      const trailing = rest[rest.length - 1];
      let at = beforeId ? rest.findIndex((r) => r.id === beforeId) : rest.length;
      if (at < 0 || (trailing && isBlank(trailing) && at > rest.length - 1)) at = rest.length - 1;
      const prev = rest[at - 1];
      let folderId: string | undefined;
      if (moving.kind !== "folder" && !out && prev) folderId = prev.kind === "folder" ? prev.id : prev.folderId;
      const placed = block.map((r) => (r.id === id ? { ...r, folderId } : r));
      return { ...s, rows: [...rest.slice(0, at), ...placed, ...rest.slice(at)] };
    });
  const nextColor = () => COLORS[state.colorIdx % COLORS.length];
  const addSliders = (afterId: string, names: string[]) =>
    setState((s) => {
      const idx = s.rows.findIndex((r) => r.id === afterId);
      const rows = [...s.rows];
      const add = names.map((n, i) => ({ ...blank(COLORS[(s.colorIdx + i) % COLORS.length]), latex: `${latexName(n)}=1` }));
      rows.splice(idx, 0, ...add);
      return { ...s, rows, colorIdx: s.colorIdx + names.length };
    });
  const clearAll = () => setState((s) => ({ ...s, rows: [], colorIdx: 0 }));

  // slider animation
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setState((s) => ({
        ...s,
        rows: s.rows.map((r) => {
          if (r.id !== playing || r.kind !== "expr") return r;
          const m = r.latex.match(/^(.*?=)\s*(-?[0-9.]+)$/);
          if (!m) return r;
          const sl = r.slider ?? { min: -10, max: 10, step: 0.1 };
          let v = parseFloat(m[2]) + (sl.step || (sl.max - sl.min) / 100);
          if (v > sl.max) v = sl.min;
          return { ...r, latex: `${m[1]}${roundStep(v, sl.step)}` };
        }),
      }), false);
    }, 60);
    return () => clearInterval(t);
  }, [playing, setState]);

  // ---------- keypad ----------
  const press = (cmd: Key) => {
    const f = activeField;
    if (!f) return;
    if (cmd.t === "insert") f.insert(cmd.v, { format: "latex", selectionMode: "placeholder", focus: true });
    else if (cmd.t === "cmd") f.executeCommand(cmd.v);
    else if (cmd.t === "enter") f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    f.focus();
  };


  return (
    <div className="calc-root relative flex h-full w-full flex-col overflow-hidden bg-white text-[#1a1a1a]" style={{ fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif' }}>
      <style>{`
        .calc-mf { display:block; width:100%; border:0; outline:0; background:transparent; font-size:19px; padding:10px 6px 10px 2px; min-height:46px; --caret-color:#2f72dc; --selection-background-color:#b5d0f7; --contains-highlight-background-color:transparent; --placeholder-color:#bbb; --smart-fence-color:#999; }
        .calc-mf:focus-within { outline:none; }
        .calc-mf::part(virtual-keyboard-toggle), .calc-mf::part(menu-toggle) { display:none; }
        .calc-mf::part(content) { padding:0; }
        .calc-mf.calc-small { font-size:16px; min-height:34px; padding:6px 4px; }
      `}</style>
      <div className="relative flex min-h-0 flex-1">
        {/* ------------- expression list ------------- */}
        {listOpen ? (
          <div className="relative z-10 flex h-full w-[42%] min-w-[210px] max-w-[400px] shrink-0 flex-col border-r border-[#d4d4d4] bg-white shadow-[2px_0_4px_rgba(0,0,0,0.06)]">
            <div className="flex h-10 shrink-0 items-center gap-0.5 border-b border-[#d4d4d4] bg-[#f4f4f4] px-1.5">
              <div className="relative">
                <IconBtn label="Add item" onClick={() => setAddOpen((o) => !o)}><path d="M12 5v14M5 12h14" /></IconBtn>
                {addOpen ? (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setAddOpen(false)} />
                    <div className="absolute left-0 top-9 z-30 w-44 overflow-hidden rounded-md border border-[#d4d4d4] bg-white py-1 shadow-lg">
                      <MenuItem
                        onClick={() => {
                          setAddOpen(false);
                          const target = state.rows[state.rows.length - 1];
                          if (target && isBlank(target)) setFocusId(target.id);
                          else insertAfter(null, blank(nextColor()));
                        }}
                        icon={<text x="4" y="17" fontSize="14" fontStyle="italic" fill="currentColor" stroke="none">x</text>}
                      >
                        expression
                      </MenuItem>
                      <MenuItem
                        onClick={() => {
                          setAddOpen(false);
                          const n = state.rows.filter((r) => r.kind === "table").length + 1;
                          const t: TableRow = { id: uid(), kind: "table", color: nextColor(), hidden: false, headers: [`x_${n}`, `y_${n}`], cells: [["", ""]] };
                          addItem(t);
                        }}
                        icon={<><rect x="4" y="4" width="16" height="16" rx="1" /><path d="M4 10h16M12 4v16" /></>}
                      >
                        table
                      </MenuItem>
                      {/* Bluebook disables notes, folders and images. */}
                    </div>
                  </>
                ) : null}
              </div>
              <IconBtn label="Undo" onClick={undo} disabled={!counts.u}><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 010 11H11" /></IconBtn>
              <IconBtn label="Redo" onClick={redo} disabled={!counts.r}><path d="M15 14l5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 000 11H13" /></IconBtn>
              <div className="ml-auto flex items-center">
                <IconBtn label="Delete all" onClick={clearAll} disabled={state.rows.length <= 1}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></IconBtn>
                <IconBtn label="Hide expression list" onClick={() => setListOpen(false)}><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" /></IconBtn>
              </div>
            </div>
            <input
              ref={imageInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImageFile(f); e.target.value = ""; }}
            />
            <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
              {state.rows.map((r, i) => {
                const parent = r.folderId ? (state.rows.find((q) => q.id === r.folderId) as FolderRow | undefined) : undefined;
                if (parent?.collapsed) return null;
                const inf = info[r.id] ?? {};
                const isFocused = focusId === r.id;
                const isSel = selected === r.id || isFocused;
                const last = i === state.rows.length - 1;
                return (
                  <div
                    key={r.id}
                    data-row={r.id}
                    className={`group relative flex border-b border-[#e2e2e2] ${last && !isFocused ? "opacity-50" : ""} ${drag?.id === r.id ? "opacity-40" : ""} ${parent ? "ml-4 border-l border-l-[#d4d4d4]" : ""}`}
                    onPointerDown={() => setSelected(r.id)}
                  >
                    {drag && drag.before === r.id && drag.id !== r.id ? <span className={`absolute -top-px right-0 z-20 h-[3px] bg-[#2f72dc] ${drag.out ? "left-0" : "left-4"}`} /> : null}
                    {isSel ? <span className="absolute inset-y-0 left-0 z-10 w-[3px] bg-[#2f72dc]" /> : null}
                    {/* gutter */}
                    <div onPointerDown={last ? undefined : startDrag(r.id)} className={`flex w-[46px] shrink-0 flex-col items-center pt-1 ${last ? "" : "cursor-grab"} ${isSel ? "bg-[#2f72dc]/10" : "bg-[#f4f4f4]"}`}>
                      <span className="self-start pl-1.5 text-[11px] leading-none text-[#888]">{i + 1}</span>
                      {inf.error ? (
                        <span title={inf.error} className="mt-1.5 flex h-[22px] w-[22px] items-center justify-center text-[#e7a33e]">
                          <svg width="20" height="20" viewBox="0 0 24 24"><path d="M12 3L2 20h20L12 3z" fill="#f4bf4f" stroke="#d99a1f" strokeWidth="1" /><path d="M12 9v5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /><circle cx="12" cy="17" r="1.3" fill="#fff" /></svg>
                        </span>
                      ) : r.kind === "folder" ? (
                        <button type="button" aria-label={r.hidden ? "Show folder" : "Hide folder"} onClick={() => updateRow(r.id, { hidden: !r.hidden })} className={`mt-1 flex h-[26px] w-[26px] items-center justify-center ${r.hidden ? "text-[#bbb]" : "text-[#555]"}`}>
                          <svg width="22" height="22" viewBox="0 0 24 24" fill={r.hidden ? "none" : "currentColor"} stroke="currentColor" strokeWidth="1.6"><path d="M3 7a1 1 0 011-1h5l2 2h9a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1z" /></svg>
                        </button>
                      ) : r.kind === "image" ? (
                        <button type="button" aria-label={r.hidden ? "Show" : "Hide"} onClick={() => updateRow(r.id, { hidden: !r.hidden })} className={`mt-1 flex h-[26px] w-[26px] items-center justify-center ${r.hidden ? "text-[#bbb]" : "text-[#555]"}`}>
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="1" fill={r.hidden ? "none" : "#e6e6e6"} /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-8 8" /></svg>
                        </button>
                      ) : (r.kind === "expr" || r.kind === "table") && !isBlank(r) && (plots.some((p) => p.rowId === r.id) || r.hidden) ? (
                        <button
                          type="button"
                          aria-label={r.hidden ? "Show" : "Hide"}
                          onClick={() => updateRow(r.id, { hidden: !r.hidden })}
                          className="mt-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full border-2"
                          style={{ borderColor: r.color, background: r.hidden || parent?.hidden ? "#fff" : r.color }}
                        >
                          {r.kind === "table" && !r.hidden ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
                        </button>
                      ) : null}
                    </div>
                    {/* body */}
                    <div className="min-w-0 flex-1">
                      {r.kind === "expr" ? (
                        <MathInput
                          value={r.latex}
                          onChange={(v) => setLatex(r.id, v)}
                          onFocus={() => { setFocusId(r.id); setSelected(r.id); }}
                          onBlur={() => setFocusId((f) => (f === r.id ? null : f))}
                          onEnter={() => {
                            if (last) return;
                            const nx = state.rows[i + 1];
                            if (nx && isBlank(nx)) setFocusId(nx.id);
                            else insertAfter(r.id, blank(nextColor()));
                          }}
                          onBackspaceEmpty={() => { if (!last) removeRow(r.id, true); }}
                          autoFocus={focusId === r.id}
                        />
                      ) : r.kind === "table" ? (
                        <TableEditor row={r} onChange={(patch) => updateRow(r.id, patch)} onFocus={() => { setFocusId(r.id); setSelected(r.id); }} />
                      ) : r.kind === "note" ? (
                        <AutoText
                          value={r.text}
                          autoFocus={focusId === r.id}
                          placeholder="note"
                          onChange={(text) => updateRow(r.id, { text })}
                          onFocus={() => { setFocusId(r.id); setSelected(r.id); }}
                          className="block w-full resize-none bg-transparent px-1 py-3 pr-8 text-[15px] leading-snug text-[#333] outline-none placeholder:text-[#bbb]"
                        />
                      ) : r.kind === "folder" ? (
                        <div className="flex items-center gap-1 py-2 pr-8">
                          <button type="button" aria-label={r.collapsed ? "Expand folder" : "Collapse folder"} onClick={() => updateRow(r.id, { collapsed: !r.collapsed })} className="flex h-7 w-6 items-center justify-center text-[#666] hover:text-[#222]">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d={r.collapsed ? "M8 5l10 7-10 7z" : "M5 8l7 10 7-10z"} /></svg>
                          </button>
                          <input
                            value={r.title}
                            autoFocus={focusId === r.id}
                            placeholder="Untitled folder"
                            onChange={(e) => updateRow(r.id, { title: e.target.value })}
                            onFocus={() => { setFocusId(r.id); setSelected(r.id); }}
                            className="min-w-0 flex-1 bg-transparent py-1 text-[15px] font-semibold text-[#333] outline-none placeholder:font-normal placeholder:text-[#999]"
                          />
                        </div>
                      ) : (
                        <ImageEditor row={r} onChange={(patch) => updateRow(r.id, patch)} onFocus={() => { setFocusId(r.id); setSelected(r.id); }} />
                      )}
                      {/* evaluation / slider / regression / add-slider */}
                      {inf.value != null && r.kind === "expr" ? (
                        <div className="flex justify-end px-2 pb-2">
                          <span className="rounded-[4px] bg-[#f0f0f0] px-2 py-0.5 text-[15px] text-[#333]" style={{ fontFamily: "KaTeX_Main, 'Times New Roman', serif" }}>= {inf.value}</span>
                        </div>
                      ) : null}
                      {inf.slider && r.kind === "expr" ? (
                        <Slider
                          row={r}
                          value={inf.slider.value}
                          playing={playing === r.id}
                          onPlay={() => setPlaying((p) => (p === r.id ? null : r.id))}
                          onValue={(v) => {
                            const m = r.latex.match(/^(.*?=)/);
                            if (m) setState((s) => ({ ...s, rows: s.rows.map((q) => (q.id === r.id ? { ...(q as ExprRow), latex: `${m[1]}${v}` } : q)) }));
                          }}
                          onRange={(sl) => updateRow(r.id, { slider: sl })}
                        />
                      ) : null}
                      {inf.missing?.length ? (
                        <div className="flex flex-wrap items-center gap-1.5 px-2 pb-2 text-[13px] text-[#666]">
                          add slider:
                          {inf.missing.map((m) => (
                            <button key={m} type="button" onClick={() => addSliders(r.id, [m])} className="rounded-[4px] border border-[#ccc] bg-white px-2 py-0.5 italic text-[#333] hover:bg-[#f2f2f2]" style={{ fontFamily: "KaTeX_Main, serif" }}>
                              {pretty(m)}
                            </button>
                          ))}
                          {inf.missing.length > 1 ? (
                            <button type="button" onClick={() => addSliders(r.id, inf.missing!)} className="rounded-[4px] border border-[#ccc] bg-white px-2 py-0.5 text-[#333] hover:bg-[#f2f2f2]">all</button>
                          ) : null}
                        </div>
                      ) : null}
                      {inf.regression ? (
                        <div className="space-y-1 px-2 pb-2 text-[13px]">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#888]">Statistics</p>
                          <p style={{ fontFamily: "KaTeX_Main, serif" }}><i>R</i><sup>2</sup> = {fmt(inf.regression.r2, 6)}</p>
                          <p className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-[#888]">Parameters</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ fontFamily: "KaTeX_Main, serif" }}>
                            {inf.regression.params.map((p) => (
                              <span key={p.name}><i>{pretty(p.name)}</i> = {fmt(p.value, 6)}</span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                    {!last ? (
                      <button
                        type="button"
                        aria-label="Delete"
                        onClick={() => removeRow(r.id)}
                        className={`absolute right-1 top-2.5 flex h-6 w-6 items-center justify-center rounded text-[#999] hover:bg-[#eee] hover:text-[#333] ${isFocused ? "" : "opacity-0 group-hover:opacity-100"}`}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="flex h-9 shrink-0 items-center border-t border-[#d4d4d4] bg-[#f4f4f4] px-1.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setKeypad((k) => (k === "none" ? "main" : "none"))}
                aria-label={keypad === "none" ? "Show keypad" : "Hide keypad"}
                className={`flex h-7 items-center gap-1 rounded px-2 text-[#555] hover:bg-[#e6e6e6] ${keypad !== "none" ? "bg-[#e0e0e0]" : ""}`}
              >
                <svg width="22" height="16" viewBox="0 0 30 20" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="1" y="1" width="28" height="18" rx="2" /><path d="M5 6h2M10 6h2M15 6h2M20 6h2M25 6h0M5 10h2M10 10h2M15 10h2M20 10h2M8 14h14" strokeLinecap="round" /></svg>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d={keypad === "none" ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg>
              </button>
            </div>
          </div>
        ) : null}

        {/* ------------- graph ------------- */}
        <div ref={graphWrap} className="relative min-w-0 flex-1">
          <Graph
            plots={plots}
            view={view}
            onView={setView}
            homeView={homeView}
            selected={selected}
            onSelect={setSelected}
            showGrid={state.grid}
            dataKey={dataKey}
            onImageMove={(id, cx, cy) => updateRow(id, { cx: +cx.toFixed(3), cy: +cy.toFixed(3) })}
          />
          {!listOpen ? (
            <div className="absolute left-2 top-2">
              <GraphButton label="Show expression list" onClick={() => setListOpen(true)}><path d="M13 17l5-5-5-5M6 17l5-5-5-5" /></GraphButton>
            </div>
          ) : null}
          <div className="absolute right-[50px] top-2">
            <GraphButton label="Graph settings" onClick={() => setSettingsOpen((o) => !o)} active={settingsOpen}>
              <path d="M14.7 6.3a4 4 0 00-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 005.2-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6z" />
            </GraphButton>
            {settingsOpen ? (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setSettingsOpen(false)} />
                <div className="absolute right-0 top-10 z-30 w-56 rounded-md border border-[#d4d4d4] bg-white p-3 text-sm shadow-lg">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={state.grid} onChange={(e) => setState((s) => ({ ...s, grid: e.target.checked }), false)} />
                    Grid
                  </label>
                  <div className="mt-3 flex overflow-hidden rounded border border-[#ccc] text-[13px]">
                    {[{ l: "Radians", d: false }, { l: "Degrees", d: true }].map((o) => (
                      <button
                        key={o.l}
                        type="button"
                        onClick={() => setState((s) => ({ ...s, degrees: o.d }), false)}
                        className={`flex-1 py-1.5 ${state.degrees === o.d ? "bg-[#2f72dc] text-white" : "bg-white hover:bg-[#f2f2f2]"}`}
                      >
                        {o.l}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* ------------- keypad ------------- */}
      {keypad !== "none" ? <Keypad tab={keypad} setTab={setKeypad} press={press} /> : null}
    </div>
  );
}

function latexName(n: string) {
  const [b, s] = n.split("_");
  if (b === "theta") return "\\theta";
  return s ? `${b}_{${s}}` : b;
}
function roundStep(v: number, step: number) {
  const d = Math.max(0, -Math.floor(Math.log10(step || 0.1)));
  return parseFloat(v.toFixed(Math.min(10, d + 1)));
}

/* ------------------------------------------------------------------ */
function IconBtn({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center rounded text-[#555] hover:bg-[#e2e2e2] disabled:opacity-35 disabled:hover:bg-transparent"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}
function MenuItem({ onClick, icon, children }: { onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-3 py-2 text-left text-[14px] hover:bg-[#f0f0f0]">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-[#555]">{icon}</svg>
      {children}
    </button>
  );
}

function Slider({ row, value, onValue, onRange, playing, onPlay }: { row: ExprRow; value: number; onValue: (v: number) => void; onRange: (s: { min: number; max: number; step: number }) => void; playing: boolean; onPlay: () => void }) {
  const sl = row.slider ?? { min: Math.min(-10, value), max: Math.max(10, value), step: 0 };
  const step = sl.step || (sl.max - sl.min) / 200;
  return (
    <div className="flex items-center gap-2 px-2 pb-2.5">
      <button type="button" onClick={onPlay} aria-label={playing ? "Pause" : "Play"} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#bbb] text-[#555] hover:bg-[#f0f0f0]">
        {playing ? <svg width="10" height="10" viewBox="0 0 10 10"><rect x="1" y="1" width="3" height="8" fill="currentColor" /><rect x="6" y="1" width="3" height="8" fill="currentColor" /></svg> : <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 1l7 4-7 4z" fill="currentColor" /></svg>}
      </button>
      <NumEdit value={sl.min} onChange={(min) => onRange({ ...sl, min })} />
      <input
        type="range"
        min={sl.min}
        max={sl.max}
        step={step}
        value={Math.min(Math.max(value, sl.min), sl.max)}
        onChange={(e) => onValue(roundStep(parseFloat(e.target.value), sl.step || (sl.max - sl.min) / 100))}
        className="calc-range h-1 min-w-0 flex-1 cursor-pointer"
        style={{ accentColor: row.color }}
        aria-label="Slider"
      />
      <NumEdit value={sl.max} onChange={(max) => onRange({ ...sl, max })} />
    </div>
  );
}
function NumEdit({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  const [editing, setEditing] = useState(false);
  if (!editing)
    return (
      <button type="button" onClick={() => { setText(String(value)); setEditing(true); }} className="shrink-0 rounded px-1 text-[12px] text-[#666] hover:bg-[#f0f0f0]">
        {fmt(value, 6)}
      </button>
    );
  return (
    <input
      autoFocus
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => { const v = parseFloat(text.replace("−", "-")); if (isFinite(v)) onChange(v); setEditing(false); }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className="w-12 shrink-0 rounded border border-[#2f72dc] px-1 text-[12px] outline-none"
    />
  );
}

function AutoText({ value, onChange, onFocus, className, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; onFocus: () => void; className?: string; placeholder?: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} autoFocus={autoFocus} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} onFocus={onFocus} className={className} />;
}

function ImageEditor({ row, onChange, onFocus }: { row: ImageRow; onChange: (p: Partial<ImageRow>) => void; onFocus: () => void }) {
  const field = (label: string, key: "cx" | "cy" | "w" | "h") => (
    <label className="flex items-center gap-1 text-[12px] text-[#666]">
      <span className="w-[46px] shrink-0">{label}</span>
      <input
        type="number"
        step="any"
        value={row[key]}
        onFocus={onFocus}
        onChange={(e) => { const v = parseFloat(e.target.value); if (isFinite(v)) onChange({ [key]: key === "w" || key === "h" ? Math.max(0.001, v) : v }); }}
        className="w-full min-w-0 rounded border border-[#ddd] px-1.5 py-0.5 text-[13px] text-[#222] outline-none focus:border-[#2f72dc]"
      />
    </label>
  );
  return (
    <div className="space-y-2 py-2.5 pr-8" onFocus={onFocus}>
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- user-supplied data URL */}
        <img src={row.src} alt="" className="h-10 w-14 shrink-0 rounded border border-[#ddd] object-cover" />
        <input value={row.name} onChange={(e) => onChange({ name: e.target.value })} onFocus={onFocus} className="min-w-0 flex-1 bg-transparent text-[14px] text-[#333] outline-none" />
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
        {field("center x", "cx")}
        {field("center y", "cy")}
        {field("width", "w")}
        {field("height", "h")}
      </div>
      <label className="flex items-center gap-2 text-[12px] text-[#666]">
        opacity
        <input type="range" min={0} max={1} step={0.01} value={row.opacity} onChange={(e) => onChange({ opacity: parseFloat(e.target.value) })} className="min-w-0 flex-1" />
        <span className="w-8 text-right">{Math.round(row.opacity * 100)}%</span>
      </label>
    </div>
  );
}

function TableEditor({ row, onChange, onFocus }: { row: TableRow; onChange: (p: Partial<TableRow>) => void; onFocus: () => void }) {
  const cells = row.cells[row.cells.length - 1]?.some((c) => c.trim()) ? [...row.cells, ["", ""] as [string, string]] : row.cells;
  const set = (i: number, c: 0 | 1, v: string) => {
    const next = cells.map((r) => [...r] as [string, string]);
    next[i][c] = v;
    while (next.length > 1 && !next[next.length - 1].some((q) => q.trim()) && !next[next.length - 2].some((q) => q.trim())) next.pop();
    onChange({ cells: next });
  };
  return (
    <div className="py-2 pr-8" onFocus={onFocus}>
      <table className="w-full max-w-[260px] border-collapse text-[15px]">
        <thead>
          <tr>
            {row.headers.map((h, c) => (
              <th key={c} className="border border-[#ccc] bg-[#f4f4f4] p-0 font-normal">
                <MathInput className="calc-small" value={h} onChange={(v) => onChange({ headers: (c === 0 ? [v, row.headers[1]] : [row.headers[0], v]) as [string, string] })} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cells.map((r, i) => (
            <tr key={i}>
              {[0, 1].map((c) => (
                <td key={c} className="border border-[#ccc] p-0">
                  <input
                    value={r[c]}
                    inputMode="decimal"
                    onChange={(e) => set(i, c as 0 | 1, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "ArrowDown") {
                        e.preventDefault();
                        const td = (e.target as HTMLElement).closest("tr")?.nextElementSibling?.children[c]?.querySelector("input");
                        (td as HTMLInputElement | undefined)?.focus();
                      } else if (e.key === "ArrowUp") {
                        const td = (e.target as HTMLElement).closest("tr")?.previousElementSibling?.children[c]?.querySelector("input");
                        (td as HTMLInputElement | undefined)?.focus();
                      }
                    }}
                    className="w-full bg-transparent px-2 py-1.5 text-center outline-none focus:bg-[#eef4fd]"
                    style={{ fontFamily: "KaTeX_Main, 'Times New Roman', serif" }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Keypad                                                              */
/* ------------------------------------------------------------------ */
type Key = { t: "insert"; v: string } | { t: "cmd"; v: string } | { t: "enter" };
type KeyDef = { label: React.ReactNode; key?: Key; kind?: "num" | "op" | "fn" | "blue" | "tab"; tab?: "main" | "abc" | "func"; wide?: number; action?: () => void };

const I = (v: string): Key => ({ t: "insert", v });
const C = (v: string): Key => ({ t: "cmd", v });
const it = (s: string) => <i style={{ fontFamily: "KaTeX_Main, serif" }}>{s}</i>;
const serif = (s: React.ReactNode) => <span style={{ fontFamily: "KaTeX_Main, serif" }}>{s}</span>;
const BACK: KeyDef = { label: <svg width="22" height="16" viewBox="0 0 26 18" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M8 1h16v16H8L1 9z" /><path d="M12 5l8 8M20 5l-8 8" /></svg>, key: C("deleteBackward"), kind: "op" };
const LEFT: KeyDef = { label: "←", key: C("moveToPreviousChar"), kind: "op" };
const RIGHT: KeyDef = { label: "→", key: C("moveToNextChar"), kind: "op" };
const ENTER: KeyDef = { label: "↵", key: { t: "enter" }, kind: "blue" };

const MAIN: KeyDef[][] = [
  [{ label: it("x"), key: I("x") }, { label: it("y"), key: I("y") }, { label: serif(<>{it("a")}<sup>2</sup></>), key: I("^2") }, { label: serif(<>{it("a")}<sup>{it("b")}</sup></>), key: I("^{#?}") }, { label: "7", key: I("7"), kind: "num" }, { label: "8", key: I("8"), kind: "num" }, { label: "9", key: I("9"), kind: "num" }, { label: "÷", key: I("\\frac{#@}{#?}"), kind: "num" }, { label: "functions", kind: "tab", tab: "func", wide: 2 }],
  [{ label: "(", key: I("\\left(#?\\right)") }, { label: ")", key: C("moveToNextChar") }, { label: "<", key: I("<") }, { label: ">", key: I(">") }, { label: "4", key: I("4"), kind: "num" }, { label: "5", key: I("5"), kind: "num" }, { label: "6", key: I("6"), kind: "num" }, { label: "×", key: I("\\cdot"), kind: "num" }, LEFT, RIGHT],
  [{ label: serif(<>|{it("a")}|</>), key: I("\\left|#?\\right|") }, { label: ",", key: I(",") }, { label: "≤", key: I("\\le") }, { label: "≥", key: I("\\ge") }, { label: "1", key: I("1"), kind: "num" }, { label: "2", key: I("2"), kind: "num" }, { label: "3", key: I("3"), kind: "num" }, { label: "−", key: I("-"), kind: "num" }, { ...BACK, wide: 2 }],
  [{ label: "A B C", kind: "tab", tab: "abc" }, { label: serif(<>√</>), key: I("\\sqrt{#?}") }, { label: serif(<><sup>n</sup>√</>), key: I("\\sqrt[#?]{#?}") }, { label: serif("π"), key: I("\\pi") }, { label: "0", key: I("0"), kind: "num" }, { label: ".", key: I("."), kind: "num" }, { label: "=", key: I("="), kind: "num" }, { label: "+", key: I("+"), kind: "num" }, { ...ENTER, wide: 2 }],
];
const FN_GROUPS: { title: string; keys: KeyDef[] }[] = [
  { title: "TRIG FUNCTIONS", keys: ["sin", "cos", "tan", "csc", "sec", "cot"].map((f) => ({ label: f, key: I(`\\${f}\\left(#?\\right)`), kind: "fn" as const })) },
  { title: "INVERSE TRIG FUNCTIONS", keys: ["sin", "cos", "tan", "csc", "sec", "cot"].map((f) => ({ label: <>{f}<sup>−1</sup></>, key: I(f === "csc" || f === "sec" || f === "cot" ? `\\${f}^{-1}\\left(#?\\right)` : `\\arc${f}\\left(#?\\right)`), kind: "fn" as const })) },
  { title: "STATISTICS", keys: [
    { label: "mean", key: I("\\operatorname{mean}\\left(#?\\right)"), kind: "fn" }, { label: "median", key: I("\\operatorname{median}\\left(#?\\right)"), kind: "fn" },
    { label: "min", key: I("\\min\\left(#?\\right)"), kind: "fn" }, { label: "max", key: I("\\max\\left(#?\\right)"), kind: "fn" },
    { label: "stdev", key: I("\\operatorname{stdev}\\left(#?\\right)"), kind: "fn" }, { label: "total", key: I("\\operatorname{total}\\left(#?\\right)"), kind: "fn" },
    { label: "~", key: I("\\sim"), kind: "fn" }, { label: "[ ]", key: I("\\left[#?\\right]"), kind: "fn" },
  ] },
  { title: "MISC", keys: [
    { label: "ln", key: I("\\ln\\left(#?\\right)"), kind: "fn" }, { label: "log", key: I("\\log\\left(#?\\right)"), kind: "fn" },
    { label: <>log<sub>a</sub></>, key: I("\\log_{#?}\\left(#?\\right)"), kind: "fn" }, { label: <>e<sup>x</sup></>, key: I("e^{#?}"), kind: "fn" },
    { label: "abs", key: I("\\left|#?\\right|"), kind: "fn" }, { label: "floor", key: I("\\operatorname{floor}\\left(#?\\right)"), kind: "fn" },
    { label: "ceil", key: I("\\operatorname{ceil}\\left(#?\\right)"), kind: "fn" }, { label: "round", key: I("\\operatorname{round}\\left(#?\\right)"), kind: "fn" },
    { label: "n!", key: I("!"), kind: "fn" }, { label: "mod", key: I("\\operatorname{mod}\\left(#?\\right)"), kind: "fn" },
    { label: "θ", key: I("\\theta"), kind: "fn" }, { label: "°", key: I("^{\\circ}"), kind: "fn" },
  ] },
];

function Keypad({ tab, setTab, press }: { tab: "main" | "abc" | "func"; setTab: (t: "none" | "main" | "abc" | "func") => void; press: (k: Key) => void }) {
  const [shift, setShift] = useState(false);
  const btn = (k: KeyDef, i: number) => (
    <button
      key={i}
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        if (k.action) k.action();
        else if (k.tab) setTab(tab === k.tab ? "main" : k.tab);
        else if (k.key) press(k.key);
      }}
      style={{ gridColumn: k.wide ? `span ${k.wide}` : undefined }}
      className={`flex h-10 select-none items-center justify-center rounded-[4px] text-[17px] shadow-[0_1px_1px_rgba(0,0,0,0.25)] active:translate-y-px ${
        k.kind === "blue" ? "bg-[#2f72dc] text-white hover:bg-[#2864c4]"
        : k.kind === "num" ? "bg-white text-[#1a1a1a] hover:bg-[#f6f6f6]"
        : k.kind === "tab" ? "bg-[#c9ccd1] text-[14px] text-[#1a1a1a] hover:bg-[#bfc2c7]"
        : k.kind === "fn" ? "bg-white text-[15px] text-[#1a1a1a] hover:bg-[#f6f6f6]"
        : "bg-[#e5e7ea] text-[#1a1a1a] hover:bg-[#d9dbde]"
      }`}
    >
      {k.label}
    </button>
  );
  return (
    <div className="shrink-0 border-t border-[#c4c7cc] bg-[#dbdde1] p-2" onMouseDown={(e) => e.preventDefault()}>
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex gap-1 text-[13px]">
          {(["main", "abc", "func"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`rounded px-2.5 py-0.5 ${tab === t ? "bg-white shadow-sm" : "text-[#555] hover:bg-white/60"}`}>
              {t === "main" ? "123" : t === "abc" ? "abc" : "func"}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setTab("none")} aria-label="Hide keypad" className="rounded px-2 py-0.5 text-[#555] hover:bg-white/60">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      {tab === "main" ? (
        <div className="grid grid-cols-10 gap-1">{MAIN.flat().map(btn)}</div>
      ) : tab === "abc" ? (
        <div className="space-y-1">
          {["qwertyuiop", "asdfghjkl", "zxcvbnm"].map((rowKeys, ri) => (
            <div key={ri} className="flex justify-center gap-1">
              {ri === 2 ? <div className="w-[12%]">{btn({ label: "⇧", kind: shift ? "blue" : "op", action: () => setShift((v) => !v) }, 0)}</div> : null}
              {rowKeys.split("").map((ch, i) => (
                <div key={i} className="w-[9%]">
                  {btn({ label: it(shift ? ch.toUpperCase() : ch), key: I(shift ? ch.toUpperCase() : ch) }, i)}
                </div>
              ))}
              {ri === 2 ? <div className="w-[12%]">{btn(BACK, 99)}</div> : null}
            </div>
          ))}
          <div className="grid grid-cols-10 gap-1">
            {btn({ label: "123", kind: "tab", tab: "main", wide: 2 }, 1)}
            {btn({ label: serif(<>{it("a")}<sub>{it("b")}</sub></>), key: I("_{#?}") }, 2)}
            {btn({ label: "!", key: I("!") }, 3)}
            {btn({ label: "θ", key: I("\\theta") }, 4)}
            {btn({ label: ",", key: I(",") }, 5)}
            {btn({ label: "'", key: I("'") }, 6)}
            {btn(LEFT, 7)}
            {btn({ ...ENTER, wide: 2 }, 8)}
          </div>
        </div>
      ) : (
        <div className="max-h-[220px] space-y-2 overflow-y-auto">
          {FN_GROUPS.map((g) => (
            <div key={g.title}>
              <p className="mb-1 text-[10px] font-semibold tracking-wider text-[#666]">{g.title}</p>
              <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">{g.keys.map(btn)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
