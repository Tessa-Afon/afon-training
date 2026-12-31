"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CATALOGUE } from "@/lib/catalogue";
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
