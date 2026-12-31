# Admin area and live bookings: setup

Phase 1 adds a database (Supabase) for bookings, an admin area at
`/admin`, automatic place banners, and booking emails (Resend). Until the
steps below are done, the site behaves as before: bookings go to Netlify
Forms and the banners use the status set in `lib/courses.ts`.

Do the sandbox first. Set up Resend (section 2) before Supabase steps 5 and 6. The live site gets its own, separate Supabase
project later, with the same steps.

## 1. Supabase project

1. At supabase.com, create a project, for example `afon-sandbox`. Region:
   London (eu-west-2). Free plan is fine for now.
2. **SQL Editor → New query**: paste the whole of
   `supabase/migrations/0001_bookings.sql` and run it once.
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users
   to sign up". Staff are invited; nobody can create their own account.
4. **Authentication → URL Configuration**: set Site URL to the sandbox
   address, `https://dev--cheery-youtiao-478629.netlify.app`.
5. **Authentication → Emails → SMTP Settings** (set up Resend, section 2,
   first). Supabase's own sender only manages a few emails an hour, and the
   email templates can't be edited until this is set:
   host `smtp.resend.com`, port `465`, username `resend`, password = the
   Resend API key, sender `bookings@afontraining.co.uk`, name
   `Afon Training`.
6. **Authentication → Emails → Templates**. In **Invite user**, click
   **Source**, find `{{ .ConfirmationURL }}` in the link and replace it with:

   ```
   {{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=invite
   ```

   Save, then do the same in **Reset password** with:

   ```
   {{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=recovery
   ```

7. **Project Settings → API Keys**: note the project URL, the publishable
   (or "anon") key and the secret (or "service_role") key. The secret key
   can read every booking: keep it out of email and chat.

## 2. Resend (booking emails)

1. At resend.com, create an account and add the domain
   `afontraining.co.uk`.
2. Add the DNS records Resend shows at the domain registrar. They sit on a
   `send.` subdomain and a `resend._domainkey` record, so Zoho email is
   unaffected.
3. Once Resend shows the domain as verified, create an API key with
   "Sending access".

**Sandbox emails (30 Dec 2026):** on the sandbox (and deploy previews),
no email reaches a customer. Anything addressed outside the team (booking
confirmations, invoices, reminders, names requests, certificates, feedback
requests) goes instead to whoever is signed in, or to admin@ when nobody
is, with "[Sandbox: for <their address>]" at the start of the subject.
Team mailboxes and staff sign-in addresses still receive theirs, and copies
to bookings@ are dropped. The live site is unchanged (`lib/sandbox-mail.ts`).

## 3. Netlify environment variables

In Netlify, **Site configuration → Environment variables**, add these with
the scope set to **Branch deploys** (the sandbox) only:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret (service_role) key. Tick "Contains secret values". |
| `RESEND_API_KEY` | Resend API key. Tick "Contains secret values". |

Then redeploy the `dev` branch.

## 4. Mailboxes

`admin@afontraining.co.uk` must exist in Zoho before this goes live: the
site sends new-booking alerts there, and customers' replies go there. If
Chris is to read it himself, make it his own Zoho user rather than an
alias on Tess's mailbox.

## 5. Staff accounts

1. Supabase **Authentication → Users → Invite user**, once each for Peter,
   Chris and Tess.
2. In the SQL Editor, give each their role (use the emails you invited):

   ```sql
   insert into staff (user_id, name, email, role, trainer_name)
   select id, 'Peter Clarke', email, 'owner', null from auth.users where email = 'peter@…';
   insert into staff (user_id, name, email, role, trainer_name)
   select id, 'Chris Clarke', email, 'admin', null from auth.users where email = 'admin@afontraining.co.uk';
   insert into staff (user_id, name, email, role, trainer_name)
   select id, 'Tessa Clarke', email, 'trainer', 'Tessa Clarke' from auth.users where email = 'tess@…';
   ```

   `trainer_name` must match the trainer name in `lib/courses.ts`: a
   trainer sees only those courses, read-only.
3. Each person opens their invitation and chooses a password (at least 8
   characters). If an invitation link fails, the owner can set the
   password instead in Admin → Settings and tell them.

## 6. Phase 2: FreeAgent invoicing

Until these steps are done, invoicing stays manual: Chris sets each
booking's invoice status by hand, as in Phase 1.

