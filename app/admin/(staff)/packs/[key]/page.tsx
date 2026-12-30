import Link from "next/link";
import { notFound } from "next/navigation";
import FileUpload from "@/components/FileUpload";
import { canEdit, requireStaff } from "@/lib/staff";
import { BUCKET, MAX_FILE_BYTES, formatBytes } from "@/lib/storage";
import { PACK_KINDS, PACK_REQUIRED, PACK_STATUS, loadPack, mayViewPack } from "@/lib/packs";
import { NOT_SET_UP } from "@/lib/trainer-hub";
import { addPackLink, approvePack, finishPackFile, preparePackFile, reopenPack, retirePackFile, savePack } from "../actions";

type Props = { params: Promise<{ key: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const day = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");

export default async function PackPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  const { key } = await params;
  const { notice } = await searchParams;
  if (!(await mayViewPack(staff, key))) notFound();
  const data = await loadPack(key);
  if (!data) notFound();
  const { course, pack, current, older } = data;
  const editor = canEdit(staff);
  const missing = PACK_REQUIRED.filter((k) => !current.some((f) => f.kind === k));

  return (
    <>
      <p className="admin-back">{editor ? <Link href="/admin/packs">← Course packs</Link> : <Link href="/admin/hub">← Your hub</Link>}</p>
      <div className="admin-title">
        <div>
          <h1>{course.title}</h1>
          <p className="form-note">{course.length} · {course.delivery} · {course.sectors}</p>
          {pack && (
            <p className="form-note">
              <strong>{PACK_STATUS[pack.status]}</strong>, version {pack.version}
              {pack.approvedAt && pack.status === "approved" && `, approved by ${pack.approvedBy} on ${day(pack.approvedAt)}`}
              {pack.reviewDue && `. Review due ${day(pack.reviewDue)}`}
              {pack.owner && `. Written by ${pack.owner}`}.
            </p>
          )}
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {!pack ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : (
        <>
          {!editor && pack.status !== "approved" && (
            <p className="admin-warning">This pack is still a draft. Check with Chris before using it with a group.</p>
          )}
          <section className="admin-section today-step">
            <h2>In the pack</h2>
            {current.length === 0 ? (
              <p className="form-note">Nothing yet.</p>
            ) : (
              <ul className="today-list">
                {current.map((f) => (
                  <li key={f.id}>
                    <div>
                      <strong>
                        {f.filePath ? (
                          <a href={`/admin/files/pack/${f.id}`} target="_blank" rel="noreferrer">{f.title}</a>
                        ) : (
                          <a href={f.sourceUrl} target="_blank" rel="noreferrer">{f.title}</a>
                        )}
                      </strong>{" "}
                      <span className="form-note">
                        {PACK_KINDS[f.kind]}
                        {f.filePath ? ` · ${f.fileName} (${formatBytes(f.sizeBytes)})` : " · web link"} · added {day(f.createdAt)} by {f.uploadedBy}
                      </span>
                      {f.notes && <div className="form-note">{f.notes}</div>}
                    </div>
                    {editor && (
                      <form action={retirePackFile.bind(null, key, f.id)}>
                        <button className="btn btn-secondary btn-small">Take out (keep as older version)</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {editor && missing.length > 0 && <p className="form-note">Still needs: {missing.map((k) => PACK_KINDS[k].toLowerCase()).join(", ")}.</p>}
          </section>

          {editor && (
            <>
              <section className="admin-section today-step">
                <h2>Add to the pack</h2>
                <FileUpload
                  bucket={BUCKET}
                  maxBytes={MAX_FILE_BYTES}
                  label="Upload file"
                  prepare={preparePackFile.bind(null, key)}
                  finish={finishPackFile.bind(null, key)}
                  extra={
                    <>
                      <div className="field-row">
                        <div className="field">
                          <label htmlFor="kind">What is it?</label>
                          <select id="kind" name="kind" defaultValue="slides">
                            {Object.entries(PACK_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                        </div>
                        <div className="field"><label htmlFor="title">Name (optional)</label><input id="title" name="title" /></div>
                        {current.some((f) => f.filePath) && (
                          <div className="field">
                            <label htmlFor="replaces">Replaces (optional)</label>
                            <select id="replaces" name="replaces" defaultValue="">
                              <option value="">Nothing: it&apos;s new</option>
                              {current.filter((f) => f.filePath).map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
                            </select>
                          </div>
                        )}
                      </div>
                      <div className="field"><label htmlFor="notes">Notes (what changed, where it came from)</label><input id="notes" name="notes" /></div>
                    </>
                  }
                />
                <form action={addPackLink.bind(null, key)} className="admin-inline-form">
                  <label>Or a web source <input name="source_url" placeholder="https://www.cqc.org.uk/…" /></label>
                  <label>Name <input name="title" placeholder="optional" /></label>
                  <button className="btn btn-secondary btn-small">Add link</button>
                </form>
              </section>

              <form action={savePack.bind(null, key)} className="site-form admin-panel">
                <h2>About the pack</h2>
                <div className="field-row">
                  {pack.status !== "approved" && (
                    <div className="field">
                      <label htmlFor="status">Stage</label>
                      <select id="status" name="status" defaultValue={pack.status}>
                        <option value="draft">{PACK_STATUS.draft}</option>
                        <option value="in_review">{PACK_STATUS.in_review}</option>
                      </select>
                    </div>
                  )}
                  <div className="field"><label htmlFor="version">Version</label><input id="version" name="version" defaultValue={pack.version} /></div>
                  <div className="field"><label htmlFor="owner">Written by</label><input id="owner" name="owner" defaultValue={pack.owner} /></div>
                  <div className="field"><label htmlFor="review_due">Review due</label><input id="review_due" name="review_due" type="date" defaultValue={pack.reviewDue ?? ""} /></div>
                </div>
                <div className="field"><label htmlFor="pnotes">Notes</label><textarea id="pnotes" name="notes" rows={3} defaultValue={pack.notes} /></div>
                <button className="btn btn-primary">Save</button>
              </form>

              <section className="admin-section today-step">
                <h2>Approval</h2>
                {pack.status === "approved" ? (
                  <form action={reopenPack.bind(null, key)}>
                    <p className="form-note">Approved. To change it, put it back to draft, make the changes, raise the version and approve again.</p>
                    <button className="btn btn-secondary btn-small">Back to draft</button>
                  </form>
                ) : (
                  <form action={approvePack.bind(null, key)}>
                    <p className="form-note">Approve once the content has been checked (who approves: Tess, unless Peter decides otherwise). Review falls due a year on.</p>
                    <button className="btn btn-primary btn-small" disabled={missing.length > 0}>Approve version {pack.version}</button>
                  </form>
                )}
              </section>
            </>
          )}

          {older.length > 0 && (
            <section className="admin-section">
              <h2>Older versions</h2>
              <ul className="admin-flags">
                {older.map((f) => (
                  <li key={f.id}>
                    {f.filePath ? <a href={`/admin/files/pack/${f.id}`} target="_blank" rel="noreferrer">{f.title}</a> : <a href={f.sourceUrl}>{f.title}</a>}{" "}
                    ({PACK_KINDS[f.kind]}, added {day(f.createdAt)}, replaced {day(f.replacedAt)})
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
