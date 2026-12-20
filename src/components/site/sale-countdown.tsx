"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

function subscribe(tick: () => void) {
  const t = setInterval(tick, 1000);
  return () => clearInterval(t);
}
const second = () => Math.floor(Date.now() / 1000);

/**
 * The one offer panel beside the pricing heading: the saving, the plans it covers and a live
 * timer. The clock is only read in the browser (pages are prerendered), so the server sends
 * the end date and the timer fills in on load. Gone once the sale ends.
 */
export function SaleOffer({ endsAt, save, plans, className }: { endsAt: string; save: number; plans: string[]; className?: string }) {
  const now = useSyncExternalStore<number | null>(subscribe, second, () => null);
  const end = Math.floor(Date.parse(endsAt) / 1000);
  if (now !== null && now >= end) return null;
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(end * 1000);
  const left = now === null ? null : end - now;
  const parts: [string, number | null][] = [
    ["days", left === null ? null : Math.floor(left / 86400)],
    ["hrs", left === null ? null : Math.floor((left % 86400) / 3600)],
    ["min", left === null ? null : Math.floor((left % 3600) / 60)],
    ["sec", left === null ? null : left % 60],
  ];
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-3xl bg-[#0a1533] p-5 text-left text-white shadow-[0_24px_50px_-24px_rgba(21,89,237,.6)] ring-1 ring-inset ring-white/10 sm:max-w-[440px] sm:p-6",
        className,
      )}
    >
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-[#1559ed]/50 blur-3xl" />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <div className="text-2xl font-bold leading-tight tracking-tight">Save up to {save}%</div>
          <div className="mt-1 text-sm text-white/70">on {plans.join(" and ")}</div>
        </div>
        <div className="shrink-0 rounded-full bg-gradient-to-br from-[#ff7a18] to-[#e8233a] px-3 py-1.5 text-xs font-bold">🔥 Limited offer</div>
      </div>
      <div className="relative mt-5 grid grid-cols-4 divide-x divide-white/10 rounded-2xl bg-white/[0.07] py-3 ring-1 ring-inset ring-white/10" aria-hidden="true">
        {parts.map(([label, n]) => (
          <div key={label} className="text-center">
            <div className="text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums">{n === null ? "--" : String(n).padStart(2, "0")}</div>
            <div className="mt-1.5 text-[0.6875rem] text-white/60">{label}</div>
          </div>
        ))}
      </div>
      <div className="relative mt-3 text-xs text-white/70">Offer ends {date}. Regular prices apply after that.</div>
    </div>
  );
}
