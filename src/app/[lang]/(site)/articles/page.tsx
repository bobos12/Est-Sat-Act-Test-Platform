import { notFound } from "next/navigation";
import { ArticleCards } from "@/components/articles/cards";
import { ARTICLES } from "@/lib/articles";
import { getLang } from "@/lib/i18n/server";
import { absoluteUrl, breadcrumbs, JsonLd, pageMetadata, SITE_ID } from "@/lib/seo";

const title = "مقالات لطلاب الدبلومة الأمريكية: EST وSAT";
const description = "مقالات بسيطة بالعربي عن امتحانات EST وSAT: الفرق بينهم، ومواعيد الامتحانات، وإزاي تذاكر وتجيب درجة أعلى.";

export const generateMetadata = () => pageMetadata({ title, description, path: "/articles" }, "ar");

export default async function ArticlesPage() {
  if ((await getLang()) !== "ar") notFound();
  return (
    <div className="mx-auto max-w-4xl px-5 pb-24 pt-10 sm:px-6 sm:pt-16">
      <h1 className="font-display text-4xl font-medium leading-tight text-ink-950 sm:text-5xl">المقالات</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-600">كلام بسيط ومفيد عن الـ EST والـ SAT، من أول ما تختار الامتحان لحد يوم الامتحان.</p>
      <ArticleCards articles={ARTICLES} as="h2" />
      <JsonLd
        data={[
          { "@type": "CollectionPage", url: absoluteUrl("/articles"), name: title, description, inLanguage: "ar", isPartOf: { "@id": SITE_ID } },
          breadcrumbs([{ name: "الرئيسية", path: "/" }, { name: "المقالات", path: "/articles" }], "ar"),
        ]}
      />
    </div>
  );
}
