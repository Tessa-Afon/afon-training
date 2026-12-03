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
