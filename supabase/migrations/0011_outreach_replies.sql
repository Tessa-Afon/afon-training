-- Outreach replies read by the site (30 Dec 2026). Peter found "check
-- Tess's inbox and record replies by hand" clunky. Outreach emails now
-- carry a reply address on a subdomain that Resend receives
-- (REPLY_DOMAIN, e.g. replies.afontraining.co.uk); Resend tells the site
-- (/api/inbound), which keeps the reply here, marks the contact Replied
-- and forwards a copy to Tess. Chris then presses what it means on
-- Outreach: today. Needs 0007 first. Safe to run twice.

create table if not exists public.outreach_replies (
  id uuid primary key default gen_random_uuid(),
  -- Resend's id for the received email: the same reply is never kept twice.
  resend_id text not null unique,
  contact_id uuid references public.outreach_contacts (id) on delete set null,
  from_email text not null default '',
  from_name text not null default '',
  to_address text not null default '',
  subject text not null default '',
  -- The reply itself, with the quoted earlier email cut off where possible.
  body text not null default '',
  kind text not null default 'reply' check (kind in ('reply', 'auto', 'unsubscribe')),
  received_at timestamptz not null default now(),
  forwarded boolean not null default false,
  handled_at timestamptz,
  handled_by text not null default '',
  outcome text not null default ''
);
create index if not exists outreach_replies_open_idx on public.outreach_replies (received_at) where handled_at is null;
create index if not exists outreach_replies_contact_idx on public.outreach_replies (contact_id);

alter table public.outreach_replies enable row level security;
revoke all on public.outreach_replies from anon, authenticated;
