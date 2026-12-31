import Link from "next/link";
import { redirect } from "next/navigation";
import { formatPrice } from "@/lib/courses";
import { isConnected } from "@/lib/freeagent";
import { canEdit, requireStaff } from "@/lib/staff";
import { INVOICE_WEEKS, jobCount, loadToday, type TodayList } from "@/lib/today";
import { confirmBooking, invoiceBooking, remindInvoice } from "../courses/[slug]/actions";

type Props = { searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const day = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const daysFrom = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const bookingLink = (b: { course_slug: string; id: string }) => `/admin/courses/${b.course_slug}?open=${b.id}#b-${b.id}`;

function Done({ children }: { children: React.ReactNode }) {
  return <p className="today-done">✓ {children}</p>;
}

/** Today (Peter, 30 Dec 2026): every job that needs doing now, with its
 *  button beside it. A line stays until the job is done. */
export default async function TodayPage({ searchParams }: Props) {
  const staff = await requireStaff();
  // Trainers have nothing to do here: their courses are on the Courses page.
  if (!canEdit(staff)) redirect("/admin");
  const { notice } = await searchParams;
  const [l, connected]: [TodayList, boolean] = await Promise.all([loadToday(), isConnected()]);
  const jobs = jobCount(l);

  return (
    <>
      <div className="marketing-top">
        <h1>Today</h1>
        <p className="form-note">
          {jobs === 0 ? "Nothing to do. " : `${plural(jobs, "job")} to do. `}
          Each line stays until it&apos;s done. Invoices appear {INVOICE_WEEKS} weeks before the course.
        </p>
      </div>
      {notice && <p className="admin-notice today-notice" role="status">{notice}</p>}
      {!connected && (
        <p className="admin-warning">FreeAgent isn&apos;t connected, so invoices can&apos;t be raised from here yet (Settings → FreeAgent).</p>
      )}

      <section id="confirm" className="admin-section today-step">
        <div className="step-line">
          <h2>Bookings to confirm ({l.toConfirm.length})</h2>
          <p className="form-note">Confirming emails the booker{connected ? " and, when the course is due, raises and emails the invoice" : ""}.</p>
        </div>
        {l.toConfirm.length === 0 ? (
          <Done>No new bookings waiting.</Done>
        ) : (
          <ul className="today-list">
            {l.toConfirm.map((b) => {
              const due = daysFrom(l.today, b.course_date) <= INVOICE_WEEKS * 7;
              return (
                <li key={b.id} className="check-row">
                  <div className="check-who">
                    <span className="check-head">
                      <strong><Link href={bookingLink(b)}>{b.organisation}</Link></strong>
                      <span className="today-email">{b.course_title}, {day(b.course_date)}</span>
                    </span>
                    <span className="form-note">
                      {b.reference} · {plural(b.places, "place")} · {formatPrice(b.places * Number(b.price_per_person))} · {b.contact_name} · booked {day(b.created_at.slice(0, 10))}
                    </span>
                  </div>
                  <form action={confirmBooking.bind(null, b.id)} className="check-form">
                    <input type="hidden" name="back" value="today" />
                    <input type="hidden" name="send-email" value="on" />
                    {connected && due && (
                      <>
                        <input type="hidden" name="raise-invoice" value="on" />
                        <input type="hidden" name="email-invoice" value="on" />
                      </>
                    )}
                    <button className="btn btn-primary btn-small">{connected && due ? "Confirm and invoice" : "Confirm"}</button>
                    <Link className="btn btn-secondary btn-small" href={bookingLink(b)}>Open</Link>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section id="invoice" className="admin-section today-step">
        <div className="step-line">
          <h2>Invoices to raise ({l.toInvoice.length})</h2>
          <p className="form-note">Confirmed bookings with the course {INVOICE_WEEKS} weeks away or less. The invoice is emailed with FreeAgent&apos;s PDF.</p>
        </div>
        {l.toInvoice.length === 0 ? (
          <Done>No invoices due.</Done>
        ) : (
          <ul className="today-list">
            {l.toInvoice.map(({ booking: b, places }) => (
              <li key={b.id} className="check-row">
                <div className="check-who">
                  <span className="check-head">
                    <strong><Link href={bookingLink(b)}>{b.organisation}</Link></strong>
                    <span className="today-email">{formatPrice(places * Number(b.price_per_person))}</span>
                  </span>
                  <span className="form-note">
                    {b.course_title}, {day(b.course_date)} ({plural(daysFrom(l.today, b.course_date), "day")} away) · {b.reference} · {plural(places, "place")} · to {b.invoice_email || b.email}
                    {b.po_number && <> · PO {b.po_number}</>}
                  </span>
                </div>
                <form action={invoiceBooking.bind(null, b.id)} className="check-form">
                  <input type="hidden" name="back" value="today" />
                  <input type="hidden" name="email-invoice" value="on" />
                  {connected && <button className="btn btn-primary btn-small">Raise and email invoice</button>}
                  <Link className="btn btn-secondary btn-small" href={bookingLink(b)}>Open</Link>
                </form>
              </li>
            ))}
          </ul>
        )}
        {l.invoiceLater.length > 0 && (
          <p className="form-note">
            Coming up: {plural(l.invoiceLater.length, "confirmed booking")} to invoice later, the next from {day(l.invoiceLater[0].dueFrom)} (
            {l.invoiceLater[0].booking.organisation}). All of them are on <Link href="/admin/money">Money owed</Link>.
          </p>
        )}
      </section>

      <section id="overdue" className="admin-section today-step">
        <div className="step-line">
          <h2>Payments overdue ({l.overdue.length})</h2>
          <p className="form-note">Past the due date and not paid. Phone calls go in the booking&apos;s admin notes.</p>
        </div>
        {l.overdue.length === 0 ? (
          <Done>Nothing overdue.</Done>
        ) : (
          <ul className="today-list">
            {l.overdue.map(({ booking: b, invoice: inv }) => (
              <li key={inv.id} className="check-row">
                <div className="check-who">
                  <span className="check-head">
                    <strong><Link href={bookingLink(b)}>{b.organisation}</Link></strong>
                    <span className="today-email">{formatPrice(inv.due_value)}</span>
                  </span>
                  <span className="form-note">
                    Invoice {inv.reference} · due {day(inv.due_on!)} ({plural(daysFrom(inv.due_on!, l.today), "day")} late) · {b.contact_name}
                    {b.phone && <> · {b.phone}</>}
                    {inv.last_reminder_at && <> · {plural(inv.reminders_sent, "reminder")} sent, last {day(inv.last_reminder_at.slice(0, 10))}</>}
                  </span>
                </div>
                <div className="check-form">
                  {connected && (
                    <form action={remindInvoice.bind(null, inv.id, "today")}>
                      <button className="btn btn-primary btn-small">Send reminder</button>
                    </form>
                  )}
                  <Link className="btn btn-secondary btn-small" href={bookingLink(b)}>Open</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="names" className="admin-section today-step">
        <div className="step-line">
          <h2>Attendee names missing ({l.namesMissing.length})</h2>
          <p className="form-note">Courses 3 weeks away or less. The booker is emailed once automatically; after that, phone them and add the names on the booking.</p>
        </div>
        {l.namesMissing.length === 0 ? (
          <Done>Every booking in the next 3 weeks has its names.</Done>
        ) : (
          <ul className="today-list">
            {l.namesMissing.map(({ booking: b, have }) => (
              <li key={b.id} className="check-row">
                <div className="check-who">
                  <span className="check-head">
                    <strong><Link href={bookingLink(b)}>{b.organisation}</Link></strong>
                    <span className="today-email">{have} of {b.places} names</span>
                  </span>
                  <span className="form-note">
                    {b.course_title}, {day(b.course_date)} · {b.contact_name}
                    {b.phone && <> · {b.phone}</>} · {b.email}
                    {b.names_reminder_sent_at ? <> · emailed {day(b.names_reminder_sent_at.slice(0, 10))}</> : " · not emailed yet"}
                  </span>
                </div>
                <div className="check-form">
                  <Link className="btn btn-primary btn-small" href={bookingLink(b)}>Add names</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
