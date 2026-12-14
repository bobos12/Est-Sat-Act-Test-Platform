-- Pricing restructure.
--  * Plans last a number of days, a number of months, or until the next exam
--    sitting (Season Pass). Admins enter the sitting dates (exam_sittings).
--  * A plan can be on a real sale: a sale price with an end time. Nothing is
--    crossed out unless a sale is running.
--  * is_featured replaces the hard-coded "Most popular" flag.
--  * Week Pass and Season Pass are added; the 3-month plan is hidden (kept for
--    its past payments).

create table public.exam_sittings (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 3 and 80),   -- e.g. "EST January 2027"
  track text check (track in ('EST', 'SAT', 'ACT')),                -- null: any track
  sits_on date not null,
  created_at timestamptz not null default now()
);
create index exam_sittings_date_idx on public.exam_sittings (sits_on);
alter table public.exam_sittings enable row level security;
create policy exam_sittings_read on public.exam_sittings for select using (true);
create policy exam_sittings_admin on public.exam_sittings for all using (public.is_admin()) with check (public.is_admin());
grant select on public.exam_sittings to anon, authenticated;

alter table public.plans
  add column period text not null default 'months' check (period in ('days', 'months', 'sitting')),
  add column period_days int check (period_days between 1 and 365),
  add column sitting_track text check (sitting_track in ('EST', 'SAT', 'ACT')),
  add column is_featured boolean not null default false,
  add column sale_price_cents int check (sale_price_cents >= 0),
  add column sale_ends_at timestamptz,
  add constraint plans_period_days check (period <> 'days' or period_days is not null),
  add constraint plans_sale check (
    sale_price_cents is null or (sale_ends_at is not null and sale_price_cents < price_cents));

-- A Season Pass never ends sooner than this after access starts.
create or replace function private.season_min_days() returns int language sql immutable as $$ select 14 $$;

