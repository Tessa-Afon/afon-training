import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";
import {
  CONFIDENCE,
  EMAIL_TYPES,
  LEGAL_FORMS,
  NATIONS,
  SECTORS,
  STAGES,
  STATUSES,
  loadStream,
  toContact,
  type Send,
} from "@/lib/outreach";
import { callable } from "@/lib/outreach-phones";
import { TPS_CONFIGURED } from "@/lib/tps";
import { confirmEmail, logCall, recheckContact, removeContact, setStage, updateContact } from "../../../actions";

type Props = { params: Promise<{ stream: string; id: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const dt = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

/** One contact: check and confirm, phone follow-up, details and history. */
export default async function ContactPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { stream: streamId, id } = await params;
  const { notice } = await searchParams;
  const stream = await loadStream(streamId);
  if (!stream || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data }, { data: sends }, { data: calls }] = await Promise.all([
    db().from("outreach_contacts").select("*").eq("id", id).eq("stream_id", streamId).maybeSingle(),
    db().from("outreach_sends").select("*").eq("contact_id", id).order("sent_at", { ascending: false }),
    db().from("outreach_calls").select("*").eq("contact_id", id).order("at", { ascending: false }),
  ]);
  if (!data) notFound();
  const c = toContact(data);
  const history: Send[] = (sends ?? []).map((s) => ({
    id: s.id,
    email: s.email,
    subject: s.subject,
    sentAt: s.sent_at,
    sentBy: s.sent_by,
    ok: s.ok,
    test: s.test,
    error: s.error,
  }));
  const hasPhone = Boolean(c.phone || c.mobile);
  const okToCall = callable(c);
  const reference: [string, string][] = (
    [
      ["Code", [c.orgCode, c.codeType && `(${c.codeType})`].filter(Boolean).join(" ")],
      ["NHS area", c.nhsArea],
      ["Sub-area", c.subArea],
      ["Cluster or PCN", c.clusterPcn],
      ["Training hub", c.trainingHub],
      ["Size", c.size !== null ? `${c.size.toLocaleString("en-GB")} ${c.sizeUnit}` : ""],
      ["Contract", c.contractType],
      ...Object.entries(c.extra),
    ] as [string, string][]
  ).filter(([, v]) => v);

  return (
    <>
      <p className="admin-back"><Link href={`/admin/outreach/${streamId}`}>← {stream.name}</Link></p>
      <div className="admin-title">
        <div>
          <h1>{c.organisation || c.email}</h1>
          <p className="form-note">
            {STAGES[c.stage]} · {STATUSES[c.status]} · {SECTORS[c.sector]}
            {c.website && (
              <>
                {" · "}
                <a href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer">Website</a>
              </>
            )}
            {" · "}
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${c.organisation} ${c.postcode} email`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Search the web
            </a>
          </p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <div className="admin-two-col admin-cards">
        <section className="admin-panel">
          <h2>{c.stage === "email_confirmed" ? "Email confirmed" : "Check the email"}</h2>
          {c.stage === "email_confirmed" ? (
            <p>
              <strong>{c.email}</strong> ({EMAIL_TYPES[c.emailType]}), confirmed from {c.confirmedSource}
              {c.confirmedBy && ` by ${c.confirmedBy}`} on {day(c.confirmedAt)}.
            </p>
          ) : (
            <>
              <p className="form-note">
                From research: {c.email ?? "no email"}
                {c.email && ` (${CONFIDENCE[c.emailConfidence].toLowerCase()} confidence, ${EMAIL_TYPES[c.emailType].toLowerCase()})`}
                {c.emailSource && `, from ${c.emailSource}`}
                {c.emailCheckedOn && `, checked ${day(c.emailCheckedOn)}`}. Look at their website or a current official
                list; only confirm an address you&apos;ve seen published there.
              </p>
              <form action={confirmEmail.bind(null, id)} className="site-form">
                <div className="field">
                  <label htmlFor="cf-email">Email address</label>
                  <input id="cf-email" name="email" type="email" defaultValue={c.email ?? ""} required />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="cf-type">What kind of mailbox</label>
                    <select id="cf-type" name="email_type" defaultValue={c.emailType}>
                      {Object.entries(EMAIL_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="cf-where">Where you confirmed it</label>
                    <input id="cf-where" name="confirmed_source" placeholder="e.g. practice website, Contact us page" required />
                  </div>
                </div>
                <div className="admin-actions">
                  <button className="btn btn-primary btn-small" type="submit">Confirm email</button>
                </div>
              </form>
            </>
          )}
          <div className="admin-actions">
            {c.stage !== "phone" && (
              <form action={setStage.bind(null, id, "phone")}>
                <button className="btn btn-secondary btn-small" type="submit">Move to phone list</button>
              </form>
            )}
            {c.stage !== "set_aside" && (
              <form action={setStage.bind(null, id, "set_aside")}>
                <button className="btn btn-secondary btn-small" type="submit">Set aside</button>
              </form>
            )}
            {c.stage !== "sourced" && (
              <form action={setStage.bind(null, id, "sourced")}>
                <button className="btn btn-secondary btn-small" type="submit">Back to Sourced</button>
              </form>
            )}
          </div>
        </section>

        <section className="admin-panel">
          <h2>Phone, text or WhatsApp</h2>
          {hasPhone ? (
            <p>
              {c.phone && <>Phone: <a href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a> </>}
              {c.mobile && <>Mobile: <a href={`tel:${c.mobile.replace(/\s/g, "")}`}>{c.mobile}</a></>}
              <br />
              <span className={okToCall ? "form-note" : "admin-overdue"}>
                {okToCall
                  ? `Clear of TPS/CTPS, checked ${day(c.tpsCheckedAt)}.`
                  : TPS_CONFIGURED
                    ? "Not checked against TPS/CTPS in the last 28 days: check before calling."
                    : "TPS/CTPS checks aren't set up yet (DATASOAP_API_KEY), so don't call or text yet."}
              </span>
            </p>
          ) : (
            <p>No phone number.</p>
          )}
          {hasPhone && TPS_CONFIGURED && (
            <form action={recheckContact.bind(null, id)}>
              <button className="btn btn-secondary btn-small" type="submit">Check against TPS/CTPS now</button>
            </form>
          )}
          <form action={logCall.bind(null, id)} className="site-form">
            <div className="field-row">
              <div className="field">
                <label htmlFor="call-kind">Log a</label>
                <select id="call-kind" name="kind" defaultValue="call">
                  <option value="call">Call</option>
                  <option value="text">Text</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email from Tess&apos;s mailbox</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="call-outcome">Outcome</label>
                <input id="call-outcome" name="outcome" placeholder="e.g. spoke to manager, send details" maxLength={200} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="call-notes">Notes</label>
              <textarea id="call-notes" name="notes" rows={2} />
            </div>
            <div className="field">
              <label htmlFor="call-status">Status after this</label>
              <select id="call-status" name="status" defaultValue={c.status}>
                {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="actions"><button className="btn btn-primary btn-small" type="submit">Log it</button></div>
          </form>
          {(calls ?? []).length > 0 && (
            <ul className="admin-flags">
              {(calls ?? []).map((k) => (
                <li key={k.id}>
                  {dt(k.at)}: {k.kind === "whatsapp" ? "WhatsApp" : k.kind[0].toUpperCase() + k.kind.slice(1)}
                  {k.outcome && `, ${k.outcome}`}
                  {k.notes && <span className="form-note"> · {k.notes}</span>}
                  {k.by_name && <span className="form-note"> · {k.by_name}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <form action={updateContact.bind(null, id)} className="site-form admin-panel">
          <h2>Details</h2>
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-status">Status</label>
              <select id="c-status" name="status" defaultValue={c.status}>
                {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="c-sector">Sector</label>
              <select id="c-sector" name="sector" defaultValue={c.sector}>
                {Object.entries(SECTORS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-org">Organisation</label>
              <input id="c-org" name="organisation" defaultValue={c.organisation} maxLength={300} />
            </div>
            <div className="field">
              <label htmlFor="c-form">Type of organisation</label>
              <select id="c-form" name="legal_form" defaultValue={c.legalForm}>
                {Object.entries(LEGAL_FORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-name">Contact name</label>
              <input id="c-name" name="name" defaultValue={c.name} maxLength={300} />
            </div>
            <div className="field">
              <label htmlFor="c-job">Job title</label>
              <input id="c-job" name="job_title" defaultValue={c.jobTitle} maxLength={300} />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-email">Email</label>
              <input id="c-email" name="email" type="email" defaultValue={c.email ?? ""} />
            </div>
            <div className="field">
              <label htmlFor="c-etype">Mailbox</label>
              <select id="c-etype" name="email_type" defaultValue={c.emailType}>
                {Object.entries(EMAIL_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-phone">Phone</label>
              <input id="c-phone" name="phone" defaultValue={c.phone} maxLength={60} />
            </div>
            <div className="field">
              <label htmlFor="c-mobile">Mobile or WhatsApp</label>
              <input id="c-mobile" name="mobile" defaultValue={c.mobile} maxLength={60} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="c-web">Website</label>
            <input id="c-web" name="website" defaultValue={c.website} maxLength={300} />
          </div>
          <div className="field">
            <label htmlFor="c-address">Address</label>
            <input id="c-address" name="address" defaultValue={c.address} maxLength={500} />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="c-town">Town</label>
              <input id="c-town" name="town" defaultValue={c.town} maxLength={300} />
            </div>
            <div className="field">
              <label htmlFor="c-postcode">Postcode</label>
              <input id="c-postcode" name="postcode" defaultValue={c.postcode} maxLength={12} />
            </div>
            <div className="field">
              <label htmlFor="c-nation">Nation</label>
              <select id="c-nation" name="nation" defaultValue={c.nation}>
                <option value="">Not set</option>
                {NATIONS.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
          <details>
            <summary>NHS and reference details (optional)</summary>
            <div className="field-row">
              <div className="field">
                <label htmlFor="c-code">Code</label>
                <input id="c-code" name="org_code" defaultValue={c.orgCode} maxLength={40} />
              </div>
              <div className="field">
                <label htmlFor="c-ctype">Code type</label>
                <input id="c-ctype" name="code_type" defaultValue={c.codeType} maxLength={60} placeholder="e.g. ODS code, CQC location ID" />
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="c-nhs">NHS area (health board or ICB)</label>
                <input id="c-nhs" name="nhs_area" defaultValue={c.nhsArea} />
              </div>
              <div className="field">
                <label htmlFor="c-sub">Sub-area (HSCP or place)</label>
                <input id="c-sub" name="sub_area" defaultValue={c.subArea} />
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="c-pcn">Cluster or PCN</label>
                <input id="c-pcn" name="cluster_pcn" defaultValue={c.clusterPcn} />
              </div>
              <div className="field">
                <label htmlFor="c-hub">Training hub</label>
                <input id="c-hub" name="training_hub" defaultValue={c.trainingHub} />
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="c-size">Size</label>
                <input id="c-size" name="size" defaultValue={c.size ?? ""} inputMode="numeric" />
              </div>
              <div className="field">
                <label htmlFor="c-unit">Size in</label>
                <input id="c-unit" name="size_unit" defaultValue={c.sizeUnit} placeholder="patients, beds, staff" />
              </div>
              <div className="field">
                <label htmlFor="c-contract">Contract type</label>
                <input id="c-contract" name="contract_type" defaultValue={c.contractType} />
              </div>
            </div>
            <input type="hidden" name="area" value={c.area} />
          </details>
          <div className="field">
            <label htmlFor="c-notes">Notes</label>
            <textarea id="c-notes" name="notes" rows={4} defaultValue={c.notes} />
          </div>
          <p className="form-note">Changing the email means it must be confirmed again; changing a number means a new TPS/CTPS check.</p>
          <div className="actions"><button className="btn btn-primary btn-small" type="submit">Save</button></div>
        </form>

        <section className="admin-panel">
          <h2>Reference</h2>
          {reference.length ? (
            <dl className="outreach-dl">
              {reference.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          ) : (
            <p className="form-note">None.</p>
          )}
          {c.source && <p className="form-note">Came from: {c.source}</p>}
          <h2>Emails sent</h2>
          {history.length === 0 ? (
            <p>None yet.</p>
          ) : (
            <ul className="admin-flags">
              {history.map((s) => (
                <li key={s.id} className={s.ok ? undefined : "flag-warn"}>
                  {dt(s.sentAt)}: {s.subject}
                  {s.test && ` (sandbox test, went to ${s.email})`}
                  {!s.ok && ` Not sent: ${s.error}`}
                  {s.sentBy && <span className="form-note"> · {s.sentBy}</span>}
                </li>
              ))}
            </ul>
          )}
          <form action={removeContact.bind(null, id)}>
            <button className="btn btn-small btn-secondary btn-danger" type="submit">Remove from this list</button>
          </form>
          <p className="form-note">To stop all emails to them, set the status to Unsubscribed instead: that keeps them off every list for good.</p>
        </section>
      </div>
    </>
  );
}
