// Attendance registers (Sprint 2 of the Afon build plan, 30 Dec 2026).
//
// Every attendee named on a booking has an attendance row (lib/customers.ts).
// After the course:
//   1. the trainer marks each person Attended or Didn't attend (and adds
//      anyone who came but wasn't named);
//   2. Chris (owner or admin) checks the marks against the Teams attendance
//      report or the signed paper register and confirms them.
// Only confirmed ("verified") attendances count: certificates are issued
// for them, and the trainer's share of the fees is worked out from them
// (Peter, 23 Dec 2026: "Based on income share we need to verify attendees").
// Once confirmed, the trainer can no longer change a mark; Chris can reopen it.
import { findCourse, type Course } from "./courses";
import { findBespoke } from "./bespoke";
import { ukToday } from "./availability";
import { IS_LIVE } from "./site-gate";
import { db } from "./supabase/admin";
import { canEdit, type Staff } from "./staff";
import { tableMissing, toAttendance, toOrg, toPerson, type AttendanceRow, type Organisation, type Person } from "./customers";

export const VERIFIED_HOW = {
  teams: "Teams attendance report",
  paper: "Signed paper register",
  trainer: "Trainer's register only (no report available)",
} as const;
export type VerifiedHow = keyof typeof VERIFIED_HOW;

/** How far back the Registers page looks. */
export const REGISTER_DAYS = 120;

export type RegisterCourse = {
  /** As stored in attendance.course_slug: a course slug, or "bespoke:<id>". */
  key: string;
  /** For the address: the slug, or "bespoke-<id>". */
  param: string;
  title: string;
  date: string;
  trainer: string;
  /** Price per person for public courses; null for bespoke (agreed per course). */
  pricePerPerson: number | null;
  bespokePrice: number | null;
};

export const paramFor = (key: string) => key.replace(/^bespoke:/, "bespoke-");

/** The course behind a register address, or null. */
export async function registerCourse(param: string): Promise<RegisterCourse | null> {
  const bespoke = param.match(/^bespoke-([0-9a-f-]{36})$/i);
  if (bespoke) {
    const b = await findBespoke(bespoke[1]);
    if (!b) return null;
    return { key: `bespoke:${b.id}`, param, title: b.title, date: b.date, trainer: b.trainer, pricePerPerson: null, bespokePrice: b.price };
  }
  const c: Course | undefined = findCourse(param);
  if (!c) return null;
  return { key: c.slug, param, title: c.title, date: c.date, trainer: c.trainer, pricePerPerson: c.pricePerPerson, bespokePrice: null };
}

export const mayMark = (s: Staff, c: Pick<RegisterCourse, "trainer">) =>
  canEdit(s) || (s.trainerName !== null && s.trainerName === c.trainer);

export type RegisterLine = AttendanceRow & { person: Person; org: Organisation | null };

/** Everyone on a course's register, by organisation then name; null if the tables aren't there. */
export async function loadRegister(c: RegisterCourse): Promise<RegisterLine[] | null> {
  const { data, error } = await db().from("attendance").select("*").eq("course_slug", c.key).eq("course_date", c.date);
  if (tableMissing(error)) return null;
  if (error) throw error;
  const rows = (data ?? []).map(toAttendance);
  if (!rows.length) return [];
  const { data: people, error: e2 } = await db().from("people").select("*").in("id", rows.map((r) => r.personId));
  if (e2) throw e2;
  const ppl = new Map((people ?? []).map((p) => [p.id as string, toPerson(p)]));
  const orgIds = [...new Set([...ppl.values()].map((p) => p.organisationId).filter(Boolean))] as string[];
  const { data: orgs } = orgIds.length ? await db().from("organisations").select("*").in("id", orgIds) : { data: [] };
  const os = new Map((orgs ?? []).map((o) => [o.id as string, toOrg(o)]));
  return rows
    .filter((r) => ppl.has(r.personId))
    .map((r) => {
      const person = ppl.get(r.personId)!;
      return { ...r, person, org: person.organisationId ? os.get(person.organisationId) ?? null : null };
    })
    .sort((a, b) => (a.org?.name ?? "").localeCompare(b.org?.name ?? "") || a.person.name.localeCompare(b.person.name));
}

export type RegisterSummary = RegisterCourse & { total: number; marked: number; verified: number; attended: number };

/** Courses from the last REGISTER_DAYS up to today that have a register, for this staff member. */
export async function registersFor(staff: Staff): Promise<RegisterSummary[] | null> {
  // On the sandbox, upcoming courses show too, so registers can be tried out before the day.
  const today = IS_LIVE ? ukToday() : new Date(Date.now() + REGISTER_DAYS * 86_400_000).toISOString().slice(0, 10);
  const from = new Date(Date.now() - REGISTER_DAYS * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await db()
    .from("attendance")
    .select("course_slug, course_title, course_date, trainer, status, verified_at")
    .gte("course_date", from)
    .lte("course_date", today);
  if (tableMissing(error)) return null;
  if (error) throw error;
  const map = new Map<string, RegisterSummary>();
  for (const r of data ?? []) {
    const k = `${r.course_slug}|${r.course_date}`;
    if (!map.has(k)) {
      const c = r.course_slug.startsWith("bespoke:") ? null : findCourse(r.course_slug);
      map.set(k, {
        key: r.course_slug,
        param: paramFor(r.course_slug),
        title: r.course_title,
        date: r.course_date,
        trainer: r.trainer,
        pricePerPerson: c ? c.pricePerPerson : null,
        bespokePrice: null,
        total: 0,
        marked: 0,
        verified: 0,
        attended: 0,
      });
    }
    const s = map.get(k)!;
    s.total++;
    if (r.status !== "booked") s.marked++;
    if (r.verified_at) s.verified++;
    if (r.verified_at && r.status === "attended") s.attended++;
  }
  return [...map.values()].filter((s) => mayMark(staff, s)).sort((a, b) => b.date.localeCompare(a.date));
}

/** In plain words: what a register is waiting for. */
export function registerState(s: Pick<RegisterSummary, "total" | "marked" | "verified">): string {
  if (s.verified === s.total) return "Done: checked";
  if (s.marked < s.total) return `Trainer to mark (${s.marked} of ${s.total} marked)`;
  return "Chris to check against the attendance report";
}
