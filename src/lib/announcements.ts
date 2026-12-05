import "server-only";
import { cache } from "react";
import { getViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Announcement } from "@/lib/announcement-kinds";

/**
 * Live announcements for the signed-in student (RLS filters by date and plan), newest first,
 * pinned on top, each with whether this student has seen it. Empty when signed out, or before
 * the announcements migration is applied.
 */
export const getAnnouncements = cache(async (): Promise<Announcement[]> => {
  const viewer = await getViewer();
  if (!viewer) return [];
  const supabase = await createClient();
  const [{ data, error }, { data: reads }] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, kind, link_url, link_label, pinned, published_at")
      .eq("is_published", true)
      .order("pinned", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(20),
    supabase.from("announcement_reads").select("announcement_id").eq("user_id", viewer.id).limit(500),
  ]);
  if (error || !data) return [];
  const seen = new Set((reads ?? []).map((r) => r.announcement_id as string));
  return data.map((a) => ({ ...a, unread: !seen.has(a.id) })) as Announcement[];
});
