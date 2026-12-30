"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendEmailWithError } from "@/lib/email";
import { parseResearch } from "@/lib/outreach-import";
import { callable, checkPhones, describe as describePhones } from "@/lib/outreach-phones";
import {
  BATCH_LIMIT,
  DAILY_LIMIT,
  EMAIL_TYPES,
  LEGAL_FORMS,
  NATIONS,
  NOT_SET_UP,
  SECTORS,
  STAGES,
  OUTREACH_FROM,
  SENDS_FOR_REAL,
  STATUSES,
  compose,
  confirmSourceFrom,
  dueNow,
  loadStream,
  loadStreamData,
  allContacts,
  sentToday,
  stepHash,
  tableMissing,
  toContact,
  unsubscribe,
} from "@/lib/outreach";
import { loadMarket, loadMarkets, pickNext } from "@/lib/marketing";
import { replyAddress } from "@/lib/outreach-replies";
import { requireEditor, type Staff } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";

/** Back to a page with a notice. A "#step-2" on the path keeps the Today
 *  page at that step instead of jumping to the top (Peter, 30 Dec 2026). */
function go(path: string, notice: string): never {
  revalidatePath("/admin/outreach", "layout");
  const [page, hash] = path.split("#");
  redirect(`${page}${page.includes("?") ? "&" : "?"}notice=${encodeURIComponent(notice)}${hash ? `#${hash}` : ""}`);
}

async function log(staff: Staff, action: string, detail: string) {
  const { error } = await db().from("activity_log").insert({ actor_name: staff.name, action, detail });
  if (error) console.error("Activity log failed", error);
}

/** Outreach and Marketing pages, optionally with ?market= and an anchor. */
const SAFE_BACK = /^\/admin\/(outreach|research|trainers)(\/[\w-]*)*(\?market=[\w-]+)?(#[\w-]+)?$/;

/** A safe "come back here" path from a form (only outreach pages). */
function backTo(form: FormData | null, fallback: string): string {
  const b = String(form?.get("back") ?? "");
  return SAFE_BACK.test(b) ? b : fallback;
}

async function streamOr404(id: string) {
  const s = await loadStream(id);
  if (!s) go("/admin/outreach", NOT_SET_UP);
  return s;
}

/* ---------- Wording ---------- */

export async function saveStep(streamId: string, position: number, form: FormData) {
  const staff = await requireEditor();
  await streamOr404(streamId);
  const subject = String(form.get("subject") ?? "").trim();
  const body = String(form.get("body") ?? "").replace(/\r\n/g, "\n").trim();
  const name = String(form.get("name") ?? "").trim();
  const gap = Math.max(0, Math.min(90, Number(form.get("gap_days")) || 0));
  const audience = form.get("audience") === "all" ? "all" : "company";
  const back = `/admin/outreach/${streamId}/steps/${position}`;
  if (!subject || !body) go(back, "The subject and the message both need filling in.");

  const { data: old, error: e1 } = await db()
    .from("outreach_steps")
    .select("approved_hash")
    .eq("stream_id", streamId)
    .eq("position", position)
    .maybeSingle();
  if (e1) throw e1;
  const keep = old?.approved_hash === stepHash(subject, body);
  const row = {
    subject,
    body,
    name,
    gap_days: gap,
    audience,
    updated_at: new Date().toISOString(),
    ...(keep ? {} : { approved_at: null, approved_by: null, approved_hash: null }),
  };
  const { error } = old
    ? await db().from("outreach_steps").update(row).eq("stream_id", streamId).eq("position", position)
    : await db().from("outreach_steps").insert({ ...row, stream_id: streamId, position });
  if (error) throw error;
  await log(staff, "Outreach wording saved", `${streamId} step ${position}`);
  go(`/admin/outreach/${streamId}`, keep ? "Saved." : "Saved. The wording has changed, so it needs approving again before it sends.");
}

export async function approveStep(streamId: string, position: number) {
  const staff = await requireEditor();
  const { data, error } = await db()
    .from("outreach_steps")
    .select("subject, body")
    .eq("stream_id", streamId)
    .eq("position", position)
    .single();
  if (error) throw error;
  const { error: e2 } = await db()
    .from("outreach_steps")
    .update({ approved_at: new Date().toISOString(), approved_by: staff.name, approved_hash: stepHash(data.subject, data.body) })
    .eq("stream_id", streamId)
    .eq("position", position);
  if (e2) throw e2;
  await log(staff, "Outreach wording approved", `${streamId} step ${position}`);
  go(`/admin/outreach/${streamId}`, `Approved. Step ${position} will now go out when you send a batch.`);
}

export async function withdrawStep(streamId: string, position: number) {
  const staff = await requireEditor();
  const { error } = await db()
    .from("outreach_steps")
    .update({ approved_at: null, approved_by: null, approved_hash: null })
    .eq("stream_id", streamId)
    .eq("position", position);
  if (error) throw error;
  await log(staff, "Outreach approval withdrawn", `${streamId} step ${position}`);
  go(`/admin/outreach/${streamId}`, `Step ${position} is paused: nothing more will send until it's approved again.`);
}

/* ---------- Contacts ---------- */

export async function importContacts(streamId: string, form: FormData) {
  const staff = await requireEditor();
  await streamOr404(streamId);
  const back = `/admin/outreach/${streamId}/add`;
  const checked = form.get("mode") === "checked";
  const source = String(form.get("source") ?? "").trim().slice(0, 200);
  const nation = NATIONS.includes(String(form.get("nation")) as (typeof NATIONS)[number]) ? String(form.get("nation")) : "";
  const sector = String(form.get("sector") ?? "") in SECTORS ? String(form.get("sector")) : "other";
  const file = form.get("file");
  let text = String(form.get("rows") ?? "");
  if (file instanceof File && file.size > 0) {
    if (file.size > 4_000_000) go(back, "That file is over 4 MB. Split it into smaller files.");
    text = await file.text();
  }
  const { rows, problems } = parseResearch(text, { nation, sector });
  if (rows.length === 0) go(back, problems.join(" ") || "Nothing to add.");

  const [existingRows, { data: unsubs, error: e2 }] = await Promise.all([
    allContacts(streamId).catch((e) => {
      if (tableMissing(e)) go(back, NOT_SET_UP);
      throw e;
    }),
    db().from("outreach_unsubscribes").select("email"),
  ]);
  if (e2) throw e2;
  const gone = new Set((unsubs ?? []).map((r) => String(r.email).toLowerCase()));
  const byCode = new Map<string, Record<string, unknown>>();
  const byEmail = new Map<string, Record<string, unknown>>();
  const byOrg = new Map<string, Record<string, unknown>>();
  const orgKey = (o: string, p: string) => `${o.trim().toLowerCase()}|${p.replace(/\s/g, "").toLowerCase()}`;
  for (const r of existingRows) {
    if (r.org_code) byCode.set(r.org_code, r);
    if (r.email) byEmail.set(r.email.toLowerCase(), r);
    if (r.organisation) byOrg.set(orgKey(r.organisation, r.postcode), r);
  }

  const now = new Date().toISOString();
  const seenEmails = new Set<string>();
  const inserts: Record<string, unknown>[] = [];
  const updates = new Map<string, Record<string, unknown>>();
  let blocked = 0;
  for (const r of rows) {
    if (r.email && gone.has(r.email)) {
      blocked++;
      continue;
    }
    const match =
      (r.org_code && byCode.get(r.org_code)) || (r.email && byEmail.get(r.email)) || (r.organisation && byOrg.get(orgKey(r.organisation, r.postcode))) || null;
    let email: string | null = r.email || null;
    if (email && (seenEmails.has(email) || (byEmail.has(email) && byEmail.get(email) !== match))) {
      r.notes = [r.notes, `Shares ${email} with another contact on this list`].filter(Boolean).join(". ");
      email = null;
    }
    if (email) seenEmails.add(email);

    const fields: Record<string, unknown> = {
      sector: r.sector,
      organisation: r.organisation,
      name: r.name,
      job_title: r.job_title,
      email,
      email_type: r.email_type,
      email_source: r.email_source,
      email_confidence: r.email_confidence,
      email_checked_on: r.email_checked_on || null,
      phone: r.phone,
      mobile: r.mobile,
      website: r.website,
      address: r.address,
      town: r.town,
      postcode: r.postcode,
      nation: r.nation,
      area: r.area,
      org_code: r.org_code,
      code_type: r.code_type,
      nhs_area: r.nhs_area,
      sub_area: r.sub_area,
      cluster_pcn: r.cluster_pcn,
      training_hub: r.training_hub,
      size: r.size_n,
      size_unit: r.size_unit,
      contract_type: r.contract_type,
      legal_form: r.legal_form,
      notes: r.notes,
    };
    const stage = checked
      ? email && r.email_type !== "clinical"
        ? "email_confirmed"
        : r.phone || r.mobile
          ? "phone"
          : "set_aside"
      : null;
    const confirmation =
      stage === "email_confirmed"
        ? { confirmed_source: r.confirmed_source || r.email_source || source || "Checked import", confirmed_by: staff.name, confirmed_at: now }
        : {};

    if (match) {
      // Fill in what the new file knows; never blank out what's there.
      const merged: Record<string, unknown> = { ...match };
      for (const [k, v] of Object.entries(fields)) if (v !== "" && v !== null && v !== "unknown") merged[k] = v;
      if (merged.phone !== match.phone || merged.mobile !== match.mobile) merged.tps_checked_at = null;
      merged.extra = { ...(match.extra as object), ...r.extra };
      if (stage && match.last_step === 0) Object.assign(merged, { stage }, confirmation);
      merged.updated_at = now;
      updates.set(String(match.id), merged);
    } else {
      inserts.push({
        ...fields,
        extra: r.extra,
        stream_id: streamId,
        stage: stage ?? "sourced",
        ...confirmation,
        source,
        created_by: staff.name,
      });
    }
  }

  for (let i = 0; i < inserts.length; i += 200) {
    const { error } = await db().from("outreach_contacts").insert(inserts.slice(i, i + 200));
    if (error) throw error;
  }
  const upd = [...updates.values()];
  for (let i = 0; i < upd.length; i += 200) {
    const { error } = await db().from("outreach_contacts").upsert(upd.slice(i, i + 200), { onConflict: "id" });
    if (error) throw error;
  }
  await log(staff, checked ? "Outreach checked rows imported" : "Outreach research imported", `${streamId}: ${inserts.length} new, ${upd.length} updated`);

  const phones = await checkPhones(7_000, streamId);
  const parts = [
    `${inserts.length} added${checked ? "" : " as Sourced (not checked)"}, ${upd.length} already here and updated.`,
    blocked && `${blocked} unsubscribed before, so left out.`,
    describePhones(phones),
    ...problems.slice(0, 5),
    problems.length > 5 && `…and ${problems.length - 5} more notes like these.`,
  ].filter(Boolean);
  go(`/admin/outreach/${streamId}${checked ? "" : "?stage=sourced"}`, parts.join(" "));
}

export async function checkPhonesNow(streamId: string) {
  const staff = await requireEditor();
  const r = await checkPhones(8_000, streamId);
  await log(staff, "Outreach phone numbers checked", `${streamId}: ${r.checked}`);
  go(`/admin/outreach/${streamId}`, describePhones(r));
}

/** Confirm (or change) the email address after checking it. */
export async function confirmEmail(id: string, form: FormData) {
  const staff = await requireEditor();
  const c = await contactOr404(id);
  const back = backTo(form, `/admin/outreach/${c.streamId}/contacts/${id}`);
  const done = backTo(form, `/admin/outreach/${c.streamId}`);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const where = confirmSourceFrom(form);
  const type = String(form.get("email_type") ?? "unknown");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) go(back, "That isn't an email address.");
  if (!where) go(back, "You picked Somewhere else: say where you saw it.");
  if (type === "clinical") go(back, "A clinical mailbox can't be used for marketing. Find a general or admin address, or move them to the phone list.");
  const { error } = await db()
    .from("outreach_contacts")
    .update({
      email,
      email_type: type in EMAIL_TYPES ? type : "unknown",
      stage: "email_confirmed",
      confirmed_source: where,
      confirmed_by: staff.name,
      confirmed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error?.code === "23505") go(back, `${email} is already on this list for another contact.`);
  if (error) throw error;
  await log(staff, "Outreach email confirmed", `${c.organisation}: ${email}`);
  go(done, `Email confirmed for ${c.organisation || email}. They'll be in the next batch once the wording is approved.`);
}

export async function setStage(id: string, stage: string, back?: string | FormData) {
  const staff = await requireEditor();
  const c = await contactOr404(id);
  if (!(stage in STAGES) || stage === "email_confirmed") throw new Error("Bad stage");
  const { error } = await db().from("outreach_contacts").update({ stage, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
  await log(staff, "Outreach contact moved", `${c.organisation}: ${STAGES[stage as keyof typeof STAGES]}`);
  const where = typeof back === "string" && SAFE_BACK.test(back) ? back : `/admin/outreach/${c.streamId}/contacts/${id}`;
  go(where, `${c.organisation || "Contact"} moved to ${STAGES[stage as keyof typeof STAGES]}.`);
}

/** Today page: record what happened after an email (reply, interest, bounce…). */
export async function setStatus(id: string, status: string) {
  const staff = await requireEditor();
  const c = await contactOr404(id);
  if (!(status in STATUSES)) throw new Error("Bad status");
  const label = STATUSES[status as keyof typeof STATUSES];
  if (status === "unsubscribed") {
    if (c.email) await unsubscribe(c.email, `Asked by reply (recorded by ${staff.name})`);
    else await db().from("outreach_contacts").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  } else {
    const { error } = await db().from("outreach_contacts").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
  }
  await log(staff, "Outreach status set", `${c.organisation || c.email}: ${label}`);
  const next = ["replied", "interested"].includes(status) ? " Open them to add a note of what they said." : "";
  go("/admin/outreach#step-1", `${c.organisation || c.email}: ${label}. No more emails will go to them.${next}`);
}

export async function logCall(id: string, form: FormData) {
  const staff = await requireEditor();
  const c = await contactOr404(id);
  const back = `/admin/outreach/${c.streamId}/contacts/${id}`;
  const kind = String(form.get("kind") ?? "call");
  if (["call", "text", "whatsapp"].includes(kind) && !callable(c))
    go(back, "Check the number against TPS/CTPS first (it's not been checked in the last 28 days).");
  const outcome = String(form.get("outcome") ?? "").trim().slice(0, 200);
  const notes = String(form.get("notes") ?? "").trim().slice(0, 4000);
  const { error } = await db().from("outreach_calls").insert({ contact_id: id, by_name: staff.name, kind, outcome, notes });
  if (error) throw error;
  const status = String(form.get("status") ?? "");
  if (status in STATUSES && status !== c.status) {
    await db().from("outreach_contacts").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    if (status === "unsubscribed" && c.email) await unsubscribe(c.email, `Asked on a call (${staff.name})`);
  }
  await log(staff, "Outreach call logged", `${c.organisation}: ${kind} ${outcome}`);
  go(back, "Logged.");
}

export async function recheckContact(id: string) {
  await requireEditor();
  const c = await contactOr404(id);
  await db().from("outreach_contacts").update({ tps_checked_at: null }).eq("id", id);
  const r = await checkPhones(6_000, c.streamId);
  const still = await db().from("outreach_contacts").select("id").eq("id", id).maybeSingle();
  if (!still.data) go(`/admin/outreach/${c.streamId}`, `${c.organisation}: number registered with TPS/CTPS, and no other way to reach them, so removed.`);
  go(`/admin/outreach/${c.streamId}/contacts/${id}`, describePhones(r));
}

async function contactOr404(id: string) {
  const { data, error } = await db().from("outreach_contacts").select("*").eq("id", id).single();
  if (error) throw error;
  return toContact(data);
}

export async function updateContact(id: string, form: FormData) {
  const staff = await requireEditor();
  const c = await contactOr404(id);
  const status = String(form.get("status"));
  const legal = String(form.get("legal_form"));
  const email = String(form.get("email") ?? "").trim().toLowerCase() || null;
  const back = `/admin/outreach/${c.streamId}/contacts/${id}`;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) go(back, "That isn't an email address.");
  if (!(status in STATUSES) || !(legal in LEGAL_FORMS)) throw new Error("Bad value");
  const text = (k: string, max = 300) => String(form.get(k) ?? "").trim().slice(0, max);
  const pick = <T extends object>(k: string, list: T, fallback: string) => (String(form.get(k)) in list ? String(form.get(k)) : fallback);
  const phone = text("phone", 60);
  const mobile = text("mobile", 60);
  const emailChanged = email !== c.email;
  const size = Number(text("size", 12).replace(/,/g, ""));
  const { error } = await db()
    .from("outreach_contacts")
    .update({
      sector: pick("sector", SECTORS, c.sector),
      organisation: text("organisation"),
      name: text("name"),
      job_title: text("job_title"),
      email,
      email_type: pick("email_type", EMAIL_TYPES, c.emailType),
      phone,
      mobile,
      website: text("website"),
      address: text("address", 500),
      town: text("town"),
      postcode: text("postcode", 12),
      nation: NATIONS.includes(text("nation") as (typeof NATIONS)[number]) ? text("nation") : "",
      area: text("area"),
      org_code: text("org_code", 40),
      code_type: text("code_type", 60),
      nhs_area: text("nhs_area"),
      sub_area: text("sub_area"),
      cluster_pcn: text("cluster_pcn"),
      training_hub: text("training_hub"),
      size: text("size") && Number.isFinite(size) ? Math.round(size) : null,
      size_unit: text("size_unit", 30),
      contract_type: text("contract_type", 60),
      legal_form: legal,
      status,
      notes: text("notes", 4000),
      // A changed address must be confirmed again before it's emailed.
      ...(emailChanged && c.stage === "email_confirmed" ? { stage: "sourced", confirmed_at: null, confirmed_source: "", confirmed_by: "" } : {}),
      ...(phone !== c.phone || mobile !== c.mobile ? { tps_checked_at: null } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error?.code === "23505") go(back, `${email} is already on this list.`);
  if (error) throw error;
  if (status === "unsubscribed" && email) await unsubscribe(email, `Marked by ${staff.name}`);
  await log(staff, "Outreach contact changed", `${c.organisation || c.email}: ${STATUSES[status as keyof typeof STATUSES]}`);
  const phoneNote = phone !== c.phone || mobile !== c.mobile ? ` ${describePhones(await checkPhones(5_000, c.streamId))}` : "";
  const emailNote = emailChanged && c.stage === "email_confirmed" ? " The email changed, so it needs confirming again." : "";
  go(back, `Saved.${emailNote}${phoneNote}`);
}

export async function removeContact(id: string) {
  const staff = await requireEditor();
  const { data, error: e1 } = await db().from("outreach_contacts").select("*").eq("id", id).single();
  if (e1) throw e1;
  const c = toContact(data);
  await db().from("outreach_sends").delete().eq("contact_id", id);
  const { error } = await db().from("outreach_contacts").delete().eq("id", id);
  if (error) throw error;
  await log(staff, "Outreach contact removed", `${c.organisation} ${c.email}`);
  go(`/admin/outreach/${c.streamId}`, `Removed ${c.email} from this list.`);
}

/* ---------- Sending ---------- */

export async function sendBatch(streamId: string, form: FormData) {
  const staff = await requireEditor();
  const stream = await streamOr404(streamId);
  const chosen = new Set(form.getAll("contact").map(String));
  const { steps, contacts, suppressed } = await loadStreamData(streamId);
  let due = dueNow(steps, contacts, suppressed).filter((d) => chosen.has(d.contact.id));
  if (due.length === 0) go(`/admin/outreach/${streamId}/send`, "No one ticked is due an email now.");

  let room = BATCH_LIMIT;
  if (SENDS_FOR_REAL) room = Math.min(room, DAILY_LIMIT - (await sentToday()));
  else room = Math.min(room, 5); // sandbox tests: a handful is enough
  if (room <= 0) go(`/admin/outreach/${streamId}`, `Today's limit of ${DAILY_LIMIT} emails is reached. Send the rest tomorrow.`);
  const left = Math.max(0, due.length - room);
  due = due.slice(0, room);

  let sent = 0;
  let failed = 0;
  for (const { contact, step } of due) {
    const m = compose(stream, step, contact);
    const to = SENDS_FOR_REAL ? contact.email : staff.email;
    const subject = SENDS_FOR_REAL ? m.subject : `[Sandbox test for ${contact.email}] ${m.subject}`;
    const error = await sendEmailWithError({ from: OUTREACH_FROM, replyTo: replyAddress(contact.id), to, subject, text: m.text, headers: m.headers });
    await db().from("outreach_sends").insert({
      contact_id: contact.id,
      step_id: step.id,
      email: to,
      subject,
      sent_by: staff.name,
      ok: !error,
      test: !SENDS_FOR_REAL,
      error,
    });
    if (error) {
      failed++;
      if (failed >= 3 && sent === 0) break; // something is wrong with sending: stop early
      continue;
    }
    sent++;
    await db()
      .from("outreach_contacts")
      .update({
        last_step: step.position,
        last_sent_at: new Date().toISOString(),
        status: contact.status === "to_contact" ? "contacted" : contact.status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", contact.id);
  }
  await log(staff, SENDS_FOR_REAL ? "Outreach batch sent" : "Outreach test batch sent", `${streamId}: ${sent} sent, ${failed} failed`);
  const parts = [
    SENDS_FOR_REAL
      ? `Sent ${sent} ${sent === 1 ? "email" : "emails"}.`
      : `Sandbox: ${sent} test ${sent === 1 ? "email" : "emails"} went to you (${staff.email}), not to the contacts. They're marked as contacted here so you can see the next steps.`,
    failed && `${failed} didn't send; see each contact's history.`,
    left && `${left} more are due: send another batch${SENDS_FOR_REAL ? " (or tomorrow if today's limit is reached)" : ""}.`,
  ].filter(Boolean);
  go(`/admin/outreach/${streamId}`, parts.join(" "));
}

/* ---------- Replies read by the site (lib/outreach-replies.ts) ---------- */

const REPLY_OUTCOMES = {
  interested: "Interested",
  replied: "Replied (noted, nothing more)",
  not_interested: "Not interested",
  unsubscribed: "Unsubscribed",
  ignore: "Nothing to do",
} as const;

/** Chris says what a reply means; it leaves step 1 of Today. */
export async function handleReply(replyId: string, outcome: string, back = "/admin/outreach#step-1") {
  const to = SAFE_BACK.test(back) ? back : "/admin/outreach#step-1";
  const staff = await requireEditor();
  if (!(outcome in REPLY_OUTCOMES)) throw new Error("Bad outcome");
  const { data: r } = await db().from("outreach_replies").select("*").eq("id", replyId).single();
  if (!r) go("/admin/outreach#step-1", "That reply has gone.");
  if (r.handled_at) go("/admin/outreach#step-1", "That reply was already dealt with.");
  const now = new Date().toISOString();
  const who = r.from_email as string;
  if (outcome === "unsubscribed") {
    let email = who;
    if (r.contact_id) {
      const { data: c } = await db().from("outreach_contacts").select("email").eq("id", r.contact_id).single();
      if (c?.email) email = c.email;
    }
    if (email) await unsubscribe(email, `Asked by reply (recorded by ${staff.name})`);
  } else if (outcome !== "ignore" && r.contact_id) {
    await db().from("outreach_contacts").update({ status: outcome, updated_at: now }).eq("id", r.contact_id);
  }
  const label = REPLY_OUTCOMES[outcome as keyof typeof REPLY_OUTCOMES];
  await db().from("outreach_replies").update({ handled_at: now, handled_by: staff.name, outcome: label }).eq("id", replyId);
  await log(staff, "Outreach reply recorded", `${who}: ${label}`);
  const more = outcome === "interested" && SENDS_FOR_REAL ? " Tess has a copy of the reply in her inbox to answer." : "";
  go(to, `${who}: ${label}.${more}`);
}

/* ---------- Marketing batches (lib/marketing.ts) ---------- */

/** Starts the next batch of 20 for a market, once the current one is done. */
export async function startBatch(marketId: string) {
  const staff = await requireEditor();
  const back = `/admin/outreach?market=${marketId}`;
  const view = await loadMarket((await loadMarkets())?.find((m) => m.id === marketId) ?? go(back, NOT_SET_UP));
  if (!view.batchesOn) go(back, "Batches need the 0012 database file run first.");
  if (view.batch && view.done < view.inBatch.length)
    go(back, `Finish batch ${view.batch.number} first: ${view.inBatch.length - view.done} still to do.`);
  const ids = await pickNext(marketId);
  if (ids.length === 0) go(back, "Nothing left to research for this market. Add more in Research.");
  const now = new Date().toISOString();
  if (view.batch) await db().from("outreach_batches").update({ finished_at: now }).eq("id", view.batch.id);
  const { data: b, error } = await db()
    .from("outreach_batches")
    .insert({ stream_id: marketId, number: view.nextNumber, started_by: staff.name })
    .select("id")
    .single();
  if (error?.code === "23505") go(back, "Someone else has just started this batch.");
  if (error) throw error;
  const { error: e2 } = await db().from("outreach_contacts").update({ batch_id: b.id, updated_at: now }).in("id", ids);
  if (e2) throw e2;
  await log(staff, "Marketing batch started", `${view.market.name}: batch ${view.nextNumber}, ${ids.length} contacts`);
  go(`${back}#step-1`, `Batch ${view.nextNumber} started: ${ids.length} to work through.`);
}
