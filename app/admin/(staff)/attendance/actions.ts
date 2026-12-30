"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { VERIFIED_HOW, loadRegister, mayMark, registerCourse } from "@/lib/attendance";
import { feedbackLine } from "@/lib/feedback";
import { describeIssue, emailCertificate, issueCertificates } from "@/lib/certificates";
import { describeSync, orgKey, personKey, splitPerson, syncCustomers } from "@/lib/customers";
import { canEdit, requireStaff, type Staff } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";

function go(param: string, notice: string): never {
  revalidatePath("/admin/attendance", "layout");
  redirect(`/admin/attendance/${param}?notice=${encodeURIComponent(notice)}`);
}

async function log(staff: Staff, action: string, detail: string, courseSlug?: string) {
  const { error } = await db()
    .from("activity_log")
    .insert({ actor_name: staff.name, action, detail, ...(courseSlug && !courseSlug.startsWith("bespoke:") ? { course_slug: courseSlug } : {}) });
  if (error) console.error("Activity log failed", error);
}

/** The course and the staff member, if they may mark this register. */
async function allowed(param: string) {
  const staff = await requireStaff();
  const course = await registerCourse(param);
  if (!course || !mayMark(staff, course)) throw new Error("Not allowed");
  return { staff, course };
}

/** The trainer's tick: attended or not. Locked once Chris has checked it. */
export async function mark(param: string, id: string, status: "attended" | "absent" | "booked") {
  const { staff, course } = await allowed(param);
  if (!["attended", "absent", "booked"].includes(status)) throw new Error("Bad status");
  const { data: row } = await db().from("attendance").select("verified_at, course_slug, course_date").eq("id", id).single();
  if (!row || row.course_slug !== course.key || row.course_date !== course.date) throw new Error("Not on this register");
  if (row.verified_at) go(param, "That one has been checked by Chris already, so it can't be changed here. Ask Chris to reopen it.");
  const { error } = await db()
    .from("attendance")
    .update({ status, marked_by: status === "booked" ? "" : staff.name, marked_at: status === "booked" ? null : new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  revalidatePath(`/admin/attendance/${param}`);
}

/** Marks everyone not yet marked as attended (the usual case), in one go. */
export async function markRestAttended(param: string) {
  const { staff, course } = await allowed(param);
  const { error } = await db()
    .from("attendance")
    .update({ status: "attended", marked_by: staff.name, marked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("course_slug", course.key)
    .eq("course_date", course.date)
    .eq("status", "booked")
    .is("verified_at", null);
  if (error) throw error;
  await log(staff, "Register marked", `${course.title}, ${course.date}: everyone left marked attended`, course.key);
  go(param, "Everyone not yet marked is now Attended. Change anyone who didn't come.");
}

/** Someone who came but wasn't named on a booking. */
export async function addPerson(param: string, form: FormData) {
  const { staff, course } = await allowed(param);
  const p = splitPerson(String(form.get("person") ?? "").slice(0, 300));
  const orgName = String(form.get("organisation") ?? "").trim().slice(0, 200);
  if (!p.name) go(param, "Type their name (and email if you have it).");
  let orgId: string | null = null;
  if (orgName) {
    const key = orgKey(orgName);
    const { data: found } = await db().from("organisations").select("id").eq("key", key).maybeSingle();
    if (found) orgId = found.id;
    else {
      const { data: o, error } = await db().from("organisations").insert({ key, name: orgName }).select("id").single();
      if (error) throw error;
      orgId = o.id;
    }
  }
  const key = personKey(p, orgId);
  const { data: existing } = await db().from("people").select("id").eq("key", key).maybeSingle();
  let personId = existing?.id as string | undefined;
  if (!personId) {
    const { data: np, error } = await db().from("people").insert({ key, name: p.name, email: p.email, organisation_id: orgId }).select("id").single();
    if (error) throw error;
    personId = np.id;
  }
  const { error } = await db().from("attendance").upsert(
    {
      person_id: personId,
      course_slug: course.key,
      course_title: course.title,
      course_date: course.date,
      trainer: course.trainer,
      status: "attended",
      marked_by: staff.name,
      marked_at: new Date().toISOString(),
    },
    { onConflict: "person_id,course_slug,course_date", ignoreDuplicates: true },
  );
  if (error) throw error;
  await log(staff, "Added to register", `${course.title}, ${course.date}: ${p.name}`, course.key);
  go(param, `${p.name} added as attended.`);
}

/** Chris's check: confirms every mark on the register. */
export async function verifyRegister(param: string, form: FormData) {
  const { staff, course } = await allowed(param);
  if (!canEdit(staff)) throw new Error("Only Chris or Peter can check a register");
  const how = String(form.get("how") ?? "");
  if (!(how in VERIFIED_HOW)) go(param, "Say what you checked the register against.");
  const lines = (await loadRegister(course)) ?? [];
  const waiting = lines.filter((l) => l.status === "booked" && !l.verifiedAt).length;
  if (waiting) go(param, `${waiting} still to be marked Attended or Didn't attend first.`);
  const { data, error } = await db()
    .from("attendance")
    .update({ verified_by: staff.name, verified_at: new Date().toISOString(), verified_how: VERIFIED_HOW[how as keyof typeof VERIFIED_HOW], updated_at: new Date().toISOString() })
    .eq("course_slug", course.key)
    .eq("course_date", course.date)
    .neq("status", "booked")
    .is("verified_at", null)
    .select("id, status");
  if (error) throw error;
  const came = (data ?? []).filter((r) => r.status === "attended").length;
  await log(staff, "Register checked", `${course.title}, ${course.date}: ${came} attended, against ${VERIFIED_HOW[how as keyof typeof VERIFIED_HOW]}`, course.key);
  go(param, `Checked: ${came} attended. They now count for certificates and the trainer's share.`);
}

/** Undoes Chris's check on one person, so the mark can be changed. */
export async function reopen(param: string, id: string) {
  const { staff, course } = await allowed(param);
  if (!canEdit(staff)) throw new Error("Not allowed");
  const { data: row } = await db().from("attendance").select("certificate_ref, course_slug").eq("id", id).single();
  if (!row || row.course_slug !== course.key) throw new Error("Not on this register");
  if (row.certificate_ref) go(param, `A certificate (${row.certificate_ref}) has been issued for this person, so it can't be reopened.`);
  const { error } = await db().from("attendance").update({ verified_by: "", verified_at: null, verified_how: "", updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
  await log(staff, "Register reopened", `${course.title}, ${course.date}`, course.key);
  go(param, "Reopened: change the mark, then check the register again.");
}

/** Brings in names added to bookings since the register was made. */
export async function bringInNames(param: string) {
  const { staff } = await allowed(param);
  const r = await syncCustomers();
  await log(staff, "Customers brought in", describeSync(r));
  go(param, describeSync(r));
}

/** Issues and emails certificates for everyone confirmed on the register. */
export async function issueNow(param: string) {
  const { staff, course } = await allowed(param);
  if (!canEdit(staff)) throw new Error("Only Chris or Peter can issue certificates");
  const r = await issueCertificates(course.key, course.date, feedbackLine);
  await log(staff, "Certificates issued", `${course.title}, ${course.date}: ${describeIssue(r)}`, course.key);
  go(param, describeIssue(r));
}

export async function resendCertificate(param: string, id: string) {
  const { staff, course } = await allowed(param);
  if (!canEdit(staff)) throw new Error("Not allowed");
  const why = await emailCertificate(id);
  await log(staff, "Certificate emailed", `${course.title}, ${course.date}${why ? `: ${why}` : ""}`, course.key);
  go(param, why ? `Not sent: ${why}.` : "Certificate emailed again.");
}
