"use server";

import { redirect } from "next/navigation";
import { findByToken } from "@/lib/feedback";
import { db } from "@/lib/supabase/admin";

const score = (f: FormData, k: string) => {
  const n = Number(f.get(k));
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

export async function sendFeedback(token: string, form: FormData) {
  const t = await findByToken(token);
  if (!t) redirect(`/feedback/${encodeURIComponent(token)}`);
  if (String(form.get("bot-field") ?? "")) redirect(`/feedback/${token}?done=1`);
  const rec = String(form.get("recommend") ?? "");
  const { error } = await db().from("feedback").insert({
    attendance_id: t.attendanceId,
    course_slug: t.courseSlug,
    course_date: t.courseDate,
    trainer: t.trainer,
    overall: score(form, "overall"),
    content_score: score(form, "content_score"),
    trainer_score: score(form, "trainer_score"),
    would_recommend: rec === "yes" ? true : rec === "no" ? false : null,
    comments: String(form.get("comments") ?? "").trim().slice(0, 4000),
  });
  if (error && error.code !== "23505") throw error;
  redirect(`/feedback/${token}?done=1`);
}
