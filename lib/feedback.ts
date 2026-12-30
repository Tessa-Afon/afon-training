// Course feedback (Sprint 2 of the Afon build plan, 30 Dec 2026). Each
// confirmed attendee gets a private link with their certificate email:
// three scores out of 5, would they recommend it, and comments. One answer
// per attendance. Scores show on the register page, per course and trainer.
import { randomBytes } from "node:crypto";
import { SITE_URL } from "./email";
import { db } from "./supabase/admin";
import { tableMissing } from "./customers";

const SITE = (SITE_URL || "https://www.afontraining.co.uk").replace(/\/$/, "");
export const feedbackUrl = (token: string) => `${SITE}/feedback/${token}`;

export const QUESTIONS = [
  { key: "overall", label: "Overall, how useful was the course?" },
  { key: "content_score", label: "How well did the content fit your work?" },
  { key: "trainer_score", label: "How good was the trainer?" },
] as const;

/** The line for the certificate email, making the attendee's link if needed. */
export async function feedbackLine(attendanceId: string): Promise<string> {
  const { data } = await db().from("attendance").select("feedback_token").eq("id", attendanceId).single();
  let token = data?.feedback_token as string | null;
  if (!token) {
    token = randomBytes(18).toString("base64url");
    const { error } = await db().from("attendance").update({ feedback_token: token }).eq("id", attendanceId).is("feedback_token", null);
    if (error) return "";
  }
  await db().from("attendance").update({ feedback_sent_at: new Date().toISOString() }).eq("id", attendanceId);
  return `\nWe'd be grateful for two minutes of feedback; it helps us and the trainer:\n${feedbackUrl(token)}\n`;
}

export type FeedbackTarget = {
  attendanceId: string;
  name: string;
  courseTitle: string;
  courseDate: string;
  trainer: string;
  courseSlug: string;
  answered: boolean;
};

export async function findByToken(token: string): Promise<FeedbackTarget | null> {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const { data, error } = await db().from("attendance").select("id, person_id, course_title, course_date, trainer, course_slug").eq("feedback_token", token).maybeSingle();
  if (tableMissing(error) || !data) return null;
  const [{ data: p }, { count }] = await Promise.all([
    db().from("people").select("name").eq("id", data.person_id).single(),
    db().from("feedback").select("id", { count: "exact", head: true }).eq("attendance_id", data.id),
  ]);
  return {
    attendanceId: data.id,
    name: p?.name ?? "",
    courseTitle: data.course_title,
    courseDate: data.course_date,
    trainer: data.trainer,
    courseSlug: data.course_slug,
    answered: (count ?? 0) > 0,
  };
}

export type FeedbackRow = {
  overall: number | null;
  trainerScore: number | null;
  contentScore: number | null;
  wouldRecommend: boolean | null;
  comments: string;
  submittedAt: string;
};

export type FeedbackSummary = {
  count: number;
  overall: number | null;
  trainer: number | null;
  content: number | null;
  recommend: number | null;
  comments: { text: string; at: string }[];
};

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};

export function summarise(rows: FeedbackRow[]): FeedbackSummary {
  const rec = rows.filter((r) => r.wouldRecommend !== null);
  return {
    count: rows.length,
    overall: avg(rows.map((r) => r.overall)),
    trainer: avg(rows.map((r) => r.trainerScore)),
    content: avg(rows.map((r) => r.contentScore)),
    recommend: rec.length ? Math.round((rec.filter((r) => r.wouldRecommend).length / rec.length) * 100) : null,
    comments: rows.filter((r) => r.comments.trim()).map((r) => ({ text: r.comments.trim(), at: r.submittedAt })),
  };
}

/** Feedback for one course date; null if the table isn't there. */
export async function feedbackFor(courseSlug: string, courseDate: string): Promise<FeedbackSummary | null> {
  const { data, error } = await db().from("feedback").select("*").eq("course_slug", courseSlug).eq("course_date", courseDate).order("submitted_at");
  if (tableMissing(error)) return null;
  if (error) throw error;
  return summarise(
    (data ?? []).map((r) => ({
      overall: r.overall,
      trainerScore: r.trainer_score,
      contentScore: r.content_score,
      wouldRecommend: r.would_recommend,
      comments: r.comments,
      submittedAt: r.submitted_at,
    })),
  );
}
