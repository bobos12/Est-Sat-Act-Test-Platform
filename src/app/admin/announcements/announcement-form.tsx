"use client";

import { useActionState, useState } from "react";
import { ActionMessage } from "@/components/admin/client";
import { AnnouncementItem } from "@/components/announcements/announcements";
import { Label, Select } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ANNOUNCEMENT_KINDS, type AnnouncementKind } from "@/lib/announcement-kinds";
import { saveAnnouncement, type AnnouncementState } from "./actions";

export type EditableAnnouncement = {
  id: string;
  title: string;
  body: string;
  kind: AnnouncementKind;
  link_url: string | null;
  link_label: string | null;
  audience: "all" | "free" | "premium";
  pinned: boolean;
  is_published: boolean;
  published_local: string;
  expires_local: string;
};

const PAGES = [
  { value: "/dashboard", label: "Student dashboard" },
  { value: "/exams", label: "Exam library" },
  { value: "/practice", label: "Question bank" },
  { value: "/pricing", label: "Pricing" },
];

export function AnnouncementForm({ item, exams }: { item?: EditableAnnouncement; exams: { slug: string; title: string; group: string }[] }) {
  const key = item?.id ?? "new";
  const known = (u: string | null) => !u || PAGES.some((p) => p.value === u) || exams.some((e) => `/exams/${e.slug}` === u);
  const [kind, setKind] = useState<AnnouncementKind>(item?.kind ?? "new_exam");
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [preset, setPreset] = useState(item ? (known(item.link_url) ? (item.link_url ?? "") : "custom") : "");
  const [custom, setCustom] = useState(item && !known(item.link_url) ? (item.link_url ?? "") : "");
  const [label, setLabel] = useState(item?.link_label ?? "");
  const [pinned, setPinned] = useState(item?.pinned ?? false);
  const [state, action, pending] = useActionState(async (prev: AnnouncementState, fd: FormData) => {
    const res = await saveAnnouncement(prev, fd);
    if (res?.ok && !item) {
      setTitle("");
      setBody("");
      setPreset("");
      setCustom("");
      setLabel("");
      setPinned(false);
    }
    return res;
  }, undefined);

  const pickLink = (v: string) => {
    setPreset(v);
    const exam = exams.find((e) => `/exams/${e.slug}` === v);
    if (exam) {
      if (!title.trim()) setTitle(`New exam: ${exam.title}`);
      if (!label.trim()) setLabel("Try it now");
    }
  };

  const groups = [...new Set(exams.map((e) => e.group))];
  const link = preset === "custom" ? custom : preset;

  return (
    <form action={action} className="space-y-4">
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <ActionMessage state={state} />

      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        <div>
          <Label htmlFor={`kind-${key}`}>Type</Label>
          <Select id={`kind-${key}`} name="kind" value={kind} onChange={(e) => setKind(e.target.value as AnnouncementKind)}>
            {Object.entries(ANNOUNCEMENT_KINDS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.icon} {v.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor={`title-${key}`}>Title</Label>
          <Input id={`title-${key}`} name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New exam: SAT Practice Test 9 is live" maxLength={120} required />
        </div>
      </div>

      <div>
        <Label htmlFor={`body-${key}`}>Message (optional)</Label>
        <textarea
          id={`body-${key}`}
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="A sentence or two. What's new and why students should try it."
          className="w-full rounded-[var(--radius-md)] bg-white px-3.5 py-2.5 text-[0.9375rem] leading-relaxed text-ink-950 ring-1 ring-inset ring-line-strong placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-mark-500"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`link-${key}`}>Button takes students to</Label>
          <Select id={`link-${key}`} name="link_preset" value={preset} onChange={(e) => pickLink(e.target.value)}>
            <option value="">No button</option>
            <optgroup label="Pages">
              {PAGES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </optgroup>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {exams
                  .filter((e) => e.group === g)
                  .map((e) => (
                    <option key={e.slug} value={`/exams/${e.slug}`}>
                      {e.title}
                    </option>
                  ))}
              </optgroup>
            ))}
            <option value="custom">Another link…</option>
          </Select>
        </div>
        <div>
          <Label htmlFor={`label-${key}`}>Button text</Label>
          <Input id={`label-${key}`} name="link_label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Try it now" maxLength={40} disabled={!preset} />
        </div>
      </div>
      {preset === "custom" ? (
        <div>
          <Label htmlFor={`url-${key}`}>Link</Label>
          <Input id={`url-${key}`} name="link_url" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="/exams?track=sat  or  https://…" required />
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor={`aud-${key}`}>Who sees it</Label>
          <Select id={`aud-${key}`} name="audience" defaultValue={item?.audience ?? "all"}>
            <option value="all">All students</option>
            <option value="free">Free plan only</option>
            <option value="premium">Premium only</option>
          </Select>
        </div>
        <div>
          <Label htmlFor={`pub-${key}`}>Publish at (optional)</Label>
          <Input id={`pub-${key}`} name="published_at" type="datetime-local" defaultValue={item?.published_local} className="h-10 text-sm" />
        </div>
        <div>
          <Label htmlFor={`exp-${key}`}>Hide after (optional)</Label>
          <Input id={`exp-${key}`} name="expires_at" type="date" defaultValue={item?.expires_local} className="h-10 text-sm" />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-800">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_published" defaultChecked={item?.is_published ?? true} className="h-4 w-4 accent-[var(--color-mark-500)]" />
          Visible to students
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="pinned" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4 accent-[var(--color-mark-500)]" />
          Pin to the top of the dashboard
        </label>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">Preview</p>
        <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-line">
          <AnnouncementItem
            a={{ id: "preview", title: title || "Your title", body, kind, link_url: link || null, link_label: label || null, pinned, published_at: new Date().toISOString(), unread: true }}
            isNew
          />
        </div>
      </div>

      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : item ? "Save changes" : "Post announcement"}
      </Button>
    </form>
  );
}
