import type { Metadata } from "next";
import Link from "next/link";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";
import ContactForm from "@/components/ContactForm";
import { findCourseTitle } from "@/lib/catalogue";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_HREF, POSTAL_ADDRESS, contactHref } from "@/lib/site";

export const metadata: Metadata = { title: "Contact us · Afon Training" };

type Props = { searchParams: Promise<{ about?: string; course?: string }> };

export default async function ContactPage({ searchParams }: Props) {
  const { about, course } = await searchParams;
  const team = about === "team";
  const courseName = course ? findCourseTitle(course) : undefined;
  const defaultMessage = team
    ? [
        courseName ? `We'd like ${courseName} run for our team.` : "We'd like a course run for our team.",
        "Roughly how many people: ",
        "Online or at our premises: ",
        "Roughly when: ",
      ].join("\n")
    : undefined;
  return (
    <SitePage current="contact">
      <PageHeading title={team ? "Training for your whole team" : "Contact us"}>
        {team ? (
          <p>
            We can run {courseName ?? "any of our courses"} just for your practice or network, online or at your
            premises, on a date that suits you. Tell us roughly how many people and when, and we&apos;ll come back with
            a price and dates.
          </p>
        ) : (
          <p>
            Send us a message, email or call. To book places, see the{" "}
            <Link href="/courses">course dates</Link>.
          </p>
        )}
      </PageHeading>

      <section className="band band-tight">
        <div className="wrap contact-grid">
          <div className="contact-card">
                        <ContactForm defaultMessage={defaultMessage} />
          </div>
          <div className="contact-details">
            <div>
              <p className="eyebrow">Email</p>
              <p className="contact-email">
                <a href={contactHref()}>{CONTACT_EMAIL}</a>
              </p>
            </div>
            <div>
              <p className="eyebrow">Telephone</p>
              <p className="contact-email">
                <a href={CONTACT_PHONE_HREF}>{CONTACT_PHONE}</a>
              </p>
            </div>
            <div>
              <p className="eyebrow">Post</p>
              <p>{POSTAL_ADDRESS}</p>
            </div>
            <div>
              <p className="eyebrow">Questions about booking?</p>
              <p>Invoices, cancellations, certificates and joining: <Link href="/faq">see common questions</Link>.</p>
            </div>
          </div>
        </div>
      </section>
    </SitePage>
  );
}
