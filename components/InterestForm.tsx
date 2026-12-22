"use client";

import { useState } from "react";
import { submitNetlifyForm } from "@/lib/forms";
import { CONTACT_EMAIL } from "@/lib/site";

type Status = "idle" | "sending" | "sent" | "error";

async function saveInterest(form: HTMLFormElement): Promise<boolean> {
  const body = new URLSearchParams();
  new FormData(form).forEach((v, k) => {
    if (typeof v === "string") body.append(k, v);
  });
  try {
    const res = await fetch("/api/interest", { method: "POST", body });
    return res.ok && (await res.json()).ok === true;
  } catch {
    return false;
  }
}

export default function InterestForm({ titles, initial }: { titles: string[]; initial: string }) {
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    const form = e.currentTarget;
    // Netlify Forms emails it as before; /api/interest saves it for the admin Course list.
    const [netlify, saved] = await Promise.all([submitNetlifyForm(form), saveInterest(form)]);
    setStatus(netlify || saved ? "sent" : "error");
  }

  if (status === "sent") {
    return (
      <div className="form-done" role="status">
        <h2 className="section-title">Thank you</h2>
        <p>We have noted your interest and will be in touch when dates are set.</p>
      </div>
    );
  }

  return (
    <form className="site-form" onSubmit={onSubmit}>
      <input type="hidden" name="form-name" value="interest" />
      <p className="visually-hidden" aria-hidden="true">
        <label>Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off" /></label>
      </p>

      <div className="field">
        <label htmlFor="i-course">Course</label>
        <select id="i-course" name="course" defaultValue={initial} required>
          <option value="" disabled>Choose a course</option>
          {titles.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="i-name">Your name</label>
          <input id="i-name" name="name" autoComplete="name" required />
        </div>
        <div className="field">
          <label htmlFor="i-email">Email</label>
          <input id="i-email" name="email" type="email" autoComplete="email" required />
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="i-org">Organisation</label>
          <input id="i-org" name="organisation" autoComplete="organization" required />
        </div>
        <div className="field">
          <label htmlFor="i-area">Area or nation <span className="optional">(optional)</span></label>
          <input id="i-area" name="area" placeholder="e.g. Fife, West Yorkshire" />
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="i-places">Roughly how many people? <span className="optional">(optional)</span></label>
          <input id="i-places" name="places" type="number" min={1} />
        </div>
        <div className="field">
          <label htmlFor="i-format">Preferred format</label>
          <select id="i-format" name="format" defaultValue="Either">
            <option>Either</option>
            <option>Open online date</option>
            <option>Session just for our team</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="i-notes">Anything else? <span className="optional">(optional)</span></label>
        <textarea id="i-notes" name="notes" rows={3} />
      </div>
      <div className="field field-check">
        <label>
          <input type="checkbox" name="keep-informed" value="yes" /> Also email me about other Afon Training
          courses and dates. You can unsubscribe at any time.
        </label>
      </div>

      {status === "error" && (
        <p className="form-error" role="alert">
          Sorry, that could not be sent. Please try again, or email us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Register interest"}
      </button>
    </form>
  );
}
