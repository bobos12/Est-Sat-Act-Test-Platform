import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/i18n/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { localizeHref } from "@/lib/i18n/config";
import type { Track } from "@/lib/exam-catalog";
import { breadcrumbs, faqPage, absoluteUrl, JsonLd, ORG_ID, pageMetadata, SITE_ID } from "@/lib/seo";
import { ArticleCards } from "@/components/articles/cards";
import { ARTICLES } from "@/lib/articles";
import { getTrackCounts, getTrackGroups, trackContent, TRACK_CONTENT } from "@/lib/tracks";
import { ShowMoreList } from "@/components/site/show-more-list";

export async function trackMetadata(track: Track): Promise<Metadata> {
  const { lang } = await getT();
  const c = trackContent(track, lang);
  const counts = await getTrackCounts();
  // A track with no live tests stays out of the index until it has real content.
  return pageMetadata({ title: c.metaTitle, description: c.metaDescription, path: c.path, noindex: counts[track] === 0, card: track }, lang);
}

const OTHER: Record<Track, Track[]> = { est: ["sat", "act"], sat: ["est", "act"], act: ["est", "sat"] };

export async function TrackPage({ track }: { track: Track }) {
  const t = await getT();
  const c = trackContent(track, t.lang);
  const crumbs = [
    { name: t("Home"), path: "/" },
    { name: t("{name} practice tests", { name: c.name }), path: c.path },
  ];

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-8 sm:px-6 sm:pt-12">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-ink-950">{t("Home")}</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink-700">{t("{name} practice tests", { name: c.name })}</li>
        </ol>
      </nav>

      <header className="mt-6 max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mark-500">{t("For American Diploma students")}</p>
        <h1 className="mt-3 font-display text-4xl font-medium leading-[1.05] text-ink-950 sm:text-5xl">{c.h1}</h1>
        <p className="mt-5 text-lg leading-relaxed text-ink-600">{c.intro}</p>
        <div className="mt-8 grid gap-3 sm:flex sm:flex-wrap">
          <ButtonLink href={`/sign-up?next=${encodeURIComponent(`/exams?track=${track}`)}`} size="lg">{t("Start free")}</ButtonLink>
          <ButtonLink href={`/exams?track=${track}`} variant="secondary" size="lg">{t("Browse {name} exams", { name: c.name })}</ButtonLink>
        </div>
      </header>

      <Suspense fallback={<div className="mt-16 h-64 animate-pulse rounded-[var(--radius-lg)] bg-paper-2" />}>
        <LiveTests track={track} />
      </Suspense>

      <div className="mt-20 grid gap-14 lg:grid-cols-[1.25fr_1fr] [&>*]:min-w-0">
        <section aria-labelledby="about">
          <h2 id="about" className="text-2xl font-semibold text-ink-950">{t("What is the {name}?", { name: c.full === c.name ? c.name : `${c.name} (${c.full})` })}</h2>
          {c.about.map((p) => (
            <p key={p} className="mt-4 leading-relaxed text-ink-700">{p}</p>
          ))}
          <h3 className="mt-10 text-lg font-semibold text-ink-950">{t("How your {name} practice is scored", { name: c.name })}</h3>
          <p className="mt-3 leading-relaxed text-ink-700">{c.scoring}</p>
        </section>

        <section aria-labelledby="format">
          <h2 id="format" className="text-2xl font-semibold text-ink-950">{t("{name} test-day format", { name: c.name })}</h2>
          <div className="mt-5 overflow-x-auto rounded-[var(--radius-lg)] bg-white ring-1 ring-line">
            <table className="w-full text-start text-sm">
              <thead className="bg-paper-2/70 text-xs uppercase tracking-[0.1em] text-ink-500">
                <tr>
                  <th scope="col" className="text-start px-4 py-3 font-medium">{t("Section")}</th>
                  <th scope="col" className="text-start px-4 py-3 font-medium">{t("Questions")}</th>
                  <th scope="col" className="text-start px-4 py-3 font-medium">{t("Time")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {c.format.map((f) => (
                  <tr key={f.section} className="align-top">
                    <th scope="row" className="text-start px-4 py-3.5 font-medium text-ink-950">
                      {f.section}
                      <span className="mt-1 block text-xs font-normal leading-relaxed text-ink-500">{f.notes}</span>
                    </th>
                    <td className="px-4 py-3.5 text-ink-700">{f.questions}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-ink-700">{f.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section aria-labelledby="how" className="mt-20">
        <h2 id="how" className="text-2xl font-semibold text-ink-950">{t("How {name} practice works on TargetScore", { name: c.name })}</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            [t("Take a timed test"), t("The countdown runs like test day and your answers save as you go. When time is up, the test is submitted.")],
            [t("Review every question"), t("See the correct answer and a worked explanation for every question, including the ones you got right.")],
            [t("Fix your weakest topic"), t("Your results name the topic costing you the most points, so your next study session counts.")],
          ].map(([title, d], i) => (
            <li key={title} className="rounded-[var(--radius-lg)] bg-white p-6 ring-1 ring-line">
              <span className="font-mono text-sm text-mark-500">0{i + 1}</span>
              <h3 className="mt-2 font-semibold text-ink-950">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="faq" className="mt-20 max-w-3xl">
        <h2 id="faq" className="text-2xl font-semibold text-ink-950">{t("{name} practice: common questions", { name: c.name })}</h2>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {c.faqs.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-ink-950 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden="true" className="text-ink-400 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="pb-4 leading-relaxed text-ink-700">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {t.lang === "ar" && ARTICLES.some((a) => a.tracks.includes(track)) ? (
        <section aria-labelledby="articles" className="mt-16">
          <h2 id="articles" className="text-2xl font-semibold text-ink-950">مقالات تساعدك</h2>
          <ArticleCards articles={ARTICLES.filter((a) => a.tracks.includes(track))} />
        </section>
      ) : null}

      <section aria-labelledby="more" className="mt-16">
        <h2 id="more" className="text-sm font-semibold uppercase tracking-[0.14em] text-ink-500">{t("Preparing for another exam?")}</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {OTHER[track].map((o) => (
            <Link key={o} href={TRACK_CONTENT[o].path} className="rounded-full bg-white px-4 py-2 text-sm font-medium text-ink-800 ring-1 ring-line hover:ring-ink-300">
              {t("{name} practice tests", { name: TRACK_CONTENT[o].name })} {t("→")}
            </Link>
          ))}
          <Link href="/exams" className="rounded-full bg-white px-4 py-2 text-sm font-medium text-ink-800 ring-1 ring-line hover:ring-ink-300">
            {t("Full exam library →")}
          </Link>
        </div>
      </section>

      <JsonLd
        data={[
          {
            "@type": "CollectionPage",
            "@id": `${absoluteUrl(localizeHref(t.lang, c.path))}#webpage`,
            url: absoluteUrl(localizeHref(t.lang, c.path)),
            name: c.metaTitle,
            inLanguage: t.lang,
            description: c.metaDescription,
            isPartOf: { "@id": SITE_ID },
            publisher: { "@id": ORG_ID },
            audience: { "@type": "EducationalAudience", educationalRole: "student", audienceType: "American Diploma students" },
            about: { "@type": "Thing", name: `${c.name} (${c.full})` },
          },
          breadcrumbs(crumbs, t.lang),
          faqPage(c.faqs),
        ]}
      />
    </div>
  );
}

async function LiveTests({ track }: { track: Track }) {
  const t = await getT();
  const c = trackContent(track, t.lang);
  const groups = await getTrackGroups(track);

  if (!groups.length) {
    return (
      <section className="mt-16 rounded-[var(--radius-lg)] bg-white p-8 ring-1 ring-line">
        <Badge tone="neutral">{t("Coming soon")}</Badge>
        <p className="mt-4 max-w-2xl leading-relaxed text-ink-700">{c.comingSoon}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/est" variant="secondary">{t("EST practice tests")}</ButtonLink>
          <ButtonLink href="/sat" variant="secondary">{t("SAT practice tests")}</ButtonLink>
        </div>
      </section>
    );
  }

  const all = groups.flatMap((g) => g.exams);
  return (
    <section aria-labelledby="tests" className="mt-16">
      <h2 id="tests" className="text-2xl font-semibold text-ink-950">
        {t.lang === "ar" ? `${t.n(all.length, "test")} ${c.name} متاح الآن` : `${all.length} ${c.name} practice ${all.length === 1 ? "test" : "tests"} available now`}
      </h2>
      {groups.map(({ subject, exams }) => (
        <div key={subject.id} className="mt-8">
          <h3 className="text-lg font-semibold text-ink-950">{t("{name} practice tests", { name: subject.name })}</h3>
          {subject.description ? <p className="mt-1 text-sm text-ink-600">{t(subject.description)}</p> : null}
          <ShowMoreList total={exams.length} label={`${subject.name} tests`} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {exams.map((e) => (
              <li key={e.id}>
                <Link href={`/exams/${e.slug}`} className="flex h-full flex-col rounded-[var(--radius-lg)] bg-white p-5 ring-1 ring-line transition-shadow hover:shadow-[var(--shadow-card)]">
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-medium leading-snug text-ink-950">{e.title}</span>
                    {e.access === "free" ? <Badge tone="free">{t("Free")}</Badge> : <Badge tone="premium">{t("Premium")}</Badge>}
                  </span>
                  <span className="mt-auto pt-4 text-sm text-ink-500">
                    {t.n(e.question_count, "question")} · {t.n(e.duration_minutes, "min")} · {e.kind === "full_mock" ? t("Full-length") : t("Practice set")}
                  </span>
                </Link>
              </li>
            ))}
          </ShowMoreList>
        </div>
      ))}
      <JsonLd
        data={{
          "@type": "ItemList",
          name: c.h1,
          numberOfItems: all.length,
          itemListElement: all.map((e, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: absoluteUrl(localizeHref(t.lang, `/exams/${e.slug}`)),
            name: e.title,
          })),
        }}
      />
    </section>
  );
}
