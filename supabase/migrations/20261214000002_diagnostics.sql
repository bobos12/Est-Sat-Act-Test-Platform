-- =====================================================================
-- Free diagnostics: one short test per track (EST I Math, EST I Literacy,
-- SAT Math, SAT Reading and Writing), built from questions already in the
-- database. Each is free, about 15 questions, and listed first in its subject.
--
-- How questions are picked (deterministic, so a re-run picks the same set):
-- - approved questions with a valid answer (one correct option, or accepted
--   answers for typed responses)
-- - grouped into units: a passage with its questions, or a single question
-- - units are spread round-robin across topics; within a topic they rotate
--   medium, easy, hard, and units already in a free exam come last
-- - up to 5 questions per passage, so Literacy gets 3 passages, not 15
-- A subject with fewer than 10 usable questions gets no diagnostic (it is
-- removed again, with a notice). An existing slug is left untouched.
-- =====================================================================

create or replace function private.build_diagnostic(p_subject text, p_slug text, p_title text, p_target int default 15)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  s public.subjects;
  ex_id uuid;
  sec_id uuid;
  unit_row record;
  pick record;
  total int := 0;
  take int;
  minutes int;
begin
  select * into s from public.subjects where code = p_subject;
  if not found then
    raise notice 'diagnostic %: subject % not found, skipped', p_slug, p_subject;
    return null;
  end if;
  select id into ex_id from public.exams where slug = p_slug;
  if found then
    return ex_id;
  end if;

  insert into public.exams (subject_id, slug, title, description, kind, access, status, duration_minutes, origin, sort_order)
  values (s.id, p_slug, p_title,
          'A short diagnostic across every ' || s.name || ' topic. Free with an account: you get your estimated score out of 800 and how many you got right.',
          'practice', 'free', 'draft', 30, 'manual',
          coalesce((select min(sort_order) from public.exams where subject_id = s.id), 0) - 1)
  returning id into ex_id;
  insert into public.exam_sections (exam_id, position, title) values (ex_id, 1, 'Diagnostic') returning id into sec_id;

  for unit_row in
    with pool as (
      select q.id, coalesce(q.stimulus_id, q.id) as unit, coalesce(q.topic_id, q.skill_id) as topic,
             case q.difficulty when 'medium' then 0 when 'easy' then 1 else 2 end as d,
             exists (select 1 from public.exam_questions eq join public.exams e on e.id = eq.exam_id
                      where eq.question_id = q.id and e.access = 'free' and e.id <> ex_id) as in_free
        from public.questions q
       where q.subject_id = s.id
         and q.status = 'approved'
         and case when q.answer_format = 'spr' then cardinality(q.accepted_answers) > 0
                  else (select count(*) filter (where o.is_correct) = 1 and count(*) >= 2
                          from public.question_options o where o.question_id = q.id) end
    ),
    units as (
      select unit, mode() within group (order by topic) as topic, bool_or(in_free) as in_free, min(d) as d
        from pool group by unit
    ),
    rotated as (   -- k: 1st medium, 1st easy, 1st hard, 2nd medium, ... within a topic
      select un.*, row_number() over (partition by un.topic, un.in_free, un.d order by md5(un.unit::text)) as k
        from units un
    )
    select r.unit
      from rotated r left join public.topics t on t.id = r.topic
     order by row_number() over (partition by r.topic order by r.in_free, r.k, r.d),
              t.sort_order nulls last, md5(r.unit::text)
  loop
    exit when total >= p_target;
    take := least(5, p_target - total);
    for pick in
      select pq.id
        from public.questions pq
       where coalesce(pq.stimulus_id, pq.id) = unit_row.unit
         and pq.subject_id = s.id
         and pq.status = 'approved'
         and case when pq.answer_format = 'spr' then cardinality(pq.accepted_answers) > 0
                  else (select count(*) filter (where o.is_correct) = 1 and count(*) >= 2
                          from public.question_options o where o.question_id = pq.id) end
       order by pq.stimulus_marker nulls last, pq.source_question_number nulls last, pq.id
       limit take
    loop
      total := total + 1;
      insert into public.exam_questions (exam_id, section_id, question_id, position) values (ex_id, sec_id, pick.id, total);
    end loop;
  end loop;

  -- Time in proportion to the official paper, rounded up to 5 minutes.
  minutes := greatest(10, ceil(coalesce(s.official_duration_minutes, 60)::numeric * greatest(total, 1)
                               / greatest(coalesce(s.official_question_count, 50), 1) / 5) * 5);
  update public.exams set duration_minutes = minutes where id = ex_id;

  if total < 10 then
    raise notice 'diagnostic %: only % usable questions, not created', p_slug, total;
    delete from public.exams where id = ex_id;
    return null;
  end if;
  update public.exams set status = 'published' where id = ex_id;
  return ex_id;
end $$;
revoke execute on function private.build_diagnostic(text, text, text, int) from public, anon, authenticated;

select private.build_diagnostic('est1-math', 'est-1-math-diagnostic', 'EST I Math Diagnostic');
select private.build_diagnostic('est1-literacy', 'est-1-literacy-diagnostic', 'EST I Literacy Diagnostic');
select private.build_diagnostic('sat-math', 'sat-math-diagnostic', 'SAT Math Diagnostic');
select private.build_diagnostic('sat-english', 'sat-reading-and-writing-diagnostic', 'SAT Reading and Writing Diagnostic');
