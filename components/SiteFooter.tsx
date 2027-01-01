import Link from "next/link";
import BrandMark from "./BrandMark";
import ForTess from "./ForTess";
import { SOLE_TRADER_OWNER } from "@/lib/business";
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
          <Link href="/bespoke-training">Train your team</Link>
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
          © {new Date().getFullYear()} Afon Training
          {SOLE_TRADER_OWNER && <> · Afon Training is the trading name of {SOLE_TRADER_OWNER}, {POSTAL_ADDRESS}</>}
          {!SOLE_TRADER_OWNER && (
            <ForTess inline>
              as a sole trader, the law asks for the owner&apos;s name and an address on the website. Please confirm
              your name as registered with HMRC, and it will read &ldquo;Afon Training is the trading name of &hellip;,
              6a South Street, Castlethorpe&rdquo;.
            </ForTess>
          )}
        </div>
      </div>
    </footer>
  );
}
