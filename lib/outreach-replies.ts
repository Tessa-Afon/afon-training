// Outreach replies read by the site (30 Dec 2026). Peter: "why do we need
// to do manual checks against Tessa's inbox?" Tess's Zoho mailbox (free
// plan) can't be read or forwarded, so outreach emails now carry a reply
// address on a subdomain that Resend receives for us:
//   Reply-To: Tess Clarke <tess+<contact id>@REPLY_DOMAIN>
// Resend calls /api/inbound for each email that arrives there. We fetch the
// text, match it to the contact (by the address, else by the sender), keep
// it in outreach_replies, mark the contact Replied, add it to their history
// and forward a copy to Tess so she can answer from her own inbox.
// Out-of-office replies are kept but need nothing; a short "please remove
// me" unsubscribes the sender straight away.
// Without REPLY_DOMAIN everything works as before (replies go to Tess).
import { createHmac, timingSafeEqual } from "node:crypto";
import { sendEmail } from "./email";
import { SENDS_FOR_REAL, tableMissing, toContact, unsubscribe, type Contact } from "./outreach";
import { db } from "./supabase/admin";
import { SITE_NAME, TESS_EMAIL } from "./site";

export const REPLY_DOMAIN = (process.env.REPLY_DOMAIN ?? "").trim().toLowerCase();
export const REPLIES_ON = Boolean(REPLY_DOMAIN);
const WEBHOOK_SECRET = process.env.RESEND_WEBHOOK_SECRET ?? "";
const API_KEY = process.env.RESEND_API_KEY ?? "";

/** The Reply-To for one contact's outreach email, or Tess's own address. */
export function replyAddress(contactId: string): string {
  if (!REPLIES_ON) return TESS_EMAIL;
  return `Tess Clarke, ${SITE_NAME} <tess+${contactId.replace(/-/g, "")}@${REPLY_DOMAIN}>`;
}

/** The contact id inside a reply address, if it is one of ours. */
export function contactIdFrom(address: string): string | null {
  const m = address.toLowerCase().match(/tess\+([0-9a-f]{32})@([a-z0-9.-]+)/);
  if (!m || (REPLY_DOMAIN && m[2] !== REPLY_DOMAIN)) return null;
  const h = m[1];
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Checks Resend's signature (Svix scheme): HMAC-SHA256 of "id.timestamp.body". */
export function verifySignature(body: string, h: { id: string | null; timestamp: string | null; signature: string | null }, now = Date.now()): boolean {
  if (!WEBHOOK_SECRET || !h.id || !h.timestamp || !h.signature) return false;
  const ts = Number(h.timestamp);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > 300) return false;
  const key = Buffer.from(WEBHOOK_SECRET.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${h.id}.${h.timestamp}.${body}`).digest();
  return h.signature.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    const got = Buffer.from(sig, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

/** "Jo Bloggs <jo@x.org>" → { name, email }. */
export function parseAddress(s: string): { name: string; email: string } {
  const m = s.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim(), email: m[2].trim().toLowerCase() };
  return { name: "", email: s.trim().toLowerCase() };
}

/** The new part of a reply: stops at the quoted earlier email. */
export function replyPart(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    const t = line.trim();
    if (
      t.startsWith(">") ||
      /^On .+wrote:?$/i.test(t) ||
      /^-{2,}\s*Original Message\s*-{2,}/i.test(t) ||
      /^_{5,}$/.test(t) ||
      /^From:\s/i.test(t) ||
      /^Sent from my /i.test(t)
    )
      break;
    out.push(line);
  }
  return out.join("\n").trim().slice(0, 8000);
}

const AUTO_SUBJECT = /^(automatic reply|auto(matic)?[- ]?(reply|response)|out of (the )?office|ooo\b|away from (the )?office|absence)/i;

/** Out-of-office and other machine replies. */
export function isAutoReply(subject: string, headers: Record<string, string> = {}): boolean {
  const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).toLowerCase()]));
  if (h["auto-submitted"] && h["auto-submitted"] !== "no") return true;
  if (h["x-autoreply"] || h["x-autorespond"]) return true;
  if (["auto_reply", "bulk", "junk"].includes(h["precedence"] ?? "")) return true;
  return AUTO_SUBJECT.test(subject.replace(/^(re|fw|fwd):\s*/i, "").trim()) || AUTO_SUBJECT.test(subject.trim());
}

/** A short reply that only asks to be taken off the list. */
export function asksToStop(newPart: string): boolean {
  const t = newPart.toLowerCase().replace(/\s+/g, " ").trim();
  if (!t || t.length > 300) return false;
  return /\b(unsubscribe|remove (me|us|this (email|address))|take (me|us) off|stop (emailing|sending|contacting)|do not (email|contact)|don't (email|contact)|no further (emails|contact)|opt (me )?out)\b/.test(t);
}

type Received = { from: string; to: string[]; subject: string; text: string; headers: Record<string, string> };

/** Fetches the full email from Resend (the webhook only carries the outline). */
async function fetchReceived(id: string): Promise<Received | null> {
  if (!API_KEY) return null;
  const res = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) {
    console.error(`Couldn't fetch received email ${id}: ${res.status}`, await res.text());
    return null;
  }
  const r = await res.json();
  const text = typeof r.text === "string" && r.text.trim() ? r.text : htmlToText(String(r.html ?? ""));
  return {
    from: String(r.from ?? ""),
    to: Array.isArray(r.to) ? r.to.map(String) : [String(r.to ?? "")],
    subject: String(r.subject ?? ""),
    text,
    headers: r.headers && typeof r.headers === "object" ? r.headers : {},
  };
}

