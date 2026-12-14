-- =====================================================================
-- Feature access: which parts of the product need Premium.
--
-- Exams already carry exams.access (free / premium). This adds the same
-- switch per feature, stored in app_settings.access_features and editable
-- on /admin/exams:
--   review        question-by-question review after an exam
--   explanations  worked explanations in that review
--   topics        topic breakdown ("Performance by topic", "Topics to work on")
--   retake        a second attempt at an exam already finished
--   bank          the question bank (practice sessions and search)
-- 'free' opens a feature to every signed-in student; 'premium' keeps it for
-- members. Admins always pass.
--
-- Enforcement is in the database: the public wrappers below strip or refuse
-- locked content, and students can no longer read result_summary or
-- attempt_answers straight from the tables. The wrappers keep the gate and
-- the limits from 20261123000001_content_protection exactly as they were.
-- =====================================================================

insert into public.app_settings (key, value)
values ('access_features', '{"review": "premium", "explanations": "premium", "topics": "premium", "retake": "premium", "bank": "premium"}')
on conflict (key) do nothing;

-- True when the current user may use a feature.
create or replace function public.feature_allowed(p_feature text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or public.has_premium_access(auth.uid())
      or coalesce((select value ->> p_feature from public.app_settings where key = 'access_features'), 'premium') = 'free';
$$;
revoke execute on function public.feature_allowed(text) from public, anon, authenticated;

-- What the current user can use, for the UI (locks, upgrade buttons). The server re-checks every time.
create or replace function public.my_feature_access()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'premium', public.has_premium_access(auth.uid()),
    'review', public.feature_allowed('review'),
    'explanations', public.feature_allowed('explanations'),
    'topics', public.feature_allowed('topics'),
    'retake', public.feature_allowed('retake'),
    'bank', public.feature_allowed('bank'));
$$;
revoke execute on function public.my_feature_access() from public, anon;
grant execute on function public.my_feature_access() to authenticated;