1. **Database:** in the Supabase SQL Editor, paste the whole of
   `supabase/migrations/0002_invoicing.sql` and run it once.
2. **FreeAgent app:** at [dev.freeagent.com](https://dev.freeagent.com),
   sign up (free), then **Create new app**:
   - Name: `Afon Training admin`
   - OAuth redirect URI: the address you'll test on, followed by
     `/admin/freeagent/callback`. For the Phase 2 preview that is
     `https://deploy-preview-NN--cheery-youtiao-478629.netlify.app/admin/freeagent/callback`
     (NN = the pull request number); for the sandbox,
     `https://dev--cheery-youtiao-478629.netlify.app/admin/freeagent/callback`.
     Add more than one if the form allows it.
   Note the **OAuth identifier** and **OAuth secret**.
3. **FreeAgent sandbox account:** from the developer dashboard, create a
   sandbox company (a free test FreeAgent account). Sign in to it once and
   fill in the company details, and under Settings switch on invoice
   reminders if you want FreeAgent to chase automatically.
4. **Netlify variables** (Branch deploys and Deploy Previews):

   | Variable | Value |
   | --- | --- |
   | `FREEAGENT_CLIENT_ID` | OAuth identifier |
   | `FREEAGENT_CLIENT_SECRET` | OAuth secret. Tick "Contains secret values". |
   | `FREEAGENT_ENV` | `sandbox` (later `live`) |
   | `CRON_SECRET` | Any long random text. Tick "Contains secret values". |

   On the sandbox only the first two are needed: `FREEAGENT_ENV`
   defaults to `sandbox`, and `CRON_SECRET` only protects the live site's
   automatic morning check.

   Then **Retry deploy** so the new values are picked up.
5. Sign in to the admin area as the owner, open **Settings → Connect
   FreeAgent**, sign in to the FreeAgent sandbox company and approve.

The morning check (marks paid invoices, asks for missing attendee names 3
weeks before a course) runs by itself at 6am UTC on the live site only.
On the sandbox, use **Settings → Run the morning check now**.

**How invoices are emailed** (23 Dec 2026). The site emails each invoice,
credit note and reminder itself, from bookings@afontraining.co.uk through
Resend, with FreeAgent's PDF attached and a copy to bookings@. Replies go
to bookings@. FreeAgent still marks the invoice as sent and tracks payment.
(FreeAgent's own "send email" refuses until its sender address is verified
in FreeAgent, so it's only used when Resend isn't set up.)

**Going live with invoicing** (at go-live, after the sandbox is tested):

1. At [dev.freeagent.com](https://dev.freeagent.com), open the
   `Afon Training admin` app and add the live redirect URI:
   `https://www.afontraining.co.uk/admin/freeagent/callback`.
2. In Netlify → Site configuration → Environment variables, for the
   **Production** context: `FREEAGENT_CLIENT_ID` and
   `FREEAGENT_CLIENT_SECRET` (the same values as the sandbox), and
   `FREEAGENT_ENV` = `live`. Then redeploy the live site.
3. In the **live** Supabase project's Table Editor, check there's an
   `invoices` table. If not, run `0002_invoicing.sql` there once (it isn't
   written to be run twice).
4. Sign in to the live admin area as the owner, **Settings → Connect
   FreeAgent**, and sign in to Tess's real FreeAgent account (not the
   sandbox company) and approve.
5. Raise one invoice on a test booking made out to Peter, check the email
   and PDF arrive, then cancel it with a credit note.

When the real FreeAgent account starts: create a second FreeAgent app (or
add the live redirect URI), set `FREEAGENT_ENV` to `live` and the live
client ID and secret for **Production**, redeploy, and connect again from
Settings. Bookings waiting to be invoiced can then be raised together from
**Money owed → Invoice all confirmed bookings**.

### Today: what needs doing now (30 Dec 2026)

Owner and admin land on **Admin → Today** after signing in. It lists
every job due now, one line each with its button, and a line stays until
the job is done:

- **Bookings to confirm:** every new booking. **Confirm** emails the
  booker; when the course is six weeks away or less (and FreeAgent is
  connected) it's **Confirm and invoice**, which also raises and emails
  the invoice.
- **Invoices to raise:** confirmed bookings not yet invoiced, from six
  weeks before the course (straight away if booked later than that), with
  **Raise and email invoice**. A course on 10 March appears from 27 January.
- **Payments overdue:** unpaid invoices past their due date, with
  **Send reminder**.
- **Attendee names missing:** courses three weeks away or less, after the
  booker has been emailed automatically; **Add names** opens the booking.

**Payment terms (30 Dec 2026, Peter):** invoices are due 14 days after
the invoice date, or on receipt when the course is less than two weeks
away (`lib/booking.ts`). Before, payment was due six weeks before the
course, which made an invoice raised at six weeks due at once.

Money owed still shows every unpaid invoice and everything to invoice;
Today shows only what's due now. No database change, no morning email yet
(Peter, 30 Dec: skip the email for now).

## Going live later

Repeat steps 1, 3 and 5 with a second Supabase project (for example
`afon-live`), with Site URL `https://afontraining.co.uk` and the Netlify
variables scoped to **Production**. Resend needs no change. Merge `dev`
into `main` only once `admin@` exists.

**The sandbox and the live site have separate accounts.** Each Supabase
project keeps its own users and passwords, so a
password set on one doesn't work on the other. To see who can sign in to a
site, open that site's Supabase project → **Authentication → Users**.

**Both sites are email and password only** (since 27 Nov 2026), with no
authenticator code and no sandbox site password. To bring authenticator
codes back (review due 1 April 2027), set `TWO_STEP_REQUIRED` to `true` in
`lib/staff.ts`; the setup pages are still there.

Invitation and password-reset links open a page with a **Continue** button;
the link is only used when that is pressed, so email scanners that open
links first can't use it up.

## 7. Task board (DoneNow rebuilt)

Tess's Kanban board is at `/tasks` (columns Inbox, Today, Farm, House,
Admin, then Done). It has its own simple password rather than the staff
sign-in, and remembers it on each device for a year. It replaces DoneNow
on Base44.

