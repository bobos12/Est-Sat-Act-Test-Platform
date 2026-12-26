"use client";

import { useT } from "@/components/i18n/provider";
import Image from "next/image";
import { useState } from "react";
import { localizeHref } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export type Tone = "math" | "lit" | "est2" | "bio" | "chem" | "other";
export type SwitcherTab = { key: string; label: string; icon: string; tone: Tone; done: number; total: number; panel: React.ReactNode };
export type SwitcherTrack = { key: string; name: string; logo: { src: string; w: number; h: number }; done: number; total: number; tabs: SwitcherTab[]; initialTab: string };

const TONES: Record<Tone, { chip: string; on: string; bar: string }> = {
  math: { chip: "bg-mark-50 text-mark-600", on: "bg-mark-500 text-white", bar: "bg-mark-500" },
  lit: { chip: "bg-warning-50 text-warning-700", on: "bg-warning-500 text-white", bar: "bg-warning-500" },
  est2: { chip: "bg-success-50 text-success-700", on: "bg-success-600 text-white", bar: "bg-success-600" },
  bio: { chip: "bg-success-50 text-success-700", on: "bg-success-600 text-white", bar: "bg-success-600" },
  chem: { chip: "bg-sky/15 text-ink-800", on: "bg-ink-950 text-white", bar: "bg-sky" },
  other: { chip: "bg-paper-2 text-ink-700", on: "bg-ink-950 text-white", bar: "bg-ink-400" },
};

/** Track logos + subject tabs. Every panel is already rendered, so switching is instant (no server round trip). */
export function ExamSwitcher({ tracks, initialTrack }: { tracks: SwitcherTrack[]; initialTrack: string }) {
  const t = useT();
  const [track, setTrack] = useState(initialTrack);
  const [tabs, setTabs] = useState<Record<string, string>>(() => Object.fromEntries(tracks.map((x) => [x.key, x.initialTab])));

  const go = (key: string, tab: string) => {
    setTrack(key);
    setTabs((cur) => ({ ...cur, [key]: tab }));
    window.history.replaceState(null, "", localizeHref(t.lang, `/dashboard?track=${key}&subject=${tab}#exams`));
  };

  return (
    <>
      {tracks.length > 1 ? (
        <div role="tablist" aria-label={t("Exam type")} className={cn("mt-4 grid gap-2.5 px-4 sm:gap-3 sm:px-6", tracks.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
          {tracks.map((x) => {
            const on = x.key === track;
            return (
              <button
                key={x.key}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`${t("{name} exams", { name: x.name })}, ${t("{done} of {total} done", { done: x.done, total: x.total })}`}
                onClick={() => go(x.key, tabs[x.key])}
                className={cn(
                  "relative flex flex-col items-center gap-2.5 rounded-2xl px-3 pb-3 pt-4 transition active:scale-[.98] sm:pt-5",
                  on ? "bg-mark-50/60 ring-2 ring-mark-500" : "bg-white ring-1 ring-line hover:-translate-y-0.5 hover:ring-ink-300",
                )}
              >
                {on ? (
                  <span aria-hidden className="absolute end-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-mark-500 text-[0.625rem] font-bold text-white">
                    ✓
                  </span>
                ) : null}
                <Image src={x.logo.src} alt="" width={x.logo.w} height={x.logo.h} className={cn("h-9 w-auto max-w-[85%] object-contain mix-blend-multiply sm:h-11", !on && "opacity-75")} />
                <span className="w-full">
                  <span className="block text-center text-xs font-semibold text-ink-600 tabular">
                    {t.lang === "ar" ? t("{done} of {total} done", { done: x.done, total: x.total }) : `${x.done}/${x.total} done`}
                  </span>
                  <span className="mx-auto mt-1.5 block h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-paper-3">
                    <span className="block h-full rounded-full bg-success-600 transition-all" style={{ width: `${x.total ? (100 * x.done) / x.total : 0}%` }} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {tracks.map((x) => (
        <div key={x.key} hidden={x.key !== track} className="mt-5 border-t border-line px-4 pb-6 pt-5 sm:px-6">
          {x.tabs.length > 1 ? (
            <div role="tablist" aria-label={t("{name} subject", { name: x.name })} className="mb-5 grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-paper p-1.5">
              {x.tabs.map((tab) => {
                const on = tab.key === tabs[x.key];
                const tone = TONES[tab.tone];
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => go(x.key, tab.key)}
                    className={cn(
                      "flex min-w-0 items-center justify-center gap-2.5 rounded-xl px-2 py-2.5 text-start transition sm:justify-start sm:px-3",
                      on ? "bg-white shadow-[0_6px_16px_-10px_rgba(10,15,28,.45)] ring-1 ring-line" : "text-ink-600 hover:bg-white/60",
                    )}
                  >
                    <span aria-hidden className={cn("hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg font-display text-base font-bold transition sm:flex", on ? tone.on : tone.chip)}>
                      {tab.icon}
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block truncate text-sm font-semibold", on ? "text-ink-950" : "text-ink-700")}>{tab.label}</span>
                      <span className="mt-1 flex items-center gap-1.5">
                        <span className="hidden h-1 w-10 overflow-hidden rounded-full bg-paper-3 sm:block">
                          <span className={cn("block h-full rounded-full", tone.bar)} style={{ width: `${tab.total ? (100 * tab.done) / tab.total : 0}%` }} />
                        </span>
                        <span className="text-[0.6875rem] text-ink-500 tabular">
                          {tab.done}/{tab.total}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
          {x.tabs.map((tab) => (
            <div key={tab.key} role="tabpanel" hidden={tab.key !== tabs[x.key]}>
              {tab.panel}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
