import type { Trainer } from "@/lib/trainers";

type Props = { action: (form: FormData) => Promise<void>; values?: Trainer; submitLabel: string };

/** Add or change a trainer on the list (owner and admin only). */
export default function TrainerForm({ action, values: v, submitLabel }: Props) {
  return (
    <form action={action} className="site-form admin-panel">
      <div className="field">
        <label htmlFor="trainer-name">
          Name <span className="required" aria-hidden="true">*</span>
        </label>
        <input id="trainer-name" name="name" defaultValue={v?.name} required maxLength={100} autoComplete="off" />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="trainer-email">
            Email <span className="optional">(optional)</span>
          </label>
          <input id="trainer-email" name="email" type="email" defaultValue={v?.email} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="trainer-phone">
            Telephone <span className="optional">(optional)</span>
          </label>
          <input id="trainer-phone" name="phone" type="tel" defaultValue={v?.phone} autoComplete="off" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="trainer-notes">
          Notes <span className="optional">(optional, e.g. courses they teach)</span>
        </label>
        <textarea id="trainer-notes" name="notes" rows={3} defaultValue={v?.notes} />
      </div>
      <p className="form-note">
        The name appears in the Trainer list on bespoke bookings. Being on this list doesn&apos;t give a sign-in to the
        admin area.
      </p>
      <div className="actions">
        <button className="btn btn-primary btn-small" type="submit">{submitLabel}</button>
      </div>
    </form>
  );
}
