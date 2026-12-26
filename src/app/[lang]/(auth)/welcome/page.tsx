import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Welcome } from "./welcome";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("You're confirmed"), robots: { index: false } };
}

export default function WelcomePage({ searchParams }: PageProps<"/[lang]/welcome">) {
  return (
    <Suspense fallback={<div className="h-80" />}>
      <Inner searchParams={searchParams} />
    </Suspense>
  );
}

async function Inner({ searchParams }: { searchParams: PageProps<"/[lang]/welcome">["searchParams"] }) {
  const { next } = await searchParams;
  const safe = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  return <Welcome next={safe} />;
}
