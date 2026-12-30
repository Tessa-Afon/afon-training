import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { TPS_CONFIGURED } from "@/lib/tps";
import {
  CONFIDENCE,
  DAILY_LIMIT,
  EMAIL_TYPES,
  NOT_SET_UP,
  SENDS_FOR_REAL,
  STAGES,
  STATUSES,
  loadStreams,
  type Stage,
} from "@/lib/outreach";
import { REPLY_DAYS, TODAY_SHOW, findContacts, loadToday, searchLink, type TodayContact } from "@/lib/outreach-today";
import { REPLIES_ON, openReplies, recentAutomatic, type OpenReply } from "@/lib/outreach-replies";
import { SourcePicker } from "./SourcePicker";
import { confirmEmail, handleReply, setStage, setStatus } from "./actions";

type Props = { searchParams: Promise<{ notice?: string; find?: string }> };

export const dynamic = "force-dynamic";

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "–";
const contactLink = (c: TodayContact) => `/admin/outreach/${c.streamId}/contacts/${c.id}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The buttons for recording what happened after an email. */
function StatusButtons({ c }: { c: TodayContact }) {
  const pick = ["replied", "interested", "not_interested", "bounced", "unsubscribed"] as const;
  return (
    <div className="admin-actions">
      {pick.map((s) => (
        <form key={s} action={setStatus.bind(null, c.id, s)}>
          <button className={`btn btn-small ${s === "interested" ? "btn-primary" : "btn-secondary"}`}>{STATUSES[s]}</button>
        </form>
      ))}
    </div>
  );
}

/** One reply the site received, with what it means. */
function ReplyCard({ r, back }: { r: OpenReply; back: string }) {
  const pick = [
    ["interested", "Interested", "btn-primary"],
    ["replied", "Noted, nothing more", "btn-secondary"],
    ["not_interested", "Not interested", "btn-secondary"],
    ["unsubscribed", "Unsubscribe", "btn-secondary"],
    ["ignore", "Nothing to do", "btn-secondary"],
  ] as const;
  return (
    <li className="today-reply today-anchor" id={`r-${r.id}`}>
      <div>
        <strong>{r.contact ? <Link href={contactLink(r.contact)}>{r.contact.organisation || r.contact.email}</Link> : r.fromName || r.fromEmail}</strong>{" "}
        <span className="form-note">
          {r.fromName ? `${r.fromName} ` : ""}&lt;{r.fromEmail}&gt; · {day(r.receivedAt)}
          {r.contact ? ` · ${r.contact.streamName}` : " · not matched to anyone on the lists"}
        </span>
        <p className="form-note"><strong>{r.subject}</strong></p>
        <blockquote className="today-reply-text">{r.body || "(no text: open Tess's copy)"}</blockquote>
      </div>
      <div className="admin-actions">
        {pick.map(([o, label, cls]) => (
          <form key={o} action={handleReply.bind(null, r.id, o, back)}>
            <button className={`btn btn-small ${cls}`}>{label}</button>
          </form>
        ))}
      </div>
    </li>
  );
}

function Done({ children }: { children: React.ReactNode }) {
  return <p className="today-done">✓ {children}</p>;
}

/** Outreach: what to do today, in order, then the lists. */
export default async function OutreachPage({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { notice, find = "" } = await searchParams;
  const [today, streams, found, replies, automatic] = await Promise.all([
    loadToday(),
    loadStreams(),
    find ? findContacts(find) : Promise.resolve([]),
    REPLIES_ON ? openReplies() : Promise.resolve(null),
    REPLIES_ON ? recentAutomatic() : Promise.resolve([]),
  ]);
  // Replies are read by the site once REPLY_DOMAIN is set and 0011 is run.
  const reading = replies !== null;

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Outreach: today</h1>
          <p className="form-note">
            Work down the four steps in order. Each one says when it&apos;s done. Emails go out in Tess&apos;s name.{" "}
            {REPLIES_ON
              ? "Replies come to this page, and Tess gets a copy to answer."
              : "Replies arrive in her inbox (tessa@afontraining.co.uk)."}
          </p>
        </div>
      </div>
      {notice && <p className="admin-notice today-notice" role="status">{notice}</p>}
      {!SENDS_FOR_REAL && (
        <p className="admin-warning">
          Sandbox: emails here never go to contacts. Each one comes to you instead, so you can see exactly what would be
          sent.
        </p>
      )}

      {!today || !streams ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : (
        <>
          <section id="step-1" className="admin-section today-step">
            <h2>1. {reading ? "Replies" : "Record replies"}</h2>
            {reading && (
              <>
                <p className="form-note">
                  Replies to outreach arrive here by themselves (Tess gets a copy to answer). Read each one and press what
                  it means; anyone who replied gets no more emails. Out-of-office replies and &ldquo;please remove
                  me&rdquo; are dealt with automatically.
                </p>
                {replies.length ? (
                  <ul className="today-list">
                    {replies.map((r, i) => {
                      const nextId = replies[i + 1]?.id ?? replies[i - 1]?.id;
                      return <ReplyCard key={r.id} r={r} back={nextId ? `/admin/outreach#r-${nextId}` : "/admin/outreach#step-1"} />;
                    })}
                  </ul>
                ) : (
                  <Done>No replies waiting.</Done>
                )}
                {automatic.length > 0 && (
                  <details className="form-note">
                    <summary>Dealt with automatically this week ({automatic.length})</summary>
                    <ul>
                      {automatic.map((a) => (
                        <li key={a.id}>{day(a.received_at)}: {a.from_email}, {a.outcome} ({a.subject})</li>
                      ))}
                    </ul>
                  </details>
                )}
                <p className="form-note">Someone replied to Tess directly instead? Find them and press what happened:</p>
              </>
            )}
            {!reading && (
            <p className="form-note">
              For each reply in Tess&apos;s inbox, find the sender here and press what happened. That stops any more emails
              to them. Out-of-office replies don&apos;t count: leave those.
            </p>
            )}
            <form className="admin-inline-form" method="get" action="/admin/outreach">
              <label>
                Their email or organisation
                <input name="find" defaultValue={find} placeholder="e.g. admin@practice.scot.nhs.uk" />
              </label>
              <button className="btn btn-secondary btn-small">Find</button>
              {find && <Link href="/admin/outreach">Clear</Link>}
            </form>
            {find && (
              found.length ? (
                <ul className="today-list">
                  {found.map((c) => (
                    <li key={c.id}>
                      <div>
                        <strong><Link href={contactLink(c)}>{c.organisation || c.email}</Link></strong>{" "}
                        <span className="form-note">{c.email} · {c.streamName} · {STATUSES[c.status]}</span>
                      </div>
                      <StatusButtons c={c} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="form-note">No one on the lists matches &ldquo;{find}&rdquo;. Check the spelling, or try part of the address after the @.</p>
              )
            )}
            {!find && !reading && (today.replies.length ? (
              <>
                <p className="form-note">
                  Emailed in the last {REPLY_DAYS} days and not yet marked ({today.replies.length}), newest first:
                </p>
                <ul className="today-list">
                  {today.replies.slice(0, TODAY_SHOW).map((c) => (
                    <li key={c.id}>
                      <div>
                        <strong><Link href={contactLink(c)}>{c.organisation || c.email}</Link></strong>{" "}
                        <span className="form-note">{c.email} · emailed {day(c.lastSentAt)}</span>
                      </div>
                      <StatusButtons c={c} />
                    </li>
                  ))}
                </ul>
                <Done>Done when every reply in Tess&apos;s inbox is recorded. No reply means nothing to do.</Done>
              </>
            ) : (
              <Done>No one has been emailed in the last {REPLY_DAYS} days, so there are no replies to record.</Done>
            ))}
          </section>

          <section id="step-2" className="admin-section today-step">
            <h2>2. Check emails before they&apos;re used</h2>
            <p className="form-note">
              Open the organisation&apos;s own website (or search for it) and look for this email address. Only press
              &ldquo;It&apos;s right&rdquo; if you saw it there, and say where. If you can&apos;t find it, move them to the
              phone list.
            </p>
            {today.toCheck.length ? (
              <>
                <ul className="today-list">
                  {today.toCheck.map((c, i) => {
                    // After a button, land on the entry that comes next (this one will have gone).
                    const nextId = today.toCheck[i + 1]?.id ?? today.toCheck[i - 1]?.id;
                    const back = nextId ? `/admin/outreach#c-${nextId}` : "/admin/outreach#step-2";
                    return (
                    <li key={c.id} id={`c-${c.id}`} className="today-anchor">
                      <div>
                        <strong><Link href={contactLink(c)}>{c.organisation || c.email}</Link></strong>{" "}
                        <span className="form-note">
                          {[c.town, c.postcode].filter(Boolean).join(" ")} · {c.streamName} · research confidence:{" "}
                          {CONFIDENCE[c.emailConfidence]}
                        </span>
                      </div>
                      <p className="today-email">{c.email}</p>
                      <p className="form-note">
                        {c.website ? (
                          <a href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noreferrer">Open their website</a>
                        ) : (
                          "No website on file."
                        )}{" "}
                        · <a href={searchLink(c)} target="_blank" rel="noreferrer">Search for them</a>
                        {c.emailSource && <> · Researched from: {c.emailSource}</>}
                      </p>
                      <form action={confirmEmail.bind(null, c.id)} className="admin-inline-form">
                        <input type="hidden" name="email" value={c.email ?? ""} />
                        <input type="hidden" name="email_type" value={c.emailType} />
                        <input type="hidden" name="back" value={back} />
                        <SourcePicker />
                        <button className="btn btn-primary btn-small">It&apos;s right</button>
                        <button className="btn btn-secondary btn-small" formAction={setStage.bind(null, c.id, "phone", back)} formNoValidate>
                          Can&apos;t find it: phone list
                        </button>
                        <button className="btn btn-secondary btn-small" formAction={setStage.bind(null, c.id, "set_aside", back)} formNoValidate>
                          Not for us: set aside
                        </button>
                      </form>
                      <p className="form-note">Address type: {EMAIL_TYPES[c.emailType]}. If it&apos;s a different address on the website, open them and change it there.</p>
                    </li>
                    );
                  })}
                </ul>
                {today.toCheckTotal > today.toCheck.length && (
                  <p className="form-note">
                    {today.toCheckTotal - today.toCheck.length} more after these. Aim for 20 a day; the best-researched come first.
                  </p>
                )}
              </>
            ) : (
              <Done>No emails waiting to be checked.</Done>
            )}
            {today.noEmail.length > 0 && (
              <p className="form-note">
                Also researched with no email you can use (clinical or none):{" "}
                {today.noEmail.map((n, i) => (
                  <span key={n.stream.id}>
                    {i > 0 && ", "}
                    <Link href={`/admin/outreach/${n.stream.id}?stage=sourced`}>{n.count} on {n.stream.name}</Link>
                  </span>
                ))}
                . Find a general or admin address on their website, or move them to the phone list.
              </p>
            )}
          </section>

          <section id="step-3" className="admin-section today-step">
            <h2>3. Send today&apos;s emails</h2>
            <p className="form-note">
              Sent today: {today.sentToday} of {DAILY_LIMIT}. The send page shows every email before it goes; untick
              anyone who looks wrong.
            </p>
            {today.sends.length ? (
              <ul className="today-list">
                {today.sends.map((s) => (
                  <li key={s.stream.id}>
                    <div>
                      <strong>{s.stream.name}</strong>{" "}
                      <span className="form-note">{plural(s.due, "email")} ready to send</span>
                    </div>
                    {s.blocked > 0 && (
                      <p className="admin-warning">
                        {plural(s.blocked, "more is", "more are")} waiting for the wording to be approved. Ask Peter or Tess
                        to approve it under <Link href={`/admin/outreach/${s.stream.id}`}>{s.stream.name}</Link> → Wording.
                      </p>
                    )}
                    {s.due > 0 && (
                      today.roomToday > 0 ? (
                        <Link className="btn btn-primary btn-small" href={`/admin/outreach/${s.stream.id}/send`}>
                          Check and send
                        </Link>
                      ) : (
                        <p className="form-note">Today&apos;s limit is reached. Send these tomorrow.</p>
                      )
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Done>Nothing to send today. Checked emails (step 2) come here when they&apos;re due.</Done>
            )}
          </section>

          <section id="step-4" className="admin-section today-step">
            <h2>4. Calls, texts and WhatsApp</h2>
            {!TPS_CONFIGURED && (
              <p className="admin-warning">TPS/CTPS checks are off on this site, so no number can be called. Ask Peter.</p>
            )}
            {today.calls.length ? (
              <>
                <p className="form-note">
                  These numbers passed the TPS/CTPS check in the last 28 days. Open each one to log the call and what happened.
                </p>
                <ul className="today-list">
                  {today.calls.map((c) => (
                    <li key={c.id}>
                      <div>
                        <strong><Link href={contactLink(c)}>{c.organisation || c.name}</Link></strong>{" "}
                        <span className="form-note">
                          {[c.phone, c.mobile].filter(Boolean).join(" / ")} · {c.streamName} · {STATUSES[c.status]}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                {today.callsTotal > today.calls.length && (
                  <p className="form-note">{today.callsTotal - today.calls.length} more on the phone list.</p>
                )}
              </>
            ) : (
              <Done>No calls to make.</Done>
            )}
            {today.callsUnchecked > 0 && (
              <p className="form-note">
                {plural(today.callsUnchecked, "number is", "numbers are")} waiting for a TPS/CTPS check. The morning job
                checks them, or press Check phone numbers on a list.
              </p>
            )}
          </section>
        </>
      )}

      {streams && (
        <section className="admin-section">
          <h2>The lists</h2>
          <p className="form-note">
            Add research, approve wording and see everyone on a list here. TPS/CTPS phone checks:{" "}
            {TPS_CONFIGURED ? <strong>on</strong> : <strong className="admin-overdue">off (DATASOAP_API_KEY not set on this site)</strong>}
          </p>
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
                  <li>{s.total} on the list</li>
                  <li className={s.stepsApproved < s.steps ? "flag-warn" : undefined}>
                    Wording approved: {s.stepsApproved} of {s.steps} steps
                  </li>
                </ul>
                <Link className="btn btn-secondary btn-small" href={`/admin/outreach/${s.id}`}>Open</Link>
              </article>
            ))}
          </div>
        </section>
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
