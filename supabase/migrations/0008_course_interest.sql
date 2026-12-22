-- Course list in the admin (22 Dec 2026). Two tables, safe to run twice.
--
-- course_interest: every "Register your interest" form from the website
-- (/register-interest), also still sent to Netlify Forms as before.
-- course_date_requests: dates Chris asks for from Admin → Course list →
-- Add dates. They don't appear on the website by themselves yet: course
-- dates still live in lib/courses.ts, so a request is put on the site by
-- asking Claude to "add the requested dates".

create table if not exists public.course_interest (
  id uuid primary key default gen_random_uuid(),
  course_slug text not null default '',
  course_title text not null default '',
  name text not null default '',
  email text not null default '',
  organisation text not null default '',
  area text not null default '',
  places integer,
  format text not null default '',
  notes text not null default '',
  keep_informed boolean not null default false,
  status text not null default 'new' check (status in ('new', 'told', 'booked', 'closed')),
  created_at timestamptz not null default now()
);
create index if not exists course_interest_slug_idx on public.course_interest (course_slug, created_at);

create table if not exists public.course_date_requests (
  id uuid primary key default gen_random_uuid(),
  course_slug text not null,
  course_title text not null default '',
  course_date date not null,
  start_time text not null default '',
  end_time text not null default '',
  delivery text not null default '',
  trainer text not null default '',
  price integer,
  max_attendees integer,
  notes text not null default '',
  status text not null default 'requested' check (status in ('requested', 'on_site', 'withdrawn')),
  requested_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists course_date_requests_slug_idx on public.course_date_requests (course_slug, course_date);

alter table public.course_interest enable row level security;
alter table public.course_date_requests enable row level security;
revoke all on public.course_interest, public.course_date_requests from anon, authenticated;
