"use client";

import { useT } from "@/components/i18n/provider";
import { useState, type ReactNode } from "react";

/** A list that shows its first 4 items on phones until "Show all" is tapped. Wider screens always show everything. */
export function ShowMoreList({ total, label, className, children }: { total: number; label: string; className?: string; children: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const collapsible = total > 4;
  return (
    <>
      <ul className={`clip-list ${className ?? ""}`} data-collapsed={collapsible && !open}>
        {children}
      </ul>
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-lg)] bg-white text-[0.9375rem] font-semibold text-mark-600 ring-1 ring-line sm:hidden"
        >
          {open ? t("Show fewer") : t("Show all {n} {label}", { n: total, label })}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={open ? "rotate-180" : undefined}>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      ) : null}
    </>
  );
}
