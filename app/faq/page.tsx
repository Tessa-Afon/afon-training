import type { Metadata } from "next";
import Link from "next/link";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";
import FaqList from "@/components/FaqList";
import ForTess from "@/components/ForTess";
import { FAQ_GROUPS, FAQS } from "@/lib/faq";
import { CONTACT_PHONE, CONTACT_PHONE_HREF } from "@/lib/site";

export const metadata: Metadata = {
  title: "Questions about booking and our courses · Afon Training",
  description: "Paying by invoice, changing or cancelling places, joining on Teams, certificates and in-house training.",
};

export default function FaqPage() {
  return (
    <SitePage current="faq">
      <PageHeading title="Common questions">
        <p>
          The things practice managers usually ask before booking. Anything else, call us on{" "}
          <a href={CONTACT_PHONE_HREF}>{CONTACT_PHONE}</a> or <Link href="/contact">send a message</Link>.
        </p>
      </PageHeading>
      <section className="band band-tight">
        <div className="wrap">
          <ForTess>answers marked Draft were written by Claude from the site and booking terms. Please check them; anything not marked comes straight from the booking terms.</ForTess>
          {FAQ_GROUPS.map((g) => (
            <section key={g} className="faq-group">
              <h2>{g}</h2>
              <FaqList faqs={FAQS.filter((f) => f.group === g)} />
            </section>
          ))}
        </div>
      </section>
    </SitePage>
  );
}
