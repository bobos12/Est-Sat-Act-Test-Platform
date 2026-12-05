-- =====================================================================
-- TargetScore — announcements
--
-- Admins post short news for students (new exams, updates, tips, offers).
-- Students see the live ones for their plan on the dashboard and in the
-- header bell; announcement_reads remembers which ones each student saw.
-- =====================================================================

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  body text not null default '' check (char_length(body) <= 1000),
  kind text not null default 'update' check (kind in ('new_exam', 'update', 'tip', 'offer')),
  link_url text check (link_url is null or link_url ~ '^(/|https://)'),
  link_label text check (link_label is null or char_length(link_label) <= 40),
  audience text not null default 'all' check (audience in ('all', 'free', 'premium')),
  pinned boolean not null default false,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index announcements_live_idx on public.announcements (published_at desc) where is_published;
create trigger announcements_touch before update on public.announcements
  for each row execute function public.touch_updated_at();

create table public.announcement_reads (
  user_id uuid not null references auth.users (id) on delete cascade,
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, announcement_id)
);

alter table public.announcements enable row level security;
alter table public.announcement_reads enable row level security;

-- Students: live announcements meant for their plan. Admins: everything.
create policy announcements_read on public.announcements for select using (
  public.is_admin()
  or (
    auth.uid() is not null
    and is_published
    and published_at <= now()
    and (expires_at is null or expires_at > now())
    and (audience = 'all' or (audience = 'premium') = public.has_premium_access(auth.uid()))
  )
);
create policy announcements_admin_insert on public.announcements for insert with check (public.is_admin());
create policy announcements_admin_update on public.announcements for update using (public.is_admin()) with check (public.is_admin());
create policy announcements_admin_delete on public.announcements for delete using (public.is_admin());

create policy announcement_reads_own_read on public.announcement_reads for select using (user_id = auth.uid() or public.is_admin());
create policy announcement_reads_own_insert on public.announcement_reads for insert with check (user_id = auth.uid());