function htmlToText(html: string): string {
  return html
    .replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, "\n")
    .replace(/<blockquote[\s\S]*$/i, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');
}

export type Outline = { email_id: string; from?: string; to?: string[]; subject?: string };

/** Handles one received email. Returns what happened, for the log. */
export async function receive(outline: Outline): Promise<string> {
  const exists = await db().from("outreach_replies").select("id").eq("resend_id", outline.email_id).maybeSingle();
  if (tableMissing(exists.error)) return "outreach_replies table missing (run 0011)";
  if (exists.data) return "already kept";

  const full = await fetchReceived(outline.email_id);
  const from = parseAddress(full?.from ?? outline.from ?? "");
  const to = full?.to ?? outline.to ?? [];
  const subject = full?.subject ?? outline.subject ?? "";
  const body = replyPart(full?.text ?? "");

  // Match: our tagged reply address first, else the sender's address.
  let contact: Contact | null = null;
  for (const addr of to) {
    const id = contactIdFrom(addr);
    if (!id) continue;
    const { data } = await db().from("outreach_contacts").select("*").eq("id", id).maybeSingle();
    if (data) contact = toContact(data);
    if (contact) break;
  }
  if (!contact && from.email) {
    const { data } = await db()
      .from("outreach_contacts")
      .select("*")
      .ilike("email", from.email)
      .order("last_sent_at", { ascending: false, nullsFirst: false })
      .limit(1);
    if (data?.[0]) contact = toContact(data[0]);
  }

  const auto = isAutoReply(subject, full?.headers);
  const stop = !auto && asksToStop(body);
  const kind = auto ? "auto" : stop ? "unsubscribe" : "reply";
  const now = new Date().toISOString();

  const { data: row, error } = await db()
    .from("outreach_replies")
    .insert({
      resend_id: outline.email_id,
      contact_id: contact?.id ?? null,
      from_email: from.email,
      from_name: from.name,
      to_address: to.join(", ").slice(0, 500),
      subject: subject.slice(0, 500),
      body,
      kind,
      // Out-of-office needs nothing; a "remove me" is dealt with now.
      ...(auto || stop ? { handled_at: now, handled_by: "Automatic", outcome: auto ? "Out of office" : "Unsubscribed" } : {}),
    })
    .select("id")
    .single();
  if (error?.code === "23505") return "already kept";
  if (error) throw error;

  if (stop) await unsubscribe(contact?.email || from.email, "Asked by reply (read automatically)");
  if (contact && !auto) {
    if (!stop && ["to_contact", "contacted"].includes(contact.status))
      await db().from("outreach_contacts").update({ status: "replied", updated_at: now }).eq("id", contact.id);
    await db().from("outreach_calls").insert({
      contact_id: contact.id,
      by_name: "Email reply",
      kind: "email",
      outcome: stop ? "Asked to be removed (unsubscribed automatically)" : "Replied by email",
      notes: `${subject}\n\n${body}`.slice(0, 4000),
    });
  }

  // A copy to Tess so she can answer from her own inbox (live site only;
  // sandbox replies come from staff testing).
  let forwarded = false;
  if (!auto && SENDS_FOR_REAL && full) {
    forwarded = await sendEmail({
      to: TESS_EMAIL,
      replyTo: from.email || undefined,
      subject: `Outreach reply: ${subject}`.slice(0, 200),
      text: `${from.name ? `${from.name} ` : ""}<${from.email}>${contact ? ` (${contact.organisation || contact.email})` : " (not matched to a contact)"} replied to outreach.${stop ? " They asked to be removed, so they're unsubscribed." : " Chris records what it means on Outreach: today."}\nReply to this email to answer them.\n\n----\n${full.text}`.slice(0, 60_000),
    });
    if (forwarded) await db().from("outreach_replies").update({ forwarded: true }).eq("id", row.id);
  }
  return `${kind}${contact ? ` from ${contact.organisation || contact.email}` : " (no contact matched)"}${forwarded ? ", forwarded" : ""}`;
}

export type OpenReply = {
  id: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  body: string;
  receivedAt: string;
  contact: (Contact & { streamName: string }) | null;
};

/** Replies waiting for Chris, oldest first. Null if 0011 isn't run. */
export async function openReplies(): Promise<OpenReply[] | null> {
  const [{ data, error }, { data: streams }] = await Promise.all([
    db().from("outreach_replies").select("*, outreach_contacts(*)").is("handled_at", null).order("received_at").limit(50),
    db().from("outreach_streams").select("id, name"),
  ]);
  if (tableMissing(error)) return null;
  if (error) throw error;
  const names = new Map((streams ?? []).map((s) => [s.id as string, s.name as string]));
  return (data ?? []).map((r) => ({
    id: r.id,
    fromEmail: r.from_email,
    fromName: r.from_name,
    subject: r.subject,
    body: r.body,
    receivedAt: r.received_at,
    contact: r.outreach_contacts ? { ...toContact(r.outreach_contacts), streamName: names.get(r.outreach_contacts.stream_id) ?? "" } : null,
  }));
}

/** Recent replies dealt with automatically (shown so nothing is hidden). */
export async function recentAutomatic(days = 7) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await db()
    .from("outreach_replies")
    .select("id, from_email, subject, outcome, received_at")
    .eq("handled_by", "Automatic")
    .gte("received_at", since)
    .order("received_at", { ascending: false })
    .limit(20);
  if (tableMissing(error)) return [];
  if (error) throw error;
  return data ?? [];
}