-- ---------------------------------------------------------------------
-- Results review: strip what the student can't see yet.
-- ---------------------------------------------------------------------
create or replace function private.lock_review(r jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  can_review boolean := public.feature_allowed('review');
  can_explain boolean := public.feature_allowed('explanations');
  can_topics boolean := public.feature_allowed('topics');
begin
  if r is null then return null; end if;
  if not can_topics then
    r := jsonb_set(r, '{attempt,result_summary}', 'null'::jsonb);
  end if;
  if not can_review then
    r := r || jsonb_build_object('questions', '[]'::jsonb, 'stimuli', '[]'::jsonb);
  elsif not can_explain then
    r := jsonb_set(r, '{questions}', coalesce(
      (select jsonb_agg(q || jsonb_build_object('explanation', null) order by ord)
         from jsonb_array_elements(r -> 'questions') with ordinality as x(q, ord)), '[]'::jsonb));
  end if;
  return r || jsonb_build_object('locked', jsonb_build_object(
    'review', not can_review, 'explanations', not (can_review and can_explain), 'topics', not can_topics));
end $$;
revoke execute on function private.lock_review(jsonb) from public, anon, authenticated;

create or replace function public.get_attempt_review(p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare
  r jsonb;
begin
  if not private.gate('exam_review', p_attempt) then return null; end if;
  r := private.get_attempt_review(p_attempt);
  perform private.log_access('exam_review', p_attempt);
  return private.lock_review(r);
end $$;

-- ---------------------------------------------------------------------
-- Retakes: a finished exam can't be started again without the feature.
-- Resuming an open attempt is always allowed.
-- ---------------------------------------------------------------------
create or replace function public.start_attempt(p_exam uuid)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare
  uid uuid := auth.uid();
  before int;
  new_id uuid;
begin
  if not private.gate('exam_start', p_exam) then return null; end if;
  if uid is not null and not public.feature_allowed('retake')
     and not exists (select 1 from public.exam_attempts where user_id = uid and exam_id = p_exam and status = 'in_progress')
     and exists (select 1 from public.exam_attempts where user_id = uid and exam_id = p_exam and status <> 'in_progress') then
    raise exception 'RETAKE_LOCKED' using errcode = 'P0001';
  end if;
  select count(*) into before from public.exam_attempts where user_id = uid and exam_id = p_exam;
  new_id := private.start_attempt(p_exam);
  -- A resume returns the open attempt; only a newly created one counts toward the limit.
  if (select count(*) from public.exam_attempts where user_id = uid and exam_id = p_exam) > before then
    if not public.is_admin()
       and (select count(*) from public.exam_attempts where user_id = uid and started_at > now() - interval '24 hours')
           > private.effective_limit(uid, 'max_new_attempts_per_day', 8) then
      raise exception 'DAILY_LIMIT' using errcode = 'P0001';   -- rolls the new attempt back
    end if;
    perform private.log_access('exam_start', new_id);
  end if;
  return new_id;
end $$;

-- ---------------------------------------------------------------------
-- Question bank: the overview stays readable (it shows what's inside, with
-- a lock); sessions can't be created, opened, answered or restarted.
-- ---------------------------------------------------------------------
create or replace function public.bank_overview()
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare
  r jsonb;
begin
  if not private.gate('practice_overview') then return null; end if;
  r := private.bank_overview();
  return r || jsonb_build_object('locked', not public.feature_allowed('bank'));
end $$;

create or replace function public.bank_create_session(
  p_subject uuid,
  p_categories uuid[] default null,
  p_difficulties text[] default null,
  p_mode text default 'new',
  p_count int default 10,
  p_tutor boolean default true
)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare
  uid uuid := auth.uid();
  counted boolean := coalesce(p_mode, 'new') in ('new', 'all');   -- mistakes/bookmarked were already seen
  remaining int;
  new_id uuid;
  n int;
begin
  if not private.gate('practice_create') then return null; end if;
  if uid is not null and not public.feature_allowed('bank') then
    raise exception 'PREMIUM_REQUIRED' using errcode = 'P0001';
  end if;
  if counted and uid is not null and not public.is_admin() then
    remaining := private.effective_limit(uid, 'max_practice_questions_per_day', 400)
      - coalesce((select sum(item_count) from private.access_log
                   where user_id = uid and action = 'practice_create' and created_at > now() - interval '24 hours'), 0);
    if remaining < 1 then
      raise exception 'DAILY_LIMIT' using errcode = 'P0001';
    end if;
    p_count := least(coalesce(p_count, 10), remaining);
  end if;
  new_id := private.bank_create_session(p_subject, p_categories, p_difficulties, p_mode, p_count, p_tutor);
  if counted then
    select cardinality(question_ids) into n from public.practice_sessions where id = new_id;
    perform private.log_access('practice_create', new_id, n);
  end if;
  return new_id;
end $$;

create or replace function public.bank_session(p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare
  r jsonb;
begin
  if not private.gate('practice_load', p_session) then return null; end if;
  if auth.uid() is not null and not public.feature_allowed('bank') then
    raise exception 'PREMIUM_REQUIRED' using errcode = 'P0001';
  end if;
  r := private.bank_session(p_session);
  perform private.log_access('practice_load', p_session);
  return r;
end $$;

create or replace function public.bank_answer(p_session uuid, p_question uuid, p_option uuid, p_time_ms int default null)
returns jsonb language plpgsql security definer set search_path = public, private as $$
begin
  if not private.gate('practice_answer', p_session) then return null; end if;
  if auth.uid() is not null and not public.feature_allowed('bank') then
    raise exception 'PREMIUM_REQUIRED' using errcode = 'P0001';
  end if;
  return private.bank_answer(p_session, p_question, p_option, p_time_ms);
end $$;

create or replace function public.bank_restart_session(p_session uuid)
returns uuid language plpgsql security definer set search_path = public, private as $$
begin
  if not private.gate('practice_restart', p_session) then return null; end if;
  if auth.uid() is not null and not public.feature_allowed('bank') then
    raise exception 'PREMIUM_REQUIRED' using errcode = 'P0001';
  end if;
  return private.bank_restart_session(p_session);
end $$;

-- ---------------------------------------------------------------------
-- Direct table reads: students keep their attempt list and scores, but the
-- topic breakdown and per-question answers only come through the gated RPCs.
-- ---------------------------------------------------------------------
revoke select on public.exam_attempts from anon, authenticated;
grant select (id, exam_id, user_id, status, started_at, deadline_at, submitted_at, last_activity_at,
              score, max_score, percent, correct_count, answered_count, question_count)
  on public.exam_attempts to authenticated;

drop policy if exists answers_owner_read on public.attempt_answers;
create policy answers_admin_read on public.attempt_answers for select using (public.is_admin());

-- Topic mastery across the student's finished attempts (dashboard), or null when locked.
create or replace function public.my_topic_mastery()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not public.feature_allowed('topics') then null else coalesce((
    select jsonb_agg(jsonb_build_object('topic', topic, 'correct', correct, 'total', total) order by topic)
      from (select t ->> 'topic' as topic, sum((t ->> 'correct')::int) as correct, sum((t ->> 'total')::int) as total
              from public.exam_attempts a, jsonb_array_elements(a.result_summary -> 'by_topic') t
             where a.user_id = auth.uid() and a.status <> 'in_progress'
             group by 1) s), '[]'::jsonb) end;
$$;
revoke execute on function public.my_topic_mastery() from public, anon;
grant execute on function public.my_topic_mastery() to authenticated;

-- Admin: save the feature switches (audited).
create or replace function public.admin_set_access_features(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  k text;
  clean jsonb := '{}';
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  foreach k in array array['review', 'explanations', 'topics', 'retake', 'bank'] loop
    if coalesce(p ->> k, '') not in ('free', 'premium') then
      raise exception 'BAD_VALUE %', k using errcode = '22023';
    end if;
    clean := clean || jsonb_build_object(k, p ->> k);
  end loop;
  insert into public.app_settings (key, value, updated_by, updated_at)
  values ('access_features', clean, auth.uid(), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform public.write_audit('settings.access_features', 'app_settings', 'access_features', clean);
end $$;
revoke execute on function public.admin_set_access_features(jsonb) from public, anon;
grant execute on function public.admin_set_access_features(jsonb) to authenticated;
