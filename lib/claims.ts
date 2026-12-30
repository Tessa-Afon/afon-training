// Trainer payment claims (Sprint 3 of the Afon build plan, 30 Dec 2026).
// Peter, 23 Dec 2026: trainers are paid through the hub, at first by
// claiming; the share is of income, so attendees must be verified.
//
// A trainer can claim for a course they delivered once Chris has confirmed
// its register (lib/attendance.ts). The claim is worked out for them:
//   open course:  checked attendees × price per person × open share
//   in-house:     agreed course price × in-house share (needs a price)
// Chris approves (or rejects with a reason), the trainer sends their
// invoice, and Chris marks it paid with the trainer's invoice reference.
// The figures are fixed when the claim is made, so a later change of
// share or price doesn't alter it.
import { findBespoke } from "./bespoke";
import { findCourse } from "./courses";
import { db } from "./supabase/admin";
import { tableMissing, type TrainerRow } from "./trainer-hub";

export const CLAIM_STATUS = { claimed: "Waiting for Chris", approved: "Approved: send your invoice", paid: "Paid", rejected: "Not approved" } as const;
export type ClaimStatus = keyof typeof CLAIM_STATUS;

export type Claim = {
  id: string;
  trainerId: string;
  courseSlug: string;
  courseDate: string;
  courseTitle: string;
  kind: "open" | "inhouse";
  attendees: number;
  fees: number;
  sharePercent: number;
  amount: number;
  status: ClaimStatus;
  claimedBy: string;
  claimedAt: string;
  approvedBy: string;
  approvedAt: string | null;
  paidAt: string | null;
  trainerInvoiceRef: string;
  notes: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const toClaim = (r: any): Claim => ({
  id: r.id,
  trainerId: r.trainer_id,
  courseSlug: r.course_slug,
  courseDate: r.course_date,
  courseTitle: r.course_title,
  kind: r.kind,
  attendees: r.attendees,
  fees: Number(r.fees),
  sharePercent: Number(r.share_percent),
  amount: Number(r.amount),
  status: r.status,
  claimedBy: r.claimed_by,
  claimedAt: r.claimed_at,
  approvedBy: r.approved_by,
  approvedAt: r.approved_at,
  paidAt: r.paid_at,
  trainerInvoiceRef: r.trainer_invoice_ref,
  notes: r.notes,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

const money = (n: number) => Math.round(n * 100) / 100;

export type Claimable = {
  courseSlug: string;
  courseDate: string;
  courseTitle: string;
  kind: "open" | "inhouse";
  attendees: number;
  fees: number;
  sharePercent: number;
  amount: number;
  /** Why it can't be claimed yet, or null. */
  blocked: string | null;
};

/** Courses this trainer delivered whose register is done and that have no claim yet. */
export async function claimableFor(t: TrainerRow): Promise<Claimable[] | null> {
  const [att, claims] = await Promise.all([
    db().from("attendance").select("course_slug, course_title, course_date, status, verified_at").eq("trainer", t.name),
    db().from("trainer_claims").select("course_slug, course_date").eq("trainer_id", t.id),
  ]);
  if (tableMissing(att.error) || tableMissing(claims.error)) return null;
  for (const r of [att, claims]) if (r.error) throw r.error;
  const done = new Set((claims.data ?? []).map((c) => `${c.course_slug}|${c.course_date}`));
  const groups = new Map<string, { slug: string; title: string; date: string; rows: { status: string; verified: boolean }[] }>();
  for (const r of att.data ?? []) {
    const k = `${r.course_slug}|${r.course_date}`;
    if (done.has(k)) continue;
    if (!groups.has(k)) groups.set(k, { slug: r.course_slug, title: r.course_title, date: r.course_date, rows: [] });
    groups.get(k)!.rows.push({ status: r.status, verified: Boolean(r.verified_at) });
  }
  const out: Claimable[] = [];
  for (const g of groups.values()) {
    const attendees = g.rows.filter((r) => r.verified && r.status === "attended").length;
    const unchecked = g.rows.some((r) => !r.verified);
    const bespoke = g.slug.match(/^bespoke:(.+)$/);
    let fees = 0;
    let blocked: string | null = unchecked ? "Register not confirmed by Chris yet" : null;
    if (bespoke) {
      const b = await findBespoke(bespoke[1]);
      if (b?.price === null || b?.price === undefined) blocked ??= "No agreed price on the bespoke booking";
      fees = b?.price ?? 0;
    } else {
      const c = findCourse(g.slug);
      if (!c) blocked ??= "Course not found";
      fees = attendees * (c?.pricePerPerson ?? 0);
    }
    if (!unchecked && attendees === 0) blocked = "No checked attendees";
    const share = bespoke ? t.shareInhouse : t.shareOpen;
    out.push({
      courseSlug: g.slug,
      courseDate: g.date,
      courseTitle: g.title,
      kind: bespoke ? "inhouse" : "open",
      attendees,
      fees: money(fees),
      sharePercent: share,
      amount: money((fees * share) / 100),
      blocked,
    });
  }
  return out.sort((a, b) => b.courseDate.localeCompare(a.courseDate));
}

export async function claimsFor(trainerId: string): Promise<Claim[] | null> {
  const { data, error } = await db().from("trainer_claims").select("*").eq("trainer_id", trainerId).order("course_date", { ascending: false });
  if (tableMissing(error)) return null;
  if (error) throw error;
  return (data ?? []).map(toClaim);
}

export type ClaimWithTrainer = Claim & { trainerName: string };

/** Claims not yet paid or rejected, for Chris. */
export async function openClaims(): Promise<ClaimWithTrainer[] | null> {
  const { data, error } = await db().from("trainer_claims").select("*, trainers(name)").in("status", ["claimed", "approved"]).order("claimed_at");
  if (tableMissing(error)) return null;
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...toClaim(r), trainerName: (r.trainers as { name?: string } | null)?.name ?? "" }));
}
