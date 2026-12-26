import { getT } from "@/lib/i18n/server";
import Link from "@/components/i18n/link";
import { getViewer } from "@/lib/auth/session";

/**
 * The account link in the homepage navigation. The homepage itself is cached, so this part is filled in
 * per visitor: signed-in students see t("My exams") instead of a t("Log in") that made them think they were
 * signed out (and sign in again every visit).
 */
export async function NavAccount({ mobile }: { mobile?: boolean }) {
  const t = await getT();
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <Link href="/sign-in" className={mobile ? "mnav-login" : "login"}>
        {t("Log in")}
      </Link>
    );
  }
  if (mobile) {
    return (
      <>
        {viewer.role === "admin" ? <Link href="/admin">{t("Admin")}</Link> : null}
        <Link href="/dashboard" className="mnav-login">
          {t("My exams")}
        </Link>
      </>
    );
  }
  return (
    <>
      {viewer.role === "admin" ? (
        <Link href="/admin" className="login">
          {t("Admin")}
        </Link>
      ) : null}
      <Link href="/dashboard" className="login">
        {t("My exams")}
      </Link>
    </>
  );
}

/** Same size as the link, invisible, while the visitor's account is being checked. */
export async function NavAccountPlaceholder({ mobile }: { mobile?: boolean }) {
  const t = await getT();
  return (
    <span aria-hidden className={mobile ? "mnav-login" : "login"} style={{ visibility: "hidden" }}>
      {t("Log in")}
    </span>
  );
}
