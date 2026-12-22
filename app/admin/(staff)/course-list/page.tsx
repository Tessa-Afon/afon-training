import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/staff";
import { AREAS, CATALOGUE, datesFor } from "@/lib/catalogue";
import { formatDate, upcomingCourses } from "@/lib/courses";
import { NOT_SET_UP, loadDemand } from "@/lib/course-interest";

type Props = { searchParams: Promise<{ notice?: string; show?: string }> };

export const dynamic = "force-dynamic";

/** Every course Afon offers (lib/catalogue.ts): dated or not, suggested trainer, and demand. */
export default async function CourseListAdmin({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!canEdit(staff)) notFound();
  const { notice, show } = await searchParams;
  const upcoming = upcomingCourses();
  const demand = await loadDemand();
  const rows = CATALOGUE.map((c) => {
    const dates = datesFor(c, upcoming);
    const interest = demand?.interest.filter((i) => i.courseSlug === c.slug) ?? [];
    const requested = demand?.requests.filter((r) => r.courseSlug === c.slug && r.status === "requested") ?? [];
    return {
      c,
      dates,
      interest: interest.length,
      places: interest.reduce((n, i) => n + (i.places ?? 1), 0),
      fresh: interest.filter((i) => i.status === "new").length,
      requested: requested.length,
    };
  }).filter((r) =>
    show === "interest" ? r.interest > 0 : show === "undated" ? r.dates.length === 0 : show === "dated" ? r.dates.length > 0 : true,
  );
  const dated = CATALOGUE.filter((c) => datesFor(c, upcoming).length).length;
  const totalInterest = demand?.interest.length ?? 0;
  const tbc = CATALOGUE.filter((c) => /^tbc$/i.test(c.trainers.trim())).length;

  const filters: [string | undefined, string][] = [
    [undefined, `All (${CATALOGUE.length})`],
    ["dated", `With dates (${dated})`],
    ["undated", `Dates to be finalised (${CATALOGUE.length - dated})`],
    ["interest", "With interest"],
  ];

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Course list</h1>
          <p className="form-note">
            Every course on the website&apos;s All courses page. {dated} have dates; {totalInterest}{" "}
            {totalInterest === 1 ? "person has" : "people have"} registered interest; {tbc} still need a trainer.
          </p>
        </div>
        <Link className="btn btn-secondary btn-small" href="/course-list" target="_blank">See it on the website</Link>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {!demand && <p className="admin-warning">{NOT_SET_UP}</p>}
      <nav className="admin-actions" aria-label="Show">
        {filters.map(([k, label]) => (
          <Link key={label} href={k ? `/admin/course-list?show=${k}` : "/admin/course-list"} aria-current={show === k ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      {AREAS.map((area) => {
        const list = rows.filter((r) => r.c.area === area);
        if (!list.length) return null;
        return (
          <section className="admin-section" key={area}>
            <h2>{area}</h2>
            <div className="admin-panel admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Dates</th>
                    <th>Suggested trainer</th>
                    <th className="num">Interest</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(({ c, dates, interest, places, fresh, requested }) => (
                    <tr key={c.slug}>
                      <td>
                        <Link href={`/admin/course-list/${c.slug}`}><strong>{c.title}</strong></Link>
                        <div className="form-note">{c.length}</div>
                      </td>
                      <td>
                        {dates.length ? (
                          <>Next {formatDate(dates[0].date)}{dates.length > 1 && <span className="form-note"> (+{dates.length - 1} more)</span>}</>
                        ) : (
                          <span className="form-note">To be finalised</span>
                        )}
                        {requested > 0 && <div className="flag-new">{requested} requested</div>}
                      </td>
                      <td className={/^tbc$/i.test(c.trainers.trim()) ? "admin-overdue" : undefined}>{c.trainers}</td>
                      <td className="num">
                        {interest ? (
                          <>
                            <strong>{interest}</strong>
                            <div className="form-note">{places} places{fresh ? `, ${fresh} new` : ""}</div>
                          </>
                        ) : (
                          "–"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      <p className="form-note admin-footnote">
        Course wording and suggested trainers come from the course list in the website code (lib/catalogue.ts): ask
        Claude to change them. Suggested trainers haven&apos;t necessarily agreed and are never shown on the live site.
      </p>
    </>
  );
}
