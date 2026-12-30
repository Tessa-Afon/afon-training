import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { requireStaff } from "@/lib/staff";
import { downloadLink } from "@/lib/storage";
import { findTrainerRow, mayOpenHub } from "@/lib/trainer-hub";

/** A trainer document: checks who's asking, then a 5-minute download link. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const { data } = await db().from("trainer_documents").select("trainer_id, file_path, file_name").eq("id", id).maybeSingle();
  const trainer = data ? await findTrainerRow(data.trainer_id) : null;
  if (!data || !trainer || !mayOpenHub(staff, trainer)) return new Response("Not found", { status: 404 });
  redirect(await downloadLink(data.file_path, data.file_name));
}
