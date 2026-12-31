import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { NATIONS, SECTORS, loadStream } from "@/lib/outreach";
import { TPS_CONFIGURED } from "@/lib/tps";
import { importContacts } from "../../actions";

type Props = { params: Promise<{ stream: string }>; searchParams: Promise<{ notice?: string }> };

/** Bring in research (Sourced) or checked rows, from a CSV file or pasted from a spreadsheet. */
export default async function AddContacts({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { stream: id } = await params;
  const { notice } = await searchParams;
  const stream = await loadStream(id);
  if (!stream) notFound();
  const defaultSector = ({ hubs: "training_hub", trainers: "trainer", dental: "dental", care_homes: "care_home", other: "other_healthcare" } as Record<string, string>)[id] ?? "gp_practice";

  return (
    <>
      <p className="admin-back"><Link href={`/admin/outreach/${id}`}>← {stream.name}</Link></p>
      <div className="admin-title">
        <div>
          <h1>Add contacts</h1>
          <p className="form-note">Source first, check, then email: research comes in as Sourced and is never emailed until it&apos;s checked.</p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <form action={importContacts.bind(null, id)} className="site-form admin-panel">
        <fieldset className="field">
          <legend><strong>What is this file?</strong></legend>
          <label className="outreach-radio">
            <input type="radio" name="mode" value="sourced" defaultChecked /> Research, not checked yet. Everything goes in as
            Sourced; nothing is emailed.
          </label>
          <label className="outreach-radio">
            <input type="radio" name="mode" value="checked" /> Checked rows (e.g. a finished checking batch). A row with an
            email becomes Email confirmed; with only a phone number, Phone follow-up. Rows already here are updated.
          </label>
        </fieldset>
        <div className="field">
          <label htmlFor="file">CSV file</label>
          <input id="file" name="file" type="file" accept=".csv,.tsv,.txt,text/csv" />
        </div>
        <div className="field">
          <label htmlFor="rows">Or paste rows from a spreadsheet <span className="optional">(with the header row)</span></label>
          <textarea id="rows" name="rows" rows={6} />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="sector">Sector, if the file doesn&apos;t say</label>
            <select id="sector" name="sector" defaultValue={defaultSector}>
              {Object.entries(SECTORS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="nation">Nation, if the file doesn&apos;t say</label>
            <select id="nation" name="nation" defaultValue="">
              <option value="">Not set</option>
              {NATIONS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="source">Where these came from <span className="optional">(e.g. Scotland GP research, 21 Dec 2026)</span></label>
          <input id="source" name="source" maxLength={200} />
        </div>
        <p className="form-note">
          Columns are matched by name, in most spellings: organisation or practice name, contact name, job title, email,
          email source, confidence, date checked, phone or telephone, mobile or WhatsApp, website, address lines, town,
          postcode, nation, practice or ODS or CQC code, health board or ICB, HSCP or place, cluster or PCN, training hub,
          list size or beds, practice or contract type, type of organisation, sector, notes. Any other column is kept as
          extra detail. Clinical mailboxes are marked and never emailed. Anyone who has unsubscribed is left out.
        </p>
        <p className="form-note">
          {TPS_CONFIGURED
            ? "Every phone number is checked against TPS and CTPS straight after the import. A registered number isn't kept, and a contact with no other way to reach them isn't added."
            : "Phone numbers can't be checked against TPS/CTPS yet (DATASOAP_API_KEY isn't set), so they're kept as Not checked and can't be logged as called."}
        </p>
        <div className="actions"><button className="btn btn-primary btn-small" type="submit">Import</button></div>
      </form>
    </>
  );
}
