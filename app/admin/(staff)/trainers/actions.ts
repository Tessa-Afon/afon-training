"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { requireEditor, type Staff } from "@/lib/staff";
import { cleanTrainer, findTrainer, loadTrainers, parseTrainerRows } from "@/lib/trainers";
import { splitRows } from "@/lib/outreach-import";

const NOT_SET_UP =
  "The trainers list isn't set up in the database yet. Ask Peter to run supabase/migrations/0006_trainers.sql (see docs/ADMIN_SETUP.md).";

/** Missing table: PostgREST says PGRST205, Postgres says 42P01. */
const tableMissing = (e: { code?: string } | null) => e?.code === "PGRST205" || e?.code === "42P01";
/** Unique name already taken. */
const duplicate = (e: { code?: string } | null) => e?.code === "23505";

function toList(notice: string): never {
  revalidatePath("/admin/trainers");
  revalidatePath("/admin/planner/bespoke");
  redirect(`/admin/trainers?notice=${encodeURIComponent(notice)}`);
}

function toForm(path: string, notice: string): never {
  redirect(`${path}?notice=${encodeURIComponent(notice)}`);
}

async function log(staff: Staff, action: string, name: string) {
  const { error } = await db().from("activity_log").insert({ actor_name: staff.name, action, detail: name });
  if (error) console.error("Activity log failed", error);
}

export async function addTrainer(form: FormData) {
  const staff = await requireEditor();
  const v = cleanTrainer(form);
  if (typeof v === "string") toForm("/admin/trainers/new", v);
  const { error } = await db().from("trainers").insert({ ...v, created_by: staff.name });
  if (tableMissing(error)) toForm("/admin/trainers/new", NOT_SET_UP);
  if (duplicate(error)) toForm("/admin/trainers/new", `There's already a trainer called ${v.name}.`);
  if (error) throw error;
  await log(staff, "Trainer added", v.name);
  toList(`Trainer added: ${v.name}.`);
}

export async function updateTrainer(id: string, form: FormData) {
  const staff = await requireEditor();
  if (!(await findTrainer(id))) throw new Error("Trainer not found");
  const v = cleanTrainer(form);
  if (typeof v === "string") toForm(`/admin/trainers/${id}`, v);
  const { error } = await db()
    .from("trainers")
    .update({ ...v, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (duplicate(error)) toForm(`/admin/trainers/${id}`, `There's already a trainer called ${v.name}.`);
  if (error) throw error;
  await log(staff, "Trainer changed", v.name);
  toList(`Saved: ${v.name}.`);
}

export async function removeTrainer(id: string) {
  const staff = await requireEditor();
  const t = await findTrainer(id);
  if (!t) throw new Error("Trainer not found");
  const { error } = await db().from("trainers").delete().eq("id", id);
  if (error) throw error;
  await log(staff, "Trainer removed", t.name);
  toList(`Removed from the list: ${t.name}. Bookings that name them keep their name.`);
}

/** Several trainers at once, from a CSV file or rows pasted from a
 *  spreadsheet. Names already on the list are left as they are. */
export async function importTrainers(form: FormData) {
  const staff = await requireEditor();
  const back = "/admin/trainers/upload";
  const file = form.get("file");
  let text = String(form.get("rows") ?? "");
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000) toForm(back, "That file is over 2 MB. Split it into smaller files.");
    if (/\.(xlsx?|numbers)$/i.test(file.name)) toForm(back, "Please save the spreadsheet as CSV first (File, Save as, CSV), or copy the rows and paste them in the box.");
    text = await file.text();
  }
  const { rows, problems } = parseTrainerRows(splitRows(text.replace(/^\uFEFF/, "").trim()));
  if (rows.length === 0) toForm(back, problems.join(" ") || "Nothing to add.");
  const known = new Set((await loadTrainers()).map((t) => t.name.toLowerCase()));
  const fresh: typeof rows = [];
  const skipped: string[] = [];
  for (const r of rows) {
    if (known.has(r.name.toLowerCase())) skipped.push(r.name);
    else {
      known.add(r.name.toLowerCase());
      fresh.push(r);
    }
  }
  if (fresh.length > 0) {
    const { error } = await db().from("trainers").insert(fresh.map((r) => ({ ...r, created_by: staff.name })));
    if (tableMissing(error)) toForm(back, NOT_SET_UP);
    if (error) throw error;
    await log(staff, "Trainers uploaded", `${fresh.length}: ${fresh.map((r) => r.name).join(", ")}`.slice(0, 500));
  }
  const parts = [
    `${fresh.length} trainer${fresh.length === 1 ? "" : "s"} added.`,
    skipped.length ? `Already on the list, left as they were: ${skipped.join(", ")}.` : "",
    problems.length ? `Not added: ${problems.join(" ")}` : "",
  ];
  toList(parts.filter(Boolean).join(" "));
}

/** Someone from trainer research has agreed to work with Afon: they join
 *  the trainers list, and their research entry is marked so they get no
 *  more recruitment emails. */
export async function joinFromResearch(contactId: string) {
  const staff = await requireEditor();
  const { data: c, error } = await db()
    .from("outreach_contacts")
    .select("id, stream_id, name, organisation, email, phone, mobile, notes, status")
    .eq("id", contactId)
    .maybeSingle();
  if (error) throw error;
  if (!c || c.stream_id !== "trainers") throw new Error("Not a trainer research entry");
  const name = String(c.name || c.organisation || "").trim().replace(/\s+/g, " ").slice(0, 100);
  if (!name) toList("That research entry has no name. Add their name on it first.");
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const { error: e2 } = await db().from("trainers").insert({
    name,
    email: c.email ?? "",
    phone: [c.phone, c.mobile && c.mobile !== c.phone ? `mobile ${c.mobile}` : ""].filter(Boolean).join(", "),
    notes: [`Agreed to work with Afon, ${today} (from trainer research).`, c.notes].filter(Boolean).join("\n").slice(0, 2000),
    created_by: staff.name,
  });
  if (duplicate(e2)) {
    // Already on the list: still mark the research entry as done.
  } else if (tableMissing(e2)) toList(NOT_SET_UP);
  else if (e2) throw e2;
  const { error: e3 } = await db().from("outreach_contacts").update({ status: "won" }).eq("id", contactId);
  if (e3) throw e3;
  await log(staff, "Trainer agreed (from research)", name);
  toList(duplicate(e2) ? `${name} was already on your trainers list; their research entry is now marked as agreed.` : `${name} is now on your trainers list.`);
}
