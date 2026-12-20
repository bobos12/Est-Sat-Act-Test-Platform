-- Plans on sale: Monthly, 3 Months (highlighted), Yearly. The Week Pass is withdrawn, and the
-- Season Pass waits until the official sitting dates are entered. Past payments are unaffected.
update public.plans set is_active = false, is_featured = false where code in ('week', 'season');
update public.plans set is_active = true, is_featured = true, sort_order = 2, description = 'Full access for 3 months' where code = 'quarterly';
