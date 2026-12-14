-- Free mocks: re-runs that migration on seeded exams. Run after supabase_stubs.sql + migrations
-- (run.sh does). Everything is rolled back.
\set ON_ERROR_STOP 1
begin;

-- ---------------- Free mocks ----------------
insert into exams (subject_id, slug, title, access, duration_minutes, kind, sort_order)
select s.id, x.slug, x.title, x.access::access_level, 60, x.kind::exam_kind, x.ord
  from (values
    ('est1-math', 'est-1-math-diagnostic', 'EST I Math Diagnostic', 'free', 'practice', -1),
    ('est1-math', 'math-sample', 'EST I Math Sample', 'free', 'full_mock', 5),
    ('est1-math', 'form-u', 'Form U', 'free', 'full_mock', 1),
    ('est1-math', 'fa-practice-1', 'Foundational Algebra Practice 1', 'free', 'practice', 2),
    ('est1-math', 'form-v', 'Form V', 'premium', 'full_mock', 3),
    ('est1-literacy', 'literacy-sample-b', 'Literacy Sample B', 'free', 'full_mock', 4),
    ('est1-literacy', 'literacy-sample-a', 'Literacy Sample A', 'free', 'full_mock', 2),
    ('est1-literacy', 'literacy-may-2026', 'Literacy May 2026', 'free', 'full_mock', 1),
    ('sat-math', 'sat-practice-test-4-math', 'SAT Practice Test 4: Math', 'premium', 'full_mock', 209),
    ('sat-math', 'sat-practice-test-5-math', 'SAT Practice Test 5: Math', 'premium', 'full_mock', 211),
    ('sat-english', 'sat-english-free-extra', 'Some free R&W set', 'free', 'practice', 1)
  ) x(subject, slug, title, access, kind, ord)
  join subjects s on s.code = x.subject;

\i migrations/20261214000003_free_mocks.sql

select 'mocks: EST math keeps the sample' as check,
       string_agg(slug || '=' || access, ',' order by slug) =
       'est-1-math-diagnostic=free,fa-practice-1=premium,form-u=premium,form-v=premium,math-sample=free' as pass
  from exams e join subjects s on s.id = e.subject_id where s.code = 'est1-math';
select 'mocks: literacy keeps the first sample' as check,
       string_agg(slug || '=' || access, ',' order by slug) =
       'literacy-may-2026=premium,literacy-sample-a=free,literacy-sample-b=premium' as pass
  from exams e join subjects s on s.id = e.subject_id where s.code = 'est1-literacy';
select 'mocks: SAT test 4 made free' as check,
       string_agg(slug || '=' || access, ',' order by slug) =
       'sat-practice-test-4-math=free,sat-practice-test-5-math=premium' as pass
  from exams e join subjects s on s.id = e.subject_id where s.code = 'sat-math';
select 'mocks: track without keeper untouched' as check, access = 'free' as pass
  from exams where slug = 'sat-english-free-extra';
select 'mocks: audited' as check, count(*) = 3 as pass from admin_audit_log where action = 'exam.free_mock';
select 'mocks: helper dropped' as check, to_regprocedure('private.set_free_mock(text, uuid)') is null as pass;

rollback;
