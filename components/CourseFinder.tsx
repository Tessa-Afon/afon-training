"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ROLES, roleFor } from "@/lib/roles";

export type FinderCourse = {
  slug: string;
  title: string;
  area: string;
  summary: string;
  length: string;
  sectors: string;
  nations?: string;
  trainers: string;
  nextDate?: { label: string; slug: string };
  pageHref?: string;
};

function areaId(area: string) {
  return area.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

const LENGTHS = [
  ["any", "Any length"],
  ["half", "Half day"],
  ["full", "Full day"],
  ["other", "Other"],
] as const;

function lengthKind(l: string) {
  const s = l.toLowerCase();
  return s.startsWith("half") ? "half" : s.startsWith("full") ? "full" : "other";
}

// Every course, filterable by words, topic and length. Bookable courses
// carry their next date and a booking button.
export default function CourseFinder({ courses, areas, showTrainers, initialRole }: { courses: FinderCourse[]; areas: string[]; showTrainers: boolean; initialRole?: string }) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState<string>(roleFor(initialRole) ? initialRole! : "all");
  const [area, setArea] = useState("all");
  const [length, setLength] = useState<string>("any");
  const [datedOnly, setDatedOnly] = useState(false);

  const matching = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return courses.filter((c) => {
      const r = roleFor(role);
      if (r && !(r.areas as string[]).includes(c.area)) return false;
      if (area !== "all" && c.area !== area) return false;
      if (length !== "any" && lengthKind(c.length) !== length) return false;
      if (datedOnly && !c.nextDate) return false;
      const text = `${c.title} ${c.summary} ${c.sectors} ${c.area}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [courses, q, role, area, length, datedOnly]);

  return (
    <>
      <div className="finder" role="search">
        <label className="visually-hidden" htmlFor="finder-q">Search courses</label>
        <input id="finder-q" type="search" placeholder="Search, e.g. telephone, CQC, summarising" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="visually-hidden" htmlFor="finder-role">Who it is for</label>
        <select id="finder-role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="all">Everyone</option>
          {ROLES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
        <label className="visually-hidden" htmlFor="finder-area">Topic</label>
        <select id="finder-area" value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="all">All topics</option>
          {areas.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <label className="visually-hidden" htmlFor="finder-length">Length</label>
        <select id="finder-length" value={length} onChange={(e) => setLength(e.target.value)}>
          {LENGTHS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <label className="choice">
          <input type="checkbox" checked={datedOnly} onChange={(e) => setDatedOnly(e.target.checked)} /> Booking now only
        </label>
        <span className="finder-count" role="status">{matching.length} of {courses.length} courses</span>
      </div>

      <div className="course-months">
        {areas.map((a) => {
          const list = matching.filter((c) => c.area === a);
          if (list.length === 0) return null;
          return (
            <section key={a} aria-labelledby={areaId(a)}>
              <h2 className="month-heading" id={areaId(a)}>{a}</h2>
              <div className="course-list">
                {list.map((c) => (
                  <article className="course-card" id={c.slug} key={c.slug}>
                    <h3>{c.title}</h3>
                    {showTrainers && <p className="course-trainers">[Trainer: {c.trainers}]</p>}
                    <p className="course-description">{c.summary}</p>
                    <p className="course-meta">
                      <strong>{c.length}</strong> · {c.sectors}{c.nations ? ` · ${c.nations}` : ""}
                    </p>
                    {c.nextDate ? (
                      <>
                        <p className="course-status course-status-open">Next date: {c.nextDate.label}</p>
                        <Link className="btn btn-primary" href={`/courses/${c.nextDate.slug}`}>See dates and book</Link>
                      </>
                    ) : c.pageHref ? (
                      <Link className="btn btn-primary" href={c.pageHref}>Find out more</Link>
                    ) : (
                      <>
                        <p className="course-status course-status-tbc">Dates to be finalised</p>
                        <Link className="btn btn-secondary" href={`/register-interest?course=${c.slug}`}>Register your interest</Link>
                      </>
                    )}
                  </article>
                ))}
              </div>
            </section>
          );
        })}
        {matching.length === 0 && (
          <div className="empty-state">
            <h2>No courses match</h2>
            <p>Try fewer words, or <Link href="/contact?about=team">ask us</Link>: we may be able to run it for your team.</p>
          </div>
        )}
      </div>
    </>
  );
}
