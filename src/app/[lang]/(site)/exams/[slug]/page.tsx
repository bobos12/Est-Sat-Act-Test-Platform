import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/i18n/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { getFeatureAccess, upgradeHref } from "@/lib/access";
import { getViewer } from "@/lib/auth/session";
import { trackPaywall } from "@/lib/paywall";
import { difficultyLabel, getExamBySlug, getPublishedExams, getSubjects, getTopics, type CatalogExam, type Subject } from "@/lib/catalog";
import { absoluteUrl, breadcrumbs, isoDuration, JsonLd, ORG_ID, pageMetadata } from "@/lib/seo";
import { TRACK_CONTENT, trackOfFamily } from "@/lib/tracks";
import { localizeHref } from "@/lib/i18n/config";
import { examText } from "@/lib/i18n/exam-text";
import { dateLocale, type T } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { scaledScore, scoreText } from "@/lib/score";
import { cn } from "@/lib/utils";
import { startExam } from "../actions";
import { StartExamButton } from "../start-button";

/** A search-friendly description: the admin's own text when present, otherwise built from the facts. */
function examDescription(exam: CatalogExam, t: T, subject?: Subject) {
  const family = subject ? TRACK_CONTENT[trackOfFamily(subject.test_family)].name : "exam";
  const access = exam.access === "free" ? "Free with a TargetScore account." : "Included with TargetScore membership.";
  const own = exam.description?.trim();
  if (t.lang === "ar") {
    if (own) return `${examText(own, t)} أونلاين وبالوقت، والدرجة فورًا مع شرح لكل إجابة.`;
    return `حل ${exam.title} أونلاين: ${t.n(exam.question_count, "question")} في ${t.n(exam.duration_minutes, "minute")}، بنفس وقت امتحان ${family} الحقيقي، والدرجة فورًا مع شرح لكل إجابة. ${exam.access === "free" ? "مجاني بحسابك على TargetScore." : "ضمن اشتراك TargetScore."}`;
  }
  if (own) return `${own.replace(/\.?$/, ".")} Timed online with instant scoring and an explanation for every question.`;
  return `Take ${exam.title} online: ${exam.question_count} questions in ${exam.duration_minutes} minutes, timed like the real ${family}, with instant scoring and an explanation for every question. ${access}`;
}

export async function generateMetadata({ params }: PageProps<"/[lang]/exams/[slug]">): Promise<Metadata> {
  const t = await getT();
  const { slug } = await params;
  const exam = await getExamBySlug(slug);
  if (!exam) return { title: t("Exam not found"), robots: { index: false } };
  const subject = (await getSubjects()).find((s) => s.id === exam.subject_id);
  const title = t.lang === "ar" ? `${exam.title}: امتحان تجريبي بالإجابات والشرح` : /practice|mock|test/i.test(exam.title) ? `${exam.title} (Timed Online Practice)` : `${exam.title} Practice Test Online`;
  return pageMetadata({ title, description: examDescription(exam, t, subject).slice(0, 300), path: `/exams/${exam.slug}` }, t.lang);
}

