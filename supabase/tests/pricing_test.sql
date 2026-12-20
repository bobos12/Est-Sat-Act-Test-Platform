-- Pricing: plan lengths (days / months / until the next sitting), sales, seeded plans.
-- Run after supabase_stubs.sql + migrations (run.sh does). Everything is rolled back.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local', '{"full_name":"Admin"}'),
  ('00000000-0000-0000-0000-00000000000f', 'free@test.local', '{}');
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';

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

-- Cairo midnight at the end of a day, as an instant
create or replace function pg_temp.end_of(d date) returns timestamptz language sql as $$
  select ((d + 1)::timestamp at time zone 'Africa/Cairo')
$$;

-- ---------------- Seeded plans ----------------
select 'plans: week pass is 7 days, withdrawn' as check, period = 'days' and period_days = 7 and not is_active and price_cents = 17500 as pass
  from plans where code = 'week';
select 'plans: season pass waits, until sitting' as check, period = 'sitting' and not is_active and price_cents = 100000 as pass
  from plans where code = 'season';
select 'plans: 3 months on sale and highlighted' as check, is_active and is_featured as pass from plans where code = 'quarterly';
select 'plans: order monthly, 3 months, yearly' as check,
       string_agg(code, ',' order by sort_order) = 'monthly,quarterly,yearly' as pass
  from plans where is_active;

-- The rest covers every plan type, so open the passes and hide the 3 months.
update plans set is_active = code <> 'quarterly';

-- ---------------- Lengths ----------------
select 'length: days' as check,
       plan_period_end(p, '2026-12-14 10:00+00') = '2026-12-21 10:00+00' as pass from plans p where code = 'week';
select 'length: months' as check,
       plan_period_end(p, '2026-12-14 10:00+00') = '2027-01-14 10:00+00' as pass from plans p where code = 'monthly';
select 'length: season with no sitting is null' as check,
       plan_period_end(p, now()) is null as pass from plans p where code = 'season';

insert into exam_sittings (name, track, sits_on) values
  ('EST soon', 'EST', current_date + 10),
  ('EST next', 'EST', current_date + 40),
  ('SAT next', 'SAT', current_date + 70);
select 'length: season skips a sitting under 14 days away' as check,
       plan_period_end(p, now()) = pg_temp.end_of(current_date + 40) as pass from plans p where code = 'season';
update plans set sitting_track = 'SAT' where code = 'season';
select 'length: season filtered by track' as check,
       plan_period_end(p, now()) = pg_temp.end_of(current_date + 70) as pass from plans p where code = 'season';
update plans set sitting_track = null where code = 'season';
select 'length: season stacks after current access' as check,
       plan_period_end(p, now() + interval '35 days') = pg_temp.end_of(current_date + 70) as pass from plans p where code = 'season';

-- ---------------- Sales ----------------
select pg_temp.expect_error($$update plans set sale_price_cents = 50000, sale_ends_at = now() + interval '1 day' where code = 'monthly'$$, 'plans_sale');
select pg_temp.expect_error($$update plans set sale_price_cents = 30000 where code = 'monthly'$$, 'plans_sale');
update plans set sale_price_cents = 30000, sale_ends_at = now() + interval '2 days' where code = 'monthly';
select 'sale: running sale is the price' as check, plan_price(p) = 30000 as pass from plans p where code = 'monthly';
update plans set sale_ends_at = now() - interval '1 second' where code = 'monthly';
select 'sale: ended sale is ignored' as check, plan_price(p) = 40000 as pass from plans p where code = 'monthly';
update plans set sale_ends_at = now() + interval '2 days' where code = 'monthly';

-- ---------------- Quote and payment as a student ----------------
select pg_temp.act_as('00000000-0000-0000-0000-00000000000f');
set local role authenticated;
select 'sittings: readable by students' as check, count(*) = 3 as pass from exam_sittings;
select pg_temp.expect_error($$insert into exam_sittings (name, sits_on) values ('Fake', current_date + 30)$$, 'row-level security');
select pg_temp.expect_error($$select plan_period_end(p, now()) from plans p$$, 'permission denied');

select quote_plan('monthly') as qm \gset
select 'quote: sale price charged' as check, ((:'qm')::jsonb ->> 'total_cents')::int = 30000 as pass;
select 'quote: bad code still checked' as check, quote_plan('monthly', 'NOPE') ->> 'error' = 'CODE_INVALID' as pass;
select quote_plan('season') as qs \gset
select 'quote: season ends at the sitting' as check,
       ((:'qs')::jsonb ->> 'access_until')::timestamptz = pg_temp.end_of(current_date + 40) as pass;
select 'quote: season price' as check, ((:'qs')::jsonb ->> 'total_cents')::int = 100000 as pass;
select 'quote: hidden plan not sold' as check, quote_plan('quarterly') ->> 'error' = 'PLAN_NOT_FOUND' as pass;
reset role;

delete from exam_sittings where name <> 'EST soon';
select pg_temp.act_as('00000000-0000-0000-0000-00000000000f');
set local role authenticated;
select 'quote: season without sitting refused' as check, quote_plan('season') ->> 'error' = 'NO_SITTING' as pass;
reset role;
insert into exam_sittings (name, track, sits_on) values ('EST next', 'EST', current_date + 40);

-- Payment for the season pass, approved: access ends at the sitting.
insert into payments (id, user_id, plan_id, provider, merchant_reference, amount_cents, currency, status)
select '40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000f', id, 'instapay', 'MAN-TEST1', 100000, 'EGP', 'pending'
  from plans where code = 'season';
select apply_payment_success('40000000-0000-0000-0000-000000000001', 'MAN-TEST1', 100000, 'EGP', '{}') is not null as paid;
select 'payment: season access ends at the sitting' as check,
       current_period_end = pg_temp.end_of(current_date + 40) as pass
  from subscriptions where user_id = '00000000-0000-0000-0000-00000000000f';

-- A week pass bought on top starts when the season ends.
insert into payments (id, user_id, plan_id, provider, merchant_reference, amount_cents, currency, status)
select '40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000f', id, 'instapay', 'MAN-TEST2', 17500, 'EGP', 'pending'
  from plans where code = 'week';
select apply_payment_success('40000000-0000-0000-0000-000000000002', 'MAN-TEST2', 17500, 'EGP', '{}') is not null as paid;
select 'payment: week pass stacks after the season' as check,
       max(current_period_end) = pg_temp.end_of(current_date + 40) + interval '7 days' as pass
  from subscriptions where user_id = '00000000-0000-0000-0000-00000000000f';

rollback;
