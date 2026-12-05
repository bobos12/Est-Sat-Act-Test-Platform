"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminClient } from "@/lib/admin/server";

export type AnnouncementState = { error?: string; ok?: string } | undefined;

const blank = (v: unknown) => (v === "" || v == null ? undefined : v);

const schema = z.object({
  id: z.preprocess(blank, z.string().uuid().optional()),
  title: z.string().trim().min(2, "Write a short title.").max(120, "Keep the title under 120 characters."),
  body: z.string().trim().max(1000, "Keep the message under 1000 characters.").default(""),
  kind: z.enum(["new_exam", "update", "tip", "offer"]),
  link_preset: z.string().default(""),
  link_url: z.string().trim().default(""),
  link_label: z.string().trim().max(40, "Button text: 40 characters at most.").default(""),
  audience: z.enum(["all", "free", "premium"]),
  pinned: z.preprocess((v) => v === "on", z.boolean()),
  is_published: z.preprocess((v) => v === "on", z.boolean()),
  published_at: z.preprocess(blank, z.string().optional()),
  expires_at: z.preprocess(blank, z.string().optional()),
});

export async function saveAnnouncement(_: AnnouncementState, formData: FormData): Promise<AnnouncementState> {
  const { supabase, viewer } = await adminClient();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, link_preset, link_url, link_label, published_at, expires_at, ...rest } = parsed.data;

  const link = link_preset === "custom" ? link_url : link_preset;
  if (link && !/^(\/|https:\/\/)/.test(link)) return { error: "The link must start with / (a page on the site) or https://." };
  const publishAt = published_at ? new Date(`${published_at}:00+02:00`) : null;
  const expireAt = expires_at ? new Date(`${expires_at}T23:59:59+02:00`) : null;
  if (publishAt && Number.isNaN(publishAt.getTime())) return { error: "That publish time isn't valid." };
  if (expireAt && publishAt && expireAt <= publishAt) return { error: "The end date must be after the publish time." };

  const row = {
    ...rest,
    link_url: link || null,
    link_label: link ? link_label || null : null,
    expires_at: expireAt?.toISOString() ?? null,
    ...(publishAt ? { published_at: publishAt.toISOString() } : id ? {} : { published_at: new Date().toISOString() }),
  };
  const { error } = id
    ? await supabase.from("announcements").update(row).eq("id", id)
    : await supabase.from("announcements").insert({ ...row, created_by: viewer.id });
  if (error) return { error: error.message };
  revalidatePath("/admin/announcements");
  return { ok: id ? "Announcement updated." : rest.is_published ? "Announcement posted. Students will see it now." : "Saved as hidden." };
}

export async function toggleAnnouncement(formData: FormData) {
  const { supabase } = await adminClient();
  const id = z.string().uuid().parse(formData.get("id"));
  await supabase.from("announcements").update({ is_published: formData.get("publish") === "true" }).eq("id", id);
  revalidatePath("/admin/announcements");
}

export async function deleteAnnouncement(formData: FormData) {
  const { supabase } = await adminClient();
  const id = z.string().uuid().parse(formData.get("id"));
  await supabase.from("announcements").delete().eq("id", id);
  revalidatePath("/admin/announcements");
}
