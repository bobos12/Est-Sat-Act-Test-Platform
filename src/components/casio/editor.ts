import { type Node, type Tpl, tpl } from "./expr";

/* Cursor = path of [node index, slot index] pairs into the tree, plus a position in that list. */
export type Cursor = { path: [number, number][]; pos: number };
export type Ed = { nodes: Node[]; cur: Cursor };
export const emptyEd = (): Ed => ({ nodes: [], cur: { path: [], pos: 0 } });

const clone = (n: Node[]): Node[] => n.map((x) => (x.k === "t" ? x : { ...x, s: x.s.map(clone) }));

function listAt(nodes: Node[], path: [number, number][]): Node[] {
  let l = nodes;
  for (const [i, s] of path) {
    const n = l[i];
    if (!n || n.k !== "tpl") return l;
    l = n.s[s];
  }
  return l;
}

export function insert(ed: Ed, n: Node): Ed {
  const nodes = clone(ed.nodes);
  const l = listAt(nodes, ed.cur.path);
  l.splice(ed.cur.pos, 0, n);
  if (n.k === "tpl") return { nodes, cur: { path: [...ed.cur.path, [ed.cur.pos, 0]], pos: 0 } };
  return { nodes, cur: { path: ed.cur.path, pos: ed.cur.pos + 1 } };
}
export function insertMany(ed: Ed, ns: Node[]): Ed {
  let e = ed;
  for (const n of ns) e = n.k === "tpl" ? insertFilled(e, n) : insert(e, n);
  return e;
}
/** Insert a template that already has content; cursor ends after it. */
function insertFilled(ed: Ed, n: Node): Ed {
  const nodes = clone(ed.nodes);
  listAt(nodes, ed.cur.path).splice(ed.cur.pos, 0, n);
  return { nodes, cur: { path: ed.cur.path, pos: ed.cur.pos + 1 } };
}
/** Insert a template; for "frac" after a number in Math mode the fx-991EX starts empty. */
export const insertTpl = (ed: Ed, f: Tpl) => insert(ed, tpl(f));

export function del(ed: Ed): Ed {
  const nodes = clone(ed.nodes);
  const { path, pos } = ed.cur;
  const l = listAt(nodes, path);
  if (pos > 0) {
    const prev = l[pos - 1];
    if (prev.k === "tpl") {
      // DEL right after a template removes the template, keeping what was inside
      const inner = prev.s.flat();
      l.splice(pos - 1, 1, ...inner);
      return { nodes, cur: { path, pos: pos - 1 + inner.length } };
    }
    l.splice(pos - 1, 1);
    return { nodes, cur: { path, pos: pos - 1 } };
  }
  if (!path.length) return ed;
  const [pi, ps] = path[path.length - 1];
  const parentPath = path.slice(0, -1);
  const parent = listAt(nodes, parentPath);
  const t = parent[pi];
  if (t.k !== "tpl") return ed;
  if (ps > 0) return { nodes, cur: { path: [...parentPath, [pi, ps - 1]], pos: t.s[ps - 1].length } };
  const inner = t.s.flat();
  parent.splice(pi, 1, ...inner);
  return { nodes, cur: { path: parentPath, pos: pi } };
}

export function left(ed: Ed): Ed {
  const { path, pos } = ed.cur;
  const l = listAt(ed.nodes, path);
  if (pos > 0) {
    const prev = l[pos - 1];
    if (prev.k === "tpl") {
      const s = prev.s.length - 1;
      return { ...ed, cur: { path: [...path, [pos - 1, s]], pos: prev.s[s].length } };
    }
    return { ...ed, cur: { path, pos: pos - 1 } };
  }
  if (!path.length) {
    // wrap to the end (Casio behaviour)
    return { ...ed, cur: { path: [], pos: ed.nodes.length } };
  }
  const [pi, ps] = path[path.length - 1];
  const pp = path.slice(0, -1);
  if (ps > 0) {
    const t = listAt(ed.nodes, pp)[pi] as Extract<Node, { k: "tpl" }>;
    return { ...ed, cur: { path: [...pp, [pi, ps - 1]], pos: t.s[ps - 1].length } };
  }
  return { ...ed, cur: { path: pp, pos: pi } };
}
export function right(ed: Ed): Ed {
  const { path, pos } = ed.cur;
  const l = listAt(ed.nodes, path);
  if (pos < l.length) {
    const n = l[pos];
    if (n.k === "tpl") return { ...ed, cur: { path: [...path, [pos, 0]], pos: 0 } };
    return { ...ed, cur: { path, pos: pos + 1 } };
  }
  if (!path.length) return { ...ed, cur: { path: [], pos: 0 } };
  const [pi, ps] = path[path.length - 1];
  const pp = path.slice(0, -1);
  const t = listAt(ed.nodes, pp)[pi] as Extract<Node, { k: "tpl" }>;
  if (ps < t.s.length - 1) return { ...ed, cur: { path: [...pp, [pi, ps + 1]], pos: 0 } };
  return { ...ed, cur: { path: pp, pos: pi + 1 } };
}
/** ▲/▼ inside a fraction or a two-level template moves between its slots; returns null when not applicable. */
export function vertical(ed: Ed, dir: -1 | 1): Ed | null {
  const path = ed.cur.path;
  for (let d = path.length - 1; d >= 0; d--) {
    const [pi, ps] = path[d];
    const pp = path.slice(0, d);
    const t = listAt(ed.nodes, pp)[pi] as Extract<Node, { k: "tpl" }>;
    const pairs: Partial<Record<Tpl, [number, number]>> = { frac: [0, 1], mixed: [1, 2], integ: [2, 1], sum: [2, 1], prod: [2, 1] };
    const pr = pairs[t.f];
    if (!pr) continue;
    const target = dir < 0 ? pr[0] : pr[1];
    if (ps === target || (ps !== pr[0] && ps !== pr[1])) continue;
    return { ...ed, cur: { path: [...pp, [pi, target]], pos: Math.min(ed.cur.pos, t.s[target].length) } };
  }
  return null;
}
export const isEmpty = (ed: Ed) => ed.nodes.length === 0;
export const atEnd = (ed: Ed): Ed => ({ ...ed, cur: { path: [], pos: ed.nodes.length } });
export const fromNodes = (nodes: Node[]): Ed => atEnd({ nodes: clone(nodes), cur: { path: [], pos: 0 } });
