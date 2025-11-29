create table if not exists donor_payment_methods (
  id uuid primary key default gen_random_uuid(),
  person_id uuid references people(id) on delete cascade,
  moov_payment_method_id text not null,
  brand text,
  last4 text,
  method_type text, -- "card" or "ach"
  is_default boolean default false,
  created_at timestamp with time zone default now()
);

alter table donor_payment_methods
add column if not exists bank_name text,
add column if not exists account_type text;
