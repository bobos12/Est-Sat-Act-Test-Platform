"use client";

import { useT } from "@/components/i18n/provider";
import Link from "@/components/i18n/link";
import { useEffect, useRef, useState } from "react";
import { ANNOUNCEMENT_KINDS, announcementDate, type Announcement } from "@/lib/announcement-kinds";
import { cn } from "@/lib/utils";
import { markAnnouncementsRead } from "./actions";

const READ_EVENT = "announcements:read";
const HIDDEN_KEY = "ts-hidden-announcements";

/** Marks announcements as seen on the server and tells every bell on the page. */
function markRead(ids: string[]) {
  if (!ids.length) return;
  window.dispatchEvent(new CustomEvent<string[]>(READ_EVENT, { detail: ids }));
  markAnnouncementsRead(ids).catch(() => {});
}

function useReadIds() {
  const [read, setRead] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const on = (e: Event) => setRead((prev) => new Set([...prev, ...(e as CustomEvent<string[]>).detail]));
    window.addEventListener(READ_EVENT, on);
    return () => window.removeEventListener(READ_EVENT, on);
  }, []);
  return read;
}

export function AnnouncementItem({ a, isNew, compact, onNavigate }: { a: Announcement; isNew: boolean; compact?: boolean; onNavigate?: () => void }) {
  const t = useT();
  const kind = ANNOUNCEMENT_KINDS[a.kind] ?? ANNOUNCEMENT_KINDS.update;
  const external = a.link_url?.startsWith("https://");
  return (
    <div className={cn("flex gap-3", compact ? "p-3" : "p-4 sm:p-5")}>
      <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-xl bg-paper text-lg", compact ? "h-9 w-9" : "h-11 w-11 text-xl")}>
        {kind.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("rounded-full px-2 py-0.5 text-[0.6875rem] font-bold", kind.cls)}>{t(kind.label)}</span>
          {isNew ? <span className="rounded-full bg-danger-600 px-2 py-0.5 text-[0.6875rem] font-bold text-white">{t("NEW")}</span> : null}
          {a.pinned ? <span className="text-[0.6875rem] font-semibold text-ink-500">{t("📌 Pinned")}</span> : null}
          <span className="text-xs text-ink-400">{announcementDate(t.lang).format(new Date(a.published_at))}</span>
        </div>
        <p dir="auto" className={cn("mt-1 font-semibold text-ink-950", compact ? "text-sm" : "text-[0.9375rem]")}>{a.title}</p>
        {a.body ? <p dir="auto" className={cn("mt-0.5 whitespace-pre-line text-ink-600", compact ? "line-clamp-3 text-[0.8125rem]" : "text-sm")}>{a.body}</p> : null}
        {a.link_url ? (
          <Link
            href={a.link_url}
            onClick={onNavigate}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className={cn(
              "mt-2.5 inline-flex items-center gap-1 rounded-lg font-semibold transition",
              compact ? "text-sm text-mark-600 hover:underline" : "h-9 bg-mark-500 px-3.5 text-sm text-white hover:bg-mark-600",
            )}
          >
            {a.link_label || t("Open")} {t("→")}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** Bell in the site header: unread count, and the full list in a dropdown. Opening it marks everything as seen. */
export function AnnouncementBell({ items }: { items: Announcement[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const read = useReadIds();
  const [shownUnread, setShownUnread] = useState<Set<string>>(() => new Set());
  const box = useRef<HTMLDivElement>(null);
  const unread = items.filter((a) => a.unread && !read.has(a.id));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && unread.length) {
      // Keep the NEW tags visible while the list is open, then remember them as seen.
      setShownUnread(new Set(unread.map((a) => a.id)));
      markRead(unread.map((a) => a.id));
    }
    setOpen((o) => !o);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread.length ? t("Announcements, {n} new", { n: unread.length }) : t("Announcements")}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl text-ink-700 max-sm:h-10 max-sm:w-10 ring-1 ring-inset ring-line-strong transition hover:bg-paper-2"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread.length ? (
          <span className="absolute -end-1.5 -top-1.5 min-w-[18px] rounded-full bg-danger-600 px-1 text-center text-[0.6875rem] font-bold leading-[18px] text-white ring-2 ring-paper">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-pop)] ring-1 ring-line sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold text-ink-950">{t("What's new")}</p>
            <button type="button" onClick={() => setOpen(false)} className="text-sm text-ink-500 hover:text-ink-950">
              {t("Close")}
            </button>
          </div>
          {items.length ? (
            <ul className="max-h-[min(70vh,480px)] divide-y divide-line overflow-y-auto">
              {items.map((a) => (
                <li key={a.id} className={shownUnread.has(a.id) ? "bg-mark-50/40" : undefined}>
                  <AnnouncementItem a={a} isNew={shownUnread.has(a.id)} compact onNavigate={() => setOpen(false)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-10 text-center text-sm text-ink-500">{t("No announcements yet. New exams and updates will show up here.")}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Announcements on the dashboard: pinned ones, anything new, and the latest few from the last two weeks.
 * Shown items are remembered as seen after a moment, so the NEW tag only appears once.
 */
export function AnnouncementFeed({ items, now }: { items: Announcement[]; now: number }) {
  const t = useT();
  const recent = items.filter((a) => a.pinned || a.unread || now - Date.parse(a.published_at) < 14 * 86400000).slice(0, 3);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const shown = recent.filter((a) => !hidden.has(a.id));
  const hide = (id: string) =>
    setHidden((h) => {
      const next = new Set([...h, id]);
      try {
        localStorage.setItem(HIDDEN_KEY, JSON.stringify([...next].slice(-50)));
      } catch {}
      return next;
    });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(saved) && saved.length) setHidden(new Set(saved));
    } catch {}
    const ids = recent.filter((a) => a.unread).map((a) => a.id);
    if (!ids.length) return;
    const timer = setTimeout(() => markRead(ids), 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!shown.length) return null;
  return (
    <section aria-label={t("Announcements")} className="space-y-2.5">
      {shown.map((a) => (
        <div key={a.id} className={cn("relative overflow-hidden rounded-2xl bg-white ring-1", a.unread ? "ring-2 ring-mark-500/50" : "ring-line")}>
          <AnnouncementItem a={a} isNew={a.unread} />
          {!a.pinned ? (
            <button
              type="button"
              onClick={() => hide(a.id)}
              aria-label={t("Hide this announcement")}
              className="absolute end-2.5 top-2.5 rounded-lg p-1.5 text-ink-400 transition hover:bg-paper-2 hover:text-ink-700"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          ) : null}
        </div>
      ))}
    </section>
  );
}
