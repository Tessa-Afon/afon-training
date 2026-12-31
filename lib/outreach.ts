// Outreach (21 Dec 2026): Afon's own version of the Recept outreach in
// ControlNow, run by Chris from Admin → Outreach. Server only: it uses the
// service-role database client.
//
// How it works:
// - Three streams (training hubs, practices and care providers, trainers),
//   each with numbered steps: 1 the invitation, 2 the follow-up.
// - A step sends only once an owner or admin has approved its wording; any
//   later edit withdraws the approval (checked by a hash of subject + body).
// - Source first, check, then email (Peter, 22 Dec 2026): research comes in
//   as "Sourced" and is never emailed. Only contacts whose address has been
//   confirmed ("Email confirmed") are sent anything; those checked with no
//   confirmed email go on the phone list (TPS/CTPS checked: see
//   lib/outreach-phones.ts).
// - A contact is due step 1 while "To contact", and step k+1 once step k
//   went out at least the step's gap in days ago. Replies, bookings, "not
//   interested", bounces and unsubscribes stop the sequence.
// - Steps marked "Companies and public bodies only" skip partnerships,
//   sole traders and unknowns (email marketing rules: GP partnerships in
//   England count as individuals and need consent first). Scottish
//   partnerships are legal persons, so count as organisations. Clinical
//   mailboxes are never sent marketing.
// - On the sandbox nothing goes to a contact: each message goes to the
//   person pressing Send, marked as a test.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./supabase/admin";
import { IS_LIVE } from "./site-gate";
import { POSTAL_ADDRESS, SITE_NAME, TESS_EMAIL } from "./site";

export const SITE = (process.env.SITE_URL || "https://www.afontraining.co.uk").replace(/\/$/, "");

/** Most emails one press of Send may go to, and per day across all streams. */
export const BATCH_LIMIT = 40;
export const DAILY_LIMIT = 100;

export const STATUSES = {
  to_contact: "To contact",
  contacted: "Contacted",
  replied: "Replied",
  interested: "Interested",
  won: "Booked",
  not_interested: "Not interested",
  bounced: "Bounced",
  unsubscribed: "Unsubscribed",
} as const;
export type Status = keyof typeof STATUSES;
/** Statuses that stop any further emails. */
export const STOPPED: Status[] = ["replied", "interested", "won", "not_interested", "bounced", "unsubscribed"];

export const LEGAL_FORMS = {
  company: "Company (Ltd, plc, CIC)",
  llp: "LLP",
  public_body: "NHS or public body",
  charity: "Charity",
  partnership: "Partnership",
  sole_trader: "Sole trader",
  unknown: "Not known",
} as const;
export type LegalForm = keyof typeof LEGAL_FORMS;
const CORPORATE: LegalForm[] = ["company", "llp", "public_body", "charity"];

export const STAGES = {
  sourced: "Sourced (not checked)",
  email_confirmed: "Email confirmed",
  phone: "Phone follow-up",
  set_aside: "Set aside",
} as const;
export type Stage = keyof typeof STAGES;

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
  trainer: "Trainer",
  other: "Other",
} as const;
export type Sector = keyof typeof SECTORS;

export const EMAIL_TYPES = {
  general: "General enquiries",
  admin: "Admin",
  manager: "Practice or business manager",
  clinical: "Clinical (never sent marketing)",
  personal: "A named person",
  unknown: "Not known",
} as const;
export type EmailType = keyof typeof EMAIL_TYPES;

export const CONFIDENCE = { high: "High", medium: "Medium", low: "Low", unknown: "Not known" } as const;
export type Confidence = keyof typeof CONFIDENCE;

export const NATIONS = ["England", "Scotland", "Wales", "Northern Ireland"] as const;

/** Counts as an organisation under the email marketing rules. */
export const isCorporate = (c: Pick<Contact, "legalForm" | "nation">) =>
  CORPORATE.includes(c.legalForm) || (c.legalForm === "partnership" && c.nation === "Scotland");

export type Stream = { id: string; name: string; who: string; footerReason: string };

export type Step = {
  id: string;
  streamId: string;
  position: number;
  name: string;
  subject: string;
  body: string;
  gapDays: number;
  audience: "all" | "company";
  approvedAt: string | null;
  approvedBy: string | null;
  approved: boolean;
};

