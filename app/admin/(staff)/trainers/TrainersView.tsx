import Link from "next/link";
import type { Trainer } from "@/lib/trainers";

export type OtherTrainer = { name: string; from: string };

type Props = { trainers: Trainer[]; others: OtherTrainer[]; notice?: string };

/** The trainers list, kept apart from loading so it can be previewed with sample data. */
export default function TrainersView({ trainers, others, notice }: Props) {
  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Trainers</h1>
          <p className="form-note">Everyone here is offered in the Trainer list on bespoke bookings.</p>
        </div>
        <Link className="btn btn-primary btn-small" href="/admin/trainers/new">Add trainer</Link>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <section className="admin-panel">
        {trainers.length === 0 && others.length === 0 ? (
          <p>No trainers yet. Press Add trainer to start the list.</p>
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
                      {t.notes && <div className="form-note">{t.notes}</div>}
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
      </section>
      <p className="form-note admin-footnote">
        Adding someone here doesn&apos;t give them a sign-in. Trainers who need to sign in to see their courses are set up
        separately by Peter.
      </p>
    </>
  );
}
