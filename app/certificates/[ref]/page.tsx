import type { Metadata } from "next";
import Link from "next/link";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";
import { findCertificate } from "@/lib/certificates";
import { formatDate } from "@/lib/courses";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Certificate check · Afon Training", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ ref: string }> };

/** Public check: is this certificate genuine? Name, course, date, trainer only. */
export default async function CertificatePage({ params }: Props) {
  const { ref } = await params;
  const c = await findCertificate(decodeURIComponent(ref).toUpperCase());
  return (
    <SitePage>
      <PageHeading title="Certificate check" />
      <section className="band band-tight">
        <div className="wrap prose">
          {c ? (
            <>
              <p className="admin-notice" role="status">✓ This is a genuine Afon Training certificate of attendance.</p>
              <dl className="outreach-dl">
                <div><dt>Certificate</dt><dd>{c.ref}</dd></div>
                <div><dt>Name</dt><dd>{c.name}</dd></div>
                <div><dt>Course</dt><dd>{c.courseTitle}</dd></div>
                <div><dt>Date</dt><dd>{formatDate(c.courseDate)}{c.hours && `, ${c.hours}`}</dd></div>
                <div><dt>Trainer</dt><dd>{c.trainer}</dd></div>
              </dl>
              <p className="form-note">Attendance confirmed against the course register. This certificate records attendance, not an assessment.</p>
            </>
          ) : (
            <p>
              We can&apos;t find a certificate numbered <strong>{decodeURIComponent(ref)}</strong>. Check the number (it
              looks like AFT-C-27-7K3M9) and <Link href="/certificates">try again</Link>, or email{" "}
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
            </p>
          )}
        </div>
      </section>
    </SitePage>
  );
}
