import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { datesFor, findCatalogueCourse } from "@/lib/catalogue";
import { formatDate, formatTimeRange, upcomingCourses } from "@/lib/courses";
import { INTEREST_STATUS, NOT_SET_UP, loadDemand } from "@/lib/course-interest";
import { requestDates, setInterest, setRequest } from "../actions";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** One course: its dates, who has registered interest, and Add dates. */
export default async function CourseAdmin({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { slug } = await params;
  const { notice } = await searchParams;
  const c = findCatalogueCourse(slug);
  if (!c) notFound();
  const dates = datesFor(c, upcomingCourses());
  const demand = await loadDemand(slug);
  const interest = demand?.interest ?? [];
  const requests = demand?.requests.filter((r) => r.status === "requested") ?? [];
  const toTell = interest.filter((i) => i.status === "new").map((i) => i.email);
  const half = /half/i.test(c.length);

  return (
    <>
      <p className="admin-back"><Link href="/admin/course-list">← Course list</Link></p>
      <div className="admin-title">
        <div>
          <h1>{c.title}</h1>
          <p className="form-note">
            {c.area} · {c.length} · {c.delivery}
            <br />
            Suggested trainer: {c.trainers}
          </p>
        </div>
        <Link className="btn btn-secondary btn-small" href={`/course-list#${c.slug}`} target="_blank">On the website</Link>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {!demand && <p className="admin-warning">{NOT_SET_UP}</p>}
      <p>{c.summary}</p>

      <div className="admin-two-col admin-cards">
        <section className="admin-panel">
          <h2>Dates</h2>
          {dates.length ? (
            <ul className="admin-flags">
              {dates.map((d) => (
                <li key={d.slug}>
                  <Link href={`/admin/courses/${d.slug}`}>{formatDate(d.date)}, {formatTimeRange(d)}</Link> · {d.trainer}
                </li>
              ))}
            </ul>
          ) : (
            <p className="form-note">No dates yet: the website shows &quot;Dates to be finalised&quot; and Register your interest.</p>
          )}
          {requests.length > 0 && (
            <>
              <h3>Requested, not on the website yet</h3>
              <ul className="admin-flags">
                {requests.map((r) => (
                  <li key={r.id}>
                    {formatDate(r.courseDate)} {r.startTime}–{r.endTime}
                    {r.trainer && `, ${r.trainer}`}
                    {r.price && `, £${r.price}`}
                    <span className="form-note"> · asked by {r.requestedBy} {day(r.createdAt)}</span>{" "}
                    <form action={setRequest.bind(null, slug, r.id, "on_site")} style={{ display: "inline" }}>
                      <button className="link-button" type="submit">It&apos;s on</button>
                    </form>{" "}
                    ·{" "}
                    <form action={setRequest.bind(null, slug, r.id, "withdrawn")} style={{ display: "inline" }}>
                      <button className="link-button" type="submit">Withdraw</button>
                    </form>
                  </li>
                ))}
              </ul>
            </>
          )}
          <details className="admin-edit" open={!dates.length && !requests.length}>
            <summary>Add dates</summary>
            <form action={requestDates.bind(null, slug)} className="site-form">
              <div className="field-row">
                <div className="field"><label htmlFor="d1">Date</label><input id="d1" name="date" type="date" required /></div>
                <div className="field"><label htmlFor="d2">Another date <span className="optional">(optional)</span></label><input id="d2" name="date" type="date" /></div>
                <div className="field"><label htmlFor="d3">Another <span className="optional">(optional)</span></label><input id="d3" name="date" type="date" /></div>
              </div>
              <div className="field-row">
                <div className="field"><label htmlFor="st">Start</label><input id="st" name="start_time" type="time" defaultValue="09:30" /></div>
                <div className="field"><label htmlFor="en">End</label><input id="en" name="end_time" type="time" defaultValue={half ? "12:30" : "16:30"} /></div>
                <div className="field"><label htmlFor="pr">Price per person (£)</label><input id="pr" name="price" type="number" min={0} defaultValue={half ? 49 : 95} /></div>
                <div className="field"><label htmlFor="mx">Most places</label><input id="mx" name="max_attendees" type="number" min={1} defaultValue={15} /></div>
              </div>
              <div className="field-row">
                <div className="field"><label htmlFor="tr">Trainer</label><input id="tr" name="trainer" defaultValue={/^tbc$/i.test(c.trainers.trim()) ? "" : c.trainers.split(",")[0].trim()} /></div>
                <div className="field"><label htmlFor="dl">Delivery</label><input id="dl" name="delivery" defaultValue="Online via Microsoft Teams" /></div>
              </div>
              <div className="field"><label htmlFor="nt">Notes <span className="optional">(optional)</span></label><textarea id="nt" name="notes" rows={2} /></div>
              <p className="form-note">
                Course dates on the website still come from the site&apos;s code, so a request goes on the site when you ask
                Claude to &quot;add the requested dates&quot;. Then press &quot;It&apos;s on&quot;.
              </p>
              <div className="actions"><button className="btn btn-primary btn-small" type="submit">Request these dates</button></div>
            </form>
          </details>
        </section>

        <section className="admin-panel">
          <h2>Registered interest ({interest.length})</h2>
          {interest.length === 0 ? (
            <p className="form-note">Nobody yet. The website&apos;s Register your interest form fills this in.</p>
          ) : (
            <>
              {toTell.length > 0 && (
                <p className="form-note">
                  Not yet told about dates: <a href={`mailto:?bcc=${toTell.join(",")}&subject=${encodeURIComponent(`${c.title}: dates now open`)}`}>email all {toTell.length} (Bcc)</a>
                </p>
              )}
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr><th>Who</th><th>Wants</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {interest.map((i) => (
                      <tr key={i.id}>
                        <td>
                          <strong>{i.organisation}</strong>
                          <div>{i.name}, <a href={`mailto:${i.email}`}>{i.email}</a></div>
                          <div className="form-note">{[i.area, day(i.createdAt), i.keepInformed && "happy to hear about other courses"].filter(Boolean).join(" · ")}</div>
                        </td>
                        <td>
                          {i.places ? `${i.places} ${i.places === 1 ? "place" : "places"}` : "–"}
                          <div className="form-note">{i.format}</div>
                          {i.notes && <div className="form-note">{i.notes}</div>}
                        </td>
                        <td>
                          <form action={setInterest.bind(null, slug, i.id)} className="admin-actions">
                            <select name="status" defaultValue={i.status} aria-label="Status">
                              {Object.entries(INTEREST_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                            <button className="link-button" type="submit">Save</button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
