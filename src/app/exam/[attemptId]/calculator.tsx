"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Desmos graphing calculator, configured like the one in Bluebook:   */
/* a floating, draggable, resizable panel that keeps its graph for the */
/* whole attempt.                                                       */
/* ------------------------------------------------------------------ */

// Desmos' public demo key works for development; set NEXT_PUBLIC_DESMOS_API_KEY in production.
const API_KEY = process.env.NEXT_PUBLIC_DESMOS_API_KEY || "dcb31709b452b1cf9dc26972add0fda6";
const SRC = `https://www.desmos.com/api/v1.11/calculator.js?apiKey=${API_KEY}`;

type DesmosCalc = {
  getState(): unknown;
  setState(s: unknown): void;
  resize(): void;
  destroy(): void;
  observeEvent(name: string, cb: () => void): void;
};
type DesmosNS = { GraphingCalculator(el: HTMLElement, opts: Record<string, unknown>): DesmosCalc };

let loader: Promise<DesmosNS> | null = null;
function loadDesmos() {
  const w = window as unknown as { Desmos?: DesmosNS };
  if (w.Desmos) return Promise.resolve(w.Desmos);
  loader ??= new Promise<DesmosNS>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (w.Desmos ? resolve(w.Desmos) : reject(new Error("Desmos failed")));
    s.onerror = () => {
      loader = null;
      reject(new Error("Desmos failed"));
    };
    document.head.appendChild(s);
  });
  return loader;
}

type Box = { x: number; y: number; w: number; h: number };
const NORMAL = { w: 400, h: 560 };
const MIN = { w: 320, h: 360 };
const HEADER = 56; // exam top bar

function clampBox(b: Box): Box {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(Math.max(b.w, MIN.w), vw - 16);
  const h = Math.min(Math.max(b.h, MIN.h), vh - HEADER - 16);
  return { w, h, x: Math.min(Math.max(b.x, 8), vw - w - 8), y: Math.min(Math.max(b.y, HEADER + 8), vh - h - 8) };
}

