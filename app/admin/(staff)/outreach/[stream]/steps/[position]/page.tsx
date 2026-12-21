import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { compose, loadStream, loadStreamData, type Contact } from "@/lib/outreach";
import { saveStep } from "../../../actions";

type Props = { params: Promise<{ stream: string; position: string }>; searchParams: Promise<{ notice?: string }> };

export const dynamic = "force-dynamic";

const SAMPLE: Contact = {
  id: "sample",
  streamId: "",
  organisation: "Northshire Training Hub",
  name: "Sam Taylor",
  email: "sam.taylor@example.nhs.uk",
  phone: "",
  website: "",
  area: "",
  legalForm: "public_body",
  status: "to_contact",
  notes: "",
  source: "",
  lastStep: 0,
  lastSentAt: null,
  createdAt: "",
};

/** Read or change one step's wording, with a preview of the finished email. */
export default async function StepPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { stream: id, position: pos } = await params;
  const { notice } = await searchParams;
  const position = Number(pos);
  const stream = await loadStream(id);
  if (!stream || !Number.isInteger(position)) notFound();
  const { steps } = await loadStreamData(id);
  const step = steps.find((s) => s.position === position);
  if (!step) notFound();
  const preview = compose(stream, step, SAMPLE);

  return (
    <>
      <p className="admin-back"><Link href={`/admin/outreach/${id}`}>← {stream.name}</Link></p>
      <div className="admin-title">
        <h1>Step {position}: {step.name}</h1>
        <span className={`course-status ${step.approved ? "course-status-open" : "course-status-few"}`}>
          {step.approved ? "Approved" : "Not approved"}
        </span>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <div className="admin-two-col admin-cards">
        <form action={saveStep.bind(null, id, position)} className="site-form admin-panel">
          <div className="field-row">
            <div className="field">
              <label htmlFor="step-name">Step name</label>
              <input id="step-name" name="name" defaultValue={step.name} maxLength={60} />
            </div>
            <div className="field field-narrow">
              <label htmlFor="step-gap">Days after the last step</label>
              <input id="step-gap" name="gap_days" type="number" min={0} max={90} defaultValue={step.gapDays} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="step-audience">Who it goes to</label>
            <select id="step-audience" name="audience" defaultValue={step.audience}>
              <option value="company">Companies, LLPs, NHS and public bodies, charities only</option>
              <option value="all">Everyone on this list</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="step-subject">Subject</label>
            <input id="step-subject" name="subject" defaultValue={step.subject} required maxLength={200} />
          </div>
          <div className="field">
            <label htmlFor="step-body">Message</label>
            <textarea id="step-body" name="body" rows={22} defaultValue={step.body} required />
          </div>
          <p className="form-note">
            {"{{name}}"} becomes the contact&apos;s name, {"{{first_name}}"} their first name, and {"{{organisation}}"} their
            organisation. The footer (address, why they&apos;re getting it, unsubscribe link) is added for you. Changing
            the subject or message withdraws the approval.
          </p>
          <div className="actions">
            <button className="btn btn-primary btn-small" type="submit">Save</button>
          </div>
        </form>
        <section className="admin-panel">
          <h2>How it will look</h2>
          <p className="form-note">For a sample contact: {SAMPLE.name}, {SAMPLE.organisation}.</p>
          <p><strong>Subject:</strong> {preview.subject}</p>
          <pre className="outreach-preview">{preview.text}</pre>
        </section>
      </div>
    </>
  );
}
