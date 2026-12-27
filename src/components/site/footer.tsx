import { getT } from "@/lib/i18n/server";
import Link from "@/components/i18n/link";
import { Logo } from "@/components/brand/logo";
import { cacheLife } from "next/cache";
import { brand } from "@/lib/brand";

const columns = [
  {
    title: "Practice",
    links: [
      { href: "/est", label: "EST practice tests" },
      { href: "/sat", label: "SAT practice tests" },
      { href: "/act", label: "ACT practice tests" },
      { href: "/exams?access=free", label: "Free exams" },
    ],
  },
  {
    title: "Platform",
    links: [
      { href: "/exams", label: "Exam library" },
      { href: "/pricing", label: "Pricing" },
      { href: "/#contact", label: "Contact" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/sign-up", label: "Create account" },
      { href: "/sign-in", label: "Sign in" },
      { href: `mailto:${brand.supportEmail}`, label: "Support" },
    ],
  },
];

export async function SiteFooter() {
  const t = await getT();
  return (
    <footer className="border-t border-line bg-paper-2/60">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-ink-600">{t(brand.short)} {t("Practise under real test conditions and reach your target score.")}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">{t(col.title)}</h2>
            <ul className="mt-4 space-y-2.5">
              {[...col.links, ...(col.title === "Platform" && t.lang === "ar" ? [{ href: "/articles", label: "Articles" }] : [])].map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-sm text-ink-700 hover:text-ink-950">
                    {t(l.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-xs text-ink-500 sm:flex-row sm:justify-between sm:px-6">
          <p className="shrink-0">
            © <CopyrightYear /> {brand.name}. {t("All rights reserved.")} ·{" "}
            <Link href="/privacy" className="hover:text-ink-950">
              {t("Privacy")}
            </Link>{" "}
            ·{" "}
            <Link href="/terms" className="hover:text-ink-950">
              {t("Terms")}
            </Link>
          </p>
          <p>{t("TargetScore is an independent preparation platform and is not affiliated with or endorsed by the EST, SAT or ACT organisers. SAT® is a trademark of the College Board; ACT® is a trademark of ACT, Inc.")}</p>
        </div>
      </div>
    </footer>
  );
}

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}
