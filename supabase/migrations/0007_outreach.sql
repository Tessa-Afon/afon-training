-- Outreach (21 Dec 2026; fields and stages 22 Dec 2026): Afon's own version of the Recept outreach in
-- ControlNow, run by Chris from the admin area (Admin → Outreach). Three
-- streams: training hubs, practices/PCNs/care providers, and trainers.
-- Each stream has numbered steps (invitation, follow-up) whose wording an
-- owner or admin approves; any edit withdraws the approval. Contacts move
-- through statuses; every email sent is logged; unsubscribes are kept
-- forever and checked before every send. Safe to run twice.

create table if not exists public.outreach_streams (
  id text primary key,
  name text not null,
  who text not null default '',
  footer_reason text not null default '',
  sort integer not null default 0
);

create table if not exists public.outreach_steps (
  id uuid primary key default gen_random_uuid(),
  stream_id text not null references public.outreach_streams(id),
  position integer not null,
  name text not null default '',
  subject text not null default '',
  body text not null default '',
  gap_days integer not null default 0 check (gap_days >= 0),
  -- 'company': only organisations that are companies, LLPs, public bodies or
  -- charities (email marketing rules); 'all': anyone on the stream.
  audience text not null default 'company' check (audience in ('all', 'company')),
  approved_at timestamptz,
  approved_by text,
  approved_hash text,
  updated_at timestamptz not null default now(),
  unique (stream_id, position)
);

