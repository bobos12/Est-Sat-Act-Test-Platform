import { ButtonLink } from "@/components/ui/button";
import { formatPrice, getActivePlans } from "@/lib/catalog";
import { PAYMENT_TERMS, planNote, planPitch } from "@/lib/marketing";
import { SaleCountdown } from "./sale-countdown";
import { cn } from "@/lib/utils";

/** Lists active plans from the database. No placeholder prices are ever shown. */
export async function PlanList() {
  const plans = await getActivePlans();

  if (plans.length === 0) {
    return (
      <div className="rounded-[var(--radius-lg)] bg-white p-8 ring-1 ring-line sm:p-10">
        <p className="font-display text-2xl font-medium text-ink-950">Free exams are open now.</p>
        <p className="mt-3 max-w-xl text-ink-600">
          Create a free account to take every exam marked Free. Premium plans with the full mock exam library are
          coming soon.
        </p>
        <ButtonLink href="/sign-up" className="mt-6">
          Create free account
        </ButtonLink>
      </div>
    );
  }

  const monthly = plans.find((p) => p.period === "months" && p.interval_months === 1)?.price_cents;
  return (
    <>
      <div className={cn("grid items-stretch gap-5 md:grid-cols-2", plans.length >= 4 ? "xl:grid-cols-4" : "lg:grid-cols-3")}>
        {plans.map((plan) => {
          const pitch = planPitch(plan, monthly);
          const dark = pitch.featured;
          return (
            <div
              key={plan.id}
              className={cn(
                "relative flex flex-col rounded-[var(--radius-lg)] p-6 sm:p-7",
                dark ? "order-first mt-3 bg-ink-950 text-paper shadow-2xl ring-2 ring-mark-500 md:order-none md:mt-0" : "bg-white ring-1 ring-line",
              )}
            >
              {dark ? (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-mark-500 px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-white shadow-lg">
                  ★ Recommended
                </span>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-2xl">{plan.name}</h3>
                {pitch.save > 0 ? (
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold text-white", pitch.regular ? "bg-danger-600" : "bg-success-600")}>
                    {pitch.regular ? `−${pitch.save}%` : `Save ${pitch.save}%`}
                  </span>
                ) : null}
              </div>
              {pitch.hook ? <p className="mt-1 text-sm opacity-70">{pitch.hook}</p> : null}
              {pitch.regular ? (
                <p className="mt-4 text-lg font-semibold tabular opacity-50">
                  <s>{formatPrice(pitch.regular, plan.currency)}</s>
                </p>
              ) : null}
              <p className={cn("font-display text-5xl font-medium tabular", pitch.regular ? "mt-0.5" : "mt-5")}>
                {formatPrice(pitch.price, plan.currency)}
                <span className="ml-1 font-sans text-base font-normal opacity-60">/ {pitch.period}</span>
              </p>
              {pitch.saleEndsAt ? (
                <SaleCountdown endsAt={pitch.saleEndsAt} className={cn("mt-2 text-sm", dark ? "text-[#ffb3bc]" : "text-danger-600")} />
              ) : null}
              <p className="mt-2 text-sm opacity-75">
                {planNote(plan, pitch)}
                {pitch.perDay ? ` · less than ${pitch.perDay} EGP a day` : ""}
              </p>
              <ButtonLink href={`/checkout/${plan.code}`} variant={dark ? "primary" : "accent"} className="mt-6 w-full">
                {pitch.cta} →
              </ButtonLink>
              {plan.features.length ? (
                <ul className="mt-6 space-y-2.5 border-t border-current/10 pt-6 text-[0.9375rem]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2.5">
                      <span className={cn("mt-0.5 shrink-0 font-bold", dark ? "text-sky" : "text-mark-500")}>✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-ink-600">
        <span>📱 Pay with InstaPay or Vodafone Cash</span>
        <span>⚡ Access unlocks as soon as we confirm your payment</span>
        <span>✓ {PAYMENT_TERMS}</span>
      </p>
    </>
  );
}

export function PlanListSkeleton() {
  return <div className="h-64 animate-pulse rounded-[var(--radius-lg)] bg-paper-2" />;
}
