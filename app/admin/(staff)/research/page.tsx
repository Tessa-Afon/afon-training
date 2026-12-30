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
        <p className="admin-card-when research-who">{m.who}</p>
        <dl className="research-figures">
          <div title={`${f.withEmail} of them with an email`}><dt>Waiting</dt><dd>{f.toResearch}</dd></div>
          <div><dt>In batches</dt><dd>{f.inMarketing}</dd></div>
          <div><dt>Emailed</dt><dd>{f.emailed}</dd></div>
          <div><dt>Phone list</dt><dd>{f.phone}</dd></div>
          <div><dt>Set aside</dt><dd>{f.setAside}</dd></div>
          <div><dt>Interested</dt><dd>{f.interested}</dd></div>
        </dl>
        <p className="form-note">{f.total} on the list{f.toResearch > 0 ? `, ${f.withEmail} waiting with an email` : ""}.</p>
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
        <div className="admin-cards research-cards">{sales.map(card)}</div>
      </section>
      {recruiting.length > 0 && (
        <section className="admin-section">
          <h2>Trainer recruitment</h2>
          <p className="form-note">Trainers we might work with. They get the trainer invitation, never course emails.</p>
          <div className="admin-cards research-cards">{recruiting.map(card)}</div>
        </section>
      )}
      <p className="form-note admin-footnote">
        Research rules: use only addresses an organisation publishes itself (its website or an official directory), never
        bought lists or lists from Thornfields or anyone else. Clinical mailboxes are never used for marketing.
      </p>
    </>
  );
}
