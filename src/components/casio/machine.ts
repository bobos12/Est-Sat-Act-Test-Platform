import { valLines, numNodes, cellStr, exactShown, type OutOpts } from "./display";
import { type Ed, atEnd, del, emptyEd, fromNodes, insert, isEmpty, left, right, vertical } from "./editor";
import { type Ctx, type Mat, type Node, type Tpl, type Val, type Vec, evaluate, isMat, isNum, isVec, parse, setRnd, solve, tok, tpl } from "./expr";
import { CalcError, D, type Num, type NumFormat, decToFrac, exRat, fmtReal, isReal, num, ratNum, mathErr } from "./num";
import {
  STAT_TYPES, type StatType, binomCD, binomPD, estimate, inequality, invNorm, normCD, normPD, poisCD, poisPD, polyRoots, quadExtremum, simul, statCompute, toNum,
} from "./solvers";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
export type Mode = "COMP" | "CMPLX" | "BASE" | "MAT" | "VCT" | "STAT" | "DIST" | "SHEET" | "TABLE" | "EQN" | "INEQ" | "RATIO";
/** fx-991ES PLUS [MODE] menu. */
export const MODES: { id: Mode; key: string; label: string }[] = [
  { id: "COMP", key: "1", label: "COMP" },
  { id: "CMPLX", key: "2", label: "CMPLX" },
  { id: "STAT", key: "3", label: "STAT" },
  { id: "BASE", key: "4", label: "BASE-N" },
  { id: "EQN", key: "5", label: "EQN" },
  { id: "MAT", key: "6", label: "MATRIX" },
  { id: "TABLE", key: "7", label: "TABLE" },
  { id: "VCT", key: "8", label: "VECTOR" },
];
export type Setup = {
  io: "MM" | "MD" | "LL" | "LD";
  angle: "deg" | "rad" | "gra";
  fmt: NumFormat;
  engSym: boolean;
  mixed: boolean;
  polar: boolean;
  freq: boolean;
  autoCalc: boolean;
  showFormula: boolean;
  cplxRoots: boolean;
  tableG: boolean;
  decComma: boolean;
};
const DEFAULT_SETUP: Setup = { io: "MM", angle: "deg", fmt: { kind: "norm", n: 1 }, engSym: false, mixed: false, polar: false, freq: false, autoCalc: true, showFormula: false, cplxRoots: true, tableG: false, decComma: false };

export type OutLine = { label: string; nodes?: Node[]; text?: string; mat?: Num[][]; vec?: Num[] };
type ListItem = { label: string; run: () => void };
export type GridView = {
  title?: string;
  cols: string[];
  rowLabels?: string[];
  rows: number;
  cell: (r: number, c: number) => string;
  /** exact (fraction/√/π) cell content in Natural display, when it applies */
  cellNodes?: (r: number, c: number) => Node[] | null;
  sel: [number, number];
  readOnly?: boolean;
  /** bottom line: value / formula of the selected cell */
  footer?: () => Node[] | null;
  colWidth?: number;
  vertical?: boolean; // form layout: "label: value" per row
};
type Grid = GridView & {
  set?: (r: number, c: number, ed: Ed) => void;
  canGrow?: boolean;
  maxRows?: number;
  exec?: () => void;
  ac?: () => void;
  optn?: () => void;
  delRow?: (r: number) => void;
  insRow?: (r: number) => void;
  rawEdit?: boolean; // spreadsheet: keep formulas as nodes
};
export type Screen =
  | { t: "calc" }
  | { t: "menu"; sel: number }
  | { t: "list"; title?: string; items: ListItem[]; page: number; sel: number; back: () => void; cols?: number; zero?: boolean }
  | { t: "grid"; g: Grid }
  | { t: "out"; lines: OutLine[]; sel: number; back: () => void; next?: () => void; title?: string }
  | { t: "prompt"; label: string; value: Node[]; done: (v: Num | null) => void; cancel: () => void; raw?: boolean }
  | { t: "msg"; lines: string[]; back: () => void; yes?: () => void };

type Hist = { nodes: Node[]; result: Val };

/* ------------------------------------------------------------------ */
/* Constants (CODATA, as on the fx-991EX) and conversions               */
/* ------------------------------------------------------------------ */
export const CONSTS: [string, string, string][] = [
  ["mp", "proton mass", "1.672621898E-27"], ["mn", "neutron mass", "1.674927471E-27"], ["me", "electron mass", "9.10938356E-31"],
  ["mμ", "muon mass", "1.883531594E-28"], ["a₀", "Bohr radius", "5.2917721067E-11"], ["h", "Planck constant", "6.626070040E-34"],
  ["μN", "nuclear magneton", "5.050783699E-27"], ["μB", "Bohr magneton", "9.274009994E-24"], ["ħ", "reduced Planck", "1.054571800E-34"],
  ["α", "fine-structure", "7.2973525664E-3"], ["re", "electron radius", "2.8179403227E-15"], ["λc", "Compton wavelength", "2.4263102367E-12"],
  ["γp", "proton gyromag.", "2.675221900E8"], ["λcp", "proton Compton", "1.32140985396E-15"], ["λcn", "neutron Compton", "1.31959090481E-15"],
  ["R∞", "Rydberg constant", "10973731.568508"], ["u", "atomic mass unit", "1.660539040E-27"], ["μp", "proton mag. mom.", "1.4106067873E-26"],
  ["μe", "electron mag. mom.", "-9.284764620E-24"], ["μn", "neutron mag. mom.", "-9.66236E-27"], ["μμ", "muon mag. mom.", "-4.49044826E-26"],
  ["F", "Faraday constant", "96485.33289"], ["e", "elementary charge", "1.6021766208E-19"], ["NA", "Avogadro constant", "6.022140857E23"],
  ["k", "Boltzmann constant", "1.38064852E-23"], ["Vm", "molar volume", "22.710947E-3"], ["R", "molar gas constant", "8.3144598"],
  ["C₀", "speed of light", "299792458"], ["C₁", "1st radiation const", "3.741771790E-16"], ["C₂", "2nd radiation const", "1.43877736E-2"],
  ["σ", "Stefan-Boltzmann", "5.670367E-8"], ["ε₀", "electric constant", "8.854187817E-12"], ["μ₀", "magnetic constant", "1.2566370614E-6"],
  ["φ₀", "mag. flux quantum", "2.067833831E-15"], ["g", "standard gravity", "9.80665"], ["G₀", "conductance quantum", "7.7480917310E-5"],
  ["Z₀", "char. impedance", "376.730313461"], ["t", "Celsius temperature", "273.15"], ["G", "Newtonian constant", "6.67408E-11"],
  ["atm", "standard atmosphere", "101325"], ["RK", "von Klitzing const", "25812.8074555"], ["KJ", "Josephson constant", "4.835978525E14"],
  ["mτ", "tau mass", "3.16747E-27"], ["lP", "Planck length", "1.616229E-35"], ["tP", "Planck time", "5.39116E-44"],
  ["RK-90", "conv. von Klitzing", "25812.807"], ["KJ-90", "conv. Josephson", "4.835979E14"],
];
/** CONST menu categories, as grouped on the fx-991EX. */
const CONST_GROUPS: [string, string[]][] = [
  ["Universal", ["h", "ħ", "C₀", "ε₀", "μ₀", "Z₀", "G", "lP", "tP"]],
  ["Electromagnetic", ["μN", "μB", "e", "φ₀", "G₀", "KJ", "RK"]],
  ["Atomic&Nuclear", ["mp", "mn", "me", "mμ", "a₀", "α", "re", "λc", "γp", "λcp", "λcn", "R∞", "μp", "μe", "μn", "μμ", "mτ"]],
  ["Physico-Chem", ["u", "F", "NA", "k", "Vm", "R", "C₁", "C₂", "σ"]],
  ["Adopted Values", ["g", "atm", "RK-90", "KJ-90"]],
  ["Other", ["t"]],
];
const CV = (a: string, b: string, k: string): [string, string][] => [[`${a}▶${b}`, `${k}:0`], [`${b}▶${a}`, `${new D(1).div(k).toString()}:0`]];
export const CONVS: [string, string][] = [
  ...CV("in", "cm", "2.54"), ...CV("ft", "m", "0.3048"), ...CV("yd", "m", "0.9144"), ...CV("mile", "km", "1.609344"),
  ...CV("n mile", "m", "1852"), ...CV("acre", "m²", "4046.856422"), ...CV("gal(US)", "L", "3.785411784"), ...CV("gal(UK)", "L", "4.54609"),
  ...CV("pc", "km", "3.085677581E13"), ...CV("km/h", "m/s", "0.2777777777777777777777"), ...CV("oz", "g", "28.34952313"), ...CV("lb", "kg", "0.45359237"),
  ...CV("atm", "Pa", "101325"), ...CV("mmHg", "Pa", "133.322368"), ...CV("hp", "kW", "0.746"), ...CV("kgf/cm²", "Pa", "98066.5"),
  ...CV("kgf•m", "J", "9.80665"), ...CV("lbf/in²", "kPa", "6.894757293"),
  ["°F▶°C", `${new D(5).div(9).toString()}:${new D(-160).div(9).toString()}`], ["°C▶°F", "1.8:32"],
  ...CV("J", "cal", "0.2388915"),
];
const ENG_SYMS: [string, number][] = [["k", 3], ["M", 6], ["G", 9], ["T", 12], ["P", 15], ["m", -3], ["μ", -6], ["n", -9], ["p", -12], ["f", -15]];

/* ------------------------------------------------------------------ */
/* Key → token tables                                                   */
/* ------------------------------------------------------------------ */
const SHIFT: Record<string, string> = {
  MODE: "SETUP", CALC: "SOLVE", INT: "DERIV", INV: "FACTORIAL", LOGAB: "SUM", FRAC: "MIXED", SQRT: "CBRT", SQ: "CUBE", POW: "ROOT", LOG: "TENPOW", LN: "EXP",
  NEG: "ANGLE", DMS: "FACT", HYP: "ABS", SIN: "ASIN", COS: "ACOS", TAN: "ATAN", RCL: "STO", ENG: "ENGL", LP: "PCT", RP: "COMMA",
  SD: "ABCD", MPLUS: "MMINUS", "7": "CONST", "8": "CONV", "9": "RESET", DEL: "INS", AC: "OFF", "4": "MATMENU", "5": "VCTMENU",
  "1": "STATMENU", "2": "CMPLXMENU", "3": "BASEMENU", MUL: "NPR", DIV: "NCR", ADD: "POL", SUB: "REC", "0": "RND", DOT: "RAN", EXP10: "PI", ANS: "DRG",
};
const ALPHA: Record<string, string> = {
  CALC: "EQUALS", INT: "COLON", NEG: "vA", DMS: "vB", HYP: "vC", SIN: "vD", COS: "vE", TAN: "vF", LP: "vx", RP: "vy", MPLUS: "vM",
  ENG: "IMAG", DOT: "RANINT", EXP10: "EULER",
};
/** Variable keys usable directly after STO / RCL. */
const VAR_KEYS: Record<string, string> = { NEG: "A", DMS: "B", HYP: "C", SIN: "D", COS: "E", TAN: "F", LP: "x", RP: "y", MPLUS: "M" };
const MODE_MENUS = new Set(["MATMENU", "VCTMENU", "STATMENU", "CMPLXMENU", "BASEMENU"]);

