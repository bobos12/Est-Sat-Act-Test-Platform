import Link from "@/components/i18n/link";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <p className="font-display text-6xl text-mark-500">404</p>
      <h1 className="mt-4 text-2xl font-semibold text-ink-950">{t("This page doesn't exist")}</h1>
      <p className="mt-2 text-ink-600">{t("The link may be old, or the exam was removed.")}</p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-xl bg-mark-500 px-5 text-sm font-semibold text-white hover:bg-mark-600">
        {t("Back to the homepage")}
      </Link>
    </main>
  );
}