export function DesmosPanel({ attemptId, open, onClose }: { attemptId: string; open: boolean; onClose: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const calc = useRef<DesmosCalc | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const normalBox = useRef<Box | null>(null);
  const storeKey = `16h:calc:${attemptId}`;

  // Initial position: docked at the left under the top bar, like Bluebook.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- needs the viewport size, client only
    if (open && !box) setBox(clampBox({ x: 16, y: HEADER + 16, ...NORMAL }));
  }, [open, box]);

  // Create once, keep alive (hidden) while closed so the graph survives.
  useEffect(() => {
    if (!open || calc.current || !host.current) return;
    let cancelled = false;
    loadDesmos()
      .then((D) => {
        if (cancelled || !host.current || calc.current) return;
        const c = D.GraphingCalculator(host.current, {
          keypad: true,
          graphpaper: true,
          expressions: true,
          settingsMenu: true,
          zoomButtons: true,
          expressionsTopbar: true,
          pointsOfInterest: true,
          trace: true,
          border: false,
          lockViewport: false,
          expressionsCollapsed: false,
          administerSecretFolders: false,
          images: false,
          folders: false,
          notes: false,
          sliders: true,
          links: false,
          qwertyKeyboard: true,
          distributions: true,
          restrictedFunctions: false,
          forceEnableGeometryFunctions: false,
          pasteGraphLink: false,
          pasteTableData: true,
          clearIntoDegreeMode: false,
          autosize: true,
          capExpressionSize: false,
          invertedColors: false,
          language: "en",
        });
        try {
          const saved = localStorage.getItem(storeKey);
          if (saved) c.setState(JSON.parse(saved));
        } catch {
          /* storage blocked or stale state */
        }
        let t: ReturnType<typeof setTimeout>;
        c.observeEvent("change", () => {
          clearTimeout(t);
          t = setTimeout(() => {
            try {
              localStorage.setItem(storeKey, JSON.stringify(c.getState()));
            } catch {
              /* storage blocked */
            }
          }, 400);
        });
        calc.current = c;
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [open, storeKey, tries]);

  useEffect(() => () => calc.current?.destroy(), []);
  useEffect(() => {
    if (open) requestAnimationFrame(() => calc.current?.resize());
  }, [open, box, expanded]);
  useEffect(() => {
    const onResize = () => setBox((b) => (b ? clampBox(b) : b));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const toggleExpand = () => {
    if (!box) return;
    if (expanded) {
      setBox(clampBox(normalBox.current ?? { ...box, ...NORMAL }));
    } else {
      normalBox.current = box;
      setBox(clampBox({ x: box.x, y: box.y, w: Math.max(box.w, Math.round(window.innerWidth * 0.6)), h: window.innerHeight - HEADER - 32 }));
    }
    setExpanded((e) => !e);
  };

  const drag = (mode: "move" | "resize") => (e: React.PointerEvent) => {
    if (!box || e.button !== 0) return;
    if (mode === "move" && (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const start = { px: e.clientX, py: e.clientY, ...box };
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.px;
      const dy = ev.clientY - start.py;
      setBox(clampBox(mode === "move" ? { ...start, x: start.x + dx, y: start.y + dy } : { ...start, w: start.w + dx, h: start.h + dy }));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.userSelect = "";
    };
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div
      data-calc
      role="dialog"
      aria-label="Calculator"
      className={cn("fixed z-[45] flex flex-col overflow-hidden rounded-lg bg-white shadow-[0_8px_32px_rgba(0,0,0,0.28)] ring-1 ring-black/20", !open && "hidden")}
      style={box ? { left: box.x, top: box.y, width: box.w, height: box.h } : undefined}
    >
      <div onPointerDown={drag("move")} className="flex h-10 shrink-0 cursor-move touch-none select-none items-center bg-[#1e1e1e] px-3 text-white">
        <span className="text-sm font-semibold">Calculator</span>
        <span aria-hidden className="mx-auto grid grid-cols-3 gap-[3px] opacity-70">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="h-[3px] w-[3px] rounded-full bg-white" />
          ))}
        </span>
        <button type="button" onClick={toggleExpand} aria-label={expanded ? "Collapse calculator" : "Expand calculator"} className="flex h-7 items-center gap-1 rounded px-2 text-xs font-semibold hover:bg-white/15">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {expanded ? <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" /> : <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />}
          </svg>
          {expanded ? "Collapse" : "Expand"}
        </button>
        <button type="button" onClick={onClose} aria-label="Close calculator" className="ml-1 flex h-7 w-7 items-center justify-center rounded hover:bg-white/15">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={host} className="absolute inset-0" />
        {failed ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-ink-600">
            <p>The calculator couldn&apos;t load. Check your connection and try again.</p>
            <button type="button" onClick={() => { setFailed(false); setTries((n) => n + 1); }} className="rounded-md px-3 py-1.5 font-medium ring-1 ring-line hover:bg-paper-2">
              Retry
            </button>
          </div>
        ) : null}
      </div>
      <div onPointerDown={drag("resize")} aria-hidden className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize touch-none">
        <svg viewBox="0 0 16 16" className="h-4 w-4 text-ink-400"><path d="M14 6L6 14M14 10l-4 4" stroke="currentColor" strokeWidth="1.5" /></svg>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* SAT Math reference sheet (same formulas as the Bluebook "Reference"). */
/* ------------------------------------------------------------------ */
const S = "stroke-current fill-none";
const FIGS: { label: string; svg: React.ReactNode; formula: React.ReactNode }[] = [
  {
    label: "Circle",
    svg: <><circle cx="40" cy="40" r="30" className={S} strokeWidth="1.5" /><line x1="40" y1="40" x2="70" y2="40" className={S} strokeWidth="1.5" /><circle cx="40" cy="40" r="1.8" className="fill-current" /><text x="52" y="36" fontSize="11" fontStyle="italic" className="fill-current">r</text></>,
    formula: <><i>A</i> = π<i>r</i><sup>2</sup><br /><i>C</i> = 2π<i>r</i></>,
  },
  {
    label: "Rectangle",
    svg: <><rect x="8" y="22" width="64" height="36" className={S} strokeWidth="1.5" /><text x="38" y="70" fontSize="11" fontStyle="italic" className="fill-current">ℓ</text><text x="76" y="44" fontSize="11" fontStyle="italic" className="fill-current">w</text></>,
    formula: <><i>A</i> = ℓ<i>w</i></>,
  },
  {
    label: "Triangle",
    svg: <><path d="M6 62 L74 62 L28 14 Z" className={S} strokeWidth="1.5" /><line x1="28" y1="14" x2="28" y2="62" className={S} strokeDasharray="3 2" strokeWidth="1.2" /><path d="M28 56h6v6" className={S} strokeWidth="1" /><text x="31" y="40" fontSize="11" fontStyle="italic" className="fill-current">h</text><text x="38" y="74" fontSize="11" fontStyle="italic" className="fill-current">b</text></>,
    formula: <><i>A</i> = ½<i>bh</i></>,
  },
  {
    label: "Right triangle",
    svg: <><path d="M10 62 L70 62 L10 18 Z" className={S} strokeWidth="1.5" /><path d="M10 56h6v6" className={S} strokeWidth="1" /><text x="2" y="44" fontSize="11" fontStyle="italic" className="fill-current">b</text><text x="38" y="74" fontSize="11" fontStyle="italic" className="fill-current">a</text><text x="44" y="36" fontSize="11" fontStyle="italic" className="fill-current">c</text></>,
    formula: <><i>c</i><sup>2</sup> = <i>a</i><sup>2</sup> + <i>b</i><sup>2</sup></>,
  },
  {
    label: "Special right triangles",
    svg: <><path d="M4 62 L44 62 L4 24 Z" className={S} strokeWidth="1.5" /><text x="20" y="74" fontSize="9" fontStyle="italic" className="fill-current">x√3</text><text x="-2" y="46" fontSize="9" fontStyle="italic" className="fill-current">x</text><text x="24" y="38" fontSize="9" fontStyle="italic" className="fill-current">2x</text><text x="30" y="59" fontSize="7" className="fill-current">30°</text><text x="6" y="34" fontSize="7" className="fill-current">60°</text><path d="M50 62 L78 62 L50 34 Z" className={S} strokeWidth="1.5" /><text x="58" y="74" fontSize="9" fontStyle="italic" className="fill-current">s</text><text x="66" y="44" fontSize="9" fontStyle="italic" className="fill-current">s√2</text><text x="64" y="59" fontSize="7" className="fill-current">45°</text></>,
    formula: null,
  },
  {
    label: "Rectangular prism",
    svg: <><path d="M10 30 h44 v32 h-44 z M10 30 l16 -14 h44 l-16 14 M54 62 l16 -14 v-32" className={S} strokeWidth="1.5" /><text x="30" y="74" fontSize="11" fontStyle="italic" className="fill-current">ℓ</text><text x="64" y="64" fontSize="11" fontStyle="italic" className="fill-current">w</text><text x="0" y="50" fontSize="11" fontStyle="italic" className="fill-current">h</text></>,
    formula: <><i>V</i> = ℓ<i>wh</i></>,
  },
  {
    label: "Cylinder",
    svg: <><ellipse cx="40" cy="18" rx="24" ry="7" className={S} strokeWidth="1.5" /><path d="M16 18 v44 M64 18 v44" className={S} strokeWidth="1.5" /><path d="M16 62 a24 7 0 0 0 48 0" className={S} strokeWidth="1.5" /><path d="M16 62 a24 7 0 0 1 48 0" className={S} strokeDasharray="3 2" strokeWidth="1" /><line x1="40" y1="18" x2="64" y2="18" className={S} strokeWidth="1" /><text x="48" y="15" fontSize="10" fontStyle="italic" className="fill-current">r</text><text x="68" y="44" fontSize="11" fontStyle="italic" className="fill-current">h</text></>,
    formula: <><i>V</i> = π<i>r</i><sup>2</sup><i>h</i></>,
  },
  {
    label: "Sphere",
    svg: <><circle cx="40" cy="40" r="28" className={S} strokeWidth="1.5" /><ellipse cx="40" cy="40" rx="28" ry="8" className={S} strokeDasharray="3 2" strokeWidth="1" /><line x1="40" y1="40" x2="68" y2="40" className={S} strokeWidth="1" /><text x="52" y="36" fontSize="10" fontStyle="italic" className="fill-current">r</text></>,
    formula: <><i>V</i> = <sup>4</sup>⁄<sub>3</sub>π<i>r</i><sup>3</sup></>,
  },
  {
    label: "Cone",
    svg: <><path d="M16 60 L40 10 L64 60" className={S} strokeWidth="1.5" /><ellipse cx="40" cy="60" rx="24" ry="7" className={S} strokeWidth="1.5" /><line x1="40" y1="10" x2="40" y2="60" className={S} strokeDasharray="3 2" strokeWidth="1" /><line x1="40" y1="60" x2="64" y2="60" className={S} strokeWidth="1" /><text x="43" y="40" fontSize="10" fontStyle="italic" className="fill-current">h</text><text x="50" y="57" fontSize="10" fontStyle="italic" className="fill-current">r</text></>,
    formula: <><i>V</i> = <sup>1</sup>⁄<sub>3</sub>π<i>r</i><sup>2</sup><i>h</i></>,
  },
  {
    label: "Pyramid",
    svg: <><path d="M10 58 L50 64 L70 50 L30 46 Z" className={S} strokeWidth="1.2" strokeDasharray="0" /><path d="M40 10 L10 58 M40 10 L50 64 M40 10 L70 50" className={S} strokeWidth="1.5" /><line x1="40" y1="10" x2="40" y2="55" className={S} strokeDasharray="3 2" strokeWidth="1" /><text x="43" y="38" fontSize="10" fontStyle="italic" className="fill-current">h</text><text x="26" y="72" fontSize="10" fontStyle="italic" className="fill-current">ℓ</text><text x="62" y="64" fontSize="10" fontStyle="italic" className="fill-current">w</text></>,
    formula: <><i>V</i> = <sup>1</sup>⁄<sub>3</sub>ℓ<i>wh</i></>,
  },
];

export function ReferenceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- needs the viewport size, client only
    if (open && !pos) setPos({ x: Math.max(8, window.innerWidth - 560 - 24), y: HEADER + 16 });
  }, [open, pos]);
  if (!open || !pos) return null;

  const drag = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const s = { px: e.clientX, py: e.clientY, ...pos };
    const move = (ev: PointerEvent) =>
      setPos({
        x: Math.min(Math.max(8, s.x + ev.clientX - s.px), window.innerWidth - 200),
        y: Math.min(Math.max(HEADER + 8, s.y + ev.clientY - s.py), window.innerHeight - 60),
      });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div
      role="dialog"
      aria-label="Reference sheet"
      className="fixed z-[46] flex max-h-[calc(100dvh-80px)] w-[min(560px,calc(100vw-16px))] flex-col overflow-hidden rounded-lg bg-white shadow-[0_8px_32px_rgba(0,0,0,0.28)] ring-1 ring-black/20"
      style={{ left: pos.x, top: pos.y }}
    >
      <div onPointerDown={drag} className="flex h-10 shrink-0 cursor-move touch-none select-none items-center bg-[#1e1e1e] px-3 text-white">
        <span className="text-sm font-semibold">Reference</span>
        <button type="button" onClick={onClose} aria-label="Close reference sheet" className="ml-auto flex h-7 w-7 items-center justify-center rounded hover:bg-white/15">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="overflow-y-auto p-5 text-ink-950">
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          {FIGS.map((f) => (
            <figure key={f.label} className="flex flex-col items-center text-center">
              <svg viewBox="-4 0 88 80" className="h-20 w-24" aria-label={f.label}>{f.svg}</svg>
              {f.formula ? <figcaption className="mt-1 font-serif text-[0.95rem] leading-snug">{f.formula}</figcaption> : null}
            </figure>
          ))}
        </div>
        <div className="mt-6 space-y-1.5 border-t border-line pt-4 text-sm leading-relaxed">
          <p>The number of degrees of arc in a circle is 360.</p>
          <p>The number of radians of arc in a circle is 2π.</p>
          <p>The sum of the measures in degrees of the angles of a triangle is 180.</p>
        </div>
      </div>
    </div>
  );
}
