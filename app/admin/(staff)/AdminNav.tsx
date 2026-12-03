"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Courses (the cards), the planner, and for owner and admin the trainers
// list, with the current one highlighted.
export default function AdminNav({ trainers }: { trainers: boolean }) {
  const path = usePathname();
  const LINKS = [
    { href: "/admin", label: "Courses" },
    { href: "/admin/planner", label: "Planner" },
    ...(trainers ? [{ href: "/admin/trainers", label: "Trainers" }] : []),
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
