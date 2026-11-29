"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlotItem } from "./engine";
import { fmtCoord } from "./math";

export type View = { cx: number; cy: number; ppu: number };
type Pt = [number, number];
type Poi = { x: number; y: number; rowIds: string[] };

const FONT = '13px "Helvetica Neue", Arial, sans-serif';

function niceStep(units: number) {
  const p = Math.pow(10, Math.floor(Math.log10(units)));
  const m = units / p;
  const n = m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10;
  return { step: n * p, sub: n === 2 ? 4 : 5 };
}
function labelNum(v: number, step: number) {
  if (Math.abs(v) < step * 1e-6) return "0";
  const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const a = Math.abs(v);
  if (a >= 1e6 || (a < 1e-4 && a > 0)) {
    const [m, e] = v.toExponential(1).split("e");
    return `${m.replace(/\.0$/, "")}e${parseInt(e)}`;
  }
  return v.toFixed(dec).replace("-", "−");
}

function bisect(f: (x: number) => number, a: number, b: number) {
  let fa = f(a);
  for (let i = 0; i < 80; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (fm === 0) return m;
    if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m;
    if (Math.abs(b - a) < 1e-14 * Math.max(1, Math.abs(a))) break;
  }
  return (a + b) / 2;
}
function golden(f: (x: number) => number, a: number, b: number, max: boolean) {
  const g = (Math.sqrt(5) - 1) / 2;
  const h = (x: number) => (max ? -f(x) : f(x));
  let c = b - g * (b - a);
  let d = a + g * (b - a);
  for (let i = 0; i < 100; i++) {
    if (h(c) < h(d)) b = d; else a = c;
    c = b - g * (b - a);
    d = a + g * (b - a);
    if (Math.abs(b - a) < 1e-12 * Math.max(1, Math.abs(a))) break;
  }
  return (a + b) / 2;
}
const snap = (v: number) => {
  const r = Math.round(v);
  if (Math.abs(v - r) < 1e-9) return r;
  const r6 = Math.round(v * 1e6) / 1e6;
  return Math.abs(v - r6) < 1e-11 ? r6 : v;
};

/** Narrows a big step between two samples; a real jump (step, asymptote) never shrinks below a pixel. */
function continuous(f: (x: number) => number, a: number, b: number, ya: number, yb: number, ppu: number) {
  for (let k = 0; k < 40; k++) {
    if (Math.abs(ya - yb) * ppu < 1.5) return true;
    const m = (a + b) / 2;
    const ym = f(m);
    if (!isFinite(ym)) return false;
    if (Math.abs(ym - ya) > Math.abs(ym - yb)) { b = m; yb = ym; } else { a = m; ya = ym; }
  }
  return false;
}

function segIntersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-300) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return [a[0] + t * r[0], a[1] + t * r[1]];
}

type Geo = { item: PlotItem; segs: [Pt, Pt][] };

