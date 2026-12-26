/** Plan length and price rules shared by the pricing cards, checkout and dashboard (client-safe). */
import { dateLocale, en, type T } from "./i18n/translate.ts";

export type PlanPeriod = "days" | "months" | "sitting";
export type Sitting = { name: string; track: string | null; sits_on: string };

/** Mirrors private.season_min_days() in 20261214000005_pricing.sql. */
export const SEASON_MIN_DAYS = 14;

const cairoDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d); // YYYY-MM-DD

function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * The sitting a Season Pass bought at `from` runs until: the first one at least
 * SEASON_MIN_DAYS away (Cairo dates), for the plan's track or any track. Same rule as
 * public.plan_period_end in SQL.
 */
export function seasonSitting(sittings: Sitting[], from: Date, track: string | null = null): Sitting | null {
  const earliest = addDays(cairoDay(from), SEASON_MIN_DAYS);
  return (
    [...sittings]
      .filter((s) => s.sits_on >= earliest && (!track || !s.track || s.track === track))
      .sort((a, b) => a.sits_on.localeCompare(b.sits_on))[0] ?? null
  );
}

/** A sale counts only while its end time is in the future. */
export function saleActive(plan: { sale_price_cents: number | null; sale_ends_at: string | null; price_cents: number }, now: number) {
  return plan.sale_price_cents != null && plan.sale_ends_at != null && Date.parse(plan.sale_ends_at) > now && plan.sale_price_cents < plan.price_cents;
}

export const sittingDate = (day: string, t: T = en) =>
  new Intl.DateTimeFormat(dateLocale(t.lang), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** "7 days", "month", "3 months", "year", or "until 9 Jan 2027". */
export function periodText(plan: { period: PlanPeriod; period_days: number | null; interval_months: number }, sitting?: Sitting | null, t: T = en) {
  if (plan.period === "days") return t.n(plan.period_days ?? 0, "day");
  if (plan.period === "sitting") return sitting ? t("until {date}", { date: sittingDate(sitting.sits_on, t) }) : t("until your exam");
  return plan.interval_months === 1 ? t("month") : plan.interval_months === 12 ? t("year") : t.n(plan.interval_months, "month");
}

function cairoOffsetMinutes(d: Date) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", timeZoneName: "longOffset" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? "";
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 120;
}

/** "2026-12-20T23:59" typed by an admin in Cairo time → ISO instant (handles Egypt's summer time). */
export function cairoLocalToIso(local: string) {
  const asUtc = new Date(`${local.length === 16 ? `${local}:00` : local}Z`);
  return new Date(asUtc.getTime() - cairoOffsetMinutes(asUtc) * 60_000).toISOString();
}

/** ISO instant → "2026-12-20T23:59" in Cairo time, for a datetime-local input. */
export function isoToCairoLocal(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() + cairoOffsetMinutes(d) * 60_000).toISOString().slice(0, 16);
}
