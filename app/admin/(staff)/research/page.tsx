import Link from "next/link";
import { notFound } from "next/navigation";
import { loadMarkets, researchSummary, type Market } from "@/lib/marketing";
import { NOT_SET_UP } from "@/lib/outreach";
import { canEdit, requireStaff } from "@/lib/staff";
import { TPS_CONFIGURED } from "@/lib/tps";

export const dynamic = "force-dynamic";

/** Research (30 Dec 2026, Peter): the target markets and what's been found
 *  for each. It feeds Marketing, which takes 20 at a time. */
export default async function ResearchPage() {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const markets = await loadMarkets();
  if (!markets) {
    return (
      <>
        <h1>Research</h1>
        <p className="admin-warning">{NOT_SET_UP}</p>
      </>
    );
  }
  const figures = await Promise.all(markets.map((m) => researchSummary(m)));
  const card = (m: Market) => {
    const f = figures[markets.indexOf(m)];
    return (
      <article className="admin-card" key={m.id}>
        <div className="admin-card-head">
          <h2><Link href={`/admin/outreach/${m.id}`}>{m.name}</Link></h2>
        </div>
        <p className="admin-card-when">{m.who}</p>
        <ul className="research-figures form-note">
          <li>Waiting to go to Marketing</li><li><strong>{f.toResearch}</strong>{f.toResearch > 0 ? ` (${f.withEmail} with an email)` : ""}</li>
          <li>In Marketing batches</li><li>{f.inMarketing}</li>
          <li>Emailed</li><li>{f.emailed}</li>
          <li>Phone list</li><li>{f.phone}</li>
          <li>Set aside</li><li>{f.setAside}</li>
          <li>{m.kind === "recruitment" ? "Interested" : "Interested or booked"}</li><li>{f.interested}</li>
          <li>Everyone on the list</li><li>{f.total}</li>
        </ul>
        <div className="admin-actions">
          <Link className="btn btn-primary btn-small" href={`/admin/outreach/${m.id}/add`}>Add research</Link>
          <Link className="btn btn-secondary btn-small" href={`/admin/outreach/${m.id}`}>List and wording</Link>
          <Link className="btn btn-secondary btn-small" href={`/admin/outreach?market=${m.id}`}>Marketing</Link>
        </div>
      </article>
    );
  };
  const sales = markets.filter((m) => m.kind === "sales");
  const recruiting = markets.filter((m) => m.kind === "recruitment");

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Research</h1>
          <p className="form-note">
            The markets Afon sells to, and who&apos;s been found in each. Add research here (a spreadsheet or one at a
            time); it waits until Marketing takes the next 20. TPS/CTPS phone checks:{" "}
            {TPS_CONFIGURED ? <strong>on</strong> : <strong className="admin-overdue">off (DATASOAP_API_KEY not set on this site)</strong>}
          </p>
        </div>
      </div>
      <section className="admin-section">
        <h2>Markets</h2>
        <div className="admin-cards">{sales.map(card)}</div>
      </section>
      {recruiting.length > 0 && (
        <section className="admin-section">
          <h2>Trainer recruitment</h2>
          <p className="form-note">Trainers we might work with. They get the trainer invitation, never course emails.</p>
          <div className="admin-cards">{recruiting.map(card)}</div>
        </section>
      )}
      <p className="form-note admin-footnote">
        Research rules: use only addresses an organisation publishes itself (its website or an official directory), never
        bought lists or lists from Thornfields or anyone else. Clinical mailboxes are never used for marketing.
      </p>
    </>
  );
}