export type Contact = {
  id: string;
  streamId: string;
  sector: Sector;
  organisation: string;
  name: string;
  jobTitle: string;
  email: string | null;
  emailType: EmailType;
  emailSource: string;
  emailConfidence: Confidence;
  emailCheckedOn: string | null;
  stage: Stage;
  confirmedSource: string;
  confirmedBy: string;
  confirmedAt: string | null;
  phone: string;
  mobile: string;
  tpsCheckedAt: string | null;
  website: string;
  address: string;
  town: string;
  postcode: string;
  nation: string;
  area: string;
  orgCode: string;
  codeType: string;
  nhsArea: string;
  subArea: string;
  clusterPcn: string;
  trainingHub: string;
  size: number | null;
  sizeUnit: string;
  contractType: string;
  extra: Record<string, string>;
  legalForm: LegalForm;
  status: Status;
  notes: string;
  source: string;
  lastStep: number;
  lastSentAt: string | null;
  createdAt: string;
  /** Marketing batch (0012), null when not in one. */
  batchId: string | null;
};

export type Send = { id: string; email: string; subject: string; sentAt: string; sentBy: string; ok: boolean; test: boolean; error: string | null };

export const NOT_SET_UP =
  "Outreach isn't set up in the database yet. Ask Peter to run supabase/migrations/0007_outreach.sql (see docs/ADMIN_SETUP.md).";

/** Missing table: PostgREST says PGRST205, Postgres says 42P01. */
export const tableMissing = (e: { code?: string } | null) => e?.code === "PGRST205" || e?.code === "42P01";

export const stepHash = (subject: string, body: string) =>
  createHash("sha256").update(`${subject}\n\n${body}`).digest("hex");

/* eslint-disable @typescript-eslint/no-explicit-any */
const toStep = (r: any): Step => ({
  id: r.id,
  streamId: r.stream_id,
  position: r.position,
  name: r.name,
  subject: r.subject,
  body: r.body,
  gapDays: r.gap_days,
  audience: r.audience,
  approvedAt: r.approved_at,
  approvedBy: r.approved_by,
  approved: Boolean(r.approved_at && r.approved_hash === stepHash(r.subject, r.body)),
});

