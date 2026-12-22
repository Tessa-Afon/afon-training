import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import {
  BATCH_LIMIT,
  DAILY_LIMIT,
  LEGAL_FORMS,
  SENDS_FOR_REAL,
  compose,
  dueNow,
  loadStream,
  loadStreamData,
  sentToday,
} from "@/lib/outreach";
import { sendBatch } from "../../actions";

type Props = { params: Promise<{ stream: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

/** Everyone due an email now, ticked, with the first message shown in full. */
export default async function SendPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { stream: id } = await params;
  const { notice } = await searchParams;
  const stream = await loadStream(id);
  if (!stream) notFound();
  const { steps, contacts, suppressed } = await loadStreamData(id);
  const due = dueNow(steps, contacts, suppressed);
  const today = await sentToday();
  const room = SENDS_FOR_REAL ? Math.min(BATCH_LIMIT, DAILY_LIMIT - today) : 5;
  const first = due[0] && compose(stream, due[0].step, due[0].contact);

  return (
    <>
      <p className="admin-back"><Link href={`/admin/outreach/${id}`}>← {stream.name}</Link></p>
      <div className="admin-title">
        <div>
          <h1>Send next batch</h1>
          <p className="form-note">
            {due.length} due now. Up to {Math.max(0, room)} go in this batch
            {SENDS_FOR_REAL ? ` (${today} of ${DAILY_LIMIT} sent today)` : ""}. Untick anyone you&apos;d rather not email.
          </p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {!SENDS_FOR_REAL && (
        <p className="admin-warning">
          Sandbox: these go to you ({staff.email}), not to the contacts, with &quot;[Sandbox test for …]&quot; in the
          subject. At most 5 at a time.
        </p>
      )}
      {due.length === 0 ? (
        <p className="admin-panel">No one is due an email now.</p>
      ) : (
        <div className="admin-two-col admin-cards">
          <form action={sendBatch.bind(null, id)} className="admin-panel">
            <div className="admin-table-wrap">
              <table className="admin-table outreach-pick">
                <thead>
                  <tr>
                    <th><span className="sr-only">Send</span></th>
                    <th>Organisation</th>
                    <th>To</th>
                    <th>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {due.map(({ contact: c, step }, i) => (
                    <tr key={c.id}>
                      <td>
                        <input type="checkbox" name="contact" value={c.id} defaultChecked={i < room} aria-label={`Send to ${c.email}`} />
                      </td>
                      <td>
                        <strong>{c.organisation || "(no name)"}</strong>
                        <div className="form-note">{LEGAL_FORMS[c.legalForm]}{c.area && `, ${c.area}`}</div>
                      </td>
                      <td>
                        {c.name && <div>{c.name}</div>}
                        <div className="form-note">{c.email}</div>
                      </td>
                      <td>Step {step.position}: {step.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="actions">
              <button className="btn btn-primary btn-small" type="submit">
                {SENDS_FOR_REAL ? "Send the ticked emails" : "Send test emails to me"}
              </button>
            </div>
          </form>
          {first && (
            <section className="admin-panel">
              <h2>The first one, in full</h2>
              <p className="form-note">To {due[0].contact.email}</p>
              <p><strong>Subject:</strong> {first.subject}</p>
              <pre className="outreach-preview">{first.text}</pre>
            </section>
          )}
        </div>
      )}
    </>
  );
}
