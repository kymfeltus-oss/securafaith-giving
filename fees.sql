-- Add fee + net columns to donations if they don't exist
alter table donations
add column if not exists platform_fee_amount numeric(12,2),
add column if not exists net_amount numeric(12,2);

-- Table for your platform-level revenue tracking
create table if not exists platform_fees (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid references donations(id) on delete cascade,
  organization_id uuid references organizations(id) on delete cascade,
  gross_amount numeric(12,2) not null,
  fee_amount numeric(12,2) not null,
  net_amount numeric(12,2) not null,
  created_at timestamp with time zone default now()
);

alter table platform_fees enable row level security;
