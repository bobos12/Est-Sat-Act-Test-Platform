"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

function subscribe(tick: () => void) {
  const t = setInterval(tick, 1000);
  return () => clearInterval(t);
}
const second = () => Math.floor(Date.now() / 1000);

/**
 * Countdown to the end of a real sale. The clock is only read in the browser (pages are
 * prerendered), so the server sends the end date and the timer fills in on load.
 */
export function SaleCountdown({ endsAt, dark }: { endsAt: string; dark?: boolean }) {
  const now = useSyncExternalStore<number | null>(subscribe, second, () => null);
  const end = Math.floor(Date.parse(endsAt) / 1000);
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(end * 1000);
  if (now !== null && now >= end) {
    return <p className="mt-3 text-sm opacity-75">This offer has ended. The regular price applies.</p>;
  }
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
        "mt-5 overflow-hidden rounded-2xl ring-1 ring-inset",
        dark ? "bg-gradient-to-b from-white/[0.09] to-white/[0.03] ring-white/15" : "bg-gradient-to-b from-white to-[#f5f7fc] ring-[#0a0f1c]/10",
      )}
    >
      <p className={cn("flex items-center justify-between gap-3 px-4 pt-3 text-xs", dark ? "text-white/60" : "text-[#5b6478]")}>
        <span className={cn("flex items-center gap-2 font-semibold", dark ? "text-white" : "text-[#0a0f1c]")}>
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#ff4d5e] shadow-[0_0_0_3px_rgba(255,77,94,.2)] motion-safe:animate-pulse" />
          Offer ends
        </span>
        <span className="tabular-nums">{date}</span>
      </p>
      <div className={cn("grid grid-cols-4 divide-x pb-3 pt-2.5", dark ? "divide-white/10" : "divide-[#0a0f1c]/[0.08]")} aria-hidden="true">
        {parts.map(([label, n]) => (
          <div key={label} className="text-center">
            <div className={cn("text-[1.625rem] font-semibold leading-none tracking-tight tabular-nums", dark ? "text-white" : "text-[#0a0f1c]")}>
              {n === null ? "--" : String(n).padStart(2, "0")}
            </div>
            <div className={cn("mt-1.5 text-[0.6875rem]", dark ? "text-white/55" : "text-[#5b6478]")}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
