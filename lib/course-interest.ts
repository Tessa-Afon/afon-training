// Demand per course for Admin → Course list (22 Dec 2026): website
// "Register your interest" forms and dates Chris has asked for.
import { db } from "./supabase/admin";

export type Interest = {
  id: string;
  courseSlug: string;
  name: string;
  email: string;
  organisation: string;
  area: string;
  places: number | null;
  format: string;
  notes: string;
  keepInformed: boolean;
  status: "new" | "told" | "booked" | "closed";
  createdAt: string;
};

export type DateRequest = {
  id: string;
  courseSlug: string;
  courseDate: string;
  startTime: string;
  endTime: string;
  delivery: string;
  trainer: string;
  price: number | null;
  maxAttendees: number | null;
  notes: string;
  status: "requested" | "on_site" | "withdrawn";
  requestedBy: string;
  createdAt: string;
};

export const INTEREST_STATUS = { new: "New", told: "Told about dates", booked: "Booked", closed: "Closed" } as const;

export const NOT_SET_UP =
  "Interest and date requests aren't set up in the database yet. Ask Peter to run supabase/migrations/0008_course_interest.sql.";

const missing = (e: { code?: string } | null) => e?.code === "PGRST205" || e?.code === "42P01";

/* eslint-disable @typescript-eslint/no-explicit-any */
const toInterest = (r: any): Interest => ({
  id: r.id,
  courseSlug: r.course_slug,
  name: r.name,
  email: r.email,
  organisation: r.organisation,
  area: r.area,
  places: r.places,
  format: r.format,
  notes: r.notes,
  keepInformed: r.keep_informed,
  status: r.status,
  createdAt: r.created_at,
});
const toRequest = (r: any): DateRequest => ({
  id: r.id,
  courseSlug: r.course_slug,
  courseDate: r.course_date,
  startTime: r.start_time,
  endTime: r.end_time,
  delivery: r.delivery,
  trainer: r.trainer,
  price: r.price,
  maxAttendees: r.max_attendees,
  notes: r.notes,
  status: r.status,
  requestedBy: r.requested_by,
  createdAt: r.created_at,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

/** All interest and date requests (for one course, or all), or null if the tables aren't there yet. */
export async function loadDemand(slug?: string): Promise<{ interest: Interest[]; requests: DateRequest[] } | null> {
  let qi = db().from("course_interest").select("*").order("created_at", { ascending: false }).limit(5000);
  let qr = db().from("course_date_requests").select("*").order("course_date").limit(2000);
  if (slug) {
    qi = qi.eq("course_slug", slug);
    qr = qr.eq("course_slug", slug);
  }
  const [i, r] = await Promise.all([qi, qr]);
  if (missing(i.error) || missing(r.error)) return null;
  if (i.error) throw i.error;
  if (r.error) throw r.error;
  return { interest: (i.data ?? []).map(toInterest), requests: (r.data ?? []).map(toRequest) };
}