function lineTokenForTpl(f: Tpl): Node[] {
  switch (f) {
    case "frac": case "mixed": return [tok("⌟")];
    case "sqrt": return [tok("√(")];
    case "root": return [tok("ˣ√(")];
    case "pow": return [tok("^(")];
    case "log": return [tok("log_(")];
    case "e10": return [tok("10^(")];
    case "ee": return [tok("e^(")];
    case "abs": return [tok("Abs(")];
    case "deriv": return [tok("d/dx(")];
    case "integ": return [tok("∫(")];
    case "sum": return [tok("Σ(")];
    case "prod": return [tok("Π(")];
  }
}

/* ------------------------------------------------------------------ */
/* The machine                                                         */
/* ------------------------------------------------------------------ */
export class Casio {
  mode: Mode = "COMP";
  setup: Setup = { ...DEFAULT_SETUP };
  shift = false;
  alpha = false;
  sto = false;
  hyp = false;
  screens: Screen[] = [{ t: "calc" }];
  ed: Ed = emptyEd();
  result: OutLine[] | null = null;
  resultVal: Val | null = null;
  resultFlags = { dec: false, frac: false, dms: false, eng: null as number | null };
  error: { kind: string; ed: Ed } | null = null;
  hist: Hist[] = [];
  histIdx = -1;
  vars: Record<string, Num> = Object.fromEntries(["A", "B", "C", "D", "E", "F", "x", "y", "M"].map((k) => [k, ratNum(0)]));
  ans: Val = ratNum(0);
  mats: Record<string, Mat | null> = { A: null, B: null, C: null, D: null, Ans: null };
  vcts: Record<string, Vec | null> = { A: null, B: null, C: null, D: null, Ans: null };
  radix: 2 | 8 | 10 | 16 = 10;
  // statistics
  statType: StatType = "1";
  statRows: { x: Num | null; y: Num | null; f: Num | null }[] = [];
  // table
  tableF: Node[] = [];
  tableG: Node[] = [];
  tableRange = { start: ratNum(1), end: ratNum(5), step: ratNum(1) };
  // spreadsheet
  sheet: Record<string, { nodes: Node[]; formula: boolean }> = {};
  sheetVals: Record<string, Num | "ERR"> = {};
  // equation / inequality / ratio
  eqCoefs: Num[][] = [];
  ratio = { kind: 0, v: [ratNum(0), ratNum(0), ratNum(0)] };
  // listeners
  private listeners = new Set<() => void>();
  version = 0;

  constructor() {
    setRnd((a) => this.rnd(a));
  }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private emit() { this.version++; this.listeners.forEach((f) => f()); }

  get screen(): Screen { return this.screens[this.screens.length - 1]; }
  private push(s: Screen) { this.screens.push(s); }
  private replace(s: Screen) { this.screens[this.screens.length - 1] = s; }
  private home() { this.screens = [{ t: "calc" }]; }

  get mathIn() { return this.setup.io === "MM" || this.setup.io === "MD"; }
  get mathOut() { return this.setup.io === "MM"; }
  outOpts(extra: Partial<OutOpts> = {}): OutOpts {
    return {
      mathO: this.mathIn, fmt: this.setup.fmt, eng: false, mixed: this.setup.mixed, polar: this.setup.polar,
      angle: this.setup.angle, base: this.mode === "BASE" ? this.radix : null, ...extra,
    };
  }
  ctx(): Ctx {
    return {
      angle: this.setup.angle, complex: this.mode === "CMPLX", base: this.mode === "BASE" ? { radix: this.radix } : null,
      vars: this.vars, ans: this.ans, mats: { ...this.mats }, vcts: { ...this.vcts }, stat: this.mode === "STAT" ? this.statVars() : null,
      deadline: Date.now() + 8000,
    };
  }
  rnd(a: Num): Num {
    const f = this.setup.fmt;
    if (f.kind === "fix") return num(a.re.toDecimalPlaces(f.n, 4), a.im.toDecimalPlaces(f.n, 4));
    if (f.kind === "sci") return num(a.re.toSignificantDigits(f.n || 10, 4));
    return num(a.re.toSignificantDigits(10, 4));
  }

  /* ------------------------------ key entry ----------------------------- */
  press(key: string) {
    try {
      this.handle(key);
    } catch (e) {
      if (e instanceof CalcError) this.showError(e.kind);
      else { console.error(e); this.showError("Math ERROR"); }
    }
    this.emit();
  }
  private showError(kind: string) {
    this.error = { kind, ed: this.ed };
  }

  /** CONST / CONV: the ES PLUS takes a two-digit code (01–40). */
  code: { kind: "CONST" | "CONV"; digits: string } | null = null;
  rcl = false;
  private handle(key: string) {
    if (key === "ON") { this.shift = this.alpha = this.sto = this.rcl = false; this.code = null; this.error = null; this.home(); this.ed = emptyEd(); this.result = null; return; }
    if (this.error) {
      if (key === "AC") { this.error = null; this.ed = emptyEd(); this.result = null; return; }
      if (key === "LEFT" || key === "RIGHT") { this.error = null; this.result = null; this.ed = atEnd(this.ed); return; }
      if (key === "SHIFT" || key === "ALPHA") { /* fallthrough to toggle */ } else return;
    }
    if (key === "SHIFT") { this.shift = !this.shift; this.alpha = false; return; }
    if (key === "ALPHA") { this.alpha = !this.alpha; this.shift = false; return; }
    let act = key;
    if (this.shift) act = SHIFT[key] ?? "NOP";
    else if (this.alpha) act = ALPHA[key] ?? "NOP";
    const wasShift = this.shift, wasAlpha = this.alpha;
    this.shift = false;
    this.alpha = false;
    if (act === "NOP") return;
    if (this.code) {
      if (act === "AC") { this.code = null; return; }
      if (!/^[0-9]$/.test(act)) return;
      this.code.digits += act;
      if (this.code.digits.length < 2) return;
      const { kind, digits } = this.code;
      this.code = null;
      const i = +digits - 1;
      if (kind === "CONST") { const c = CONSTS[i]; if (!c || i >= 40) return; this.insertTok(tok(`c:${c[0]}:${c[2]}`)); }
      else { const c = CONVS[i]; if (!c) return; this.insertTok(tok(`conv:${c[1]}:${c[0]}`)); }
      return;
    }
    if (this.rcl && !wasShift && !wasAlpha) {
      this.rcl = false;
      const v = VAR_KEYS[key];
      if (v) {
        this.home();
        this.ed = emptyEd();
        this.resultVal = this.vars[v];
        this.result = [{ label: `${v === "x" ? "X" : v === "y" ? "Y" : v}=`, nodes: numNodes(this.vars[v], this.outOpts()) }];
        return;
      }
    }
    if (this.sto && !wasShift) {
      this.sto = false;
      const v = VAR_KEYS[key];
      if (v) return this.store(v);
      if (key === "AC") return;
    }
    if (act === "MODE") { this.home(); this.list(undefined, MODES.map((md) => ({ label: md.label, run: () => this.setMode(md.id) })), undefined, 2); return; }
    if (act === "CONST" || act === "CONV") { if (this.screen.t === "calc" || this.screen.t === "prompt" || this.gridEd) { this.code = { kind: act, digits: "" }; } return; }
    if (MODE_MENUS.has(act)) {
      if (this.screen.t === "grid" && this.screen.g.optn && !this.gridEd) return this.screen.g.optn();
      if (this.screen.t === "calc") return this.modeMenu(act);
      return;
    }
    if (act === "SETUP") return this.openSetup();
    if (act === "RESET") return this.openReset();
    if (act === "OFF") { this.home(); this.ed = emptyEd(); this.result = null; return; }
    const s = this.screen;
    switch (s.t) {
      case "menu": return;
      case "list": return this.listKey(s, key);
      case "out": return this.outKey(s, act);
      case "msg":
        if (s.yes) { if (act === "EQ") { this.screens.pop(); s.yes(); } else if (act === "AC") { this.screens.pop(); s.back(); } return; }
        if (act === "AC" || act === "EQ" || act === "LEFT") { this.screens.pop(); s.back(); }
        return;
      case "prompt": return this.promptKey(s, act, key);
      case "grid": return this.gridKey(s.g, act, key);
      case "calc": return this.calcKey(act, key, wasAlpha);
    }
  }

  /* ------------------------------ editing ------------------------------- */
  /** Applies an editing action to `ed`. Returns null when the action is not an edit. */
  private edit(ed: Ed, act: string, key: string): Ed | null {
    const base = this.mode === "BASE";
    const ins = (...ns: Node[]) => { let e = ed; for (const n of ns) e = insert(e, n); return e; };
    const t = (f: Tpl) => (this.mathIn ? insert(ed, tpl(f)) : ins(...lineTokenForTpl(f)));
    if (base) {
      const hex: Record<string, string> = { NEG: "A", DMS: "B", HYP: "C", SIN: "D", COS: "E", TAN: "F" };
      if (hex[key] && act === key) return this.radix === 16 ? ins(tok(hex[key])) : ed;
    }
    if (/^[0-9]$/.test(act)) return base && +act >= this.radix ? ed : ins(tok(act));
    switch (act) {
      case "DOT": return base ? ed : ins(tok("."));
      case "ADD": return ins(tok("+"));
      case "SUB": return ins(tok("−"));
      case "MUL": return ins(tok(this.mode === "VCT" && false ? "·" : "×"));
      case "DIV": return ins(tok("÷"));
      case "NEG": return ins(tok("neg"));
      case "LP": return ins(tok("("));
      case "RP": return ins(tok(")"));
      case "COMMA": return ins(tok(","));
      case "PCT": return ins(tok("%"));
      case "EXP10": return ins(tok("E"));
      case "PI": return ins(tok("π"));
      case "EULER": return ins(tok("e"));
      case "ANS": return ins(tok("Ans"));
      case "FRAC": return t("frac");
      case "MIXED": return this.mathIn ? insert(ed, tpl("mixed")) : ins(tok("⌟"));
      case "SQRT": return t("sqrt");
      case "CBRT": return this.mathIn ? right(insert(insert(ed, tpl("root")), tok("3"))) : ins(tok("∛("));
      case "SQ": return ins(tok("²"));
      case "CUBE": return ins(tok("³"));
      case "POW": return t("pow");
      case "ROOT": return this.mathIn ? insert(ed, tpl("root")) : ins(tok("ˣ√("));
      case "LOG": return ins(tok("log("));
      case "LOGAB": return t("log");
      case "ABS": return t("abs");
      case "TENPOW": return this.mathIn ? insert(ed, tpl("e10")) : ins(tok("10^("));
      case "LN": return ins(tok("ln("));
      case "EXP": return this.mathIn ? insert(ed, tpl("ee")) : ins(tok("e^("));
      case "INV": return ins(tok("⁻¹"));
      case "FACTORIAL": return ins(tok("!"));
      case "SIN": case "COS": case "TAN": return ins(tok((this.hyp ? "" : "") + act.toLowerCase() + "("));
      case "ASIN": case "ACOS": case "ATAN": return ins(tok(act.toLowerCase() + "("));
      case "DMS": return ins(tok("dms"));
      case "ANGLE": return ins(tok("∠"));
      case "IMAG": return this.mode === "CMPLX" ? ins(tok("i")) : ed;
      case "NPR": return ins(tok("nPr"));
      case "NCR": return ins(tok("nCr"));
      case "POL": return ins(tok("Pol("));
      case "REC": return ins(tok("Rec("));
      case "RND": return ins(tok("Rnd("));
      case "RAN": return ins(tok("Ran#"));
      case "RANINT": return ins(tok("RanInt#("));
      case "INT": return t("integ");
      case "DERIV": return t("deriv");
      case "SUM": return t("sum");
      case "X": return ins(tok("x"));
      case "EQUALS": return ins(tok("="));
      case "COLON": return ins(tok(":"));
      case "vA": case "vB": case "vC": case "vD": case "vE": case "vF": case "vx": case "vy": case "vM": return ins(tok(act.slice(1)));
      case "DEL": return del(ed);
      case "LEFT": return left(ed);
      case "RIGHT": return right(ed);
    }
    return null;
  }

