import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import TrainerForm from "../TrainerForm";
import { addTrainer } from "../actions";

type Props = { searchParams: Promise<{ notice?: string }> };

export default async function NewTrainer({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { notice } = await searchParams;
  return (
    <>
      <p className="admin-back"><Link href="/admin/trainers">← Trainers</Link></p>
      <div className="admin-title"><h1>Add a trainer</h1></div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <TrainerForm action={addTrainer} submitLabel="Add trainer" />
    </>
  );
}