-- When access bought on this plan ends, if it starts at p_start. Null: a Season
-- Pass with no sitting far enough ahead (it can't be bought then).
create or replace function public.plan_period_end(p_plan public.plans, p_start timestamptz)
returns timestamptz language sql stable security definer set search_path = public as $$
  select case p_plan.period
    when 'days' then p_start + make_interval(days => p_plan.period_days)
    when 'months' then p_start + make_interval(months => p_plan.interval_months)
    else (select ((s.sits_on + 1)::timestamp at time zone 'Africa/Cairo')
            from public.exam_sittings s
           where s.sits_on >= ((p_start at time zone 'Africa/Cairo')::date + private.season_min_days())
             and (p_plan.sitting_track is null or s.track is null or s.track = p_plan.sitting_track)
           order by s.sits_on limit 1)
  end;
$$;

-- The price charged right now: the sale price while a sale runs.
create or replace function public.plan_price(p_plan public.plans)
returns int language sql stable as $$
  select case when p_plan.sale_price_cents is not null and p_plan.sale_ends_at > now()
              then p_plan.sale_price_cents else p_plan.price_cents end;
$$;

-- Access already paid for or granted runs until here (now if none).
create or replace function private.access_end(p_user uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select greatest(now(), coalesce(max(current_period_end), now()))
    from public.subscriptions where user_id = p_user and status = 'active';
$$;

-- Price after a code, or an error code the UI turns into a message. Also says
-- until when the access would run for the signed-in student.
create or replace function public.quote_plan(p_plan_code text, p_code text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  pl public.plans;
  dc public.discount_codes;
  price int;
  off int := 0;
  until_at timestamptz;
begin
  select * into pl from public.plans where code = p_plan_code and is_active;
  if not found then
    return jsonb_build_object('error', 'PLAN_NOT_FOUND');
  end if;
  until_at := public.plan_period_end(pl, private.access_end(auth.uid()));
  if until_at is null then
    return jsonb_build_object('error', 'NO_SITTING');
  end if;
  price := public.plan_price(pl);
  if coalesce(trim(p_code), '') <> '' then
    select * into dc from public.discount_codes where code = upper(trim(p_code));
    if not found or not dc.is_active then
      return jsonb_build_object('error', 'CODE_INVALID');
    end if;
    if dc.expires_at is not null and dc.expires_at < now() then
      return jsonb_build_object('error', 'CODE_EXPIRED');
    end if;
    if dc.max_uses is not null and dc.used_count >= dc.max_uses then
      return jsonb_build_object('error', 'CODE_USED_UP');
    end if;
    off := case when dc.kind = 'percent' then round(price * dc.value / 100.0) else dc.value end;
    off := least(off, price);
  end if;
  return jsonb_build_object(
    'plan_id', pl.id, 'plan_name', pl.name, 'currency', pl.currency,
    'subtotal_cents', price, 'discount_cents', off, 'total_cents', price - off,
    'code', case when off > 0 then upper(trim(p_code)) end,
    'access_until', until_at
  );
end $$;
revoke execute on function public.quote_plan(text, text) from public, anon;
grant execute on function public.quote_plan(text, text) to authenticated;

-- Same as before, except the access length comes from plan_period_end.
create or replace function public.apply_payment_success(
  p_payment uuid,
  p_provider_transaction_id text,
  p_amount_cents int,
  p_currency text,
  p_payload jsonb
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  pay public.payments;
  pl public.plans;
  start_at timestamptz;
  end_at timestamptz;
  sub_id uuid;
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then
    raise exception 'PAYMENT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if pay.status = 'succeeded' then
    return pay.subscription_id;                       -- duplicate webhook
  end if;
  -- Never trust a callback that disagrees with what we asked the provider to charge.
  if p_amount_cents <> pay.amount_cents or upper(p_currency) <> upper(pay.currency) then
    update public.payments
       set status = 'failed', failure_reason = format('Amount mismatch: expected %s %s, got %s %s',
             pay.amount_cents, pay.currency, p_amount_cents, p_currency),
           provider_transaction_id = p_provider_transaction_id, provider_payload = p_payload
     where id = pay.id;
    return null;
  end if;

  select * into pl from public.plans where id = pay.plan_id;
  if not found then
    raise exception 'PLAN_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Renewals extend from the end of current access, so paying early never loses days.
  start_at := private.access_end(pay.user_id);
  -- A Season Pass whose sitting was removed since the quote still gets its months.
  end_at := coalesce(public.plan_period_end(pl, start_at), start_at + make_interval(months => pl.interval_months));

  insert into public.subscriptions (user_id, plan_id, status, source, current_period_start, current_period_end)
  values (pay.user_id, pl.id, 'active', 'payment', start_at, end_at)
  returning id into sub_id;

  update public.payments
     set status = 'succeeded', paid_at = now(), subscription_id = sub_id,
         provider_transaction_id = p_provider_transaction_id, provider_payload = p_payload, failure_reason = null
   where id = pay.id;
  return sub_id;
end $$;
revoke execute on function public.apply_payment_success(uuid, text, int, text, jsonb) from public, anon, authenticated;
revoke execute on function public.plan_period_end(public.plans, timestamptz) from public, anon, authenticated;
revoke execute on function private.access_end(uuid) from public, anon, authenticated;

-- ---------------- Plans ----------------
insert into public.plans (code, name, description, price_cents, currency, interval_months, period, period_days, features, is_active, sort_order)
values ('week', 'Week Pass', 'Try everything for 7 days', 17500, 'EGP', 1, 'days', 7,
        '["Every EST, SAT and ACT exam", "Explanations for every answer", "Topic breakdown and question bank", "7 days of full access"]', true, 0)
on conflict (code) do nothing;

insert into public.plans (code, name, description, price_cents, currency, interval_months, period, is_featured, features, is_active, sort_order)
values ('season', 'Season Pass', 'Everything until your next exam sitting', 100000, 'EGP', 3, 'sitting', true,
        '["Every EST, SAT and ACT exam", "Explanations for every answer", "Topic breakdown and question bank", "Unlimited retakes", "Valid until your exam day"]', true, 2)
on conflict (code) do nothing;

update public.plans set sort_order = 1, description = 'Full access for one month' where code = 'monthly';
update public.plans set sort_order = 3, description = 'Full access for a whole year' where code = 'yearly';
update public.plans set is_active = false where code = 'quarterly';
