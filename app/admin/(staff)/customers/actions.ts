"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SECTORS, describeSync, orgKey, syncCustomers } from "@/lib/customers";
import { requireEditor, type Staff } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";

function go(path: string, notice: string): never {
  revalidatePath("/admin/customers", "layout");
  redirect(`${path}?notice=${encodeURIComponent(notice)}`);
}

async function log(staff: Staff, action: string, detail: string) {
  const { error } = await db().from("activity_log").insert({ actor_name: staff.name, action, detail });
  if (error) console.error("Activity log failed", error);
}

const text = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const isId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export async function syncNow() {
  const staff = await requireEditor();
  const r = await syncCustomers();
  await log(staff, "Customers brought in", describeSync(r));
  go("/admin/customers", describeSync(r));
}

export async function updateOrganisation(id: string, form: FormData) {
  const staff = await requireEditor();
  if (!isId(id)) throw new Error("Bad id");
  const back = `/admin/customers/${id}`;
  const name = text(form, "name", 200);
  if (!name) go(back, "The organisation needs a name.");
  const sector = text(form, "sector");
  const fields = {
    name,
    key: orgKey(name),
    sector: sector in SECTORS ? sector : "other",
    org_code: text(form, "org_code", 40),
    email: text(form, "email", 200).toLowerCase(),
    phone: text(form, "phone", 60),
    website: text(form, "website", 300),
    address: text(form, "address", 600),
    town: text(form, "town", 100),
    postcode: text(form, "postcode", 12).toUpperCase(),
    nation: text(form, "nation", 40),
    nhs_area: text(form, "nhs_area", 200),
    training_hub: text(form, "training_hub", 200),
    notes: text(form, "notes", 4000),
    updated_at: new Date().toISOString(),
  };
  const { error } = await db().from("organisations").update(fields).eq("id", id);
  if (error?.code === "23505") go(back, `Another organisation is already called "${name}". Use Merge to join the two.`);
  if (error) throw error;
  await log(staff, "Organisation changed", name);
  go(back, "Saved.");
}

/** Moves everything from one organisation into another, then removes the first. */
export async function mergeOrganisation(id: string, form: FormData) {
  const staff = await requireEditor();
  const into = text(form, "into", 40);
  if (!isId(id) || !isId(into) || id === into) go(`/admin/customers/${id}`, "Pick the organisation to merge into.");
  const [{ data: from }, { data: target }] = await Promise.all([
    db().from("organisations").select("name, notes, outreach_contact_id").eq("id", id).single(),
    db().from("organisations").select("name, notes, outreach_contact_id").eq("id", into).single(),
  ]);
  if (!from || !target) go("/admin/customers", "That organisation has gone.");
  for (const table of ["bookings", "bespoke_courses", "people"]) {
    const { error } = await db().from(table).update({ organisation_id: into }).eq("organisation_id", id);
    if (error) throw error;
  }
  await db()
    .from("organisations")
    .update({
      notes: [target.notes, from.notes && `From ${from.name}: ${from.notes}`].filter(Boolean).join("\n"),
      outreach_contact_id: target.outreach_contact_id ?? from.outreach_contact_id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", into);
  const { error } = await db().from("organisations").delete().eq("id", id);
  if (error) throw error;
  await log(staff, "Organisations merged", `${from.name} into ${target.name}`);
  go(`/admin/customers/${into}`, `${from.name} merged into ${target.name}.`);
}

export async function updatePerson(id: string, form: FormData) {
  const staff = await requireEditor();
  if (!isId(id)) throw new Error("Bad id");
  const back = `/admin/customers/people/${id}`;
  const name = text(form, "name", 200);
  if (!name) go(back, "The person needs a name.");
  const org = text(form, "organisation_id", 40);
  const email = text(form, "email", 200).toLowerCase();
  const { error } = await db()
    .from("people")
    .update({
      name,
      email,
      ...(email ? { key: email } : {}),
      job_title: text(form, "job_title", 200),
      phone: text(form, "phone", 60),
      notes: text(form, "notes", 4000),
      organisation_id: isId(org) ? org : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error?.code === "23505") go(back, `${email} already belongs to someone else on the list.`);
  if (error) throw error;
  await log(staff, "Person changed", name);
  go(back, "Saved.");
}
