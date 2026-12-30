"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Today (owner and admin: what needs doing now), Courses (the cards), the planner,
// and for those allowed Registers, Trainers, Customers, Money owed, Research, Marketing and
// Settings, with the current one highlighted.
export default function AdminNav({ money, trainers, outreach, settings }: { money: boolean; trainers: boolean; outreach: boolean; settings: boolean }) {
  const path = usePathname();
  const LINKS = [
    ...(trainers ? [{ href: "/admin/today", label: "Today" }] : []),
    { href: "/admin", label: "Courses" },
    { href: "/admin/planner", label: "Planner" },
    { href: "/admin/attendance", label: "Registers" },
    ...(trainers ? [{ href: "/admin/course-list", label: "Course list" }] : []),
    ...(trainers ? [{ href: "/admin/trainers", label: "Trainers" }] : []),
    ...(money ? [{ href: "/admin/customers", label: "Customers" }] : []),
    ...(money ? [{ href: "/admin/money", label: "Money owed" }] : []),
    ...(outreach ? [{ href: "/admin/research", label: "Research" }] : []),
    ...(outreach ? [{ href: "/admin/outreach", label: "Marketing" }] : []),
    ...(settings ? [{ href: "/admin/settings", label: "Settings" }] : []),
  ];
  // A market's list, wording and contacts (/admin/outreach/<market>/…) belong
  // to Research, except trainer research, which belongs to Trainers.
  const here = /^\/admin\/outreach\/trainers(\/|$)/.test(path)
    ? "/admin/trainers"
    : /^\/admin\/outreach\/[^/]+/.test(path)
      ? "/admin/research"
      : path;
  const current = LINKS.filter((l) => l.href !== "/admin").find((l) => here.startsWith(l.href))?.href ?? "/admin";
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
