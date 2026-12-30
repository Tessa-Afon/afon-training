import Link from "next/link";
import type { Trainer } from "@/lib/trainers";
import { STAGES, STATUSES, type Contact } from "@/lib/outreach";
import type { OpenReply } from "@/lib/outreach-replies";
import ReplyCard from "../outreach/ReplyCard";
import { joinFromResearch } from "./actions";

export type OtherTrainer = { name: string; from: string };
export type Research = { contacts: Contact[]; replies: OpenReply[]; due: number; wordingApproved: boolean };

type Props = { trainers: Trainer[]; others: OtherTrainer[]; research: Research | null; notice?: string };

/** Research entries that can't become trainers (they said no, or can't be reached). */
const CLOSED = new Set(["not_interested", "bounced", "unsubscribed"]);

/** Everything about trainers in one place (30 Dec 2026, Peter): add one or
 *  upload a list, your trainers, and at the foot, trainer research, which is
 *  kept apart from Marketing. Kept apart from loading so it can be
 *  previewed with sample data. */
export default function TrainersView({ trainers, others, research, notice }: Props) {
  const listed = new Set(trainers.map((t) => t.name.toLowerCase()));
  const prospects = (research?.contacts ?? []).filter((c) => c.status !== "won" && !listed.has((c.name || c.organisation).toLowerCase()));
  const open = prospects.filter((c) => !CLOSED.has(c.status));
  const closed = prospects.length - open.length;
  const agreed = (research?.contacts ?? []).length - prospects.length;

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Trainers</h1>
          <p className="form-note">Your trainers are offered in the Trainer list on bespoke bookings. Finding new ones is under Trainer research, at the foot of this page.</p>
        </div>
        <div className="admin-actions">
          <Link className="btn btn-primary btn-small" href="/admin/trainers/new">Add a trainer</Link>
          <Link className="btn btn-secondary btn-small" href="/admin/trainers/upload">Upload a list</Link>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <section className="admin-section">
        <h2>Your trainers</h2>
        <div className="admin-panel">
          {trainers.length === 0 && others.length === 0 ? (
            <p>No trainers yet. Press Add a trainer, or Upload a list for several at once.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Telephone</th>
                    <th><span className="sr-only">Change</span></th>
                  </tr>
                </thead>
                <tbody>
                  {trainers.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.name}</strong>
                        {t.notes && <div className="form-note trainer-notes">{t.notes}</div>}
                      </td>
                      <td>{t.email ? <a href={`mailto:${t.email}`}>{t.email}</a> : "–"}</td>
                      <td>{t.phone || "–"}</td>
                      <td><Link href={`/admin/trainers/${t.id}`}>Edit</Link></td>
                    </tr>
                  ))}
                  {others.map((o) => (
                    <tr key={`other-${o.name}`}>
                      <td><strong>{o.name}</strong></td>
                      <td colSpan={3} className="form-note">{o.from}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <p className="form-note">
          Adding someone here doesn&apos;t give them a sign-in. Trainers who need to sign in to see their courses are set
          up separately by Peter.
        </p>
      </section>

      <section id="research" className="admin-section trainer-research">
        <h2>Trainer research</h2>
        <p className="form-note">
          People we might ask to teach for Afon, kept apart from Marketing: they only ever get the trainer invitation, never
          course emails. When someone agrees, press <strong>Agreed</strong> and they move up to Your trainers.
        </p>
        {!research ? (
          <p className="admin-warning">Trainer research needs the Research and Marketing database files (0007 and 0012) run first.</p>
        ) : (
          <>
            <div className="admin-actions">
              <Link className="btn btn-secondary btn-small" href="/admin/outreach/trainers/add">Add research</Link>
              <Link className="btn btn-secondary btn-small" href="/admin/outreach/trainers">Invitation wording and full list</Link>
              {research.due > 0 && (
                <Link className="btn btn-primary btn-small" href="/admin/outreach/trainers/send">Send invitations ({research.due} due)</Link>
              )}
            </div>
            {research.replies.length > 0 && (
              <>
                <h3>Replies</h3>
                <ul className="today-list">
                  {research.replies.map((r) => <ReplyCard key={r.id} r={r} back="/admin/trainers#research" />)}
                </ul>
              </>
            )}
            {!research.wordingApproved && (
              <p className="form-note">The invitation wording isn&apos;t approved yet, so nothing can be sent until it is.</p>
            )}
            {open.length === 0 ? (
              <p className="form-note">No one being approached at the moment. Press Add research to bring some in.</p>
            ) : (
              <div className="admin-panel admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Where things are</th>
                      <th><span className="sr-only">Agreed</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {open.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <Link href={`/admin/outreach/trainers/contacts/${c.id}`}><strong>{c.name || c.organisation}</strong></Link>
                          {c.name && c.organisation && <div className="form-note">{c.organisation}</div>}
                        </td>
                        <td>{c.email || "–"}</td>
                        <td>
                          {STATUSES[c.status]}
                          <div className="form-note">{STAGES[c.stage]}</div>
                        </td>
                        <td>
                          <form action={joinFromResearch.bind(null, c.id)}>
                            <button className="btn btn-secondary btn-small" title="They've agreed to teach for Afon: add them to Your trainers">Agreed</button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {(closed > 0 || agreed > 0) && (
              <p className="form-note">
                {[agreed > 0 ? `${agreed} agreed and moved up` : "", closed > 0 ? `${closed} said no or can't be reached` : ""].filter(Boolean).join(", ")}
                {" "}(see the <Link href="/admin/outreach/trainers">full list</Link>).
              </p>
            )}
          </>
        )}
      </section>
    </>
  );
}
