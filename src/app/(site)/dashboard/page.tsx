import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AnnouncementFeed } from "@/components/announcements/announcements";
import { CancelAttempt } from "@/components/dashboard/cancel-attempt";
import { CountUp } from "@/components/dashboard/count-up";
import { QuickStart } from "@/components/dashboard/quick-start";
import { TimeLeft } from "@/components/dashboard/time-left";
import { getAnnouncements } from "@/lib/announcements";
import { requireViewer } from "@/lib/auth/session";
import { formatPrice, getActivePlans, getPublishedExams, getSubjects, type CatalogExam, type Subject } from "@/lib/catalog";
import { TRACKS, type Track } from "@/lib/exam-catalog";
import { scaledScore, scoreBg, scoreText } from "@/lib/score";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";
import { trackOfFamily } from "@/lib/tracks";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My dashboard", robots: { index: false } };

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const TZ = "Africa/Cairo";
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TZ });
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
const css = (vars: Record<string, string | number>) => vars as React.CSSProperties;

/** Colours and icon per subject, so Math and Literacy never look alike. */
function subjectStyle(code: string) {
  if (/math/.test(code)) return { icon: "∑", chip: "bg-mark-50 text-mark-600", active: "bg-mark-500 text-white", bar: "bg-mark-500" };
  if (/literacy|english|reading/.test(code)) return { icon: "Aa", chip: "bg-warning-50 text-warning-700", active: "bg-warning-700 text-white", bar: "bg-warning-500" };
  if (/bio/.test(code)) return { icon: "🧬", chip: "bg-success-50 text-success-700", active: "bg-success-600 text-white", bar: "bg-success-600" };
  if (/chem/.test(code)) return { icon: "⚗", chip: "bg-sky/15 text-ink-800", active: "bg-ink-950 text-white", bar: "bg-sky" };
  return { icon: "✎", chip: "bg-paper-2 text-ink-700", active: "bg-ink-950 text-white", bar: "bg-ink-400" };
}

type Embedded<T> = T | T[] | null;
const first = <T,>(v: Embedded<T>) => (Array.isArray(v) ? (v[0] ?? null) : v);

type AttemptRow = {
  id: string;
  exam_id: string;
  status: string;
  started_at: string;
  submitted_at: string | null;
  deadline_at: string;
  percent: number | null;
  correct_count: number | null;
  question_count: number | null;
  result_summary: { by_topic?: { topic: string; correct: number; total: number }[] } | null;
  exams: Embedded<{ title: string; slug: string; score_scale: [number, number][] | null; subjects: Embedded<{ name: string }> }>;
};