1. **Database:** in the Supabase SQL Editor, paste and run
   `supabase/migrations/0003_tasks.sql`, then
   `supabase/migrations/0004_task_columns.sql`. Both are safe to run twice.
2. **Password:** in Netlify → Site configuration → Environment variables,
   add `TASKS_PASSWORD` (any password Tess will remember) for all deploy
   contexts, then redeploy. The board belongs to the staff member whose
   email is `TASKS_OWNER_EMAIL` (default tessa@afontraining.co.uk).
   "Lock the board on this device" at the foot of the board forgets it.
3. **Moving tasks across from DoneNow:** Claude turns the DoneNow export
   into an import file with `scripts/import-donenow.mjs`. Paste that file
   into the SQL Editor and run it. It checks the email is on the staff
   list, skips anything already imported, and ends by showing how many
   tasks are now on the board.

## 8. Bespoke bookings on the planner

Chris and Peter can record a private course for one organisation from
**Planner → Bespoke Booking** (organisation, course, date, times, trainer,
places, agreed price, where, booking contact, invoice address, invoice
email, PO number, attendees, notes). Nothing is emailed or invoiced
automatically. It shows on the planner with a "Bespoke" tag and
can be changed or deleted by clicking it. Trainers see the bespoke courses
they're teaching but can't add or change them. Bespoke courses never show
on the website.

1. **Database:** in the Supabase SQL Editor, paste and run
   `supabase/migrations/0005_bespoke_courses.sql`. It's safe to run twice;
   if it was run before the contact and invoice fields were added, run it
   again to add them.
   Until it's run, the planner works as before and the form says the
   database isn't set up yet.
2. **Live site:** run the same file on the live Supabase project when the
   planner goes live.

## 9. Trainers list

Owner and admin can keep a list of trainers on **Admin → Trainers**
(**Add trainer**, then Edit or Remove). Everyone on it is offered in the
Trainer list on bespoke bookings. Being on the list doesn't give anyone a
sign-in; trainer sign-ins are still set up as in step 5.

1. **Database:** in the Supabase SQL Editor, paste and run
   `supabase/migrations/0006_trainers.sql`, on the sandbox project and on
   the live project. It's safe to run twice, and safe on live before the
   page goes live (it only adds an empty table). Until it's run, the
   Trainers page shows only the trainers from the course list and the
   staff list, and Add trainer says the database isn't set up yet.

**30 Dec 2026 (Peter): everything about trainers is on this one page,**
kept apart from Research and Marketing:

