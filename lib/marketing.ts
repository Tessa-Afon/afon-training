// Research and Marketing (30 Dec 2026). Peter: Research holds the target
// markets (GP practices, training hubs, dental practices, care homes, new
// trainers, other) and feeds Marketing, which is worked one market at a time
// in batches of 20: check emails, send, calls. The next 20 appear only when
// every contact in the batch is emailed, on the phone list, set aside or
// stopped (replied, unsubscribed…); replies show whenever they arrive.
// Each market is an outreach "stream" (its own wording); new trainers are
// recruitment (kind 'recruitment'), kept apart from the selling markets.
import { callable } from "./outreach-phones";
import {
  STOPPED,
  dueNow,
  loadStreamData,
  tableMissing,
  waitingReason,
  type Contact,
  type Step,
  type Stream,
} from "./outreach";
import { db } from "./supabase/admin";

export const BATCH_SIZE = 20;

export type Market = Stream & { kind: "sales" | "recruitment" };

const usableEmail = (c: Contact) => Boolean(c.email) && c.emailType !== "clinical";

/** Done with, as far as the batch goes. */
export function batchDone(c: Contact): boolean {
  return c.stage === "phone" || c.stage === "set_aside" || c.lastStep >= 1 || STOPPED.includes(c.status);
}

const CONFIDENCE_ORDER = { high: 0, medium: 1, low: 2, unknown: 3 } as const;

/** Research order: a usable email first, then the best-researched, then oldest. */
function researchOrder(a: Contact, b: Contact) {
  return (
    Number(usableEmail(b)) - Number(usableEmail(a)) ||
    CONFIDENCE_ORDER[a.emailConfidence] - CONFIDENCE_ORDER[b.emailConfidence] ||
    a.createdAt.localeCompare(b.createdAt)
  );
}

/** Every market, or null if outreach (or 0012) isn't set up. */
export async function loadMarkets(): Promise<Market[] | null> {
  const { data, error } = await db().from("outreach_streams").select("*").order("sort");
  if (tableMissing(error)) return null;
  if (error) throw error;
  return (data ?? []).map((r) => ({ id: r.id, name: r.name, who: r.who, footerReason: r.footer_reason, kind: r.kind === "recruitment" ? "recruitment" : "sales" }));
}

export type Batch = { id: string; number: number; startedAt: string; startedBy: string };

export type MarketView = {
  market: Market;
  steps: Step[];
  batch: Batch | null;
  /** The batch's contacts (empty if none open). */
  inBatch: Contact[];
  done: number;
  /** Step 1: still to check (have an email) and still to find (no usable email). */
  toCheck: Contact[];
  toFind: Contact[];
  /** Step 2: due an email now, across the market (this batch and follow-ups). */
  dueCount: number;
  dueInBatch: number;
  /** Confirmed in this batch but not sent, with the reason (wording, partnership…). */
  held: { contact: Contact; reason: string }[];
  /** Step 3: this batch's phone list, callable now, and how many await a TPS check. */
  calls: Contact[];
  callsUnchecked: number;
  /** Phone-list contacts from earlier batches still open. */
  callsEarlier: number;
  /** Not yet in any batch, still to research. */
  waiting: number;
  nextNumber: number;
  /** Batches need 0012. */
  batchesOn: boolean;
};

export async function loadMarket(market: Market, now = Date.now()): Promise<MarketView> {
  const { steps, contacts, suppressed } = await loadStreamData(market.id);
  const b = await db().from("outreach_batches").select("*").eq("stream_id", market.id).order("number", { ascending: false }).limit(1);
  const batchesOn = !tableMissing(b.error);
  if (b.error && batchesOn) throw b.error;
  const last = b.data?.[0];
  const batch: Batch | null = last && !last.finished_at ? { id: last.id, number: last.number, startedAt: last.started_at, startedBy: last.started_by } : null;
  const batchIdOf = (c: Contact) => c.batchId;
  const inBatch = batch ? contacts.filter((c) => batchIdOf(c) === batch.id) : [];
  const due = dueNow(steps, contacts, suppressed, now);
  const dueIds = new Set(due.map((d) => d.contact.id));
  const open = (c: Contact) => !["won", "not_interested", "unsubscribed"].includes(c.status);
  return {
    market,
    steps,
    batch,
    inBatch,
    done: inBatch.filter(batchDone).length,
    toCheck: inBatch.filter((c) => c.stage === "sourced" && usableEmail(c)).sort(researchOrder),
    toFind: inBatch.filter((c) => c.stage === "sourced" && !usableEmail(c)),
    dueCount: due.length,
    dueInBatch: inBatch.filter((c) => dueIds.has(c.id)).length,
    held: inBatch
      .filter((c) => c.stage === "email_confirmed" && !batchDone(c) && !dueIds.has(c.id))
      .map((c) => ({ contact: c, reason: waitingReason(c, steps, suppressed, now) })),
    calls: inBatch.filter((c) => c.stage === "phone" && open(c) && (c.phone || c.mobile) && callable(c)),
    callsUnchecked: inBatch.filter((c) => c.stage === "phone" && open(c) && (c.phone || c.mobile) && !callable(c)).length,
    callsEarlier: contacts.filter((c) => c.stage === "phone" && open(c) && (c.phone || c.mobile) && callable(c) && (!batch || batchIdOf(c) !== batch.id)).length,
    waiting: contacts.filter((c) => c.stage === "sourced" && !batchIdOf(c)).length,
    nextNumber: (last?.number ?? 0) + 1,
    batchesOn,
  };
}

/** Research figures per market, for the Research tab. */
export async function researchSummary(market: Market) {
  const { contacts } = await loadStreamData(market.id);
  const batched = (c: Contact) => Boolean(c.batchId);
  return {
    total: contacts.length,
    toResearch: contacts.filter((c) => c.stage === "sourced" && !batched(c)).length,
    withEmail: contacts.filter((c) => c.stage === "sourced" && !batched(c) && usableEmail(c)).length,
    inMarketing: contacts.filter(batched).length,
    emailed: contacts.filter((c) => c.lastStep >= 1).length,
    phone: contacts.filter((c) => c.stage === "phone").length,
    setAside: contacts.filter((c) => c.stage === "set_aside").length,
    interested: contacts.filter((c) => ["interested", "won"].includes(c.status)).length,
  };
}

/** The next batch: the best-researched contacts not yet in one. */
export async function pickNext(marketId: string): Promise<string[]> {
  const { contacts } = await loadStreamData(marketId);
  return contacts
    .filter((c) => c.stage === "sourced" && !c.batchId)
    .sort(researchOrder)
    .slice(0, BATCH_SIZE)
    .map((c) => c.id);
}
