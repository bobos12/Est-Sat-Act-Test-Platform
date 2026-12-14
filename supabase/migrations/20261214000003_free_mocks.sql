-- One free full mock per track; every other exam in that track becomes premium.
-- Diagnostics stay free. Keepers: EST I Math "Math Sample", the first EST I
-- Literacy "Sample", SAT Practice Test 4 (both sections). A track whose keeper
-- is not found is left exactly as it is (notice), so nothing is locked by
-- accident. Admins can still change any exam on /admin/exams afterwards.

create or replace function private.set_free_mock(p_subject text, p_keeper uuid)
returns int language plpgsql as $$
declare
  sid uuid;
  n int;
begin
  select id into sid from public.subjects where code = p_subject;
  if sid is null then
    raise notice 'free mocks: subject % not found, skipped', p_subject;
    return 0;
  end if;
  if p_keeper is null then
    raise notice 'free mocks: no keeper in %, left unchanged', p_subject;
    return 0;
  end if;

  update public.exams set access = 'free' where id = p_keeper and access <> 'free';

  update public.exams set access = 'premium'
   where subject_id = sid and access = 'free' and id <> p_keeper
     and slug not like '%-diagnostic';
  get diagnostics n = row_count;

  perform public.write_audit('exam.free_mock', 'exam', p_keeper::text,
    jsonb_build_object('subject', p_subject, 'made_premium', n));
  raise notice 'free mocks: % keeps %, % exam(s) made premium',
    p_subject, (select slug from public.exams where id = p_keeper), n;
  return n;
end $$;

select private.set_free_mock('est1-math', (
  select e.id from public.exams e join public.subjects s on s.id = e.subject_id
   where s.code = 'est1-math' and e.title ilike '%math sample%'
   order by e.sort_order, e.created_at limit 1));

select private.set_free_mock('est1-literacy', (
  select e.id from public.exams e join public.subjects s on s.id = e.subject_id
   where s.code = 'est1-literacy' and e.title ilike '%sample%'
     and e.slug not like '%-diagnostic'
   order by e.sort_order, e.created_at limit 1));

select private.set_free_mock('sat-math',
  (select id from public.exams where slug = 'sat-practice-test-4-math'));

select private.set_free_mock('sat-english',
  (select id from public.exams where slug = 'sat-practice-test-4-reading-and-writing'));

drop function private.set_free_mock(text, uuid);
