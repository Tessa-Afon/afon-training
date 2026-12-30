// The admin Today list (Peter, 30 Dec 2026): what needs doing now, one line
// per job, so nobody has to open each course card to find it. A line stays
// until the job is done, so nothing slips if someone misses a day.
//   1. Bookings to confirm (new bookings, any date).
//   2. Invoices to raise: confirmed bookings not yet invoiced, from six
//      weeks before the course (straight away when booked later than that).
//   3. Payments overdue: invoices past their due date and still unpaid.
//   4. Attendee names missing, from three weeks before the course (when the
//      booker is chased automatically by the morning check).
// Money owed still lists every unpaid invoice and everything to invoice;
// this page shows only what's due now.
import { ukToday } from "./availability";
import { INVOICE_DAYS_BEFORE } from "./booking";
import { attendeeLines, type Booking } from "./admin-data";
import { NAMES_REMINDER_DAYS } from "./daily";
import { loadInvoices, placesToInvoice, positionFor, type InvoiceRow } from "./invoicing";
import { db } from "./supabase/admin";

/** Weeks before a course when its invoice should be raised (payment is
 *  then due 14 days after the invoice: lib/booking.ts). */
export const INVOICE_WEEKS = INVOICE_DAYS_BEFORE / 7;

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type ToInvoice = { booking: Booking; places: number; dueFrom: string };
export type Overdue = { booking: Booking; invoice: InvoiceRow };
export type NamesMissing = { booking: Booking; have: number };

export type TodayList = {
  today: string;
  toConfirm: Booking[];
  toInvoice: ToInvoice[];
  /** Confirmed, not yet invoiced, but more than six weeks away. */
  invoiceLater: ToInvoice[];
  overdue: Overdue[];
  namesMissing: NamesMissing[];
};

export async function loadToday(today = ukToday()): Promise<TodayList> {
  const { data, error } = await db().from("bookings").select("*").neq("status", "cancelled").order("course_date");
  if (error) throw error;
  const bookings = data as Booking[];
  const rows = await loadInvoices(bookings.map((b) => b.id));
  const list: TodayList = { today, toConfirm: [], toInvoice: [], invoiceLater: [], overdue: [], namesMissing: [] };
  for (const b of bookings) {
    const upcoming = b.course_date >= today;
    if (b.status === "new") list.toConfirm.push(b);
    const places = placesToInvoice(b, rows, today);
    if (b.status === "confirmed" && places > 0) {
      const dueFrom = addDays(b.course_date, -7 * INVOICE_WEEKS);
      (dueFrom <= today ? list.toInvoice : list.invoiceLater).push({ booking: b, places, dueFrom });
    }
    for (const inv of positionFor(b, rows, today).invoices)
      if (inv.due_value > 0.004 && inv.due_on && inv.due_on < today) list.overdue.push({ booking: b, invoice: inv });
    const have = attendeeLines(b).length;
    if (upcoming && have < b.places && addDays(b.course_date, -NAMES_REMINDER_DAYS) <= today) list.namesMissing.push({ booking: b, have });
  }
  list.overdue.sort((x, y) => (x.invoice.due_on ?? "").localeCompare(y.invoice.due_on ?? ""));
  return list;
}

/** How many jobs are on the list now (for the menu). */
export const jobCount = (l: TodayList) => l.toConfirm.length + l.toInvoice.length + l.overdue.length + l.namesMissing.length;
