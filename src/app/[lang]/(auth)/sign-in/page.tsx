import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer } from "@/lib/auth/session";
import { localizeHref } from "@/lib/i18n/config";
import { AuthForm } from "../auth-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Sign in"), robots: { index: false, follow: true } };
}

export default function SignInPage({ searchParams }: PageProps<"/[lang]/sign-in">) {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Form searchParams={searchParams} />
    </Suspense>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/[lang]/sign-in">["searchParams"] }) {
  const t = await getT();
  const { next, error, reason } = await searchParams;
  // Already signed in (e.g. came back to the site and pressed "Log in"): go on instead of signing in again.
  if (await getViewer()) {
    const to = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    redirect(localizeHref(t.lang, to));
  }
  return (
    <>
      {reason === "mfa_reset" ? (
        <p role="alert" className="mb-5 rounded-xl bg-success-50 px-4 py-3 text-sm text-success-700">
          {t("2-step verification was reset. Sign in again, then scan the new QR code with your new phone.")}
        </p>
      ) : null}
      {reason === "elsewhere" ? (
        <p role="alert" className="mb-5 rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-700">
          {t("You were signed out because your account was signed in on another device. Sign in again to continue here.")}
        </p>
      ) : null}
      {error === "confirmation" ? (
        <p role="alert" className="mb-5 rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-700">
          {t("That link has expired or was already used. Sign in below, or ask for a new link.")}
        </p>
      ) : null}
      {error === "confirmed" ? (
        <p role="alert" className="mb-5 rounded-xl bg-success-50 px-4 py-3 text-sm text-success-700">
          {t("✓ Your email is verified. Sign in once below to continue.")}
        </p>
      ) : null}
      {error === "google" ? (
        <p role="alert" className="mb-5 rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-700">
          {t("Google sign-in isn't available right now. Use your email below, or try again later.")}
        </p>
      ) : null}
      <AuthForm mode="sign-in" next={typeof next === "string" ? next : undefined} />
    </>
  );
}
