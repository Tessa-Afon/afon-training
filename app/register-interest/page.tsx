import type { Metadata } from "next";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";
import InterestForm from "@/components/InterestForm";
import { CATALOGUE, findCatalogueCourse } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Register your interest · Afon Training" };

type Props = { searchParams: Promise<{ course?: string }> };

export default async function RegisterInterestPage({ searchParams }: Props) {
  const chosen = findCatalogueCourse((await searchParams).course ?? "");
  const titles = [...CATALOGUE].map((c) => c.title).sort();

  return (
    <SitePage current="courselist">
      <PageHeading title="Register your interest">
        <p>
          Tell us which course you are interested in and we will let you know
          as soon as dates are finalised. There is no commitment to book.
        </p>
      </PageHeading>
      <section className="band band-tight">
        <div className="wrap"><div className="contact-card" style={{ maxWidth: 760 }}>
          <InterestForm titles={titles} initial={chosen?.title ?? ""} />
          </div>
        </div>
      </section>
    </SitePage>
  );
}