export function Graph({
  plots,
  view,
  onView,
  homeView,
  selected,
  onSelect,
  showGrid,
  dataKey,
  onImageMove,
}: {
  plots: PlotItem[];
  view: View;
  onView: (v: View) => void;
  homeView: View;
  selected: string | null;
  onSelect: (rowId: string | null) => void;
  showGrid: boolean;
  dataKey: string;
  onImageMove?: (rowId: string, cx: number, cy: number) => void;
}) {
  const images = useRef(new Map<string, HTMLImageElement>());
  const [imgTick, setImgTick] = useState(0);
  const imageFor = (src: string) => {
    let im = images.current.get(src);
    if (!im) {
      im = new Image();
      im.onload = () => setImgTick((n) => n + 1);
      im.src = src;
      images.current.set(src, im);
    }
    return im;
  };
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [pins, setPins] = useState<Pt[]>([]);
  const [trace, setTrace] = useState<{ p: Pt; color: string } | null>(null);
  const geoRef = useRef<Geo[]>([]);
  const poisRef = useRef<Poi[]>([]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // expressions changed → drop pinned labels
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset pins when the expression list changes
  useEffect(() => setPins([]), [dataKey]);

  const toScreen = useCallback((x: number, y: number): Pt => [size.w / 2 + (x - view.cx) * view.ppu, size.h / 2 - (y - view.cy) * view.ppu], [size, view]);
  const toWorld = useCallback((sx: number, sy: number): Pt => [view.cx + (sx - size.w / 2) / view.ppu, view.cy - (sy - size.h / 2) / view.ppu], [size, view]);

  // ---------- geometry + points of interest ----------
  const computed = useMemo(() => {
    const { w, h } = size;
    if (!w || !h) return { geo: [] as Geo[], pois: [] as Poi[] };
    const x0 = view.cx - w / 2 / view.ppu;
    const x1 = view.cx + w / 2 / view.ppu;
    const y0 = view.cy - h / 2 / view.ppu;
    const y1 = view.cy + h / 2 / view.ppu;
    const geo: Geo[] = [];
    const pois: Poi[] = [];
    const addPoi = (x: number, y: number, ids: string[]) => {
      if (!isFinite(x) || !isFinite(y) || x < x0 || x > x1 || y < y0 || y > y1) return;
      x = snap(x);
      y = snap(y);
      const tol = 2 / view.ppu;
      const ex = pois.find((p) => Math.abs(p.x - x) < tol && Math.abs(p.y - y) < tol);
      if (ex) { ids.forEach((i) => !ex.rowIds.includes(i) && ex.rowIds.push(i)); return; }
      pois.push({ x, y, rowIds: [...ids] });
    };
    const dx = 1 / view.ppu;

    for (const item of plots) {
      const segs: [Pt, Pt][] = [];
      if (item.k === "fx") {
        const f = item.f;
        let prev: Pt | null = null;
        const N = Math.ceil(w) + 2;
        const xs: number[] = [];
        const ys: number[] = [];
        for (let i = -1; i <= N; i++) {
          const x = x0 + i * dx;
          const y = f(x);
          xs.push(x);
          ys.push(y);
          if (!isFinite(y)) { prev = null; continue; }
          const p: Pt = [x, y];
          if (prev) {
            const jump = Math.abs(y - prev[1]) * view.ppu;
            if (jump < 4 || continuous(f, prev[0], x, prev[1], y, view.ppu)) segs.push([prev, p]);
          }
          prev = p;
        }
        // roots, extrema, y-intercept
        addPoi(0, f(0), [item.rowId]);
        for (let i = 1; i < xs.length - 1; i++) {
          const a = ys[i - 1], b = ys[i], c = ys[i + 1];
          if (!isFinite(a) || !isFinite(b)) continue;
          if (b === 0) addPoi(xs[i], 0, [item.rowId]);
          else if (Math.sign(a) !== Math.sign(b) && a !== 0 && Math.abs(a - b) * view.ppu < h) {
            const r = bisect(f, xs[i - 1], xs[i]);
            if (Math.abs(f(r)) < 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))) addPoi(r, 0, [item.rowId]);
          }
          if (isFinite(c) && ((b > a && b > c) || (b < a && b < c))) {
            const m = golden(f, xs[i - 1], xs[i + 1], b > a);
            const fm = f(m);
            if (isFinite(fm) && Math.abs(fm - b) * view.ppu < 50) {
              addPoi(m, Math.abs(fm) < 1e-10 ? 0 : fm, [item.rowId]);
            }
          }
        }
      } else if (item.k === "fy") {
        const g = item.g;
        let prev: Pt | null = null;
        const N = Math.ceil(h) + 2;
        for (let i = -1; i <= N; i++) {
          const y = y0 + i * dx;
          const x = g(y);
          if (!isFinite(x)) { prev = null; continue; }
          const p: Pt = [x, y];
          if (prev && Math.abs(x - prev[0]) * view.ppu < w) segs.push([prev, p]);
          prev = p;
        }
        addPoi(g(0), 0, [item.rowId]);
      } else if (item.k === "implicit") {
        const F = item.F;
        const cell = 4;
        const cols = Math.ceil(w / cell) + 1;
        const rows = Math.ceil(h / cell) + 1;
        const vals = new Float64Array((cols + 1) * (rows + 1));
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) vals[j * (cols + 1) + i] = F(x0 + (i * cell) / view.ppu, y1 - (j * cell) / view.ppu);
        const V = (i: number, j: number) => vals[j * (cols + 1) + i];
        const P = (i: number, j: number): Pt => [x0 + (i * cell) / view.ppu, y1 - (j * cell) / view.ppu];
        const lerp = (pa: Pt, pb: Pt, va: number, vb: number): Pt => {
          const t = va / (va - vb);
          return [pa[0] + t * (pb[0] - pa[0]), pa[1] + t * (pb[1] - pa[1])];
        };
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1);
            if (!isFinite(a) || !isFinite(b) || !isFinite(c) || !isFinite(d)) continue;
            const pts: Pt[] = [];
            if ((a > 0) !== (b > 0)) pts.push(lerp(P(i, j), P(i + 1, j), a, b));
            if ((b > 0) !== (c > 0)) pts.push(lerp(P(i + 1, j), P(i + 1, j + 1), b, c));
            if ((c > 0) !== (d > 0)) pts.push(lerp(P(i + 1, j + 1), P(i, j + 1), c, d));
            if ((d > 0) !== (a > 0)) pts.push(lerp(P(i, j + 1), P(i, j), d, a));
            if (pts.length < 2) continue;
            // reject sign flips across poles (|F| huge at the centre)
            const [mx, my] = P(i + 0.5, j + 0.5);
            const mid = F(mx, my);
            if (!isFinite(mid) || Math.abs(mid) > 4 * Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d))) continue;
            segs.push([pts[0], pts[1]]);
            if (pts.length === 4) segs.push([pts[2], pts[3]]);
          }
        }
        // axis intercepts
        for (const [p, q] of segs) {
          if ((p[1] > 0) !== (q[1] > 0)) {
            const xa = Math.min(p[0], q[0]) - 2 * dx, xb = Math.max(p[0], q[0]) + 2 * dx;
            const fx = (x: number) => F(x, 0);
            if (Math.sign(fx(xa)) !== Math.sign(fx(xb))) addPoi(bisect(fx, xa, xb), 0, [item.rowId]);
          }
          if ((p[0] > 0) !== (q[0] > 0)) {
            const ya = Math.min(p[1], q[1]) - 2 * dx, yb = Math.max(p[1], q[1]) + 2 * dx;
            const fy = (y: number) => F(0, y);
            if (Math.sign(fy(ya)) !== Math.sign(fy(yb))) addPoi(0, bisect(fy, ya, yb), [item.rowId]);
          }
        }
      }
      geo.push({ item, segs });
    }

    // intersections between curves
    const curves = geo.filter((g) => g.item.k !== "points" && g.item.k !== "image");
    for (let a = 0; a < curves.length; a++) {
      for (let b = a + 1; b < curves.length; b++) {
        const A = curves[a], B = curves[b];
        if (A.item.rowId === B.item.rowId) continue;
        const ids = [A.item.rowId, B.item.rowId];
        if (A.item.k === "fx" && B.item.k === "fx") {
          const f = A.item.f, g = B.item.f;
          const d = (x: number) => f(x) - g(x);
          let px = x0 - dx, pv = d(px);
          for (let i = 0; i <= w + 1; i++) {
            const x = x0 + i * dx, v = d(x);
            if (isFinite(v) && isFinite(pv)) {
              if (v === 0) addPoi(x, f(x), ids);
              else if (Math.sign(v) !== Math.sign(pv) && pv !== 0) {
                const r = bisect(d, px, x);
                if (Math.abs(d(r)) < 1e-6 * Math.max(1, Math.abs(f(r)))) addPoi(r, f(r), ids);
              }
            }
            px = x; pv = v;
          }
          continue;
        }
        // generic: segment intersections, refined when one side is y=f(x)
        const bucket = new Map<number, [Pt, Pt][]>();
        const key = (x: number) => Math.floor((x - x0) * view.ppu / 16);
        for (const s of B.segs) {
          const k0 = key(Math.min(s[0][0], s[1][0])), k1 = key(Math.max(s[0][0], s[1][0]));
          for (let k = k0; k <= Math.min(k1, k0 + 400); k++) { if (!bucket.has(k)) bucket.set(k, []); bucket.get(k)!.push(s); }
        }
        for (const s of A.segs) {
          const k0 = key(Math.min(s[0][0], s[1][0])), k1 = key(Math.max(s[0][0], s[1][0]));
          const seen = new Set<[Pt, Pt]>();
          for (let k = k0; k <= Math.min(k1, k0 + 400); k++) {
            for (const t of bucket.get(k) ?? []) {
              if (seen.has(t)) continue;
              seen.add(t);
              const hit = segIntersect(s[0], s[1], t[0], t[1]);
              if (!hit) continue;
              let [hx, hy] = hit;
              const fxItem = A.item.k === "fx" ? A.item : B.item.k === "fx" ? B.item : null;
              const other = fxItem === A.item ? B.item : A.item;
              if (fxItem && fxItem.k === "fx") {
                const f = fxItem.f;
                let d: ((x: number) => number) | null = null;
                if (other.k === "implicit") d = (x) => other.F(x, f(x));
                else if (other.k === "fy") d = (x) => other.g(f(x)) - x;
                if (d) {
                  const la = hx - 3 * dx, lb = hx + 3 * dx;
                  if (Math.sign(d(la)) !== Math.sign(d(lb))) { hx = bisect(d, la, lb); hy = f(hx); }
                }
              } else if (A.item.k === "fy" && B.item.k === "implicit") {
                const g = A.item.g, F = B.item.F;
                const d = (y: number) => F(g(y), y);
                const la = hy - 3 * dx, lb = hy + 3 * dx;
                if (Math.sign(d(la)) !== Math.sign(d(lb))) { hy = bisect(d, la, lb); hx = g(hy); }
              } else if (B.item.k === "fy" && A.item.k === "implicit") {
                const g = B.item.g, F = A.item.F;
                const d = (y: number) => F(g(y), y);
                const la = hy - 3 * dx, lb = hy + 3 * dx;
                if (Math.sign(d(la)) !== Math.sign(d(lb))) { hy = bisect(d, la, lb); hx = g(hy); }
              }
              addPoi(hx, hy, ids);
            }
          }
        }
      }
    }
    return { geo, pois };
  }, [plots, view, size]);

  useEffect(() => {
    geoRef.current = computed.geo;
    poisRef.current = computed.pois;
  }, [computed]);

  // ---------- drawing ----------
  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !size.w || !size.h) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = size.w * dpr;
    cv.height = size.h * dpr;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { w, h } = size;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);

    const { step, sub } = niceStep(110 / view.ppu);
    const x0 = view.cx - w / 2 / view.ppu, x1 = view.cx + w / 2 / view.ppu;
    const y0 = view.cy - h / 2 / view.ppu, y1 = view.cy + h / 2 / view.ppu;
    const [ox, oy] = toScreen(0, 0);

    if (showGrid) {
      const minor = step / sub;
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#ebebeb";
      ctx.beginPath();
      for (let x = Math.ceil(x0 / minor) * minor; x <= x1; x += minor) { const sx = Math.round(toScreen(x, 0)[0]) + 0.5; ctx.moveTo(sx, 0); ctx.lineTo(sx, h); }
      for (let y = Math.ceil(y0 / minor) * minor; y <= y1; y += minor) { const sy = Math.round(toScreen(0, y)[1]) + 0.5; ctx.moveTo(0, sy); ctx.lineTo(w, sy); }
      ctx.stroke();
      ctx.strokeStyle = "#c8c8c8";
      ctx.beginPath();
      for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) { const sx = Math.round(toScreen(x, 0)[0]) + 0.5; ctx.moveTo(sx, 0); ctx.lineTo(sx, h); }
      for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) { const sy = Math.round(toScreen(0, y)[1]) + 0.5; ctx.moveTo(0, sy); ctx.lineTo(w, sy); }
      ctx.stroke();
    }
    // axes
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (oy >= 0 && oy <= h) { ctx.moveTo(0, oy); ctx.lineTo(w, oy); }
    if (ox >= 0 && ox <= w) { ctx.moveTo(ox, 0); ctx.lineTo(ox, h); }
    ctx.stroke();
    // axis numbers
    ctx.font = FONT;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fff";
    ctx.lineJoin = "round";
    ctx.fillStyle = "#1a1a1a";
    const ly = Math.min(Math.max(oy, 0), h - 18);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) {
      if (Math.abs(x) < step / 2) continue;
      const sx = toScreen(x, 0)[0];
      const t = labelNum(x, step);
      const half = ctx.measureText(t).width / 2;
      if (sx - half < 2 || sx + half > w - 2) continue;
      ctx.strokeText(t, sx, ly + 4);
      ctx.fillText(t, sx, ly + 4);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const lx = Math.min(Math.max(ox, 30), w);
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) {
      if (Math.abs(y) < step / 2) continue;
      const sy = toScreen(0, y)[1];
      const t = labelNum(y, step);
      const tx = ox < 30 ? Math.max(lx, ctx.measureText(t).width + 6) : lx - 6;
      ctx.strokeText(t, tx, sy);
      ctx.fillText(t, tx, sy);
    }
    if (ox >= 0 && ox <= w && oy >= 0 && oy <= h) {
      ctx.strokeText("0", ox - 6, oy + 12);
      ctx.fillText("0", ox - 6, oy + 12);
    }

    // images
    for (const { item } of computed.geo) {
      if (item.k !== "image") continue;
      const im = imageFor(item.src);
      if (!im.complete || !im.naturalWidth) continue;
      const [sx, sy] = toScreen(item.cx - item.w / 2, item.cy + item.h / 2);
      ctx.globalAlpha = Math.min(Math.max(item.opacity, 0), 1);
      ctx.drawImage(im, sx, sy, item.w * view.ppu, item.h * view.ppu);
      ctx.globalAlpha = 1;
      if (item.rowId === selected) {
        ctx.strokeStyle = "#2f72dc";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(sx, sy, item.w * view.ppu, item.h * view.ppu);
        ctx.setLineDash([]);
      }
    }
    // shading
    for (const { item } of computed.geo) {
      if (item.k === "fx" && item.ineq) {
        ctx.fillStyle = item.color;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        for (let sx = 0; sx < w; sx++) {
          const y = item.f(x0 + (sx + 0.5) / view.ppu);
          if (isNaN(y)) continue;
          const sy = Math.min(Math.max(toScreen(0, y)[1], -1), h + 1);
          if (item.ineq.dir === "above") ctx.rect(sx, 0, 1, sy);
          else ctx.rect(sx, sy, 1, h - sy);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (item.k === "fy" && item.ineq) {
        ctx.fillStyle = item.color;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        for (let sy = 0; sy < h; sy++) {
          const x = item.g(y1 - (sy + 0.5) / view.ppu);
          if (isNaN(x)) continue;
          const sx = Math.min(Math.max(toScreen(x, 0)[0], -1), w + 1);
          if (item.ineq.dir === "above") ctx.rect(sx, sy, w - sx, 1);
          else ctx.rect(0, sy, sx, 1);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (item.k === "implicit" && item.ineq) {
        const op = item.ineq.op;
        const cell = 3;
        ctx.fillStyle = item.color;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        for (let sy = 0; sy < h; sy += cell) {
          let run = -1;
          for (let sx = 0; sx <= w; sx += cell) {
            const v = sx < w ? item.F(x0 + (sx + cell / 2) / view.ppu, y1 - (sy + cell / 2) / view.ppu) : NaN;
            const inside = op === "<" || op === "<=" ? v < 0 : v > 0;
            if (inside && run < 0) run = sx;
            if (!inside && run >= 0) { ctx.rect(run, sy, sx - run, cell); run = -1; }
          }
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // curves
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const { item, segs } of computed.geo) {
      if (item.k === "points" || item.k === "image") continue;
      const strict = item.k === "implicit" ? item.ineq && item.ineq.op.length === 1 : item.ineq?.strict;
      ctx.strokeStyle = item.color;
      ctx.lineWidth = item.rowId === selected ? 3.5 : 2.5;
      ctx.setLineDash(strict ? [10, 8] : []);
      ctx.beginPath();
      let last: Pt | null = null;
      for (const [a, b] of segs) {
        const sa = toScreen(a[0], Math.max(Math.min(a[1], y1 + 1e4 / view.ppu), y0 - 1e4 / view.ppu));
        const sb = toScreen(b[0], Math.max(Math.min(b[1], y1 + 1e4 / view.ppu), y0 - 1e4 / view.ppu));
        if (!last || last[0] !== a[0] || last[1] !== a[1]) ctx.moveTo(sa[0], sa[1]);
        ctx.lineTo(sb[0], sb[1]);
        last = b;
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // points
    for (const { item } of computed.geo) {
      if (item.k !== "points") continue;
      ctx.fillStyle = item.color;
      for (const [x, y] of item.pts) {
        const [sx, sy] = toScreen(x, y);
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        ctx.beginPath();
        ctx.arc(sx, sy, item.rowId === selected ? 6 : 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // points of interest for the selected expression
    if (selected) {
      for (const p of computed.pois) {
        if (!p.rowIds.includes(selected)) continue;
        const [sx, sy] = toScreen(p.x, p.y);
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#9a9a9a";
        ctx.stroke();
      }
    }
    // pinned labels + trace
    const label = (p: Pt, color: string, filled: boolean) => {
      const [sx, sy] = toScreen(p[0], p[1]);
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fillStyle = filled ? color : "#fff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = filled ? color : "#6b6b6b";
      ctx.stroke();
      const text = `(${fmtCoord(p[0])}, ${fmtCoord(p[1])})`;
      ctx.font = FONT;
      const tw = ctx.measureText(text).width;
      let bx = sx + 10;
      let by = sy - 30;
      if (bx + tw + 14 > w) bx = sx - tw - 24;
      if (by < 2) by = sy + 10;
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#bdbdbd";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw + 14, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1a1a1a";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx + 7, by + 11);
    };
    pins.forEach((p) => label(p, "#6b6b6b", false));
    if (trace) label(trace.p, trace.color, true);
  }, [computed, size, view, selected, pins, trace, showGrid, toScreen, imgTick]);

  // ---------- interaction ----------
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<{ mode: "pan" | "trace" | "pinch" | "image" | "none"; start: Pt; view: View; moved: boolean; dist?: number; mid?: Pt; rowId?: string; origin?: Pt }>({ mode: "none", start: [0, 0], view, moved: false });

  const hitTest = (sx: number, sy: number) => {
    // POIs first
    for (const p of poisRef.current) {
      if (selected && !p.rowIds.includes(selected)) continue;
      if (!selected) continue;
      const [px, py] = toScreen(p.x, p.y);
      if (Math.hypot(px - sx, py - sy) < 12) return { poi: p };
    }
    let best: { d: number; rowId: string; p: Pt; color: string } | null = null;
    for (const { item, segs } of geoRef.current) {
      if (item.k === "points") {
        for (const [x, y] of item.pts) {
          const [px, py] = toScreen(x, y);
          const d = Math.hypot(px - sx, py - sy);
          if (d < 12 && (!best || d < best.d)) best = { d, rowId: item.rowId, p: [x, y], color: item.color };
        }
        continue;
      }
      if (item.k === "fx") {
        const [x] = toWorld(sx, sy);
        const y = item.f(x);
        if (!isFinite(y)) continue;
        const d = Math.abs(toScreen(x, y)[1] - sy);
        if (d < 12 && (!best || d < best.d)) best = { d, rowId: item.rowId, p: [x, y], color: item.color };
        continue;
      }
      for (const [a, b] of segs) {
        const [ax, ay] = toScreen(a[0], a[1]);
        const [bx, by] = toScreen(b[0], b[1]);
        const L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((sx - ax) * (bx - ax) + (sy - ay) * (by - ay)) / L2));
        const qx = ax + t * (bx - ax), qy = ay + t * (by - ay);
        const d = Math.hypot(qx - sx, qy - sy);
        if (d < 12 && (!best || d < best.d)) best = { d, rowId: item.rowId, p: toWorld(qx, qy), color: item.color };
      }
    }
    return best ? { curve: best } : null;
  };

  const local = (e: React.PointerEvent | PointerEvent | WheelEvent): Pt => {
    const r = canvas.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  const onDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { mode: "pinch", start: p, view, moved: true, dist: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      setTrace(null);
      return;
    }
    const hit = hitTest(p[0], p[1]);
    if (hit?.curve) {
      gesture.current = { mode: "trace", start: p, view, moved: false, rowId: hit.curve.rowId };
      onSelect(hit.curve.rowId);
      setTrace({ p: snapToPoi(hit.curve.p, hit.curve.rowId), color: hit.curve.color });
    } else {
      const [wx, wy] = toWorld(p[0], p[1]);
      const img = [...geoRef.current].reverse().map((g) => g.item).find((it) => it.k === "image" && Math.abs(wx - it.cx) <= it.w / 2 && Math.abs(wy - it.cy) <= it.h / 2);
      if (img && img.k === "image" && onImageMove) {
        onSelect(img.rowId);
        gesture.current = { mode: "image", start: p, view, moved: false, rowId: img.rowId, origin: [img.cx, img.cy] };
      } else gesture.current = { mode: "pan", start: p, view, moved: false };
    }
  };
  const snapToPoi = (p: Pt, rowId: string): Pt => {
    const [sx, sy] = toScreen(p[0], p[1]);
    for (const q of poisRef.current) {
      if (!q.rowIds.includes(rowId)) continue;
      const [qx, qy] = toScreen(q.x, q.y);
      if (Math.hypot(qx - sx, qy - sy) < 8) return [q.x, q.y];
    }
    return p;
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    const g = gesture.current;
    if (g.mode === "pinch" && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const k = dist / (g.dist || dist);
      const ppu = Math.min(Math.max(g.view.ppu * k, 1e-6), 1e9);
      const mid = g.mid!;
      const wx = g.view.cx + (mid[0] - size.w / 2) / g.view.ppu;
      const wy = g.view.cy - (mid[1] - size.h / 2) / g.view.ppu;
      onView({ ppu, cx: wx - (mid[0] - size.w / 2) / ppu, cy: wy + (mid[1] - size.h / 2) / ppu });
      return;
    }
    if (Math.hypot(p[0] - g.start[0], p[1] - g.start[1]) > 3) g.moved = true;
    if (g.mode === "image" && g.moved && g.origin && g.rowId) {
      onImageMove?.(g.rowId, g.origin[0] + (p[0] - g.start[0]) / view.ppu, g.origin[1] - (p[1] - g.start[1]) / view.ppu);
    } else if (g.mode === "pan" && g.moved) {
      onView({ ...g.view, cx: g.view.cx - (p[0] - g.start[0]) / g.view.ppu, cy: g.view.cy + (p[1] - g.start[1]) / g.view.ppu });
    } else if (g.mode === "trace") {
      const item = geoRef.current.find((q) => q.item.rowId === g.rowId)?.item;
      if (item?.k === "fx") {
        const [x] = toWorld(p[0], p[1]);
        const y = item.f(x);
        if (isFinite(y)) setTrace({ p: snapToPoi([x, y], item.rowId), color: item.color });
      } else {
        const hit = hitTest(p[0], p[1]);
        if (hit?.curve && hit.curve.rowId === g.rowId) setTrace({ p: snapToPoi(hit.curve.p, g.rowId), color: hit.curve.color });
      }
    }
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (pointers.current.size > 0) return;
    if (g.mode === "trace") {
      // leave a label behind when released on a point of interest or a plotted point
      if (trace) {
        const isPoi = poisRef.current.some((q) => q.x === trace.p[0] && q.y === trace.p[1]);
        const item = geoRef.current.find((q) => q.item.rowId === g.rowId)?.item;
        if (isPoi || item?.k === "points") setPins((ps) => (ps.some((q) => q[0] === trace.p[0] && q[1] === trace.p[1]) ? ps.filter((q) => q[0] !== trace.p[0] || q[1] !== trace.p[1]) : [...ps, trace.p]));
      }
      setTrace(null);
    } else if (g.mode === "pan" && !g.moved) {
      const p = local(e);
      const hit = hitTest(p[0], p[1]);
      if (hit?.poi) {
        const q: Pt = [hit.poi.x, hit.poi.y];
        setPins((ps) => (ps.some((r) => r[0] === q[0] && r[1] === q[1]) ? ps.filter((r) => r[0] !== q[0] || r[1] !== q[1]) : [...ps, q]));
      } else {
        onSelect(null);
        setPins([]);
      }
    }
    gesture.current = { mode: "none", start: [0, 0], view, moved: false };
  };

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const k = Math.pow(1.0018, -e.deltaY * (e.deltaMode === 1 ? 30 : 1));
      const ppu = Math.min(Math.max(view.ppu * k, 1e-6), 1e9);
      const wx = view.cx + (mx - size.w / 2) / view.ppu;
      const wy = view.cy - (my - size.h / 2) / view.ppu;
      onView({ ppu, cx: wx - (mx - size.w / 2) / ppu, cy: wy + (my - size.h / 2) / ppu });
    };
    cv.addEventListener("wheel", onWheel, { passive: false });
    return () => cv.removeEventListener("wheel", onWheel);
  }, [view, size, onView]);

  const zoom = (k: number) => onView({ ...view, ppu: Math.min(Math.max(view.ppu * k, 1e-6), 1e9) });
  const isHome = Math.abs(view.cx - homeView.cx) < 1e-9 && Math.abs(view.cy - homeView.cy) < 1e-9 && Math.abs(view.ppu - homeView.ppu) < 1e-9;

  return (
    <div ref={wrap} className="relative h-full w-full overflow-hidden bg-white">
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full touch-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        aria-label="Graph"
        role="img"
      />
      <div className="absolute right-2 top-2 flex flex-col gap-1.5">
        <GraphButton label="Zoom in" onClick={() => zoom(1.5)}><path d="M12 5v14M5 12h14" /></GraphButton>
        <GraphButton label="Zoom out" onClick={() => zoom(1 / 1.5)}><path d="M5 12h14" /></GraphButton>
        {!isHome ? (
          <GraphButton label="Default viewport" onClick={() => onView(homeView)}><path d="M4 11l8-7 8 7M6 9.5V20h12V9.5" /></GraphButton>
        ) : null}
      </div>
    </div>
  );
}

export function GraphButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex h-[34px] w-[34px] items-center justify-center rounded-[5px] border shadow-[0_1px_3px_rgba(0,0,0,0.12)] transition ${active ? "border-[#2f72dc] bg-[#e8f0fd] text-[#2f72dc]" : "border-[#cfcfcf] bg-white text-[#444] hover:bg-[#f5f5f5]"}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}
