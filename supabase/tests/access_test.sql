-- Feature access (paywall): review, explanations, topics, retake, bank; direct table reads; admin switches.
-- Run after supabase_stubs.sql + migrations (run.sh does). Everything is rolled back.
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

-- ---------------- Content: one free exam, 3 questions with explanations ----------------
insert into questions (id, subject_id, topic_id, origin, status, stem, explanation)
select ('10000000-0000-0000-0000-00000000000' || n)::uuid, s.id, t.id, 'manual', 'approved',
       jsonb_build_object('blocks', jsonb_build_array(jsonb_build_object('type','paragraph','text','Q'||n))),
       jsonb_build_object('blocks', jsonb_build_array(jsonb_build_object('type','paragraph','text','Because '||n)))
  from generate_series(1,3) n, subjects s join topics t on t.subject_id = s.id and t.name = 'Foundational Algebra'
 where s.code = 'est1-math';
insert into question_options (question_id, label, is_correct)
select q.id, l, l = 'B' from questions q, unnest(array['A','B','C','D']) l;
insert into exams (id, subject_id, slug, title, access, duration_minutes)
select '20000000-0000-0000-0000-000000000001', s.id, 'free-1', 'Free 1', 'free', 20 from subjects s where s.code = 'est1-math';
insert into exam_sections (id, exam_id, position, title)
values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1, 'S');
insert into exam_questions (exam_id, section_id, question_id, position)
select '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', q.id, row_number() over (order by q.id)
  from questions q;
update exams set status = 'published';

select 'defaults are all premium' as check,
       value = '{"review":"premium","explanations":"premium","topics":"premium","retake":"premium","bank":"premium"}'::jsonb as pass
  from app_settings where key = 'access_features';

-- ---------------- Free student ----------------
select pg_temp.act_as('00000000-0000-0000-0000-00000000000f');
set local role authenticated;
select start_attempt('20000000-0000-0000-0000-000000000001') as fa \gset
select 'free: resume allowed' as check, start_attempt('20000000-0000-0000-0000-000000000001') = :'fa' as pass;
select submit_attempt(:'fa') is not null as submitted;

select get_attempt_review(:'fa') as fr \gset
select 'free: score still shown' as check, (:'fr')::jsonb -> 'attempt' ->> 'correct_count' = '0' and (:'fr')::jsonb -> 'attempt' ? 'percent' as pass;
select 'free: no questions' as check, jsonb_array_length((:'fr')::jsonb -> 'questions') = 0 and jsonb_array_length((:'fr')::jsonb -> 'stimuli') = 0 as pass;
select 'free: no topics' as check, (:'fr')::jsonb -> 'attempt' -> 'result_summary' = 'null'::jsonb as pass;
select 'free: locks reported' as check, (:'fr')::jsonb -> 'locked' = '{"review":true,"explanations":true,"topics":true}'::jsonb as pass;
select pg_temp.expect_error($$select start_attempt('20000000-0000-0000-0000-000000000001')$$, 'RETAKE_LOCKED');
select 'free: bank overview says locked' as check, (bank_overview() ->> 'locked')::boolean as pass;
select pg_temp.expect_error($$select bank_create_session((select id from subjects where code = 'est1-math'), null, null, 'new', 5, true)$$, 'PREMIUM_REQUIRED');
select 'free: no topic mastery' as check, my_topic_mastery() is null as pass;
select 'free: feature flags' as check, my_feature_access() = '{"premium":false,"review":false,"explanations":false,"topics":false,"retake":false,"bank":false}'::jsonb as pass;

-- direct table reads
select 'free: attempt list readable' as check, count(*) = 1 as pass from (select id, percent, correct_count from exam_attempts) x;
select pg_temp.expect_error($$select result_summary from exam_attempts$$, 'permission denied');
select pg_temp.expect_error($$select * from exam_attempts$$, 'permission denied');
select 'free: answers not readable' as check, count(*) = 0 as pass from attempt_answers;
select pg_temp.expect_error($$select feature_allowed('review')$$, 'permission denied');
select pg_temp.expect_error($$select admin_set_access_features('{"review":"free","explanations":"free","topics":"free","retake":"free","bank":"free"}')$$, 'Not authorized');

