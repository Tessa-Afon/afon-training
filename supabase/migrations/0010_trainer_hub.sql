-- Trainer hub (Sprint 3 of the Afon build plan, 30 Dec 2026). One file for
-- the whole sprint, pasted into the Supabase SQL editor once. Safe to run
-- twice. Needs 0006 (trainers) and 0009 (customers and attendance) first.
--
-- - trainer_documents: DBS, insurance, qualifications, the signed
--   agreement, each with an expiry date and who checked it.
-- - trainer_courses: which courses each trainer is signed off to deliver
--   (this is what opens a course pack to them).
-- - course_packs + course_pack_files: one pack per course on the course
--   list (lib/catalogue.ts): slides, trainer notes, handouts, sources,
--   with a version, who approved it and when it's next due for review.
--   Older files are kept when replaced.
-- - trainer_claims: a trainer's claim for a course they delivered, worked
--   out from VERIFIED attendees and their share (Peter, 23 Dec 2026).
-- Files live in a private Supabase Storage bucket, "afon-files"; the site
-- hands out short-lived links, never public ones.

alter table public.trainers
  add column if not exists share_open numeric(5, 2) not null default 60 check (share_open between 0 and 100),
  add column if not exists share_inhouse numeric(5, 2) not null default 70 check (share_inhouse between 0 and 100);

create table if not exists public.trainer_documents (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainers (id) on delete cascade,
  kind text not null check (kind in ('dbs', 'insurance', 'qualification', 'agreement', 'right_to_work', 'other')),
  title text not null default '',
  file_path text not null,
  file_name text not null,
  size_bytes bigint not null default 0,
  expires_on date,
  checked_by text not null default '',
  checked_at timestamptz,
  uploaded_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists trainer_documents_trainer_idx on public.trainer_documents (trainer_id);

create table if not exists public.trainer_courses (
  trainer_id uuid not null references public.trainers (id) on delete cascade,
  course_key text not null,
  signed_off_by text not null default '',
  signed_off_at timestamptz not null default now(),
  primary key (trainer_id, course_key)
);

create table if not exists public.course_packs (
  course_key text primary key,
  status text not null default 'draft' check (status in ('draft', 'in_review', 'approved')),
  version text not null default '0.1',
  owner text not null default '',
  approved_by text not null default '',
  approved_at timestamptz,
  review_due date,
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.course_pack_files (
  id uuid primary key default gen_random_uuid(),
  course_key text not null,
  kind text not null check (kind in ('outline', 'slides', 'trainer_notes', 'handout', 'source', 'assessment', 'other')),
  title text not null default '',
  file_path text not null default '',
  file_name text not null default '',
  size_bytes bigint not null default 0,
  -- A reference with no file (e.g. a guidance page) has only a link.
  source_url text not null default '',
  notes text not null default '',
  uploaded_by text not null default '',
  created_at timestamptz not null default now(),
  -- Set when a newer file replaces this one; old versions are kept.
  replaced_at timestamptz
);
create index if not exists course_pack_files_course_idx on public.course_pack_files (course_key);

create table if not exists public.trainer_claims (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainers (id) on delete cascade,
  course_slug text not null,
  course_date date not null,
  course_title text not null,
  kind text not null check (kind in ('open', 'inhouse')),
  attendees integer not null default 0,
  fees numeric(10, 2) not null default 0,
  share_percent numeric(5, 2) not null,
  amount numeric(10, 2) not null,
  status text not null default 'claimed' check (status in ('claimed', 'approved', 'paid', 'rejected')),
  claimed_by text not null default '',
  claimed_at timestamptz not null default now(),
  approved_by text not null default '',
  approved_at timestamptz,
  paid_at timestamptz,
  trainer_invoice_ref text not null default '',
  notes text not null default '',
  unique (trainer_id, course_slug, course_date)
);

alter table public.trainer_documents enable row level security;
alter table public.trainer_courses enable row level security;
alter table public.course_packs enable row level security;
alter table public.course_pack_files enable row level security;
alter table public.trainer_claims enable row level security;
revoke all on public.trainer_documents, public.trainer_courses, public.course_packs, public.course_pack_files, public.trainer_claims from anon, authenticated;

-- The private bucket for documents and course packs (50 MB a file, the
-- Supabase free-plan limit). Skipped where there's no Storage (local tests).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('afon-files', 'afon-files', false, 52428800)
    on conflict (id) do nothing;
  end if;
end $$;
