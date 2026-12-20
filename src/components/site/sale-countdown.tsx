"use client";

import { useEffect, useState } from "react";

function left(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  return d ? `${d}d ${h}h ${mm}m` : h ? `${h}h ${mm}m` : `${mm}m`;
}

/** Live "Offer ends in …" for a real sale. Shows the end date too, so the deadline is never vague. */
export function SaleCountdown({ endsAt, className }: { endsAt: string; className?: string }) {
  const end = Date.parse(endsAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(end);
  return (
    <p className={className} suppressHydrationWarning>
      {end > now ? (
        <>
          Offer ends in <b className="tabular">{left(end - now)}</b> · {date}
        </>
      ) : (
        "This offer has ended. The regular price applies."
      )}
    </p>
  );
}