-- ---------------- Member (Premium) ----------------
reset role;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000e');
set local role authenticated;
select start_attempt('20000000-0000-0000-0000-000000000001') as ma \gset
select submit_attempt(:'ma') is not null as submitted;
select get_attempt_review(:'ma') as mr \gset
select 'member: full review' as check, jsonb_array_length((:'mr')::jsonb -> 'questions') = 3 as pass;
select 'member: explanations' as check, (:'mr')::jsonb -> 'questions' -> 0 -> 'explanation' -> 'blocks' -> 0 ->> 'text' like 'Because%' as pass;
select 'member: topics' as check, (:'mr')::jsonb -> 'attempt' -> 'result_summary' -> 'by_topic' -> 0 ->> 'topic' = 'Foundational Algebra' as pass;
select 'member: nothing locked' as check, (:'mr')::jsonb -> 'locked' = '{"review":false,"explanations":false,"topics":false}'::jsonb as pass;
select 'member: retake allowed' as check, start_attempt('20000000-0000-0000-0000-000000000001') <> :'ma' as pass;
select 'member: bank open' as check, not (bank_overview() ->> 'locked')::boolean as pass;
select 'member: bank session' as check, bank_create_session((select id from subjects where code = 'est1-math'), null, null, 'new', 2, true) is not null as pass;
select 'member: topic mastery' as check, my_topic_mastery() -> 0 ->> 'topic' = 'Foundational Algebra' and (my_topic_mastery() -> 0 ->> 'total')::int = 3 as pass;

-- ---------------- Admin switches ----------------
reset role;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
set local role authenticated;
select pg_temp.expect_error($$select admin_set_access_features('{"review":"free","explanations":"maybe","topics":"free","retake":"free","bank":"free"}')$$, 'BAD_VALUE');
select pg_temp.expect_error($$select admin_set_access_features('{"review":"free"}')$$, 'BAD_VALUE');
select admin_set_access_features('{"review":"free","explanations":"premium","topics":"free","retake":"premium","bank":"premium","extra":"x"}');
reset role;
select 'switches saved without extras' as check,
       value = '{"review":"free","explanations":"premium","topics":"free","retake":"premium","bank":"premium"}'::jsonb as pass
  from app_settings where key = 'access_features';
select 'switch change audited' as check, count(*) = 1 as pass from admin_audit_log where action = 'settings.access_features';

-- free student now gets the review and topics, still no explanations or retake
select pg_temp.act_as('00000000-0000-0000-0000-00000000000f');
set local role authenticated;
select get_attempt_review(:'fa') as fr2 \gset
select 'free+review: questions shown' as check, jsonb_array_length((:'fr2')::jsonb -> 'questions') = 3 as pass;
select 'free+review: explanations stripped' as check,
       not exists (select 1 from jsonb_array_elements((:'fr2')::jsonb -> 'questions') q where q -> 'explanation' <> 'null'::jsonb) as pass;
select 'free+review: question order kept' as check,
       ((:'fr2')::jsonb -> 'questions' -> 0 ->> 'position')::int = 1 and ((:'fr2')::jsonb -> 'questions' -> 2 ->> 'position')::int = 3 as pass;
select 'free+review: topics shown' as check, (:'fr2')::jsonb -> 'attempt' -> 'result_summary' -> 'by_topic' is not null as pass;
select 'free+review: locks reported' as check, (:'fr2')::jsonb -> 'locked' = '{"review":false,"explanations":true,"topics":false}'::jsonb as pass;
select pg_temp.expect_error($$select start_attempt('20000000-0000-0000-0000-000000000001')$$, 'RETAKE_LOCKED');

rollback;
