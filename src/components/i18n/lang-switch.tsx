"use client";

import type { MouseEvent } from "react";
import { isArabicOnly, isEnglishOnly, splitLang } from "@/lib/i18n/config";
import { useT } from "./provider";

/** "عربي" / "English": the same page in the other language. */
export function LangSwitch({ className, full }: { className?: string; full?: boolean }) {
  const { lang } = useT();
  const to = lang === "ar" ? "en" : "ar";
  const go = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const { path } = splitLang(location.pathname);
    const qs = new URLSearchParams(location.search);
    // The proxy stores ?lang= as the visitor's choice and removes it from the address.
    qs.set("lang", to);
    // A full load on purpose: the two languages have separate root layouts.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign(`${isEnglishOnly(path) ? "/dashboard" : isArabicOnly(path) ? "/" : path}?${qs}${location.hash}`);
  };
  return (
    <a href={to === "ar" ? "/?lang=ar" : "/en"} hrefLang={to} lang={to} onClick={go} className={className}>
      {to === "ar" ? (
        "عربي"
      ) : full ? (
        "English"
      ) : (
        <>
          <span className="max-sm:hidden">English</span>
          <span className="sm:hidden">EN</span>
        </>
      )}
    </a>
  );
}
