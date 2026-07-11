-- Run this once in your Supabase project's SQL editor.
-- Tracks how many generations each paid Stripe Checkout Session has used.

create table if not exists credit_ledger (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text unique not null,
  credits_granted int not null default 0,
  credits_used int not null default 0,
  email text,
  pack text,
  amount_total int,
  created_at timestamptz not null default now()
);

create index if not exists credit_ledger_session_idx on credit_ledger (stripe_session_id);

-- Row Level Security: this table is only ever touched by the server using
-- the service role key, so keep RLS on with no public policies attached.
alter table credit_ledger enable row level security;
