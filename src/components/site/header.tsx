import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { getViewer } from "@/lib/auth/session";
import { signOut } from "@/app/(auth)/actions";
import { AnnouncementBell } from "@/components/announcements/announcements";
import { getAnnouncements } from "@/lib/announcements";

const nav = [
  { href: "/est", label: "EST" },
  { href: "/sat", label: "SAT" },
  { href: "/act", label: "ACT" },
  { href: "/exams", label: "Exams" },
  { href: "/practice", label: "Question bank" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#contact", label: "Contact" },
];

// Signed-in students: their exams are one click away on "My exams", so the menu stays short.
const studentNav = [
  { href: "/practice", label: "Question bank" },
  { href: "/exams", label: "Search exams" },
  { href: "/pricing", label: "Pricing" },
];

const menuItem = "block rounded-xl px-3.5 py-3 text-[0.9375rem] font-medium text-ink-800 hover:bg-paper-2";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6 lg:gap-8">
        <Link href="/" aria-label="TargetScore home" className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <Suspense fallback={<NavLinks items={nav} />}>
            <MainNav />
          </Suspense>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Suspense fallback={<div className="h-9 w-28" />}>
            <AccountActions />
          </Suspense>
          <details className="group relative lg:hidden">
            <summary
              aria-label="Open menu"
              className="flex h-10 w-10 cursor-pointer list-none flex-col items-center justify-center gap-1 rounded-xl ring-1 ring-inset ring-line-strong [&::-webkit-details-marker]:hidden"
            >
              <span className="block h-0.5 w-[18px] rounded bg-ink-950 transition group-open:translate-y-1.5 group-open:rotate-45" />
              <span className="block h-0.5 w-[18px] rounded bg-ink-950 transition group-open:opacity-0" />
              <span className="block h-0.5 w-[18px] rounded bg-ink-950 transition group-open:-translate-y-1.5 group-open:-rotate-45" />
            </summary>
            <nav aria-label="Main (mobile)" className="absolute right-0 top-12 grid w-[min(80vw,260px)] rounded-2xl bg-white p-2 shadow-[var(--shadow-pop)] ring-1 ring-line">
              <Suspense fallback={<NavLinks items={nav} className={menuItem} />}>
                <MainNav className={menuItem} />
              </Suspense>
              <Suspense fallback={null}>
                <MenuAccount />
              </Suspense>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

async function MainNav({ className }: { className?: string }) {
  const viewer = await getViewer();
  return <NavLinks items={viewer ? studentNav : nav} className={className} />;
}

function NavLinks({ items, className = "rounded-[var(--radius-sm)] px-3 py-2 text-[0.9375rem] text-ink-600 transition-colors hover:text-ink-950" }: { items: { href: string; label: string }[]; className?: string }) {
  return items.map((item) => (
    <Link key={item.href} href={item.href} className={className}>
      {item.label}
    </Link>
  ));
}

async function AccountActions() {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <>
        <ButtonLink href="/sign-in" variant="ghost" size="sm" className="hidden sm:inline-flex">
          Sign in
        </ButtonLink>
        <ButtonLink href="/sign-up" size="sm">
          Start free
        </ButtonLink>
      </>
    );
  }
  return (
    <>
      {viewer.role === "admin" ? (
        <ButtonLink href="/admin" variant="ghost" size="sm" className="hidden lg:inline-flex">
          Admin
        </ButtonLink>
      ) : null}
      <AnnouncementBell items={await getAnnouncements()} />
      <ButtonLink href="/dashboard" variant="secondary" size="sm" className="whitespace-nowrap">
        My exams
      </ButtonLink>
      <form action={signOut} className="hidden lg:block">
        <button type="submit" className="whitespace-nowrap px-2 text-sm text-ink-500 hover:text-ink-950">
          Sign out
        </button>
      </form>
    </>
  );
}

async function MenuAccount() {
  const viewer = await getViewer();
  return (
    <div className="mt-1 border-t border-line pt-1">
      {!viewer ? (
        <Link href="/sign-in" className={`${menuItem} text-mark-600`}>
          Sign in
        </Link>
      ) : (
        <>
          {viewer.role === "admin" ? (
            <Link href="/admin" className={menuItem}>
              Admin
            </Link>
          ) : null}
          <form action={signOut}>
            <button type="submit" className={`${menuItem} w-full text-left text-ink-500`}>
              Sign out
            </button>
          </form>
        </>
      )}
    </div>
  );
}