- **Add a trainer** (the form) or **Upload a list**: a CSV file, or rows
  copied from a spreadsheet, with a header row. Name (or First name and
  Surname) is needed; Email, Phone, Mobile and Notes are optional, and any
  other column goes into their notes. Names already on the list are left
  as they are.
- **Your trainers:** the people already working for Afon.
- **Trainer research** (at the foot): people being approached (the "New
  trainers" list from 0012). Add research, the invitation wording and
  sending are reached from here, and their replies show here, not in
  Marketing. When someone agrees, **Agreed** adds them to Your trainers
  and stops further invitations. No database change.

## 10. Research and Marketing (was Outreach)

**30 Dec 2026 (Peter):** Outreach is split in two. **Admin → Research**
shows the target markets (GP practices, training hubs, dental practices,
care homes, other organisations), with Add research, the list and its
wording for each. New trainers are on the Trainers page instead (section 9).
**Admin → Marketing** shows replies at the top (from every market except
trainers), then
one market at a time worked in **batches of 20**: 1. check the emails,
2. send, 3. calls. The next 20 (best-researched first) can only be started
when every contact in the batch is emailed, on the phone list, set aside
or stopped (replied, unsubscribed…); waiting for replies doesn't hold a
batch up. Run `supabase/migrations/0012_research_marketing.sql` first
(sandbox now, live at go-live; safe to run twice): it adds batches, the
dental, care homes and other markets with draft wording (not approved),
renames the lists, marks new trainers as recruitment, and moves contacts
researched as dental or care providers from the GP list to their own
market. The web addresses stay `/admin/outreach/…`.

The rest of this section describes the lists, wording and sending, which
work as before.


Owner and admin can email training hubs, practices and care providers,
and trainers from **Admin → Outreach** (added 21 Dec 2026). It works like
the outreach in Peter's ControlNow: three lists, each with an invitation
and a follow-up; each step's wording must be **approved** before it sends,
and any change to it withdraws the approval. Contacts are pasted in from a
spreadsheet (**Add contacts**), and **Send next batch** shows everyone due
an email, ticked, with the first message in full. Emails go in Tess's name
from tessa@afontraining.co.uk through Resend, with replies to Tess; every
one carries the postal address, why they're getting it and an unsubscribe
link (`/unsubscribe`, plus mail apps' one-click button via
`/api/unsubscribe`). Unsubscribes are kept for good and checked before
every send. Limits: 40 a batch, 100 a day.

**Source first, check, then email** (Peter, 22 Dec 2026). Research files
(any CSV; columns matched by name, anything else kept as extra detail) come
in as **Sourced** and are never emailed. Each contact is then checked: open
it, look at the website or current official list, and **Confirm email**
(saying where it was confirmed), or **Move to phone list**. A finished
checking batch can also be imported as "Checked rows". Only **Email
confirmed** contacts are sent anything, and never at a clinical mailbox.

**Phone numbers and TPS/CTPS.** Every number is checked against the
Telephone Preference Service and Corporate TPS through Data Soap
(datasoap.co.uk, pay as you go from about £0.001 a check) straight after an
import, by **Check phone numbers**, and by the morning job. A registered
number is removed; a contact with no other way to reach them isn't kept.
Numbers on the phone list are re-checked every 28 days, and a call, text
or WhatsApp can only be logged while the check is current. Texts and
WhatsApp messages follow the same rules as email. Needs `DATASOAP_API_KEY`
in Netlify (the API password from the Data Soap account profile); without
it numbers are kept as "Not checked" and can't be logged as called.

**Today** (23 Dec 2026). Admin → Outreach opens on one page that lists
today's jobs across every list, in order: 1. record replies (find the
sender, press Replied, Interested, Not interested, Bounced or Unsubscribe;
any of these stops further emails), 2. check emails (best-researched first,
with the website and a search link; "It's right" needs where it was seen,
or move them to the phone list), 3. send each list's batch (or a note that
the wording needs approving), 4. calls with a current TPS/CTPS check. Each
step says when it's done. The lists sit underneath (`lib/outreach-today.ts`).

On the sandbox nothing goes to contacts: each email goes to the person
pressing Send, with "[Sandbox test for …]" in the subject (5 at a time).

Steps marked "Companies, LLPs, NHS and public bodies, charities only" skip
partnerships, sole traders and anyone whose type isn't set. English GP
partnerships count as individuals under the email marketing rules (PECR),
so they aren't emailed until they've asked to hear from Afon.