  /* ------------------------------ calc screen ---------------------------- */
  private calcKey(act: string, key: string, wasAlpha: boolean): void {
    // Base-N radix keys
    if (this.mode === "BASE" && !wasAlpha && ["SQ", "POW", "LOG", "LN"].includes(act)) {
      const r = ({ SQ: 10, POW: 16, LOG: 2, LN: 8 } as const)[act as "SQ"];
      this.radix = r;
      if (this.result && this.resultVal && isNum(this.resultVal)) this.renderResult();
      return;
    }
    if (act === "AC") { this.ed = emptyEd(); this.result = null; this.histIdx = -1; return; }
    if (act === "STO") { this.sto = true; return; }
    if (act === "RCL") { this.rcl = true; return; }
    if (act === "HYP") return this.openHyp();
    if (act === "DRG") return this.list(undefined, [{ label: "°", run: () => this.insertTok(tok("°")) }, { label: "r", run: () => this.insertTok(tok("ʳ")) }, { label: "g", run: () => this.insertTok(tok("ᵍ")) }], undefined, 2);
    if (act === "FACT") return this.factorize();
    if (act === "INS") return;
    if (act === "QR") return;
    if (act === "PREANS") return;
    if (act === "UP" || act === "DOWN") {
      const v = vertical(this.ed, act === "UP" ? -1 : 1);
      if (v && !this.result) { this.ed = v; return; }
      // replay history
      if (!this.hist.length) return;
      if (act === "UP") this.histIdx = this.histIdx < 0 ? this.hist.length - 1 : Math.max(0, this.histIdx - 1);
      else { if (this.histIdx < 0) return; this.histIdx = Math.min(this.hist.length - 1, this.histIdx + 1); }
      const h = this.hist[this.histIdx];
      this.ed = fromNodes(h.nodes);
      this.resultVal = h.result;
      this.resultFlags = { dec: false, frac: false, dms: false, eng: null };
      this.renderResult();
      return;
    }
    if (this.result) {
      // keys acting on the displayed result
      if (act === "SD") { this.resultFlags.dec = !this.resultFlags.dec; this.resultFlags.frac = !this.resultFlags.dec; this.renderResult(); return; }
      if (act === "ABCD") { this.setup.mixed = !this.setup.mixed; this.renderResult(); return; }
      if (act === "DMS" && this.mode !== "BASE") { this.resultFlags.dms = !this.resultFlags.dms; this.renderResult(); return; }
      if ((act === "ENG" || act === "ENGL") && this.mode !== "BASE") { this.engShift(act === "ENG" ? 1 : -1); return; }
      if (act === "EQ") return this.execute();
      if (act === "APPROX") return this.execute(true);
      if (act === "MPLUS" || act === "MMINUS") {
        const v = this.resultVal;
        if (v && isNum(v)) {
          this.vars.M = act === "MPLUS" ? addN(this.vars.M, v) : subN(this.vars.M, v);
        }
        return;
      }
      if (act === "LEFT" || act === "RIGHT") {
        this.result = null;
        this.ed = act === "LEFT" ? atEnd(this.ed) : { ...this.ed, cur: { path: [], pos: 0 } };
        return;
      }
      if (act === "CALC" || act === "SOLVE") { this.result = null; return this.calcKey(act, key, wasAlpha); }
      // operators continue from Ans; anything else starts a new expression
      const continues = ["ADD", "SUB", "MUL", "DIV", "SQ", "CUBE", "INV", "FACTORIAL", "POW", "ROOT", "PCT", "NPR", "NCR", "DMS", "ANGLE"].includes(act);
      const isEdit = this.edit(emptyEd(), act, key);
      if (!isEdit && act !== "DEL") return;
      this.result = null;
      this.histIdx = -1;
      this.ed = emptyEd();
      if (act === "DEL") return;
      if (continues && act !== "ROOT") this.ed = insert(this.ed, tok("Ans"));
      const e = this.edit(this.ed, act, key);
      if (e) this.ed = e;
      return;
    }
    if (act === "EQ") return this.execute();
    if (act === "APPROX") return this.execute(true);
    if (act === "CALC") return this.startCalc();
    if (act === "SOLVE") return this.startSolve();
    if (act === "MPLUS" || act === "MMINUS") {
      this.execute();
      const v = this.resultVal;
      if (v && isNum(v) && !this.error) this.vars.M = act === "MPLUS" ? addN(this.vars.M, v) : subN(this.vars.M, v);
      return;
    }
    if (act === "ENG") { this.execute(); if (!this.error) this.engShift(1); return; }
    if (act === "SD" || act === "ABCD") { this.execute(); if (!this.error && act === "SD") { this.resultFlags.dec = !this.resultFlags.dec; this.resultFlags.frac = !this.resultFlags.dec; this.renderResult(); } return; }
    const e = this.edit(this.ed, act, key);
    if (e) { this.ed = e; this.histIdx = -1; }
  }
  private engShift(dir: 1 | -1) {
    const v = this.resultVal;
    if (!v || !isNum(v) || !isReal(v)) return;
    const x = v.re;
    const e = x.isZero() ? 0 : x.abs().toExponential(9).split("e").map(Number)[1];
    const std = Math.floor(e / 3) * 3;
    const cur = this.resultFlags.eng;
    this.resultFlags.eng = cur === null ? (dir > 0 ? std : std + 3) : dir > 0 ? cur - 3 : cur + 3;
    this.renderResult();
  }

  private execute(approx = false) {
    if (isEmpty(this.ed)) {
      if (this.hist.length) this.ed = fromNodes(this.hist[this.hist.length - 1].nodes);
      else return;
    }
    const ctx = this.ctx();
    ctx.ans = this.ans;
    ctx.pair = null;
    const nodes = this.prep(this.ed.nodes);
    // matrix / vector assignment of results
    const v = evaluate(nodes, ctx);
    this.ans = v;
    if (isMat(v)) this.mats.Ans = v;
    if (isVec(v)) this.vcts.Ans = v;
    this.vars = ctx.vars;
    this.resultVal = v;
    const hasDms = JSON.stringify(this.ed.nodes).includes('"dms"');
    this.resultFlags = { dec: approx || this.setup.io === "MD" || this.setup.io === "LD", frac: false, dms: hasDms, eng: null };
    this.pair = ctx.pair ?? null;
    this.hist.push({ nodes: this.ed.nodes, result: v });
    if (this.hist.length > 30) this.hist.shift();
    this.histIdx = -1;
    this.renderResult();
    if (isMat(v) || isVec(v)) this.showMatResult(v);
  }
  private pair: Ctx["pair"] = null;
  /** Mode-specific preprocessing of the input (spreadsheet cell references). */
  private prep(nodes: Node[]): Node[] { return nodes; }

  renderResult() {
    const v = this.resultVal;
    if (!v) return;
    const f = this.resultFlags;
    const o = this.outOpts({ forceDec: f.dec, forceFrac: f.frac, dms: f.dms });
    if (f.eng !== null && isNum(v) && isReal(v)) {
      const mant = v.re.div(new D(10).pow(f.eng));
      const m = fmtReal(mant, { kind: "norm", n: 1 });
      const mStr = typeof m === "string" ? m : `${m.mant}E${m.exp}`;
      this.result = [{ label: "", nodes: [...[...mStr].map((c) => tok(c === "-" ? "−r" : c)), tok("×10"), { k: "tpl" as const, f: "pow" as const, s: [[...String(f.eng)].map((c) => tok(c === "-" ? "−r" : c))] }] }];
      return;
    }
    if (this.pair) {
      const [a, va, b, vb] = this.pair;
      this.result = [{ label: a + "=", nodes: numNodes(va, o) }, { label: b + "=", nodes: numNodes(vb, o) }];
      return;
    }
    const l = valLines(v, o);
    if (l.kind === "num") this.result = [{ label: "", nodes: l.nodes }];
    else if (l.kind === "mat") this.result = [{ label: "MatAns", text: "" }];
    else this.result = [{ label: "VctAns", text: "" }];
  }
  private showMatResult(v: Mat | Vec) {
    const g: Grid = isMat(v)
      ? { title: "MatAns", cols: v.r[0].map((_, j) => String(j + 1)), rows: v.r.length, cell: (r, c) => cellStr(v.r[r][c]), cellNodes: (r, c) => this.exactCell(v.r[r][c]), sel: [0, 0], readOnly: true, ac: () => { this.screens.pop(); this.ed = emptyEd(); this.result = null; } }
      : { title: "VctAns", cols: v.v.map((_, j) => String(j + 1)), rows: 1, cell: (_, c) => cellStr(v.v[c]), cellNodes: (_, c) => this.exactCell(v.v[c]), sel: [0, 0], readOnly: true, ac: () => { this.screens.pop(); this.ed = emptyEd(); this.result = null; } };
    g.footer = () => {
      const [r, c] = g.sel;
      const n = isMat(v) ? v.r[r][c] : v.v[c];
      return numNodes(n, this.outOpts());
    };
    g.exec = g.ac;
    this.push({ t: "grid", g });
  }
  /** Matrix cell as a fraction / √ / π form when it is exact and short enough for a cell. */
  private exactCell(v: Num): Node[] | null {
    const o = this.outOpts();
    if (!o.mathO || !isReal(v) || !exactShown(v, o) || v.re.isInteger()) return null;
    const ex = v.ex;
    if (ex && ex.k === "s" && ex.t.length > 1) return null; // two-term surds don't fit a cell
    return numNodes(v, o);
  }
  private store(name: string) {
    let v = this.resultVal;
    if (!this.result || !v) {
      if (isEmpty(this.ed)) v = this.ans;
      else { this.execute(); v = this.resultVal; }
    }
    if (!v || !isNum(v)) throw new CalcError("Syntax ERROR");
    this.vars[name] = v;
    this.result = [{ label: `${name}`, nodes: [tok("→"), tok(name)] }, { label: "", nodes: numNodes(v, this.outOpts()) }];
    this.ed = fromNodes([...(isEmpty(this.ed) ? [tok("Ans")] : this.ed.nodes), tok("→"), tok(name)]);
    this.result = [{ label: "", nodes: numNodes(v, this.outOpts()) }];
  }
  private openRecall() {
    const names = ["A", "B", "C", "D", "E", "F", "M", "x", "y"];
    this.push({
      t: "list", title: "Recall", cols: 2, page: 0, sel: 0, back: () => {},
      items: names.map((n) => ({
        label: `${n}=${cellStr(this.vars[n], 9)}`,
        run: () => { this.screens.pop(); if (this.result) { this.result = null; this.ed = emptyEd(); } this.ed = insert(this.ed, tok(n)); },
      })),
    });
  }

