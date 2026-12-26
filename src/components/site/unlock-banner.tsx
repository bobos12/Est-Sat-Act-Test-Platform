import { getT } from "@/lib/i18n/server";
import Link from "@/components/i18n/link";

type Locked = { title: string; questions: number; minutes: number };

/**
 * Upsell shown to students without a membership. Uses real numbers only:
 * the exams they can't open, the questions inside them, and the actual price.
 */
export async function UnlockBanner({ locked, compact = false }: { locked: Locked[]; compact?: boolean }) {
  const t = await getT();
  if (!locked.length) return null;
  const questions = locked.reduce((n, e) => n + e.questions, 0);
  const hours = Math.round(locked.reduce((n, e) => n + e.minutes, 0) / 6) / 10;
  const shown = locked.slice(0, compact ? 3 : 4);
  const more = locked.length - shown.length;

  return (
    <section className="relative overflow-hidden rounded-[28px] bg-ink-950 text-paper shadow-[0_30px_70px_-30px_rgba(21,89,237,.55)] ring-1 ring-white/10">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="dash-float absolute -start-24 -top-24 h-80 w-80 rounded-full bg-mark-500/40 blur-3xl" />
        <div className="dash-float absolute -bottom-32 right-1/3 h-72 w-72 rounded-full bg-sky/20 blur-3xl [animation-delay:-6s]" />
        <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: "linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)", backgroundSize: "30px 30px" }} />
      </div>

      <div className="relative grid gap-7 p-5 sm:gap-8 sm:p-9 lg:grid-cols-[1.35fr_1fr] lg:items-center">
        {/* The gap */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-warning-500/15 px-3 py-1 text-xs font-semibold text-[#F6C877] ring-1 ring-inset ring-warning-500/30">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F6C877] motion-safe:animate-pulse" />
            {t("You're only seeing part of the library")}
          </span>
          <h2 className="mt-4 font-display text-[1.75rem] leading-[1.12] sm:text-4xl">
            {t.lang === "ar" ? `${t.n(locked.length, "exam")} مقفول أمامك.` : `${locked.length} full ${locked.length === 1 ? "exam is" : "exams are"} locked.`}
            <span className="block text-sky">{t("That's {n} you haven't practised.", { n: t.n(questions, "question") })}</span>
          </h2>
          <p className="mt-4 hidden max-w-xl sm:block text-[0.9375rem] leading-relaxed text-ink-300">
            {t("Every official paper is different. The more full, timed mocks you take, the fewer surprises on exam day, and the faster you find the topics that cost you points.")}
          </p>

          <ul className="mt-5 flex flex-wrap gap-2">
            {shown.map((e, i) => (
              <li key={e.title} className={`${i >= 2 ? "hidden sm:flex" : "flex"} items-center gap-1.5 min-w-0 max-w-full rounded-xl bg-white/[0.07] px-3 py-2 text-sm ring-1 ring-inset ring-white/10`}>
                <span aria-hidden>🔒</span>
                <span className="min-w-0 max-w-[16rem] truncate">{e.title}</span>
              </li>
            ))}
            {locked.length > 2 ? <li className={`${more > 0 ? "flex" : "flex sm:hidden"} items-center rounded-xl bg-white/[0.07] px-3 py-2 text-sm text-ink-300 ring-1 ring-inset ring-white/10`}>+<span className="sm:hidden">{locked.length - 2}</span><span className="hidden sm:inline">{more}</span>&nbsp;{t("more")}</li> : null}
          </ul>

          {!compact ? (
            <dl className="mt-6 hidden sm:grid max-w-md grid-cols-3 gap-2 sm:gap-3">
              {[
                { k: locked.length, l: t("locked exams") },
                { k: questions.toLocaleString("en"), l: t("questions") },
                { k: t("{n}h", { n: hours }), l: t("of timed practice") },
              ].map((s) => (
                <div key={s.l} className="min-w-0 rounded-2xl bg-white/[0.06] px-2.5 py-3 ring-1 sm:px-3 ring-inset ring-white/10">
                  <dd className="font-display text-xl tabular sm:text-2xl">{s.k}</dd>
                  <dt className="text-[0.6875rem] leading-snug text-ink-400 sm:text-xs">{s.l}</dt>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        {/* The offer */}
        <div className="rounded-3xl bg-white p-5 text-ink-950 sm:p-6 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] sm:text-xs text-mark-500">{t("TargetScore membership")}</p>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-success-600 px-2.5 py-1 text-[0.6875rem] font-bold text-white">{t("Save up to 52%")}</span>
          </div>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-sm text-ink-500">{t("from")}</span>
            <span className="font-display text-5xl tabular">192</span>
            <span className="text-sm text-ink-500">{t("EGP / month")}</span>
          </p>
          <p className="text-xs text-ink-500">{t("on the yearly plan · less than 7 EGP a day")}</p>
          <ul className="mt-5 space-y-2 text-sm">
            {[t("Every EST, SAT and ACT exam, unlocked"), t("An explanation for every answer"), t("Score out of 800 and your weakest topic"), t("New exams the moment they're published")].map((v) => (
              <li key={v} className="flex gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mark-500 text-[0.6875rem] font-bold text-white">✓</span>
                {v}
              </li>
            ))}
          </ul>
          <Link
            href="/pricing"
            className="mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-mark-500 py-3.5 text-base font-semibold text-white shadow-lg shadow-mark-500/30 transition hover:-translate-y-0.5 hover:bg-mark-600"
          >
            {t("Unlock all {n} →", { n: t.n(locked.length, "exam") })}
          </Link>
          <p className="mt-3 text-center text-xs text-ink-500">{t("One-time payment · no auto-renew")}</p>
        </div>
      </div>
    </section>
  );
}
