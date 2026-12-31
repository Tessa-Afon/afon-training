import Link from "next/link";
import { notFound } from "next/navigation";
import FileUpload from "@/components/FileUpload";
import { CATALOGUE } from "@/lib/catalogue";
import { canEdit, requireStaff } from "@/lib/staff";
import { BUCKET, MAX_FILE_BYTES, formatBytes } from "@/lib/storage";
import { DOC_KINDS, DOC_STATE_LABEL, NOT_SET_UP, REQUIRED, docState, findTrainerRow, loadHub, mayOpenHub } from "@/lib/trainer-hub";
import { CLAIM_STATUS, claimableFor, claimsFor } from "@/lib/claims";
import { formatDate, formatPrice } from "@/lib/courses";
import { approveClaim, checkDoc, finishDoc, makeClaim, markClaimPaid, prepareDoc, rejectClaim, removeDoc, removeSignOff, setShares, signOff } from "../actions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const day = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");

export default async function HubPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  const { id } = await params;
  const { notice } = await searchParams;
  const trainer = await findTrainerRow(id);
  if (!trainer || !mayOpenHub(staff, trainer)) notFound();
  const hub = await loadHub(trainer);
  const editor = canEdit(staff);
  const signed = new Set(hub?.courses.map((c) => c.key));
  const [claimable, claims] = hub ? await Promise.all([claimableFor(trainer), claimsFor(trainer.id)]) : [null, null];

  return (
    <>
      {editor && <p className="admin-back"><Link href="/admin/hub">← Trainer hub</Link></p>}
      <div className="admin-title">
        <div>
          <h1>{editor ? trainer.name : "Your trainer hub"}</h1>
          <p className="form-note">
            {hub?.ready ? "✓ Ready to deliver: DBS, insurance and agreement checked." : "Before delivering, Afon needs a checked DBS, insurance and signed agreement."}
          </p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {!hub ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : (
        <>
          <section className="admin-section today-step">
            <h2>Documents</h2>
            <ul className="admin-flags">
              {REQUIRED.map((k) => {
                const s = docState(hub.latest[k]);
                return (
                  <li key={k} className={s === "ok" ? undefined : "flag-warn"}>
                    {DOC_KINDS[k]}: {DOC_STATE_LABEL[s]}
                    {hub.latest[k]?.expiresOn && ` (runs out ${day(hub.latest[k]!.expiresOn)})`}
                  </li>
                );
              })}
            </ul>
            {hub.docs.length > 0 && (
              <ul className="today-list">
                {hub.docs.map((d) => (
                  <li key={d.id}>
                    <div>
                      <strong><a href={`/admin/files/doc/${d.id}`} target="_blank" rel="noreferrer">{d.title || DOC_KINDS[d.kind]}</a></strong>{" "}
                      <span className="form-note">
                        {DOC_KINDS[d.kind]} · {d.fileName} ({formatBytes(d.sizeBytes)}) · uploaded {day(d.createdAt)} by {d.uploadedBy}
                        {d.expiresOn && ` · runs out ${day(d.expiresOn)}`}
                        {d.checkedAt ? ` · checked by ${d.checkedBy}` : " · not checked yet"}
                      </span>
                    </div>
                    {editor && (
                      <div className="admin-actions">
                        {!d.checkedAt && (
                          <form action={checkDoc.bind(null, trainer.id, d.id)} className="admin-inline-form">
                            <label>Runs out <input type="date" name="expires_on" defaultValue={d.expiresOn ?? ""} /></label>
                            <button className="btn btn-primary btn-small">It&apos;s right: mark checked</button>
                          </form>
                        )}
                        <form action={removeDoc.bind(null, trainer.id, d.id)}>
                          <button className="btn btn-secondary btn-small">Remove</button>
                        </form>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <FileUpload
              bucket={BUCKET}
              maxBytes={MAX_FILE_BYTES}
              label="Upload document"
              prepare={prepareDoc.bind(null, trainer.id)}
              finish={finishDoc.bind(null, trainer.id)}
              extra={
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="kind">What is it?</label>
                    <select id="kind" name="kind" defaultValue="dbs">
                      {Object.entries(DOC_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                  <div className="field"><label htmlFor="title">Name it (optional)</label><input id="title" name="title" placeholder="e.g. Enhanced DBS 2026" /></div>
                  <div className="field"><label htmlFor="expires_on">Runs out (if it does)</label><input id="expires_on" name="expires_on" type="date" /></div>
                </div>
              }
            />
          </section>

          <section className="admin-section today-step">
            <h2>Courses {editor ? "signed off" : "you're signed off for"}</h2>
            {hub.courses.length === 0 ? (
              <p className="form-note">None yet.{editor ? "" : " Chris signs you off for each course you'll deliver; its course pack then opens to you."}</p>
            ) : (
              <ul className="today-list">
                {hub.courses.map((c) => (
                  <li key={c.key}>
                    <div>
                      <strong><Link href={`/admin/packs/${c.key}`}>{c.title}</Link></strong>{" "}
                      <span className="form-note">signed off by {c.signedOffBy}, {day(c.signedOffAt)}</span>
                    </div>
                    {editor && (
                      <form action={removeSignOff.bind(null, trainer.id, c.key)}>
                        <button className="btn btn-secondary btn-small">Remove</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {editor && (
              <form action={signOff.bind(null, trainer.id)} className="admin-inline-form">
                <label>
                  Sign off for
                  <select name="course_key" defaultValue="">
                    <option value="" disabled>Pick a course</option>
                    {CATALOGUE.filter((c) => !signed.has(c.slug)).map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
                  </select>
                </label>
                <button className="btn btn-secondary btn-small">Sign off</button>
              </form>
            )}
          </section>

          <section className="admin-section today-step">
            <h2>Claims</h2>
            <p className="form-note">
              After a course, once Chris has confirmed the register, claim here. The amount is worked out from the checked
              attendees and your share. When it&apos;s approved, send your invoice for that amount to admin@afontraining.co.uk.
            </p>
            {claimable && claimable.length > 0 && (
              <ul className="today-list">
                {claimable.map((c) => (
                  <li key={`${c.courseSlug}|${c.courseDate}`}>
                    <div>
                      <strong>{c.courseTitle}</strong>{" "}
                      <span className="form-note">
                        {formatDate(c.courseDate)} ·{" "}
                        {c.kind === "open"
                          ? `${c.attendees} checked × price = ${formatPrice(c.fees)}`
                          : `in-house, agreed price ${formatPrice(c.fees)}`}{" "}
                        × {c.sharePercent}% = <strong>{formatPrice(c.amount)}</strong>
                      </span>
                    </div>
                    {c.blocked ? (
                      <p className="form-note">Not yet: {c.blocked}.</p>
                    ) : (
                      <form action={makeClaim.bind(null, trainer.id, c.courseSlug, c.courseDate)}>
                        <button className="btn btn-primary btn-small">Claim {formatPrice(c.amount)}</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {claims && claims.length > 0 ? (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Course</th><th>Date</th><th className="num">Amount</th><th>Where it is</th>{editor && <th></th>}</tr></thead>
                  <tbody>
                    {claims.map((c) => (
                      <tr key={c.id}>
                        <td>{c.courseTitle}<div className="form-note">{c.attendees} attendees, fees {formatPrice(c.fees)}, {c.sharePercent}%</div></td>
                        <td>{formatDate(c.courseDate)}</td>
                        <td className="num">{formatPrice(c.amount)}</td>
                        <td>
                          {CLAIM_STATUS[c.status]}
                          {c.status === "paid" && c.trainerInvoiceRef && <div className="form-note">Invoice {c.trainerInvoiceRef}, {day(c.paidAt)}</div>}
                        </td>
                        {editor && (
                          <td>
                            {c.status === "claimed" && (
                              <div className="admin-actions">
                                <form action={approveClaim.bind(null, trainer.id, c.id)}><button className="btn btn-primary btn-small">Approve</button></form>
                                <form action={rejectClaim.bind(null, trainer.id, c.id)} className="admin-inline-form">
                                  <input name="why" placeholder="Why not?" />
                                  <button className="btn btn-secondary btn-small">Don&apos;t approve</button>
                                </form>
                              </div>
                            )}
                            {c.status === "approved" && (
                              <form action={markClaimPaid.bind(null, trainer.id, c.id)} className="admin-inline-form">
                                <input name="trainer_invoice_ref" placeholder="Their invoice no." />
                                <button className="btn btn-primary btn-small">Mark paid</button>
                              </form>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              !claimable?.length && <p className="form-note">No claims yet.</p>
            )}
          </section>

          <section className="admin-section today-step">
            <h2>Share of fees</h2>
            {editor ? (
              <form action={setShares.bind(null, trainer.id)} className="admin-inline-form">
                <label>Open courses (%) <input name="share_open" type="number" min={0} max={100} step="0.5" defaultValue={trainer.shareOpen} /></label>
                <label>In-house courses (%) <input name="share_inhouse" type="number" min={0} max={100} step="0.5" defaultValue={trainer.shareInhouse} /></label>
                <button className="btn btn-secondary btn-small">Save</button>
              </form>
            ) : (
              <p className="form-note">Open courses: {trainer.shareOpen}% of fees for checked attendees. In-house courses: {trainer.shareInhouse}% of the agreed price.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
