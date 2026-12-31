-- Research and Marketing (30 Dec 2026). Peter, testing Outreach: split it
-- into a Research tab of target markets (GP practices, training hubs,
-- dental practices, care homes, new trainers, other) that feeds Marketing,
-- worked in batches of 20: the next 20 appear only when every one of the
-- current batch is emailed, on the phone list or set aside. New trainers
-- are recruitment, kept apart from the course-selling markets.
-- Needs 0007. Safe to run twice.

create table if not exists public.outreach_batches (
  id uuid primary key default gen_random_uuid(),
  stream_id text not null references public.outreach_streams (id),
  number integer not null,
  started_by text not null default '',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (stream_id, number)
);
alter table public.outreach_contacts add column if not exists batch_id uuid references public.outreach_batches (id) on delete set null;
create index if not exists outreach_contacts_batch_idx on public.outreach_contacts (batch_id);
alter table public.outreach_streams add column if not exists kind text not null default 'sales';

alter table public.outreach_batches enable row level security;
revoke all on public.outreach_batches from anon, authenticated;

-- The markets, in the order Peter listed them.
update public.outreach_streams set name = 'GP practices', sort = 1,
  who = 'GP practices and PCNs that buy staff training. Scottish practices, limited-company PCNs and GP groups by email; English GP partnerships by phone (see the guide).'
  where id = 'practices';
update public.outreach_streams set name = 'Training hubs', sort = 2 where id = 'hubs';
update public.outreach_streams set name = 'New trainers', sort = 5, kind = 'recruitment' where id = 'trainers';

insert into public.outreach_streams (id, name, who, footer_reason, sort) values ('dental', 'Dental practices', 'Dental practices and dental groups that buy training for reception and practice teams. Companies, LLPs and NHS bodies by email; partnerships by phone.', 'your practice''s contact details are published on its website', 3) on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('1f0b53c4-88f7-5490-901f-d8155ec8d229', 'dental', 1, 'Invitation', 'Training for dental practice teams after Thornfields', 'Hello {{name}},

Thornfields Training is closing on 31 March 2027. If {{organisation}} used them, or is looking for practical training for its reception and practice team, Afon Training runs short online and in-house courses: customer service, telephone handling, conflict resolution, complaints, information governance, CQC preparation, finance and leadership.

Our full list, with dates where they''re set: https://www.afontraining.co.uk/course-list

For any course without dates yet, you can register your interest and we''ll tell you first.

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 0, 'company') on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('1928ab4f-e005-50d4-b75b-671ba249b882', 'dental', 2, 'Follow-up', 'Following up: training from April', 'Hello {{name}},

A short follow-up to my note about training after Thornfields closes. If it would help, I''m happy to put together a session just for your team.

If it isn''t for you, no problem, and I won''t write again about it.

https://www.afontraining.co.uk/course-list

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 14, 'company') on conflict (id) do nothing;
insert into public.outreach_streams (id, name, who, footer_reason, sort) values ('care_homes', 'Care homes', 'Care homes, care home groups and home care providers that buy staff training. Companies, charities and public bodies by email; others by phone.', 'your organisation''s contact details are published on its website', 4) on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('1017ffbb-ddab-5f8f-89b9-c42f402ab248', 'care_homes', 1, 'Invitation', 'Staff training for care teams after Thornfields', 'Hello {{name}},

Thornfields Training is closing on 31 March 2027. If {{organisation}} used them, or needs practical training for its team, Afon Training runs short online and in-house courses: conflict resolution, customer care, complaints, information governance, CQC preparation, finance and leadership for managers.

Our full list, with dates where they''re set: https://www.afontraining.co.uk/course-list

For any course without dates yet, you can register your interest and we''ll tell you first.

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 0, 'company') on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('2b429a3b-04c7-5a3d-ad47-22c810e9c03c', 'care_homes', 2, 'Follow-up', 'Following up: training from April', 'Hello {{name}},

A short follow-up to my note about training after Thornfields closes. If it would help, I''m happy to put together a session just for your team.

If it isn''t for you, no problem, and I won''t write again about it.

https://www.afontraining.co.uk/course-list

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 14, 'company') on conflict (id) do nothing;
insert into public.outreach_streams (id, name, who, footer_reason, sort) values ('other', 'Other organisations', 'Other healthcare and public organisations that buy staff training (pharmacies, community services, charities). Companies, charities and public bodies by email.', 'your organisation''s contact details are published on its website', 6) on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('463b84d4-898c-5581-9b97-0b6cf6bc6a81', 'other', 1, 'Invitation', 'Staff training after Thornfields closes', 'Hello {{name}},

Thornfields Training is closing on 31 March 2027. If {{organisation}} used them for staff training, Afon Training runs the same kind of practical courses, online or in-house: customer service, telephone handling, conflict resolution, complaints, information governance, finance and leadership.

Our full list, with dates where they''re set: https://www.afontraining.co.uk/course-list

For any course without dates yet, you can register your interest and we''ll tell you first.

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 0, 'company') on conflict (id) do nothing;
insert into public.outreach_steps (id, stream_id, position, name, subject, body, gap_days, audience) values ('3ad0daf8-d639-56d6-870b-d7a6fe1ab78b', 'other', 2, 'Follow-up', 'Following up: training from April', 'Hello {{name}},

A short follow-up to my note about training after Thornfields closes. If it would help, I''m happy to put together a session just for your team.

If it isn''t for you, no problem, and I won''t write again about it.

https://www.afontraining.co.uk/course-list

Kind regards,

Tess Clarke
Afon Training
www.afontraining.co.uk', 14, 'company') on conflict (id) do nothing;

-- Contacts researched onto the old shared practices list as dental or care
-- providers move to their own market (only those not yet emailed).
update public.outreach_contacts set stream_id = 'dental'
  where stream_id = 'practices' and sector = 'dental' and last_step = 0
    and not exists (select 1 from public.outreach_contacts d where d.stream_id = 'dental' and lower(d.email) = lower(outreach_contacts.email));
update public.outreach_contacts set stream_id = 'care_homes'
  where stream_id = 'practices' and sector in ('care_home', 'home_care') and last_step = 0
    and not exists (select 1 from public.outreach_contacts d where d.stream_id = 'care_homes' and lower(d.email) = lower(outreach_contacts.email));