-- One row per email address (or per organisation when there's no email
-- yet). Flexible across GP, dental, pharmacy, care and other healthcare;
-- the NHS and reference fields are optional and filled where known.
--
-- Stage (Peter, 22 Dec 2026: source first, check, then email):
--   sourced          imported from research, not checked; never emailed
--   email_confirmed  address checked against the organisation's own site or
--                    a current official list; the only stage that sends
--   phone            checked, but no confirmed email: call, text or WhatsApp
--   set_aside        closed, merged or couldn't be verified
--
-- Phone numbers are checked against TPS/CTPS when added (Data Soap). A
-- registered number is never stored; tps_checked_at drives the 28-day
-- re-check.
create table if not exists public.outreach_contacts (
  id uuid primary key default gen_random_uuid(),
  stream_id text not null references public.outreach_streams(id),
  sector text not null default 'other'
    check (sector in ('gp_practice', 'dental', 'pharmacy', 'care_home', 'home_care', 'pcn_federation', 'training_hub', 'health_board', 'other_healthcare', 'trainer', 'other')),
  organisation text not null default '',
  name text not null default '',
  job_title text not null default '',
  email text,
  email_type text not null default 'unknown'
    check (email_type in ('general', 'admin', 'manager', 'clinical', 'personal', 'unknown')),
  email_source text not null default '',
  email_confidence text not null default 'unknown'
    check (email_confidence in ('high', 'medium', 'low', 'unknown')),
  email_checked_on date,
  stage text not null default 'sourced'
    check (stage in ('sourced', 'email_confirmed', 'phone', 'set_aside')),
  confirmed_source text not null default '',
  confirmed_by text not null default '',
  confirmed_at timestamptz,
  phone text not null default '',
  mobile text not null default '',
  tps_checked_at timestamptz,
  website text not null default '',
  address text not null default '',
  town text not null default '',
  postcode text not null default '',
  nation text not null default ''
    check (nation in ('', 'England', 'Scotland', 'Wales', 'Northern Ireland')),
  area text not null default '',
  -- Optional NHS and reference fields.
  org_code text not null default '',
  code_type text not null default '',
  nhs_area text not null default '',
  sub_area text not null default '',
  cluster_pcn text not null default '',
  training_hub text not null default '',
  size integer,
  size_unit text not null default '',
  contract_type text not null default '',
  extra jsonb not null default '{}'::jsonb,
  legal_form text not null default 'unknown'
    check (legal_form in ('company', 'llp', 'public_body', 'charity', 'partnership', 'sole_trader', 'unknown')),
  status text not null default 'to_contact'
    check (status in ('to_contact', 'contacted', 'replied', 'interested', 'won', 'not_interested', 'bounced', 'unsubscribed')),
  notes text not null default '',
  source text not null default '',
  last_step integer not null default 0,
  last_sent_at timestamptz,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- In case an earlier draft of this file (21 Dec) was already run: bring
-- the contacts table up to date. Checks are added by the table above only.
alter table public.outreach_contacts add column if not exists sector text default 'other';
alter table public.outreach_contacts add column if not exists organisation text default '';
alter table public.outreach_contacts add column if not exists name text default '';
alter table public.outreach_contacts add column if not exists job_title text default '';
alter table public.outreach_contacts add column if not exists email text;
alter table public.outreach_contacts add column if not exists email_type text default 'unknown';
alter table public.outreach_contacts add column if not exists email_source text default '';
alter table public.outreach_contacts add column if not exists email_confidence text default 'unknown';
alter table public.outreach_contacts add column if not exists email_checked_on date;
alter table public.outreach_contacts add column if not exists stage text default 'sourced';
alter table public.outreach_contacts add column if not exists confirmed_source text default '';
alter table public.outreach_contacts add column if not exists confirmed_by text default '';
alter table public.outreach_contacts add column if not exists confirmed_at timestamptz;
alter table public.outreach_contacts add column if not exists phone text default '';
alter table public.outreach_contacts add column if not exists mobile text default '';
alter table public.outreach_contacts add column if not exists tps_checked_at timestamptz;
alter table public.outreach_contacts add column if not exists website text default '';
alter table public.outreach_contacts add column if not exists address text default '';
alter table public.outreach_contacts add column if not exists town text default '';
alter table public.outreach_contacts add column if not exists postcode text default '';
alter table public.outreach_contacts add column if not exists nation text default '';
alter table public.outreach_contacts add column if not exists area text default '';
alter table public.outreach_contacts add column if not exists org_code text default '';
alter table public.outreach_contacts add column if not exists code_type text default '';
alter table public.outreach_contacts add column if not exists nhs_area text default '';
alter table public.outreach_contacts add column if not exists sub_area text default '';
alter table public.outreach_contacts add column if not exists cluster_pcn text default '';
alter table public.outreach_contacts add column if not exists training_hub text default '';
alter table public.outreach_contacts add column if not exists size integer;
alter table public.outreach_contacts add column if not exists size_unit text default '';
alter table public.outreach_contacts add column if not exists contract_type text default '';
alter table public.outreach_contacts add column if not exists extra jsonb default '{}'::jsonb;
alter table public.outreach_contacts add column if not exists legal_form text default 'unknown';
alter table public.outreach_contacts add column if not exists status text default 'to_contact';
alter table public.outreach_contacts add column if not exists notes text default '';
alter table public.outreach_contacts add column if not exists source text default '';
alter table public.outreach_contacts add column if not exists last_step integer default 0;
alter table public.outreach_contacts add column if not exists last_sent_at timestamptz;
alter table public.outreach_contacts add column if not exists created_by text default '';
alter table public.outreach_contacts add column if not exists created_at timestamptz default now();
alter table public.outreach_contacts add column if not exists updated_at timestamptz default now();
alter table public.outreach_contacts alter column email drop not null;
drop index if exists public.outreach_contacts_stream_email_uidx;
create unique index if not exists outreach_contacts_stream_email_uidx
  on public.outreach_contacts (stream_id, lower(email)) where email is not null;
create index if not exists outreach_contacts_stream_code_idx on public.outreach_contacts (stream_id, org_code);

-- Calls, texts and WhatsApp messages Chris logs against a contact.
create table if not exists public.outreach_calls (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.outreach_contacts(id) on delete cascade,
  at timestamptz not null default now(),
  by_name text not null default '',
  kind text not null default 'call' check (kind in ('call', 'text', 'whatsapp', 'email', 'other')),
  outcome text not null default '',
  notes text not null default ''
);
create index if not exists outreach_calls_contact_idx on public.outreach_calls (contact_id, at);

create table if not exists public.outreach_sends (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.outreach_contacts(id) on delete cascade,
  step_id uuid references public.outreach_steps(id),
  email text not null,
  subject text not null default '',
  sent_at timestamptz not null default now(),
  sent_by text not null default '',
  ok boolean not null default true,
  test boolean not null default false,
  error text
);
create index if not exists outreach_sends_sent_at_idx on public.outreach_sends (sent_at);

create table if not exists public.outreach_unsubscribes (
  email text primary key,
  at timestamptz not null default now(),
  how text not null default ''
);

alter table public.outreach_streams enable row level security;
alter table public.outreach_steps enable row level security;
alter table public.outreach_contacts enable row level security;
alter table public.outreach_sends enable row level security;
alter table public.outreach_unsubscribes enable row level security;
alter table public.outreach_calls enable row level security;
revoke all on public.outreach_streams, public.outreach_steps, public.outreach_contacts, public.outreach_sends, public.outreach_unsubscribes, public.outreach_calls from anon, authenticated;

-- The three streams and their first wording (not approved).

insert into public.outreach_streams (id, name, who, footer_reason, sort) values ('hubs', 'Training hubs and federations', 'NHS primary care training hubs, GP federations, ICB workforce teams and Scottish health board primary care education teams.', 'your organisation publishes contact details for primary care training and education', 1) on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('dba14b9a-da0a-56e1-8dd4-b02241af7793', 'hubs', 1, 'Invitation', 'Replacing Thornfields training from April 2027', 'Hello {{name}},

Thornfields Training is closing: its services end on 31 March 2027. If {{organisation}} booked Thornfields workshops for local practices, I''d like to make sure your 2027/28 programme isn''t left with gaps.

I''m Tess Clarke. I was a Thornfields associate trainer for several years, teaching their ILM Level 3 and Aspiring Practice Managers programmes, and I now run Afon Training. We cover the same ground: care navigation, telephone handling, summarising, clinical coding, chaperoning, conflict resolution, CQC preparation, practice finance, information governance, leadership and more, online or as closed sessions for your area.

Our full course list: https://www.afontraining.co.uk/course-list

Could we have a 20-minute call about what you''d like to run from April? Just reply with a time that suits.

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 0, 'company') on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('8412488b-c507-53ef-9932-589abd69d3f9', 'hubs', 2, 'Follow-up', 'Your 2027/28 training programme', 'Hello {{name}},

A quick follow-up to my note about Thornfields closing on 31 March. We''re putting dates together now for April onwards, and it would help to know which courses your practices will need.

If someone else plans your non-clinical training, I''d be grateful for their name.

https://www.afontraining.co.uk/course-list

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 10, 'company') on conflict (id) do nothing;

insert into public.outreach_streams (id, name, who, footer_reason, sort) values ('practices', 'Practices, PCNs and care providers', 'Organisations that buy staff training: limited-company PCNs and GP groups, Scottish GP practices, care home groups, dental and pharmacy companies. Not English GP partnerships by email (see the guide).', 'your organisation''s contact details are published on its website', 2) on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('414171b8-9cc4-5960-a45a-9d7ecf7eb338', 'practices', 1, 'Invitation', 'Staff training after Thornfields closes', 'Hello {{name}},

Thornfields Training is closing on 31 March 2027. If {{organisation}} used them for staff training, Afon Training runs the same kind of practical courses for practice and care teams, online or in-house: care navigation, chaperoning, summarising, coding, conflict resolution, CQC preparation, customer service, finance, leadership and more.

Our full list, with dates where they''re set: https://www.afontraining.co.uk/course-list

For any course without dates yet, you can register your interest and we''ll tell you first.

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 0, 'company') on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('0c33bc5e-2eef-5c9c-8769-8e7c60e40333', 'practices', 2, 'Follow-up', 'Following up: training from April', 'Hello {{name}},

A short follow-up to my note about replacing Thornfields training. If it would help, I''m happy to put together a session just for your team.

If it isn''t for you, no problem, and I won''t write again about it.

https://www.afontraining.co.uk/course-list

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 14, 'company') on conflict (id) do nothing;

insert into public.outreach_streams (id, name, who, footer_reason, sort) values ('trainers', 'Trainers', 'Freelance trainers in primary care and healthcare, including former Thornfields associates, invited to apply to deliver Afon courses.', 'your profile is published as a primary care trainer', 3) on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('533ace85-3b53-55f5-b2e1-80f5418c4acf', 'trainers', 1, 'Invitation', 'Delivering primary care training after Thornfields', 'Hello {{name}},

With Thornfields closing on 31 March 2027, I''m building Afon Training into a full replacement for the practices, training hubs and care providers who used it, and I''m looking for trainers.

I''m Tess Clarke, and I was a Thornfields associate too. Afon handles everything except the teaching: finding customers, listing the course, bookings and payment, invoicing, joining links, registers, certificates, chasing and feedback.

How the money works:
- Open online dates: you receive 60% of the delegate fees. For example, 12 people on a £49 half day is £588, of which you receive £353.
- Sessions for one organisation or a training hub: you receive 70% of the agreed price. For example, £455 of a £650 half day.
- Open dates run with 6 or more booked, so you''re never teaching to an empty room.
- You stay self-employed and keep the rights to your own material. Courses are sold under the Afon name.

Courses we most need trainers for, from April:
- Care Navigation and Active Signposting
- Safe Telephone Handling for Non-Clinical Staff
- Clinical Coding and Correspondence Management
- Information Governance, Safeguarding Level 1, Health and Safety, Fire Safety
- Managing Complaints, and Whistleblowing and Freedom to Speak Up
- Practice finance, PCN finance and FP34D claims
- Introduction to Practice Management, and leadership and HR courses
- Phlebotomy and first aid (in person)

The full list is here: https://www.afontraining.co.uk/course-list

To apply, just reply with the courses you could deliver, online or in person, the areas you cover, and when you could start. There''s no form.

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 0, 'all') on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('15903d9f-d426-5f26-9b23-0f64e095efec', 'trainers', 2, 'Follow-up', 'Trainers for Afon: still keen to hear from you', 'Hello {{name}},

Just following up on my note about delivering courses with Afon Training from April. If you''re interested, reply with the courses you''d like to teach and I''ll be in touch.

If now isn''t the time, no problem, and I won''t write again about it.

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 10, 'all') on conflict (id) do nothing;
