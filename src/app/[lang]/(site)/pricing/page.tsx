import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CurrentOffer, PlanList, PlanListSkeleton } from "@/components/site/plans";
import { getViewer } from "@/lib/auth/session";
import { getExamBySlug } from "@/lib/catalog";
import { trackPaywall } from "@/lib/paywall";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return pageMetadata({
    title: t("Pricing: EST, SAT & ACT Practice Test Membership"),
    description:
      t("One membership for every EST, SAT and ACT practice test on TargetScore, with explanations and progress tracking. Free exams stay open. One-time payment in EGP, no auto-renew."),
    path: "/pricing",
  }, t.lang);
}

const included = [
  "Every published EST, SAT and ACT mock exam",
  "Topic and skill practice sets at every difficulty",
  "Instant scoring with a breakdown by topic",
  "Worked explanations for every question",
  "Full history of your attempts and results",
];

/** What the student was trying to open when a paywall sent them here (?from=). */
const UNLOCK: Record<string, string> = {
  results: "See where you lost points",
  topics: "See where you lost points",
  review: "Unlock the full answer review",
  explanations: "Unlock a worked explanation for every question",
  retake: "Retake any exam as often as you like",
  bank: "Unlock the question bank",
  exam: "Unlock this exam and the full mock library",
};

export default async function PricingPage({ searchParams }: PageProps<"/[lang]/pricing">) {
  const t = await getT();
  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-12 sm:px-6 sm:pt-16">
      <header className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
        <Suspense fallback={null}>
          <FromPaywall searchParams={searchParams} />
        </Suspense>
        <h1 className="font-display text-4xl font-medium text-ink-950 sm:text-5xl">{t("Simple, honest pricing")}</h1>
        <p className="mt-4 text-lg text-ink-600">
          {t("One membership, full access to every track, question and test. Free exams stay open with an account, and access starts as soon as your payment is confirmed. One-time payment, no auto-renew.")}
        </p>
        </div>
        <Suspense fallback={null}>
          <CurrentOffer />
        </Suspense>
      </header>
      <div className="mt-12">
        <Suspense fallback={<PlanListSkeleton />}>
          <PlanList />
        </Suspense>
      </div>
      <section className="mt-16 max-w-2xl">
        <h2 className="text-lg font-semibold text-ink-950">{t("What Premium includes")}</h2>
        <ul className="mt-4 space-y-3">
          {included.map((i) => (
            <li key={i} className="flex gap-3 text-ink-700">
              <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-mark-500" />
              {t(i)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

async function FromPaywall({ searchParams }: { searchParams: PageProps<"/[lang]/pricing">["searchParams"] }) {
  const t = await getT();
  const sp = await searchParams;
  const slug = typeof sp.exam === "string" ? sp.exam.slice(0, 120) : null;
  const from = typeof sp.from === "string" && Object.hasOwn(UNLOCK, sp.from) ? sp.from : slug ? "exam" : null;
  if (!from) return null;
  const [viewer, exam] = await Promise.all([getViewer(), slug ? getExamBySlug(slug) : null]);
  if (viewer && !viewer.hasPremium) await trackPaywall("paywall_click", from, exam?.slug ?? null);
  const line = t(UNLOCK[from]);
  return (
    <p className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full bg-mark-50 px-3.5 py-1.5 text-sm font-medium text-mark-600">
      <span className="truncate">
        {line}
        {exam ? <span className="font-normal text-ink-600"> · {exam.title}</span> : null}
      </span>
    </p>
  );
}
