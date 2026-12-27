/** Languages of the student-facing site. Arabic is the default at the plain URLs, English lives under /en. */
export const LANGS = ["en", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (v: unknown): v is Lang => v === "en" || v === "ar";

export const DEFAULT_LANG: Lang = "ar";

/** Remembers the visitor's choice, so English-only pages (exam, results, practice) lead back to it. */
export const LANG_COOKIE = "ts_lang";

/** English on purpose: the exam room, results, the question bank and admin. Plus routes without pages. */
const ENGLISH_ONLY = /^\/(admin|exam|results|practice|two-step|api|auth|media)(\/|$)/;
export const isEnglishOnly = (path: string) => ENGLISH_ONLY.test(path);

/** Written in Arabic only: one address, no /en version. */
const ARABIC_ONLY = /^\/articles(\/|$)/;
export const isArabicOnly = (path: string) => ARABIC_ONLY.test(path);

/** "/en/exams" → { lang: "en", path: "/exams" }; "/exams" → { lang: null, path: "/exams" }. */
export function splitLang(pathname: string): { lang: Lang | null; path: string } {
  const m = /^\/(en|ar)(\/.*)?$/.exec(pathname);
  return m ? { lang: m[1] as Lang, path: m[2] || "/" } : { lang: null, path: pathname };
}

/** The same internal link in the given language. External, hash and one-language links are left alone. */
export function localizeHref(lang: Lang, href: string) {
  if (lang === DEFAULT_LANG || !href.startsWith("/") || href.startsWith("//")) return href;
  const [, path, rest] = /^([^?#]*)(.*)$/.exec(href)!;
  if (isEnglishOnly(path) || isArabicOnly(path) || splitLang(path).lang) return href;
  return `/${lang}${path === "/" ? "" : path}${rest}`;
}