  /* ------------------------------ CALC / SOLVE --------------------------- */
  private varsIn(nodes: Node[], acc: string[] = []): string[] {
    for (const n of nodes) {
      if (n.k === "t" && ["A", "B", "C", "D", "E", "F", "x", "y", "M"].includes(n.v) && !acc.includes(n.v)) acc.push(n.v);
      if (n.k === "tpl") {
        // the bound variable of ∫, d/dx, Σ, Π is not prompted
        const bound = ["integ", "deriv", "sum", "prod"].includes(n.f);
        n.s.forEach((s, i) => { if (!(bound && i === 0)) this.varsIn(s, acc); });
      }
      if (n.k === "t" && n.v.startsWith("→")) break;
    }
    return acc;
  }
  private promptSeq(names: string[], done: () => void) {
    const step = (i: number) => {
      if (i >= names.length) return done();
      const n = names[i];
      this.push({
        t: "prompt", label: n, value: numNodes(this.vars[n], this.outOpts()),
        done: (v) => { if (v) this.vars[n] = v; this.screens.pop(); step(i + 1); },
        cancel: () => { this.screens.pop(); },
      });
    };
    step(0);
  }
  private startCalc() {
    if (isEmpty(this.ed)) return;
    const names = this.varsIn(this.ed.nodes);
    // "y=..." style: the variable left of = is the target and is not prompted
    const eqIdx = this.ed.nodes.findIndex((n) => n.k === "t" && n.v === "=");
    const target = eqIdx === 1 && this.ed.nodes[0].k === "t" ? (this.ed.nodes[0] as { v: string }).v : null;
    const ask = names.filter((n) => n !== target);
    this.promptSeq(ask, () => {
      if (target) {
        const ctx = this.ctx();
        const v = evaluate(this.ed.nodes.slice(2), ctx);
        if (!isNum(v)) throw mathErr();
        this.vars[target] = v;
        this.ans = v;
        this.resultVal = v;
        this.resultFlags = { dec: false, frac: false, dms: false, eng: null };
        this.pair = null;
        this.renderResult();
        this.result = [{ label: up(target) + "=", nodes: this.result![0].nodes }];
      } else this.execute();
      this.afterCalc = true;
    });
  }
  private afterCalc = false;
  private startSolve() {
    if (isEmpty(this.ed) || this.mode !== "COMP") return;
    const names = this.varsIn(this.ed.nodes);
    const solveFor = names.includes("x") ? "x" : names[0];
    if (!solveFor) throw new CalcError("Variable ERROR");
    const others = names.filter((n) => n !== solveFor);
    this.promptSeq(others, () => {
      this.push({
        t: "prompt", label: `Solve for ${up(solveFor)}`, value: numNodes(this.vars[solveFor], this.outOpts()),
        cancel: () => { this.screens.pop(); },
        done: (g) => {
          this.screens.pop();
          const ctx = this.ctx();
          ctx.deadline = Date.now() + 6000;
          const r = solve(this.ed.nodes, ctx, solveFor, g ?? this.vars[solveFor]);
          this.vars[solveFor] = r.x;
          this.ans = r.x;
          this.resultVal = r.x;
          const o = this.outOpts();
          this.result = [
            { label: `${up(solveFor)}=`, nodes: numNodes(r.x, o) },
            { label: "L−R=", nodes: numNodes(r.lr, o) },
          ];
        },
      });
    });
  }

  /* ------------------------------ prompts -------------------------------- */
  private promptEd: Ed | null = null;
  private promptKey(s: Extract<Screen, { t: "prompt" }>, act: string, key: string) {
    if (act === "OPTN" && this.mode === "SHEET" && s.raw) {
      const ins = (v: string) => () => { this.screens.pop(); this.promptEd = insert(this.promptEd ?? emptyEd(), tok(v)); };
      this.list(undefined, ["Min(", "Max(", "Mean(", "Sum(", "$"].map((v) => ({ label: v === "$" ? "$ (absolute ref)" : v.slice(0, -1), run: ins(v) })));
      return;
    }
    if (act === "AC") { if (this.promptEd && !isEmpty(this.promptEd)) { this.promptEd = null; return; } this.promptEd = null; s.cancel(); return; }
    if (act === "EQ") {
      const ed = this.promptEd;
      this.promptEd = null;
      this.lastPromptEd = ed ?? emptyEd();
      if (s.raw) return s.done(null);
      if (!ed || isEmpty(ed)) return s.done(null);
      const v = evaluate(ed.nodes, this.ctx());
      if (!isNum(v)) throw mathErr();
      return s.done(v);
    }
    const e = this.edit(this.promptEd ?? emptyEd(), act, key);
    if (e) this.promptEd = e;
  }
  get promptInput(): Ed | null { return this.promptEd; }

  /* ------------------------------ menus ---------------------------------- */
  private list(title: string | undefined, items: ListItem[], back: () => void = () => {}, cols?: number) {
    this.push({ t: "list", title, items, page: 0, sel: 0, back, cols });
  }
  private listKey(s: Extract<Screen, { t: "list" }>, key: string) {
    const per = s.cols === 2 ? 8 : 4;
    const pages = Math.ceil(s.items.length / per);
    if (key === "AC") { this.screens.pop(); s.back(); return; }
    if (key === "DOWN") { if (s.page + 1 < pages) s.page++; return; }
    if (key === "UP") { if (s.page > 0) s.page--; return; }
    if (!/^[0-9]$/.test(key)) return;
    const d = +key;
    const idx = s.zero ? d : s.page * per + (d - 1);
    if ((s.zero || (d >= 1 && d <= per)) && s.items[idx]) s.items[idx].run();
  }
  private menuKey(s: Extract<Screen, { t: "menu" }>, key: string) {
    if (key === "AC" || key === "MENU") { this.screens.pop(); return; }
    if (key === "RIGHT") { s.sel = (s.sel + 1) % 12; return; }
    if (key === "LEFT") { s.sel = (s.sel + 11) % 12; return; }
    if (key === "DOWN") { s.sel = (s.sel + 4) % 12; return; }
    if (key === "UP") { s.sel = (s.sel + 8) % 12; return; }
    const map: Record<string, number> = { NEG: 9, DMS: 10, INV: 11 };
    let idx = /^[1-9]$/.test(key) ? +key - 1 : map[key];
    if (key === "EQ") idx = s.sel;
    if (idx === undefined) return;
    this.setMode(MODES[idx].id);
  }

  setMode(m: Mode) {
    this.mode = m;
    this.home();
    this.ed = emptyEd();
    this.result = null;
    this.error = null;
    this.hist = [];
    if (m === "BASE") this.radix = 10;
    if (m === "MAT") this.defineMatrix();
    if (m === "VCT") this.defineVector();
    if (m === "STAT") this.selectStatType();
    if (m === "DIST") this.selectDist();
    if (m === "SHEET") this.openSheet();
    if (m === "TABLE") this.openTable();
    if (m === "EQN") this.selectEqn();
    if (m === "INEQ") this.selectIneq();
    if (m === "RATIO") this.selectRatio();
  }

