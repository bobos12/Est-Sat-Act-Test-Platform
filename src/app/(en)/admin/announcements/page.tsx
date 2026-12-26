import { SubmitButton, ConfirmSubmit } from "@/components/admin/client";
import { Badge, Callout, Empty, PageHeader, Panel, StatusBadge, adminDate } from "@/components/admin/ui";
import { Icon } from "@/components/admin/icons";
import { adminClient } from "@/lib/admin/server";
import { ANNOUNCEMENT_KINDS, type AnnouncementKind } from "@/lib/announcement-kinds";
import { getPublishedExams, getSubjects } from "@/lib/catalog";
import { requestTime } from "@/lib/time";
import { deleteAnnouncement, toggleAnnouncement } from "./actions";
import { AnnouncementForm, type EditableAnnouncement } from "./announcement-form";

export const metadata = { title: "Announcements" };

const cairoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" });
const cairoTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hour12: false });
const audienceLabel = { all: "All students", free: "Free plan", premium: "Premium" } as const;

export default async function AnnouncementsAdmin() {
  const { supabase } = await adminClient();
  const [{ data: rows, error }, { count: students }, exams, subjects] = await Promise.all([
    supabase.from("announcements").select("*, announcement_reads(count)").order("pinned", { ascending: false }).order("published_at", { ascending: false }).limit(100),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
    getPublishedExams(),
    getSubjects(),
  ]);
  const now = requestTime();
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]));
  const examOptions = exams.map((e) => ({ slug: e.slug, title: e.title, group: subjectName.get(e.subject_id) ?? "Exams" }));

  const items = (rows ?? []).map((r) => {
    const live = r.is_published && Date.parse(r.published_at) <= now && (!r.expires_at || Date.parse(r.expires_at) > now);
    const status = !r.is_published ? "hidden" : Date.parse(r.published_at) > now ? "scheduled" : live ? "live" : "ended";
    const pub = new Date(r.published_at);
    const editable: EditableAnnouncement = {
      id: r.id,
      title: r.title,
      body: r.body,
      kind: r.kind as AnnouncementKind,
      link_url: r.link_url,
      link_label: r.link_label,
      audience: r.audience,
      pinned: r.pinned,
      is_published: r.is_published,
      published_local: `${cairoDay.format(pub)}T${cairoTime.format(pub)}`,
      expires_local: r.expires_at ? cairoDay.format(new Date(r.expires_at)) : "",
    };
    const seen = Array.isArray(r.announcement_reads) ? (r.announcement_reads[0]?.count ?? 0) : 0;
    return { r, status, editable, seen };
  });

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Tell students about new exams, updates and offers. They appear on the student dashboard and in the bell at the top of every page."
      />

      {error ? (
        <div className="mb-6">
          <Callout tone="warning">
            Announcements aren&apos;t set up in the database yet. Run <span className="font-mono">supabase/migrations/20261205000001_announcements.sql</span> in the Supabase SQL
            Editor, then reload this page.
          </Callout>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_440px]">
        <Panel title="Posted" description={`${items.filter((i) => i.status === "live").length} live now`} icon="megaphone">
          {items.length ? (
            <ul className="divide-y divide-line">
              {items.map(({ r, status, editable, seen }) => {
                const kind = ANNOUNCEMENT_KINDS[r.kind as AnnouncementKind] ?? ANNOUNCEMENT_KINDS.update;
                return (
                  <li key={r.id}>
                    <details className="group">
                      <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4 transition hover:bg-paper [&::-webkit-details-marker]:hidden">
                        <span aria-hidden className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paper-2 text-lg">
                          {kind.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-ink-950">{r.title}</span>
                            <StatusBadge
                              status={status === "live" ? "active" : status === "scheduled" ? "pending" : status === "hidden" ? "draft" : "expired"}
                              label={status === "live" ? "Live" : status === "scheduled" ? "Scheduled" : status === "hidden" ? "Hidden" : "Ended"}
                            />
                            {r.pinned ? <Badge tone="brand">Pinned</Badge> : null}
                          </span>
                          <span className="mt-0.5 block text-xs text-ink-500">
                            {kind.label} · {audienceLabel[r.audience as keyof typeof audienceLabel]} · {adminDate.format(new Date(r.published_at))}
                            {r.expires_at ? ` → ${adminDate.format(new Date(r.expires_at))}` : ""} · seen by {seen}
                            {students ? ` of ${students}` : ""}
                          </span>
                        </span>
                        <Icon name="chevronDown" size={16} className="mt-2 text-ink-400 transition group-open:rotate-180" />
                      </summary>
                      <div className="border-t border-line bg-paper/50 px-5 py-5">
                        <AnnouncementForm item={editable} exams={examOptions} />
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                          <form action={toggleAnnouncement}>
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="publish" value={String(!r.is_published)} />
                            <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
                              {r.is_published ? "Hide from students" : "Show to students"}
                            </SubmitButton>
                          </form>
                          <form action={deleteAnnouncement}>
                            <input type="hidden" name="id" value={r.id} />
                            <ConfirmSubmit size="sm" icon="trash" title="Delete this announcement?" body="Students won't see it any more. This can't be undone." confirmLabel="Delete">
                              Delete
                            </ConfirmSubmit>
                          </form>
                        </div>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty icon="megaphone">Nothing posted yet. Your first announcement will appear on every student&apos;s dashboard.</Empty>
          )}
        </Panel>

        <Panel title="New announcement" icon="plus">
          <div className="p-5">
            <AnnouncementForm exams={examOptions} />
          </div>
        </Panel>
      </div>
    </>
  );
}
