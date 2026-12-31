// The trainers list (table trainers, supabase/migrations/0006_trainers.sql):
// names added on the admin Trainers page by owner or admin, offered in the
// Trainer dropdown on bespoke bookings. Being on the list gives no sign-in.
import { DATABASE_CONFIGURED, db } from "./supabase/admin";

export type Trainer = { id: string; name: string; email: string; phone: string; notes: string; created_by: string };

const COLUMNS = "id, name, email, phone, notes, created_by";

/** Everyone on the list, by name. Empty (not an error) until the database
 *  and table are set up, so the pages that use it keep working. */
export async function loadTrainers(): Promise<Trainer[]> {
  if (!DATABASE_CONFIGURED) return [];
  const { data, error } = await db().from("trainers").select(COLUMNS).order("name");
  if (error) {
    console.error("Trainers not loaded", error);
    return [];
  }
  return data as Trainer[];
}

export async function findTrainer(id: string): Promise<Trainer | null> {
  if (!DATABASE_CONFIGURED || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("trainers").select(COLUMNS).eq("id", id).maybeSingle();
  return (data as Trainer | null) ?? null;
}

export type TrainerInput = Omit<Trainer, "id" | "created_by">;

/** Checks the form; returns the cleaned values or a message to show. */
export function cleanTrainer(f: FormData): TrainerInput | string {
  const text = (name: string, max: number) => String(f.get(name) ?? "").trim().slice(0, max);
  const v: TrainerInput = {
    // One space between words, so "Jo  Smith" and "Jo Smith" count as the same name.
    name: text("name", 100).replace(/\s+/g, " "),
    email: text("email", 254),
    phone: text("phone", 50),
    notes: text("notes", 2000),
  };
  if (!v.name) return "Please enter the trainer's name.";
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return "Please check the email address.";
  return v;
}

/* ---------- Uploading a list (30 Dec 2026, Peter) ---------- */

const HEADERS: Record<"name" | "first" | "last" | "email" | "phone" | "mobile" | "notes", string[]> = {
  name: ["name", "fullname", "trainer", "trainername", "contactname"],
  first: ["firstname", "forename", "givenname"],
  last: ["lastname", "surname", "familyname"],
  email: ["email", "emailaddress"],
  phone: ["phone", "telephone", "tel", "phonenumber", "telephonenumber"],
  mobile: ["mobile", "mobilenumber", "whatsapp"],
  notes: ["notes", "note", "comments", "courses", "coursestheyteach", "subjects"],
};
const headerKey = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Reads trainers from a CSV file or rows pasted from a spreadsheet, with a
 *  header row. Name (or first name and surname) is needed; email, phone,
 *  mobile and notes are optional, and any other column is added to the
 *  notes as "Heading: value", so nothing in the file is lost. */
export function parseTrainerRows(lines: string[][]): { rows: TrainerInput[]; problems: string[] } {
  const filled = lines.filter((r) => r.some((c) => c.trim()));
  if (filled.length < 2) return { rows: [], problems: ["Nothing to add: the file needs a header row and at least one trainer."] };
  const head = filled[0].map((h) => h.trim());
  const col = (field: keyof typeof HEADERS) => head.findIndex((h) => HEADERS[field].includes(headerKey(h)));
  const at = { name: col("name"), first: col("first"), last: col("last"), email: col("email"), phone: col("phone"), mobile: col("mobile"), notes: col("notes") };
  if (at.name < 0 && at.first < 0 && at.last < 0)
    return { rows: [], problems: ["The header row needs a Name column (or First name and Surname)."] };
  const used = new Set(Object.values(at).filter((i) => i >= 0));
  const rows: TrainerInput[] = [];
  const problems: string[] = [];
  filled.slice(1).forEach((r, n) => {
    const cell = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
    const form = new FormData();
    form.set("name", cell(at.name) || [cell(at.first), cell(at.last)].filter(Boolean).join(" "));
    form.set("email", cell(at.email));
    form.set("phone", [cell(at.phone), cell(at.mobile) && cell(at.mobile) !== cell(at.phone) ? `mobile ${cell(at.mobile)}` : ""].filter(Boolean).join(", "));
    const extra = head.map((h, i) => (!used.has(i) && h && cell(i) ? `${h}: ${cell(i)}` : "")).filter(Boolean);
    form.set("notes", [cell(at.notes), ...extra].filter(Boolean).join("\n"));
    const v = cleanTrainer(form);
    if (typeof v === "string") problems.push(`Row ${n + 2}: ${v}`);
    else rows.push(v);
  });
  return { rows, problems };
}
