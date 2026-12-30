"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CATALOGUE } from "@/lib/catalogue";
import { claimableFor } from "@/lib/claims";
import { formatDate, formatPrice } from "@/lib/courses";
import { sendEmail } from "@/lib/email";
import { ADMIN_EMAIL } from "@/lib/site";
import { DOC_KINDS, findTrainerRow, mayOpenHub } from "@/lib/trainer-hub";
import { MAX_FILE_BYTES, pathFor, removeFile, signedUpload, uploadedSize } from "@/lib/storage";
import { canEdit, requireStaff, type Staff } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";

function go(id: string, notice: string): never {
  revalidatePath("/admin/hub", "layout");
  redirect(`/admin/hub/${id}?notice=${encodeURIComponent(notice)}`);
}

async function log(staff: Staff, action: string, detail: string) {
  const { error } = await db().from("activity_log").insert({ actor_name: staff.name, action, detail });
  if (error) console.error("Activity log failed", error);
}

async function hubAccess(trainerId: string, editorOnly = false) {
  const staff = await requireStaff();
  const trainer = await findTrainerRow(trainerId);
  if (!trainer || !mayOpenHub(staff, trainer) || (editorOnly && !canEdit(staff))) throw new Error("Not allowed");
  return { staff, trainer };
}

/* ---------- Documents ---------- */

export async function prepareDoc(trainerId: string, fileName: string, size: number) {
  const { trainer } = await hubAccess(trainerId);
  if (size > MAX_FILE_BYTES) return { error: "That file is over 50 MB." };
  return signedUpload(pathFor(`trainers/${trainer.id}`, fileName));
}

export async function finishDoc(trainerId: string, path: string, fileName: string, form: FormData): Promise<string | null> {
  const { staff, trainer } = await hubAccess(trainerId);
  if (!path.startsWith(`trainers/${trainer.id}/`)) return "That upload doesn't belong to this trainer.";
  const size = await uploadedSize(path);
  if (size === null) return "The file didn't arrive. Please try again.";
  const kind = String(form.get("kind") ?? "other");
  const expires = String(form.get("expires_on") ?? "");
  const { error } = await db().from("trainer_documents").insert({
    trainer_id: trainer.id,
    kind: kind in DOC_KINDS ? kind : "other",
    title: String(form.get("title") ?? "").trim().slice(0, 200),
    file_path: path,
    file_name: fileName.slice(0, 200),
    size_bytes: size,
    expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expires) ? expires : null,
    uploaded_by: staff.name,
  });
  if (error) return error.message;
  await log(staff, "Trainer document uploaded", `${trainer.name}: ${DOC_KINDS[kind as keyof typeof DOC_KINDS] ?? kind}`);
  revalidatePath(`/admin/hub/${trainer.id}`);
  return null;
}

/** Chris has looked at the document and it's right (name, dates, cover). */
export async function checkDoc(trainerId: string, docId: string, form: FormData) {
  const { staff, trainer } = await hubAccess(trainerId, true);
  const expires = String(form.get("expires_on") ?? "");
  const { error } = await db()
    .from("trainer_documents")
    .update({ checked_by: staff.name, checked_at: new Date().toISOString(), ...(/^\d{4}-\d{2}-\d{2}$/.test(expires) ? { expires_on: expires } : {}) })
    .eq("id", docId)
    .eq("trainer_id", trainer.id);
  if (error) throw error;
  await log(staff, "Trainer document checked", trainer.name);
  go(trainer.id, "Marked as checked.");
}

export async function removeDoc(trainerId: string, docId: string) {
  const { staff, trainer } = await hubAccess(trainerId, true);
  const { data } = await db().from("trainer_documents").select("file_path, kind").eq("id", docId).eq("trainer_id", trainer.id).single();
  if (!data) go(trainer.id, "That document has gone already.");
  await db().from("trainer_documents").delete().eq("id", docId);
  await removeFile(data.file_path);
  await log(staff, "Trainer document removed", `${trainer.name}: ${data.kind}`);
  go(trainer.id, "Removed.");
}

/* ---------- Courses and share ---------- */

export async function signOff(trainerId: string, form: FormData) {
  const { staff, trainer } = await hubAccess(trainerId, true);
  const key = String(form.get("course_key") ?? "");
  const course = CATALOGUE.find((c) => c.slug === key);
  if (!course) go(trainer.id, "Pick a course.");
  const { error } = await db()
    .from("trainer_courses")
    .upsert({ trainer_id: trainer.id, course_key: key, signed_off_by: staff.name, signed_off_at: new Date().toISOString() }, { onConflict: "trainer_id,course_key" });
  if (error) throw error;
  await log(staff, "Trainer signed off", `${trainer.name}: ${course.title}`);
  go(trainer.id, `${trainer.name} is signed off for ${course.title}, and can see its course pack.`);
}

export async function removeSignOff(trainerId: string, key: string) {
  const { staff, trainer } = await hubAccess(trainerId, true);
  await db().from("trainer_courses").delete().eq("trainer_id", trainer.id).eq("course_key", key);
  await log(staff, "Trainer sign-off removed", `${trainer.name}: ${key}`);
  go(trainer.id, "Removed.");
}