export default function ExamDetailPage({ params, searchParams }: PageProps<"/[lang]/exams/[slug]">) {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-6 sm:px-6 sm:pt-14">
      <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-[var(--radius-lg)] bg-paper-2" />}>
        <ExamDetail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ExamDetail({ params, searchParams }: Pick<PageProps<"/[lang]/exams/[slug]">, "params" | "searchParams">) {
  const t = await getT();
  const { slug } = await params;
  const exam = await getExamBySlug(slug);
  if (!exam) notFound();

  const [subjects, topics] = await Promise.all([getSubjects(), getTopics()]);
  const subject = subjects.find((s) => s.id === exam.subject_id);
  const topic = topics.find((x) => x.id === exam.focus_topic_id);
  const isMath = subject?.code.includes("math");
  const track = TRACK_CONTENT[trackOfFamily(subject?.test_family ?? "")];
  const crumbs = [
    { name: t("Home"), path: "/" },
    { name: t("{name} practice tests", { name: track.name }), path: track.path },
    { name: exam.title, path: `/exams/${exam.slug}` },
  ];

  const facts = [
    { label: t("Questions"), value: String(exam.question_count) },
    { label: t("Time"), value: t.n(exam.duration_minutes, "minute") },
    { label: t("Difficulty"), value: exam.difficulty ? t(difficultyLabel[exam.difficulty]) : t("Mixed") },
    { label: t("Format"), value: exam.kind === "full_mock" ? t("Full-length mock") : t("Practice set") },
  ];

  const expectations = [
    t("One question at a time, with a question map to jump anywhere."),
    t("The countdown runs on our server and doesn't pause. When it reaches zero, your exam is submitted automatically."),
    t("Every answer is saved as soon as you choose it — a refresh or lost connection won't lose your work."),
    t("Flag questions you want to revisit before you submit."),
    isMath ? t("A calculator is allowed, as on the real test.") : t("Passages stay on screen while you answer their questions."),
  ];

  return (
    <article>
      <nav aria-label={t("Breadcrumb")} className="text-sm text-ink-500">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-ink-950">{t("Home")}</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href={track.path} className="hover:text-ink-950">{t("{name} practice tests", { name: track.name })}</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="min-w-0 max-w-full truncate text-ink-700">{exam.title}</li>
        </ol>
      </nav>
      <div className="mt-6 flex flex-wrap items-center gap-2 sm:mt-8">
        <span className="text-sm font-medium text-mark-500">{subject?.name}</span>
        {topic ? <span className="text-sm text-ink-500">· {topic.name}</span> : null}
      </div>
      <h1 className="mt-3 break-words font-display text-[2rem] font-medium leading-tight text-ink-950 sm:text-5xl"><bdi>{exam.title}</bdi></h1>
      <div className="mt-4">{exam.access === "free" ? <Badge tone="free">{t("Free")}</Badge> : <Badge tone="premium">{t("Premium")}</Badge>}</div>
      {exam.description ? <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-600">{examText(exam.description, t)}</p> : null}

      <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] bg-line ring-1 ring-line sm:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="bg-white px-4 py-3.5 sm:px-5 sm:py-4">
            <dt className="text-xs font-medium uppercase tracking-[0.12em] text-ink-500">{f.label}</dt>
            <dd className="mt-1.5 font-medium text-ink-950">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-8 sm:mt-12 md:grid-cols-[1.4fr_1fr] md:gap-10">
        <section>
          <h2 className="text-lg font-semibold text-ink-950">{t("Before you begin")}</h2>
          <ul className="mt-4 space-y-3">
            {expectations.map((e) => (
              <li key={e} className="flex gap-3 leading-relaxed text-ink-700">
                <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-mark-500" />
                {e}
              </li>
            ))}
          </ul>
        </section>
        <aside className="order-first self-start rounded-[var(--radius-lg)] bg-white p-5 ring-1 sm:p-6 md:order-none ring-line">
          <Suspense fallback={<div className="h-28" />}>
            <StartPanel exam={exam} searchParams={searchParams} />
          </Suspense>
        </aside>
      </div>

      <Suspense fallback={null}>
        <RelatedExams exam={exam} trackName={track.name} trackPath={track.path} />
      </Suspense>

      <JsonLd
        data={[
          {
            "@type": "LearningResource",
            "@id": `${absoluteUrl(localizeHref(t.lang, `/exams/${exam.slug}`))}#resource`,
            name: exam.title,
            description: examDescription(exam, t, subject),
            url: absoluteUrl(localizeHref(t.lang, `/exams/${exam.slug}`)),
            learningResourceType: exam.kind === "full_mock" ? "Practice test" : "Practice questions",
            educationalLevel: "High school",
            inLanguage: "en",
            timeRequired: isoDuration(exam.duration_minutes),
            isAccessibleForFree: exam.access === "free",
            ...(subject ? { about: { "@type": "Thing", name: subject.name } } : {}),
            ...(topic ? { teaches: topic.name } : {}),
            audience: { "@type": "EducationalAudience", educationalRole: "student", audienceType: "American Diploma students" },
            provider: { "@id": ORG_ID },
          },
          breadcrumbs(crumbs, t.lang),
        ]}
      />
    </article>
  );
}

/** Other published exams in the same subject, then the same track: internal links between related tests. */
async function RelatedExams({ exam, trackName, trackPath }: { exam: CatalogExam; trackName: string; trackPath: string }) {
  const t = await getT();
  const [all, subjects] = await Promise.all([getPublishedExams(), getSubjects()]);
  const family = new Map(subjects.map((s) => [s.id, s.test_family]));
  const myTrack = trackOfFamily(family.get(exam.subject_id) ?? "");
  const others = all.filter((e) => e.id !== exam.id && trackOfFamily(family.get(e.subject_id) ?? "") === myTrack);
  const related = [...others.filter((e) => e.subject_id === exam.subject_id), ...others.filter((e) => e.subject_id !== exam.subject_id)].slice(0, 6);
  if (!related.length) return null;
  return (
    <section aria-labelledby="related" className="mt-12 border-t border-line pt-8 sm:mt-16 sm:pt-10">
      <h2 id="related" className="text-lg font-semibold text-ink-950">{t("More {name} practice tests", { name: trackName })}</h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {related.map((e) => (
          <li key={e.id}>
            <Link href={`/exams/${e.slug}`} className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] bg-white px-4 py-3 text-sm ring-1 ring-line hover:ring-ink-300">
              <span className="min-w-0 font-medium text-ink-900">{e.title}</span>
              <span className="shrink-0 text-ink-500">{t("{q} Q · {m} min", { q: e.question_count, m: e.duration_minutes })}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href={trackPath} className="mt-5 inline-block text-sm font-medium text-mark-600 hover:text-mark-700">
        {t("All {name} practice tests", { name: trackName })} {t("→")}
      </Link>
    </section>
  );
}

async function StartPanel({ exam, searchParams }: { exam: CatalogExam; searchParams: PageProps<"/[lang]/exams/[slug]">["searchParams"] }) {
  const t = await getT();
  const viewer = await getViewer();
  const next = `/exams/${exam.slug}`;

  if (!viewer) {
    return (
      <>
        <p className="font-medium text-ink-950">{exam.access === "free" ? t("Free with an account") : t("Premium exam")}</p>
        <p className="mt-1.5 text-sm text-ink-600">{t("Create a free account to save your progress and see your results.")}</p>
        <ButtonLink href={`/sign-up?next=${encodeURIComponent(next)}`} className="mt-5 w-full" size="lg">
          {t("Create free account")}
        </ButtonLink>
        <p className="mt-3 text-center text-sm text-ink-600">
          {t("Have an account?")}{" "}
          <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="font-medium text-ink-950 underline underline-offset-4">
            {t("Sign in")}
          </Link>
        </p>
      </>
    );
  }

  if (exam.access === "premium" && !viewer.hasPremium) {
    await trackPaywall("paywall_view", "exam", exam.slug);
    return (
      <>
        <p className="font-medium text-ink-950">{t("Included with Premium")}</p>
        <p className="mt-1.5 text-sm text-ink-600">{t("Subscribe to unlock this exam and the full mock library.")}</p>
        <ButtonLink href={upgradeHref("exam", exam.slug)} className="mt-5 w-full" size="lg">
          {t("See plans")}
        </ButtonLink>
      </>
    );
  }

  const supabase = await createClient();
  const [{ data: open }, { data: past }, access] = await Promise.all([
    supabase.from("exam_attempts").select("id, deadline_at").eq("exam_id", exam.id).eq("status", "in_progress").maybeSingle(),
    supabase
      .from("exam_attempts")
      .select("id, started_at, percent, correct_count, question_count, exams(score_scale)")
      .eq("exam_id", exam.id)
      .neq("status", "in_progress")
      .not("percent", "is", null)
      .order("started_at", { ascending: false })
      .limit(5),
    getFeatureAccess(),
  ]);
  const history = (past ?? []).map((a) => {
    const e = (Array.isArray(a.exams) ? a.exams[0] : a.exams) as { score_scale?: [number, number][] | null } | null;
    return { ...a, score: scaledScore(Number(a.percent), a.correct_count, e?.score_scale) };
  });

  const pastList = history.length ? (
    <div className="mt-5 border-t border-line pt-4">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-500">{t("Your past attempts")}</p>
      <ul className="mt-2 space-y-1">
        {history.map((a) => (
          <li key={a.id}>
            <Link href={`/results/${a.id}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-paper">
              <span className="text-ink-600">
                {new Intl.DateTimeFormat(dateLocale(t.lang), { day: "numeric", month: "short", timeZone: "Africa/Cairo" }).format(new Date(a.started_at))} · {t("{x} correct", { x: `${a.correct_count}/${a.question_count}` })}
              </span>
              <span className={cn("font-display text-lg tabular", scoreText(a.score))}>{a.score}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  ) : null;

  // Finished once and retakes are Premium: offer the upgrade instead of a Start button that would be refused.
  if (!open && history.length && !access.retake) {
    await trackPaywall("paywall_view", "retake", exam.slug);
    return (
      <>
        <p className="font-medium text-ink-950">{t("Retakes are included with Premium")}</p>
        <p className="mt-1.5 text-sm text-ink-600">{t("You've taken this exam. Premium lets you retake it and every other mock as often as you like.")}</p>
        <ButtonLink href={upgradeHref("retake", exam.slug)} className="mt-5 w-full" size="lg">
          {t("See plans")}
        </ButtonLink>
        {pastList}
      </>
    );
  }

  return (
    <form action={startExam}>
      <input type="hidden" name="examId" value={exam.id} />
      <input type="hidden" name="slug" value={exam.slug} />
      <p className="font-medium text-ink-950">{open ? t("You have an exam in progress") : t("Ready when you are")}</p>
      <p className="mt-1.5 text-sm text-ink-600">
        {open
          ? t("Pick up exactly where you left off. The timer has kept running.")
          : t.lang === "ar"
            ? `الوقت (${t.n(exam.duration_minutes, "minute")}) يبدأ بمجرد ما تضغط ابدأ.`
            : `The ${exam.duration_minutes}-minute timer starts as soon as you press Start.`}
      </p>
      {!open && (await searchParams).limit === "daily" ? (
        <p className="mt-3 rounded-[var(--radius-md)] bg-warning-50 px-3 py-2 text-sm text-warning-700">
          {t("You've started the maximum number of exams for today. You can start a new one within 24 hours.")}
        </p>
      ) : null}
      <StartExamButton resume={Boolean(open)} title={exam.title} />
      {pastList}
    </form>
  );
}
