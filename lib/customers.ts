// Customers (Sprint 2 of the Afon build plan, 30 Dec 2026): organisations
// and the people in them, brought in from bookings, bespoke courses and
// outreach contacts who were interested or booked. Each attendee named on a
// booking gets an attendance row for that course date, which the trainer's
// register and Chris's check then mark (lib/attendance.ts).
//
// Matching: an organisation by its NHS or other code when there is one,
// otherwise by its name with case and punctuation ignored ("St. Mary's
// Surgery" = "st marys surgery"). A person by email, otherwise by name
// within the organisation. Mistakes are fixed with Merge on the
// organisation page. Tables: supabase/migrations/0009_customers.sql.
import { emailsIn } from "./admin-data";
import { db } from "./supabase/admin";

export const NOT_SET_UP =
  "Customers aren't set up in the database yet. Ask Peter to run supabase/migrations/0009_customers.sql (see docs/ADMIN_SETUP.md).";

export const tableMissing = (e: { code?: string } | null) => e?.code === "PGRST205" || e?.code === "42P01";

export const SECTORS = {
  gp_practice: "GP practice",
  dental: "Dental practice",
  pharmacy: "Pharmacy",
  care_home: "Care home",
  home_care: "Home care",
  pcn_federation: "PCN or GP federation",
  training_hub: "Training hub",
  health_board: "Health board or ICB",
  other_healthcare: "Other healthcare",
  other: "Other",
} as const;
export type Sector = keyof typeof SECTORS;

/** "St. Mary's Surgery Ltd" → "st marys surgery ltd". */
export function orgKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i;
export function postcodeIn(text: string): string {
  const m = text.match(POSTCODE);
  return m ? `${m[1]} ${m[2]}`.toUpperCase() : "";
}

/** The town in an invoice address: the words beside the postcode, or the line above it. */
export function townIn(address: string): string {
  const lines = (address ?? "").split(/\r?\n|,/).map((l) => l.trim()).filter(Boolean);
  const at = lines.findIndex((l) => POSTCODE.test(l));
  const clean = (l: string) => l.replace(POSTCODE, "").replace(/[,.]+$/, "").trim();
  const ok = (l: string) => !!l && !/\d/.test(l);
  if (at < 0) return lines.length > 1 && ok(lines[lines.length - 1]) ? lines[lines.length - 1] : "";
  const beside = clean(lines[at]);
  if (ok(beside)) return beside;
  for (let i = at - 1; i >= 0; i--) if (ok(lines[i])) return lines[i];
  return "";
}

const GUESSES: [RegExp, Sector][] = [
  [/\b(dental|dentists?|orthodont)/i, "dental"],
  [/\b(pharmacy|chemists?)\b/i, "pharmacy"],
  [/\btraining hub\b/i, "training_hub"],
  [/\b(pcn|primary care network|gp federation|federation)\b/i, "pcn_federation"],
  [/\b(care home|nursing home|residential home|care centre)\b/i, "care_home"],
  [/\b(home care|homecare|domiciliary)\b/i, "home_care"],
  [/\b(health board|icb|integrated care board|nhs trust)\b/i, "health_board"],
  [/\b(surgery|medical practice|medical centre|medical center|health centre|health center|group practice|family practice|gp)\b/i, "gp_practice"],
];
/** A first guess at the type from the organisation's name ("Other" if nothing fits). Chris can change it. */
export function sectorGuess(name: string): Sector {
  return GUESSES.find(([re]) => re.test(name ?? ""))?.[1] ?? "other";
}

