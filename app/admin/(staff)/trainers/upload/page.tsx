import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { importTrainers } from "../actions";

type Props = { searchParams: Promise<{ notice?: string }> };

/** Several trainers at once, from a CSV file or rows pasted from a spreadsheet. */
export default async function UploadTrainers({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { notice } = await searchParams;
  return (
    <>
      <p className="admin-back"><Link href="/admin/trainers">← Trainers</Link></p>
      <div className="admin-title">
        <div>
          <h1>Upload a list of trainers</h1>
          <p className="form-note">For trainers already working with Afon. People you&apos;re only approaching go in Trainer research instead.</p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <form action={importTrainers} className="site-form admin-panel">
        <div className="field">
          <label htmlFor="file">CSV file</label>
          <input id="file" name="file" type="file" accept=".csv,.tsv,.txt,text/csv" />
        </div>
        <div className="field">
          <label htmlFor="rows">Or copy the rows from a spreadsheet and paste them here <span className="optional">(with the header row)</span></label>
          <textarea id="rows" name="rows" rows={6} placeholder={"Name\tEmail\tPhone\tNotes\nJo Smith\tjo@example.com\t07700 900123\tTeaches conflict resolution"} />
        </div>
        <p className="form-note">
          The first row must be the headings. Needed: <strong>Name</strong> (or First name and Surname). Optional: Email,
          Phone, Mobile, Notes. Any other column is added to their notes, so nothing is lost. Names already on the list are
          left as they are. From Excel: save as CSV, or just copy and paste the rows.
        </p>
        <div className="actions">
          <button className="btn btn-primary btn-small" type="submit">Add these trainers</button>
        </div>
      </form>
    </>
  );
}