export const toContact = (r: any): Contact => ({
  id: r.id,
  streamId: r.stream_id,
  sector: r.sector,
  organisation: r.organisation,
  name: r.name,
  jobTitle: r.job_title,
  email: r.email,
  emailType: r.email_type,
  emailSource: r.email_source,
  emailConfidence: r.email_confidence,
  emailCheckedOn: r.email_checked_on,
  stage: r.stage,
  confirmedSource: r.confirmed_source,
  confirmedBy: r.confirmed_by,
  confirmedAt: r.confirmed_at,
  phone: r.phone,
  mobile: r.mobile,
  tpsCheckedAt: r.tps_checked_at,
  website: r.website,
  address: r.address,
  town: r.town,
  postcode: r.postcode,
  nation: r.nation,
  area: r.area,
  orgCode: r.org_code,
  codeType: r.code_type,
  nhsArea: r.nhs_area,
  subArea: r.sub_area,
  clusterPcn: r.cluster_pcn,
  trainingHub: r.training_hub,
  size: r.size,
  sizeUnit: r.size_unit,
  contractType: r.contract_type,
  extra: r.extra ?? {},
  legalForm: r.legal_form,
  status: r.status,
  notes: r.notes,
  source: r.source,
  lastStep: r.last_step,
  lastSentAt: r.last_sent_at,
  createdAt: r.created_at,
  batchId: r.batch_id ?? null,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

export type StreamSummary = Stream & {
  counts: Partial<Record<Status, number>>;
  stages: Partial<Record<Stage, number>>;
  total: number;
  due: number;
  stepsApproved: number;
  steps: number;
};

/** All streams with their counts, or null if the tables aren't there yet. */
export async function loadStreams(): Promise<StreamSummary[] | null> {
  const { data: streams, error } = await db().from("outreach_streams").select("*").order("sort");
  if (tableMissing(error)) return null;
  if (error) throw error;
  const out: StreamSummary[] = [];
  for (const s of streams ?? []) {
    const { steps, contacts, suppressed } = await loadStreamData(s.id);
    const counts: Partial<Record<Status, number>> = {};
    const stages: Partial<Record<Stage, number>> = {};
    for (const c of contacts) {
      counts[c.status] = (counts[c.status] ?? 0) + 1;
      stages[c.stage] = (stages[c.stage] ?? 0) + 1;
    }
    out.push({
      id: s.id,
      name: s.name,
      who: s.who,
      footerReason: s.footer_reason,
      counts,
      stages,
      total: contacts.length,
      due: dueNow(steps, contacts, suppressed).length,
      steps: steps.length,
      stepsApproved: steps.filter((x) => x.approved).length,
    });
  }
  return out;
}

export async function loadStream(id: string): Promise<Stream | null> {
  const { data, error } = await db().from("outreach_streams").select("*").eq("id", id).maybeSingle();
  if (tableMissing(error)) return null;
  if (error) throw error;
  return data ? { id: data.id, name: data.name, who: data.who, footerReason: data.footer_reason } : null;
}

/** A stream's steps (in order), contacts and the unsubscribed addresses among them. */
export async function loadStreamData(streamId: string) {
  const [steps, contacts, unsubs] = await Promise.all([
    db().from("outreach_steps").select("*").eq("stream_id", streamId).order("position"),
    allContacts(streamId),
    db().from("outreach_unsubscribes").select("email"),
  ]);
  for (const r of [steps, unsubs]) if (r.error) throw r.error;
  return {
    steps: (steps.data ?? []).map(toStep),
    contacts: contacts.map(toContact),
    suppressed: new Set((unsubs.data ?? []).map((u) => String(u.email).toLowerCase())),
  };
}

/** Every contact on a stream, newest first (Supabase returns 1,000 rows at a time). */
export async function allContacts(streamId: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db()
      .from("outreach_contacts")
      .select("*")
      .eq("stream_id", streamId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

export type Due = { contact: Contact & { email: string }; step: Step };

/** The step a contact is due now, or null (not yet, finished or stopped). */
export function dueStep(c: Contact, steps: Step[], suppressed: Set<string>, now = Date.now()): Step | null {
  if (c.stage !== "email_confirmed" || !c.email || c.emailType === "clinical") return null;
  if (STOPPED.includes(c.status) || suppressed.has(c.email.toLowerCase())) return null;
  const next = steps.find((s) => s.position === c.lastStep + 1);
  if (!next || !next.approved) return null;
  if (next.audience === "company" && !isCorporate(c)) return null;
  if (c.lastStep > 0) {
    if (!c.lastSentAt) return null;
    const waited = (now - new Date(c.lastSentAt).getTime()) / 86_400_000;
    if (waited < next.gapDays) return null;
  }
  return next;
}

export function dueNow(steps: Step[], contacts: Contact[], suppressed: Set<string>, now = Date.now()): Due[] {
  const out: Due[] = [];
  // Oldest first, so the list is worked through in the order it was added.
  for (const contact of [...contacts].reverse()) {
    const step = dueStep(contact, steps, suppressed, now);
    if (step) out.push({ contact: contact as Contact & { email: string }, step });
  }
  return out;
}

/** Why a contact isn't due, in plain words (for the contacts table). */
export function waitingReason(c: Contact, steps: Step[], suppressed: Set<string>, now = Date.now()): string {
  if (c.email && suppressed.has(c.email.toLowerCase()) && c.status !== "unsubscribed") return "Unsubscribed";
  if (STOPPED.includes(c.status)) return "Stopped";
  if (c.stage === "sourced") return "Check first: confirm the email, or move to the phone list";
  if (c.stage === "phone") return "Phone, text or WhatsApp";
  if (c.stage === "set_aside") return "Set aside";
  if (!c.email) return "No email";
  if (c.emailType === "clinical") return "Clinical mailbox: never emailed";
  const next = steps.find((s) => s.position === c.lastStep + 1);
  if (!next) return "All steps sent";
  if (!next.approved) return `Waiting for ${next.name || `step ${next.position}`} to be approved`;
  if (next.audience === "company" && !isCorporate(c))
    return c.legalForm === "unknown"
      ? "Set the type of organisation first"
      : "Not emailed: needs their agreement first (not a company or public body)";
  if (c.lastStep > 0 && c.lastSentAt) {
    const when = new Date(new Date(c.lastSentAt).getTime() + next.gapDays * 86_400_000);
    if (when.getTime() > now) return `${next.name || `Step ${next.position}`} due ${when.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
  }
  return "Due now";
}

/** Emails sent today (not tests), for the daily limit. */
export async function sentToday(): Promise<number> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const { count, error } = await db()
    .from("outreach_sends")
    .select("id", { count: "exact", head: true })
    .eq("test", false)
    .gte("sent_at", start.toISOString());
  if (error) throw error;
  return count ?? 0;
}

/** Fills {{name}}, {{first_name}} and {{organisation}}. */
export function render(template: string, c: Pick<Contact, "name" | "organisation">): string {
  const first = c.name.trim().split(/\s+/)[0] ?? "";
  return template
    .replaceAll("{{name}}", c.name.trim() || "there")
    .replaceAll("{{first_name}}", first || "there")
    .replaceAll("{{organisation}}", c.organisation.trim() || "your organisation");
}

/* ---------- Unsubscribe links ---------- */

const SECRET = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const b64 = (s: string) => Buffer.from(s).toString("base64url");

export function unsubscribeToken(email: string): string {
  return createHmac("sha256", `${SECRET}:afon-unsubscribe`).update(email.toLowerCase()).digest("base64url").slice(0, 32);
}

export function checkToken(email: string, token: string): boolean {
  const want = Buffer.from(unsubscribeToken(email));
  const got = Buffer.from(token);
  return Boolean(SECRET) && want.length === got.length && timingSafeEqual(want, got);
}

const unsubQuery = (email: string) => `e=${b64(email.toLowerCase())}&t=${unsubscribeToken(email)}`;
export const unsubscribeUrl = (email: string) => `${SITE}/unsubscribe?${unsubQuery(email)}`;
/** For mail apps' own Unsubscribe button (one-click POST). */
export const oneClickUrl = (email: string) => `${SITE}/api/unsubscribe?${unsubQuery(email)}`;

export function decodeEmail(e: string): string {
  try {
    return Buffer.from(e, "base64url").toString("utf8");
  } catch {
    return "";
  }
}

/** The finished message for one contact: wording, then the footer the
 *  email rules require (who we are, why they're getting it, how to stop). */
export function compose(stream: Stream, step: Step, c: Pick<Contact, "name" | "organisation"> & { email: string }) {
  const unsub = unsubscribeUrl(c.email);
  const text = `${render(step.body, c).trim()}

--
${SITE_NAME}, ${POSTAL_ADDRESS}
You're receiving this because ${stream.footerReason}.
Don't want these emails? Unsubscribe: ${unsub}
Privacy notice: ${SITE}/privacy`;
  return {
    subject: render(step.subject, c),
    text,
    headers: { "List-Unsubscribe": `<${oneClickUrl(c.email)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/** Whether real contacts can be emailed from this deploy. */
export const SENDS_FOR_REAL = IS_LIVE;

/** Outreach goes out in Tess's name; replies come to her. */
export const OUTREACH_FROM = process.env.OUTREACH_FROM ?? `Tess Clarke, ${SITE_NAME} <${TESS_EMAIL}>`;

/** Stops all outreach to an address, for good. */
export async function unsubscribe(email: string, how: string): Promise<void> {
  const e = email.trim().toLowerCase();
  const { error } = await db().from("outreach_unsubscribes").upsert({ email: e, how }, { onConflict: "email", ignoreDuplicates: true });
  if (error) throw error;
  const { error: e2 } = await db()
    .from("outreach_contacts")
    .update({ status: "unsubscribed", updated_at: new Date().toISOString() })
    .ilike("email", e);
  if (e2) throw e2;
}

/** "Where you saw it" choices when confirming an email (Peter, 30 Dec 2026:
 *  typing it every time is clunky). "other" takes a typed answer. */
export const CONFIRM_SOURCES = [
  "Their website: Contact us page",
  "Their website: another page",
  "NHS directory (NHS inform, NHS.uk, health board site)",
  "Phoned them and they confirmed it",
  "They've emailed us from it",
] as const;

/** The "where you saw it" answer from a form: the choice, or the typed text for Other. */
export function confirmSourceFrom(form: FormData): string {
  const pick = String(form.get("confirmed_source") ?? "").trim();
  if (pick === "other" || !pick) return String(form.get("confirmed_source_other") ?? "").trim().slice(0, 300);
  return pick.slice(0, 300);
}
