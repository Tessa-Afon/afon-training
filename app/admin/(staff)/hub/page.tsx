import Link from "next/link";
import { redirect } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { NOT_SET_UP, hubSummaries, trainerForStaff } from "@/lib/trainer-hub";
import { openClaims } from "@/lib/claims";
import { formatDate, formatPrice } from "@/lib/courses";
import { FREE_PLAN_BYTES, WARN_BYTES, formatBytes, storageUsed } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Trainer hub: a trainer goes straight to their own; Chris sees everyone. */
export default async function HubIndex() {
  const staff = await requireStaff();
  if (!canEdit(staff)) {
    const me = await trainerForStaff(staff);
    if (me) redirect(`/admin/hub/${me.id}`);
    return (
      <>
        <h1>Trainer hub</h1>
        <p className="admin-warning">
          Your sign-in isn&apos;t linked to a name on the Trainers list yet. Ask Chris to add you as {staff.trainerName ?? staff.name}.
        </p>
      </>
    );
  }
  const list = await hubSummaries();
  const used = list ? await storageUsed() : 0;
  const claims = list ? await openClaims() : null;

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Trainer hub</h1>
          <p className="form-note">
            Each trainer&apos;s documents, the courses they&apos;re signed off for and their claims. A trainer needs a
            checked DBS, insurance and signed agreement before they deliver.
          </p>
        </div>
        <Link className="btn btn-secondary btn-small" href="/admin/trainers/new">Add trainer</Link>
      </div>
      {!list ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : (
        <>
          <p className={used > WARN_BYTES ? "admin-warning" : "form-note"}>
            Files stored: {formatBytes(used)} of {formatBytes(FREE_PLAN_BYTES)} on the free Supabase plan
            {used > WARN_BYTES && ". Nearly full: time to decide on Supabase Pro ($25 a month, 100 GB)"}.
          </p>
          {claims && claims.length > 0 && (
            <section className="admin-section today-step">
              <h2>Claims to deal with</h2>
              <ul className="today-list">
                {claims.map((c) => (
                  <li key={c.id}>
                    <div>
                      <strong><Link href={`/admin/hub/${c.trainerId}`}>{c.trainerName}</Link></strong>{" "}
                      <span className="form-note">
                        {c.courseTitle}, {formatDate(c.courseDate)} · {formatPrice(c.amount)} ·{" "}
                        {c.status === "claimed" ? "to approve" : "approved: mark paid when their invoice is paid"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {list.length === 0 ? (
            <p className="form-note">No trainers yet. Add them on the Trainers page.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>Trainer</th><th>Ready to deliver?</th><th className="num">Courses signed off</th><th className="num">Documents to check</th></tr></thead>
                <tbody>
                  {list.map((t) => (
                    <tr key={t.id}>
                      <td><Link href={`/admin/hub/${t.id}`}>{t.name}</Link></td>
                      <td className={t.problems.length ? "flag-warn" : undefined}>{t.problems.length ? t.problems.join("; ") : "Yes"}</td>
                      <td className="num">{t.courses}</td>
                      <td className="num">{t.unchecked}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
