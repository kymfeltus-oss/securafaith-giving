-- Monthly Giving Totals
create or replace function monthly_giving_totals()
returns table (
  month text,
  total_amount numeric
)
language sql
as $$
  select 
    to_char(donated_at, 'YYYY-MM') as month,
    sum(amount) as total_amount
  from donations
  group by 1
  order by 1;
$$;

-- Fund Breakdown
create or replace function fund_breakdown_totals()
returns table (
  fund_name text,
  total_amount numeric
)
language sql
as $$
  select 
    funds.name as fund_name,
    sum(donations.amount) as total_amount
  from donations
  left join funds on donations.fund_id = funds.id
  group by 1
  order by total_amount desc;
$$;

-- Recurring Summary
create or replace function recurring_summary()
returns table (
  active_count int
)
language sql
as $$
  select count(*)::int as active_count
  from recurring_giving
  where active = true;
$$;
