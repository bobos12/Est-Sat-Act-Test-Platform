import { NextResponse, type NextRequest } from "next/server";
import { DEVICE_COOKIE } from "@/lib/device";
import { DEFAULT_LANG, isArabicOnly, isEnglishOnly, isLang, LANG_COOKIE, localizeHref, splitLang, type Lang } from "@/lib/i18n/config";
import { updateSession } from "@/lib/supabase/proxy-session";

// Optimistic gate only: real authorization happens in server code and RLS.
const PROTECTED = ["/dashboard", "/exam", "/results", "/account", "/admin", "/checkout", "/practice"];

const YEAR = 60 * 60 * 24 * 365;

export async function proxy(request: NextRequest) {
  // A first-party device id for the account-sharing signals (how many devices use one login).
  const newDevice = request.cookies.get(DEVICE_COOKIE) ? null : crypto.randomUUID();
  if (newDevice) request.cookies.set(DEVICE_COOKIE, newDevice);

  const { pathname, search, searchParams } = request.nextUrl;
  // Supabase falls back to the Site URL (home page) when a redirect isn't allow-listed: finish the sign-in anyway.
  if (pathname === "/" && searchParams.has("code")) {
    return NextResponse.redirect(new URL(`/auth/confirm${search}`, request.url));
  }

  // Language: Arabic at the plain address (served from app/[lang] as /ar), English under /en.
  // Crawlers send no cookie, so every address always shows them the same language.
  const { lang: prefix, path } = splitLang(pathname);
  const isPage = !isEnglishOnly(path) && !/\.\w+$/.test(path);
  const cookie = request.cookies.get(LANG_COOKIE)?.value;
  const saved: Lang = isLang(cookie) ? cookie : DEFAULT_LANG;
  const reading = request.method === "GET" || request.method === "HEAD";
  const asked = searchParams.get("lang");

  let move: { to: string; save?: Lang; permanent?: boolean } | null = null;
  if (reading && isPage && isLang(asked)) {
    const qs = new URLSearchParams(searchParams);
    qs.delete("lang");
    move = { to: `${localizeHref(asked, path)}${qs.size ? `?${qs}` : ""}`, save: asked };
  } else if (reading && (prefix === DEFAULT_LANG || (prefix && (!isPage || isArabicOnly(path))))) {
    move = { to: `${path}${search}`, permanent: true };
  } else if (reading && !prefix && isPage && !isArabicOnly(path) && saved !== DEFAULT_LANG) {
    move = { to: `${localizeHref(saved, path)}${search}` };
  }
  if (move) {
    const res = NextResponse.redirect(new URL(move.to, request.url), move.permanent ? 308 : 307);
    if (move.save) res.cookies.set(LANG_COOKIE, move.save, { path: "/", maxAge: YEAR, sameSite: "lax" });
    return res;
  }
  const lang: Lang = prefix ?? DEFAULT_LANG;
  const pageLang: Lang = isPage ? lang : saved;

  // Reading an English page makes English the visitor's language (a background prefetch doesn't).
  const saveEnglish = prefix === "en" && saved !== "en" && !request.headers.has("next-router-prefetch");
  if (saveEnglish) request.cookies.set(LANG_COOKIE, "en");

  const { response, userId } = await updateSession(request);

  let res = response;
  const replaceWith = (next: NextResponse) => {
    for (const c of response.cookies.getAll()) next.cookies.set(c);
    res = next;
  };
  if (isPage && !prefix) {
    replaceWith(NextResponse.rewrite(new URL(`/${DEFAULT_LANG}${path === "/" ? "" : path}${search}`, request.url), { request }));
  }
  // Signed-in students skip the marketing pages and land on their exams (?site=1 still shows the page).
  const home = { "/": "/dashboard", "/est": "/dashboard?track=est", "/sat": "/dashboard?track=sat", "/act": "/dashboard?track=act" }[path];
  if (userId && home && !searchParams.has("site")) {
    replaceWith(NextResponse.redirect(new URL(localizeHref(lang, home), request.url)));
  }
  if (!userId && PROTECTED.some((p) => path === p || path.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = localizeHref(pageLang, "/sign-in");
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    replaceWith(NextResponse.redirect(url));
  }
  if (saveEnglish) res.cookies.set(LANG_COOKIE, "en", { path: "/", maxAge: YEAR, sameSite: "lax" });
  if (newDevice) {
    res.cookies.set(DEVICE_COOKIE, newDevice, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 400,
    });
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/webhooks|icon.svg|favicon.ico|apple-icon|opengraph-image|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|webp|woff2?)$).*)"],
};
