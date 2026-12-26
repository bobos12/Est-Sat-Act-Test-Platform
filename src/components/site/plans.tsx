import { getT } from "@/lib/i18n/server";
import { ButtonLink } from "@/components/ui/button";
import { formatPrice, getActivePlans, type Plan } from "@/lib/catalog";
import { PAYMENT_TERMS, currentOffer, egpText, monthlyPrice, planNote, planPitch } from "@/lib/marketing";
import { SaleOffer } from "./sale-countdown";
import { cn } from "@/lib/utils";

/** Lists active plans from the database. No placeholder prices are ever shown. */
export async function PlanList() {
  return <PlanCards plans={await getActivePlans()} />;
}

/** The running sale, shown once beside the page heading. */
export async function CurrentOffer() {
  const t = await getT();
  const offer = currentOffer(await getActivePlans(), t);
  return offer ? <SaleOffer {...offer} /> : null;
}

export async function PlanCards({ plans }: { plans: Plan[] }) {
  const t = await getT();
  if (plans.length === 0) {
    return (
      <div className="rounded-[var(--radius-lg)] bg-white p-8 ring-1 ring-line sm:p-10">
        <p className="font-display text-2xl font-medium text-ink-950">{t("Free exams are open now.")}</p>
        <p className="mt-3 max-w-xl text-ink-600">
          {t("Create a free account to take every exam marked Free. Premium plans with the full mock exam library are coming soon.")}
        </p>
        <ButtonLink href="/sign-up" className="mt-6">
          {t("Create free account")}
        </ButtonLink>
      </div>
    );
  }

  const monthly = monthlyPrice(plans);
  return (
    <>
      <div className={cn("grid items-stretch gap-5 md:grid-cols-2", plans.length >= 4 ? "xl:grid-cols-4" : "lg:grid-cols-3")}>
        {plans.map((plan) => {
          const pitch = planPitch(plan, monthly, t);
          const dark = pitch.featured;
          return (
            <div
              key={plan.id}
              className={cn(
                "relative flex flex-col rounded-[var(--radius-lg)] p-6 sm:p-7",
                dark ? "order-first mt-3 bg-ink-950 text-paper shadow-2xl ring-2 ring-mark-500 md:order-none md:mt-0 lg:-my-4 lg:py-11" : "bg-white ring-1 ring-line",
              )}
            >
              {dark ? (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-mark-500 px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-white shadow-lg">
                  {t("★ Recommended")}
                </span>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-2xl">{t(plan.name)}</h3>
                {pitch.save > 0 ? (
                  <span dir="auto"
                    className={cn(
                      "rounded-full font-bold text-white",
                      pitch.regular
                        ? "bg-gradient-to-br from-[#ff7a18] to-[#e8233a] px-3 py-1 text-sm shadow-[0_8px_18px_-8px_rgba(232,35,58,.75)] motion-safe:animate-pulse"
                        : "bg-success-600 px-2.5 py-1 text-xs",
                    )}
                  >
                    {pitch.regular ? `🔥 −${pitch.save}%` : t("Save {n}%", { n: pitch.save })}
                  </span>
                ) : null}
              </div>
              {pitch.hook ? <p className="mt-1 text-sm opacity-70">{pitch.hook}</p> : null}
              {pitch.regular ? (
                <>
                  <span className={cn("mt-4 self-start rounded-full px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-wide", dark ? "bg-[#e8233a]/20 text-[#ffb3bc]" : "bg-[#fdecee] text-[#e8233a]")}>
                    {t("Limited-time offer")}
                  </span>
                  <p className="mt-3">
                    <s className="relative inline-block text-xl font-semibold tabular text-ink-400 no-underline">
                      {formatPrice(pitch.regular, plan.currency, t.lang)}
                      <span aria-hidden className="absolute -inset-x-1 top-1/2 h-[2.5px] -rotate-[8deg] rounded bg-[#e8233a]" />
                    </s>
                  </p>
                </>
              ) : null}
              <p className={cn("font-display text-5xl font-medium tabular rtl:text-4xl", pitch.regular ? "mt-0.5" : "mt-5")}>
                {formatPrice(pitch.price, plan.currency, t.lang)}
                <span className="ms-1 font-sans text-base font-normal opacity-60">/ {pitch.period}</span>
              </p>
              {pitch.saved ? (
                <p className={cn("mt-1 text-sm font-bold", dark ? "text-[#7be0a4]" : "text-success-700")}>{t("You save {price}", { price: formatPrice(pitch.saved, plan.currency, t.lang) })}</p>
              ) : null}
              <p className="mt-2 text-sm opacity-75">
                {planNote(plan, pitch, t)}
                {pitch.perDay ? ` · ${t("less than {price} a day", { price: egpText(pitch.perDay, t) })}` : ""}
              </p>
              <ButtonLink href={`/checkout/${plan.code}`} variant={dark ? "primary" : "accent"} className="mt-6 w-full">
                {pitch.cta} {t("→")}
              </ButtonLink>
              {plan.features.length ? (
                <ul className="mt-6 space-y-2.5 border-t border-current/10 pt-6 text-[0.9375rem]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2.5">
                      <span className={cn("mt-0.5 shrink-0 font-bold", dark ? "text-sky" : "text-mark-500")}>✓</span>
                      {t(f)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-ink-600">
        <span>{t("📱 Pay with InstaPay or Vodafone Cash")}</span>
        <span>{t("⚡ Access unlocks as soon as we confirm your payment")}</span>
        <span>✓ {t(PAYMENT_TERMS)}</span>
      </p>
    </>
  );
}

export function PlanListSkeleton() {
  return <div className="h-64 animate-pulse rounded-[var(--radius-lg)] bg-paper-2" />;
}
