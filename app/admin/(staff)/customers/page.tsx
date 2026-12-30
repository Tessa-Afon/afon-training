import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { NOT_SET_UP, SECTORS, listOrganisations } from "@/lib/customers";
import { syncNow } from "./actions";

type Props = { searchParams: Promise<{ notice?: string; q?: string; show?: string }> };

export const dynamic = "force-dynamic";

const SHOW = 300;
const day = (iso: string | null) =>
  iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–";

/** Customers: every organisation, newest course first. */
export default async function CustomersPage({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { notice, q = "", show } = await searchParams;
  const orgs = await listOrganisations();
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const leadsToo = show === "all";
  const matching = (orgs ?? []).filter(
    (o) =>
      (leadsToo || o.bookings > 0) &&
      words.every((w) => [o.name, o.town, o.postcode, o.email, o.nhsArea, o.trainingHub, o.orgCode].join(" ").toLowerCase().includes(w)),
  );
  const leads = (orgs ?? []).filter((o) => o.bookings === 0).length;

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Customers</h1>
          <p className="form-note">
            Every organisation that has booked, with the people who booked and attended. New bookings come in each
            morning, or press Bring in new bookings. Outreach contacts marked Interested or Booked come in too.
          </p>
        </div>
        {orgs && (
          <form action={syncNow}>
            <button className="btn btn-secondary btn-small">Bring in new bookings</button>
          </form>
        )}
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {!orgs ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : (
        <>
          <form className="admin-inline-form" method="get">
            <label>
              Find
              <input name="q" defaultValue={q} placeholder="name, town, postcode, NHS area" />
            </label>
            {leadsToo && <input type="hidden" name="show" value="all" />}
            <button className="btn btn-secondary btn-small">Find</button>
            {leadsToo ? (
              <Link href={`/admin/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`}>Only those who have booked</Link>
            ) : (
              leads > 0 && <Link href={`/admin/customers?show=all${q ? `&q=${encodeURIComponent(q)}` : ""}`}>Show interested leads too ({leads})</Link>
            )}
          </form>
          {matching.length === 0 ? (
            <p className="form-note">
              {orgs.length === 0 ? "No one yet. Press Bring in new bookings to fill this from the bookings so far." : "No organisation matches."}
            </p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Organisation</th>
                    <th>Type</th>
                    <th>Where</th>
                    <th className="num">Bookings</th>
                    <th className="num">People</th>
                    <th className="num">Attended (checked)</th>
                    <th>Latest course</th>
                  </tr>
                </thead>
                <tbody>
                  {matching.slice(0, SHOW).map((o) => (
                    <tr key={o.id}>
                      <td><Link href={`/admin/customers/${o.id}`}>{o.name}</Link></td>
                      <td>{SECTORS[o.sector]}</td>
                      <td>{[o.town, o.postcode].filter(Boolean).join(" ") || o.nhsArea || "–"}</td>
                      <td className="num">{o.bookings}</td>
                      <td className="num">{o.people}</td>
                      <td className="num">{o.attended}</td>
                      <td>{day(o.lastCourse)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {matching.length > SHOW && <p className="form-note">Showing the first {SHOW} of {matching.length}. Use Find to narrow it down.</p>}
            </div>
          )}
        </>
      )}
    </>
  );
}
