import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { attendanceState, listOrganisations, loadPerson } from "@/lib/customers";
import { updatePerson } from "../../actions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function PersonPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { id } = await params;
  const { notice } = await searchParams;
  const data = await loadPerson(id);
  if (!data) notFound();
  const { person, org, attendance } = data;
  const orgs = ((await listOrganisations()) ?? []).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <p className="admin-back">
        {org ? <Link href={`/admin/customers/${org.id}`}>← {org.name}</Link> : <Link href="/admin/customers">← Customers</Link>}
      </p>
      <div className="admin-title">
        <div>
          <h1>{person.name}</h1>
          <p className="form-note">{[person.jobTitle, org?.name, person.email].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <section className="admin-section">
        <h2>Courses</h2>
        {attendance.length === 0 ? (
          <p className="form-note">Not named on any course yet (they may have booked for others).</p>
        ) : (
          <ul className="today-list">
            {attendance.map((a) => (
              <li key={a.id}>
                <div>
                  <strong>{a.courseTitle}</strong>{" "}
                  <span className="form-note">{day(a.courseDate)} · {a.trainer} · {attendanceState(a)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={updatePerson.bind(null, id)} className="site-form admin-panel">
        <h2>Details</h2>
        <div className="field-row">
          <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" defaultValue={person.name} /></div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" defaultValue={person.email} /></div>
        </div>
        <div className="field-row">
          <div className="field"><label htmlFor="job_title">Job title</label><input id="job_title" name="job_title" defaultValue={person.jobTitle} /></div>
          <div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" defaultValue={person.phone} /></div>
          <div className="field">
            <label htmlFor="organisation_id">Organisation</label>
            <select id="organisation_id" name="organisation_id" defaultValue={person.organisationId ?? ""}>
              <option value="">None</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
        </div>
        <div className="field"><label htmlFor="notes">Notes</label><textarea id="notes" name="notes" rows={3} defaultValue={person.notes} /></div>
        <button className="btn btn-primary">Save</button>
      </form>
    </>
  );
}
