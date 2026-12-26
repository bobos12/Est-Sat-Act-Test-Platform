import type { Lang } from "./config";

type Vars = Record<string, string | number>;

/** Counted words. Arabic: [one, two, 3–10, 11+]. */
const NOUNS = {
  exam: { en: ["exam", "exams"], ar: ["امتحان واحد", "امتحانين", "امتحانات", "امتحان"] },
  test: { en: ["test", "tests"], ar: ["امتحان واحد", "امتحانين", "امتحانات", "امتحان"] },
  question: { en: ["question", "questions"], ar: ["سؤال واحد", "سؤالين", "أسئلة", "سؤال"] },
  min: { en: ["min", "min"], ar: ["دقيقة واحدة", "دقيقتين", "دقائق", "دقيقة"] },
  minute: { en: ["minute", "minutes"], ar: ["دقيقة واحدة", "دقيقتين", "دقائق", "دقيقة"] },
  module: { en: ["module", "modules"], ar: ["جزء واحد", "جزئين", "أجزاء", "جزء"] },
  attempt: { en: ["attempt", "attempts"], ar: ["محاولة واحدة", "محاولتين", "محاولات", "محاولة"] },
  try: { en: ["try", "tries"], ar: ["محاولة واحدة", "محاولتين", "محاولات", "محاولة"] },
  day: { en: ["day", "days"], ar: ["يوم واحد", "يومين", "أيام", "يوم"] },
  month: { en: ["month", "months"], ar: ["شهر", "شهرين", "شهور", "شهر"] },
  pt: { en: ["pt", "pts"], ar: ["نقطة واحدة", "نقطتين", "نقاط", "نقطة"] },
} as const;
export type Noun = keyof typeof NOUNS;

export type T = {
  /** The English text is the key; a missing translation falls back to it. */
  (text: string, vars?: Vars): string;
  lang: Lang;
  /** "1 exam", "12 exams" / "امتحان واحد", "12 امتحان". */
  n: (count: number, noun: Noun) => string;
};

export function makeT(lang: Lang, dict: Record<string, string>): T {
  const t = (text: string, vars?: Vars) => {
    const s = dict[text] ?? text;
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
  };
  const n = (count: number, noun: Noun) => {
    const shown = count.toLocaleString("en");
    if (lang === "en") return `${shown} ${NOUNS[noun].en[count === 1 ? 0 : 1]}`;
    const [one, two, few, many] = NOUNS[noun].ar;
    if (count === 1) return one;
    if (count === 2) return two;
    const r = count % 100;
    return `${shown} ${r >= 3 && r <= 10 ? few : many}`;
  };
  return Object.assign(t, { lang, n });
}

/** English, for shared code called without a language (admin, results, practice). */
export const en = makeT("en", {});

/** Dates in the reader's language, with Western digits like the exam itself. */
export const dateLocale = (lang: Lang) => (lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB");
