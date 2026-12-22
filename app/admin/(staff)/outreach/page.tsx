import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { TPS_CONFIGURED } from "@/lib/tps";
import { DAILY_LIMIT, NOT_SET_UP, SENDS_FOR_REAL, STAGES, STATUSES, loadStreams, sentToday, type Stage } from "@/lib/outreach";

type Props = { searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

/** Outreach: one card per list (hubs, practices, trainers). */
export default async function OutreachPage({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { notice } = await searchParams;
  const streams = await loadStreams();
  const today = streams ? await sentToday() : 0;

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Outreach</h1>
          <p className="form-note">
            Emails to training hubs, practices and trainers, in Tess&apos;s name. Source first, check, then email: add
            research, confirm each email (or move them to the phone list), approve the wording, then send a batch each
            day. Sent today: {today} of {DAILY_LIMIT}.
          </p>
          <p className="form-note">
            TPS/CTPS phone checks:{" "}
            {TPS_CONFIGURED ? <strong>on</strong> : <strong className="admin-overdue">off (DATASOAP_API_KEY not set on this site)</strong>}
          </p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {!SENDS_FOR_REAL && (
        <p className="admin-warning">
          Sandbox: emails here never go to contacts. Each one comes to you instead, so you can see exactly what would be
          sent.
        </p>
      )}
      {!streams ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : (
        <div className="admin-cards">
          {streams.map((s) => (
            <article className="admin-card" key={s.id}>
              <div className="admin-card-head">
                <h2><Link href={`/admin/outreach/${s.id}`}>{s.name}</Link></h2>
              </div>
              <p className="admin-card-when">{s.who}</p>
              <ul className="admin-flags">
                <li className={s.due ? "flag-new" : undefined}>{s.due} due an email now</li>
                {s.total > 0 && (
                  <li>
                    {(Object.keys(STAGES) as Stage[])
                      .filter((k) => s.stages[k])
                      .map((k) => `${s.stages[k]} ${STAGES[k].toLowerCase()}`)
                      .join(", ")}
                  </li>
                )}
                <li>
                  {s.total} on the list
                  {s.total > 0 &&
                    `: ${Object.entries(s.counts)
                      .map(([k, n]) => `${n} ${STATUSES[k as keyof typeof STATUSES].toLowerCase()}`)
                      .join(", ")}`}
                </li>
                <li className={s.stepsApproved < s.steps ? "flag-warn" : undefined}>
                  Wording approved: {s.stepsApproved} of {s.steps} steps
                </li>
              </ul>
              <Link className="btn btn-primary btn-small" href={`/admin/outreach/${s.id}`}>Open</Link>
            </article>
          ))}
        </div>
      )}
      <p className="form-note admin-footnote">
        The rules: email organisations (companies, LLPs, NHS and public bodies, charities) at addresses they publish for
        this kind of thing. English GP practices that are partnerships count as individuals, so don&apos;t email them
        until they&apos;ve asked to hear from us (for example through Register your interest). Never use lists from
        Thornfields or anyone else. Everyone who unsubscribes is kept off every list for good.
      </p>
    </>
  );
}
