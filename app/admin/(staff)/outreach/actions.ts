"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendEmailWithError } from "@/lib/email";
import {
  BATCH_LIMIT,
  CSV_COLUMNS,
  DAILY_LIMIT,
  LEGAL_FORMS,
  NOT_SET_UP,
  OUTREACH_FROM,
  SENDS_FOR_REAL,
  STATUSES,
  compose,
  dueNow,
  loadStream,
  loadStreamData,
  parseContacts,
  sentToday,
  stepHash,
  tableMissing,
  toContact,
  unsubscribe,
} from "@/lib/outreach";
import { requireEditor, type Staff } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";
import { TESS_EMAIL } from "@/lib/site";

function go(path: string, notice: string): never {
  revalidatePath("/admin/outreach", "layout");
  redirect(`${path}?notice=${encodeURIComponent(notice)}`);
}

async function log(staff: Staff, action: string, detail: string) {
  const { error } = await db().from("activity_log").insert({ actor_name: staff.name, action, detail });
  if (error) console.error("Activity log failed", error);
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

export async function addContacts(streamId: string, form: FormData) {
  const staff = await requireEditor();
  await streamOr404(streamId);
  const back = `/admin/outreach/${streamId}/add`;
  const source = String(form.get("source") ?? "").trim().slice(0, 200);
  let text = String(form.get("rows") ?? "");
  // One contact typed into the boxes counts as a single pasted row.
  const one = String(form.get("email") ?? "").trim();
  if (one) {
    const q = (v: FormDataEntryValue | null) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    text = `${CSV_COLUMNS.join(",")}\n${CSV_COLUMNS.map((k) => q(form.get(k))).join(",")}`;
  }
  const { rows, problems } = parseContacts(text);
  if (rows.length === 0) go(back, problems.join(" ") || "Nothing to add.");

  const [{ data: existing, error: e1 }, { data: unsubs, error: e2 }] = await Promise.all([
    db().from("outreach_contacts").select("email").eq("stream_id", streamId),
    db().from("outreach_unsubscribes").select("email"),
  ]);
  if (tableMissing(e1)) go(back, NOT_SET_UP);
  if (e1 || e2) throw e1 ?? e2;
  const have = new Set((existing ?? []).map((r) => String(r.email).toLowerCase()));
  const gone = new Set((unsubs ?? []).map((r) => String(r.email).toLowerCase()));
  const fresh = rows.filter((r) => !have.has(r.email) && !gone.has(r.email));
  const already = rows.filter((r) => have.has(r.email)).length;
  const blocked = rows.filter((r) => gone.has(r.email) && !have.has(r.email)).length;

  if (fresh.length) {
    const { error } = await db()
      .from("outreach_contacts")
      .insert(fresh.map((r) => ({ ...r, stream_id: streamId, source, created_by: staff.name })));
    if (error) throw error;
    await log(staff, "Outreach contacts added", `${fresh.length} to ${streamId}`);
  }
  const parts = [
    `Added ${fresh.length} ${fresh.length === 1 ? "contact" : "contacts"}.`,
    already && `${already} already on this list, left as they were.`,
    blocked && `${blocked} unsubscribed before, so not added.`,
    ...problems,
  ].filter(Boolean);
  go(`/admin/outreach/${streamId}`, parts.join(" "));
}

export async function updateContact(id: string, form: FormData) {
  const staff = await requireEditor();
  const { data, error: e1 } = await db().from("outreach_contacts").select("*").eq("id", id).single();
  if (e1) throw e1;
  const c = toContact(data);
  const status = String(form.get("status"));
  const legal = String(form.get("legal_form"));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const back = `/admin/outreach/${c.streamId}/contacts/${id}`;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) go(back, "That isn't an email address.");
  if (!(status in STATUSES) || !(legal in LEGAL_FORMS)) throw new Error("Bad value");
  const text = (k: string, max = 300) => String(form.get(k) ?? "").trim().slice(0, max);
  const { error } = await db()
    .from("outreach_contacts")
    .update({
      organisation: text("organisation"),
      name: text("name"),
      email,
      phone: text("phone", 60),
      website: text("website"),
      area: text("area"),
      legal_form: legal,
      status,
      notes: text("notes", 4000),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error?.code === "23505") go(back, `${email} is already on this list.`);
  if (error) throw error;
  if (status === "unsubscribed") await unsubscribe(email, `Marked by ${staff.name}`);
  await log(staff, "Outreach contact changed", `${c.organisation || c.email}: ${STATUSES[status as keyof typeof STATUSES]}`);
  go(`/admin/outreach/${c.streamId}`, `Saved: ${c.organisation || email}.`);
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
    const error = await sendEmailWithError({ from: OUTREACH_FROM, replyTo: TESS_EMAIL, to, subject, text: m.text, headers: m.headers });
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
