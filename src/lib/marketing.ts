import { brand } from "@/lib/brand";
import type { Plan } from "@/lib/catalog";
import { en, type T } from "@/lib/i18n/translate";
import { periodText } from "@/lib/pricing";

/** Marketing extras that sit beside the plans and content in the database. */

/** Button and one-line hook per plan code; other plans use their name and description. */
const PLAN_COPY: Record<string, { cta: string; hook: string }> = {
  monthly: { cta: "Start monthly", hook: "Try everything for a month" },
  quarterly: { cta: "Get 3 months", hook: "Covers a full exam season" },
  season: { cta: "Get the Season Pass", hook: "Everything until your exam day" },
  yearly: { cta: "Get the full year", hook: "For students aiming for a top score" },
};

/** What the one-month plan costs today (sale included), so savings on longer plans are real. */
export function monthlyPrice(plans: Plan[]) {
  const m = plans.find((p) => p.period === "months" && p.interval_months === 1);
  return m?.on_sale ? m.sale_price_cents! : m?.price_cents;
}

/** The running sale to announce beside the heading: the one ending soonest and the plans it covers. */
export function currentOffer(plans: Plan[], t: T = en) {
  const onSale = plans.filter((p) => p.on_sale && p.sale_ends_at);
  if (!onSale.length) return null;
  const endsAt = onSale.map((p) => p.sale_ends_at!).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  const covered = onSale.filter((p) => Date.parse(p.sale_ends_at!) === Date.parse(endsAt));
  return { endsAt, save: Math.max(...covered.map((p) => planPitch(p, undefined).save)), plans: covered.map((p) => t(p.name)) };
}

/** The sticky note beside the pricing heading, only about a plan that is on sale to buy. */
export function pricingNote(plans: Plan[], t: T = en) {
  const top = plans.find((p) => p.is_featured);
  if (top?.period === "sitting") return t("The Season Pass lasts until exam day!");
  if (top?.period === "months" && top.interval_months === 3) return t("3 months is the sweet spot!");
  return null;
}

/**
 * What a pricing card shows for a plan. Nothing is crossed out unless the plan has a real
 * sale running (sale price + end time, set on /admin/billing). Savings against the monthly
 * plan are computed from real prices.
 */
export function planPitch(plan: Plan, monthlyCents: number | undefined, t: T = en) {
  const onSale = plan.on_sale;
  const price = onSale ? plan.sale_price_cents! : plan.price_cents;
  const months = plan.period === "months" ? plan.interval_months : 0;
  const perMonth = months > 1 ? Math.round(price / months / 100) * 100 : 0;
  const saveVsMonthly = monthlyCents && months > 1 ? Math.round((1 - price / months / monthlyCents) * 100) : 0;
  const saleSave = onSale ? Math.round((1 - price / plan.price_cents) * 100) : 0;
  const perDay = months === 12 ? Math.ceil(price / 365 / 100) : 0;
  return {
    price,
    regular: onSale ? plan.price_cents : null,
    saved: onSale ? plan.price_cents - price : 0,
    saleEndsAt: onSale ? plan.sale_ends_at : null,
    save: saleSave || Math.max(0, saveVsMonthly),
    perMonth,
    perDay,
    period: periodText(plan, plan.sitting, t),
    cta: PLAN_COPY[plan.code] ? t(PLAN_COPY[plan.code].cta) : t("Get {plan}", { plan: t(plan.name) }),
    hook: t(PLAN_COPY[plan.code]?.hook ?? plan.description),
    featured: plan.is_featured,
  };
}

/** "1,000 EGP" / "1,000 جنيه". */
export const egpText = (amount: number, t: T = en) => `${Math.round(amount).toLocaleString("en")} ${t("EGP")}`;

/** The line under a price: what the plan's length means in practice. */
export function planNote(plan: Plan, pitch: ReturnType<typeof planPitch>, t: T = en) {
  if (plan.period === "days") return t("{n} days of full access", { n: plan.period_days ?? 0 });
  if (plan.period === "sitting") return plan.sitting ? t("Full access until {name}", { name: plan.sitting.name }) : t("Full access until your exam");
  return pitch.perMonth ? t("Just {price} a month", { price: egpText(pitch.perMonth / 100, t) }) : t("Full access for one month");
}

/** Payment terms, said the same way everywhere: payment is a one-time transfer. */
export const PAYMENT_TERMS = "One-time payment, no auto-renew";

/**
 * Real student testimonials only. The homepage section stays hidden while this list is empty.
 * Add entries like: { name: "Mariam A.", detail: "EST I · 1480", quote: "…" }
 */
export const TESTIMONIALS: { name: string; detail: string; quote: string }[] = [];

/** Contact channels. Empty values are not shown. The WhatsApp number is in lib/payment-config.ts. */
export const CONTACT = {
  email: brand.supportEmail,
  instagram: "", // handle without @
  tiktok: "", // handle without @
};
