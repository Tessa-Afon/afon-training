import type { Metadata } from "next";
import Link from "next/link";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";
import { AREAS, CATALOGUE, type CatalogueCourse, datesFor } from "@/lib/catalogue";
import { type Course, formatDate, upcomingCourses } from "@/lib/courses";
import { IS_LIVE } from "@/lib/site-gate";

export const metadata: Metadata = { title: "Full course list · Afon Training" };

// Rendered on every visit so "next date" never shows a date that has passed.
export const dynamic = "force-dynamic";

function slugId(area: string) {
  return area.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function CatalogueCard({ course, dates }: { course: CatalogueCourse; dates: Course[] }) {
  const facts: [string, string][] = [
    ["Length", course.length],
    ["Delivery", course.delivery],
    ["For", course.sectors],
  ];
  if (course.nations) facts.push(["Nations", course.nations]);

  return (
    <article className="course-card" id={course.slug}>
      <h3>{course.title}</h3>
      {!IS_LIVE && <p className="course-trainers">[Trainer: {course.trainers}]</p>}
      <p className="course-description">{course.summary}</p>
      <dl className="course-facts">
        {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {dates.length > 0 ? (
        <>
          <p className="course-status course-status-open">
            Next date: {formatDate(dates[0].date)}
          </p>
          <Link className="btn btn-primary" href={`/courses/${dates[0].slug}`}>See dates and book</Link>
        </>
      ) : course.pageHref ? (
        <Link className="btn btn-primary" href={course.pageHref}>Find out more</Link>
      ) : (
        <>
          <p className="course-status course-status-tbc">Dates to be finalised</p>
          <Link className="btn btn-secondary" href={`/register-interest?course=${course.slug}`}>
            Register your interest
          </Link>
        </>
      )}
    </article>
  );
}

export default function CourseListPage() {
  const upcoming = upcomingCourses();

  return (
    <SitePage current="courselist">
      <PageHeading title="Full course list">
        <p>
          Every course we offer for GP practices, primary care networks,
          dental, pharmacy and care teams. Courses with dates can be booked
          now. For the rest, register your interest and we will tell you as
          soon as dates are set, or book a session just for your team.
        </p>
      </PageHeading>

      <section className="band band-white">
        <div className="wrap">
          <div className="contact-card prompt">
            <div>
              <h2>Thornfields Training closes on 31 March 2027</h2>
              <p>
                Afon Training was founded by a former Thornfields associate
                trainer. If your practice or training hub has booked with
                Thornfields, you will find the same kind of practical
                training for primary care here, online or in-house, with
                courses running now and through 2027.
              </p>
            </div>
            <Link className="btn btn-primary" href="/contact">Talk to us about your training</Link>
          </div>
        </div>
      </section>

      <section className="band band-tight">
        <div className="wrap">
          <nav className="area-index" aria-label="Course areas">
            {AREAS.map((a) => <a key={a} href={`#${slugId(a)}`}>{a}</a>)}
          </nav>
          <div className="course-months">
            {AREAS.map((area) => {
              const courses = CATALOGUE.filter((c) => c.area === area);
              if (courses.length === 0) return null;
              return (
                <section key={area} aria-labelledby={slugId(area)}>
                  <h2 className="month-heading" id={slugId(area)}>{area}</h2>
                  <div className="course-list">
                    {courses.map((c) => <CatalogueCard key={c.slug} course={c} dates={datesFor(c, upcoming)} />)}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </section>
    </SitePage>
  );
}
