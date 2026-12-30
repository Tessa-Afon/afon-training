// Course packs (Sprint 3 of the Afon build plan, 30 Dec 2026): one pack per
// course on the course list (lib/catalogue.ts) with the outline, slides,
// trainer notes, handouts, sources and assessment, plus a version, who
// approved it and when it's next due for review (Peter, 23 Dec 2026).
// Files are in the private Supabase Storage bucket (lib/storage.ts). A
// replaced file is kept as an older version, never deleted. Trainers see
// the packs of courses they're signed off for (lib/trainer-hub.ts).
import { ukToday } from "./availability";
import { CATALOGUE, findCatalogueCourse, type CatalogueCourse } from "./catalogue";
import { db } from "./supabase/admin";
import { canEdit, type Staff } from "./staff";
import { tableMissing, trainerForStaff } from "./trainer-hub";

export const PACK_KINDS = {
  outline: "Course outline and learning outcomes",
  slides: "Slides",
  trainer_notes: "Trainer notes",
  handout: "Handout or workbook",
  source: "Source or reference",
  assessment: "Assessment, quiz or feedback",
  other: "Other",
} as const;
export type PackKind = keyof typeof PACK_KINDS;
/** What a pack needs before it can be approved. */
export const PACK_REQUIRED: PackKind[] = ["outline", "slides", "trainer_notes"];

export const PACK_STATUS = { draft: "Draft", in_review: "Ready for review", approved: "Approved" } as const;
export type PackStatus = keyof typeof PACK_STATUS;

export type Pack = {
  key: string;
  status: PackStatus;
  version: string;
  owner: string;
  approvedBy: string;
  approvedAt: string | null;
  reviewDue: string | null;
  notes: string;
  updatedAt: string | null;
};

export type PackFile = {
  id: string;
  kind: PackKind;
  title: string;
  filePath: string;
  fileName: string;
  sizeBytes: number;
  sourceUrl: string;
  notes: string;
  uploadedBy: string;
  createdAt: string;
  replacedAt: string | null;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const toPack = (key: string, r: any | null): Pack => ({
  key,
  status: r?.status ?? "draft",
  version: r?.version ?? "0.1",
  owner: r?.owner ?? "",
  approvedBy: r?.approved_by ?? "",
  approvedAt: r?.approved_at ?? null,
  reviewDue: r?.review_due ?? null,
  notes: r?.notes ?? "",
  updatedAt: r?.updated_at ?? null,
});
const toFile = (r: any): PackFile => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  filePath: r.file_path,
  fileName: r.file_name,
  sizeBytes: Number(r.size_bytes),
  sourceUrl: r.source_url,
  notes: r.notes,
  uploadedBy: r.uploaded_by,
  createdAt: r.created_at,
  replacedAt: r.replaced_at,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Whether this staff member may open a course's pack. */
export async function mayViewPack(staff: Staff, key: string): Promise<boolean> {
  if (canEdit(staff)) return true;
  const me = await trainerForStaff(staff);
  if (!me) return false;
  const { data } = await db().from("trainer_courses").select("course_key").eq("trainer_id", me.id).eq("course_key", key).maybeSingle();
  return Boolean(data);
}

export type PackRow = CatalogueCourse & { pack: Pack; files: number; missing: PackKind[]; reviewOverdue: boolean; signedOff: number };

/** Every course on the list with its pack's state; null if the tables aren't there. */
export async function listPacks(): Promise<PackRow[] | null> {
  const [packs, files, signoffs] = await Promise.all([
    db().from("course_packs").select("*"),
    db().from("course_pack_files").select("course_key, kind").is("replaced_at", null),
    db().from("trainer_courses").select("course_key"),
  ]);
  if (tableMissing(packs.error) || tableMissing(files.error)) return null;
  for (const r of [packs, files, signoffs]) if (r.error) throw r.error;
  const today = ukToday();
  return CATALOGUE.map((c) => {
    const pack = toPack(c.slug, (packs.data ?? []).find((p) => p.course_key === c.slug) ?? null);
    const mine = (files.data ?? []).filter((f) => f.course_key === c.slug);
    return {
      ...c,
      pack,
      files: mine.length,
      missing: PACK_REQUIRED.filter((k) => !mine.some((f) => f.kind === k)),
      reviewOverdue: Boolean(pack.reviewDue && pack.reviewDue < today),
      signedOff: (signoffs.data ?? []).filter((s) => s.course_key === c.slug).length,
    };
  });
}

export async function loadPack(key: string) {
  const course = findCatalogueCourse(key);
  if (!course) return null;
  const [pack, files] = await Promise.all([
    db().from("course_packs").select("*").eq("course_key", key).maybeSingle(),
    db().from("course_pack_files").select("*").eq("course_key", key).order("created_at", { ascending: false }),
  ]);
  if (tableMissing(pack.error) || tableMissing(files.error)) return { course, pack: null, current: [], older: [] };
  for (const r of [pack, files]) if (r.error) throw r.error;
  const all = (files.data ?? []).map(toFile);
  const order = Object.keys(PACK_KINDS);
  return {
    course,
    pack: toPack(key, pack.data),
    current: all.filter((f) => !f.replacedAt).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.title.localeCompare(b.title)),
    older: all.filter((f) => f.replacedAt),
  };
}
