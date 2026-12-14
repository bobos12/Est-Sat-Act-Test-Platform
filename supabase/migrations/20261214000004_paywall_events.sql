-- Results upsell and paywall funnel.
--  * lock_review now also returns weak_topics (names only, weakest first, max 3)
--    when the topic breakdown is locked. Scores per topic stay on the server.
--  * paywall_events records paywall_view / paywall_click / checkout_start for
--    free students, written only through track_paywall(). Admins can read it.

create or replace function private.lock_review(r jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  can_review boolean := public.feature_allowed('review');
  can_explain boolean := public.feature_allowed('explanations');
  can_topics boolean := public.feature_allowed('topics');
  weak jsonb := '[]'::jsonb;
begin
  if r is null then return null; end if;
  if not can_topics then
    select coalesce(jsonb_agg(t ->> 'topic' order by ratio, missed desc, t ->> 'topic'), '[]'::jsonb) into weak
      from (select t,
                   (t ->> 'correct')::numeric / nullif((t ->> 'total')::numeric, 0) as ratio,
                   (t ->> 'total')::int - (t ->> 'correct')::int as missed
              from jsonb_array_elements(r -> 'attempt' -> 'result_summary' -> 'by_topic') t
             where (t ->> 'total')::int > (t ->> 'correct')::int
             order by ratio, missed desc, t ->> 'topic'
             limit 3) w;
    r := jsonb_set(r, '{attempt,result_summary}', 'null'::jsonb);
  end if;
  if not can_review then
    r := r || jsonb_build_object('questions', '[]'::jsonb, 'stimuli', '[]'::jsonb);
  elsif not can_explain then
    r := jsonb_set(r, '{questions}', coalesce(
      (select jsonb_agg(q || jsonb_build_object('explanation', null) order by ord)
         from jsonb_array_elements(r -> 'questions') with ordinality as x(q, ord)), '[]'::jsonb));
  end if;
  return r || jsonb_build_object(
    'weak_topics', weak,
    'locked', jsonb_build_object(
      'review', not can_review, 'explanations', not (can_review and can_explain), 'topics', not can_topics));
end $$;
revoke execute on function private.lock_review(jsonb) from public, anon, authenticated;

create table public.paywall_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  event text not null check (event in ('paywall_view', 'paywall_click', 'checkout_start')),
  source text not null check (source ~ '^[a-z0-9_-]{1,40}$'),
  exam_slug text check (length(exam_slug) <= 120),
  created_at timestamptz not null default now()
);
create index paywall_events_event_idx on public.paywall_events (event, created_at desc);
create index paywall_events_user_idx on public.paywall_events (user_id, created_at desc);

alter table public.paywall_events enable row level security;
create policy paywall_events_admin_read on public.paywall_events for select using (public.is_admin());
revoke insert, update, delete, truncate on public.paywall_events from anon, authenticated;

-- One call per event. Admins are not counted; paying members are not counted for
-- views and clicks (they should not see a paywall). Repeats of the same event
-- within 10 minutes (refreshes) are dropped.
create or replace function public.track_paywall(p_event text, p_source text, p_exam text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or public.is_admin() then return; end if;
  if p_event is null or p_event not in ('paywall_view', 'paywall_click', 'checkout_start')
     or p_source is null or p_source !~ '^[a-z0-9_-]{1,40}$'
     or length(p_exam) > 120 then
    raise exception 'BAD_EVENT' using errcode = '22023';
  end if;
  if p_event <> 'checkout_start' and public.has_premium_access(uid) then return; end if;
  if exists (select 1 from public.paywall_events
              where user_id = uid and event = p_event and source = p_source
                and exam_slug is not distinct from p_exam
                and created_at > now() - interval '10 minutes') then
    return;
  end if;
  insert into public.paywall_events (user_id, event, source, exam_slug)
  values (uid, p_event, p_source, p_exam);
end $$;
revoke execute on function public.track_paywall(text, text, text) from public, anon;
grant execute on function public.track_paywall(text, text, text) to authenticated;
