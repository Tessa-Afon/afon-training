# Afon Training: structure guide

How the code is laid out. Hosting, accounts and keys are in the
[setup guide](setup-guide.md).

## The stack

- Next.js 16 (App Router) and Tailwind, hosted on Netlify. Next.js 16 has
  breaking changes: read `node_modules/next/dist/docs/` before writing code.
- Supabase for bookings and staff sign-in; Resend for emails.
- `pnpm install`, `pnpm dev`, `pnpm build`, `pnpm lint`.

## Folders

| Folder | What's in it |
|---|---|
| `app/` | Pages: home, `courses/[slug]` (and `book/`), `course-list` (every course, dated or not; booking-now cards, then search and filters in `components/CourseFinder.tsx`), `faq` (`lib/faq.ts`), `trainers/[slug]` (public trainer profiles, `lib/people.ts`), `register-interest`, `courses-in-scotland`, `first-aid`, `bespoke-training`, `about`, `contact`, `join-the-team`, `booking-terms`, `privacy`, `gate` (sandbox password) |
| `components/SiteHeader.tsx`, `lib/roles.ts` | Main menu (1 Jan 2027): Courses opens a list by who the course is for (links to `/course-list?for=<role>#find`, which pre-sets the "who it is for" filter) plus First aid, All courses and Course dates; then Train your team (`/bespoke-training`), About, FAQ, Contact, phone and the Course dates button |
| `app/admin/` | Admin area for Chris, Peter and trainers: Today (`/admin/today`: what needs doing now, invoices from six weeks before a course; `lib/today.ts`), bookings by course date, register download, the course planner (`/admin/planner`, 6 or 12 months; `lib/planner.ts`) with bespoke bookings for one organisation (`/admin/planner/bespoke`; `lib/bespoke.ts`, table `bespoke_courses`), and Trainers (`/admin/trainers`: add one or upload a list, your trainers, and trainer research at the foot, kept apart from Marketing; `lib/trainers.ts`, table `trainers`; research is the `trainers` outreach list), the Course list (`/admin/course-list`: every course, interest and date requests; `lib/course-interest.ts`, tables `course_interest`, `course_date_requests`; forms saved by `/api/interest`), Course packs (`/admin/packs`: one per course-list course, versions and approval; `lib/packs.ts`), Trainer hub (`/admin/hub`: documents with expiry, courses signed off, share, payment claims from checked attendees (`lib/claims.ts`); `lib/trainer-hub.ts`, files in Supabase Storage bucket `afon-files` via `lib/storage.ts` and `components/FileUpload.tsx`, downloads through `/admin/files/...`), Registers (`/admin/attendance`: trainer marks, Chris confirms, then certificates; `lib/attendance.ts`, `lib/certificates.ts` with pdf-lib, PDF at `/admin/certificates/<ref>`, public check page `/certificates/<ref>`; feedback form `/feedback/<token>`, `lib/feedback.ts`), Customers (`/admin/customers`: organisations, people and their courses; `lib/customers.ts`, tables `organisations`, `people`, `attendance`, `feedback`), Research (`/admin/research`: the target markets, not trainers) and Marketing (`/admin/outreach`: replies, then one market's batch of 20, `lib/marketing.ts`, table `outreach_batches`; search and links `lib/outreach-today.ts`; replies received through Resend at `/api/inbound`, `lib/outreach-replies.ts`, table `outreach_replies`; lists, approved wording, contacts, batches; `lib/outreach.ts`, research import `lib/outreach-import.ts`, TPS/CTPS checks `lib/outreach-phones.ts` + `lib/tps.ts`, tables `outreach_*`, public `/unsubscribe` and `/api/unsubscribe`) |
| `app/admin/(staff)/admin-compact.css` | Compact admin look (30 Dec 2026): tighter spacing, smaller buttons and fields for the staff pages only; the public site keeps `app/globals.css` as it is. Side menu (30 Dec 2026): `AdminNav.tsx` groups the pages in booking order (Today; Find customers; Courses on offer; Bookings; On the day and after; Trainers; Settings), folding to a Menu button on a phone |
| `components/` | Header (one row: links, phone, Book a course), footer (contact and company details), course cards, booking, contact and register-interest forms, the "How can we help?" button (`HelpButton.tsx`), FAQ rows, sandbox banner, and `ForTess.tsx`: "For Tess" markers and Claude's drafts, shown on the sandbox only (drafted course details are in `lib/course-drafts.ts`; business details and quotes waiting for Tess in `lib/business.ts`) |
| `lib/courses.ts`, `lib/firstAid.ts`, `lib/site.ts` | Course list, dates, prices, trainers and site wording |
| `lib/catalogue.ts` | Full course list (about 80 courses, by area): summary, length, who it's for, suggested trainers (shown in [brackets] on the sandbox only), and which dated course in `lib/courses.ts` it matches |
| `lib/availability.ts` | Places left, "Only 3 places left" / "Course full", the 2-day cut-off |
| `lib/email.ts`, `lib/sandbox-mail.ts` | Booking emails (and the sender used by outreach); on the sandbox, customers' addresses are swapped for the signed-in tester's |
| `lib/site-gate.ts`, `proxy.ts` | Live or sandbox (`IS_LIVE`), and refreshing admin sign-in |
| `lib/supabase/`, `lib/booking.ts`, `lib/staff.ts`, `lib/admin-data.ts` | Database access |
| `app/tasks/` | Tess's task board at `/tasks` (rebuilt from DoneNow): its own simple password (`TASKS_PASSWORD`), not the staff sign-in; `lib/tasks.ts`, `lib/tasks-access.ts` |
| `supabase/migrations/` | Database tables |
| `scripts/import-donenow.mjs` | One-off: turns a DoneNow (Base44) task export into SQL for the task board. The export holds personal data, so it never goes in the repository |
| `public/__forms.html` | Netlify Forms field list: keep it in step with the contact, booking and interest forms |
| `docs/` | These guides, admin setup, scoping, theme brief, Tess's reference |

## Where things go

- **New dates, prices, course wording:** `lib/courses.ts`. A course on the full list gets dates by adding them there with the same title as its `scheduledAs` in `lib/catalogue.ts`.
- **A course full:** its status in `lib/courses.ts` (until the database
  counts places on the live site).
- **Look and feel:** the Heather & Marigold theme in
  `docs/THEME_DESIGN.md` and `app/globals.css`.
- **Database change:** a new numbered file in `supabase/migrations/`, and a
  step in `docs/ADMIN_SETUP.md` to run it.

## How a change goes live

1. Claude makes the change on a branch and opens a pull request into `dev`.
2. Once merged, it's on the sandbox for Tess and Peter to check.
3. Merging `dev` into `main` publishes it to afontraining.co.uk.

## Rules for this site

- Kept separate from the Recept apps, in Tess's accounts, so it can be
  handed over.
- No passwords in the repository or these guides.
