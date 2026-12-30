import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { SECTORS, STAGES, STATUSES, dueNow, loadStream, loadStreamData, waitingReason, type Stage, type Status } from "@/lib/outreach";
import { callable, phonesWaiting } from "@/lib/outreach-phones";
import { TPS_CONFIGURED } from "@/lib/tps";
import { approveStep, checkPhonesNow, withdrawStep } from "../actions";

type Props = {
  params: Promise<{ stream: string }>;
  searchParams: Promise<{ notice?: string; status?: string; stage?: string; q?: string }>;
};

const SHOW = 300;

export const dynamic = "force-dynamic";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–";

export default async function StreamPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { stream: id } = await params;
  const { notice, status, stage, q = "" } = await searchParams;
  const stream = await loadStream(id);
  if (!stream) notFound();
  const { steps, contacts, suppressed } = await loadStreamData(id);
  const due = dueNow(steps, contacts, suppressed);
  const filter = status && status in STATUSES ? (status as Status) : null;
  const stageFilter = stage && stage in STAGES ? (stage as Stage) : null;
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matching = contacts.filter(
    (c) =>
      (!filter || c.status === filter) &&
      (!stageFilter || c.stage === stageFilter) &&
      words.every((w) =>
        [c.organisation, c.name, c.email ?? "", c.postcode, c.town, c.nhsArea, c.clusterPcn, c.orgCode, c.trainingHub]
          .join(" ")
          .toLowerCase()
          .includes(w),
      ),
  );
  const shown = matching.slice(0, SHOW);
  const waiting = await phonesWaiting(id);
  const link = (p: Record<string, string | undefined>) => {
    const qs = new URLSearchParams(Object.entries({ stage: stageFilter ?? undefined, status: filter ?? undefined, q: q || undefined, ...p }).filter(([, v]) => v) as [string, string][]);
    return `/admin/outreach/${id}${qs.size ? `?${qs}` : ""}`;
  };

  return (
    <>
      {id === "trainers" ? (
        <p className="admin-back"><Link href="/admin/trainers#research">← Trainers</Link></p>
      ) : (
        <p className="admin-back"><Link href="/admin/research">← Research</Link> · <Link href={`/admin/outreach?market=${id}`}>Marketing</Link></p>
      )}
      <div className="admin-title">
        <div>
          <h1>{stream.name}</h1>
          <p className="form-note">{stream.who}</p>
        </div>
        <div className="admin-actions">
          <Link className="btn btn-secondary btn-small" href={`/admin/outreach/${id}/add`}>Add contacts</Link>
          {due.length > 0 && (
            <Link className="btn btn-primary btn-small" href={`/admin/outreach/${id}/send`}>Send next batch ({due.length} due)</Link>
          )}
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <section className="admin-section">
        <h2>Wording</h2>
        <div className="admin-cards">
          {steps.map((s) => (
            <article className="admin-card" key={s.id}>
              <div className="admin-card-head">
                <h3>Step {s.position}: {s.name}</h3>
                <span className={`course-status ${s.approved ? "course-status-open" : "course-status-few"}`}>{s.approved ? "Approved" : "Not approved"}</span>
              </div>
              <p><strong>{s.subject}</strong></p>
              <p className="form-note">
                {s.position === 1 ? "Sent first." : `Sent ${s.gapDays} days after step ${s.position - 1}.`}{" "}
                {s.audience === "company" ? "Companies and public bodies only." : "Everyone on this list."}
                {s.approved && s.approvedBy && ` Approved by ${s.approvedBy} on ${when(s.approvedAt)}.`}
              </p>
              <div className="admin-actions">
                <Link className="btn btn-secondary btn-small" href={`/admin/outreach/${id}/steps/${s.position}`}>Read or edit</Link>
                <form action={(s.approved ? withdrawStep : approveStep).bind(null, id, s.position)}>
                  <button className={`btn btn-small ${s.approved ? "btn-secondary" : "btn-primary"}`} type="submit">
                    {s.approved ? "Pause" : "Approve"}
                  </button>
                </form>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="admin-section">
        <h2>Contacts</h2>
        <nav className="admin-actions" aria-label="Stage">
          <Link href={link({ stage: "" })} aria-current={!stageFilter ? "page" : undefined}>All ({contacts.length})</Link>
          {(Object.keys(STAGES) as Stage[]).map((k) => (
            <Link key={k} href={link({ stage: k })} aria-current={stageFilter === k ? "page" : undefined}>
              {STAGES[k]} ({contacts.filter((c) => c.stage === k).length})
            </Link>
          ))}
        </nav>
        <nav className="admin-actions form-note" aria-label="Status">
          <span>Status:</span>
          <Link href={link({ status: "" })} aria-current={!filter ? "page" : undefined}>Any</Link>
          {(Object.keys(STATUSES) as Status[]).map((k) => {
            const n = contacts.filter((c) => c.status === k).length;
            return n ? (
              <Link key={k} href={link({ status: k })} aria-current={filter === k ? "page" : undefined}>
                {STATUSES[k]} ({n})
              </Link>
            ) : null;
          })}
        </nav>
        <form className="admin-actions" action={`/admin/outreach/${id}`}>
          {stageFilter && <input type="hidden" name="stage" value={stageFilter} />}
          {filter && <input type="hidden" name="status" value={filter} />}
          <div className="field">
            <label htmlFor="q" className="sr-only">Find</label>
            <input id="q" name="q" defaultValue={q} placeholder="Find: name, email, postcode, board, cluster, code" />
          </div>
          <button className="btn btn-secondary btn-small" type="submit">Find</button>
        </form>
        {TPS_CONFIGURED && waiting > 0 && (
          <form action={checkPhonesNow.bind(null, id)} className="admin-actions">
            <span className="form-note">{waiting} phone {waiting === 1 ? "number is" : "numbers are"} waiting for a TPS/CTPS check.</span>
            <button className="btn btn-secondary btn-small" type="submit">Check phone numbers</button>
          </form>
        )}
        <div className="admin-panel">
          {shown.length === 0 ? (
            <p>{contacts.length ? "No contacts match." : "No contacts yet. Press Add contacts to bring in a research file."}</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Organisation</th>
                    <th>Contact</th>
                    <th>Area</th>
                    <th>Stage and status</th>
                    <th>Next</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/admin/outreach/${id}/contacts/${c.id}`}><strong>{c.organisation || "(no name)"}</strong></Link>
                        <div className="form-note">{[SECTORS[c.sector], c.postcode].filter(Boolean).join(", ")}</div>
                      </td>
                      <td>
                        {c.name && <div>{c.name}</div>}
                        <div className="form-note">{c.email ?? "No email"}{c.email && c.emailConfidence !== "unknown" && c.stage === "sourced" ? ` (${c.emailConfidence})` : ""}</div>
                        {(c.phone || c.mobile) && (
                          <div className="form-note">
                            {[c.phone, c.mobile].filter(Boolean).join(" · ")} {callable(c) ? "✓ TPS clear" : "· TPS not checked"}
                          </div>
                        )}
                      </td>
                      <td>{[c.nhsArea, c.clusterPcn].filter(Boolean).join(", ") || c.area || "–"}</td>
                      <td>
                        {STAGES[c.stage]}
                        <div className="form-note">{STATUSES[c.status]}{c.lastStep ? `, step ${c.lastStep} sent ${when(c.lastSentAt)}` : ""}</div>
                      </td>
                      <td className="form-note">{waitingReason(c, steps, suppressed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {matching.length > SHOW && (
            <p className="form-note">Showing the first {SHOW} of {matching.length}. Use Find or pick a stage to narrow it down.</p>
          )}
        </div>
        <p className="form-note admin-footnote">
          Only Email confirmed contacts are ever emailed. To check a Sourced contact, open it, look at their website or
          the current official list, then confirm the email or move them to the phone list. Replies come to Tess&apos;s
          mailbox, not here: when someone replies, set their status (Replied, Interested, Booked or Not interested),
          which stops any more emails to them.
        </p>
      </section>
    </>
  );
}
