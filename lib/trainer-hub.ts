// Trainer hub (Sprint 3 of the Afon build plan, 30 Dec 2026). Each trainer
// on the Trainers list has a hub: their documents (DBS, insurance,
// qualifications, agreement) with expiry dates, the courses they're signed
// off to deliver, their share, and (later in the sprint) course packs and
// payment claims. A trainer signs in and sees only their own hub: their
// staff record's trainer name must match their name on the Trainers list.
// Owner and admin see every hub and check documents.
import { ukToday } from "./availability";
import { CATALOGUE } from "./catalogue";
import { db } from "./supabase/admin";
import { canEdit, type Staff } from "./staff";

export const NOT_SET_UP =
  "The trainer hub isn't set up in the database yet. Ask Peter to run supabase/migrations/0010_trainer_hub.sql (see docs/ADMIN_SETUP.md).";
export const tableMissing = (e: { code?: string } | null) => e?.code === "PGRST205" || e?.code === "42P01" || e?.code === "42703";

export const DOC_KINDS = {
  dbs: "DBS certificate",
  insurance: "Insurance (professional or public liability)",
  qualification: "Qualification or training certificate",
  agreement: "Signed trainer agreement",
  right_to_work: "Right to work or ID",
  other: "Other",
} as const;
export type DocKind = keyof typeof DOC_KINDS;
/** Documents every trainer needs before they deliver. */
export const REQUIRED: DocKind[] = ["dbs", "insurance", "agreement"];
/** Warn this many days before a document runs out. */
export const EXPIRY_WARNING_DAYS = 30;

export type TrainerRow = { id: string; name: string; email: string; phone: string; shareOpen: number; shareInhouse: number };

export type TrainerDoc = {
  id: string;
  trainerId: string;
  kind: DocKind;
  title: string;
  filePath: string;
  fileName: string;
  sizeBytes: number;
  expiresOn: string | null;
  checkedBy: string;
  checkedAt: string | null;
  uploadedBy: string;
  createdAt: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const toTrainer = (r: any): TrainerRow => ({
  id: r.id,
  name: r.name,
  email: r.email,
  phone: r.phone,
  shareOpen: Number(r.share_open ?? 60),
  shareInhouse: Number(r.share_inhouse ?? 70),
});
const toDoc = (r: any): TrainerDoc => ({
  id: r.id,
  trainerId: r.trainer_id,
  kind: r.kind,
  title: r.title,
  filePath: r.file_path,
  fileName: r.file_name,
  sizeBytes: Number(r.size_bytes),
  expiresOn: r.expires_on,
  checkedBy: r.checked_by,
  checkedAt: r.checked_at,
  uploadedBy: r.uploaded_by,
  createdAt: r.created_at,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

/** The trainer behind a staff sign-in (matched by name), if any. */
export async function trainerForStaff(staff: Staff): Promise<TrainerRow | null> {
  if (!staff.trainerName) return null;
  const { data } = await db().from("trainers").select("*").eq("name", staff.trainerName).maybeSingle();
  return data ? toTrainer(data) : null;
}

export async function findTrainerRow(id: string): Promise<TrainerRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("trainers").select("*").eq("id", id).maybeSingle();
  return data ? toTrainer(data) : null;
}

/** Owner and admin see every hub; a trainer only their own. */
export const mayOpenHub = (staff: Staff, t: TrainerRow) => canEdit(staff) || staff.trainerName === t.name;

export type DocState = "missing" | "expired" | "expiring" | "unchecked" | "ok";

export function docState(d: TrainerDoc | undefined, today = ukToday()): DocState {
  if (!d) return "missing";
  if (d.expiresOn && d.expiresOn < today) return "expired";
  const soon = new Date(Date.now() + EXPIRY_WARNING_DAYS * 86_400_000).toISOString().slice(0, 10);
  if (d.expiresOn && d.expiresOn <= soon) return "expiring";
  if (!d.checkedAt) return "unchecked";
  return "ok";
}

export const DOC_STATE_LABEL: Record<DocState, string> = {
  missing: "Missing",
  expired: "Expired",
  expiring: `Runs out within ${EXPIRY_WARNING_DAYS} days`,
  unchecked: "Waiting for Chris to check",
  ok: "Checked",
};

export type Hub = {
  trainer: TrainerRow;
  docs: TrainerDoc[];
  /** The newest document of each kind. */
  latest: Partial<Record<DocKind, TrainerDoc>>;
  /** Course list slugs this trainer is signed off for. */
  courses: { key: string; title: string; signedOffBy: string; signedOffAt: string }[];
  ready: boolean;
};

export async function loadHub(t: TrainerRow): Promise<Hub | null> {
  const [docs, courses] = await Promise.all([
    db().from("trainer_documents").select("*").eq("trainer_id", t.id).order("created_at", { ascending: false }),
    db().from("trainer_courses").select("*").eq("trainer_id", t.id),
  ]);
  if (tableMissing(docs.error) || tableMissing(courses.error)) return null;
  for (const r of [docs, courses]) if (r.error) throw r.error;
  const list = (docs.data ?? []).map(toDoc);
  const latest: Hub["latest"] = {};
  for (const d of list) if (d.kind !== "other" && d.kind !== "qualification" && !latest[d.kind]) latest[d.kind] = d;
  const titles = new Map(CATALOGUE.map((c) => [c.slug, c.title]));
  return {
    trainer: t,
    docs: list,
    latest,
    courses: (courses.data ?? [])
      .map((c) => ({ key: c.course_key, title: titles.get(c.course_key) ?? c.course_key, signedOffBy: c.signed_off_by, signedOffAt: c.signed_off_at }))
      .sort((a, b) => a.title.localeCompare(b.title)),
    ready: REQUIRED.every((k) => ["ok", "expiring"].includes(docState(latest[k]))),
  };
}

export type HubSummary = TrainerRow & { problems: string[]; courses: number; unchecked: number };

/** Every trainer with what needs doing about their documents (for Chris). */
export async function hubSummaries(): Promise<HubSummary[] | null> {
  const [trainers, docs, courses] = await Promise.all([
    db().from("trainers").select("*").order("name"),
    db().from("trainer_documents").select("*").order("created_at", { ascending: false }),
    db().from("trainer_courses").select("trainer_id"),
  ]);
  if (tableMissing(docs.error) || tableMissing(trainers.error) || tableMissing(courses.error)) return null;
  for (const r of [trainers, docs, courses]) if (r.error) throw r.error;
  const byTrainer = new Map<string, TrainerDoc[]>();
  for (const d of (docs.data ?? []).map(toDoc)) byTrainer.set(d.trainerId, [...(byTrainer.get(d.trainerId) ?? []), d]);
  return (trainers.data ?? []).map((r) => {
    const t = toTrainer(r);
    const mine = byTrainer.get(t.id) ?? [];
    const problems: string[] = [];
    for (const k of REQUIRED) {
      const s = docState(mine.find((d) => d.kind === k));
      if (s !== "ok") problems.push(`${DOC_KINDS[k].split(" (")[0]}: ${DOC_STATE_LABEL[s].toLowerCase()}`);
    }
    return {
      ...t,
      problems,
      courses: (courses.data ?? []).filter((c) => c.trainer_id === t.id).length,
      unchecked: mine.filter((d) => !d.checkedAt).length,
    };
  });
}