  private openSetup() {
    const S = this.setup;
    const set = (f: () => void) => () => { f(); this.home(); if (this.result) this.renderResult(); };
    const digits = (title: string, kind: "fix" | "sci") => this.push({
      t: "list", title, page: 0, sel: 0, back: () => {}, zero: true, cols: 2,
      items: Array.from({ length: 10 }, (_, i) => ({ label: "", run: set(() => { S.fmt = { kind, n: i }; }) })),
    });
    const onOff = (title: string, f: (on: boolean) => void) => this.list(title, [{ label: "ON", run: set(() => f(true)) }, { label: "OFF", run: set(() => f(false)) }], undefined, 2);
    const pad: ListItem = { label: "", run: () => {} };
    this.list(undefined, [
      { label: "MthIO", run: () => this.list(undefined, [{ label: "MathO", run: set(() => { S.io = "MM"; }) }, { label: "LineO", run: set(() => { S.io = "MD"; }) }], undefined, 2) },
      { label: "LineIO", run: set(() => { S.io = "LL"; }) },
      { label: "Deg", run: set(() => { S.angle = "deg"; }) }, { label: "Rad", run: set(() => { S.angle = "rad"; }) }, { label: "Gra", run: set(() => { S.angle = "gra"; }) },
      { label: "Fix", run: () => digits("Fix 0~9?", "fix") }, { label: "Sci", run: () => digits("Sci 0~9?", "sci") },
      { label: "Norm", run: () => this.list("Norm 1~2?", [{ label: "", run: set(() => { S.fmt = { kind: "norm", n: 1 }; }) }, { label: "", run: set(() => { S.fmt = { kind: "norm", n: 2 }; }) }], undefined, 2) },
      { label: "ab/c", run: set(() => { S.mixed = true; }) }, { label: "d/c", run: set(() => { S.mixed = false; }) },
      { label: "CMPLX", run: () => this.list(undefined, [{ label: "a+bi", run: set(() => { S.polar = false; }) }, { label: "r∠θ", run: set(() => { S.polar = true; }) }], undefined, 2) },
      { label: "STAT", run: () => onOff("Frequency?", (on) => { S.freq = on; }) },
      { label: "TABLE", run: () => this.list(undefined, [{ label: "f(x)", run: set(() => { S.tableG = false; }) }, { label: "f(x),g(x)", run: set(() => { S.tableG = true; }) }], undefined, 2) },
      { label: "Disp", run: () => this.list(undefined, [{ label: "Dot", run: set(() => { S.decComma = false; }) }, { label: "Comma", run: set(() => { S.decComma = true; }) }], undefined, 2) },
      { label: "↕CONT▶", run: () => this.home() }, pad,
    ], undefined, 2);
  }
  private openReset() {
    const confirm = (what: string, f: () => void) => () => {
      this.home();
      this.push({ t: "msg", lines: [`Clear ${what}?`, "", "[=] :Yes", "[AC] :Cancel"], back: () => {}, yes: () => { f(); this.push({ t: "msg", lines: [`Clear ${what}`, "", "Press [AC] Key"], back: () => {} }); } });
    };
    this.list("CLR", [
      { label: "Setup", run: confirm("Setup", () => { this.setup = { ...DEFAULT_SETUP }; }) },
      { label: "Memory", run: confirm("Memory", () => this.clearVars()) },
      { label: "All", run: confirm("All", () => { this.setup = { ...DEFAULT_SETUP }; this.clearVars(); this.mode = "COMP"; this.hist = []; this.ed = emptyEd(); this.result = null; }) },
    ], undefined, 2);
  }
  private clearVars() {
    for (const k of Object.keys(this.vars)) this.vars[k] = ratNum(0);
    this.ans = ratNum(0);
    this.mats = { A: null, B: null, C: null, D: null, Ans: null };
    this.vcts = { A: null, B: null, C: null, D: null, Ans: null };
  }
  private insertTok(...ts: Node[]) {
    this.home();
    if (this.result) { this.result = null; this.ed = emptyEd(); }
    for (const t of ts) this.ed = insert(this.ed, t);
  }
  private openConst() {
    const item = (sym: string) => {
      const [, name, v] = CONSTS.find((c) => c[0] === sym)!;
      return { label: `${sym}: ${name}`, run: () => this.insertTok(tok(`c:${sym}:${v}`)) };
    };
    this.list("Constants", CONST_GROUPS.map(([g, syms]) => ({ label: g, run: () => this.list(g, syms.map(item)) })));
  }
  private openConv() {
    this.list("Conversions", CONVS.map(([label, f]) => ({ label, run: () => this.insertTok(tok(`conv:${f}:${label}`)) })));
  }
  private openHyp() {
    const T = (v: string) => () => this.insertTok(tok(v));
    this.list(undefined, [
      { label: "sinh", run: T("sinh(") }, { label: "cosh", run: T("cosh(") }, { label: "tanh", run: T("tanh(") },
      { label: "sinh⁻¹", run: T("asinh(") }, { label: "cosh⁻¹", run: T("acosh(") }, { label: "tanh⁻¹", run: T("atanh(") },
    ], undefined, 2);
  }
  /** SHIFT 1 (STAT), 2 (CMPLX), 3 (BASE), 4 (MATRIX), 5 (VECTOR) — only inside their own mode. */
  private modeMenu(act: string) {
    const T = (v: string) => () => this.insertTok(tok(v));
    const pad: ListItem = { label: "", run: () => {} };
    if (act === "STATMENU" && this.mode === "STAT") return this.list(undefined, this.statOptn(), undefined, 2);
    if (act === "CMPLXMENU" && this.mode === "CMPLX") return this.list(undefined, [
      { label: "arg", run: T("Arg(") }, { label: "Conjg", run: T("Conjg(") }, { label: "▶r∠θ", run: () => this.complexForm(true) }, { label: "▶a+bi", run: () => this.complexForm(false) },
    ], undefined, 2);
    if (act === "BASEMENU" && this.mode === "BASE") return this.list(undefined, [
      { label: "and", run: T("and") }, { label: "or", run: T("or") }, { label: "xnor", run: T("xnor") }, { label: "xor", run: T("xor") },
      { label: "Not", run: T("Not(") }, { label: "Neg", run: T("Neg(") }, pad, pad,
      { label: "d", run: T("d") }, { label: "h", run: T("h") }, { label: "b", run: T("b") }, { label: "o", run: T("o") },
    ], undefined, 2);
    if (act === "MATMENU" && this.mode === "MAT") return this.list(undefined, [
      { label: "Dim", run: () => this.defineMatrix() }, { label: "Data", run: () => this.pickMat((n) => this.editMatrix(n)) },
      { label: "MatA", run: T("MatA") }, { label: "MatB", run: T("MatB") }, { label: "MatC", run: T("MatC") }, { label: "MatAns", run: T("MatAns") },
      { label: "det", run: T("det(") }, { label: "Trn", run: T("Trn(") },
    ], undefined, 2);
    if (act === "VCTMENU" && this.mode === "VCT") return this.list(undefined, [
      { label: "Dim", run: () => this.defineVector() }, { label: "Data", run: () => this.pickVct((n) => this.editVector(n)) },
      { label: "VctA", run: T("VctA") }, { label: "VctB", run: T("VctB") }, { label: "VctC", run: T("VctC") }, { label: "VctAns", run: T("VctAns") },
      { label: "Dot", run: T("·") },
    ], undefined, 2);
  }
  private openOptn() {
    const T = (v: string) => () => this.insertTok(tok(v));
    const hyper: ListItem[] = [
      { label: "sinh", run: T("sinh(") }, { label: "cosh", run: T("cosh(") }, { label: "tanh", run: T("tanh(") },
      { label: "sinh⁻¹", run: T("asinh(") }, { label: "cosh⁻¹", run: T("acosh(") }, { label: "tanh⁻¹", run: T("atanh(") },
    ];
    const common: ListItem[] = [
      { label: "Hyperbolic Func", run: () => this.list("Hyperbolic Func", hyper) },
      { label: "Angle Unit", run: () => this.list("Angle Unit", [{ label: "°", run: T("°") }, { label: "r", run: T("ʳ") }, { label: "g", run: T("ᵍ") }]) },
      { label: "Engineer Symbol", run: () => this.list("Engineer Symbol", ENG_SYMS.map(([s, e]) => ({ label: s, run: T(`eng:${e}:${s}`) })), undefined, 2) },
      { label: "Numerical Calc", run: () => this.list("Numerical Calc", [
        { label: "Prime Factor", run: () => this.factorize() },
        { label: "GCD", run: T("GCD(") }, { label: "LCM", run: T("LCM(") }, { label: "Int", run: T("Int(") }, { label: "Intg", run: T("Intg(") },
        { label: "Abs", run: () => { this.home(); if (this.result) { this.result = null; this.ed = emptyEd(); } this.ed = this.mathIn ? insert(this.ed, tpl("abs")) : insert(this.ed, tok("Abs(")); } },
        { label: "Product (Π)", run: () => { this.home(); this.ed = this.mathIn ? insert(this.ed, tpl("prod")) : insert(this.ed, tok("Π(")); } },
        { label: "log (base 10)", run: T("log(") },
      ]) },
    ];
    let items: ListItem[] = common;
    if (this.mode === "CMPLX") items = [
      { label: "Argument", run: T("Arg(") }, { label: "Conjugate", run: T("Conjg(") }, { label: "Real Part", run: T("ReP(") }, { label: "Imaginary Part", run: T("ImP(") },
      { label: "▶r∠θ", run: () => this.complexForm(true) }, { label: "▶a+bi", run: () => this.complexForm(false) }, ...common,
    ];
    if (this.mode === "BASE") items = [
      { label: "and", run: T("and") }, { label: "or", run: T("or") }, { label: "xor", run: T("xor") }, { label: "xnor", run: T("xnor") },
      { label: "Not", run: T("Not(") }, { label: "Neg", run: T("Neg(") },
      { label: "Decimal (d)", run: T("d") }, { label: "Hexadecimal (h)", run: T("h") }, { label: "Binary (b)", run: T("b") }, { label: "Octal (o)", run: T("o") },
    ];
    if (this.mode === "STAT") items = this.statOptn();
    if (this.mode === "SHEET") return this.sheetOptn();
    if (this.mode === "DIST" || this.mode === "EQN" || this.mode === "INEQ" || this.mode === "RATIO" || this.mode === "TABLE") items = common;
    this.list(undefined, items);
  }
  private complexForm(polar: boolean) {
    this.home();
    if (this.result) { const keep = this.setup.polar; this.setup.polar = polar; this.renderResult(); this.setup.polar = keep; return; }
    const prev = this.setup.polar;
    this.setup.polar = polar;
    try { this.execute(); } finally { this.setup.polar = prev; }
  }
  private factorize() {
    this.home();
    if (!this.result) this.execute();
    const v = this.resultVal;
    if (!v || !isNum(v) || !v.re.isInteger() || v.re.lte(1) || v.re.gte("1e10")) throw mathErr();
    let n = BigInt(v.re.toFixed(0));
    const parts: [bigint, number][] = [];
    for (let p = 2n; p * p <= n && p < 1000n; p++) { let k = 0; while (n % p === 0n) { n /= p; k++; } if (k) parts.push([p, k]); }
    const nodes: Node[] = [];
    parts.forEach(([p, k], i) => {
      if (i) nodes.push(tok("×"));
      nodes.push(...[...p.toString()].map(tok));
      if (k > 1) nodes.push({ k: "tpl" as const, f: "pow" as const, s: [[...String(k)].map(tok)] });
    });
    if (n > 1n) { if (nodes.length) nodes.push(tok("×")); if (n >= 1000000n) nodes.push(tok("(")); nodes.push(...[...n.toString()].map(tok)); if (n >= 1000000n) nodes.push(tok(")")); }
    this.result = [{ label: "", nodes }];
  }

  /* ------------------------------ grids ---------------------------------- */
  gridEd: Ed | null = null;
  private gridKey(g: Grid, act: string, key: string) {
    const [r, c] = g.sel;
    if (this.gridEd) {
      if (act === "AC") { this.gridEd = null; return; }
      if (act === "EQ") {
        const ed = this.gridEd;
        this.gridEd = null;
        if (!isEmpty(ed)) g.set?.(r, c, ed);
        // move to next cell
        if (g.rawEdit) g.sel = [Math.min(r + 1, g.rows - 1), c];
        else if (g.canGrow) g.sel = [Math.min(r + 1, g.maxRows ?? 1e9), c];
        else if (g.vertical || g.cols.length === 1) { if (r + 1 < g.rows) g.sel = [r + 1, c]; else if (g.exec && g.vertical) g.exec(); }
        else if (c + 1 < g.cols.length) g.sel = [r, c + 1];
        else if (r + 1 < g.rows || g.canGrow) g.sel = [r + 1, g.canGrow ? c : 0];
        if (g.canGrow && g.sel[0] > g.rows) g.sel = [g.rows, g.sel[1]];
        return;
      }
      const e = this.edit(this.gridEd, act, key);
      if (e) this.gridEd = e;
      return;
    }
    switch (act) {
      case "UP": if (r > 0) g.sel = [r - 1, c]; return;
      case "DOWN": if (r + 1 < g.rows || (g.canGrow && r < g.rows && r + 1 < (g.maxRows ?? 1e9))) g.sel = [Math.min(r + 1, g.canGrow ? g.rows : g.rows - 1), c]; return;
      case "LEFT": if (c > 0) g.sel = [r, c - 1]; return;
      case "RIGHT": if (c + 1 < g.cols.length) g.sel = [r, c + 1]; return;
      case "AC": if (g.ac) g.ac(); return;
      case "EQ": if (g.exec) g.exec(); return;
      case "OPTN": if (g.optn) g.optn(); return;
      case "DEL": if (g.delRow) g.delRow(r); return;
      case "INS": if (g.insRow) g.insRow(r); return;
    }
    if (g.readOnly) return;
    const e = this.edit(emptyEd(), act, key);
    if (e && act !== "DEL" && act !== "LEFT" && act !== "RIGHT") this.gridEd = e;
  }

