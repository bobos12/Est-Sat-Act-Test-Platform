import "server-only";
import { cookies } from "next/headers";
import { lang as rootLang } from "next/root-params";
import { ar } from "./ar";
import { arClient } from "./ar-client";
import { DEFAULT_LANG, isLang, LANG_COOKIE, localizeHref, type Lang } from "./config";
import { en, makeT, type T } from "./translate";

const arabic = makeT("ar", { ...arClient, ...ar });

/** Language of the page being rendered. English on pages outside app/[lang]. Server Components only. */
export async function getLang(): Promise<Lang> {
  const l = await rootLang();
  return isLang(l) ? l : "en";
}

export async function getT(): Promise<T> {
  return (await getLang()) === "ar" ? arabic : en;
}

/** For redirects in server actions and signed-in pages, where root params aren't available: the visitor's language. */
export async function localPath(path: string) {
  const l = (await cookies()).get(LANG_COOKIE)?.value;
  return localizeHref(isLang(l) ? l : DEFAULT_LANG, path);
}
