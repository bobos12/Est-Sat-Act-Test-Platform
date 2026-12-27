import type { Metadata } from "next";
import { brand } from "@/lib/brand";
import { isArabicOnly, localizeHref, type Lang } from "@/lib/i18n/config";
import { CONTACT } from "@/lib/marketing";

export const absoluteUrl = (path = "/") => new URL(path, brand.url).toString();

/** Raster logo for structured data (Google needs a bitmap of at least 112 px). */
export const LOGO_URL = absoluteUrl("/icon-512.png");

type PageSeo = {
  /** Page title without the brand suffix (the root template appends "| TargetScore"). */
  title: string;
  description: string;
  /** Canonical path, e.g. "/sat". */
  path: string;
  /** Use the title as-is, without the brand template. */
  absoluteTitle?: boolean;
  noindex?: boolean;
  /** Share card in public/og (one per language). */
  card?: "home" | "est" | "sat" | "act";
  /** Set on articles: when it was published and last updated. */
  article?: { published: string; updated: string };
};

/** Complete per-page metadata: canonical, robots, Open Graph and X card. */
/**
 * Metadata merges shallowly, so a page that sets `openGraph` must name its image too: the site-wide card by default.
 */
export function pageMetadata({ title, description, path, absoluteTitle, noindex, card = "home", article }: PageSeo, lang: Lang = "en"): Metadata {
  const url = localizeHref(lang, path);
  const fullTitle = absoluteTitle ? title : `${title} | ${brand.name}`;
  const oneLanguage = isArabicOnly(path);
  const images = [{ url: `/og/${card}-${lang}.png`, width: 1200, height: 630, alt: fullTitle }];
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url, languages: oneLanguage ? undefined : { ar: localizeHref("ar", path), en: localizeHref("en", path), "x-default": path } },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      ...(article ? { type: "article" as const, publishedTime: article.published, modifiedTime: article.updated } : { type: "website" as const }),
      siteName: brand.name,
      locale: lang === "ar" ? "ar_EG" : "en_US",
      alternateLocale: oneLanguage ? undefined : lang === "ar" ? "en_US" : "ar_EG",
      url,
      title: fullTitle,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [images[0].url] },
  };
}

const socials = [
  CONTACT.instagram && `https://www.instagram.com/${CONTACT.instagram}`,
  CONTACT.tiktok && `https://www.tiktok.com/@${CONTACT.tiktok}`,
].filter(Boolean) as string[];

export const ORG_ID = `${brand.url}/#organization`;
export const SITE_ID = `${brand.url}/#website`;

/** How students type the name in Arabic. */
const ALSO_KNOWN_AS = ["تارجت سكور", "Target Score"];

const DESCRIPTION: Record<Lang, string> = {
  en: brand.description,
  ar: "TargetScore منصة تدريب أونلاين لطلاب الدبلومة الأمريكية على امتحانات EST وSAT وACT: امتحانات كاملة بالوقت، وشرح لكل إجابة، ودرجة لكل topic. أول امتحان مجانًا.",
};

/** Site-wide entities, rendered once in the root layout. */
export const siteGraph = (lang: Lang) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORG_ID,
      name: brand.name,
      alternateName: ALSO_KNOWN_AS,
      url: brand.url,
      logo: { "@type": "ImageObject", url: LOGO_URL, width: 512, height: 512 },
      description: DESCRIPTION[lang],
      slogan: brand.tagline,
      knowsAbout: ["EST (Egyptian Scholastic Test)", "SAT", "ACT", "American Diploma", "Standardized test preparation"],
      areaServed: [{ "@type": "Country", name: "Egypt" }, { "@type": "Place", name: "Middle East and North Africa" }],
      contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: brand.supportEmail, availableLanguage: ["Arabic", "English"] },
      ...(socials.length ? { sameAs: socials } : {}),
    },
    {
      "@type": "WebSite",
      "@id": SITE_ID,
      name: brand.name,
      alternateName: ALSO_KNOWN_AS,
      url: brand.url,
      description: DESCRIPTION[lang],
      inLanguage: ["ar", "en"],
      publisher: { "@id": ORG_ID },
    },
  ],
});

export function breadcrumbs(items: { name: string; path: string }[], lang: Lang = "en") {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(localizeHref(lang, it.path)) })),
  };
}

export function faqPage(faqs: { q: string; a: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** ISO 8601 duration for schema.org, e.g. 75 → "PT1H15M". */
export const isoDuration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `PT${h ? `${h}H` : ""}${m || !h ? `${m}M` : ""}`;
};

/** Renders JSON-LD. `<` is escaped so content can never close the script tag. */
export function JsonLd({ data }: { data: object | object[] }) {
  const payload = Array.isArray(data) ? { "@context": "https://schema.org", "@graph": data } : { "@context": "https://schema.org", ...data };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(payload).replace(/</g, "\\u003c") }} />;
}