  /* ------------------------------ Matrix --------------------------------- */
  private pickMat(f: (n: string) => void) {
    this.list("Matrix?", ["A", "B", "C"].map((n) => ({ label: `Mat${n}`, run: () => f(n) })), undefined, 2);
  }
  private defineMatrix() {
    this.pickMat((n) => {
      const dims: [number, number][] = [[3, 3], [3, 2], [3, 1], [2, 3], [2, 2], [2, 1], [1, 3], [1, 2]];
      this.list(`Mat${n}(m×n) m×n?`, dims.map(([rows, cols]) => ({
        label: `${rows}×${cols}`,
        run: () => { this.mats[n] = { k: "m", r: Array.from({ length: rows }, () => Array.from({ length: cols }, () => ratNum(0))) }; this.home(); this.editMatrix(n); },
      })), undefined, 2);
    });
  }
  private editMatrix(n: string) {
    this.home();
    const m = this.mats[n];
    if (!m) return this.defineMatrix();
    const g: Grid = {
      title: `Mat${n}`, cols: m.r[0].map((_, j) => String(j + 1)), rows: m.r.length,
      cell: (r, c) => cellStr(m.r[r][c]), cellNodes: (r, c) => this.exactCell(m.r[r][c]), sel: [0, 0],
      set: (r, c, ed) => { const v = evaluate(ed.nodes, this.ctx()); if (!isNum(v)) throw mathErr(); m.r[r][c] = v; },
      ac: () => { this.home(); }, optn: () => { this.home(); this.modeMenu("MATMENU"); },
    };
    g.footer = () => numNodes(m.r[g.sel[0]][g.sel[1]], this.outOpts());
    this.push({ t: "grid", g });
  }
  /* ------------------------------ Vector --------------------------------- */
  private pickVct(f: (n: string) => void) {
    this.list("Vector?", ["A", "B", "C"].map((n) => ({ label: `Vct${n}`, run: () => f(n) })), undefined, 2);
  }
  private defineVector() {
    this.pickVct((n) => {
      this.list(`Vct${n}(m) m?`, [3, 2].map((d) => ({
        label: String(d),
        run: () => { this.vcts[n] = { k: "v", v: Array.from({ length: d }, () => ratNum(0)) }; this.home(); this.editVector(n); },
      })), undefined, 2);
    });
  }
  private editVector(n: string) {
    this.home();
    const v = this.vcts[n];
    if (!v) return this.defineVector();
    const g: Grid = {
      title: `Vct${n}`, cols: v.v.map((_, j) => String(j + 1)), rows: 1, cell: (_, c) => cellStr(v.v[c]), cellNodes: (_, c) => this.exactCell(v.v[c]), sel: [0, 0],
      set: (_, c, ed) => { const x = evaluate(ed.nodes, this.ctx()); if (!isNum(x)) throw mathErr(); v.v[c] = x; },
      ac: () => this.home(), optn: () => { this.home(); this.modeMenu("VCTMENU"); },
    };
    g.footer = () => numNodes(v.v[g.sel[1]], this.outOpts());
    this.push({ t: "grid", g });
  }

  /* ------------------------------ Statistics ------------------------------ */
  private selectStatType() {
    const ES = ["1-VAR", "A+BX", "_+CX²", "ln X", "e^X", "A•B^X", "A•X^B", "1/X"];
    this.list(undefined, STAT_TYPES.map((t, i) => ({ label: ES[i], run: () => { this.statType = t.id; this.statRows = []; this.home(); this.statEditor(); } })), undefined, 2);
  }
  private statEditor() {
    const two = this.statType !== "1";
    const cols = ["X", ...(two ? ["Y"] : []), ...(this.setup.freq ? ["FREQ"] : [])];
    const rows = this.statRows;
    const key = (c: number) => (cols[c] === "X" ? "x" : cols[c] === "Y" ? "y" : "f") as "x" | "y" | "f";
    const g: Grid = {
      cols, rows: rows.length, canGrow: true, maxRows: this.setup.freq ? (two ? 26 : 40) : two ? 40 : 80,
      cell: (r, c) => { const row = rows[r]; if (!row) return ""; const v = row[key(c)]; return v ? cellStr(v) : ""; },
      sel: [0, 0],
      set: (r, c, ed) => {
        const v = evaluate(ed.nodes, this.ctx());
        if (!isNum(v)) throw mathErr();
        while (rows.length <= r) rows.push({ x: null, y: null, f: ratNum(1) });
        rows[r][key(c)] = v;
        g.rows = rows.length;
      },
      delRow: (r) => { if (r < rows.length) { rows.splice(r, 1); g.rows = rows.length; if (g.sel[0] > rows.length) g.sel = [rows.length, g.sel[1]]; } },
      insRow: (r) => { if (r < rows.length) { rows.splice(r, 0, { x: ratNum(0), y: ratNum(0), f: ratNum(1) }); g.rows = rows.length; } },
      ac: () => this.home(),
      optn: () => this.list(undefined, this.statOptn(), undefined, 2),
    };
    g.footer = () => {
      const row = rows[g.sel[0]];
      const v = row?.[key(g.sel[1])];
      return v ? numNodes(v, this.outOpts()) : null;
    };
    this.push({ t: "grid", g });
  }
  private statData() {
    const rows = this.statRows.filter((r) => r.x);
    const two = this.statType !== "1";
    if (!rows.length) throw mathErr();
    const xs = rows.map((r) => r.x!.re), ys = rows.map((r) => (r.y ?? ratNum(0)).re), fs = rows.map((r) => (this.setup.freq ? (r.f ?? ratNum(1)).re : new D(1)));
    if (two && rows.some((r) => !r.y)) throw mathErr();
    return statCompute(this.statType, xs, ys, fs);
  }
  statVars() {
    const out: Record<string, () => Num> = {};
    const names = ["n", "x̄", "σ²x", "σx", "s²x", "sx", "Σx", "Σx²", "ȳ", "σ²y", "σy", "s²y", "sy", "Σy", "Σy²", "Σxy", "Σx³", "Σx²y", "Σx⁴", "min(x)", "max(x)", "min(y)", "max(y)", "Q₁", "Med", "Q₃", "a", "b", "c", "r"];
    for (const n of names) out[n] = () => { const v = this.statData()[n]; if (!v) throw mathErr(); return num(v); };
    const s = out as Ctx["stat"] & object;
    (s as Record<string, unknown>).__yhat = (x: Num) => num(estimate(this.statType, this.statData()).yhat(x.re));
    (s as Record<string, unknown>).__xhat = (y: Num) => estimate(this.statType, this.statData()).xhat(y.re).map((v) => num(v));
    (s as Record<string, unknown>).__t = () => ratNum(0);
    return s;
  }
  private statOptn(): ListItem[] {
    const T = (v: string) => () => this.insertTok(tok(v));
    const two = this.statType !== "1";
    const V = (n: string, label = n) => ({ label, run: T(`stat:${n}`) });
    const sums = two ? [V("Σx²"), V("Σx"), V("Σy²"), V("Σy"), V("Σxy"), V("Σx³"), V("Σx²y"), V("Σx⁴")] : [V("Σx²"), V("Σx")];
    const vars = two ? [V("n"), V("x̄"), V("σx", "xσn"), V("sx", "xσn-1"), V("ȳ"), V("σy", "yσn"), V("sy", "yσn-1")] : [V("n"), V("x̄"), V("σx", "xσn"), V("sx", "xσn-1")];
    const mm = two ? [V("min(x)", "minX"), V("max(x)", "maxX"), V("min(y)", "minY"), V("max(y)", "maxY")] : [V("min(x)", "minX"), V("max(x)", "maxX"), V("Q₁", "Q1"), V("Med", "med"), V("Q₃", "Q3")];
    const reg = this.statType === "quad"
      ? [V("a", "A"), V("b", "B"), V("c", "C"), { label: "x̂1", run: T("x̂₁") }, { label: "x̂2", run: T("x̂₂") }, { label: "ŷ", run: T("ŷ") }]
      : [V("a", "A"), V("b", "B"), V("r"), { label: "x̂", run: T("x̂") }, { label: "ŷ", run: T("ŷ") }];
    const sub = (items: ListItem[]) => () => this.list(undefined, items, undefined, 2);
    return [
      { label: "Type", run: () => this.selectStatType() },
      { label: "Data", run: () => { this.home(); this.statEditor(); } },
      { label: "Sum", run: sub(sums) },
      { label: "Var", run: sub(vars) },
      two ? { label: "Reg", run: sub(reg) } : { label: "Distr", run: sub([{ label: "P(", run: T("P(") }, { label: "Q(", run: T("Q(") }, { label: "R(", run: T("R(") }, { label: "▶t", run: T("▶t") }]) },
      { label: "MinMax", run: sub(mm) },
    ];
  }
  private statSummary() {
    const v = this.statData();
    const two = this.statType !== "1";
    const keys = two
      ? ["x̄", "Σx", "Σx²", "σ²x", "σx", "s²x", "sx", "n", "ȳ", "Σy", "Σy²", "σ²y", "σy", "s²y", "sy", "Σxy", "Σx³", "Σx²y", "Σx⁴", "min(x)", "max(x)", "min(y)", "max(y)"]
      : ["x̄", "Σx", "Σx²", "σ²x", "σx", "s²x", "sx", "n", "min(x)", "Q₁", "Med", "Q₃", "max(x)"];
    this.showOut(keys.map((k) => ({ label: k + "=", nodes: v[k] === undefined ? [tok("E"), tok("r")] : numNodes(num(v[k]), this.outOpts({ mathO: false })) })));
  }
  private statRegression() {
    const v = this.statData();
    const label = STAT_TYPES.find((t) => t.id === this.statType)!.label;
    const keys = this.statType === "quad" ? ["a", "b", "c"] : ["a", "b", "r"];
    this.showOut([{ label, text: "" }, ...keys.map((k) => ({ label: k + "=", nodes: numNodes(num(v[k]), this.outOpts({ mathO: false })) }))]);
  }
  private showOut(lines: OutLine[], back?: () => void, next?: () => void) {
    this.push({ t: "out", lines, sel: 0, back: back ?? (() => {}), next });
  }
  private outKey(s: Extract<Screen, { t: "out" }>, act: string) {
    if (act === "UP") { s.sel = Math.max(0, s.sel - 1); return; }
    if (act === "DOWN" && s.sel === s.lines.length - 1 && s.next) { this.screens.pop(); s.next(); return; }
    if (act === "DOWN") { s.sel = Math.min(s.lines.length - 1, s.sel + 1); return; }
    if (act === "EQ" && s.next) { if (s.sel < s.lines.length - 1) s.sel++; else { this.screens.pop(); s.next(); } return; }
    if (act === "AC" || act === "EQ") { this.screens.pop(); s.back(); }
  }

