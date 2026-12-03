import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { findTrainer } from "@/lib/trainers";
import TrainerForm from "../TrainerForm";
import { removeTrainer, updateTrainer } from "../actions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> };

export default async function EditTrainer({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { id } = await params;
  const { notice } = await searchParams;
  const trainer = await findTrainer(id);
  if (!trainer) notFound();
  return (
    <>
      <p><Link href="/admin/trainers">← Trainers</Link></p>
      <div className="admin-title">
        <div>
          <h1>{trainer.name}</h1>
          {trainer.created_by && <p className="form-note">Added by {trainer.created_by}.</p>}
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <TrainerForm action={updateTrainer.bind(null, id)} values={trainer} submitLabel="Save changes" />
      <details className="admin-panel">
        <summary>Remove from the trainers list</summary>
        <form action={removeTrainer.bind(null, id)} className="site-form">
          <p className="form-note">
            They will no longer be offered in the Trainer list. Bespoke bookings that already name them keep their name.
          </p>
          <div className="actions">
            <button className="btn btn-secondary btn-small btn-danger" type="submit">Remove</button>
          </div>
        </form>
      </details>
    </>
  );
}
