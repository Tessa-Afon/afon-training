-- Trainers list, as Chris asked (3 Dec 2026). Names added on the admin
-- Trainers page by owner or admin, offered in the Trainer dropdown on
-- bespoke bookings. A name on the list doesn't give a sign-in. Safe to run
-- twice; safe on the live project before the page goes live (it only adds
-- an empty table).

create table if not exists public.trainers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  email text not null default '',
  phone text not null default '',
  notes text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.trainers enable row level security;
revoke all on public.trainers from anon, authenticated;
