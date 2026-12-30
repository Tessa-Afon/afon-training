import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { TPS_CONFIGURED } from "@/lib/tps";
import { CONFIDENCE, DAILY_LIMIT, EMAIL_TYPES, NOT_SET_UP, SENDS_FOR_REAL, STATUSES, sentToday } from "@/lib/outreach";
import { BATCH_SIZE, loadMarket, loadMarkets, type Market } from "@/lib/marketing";
import { findContacts, searchLink, type TodayContact } from "@/lib/outreach-today";
import { REPLIES_ON, openReplies, recentAutomatic, type OpenReply } from "@/lib/outreach-replies";
import { SourcePicker } from "./SourcePicker";
import { confirmEmail, handleReply, setStage, setStatus, startBatch } from "./actions";

type Props = { searchParams: Promise<{ notice?: string; find?: string; market?: string }> };

export const dynamic = "force-dynamic";

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "–";
const contactLink = (c: Pick<TodayContact, "streamId" | "id">) => `/admin/outreach/${c.streamId}/contacts/${c.id}`;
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

/** Marketing: replies, then one market's batch of 20 through three steps. */
export default async function MarketingPage({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { notice, find = "", market: wanted } = await searchParams;
  const [markets, found, replies, automatic, sent] = await Promise.all([
    loadMarkets(),
    find ? findContacts(find) : Promise.resolve([]),
    REPLIES_ON ? openReplies() : Promise.resolve(null),
    REPLIES_ON ? recentAutomatic() : Promise.resolve([]),
    sentToday(),
  ]);
  // Replies are read by the site once REPLY_DOMAIN is set and 0011 is run.
  const reading = replies !== null;
  const room = SENDS_FOR_REAL ? Math.max(0, DAILY_LIMIT - sent) : DAILY_LIMIT;

  if (!markets) {
    return (
      <>
        <h1>Marketing</h1>
        <p className="admin-warning">{NOT_SET_UP}</p>
      </>
    );
  }
  const market = markets.find((m) => m.id === wanted) ?? markets[0];
  const v = await loadMarket(market);
  const here = `/admin/outreach?market=${market.id}`;
  const sales = markets.filter((m) => m.kind === "sales");
  const recruiting = markets.filter((m) => m.kind === "recruitment");
  const tab = (m: Market) => (
    <Link key={m.id} href={`/admin/outreach?market=${m.id}`} className={`market-tab${m.id === market.id ? " market-tab-on" : ""}`} aria-current={m.id === market.id ? "page" : undefined}>
      {m.name}
    </Link>
  );
  const batchComplete = v.batch !== null && v.done === v.inBatch.length;

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Marketing</h1>
          <p className="form-note">
            One market at a time, 20 at a time: check the emails, send, then the calls. The next 20 appear when all of
            these are emailed, on the phone list or set aside. Emails go out in Tess&apos;s name.{" "}
            {REPLIES_ON ? "Replies come to this page, and Tess gets a copy to answer." : "Replies arrive in her inbox (tessa@afontraining.co.uk)."}{" "}
            Adding and researching contacts is under <Link href="/admin/research">Research</Link>.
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

      <section id="replies" className="admin-section today-step">
        <h2>Replies</h2>
        {reading ? (
          <>
            <p className="form-note">
              Replies arrive here by themselves, from every market. Read each one and press what it means; anyone who
              replied gets no more emails. Out-of-office replies and &ldquo;please remove me&rdquo; are dealt with
              automatically.
            </p>
            {replies.length ? (
              <ul className="today-list">
                {replies.map((r, i) => {
                  const nextId = replies[i + 1]?.id ?? replies[i - 1]?.id;
                  return <ReplyCard key={r.id} r={r} back={nextId ? `${here}#r-${nextId}` : `${here}#replies`} />;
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
        ) : (
          <p className="form-note">
            For each reply in Tess&apos;s inbox, find the sender and press what happened. That stops any more emails to
            them. Out-of-office replies don&apos;t count.
          </p>
        )}
        <form className="admin-inline-form" method="get" action="/admin/outreach">
          <input type="hidden" name="market" value={market.id} />
          <label>
            Their email or organisation
            <input name="find" defaultValue={find} placeholder="e.g. admin@practice.scot.nhs.uk" />
          </label>
          <button className="btn btn-secondary btn-small">Find</button>
          {find && <Link href={here}>Clear</Link>}
        </form>
        {find &&
          (found.length ? (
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
            <p className="form-note">No one matches &ldquo;{find}&rdquo;. Check the spelling, or try part of the address after the @.</p>
          ))}
      </section>

      <nav className="market-tabs" aria-label="Markets">
        {sales.map(tab)}
        {recruiting.length > 0 && <span className="market-tabs-gap">Recruitment:</span>}
        {recruiting.map(tab)}
      </nav>

      <section className="admin-section">
        <h2>
          {market.name}
          {v.batch ? `: batch ${v.batch.number}` : ""}
        </h2>
        {market.kind === "recruitment" && (
          <p className="form-note">Recruiting trainers, not selling courses: these get the trainer invitation, never course emails.</p>
        )}
        {!v.batchesOn ? (
          <p className="admin-warning">Batches need the 0012 database file run in the SQL editor first.</p>
        ) : !v.batch ? (
          <div className="today-done-box">
            <p>
              {v.waiting > 0
                ? `${plural(v.waiting, "contact")} waiting in Research. Start the next ${Math.min(BATCH_SIZE, v.waiting)} (the best-researched first).`
                : "Nothing waiting in Research for this market."}
            </p>
            {v.waiting > 0 ? (
              <form action={startBatch.bind(null, market.id)}>
                <button className="btn btn-primary">Start batch {v.nextNumber}</button>
              </form>
            ) : (
              <Link className="btn btn-secondary btn-small" href={`/admin/outreach/${market.id}/add`}>Add research</Link>
            )}
          </div>
        ) : (
          <>
            <div className="batch-progress" role="progressbar" aria-valuemin={0} aria-valuemax={v.inBatch.length} aria-valuenow={v.done}>
              <span style={{ width: `${Math.round((100 * v.done) / Math.max(1, v.inBatch.length))}%` }} />
            </div>
            <p className="form-note">
              {v.done} of {v.inBatch.length} done. Started {day(v.batch.startedAt)} by {v.batch.startedBy || "–"}.{" "}
              {v.waiting > 0 ? `${v.waiting} more waiting in Research.` : "Nothing more waiting in Research."}
            </p>
            {batchComplete && (
              <div className="today-done-box">
                <p>✓ Batch {v.batch.number} is done.</p>
                {v.waiting > 0 ? (
                  <form action={startBatch.bind(null, market.id)}>
                    <button className="btn btn-primary">Start batch {v.nextNumber} ({Math.min(BATCH_SIZE, v.waiting)})</button>
                  </form>
                ) : (
                  <Link className="btn btn-secondary btn-small" href="/admin/research">Add more in Research</Link>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {v.batch && (
        <>
          <section id="step-1" className="admin-section today-step">
            <h2>1. Check the emails</h2>
            <p className="form-note">
              Look for the address on their own website (or search). &ldquo;It&apos;s right&rdquo; only if you saw it;
              otherwise Phone list, or Set aside if they&apos;re closed or not for us. To change an address, open them.
            </p>
            {v.toCheck.length ? (
              <ul className="today-list">
                {v.toCheck.map((c, i) => {
                  // After a button, land on the entry that comes next (this one will have gone).
                  const nextId = v.toCheck[i + 1]?.id ?? v.toCheck[i - 1]?.id;
                  const back = nextId ? `${here}#c-${nextId}` : `${here}#step-1`;
                  return (
                    <li key={c.id} id={`c-${c.id}`} className="today-anchor check-row">
                      <div className="check-who">
                        <span className="check-head">
                          <strong><Link href={contactLink(c)}>{c.organisation || c.email}</Link></strong>
                          <span className="today-email">{c.email}</span>
                        </span>
                        <span className="form-note">
                          {[c.town, c.postcode].filter(Boolean).join(" ") || "–"} · {EMAIL_TYPES[c.emailType]} · {CONFIDENCE[c.emailConfidence]} ·{" "}
                          {c.website ? (
                            <a href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noreferrer">Website</a>
                          ) : (
                            "no website"
                          )}{" "}
                          · <a href={searchLink(c)} target="_blank" rel="noreferrer">Search</a>
                          {c.emailSource && <> · from {c.emailSource}</>}
                        </span>
                      </div>
                      <form action={confirmEmail.bind(null, c.id)} className="check-form">
                        <input type="hidden" name="email" value={c.email ?? ""} />
                        <input type="hidden" name="email_type" value={c.emailType} />
                        <input type="hidden" name="back" value={back} />
                        <SourcePicker compact />
                        <div className="check-buttons">
                          <button className="btn btn-primary btn-small" title="I saw this address on their website or an official list">It&apos;s right</button>
                          <button className="btn btn-secondary btn-small" title="Can't find the address: call, text or WhatsApp instead" formAction={setStage.bind(null, c.id, "phone", back)} formNoValidate>
                            Phone list
                          </button>
                          <button className="btn btn-secondary btn-small" title="Closed, merged or not for us" formAction={setStage.bind(null, c.id, "set_aside", back)} formNoValidate>
                            Set aside
                          </button>
                        </div>
                      </form>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Done>Every email in this batch is checked.</Done>
            )}
            {v.toFind.length > 0 && (
              <>
                <p className="form-note">No email we can use yet (none found, or a clinical mailbox). Open each to add a general or admin address, or move them on:</p>
                <ul className="today-list">
                  {v.toFind.map((c, i) => {
                    const nextId = v.toFind[i + 1]?.id ?? v.toFind[i - 1]?.id;
                    const back = nextId ? `${here}#c-${nextId}` : `${here}#step-1`;
                    return (
                      <li key={c.id} id={`c-${c.id}`} className="today-anchor">
                        <div>
                          <strong><Link href={contactLink(c)}>{c.organisation || c.name}</Link></strong>{" "}
                          <span className="form-note">
                            {c.email ? `${c.email} (${EMAIL_TYPES[c.emailType]})` : "no email"} · <a href={searchLink(c)} target="_blank" rel="noreferrer">Search for them</a>
                          </span>
                        </div>
                        <div className="admin-actions">
                          <form action={setStage.bind(null, c.id, "phone", back)}><button className="btn btn-secondary btn-small">Phone list</button></form>
                          <form action={setStage.bind(null, c.id, "set_aside", back)}><button className="btn btn-secondary btn-small">Set aside</button></form>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>

          <section id="step-2" className="admin-section today-step">
            <h2>2. Send</h2>
            <p className="form-note">
              Sent today: {sent} of {DAILY_LIMIT}. The send page shows every email before it goes; untick anyone who looks wrong.
            </p>
            {v.dueCount > 0 ? (
              <div className="today-list">
                <p>
                  <strong>{plural(v.dueCount, "email")} ready</strong>
                  {v.dueCount > v.dueInBatch && <span className="form-note"> ({v.dueInBatch} from this batch, the rest follow-ups to earlier batches)</span>}
                </p>
                {room > 0 ? (
                  <Link className="btn btn-primary btn-small" href={`/admin/outreach/${market.id}/send`}>Check and send</Link>
                ) : (
                  <p className="form-note">Today&apos;s limit is reached. Send these tomorrow.</p>
                )}
              </div>
            ) : (
              <Done>Nothing to send for this market now.</Done>
            )}
            {v.held.length > 0 && (
              <>
                <p className="form-note">Checked but can&apos;t be emailed yet ({v.held.length}):</p>
                <ul className="today-list">
                  {v.held.map(({ contact: c, reason }) => (
                    <li key={c.id} id={`c-${c.id}`} className="today-anchor">
                      <div>
                        <strong><Link href={contactLink(c)}>{c.organisation || c.email}</Link></strong>{" "}
                        <span className="form-note">{reason}</span>
                      </div>
                      <div className="admin-actions">
                        <form action={setStage.bind(null, c.id, "phone", `${here}#step-2`)}><button className="btn btn-secondary btn-small">Phone list instead</button></form>
                      </div>
                    </li>
                  ))}
                </ul>
                {v.held.some(({ reason }) => /approv/i.test(reason)) && (
                  <p className="form-note">
                    Wording needs approving: ask Peter or Tess to approve it under <Link href={`/admin/outreach/${market.id}`}>{market.name}</Link> → Wording.
                  </p>
                )}
              </>
            )}
          </section>

          <section id="step-3" className="admin-section today-step">
            <h2>3. Calls, texts and WhatsApp</h2>
            {!TPS_CONFIGURED && (
              <p className="admin-warning">TPS/CTPS checks are off on this site, so no number can be called. Ask Peter.</p>
            )}
            {v.calls.length ? (
              <ul className="today-list">
                {v.calls.map((c) => (
                  <li key={c.id}>
                    <div>
                      <strong><Link href={contactLink(c)}>{c.organisation || c.name}</Link></strong>{" "}
                      <span className="form-note">{[c.phone, c.mobile].filter(Boolean).join(" / ")} · {STATUSES[c.status]}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Done>No calls from this batch.</Done>
            )}
            {v.callsUnchecked > 0 && (
              <p className="form-note">
                {plural(v.callsUnchecked, "number is", "numbers are")} waiting for a TPS/CTPS check (the morning job does it).
              </p>
            )}
            {v.callsEarlier > 0 && (
              <p className="form-note">
                <Link href={`/admin/outreach/${market.id}?stage=phone`}>{plural(v.callsEarlier, "more call")} from earlier batches</Link>.
              </p>
            )}
          </section>
        </>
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
