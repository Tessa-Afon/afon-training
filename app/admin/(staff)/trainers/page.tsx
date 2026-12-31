import { notFound } from "next/navigation";
import { COURSES } from "@/lib/courses";
import { DATABASE_CONFIGURED, db } from "@/lib/supabase/admin";
import { canEdit, requireStaff } from "@/lib/staff";
import { loadTrainers } from "@/lib/trainers";
import { loadStreamData, loadStream, dueNow } from "@/lib/outreach";
import { REPLIES_ON, openReplies } from "@/lib/outreach-replies";
import TrainersView, { type OtherTrainer, type Research } from "./TrainersView";

type Props = { searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

/** The people being approached (Research and Marketing's old "New
 *  trainers" market, stream "trainers"), or null when outreach isn't set up. */
async function loadResearch(): Promise<Research | null> {
  if (!DATABASE_CONFIGURED) return null;
  try {
    const stream = await loadStream("trainers");
    if (!stream) return null;
    const [{ steps, contacts, suppressed }, replies] = await Promise.all([
      loadStreamData("trainers"),
      REPLIES_ON ? openReplies().catch(() => null) : Promise.resolve(null),
    ]);
    return {
      contacts,
      replies: (replies ?? []).filter((r) => r.contact?.streamId === "trainers"), due: dueNow(steps, contacts, suppressed).length, wordingApproved: steps.length > 0 && steps.every((s) => s.approved) };
  } catch (e) {
    console.error("Trainer research not loaded", e);
    return null;
  }
}

export default async function TrainersPage({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { notice } = await searchParams;
  const [trainers, research] = await Promise.all([loadTrainers(), loadResearch()]);

  // Names offered in the dropdown that come from elsewhere, shown so the
  // whole list is visible here.
  const listed = new Set(trainers.map((t) => t.name));
  const others = new Map<string, string>();
  for (const c of COURSES) if (!listed.has(c.trainer)) others.set(c.trainer, "Teaches the public courses (set in the course list)");
  if (DATABASE_CONFIGURED) {
    const { data } = await db().from("staff").select("trainer_name");
    for (const r of data ?? [])
      if (r.trainer_name && !listed.has(r.trainer_name) && !others.has(r.trainer_name))
        others.set(r.trainer_name, "Has a trainer sign-in");
  }
  const rest: OtherTrainer[] = [...others].map(([name, from]) => ({ name, from })).sort((a, b) => a.name.localeCompare(b.name));

  return <TrainersView trainers={trainers} others={rest} research={research} notice={notice} />;
}
