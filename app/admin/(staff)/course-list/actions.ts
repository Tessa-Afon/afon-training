"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findCatalogueCourse } from "@/lib/catalogue";
import { INTEREST_STATUS, NOT_SET_UP } from "@/lib/course-interest";
import { requireEditor } from "@/lib/staff";
import { db } from "@/lib/supabase/admin";

function back(slug: string, notice: string): never {
  revalidatePath("/admin/course-list", "layout");
  redirect(`/admin/course-list/${slug}?notice=${encodeURIComponent(notice)}`);
}

export async function requestDates(slug: string, form: FormData) {
  const staff = await requireEditor();
  const course = findCatalogueCourse(slug);
  if (!course) throw new Error("No such course");
  const text = (k: string, max = 200) => String(form.get(k) ?? "").trim().slice(0, max);
  const num = (k: string) => {
    const n = Number(text(k, 8));
    return Number.isInteger(n) && n > 0 ? n : null;
  };
  const dates = form.getAll("date").map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  if (!dates.length) back(slug, "Pick at least one date.");
  const rows = dates.map((d) => ({
    course_slug: slug,
    course_title: course.title,
    course_date: d,
    start_time: text("start_time", 5),
    end_time: text("end_time", 5),
    delivery: text("delivery"),
    trainer: text("trainer"),
    price: num("price"),
    max_attendees: num("max_attendees"),
    notes: text("notes", 2000),
    requested_by: staff.name,
  }));
  const { error } = await db().from("course_date_requests").insert(rows);
  if (error?.code === "PGRST205" || error?.code === "42P01") back(slug, NOT_SET_UP);
  if (error) throw error;
  await db().from("activity_log").insert({ actor_name: staff.name, action: "Course dates requested", detail: `${course.title}: ${dates.join(", ")}` });
  back(slug, `${dates.length === 1 ? "Date" : "Dates"} requested. Ask Claude to "add the requested dates" to put ${dates.length === 1 ? "it" : "them"} on the website for booking.`);
}

export async function setRequest(slug: string, id: string, status: "on_site" | "withdrawn") {
  await requireEditor();
  const { error } = await db().from("course_date_requests").update({ status }).eq("id", id);
  if (error) throw error;
  back(slug, status === "withdrawn" ? "Request withdrawn." : "Marked as on the website.");
}

export async function setInterest(slug: string, id: string, form: FormData) {
  const staff = await requireEditor();
  const status = String(form.get("status"));
  if (!(status in INTEREST_STATUS)) throw new Error("Bad status");
  const { error } = await db().from("course_interest").update({ status }).eq("id", id);
  if (error) throw error;
  await db().from("activity_log").insert({ actor_name: staff.name, action: "Course interest updated", detail: `${slug}: ${status}` });
  back(slug, "Saved.");
}
