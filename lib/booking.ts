import { formatDate } from "./courses";

// Booking terms (Peter, 30 Dec 2026): we invoice 6 weeks before the course
// (or on confirming, if the booking is later), and payment is due 14 days
// after the invoice, leaving time to chase. Booked less than two weeks
// before the course: payment is due on receipt of the invoice.
export const INVOICE_DAYS_BEFORE = 42;
export const PAYMENT_TERMS_DAYS = 14;

// Free cancellation up to this many days before the course starts.
export const FREE_CANCELLATION_DAYS = 7;

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** ISO date from which a course's invoices are raised (6 weeks before). */
export function invoiceFromDate(courseDateIso: string): string {
  return addDays(courseDateIso, -INVOICE_DAYS_BEFORE);
}

/** Days allowed to pay an invoice dated `invoiceDateIso`: 14, or 0 (on
 *  receipt) when the course is less than two weeks away. */
export function paymentTermsDays(courseDateIso: string, invoiceDateIso: string): number {
  return addDays(invoiceDateIso, PAYMENT_TERMS_DAYS) > courseDateIso ? 0 : PAYMENT_TERMS_DAYS;
}

/** ISO date payment is due for an invoice dated `invoiceDateIso`. */
export function paymentDueDate(courseDateIso: string, invoiceDateIso: string): string {
  return addDays(invoiceDateIso, paymentTermsDays(courseDateIso, invoiceDateIso));
}

/** For booking emails and the form: "within 14 days of our invoice, which
 *  we send around Wednesday 27 January 2027", or "…which we send when we
 *  confirm your booking" when the course is 6 weeks away or less. */
export function paymentDueText(courseDateIso: string, todayIso: string): string {
  const from = invoiceFromDate(courseDateIso);
  if (paymentTermsDays(courseDateIso, todayIso) === 0) return "on receipt of our invoice (the course is less than 2 weeks away)";
  return from > todayIso
    ? `within ${PAYMENT_TERMS_DAYS} days of our invoice, which we send about 6 weeks before the course (around ${formatDate(from)})`
    : `within ${PAYMENT_TERMS_DAYS} days of our invoice, which we send when we confirm your booking`;
}
