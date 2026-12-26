import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Lang } from "@/lib/i18n/config";
import { isSupabaseConfigured } from "@/lib/env";
import { saleActive, seasonSitting, type PlanPeriod, type Sitting } from "@/lib/pricing";

/**
 * Public catalog reads: subjects, topics, published exams and active plans.
 * They use the anon key without cookies, so RLS returns only public rows and
 * results can be cached across users. Admin writes call updateTag(CATALOG_TAG).
 */
export const CATALOG_TAG = "catalog";

export type Subject = {
  id: string;
  code: string;
  name: string;
  short_name: string;
  test_family: string;
  description: string;
  official_duration_minutes: number;
  official_question_count: number;
  official_sections: number;
};

export type Topic = { id: string; subject_id: string; kind: "topic" | "skill" | "domain"; name: string };

export type Difficulty = "easy" | "medium" | "hard";

export type CatalogExam = {
  id: string;
  slug: string;
  title: string;
  description: string;
  kind: "full_mock" | "practice";
  difficulty: Difficulty | null;
  access: "free" | "premium";
  duration_minutes: number;
  question_count: number;
  subject_id: string;
  focus_topic_id: string | null;
  sort_order: number;
  updated_at: string;
};

export type Plan = {
  id: string;
  code: string;
  name: string;
  description: string;
  price_cents: number;
  currency: string;
  interval_months: number;
  features: string[];
  period: PlanPeriod;
  period_days: number | null;
  sitting_track: string | null;
  is_featured: boolean;
  sale_price_cents: number | null;
  sale_ends_at: string | null;
  /** Season Pass only: the sitting it would run until if bought today. */
  sitting: Sitting | null;
  /** A real sale is running (decided when the plans were loaded; checkout re-checks). */
  on_sale: boolean;
};

function anonClient() {
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getSubjects(): Promise<Subject[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await anonClient()
    .from("subjects")
    .select("id, code, name, short_name, test_family, description, official_duration_minutes, official_question_count, official_sections")
    .order("sort_order");
  if (error) throw new Error(`Could not load subjects: ${error.message}`);
  return data ?? [];
}

export async function getTopics(): Promise<Topic[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await anonClient().from("topics").select("id, subject_id, kind, name").order("sort_order");
  if (error) throw new Error(`Could not load topics: ${error.message}`);
  return data ?? [];
}

export async function getPublishedExams(): Promise<CatalogExam[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await anonClient()
    .from("exams")
    .select("id, slug, title, description, kind, difficulty, access, duration_minutes, question_count, subject_id, focus_topic_id, sort_order, updated_at")
    .eq("status", "published")
    .order("sort_order")
    .order("title");
  if (error) throw new Error(`Could not load exams: ${error.message}`);
  return data ?? [];
}

export async function getExamBySlug(slug: string): Promise<CatalogExam | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  if (!isSupabaseConfigured()) return null;
  const { data, error } = await anonClient()
    .from("exams")
    .select("id, slug, title, description, kind, difficulty, access, duration_minutes, question_count, subject_id, focus_topic_id, sort_order, updated_at")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`Could not load exam: ${error.message}`);
  return data;
}

export async function getActivePlans(): Promise<Plan[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  if (!isSupabaseConfigured()) return [];
  const [first, { data: sittings }] = await Promise.all([
    anonClient()
      .from("plans")
      .select("id, code, name, description, price_cents, currency, interval_months, features, period, period_days, sitting_track, is_featured, sale_price_cents, sale_ends_at")
      .eq("is_active", true)
      .order("sort_order"),
    anonClient().from("exam_sittings").select("name, track, sits_on").gte("sits_on", new Date().toISOString().slice(0, 10)),
  ]);
  let { data, error } = first;
  if (error?.code === "42703") {
    // Database not migrated yet (20261214000005_pricing.sql): every plan is a plain monthly-length plan.
    const legacy = await anonClient()
      .from("plans")
      .select("id, code, name, description, price_cents, currency, interval_months, features")
      .eq("is_active", true)
      .order("sort_order");
    error = legacy.error;
    data = (legacy.data ?? []).map((p) => ({ ...p, period: "months", period_days: null, sitting_track: null, is_featured: false, sale_price_cents: null, sale_ends_at: null }));
  }
  if (error) throw new Error(`Could not load plans: ${error.message}`);
  const now = new Date();
  return (data ?? [])
    .map((p) => ({
      ...p,
      period: p.period as PlanPeriod,
      features: Array.isArray(p.features) ? (p.features as string[]) : [],
      sitting: p.period === "sitting" ? seasonSitting((sittings ?? []) as Sitting[], now, p.sitting_track) : null,
      on_sale: saleActive(p, now.getTime()),
    }))
    // A Season Pass with no sitting far enough ahead can't be bought (quote_plan says NO_SITTING).
    .filter((p) => p.period !== "sitting" || p.sitting);
}

export function formatPrice(cents: number, currency: string, lang: Lang = "en") {
  const amount = cents / 100;
  if (lang === "ar" && currency === "EGP") return `${amount.toLocaleString("en", { maximumFractionDigits: amount % 1 === 0 ? 0 : 2 })} جنيه`;
  return new Intl.NumberFormat("en-EG", {
    style: "currency",
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export const difficultyLabel: Record<Difficulty, string> = { easy: "Foundation", medium: "Standard", hard: "Challenging" };