1. **Database:** in the Supabase SQL Editor, paste and run
   `supabase/migrations/0007_outreach.sql` on the sandbox project (and on
   the live project when outreach goes live). It adds six empty tables and
   the three lists with their first wording, not yet approved. Safe to run
   twice. Until it's run, Outreach says the database isn't set up yet.
2. **Before going live:** the full course list (`/course-list`) must be
   live, because the emails link to it; and `OUTREACH_FROM` can be set in
   Netlify if the sender should be other than
   `Tess Clarke, Afon Training <tessa@afontraining.co.uk>`.

### Replies read by the site (30 Dec 2026)

Tess's Zoho mailbox can't be read by the site, so outreach emails carry a
reply address on a subdomain Resend receives for us
(`tess+<contact>@replies.afontraining.co.uk`, shown as "Tess Clarke, Afon
Training"). Resend passes each reply to `/api/inbound`; the site keeps it,
marks the contact Replied, adds it to their history and (live site only)
forwards a copy to Tess to answer. Step 1 of Outreach: today then lists the
actual replies with Interested / Noted / Not interested / Unsubscribe /
Nothing to do. Out-of-office replies and short "please remove me" replies
are dealt with automatically (listed under "Dealt with automatically").
Tess's own email and Zoho are unchanged. Without `REPLY_DOMAIN` it works as
before (replies to Tess, recorded by hand).

Setting it up (once):
1. **Database:** run `supabase/migrations/0011_outreach_replies.sql` in the
   SQL editor (sandbox now; live at go-live). Safe to run twice.
2. **Resend → Domains → Add domain:** `replies.afontraining.co.uk`
   (a new subdomain, never the main domain, which would take Tess's mail
   from Zoho). Turn on **Receiving** for it. Resend lists the DNS
   records to add, including one MX record.
3. **Squarespace → Domains → afontraining.co.uk → DNS:** add exactly the
   records Resend lists for `replies` (host `replies`, type MX, the value
   and priority Resend shows). Leave the existing Zoho MX records alone.
   Wait for Resend to show the domain as verified.
4. **Resend → Webhooks → Add webhook:** URL
   `https://dev--cheery-youtiao-478629.netlify.app/api/inbound` while testing
   on the sandbox (change it to `https://www.afontraining.co.uk/api/inbound`
   at go-live), event `email.received`. Open the webhook and copy its
   signing secret.
5. **Netlify → Site configuration → Environment variables:**
   `REPLY_DOMAIN` = `replies.afontraining.co.uk` and
   `RESEND_WEBHOOK_SECRET` = the signing secret. Redeploy.
6. **Test:** send a sandbox batch (it comes to you), reply to it, and the
   reply appears in step 1 within a minute.

**Where you saw it** (step 2 and the contact page) is now a list: website
Contact us page, another page of their website, an NHS directory, phoned
and confirmed, or they've emailed us from it; "Somewhere else" takes a
typed answer.

## 11. Course list and registered interest

**Admin → Course list** (owner and admin, 22 Dec 2026) shows every course
on the website's All courses page (`lib/catalogue.ts`): whether it has
dates, the suggested trainer, and how many people have registered
interest. Each course opens to show who's interested (with a status, and
an "email all" Bcc link for those not yet told about dates) and **Add
dates**, which records the dates Chris wants. Course dates still live in
the site code (`lib/courses.ts`), so requested dates go on the website when
Claude is asked to "add the requested dates"; then press "It's on".

Register your interest forms now also save to the database
(`/api/interest`) as well as going to Netlify Forms.

1. **Database:** in the Supabase SQL Editor, paste and run
   `supabase/migrations/0008_course_interest.sql` on the sandbox project
   (and on live when this goes live). Two empty tables; safe to run twice.


## 12. Customers, attendance, certificates and feedback

**Admin → Customers** (owner and admin, 30 Dec 2026, Sprint 2 of the
build plan) lists every organisation that has booked, newest course first,
with the people who booked and attended. It fills itself from bookings,
bespoke courses and outreach contacts marked Interested or Booked: each
morning, or by **Bring in new bookings**. Organisations are matched by
code, else by name with case and punctuation ignored; people by email,
else by name within the organisation. Each attendee named on a booking
gets a place on that course date. If an organisation comes in twice,
open one and **Merge** it into the other.

