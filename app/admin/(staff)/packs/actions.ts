"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findCatalogueCourse } from "@/lib/catalogue";
import { PACK_KINDS, PACK_REQUIRED, PACK_STATUS, loadPack } from "@/lib/packs";
import { MAX_FILE_BYTES, pathFor, signedUpload, uploadedSize } from "@/lib/storage";
import { requireEditor, type Staff } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";

function go(key: string, notice: string): never {
  revalidatePath("/admin/packs", "layout");
  redirect(`/admin/packs/${key}?notice=${encodeURIComponent(notice)}`);
}

async function log(staff: Staff, action: string, detail: string) {
  const { error } = await db().from("activity_log").insert({ actor_name: staff.name, action, detail });
  if (error) console.error("Activity log failed", error);
}

async function editorFor(key: string) {
  const staff = await requireEditor();
  const course = findCatalogueCourse(key);
  if (!course) throw new Error("No such course");
  return { staff, course };
}

/** Creates the pack row the first time anything is saved to it. */
async function ensurePack(key: string) {
  await db().from("course_packs").upsert({ course_key: key }, { onConflict: "course_key", ignoreDuplicates: true });
}

export async function preparePackFile(key: string, fileName: string, size: number) {
  await editorFor(key);
  if (size > MAX_FILE_BYTES) return { error: "That file is over 50 MB." };
  return signedUpload(pathFor(`packs/${key}`, fileName));
}

export async function finishPackFile(key: string, path: string, fileName: string, form: FormData): Promise<string | null> {
  const { staff, course } = await editorFor(key);
  if (!path.startsWith(`packs/${key}/`)) return "That upload doesn't belong to this course.";
  const size = await uploadedSize(path);
  if (size === null) return "The file didn't arrive. Please try again.";
  const kind = String(form.get("kind") ?? "other");
  const replaces = String(form.get("replaces") ?? "");
  await ensurePack(key);
  const { error } = await db().from("course_pack_files").insert({
    course_key: key,
    kind: kind in PACK_KINDS ? kind : "other",
    title: String(form.get("title") ?? "").trim().slice(0, 200) || fileName.replace(/\.[^.]+$/, ""),
    file_path: path,
    file_name: fileName.slice(0, 200),
    size_bytes: size,
    notes: String(form.get("notes") ?? "").trim().slice(0, 2000),
    uploaded_by: staff.name,
  });
  if (error) return error.message;
  if (/^[0-9a-f-]{36}$/i.test(replaces))
    await db().from("course_pack_files").update({ replaced_at: new Date().toISOString() }).eq("id", replaces).eq("course_key", key);
  await db().from("course_packs").update({ updated_at: new Date().toISOString() }).eq("course_key", key);
  await log(staff, "Course pack file added", `${course.title}: ${fileName}`);
  revalidatePath(`/admin/packs/${key}`);
  return null;
}

/** A reference with no file: a guidance page, an NHS or CQC link. */
export async function addPackLink(key: string, form: FormData) {
  const { staff, course } = await editorFor(key);
  const url = String(form.get("source_url") ?? "").trim();
  if (!/^https?:\/\/\S+$/.test(url)) go(key, "That isn't a web address (it should start with https://).");
  await ensurePack(key);
  const { error } = await db().from("course_pack_files").insert({
    course_key: key,
    kind: "source",
    title: String(form.get("title") ?? "").trim().slice(0, 200) || url,
    source_url: url.slice(0, 1000),
    notes: String(form.get("notes") ?? "").trim().slice(0, 2000),
    uploaded_by: staff.name,
  });
  if (error) throw error;
  await log(staff, "Course pack source added", `${course.title}: ${url}`);
  go(key, "Source added.");
}

/** Takes a file out of the current pack (kept as an older version). */
export async function retirePackFile(key: string, id: string) {
  const { staff, course } = await editorFor(key);
  await db().from("course_pack_files").update({ replaced_at: new Date().toISOString() }).eq("id", id).eq("course_key", key);
  await log(staff, "Course pack file retired", course.title);
  go(key, "Moved to older versions.");
}

export async function savePack(key: string, form: FormData) {
  const { staff, course } = await editorFor(key);
  const status = String(form.get("status") ?? "draft");
  const due = String(form.get("review_due") ?? "");
  await ensurePack(key);
  const { error } = await db()
    .from("course_packs")
    .update({
      status: status in PACK_STATUS && status !== "approved" ? status : undefined,
      version: String(form.get("version") ?? "").trim().slice(0, 20) || "0.1",
      owner: String(form.get("owner") ?? "").trim().slice(0, 100),
      review_due: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
      notes: String(form.get("notes") ?? "").trim().slice(0, 4000),
      updated_at: new Date().toISOString(),
    })
    .eq("course_key", key);
  if (error) throw error;
  await log(staff, "Course pack updated", course.title);
  go(key, "Saved.");
}

/** Approves the pack as it stands; review due in a year unless set. */
export async function approvePack(key: string) {
  const { staff, course } = await editorFor(key);
  const data = await loadPack(key);
  const missing = PACK_REQUIRED.filter((k) => !data?.current.some((f) => f.kind === k));
  if (missing.length) go(key, `Can't approve yet: add ${missing.map((k) => PACK_KINDS[k].toLowerCase()).join(", ")} first.`);
  const due = new Date();
  due.setFullYear(due.getFullYear() + 1);
  await ensurePack(key);
  const { error } = await db()
    .from("course_packs")
    .update({
      status: "approved",
      approved_by: staff.name,
      approved_at: new Date().toISOString(),
      review_due: data?.pack?.reviewDue && data.pack.reviewDue > new Date().toISOString().slice(0, 10) ? data.pack.reviewDue : due.toISOString().slice(0, 10),
      updated_at: new Date().toISOString(),
    })
    .eq("course_key", key);
  if (error) throw error;
  await log(staff, "Course pack approved", `${course.title} v${data?.pack?.version}`);
  go(key, "Approved. Trainers signed off for this course see it as the approved version.");
}

export async function reopenPack(key: string) {
  const { staff, course } = await editorFor(key);
  await db().from("course_packs").update({ status: "draft", updated_at: new Date().toISOString() }).eq("course_key", key);
  await log(staff, "Course pack reopened", course.title);
  go(key, "Back to draft. Approve it again when the changes are done.");
}
