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
    <div className="mt-4">
      <p className={cn("text-xs font-semibold", dark ? "text-[#ffb3bc]" : "text-[#e8233a]")}>Offer ends {date}</p>
      <div className="mt-2 grid max-w-[260px] grid-cols-4 gap-1.5" aria-hidden="true">
        {parts.map(([label, n]) => (
          <div key={label} className={cn("rounded-xl py-2 text-center", dark ? "bg-white/10" : "bg-[#fdecee]")}>
            <div className={cn("text-lg font-bold leading-none tabular-nums", dark ? "text-white" : "text-[#e8233a]")}>{n === null ? "--" : String(n).padStart(2, "0")}</div>
            <div className="mt-1 text-[0.625rem] uppercase tracking-wide opacity-70">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
