import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { SECTORS, attendanceState, listOrganisations, loadOrganisation } from "@/lib/customers";
import { mergeOrganisation, updateOrganisation } from "../actions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Field({ name, label, value, rows }: { name: string; label: string; value: string; rows?: number }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {rows ? <textarea id={name} name={name} rows={rows} defaultValue={value} /> : <input id={name} name={name} defaultValue={value} />}
    </div>
  );
}

export default async function OrganisationPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { id } = await params;
  const { notice } = await searchParams;
  const data = await loadOrganisation(id);
  if (!data) notFound();
  const { org, bookings, bespoke, people, attendance } = data;
  const others = ((await listOrganisations()) ?? []).filter((o) => o.id !== id).sort((a, b) => a.name.localeCompare(b.name));
  const byPerson = new Map<string, typeof attendance>();
  for (const a of attendance) byPerson.set(a.personId, [...(byPerson.get(a.personId) ?? []), a]);

  return (
    <>
      <p className="admin-back"><Link href="/admin/customers">← Customers</Link></p>
      <div className="admin-title">
        <div>
          <h1>{org.name}</h1>
          <p className="form-note">
            {SECTORS[org.sector]}
            {org.town && ` · ${org.town}`}
            {org.outreachContactId && " · came through outreach"}
          </p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <section className="admin-section">
        <h2>People</h2>
        {people.length === 0 ? (
          <p className="form-note">No one yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Name</th><th>Email</th><th>Courses</th></tr></thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id}>
                    <td><Link href={`/admin/customers/people/${p.id}`}>{p.name}</Link>{p.jobTitle && <span className="form-note"> · {p.jobTitle}</span>}</td>
                    <td>{p.email || "–"}</td>
                    <td>
                      {(byPerson.get(p.id) ?? []).length === 0
                        ? "Booked for others"
                        : (byPerson.get(p.id) ?? []).map((a) => (
                            <div key={a.id}>{a.courseTitle}, {day(a.courseDate)}: {attendanceState(a)}</div>
                          ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-section">
        <h2>Bookings</h2>
        {bookings.length + bespoke.length === 0 ? (
          <p className="form-note">No bookings yet.</p>
        ) : (
          <ul className="today-list">
            {bookings.map((b) => (
              <li key={b.id}>
                <div>
                  <strong><Link href={`/admin/courses/${b.course_slug}`}>{b.course_title}</Link></strong>{" "}
                  <span className="form-note">{day(b.course_date)} · {b.places} {b.places === 1 ? "place" : "places"} · {b.reference} · booked by {b.contact_name}{b.status === "cancelled" ? " · cancelled" : ""}</span>
                </div>
              </li>
            ))}
            {bespoke.map((b) => (
              <li key={b.id}>
                <div>
                  <strong>{b.title}</strong> <span className="form-note">{day(b.date)} · bespoke · {b.places} places · {b.trainer}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={updateOrganisation.bind(null, id)} className="site-form admin-panel">
        <h2>Details</h2>
        <div className="field-row">
          <Field name="name" label="Name" value={org.name} />
          <div className="field">
            <label htmlFor="sector">Type</label>
            <select id="sector" name="sector" defaultValue={org.sector}>
              {Object.entries(SECTORS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <Field name="org_code" label="Practice or other code (optional)" value={org.orgCode} />
        </div>
        <div className="field-row">
          <Field name="email" label="Email for invoices and news" value={org.email} />
          <Field name="phone" label="Phone" value={org.phone} />
          <Field name="website" label="Website" value={org.website} />
        </div>
        <Field name="address" label="Address" value={org.address} rows={3} />
        <div className="field-row">
          <Field name="town" label="Town" value={org.town} />
          <Field name="postcode" label="Postcode" value={org.postcode} />
          <Field name="nation" label="Nation" value={org.nation} />
        </div>
        <div className="field-row">
          <Field name="nhs_area" label="NHS area or health board (optional)" value={org.nhsArea} />
          <Field name="training_hub" label="Training hub (optional)" value={org.trainingHub} />
        </div>
        <Field name="notes" label="Notes" value={org.notes} rows={4} />
        <button className="btn btn-primary">Save</button>
      </form>

      {others.length > 0 && (
        <form action={mergeOrganisation.bind(null, id)} className="site-form admin-panel">
          <h2>Same organisation twice?</h2>
          <p className="form-note">
            Merge moves this organisation&apos;s bookings and people into the one you pick, then removes this one. It
            can&apos;t be undone.
          </p>
          <div className="field">
            <label htmlFor="into">Merge into</label>
            <select id="into" name="into" defaultValue="">
              <option value="" disabled>Pick an organisation</option>
              {others.map((o) => <option key={o.id} value={o.id}>{o.name}{o.town ? ` (${o.town})` : ""}</option>)}
            </select>
          </div>
          <button className="btn btn-secondary">Merge</button>
        </form>
      )}
    </>
  );
}
