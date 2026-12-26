"use client";

import { useT } from "@/components/i18n/provider";
import { dateLocale } from "@/lib/i18n/translate";
import { Fragment, useSyncExternalStore } from "react";

function subscribe(tick: () => void) {
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
}
const second = () => Math.floor(Date.now() / 1000);

const two = (n: number) => String(n).padStart(2, "0");

/**
 * Small flash-sale strip beside the pricing heading: the saving and one live timer. The clock
 * is only read in the browser (pages are prerendered), so the server sends the end date and
 * the timer fills in on load. Gone once the sale ends.
 */
export function SaleOffer({ endsAt, save, plans }: { endsAt: string; save: number; plans: string[] }) {
  const t = useT();
  const now = useSyncExternalStore<number | null>(subscribe, second, () => null);
  const end = Math.floor(Date.parse(endsAt) / 1000);
  if (now !== null && now >= end) return null;
  const date = new Intl.DateTimeFormat(dateLocale(t.lang), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(end * 1000);
  const left = now === null ? null : end - now;
  const clock =
    left === null
      ? ["--", "--", "--", "--"]
      : [t.lang === "ar" ? two(Math.floor(left / 86400)) : `${Math.floor(left / 86400)}d`, two(Math.floor((left % 86400) / 3600)), two(Math.floor((left % 3600) / 60)), two(left % 60)];
  return (
    <div className="flex w-full max-w-[400px] shrink-0 items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#e8233a] to-[#ff6a1a] py-2.5 ps-3 pe-2 sm:gap-3 sm:ps-3.5 sm:pe-2.5 text-start text-white shadow-[0_14px_28px_-14px_rgba(232,35,58,.8)]">
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        <span aria-hidden className="text-2xl leading-none max-[359px]:hidden">
          🔥
        </span>
        <div>
          <div className="whitespace-nowrap text-[0.9375rem] font-extrabold leading-tight">{t("Hot offer")}</div>
          <div className="whitespace-nowrap text-[0.8125rem] font-medium leading-tight text-white/90">{t("Up to {n}% off", { n: save })}</div>
        </div>
      </div>
      <div className="flex items-center gap-1" dir="ltr" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="me-0.5 h-[18px] w-[18px] max-sm:hidden" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2M9.5 2h5" />
        </svg>
        {clock.map((v, i) => (
          <Fragment key={i}>
            {i > (t.lang === "ar" ? 0 : 1) ? <span className="text-sm font-bold">:</span> : null}
            <span dir="auto" className="whitespace-nowrap min-w-[1.875rem] max-[359px]:min-w-0 rounded-lg bg-white px-1 py-1.5 text-center text-sm font-extrabold sm:min-w-[2.125rem] sm:text-[0.9375rem] leading-none tabular-nums text-[#d3182f]">{v}</span>
          </Fragment>
        ))}
      </div>
      <span className="sr-only">
        {t("On {plans}. Offer ends {date}, Cairo time.", { plans: plans.join(t(" and ")), date })}
      </span>
    </div>
  );
}