export async function setShares(trainerId: string, form: FormData) {
  const { staff, trainer } = await hubAccess(trainerId, true);
  const pct = (k: string) => {
    const n = Number(form.get(k));
    return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) / 100 : null;
  };
  const open = pct("share_open");
  const inhouse = pct("share_inhouse");
  if (open === null || inhouse === null) go(trainer.id, "Shares are percentages from 0 to 100.");
  const { error } = await db().from("trainers").update({ share_open: open, share_inhouse: inhouse, updated_at: new Date().toISOString() }).eq("id", trainer.id);
  if (error) throw error;
  await log(staff, "Trainer share changed", `${trainer.name}: open ${open}%, in-house ${inhouse}%`);
  go(trainer.id, "Shares saved. They apply to claims from now on.");
}

/* ---------- Claims ---------- */

/** The trainer claims for a course; the figures are worked out here, not typed. */
export async function makeClaim(trainerId: string, slug: string, date: string) {
  const { staff, trainer } = await hubAccess(trainerId);
  const c = ((await claimableFor(trainer)) ?? []).find((x) => x.courseSlug === slug && x.courseDate === date);
  if (!c) go(trainer.id, "That course can't be claimed for (already claimed, or not yours).");
  if (c.blocked) go(trainer.id, `Can't claim yet: ${c.blocked}.`);
  const { error } = await db().from("trainer_claims").insert({
    trainer_id: trainer.id,
    course_slug: c.courseSlug,
    course_date: c.courseDate,
    course_title: c.courseTitle,
    kind: c.kind,
    attendees: c.attendees,
    fees: c.fees,
    share_percent: c.sharePercent,
    amount: c.amount,
    claimed_by: staff.name,
  });
  if (error?.code === "23505") go(trainer.id, "Already claimed.");
  if (error) throw error;
  await log(staff, "Trainer claim made", `${trainer.name}: ${c.courseTitle}, ${c.courseDate}, ${formatPrice(c.amount)}`);
  await sendEmail({
    to: ADMIN_EMAIL,
    subject: `Trainer claim: ${trainer.name}, ${c.courseTitle} (${formatPrice(c.amount)})`,
    text: `${trainer.name} has claimed ${formatPrice(c.amount)} for ${c.courseTitle} on ${formatDate(c.courseDate)}: ${c.attendees} checked attendees, fees ${formatPrice(c.fees)}, share ${c.sharePercent}%.\n\nApprove it in the admin area: Trainer hub → ${trainer.name}.`,
  });
  go(trainer.id, `Claimed ${formatPrice(c.amount)}. Chris will check it; once approved, send your invoice for that amount.`);
}

async function claimRow(trainerId: string, id: string) {
  const { staff, trainer } = await hubAccess(trainerId, true);
  const { data } = await db().from("trainer_claims").select("*").eq("id", id).eq("trainer_id", trainer.id).single();
  if (!data) go(trainer.id, "That claim has gone.");
  return { staff, trainer, claim: data };
}

export async function approveClaim(trainerId: string, id: string) {
  const { staff, trainer, claim } = await claimRow(trainerId, id);
  if (claim.status !== "claimed") go(trainer.id, "That claim isn't waiting for approval.");
  await db().from("trainer_claims").update({ status: "approved", approved_by: staff.name, approved_at: new Date().toISOString() }).eq("id", id);
  await log(staff, "Trainer claim approved", `${trainer.name}: ${claim.course_title}, ${formatPrice(Number(claim.amount))}`);
  if (trainer.email)
    await sendEmail({
      to: trainer.email,
      subject: `Claim approved: ${claim.course_title}, ${formatDate(claim.course_date)}`,
      text: `Dear ${trainer.name.split(/\s+/)[0]},\n\nYour claim of ${formatPrice(Number(claim.amount))} for ${claim.course_title} on ${formatDate(claim.course_date)} is approved. Please send your invoice for that amount to ${ADMIN_EMAIL}.\n\nThank you,\nAfon Training`,
    });
  go(trainer.id, "Approved. The trainer has been asked for their invoice.");
}

export async function rejectClaim(trainerId: string, id: string, form: FormData) {
  const { staff, trainer, claim } = await claimRow(trainerId, id);
  const why = String(form.get("why") ?? "").trim().slice(0, 1000);
  if (!why) go(trainer.id, "Say why, so the trainer knows what to put right.");
  // Removing the claim lets the trainer claim again once it's put right.
  await db().from("trainer_claims").delete().eq("id", id);
  await log(staff, "Trainer claim not approved", `${trainer.name}: ${claim.course_title}: ${why}`);
  if (trainer.email)
    await sendEmail({
      to: trainer.email,
      subject: `Claim not approved: ${claim.course_title}, ${formatDate(claim.course_date)}`,
      text: `Dear ${trainer.name.split(/\s+/)[0]},\n\nYour claim for ${claim.course_title} on ${formatDate(claim.course_date)} wasn't approved: ${why}\n\nOnce that's sorted you can claim again from your hub.\n\nAfon Training`,
    });
  go(trainer.id, "Not approved; the trainer has been told why and can claim again.");
}

export async function markClaimPaid(trainerId: string, id: string, form: FormData) {
  const { staff, trainer, claim } = await claimRow(trainerId, id);
  if (claim.status !== "approved") go(trainer.id, "Approve the claim first.");
  const ref = String(form.get("trainer_invoice_ref") ?? "").trim().slice(0, 60);
  if (!ref) go(trainer.id, "Enter the trainer's invoice number.");
  await db().from("trainer_claims").update({ status: "paid", paid_at: new Date().toISOString(), trainer_invoice_ref: ref }).eq("id", id);
  await log(staff, "Trainer claim paid", `${trainer.name}: ${claim.course_title}, ${formatPrice(Number(claim.amount))}, invoice ${ref}`);
  go(trainer.id, "Marked paid.");
}