  /* ---------------------------- Distribution ------------------------------ */
  private selectDist() {
    const types: [string, string[], (v: number[]) => OutLine[], boolean][] = [
      ["Normal PD", ["x", "σ", "μ"], ([x, s, m]) => [{ label: "p=", nodes: this.n(normPD(x, s, m)) }], false],
      ["Normal CD", ["Lower", "Upper", "σ", "μ"], ([l, u, s, m]) => { const r = normCD(l, u, s, m); return [{ label: "p=", nodes: this.n(r.p) }, { label: "z:Lower=", nodes: this.n(r.zl) }, { label: "z:Upper=", nodes: this.n(r.zu) }]; }, false],
      ["Inverse Normal", ["Area", "σ", "μ"], ([a, s, m]) => [{ label: "xInv=", nodes: this.n(invNorm(a, s, m)) }], false],
      ["Binomial PD", ["x", "N", "p"], ([x, N, p]) => [{ label: "p=", nodes: this.n(binomPD(x, N, p)) }], true],
      ["Binomial CD", ["x", "N", "p"], ([x, N, p]) => [{ label: "p=", nodes: this.n(binomCD(x, N, p)) }], true],
      ["Poisson PD", ["x", "λ"], ([x, l]) => [{ label: "p=", nodes: this.n(poisPD(x, l)) }], true],
      ["Poisson CD", ["x", "λ"], ([x, l]) => [{ label: "p=", nodes: this.n(poisCD(x, l)) }], true],
    ];
    this.list("Distribution", types.map(([label, fields, f, listable]) => ({
      label,
      run: () => {
        if (!listable) return this.distForm(label, fields, f);
        this.list(label, [
          { label: "List", run: () => this.distList(label, fields.slice(1), (x, rest) => f([x, ...rest])) },
          { label: "Variable", run: () => this.distForm(label, fields, f) },
        ]);
      },
    })), undefined, 2);
  }
  private n(x: number): Node[] { return numNodes(toNum(x), this.outOpts({ mathO: false })); }
  private distVals: Record<string, Num> = {};
  private distForm(title: string, fields: string[], f: (v: number[]) => OutLine[]) {
    this.home();
    const vals = fields.map((k) => this.distVals[title + k] ?? (k === "σ" ? ratNum(1) : ratNum(0)));
    const g: Grid = {
      title, cols: [""], rowLabels: fields, rows: fields.length, vertical: true, sel: [0, 0],
      cell: (r) => cellStr(vals[r], 10),
      set: (r, _c, ed) => { const v = evaluate(ed.nodes, this.ctx()); if (!isNum(v)) throw mathErr(); vals[r] = v; this.distVals[title + fields[r]] = v; },
      exec: () => this.showOut(f(vals.map((v) => v.re.toNumber())), () => {}),
      ac: () => this.selectDist(),
      optn: () => this.openOptn(),
    };
    this.push({ t: "grid", g });
  }
  private distList(title: string, fields: string[], f: (x: number, rest: number[]) => OutLine[]) {
    this.home();
    const xs: Num[] = [];
    const g: Grid = {
      title, cols: ["x"], rows: 0, canGrow: true, maxRows: 45, sel: [0, 0],
      cell: (r) => (xs[r] ? cellStr(xs[r]) : ""),
      set: (r, _c, ed) => { const v = evaluate(ed.nodes, this.ctx()); if (!isNum(v)) throw mathErr(); xs[r] = v; g.rows = xs.length; },
      delRow: (r) => { xs.splice(r, 1); g.rows = xs.length; },
      ac: () => this.selectDist(),
      exec: () => {
        if (!xs.length) return;
        const vals = fields.map(() => ratNum(0));
        const form: Grid = {
          title, cols: [""], rowLabels: fields, rows: fields.length, vertical: true, sel: [0, 0], cell: (r) => cellStr(vals[r], 10),
          set: (r, _c, ed) => { const v = evaluate(ed.nodes, this.ctx()); if (!isNum(v)) throw mathErr(); vals[r] = v; },
          ac: () => this.screens.pop(),
          exec: () => {
            const ps = xs.map((x) => { const l = f(x.re.toNumber(), vals.map((v) => v.re.toNumber())); return l[0]; });
            const res: Grid = {
              title, cols: ["x", "P"], rows: xs.length, readOnly: true, sel: [0, 1],
              cell: (r, c) => (c === 0 ? cellStr(xs[r]) : nodesText(ps[r].nodes!)),
              ac: () => this.screens.pop(),
            };
            this.push({ t: "grid", g: res });
          },
        };
        this.push({ t: "grid", g: form });
      },
    };
    this.push({ t: "grid", g });
  }

