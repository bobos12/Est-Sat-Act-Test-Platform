"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n/config";
import { en, makeT, type T } from "@/lib/i18n/translate";

const Ctx = createContext<T>(en);
const PlainLinks = createContext(false);

/** Gives client components the page's language. The dictionary is passed in, so English pages never download Arabic. `plainLinks`: pages shared by both versions, where the proxy picks the language of the next page. */
export function LangProvider({ lang, dict, plainLinks = false, children }: { lang: Lang; dict: Record<string, string>; plainLinks?: boolean; children: ReactNode }) {
  const t = useMemo(() => makeT(lang, dict), [lang, dict]);
  return (
    <Ctx.Provider value={t}>
      <PlainLinks.Provider value={plainLinks}>{children}</PlainLinks.Provider>
    </Ctx.Provider>
  );
}

export const useT = () => useContext(Ctx);
export const usePlainLinks = () => useContext(PlainLinks);
