// Saves a "Register your interest" form (sent here as well as to Netlify
// Forms) so Admin → Course list can show demand per course.
import { NextResponse, type NextRequest } from "next/server";
import { CATALOGUE } from "@/lib/catalogue";
import { DATABASE_CONFIGURED, db } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  const form = new URLSearchParams(await req.text());
  if (form.get("bot-field")) return NextResponse.json({ ok: true }); // spam trap
  const text = (k: string, max = 300) => (form.get(k) ?? "").trim().slice(0, max);
  const title = text("course");
  const course = CATALOGUE.find((c) => c.title === title);
  const email = text("email").toLowerCase();
  if (!course || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ ok: false }, { status: 400 });
  if (!DATABASE_CONFIGURED) return NextResponse.json({ ok: false, reason: "no database" });
  const places = Number(text("places", 6));
  const { error } = await db()
    .from("course_interest")
    .insert({
      course_slug: course.slug,
      course_title: course.title,
      name: text("name"),
      email,
      organisation: text("organisation"),
      area: text("area"),
      places: Number.isInteger(places) && places > 0 && places < 1000 ? places : null,
      format: text("format", 60),
      notes: text("notes", 2000),
      keep_informed: form.get("keep-informed") === "yes",
    });
  if (error) {
    console.error("Interest not saved", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