  /* ---------------------------- Spreadsheet ------------------------------- */
  private openSheet() {
    const cols = ["A", "B", "C", "D", "E"];
    const g: Grid = {
      cols, rows: 45, sel: [0, 0], colWidth: 5, rawEdit: true,
      cell: (r, c) => {
        const id = cols[c] + (r + 1);
        const cell = this.sheet[id];
        if (!cell) return "";
        if (this.setup.showFormula && cell.formula) return "=" + nodesText(cell.nodes);
        const v = this.sheetVals[id];
        return v === "ERR" ? "ERROR" : v ? cellStr(v, 5) : "";
      },
      set: (r, c, ed) => {
        const id = cols[c] + (r + 1);
        const formula = ed.nodes[0]?.k === "t" && (ed.nodes[0] as { v: string }).v === "=";
        const body = formula ? ed.nodes.slice(1) : ed.nodes;
        if (!formula) {
          // constants are evaluated immediately
          const v = evaluate(this.sheetRefs(body), this.sheetCtx());
          if (!isNum(v)) throw mathErr();
          this.sheet[id] = { nodes: numNodes(v, this.outOpts({ mathO: false })), formula: false };
          this.sheetVals[id] = v;
        } else {
          parse(this.sheetRefs(body), this.sheetCtx());
          this.sheet[id] = { nodes: body, formula: true };
        }
        if (this.setup.autoCalc) this.recalcSheet();
      },
      delRow: (r) => { const id = cols[g.sel[1]] + (r + 1); delete this.sheet[id]; delete this.sheetVals[id]; if (this.setup.autoCalc) this.recalcSheet(); },
      ac: () => {},
      optn: () => this.sheetOptn(),
    };
    g.footer = () => {
      const id = cols[g.sel[1]] + (g.sel[0] + 1);
      const cell = this.sheet[id];
      if (!cell) return [];
      return cell.formula ? [tok("="), ...cell.nodes] : cell.nodes;
    };
    this.screens = [{ t: "grid", g }];
  }
  private sheetOptn() {
    const g = (this.screens[0] as Extract<Screen, { t: "grid" }>).g;
    const ins = (v: string) => () => { this.screens = [this.screens[0]]; this.gridEd = insert(this.gridEd ?? insert(emptyEd(), tok("=")), tok(v)); };
    this.list(undefined, [
      { label: "Fill Formula", run: () => this.sheetFill(true) },
      { label: "Fill Value", run: () => this.sheetFill(false) },
      { label: "Edit Cell", run: () => { this.screens = [this.screens[0]]; const id = "ABCDE"[g.sel[1]] + (g.sel[0] + 1); const c = this.sheet[id]; this.gridEd = c ? fromNodes(c.formula ? [tok("="), ...c.nodes] : c.nodes) : emptyEd(); } },
      { label: "Free Space", run: () => { this.screens = [this.screens[0]]; this.push({ t: "msg", lines: [`Free: ${1700 - Object.keys(this.sheet).length * 10} bytes`], back: () => {} }); } },
      { label: "Delete All", run: () => this.list("Delete All?", [{ label: "Yes", run: () => { this.sheet = {}; this.sheetVals = {}; this.screens = [this.screens[0]]; } }, { label: "No", run: () => { this.screens = [this.screens[0]]; } }]) },
      { label: "Recalculate", run: () => { this.recalcSheet(); this.screens = [this.screens[0]]; } },
      { label: "Min", run: ins("Min(") }, { label: "Max", run: ins("Max(") }, { label: "Mean", run: ins("Mean(") }, { label: "Sum", run: ins("Sum(") },
      { label: "$ (absolute ref)", run: ins("$") },
    ]);
  }
  /** Fill Formula / Fill Value: "Form=" (or "Value=") then "Range:", relative refs shift per cell, $ refs stay. */
  private sheetFill(formula: boolean) {
    const g = (this.screens[0] as Extract<Screen, { t: "grid" }>).g;
    this.screens = [this.screens[0]];
    const startId = "ABCDE"[g.sel[1]] + (g.sel[0] + 1);
    const cur = this.sheet[startId];
    let body: Node[] = [];
    this.promptEd = formula && cur?.formula ? fromNodes(cur.nodes) : emptyEd();
    this.push({
      t: "prompt", label: formula ? "Form=" : "Value=", value: [], raw: true, cancel: () => this.screens.pop(),
      done: () => {
        this.screens.pop();
        body = this.lastPromptEd?.nodes ?? [];
        if (!body.length) return;
        parse(this.sheetRefs(body), this.sheetCtx());
        this.promptEd = fromNodes([...`${startId}:${startId}`].map(tok));
        this.push({
          t: "prompt", label: "Range:", value: [], raw: true, cancel: () => this.screens.pop(),
          done: () => {
            this.screens.pop();
            const m = /^([A-E])(\d+):([A-E])(\d+)$/.exec(nodesText(this.lastPromptEd?.nodes ?? []));
            if (!m) throw new CalcError("Syntax ERROR");
            const c1 = m[1].charCodeAt(0) - 65, r1 = +m[2], c2 = m[3].charCodeAt(0) - 65, r2 = +m[4];
            if (r1 < 1 || r2 > 45 || r1 > r2 || c1 > c2) throw new CalcError("Range ERROR");
            for (let c = c1; c <= c2; c++) for (let r = r1; r <= r2; r++) {
              const id = "ABCDE"[c] + r;
              const shifted = shiftRefs(body, r - r1, c - c1);
              if (formula) { this.sheet[id] = { nodes: shifted, formula: true }; continue; }
              const val = evaluate(this.sheetRefs(shifted), this.sheetCtx());
              if (!isNum(val)) throw mathErr();
              this.sheet[id] = { nodes: numNodes(val, this.outOpts({ mathO: false })), formula: false };
              this.sheetVals[id] = val;
            }
            this.recalcSheet();
          },
        });
      },
    });
  }
  lastPromptEd: Ed | null = null;
  private sheetCtx(): Ctx {
    const c = this.ctx();
    for (const [id, v] of Object.entries(this.sheetVals)) c.vars[`cell:${id}`] = v === "ERR" ? ({ re: new D(0), im: new D(0), err: true } as unknown as Num) : v;
    return { ...c, vars: { ...c.vars } };
  }
  /** Turn A12 / A1:B3 letter-digit runs into cell/range tokens. */
  private sheetRefs(nodes: Node[]): Node[] {
    nodes = nodes.filter((n) => !(n.k === "t" && n.v === "$"));
    const out: Node[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.k === "tpl") { out.push({ ...n, s: n.s.map((s) => this.sheetRefs(s)) }); continue; }
      if (/^[A-E]$/.test(n.v)) {
        let j = i + 1, digits = "";
        while (j < nodes.length && nodes[j].k === "t" && /^[0-9]$/.test((nodes[j] as { v: string }).v)) digits += (nodes[j++] as { v: string }).v;
        if (digits) {
          const ref = n.v + digits;
          // range?
          const c = nodes[j];
          if (c && c.k === "t" && c.v === ":" && nodes[j + 1]?.k === "t" && /^[A-E]$/.test((nodes[j + 1] as { v: string }).v)) {
            let k = j + 2, d2 = "";
            while (k < nodes.length && nodes[k].k === "t" && /^[0-9]$/.test((nodes[k] as { v: string }).v)) d2 += (nodes[k++] as { v: string }).v;
            if (d2) { out.push(tok(`range:${ref}:${(nodes[j + 1] as { v: string }).v}${d2}`)); i = k - 1; continue; }
          }
          out.push(tok(`cell:${ref}`));
          i = j - 1;
          continue;
        }
      }
      out.push(n);
    }
    return out;
  }
  recalcSheet() {
    const formulas = Object.entries(this.sheet).filter(([, c]) => c.formula);
    for (const [id] of formulas) delete this.sheetVals[id];
    for (let pass = 0; pass < 6; pass++) {
      for (const [id, c] of formulas) {
        try {
          const v = evaluate(this.sheetRefs(c.nodes), this.sheetCtx());
          this.sheetVals[id] = isNum(v) ? v : "ERR";
        } catch { this.sheetVals[id] = "ERR"; }
      }
    }
  }

  /* ------------------------------- Table ---------------------------------- */
  private openTable() {
    this.home();
    this.promptEd = fromNodes(this.tableF);
    this.push({
      t: "prompt", label: "f(X)=", value: [], raw: true,
      cancel: () => this.openTable(),
      done: () => {
        this.tableF = this.lastPromptEd?.nodes ?? [];
        if (!this.tableF.length) return this.openTable();
        if (!this.setup.tableG) return this.tableRangeForm();
        this.promptEd = fromNodes(this.tableG);
        this.push({ t: "prompt", label: "g(X)=", value: [], raw: true, cancel: () => this.openTable(), done: () => { this.tableG = this.lastPromptEd?.nodes ?? []; this.tableRangeForm(); } });
      },
    });
  }
  tablePhase: "f" | "g" | "range" = "f";
  private tableRangeForm() {
    const r = this.tableRange;
    const vals = [r.start, r.end, r.step];
    const ask = (i: number) => {
      if (i === 3) { this.home(); return g.exec!(); }
      this.push({
        t: "prompt", label: ["Start", "End", "Step"][i], value: numNodes(vals[i], this.outOpts()),
        cancel: () => { this.home(); this.openTable(); },
        done: (v) => { this.screens.pop(); if (v) vals[i] = v; ask(i + 1); },
      });
    };
    const g: Grid = {
      title: "Table Range", cols: [""], rowLabels: ["Start", "End", "Step"], rows: 3, vertical: true, sel: [0, 0], cell: (i) => cellStr(vals[i], 10),
      set: (i, _c, ed) => { const v = evaluate(ed.nodes, this.ctx()); if (!isNum(v)) throw mathErr(); vals[i] = v; },
      ac: () => { this.home(); this.openTable(); },
      exec: () => {
        [r.start, r.end, r.step] = vals;
        if (r.step.re.lte(0) || r.end.re.lt(r.start.re)) throw mathErr();
        const n = r.end.re.sub(r.start.re).div(r.step.re).floor().toNumber() + 1;
        const max = this.setup.tableG ? 20 : 30;
        if (n > max) throw new CalcError("Range ERROR");
        const xs: Num[] = Array.from({ length: n }, (_, i) => num(r.start.re.add(r.step.re.mul(i))));
        const f = (nodes: Node[], x: Num) => { const c = this.ctx(); c.vars.x = x; try { const v = evaluate(nodes, c); return isNum(v) ? cellStr(v) : "ERROR"; } catch { return "ERROR"; } };
        const fs = xs.map((x) => f(this.tableF, x)), gs = this.setup.tableG ? xs.map((x) => f(this.tableG, x)) : [];
        const tg: Grid = {
          cols: ["X", "F(X)", ...(this.setup.tableG ? ["G(X)"] : [])], rows: n, readOnly: true, sel: [0, 0],
          cell: (i, c) => (c === 0 ? cellStr(xs[i]) : c === 1 ? fs[i] : gs[i]),
          ac: () => this.openTable(),
          exec: () => this.tableRangeForm(),
        };
        tg.footer = () => {
          const [i, c] = tg.sel;
          if (c === 0) return numNodes(xs[i], this.outOpts());
          const cx = this.ctx(); cx.vars.x = xs[i];
          try { const v = evaluate(c === 1 ? this.tableF : this.tableG, cx); return isNum(v) ? numNodes(v, this.outOpts()) : null; } catch { return [tok("E"), tok("R"), tok("R")]; }
        };
        this.push({ t: "grid", g: tg });
      },
    };
    this.home();
    ask(0);
  }

  /* ---------------------------- Equation/Func ----------------------------- */
  private selectEqn() {
    this.list(undefined, [
      { label: "anX+bnY=cn", run: () => this.coefGrid("simul", 2) },
      { label: "anX+bnY+cnZ=dn", run: () => this.coefGrid("simul", 3) },
      { label: "aX²+bX+c=0", run: () => this.coefGrid("poly", 2) },
      { label: "aX³+bX²+cX+d=0", run: () => this.coefGrid("poly", 3) },
    ]);
  }
  private coefGrid(kind: "simul" | "poly" | "ineq", n: number, op?: ">" | "<" | "≥" | "≤") {
    this.home();
    const cols = [..."abcde"].slice(0, n + 1);
    const rows = kind === "simul" ? n : 1;
    const key = `${kind}${n}`;
    if (!this.coefStore[key]) this.coefStore[key] = Array.from({ length: rows }, () => cols.map(() => ratNum(0)));
    const m = this.coefStore[key];
    const g: Grid = {
      title: undefined,
      cols, rows, sel: [0, 0], cell: (r, c) => cellStr(m[r][c]),
      set: (r, c, ed) => { const v = evaluate(ed.nodes, this.ctx()); if (!isNum(v)) throw mathErr(); m[r][c] = v; },
      ac: () => { for (const row of m) row.fill(ratNum(0)); },
      exec: () => (kind === "simul" ? this.solveSimul(m) : kind === "poly" ? this.solvePoly(m[0]) : this.solveIneq(m[0], op!)),
    };
    g.footer = () => numNodes(m[g.sel[0]][g.sel[1]], this.outOpts());
    this.push({ t: "grid", g });
  }
  private coefStore: Record<string, Num[][]> = {};
  private solveSimul(m: Num[][]) {
    const r = simul(m);
    if (typeof r === "string") { this.push({ t: "msg", lines: [r, "", "[AC]:Back"], back: () => {} }); return; }
    const names = ["X", "Y", "Z"];
    this.showOut(r.map((v, i) => ({ label: `${names[i]}=`, nodes: numNodes(v, this.outOpts()) })), () => {}, () => {});
  }
  private solvePoly(c: Num[]) {
    let roots = polyRoots(c);
    const lines: OutLine[] = [];
    if (!this.setup.cplxRoots && roots.some((r) => !r.im.isZero())) {
      const reals = roots.filter((r) => r.im.isZero());
      if (!reals.length) lines.push({ label: "No Real Roots", text: "" });
      roots = reals;
    }
    roots.forEach((r, i) => lines.push({ label: `X${i + 1}=`, nodes: numNodes(r, this.outOpts()) }));
    if (c.length === 3) {
      const e = quadExtremum(c[0], c[1], c[2]);
      const w = e.max ? "Maximum" : "Minimum";
      lines.push({ label: `X-Value ${w}=`, nodes: numNodes(e.x, this.outOpts()) }, { label: `Y-Value ${w}=`, nodes: numNodes(e.y, this.outOpts()) });
    }
    this.showOut(lines, () => {}, () => {});
  }

  /* ----------------------------- Inequality ------------------------------- */
  private selectIneq() {
    this.list("Polynomial Degree?", [2, 3, 4].map((n) => ({
      label: `ax${"²³⁴"[n - 2]}+bx${n > 2 ? "…" : ""}+c`,
      run: () => this.list(undefined, ([">", "<", "≥", "≤"] as const).map((op) => ({ label: `ax${"²³⁴"[n - 2]}+…${op}0`, run: () => this.coefGrid("ineq", n, op) }))),
    })));
  }
  private solveIneq(c: Num[], op: ">" | "<" | "≥" | "≤") {
    const r = inequality(c, op);
    if (typeof r === "string") { this.push({ t: "msg", lines: [r], back: () => {} }); return; }
    const o = this.outOpts();
    const strict = op === ">" || op === "<";
    const lt = strict ? "<" : "≤";
    const lines: OutLine[] = r.map((p) => {
      if ("point" in p) return { label: "", nodes: [tok("x"), tok("="), ...numNodes(p.point, o)] };
      if ("neq" in p) return { label: "", nodes: [tok("x"), tok("≠"), ...numNodes(p.neq, o)] };
      const nodes: Node[] = [];
      if (p.lo) nodes.push(...numNodes(p.lo, o), tok(lt));
      nodes.push(tok("x"));
      if (p.hi) nodes.push(tok(lt), ...numNodes(p.hi, o));
      return { label: "", nodes };
    });
    this.showOut(lines, () => {});
  }

  /* -------------------------------- Ratio --------------------------------- */
  private selectRatio() {
    this.list("Ratio", [
      { label: "A:B=X:D", run: () => this.ratioGrid(0) },
      { label: "A:B=C:X", run: () => this.ratioGrid(1) },
    ]);
  }
  private ratioGrid(kind: number) {
    this.home();
    const v = this.ratio.v;
    const labels = kind === 0 ? ["A", "B", "D"] : ["A", "B", "C"];
    const g: Grid = {
      title: kind === 0 ? "A:B=X:D" : "A:B=C:X", cols: labels, rows: 1, sel: [0, 0], cell: (_, c) => cellStr(v[c]),
      set: (_, c, ed) => { const x = evaluate(ed.nodes, this.ctx()); if (!isNum(x)) throw mathErr(); v[c] = x; },
      ac: () => {},
      exec: () => {
        const [A, B, C] = v;
        // A:B = X:D → X = A·D/B ; A:B = C:X → X = B·C/A
        const X = kind === 0 ? divN(mulN(A, C), B) : divN(mulN(B, C), A);
        this.showOut([{ label: "X=", nodes: numNodes(X, this.outOpts()) }], () => {});
      },
    };
    g.footer = () => numNodes(v[g.sel[1]], this.outOpts());
    this.push({ t: "grid", g });
  }
}

/* ------------------------------------------------------------------ */
import { add as addX, sub2 as subX, mul as mulX, div as divX } from "./expr";
const addN = (a: Num, b: Num) => addX(a, b);
const subN = (a: Num, b: Num) => subX(a, b);
const mulN = (a: Num, b: Num) => mulX(a, b);
const divN = (a: Num, b: Num) => divX(a, b);

export function nodesText(nodes: Node[]): string {
  return nodes.map((n) => {
    if (n.k === "t") return n.v === "−r" ? "-" : n.v === "neg" ? "-" : n.v.startsWith("cell:") ? n.v.slice(5) : n.v;
    if (n.f === "frac") return `${nodesText(n.s[0])}/${nodesText(n.s[1])}`;
    if (n.f === "pow") return `^(${nodesText(n.s[0])})`;
    if (n.f === "sqrt") return `√(${nodesText(n.s[0])})`;
    return n.s.map(nodesText).join(",");
  }).join("");
}
/** Fill: shift relative references by dr rows / dc columns; a $ before the column or row keeps it fixed. */
function shiftRefs(nodes: Node[], dr: number, dc: number): Node[] {
  const out: Node[] = [];
  const v = (i: number) => (nodes[i]?.k === "t" ? (nodes[i] as { v: string }).v : "");
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.k === "tpl") { out.push({ ...n, s: n.s.map((s) => shiftRefs(s, dr, dc)) }); continue; }
    let j = i;
    const absC = v(j) === "$"; if (absC) j++;
    const col = v(j);
    if (!/^[A-E]$/.test(col)) { out.push(n); continue; }
    j++;
    const absR = v(j) === "$"; if (absR) j++;
    let d = "";
    while (/^[0-9]$/.test(v(j))) d += v(j++);
    if (!d) { out.push(n); continue; }
    const nc = absC ? col : String.fromCharCode(col.charCodeAt(0) + dc);
    const nr = absR ? +d : +d + dr;
    if (nc > "E" || nr < 1 || nr > 45) throw new CalcError("Range ERROR");
    if (absC) out.push(tok("$"));
    out.push(tok(nc));
    if (absR) out.push(tok("$"));
    out.push(...[...String(nr)].map(tok));
    i = j - 1;
  }
  return out;
}
void decToFrac; void exRat;

const up = (v: string) => (v === "x" ? "X" : v === "y" ? "Y" : v);
