"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n/config";
import { en, makeT, type T } from "@/lib/i18n/translate";

const Ctx = createContext<T>(en);

/** Gives client components the page's language. The dictionary is passed in, so English pages never download Arabic. */
export function LangProvider({ lang, dict, children }: { lang: Lang; dict: Record<string, string>; children: ReactNode }) {
  const t = useMemo(() => makeT(lang, dict), [lang, dict]);
  return <Ctx.Provider value={t}>{children}</Ctx.Provider>;
}

export const useT = () => useContext(Ctx);
