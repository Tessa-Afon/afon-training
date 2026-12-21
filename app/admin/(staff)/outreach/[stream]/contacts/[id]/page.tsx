import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";
import { LEGAL_FORMS, STATUSES, loadStream, toContact, type Send } from "@/lib/outreach";
import { removeContact, updateContact } from "../../../actions";

type Props = { params: Promise<{ stream: string; id: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

/** One contact: details, status and every email sent to them. */
export default async function ContactPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { stream: streamId, id } = await params;
  const { notice } = await searchParams;
  const stream = await loadStream(streamId);
  if (!stream || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data }, { data: sends }] = await Promise.all([
    db().from("outreach_contacts").select("*").eq("id", id).eq("stream_id", streamId).maybeSingle(),
    db().from("outreach_sends").select("*").eq("contact_id", id).order("sent_at", { ascending: false }),
  ]);
  if (!data) notFound();
  const c = toContact(data);
  const history: Send[] = (sends ?? []).map((s) => ({
    id: s.id,
    email: s.email,
    subject: s.subject,
    sentAt: s.sent_at,
    sentBy: s.sent_by,
    ok: s.ok,
    test: s.test,
    error: s.error,
  }));

  return (
    <>
      <p className="admin-back"><Link href={`/admin/outreach/${streamId}`}>← {stream.name}</Link></p>
      <div className="admin-title"><h1>{c.organisation || c.email}</h1></div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <div className="admin-two-col admin-cards">
        <form action={updateContact.bind(null, id)} className="site-form admin-panel">
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-status">Status</label>
              <select id="c-status" name="status" defaultValue={c.status}>
                {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="c-form">Type of organisation</label>
              <select id="c-form" name="legal_form" defaultValue={c.legalForm}>
                {Object.entries(LEGAL_FORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="c-org">Organisation</label>
            <input id="c-org" name="organisation" defaultValue={c.organisation} maxLength={300} />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-name">Name</label>
              <input id="c-name" name="name" defaultValue={c.name} maxLength={300} />
            </div>
            <div className="field">
              <label htmlFor="c-email">Email</label>
              <input id="c-email" name="email" type="email" defaultValue={c.email} required />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-phone">Telephone</label>
              <input id="c-phone" name="phone" defaultValue={c.phone} maxLength={60} />
            </div>
            <div className="field">
              <label htmlFor="c-area">Area</label>
              <input id="c-area" name="area" defaultValue={c.area} maxLength={300} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="c-web">Website</label>
            <input id="c-web" name="website" defaultValue={c.website} maxLength={300} />
          </div>
          <div className="field">
            <label htmlFor="c-notes">Notes</label>
            <textarea id="c-notes" name="notes" rows={5} defaultValue={c.notes} />
          </div>
          {c.source && <p className="form-note">Source: {c.source}</p>}
          <div className="actions"><button className="btn btn-primary btn-small" type="submit">Save</button></div>
        </form>
        <section className="admin-panel">
          <h2>Emails sent</h2>
          {history.length === 0 ? (
            <p>None yet.</p>
          ) : (
            <ul className="admin-flags">
              {history.map((s) => (
                <li key={s.id} className={s.ok ? undefined : "flag-warn"}>
                  {new Date(s.sentAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}: {s.subject}
                  {s.test && " (sandbox test, went to " + s.email + ")"}
                  {!s.ok && ` Not sent: ${s.error}`}
                  {s.sentBy && <span className="form-note"> · {s.sentBy}</span>}
                </li>
              ))}
            </ul>
          )}
          <form action={removeContact.bind(null, id)}>
            <button className="btn btn-small btn-secondary btn-danger" type="submit">Remove from this list</button>
          </form>
          <p className="form-note">
            To stop all emails to them, set the status to Unsubscribed instead: that keeps them off every list for good.
          </p>
        </section>
      </div>
    </>
  );
}
