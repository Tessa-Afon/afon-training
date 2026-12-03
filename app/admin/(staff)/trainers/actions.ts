"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { requireEditor, type Staff } from "@/lib/staff";
import { cleanTrainer, findTrainer } from "@/lib/trainers";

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
