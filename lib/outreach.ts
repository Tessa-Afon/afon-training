// Outreach (21 Dec 2026): Afon's own version of the Recept outreach in
// ControlNow, run by Chris from Admin → Outreach. Server only: it uses the
// service-role database client.
//
// How it works:
// - Three streams (training hubs, practices and care providers, trainers),
//   each with numbered steps: 1 the invitation, 2 the follow-up.
// - A step sends only once an owner or admin has approved its wording; any
//   later edit withdraws the approval (checked by a hash of subject + body).
// - A contact is due step 1 while "To contact", and step k+1 once step k
//   went out at least the step's gap in days ago. Replies, bookings, "not
//   interested", bounces and unsubscribes stop the sequence.
// - Steps marked "Companies and public bodies only" skip partnerships,
//   sole traders and unknowns (email marketing rules: GP partnerships in
//   England count as individuals and need consent first).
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
  organisation: string;
  name: string;
  email: string;
  phone: string;
  website: string;
  area: string;
  legalForm: LegalForm;
  status: Status;
  notes: string;
  source: string;
  lastStep: number;
  lastSentAt: string | null;
  createdAt: string;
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
  organisation: r.organisation,
  name: r.name,
  email: r.email,
  phone: r.phone,
  website: r.website,
  area: r.area,
  legalForm: r.legal_form,
  status: r.status,
  notes: r.notes,
  source: r.source,
  lastStep: r.last_step,
  lastSentAt: r.last_sent_at,
  createdAt: r.created_at,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

export type StreamSummary = Stream & { counts: Partial<Record<Status, number>>; total: number; due: number; stepsApproved: number; steps: number };

/** All streams with their counts, or null if the tables aren't there yet. */
export async function loadStreams(): Promise<StreamSummary[] | null> {
  const { data: streams, error } = await db().from("outreach_streams").select("*").order("sort");
  if (tableMissing(error)) return null;
  if (error) throw error;
  const out: StreamSummary[] = [];
  for (const s of streams ?? []) {
    const { steps, contacts, suppressed } = await loadStreamData(s.id);
    const counts: Partial<Record<Status, number>> = {};
    for (const c of contacts) counts[c.status] = (counts[c.status] ?? 0) + 1;
    out.push({
      id: s.id,
      name: s.name,
      who: s.who,
      footerReason: s.footer_reason,
      counts,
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
    db().from("outreach_contacts").select("*").eq("stream_id", streamId).order("created_at", { ascending: false }),
    db().from("outreach_unsubscribes").select("email"),
  ]);
  for (const r of [steps, contacts, unsubs]) if (r.error) throw r.error;
  return {
    steps: (steps.data ?? []).map(toStep),
    contacts: (contacts.data ?? []).map(toContact),
    suppressed: new Set((unsubs.data ?? []).map((u) => String(u.email).toLowerCase())),
  };
}

export type Due = { contact: Contact; step: Step };

/** The step a contact is due now, or null (not yet, finished or stopped). */
export function dueStep(c: Contact, steps: Step[], suppressed: Set<string>, now = Date.now()): Step | null {
  if (STOPPED.includes(c.status) || suppressed.has(c.email.toLowerCase())) return null;
  const next = steps.find((s) => s.position === c.lastStep + 1);
  if (!next || !next.approved) return null;
  if (next.audience === "company" && !CORPORATE.includes(c.legalForm)) return null;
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
    if (step) out.push({ contact, step });
  }
  return out;
}

/** Why a contact isn't due, in plain words (for the contacts table). */
export function waitingReason(c: Contact, steps: Step[], suppressed: Set<string>, now = Date.now()): string {
  if (suppressed.has(c.email.toLowerCase()) && c.status !== "unsubscribed") return "Unsubscribed";
  if (STOPPED.includes(c.status)) return "Stopped";
  const next = steps.find((s) => s.position === c.lastStep + 1);
  if (!next) return "All steps sent";
  if (!next.approved) return `Waiting for ${next.name || `step ${next.position}`} to be approved`;
  if (next.audience === "company" && !CORPORATE.includes(c.legalForm))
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
export function compose(stream: Stream, step: Step, c: Contact) {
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

/* ---------- Adding many contacts ---------- */

export const CSV_COLUMNS = ["organisation", "name", "email", "phone", "website", "area", "legal_form", "notes"] as const;

export type NewContact = Record<(typeof CSV_COLUMNS)[number], string>;

/** Reads pasted rows (CSV or tab-separated from a spreadsheet) with a header row. */
export function parseContacts(text: string): { rows: NewContact[]; problems: string[] } {
  const lines = splitRows(text.trim());
  if (lines.length < 2) return { rows: [], problems: ["Paste a header row and at least one contact."] };
  const header = lines[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  if (!header.includes("email")) return { rows: [], problems: ["The header row needs an email column."] };
  const rows: NewContact[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  lines.slice(1).forEach((cells, i) => {
    if (cells.every((x) => !x.trim())) return;
    const row = Object.fromEntries(CSV_COLUMNS.map((k) => [k, (cells[header.indexOf(k)] ?? "").trim()])) as NewContact;
    row.email = row.email.toLowerCase();
    // Blank type: guess from the name (e.g. "Ltd", "NHS"); Chris can correct it.
    row.legal_form = normaliseForm(row.legal_form || row.organisation);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) problems.push(`Row ${i + 2}: "${row.email || "(blank)"}" isn't an email address, so it was left out.`);
    else if (seen.has(row.email)) problems.push(`Row ${i + 2}: ${row.email} appears twice; kept the first.`);
    else {
      seen.add(row.email);
      rows.push(row);
    }
  });
  return { rows, problems };
}

function normaliseForm(v: string): LegalForm {
  const s = v.trim().toLowerCase();
  if (!s) return "unknown";
  if (s in LEGAL_FORMS) return s as LegalForm;
  if (/\bllp\b/.test(s)) return "llp";
  if (/\b(ltd|limited|plc|cic|company)\b/.test(s)) return "company";
  if (/\b(nhs|icb|trust|hub|council|public|board|government)\b/.test(s)) return "public_body";
  if (/charit/.test(s)) return "charity";
  if (/partner/.test(s)) return "partnership";
  if (/sole/.test(s)) return "sole_trader";
  return "unknown";
}

function splitRows(text: string): string[][] {
  const tab = text.split("\n")[0].includes("\t");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === (tab ? "\t" : ",")) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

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
