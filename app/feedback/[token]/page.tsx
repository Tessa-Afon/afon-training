import type { Metadata } from "next";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";
import { QUESTIONS, findByToken } from "@/lib/feedback";
import { formatDate } from "@/lib/courses";
import { CONTACT_EMAIL } from "@/lib/site";
import { sendFeedback } from "./actions";

export const metadata: Metadata = { title: "Course feedback · Afon Training", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string }> };

/** The private feedback form linked from each attendee's certificate email. */
export default async function FeedbackPage({ params, searchParams }: Props) {
  const [{ token }, { done }] = await Promise.all([params, searchParams]);
  const t = await findByToken(token);
  return (
    <SitePage>
      <PageHeading title="Course feedback" />
      <section className="band band-tight">
        <div className="wrap prose">
          {!t ? (
            <p>This link doesn&apos;t work. Please email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with your thoughts instead.</p>
          ) : done || t.answered ? (
            <p>Thank you{t.name ? `, ${t.name.split(/\s+/)[0]}` : ""}. Your feedback on {t.courseTitle} has reached us.</p>
          ) : (
            <form action={sendFeedback.bind(null, token)} className="site-form">
              <p>
                <strong>{t.courseTitle}</strong>, {formatDate(t.courseDate)}, with {t.trainer}. Two minutes, and every
                question is optional. 1 is poor, 5 is excellent.
              </p>
              <p hidden><label>Leave empty <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
              {QUESTIONS.map((q) => (
                <fieldset className="field" key={q.key}>
                  <legend>{q.label}</legend>
                  <div className="admin-actions">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <label key={n} className="outreach-radio"><input type="radio" name={q.key} value={n} /> {n}</label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <fieldset className="field">
                <legend>Would you recommend it to a colleague?</legend>
                <div className="admin-actions">
                  <label className="outreach-radio"><input type="radio" name="recommend" value="yes" /> Yes</label>
                  <label className="outreach-radio"><input type="radio" name="recommend" value="no" /> No</label>
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor="comments">Anything else? What worked, what would you change, what other course would help your team?</label>
                <textarea id="comments" name="comments" rows={5} />
              </div>
              <button className="btn btn-primary" type="submit">Send feedback</button>
            </form>
          )}
        </div>
      </section>
    </SitePage>
  );
}
