import { brand } from "@/lib/brand";
import type { Plan } from "@/lib/catalog";
import { periodText } from "@/lib/pricing";

/** Marketing extras that sit beside the plans and content in the database. */

/**
 * What a pricing card shows for a plan. Nothing is crossed out unless the plan has a real
 * sale running (sale price + end time, set on /admin/billing). Savings against the monthly
 * plan are computed from real prices.
 */
export function planPitch(plan: Plan, monthlyCents: number | undefined) {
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
    saleEndsAt: onSale ? plan.sale_ends_at : null,
    save: saleSave || Math.max(0, saveVsMonthly),
    perMonth,
    perDay,
    period: periodText(plan, plan.sitting),
    cta: `Get ${plan.name}`,
    hook: plan.description,
    featured: plan.is_featured,
  };
}

/** The line under a price: what the plan's length means in practice. */
export function planNote(plan: Plan, pitch: ReturnType<typeof planPitch>) {
  if (plan.period === "days") return `${plan.period_days} days of full access`;
  if (plan.period === "sitting") return plan.sitting ? `Full access until ${plan.sitting.name}` : "Full access until your exam";
  return pitch.perMonth ? `Just ${pitch.perMonth / 100} EGP a month` : "Full access for one month";
}

/** Payment terms, said the same way everywhere: payment is a one-time transfer. */
export const PAYMENT_TERMS = "One-time payment, no auto-renew";

/**
 * Real student testimonials only. The homepage section stays hidden while this list is empty.
 * Add entries like: { name: "Mariam A.", detail: "EST I · 1480", quote: "…" }
 */
export const TESTIMONIALS: { name: string; detail: string; quote: string }[] = [];

/** Contact channels. Empty values are not shown. */
export const CONTACT = {
  email: brand.supportEmail,
  whatsapp: "", // e.g. "201000000000" (international format, digits only)
  instagram: "", // handle without @
  tiktok: "", // handle without @
};
