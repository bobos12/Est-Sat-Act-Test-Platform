"use client";

import { useT } from "@/components/i18n/provider";
import Link from "@/components/i18n/link";
import { useRouter } from "next/navigation";
import { localizeHref } from "@/lib/i18n/config";
import { useEffect, useState } from "react";

const SECONDS = 4;

export function Welcome({ next }: { next: string }) {
  const t = useT();
  const router = useRouter();
  const [left, setLeft] = useState(SECONDS);
  useEffect(() => {
    const timer = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (left <= 0) router.replace(localizeHref(t.lang, next));
  }, [left, next, router, t.lang]);

  return (
    <div className="text-center">
      <div className="relative mx-auto h-24 w-24">
        <span className="absolute inset-0 animate-ping rounded-full bg-success-600/20" />
        <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-success-600 text-white shadow-xl shadow-success-600/30">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
      </div>
      <h1 className="mt-8 font-display text-4xl font-medium text-ink-950">{t("You're confirmed! 🎉")}</h1>
      <p className="mt-3 text-lg text-ink-600">{t("Your TargetScore account is ready. Let's get you to your first exam.")}</p>

      <div className="mx-auto mt-8 h-1.5 w-56 overflow-hidden rounded-full bg-paper-3">
        <div className="h-full rounded-full bg-mark-500 transition-[width] duration-1000 ease-linear" style={{ width: `${((SECONDS - Math.max(left, 0)) / SECONDS) * 100}%` }} />
      </div>
      <p className="mt-3 text-sm text-ink-500">{t("Taking you there in {n}s…", { n: Math.max(left, 0) })}</p>

      <Link
        href={next}
        replace
        className="mt-8 inline-flex h-12 items-center justify-center rounded-xl bg-mark-500 px-8 font-semibold text-white shadow-lg shadow-mark-500/25 hover:bg-mark-600"
      >
        {t("Go now →")}
      </Link>
    </div>
  );
}