1. **Database:** in the Supabase SQL Editor, paste and run
   `supabase/migrations/0009_customers.sql` on the sandbox project (and on
   live at go-live). It adds four empty tables (organisations, people,
   attendance, feedback) and an organisation link on bookings and bespoke
   courses. Safe to run twice. Needs 0007 (outreach) run first.
2. Press **Bring in new bookings** once to fill it from the bookings so far.

**Registers** (everyone, 30 Dec 2026). From the day of a course, **Admin →
Registers** (or **Mark who attended** on the course) lists everyone named
on its bookings. The trainer marks each person Attended or Didn't attend
(or all the rest at once) and adds anyone who came unnamed. Chris then
opens the Teams attendance report or the signed register, makes the marks
match, and presses **Confirm the register is right**. Only confirmed
attendances get a certificate and count for the trainer's share; once
confirmed, the trainer can't change a mark and Chris can **Reopen** one
(not after a certificate is issued). Trainers see only their own courses.

**Certificates** (owner and admin, 30 Dec 2026). Once a register is
confirmed, **Issue and email certificates** on it gives each confirmed
attendee a certificate of attendance (number like AFT-C-27-7K3M9, PDF
drawn by the site) and emails it from bookings@. Anyone can check one at
`/certificates/<number>` (or type the number in at `/certificates`): it
shows only the name, course, date and trainer. People with no email
address: **Download** the PDF and send it by hand. The wording is
"attendance" and "may count towards your CPD" only: never "accredited" or
"certified competent".

**Feedback** (30 Dec 2026). Each certificate email carries a private link
to a short form (`/feedback/<link>`): overall, content fit and trainer out
of 5, would they recommend it, and comments, all optional, one answer per
person. Results show at the foot of the course's register, for owner and
admin.

## 13. Trainer hub, course packs and claims

**Admin → Trainer hub** (30 Dec 2026, Sprint 3 of the build plan). Each
trainer on the Trainers list has a hub; a trainer signs in and sees only
their own (their staff sign-in's trainer name must match their name on the
Trainers list). It holds:

- **Documents**: DBS, insurance, qualifications, signed agreement, right
  to work, each with the date it runs out. The trainer (or Chris) uploads
  them; Chris opens each, checks it and marks it checked. A trainer is
  "ready to deliver" once DBS, insurance and agreement are checked and in
  date; the hub warns 30 days before one runs out.
- **Courses signed off**: Chris signs a trainer off for each course on the
  course list they'll deliver. That opens the course pack to them.
- **Share of fees**: open courses (default 60%) and in-house (default 70%).

Files are kept in a private Supabase Storage bucket, `afon-files`, and
uploaded straight from the browser (up to 50 MB each, the free-plan limit;
1 GB in all). Downloads are 5-minute links; nothing is public. The hub
page shows how much is stored, and warns past 800 MB.

1. **Database:** in the Supabase SQL Editor, paste and run
   `supabase/migrations/0010_trainer_hub.sql` on the sandbox project (and
   on live at go-live). It adds five empty tables, two share columns on
   trainers, and the private `afon-files` bucket. Safe to run twice.
   Needs 0006 and 0009 first.

**Course packs** (owner and admin edit; trainers read). **Admin → Course
packs** lists every course on the course list with its pack's stage
(Draft, Ready for review, Approved), version, files, what it still needs
(outline, slides, trainer notes) and review date. A pack page takes
uploads (outline, slides, trainer notes, handouts, sources, assessment;
"Replaces" keeps the old file as an older version) and web sources. **Approve**
needs the outline, slides and trainer notes, records who approved it and
sets the review a year on; **Back to draft** to change it. A trainer signed
off for the course sees the pack (with a warning if it's still a draft).

**Claims** (30 Dec 2026; Peter, 23 Dec: trainers claim at first, paid on
verified attendees). Once Chris has confirmed a course's register, the
trainer sees it under **Claims** in their hub with the amount worked out:
open courses = checked attendees × price per person × their open share;
in-house = the bespoke booking's agreed price × their in-house share (no
claim until a price is set). **Claim** emails admin@. Chris approves
(the trainer is emailed to send their invoice) or doesn't, with a reason
(the trainer can claim again), then **Mark paid** with the trainer's
invoice number. The figures are fixed when the claim is made. Open claims
show at the top of the Trainer hub page.
