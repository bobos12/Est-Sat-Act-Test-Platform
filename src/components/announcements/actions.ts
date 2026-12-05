"use server";

import { z } from "zod";
import { getViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const ids = z.array(z.string().uuid()).max(50);

/** Remembers that the signed-in student has seen these announcements. */
export async function markAnnouncementsRead(input: string[]) {
  const parsed = ids.safeParse(input);
  if (!parsed.success || !parsed.data.length) return;
  const viewer = await getViewer();
  if (!viewer) return;
  const supabase = await createClient();
  await supabase
    .from("announcement_reads")
    .upsert(parsed.data.map((announcement_id) => ({ user_id: viewer.id, announcement_id })), { onConflict: "user_id,announcement_id", ignoreDuplicates: true });
}