/** What this student has done with one exam. */
type Mine = {
  openId?: string;
  deadline?: string;
  best?: number;
  tries: number;
  lastId?: string;
  lastAt?: string;
  lastScore?: number;
  lastCorrect?: number | null;
  lastTotal?: number | null;
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
async function Dashboard({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const viewer = await requireViewer("/dashboard");
  const supabase = await createClient();
  const [{ data }, { data: subs }, exams, subjects, plans, announcements, sp] = await Promise.all([
    supabase
      .from("exam_attempts")
      .select("id, exam_id, status, started_at, submitted_at, deadline_at, percent, correct_count, question_count, result_summary, exams(title, slug, score_scale, subjects(name))")
      .order("started_at", { ascending: false })
      .limit(300),
    supabase.from("subscriptions").select("id, current_period_end").eq("status", "active").order("current_period_end", { ascending: false }).limit(1),
    getPublishedExams(),
    getSubjects(),
    getActivePlans(),
    getAnnouncements(),
    searchParams,
  ]);
  const now = requestTime();
  const premium = viewer.hasPremium;

  const attempts = ((data ?? []) as unknown as AttemptRow[]).map((a) => {
    const exam = first(a.exams);
    const score = a.status !== "in_progress" && a.percent != null ? scaledScore(Number(a.percent), a.correct_count, exam?.score_scale) : null;
    return { ...a, exam, subject: exam ? first(exam.subjects) : null, score };
  });
  const open = attempts.filter((a) => a.status === "in_progress" && Date.parse(a.deadline_at) > now);
  const done = attempts.filter((a) => a.score != null);
  const scores = done.map((a) => a.score!);
  const best = scores.length ? Math.max(...scores) : null;
  const avg = scores.length ? Math.round(scores.reduce((t, s) => t + s, 0) / scores.length / 10) * 10 : null;

  // Per-exam status (attempts are newest first).
  const mine = new Map<string, Mine>();
  for (const a of attempts) {
    const m = mine.get(a.exam_id) ?? { tries: 0 };
    if (a.status === "in_progress" && Date.parse(a.deadline_at) > now) {
      m.openId ??= a.id;
      m.deadline ??= a.deadline_at;
    } else if (a.score != null) {
      m.tries++;
      m.best = Math.max(m.best ?? 0, a.score);
      if (!m.lastId) {
        m.lastId = a.id;
        m.lastAt = a.submitted_at ?? a.started_at;
        m.lastScore = a.score;
        m.lastCorrect = a.correct_count;
        m.lastTotal = a.question_count;
      }
    }
    mine.set(a.exam_id, m);
  }

  // Streak: consecutive days (Cairo time) with at least one attempt, ending today or yesterday.
  const days = new Set(attempts.map((a) => dayKey(new Date(a.started_at))));
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    if (days.has(dayKey(new Date(now - i * 86400000)))) streak++;
    else if (i > 0 || streak > 0) break;
  }

  // Tracks and the exams in each, grouped by subject in catalog order.
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const trackOfExam = (e: CatalogExam) => trackOfFamily(subjectById.get(e.subject_id)?.test_family ?? "");
  const canTake = (e: CatalogExam) => e.access === "free" || premium;
  const liveTracks = TRACKS.filter((t) => exams.some((e) => trackOfExam(e) === t.key));
  const examById = new Map(exams.map((e) => [e.id, e]));
  const lastTrack = attempts.map((a) => examById.get(a.exam_id)).find(Boolean);
  const wanted = typeof sp.track === "string" ? sp.track : undefined;
  const track: Track | undefined =
    liveTracks.find((t) => t.key === wanted)?.key ?? (lastTrack ? trackOfExam(lastTrack) : undefined) ?? liveTracks[0]?.key;
  const groups: { subject: Subject; exams: CatalogExam[] }[] = subjects
    .filter((s) => trackOfFamily(s.test_family) === track)
    .map((subject) => ({ subject, exams: exams.filter((e) => e.subject_id === subject.id) }))
    .filter((g) => g.exams.length);
  const trackExams = groups.flatMap((g) => g.exams);
  const wantedSubject = typeof sp.subject === "string" ? sp.subject : undefined;
  const lastSubject = attempts.map((a) => examById.get(a.exam_id)).find((e) => e && trackOfExam(e) === track)?.subject_id;
  const group = groups.find((g) => g.subject.code === wantedSubject) ?? groups.find((g) => g.subject.id === lastSubject) ?? groups[0];
  const isDone = (e: CatalogExam) => (mine.get(e.id)?.tries ?? 0) > 0;

  // The one thing to do next.
  const nextNew = trackExams.find((e) => canTake(e) && !isDone(e) && !mine.get(e.id)?.openId) ?? exams.find((e) => canTake(e) && !isDone(e) && !mine.get(e.id)?.openId);
  const lowest = [...trackExams].filter((e) => isDone(e) && canTake(e)).sort((a, b) => (mine.get(a.id)!.best ?? 0) - (mine.get(b.id)!.best ?? 0))[0];
  const lockedExams = exams.filter((e) => !canTake(e));
  const monthly = plans.length ? plans.reduce((m, p) => (p.price_cents / p.interval_months < m.price_cents / m.interval_months ? p : m)) : null;
  const fromPrice = monthly ? `${formatPrice(Math.round(monthly.price_cents / monthly.interval_months), monthly.currency)}/month` : null;

  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: TZ }).format(now));
  const greeting = hour < 5 ? "Burning the midnight oil" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = viewer.fullName.split(" ")[0] || viewer.email.split("@")[0].split(/[._-]/)[0].replace(/^\w/, (c) => c.toUpperCase()) || "there";
  const activeSub = subs?.[0];

  // Topic mastery and trend, across every finished attempt.
  const topicMap = new Map<string, { correct: number; total: number }>();
  for (const a of done)
    for (const t of (a.result_summary?.by_topic ?? []).filter((x) => x.topic && !/^uncategori[sz]ed$/i.test(x.topic))) {
      const cur = topicMap.get(t.topic) ?? { correct: 0, total: 0 };
      topicMap.set(t.topic, { correct: cur.correct + t.correct, total: cur.total + t.total });
    }
  const topics = [...topicMap.entries()].map(([topic, v]) => ({ topic, ...v, pct: v.total ? Math.round((100 * v.correct) / v.total) : 0 })).sort((x, y) => x.pct - y.pct);
  const trend = done.slice(0, 10).reverse().map((a) => ({ s: a.score!, d: dateFmt.format(new Date(a.started_at)) }));

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* ---------------- Greeting ---------------- */}
      <header className="dash-rise flex flex-wrap items-end justify-between gap-3" style={css({ "--d": "0s" })}>
        <div>
          <p className="text-sm font-medium text-ink-500">{greeting},</p>
          <h1 className="font-display text-3xl leading-tight text-ink-950 sm:text-4xl">{firstName} 👋</h1>
        </div>
        {premium ? (
          <span className="rounded-full bg-mark-50 px-3 py-1.5 text-sm font-semibold text-mark-600">
            ★ Premium{activeSub?.current_period_end ? ` until ${dateFmt.format(new Date(activeSub.current_period_end))}` : ""}
          </span>
        ) : (
          <Link href="/pricing" className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-ink-600 ring-1 ring-line transition hover:ring-ink-300">
            Free plan · <span className="font-semibold text-mark-600">Upgrade</span>
          </Link>
        )}
      </header>

      <AnnouncementFeed items={announcements} now={now} />

      {/* ---------------- Up next ---------------- */}
      <section className="dash-rise relative overflow-hidden rounded-[28px] bg-ink-950 text-paper" style={css({ "--d": ".05s" })}>
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="dash-float absolute -left-20 -top-24 h-72 w-72 rounded-full bg-mark-500/35 blur-3xl" />
          <div className="dash-float absolute -bottom-28 right-10 h-72 w-72 rounded-full bg-sky/20 blur-3xl [animation-delay:-6s]" />
        </div>
        <div className="relative grid gap-6 p-5 sm:p-8 md:grid-cols-[1.4fr_1fr] md:items-center md:gap-8">
          <UpNext
            open={open[0]}
            next={nextNew}
            retake={lowest}
            mine={mine}
            now={now}
            subjectName={(e) => subjectById.get(e.subject_id)?.name ?? ""}
            allFreeDone={!premium && lockedExams.length > 0}
            fromPrice={fromPrice}
          />
          <dl className="grid grid-cols-2 gap-2.5">
            {[
              { label: "Exams done", value: done.length, empty: false },
              { label: "Best score", value: best ?? 0, empty: best == null, suffix: "" },
              { label: "Average", value: avg ?? 0, empty: avg == null },
              { label: "Day streak", value: streak, empty: false, suffix: streak ? " 🔥" : "" },
            ].map((s, i) => (
              <div key={s.label} className="rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-inset ring-white/10">
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-ink-400">{s.label}</dt>
                <dd className="mt-1 font-display text-3xl leading-none">
                  {s.empty ? <span className="text-ink-500">—</span> : <CountUp value={s.value} suffix={s.suffix} delay={150 + i * 60} />}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Other exams still running */}
      {open.length > 1 ? (
        <section className="grid gap-3 sm:grid-cols-2">
          {open.slice(1).map((a) => (
            <div key={a.id} className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-2 ring-mark-500/50">
              <Link href={`/exam/${a.id}`} className="min-w-0 flex-1">
                <span className="block text-xs font-semibold uppercase tracking-[0.1em] text-mark-500">Also in progress</span>
                <span className="block truncate font-semibold text-ink-950">{a.exam?.title ?? "Exam"}</span>
                <span className="block text-sm text-ink-500">
                  <TimeLeft deadline={a.deadline_at} serverNow={now} />
                </span>
              </Link>
              <Link href={`/exam/${a.id}`} className="rounded-full bg-ink-950 px-3.5 py-1.5 text-sm font-semibold text-paper hover:bg-mark-500">
                Resume
              </Link>
              <CancelAttempt attemptId={a.id} title={a.exam?.title ?? "this exam"} />
            </div>
          ))}
        </section>
      ) : null}

      {/* ---------------- All exams ---------------- */}
      <section id="exams" className="dash-rise scroll-mt-24 rounded-[24px] bg-white ring-1 ring-line" style={css({ "--d": ".12s" })}>
        <div className="px-4 pt-5 sm:px-6 sm:pt-6">
          <div>
            <h2 className="text-xl font-semibold text-ink-950">Your exams</h2>
            <p className="text-sm text-ink-500">Pick an exam to start. Finished ones show your score.</p>
          </div>
        </div>

        {liveTracks.length > 1 ? (
          <nav aria-label="Exam type" className={cn("mt-4 grid gap-2.5 px-4 sm:gap-3 sm:px-6", liveTracks.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
            {liveTracks.map((t) => {
              const list = exams.filter((e) => trackOfExam(e) === t.key);
              const n = list.filter(isDone).length;
              const on = t.key === track;
              return (
                <Link
                  key={t.key}
                  href={`/dashboard?track=${t.key}#exams`}
                  scroll={false}
                  aria-current={on ? "page" : undefined}
                  aria-label={`${t.name} exams, ${n} of ${list.length} done`}
                  className={cn(
                    "relative flex flex-col items-center gap-2.5 rounded-2xl px-3 pb-3 pt-4 transition sm:pt-5",
                    on ? "bg-mark-50/60 ring-2 ring-mark-500" : "bg-white ring-1 ring-line hover:-translate-y-0.5 hover:ring-ink-300",
                  )}
                >
                  {on ? (
                    <span aria-hidden className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-mark-500 text-[0.625rem] font-bold text-white">
                      ✓
                    </span>
                  ) : null}
                  <Image src={t.logo.src} alt="" width={t.logo.w} height={t.logo.h} className={cn("h-9 w-auto max-w-[85%] object-contain mix-blend-multiply sm:h-11", !on && "opacity-80")} />
                  <span className="w-full">
                    <span className="block text-center text-xs font-semibold text-ink-600 tabular">
                      {n}/{list.length} done
                    </span>
                    <span className="mx-auto mt-1.5 block h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-paper-3">
                      <span className="block h-full rounded-full bg-success-600" style={{ width: `${list.length ? (100 * n) / list.length : 0}%` }} />
                    </span>
                  </span>
                </Link>
              );
            })}
          </nav>
        ) : null}

        {group ? (
          <div className="mt-5 border-t border-line px-4 pb-6 pt-5 sm:px-6">
            {groups.length > 1 ? (
              <div role="tablist" aria-label="Subject" className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                {groups.map((g) => {
                  const st = subjectStyle(g.subject.code);
                  const n = g.exams.filter(isDone).length;
                  const on = g.subject.id === group.subject.id;
                  return (
                    <Link
                      key={g.subject.id}
                      role="tab"
                      aria-selected={on}
                      href={`/dashboard?track=${track}&subject=${g.subject.code}#exams`}
                      scroll={false}
                      className={cn(
                        "flex min-w-[170px] flex-1 shrink-0 items-center gap-3 rounded-2xl p-3 text-left transition",
                        on ? cn(st.active, "shadow-[0_12px_24px_-16px_rgba(10,15,28,.5)]") : "bg-paper text-ink-800 hover:bg-paper-3",
                      )}
                    >
                      <span aria-hidden className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-lg font-bold", on ? "bg-white/20" : st.chip)}>
                        {st.icon}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{g.subject.short_name || g.subject.name}</span>
                        <span className={cn("block text-xs tabular", on ? "opacity-80" : "text-ink-500")}>
                          {n} of {g.exams.length} done
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}

            <div className="mb-3 flex items-center gap-3">
              <span aria-hidden className={cn("h-6 w-1.5 rounded-full", subjectStyle(group.subject.code).bar)} />
              <h3 className="min-w-0 flex-1 truncate text-lg font-semibold text-ink-950">{group.subject.name}</h3>
              <span className="shrink-0 text-xs font-medium text-ink-500 tabular">
                {group.exams.filter(isDone).length} of {group.exams.length} done
              </span>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.exams.map((e) => (
                <ExamCard key={e.id} exam={e} me={mine.get(e.id)} locked={!canTake(e)} now={now} />
              ))}
            </ul>
          </div>
        ) : (
          <p className="px-6 py-12 text-center text-sm text-ink-500">New exams are on the way. Check back soon.</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-sm sm:px-6">
          <span className="text-ink-500">Looking for something specific?</span>
          <span className="flex gap-4">
            <Link href="/practice" className="font-semibold text-mark-600 hover:underline">
              Question bank
            </Link>
            <Link href="/exams" className="font-semibold text-mark-600 hover:underline">
              Search all exams →
            </Link>
          </span>
        </div>
      </section>

      {/* ---------------- Upgrade (free plan) ---------------- */}
      {!premium && lockedExams.length ? (
        <Link
          href="/pricing"
          className="dash-rise group flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-r from-mark-500 to-mark-600 px-5 py-4 text-white shadow-[0_20px_40px_-24px_rgba(21,89,237,.7)]"
          style={css({ "--d": ".18s" })}
        >
          <span aria-hidden className="text-2xl">🔓</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">
              Unlock {lockedExams.length} more {lockedExams.length === 1 ? "exam" : "exams"}
            </span>
            <span className="block text-sm text-white/80">Every EST, SAT and ACT mock with full explanations{fromPrice ? `, from ${fromPrice}` : ""}.</span>
          </span>
          <span className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-mark-600 transition group-hover:bg-paper">See plans →</span>
        </Link>
      ) : null}

      {/* ---------------- Progress ---------------- */}
      {done.length ? (
        <section className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="dash-rise rounded-[24px] bg-white p-5 ring-1 ring-line sm:p-6" style={css({ "--d": ".22s" })}>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-ink-950">Score trend</h2>
                <p className="text-sm text-ink-500">Your score (out of 800) over your recent exams</p>
              </div>
              {trend.length > 1 ? (
                <span className={cn("rounded-full px-3 py-1 text-xs font-bold", trend.at(-1)!.s >= trend[0].s ? "bg-success-50 text-success-700" : "bg-warning-50 text-warning-700")}>
                  {trend.at(-1)!.s >= trend[0].s ? "▲" : "▼"} {Math.abs(trend.at(-1)!.s - trend[0].s)} pts
                </span>
              ) : null}
            </div>
            <div className="hidden sm:block">
              <TrendChart points={trend} />
            </div>
            <div className="sm:hidden">
              <TrendChart points={trend} W={340} H={230} />
            </div>
          </div>

          <div className="dash-rise rounded-[24px] bg-white p-5 ring-1 ring-line sm:p-6" style={css({ "--d": ".28s" })}>
            <h2 className="text-lg font-semibold text-ink-950">Topics to work on</h2>
            <p className="text-sm text-ink-500">Weakest first, across every exam you&apos;ve finished</p>
            {topics.length ? (
              <>
                <ul className="mt-4 space-y-3.5">
                  {topics.slice(0, 6).map((t, i) => (
                    <li key={t.topic}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate text-ink-800">{t.topic}</span>
                        <span className="shrink-0 tabular font-semibold text-ink-950">{t.pct}%</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-3">
                        <div
                          className={cn("dash-grow h-full rounded-full", t.pct >= 75 ? "bg-success-600" : t.pct >= 50 ? "bg-mark-500" : "bg-warning-500")}
                          style={css({ width: `${Math.max(t.pct, 3)}%`, "--d": `${0.4 + i * 0.08}s` })}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
                <Link href="/practice" className="mt-5 inline-flex text-sm font-semibold text-mark-600 hover:underline">
                  Practise these in the question bank →
                </Link>
              </>
            ) : (
              <p className="mt-5 flex h-32 items-center justify-center rounded-2xl border border-dashed border-line-strong text-center text-sm text-ink-500">
                Topic scores appear after your first full exam.
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* ---------------- History ---------------- */}
      {attempts.length ? (
        <details className="dash-rise group rounded-[24px] bg-white ring-1 ring-line" style={css({ "--d": ".32s" })}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-lg font-semibold text-ink-950">Exam history</span>
              <span className="block text-sm text-ink-500">
                All {attempts.length} {attempts.length === 1 ? "attempt" : "attempts"}, newest first
              </span>
            </span>
            <span className="rounded-full bg-paper px-3 py-1.5 text-sm font-semibold text-ink-700 transition group-open:bg-ink-950 group-open:text-paper">
              <span className="group-open:hidden">Show</span>
              <span className="hidden group-open:inline">Hide</span>
            </span>
          </summary>
          <ol className="space-y-1 border-t border-line p-2 sm:p-3">
            {attempts.slice(0, 100).map((a) => {
              const isOpen = a.status === "in_progress" && Date.parse(a.deadline_at) > now;
              const href = isOpen ? `/exam/${a.id}` : a.score != null ? `/results/${a.id}` : null;
              const inner = (
                <>
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white",
                      isOpen ? "bg-mark-500" : a.score != null ? scoreBg(a.score) : "bg-ink-300",
                    )}
                  >
                    {isOpen ? "▶" : a.score != null ? "✓" : "–"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink-950">{a.exam?.title ?? "Exam"}</span>
                    <span className="block text-xs text-ink-500">
                      {dateFmt.format(new Date(a.started_at))}
                      {a.subject ? ` · ${a.subject.name}` : ""}
                      {a.score != null && a.correct_count != null ? ` · ${a.correct_count}/${a.question_count} correct` : ""}
                      {!isOpen && a.score == null ? " · not finished" : ""}
                    </span>
                  </span>
                  {isOpen ? (
                    <span className="rounded-full bg-mark-50 px-3 py-1 text-xs font-semibold text-mark-600">Resume</span>
                  ) : a.score != null ? (
                    <span className={cn("font-display text-xl tabular", scoreText(a.score))}>{a.score}</span>
                  ) : null}
                </>
              );
              return (
                <li key={a.id}>
                  {href ? (
                    <Link href={href} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-paper">
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl p-2 opacity-70">{inner}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */
type OpenAttempt = { id: string; deadline_at: string; exam: { title: string } | null; subject: { name: string } | null };

function UpNext({
  open,
  next,
  retake,
  mine,
  now,
  subjectName,
  allFreeDone,
  fromPrice,
}: {
  open?: OpenAttempt;
  next?: CatalogExam;
  retake?: CatalogExam;
  mine: Map<string, Mine>;
  now: number;
  subjectName: (e: CatalogExam) => string;
  allFreeDone: boolean;
  fromPrice: string | null;
}) {
  const primary = "dash-glow inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-mark-500 px-6 font-semibold text-white transition hover:bg-mark-600";
  const secondary = "inline-flex h-12 items-center justify-center rounded-xl px-4 font-semibold text-ink-300 transition hover:text-white";
  const label = "text-xs font-semibold uppercase tracking-[0.14em] text-sky";

  if (open) {
    return (
      <div>
        <p className={label}>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-sky motion-safe:animate-pulse" />
          Exam in progress
        </p>
        <h2 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{open.exam?.title ?? "Your exam"}</h2>
        <p className="mt-2 text-ink-300">
          {open.subject ? `${open.subject.name} · ` : ""}
          <TimeLeft deadline={open.deadline_at} serverNow={now} />. The timer keeps running, so jump back in.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href={`/exam/${open.id}`} className={primary}>
            Resume exam →
          </Link>
          <CancelAttempt attemptId={open.id} title={open.exam?.title ?? "this exam"} />
        </div>
      </div>
    );
  }

  const exam = next ?? retake;
  if (!exam) {
    return (
      <div>
        <p className={label}>{allFreeDone ? "All free exams done 🎉" : "You're all caught up"}</p>
        <h2 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{allFreeDone ? "Ready for the full library?" : "Nothing left to start"}</h2>
        <p className="mt-2 text-ink-300">
          {allFreeDone ? `Unlock every full mock${fromPrice ? ` from ${fromPrice}` : ""}.` : "Retake an exam below to beat your best score."}
        </p>
        <div className="mt-6">
          <Link href={allFreeDone ? "/pricing" : "#exams"} className={primary}>
            {allFreeDone ? "See plans →" : "Choose an exam ↓"}
          </Link>
        </div>
      </div>
    );
  }

  const isRetake = !next;
  const best = mine.get(exam.id)?.best;
  const firstEver = ![...mine.values()].some((m) => m.tries > 0);
  return (
    <div>
      <p className={label}>{firstEver ? "Start here" : isRetake ? "Beat your score" : "Up next for you"}</p>
      <h2 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{exam.title}</h2>
      <p className="mt-2 text-ink-300">
        {subjectName(exam)} · {exam.question_count} questions · {exam.duration_minutes} min
        {exam.access === "free" ? " · Free" : ""}
        {isRetake && best != null ? ` · your best: ${best}` : ""}
      </p>
      {firstEver ? (
        <p className="mt-3 max-w-md text-sm text-ink-400">The timer starts as soon as you press Start. Take it like the real test. When you finish, you&apos;ll get your score out of 800 and an explanation for every question.</p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <QuickStart examId={exam.id} slug={exam.slug} title={exam.title} className={primary}>
          {isRetake ? "Retake exam →" : "Start exam →"}
        </QuickStart>
        <Link href="#exams" className={secondary}>
          or choose another ↓
        </Link>
      </div>
    </div>
  );
}

function ExamCard({ exam, me, locked, now }: { exam: CatalogExam; me?: Mine; locked: boolean; now: number }) {
  const state = me?.openId ? "open" : locked ? "locked" : me?.tries ? "done" : "new";
  const btn = "inline-flex h-10 flex-1 items-center justify-center rounded-xl px-3 text-sm font-semibold transition";
  const badge = {
    new: { text: "Not started", cls: "bg-paper text-ink-600" },
    open: { text: "● In progress", cls: "bg-mark-50 text-mark-600" },
    done: { text: me?.tries && me.tries > 1 ? `✓ Done · ${me.tries} tries` : "✓ Done", cls: "bg-success-50 text-success-700" },
    locked: { text: "🔒 Premium", cls: "bg-paper-2 text-ink-500" },
  }[state];

  return (
    <li
      className={cn(
        "flex flex-col rounded-2xl bg-white p-4 ring-1 transition hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-20px_rgba(10,15,28,.35)]",
        state === "open" ? "ring-2 ring-mark-500/60" : state === "done" ? "ring-success-600/25" : "ring-line",
        state === "locked" && "bg-paper/40",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn("rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold", badge.cls)}>{badge.text}</span>
        {exam.access === "free" ? <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-success-700">Free</span> : null}
      </div>

      <h4 className={cn("mt-3 line-clamp-2 font-semibold leading-snug", state === "locked" ? "text-ink-600" : "text-ink-950")}>{exam.title}</h4>
      <p className="mt-1 text-xs text-ink-500">
        {exam.question_count} questions · {exam.duration_minutes} min
      </p>

      <div className="mt-4 flex-1">
        {state === "done" ? (
          <div className="rounded-xl bg-paper/70 p-3">
            <div className="flex items-end justify-between gap-2">
              <div>
                <span className="block text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-ink-400">Best score</span>
                <span className={cn("font-display text-3xl leading-none tabular", scoreText(me!.best!))}>{me!.best}</span>
                <span className="text-sm text-ink-400"> / 800</span>
              </div>
              {me!.tries > 1 && me!.lastScore != null && me!.lastScore !== me!.best ? (
                <span className="text-right text-xs text-ink-500">
                  Last: <span className="font-semibold text-ink-800 tabular">{me!.lastScore}</span>
                </span>
              ) : null}
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-paper-3">
              <div className={cn("h-full rounded-full", scoreBg(me!.best!))} style={{ width: `${Math.max(4, Math.min(100, ((me!.best! - 200) / 600) * 100))}%` }} />
            </div>
            <p className="mt-2 text-xs text-ink-500">
              {me!.lastCorrect != null && me!.lastTotal ? `${me!.lastCorrect}/${me!.lastTotal} correct · ` : ""}
              {dateFmt.format(new Date(me!.lastAt!))}
            </p>
          </div>
        ) : state === "open" ? (
          <div className="rounded-xl bg-mark-50/70 p-3 text-sm font-semibold text-mark-600">
            <TimeLeft deadline={me!.deadline!} serverNow={now} />
          </div>
        ) : state === "locked" ? (
          <p className="text-xs text-ink-500">Included with Premium, with full explanations.</p>
        ) : null}
      </div>

      <div className="mt-4 flex gap-2">
        {state === "done" ? (
          <>
            <Link href={`/results/${me!.lastId}`} className={cn(btn, "bg-paper text-ink-800 hover:bg-paper-3")}>
              Review
            </Link>
            <QuickStart examId={exam.id} slug={exam.slug} title={exam.title} className={cn(btn, "w-full bg-white text-ink-800 ring-1 ring-inset ring-line-strong hover:bg-paper-2")}>
              Retake
            </QuickStart>
          </>
        ) : state === "open" ? (
          <Link href={`/exam/${me!.openId}`} className={cn(btn, "bg-mark-500 text-white hover:bg-mark-600")}>
            Resume exam →
          </Link>
        ) : state === "locked" ? (
          <Link href={`/pricing?exam=${encodeURIComponent(exam.slug)}`} className={cn(btn, "bg-ink-950 text-white hover:bg-ink-800")}>
            Unlock
          </Link>
        ) : (
          <QuickStart examId={exam.id} slug={exam.slug} title={exam.title} className={cn(btn, "w-full bg-mark-500 text-white hover:bg-mark-600")}>
            Start exam →
          </QuickStart>
        )}
      </div>
    </li>
  );
}

function TrendChart({ points, W = 600, H = 210 }: { points: { s: number; d: string }[]; W?: number; H?: number }) {
  const step = W < 400 ? 3 : 2;
  const lo = Math.min(400, Math.floor(Math.min(...points.map((p) => p.s)) / 100) * 100);
  const ticks = Array.from({ length: (800 - lo) / 100 + 1 }, (_, i) => lo + i * 100);
  const pad = { l: 34, r: 14, t: 16, b: 28 };
  const x = (i: number) => (points.length === 1 ? (W - pad.l - pad.r) / 2 + pad.l : pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1));
  const y = (s: number) => pad.t + ((800 - s) / (800 - lo)) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.s).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H - pad.b} L${x(0).toFixed(1)},${H - pad.b} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full overflow-visible" role="img" aria-label="Score trend chart">
      <defs>
        <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#1559ED" stopOpacity=".22" />
          <stop offset="100%" stopColor="#1559ED" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke={v === 700 ? "#12A150" : "#E2E7F1"} strokeDasharray={v === 700 ? "5 5" : undefined} strokeWidth="1" />
          <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#7A8499">
            {v}
          </text>
        </g>
      ))}
      <text x={W - pad.r} y={y(700) - 6} textAnchor="end" fontSize="11" fontWeight="600" fill="#12A150">
        Goal 700
      </text>
      <path d={area} fill="url(#trendFill)" className="dash-fade" style={css({ "--d": "1s" })} />
      <path d={line} fill="none" stroke="#1559ED" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="dash-draw" style={css({ "--d": ".4s" })} />
      {points.map((p, i) => (
        <g key={i} className="group">
          <circle cx={x(i)} cy={y(p.s)} r="16" fill="transparent" />
          <circle cx={x(i)} cy={y(p.s)} r="5.5" fill="#fff" stroke="#1559ED" strokeWidth="3" className="dash-pop transition-all group-hover:[r:8]" style={css({ "--d": `${0.9 + i * 0.07}s` })} />
          <g className="pointer-events-none opacity-0 transition-opacity group-hover:opacity-100">
            <rect x={x(i) - 46} y={y(p.s) - 46} width="92" height="32" rx="8" fill="#0A0F1C" />
            <text x={x(i)} y={y(p.s) - 31} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">
              {p.s} / 800
            </text>
            <text x={x(i)} y={y(p.s) - 19} textAnchor="middle" fontSize="9.5" fill="#9AA5BE">
              {p.d}
            </text>
          </g>
          {points.length <= (W < 400 ? 5 : 8) || i % step === 0 || i === points.length - 1 ? (
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10.5" fill="#7A8499">
              {p.d}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-16 w-64 animate-pulse rounded-2xl bg-paper-2" />
      <div className="h-64 animate-pulse rounded-[28px] bg-ink-950/90" />
      <div className="h-96 animate-pulse rounded-[24px] bg-paper-2" />
    </div>
  );
}
