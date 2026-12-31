"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BrandMark from "./BrandMark";
import { STAFF_HINT_COOKIE } from "@/lib/staff-hint";
import { CONTACT_PHONE, CONTACT_PHONE_HREF } from "@/lib/site";

export type NavKey = "home" | "courses" | "courselist" | "firstaid" | "bespoke" | "about" | "join" | "contact" | "faq";

// Five links on one row, then the phone number and the main action.
// Course dates (/courses) is reached from "Book a course"; Join the team
// is in the footer.
const LINKS: { keys: NavKey[]; href: string; label: string }[] = [
  { keys: ["courselist", "courses"], href: "/course-list", label: "Courses" },
  { keys: ["bespoke"], href: "/bespoke-training", label: "In-house training" },
  { keys: ["firstaid"], href: "/first-aid", label: "First aid" },
  { keys: ["about"], href: "/about", label: "About" },
  { keys: ["faq"], href: "/faq", label: "FAQ" },
  { keys: ["contact"], href: "/contact", label: "Contact" },
];

export default function SiteHeader({ current }: { current?: NavKey }) {
  const [open, setOpen] = useState(false);
  // Admin link for staff only (the admin area checks sign-in itself).
  const [staff, setStaff] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the cookie is only readable after hydration
    setStaff(document.cookie.split("; ").includes(`${STAFF_HINT_COOKIE}=1`));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="site-header">
      <div className="wrap">
        <Link className="brand" href="/" aria-label="Afon Training home">
          <BrandMark />
          Afon Training
        </Link>
        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          <span aria-hidden="true" />
        </button>
        <nav id="main-nav" className={open ? "nav nav-open" : "nav"} aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={current && l.keys.includes(current) ? "page" : undefined} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          {staff && (
            <Link className="nav-admin" href="/admin" onClick={() => setOpen(false)}>
              Admin
            </Link>
          )}
          <span className="nav-end">
            <a className="nav-phone" href={CONTACT_PHONE_HREF}>
              <span aria-hidden="true">☎</span> {CONTACT_PHONE}
            </a>
            <Link className="btn btn-primary btn-header" href="/courses" onClick={() => setOpen(false)}>
              Book a course
            </Link>
          </span>
        </nav>
      </div>
    </header>
  );
}
