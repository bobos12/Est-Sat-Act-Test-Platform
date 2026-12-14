-- Free diagnostics built from existing questions (private.build_diagnostic).
-- Run after supabase_stubs.sql + migrations (run.sh does). Everything is rolled back.
\set ON_ERROR_STOP 1
begin;

select 'empty database: no diagnostics created' as check, count(*) = 0 as pass from exams where slug like '%diagnostic';

-- ---------------- EST I Math: 4 topics x 6 questions, mixed difficulty ----------------
insert into questions (id, subject_id, topic_id, origin, status, difficulty, source_question_number, stem)
select ('11000000-0000-0000-0000-0000000000' || lpad((t.sort_order * 10 + n)::text, 2, '0'))::uuid, s.id, t.id, 'source', 'approved',
       (array['easy','medium','hard'])[1 + n % 3]::difficulty, n,
       jsonb_build_object('blocks', jsonb_build_array(jsonb_build_object('type','paragraph','text', t.name || ' ' || n)))
  from subjects s join topics t on t.subject_id = s.id and t.kind = 'topic', generate_series(1,6) n
 where s.code = 'est1-math';
insert into question_options (question_id, label, is_correct)
select q.id, l, l = 'B' from questions q, unnest(array['A','B','C','D']) l;
-- not usable: a draft, and one with no correct option
insert into questions (id, subject_id, topic_id, origin, status, stem)
select '11000000-0000-0000-0000-0000000000a1', s.id, t.id, 'manual', 'draft', '{"blocks":[]}'
  from subjects s join topics t on t.subject_id = s.id and t.name = 'Foundational Algebra' where s.code = 'est1-math';
insert into questions (id, subject_id, topic_id, origin, status, stem)
select '11000000-0000-0000-0000-0000000000a2', s.id, t.id, 'manual', 'approved', '{"blocks":[]}'
  from subjects s join topics t on t.subject_id = s.id and t.name = 'Foundational Algebra' where s.code = 'est1-math';
insert into question_options (question_id, label, is_correct)
select '11000000-0000-0000-0000-0000000000a2', l, false from unnest(array['A','B']) l;
-- an existing free mock holding the 6 Geometry questions, and a premium exam at sort_order 5
insert into exams (id, subject_id, slug, title, access, duration_minutes, sort_order, kind)
select '21000000-0000-0000-0000-000000000001', s.id, 'free-mock', 'Free mock', 'free', 75, 3, 'full_mock' from subjects s where s.code = 'est1-math';
insert into exam_sections (id, exam_id, position, title) values ('31000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 1, 'S');
insert into exam_questions (exam_id, section_id, question_id, position)
select '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', q.id, row_number() over (order by q.id)
  from questions q join topics t on t.id = q.topic_id where t.name = 'Geometry and Trigonometry';

select private.build_diagnostic('est1-math', 'test-math-diagnostic', 'Math Diagnostic') as math \gset
select 'math: 15 questions' as check, question_count = 15 as pass from exams where id = :'math';
select 'math: published, free, practice' as check, status = 'published' and access = 'free' and kind = 'practice' as pass from exams where id = :'math';
select 'math: listed first in subject' as check, sort_order = 2 as pass from exams where id = :'math';
select 'math: 25 minutes (75 min / 50 q x 15)' as check, duration_minutes = 25 as pass from exams where id = :'math';
select 'math: every topic covered' as check, count(distinct q.topic_id) = 4 as pass
  from exam_questions eq join questions q on q.id = eq.question_id where eq.exam_id = :'math';
select 'math: no more than 4 per topic' as check, max(c) <= 4 as pass
  from (select count(*) c from exam_questions eq join questions q on q.id = eq.question_id where eq.exam_id = :'math' group by q.topic_id) x;
select 'math: unusable questions skipped' as check, count(*) = 0 as pass
  from exam_questions where exam_id = :'math' and question_id in ('11000000-0000-0000-0000-0000000000a1', '11000000-0000-0000-0000-0000000000a2');
select 'math: mixed difficulty' as check, count(distinct q.difficulty) = 3 as pass
  from exam_questions eq join questions q on q.id = eq.question_id where eq.exam_id = :'math';
select 'math: free-mock questions used only for coverage' as check, count(*) <= 4 as pass
  from exam_questions eq join exam_questions f on f.question_id = eq.question_id and f.exam_id = '21000000-0000-0000-0000-000000000001'
 where eq.exam_id = :'math';
select 'math: positions 1..15' as check, array_agg(position order by position) = array(select generate_series(1,15)) as pass
  from exam_questions where exam_id = :'math';
select 'rerun keeps the same exam' as check, private.build_diagnostic('est1-math', 'test-math-diagnostic', 'x') = :'math' as pass;
select 'rerun adds nothing' as check, question_count = 15 as pass from exams where id = :'math';

-- ---------------- EST I Literacy: 4 passages x 8 questions ----------------
insert into stimuli (id, subject_id, kind, content, origin)
select ('12000000-0000-0000-0000-00000000000' || p)::uuid, s.id, 'passage', '{"blocks":[]}', 'source'
  from subjects s, generate_series(1,4) p where s.code = 'est1-literacy';
insert into questions (id, subject_id, stimulus_id, topic_id, origin, status, source_question_number, stem)
select ('13000000-0000-0000-0000-0000000000' || p || n)::uuid, s.id, ('12000000-0000-0000-0000-00000000000' || p)::uuid,
       (select id from topics where subject_id = s.id and kind = 'domain' order by sort_order offset p - 1 limit 1),
       'source', 'approved', p * 10 + n, '{"blocks":[]}'
  from subjects s, generate_series(1,4) p, generate_series(1,8) n where s.code = 'est1-literacy';
insert into question_options (question_id, label, is_correct)
select q.id, l, l = 'C' from questions q join subjects s on s.id = q.subject_id and s.code = 'est1-literacy', unnest(array['A','B','C','D']) l;

select private.build_diagnostic('est1-literacy', 'test-literacy-diagnostic', 'Literacy Diagnostic') as lit \gset
select 'literacy: 15 questions' as check, question_count = 15 as pass from exams where id = :'lit';
select 'literacy: 3 passages, at most 5 each' as check, count(*) = 3 and max(c) <= 5 as pass
  from (select q.stimulus_id, count(*) c from exam_questions eq join questions q on q.id = eq.question_id
         where eq.exam_id = :'lit' group by q.stimulus_id) x;
select 'literacy: passage questions in order' as check,
       bool_and(q.source_question_number > coalesce(prev, 0)) as pass
  from (select eq.question_id, lag(q2.source_question_number) over (partition by q2.stimulus_id order by eq.position) prev
          from exam_questions eq join questions q2 on q2.id = eq.question_id where eq.exam_id = :'lit') x
  join questions q on q.id = x.question_id;
select 'literacy: 20 minutes (90 min / 85 q x 15)' as check, duration_minutes = 20 as pass from exams where id = :'lit';

-- ---------------- Too few questions: nothing created ----------------
select 'sat math with no questions: skipped' as check, private.build_diagnostic('sat-math', 'test-sat-diagnostic', 'x') is null as pass;
select 'skipped exam removed' as check, count(*) = 0 as pass from exams where slug = 'test-sat-diagnostic';
select 'unknown subject: skipped' as check, private.build_diagnostic('nope', 'test-nope', 'x') is null as pass;

-- ---------------- Students can't call the builder ----------------
set local role authenticated;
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
select pg_temp.expect_error($$select private.build_diagnostic('est1-math', 'x', 'x')$$, 'permission denied');

rollback;
