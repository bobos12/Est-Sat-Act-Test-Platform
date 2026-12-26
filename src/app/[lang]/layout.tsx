import type { Metadata } from "next";
import { RootDocument, rootMetadata, rootViewport } from "@/components/root-document";
import { LANGS } from "@/lib/i18n/config";
import { getLang, getT } from "@/lib/i18n/server";
import { brand } from "@/lib/brand";

export const viewport = rootViewport;

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  if (t.lang === "en") return rootMetadata;
  return {
    ...rootMetadata,
    title: { default: `${brand.name}: ${t("EST, SAT & ACT Practice Tests")}`, template: `%s | ${brand.name}` },
    description: t(brand.description),
    openGraph: { ...rootMetadata.openGraph, locale: "ar_EG", url: "/ar" },
  };
}

/** Root layout for the student site in English (plain URLs, rewritten to /en by the proxy) and Arabic (/ar). */
export default async function LangRootLayout({ children }: LayoutProps<"/[lang]">) {
  return <RootDocument lang={await getLang()}>{children}</RootDocument>;
}
