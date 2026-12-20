-- Weak topics in the locked review, and paywall events. Run after supabase_stubs.sql + migrations
-- (run.sh does). Everything is rolled back.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local', '{"full_name":"Admin"}'),
  ('00000000-0000-0000-0000-00000000000f', 'free@test.local', '{}'),
  ('00000000-0000-0000-0000-00000000000e', 'member@test.local', '{}');
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';
insert into subscriptions (user_id, status, source, current_period_start, current_period_end, note)
values ('00000000-0000-0000-0000-00000000000e', 'active', 'manual_grant', now() - interval '1 day', now() + interval '30 days', 'test');

create or replace function pg_temp.act_as(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
end $$;

create or replace function pg_temp.expect_error(sql text, needle text) returns text language plpgsql as $$
begin
  execute sql;
  raise exception 'EXPECTED ERROR "%" BUT STATEMENT SUCCEEDED: %', needle, sql;
exception when others then
  if position(needle in sqlerrm) = 0 then
    raise exception 'EXPECTED "%" GOT "%"', needle, sqlerrm;
  end if;
  return 'ok: ' || needle;
end $$;

-- ---------------- Weak topics in the locked review ----------------
select pg_temp.act_as('00000000-0000-0000-0000-00000000000f');
select private.lock_review(jsonb_build_object(
  'attempt', jsonb_build_object('result_summary', jsonb_build_object('by_topic', jsonb_build_array(
    jsonb_build_object('topic', 'Perfect', 'correct', 4, 'total', 4),
    jsonb_build_object('topic', 'Half', 'correct', 3, 'total', 6),
    jsonb_build_object('topic', 'Zero small', 'correct', 0, 'total', 2),
    jsonb_build_object('topic', 'Zero big', 'correct', 0, 'total', 5),
    jsonb_build_object('topic', 'Mostly', 'correct', 7, 'total', 8),
    jsonb_build_object('topic', 'Empty', 'correct', 0, 'total', 0)))),
  'questions', '[]'::jsonb, 'stimuli', '[]'::jsonb)) as lr \gset
select 'weak: weakest three, names only' as check,
       (:'lr')::jsonb -> 'weak_topics' = '["Zero big","Zero small","Half"]'::jsonb as pass;
select 'weak: breakdown still hidden' as check, (:'lr')::jsonb -> 'attempt' -> 'result_summary' = 'null'::jsonb as pass;

select pg_temp.act_as('00000000-0000-0000-0000-00000000000e');
select 'weak: member gets none (has the full breakdown)' as check,
       private.lock_review(jsonb_build_object(
         'attempt', jsonb_build_object('result_summary', jsonb_build_object('by_topic', jsonb_build_array(
           jsonb_build_object('topic', 'Half', 'correct', 1, 'total', 2)))),
         'questions', '[]'::jsonb, 'stimuli', '[]'::jsonb)) -> 'weak_topics' = '[]'::jsonb as pass;

-- ---------------- Paywall events ----------------
select pg_temp.act_as('00000000-0000-0000-0000-00000000000f');
set local role authenticated;
select track_paywall('paywall_view', 'results', 'form-u');
select track_paywall('paywall_view', 'results', 'form-u');      -- refresh: dropped
select track_paywall('paywall_view', 'results', 'math-sample'); -- other exam: kept
select track_paywall('paywall_click', 'review', 'form-u');
select track_paywall('checkout_start', 'monthly', null);
select pg_temp.expect_error($$select track_paywall('signup', 'results', null)$$, 'BAD_EVENT');
select pg_temp.expect_error($$select track_paywall('paywall_view', 'Bad Source!', null)$$, 'BAD_EVENT');
select pg_temp.expect_error($$insert into paywall_events (user_id, event, source) values ('00000000-0000-0000-0000-00000000000f', 'paywall_view', 'x')$$, 'permission denied');
select 'events: student cannot read' as check, count(*) = 0 as pass from paywall_events;

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000e');
set local role authenticated;
select track_paywall('paywall_view', 'results', 'form-u');    -- member: not counted
select track_paywall('checkout_start', 'yearly', null);       -- renewal: counted

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
set local role authenticated;
select track_paywall('paywall_view', 'results', 'form-u');    -- admin: not counted
select 'events: recorded as expected' as check,
       string_agg(event || ':' || source || ':' || coalesce(exam_slug, '-'), ',' order by id) =
       'paywall_view:results:form-u,paywall_view:results:math-sample,paywall_click:review:form-u,checkout_start:monthly:-,checkout_start:yearly:-' as pass
  from paywall_events;
select 'events: per user' as check,
       count(*) filter (where user_id = '00000000-0000-0000-0000-00000000000f') = 4
       and count(*) filter (where user_id = '00000000-0000-0000-0000-00000000000e') = 1 as pass
  from paywall_events;

rollback;
