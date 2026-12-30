-- Customers, attendance, certificates and feedback (Sprint 2 of the Afon
-- build plan, 30 Dec 2026). One file for the whole sprint, so it's pasted
-- into the Supabase SQL editor once. Safe to run twice.
--
-- - organisations: every practice, hub, home or employer Afon has dealt
--   with, brought in from bookings, bespoke courses and outreach contacts
--   who were interested or booked.
-- - people: bookers and attendees, each linked to an organisation.
-- - attendance: one row per person per course date. "Booked" until the
--   trainer ticks the register; only rows Chris has VERIFIED (against the
--   Teams attendance report or the signed register) count for
--   certificates and for the trainer's share of the fees.
-- - feedback: one form per attendance, answered from a private link.
-- Same lock-down as the other tables: row-level security on, no policies,
-- only the site's server can read or write.

create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  -- Lower-case name with punctuation removed, used to match bookings.
  key text not null unique,
  name text not null,
  sector text not null default 'other',
  org_code text not null default '',
  email text not null default '',
  phone text not null default '',
  website text not null default '',
  address text not null default '',
  town text not null default '',
  postcode text not null default '',
  nation text not null default '',
  nhs_area text not null default '',
  training_hub text not null default '',
  notes text not null default '',
  outreach_contact_id uuid references public.outreach_contacts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists organisations_org_code_idx on public.organisations (org_code) where org_code <> '';

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  -- The email in lower case, or "<organisation id>|<name>" when there's none.
  key text not null unique,
  organisation_id uuid references public.organisations (id) on delete set null,
  name text not null,
  email text not null default '',
  job_title text not null default '',
  phone text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists people_organisation_idx on public.people (organisation_id);

alter table public.bookings add column if not exists organisation_id uuid references public.organisations (id) on delete set null;
alter table public.bespoke_courses add column if not exists organisation_id uuid references public.organisations (id) on delete set null;

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  booking_id uuid references public.bookings (id) on delete set null,
  bespoke_id uuid references public.bespoke_courses (id) on delete set null,
  -- Public courses use the course slug; bespoke ones "bespoke:<id>".
  course_slug text not null,
  course_title text not null,
  course_date date not null,
  trainer text not null default '',
  status text not null default 'booked' check (status in ('booked', 'attended', 'absent')),
  marked_by text not null default '',
  marked_at timestamptz,
  verified_by text not null default '',
  verified_at timestamptz,
  verified_how text not null default '',
  certificate_ref text unique,
  certificate_issued_at timestamptz,
  certificate_emailed_at timestamptz,
  feedback_token text unique,
  feedback_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (person_id, course_slug, course_date)
);
create index if not exists attendance_course_idx on public.attendance (course_slug, course_date);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  attendance_id uuid not null unique references public.attendance (id) on delete cascade,
  course_slug text not null,
  course_date date not null,
  trainer text not null default '',
  overall smallint check (overall between 1 and 5),
  trainer_score smallint check (trainer_score between 1 and 5),
  content_score smallint check (content_score between 1 and 5),
  would_recommend boolean,
  comments text not null default '',
  submitted_at timestamptz not null default now()
);
create index if not exists feedback_course_idx on public.feedback (course_slug, course_date);

alter table public.organisations enable row level security;
alter table public.people enable row level security;
alter table public.attendance enable row level security;
alter table public.feedback enable row level security;
revoke all on public.organisations, public.people, public.attendance, public.feedback from anon, authenticated;
