// Outreach "Today" (23 Dec 2026, Sprint 1 of the Afon build plan): one page
// that tells Chris what to do today, in order, across every list:
// 1. replies to record, 2. emails to check, 3. batches to send, 4. calls.
// Read only; the buttons on the page use the usual outreach actions.
import { callable } from "./outreach-phones";
import {
  DAILY_LIMIT,
  SENDS_FOR_REAL,
  dueNow,
  loadStreamData,
  sentToday,
  tableMissing,
  toContact,
  type Contact,
  type Stream,
} from "./outreach";
import { db } from "./supabase/admin";
import { TPS_CONFIGURED } from "./tps";

/** How many of each kind the page shows before "and N more". */
export const TODAY_SHOW = 8;
/** Contacts emailed within this many days count as "might have replied". */
export const REPLY_DAYS = 21;

const CONFIDENCE_ORDER = { high: 0, medium: 1, low: 2, unknown: 3 } as const;

export type TodayContact = Contact & { streamName: string };
export type TodaySend = {
  stream: Stream;
  due: number;
  /** The wording of the step they're due isn't approved yet. */
  blocked: number;
};

export type Today = {
  /** Emailed recently and not heard from: replies get recorded here. */
  replies: TodayContact[];
  /** Researched with an email, waiting to be checked (best first). */
  toCheck: TodayContact[];
  toCheckTotal: number;
  /** Researched with no usable email: find one, or move to the phone list. */
  noEmail: { stream: Stream; count: number }[];
  sends: TodaySend[];
  sentToday: number;
  roomToday: number;
  /** On the phone list with a number that's been checked in the last 28 days. */
  calls: TodayContact[];
  callsTotal: number;
  /** On the phone list but the number isn't checked (or the check is older than 28 days). */
  callsUnchecked: number;
  tpsOn: boolean;
};

const usableEmail = (c: Contact) => Boolean(c.email) && c.emailType !== "clinical";

/** Everything the Today page needs, or null when outreach isn't set up. */
export async function loadToday(now = Date.now()): Promise<Today | null> {
  const { data: rows, error } = await db().from("outreach_streams").select("*").order("sort");
  if (tableMissing(error)) return null;
  if (error) throw error;

  const out: Today = {
    replies: [],
    toCheck: [],
    toCheckTotal: 0,
    noEmail: [],
    sends: [],
    sentToday: 0,
    roomToday: DAILY_LIMIT,
    calls: [],
    callsTotal: 0,
    callsUnchecked: 0,
    tpsOn: TPS_CONFIGURED,
  };
  const since = now - REPLY_DAYS * 86_400_000;

  for (const r of rows ?? []) {
    const stream: Stream = { id: r.id, name: r.name, who: r.who, footerReason: r.footer_reason };
    const { steps, contacts, suppressed } = await loadStreamData(stream.id);
    const tag = (c: Contact): TodayContact => ({ ...c, streamName: stream.name });

    for (const c of contacts) {
      if (c.status === "contacted" && c.lastSentAt && new Date(c.lastSentAt).getTime() >= since) out.replies.push(tag(c));
      if (c.stage === "sourced" && usableEmail(c)) out.toCheck.push(tag(c));
      if (c.stage === "phone" && (c.phone || c.mobile) && !["won", "not_interested", "unsubscribed"].includes(c.status)) {
        if (callable(c)) out.calls.push(tag(c));
        else out.callsUnchecked++;
      }
    }
    const noEmail = contacts.filter((c) => c.stage === "sourced" && !usableEmail(c)).length;
    if (noEmail) out.noEmail.push({ stream, count: noEmail });

    // Due now with approved wording, plus those held up only by unapproved wording.
    const due = dueNow(steps, contacts, suppressed, now).length;
    const allApproved = steps.map((s) => ({ ...s, approved: true }));
    const blocked = dueNow(allApproved, contacts, suppressed, now).length - due;
    if (due || blocked) out.sends.push({ stream, due, blocked });
  }

  out.replies.sort((a, b) => (b.lastSentAt ?? "").localeCompare(a.lastSentAt ?? ""));
  out.toCheck.sort(
    (a, b) =>
      CONFIDENCE_ORDER[a.emailConfidence] - CONFIDENCE_ORDER[b.emailConfidence] ||
      a.createdAt.localeCompare(b.createdAt),
  );
  out.toCheckTotal = out.toCheck.length;
  out.toCheck = out.toCheck.slice(0, TODAY_SHOW);
  out.callsTotal = out.calls.length;
  out.calls = out.calls.slice(0, TODAY_SHOW);

  out.sentToday = await sentToday();
  out.roomToday = SENDS_FOR_REAL ? Math.max(0, DAILY_LIMIT - out.sentToday) : DAILY_LIMIT;
  return out;
}

/** A web search that usually finds the organisation's own contact page. */
export function searchLink(c: Pick<Contact, "organisation" | "town" | "postcode">): string {
  const q = [c.organisation, c.town || c.postcode, "contact email"].filter(Boolean).join(" ");
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

/** Finds contacts on any list by email address or organisation (for recording a reply). */
export async function findContacts(q: string): Promise<TodayContact[]> {
  const term = q.trim().replace(/[%,()*"\\]/g, " ").trim().slice(0, 100);
  if (term.length < 3) return [];
  const [{ data, error }, { data: streams }] = await Promise.all([
    db()
      .from("outreach_contacts")
      .select("*")
      .or(`email.ilike."*${term}*",organisation.ilike."*${term}*",name.ilike."*${term}*"`)
      .order("last_sent_at", { ascending: false, nullsFirst: false })
      .limit(20),
    db().from("outreach_streams").select("id, name"),
  ]);
  if (tableMissing(error)) return [];
  if (error) throw error;
  const names = new Map((streams ?? []).map((s) => [s.id as string, s.name as string]));
  return (data ?? []).map((r) => ({ ...toContact(r), streamName: names.get(r.stream_id) ?? "" }));
}
