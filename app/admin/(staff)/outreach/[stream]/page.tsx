import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { LEGAL_FORMS, STATUSES, dueNow, loadStream, loadStreamData, waitingReason, type Status } from "@/lib/outreach";
import { approveStep, withdrawStep } from "../actions";

type Props = { params: Promise<{ stream: string }>; searchParams: Promise<{ notice?: string; status?: string }> };

export const dynamic = "force-dynamic";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–";

export default async function StreamPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { stream: id } = await params;
  const { notice, status } = await searchParams;
  const stream = await loadStream(id);
  if (!stream) notFound();
  const { steps, contacts, suppressed } = await loadStreamData(id);
  const due = dueNow(steps, contacts, suppressed);
  const filter = status && status in STATUSES ? (status as Status) : null;
  const shown = filter ? contacts.filter((c) => c.status === filter) : contacts;

  return (
    <>
      <p className="admin-back"><Link href="/admin/outreach">← Outreach</Link></p>
      <div className="admin-title">
        <div>
          <h1>{stream.name}</h1>
          <p className="form-note">{stream.who}</p>
        </div>
        <div className="admin-actions">
          <Link className="btn btn-secondary btn-small" href={`/admin/outreach/${id}/add`}>Add contacts</Link>
          {due.length > 0 && (
            <Link className="btn btn-primary btn-small" href={`/admin/outreach/${id}/send`}>Send next batch ({due.length} due)</Link>
          )}
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <section className="admin-section">
        <h2>Wording</h2>
        <div className="admin-cards">
          {steps.map((s) => (
            <article className="admin-card" key={s.id}>
              <div className="admin-card-head">
                <h3>Step {s.position}: {s.name}</h3>
                <span className={`course-status ${s.approved ? "course-status-open" : "course-status-few"}`}>{s.approved ? "Approved" : "Not approved"}</span>
              </div>
              <p><strong>{s.subject}</strong></p>
              <p className="form-note">
                {s.position === 1 ? "Sent first." : `Sent ${s.gapDays} days after step ${s.position - 1}.`}{" "}
                {s.audience === "company" ? "Companies and public bodies only." : "Everyone on this list."}
                {s.approved && s.approvedBy && ` Approved by ${s.approvedBy} on ${when(s.approvedAt)}.`}
              </p>
              <div className="admin-actions">
                <Link className="btn btn-secondary btn-small" href={`/admin/outreach/${id}/steps/${s.position}`}>Read or edit</Link>
                <form action={(s.approved ? withdrawStep : approveStep).bind(null, id, s.position)}>
                  <button className={`btn btn-small ${s.approved ? "btn-secondary" : "btn-primary"}`} type="submit">
                    {s.approved ? "Pause" : "Approve"}
                  </button>
                </form>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="admin-section">
        <h2>Contacts</h2>
        <nav className="admin-actions" aria-label="Show">
          <Link href={`/admin/outreach/${id}`} aria-current={!filter ? "page" : undefined}>All ({contacts.length})</Link>
          {(Object.keys(STATUSES) as Status[]).map((k) => {
            const n = contacts.filter((c) => c.status === k).length;
            return n ? (
              <Link key={k} href={`/admin/outreach/${id}?status=${k}`} aria-current={filter === k ? "page" : undefined}>
                {STATUSES[k]} ({n})
              </Link>
            ) : null;
          })}
        </nav>
        <div className="admin-panel">
          {shown.length === 0 ? (
            <p>No contacts yet. Press Add contacts to paste them in from a spreadsheet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Organisation</th>
                    <th>Contact</th>
                    <th>Area</th>
                    <th>Status</th>
                    <th>Last email</th>
                    <th>Next</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/admin/outreach/${id}/contacts/${c.id}`}><strong>{c.organisation || "(no name)"}</strong></Link>
                        <div className="form-note">{LEGAL_FORMS[c.legalForm]}</div>
                      </td>
                      <td>
                        {c.name && <div>{c.name}</div>}
                        <div className="form-note">{c.email}</div>
                      </td>
                      <td>{c.area || "–"}</td>
                      <td>{STATUSES[c.status]}</td>
                      <td>{c.lastStep ? `Step ${c.lastStep}, ${when(c.lastSentAt)}` : "–"}</td>
                      <td className="form-note">{waitingReason(c, steps, suppressed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <p className="form-note admin-footnote">
          Replies come to Tess&apos;s mailbox, not here. When someone replies, open them and set their status (Replied,
          Interested, Booked or Not interested): that stops any more emails to them.
        </p>
      </section>
    </>
  );
}
