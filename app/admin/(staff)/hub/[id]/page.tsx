import Link from "next/link";
import { notFound } from "next/navigation";
import FileUpload from "@/components/FileUpload";
import { CATALOGUE } from "@/lib/catalogue";
import { canEdit, requireStaff } from "@/lib/staff";
import { BUCKET, MAX_FILE_BYTES, formatBytes } from "@/lib/storage";
import { DOC_KINDS, DOC_STATE_LABEL, NOT_SET_UP, REQUIRED, docState, findTrainerRow, loadHub, mayOpenHub } from "@/lib/trainer-hub";
import { checkDoc, finishDoc, prepareDoc, removeDoc, removeSignOff, setShares, signOff } from "../actions";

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
