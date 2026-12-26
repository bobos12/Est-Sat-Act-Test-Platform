import { getT } from "@/lib/i18n/server";
import Link from "@/components/i18n/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { getViewer } from "@/lib/auth/session";
import { signOut } from "@/app/[lang]/(auth)/actions";
import { AnnouncementBell } from "@/components/announcements/announcements";
import { getAnnouncements } from "@/lib/announcements";
import { LangSwitch } from "@/components/i18n/lang-switch";
import { MobileMenu } from "@/components/site/mobile-menu";

const nav = [
  { href: "/est", label: "EST" },
  { href: "/sat", label: "SAT" },
  { href: "/act", label: "ACT" },
  { href: "/exams", label: "Exams" },
  { href: "/practice", label: "Question bank" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#contact", label: "Contact" },
];

// Signed-in students: their exams are one click away on t("My exams"), so the menu stays short.
const studentNav = [
  { href: "/practice", label: "Question bank" },
  { href: "/exams", label: "Search exams" },
  { href: "/pricing", label: "Pricing" },
];

const menuItem = "flex min-h-12 items-center rounded-xl px-4 text-base font-medium text-ink-800 hover:bg-paper-2 active:bg-paper-2";

export async function SiteHeader() {
  const t = await getT();
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6 lg:gap-8">
        <Link href="/" aria-label={t("TargetScore home")} className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label={t("Main")} className="hidden items-center gap-1 lg:flex">
          <Suspense fallback={<NavLinks items={nav} />}>
            <MainNav />
          </Suspense>
        </nav>
        <div className="ms-auto flex items-center gap-1 sm:gap-2">
          <LangSwitch className="rounded-[var(--radius-sm)] px-0.5 py-2 text-sm font-semibold text-mark-600 max-[379px]:hidden sm:px-2 hover:text-mark-700" />
          <Suspense fallback={<div className="h-9 w-28" />}>
            <AccountActions />
          </Suspense>
          <MobileMenu className="group lg:hidden">
            <summary
              aria-label={t("Open menu")}
              className="flex h-10 w-10 cursor-pointer list-none flex-col items-center justify-center gap-1 rounded-xl bg-white ring-1 ring-inset ring-line-strong [&::-webkit-details-marker]:hidden"
            >
              <span className="block h-0.5 w-[18px] rounded bg-ink-950 transition group-open:translate-y-1.5 group-open:rotate-45" />
              <span className="block h-0.5 w-[18px] rounded bg-ink-950 transition group-open:opacity-0" />
              <span className="block h-0.5 w-[18px] rounded bg-ink-950 transition group-open:-translate-y-1.5 group-open:-rotate-45" />
            </summary>
            <nav
              aria-label={t("Main (mobile)")}
              className="fixed inset-x-3 top-[4.5rem] z-50 grid max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl bg-white p-2 shadow-[var(--shadow-pop)] ring-1 ring-line sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-72"
            >
              <Suspense fallback={<NavLinks items={nav} className={menuItem} />}>
                <MainNav className={menuItem} />
              </Suspense>
              <Suspense fallback={null}>
                <MenuAccount />
              </Suspense>
              <LangSwitch full className={menuItem} />
            </nav>
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}

async function MainNav({ className }: { className?: string }) {
  const viewer = await getViewer();
  return <NavLinks items={viewer ? studentNav : nav} className={className} />;
}

async function NavLinks({ items, className = "rounded-[var(--radius-sm)] px-3 py-2 text-[0.9375rem] text-ink-600 transition-colors hover:text-ink-950" }: { items: { href: string; label: string }[]; className?: string }) {
  const t = await getT();
  return items.map((item) => (
    <Link key={item.href} href={item.href} className={className}>
      {t(item.label)}
    </Link>
  ));
}

async function AccountActions() {
  const t = await getT();
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <>
        <ButtonLink href="/sign-in" variant="ghost" size="sm" className="max-sm:hidden">
          {t("Sign in")}
        </ButtonLink>
        <ButtonLink href="/sign-up" size="sm" className="max-sm:h-10 max-sm:px-4">
          {t("Start free")}
        </ButtonLink>
      </>
    );
  }
  return (
    <>
      {viewer.role === "admin" ? (
        <ButtonLink href="/admin" variant="ghost" size="sm" className="max-lg:hidden">
          Admin
        </ButtonLink>
      ) : null}
      <AnnouncementBell items={await getAnnouncements()} />
      <ButtonLink href="/dashboard" variant="secondary" size="sm" className="max-sm:h-10 max-sm:px-3.5 max-[359px]:hidden">
        {t("My exams")}
      </ButtonLink>
      <form action={signOut} className="hidden lg:block">
        <button type="submit" className="whitespace-nowrap px-2 text-sm text-ink-500 hover:text-ink-950">
          {t("Sign out")}
        </button>
      </form>
    </>
  );
}

async function MenuAccount() {
  const t = await getT();
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line p-2 pt-4">
        <ButtonLink href="/sign-in" variant="secondary" size="lg">
          {t("Sign in")}
        </ButtonLink>
        <ButtonLink href="/sign-up" size="lg">
          {t("Start free")}
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="mt-2 border-t border-line pt-2">
      <Link href="/dashboard" className={`${menuItem} font-semibold text-mark-600`}>
        {t("My exams")}
      </Link>
      {viewer.role === "admin" ? (
        <Link href="/admin" className={menuItem}>
          Admin
        </Link>
      ) : null}
      <form action={signOut}>
        <button type="submit" className={`${menuItem} w-full text-start text-ink-500`}>
          {t("Sign out")}
        </button>
      </form>
    </div>
  );
}
