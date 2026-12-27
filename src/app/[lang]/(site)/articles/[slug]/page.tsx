import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentType } from "react";
import { EstDates, EstDatesSources } from "@/components/articles/est-dates";
import { EstLiteracy, EstLiteracySources } from "@/components/articles/est-literacy";
import { EstMath, EstMathSources } from "@/components/articles/est-math";
import { EstOrSat, EstOrSatSources } from "@/components/articles/est-or-sat";
import Link from "@/components/i18n/link";
import { ARTICLES, getArticle } from "@/lib/articles";
import { getLang } from "@/lib/i18n/server";
import { dateLocale } from "@/lib/i18n/translate";
import { absoluteUrl, breadcrumbs, faqPage, JsonLd, ORG_ID, pageMetadata, SITE_ID } from "@/lib/seo";

const BODIES: Record<string, { Body: ComponentType; Sources: ComponentType }> = {
  "est-literacy": { Body: EstLiteracy, Sources: EstLiteracySources },
  "est-dates": { Body: EstDates, Sources: EstDatesSources },
  "est-or-sat": { Body: EstOrSat, Sources: EstOrSatSources },
  "est-math": { Body: EstMath, Sources: EstMathSources },
};

export const generateStaticParams = () => ARTICLES.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: PageProps<"/[lang]/articles/[slug]">): Promise<Metadata> {
  const a = getArticle((await params).slug);
  if (!a) return { robots: { index: false } };
  return pageMetadata({ title: a.metaTitle, description: a.description, path: `/articles/${a.slug}`, card: a.tracks[0], article: a }, "ar");
}

export default async function ArticlePage({ params }: PageProps<"/[lang]/articles/[slug]">) {
  const a = getArticle((await params).slug);
  if (!a || (await getLang()) !== "ar") notFound();
  const { Body, Sources } = BODIES[a.slug];
  const path = `/articles/${a.slug}`;
  const updated = new Intl.DateTimeFormat(dateLocale("ar"), { dateStyle: "long", timeZone: "UTC" }).format(new Date(a.updated));

  return (
    <article className="mx-auto max-w-3xl px-5 pb-24 pt-8 sm:px-6 sm:pt-12">
      <nav aria-label="مسار الصفحة" className="text-sm text-ink-500">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-ink-950">الرئيسية</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href="/articles" className="hover:text-ink-950">المقالات</Link></li>
        </ol>
      </nav>
      <h1 className="mt-6 font-display text-3xl font-medium leading-tight text-ink-950 sm:text-5xl sm:leading-tight">{a.title}</h1>
      <p className="mt-4 text-sm text-ink-500">فريق TargetScore · آخر تحديث <time dateTime={a.updated}>{updated}</time> · {a.minutes} دقائق قراءة</p>
      <div className="mt-10 space-y-12 leading-loose text-ink-700 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-ink-950 [&_li]:ps-1 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:ps-5 [&_p_a]:font-medium [&_p_a]:text-mark-600 [&_p_a:hover]:underline [&_section>p]:mt-4 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:ps-5 [&_li_a]:text-mark-600 [&_li_a:hover]:underline">
        <Body />
        <section>
          <h2>أسئلة شائعة</h2>
          <div className="mt-4 divide-y divide-line border-y border-line">
            {a.faqs.map((f) => (
              <div key={f.q} className="py-5">
                <h3 className="font-semibold text-ink-950">{f.q}</h3>
                <p className="mt-2">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
        <Sources />
      </div>
      <JsonLd
        data={[
          {
            "@type": "BlogPosting",
            headline: a.title,
            description: a.description,
            image: absoluteUrl(`/og/${a.tracks[0]}-ar.png`),
            inLanguage: "ar",
            datePublished: a.published,
            dateModified: a.updated,
            author: { "@id": ORG_ID },
            publisher: { "@id": ORG_ID },
            isPartOf: { "@id": SITE_ID },
            mainEntityOfPage: absoluteUrl(path),
          },
          breadcrumbs([{ name: "الرئيسية", path: "/" }, { name: "المقالات", path: "/articles" }, { name: a.title, path }], "ar"),
          faqPage(a.faqs),
        ]}
      />
    </article>
  );
}
