"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import BrandMark from "./BrandMark";
import { STAFF_HINT_COOKIE } from "@/lib/staff-hint";
import { CONTACT_PHONE, CONTACT_PHONE_HREF } from "@/lib/site";
import { ROLES } from "@/lib/roles";

export type NavKey = "home" | "courses" | "courselist" | "firstaid" | "bespoke" | "about" | "join" | "contact" | "faq";

// Courses opens a short list by who the course is for. Course dates is
// the main button; Join the team is in the footer.
const COURSE_MENU: { href: string; label: string }[] = [
  ...ROLES.map((r) => ({ href: `/course-list?for=${r.key}#find`, label: r.label })),
  { href: "/first-aid", label: "First aid and BLS" },
];

const LINKS: { keys: NavKey[]; href: string; label: string }[] = [
  { keys: ["bespoke"], href: "/bespoke-training", label: "Train your team" },
  { keys: ["about"], href: "/about", label: "About" },
  { keys: ["faq"], href: "/faq", label: "FAQ" },
  { keys: ["contact"], href: "/contact", label: "Contact" },
];

export default function SiteHeader({ current }: { current?: NavKey }) {
  const [open, setOpen] = useState(false);
  const [coursesOpen, setCoursesOpen] = useState(false);
  const coursesRef = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); setCoursesOpen(false); };
  // Admin link for staff only (the admin area checks sign-in itself).
  const [staff, setStaff] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the cookie is only readable after hydration
    setStaff(document.cookie.split("; ").includes(`${STAFF_HINT_COOKIE}=1`));
  }, []);

  useEffect(() => {
    if (!open && !coursesOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); setCoursesOpen(false); }
    };
    const onClick = (e: MouseEvent) => {
      if (coursesRef.current && !coursesRef.current.contains(e.target as Node)) setCoursesOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [open, coursesOpen]);

  const inCourses = current === "courselist" || current === "firstaid";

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
          <div className="nav-menu" ref={coursesRef}>
            <button
              type="button"
              className="nav-menu-button"
              aria-expanded={coursesOpen}
              aria-controls="courses-menu"
              aria-current={inCourses ? "page" : undefined}
              onClick={() => setCoursesOpen((o) => !o)}
            >
              Courses <span aria-hidden="true" className="nav-caret" />
            </button>
            <div id="courses-menu" className={coursesOpen ? "nav-panel nav-panel-open" : "nav-panel"}>
              <p className="nav-panel-title">Courses for</p>
              {COURSE_MENU.map((l) => (
                <Link key={l.href} href={l.href} onClick={close}>{l.label}</Link>
              ))}
              <span className="nav-panel-foot">
                <Link href="/course-list" onClick={close}>All courses</Link>
                <Link href="/courses" onClick={close}>Course dates</Link>
              </span>
            </div>
          </div>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={current && l.keys.includes(current) ? "page" : undefined} onClick={close}>
              {l.label}
            </Link>
          ))}
          {staff && (
            <Link className="nav-admin" href="/admin" onClick={close}>
              Admin
            </Link>
          )}
          <span className="nav-end">
            <a className="nav-phone" href={CONTACT_PHONE_HREF}>
              <span aria-hidden="true">☎</span> {CONTACT_PHONE}
            </a>
            <Link className="btn btn-primary btn-header" href="/courses" aria-current={current === "courses" ? "page" : undefined} onClick={close}>
              Course dates
            </Link>
          </span>
        </nav>
      </div>
    </header>
  );
}
