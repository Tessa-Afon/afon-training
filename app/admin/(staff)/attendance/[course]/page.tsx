import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { VERIFIED_HOW, loadRegister, mayMark, registerCourse } from "@/lib/attendance";
import { NOT_SET_UP } from "@/lib/customers";
import { formatDate, formatPrice } from "@/lib/courses";
import { ukToday } from "@/lib/availability";
import { IS_LIVE } from "@/lib/site-gate";
import { feedbackFor } from "@/lib/feedback";
import { addPerson, bringInNames, issueNow, mark, markRestAttended, reopen, resendCertificate, verifyRegister } from "../actions";

type Props = { params: Promise<{ course: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const LABEL = { booked: "Not marked", attended: "Attended", absent: "Didn't attend" } as const;

export default async function RegisterPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  const { course: param } = await params;
  const { notice } = await searchParams;
  const course = await registerCourse(param);
  if (!course || !mayMark(staff, course)) notFound();
  const lines = await loadRegister(course);
  const editor = canEdit(staff);
  // The sandbox lets you try a register before the course date.
  const before = IS_LIVE && course.date > ukToday();
  const unmarked = (lines ?? []).filter((l) => l.status === "booked" && !l.verifiedAt).length;
  const toCheck = (lines ?? []).filter((l) => l.status !== "booked" && !l.verifiedAt).length;
  const checked = (lines ?? []).filter((l) => l.verifiedAt && l.status === "attended");
  const fb = editor && lines ? await feedbackFor(course.key, course.date) : null;

  return (
    <>
      <p className="admin-back"><Link href="/admin/attendance">← Registers</Link></p>
      <div className="admin-title">
        <div>
          <h1>Register: {course.title}</h1>
          <p className="form-note">{formatDate(course.date)} · {course.trainer}</p>
        </div>
        <form action={bringInNames.bind(null, param)}>
          <button className="btn btn-secondary btn-small">Bring in new names from bookings</button>
        </form>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {before && <p className="admin-warning">This course hasn&apos;t happened yet. Mark the register on or after {formatDate(course.date)}.</p>}

      {!lines ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : (
        <>
          <section className="admin-section today-step">
            <h2>1. Who attended{editor ? " (the trainer marks this)" : ""}</h2>
            {lines.length === 0 ? (
              <p className="form-note">No names yet. Names come from the bookings; press Bring in new names if they were added recently.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Name</th><th>Organisation</th><th>Mark</th><th></th></tr></thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.id}>
                        <td>{l.person.name}{l.person.email && <div className="form-note">{l.person.email}</div>}</td>
                        <td>{l.org?.name ?? "–"}</td>
                        <td>
                          <strong>{LABEL[l.status]}</strong>
                          {l.verifiedAt && <div className="form-note">Checked by {l.verifiedBy} ({l.verifiedHow})</div>}
                          {!l.verifiedAt && l.markedBy && <div className="form-note">Marked by {l.markedBy}</div>}
                        </td>
                        <td>
                          {l.verifiedAt ? (
                            editor && !l.certificateRef && (
                              <form action={reopen.bind(null, param, l.id)}>
                                <button className="btn btn-secondary btn-small">Reopen</button>
                              </form>
                            )
                          ) : (
                            <div className="admin-actions">
                              {l.status !== "attended" && (
                                <form action={mark.bind(null, param, l.id, "attended")}><button className="btn btn-primary btn-small">Attended</button></form>
                              )}
                              {l.status !== "absent" && (
                                <form action={mark.bind(null, param, l.id, "absent")}><button className="btn btn-secondary btn-small">Didn&apos;t attend</button></form>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {unmarked > 1 && !before && (
              <form action={markRestAttended.bind(null, param)}>
                <button className="btn btn-secondary btn-small">Mark the other {unmarked} as attended</button>
              </form>
            )}
            <form action={addPerson.bind(null, param)} className="admin-inline-form">
              <label>Came but not on the list<input name="person" placeholder="Name, email" /></label>
              <label>Organisation<input name="organisation" placeholder="optional" /></label>
              <button className="btn btn-secondary btn-small">Add as attended</button>
            </form>
            {!unmarked && lines.length > 0 && <p className="today-done">✓ Everyone is marked.</p>}
          </section>

          {editor && (
            <section className="admin-section today-step">
              <h2>2. Check it</h2>
              {toCheck === 0 && unmarked === 0 && lines.length > 0 ? (
                <p className="today-done">✓ Checked. {checked.length} attended.</p>
              ) : unmarked > 0 ? (
                <p className="form-note">Waiting for the trainer to mark {unmarked} more.</p>
              ) : (
                <form action={verifyRegister.bind(null, param)} className="site-form">
                  <p className="form-note">
                    Open the Teams attendance report (in the meeting&apos;s chat or Teams calendar entry: Attendance) or the
                    signed register, and make sure the marks above match. Change any that don&apos;t, then confirm.
                  </p>
                  <fieldset className="field">
                    <legend>Checked against</legend>
                    {Object.entries(VERIFIED_HOW).map(([k, v], i) => (
                      <label key={k} className="outreach-radio">
                        <input type="radio" name="how" value={k} defaultChecked={i === 0} /> {v}
                      </label>
                    ))}
                  </fieldset>
                  <button className="btn btn-primary">Confirm the register is right ({toCheck})</button>
                </form>
              )}
              {checked.length > 0 && course.pricePerPerson !== null && (
                <p className="form-note">
                  Fees for checked attendees: {checked.length} × {formatPrice(course.pricePerPerson)} ={" "}
                  {formatPrice(checked.length * course.pricePerPerson)} (before the trainer&apos;s share).
                </p>
              )}
            </section>
          )}

          {editor && checked.length > 0 && (
            <section className="admin-section today-step">
              <h2>3. Certificates</h2>
              {checked.some((l) => !l.certificateRef || (!l.certificateEmailedAt && l.person.email)) ? (
                <form action={issueNow.bind(null, param)}>
                  <p className="form-note">
                    Issues a certificate of attendance to each checked attendee and emails it from bookings@, with the
                    link anyone can use to check it.
                  </p>
                  <button className="btn btn-primary">
                    Issue and email certificates ({checked.filter((l) => !l.certificateRef || !l.certificateEmailedAt).length})
                  </button>
                </form>
              ) : (
                <p className="today-done">✓ Every checked attendee has their certificate.</p>
              )}
              {checked.some((l) => l.certificateRef) && (
                <ul className="today-list">
                  {checked
                    .filter((l) => l.certificateRef)
                    .map((l) => (
                      <li key={l.id}>
                        <div>
                          <strong>{l.person.name}</strong>{" "}
                          <span className="form-note">
                            {l.certificateRef} ·{" "}
                            {l.certificateEmailedAt ? "emailed" : l.person.email ? "not emailed yet" : "no email address: download and send by hand"}
                          </span>
                        </div>
                        <div className="admin-actions">
                          <a className="btn btn-secondary btn-small" href={`/admin/certificates/${l.certificateRef}`} target="_blank" rel="noreferrer">Download</a>
                          {l.person.email && (
                            <form action={resendCertificate.bind(null, param, l.id)}>
                              <button className="btn btn-secondary btn-small">{l.certificateEmailedAt ? "Email again" : "Email it"}</button>
                            </form>
                          )}
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          )}

          {fb && fb.count > 0 && (
            <section className="admin-section today-step">
              <h2>Feedback ({fb.count} of {checked.length})</h2>
              <ul className="admin-flags">
                {fb.overall !== null && <li>Overall: {fb.overall} out of 5</li>}
                {fb.content !== null && <li>Content fit: {fb.content} out of 5</li>}
                {fb.trainer !== null && <li>Trainer: {fb.trainer} out of 5</li>}
                {fb.recommend !== null && <li>Would recommend: {fb.recommend}%</li>}
              </ul>
              {fb.comments.map((c, i) => <blockquote key={i} className="outreach-preview">{c.text}</blockquote>)}
            </section>
          )}
        </>
      )}
    </>
  );
}
