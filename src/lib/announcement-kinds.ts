import type { Lang } from "@/lib/i18n/config";
import { dateLocale } from "@/lib/i18n/translate";

export type AnnouncementKind = "new_exam" | "update" | "tip" | "offer";

export type Announcement = {
  id: string;
  title: string;
  body: string;
  kind: AnnouncementKind;
  link_url: string | null;
  link_label: string | null;
  pinned: boolean;
  published_at: string;
  unread: boolean;
};

export const ANNOUNCEMENT_KINDS: Record<AnnouncementKind, { label: string; icon: string; cls: string }> = {
  new_exam: { label: "New exam", icon: "🆕", cls: "bg-success-50 text-success-700" },
  update: { label: "Update", icon: "✨", cls: "bg-mark-50 text-mark-600" },
  tip: { label: "Tip", icon: "💡", cls: "bg-warning-50 text-warning-700" },
  offer: { label: "Offer", icon: "🎁", cls: "bg-ink-950 text-white" },
};

export const announcementDate = (lang: Lang = "en") => new Intl.DateTimeFormat(dateLocale(lang), { day: "numeric", month: "short", timeZone: "Africa/Cairo" });
