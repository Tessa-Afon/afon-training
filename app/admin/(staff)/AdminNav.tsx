"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Item = { href: string; label: string };
type Group = { title: string; items: Item[] };

// The side menu, in the order a booking happens: what needs doing today, finding
// customers, the courses on offer, bookings and money, the day itself and after,
// then trainers and settings. Each person sees only what their role allows.
export function adminMenu({ money, trainers, outreach, settings }: Access): Group[] {
  const groups: Group[] = [
    { title: "", items: trainers ? [{ href: "/admin/today", label: "Today" }] : [] },
    {
      title: "Find customers",
      items: outreach
        ? [
            { href: "/admin/research", label: "Research" },
            { href: "/admin/outreach", label: "Marketing" },
          ]
        : [],
    },
    {
      title: "Courses on offer",
      items: [
        ...(trainers ? [{ href: "/admin/course-list", label: "Course list" }] : []),
        { href: "/admin/planner", label: "Planner" },
      ],
    },
    {
      title: "Bookings",
      items: [
        { href: "/admin", label: "Courses and bookings" },
        ...(money ? [{ href: "/admin/customers", label: "Customers" }] : []),
        ...(money ? [{ href: "/admin/money", label: "Money owed" }] : []),
      ],
    },
    { title: "On the day and after", items: [{ href: "/admin/attendance", label: "Registers" }] },
    {
      title: "Trainers",
      items: [
        ...(trainers ? [{ href: "/admin/trainers", label: "Trainers" }] : []),
        { href: "/admin/hub", label: "Trainer hub" },
        ...(trainers ? [{ href: "/admin/packs", label: "Course packs" }] : []),
      ],
    },
    { title: "", items: settings ? [{ href: "/admin/settings", label: "Settings" }] : [] },
  ];
  return groups.filter((g) => g.items.length > 0);
}

type Access = { money: boolean; trainers: boolean; outreach: boolean; settings: boolean };

export default function AdminNav(access: Access) {
  const path = usePathname();
  // Open on a phone until the page changes.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const groups = adminMenu(access);
  const items = groups.flatMap((g) => g.items);
  // A market's list, wording and contacts (/admin/outreach/<market>/…) belong
  // to Research, except trainer research, which belongs to Trainers.
  const here = /^\/admin\/outreach\/trainers(\/|$)/.test(path)
    ? "/admin/trainers"
    : /^\/admin\/outreach\/[^/]+/.test(path)
      ? "/admin/research"
      : path;
  const current = items.filter((l) => l.href !== "/admin").find((l) => here.startsWith(l.href))?.href ?? "/admin";
  const label = items.find((l) => l.href === current)?.label ?? "Menu";
  return (
    <>
      <button className="admin-menu-button" type="button" aria-expanded={open} aria-controls="admin-menu" onClick={() => setOpenOn(open ? null : path)}>
        <span aria-hidden="true">☰</span> {open ? "Close" : label}
      </button>
      <nav id="admin-menu" className="admin-nav" data-open={open || undefined} aria-label="Admin">
        {groups.map((g, i) => (
          <div className="admin-nav-group" key={g.title || `g${i}`}>
            {g.title && <p className="admin-nav-title">{g.title}</p>}
            {g.items.map((l) => (
              <Link key={l.href} href={l.href} aria-current={l.href === current ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}
