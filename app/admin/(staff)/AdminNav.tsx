"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Courses (the cards), the planner, and for those allowed Trainers,
// Customers, Money owed, Outreach and Settings, with the current one highlighted.
export default function AdminNav({ money, trainers, outreach, settings }: { money: boolean; trainers: boolean; outreach: boolean; settings: boolean }) {
  const path = usePathname();
  const LINKS = [
    { href: "/admin", label: "Courses" },
    { href: "/admin/planner", label: "Planner" },
    { href: "/admin/attendance", label: "Registers" },
    { href: "/admin/hub", label: "Trainer hub" },
    ...(trainers ? [{ href: "/admin/course-list", label: "Course list" }] : []),
    ...(trainers ? [{ href: "/admin/trainers", label: "Trainers" }] : []),
    ...(trainers ? [{ href: "/admin/packs", label: "Course packs" }] : []),
    ...(money ? [{ href: "/admin/customers", label: "Customers" }] : []),
    ...(money ? [{ href: "/admin/money", label: "Money owed" }] : []),
    ...(outreach ? [{ href: "/admin/outreach", label: "Outreach" }] : []),
    ...(settings ? [{ href: "/admin/settings", label: "Settings" }] : []),
  ];
  const current = LINKS.slice(1).find((l) => path.startsWith(l.href))?.href ?? "/admin";
  return (
    <nav className="admin-nav" aria-label="Admin">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={l.href === current ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
