import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/i18n/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireViewer } from "@/lib/auth/session";
import { getActivePlans } from "@/lib/catalog";
import { trackPaywall } from "@/lib/paywall";
import { egpText, PAYMENT_TERMS } from "@/lib/marketing";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";
import { ManualCheckout, PendingCard } from "../checkout-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Checkout"), robots: { index: false } };
}

export default async function CheckoutPage({ params }: PageProps<"/[lang]/checkout/[plan]">) {
  const t = await getT();
  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-10 sm:px-6 sm:pt-12">
      <Link href="/pricing" className="text-sm text-ink-500 hover:text-ink-950">
        {t("← All plans")}
      </Link>
      <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-[var(--radius-lg)] bg-paper-2" />}>
        <Checkout params={params} />
      </Suspense>
    </div>
  );
}

async function Checkout({ params }: { params: PageProps<"/[lang]/checkout/[plan]">["params"] }) {
  const t = await getT();
  const { plan: code } = await params;
  const viewer = await requireViewer(`/checkout/${code}`);
  const plan = (await getActivePlans()).find((p) => p.code === code);
  if (!plan) notFound();

  const supabase = await createClient();
  // The server's price for this student right now (sale included) and when their access would end.
  const { data: q } = await supabase.rpc("quote_plan", { p_plan_code: plan.code, p_code: null });
  const quote = q as { error?: string; subtotal_cents: number; access_until?: string } | null;
  if (quote?.error === "NO_SITTING" || !quote || quote.error) {
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-[var(--radius-xl)] bg-white p-8 text-center ring-1 ring-line">
        <h1 className="font-display text-3xl text-ink-950">{t("This plan isn't available right now")}</h1>
        <p className="mt-3 text-ink-600">
          {quote?.error === "NO_SITTING"
            ? t("The next exam sitting hasn't been announced yet, so we can't set the Season Pass end date. Pick another plan for now.")
            : t("Please pick another plan.")}
        </p>
        <Link href="/pricing" className="mt-6 inline-flex h-11 items-center rounded-[var(--radius-md)] bg-ink-950 px-5 text-sm font-medium text-paper">
          {t("See plans")}
        </Link>
      </div>
    );
  }
  const { data: pending } = await supabase
    .from("payments")
    .select("merchant_reference, amount_cents, plans(name)")
    .eq("user_id", viewer.id)
    .eq("status", "pending")
    .in("provider", ["instapay", "vodafone_cash"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!pending) await trackPaywall("checkout_start", plan.code);

  return (
    <div className="mt-6">
      <header className="mb-8 max-w-2xl">
        <h1 className="font-display text-4xl font-medium text-ink-950 sm:text-5xl">{t("Complete your subscription")}</h1>
        <p className="mt-3 text-ink-600">{t("Three quick steps: pick a method, send the amount, upload the screenshot.")}</p>
      </header>
      {pending ? (
        <PendingCard
          reference={pending.merchant_reference}
          amount={egpText(pending.amount_cents / 100, t)}
          planName={(Array.isArray(pending.plans) ? pending.plans[0]?.name : (pending.plans as { name: string } | null)?.name) ?? plan.name}
        />
      ) : (
        <ManualCheckout
          userId={viewer.id}
          extendsAccess={viewer.hasPremium}
          plan={{
            code: plan.code,
            name: plan.name,
            // Before the pricing migration quote_plan has no access_until: plans then last interval_months.
            accessUntil: quote.access_until ?? new Date(requestTime() + plan.interval_months * 30 * 86_400_000).toISOString(),
            priceCents: quote.subtotal_cents,
            compareAtCents: quote.subtotal_cents < plan.price_cents ? plan.price_cents : undefined,
            currency: plan.currency,
            features: plan.features,
          }}
        />
      )}
      <p className="mt-6 text-center text-xs text-ink-500">
        {t(PAYMENT_TERMS)} · {t("Signed in as")} <bdi>{viewer.email}</bdi>
      </p>
    </div>
  );
}
