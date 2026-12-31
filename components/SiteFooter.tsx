import Link from "next/link";
import BrandMark from "./BrandMark";
import ForTess from "./ForTess";
import { COMPANY } from "@/lib/business";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_HREF, POSTAL_ADDRESS } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-about">
          <Link className="brand" href="/"><BrandMark />Afon Training</Link>
          <p>Practical training for GP practice and primary care teams, live online or in-house.</p>
          <ul className="footer-contact">
            <li><a href={CONTACT_PHONE_HREF}>{CONTACT_PHONE}</a></li>
            <li><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
            <li>{POSTAL_ADDRESS}</li>
          </ul>
        </div>
        <nav className="footer-col" aria-label="Courses">
          <p className="footer-title">Courses</p>
          <Link href="/courses">Course dates</Link>
          <Link href="/course-list">All courses</Link>
          <Link href="/bespoke-training">In-house training</Link>
          <Link href="/first-aid">First aid and BLS</Link>
        </nav>
        <nav className="footer-col" aria-label="Afon Training">
          <p className="footer-title">Afon Training</p>
          <Link href="/about">About us</Link>
          <Link href="/trainers/tessa-clarke">Our trainer</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/join-the-team">Join the team</Link>
          <Link href="/contact">Contact</Link>
        </nav>
        <nav className="footer-col" aria-label="Policies">
          <p className="footer-title">Policies</p>
          <Link href="/booking-terms">Booking terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/admin">Staff sign in</Link>
        </nav>
      </div>
      <div className="legal">
        <div className="wrap">
          © {new Date().getFullYear()} {COMPANY ? COMPANY.legalName : "Afon Training"}
          {COMPANY?.number && <> · Registered in {COMPANY.registeredIn ?? "England and Wales"}, company number {COMPANY.number}</>}
          {!COMPANY && (
            <ForTess inline>
              how is Afon Training registered? A limited company name and number here makes the business look established.
            </ForTess>
          )}
        </div>
      </div>
    </footer>
  );
}