/** "Jane Smith, jane@x.nhs.uk" (or "Jane Smith <jane@…>", or just an email) → parts. */
export function splitPerson(line: string): { name: string; email: string } {
  const email = (emailsIn(line)[0] ?? "").toLowerCase();
  let name = email ? line.replace(emailsIn(line)[0], " ") : line;
  name = name.replace(/[<>()[\]]/g, " ").replace(/[,;:|\-–]+\s*$/g, "").replace(/^\s*[,;:|\-–]+/g, "").replace(/\s+/g, " ").trim();
  name = name.replace(/[,;:|]+$/, "").trim();
  if (!name && email) name = email.split("@")[0].replace(/[._]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return { name, email };
}

export const personKey = (p: { email: string; name: string }, orgId: string | null) =>
  p.email ? p.email.toLowerCase() : `${orgId ?? "none"}|${orgKey(p.name)}`;

export type Organisation = {
  id: string;
  name: string;
  sector: Sector;
  orgCode: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  town: string;
  postcode: string;
  nation: string;
  nhsArea: string;
  trainingHub: string;
  notes: string;
  outreachContactId: string | null;
  createdAt: string;
};

export type Person = {
  id: string;
  organisationId: string | null;
  name: string;
  email: string;
  jobTitle: string;
  phone: string;
  notes: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export const toOrg = (r: any): Organisation => ({
  id: r.id,
  name: r.name,
  sector: r.sector in SECTORS ? r.sector : "other",
  orgCode: r.org_code,
  email: r.email,
  phone: r.phone,
  website: r.website,
  address: r.address,
  town: r.town,
  postcode: r.postcode,
  nation: r.nation,
  nhsArea: r.nhs_area,
  trainingHub: r.training_hub,
  notes: r.notes,
  outreachContactId: r.outreach_contact_id,
  createdAt: r.created_at,
});

export const toPerson = (r: any): Person => ({
  id: r.id,
  organisationId: r.organisation_id,
  name: r.name,
  email: r.email,
  jobTitle: r.job_title,
  phone: r.phone,
  notes: r.notes,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Every row of a table, 1,000 at a time. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function all(table: string, columns = "*", filter?: (q: any) => any): Promise<any[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db().from(table).select(columns).order("id").range(from, from + 999);
    if (filter) q = filter(q);
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

export type SyncResult = { organisations: number; people: number; attendance: number; linked: number };

export function describeSync(r: SyncResult): string {
  if (!r.organisations && !r.people && !r.attendance && !r.linked) return "Everything was already in. Nothing new to bring in.";
  return `Brought in ${r.organisations} new ${r.organisations === 1 ? "organisation" : "organisations"}, ${r.people} new ${
    r.people === 1 ? "person" : "people"
  } and ${r.attendance} course ${r.attendance === 1 ? "place" : "places"}; ${r.linked} ${r.linked === 1 ? "booking" : "bookings"} linked.`;
}

type Source = {
  orgName: string;
  orgId: string | null;
  orgFields: Record<string, string>;
  booker: { name: string; email: string; phone: string } | null;
  attendees: string;
  course: { slug: string; title: string; date: string; trainer: string };
  bookingId?: string;
  bespokeId?: string;
};

/** Brings new bookings, bespoke courses and warm outreach contacts into
 *  organisations, people and attendance. Safe to run any number of times. */
export async function syncCustomers(): Promise<SyncResult> {
  const out: SyncResult = { organisations: 0, people: 0, attendance: 0, linked: 0 };
  const orgs = await all("organisations", "id, key, org_code");
  const byKey = new Map<string, string>(orgs.map((o) => [o.key, o.id]));
  const byCode = new Map<string, string>(orgs.filter((o) => o.org_code).map((o) => [o.org_code.toUpperCase(), o.id]));
  const people = new Map<string, string>((await all("people", "id, key")).map((p) => [p.key, p.id]));
  const attended = new Set<string>(
    (await all("attendance", "id, person_id, course_slug, course_date")).map((a) => `${a.person_id}|${a.course_slug}|${a.course_date}`),
  );

  async function org(name: string, fields: Record<string, string>, code = ""): Promise<string | null> {
    const key = orgKey(name);
    if (!key) return null;
    const found = (code && byCode.get(code.toUpperCase())) || byKey.get(key);
    if (found) return found;
    const { data, error } = await db()
      .from("organisations")
      .upsert({ key, name: name.trim(), org_code: code, ...fields }, { onConflict: "key", ignoreDuplicates: false })
      .select("id")
      .single();
    if (error) throw error;
    byKey.set(key, data.id);
    if (code) byCode.set(code.toUpperCase(), data.id);
    out.organisations++;
    return data.id;
  }

  async function person(p: { name: string; email: string; phone?: string }, orgId: string | null): Promise<string | null> {
    if (!p.name && !p.email) return null;
    const key = personKey(p, orgId);
    const found = people.get(key);
    if (found) return found;
    const { data, error } = await db()
      .from("people")
      .upsert({ key, organisation_id: orgId, name: p.name || p.email, email: p.email, phone: p.phone ?? "" }, { onConflict: "key" })
      .select("id")
      .single();
    if (error) throw error;
    people.set(key, data.id);
    out.people++;
    return data.id;
  }

  async function bring(s: Source) {
    const orgId = s.orgId ?? (await org(s.orgName, s.orgFields));
    if (!s.orgId && orgId) {
      if (s.bookingId) await db().from("bookings").update({ organisation_id: orgId }).eq("id", s.bookingId);
      if (s.bespokeId) await db().from("bespoke_courses").update({ organisation_id: orgId }).eq("id", s.bespokeId);
      out.linked++;
    }
    if (s.booker) await person(s.booker, orgId);
    for (const line of s.attendees.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
      const id = await person(splitPerson(line), orgId);
      if (!id) continue;
      const k = `${id}|${s.course.slug}|${s.course.date}`;
      if (attended.has(k)) continue;
      const { error } = await db()
        .from("attendance")
        .upsert(
          {
            person_id: id,
            booking_id: s.bookingId ?? null,
            bespoke_id: s.bespokeId ?? null,
            course_slug: s.course.slug,
            course_title: s.course.title,
            course_date: s.course.date,
            trainer: s.course.trainer,
          },
          { onConflict: "person_id,course_slug,course_date", ignoreDuplicates: true },
        );
      if (error) throw error;
      attended.add(k);
      out.attendance++;
    }
  }

  // 1. Bookings from the website and the admin area (not cancelled).
  for (const b of await all("bookings", "*", (q) => q.neq("status", "cancelled"))) {
    await bring({
      orgName: b.organisation,
      orgId: b.organisation_id,
      orgFields: { sector: sectorGuess(b.organisation), email: b.invoice_email || b.email, phone: b.phone, address: b.invoice_address, town: townIn(b.invoice_address), postcode: postcodeIn(b.invoice_address) },
      booker: { name: b.contact_name, email: String(b.email).toLowerCase(), phone: b.phone },
      attendees: b.attendees,
      course: { slug: b.course_slug, title: b.course_title, date: b.course_date, trainer: b.trainer },
      bookingId: b.id,
    });
  }

  // 2. Bespoke courses run for one organisation.
  for (const c of await all("bespoke_courses")) {
    await bring({
      orgName: c.organisation,
      orgId: c.organisation_id,
      orgFields: { sector: sectorGuess(c.organisation), email: c.invoice_email || c.email, phone: c.phone, address: c.invoice_address || c.location, town: townIn(c.invoice_address || ""), postcode: postcodeIn(c.invoice_address || "") },
      booker: c.contact_name || c.email ? { name: c.contact_name, email: String(c.email).toLowerCase(), phone: c.phone } : null,
      attendees: c.attendees,
      course: { slug: `bespoke:${c.id}`, title: c.title, date: c.date, trainer: c.trainer },
      bespokeId: c.id,
    });
  }

  // 3. Outreach contacts who were interested or booked (if outreach is set up).
  const { data: warm, error } = await db().from("outreach_contacts").select("*").in("status", ["interested", "won"]);
  if (error && !tableMissing(error)) throw error;
  for (const c of warm ?? []) {
    if (c.sector === "trainer") continue;
    const id = await org(
      c.organisation || c.name,
      {
        sector: c.sector in SECTORS ? c.sector : "other",
        email: c.email ?? "",
        phone: c.phone ?? "",
        website: c.website ?? "",
        address: c.address ?? "",
        town: c.town ?? "",
        postcode: c.postcode ?? "",
        nation: c.nation ?? "",
        nhs_area: c.nhs_area ?? "",
        training_hub: c.training_hub ?? "",
        outreach_contact_id: c.id,
      },
      c.org_code ?? "",
    );
    if (id && c.name && c.organisation) await person({ name: c.name, email: (c.email ?? "").toLowerCase(), phone: c.mobile || c.phone }, id);
  }
  // 4. Fill in what earlier passes left blank: the town and postcode from the address, and a
  //    first guess at the type where it is still "Other". Never overwrites what someone typed.
  for (const o of await all("organisations", "id, name, sector, address, town, postcode")) {
    const set: Record<string, string> = {};
    if (!o.town && townIn(o.address ?? "")) set.town = townIn(o.address);
    if (!o.postcode && postcodeIn(o.address ?? "")) set.postcode = postcodeIn(o.address);
    if ((o.sector ?? "other") === "other" && sectorGuess(o.name) !== "other") set.sector = sectorGuess(o.name);
    if (Object.keys(set).length) {
      const { error: e } = await db().from("organisations").update(set).eq("id", o.id);
      if (e) throw e;
    }
  }
  return out;
}

/* ---------- Reads for the pages ---------- */

/** The people keys named on a booking or bespoke course: the booker and each attendee line. */
function bookingPeople(b: { organisation_id: string | null; contact_name?: string; email?: string; attendees?: string }): string[] {
  const list = [{ name: b.contact_name ?? "", email: String(b.email ?? "").toLowerCase() }];
  for (const line of String(b.attendees ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) list.push(splitPerson(line));
  return list.filter((p) => p.name || p.email).map((p) => personKey(p, b.organisation_id));
}

export type OrgRow = Organisation & { bookings: number; people: number; attended: number; lastCourse: string | null };

/** All organisations with their counts, or null if the tables aren't there yet. */
export async function listOrganisations(): Promise<OrgRow[] | null> {
  const { error } = await db().from("organisations").select("id").limit(1);
  if (tableMissing(error)) return null;
  if (error) throw error;
  const [orgs, bookings, bespoke, people, attendance] = await Promise.all([
    all("organisations"),
    all("bookings", "id, organisation_id, course_date, status, contact_name, email, attendees"),
    all("bespoke_courses", "id, organisation_id, date, contact_name, email, attendees"),
    all("people", "id, organisation_id, key"),
    all("attendance", "id, person_id, status, verified_at"),
  ]);
  const orgOf = new Map<string, string | null>(people.map((p) => [p.id, p.organisation_id]));
  const count = new Map<string, { bookings: number; people: number; attended: number; lastCourse: string | null }>();
  const c = (id: string | null) => {
    if (!id) return null;
    if (!count.has(id)) count.set(id, { bookings: 0, people: 0, attended: 0, lastCourse: null });
    return count.get(id)!;
  };
  for (const b of bookings) {
    const x = c(b.organisation_id);
    if (!x || b.status === "cancelled") continue;
    x.bookings++;
    if (!x.lastCourse || b.course_date > x.lastCourse) x.lastCourse = b.course_date;
  }
  for (const b of bespoke) {
    const x = c(b.organisation_id);
    if (!x) continue;
    x.bookings++;
    if (!x.lastCourse || b.date > x.lastCourse) x.lastCourse = b.date;
  }
  // People: everyone filed under the organisation, plus anyone named on its bookings (a
  // person is filed under one organisation, so a booker who books for two still counts in both).
  const seen = new Map<string, Set<string>>();
  const add = (orgId: string | null, key: string) => {
    if (!orgId || !key) return;
    if (!seen.has(orgId)) seen.set(orgId, new Set());
    seen.get(orgId)!.add(key);
  };
  for (const p of people) add(p.organisation_id, p.key);
  for (const b of [...bookings.filter((b) => b.status !== "cancelled"), ...bespoke]) for (const k of bookingPeople(b)) add(b.organisation_id, k);
  for (const [id, keys] of seen) {
    const x = c(id);
    if (x) x.people = keys.size;
  }
  for (const a of attendance) {
    const x = c(orgOf.get(a.person_id) ?? null);
    if (x && a.status === "attended" && a.verified_at) x.attended++;
  }
  return orgs
    .map((o) => ({ ...toOrg(o), ...(count.get(o.id) ?? { bookings: 0, people: 0, attended: 0, lastCourse: null }) }))
    .sort((a, b) => (b.lastCourse ?? "").localeCompare(a.lastCourse ?? "") || a.name.localeCompare(b.name));
}

export type AttendanceRow = {
  id: string;
  personId: string;
  bookingId: string | null;
  bespokeId: string | null;
  courseSlug: string;
  courseTitle: string;
  courseDate: string;
  trainer: string;
  status: "booked" | "attended" | "absent";
  markedBy: string;
  markedAt: string | null;
  verifiedBy: string;
  verifiedAt: string | null;
  verifiedHow: string;
  certificateRef: string | null;
  certificateIssuedAt: string | null;
  certificateEmailedAt: string | null;
  feedbackToken: string | null;
  feedbackSentAt: string | null;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export const toAttendance = (r: any): AttendanceRow => ({
  id: r.id,
  personId: r.person_id,
  bookingId: r.booking_id,
  bespokeId: r.bespoke_id,
  courseSlug: r.course_slug,
  courseTitle: r.course_title,
  courseDate: r.course_date,
  trainer: r.trainer,
  status: r.status,
  markedBy: r.marked_by,
  markedAt: r.marked_at,
  verifiedBy: r.verified_by,
  verifiedAt: r.verified_at,
  verifiedHow: r.verified_how,
  certificateRef: r.certificate_ref,
  certificateIssuedAt: r.certificate_issued_at,
  certificateEmailedAt: r.certificate_emailed_at,
  feedbackToken: r.feedback_token,
  feedbackSentAt: r.feedback_sent_at,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

export const ATTENDANCE_LABELS = {
  booked: "Booked",
  attended: "Attended",
  absent: "Didn't attend",
} as const;

/** In plain words: where an attendance stands. */
export function attendanceState(a: AttendanceRow): string {
  if (a.status === "absent") return "Didn't attend";
  if (a.status === "booked") return "Booked";
  if (!a.verifiedAt) return "Attended (not yet checked)";
  return a.certificateRef ? `Attended, certificate ${a.certificateRef}` : "Attended and checked";
}

export async function loadOrganisation(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db().from("organisations").select("*").eq("id", id).maybeSingle();
  if (tableMissing(error)) return null;
  if (error) throw error;
  if (!data) return null;
  const [bookings, bespoke, people] = await Promise.all([
    db().from("bookings").select("id, organisation_id, reference, course_slug, course_title, course_date, places, status, contact_name, email, attendees").eq("organisation_id", id).order("course_date", { ascending: false }),
    db().from("bespoke_courses").select("id, organisation_id, title, date, places, trainer, contact_name, email, attendees").eq("organisation_id", id).order("date", { ascending: false }),
    db().from("people").select("*").eq("organisation_id", id).order("name"),
  ]);
  for (const r of [bookings, bespoke, people]) if (r.error) throw r.error;
  // Add people named on its bookings who are filed under another organisation.
  const keys = [...new Set([...(bookings.data ?? []).filter((b) => b.status !== "cancelled"), ...(bespoke.data ?? [])].flatMap(bookingPeople))];
  const have = new Set((people.data ?? []).map((p) => p.key));
  const missing = keys.filter((k) => !have.has(k));
  if (missing.length) {
    const more = await db().from("people").select("*").in("key", missing);
    if (more.error) throw more.error;
    people.data = [...(people.data ?? []), ...(more.data ?? [])].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }
  const ids = (people.data ?? []).map((p) => p.id);
  const att = ids.length
    ? await db().from("attendance").select("*").in("person_id", ids).order("course_date", { ascending: false })
    : { data: [], error: null };
  if (att.error) throw att.error;
  return {
    org: toOrg(data),
    bookings: bookings.data ?? [],
    bespoke: bespoke.data ?? [],
    people: (people.data ?? []).map(toPerson),
    attendance: (att.data ?? []).map(toAttendance),
  };
}

export async function loadPerson(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db().from("people").select("*").eq("id", id).maybeSingle();
  if (tableMissing(error)) return null;
  if (error) throw error;
  if (!data) return null;
  const person = toPerson(data);
  const [org, att] = await Promise.all([
    person.organisationId ? db().from("organisations").select("*").eq("id", person.organisationId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    db().from("attendance").select("*").eq("person_id", id).order("course_date", { ascending: false }),
  ]);
  if (att.error) throw att.error;
  return { person, org: org.data ? toOrg(org.data) : null, attendance: (att.data ?? []).map(toAttendance) };
}
