create table if not exists recurring_giving (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  person_id uuid references people(id),
  fund_id uuid not null references funds(id),
  amount numeric(12,2) not null,
  interval text not null check (interval in ('weekly','biweekly','monthly')),
  next_charge_date date not null,
  payment_method_id text not null,
  active boolean not null default true,
  last_run_at timestamp with time zone,
  created_at timestamp with time zone default now()
);

alter table recurring_giving enable row level security;
