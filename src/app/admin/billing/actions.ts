"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { adminClient } from "@/lib/admin/server";
import { CATALOG_TAG } from "@/lib/catalog";
import { cairoLocalToIso } from "@/lib/pricing";

export type PlanState = { error?: string; ok?: string } | undefined;

const planSchema = z.object({
  id: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().uuid().optional()),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,40}$/, "Code: 2–40 lowercase letters, numbers or dashes (used in the checkout URL)."),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).default(""),
  price: z.coerce.number().min(0, "Price can't be negative.").max(1_000_000),
  currency: z.string().trim().toUpperCase().length(3),
  interval_months: z.coerce.number().int().min(1).max(24),
  period: z.enum(["days", "months", "sitting"]),
  period_days: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().min(1).max(365).optional()),
  sitting_track: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.enum(["EST", "SAT", "ACT"]).optional()),
  features: z.string().default(""),
  sort_order: z.coerce.number().int().min(0).default(0),
  is_active: z.preprocess((v) => v === "on", z.boolean()),
  is_featured: z.preprocess((v) => v === "on", z.boolean()),
  sale_price: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(0).max(1_000_000).optional()),
  sale_ends_at: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional()),
});

export async function savePlan(_: PlanState, formData: FormData): Promise<PlanState> {
  const { supabase } = await adminClient();
  const parsed = planSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, price, features, period_days, sitting_track, sale_price, sale_ends_at, ...rest } = parsed.data;
  if (rest.period === "days" && !period_days) return { error: "Enter how many days the plan lasts." };
  // A sale needs both a price and an end time, below the regular price, ending in the future.
  const saleEnds = sale_ends_at ? cairoLocalToIso(sale_ends_at) : null;
  if ((sale_price != null) !== (saleEnds != null)) return { error: "A sale needs both a sale price and an end time (or leave both empty)." };
  if (sale_price != null && sale_price >= price) return { error: "The sale price must be below the regular price." };
  if (saleEnds && Date.parse(saleEnds) <= Date.now()) return { error: "The sale end time must be in the future." };
  const row = {
    ...rest,
    period_days: rest.period === "days" ? period_days : null,
    sitting_track: rest.period === "sitting" ? (sitting_track ?? null) : null,
    sale_price_cents: sale_price != null ? Math.round(sale_price * 100) : null,
    sale_ends_at: saleEnds,
    price_cents: Math.round(price * 100),
    features: features
      .split("\n")
      .map((f) => f.trim())
      .filter(Boolean)
      .slice(0, 12),
  };
  const { error } = id ? await supabase.from("plans").update(row).eq("id", id) : await supabase.from("plans").insert(row);
  if (error) return { error: error.message.includes("duplicate") ? "Another plan already uses that code." : error.message };
  updateTag(CATALOG_TAG);
  return { ok: id ? "Plan updated." : "Plan created." };
}

const codeSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,30}$/, "Code: 3–30 letters, numbers, dashes or underscores."),
  kind: z.enum(["percent", "amount"]),
  value: z.coerce.number().positive("Enter a discount above zero."),
  expires_at: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().optional()),
  max_uses: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int().positive().optional()),
});

export async function saveDiscount(_: PlanState, formData: FormData): Promise<PlanState> {
  const { supabase } = await adminClient();
  const parsed = codeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { code, kind, value, expires_at, max_uses } = parsed.data;
  if (kind === "percent" && value > 100) return { error: "A percentage can't be more than 100." };
  const { error } = await supabase.from("discount_codes").insert({
    code,
    kind,
    value: kind === "percent" ? Math.round(value) : Math.round(value * 100),
    expires_at: expires_at ? new Date(`${expires_at}T23:59:59+02:00`).toISOString() : null,
    max_uses: max_uses ?? null,
  });
  if (error) return { error: error.message.includes("duplicate") ? "That code already exists." : error.message };
  revalidatePath("/admin/billing");
  return { ok: `Code ${code} created.` };
}

export async function toggleDiscount(formData: FormData) {
  const { supabase } = await adminClient();
  const id = z.string().uuid().parse(formData.get("id"));
  await supabase.from("discount_codes").update({ is_active: formData.get("active") === "true" }).eq("id", id);
  revalidatePath("/admin/billing");
}

const sittingSchema = z.object({
  name: z.string().trim().min(3, "Name the sitting, e.g. EST January 2027.").max(80),
  track: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.enum(["EST", "SAT", "ACT"]).optional()),
  sits_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the exam date."),
});

/** Official exam dates. The Season Pass runs until the next one. */
export async function saveSitting(_: PlanState, formData: FormData): Promise<PlanState> {
  const { supabase } = await adminClient();
  const parsed = sittingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase.from("exam_sittings").insert({ ...parsed.data, track: parsed.data.track ?? null });
  if (error) return { error: error.message };
  updateTag(CATALOG_TAG);
  revalidatePath("/admin/billing");
  return { ok: `${parsed.data.name} added.` };
}

export async function deleteSitting(formData: FormData) {
  const { supabase } = await adminClient();
  const id = z.string().uuid().parse(formData.get("id"));
  await supabase.from("exam_sittings").delete().eq("id", id);
  updateTag(CATALOG_TAG);
  revalidatePath("/admin/billing");
}
