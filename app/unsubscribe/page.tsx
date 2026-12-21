import type { Metadata } from "next";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";
import { CONTACT_EMAIL } from "@/lib/site";
import { checkToken, decodeEmail } from "@/lib/outreach";
import { confirmUnsubscribe } from "./actions";

export const metadata: Metadata = { title: "Unsubscribe · Afon Training", robots: { index: false } };

type Props = { searchParams: Promise<{ e?: string; t?: string; done?: string; bad?: string }> };

/** From the link in outreach emails. A button press confirms, so link
 *  checkers in mail systems can't unsubscribe people by accident; mail
 *  apps' own one-click button posts to /api/unsubscribe instead. */
export default async function UnsubscribePage({ searchParams }: Props) {
  const { e = "", t = "", done, bad } = await searchParams;
  const email = decodeEmail(e);
  const valid = Boolean(email && t && checkToken(email, t));

  return (
    <SitePage>
      <PageHeading title="Unsubscribe" />
      <section className="band band-tight">
        <div className="wrap prose">
          {done ? (
            <p>Done. We won&apos;t email you about our courses again. Sorry to have bothered you.</p>
          ) : valid ? (
            <form action={confirmUnsubscribe}>
              <input type="hidden" name="e" value={e} />
              <input type="hidden" name="t" value={t} />
              <p>Stop all emails about Afon Training courses to <strong>{email}</strong>?</p>
              <button className="btn btn-primary" type="submit" style={{ marginTop: 12 }}>Unsubscribe</button>
            </form>
          ) : (
            <p>
              {bad ? "That link didn't work." : "This link is incomplete."} Please email{" "}
              <a href={`mailto:${CONTACT_EMAIL}?subject=Unsubscribe`}>{CONTACT_EMAIL}</a> and we&apos;ll take you off our
              list straight away.
            </p>
          )}
        </div>
      </section>
    </SitePage>
  );
}
