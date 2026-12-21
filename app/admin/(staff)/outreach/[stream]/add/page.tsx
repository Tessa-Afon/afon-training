import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { CSV_COLUMNS, LEGAL_FORMS, loadStream } from "@/lib/outreach";
import { addContacts } from "../../actions";

type Props = { params: Promise<{ stream: string }>; searchParams: Promise<{ notice?: string }> };

export default async function AddContacts({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { stream: id } = await params;
  const { notice } = await searchParams;
  const stream = await loadStream(id);
  if (!stream) notFound();

  return (
    <>
      <p className="admin-back"><Link href={`/admin/outreach/${id}`}>← {stream.name}</Link></p>
      <div className="admin-title"><h1>Add contacts</h1></div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <div className="admin-two-col admin-cards">
        <form action={addContacts.bind(null, id)} className="site-form admin-panel">
          <h2>Paste from a spreadsheet</h2>
          <p className="form-note">
            Copy the rows from Excel or Google Sheets, including a header row, and paste them here. Columns it reads:{" "}
            {CSV_COLUMNS.join(", ")}. Only email is required. Anyone already on this list, or who has unsubscribed, is
            left out.
          </p>
          <div className="field">
            <label htmlFor="rows">Rows</label>
            <textarea id="rows" name="rows" rows={12} placeholder={`${CSV_COLUMNS.join(",")}\nNorthshire Training Hub,Sam Taylor,sam.taylor@example.nhs.uk,,,Northshire,public_body,Found on the hub's contact page`} />
          </div>
          <div className="field">
            <label htmlFor="source">Where these came from <span className="optional">(e.g. ICB websites, Dec 2026)</span></label>
            <input id="source" name="source" maxLength={200} />
          </div>
          <div className="actions"><button className="btn btn-primary btn-small" type="submit">Add these</button></div>
        </form>
        <form action={addContacts.bind(null, id)} className="site-form admin-panel">
          <h2>Or add one</h2>
          <div className="field">
            <label htmlFor="one-org">Organisation</label>
            <input id="one-org" name="organisation" maxLength={200} />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="one-name">Name</label>
              <input id="one-name" name="name" maxLength={120} />
            </div>
            <div className="field">
              <label htmlFor="one-email">Email <span className="required" aria-hidden="true">*</span></label>
              <input id="one-email" name="email" type="email" required />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="one-area">Area</label>
              <input id="one-area" name="area" maxLength={120} />
            </div>
            <div className="field">
              <label htmlFor="one-form">Type of organisation</label>
              <select id="one-form" name="legal_form" defaultValue="unknown">
                {Object.entries(LEGAL_FORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="one-phone">Telephone</label>
              <input id="one-phone" name="phone" maxLength={60} />
            </div>
            <div className="field">
              <label htmlFor="one-web">Website</label>
              <input id="one-web" name="website" maxLength={200} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="one-notes">Notes</label>
            <textarea id="one-notes" name="notes" rows={3} />
          </div>
          <div className="actions"><button className="btn btn-primary btn-small" type="submit">Add</button></div>
        </form>
      </div>
    </>
  );
}
