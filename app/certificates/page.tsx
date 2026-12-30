import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";

export const metadata: Metadata = { title: "Check a certificate · Afon Training", robots: { index: false } };

type Props = { searchParams: Promise<{ ref?: string }> };

/** Type in a certificate number to check it. */
export default async function CheckCertificatePage({ searchParams }: Props) {
  const { ref } = await searchParams;
  if (ref?.trim()) redirect(`/certificates/${encodeURIComponent(ref.trim().toUpperCase())}`);
  return (
    <SitePage>
      <PageHeading title="Check a certificate" />
      <section className="band band-tight">
        <div className="wrap prose">
          <p>Every Afon Training certificate has a number like AFT-C-27-7K3M9 at the bottom. Type it in to check it.</p>
          <form method="get" className="site-form">
            <div className="field">
              <label htmlFor="ref">Certificate number</label>
              <input id="ref" name="ref" placeholder="AFT-C-27-…" autoComplete="off" />
            </div>
            <button className="btn btn-primary" type="submit">Check</button>
          </form>
        </div>
      </section>
    </SitePage>
  );
}
