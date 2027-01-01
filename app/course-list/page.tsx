import type { Metadata } from "next";
import Link from "next/link";
import SitePage from "@/components/SitePage";
import PageHeading from "@/components/PageHeading";
import CourseFinder, { type FinderCourse } from "@/components/CourseFinder";
import { AREAS, CATALOGUE, datesFor } from "@/lib/catalogue";
import { formatDate, formatPrice, upcomingCourses } from "@/lib/courses";
import { showThornfields } from "@/lib/business";
import { IS_LIVE } from "@/lib/site-gate";

export const metadata: Metadata = { title: "Full course list · Afon Training" };

// Rendered on every visit so "next date" never shows a date that has passed.
export const dynamic = "force-dynamic";

export default async function CourseListPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const { for: forRole } = await searchParams;
  const upcoming = upcomingCourses();
  const courses: FinderCourse[] = CATALOGUE.map((c) => {
    const dates = datesFor(c, upcoming);
    return {
      slug: c.slug, title: c.title, area: c.area, summary: c.summary, length: c.length,
      sectors: c.sectors, nations: c.nations, trainers: c.trainers, pageHref: c.pageHref,
      nextDate: dates[0] ? { label: formatDate(dates[0].date), slug: dates[0].slug } : undefined,
    };
  });
  // One card per course title that has dates, soonest first.
  const seen = new Set<string>();
  const bookable = upcoming.filter((u) => (seen.has(u.title) ? false : (seen.add(u.title), true)));

  return (
    <SitePage current="courselist">
      <PageHeading title="Our courses">
        <p>
          Every course we offer for GP practices, primary care networks,
          dental, pharmacy and care teams. The courses below are booking now.
          For the rest, register your interest and we&apos;ll tell you as soon
          as dates are set, or we can run any of them just for your team.
        </p>
      </PageHeading>

      <section className="band band-tight">
        <div className="wrap booking-now">
          <h2 className="month-heading">Booking now</h2>
          <div className="course-list">
            {bookable.map((c) => (
              <article key={c.slug} className="course-card">
                <p className="upcoming-date">Next: {formatDate(c.date)}</p>
                <h3><Link href={`/courses/${c.slug}`}>{c.title}</Link></h3>
                <p className="course-description">{c.description}</p>
                <p className="course-meta"><strong>{formatPrice(c.pricePerPerson)}</strong> per person · live on Teams</p>
                <Link className="btn btn-primary" href={`/courses/${c.slug}`}>Details and booking</Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {showThornfields() && (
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
                the first dates in March and more being added through 2027.
              </p>
            </div>
            <Link className="btn btn-primary" href="/contact?about=team">Talk to us about your training</Link>
          </div>
        </div>
      </section>
      )}

      <section className="band band-tight" id="find">
        <div className="wrap">
          <h2 className="section-title">Find a course</h2>
          <CourseFinder key={forRole ?? "all"} courses={courses} areas={AREAS} showTrainers={!IS_LIVE} initialRole={forRole} />
        </div>
      </section>
    </SitePage>
  );
}
